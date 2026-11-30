// Shared harness for tests/import_round_trip_tests.js (the real checks) and
// tests/import_round_trip_plants_a_tests.js + _b_tests.js (the planted offenders) — split 2026-11-29
// so each real-Chromium suite stays near a minute alone (rules_testing).
// ═══════════════════════════════════════════════════════════════════════════
// IMPORT ROUND TRIP — importroundtrip, 2026-11-29   (real Chromium, the REAL app)
//
// PLAN_2026-11-29_IMPORT_ROUND_TRIP.md ([stated] Brad 15:06 CT "Yes for 1" plan,
// 15:44 CT "Yes" build). Drift audit #1 + #2: Export Full Collection (v0.9.2176)
// writes every column; Import a Spreadsheet could not read the file back (it
// split lines on commas), had places for ~33 columns, read "Era" as Year Made,
// threw Variation away and doubled a collection imported twice.
//
// A  round trip into ANOTHER account: a collection with every kind of copy and
//    EVERY collection column filled goes through the REAL export, then the REAL
//    import screens (the file picked as a .csv, every primary button pressed),
//    and the rows the import writes are compared column by column with the
//    copies they came from:
//    A1 every column comes back exactly (but the named not-imported ones)
//    A2 the catalog copy links to EXACTLY its own row (Row ID, key, catalog) —
//       there are three rows numbered 9001 (two with variation 1, in two eras)
//    A3 a hand-entered copy stays hand-entered (era Manual, no catalog link)
//    A4 a new Inventory ID each, this import's batch, never a moved copy's marks
//    A5 Purchased From: the saved contact's name in the file links back to it
//    A6 a custom column the member named lands in a column of that name
//    A7 the automatic setup is never asked about an export (nothing sent out)
//    A8 the column screen says it is an export and shows the 7 Catalog and the
//       4 link columns as not imported
//    A9 a sticker already on another copy here is left off — and the done
//       screen says so
// B  the SAME file into the SAME collection: nothing written, "2 already in
//    your collection", a Close button instead of Next
// C  any other sheet: a column's own heading is recognised ("Item Only Price",
//    "Variation", "Box Condition (1-10)"), "Era" is NOT Year Made, the
//    automatic setup may answer with every destination (Command IDs too —
//    audit #2), and the CSV reader keeps quoted commas / quotes / line breaks
// P  a spreadsheet's photo: the item gets the copy's photo folder as its Item
//    Photo Link (since v0.9.1575 the link went to a column name that does not
//    exist, so every imported photo was uploaded and never shown — [stated]
//    Brad "Yes, include it")
// S  the not-imported list gives a reason for every column on it, and every
//    collection column is either a destination or on that list
// X  planted offenders — each one turns a named check above red
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  the import round-trip suites need playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', '..', 'app');
const tally = { pass: 0, fail: 0 };
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + String(JSON.stringify(detail === undefined ? null : detail)).slice(0, 1200))); cond ? tally.pass++ : tally.fail++; }

function plant(file, from, to) {
  const s = fs.readFileSync(path.join(APP, file), 'utf8');
  if (s.split(from).length !== 2) throw new Error('planted ' + file + ': the anchor moved (' + from.slice(0, 70) + '); update this test');
  return { file: file, body: s.replace(from, to) };
}
const PLANTS = {
  // the old reader: split every line on commas
  oldReader: () => plant('import-ui.js', "  var grid = _parsed.rows;",
    "  var grid = String(txt || '').replace(/\\r/g, '').split('\\n').filter(function (l) { return l.trim() !== ''; }).map(function (l) { return l.split(txt.indexOf('\\t') >= 0 ? '\\t' : ','); });"),
  // destinations back to the everyday-words list only
  oldDest: () => plant('import-core.js', "  rrImpSchema().forEach(function (s) {\n    if (!s || not[s.field]) return;", "  [].forEach(function (s) {\n    if (!s || not[s.field]) return;"),
  // "Era" read as Year Made again
  eraYear: () => plant('import-core.js', "re: /^(year|year\\s*made|date\\s*made|produced)$/", "re: /^(year|year\\s*made|date\\s*made|era|produced)$/"),
  // the variation thrown away
  varBlank: () => plant('import-ui.js', "        variation: m ? String(m.variation == null ? '' : m.variation).trim() : _wantVar,", "        variation: '',"),
  // no check for a copy already here
  noDup: () => plant('import-ui.js', "function _impAlreadyHere(it, ix) {\n", "function _impAlreadyHere(it, ix) {\n  return false;\n"),
  // the export row's catalog link ignored (number matching only)
  numberOnly: () => plant('import-ui.js', "        hit = (typeof rrCopyCatalogRow === 'function') ? rrCopyCatalogRow({", "        hit = false ? rrCopyCatalogRow({"),
  // the export heads a named custom column with the name alone again
  noSuffix: () => plant('prefs.js', "    if (named[s.field] && (isNamedSlot || seen[String(heads[i]).toLowerCase()] > 1))", "    if (named[s.field] && (seen[String(heads[i]).toLowerCase()] > 1))"),
  // a Condition 1-10 column ignored (only the grade step)
  condIgnored: () => plant('import-ui.js', "      var cond = _impOneToTen(it.condition) || _impGradeFor(it.rawGrade);", "      var cond = _impGradeFor(it.rawGrade);"),
  // one sticker given to two copies
  stickerTwice: () => plant('import-ui.js', "          if (_stickTaken[sk]) {", "          if (false) {"),
  // the photo link written to a column that does not exist (the v0.9.1575 bug)
  photoLinkName: () => plant('import-ui.js', "if (c.field === 'photoItem') _plIdx = ci;", "if (c.field === 'photoLink') _plIdx = ci;"),
  // review fixes (2026-11-29): each one taken back must turn its check red
  backToConsent: () => plant('import-ui.js', "onclick=\"_imp.step=(_imp.exportLayout?\\'entry\\':\\'consent\\');_impRender()\">", "onclick=\"_imp.step=\\'consent\\';_impRender()\">"),
  emptyMapped: () => plant('import-ui.js', "    if (map[n] !== 'ignore' && !filled[n]) { map[n] = 'ignore'; L.roles[n] = 'empty'; }", "    if (false) { map[n] = 'ignore'; L.roles[n] = 'empty'; }"),
  folderShared: () => plant('import-ui.js', "          if (_folderTaken[fk]) {", "          if (false) {"),
  idOnly: () => plant('import-ui.js', "    return !d || !pd || _impSameDay(d, pd);", "    return true;"),
  typeBucketOnly: () => plant('import-ui.js', "      if (isExportRow) { if (String(it.itemType || '').trim()) fields.itemType = String(it.itemType).trim(); }\n      else { var _kt", "      if (false) { }\n      else { var _kt"),
  exportOnlyEverywhere: () => plant('import-core.js', "    if (xo[s.field] && !opts.exportOnly) return;", "    if (false) return;"),
  tabQuestions: () => plant('import-ui.js', "  if (_imp.exportLayout) { _impAfterTabFacts(); return; }\n", ""),
  claimOnDraw: () => plant('import-ui.js', "          if (!_impCustomNameOf(cur) && !_imp.exportLayout) {", "          if (!_impCustomNameOf(cur)) {"),
  yesPrefix: () => plant('import-ui.js', "  return /^(y|yes|true|x|1|✓)$/i.test(s) ? 'Yes' : s;", "  return /^(y|yes|true|x|1|✓)/i.test(s) ? 'Yes' : s;"),
  menuAll: () => plant('import-ui.js', "          if (!_imp.exportLayout && typeof RR_IMPORT_EXPORT_ONLY !== 'undefined' && RR_IMPORT_EXPORT_ONLY[f]) return;\n", ""),
  quietLoose: () => plant('import-ui.js', "  if (_parsed.looseQuotes && typeof showToast === 'function') showToast(", "  if (false) showToast("),
  typeDropped: () => plant('import-ui.js', " else _typeLeft = String(it.itemType || '').trim(); }", " }"),
  // the automatic setup's list back to a hand list without the Command IDs
  aiHand: () => plant('import-core.js', "    appFields: appFields || rrImpDestinationFields().concat(['ignore']),",
    "    appFields: appFields || ['itemNum', 'manufacturer', 'gauge', 'yourDesc', 'rawGrade', 'location', 'locationDetail', 'shipper', 'subCollection', 'subType', 'priceItem', 'userEstWorth', 'yearMade', 'notes', 'roadName', 'roadNumber', 'hasBox', 'datePurchased', 'purchasedFrom', 'quantity', 'photoFile', 'ignore'],"),
};

// ── the page: the real app, a stand-in catalog and collection ──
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
  return { ctx, pg, errs };
}

// Everything in one evaluate: build the source collection, export it, switch
// to the destination collection, import the file through the real screens.
async function roundTrip(pg, sc) {
  return pg.evaluate(async (sc) => {
    const S = ms => new Promise(r => setTimeout(r, ms));
    const MPC = 'Lionel MPC-Modern', PW = 'Lionel Postwar';
    const row = (o) => Object.assign({ description: '', varDesc: '', refLink: '', yearProd: '', roadName: '', gauge: 'O Gauge', manufacturer: 'Lionel' }, o);
    // three catalog rows numbered 9001 — two of them variation 1 (two eras): a
    // number-and-variation lookup alone cannot tell which one the copy is
    state.masterData = [
      row({ itemNum: '9001', variation: '',  itemType: 'Reefer', description: 'PRR reefer', _era: 'mpc', _tab: MPC, rowId: 'MPCBASE001' }),
      row({ itemNum: '9001', variation: '1', itemType: 'Reefer', description: 'PRR reefer', varDesc: 'brown body', _era: 'mpc', _tab: MPC, rowId: 'MPCVAR1001' }),
      row({ itemNum: '9001', variation: '1', itemType: 'Boxcar', description: 'Old boxcar', varDesc: 'red', _era: 'pw', _tab: PW, rowId: 'PWVAR10001' }),
    ];
    _rebuildMasterIndex();
    state.masterByItemAll = state.masterByItem; state.masterAllRows = state.masterData.slice(); state.masterByRowIdAll = state.masterByRowId;
    window._allIdxComplete = true; try { _allIdxComplete = true; } catch (e) {}
    state.contactsData = [{ id: 'C-100', name: 'Sam Jones', business: 'Jones Hobby' }];
    const setPref = (k, v) => { try { _prefSet(k, v); } catch (e) { try { localStorage.setItem(k, v); } catch (e2) {} } };
    const slots = rrCustomSlotKeys();
    // ── the SOURCE account ──
    slots.forEach(k => setPref('lv_label_' + k, ''));
    setPref('lv_label_custom1', 'Show Booth');
    setPref('lv_label_custom3', 'Notes');            // the same words as the sheet's own Notes column
    const fill = (tag) => { const o = {}; PERSONAL_SCHEMA.forEach((s, i) => { o[s.field] = tag + '-' + s.field + '-' + i; }); return o; };
    const linked = Object.assign(fill('L'), {
      owned: true, itemNum: '9001', variation: '1', era: 'mpc', masterRowId: 'MPCVAR1001', masterKey: 'mpc|9001|1',
      manufacturer: 'Lionel', itemType: 'Reefer', description: '', masterDescription: '', variationDescription: '',   // every save of a catalog copy stores its type
      condition: '9', yourGrade: 'Excellent-', boxCond: '7', priceItem: '120', priceBox: '45.5', priceComplete: '150', userEstWorth: '175',
      hasBox: 'Yes', allOriginal: 'Yes', isError: 'Yes', quickEntry: 'Yes', gauge: 'O Gauge', yearMade: '2010', eraPeriod: 'Modern',
      datePurchased: '2024-05-01', dateAdded: '2025-01-02', purchasedFrom: 'C-100',
      tmccId: '12', dcsId: '7', dccAddress: '3', otherCmdId: '5', stickerCode: 'STK-1',
      groupId: 'G-77', setId: 'S-12', matchedTo: '9001T', transferredTo: '', transferredFrom: 'Old shelf collection',
      customName: 'Dad\'s "best" car, 1957\\', notes: 'Bought at York, "mint"\nsecond line', inventoryId: '301', row: 3 });
    const hand = Object.assign(fill('H'), {
      owned: true, itemNum: '40813', variation: 'Blue roof', era: 'Manual', masterRowId: '', masterKey: '', masterDescription: '', variationDescription: '',
      manufacturer: 'Märklin', itemType: 'Vehicles', description: '40’ Rebuilt "Steel" Boxcar, red\nsecond line — ok', gauge: 'HO',   // Vehicles: a type the copy stored that is not one of the 26 buckets
      condition: '6', yourGrade: '', boxCond: '', priceItem: '20', priceBox: '', priceComplete: '', userEstWorth: '25',
      hasBox: '', allOriginal: '', isError: '', quickEntry: '', yearMade: '1988', eraPeriod: '',
      datePurchased: '2023-11-30', dateAdded: '2024-02-03', purchasedFrom: 'Train show, York',
      tmccId: '', dcsId: '', dccAddress: '', otherCmdId: '', stickerCode: 'STK-2',
      groupId: '', setId: '', matchedTo: '', transferredTo: '', transferredFrom: '',
      customName: '', notes: 'He said, maybe', inventoryId: '401', row: 4 });
    // columns no copy uses come back empty in the file — they must not be named or switched on
    ['custom6', 'custom7', 'custom8', 'custom9', 'custom10'].forEach(k => { linked[k] = ''; hand[k] = ''; });
    const source = { a: linked, b: hand };
    state.personalData = source;
    // ── the REAL export ──
    const owned = Object.values(state.personalData).filter(p => p && p.owned);
    const t = rrFullExportTable(owned);
    const csv = rrCsvText(t.heads, t.rows);
    const heads = t.heads.slice();
    // ── the DESTINATION ──
    if (sc.same) {
      state.personalData = { a: Object.assign({}, linked), b: Object.assign({}, hand) };
      // E: same Inventory IDs and numbers here, but stored on another day — another collection's items
      if (sc.otherDay) { state.personalData.a.dateAdded = '2020-03-03'; state.personalData.b.dateAdded = '2020-03-04'; }
    } else {
      // another account: no custom column named, one unrelated copy already
      // carrying sticker STK-1 (the imported copy must not get it as well)
      slots.forEach(k => setPref('lv_label_' + k, ''));
      state.personalData = { z: { owned: true, itemNum: '555', variation: '', era: 'Manual', inventoryId: '999', stickerCode: 'stk-1', photoItem: linked.photoItem, row: 3 } };
    }
    // the sheet and the automatic setup, caught
    const appends = [], aiCalls = [];
    window.sheetsAppend = async (id, range, rows) => { appends.push({ range, rows }); return {}; };
    try { sheetsAppend = window.sheetsAppend; } catch (e) {}
    window.vaultPost = async (p) => { aiCalls.push(p && p.action); return { status: 500 }; };
    try { vaultPost = window.vaultPost; } catch (e) {}
    window.forceRefreshData = () => {};
    try { forceRefreshData = window.forceRefreshData; } catch (e) {}
    window.showToast = () => {};
    // ── the REAL import screens ── (every screen drawn is recorded)
    const drawn = [];
    const _realRender = window._impRender;
    window._impRender = function () { try { if (_imp) drawn.push(_imp.step); } catch (e) {} return _realRender.apply(this, arguments); };
    rrImportOpen();
    const file = new File([csv], 'my-collection-2026-11-29.csv', { type: 'text/csv' });
    _impLoadAnyFile(file);
    const steps = [];
    let mappingSeen = null, triageSeen = null, doneSeen = null;
    for (let n = 0; n < 40; n++) {
      await S(150);
      if (!_imp) break;
      const st = _imp.step;
      if (steps[steps.length - 1] !== st) steps.push(st);
      const body = document.getElementById('imp-body');
      if (st === 'mapping' && !mappingSeen && sc.back) {
        const back = body.querySelector('.imp-foot .imp-btn:not(.primary)');
        if (back) back.click();
        await S(200);
        mappingSeen = { backTo: _imp ? _imp.step : '', named: slots.filter(k => String(rrPrefRead('lv_label_' + k) || '')).length };
        break;
      }
      if (st === 'mapping' && !mappingSeen) {
        mappingSeen = {
          banner: !!document.getElementById('imp-export-seen'),
          catalog: body.querySelectorAll('[data-imp-role="catalog"]').length,
          link: body.querySelectorAll('[data-imp-role="link"]').length,
          app: body.querySelectorAll('[data-imp-role="app"]').length,
        };
      }
      if (st === 'triage' && !triageSeen) {
        const ah = document.getElementById('imp-already-here');
        triageSeen = { already: ah ? ah.textContent : '', closeBtn: !!document.getElementById('imp-nothing-close'), n: (_imp.alreadyHere || []).length };
      }
      if (st === 'done') {
        doneSeen = { sticker: (document.getElementById('imp-done-sticker') || {}).textContent || '', folder: (document.getElementById('imp-done-folder') || {}).textContent || '', text: body.textContent.slice(0, 400) };
        break;
      }
      if (st === 'writing') continue;
      // the screen's own forward button: the last primary button in its footer
      const btns = body.querySelectorAll('.imp-foot .imp-btn.primary');
      const b = btns[btns.length - 1];
      if (b) b.click();
    }
    const written = [].concat.apply([], appends.filter(a => /!A:A$/.test(a.range)).map(a => a.rows));
    const idx = {}; PERSONAL_SCHEMA.forEach((s, i) => { idx[s.field] = i; });
    // a leading ' is the sheet's own "keep this as text" mark (the cell rule) — the sheet stores the value without it
    const cell = v => { const t = v == null ? '' : String(v); return t.charAt(0) === "'" ? t.slice(1) : t; };
    const rec = written.map(r => { const o = {}; PERSONAL_SCHEMA.forEach((s, i) => { o[s.field] = cell(r[i]); }); return o; });
    const dateFields = PERSONAL_SCHEMA.filter(c => /^date\b/i.test(String(c.header || ''))).map(c => c.field);
    const asSheetDate = {};
    [linked, hand].forEach(p => dateFields.forEach(f => { asSheetDate[p.inventoryId + '|' + f] = String(rrDateForSheet(p[f])); }));
    const labelsNow = {}; slots.forEach(k => { labelsNow[k] = String(rrPrefRead('lv_label_' + k) || ''); });
    const onNow = {}; slots.forEach(k => { onNow[k] = String(rrPrefRead('lv_' + k + '_enabled') || ''); });
    return {
      steps, drawn, mappingSeen, triageSeen, doneSeen, aiCalls, rec, heads, csvLen: csv.length,
      batch: _imp ? _imp.batchId : '', alreadyN: _imp ? (_imp.alreadyHere || []).length : -1,
      source: { linked, hand }, asSheetDate, dateFields, labelsNow, onNow,
      schema: PERSONAL_SCHEMA.map(s => s.field), not: RR_IMPORT_NOT_DESTINATIONS,
      ctLabel: (typeof window._ctLabel === 'function') ? window._ctLabel('C-100') : '',
    };
  }, sc || {});
}

function judgeA(o, errs) {
  const res = {}; const ok = (k, c, d) => { res[k] = { c: !!c, d }; };
  const byNum = {}; o.rec.forEach(r => { byNum[r.itemNum] = r; });
  const L = byNum['9001'], H = byNum['40813'];
  const NOT = Object.keys(o.not || {});
  const mism = [];
  [['linked', o.source.linked, L], ['hand', o.source.hand, H]].forEach(([nm, src, got]) => {
    if (!got) { mism.push([nm, 'not written']); return; }
    o.schema.forEach(f => {
      if (NOT.indexOf(f) >= 0) return;                     // judged in A2-A4
      let want = src[f] == null ? '' : String(src[f]);
      if (o.dateFields.indexOf(f) >= 0) want = o.asSheetDate[src.inventoryId + '|' + f];
      if (f === 'stickerCode' && nm === 'linked') want = '';   // A9: STK-1 is already on another copy here
      if (f === 'photoItem' && nm === 'linked') want = '';     // A12: that folder is already another copy's here
      if (got[f] !== want) mism.push([nm, f, got[f], want]);
    });
  });
  ok('A1 every column comes back exactly as it was stored (but the named not-imported ones)', o.rec.length === 2 && mism.length === 0, { written: o.rec.length, steps: o.steps, mism: mism.slice(0, 8) });
  ok('A2 the catalog copy links to EXACTLY its own row (Row ID MPCVAR1001, key mpc|9001|1, catalog mpc)',
    !!L && L.masterRowId === 'MPCVAR1001' && L.masterKey === 'mpc|9001|1' && L.era === 'mpc', L && [L.masterRowId, L.masterKey, L.era]);
  ok('A3 a hand-entered copy stays hand-entered (era Manual, no catalog link)', !!H && H.era === 'Manual' && !H.masterRowId && !H.masterKey, H && [H.era, H.masterRowId, H.masterKey]);
  ok('A4 a new Inventory ID each, this import\'s batch, no moved-copy marks',
    !!L && !!H && L.inventoryId && H.inventoryId && L.inventoryId !== H.inventoryId && ['301', '401', '999'].indexOf(L.inventoryId) < 0 && ['301', '401', '999'].indexOf(H.inventoryId) < 0 &&
    L.importBatch === o.batch && H.importBatch === o.batch && !L.transferredFrom && !L.transferredTo,
    L && H && [L.inventoryId, H.inventoryId, L.importBatch, o.batch, L.transferredFrom]);
  ok('A5 Purchased From: the saved contact\'s name in the file links back to the contact (C-100)', !!L && L.purchasedFrom === 'C-100', L && L.purchasedFrom);
  ok('A6 a custom column the member named lands in a column of THAT name (Show Booth, Notes)',
    o.labelsNow.custom1 === 'Show Booth' && o.labelsNow.custom3 === 'Notes' && !!L && L.custom1 === o.source.linked.custom1 && L.custom3 === o.source.linked.custom3,
    { labels: o.labelsNow, c1: L && L.custom1, c3: L && L.custom3 });
  ok('A7 the automatic setup is never asked about an export (nothing sent out)', o.aiCalls.length === 0, o.aiCalls);
  const ms = o.mappingSeen || {};
  ok('A8 the column screen says it is an export; the 7 Catalog + 4 link columns show as not imported', ms.banner && ms.catalog === 7 && ms.link === 4, ms);
  ok('A9 a sticker already on another copy here is left off, and the done screen says so',
    !!L && L.stickerCode === '' && !!H && H.stickerCode === 'STK-2' && !!(o.doneSeen && o.doneSeen.sticker), { l: L && L.stickerCode, h: H && H.stickerCode, done: o.doneSeen });
  ok('A10 no page errors', errs.length === 0, errs.slice(0, 3));
  ok('A11 a column empty in the file is never named nor switched on (Custom 6-10)',
    ['custom6', 'custom7', 'custom8', 'custom9', 'custom10'].every(k => !o.labelsNow[k] && o.onNow[k] !== 'true'), { labels: o.labelsNow, on: o.onNow });
  ok('A13 an export goes straight from its columns to the import — never the automatic-setup or tab-question screens',
    o.drawn.indexOf('mapping') >= 0 && o.drawn.indexOf('consent') < 0 && o.drawn.indexOf('tabfacts') < 0, o.drawn);
  ok('A12 a photo folder another copy here already uses is left off, and the done screen says so',
    !!L && L.photoItem === '' && !!H && H.photoItem === o.source.hand.photoItem && !!(o.doneSeen && o.doneSeen.folder), { l: L && L.photoItem, done: o.doneSeen });
  return res;
}
function judgeE(o, errs) {
  const res = {}; const ok = (k, c, d) => { res[k] = { c: !!c, d }; };
  ok('E1 same Inventory ID and number but stored on another day = another collection\'s items: both are added', o.rec.length === 2, { written: o.rec.length, steps: o.steps, ts: o.triageSeen });
  return res;
}
function judgeD(o) {
  const res = {}; const ok = (k, c, d) => { res[k] = { c: !!c, d }; };
  ok('D1 Back from an export\'s column screen goes to picking a file — never the automatic-setup screen; nothing sent out',
    o.mappingSeen && o.mappingSeen.backTo === 'entry' && o.aiCalls.length === 0, { seen: o.mappingSeen, ai: o.aiCalls });
  ok('D2 opening an export\'s column screen and going Back names no column (nothing was imported)', o.mappingSeen && o.mappingSeen.named === 0, o.mappingSeen);
  return res;
}
function judgeB(o, errs) {
  const res = {}; const ok = (k, c, d) => { res[k] = { c: !!c, d }; };
  const ts = o.triageSeen || {};
  ok('B1 the same file into the same collection writes nothing', o.rec.length === 0, { written: o.rec.length, steps: o.steps });
  ok('B2 it says "2 already in your collection — not added again" and offers Close, not Next',
    ts.n === 2 && /^2 already in your collection/.test(ts.already || '') && ts.closeBtn, { ts, steps: o.steps });
  ok('B3 no page errors', errs.length === 0, errs.slice(0, 3));
  return res;
}

// C: other sheets, the automatic setup's list, the reader
async function sheetsC(pg) {
  return pg.evaluate(() => {
    const m = Object.assign({}, rrImpHeuristicMap(['Item Number', 'Item Only Price', 'Variation', 'Era', 'Box Condition (1-10)', 'Your Grade', 'Box Only Price', 'Sticker Code']).map,
      { everyday: rrImpHeuristicMap(['Item #', 'Condition', 'Description']).map });
    const p = rrImpBuildAiPayload([], []).appFields;
    const r = rrImpParseDelimited('﻿"Item Number","Notes"\r\n"9001","a, b ""c""\nline 2"\r\n,\r\n6464,FT 10" STRAIGHT\r\n');
    const tsv = rrImpParseDelimited('Item #\tNotes\n6464\tsee, here\n');
    const loose = rrImpParseDelimited('Item #,Notes\n6464,"Super O track\n2343,Santa Fe\n');
    const blankTsv = rrImpParseDelimited('\n\nItem #\tNotes\n6464\tsee, here\n');
    const crlfIn = rrImpParseDelimited('"a","b\r\nc"\r\n');
    const everyday = rrImpHeuristicMap(['Item #', 'Group ID', 'Item Photo Link', 'Date Added']);
    const yn = [_impYesNo('yes'), _impYesNo('Yes, except wheels'), _impYesNo('1 chip missing'), _impYesNo('X')];
    const toasts = []; window.showToast = m => { toasts.push(String(m)); };
    window.vaultPost = async () => ({ status: 500 }); try { vaultPost = window.vaultPost; } catch (e) {}
    rrImportOpen();
    _impLoadPaste('Item #,Group ID,Notes\n1,Disney,"never closed\n2,Disney,ok\n');
    _impRunHeuristic();
    const opts = Array.from(document.querySelectorAll('#imp-body select option')).map(x => x.value);
    const looseToast = toasts.filter(t => t === RR_IMP_ROUND_TRIP.looseQuotes).length;
    rrImportClose();
    const ai = rrImpValidateAiAnswer({ mappings: { T: { 'TMCC ID': 'tmccId', 'Var': 'variation', 'Owner': 'custom1' } } }, [{ name: 'T' }]);
    return { m, p, r: r.rows, tsv: tsv.rows, ai: ai.mappings.T || {}, loose, blankTsv: blankTsv.rows, crlfIn: crlfIn.rows, everyday, yn, opts, looseToast };
  });
}
function judgeC(o) {
  const res = {}; const ok = (k, c, d) => { res[k] = { c: !!c, d }; };
  ok('C1 a column\'s own heading is recognised (Item Only Price, Variation, Box Condition, Box Only Price, Sticker Code)',
    o.m['item only price'] === 'priceItem' && o.m['variation'] === 'variation' && o.m['box condition (1-10)'] === 'boxCond' && o.m['box only price'] === 'priceBox' && o.m['sticker code'] === 'stickerCode' && o.m['your grade'] === 'rawGrade', o.m);
  ok('C2 "Era" is NOT read as Year Made', o.m['era'] !== 'yearMade', o.m['era']);
  ok('C3 everyday sheets keep their old meaning (Condition = their grade, Description = their description)', o.m.everyday['condition'] === 'rawGrade' && o.m.everyday['description'] === 'yourDesc', o.m.everyday);
  ok('C4 the automatic setup may answer with every destination — the Command IDs, Variation, Item Type (audit #2) — never a custom column',
    ['tmccId', 'dcsId', 'dccAddress', 'otherCmdId', 'variation', 'itemType', 'boxCond', 'ignore'].every(f => o.p.indexOf(f) >= 0) && !o.p.some(f => /^custom\d+$/.test(f)) && o.ai['tmcc id'] === 'tmccId' && o.ai['var'] === 'variation' && !o.ai['owner'],
    { p: o.p, ai: o.ai });
  ok('C5 the CSV reader: UTF-8 mark gone, quoted comma / doubled quote / line break kept, empty row dropped, a mid-cell quote kept as text',
    JSON.stringify(o.r) === JSON.stringify([['Item Number', 'Notes'], ['9001', 'a, b "c"\nline 2'], ['6464', 'FT 10" STRAIGHT']]), o.r);
  ok('C7 a quote that never closes does not swallow the rows after it, and the reader says so',
    o.loose.looseQuotes === true && JSON.stringify(o.loose.rows) === JSON.stringify([['Item #', 'Notes'], ['6464', '"Super O track'], ['2343', 'Santa Fe']]), o.loose);
  ok('C8 a tab-separated paste that starts with blank lines is still read on tabs; a line break inside a quoted cell is a plain line break',
    JSON.stringify(o.blankTsv) === JSON.stringify([['Item #', 'Notes'], ['6464', 'see, here']]) && JSON.stringify(o.crlfIn) === JSON.stringify([['a', 'b\nc']]), [o.blankTsv, o.crlfIn]);
  ok('C9 an everyday sheet is never offered the app\'s own link columns (Group ID, a photo folder, Date Added) — nor is the automatic setup',
    !o.everyday.map['group id'] && !o.everyday.map['item photo link'] && !o.everyday.map['date added'] && !['groupId', 'setId', 'matchedTo', 'photoItem', 'photoBox', 'dateAdded', 'quickEntry'].some(f => o.p.indexOf(f) >= 0),
    { map: o.everyday.map, p: o.p });
  ok('C10 a yes/no cell becomes "Yes" only for a whole yes-word ("Yes, except wheels" is kept as written)',
    JSON.stringify(o.yn) === JSON.stringify(['Yes', 'Yes, except wheels', '1 chip missing', 'Yes']), o.yn);
  ok('C11 an everyday sheet\'s column screen offers none of the export-only columns; a never-closed quote is said out loud',
    o.opts.length > 10 && !['groupId', 'setId', 'matchedTo', 'photoItem', 'photoBox', 'dateAdded', 'quickEntry', 'description', 'condition'].some(f => o.opts.indexOf(f) >= 0) && o.looseToast === 1,
    { opts: o.opts, toast: o.looseToast });
  ok('C6 a tab-separated paste is read on tabs (a comma inside stays text)', JSON.stringify(o.tsv) === JSON.stringify([['Item #', 'Notes'], ['6464', 'see, here']]), o.tsv);
  return res;
}

// P: an everyday sheet with a photo column, through the real screens
async function photoRun(pg) {
  return pg.evaluate(async () => {
    const S = ms => new Promise(r => setTimeout(r, ms));
    // a catalog that has loaded (one row, not this item — the sheet's 555 is a hand entry)
    state.masterData = [{ itemNum: '9001', variation: '', itemType: 'Reefer', description: 'PRR reefer', _era: 'mpc', _tab: 'Lionel MPC-Modern', rowId: 'MPCBASE001', manufacturer: 'Lionel', gauge: 'O Gauge' }];
    _rebuildMasterIndex();
    state.masterByItemAll = state.masterByItem; state.masterAllRows = state.masterData.slice(); state.masterByRowIdAll = state.masterByRowId;
    window._allIdxComplete = true; try { _allIdxComplete = true; } catch (e) {}
    state.personalData = {};
    const appends = [], uploads = [];
    window.sheetsAppend = async (id, range, rows) => { appends.push({ range, rows }); return {}; };
    try { sheetsAppend = window.sheetsAppend; } catch (e) {}
    window.vaultPost = async () => ({ status: 500 }); try { vaultPost = window.vaultPost; } catch (e) {}
    window.forceRefreshData = () => {}; try { forceRefreshData = window.forceRefreshData; } catch (e) {}
    window.driveUploadItemPhoto = async (file, itemNum, view, invId, label, cb) => { uploads.push([file && file.name, itemNum, invId]); if (cb) cb({ id: 'PH1' }); return 'https://drive.google.com/drive/folders/FOLDER-' + invId; };
    try { driveUploadItemPhoto = window.driveUploadItemPhoto; } catch (e) {}
    window.showToast = () => {};
    rrImportOpen();
    _impLoadAnyFile(new File(['Item #,Description,Item Type,Photo\r\n555,Old station,Die-cast plane,ZW250.JPG\r\n'], 'mine.csv', { type: 'text/csv' }));
    const steps = []; let gave = false;
    for (let n = 0; n < 40; n++) {
      await S(150);
      if (!_imp) break;
      const st = _imp.step;
      if (steps[steps.length - 1] !== st) steps.push(st);
      if (st === 'done') break;
      if (st === 'writing') continue;
      if (st === 'photos' && !gave) { gave = true; _impPhotoFilesChosen([{ name: 'ZW250.JPG', file: new File(['x'], 'ZW250.JPG', { type: 'image/jpeg' }) }]); await S(100); }
      const body = document.getElementById('imp-body');
      const btns = body.querySelectorAll('.imp-foot .imp-btn.primary');
      const b = btns[btns.length - 1];
      if (b) b.click();
    }
    const written = [].concat.apply([], appends.filter(a => /!A:A$/.test(a.range)).map(a => a.rows));
    const pi = PERSONAL_SCHEMA.findIndex(s => s.field === 'photoItem'), ii = PERSONAL_SCHEMA.findIndex(s => s.field === 'inventoryId');
    const si = PERSONAL_SCHEMA.findIndex(s => s.field === 'subType');
    return { steps, uploads, n: written.length, photo: written[0] ? String(written[0][pi] || '') : '', inv: written[0] ? String(written[0][ii] || '') : '', sub: written[0] ? String(written[0][si] || '') : '' };
  });
}
function judgeP(o, errs) {
  const res = {}; const ok = (k, c, d) => { res[k] = { c: !!c, d }; };
  ok('P1 an imported photo is uploaded AND its item gets the copy\'s photo folder as Item Photo Link',
    o.n === 1 && o.uploads.length === 1 && o.photo === 'https://drive.google.com/drive/folders/FOLDER-' + o.inv, o);
  ok('P3 an Item Type that is not one of the 26 types is kept (in Sub Type), never dropped', o.sub === 'Die-cast plane', o);
  ok('P2 no page errors', errs.length === 0, errs.slice(0, 3));
  return res;
}

async function sourceS(pg) {
  return pg.evaluate(() => {
    const dest = rrImpDestinationFields({ custom: true, exportOnly: true });
    const not = RR_IMPORT_NOT_DESTINATIONS;
    const nowhere = PERSONAL_SCHEMA.map(s => s.field).filter(f => !not[f] && dest.indexOf(rrImpAliasField(f)) < 0);
    const noReason = Object.keys(not).filter(k => !String(not[k] || '').trim());
    const unknown = Object.keys(not).filter(k => !PERSONAL_SCHEMA.some(s => s.field === k));
    return { nowhere, noReason, unknown };
  });
}


const EXPECT = {
  oldReader: ['A1'], oldDest: ['A1'], eraYear: ['C2'], varBlank: ['A1'], noDup: ['B1'], numberOnly: ['A2'],
  noSuffix: ['A6'], condIgnored: ['A1'], stickerTwice: ['A9'], photoLinkName: ['P1'], aiHand: ['C4'],
  backToConsent: ['D1'], emptyMapped: ['A11'], folderShared: ['A12'], idOnly: ['E1'], typeBucketOnly: ['A1'], exportOnlyEverywhere: ['C9'],
  tabQuestions: ['A13'], claimOnDraw: ['D2'], yesPrefix: ['C10'], menuAll: ['C11'], quietLoose: ['C11'], typeDropped: ['P3'],
};
async function launch() { const ex = '/opt/pw-browsers/chromium'; return chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {}); }
function runAllWith(browser) {
  return async (planted, which) => {
    const out = {};
    if (!which || which.includes('A')) { const b = await boot(browser, planted); Object.assign(out, judgeA(await roundTrip(b.pg, {}), b.errs)); await b.ctx.close(); }
    if (!which || which.includes('B')) { const b = await boot(browser, planted); Object.assign(out, judgeB(await roundTrip(b.pg, { same: true }), b.errs)); await b.ctx.close(); }
    if (!which || which.includes('E')) { const b = await boot(browser, planted); Object.assign(out, judgeE(await roundTrip(b.pg, { same: true, otherDay: true }), b.errs)); await b.ctx.close(); }
    if (!which || which.includes('D')) { const b = await boot(browser, planted); Object.assign(out, judgeD(await roundTrip(b.pg, { back: true }))); await b.ctx.close(); }
    if (!which || which.includes('C')) { const b = await boot(browser, planted); Object.assign(out, judgeC(await sheetsC(b.pg))); await b.ctx.close(); }
    if (!which || which.includes('P')) { const b = await boot(browser, planted); Object.assign(out, judgeP(await photoRun(b.pg), b.errs)); await b.ctx.close(); }
    return out;
  };
}
module.exports = { T, tally, PLANTS, EXPECT, boot, sourceS, launch, runAllWith };
