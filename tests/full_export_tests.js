#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// FULL EXPORT — fullexport, 2026-11-29   (real Chromium, the REAL app)
//
// PLAN_2026-11-29_FULL_EXPORT.md ([stated] Brad 09:07 CT "yes" plan, 09:09 CT
// "yes" build + "emergency ship this if possible"). Customer Cyg Van:
// Preferences → Export Full Collection "appears to be incomplete. i dont see
// many of the data fields." It wrote a hand-kept list of 22 names; the sheet
// has 61 columns (PERSONAL_SCHEMA).
//
// C  columns: EVERY PERSONAL_SCHEMA field once, in sheet order, then the
//    "Catalog …" columns from RR_FULL_EXPORT (config.js) — nothing else
// N  names: a column the member renamed (Custom 1 …) is headed with THEIR name;
//    one they never named keeps its own; the rest use the sheet's heading
// V  values: every field of every owned copy is in the file exactly as stored
//    (quotes, commas, line breaks, ä / ’ / em dash all read back the same)
// P  Purchased From: a saved contact → its name; a hand-typed value or an id no
//    longer in Contacts → written exactly as stored (never "a saved contact")
// K  catalog columns: filled from the copy's OWN catalog row; blank for a
//    hand-entered copy; the copy's own columns never filled from the catalog
// F  file: starts with the UTF-8 mark, only owned copies, sorted by number,
//    named my-collection-<today>.csv, the done toast shown, every cell quoted,
//    rows end CR LF
// W  the full catalog (review 2026-11-29): a collection with catalog copies
//    WAITS for it before writing (no blank Catalog columns said nothing);
//    past RR_FULL_EXPORT.waitMs it writes and SAYS the Catalog columns may be
//    short; a second press while waiting makes no second file; a hand-entered-
//    only collection never waits
// N4 a member's name that repeats another heading says which column it is
// V3 Quick Entry (true/false on the record) is written as the sheet holds it
// S  source: no heading list typed into prefs.js's export
// X  planted offenders — each one turns a named check above red
// ═══════════════════════════════════════════════════════════════════════════
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  full_export_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + String(JSON.stringify(detail === undefined ? null : detail)).slice(0, 900))); cond ? pass++ : fail++; }

function plant(file, from, to) {
  const s = fs.readFileSync(path.join(APP, file), 'utf8');
  if (s.split(from).length !== 2) throw new Error('planted ' + file + ': the anchor moved (' + from.slice(0, 60) + '); update this test');
  return { file: file, body: s.replace(from, to) };
}
const PREFS = fs.readFileSync(path.join(APP, 'prefs.js'), 'utf8');
const OLD_LIST = "const headers = ['Item #','Variation','Condition','All Original','Price Paid','Box Price','Complete Price','Has Box','Box Condition','Item Photo','Box Photo','Notes','Date Purchased','Est. Worth','Matched To','Set ID','Year Made','Is Error','Error Desc','Inventory ID','Group ID','Location'];";
const PLANTS = {
  // the old 22-name list back as the export's headings + cells
  oldList: () => plant('prefs.js', "      const t = rrFullExportTable(owned);",
    "      " + OLD_LIST + "\n" +
    "      const t = { heads: headers, rows: owned.map(function (pd) { return [pd.itemNum, pd.variation, pd.condition, pd.allOriginal, pd.priceItem, pd.priceBox, pd.priceComplete, pd.hasBox, pd.boxCond, pd.photoItem, pd.photoBox, pd.notes, pd.datePurchased, pd.userEstWorth, pd.matchedTo, pd.setId, pd.yearMade, pd.isError, pd.errorDesc, pd.inventoryId, pd.groupId, pd.location].map(function (v) { return v == null ? '' : String(v); }); }) };"),
  // one schema column left out (Notes)
  skipField: () => plant('prefs.js', "  const heads = PERSONAL_SCHEMA.map(function (s) {", "  const heads = PERSONAL_SCHEMA.filter(function (s) { return s.field !== 'notes'; }).map(function (s) {"),
  // the member's own column names ignored
  noNames: () => plant('prefs.js', "try { nm = (f && typeof rrFieldLabel === 'function')", "try { nm = (false && typeof rrFieldLabel === 'function')"),
  // every Purchased From through _ctLabel ("a saved contact" for typed text)
  allContacts: () => plant('prefs.js', "      if (known) { try { const n = window._ctLabel(id);", "      if (true) { try { const n = window._ctLabel(id);"),
  // the UTF-8 mark gone
  noBom: () => plant('prefs.js', "  return '\\uFEFF' + [heads]", "  return '' + [heads]"),
  // a hand-entered copy's own values poured into the Catalog columns
  catFill: () => plant('prefs.js', "      if (!row) return '';\n", "      if (!row) return String(pd[c.key] == null ? '' : pd[c.key]);\n"),
  // a copy's own blank columns filled from its catalog row
  ownFromCat: () => plant('prefs.js', ".map(function (pd) { return PERSONAL_SCHEMA.map(function (s) { return val(pd, s.field); }).concat(catVals(pd)); });",
    ".map(function (pd) { return PERSONAL_SCHEMA.map(function (s) { var r0 = rrCopyCatalogRow(pd); return (pd[s.field] === '' && r0 && r0[s.field] != null) ? String(r0[s.field]) : val(pd, s.field); }).concat(catVals(pd)); });"),
  // not sorted / sold copies included
  noSort: () => plant('prefs.js', "    .sort(function (a, b) { return String(a.itemNum || '').localeCompare(String(b.itemNum || ''), undefined, { numeric: true }); })\n", ''),
  allCopies: () => plant('prefs.js', ".filter(function (pd) { return pd && pd.owned; });", ".filter(function (pd) { return pd; });"),
  // rows end with a bare line break
  bareLf: () => plant('prefs.js', ".join(','); }).join('\\r\\n');", ".join(','); }).join('\\n');"),
  // the export no longer waits for the catalog
  noWait: () => plant('prefs.js', "  if (!_rrFullExportNeedsCatalog(owned) || _rrFullExportCatalogReady()) { write(false); return; }", "  write(false); return;"),
  // waits whenever the catalog is incomplete, even with every copy found (first-round rule)
  waitAlways: () => plant('prefs.js', "    try { return typeof rrCopyCatalogRow === 'function' && !rrCopyCatalogRow(pd); } catch (e) { return true; }", "    return true;"),
  // the late export says nothing about the short Catalog columns
  quietLate: () => plant('prefs.js', "      if (catalogShort) showToast(", "      if (false) showToast("),
  // a named custom column headed with the name alone (importroundtrip, 2026-11-29 — replaces the
  // retired noDedupe plant: a named custom column now always carries its column, so the repeat
  // rule no longer decides N4 on its own)
  noSlotSuffix: () => plant('prefs.js', "    if (named[s.field] && (isNamedSlot || seen[String(heads[i]).toLowerCase()] > 1))", "    if (named[s.field] && (seen[String(heads[i]).toLowerCase()] > 1))"),
  // Quick Entry written as true / false
  rawBool: () => plant('prefs.js', "    if (typeof v === 'boolean') return v ? 'Yes' : '';\n", ''),
};

// the source check, so a planted text can be run through it too
function srcCheck(text) {
  const a = text.indexOf('function rrFullExportTable'), b = text.indexOf('function exportFullCollection');
  const end = text.indexOf('\n}\n', b);
  const body = (a >= 0 && b >= 0 && end > b) ? text.slice(a, end) : '';
  const bad = [];
  if (!body) bad.push('export functions not found');
  if (/['"]Item #['"]/.test(body)) bad.push("a typed heading ('Item #')");
  if (/\bheaders\s*=\s*\[/.test(body)) bad.push('a typed heading list (headers = [)');
  if (!/PERSONAL_SCHEMA\.map/.test(body)) bad.push('columns not taken from PERSONAL_SCHEMA');
  return bad;
}

// strict: every cell starts with a quote, a row ends only with CR LF
function strictCsv(text) {
  if (!text) return false;
  let q = false, atStart = true;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') i++; else q = false; } continue; }
    if (atStart) { if (ch !== '"') return false; q = true; atStart = false; continue; }
    if (ch === ',') { atStart = true; continue; }
    if (ch === '\r' && text[i + 1] === '\n') { i++; atStart = true; continue; }
    return false;   // a bare line break, or text after a closing quote
  }
  return !q;
}
// RFC-4180 reader (what Excel / Google Sheets do with the file)
function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\r' && text[i + 1] === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i++; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  row.push(cell); rows.push(row);
  return rows;
}

async function run(browser, planted, sc) {
  sc = sc || {};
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
  const out = await pg.evaluate(async (sc) => {
    const S = ms => new Promise(r => setTimeout(r, ms));
    const MPC = 'Lionel MPC-Modern';
    state.masterData = [Object.assign({ itemNum: '9001', variation: '1', itemType: 'Reefer', description: 'PRR 40-foot reefer', varDesc: 'brown body', _era: 'mpc', _tab: MPC,
      rowId: 'LIONLIONLI', yearProd: '2010', roadName: 'Pennsylvania', manufacturer: 'Lionel', gauge: 'O Gauge', refLink: '' })];
    _rebuildMasterIndex();
    state.masterByItemAll = state.masterByItem; state.masterAllRows = state.masterData.slice(); state.masterByRowIdAll = state.masterByRowId;
    window._allIdxComplete = true;
    state.contactsData = [{ id: 'C-100', name: 'Sam Jones', business: 'Jones Hobby' }];
    const setName = (k, v) => { try { _prefSet(k, v); } catch (e) { try { localStorage.setItem(k, v); } catch (e2) {} } };
    setName('lv_label_custom1', 'Show Booth');
    setName('lv_label_custom3', 'Notes');   // the same as the sheet's own Notes column
    // every schema field filled with a value of its own, so a dropped or shifted column shows
    const fill = (tag) => { const o = {}; PERSONAL_SCHEMA.forEach((s, i) => { o[s.field] = tag + '·' + s.field + '·' + i; }); return o; };
    const linked = Object.assign(fill('L'), { owned: true, itemNum: '9001', variation: '1', era: 'mpc', masterRowId: 'LIONLIONLI', masterKey: 'mpc|9001|1',
      manufacturer: 'Lionel', itemType: '', roadName: '', description: '', gauge: '', purchasedFrom: 'C-100', quickEntry: true, row: 3, inventoryId: '301' });
    const hand = Object.assign(fill('H'), { owned: true, itemNum: '40813', variation: '', era: 'Manual', masterRowId: '', masterKey: '', manufacturer: 'Märklin',
      itemType: 'Freight Car', roadName: 'GTW/Grand Trunk Western', description: '40’ Rebuilt "Steel" Boxcar, red\nsecond line — ok', gauge: 'HO',
      notes: 'He said "mint", I said, maybe', purchasedFrom: 'Train show, York', row: 4, inventoryId: '401' });
    const gone = Object.assign(fill('G'), { owned: true, itemNum: '200', variation: '', era: 'Manual', masterRowId: '', masterKey: '', purchasedFrom: 'C-999', row: 5, inventoryId: '402' });
    const sold = Object.assign(fill('X'), { owned: false, itemNum: '1', era: 'Manual', masterRowId: '', masterKey: '', row: 6, inventoryId: '403' });
    state.personalData = sc.handOnly ? { a: hand, d: gone } : { a: hand, b: linked, c: sold, d: gone };
    // the full catalog still loading (W): not complete; a build "finishes" after sc.slow ms, or never
    let built = 0;
    if (sc.slow || sc.never || sc.loadedAlready) {
      _allIdxComplete = false;
      // still loading = the catalog copy's row is NOT in what has loaded yet (unless sc.loadedAlready);
      // the stand-in build brings the row in, THEN says complete — as the real one does
      const keep = state.masterData.slice();
      const use = rows => { state.masterData = rows; _rebuildMasterIndex(); state.masterByItemAll = state.masterByItem; state.masterAllRows = rows.slice(); state.masterByRowIdAll = state.masterByRowId; };
      if (!sc.loadedAlready) use([]);
      window._scheduleLookupIndex = function () { built++; if (sc.slow) setTimeout(function () { use(keep); _allIdxComplete = true; }, sc.slow); };
      try { _scheduleLookupIndex = window._scheduleLookupIndex; } catch (e) {}
      if (sc.never) RR_FULL_EXPORT.waitMs = 1200;
    }
    // catch the file instead of downloading it
    let blob = null, name = null, toast = null, files = 0;
    const toasts = [];
    const oc = URL.createObjectURL; URL.createObjectURL = b => { blob = b; files++; return 'blob:test'; };
    const ck = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { name = this.download; };
    window.showToast = m => { toast = String(m); toasts.push(toast); };
    let threw = null;
    try { exportFullCollection(); if (sc.twice) exportFullCollection(); } catch (e) { threw = e.message; }
    const early = files;   // a file written before the catalog was ready?
    if (sc.slow || sc.never) await S(Math.max(sc.slow || 0, 1200) + 1500);
    // the export reads the master lazily — leave nothing half-swapped for the read-back
    URL.createObjectURL = oc; HTMLAnchorElement.prototype.click = ck;
    const text = blob ? await blob.text() : '';
    const buf = blob ? Array.from(new Uint8Array(await blob.arrayBuffer()).slice(0, 3)) : [];
    return {
      threw, text, buf, name, toast, toasts, files, early, built, cfg: { done: RR_FULL_EXPORT.done, waiting: RR_FULL_EXPORT.waiting, short: RR_FULL_EXPORT.doneCatalogShort }, today: rrToday(), type: blob ? blob.type : '',
      schema: PERSONAL_SCHEMA.map(s => ({ field: s.field, header: s.header })),
      cat: RR_FULL_EXPORT.catalog.map(c => c.header),
      custom2: (window.RR_USER_FIELDS || []).filter(f => f.key === 'custom2').map(f => rrFieldLabel(f))[0] || 'Custom 2',
      shipperName: (window.RR_USER_FIELDS || []).filter(f => f.key === 'shipper').map(f => rrFieldLabel(f))[0] || '',
      copies: { hand, linked, gone },
    };
  }, sc);
  await ctx.close();
  return { out, errs };
}

function judge(r, only) {
  const o = r.out, res = {};
  const ok = (k, c, d) => { res[k] = { c: !!c, d }; };
  const text = o.text || '';
  const rows = parseCsv(text.replace(/^﻿/, ''));
  const heads = rows[0] || [];
  const body = rows.slice(1);
  const want = o.schema.length + o.cat.length;
  const fieldsOk = o.schema.every((s, i) => heads[i] != null) && heads.length === want;
  ok('C1 every column of the sheet + the Catalog columns, nothing else (' + want + ')', !o.threw && fieldsOk, { threw: o.threw, got: heads.length, want, heads });
  // sheet order of the copy columns is proven cell by cell in V1 (each cell carries its own field's name)
  ok('C2 the Catalog columns come after the copy columns, in RR_FULL_EXPORT order', fieldsOk && o.cat.every((h, i) => heads[o.schema.length + i] === h), { tail: heads.slice(o.schema.length) });
  // 2026-11-29 (importroundtrip, PLAN_2026-11-29_IMPORT_ROUND_TRIP, [stated] Brad 15:44 CT "Yes"): a named
  // custom column now ALWAYS says which column it is, so Import puts it back by name in any account.
  // Was: 'Show Booth' alone.
  ok('N1 a column the member named is headed with THEIR name and its column (Custom 1 → "Show Booth (Custom 1)")', heads[o.schema.findIndex(s => s.field === 'custom1')] === 'Show Booth (Custom 1)', heads[o.schema.findIndex(s => s.field === 'custom1')]);
  ok('N2 a column never named keeps its own name (Custom 2)', heads[o.schema.findIndex(s => s.field === 'custom2')] === o.custom2, { got: heads[o.schema.findIndex(s => s.field === 'custom2')], want: o.custom2 });
  const fixedOk = o.schema.every((s, i) => /^custom\d+$/.test(s.field) || ['shipper', 'locationDetail', 'subCollection', 'subType'].includes(s.field) || heads[i] === s.header);
  ok('N3 every other column uses the sheet\'s own heading', fixedOk, o.schema.map((s, i) => [s.header, heads[i]]).filter(p => p[0] !== p[1]));
  const byNum = {}; body.forEach(r => { byNum[r[o.schema.findIndex(s => s.field === 'itemNum')]] = r; });
  const pfIdx = o.schema.findIndex(s => s.field === 'purchasedFrom');
  const mism = [];
  ['hand', 'linked', 'gone'].forEach(k => {
    const pd = o.copies[k], row = byNum[pd.itemNum];
    if (!row) { mism.push([k, 'row missing']); return; }
    o.schema.forEach((s, i) => { if (i === pfIdx) return; const x = pd[s.field]; const w = x === true ? 'Yes' : x === false ? '' : x == null ? '' : String(x); if (row[i] !== w) mism.push([k, s.field, row[i], w]); });
  });
  ok('V1 every field of every owned copy is in the file exactly as stored', fieldsOk && mism.length === 0, mism.slice(0, 6));
  const hr = byNum['40813'] || [];
  ok('V2 quotes, commas, a line break, ä / ’ / em dash read back the same', hr[o.schema.findIndex(s => s.field === 'description')] === o.copies.hand.description && hr[o.schema.findIndex(s => s.field === 'manufacturer')] === 'Märklin', hr.slice(0, 5));
  ok('P1 a saved contact is written as its name ("Sam Jones — Jones Hobby")', (byNum['9001'] || [])[pfIdx] === 'Sam Jones — Jones Hobby', (byNum['9001'] || [])[pfIdx]);
  ok('P2 a hand-typed Purchased From is written exactly as typed', hr[pfIdx] === 'Train show, York', hr[pfIdx]);
  ok('P3 an id no longer in Contacts is kept (never "a saved contact")', (byNum['200'] || [])[pfIdx] === 'C-999', (byNum['200'] || [])[pfIdx]);
  const cs = o.schema.length, lr = byNum['9001'] || [];
  const catWant = ['Lionel', 'Reefer', 'PRR 40-foot reefer', 'brown body', 'Pennsylvania', '2010', 'O Gauge'];
  ok('K1 a catalog copy gets its row\'s maker, type, description, variation, road, year, scale', JSON.stringify(lr.slice(cs)) === JSON.stringify(catWant), { got: lr.slice(cs), want: catWant });
  ok('K2 a hand-entered copy\'s Catalog columns are blank', hr.length === want && hr.slice(cs).every(v => v === ''), hr.slice(cs));
  ok('K3 the copy\'s own columns are NOT filled from the catalog (its blank Type stays blank)', lr[o.schema.findIndex(s => s.field === 'itemType')] === '' && lr[o.schema.findIndex(s => s.field === 'roadName')] === '', [lr[o.schema.findIndex(s => s.field === 'itemType')], lr[o.schema.findIndex(s => s.field === 'roadName')]]);
  ok('F1 the file starts with the UTF-8 mark (EF BB BF)', JSON.stringify(o.buf) === '[239,187,191]', o.buf);
  ok('F2 only owned copies, sorted by number (200, 9001, 40813)', JSON.stringify(body.map(r => r[0])) === JSON.stringify(['200', '9001', '40813']), body.map(r => r[0]));
  ok('F3 named my-collection-<today>.csv', o.name === 'my-collection-' + o.today + '.csv', o.name);
  const c3 = o.schema.findIndex(s => s.field === 'custom3'), nIdx = o.schema.findIndex(s => s.field === 'notes');
  ok('N4 a member\'s name that repeats a heading says which column it is ("Notes (Custom 3)"; the sheet\'s Notes stays "Notes")', heads[c3] === 'Notes (Custom 3)' && heads[nIdx] === 'Notes', [heads[c3], heads[nIdx]]);
  ok('V3 Quick Entry is written as the sheet holds it ("Yes")', (byNum['9001'] || [])[o.schema.findIndex(s => s.field === 'quickEntry')] === 'Yes', (byNum['9001'] || [])[o.schema.findIndex(s => s.field === 'quickEntry')]);
  ok('F5 every cell quoted, every row ends CR LF (no bare line break outside a cell)', strictCsv(text.replace(/^\uFEFF/, '')), null);
  ok('F4 the done toast is shown, no page errors', !!o.toast && /exported/i.test(o.toast) && r.errs.length === 0, { toast: o.toast, errs: r.errs });
  return res;
}

// the catalog-loading cases (W) — each its own page
async function waits(browser, planted) {
  const res = {};
  const ok = (k, c, d) => { res[k] = { c: !!c, d }; };
  const slow = await run(browser, planted, { slow: 900 });
  const so = slow.out, srows = parseCsv((so.text || '').replace(/^\uFEFF/, ''));
  const sCat = (srows.find(r => r[0] === '9001') || []).slice(so.schema.length);
  ok('W1 catalog still loading: nothing written until it is ready, the load started, then the file with its Catalog columns', so.early === 0 && so.built >= 1 && so.files === 1 && sCat[0] === 'Lionel' && so.toasts[0] === so.cfg.waiting && so.toast === so.cfg.done && slow.errs.length === 0,
    { early: so.early, built: so.built, files: so.files, cat: sCat, toasts: so.toasts, errs: slow.errs });
  const nev = await run(browser, planted, { never: true });
  const no = nev.out;
  ok('W2 catalog never ready: the file is still written after the wait, and the message SAYS Catalog columns may be blank', no.early === 0 && no.files === 1 && no.toast === no.cfg.short && nev.errs.length === 0, { early: no.early, files: no.files, toast: no.toast });
  const two = await run(browser, planted, { slow: 900, twice: true });
  ok('W3 a second press while waiting makes no second file', two.out.files === 1, { files: two.out.files });
  const al = await run(browser, planted, { loadedAlready: true });
  const aCat = (parseCsv((al.out.text || '').replace(/^\uFEFF/, '')).find(r => r[0] === '9001') || []).slice(al.out.schema.length);
  ok('W5 catalog still loading but every catalog copy is found already: written at once, Catalog columns filled', al.out.early === 1 && al.out.built === 0 && aCat[0] === 'Lionel' && al.out.toast === al.out.cfg.done, { early: al.out.early, built: al.out.built, cat: aCat, toast: al.out.toast });
  const hand = await run(browser, planted, { never: true, handOnly: true });
  ok('W4 a collection of hand-entered items only never waits for the catalog', hand.out.early === 1 && hand.out.files === 1 && hand.out.toast === hand.out.cfg.done, { early: hand.out.early, toast: hand.out.toast });
  return res;
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  try {
    // ── the real app ──
    const real = judge(await run(browser, null));
    Object.keys(real).forEach(k => T(k, real[k].c, real[k].d));
    const W = await waits(browser, null);
    Object.keys(W).forEach(k => T(k, W[k].c, W[k].d));
    // ── source ──
    const bad = srcCheck(PREFS);
    T('S1 no heading list typed into prefs.js\'s export; columns from PERSONAL_SCHEMA', bad.length === 0, bad);
    if (plantsOn()) {
    // ── planted offenders ──
    const expect = {
      oldList: ['C1', 'V1', 'K1'], skipField: ['C1'], noNames: ['N1'], allContacts: ['P2'], noBom: ['F1'], catFill: ['K2'],
      ownFromCat: ['K3'], noSort: ['F2'], allCopies: ['F2'], bareLf: ['F5'], noWait: ['W1'], quietLate: ['W2'], waitAlways: ['W5'], noSlotSuffix: ['N1'], rawBool: ['V3'],
    };
    for (const name of Object.keys(PLANTS)) {
      const p = PLANTS[name]();
      const res = /^W/.test(expect[name][0]) ? await waits(browser, p) : judge(await run(browser, p));
      const turned = expect[name].filter(pre => Object.keys(res).some(k => k.startsWith(pre + ' ') && !res[k].c));
      T('X planted ' + name + ' turns ' + expect[name].join(' + ') + ' red', turned.length === expect[name].length, { turned, red: Object.keys(res).filter(k => !res[k].c) });
    }
    const pb = srcCheck(PLANTS.oldList().body);
    T('X planted oldList turns S1 red', pb.length > 0, pb);
    } else plantsSkipped(16);   // 2026-11-29 gate: planted proofs run nightly (tests/lib/plants.js)
  } finally { await browser.close(); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
