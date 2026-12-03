// ══════════════════════════════════════════════════════════════
//  dispatch-board.js — The Dispatch Board (Session 174)
//
//  Station announcements + release notes, driven by an
//  "Announcements" tab on the master Google Sheet. Brad posts by
//  adding a row to the sheet — no deploy needed.
//
//  SELF-CONTAINED FEATURE: this file injects its own sidebar nav
//  item, account-menu entry (mobile reach), page div, popup, and
//  badge. Delete the ONE script line in index.html to remove the
//  entire feature. Nothing else in the app references it.
//
//  Sheet tab layout (master sheet, tab "Announcements"):
//    A: ID       — stable unique id, never reused (e.g. A001, R974)
//    B: Date     — post date
//    C: Type     — "News" or "Release"
//    D: Version  — app version for Release rows (e.g. v0.9.974)
//    E: Title    — short headline
//    F: Message  — body text (plain text; blank line = paragraph)
//    G: Expires  — optional; after this date: no popup, no badge,
//                  still listed on the board as a past announcement
//
//  Fail-silent: if the tab is missing or the fetch errors, the app
//  behaves exactly as before — no popup, no badge, board shows the
//  last cached announcements (or a friendly empty state).
// ══════════════════════════════════════════════════════════════

// ── CONFIG — single source of truth for this feature ────────────
var DISPATCH_CFG = {
  tabName: 'Announcements',
  range: 'Announcements!A2:G500',
  seenKey: 'lv_dispatch_seen',          // JSON array of seen IDs — THIS device's own copy
  seenSyncKey: 'lv_dispatch_seen_acct', // v0.9.1815: the same list on the ACCOUNT (via _prefSet)
  syncWaitTries: 15,                    // v0.9.1815: popup waits for the first settings pull, ≤ 15 × pollMs
  startKey: 'lv_dispatch_start',        // 2026-12-03: the day this ACCOUNT started reading the board ('YYYY-MM-DD'), or '0' = no cut-off
  startGraceDays: 1,                    // 2026-12-03: a post dated up to this many days before the start day still counts as new
  dismissKey: 'lv_dispatch_dismissed',  // JSON array of dismissed (read) IDs
  cacheKey: 'lv_dispatch_cache',        // JSON {ts, rows} offline copy
  iconLg: 'img/dispatch-board-192.png', // popup
  iconBg: 'img/dispatch-board-512.png', // board page full-page backdrop
  iconSm: 'img/dispatch-board-64.png',  // sidebar + account menu
  pollMs: 2000,                         // boot-readiness poll interval
  pollMax: 150                          // ≈5 min, then give up silently
};

var _dbItems = null;      // parsed announcements (newest first)
var _dbPopupShown = false; // one popup per app open, max

// ── Helpers ─────────────────────────────────────────────────────
function _dbEsc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Sheets UNFORMATTED_VALUE returns real dates as serial numbers
// (days since 1899-12-30). Accept those, ISO strings, or US dates.
function _dbParseDate(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number' && isFinite(v)) {
    return new Date(Date.UTC(1899, 11, 30) + Math.round(v * 86400000));
  }
  var d = new Date(String(v));
  return isNaN(d.getTime()) ? null : d;
}

function _dbFmtDate(d) {
  if (!d) return '';
  try {
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
  } catch (e) { return ''; }
}

// v0.9.1815 (Brad, release readiness S1: "it should never come up fresh
// again"). "Seen" lived in ONE browser, so the phone — or any fresh sign-in —
// showed every announcement again. The list now rides the account through
// _prefSet (the v1779 settings sync), AND this device keeps its own copy; a
// read is the UNION of both, so no device ever forgets what it showed and a
// merge can never un-read something. Dismissed (the ✕ archive) stays
// per-device on purpose — it has a Restore button.
function _dbListAt(key) {
  try { var v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; }
  catch (e) { return []; }
}
function _dbSeen() {
  var out = _dbListAt(DISPATCH_CFG.seenKey);
  _dbListAt(DISPATCH_CFG.seenSyncKey).forEach(function (id) { if (out.indexOf(id) < 0) out.push(id); });
  return out;
}

function _dbMarkSeen(ids) {
  try {
    var seen = _dbSeen();
    ids.forEach(function (id) { if (seen.indexOf(id) < 0) seen.push(id); });
    var json = JSON.stringify(seen.slice().sort());   // 2026-12-03: canonical (sorted), same text as _dbSeenUnion — no write churn
    localStorage.setItem(DISPATCH_CFG.seenKey, json);
    // 2026-12-03: the account list is written only when it would change — a
    // board visit with nothing new no longer stamps it and queues a sync.
    if (typeof _prefSet === 'function' && localStorage.getItem(DISPATCH_CFG.seenSyncKey) !== json) _prefSet(DISPATCH_CFG.seenSyncKey, json);
  } catch (e) {}
}

// ── v0.9.1452 (Brad): "should a user be able to click x on any announcement
// to get rid of it after they have read it" — yes. Dismissing moves the card
// into a Read archive at the bottom of the board (stored per device, like
// seen); Restore undoes an accidental ✕. The unread BADGE is deliberately
// untouched: it still tracks announcements not yet SEEN at all, so dismissal
// is housekeeping — it can never hide news the user hasn't been shown.
function _dbDismissed() {
  try { return JSON.parse(localStorage.getItem(DISPATCH_CFG.dismissKey) || '[]'); }
  catch (e) { return []; }
}
window._dbDismiss = function (id) {
  try {
    var d = _dbDismissed();
    if (d.indexOf(id) < 0) d.push(id);
    localStorage.setItem(DISPATCH_CFG.dismissKey, JSON.stringify(d));
  } catch (e) {}
  dbBuildPage();
};
window._dbRestore = function (id) {
  try {
    localStorage.setItem(DISPATCH_CFG.dismissKey,
      JSON.stringify(_dbDismissed().filter(function (x) { return x !== id; })));
  } catch (e) {}
  window._dbArchiveOpen = true;   // stay in the open archive after a restore
  dbBuildPage();
};
window._dbToggleArchive = function () {
  window._dbArchiveOpen = !window._dbArchiveOpen;
  dbBuildPage();
};

function _dbIsExpired(item) {
  return !!(item.expires && item.expires.getTime() < Date.now() - 86400000);
}

// 2026-12-03 (Brad: "does a new customer see every dispatch board we have
// sent?" → "yes" to the plan, PLAN_2026-12-03_DISPATCH_NEW_ONLY.md). A new
// customer is only shown announcements posted on or after the day they
// started — older ones stay listed on the board, but never pop up or count.
// THE start day lives in ONE account setting (DISPATCH_CFG.startKey):
//   'YYYY-MM-DD' — this account's first day (its own calendar day);
//   '0'          — no cut-off (an account that had already read announcements
//                  when this arrived: every existing customer — nothing changes);
//   missing      — not decided yet: no pop-up and no count until it is.
// It is decided ONCE, by _dbDecideStart below, and only on sure ground.
function _dbStartText() {
  try { var v = localStorage.getItem(DISPATCH_CFG.startKey); return v == null ? '' : String(v); }
  catch (e) { return ''; }
}
function _dbStartKnown() {
  var v = _dbStartText();
  return v === '0' || /^\d{4}-\d{2}-\d{2}$/.test(v);
}
// THE one rule: is this announcement older than the account's start day?
// No start yet / '0' / no date on the announcement → not older (a blank
// date can never hide a post).
// One day of slack (DISPATCH_CFG.startGraceDays): Brad dates a post by his
// own Central day, so a customer east of him who joins during his evening —
// or a post typed as a text date — is not cut by a day's difference.
function _dbBeforeStart(item) {
  var v = _dbStartText();
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m || !item || !item.date) return false;
  var cut = Date.UTC(+m[1], +m[2] - 1, +m[3]) - (Number(DISPATCH_CFG.startGraceDays) || 0) * 86400000;
  return item.date.getTime() < cut;
}
// Decide the start day, once per account:
//   • known already (this device or the account's settings) → nothing to do;
//   • anything already read (device or account list) → '0', an existing
//     customer — safe even when the settings pull failed, because a read is
//     proof this account used the board before;
//   • nothing read AND the account's settings really arrived (a SUCCESSFUL
//     pull, drive.js _rrPrefsSyncOk — not the 30-second give-up, not a failed
//     read) → today: a new customer;
//   • otherwise → left undecided this session (no pop-up, no count) — a
//     second device whose settings did not load is never taken for a new one.
function _dbTodayText() {
  var d = new Date();
  var p = function (n) { return (n < 10 ? '0' : '') + n; };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function _dbDecideStart() {
  try {
    if (_dbStartKnown()) return;
    if (typeof _prefSet !== 'function') return;
    if (_dbSeen().length) { _prefSet(DISPATCH_CFG.startKey, '0'); return; }
    if (window._rrPrefsSyncOk === true) _prefSet(DISPATCH_CFG.startKey, _dbTodayText());
  } catch (e) {}
}
// Two devices meeting (drive.js rrPrefsMerge, RR_PREF_ALWAYS_UNION): '0' wins
// (an existing customer stays uncut on every device), otherwise the EARLIER
// day wins. Canonical, so two devices that agree stop writing.
function _dbStartUnion(accountText, deviceText) {
  var ok = function (v) { v = String(v == null ? '' : v); return (v === '0' || /^\d{4}-\d{2}-\d{2}$/.test(v)) ? v : ''; };
  var A = ok(accountText), D = ok(deviceText);
  if (A === '0' || D === '0') return '0';
  if (!A) return D || String(accountText == null ? '' : accountText);
  if (!D) return A;
  return A < D ? A : D;
}
// The account's READ list is combined on every meeting too (it used to be
// newest-wins): a list can only grow, so a device that wrote an empty or short
// list early — the board opened before the first settings pull — can never
// wipe the account's reads (and make an existing customer look new).
// Canonical: sorted, the same text _dbMarkSeen writes.
function _dbSeenUnion(accountText, deviceText) {
  var rd = function (t) { try { var v = JSON.parse(t || '[]'); return Array.isArray(v) ? v : null; } catch (e) { return null; } };
  var A = rd(accountText), D = rd(deviceText);
  if (!A && !D) return String(accountText == null ? '' : accountText);
  var out = [];
  (A || []).concat(D || []).forEach(function (id) { id = String(id); if (out.indexOf(id) < 0) out.push(id); });
  return JSON.stringify(out.sort());
}
try {
  window.RR_PREF_ALWAYS_UNION = window.RR_PREF_ALWAYS_UNION || {};
  window.RR_PREF_ALWAYS_UNION[DISPATCH_CFG.startKey] = _dbStartUnion;
  window.RR_PREF_ALWAYS_UNION[DISPATCH_CFG.seenSyncKey] = _dbSeenUnion;
} catch (e) {}

function _dbUnseen() {
  if (!_dbItems) return [];
  if (!_dbStartKnown()) return [];                // not decided yet: no pop-up, no count
  var seen = _dbSeen();
  return _dbItems.filter(function (it) {
    return seen.indexOf(it.id) < 0 && !_dbIsExpired(it) && !_dbBeforeStart(it);
  });
}

// v0.9.2033: a web address in the message becomes a tappable link
// (new tab). The text is split on addresses FIRST, each piece escaped
// on its own, so the address never passes through the escaper twice.
// Trailing sentence punctuation stays outside the link.
var _DB_URL_RE = /https?:\/\/[^\s<>"']+/g;
function _dbLinkify(text) {
  var out = '', last = 0, m;
  _DB_URL_RE.lastIndex = 0;
  while ((m = _DB_URL_RE.exec(text))) {
    var url = m[0], tail = '';
    var t = url.match(/[.,;:!?)]+$/);
    if (t) { tail = t[0]; url = url.slice(0, -tail.length); }
    out += _dbEsc(text.slice(last, m.index));
    out += '<a href="' + _dbEsc(url) + '" target="_blank" rel="noopener" class="db-link" style="color:var(--t-link);word-break:break-all">' + _dbEsc(url) + '</a>' + _dbEsc(tail);
    last = m.index + m[0].length;
  }
  return out + _dbEsc(text.slice(last));
}

// Body text: escape first, then paragraphs on blank lines / breaks.
function _dbBodyHtml(msg) {
  var esc = _dbLinkify(String(msg == null ? '' : msg));
  return esc.split(/\n\s*\n/).map(function (p) {
    return '<p style="margin:0 0 0.6em">' + p.replace(/\n/g, '<br>') + '</p>';
  }).join('');
}

// ── Parse sheet rows → items ────────────────────────────────────
function _dbParseRows(rows) {
  var items = [];
  (rows || []).forEach(function (r) {
    if (!r || !r[0]) return;                    // no ID → skip row
    var title = r[4] != null ? String(r[4]) : '';
    var msg = r[5] != null ? String(r[5]) : '';
    if (!title && !msg) return;
    items.push({
      id: String(r[0]).trim(),
      date: _dbParseDate(r[1]),
      type: /^r/i.test(String(r[2] || '')) ? 'Release' : 'News',
      version: r[3] != null ? String(r[3]).trim() : '',
      title: title,
      message: msg,
      expires: _dbParseDate(r[6])
    });
  });
  items.sort(function (a, b) {
    var ta = a.date ? a.date.getTime() : 0, tb = b.date ? b.date.getTime() : 0;
    if (tb !== ta) return tb - ta;
    return b.id.localeCompare(a.id, undefined, { numeric: true });
  });
  return items;
}

// ── Fetch (fail-silent, with offline cache) ─────────────────────
async function dbFetchAnnouncements() {
  try {
    var resp = await sheetsGet(state.masterSheetId, DISPATCH_CFG.range);
    var rows = (resp && resp.values) || [];
    _dbItems = _dbParseRows(rows);
    try {
      localStorage.setItem(DISPATCH_CFG.cacheKey,
        JSON.stringify({ ts: Date.now(), rows: rows }));
    } catch (e) {}
  } catch (e) {
    console.log('Dispatch Board: fetch skipped (' + (e && e.message) + ')');
    _dbLoadFromCache();
  }
  _dbUpdateBadge();
  _dbMaybePopup();
}

function _dbLoadFromCache() {
  try {
    var c = JSON.parse(localStorage.getItem(DISPATCH_CFG.cacheKey) || 'null');
    if (c && c.rows) _dbItems = _dbParseRows(c.rows);
  } catch (e) {}
}

// ── Badge ───────────────────────────────────────────────────────
function _dbUpdateBadge() {
  var n = _dbUnseen().length;
  ['nav-dispatch-badge', 'menu-dispatch-badge'].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = n;
    el.style.display = n > 0 ? '' : 'none';
  });
}

// ── Popup — newest unseen announcement, once per app open ───────
// v0.9.1900 (Brad's phone test: "it flashes the dispatch board"): a signed-in
// account that has not finished its first-run setup gets the setup and the
// tour first — announcements wait until that is done.
function _dbFirstRunPending() {
  try {
    if (!(window.state && state.user && state.user.email)) return false;
    return typeof rrOnboardingSeenByCurrentAccount === 'function' && !rrOnboardingSeenByCurrentAccount();
  } catch (e) { return false; }
}
function _dbMaybePopup() {
  if (_dbPopupShown) return;
  var unseen = _dbUnseen();
  if (!unseen.length) return;
  // Don't fight the welcome card / onboarding for attention.
  // v0.9.1893: + the guided tour (it now starts by itself after first-run
  // setup), the scanning / photo ID card and the subscription screen.
  if (document.getElementById('rr-ai-usage-card') ||
      document.getElementById('gt-callout') ||
      document.getElementById('sub-screen') ||
      document.getElementById('onboarding-overlay') ||
      document.getElementById('onboarding-map-overlay') ||
      _dbFirstRunPending()) {
    setTimeout(_dbMaybePopup, 15000);
    return;
  }
  _dbPopupShown = true;
  var it = unseen[0];
  var more = unseen.length - 1;
  var ov = document.createElement('div');
  ov.id = 'db-popup';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.78);z-index:99998;display:flex;align-items:flex-start;justify-content:center;padding:18px;overflow-y:auto';
  ov.innerHTML =
    '<div style="background:var(--surface,#1a1a2e);border:1px solid var(--border,#333);border-radius:16px;max-width:460px;width:100%;padding:20px 22px 18px;color:var(--text,#eee);font-family:var(--font-body,sans-serif);max-height:calc(100vh - 36px);max-height:calc(100dvh - 36px);overflow-y:auto;-webkit-overflow-scrolling:touch;margin:auto 0;box-shadow:0 12px 40px rgba(0,0,0,0.5)">'
    + '<div style="text-align:center;margin-bottom:10px"><img src="' + DISPATCH_CFG.iconLg + '" alt="" style="width:110px;height:110px;display:inline-block"></div>'
    + '<div style="text-align:center;font-size:0.72rem;letter-spacing:0.14em;text-transform:uppercase;color:var(--gold,#d4a843);margin-bottom:4px">Incoming from the Dispatch Board</div>'
    + '<div style="font-family:var(--font-head,sans-serif);font-size:1.85rem;text-align:center;font-weight:700;margin-bottom:4px">' + _dbEsc(it.title) + '</div>'
    + '<div style="text-align:center;font-size:1.15rem;color:var(--text-dim,#888);margin-bottom:12px">'
    +   _dbEsc(_dbFmtDate(it.date))
    +   (it.type === 'Release' && it.version ? ' &nbsp;·&nbsp; <span style="background:rgba(212,168,67,0.18);border:1px solid rgba(212,168,67,0.5);color:var(--gold,#d4a843);border-radius:999px;padding:0.1rem 0.55rem;font-weight:700">What’s new in ' + _dbEsc(it.version) + '</span>' : '')
    + '</div>'
    + '<div style="font-size:1.3rem;color:var(--text-mid,#ccc);line-height:1.55;margin-bottom:14px">' + _dbBodyHtml(it.message) + '</div>'
    + (more > 0 ? '<div style="font-size:1.15rem;color:var(--text-dim,#888);text-align:center;margin-bottom:12px">' + more + ' more announcement' + (more > 1 ? 's' : '') + ' waiting on the board.</div>' : '')
    + '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">'
    +   '<button id="db-popup-open" style="padding:0.65rem 1.2rem;border-radius:9px;border:1px solid var(--border,#444);background:var(--surface2,#242440);color:var(--text,#eee);font-weight:600;font-family:inherit;font-size:0.9rem;cursor:pointer">Open Dispatch Board</button>'
    +   '<button id="db-popup-ok" style="padding:0.65rem 1.6rem;border-radius:9px;border:none;background:var(--accent,#e04028);color:#fff;font-weight:600;font-family:inherit;font-size:0.9rem;cursor:pointer">Got it</button>'
    + '</div>'
    + '</div>';
  document.body.appendChild(ov);
  document.getElementById('db-popup-ok').onclick = function () {
    _dbMarkSeen([it.id]); _dbUpdateBadge(); ov.remove();
  };
  document.getElementById('db-popup-open').onclick = function () {
    _dbMarkSeen([it.id]); ov.remove();
    var btn = document.getElementById('nav-dispatch-btn');
    showPage('dispatch', btn && btn.offsetParent ? btn : null);   // v0.9.1847: fills it in
  };
}

// ── The Dispatch Board page ─────────────────────────────────────
function dbBuildPage() {
  var page = document.getElementById('page-dispatch');
  if (!page) return;
  if (_dbItems === null) _dbLoadFromCache();
  var items = _dbItems || [];
  // Visiting the board reads everything — clear the badge.
  _dbMarkSeen(items.map(function (i) { return i.id; }));
  _dbUpdateBadge();

  var html =
    '<div style="margin-bottom:0.35rem">'
    +   '<div class="page-title" style="margin:0">The Dispatch Board</div>'
    +   '<div style="font-size:1.28rem;color:var(--text-dim,#888)">Station announcements &amp; what’s new in The Rail Roster.</div>'
    + '</div>';

  if (!items.length) {
    html += '<div style="background:var(--surface2,#222);border:1px solid var(--border,#333);border-radius:12px;padding:1.6rem;text-align:center;color:var(--text-dim,#888);font-size:1.35rem;margin-top:1rem">All quiet at the station — no announcements posted yet. Check back soon!</div>';
  } else {
    var _dis = _dbDismissed();
    var _card = function (it, dismissed) {
      var expired = _dbIsExpired(it);
      var idSafe = _dbEsc(it.id).replace(/'/g, '');
      return '<div style="position:relative;background:var(--surface2,#1e2438);border:1px solid var(--border,#333);border-left:4px solid ' + (it.type === 'Release' ? 'var(--gold,#d4a843)' : 'var(--accent,#e04028)') + ';border-radius:11px;padding:0.95rem 2.4rem 0.95rem 1.15rem;margin-top:0.85rem;' + ((expired || dismissed) ? 'opacity:0.55' : '') + '">'
        + (dismissed
            ? '<button onclick="_dbRestore(\'' + idSafe + '\')" title="Put this announcement back on the board" style="position:absolute;top:0.55rem;right:0.6rem;background:none;border:1px solid var(--border,#444);border-radius:7px;color:var(--text-dim,#888);font-size:1rem;font-weight:700;padding:0.15rem 0.5rem;cursor:pointer">Restore</button>'
            : '<button onclick="_dbDismiss(\'' + idSafe + '\')" title="Mark as read — moves to the archive at the bottom" style="position:absolute;top:0.4rem;right:0.5rem;background:none;border:none;color:var(--text-dim,#888);font-size:1.5rem;cursor:pointer;line-height:1;padding:0.2rem 0.35rem">\u2715</button>')
        + '<div style="display:flex;align-items:baseline;gap:0.6rem;flex-wrap:wrap;margin-bottom:0.25rem">'
        +   '<span style="font-family:var(--font-head,sans-serif);font-size:1.6rem;font-weight:700;color:var(--text,#eee)">' + _dbEsc(it.title) + '</span>'
        +   (it.type === 'Release'
              ? '<span style="background:rgba(212,168,67,0.18);border:1px solid rgba(212,168,67,0.5);color:var(--gold,#d4a843);border-radius:999px;padding:0.12rem 0.7rem;font-size:1rem;font-weight:700;letter-spacing:0.05em;text-transform:uppercase">Release' + (it.version ? ' ' + _dbEsc(it.version) : '') + '</span>'
              : '<span style="background:rgba(224,64,40,0.15);border:1px solid rgba(224,64,40,0.45);color:#e88;border-radius:999px;padding:0.12rem 0.7rem;font-size:1rem;font-weight:700;letter-spacing:0.05em;text-transform:uppercase">News</span>')
        +   (expired ? '<span style="font-size:1rem;color:var(--text-dim,#888);letter-spacing:0.05em;text-transform:uppercase">Departed</span>' : '')
        +   '<span style="margin-left:auto;font-size:1.1rem;color:var(--text-dim,#888)">' + _dbEsc(_dbFmtDate(it.date)) + '</span>'
        + '</div>'
        + '<div style="font-size:1.3rem;color:var(--text-mid,#ccc);line-height:1.55">' + _dbBodyHtml(it.message) + '</div>'
        + '</div>';
    };
    var _active = items.filter(function (x) { return _dis.indexOf(x.id) < 0; });
    var _read   = items.filter(function (x) { return _dis.indexOf(x.id) >= 0; });
    if (_active.length) {
      _active.forEach(function (it) { html += _card(it, false); });
    } else {
      html += '<div style="background:var(--surface2,#222);border:1px solid var(--border,#333);border-radius:12px;padding:1.3rem;text-align:center;color:var(--text-dim,#888);font-size:1.35rem;margin-top:1rem">All caught up \u2014 you\u2019ve read everything on the board.</div>';
    }
    if (_read.length) {
      html += '<div style="margin-top:1.2rem">'
        + '<button onclick="_dbToggleArchive()" style="background:none;border:none;color:var(--text-dim,#888);font-family:var(--font-body,sans-serif);font-size:1.2rem;font-weight:600;cursor:pointer;padding:0.3rem 0.2rem">'
        + (window._dbArchiveOpen ? '\u25be Hide read announcements' : '\u25b8 Read announcements (' + _read.length + ') \u2014 show')
        + '</button></div>';
      if (window._dbArchiveOpen) {
        _read.forEach(function (it) { html += _card(it, true); });
      }
    }
  }
  // Full-page backdrop: the board artwork as a big centered watermark
  // behind the cards (absolute layer, pointer-events off, content above).
  page.style.position = 'relative';
  // v0.9.1869: #db-board names the box the tour rings — #page-dispatch itself is
  // display:contents and has no box of its own.
  page.innerHTML =
    '<div style="position:absolute;inset:0;background:url(' + DISPATCH_CFG.iconBg + ') center center / min(92%, 640px) no-repeat;pointer-events:none"></div>'
    + '<div id="db-board" style="position:relative">' + html + '</div>';
}

// v0.9.1847: the Dispatch Board's builder on THE ONE LIST (config.js).
window.rrRegisterPage('dispatch', function () { dbBuildPage(); });

// ── Injection: page div, sidebar item, account-menu item ────────
function _dbInjectUI() {
  // Page div (showPage needs it to exist)
  if (!document.getElementById('page-dispatch')) {
    var main = document.getElementById('main-content');
    if (!main) return false;
    var pg = document.createElement('div');
    pg.className = 'page';
    pg.id = 'page-dispatch';
    main.appendChild(pg);
  }
  // Sidebar item — bottom section, directly above "Sync from Sheet"
  var sidebar = document.querySelector('.sidebar');
  if (!sidebar) return false;
  if (!document.getElementById('nav-dispatch-btn')) {
    var refreshBtn = sidebar.querySelector('#refresh-btn');
    var homeSection = refreshBtn ? refreshBtn.parentElement : sidebar.querySelector('.nav-section');
    if (!homeSection) return false;
    var btn = document.createElement('button');
    btn.className = 'nav-item';
    btn.id = 'nav-dispatch-btn';
    btn.setAttribute('data-ctip', 'Station announcements and what’s new in the app.');
    btn.onclick = function () { showPage('dispatch', this); };   // v0.9.1847: showPage fills it in (THE ONE LIST)
    btn.innerHTML =
      '<img src="' + DISPATCH_CFG.iconSm + '" alt="" style="width:17px;height:17px;border-radius:50%;flex-shrink:0">'
      + 'Dispatch Board'
      + '<span class="nav-badge" id="nav-dispatch-badge" style="display:none;background:var(--accent);color:var(--ink-on-accent)">0</span>';
    if (refreshBtn) homeSection.insertBefore(btn, refreshBtn);
    else homeSection.appendChild(btn);
  }
  // Account menu entry (reachable on mobile, where the sidebar hides)
  var menu = document.getElementById('account-menu');
  if (menu && !document.getElementById('menu-dispatch-btn')) {
    var mbtn = document.createElement('button');
    mbtn.className = 'account-menu-item';
    mbtn.id = 'menu-dispatch-btn';
    mbtn.onclick = function () {
      if (typeof toggleAccountMenu === 'function') toggleAccountMenu();
      var nb = document.getElementById('nav-dispatch-btn');
      showPage('dispatch', nb && nb.offsetParent ? nb : null);   // v0.9.1847: fills it in
    };
    mbtn.innerHTML =
      '<img src="' + DISPATCH_CFG.iconSm + '" alt="" style="width:15px;height:15px;border-radius:50%">'
      + 'Dispatch Board'
      + '<span id="menu-dispatch-badge" style="display:none;margin-left:auto;background:var(--accent,#e04028);color:#fff;border-radius:999px;font-size:0.68rem;font-weight:700;padding:0.05rem 0.45rem">0</span>';
    var firstItem = menu.querySelector('.account-menu-item');
    if (firstItem) menu.insertBefore(mbtn, firstItem);
    else menu.appendChild(mbtn);
  }
  return true;
}

// ── Boot: wait for the app shell + a signed-in session ──────────
(function _dbBoot() {
  var tries = 0;
  var t = setInterval(function () {
    tries++;
    if (tries > DISPATCH_CFG.pollMax) { clearInterval(t); return; }
    var appEl = document.getElementById('app');
    var shellReady = _dbInjectUI();
    var appActive = appEl && appEl.classList.contains('active');
    var dataReady = shellReady && appActive
      && typeof sheetsGet === 'function'
      && window.state && state.masterSheetId;
    // v0.9.1815: the popup must not decide before the account's settings have
    // arrived (they carry what was already shown on another device). Wait for
    // the first pull to finish, capped at syncWaitTries × pollMs (≈30 s) so a
    // slow or failed pull only delays the board, never silences it.
    var prefsSettled = window._rrPrefsSyncDone === true || tries > DISPATCH_CFG.syncWaitTries;
    if (dataReady && prefsSettled) {
      clearInterval(t);
      // v0.9.1816: publish what THIS device already showed to the account —
      // a device that read announcements before v1815 has them only locally,
      // and the other devices would show those again until it saw a new one.
      // _dbMarkSeen([]) writes the union of local + account to both.
      try { if (_dbListAt(DISPATCH_CFG.seenKey).some(function (id) { return _dbListAt(DISPATCH_CFG.seenSyncKey).indexOf(id) < 0; })) _dbMarkSeen([]); } catch (e) {}
      _dbDecideStart();   // 2026-12-03: new customer → only announcements from today on
      dbFetchAnnouncements();
      // Not decided yet (the settings had not arrived when the wait ran out —
      // e.g. a long sign-up): keep watching, and decide the moment a
      // successful settings pull lands, then count and pop up as usual.
      if (!_dbStartKnown()) {
        var waits = 0;
        var w = setInterval(function () {
          waits++;
          if (waits > DISPATCH_CFG.pollMax) { clearInterval(w); return; }
          // Either way out — the start arrived WITH the account's settings
          // (an existing customer's '0'), or a successful pull lets this device
          // decide — the count and the pop-up are brought up to date.
          if (_dbStartKnown() || window._rrPrefsSyncOk === true) {
            clearInterval(w);
            _dbDecideStart();      // nothing to do when already known
            _dbUpdateBadge();
            _dbMaybePopup();
          }
        }, DISPATCH_CFG.pollMs);
      }
    }
  }, DISPATCH_CFG.pollMs);
})();
