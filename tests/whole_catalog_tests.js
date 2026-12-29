#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════
// "SEARCH THE COMPLETE CATALOG" ON THE ADD SCREEN (addcollect2)   (real Chromium, the REAL app)
// 2026-12-28. Hand-test T-2026-12-21-02 step 6 FAILED: with What I Collect = O
// only, an Atlas HO number (10005152) said "No item found" — the app loads only
// the collected lines. [stated] Brad 2026-12-28 17:38 AST "No, let do item not
// found in the scales you collect, search the complete master catalog?" → "Yes"
// (replacing the 17:35 AST pop-up idea); the plan → 18:22 AST "Yes".
//
//   A  O lines loaded, an Atlas HO number typed: the nothing-found box offers
//      "Not in the scales you collect — search the complete Master Catalog?" + button;
//      nothing is read from the sheet until it is pressed
//   B  pressed: the row shows with its maker · scale tag; the reads were ONE header
//      read, ONE single-column read per tab, then ONLY the matching row; a row that
//      merely CONTAINS the digits (110005152) is not offered; state.masterData unchanged
//   C  picking it loads that one line (_ensureEraLoaded) and the add's row is the
//      loaded copy (same Row ID, in state.masterData)
//   D  a number found on a collected line (1001): the list has a small "Not it?
//      Search the complete catalog" link; pressed, the other line's 1001 joins
//      the list — and no header or column is read again (kept for the session)
//   E  a number nowhere: "… is not in the complete Master Catalog either"
//   F  a failed read says so (never "not found") and the button stays
//   G  no offer when every line is loaded, or in one-era mode
//   W  the words live only in config.js (RR_ADD_FILTERS whole*)
//   I  a loaded number ONE filter hides: "Show it" and no offer; another maker picked: the offer stays (review #2)
//   L  a passing failure on a tab: "could not be searched", never "not found"; again → found (round 2)
//   J  one tab the master refuses does not stop the search                       (review #5)
//   K  the dash twin K-675402 → K675402                                           (review #6)
//   H  a double tap picks once; a number changed while the line loads drops it   (review #1)
//   P  planted offenders: the offer switched off turns A red; a "contains" match
//      turns B red; picking without loading the line turns C red; no double-tap
//      guard turns H1 red; no "same add, same number" check turns H2 red
// ═══════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  whole_catalog_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function ok(n, cond, extra) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (extra || ''))); cond ? pass++ : fail++; }
function read(f) { return fs.readFileSync(path.join(APP, f), 'utf8'); }
function plant(src, from, to, label) {
  if (src.indexOf(from) < 0) throw new Error('planted offender "' + label + '" no longer matches the source — update the test');
  return src.replace(from, to);
}

async function openApp(browser, served) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await ctx.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://') && !u.startsWith('about:')) return r.abort();
    const name = u.split('?')[0].split('/').pop();
    if (served && served[name] != null) return r.fulfill({ body: served[name], contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(700);
  return { ctx, pg, errs };
}

async function scenario(pg, only) {
  return pg.evaluate(async (only) => {
    const R = { errs: [] };
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    try {
      const W = RR_ADD_FILTERS;
      R.W = { ask: W.wholeAsk, btn: W.wholeBtn, none: W.wholeNone, fail: W.wholeFail, more: W.wholeMore, partial: W.wholePartial };
      // a header row the app's own header reader accepts, in MASTER_COL_SPEC order
      const HDR = MASTER_COL_SPEC.map(s => s[2][0]);
      const COL = {}; MASTER_COL_SPEC.forEach((s, i) => { COL[s[0]] = i; });
      const mk = (o) => { const r = HDR.map(() => ''); Object.keys(o).forEach(k => { if (COL[k] != null) r[COL[k]] = o[k]; }); return r; };
      const atlasHo = ERA_TABS.atlas_ho && ERA_TABS.atlas_ho.items;
      R.atlasHo = atlasHo;
      const SHEET = {};
      SHEET[atlasHo] = [HDR,
        mk({ itemNum: '10004627', itemType: 'Boxcar', roadName: 'Erie', description: 'HO boxcar A', rowId: 'AHOA1' }),
        mk({ itemNum: '10005152', itemType: 'Hopper', roadName: 'Reading', description: 'HO hopper B', rowId: 'AHOB2' }),
        mk({ itemNum: '110005152', itemType: 'Tank Car', roadName: 'Shell', description: 'contains-only row', rowId: 'AHOC3' }),
        mk({ itemNum: '1001', itemType: 'Boxcar', roadName: 'NYC', description: 'Atlas HO 1001 boxcar', rowId: 'AHOD4' }),
        mk({ itemNum: 'K675402', itemType: 'Vat Car', roadName: 'Vlasic', description: 'dash twin row', rowId: 'AHOE5' })];
      const LOG = []; let FAIL = false, BAD = '', SLOW = 0, BLIP = '';
      const colIdx = (L) => { let n = 0; for (const ch of L) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
      window.sheetsBatchGet = async (id, ranges) => {
        LOG.push(ranges.slice());
        if (FAIL) throw new Error('Sheets batchGet failed (503)');
        if (BAD && ranges.some(rg => rg.indexOf(BAD + '!') === 0)) throw new Error('Sheets batchGet failed (400): Unable to parse range: ' + BAD);
        if (BLIP && ranges.some(rg => rg.indexOf(BLIP + '!') === 0)) throw new Error('Sheets batchGet failed (503)');
        if (SLOW && ranges.some(rg => /!A1:[A-Z]+$/.test(rg))) await new Promise(r => setTimeout(r, SLOW));
        return { valueRanges: ranges.map(rg => {
          const bang = rg.lastIndexOf('!'); const tab = rg.slice(0, bang), a1 = rg.slice(bang + 1);
          const t = SHEET[tab]; if (!t) return { range: rg, values: [] };
          let m;
          if ((m = a1.match(/^A(\d+):[A-Z]+(\d+)$/))) { const r0 = +m[1]; return { range: rg, values: t[r0 - 1] ? [t[r0 - 1]] : [] }; }
          if ((m = a1.match(/^([A-Z]+)2:([A-Z]+)$/)) && m[1] === m[2]) { const c = colIdx(m[1]); return { range: rg, values: t.slice(1).map(r => [r[c]]) }; }
          if (/^A1:[A-Z]+$/.test(a1)) return { range: rg, values: t.slice() };
          return { range: rg, values: [] };
        }) };
      };
      window.idbGet = async () => null; window.idbSet = async () => {};
      const LOADED = [
        { itemNum: '2343', variation: '', itemType: 'Diesel Locomotive', description: 'Santa Fe F3', roadName: 'Santa Fe', yearProd: '1950', _era: 'pw', _tab: 'Lionel PW - Items', gauge: 'O', rowId: 'PW2343' },
        { itemNum: '1001', variation: '', itemType: 'Accessory', description: 'Lionel 1001 thing', roadName: '', yearProd: '1950', _era: 'pw', _tab: 'Lionel PW - Items', gauge: 'O', rowId: 'PW1001' },
        { itemNum: '30-1001', variation: '', itemType: 'Boxcar', description: 'MTH boxcar', roadName: 'NYC', yearProd: '2005', _era: 'mth_o', _tab: 'MTH O', gauge: 'O', rowId: 'MTH1' }];
      const reset = () => { state.masterData = LOADED.map(r => Object.assign({}, r)); _rebuildMasterIndex(); };
      reset();
      state.personalData = {}; state.isData = {}; state.personalSheetId = 'SHEET'; state.masterSheetId = 'MASTER'; _currentEra = 'all';
      state.user = { name: 'Brad', email: 'brad@example.com' };
      window.buildDashboard = () => {}; window.renderBrowse = () => {}; window.loadPersonalData = async () => {};
      window.showToast = () => {}; window.rrMaybeShowAddHelp = () => {}; window.buildPartnerMap = () => {};
      window._getAllErasMasterForSearch = async () => {}; window._allErasSearchCache = null;
      var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
      document.getElementById('app').classList.add('active');
      try { localStorage.setItem('lv_add_mfr', ''); localStorage.setItem('lv_add_era', ''); localStorage.removeItem('lv_add_scale'); } catch (e) {}
      const stepType = () => (wizard.steps[wizard.step] || {}).type;
      await openWizard('collection'); wizard.data._era = 'all'; await sleep(150);
      for (let k = 0; k < 4 && stepType() !== 'itemNumGrouping'; k++) { await wizardNext(); await sleep(120); }
      const type = async (num) => { const i = document.getElementById('wiz-input'); i.value = num; i.dispatchEvent(new Event('input', { bubbles: true })); await sleep(300); };
      const box = () => document.getElementById('wiz-suggestions');
      const rowNums = () => Array.from(box().querySelectorAll('[data-idx]')).map(r => (r.querySelector('span') || {}).textContent);
      const press = async () => { const b = box().querySelector('[data-nf-btn="whole"]'); if (!b) return false; b.click(); await sleep(400); return true; };
      // A
      await type('10005152');
      R.A = { text: box().textContent, hasBtn: !!box().querySelector('button[data-nf-btn="whole"]'), rows: rowNums(), reads: LOG.length };
      if (only === 'A') return R;
      // B
      const mdLen = state.masterData.length;
      R.B = { pressed: await press() };
      R.B.rows = rowNums(); R.B.text = box().textContent; R.B.reads = LOG.map(x => x.slice());
      R.B.mdSame = state.masterData.length === mdLen;
      const tagRow = Array.from(box().querySelectorAll('[data-idx]')).find(r => /10005152/.test(r.textContent));
      R.B.tag = tagRow ? tagRow.textContent : '';
      if (only === 'B') return R;
      // C
      if (tagRow) { tagRow.click(); await sleep(600); }
      const mi = wizard.matchedItem;
      R.C = { rowId: mi && mi.rowId, whole: !!(mi && mi._rrWhole), inMaster: !!(mi && state.masterData.indexOf(mi) >= 0),
        lineLoaded: state.masterData.some(m => m._era === 'atlas_ho') };
      if (only === 'C') return R;
      // D — back to the number step on a fresh add, the atlas_ho line unloaded again
      _doCloseWizard(); reset(); for (const k in _wizWhole) delete _wizWhole[k];
      await openWizard('collection'); wizard.data._era = 'all'; await sleep(150);
      for (let k = 0; k < 4 && stepType() !== 'itemNumGrouping'; k++) { await wizardNext(); await sleep(120); }
      const before = LOG.length;
      await type('1001');
      R.D = { rows1: rowNums(), link: (box().querySelector('[data-nf-btn="whole"]') || {}).textContent || '' };
      await press();
      R.D.rows2 = rowNums(); R.D.newReads = LOG.slice(before).map(x => x.slice());
      R.D.linkAfter = !!box().querySelector('[data-nf-btn="whole"]');
      // E
      await type('99999'); await press();
      R.E = { text: box().textContent };
      // F
      for (const k in _rrWholeCols) delete _rrWholeCols[k];   // a fresh session: the header and column reads happen again
      FAIL = true; await type('77777'); await press();
      R.F = { text: box().textContent, btnAgain: !!box().querySelector('button[data-nf-btn="whole"]:not([disabled])') };
      FAIL = false;
      // G — every line loaded / one-era mode
      const all = (REAL_ERA_IDS || []).map((e, i) => ({ itemNum: 'Z' + i, variation: '', itemType: 'Boxcar', description: 'x', roadName: '', _era: e, _tab: 'T' + i, rowId: 'G' + i }));
      state.masterData = all; _rebuildMasterIndex();
      await type('55555');
      R.G1 = { hasLine: !!box().querySelector('[data-nf-line="whole"]') };
      reset(); _currentEra = 'pw';
      R.G2 = { offered: _wizWholeOffered('55555') };
      _currentEra = 'all';
      // I — a loaded number ONE filter hides ("Show it"): no complete-catalog offer beside it
      const setSel = (id, v) => { const el = document.getElementById(id); if (!el) return false; el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); return true; };
      setSel('wiz-search-type', 'Boxcar'); await sleep(150);
      R.I = { html: _wizNothingFoundHtml('2343'), showIt: W.showItBtn };
      setSel('wiz-search-type', ''); await sleep(150);
      // I2 — another maker picked (Atlas) for a number a loaded line has (1001): the offer stays
      delete _wizWhole['1001'];   // D searched 1001 already — ask afresh
      R.I2 = { set: setSel('wiz-search-mfr', 'Atlas') };
      await sleep(150);
      R.I2.html = _wizNothingFoundHtml('1001');
      setSel('wiz-search-mfr', ''); await sleep(150);
      // J — one tab the master refuses does not stop the search (review #5)
      for (const k in _rrWholeCols) delete _rrWholeCols[k]; for (const k in _wizWhole) delete _wizWhole[k];
      const others = rrWholeCatalogTabs().map(x => x.tab).filter(t => t !== atlasHo);
      BAD = others[0] || '';
      await type('10004627'); await press();
      R.J = { bad: BAD, rows: rowNums(), text: box().textContent };
      BAD = '';
      // L — a passing failure on one tab (503): the result is partial, never "not in the complete catalog"; asking again finishes it
      for (const k in _rrWholeCols) delete _rrWholeCols[k]; for (const k in _wizWhole) delete _wizWhole[k];
      BLIP = atlasHo; await type('10005152'); await press();
      R.L = { text: box().textContent, rows: rowNums(), btn: !!box().querySelector('button[data-nf-btn="whole"]:not([disabled])') };
      BLIP = ''; await press();
      R.L.rows2 = rowNums();
      // K — the dash twin (review #6)
      await type('K-675402'); await press();
      R.K = { rows: rowNums() };
      // H — a double tap and a changed number while the line loads (review #1)
      reset(); for (const k in _wizWhole) delete _wizWhole[k];
      let picks = 0; const realSel = window.selectSuggestion;
      window.selectSuggestion = function () { picks++; return realSel.apply(this, arguments); };
      SLOW = 500;
      await type('10005152'); await press();
      let hr = Array.from(box().querySelectorAll('[data-idx]')).find(r => /10005152/.test(r.textContent));
      const loadsBefore = LOG.filter(x => x.some(rg => /!A1:[A-Z]+$/.test(rg))).length;
      if (hr) { hr.click(); hr.click(); }
      await sleep(900);
      R.H1 = { picks: picks, rowId: wizard.matchedItem && wizard.matchedItem.rowId, loads: LOG.filter(x => x.some(rg => /!A1:[A-Z]+$/.test(rg))).length - loadsBefore };
      // second: type another number while it loads → the late pick is dropped
      _doCloseWizard(); reset(); picks = 0;
      await openWizard('collection'); wizard.data._era = 'all'; await sleep(150);
      for (let k = 0; k < 4 && stepType() !== 'itemNumGrouping'; k++) { await wizardNext(); await sleep(120); }
      await type('10005152'); await press();
      hr = Array.from(box().querySelectorAll('[data-idx]')).find(r => /10005152/.test(r.textContent));
      if (hr) hr.click();
      await sleep(100); await type('2343');
      await sleep(900);
      R.H2 = { picks: picks, item: wizard.data.itemNum, matched: wizard.matchedItem && wizard.matchedItem.rowId };
      SLOW = 0; window.selectSuggestion = realSel;
    } catch (e) { R.errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]); }
    return R;
  }, only || '');
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';   // the house browser path (browser_launch_path_tests A2)
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const real = await openApp(browser);
  const R = await scenario(real.pg);
  await real.ctx.close();
  ok('setup  no page errors', real.errs.length === 0 && R.errs.length === 0, JSON.stringify(real.errs.concat(R.errs)));
  ok('setup  the Atlas HO line has a tab name', !!R.atlasHo, R.atlasHo);
  const W = R.W || {};
  ok('A1  nothing found: the box offers the complete Master Catalog', R.A && R.A.hasBtn && R.A.text.indexOf(W.ask) >= 0 && R.A.text.indexOf(W.btn) >= 0, R.A && R.A.text);
  ok('A2  nothing is read before the button is pressed', R.A && R.A.reads === 0, R.A && R.A.reads);
  ok('B1  pressed: the Atlas HO row is listed', R.B && R.B.rows.indexOf('10005152') >= 0, JSON.stringify(R.B && R.B.rows));
  ok('B2  a row that only CONTAINS the digits is not offered', R.B && R.B.rows.indexOf('110005152') < 0, JSON.stringify(R.B && R.B.rows));
  ok('B3  the row carries its maker and scale', R.B && /atlas/i.test(R.B.tag) && /HO/.test(R.B.tag), R.B && R.B.tag);
  const rd = (R.B && R.B.reads) || [];
  const flat = rd.reduce((a, x) => a.concat(x), []);
  ok('B4  reads: one header read, one column read, one row read', rd.length === 3, JSON.stringify(rd).slice(0, 300));
  ok('B5  the column read is ONE column per tab (X2:X), never a whole tab', rd[1] && rd[1].every(r => /![A-Z]+2:[A-Z]+$/.test(r) && r.split('!')[1].split(':')[0].replace('2', '') === r.split(':')[1]), JSON.stringify(rd[1] || []).slice(0, 200));
  ok('B6  only the matching row is read', rd[2] && rd[2].length === 1 && /!A3:[A-Z]+3$/.test(rd[2][0]), JSON.stringify(rd[2]));
  ok('B7  no whole tab read (A1:AD with no row number)', !flat.some(r => /!A1:[A-Z]+$/.test(r)), JSON.stringify(flat).slice(0, 200));
  ok('B8  state.masterData unchanged by the search', R.B && R.B.mdSame);
  ok('C1  picked: the line is loaded', R.C && R.C.lineLoaded, JSON.stringify(R.C));
  ok('C2  the add\'s row is the loaded copy, same Row ID', R.C && R.C.rowId === 'AHOB2' && !R.C.whole && R.C.inMaster, JSON.stringify(R.C));
  ok('D1  1001 on a collected line: the list has the "Not it?" link', R.D && R.D.rows1.indexOf('1001') >= 0 && R.D.link === W.more, JSON.stringify(R.D));
  ok('D2  pressed: the Atlas HO 1001 joins the list', R.D && R.D.rows2.filter(n => n === '1001').length >= 2, JSON.stringify(R.D && R.D.rows2));
  ok('D3  no header or column read again — only the matching row', R.D && R.D.newReads.length === 1 && R.D.newReads[0].length === 1, JSON.stringify(R.D && R.D.newReads));
  ok('D4  the link goes once it has answered', R.D && !R.D.linkAfter);
  ok('E1  a number nowhere: "not in the complete Master Catalog either"', R.E && R.E.text.indexOf(W.none.replace('{num}', '99999')) >= 0, R.E && R.E.text);
  ok('F1  a failed read says so', R.F && R.F.text.indexOf(W.fail) >= 0 && R.F.text.indexOf(W.none.replace('{num}', '77777')) < 0, R.F && R.F.text);
  ok('F2  …and the button is there to try again', R.F && R.F.btnAgain);
  ok('G1  every line loaded: no offer', R.G1 && !R.G1.hasLine);
  ok('G2  one-era mode: no offer', R.G2 && R.G2.offered === false);
  ok('I1  a loaded number ONE filter hides: "Show it", no complete-catalog offer', R.I && R.I.html.indexOf(W.ask) < 0 && R.I.html.indexOf(R.I.showIt) >= 0, R.I && R.I.html.slice(0, 200));
  ok('I2  another maker picked: the offer stays', R.I2 && R.I2.set && R.I2.html.indexOf(W.ask) >= 0, R.I2 && String(R.I2.html).slice(0, 300));
  ok('L1  a passing failure (503): "could not search", never "not in either"', R.L && (R.L.text.indexOf(W.partial) >= 0 || R.L.text.indexOf(W.fail) >= 0) && R.L.text.indexOf(W.none.replace('{num}', '10005152')) < 0 && R.L.btn, JSON.stringify(R.L).slice(0, 300));
  ok('L2  asked again, it finds the row', R.L && R.L.rows2.indexOf('10005152') >= 0, JSON.stringify(R.L && R.L.rows2));
  ok('J1  one refused tab does not stop the search', R.J && !!R.J.bad && R.J.rows.indexOf('10004627') >= 0 && R.J.text.indexOf(W.fail) < 0, JSON.stringify(R.J).slice(0, 300));
  ok('K1  the dash twin is found (K-675402 → K675402)', R.K && R.K.rows.indexOf('K675402') >= 0, JSON.stringify(R.K));
  ok('H1  a double tap picks once and loads the line once', R.H1 && R.H1.picks === 1 && R.H1.loads === 1 && R.H1.rowId === 'AHOB2', JSON.stringify(R.H1));
  ok('H2  a number changed while the line loads: the late pick is dropped', R.H2 && R.H2.picks === 0 && R.H2.matched !== 'AHOB2', JSON.stringify(R.H2));
  // W — the words live only in config.js
  const ws = read('wizard-suggestions.js'), ad = read('app-data.js');
  ['search the complete Master Catalog', 'Search the complete catalog', 'not in the complete Master Catalog', 'Not it?'].forEach(p => {
    ok('W  "' + p + '" is not typed in wizard-suggestions.js / app-data.js', ws.indexOf(p) < 0 && ad.indexOf(p) < 0);
  });
  // P — planted offenders
  const P1 = await openApp(browser, { 'wizard-suggestions.js': plant(ws, 'function _wizWholeOffered(num) {\n  try {', 'function _wizWholeOffered(num) {\n  return false; try {', 'offer off') });
  const R1 = await scenario(P1.pg, 'A'); await P1.ctx.close();
  ok('P1  the offer switched off turns A1 red', !(R1.A && R1.A.hasBtn));
  const P2 = await openApp(browser, { 'app-data.js': plant(ad, "  if (!v) return false;\n  return (typeof rrNumSameAsTyped", "  if (!v) return false;\n  if (v.toLowerCase().indexOf(lc) >= 0) return true;\n  return (typeof rrNumSameAsTyped", 'contains match') });
  const R2 = await scenario(P2.pg, 'B'); await P2.ctx.close();
  ok('P2  a "contains" match turns B2 red', R2.B && R2.B.rows.indexOf('110005152') >= 0, JSON.stringify(R2.B && R2.B.rows));
  const P3 = await openApp(browser, { 'wizard-suggestions.js': plant(ws, "if (row._era && typeof _ensureEraLoaded === 'function') await _ensureEraLoaded(row._era);", '', 'no line load') });
  const R3 = await scenario(P3.pg, 'C'); await P3.ctx.close();
  ok('P3  picking without loading the line turns C red', R3.C && !(R3.C.lineLoaded && R3.C.inMaster && !R3.C.whole), JSON.stringify(R3.C));
  const P4 = await openApp(browser, { 'wizard-suggestions.js': plant(ws, "if (!row || _wizWholePicking) return;", "if (!row) return;", 'no double-tap guard') });
  const R4 = await scenario(P4.pg); await P4.ctx.close();
  ok('P4  no double-tap guard turns H1 red (the line is loaded twice)', !(R4.H1 && R4.H1.picks === 1 && R4.H1.loads === 1), JSON.stringify(R4.H1));
  const P5 = await openApp(browser, { 'wizard-suggestions.js': plant(ws, "if (!picked || typeof wizard === 'undefined' || wizard !== wz || wizard.step !== stepAt || keyNow !== keyAt || wizard.matchedItem !== miAt) return;", "if (!picked) return;", 'no staleness check') });
  const R5 = await scenario(P5.pg); await P5.ctx.close();
  ok('P5  no "same add, same number" check turns H2 red', !(R5.H2 && R5.H2.picks === 0), JSON.stringify(R5.H2));
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + e.message); process.exit(1); });
