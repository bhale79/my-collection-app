// ══ tests/run_all_tests.js ═════════════════════════════════════════════════
//
// v0.9.1709 (Session 94). Pins for the two "always red" suites and for the
// runner that stops suites going red unnoticed.
//
// The story: filter_bar_tests.js was 2/35 red and import_core_tests.js 1/260
// red on every fresh clone, for days. Neither was an app bug.
//   - filter_bar: v0.9.1660 changed the search box ON PURPOSE (fixed ~30rem
//     box, clear × inside it) and the two pins still described the old look.
//   - import_core: its last section runs against Scott's real workbook, which
//     is rightly not in the repo — and a missing workbook FAILED the run.
// Both were invisible because `npm test` ran 15 suites of 57. tests/run-all.js
// now finds every suite by name; these pins keep all three fixes honest.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (extra ? '  -> ' + extra : '')); }
}
function section(t) { console.log('\n== ' + t + ' =='); }
const ROOT = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const runner = require('./run-all.js');

// ── the runner ────────────────────────────────────────────────────────────
section('run-all.js finds every suite instead of listing them');
const tiers = runner.discover();
ok('nothing in tests/ is unclassified (a test that runs nowhere is the bug)', tiers.unclassified.length === 0, tiers.unclassified.join(', '));
ok('the quick tier is the whole battery, not a hand-picked 15', tiers.quick.length >= 50, String(tiers.quick.length));
ok('…and includes the 3,929-pin photo-inbox suite, syntax-check, colours and the layout measurer',
   ['photo-inbox-tests.js', 'syntax-check.js', 'color-count.js', 'layout-check.js', 'silent_fixes_tests.js', 'filter_bar_tests.js', 'import_core_tests.js']
     .every(n => tiers.quick.includes(n)), '');
ok('the browser tier holds the slow real-Chromium gates (every guide-*.js, the photo viewer, the sw check)',
   tiers.browser.filter(n => /^guide-/.test(n)).length >= 10 && tiers.browser.includes('photo-viewer.js') && tiers.browser.includes('sw-nav-cache.js'), tiers.browser.join(', '));
ok('the audits are reports, never gates — the runner knows them by name and does not run them',
   ['button-audit.js', 'phone-audit.js', 'silent-audit.js', 'press-audit.js', 'update-color-budget.js'].every(n => tiers.audit.includes(n)) &&
   !tiers.quick.some(n => /audit/.test(n)) && !tiers.browser.some(n => /audit/.test(n)), '');
ok('classification is by file name: *_tests.js / *-tests.js → quick, guide-*.js → browser, a stray name → unclassified',
   runner.classify('anything_tests.js') === 'quick' && runner.classify('anything-tests.js') === 'quick' &&
   runner.classify('guide-new.js') === 'browser' && runner.classify('stray.js') === 'unclassified' &&
   runner.classify('run-all.js') === 'self' && runner.classify('notes.md') === 'other', '');
ok('tests/lib/ is skipped (helpers, not suites)', fs.existsSync(path.join(__dirname, 'lib')) && !tiers.quick.some(n => n === 'lib'), '');
const runnerSrc = rd('tests/run-all.js');
ok('a suite is green when it exits 0, red otherwise — no parsing of pass counts', /r\.code === 0 \? ' ok ' : 'RED '/.test(runnerSrc), '');
ok('a "N SKIPPED" verdict is surfaced, not swallowed', /\(\\d\+\) SKIPPED/.test(runnerSrc) && /skipped in ' \+ r\.name/.test(runnerSrc), '');
ok('an unclassified file turns the run red', /process\.exit\(red\.length \|\| tiers\.unclassified\.length \? 1 : 0\)/.test(runnerSrc), '');
ok('a hung suite is killed, not waited on forever', /child\.kill\('SIGKILL'\)/.test(runnerSrc) && /TIMEOUT_MS = \{ quick: \d+, browser: \d+ \}/.test(runnerSrc), '');
// suitetime (2026-12-13, [stated] Brad "Yes"): slow real-Chromium suites (up to 2:45 alone) were killed at 3 min under
// four-abreast load; the quick tier gives each suite 5 minutes. Pinned so it is not quietly cut back.
ok('the quick tier gives each suite 5 minutes (suites up to 2:45 alone were killed at 3 under load)', /TIMEOUT_MS = \{ quick: 300000, browser: 1800000 \}/.test(runnerSrc), '');
ok('the browser tier runs one Chromium at a time (four abreast starved each other into false reds) with half an hour each',
   /runPool\(browserItems, 1\)/.test(runnerSrc) && /browser: 1800000/.test(runnerSrc), '');
ok('the runner is importable without running (this file imports it)', /if \(require\.main === module\) main\(\);/.test(runnerSrc), '');

// ── a crashed suite is readable from the board (2026-10-03) ───────────────
// crop_preview_tests died once under four-abreast load with no FAIL line; the
// board showed "Node.js v22.22.0" and nothing else. The runner now keeps the
// five lines before the verdict (stack frames dropped, repo root trimmed) for
// a red suite with no FAIL line. Proved here against a REAL copy of the runner
// driving planted suites in a scratch folder: a throw, an unhandled rejection,
// a hang (the copy's quick timeout is cut to 1.5 s), a FAIL, and a green.
section('run-all.js — a red suite with no FAIL line shows the lines before its verdict');
ok('the runner keeps a tail: the lines before the verdict, frames dropped',
   /const tail = lines\.slice\(0, -1\)\.filter\(l => !\/\^\\s\+at\\s\/\.test\(l\)\)\.slice\(-5\)/.test(runnerSrc) && /fails, tail, out \}\)/.test(runnerSrc), '');
ok('…printed only when the suite is red AND has no FAIL line (FAIL lines keep their place)',
   /if \(r\.fails\.length\) r\.fails\.forEach/.test(runnerSrc) && /else if \(r\.tail\.length\)/.test(runnerSrc) && /no FAIL line — the last lines before the verdict:/.test(runnerSrc), '');
const os = require('os');
function plantedBattery(mutateRunner) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rr-runall-'));
  const dir = path.join(tmp, 'tests');
  fs.mkdirSync(dir);
  let src = runnerSrc.replace('const TIMEOUT_MS = { quick: 300000, browser: 1800000 };', 'const TIMEOUT_MS = { quick: 1500, browser: 1800000 };');
  if (src === runnerSrc) throw new Error('TIMEOUT_MS anchor not found in run-all.js');
  if (mutateRunner) src = mutateRunner(src);
  fs.writeFileSync(path.join(dir, 'run-all.js'), src);
  fs.writeFileSync(path.join(dir, 'planted_crash_tests.js'),
    "for (let i = 1; i <= 7; i++) console.log('  PASS  progress pin ' + i);\nthrow new Error('planted crash: the thing that went wrong');\n");
  fs.writeFileSync(path.join(dir, 'planted_reject_tests.js'),
    "console.log('  PASS  starting');\nPromise.reject(new TypeError('planted rejection: browser has been closed'));\nsetTimeout(function () {}, 50);\n");
  fs.writeFileSync(path.join(dir, 'planted_hang_tests.js'),
    "console.log('  PASS  before the hang 1');\nconsole.log('  PASS  before the hang 2');\nconsole.log('  PASS  before the hang 3');\nsetInterval(function () {}, 1000);\n");
  fs.writeFileSync(path.join(dir, 'planted_fail_tests.js'),
    "console.log('  PASS  one');\nconsole.log('  FAIL  two  -> planted failure');\nconsole.log('\\n  1 passed, 1 failed');\nprocess.exit(1);\n");
  fs.writeFileSync(path.join(dir, 'planted_green_tests.js'),
    "console.log('  PASS  one');\nconsole.log('\\n  1 passed, 0 failed');\n");
  return { tmp, runner: path.join(dir, 'run-all.js') };
}
// Split a scoreboard into rows: { name: { row, under: [lines printed beneath it] } }.
function board(out) {
  const rows = {};
  let cur = null;
  out.split('\n').forEach(l => {
    const m = l.match(/^  (RED | ok ) (\S+\.js)/);
    if (m) { cur = m[2]; rows[cur] = { row: l, under: [] }; }
    else if (cur && /^        /.test(l)) rows[cur].under.push(l);
    else cur = null;
  });
  return rows;
}
let battery = null;
try {
  battery = plantedBattery(null);
  const run = spawnSync(process.execPath, [battery.runner, '--serial'], { encoding: 'utf8', timeout: 60000 });
  const b = board(run.stdout || '');
  const crash = b['planted_crash_tests.js'] || { row: '', under: [] };
  ok('the whole planted battery ran and exited red (5 suites, 1 green, 4 red)', run.status === 1 && /5 suites: 1 green, 4 red/.test(run.stdout || ''), ((run.stdout || '').trim().split('\n').slice(-2).join(' | ')).slice(0, 120));
  ok('a throw: the row is RED and its verdict is still Node\'s version line (that is all the board used to show)', /^  RED /.test(crash.row) && /Node\.js v\d/.test(crash.row), crash.row);
  ok('…and beneath it, the header and the Error line — the crash is readable from the board',
     crash.under.some(l => /no FAIL line — the last lines before the verdict:/.test(l)) && crash.under.some(l => /\| Error: planted crash: the thing that went wrong/.test(l)), crash.under.join(' / ').slice(0, 200));
  ok('…five lines at most, the last progress pin among them, no stack frames',
     crash.under.length === 6 && crash.under.some(l => /\|   PASS  progress pin 7/.test(l)) && !crash.under.some(l => /^\s+\|\s+at /.test(l)), String(crash.under.length));
  ok('…and the scratch root is trimmed off the path, so the line reads tests/<file>:<line>',
     crash.under.some(l => /\| tests\/planted_crash_tests\.js:2$/.test(l) || /\| tests\\planted_crash_tests\.js:2$/.test(l)) && !crash.under.some(l => l.includes(battery.tmp)), crash.under.join(' / ').slice(0, 200));
  const rej = b['planted_reject_tests.js'] || { row: '', under: [] };
  ok('an unhandled rejection: RED, and the TypeError line is on the board', /^  RED /.test(rej.row) && rej.under.some(l => /\| TypeError: planted rejection: browser has been closed/.test(l)), rej.under.join(' / ').slice(0, 200));
  const hang = b['planted_hang_tests.js'] || { row: '', under: [] };
  ok('a hang: killed at the (shortened) timeout, verdict says so', /^  RED /.test(hang.row) && /run-all: killed after 1\.5s/.test(hang.row), hang.row);
  ok('…and the three lines it printed before hanging are on the board — what it was doing when it died',
     hang.under.length === 4 && [1, 2, 3].every(n => hang.under.some(l => l.includes('|   PASS  before the hang ' + n))), hang.under.join(' / ').slice(0, 200));
  const failRow = b['planted_fail_tests.js'] || { row: '', under: [] };
  ok('a suite with FAIL lines keeps them, and gets NO tail (the FAIL lines are the diagnosis)',
     /^  RED /.test(failRow.row) && failRow.under.length === 1 && /FAIL  two  -> planted failure/.test(failRow.under[0]), failRow.under.join(' / ').slice(0, 200));
  const green = b['planted_green_tests.js'] || { row: '', under: [] };
  ok('a green suite shows nothing beneath its row', /^   ok  planted_green_tests\.js/.test(green.row) && green.under.length === 0, green.row + ' / ' + green.under.length);
} catch (e) {
  ok('planted battery ran', false, String(e && e.message || e));
} finally {
  if (battery) fs.rmSync(battery.tmp, { recursive: true, force: true });
}
// PLANTED: the runner WITHOUT the tail print → the Error line is gone from the board (the pins above can fail).
let planted = null;
try {
  planted = plantedBattery(src => {
    const cut = src.replace(/else if \(r\.tail\.length\) \{[\s\S]*?\n        \}\n/, '');
    if (cut === src) throw new Error('tail-print anchor not found in run-all.js');
    return cut;
  });
  const run = spawnSync(process.execPath, [planted.runner, '--serial', '--only', 'planted_crash'], { encoding: 'utf8', timeout: 60000 });
  const crash = board(run.stdout || '')['planted_crash_tests.js'] || { row: '', under: [] };
  ok('PLANTED: the old runner shows "Node.js v…" and nothing else for the same crash (caught)', /Node\.js v\d/.test(crash.row) && crash.under.length === 0, crash.under.join(' / ').slice(0, 120));
} catch (e) {
  ok('PLANTED: battery ran', false, String(e && e.message || e));
} finally {
  if (planted) fs.rmSync(planted.tmp, { recursive: true, force: true });
}

section('npm test is the runner');
const pkg = JSON.parse(rd('package.json'));
ok('`npm test` runs tests/run-all.js — not a hand-written chain that forgets suites', pkg.scripts.test === 'node tests/run-all.js', pkg.scripts.test);
ok('`npm run test:browser` and `test:all` exist for the slow tier', pkg.scripts['test:browser'] === 'node tests/run-all.js --browser' && pkg.scripts['test:all'] === 'node tests/run-all.js --all', '');
ok('exceljs is a devDependency (the import fixture pins read a real .xlsx)', !!(pkg.devDependencies && pkg.devDependencies.exceljs), '');
ok('acorn is still there for the silent audit', !!(pkg.devDependencies && pkg.devDependencies.acorn), '');

// ── import_core: skip, loudly, when the fixture is not here ──────────────
section('import_core_tests.js — a missing fixture is a loud SKIP, never a silent pass or a permanent red');
const imp = rd('tests/import_core_tests.js');
ok('the fixture path can come from argv[2], RR_IMPORT_FIXTURE, or the repo root',
   /process\.argv\[2\] \|\| process\.env\.RR_IMPORT_FIXTURE \|\| path\.join\(__dirname, '\.\.', 'Scott_Inventory_TEST_FIXTURE\.xlsx'\)/.test(imp), '');
ok('the suite says where the fixture lives (Brad\'s PC), so the next session can find it',
   /FIXTURE_HOME = 'C:\\\\Users\\\\Brad\\\\Documents\\\\TheRailRoster\\\\TheRailRoster\\\\Scott_Inventory_TEST_FIXTURE\.xlsx'/.test(imp), '');
ok('a missing fixture prints SKIP with the count and the home, and does not count as a failure',
   /skipped = FIXTURE_PINS;/.test(imp) && /console\.log\('SKIP  ' \+ FIXTURE_PINS \+ ' fixture pins/.test(imp) && !/ok\('FIXTURE PRESENT/.test(imp), '');
const sectionSrc = imp.slice(imp.indexOf('async function fixtureTests()'));
const fixturePinsInSource = (sectionSrc.match(/^\s*ok\('fixture/mg) || []).length;
const declared = +(imp.match(/const FIXTURE_PINS = (\d+);/) || [])[1];
ok('FIXTURE_PINS matches the pins actually in the section (' + fixturePinsInSource + ')', declared === fixturePinsInSource, declared + ' declared');
ok('…and the suite checks that itself whenever the fixture runs', /ran === FIXTURE_PINS/.test(imp), '');
ok('the exit code still follows failures only', /process\.exit\(fail === 0 \? 0 : 1\);/.test(imp), '');
ok('a thrown fixture section is a FAIL, not a hang', /fixture section threw/.test(imp), '');
// Prove it by running the suite with the fixture deliberately absent.
const noFixture = spawnSync(process.execPath, [path.join(__dirname, 'import_core_tests.js'), path.join(__dirname, 'definitely-not-here.xlsx')], { encoding: 'utf8' });
const lastLine = (noFixture.stdout || '').trim().split('\n').pop() || '';
ok('run without the fixture: exit 0, verdict says "18 SKIPPED" and names the home', noFixture.status === 0 && /18 SKIPPED/.test(lastLine) && /Scott_Inventory_TEST_FIXTURE\.xlsx/.test(lastLine), lastLine.slice(0, 100));
ok('…and still ran every unit pin (259)', /GREEN \(259\)/.test(lastLine), lastLine.slice(0, 60));

// ── filter_bar: the pins describe the v1660 search box, not the v1546 one ─
section('filter_bar_tests.js — pins re-argued to the v1660 search box');
const fb = rd('tests/filter_bar_tests.js');
const idx = rd('app/index.html');
ok('the stale "grows into the spare space" pin is gone', !/grows into the spare space/.test(fb), '');
ok('the wrap is pinned as a fixed ~30rem box that can shrink (what index.html actually says)',
   /flex:0 1 30rem;min-width:220px;max-width:100%/.test(fb) && /id="browse-search-wrap"[^>]*flex:0 1 30rem;min-width:220px;max-width:100%/.test(idx), '');
ok('the clear × is pinned as inline-flex (inside the box), not block (below it)',
   /'inline-flex' : 'none'/.test(fb) && /e\.target\.value \? 'inline-flex' : 'none'/.test(rd('app/browse.js')), '');
ok('each re-argued pin says why (v1660) so nobody "fixes" it back', (fb.match(/v0\.9\.1660|v1660/g) || []).length >= 3, '');
const fbRun = spawnSync(process.execPath, [path.join(__dirname, 'filter_bar_tests.js')], { encoding: 'utf8' });
ok('filter_bar_tests.js is green', fbRun.status === 0, ((fbRun.stdout || '').trim().split('\n').pop() || '').slice(0, 80));

section('--fast: the release gate (2026-10-19)');
ok('a suite that opens a real browser is known by its own source (report_builder_1985_tests uses playwright)',
   runner.usesBrowser('report_builder_1985_tests.js') === true, '');
ok('…and one that does not is not (syntax-check.js)', runner.usesBrowser('syntax-check.js') === false, '');
ok('a jsdom whole-page suite counts too (photo-inbox-tests, 80+ s)', runner.usesBrowser('photo-inbox-tests.js') === true, '');
const fastOut = spawnSync(process.execPath, [path.join(__dirname, 'run-all.js'), '--fast', '--only', 'report_builder_1985'], { encoding: 'utf8' });
ok('--fast leaves a browser suite for the overnight run (0 run, 1 left)',
   /run-all — 0 suites/.test(fastOut.stdout || '') && /left for the overnight run \(whole-page suites, --fast\): 1/.test(fastOut.stdout || ''), (fastOut.stdout || '').slice(0, 300));
const fastSyn = spawnSync(process.execPath, [path.join(__dirname, 'run-all.js'), '--fast', '--only', 'syntax-check'], { encoding: 'utf8' });
ok('--fast still runs a suite that needs no browser (syntax-check)', /run-all — 1 suite/.test(fastSyn.stdout || '') && fastSyn.status === 0, (fastSyn.stdout || '').slice(0, 300));

section('--gate: the ship gate skips planted proofs only for unchanged suites (2026-11-29)');
{
  const ra = rd('tests/run-all.js');
  ok('--gate is a whole run: tier "gate" only with quick + browser and no --only',
     runner.receiptTier({ gate: true, quick: true, browser: true }) === 'gate' &&
     runner.receiptTier({ gate: true, quick: true, browser: true, only: 'x' }) === 'partial' &&
     runner.receiptTier({ quick: true, browser: true }) === 'full+browser', '');
  ok('a suite the gate skips gets RR_PLANTS=off; every other suite runs with it removed',
     /if \(PLANTS_OFF\.has\(name\)\) env\.RR_PLANTS = 'off'; else delete env\.RR_PLANTS;/.test(ra), '');
  ok('only an UNCHANGED suite is put on the skip list; git failing = no suite skipped',
     /if \(ch && !ch\.has\(i\.name\)\) PLANTS_OFF\.add\(i\.name\); else plantsRanFor\.push\(i\.name\);/.test(ra), '');
  ok('a changed helper under tests/lib/ means every suite runs its planted proofs',
     /if \(all\.some\(x => \/\^tests\\\/lib\\\/\/\.test\(x\)\)\) return null;/.test(ra), '');
  ok('the receipt names the suites that ran their planted proofs, and every suite\'s seconds',
     /plants: o\.gate \? \{ mode: 'gate', ran_for:/.test(ra) && /seconds: o\.results\.reduce/.test(ra), '');
  const P = require('./lib/plants.js');
  const was = process.env.RR_PLANTS;
  delete process.env.RR_PLANTS; const on1 = P.plantsOn();
  process.env.RR_PLANTS = 'off'; const on2 = P.plantsOn();
  if (was === undefined) delete process.env.RR_PLANTS; else process.env.RR_PLANTS = was;
  ok('tests/lib/plants.js: proofs ON unless the runner says off', on1 === true && on2 === false, on1 + ' ' + on2);
  // the planted-offender check for this section: a runner that never sets RR_PLANTS would pass none of the above
  const planted = ra.replace("if (PLANTS_OFF.has(name)) env.RR_PLANTS = 'off'; else delete env.RR_PLANTS;", '');
  ok('PLANTED: a runner that never tells a suite to skip is caught by the env pin',
     !/if \(PLANTS_OFF\.has\(name\)\) env\.RR_PLANTS = 'off'; else delete env\.RR_PLANTS;/.test(planted), '');
  // a suite that skips must say so on the board (never silent)
  const sk = require('child_process').spawnSync(process.execPath, ['-e', "require('./tests/lib/plants').plantsSkipped(3)"], { cwd: ROOT, encoding: 'utf8' });
  ok('a skipped planted section prints "N SKIPPED (planted proofs run nightly" for the board', /3 SKIPPED \(planted proofs run nightly/.test(sk.stdout), sk.stdout);
}

// ── RE-CHECK ALONE (2026-11-30, flakerecheck) ─────────────────────────────
// PLAN_2026-11-29_LONE_FLAKE_RERUN.md. Proved against a REAL copy of the runner
// in a throwaway git repo (origin/main = the first commit), driving planted
// suites whose verdict follows a pattern per run: "FP" = red the first time,
// green after; "FPF" = red, green, red. Every rule of the re-check is tried, and
// three planted runners (rules cut out) prove the pins can fail.
section('re-check alone: a red suite untouched by this tree is run again alone, 3×');
{
  const R = runner.RECHECK;
  ok('the limits are 2 red suites and 3 alone runs', R && R.maxRed === 2 && R.aloneRuns === 3, JSON.stringify(R));
  const CH = (suites, app) => ({ suites: new Set(suites || []), app: app || [] });
  const P = (o) => runner.recheckPlan(Object.assign({ whole: true, unclassified: 0, changed: CH(), namesApp: {} }, o));
  const p1 = P({ red: ['a_tests.js'] });
  ok('recheckPlan: one red, untouched, whole run → re-checked', p1.ran === true && p1.names.join() === 'a_tests.js', JSON.stringify(p1));
  ok('recheckPlan: 3 red → nothing re-checked', P({ red: ['a', 'b', 'c'] }).ran === false && /more than 2/.test(P({ red: ['a', 'b', 'c'] }).why), '');
  ok('recheckPlan: no receipt / --only / --fast (whole false) → nothing re-checked', P({ red: ['a'], whole: false }).ran === false, '');
  ok('recheckPlan: git can\'t say / a test helper or fixture changed (changed = null) → nothing re-checked', P({ red: ['a'], changed: null }).ran === false, '');
  ok('recheckPlan: an unclassified file → nothing re-checked', P({ red: ['a'], unclassified: 1 }).ran === false, '');
  const p2 = P({ red: ['a', 'b'], changed: CH(['b']) });
  ok('recheckPlan: a red suite this tree changes is kept red; the other is re-checked', p2.ran === true && p2.names.join() === 'a' && p2.kept.map(k => k.name).join() === 'b', JSON.stringify(p2));
  ok('recheckPlan: every red suite changed here → nothing re-checked', P({ red: ['b'], changed: CH(['b']) }).ran === false, '');
  const p3 = P({ red: [{ name: 'guide-x.js', tier: 'browser' }] });
  ok('recheckPlan: a BROWSER-tier red is never re-checked (it already ran alone)', p3.ran === false && /browser tier/.test(p3.why), JSON.stringify(p3));
  const p4 = P({ red: ['a_tests.js'], namesApp: { 'a_tests.js': ['zz-pretend-app.js'] } });
  ok('recheckPlan: a red suite that names an app file this tree changes is kept red', p4.ran === false && /names zz-pretend-app\.js/.test(p4.why), JSON.stringify(p4));
  ok('namesChangedApp: finds a changed app file the suite names; a trio file counts unless its change is version-only',
     runner.namesChangedApp("require('../app/zz-pretend-app.js'); load('index.html'); 'config.js' 'sw.js'", ['app/zz-pretend-app.js', 'app/config.js', 'app/sw.js', 'app/index.html', 'app/browse.js'],
                            ['app/sw.js', 'app/index.html']).join() === 'zz-pretend-app.js,config.js', '');
  ok('stripVersion: blanks APP_VERSION, CACHE_NAME and ?v= stamps — and nothing else',
     runner.stripVersion("const APP_VERSION = 'v0.9.2';\nconst CACHE_NAME = 'mca-v12';\n<script src=\"a.js?v=2\">") === runner.stripVersion("const APP_VERSION = 'v0.9.3';\nconst CACHE_NAME = 'mca-v13';\n<script src=\"a.js?v=3\">") &&
     runner.stripVersion("const APP_VERSION = 'v0.9.2'; const T = 5;") !== runner.stripVersion("const APP_VERSION = 'v0.9.3'; const T = 6;"), '');
}
// pat may be "FP" or "FP|<extra source text>" (e.g. a comment naming an app file).
const FLAKY_SRC = (name, patx) => { const pat = patx.split('|')[0], extra = patx.split('|')[1] || ''; return (extra ? '// ' + extra + '\n' : '') +
  "const fs = require('fs'), path = require('path');\n" +
  "const f = path.join(__dirname, '..', '..', 'state', '" + name + "');\n" +
  "let n = 0; try { n = +fs.readFileSync(f, 'utf8'); } catch (e) {}\n" +
  "n++; fs.writeFileSync(f, String(n));\n" +
  "const pat = '" + pat + "'; const c = pat[Math.min(n, pat.length) - 1];\n" +
  "if (c === 'F') { console.log('  FAIL  planted flake, run ' + n); console.log('\\n  0 passed, 1 failed'); process.exit(1); }\n" +
  "console.log('  PASS  run ' + n); console.log('\\n  1 passed, 0 failed');\n"; };
// suites: { 'x_tests.js': 'FP', … }. opts.modify: suite names edited AFTER the origin/main commit;
// opts.addNew: { name: pat } added after it (untracked); opts.lib: change a tests/lib helper after it;
// opts.fixture: add tests/fixtures/f.json after it; opts.app: app files (zz-pretend-app.js, config.js) edited after it.
function gitBattery(suites, opts, mutateRunner) {
  opts = opts || {};
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rr-recheck-'));
  const repo = path.join(tmp, 'repo');
  fs.mkdirSync(path.join(repo, 'tests', 'lib'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'app'));
  fs.mkdirSync(path.join(tmp, 'state'));
  fs.writeFileSync(path.join(repo, 'app', 'config.js'), "const APP_VERSION = 'v0.0.1';\n");
  fs.writeFileSync(path.join(repo, 'app', 'zz-pretend-app.js'), "// pretend\n");
  fs.writeFileSync(path.join(repo, 'tests', 'lib', 'helper.js'), (opts.helperNames ? '// loads ../../app/' + opts.helperNames + '\n' : '') +
    (opts.helperUsageLine ? "// usage: require('./lib/helper.js')\n" : '') + 'module.exports = 1;\n');
  if (opts.topHelper) fs.writeFileSync(path.join(repo, 'tests', 'silent-audit.js'), 'module.exports = 2;\n');
  let src = runnerSrc.replace('const TIMEOUT_MS = { quick: 300000, browser: 1800000 };', 'const TIMEOUT_MS = { quick: 15000, browser: 1800000 };');
  if (src === runnerSrc) throw new Error('TIMEOUT_MS anchor not found in run-all.js');
  if (mutateRunner) src = mutateRunner(src);
  fs.writeFileSync(path.join(repo, 'tests', 'run-all.js'), src);
  Object.keys(suites).forEach(n => fs.writeFileSync(path.join(repo, 'tests', n), FLAKY_SRC(n, suites[n])));
  const git = args => {
    const r = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false'].concat(args), { cwd: repo, encoding: 'utf8' });
    if (r.status !== 0) throw new Error('git ' + args.join(' ') + ': ' + (r.stderr || '').slice(0, 200));
  };
  git(['init', '-q']); git(['add', '-A']); git(['commit', '-q', '-m', 'base']);
  git(['update-ref', 'refs/remotes/origin/main', 'HEAD']);
  fs.symlinkSync(path.join(tmp, 'state'), path.join(repo, 'node_modules'));   // untracked, as in every cloud copy — never a release change
  (opts.modify || []).forEach(n => fs.appendFileSync(path.join(repo, 'tests', n), '// edited by this release\n'));
  Object.keys(opts.addNew || {}).forEach(n => fs.writeFileSync(path.join(repo, 'tests', n), FLAKY_SRC(n, opts.addNew[n])));
  if (opts.lib) fs.appendFileSync(path.join(repo, 'tests', 'lib', 'helper.js'), '// helper edited\n');
  if (opts.fixture) { fs.mkdirSync(path.join(repo, 'tests', 'fixtures')); fs.writeFileSync(path.join(repo, 'tests', 'fixtures', 'f.json'), '{}\n'); }
  (opts.app || []).forEach(n => fs.appendFileSync(path.join(repo, 'app', n), '// edited by this release\n'));
  if (opts.bump) fs.writeFileSync(path.join(repo, 'app', 'config.js'), "const APP_VERSION = 'v0.0.2';\n");
  if (opts.runnerEdit) fs.appendFileSync(path.join(repo, 'tests', 'run-all.js'), '// runner edited by this release\n');
  if (opts.tools) { fs.mkdirSync(path.join(repo, 'tools')); fs.writeFileSync(path.join(repo, 'tools', 'audit.js'), '// a tool\n'); }
  if (opts.editTopHelper) fs.appendFileSync(path.join(repo, 'tests', 'silent-audit.js'), '// helper edited by this release\n');
  return { tmp, repo, runner: path.join(repo, 'tests', 'run-all.js'), receipt: path.join(tmp, 'r.json') };
}
function runBattery(b, extra) {
  const noReceipt = (extra || []).indexOf('--no-receipt') >= 0;
  const args = noReceipt ? ['--serial'].concat(extra.filter(x => x !== '--no-receipt')) : ['--serial', '--receipt', b.receipt].concat(extra || []);
  const run = spawnSync(process.execPath, [b.runner].concat(args), { encoding: 'utf8', timeout: 90000 });
  let rec = null;
  try { rec = JSON.parse(fs.readFileSync(b.receipt, 'utf8')); } catch (e) {}
  return { status: run.status, out: run.stdout || '', rec };
}
function scenario(label, suites, opts, extra, mutateRunner) {
  let b = null;
  try { b = gitBattery(suites, opts, mutateRunner); return runBattery(b, extra); }
  catch (e) { ok(label + ': battery ran', false, String(e && e.message || e)); return { status: null, out: '', rec: null }; }
  finally { if (b) fs.rmSync(b.tmp, { recursive: true, force: true }); }
}
{
  // A — red once under load, green alone 3× → recovered, the run and the receipt pass
  const a = scenario('A', { 'flaky_tests.js': 'FP', 'steady_tests.js': 'P' });
  const ra = a.rec || {};
  ok('A: a suite red in the full run and green alone 3× → the run exits 0', a.status === 0, a.out.split('\n').slice(-6).join(' | ').slice(0, 300));
  ok('A: the board says so — the full-run line still shows the red, then the three alone runs, the after-line and RECOVERED ALONE',
     /2 suites: 1 green, 1 red/.test(a.out) && (a.out.match(/alone [123]\/3 {2}ok {2}flaky_tests\.js/g) || []).length === 3 &&
     /after the re-check: 2 suites: 2 green, 0 red \(1 recovered alone\)/.test(a.out) &&
     /RECOVERED ALONE .*: flaky_tests\.js/.test(a.out) && !/^RED: /m.test(a.out), a.out.slice(-500));
  ok('A: the receipt PASSED, red is empty, first_run_red and recovered name the suite',
     ra.passed === true && Array.isArray(ra.red) && ra.red.length === 0 && (ra.first_run_red || []).join() === 'flaky_tests.js' &&
     (ra.recovered || []).length === 1 && ra.recovered[0].name === 'flaky_tests.js' && ra.recovered[0].tier === 'quick', JSON.stringify({ p: ra.passed, red: ra.red, f: ra.first_run_red }));
  const rv = (ra.recovered || [])[0] || {};
  ok('A: the recovered entry keeps the full-run FAIL line and all 3 alone runs (each code 0)',
     /FAIL  planted flake, run 1/.test(((rv.full_run || {}).fails || []).join()) && (rv.alone || []).length === 3 && (rv.alone || []).every(x => x.code === 0), JSON.stringify(rv).slice(0, 300));
  ok('A: the receipt records the re-check rule it ran under', ra.recheck && ra.recheck.ran === true && ra.recheck.max_red === 2 && ra.recheck.alone_runs === 3 && Array.isArray(ra.recheck.app_changed) && /^[0-9a-f]{40}$/.test(ra.recheck.base || ''), JSON.stringify(ra.recheck));

  // B — red, green, red: one red among the alone runs and it stays red
  const bb = scenario('B', { 'twice_tests.js': 'FPF' });
  ok('B: red in the full run, green then RED alone → still red, exit 1, receipt NOT passed, nothing recovered',
     bb.status === 1 && /alone 2\/3 RED  twice_tests\.js/.test(bb.out) && /^RED: twice_tests\.js/m.test(bb.out) &&
     bb.rec && bb.rec.passed === false && bb.rec.red.join() === 'twice_tests.js' && bb.rec.recovered.length === 0, bb.out.slice(-400));

  // C — a real failure: red alone the first time, and the re-check stops there
  const c = scenario('C', { 'broken_tests.js': 'F' });
  ok('C: always red → one alone run, still red, receipt NOT passed',
     c.status === 1 && /alone 1\/3 RED  broken_tests\.js/.test(c.out) && !/alone 2\/3/.test(c.out) && c.rec && c.rec.passed === false, c.out.slice(-400));

  // D — a suite this tree edits gets no second chance
  const d = scenario('D', { 'edited_tests.js': 'FP' }, { modify: ['edited_tests.js'] });
  ok('D: a red suite this tree EDITS is not re-checked — still red, receipt NOT passed',
     d.status === 1 && !/alone 1\/3/.test(d.out) && /re-check alone: not run — no red suite may be re-checked \(edited_tests\.js: this tree adds or changes it/.test(d.out) &&
     d.rec && d.rec.passed === false && d.rec.recheck.ran === false, d.out.slice(-400));
  const dn = scenario('D2', { 'steady_tests.js': 'P' }, { addNew: { 'brandnew_tests.js': 'FP' } });
  ok('D2: a red suite this tree ADDS (not in git yet) is not re-checked either',
     dn.status === 1 && !/alone 1\/3/.test(dn.out) && /brandnew_tests\.js: this tree adds or changes it/.test(dn.out) && dn.rec && dn.rec.passed === false, dn.out.slice(-400));

  // E — three red suites: something real; nothing is re-checked
  const e = scenario('E', { 'f1_tests.js': 'FP', 'f2_tests.js': 'FP', 'f3_tests.js': 'FP' });
  ok('E: 3 red (even 3 would-be flakes) → nothing re-checked, exit 1, receipt NOT passed',
     e.status === 1 && /re-check alone: not run — 3 suites red — more than 2/.test(e.out) && !/alone 1\/3/.test(e.out) && e.rec && e.rec.passed === false, e.out.slice(-400));

  // F — a changed tests/lib helper, or a changed test fixture, can make any suite flaky: nothing re-checked
  const f = scenario('F', { 'flaky_tests.js': 'FP' }, { lib: true });
  ok('F: a tests/lib helper changed → nothing re-checked, receipt NOT passed',
     f.status === 1 && /re-check alone: not run — git could not list .* or it changes a test helper or fixture/.test(f.out) && f.rec && f.rec.passed === false, f.out.slice(-400));
  const fx = scenario('F2', { 'flaky_tests.js': 'FP' }, { fixture: true });
  ok('F2: a NEW test fixture (tests/fixtures/f.json) → nothing re-checked, receipt NOT passed',
     fx.status === 1 && /it changes a test helper or fixture/.test(fx.out) && fx.rec && fx.rec.passed === false, fx.out.slice(-400));

  // G — --only is not a whole run; H — no --receipt (the nightly run) never re-checks
  const g = scenario('G', { 'flaky_tests.js': 'FP' }, null, ['--only', 'flaky']);
  ok('G: --only → nothing re-checked',
     g.status === 1 && /re-check alone: not run — not a whole run that writes a receipt/.test(g.out) && g.rec && g.rec.passed === false, g.out.slice(-400));
  const h = scenario('H', { 'flaky_tests.js': 'FP' }, null, ['--no-receipt']);
  ok('H: a whole run with NO --receipt (the nightly run) → nothing re-checked, the red stays on the board, exit 1',
     h.status === 1 && /re-check alone: not run — not a whole run that writes a receipt/.test(h.out) && /^RED: flaky_tests\.js/m.test(h.out) && !/alone 1\/3/.test(h.out), h.out.slice(-400));

  // J — app files this tree changes
  const j1 = scenario('J1', { 'pretend_tests.js': 'FP|reads ../app/zz-pretend-app.js' }, { app: ['zz-pretend-app.js'] });
  ok('J1: a red suite that names an app file this tree changes (zz-pretend-app.js) → not re-checked, receipt NOT passed',
     j1.status === 1 && /pretend_tests\.js: it names zz-pretend-app\.js, which this tree changes/.test(j1.out) && !/alone 1\/3/.test(j1.out) && j1.rec && j1.rec.passed === false, j1.out.slice(-400));
  const j2 = scenario('J2', { 'other_tests.js': 'FP|reads ../app/browse.js' }, { app: ['zz-pretend-app.js'] });
  ok('J2: the tree changes zz-pretend-app.js but the red suite names no changed file → re-checked and recovered; the receipt lists app/zz-pretend-app.js',
     j2.status === 0 && j2.rec && j2.rec.passed === true && (j2.rec.recheck.app_changed || []).join() === 'app/zz-pretend-app.js', j2.out.slice(-400));
  const j3 = scenario('J3', { 'cfg_tests.js': 'FP|reads ../app/config.js' }, { bump: true });
  ok('J3: config.js changed ONLY by its version number → a suite naming it is still re-checked and recovered',
     j3.status === 0 && j3.rec && j3.rec.passed === true && (j3.rec.recheck.version_only || []).join() === 'app/config.js', j3.out.slice(-400));
  const j4 = scenario('J4', { 'cfg_tests.js': 'FP|reads ../app/config.js' }, { app: ['config.js'] });
  ok('J4: config.js changed by MORE than the version → a suite naming it is NOT re-checked, receipt NOT passed',
     j4.status === 1 && /cfg_tests\.js: it names config\.js, which this tree changes/.test(j4.out) && j4.rec && j4.rec.passed === false, j4.out.slice(-400));
  const j5 = scenario('J5', { 'page_tests.js': "FP|require('./lib/helper.js')" }, { app: ['zz-pretend-app.js'], helperNames: 'zz-pretend-app.js' });
  ok('J5: the suite reaches zz-pretend-app.js through a tests/lib helper it requires → NOT re-checked, receipt NOT passed',
     j5.status === 1 && /page_tests\.js: it names zz-pretend-app\.js/.test(j5.out) && j5.rec && j5.rec.passed === false, j5.out.slice(-400));
  const n1 = scenario('N1', { 'uses_audit_tests.js': "FP|require('./silent-audit.js')" }, { topHelper: true, editTopHelper: true });
  ok('N1: the suite requires a TOP-LEVEL test file (silent-audit.js) this tree changes → NOT re-checked, receipt NOT passed',
     n1.status === 1 && /uses_audit_tests\.js: it names tests\/silent-audit\.js/.test(n1.out) && n1.rec && n1.rec.passed === false, n1.out.slice(-400));
  const n2 = scenario('N2', { 'uses_audit_tests.js': "FP|require('./silent-audit.js')" }, { topHelper: true });
  ok('N2: the same suite when nothing it requires changed → recovered, and the receipt lists what it uses',
     n2.status === 0 && n2.rec && n2.rec.passed === true && (n2.rec.recovered[0].uses || []).join() === 'tests/uses_audit_tests.js,tests/silent-audit.js', n2.out.slice(-400));
  const n3 = scenario('N3', { 'page_tests.js': "FP|require('./lib/helper.js')" }, { helperUsageLine: true });
  ok('N3: a helper whose comment shows a require of a file that does not exist does not block the suite',
     n3.status === 0 && n3.rec && n3.rec.passed === true, n3.out.slice(-400));
  const t = scenario('T', { 'flaky_tests.js': 'FP' }, { tools: true });
  ok('T: this tree changes a file outside app/ and tests/ (tools/audit.js) → nothing re-checked, receipt NOT passed',
     t.status === 1 && /re-check alone: not run — git could not list/.test(t.out) && t.rec && t.rec.passed === false, t.out.slice(-400));
  const m = scenario('M', { 'flaky_tests.js': 'FP' }, { runnerEdit: true });
  ok('M: this tree changes the runner itself (tests/run-all.js) → nothing re-checked, receipt NOT passed',
     m.status === 1 && /re-check alone: not run — git could not list/.test(m.out) && m.rec && m.rec.passed === false, m.out.slice(-400));

  // K — a browser-tier red is never re-checked
  const k = scenario('K', { 'guide-flaky.js': 'FP' }, null, ['--all']);
  ok('K: a browser-tier suite red → not re-checked (it already ran alone), receipt NOT passed',
     k.status === 1 && /guide-flaky\.js: browser tier/.test(k.out) && !/alone 1\/3/.test(k.out) && k.rec && k.rec.passed === false, k.out.slice(-400));

  // PLANTED offenders — each cuts one rule out of a copy of the runner; the scenario that guards it must change
  const cut = (src, from, to, what) => { const s = src.replace(from, to); if (s === src) throw new Error(what + ' anchor not found in run-all.js'); return s; };
  const pe = scenario('PLANTED E', { 'f1_tests.js': 'FP', 'f2_tests.js': 'FP', 'f3_tests.js': 'FP' }, null, null,
    src => cut(src, "if (red.length > RECHECK.maxRed) return no(", "if (false) return no(", 'maxRed'));
  ok('PLANTED: a runner without the 2-red limit recovers all 3 (the E pin can fail)', pe.status === 0 && pe.rec && pe.rec.passed === true, pe.out.slice(-300));
  const pb = scenario('PLANTED B', { 'twice_tests.js': 'FPF' }, null, null,
    src => cut(cut(src, "if (r.code !== 0) { (r.fails.length ? r.fails : r.tail)", "if (false) { (r.fails.length ? r.fails : r.tail)", 'stop-at-red'),
      'alone.length === RECHECK.aloneRuns && alone.every(a => a.code === 0)', 'alone.some(a => a.code === 0)', 'all-three-green'));
  ok('PLANTED: a runner that counts ONE green alone run as enough recovers FPF (the B pin can fail)', pb.status === 0 && pb.rec && pb.rec.passed === true, pb.out.slice(-300));
  const pd = scenario('PLANTED D', { 'edited_tests.js': 'FP' }, { modify: ['edited_tests.js'] }, null,
    src => cut(src, "else if (o.changed.suites.has(r.name)) kept.push(", "else if (false) kept.push(", 'changed-suite'));
  ok('PLANTED: a runner that re-checks a suite this tree edits recovers it (the D pin can fail)', pd.status === 0 && pd.rec && pd.rec.passed === true, pd.out.slice(-300));
  const pf = scenario('PLANTED F2', { 'flaky_tests.js': 'FP' }, { fixture: true }, null,
    src => cut(src, "if (tests.some(x => !/^tests\\/[^/]+\\.(js|md)$/.test(x))) return null;", '', 'fixture-rule'));
  ok('PLANTED: a runner that ignores a changed fixture recovers the suite (the F2 pin can fail)', pf.status === 0 && pf.rec && pf.rec.passed === true, pf.out.slice(-300));
  const pj = scenario('PLANTED J1', { 'pretend_tests.js': 'FP|reads ../app/zz-pretend-app.js' }, { app: ['zz-pretend-app.js'] }, null,
    src => cut(src, "else if (hits.length) kept.push(", "else if (false) kept.push(", 'names-app'));
  ok('PLANTED: a runner that ignores the app files a suite names recovers it (the J1 pin can fail)', pj.status === 0 && pj.rec && pj.rec.passed === true, pj.out.slice(-300));
  const pj4 = scenario('PLANTED J4', { 'cfg_tests.js': 'FP|reads ../app/config.js' }, { app: ['config.js'] }, null,
    src => cut(src, "versionOnly: app.filter(p => versionOnlyTrio(p, opt))", "versionOnly: app.filter(p => TRIO.indexOf(p) >= 0)", 'version-only'));
  ok('PLANTED: a runner that exempts the trio by name recovers a suite after a REAL config.js change (the J4 pin can fail)', pj4.status === 0 && pj4.rec && pj4.rec.passed === true, pj4.out.slice(-300));
  const pj5 = scenario('PLANTED J5', { 'page_tests.js': "FP|require('./lib/helper.js')" }, { app: ['zz-pretend-app.js'], helperNames: 'zz-pretend-app.js' }, null,
    src => cut(src, "if (p.indexOf(TESTS + path.sep) !== 0) continue;", 'continue;', 'helper-follow'));
  ok('PLANTED: a runner that reads only the suite file recovers a suite that loads zz-pretend-app.js through a helper (the J5 pin can fail)', pj5.status === 0 && pj5.rec && pj5.rec.passed === true, pj5.out.slice(-300));
  const pm = scenario('PLANTED M', { 'flaky_tests.js': 'FP' }, { runnerEdit: true }, null,
    src => cut(src, "if (tests.some(x => /\\.js$/.test(x) && classify(x.slice(6)) === 'self')) return null;", '', 'runner-changed'));
  ok('PLANTED: a runner that ignores a change to itself recovers the suite (the M pin can fail)', pm.status === 0 && pm.rec && pm.rec.passed === true, pm.out.slice(-300));
  const pn1 = scenario('PLANTED N1', { 'uses_audit_tests.js': "FP|require('./silent-audit.js')" }, { topHelper: true, editTopHelper: true }, null,
    src => cut(src, "if (p.indexOf(TESTS + path.sep) !== 0) continue;", "if (p.indexOf(path.join(TESTS, 'lib') + path.sep) !== 0) continue;", 'follow-tests'));
  ok('PLANTED: a runner that follows only tests/lib recovers a suite whose top-level helper changed (the N1 pin can fail)', pn1.status === 0 && pn1.rec && pn1.rec.passed === true, pn1.out.slice(-300));
  const pt = scenario('PLANTED T', { 'flaky_tests.js': 'FP' }, { tools: true }, null,
    src => cut(src, "if (all.some(x => !/^(app|tests)\\//.test(x))) return null;", '', 'outside-app-tests'));
  ok('PLANTED: a runner that ignores a tools/ change recovers the suite (the T pin can fail)', pt.status === 0 && pt.rec && pt.rec.passed === true, pt.out.slice(-300));
  const pk = scenario('PLANTED K', { 'guide-flaky.js': 'FP' }, null, ['--all'],
    src => cut(src, "if (r.tier !== 'quick') kept.push(", "if (false) kept.push(", 'tier'));
  ok('PLANTED: a runner that re-checks the browser tier recovers it (the K pin can fail)', pk.status === 0 && pk.rec && pk.rec.passed === true, pk.out.slice(-300));
  const ph = scenario('PLANTED H', { 'flaky_tests.js': 'FP' }, null, ['--no-receipt'],
    src => cut(src, "const changedRC = firstRed.length && receiptFile ? changedForRecheck() : null;", "const changedRC = firstRed.length ? changedForRecheck() : null;", 'receipt-only-1')
             .replace("whole: !!receiptFile && !only && !fast,", "whole: !only && !fast,"));
  ok('PLANTED: a runner that re-checks without a receipt hides the nightly red (the H pin can fail)', ph.status === 0 && !/^RED: /m.test(ph.out), ph.out.slice(-300));
}

section('README tells the next session');
const readme = rd('tests/README.md');
ok('the README opens with how to run everything', /^# The test battery\n\n## Run everything/.test(readme), '');
ok('…and where the import fixture lives', /Scott_Inventory_TEST_FIXTURE\.xlsx/.test(readme) && /RR_IMPORT_FIXTURE/.test(readme), '');

console.log('\n  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
