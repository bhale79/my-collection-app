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
     /plants: \(o\.gate \|\| o\.ship\) \? \{ mode: 'gate', ran_for:/.test(ra) && /seconds: o\.results\.reduce/.test(ra), '');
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
  const p4 = P({ red: ['a_tests.js'], namesApp: { 'a_tests.js': ['tests/lib/helper.js'] } });
  ok('recheckPlan: a red suite whose chain holds a test file this tree changes is kept red', p4.ran === false && /requires tests\/lib\/helper\.js/.test(p4.why), JSON.stringify(p4));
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
  Object.keys(opts.appBase || {}).forEach(n => fs.writeFileSync(path.join(repo, 'app', n), opts.appBase[n]));
  if (opts.coreFiles) fs.writeFileSync(path.join(repo, 'tests', 'lib', 'core-files.json'), JSON.stringify({ core: opts.coreFiles, mutable: [] }));
  if (opts.smoke) fs.writeFileSync(path.join(repo, 'tests', 'lib', 'core-smoke.json'), JSON.stringify({ smoke: opts.smoke }));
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
  Object.keys(opts.appNew || {}).forEach(n => fs.writeFileSync(path.join(repo, 'app', n), opts.appNew[n]));
  if (opts.runnerEdit) fs.appendFileSync(path.join(repo, 'tests', 'run-all.js'), '// runner edited by this release\n');
  if (opts.tools) { fs.mkdirSync(path.join(repo, 'tools')); fs.writeFileSync(path.join(repo, 'tools', 'audit.js'), '// a tool\n'); }
  if (opts.editTopHelper) fs.appendFileSync(path.join(repo, 'tests', 'silent-audit.js'), '// helper edited by this release\n');
  return { tmp, repo, runner: path.join(repo, 'tests', 'run-all.js'), receipt: path.join(tmp, 'r.json') };
}
function runBattery(b, extra) {
  const noReceipt = (extra || []).indexOf('--no-receipt') >= 0;
  const args = noReceipt ? ['--serial'].concat(extra.filter(x => x !== '--no-receipt')) : ['--serial', '--receipt', b.receipt].concat(extra || []);
  // fastgate: the copy finds acorn the way the real runner does — ADDED to NODE_PATH, never replacing it (rules_testing)
  const env = Object.assign({}, process.env, { NODE_PATH: [process.env.NODE_PATH, path.join(ROOT, 'node_modules')].filter(Boolean).join(path.delimiter) });
  const run = spawnSync(process.execPath, [b.runner].concat(args), { encoding: 'utf8', timeout: 90000, env });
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
  // fastgate (2026-12-22; [stated] Brad "Yes" to PLAN_2026-12-22_FAST_RELEASE_GATE.md): naming a changed APP file no longer
  // keeps a red suite from its re-check alone (kw_book_tests cost wanthand v0.9.2236 an hour that way). Was: not re-checked.
  ok('J1: a red suite that names an app file this tree changes (zz-pretend-app.js) → re-checked alone and recovered (fastgate)',
     j1.status === 0 && (j1.out.match(/alone [123]\/3 {2}ok {2}pretend_tests\.js/g) || []).length === 3 && j1.rec && j1.rec.passed === true &&
     (j1.rec.recheck.app_changed || []).join() === 'app/zz-pretend-app.js', j1.out.slice(-400));
  const j2 = scenario('J2', { 'other_tests.js': 'FP|reads ../app/browse.js' }, { app: ['zz-pretend-app.js'] });
  ok('J2: the tree changes zz-pretend-app.js but the red suite names no changed file → re-checked and recovered; the receipt lists app/zz-pretend-app.js',
     j2.status === 0 && j2.rec && j2.rec.passed === true && (j2.rec.recheck.app_changed || []).join() === 'app/zz-pretend-app.js', j2.out.slice(-400));
  const j3 = scenario('J3', { 'cfg_tests.js': 'FP|reads ../app/config.js' }, { bump: true });
  ok('J3: config.js changed ONLY by its version number → a suite naming it is still re-checked and recovered',
     j3.status === 0 && j3.rec && j3.rec.passed === true && (j3.rec.recheck.version_only || []).join() === 'app/config.js', j3.out.slice(-400));
  const j4 = scenario('J4', { 'cfg_tests.js': 'FP|reads ../app/config.js' }, { app: ['config.js'] });
  ok('J4: config.js changed by MORE than the version → a suite naming it is re-checked too, and recovered (fastgate)',
     j4.status === 0 && j4.rec && j4.rec.passed === true && (j4.rec.recheck.app_changed || []).indexOf('app/config.js') >= 0, j4.out.slice(-400));
  const j5 = scenario('J5', { 'page_tests.js': "FP|require('./lib/helper.js')" }, { app: ['zz-pretend-app.js'], helperNames: 'zz-pretend-app.js' });
  ok('J5: the suite reaches zz-pretend-app.js through an UNCHANGED tests/lib helper → re-checked and recovered (fastgate)',
     j5.status === 0 && j5.rec && j5.rec.passed === true, j5.out.slice(-400));
  const n1 = scenario('N1', { 'uses_audit_tests.js': "FP|require('./silent-audit.js')" }, { topHelper: true, editTopHelper: true });
  ok('N1: the suite requires a TOP-LEVEL test file (silent-audit.js) this tree changes → NOT re-checked, receipt NOT passed',
     n1.status === 1 && /uses_audit_tests\.js: it requires tests\/silent-audit\.js/.test(n1.out) && n1.rec && n1.rec.passed === false, n1.out.slice(-400));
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
  // the retired rule put back (a suite naming a changed app file kept red) → J1 is red again: the J1 pin can fail
  const pj = scenario('PLANTED J1', { 'pretend_tests.js': 'FP|reads ../app/zz-pretend-app.js' }, { app: ['zz-pretend-app.js'] }, null,
    src => cut(src, "namesApp[r.name] = ch.unreadable ? ['(its source or a helper could not be read)'] : testHits;",
               "namesApp[r.name] = ch.unreadable ? ['(its source or a helper could not be read)'] : changedRC.app.filter(p => (changedRC.versionOnly || []).indexOf(p) < 0).map(p => p.split('/').pop()).filter(bn => ch.src.indexOf(bn) >= 0).concat(testHits);", 'names-app-retired'));
  ok('PLANTED: the old "names a changed app file" rule put back keeps J1 red (the J1 pin can fail)', pj.status === 1 && pj.rec && pj.rec.passed === false, pj.out.slice(-300));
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

// ── --ship (2026-12-22, fastgate; [stated] Brad 2026-12-22 09:16 ET "Yes" to PLAN_2026-12-22_FAST_RELEASE_GATE.md) ──
section('--ship: the ship gate runs what the release touches');
{
  const C = runner.changedTopNames;
  const J = x => JSON.stringify(x);
  const a = 'function one() { return 1; }\nfunction two() { return 2; }\nconst W = { a: 1 };\nif (typeof window !== \'undefined\') { window.one = one; }\n';
  const b1 = a.replace('return 2;', 'return 3;');
  ok('changedTopNames: one function body changed → just its name', J(C(a, b1)) === J({ names: ['two'], pageWide: false, byFile: false, unreadable: false }), J(C(a, b1)));
  ok('…a const changed → its name', C(a, a.replace('a: 1', 'a: 2')).names.join() === 'W', J(C(a, a.replace('a: 1', 'a: 2'))));
  ok('…a function whose helper changed → both (and the export that hands it to window): suites name the export, not the helper (review B1)',
     C(a, a.replace('return 1;', 'return two();')).names.join() === 'one' && C(a.replace('return 1;', 'return two();'), a.replace('return 1;', 'return two();').replace('return 2;', 'return 9;')).names.join() === 'one,two', '');
  ok('…a new function and its new export → the new name, nothing page-wide',
     J(C(a, a + 'function three() {}\nif (typeof window !== \'undefined\') { window.three = three; }\n')) === J({ names: ['three'], pageWide: false, byFile: false, unreadable: false }),
     J(C(a, a + 'function three() {}\nif (typeof window !== \'undefined\') { window.three = three; }\n')));
  ok('…a comment only → nothing', J(C(a, '// note\n' + a)) === J({ names: [], pageWide: false, byFile: false, unreadable: false }), J(C(a, '// note\n' + a)));
  ok('…code that runs as the page loads (a listener) → page-wide', C(a, a + "document.addEventListener('x', function () {});\n").pageWide === true, '');
  ok('…the same code MOVED (a const below its first use throws at load) → page-wide (review S2)',
     C('const A = 1;\nfoo(A);\n', 'foo(A);\nconst A = 1;\n').pageWide === true && C('const A = 1;\nconst B = A;\n', 'const B = A;\nconst A = 1;\n').pageWide === true, '');
  ok('…a new const alone is not page-wide', J(C('const A = 1;\n', 'const A = 1;\nconst B = 2;\n')) === J({ names: ['B'], pageWide: false, byFile: false, unreadable: false }), '');
  const IIFE = '(function () {\n  function _h() { return 1; }\n  function guard() { return _h(); }\n  window.rrGuard = guard;\n  document.addEventListener("x", guard);\n})();\n';
  ok('…inside an IIFE (most app files): a helper changed → the helper, its caller and the window export (review B1a/b)',
     C(IIFE, IIFE.replace('return 1;', 'return 2;')).names.join() === '_h,guard,rrGuard' && C(IIFE, IIFE.replace('return 1;', 'return 2;')).pageWide === false, J(C(IIFE, IIFE.replace('return 1;', 'return 2;'))));
  ok('…inside an IIFE: its load code changed → page-wide (review B1c)', C(IIFE, IIFE.replace('"x"', '"y"')).pageWide === true, '');
  ok('…A.b.c = … fills in a name declared elsewhere → that name, not page-wide',
     J(C('const W = { c: {} };\n', 'const W = { c: {} };\nW.c.x = W.c.y;\n')) === J({ names: ['W'], pageWide: false, byFile: false, unreadable: false }), '');
  ok('…a file that will not parse → unreadable (the caller runs EVERYTHING — review B1d)', C(a, a + 'function (').unreadable === true, '');
  const H = runner.htmlChanges, none = () => false, isNew = p => p === 'app/new.js';
  const page = '<link rel="stylesheet" href="./app.css">\n<div id="top"></div>\n<script src="./a.js"></script>\n<script>boot();</script>\n';
  ok('htmlChanges: a button added → its id, class and onclick function; not page-wide',
     (h => h.names.indexOf('add-btn') >= 0 && h.names.indexOf('rrAddOpen') >= 0 && h.names.indexOf('rr-btn') >= 0 && !h.pageWide && h.markup)(H(page, page.replace('<div id="top"></div>', '<div id="top"></div>\n<button id="add-btn" class="rr-btn" onclick="rrAddOpen(\'want\')">Add</button>'), none)), '');
  ok('…a script tag for a NEW file is not page-wide; for a file that was already there it is; an inline script or a stylesheet link is',
     !H(page, page + '<script src="./new.js"></script>\n', isNew).pageWide && H(page, page + '<script src="./old.js"></script>\n', isNew).pageWide &&
     H(page, page.replace('boot();', 'boot(1);'), none).pageWide && H(page, page.replace('app.css', 'more.css'), none).pageWide, '');
  ok('…two script tags swapped → page-wide', H(page + '<script src="./b.js"></script>\n', page.replace('<script src="./a.js"></script>\n', '') + '<script src="./b.js"></script>\n<script src="./a.js"></script>\n', none).pageWide, '');
  const CS = runner.cssChanges;
  ok('cssChanges: a rule for a class changed → that class; a rule with no class or id (button, body) → page-wide (review S3)',
     J(CS('.a { color: red; }\n#b { margin: 0; }\n', '.a { color: blue; }\n#b { margin: 0; }\n')) === J({ names: ['a'], pageWide: false }) &&
     CS('button { padding: 1px; }\n', 'button { padding: 2px; }\n').pageWide === true, J(CS('.a { color: red; }\n', '.a { color: blue; }\n')));
  const fakeChain = { 'big_tests.js': { src: '// playwright\ncalls two()', uses: ['tests/big_tests.js'] },
                      'other_tests.js': { src: '// playwright\ncalls nothing', uses: ['tests/other_tests.js'] },
                      'smk_tests.js': { src: '// playwright', uses: ['tests/smk_tests.js'] },
                      'lib_tests.js': { src: '// playwright', uses: ['tests/lib_tests.js', 'tests/lib/h.js'] },
                      'opens_tests.js': { src: '// playwright goto index.html', uses: ['tests/opens_tests.js'] },
                      'small_tests.js': { src: 'no page', uses: ['tests/small_tests.js'] },
                      'guide-x.js': { src: 'calls two()', uses: ['tests/guide-x.js'] }, 'guide-y.js': { src: '', uses: ['tests/guide-y.js'] } };
  const S = (ch, extra) => runner.shipSelect(Object.assign({ quick: ['big_tests.js', 'other_tests.js', 'smk_tests.js', 'lib_tests.js', 'opens_tests.js', 'small_tests.js'], browser: ['guide-x.js', 'guide-y.js'],
    usesBrowser: n => n !== 'small_tests.js', chain: n => fakeChain[n], ch: Object.assign({ app: ['app/a.js'], tests: [], versionOnly: [], names: ['two'], pageWide: [], wholeFiles: [] }, ch || {}),
    smoke: ['smk_tests.js'], pageSmoke: ['guide-y.js'], core: ['app/core.js'] }, extra || {}));
  const s1 = S();
  ok('shipSelect: a page suite naming a changed name is picked, one that does not is left; a small check always runs; the browser tier the same way',
     s1.items.map(i => i.name).join() === 'big_tests.js,small_tests.js,guide-x.js' && s1.left.join() === 'other_tests.js,smk_tests.js,lib_tests.js,opens_tests.js,guide-y.js', J(s1.items));
  ok('…the CORE SMOKE set joins only when a core app file changed, and smoke is true only when every smoke suite was picked',
     S({ app: ['app/core.js'] }).items.some(i => i.name === 'smk_tests.js') && S({ app: ['app/core.js'] }).smoke === true && !s1.items.some(i => i.name === 'smk_tests.js') && s1.smoke === false, '');
  ok('…a smoke suite on the list that does not exist → smoke false and named missing (review S4)',
     (x => x.smoke === false && x.smokeMissing.join() === 'gone_tests.js')(S({ app: ['app/core.js'] }, { smoke: ['smk_tests.js', 'gone_tests.js'] })), '');
  ok('…a core file changed only by its version number brings no smoke', !S({ app: ['app/core.js'], versionOnly: ['app/core.js'] }).items.some(i => i.name === 'smk_tests.js'), '');
  ok('…a PAGE-WIDE change picks every suite that opens the page (index.html) and the page smoke',
     (x => x.items.some(i => i.name === 'opens_tests.js') && x.items.some(i => i.name === 'guide-y.js') && !x.items.some(i => i.name === 'other_tests.js'))(S({ names: [], pageWide: ['a.js'] })), '');
  ok('…markup or styles changed → the page smoke runs', S({ names: [], markup: true }).items.some(i => i.name === 'guide-y.js') && !s1.items.some(i => i.name === 'guide-y.js'), '');
  ok('…a suite that requires a changed tests/ helper is picked', S({ tests: ['tests/lib/h.js'] }).items.some(i => i.name === 'lib_tests.js'), '');
  ok('…a suite this tree changes is picked', S({ tests: ['tests/other_tests.js'] }).items.some(i => i.name === 'other_tests.js'), '');
  ok('…a changed file read by NAME picks the suites naming that file', S({ names: [], wholeFiles: ['calls'] }).items.some(i => i.name === 'big_tests.js'), '');
  ok('…a name matches as a whole word only (two ≠ twofold); a 1–2 letter or stock name (t, init) picks nothing by itself',
     !S({ names: ['wo'] }).items.some(i => i.name === 'big_tests.js') && !S({ names: ['t', 'init'] }).items.some(i => i.name === 'other_tests.js'), '');
  ok('…EVERYTHING when git cannot say or something outside app/ and tests/ changed', S({ everything: 'tools changed' }).items.length === 8, '');
  const t = runner.receiptTier;
  ok('receiptTier: --ship is tier "ship" (not with --only)', t({ ship: true, quick: true, browser: true }) === 'ship' && t({ ship: true, quick: true, browser: true, only: 'x' }) === 'partial', '');
  ok('the smoke lists live in ONE place (tests/lib/core-smoke.json) and every suite in them exists',
     runner.smokeList().length >= 8 && runner.pageSmokeList().length >= 3 && runner.smokeList().concat(runner.pageSmokeList()).every(n => fs.existsSync(path.join(__dirname, n))),
     runner.smokeList().concat(runner.pageSmokeList()).join());

  // REAL copies of the runner in throwaway repos
  const APPA = 'function zzOne() { return 1; }\nfunction zzTwo() { return 2; }\n';
  const sh = scenario('S1', { 'names_tests.js': 'P|playwright zzTwo()', 'other_tests.js': 'P|playwright zzOne()', 'small_tests.js': 'P' },
    { appBase: { 'zz.js': APPA }, appNew: { 'zz.js': APPA.replace('return 2;', 'return 22;') } }, ['--ship']);
  const sr = sh.rec || {};
  ok('S1: --ship runs the small check and the page suite naming the changed function — not the page suite naming an unchanged one',
     sh.status === 0 && /ship: 2 suite\(s\) picked/.test(sh.out) && / ok {2}names_tests\.js/.test(sh.out) && / ok {2}small_tests\.js/.test(sh.out) && !/ ok {2}other_tests\.js/.test(sh.out),
     sh.out.slice(-600));
  ok('S1: the receipt is tier "ship" and records what it saw and picked',
     sr.passed === true && sr.tier === 'ship' && !!sr.ship && (sr.ship.app_changed || []).join() === 'app/zz.js' && (sr.ship.names || []).join() === 'zzTwo' &&
     sr.ship.picked['names_tests.js'] === 'names zzTwo' && sr.ship.picked['small_tests.js'] === 'small check' && !sr.ship.picked['other_tests.js'] && sr.ship.left_for_night === 1, J(sr.ship));
  const s2 = scenario('S2', { 'smk_tests.js': 'P|playwright', 'other_tests.js': 'P|playwright' },
    { appBase: { 'zzcore.js': APPA }, appNew: { 'zzcore.js': APPA.replace('return 1;', 'return 11;') }, coreFiles: ['app/zzcore.js'], smoke: ['smk_tests.js'] }, ['--ship']);
  ok('S2: a CORE app file changed → the core smoke suite runs and the receipt says so',
     s2.status === 0 && !!s2.rec && !!s2.rec.ship && s2.rec.ship.smoke_ran === true && (s2.rec.ship.smoke || []).join() === 'smk_tests.js' && /core smoke/.test(s2.rec.ship.picked['smk_tests.js'] || '') && !s2.rec.ship.picked['other_tests.js'], J(s2.rec && s2.rec.ship));
  const s2m = scenario('S2m', { 'smk_tests.js': 'P|playwright' },
    { appBase: { 'zzcore.js': APPA }, appNew: { 'zzcore.js': APPA.replace('return 1;', 'return 11;') }, coreFiles: ['app/zzcore.js'], smoke: ['smk_tests.js', 'gone_tests.js'] }, ['--ship']);
  ok('S2m: a smoke suite on the list is missing → the run says CORE SMOKE MISSING and the receipt says smoke_ran false (review S4)',
     /SHIP: CORE SMOKE MISSING — gone_tests\.js/.test(s2m.out) && !!s2m.rec && s2m.rec.ship.smoke_ran === false && (s2m.rec.ship.smoke_missing || []).join() === 'gone_tests.js', s2m.out.slice(-400));
  const s3 = scenario('S3', { 'a_tests.js': 'P|playwright' }, { tools: true }, ['--ship']);
  ok('S3: a change outside app/ and tests/ → EVERYTHING runs', s3.status === 0 && /ship: EVERYTHING/.test(s3.out) && !!s3.rec && !!s3.rec.ship && /outside app/.test(s3.rec.ship.everything || ''), s3.out.slice(-400));
  const s3r = scenario('S3r', { 'a_tests.js': 'P|playwright' }, { runnerEdit: true }, ['--ship']);
  ok('S3r: this tree changes the runner itself → EVERYTHING runs (it cannot pick its own suites — review S1)',
     s3r.status === 0 && /ship: EVERYTHING — this tree changes the runner/.test(s3r.out) && !!s3r.rec && !!s3r.rec.ship.picked['a_tests.js'], s3r.out.slice(-400));
  const s4 = scenario('S4', { 'mine_tests.js': 'FP|playwright' }, { modify: ['mine_tests.js'] }, ['--ship']);
  ok('S4: a suite this tree changes is picked and gets no re-check (it must be green the first time)',
     s4.status === 1 && !!s4.rec && !!s4.rec.ship && /adds or changes/.test(s4.rec.ship.picked['mine_tests.js'] || '') && s4.rec.passed === false, s4.out.slice(-400));
  const s5 = scenario('S5', { 'names_tests.js': 'P|playwright zzTwo()', 'other_tests.js': 'P|playwright' },
    { appBase: { 'zz.js': APPA }, appNew: { 'zz.js': APPA.replace('return 2;', 'return 22;') } }, ['--ship'],
    src => { const o = "try { acorn = require('acorn'); } catch (e) { acorn = null; }"; if (src.indexOf(o) < 0) throw new Error('acorn anchor not found'); return src.replace(o, 'acorn = null;'); });
  ok('S5: without acorn the changed names cannot be read → EVERYTHING runs (never a narrowed guess)',
     s5.status === 0 && /ship: EVERYTHING — acorn is not installed/.test(s5.out) && !!s5.rec && !!s5.rec.ship.picked['other_tests.js'], s5.out.slice(-400));
  const s6 = scenario('S6', { 'names_tests.js': 'P|playwright zzTwo()', 'other_tests.js': 'P|playwright' },
    { appBase: { 'zz.js': APPA }, appNew: { 'zz.js': APPA + 'function (' } }, ['--ship']);
  ok('S6: an app file that will not parse → EVERYTHING runs (review B1d)', /ship: EVERYTHING — app\/zz\.js does not parse/.test(s6.out) && !!s6.rec && !!s6.rec.ship.picked['other_tests.js'], s6.out.slice(-400));
  const CFG = "const APP_VERSION = 'v0.0.1';\nconst RR_ZZ_WORDS = { a: 'one' };\n";
  const s7 = scenario('S7', { 'words_tests.js': 'P|playwright RR_ZZ_WORDS', 'other_tests.js': 'P|playwright' },
    { appBase: { 'config.js': CFG }, appNew: { 'config.js': CFG.replace("'v0.0.1'", "'v0.0.2'").replace("'one'", "'two'") } }, ['--ship']);
  ok('S7: config.js changed by MORE than its version → its changed words are read and the suite naming them runs (review S5)',
     s7.status === 0 && !!s7.rec && (s7.rec.ship.version_only || []).length === 0 && (s7.rec.ship.names || []).indexOf('RR_ZZ_WORDS') >= 0 && !!s7.rec.ship.picked['words_tests.js'] && !s7.rec.ship.picked['other_tests.js'], J(s7.rec && s7.rec.ship));
  const IIFE_APP = '(function () {\n  function _zzHelp() { return 1; }\n  function zzOpen() { return _zzHelp(); }\n  window.rrZzOpen = zzOpen;\n})();\n';
  const s8 = scenario('S8', { 'export_tests.js': 'P|playwright rrZzOpen()', 'other_tests.js': 'P|playwright' },
    { appBase: { 'zzw.js': IIFE_APP }, appNew: { 'zzw.js': IIFE_APP.replace('return 1;', 'return 2;') } }, ['--ship']);
  ok('S8: a helper inside an IIFE changed → the suite naming the window export runs (review B1)',
     s8.status === 0 && !!s8.rec && !!s8.rec.ship.picked['export_tests.js'] && !s8.rec.ship.picked['other_tests.js'], J(s8.rec && s8.rec.ship));
  const s9 = scenario('S9', { 'page_tests.js': 'P|playwright goto index.html', 'other_tests.js': 'P|playwright' },
    { appBase: { 'zzl.js': IIFE_APP }, appNew: { 'zzl.js': IIFE_APP.replace('window.rrZzOpen = zzOpen;', 'window.rrZzOpen = zzOpen;\n  document.addEventListener("click", zzOpen);') } }, ['--ship']);
  ok('S9: code that runs as the page loads changed → every suite that opens the page runs (review B1c)',
     s9.status === 0 && !!s9.rec && /page-wide/.test(s9.rec.ship.picked['page_tests.js'] || '') && (s9.rec.ship.page_wide || []).join() === 'zzl.js' && !s9.rec.ship.picked['other_tests.js'], J(s9.rec && s9.rec.ship));
  // PLANTED: each cuts one rule out of a copy of the runner; the scenario that guards it must change
  const ps = scenario('PLANTED S1', { 'names_tests.js': 'P|playwright zzTwo()', 'small_tests.js': 'P' },
    { appBase: { 'zz.js': APPA }, appNew: { 'zz.js': APPA.replace('return 2;', 'return 22;') } }, ['--ship'],
    src => { const o = "const nh = nameRes.find(x => x.re.test(c.src));"; if (src.indexOf(o) < 0) throw new Error('name-rule anchor not found'); return src.replace(o, 'const nh = null;'); });
  ok('PLANTED: a --ship without the name rule leaves the suite that names the changed function (the S1 pin can fail)',
     !!ps.rec && !!ps.rec.ship && !ps.rec.ship.picked['names_tests.js'], J(ps.rec && ps.rec.ship && ps.rec.ship.picked));
  const p7 = scenario('PLANTED S7', { 'words_tests.js': 'P|playwright RR_ZZ_WORDS', 'other_tests.js': 'P|playwright' },
    { appBase: { 'config.js': CFG }, appNew: { 'config.js': CFG.replace("'v0.0.1'", "'v0.0.2'").replace("'one'", "'two'") } }, ['--ship'],
    src => { const o = 'return stripVersion(was) === stripVersion(now);'; if (src.indexOf(o) < 0) throw new Error('version-only anchor not found'); return src.replace(o, 'return true;'); });
  ok('PLANTED: a --ship that calls every trio change "version only" leaves the suite naming the changed words (the S7 pin can fail)',
     !!p7.rec && !!p7.rec.ship && !p7.rec.ship.picked['words_tests.js'], J(p7.rec && p7.rec.ship && p7.rec.ship.picked));
  const p8 = scenario('PLANTED S8', { 'export_tests.js': 'P|playwright rrZzOpen()', 'other_tests.js': 'P|playwright' },
    { appBase: { 'zzw.js': IIFE_APP }, appNew: { 'zzw.js': IIFE_APP.replace('return 1;', 'return 2;') } }, ['--ship'],
    src => { const o = 'const queue = Array.from(changed);'; if (src.indexOf(o) < 0) throw new Error('callers anchor not found'); return src.replace(o, 'const queue = [];'); });
  ok('PLANTED: a --ship that does not follow callers leaves the suite naming the export (the S8 pin can fail)',
     !!p8.rec && !!p8.rec.ship && !p8.rec.ship.picked['export_tests.js'], J(p8.rec && p8.rec.ship && p8.rec.ship.picked));
  const p9 = scenario('PLANTED S9', { 'page_tests.js': 'P|playwright goto index.html', 'other_tests.js': 'P|playwright' },
    { appBase: { 'zzl.js': IIFE_APP }, appNew: { 'zzl.js': IIFE_APP.replace('window.rrZzOpen = zzOpen;', 'window.rrZzOpen = zzOpen;\n  document.addEventListener("click", zzOpen);') } }, ['--ship'],
    src => { const o = "if (pageWide.length && c.src.indexOf('index.html') >= 0)"; if (src.indexOf(o) < 0) throw new Error('page-wide anchor not found'); return src.replace(o, 'if (false)'); });
  ok('PLANTED: a --ship without the page-wide rule leaves the suite that opens the page (the S9 pin can fail)',
     !!p9.rec && !!p9.rec.ship && !p9.rec.ship.picked['page_tests.js'], J(p9.rec && p9.rec.ship && p9.rec.ship.picked));
}

section('README tells the next session');
const readme = rd('tests/README.md');
ok('the README opens with how to run everything', /^# The test battery\n\n## Run everything/.test(readme), '');
ok('…and where the import fixture lives', /Scott_Inventory_TEST_FIXTURE\.xlsx/.test(readme) && /RR_IMPORT_FIXTURE/.test(readme), '');

console.log('\n  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
