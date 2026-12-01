// ════════════════════════════════════════════════════════════════
// swap-once.js — swap Item # and a custom column, ONCE, for ONE member.
// 2026-11-30 (swaponce) · PLAN_2026-11-30_TONY_SWAP_ONCE.md · [stated] Brad
// 12:17 CT "let this work for only him one time" → 12:18 CT "yes" → 12:37 CT
// "yes" build.
//
// One member imported his own six-digit inventory number (000123) into Item #
// and the maker's numbers into a custom column he named MFR #. This puts them
// the right way round: the maker number becomes the Item #, his inventory
// number moves into that column, and the column is renamed Inv #.
//
//   WHO     only the accounts whose fingerprint is in RR_SWAP_ONCE.who (the
//           SHA-256 of the lower-case sign-in address — never the address).
//   ONCE    THE LOG in his sheet (the "Swap log" tab) decides: none → offer;
//           'writing' → Finish / Put it back; 'done' → Put it back for a while;
//           'put back' → nothing more. The account setting is only a hint.
//   SAFE    nothing is written until he has seen every item and said yes. The
//           order: claim the log (a token, read back — a second screen stops);
//           copy My Collection to "Before swap"; fresh-read every row involved
//           and find each by its OWNER (inventory id; for the other lists the
//           owner and the value) — never by position alone; write the log
//           (every cell: before → after, stored exactly, RAW); keep each
//           item's pictures by pinning its photo folder; then the cells, whole
//           items per request, every value as TEXT exactly as it was. Finish and
//           Put it back read the same log and re-find the same way, and write
//           a cell only if it still holds what they expect — never twice, never
//           over a later change.
//   WHAT FOLLOWS a number is the app's ONE rule, rrNumberMovePlan (app-data.js):
//           a set's -BOX / -IS / -MBOX pieces, a partner's Matched To, the For
//           Sale listing, the Upgrade entry, the instruction sheets, the parts.
//   CATALOG a match made BY HIS INVENTORY NUMBER was a wrong match: it is taken
//           off (era Manual, his own words kept). A match to the maker number
//           was right and stays.
//
// SELF-CONTAINED & REMOVABLE (the bulk-tag.js rule): when he has confirmed it
// worked, delete this file, its script line, its sw.js line, the RR_SWAP_ONCE
// block in the config file and the one call in browse.js rrListTop. Leave the
// two rrFeatureTab lines in the config file: his sheet keeps the two tabs.
// ════════════════════════════════════════════════════════════════

/* eslint-disable no-var */

var _swState = { busy: false, email: '', fit: false, log: undefined, logFor: '', reading: null, readFailAt: 0 };
// The two tabs it makes in his sheet, registered where their names are born (the
// config file registers them too, for good — they outlive this file).
var _SW_BACKUP_TAB = (typeof rrFeatureTab === 'function' ? rrFeatureTab : String)('Before swap');
var _SW_LOG_TAB = (typeof rrFeatureTab === 'function' ? rrFeatureTab : String)('Swap log');

function _swC() { return (typeof RR_SWAP_ONCE !== 'undefined') ? RR_SWAP_ONCE : null; }
function _swWord(k, map) {
  var C = _swC(), s = String((C && C.words && C.words[k]) || '');
  Object.keys(map || {}).forEach(function (m) { s = s.split('{' + m + '}').join(String(map[m])); });
  return s;
}
function _swEsc(v) { return (typeof rrEsc === 'function') ? rrEsc(String(v == null ? '' : v)) : String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
function _swBare(v) { return String(v == null ? '' : v).trim().replace(/^'/, ''); }
function _swZero(v) { var s = _swBare(v).toUpperCase(); return (typeof rrNumZeroKey === 'function') ? String(rrNumZeroKey(s)).toUpperCase() : s.replace(/^0+(?=.)/, ''); }
// one number however it is written: leading zeros, 2343P = 2343-P (the catalog writes
// no dash, the app does — rrNumberMovePlan's own spelling), 18319 = 6-18319 (rrNumSame)
function _swSameNum(a, b) {
  var f = function (v) { return _swZero(_swBare(v).toUpperCase().replace(/[-\s]?([PDTC])$/, '-$1')); };
  if (!_swBare(a) || !_swBare(b)) return false;
  return f(a) === f(b) || (typeof rrNumSame === 'function' && rrNumSame(_swBare(a), _swBare(b)));
}
function _swLetter(n) {   // 1-based column number → A, B … AA
  var s = '';
  while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
function _swNum(letter) {   // A → 1
  var n = 0; String(letter || '').toUpperCase().split('').forEach(function (c) { n = n * 26 + (c.charCodeAt(0) - 64); });
  return n;
}
function _swPcol(field) {
  var i = (typeof PERSONAL_FIELD_INDEX !== 'undefined') ? PERSONAL_FIELD_INDEX[field] : undefined;
  return (i === undefined) ? '' : _swLetter(i + 1);
}
function _swTab() { return (typeof PERSONAL_TAB !== 'undefined') ? PERSONAL_TAB : 'My Collection'; }

// ── Who: the fingerprint of the account signed in ───────────────
async function _swFingerprint(email) {
  var data = new TextEncoder().encode(String(email || '').trim().toLowerCase());
  var buf = await crypto.subtle.digest('SHA-256', data);
  return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
}
async function rrSwapOnceFits() {
  var C = _swC();
  if (!C || typeof state === 'undefined' || !state || !state.user || !state.user.email || !state.personalSheetId) return false;
  var email = String(state.user.email).trim().toLowerCase();
  if (_swState.email !== email) {
    _swState.email = email; _swState.fit = false; _swState.log = undefined;
    try { _swState.fit = (C.who || []).indexOf(await _swFingerprint(email)) >= 0; } catch (e) { _swState.fit = false; }
  }
  return _swState.fit;
}

// ── The custom column it swaps with ─────────────────────────────
function _swNamedCustoms() {
  var keys = (typeof rrCustomSlotKeys === 'function') ? rrCustomSlotKeys() : [];
  return keys.map(function (k) {
    var name = '';
    try { name = String((typeof rrPrefRead === 'function' ? rrPrefRead('lv_label_' + k) : '') || '').trim(); } catch (e) {}
    return { key: k, name: name };
  }).filter(function (c) { return !!c.name; });
}
function _swFindColumn() {
  var C = _swC(), named = _swNamedCustoms();
  var hits = named.filter(function (c) { return C.match.test(c.name); });
  return { pick: hits.length === 1 ? hits[0] : null, named: named };
}
function _swColName(key) { return String((typeof rrPrefRead === 'function' ? rrPrefRead('lv_label_' + key) : '') || key); }

// ── THE plan: every cell that changes, and why ──────────────────
// Pure: reads state, writes nothing. Each change: { tab, row, idCol, id, col,
// before, after, item } — idCol/id = the cell that says whose row it is; item =
// the swapped item it belongs to (whole items are written together).
function rrSwapOncePlan(colKey, st) {
  st = st || state;
  var pd = (st && st.personalData) || {};
  var T = _swTab(), out = { items: [], blank: [], same: [], na: [], linked: [], left: [], changes: [], follow: 0, noId: [], clash: [] };
  var cNum = _swPcol('itemNum'), cCol = _swPcol(colKey), cInv = _swPcol('inventoryId'), cMatch = _swPcol('matchedTo');
  if (!cNum || !cCol || !cInv) return out;
  var pieceRe = (typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.pieceRe) || /-(BOX|MBOX|IS)$/i;
  var naRe = /^(n\/?a|none|unknown|tbd|\?+|-+)$/i;
  var byKey = {}, list = [];
  var add = function (c) {
    var k = c.tab + '|' + c.row + '|' + c.col;
    var s = byKey[k];
    if (!s) { s = byKey[k] = { c: c, items: [], afters: {} }; list.push(s); }
    if (s.items.indexOf(c.item) < 0) s.items.push(c.item);
    s.afters[c.after] = true;
  };
  // what a wrong catalog match filled in (type and road are kept). The variation goes too —
  // ONLY when it is that wrong row's own variation, exactly as the app's own "keep it as my
  // own item" rule does (rrApplyOwnPieces): one he typed himself is kept ([stated] Brad 2026-11-30 "yes").
  var linkFields = ['masterKey', 'masterRowId', 'masterDescription', 'variationDescription', 'stockPhotoLink'];
  var keys = Object.keys(pd);
  keys.forEach(function (k) {
    var p = pd[k];
    if (!p || !p.owned || !p.row || p.row === 99999) return;
    var old = _swBare(p.itemNum);
    if (pieceRe.test(old)) return;                       // a set's piece follows its item, below
    var mfr = _swBare(p[colKey]);
    var inv = _swBare(p.inventoryId);
    var label = { key: k, inv: inv, old: old, mfr: mfr, desc: String(p.description || p.yourDescription || p.customName || '').trim() };
    if (!mfr) { out.blank.push(label); return; }         // nothing to swap in: left exactly as it is
    if (mfr.toUpperCase() === old.toUpperCase()) { out.same.push(label); return; }   // already right: left as it is
    if (!inv) { out.noId.push(label); return; }          // cannot be found safely by its owner: left alone
    out.items.push(label);
    if (naRe.test(mfr)) out.na.push(label);
    label.oldShared = keys.filter(function (k2) { var q = pd[k2]; return k2 !== k && q && q.owned && _swBare(q.itemNum).toUpperCase() === old.toUpperCase(); }).length;
    var me = { tab: T, row: p.row, idCol: cInv, id: inv, item: k };
    add(Object.assign({}, me, { col: cNum, before: old, after: mfr }));
    add(Object.assign({}, me, { col: cCol, before: mfr, after: old }));
    // a catalog match made BY HIS INVENTORY NUMBER is wrong — off; a match to the maker number stays
    // (a link held only by its Row ID: the number of the catalog row it points at)
    var mk = _swBare(p.masterKey), mkNum = mk ? (mk.split('|')[1] || '') : '', rowVar = mk ? _swBare(mk.split('|').slice(2).join('|')) : '';   // era|number|variation — rrMasterByKey's own reading
    //  — a Row ID whose row is not loaded (the catalog still loading, or gone) is never
    //  judged: the link stays as it is (never cleared against a half-built catalog)
    var unknownRow = false;
    if (!mk && _swBare(p.masterRowId) && typeof rrMasterByRowId === 'function') { var mr = rrMasterByRowId(_swBare(p.masterRowId)); mkNum = mr ? _swBare(mr.itemNum) : ''; rowVar = mr ? _swBare(mr.variation) : ''; unknownRow = !mr; }
    var linkedWrong = (mk || _swBare(p.masterRowId)) && !unknownRow && !_swSameNum(mkNum, mfr);
    if (linkedWrong) {
      out.linked.push(label);
      linkFields.forEach(function (f) {
        var c = _swPcol(f); if (!c) return;
        var b = _swBare(p[f]);
        if (b) add(Object.assign({}, me, { col: c, before: b, after: '' }));
      });
      var ce = _swPcol('era'); if (ce && _swBare(p.era) !== 'Manual') add(Object.assign({}, me, { col: ce, before: _swBare(p.era), after: 'Manual' }));
      var cv = _swPcol('variation'), myVar = _swBare(p.variation);
      if (cv && myVar && rowVar && myVar === rowVar) add(Object.assign({}, me, { col: cv, before: myVar, after: '' }));
    }
    // what follows the number: THE rule (app-data.js), from the same snapshot for every item
    var plan = (typeof rrNumberMovePlan === 'function') ? rrNumberMovePlan(p, { itemNum: mfr }, st) : null;
    if (!plan || !plan.change) return;
    (plan.pieces || []).forEach(function (pc) {
      var q = pd[pc.key]; if (!q || !q.row || !_swBare(q.inventoryId)) return;
      var qi = { tab: T, row: q.row, idCol: cInv, id: _swBare(q.inventoryId), item: k };
      add(Object.assign({}, qi, { col: cNum, before: _swBare(pc.from), after: pc.to }));
      // a piece carrying the wrong row's variation loses it with its item (the app's number move does the same)
      var cvq = _swPcol('variation'), qv = _swBare(q.variation);
      if (linkedWrong && cvq && qv && rowVar && qv === rowVar) add(Object.assign({}, qi, { col: cvq, before: qv, after: '' }));
      if (cMatch && _swBare(q.matchedTo).toUpperCase() === old.toUpperCase()) add(Object.assign({}, qi, { col: cMatch, before: _swBare(q.matchedTo), after: mfr }));
      out.follow++;
    });
    (plan.partners || []).forEach(function (pk) {
      var q = pd[pk]; if (!q || !q.row || !_swBare(q.inventoryId) || !cMatch) return;
      add({ tab: T, row: q.row, idCol: cInv, id: _swBare(q.inventoryId), item: k, col: cMatch, before: _swBare(q.matchedTo), after: mfr });
      out.follow++;
    });
    if (plan.forSale && st.forSaleData && st.forSaleData[plan.forSale] && st.forSaleData[plan.forSale].row) {
      add({ tab: 'For Sale', row: st.forSaleData[plan.forSale].row, idCol: 'I', id: inv, item: k, col: 'A', before: old, after: mfr });
      out.follow++;
    }
    if (plan.upgrade && st.upgradeData && st.upgradeData[plan.upgrade] && st.upgradeData[plan.upgrade].row) {
      add({ tab: 'Want-Upgrade List', row: st.upgradeData[plan.upgrade].row, idCol: 'G', id: inv, item: k, col: 'A', before: old, after: mfr });
      out.follow++;
    }
    var gid = _swBare(p.groupId);
    (plan.sheets || []).forEach(function (sh) {
      var s = st.isData && st.isData[sh.key]; if (!s || !s.row || !gid) return;
      if (_swBare(sh.newSheetNum) !== _swBare(sh.sheetNum)) add({ tab: 'Instruction Sheets', row: s.row, idCol: 'H', id: gid, item: k, col: 'A', before: _swBare(sh.sheetNum), after: sh.newSheetNum });
      add({ tab: 'Instruction Sheets', row: s.row, idCol: 'H', id: gid, item: k, col: 'B', before: old, after: mfr });
      out.follow++;
    });
    (plan.parts || []).forEach(function (pk) {
      var pt = st.partsData && st.partsData[pk]; if (!pt || !pt.row) return;
      add({ tab: 'Parts Needed', row: pt.row, idCol: 'E', id: inv, item: k, col: 'D', before: old, after: mfr });
      out.follow++;
    });
  });
  // a cell wanted by two items, or wanted two ways: EVERY item involved is left out whole
  var clash = {};
  list.forEach(function (s) { if (s.items.length > 1 || Object.keys(s.afters).length > 1) s.items.forEach(function (it) { clash[it] = true; }); });
  list.forEach(function (s) { if (!clash[s.items[0]]) out.changes.push(Object.assign({}, s.c, { after: Object.keys(s.afters)[0] })); });
  if (Object.keys(clash).length) {
    out.clash = out.items.filter(function (it) { return clash[it.key]; });
    out.items = out.items.filter(function (it) { return !clash[it.key]; });
  }
  // the pieces nothing moves (a shared number, no group): shown, never silently left
  var moved = {};
  out.changes.forEach(function (c) { if (c.tab === T && c.col === cNum) moved[c.id] = true; });
  keys.forEach(function (k) {
    var p = pd[k];
    if (!p || !p.owned || !pieceRe.test(_swBare(p.itemNum)) || moved[_swBare(p.inventoryId)]) return;
    var stem = _swBare(p.itemNum).replace(pieceRe, '');
    if (out.items.some(function (it) { return it.old.toUpperCase() === stem.toUpperCase(); })) out.left.push({ key: k, old: _swBare(p.itemNum), mfr: '', desc: String(p.description || '').trim() });
  });
  return out;
}

// ── Sheets: read, write, tabs ───────────────────────────────────
async function _swFetch(url, opts) {
  var go = function () {
    return fetch(url, Object.assign({}, opts || {}, { headers: Object.assign({ Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' }, (opts && opts.headers) || {}) }));
  };
  var res = (typeof _withTokenRetry === 'function') ? await _withTokenRetry(go) : await go();
  if (!res.ok) { var t = ''; try { t = await res.text(); } catch (e) {} throw new Error('Sheets ' + res.status + ' ' + t.slice(0, 160)); }
  return res.json();
}
function _swBase() { return 'https://sheets.googleapis.com/v4/spreadsheets/' + state.personalSheetId; }
async function _swValues(range) {
  var j = await _swFetch(_swBase() + '/values/' + encodeURIComponent(range) + '?valueRenderOption=UNFORMATTED_VALUE');
  return (j && j.values) || [];
}
// raw: stored EXACTLY as written (the log) — never re-read by Google as a number or date.
async function _swPut(data, raw) {
  if (!data.length) return;
  await _swFetch(_swBase() + '/values:batchUpdate', { method: 'POST', body: JSON.stringify({
    valueInputOption: raw ? 'RAW' : 'USER_ENTERED',
    data: data.map(function (d) { return { range: d.range, values: (!raw && typeof rrSheetCells === 'function') ? rrSheetCells(d.values) : d.values }; }),
  }) });
}
// Cells for many items: whole items per request (an item is never half-written
// by a request that fails), about RR_SWAP_ONCE.batch cells each.
async function _swWriteCells(changes, which) {
  var C = _swC(), n = C.batch || 400;
  var groups = [], byItem = {};
  changes.forEach(function (c) {
    var g = c.item || (c.tab + '|' + c.id);
    if (!byItem[g]) { byItem[g] = []; groups.push(byItem[g]); }
    byItem[g].push(c);
  });
  var chunk = [], done = 0;
  var flush = async function () {
    if (!chunk.length) return;
    await _swPut(chunk.map(function (c) { return { range: c.tab + '!' + c.col + c.row, values: [[_swCellText(c[which])]] }; }), false);
    done += chunk.length; chunk = [];
    if (typeof _swState.onWrite === 'function') { try { _swState.onWrite(done, changes.length); } catch (e) {} }
  };
  for (var i = 0; i < groups.length; i++) {
    if (chunk.length && chunk.length + groups[i].length > n) await flush();
    chunk = chunk.concat(groups[i]);
  }
  await flush();
}
function _swCellText(v) {
  // every value the swap writes is TEXT, exactly as it was read: 000123 keeps its
  // zeros, 1,234 / 37-1 / 1/87 never become a number or a date (Sheets' own text mark)
  v = String(v == null ? '' : v);
  return (v && v.charAt(0) !== "'") ? "'" + v : v;
}
async function _swTabs() {
  var j = await _swFetch(_swBase() + '?fields=sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))');
  var m = {};
  ((j && j.sheets) || []).forEach(function (s) { if (s && s.properties) { var g = s.properties.gridProperties || {}; m[s.properties.title] = { id: s.properties.sheetId, rows: g.rowCount || 0, cols: g.columnCount || 0 }; } });
  return m;
}
async function _swSheetOps(requests) {
  await _swFetch(_swBase() + ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: requests }) });
}

// ── The log ─────────────────────────────────────────────────────
// Row 1: Status | <status> | Started | <iso> | Column | <customN> | Old name | <name> | Changes | <n> | New name | <name>
// Row 2: the headings. Row 3+: Tab | Row | Owner column | Owner | Cell column | Before | After | Item
var _SW_HEAD = ['Tab', 'Row', 'Owner column', 'Owner', 'Cell column', 'Before', 'After', 'Item'];
async function _swReadLogNow() {
  var tabs = await _swTabs();
  if (!tabs[_SW_LOG_TAB]) return { log: null, tabs: tabs };
  var v = await _swValues(_SW_LOG_TAB + '!A1:L');
  var h = v[0] || [];
  if (String(h[0]) !== 'Status') return { log: null, tabs: tabs, empty: true };
  var log = { status: _swBare(h[1]), started: _swBare(h[3]), col: _swBare(h[5]), oldName: _swBare(h[7]), total: +h[9] || 0, newName: _swBare(h[11]), changes: [] };
  v.slice(2).forEach(function (r) {
    if (!r || !r[0]) return;
    log.changes.push({ tab: String(r[0]), row: +r[1], idCol: String(r[2]), id: String(r[3] == null ? '' : r[3]), col: String(r[4]), before: String(r[5] == null ? '' : r[5]), after: String(r[6] == null ? '' : r[6]), item: String(r[7] == null ? '' : r[7]) });
  });
  return { log: log, tabs: tabs };
}
// Cached for the card (rrListTop runs on every scroll): ONE read in flight, and
// after a failure a minute's rest — never a burst of reads against his quota.
async function rrSwapOnceReadLog(force) {
  if (!force && _swState.log !== undefined && _swState.logFor === state.personalSheetId) return _swState.log;
  if (!force && _swState.readFailAt && _swState.readFailFor === state.personalSheetId && Date.now() - _swState.readFailAt < 60000) return undefined;
  if (_swState.reading) return _swState.reading;
  _swState.reading = (async function () {
    try {
      var r = await _swReadLogNow();
      _swState.log = r.log; _swState.logFor = state.personalSheetId; _swState.readFailAt = 0;
      return r.log;
    } catch (e) {
      console.warn('[swap once] log not read:', e && e.message);
      _swState.readFailAt = Date.now(); _swState.readFailFor = state.personalSheetId;
      return undefined;
    } finally { _swState.reading = null; }
  })();
  return _swState.reading;
}
async function _swSetStatus(status) {
  await _swPut([{ range: _SW_LOG_TAB + '!B1', values: [[status]] }], true);
  if (_swState.log) _swState.log.status = status;
}

// Read every tab a list of changes touches, fresh; FIND each change's row by its
// owner (My Collection: the inventory id, which is unique; the other lists: the
// owner AND the value expected, and only if exactly one row has both); keep the
// ones whose cell still holds what `want` names ('before' or 'after').
async function _swCheck(changes, want) {
  var byTab = {};
  changes.forEach(function (c) { (byTab[c.tab] = byTab[c.tab] || []).push(c); });
  var ok = [], bad = [];
  for (var tab of Object.keys(byTab)) {
    var list = byTab[tab];
    var maxCol = 1;
    list.forEach(function (c) { maxCol = Math.max(maxCol, _swNum(c.col), _swNum(c.idCol)); });
    var rows;
    try { rows = await _swValues(tab + '!A1:' + _swLetter(maxCol)); }
    catch (e) { list.forEach(function (c) { bad.push(c); }); continue; }
    list.forEach(function (c) {
      var oi = _swNum(c.idCol) - 1, ci = _swNum(c.col) - 1;
      var holds = function (r) { return r && _swBare(r[oi]) === _swBare(c.id); };
      var r = rows[c.row - 1];
      var row = holds(r) ? c.row : 0;
      if (!row) {   // moved: find it again by its owner
        var hits = [];
        rows.forEach(function (rr, i) {
          if (!holds(rr)) return;
          if (tab === _swTab() || _swBare(rr[ci]) === _swBare(c[want])) hits.push(i + 1);
        });
        if (hits.length === 1) row = hits[0];
      }
      if (!row) { bad.push(c); return; }
      var cur = _swBare((rows[row - 1] || [])[ci]);
      var cc = Object.assign({}, c, { row: row });
      if (cur === _swBare(c[want])) ok.push(cc);
      else if (cur === _swBare(want === 'before' ? c.after : c.before)) { cc.already = true; bad.push(cc); }
      else bad.push(cc);
    });
  }
  return { ok: ok, bad: bad };
}

// ── The card, on My Collection (browse.js rrListTop calls this) ─
// The LOG decides the mode; the account setting is only a hint.
function _swMode(log) {
  var C = _swC();
  if (log && (log.status === 'writing' || log.status === 'starting')) return log.status === 'writing' ? 'half' : (_swStale(log) ? 'offer' : '');
  if (log && log.status === 'done') {
    var age = (Date.now() - Date.parse(log.started || 0)) / 86400000;
    var hidden = String((typeof rrPrefRead === 'function' ? rrPrefRead(C.doneKey + '_hide') : '') || '');
    return (age <= C.undoDays && !hidden) ? 'undo' : '';
  }
  if (log) return '';                                              // 'put back': it was done once
  var later = ''; try { later = sessionStorage.getItem(C.hideKey) || ''; } catch (e) {}
  return later ? '' : 'offer';
}
function _swStale(log) {
  var C = _swC();
  // only a 'starting' claim is ever stale: no cell is written before 'writing' lands
  return log.status === 'starting' && (Date.now() - Date.parse(log.started || 0)) > (C.staleMin || 10) * 60000;
}
async function rrSwapOnceOffer() {
  var C = _swC();
  var old = document.getElementById('rr-swap-once-card');
  var here = document.querySelector('#page-browse.rr-coll-pin');
  if (!C || !here || _swState.busy) { if (old && !here) old.remove(); return; }
  if (!(await rrSwapOnceFits())) { if (old) old.remove(); return; }
  if (!document.querySelector('#page-browse.rr-coll-pin')) return;   // left My Collection while it was asking
  var hint = String((typeof rrPrefRead === 'function' ? rrPrefRead(C.doneKey) : '') || '');
  var log = await rrSwapOnceReadLog(false);
  if (log === undefined) return;                                   // could not read: say nothing, try later
  var mode = _swMode(log);
  var colName = '';
  if (mode === 'offer') {
    if (hint && !log) mode = '';                                   // done, and the log deleted by hand: never offered again
    var f = _swFindColumn();
    if (!mode) { /* nothing */ } else if (!f.named.length) mode = '';                                // no named column: nothing it could swap with
    else colName = f.pick ? f.pick.name : _swWord('colAny');
  }
  old = document.getElementById('rr-swap-once-card');
  if (!mode) { if (old) old.remove(); return; }
  var btn = function (txt, fn, main) {
    return '<button onclick="' + fn + '" style="padding:0.45rem 0.9rem;border-radius:8px;cursor:pointer;font-family:var(--font-body);font-size:0.85rem;'
      + (main ? 'border:none;background:var(--accent);color:var(--on-accent);font-weight:700' : 'border:1px solid var(--border);background:var(--surface2);color:var(--text)')
      + '">' + _swEsc(txt) + '</button>';
  };
  var html;
  if (mode === 'offer') {
    html = '<strong>' + _swEsc(_swWord('cardTitle', { col: colName })) + '</strong><div style="margin:0.3rem 0 0.6rem">' + _swEsc(_swWord('cardBody', { col: colName })) + '</div>'
      + btn(_swWord('see'), 'rrSwapOnceOpen()', true) + ' ' + btn(_swWord('later'), 'rrSwapOnceLater()', false);
  } else if (mode === 'half') {
    html = '<strong>' + _swEsc(_swWord('halfTitle')) + '</strong><div style="margin:0.3rem 0 0.6rem">' + _swEsc(_swWord('halfBody', { b: log.total })) + '</div>'
      + btn(_swWord('finish'), 'rrSwapOnceFinish()', true) + ' ' + btn(_swWord('undo'), 'rrSwapOnceUndo()', false);
  } else {
    html = '<strong>' + _swEsc(_swWord('undoTitle', { date: new Date(log.started).toLocaleDateString() })) + '</strong><div style="margin:0.3rem 0 0.6rem">' + _swEsc(_swWord('undoBody')) + '</div>'
      + btn(_swWord('undo'), 'rrSwapOnceUndo()', false) + ' ' + btn(_swWord('undoHide'), 'rrSwapOnceHideUndo()', false);
  }
  if (old && old.getAttribute('data-html') === html) return;       // unchanged (rrListTop runs on every scroll)
  var card = old || document.createElement('div');
  card.id = 'rr-swap-once-card';
  card.setAttribute('data-mode', mode);
  card.setAttribute('data-html', html);
  card.style.cssText = 'margin:0.5rem 0 0.8rem;padding:0.8rem 0.9rem;border:1.5px solid var(--accent);border-radius:12px;background:var(--surface);color:var(--text);font-family:var(--font-body);font-size:0.86rem;line-height:1.45';
  card.innerHTML = html;
  if (!old) {
    var title = here.querySelector(':scope > .page-title');
    if (title && title.parentNode) title.parentNode.insertBefore(card, title.nextSibling); else here.insertBefore(card, here.firstChild);
  }
}
function rrSwapOnceLater() {
  var C = _swC();
  try { sessionStorage.setItem(C.hideKey, '1'); } catch (e) {}
  var c = document.getElementById('rr-swap-once-card'); if (c) c.remove();
}
function rrSwapOnceHideUndo() {
  var C = _swC();
  if (typeof rrPrefWrite === 'function') rrPrefWrite(C.doneKey + '_hide', '1');
  var c = document.getElementById('rr-swap-once-card'); if (c) c.remove();
}

// ── Step 1: which column (only when its name does not say) ──────
function _swOverlay(id, inner) {
  var old = document.getElementById(id); if (old) old.remove();
  var ov = document.createElement('div');
  ov.id = id;
  ov.style.cssText = 'position:fixed;inset:0;background:var(--scrim);z-index:9750;display:flex;align-items:center;justify-content:center;padding:1rem';
  ov.innerHTML = '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:640px;width:100%;max-height:88vh;max-height:88dvh;display:flex;flex-direction:column;padding:1.1rem;font-family:var(--font-body);color:var(--text)">'
    + '<div style="display:flex;justify-content:flex-end"><button class="rr-sw-close" aria-label="Close" onclick="document.getElementById(\'' + id + '\').remove()" style="background:none;border:none;color:var(--text-dim);font-size:1.4rem;cursor:pointer;line-height:1">&times;</button></div>'
    + inner + '</div>';
  document.body.appendChild(ov);
  if (typeof rrDismissGuard === 'function') rrDismissGuard(ov);
  return ov;
}
async function rrSwapOnceOpen(colKey) {
  if (_swState.busy || !(await rrSwapOnceFits())) return;
  if (!colKey) {
    var f = _swFindColumn();
    if (f.pick) colKey = f.pick.key;
    else {
      if (!f.named.length) return;
      _swOverlay('rr-swap-once-pick', '<strong style="font-size:1.02rem">' + _swEsc(_swWord('pickTitle')) + '</strong>'
        + '<div style="font-size:0.84rem;color:var(--text-dim);margin:0.3rem 0 0.7rem">' + _swEsc(_swWord('pickBody')) + '</div>'
        + f.named.map(function (c) {
            return '<button onclick="document.getElementById(\'rr-swap-once-pick\').remove();rrSwapOnceOpen(\'' + c.key + '\')" style="display:block;width:100%;text-align:left;margin-bottom:0.4rem;padding:0.55rem 0.7rem;border-radius:9px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);cursor:pointer">' + _swEsc(c.name) + '</button>';
          }).join('')
        + '<button onclick="document.getElementById(\'rr-swap-once-pick\').remove()" style="margin-top:0.3rem;padding:0.5rem;border-radius:9px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text-dim);font-family:var(--font-body);cursor:pointer">Cancel</button>');
      return;
    }
  }
  rrSwapOncePreview(colKey);
}

// ── Step 2: the preview — every item, nothing written ───────────
function rrSwapOncePreview(colKey) {
  var C = _swC();
  var name = _swColName(colKey);
  var plan = rrSwapOncePlan(colKey);
  _swState.plan = plan; _swState.colKey = colKey; _swState.colName = name;
  var list = function (arr) {
    return '<div style="font-size:0.78rem;color:var(--text-dim);margin:0.15rem 0 0.5rem">' + arr.slice(0, 40).map(function (it) {
      return _swEsc(it.old || '—') + (it.mfr ? ' → ' + _swEsc(it.mfr) : '') + (it.desc ? ' (' + _swEsc(it.desc.slice(0, 40)) + ')' : '');
    }).join(' · ') + (arr.length > 40 ? ' · …' : '') + '</div>';
  };
  var rows = plan.items.map(function (it) {
    return '<tr><td style="padding:0.2rem 0.5rem;font-family:var(--font-mono)">' + _swEsc(it.old) + '</td>'
      + '<td style="padding:0.2rem 0.5rem;font-family:var(--font-mono)">' + _swEsc(it.mfr) + '</td>'
      + '<td style="padding:0.2rem 0.5rem;color:var(--text-dim)">' + _swEsc(it.desc.slice(0, 60)) + '</td></tr>';
  }).join('');
  var notes = '';
  if (plan.blank.length) notes += '<div style="margin-top:0.4rem">' + _swEsc(_swWord('blankRows', { n: plan.blank.length, col: name })) + '</div>' + list(plan.blank);
  if (plan.same.length) notes += '<div style="margin-top:0.4rem">' + _swEsc(_swWord('sameRows', { n: plan.same.length })) + '</div>' + list(plan.same);
  if (plan.na.length) notes += '<div style="margin-top:0.4rem">' + _swEsc(_swWord('naRows', { n: plan.na.length, col: name })) + '</div>' + list(plan.na);
  if (plan.linked.length) notes += '<div style="margin-top:0.4rem">' + _swEsc(_swWord('linkedRows', { n: plan.linked.length })) + '</div>' + list(plan.linked);
  if (plan.follow) notes += '<div style="margin-top:0.4rem">' + _swEsc(_swWord('followRows', { n: plan.follow })) + '</div>';
  if (plan.left.length) notes += '<div style="margin-top:0.4rem">' + _swEsc(_swWord('leftRows', { n: plan.left.length })) + '</div>' + list(plan.left);
  notes += '<div style="margin-top:0.4rem;color:var(--text-dim)">' + _swEsc(_swWord('notTouched')) + '</div>';
  _swOverlay('rr-swap-once-preview',
    '<strong style="font-size:1.05rem">' + _swEsc(_swWord('previewTitle', { col: name })) + '</strong>'
    + '<div style="font-size:0.86rem;margin:0.3rem 0"><b>' + _swEsc(_swWord('previewNothing')) + '</b> ' + _swEsc(_swWord('previewCounts', { n: plan.items.length })) + '</div>'
    + '<div style="font-size:0.8rem;color:var(--text-dim);margin-bottom:0.4rem">' + _swEsc(_swWord('backupNote', { tab: _SW_BACKUP_TAB, days: C.undoDays })) + '</div>'
    + '<div style="overflow:auto;flex:1;min-height:6rem;border:1px solid var(--border);border-radius:8px">'
    +   '<table style="width:100%;border-collapse:collapse;font-size:0.8rem"><thead><tr style="text-align:left;background:var(--surface2)">'
    +   '<th style="padding:0.3rem 0.5rem">' + _swEsc(_swWord('headInv')) + '</th><th style="padding:0.3rem 0.5rem">' + _swEsc(_swWord('headMfr', { col: name })) + '</th><th style="padding:0.3rem 0.5rem"></th></tr></thead>'
    +   '<tbody>' + rows + '</tbody></table></div>'
    + '<div style="font-size:0.82rem;max-height:9rem;overflow:auto">' + notes + '</div>'
    + '<div id="rr-swap-once-msg" style="font-size:0.85rem;margin-top:0.4rem;min-height:1.2rem"></div>'
    + '<div style="display:flex;gap:0.5rem;margin-top:0.6rem">'
    +   '<button class="rr-sw-close" onclick="document.getElementById(\'rr-swap-once-preview\').remove()" style="flex:1;padding:0.55rem;border-radius:9px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text-dim);font-family:var(--font-body);font-size:0.88rem;cursor:pointer">Cancel</button>'
    +   '<button id="rr-swap-once-go" onclick="rrSwapOnceGo()"' + (plan.items.length ? '' : ' disabled') + ' style="flex:2;padding:0.55rem;border-radius:9px;border:none;background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-weight:700;font-size:0.92rem;cursor:pointer">' + _swEsc(_swWord('go')) + '</button>'
    + '</div>');
}

function _swSay(t, bad) {
  var m = document.getElementById('rr-swap-once-msg');
  if (m) { m.textContent = t; m.style.color = bad ? 'var(--warn)' : 'var(--text)'; }
}
function _swLock(on) {   // while it runs, nothing closes the window under it
  var bs = Array.prototype.slice.call(document.querySelectorAll('#rr-swap-once-preview .rr-sw-close'));
  var go = document.getElementById('rr-swap-once-go'); if (go) bs.push(go);
  bs.forEach(function (b) { b.disabled = !!on; });
}

// ── Step 3: the swap ────────────────────────────────────────────
// The claim: a token in Swap log!M1, written and read back. Is it still ours?
async function _swHolds(token) {
  if (!token) return false;
  var back = await _swValues(_SW_LOG_TAB + '!M1');
  return String(((back[0] || [])[0]) || '') === token;
}
// Still ours, and still nothing but a claim? (M1 our token; the log 'starting' with
// no rows — rows exist only once a swap reached 'writing'.) Read before anything
// that could touch another screen's work.
async function _swStillMine(token) {
  if (!(await _swHolds(token))) return false;
  var r = await _swReadLogNow();
  return !!(r.log && r.log.status === 'starting' && !r.log.changes.length);
}
// Give the claim up — row 1 only (the head and the token), and only while M1 is
// still ours AND B1 still says 'starting': never another screen's log.
async function _swRelease(token) {
  try {
    var v = await _swValues(_SW_LOG_TAB + '!A1:M1'), h = v[0] || [];
    if (String(h[12] || '') === token && _swBare(h[1]) === 'starting') await _swFetch(_swBase() + '/values/' + encodeURIComponent(_SW_LOG_TAB + '!A1:M1') + ':clear', { method: 'POST', body: '{}' });
  } catch (e) {}
  _swState.log = undefined;
}
// Give up the token alone (the log was not ours to touch).
async function _swDropToken(token) {
  try { if (await _swHolds(token)) await _swFetch(_swBase() + '/values/' + encodeURIComponent(_SW_LOG_TAB + '!M1') + ':clear', { method: 'POST', body: '{}' }); } catch (e) {}
}
// The log tab, big enough for every row it will hold AND the claim's column M.
async function _swGrid(tabs, need) {
  var C = _swC(), cols = C.logCols || 14, t = tabs[_SW_LOG_TAB];
  if (!t) { await _swSheetOps([{ addSheet: { properties: { title: _SW_LOG_TAB, gridProperties: { rowCount: Math.max(C.logRows == null ? 1000 : C.logRows, need), columnCount: cols } } } }]); return; }
  var ops = [];
  if (t.rows < need) ops.push({ appendDimension: { sheetId: t.id, dimension: 'ROWS', length: need - t.rows } });
  if (t.cols < cols) ops.push({ appendDimension: { sheetId: t.id, dimension: 'COLUMNS', length: cols - t.cols } });
  if (ops.length) await _swSheetOps(ops);
}
// Each item keeps its pictures: an item whose photo cell is blank has its pictures
// found by the OLD number (the app's own number-move rule, rrCopyFolderLink) and the
// cell pinned to that folder. Read-only, and run BEFORE the claim: on a long list
// these Drive look-ups can take minutes.
async function _swPhotoPins(plan) {
  var pdAll = state.personalData || {}, photoCol = _swPcol('photoItem'), boxCol = _swPcol('photoBox'), invCol = _swPcol('inventoryId');
  var keys = Object.keys(pdAll), list = [];
  plan.changes.forEach(function (c) {
    if (c.tab !== _swTab() || c.col !== _swPcol('itemNum')) return;
    var k = keys.find(function (k2) { return pdAll[k2] && _swBare(pdAll[k2].inventoryId) === _swBare(c.id); });
    var p = k ? pdAll[k] : null; if (!p) return;
    var isBox = (typeof _isBoxItemNum === 'function') && _isBoxItemNum(c.before);
    var cell = isBox ? boxCol : photoCol;
    if (!cell || _swBare(isBox ? p.photoBox : p.photoItem)) return;
    // this row's OWN number shared with another row: never borrow a folder by number alone
    var shared = keys.some(function (k2) { var q = pdAll[k2]; return k2 !== k && q && q.owned && _swBare(q.itemNum).toUpperCase() === _swBare(c.before).toUpperCase(); });
    list.push({ c: c, cell: cell, shared: shared });
  });
  var pins = [];
  for (var i = 0; i < list.length; i++) {
    _swSay(_swWord('stepPhotos', { a: i + 1, b: list.length }));
    var x = list[i], link = '';
    try { if (typeof rrCopyFolderLink === 'function') link = await rrCopyFolderLink(x.c.before, x.c.id, { numberFolderOk: !x.shared }); } catch (eP) { link = ''; }
    if (link) pins.push({ tab: x.c.tab, row: x.c.row, idCol: invCol, id: x.c.id, col: x.cell, before: '', after: link, item: x.c.item });
  }
  return pins;
}
async function rrSwapOnceGo() {
  var C = _swC();
  if (_swState.busy) return;                                       // a second press does nothing
  if (typeof navigator !== 'undefined' && navigator.onLine === false) { _swSay(_swWord('offline'), true); return; }
  var plan = _swState.plan, colKey = _swState.colKey, colName = _swState.colName;
  if (!plan || !plan.items.length || !colKey) return;
  _swState.busy = true; _swLock(true);
  var result = null, wrote = false;
  try {
    // 0. done or running already? (reads only)
    _swSay(_swWord('stepClaim'));
    var r0;
    try { r0 = await _swReadLogNow(); } catch (e0) { _swSay(_swWord('retry'), true); return; }
    var prior = r0.log;
    if (prior && !(prior.status === 'starting' && _swStale(prior))) { _swSay(prior.status === 'starting' ? _swWord('busyElsewhere') : _swWord('already'), true); return; }
    // his account says it was done, and the log is gone (deleted by hand): never a second swap
    if (!prior && String((typeof rrPrefRead === 'function' ? rrPrefRead(C.doneKey) : '') || '')) { _swSay(_swWord('already'), true); return; }
    // 1. the pictures (reads only; before the claim — see _swPhotoPins)
    var pins = await _swPhotoPins(plan);
    // 2. THE CLAIM — it never overwrites anything until it has looked again: the log
    //    tab sized for every row; ONLY the token written (M1) and read back; the log
    //    read AGAIN (another screen may have finished while the pictures were looked
    //    up); only then the 'starting' head.
    _swSay(_swWord('stepClaim'));
    var token = 'starting ' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    var tabs;
    try {
      tabs = await _swTabs();
      await _swGrid(tabs, plan.changes.length + pins.length + 2 + (C.logSpare == null ? 50 : C.logSpare));
      await _swPut([{ range: _SW_LOG_TAB + '!M1', values: [[token]] }], true);
      if (!(await _swHolds(token))) { _swSay(_swWord('busyElsewhere'), true); return; }
      var r1 = await _swReadLogNow();
      if (r1.log && !(r1.log.status === 'starting' && _swStale(r1.log) && !r1.log.changes.length)) {
        await _swDropToken(token);
        _swSay(r1.log.status === 'starting' ? _swWord('busyElsewhere') : _swWord('already'), true); return;
      }
      await _swPut([{ range: _SW_LOG_TAB + '!A1:D1', values: [['Status', 'starting', 'Started', new Date().toISOString()]] }], true);
    } catch (eC) { console.warn('[swap once] claim:', eC && eC.message); _swSay(_swWord('retry'), true); return; }   // nothing written: try again
    // 3. a fresh copy of My Collection — before any cell, or nothing happens. A copy
    //    already there is from a try that never wrote a cell (the log was never
    //    'writing'): replaced by today's, in ONE request (delete + copy together).
    _swSay(_swWord('stepBackup'));
    try {
      // the copy is replaced only while this is still nothing but OUR claim
      if (!(await _swStillMine(token))) { await _swRelease(token); _swSay(_swWord('busyElsewhere'), true); return; }
    } catch (eS) { _swSay(_swWord('retry'), true); return; }
    try {
      var src = tabs[_swTab()];
      if (!src) throw new Error('no My Collection tab');
      var ops = [];
      if (tabs[_SW_BACKUP_TAB]) ops.push({ deleteSheet: { sheetId: tabs[_SW_BACKUP_TAB].id } });
      ops.push({ duplicateSheet: { sourceSheetId: src.id, newSheetName: _SW_BACKUP_TAB, insertSheetIndex: Object.keys(tabs).length } });
      await _swSheetOps(ops);
    } catch (eB) {
      console.error('[swap once] backup failed:', eB);
      await _swRelease(token);
      _swSay(_swWord('noBackup'), true); return;
    }
    // 4. fresh read: every cell found by its owner and still holding its old value
    _swSay(_swWord('stepCheck'));
    var chk = await _swCheck(plan.changes, 'before');
    var badItems = {};
    chk.bad.forEach(function (c) { badItems[c.item] = true; });
    var changes = chk.ok.filter(function (c) { return !badItems[c.item]; });
    var skipped = Object.keys(badItems).length;
    var swapped = {}; changes.forEach(function (c) { swapped[c.item] = true; });
    if (!changes.length) { await _swRelease(token); _swSay(_swWord('nothingLeft'), true); return; }
    //    a picture pin only for an item still being swapped, and only into a cell
    //    still blank NOW (a photo added on his phone since is never overwritten)
    var pinsNow = pins.filter(function (c) { return swapped[c.item]; });
    if (pinsNow.length) changes = changes.concat((await _swCheck(pinsNow, 'before')).ok);
    // 5. still ours? then the log — every row AND the 'writing' head in ONE request
    //    (Google applies the ranges of one request together): what Finish and Put it
    //    back will read, RAW, before any cell
    if (!(await _swHolds(token))) { _swSay(_swWord('busyElsewhere'), true); return; }
    var head = ['Status', 'writing', 'Started', new Date().toISOString(), 'Column', colKey, 'Old name', colName, 'Changes', changes.length, 'New name', ''];
    var body = changes.map(function (c) { return [c.tab, String(c.row), c.idCol, String(c.id), c.col, String(c.before), String(c.after), String(c.item || '')]; });
    wrote = true;
    await _swPut([{ range: _SW_LOG_TAB + '!A2', values: [_SW_HEAD].concat(body) }, { range: _SW_LOG_TAB + '!A1', values: [head] }], true);
    _swState.log = { status: 'writing', started: head[3], col: colKey, oldName: colName, total: changes.length, newName: '', changes: changes };
    _swState.logFor = state.personalSheetId;
    // 6. the cells — whole items per request
    _swState.onWrite = function (a, b) { _swSay(_swWord('stepWrite', { a: a, b: b })); };
    await _swWriteCells(changes, 'after');
    var used = await _swFinishUp(colKey);
    var look = plan.na.concat(plan.blank, plan.left);
    result = _swWord('done', { n: Object.keys(swapped).length, name: used || colName })
      + (look.length ? ' ' + _swWord('doneLook', { n: look.length }) + look.slice(0, 8).map(function (it) { return it.old; }).join(', ') : '')
      + (skipped ? ' ' + _swWord('skipped', { n: skipped }) : '');
    var ov = document.getElementById('rr-swap-once-preview'); if (ov) ov.remove();
  } catch (e) {
    console.error('[swap once] stopped:', e);
    _swSay(wrote ? _swWord('failed') : _swWord('retry'), true);     // nothing written: nothing to finish or put back
  } finally {
    _swState.busy = false; _swState.onWrite = null; _swLock(false);
    await _swRefresh(result, false, !wrote);                       // nothing written: no reload of his list
  }
}
// Rename the column through THE one door; "Inv #" taken → "Inv # (2)". Then 'done'.
async function _swFinishUp(colKey) {
  var C = _swC(), used = '';
  try {
    if (typeof rrFieldClaimCustom === 'function') {
      used = rrFieldClaimCustom(colKey, C.newName, { quiet: true }) ? C.newName : '';
      if (!used && rrFieldClaimCustom(colKey, C.newName + ' (2)', { quiet: true })) used = C.newName + ' (2)';
    }
  } catch (e) { used = ''; }
  if (used) await _swPut([{ range: _SW_LOG_TAB + '!K1:L1', values: [['New name', used]] }], true);
  await _swSetStatus('done');
  if (_swState.log) _swState.log.newName = used;
  if (typeof rrPrefWrite === 'function') { rrPrefWrite(C.doneKey, new Date().toISOString()); rrPrefWrite(C.doneKey + '_hide', ''); }
  return used;
}
// Reload his list, THEN say what happened (a reload's own "Synced" notice would
// otherwise replace the result).
async function _swRefresh(message, bad, light) {
  if (!light) {
    try { window._rrBrowseSig = null; window._rrCollPageSig = null; } catch (e) {}
    try { if (typeof forceRefreshData === 'function') await forceRefreshData(); } catch (e) {}
  }
  try { await rrSwapOnceOffer(); } catch (e) {}
  if (message && typeof showToast === 'function') showToast(message, 9000, !!bad);
}
// Finish and Put it back, like the swap: an item with ANY cell that cannot be done
// (changed or moved since, not merely done already) is left whole — never half
// one way, half the other. ok: the cells to write; left: the changes not done.
function _swWhole(chk) {
  var stuck = {};
  chk.bad.forEach(function (c) { if (!c.already) stuck[c.item || c.id] = true; });
  var ok = chk.ok.filter(function (c) { return !stuck[c.item || c.id]; });
  var left = chk.bad.filter(function (c) { return !c.already; }).length + (chk.ok.length - ok.length);
  return { ok: ok, left: left };
}
function _swItemsIn(changes) {
  var m = {}; changes.forEach(function (c) { if (c.tab === _swTab()) m[c.item || c.id] = true; });
  return Object.keys(m).length;
}

// ── Finish a swap that stopped half-way ─────────────────────────
async function rrSwapOnceFinish() {
  if (_swState.busy) return;
  var log = await rrSwapOnceReadLog(true);
  if (!log || log.status !== 'writing') return;
  _swState.busy = true;
  var msg = null, bad = false;
  try {
    var chk = _swWhole(await _swCheck(log.changes, 'before'));     // the ones not written yet, whole items
    await _swWriteCells(chk.ok, 'after');
    if (chk.left) { msg = _swWord('finishPartly', { m: chk.left }); bad = true; }   // stays 'writing': Finish or Put it back again
    else { await _swFinishUp(log.col); msg = _swWord('finishDone', { n: _swItemsIn(log.changes) }); }
  } catch (e) { console.error('[swap once] finish:', e); msg = _swWord('failed'); bad = true; }
  finally { _swState.busy = false; await _swRefresh(msg, bad); }
}

// ── Put it back ─────────────────────────────────────────────────
async function rrSwapOnceUndo() {
  var C = _swC();
  if (_swState.busy) return;
  var log = await rrSwapOnceReadLog(true);
  if (!log || (log.status !== 'writing' && log.status !== 'done')) return;
  var date = new Date(log.started || Date.now()).toLocaleDateString();
  var yes = await appConfirm(_swWord('undoAsk', { date: date }), { title: _swWord('undo'), ok: _swWord('undo'), cancel: _swWord('cancel') });
  if (!yes) return;
  _swState.busy = true;
  var msg = null, bad = false;
  try {
    var chk = _swWhole(await _swCheck(log.changes, 'after'));      // only cells that still say what the swap wrote, whole items
    await _swWriteCells(chk.ok, 'before');
    if (chk.left) {
      // not everything could go back: the log stays as it was, so Put it back can be tried again
      msg = _swWord('undoPartly', { n: _swItemsIn(chk.ok), m: chk.left }); bad = true;
    } else {
      // every item is back: the column's old name too, if it still has the swap's name
      try {
        var now = String((typeof rrPrefRead === 'function' ? rrPrefRead('lv_label_' + log.col) : '') || '').trim();
        var swapName = log.newName || C.newName;
        if (log.oldName && now === swapName && typeof rrFieldClaimCustom === 'function') rrFieldClaimCustom(log.col, log.oldName, { quiet: true });
      } catch (e) {}
      await _swSetStatus('put back');
      if (typeof rrPrefWrite === 'function') rrPrefWrite(C.doneKey, '');
      msg = _swWord('undoDone', { n: _swItemsIn(chk.ok) });
    }
  } catch (e) { console.error('[swap once] put back:', e); msg = _swWord('failed'); bad = true; }
  finally { _swState.busy = false; await _swRefresh(msg, bad); }
}

if (typeof window !== 'undefined') {
  window.rrSwapOnceFits = rrSwapOnceFits;
  window.rrSwapOncePlan = rrSwapOncePlan;
  window.rrSwapOnceOffer = rrSwapOnceOffer;
  window.rrSwapOnceLater = rrSwapOnceLater;
  window.rrSwapOnceHideUndo = rrSwapOnceHideUndo;
  window.rrSwapOnceOpen = rrSwapOnceOpen;
  window.rrSwapOncePreview = rrSwapOncePreview;
  window.rrSwapOnceGo = rrSwapOnceGo;
  window.rrSwapOnceFinish = rrSwapOnceFinish;
  window.rrSwapOnceUndo = rrSwapOnceUndo;
  window.rrSwapOnceReadLog = rrSwapOnceReadLog;
}
