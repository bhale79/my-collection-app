// ═══════════════════════════════════════════════════════════════
// PREFERENCES — buildPrefsPage, health check, admin tools
// Loaded after app.js. Reads from state, _prefGet, _prefSet.
// ═══════════════════════════════════════════════════════════════

// v0.9.652/653 (Brad): the What-I-Collect toggles rebuild the whole prefs
// page AND re-render dashboard/browse — several of those reset scroll, so the
// user was bounced to the top after every checkbox click. v0.9.653: snapshot
// the scroll BEFORE any re-render (v652 captured too late), restore after —
// twice (rAF + 60ms) because late renders can scroll again.
function _prefsScrollSnapshot() {
  var saves = [];
  try {
    saves.push([null, window.scrollY || window.pageYOffset || 0]);   // window
    var n = document.getElementById('prefs-content');
    while (n && n !== document.body && n !== document.documentElement) {
      if (n.scrollTop > 0) saves.push([n, n.scrollTop]);
      n = n.parentElement;
    }
    var se = document.scrollingElement;
    if (se && se.scrollTop > 0) saves.push([se, se.scrollTop]);
  } catch (e) {}
  var apply = function() {
    try {
      saves.forEach(function(sv) {
        if (sv[0] === null) window.scrollTo(0, sv[1]);
        else sv[0].scrollTop = sv[1];
      });
    } catch (e) {}
  };
  return function() { requestAnimationFrame(apply); setTimeout(apply, 60); };
}
function _rebuildPrefsKeepScroll() {
  var restore = _prefsScrollSnapshot();
  buildPrefsPage();
  restore();
}

// v0.9.884 (Brad): Preferences row — open the Drive photos folder.
// Uses the cached folder id when present; otherwise runs Drive setup
// once (same folders the photo uploads use) and then opens it.
async function _prefsOpenPhotosFolder() {
  // v0.9.2047 (known-problems sweep): the tab is opened inside the tap; the
  // first-time Drive setup below is a wait iPhone Safari will not open after.
  var _pfTab = rrOpenLater();
  try {
    var pid = (typeof driveCache !== 'undefined' && driveCache.photosId) || localStorage.getItem('lv_photos_id');
    if (!pid && typeof driveEnsureSetup === 'function') {
      showToast('Finding your photo folder…', 2000);
      await driveEnsureSetup();
      pid = (typeof driveCache !== 'undefined' && driveCache.photosId) || '';
    }
    if (!pid) { _pfTab.drop(); showToast('Photo folder not set up yet — add a photo to an item first', 3500, true); return; }
    _pfTab.go('https://drive.google.com/drive/folders/' + pid);
  } catch (e) {
    _pfTab.drop();
    console.warn('[Prefs] photos folder open:', e);
    showToast((typeof rrIsSignInError === 'function' && rrIsSignInError(e))
      ? 'You\u2019re signed out \u2014 sign in to open your photo folder'
      : 'Could not open the photo folder \u2014 check your connection', 3000, true);   // v0.9.1710 (press audit B3)
  }
}
if (typeof window !== 'undefined') window._prefsOpenPhotosFolder = _prefsOpenPhotosFolder;

// ── v0.9.1891: MY SUBSCRIPTION row (Account section) ─────────────────────
// Reads the backend's answer (window._subState, vault.js subCheck — relay
// v4.1 asks Stripe directly). Shows where the person stands in plain words
// and, for anyone with a Stripe subscription, a "Manage" button to Stripe's
// own customer page (update the card, see receipts, cancel) — the Terms page
// promises that link "in the app". Beta testers see their free-until date
// and no button (they have no Stripe subscription). Nothing is shown until
// the answer is in; the row fills in when it arrives (rr:substate).
// Price wording comes from rrPriceWords (config.js) — never typed here.
function _prefsSubRowHtml() {
  try {
    if (typeof rrStaffCan === 'function' && !rrStaffCan('billing')) return '';   // TRR Pro staff PINs: billing is the owner's
    var s = window._subState;
    var rec = (typeof rrRecordingMode === 'function' && rrRecordingMode() && typeof rrRecordingRenewsIso === 'function');
    // pricewords: the recording member renews at the member price, like every paying member after the first year.
    if (rec) s = { sub: 'active', paidThrough: rrRecordingRenewsIso(), portalLink: (s && s.portalLink) || '',
                   yearCents: (typeof rrPriceCents === 'function' && typeof RR_PRICE_MEMBER_TEXT !== 'undefined') ? rrPriceCents(RR_PRICE_MEMBER_TEXT) : 0 };   // v0.9.1991: a paying member, signed up RR_RECORDING_MEMBER_MONTHS ago
    if (!s || !s.sub) return '';
    var esc = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    var d = function (iso) { return iso ? (typeof _formatDateLong === 'function' ? _formatDateLong(iso) : iso) : ''; };   // v0.9.1893: money dates in words
    // v0.9.2040: a Pro account says so ("Pro — Renews …"). The regular price
    // is not quoted to a Pro account (Pro's price is not set yet — it comes
    // from the Stripe receipt, not from here). rrPlan() is the one reader.
    // Pro Lite (2026-11-27): plan 'lite' says "Pro Lite" the same way.
    var _plan = (typeof rrPlan === 'function' && !rec) ? rrPlan() : 'regular';
    var isPro = (typeof RR_PLAN_PRO !== 'undefined' && _plan === RR_PLAN_PRO) || (typeof RR_PLAN_LITE !== 'undefined' && _plan === RR_PLAN_LITE);
    var proWord = isPro ? ((typeof RR_PLAN_WORDS !== 'undefined' && RR_PLAN_WORDS[_plan]) || '') : '';
    // pricewords (2026-12-14): the sentences come from rrPriceWords (config.js). A paying
    // member's line says what Stripe will REALLY charge next (yearCents) — '' when unknown.
    var pw = function (k) { return (!isPro && typeof rrPriceWords === 'function') ? rrPriceWords(k, s) : ''; };
    var line = '', btn = '';
    var email = String((state.user && state.user.email) || '');
    var portal = s.portalLink ? s.portalLink + (s.portalLink.indexOf('?') < 0 ? '?' : '&') + 'prefilled_email=' + encodeURIComponent(email) : '';
    if (s.sub === 'beta') {
      line = s.freeUntil ? 'Beta tester \u2014 free until ' + d(s.freeUntil) : 'Beta tester \u2014 free';
      if (proWord) line = proWord + line.slice('Beta tester'.length);   // v0.9.2040: a business made Pro by hand
    } else if (s.sub === 'trial') {
      var tp = pw('trialrow');
      line = 'Free trial' + (s.trialEnds ? ' \u2014 ends ' + d(s.trialEnds) : '') + (tp ? '. Then ' + tp + '.' : '.');
      if (s.cancelAtPeriodEnd) line = 'Free trial' + (s.trialEnds ? ' \u2014 ends ' + d(s.trialEnds) : '') + '. You cancelled, so you will not be charged.';
    } else if (s.sub === 'active') {
      line = s.cancelAtPeriodEnd
        ? 'Paid through ' + d(s.paidThrough) + '. You cancelled, so it will not renew.'
        : 'Renews ' + d(s.paidThrough) + (pw('yearly') ? ' \u2014 ' + pw('yearly') : '') + '.';
    } else if (s.sub === 'expired') {
      line = 'Your subscription has ended.';
    } else {
      return '';
    }
    if (proWord && s.sub !== 'beta' && s.sub !== 'expired') line = proWord + ' \u2014 ' + line;
    if (portal && s.sub !== 'beta') {
      btn = '<a class="pref-btn" href="' + esc(portal) + '" target="_blank" rel="noopener" style="text-decoration:none">Manage \u2197</a>';
    }
    return '<div class="pref-row-label"><strong>My Subscription</strong><span>' + esc(line) + '</span></div>' +
           (btn ? '<div style="display:flex;gap:0.5rem;align-items:center;flex-shrink:0">' + btn + '</div>' : '');
  } catch (e) { return ''; }
}
if (typeof window !== 'undefined') {
  window._prefsSubRowHtml = _prefsSubRowHtml;
  try {
    window.addEventListener('rr:substate', function () {
      var row = document.getElementById('pref-sub-row');
      if (!row) return;
      var h = _prefsSubRowHtml();
      row.innerHTML = h;
      row.style.display = h ? '' : 'none';
    });
  } catch (e) {}
}

// ── Owner tools — Recording mode (v0.9.1697, Session 93) ──────────────────
// Brad records the help-menu videos on his own account, which is an owner
// account, so the app shows him tools no ordinary user has. Recording mode makes
// his copy behave like a stranger's for as long as it is on.
//
// TWO THINGS TO KNOW BEFORE EDITING THIS:
//
// 1. The gate here is rrIsRealOwner(), NOT the recording-mode-aware _isOwner()
//    that every gated feature uses. That is deliberate. This row is the OFF
//    switch; gate it the same way as the features and turning recording mode on
//    would hide the way back, leaving nothing but clearing site data.
//
// 2. Flipping it RELOADS the page. yardmaster.js and maintenance.js inject
//    their nav items and pages once at boot, so a live toggle would leave
//    half-attached buttons behind. A reload is the honest answer and costs
//    about a second.
function _prefsOwnerToolsHtml() {
  try {
    if (typeof rrIsRealOwner !== 'function' || !rrIsRealOwner()) return '';
    var on = (typeof rrRecordingMode === 'function') && rrRecordingMode();
    return ''
      + '<div class="pref-section">'
      +   '<div class="pref-section-title" onclick="_togglePrefSection(this)" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center">'
      +     'Owner tools <span style="font-size:0.7rem;color:var(--text-dim);transition:transform 0.2s">\u25b6</span>'
      +   '</div>'
      +   '<div class="pref-section-body" style="display:none">'
      +     '<div class="pref-row">'
      +       '<div class="pref-row-label">'
      +         '<strong>Recording mode</strong>'
      +         '<span>Hide the owner-only tools so this looks like an ordinary member\u2019s app \u2014 for screen recordings and screenshots. '
      +         'Hides the Yardmaster\u2019s Office, Workbench, Parts Bin, the Maintenance card on items, and the stock-photo tools. '
      +         'Nothing is deleted and no data moves. Only you can see this switch.</span>'
      +       '</div>'
      +       '<label class="pref-toggle" title="recording-mode">'
      +         '<input type="checkbox" id="ptog-recording-mode"' + (on ? ' checked' : '')
      +           ' onchange="_prefsToggleRecordingMode(this.checked)">'
      +         '<div class="pref-toggle-track"></div>'
      +       '</label>'
      +     '</div>'
      +     _prefsMasterEditsRowHtml()
      +     (on
        ? '<div class="pref-row"><div class="pref-row-label"><span style="color:var(--accent2);font-weight:600">'
          + 'Recording mode is ON \u2014 your owner tools are hidden. Turn it off here when you are done recording.'
          + '</span></div></div>'
        : '')
      +   '</div>'
      + '</div>';
  } catch (e) { return ''; }
}

// ── Owner tools — Allow master edits (v0.9.1952) ─────────────────────────
// Brad, 2026-10-14: "yes" to a button that asks Google for the full Sheets
// permission. The app signs in with narrow access ("only files the app made");
// writing a fix to the MASTER catalog sheet needs the full Sheets permission,
// and only a click from the account holder may ask Google for it (a script in
// the page is refused, rightly). One row, shown only to RR_MASTER_EDITOR_EMAILS
// (config.js): it says whether THIS sign-in already carries the permission
// (Google's own answer — _rrPassHasScope) and, if not, offers the button.
function _prefsIsMasterEditor() {
  try {
    var em = String((window.state && window.state.user && window.state.user.email) || '').toLowerCase();
    return !!em && (typeof RR_MASTER_EDITOR_EMAILS !== 'undefined') && RR_MASTER_EDITOR_EMAILS.indexOf(em) >= 0;
  } catch (e) { return false; }
}
function _prefsMasterEditsRowHtml() {
  try {
    if (!_prefsIsMasterEditor()) return '';
    var has = (typeof _rrPassHasScope === 'function') && (typeof SCOPE_SHEETS_FULL !== 'undefined') && _rrPassHasScope(SCOPE_SHEETS_FULL);
    return ''
      + '<div class="pref-row" id="pref-master-edits">'
      +   '<div class="pref-row-label">'
      +     '<strong>Allow master edits</strong>'
      +     '<span>Lets the app write fixes to the master catalog sheet. Google opens a window for you to approve, once; '
      +     'after that it stays on for your account. Only you can see this.</span>'
      +   '</div>'
      +   (has
        ? '<span id="pref-master-edits-on" style="color:var(--t-green);font-weight:700;white-space:nowrap">\u2713 Allowed</span>'
        : '<button id="pref-master-edits-btn" class="pref-btn" onclick="_prefsAllowMasterEdits()" style="white-space:nowrap">Allow</button>')
      + '</div>';
  } catch (e) { return ''; }
}
// v0.9.1953: the click asks for the permission that LASTS first (Google's code
// window + the relay's renewal key — _rrLinkLastingScope); only when that road
// is not there at all does it open the one-hour window, inside the same click.
function _prefsAllowMasterEdits() {
  if (!_prefsIsMasterEditor()) return;
  var finish = function (ok, lasting) {
    if (typeof showToast === 'function') {
      showToast(!ok ? 'Google did not give the permission \u2014 nothing changed.'
                : (lasting ? '\u2713 Master edits allowed \u2014 it stays on for your account'
                           : '\u2713 Master edits allowed for this hour'), ok ? 3000 : 4000, !ok);
    }
    if (typeof buildPrefsPage === 'function') buildPrefsPage();
  };
  try {
    var started = (typeof _rrLinkLastingScope === 'function' && typeof SCOPE_SHEETS_FULL !== 'undefined')
      && _rrLinkLastingScope(SCOPE_SHEETS_FULL, finish);
    if (started) return;
    if (typeof _ensureFullSheetsScope !== 'function') return finish(false, false);
    _ensureFullSheetsScope().then(function (ok) { finish(ok, false); }, function () { finish(false, false); });
  } catch (e) {
    if (typeof showToast === 'function') showToast('Could not ask Google for the permission.', 3500, true);
  }
}
if (typeof window !== 'undefined') { window._prefsAllowMasterEdits = _prefsAllowMasterEdits; }

function _prefsToggleRecordingMode(on) {
  try {
    if (typeof rrSetRecordingMode !== 'function') return;
    rrSetRecordingMode(!!on);
    if (typeof showToast === 'function') {
      showToast(on ? 'Recording mode ON \u2014 reloading as an ordinary member\u2026'
                   : 'Recording mode OFF \u2014 reloading with your owner tools\u2026', 2200);
    }
    setTimeout(function () { location.reload(); }, 700);
  } catch (e) {
    if (typeof showToast === 'function') showToast('Could not switch recording mode.', 3500, true);
  }
}

// v0.9.1920 (Brad: "Yes, add the box"): Preferences → Account → Your name.
// Saved through _prefSet (it follows the account to every device); blank =
// back to the Google name. Repaints everything that shows the name at once.
function _prefsSetDisplayName(v) {
  try {
    _prefSet(RR_DISPLAY_NAME_KEY, String(v || '').trim().slice(0, 40));
    if (typeof updateUserUI === 'function') updateUserUI();
    if (typeof rrPaintGreeting === 'function') rrPaintGreeting();
    if (typeof rrSheetNameRefresh === 'function') rrSheetNameRefresh();   // v0.9.1994: the sheet's name follows
    if (typeof showToast === 'function') showToast(String(v || '').trim() ? '\u2713 Name saved' : '\u2713 Using your Google name');
  } catch (e) { if (typeof showToast === 'function') showToast('Could not save your name.', 3500, true); }
}

// v0.9.1865: opts.disabled greys the switch out (it cannot be clicked);
// opts.checked overrides what the stored value says — for a switch that only
// counts while another one is on (the spot inside the place).
// 2026-12-10 (prefstidy): top level, so Preferences AND the "What I track"
// screen (_openUserFieldsModal) draw switches the same way, with the same ids
// (ptog-<id>) every other door already finds (_onPrefChange, _ufToggle,
// browse.js, scan-shelve.js).
function _prefToggleHtml(id, key, def, opts) {
  const _o = opts || {};
  const _def = def == null ? 'false' : def;
  const _on = (typeof _o.checked === 'boolean') ? _o.checked : (_prefGet(key, _def) === 'true');
  return `
    <label class="pref-toggle" title="${id}">
      <input type="checkbox" id="ptog-${id}" ${_on ? 'checked' : ''}${_o.disabled ? ' disabled' : ''}
        onchange="_prefSet('${key}', this.checked?'true':'false'); _onPrefChange('${id}', this.checked)">
      <div class="pref-toggle-track"></div>
    </label>`;
}
if (typeof window !== 'undefined') window._prefToggleHtml = _prefToggleHtml;

function buildPrefsPage() {
  try { _prefSyncPhotoReads(); } catch (e) {}   // v0.9.1775
  const el = document.getElementById('prefs-content');
  if (!el) return;

  const u = state.user || {};
  const sheetId = state.personalSheetId || '';
  const cacheTs = parseInt(localStorage.getItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ts') : 'lv_personal_cache_ts')) || '0');
  const cacheDateStr = cacheTs ? new Date(cacheTs).toLocaleString() : 'Not cached';
  const cacheSize = (() => { try { return (JSON.stringify(JSON.parse(localStorage.getItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('') : 'lv_personal_cache'))||'{}')).length / 1024).toFixed(1) + ' KB'; } catch(e) { return '—'; } })();

  // v0.9.1865 / 2026-12-10 (prefstidy): THE switch helper is _prefToggleHtml
  // (top level) — the page and the "What I track" screen draw switches with it.
  const toggle = _prefToggleHtml;
  // v0.9.1865 (Brad: "location and location details should be managed
  // together"): the spot switch sits right under the place switch and only
  // works while that one is on — drawn in "What I track about each item"
  // (_ufTrackSwitchesHtml) since 2026-12-10 prefstidy.

  const avatarHtml = u.picture
    ? `<div class="pref-avatar"><img src="${u.picture}" alt="${u.name||''}"></div>`
    : `<div class="pref-avatar">${(u.name||'?')[0].toUpperCase()}</div>`;

  el.innerHTML = `

    <!-- ── 1. Account ─────────────────────────── -->
    <div class="pref-section">
      <div class="pref-section-title" onclick="_togglePrefSection(this)" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center">Account <span style="font-size:0.7rem;color:var(--text-dim);transition:transform 0.2s">▼</span></div>
      <div class="pref-section-body">
      <div class="pref-account-card">
        ${avatarHtml}
        <div style="flex:1;min-width:0">
          <div style="font-weight:700;font-size:0.95rem;color:var(--text)">${u.name || 'Not signed in'}</div>
          <div style="font-size:0.8rem;color:var(--text-dim);margin-top:0.1rem">${u.email || ''}</div>
        </div>
        <button class="pref-btn danger" onclick="handleSignOut()">Sign Out</button>
      </div>
      <div class="pref-row">
        <div class="pref-row-label">
          <strong>Your name</strong>
          <span>What the app calls you — the greeting, the account button and your reports. Leave it blank to use your Google name.</span>
        </div>
        <input id="pref-display-name" type="text" maxlength="40" placeholder="${(u.name || '').replace(/"/g, '&quot;').replace(/</g, '&lt;')}" value="${String(_prefGet(RR_DISPLAY_NAME_KEY, '') || '').replace(/"/g, '&quot;').replace(/</g, '&lt;')}"
          onchange="_prefsSetDisplayName(this.value)"
          style="width:12rem;max-width:100%;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.45rem 0.6rem;color:var(--text);font-family:var(--font-body);font-size:0.88rem;box-sizing:border-box">
      </div>
      <div class="pref-row" id="pref-sub-row" style="${_prefsSubRowHtml() ? '' : 'display:none'}">${_prefsSubRowHtml()}</div>
      <div class="pref-row">
        <div class="pref-row-label">
          <strong>My Collection Sheet</strong>
          <span>Open your Google Sheet</span>
        </div>
        <div style="display:flex;gap:0.5rem;align-items:center;flex-shrink:0">
          <a id="nav-sheet-link-p" href="${sheetId ? 'https://docs.google.com/spreadsheets/d/'+sheetId : '#'}" target="_blank"
            class="pref-btn" onclick="return _sheetLinkClick(event)" style="text-decoration:none">Open ↗</a>
        </div>
      </div>
      <div class="pref-row">
        <div class="pref-row-label">
          <strong>My Collection Photos</strong>
          <span>Open your photo folder in Google Drive</span>
        </div>
        <button class="pref-btn" onclick="_prefsOpenPhotosFolder()">Open ↗</button>
      </div>
      <div class="pref-row">
        <div class="pref-row-label">
          <strong>Back Up My Collection</strong>
          <span>Saves a snapshot to your Google Drive</span>
        </div>
        <button class="pref-btn" onclick="uiBackupNow()">Back Up Now</button>
      </div>
      <div class="pref-row">
        <div class="pref-row-label">
          <strong>View Backups</strong>
          <span>See your saved snapshots in Google Drive</span>
        </div>
        <button class="pref-btn" onclick="uiBackupList()">View</button>
      </div>
      <!-- v0.9.1763: the other half of the v1762 safety net. Every removed row
           is kept; this is where you put one back, without opening the sheet. -->
      <div class="pref-row">
        <div class="pref-row-label">
          <strong>Recently Removed</strong>
          <span>Put something back that you removed by mistake</span>
        </div>
        <button class="pref-btn" onclick="uiTrashList()">View</button>
      </div>
      </div>
    </div>

    <!-- ── 2. Collection ──────────────────────── -->
    <div class="pref-section">
      <div class="pref-section-title" onclick="_togglePrefSection(this)" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center">Collection <span style="font-size:0.7rem;color:var(--text-dim);transition:transform 0.2s">▶</span></div>
      <div class="pref-section-body" style="display:none">
      <!-- 2026-12-10 (prefstidy, [stated] Brad 17:47 CT "we have way to many
           options it can be overwelming" → 17:52 CT "yes"): twelve rows became
           two. "What I track about each item" opens ONE screen with the storage
           place / spot / sub type / worth switches (same settings, same ids)
           and the extra columns; "Starting values for new items" opens the six
           default boxes. Words: config.js RR_PREFS_TRACK. Items Per Page moved
           to Display. Nothing saved changed. -->
      <div class="pref-row" id="pref-row-track">
        <div class="pref-row-label"><strong>${RR_PREFS_TRACK.title}</strong><span>${RR_PREFS_TRACK.help}</span><span id="pref-track-summary" style="color:var(--accent2);font-weight:600;margin-top:0.15rem">${_prefsTrackSummary()}</span></div>
        <button class="pref-btn" id="pref-track-open" onclick="_openUserFieldsModal()">${RR_PREFS_TRACK.open}</button>
      </div>
      <div class="pref-row" id="pref-row-defaults">
        <div class="pref-row-label"><strong>${RR_PREFS_TRACK.defTitle}</strong><span>${RR_PREFS_TRACK.defHelp}</span><span id="pref-defaults-summary" style="color:var(--accent2);font-weight:600;margin-top:0.15rem">${_prefsDefaultsSummary()}</span></div>
        <button class="pref-btn" id="pref-defaults-open" onclick="_openDefaultsModal()">${RR_PREFS_TRACK.defOpen}</button>
      </div>

      <!-- v0.9.1927 (Brad): the daily reads switch belongs to Auto Read, a beta
           feature. Everyone else's Photo ID is free and has nothing to switch. -->
      ${((typeof rrAutoReadOn === 'function') && rrAutoReadOn()) ? `
      <div style="font-size:0.78rem;font-weight:600;color:var(--text-mid);padding:0.75rem 0.2rem 0.35rem;letter-spacing:0.03em;text-transform:uppercase">Photo ID</div>
      <div class="pref-row" style="flex-direction:column;align-items:flex-start;gap:0.4rem">
        <label style="display:flex;align-items:center;gap:0.5rem;cursor:pointer;user-select:none;width:100%">
          <input id="pref-ai-opt" type="checkbox" class="rr-tap-box"
                 style="width:1rem;height:1rem;cursor:pointer;accent-color:var(--accent)"
                 ${(typeof rrAiOptedOut === 'function' && rrAiOptedOut()) ? '' : 'checked'}
                 onchange="_togglePrefPhotoReads(this.checked)">
          <span style="font-size:0.85rem;font-weight:600">Use my daily photo ID reads</span>
        </label>
        <div style="font-size:0.78rem;color:var(--text-dim);line-height:1.5">Every photo is checked free first — printed numbers and barcodes cost nothing. This only controls what happens when the free readers can't tell: on, the photo gets a closer read from your daily allowance; off, you're asked to type the number or search instead.</div>
        <div id="pref-ai-left" style="font-size:0.78rem;color:var(--accent2);font-weight:600">${(typeof rrAiRemainingLabel === 'function' && rrAiRemainingLabel()) || ((typeof rrAiOptedOut === 'function' && rrAiOptedOut()) ? 'Off — free readers only' : 'checking reads left…')}</div>
      </div>` : ''}

      <!-- v0.9.1909 (Brad, 2026-10-09): ONE "What I collect" choice — the exact
           lines a member collects. It used to be three separate lists here
           (scales, makers, time periods) that the setup screen never wrote,
           so the two screens disagreed and one tick on setup turned on a
           whole period. The Change button opens the SAME picker setup uses. -->
      <div style="font-size:0.78rem;font-weight:600;color:var(--text-mid);padding:0.75rem 0.2rem 0.35rem;letter-spacing:0.03em;text-transform:uppercase">What I Collect</div>
      <div class="pref-row" id="pref-collect-row" style="flex-direction:column;align-items:flex-start;gap:0.5rem">
        <div id="pref-collect-summary" style="font-size:0.85rem;color:var(--text);line-height:1.5">${_prefCollectSummaryHtml()}</div>
        <div style="font-size:0.78rem;color:var(--text-dim);line-height:1.5">The catalog shows only these lines. Anything you already own always shows, whatever is ticked here.</div>
        <button type="button" id="pref-collect-change" class="pref-btn" onclick="rrOpenCollectPicker()" style="padding:0.55rem 1rem;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);font-size:0.85rem;font-weight:600;cursor:pointer">Change what I collect</button>
      </div>

      </div>
    </div>

    <!-- ── 3. Display ─────────────────────────── -->
    <div class="pref-section">
      <div class="pref-section-title" onclick="_togglePrefSection(this)" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center">Display <span style="font-size:0.7rem;color:var(--text-dim);transition:transform 0.2s">▶</span></div>
      <div class="pref-section-body" style="display:none">
      <div class="pref-row">
        <div class="pref-row-label"><strong>${(window.A11Y && window.A11Y.ui && window.A11Y.ui.themeLabel) || 'Theme'}</strong><span>${(window.A11Y && window.A11Y.ui && window.A11Y.ui.themeHint) || 'App color scheme'}</span></div>
        <select class="pref-select" id="pref-theme" onchange="_prefSet('lv_theme', this.value); applyTheme(); buildPrefsPage()">
          ${(() => {
            var opts = (window.A11Y && window.A11Y.theme && window.A11Y.theme.options) || [
              {key:'dark',label:'🌙 Dark'},{key:'light',label:'☀️ Light'},{key:'system',label:'💻 System'}
            ];
            var current = _prefGet((window.A11Y && window.A11Y.theme && window.A11Y.theme.storageKey) || 'lv_theme', (window.A11Y && window.A11Y.theme && window.A11Y.theme.defaultKey) || 'dark');
            return opts.map(function(o){ return '<option value="'+o.key+'"'+(current===o.key?' selected':'')+'>'+o.label+'</option>'; }).join('');
          })()}
        </select>
      </div>
      ${(typeof rrAppearanceOn === 'function' && rrAppearanceOn()) ? `
      <div class="pref-row">
        <div class="pref-row-label"><strong>🎨 Appearance</strong><span>${(typeof window.rrAppearanceCanEdit === 'function' && !window.rrAppearanceCanEdit())
          ? 'Pick a ready-made look. Designing your own needs the room of a desktop screen.'
          : "Build your own look — paste a logo, match its colors, then preview it across the app before you keep it."}</span></div>
        <button class="pref-select" style="cursor:pointer;text-align:center" onclick="openAppearance()">${(typeof window.rrAppearanceCanEdit === 'function' && !window.rrAppearanceCanEdit()) ? 'Choose a Look' : 'Open Editor'}</button>
      </div>` : ''}
      <div class="pref-row">
        <div class="pref-row-label"><strong>${(window.A11Y && window.A11Y.ui && window.A11Y.ui.fontScaleLabel) || 'Text Size'}</strong><span>${(window.A11Y && window.A11Y.ui && window.A11Y.ui.fontScaleHint) || 'Makes all text in the app bigger or smaller.'}</span></div>
        <select class="pref-select" id="pref-font-scale" onchange="setFontScale(this.value); buildPrefsPage()">
          ${(() => {
            var cfg = (window.A11Y && window.A11Y.fontScale) || { options: [{key:'normal',label:'Normal',pct:100}], defaultKey: 'normal', storageKey: 'lv_font_scale' };
            var current = _prefGet(cfg.storageKey, cfg.defaultKey);
            return (cfg.options || []).map(function(o){ return '<option value="'+o.key+'"'+(current===o.key?' selected':'')+'>'+o.label+' ('+o.pct+'%)</option>'; }).join('');
          })()}
        </select>
      </div>
      <!-- 2026-12-10 (prefstidy): moved here from Collection — it is about how lists look -->
      <div class="pref-row">
        <div class="pref-row-label"><strong>Items Per Page</strong><span>How many rows show per page when browsing. More per page means less clicking through pages, but very large lists may load a little slower.</span></div>
        <select class="pref-select" id="pref-page-size" onchange="_prefSet('lv_page_size', this.value); state.pageSize=parseInt(this.value); state.currentPage=1; if(document.getElementById('page-browse').classList.contains('active')) renderBrowse()">
          ${[25,50,100,200].map(n=>`<option value="${n}" ${_prefGet('lv_page_size','50')===String(n)?'selected':''}>${n}</option>`).join('')}
        </select>
      </div>
      <div class="pref-row">
        <div class="pref-row-label"><strong>Upgrade Condition Threshold</strong><span>Flag items below this condition</span></div>
        <select class="pref-select" id="pref-upgrade-thresh" onchange="_prefSet('lv_upgrade_thresh', this.value)">
          ${[...Array(9)].map((_,i)=>{const v=String(i+1); return `<option value="${v}" ${_prefGet('lv_upgrade_thresh','7')===v?'selected':''}>${v} or below</option>`;}).join('')}
        </select>
      </div>
      <div class="pref-row">
        <div class="pref-row-label"><strong>Show Accuracy Disclaimer</strong><span>Warning banner on catalog pages</span></div>
        ${toggle('disclaimer', 'lv_show_disclaimer', 'true')}
      </div>
      <!-- 2026-12-10 (kwnumbers, PLAN_2026-12-08_KW_NUMBERS Part A, [stated] Brad:
           "turn that column on or off for those people that have that book"):
           OFF by default. In Display, not Collection ([stated] Brad 2026-12-10:
           "Display section" — Collection is being tidied, prefstidy). Words + key:
           config.js RR_KW_SHOW; every screen asks rrKwTag / rrKwForCopy. -->
      ${(typeof rrFeatureOn === 'function' && rrFeatureOn(RR_KW_SHOW.feature)) ? `
      <div class="pref-row" id="pref-row-kwshow">
        <div class="pref-row-label"><strong>${RR_KW_SHOW.label} ${typeof rrBetaBadge === 'function' ? rrBetaBadge() : ''}</strong><span>${RR_KW_SHOW.help}</span></div>
        ${toggle('kwshow', RR_KW_SHOW.pref, RR_KW_SHOW.def, { checked: rrKwShown() })}
      </div>` : ''}
      <div class="pref-row">
        <div class="pref-row-label"><strong>Compact Mode</strong><span>Denser table rows, smaller fonts, hide the icon key. Maximizes the rows you see.</span></div>
        ${toggle('compact', 'lv_compact_mode', 'false')}
      </div>

      </div>
    </div>

    <!-- ── 4. Data ────────────────────────────── -->
    <div class="pref-section">
      <div class="pref-section-title" onclick="_togglePrefSection(this)" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center">Data <span style="font-size:0.7rem;color:var(--text-dim);transition:transform 0.2s">▶</span></div>
      <div class="pref-section-body" style="display:none">
      <div class="pref-row">
        <div class="pref-row-label"><strong>Export Full Collection</strong><span>Download as CSV spreadsheet</span></div>
        <button class="pref-btn" onclick="exportFullCollection()">Download CSV</button>
      </div>
      <!-- v0.9.1506 (Session 81, Task #25 Phase 1): spreadsheet import — Brad picked Settings/Tools as the home. -->
      <div class="pref-row">
        <div class="pref-row-label"><strong>Import a Spreadsheet</strong><span>Bring in a collection you already track in Excel — colors, tabs and all</span></div>
        <button class="pref-btn" onclick="if(typeof rrImportOpen==='function')rrImportOpen()">Import</button>
      </div>
      ${typeof rrImportRecentBatchesHtml === 'function' ? rrImportRecentBatchesHtml() : ''}
      <!-- v0.9.1555: undo for a bulk fill, beside the import's undo, because
           they are the same kind of thing: one action that touched many rows. -->
      ${typeof rrTagUndoListHtml === 'function' ? rrTagUndoListHtml() : ''}
      <!-- v0.9.1561: one-time rescue for photos stranded by the pre-1560
           grouped-save handoff bug. v0.9.1573 (Brad, S84: "get rid of the
           scan button"): the rescue did its job — 213-D got its photo,
           measured live — and Brad then emptied the inbox himself, so the
           SCAN row is retired. The UNDO rows stay: they self-hide when the
           journal is empty, and today's rescue can still be reversed. -->
      ${typeof rrPhotoRescueUndoHtml === 'function' ? rrPhotoRescueUndoHtml() : ''}
      <div class="pref-row">
        <div class="pref-row-label"><strong>Last updated</strong><span id="pref-cache-ts">${cacheDateStr} · ${cacheSize}</span></div>
        <button class="pref-btn" onclick="forceRefreshData().then(()=>buildPrefsPage())">Update now</button>
      </div>
      <div class="pref-row">
        <div class="pref-row-label"><strong>Clear saved copy on this device</strong><span>Your collection stays safe in Google — this only clears the copy kept here, and it reloads on next launch</span></div>
        <button class="pref-btn danger" onclick="_clearCacheOnly()">Clear Cache</button>
      </div>
      <div class="pref-row">
        <div class="pref-row-label"><strong>Protect key columns</strong><span>Asks "are you sure?" in Google Sheets if anyone edits the ID columns or a header row. Runs on its own — use this to put it back after changing protection by hand.</span></div>
        <button class="pref-btn" onclick="_reapplySheetProtection()">Re-apply Protection</button>
      </div>
      <div class="pref-row">
        <div class="pref-row-label"><strong>Refresh sheet styling</strong><span>Re-applies your Google Sheet's formatting — headers, colors, dropdowns and the Dashboard tab. Use it if the sheet looks off after hand edits.</span></div>
        <!-- v0.9.1276: _rebuildDashboardTab had existed since Session 155 with
             no caller — the button this row provides was never rendered, so a
             documented feature ("via the Rebuild Dashboard Tab button") was
             fiction, the same shape as R10's Re-apply Protection above. -->
        <button class="pref-btn" onclick="_rebuildDashboardTab()">Refresh Styling</button>
      </div>

      <div style="font-size:0.78rem;font-weight:600;color:var(--text-mid);padding:0.75rem 0.2rem 0.35rem;letter-spacing:0.03em;text-transform:uppercase">Dashboard</div>
      <div class="pref-row" style="flex-direction:column;align-items:flex-start;gap:0.4rem">
        <div style="font-size:0.82rem;color:var(--text-dim);line-height:1.5">
          Up to <strong style="color:var(--text)">${typeof MAX_CARDS !== 'undefined' ? MAX_CARDS : 6} stat cards</strong> and up to <strong style="color:var(--text)">3 large cards</strong> on your dashboard — use the <strong style="color:var(--text)">✎ Edit Dashboard</strong> button next to the greeting to choose, arrange, or remove them.
        </div>
        <button onclick="showPage('dashboard', document.querySelector('.nav-item[onclick*=dashboard]')); setTimeout(function(){ if (typeof openDashEditor === 'function') openDashEditor(); }, 150);" style="padding:0.35rem 0.8rem;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--text-mid);font-family:var(--font-body);font-size:0.8rem;cursor:pointer">
          Edit Dashboard →
        </button>
      </div>

      <div style="font-size:0.78rem;font-weight:600;color:var(--text-mid);padding:0.75rem 0.2rem 0.35rem;letter-spacing:0.03em;text-transform:uppercase">Collector's Market</div>
      <div id="vault-prefs-row"></div>
      </div>
    </div>

    <!-- ── Help & Tips ──────────────────────────── -->
    <div class="pref-section">
      <div class="pref-section-title" onclick="_togglePrefSection(this)" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center">Help &amp; Tips <span style="font-size:0.7rem;color:var(--text-dim);transition:transform 0.2s">▶</span></div>
      <div class="pref-section-body" style="display:none">
      <div class="pref-row">
        <div class="pref-row-label"><strong>Help Center</strong><span>Guides, the tour, tips, and how to undo a mistake</span></div>
        <button class="pref-btn" onclick="if(typeof openHelpHub==='function')openHelpHub()">Open</button>
      </div>
      </div>
    </div>

    <!-- ── v0.9.1615 (Brad): Install — ALWAYS reachable from the web ──
         Hidden only when already running as the installed app, where it
         would be noise. _pwaInstall handles every case (native dialog /
         Apple 3-step hint / Chrome-menu instructions). -->
    <div class="pref-section" id="pref-install-section" style="display:none">
      <div class="pref-row" style="display:flex;align-items:center;justify-content:space-between;gap:0.8rem">
        <div>
          <div style="font-weight:600;color:var(--text)">Install on this device</div>
          <div style="font-size:0.78rem;color:var(--text-dim)">Put The Rail Roster on your home screen or desktop — its own window, faster starts, works offline.</div>
        </div>
        <button onclick="if (typeof _pwaInstall === 'function') _pwaInstall()" style="padding:0.5rem 1rem;border-radius:9px;border:none;background:var(--accent);color:var(--on-accent);font-family:var(--font-head);font-weight:700;font-size:0.8rem;letter-spacing:0.04em;text-transform:uppercase;cursor:pointer;flex-shrink:0">Install</button>
      </div>
    </div>
    ${typeof rrPrefsPickerHtml === 'function' ? rrPrefsPickerHtml() : ''}
    ${_prefsOwnerToolsHtml()}
    <!-- ── About ──────────────────────────────── -->
    <div class="pref-section">
      <div class="pref-section-title" onclick="_togglePrefSection(this)" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center">About <span style="font-size:0.7rem;color:var(--text-dim);transition:transform 0.2s">▶</span></div>
      <div class="pref-section-body" style="display:none">
      <div class="pref-row">
        <div class="pref-row-label"><strong>The Rail Roster</strong><span>${APP_VERSION} · ${APP_DATE}</span></div>
      </div>
      <div class="pref-row">
        <div class="pref-row-label"><strong>Master Catalog</strong><span id="pref-catalog-count">${state.masterData?.length?.toLocaleString() || '—'} items loaded${state.masterVersion?.v ? ' · sheet v' + state.masterVersion.v + (state.masterVersion.date ? ' (' + state.masterVersion.date + ')' : '') : ''}</span></div>
      </div>
      <!-- v0.9.1701 (Brad: "where is report a problem on the phone"). Below
           640px the sidebar is display:none and there is no hamburger, so the
           sidebar's "Report a problem" does not exist on a phone — the only
           route was the account menu, which he could not find. Preferences IS
           in the mobile bottom bar, so the button belongs here.
           It now opens the REAL reporter rather than a bare mailto. That
           matters: the reporter attaches the breadcrumb trail, the sync diary
           and the crop flash diary; the mailto attached a version string and
           nothing else. Two doors marked "tell us what went wrong", one of
           them useless, was the actual bug. The mailto stays as the fallback
           for the case where error-report.js did not load. -->
      <div class="pref-row">
        <div class="pref-row-label"><strong>Report a problem</strong><span>Something went wrong? This sends the details with it</span></div>
        <button class="pref-btn" onclick="if(typeof errReportOpen==='function'){errReportOpen();}else{location.href='${_rrFeedbackMailto()}';}">Report ↗</button>
      </div>
      <div class="pref-row">
        <div class="pref-row-label"><strong>Terms of Service</strong><span>The rules for using The Rail Roster</span></div>
        <a href="/terms/" target="_blank" rel="noopener" class="pref-btn" style="text-decoration:none">View ↗</a>
      </div>
      <div class="pref-row">
        <div class="pref-row-label"><strong>Privacy Policy</strong><span>What data the app touches and where it lives</span></div>
        <a href="/privacy/" target="_blank" rel="noopener" class="pref-btn" style="text-decoration:none">View ↗</a>
      </div>
      </div>
    </div>`;

  _prefsApplySectionState();

  // Render Collector's Market opt-in row
  if (typeof vaultRenderPrefsRow === 'function') {
    vaultRenderPrefsRow(document.getElementById('vault-prefs-row'));
  }
}


// ── v0.9.1055 (Brad): feedback that arrives useful ─────────────────────────
// The link used to open a blank mail with only a subject, so a report read
// "it didn't work" and the first reply was always the same three questions.
// The body now arrives pre-filled with the version, the device and the screen
// size — the things Brad always needs and a tester never thinks to send. It is
// only what the browser already tells every website: no account, no email
// address, nothing from the collection.
function _rrFeedbackMailto() {
  var lines = [];
  try {
    lines.push('', '', '\u2014\u2014 please write above this line \u2014\u2014', '');
    lines.push('Master sheet: v' + (state.masterVersion?.v || 'unknown — no Master Version tab'));
    lines.push('App version: ' + (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '?')
      + (typeof APP_DATE !== 'undefined' ? ' \u00b7 ' + APP_DATE : ''));
    var ua = String(navigator.userAgent || '');
    // Keep it short and readable rather than the full 200-character string.
    var dev = (ua.match(/\((?:Linux; )?([^)]{0,60})\)/) || [])[1] || 'unknown device';
    var br  = (ua.match(/(Chrome|CriOS|Firefox|Edg|Safari)\/([\d.]+)/) || []).slice(1, 3).join(' ') || 'unknown browser';
    lines.push('Device: ' + dev);
    lines.push('Browser: ' + br);
    lines.push('Screen: ' + (window.innerWidth || '?') + ' \u00d7 ' + (window.innerHeight || '?')
      + (window.devicePixelRatio ? ' @' + window.devicePixelRatio + 'x' : ''));
    lines.push('Installed: ' + (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches ? 'yes (home screen)' : 'no (browser tab)'));
    lines.push('Online: ' + (navigator.onLine ? 'yes' : 'no'));
  } catch (e) {}
  return 'mailto:' + ADMIN_EMAIL
    + '?subject=' + encodeURIComponent('The Rail Roster feedback')
    + '&body=' + encodeURIComponent(lines.join('\n'));
}
if (typeof window !== 'undefined') window._rrFeedbackMailto = _rrFeedbackMailto;

// v0.9.1708 (silent-control audit B6): _runHealthCheck went the same way as
// the script below — its Preferences button was removed long ago and the
// function could only ever find no #health-check-output and return.

// v0.9.1285 (overnight housekeeping): a ~10KB console health-check script
// (_HEALTH_CHECK_SCRIPT) and its copier (_copyHealthCheckScript) sat here
// from Session 51 with no caller — no button ever offered the copy. The
// test suite's 2,700 assertions are the health check now. Removed rather
// than left to mislead the next search.

// v0.9.1276 (R11 leftovers): a QA checklist (_QA_ITEMS and its
// localStorage key 'lv_qa_checklist') sat here from Session ~150 with no
// caller and no render — a feature that never shipped, kept looking like
// one that had. Removed rather than left to mislead the next search for
// where a stored key is written.

function _onDashCardToggle(id, checked) {
  let selected = _getDashCards();
  if (checked) {
    if (selected.length >= MAX_CARDS) {
      // Revert checkbox — already at max
      const cb = document.querySelector('#pref-card-label-' + id + ' input');
      if (cb) cb.checked = false;
      return;
    }
    if (!selected.includes(id)) selected.push(id);
  } else {
    selected = selected.filter(function(s) { return s !== id; });
  }
  _setDashCards(selected);
  buildDashboard();

  // Refresh the prefs UI to update disabled states + count msg
  const countMsg = document.getElementById('pref-card-count-msg');
  if (countMsg) {
    const n = selected.filter(function(s){ return s !== 'custom'; }).length;
    countMsg.textContent = n + ' of ' + MAX_CARDS + ' standard cards selected';
  }
  // Update all checkbox disabled states
  CARD_CATALOG.forEach(function(card) {
    const lbl = document.getElementById('pref-card-label-' + card.id);
    if (!lbl) return;
    const cb = lbl.querySelector('input');
    if (!cb) return;
    const isSelected = selected.includes(card.id);
    const isDisabled = !isSelected && selected.length >= MAX_CARDS;
    cb.disabled = isDisabled;
    lbl.style.background = isSelected ? 'rgba(255,255,255,0.05)' : 'transparent';
    lbl.style.borderColor = isSelected ? 'var(--border-light,#3a4870)' : 'transparent';
  });
}

// ── 2026-12-08 (locationdefault): what a brand-new collection starts with ──
// RR_NEW_MEMBER_START (config.js) is the one list. Called ONCE, when the member's
// collection sheet is made for the first time (app-setup.js). A setting the member
// already chose (any saved value, on or off) is never touched — only an empty one.
function rrNewMemberStartsOn() {
  var C = (typeof RR_NEW_MEMBER_START !== 'undefined') ? RR_NEW_MEMBER_START : null;
  if (!C || !C.prefs) return [];
  var done = [];
  C.prefs.forEach(function (p) {
    try {
      if (_prefGet(p.key, '') !== '') return;          // their own choice stands
      _prefSet(p.key, p.value);                         // the one write door: follows the account
      if (p.toggle) _onPrefChange(p.toggle, p.value === 'true');
      done.push(p.key);
    } catch (e) {}
  });
  return done;
}
// Review 2026-12-08: only once the account's OWN settings have really arrived
// (drive.js sets _rrPrefsSyncOk after a good read + apply). On a new device the
// local copy is empty until then, and "never chosen" must never be guessed from an
// empty local copy — that would overrule a choice made on another device. No good
// read in time → nothing is turned on (the member simply starts as before).
async function rrNewMemberStartsOnWhenSure(maxMs) {
  try { if (typeof rrAfterPrefsSync === 'function') await rrAfterPrefsSync(maxMs || 15000); } catch (e) {}
  if (window._rrPrefsSyncOk !== true) return [];
  return rrNewMemberStartsOn();
}
// The Add screen's "Don't ask me this" (under the Storage Location box): turns Track
// Storage Location off through the same door as Preferences (Location Detail goes off
// with it, as it always has), says how to turn it back on, and redraws the step.
function rrLocationStopAsking() {
  var C = (typeof RR_NEW_MEMBER_START !== 'undefined' && RR_NEW_MEMBER_START.locOff) || {};
  try { _prefSet('lv_location_enabled', 'false'); } catch (e) {}
  try { _onPrefChange('location', false); } catch (e) {}
  // "Don't ask me this" means nothing hidden is saved either (review 2026-12-08)
  try { if (typeof wizard !== 'undefined' && wizard && wizard.data) { wizard.data.location = ''; wizard.data.locationDetail = ''; } } catch (e) {}
  if (typeof showToast === 'function' && C.toast) showToast(C.toast, 5000);
  try { if (typeof renderWizardStep === 'function') renderWizardStep(); } catch (e) {}
}
if (typeof window !== 'undefined') {
  window.rrNewMemberStartsOn = rrNewMemberStartsOn;
  window.rrNewMemberStartsOnWhenSure = rrNewMemberStartsOnWhenSure;
  window.rrLocationStopAsking = rrLocationStopAsking;
}

function _onPrefChange(id, val) {
  // v0.9.1865: whichever door threw the switch (this page, the wizard's own
  // tick, a table's + Add), the switch on this page shows it.
  try { var _self = document.getElementById('ptog-' + id); if (_self) _self.checked = !!val; } catch (e) {}
  if (id === 'location') {
    // Apply live so the wizard shows the location field without a reload
    if (typeof _prefLocEnabled !== 'undefined') _prefLocEnabled = !!val;
  }
  // v0.9.1865 (Brad: "location and location details should be managed
  // together"): a field that REQUIRES this switch (config.js `requires` —
  // Location Detail needs Track Storage Location) only counts while it is on.
  // Off → that field goes off with it, through the same door (_prefSet, so
  // the account hears it), and its switch greys out. On → its switch wakes up
  // showing what it was last set to. The wizard's own "Ask for storage
  // location" tick and My Collection's + Add come through here too, so the
  // rule holds wherever the switch is thrown. The pairing is declared ONCE,
  // on the field, never here.
  try {
    (window.RR_USER_FIELDS || []).forEach(function (f) {
      if (!f.requires || f.requires.toggle !== id) return;
      if (!val && _prefGet(f.pref, 'false') === 'true') {
        _prefSet(f.pref, 'false');
        if (typeof showToast === 'function') showToast(f.label + ' turned off too — nothing was deleted', 3000);
      }
      var _cb = document.getElementById('ptog-' + f.prefToggle);
      if (_cb) { _cb.disabled = !val; _cb.checked = !!val && _prefGet(f.pref, 'false') === 'true'; }
      var _row = document.getElementById('pref-row-' + f.prefToggle);
      if (_row) _row.style.opacity = val ? '' : RR_PREF_DIM_OPACITY;   // v0.9.1990: one value (config.js)
    });
  } catch (e) {}
  _prefsTrackRefresh();   // 2026-12-10 (prefstidy): the Preferences row's "On:" line follows every switch
  if (id === 'disclaimer') {
    _applyDisclaimerPref();
  }
  if (id === 'compact') {
    if (typeof _applyCompactMode === 'function') _applyCompactMode();
  }
  // 2026-12-18 (kwbook): KW numbers turn on only for an account that answered the
  // book question (kw-book.js asks; the Vault keeps the answer). The switch flips
  // back until then — the question box turns it on when the answer is right.
  if (id === 'kwshow' && typeof rrKwSwitchChanged === 'function') rrKwSwitchChanged(!!val);
}

function _clearCacheOnly() {
  // Wipe ALL cache layers so the next launch is a true fresh load:
  //   1. personal data cache
  //   2. master / catalog / companion / set / IS-ref / era-total caches (all eras)
  //   3. service-worker caches (fetched assets)
  // Auth tokens, user prefs, vault id, sheet ids etc. are preserved so
  // the user does NOT have to re-sign-in or re-onboard. (Session 120)
  var CACHE_PREFIXES = [
    'lv_personal_cache',
    'lv_master_cache',
    'lv_catalog_ref',
    'lv_companion_cache',
    'lv_set_cache',
    'lv_is_ref_cache',
    'lv_era_total',
    RR_KW_BOOK.cacheKey   // 2026-12-18 (kwbook): the KW book tab's saved copy (config.js)
  ];
  var removed = 0;
  var keys = [];
  for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
  keys.forEach(function(k) {
    if (!k) return;
    if (CACHE_PREFIXES.some(function(p) { return k.indexOf(p) === 0; })) {
      localStorage.removeItem(k);
      removed++;
    }
  });
  if (typeof caches !== 'undefined' && caches.keys) {
    caches.keys().then(function(names) {
      names.forEach(function(n) { caches.delete(n); });
    }).catch(function() {});
  }
  showToast('Cleared ' + removed + ' cache entries — will reload from sheet on next launch');
  buildPrefsPage();
}

// 2026-11-29 (fullexport, customer Cyg Van: "the export appears to be
// incomplete. i dont see many of the data fields"): the columns are EVERY
// column of the collection sheet, taken from PERSONAL_SCHEMA (app.js) — never a
// hand-kept list here (it was 22 names of 61, frozen long ago; a column added
// since was never exported). A field the member can rename (RR_USER_FIELDS —
// Custom 1-10, Location Detail …) is headed with THEIR name (rrFieldLabel);
// Purchased From is a Contact ID on the sheet and is written as the contact's
// name (_ctLabel). A copy tied to a catalog row also gets the catalog's own
// facts in separate "Catalog …" columns at the END (RR_FULL_EXPORT, config.js)
// — the copy's own columns are written exactly as stored, never filled from
// the catalog. The file starts with the UTF-8 mark so Excel reads ä / ’ right.
// The rows and the cells are worked out by rrFullExportTable (pure-ish, tested);
// this function only hands the text to the browser.
function rrFullExportTable(list) {
  const cfg0 = (typeof RR_FULL_EXPORT !== 'undefined' && RR_FULL_EXPORT) || { catalog: [] };
  // 2026-12-10 (kwnumbers): a member who turned on Show KW numbers also gets the
  // KW number in its own Catalog column (the copy's own variation, rrKwForCopy).
  const _kwOn = (typeof rrKwShown === 'function') && rrKwShown();
  const cfg = _kwOn ? Object.assign({}, cfg0, { catalog: cfg0.catalog.concat([{ key: '_kw', header: RR_KW_SHOW.exportHeader }]) }) : cfg0;
  const uf = {};
  (window.RR_USER_FIELDS || []).forEach(function (f) { if (f && f.key) uf[f.key] = f; });
  const named = {};   // field -> the member's own name for it, when they gave one
  const heads = PERSONAL_SCHEMA.map(function (s) {
    const f = uf[s.field];
    let nm = '';
    try { nm = (f && typeof rrFieldLabel === 'function') ? String(rrFieldLabel(f) || '').trim() : ''; } catch (e) { nm = ''; }
    if (nm && nm !== (s.header || '')) named[s.field] = true;
    return nm || s.header || s.field;
  }).concat(cfg.catalog.map(function (c) { return c.header; }));
  // review 2026-11-29: a member who names Custom 3 "Notes" would get two "Notes"
  // columns — the one THEY named says which sheet column it is: "Notes (Custom 3)"
  const seen = {};
  heads.forEach(function (h) { const k = String(h).toLowerCase(); seen[k] = (seen[k] || 0) + 1; });
  // 2026-11-29 (importroundtrip, PLAN_2026-11-29_IMPORT_ROUND_TRIP): a custom
  // column the member NAMED always says which one it is — "Owner (Custom 3)" —
  // so Import a Spreadsheet puts it back in the right column BY NAME in any
  // account (never by position).
  PERSONAL_SCHEMA.forEach(function (s, i) {
    const isNamedSlot = named[s.field] && uf[s.field] && uf[s.field].custom;
    if (named[s.field] && (isNamedSlot || seen[String(heads[i]).toLowerCase()] > 1)) heads[i] = heads[i] + ' (' + (s.header || s.field) + ')';
  });
  const val = function (pd, field) {
    const v = pd[field];
    // only a REAL saved contact becomes a name; anything else (typed by hand, a
    // contact since deleted) is written exactly as stored — _ctLabel says "a
    // saved contact" for an id it can't find, which would lose the value
    if (field === 'purchasedFrom' && v && typeof window._ctLabel === 'function') {
      const id = String(v).trim();
      const known = ((state && state.contactsData) || []).some(function (c) { return c && c.id === id; });
      if (known) { try { const n = window._ctLabel(id); if (n) return n; } catch (e) {} }
    }
    // 2026-12-01 (isyesno): Has Instruction Sheet says what the app shows — THE answer
    // (rrCopyHasIS: the plain Yes, or a sheet record); otherwise the stored word
    if (field === 'hasIS' && typeof rrCopyHasIS === 'function') { try { if (rrCopyHasIS(pd)) return 'Yes'; } catch (e) {} }
    // a yes/no the record holds as true/false (Quick Entry) is written the way
    // the sheet holds it: "Yes", or blank (rrCarryPersonalRow, app.js)
    if (typeof v === 'boolean') return v ? 'Yes' : '';
    return v == null ? '' : String(v);
  };
  const catVals = function (pd) {
    let row = null;
    try {
      row = (typeof rrCopyCatalogRow === 'function') ? rrCopyCatalogRow(pd) : null;
      if (row && typeof rrCopyRowView === 'function') row = rrCopyRowView(row, pd);
    } catch (e) { row = null; }
    return cfg.catalog.map(function (c) {
      if (c.key === '_kw') return (typeof rrKwForCopy === 'function') ? rrKwForCopy(pd) : '';
      if (!row) return '';
      if (row._ownOf && (c.key === 'roadName' || c.key === 'description')) return String(row._ownOf[c.key] || '');   // ownwords: this column is what the CATALOG says
      if (c.key === 'maker') {
        try { if (typeof rrMakerOf === 'function') return String(rrMakerOf({ row: row }) || ''); } catch (e) {}
        return String(row.manufacturer || '');
      }
      const v = row[c.key];
      return v == null ? '' : String(v);
    });
  };
  const rows = (list || [])
    .slice()
    .sort(function (a, b) { return String(a.itemNum || '').localeCompare(String(b.itemNum || ''), undefined, { numeric: true }); })
    .map(function (pd) { return PERSONAL_SCHEMA.map(function (s) { return val(pd, s.field); }).concat(catVals(pd)); });
  return { heads: heads, rows: rows };
}
function rrCsvText(heads, rows) {
  const esc = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
  return '\uFEFF' + [heads].concat(rows).map(function (r) { return r.map(esc).join(','); }).join('\r\n');
}
// review 2026-11-29: the Catalog columns come from the FULL catalog, which loads
// in the background after the app opens. An export pressed in that window would
// leave a catalog copy's Catalog columns blank with no word said (the v0.9.1527
// import trap). So: when a copy that names its catalog can't be found in what
// has loaded so far, the export waits for the full catalog (starting the load
// if none is running), up to RR_FULL_EXPORT.waitMs; past that it exports and
// SAYS the Catalog columns may be short. When every such copy is found already
// it writes at once — no wait (second review: a download started long after
// the tap can be refused on iPhone). The copy's own columns never wait.
var _rrFullExportBusy = false;
function _rrFullExportNeedsCatalog(owned) {
  return owned.some(function (pd) {
    if (!pd || String(pd.era || '') === 'Manual' || !(pd.masterRowId || pd.masterKey || pd.era)) return false;
    try { return typeof rrCopyCatalogRow === 'function' && !rrCopyCatalogRow(pd); } catch (e) { return true; }
  });
}
function _rrFullExportCatalogReady() {
  try { return typeof rrCatalogIndexStatus !== 'function' || !!rrCatalogIndexStatus().complete; } catch (e) { return true; }
}
function exportFullCollection() {
  if (_rrFullExportBusy) return;   // one export at a time (a second press while waiting does nothing)
  const cfg = (typeof RR_FULL_EXPORT !== 'undefined' && RR_FULL_EXPORT) || {};
  const owned = Object.values(state.personalData || {}).filter(function (pd) { return pd && pd.owned; });
  const write = function (catalogShort) {
    try {
      const t = rrFullExportTable(owned);
      const blob = new Blob([rrCsvText(t.heads, t.rows)], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = (cfg.fileStem || 'my-collection-') + rrToday() + '.csv'; a.click();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 4000);
      if (catalogShort) showToast(cfg.doneCatalogShort || cfg.done || '\u2713 Collection exported', 8000);
      else showToast(cfg.done || '\u2713 Collection exported');
    } catch (e) {
      console.warn('[export] full collection export failed:', e && e.message);
      try { showToast(cfg.failed || 'The export could not be made \u2014 please try again', 5000, true); } catch (e2) {}
    } finally { _rrFullExportBusy = false; }
  };
  _rrFullExportBusy = true;
  if (!_rrFullExportNeedsCatalog(owned) || _rrFullExportCatalogReady()) { write(false); return; }
  const limit = (typeof cfg.waitMs === 'number') ? cfg.waitMs : 60000;
  const t0 = Date.now();
  try {
    const st0 = rrCatalogIndexStatus();
    if (!st0.building && typeof _scheduleLookupIndex === 'function') _scheduleLookupIndex(1);   // 1, not 0: 0 reads as "unset" there (4 s)
  } catch (eB) {}
  try { showToast(cfg.waiting || 'Getting the catalog ready\u2026', limit); } catch (eT) {}
  const poll = setInterval(function () {
    const ready = _rrFullExportCatalogReady();
    if (ready || Date.now() - t0 > limit) { clearInterval(poll); write(!ready); }
  }, 400);
}

// Apply theme on load
applyTheme();
// Watch system theme changes
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (_prefGet('lv_theme','dark') === 'system') applyTheme();
});

// Apply stored page size on load
(function() {
  const stored = _prefGet('lv_page_size', null);   // v0.9.1825: through the one reader
  if (stored) state.pageSize = parseInt(stored);
})();

// ── NAVIGATION ─────────────────────────────────────────────────────


// ── Re-apply Sheet Protection ──────────────────────────────────
// v0.9.1269 (R10). The button app-auth.js has claimed existed since Session 155.
// Forces a re-apply even when protection is already in place — the reason to
// press it is having changed protection by hand in Google Sheets.
//
// Every outcome gets a sentence a collector can act on, because the honest
// answers here include "we turned it back off again" and that needs explaining
// rather than a silent tick. Raw API error text stays in the console (§199g).
let _reapplyProtectionRunning = false;
async function _reapplySheetProtection() {
  if (_reapplyProtectionRunning) return;
  if (!state.personalSheetId) { showToast('No personal sheet connected', 3000, true); return; }
  if (typeof ensureSheetProtection !== 'function') {
    showToast('Sheet builder not loaded — refresh and try again', 3000, true);
    return;
  }
  _reapplyProtectionRunning = true;
  try {
    showToast('Re-applying protection…', 2000);
    const res = await ensureSheetProtection(state.personalSheetId, { force: true });
    if (res && res.applied) {
      showToast('Protection is on. Google will ask before anyone edits the ID columns or a header row.', 5000);
      return;
    }
    const why = (res && res.reason) || '';
    if (why === 'blocks app writes') {
      showToast('Protection was turned back off — with it on, Google would not let the app save your changes.', 7000, true);
    } else if (why === 'unverified') {
      showToast('Protection was turned back off — the app could not confirm it can still save. Nothing was changed.', 7000, true);
    } else if (why === 'formatting') {
      showToast('The sheet is being formatted right now — try again in a moment.', 4000, true);
    } else if (why === 'unknown state') {
      showToast('Could not read the sheet just now, so nothing was changed. Try again in a moment.', 5000, true);
    } else {
      showToast('Could not apply protection. Nothing on your sheet was changed.', 5000, true);
    }
  } catch (e) {
    console.error('Re-apply protection failed:', e);
    showToast('Could not apply protection. Nothing on your sheet was changed.', 5000, true);
  } finally {
    _reapplyProtectionRunning = false;
  }
}


// ── Rebuild Dashboard Tab ──────────────────────────────────────
let _rebuildInProgress = false;
async function _rebuildDashboardTab() {
  if (_rebuildInProgress) {
    console.log('[Prefs] Rebuild already running, ignoring duplicate click');
    return;
  }
  _rebuildInProgress = true;
  // v0.9.1330 — THE SAFETY NET WAS THE LEAK.
  //
  // Three things were wrong here, and the third was worse than the first two.
  //
  //  1. Two of the four exit paths below never cleared the flag (the
  //     "Sheet builder not loaded" bail, and the end of the fallback branch),
  //     so the Rebuild button sat dead until the timer fired.
  //  2. The main path had a correct finally; the rest of the function did not.
  //  3. The 30-second "safety auto-reset" was NEVER CANCELLED, so it outlived
  //     the run that armed it. Press Rebuild, let it finish in 2s, press it
  //     again at 5s — and at 30s the FIRST run's orphaned timer clears the
  //     SECOND run's flag while that run is still going. The guard switched
  //     itself off in exactly the case it exists for. A safety net that fires
  //     late is not a safety net; it is a second bug wearing the costume.
  //
  // Now: one try/finally around the whole body, and the timer is cancelled by
  // that finally so it can never reach into a later run. The timer stays as a
  // genuine backstop for a hang that never returns at all — which is the only
  // thing a finally cannot cover.
  const _rbTimer = setTimeout(function () { _rebuildInProgress = false; }, 30000);
  try {
  if (!state.personalSheetId) {
    showToast('No personal sheet connected', 3000, true);
    return;
  }
  // Session 155 v6: call applySheetFormatting (has built-in version check).
  // If sheet is at current version, it just refreshes Dashboard stats.
  // If older, runs full format apply (headers, banding, freeze, hide cols,
  // dropdowns, currency/date, auto-resize). This lets the user trigger a
  // style refresh without signing out / back in.
  if (typeof applySheetFormatting !== 'function') {
    // Fallback to old behavior if newer fn isn't loaded
    if (typeof _writeDashboardContent !== 'function') {
      showToast('Sheet builder not loaded — refresh and try again', 3000, true);
      return;
    }
    try {
      showToast('Rebuilding Dashboard tab...', 2000);
      await _writeDashboardContent(state.personalSheetId);
      showToast('Dashboard tab updated!');
    } catch(e) {
      console.error('Rebuild dashboard failed:', e);
      showToast(rrSaveError(e, 'your change'), 4000, true);
    }
    return;
  }
  try {
    showToast('Refreshing sheet styling…', 2500);
    await applySheetFormatting(state.personalSheetId, { force: true });
    showToast('Sheet refreshed!');
  } catch(e) {
    console.error('Refresh sheet styling failed:', e);
    showToast(rrSaveError(e, 'the sheet refresh', { kept: false }), 4000, true);
  }
  } finally {
    // v0.9.1330: covers every exit — both early bails, the fallback branch, the
    // main path, and a throw from any of them. Clearing the timer here is the
    // half that matters: an uncancelled one unlocks the NEXT run.
    clearTimeout(_rbTimer);
    _rebuildInProgress = false;
  }
}


// ═══════════════════════════════════════════════════════════════
// Wizard Category Preferences
// ═══════════════════════════════════════════════════════════════

// ── v0.9.1909: the "What I collect" summary on Preferences ──
// Reads the ONE owner (rrCollectedLines, app.js). The old per-scale, per-maker
// and per-period toggles (_togglePrefScale / _togglePrefMfr / _togglePrefEra)
// are gone: they edited three filters the setup screen never wrote.
function _prefCollectSummaryHtml() {
  try {
    var all = (typeof rrCollectLineIds === 'function') ? rrCollectLineIds() : [];
    var mine = (typeof rrCollectedLines === 'function') ? rrCollectedLines() : all;
    var esc = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    if (!all.length) return '';
    if (mine.length >= all.length) return '<strong>Everything</strong> \u2014 all ' + all.length + ' lines';
    var names = mine.map(function (k) { return (typeof ERAS !== 'undefined' && ERAS[k] && ERAS[k].label) || k; });
    return '<strong>' + mine.length + ' of ' + all.length + ' lines:</strong> ' + esc(names.join(', '));
  } catch (e) { return ''; }
}
if (typeof window !== 'undefined') window._prefCollectSummaryHtml = _prefCollectSummaryHtml;

// v0.9.1163: the Photo ID spending switch, from Preferences. Writes through the
// SAME rrAiSetOptOut the crop-screen checkbox uses — one stored flag, two places
// to see it, never two sources of truth. The Photo Inbox reads the flag when it
// renders, so its button text and token line correct themselves next time it opens.
// v0.9.1775: the Photo ID switch lives on the account now (ai-id.js). The page
// draws from this device's cached copy, then reconciles in the background and
// corrects itself — which is the whole point: Brad's phone said "off" while his
// desktop said "20 left", and neither ever gave way.
function _prefSyncPhotoReads() {
  try {
    if (!window.rrAiSyncOptOut) return;
    Promise.resolve(window.rrAiSyncOptOut()).then(function () {
      try {
        var box = document.getElementById('pref-ai-opt');
        if (!box) return;                       // page moved on — nothing to correct
        var off = (typeof rrAiOptedOut === 'function') && rrAiOptedOut();
        box.checked = !off;
        var left = document.getElementById('pref-ai-left');
        if (left) {
          left.textContent = off
            ? 'Off \u2014 free readers only'
            : ((typeof rrAiRemainingLabel === 'function' && rrAiRemainingLabel()) || '');
        }
      } catch (e) {}
    });
  } catch (e) {}
}
if (typeof window !== 'undefined') window._prefSyncPhotoReads = _prefSyncPhotoReads;

function _togglePrefPhotoReads(on) {
  if (typeof rrAiSetOptOut === 'function') rrAiSetOptOut(!on);
  var left = document.getElementById('pref-ai-left');
  if (left) left.textContent = on
    ? ((typeof rrAiRemainingLabel === 'function' && rrAiRemainingLabel()) || '')
    : 'Off — free readers only';
  if (typeof showToast === 'function') {
    showToast(on ? 'Photo ID reads are on' : 'Photo ID reads are off — free readers only', 2600);
  }
}
if (typeof window !== 'undefined') window._togglePrefPhotoReads = _togglePrefPhotoReads;

// ── 2026-12-10 (prefstidy): "Starting values for new items" ─────────────
// The six default boxes that sat in a grid on Preferences → Collection, moved
// WORD FOR WORD into one small window (the same selects, the same saved
// settings, read by the add steps — wizard.js). The Preferences row says what
// they are set to (_prefsDefaultsSummary) and follows every change.
// NOTE: the Condition select's map still carries the old v0.9.1615 install
// lines after its return — unreachable there before this move too (reported
// to Brad 2026-12-10; behaviour kept exactly as it was).
function _prefsDefaultsSummary() {
  var esc = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
  var parts = [
    ['All Original', _prefGet('lv_def_allOriginal', 'Yes')],
    ['Has Box', _prefGet('lv_def_hasBox', 'No')],
    ['Instruction Sheet', _prefGet('lv_def_hasIS', 'No')],
    ['Error Item', _prefGet('lv_def_isError', 'No')],
    [(typeof RR_MASTER_CARTON !== 'undefined' ? RR_MASTER_CARTON : 'Master Carton'), _prefGet('lv_def_masterBox', 'No')],
    ['Condition', _prefGet('lv_default_cond', '7')]
  ];
  return parts.map(function (p) { return esc(p[0]) + ' ' + esc(p[1]); }).join(' \u00b7 ');
}
function _prefsDefaultsRefresh() {
  try { var el = document.getElementById('pref-defaults-summary'); if (el) el.innerHTML = _prefsDefaultsSummary(); } catch (e) {}
}
function _openDefaultsModal() {
  var old = document.getElementById('pref-defaults-overlay');
  if (old) old.remove();
  var ov = document.createElement('div');
  ov.id = 'pref-defaults-overlay';
  ov.style.cssText = 'position:fixed;inset:0;background:var(--scrim);z-index:9600;display:flex;align-items:center;justify-content:center;padding:1rem';
  var box = document.createElement('div');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', RR_PREFS_TRACK.defTitle);
  box.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:560px;width:100%;max-height:88vh;max-height:88dvh;overflow:auto;padding:1.1rem';
  var close = function () { var o = document.getElementById('pref-defaults-overlay'); if (o) o.remove(); _prefsDefaultsRefresh(); };
  box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem">'
    + '<strong style="font-size:1.05rem;color:var(--text)">' + RR_PREFS_TRACK.defTitle + '</strong>'
    + '<button aria-label="Close" data-pref-defaults-close="1" style="background:none;border:none;color:var(--text-dim);font-size:1.4rem;cursor:pointer;line-height:1;min-width:44px;min-height:44px">&times;</button></div>'
    + '<div style="font-size:0.82rem;color:var(--text-dim);line-height:1.5;margin-bottom:0.8rem">' + RR_PREFS_TRACK.defHelp + '</div>'
    + `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.35rem 0.6rem">
        <div class="pref-row" style="padding:0.45rem 0.6rem">
          <div class="pref-row-label"><strong>All Original</strong></div>
          <select class="pref-select" style="min-width:72px" onchange=\"_prefSet('lv_def_allOriginal', this.value); _prefsDefaultsRefresh()\">
            <option value="Yes" ${_prefGet('lv_def_allOriginal','Yes')==='Yes'?'selected':''}>Yes</option><option value="No" ${_prefGet('lv_def_allOriginal','Yes')==='No'?'selected':''}>No</option><option value="Unknown" ${_prefGet('lv_def_allOriginal','Yes')==='Unknown'?'selected':''}>Unknown</option>
          </select>
        </div>
        <div class="pref-row" style="padding:0.45rem 0.6rem">
          <div class="pref-row-label"><strong>Has Box</strong></div>
          <select class="pref-select" style="min-width:72px" onchange=\"_prefSet('lv_def_hasBox', this.value); _prefsDefaultsRefresh()\">
            <option value="Yes" ${_prefGet('lv_def_hasBox','No')==='Yes'?'selected':''}>Yes</option><option value="No" ${_prefGet('lv_def_hasBox','No')==='No'?'selected':''}>No</option>
          </select>
        </div>
        <div class="pref-row" style="padding:0.45rem 0.6rem">
          <div class="pref-row-label"><strong>Instruction Sheet</strong></div>
          <select class="pref-select" style="min-width:72px" onchange=\"_prefSet('lv_def_hasIS', this.value); _prefsDefaultsRefresh()\">
            <option value="Yes" ${_prefGet('lv_def_hasIS','No')==='Yes'?'selected':''}>Yes</option><option value="No" ${_prefGet('lv_def_hasIS','No')==='No'?'selected':''}>No</option>
          </select>
        </div>
        <div class="pref-row" style="padding:0.45rem 0.6rem">
          <div class="pref-row-label"><strong>Error Item</strong></div>
          <select class="pref-select" style="min-width:72px" onchange=\"_prefSet('lv_def_isError', this.value); _prefsDefaultsRefresh()\">
            <option value="Yes" ${_prefGet('lv_def_isError','No')==='Yes'?'selected':''}>Yes</option><option value="No" ${_prefGet('lv_def_isError','No')==='No'?'selected':''}>No</option>
          </select>
        </div>
        <div class="pref-row" style="padding:0.45rem 0.6rem">
          <div class="pref-row-label"><strong>${RR_MASTER_CARTON}</strong></div>
          <select class="pref-select" style="min-width:72px" onchange=\"_prefSet('lv_def_masterBox', this.value); _prefsDefaultsRefresh()\">
            <option value="Yes" ${_prefGet('lv_def_masterBox','No')==='Yes'?'selected':''}>Yes</option><option value="No" ${_prefGet('lv_def_masterBox','No')==='No'?'selected':''}>No</option>
          </select>
        </div>
        <div class="pref-row" style="padding:0.45rem 0.6rem">
          <div class="pref-row-label"><strong>Condition</strong></div>
          <select class="pref-select" style="min-width:72px" id="pref-def-cond" onchange=\"_prefSet('lv_default_cond', this.value); _prefsDefaultsRefresh()\">
            ${[...Array(10)].map((_,i)=>{const v=i+1; return `<option value="${v}" ${_prefGet('lv_default_cond','7')===String(v)?'selected':''}>${v}</option>`;

  // v0.9.1615: a <script> inside innerHTML never runs — the install row's
  // visibility is decided HERE, after the render. Web = visible; the
  // installed app never sees it.
  try {
    if (!((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true)) {
      var _pis = document.getElementById('pref-install-section');
      if (_pis) _pis.style.display = '';
    }
  } catch (ePI) {}}).join('')}
          </select>
        </div>
      </div>

    `
    + '<button data-pref-defaults-done="1" style="width:100%;margin-top:0.9rem;padding:0.6rem;border-radius:9px;border:none;background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-weight:700;font-size:0.92rem;cursor:pointer">' + RR_PREFS_TRACK.done + '</button>';
  ov.appendChild(box);
  if (typeof rrDismissGuard === 'function') rrDismissGuard(ov, close);
  document.body.appendChild(ov);
  box.querySelector('[data-pref-defaults-close]').onclick = close;
  box.querySelector('[data-pref-defaults-done]').onclick = close;
}
if (typeof window !== 'undefined') { window._openDefaultsModal = _openDefaultsModal; window._prefsDefaultsRefresh = _prefsDefaultsRefresh; window._prefsDefaultsSummary = _prefsDefaultsSummary; }

// ── Extra Columns (v0.9.1514, Phase 2) ────────────────────────
// One screen for every optional + custom column. Everything it writes is
// read back by RR_USER_FIELDS helpers, so the detail page, the wizard's
// details step and the edit panel all follow along with no extra wiring.
function _openUserFieldsModal() {
  var existing = document.getElementById('uf-modal-overlay');
  if (existing) existing.remove();
  var ov = document.createElement('div');
  ov.id = 'uf-modal-overlay';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9600;display:flex;align-items:center;justify-content:center;padding:1rem';
  var box = document.createElement('div');
  box.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:560px;width:100%;max-height:88vh;max-height:88dvh;overflow:auto;padding:1.1rem';
  // 2026-12-10 (prefstidy): this IS the "What I track about each item" screen —
  // the switches that were rows of their own on Preferences → Collection come
  // first (same settings, same ids, drawn by _prefToggleHtml), then the columns
  // that were all this screen held (Extra Columns). Words: RR_PREFS_TRACK.
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', RR_PREFS_TRACK.title);
  var html = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem">' +
    '<strong style="font-size:1.05rem;color:var(--text)">' + RR_PREFS_TRACK.title + '</strong>' +
    '<button aria-label="Close" onclick="_ufClose()" style="background:none;border:none;color:var(--text-dim);font-size:1.4rem;cursor:pointer;line-height:1;min-width:44px;min-height:44px">&times;</button></div>' +
    '<div style="font-size:0.82rem;color:var(--text-dim);line-height:1.5;margin-bottom:0.6rem">' + RR_PREFS_TRACK.screenHelp + '</div>' +
    _ufTrackSwitchesHtml() +
    '<div class="uf-heading" style="font-size:0.72rem;font-weight:700;color:var(--text-mid);letter-spacing:0.06em;text-transform:uppercase;padding:0.9rem 0 0.3rem">' + RR_PREFS_TRACK.hMore + '</div>' +
    '<div style="font-size:0.82rem;color:var(--text-dim);line-height:1.5;margin-bottom:0.9rem">' +
    RR_PREFS_TRACK.moreHelp + '</div>';   // prefstidy: one short line (the screen's own words sit at the top)
  (window.RR_USER_FIELDS || []).forEach(function (f) {
    if (f.prefToggle) return;   // v0.9.1863: its switch is drawn once, in the top part of this screen (2026-12-10 prefstidy) — one control per switch
    if (f.ownCard) return;      // 2026-10-31: no switch at all — the Command IDs are set on their own card
    var on = (typeof rrFieldEnabled === 'function') ? rrFieldEnabled(f) : false;
    var lbl = (typeof rrFieldLabel === 'function') ? rrFieldLabel(f) : f.label;
    var used = 0;
    try { used = Object.values(state.personalData || {}).filter(function (p) { return p && p[f.key]; }).length; } catch (e) {}
    // 2026-12-31 (columndelete): a deleted column that still has something in it — its old name and the way back
    var gone = f.custom ? rrFieldDeleted(f.key) : '';
    if (gone && used) {
      html += '<div class="uf-gone" data-uf="' + f.key + '" style="display:flex;align-items:center;gap:0.6rem;padding:0.55rem 0;border-bottom:1px solid var(--border)">' +
        '<div style="flex:1"><strong style="font-size:0.88rem;color:var(--text-dim)">' + rrEsc(gone) + '</strong>' +
        '<div class="uf-help" style="font-size:0.75rem;color:var(--text-dim);margin-top:0.15rem;line-height:1.4">' + RR_COLUMN_DELETE.gone(used) + '</div></div>' +
        '<button type="button" class="pref-btn uf-back" onclick="_ufBringBack(\'' + f.key + '\')">' + RR_COLUMN_DELETE.back + '</button></div>';
      return;
    }
    var named = f.custom && String(rrPrefRead('lv_label_' + f.key) || '').trim();
    html += '<div style="display:flex;align-items:center;gap:0.6rem;padding:0.55rem 0;border-bottom:1px solid var(--border)">' +
      '<input type="checkbox" id="uf-on-' + f.key + '" ' + (on ? 'checked' : '') +
        ' onchange="_ufToggle(\'' + f.key + '\',this.checked)" style="width:1.05rem;height:1.05rem;accent-color:var(--accent);cursor:pointer">' +
      '<div style="flex:1">' +
        (f.custom
          ? '<input type="text" id="uf-lbl-' + f.key + '" value="' + String(lbl).replace(/"/g, '&quot;') + '" placeholder="Name this column (e.g. Owner)" ' +
            'onchange="_ufRename(\'' + f.key + '\',this.value)" style="width:100%;max-width:15rem;background:var(--bg);border:1px solid var(--border);border-radius:7px;padding:0.35rem 0.5rem;color:var(--text);font-family:var(--font-body);font-size:0.86rem">'
          : '<strong style="font-size:0.88rem;color:var(--text)">' + lbl + '</strong>') +
        // v0.9.1862: the same one-line description the + Add menu and the
        // headings show (rrFieldHelp, config.js) — one copy of the words.
        // The short hint stays as the typing box's placeholder in the wizard.
        (function () {
          var _h = (typeof rrFieldHelp === 'function') ? rrFieldHelp(f.key) : (f.hint || '');
          return _h ? '<div class="uf-help" style="font-size:0.75rem;color:var(--text-dim);margin-top:0.15rem;line-height:1.4">' + String(_h).replace(/</g, '&lt;') + '</div>' : '';
        })() +
        (named ? '<button type="button" class="pref-btn uf-delete" onclick="_ufDelete(\'' + f.key + '\')" style="margin-top:0.4rem;font-size:0.8rem">' + RR_COLUMN_DELETE.button + '</button>' : '') +
      '</div>' +
      (used ? '<span style="font-size:0.72rem;color:var(--text-dim);white-space:nowrap">' + used.toLocaleString() + ' items</span>' : '') +
    '</div>';
  });
  // 2026-12-02 (nextinv): "Number new items for me" — one of his OWN columns, or Off
  // (config.js rrNextInvChoose; the same column list as the Duplicate Checker).
  html += '<div id="uf-nextinv">' + _ufNextInvHtml() + '</div>';
  html += '<div id="uf-tidy"></div>';   // 2026-12-04 (bulkedittypes): tidy up spellings in his own columns (_ufTidyRender)
  html += '<button data-uf-done="1" onclick="_ufClose()" style="width:100%;margin-top:0.9rem;padding:0.6rem;border-radius:9px;border:none;background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-weight:700;font-size:0.92rem;cursor:pointer">' + RR_PREFS_TRACK.done + '</button>';
  box.innerHTML = html;
  ov.appendChild(box);
  rrDismissGuard(ov, _ufClose);   // v0.9.1785; 2026-12-10: closing refreshes the Preferences row's "On:" line
  document.body.appendChild(ov);
  // v0.9.1786: BackStack is wired by rrDismissGuard above — one place, not two.
  try { _ufTidyRender(); } catch (eT) {}   // 2026-12-04 (bulkedittypes)
}
// 2026-12-10 (prefstidy): the switches that were rows of their own on
// Preferences → Collection, drawn the same way (_prefToggleHtml) with the same
// ids — so every door that already finds them (the page's _onPrefChange, the
// "+ Add" column menu, Scan to Shelve, imports) keeps finding them here:
//   Where it's kept — Storage place (ptog-location), the spot inside it
//     (ptog-locdetail, in #pref-row-locdetail: greyed until the place is on),
//     and ONE button to the places-and-spots screen;
//   Sorting — Sub type (ptog-subtype) and its list;
//   Value — Ask what each item is worth (ptog-worthask, RR_WORTH_ASK).
function _ufTrackSwitchesHtml() {
  var T = RR_PREFS_TRACK;
  var locOn = _prefGet('lv_location_enabled', 'false') === 'true';
  var detF = (window.RR_USER_FIELDS || []).filter(function (f) { return f.key === 'locationDetail'; })[0];
  var detOn = detF && typeof rrFieldEnabled === 'function' ? rrFieldEnabled(detF) : false;
  var head = function (t) { return '<div class="uf-heading" style="font-size:0.72rem;font-weight:700;color:var(--text-mid);letter-spacing:0.06em;text-transform:uppercase;padding:0.9rem 0 0.3rem;border-top:1px solid var(--border)">' + t + '</div>'; };
  var row = function (id, label, help, sw, extra) {
    return '<div class="pref-row" id="pref-row-' + id + '" style="padding:0.55rem 0;border-bottom:none' + (extra || '') + '">' +
      '<div class="pref-row-label"><strong>' + label + '</strong><span>' + help + '</span></div>' + sw + '</div>';
  };
  var btn = function (label, act, attr) {
    return '<button class="pref-btn" ' + attr + ' onclick="' + act + '" style="margin:0.15rem 0 0.4rem">' + label + '</button>';
  };
  return head(T.hKept) +
    row('location', T.placeLabel, T.placeHelp, _prefToggleHtml('location', 'lv_location_enabled', 'false')) +
    row('locdetail', T.spotLabel, T.spotHelp, _prefToggleHtml('locdetail', 'lv_locdetail_enabled', 'false', { disabled: !locOn, checked: !!(locOn && detOn) }),
        ';padding-left:1.4rem' + (locOn ? '' : ';opacity:' + RR_PREF_DIM_OPACITY)) +
    btn(T.placesBtn, '_openLocationsModal({spots:true})', 'data-uf-places="1"') +
    head(T.hSort) +
    row('subtype', T.subLabel, T.subHelp, _prefToggleHtml('subtype', 'lv_subtype_enabled', 'false')) +
    btn(T.subBtn, '_openSubTypesModal()', 'data-uf-subtypes="1"') +
    head(T.hValue) +
    row('worthask', RR_WORTH_ASK.label, RR_WORTH_ASK.help, _prefToggleHtml('worthask', RR_WORTH_ASK.pref, RR_WORTH_ASK.def));
}
// The Preferences row's "On: …" line — what this screen has switched on.
function _prefsTrackSummary() {
  var T = RR_PREFS_TRACK;
  var esc = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var on = [];
  try {
    var locOn = _prefGet('lv_location_enabled', 'false') === 'true';
    var fields = window.RR_USER_FIELDS || [];
    var detF = fields.filter(function (f) { return f.key === 'locationDetail'; })[0];
    var detOn = locOn && detF && typeof rrFieldEnabled === 'function' && rrFieldEnabled(detF);
    if (locOn) on.push(T.sumPlace + (detOn ? ' + ' + T.sumSpot : ''));
    if (_prefGet('lv_subtype_enabled', 'false') === 'true') on.push(T.sumSubtype);
    if (typeof rrWorthRequired === 'function' && rrWorthRequired()) on.push(T.sumWorth);
    fields.forEach(function (f) {
      if (f.prefToggle || f.ownCard || !f.pref) return;
      if (typeof rrFieldEnabled === 'function' && rrFieldEnabled(f)) on.push((typeof rrFieldLabel === 'function') ? rrFieldLabel(f) : f.label);
    });
  } catch (e) {}
  return on.length ? esc(T.onPrefix + on.join(' \u00b7 ')) : esc(T.none);
}
function _prefsTrackRefresh() {
  try { var el = document.getElementById('pref-track-summary'); if (el) el.innerHTML = _prefsTrackSummary(); } catch (e) {}
}
function _ufClose() {
  var o = document.getElementById('uf-modal-overlay');
  if (o) o.remove();
  _prefsTrackRefresh();
}
if (typeof window !== 'undefined') {
  window._ufTrackSwitchesHtml = _ufTrackSwitchesHtml; window._prefsTrackSummary = _prefsTrackSummary;
  window._prefsTrackRefresh = _prefsTrackRefresh; window._ufClose = _ufClose;
}
function _ufNextInvHtml() {
  if (typeof RR_NEXT_INV === 'undefined' || typeof rrDupColChoices !== 'function') return '';
  var cols = rrDupColChoices();
  if (!cols.length) return '';
  var cur = rrNextInvColumn();
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  return '<div style="padding:0.75rem 0 0.2rem">' +
    '<label for="uf-nextinv-pick" style="font-weight:600;font-size:0.88rem;color:var(--text)">' + esc(RR_NEXT_INV.prefTitle) + '</label>' +
    '<div class="uf-help" style="font-size:0.75rem;color:var(--text-dim);margin:0.15rem 0 0.4rem;line-height:1.4">' + esc(RR_NEXT_INV.prefHelp) + '</div>' +
    '<select id="uf-nextinv-pick" onchange="_ufNextInvPick(this.value)" style="background:var(--bg);border:1px solid var(--border);border-radius:7px;padding:0.35rem 0.5rem;color:var(--text);font-family:var(--font-body);font-size:0.86rem">' +
      '<option value="">' + esc(RR_NEXT_INV.off) + '</option>' +
      cols.map(function (c) { return '<option value="' + esc(c.key) + '"' + (cur && cur.key === c.key ? ' selected' : '') + '>' + esc(c.label) + '</option>'; }).join('') +
    '</select></div>';
}
function _ufNextInvPick(key) {
  if (typeof rrNextInvChoose === 'function') rrNextInvChoose(key);
}
if (typeof window !== 'undefined') { window._ufNextInvPick = _ufNextInvPick; window._ufNextInvHtml = _ufNextInvHtml; }
// v0.9.1862: THE door for an Extra Columns switch. My Collection's + Add
// menu comes through it too (browse.js _collSwitchOn) with {quiet:true},
// because it says its own words about what just happened.
function _ufToggle(key, on, opts) {
  var f = (window.RR_USER_FIELDS || []).filter(function (x) { return x.key === key; })[0];
  if (!f || !f.pref) return;   // 2026-10-31: a field with no switch (the Command IDs) has nothing to turn
  // v0.9.1988: switched on = on the item's Details card too, even when the
  // person once saved his own "Edit fields" choice (app-collection.js).
  if (on && typeof rrDetailFieldsJoin === 'function') {
    rrDetailFieldsJoin('uf_' + f.key);
    if (f.requires && f.requires.toggle === 'location') rrDetailFieldsJoin('location');
  }
  if (f.prefToggle) {
    // v0.9.1863: a field whose switch is a row of its own in Preferences →
    // Collection (Sub Type's "Track Sub Types", toggle #ptog-<prefToggle>) is
    // written the way that row writes it — _prefSet, so it follows the account
    // like Location's switch — never raw, and never through look-sync as well
    // (one route per key).
    // v0.9.1865: a field that needs another switch (Location Detail needs
    // Track Storage Location) turns that one on FIRST, through its own door
    // (_prefSet + _onPrefChange), so the wizard asks for both and the row's
    // switch wakes up before this one is set. Turning off touches only this one.
    if (on && f.requires && typeof _prefGet === 'function' && _prefGet(f.requires.pref, 'false') !== 'true') {
      _prefSet(f.requires.pref, 'true');
      if (typeof _onPrefChange === 'function') _onPrefChange(f.requires.toggle, true);
    }
    rrPrefWrite(f.pref, on ? 'true' : 'false');
    var _cb = document.getElementById('ptog-' + f.prefToggle);
    if (_cb) _cb.checked = !!on;
    _prefsTrackRefresh();   // 2026-12-10 (prefstidy)
    if (opts && opts.quiet) return;
    if (typeof showToast === 'function') showToast(on ? 'Column turned on' : 'Column hidden — nothing was deleted', 2500);
    return;
  }
  // v0.9.1867: every field's on/off is an ACCOUNT setting — _prefSet, newest
  // per setting (it rode look-sync's all-or-nothing file before, v1814, which
  // had never actually synced). One route per key: no look-sync touch as well.
  rrPrefWrite(f.pref, on ? 'true' : 'false');
  _prefsTrackRefresh();   // 2026-12-10 (prefstidy)
  if (opts && opts.quiet) return;
  if (typeof showToast === 'function') showToast(on ? 'Column turned on' : 'Column hidden — nothing was deleted', 2500);
}
function _ufRename(key, val) {
  var f = (window.RR_USER_FIELDS || []).filter(function (x) { return x.key === key; })[0];
  if (!f || !f.custom) return;
  var v = String(val || '').trim();
  // v0.9.1867: the name follows the account too. A blanked name is written as
  // '' (a removal cannot travel; an empty value can — every reader treats it
  // as unnamed). The old code only ever removed it when look-sync was absent.
  if (v && !rrFieldClaimCustom(key, v)) {   // v0.9.2018: a taken name is refused — the box goes back to the old name
    var _box = document.getElementById('uf-lbl-' + key);
    if (_box) _box.value = (typeof rrPrefRead === 'function' ? rrPrefRead('lv_label_' + key) : '') || '';
    return;
  }
  if (!v) rrFieldClaimCustom(key, v);
  var cb = document.getElementById('uf-on-' + key);
  if (cb && v) cb.checked = true;
  _prefsTrackRefresh();   // 2026-12-10 (prefstidy): a renamed column shows by its new name
}
// 2026-12-31 (columndelete): the two buttons of a custom column's row. The screen is
// drawn again in place, where he was.
function _ufRedraw() {
  var ov = document.getElementById('uf-modal-overlay');
  if (!ov) return;
  var y = ov.firstChild ? ov.firstChild.scrollTop : 0;
  _openUserFieldsModal();
  ov = document.getElementById('uf-modal-overlay');
  if (ov && ov.firstChild) ov.firstChild.scrollTop = y;
  _prefsTrackRefresh();
}
function _ufDelete(key) { return rrFieldDeleteAsk(key).then(function (did) { if (did) _ufRedraw(); return did; }); }
function _ufBringBack(key) { return rrFieldBringBack(key).then(function (did) { if (did) _ufRedraw(); return did; }); }
if (typeof window !== 'undefined') { window._ufDelete = _ufDelete; window._ufBringBack = _ufBringBack; }
if (typeof window !== 'undefined') {
  window._openUserFieldsModal = _openUserFieldsModal;
  window._ufToggle = _ufToggle;
  window._ufRename = _ufRename;
}

// ── Storage Locations (managed flat list) ─────────────────────
var LOCATION_TYPES = ['Tote','Shelf','Room','Building','Storage Unit','Display Case','Other'];
function _locEsc(v){ return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
// v0.9.1937: the screen reads and writes through config.js's ONE reader and ONE
// writer (rrSavedLocations / rrSaveLocations), so the list follows the account
// like Sub Types — it used to be written raw here and stayed on one device.
function _getSavedLocations(){ return (typeof rrSavedLocations === 'function') ? rrSavedLocations() : []; }
function _setSavedLocations(arr){ if (typeof rrSaveLocations === 'function') rrSaveLocations(arr || []); }
function _addSavedLocation(){
  var nameEl = document.getElementById('loc-new-name'); var typeEl = document.getElementById('loc-new-type');
  if (!nameEl) return;
  var name = (nameEl.value || '').trim(); if (!name){ nameEl.focus(); return; }
  var type = typeEl ? typeEl.value : '';
  var locs = _getSavedLocations();
  if (locs.some(function(l){ return (l.name||'').toLowerCase() === name.toLowerCase(); })){ showToast('That location already exists'); nameEl.value=''; nameEl.focus(); return; }
  locs.push({ name: name, type: type, details: [] });
  _setSavedLocations(locs);
  nameEl.value=''; nameEl.focus();
  _renderLocList();
}
function _deleteSavedLocation(i){
  var locs = _getSavedLocations(); if (i<0 || i>=locs.length) return;
  var _gone = locs[i];
  locs.splice(i,1); _setSavedLocations(locs);
  if (_gone && typeof rrStickerForgetPlace === 'function') rrStickerForgetPlace(_gone.name, null);   // v0.9.2020: its stickers go with it
  _renderLocList();
}
// ── v0.9.1531b: the level below a location ──────────────────────
// A location's details live on the location itself, so removing a location
// takes its totes with it and nothing is orphaned.
function _addLocDetail(i){
  var locs = _getSavedLocations(); if (i<0 || i>=locs.length) return;
  var el = document.getElementById('loc-det-new-' + i); if (!el) return;
  var v = (el.value || '').trim(); if (!v){ el.focus(); return; }
  if (!Array.isArray(locs[i].details)) locs[i].details = [];
  if (locs[i].details.some(function(d){ return String(d).toLowerCase() === v.toLowerCase(); })){
    showToast('That one is already in ' + locs[i].name); el.value=''; el.focus(); return;
  }
  locs[i].details.push(v);
  _setSavedLocations(locs);
  _locOpen[i] = true;
  _renderLocList();
  var again = document.getElementById('loc-det-new-' + i); if (again) again.focus();
}
function _deleteLocDetail(i, j){
  var locs = _getSavedLocations(); if (i<0 || i>=locs.length) return;
  if (!Array.isArray(locs[i].details)) return;
  var _goneSpot = locs[i].details[j];
  locs[i].details.splice(j,1);
  _setSavedLocations(locs); _locOpen[i] = true;
  if (_goneSpot && typeof rrStickerForgetPlace === 'function') rrStickerForgetPlace(locs[i].name, _goneSpot);   // v0.9.2020
  _renderLocList();
}
var _locOpen = {};        // which locations are expanded in the modal
function _toggleLocOpen(i){ _locOpen[i] = !_locOpen[i]; _renderLocList(); }

function _seedLocationsFromItems(){
  var locs = _getSavedLocations(); var have = {};
  locs.forEach(function(l){ have[(l.name||'').toLowerCase()] = true; });
  var added = 0, addedDetails = 0;
  var byName = {};
  locs.forEach(function(l){ byName[(l.name||'').toLowerCase()] = l; });
  Object.values((typeof state!=='undefined' && state.personalData) ? state.personalData : {}).forEach(function(pd){
    if (!pd || !pd.location || !pd.location.trim()) return;
    var n = pd.location.trim();
    var key = n.toLowerCase();
    if (!have[key]){
      var fresh = { name: n, type: 'Other', details: [] };
      locs.push(fresh); byName[key] = fresh; have[key] = true; added++;
    }
    // v0.9.1531b: pull the SECOND level too. Brad's import filled Location
    // Detail on thousands of rows; making him retype his own totes to get
    // suggestions for them would be silly.
    var d = (pd.locationDetail || '').trim();
    if (!d) return;
    var loc = byName[key];
    if (!Array.isArray(loc.details)) loc.details = [];
    if (!loc.details.some(function(x){ return String(x).toLowerCase() === d.toLowerCase(); })){
      loc.details.push(d); addedDetails++;
    }
  });
  _setSavedLocations(locs); _renderLocList();
  var msg = [];
  if (added) msg.push(added + ' location' + (added>1?'s':''));
  if (addedDetails) msg.push(addedDetails + ' detail' + (addedDetails>1?'s':''));
  showToast(msg.length ? ('Added ' + msg.join(' and ')) : 'No new locations found');
}
function _renderLocList(){
  var el = document.getElementById('loc-list'); if (!el) return;
  var locs = _getSavedLocations();
  if (!locs.length){ el.innerHTML = '<div style="color:var(--text-dim);font-size:0.82rem;font-style:italic;padding:0.5rem 0">No locations yet — add your first above.</div>'; return; }
  el.innerHTML = locs.map(function(loc, i){
    var dets = Array.isArray(loc.details) ? loc.details : [];
    var open = !!_locOpen[i];
    var head = '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;padding:0.5rem 0.65rem">'
      + '<div data-loc-open="' + i + '" style="cursor:pointer;flex:1">'
      +   '<strong style="font-size:0.88rem;color:var(--text)">' + _locEsc(loc.name) + '</strong>'
      +   (loc.type ? ' <span style="font-size:0.72rem;color:var(--text-dim)">&middot; ' + _locEsc(loc.type) + '</span>' : '')
      + '</div>'
      // v0.9.1937 (Brad: "i can't set up or manage location detail like i can
      // storage locations"): the spots inside a place were reached only by
      // clicking its name beside a tiny arrow. Now a plain button says so.
      + '<button data-loc-spots="' + i + '" aria-expanded="' + (open ? 'true' : 'false') + '" title="' + _locEsc(RR_LOC_SPOTS.buttonTitle) + '" style="background:none;border:1px solid var(--accent2);'
      +   'color:var(--text);border-radius:7px;font-size:0.72rem;cursor:pointer;padding:0.18rem 0.55rem;margin-right:0.35rem;white-space:nowrap">'
      +   _locEsc(open ? RR_LOC_SPOTS.buttonOpen : (dets.length ? RR_LOC_SPOTS.button.replace('{n}', dets.length) : RR_LOC_SPOTS.buttonNone)) + '</button>'
      // v0.9.1555 (Brad: "we have a place in preferences to manage location so
      // we need to modify that as well"). A place you have set up should be
      // able to claim items — this starts the fill-a-column flow with the
      // location already answered, so you go straight to ticking.
      + (typeof rrShelvePlaceBtnHtml === 'function' ? rrShelvePlaceBtnHtml(loc.name, '') : '')   // v0.9.2020
      + '<button data-loc-fill="' + i + '" title="Put items in this location" style="background:none;border:1px solid var(--border);'
      +   'color:var(--text-mid);border-radius:7px;font-size:0.7rem;cursor:pointer;padding:0.15rem 0.5rem;margin-right:0.35rem">Put items here</button>'
      + '<button data-loc-del="' + i + '" title="Remove" style="background:none;border:none;color:var(--text-dim);font-size:1.2rem;cursor:pointer;line-height:1;padding:0 0.25rem">&times;</button>'
      + '</div>';
    var body = '';
    if (open){
      body = '<div style="padding:0 0.65rem 0.6rem 1.55rem;border-top:1px solid var(--border)">'
        + '<div style="font-size:0.75rem;color:var(--text-dim);margin:0.45rem 0 0.35rem">' + _locEsc(RR_LOC_SPOTS.inside) + '</div>'
        + dets.map(function(d, j){
            return '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;padding:0.28rem 0.5rem;border:1px solid var(--border);border-radius:7px;margin-bottom:0.28rem;background:var(--bg)">'
              + '<span style="font-size:0.82rem;color:var(--text)">' + _locEsc(d) + '</span>'
              + '<span>' + (typeof rrShelvePlaceBtnHtml === 'function' ? rrShelvePlaceBtnHtml(loc.name, d) : '') + '<button data-locdet-fill="' + i + ':' + j + '" title="Put items in this spot" style="background:none;border:1px solid var(--border);'
              +   'color:var(--text-mid);border-radius:7px;font-size:0.68rem;cursor:pointer;padding:0.1rem 0.45rem;margin-right:0.3rem">Put items here</button>'
              + '<button data-locdet-del="' + i + ':' + j + '" title="Remove" style="background:none;border:none;color:var(--text-dim);font-size:1.05rem;cursor:pointer;line-height:1;padding:0 0.2rem">&times;</button>'
              + '</span></div>';
          }).join('')
        + '<div style="display:flex;gap:0.4rem;margin-top:0.35rem">'
        +   '<input id="loc-det-new-' + i + '" type="text" aria-label="' + _locEsc(RR_LOC_SPOTS.addLabel.replace('{loc}', function () { return loc.name; })) + '" placeholder="e.g. Tote 12" style="flex:1;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.42rem 0.6rem;color:var(--text);font-family:var(--font-body);font-size:0.84rem;box-sizing:border-box">'
        +   '<button data-locdet-add="' + i + '" class="pref-btn" style="font-size:0.8rem">Add</button>'
        + '</div></div>';
    }
    return '<div style="border:1px solid var(--border);border-radius:8px;margin-bottom:0.35rem;background:var(--surface2)">' + head + body + '</div>';
  }).join('');
  if (typeof rrShelveWirePlaceBtns === 'function') rrShelveWirePlaceBtns(el, _renderLocList);   // v0.9.2020
  el.querySelectorAll('[data-loc-del]').forEach(function(btn){
    btn.addEventListener('click', function(){ _deleteSavedLocation(parseInt(btn.getAttribute('data-loc-del'),10)); });
  });
  // v0.9.1555: hand the place straight to the fill-a-column flow.
  el.querySelectorAll('[data-loc-fill]').forEach(function(btn){
    btn.addEventListener('click', function(){
      var l = _getSavedLocations()[parseInt(btn.getAttribute('data-loc-fill'),10)];
      if (!l || typeof rrTagOpen !== 'function') return;
      var modal = document.getElementById('loc-setup-modal'); if (modal) modal.remove();
      rrTagOpen('location', l.name, '');
    });
  });
  el.querySelectorAll('[data-locdet-fill]').forEach(function(btn){
    btn.addEventListener('click', function(){
      var p = btn.getAttribute('data-locdet-fill').split(':');
      var l = _getSavedLocations()[parseInt(p[0],10)];
      if (!l || typeof rrTagOpen !== 'function') return;
      var det = (l.details || [])[parseInt(p[1],10)] || '';
      var modal = document.getElementById('loc-setup-modal'); if (modal) modal.remove();
      rrTagOpen('location', l.name, det);
    });
  });
  el.querySelectorAll('[data-loc-open], [data-loc-spots]').forEach(function(node){
    var at = node.hasAttribute('data-loc-spots') ? 'data-loc-spots' : 'data-loc-open';
    node.addEventListener('click', function(){ _toggleLocOpen(parseInt(node.getAttribute(at),10)); });
  });
  el.querySelectorAll('[data-locdet-add]').forEach(function(btn){
    btn.addEventListener('click', function(){ _addLocDetail(parseInt(btn.getAttribute('data-locdet-add'),10)); });
  });
  el.querySelectorAll('[data-locdet-del]').forEach(function(btn){
    btn.addEventListener('click', function(){
      var p = btn.getAttribute('data-locdet-del').split(':');
      _deleteLocDetail(parseInt(p[0],10), parseInt(p[1],10));
    });
  });
  el.querySelectorAll('input[id^="loc-det-new-"]').forEach(function(inp){
    inp.addEventListener('keydown', function(e){
      if (e.key === 'Enter') _addLocDetail(parseInt(inp.id.replace('loc-det-new-',''),10));
    });
  });
}
// v0.9.1937: ONE screen for both levels. Preferences → Location Details →
// Manage opens it with every place opened up (opts.spots), so the spots inside
// are right there; Storage Locations → Manage opens it as before.
function _openLocationsModal(opts){
  opts = opts || {};
  var old = document.getElementById('loc-setup-modal'); if (old) old.remove();
  _locOpen = {};
  if (opts.spots) _getSavedLocations().forEach(function (l, i) { _locOpen[i] = true; });
  var modal = document.createElement('div');
  modal.id = 'loc-setup-modal';
  modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem';
  var typeOpts = LOCATION_TYPES.map(function(t){ return '<option value="'+t+'">'+t+'</option>'; }).join('');
  modal.innerHTML =
    '<div style="background:var(--surface);border-radius:14px;max-width:480px;width:100%;max-height:85vh;max-height:85dvh;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,0.4);font-family:var(--font-body)">'
    + '<div style="padding:1rem 1.25rem;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between">'
    +   '<strong style="font-size:1.05rem;color:var(--text)">Storage Locations</strong>'
    +   '<button aria-label="Close" id="loc-close" style="background:none;border:none;color:var(--text);font-size:1.5rem;cursor:pointer;line-height:1">&times;</button>'
    + '</div>'
    + '<div style="padding:1rem 1.25rem;overflow:auto;flex:1">'
    // v0.9.2020: Scan to Shelve sits here ([stated] Brad: "have this feature listed in preferences under the location manager")
    +   (typeof rrShelveTopHtml === 'function' ? rrShelveTopHtml() : '')
    +   '<div style="font-size:0.82rem;color:var(--text-dim);line-height:1.5;margin-bottom:0.85rem">' + _locEsc(opts.spots ? RR_LOC_SPOTS.introSpots : RR_LOC_SPOTS.intro) + '</div>'
    +   '<div style="display:flex;gap:0.4rem;flex-wrap:wrap;align-items:center">'
    +     '<input id="loc-new-name" type="text" placeholder="e.g. Tote A" style="flex:1;min-width:140px;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.55rem 0.7rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;box-sizing:border-box">'
    +     '<select id="loc-new-type" class="pref-select" style="min-width:130px">' + typeOpts + '</select>'
    +     '<button id="loc-add-btn" class="pref-btn">Add</button>'
    +   '</div>'
    +   '<div id="loc-list" style="margin-top:0.85rem"></div>'
    +   '<button id="loc-seed-btn" class="pref-btn" style="margin-top:0.85rem;font-size:0.8rem">+ Add from items I already entered</button>'
    + '</div>'
    + '</div>';
  document.body.appendChild(modal);
  rrDismissGuard(modal);   // v0.9.1785
  document.getElementById('loc-close').addEventListener('click', function(){ modal.remove(); });
  document.getElementById('loc-add-btn').addEventListener('click', _addSavedLocation);
  document.getElementById('loc-seed-btn').addEventListener('click', _seedLocationsFromItems);
  var nm = document.getElementById('loc-new-name');
  if (nm) nm.addEventListener('keydown', function(e){ if (e.key === 'Enter') _addSavedLocation(); });
  _renderLocList();
}

// ── Sub Types (managed flat list) — v0.9.1863 ─────────────────────
// Brad: "sub type probably need to be set up like location where you can
// create different types." Same shape as Storage Locations, one level: add,
// remove, "Put items here" (the fill-a-column flow with the answer already
// given), and "+ Add from items I already entered" — which reads the Sub
// Type off the TRAIN rows only (a paper item's sub type is the app's own
// word, "Consumer Postwar", not one of the user's). The list itself lives in
// config.js (rrSavedSubTypes / rrSaveSubTypes) and follows the account.
function _addSavedSubType(){
  var el = document.getElementById('st-new-name'); if (!el) return;
  var name = (el.value || '').trim(); if (!name){ el.focus(); return; }
  if (typeof rrRememberSubType !== 'function') return;
  if (!rrRememberSubType(name)) { showToast('That sub type already exists'); }
  el.value = ''; el.focus();
  _renderSubTypeList();
}
function _deleteSavedSubType(i){
  var list = rrSavedSubTypes(); if (i < 0 || i >= list.length) return;
  list.splice(i, 1); rrSaveSubTypes(list); _renderSubTypeList();
}
function _seedSubTypesFromItems(){
  var list = rrSavedSubTypes(); var have = {};
  list.forEach(function(s){ have[s.toLowerCase()] = true; });
  var added = 0;
  Object.values((typeof state !== 'undefined' && state.personalData) ? state.personalData : {}).forEach(function(pd){
    // 2026-12-01 (subtypelist): the ONE "is this his own sub type?" rule (config.js
    // rrSubTypeIsOwn — owned train copies; a paper section's word and -IS rows are not his)
    if (typeof rrSubTypeIsOwn === 'function' ? !rrSubTypeIsOwn(pd) : (!pd || !pd.owned)) return;
    var v = String(pd.subType || '').trim(); if (!v) return;
    if (have[v.toLowerCase()]) return;
    have[v.toLowerCase()] = true; list.push(v); added++;
  });
  rrSaveSubTypes(list); _renderSubTypeList();
  showToast(added ? ('Added ' + added + ' sub type' + (added > 1 ? 's' : '')) : 'No new sub types found');
}
function _renderSubTypeList(){
  var el = document.getElementById('st-list'); if (!el) return;
  var list = rrSavedSubTypes();
  if (!list.length){ el.innerHTML = '<div style="color:var(--text-dim);font-size:0.82rem;font-style:italic;padding:0.5rem 0">No sub types yet — add your first above.</div>'; return; }
  el.innerHTML = list.map(function(name, i){
    return '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;padding:0.45rem 0.65rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.35rem;background:var(--surface2)">'
      + '<strong style="font-size:0.88rem;color:var(--text);flex:1">' + _locEsc(name) + '</strong>'
      + '<button data-st-fill="' + i + '" title="Put items under this sub type" style="background:none;border:1px solid var(--border);'
      +   'color:var(--text-mid);border-radius:7px;font-size:0.7rem;cursor:pointer;padding:0.15rem 0.5rem;margin-right:0.35rem">Put items here</button>'
      + '<button data-st-del="' + i + '" title="Remove" style="background:none;border:none;color:var(--text-dim);font-size:1.2rem;cursor:pointer;line-height:1;padding:0 0.25rem">&times;</button>'
      + '</div>';
  }).join('');
  el.querySelectorAll('[data-st-del]').forEach(function(btn){
    btn.addEventListener('click', function(){ _deleteSavedSubType(parseInt(btn.getAttribute('data-st-del'), 10)); });
  });
  el.querySelectorAll('[data-st-fill]').forEach(function(btn){
    btn.addEventListener('click', function(){
      var name = rrSavedSubTypes()[parseInt(btn.getAttribute('data-st-fill'), 10)];
      if (!name || typeof rrTagOpen !== 'function') return;
      var modal = document.getElementById('st-setup-modal'); if (modal) modal.remove();
      rrTagOpen('subType', name, '');
    });
  });
}
function _openSubTypesModal(){
  var old = document.getElementById('st-setup-modal'); if (old) old.remove();
  var modal = document.createElement('div');
  modal.id = 'st-setup-modal';
  // the backdrop and the shadow point at the palette's scrim (the colour ratchet rule)
  modal.style.cssText = 'position:fixed;inset:0;background:var(--scrim);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem';
  modal.innerHTML =
    '<div style="background:var(--surface);border-radius:14px;max-width:480px;width:100%;max-height:85vh;max-height:85dvh;display:flex;flex-direction:column;box-shadow:0 12px 40px var(--scrim);font-family:var(--font-body)">'
    + '<div style="padding:1rem 1.25rem;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between">'
    +   '<strong style="font-size:1.05rem;color:var(--text)">Sub Types</strong>'
    +   '<button aria-label="Close" id="st-close" style="background:none;border:none;color:var(--text);font-size:1.5rem;cursor:pointer;line-height:1">&times;</button>'
    + '</div>'
    + '<div style="padding:1rem 1.25rem;overflow:auto;flex:1">'
    +   '<div style="font-size:0.82rem;color:var(--text-dim);line-height:1.5;margin-bottom:0.85rem">' + ((typeof rrFieldHelp === 'function') ? rrFieldHelp('subType') : '') + ' They are offered as tap-chips when you add an item, so you stop typing them.</div>'
    +   '<div style="display:flex;gap:0.4rem;flex-wrap:wrap;align-items:center">'
    +     '<input id="st-new-name" type="text" placeholder="e.g. Operating car" style="flex:1;min-width:140px;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.55rem 0.7rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;box-sizing:border-box">'
    +     '<button id="st-add-btn" class="pref-btn">Add</button>'
    +   '</div>'
    +   '<div id="st-list" style="margin-top:0.85rem"></div>'
    +   '<button id="st-seed-btn" class="pref-btn" style="margin-top:0.85rem;font-size:0.8rem">+ Add from items I already entered</button>'
    +   '<div id="st-tidy" style="margin-top:1rem"></div>'
    + '</div>'
    + '</div>';
  document.body.appendChild(modal);
  rrDismissGuard(modal);
  document.getElementById('st-close').addEventListener('click', function(){ modal.remove(); });
  document.getElementById('st-add-btn').addEventListener('click', _addSavedSubType);
  document.getElementById('st-seed-btn').addEventListener('click', _seedSubTypesFromItems);
  var nm = document.getElementById('st-new-name');
  if (nm) nm.addEventListener('keydown', function(e){ if (e.key === 'Enter') _addSavedSubType(); });
  _renderSubTypeList();
  _rrSubTypeTidyRender();
}
if (typeof window !== 'undefined') { window._openSubTypesModal = _openSubTypesModal; }

// ── Tidy up spellings — 2026-12-01 (subtypelist; PLAN_2026-12-01_TONY_IDEAS.md
// item 1; [stated] Brad 2026-12-01 16:28 CT "Yes") ────────────────────────────
// Customer Tony's sub types came in with his import in more than one spelling
// ("PFE R-40-23" / "PFE R40-23"). Without this the list offers both forever.
// The groups come from config.js rrSubTypeNearGroups (same letters and digits
// once case, spaces and punctuation are set aside); the words from RR_SUBTYPE_TIDY.
// A merge is shown first (appConfirm), then each copy is written by its RECORD
// through personalWriteRow — the app's one guarded whole-row writer, which finds
// the copy by inventory ID and refuses a row that is no longer it — with only
// subType named (rrPersonalUpdateRow), so nothing else on the copy changes. A
// copy whose sub type is no longer the old spelling when its turn comes is left
// alone and counted. One merge at a time (_rrStTidyBusy).
var _rrStTidyBusy = false;
function _rrSubTypeTidyRender(){
  var el = document.getElementById('st-tidy'); if (!el) return;
  var W = window.RR_SUBTYPE_TIDY || {};
  var groups = (typeof rrSubTypeNearGroups === 'function') ? rrSubTypeNearGroups() : [];
  if (!groups.length){ el.innerHTML = ''; return; }
  el.innerHTML = '<div style="border-top:1px solid var(--border);padding-top:0.85rem">'
    + '<strong style="font-size:0.95rem;color:var(--text)">' + _locEsc(W.title || '') + '</strong>'
    + '<div style="font-size:0.8rem;color:var(--text-dim);line-height:1.5;margin:0.3rem 0 0.6rem">' + _locEsc(W.intro || '') + '</div>'
    + groups.map(function(g, gi){
        return '<div class="st-tidy-group" data-st-key="' + _locEsc(g.key) + '" style="border:1px solid var(--border);border-radius:8px;padding:0.55rem 0.65rem;margin-bottom:0.5rem;background:var(--surface2)">'
          + g.spellings.map(function(x, si){
              return '<label style="display:flex;align-items:center;gap:0.45rem;font-size:0.86rem;color:var(--text);padding:0.15rem 0;cursor:pointer">'
                + '<input type="radio" name="st-tidy-' + gi + '" value="' + _locEsc(x.s) + '"' + (si === 0 ? ' checked' : '') + '>'
                + '<span style="flex:1">' + _locEsc(x.s) + '</span>'
                + '<span style="color:var(--text-dim);font-size:0.78rem">' + _locEsc(W.copies ? W.copies(x.n) : String(x.n)) + '</span>'
                + '</label>';
            }).join('')
          + '<button class="pref-btn st-tidy-use" data-st-gi="' + gi + '" style="margin-top:0.4rem;font-size:0.8rem">' + _locEsc(W.use || '') + '</button>'
          + '</div>';
      }).join('')
    + '</div>';
  el.querySelectorAll('.st-tidy-use').forEach(function(btn){
    btn.addEventListener('click', function(){
      var gi = parseInt(btn.getAttribute('data-st-gi'), 10);
      var pickEl = el.querySelector('input[name="st-tidy-' + gi + '"]:checked');
      var g = groups[gi];
      if (!g || !pickEl) return;
      _rrSubTypeMerge(g.key, pickEl.value);
    });
  });
}
async function _rrSubTypeMerge(key, keep){
  var W = window.RR_SUBTYPE_TIDY || {};
  if (_rrStTidyBusy){ if (typeof showToast === 'function') showToast(W.busy || '', 2500); return { busy: true }; }
  keep = String(keep == null ? '' : keep).trim().replace(/\s+/g, ' ');
  if (!keep || typeof rrSubTypeTidyKey !== 'function' || rrSubTypeTidyKey(keep) !== key) return { refused: true };
  if (typeof navigator !== 'undefined' && navigator.onLine === false){ if (typeof showToast === 'function') showToast(W.offline || '', 3500, true); return { offline: true }; }
  // The copies to change: his own sub types in this group, spelled any other way.
  var targets = [], froms = {};
  Object.keys((typeof state !== 'undefined' && state.personalData) || {}).forEach(function(k){
    var pd = state.personalData[k];
    if (typeof rrSubTypeIsOwn !== 'function' || !rrSubTypeIsOwn(pd)) return;
    var cur = String(pd.subType).trim().replace(/\s+/g, ' ');
    if (cur === keep || rrSubTypeTidyKey(cur) !== key) return;
    targets.push({ k: k, pd: pd, from: String(pd.subType) });
    froms[cur] = (froms[cur] || 0) + 1;
  });
  if (!targets.length) { _rrSubTypeTidyRender(); return { changed: 0, left: 0 }; }
  // the confirm box shows its text as HTML: his spellings come from the sheet, so they are escaped
  var fromWords = Object.keys(froms).map(function(s){ return '“' + _locEsc(s) + '”'; }).join(' / ');
  _rrStTidyBusy = true;   // from the question on: a second tap while it is open does nothing
  var ok = false;
  try {
    ok = await appConfirm(W.confirm ? W.confirm(targets.length, fromWords, _locEsc(keep)) : '', { title: W.confirmTitle || '', ok: W.ok || 'OK', cancel: W.cancel || 'Cancel' });
  } catch (e) { ok = false; }
  if (!ok) { _rrStTidyBusy = false; return { cancelled: true }; }
  var changed = 0, left = 0;
  try {
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      if (typeof showToast === 'function' && (i === 0 || (i + 1) % 10 === 0)) showToast(W.working ? W.working(i + 1, targets.length) : '', 2000);
      // the copy as this device holds it NOW (a reload while the question was open
      // swaps in new records — the same copy is found again by its inventory ID)
      var now = (state.personalData || {})[t.k];
      if (!now || String(now.inventoryId || '') !== String(t.pd.inventoryId || '')) { left++; continue; }
      t.pd = now;
      // still the old spelling on this device right now? (an edit since the preview wins)
      if (String(t.pd.subType) !== t.from) { left++; continue; }
      var wrote = false;
      try {
        // ONLY the Sub Type cell, through the safe save — the ONE single-cell writer
        // (rrPersonalWriteOneField, config.js; 2026-12-02 dupbycolumn moved it there
        // so the Duplicate Checker's "Change the number" uses the same one).
        wrote = await rrPersonalWriteOneField(t.pd, 'subType', keep);
      } catch (e) { console.warn('[subtype tidy] write failed:', e); wrote = false; }
      if (wrote) { t.pd.subType = keep; changed++; } else { left++; }
    }
    // the saved list follows: the other spellings in this group become the kept one
    if (typeof rrSavedSubTypes === 'function' && typeof rrSaveSubTypes === 'function') {
      var had = false;
      var list = rrSavedSubTypes().map(function(s){
        if (rrSubTypeTidyKey(s) === key) { had = true; return keep; }
        return s;
      });
      if (had) rrSaveSubTypes(list);
    }
  } finally {
    _rrStTidyBusy = false;
  }
  try { window._rrBrowseSig = null; window._rrCollPageSig = null; } catch (e) {}
  if (typeof showToast === 'function') showToast((W.done ? W.done(changed, keep) : '') + (left && W.partly ? ' ' + W.partly(left) : ''), 5000);
  _renderSubTypeList();
  _rrSubTypeTidyRender();
  return { changed: changed, left: left };
}
if (typeof window !== 'undefined') { window._rrSubTypeMerge = _rrSubTypeMerge; window._rrSubTypeTidyRender = _rrSubTypeTidyRender; }

// ── Tidy up spellings in his OWN columns — 2026-12-04 (bulkedittypes; PLAN_2026-12-04_TONY_BULK_EDIT_AND_
// TYPES.md part 2, [stated] Brad 22:04 CT "yes"). Every custom column remembers its values (config.js
// rrColumnChoices), so two spellings of one value ("ACF" / "A.C.F.") would be offered side by side for
// ever. Preferences → Extra Columns lists, per column of his, the spellings that are the same letters and
// digits (config.js rrColumnNearGroups — the Sub Type tidy-up's rule) and merges them on his say-so: the
// change is shown first, then each item is written ONLY in that cell through the one single-cell safe save
// (rrPersonalWriteOneField), found by its Inventory ID; an item changed meanwhile is left and counted.
// The words are the Sub Type tidy-up's (RR_SUBTYPE_TIDY); the intro names the column (RR_COLUMN_CHOICES).
var _rrColTidyBusy = false;
function _ufTidyColumns() {
  return (window.RR_USER_FIELDS || []).filter(function (f) { return f && f.custom && !rrFieldDeleted(f.key); }).map(function (f) {
    return { key: f.key, label: (typeof rrFieldLabel === 'function') ? rrFieldLabel(f) : f.label,
             groups: (typeof rrColumnNearGroups === 'function') ? rrColumnNearGroups(f.key) : [] };
  }).filter(function (c) { return c.groups.length; });
}
function _ufTidyRender() {
  var el = document.getElementById('uf-tidy'); if (!el) return;
  var W = window.RR_SUBTYPE_TIDY || {}, C = window.RR_COLUMN_CHOICES || {};
  var cols = _ufTidyColumns();
  if (!cols.length) { el.innerHTML = ''; return; }
  el.innerHTML = cols.map(function (c, ci) {
    return '<div class="uf-tidy-col" data-col="' + _locEsc(c.key) + '" style="border-top:1px solid var(--border);padding-top:0.85rem;margin-top:0.85rem">'
      + '<strong style="font-size:0.92rem;color:var(--text)">' + _locEsc((W.title || '') + ' \u2014 ' + c.label) + '</strong>'
      + '<div style="font-size:0.8rem;color:var(--text-dim);line-height:1.5;margin:0.3rem 0 0.6rem">' + _locEsc(C.tidyIntro ? C.tidyIntro(c.label) : (W.intro || '')) + '</div>'
      + c.groups.map(function (g, gi) {
          var nm = 'uf-tidy-' + ci + '-' + gi;
          return '<div class="uf-tidy-group" style="border:1px solid var(--border);border-radius:8px;padding:0.55rem 0.65rem;margin-bottom:0.5rem;background:var(--surface2)">'
            + g.spellings.map(function (x, si) {
                return '<label style="display:flex;align-items:center;gap:0.45rem;font-size:0.86rem;color:var(--text);padding:0.15rem 0;cursor:pointer">'
                  + '<input type="radio" name="' + nm + '" value="' + _locEsc(x.s) + '"' + (si === 0 ? ' checked' : '') + '>'
                  + '<span style="flex:1">' + _locEsc(x.s) + '</span>'
                  + '<span style="color:var(--text-dim);font-size:0.78rem">' + _locEsc(W.copies ? W.copies(x.n) : String(x.n)) + '</span></label>';
              }).join('')
            + '<button class="pref-btn uf-tidy-use" data-ci="' + ci + '" data-gi="' + gi + '" style="margin-top:0.4rem;font-size:0.8rem">' + _locEsc(W.use || '') + '</button></div>';
        }).join('')
      + '</div>';
  }).join('');
  el.querySelectorAll('.uf-tidy-use').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var ci = parseInt(btn.getAttribute('data-ci'), 10), gi = parseInt(btn.getAttribute('data-gi'), 10);
      var c = cols[ci], g = c && c.groups[gi];
      var pick = el.querySelector('input[name="uf-tidy-' + ci + '-' + gi + '"]:checked');
      if (!g || !pick) return;
      _rrColumnMerge(c.key, g.key, pick.value);
    });
  });
}
async function _rrColumnMerge(col, key, keep) {
  var W = window.RR_SUBTYPE_TIDY || {};
  if (_rrColTidyBusy) { if (typeof showToast === 'function') showToast(W.busy || '', 2500); return { busy: true }; }
  keep = String(keep == null ? '' : keep).trim().replace(/\s+/g, ' ');
  if (!keep || typeof rrSubTypeTidyKey !== 'function' || rrSubTypeTidyKey(keep) !== key) return { refused: true };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) { if (typeof showToast === 'function') showToast(W.offline || '', 3500, true); return { offline: true }; }
  var targets = [], froms = {};
  Object.keys((typeof state !== 'undefined' && state.personalData) || {}).forEach(function (k) {
    var pd = state.personalData[k];
    if (!pd || !pd.owned) return;
    var cur = String(pd[col] == null ? '' : pd[col]).trim().replace(/\s+/g, ' ');
    if (!cur || cur === keep || rrSubTypeTidyKey(cur) !== key) return;
    targets.push({ k: k, pd: pd, from: String(pd[col]) });
    froms[cur] = (froms[cur] || 0) + 1;
  });
  if (!targets.length) { _ufTidyRender(); return { changed: 0, left: 0 }; }
  // the confirm box shows its text as HTML: his spellings come from the sheet, so they are escaped
  var fromWords = Object.keys(froms).map(function (s) { return '\u201c' + _locEsc(s) + '\u201d'; }).join(' / ');
  _rrColTidyBusy = true;
  var ok = false;
  try {
    ok = await appConfirm(W.confirm ? W.confirm(targets.length, fromWords, _locEsc(keep)) : '', { title: W.confirmTitle || '', ok: W.ok || 'OK', cancel: W.cancel || 'Cancel' });
  } catch (e) { ok = false; }
  if (!ok) { _rrColTidyBusy = false; return { cancelled: true }; }
  var changed = 0, left = 0;
  try {
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      if (typeof showToast === 'function' && (i === 0 || (i + 1) % 10 === 0)) showToast(W.working ? W.working(i + 1, targets.length) : '', 2000);
      var now = (state.personalData || {})[t.k];
      if (!now || String(now.inventoryId || '') !== String(t.pd.inventoryId || '')) { left++; continue; }
      t.pd = now;
      if (String(t.pd[col]) !== t.from) { left++; continue; }   // changed since the question was asked
      var wrote = false;
      try { wrote = await rrPersonalWriteOneField(t.pd, col, keep); } catch (e) { console.warn('[column tidy] write failed:', e); wrote = false; }
      if (wrote) { t.pd[col] = keep; changed++; } else { left++; }
    }
  } finally {
    _rrColTidyBusy = false;
  }
  try { window._rrBrowseSig = null; window._rrCollPageSig = null; } catch (e) {}
  if (typeof showToast === 'function') showToast((W.done ? W.done(changed, keep) : '') + (left && W.partly ? ' ' + W.partly(left) : ''), 5000);
  _ufTidyRender();
  return { changed: changed, left: left };
}
if (typeof window !== 'undefined') { window._rrColumnMerge = _rrColumnMerge; window._ufTidyRender = _ufTidyRender; }

// v0.9.932 (Brad): section open/closed state survives the page rebuilds that
// every checkbox toggle triggers. _prefsSectionState maps section title ->
// true (open) / false (closed); _prefsApplySectionState() re-applies it after
// each buildPrefsPage() render, so an expanded section stays expanded while
// the user ticks multiple boxes.
var _prefsSectionState = {};
function _prefsSectionKey(titleEl) {
  return (titleEl.textContent || '').replace(/[▶▼]/g, '').trim();
}
function _togglePrefSection(titleEl) {
  var body = titleEl.nextElementSibling;
  var arrow = titleEl.querySelector('span');
  if (!body) return;
  var open = (body.style.display === 'none');
  body.style.display = open ? '' : 'none';
  if (arrow) arrow.textContent = open ? '▼' : '▶';
  _prefsSectionState[_prefsSectionKey(titleEl)] = open;
}
function _prefsApplySectionState() {
  try {
    document.querySelectorAll('#prefs-content .pref-section-title').forEach(function(titleEl) {
      var key = _prefsSectionKey(titleEl);
      if (!(key in _prefsSectionState)) return;   // untouched -> keep markup default
      var body = titleEl.nextElementSibling;
      var arrow = titleEl.querySelector('span');
      if (!body) return;
      var open = !!_prefsSectionState[key];
      body.style.display = open ? '' : 'none';
      if (arrow) arrow.textContent = open ? '▼' : '▶';
    });
  } catch (e) {}
}


// ── Sheet protection (Session 155) ─────────────────────────────


// ── Version-history help modal (Session 155) ───────────────────
function _uiShowVersionHistoryHelp() {
  let existing = document.getElementById('vh-help-modal');
  if (existing) existing.remove();

  const sheetId = state.personalSheetId || '';
  const sheetUrl = sheetId
    ? 'https://docs.google.com/spreadsheets/d/' + sheetId
    : 'https://sheets.google.com';

  const modal = document.createElement('div');
  modal.id = 'vh-help-modal';
  modal.style.cssText =
    'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;' +
    'display:flex;align-items:center;justify-content:center;padding:1rem';
  modal.innerHTML =
    '<div style="background:var(--surface,#fff);color:var(--text,#111);' +
      'border-radius:12px;max-width:560px;width:100%;max-height:85vh;max-height:85dvh;' +
      'display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,0.4)">' +
      '<div style="padding:1rem 1.25rem;border-bottom:1px solid var(--border,#ddd);' +
        'display:flex;align-items:center;justify-content:space-between">' +
        '<strong style="font-size:1.05rem">How to Undo a Mistake</strong>' +
        '<button aria-label="Close" onclick="document.getElementById(\'vh-help-modal\').remove()" ' +
          'style="background:none;border:none;color:var(--text,#111);' +
          'font-size:1.5rem;cursor:pointer;line-height:1;padding:0 0.25rem">×</button>' +
      '</div>' +
      '<div style="padding:1.25rem;overflow:auto;line-height:1.55;font-size:0.92rem">' +
        '<p style="margin:0 0 0.85rem 0">Google Sheets keeps <strong>every version</strong> of your sheet automatically. ' +
        'If you accidentally delete something, change the wrong cell, or want to go back to how things were yesterday, ' +
        'you can restore an earlier version in about 30 seconds.</p>' +
        '<p style="margin:0 0 0.5rem 0;font-weight:600">Steps:</p>' +
        '<ol style="margin:0 0 1rem 0;padding-left:1.4rem">' +
          '<li style="margin-bottom:0.4rem">Open your Google Sheet ' +
            '(use the <em>Open Sheet</em> button in Preferences, or tap below).</li>' +
          '<li style="margin-bottom:0.4rem">In Google Sheets, click <strong>File → Version history → See version history</strong>.</li>' +
          '<li style="margin-bottom:0.4rem">A panel opens on the right showing every change, grouped by day. Click any version to preview it.</li>' +
          '<li style="margin-bottom:0.4rem">Found the version you want? Click <strong>Restore this version</strong> at the top.</li>' +
        '</ol>' +
        // v0.9.1990 (Brad: "why is the tip text in this horrible yellow that you can't
        // see. this should be in the orange"): --surface-alt was never defined, so the
        // box fell back to near-white under the pop-up's cream text (1.1:1). The card
        // colour every theme defines, and the words in the orange.
        '<div style="background:var(--surface2);border-left:3px solid var(--accent);color:var(--t-accent);' +
          'padding:0.7rem 0.9rem;border-radius:6px;margin:1rem 0">' +
          '<strong style="display:block;margin-bottom:0.25rem">Tip</strong>' +
          'Version history is fine-grained (every change tracked). For bigger rollbacks — like restoring your collection ' +
          'to exactly how it was a week ago — use the <strong>Back Up My Collection</strong> + <strong>View Backups</strong> ' +
          'buttons in Preferences instead.</div>' +
        '<p style="margin:1rem 0 0 0;font-size:0.85rem;color:var(--text-dim,#777)">' +
          'Both methods are non-destructive — they don\'t throw away your current state, they just give you a way back.</p>' +
      '</div>' +
      '<div style="padding:0.85rem 1.25rem;border-top:1px solid var(--border,#ddd);' +
        'display:flex;gap:0.5rem;justify-content:flex-end">' +
        '<button onclick="document.getElementById(\'vh-help-modal\').remove()" ' +
          'style="background:none;border:1px solid var(--border,#ddd);color:var(--text,#111);' +
          'padding:0.45rem 0.9rem;border-radius:6px;cursor:pointer">Close</button>' +
        '<a href="' + sheetUrl + '" target="_blank" rel="noopener" ' +
          'style="background:var(--accent,#4a7);color:#fff;text-decoration:none;' +
          'padding:0.5rem 0.95rem;border-radius:6px;font-weight:600">Open My Sheet ↗</a>' +
      '</div>' +
    '</div>';
  document.body.appendChild(modal);
  rrDismissGuard(modal);   // v0.9.1790: a backdrop click does nothing (Brad: "never close if you pick outside")
}
window._uiShowVersionHistoryHelp = _uiShowVersionHistoryHelp;
