// ══ tests/lib/version-trio.js — the trio, checked WITHOUT naming the version ══
//
// Written v0.9.1784. Three suites carried this block, each with the version
// number typed into an ESCAPED regex:
//
//     ok('APP_VERSION v0.9.1783', /const APP_VERSION = 'v0\.9\.1783';/.test(cfg));
//     ok('CACHE_NAME is the version + 10', /const CACHE_NAME = 'mca-v1793';/.test(sw));
//     ok('index.html stamps every asset at 1783 and none at 1782', ...79...);
//
// So EVERY release had to hand-edit three test files that have nothing to do
// with what changed — ten releases in a row, all three, every time. Worse, the
// escaped dots are easy to half-update: replacing the plain string "v0.9.1783"
// fixes the visible label and leaves the regex still testing the OLD number,
// and the suite then fails naming the NEW version. That cost time twice in one
// hour on v0.9.1769.
//
// The version is not a fact a test should know. It is a fact the APP states,
// once, in config.js. Everything else is DERIVED from it here:
//
//   CACHE_NAME  must be 'mca-v' + (N + 10)
//   index.html  every ?v= stamp must equal N — not "none at N-1", which only
//               ever caught the version immediately before and let a stamp
//               stranded at 1502 sail through
//   index.html  every local .js/.css it loads must CARRY a stamp, which the
//               old count of 79 could not check: an unstamped new script has
//               no ?v= at all, so it never showed up in that count
//
// A version bump now touches app/config.js, app/sw.js and app/index.html. No
// test file. And the checks got stronger, not weaker.
//
// ── appfiles (2026-12-12): the version moved to app/version.js and every other
// stamp became the file's own fingerprint (tests/lib/stamps-lib.js). The rule
// above still holds — the version is typed in ONE place — and the checks got
// stronger again: every stamp is checked against the real BYTES of its file,
// not against "the version". A version bump now touches app/version.js,
// app/sw.js and app/index.html, all written by `node tools/stamps.js --version`.

'use strict';
const fs = require('fs');
const path = require('path');
const S = require('./stamps-lib');

const APPDIR = path.join(__dirname, '..', '..', 'app');
const rd = f => fs.readFileSync(path.join(APPDIR, f), 'utf8');

// Read the ONE declared version (version.js). Everything below is derived from it.
// src may carry { ver, cfg, sw, ix } to check other text than the files on disk;
// the bytes each stamp is checked against are always the real app files.
function trioFacts(src) {
  src = src || {};
  const ver = src.ver !== undefined ? src.ver : rd('version.js');
  const cfg = src.cfg !== undefined ? src.cfg : rd('config.js');
  const sw  = src.sw  !== undefined ? src.sw  : rd('sw.js');
  const ix  = src.ix  !== undefined ? src.ix  : rd('index.html');
  const mV = /const APP_VERSION = '(v0\.9\.(\d+))';/.exec(ver);
  const mC = /const CACHE_NAME = '(mca-v(\d+))';/.exec(sw);
  const assets = S.assetsOf(ix).map(a => ({ file: a.file.replace(/^\.\//, ''), stamped: a.stamp !== null, at: a.stamp }));
  return {
    version: mV && mV[1],
    n: mV ? parseInt(mV[2], 10) : null,
    cacheName: mC && mC[1],
    cacheN: mC ? parseInt(mC[2], 10) : null,
    stampCount: assets.filter(a => a.stamped).length,
    assets,
    unstamped: assets.filter(a => !a.stamped).map(a => a.file),
    cfgDeclares: /const APP_VERSION\s*=/.test(cfg),
    problems: S.problems(APPDIR, { ver, cfg, sw, ix }),
  };
}

// `ok` is the caller's own assert, so a failure reads in that suite's voice.
function checkTrio(ok, src) {
  const t = trioFacts(src);
  const p = t.problems;
  const about = rx => p.filter(x => rx.test(x));
  ok('version.js declares ONE version, and it is the only place it is typed',
     !!t.version && !about(/version\.js (has no|must declare)/).length, String(t.version));
  ok('…config.js no longer declares it (it moved to version.js, appfiles)',
     !t.cfgDeclares, 'config.js still has const APP_VERSION');
  ok('sw.js CACHE_NAME is that version + 10 — derived, never typed here',
     t.cacheN === t.n + 10, t.cacheName + ' vs mca-v' + (t.n + 10));
  ok('index.html registers sw.js at the version, and loads version.js first',
     !about(/registers|register \.\/sw\.js|FIRST script/).length, about(/registers|register \.\/sw\.js|FIRST script/).join('; '));
  ok('every local .js/.css index.html loads carries a stamp, and each stamp is its file\'s own fingerprint',
     !about(/stamped|no \?v= stamp|does not exist/).length, about(/stamped|no \?v= stamp|does not exist/).slice(0, 4).join('; '));
  ok('sw.js STAMPS precaches exactly the addresses index.html asks for',
     !about(/STAMPS/).length, about(/STAMPS/).slice(0, 4).join('; '));
  ok('…on a real number of assets, so an emptied index.html cannot pass',
     t.stampCount >= 50, String(t.stampCount));
  return t;
}

module.exports = { trioFacts, checkTrio };
