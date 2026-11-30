// ═══════════════════════════════════════════════════════════════════════════
// master_version_tabs_tests.js — phonestart (2026-11-28, [stated] Brad 07:47 CT
// "yes" to PLAN_2026-11-28_PHONE_STARTUP.md, Fix 2).
//
// A new Master Version used to mark all 54 makers out of date: a one-cell edit on
// Marx O (3.22) made every member's next open download ~94 MB of catalog. The
// tab's column D, "Tabs changed", now names the tabs each version touched, and
// only their makers are marked. Anything uncertain marks every maker, as before.
//
// Runs the REAL functions lifted from app-data.js (and the REAL ERA_TABS /
// REAL_ERA_IDS) against a stand-in device storage:
//   M  which makers are marked, for every case in the plan — new rows are the
//      rows this device has not seen (remembered), never decided by date order
//      (independent review 2026-11-28: a blank / mistyped date or "3.30" stored
//      as 3.3 would otherwise be skipped and its makers never marked)
//   R  _loadMasterVersion reads A2:D60 and passes the rows on
//   T  the old one-time fix-ups in tools.js stop on today's tab; every Master
//      Version write in tools.js sits behind a stop
//   P  planted offenders, each turning its check red
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const APP = path.join(__dirname, '..', 'app');
const read = f => fs.readFileSync(path.join(APP, f), 'utf8');
const AD = read('app-data.js'), TOOLS = read('tools.js');
const CFG = read('config.js');

let pass = 0, fail = 0;
function T(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (ok ? '' : '  -> got ' + JSON.stringify(got) + ', wanted ' + JSON.stringify(want)));
  ok ? pass++ : fail++;
}
function grab(src, sig) {
  const i = src.indexOf(sig); if (i < 0) throw new Error('missing ' + sig);
  let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } }
  throw new Error('unbalanced ' + sig);
}
function grabConstObj(src, name) { return grab(src, 'const ' + name + ' = {').replace(/^const [A-Z_]+ = /, ''); }
function grabConstArr(src, name) {
  const i = src.indexOf('const ' + name + ' = ['); if (i < 0) throw new Error('missing ' + name);
  let d = 0; for (let k = src.indexOf('[', i); k < src.length; k++) { if (src[k] === '[') d++; else if (src[k] === ']') { d--; if (!d) return src.slice(src.indexOf('[', i), k + 1); } }
}
const ERA_TABS = eval('(' + grabConstObj(CFG, 'ERA_TABS') + ')');
const REAL_ERA_IDS = eval(grabConstArr(CFG, 'REAL_ERA_IDS'));
T('the real maker list and tab names are loaded (50+ makers)', Array.isArray(REAL_ERA_IDS) && REAL_ERA_IDS.length >= 50 && !!ERA_TABS.pw, true);

function fakeLS(init) { const m = Object.assign({}, init || {}); return { m, getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; }
const SIGS = ['function _mvRowFp(r)', 'function _mvRowsNow(rows)', 'function _mvTabMakers()', 'function _mvMakersSince(now, known)',
  'function _rrMarkSomeCatalogsStale(makers, why)', 'function _rrMarkCatalogsStale(why)', 'function _rrMasterVersionCheck(v, rows)'];
function load(src) {
  const body = "var _MV_SEEN_KEY = 'lv_master_ver_seen';\nvar _MV_ROWS_KEY = 'lv_master_ver_rows';\n" + SIGS.map(s => grab(src, s)).join('\n') +
    '\nreturn { check: _rrMasterVersionCheck, rowsNow: _mvRowsNow };';
  return env => new Function('localStorage', 'REAL_ERA_IDS', 'ERA_TABS', '_scheduleLookupIndex', 'console', body)(env.ls, REAL_ERA_IDS, ERA_TABS, env.sched || (() => {}), { log() {} });
}
// a device: every stamp fresh, the last version it saw, and the rows it remembers
function device(src, seen, knownRows) {
  const init = {}; REAL_ERA_IDS.forEach(e => { init['lv_master_cache_ts_' + e] = '1700000000000'; });
  if (seen) init.lv_master_ver_seen = seen;
  const env = { ls: fakeLS(init), schedN: 0 }; env.sched = () => env.schedN++;
  if (knownRows) env.ls.m.lv_master_ver_rows = JSON.stringify(load(src)(env).rowsNow(knownRows).map(x => x.fp));
  return env;
}
const stale = env => REAL_ERA_IDS.filter(e => env.ls.m['lv_master_cache_ts_' + e] === '0').sort();
const makersOf = tab => REAL_ERA_IDS.filter(e => ERA_TABS[e] && Object.values(ERA_TABS[e]).some(v => typeof v === 'string' && v.trim() === tab)).sort();
const uni = (...a) => Array.from(new Set([].concat(...a))).sort();
const ALL = REAL_ERA_IDS.slice().sort();

// today's tab, newest on top, with column D
const R22 = ['3.22', '2026-11-27', 'Marx O: 666 Var 3 type', 'Marx O'];
const R21 = ['3.21', '2026-11-27', 'Weaver O typo + K-Line O crane', 'Weaver O | K-Line O'];
const R20 = ['3.20', '2026-11-26', 'LGB links', 'LGB G'];
const R19 = ['3.19', '2026-11-25', 'science prototypes', ''];
const HIST = [R22, R21, R20, R19];
const marx = makersOf('Marx O'), weaver = makersOf('Weaver O'), kline = makersOf('K-Line O'), lgb = makersOf('LGB G');
T('the tabs used in this test are real tabs some maker reads', [marx.length > 0, weaver.length > 0, kline.length > 0, lgb.length > 0], [true, true, true, true]);

// run: a device that saw `seen` and remembers `knownRows`, reading `rows` whose newest is v
function run(src, seen, knownRows, rows, v) {
  const env = device(src, seen, knownRows); const F = load(src)(env);
  const r = F.check(v || '3.22', rows);
  return { r, stale: stale(env), seen: env.ls.m.lv_master_ver_seen, sched: env.schedN, mem: env.ls.m.lv_master_ver_rows };
}

// M — which makers are marked
{
  let x = run(AD, '3.21', [R21, R20, R19], HIST);
  T('M1 one new row naming Marx O → only Marx O\'s maker(s)', x.stale, marx);
  T('M1b ... the new version is remembered, the rows remembered, the index rebuild scheduled', [x.r, x.seen, !!x.mem, x.sched], [true, '3.22', true, 1]);
  x = run(AD, '3.20', [R20, R19], HIST);
  T('M2 two new rows → the makers of all their tabs (Marx O + Weaver O + K-Line O)', x.stale, uni(marx, weaver, kline));
  x = run(AD, '3.19', [R19], HIST);
  T('M3 three new rows incl. LGB G', x.stale, uni(marx, weaver, kline, lgb));
  x = run(AD, '3.20', [R20], HIST);
  T('M4 a new row with a BLANK "Tabs changed" (3.19, never seen here) → every maker', x.stale, ALL);
  x = run(AD, '3.21', [R21, R20, R19], [['3.22', '2026-11-27', 'x', 'ALL'], R21, R20, R19]);
  T('M5 ALL → every maker', x.stale, ALL);
  x = run(AD, '3.21', [R21, R20, R19], [['3.22', '2026-11-27', 'x', 'Marx O | No Such Tab'], R21, R20, R19]);
  T('M6 a tab name no maker reads → every maker', x.stale, ALL);
  x = run(AD, '3.21', [R21, R20, R19], [['3.22', '2026-11-27', 'x', ' | '], R21, R20, R19]);
  T('M6b only bars, no tab → every maker', x.stale, ALL);
  x = run(AD, '3.21', null, HIST);
  T('M7 no remembered rows yet (first change after this ships) → every maker, then the rows are remembered', [x.stale, !!x.mem], [ALL, true]);
  x = run(AD, null, null, HIST);
  T('M8 a device that never saw a version → every maker', x.stale, ALL);
  x = run(AD, '3.22', HIST, HIST);
  T('M9 the same version, nothing new → nothing marked', [x.r, x.stale, x.sched], [false, [], 0]);
  x = run(AD, '3.22', null, HIST);
  T('M9b the same version with no memory yet → nothing marked, the rows are remembered quietly', [x.r, x.stale, !!x.mem], [false, [], true]);
  x = run(AD, '3.22', HIST, [R22, ['3.22', '2026-11-27', 'a second 3.22, written minutes later', 'LGB G'], R21, R20, R19]);
  T('M10 a SECOND row under the same number (the 3.08 collision) → its makers are marked', [x.r, x.stale], [true, lgb]);
  x = run(AD, '3.22', HIST, [R21, R20, R19], '3.21');
  T('M11 the newest went BACKWARDS (3.22 removed) with no new row → every maker', x.stale, ALL);
  x = run(AD, '3.21', [R21, R20, R19], undefined);
  T('M12 no rows passed (an older caller) → every maker, and the memory is forgotten', [x.stale, x.mem], [ALL, undefined]);
  x = run(AD, '3.21', [R21, R20, R19], [['3.22', '2026-11-27', 'x', '  Marx O  |  |  Weaver O '], R21, R20, R19]);
  T('M13 spaces and an empty piece between bars are fine', x.stale, uni(marx, weaver));
  const shared = (() => { const m = {}; REAL_ERA_IDS.forEach(e => Object.values(ERA_TABS[e] || {}).forEach(v => { if (typeof v === 'string' && v.trim()) (m[v.trim()] = m[v.trim()] || new Set()).add(e); })); return Object.keys(m).find(t => m[t].size > 1); })();
  if (shared) { x = run(AD, '3.21', [R21, R20, R19], [['3.22', '2026-11-27', 'x', shared], R21, R20, R19]); T('M14 a tab read by more than one maker (' + shared + ') → each of them', x.stale, makersOf(shared)); }
  else T('M14 (no tab is shared between makers today — nothing to check)', true, true);
  // the review's three missed-edit cases: dates and number shapes do not matter
  x = run(AD, '3.21', [R21, R20, R19], [['3.23', '2026-11-28', 'y', 'Marx O'], ['3.22', '', 'blank date', 'LGB G'], R21, R20, R19], '3.23');
  T('M15 REVIEW: a new row with a BLANK date is still new (Marx O + LGB G)', x.stale, uni(marx, lgb));
  x = run(AD, '3.21', [R21, R20, R19], [['3.23', '2026-11-28', 'y', 'Marx O'], ['3.22', '2026-11-17', 'typo date', 'LGB G'], R21, R20, R19], '3.23');
  T('M16 REVIEW: a new row with a MISTYPED earlier date is still new', x.stale, uni(marx, lgb));
  x = run(AD, '3.29', [['3.29', '2026-11-30', 'z', 'Weaver O']], [['3.31', '2026-11-30', 'y', 'Marx O'], ['3.3', '2026-11-30', '3.30 stored as a number', 'LGB G'], ['3.29', '2026-11-30', 'z', 'Weaver O']], '3.31');
  T('M17 REVIEW: "3.30" read back as 3.3 (sorts below 3.29) is still new', x.stale, uni(marx, lgb));
  x = run(AD, '3.21', [R21, R20, R19], [R22, R21, R20, ['3.19', '2026-11-25', 'science prototypes (notes corrected)', '']]);
  T('M18 an old row edited (its notes) counts as new — the safe direction (blank D there → every maker)', x.stale, ALL);
  // first sight after shipping, then the next edit is partial
  { const env = device(AD, '3.22', null); const F = load(AD)(env);
    F.check('3.22', HIST); const s1 = stale(env).length;
    F.check('3.23', [['3.23', '2026-11-28', 'next', 'Marx O']].concat(HIST));
    T('M19 first open after shipping marks nothing; the next one-tab edit marks only that tab', [s1, stale(env)], [0, marx]); }
  // review 2: away a month+ — no remembered row still in view (A2:D60 holds 59 rows)
  x = run(AD, '2.90', [['2.90', '2026-10-20', 'old', 'LGB G'], ['2.89', '2026-10-19', 'older', 'Marx O']], [R22, R21, R20]);   /* every visible row has D filled */
  T('M20 REVIEW 2: no remembered row still in view (rows slid off the window) → every maker', x.stale, ALL);
  x = run(AD, '3.22', HIST, [['3.22', '2026-11-27', 'Marx O: 666 Var 3 type', 'Marx O | LGB G'], R21, R20, R19]);
  T('M21 REVIEW 2: "Tabs changed" corrected on the top row (Marx O → Marx O | LGB G) → both makers', [x.r, x.stale], [true, uni(marx, lgb)]);
  x = run(AD, '3.22', HIST, [R22, R22, R21, R20, R19]);
  T('M22 an exact copy of a row added → counted as a new row (its makers marked)', [x.r, x.stale], [true, marx]);
  // review 2: a failed write never leaves the rows remembered as handled
  function failing(src, failKey) {
    const env = device(src, '3.21', [R21, R20, R19]); const before = env.ls.m.lv_master_ver_rows;
    const set0 = env.ls.setItem; env.ls.setItem = (k, v) => { if (failKey.test(k)) throw new Error('quota'); return set0(k, v); };
    const r = load(src)(env).check('3.22', HIST);
    return { r, same: env.ls.m.lv_master_ver_rows === before, seen: env.ls.m.lv_master_ver_seen };
  }
  let f = failing(AD, /^lv_master_cache_ts_/);
  T('F1 marking a maker fails → not reported done, the rows NOT remembered, the version NOT moved on', [f.r, f.same, f.seen], [false, true, '3.21']);
  f = failing(AD, /^lv_master_ver_seen$/);
  T('F2 saving the version fails → the rows NOT remembered (the next open tries again)', [f.r, f.same], [false, true]);
  globalThis.__failing = failing;
}

// R — _loadMasterVersion reads column D and passes the rows; a failed read marks nothing
{
  const body = grab(AD, 'async function _loadMasterVersion()');
  T('R1 _loadMasterVersion reads A2:D60', /'Master Version'!A2:D60/.test(body), true);
  T('R2 ... and hands the rows to the check', /_rrMasterVersionCheck\(latest\.v, resp && resp\.values\)/.test(body), true);
  T('R3 a failed read never reaches the check (it sits after the read, inside the try)', body.indexOf('await sheetsGet') < body.indexOf('_rrMasterVersionCheck') && /catch \(e\)/.test(body), true);
}

// T — the old one-time fix-ups
async function toolsChecks(src) {
  const helper = grab(src, 'async function _rrMvToolBehind(myV)');
  const pick = eval('(' + grab(AD, 'function _mvPickLatest(rows)') + ')');
  const mk = rows => new Function('sheetsGet', 'state', '_mvPickLatest', '_mvCompare', '_mvDateKey', helper + '\nreturn _rrMvToolBehind;')(
    async () => { if (rows === 'throw') throw new Error('offline'); return { values: rows }; }, { masterSheetId: 'M' },
    rows2 => (new Function('_mvCompare', '_mvDateKey', 'return ' + grab(AD, 'function _mvPickLatest(rows)'))(cmp, dk))(rows2), cmp, dk);
  const cmp = eval('(' + grab(AD, 'function _mvCompare(a, b)') + ')');
  const dk = eval('(' + grab(AD, 'function _mvDateKey(raw)') + ')');
  const out = {};
  out.today = await mk(HIST)('1.73');
  out.old = await mk([['1.72', '2026-08-05', 'x'], ['60', '2026-07-27', 'y']])('1.73');
  out.same = await mk([['1.73', '2026-08-05', 'x'], ['1.72', '2026-08-05', 'y']])('1.73');
  out.fail = await mk('throw')('1.73');
  out.empty = await mk([])('1.73');
  return out;
}
function writesGuarded(src) {
  // every write to the Master Version tab sits in a function that STOPS first:
  // the stop is called AND its answer returns before any write
  const re = /sheetsUpdate\(state\.masterSheetId, "'Master Version'!/g; let m; const bad = [];
  while ((m = re.exec(src))) {
    const before = src.slice(0, m.index);
    const fnAt = before.lastIndexOf('\nasync function '); const name = before.slice(fnAt + 16, before.indexOf('(', fnAt));
    const body = before.slice(fnAt);
    const stop = /var _behind = await _rrMvToolBehind\('[0-9.]+'\);\s*\n\s*if \(_behind\) \{[^\n]*return; \}/.test(body);
    const tidy = name === 'rrVersionTidyApply' && /if \(ins\.unknown\.length\) \{[\s\S]*?return;\s*\}/.test(body);
    if (!stop && !tidy) bad.push(name);
  }
  return bad;
}
(async () => {
  const t = await toolsChecks(TOOLS);
  T('T1 on today\'s tab (3.22 on top) a 1.73 fix-up STOPS (names the newer version)', t.today, '3.22');
  T('T2 on a tab still at 1.72 the 1.73 fix-up may run (the stop is not a blanket refusal)', t.old, false);
  T('T2b on a tab already AT 1.73 the 1.73 fix-up stops (already applied)', t.same, '1.73');
  T('T3 a failed read STOPS', t.fail, true);
  T('T4 an empty tab STOPS', t.empty, true);
  const n = (TOOLS.match(/sheetsUpdate\(state\.masterSheetId, "'Master Version'!/g) || []).length;
  T('T5 every Master Version write in tools.js (' + n + ') sits behind a stop that returns', writesGuarded(TOOLS), []);
  T('T6 the 1.72 / 1.73 / 1.74 / 1.75 fix-ups each call the stop', ['1.72', '1.73', '1.74', '1.75'].map(v => TOOLS.indexOf("_rrMvToolBehind('" + v + "')") >= 0), [true, true, true, true]);
  const insp = new Function(grab(TOOLS, 'function _mvtInspect(rows)') + '\nvar _MVT_EXPECT = ' + /var _MVT_EXPECT = (\[.*\]);/.exec(TOOLS)[1] + ';\nreturn _mvtInspect;')();
  T('T7 the version tidy refuses today\'s tab (3.22 is a version it does not know)', insp(HIST).unknown.length > 0, true);

  // P — planted offenders
  const plant = (from, to) => { if (AD.indexOf(from) < 0) throw new Error('plant anchor missing: ' + from); return AD.replace(from, to); };
  let p = run(plant("if (!t || /^all$/i.test(t)) return null;", "if (!t || /^all$/i.test(t)) continue;"), '3.20', [R20], HIST);
  T('P1 PLANTED: a blank "Tabs changed" skipped instead of refreshing all → M4 catches it', JSON.stringify(p.stale) !== JSON.stringify(ALL), true);
  p = run(plant("if (!es || !es.length) return null;                 // a tab no maker reads", "if (!es || !es.length) continue;"), '3.21', [R21, R20, R19], [['3.22', '2026-11-27', 'x', 'Marx O | No Such Tab'], R21, R20, R19]);
  T('P2 PLANTED: an unknown tab skipped → M6 catches it', JSON.stringify(p.stale) !== JSON.stringify(ALL), true);
  p = run(plant("var fresh = now.filter(function (x) { return !seenFp[x.fp]; });", "var fresh = now.slice(0, 1).filter(function (x) { return !seenFp[x.fp]; });"), '3.21', [R21, R20, R19], [['3.23', '2026-11-28', 'y', 'Marx O'], ['3.22', '', 'blank date', 'LGB G'], R21, R20, R19], '3.23');
  T('P3 PLANTED: only the TOP row treated as new (an order-based shortcut) → M15 catches it', JSON.stringify(p.stale) !== JSON.stringify(uni(marx, lgb)), true);
  p = run(plant("var some = (now && known) ? _mvMakersSince(now, known) : null;", "var some = null;"), '3.21', [R21, R20, R19], HIST);
  T('P4 PLANTED: the old every-maker check → M1 catches it', JSON.stringify(p.stale) !== JSON.stringify(marx), true);
  p = run(plant("    if (now && known && some && some.length) {", "    if (false) {"), '3.22', HIST, [R22, ['3.22', '2026-11-27', 'a second 3.22, written minutes later', 'LGB G'], R21, R20, R19]);
  T('P5 PLANTED: a new row under the same number ignored → M10 catches it', JSON.stringify(p.stale) !== JSON.stringify(lgb), true);
  const t6 = TOOLS.replace(/(var _behind = await _rrMvToolBehind\('1\.73'\);\s*\n)\s*if \(_behind\) \{[^\n]*return; \}/, '$1    if (_behind) { say(\'stopped\'); }');
  T('P6 PLANTED: the 1.73 stop that no longer returns → T5 catches it', t6 !== TOOLS && writesGuarded(t6).length > 0, true);
  p = run(plant("  if (!now.some(function (x) { return seenFp[x.fp]; })) return null;\n", ""), '2.90', [['2.90', '2026-10-20', 'old', 'LGB G'], ['2.89', '2026-10-19', 'older', 'Marx O']], [R22, R21, R20]);   /* every visible row has D filled */
  T('P8 PLANTED: no "still in view" check → M20 catches it', JSON.stringify(p.stale) !== JSON.stringify(ALL), true);
  p = run(plant("var k = [0, 1, 2, 3].map(", "var k = [0, 1, 2].map("), '3.22', HIST, [['3.22', '2026-11-27', 'Marx O: 666 Var 3 type', 'Marx O | LGB G'], R21, R20, R19]);
  T('P9 PLANTED: the fingerprint leaves out "Tabs changed" → M21 catches it', JSON.stringify(p.stale) !== JSON.stringify(uni(marx, lgb)), true);
  const early = plant("  var why = '[master-version] ' + (seen || 'none') + ' → ' + v;", "  remember();\n  var why = '[master-version] ' + (seen || 'none') + ' → ' + v;");
  T('P10 PLANTED: the rows remembered BEFORE marking → F1 catches it', globalThis.__failing(early, /^lv_master_cache_ts_/).same, false);
  const r7 = AD.replace("'Master Version'!A2:D60", "'Master Version'!A2:C60");
  T('P7 PLANTED: reading A2:C60 (no column D) → R1 catches it', /'Master Version'!A2:D60/.test(grab(r7, 'async function _loadMasterVersion()')), false);

  console.log('\n' + (fail ? fail + ' FAILED, ' : '') + pass + ' passed' + (fail ? '' : ' — ALL GREEN'));
  process.exit(fail ? 1 : 0);
})();
