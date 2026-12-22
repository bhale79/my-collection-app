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
// touches a CORE file unless the receipt's tier is "full+browser" (--all),
// "gate" (--gate) or "ship" (--ship, with a "ship" record that covers what is
// staged — see THE SHIP GATE below). Nothing untested, or changed after
// testing, can go out.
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
//   - (RETIRED 2026-12-22, fastgate — [stated] Brad "Yes" to PLAN_2026-12-22_FAST_RELEASE_GATE.md)
//     the red suite's source used to be kept red when it named an app file this tree
//     changes. wanthand v0.9.2236 lost an hour to kw_book_tests B3 (a fixed 80 ms wait, green
//     alone 5/5) that way. The app files are still recorded (recheck.app_changed); a suite
//     whose CHAIN holds a changed tests/ file is still kept red (round 3, above).
// One red in the alone runs and it stays red. The receipt keeps everything:
// first_run_red, recovered (each suite's full-run FAIL lines + every alone run),
// recheck (ran / why not). `red` is what is STILL red; `passed` is true only when
// nothing is. receipt_guard.py checks the recovered list again on Brad's PC.
//
// THE SHIP GATE RUNS WHAT THE RELEASE TOUCHES (2026-12-22, fastgate). [stated] Brad 2026-12-21
// 22:48 ET "We have to relook at how we test everything. We can't take hours to update the
// app." → 2026-12-22 09:16 ET "Yes" (PLAN_2026-12-22_FAST_RELEASE_GATE.md). wanthand v0.9.2236
// took 2 hours to build and 6 to get through four 62-minute --gate runs.
//   node tests/run-all.js --ship --receipt /abs/ship_vNNNN.receipt.json
// runs (shipChanges / shipSelect, below — the runner picks; no hand-typed --with list):
//   - every quick suite that opens no page (the small checks, ~10 min in all);
//   - every suite (quick or browser tier) whose source — its file plus every tests/ file it
//     requires — names a function, class, const or window.X this tree CHANGES in an app file.
//     acorn reads the old and new file down to the top-level names AND the names at the top
//     of an IIFE body (most app files are wrapped in one); a name whose source mentions a
//     changed name counts as changed too, followed through, so the export a suite names is
//     caught when only its helper changed (review 2026-12-22, B1);
//   - every suite that OPENS THE PAGE (its chain mentions index.html) when the change is
//     page-wide: code that runs as the page loads was added, changed or moved, or an app
//     file that is not JavaScript changed (index.html beyond its stamps, app.css, a picture)
//     or sw.js changed (review B1c, S2, S3);
//   - every suite this tree adds or changes, and every suite that requires a changed tests/ file;
//   - the CORE SMOKE set (tests/lib/core-smoke.json) when a CORE app file changes — the
//     receipt says smoke_ran only when EVERY suite on that list was found and run (review S4);
//   - EVERYTHING when git can't say what changed, something outside app/ and tests/ changed,
//     an app file will not parse, acorn is missing, or this tree changes the runner itself or
//     tests/lib/core-*.json — the runner cannot pick its own suites; such a release ships on
//     --gate (review S1).
// Planted proofs as --gate (only changed suites run theirs). Receipt tier "ship" with a "ship"
// record of what it saw and picked; receipt_guard.py accepts it for CORE only on the FINAL
// bytes (never as a builder's quick-gate receipt — review B2) and only when the record covers
// every staged app and tests/ file, every staged suite, and the smoke. The full run (--all)
// stays EVERY NIGHT and catches what the pick leaves: a suite that reaches a changed function
// only through a caller it does not name, onclick / window[...] dispatch, words read through
// a function.
// The re-check alone (below) no longer keeps a suite red because it names a changed app file —
// kw_book_tests (an 80 ms wait, green alone 5/5) cost wanthand a whole hour that way.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn, execSync, execFileSync } = require('child_process');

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
  if (o.ship && !o.only) return 'ship';   // fastgate (2026-12-22)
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
    plants: (o.gate || o.ship) ? { mode: 'gate', ran_for: (o.plantsRanFor || []).slice().sort(), skipped_in: o.results.filter(r => r.plantsSkipped).length } : { mode: 'all' },
    ship: o.shipRec || undefined,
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

// ── --ship: what this tree changes, read down to the top-level names (fastgate, 2026-12-22) ──
let acorn = null;
try { acorn = require('acorn'); } catch (e) { acorn = null; }
const IDENT_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
// The statements an IIFE runs — (function(){…})(), (() => {…})(), !function(){…}(),
// (function(){…}).call(this) — or null. Most app files are wrapped in one (review B1).
function iifeBody(e) {
  if (!e) return null;
  if (e.type === 'UnaryExpression') e = e.argument;
  if (!e || e.type !== 'CallExpression') return null;
  let f = e.callee;
  if (f && f.type === 'MemberExpression' && !f.computed && f.property && /^(call|apply)$/.test(f.property.name)) f = f.object;
  if (f && (f.type === 'FunctionExpression' || f.type === 'ArrowFunctionExpression') && f.body && f.body.type === 'BlockStatement') return f.body.body;
  return null;
}
// window.X / globalThis.X / self.X on the left of an = → X, else null
function windowName(left) {
  return left && left.type === 'MemberExpression' && !left.computed && left.object && left.object.type === 'Identifier' &&
    /^(window|globalThis|self)$/.test(left.object.name) && left.property && left.property.type === 'Identifier' ? left.property.name : null;
}
// A.b(.c…) = / A[k] = → 'A'; window.A.b = / window.A[k] = → 'window.A'; else null
function memberRoot(left) {
  if (!left || left.type !== 'MemberExpression') return null;
  const chain = [];
  let o = left;
  while (o && o.type === 'MemberExpression') { chain.unshift(o); o = o.object; }
  if (!o || o.type !== 'Identifier') return null;
  if (/^(window|globalThis|self)$/.test(o.name)) {
    const first = chain[0];
    return chain.length > 1 && !first.computed && first.property && first.property.type === 'Identifier' ? 'window.' + first.property.name : null;
  }
  return o.name === 'module' || o.name === 'exports' ? null : o.name;
}
// The top-level shape of a script → { named: { key: its source }, order: [..], ok }.
//   named: every function / class / const / let / var declared at the top level OR at the top of an
//     IIFE's body, and every window.X = … ('window.X'); module.exports = … is '#exports'.
//   order: the pieces whose ORDER matters as the page loads — 'D:name' (a class or variable),
//     'E:window.X' (an export) and 'L:<source>' for any other code (a listener, a call): code that
//     runs as the page loads. Function declarations are hoisted, so they are not in it.
// ok false: no acorn, or the file does not parse.
function topDecls(src) {
  if (!acorn) return { named: {}, order: [], ok: false };
  let ast;
  try { ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true, allowReturnOutsideFunction: true }); }
  catch (e) { return { named: {}, order: [], ok: false }; }
  const named = {}, order = [];
  const put = (k, txt) => { named[k] = (named[k] || '') + txt; };
  const walk = stmts => {
    for (const n of stmts) {
      const txt = src.slice(n.start, n.end);
      if (n.type === 'EmptyStatement' || (n.type === 'ExpressionStatement' && n.directive)) continue;   // ; and 'use strict'
      if (n.type === 'ReturnStatement') continue;   // an IIFE's return: the name it is assigned to already holds the whole IIFE
      if (n.type === 'FunctionDeclaration' && n.id) { put(n.id.name, txt); continue; }
      if (n.type === 'ClassDeclaration' && n.id) { put(n.id.name, txt); order.push('D:' + n.id.name); continue; }
      if (n.type === 'VariableDeclaration' && n.declarations.every(d => d.id && d.id.type === 'Identifier')) {
        n.declarations.forEach(d => { put(d.id.name, txt); order.push('D:' + d.id.name); const ib = iifeBody(d.init); if (ib) walk(ib); });
        continue;
      }
      if (n.type === 'ExpressionStatement') {
        const e = n.expression, ib = iifeBody(e);
        if (ib) { walk(ib); continue; }
        if (e.type === 'AssignmentExpression' && e.operator === '=' && windowName(e.left)) {
          const k = 'window.' + windowName(e.left);
          put(k, txt); order.push('E:' + k);
          const ib2 = iifeBody(e.right); if (ib2) walk(ib2);
          continue;
        }
        if (e.type === 'AssignmentExpression' && /^module\.exports\b/.test(src.slice(e.left.start, e.left.end))) { put('#exports', txt); continue; }
        // A.b.c = … / window.A.b = … / window.A[k] = …: it fills in a name declared elsewhere — part of that name
        const root = e.type === 'AssignmentExpression' ? memberRoot(e.left) : null;
        if (root) { put(root, txt); order.push('A:' + txt.replace(/\s+/g, ' ')); continue; }
      }
      if (n.type === 'TryStatement' && !n.finalizer && n.handler && n.handler.body.body.length === 0) { walk(n.block.body); continue; }   // try { … } catch (e) {}
      if (n.type === 'IfStatement' && !n.alternate && /typeof\s+(window|globalThis|self|module)\b/.test(src.slice(n.test.start, n.test.end))) {
        walk(n.consequent.type === 'BlockStatement' ? n.consequent.body : [n.consequent]);
        continue;
      }
      order.push('L:' + txt.replace(/\s+/g, ' '));
    }
  };
  walk(ast.body);
  return { named, order, ok: true };
}
// Old and new source → { names, pageWide, byFile, unreadable }.
//   names: every top-level name whose source differs, appeared or went — PLUS every name in the
//     same file whose source mentions one of those, followed through (suites name the export
//     window.rrDismissGuard, not the helper it calls — review B1).
//   pageWide: code that runs as the page loads was added, removed, changed or MOVED (a const
//     moved below its first use throws at load — review S2): every page suite counts.
//   byFile: module.exports changed — suites that load the file by name count.
//   unreadable: either side would not parse (or no acorn) — the caller runs EVERYTHING (review B1d).
function changedTopNames(oldSrc, newSrc) {
  const a = topDecls(oldSrc == null ? '' : oldSrc), b = topDecls(newSrc == null ? '' : newSrc);
  if (!a.ok || !b.ok) return { names: [], pageWide: false, byFile: false, unreadable: true };
  const keys = new Set(Object.keys(a.named).concat(Object.keys(b.named)));
  const changed = new Set();
  keys.forEach(k => { if (a.named[k] !== b.named[k]) changed.add(k); });
  const bare = k => k.replace(/^window\./, '');
  const users = {};   // identifier → the keys whose source (old or new) mentions it
  keys.forEach(k => {
    new Set(((a.named[k] || '') + ' ' + (b.named[k] || '')).match(/[A-Za-z_$][A-Za-z0-9_$]*/g) || []).forEach(id => {
      if (!Object.prototype.hasOwnProperty.call(users, id)) users[id] = [];
      users[id].push(k);
    });
  });
  const queue = Array.from(changed);
  while (queue.length) {
    const id = bare(queue.shift());
    (Object.prototype.hasOwnProperty.call(users, id) ? users[id] : []).forEach(u => { if (!changed.has(u)) { changed.add(u); queue.push(u); } });
  }
  const la = a.order.filter(x => x[0] === 'L'), lb = b.order.filter(x => x[0] === 'L');
  let pageWide = la.join('\n') !== lb.join('\n');
  if (!pageWide) {   // the same pieces, in a new order?
    const inA = new Set(a.order), inB = new Set(b.order);
    pageWide = a.order.filter(x => inB.has(x)).join('\n') !== b.order.filter(x => inA.has(x)).join('\n');
  }
  const names = Array.from(new Set(Array.from(changed).map(bare).filter(n => IDENT_RE.test(n)))).sort();
  return { names, pageWide, byFile: changed.has('#exports'), unreadable: false };
}
// Lines in one text and not the other (both ways), as a multiset.
function changedLines(a, b) {
  const count = {};
  String(a || '').split('\n').forEach(l => { l = l.trim(); if (l) count[l] = (count[l] || 0) + 1; });
  String(b || '').split('\n').forEach(l => { l = l.trim(); if (l) count[l] = (count[l] || 0) - 1; });
  return Object.keys(count).filter(l => count[l] !== 0);
}
// The ids, classes, data-* and onclick functions on lines of markup → names a suite would use.
function markupNames(lines) {
  const out = new Set();
  lines.forEach(l => {
    (l.match(/\bid\s*=\s*["']([^"']+)["']/g) || []).forEach(m => out.add(m.replace(/^[^"']*["']|["']$/g, '')));
    (l.match(/\b(?:class|name|for)\s*=\s*["']([^"']+)["']/g) || []).forEach(m => m.replace(/^[^"']*["']|["']$/g, '').split(/\s+/).forEach(c => c && out.add(c)));
    (l.match(/\bdata-[a-z0-9-]+/g) || []).forEach(m => out.add(m));
    (l.match(/\bon[a-z]+\s*=\s*["'][^"']*["']/g) || []).forEach(m => (m.match(/[A-Za-z_$][A-Za-z0-9_$]*(?=\s*\()/g) || []).forEach(f => out.add(f)));
  });
  return Array.from(out).filter(n => n.length > 2 && !/^(v|js|css|html|png|svg)$/.test(n));
}
// An app HTML file, old and new (version stamps already stripped) → { names, pageWide, markup }.
//   pageWide: an inline <script> changed, a stylesheet link changed, or a <script src> was added,
//     dropped or moved for a file this tree does not itself add or delete (its code now runs —
//     or stops running — on every page). keep(file) says whether that file is new/deleted here.
//   names: the ids, classes, data-* and onclick functions on the markup lines that changed.
//   markup: some markup line changed (the page smoke walks run).
function htmlChanges(oldSrc, newSrc, newOrGone) {
  const parse = h => {
    h = String(h || '');
    const srcs = [], inline = [];
    const rest = h.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (m, attrs, body) => {
      const sm = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
      if (sm) srcs.push(sm[1].replace(/^\.\//, '').replace(/\?.*$/, '')); else inline.push(body.replace(/\s+/g, ' ').trim());
      return '';
    });
    const links = (rest.match(/<link\b[^>]*>/gi) || []).map(x => x.replace(/\?v=[^"']*/g, '').replace(/\s+/g, ' '));
    return { srcs, inline: inline.join('\n'), links: links.join('\n'), rest };
  };
  const a = parse(oldSrc), b = parse(newSrc);
  let pageWide = a.inline !== b.inline || a.links !== b.links;
  const inA = new Set(a.srcs), inB = new Set(b.srcs);
  a.srcs.concat(b.srcs).forEach(f => { if ((inA.has(f) !== inB.has(f)) && !newOrGone('app/' + f)) pageWide = true; });
  if (a.srcs.filter(f => inB.has(f)).join() !== b.srcs.filter(f => inA.has(f)).join()) pageWide = true;
  const lines = changedLines(a.rest, b.rest);
  return { names: markupNames(lines), pageWide, markup: lines.length > 0 };
}
// An app CSS file, old and new → { names: the classes and ids of every rule that changed, pageWide:
// a changed rule has no class or id (body, button, * …: it styles the whole page) }.
function cssChanges(oldSrc, newSrc) {
  const rules = c => String(c || '').replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(r => r.replace(/\s+/g, ' ').trim()).filter(r => r && r !== '}');
  const lines = changedLines(rules(oldSrc).join('\n'), rules(newSrc).join('\n'));
  const names = new Set();
  let pageWide = false;
  lines.forEach(r => {
    const sel = r.split('{').slice(0, -1).join('{') || r;
    const toks = sel.match(/[.#](-?[A-Za-z_][A-Za-z0-9_-]*)/g) || [];
    if (!toks.length && /[{]/.test(r) && !/^@(font-face|keyframes|import)/.test(sel.trim())) pageWide = true;
    toks.forEach(t => names.add(t.slice(1)));
  });
  return { names: Array.from(names), pageWide };
}
function smokeFile() {
  try { return JSON.parse(fs.readFileSync(path.join(TESTS, 'lib', 'core-smoke.json'), 'utf8')) || {}; } catch (e) { return {}; }
}
function smokeList() { return smokeFile().smoke || []; }
// The whole-page walks a markup or CSS change runs (core-smoke.json "page"): cheap screen checks.
function pageSmokeList() { return smokeFile().page || []; }
const SHIP_STOCK = ['init', 'render', 'state', 'data', 'cfg', 'opts', 'log', 'run', 'start', 'esc', 'str', 'num', 'arr', 'obj', 'key', 'val', 'tmp', 'res', 'out', 'err', 'url', 'map', 'set', 'get', 'now', 'add', 'self', 'win', 'doc', 'nav', 'max', 'min', 'pad', 'fmt', 'msg', 'row', 'col', 'box', 'btn', 'div', 'span', 'name', 'type', 'text', 'list', 'item', 'items', 'show', 'hide', 'open', 'close', 'paint', 'draw', 'build', 'load', 'save', 'reset', 'update', 'refresh', 'words', 'WORDS', 'CFG', 'config'];
// The runner and its two lists decide what runs: a tree that changes them cannot pick its own
// suites (review S1) — --ship runs EVERYTHING and receipt_guard.py wants --gate or --all.
const SHIP_SELF = /^tests\/(run-all\.js|lib\/core-[^/]+\.json)$/;
// What this tree changes against origin/main, for --ship. opts.ignore: repo paths to leave out
// (the receipt being written). → { base, everything: why|null, app: [paths], tests: [paths],
// versionOnly: [paths], names: [..], pageWide: [basenames], wholeFiles: [basenames] }.
function shipChanges(opts) {
  opts = opts || {};
  const opt = { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 };
  const none = { versionOnly: [], names: [], pageWide: [], wholeFiles: [] };
  const ignore = new Set(opts.ignore || []);
  let base = '', all = [];
  try {
    base = execSync('git rev-parse origin/main', opt).toString().trim();
    const out = execSync('git diff --no-renames --name-only origin/main --', opt).toString();
    // a file whose bytes origin/main already holds is not a change (a clone whose HEAD or index is behind origin/main)
    const sameAsMain = x => { try { return execFileSync('git', ['hash-object', '--', x], opt).toString().trim() === execFileSync('git', ['rev-parse', 'origin/main:' + x], opt).toString().trim(); } catch (e) { return false; } };
    const mutable = new Set(coreList().mutable || []);
    const notRelease = x => x === 'node_modules' || /^node_modules\//.test(x) || x === 'Scott_Inventory_TEST_FIXTURE.xlsx' || ignore.has(x);
    const extra = execSync('git ls-files --others --exclude-standard', opt).toString();
    all = Array.from(new Set((out + '\n' + extra).split('\n').map(x => x.trim()).filter(Boolean).filter(x => !mutable.has(x) && !notRelease(x) && !sameAsMain(x)))).sort();
  } catch (e) {
    return Object.assign({ base: '', everything: 'git could not list what this tree changes against origin/main', app: [], tests: [] }, none);
  }
  const app = all.filter(x => /^app\//.test(x)), tests = all.filter(x => /^tests\//.test(x));
  const res = { base, everything: null, app, tests, versionOnly: [], names: [], pageWide: [], wholeFiles: [], markup: false };
  const outside = all.filter(x => !/^(app|tests)\//.test(x));
  if (outside.length) { res.everything = 'this tree changes files outside app/ and tests/ (' + outside.slice(0, 4).join(', ') + ') — suites run tools/ too'; return res; }
  const self = tests.filter(x => SHIP_SELF.test(x));
  if (self.length) { res.everything = 'this tree changes the runner or its lists (' + self.join(', ') + ') — it cannot pick its own suites; ship it on --gate'; return res; }
  // acorn reads the changed names; without it nothing can be narrowed safely → everything
  if (!acorn && app.some(x => /\.js$/.test(x))) { res.everything = 'acorn is not installed (npm install --ignore-scripts) — the changed names cannot be read'; return res; }
  const names = new Set(), pageWide = new Set(), whole = new Set();
  const readNow = p => { try { return fs.readFileSync(path.join(ROOT, p), 'utf8'); } catch (e) { return null; } };
  const readWas = p => { try { return execFileSync('git', ['show', 'origin/main:' + p], opt).toString(); } catch (e) { return null; } };
  const newOrGone = p => app.indexOf(p) >= 0 && (readNow(p) == null || readWas(p) == null);
  for (const p of app) {
    if (versionOnlyTrio(p, opt)) { res.versionOnly.push(p); continue; }
    const baseName = p.split('/').pop();
    const now = readNow(p), was = readWas(p);
    if (/\.html?$/.test(p)) {   // markup: its ids, classes and onclick names; page-wide only when scripts or styles change
      const h = htmlChanges(stripVersion(was || ''), stripVersion(now || ''), newOrGone);
      h.names.forEach(n => names.add(n));
      if (h.pageWide) pageWide.add(baseName);
      if (h.markup) res.markup = true;
      continue;   // never by file name: every page suite opens index.html
    }
    if (/\.css$/.test(p)) {   // styles: the classes and ids of the changed rules; page-wide for a rule with none
      const c = cssChanges(was, now);
      c.names.forEach(n => names.add(n));
      if (c.pageWide) pageWide.add(baseName);
      res.markup = true;
      whole.add(baseName);
      continue;
    }
    if (/\.(pdf|png|jpe?g|gif|svg|webp|ico|mp4|webm|vtt|mp3|woff2?|ttf)$/i.test(p)) { whole.add(baseName); continue; }   // a file the page links: suites that name it
    if (!/\.js$/.test(p)) { pageWide.add(baseName); whole.add(baseName); continue; }   // data, a manifest, anything else: the whole page
    const c = changedTopNames(was, now);
    if (c.unreadable) { res.everything = p + ' does not parse — its changed names cannot be read'; return res; }
    c.names.forEach(n => names.add(n));
    if (c.pageWide && p !== 'app/sw.js') pageWide.add(baseName);   // the service worker runs beside the page, not in it
    if (c.pageWide || c.byFile || p === 'app/sw.js') whole.add(baseName);
  }
  res.names = Array.from(names).sort();
  res.pageWide = Array.from(pageWide).sort();
  res.wholeFiles = Array.from(whole).sort();
  return res;
}
// Which suites does a --ship run take? Pure. o = { quick, browser: [names], usesBrowser(name),
// chain(name) → { src, uses, unreadable }, ch: shipChanges(), smoke: [names], core: [paths] }
// → { items: [{ name, tier, why }], left: [names not run], smoke: bool (every smoke suite was
// picked), smokeList: [the smoke it needed], smokeMissing: [smoke suites it could not pick],
// pageSmokeList / pageSmokeMissing (the same for o.pageSmoke, run when markup, styles or
// page-wide code changed), coreHit }.
function shipSelect(o) {
  const ch = o.ch || {};
  const items = [], left = [];
  const coreSet = new Set(o.core || []);
  const coreHit = (ch.app || []).filter(p => coreSet.has(p) && (ch.versionOnly || []).indexOf(p) < 0);
  const smokeWanted = coreHit.length ? (o.smoke || []).slice() : [];
  const smoke = new Set(smokeWanted);
  const changedSuites = new Set((ch.tests || []).filter(x => /^tests\/[^/]+\.js$/.test(x)).map(x => x.slice(6)));
  if ((ch.tests || []).indexOf('tests/run-all.js') >= 0) changedSuites.add('run_all_tests.js');   // the runner's own proof
  const changedTestFiles = new Set(ch.tests || []);
  const otherTestBase = (ch.tests || []).filter(x => !/\.(js|md)$/.test(x)).map(x => x.split('/').pop());   // fixtures, data
  const esc = n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // a name of 1–2 letters or a stock word (an IIFE's private t(), init()) is in every suite's source;
  // the names that call it are in ch.names already (changedTopNames follows callers), so it is left out
  const nameRes = (ch.names || []).filter(n => n.length > 2 && SHIP_STOCK.indexOf(n) < 0).map(n => ({ n, re: new RegExp('(^|[^A-Za-z0-9_$])' + esc(n) + '(?![A-Za-z0-9_$])') }));
  const pageWide = ch.pageWide || [];
  const pageSmokeWanted = (ch.markup || pageWide.length) ? (o.pageSmoke || []).slice() : [];
  const pageSmoke = new Set(pageSmokeWanted);
  const why = (name, tier) => {
    if (ch.everything) return 'everything: ' + ch.everything;
    if (tier === 'quick' && !o.usesBrowser(name)) return 'small check';
    if (changedSuites.has(name)) return 'this tree adds or changes it';
    if (smoke.has(name)) return 'core smoke (' + coreHit.slice(0, 2).join(', ') + ')';
    if (pageSmoke.has(name)) return 'page smoke (markup, styles or page-wide code changed)';
    const c = o.chain(name) || { src: '', uses: [] };
    if (c.unreadable) return 'its source could not be read';
    const tu = (c.uses || []).filter(u => u !== 'tests/' + name && changedTestFiles.has(u));
    if (tu.length) return 'requires ' + tu[0];
    const nh = nameRes.find(x => x.re.test(c.src));
    if (nh) return 'names ' + nh.n;
    const wh = (ch.wholeFiles || []).find(b => c.src.indexOf(b) >= 0);
    if (wh) return 'names ' + wh;
    if (pageWide.length && c.src.indexOf('index.html') >= 0) return 'opens the page — page-wide change in ' + pageWide.slice(0, 2).join(', ');
    const fx = otherTestBase.find(b => c.src.indexOf(b) >= 0);
    if (fx) return 'reads ' + fx;
    return '';
  };
  (o.quick || []).forEach(name => { const w = why(name, 'quick'); if (w) items.push({ name, tier: 'quick', why: w }); else left.push(name); });
  (o.browser || []).forEach(name => { const w = why(name, 'browser'); if (w) items.push({ name, tier: 'browser', why: w }); else left.push(name); });
  const picked = new Set(items.map(i => i.name));
  const smokeMissing = smokeWanted.filter(n => !picked.has(n));
  const pageSmokeMissing = pageSmokeWanted.filter(n => !picked.has(n));
  return { items, left, smoke: coreHit.length > 0 && smokeWanted.length > 0 && smokeMissing.length === 0, smokeList: smokeWanted, smokeMissing,
           pageSmokeList: pageSmokeWanted, pageSmokeMissing, coreHit };
}

// RE-CHECK ALONE: which red suites may be run again alone? Pure.
//   red: [{ name, tier }] of the red suites; whole: a whole run that writes a
//   receipt (no --only, no --fast); changed: changedForRecheck() or null;
//   unclassified: how many files run nowhere; namesApp: { suite: [what keeps it
//   red — the changed tests/ files its chain requires] } (the name is historical).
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
    else if (hits.length) kept.push({ name: r.name, why: 'it requires ' + hits.join(', ') + ', which this tree changes' });
    else names.push(r.name);
  });
  const keptWhy = kept.map(k => k.name + ': ' + k.why).join('; ');
  if (!names.length) return { ran: false, why: 'no red suite may be re-checked (' + keptWhy + ')', names, kept };
  return { ran: true, why: 'up to ' + RECHECK.maxRed + ' red; its own file and every test file it requires unchanged' + (kept.length ? ' (not re-checked — ' + keptWhy + ')' : ''), names, kept };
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
  const ship = argv.includes('--ship');
  if (ship && gate) { console.error('run-all: --ship and --gate are two different gates — pick one'); return process.exit(2); }   // fastgate (2026-12-22): see THE SHIP GATE at the top
  const want = { quick: !argv.includes('--browser') || argv.includes('--all') || gate || ship, browser: argv.includes('--browser') || argv.includes('--all') || gate || ship };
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

  let shipRec = null;
  if (ship) {
    const ra = argv.indexOf('--receipt');
    const rel = ra >= 0 ? path.relative(ROOT, path.resolve(String(argv[ra + 1] || ''))).split(path.sep).join('/') : '';
    const ch = shipChanges({ ignore: rel && !/^\.\./.test(rel) ? [rel] : [] });   // a receipt written inside the repo is not a release change
    const cl = coreList();
    const sel = shipSelect({ quick: items.filter(i => i.tier === 'quick').map(i => i.name), browser: items.filter(i => i.tier === 'browser').map(i => i.name),
                             usesBrowser, chain: suiteChain, ch, smoke: smokeList(), pageSmoke: pageSmokeList(), core: cl.core || [] });
    items = sel.items.map(i => ({ name: i.name, tier: i.tier }));
    leftForNight = sel.left;
    shipRec = { base: ch.base, everything: ch.everything, app_changed: ch.app, tests_changed: ch.tests, version_only: ch.versionOnly,
                names: ch.names, page_wide: ch.pageWide, whole_files: ch.wholeFiles, core_hit: sel.coreHit,
                smoke: sel.smokeList, smoke_missing: sel.smokeMissing, smoke_ran: sel.smoke, markup: !!ch.markup,
                page_smoke: sel.pageSmokeList, page_smoke_missing: sel.pageSmokeMissing,
                picked: sel.items.reduce((m, i) => { m[i.name] = i.why; return m; }, {}), left_for_night: sel.left.length };
    console.log('ship: ' + (ch.everything ? 'EVERYTHING — ' + ch.everything : items.length + ' suite(s) picked from what this tree changes (' + ch.app.length + ' app file(s), ' +
                ch.names.length + ' changed name(s)' + (ch.pageWide.length ? ', page-wide: ' + ch.pageWide.join(', ') : '') + (ch.wholeFiles.length ? ', by file name: ' + ch.wholeFiles.join(', ') : '') + (sel.smoke ? ', core smoke: ' + sel.coreHit.join(', ') : '') +
                '); ' + sel.left.length + ' left for the nightly --all'));
    if (sel.pageSmokeMissing.length) console.log('SHIP: PAGE SMOKE MISSING — ' + sel.pageSmokeMissing.join(', ') + ' (in tests/lib/core-smoke.json "page" but not found) — receipt_guard.py will refuse this receipt; fix the list');
    if (sel.smokeMissing.length) console.log('SHIP: CORE SMOKE MISSING — ' + sel.smokeMissing.join(', ') + ' (in tests/lib/core-smoke.json but not found) — receipt_guard.py will refuse this receipt for a CORE release; fix the list');
  }
  let plantsRanFor = [];
  if (gate || ship) {
    const ch = changedTests();
    items.forEach(i => { if (ch && !ch.has(i.name)) PLANTS_OFF.add(i.name); else plantsRanFor.push(i.name); });
    console.log((ship ? 'ship' : 'gate') + ': planted proofs skipped for ' + PLANTS_OFF.size + ' unchanged suite(s); they run for ' + (ch ? plantsRanFor.length + ' changed/new suite(s)' : 'ALL suites (git could not list the changes)') + '. Every planted proof runs nightly (--all).');
  }
  console.log('run-all — ' + items.length + ' suite' + (items.length === 1 ? '' : 's') +
              ' (' + (gate ? 'GATE: ' : '') + (ship ? 'SHIP: ' : '') + (want.quick ? (fast ? 'fast' : 'quick') : '') + (want.quick && want.browser ? ' + ' : '') + (want.browser ? 'browser' : '') + (only ? ', only "' + only + '"' : '') + (withs.length ? ', with ' + withs.join(',') : '') +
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
    // fastgate (2026-12-22): only the tests/ files it requires decide now — naming a changed APP file no longer keeps it red
    namesApp[r.name] = ch.unreadable ? ['(its source or a helper could not be read)'] : testHits;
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
  if (gate || ship) console.log('planted proofs skipped (run nightly) in ' + plantSkips + ' suite(s)');
  if (ship && leftForNight.length) console.log('left for the nightly --all (nothing this tree changes reaches them): ' + leftForNight.length);
  if (fast && leftForNight.length) console.log('left for the overnight run (whole-page suites, --fast): ' + leftForNight.length);
  if (!want.browser && tiers.browser.length && !only && !ship) {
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
                                fast, only, quick: want.quick, browser: want.browser, gate, ship, shipRec, plantsRanFor });
  }
  process.exit(red.length || tiers.unclassified.length ? 1 : 0);
}

module.exports = { topDecls, changedTopNames, htmlChanges, cssChanges, shipChanges, shipSelect, smokeList, pageSmokeList, RECHECK, recheckPlan, changedForRecheck, stripVersion, suiteSourceWithHelpers, suiteChain, changedTests, classify, discover, usesBrowser, QUICK_EXTRA, BROWSER, AUDITS, fingerprint, receiptTier, writeReceipt, coreList };
if (require.main === module) main();
