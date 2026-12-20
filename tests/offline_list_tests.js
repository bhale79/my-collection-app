// tests/offline_list_tests.js — every file the page loads is also on the offline list (offlinelist, 2026-12-19)
//
// [stated] Brad 2026-12-19 10:08 CT "Yes" (to a builder rule: a new app file also goes on the offline list
// in app/sw.js) → 10:49 CT "Yes" (to a QUICK check that catches it in every builder's normal test run).
// Why: kwbook #149 added app/kw-book.js to the page and to sw.js STAMPS but NOT to SHELL_FILES, the offline
// list. Only the slow browser-tier walk (tests/appfiles-walk.js, ~8 min, never in the --fast lane) saw it, at
// the early train of 2026-12-19, so #149 was pulled and nothing shipped. This suite reads two files and runs in
// well under a second, so it runs in every `node tests/run-all.js --fast`.
//
//   O1  every file in sw.js STAMPS is on SHELL_FILES
//   O2  every local script and stylesheet on app/index.html is on SHELL_FILES
//   O3  floors: the lists were really read (an emptied parse can't pass)
//   P   planted offenders: each one must turn its check red
'use strict';
const fs = require('fs');
const path = require('path');
const S = require('./lib/stamps-lib');

const APP = path.join(__dirname, '..', 'app');
const rd = f => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (detail ? ' — ' + detail : '')); }
}

// The offline list: the quoted './…' entries between `const SHELL_FILES = [` and its closing `];`.
// A commented-out line (// './x.js',) does not count — it starts with //.
function shellList(sw) {
  const a = sw.indexOf('const SHELL_FILES = [');
  if (a < 0) return [];
  const b = sw.indexOf('];', a);
  const body = sw.slice(a, b < 0 ? sw.length : b);
  return [...body.matchAll(/^\s*['"](\.\/[^'"]+)['"]/gm)].map(m => m[1]);
}
// The page's own files: <script src="./x.js…"> and <link … href="./x.css…">.
function pageFiles(ix) {
  return [...ix.matchAll(/<(?:script\b[^>]*\ssrc|link\b[^>]*\shref)="(\.\/[^"?#]+)/g)].map(m => m[1]);
}
// The whole rule, on any pair of texts — the live files and the planted ones go through the same judge.
function judge(sw, ix) {
  const shell = new Set(shellList(sw));
  let stamped = [];
  try { stamped = Object.keys(S.stampsBlock(sw).map); } catch (e) { stamped = []; }
  const page = pageFiles(ix);
  return {
    shellCount: shell.size, stampedCount: stamped.length, pageCount: page.length,
    O1: stamped.filter(k => !shell.has(k)),
    O2: page.filter(k => !shell.has(k)),
  };
}
const red = (r, key) => key === 'O3' ? !(r.shellCount >= 100 && r.stampedCount >= 50 && r.pageCount >= 50) : r[key].length > 0;

const SW = rd('sw.js'), IX = rd('index.html');

console.log('O — the live tree');
const live = judge(SW, IX);
ok('O1 every file in sw.js STAMPS is on the offline list (SHELL_FILES)', !red(live, 'O1'), 'missing: ' + live.O1.join(', '));
ok('O2 every local script and stylesheet on index.html is on the offline list', !red(live, 'O2'), 'missing: ' + live.O2.join(', '));
ok('O3 the lists were really read (offline list ' + live.shellCount + ', stamped ' + live.stampedCount + ', page ' + live.pageCount + ')', !red(live, 'O3'));

console.log('P — planted offenders (each must turn its check red)');
// P1 the kwbook case: a page script whose line is missing from SHELL_FILES.
const victim = './kw-book.js';
const lineRe = new RegExp("^\\s*['\"]" + victim.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "['\"].*\\n", 'm');
// Edit ONLY inside SHELL_FILES — the same name also sits in STAMPS above it.
const inShell = (sw, fn) => { const a = sw.indexOf('const SHELL_FILES = ['), b = sw.indexOf('];', a); return sw.slice(0, a) + fn(sw.slice(a, b)) + sw.slice(b); };
ok('P0 the planted file is really on the live offline list (so P1 tests something)', lineRe.test(SW.slice(SW.indexOf('const SHELL_FILES = ['))));
const sw1 = inShell(SW, s => s.replace(lineRe, ''));
const r1 = judge(sw1, IX);
ok('P1 kw-book.js dropped from SHELL_FILES → O1 red', red(r1, 'O1') && r1.O1.includes(victim));
ok('P1 kw-book.js dropped from SHELL_FILES → O2 red', red(r1, 'O2') && r1.O2.includes(victim));
// P2 the line is there but commented out — still missing.
const sw2 = inShell(SW, s => s.replace(lineRe, m => '  // ' + m.trimStart()));
ok('P2 a commented-out offline line counts as missing → O1 red', red(judge(sw2, IX), 'O1'));
// P3 a brand-new script on the page (no STAMPS entry yet) and not on the offline list → O2 red.
const ix3 = IX.replace(/(<script\b[^>]*\ssrc="\.\/config\.js[^"]*"[^>]*><\/script>)/, '$1\n<script src="./planted-new.js?v=000000000000"></script>');
ok('P3 a new page script missing from the offline list → O2 red', ix3 !== IX && red(judge(SW, ix3), 'O2') && judge(SW, ix3).O2.includes('./planted-new.js'));
// P4 a new stylesheet on the page, not on the list → O2 red.
const ix4 = IX.replace(/(<link\b[^>]*\shref="\.\/app\.css[^"]*"[^>]*>)/, '$1\n<link rel="stylesheet" href="./planted-new.css?v=000000000000">');
ok('P4 a new page stylesheet missing from the offline list → O2 red', ix4 !== IX && red(judge(SW, ix4), 'O2'));
// P5 an emptied / renamed SHELL_FILES → the floor catches it.
ok('P5 SHELL_FILES renamed (nothing read) → O3 red', red(judge(SW.replace('const SHELL_FILES = [', 'const SHELL_FILEZ = ['), IX), 'O3'));
// P6 an index.html with no scripts at all → the floor catches it.
ok('P6 a page with no scripts read → O3 red', red(judge(SW, '<html></html>'), 'O3'));

console.log('');
console.log('offline_list_tests: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
