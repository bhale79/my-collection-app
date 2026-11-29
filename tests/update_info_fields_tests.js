#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// UPDATE INFO — ERROR ITEM + INSTRUCTION SHEET — 2026-11-29 (updateinfofields)
// (real Chromium, the REAL app)   PLAN_2026-11-29_UPDATE_INFO_FIELDS.md
//
// Tony (customer): "some data fields do not appear in the popup window for
// editing purposes when clicking the 'update info/photos' button.
// specifically, 'instruction sheet' and 'error item'."
//   E  Error Item is a Yes/No in the Update Info box; Yes shows Error Description;
//      Save writes both columns to THIS copy's row; No keeps the words; the old
//      read-only "Error" line is gone
//   I  the Instruction Sheet line: Yes / No, never on a box / sheet / carton row;
//      on No a button opens the sheet step for THIS copy; with unsaved changes it
//      asks first, and Cancel keeps the typed work
//   H  ONE answer to "does this copy have a sheet?" (rrCopyHasIS): by group, never
//      by item number alone; an old sheet saved with no group still counts; the item
//      page, the Update Info box and Add a Piece agree
//   S  edges from the review: a shared number + an old group-less sheet; view mode; no
//      inventory ID; a refused save; the box closed during "Saving…"
//   PLANTED  P1 no Error Item entry · P2 the old number-only item-page match ·
//            P3 the sheet button skips the unsaved-changes question · P4 a group-less
//            sheet counted for every copy · P5 "landed" judged by the box being closed
// The stand-in world is item_panel_copy_tests' (lifted from there).
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  update_info_fields_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail))); cond ? pass++ : fail++; }

const SRC = fs.readFileSync(path.join(APP, 'app-collection.js'), 'utf8');
function plant(from, to, what) {
  const out = SRC.replace(from, to);
  if (out === SRC) throw new Error('planted ' + what + ': the line moved; update this test');
  return out;
}
const PLANT_P1 = () => plant("      out.push({ label: _EI.label, key: 'isError',", "      if (0) out.push({ label: _EI.label, key: 'isError',", 'P1');
const PLANT_P2 = () => plant("val: pd ? (rrCopyHasIS(pd) ? '\\u2705 Yes' : 'No') : null },",
  "val: pd ? (((groupMembers && groupMembers.some(function(m){return m._isIS;})) || (state.isData && Object.values(state.isData).some(function(_is){ return _is && _is.linkedItem === it.itemNum; }))) ? '\\u2705 Yes' : 'No') : null },", 'P2');
const PLANT_P4 = () => plant('(li === num || li === base) && isOnlyCopy();', '(li === num || li === base);', 'P4');
const PLANT_P5 = () => plant('        if (!_panelSaveLanded) { btn.disabled = false; return; }', '        if (document.body.contains(overlay)) { btn.disabled = false; return; }', 'P5');
const PLANT_P3 = () => plant('  function _panelHasChanges() {\n', '  function _panelHasChanges() {\n    return false;\n', 'P3');

async function boot(browser, planted) {
  const pg = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    const bare = u.split('?')[0];
    if (planted && bare.endsWith('/app/app-collection.js')) return r.fulfill({ body: planted, contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(800);
  await pg.evaluate(() => {
    const PRE = 'Lionel Pre-War', PW = 'Lionel PW - Items';
    const mk = (n, v, t, desc, era, tab, id, yr, x) => Object.assign({ itemNum: n, variation: v, itemType: t, description: desc, _era: era, _tab: tab, rowId: id, yearProd: yr || '', roadName: '', gauge: 'O', varDesc: '' }, x || {});
    const box = mk('800', '', 'Boxcar', 'Box Car (O gauge)', 'prewar', PRE, 'BBBBBBBBBB', '1915-1926', { roadName: 'Lionel Lines' });
    const alco = mk('2343', '1', 'Diesel Locomotive', 'Santa Fe F3 A unit', 'pw', PW, 'DDDDDDDDDD', '1950');
    state.masterData = [box, alco];
    _rebuildMasterIndex();
    state.masterByItemAll = state.masterByItem; state.masterAllRows = state.masterData.slice(); state.masterByRowIdAll = state.masterByRowId;
    window._allIdxComplete = true;
    state.personalSheetId = 'SID'; window.accessToken = 'tok'; accessToken = 'tok';
    let row = 3;
    const pd = (n, v, era, inv, x) => Object.assign({ owned: true, itemNum: n, variation: v, era: era, manufacturer: 'Lionel', inventoryId: inv, row: row++, condition: '7' }, x || {});
    state.personalData = {
      // two copies of the SAME number, each in its own group — only H's group has a sheet
      // (and b below is a third No. 800 with no group: the group's sheet is not its sheet either)
      h: pd('800', '', 'prewar', 'INV-H', { masterRowId: 'BBBBBBBBBB', groupId: 'GRP-H' }),
      i: pd('800', '', 'prewar', 'INV-I', { masterRowId: 'BBBBBBBBBB', groupId: 'GRP-I' }),
      // a copy with no group and no sheet
      b: pd('800', '', 'prewar', 'INV-B', { masterRowId: 'BBBBBBBBBB', notes: 'original note' }),
      // a hand-entered copy with no group whose sheet was saved before groups (no group on the sheet)
      e: pd('SIGN-1', '', 'Manual', 'INV-E', { itemType: 'Accessory' }),
      // a copy whose group holds a sheet entered as its own row (800-IS)
      k: pd('800', '', 'prewar', 'INV-K', { masterRowId: 'BBBBBBBBBB', groupId: 'GRP-K' }),
      kis: pd('800-IS', '', 'prewar', 'INV-KIS', { groupId: 'GRP-K', itemType: 'Instruction Sheet' }),
      // a box row
      kbox: pd('800-BOX', '', 'prewar', 'INV-KBOX', { groupId: 'GRP-K', itemType: 'Box' }),
      // two copies of one number with NO group, and an old sheet saved with no group for that number
      m1: pd('SIGN-2', '', 'Manual', 'INV-M1', { itemType: 'Accessory' }),
      m2: pd('SIGN-2', '', 'Manual', 'INV-M2', { itemType: 'Accessory' }),
      // a copy with no inventory ID (an old row)
      n: pd('800', '', 'prewar', '', { masterRowId: 'BBBBBBBBBB', groupId: 'GRP-N' }),
      // an error copy
      x: pd('800', '', 'prewar', 'INV-X', { masterRowId: 'BBBBBBBBBB', isError: 'Yes', errorDesc: 'missing lettering' }),
    };
    // the app keys a collection by inventory ID (dashboard.js _openOwnedByInvId reads
    // personalData[inv] first) — re-key the stand-in the same way; window.__K maps the
    // short names this test uses to those keys
    window.__K = {};
    const _byInv = {};
    Object.keys(state.personalData).forEach(k => { const p = state.personalData[k]; const kk = p.inventoryId || ('row-' + p.row); window.__K[k] = kk; _byInv[kk] = p; });
    state.personalData = _byInv;
    state.isData = {
      'IS-H': { row: 5, sheetNum: 'SHEET-H1', linkedItem: '800', groupId: 'GRP-H', condition: 8 },
      'IS-E': { row: 6, sheetNum: 'SIGN-1-IS', linkedItem: 'SIGN-1', groupId: '', condition: 7 },
      'IS-S': { row: 7, sheetNum: 'SIGN-2-IS', linkedItem: 'SIGN-2', groupId: '', condition: 6 },
    };
    state.soldData = {}; state.wantData = state.wantData || {}; state.forSaleData = {};
    const F = PERSONAL_FIELD_INDEX; const invCol = personalColLetter('inventoryId');
    const sheetA = {}, sheetInv = {};
    Object.values(state.personalData).forEach(p => { sheetA[p.row] = p.itemNum; sheetInv[p.row] = p.inventoryId; });
    const last = Math.max(...Object.keys(sheetA).map(Number));
    window.__sheet = { puts: [], writes: [] };
    window.__rows = {};
    const colIdx = L => { let n = 0; for (const ch of String(L)) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
    window.fetch = async function (url, opts) {
      const u = String(url); const method = (opts && opts.method) || 'GET';
      const ok = b => ({ ok: true, status: 200, json: async () => b, text: async () => JSON.stringify(b) });
      if (/values:batchGet/.test(u)) {
        const ranges = [...u.matchAll(/ranges=([^&]+)/g)].map(m => decodeURIComponent(m[1]));
        return ok({ valueRanges: ranges.map(r => {
          if (/!A3:A$/.test(r)) { const v = []; for (let i = 3; i <= last; i++) v.push([sheetA[i] || '']); return { range: r, values: v }; }
          if (new RegExp('!' + invCol + '3:' + invCol + '$').test(r)) { const v = []; for (let i = 3; i <= last; i++) v.push([sheetInv[i] || '']); return { range: r, values: v }; }
          return { range: r, values: [] };
        }) });
      }
      if (/values:batchUpdate/.test(u) && method === 'POST') { window.__sheet.writes.push(JSON.parse(opts.body)); return ok({ totalUpdatedCells: 1 }); }
      const m = /\/values\/([^?]+)\?/.exec(u);
      if (m && method === 'GET') {
        const r = decodeURIComponent(m[1]); const rowN = Number((/!A(\d+)/.exec(r) || [])[1]);
        const own = Object.values(state.personalData).find(p => p.row === rowN);
        if (!window.__rows[rowN] && own && String(sheetA[rowN] || '') === String(own.itemNum || '') && String(sheetInv[rowN] || '') === String(own.inventoryId || '')) window.__rows[rowN] = rrRecordRow(own);
        if (window.__rows[rowN]) { const end = colIdx((/:([A-Z]+)\d+$/.exec(r) || [])[1] || 'A'); return ok({ values: [window.__rows[rowN].slice(0, end + 1)] }); }
        const cells = []; cells[0] = sheetA[rowN] || ''; cells[F.inventoryId] = sheetInv[rowN] || '';
        return ok({ values: [cells] });
      }
      if (m && method === 'PUT') {
        const r = decodeURIComponent(m[1]); const body = JSON.parse(opts.body);
        window.__sheet.puts.push({ range: r, body });
        const mm = /!([A-Z]+)(\d+)/.exec(r); const rowN = mm ? Number(mm[2]) : 0;
        if (window.__rows[rowN]) { const c0 = colIdx(mm[1]); (body.values[0] || []).forEach((v, k) => { window.__rows[rowN][c0 + k] = v; }); }
        return ok({ updatedCells: 1 });
      }
      return ok({});
    };
    window.showToast = function () {};
    // helpers the runs share
    window.__P = key => state.personalData[window.__K[key]];
    window.__idxOf = key => { const p = window.__P(key); const r = p.masterRowId ? state.masterData.findIndex(m => m.rowId === p.masterRowId) : -1; return r; };
    window.__open = key => { showItemPanel(window.__idxOf(key), window.__K[key], 'edit'); return document.getElementById('item-panel-overlay'); };
    window.__rows_ = () => Array.from(document.querySelectorAll('#item-panel-overlay #item-panel-fields-container > div'));
    window.__row = label => window.__rows_().find(d => d.firstChild && d.firstChild.textContent === label);
    window.__labels = () => window.__rows_().map(d => d.firstChild ? d.firstChild.textContent : '');
    window.__edit = (label, value) => {
      window.__row(label).querySelector('button').click();
      const el = window.__row(label).querySelector('select, textarea, input');
      el.value = value;
      Array.from(window.__row(label).querySelectorAll('button')).find(b => b.textContent === '✓').click();
    };
    window.__close = () => { const o = document.getElementById('item-panel-overlay'); if (o) o.remove(); };
    window.__detailSheetWord = key => {
      const p = window.__P(key);
      const c = document.getElementById('item-detail-content'); if (c) c.innerHTML = '';   // never read a page drawn before
      _openOwnedByInvId(p.inventoryId);   // the way the app opens a copy's page — by its inventory ID
      const lab = Array.from(document.querySelectorAll('#item-detail-content span')).find(el => el.textContent.trim() === 'Instruction Sheet' && el.nextElementSibling);
      return lab ? lab.nextElementSibling.textContent.trim() : null;
    };
  });
  return { pg, errs };
}

async function errorRun(browser, planted) {
  const { pg, errs } = await boot(browser, planted);
  const out = await pg.evaluate(async () => {
    const r = {}; const F = PERSONAL_FIELD_INDEX;
    window.__open('b');
    r.labels0 = window.__labels();
    r.val0 = window.__row('Error Item') ? window.__row('Error Item').querySelector('span').textContent : null;
    r.descHidden0 = !window.__row('Error Description');
    if (!window.__row('Error Item')) { window.__close(); return r; }
    window.__edit('Error Item', 'Yes');
    r.descShown = !!window.__row('Error Description');
    window.__edit('Error Description', 'upside-down lettering');
    window.__edit('Error Item', 'No');
    r.descHiddenAgain = !window.__row('Error Description');
    window.__edit('Error Item', 'Yes');
    Array.from(document.querySelectorAll('#item-panel-overlay button')).find(b => /Save All Changes/.test(b.textContent)).click();
    await new Promise(res => setTimeout(res, 700));
    const live = window.__P('b'); const sh = window.__rows[live.row];
    r.saved = { live: [live.isError, live.errorDesc], sheet: sh ? [sh[F.isError], sh[F.errorDesc]] : null, inv: sh ? sh[F.inventoryId] : null, closed: !document.getElementById('item-panel-overlay') };
    // E4: Yes → No keeps the words on the row
    window.__open('x');
    window.__edit('Error Item', 'No');
    Array.from(document.querySelectorAll('#item-panel-overlay button')).find(b => /Save All Changes/.test(b.textContent)).click();
    await new Promise(res => setTimeout(res, 700));
    const lx = window.__P('x'); const shx = window.__rows[lx.row];
    r.toNo = { live: [lx.isError, lx.errorDesc], sheet: shx ? [shx[F.isError], shx[F.errorDesc]] : null };
    // E5: the read-only "Error" line is gone (an error copy, edit and view)
    window.__open('x'); r.labelsX = window.__labels(); window.__close();
    return r;
  });
  await pg.close();
  return { out, errs };
}

async function sheetRun(browser, planted) {
  const { pg, errs } = await boot(browser, planted);
  const out = await pg.evaluate(async () => {
    const r = {};
    const word = key => { window.__open(key); const row = window.__row('Instruction Sheet'); const o = row ? { word: row.getAttribute('data-rr-panel-sheet'), btn: !!row.querySelector('#panel-add-sheet') } : null; window.__close(); return o; };
    r.b = word('b'); r.h = word('h'); r.i = word('i'); r.e = word('e'); r.k = word('k');
    // a box row: no line (opened without a catalog row, as a piece page does)
    showItemPanel(-1, window.__K.kbox, 'edit'); r.boxLabels = window.__labels(); window.__close();
    showItemPanel(-1, window.__K.kis, 'edit'); r.isLabels = window.__labels(); window.__close();
    // I4: nothing changed → the box closes and the sheet step opens for THIS copy
    const calls = []; const orig = window.rrAddPieceStart;
    window.rrAddPieceStart = function (inv, kind) { calls.push([inv, kind]); return Promise.resolve(); };
    window.__open('b');
    document.getElementById('panel-add-sheet').click();
    await new Promise(res => setTimeout(res, 150));
    r.clean = { calls: calls.slice(), closed: !document.getElementById('item-panel-overlay'), asked: !!document.getElementById('_ac-yes') };
    // I5: a typed change → it asks; Cancel keeps the typed value, nothing opens
    calls.length = 0;
    window.__open('b');
    window.__edit('Notes', 'typed but not saved');
    document.getElementById('panel-add-sheet').click();
    await new Promise(res => setTimeout(res, 150));
    r.dirtyAsked = !!document.getElementById('_ac-yes');
    if (r.dirtyAsked) document.getElementById('_ac-no').click();
    await new Promise(res => setTimeout(res, 100));
    const nr = window.__row('Notes');
    r.dirtyCancel = { calls: calls.slice(), open: !!document.getElementById('item-panel-overlay'), notes: nr ? nr.querySelector('span').textContent : null, live: window.__P('b').notes, btnBack: !!(document.getElementById('panel-add-sheet') && !document.getElementById('panel-add-sheet').disabled) };
    // ...and "Save and continue" saves, THEN opens the step
    if (document.getElementById('panel-add-sheet')) {
      document.getElementById('panel-add-sheet').click();
      await new Promise(res => setTimeout(res, 150));
      if (document.getElementById('_ac-yes')) document.getElementById('_ac-yes').click();
      await new Promise(res => setTimeout(res, 900));
    }
    r.dirtySave = { calls: calls.slice(), closed: !document.getElementById('item-panel-overlay'), live: window.__P('b').notes };
    window.__close();
    window.rrAddPieceStart = orig;
    return r;
  });
  await pg.close();
  return { out, errs };
}

async function edgeRun(browser, planted) {
  const { pg, errs } = await boot(browser, planted);
  const out = await pg.evaluate(async () => {
    const r = {};
    // S: two copies of SIGN-2 and one old group-less SIGN-2 sheet
    r.shared = ['m1', 'm2'].map(k => { const p = window.__P(k); return { has: rrCopyHasIS(p), offered: rrAddPieceMissing(p).some(pc => pc.kind === 'is') }; });
    // V: view mode draws the line without the button
    showItemPanel(window.__idxOf('b'), window.__K.b, 'view');
    const vr = window.__row('Instruction Sheet'); r.view = vr ? { word: vr.getAttribute('data-rr-panel-sheet'), btn: !!vr.querySelector('#panel-add-sheet') } : null; window.__close();
    // N: a copy with no inventory ID gets no button
    window.__open('n'); const nr = window.__row('Instruction Sheet'); r.noInv = nr ? { word: nr.getAttribute('data-rr-panel-sheet'), btn: !!nr.querySelector('#panel-add-sheet') } : null; window.__close();
    const calls = []; const origStart = window.rrAddPieceStart, origWrite = window.rrPersonalSafeWrite;
    window.rrAddPieceStart = function (inv, kind) { calls.push([inv, kind]); return Promise.resolve(); };
    // R: "Save and continue" on a save the sheet REFUSES → box open, nothing opened, button back
    window.rrPersonalSafeWrite = async function () { return false; };
    window.__open('b'); window.__edit('Notes', 'refused change');
    document.getElementById('panel-add-sheet').click(); await new Promise(res => setTimeout(res, 150));
    if (document.getElementById('_ac-yes')) document.getElementById('_ac-yes').click();
    await new Promise(res => setTimeout(res, 500));
    const btnR = document.getElementById('panel-add-sheet');
    r.refused = { calls: calls.slice(), open: !!document.getElementById('item-panel-overlay'), btnOk: !!(btnR && !btnR.disabled), live: window.__P('b').notes };
    window.__close();
    // C: the box closed with ✕ during "Saving…", then the save is refused → nothing opens
    calls.length = 0;
    let release; window.rrPersonalSafeWrite = function () { return new Promise(res => { release = () => res(false); }); };
    window.__open('b'); window.__edit('Notes', 'closed while saving');
    document.getElementById('panel-add-sheet').click(); await new Promise(res => setTimeout(res, 150));
    if (document.getElementById('_ac-yes')) document.getElementById('_ac-yes').click();
    await new Promise(res => setTimeout(res, 200));
    const x = document.getElementById('item-panel-close-btn'); if (x) x.click();
    if (release) release();
    await new Promise(res => setTimeout(res, 400));
    r.closedDuring = { calls: calls.slice(), live: window.__P('b').notes };
    // C2: closed with ✕ during "Saving…" and the save then LANDS → the sheet step still does not open
    calls.length = 0; release = null;
    window.rrPersonalSafeWrite = function () { return new Promise(res => { release = () => res(true); }); };
    window.__open('b'); window.__edit('Notes', 'landed after close');
    document.getElementById('panel-add-sheet').click(); await new Promise(res => setTimeout(res, 150));
    if (document.getElementById('_ac-yes')) document.getElementById('_ac-yes').click();
    await new Promise(res => setTimeout(res, 200));
    const x2 = document.getElementById('item-panel-close-btn'); if (x2) x2.click();
    if (release) release();
    await new Promise(res => setTimeout(res, 500));
    r.closedLanded = { calls: calls.slice() };
    window.rrAddPieceStart = origStart; window.rrPersonalSafeWrite = origWrite;
    return r;
  });
  await pg.close();
  return { out, errs };
}

async function agreeRun(browser, planted) {
  const { pg, errs } = await boot(browser, planted);
  const out = await pg.evaluate(() => {
    const r = { helper: {}, page: {}, addPiece: {}, panel: {} };
    ['h', 'i', 'b', 'e', 'k', 'x'].forEach(key => {
      const p = window.__P(key);
      r.helper[key] = rrCopyHasIS(p);
      r.addPiece[key] = !rrAddPieceMissing(p).some(pc => pc.kind === 'is');
      window.__open(key); const row = window.__row('Instruction Sheet'); r.panel[key] = row ? row.getAttribute('data-rr-panel-sheet') === 'yes' : null; window.__close();
      const w = window.__detailSheetWord(key); r.page[key] = w == null ? null : /Yes/.test(w);
    });
    // the Update Info box's list of sheets follows the same rule
    window.__open('i'); r.iListed = /SHEET-H1/.test(document.getElementById('item-panel-overlay').textContent); window.__close();
    window.__open('h'); r.hListed = /SHEET-H1/.test(document.getElementById('item-panel-overlay').textContent); window.__close();
    return r;
  });
  await pg.close();
  return { out, errs };
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});

  console.log('== E · Error Item ==');
  const e = await errorRun(browser, null); const eo = e.out;
  T('E0 no script error', e.errs.length === 0, e.errs);
  T('E1 Update Info lists Error Item for a normal copy, showing "No" when it is not an error', eo.labels0.includes('Error Item') && eo.val0 === 'No', { labels: eo.labels0, val: eo.val0 });
  T('E2 Error Description is hidden on No, shows on Yes, hides again on No', eo.descHidden0 && eo.descShown && eo.descHiddenAgain, eo);
  T('E3 Save writes Is Error = Yes and the description to THIS copy\'s row (by its inventory ID) and closes the box', eo.saved && eo.saved.live[0] === 'Yes' && eo.saved.live[1] === 'upside-down lettering' && eo.saved.sheet && eo.saved.sheet[0] === 'Yes' && eo.saved.sheet[1] === 'upside-down lettering' && eo.saved.inv === 'INV-B' && eo.saved.closed, eo.saved);
  T('E4 Yes → No saves No and keeps the words on the row (nothing typed is lost)', eo.toNo && eo.toNo.live[0] === 'No' && eo.toNo.live[1] === 'missing lettering' && eo.toNo.sheet && eo.toNo.sheet[0] === 'No' && eo.toNo.sheet[1] === 'missing lettering', eo.toNo);
  T('E5 the old read-only "Error" line is gone', eo.labelsX && !eo.labelsX.includes('Error') && eo.labelsX.includes('Error Item'), eo.labelsX);
  const p1 = await errorRun(browser, PLANT_P1());
  T('P1 PLANTED: no Error Item entry → E1 catches it', !p1.out.labels0.includes('Error Item'), p1.out.labels0);

  console.log('\n== I · the Instruction Sheet line ==');
  const s = await sheetRun(browser, null); const so = s.out;
  T('I0 no script error', s.errs.length === 0, s.errs);
  T('I1 a copy with no sheet: the line says No and carries the "Add instruction sheet" button', so.b && so.b.word === 'no' && so.b.btn, so.b);
  T('I2 a copy whose group has a sheet (a sheet record, or an 800-IS row in the group): Yes, no button', so.h && so.h.word === 'yes' && !so.h.btn && so.k && so.k.word === 'yes' && !so.k.btn, { h: so.h, k: so.k });
  T('I3 the line is never drawn on a box or a sheet row', !so.boxLabels.includes('Instruction Sheet') && !so.isLabels.includes('Instruction Sheet'), { box: so.boxLabels, is: so.isLabels });
  T('I4 nothing changed: the button closes the box and opens the sheet step for THIS copy (INV-B), without asking', so.clean.calls.length === 1 && so.clean.calls[0][0] === 'INV-B' && so.clean.calls[0][1] === 'is' && so.clean.closed && !so.clean.asked, so.clean);
  T('I5 a typed change: it asks first; Cancel keeps the box open with the typed note, opens nothing, writes nothing to the live copy', so.dirtyAsked && so.dirtyCancel.calls.length === 0 && so.dirtyCancel.open && so.dirtyCancel.notes === 'typed but not saved' && so.dirtyCancel.live === 'original note' && so.dirtyCancel.btnBack, { asked: so.dirtyAsked, c: so.dirtyCancel });
  T('I6 ...and "Save and continue" saves the note FIRST, then opens the sheet step for THIS copy', so.dirtySave.live === 'typed but not saved' && so.dirtySave.closed && so.dirtySave.calls.length === 1 && so.dirtySave.calls[0][0] === 'INV-B', so.dirtySave);
  const p3 = await sheetRun(browser, PLANT_P3());
  T('P3 PLANTED: the button skips the question → I5 catches it (the typed note is thrown away)', !p3.out.dirtyAsked, { asked: p3.out.dirtyAsked });

  console.log('\n== H · one answer ==');
  const a = await agreeRun(browser, null); const ao = a.out;
  T('H0 no script error', a.errs.length === 0, a.errs);
  T('H1 two copies of No. 800 in different groups: only the one whose group holds the sheet says Yes (helper, item page, Update Info)', ao.helper.h === true && ao.helper.i === false && ao.page.h === true && ao.page.i === false && ao.panel.h === true && ao.panel.i === false, { helper: ao.helper, page: ao.page, panel: ao.panel });
  T('H2 an old sheet saved with no group still counts for its copy (SIGN-1)', ao.helper.e === true && ao.page.e === true && ao.panel.e === true, { e: [ao.helper.e, ao.page.e, ao.panel.e] });
  const keys = ['h', 'i', 'b', 'e', 'k', 'x'];
  T('H3 on six copies the item page, the Update Info box and Add a Piece all give the helper\'s answer', keys.every(k => ao.page[k] === ao.helper[k] && ao.panel[k] === ao.helper[k] && ao.addPiece[k] === ao.helper[k]), ao);
  T('H4 the box\'s list of sheets: SHEET-H1 is listed for its own copy only', ao.hListed && !ao.iListed, { h: ao.hListed, i: ao.iListed });
  const p2 = await agreeRun(browser, PLANT_P2());
  T('P2 PLANTED: the old number-only item-page match → the second copy borrows the sheet (H1 catches it)', p2.out.page.i === true, p2.out.page);

  console.log('\n== S · edges (review 2026-11-29) ==');
  const g = await edgeRun(browser, null); const go = g.out;
  T('S0 no script error', g.errs.length === 0, g.errs);
  T('S1 two copies of one number + an old sheet with no group: it counts for NEITHER, and Add a Piece still offers a sheet on both', go.shared.every(x => x.has === false && x.offered === true), go.shared);
  T('S2 view mode: the line says No with no button (the button is an edit)', go.view && go.view.word === 'no' && !go.view.btn, go.view);
  T('S3 a copy with no inventory ID: no button (the step would be aimed at another copy)', go.noInv && go.noInv.word === 'no' && !go.noInv.btn, go.noInv);
  T('S4 "Save and continue" on a REFUSED save: the box stays open, nothing opens, the button works again, the live copy is unchanged', go.refused.calls.length === 0 && go.refused.open && go.refused.btnOk && go.refused.live === 'original note', go.refused);
  T('S5 the box closed with ✕ during "Saving…" and the save then refused: the sheet step does NOT open', go.closedDuring.calls.length === 0 && go.closedDuring.live === 'original note', go.closedDuring);
  T('S6 the box closed with ✕ during "Saving…" and the save then LANDED: the sheet step does not open (he chose to leave)', go.closedLanded.calls.length === 0, go.closedLanded);
  const p4 = await edgeRun(browser, PLANT_P4());
  T('P4 PLANTED: an old group-less sheet counted for every copy of its number → S1 catches it', !p4.out.shared.every(x => x.has === false && x.offered === true), p4.out.shared);

  const p5 = await edgeRun(browser, PLANT_P5());
  T('P5 PLANTED: "landed" judged by the box being closed → S5 catches it (the step opens after a refused save)', p5.out.closedDuring.calls.length === 1, p5.out.closedDuring);

  await browser.close();
  console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e.stack || e)); process.exit(1); });
