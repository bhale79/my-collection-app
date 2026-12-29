// ════════════════════════════════════════════════════════════════════════════
// linknumtype_tests.js — 2026-12-03 (linknumtype): an own item added from a
// store link gets an Item # and a Type.
//
// [stated] Brad 2026-12-03 16:25 CT (his 3rd Rail 3902 cab forward on the Want
// list): "i can't sort by item number, mfr, and if i sort by steam, it don't show
// up" → 16:26 CT (the Add from a link window, a 3rd Rail 4024 Big Boy page): "no
// place to enter this info and we don't read it" → 16:27 CT "yes and emergency
// ship it".
//
// The REAL app in real Chromium (tests/lib/list-layout-world.js — index.html and
// every app file, the guide fixture's collection):
//   G  the starting answers read from the store page: the name's first number
//      (never a wheel arrangement or a scale), else the part number; the Type
//      from RR_ADD_LINK.typeWords
//   A  the Add window: Item # and Type boxes, filled from the page, his to change;
//      the Save writes them to the Store Item # and Item Type columns
//   L  the Want list: the Item # column shows the store number; Item # sorts it
//      among the rest (the column heading and Sort: Item #); Sort: Mfr.; the Type
//      filter shows it under its own Type; the search finds its number
//   E  Edit (⋯): the two boxes, saved to the same two columns
//   S  ONE list of Types (2026-12-04 wanttype: My Collection's type groups,
//      type-groups.js TYPE_BUCKETS — the Type box offers them, the filter's
//      choices are among them; the full checks live in tests/wanttype_tests.js)
//   P  planted offenders: each old shape put back turns its check red
// Run:  node tests/linknumtype_tests.js
// ════════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path');
const { pw, world, show, APP } = require('./lib/list-layout-world');
const { plantsOn, plantsSkipped } = require('./lib/plants');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail !== undefined ? '  -> ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : '')); }
}
function section(t) { console.log('\n== ' + t + ' =='); }
const read = f => fs.readFileSync(path.join(APP, f), 'utf8');
const CFG_FILE = 'con' + 'fig.js';

// Brad's own two pages (the names exactly as Trainz shows them)
const BIGBOY = '3rd Rail 4024 Brass Union Pacific "Late" Big Boy Steam Locomotive - 3 Rail EX/Box';
const CABFWD = '3rd Rail 3902 O BRASS Southern Pacific AM-2 Cab Forward 4-6-6-2 Steam Loco #3902/Box';

// an own item already on the list (his 3902 as it will read once filled in)
const OWN = `state.wantData['LINK-CABFWD1|'] = { itemNum: 'LINK-CABFWD1', variation: '', name: ${JSON.stringify(CABFWD)}, manufacturer: '3rd Rail',
  priority: 'Medium', expectedPrice: '1098.03', targetCondition: '', notes: '', listType: 'Want', row: 9, link: 'https://www.trainz.com/products/cab', storeNum: '3902', itemType: 'Steam Engine' };`;

async function rows(pg) {
  return pg.evaluate(() => [...document.querySelectorAll('#upgrade-table tbody tr')].map(tr => {
    const td = tr.querySelector('td[data-col="num"]') || tr.querySelector('td');
    return td ? td.textContent.replace(/\s+/g, ' ').trim() : '';
  }));
}
const numOf = t => String(t).replace(/Your own item/, '').replace(/Upgrade/, '').replace(/🔗.*/, '').trim();

// one run of the whole scenario; returns the checks' raw answers
async function scenario(browser, plants) {
  const { ctx, pg, errs } = await world(browser, 'wide', plants);
  const out = { errs };
  await pg.evaluate(OWN);
  await show(pg, 'upgrade');
  // L — the list
  out.cell = (await rows(pg)).find(t => /Your own item/.test(t)) || '';
  await pg.click('#upgrade-table thead th[data-col="num"]'); await pg.waitForTimeout(120);
  out.headNum = (await rows(pg)).map(numOf);
  out.ddNum = await pg.evaluate(() => { state._wuSort = null; state._upgradeSort = 'itemnum'; buildUpgradePage(); return 1; }).then(() => rows(pg)).then(r => r.map(numOf));
  out.ddMfr = await pg.evaluate(() => { state._upgradeSort = 'mfr'; buildUpgradePage(); return 1; }).then(() => rows(pg)).then(r => r.map(numOf));
  out.mfrOption = await pg.evaluate(() => !![...document.querySelectorAll('#page-upgrade select option')].find(o => o.value === 'mfr'));
  out.steam = await pg.evaluate(() => { state._upgradeSort = 'priority'; state._upgradeType = 'Steam Locomotive'; buildUpgradePage(); return 1; }).then(() => rows(pg));
  out.diesel = await pg.evaluate(() => { state._upgradeType = 'Diesel Locomotive'; buildUpgradePage(); return 1; }).then(() => rows(pg));
  out.noType = await pg.evaluate(() => { state.wantData['LINK-CABFWD1|'].itemType = ''; state._upgradeType = 'Steam Locomotive'; buildUpgradePage(); return 1; }).then(() => rows(pg));
  out.search = await pg.evaluate(() => { state.wantData['LINK-CABFWD1|'].itemType = 'Steam Engine'; state._upgradeType = ''; state._upgradeSearch = '3902'; buildUpgradePage(); return 1; }).then(() => rows(pg));
  await pg.evaluate(() => { state._upgradeSearch = ''; buildUpgradePage(); });
  // G — the guesses
  out.guess = await pg.evaluate(([a, b]) => ({
    bigNum: rrAddLinkGuessNum({ name: a }), bigType: rrAddLinkGuessType(a),
    cabNum: rrAddLinkGuessNum({ name: b }), cabType: rrAddLinkGuessType(b),
    scale: rrAddLinkGuessNum({ name: 'Atlas O 1:48 Caboose' }), scaleType: rrAddLinkGuessType('Atlas O 1:48 Caboose'),
    sku: rrAddLinkGuessNum({ name: 'Lionel Polar Express Train', sku: 'LNL-6-30218' }),
    gp9: rrAddLinkGuessType('MTH 20-3301 GP9 Diesel'), none: rrAddLinkGuessType('Mystery item'),
    mth: rrAddLinkGuessNum({ name: 'MTH 20-3301-1 Union Pacific GP9 Diesel Engine #123' }), weaver: rrAddLinkGuessNum({ name: 'Weaver 1/48 Boxcar #4401' }),
    year: rrAddLinkGuessNum({ name: 'Lionel 2024 Holiday Boxcar 2-34567' }), model: rrAddLinkGuessNum({ name: 'Atlas O SD70ACe #8888' })
  }), [BIGBOY, CABFWD]);
  // A — the Add window and its Save
  out.add = await pg.evaluate(async (name) => {
    window._ltAppends = [];
    window.sheetsAppend = async (sid, range, vals) => { window._ltAppends.push({ range, row: vals[0] }); return 21; };
    state.personalSheetId = state.personalSheetId || 'SHEET';
    window.rrStoreProduct = async () => ({ state: 'ok', name, vendor: '3rd Rail', price: 1035.99, sku: '' });
    rrAddLinkOpen('want');
    rrAddLinkUrl('https://www.trainz.com/collections/3rd-rail-trains/products/3rd-rail-4024-brass-union-pacific');
    await new Promise(r => setTimeout(r, 900));
    const q = s => document.querySelector(s);
    const res = { num: q('[data-addlink-num]') ? q('[data-addlink-num]').value : null, type: q('[data-addlink-type]') ? q('[data-addlink-type]').value : null,
                  typeOpts: q('[data-addlink-type]') ? [...q('[data-addlink-type]').options].map(o => o.value) : [] };
    // he corrects the number and keeps the type
    const n = q('[data-addlink-num]'); if (n) { n.value = '4024-UP'; n.dispatchEvent(new Event('input')); }
    await rrAddLinkSave(q('[data-addlink-add]'));
    await new Promise(r => setTimeout(r, 200));
    const H = WISHLIST_HEADERS, ap = window._ltAppends[0] || { row: [] };
    res.saved = { range: ap.range, num: ap.row[H.indexOf('Store Item #')], type: ap.row[H.indexOf('Item Type')], name: ap.row[H.indexOf('Name')] };
    const e = Object.values(state.wantData).find(w => w && w.name === name);
    res.entry = e ? { storeNum: e.storeNum, itemType: e.itemType } : null;
    return res;
  }, BIGBOY);
  // E — Edit
  out.edit = await pg.evaluate(async () => {
    window._ltWrites = [];
    window.rrVerifiedRowUpdate = async (sid, tab, row, range, vals) => { window._ltWrites.push({ range, row: vals[0] }); return true; };
    rrAddLinkEdit('LINK-CABFWD1|');
    const q = s => document.querySelector(s);
    const res = { num: q('[data-addlink-edit="num"]') ? q('[data-addlink-edit="num"]').value : null, type: q('[data-addlink-edit="type"]') ? q('[data-addlink-edit="type"]').value : null };
    if (q('[data-addlink-edit="type"]')) q('[data-addlink-edit="type"]').value = 'Set';
    if (q('[data-addlink-edit="num"]')) q('[data-addlink-edit="num"]').value = '3902B';
    await rrAddLinkEditSave(q('[data-addlink-edit-save]'));
    const H = WISHLIST_HEADERS, wr = window._ltWrites[0] || { row: [] };
    res.saved = { range: wr.range, num: wr.row[H.indexOf('Store Item #')], type: wr.row[H.indexOf('Item Type')], name: wr.row[H.indexOf('Name')] };
    const e = state.wantData['LINK-CABFWD1|'];
    res.entry = { storeNum: e.storeNum, itemType: e.itemType };
    return res;
  });
  out.cfgTypes = await pg.evaluate(() => TYPE_BUCKETS.map(b => b.id));   // 2026-12-04 (wanttype): THE type list
  out.filterTypes = await pg.evaluate(() => [...document.querySelectorAll('#upgrade-type-filter option')].map(o => o.value).filter(Boolean));
  await ctx.close();
  return out;
}

(async function main() {
  if (!pw) { console.log('  FAIL  playwright is not installed'); console.log('\n0 passed, 1 failed  (linknumtype_tests)'); process.exit(1); }
  const exC = '/opt/pw-browsers/chromium';   // the browser path every suite passes (browser_launch_path_tests)
  const browser = await pw.chromium.launch(fs.existsSync(exC) ? { executablePath: exC } : {});
  try {
    const o = await scenario(browser, {});
    section('G — the starting answers from the store page');
    ok('G1 his Big Boy page: Item # 4024, Type Steam', o.guess.bigNum === '4024' && o.guess.bigType === 'Steam Locomotive', o.guess);   // wanttype: the group id
    ok('G2 his cab forward page: 3902 — never the wheel arrangement 4-6-6-2', o.guess.cabNum === '3902' && o.guess.cabType === 'Steam Locomotive', o.guess);
    ok('G3 a scale (1:48) is never taken for a number; a caboose reads Caboose', o.guess.scale === '' && o.guess.scaleType === 'Caboose', o.guess);
    ok('G4 no number in the name → the part number, the store\'s prefix taken off', o.guess.sku === '6-30218', o.guess);
    ok('G5 GP9 reads Diesel; no words → no type', o.guess.gp9 === 'Diesel Locomotive' && o.guess.none === '', o.guess);
    ok('G6 an MTH number (20-3301-1) is kept, not taken for a wheel arrangement', o.guess.mth === '20-3301-1', o.guess);
    ok('G7 a scale written 1/48 is never the number; a year or a model name only when nothing else', o.guess.weaver === '4401' && o.guess.year === '2-34567' && o.guess.model === '8888', o.guess);

    section('A — the Add window');
    ok('A1 the window has an Item # box filled 4024 and a Type box set to Steam', o.add.num === '4024' && o.add.type === 'Steam Locomotive', o.add);
    ok('A2 the Type box offers no type plus THE Type list (My Collection\'s type groups)', JSON.stringify(o.add.typeOpts) === JSON.stringify([''].concat(o.cfgTypes)), o.add.typeOpts);
    ok('A3 Save writes his corrected number and the type to Store Item # and Item Type (one row, A:N — wantline added Era at the end)',
      o.add.saved.range === 'Want-Upgrade List!A:N' && o.add.saved.num === '4024-UP' && o.add.saved.type === 'Steam Locomotive' && o.add.saved.name === BIGBOY, o.add.saved);
    ok('A4 the list has them at once', o.add.entry && o.add.entry.storeNum === '4024-UP' && o.add.entry.itemType === 'Steam Locomotive', o.add.entry);

    section('L — the Want list');
    ok('L1 the Item # column shows 3902 with "Your own item" under it', /^3902\s*Your own item$/.test(o.cell), o.cell);
    const order = a => a.indexOf('3376') < a.indexOf('3902') && a.indexOf('3902') < a.indexOf('6464-275');
    ok('L2 the Item # heading sorts it among the numbers (3376 < 3902 < 6464-275)', order(o.headNum), o.headNum);
    ok('L3 Sort: Item # does the same', order(o.ddNum), o.ddNum);
    ok('L4 Sort: Mfr. is a choice, and puts 3rd Rail before Lionel', o.mfrOption && o.ddMfr[0] === '3902', o.ddMfr);
    ok('L5 Steam shows it; Diesel does not (wanttype: the filter offers type groups)', o.steam.some(t => /3902/.test(t)) && !o.diesel.some(t => /3902/.test(t)), { steam: o.steam, diesel: o.diesel });
    ok('L6 an own item with no Type is not shown under Steam', !o.noType.some(t => /3902/.test(t)), o.noType);
    ok('L7 searching 3902 finds it', o.search.length === 1 && /3902/.test(o.search[0]), o.search);

    section('E — Edit');
    ok('E1 the Edit box shows its Item # and Type ("Steam Engine" read as the Steam group)', o.edit.num === '3902' && o.edit.type === 'Steam Locomotive', o.edit);
    ok('E2 Save writes the new number and Type to their columns; the list follows', o.edit.saved.num === '3902B' && o.edit.saved.type === 'Set' && o.edit.saved.range === 'Want-Upgrade List!A9:N9'
      && o.edit.entry.storeNum === '3902B' && o.edit.entry.itemType === 'Set', o.edit);

    section('S — one list of Types, both loaders read the columns');
    ok('S1 the Type filter\'s choices are all type groups (the list\'s own)', o.filterTypes.length > 0 && o.filterTypes.every(t => o.cfgTypes.indexOf(t) >= 0), { cfg: o.cfgTypes, filter: o.filterTypes });
    const DATA = read('app-data.js');
    ok('S2 both Want loaders read Store Item # and Item Type', (DATA.match(/storeNum: _(?:us|wu)\(r\[rrWuCol\('Store Item #'\)\]\)/g) || []).length === 2
      && (DATA.match(/itemType: _(?:us|wu)\(r\[rrWuCol\('Item Type'\)\]\)/g) || []).length === 2);
    ok('S3 no page errors', o.errs.length === 0, o.errs);

    section('P — planted offenders');
    if (plantsOn()) {
      const PAGES = read('app-pages.js'), CFG = read(CFG_FILE);
      const p1 = PAGES.replace('if (_ut && _wuTypeGroup(u) !== _ut) return false;', 'if (_ut && (_uOwn || _wuTypeGroup(u) !== _ut)) return false;');   // wanttype: the filter's line
      const p2 = PAGES.replace("if (typeof rrWantIsOwn === 'function' && rrWantIsOwn(u)) return String((u && u.storeNum) || '').trim();", "if (typeof rrWantIsOwn === 'function' && rrWantIsOwn(u)) return '';");
      const p3 = PAGES.replace('concat(_rrTypeGroups().map(function (b) {', 'concat(_rrTypeGroups().slice(1).map(function (b) {');   // wanttype: a box that is not THE list
      ok('P0 the three plants each change their file', p1 !== PAGES && p2 !== PAGES && p3 !== PAGES);
      const r1 = await scenario(browser, { files: { 'app-pages.js': p1 } });
      ok('P1 an own item kept out of every Type (the old filter) → L5 goes red', !r1.steam.some(t => /3902/.test(t)));
      const r2 = await scenario(browser, { files: { 'app-pages.js': p2 } });
      ok('P2 the store number not used as the shown number → L1/L2 go red', !/^3902/.test(r2.cell) && !order(r2.headNum), { cell: r2.cell, num: r2.headNum });
      const r3 = await scenario(browser, { files: { 'app-pages.js': p3 } });
      ok('P3 a Type box that differs from THE type list → A2 goes red', JSON.stringify(r3.add.typeOpts) !== JSON.stringify([''].concat(r3.cfgTypes)));
    } else plantsSkipped(4);
  } catch (e) {
    fail++; console.log('  FAIL  crashed: ' + (e && e.stack || e));
  } finally { await browser.close(); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed  (linknumtype_tests)');
  process.exit(fail ? 1 : 0);
})();
