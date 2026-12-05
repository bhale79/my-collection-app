// ════════════════════════════════════════════════════════════════════════════
// wanttype_tests.js — 2026-12-04 (wanttype): the Want list's Type.
//
// [stated] Brad 2026-12-04 09:21 CT (hand-test T-2026-12-04-02, his 3rd Rail 844
// page in Add from a link: the Type box read "Tender") → 09:42 CT "btw, we dont
// show type here on the columns" → 09:50 CT "lets fix those now" → 10:05 CT "yes"
// → 10:22 CT "yes, please check the other filters too" (to ONE list of types:
// the Want list's old ten Type words never matched the catalog's, so its Type
// filter missed nearly every catalog item).
//
// The REAL app in real Chromium (tests/lib/list-layout-world.js — index.html and
// every app file, the guide fixture's collection):
//   G  the starting Type from a store page's name: a steam wheel arrangement
//      (4-8-4) or an engine sold WITH its tender → Steam; a tender BY ITSELF →
//      Tender; an MTH number (20-3301-1) is no wheel arrangement; every rule
//      names one of My Collection's type groups; no pattern uses a look-behind
//      (older iPhones cannot read one)
//   A  the Add window: its Type box offers My Collection's type groups; his 844
//      page starts at Steam
//   E  Edit on an item saved by v0.9.2205 ("Steam Engine"): the box shows Steam,
//      and Save writes the group ("Steam Locomotive")
//   L  the Want list: a Type column between Mfr. and Target; an own item shows
//      the group he picked, a catalog item its catalog row's group (as My
//      Collection shows it); the Type heading sorts by it (no Type last); the
//      Type filter offers exactly the groups on the list, and each choice shows
//      only rows whose Type column reads it — catalog items included; an older
//      choice ("Steam Engine") still works
//   S  Search also reads the maker, the Type's words and the variation
//      description (Brad 11:04 CT "yes")
//   W  at a 1280 laptop the table stays and Road Name keeps its room
//   P  planted offenders: each old shape put back turns its check red
// Run:  node tests/wanttype_tests.js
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

// Brad's pages, the names exactly as Trainz shows them
const FEF3   = '3rd Rail 844 O BRASS Union Pacific FEF-3 4-8-4 w/Tender #844 - 3-Rail EX/Box';
const CABFWD = '3rd Rail 3902 O BRASS Southern Pacific AM-2 Cab Forward 4-6-6-2 Steam Loco #3902/Box';
const BIGBOY = '3rd Rail 4024 Brass Union Pacific "Late" Big Boy Steam Locomotive - 3 Rail EX/Box';

// two own items on the list (his 3902 and his 844)
const OWN = `state.wantData['LINK-CABFWD1|'] = { itemNum: 'LINK-CABFWD1', variation: '', name: ${JSON.stringify(CABFWD)}, manufacturer: '3rd Rail',
  priority: 'Medium', expectedPrice: '1098.03', targetCondition: '', notes: '', listType: 'Want', row: 9, link: 'https://www.trainz.com/products/cab', storeNum: '3902', itemType: 'Steam Engine' };
  state.wantData['LINK-FEF3|'] = { itemNum: 'LINK-FEF3', variation: '', name: ${JSON.stringify(FEF3)}, manufacturer: '3rd Rail',
  priority: 'Medium', expectedPrice: '1400', targetCondition: '', notes: '', listType: 'Want', row: 10, link: 'https://www.trainz.com/products/fef3', storeNum: '844', itemType: '' };`;

// every row of the table: its number cell and its Type cell
async function grid(pg) {
  return pg.evaluate(() => [...document.querySelectorAll('#upgrade-table tbody tr')].map(tr => {
    const c = k => { const td = tr.querySelector('td[data-col="' + k + '"]'); return td ? td.textContent.replace(/\s+/g, ' ').trim() : null; };
    return { num: (c('num') || '').replace(/Your own item/, '').replace(/Upgrade/i, '').replace(/🔗.*/, '').trim(), type: c('type') };
  }));
}

async function scenario(browser, plants) {
  const { ctx, pg, errs } = await world(browser, 'wide', plants);
  const out = { errs };
  await pg.evaluate(OWN);
  await show(pg, 'upgrade');
  // G — the guesses
  out.guess = await pg.evaluate(([fef, cab, big]) => ({
    fef: rrAddLinkGuessType(fef), cab: rrAddLinkGuessType(cab), big: rrAddLinkGuessType(big),
    tenderFor: rrAddLinkGuessType('Lionel 2046W Tender for 2046 Hudson'),
    tenderOnly: rrAddLinkGuessType('MTH Premier Coal Tender Only - Pennsylvania'),
    coal: rrAddLinkGuessType('Lionel Coal Tender'),
    amp: rrAddLinkGuessType('Williams Hudson & Tender'),
    withT: rrAddLinkGuessType('K-Line Pacific Locomotive with Tender'),
    yellowstone: rrAddLinkGuessType('Weaver 2-8-8-4 Yellowstone DM&IR'),
    mth: rrAddLinkGuessType('MTH 20-3301-1 Union Pacific GP9 Diesel Engine #123'),
    lionelNum: rrAddLinkGuessType('Lionel 6-12345 Mystery Item'),
    caboose: rrAddLinkGuessType('Atlas O 1:48 Caboose'),
    fefNum: rrAddLinkGuessNum({ name: fef }),
    // review 2026-12-04
    hudsonFor: rrAddLinkGuessType('MTH RailKing 4-6-4 Hudson with Tender for 3-Rail'),
    berkFor: rrAddLinkGuessType('Lionel 2-8-4 Berkshire Steam Locomotive & Tender for O Gauge'),
    tenderFor44: rrAddLinkGuessType('Lionel Tender for 4-6-4 Hudson'),
    texas: rrAddLinkGuessType('Lionel Legacy 2-10-4 Texas'), uP9000: rrAddLinkGuessType('Athearn 4-12-2 Union Pacific'),
    rail3: rrAddLinkGuessType('Atlas O 3-Rail 40ft Boxcar'), mth4: rrAddLinkGuessType('MTH 30-1234-1 Hopper'),
    // review round 2
    hud773: rrAddLinkGuessType('Lionel 773 Hudson w/ 2426W Tender'), hud2046: rrAddLinkGuessType('Lionel 2046 Hudson with 2046W Tender for 3-Rail'),
    twoSp: rrAddLinkGuessType('Hudson w/  Tender'),
    shell: rrAddLinkGuessType('Coal Tender Shell for 4-8-4'), trucks: rrAddLinkGuessType('Tender Trucks for 2-8-2'),
    rsTender: rrAddLinkGuessType('Tender with RailSounds for 2-8-4 Berkshire'), k4: rrAddLinkGuessType('Pennsylvania K4 4-6-2 Tender'),
    dashFor: rrAddLinkGuessType('Tender - For 4-6-4'),
    dsl040: rrAddLinkGuessType('Atlas 0-4-0 Diesel Switcher'), crane: rrAddLinkGuessType('Lionel Steam Crane Car'), era: rrAddLinkGuessType('Steam Era Caboose'),
    texasNum: rrAddLinkGuessNum({ name: 'Lionel 2-10-4 Texas #6-11234' }), tankNum: rrAddLinkGuessNum({ name: 'Bachmann 4-6-4T Tank Engine #51234' })
  }), [FEF3, CABFWD, BIGBOY]);
  out.patterns = await pg.evaluate(() => (RR_ADD_LINK.typeWords || []).map(r => r.re));
  out.ruleTypes = await pg.evaluate(() => (RR_ADD_LINK.typeWords || []).map(r => r.type));
  out.groups = await pg.evaluate(() => TYPE_BUCKETS.map(b => b.id));
  out.label = await pg.evaluate(() => { const o = {}; TYPE_BUCKETS.forEach(b => { o[b.id] = b.label; }); return o; });
  // A — the Add window with his 844 page
  out.add = await pg.evaluate(async (name) => {
    window.rrStoreProduct = async () => ({ state: 'ok', name, vendor: '3rd Rail', price: 1499.99, sku: '' });
    rrAddLinkOpen('want');
    rrAddLinkUrl('https://www.trainz.com/collections/3rd-rail-trains/products/3rd-rail-844-o-brass-union-pacific-fef-3-4-8-4-w-tender-844-3-rail-ex-box');
    await new Promise(r => setTimeout(r, 900));
    const q = s => document.querySelector(s);
    const res = { num: q('[data-addlink-num]') ? q('[data-addlink-num]').value : null, type: q('[data-addlink-type]') ? q('[data-addlink-type]').value : null,
                  opts: q('[data-addlink-type]') ? [...q('[data-addlink-type]').options].map(o => o.value) : [] };
    try { if (typeof rrAddLinkClose === 'function') rrAddLinkClose(); } catch (e) {}
    document.querySelectorAll('.modal-overlay, [data-addlink-root]').forEach(n => { if (/Add from a link/.test(n.textContent || '')) n.remove(); });
    return res;
  }, FEF3);
  // E — Edit on his 3902 as v0.9.2205 saved it ("Steam Engine")
  out.edit = await pg.evaluate(async () => {
    window._wtWrites = [];
    window.rrVerifiedRowUpdate = async (sid, tab, row, range, vals) => { window._wtWrites.push({ range, row: vals[0] }); return true; };
    state.personalSheetId = state.personalSheetId || 'SHEET';
    rrAddLinkEdit('LINK-CABFWD1|');
    const q = s => document.querySelector(s);
    const box = q('[data-addlink-edit="type"]');
    const res = { type: box ? box.value : null };
    await rrAddLinkEditSave(q('[data-addlink-edit-save]'));
    const H = WISHLIST_HEADERS, wr = window._wtWrites[0] || { row: [] };
    res.saved = wr.row[H.indexOf('Item Type')];
    res.entry = state.wantData['LINK-CABFWD1|'].itemType;
    state.wantData['LINK-CABFWD1|'].itemType = 'Steam Engine';   // back to the old word for the list checks
    buildUpgradePage();
    return res;
  });
  // L — the list
  out.heads = await pg.evaluate(() => [...document.querySelectorAll('#upgrade-table thead th')].map(th => th.getAttribute('data-col')));
  out.rows = await grid(pg);
  // the catalog Type of each catalog row, read straight from the catalog (never through the page's own helper)
  out.catalog = await pg.evaluate(() => Object.values(state.wantData).filter(w => !rrWantIsOwn(w)).map(w => {
    const m = findMaster(w.itemNum, '', w); return { num: w.itemNum, group: m ? String(getTypeBucket(m) || '') : '', label: m ? String(getTypeBucketLabel(m) || '') : '' };
  }));
  await pg.click('#upgrade-table thead th[data-col="type"]'); await pg.waitForTimeout(120);
  out.sorted = (await grid(pg)).map(r => r.type);
  await pg.evaluate(() => { state._wuSort = null; buildUpgradePage(); });
  out.choices = await pg.evaluate(() => [...document.querySelectorAll('#upgrade-type-filter option')].map(o => o.value).filter(Boolean));
  out.byChoice = {};
  for (const ch of out.choices) {
    out.byChoice[ch] = await pg.evaluate((c) => { state._upgradeType = c; buildUpgradePage(); return 1; }, ch).then(() => grid(pg));
  }
  await pg.evaluate(() => { state._upgradeType = ''; buildUpgradePage(); });
  // S — Search reads the maker, the Type and the variation description (Brad 11:04 CT "yes")
  out.search = await pg.evaluate(() => {
    const nums = () => [...document.querySelectorAll('#upgrade-table tbody td[data-col="num"]')].map(t => t.textContent.replace(/Your own item/, '').replace(/Upgrade/i, '').replace(/🔗.*/, '').trim());
    const q = (w) => { state._upgradeSearch = w; buildUpgradePage(); return nums(); };
    const w = Object.values(state.wantData).find(x => x.itemNum === '6464-275');
    const vm = findMaster(w.itemNum, w.variation || '', w);
    const vd = vm ? String(vm.varDesc || vm.variationDesc || '') : '';
    const word = (vd.match(/[A-Za-z]{5,}/) || [''])[0];
    const r = { lionel: q('lionel'), rail3: q('3rd rail'), stock: q('stock'), steam: q('steam'), loco: q('locomotive'), boxcar: q('BOXCAR'),
                vdWord: word, vd: word ? q(word.toLowerCase()) : [], none: q('zzzz-nothing') };
    state._upgradeSearch = ''; buildUpgradePage();
    return r;
  });
  // review 2026-12-04: an older "Freight Car" own item; a catalog number that is also a set number; a catalog word that is no group
  out.edge = await pg.evaluate(() => {
    state.wantData['LINK-FRT|'] = { itemNum: 'LINK-FRT', variation: '', name: 'Some hopper', manufacturer: 'Atlas O', priority: 'Low', expectedPrice: '40', targetCondition: '', notes: '', listType: 'Want', row: 11, link: '', storeNum: '777', itemType: 'Freight Car' };
    const w = Object.values(state.wantData).find(x => x.itemNum === '6464-275');
    state.setData = (state.setData || []).concat([{ setNum: '6464-275', year: '1955', desc: 'a set with the same number' }]);
    const m = findMaster('3376', '', Object.values(state.wantData).find(x => x.itemNum === '3376'));
    const keep = m.itemType; m.itemType = 'MOW Car';
    buildUpgradePage();
    const cell = n => { const tr = [...document.querySelectorAll('#upgrade-table tbody tr')].find(t => (t.querySelector('td[data-col="num"]') || {}).textContent.replace(/Your own item/, '').trim().startsWith(n)); const td = tr && tr.querySelector('td[data-col="type"]'); return td ? td.textContent.trim() : null; };
    const r = { frt: cell('777'), boxcar: cell('6464-275'), mow: cell('3376'),
                choices: [...document.querySelectorAll('#upgrade-type-filter option')].map(o => o.value) };
    state._upgradeType = 'Set'; buildUpgradePage(); r.setRows = [...document.querySelectorAll('#upgrade-table tbody td[data-col="num"]')].map(t => t.textContent.trim());
    state._upgradeType = 'MOW Car'; buildUpgradePage(); r.mowRows = [...document.querySelectorAll('#upgrade-table tbody td[data-col="num"]')].map(t => t.textContent.trim());
    state._upgradeType = ''; m.itemType = keep;
    return r;
  });
  // review round 2: Edit on the "Freight Car" item, Save without touching the Type → the old word is kept
  out.frtSave = await pg.evaluate(async () => {
    window._wtWrites = [];
    rrAddLinkEdit('LINK-FRT|');
    const q = s => document.querySelector(s);
    const box = q('[data-addlink-edit="type"]'), shown = box ? box.value : null;
    await rrAddLinkEditSave(q('[data-addlink-edit-save]'));
    const H = WISHLIST_HEADERS, wr = window._wtWrites[0] || { row: [] };
    const res = { shown, saved: wr.row[H.indexOf('Item Type')], entry: state.wantData['LINK-FRT|'] && state.wantData['LINK-FRT|'].itemType };
    delete state.wantData['LINK-FRT|']; buildUpgradePage();
    return res;
  });
  await ctx.close();
  return out;
}

(async function main() {
  if (!pw) { console.log('  FAIL  playwright is not installed'); console.log('\n0 passed, 1 failed  (wanttype_tests)'); process.exit(1); }
  const exC = '/opt/pw-browsers/chromium';   // the browser path every suite passes (browser_launch_path_tests)
  const browser = await pw.chromium.launch(fs.existsSync(exC) ? { executablePath: exC } : {});
  try {
    const o = await scenario(browser, {});
    const g = o.guess;
    section('G — the starting Type from the store page');
    ok('G1 his 844 page ("… FEF-3 4-8-4 w/Tender #844 …") reads Steam, number 844', g.fef === 'Steam Locomotive' && g.fefNum === '844', g);
    ok('G2 his cab forward and Big Boy pages still read Steam', g.cab === 'Steam Locomotive' && g.big === 'Steam Locomotive', g);
    ok('G3 a tender by itself reads Tender ("Tender for …", "Tender Only", "Coal Tender")', g.tenderFor === 'Tender' && g.tenderOnly === 'Tender' && g.coal === 'Tender', g);
    ok('G4 an engine sold with its tender ("& Tender", "with Tender") reads Steam', g.amp === 'Steam Locomotive' && g.withT === 'Steam Locomotive', g);
    ok('G5 a four-part wheel arrangement (2-8-8-4) reads Steam', g.yellowstone === 'Steam Locomotive', g);
    ok('G6 an MTH number (20-3301-1) or a Lionel 6-12345 is never a wheel arrangement', g.mth === 'Diesel Locomotive' && g.lionelNum === '', g);
    ok('G7 a caboose still reads Caboose', g.caboose === 'Caboose', g);
    ok('G8 no Type pattern uses a look-behind (an older iPhone cannot read one, and would skip the rule)', o.patterns.length > 0 && !o.patterns.some(p => /\(\?<[=!]/.test(p)), o.patterns);
    const badRule = o.ruleTypes.filter(t => o.groups.indexOf(t) < 0);
    ok('G9 every rule names one of My Collection\'s type groups', o.ruleTypes.length > 0 && !badRule.length, badRule);
    ok('G10 an engine "with Tender for 3-Rail" / "& Tender for O Gauge" reads Steam; "Tender for 4-6-4 Hudson" reads Tender', g.hudsonFor === 'Steam Locomotive' && g.berkFor === 'Steam Locomotive' && g.tenderFor44 === 'Tender', g);
    ok('G11 a two-digit wheel group (2-10-4, 4-12-2) reads Steam', g.texas === 'Steam Locomotive' && g.uP9000 === 'Steam Locomotive', g);
    ok('G12 "3-Rail" and an MTH 30-1234-1 are never a wheel arrangement', g.rail3 === 'Boxcar' && g.mth4 === 'Hopper', g);
    ok('G13 the tender\'s own number between ("w/ 2426W Tender", "with 2046W Tender for 3-Rail", two spaces) still reads Steam',
      g.hud773 === 'Steam Locomotive' && g.hud2046 === 'Steam Locomotive' && g.twoSp === 'Steam Locomotive', g);
    ok('G14 tender parts and a tender by itself read Tender (shell, trucks, "with RailSounds for 2-8-4", "K4 4-6-2 Tender", "Tender - For 4-6-4")',
      g.shell === 'Tender' && g.trucks === 'Tender' && g.rsTender === 'Tender' && g.k4 === 'Tender' && g.dashFor === 'Tender', g);
    ok('G15 "0-4-0 Diesel Switcher" reads Diesel; "Steam Crane Car" is no engine; "Steam Era Caboose" reads Caboose',
      g.dsl040 === 'Diesel Locomotive' && g.crane !== 'Steam Locomotive' && g.era === 'Caboose', g);
    ok('G16 the Item # is never a wheel arrangement (2-10-4 → 6-11234; 4-6-4T → 51234)', g.texasNum === '6-11234' && g.tankNum === '51234', g);

    section('A — the Add window');
    ok('A1 his 844 page: the Type box starts at Steam, Item # 844', o.add.type === 'Steam Locomotive' && o.add.num === '844', o.add);
    ok('A2 the Type box offers no type plus My Collection\'s type groups, in their order', JSON.stringify(o.add.opts) === JSON.stringify([''].concat(o.groups)), o.add.opts);

    section('E — Edit on an item saved with an older word');
    ok('E1 his 3902 saved as "Steam Engine": the box shows Steam', o.edit.type === 'Steam Locomotive', o.edit);
    ok('E2 Save writes the group ("Steam Locomotive") to Item Type; the list has it', o.edit.saved === 'Steam Locomotive' && o.edit.entry === 'Steam Locomotive', o.edit);

    section('L — the Want list\'s Type column and filter');
    const iM = o.heads.indexOf('mfr'), iT = o.heads.indexOf('type'), iC = o.heads.indexOf('cond');
    ok('L1 a Type heading, between Mfr. and Target', iT > 0 && iT === iM + 1 && iC === iT + 1, o.heads);
    const r3902 = o.rows.find(r => r.num === '3902'), r844 = o.rows.find(r => r.num === '844');
    ok('L2 an own item saved as "Steam Engine" shows Steam, as My Collection would', r3902 && r3902.type === 'Steam', o.rows);
    ok('L3 an own item with no Type shows a dash (844 before he picks one)', r844 && r844.type === '—', o.rows);
    const shownCat = o.catalog.filter(c => o.rows.some(r => r.num === c.num));
    ok('L4 a catalog item shows its catalog row\'s group, as My Collection shows it (Boxcar, Stock, Diesel, Steam)',
      shownCat.length >= 4 && shownCat.every(c => c.label && o.rows.some(r => r.num === c.num && r.type === c.label)), { catalog: o.catalog, rows: o.rows });
    ok('L5 every row has a Type cell', o.rows.length > 0 && o.rows.every(r => r.type !== null), o.rows);
    const keys = o.sorted.map(t => t === '—' ? '\uffff' : t.toLowerCase());
    ok('L6 the Type heading sorts by Type, a row with no Type last', keys.length > 1 && keys.every((k, i) => !i || keys[i - 1].localeCompare(k) <= 0) && o.sorted[o.sorted.length - 1] === '—', o.sorted);
    const onList = {}; o.catalog.forEach(c => { if (c.group) onList[c.group] = 1; }); onList['Steam Locomotive'] = 1;   // + his 3902
    const wantChoices = o.groups.filter(id => onList[id]);
    ok('L7 the Type filter offers exactly the groups on the list, in My Collection\'s order', JSON.stringify(o.choices) === JSON.stringify(wantChoices), { choices: o.choices, want: wantChoices });
    const exact = o.choices.every(c => {
      const L = o.label[c], shown = o.byChoice[c] || [];
      return shown.length > 0 && shown.every(r => r.type === L) && o.rows.filter(r => r.type === L).every(r => shown.some(x => x.num === r.num));
    });
    ok('L8 each Type choice shows only rows whose Type column reads it, and every such row — catalog items included', exact,
      o.choices.map(c => c + ': ' + (o.byChoice[c] || []).map(r => r.num + '=' + r.type).join(',')).join(' | '));
    const st = o.byChoice['Steam Locomotive'] || [];
    ok('L9 Steam shows the wanted Lionel 773 AND his 3902, not the untyped 844', st.some(r => r.num === '773') && st.some(r => r.num === '3902') && !st.some(r => r.num === '844'), st);
    ok('L10 an own item saved as "Freight Car" (no one group) shows no Type — never a guessed Boxcar', o.edge.frt === '—', o.edge);
    ok('E3 Edit on the "Freight Car" item shows no type, and a Save that leaves it so keeps the old word (never wiped)',
      o.frtSave.shown === '' && o.frtSave.saved === 'Freight Car' && o.frtSave.entry === 'Freight Car', o.frtSave);
    ok('L12 a catalog number that is also a set number shows its catalog Type and is NOT listed under Set (never a number alone)',
      o.edge.boxcar === 'Boxcar' && !o.edge.setRows.some(t => /6464-275/.test(t)), o.edge);
    ok('L13 a catalog word that is no group ("MOW Car") shows in the column and the filter offers and finds it',
      o.edge.mow === 'MOW Car' && o.edge.choices.indexOf('MOW Car') >= 0 && o.edge.mowRows.some(t => /3376/.test(t)), o.edge);
    ok('L11 no page errors', o.errs.length === 0, o.errs);

    section('S — Search');
    const sr = o.search;
    ok('S1 "lionel" finds the Lionel rows (the maker), "3rd rail" his own items', ['6464-275', '3376', '2333', '773'].every(n => sr.lionel.includes(n)) && sr.rail3.includes('3902') && sr.rail3.includes('844') && !sr.rail3.includes('3376'), sr);
    ok('S2 "stock" finds the stock car, "BOXCAR" the boxcar (the Type, any capitals)', sr.stock.includes('3376') && !sr.stock.includes('2333') && sr.boxcar.includes('6464-275'), sr);
    ok('S3 "steam" and "locomotive" find the 773 and his 3902 (the Type\'s label and full name)', sr.steam.includes('773') && sr.steam.includes('3902') && sr.loco.includes('773') && sr.loco.includes('2333'), sr);
    ok('S4 a word from the variation description finds its row', !!sr.vdWord && sr.vd.includes('6464-275'), sr);
    ok('S5 a word on no row finds nothing', sr.none.length === 0, sr.none);

    section('W — the table at a 1280 laptop');
    const W = await world(browser, 'laptop', {});
    await W.pg.evaluate(OWN); await show(W.pg, 'upgrade');
    const wl = await W.pg.evaluate(() => ({ table: getComputedStyle(document.getElementById('upgrade-table')).display !== 'none',
      heads: [...document.querySelectorAll('#upgrade-table thead th')].map(th => ({ col: th.getAttribute('data-col'), w: th.clientWidth, cut: th.scrollWidth > th.clientWidth + 1 })) }));
    await W.ctx.close();
    const road = wl.heads.find(h => h.col === 'road') || { w: 0 };
    ok('W1 the table still shows, Road Name keeps room (≥ 70px), and no heading is cut', wl.table && road.w >= 70 && !wl.heads.some(h => h.cut), wl.heads);

    section('P — planted offenders');
    if (plantsOn()) {
      const PAGES = read('app-pages.js'), CFG = read(CFG_FILE);
      // P1: the old rules (a plain Tender rule ahead of steam; steam only on the word "steam")
      const p1 = CFG.split('\n').map(l => /\{ type: 'Tender', re: '\^\(\?!/.test(l) ? "    { type: 'Tender', re: '\\\\btender\\\\b' },"
        : /\{ type: 'Steam Locomotive', re:/.test(l) ? "    { type: 'Steam Locomotive', re: '\\\\bsteam\\\\b' }," : l).join('\n');
      // P2: no Type cell in the row
      const p2 = PAGES.replace(/\n        <td data-col="type"[^\n]*<\/td>/, '');
      // P3: the filter compares the entry's own word (the old way: a catalog item never matches)
      const p3 = PAGES.replace('if (_ut && _wuTypeGroup(u) !== _ut) return false;', "if (_ut && (u.itemType || '') !== _ut) return false;");
      // P4: a look-behind in a pattern
      const p4 = CFG.replace("(^|[^\\\\d-])\\\\d(-\\\\d{1,2}){2,4}", "(?<![\\\\d-])\\\\d(-\\\\d{1,2}){2,4}");
      // P7: a set by its number alone (the old filter clause)
      const p7 = PAGES.replace('if (_ut && _wuTypeGroup(u) !== _ut) return false;', "if (_ut && _wuTypeGroup(u) !== _ut && !(_ut === 'Set' && state.setData && state.setData.find(s => s.setNum === u.itemNum))) return false;");
      // P8: the old column widths (Var. Description 12.5%, Notes 96px …) — Road Name squeezed out at a laptop
      const CSS = read('app.css');
      const p8 = CSS.replace('#page-upgrade .item-table [data-col="vardesc"]   { width: 7%; }', '#page-upgrade .item-table [data-col="vardesc"]   { width: 12.5%; }')
        .replace('#page-upgrade .item-table [data-col="notes"]     { width: 60px; }', '#page-upgrade .item-table [data-col="notes"]     { width: 96px; }');
      // P5: a rule naming a word that is not a type group (the old "Steam Engine")
      const p5 = CFG.replace("{ type: 'Steam Locomotive', re:", "{ type: 'Steam Engine', re:");
      // P6: the filter's choices never drawn from the list
      const p6 = PAGES.replace("function _wuPaintTypeChoices(sel, rows, cur) {\n  if (!sel) return;", "function _wuPaintTypeChoices(sel, rows, cur) {\n  return;");
      // P9: Search back to the number, road and notes only
      const p9 = PAGES.replace("  return [u.manufacturer || '', g, g ? rrTypeGroupLabel(g) : '', _wuVarDesc(u)].join(' \\u0001 ').toLowerCase();", "  return '';");
      ok('P9-0 the Search plant changes its file', p9 !== PAGES);
      const r9 = await scenario(browser, { files: { 'app-pages.js': p9 } });
      ok('P9 Search on number, road and notes only → S1/S2 go red', !r9.search.lionel.includes('3376') && !r9.search.stock.includes('3376'), r9.search);
      ok('P0 the eight plants each change their file', p1 !== CFG && p2 !== PAGES && p3 !== PAGES && p4 !== CFG && p5 !== CFG && p6 !== PAGES && p7 !== PAGES && p8 !== CSS,
        [p1 !== CFG, p2 !== PAGES, p3 !== PAGES, p4 !== CFG, p5 !== CFG, p6 !== PAGES, p7 !== PAGES, p8 !== CSS]);
      const r1 = await scenario(browser, { files: { [CFG_FILE]: p1 } });
      ok('P1 the old rules → G1 goes red (844 reads Tender again)', r1.guess.fef === 'Tender', r1.guess.fef);
      const r2 = await scenario(browser, { files: { 'app-pages.js': p2 } });
      ok('P2 no Type cell → L5 goes red', r2.rows.some(r => r.type === null));
      const r3 = await scenario(browser, { files: { 'app-pages.js': p3 } });
      ok('P3 the filter on the entry\'s own word → L9 goes red (the wanted 773 is missed)', !(r3.byChoice['Steam Locomotive'] || []).some(r => r.num === '773'));
      const r4 = await scenario(browser, { files: { [CFG_FILE]: p4 } });
      ok('P4 a look-behind in a pattern → G8 goes red', r4.patterns.some(p => /\(\?<[=!]/.test(p)));
      const r5 = await scenario(browser, { files: { [CFG_FILE]: p5 } });
      ok('P5 a rule naming "Steam Engine" → G9 goes red', r5.ruleTypes.some(t => r5.groups.indexOf(t) < 0));
      const r6 = await scenario(browser, { files: { 'app-pages.js': p6 } });
      ok('P6 the choices never drawn → L7 goes red', JSON.stringify(r6.choices) !== JSON.stringify(wantChoices));
      const r7 = await scenario(browser, { files: { 'app-pages.js': p7 } });
      ok('P7 a set by its number alone → L12 goes red', r7.edge.setRows.some(t => /6464-275/.test(t)), r7.edge.setRows);
      const W8 = await world(browser, 'laptop', { files: { 'app.css': p8 } });
      await W8.pg.evaluate(OWN); await show(W8.pg, 'upgrade');
      const road8 = await W8.pg.evaluate(() => { const th = document.querySelector('#upgrade-table thead th[data-col="road"]'); return th ? th.clientWidth : 0; });
      await W8.ctx.close();
      ok('P8 the old column widths → W1 goes red (Road Name squeezed)', road8 < 70, road8);
    } else plantsSkipped(11);
  } catch (e) {
    fail++; console.log('  FAIL  crashed: ' + (e && e.stack || e));
  } finally { await browser.close(); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed  (wanttype_tests)');
  process.exit(fail ? 1 : 0);
})();
