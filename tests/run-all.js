// ══ tests/run-all.js — every suite, one command, one scoreboard ═══════════
//
// Session 94. `npm test` used to be a hand-written chain of 15 suites — out
// of 57. The other 42 ran only when a session remembered them. That is how
// filter_bar_tests.js sat red for five days after a deliberate change
// (v0.9.1660) that nobody re-ran it against: the app was right, the pins were
// stale, and the red was invisible because nothing ran the file.
//
// This runner FINDS the suites instead of listing them, so a new test file
// joins the battery the moment it is saved, and a file that runs nowhere is
// reported as a fault rather than forgotten.
//
//   node tests/run-all.js              quick tier (default; what `npm test` runs)
//   node tests/run-all.js --browser    slow real-Chromium gates (guides, viewer, sw)
//   node tests/run-all.js --all        both tiers
//   node tests/run-all.js --only inbox run the suites whose file name contains "inbox"
//   node tests/run-all.js --list       show the tiers and stop
//   node tests/run-all.js --all --receipt ../ship_x.receipt.json
//                                      also write a TEST RECEIPT (2026-10-28, below)
//   node tests/run-all.js --gate --receipt ../ship_x.receipt.json
//                                      THE SHIP GATE (2026-11-29): every suite of --all,
//                                      but a suite whose own file is unchanged against
//                                      origin/main skips its PLANTED-OFFENDER proofs
//                                      (they run every night in --all). Receipt tier "gate".
//                                      See tests/lib/plants.js for the why.
//   node tests/run-all.js --serial     one at a time (the quick tier runs 4 abreast;
//                                      the browser tier is always one at a time)
//   node tests/run-all.js --fast       THE RELEASE GATE (2026-10-19): the quick tier
//                                      WITHOUT the suites that open a real browser
//                                      (~170 suites, about a minute). Add the
//                                      browser suites for the screen you touched:
//   node tests/run-all.js --fast --with report_builder,custom_columns
//                                      (--with takes name pieces, comma-separated)
//   The full run (no --fast) and the --browser tier run EVERY NIGHT as a
//   scheduled task — see rules_testing "the overnight run".
//
// Brad, 2026-10-19: "its still too slow, its really holding me up" → "yes" to:
// before a release only the fast tier + the new test + the touched screen's
// browser suites; everything else overnight, with a phone/email alert on red.
// A suite is "browser" for --fast when its own source loads a whole page —
// playwright (real Chromium) or jsdom (photo-inbox-tests' 3,900 pins, 80+ s) —
// read from the file, so there is no list to keep in step.
//
// Tiers (by file name — the only rule to remember):
//   quick    *_tests.js and *-tests.js, plus the named checks in QUICK_EXTRA
//   browser  guide-*.js, photo-viewer.js, sw-nav-cache.js — real Chromium,
//            minutes to an hour (guide-buttons and guide-chaos walk every
//            step of every guide four ways); run them when guides, the
//            wizard's photo viewer, or app/sw.js change
//   audits   button-audit / phone-audit / silent-audit / press-audit /
//            update-color-budget — reports, never gates; run by hand
// Anything else in tests/ (except tests/lib/) is UNCLASSIFIED and turns the
// run red until it is given a home — a test that runs nowhere is the bug this
// file exists to prevent.
//
// A suite is green when it exits 0. Its last line of output is its verdict and
// is shown on the scoreboard; a verdict containing "N SKIPPED" is counted so a
// skipped section is visible, not silent (import_core_tests.js skips its 18
// fixture pins when Scott's workbook is not on the machine).
//
// A red suite shows its FAIL lines under its row. A red suite with NO FAIL line
// — an uncaught throw, a timeout kill — used to show only its verdict, and a
// crash's verdict is "Node.js v22.22.0", which says nothing (2026-10-03:
// crop_preview_tests died once under four-abreast load and that was the whole
// record). Such a suite now shows the five lines before its verdict, stack
// frames dropped, so the crash reads from the scoreboard.
// TEST RECEIPT (2026-10-28, Brad: "set up rules ... ensure we test ... make
// sure we don't screw up anyones app" -> "okay"). --receipt <path> writes one
// JSON file: the sha256 of every file under app/ and tests/ AS IT WAS TESTED
// (taken before the first suite starts and checked again after the last one —
// a file that changed during the run voids the receipt), which tier ran, the
// reds, and the CORE list from tests/lib/core-files.json. ship.py
// (receipt_guard.py on Brad's PC) refuses to ship a staged app/ or tests/
// file whose bytes are not in a PASSING receipt, and refuses a release that
// touches a CORE file unless the receipt's tier is "full+browser"
// (node tests/run-all.js --all). Nothing untested, or changed after testing,
// can go out.
//
// RE-CHECK ALONE (2026-11-30, flakerecheck). [stated] Brad 2026-11-29 22:05 CT
// "Yes" (write the plan) → 2026-11-30 05:08 CT "Yes" (build it);
// PLAN_2026-11-29_LONE_FLAKE_RERUN.md. The v0.9.2182 emergency ship needed the
// 63-minute gate THREE times: runs 1 and 2 each had ONE red, a different suite
// each time, neither touched by the release, each green alone 3 out of 3. Now,
// at the end of a WHOLE run that writes a RECEIPT (--receipt; not --only, not
// --fast), a red QUICK-tier suite is run again with nothing beside it,
// RECHECK.aloneRuns times in a row; all green → it is RECOVERED. A run with no
// --receipt (the nightly run, a builder's check) never re-checks: every red
// stays on its board. Only when ALL of these hold (recheckPlan, below):
//   - at most RECHECK.maxRed suites are red (more means something real);
//   - no test file is unclassified;
//   - git can list what this tree changes against origin/main, and the only
//     tests/ files it changes are top-level suites (and .md notes) — a changed
//     helper (tests/lib/) or fixture (tests/fixtures/ …) can make any suite flaky;
//   - the red suite is in the QUICK tier — the browser tier already runs one at
//     a time, so "it was crowded" can't explain its red (review round 1);
//   - the red suite's OWN file is not changed or new — a suite this release adds
//     or edits must be green the first time;
//   - the runner itself (tests/run-all.js) is not changed (review round 2), and
//     nothing outside app/ and tests/ is changed — suites run tools/ scripts too
//     (review round 4);
//   - nothing the red suite requires under tests/ (followed through; a
//     top-level file can be a helper too) is changed by this tree (review round 3);
//   - the red suite's source — its own file plus every tests/ file it
//     requires — does not name an app file this tree changes (by file name; a
//     trio file — config.js, sw.js, index.html — is left out ONLY when the
//     version number is all that changed in it). A suite written about the code this release
//     changes is the one most likely to catch a timing bug the release brought
//     in, and running it alone is where such a bug hides (review round 1).
// One red in the alone runs and it stays red. The receipt keeps everything:
// first_run_red, recovered (each suite's full-run FAIL lines + every alone run),
// recheck (ran / why not). `red` is what is STILL red; `passed` is true only when
// nothing is. receipt_guard.py checks the recovered list again on Brad's PC.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn, execSync } = require('child_process');

const TESTS = __dirname;

const QUICK_EXTRA = ['syntax-check.js', 'color-count.js', 'no-drill-residue.js', 'lookup_canary.js',
                     'layout-check.js', 'help-hub.js', 'help-surfaces.js'];
const BROWSER = ['photo-viewer.js', 'sw-nav-cache.js', 'safari-walk.js', 'appfiles-walk.js'];   // plus guide-*.js
// appfiles-walk.js (2026-12-12): the whole upgrade in a real Chromium with the real offline helper —
// the old way → appfiles → the next release → offline → a rollback, judged on the SERVER's byte log.
// safari-walk.js (2026-10-31): the real app at iPhone size in Safari's engine AND
// Chrome's, screen by screen — nightly and --all, never --fast (~3-4 min).
const AUDITS = ['button-audit.js', 'phone-audit.js', 'silent-audit.js', 'press-audit.js', 'update-color-budget.js'];
// Browser suites walk every guide step with real waits; guide-buttons and
// guide-chaos alone run past ten minutes, so the browser tier is given half
// an hour each and is run ONE AT A TIME — four Chromiums abreast starve each
// other and turn timing waits into false reds (two were killed that way on
// the tier's first run).
// The quick tier: 5 minutes a suite (2026-12-13, suitetime; [stated] Brad 14:29 CT "Yes"). It was 3 minutes;
// seven real-Chromium suites take 1:50–2:45 ALONE (howmany 137 s, is_yes_no 150 s, photo_words 151 s, swap_once
// 164 s, tour_layout 159 s, picture_box_1955 110 s, backtruth_review 117 s — the same on live and on the build
// being gated) and were killed at 180 s with four abreast on the 2-core cloud box: two full runs in a row went
// 550/557 and 553/557 on nothing but that. A truly hung suite still dies — two minutes later.
const TIMEOUT_MS = { quick: 300000, browser: 1800000 };
const RECHECK = { maxRed: 2, aloneRuns: 3 };   // see RE-CHECK ALONE at the top

function classify(name) {
  if (!/\.js$/.test(name)) return 'other';
  if (name === 'run-all.js') return 'self';
  if (AUDITS.includes(name)) return 'audit';
  if (/^guide-.*\.js$/.test(name) || BROWSER.includes(name)) return 'browser';
  if (/(_tests|-tests)\.js$/.test(name) || QUICK_EXTRA.includes(name)) return 'quick';
  return 'unclassified';
}

// Does a suite load a whole page (real Chromium or jsdom)? Read from the suite
// itself (2026-10-19).
function usesBrowser(name) {
  try { return /playwright|jsdom/.test(fs.readFileSync(path.join(TESTS, name), 'utf8')); } catch (e) { return false; }
}
function discover() {
  const tiers = { quick: [], browser: [], audit: [], unclassified: [] };
  fs.readdirSync(TESTS).sort().forEach(name => {
    if (fs.statSync(path.join(TESTS, name)).isDirectory()) return;   // tests/lib/
    const t = classify(name);
    if (tiers[t]) tiers[t].push(name);
  });
  return tiers;
}

// ── the receipt's fingerprints ───────────────────────────────────────────
const ROOT = path.join(TESTS, '..');
function coreList() {
  try { return JSON.parse(fs.readFileSync(path.join(TESTS, 'lib', 'core-files.json'), 'utf8')); }
  catch (e) { return { core: [], mutable: [] }; }
}
function fingerprint() {
  const skip = new Set(coreList().mutable || []);
  const out = {};
  function walk(rel) {
    fs.readdirSync(path.join(ROOT, rel)).sort().forEach(n => {
      if (n === 'node_modules' || n === '.git') return;
      const r = rel + '/' + n;
      const full = path.join(ROOT, r);
      if (fs.statSync(full).isDirectory()) return walk(r);
      if (skip.has(r)) return;
      out[r] = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
    });
  }
  walk('app');
  walk('tests');
  return out;
}
function receiptTier(o) {
  if (o.fast) return 'fast';
  if (o.gate && !o.only && o.quick && o.browser) return 'gate';
  if (o.only) return 'partial';
  if (o.quick && o.browser) return 'full+browser';
  if (o.quick) return 'full';
  return 'partial';
}
function writeReceipt(file, o) {
  let head = '';
  try { head = execSync('git rev-parse HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) {}
  let version = '';
  // appfiles (2026-12-12): the version lives in app/version.js (config.js before that — a tree that old still reads)
  try { const m = fs.readFileSync(path.join(ROOT, 'app', 'version.js'), 'utf8').match(/const APP_VERSION = '([^']+)'/); version = m ? m[1] : ''; } catch (e) {}
  if (!version) { try { const m = fs.readFileSync(path.join(ROOT, 'app', 'config.js'), 'utf8').match(/const APP_VERSION = '([^']+)'/); version = m ? m[1] : ''; } catch (e) {} }
  const changed = Object.keys(Object.assign({}, o.before, o.after)).filter(k => o.before[k] !== o.after[k]).sort();
  const cl = coreList();
  const receipt = {
    kind: 'rail-roster-test-receipt', format: 1,
    made: new Date().toISOString(), head, version,
    tier: receiptTier(o),
    passed: o.red.length === 0 && o.unclassified === 0 && changed.length === 0,
    suites: o.results.length, green: o.results.length - o.red.length,
    red: o.red.map(r => r.name), unclassified: o.unclassified,
    changed_during_run: changed,
    first_run_red: (o.firstRed || o.red).map(r => r.name),
    recovered: (o.recovered || []).map(x => ({ name: x.name, tier: x.tier, uses: x.uses || [],
      full_run: { verdict: x.first.verdict.slice(0, 200), fails: x.first.fails.concat(x.first.fails.length ? [] : x.first.tail).slice(0, 12).map(l => l.slice(0, 200)) },
      alone: x.alone.map(a => ({ code: a.code, seconds: Math.round(a.ms / 100) / 10, verdict: a.verdict.slice(0, 200) })) })),
    recheck: o.recheck || { ran: false, why: 'not asked' },
    plants: o.gate ? { mode: 'gate', ran_for: (o.plantsRanFor || []).slice().sort(), skipped_in: o.results.filter(r => r.plantsSkipped).length } : { mode: 'all' },
    seconds: o.results.reduce((m, r) => { m[r.name] = Math.round(r.ms / 100) / 10; return m; }, {}),
    core_files: cl.core || [], mutable: cl.mutable || [],
    files: o.before
  };
  fs.writeFileSync(file, JSON.stringify(receipt, null, 1) + '\n');
  console.log('receipt: ' + file + ' — tier ' + receipt.tier + ', ' + (receipt.passed ? 'PASSED' : 'NOT passed') +
              (receipt.recovered.length ? ' (recovered alone: ' + receipt.recovered.map(x => x.name).join(', ') + ')' : '') +
              (changed.length ? ' (files changed DURING the run: ' + changed.slice(0, 5).join(', ') + ')' : '') +
              ', ' + Object.keys(o.before).length + ' files fingerprinted');
  return receipt;
}

// --gate: the test files this tree changes against origin/main. A suite in
// this list runs its planted proofs even at the gate. If git cannot answer,
// null → every suite runs its planted proofs (the safe side).
function changedTests() {
  try {
    const out = execSync('git diff --name-only origin/main --', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    const extra = execSync('git ls-files --others --exclude-standard tests', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    const all = (out + '\n' + extra).split('\n').map(x => x.trim()).filter(Boolean);
    // a changed shared helper (tests/lib/…) can blind any suite → every planted proof runs
    if (all.some(x => /^tests\/lib\//.test(x))) return null;
    return new Set(all.filter(x => /^tests\/[^/]+\.js$/.test(x)).map(x => x.slice(6)));
  } catch (e) { return null; }
}
let PLANTS_OFF = new Set();   // suite names that run with RR_PLANTS=off

// RE-CHECK ALONE: what does this tree change, for the re-check? Stricter than
// changedTests() (which only steers the planted proofs): ANY changed tests/ path
// other than a top-level suite or a .md note — a fixture, a helper, a data file —
// means null (no re-check). Files the run itself rewrites (core-files.json
// "mutable") are left out. → { suites: Set of changed/new suite names,
// app: [changed/new app/ paths] } or null when git cannot say.
// Review round 2: a changed tests/run-all.js (the runner itself — "self") also
// means null: it changes how every suite runs, and it would grade itself;
// renames are listed under BOTH names (--no-renames), so a file moved out of
// tests/lib/ can't hide. Also returns base (the origin/main commit compared
// against, for the receipt) and versionOnly (the trio files whose ONLY change
// is the version number — see versionOnlyTrio).
function changedForRecheck() {
  try {
    const opt = { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] };
    const base = execSync('git rev-parse origin/main', opt).toString().trim();
    const out = execSync('git diff --no-renames --name-only origin/main --', opt).toString();
    // every untracked file in the tree, except the node_modules link a cloud copy needs and Scott's import
    // fixture (the import suite's own data, placed at the root when present — never part of a release)
    const extra = execSync('git ls-files --others --exclude-standard', opt).toString();
    const mutable = new Set(coreList().mutable || []);
    const notRelease = x => x === 'node_modules' || /^node_modules\//.test(x) || x === 'Scott_Inventory_TEST_FIXTURE.xlsx';
    const all = Array.from(new Set((out + '\n' + extra).split('\n').map(x => x.trim()).filter(Boolean).filter(x => !mutable.has(x) && !notRelease(x))));
    // review round 4: suites also run tools/ scripts (gargauge, rosstab, page_scripts, master_list) and
    // other folders are not fingerprinted — any changed path outside app/ and tests/ → no re-check.
    if (all.some(x => !/^(app|tests)\//.test(x))) return null;
    const tests = all.filter(x => /^tests\//.test(x));
    if (tests.some(x => !/^tests\/[^/]+\.(js|md)$/.test(x))) return null;
    if (tests.some(x => /\.js$/.test(x) && classify(x.slice(6)) === 'self')) return null;
    const app = all.filter(x => /^app\//.test(x));
    return { base, suites: new Set(tests.filter(x => /^tests\/[^/]+\.js$/.test(x)).map(x => x.slice(6))),
             app, versionOnly: app.filter(p => versionOnlyTrio(p, opt)) };
  } catch (e) { return null; }
}
// appfiles (2026-12-12): version.js joined (the version moved there); config.js stays listed so a tree
// from before the move is still read the old way.
const TRIO = ['app/version.js', 'app/config.js', 'app/sw.js', 'app/index.html'];
// Review round 2: a trio file is exempt from the name rule ONLY when the version
// number is all that changed against origin/main — config.js usually changes by
// far more in a release, and index.html's script tags decide load order. Both
// sides are compared with the APP_VERSION line, the CACHE_NAME line and every
// ?v=<n> stamp blanked. A deleted or new trio file, or git failing, is NOT
// version-only (fails closed).
function stripVersion(s) {
  return s.replace(/const APP_VERSION = '[^']*';/g, "const APP_VERSION = '';")
          .replace(/const CACHE_NAME = '[^']*';/g, "const CACHE_NAME = '';")
          // appfiles (2026-12-12): stamps are fingerprints now (derived from the other files,
          // which are listed under their own names), and sw.js's STAMPS lines carry them too
          .replace(/\?v=[0-9A-Za-z]+/g, '?v=')
          .replace(/^(  '\.\/[^']+': ')[^']*(',)$/gm, '$1$2');
}
function versionOnlyTrio(p, opt) {
  if (TRIO.indexOf(p) < 0) return false;
  try {
    const was = execSync('git show origin/main:' + p, Object.assign({ maxBuffer: 64 * 1024 * 1024 }, opt)).toString();
    const now = fs.readFileSync(path.join(ROOT, p), 'utf8');
    return stripVersion(was) === stripVersion(now);
  } catch (e) { return false; }
}
// Review round 2: the source a suite runs is its own file PLUS every tests/lib
// helper it requires (followed through, helpers requiring helpers). Pure apart
// from reading files. → one string to scan.
// Review round 3: followed into ANY file under tests/ — a top-level file can be a
// helper too (photo-inbox-tests requires color-count.js and button-audit.js;
// guarded_noop_tests requires silent-audit.js). uses = every tests/ file in the
// chain (repo-relative), so a suite whose chain holds a changed tests/ file is
// kept red, and the guard can check the chain against what a release stages.
// A require whose target does not exist is skipped (a usage line in a comment,
// e.g. "// require('./lib/rr-today.js')" inside lib/rr-today.js; a suite that
// truly requires a missing file fails alone anyway). A target that exists but
// can't be read → unreadable: true → the suite stays red (fails closed).
function suiteChain(name) {
  const seen = new Set();
  const uses = [];
  let all = '', unreadable = false;
  function add(full) {
    if (seen.has(full)) return;
    seen.add(full);
    let src = '';
    try { src = fs.readFileSync(full, 'utf8'); } catch (e) { unreadable = true; return; }
    uses.push(path.relative(ROOT, full).split(path.sep).join('/'));
    all += '\n' + src;
    const re = /require\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g;
    let m;
    while ((m = re.exec(src))) {
      let p = path.resolve(path.dirname(full), m[1]);
      if (!/\.js$/.test(p) && !fs.existsSync(p)) p += '.js';
      if (p.indexOf(TESTS + path.sep) !== 0) continue;
      if (!fs.existsSync(p)) continue;
      add(p);
    }
  }
  add(path.join(TESTS, name));
  return { src: all, uses, unreadable };
}
function suiteSourceWithHelpers(name) { return suiteChain(name).src; }
// Does a suite's source name one of these changed app files (by file name)? → the names it hits.
// versionOnly: trio paths whose only change is the version number — those never count.
function namesChangedApp(suiteSrc, appPaths, versionOnly) {
  const skip = new Set(versionOnly || []);
  return (appPaths || []).filter(p => !skip.has(p)).map(p => p.split('/').pop()).filter(b => suiteSrc.indexOf(b) >= 0);
}

// RE-CHECK ALONE: which red suites may be run again alone? Pure.
//   red: [{ name, tier }] of the red suites; whole: a whole run that writes a
//   receipt (no --only, no --fast); changed: changedForRecheck() or null;
//   unclassified: how many files run nowhere; namesApp: { suite: [changed app
//   files its source names] }.
// → { ran: bool, why: string, names: [suites to re-check], kept: [{ name, why }] }
function recheckPlan(o) {
  const red = (o.red || []).map(r => typeof r === 'string' ? { name: r, tier: 'quick' } : r);
  const no = why => ({ ran: false, why, names: [], kept: red.map(r => ({ name: r.name, why })) });
  if (!red.length) return no('nothing red');
  if (!o.whole) return no('not a whole run that writes a receipt (--receipt, no --only / --fast) — only a ship gate re-checks');
  if (o.unclassified) return no(o.unclassified + ' unclassified test file(s) — the run is red for that');
  if (red.length > RECHECK.maxRed) return no(red.length + ' suites red — more than ' + RECHECK.maxRed + ' means something real is wrong; nothing re-checked');
  if (!o.changed) return no('git could not list what this tree changes against origin/main, or it changes a test helper or fixture (a tests/ file that is not a suite) — nothing re-checked');
  const names = [], kept = [];
  red.forEach(r => {
    const hits = (o.namesApp || {})[r.name] || [];
    if (r.tier !== 'quick') kept.push({ name: r.name, why: 'browser tier — it already ran alone' });
    else if (o.changed.suites.has(r.name)) kept.push({ name: r.name, why: 'this tree adds or changes it — it must be green the first time' });
    else if (hits.length) kept.push({ name: r.name, why: 'it names ' + hits.join(', ') + ', which this tree changes' });
    else names.push(r.name);
  });
  const keptWhy = kept.map(k => k.name + ': ' + k.why).join('; ');
  if (!names.length) return { ran: false, why: 'no red suite may be re-checked (' + keptWhy + ')', names, kept };
  return { ran: true, why: 'up to ' + RECHECK.maxRed + ' red; its own file unchanged and naming no app file this tree changes' + (kept.length ? ' (not re-checked — ' + keptWhy + ')' : ''), names, kept };
}

// Run each named suite alone, RECHECK.aloneRuns times in a row, stopping at the
// first red. Nothing else runs beside it (the caller awaits the whole pool first).
async function recheckAlone(names, byName) {
  const out = [];
  for (const name of names) {
    const first = byName[name];
    const alone = [];
    for (let k = 1; k <= RECHECK.aloneRuns; k++) {
      const r = await runOne(name, first.tier);
      alone.push(r);
      console.log('  alone ' + k + '/' + RECHECK.aloneRuns + ' ' + (r.code === 0 ? ' ok ' : 'RED ') + ' ' + name.padEnd(28) +
                  (r.ms / 1000).toFixed(1).padStart(6) + 's  ' + r.verdict.slice(0, 90));
      if (r.code !== 0) { (r.fails.length ? r.fails : r.tail).forEach(f => console.log('        ' + f.slice(0, 110))); break; }
    }
    const recovered = alone.length === RECHECK.aloneRuns && alone.every(a => a.code === 0);
    out.push({ name, tier: first.tier, first, alone, recovered });
  }
  return out;
}

function runOne(name, tier) {
  return new Promise(resolve => {
    const started = Date.now();
    let out = '';
    const env = Object.assign({}, process.env);
    if (PLANTS_OFF.has(name)) env.RR_PLANTS = 'off'; else delete env.RR_PLANTS;
    const child = spawn(process.execPath, [path.join(TESTS, name)], { cwd: path.join(TESTS, '..'), env });
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { out += d; });
    const timer = setTimeout(() => { child.kill('SIGKILL'); out += '\nrun-all: killed after ' + TIMEOUT_MS[tier] / 1000 + 's'; }, TIMEOUT_MS[tier]);
    child.on('close', code => {
      clearTimeout(timer);
      const lines = out.split('\n').map(l => l.replace(/\s+$/, '')).filter(Boolean);
      const verdict = lines.length ? lines[lines.length - 1] : '(no output)';
      const skipM = verdict.match(/(\d+) SKIPPED/);
      const fails = lines.filter(l => /^\s*FAIL\b/.test(l)).slice(0, 12);
      // The five lines before the verdict, stack frames ("    at …") dropped and
      // the repo root trimmed off paths — shown for a red suite that has no FAIL
      // line, so a crash or a kill is readable from the board instead of
      // leaving "Node.js v22.22.0" behind.
      const root = path.join(TESTS, '..') + path.sep;
      const tail = lines.slice(0, -1).filter(l => !/^\s+at\s/.test(l)).slice(-5).map(l => l.split(root).join(''));
      const plantsSkipped = lines.some(l => /SKIPPED \(planted proofs run nightly/.test(l));
      resolve({ name, tier, code, ms: Date.now() - started, verdict, skipped: skipM ? +skipM[1] : 0, plantsSkipped, fails, tail, out });
    });
  });
}

async function runPool(items, width) {
  const results = [];
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await runOne(items[i].name, items[i].tier);
      const r = results[i];
      const mark = r.code === 0 ? ' ok ' : 'RED ';
      const secs = (r.ms / 1000).toFixed(1).padStart(6) + 's';
      console.log('  ' + mark + ' ' + r.name.padEnd(34) + secs + '  ' + r.verdict.slice(0, 96));
      if (r.code !== 0) {
        if (r.fails.length) r.fails.forEach(f => console.log('        ' + f.slice(0, 110)));
        else if (r.tail.length) {
          console.log('        no FAIL line — the last lines before the verdict:');
          r.tail.forEach(l => console.log('        | ' + l.slice(0, 110)));
        }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, worker));
  return results;
}

async function main() {
  const argv = process.argv.slice(2);
  const gate = argv.includes('--gate');
  const want = { quick: !argv.includes('--browser') || argv.includes('--all') || gate, browser: argv.includes('--browser') || argv.includes('--all') || gate };
  const onlyAt = argv.indexOf('--only');
  const only = onlyAt >= 0 ? argv[onlyAt + 1] : '';
  const width = argv.includes('--serial') ? 1 : 4;
  const tiers = discover();

  if (argv.includes('--list')) {
    Object.keys(tiers).forEach(t => console.log(t + ' (' + tiers[t].length + '):\n  ' + (tiers[t].join('\n  ') || '(none)')));
    return process.exit(tiers.unclassified.length ? 1 : 0);
  }

  let items = [];
  if (want.quick) items = items.concat(tiers.quick.map(name => ({ name, tier: 'quick' })));
  if (want.browser) items = items.concat(tiers.browser.map(name => ({ name, tier: 'browser' })));
  if (only) items = items.filter(i => i.name.includes(only));
  // --fast: leave out the quick-tier suites that open a real browser, except
  // the ones --with names (the screen this release touched).
  const fast = argv.includes('--fast');
  const withAt = argv.indexOf('--with');
  const withs = withAt >= 0 ? String(argv[withAt + 1] || '').split(',').map(s => s.trim()).filter(Boolean) : [];
  let leftForNight = [];
  if (fast) {
    const keep = [];
    items.forEach(i => {
      if (i.tier === 'quick' && usesBrowser(i.name) && !withs.some(w => i.name.includes(w))) leftForNight.push(i.name);
      else keep.push(i);
    });
    items = keep;
  }

  let plantsRanFor = [];
  if (gate) {
    const ch = changedTests();
    items.forEach(i => { if (ch && !ch.has(i.name)) PLANTS_OFF.add(i.name); else plantsRanFor.push(i.name); });
    console.log('gate: planted proofs skipped for ' + PLANTS_OFF.size + ' unchanged suite(s); they run for ' + (ch ? plantsRanFor.length + ' changed/new suite(s)' : 'ALL suites (git could not list the changes)') + '. Every planted proof runs nightly (--all).');
  }
  console.log('run-all — ' + items.length + ' suite' + (items.length === 1 ? '' : 's') +
              ' (' + (gate ? 'GATE: ' : '') + (want.quick ? (fast ? 'fast' : 'quick') : '') + (want.quick && want.browser ? ' + ' : '') + (want.browser ? 'browser' : '') + (only ? ', only "' + only + '"' : '') + (withs.length ? ', with ' + withs.join(',') : '') +
              '), quick ' + width + ' at a time, browser one at a time\n');
  const receiptAt = argv.indexOf('--receipt');
  const receiptFile = receiptAt >= 0 ? path.resolve(String(argv[receiptAt + 1] || '')) : '';
  const before = receiptFile ? fingerprint() : null;
  const t0 = Date.now();
  const quickItems = items.filter(i => i.tier === 'quick');
  const browserItems = items.filter(i => i.tier === 'browser');
  const results = (await runPool(quickItems, width)).concat(await runPool(browserItems, 1));
  const firstRed = results.filter(r => r.code !== 0);
  const skips = results.filter(r => r.skipped > 0);
  const plantSkips = results.filter(r => r.plantsSkipped).length;
  const wall = ((Date.now() - t0) / 1000).toFixed(1);

  console.log('');
  console.log(results.length + ' suite' + (results.length === 1 ? '' : 's') + ': ' + (results.length - firstRed.length) + ' green, ' + firstRed.length + ' red' +
              (skips.length ? ', ' + skips.length + ' with skipped pins' : '') + ' — ' + wall + 's wall');

  // RE-CHECK ALONE (see the top): only after the whole pool has finished.
  const changedRC = firstRed.length && receiptFile ? changedForRecheck() : null;
  const namesApp = {};
  const chains = {};
  if (changedRC) firstRed.forEach(r => {
    const ch = suiteChain(r.name);
    chains[r.name] = ch.uses;
    // a tests/ file this suite requires (directly or through another) that this tree changes — review round 3
    const testHits = ch.uses.filter(u => u !== 'tests/' + r.name && changedRC.suites.has(u.slice('tests/'.length)));
    namesApp[r.name] = ch.unreadable ? ['(its source or a helper could not be read)']
      : namesChangedApp(ch.src, changedRC.app, changedRC.versionOnly).concat(testHits);
  });
  const plan = recheckPlan({ red: firstRed.map(r => ({ name: r.name, tier: r.tier })), whole: !!receiptFile && !only && !fast,
                             changed: changedRC, namesApp, unclassified: tiers.unclassified.length });
  let recovered = [];
  let red = firstRed;
  if (plan.ran) {
    console.log('\nre-check alone — ' + plan.names.length + ' red suite(s), ' + RECHECK.aloneRuns + ' runs each with nothing beside it (' + plan.why + '):');
    const byName = {};
    firstRed.forEach(r => { byName[r.name] = r; });
    const rc = await recheckAlone(plan.names, byName);
    recovered = rc.filter(x => x.recovered);
    recovered.forEach(x => { x.uses = chains[x.name] || []; });
    const back = new Set(recovered.map(x => x.name));
    red = firstRed.filter(r => !back.has(r.name));
    console.log('re-check alone: ' + recovered.length + ' recovered (' + RECHECK.aloneRuns + '/' + RECHECK.aloneRuns + ' green alone), ' + red.length + ' still red');
    console.log('after the re-check: ' + results.length + ' suites: ' + (results.length - red.length) + ' green, ' + red.length + ' red (' + recovered.length + ' recovered alone)');
    if (recovered.length) console.log('RECOVERED ALONE (red in the full run, green alone ' + RECHECK.aloneRuns + '× — load flakes; the receipt and the ship log name them — fix them at the root): ' + recovered.map(x => x.name).join(', '));
  } else if (firstRed.length) {
    console.log('re-check alone: not run — ' + plan.why);
  }
  if (red.length) console.log('RED: ' + red.map(r => r.name).join(', '));
  skips.forEach(r => console.log('skipped in ' + r.name + ': ' + r.verdict.replace(/^.*?(\d+ SKIPPED)/, '$1').slice(0, 160)));
  if (gate) console.log('planted proofs skipped (run nightly) in ' + plantSkips + ' suite(s)');
  if (fast && leftForNight.length) console.log('left for the overnight run (whole-page suites, --fast): ' + leftForNight.length);
  if (!want.browser && tiers.browser.length && !only) {
    console.log('not run (browser tier — `node tests/run-all.js --browser`): ' + tiers.browser.join(', '));
  }
  if (tiers.audit.length) console.log('audits (reports, run by hand): ' + tiers.audit.join(', '));
  if (tiers.unclassified.length) {
    console.log('\nUNCLASSIFIED — these run NOWHERE. Name them *_tests.js / *-tests.js, or add them to QUICK_EXTRA, BROWSER or AUDITS in tests/run-all.js:');
    tiers.unclassified.forEach(n => console.log('  ' + n));
  }
  if (receiptFile) {
    writeReceipt(receiptFile, { before, after: fingerprint(), results, red, firstRed, recovered,
                                recheck: { ran: plan.ran, why: plan.why, max_red: RECHECK.maxRed, alone_runs: RECHECK.aloneRuns,
                                           kept: plan.kept, base: changedRC ? changedRC.base : null,
                                           app_changed: changedRC ? changedRC.app : null, version_only: changedRC ? changedRC.versionOnly : null },
                                unclassified: tiers.unclassified.length,
                                fast, only, quick: want.quick, browser: want.browser, gate, plantsRanFor });
  }
  process.exit(red.length || tiers.unclassified.length ? 1 : 0);
}

module.exports = { RECHECK, recheckPlan, changedForRecheck, namesChangedApp, stripVersion, suiteSourceWithHelpers, suiteChain, changedTests, classify, discover, usesBrowser, QUICK_EXTRA, BROWSER, AUDITS, fingerprint, receiptTier, writeReceipt, coreList };
if (require.main === module) main();
