// ═══════════════════════════════════════════════════════════════════════════
//  kw-book.js — KW NUMBERS FROM THE BOOK (2026-12-18, kwbook)
//
//  PLAN_2026-12-18_KW_APP_BUILD.md Part 2. [stated] Brad 2026-12-18: KW numbers
//  are for people who own Everyone Loves Box Cars (Gerry Worner and Karen
//  Klaassen asked for that). A member proves it by typing the 6464 number on a
//  page the Vault picks (relay v5.14: kw_status / kw_ask / kw_answer — the pages
//  and answers never reach the app). 3 wrong → KW numbers locked for the account
//  (not the app); right → never asked again, on any device.
//
//  With KW numbers on, a 6464's variation list is THE COMBINED LIST ([stated]
//  2026-12-18 ~15:50–16:02 CT): the book's cars in the book's words (tab
//  "Lionel PW - KW Book", Master Version 3.65), with COTT's row and picture where
//  COTT has the car, then COTT's cars the book does not have, in COTT's words and
//  with no KW number. A car COTT also has is saved with COTT's variation number
//  (KW shown beside it); a car only in the book is saved with its KW number as
//  the variation (16:31 / 16:32 CT).
//
//  How members find it: a dashboard card, and once — the first 6464 they open or
//  find while adding — "Do you use the KW numbering system?" Yes / No / What is it?
//  No is never asked again ("You can always turn this on in Preferences").
//
//  Words, keys and the tab name: config.js RR_KW_SHOW + RR_KW_BOOK (one place).
//  The ONE switch reader stays config.js rrKwShown(); this file only answers the
//  hooks it calls (rrKwBookKwFor, rrKwCombined, rrKwBookView) and draws the boxes.
//  Tests: tests/kw_book_tests.js.
// ═══════════════════════════════════════════════════════════════════════════

var _kwBook = { lines: null, byNum: {}, byCott: {}, searchByNum: {}, loading: null };
var _kwOfferShown = false;      // the pop-up: at most once per app open (and never after No)
var _kwAsking = false;          // one book question box at a time
var _kwAnswering = false;       // one answer in flight at a time

function _kwEsc(v) {
  if (typeof rrEsc === 'function') return rrEsc(v);
  return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}
function _kwW(k, vars) {
  var s = String((RR_KW_BOOK.words || {})[k] || '');
  Object.keys(vars || {}).forEach(function (n) { s = s.split('{' + n + '}').join(String(vars[n])); });
  return s;
}
function _kwEmail() {
  try { return String((window.state && state.user && state.user.email) || '').trim().toLowerCase(); } catch (e) { return ''; }
}
// The Vault said this account is locked out of KW numbers: noted on this device for
// the account, so the pop-up and the card stop asking (support unlocks it).
function _kwLocked() {
  try { var r = JSON.parse(localStorage.getItem(RR_KW_SHOW.lockKey) || 'null'); return !!(r && r.email === _kwEmail()); } catch (e) { return false; }
}
function _kwNoteLock(on) {
  try { if (on && _kwEmail()) localStorage.setItem(RR_KW_SHOW.lockKey, JSON.stringify({ email: _kwEmail(), at: Date.now() })); else if (!on && _kwLocked()) localStorage.removeItem(RR_KW_SHOW.lockKey); } catch (e) {}   // only THIS account's note
}
function _kwFeature() { return typeof rrFeatureOn === 'function' && rrFeatureOn(RR_KW_SHOW.feature); }
function _kwPref(key, def) { return (typeof _prefGet === 'function') ? _prefGet(key, def) : localStorage.getItem(key); }
function _kwSetPref(key, val) { if (typeof _prefSet === 'function') _prefSet(key, val); else localStorage.setItem(key, val); }

// ── THE TAB ─────────────────────────────────────────────────────────────────
// Columns are found by their header words, never by position.
function _kwParse(values) {
  var out = { lines: [], byNum: {}, byCott: {} };
  if (!Array.isArray(values) || values.length < 2) return out;
  var h = values[0].map(function (x) { return String(x == null ? '' : x).trim().toLowerCase(); });
  var col = function (name) { return h.indexOf(name); };
  var C = { num: col('item number'), kw: col('kw #'), det: col('variation details'), cott: col('cott row id'),
            page: col('book page'), road: col('road name'), desc: col('description'), id: col('row id'), vol3: col('new in vol 3') };
  if (C.num < 0 || C.kw < 0 || C.det < 0) return out;
  var cell = function (r, i) { return i < 0 ? '' : String(r[i] == null ? '' : r[i]).trim(); };
  for (var i = 1; i < values.length; i++) {
    var r = values[i] || [];
    var num = cell(r, C.num), kw = cell(r, C.kw);
    if (!num || !kw || typeof rrKwLabel !== 'function' || !rrKwLabel(num, kw)) continue;
    var l = { itemNum: num, kw: kw, details: cell(r, C.det), cottRowId: cell(r, C.cott), page: cell(r, C.page),
              roadName: cell(r, C.road), description: cell(r, C.desc), rowId: cell(r, C.id), newInVol3: cell(r, C.vol3) };
    out.lines.push(l);
    var k = num.toUpperCase();
    (out.byNum[k] = out.byNum[k] || []).push(l);
    // ONE line per COTT row: the first in the book's order. Two book lines tied to
    // the same COTT car (6464-150 KW70/KW73, 6464-425 KW13/KW14 on 2026-12-18) —
    // the second is offered and saved like a car only in the book.
    if (l.cottRowId && !out.byCott[l.cottRowId]) out.byCott[l.cottRowId] = l;
  }
  // the KW numbers of each number's cars that are saved WITH their KW number, so a
  // typed "6464-425 kw2" finds the number in the Add search (rrKwSearchWords)
  out.searchByNum = {};
  Object.keys(out.byNum).forEach(function (k) {
    out.searchByNum[k] = out.byNum[k].filter(function (l) { return !(l.cottRowId && out.byCott[l.cottRowId] === l); })
      .map(function (l) { return rrKwLabel(l.itemNum, l.kw).toLowerCase(); }).join(' ');
  });
  return out;
}
function _kwUse(values) {
  var p = _kwParse(values);
  _kwBook.lines = p.lines; _kwBook.byNum = p.byNum; _kwBook.byCott = p.byCott; _kwBook.searchByNum = p.searchByNum;
  return p.lines;
}
// The master version this device last saw: a new Master Version row means the
// tab may have changed, so the saved copy is read again.
function _kwMasterSeen() {
  try { return String(localStorage.getItem(typeof _MV_SEEN_KEY !== 'undefined' ? _MV_SEEN_KEY : 'lv_master_ver_seen') || ''); } catch (e) { return ''; }
}
// Loads the tab — only for a member whose KW numbers are on (nobody else downloads it).
function rrKwBookLoad(force) {
  if (!(typeof rrKwShown === 'function' && rrKwShown())) return Promise.resolve(null);
  if (_kwBook.lines && !force) return Promise.resolve(_kwBook.lines);
  if (_kwBook.loading) return _kwBook.loading;
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(RR_KW_BOOK.cacheKey) || 'null'); } catch (e) { saved = null; }
  var fresh = saved && Array.isArray(saved.values) && saved.mv === _kwMasterSeen()
    && (Date.now() - Number(saved.at || 0)) < RR_KW_BOOK.cacheDays * 864e5;
  if (fresh && !force) { _kwUse(saved.values); _kwRepaint(); return Promise.resolve(_kwBook.lines); }
  _kwBook.loading = (async function () {
    try {
      if (!(window.state && state.masterSheetId) || typeof sheetsGet !== 'function') throw new Error('no master');
      var res = await sheetsGet(state.masterSheetId, "'" + RR_KW_BOOK.tab + "'!A1:V");
      var values = (res && res.values) || [];
      if (values.length < 2) throw new Error('empty tab');
      _kwUse(values);
      try { localStorage.setItem(RR_KW_BOOK.cacheKey, JSON.stringify({ mv: _kwMasterSeen(), at: Date.now(), values: values })); } catch (eQ) {}
    } catch (e) {
      console.warn('[kwbook] the KW book tab could not be read — keeping the saved copy', e && e.message);
      if (saved && Array.isArray(saved.values)) _kwUse(saved.values);
    }
    _kwBook.loading = null;
    _kwRepaint();
    return _kwBook.lines;
  })();
  return _kwBook.loading;
}

// ── THE HOOKS config.js / wizard.js / app-data.js call ──────────────────────
// The KW number the book gives this catalog row: its own line (a combined-list
// row), '' for a row the book does not tie (or a copy shown on another
// variation), or null while the book is not loaded (then the row's own column).
function rrKwBookKwFor(row) {
  if (!row) return null;
  if (row._kwBook) return row._kwBook.kw;
  if (row._kwNoBook) return '';
  if (!_kwBook.lines) return null;
  if (!_kwPwRow(row)) return '';
  var l = row.rowId ? _kwBook.byCott[row.rowId] : null;
  return l ? l.kw : '';
}
function _kwOn() { return typeof rrKwShown === 'function' && rrKwShown() && !!_kwBook.lines; }
// The book is the POSTWAR Lionel book: only rows of the Postwar items tab take part
// (another maker's or another era's 6464 is left alone).
function _kwPwTab() { return (typeof ERA_TABS !== 'undefined' && ERA_TABS.pw && ERA_TABS.pw.items) || 'Lionel PW - Items'; }
function _kwPwRow(r) { return !!r && (!r._tab || r._tab === _kwPwTab()); }
// A book line saved with COTT's variation: the ONE line its COTT row carries.
// Every other line (no COTT row, or a second line on the same COTT car) is saved
// with its KW number as the variation.
function _kwPrimary(l) { return !!(l && l.cottRowId && _kwBook.byCott[l.cottRowId] === l); }
// The fields a car only in the book never borrows from the row it is drawn on.
var _KW_NOT_OURS = ['refLink', 'cottCode', 'origCottDesc', 'rowId', 'yearProd', 'notes', 'marketValue', 'msrp', 'bodyColor', 'stampedMarkings', 'source', 'image', 'imageUrl', 'photo'];
function _kwBlankNotOurs(r) { _KW_NOT_OURS.forEach(function (k) { if (k in r) r[k] = ''; }); return r; }
// Extra search words for a 6464 row: its number's cars saved with their KW number.
function rrKwBookSearchExtra(row) {
  if (!row || !_kwOn() || !_kwPwRow(row)) return '';
  return _kwBook.searchByNum[String(row.itemNum || '').trim().toUpperCase()] || '';
}
function _kwSameLabel(a, b) { return String(a || '').replace(/\s+/g, '').toUpperCase() === String(b || '').replace(/\s+/g, '').toUpperCase(); }
// A COTT row the book ties to, even when the screen's filters left it out.
function _kwCottRow(id) {
  if (!id) return null;
  return (typeof rrMasterByRowId === 'function') ? rrMasterByRowId(id) : null;   // the catalog's own Row ID index
}
// A car only in the book, drawn like a catalog row of its number: the number's
// own catalog fields, the book's words, the KW number as its variation, and no
// COTT link, code, year or Row ID of any other car.
function _kwBookRow(tmpl, l) {
  var r = _kwBlankNotOurs(Object.assign({}, tmpl));
  delete r._cottVarDesc;
  r.variation = rrKwLabel(tmpl.itemNum, l.kw);
  Object.assign(r, { varDesc: l.details, kwNum: l.kw });   // written here, read only through rrKwTag / rrKwOf (config.js)
  if (l.roadName) r.roadName = l.roadName;
  r._kwBook = l;
  r._kwBookOnly = true;
  delete r._kwNoBook;
  return r;
}
// THE COMBINED LIST for one number. KW off, no book loaded, or not a book
// number → the rows exactly as given.
function rrKwCombined(num, rows, held) {
  rows = rows || [];
  if (!_kwOn()) return rows;
  var lines = _kwBook.byNum[String(num || '').trim().toUpperCase()];
  if (!lines || !lines.length) return rows;
  var tmpl = rows[0] || held || null;
  if (!tmpl && typeof rrCatalogCandidates === 'function') {
    tmpl = rrCatalogCandidates(num).filter(function (m) { return m && String(m.itemNum) === String(num) && _kwPwRow(m); })[0] || null;
  }
  if (!tmpl || !_kwPwRow(tmpl)) return rows;
  var used = {}, out = [];
  lines.forEach(function (l) {
    var cott = null;
    if (_kwPrimary(l)) {
      for (var j = 0; j < rows.length; j++) if (rows[j] && rows[j].rowId === l.cottRowId) { cott = rows[j]; break; }
      if (!cott) cott = _kwCottRow(l.cottRowId);
    }
    if (cott) {
      if (used[cott.rowId]) return;
      used[cott.rowId] = 1;
      out.push(Object.assign({}, cott, { varDesc: l.details, _cottVarDesc: cott.varDesc || '', _kwBook: l }));
    } else {
      out.push(_kwBookRow(tmpl, l));
    }
  });
  rows.forEach(function (r) { if (r && !(r.rowId && used[r.rowId])) out.push(Object.assign({}, r, { _kwNoBook: true })); });
  return out;
}
// An owned copy's row as it is SHOWN with KW numbers on (app-data.js rrCopyRowView):
// a car only in the book (saved with its KW number) gets the book's line; a car
// COTT also has gets the book's words. null = nothing to change.
function rrKwBookView(row, pd) {
  if (!row || !pd || !_kwOn()) return null;
  var num = String(pd.itemNum || '').trim();
  if (!/^6464/.test(num) || !_kwPwRow(row)) return null;
  var lines = _kwBook.byNum[num.toUpperCase()] || [];
  var v = String(pd.variation == null ? '' : pd.variation).trim();
  if (v) {
    for (var i = 0; i < lines.length; i++) {
      // only a car the book does NOT tie to COTT is saved with its KW number
      if (!_kwPrimary(lines[i]) && _kwSameLabel(rrKwLabel(num, lines[i].kw), v)) {
        // drawn on the row it was saved against, but never with that car's COTT link or picture
        var r = _kwBlankNotOurs(Object.assign({}, row, { variation: v, varDesc: lines[i].details, kwNum: lines[i].kw, _kwBook: lines[i] }));
        delete r._kwNoBook;
        return r;
      }
    }
  }
  if (!row._kwNoBook && row.rowId && _kwBook.byCott[row.rowId]) {
    // _kwOver: the row this view was laid over (the catalog-entry chooser still marks it "current")
    return Object.assign({}, row, { varDesc: _kwBook.byCott[row.rowId].details, _cottVarDesc: row.varDesc || '', _kwBook: _kwBook.byCott[row.rowId], _kwOver: row });
  }
  return null;
}

// ── THE BOXES ───────────────────────────────────────────────────────────────
function _kwBox(id, label) {
  var old = document.getElementById(id);
  if (old) { if (typeof old._rrClose === 'function') old._rrClose(); else old.remove(); }
  var ov = document.createElement('div');
  ov.id = id;
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-label', label);
  ov.style.cssText = 'position:fixed;inset:0;background:var(--scrim);z-index:100080;display:flex;align-items:center;justify-content:center;padding:1rem';
  var card = document.createElement('div');
  card.style.cssText = 'max-width:460px;width:100%;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:1.1rem 1.2rem;color:var(--text)';
  ov.appendChild(card);
  var done = false;
  var close = function () { if (done) return; done = true; ov.remove(); if (id === 'rr-kw-ask') _kwAsking = false; };
  ov._rrClose = close;
  if (typeof window.rrDismissGuard === 'function') window.rrDismissGuard(ov, close);
  document.body.appendChild(ov);
  return { ov: ov, card: card, close: close,
    set: function (html) { card.innerHTML = '<div style="display:flex;justify-content:flex-end;margin:-0.3rem -0.3rem 0 0"><button type="button" data-kw="x" aria-label="Close" style="background:none;border:none;color:var(--text-dim);font-size:1.3rem;cursor:pointer;line-height:1">×</button></div>' + html;
      var x = card.querySelector('[data-kw="x"]'); if (x) x.onclick = close; } };
}
var _KW_BTN = 'padding:0.55rem 1rem;border-radius:8px;font-family:var(--font-body);font-size:0.9rem;cursor:pointer;border:1.5px solid var(--border);background:var(--surface2);color:var(--text)';
var _KW_BTN_MAIN = 'padding:0.55rem 1rem;border-radius:8px;font-family:var(--font-body);font-size:0.9rem;cursor:pointer;border:1.5px solid var(--accent);background:var(--accent);color:var(--on-accent);font-weight:600';
function _kwHead(t) { return '<div style="font-size:1.05rem;font-weight:700;margin:0 0 0.5rem">' + _kwEsc(t) + '</div>'; }
function _kwPara(t) { return '<div style="font-size:0.9rem;line-height:1.5;color:var(--text-mid);margin:0 0 0.8rem">' + _kwEsc(t) + '</div>'; }

// ── "Do you use the KW numbering system?" — once ────────────────────────────
function rrKwOffer(itemNum, row) {
  try {
    if (_kwOfferShown || _kwAsking) return;
    if (!/^6464(-|$)/.test(String(itemNum || '').trim())) return;
    if (row && !_kwPwRow(row)) return;                                        // another maker's 6464
    if (_kwLocked()) return;
    if (!_kwFeature()) return;
    if (typeof rrKwPassed === 'function' && rrKwPassed()) return;          // answered already (on, or turned off by them)
    if (_kwPref(RR_KW_SHOW.askNoKey, '') === 'true') return;               // said No — never again
    _kwOfferShown = true;
    // Not while the member is still typing (the Add box finds 6464-1 on the way to 6464-100):
    // wait for a pause, and only ask if the box they are typing in still holds that number.
    setTimeout(function () {
      var a = document.activeElement;
      if (a && a.tagName === 'INPUT' && String(a.value || '').trim() && String(a.value).trim().toUpperCase() !== String(itemNum).trim().toUpperCase()) { _kwOfferShown = false; return; }
      _kwOfferOpen();
    }, 1500);
  } catch (e) {}
}
function _kwOfferOpen(what) {
  var b = _kwBox('rr-kw-offer', _kwW('offerTitle'));
  var buy = '<a href="' + _kwEsc(RR_KW_BOOK.bookLink) + '" target="_blank" rel="noopener" style="color:var(--t-link)">' + _kwEsc(_kwW('buy')) + '</a>';
  b.set(_kwHead(_kwW('offerTitle'))
    + (what ? _kwPara(_kwW('whatBody')) + '<div style="font-size:0.9rem;margin:0 0 0.9rem">' + buy + '</div>' : _kwPara(_kwW('offerBody')))
    + '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;justify-content:flex-end">'
    + '<button type="button" data-kw="no" style="' + _KW_BTN + '">' + _kwEsc(_kwW('no')) + '</button>'
    + (what ? '' : '<button type="button" data-kw="what" style="' + _KW_BTN + '">' + _kwEsc(_kwW('what')) + '</button>')
    + '<button type="button" data-kw="yes" style="' + _KW_BTN_MAIN + '">' + _kwEsc(_kwW('yes')) + '</button>'
    + '</div>');
  b.card.querySelector('[data-kw="no"]').onclick = function () {
    _kwSetPref(RR_KW_SHOW.askNoKey, 'true');
    b.close();
    _kwPaintCard();
    if (typeof showToast === 'function') showToast(_kwW('noNote'), 5000);
  };
  var w = b.card.querySelector('[data-kw="what"]');
  if (w) w.onclick = function () { b.close(); _kwOfferOpen(true); };
  b.card.querySelector('[data-kw="yes"]').onclick = function () { b.close(); rrKwAskBook(); };
}

// ── THE BOOK QUESTION ───────────────────────────────────────────────────────
function _kwOk(r) { return !!(r && r.status === 200); }
async function rrKwAskBook() {
  if (_kwAsking) return;
  _kwAsking = true;
  var b = _kwBox('rr-kw-ask', _kwW('qTitle'));
  var say = function (msg) {
    b.set(_kwHead(_kwW('qTitle')) + _kwPara(msg)
      + '<div style="display:flex;justify-content:flex-end"><button type="button" data-kw="ok" style="' + _KW_BTN_MAIN + '">OK</button></div>');
    b.card.querySelector('[data-kw="ok"]').onclick = b.close;
  };
  b.set(_kwHead(_kwW('qTitle')) + _kwPara('…'));
  var st = (typeof vaultPost === 'function') ? await vaultPost({ action: 'kw_status' }) : null;
  if (!_kwOk(st)) { say(_kwW('notNow')); return; }
  if (st.state === 'passed') { _kwPassedNow(); say(_kwW('right')); return; }
  if (st.state === 'locked') { _kwNoteLock(true); _kwPaintCard(); say(_kwW('locked')); return; }
  _kwNoteLock(false);
  var a = await vaultPost({ action: 'kw_ask' });
  if (!_kwOk(a)) { say(_kwW('notNow')); return; }
  if (a.state === 'passed') { _kwPassedNow(); say(_kwW('right')); return; }
  if (a.state === 'locked') { _kwNoteLock(true); _kwPaintCard(); say(_kwW('locked')); return; }
  if (!a.page) { say(_kwW('notNow')); return; }
  var ask = function (page, left, note) {
    b.set(_kwHead(_kwW('qTitle'))
      + (note ? '<div style="font-size:0.88rem;line-height:1.45;color:var(--accent2);margin:0 0 0.6rem">' + _kwEsc(note) + '</div>' : '')
      + _kwPara(_kwW('qBody', { page: page }))
      + '<div style="display:flex;align-items:center;gap:0.35rem;margin:0 0 0.4rem">'
      +   '<span style="font-family:var(--font-mono);font-size:1.05rem">' + _kwEsc(_kwW('qPrefix')) + '</span>'
      +   '<input type="text" inputmode="numeric" autocomplete="off" data-kw="answer" aria-label="' + _kwEsc(_kwW('qTitle')) + '" style="width:6.5rem;font-family:var(--font-mono);font-size:1.05rem;padding:0.45rem 0.55rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text)">'
      + '</div>'
      + '<div style="font-size:0.78rem;color:var(--text-dim);margin:0 0 0.9rem">' + _kwEsc(left === 1 ? _kwW('oneTryLeft') : _kwW('triesLeft', { n: left })) + '</div>'
      + '<div style="display:flex;justify-content:flex-end"><button type="button" data-kw="check" style="' + _KW_BTN_MAIN + '">' + _kwEsc(_kwW('qButton')) + '</button></div>');
    var inp = b.card.querySelector('[data-kw="answer"]'), btn = b.card.querySelector('[data-kw="check"]');
    var go = async function () {
      if (_kwAnswering) return;
      var typed = String(inp.value || '').trim();
      if (!typed) { inp.focus(); return; }
      _kwAnswering = true; btn.disabled = true;
      var r = null;
      try { r = await vaultPost({ action: 'kw_answer', answer: typed }); } finally { _kwAnswering = false; }
      if (r && r.status === 400 && r.page) { btn.disabled = false; inp.value = ''; inp.focus(); return; }   // not a number: not counted
      if (!_kwOk(r)) { say(_kwW('notNow')); return; }
      if (r.state === 'passed') { _kwPassedNow(); say(_kwW('right')); return; }
      if (r.state === 'locked') { _kwNoteLock(true); _kwPaintCard(); say(_kwW('locked')); return; }
      ask(r.page, r.triesLeft, _kwW('wrong'));
    };
    btn.onclick = go;
    inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    setTimeout(function () { try { inp.focus(); } catch (e) {} }, 50);
  };
  ask(a.page, a.triesLeft, '');
}
// The Vault said this account passed: note it on this device, turn the switch on,
// read the book.
function _kwPassedNow() {
  var em = _kwEmail();
  if (!em) return;
  try { localStorage.setItem(RR_KW_SHOW.passKey, JSON.stringify({ email: em, at: Date.now() })); } catch (e) {}
  _kwSetPref(RR_KW_SHOW.pref, 'true');
  try { var cb = document.getElementById('ptog-kwshow'); if (cb) cb.checked = true; } catch (e) {}
  rrKwBookLoad(true);
  _kwPaintCard();
}
// Preferences → "Show KW numbers" was flipped (prefs.js _onPrefChange).
function rrKwSwitchChanged(on) {
  if (on && !(typeof rrKwPassed === 'function' && rrKwPassed())) {
    _kwSetPref(RR_KW_SHOW.pref, 'false');
    try { var cb = document.getElementById('ptog-kwshow'); if (cb) cb.checked = false; } catch (e) {}
    rrKwAskBook();
    return;
  }
  if (on) rrKwBookLoad();
  _kwRepaint();
}

// ── THE DASHBOARD CARD ──────────────────────────────────────────────────────
function _kwCardWanted() {
  if (!_kwFeature()) return false;
  if (typeof rrKwPassed === 'function' && rrKwPassed()) return false;
  if (_kwPref(RR_KW_SHOW.cardKey, '') === 'true') return false;
  if (_kwPref(RR_KW_SHOW.askNoKey, '') === 'true') return false;
  if (_kwLocked()) return false;
  return true;
}
function _kwPaintCard() {
  try {
    var page = document.getElementById('page-dashboard'), grid = document.getElementById('stats-grid');
    var el = document.getElementById('rr-kw-card');
    if (!_kwCardWanted()) { if (el) el.remove(); return; }
    if (!page || !grid) return;
    if (!el) {
      el = document.createElement('div');
      el.id = 'rr-kw-card';
      el.style.cssText = 'display:flex;align-items:flex-start;gap:0.75rem;margin:0.6rem 0 0.9rem;padding:0.8rem 1rem;border:1.5px solid var(--accent2);border-radius:10px;background:var(--surface2)';
      grid.parentNode.insertBefore(el, grid);
    }
    el.innerHTML = '<div style="flex:1;min-width:0">'
      + '<div style="font-weight:700;font-size:0.95rem;margin-bottom:0.2rem">' + _kwEsc(_kwW('cardTitle')) + '</div>'
      + '<div style="font-size:0.85rem;line-height:1.45;color:var(--text-mid);margin-bottom:0.55rem">' + _kwEsc(_kwW('cardBody')) + '</div>'
      + '<button type="button" data-kw="go" style="' + _KW_BTN_MAIN + ';font-size:0.82rem;padding:0.45rem 0.8rem">' + _kwEsc(_kwW('cardButton')) + '</button>'
      + '</div>'
      + '<button type="button" data-kw="close" aria-label="Close" style="background:none;border:none;color:var(--text-dim);font-size:1.2rem;cursor:pointer;line-height:1">×</button>';
    el.querySelector('[data-kw="go"]').onclick = rrKwGoToSwitch;
    el.querySelector('[data-kw="close"]').onclick = function () { _kwSetPref(RR_KW_SHOW.cardKey, 'true'); el.remove(); };
  } catch (e) { console.warn('[kwbook] card', e); }
}
// Opens Preferences at the "Show KW numbers" row (its section opened).
function rrKwGoToSwitch() {
  try {
    if (typeof showPage === 'function') showPage('prefs');
    if (typeof buildPrefsPage === 'function') buildPrefsPage();
    var row = document.getElementById('pref-row-kwshow');
    if (!row) return;
    var body = row.closest('.pref-section-body');
    if (body && body.style.display === 'none' && typeof _togglePrefSection === 'function') _togglePrefSection(body.previousElementSibling);
    row.scrollIntoView({ block: 'center' });
    row.style.outline = '2px solid var(--accent2)';
    setTimeout(function () { row.style.outline = ''; }, 2500);
  } catch (e) {}
}
function _kwRepaint() { _kwPaintCard(); }

// ── AT START ────────────────────────────────────────────────────────────────
// Once the account and its features are known: a member whose switch is on (it
// follows the account) but whose pass this device has not seen yet is asked
// about in the Vault — passed on another device → on here too; not passed → the
// switch goes off. Then the book is read for a member whose KW numbers are on.
var _kwBootTries = 0;
async function _kwBoot() {
  if (!_kwEmail() || !(window._subState || (typeof rrFeatureList === 'function' && rrFeatureList().length))) {
    if (++_kwBootTries < 150) setTimeout(_kwBoot, 2000);
    return;
  }
  try {
    // the account's settings first (a new device learns the switch from them)
    if (typeof rrAfterPrefsSync === 'function') await rrAfterPrefsSync(10000);
    if (!_kwFeature()) { _kwPaintCard(); return; }
    if (_kwPref(RR_KW_SHOW.pref, RR_KW_SHOW.def) === 'true' && !rrKwPassed() && typeof vaultPost === 'function') {
      var st = await vaultPost({ action: 'kw_status' });
      if (_kwOk(st) && st.state === 'locked') _kwNoteLock(true);
      if (_kwOk(st) && st.state === 'passed') _kwPassedNow();
      else if (_kwOk(st)) { _kwSetPref(RR_KW_SHOW.pref, 'false'); try { var cb = document.getElementById('ptog-kwshow'); if (cb) cb.checked = false; } catch (e) {} }
    }
    if (rrKwShown()) rrKwBookLoad();
    _kwPaintCard();
  } catch (e) { console.warn('[kwbook] start', e); }
}

if (typeof window !== 'undefined') {
  window.rrKwBookLoad = rrKwBookLoad; window.rrKwBookKwFor = rrKwBookKwFor; window.rrKwCombined = rrKwCombined;
  window.rrKwBookView = rrKwBookView; window.rrKwOffer = rrKwOffer; window.rrKwAskBook = rrKwAskBook; window.rrKwBookSearchExtra = rrKwBookSearchExtra;
  window.rrKwSwitchChanged = rrKwSwitchChanged; window.rrKwGoToSwitch = rrKwGoToSwitch;
  window._kwParse = _kwParse; window._kwUse = _kwUse; window._kwBookState = _kwBook;
  window._kwPaintCard = _kwPaintCard;
  setTimeout(_kwBoot, 3000);
}
