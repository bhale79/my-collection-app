#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// ROAD NAMES + DUPLICATE — roadnames, 2026-11-29   (real Chromium, the REAL app,
// a stand-in Sheets)
//
// PLAN_2026-11-29_ROAD_NAMES_AND_DUPLICATE.md ([stated] Brad 13:13 CT plan, 13:16 CT
// "yes, he can edit them later if he desires" (purchase details carry over), 13:20 CT
// "go ahead with the build"). Customer Paul Harris: Road Name should be a pick list
// he can add to ("tired of typing 'GTW/Grand Trunk Western' over and over"), it
// should be editable, and a way to ADD A DUPLICATE then change the Road Number.
//
// The world: Paul's hand-entered Walthers boxcars (GTW ×3 — one spelled with odd
// case/spacing — and a CN car), a Want-list Soo Line car, his catalog Atlas car
// (Row ID ATLSATLS01, whose number 9001 / var 1 Lionel ALSO uses — LIONLIONLI), its
// box, a sold copy; catalog rows: Atlas O (Grand Trunk Western, Pennsylvania),
// Lionel MPC (New York Central).
//
// R  THE road-name list (app.js rrRoadNameChoices): his own first, most-used first;
//    case/space twins once; then the named maker's catalog spellings; never another
//    maker's; no maker → his own only; this item's own value always kept
// A  the Add steps' hand-entry Road Name box offers exactly that list; a new road
//    name is saved as typed and offered from then on
// U  Update Info: a hand-entered item shows Road Name with the same list; Save
//    writes ONLY that column; a catalog item's Update Info has no Road Name line
// D  Duplicate: on the item page and in the tap menu (not on a box row, not on a
//    copy not owned); a hand copy opens the hand-entry steps on Describe, filled
//    in (maker, type, sub type, road name, description, scale, year + condition,
//    box, price, est. worth, date, bought from, location, notes), Road Number
//    empty with the cursor in it and the "Copied from" line; nothing that belongs
//    to the one piece rides along; Save makes a NEW row (new inventory number) and
//    leaves the original untouched; a catalog copy opens on its OWN row (Row ID —
//    not the Lionel twin); a no-number item stays no-number; a double press opens once
// X  planted offenders — each turns a named check red
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  road_names_duplicate_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + String(JSON.stringify(detail === undefined ? null : detail)).slice(0, 900))); cond ? pass++ : fail++; }

function plant(file, from, to) {
  const s = fs.readFileSync(path.join(APP, file), 'utf8');
  if (s.split(from).length !== 2) throw new Error('planted ' + file + ': the anchor moved (' + from.slice(0, 70) + '); update this test');
  return { file: file, body: s.replace(from, to) };
}
function plantAll(file, pairs) {
  let s = fs.readFileSync(path.join(APP, file), 'utf8');
  pairs.forEach(([from, to]) => {
    if (s.split(from).length !== 2) throw new Error('planted ' + file + ': the anchor moved (' + from.slice(0, 70) + '); update this test');
    s = s.replace(from, to);
  });
  return { file: file, body: s };
}
const PLANTS = {
  // the old bare Road Name box (no suggestions)
  bareBox: () => plant('wizard.js', "autocomplete=\"off\"' + _roadDl.attr + ' value=", "autocomplete=\"off\"' + '' + ' value="),
  // Road Name in Update Info only while coming off the catalog again
  hiddenRoad: () => plant('app-collection.js', "return (_handNow() && !_isPieceNow()) || _ownCan(); } },", "return !!pd._toOwn && !_isPieceNow(); } },"),
  // every maker's catalog road names offered
  wholeCatalog: () => plant('app.js', "Object.keys(by).forEach(function (b) { if (rrMakerSame(b, m)) cat = cat.concat(by[b].list); });", "Object.keys(by).forEach(function (b) { if (true) cat = cat.concat(by[b].list); });"),
  // his own road names not offered (catalog only)
  noOwn: () => plant('app.js', "    .forEach(function (k) { add(spell[k]); });\n", "    .forEach(function (k) { void k; });\n"),
  // twins kept (no case/space folding)
  twins: () => plantAll('app.js', [
    ["var s = String((rec && rec.roadName) || '').trim().replace(/\\s+/g, ' ');\n      if (!s) return;\n      var k = s.toLowerCase();",
     "var s = String((rec && rec.roadName) || '');\n      if (!s) return;\n      var k = s;"],
    ["function add(v) { var s = String(v == null ? '' : v).trim().replace(/\\s+/g, ' '); if (!s) return; var k = s.toLowerCase();",
     "function add(v) { var s = String(v == null ? '' : v); if (!s) return; var k = s;"]]),
  // Duplicate copies the record itself instead of going through the Add save
  ownWrite: () => plant('app-collection.js', "    await openWizard('collection');\n    if (typeof wizard === 'undefined'",
    "    state.personalData['dup-' + Date.now()] = Object.assign({}, pd); return;\n    if (typeof wizard === 'undefined'"),
  // the inventory number carried over
  invCarried: () => plant('app-collection.js', "Object.assign(wizard.data, data, { _dupFromNum: fromNum, _dupFromInv: String(pd.inventoryId || '') });",
    "Object.assign(wizard.data, data, { _dupFromNum: fromNum, _dupFromInv: String(pd.inventoryId || ''), _existingInventoryId: String(pd.inventoryId || '') });"),
  // the photos carried over
  photoCarried: () => plant('app-collection.js', "manualBoxCond: s(pd.hasBox) === 'Yes' ? s(pd.boxCond) : '', manualNotes: cleaned.notes,",
    "manualBoxCond: s(pd.hasBox) === 'Yes' ? s(pd.boxCond) : '', manualNotes: cleaned.notes, manualPhotos: { 'PHOTO-1': s(pd.photoItem) },"),
  // the road number carried over
  roadNumCarried: () => plant('app-collection.js', "manualRoadNumber: '', manualGauge:", "manualRoadNumber: s(pd.roadNumber), manualGauge:"),
  // purchase details dropped
  noPurchase: () => plant('app-collection.js', "datePurchased: s(pd.datePurchased), purchasedFrom: s(pd.purchasedFrom), priceItem: s(pd.priceItem),", "datePurchased: '', purchasedFrom: '', priceItem: '',"),
  // a catalog copy looked up by its number alone
  byNumber: () => plant('app-collection.js', "var row = hand ? null : rrCopyCatalogRow(pd);", "var row = hand ? null : findMaster(pd.itemNum, pd.variation || '');"),
  // the double-press guard gone
  noGuard: () => plant('app-collection.js', "  if (_rrDupBusy) return;   // one Duplicate at a time (stability rule 4)\n", ''),
  // a no-number item duplicated with its made-up name as a typed number
  noNumLost: () => plant('app-collection.js', "manualItemNum: noNum ? '' : s(pd.itemNum),", "manualItemNum: s(pd.itemNum),"),
  // Sub Type dropped when Track Sub Types is off (the switched-off values not kept)
  subTypeLost: () => plant('wizard-save.js', "    if (d && Array.isArray(d._dupKeep)) {", "    if (false && d && Array.isArray(d._dupKeep)) {"),
  // the custom name not carried
  noCustomName: () => plant('app-collection.js', "      manualCustomName: s(pd.customName),", "      manualCustomName: '',"),
  // catalog notes copied as they are (the save's own lines included)
  rawNotes: () => plant('app-collection.js', "priceBox: s(pd.priceBox), notes: cleaned.notes, notOriginalDesc: cleaned.mods,", "priceBox: s(pd.priceBox), notes: s(pd.notes), notOriginalDesc: cleaned.mods,"),
  // Road Name offered on a box row too
  boxRoad: () => plant('app-collection.js', "return (_handNow() && !_isPieceNow()) || _ownCan(); } },",
    "return _handNow(); } },"),
  // a unit / tender's "; Set price on item…" kept
  setPriceKept: () => plant('app-collection.js', "    t = t.replace(/(^|;\\s*)Set price on item\\b.*$/, '').trim();\n", ''),
  // modifications moved to their box whatever All Original says
  modsAlways: () => plant('app-collection.js', "var cleaned = _rrDupTypedNotes(pd.notes, !hand && s(pd.allOriginal) === 'No');", "var cleaned = _rrDupTypedNotes(pd.notes, !hand);"),
  // a hand copy's notes copied raw
  handRaw: () => plant('app-collection.js', "manualNotes: cleaned.notes,", "manualNotes: s(pd.notes),"),
  // Update Info's Road Name box without the suggestion list
  noPanelList: () => plant('app-collection.js', "            } else if (f.suggest === 'roads' && typeof rrRoadNameChoices === 'function') {", "            } else if (false) {"),
  // no Duplicate button on the item page
  noButton: () => plant('app-collection.js', "    ${typeof rrDuplicateBtnHtml === 'function' ? rrDuplicateBtnHtml(pd) : ''}\n", ''),
};

async function boot(browser, planted) {
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('lv_welcome_seen', '1'); localStorage.setItem('lv_onboarded', '1'); } catch (e) {} });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    const bare = u.split('?')[0];
    if (planted && bare.endsWith('/app/' + planted.file)) return r.fulfill({ body: planted.body, contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(900);
  await pg.evaluate(() => {
    const row = (n, id, v, tab, era, road, x) => Object.assign({ itemNum: n, variation: v, itemType: 'Boxcar', description: '40-foot boxcar', varDesc: '', _era: era, _tab: tab, rowId: id,
      yearProd: '2010', roadName: road, manufacturer: '', gauge: 'O Gauge', refLink: '' }, x || {});
    state.masterData = [
      row('9001', 'LIONLIONLI', '1', 'Lionel MPC-Modern', 'mpc', 'New York Central', { manufacturer: 'Lionel' }),
      row('9001', 'ATLSATLS01', '1', 'Atlas O', 'atlas', 'Grand Trunk Western'),
      row('9002', 'ATLSATLS02', '', 'Atlas O', 'atlas', 'Pennsylvania'),
    ];
    _rebuildMasterIndex();
    state.masterByItemAll = state.masterByItem; state.masterAllRows = state.masterData.slice(); state.masterByRowIdAll = state.masterByRowId;
    window._allIdxComplete = true;
    state.personalSheetId = 'SID'; window.accessToken = 'tok'; try { accessToken = 'tok'; } catch (e) {}
    state.contactsData = [{ id: 'C-100', name: 'Sam Jones', business: 'Jones Hobby' }];
    const pd = (n, inv, row, x) => Object.assign({ owned: true, itemNum: n, variation: '', inventoryId: inv, row: row }, x || {});
    const paul = { era: 'Manual', manufacturer: 'Walthers', itemType: 'Boxcar', subType: 'Single Door', description: '40ft rebuilt steel boxcar', gauge: 'HO', yearMade: '1995',
      condition: '9', hasBox: 'Yes', boxCond: '8', priceItem: '24.99', priceComplete: '24.99', userEstWorth: '30', datePurchased: '2026-10-01', purchasedFrom: 'C-100', location: 'Shelf 2', locationDetail: 'Bin 4', notes: 'from the Walthers run',
      photoItem: 'https://drive.google.com/drive/folders/FOLD_P', stickerCode: 'STK1', custom1: 'mine-1', isError: 'Yes', errorDesc: 'misprint' };
    state.personalData = {
      '301': pd('40813', '301', 3, Object.assign({}, paul, { roadName: 'GTW/Grand Trunk Western', roadNumber: '516001' })),
      '302': pd('40814', '302', 4, Object.assign({}, paul, { roadName: 'GTW/Grand Trunk Western', roadNumber: '516002' })),
      '303': pd('40816', '303', 5, Object.assign({}, paul, { roadName: '  gtw/grand   TRUNK western ', roadNumber: '516004' })),
      '304': pd('40820', '304', 6, Object.assign({}, paul, { roadName: 'CN', roadNumber: '4001', customName: 'Big Blue' })),
      '307': pd('40813-BOX', '307', 11, { era: 'Manual', manufacturer: 'Walthers', itemType: 'Box', groupId: 'G9' }),
      '308': pd('40813-IS', '308', 12, { era: 'Manual', manufacturer: 'Walthers', itemType: 'Instruction Sheet', groupId: 'G9' }),
      '401': pd('9001', '401', 7, { era: 'atlas', manufacturer: 'Atlas', variation: '1', masterRowId: 'ATLSATLS01', masterKey: '', condition: '7', priceItem: '55', datePurchased: '2026-09-01',
        purchasedFrom: 'C-100', location: 'Shelf 9', notes: 'Modifications: repainted roof | Atlas car | Part of set 1234 \u2014 price & value on 9000', allOriginal: 'No', hasBox: 'No', roadNumber: '9911', photoItem: 'https://drive.google.com/drive/folders/FOLD_K', groupId: 'G7' }),
      '402': pd('9001-BOX', '402', 8, { era: 'atlas', manufacturer: 'Atlas', groupId: 'G7', itemType: 'Box' }),
      '305': pd('40830', '305', 9, Object.assign({}, paul, { owned: false, roadName: 'CN' })),
    };
    // a no-number hand item: its item-number slot holds the made-up name
    const nn = { manufacturer: 'Walthers', roadName: 'Soo Line', itemType: 'Caboose', roadNumber: '79', description: 'wood caboose', customName: '' };
    const nnName = (typeof _composeItemName === 'function') ? _composeItemName(nn) : 'Walthers CN Caboose #79';
    state.personalData['306'] = pd(nnName, '306', 10, Object.assign({}, paul, nn));
    state.soldData = {}; state.wantData = { w1: { itemNum: 'W-1', roadName: 'Soo Line' } }; state.upgradeData = {}; state.isData = {}; state.partsData = {}; state.forSaleData = {};
    const T = window.__tabs = { 'My Collection': {} };
    Object.values(state.personalData).forEach(p => { T['My Collection'][p.row] = rrRecordRow(p); });
    window.__before = JSON.parse(JSON.stringify(T));
    window.__puts = []; window.__appends = [];
    const colIdx = L => { let n = 0; for (const ch of String(L)) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
    const parse = r => {
      const m = /^'?(.+?)'?!([A-Z]+)(\d+)(?::([A-Z]+)(\d+)?)?$/.exec(r);
      return m ? { tab: m[1], c0: colIdx(m[2]), row: Number(m[3]), c1: m[4] ? colIdx(m[4]) : colIdx(m[2]), column: !!(m[4] && !m[5]) } : null;
    };
    let nextRow = 20;
    window.fetch = async function (url, opts) {
      const u = String(url); const method = (opts && opts.method) || 'GET';
      const ok = b => ({ ok: true, status: 200, json: async () => b, text: async () => JSON.stringify(b) });
      if (/:append\b/.test(u)) {
        const body = JSON.parse((opts && opts.body) || '{}'); const r = nextRow++;
        window.__appends.push({ url: u, values: body.values });
        (body.values || []).forEach((v, i) => { T['My Collection'][r + i] = v; });
        return ok({ updates: { updatedRange: "'My Collection'!A" + r + ':BZ' + r, updatedRows: 1 } });
      }
      if (/:(batchGet|batchUpdate|clear)\b/.test(u)) return ok({});
      const m = /\/values\/([^?]+)(\?|$)/.exec(u);
      if (m && method === 'GET') {
        const p = parse(decodeURIComponent(m[1])); if (!p || !T[p.tab]) return ok({ values: [] });
        if (p.column) {
          const last = Math.max(p.row, ...Object.keys(T[p.tab]).map(Number)); const v = [];
          for (let i = p.row; i <= last; i++) v.push([(T[p.tab][i] || [])[p.c0] == null ? '' : (T[p.tab][i] || [])[p.c0]]);
          return ok({ values: v });
        }
        return ok({ values: [(T[p.tab][p.row] || []).slice(p.c0, p.c1 + 1)] });
      }
      if (m && method === 'PUT') {
        const r = decodeURIComponent(m[1]); const body = JSON.parse(opts.body); const p = parse(r);
        window.__puts.push({ range: r, values: body.values });
        if (p && T[p.tab]) { const cur = T[p.tab][p.row] = T[p.tab][p.row] || []; (body.values[0] || []).forEach((v, k) => { cur[p.c0 + k] = v; }); }
        return ok({ updatedCells: 1 });
      }
      return ok({});
    };
    window.driveRequest = async function () { return {}; };
    window.__toasts = [];
    window.showToast = function (m) { window.__toasts.push(String(m)); };
    // count Add-step openings (the double-press check)
    window.__opens = 0;
    const _ow = window.openWizard;
    window.openWizard = async function (t) { window.__opens++; return _ow.apply(this, arguments); };
    try { openWizard = window.openWizard; } catch (e) {}
  });
  return { ctx, pg, errs };
}

const sheetRow = (pg, n) => pg.evaluate((n) => {
  const F = PERSONAL_FIELD_INDEX, bare = v => String(v == null ? '' : v).replace(/^'/, '');
  const r = window.__tabs['My Collection'][n] || [];
  return Object.fromEntries(Object.keys(F).map(f => [f, bare(r[F[f]])]));
}, n);
const changedCols = (pg, n) => pg.evaluate((n) => {
  const F = PERSONAL_FIELD_INDEX, bare = v => String(v == null ? '' : v).replace(/^'/, '');
  const a = (window.__before['My Collection'][n] || []).map(bare), b = (window.__tabs['My Collection'][n] || []).map(bare);
  const names = {}; Object.keys(F).forEach(k => { names[F[k]] = k; });
  const out = []; for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] || '') !== (b[i] || '')) out.push(names[i] || ('col' + i));
  return out;
}, n);

// ── the checks, as one run over one page (used for the real app and for each planted offender) ──
async function runAll(browser, planted) {
  const res = {};
  const ok = (k, c, d) => { res[k] = { c: !!c, d }; };
  const { ctx, pg, errs } = await boot(browser, planted);
  try {
    // R — the list
    const R = await pg.evaluate(() => ({
      none: rrRoadNameChoices(''), atlas: rrRoadNameChoices('Atlas'), other: rrRoadNameChoices('Other / Unknown'),
      extra: rrRoadNameChoices('', ['Zebra Line']),
    }));
    const own = ['GTW/Grand Trunk Western', 'CN', 'Soo Line'];
    ok('R1 his own road names first, most-used first (GTW ×3, then CN, Soo Line A-Z)', JSON.stringify(R.none.slice(0, 3)) === JSON.stringify(own), R.none);
    ok('R2 a case / spacing twin is offered once ("gtw/grand   TRUNK western")', R.none.filter(v => v.toLowerCase().replace(/\s+/g, ' ') === 'gtw/grand trunk western').length === 1 && R.none.length === 3, R.none);
    ok('R3 then the named maker\'s catalog spellings (Atlas: Grand Trunk Western, Pennsylvania)', JSON.stringify(R.atlas) === JSON.stringify(own.concat(['Grand Trunk Western', 'Pennsylvania'])), R.atlas);
    ok('R4 never another maker\'s (Lionel\'s New York Central not offered for Atlas)', R.atlas.indexOf('New York Central') < 0 && R.none.indexOf('New York Central') < 0, R.atlas);
    ok('R5 no maker / "Other / Unknown" → his own only', JSON.stringify(R.other) === JSON.stringify(own), R.other);
    ok('R6 this item\'s own value is always kept, first', R.extra[0] === 'Zebra Line', R.extra);

    // A — the Add steps' hand-entry box
    const A = await pg.evaluate(async () => {
      await openWizard('collection');
      Object.assign(wizard.data, { itemCategory: 'manual', manualManufacturer: 'Atlas', manualItemType: 'Boxcar' });
      wizard.steps = getSteps('collection');
      wizard.step = wizard.steps.findIndex(s => s.id === 'manualDesc');
      renderWizardStep();
      const inp = document.getElementById('manual-roadname');
      const id = inp && inp.getAttribute('list');
      const dl = id ? document.getElementById(id) : null;
      const opts = dl ? Array.from(dl.options).map(o => o.value) : [];
      return { list: id, opts, want: rrRoadNameChoices('Atlas', ['']) };
    });
    ok('A1 the hand-entry Road Name box suggests exactly THE list (his own, then Atlas\'s)', !!A.list && JSON.stringify(A.opts) === JSON.stringify(A.want) && A.opts[0] === 'GTW/Grand Trunk Western', A);
    const A2 = await pg.evaluate(async () => {
      Object.assign(wizard.data, { manualItemNum: '40850', manualDesc: 'boxcar', manualRoadName: 'Lehigh  Valley', manualCondition: '8', manualHasBox: 'No' });
      const before = window.__appends.length;
      await _saveManualEntry();
      const ap = window.__appends.slice(before);
      const v = ap[0] && ap[0].values[0];
      return { saved: !!v, road: v ? String(v[PERSONAL_FIELD_INDEX.roadName]) : null, next: rrRoadNameChoices('') };
    });
    ok('A2 a NEW road name is saved as typed (trimmed) and offered from then on', A2.saved && A2.road === 'Lehigh  Valley'.trim() && A2.next.indexOf('Lehigh Valley') >= 0, A2);

    // U — Update Info
    const U = await pg.evaluate(async () => {
      const labels = () => Array.from(document.querySelectorAll('#item-panel-overlay #item-panel-fields-container > div')).map(d => (d.firstChild || {}).textContent || '');
      try { document.getElementById('wizard-modal').classList.remove('open'); } catch (e) {}
      showItemPanel(-1, '301', 'edit');
      const handLabels = labels();
      const ov = document.getElementById('item-panel-overlay');
      const rowOf = () => Array.from(ov.querySelectorAll('#item-panel-fields-container > div')).find(d => ((d.firstChild || {}).textContent || '') === 'Road Name');
      const want = rrRoadNameChoices('Walthers', ['GTW/Grand Trunk Western']);
      const r = rowOf();
      let list = null, opts = [];
      if (r) {
        const pen = Array.from(r.querySelectorAll('button')).find(b => b.title === 'Edit');
        if (pen) pen.click();
        const inp = document.getElementById('panel-inp-roadName');
        list = inp ? inp.getAttribute('list') : null;
        const dl = list ? document.getElementById(list) : null;
        opts = dl ? Array.from(dl.options).map(o => o.value) : [];
        if (inp) { inp.value = 'GTW'; const done = Array.from(rowOf().querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Done'); if (done) done.click(); }
      }
      const save = Array.from(ov.querySelectorAll('button')).find(b => /Save All Changes/.test(b.textContent));
      if (save) save.click();
      for (let i = 0; i < 60 && document.getElementById('item-panel-overlay'); i++) await new Promise(res => setTimeout(res, 100));
      await new Promise(res => setTimeout(res, 400));
      // a catalog item's Update Info
      const kIdx = state.masterData.findIndex(m => m.rowId === 'ATLSATLS01');
      showItemPanel(kIdx, '401', 'edit');
      const catLabels = labels();
      const ov2 = document.getElementById('item-panel-overlay'); if (ov2) ov2.remove();
      showItemPanel(-1, '307', 'edit');
      const boxLabels = labels();
      const ov3 = document.getElementById('item-panel-overlay'); if (ov3) ov3.remove();
      showItemPanel(-1, '308', 'edit');
      const isLabels = labels();
      const ov4 = document.getElementById('item-panel-overlay'); if (ov4) ov4.remove();
      return { handLabels, list, opts, want, catLabels, boxLabels, isLabels };
    });
    ok('U1 a hand-entered item\'s Update Info shows Road Name', U.handLabels.indexOf('Road Name') >= 0, U.handLabels);
    ok('U2 its box suggests THE same list', !!U.list && JSON.stringify(U.opts) === JSON.stringify(U.want), { list: U.list, opts: U.opts, want: U.want });
    const chA = await changedCols(pg, 3), rowA = await sheetRow(pg, 3);
    ok('U3 Save writes the new Road Name — and ONLY that column', rowA.roadName === 'GTW' && JSON.stringify(chA) === JSON.stringify(['roadName']), { road: rowA.roadName, changed: chA });
    ok('U4 a catalog item\'s Update Info has the Road Name line too (2026-12-28 ownwords: his change is his copy\'s own, marked with a * — ownwords_tests)', U.catLabels.length > 0 && U.catLabels.indexOf('Road Name') >= 0, U.catLabels);
    ok('U5 a hand-entered BOX or INSTRUCTION SHEET row\'s Update Info has no Road Name line', U.boxLabels.length > 0 && U.boxLabels.indexOf('Road Name') < 0 && U.isLabels.length > 0 && U.isLabels.indexOf('Road Name') < 0, { box: U.boxLabels, is: U.isLabels });

    // D — Duplicate
    const D0 = await pg.evaluate(() => {
      const P = state.personalData;
      window._poKeys = { 0: '302' };   // the app's own index for a page of an item not in the catalog (idx -(n+1000))
      showItemDetailPage(-1000, '302');
      const pageBtn = !!document.getElementById('detail-duplicate');
      showOwnedItemMenu(-1, '302');
      const menu = document.getElementById('owned-action-menu');
      const menuBtn = !!(menu && Array.from(menu.querySelectorAll('button')).some(b => /Duplicate/.test(b.textContent)));
      if (menu) menu.remove();
      return { pageBtn, menuBtn, hand: !!rrDuplicateBtnHtml(P['302']), cat: !!rrDuplicateBtnHtml(P['401']), box: !!rrDuplicateBtnHtml(P['402']), sold: !!rrDuplicateBtnHtml(P['305']) };
    });
    ok('D1 a Duplicate button on the item page and in the tap menu; for hand and catalog copies; never on a box row or a copy not owned',
      D0.pageBtn && D0.menuBtn && D0.hand && D0.cat && !D0.box && !D0.sold, D0);
    const D = await pg.evaluate(async () => {
      try { closeWizard && closeWizard(); } catch (e) {}
      try { document.getElementById('wizard-modal').classList.remove('open'); } catch (e) {}
      const before = Object.keys(state.personalData).length;
      window.__opens = 0;
      const p1 = rrDuplicateStart('302'); const p2 = rrDuplicateStart('302');
      await p1; await p2;
      await new Promise(r => setTimeout(r, 150));
      const d = wizard.data, st = wizard.steps[wizard.step] || {};
      const pick = ['itemCategory', 'manualManufacturer', 'manualItemNum', 'manualItemType', 'manualDesc', 'manualRoadName', 'manualRoadNumber', 'manualGauge', 'manualYear', 'subType',
        'manualCustomName', 'manualCondition', 'manualHasBox', 'manualBoxCond', 'priceItem', 'userEstWorth', 'datePurchased', 'purchasedFrom', 'location', 'manualNotes'];
      const got = {}; pick.forEach(k => { got[k] = d[k] == null ? null : String(d[k]); });
      const leaks = ['inventoryId', '_existingInventoryId', '_photoInventoryId', 'photoItem', 'manualPhotos', 'stickerCode', 'custom1', 'groupId', '_existingGroupId', 'isError', 'errorDesc', 'roadNumber']
        .filter(k => d[k] != null && String(typeof d[k] === 'object' ? JSON.stringify(d[k]) : d[k]).replace(/[{}"]/g, '') !== '');
      const fromLine = (document.getElementById('manual-dup-from') || {}).textContent || '';
      const focus = (document.activeElement || {}).id || '';
      return { opens: window.__opens, step: st.id, got, leaks, fromLine, focus, added: Object.keys(state.personalData).length - before };
    });
    const wantD = { itemCategory: 'manual', manualManufacturer: 'Walthers', manualItemNum: '40814', manualItemType: 'Boxcar', manualDesc: '40ft rebuilt steel boxcar', manualRoadName: 'GTW/Grand Trunk Western',
      manualRoadNumber: '', manualGauge: 'HO', manualYear: '1995', subType: 'Single Door', manualCustomName: '', manualCondition: '9', manualHasBox: 'Yes', manualBoxCond: '8', priceItem: '24.99', userEstWorth: '30',
      datePurchased: '2026-10-01', purchasedFrom: 'C-100', location: 'Shelf 2', manualNotes: 'from the Walthers run' };
    ok('D2 a hand copy opens the hand-entry steps on Describe, filled in — what describes the item AND the purchase details', D.step === 'manualDesc' && D.added === 0 && JSON.stringify(D.got) === JSON.stringify(wantD), { step: D.step, added: D.added, got: D.got });
    ok('D3 Road Number empty with the cursor in it, and the "Copied from No. 40814" line', D.got.manualRoadNumber === '' && D.focus === 'manual-roadnum' && /Copied from No\. 40814/.test(D.fromLine), { focus: D.focus, line: D.fromLine });
    ok('D4 nothing that belongs to the one piece rides along (inventory number, photos, sticker, custom columns, group, error, road number)', D.leaks.length === 0, D.leaks);
    ok('D5 a double press opens the Add steps once', D.opens === 1, D.opens);
    const DS = await pg.evaluate(async () => {
      wizard.data.manualRoadNumber = '516009';
      const before = window.__appends.length;
      await _saveManualEntry();
      const v = (window.__appends[before] || {}).values; const r = v && v[0];
      const F = PERSONAL_FIELD_INDEX, bare = x => String(x == null ? '' : x).replace(/^'/, '');
      return r ? { inv: bare(r[F.inventoryId]), num: bare(r[F.itemNum]), road: bare(r[F.roadName]), rn: bare(r[F.roadNumber]), maker: bare(r[F.manufacturer]), photo: bare(r[F.photoItem]),
        price: bare(r[F.priceItem]), from: bare(r[F.purchasedFrom]), sub: bare(r[F.subType]), ld: bare(r[F.locationDetail]) } : null;
    });
    const ch4 = await changedCols(pg, 4);
    ok('D6 Save makes a NEW row with a NEW inventory number (road number as typed, the rest copied — Sub Type and Location Detail too, with their switches OFF — no photo) and the original row is untouched',
      !!DS && DS.inv && DS.inv !== '302' && DS.num === '40814' && DS.rn === '516009' && DS.road === 'GTW/Grand Trunk Western' && DS.maker === 'Walthers' && DS.photo === '' && DS.price === '24.99' && DS.from === 'C-100' && DS.sub === 'Single Door' && DS.ld === 'Bin 4' && ch4.length === 0,
      { DS, ch4 });
    const DK = await pg.evaluate(async () => {
      try { document.getElementById('wizard-modal').classList.remove('open'); } catch (e) {}
      await rrDuplicateStart('401');
      const d = wizard.data;
      const step = (wizard.steps[wizard.step] || {}).id || '';
      const out = { rowId: wizard.matchedItem && wizard.matchedItem.rowId, cat: d.itemCategory, cond: d.condition, price: d.priceItem, date: d.datePurchased, from: d.purchasedFrom, loc: d.location, notes: d.notes,
        mods: d.notOriginalDesc, rn: d.roadNumber || '', group: d._existingGroupId || d.groupId || '', toast: window.__toasts.slice(-1)[0] || '', step };
      const before = window.__appends.length;
      try { await saveWizardItem(); } catch (e) { out.saveErr = e.message; }
      const F = PERSONAL_FIELD_INDEX, bare = x => String(x == null ? '' : x).replace(/^'/, '');
      const rows = window.__appends.slice(before).map(a => a.values[0]).filter(Boolean);
      const r = rows[0];
      out.saved = r ? { inv: bare(r[F.inventoryId]), rowId: bare(r[F.masterRowId]), notes: bare(r[F.notes]), from: bare(r[F.purchasedFrom]), group: bare(r[F.groupId]), photo: bare(r[F.photoItem]) } : null;
      return out;
    });
    ok('D7 a catalog copy opens on its OWN row (Row ID ATLSATLS01 — not Lionel\'s 9001 var 1) past the steps it already knows, purchase details filled in, no road number or group',
      DK.rowId === 'ATLSATLS01' && DK.cat === 'lionel' && DK.cond === '7' && DK.price === '55' && DK.date === '2026-09-01' && DK.from === 'C-100' && DK.loc === 'Shelf 9' && !DK.rn && !DK.group && /Copied from/.test(DK.toast)
      && ['tab', 'itemNum', 'variation', 'itemPicker', 'itemCategory', 'entryMode', ''].indexOf(DK.step) < 0, DK);
    ok('D9 its Notes keep only what was typed: the modifications go back in their own box, the old set line stays behind',
      DK.notes === 'Atlas car' && DK.mods === 'repainted roof', { notes: DK.notes, mods: DK.mods });
    ok('D10 saving the catalog copy makes a NEW row on the same Row ID, Notes written once ("Modifications: repainted roof | Atlas car"), no group, no photo',
      !!DK.saved && DK.saved.inv && DK.saved.inv !== '401' && DK.saved.rowId === 'ATLSATLS01' && DK.saved.notes === 'Modifications: repainted roof | Atlas car' && DK.saved.from === 'C-100' && !DK.saved.group && !DK.saved.photo,
      { saved: DK.saved, err: DK.saveErr });
    const DN = await pg.evaluate(async () => {
      try { document.getElementById('wizard-modal').classList.remove('open'); } catch (e) {}
      const nn = state.personalData['306'];
      await rrDuplicateStart('306');
      return { isNoNum: (typeof rrNoNumberName === 'function') && rrNoNumberName(nn.itemNum, nn), typed: wizard.data.manualItemNum, slot: nn.itemNum };
    });
    ok('D8 a no-number item stays no-number (its made-up name is not typed in as an item number)', DN.isNoNum && DN.typed === '', DN);
    const DC = await pg.evaluate(() => rrDuplicateData(state.personalData['304'], true).manualCustomName);
    ok('D11 the member\'s own name for an item comes along (shown on Describe, changeable)', DC === 'Big Blue', DC);
    const DN2 = await pg.evaluate(() => {
      const base = { owned: true, inventoryId: '999', itemNum: '1', era: 'Manual' };
      return {
        handSet: rrDuplicateData(Object.assign({}, base, { notes: 'Part of set 1234 \u2014 price on 40813 | sticky door' }), true).manualNotes,
        tender: rrDuplicateData(Object.assign({}, base, { era: 'pw', notes: 'cracked tab; Set price on item 2046; non-original tender' }), false).notes,
        unitOnly: rrDuplicateData(Object.assign({}, base, { era: 'pw', notes: 'Set price on item 2046' }), false).notes,
        origYes: rrDuplicateData(Object.assign({}, base, { era: 'pw', allOriginal: 'Yes', notes: 'Modifications: new wheels | nice' }), false),
        origNo: rrDuplicateData(Object.assign({}, base, { era: 'pw', allOriginal: 'No', notes: 'Modifications: new wheels | nice' }), false),
      };
    });
    ok('D12 the save\'s own lines never ride along: a set piece\'s "Part of set…", a unit / tender\'s "; Set price on item…; non-original tender"; modifications go to their box only when the original is NOT all original',
      DN2.handSet === 'sticky door' && DN2.tender === 'cracked tab' && DN2.unitOnly === ''
      && DN2.origYes.notOriginalDesc === '' && DN2.origYes.notes === 'Modifications: new wheels | nice'
      && DN2.origNo.notOriginalDesc === 'new wheels' && DN2.origNo.notes === 'nice', DN2);
    ok('E1 no page errors', errs.length === 0, errs);
  } finally { await ctx.close(); }
  return res;
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  try {
    const real = await runAll(browser, null);
    Object.keys(real).forEach(k => T(k, real[k].c, real[k].d));
    const expect = {
      bareBox: ['A1'], hiddenRoad: ['U1'], wholeCatalog: ['R4'], noOwn: ['R1'], twins: ['R2'], ownWrite: ['D2'], invCarried: ['D4'], photoCarried: ['D4'],
      roadNumCarried: ['D3'], noPurchase: ['D2'], byNumber: ['D7'], noGuard: ['D5'], noNumLost: ['D8'], noButton: ['D1'],
      subTypeLost: ['D6'], noCustomName: ['D11'], rawNotes: ['D9', 'D10'], boxRoad: ['U5'],
      setPriceKept: ['D12'], modsAlways: ['D12'], handRaw: ['D12'], noPanelList: ['U2'],
    };
    for (const name of (process.env.ONLY_REAL ? [] : Object.keys(PLANTS))) {
      const res = await runAll(browser, PLANTS[name]());
      const turned = expect[name].filter(pre => Object.keys(res).some(k => k.startsWith(pre + ' ') && !res[k].c));
      T('X planted ' + name + ' turns ' + expect[name].join(' + ') + ' red', turned.length === expect[name].length, { turned, red: Object.keys(res).filter(k => !res[k].c) });
    }
  } finally { await browser.close(); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
