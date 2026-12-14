// ════════════════════════════════════════════════════════════════════════════
// dashmakers_tests.js — 2026-12-13 (dashmakers): the Dashboard counts every maker
// and every road name (PLAN_2026-12-13_DASHBOARD_MAKERS_ROADS.md).
//
// Customer Jeffrey (report 8zdqjmwft9): "I've added Williams Trains and Lines like
// Delaware & Hudson and they do not seem to show up in the dash board even if there
// is apparent space." [stated] Brad 16:42 CT "Yes" (plan), 16:44 CT "Yes" (build).
//
// The REAL app in real Chromium (tests/lib/list-layout-world.js). The stand-in
// collection mixes hand-typed copies (era "Manual") from makers the old list did
// not know with catalog copies.
//   O  Items I Own: each maker on its own catalog's line (Williams O, K-Line O, Marx O,
//      MTH HO by the copy's gauge, Athearn N, Bachmann All Scales); a maker no catalog
//      carries is "Other makers"; only a real Lionel is Lionel Postwar; lines add up
//   R  Top Road Names: the road each copy SHOWS (typed first, else its catalog row);
//      one road whatever the case/spacing; "N/A" skipped; five shown; typed words escaped
//   S  the sheet's Dashboard tab gives the same lines and the same top five
//   E  Era Progress draws with no "Other makers" bar and no page errors
//   P  planted offenders: each wrong shape turns its own check red
// Run:  node tests/dashmakers_tests.js
// ════════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path');
const { pw, world, APP } = require('./lib/list-layout-world');
const { plantsOn, plantsSkipped } = require('./lib/plants');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail !== undefined ? '  -> ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 700) : '')); }
}
function section(t) { console.log('\n== ' + t + ' =='); }
const read = f => fs.readFileSync(path.join(APP, f), 'utf8');

const STAND_IN = () => `
(function () {
  const mk = (n, era, road, v, rid) => ({ itemNum: n, itemType: 'Boxcar', roadName: road, description: 'Car', variation: v || '1', varDesc: '',
    era: era, _era: era, gauge: 'O', manufacturer: era === 'menards' ? 'Menards' : era === 'mth_o' ? 'MTH' : 'Lionel', rowId: rid, _tab: 'x' });
  const M = [ mk('6-17001', 'mpc', 'New Haven', '1', 'RIDMPC1'), mk('6-17002', 'mpc', 'New Haven', '1', 'RIDMPC2'),
              mk('279-1111', 'menards', 'Santa Fe', '1', 'RIDMEN1'), mk('20-90001', 'mth_o', 'Pennsylvania', '1', 'RIDMTH1') ];
  state.masterData = M;
  state.masterByItem = new Map();
  M.forEach(m => { const k = String(m.itemNum); if (!state.masterByItem.has(k)) state.masterByItem.set(k, []); state.masterByItem.get(k).push(m); });
  try { if (typeof _rrIndexByRowId === 'function') state.masterByRowId = _rrIndexByRowId(M); } catch (e) {}
  let id = 52001, row = 2; const P = {};
  const add = (o) => { const p = Object.assign({ variation: '1', owned: true, inventoryId: String(id++), row: row++, condition: '8', roadName: '' }, o); P[p.itemNum + '|' + p.variation + '|' + p.row] = p; };
  // hand-typed (era "Manual"), makers the old list did not know
  add({ itemNum: 'W-100', era: 'Manual', manufacturer: 'Williams', gauge: 'O', roadName: 'Delaware & Hudson' });
  add({ itemNum: 'W-101', era: 'Manual', manufacturer: 'Williams by Bachmann', gauge: 'O', roadName: 'delaware  &  HUDSON' });
  add({ itemNum: 'W-102', era: 'Manual', manufacturer: 'Williams', gauge: '', roadName: 'Delaware & Hudson' });
  add({ itemNum: 'K-200', era: 'Manual', manufacturer: 'K-Line by Lionel', gauge: 'O', roadName: 'N/A' });
  add({ itemNum: 'MX-300', era: 'Manual', manufacturer: 'Marx', gauge: 'O', roadName: '<b>Reading</b>' });
  add({ itemNum: 'J-400', era: 'Manual', manufacturer: "Joe's Shop", gauge: 'O', roadName: 'Erie' });   // a sixth road, so "five" is a real cut
  add({ itemNum: 'L-500', era: 'Manual', manufacturer: 'Lionel', gauge: 'O' });
  add({ itemNum: 'MH-600', era: 'Manual', manufacturer: 'MTH Electric Trains', gauge: 'HO' });
  add({ itemNum: 'AN-700', era: 'Manual', manufacturer: 'Athearn', gauge: 'N scale' });
  add({ itemNum: 'B-800', era: 'Manual', manufacturer: 'Bachmann', gauge: '' });
  // the old list's makers, through the new rule (review)
  add({ itemNum: 'G-910', era: 'Manual', manufacturer: 'Gilbert American Flyer', gauge: 'S' });
  add({ itemNum: 'S-920', era: 'Manual', manufacturer: 'Sunset 3rd Rail', gauge: 'O' });
  add({ itemNum: 'SH-930', era: 'Manual', manufacturer: 'S-Helper', gauge: 'S' });
  add({ itemNum: 'RK-940', era: 'Manual', manufacturer: 'RailKing', gauge: 'O' });
  add({ itemNum: 'MK-950', era: 'Manual', manufacturer: 'Märklin', gauge: '' });
  // eras that used to be on no line (review): the All view's 'all' (Quick Entry) and 'Modern'
  add({ itemNum: 'AL-960', era: 'all', manufacturer: 'Lionel', gauge: 'O' });
  add({ itemNum: 'MO-970', era: 'Modern', manufacturer: 'Lionel', gauge: 'O' });
  // no era, no maker — but its saved Row ID ties it to a catalog row: that row's line and road
  add({ itemNum: '279-1111', era: '', manufacturer: '', masterRowId: 'RIDMEN1' });
  // catalog copies
  add({ itemNum: '6-17001', era: 'mpc', manufacturer: 'Lionel', masterRowId: 'RIDMPC1' });
  add({ itemNum: '6-17002', era: 'mpc', manufacturer: 'Lionel', masterRowId: 'RIDMPC2' });
  add({ itemNum: '279-1111', era: 'menards', manufacturer: 'Menards', masterRowId: 'RIDMEN1' });
  add({ itemNum: '20-90001', era: 'mth_o', manufacturer: 'MTH', masterRowId: 'RIDMTH1', roadName: 'New York Central' });   // typed road wins over the catalog's Pennsylvania
  state.personalData = P;
  state.ephemeraData = {}; state.scienceData = {}; state.constructionData = {}; state.isData = {};
})();`;

const READ = () => {
  const lines = html => { const d = document.createElement('div'); d.innerHTML = html || ''; return [...d.querySelectorAll('div')].filter(x => x.children.length === 2 && x.children[0].tagName === 'SPAN').map(x => [x.children[0].textContent.trim(), x.children[1].textContent.trim()]); };
  const card = id => CARD_CATALOG.find(c => c.id === id);
  const owned = card('owned').compute(state), roads = card('topRoads').compute(state), era = card('eraProgress').compute(state);
  const total = (owned.html.match(/stat-value">([^<]*)</) || [])[1];
  const sOwned = _sheetCardModel(card('owned'), state), sRoads = _sheetCardModel(card('topRoads'), state);
  return { total, ownedLines: lines(owned.html), roadLines: lines(roads.html), roadsHtml: roads.html,
           eraHtml: era.html, allRoads: rrTopRoads(state, 50),
           sheetOwned: (sOwned.rows || []).map(r => [String(r[0]), String(r[1])]), sheetRoads: (sRoads.rows || []).map(r => [String(r[0]), String(r[1])]),
           cap: RR_DASH_TOP_ROADS };
};

async function scenario(browser, plants) {
  const { ctx, pg, errs } = await world(browser, 'phone', plants);
  await pg.evaluate(STAND_IN());
  const out = await pg.evaluate(READ);
  out.errs = errs;
  await ctx.close();
  return out;
}
const lineOf = (o, label) => { const l = o.ownedLines.find(x => x[0] === label); return l ? Number(l[1]) : 0; };
const roadOf = (list, name) => { const l = list.find(x => String(x[0]).toLowerCase() === name.toLowerCase()); return l ? Number(l[1]) : 0; };

(async function main() {
  if (!pw) { console.log('  FAIL  playwright not installed'); process.exit(1); }
  const exC = '/opt/pw-browsers/chromium';   // the browser path every suite passes (browser_launch_path_tests)
  const browser = await pw.chromium.launch(fs.existsSync(exC) ? { executablePath: exC } : {});
  try {
    const o = await scenario(browser, {});

    section('O — Items I Own: every maker on its own line');
    ok('O1 Williams O 3 (incl. "Williams by Bachmann" and one with no gauge)', lineOf(o, 'Williams O') === 3, o.ownedLines);
    ok('O2 K-Line O 1 ("K-Line by Lionel"), Marx O 1', lineOf(o, 'K-Line O') === 1 && lineOf(o, 'Marx O') === 1, o.ownedLines);
    ok('O3 one maker, several catalogs: the copy\'s gauge picks (MTH HO 1, Athearn N 1); no gauge → the maker\'s default (Bachmann All Scales 1)',
      lineOf(o, 'MTH HO') === 1 && lineOf(o, 'Athearn N') === 1 && lineOf(o, 'Bachmann All Scales') === 1, o.ownedLines);
    ok('O4 a maker no catalog carries ("Joe\'s Shop") is "Other makers" 1 — never Lionel Postwar', lineOf(o, 'Other makers') === 1, o.ownedLines);
    ok('O5 only real Lionel is Lionel Postwar (2: a hand-typed one, and one saved with the All view\'s era)', lineOf(o, 'Lionel Postwar') === 2, o.ownedLines);
    ok('O6 catalog copies keep their catalog line (Lionel MPC/Modern 2 + the "Modern" one, Menards O 1 + the one tied only by its Row ID, MTH O 1 + RailKing)',
      lineOf(o, 'Lionel MPC/Modern') === 3 && lineOf(o, 'Menards O') === 2 && lineOf(o, 'MTH O') === 2, o.ownedLines);
    ok('O6b the old list\'s makers land as before: American Flyer S (Gilbert) 1, 3rd Rail O 1, S-Helper Service S 1, Marklin H0 1',
      lineOf(o, 'American Flyer S (Gilbert)') === 1 && lineOf(o, '3rd Rail O') === 1 && lineOf(o, 'S-Helper Service S') === 1 && lineOf(o, 'Marklin H0') === 1, o.ownedLines);
    const sum = o.ownedLines.reduce((a, l) => a + Number(String(l[1]).replace(/,/g, '')), 0);
    ok('O7 the lines add up to the total (22)', String(o.total) === '22' && sum === 22, { total: o.total, sum });

    section('R — Top Road Names: the road each copy shows');
    ok('R1 a typed road counts: Delaware & Hudson 3 (case and spacing one road)', roadOf(o.allRoads, 'Delaware & Hudson') === 3 && o.allRoads.filter(r => /hudson/i.test(r[0])).length === 1, o.allRoads);
    ok('R2 shown in the spelling most copies use', (o.allRoads.find(r => /hudson/i.test(r[0])) || [])[0] === 'Delaware & Hudson', o.allRoads);
    ok('R3 a catalog copy with nothing typed counts its catalog road (New Haven 2, Santa Fe 2 incl. the Row-ID-only copy)', roadOf(o.allRoads, 'New Haven') === 2 && roadOf(o.allRoads, 'Santa Fe') === 2, o.allRoads);
    ok('R4 a typed road wins over the catalog\'s (New York Central 1, no Pennsylvania)', roadOf(o.allRoads, 'New York Central') === 1 && roadOf(o.allRoads, 'Pennsylvania') === 0, o.allRoads);
    ok('R5 "N/A" is not a road', roadOf(o.allRoads, 'N/A') === 0, o.allRoads);
    ok('R6 the card shows five of the six roads (RR_DASH_TOP_ROADS), most first', o.cap === 5 && o.allRoads.length === 6 && o.roadLines.length === 5 && o.roadLines[0][0] === 'Delaware & Hudson' && o.roadLines[0][1] === '3' && o.roadLines[1][0] === 'New Haven', o.roadLines);
    ok('R7 a typed road is drawn as words, never as page markup', o.roadsHtml.indexOf('<b>') < 0 && o.roadsHtml.indexOf('&lt;b&gt;') >= 0, o.roadsHtml.slice(0, 400));

    section('S — the sheet\'s Dashboard tab says the same');
    const appOwned = o.ownedLines.map(l => l[0] + '=' + l[1]).join('|'), shOwned = o.sheetOwned.map(l => l[0] + '=' + l[1]).join('|');
    ok('S1 Items I Own: the same lines (incl. Other makers)', appOwned === shOwned, { app: appOwned, sheet: shOwned });
    ok('S2 Top Road Names: the same five', JSON.stringify(o.roadLines.map(r => [r[0], String(r[1])])) === JSON.stringify(o.sheetRoads), { app: o.roadLines, sheet: o.sheetRoads });

    section('E — Era Progress and the page');
    ok('E1 Era Progress has a Williams O bar and no "Other makers" bar', /Williams O/.test(o.eraHtml) && !/Other makers/.test(o.eraHtml));
    ok('E2 no page errors', o.errs.length === 0, o.errs);

    section('P — planted offenders');
    if (plantsOn()) {
      const D = read('dashboard.js'), SB = read('sheet-builder.js');
      const p1 = D.replace('if (!best) return (defs[mk] && ERAS[defs[mk]]) ? defs[mk] : other;', "if (!best) return 'pw';");
      const p2 = D.replace('  return _rrEraOfMaker(pd.manufacturer, pd.gauge);\n}',
        "  var _mfr = (pd.manufacturer || '').toLowerCase().trim();\n  if (_mfr.indexOf('mth') === 0) return 'mth_o';\n  if (_mfr.indexOf('menards') === 0) return 'menards';\n  return 'pw';\n}");
      const p3 = D.replace("var road = (typeof rrRoadNameShown === 'function') ? rrRoadNameShown(pd) : '';",
        "var _m = findMaster(pd.itemNum, pd.variation, pd); var road = _m ? (_m.roadName || '') : '';");
      const p4 = SB.replace("(typeof rrTopRoads === 'function') ? rrTopRoads(state) : []", "(typeof rrTopRoads === 'function') ? rrTopRoads(state, 6) : []");
      const p5 = D.replace("(typeof rrEsc === 'function' ? rrEsc(r[0]) : String(r[0]).replace(/[&<>\"']/g, ''))", 'r[0]');
      const p6 = D.replace("    if (_row && _row._era && ERAS[_row._era] && _row._era !== 'all') return _row._era;\n", '');
      ok('P0 the six plants each change their file', p1 !== D && p2 !== D && p3 !== D && p4 !== SB && p5 !== D && p6 !== D);
      const r1 = await scenario(browser, { files: { 'dashboard.js': p1 } });
      ok('P1 an unknown maker counted as Lionel Postwar again → O4/O5 go red', !(lineOf(r1, 'Other makers') === 1 && lineOf(r1, 'Lionel Postwar') === 1), r1.ownedLines);
      const r2 = await scenario(browser, { files: { 'dashboard.js': p2 } });
      ok('P2 the old hand-kept maker list (no Williams) → O1 goes red', lineOf(r2, 'Williams O') !== 3, r2.ownedLines);
      const r3 = await scenario(browser, { files: { 'dashboard.js': p3 } });
      ok('P3 roads counted from the catalog row only → R1 goes red', roadOf(r3.allRoads, 'Delaware & Hudson') !== 3, r3.allRoads);
      const r4 = await scenario(browser, { files: { 'sheet-builder.js': p4 } });
      ok('P4 the sheet tab keeps its own count of six → S2 goes red', JSON.stringify(r4.roadLines.map(r => [r[0], String(r[1])])) !== JSON.stringify(r4.sheetRoads), { app: r4.roadLines.length, sheet: r4.sheetRoads.length });
      const r5 = await scenario(browser, { files: { 'dashboard.js': p5 } });
      ok('P5 a typed road put into the page unescaped → R7 goes red', r5.roadsHtml.indexOf('<b>') >= 0, r5.roadsHtml.slice(0, 200));
      const r6 = await scenario(browser, { files: { 'dashboard.js': p6 } });
      ok('P6 the copy\'s own catalog row no longer asked → O6 goes red', lineOf(r6, 'Menards O') !== 2, r6.ownedLines);
    } else plantsSkipped(7);
  } catch (e) {
    fail++; console.log('  FAIL  crashed: ' + (e && e.stack || e));
  } finally {
    await browser.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed  (dashmakers_tests)');
  process.exit(fail ? 1 : 0);
})();
