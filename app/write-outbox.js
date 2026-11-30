// ═══════════════════════════════════════════════════════════════
// write-outbox.js — no write to your collection disappears quietly
//                   (v0.9.1246)
//
// THE PROBLEM THIS EXISTS FOR:
//
// The app writes to the user's Google Sheet from 193 places. Seventy of them
// sit behind a catch that swallows the error — `catch (e) {}` or a
// console.warn nobody will ever read. When one of those writes fails (an
// expired token, a dropped signal at a train show, a rate limit), the app
// carries on exactly as if it had saved. The user finds out later, or never.
//
// That is the same family as the row-number bug: not a crash, not a wrong
// answer on screen — a quiet loss you cannot see. It is the last structural
// thing standing between this app and being trustworthy on a bad connection,
// which is precisely the condition a collector at a show is in.
//
// WHAT THIS DOES, AND DELIBERATELY DOES NOT DO:
//
// It does NOT wrap 70 call sites. Every one of them goes through
// sheetsUpdate / sheetsAppend / sheetsDeleteRow / sheetsClear, so those record
// the failure and then rethrow UNCHANGED. Nothing downstream behaves
// differently — the swallowing catches still swallow the exception, they just
// no longer swallow the FACT.
//
// v0.9.1274 (finding R14): that used to say "EVERY one of them", and named
// three functions. Two value writes went round all three on raw fetch. One is
// sheetsClear now; the other is Dashboard-tab FORMATTING and stays outside on
// purpose. sheets.js's own header states the boundary exactly.
//
// ── The rule that shapes everything below ──────────────────────────────
//
// A SHEET RANGE IS A POSITION, NOT AN IDENTITY. `Collection!A57:V57` means
// "row 57", and row 57 is a different item after anything above it is
// deleted. So a failed write is only safe to replay while we still know
// nothing has moved:
//
//   • SAME SESSION, and no row deletion since it was queued → safe to retry
//     automatically. Nothing has shifted under it.
//   • AFTER A RELOAD, or after any delete → NOT replayed automatically, ever.
//     The app shows the user what did not save and lets them decide. Replaying
//     a stale range would write the right data onto the wrong item, which is
//     worse than losing it.
//   • A DELETE IS NEVER REPLAYED. Not once, not ever, not with permission
//     from this code. It is recorded so it can be shown, and that is all.
//     Re-running a delete against shifted rows destroys a different item.
//
// That is why this is an outbox with a conscience rather than a queue.
// ═══════════════════════════════════════════════════════════════
(function () {
  'use strict';

  var KEY = 'rr_write_outbox';

  // ── v0.9.1611: the FLIGHT RECORDER ─────────────────────────────────────
  // Session 87 spent an afternoon deducing, from symptoms alone, why
  // offline saves vanished — three real bugs deep, and still guessing at
  // the fourth. This log ends the guessing: every record, replay, drain,
  // drop and clear appends one line (localStorage, capped at 40, survives
  // reloads), and the error report carries it. One "Report a problem" tap
  // after a failed sync hands over the whole timeline.
  function rrSyncLog(event, info) {
    try {
      var log = JSON.parse(localStorage.getItem('rr_sync_log') || '[]');
      log.push({ t: new Date().toISOString().slice(5, 19), v: (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '?'), e: event, i: info || '' });
      localStorage.setItem('rr_sync_log', JSON.stringify(log.slice(-40)));
    } catch (e) {}
  }
  window.rrSyncLog = rrSyncLog;

  // ── v0.9.1612: THE SYNC PILL — Brad's spec, verbatim ───────────────────
  // "the only thing i would want to see is a pill that says Back online,
  // 3 of 23 uploading or something similar, then when its finished, say
  // upload complete, 23 of 23 saved." And the mystery Google popup his
  // flight-recorder run exposed becomes the pill too: when a resend needs
  // an interactive sign-in (Google's rule — an expired session can only be
  // renewed from a user gesture), the pill says so and IS the gesture.
  var _pillTimer = null;
  function rrSyncPill(text, opts) {
    opts = opts || {};
    try {
      var el = document.getElementById('rr-sync-pill');
      if (!text) { if (el) el.remove(); return; }
      if (!el) {
        el = document.createElement('div');
        el.id = 'rr-sync-pill';
        document.body.appendChild(el);
      }
      el.textContent = text;
      el.className = opts.warn ? 'rr-sp-warn' : '';
      el.onclick = opts.onclick || null;
      el.style.cursor = opts.onclick ? 'pointer' : 'default';
      if (_pillTimer) { clearTimeout(_pillTimer); _pillTimer = null; }
      if (!opts.sticky) {
        _pillTimer = setTimeout(function () { var e2 = document.getElementById('rr-sync-pill'); if (e2) e2.remove(); }, opts.holdMs || 4000);
      }
    } catch (e) {}
  }
  window.rrSyncPill = rrSyncPill;

  // The pill's sign-in tap: an INTERACTIVE token request (allowed, because
  // it rides the user's own gesture), then everything drains.
  window._rrFinishSignIn = function () {
    try {
      if (typeof tokenClient === 'undefined' || !tokenClient) { rrSyncPill('Please reload the app to sign in again', { warn: true }); return; }
      rrSyncPill('Signing in\u2026', { sticky: true });
      var hint = '';
      try { hint = (window.state && state.user && state.user.email) || ''; } catch (e) {}
      var prev = tokenClient.callback;
      tokenClient.callback = function (resp) {
        tokenClient.callback = prev;
        if (resp && resp.access_token) {
          window.accessToken = resp.access_token;
          rrSyncLog('signin', 'interactive ok — draining');
          rrOutboxRetry({ force: true }).then(function () {
            try { if (typeof window._rrOfflineAppendDrain === 'function') window._rrOfflineAppendDrain(); } catch (e) {}
            try { if (window._pinStageDrainNow) window._pinStageDrainNow(); } catch (e) {}
            try { if (typeof window._pinFlushPendingNow === 'function') window._pinFlushPendingNow(); } catch (e) {}
          });
        } else {
          rrSyncLog('signin', 'interactive failed: ' + ((resp && resp.error) || '?'));
          rrSyncPill('Sign-in didn\u2019t finish \u2014 tap to try again', { warn: true, sticky: true, onclick: window._rrFinishSignIn });
        }
      };
      tokenClient.requestAccessToken({ prompt: '', login_hint: hint });
    } catch (e) { rrSyncLog('signin', 'threw: ' + e.message); }
  };

  // After any retry/drain: entries stuck on an expired session get the
  // actionable pill instead of silence.
  function _pillAfter(still, sent, phase) {
    try {
      var needAuth = (still || []).some(function (e) {
        return /SESSION_EXPIRED|sign in|Token required|Not signed in|Cannot refresh/i.test(String((e && e.why) || ''));
      });
      if (needAuth) {
        var n = still.length;
        rrSyncPill(n + (n === 1 ? ' save is' : ' saves are') + ' waiting \u2014 tap to finish signing in', { warn: true, sticky: true, onclick: window._rrFinishSignIn });
        return;
      }
      if (sent && !(still && still.length) && rrOutboxCount() === 0) {
        rrSyncPill('All saved \u2014 ' + sent + ' of ' + sent + ' \u2713');
      } else if (still && still.length) {
        rrSyncPill(still.length + ' still waiting \u2014 will retry', { warn: true, holdMs: 5000 });
      }
    } catch (e) {}
  }
  var MAX = 200;                 // a cap, so a bad night cannot fill storage
  var _sessionId = null;         // set once per load; identifies "this session"
  var _rowsMovedAt = 0;          // when a delete last shifted row numbers
  var _retrying = false;
  var _timer = null;

  function _now() { return Date.now(); }

  function _load() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; }
    catch (e) { return []; }
  }
  function _save(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); } catch (e) {}
  }

  function _session() {
    if (!_sessionId) {
      // Not Date.now() alone — two loads in the same millisecond would look
      // like one session and a stale entry could be auto-replayed.
      _sessionId = String(_now()) + '.' + Math.random().toString(36).slice(2, 8);
    }
    return _sessionId;
  }

  // ── recording ────────────────────────────────────────────────────
  // kind: 'update' | 'append' | 'delete'
  // Review R2 (2026-11-05): a range's SHAPE — the tab and the columns, the row
  // numbers taken out ("'My Collection'!C5" → "'My Collection'!C#"). Two writes
  // for the same record with the same shape are writes to the same cells.
  function _rangeShape(r) {
    var s = String(r || ''), i = s.lastIndexOf('!');
    return i < 0 ? s : s.slice(0, i + 1) + s.slice(i + 1).replace(/([A-Za-z]+)\d+/g, '$1#');
  }
  function rrOutboxRecord(kind, args, err) {
    try {
      var why = String((err && err.message) || err || '');
      // A blocked write is not a failed one. The trial gate said no on
      // purpose; queueing it would save something the app refused to save.
      if (why === 'readonly') return null;
      // Audit finding 14 (2026-11-04): the app's own set-up write (sheetsSetupUpdate —
      // a title, a header row, the Dashboard tab) is not the person's change: it is
      // written again on the next start, so it is never queued or shown as theirs.
      // (Sent again from here it would also lose its set-up handling: the formulas
      // would land as text.)
      if (args && args.setup) { try { console.warn('[outbox] the app\u2019s own set-up write did not land (' + (args.range || '') + ') — it is written again on the next start; not queued'); } catch (eS) {} return null; }
      var list = _load();
      var entry = {
        id: String(_now()) + '.' + Math.random().toString(36).slice(2, 6),
        kind: kind,
        args: args,
        why: why,
        at: _now(),
        session: _session(),
        // Recorded at queue time, so a later delete can invalidate it.
        movedAt: _rowsMovedAt,
        tries: 0
      };
      // ── v0.9.1409 — THE NEWEST WRITE TO A CELL IS THE ONLY TRUE ONE ──────
      // A range is a position (see the header). Two 'update' entries with the
      // SAME sheetId and the SAME range are two writes to the SAME cells, and
      // the later one is what the user means — the earlier one is a value they
      // have already changed their mind about. MEASURED as Brad's Tier-1 bug:
      // wifi drops at a show, the price save is queued; a minute later he fixes
      // the price and that save lands; then the queued OLD price replays on top
      // and silently puts the wrong number back, under a "saved" message. Row
      // identity would not catch this — the row is the same item — so the fix
      // is here, at the value: an 'update' supersedes any queued 'update' to the
      // same target. 'append' and 'delete' are never coalesced (an append has
      // no fixed target; a delete is never replayed at all).
      if (kind === 'update' && args && args.sheetId && args.range) {
        // Review R2 (2026-11-05): …and the same cells of the same RECORD (expect.invId),
        // even when the two writes named different rows for it.
        var _inv = (args.expect && args.expect.invId) ? String(args.expect.invId) : '';
        var _shape = _rangeShape(args.range);
        list = list.filter(function (e) {
          if (!(e.kind === 'update' && e.args && e.args.sheetId === args.sheetId)) return true;
          if (e.args.range === args.range) return false;
          var x = e.args.expect;
          return !(_inv && x && String(x.invId || '') === _inv && (!args.expect.tab || !x.tab || x.tab === args.expect.tab) && _rangeShape(e.args.range) === _shape);
        });
      }
      list.push(entry);
      _save(list);
      _paint();
      rrSyncLog('record', kind + ' ' + ((args && args.range) || '') + ' why=' + why);
      return entry.id;
    } catch (e) { return null; }
  }

  // Called when a row is deleted: every queued range write is now suspect,
  // because the row it names may no longer be the row it meant.
  function rrOutboxRowsMoved() {
    _rowsMovedAt = _now();
  }

  function rrOutboxList() { return _load(); }
  function rrOutboxCount() { return _load().length; }
  function rrOutboxClear() { rrSyncLog('CLEAR', 'user forgot ' + rrOutboxCount() + ' entries'); _save([]); _paint(); }

  // ── may this entry be replayed without asking? ───────────────────
  // Three conditions, all required. Exported so the tests can state them.
  //
  // v0.9.1274 (finding R14): the first condition used to read
  // `if (entry.kind === 'delete') return false;` — a list of what is banned,
  // which means anything NOT on the list is allowed by default. Adding the
  // 'clear' kind for the For Sale sheet would have opted itself straight into
  // automatic replay on that rule, and _replay would then have thrown
  // 'not replayable' from inside the retry loop. A new destructive kind
  // should have to ASK to be replayable, not have to remember to opt out.
  //
  // So it is an allowlist now: exactly the two kinds _replay knows how to
  // perform. The two lists cannot drift apart without the gate saying so —
  // §224 asserts they are the same set.
  var _AUTO_RETRYABLE = ['update', 'append'];
  function rrOutboxCanAutoRetry(entry) {
    if (!entry) return false;
    if (_AUTO_RETRYABLE.indexOf(entry.kind) === -1) return false;  // delete, clear: never
    if (entry.session !== _session()) return false;         // not across a reload
    // rows shifted since: only an entry that says who it is for may still go — _replay finds it again
    // Review R3: only an entry that carries an Inventory ID can be found again; one
    // that names only an item number (a Want row, an older copy) is held as before.
    if (entry.movedAt !== _rowsMovedAt && !(entry.kind === 'update' && entry.args && entry.args.expect && entry.args.expect.invId)) return false;
    return true;
  }

  // ── retrying ─────────────────────────────────────────────────────
  async function _replay(entry) {
    var a = entry.args || {};
    // FIND BY ID (2026-11-04): a queued row write that says who it is for is
    // checked again NOW and sent to the row that record is on now. Gone / on two
    // rows → it is never sent (DROP — the caller tells the person once).
    if (entry.kind === 'update' && a.expect && typeof rrWhereIsRow === 'function' && typeof _rrRangeAtRow === 'function') {
      var x = a.expect;
      var w = await rrWhereIsRow(a.sheetId, x.tab, x.row, x.num, x.invId);
      if (!w.ok && (w.why === 'gone' || w.why === 'twice')) { var dropErr = new Error('DROP'); dropErr.rrDrop = w.why; throw dropErr; }
      if (!w.ok) throw new Error(w.why === 'busy' ? 'busy' : 'ROW_MOVED');
      if (w.offline) throw new Error('offline');
      var r2 = _rrRangeAtRow(a.range, x.row, w.row);
      if (!r2) throw new Error('ROW_MOVED');
      return sheetsUpdate(a.sheetId, r2, a.values, { expect: { tab: x.tab, row: w.row, num: x.num, invId: x.invId } });
    }
    if (entry.kind === 'update') return sheetsUpdate(a.sheetId, a.range, a.values);
    if (entry.kind === 'append') return sheetsAppend(a.sheetId, a.range, a.values);
    throw new Error('not replayable');
  }

  // opts.force lets the USER retry what this code will not retry on its own —
  // they can see what it is and they are choosing. Deletes stay excluded even
  // then; there is no safe way to re-run one blind.
  async function rrOutboxRetry(opts) {
    opts = opts || {};
    if (_retrying) return { ok: false, why: 'busy' };
    _retrying = true;
    var sent = 0, kept = 0, skipped = 0;
    try {
      var list = _load();
      var still = [];
      var _toSend = 0;
      for (var _c = 0; _c < list.length; _c++) {
        if (opts.force ? (_AUTO_RETRYABLE.indexOf(list[_c].kind) !== -1) : rrOutboxCanAutoRetry(list[_c])) _toSend++;
      }
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        // v0.9.1274 (R14): allowlist here too. `force` is the user choosing,
        // but they can only choose from what _replay can actually perform.
        var allowed = opts.force ? (_AUTO_RETRYABLE.indexOf(e.kind) !== -1) : rrOutboxCanAutoRetry(e);
        if (!allowed) { still.push(e); skipped++; continue; }
        try {
          if (_toSend > 0) rrSyncPill('Back online \u2014 sending ' + (sent + kept + 1) + ' of ' + _toSend + '\u2026', { sticky: true });
          await _replay(e);
          sent++;
        } catch (err) {
          if (err && err.rrDrop) {
            // FIND BY ID: the record this write was for is no longer on the sheet
            // (removed on another device) — never send it; say so once.
            rrSyncLog('drop', ((e.args && e.args.range) || '') + ' why=' + err.rrDrop);
            try {
              var _dw = (typeof RR_FIND_BY_ID !== 'undefined' && RR_FIND_BY_ID.outboxDropped) || '';
              if (_dw && typeof showToast === 'function') showToast(String(_dw).replace('{num}', String((e.args && e.args.expect && e.args.expect.num) || 'an item')), 6000, true);
            } catch (eT) {}
            continue;
          }
          e.tries = (e.tries || 0) + 1;
          e.why = String((err && err.message) || err || '');
          still.push(e); kept++;
        }
      }
      _save(still);
      _paint();
      rrSyncLog('retry', 'sent=' + sent + ' kept=' + kept + ' skipped=' + skipped + (opts.force ? ' (forced)' : ''));
      if (sent || kept) _pillAfter(still.filter(function (e2) { return _AUTO_RETRYABLE.indexOf(e2.kind) !== -1; }), sent, 'retry');
      if (sent && typeof showToast === 'function') {
        showToast(sent + (sent === 1 ? ' change that had not saved is saved now'
                                     : ' changes that had not saved are saved now'), 4000);
      }
      return { ok: true, sent: sent, kept: kept, skipped: skipped };
    } finally { _retrying = false; }
  }

  // ── v0.9.1599: the APPEND drain — new rows go up on their own ────────
  //
  // The conscience rule stands untouched for updates and deletes: a RANGE
  // is a position, and positions move. But an APPEND has no position — the
  // sheet's :append endpoint finds the end server-side — so a new row
  // recorded offline cannot land on the wrong item, ever. What it CAN do,
  // on a train-show network that dies after the request reached Google, is
  // land TWICE. That is what existsFn is for: the app passes a checker that
  // answers "is this row already in the freshly loaded sheet data?" (by
  // inventoryId for collection rows). A duplicate is dropped, everything
  // else replays, failures stay queued for the next drain. Called by the
  // app AFTER data load — never blind, never before the sheet was read.
  async function rrOutboxDrainAppends(existsFn) {
    if (_retrying) return { ok: false, why: 'busy' };
    _retrying = true;
    var sent = 0, dropped = 0, kept = 0;
    try {
      var list = _load();
      var still = [];
      var _apTotal = 0;
      for (var _a = 0; _a < list.length; _a++) { if (list[_a].kind === 'append') _apTotal++; }
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        if (e.kind !== 'append') { still.push(e); continue; }
        var dup = false;
        try { dup = !!(existsFn && existsFn(e)); } catch (eEx) {}
        if (dup) { dropped++; continue; }        // already in the sheet — done
        try {
          if (_apTotal > 0) rrSyncPill('Back online \u2014 sending item ' + (sent + kept + dropped + 1) + ' of ' + _apTotal + '\u2026', { sticky: true });
          await _replay(e);
          sent++;
        } catch (err) {
          e.tries = (e.tries || 0) + 1;
          e.why = String((err && err.message) || err || '');
          still.push(e); kept++;
        }
      }
      _save(still);
      _paint();
      rrSyncLog('drainAppends', 'sent=' + sent + ' dropped=' + dropped + ' kept=' + kept);
      if (sent || kept) _pillAfter(still.filter(function (e2) { return e2.kind === 'append'; }), sent, 'drain');
      if (sent && typeof showToast === 'function') {
        showToast(sent + (sent === 1 ? ' item added offline has' : ' items added offline have') + ' reached your sheet', 4000);
      }
      return { ok: true, sent: sent, dropped: dropped, kept: kept };
    } finally { _retrying = false; }
  }
  window.rrOutboxDrainAppends = rrOutboxDrainAppends;

  // ── telling the user ─────────────────────────────────────────────
  // Quiet when there is nothing to say. A badge, not a modal: the writes that
  // failed are usually recoverable and interrupting an add to say so would be
  // its own kind of rude.
  //
  // v0.9.1591 (Session 87, S86 finding 2): the badge alone was too quiet for
  // the one case that matters most — a PHONE, which reloads the app readily,
  // stranding an offline save behind the conscience rule (correct, kept).
  // A stranded write is one this code will NOT auto-replay: recorded in a
  // previous session, or with rows moved since. Those used to sit behind a
  // small pill a user could read as decoration; on boot they now get a
  // BANNER that names the count and opens the review panel. Same-session
  // failures stay quiet — they retry on their own and the badge covers them.
  function _stranded() {
    try {
      return _load().filter(function (e) { return !rrOutboxCanAutoRetry(e); }).length;
    } catch (e) { return 0; }
  }
  var _bannerDismissed = false;
  function _paintBanner() {
    try {
      var n = _stranded();
      var el = document.getElementById('rr-outbox-boot');
      if (!n || _bannerDismissed) { if (el) el.remove(); return; }
      if (!el) {
        el = document.createElement('div');
        el.id = 'rr-outbox-boot';
        document.body.appendChild(el);
      }
      // sit just under the offline banner when both are up
      try { el.style.top = document.getElementById('offline-banner') ? '2.4rem' : ''; } catch (e2) {}
      el.innerHTML =
        '<span class="rr-obb-t">\u26a0 ' + (n === 1 ? 'A change you made has not reached your Google Sheet.'
                                                    : n + ' changes you made have not reached your Google Sheet.') + '</span>'
        + '<button type="button" class="rr-obb-btn" onclick="rrOutboxShow()">Review &amp; send</button>'
        + '<button type="button" class="rr-obb-x" onclick="rrOutboxBootDismiss()" aria-label="Dismiss">\u2715</button>';
    } catch (e) {}
  }
  window.rrOutboxBootDismiss = function () {
    _bannerDismissed = true;            // this load only — it returns next boot
    var el = document.getElementById('rr-outbox-boot');
    if (el) el.remove();
  };

  function _paint() {
    try {
      _paintBanner();
      var n = rrOutboxCount();
      var el = document.getElementById('rr-outbox-badge');
      if (!n) { if (el) el.remove(); return; }
      if (!el) {
        el = document.createElement('button');
        el.id = 'rr-outbox-badge';
        el.onclick = function () { rrOutboxShow(); };
        document.body.appendChild(el);
      }
      el.textContent = n === 1 ? '1 change has not saved' : n + ' changes have not saved';
    } catch (e) {}
  }

  function rrOutboxShow() {
    var list = _load();
    if (!list.length) return;
    var old = document.getElementById('rr-outbox-panel');
    if (old) old.remove();
    var esc = function (s) {
      return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    };
    var rows = list.slice(-25).reverse().map(function (e) {
      var what = e.kind === 'delete' ? 'Remove a row'
               : e.kind === 'append' ? 'Add a row'
               : e.kind === 'clear' ? 'Empty the for-sale list'
               : 'Update';
      var where = (e.args && e.args.range) || (e.args && e.args.sheetName) || '';
      var when = '';
      try { when = new Date(e.at).toLocaleString(); } catch (e2) {}
      return '<div class="rr-ob-row"><div class="rr-ob-what">' + esc(what) + ' — ' + esc(where) + '</div>'
           + '<div class="rr-ob-why">' + esc(when) + (e.why ? ' · ' + esc(e.why) : '') + '</div></div>';
    }).join('');
    var anyDelete = list.some(function (e) { return e.kind === 'delete'; });
    var ov = document.createElement('div');
    ov.id = 'rr-outbox-panel';
    ov.innerHTML =
      '<div class="rr-ob-box">'
      + '<div class="rr-ob-h">Changes that have not reached your sheet</div>'
      + '<div class="rr-ob-p">These did not save when they were made — usually a lost connection. '
      +   'Your collection on this device still shows them; your Google Sheet does not yet.</div>'
      + '<div class="rr-ob-list">' + rows + '</div>'
      + (anyDelete
          ? '<div class="rr-ob-note">Removals are listed but never re-run automatically. '
            + 'A sheet row number is a position, and positions move — re-running a removal later '
            + 'could take out a different item. Please remove those again by hand.</div>'
          : '')
      + '<div class="rr-ob-b">'
      +   '<button type="button" id="rr-ob-clear" class="rr-ob-btn">Forget these</button>'
      +   '<button type="button" id="rr-ob-close" class="rr-ob-btn">Close</button>'
      +   '<button type="button" id="rr-ob-retry" class="rr-ob-btn rr-ob-ok">Try again now</button>'
      + '</div></div>';
    document.body.appendChild(ov);
    document.getElementById('rr-ob-close').onclick = function () { ov.remove(); };
    document.getElementById('rr-ob-retry').onclick = function () {
      rrOutboxRetry({ force: true }).then(function (r) {
        ov.remove();
        if (r && r.kept && typeof showToast === 'function') {
          showToast(r.kept + ' still could not save — they are kept for later', 4000, true);
        }
      });
    };
    document.getElementById('rr-ob-clear').onclick = function () {
      appConfirm('Forget the changes that have not saved? They will not be tried again, and '
        + 'your sheet will not have them.', { title: 'Forget these changes', ok: 'Forget them', cancel: 'Keep them' })
        .then(function (yes) { if (yes) { rrOutboxClear(); ov.remove(); } });
    };
    rrDismissGuard(ov);   // v0.9.1790: a backdrop click does nothing (Brad: "never close if you pick outside")
  }

  // ── when to try again on our own ─────────────────────────────────
  // The connection coming back is the only signal worth acting on; a timer
  // alone would hammer a sheet that is refusing for a reason.
  function rrOutboxStart() {
    _session();
    _paint();
    try {
      window.addEventListener('online', function () {
        rrOutboxRetry().then(function (r) {
          // v0.9.1591: what auto-retry may not touch must not stay silent.
          // skipped = stranded writes (previous session / rows moved) — the
          // user has to choose; say so the moment the connection returns.
          if (r && r.skipped && typeof showToast === 'function') {
            showToast('Back online \u2014 ' + r.skipped + (r.skipped === 1 ? ' earlier change' : ' earlier changes')
              + ' still need' + (r.skipped === 1 ? 's' : '') + ' your OK to send. Tap \u201cReview & send\u201d.', 5500, true);
          }
          _paintBanner();
          // v0.9.1599: stranded APPENDS drain through the app's checker once
          // fresh data exists — the app wires this after its next load.
          try { if (typeof window._rrOfflineAppendDrain === 'function') window._rrOfflineAppendDrain(); } catch (eAD) {}
        });
      });
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) rrOutboxRetry();
      });
    } catch (e) {}
    if (!_timer) {
      _timer = setInterval(function () {
        if (rrOutboxCount()) rrOutboxRetry();
      }, 60000);
    }
  }

  // ── What to SAY when a write fails (v0.9.1247) ──────────────────────
  //
  // 33 places showed the user a raw JavaScript error: "Error: Unexpected
  // token < in JSON at position 0", "Failed to fetch", "Sheets API error 401".
  // Nine of them are the main save handlers, so it appeared on the one action
  // every user performs, and it told them nothing they could act on.
  //
  // Now that a failed write is KEPT (see above), the message can say the one
  // thing that actually matters — whether the change is safe — instead of
  // quoting the machine. `what` is the thing being saved, in the user's
  // words: "your item", "the sale", "this photo".
  //
  // The technical text is not thrown away, it is moved: console.warn keeps it
  // for a debugging session, where it belongs.
  // v0.9.1710 (press audit B1–B3): ONE rule for "this failed because the user
  // is signed out", so no message blames the connection for a sign-in problem.
  // The backup threw "Sign in to back up your collection." and was told
  // "Please try again"; the inbox and the photo-folder link said "check your
  // connection". All three now ask this.
  function rrIsSignInError(err) {
    var raw = String((err && err.message) || err || '');
    return raw === 'SESSION_EXPIRED' || /Not signed in|Token required|sign in again|Cannot refresh|Sign in to\b|not signed in/i.test(raw);
  }
  function rrSaveError(err, what, opts) {
    opts = opts || {};
    var raw = String((err && err.message) || err || '');
    try { console.warn('[save] ' + (what || 'write') + ' failed:', raw); } catch (e) {}
    var thing = what || 'your change';
    var kept = opts.kept !== false && rrOutboxCount() > 0;
    var tail = kept ? ' It is kept on this device and will go up on its own.' : '';
    // FIND BY ID (2026-11-04): a refusal that already knows its own words
    // (a sale stopped before anything was written) says exactly those.
    if (err && err.rrWords) return String(err.rrWords);

    if (raw === 'readonly') {
      // v0.9.1900: one wording, by account state (RR_READONLY_TEXT via vault.js).
      return (typeof rrReadOnlyWords === 'function' && rrReadOnlyWords()) || 'Your account is view-only right now.';
    }
    // v0.9.1267 (R3): a whole-row write was refused because that row no longer
    // holds the record we meant — the spreadsheet was changed somewhere else.
    // "Please try again" is the wrong advice here: trying again reads the same
    // stale row number and is refused for the same reason. A refresh is the
    // only thing that helps, so this case gets its own words. It is also NOT
    // kept in the outbox — a queued write to a row number that has moved is
    // exactly the write we just refused.
    if (raw === 'ROW_MOVED') {
      return (typeof RR_ROW_MOVED_MSG === 'string' && RR_ROW_MOVED_MSG)
        ? RR_ROW_MOVED_MSG
        : 'That row moved in your spreadsheet — nothing was saved. Refresh and try again.';
    }
    // v0.9.1979 (Brad, "issue 6"): SESSION_EXPIRED means the renewal did not
    // arrive in time (rrWaitForPass) — he was never signed out. Say what is true.
    if (raw === 'SESSION_EXPIRED') {
      return kept
        ? 'Google is renewing your sign-in, so ' + thing + ' has not reached your sheet yet.' + tail
        : 'Google is renewing your sign-in — try again in a moment. If a Reconnect bar shows, tap it first.';
    }
    // Every other sign-in error ("Not signed in", "Sign in to back up …") really
    // is no account on this device.
    if (rrIsSignInError(raw)) {
      return 'You have been signed out. Sign in again and ' + thing + ' will save.';
    }
    if (raw === 'offline' || /Failed to fetch|NetworkError|network|ERR_INTERNET/i.test(raw)) {
      return 'No connection, so ' + thing + ' did not reach your sheet.' +
             (kept ? ' It is kept and will go up when you are back on.' : '');
    }
    if (/\b429\b|rate limit|quota/i.test(raw)) {
      return 'Google is asking us to slow down, so ' + thing + ' did not save yet.' + tail;
    }
    if (/\b40[34]\b|permission|PERMISSION_DENIED/i.test(raw)) {
      return 'Your sheet would not accept that change — check it is still shared with this account.' + tail;
    }
    // 2026-11-02 (Joseph's report): Google Drive ANSWERED and refused (400, 413,
    // 5xx …) — say that, in RR_DRIVE_REFUSED's words (config.js).
    var _dr = /Drive request failed \((\d{3})\)|upload failed \(HTTP (\d{3})\)/i.exec(raw);
    if (_dr) {
      var _code = _dr[1] || _dr[2];
      var DR = (typeof RR_DRIVE_REFUSED !== 'undefined' && RR_DRIVE_REFUSED) || null;
      if (DR) {
        var _why = _code === '413' ? DR.tooBig : (/^5/.test(_code) ? DR.busy : DR.other.replace('{code}', _code));
        return DR.words.replace('{thing}', thing).replace('{why}', _why) + tail;
      }
    }
    return 'Could not save ' + thing + '.' + (tail || ' Please try again.');
  }
  window.rrSaveError = rrSaveError;
  window.rrIsSignInError = rrIsSignInError;

  // ── v0.9.2048 (known-problems sweep, C17) — what a save could not do ──
  // A save that goes through but loses a piece on the way (a photo that did
  // not upload, the instruction sheet saved alongside an item) used to write
  // that to the console only — the person was told "saved" and never knew.
  //   rrPhotoMissed(err, where, n) — from every photo upload's catch. n = how
  //     many photos that failure cost (1 for one upload; the photos not yet
  //     sent when a whole folder could not be made). Misses in one save are
  //     added up and told once, in RR_PHOTO_MISSED's words (config.js).
  //   rrSaveMissed(err, what) — a side piece of a save that did not save,
  //     told in rrSaveError's words.
  // Either shows at once. And because showToast REPLACES whatever toast is up,
  // the save's own "✓ saved" a moment later would wipe it — so the next
  // ordinary toast within 15 seconds carries the words on its end
  // (rrSaveCarryTake, asked by showToast): "✓ 3376 saved! But 1 photo did not
  // upload. …". Each note is carried once.
  var _rrPhotoMissN = 0, _rrPhotoMissT = null, _rrCarry = [];
  function _rrAfter() { return (typeof RR_PHOTO_MISSED !== 'undefined' && RR_PHOTO_MISSED && RR_PHOTO_MISSED.after) || ' But '; }
  function _rrPhotoMissWords(c) {
    var W = (typeof RR_PHOTO_MISSED !== 'undefined' && RR_PHOTO_MISSED) || { one: '1 photo did not upload.', many: '{n} photos did not upload.' };
    return c === 1 ? W.one : W.many.replace('{n}', String(c));
  }
  function _rrCarryPush(text) { _rrCarry.push({ text: String(text), at: Date.now() }); }
  var _rrPhotoMissWhy = '';   // trashfolder (2026-11-29): a refusal that knows its own reason (err.rrWords)
  function _rrPhotoMissFlush() {
    if (_rrPhotoMissT) { clearTimeout(_rrPhotoMissT); _rrPhotoMissT = null; }
    if (!_rrPhotoMissN) { _rrPhotoMissWhy = ''; return ''; }
    var w = _rrPhotoMissWords(_rrPhotoMissN); _rrPhotoMissN = 0;
    if (_rrPhotoMissWhy) { w += ' ' + _rrPhotoMissWhy; _rrPhotoMissWhy = ''; }
    return w;
  }
  // 2026-11-02 (Joseph's report — the real reason only ever reached the browser's
  // console): ONE line in the Report a problem diary for every photo that did
  // not upload — where, and Drive's own answer. Never the picture, never a name.
  function rrPhotoFailed(err, where) {
    try {
      var raw = String((err && err.message) || err || '').replace(/\s+/g, ' ').slice(0, 120);
      if (typeof rrSyncLog === 'function') rrSyncLog('photo', (where || 'photo') + ' — ' + (raw || 'no reason given'));
    } catch (e) {}
  }
  window.rrPhotoFailed = rrPhotoFailed;
  function rrPhotoMissed(err, where, n) {
    try { console.warn('[photo upload] ' + (where || 'photo') + ' did not upload:', err); } catch (e) {}
    rrPhotoFailed(err, where);
    n = (n == null) ? 1 : Math.max(0, parseInt(n, 10) || 0);
    if (!n) return;
    // trashfolder (2026-11-29, review S2): "1 photo did not upload." alone hid WHY
    // when the folder set-up refused (Rail Roster folder in the Drive trash) — a
    // refusal that carries its own words says them after the count.
    if (err && err.rrWords) _rrPhotoMissWhy = String(err.rrWords);
    _rrPhotoMissN += n;
    if (_rrPhotoMissT) clearTimeout(_rrPhotoMissT);
    _rrPhotoMissT = setTimeout(function () {
      _rrPhotoMissT = null;
      var w = _rrPhotoMissFlush(); if (!w) return;
      _rrCarryPush(w);
      if (typeof showToast === 'function') showToast(w, 7000, true);
    }, 900);
  }
  function rrSaveMissed(err, what) {
    var w = rrSaveError(err, what);
    _rrCarryPush(w);
    if (typeof showToast === 'function') showToast(w, 7000, true);
  }
  // Asked by showToast for an ordinary (not error) message: the words to add
  // to its end, or ''.
  function rrSaveCarryTake() {
    var now = Date.now(), parts = [];
    var pending = _rrPhotoMissFlush(); if (pending) parts.push(pending);
    _rrCarry.forEach(function (c) { if (now - c.at < 15000) parts.push(c.text); });
    _rrCarry = [];
    if (!parts.length) return '';
    return parts.map(function (t) { return _rrAfter() + t.charAt(0).toLowerCase() + t.slice(1); }).join('');
  }
  // v0.9.2072: a plain notice that must survive the save's own "✓ saved" toast
  // (the inbox photos that stayed in the inbox) — shown now and carried onto
  // the end of the next ordinary message, exactly like rrSaveMissed.
  function rrSaveNotice(text) {
    if (!text) return;
    _rrCarryPush(text);
    if (typeof showToast === 'function') showToast(String(text), 7000, true);
  }
  window.rrPhotoMissed = rrPhotoMissed;
  window.rrSaveMissed = rrSaveMissed;
  window.rrSaveNotice = rrSaveNotice;
  window.rrSaveCarryTake = rrSaveCarryTake;

  // ── v0.9.1409 — a write that SUCCEEDED makes a queued write to the same
  // cells stale. sheetsUpdate calls this the moment a PUT lands, so a later
  // correction that goes straight through still clears an earlier queued
  // attempt at the same range before it can replay over the new value. Same
  // reasoning as the coalesce on record, from the other side: whichever write
  // is newest wins, whether the newer one was queued or sent live.
  // Review 2026-11-05 (R2): a range is a POSITION. A queued write made when this
  // device remembered row 12, and a newer save of the SAME cells of the SAME
  // record that found it at row 11, have different ranges — so the newer save
  // did not cancel the older one, and the older value could be replayed over
  // it. A write that says who it is for (expect.invId) now also cancels any
  // queued write for that record and those cells, whatever row it named.
  function rrOutboxSupersede(sheetId, range, expect) {
    try {
      if (!sheetId || !range) return;
      var list = _load();
      var inv = (expect && expect.invId) ? String(expect.invId) : '';
      var shape = _rangeShape(range);
      var kept = list.filter(function (e) {
        if (!(e.kind === 'update' && e.args && e.args.sheetId === sheetId)) return true;
        if (e.args.range === range) return false;
        var x = e.args.expect;
        if (inv && x && String(x.invId || '') === inv && (!expect.tab || !x.tab || x.tab === expect.tab) && _rangeShape(e.args.range) === shape) return false;
        return true;
      });
      if (kept.length !== list.length) { _save(kept); _paint(); }
    } catch (e) {}
  }

  // 2026-11-08 (setfix, review 2 finding 1): take back a queued APPEND that has
  // not been sent — a set walk's Cancel of a piece saved while offline (its row
  // is still only on this device). match(row, entry) names the row. Refused
  // (-1) while a drain or retry is sending: that row may already be on its way,
  // and the caller keeps the piece and says so. Returns how many were taken back.
  function rrOutboxWithdrawAppend(sheetId, match) {
    try {
      if (_retrying) return -1;
      if (typeof match !== 'function') return 0;
      var list = _load(), kept = [], n = 0;
      list.forEach(function (e) {
        var row = e && e.kind === 'append' && e.args && e.args.values && e.args.values[0];
        if (row && (!sheetId || String(e.args.sheetId || '') === String(sheetId)) && match(row, e)) n++;
        else kept.push(e);
      });
      if (n) { _save(kept); _paint(); rrSyncLog('withdraw', n + ' queued append(s) taken back'); }
      return n;
    } catch (e) { return 0; }
  }

  window.rrOutboxRecord = rrOutboxRecord;
  window.rrOutboxWithdrawAppend = rrOutboxWithdrawAppend;
  window.rrOutboxSupersede = rrOutboxSupersede;
  window.rrOutboxRowsMoved = rrOutboxRowsMoved;
  window.rrOutboxList = rrOutboxList;
  window.rrOutboxCount = rrOutboxCount;
  window.rrOutboxClear = rrOutboxClear;
  window.rrOutboxCanAutoRetry = rrOutboxCanAutoRetry;
  window.rrOutboxRetry = rrOutboxRetry;
  window.rrOutboxShow = rrOutboxShow;
  window.rrOutboxStart = rrOutboxStart;
})();
