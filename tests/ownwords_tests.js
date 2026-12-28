#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════════════
// A COLLECTOR'S OWN WORDS ON A CATALOG ITEM — 2026-12-28 (ownwords)
//
// Customer Jeff Fiarman: "Why can you not always edit the Road name?" Brad: "we
// allow them but we put an astrix denoting it's been modified … it maybe the
// customer picked the wrong number or missed a -1".
// PLAN_2026-12-28_EDIT_CATALOG_ITEMS.md
//
//   A  the rule (rrOwnMarks / rrOwnWords / rrOwnShown) in the real app
//   B  Update Info, real clicks: change, *, tap it, put back, clear; a missed -1;
//      nothing close; another maker; Back; own item; a box piece; a tender
//   C  the same words and * on every screen of an owned item; the Master Catalog
//      and the catalog rows untouched
//   D  phone + computer; words with < & ' in them; no page error
//   S  no screen of owned items reads a road name past the rule; the drawn words
//      never reach a save
//   P  each rule broken on purpose → red
// RR_SHOTS=<folder> saves pictures.
// ═════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  ownwords_tests needs playwright: ' + e.message); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
const SHOTS = process.env.RR_SHOTS || '';
let pass = 0, fail = 0;
function ok(n, cond, extra) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (extra === undefined ? '' : typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 700))); cond ? pass++ : fail++; }
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');
const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36';

const row = (rowId, itemNum, roadName, extra) => Object.assign({ rowId, itemNum, roadName, itemType: 'Diesel Locomotive', description: roadName + ' GP-7 Diesel', variation: '', varDesc: '',
  yearProd: '1983', gauge: 'O', _era: 'mpc', _tab: 'Lionel MPC-Modern', manufacturer: 'Lionel', refLink: '' }, extra || {});
const MASTER = [
  row('R1', '8359', 'Chessie System', { description: 'GP-7 Diesel' }),
  row('R2', '8359-1', 'Erie Lackawanna', { yearProd: '1984' }),
  row('R3', '8359-2', 'Reading & Northern'),
  row('R4', '8359', 'Wabash', { _era: 'mth_o', _tab: 'MTH O', manufacturer: 'MTH' }),
  row('R5', '9700', 'Southern', { itemType: 'Boxcar', description: 'Southern Boxcar' }),
  row('R6', '736', 'Lionel Lines', { itemType: 'Steam Locomotive', description: '2-8-4 Berkshire', _era: 'pw', _tab: 'Lionel PW - Items' }),
  row('R7', '2671W', 'Lionel Lines', { itemType: 'Tender', description: 'Tender', _era: 'pw', _tab: 'Lionel PW - Items' }),
  row('R9', '2343P', 'Santa Fe', { variation: '1', varDesc: 'early', description: 'F-3 A', _era: 'pw', _tab: 'Lionel PW - Items' }), row('R10', '2343P', 'Santa Fe', { variation: '2', varDesc: 'late', description: 'F-3 A', _era: 'pw', _tab: 'Lionel PW - Items' }),
  row('R11', '2343C', 'Santa Fe', { description: 'F-3 B', _era: 'pw', _tab: 'Lionel PW - Items' }), row('R12', '2343T', 'Santa Fe', { description: 'F-3 A dummy', _era: 'pw', _tab: 'Lionel PW - Items' }),
  row('R8', '9701', '', { itemType: 'Boxcar', description: 'Plain Boxcar' }),
];
const copy = (inventoryId, itemNum, r, extra) => Object.assign({ owned: true, inventoryId, itemNum, variation: '', row: Number(inventoryId) - 90, condition: '8', priceItem: '45', userEstWorth: '120',
  datePurchased: '2026-08-06', dateAdded: '2026-08-06', notes: 'my notes', photoItem: '', era: r._era, manufacturer: r.manufacturer, itemType: r.itemType, roadName: r.roadName,
  masterDescription: r.description, masterRowId: r.rowId, masterKey: '', location: 'Shelf 1', changedFields: '' }, extra || {});
const PD = {};
[ copy('101', '8359', MASTER[0]), copy('102', '9700', MASTER[4]),
  copy('103', '736', MASTER[5], { groupId: 'G1', matchedTo: '2671W' }), copy('104', '2671W', MASTER[6], { groupId: 'G1', matchedTo: '736' }),
  copy('105', '9700', MASTER[4], { roadName: 'Southern Railway (old)' }),          // saved before the catalog was corrected: no mark
  copy('106', '9701', MASTER.find(m => m.rowId === 'R8')), copy('107', '9701-BOX', MASTER.find(m => m.rowId === 'R8'), { roadName: '', groupId: 'G2' }),
].forEach(p => { PD[p.inventoryId] = p; });

async function open(browser, o) {
  o = o || {};
  const phone = !!o.phone;
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1300, height: 900 }, isMobile: phone, hasTouch: phone, userAgent: phone ? UA : undefined, deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.addInitScript(() => { try { localStorage.setItem('lv_welcome_seen', '1'); localStorage.setItem('lv_onboarded', '1'); } catch (e) {} });
  const pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await pg.route('**', r => {
    const u = r.request().url(), base = u.split('?')[0];
    if (!/^(file|data|about|blob):/.test(u)) return r.abort();
    for (const f of Object.keys(o.swap || {})) if (base.endsWith('/app/' + f)) return r.fulfill({ body: o.swap[f], contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(900);
  await pg.evaluate(({ master, pd }) => {
    try { _aiUsageMarkSeen(); } catch (e) {}
    state.masterData = master.slice(); try { _rebuildMasterIndex(); } catch (e) {}
    state.masterAllRows = master.slice();
    state.personalData = JSON.parse(JSON.stringify(pd));
    try { _rebuildPdIndex(); } catch (e) {}
    state.forSaleData = { 102: { itemNum: '9700', variation: '', inventoryId: '102', askingPrice: '50', dateListed: '2026-08-01', row: 3 } };
    state.upgradeData = { 101: { itemNum: '8359', variation: '', listType: 'Upgrade', inventoryId: '101', row: 3, priority: 'High', manufacturer: 'Lionel' } };
    state.wantData = {}; state.soldData = {}; state.isData = {}; state.partsData = {};
    state.personalSheetId = 'SHEET'; window.accessToken = '';
    window.__toasts = []; window.showToast = m => { window.__toasts.push(String(m)); };
    window.__sheet = {}; window.__writes = [];
    const cellOf = v => v == null ? '' : String(v).replace(/^'/, '');
    Object.values(state.personalData).forEach(p => { window.__sheet[p.row] = rrRecordRow(p).map(cellOf); });
    const toIdx = s => { let n = 0; for (const ch of s) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
    window.rrWhereIsRow = async (s, t, r) => ({ ok: true, row: r });
    window.rrVerifiedRowUpdate = async () => true;
    window.sheetsGet = async (id, rg) => { const m = /!A(\d+):/.exec(rg); return { values: [((m && window.__sheet[+m[1]]) || []).slice()] }; };
    window.sheetsUpdate = async (id, rg, vals) => {
      window.__writes.push(rg);
      const m = /!([A-Z]+)(\d+)(?::([A-Z]+)\d+)?$/.exec(rg); if (!m || !/^My Collection/.test(rg)) return;
      const r = window.__sheet[+m[2]] = window.__sheet[+m[2]] || [];
      vals[0].forEach((v, i) => { r[toIdx(m[1]) + i] = cellOf(v); });
    };
    window.__cell = (inv, f) => { const p = state.personalData[inv]; return String((window.__sheet[p.row] || [])[PERSONAL_FIELD_INDEX[f]] || ''); };
    window.loadPersonalData = async () => {};
    document.getElementById('auth-screen').style.display = 'none'; document.getElementById('app').classList.add('active');
    const ob = document.getElementById('offline-banner'); if (ob) ob.style.display = 'none';
    try { buildApp(); } catch (e) {}
    window.__catBefore = JSON.stringify(state.masterData);
  }, { master: MASTER, pd: PD });
  await pg.waitForTimeout(300);
  return { pg, ctx, errs };
}
const openItem = async (pg, inv) => { await pg.evaluate(i => { document.querySelectorAll('#item-panel-overlay,#rr-own-ask').forEach(e => e.remove()); _openOwnedByInvId(i); }, inv); await pg.waitForTimeout(250); };
const panel = async (pg, inv) => { await openItem(pg, inv); await pg.evaluate(i => { const p = state.personalData[i]; showItemPanel(state.masterData.findIndex(m => m.rowId === p.masterRowId), i, 'edit'); }, inv); await pg.waitForTimeout(150); };
const fieldRow = (pg, label) => pg.evaluateHandle(l => [...document.querySelectorAll('#item-panel-fields-container > div')].find(d => d.firstChild && d.firstChild.textContent === l) || null, label);
const fieldText = async (pg, label) => pg.evaluate(el => el ? el.children[1].textContent.replace('✏️', '').trim() : null, await fieldRow(pg, label));
const edit = async (pg, label, key, v) => {
  await pg.evaluate(el => el.querySelector('button').click(), await fieldRow(pg, label));
  await pg.waitForTimeout(60);
  if (v !== undefined) await pg.fill('#panel-inp-' + key, v);
};
const save = async pg => { await pg.evaluate(() => { [...document.querySelectorAll('#item-panel-overlay button')].find(b => /Save All/.test(b.textContent)).click(); }); await pg.waitForTimeout(350); };
const pageRoad = pg => pg.evaluate(() => { const e = document.querySelector('.rr-detail-road'); return e ? e.textContent.trim() : null; });
const shot = async (pg, n) => { if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, n + '.png') }); };
const change = async (pg, inv, road) => { await panel(pg, inv); await edit(pg, 'Road Name', 'roadName', road); await save(pg); };

async function core(browser, swap) {   // the short walk the planted breaks are checked with
  const { pg, ctx, errs } = await open(browser, { swap });
  const out = {};
  try {
    out.plain = await pg.evaluate(() => { const r = state.masterData[0]; return rrOwnWords(r, state.personalData['101']) === r && rrOwnStar(state.personalData['105'], 'roadName') === ''; });
    await change(pg, '101', 'Erie Lackawanna');
    out.asked = await pg.evaluate(() => { const a = document.getElementById('rr-own-ask'); return a ? [...a.querySelectorAll('.rr-own-card:not(.is-now) .rr-own-num')].map(e => e.textContent) : null; });
    if (out.asked) { await pg.click('.rr-own-no'); await pg.waitForTimeout(350); }
    out.cell = await pg.evaluate(() => [__cell('101', 'roadName'), __cell('101', 'changedFields')]);
    out.page = await pageRoad(pg);
    out.catalog = await pg.evaluate(() => JSON.stringify(state.masterData) === __catBefore);
    await change(pg, '101', 'Wabash');
    out.otherMaker = await pg.evaluate(() => !!document.getElementById('rr-own-ask'));
    await pg.evaluate(() => { const a = document.getElementById('rr-own-ask'); if (a) a.querySelector('.rr-own-no').click(); });
    await panel(pg, '107'); out.piece = await fieldText(pg, 'Road Name');
    await change(pg, '103', 'Nickel Plate Road'); out.tender = await pg.evaluate(() => [__cell('104', 'roadName'), __cell('104', 'changedFields')]);
    await change(pg, '104', 'Only Mine'); out.engine = await pg.evaluate(() => __cell('103', 'roadName'));
    out.search = await pg.evaluate(async () => { document.querySelectorAll('#item-panel-overlay').forEach(e => e.remove()); showPage('browse'); filterOwned(); state.filters.search = 'nickel plate'; renderBrowse(); await new Promise(r => setTimeout(r, 300)); return document.getElementById('browse-tbody').textContent.indexOf('736') >= 0; });
    out.errs = errs.length;
  } catch (e) { out.threw = String(e.message).slice(0, 160); }
  await ctx.close();
  return out;
}
const GOOD = { plain: true, asked: 'No. 8359-1', cell: 'Erie Lackawanna|Road Name', page: 'Erie Lackawanna*', catalog: true, otherMaker: false, piece: null, tender: 'Nickel Plate Road|Road Name', engine: 'Nickel Plate Road', search: true, errs: 0 };
const flat = o => { const r = {}; Object.keys(GOOD).forEach(k => { r[k] = Array.isArray(o[k]) ? o[k].join('|') : (o[k] === undefined ? '(missing) ' + (o.threw || '') : o[k]); }); return r; };
const wrongs = o => { const f = flat(o); return Object.keys(GOOD).filter(k => f[k] !== GOOD[k]); };

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  let browser;
  try { browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {}); }
  catch (e) { console.log('FAILED  —  Chromium would not start: ' + e.message.split('\n')[0]); process.exit(1); }

  // ── A the rule ──────────────────────────────────────────────────────────
  {
    const { pg, ctx } = await open(browser);
    const r = await pg.evaluate(() => {
      const cat = state.masterData[0], pd = Object.assign({}, state.personalData['101']);
      const on = Object.assign({}, pd, { roadName: 'My Road', changedFields: 'Road Name' });
      const o = {};
      o.last = PERSONAL_HEADERS[PERSONAL_HEADERS.length - 1];
      o.same = rrOwnWords(cat, pd) === cat && rrOwnShown(cat, pd) === cat;
      o.words = rrOwnWords(cat, on).roadName; o.shown = rrOwnShown(cat, on).roadName; o.desc = rrOwnShown(cat, on).description === cat.description;
      o.cat = cat.roadName;
      o.twice = rrOwnShown(rrOwnShown(cat, on), on).roadName; o.back = rrOwnWords(rrOwnShown(cat, on), pd) === cat;
      o.idx = _masterIdxOf(rrOwnShown(cat, on));
      o.manual = Object.keys(rrOwnMarks(Object.assign({}, on, { era: 'Manual' }))).length;
      o.blank = Object.keys(rrOwnMarks(Object.assign({}, on, { roadName: ' ' }))).length;
      o.view = rrCopyRowView(cat, on).roadName;
      o.names = Object.keys(RR_OWN_FIELDS).every(k => PERSONAL_HEADERS[PERSONAL_FIELD_INDEX[k]] === RR_OWN_FIELDS[k]);
      const hits = (n, road) => rrOwnRoadHits(n, 'Lionel', road, cat).map(x => x.itemNum);
      o.h1 = hits('8359', 'ERIE  lackawanna railroad'); o.h2 = hits('8359', 'reading and northern'); o.h3 = hits('8359', 'Wabash'); o.h4 = hits('8359', 'Nonsense'); o.h5 = hits('8359-2', 'Erie Lackawanna'); o.h6 = hits('8359', 'Erie');
      o.none = hits('8359', '');
      return o;
    });
    ok('A1  Changed Fields is the LAST column of My Collection', r.last === 'Changed Fields', r.last);
    ok('A2  an untouched copy gets the very same catalog row back', r.same);
    ok('A3  a changed copy: his words, the * only when drawn, the description still the catalog’s', r.words === 'My Road' && r.shown === 'My Road*' && r.desc, r);
    ok('A4  the catalog row itself never changes', r.cat === 'Chessie System');
    ok('A5  asked twice: one *; another copy never gets his words', r.twice === 'My Road*' && r.back === true, r);
    ok('A6  the row wearing his words is still found in the catalog', r.idx === 0, r.idx);
    ok('A7  a hand-typed item and an emptied cell carry no mark', r.manual === 0 && r.blank === 0, r);
    ok('A8  the one “as this copy shows it” view carries his words', r.view === 'My Road', r.view);
    ok('A9  the words in the column are the sheet’s own headings', r.names);
    ok('A10 a missed -1 is found: case, spacing, “railroad”, “and” / “&”', r.h1.join() === '8359-1' && r.h2.join() === '8359-2', r);
    ok('A11 another maker’s same number is never offered; nonsense finds nothing; blank asks nothing', !r.h3.length && !r.h4.length && !r.none.length, r);
    ok('A12 from the -2 he reaches the -1; part of a name still finds it', r.h5.join() === '8359-1' && r.h6.join() === '8359-1', r);
    await ctx.close();
  }

  // ── B Update Info, phone and computer ───────────────────────────────────
  for (const phone of [false, true]) {
    const T = phone ? ' (phone)' : ' (computer)';
    const { pg, ctx, errs } = await open(browser, { phone });
    await panel(pg, '101');
    ok('B1  Road Name and Description are there, showing the catalog’s words' + T, (await fieldText(pg, 'Road Name')) === 'Chessie System' && (await fieldText(pg, 'Description')) === 'GP-7 Diesel', [await fieldText(pg, 'Road Name'), await fieldText(pg, 'Description')]);
    await edit(pg, 'Road Name', 'roadName');
    ok('B2  the box opens with what shows now, and says what a change does' + T, await pg.evaluate(() => document.getElementById('panel-inp-roadName').value === 'Chessie System' && document.querySelector('.rr-own-hint').textContent === RR_OWN_WORDS.hint && document.getElementById('panel-inp-roadName').getBoundingClientRect().width > 240));
    await shot(pg, 'edit' + (phone ? '_phone' : ''));
    await save(pg);
    ok('B3  opened and saved with nothing changed: no mark, no question' + T, await pg.evaluate(() => !document.getElementById('rr-own-ask') && __cell('101', 'changedFields') === '' && !document.getElementById('item-panel-overlay')));
    // a missed -1
    await pg.evaluate(() => { __writes.length = 0; });
    await change(pg, '101', 'erie lackawanna');
    const q = await pg.evaluate(() => { const a = document.getElementById('rr-own-ask'); if (!a) return null; const b = a.querySelector('.rr-own-box').getBoundingClientRect(); return { cards: a.querySelectorAll('.rr-own-card').length, txt: a.textContent, in: b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight, btn: Math.min(...[...a.querySelectorAll('button')].map(x => x.getBoundingClientRect().height)), writes: __writes.length }; });
    ok('B4  a missed -1: “Did you mean one of these?” with both side by side, nothing saved yet' + T, q && q.cards === 2 && /8359-1/.test(q.txt) && /Chessie System/.test(q.txt) && /1984/.test(q.txt) && q.in && q.btn >= 44 && q.writes === 0, q);
    await shot(pg, 'ask' + (phone ? '_phone' : ''));
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
    ok('B5  closing the question saves nothing and keeps the box open with his words' + T, await pg.evaluate(() => !document.getElementById('rr-own-ask') && !!document.getElementById('item-panel-overlay') && __writes.length === 0) && (await fieldText(pg, 'Road Name')) === 'erie lackawanna*', await fieldText(pg, 'Road Name'));
    await save(pg); await pg.click('.rr-own-yes'); await pg.waitForTimeout(700);
    const mv = await pg.evaluate(() => { const p = state.personalData['101']; return { num: p.itemNum, row: p.masterRowId, road: p.roadName, ch: __cell('101', 'changedFields'), price: p.priceItem, notes: p.notes, inv: p.inventoryId }; });
    ok('B6  “Yes, that’s mine”: he is on the -1 — no *, price and notes kept' + T, mv.num === '8359-1' && mv.row === 'R2' && mv.road === 'Erie Lackawanna' && mv.ch === '' && mv.price === '45' && mv.notes === 'my notes' && !/\*/.test(await pageRoad(pg)), mv);
    // nothing close → his wording, with a *
    await change(pg, '102', 'Jeff & Sons <RR> O\'Fallon');
    const kept = await pg.evaluate(() => ({ ask: !!document.getElementById('rr-own-ask'), road: __cell('102', 'roadName'), ch: __cell('102', 'changedFields'), star: !!document.querySelector('.rr-own-star'), row: state.personalData['102'].masterRowId }));
    ok('B7  nothing close: no question, his words on his copy, marked, still tied to the catalog' + T, !kept.ask && kept.road === "Jeff & Sons <RR> O'Fallon" && kept.ch === 'Road Name' && kept.star && kept.row === 'R5' && (await pageRoad(pg)) === "Jeff & Sons <RR> O'Fallon*", [kept, await pageRoad(pg)]);
    await shot(pg, 'item' + (phone ? '_phone' : ''));
    await pg.click('.rr-own-star'); await pg.waitForTimeout(200);
    const say = await pg.evaluate(() => { const b = document.querySelector('#_ac-yes'); return b ? b.closest('div').parentNode.textContent : ''; });
    ok('B8  tapping the * says what the catalog says' + T, /Changed by you/.test(say) && /Catalog says: Southern/.test(say) && /Put the catalog/.test(say), say);
    await shot(pg, 'star' + (phone ? '_phone' : ''));
    await pg.click('#_ac-yes'); await pg.waitForTimeout(500);
    ok('B9  “Put the catalog’s back”: the catalog’s road name, no *, no mark' + T, (await pageRoad(pg)) === 'Southern' && await pg.evaluate(() => __cell('102', 'changedFields') === '' && __cell('102', 'roadName') === 'Southern'), await pageRoad(pg));
    // clearing the field
    await change(pg, '102', 'Mine'); await change(pg, '102', '');
    ok('B10 clearing the field does the same' + T, (await pageRoad(pg)) === 'Southern' && await pg.evaluate(() => __cell('102', 'changedFields') === '' && __cell('102', 'roadName') === 'Southern'));
    // description, no question; both marks
    await panel(pg, '102'); await edit(pg, 'Description', 'description', 'Repainted by my dad *'); await save(pg);
    await change(pg, '102', 'Mine');
    ok('B11 the description too: a typed * is not saved, both marks kept' + T, await pg.evaluate(() => __cell('102', 'description') === 'Repainted by my dad' && __cell('102', 'changedFields') === 'Road Name, Description' && /Repainted by my dad\*/.test(document.getElementById('page-itemdetail') ? document.getElementById('page-itemdetail').textContent : document.body.textContent)), await pg.evaluate(() => [__cell('102', 'description'), __cell('102', 'changedFields')]));
    // a copy whose saved road differs from today's catalog
    await panel(pg, '105');
    ok('B12 an older copy whose saved name differs from today’s catalog has no *' + T, (await fieldText(pg, 'Road Name')) === 'Southern' && !(await pg.evaluate(() => rrOwnStar(state.personalData['105'], 'roadName'))), await fieldText(pg, 'Road Name'));
    // a blank catalog road
    await change(pg, '106', 'My Line'); await pg.click('.rr-own-star'); await pg.waitForTimeout(150);
    ok('B13 the catalog has no road name: his is marked, and the * says so' + T, await pg.evaluate(() => /The catalog has nothing here/.test(document.body.textContent)));
    await pg.click('#_ac-no');
    await panel(pg, '107');
    ok('B14 a box piece has neither field' + T, (await fieldText(pg, 'Road Name')) === null && (await fieldText(pg, 'Description')) === null);
    // the tender follows its engine, there and back
    await change(pg, '103', 'Nickel Plate Road');
    const t1 = await pg.evaluate(() => [__cell('104', 'roadName'), __cell('104', 'changedFields')]);
    await pg.click('.rr-own-star'); await pg.waitForTimeout(150); await pg.click('#_ac-yes'); await pg.waitForTimeout(600);
    const t2 = await pg.evaluate(() => [__cell('104', 'roadName'), __cell('104', 'changedFields')]);
    ok('B15 its tender wears the engine’s changed name, and goes back with it' + T, t1.join('|') === 'Nickel Plate Road|Road Name' && t2.join('|') === 'Lionel Lines|', [t1, t2]);
    // changing the TENDER never renames its engine
    await change(pg, '104', 'My Tender');
    ok('B18 changing only the tender leaves its engine alone' + T, await pg.evaluate(() => __cell('104', 'roadName') === 'My Tender' && __cell('103', 'roadName') === 'Lionel Lines' && __cell('103', 'changedFields') === ''), await pg.evaluate(() => [__cell('103', 'roadName'), __cell('103', 'changedFields')]));
    // an ABA: the third unit is matched to the second, not to the engine
    await pg.evaluate(async cs => { cs.forEach(p => { state.personalData[p.inventoryId] = p; __sheet[p.row] = rrRecordRow(p).map(v => v == null ? '' : String(v).replace(/^'/, '')); }); _rebuildPdIndex(); }, [
      copy('121', '2343P', MASTER.find(m => m.rowId === 'R9'), { groupId: 'G9', matchedTo: '2343C', variation: '1' }), copy('122', '2343C', MASTER.find(m => m.rowId === 'R11'), { groupId: 'G9', matchedTo: '2343P' }), copy('123', '2343T', MASTER.find(m => m.rowId === 'R12'), { groupId: 'G9', matchedTo: '2343C' })]);
    await change(pg, '121', 'Desert Line');
    ok('B19 the whole ABA follows its lead' + T, await pg.evaluate(() => ['121', '122', '123'].every(i => __cell(i, 'roadName') === 'Desert Line' && __cell(i, 'changedFields') === 'Road Name')), await pg.evaluate(() => ['121', '122', '123'].map(i => __cell(i, 'roadName'))));
    const cr = await pg.evaluate(() => { const X = PERSONAL_FIELD_INDEX, p = state.personalData['121'], g = r => String(r[X.roadName]) + '|' + String(r[X.changedFields]);
      return [g(rrPersonalUpdateRow(p, { itemNum: '2343P', variation: '2' })), g(rrPersonalUpdateRow(p, { itemNum: '9700', variation: '' })), g(rrPersonalUpdateRow(p, { condition: '9' })), g(rrPersonalUpdateRow(p, { era: 'Manual', roadName: 'Desert Line' }))]; });
    ok('B20 every other save: another variation keeps words and mark; another number drops both; never a starred catalog name' + T, cr[0] === 'Desert Line|Road Name' && cr[1] === 'Southern|' && cr[2] === 'Desert Line|Road Name' && cr[3] === 'Desert Line|', cr);
    // his own entry is still the current one
    await panel(pg, '102');
    await pg.evaluate(() => { [...document.querySelectorAll('#item-panel-fields-container button')].find(b => /Change catalog entry/.test(b.textContent)).click(); }); await pg.waitForTimeout(100);
    ok('B21 in Change catalog entry his entry still reads “current”, and tapping it keeps his words' + T, await pg.evaluate(() => { const c = document.querySelector('[data-rr-entry="R5"]'); const cur = /current/i.test(c.textContent); c.click(); return cur; }) && (await fieldText(pg, 'Road Name')) === 'Mine*', await fieldText(pg, 'Road Name'));
    // keep as my own item
    await panel(pg, '102');
    await pg.evaluate(el => el.querySelector('button').click(), await fieldRow(pg, await pg.evaluate(() => [...document.querySelectorAll('#item-panel-fields-container > div')].find(d => /Change catalog entry/.test(d.textContent)).firstChild.textContent)));
    await pg.waitForTimeout(100); await pg.click('[data-rr-keepown]'); await save(pg);
    ok('B16 “keep it as my own item”: his words stay, no * (it is all his now)' + T, await pg.evaluate(() => __cell('102', 'era') === 'Manual' && __cell('102', 'roadName') === 'Mine' && __cell('102', 'changedFields') === ''), await pg.evaluate(() => [__cell('102', 'era'), __cell('102', 'roadName'), __cell('102', 'changedFields')]));
    ok('B17 the catalog was never touched, and the page made no error' + T, await pg.evaluate(() => JSON.stringify(state.masterData) === __catBefore) && !errs.length, errs);
    await ctx.close();
  }

  // ── C every screen of an owned item ─────────────────────────────────────
  for (const phone of [false, true]) {
    const T = phone ? ' (phone)' : ' (computer)';
    const { pg, ctx, errs } = await open(browser, { phone });
    const got = await pg.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
      ['101', '102'].forEach(k => Object.assign(state.personalData[k], { roadName: 'Zephyr <Line>', changedFields: 'Road Name' }));
      const has = el => !!el && el.textContent.indexOf('Zephyr <Line>*') >= 0;
      buildDashboard(); await wait(200); out.dashboard = has(document.getElementById('page-dashboard'));
      showPage('browse'); filterOwned(); await wait(400); const L = () => document.getElementById('page-browse');
      out.list = has(L()); out.others = (L().textContent.match(/Zephyr/g) || []).length;
      state.filters.search = 'zephyr'; renderBrowse(); await wait(300);
      out.search = has(L()) && !/Lionel Lines/.test(document.getElementById('browse-tbody').textContent); window.__cards = L().textContent.slice(0, 900);
      out.oneCopy = (L().textContent.match(/Zephyr/g) || []).length;
      state.filters.search = 'chessie'; renderBrowse(); await wait(300); out.oldWords = !has(L());
      state.filters.search = ''; renderBrowse();
      showPage('forsale'); buildForSalePage(); await wait(200); out.forsale = has(document.getElementById('page-forsale'));
      state._forsaleSearch = 'zephyr'; buildForSalePage(); out.forsaleSearch = has(document.getElementById('page-forsale')); state._forsaleSearch = '';
      showPage('upgrade'); await wait(300); out.upgrade = has(document.getElementById('page-upgrade'));
      out.report = {};
      for (const t of ['insurance', 'collection']) { showPage('reports'); const s = document.getElementById('report-type'); s.value = t; buildReport(); await wait(100); out.report[t] = has(document.getElementById('report-tbody')) && /Changed by the owner/.test((document.getElementById('rep-own-note') || {}).textContent || ''); }
      out.doc = /Zephyr &lt;Line&gt;\*/.test(_reportToHTML('insurance')) && /Changed by the owner/.test(_reportToHTML('insurance'));
      out.print = /Zephyr &lt;Line&gt;\*/.test(_repPrintHtml()) && /Changed by the owner/.test(_repPrintHtml());
      out.builder = [_rbCellVal('roadName', state.personalData['101'], rrCopyRow(state.personalData['101']), {}), _rbCellVal('description', state.personalData['101'], rrCopyRow(state.personalData['101']), {})].join('|');
      const card = _rrCardData({ itemNum: '9700', master: state.masterData[4], pd: state.personalData['102'] }, 'collection'); out.card = card.name + '|' + card.chips.join();
      out.scan = rrShelveItemName(state.personalData['102']); out.count = JSON.stringify(rrTopRoads(state, 9));
      out.dup = JSON.stringify(rrDuplicateData(state.personalData['102'], false)._dupOwn);
      out.dupSave = [rrDupOwnFields({ _dupOwn: { _key: rrMasterKeyOf(state.masterData[4]), roadName: 'Z', changedFields: 'Road Name' } }, state.masterData[4]).roadName, Object.keys(rrDupOwnFields({ _dupOwn: { _key: rrMasterKeyOf(state.masterData[4]), roadName: 'Z' } }, state.masterData[0])).length].join();
      const lead = personalBlankRow(); lead[PERSONAL_FIELD_INDEX.changedFields] = 'Road Name'; out.lead = rrOwnLeadMark(lead) + '|' + rrOwnLeadMark(personalBlankRow());
      return out;
    });
    const fx = await pg.evaluate(async () => { const o = {}, a = state.personalData['101'], b = state.personalData['102'];
      o.log = rrMoveLogRow(b, null, null, 'scan', new Date(), '').join('|'); o.sort = _rbCellVal('roadName', b, rrCopyRow(b), {}, true);
      state.personalData['105'].hasBox = 'Yes'; b.hasBox = 'No'; showPage('browse'); filterOwned(); state.filters.search = 'zephyr'; state.filters.boxed = true; renderBrowse(); await new Promise(r => setTimeout(r, 300));
      o.boxed = document.getElementById('page-browse').textContent.indexOf('Zephyr') >= 0; state.filters.boxed = false; state.filters.search = ''; renderBrowse();
      state.soldData = { s1: { key: 's1', itemNum: '9700', variation: '', row: 3, salePrice: '5', dateSold: '2026-08-01', roadName: 'A <b>B</b>', description: 'x' } }; showPage('sold'); buildSoldPage(); o.sold = document.getElementById('page-sold').textContent.indexOf('A <b>B</b>') >= 0;
      return o; });
    ok('C13 the saved Movement Log and a report’s sorting carry no *; Boxed + his words asks ONE copy both; Sold shows his words as typed' + T, !/\*/.test(fx.log) && /Zephyr/.test(fx.log) && fx.sort === 'Zephyr <Line>' && !fx.boxed && fx.sold, fx);
    ok('C1  dashboard' + T, got.dashboard, got);
    ok('C2  My Collection list / cards, only on the two changed copies' + T, got.list && got.others === (phone ? 2 : got.others), got);
    ok('C3  search finds his words, and only the copies that carry them' + T, got.search && got.oldWords, [got.search, got.oldWords, got.oneCopy]);
    ok('C4  For Sale: the row and its search' + T, got.forsale && got.forsaleSearch, got);
    ok('C5  Upgrade list' + T, got.upgrade, got);
    ok('C6  the reports, their printed page and document, with “* Changed by the owner.”' + T, got.report.insurance && got.report.collection && got.doc && got.print, got);
    ok('C7  Build a Report' + T, got.builder === 'Zephyr <Line>*|Zephyr <Line>*', got.builder);
    ok('C8  a shared card says who changed it' + T, /^Zephyr <Line>\*/.test(got.card) && /Changed by the owner/.test(got.card), got.card);
    ok('C9  a scanned label’s name; the road counts carry no *' + T, /Zephyr <Line>\*/.test(got.scan) && /"Zephyr <Line>",2/.test(got.count), [got.scan, got.count]);
    ok('C10 Duplicate brings the words and the mark, never onto another entry; a tender is born with the mark' + T, /Zephyr/.test(got.dup) && /Road Name/.test(got.dup) && got.dupSave === 'Z,0' && got.lead === 'Road Name|undefined', [got.dup, got.dupSave, got.lead]);
    await pg.evaluate(() => { showPage('browse'); filterOwned(); }); await pg.waitForTimeout(400); await shot(pg, 'list' + (phone ? '_phone' : ''));
    const cat = await pg.evaluate(async () => { const out = []; state.personalData['108'] = Object.assign({}, state.personalData['101'], { inventoryId: '108', row: 40, masterRowId: 'R4', era: 'mth_o', manufacturer: 'MTH' }); _rebuildPdIndex(); for (const q of ['8359', 'zephyr']) { resetFilters(); state.filters.owned = false; state.filters.search = q; renderBrowse(); await new Promise(r => setTimeout(r, 500)); out.push([document.getElementById('browse-tbody'), document.getElementById('browse-cards')].map(e => e ? e.textContent : '').join(' ')); } return out; });
    ok('C11 the Master Catalog keeps the catalog’s words' + T, /Wabash/.test(cat[0]) && !/Zephyr/.test(cat.join(' ')), cat.map(x => x.replace(/\s+/g, ' ').slice(0, 300)));
    ok('C12 no page error' + T, !errs.length, errs);
    await ctx.close();
  }

  // ── S the source ────────────────────────────────────────────────────────
  // A road name read off the catalog for an OWNED copy goes through the rule.
  const scan = text => {
    const bad = [], L = text.split('\n');
    L.forEach((l, i) => {
      const m = /(?:var|let|const)\s+(\w+)\s*=\s*(.*findMaster\([^;]*(?:,\s*(?:pd|fs|lead|c|p|_lpd)\s*\)).*)/.exec(l);
      if (!m || /rrOwn(Words|Shown)\(/.test(l)) return;
      const near = L.slice(i + 1, i + 9).join('\n');
      if (new RegExp('\\b' + m[1] + '\\.(roadName|description)').test(near) && !/rrOwn(Words|Shown|Star)\(/.test(near)) bad.push((i + 1) + ': ' + l.trim().slice(0, 120));
    });
    return bad;
  };
  const OWNED = ['app-collection.js', 'app-pages.js', 'dashboard.js', 'reports.js', 'report-export.js', 'maintenance.js', 'tools.js', 'scan-shelve.js', 'command-ids.js', 'share.js', 'sell.js', 'stock-photos.js'];
  const found = [].concat(...OWNED.map(f => scan(src(f)).map(x => f + ':' + x)));
  ok('S1  no owned-item screen reads the catalog’s road name past the rule', !found.length, found.join(' || '));
  ok('S1p …and the scan sees one that does', scan("  var m = findMaster(pd.itemNum, pd.variation, pd);\n  return m.roadName;").length === 1 && scan("  var m = rrOwnShown(findMaster(pd.itemNum, pd.variation, pd), pd);\n  return m.roadName;").length === 0);
  const saves = text => text.split('\n').filter(l => /rrOwnShown|rrOwnStar/.test(l) && /(sheetsUpdate|sheetsAppend|buildPersonalRow|rrPersonalUpdateRow|_buildSoldRow|rrPersonalSafeWrite)\(/.test(l));
  const sv = [].concat(...fs.readdirSync(APP).filter(f => /\.js$/.test(f)).map(f => saves(src(f))));
  ok('S2  the drawn words (with the *) are never on a line that saves', !sv.length && saves('buildPersonalRow({ roadName: rrOwnShown(m, pd).roadName })').length === 1, sv);

  // ── P each rule broken on purpose ───────────────────────────────────────
  const base = await core(browser);
  ok('P0  the short walk is right with nothing broken', !wrongs(base).length, [wrongs(base), base]);
  const D = src('app-data.js'), AC = src('app-collection.js'), B = src('browse.js');
  const plant = (t, a, b) => { if (t.split(a).length !== 2) throw new Error('plant anchor not found once: ' + a.slice(0, 80)); return t.replace(a, () => b); };
  const P = [
    ['P1 the mark is ignored', 'page', { 'app-data.js': plant(D, 'if (said.indexOf(RR_OWN_FIELDS[k].toLowerCase()) >= 0', 'if (false') }],
    ['P2 every filled road name counts as changed', 'plain', { 'app-data.js': plant(D, 'if (said.indexOf(RR_OWN_FIELDS[k].toLowerCase()) >= 0', 'if (true').replace("if (!raw || String(pd.era", 'if (String(pd.era') }],
    ['P3 the question is never asked', 'asked', { 'app-collection.js': plant(AC, 'if (_hits.length) {', 'if (false) {') }],
    ['P4 another maker is offered', 'otherMaker', { 'app-data.js': plant(D, 'if (maker && !rrMakerSame(maker, rrMakerOf({ row: r }))) return false;', '') }],
    ['P5 the * is saved into the words', 'cell', { 'app-collection.js': plant(AC, '} else { pd[key] = v; marks[key] = 1; }', "} else { pd[key] = v + '*'; marks[key] = 1; }") }],
    ['P6 his words are written onto the catalog row', 'catalog', { 'app-data.js': plant(D, 'var out = Object.assign({}, row, { _ownOf: base });', 'var out = Object.assign(row, {});') }],
    ['P7 a box piece gets the field', 'piece', { 'app-collection.js': plant(AC, '&& !pd._newEntry && !_isPieceNow() && !!_ownCatRow();', '&& !pd._newEntry;') }],
    ['P8 the tender is left behind', 'tender', { 'app-collection.js': plant(AC, 'if (!gid || !num || _rrOwnIsUnit(lead)) return 0;', 'return 0;') }],
    ['P10 changing the tender renames the engine', 'engine', { 'app-collection.js': plant(plant(AC, 'if (!gid || !num || _rrOwnIsUnit(lead)) return 0;', 'if (!gid || !num) return 0;'), "&& !piece.test(String(o.itemNum || '').trim()) && _rrOwnIsUnit(o);", '') }],
    ['P9 search reads the catalog’s words only', 'search', { 'browse.js': plant(B, "if (!state.filters.owned || !isOwned || !pd) return [item];", 'return [item];') }],
  ];
  for (const [n, k, swap] of P) { const w = wrongs(await core(browser, swap)); ok(n + ' → red', w.indexOf(k) >= 0, w); }

  await browser.close();
  console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed  (ownwords_tests)');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ownwords_tests: ' + (e && e.stack || e)); process.exit(1); });
