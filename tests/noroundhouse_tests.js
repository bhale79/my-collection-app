#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// noroundhouse — RETIRED to a pointer by hotabs2 (2026-12-01).
//
// 2026-11-16 Brad put the Roundhouse HO catalog on hold (its rows were read from
// athearn.com; [stated] "put it on hold for now"). 2026-11-28 18:00 CT he said "include
// everything we can. we can always update the list when we get permission", and on
// 2026-11-30 20:45 CT "yes on their own tabs" for the eight biggest Trainz HO makers —
// Roundhouse among them. The new Roundhouse HO tab is read from Trainz only, so the
// catalog comes back (DEPLOY_noroundhouse_READY.md "To put it back").
//
// The full proof of the eight tabs now lives in tests/hotabs2_tests.js and
// tests/sixtabs_tests.js (Roundhouse is in its section A again). This file keeps three
// checks so the hold cannot quietly come back half-way:
//   1  roundhouse_ho is a catalog the app reads (REAL_ERA_IDS, ERAS, ERA_TABS)
//   2  it is NOT on RETIRED_ERA_IDS (or every device would delete the copy it saved)
//   3  the dashboard keeps a piece from a held catalog under its own era (the old P13)
//   P  planted: the old hold line turns 1-2 red; dropping the dashboard line turns 3 red
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const CFG_SRC = fs.readFileSync(path.join(__dirname, '..', 'app', 'config.js'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { console.log((c ? 'PASS' : 'FAIL') + '  ' + n + (c || x === undefined ? '' : '  -> ' + String(x).slice(0, 300))); c ? pass++ : fail++; }
function load(src) {
  const ctx = { window: {}, console, localStorage: undefined, navigator: { userAgent: 'test' }, location: { hostname: 'test', search: '', origin: 'https://test' }, document: undefined,
    setTimeout() {}, setInterval() {}, addEventListener() {} };
  ctx.window.addEventListener = function () {};
  vm.createContext(ctx);
  vm.runInContext(src + '\n;window.__c = { ERAS, REAL_ERA_IDS, ERA_TABS, RETIRED_ERA_IDS, ERA_SCALE, ERA_SCALES_MULTI, RR_DASH_MAKERS };', ctx);
  return ctx.window.__c;
}
function checks(C) {
  return [
    ['1 roundhouse_ho is read: REAL_ERA_IDS, ERAS (tab "Roundhouse HO"), ERA_TABS', C.REAL_ERA_IDS.indexOf('roundhouse_ho') >= 0 && (C.ERAS.roundhouse_ho || {}).prefix === 'Roundhouse HO' && (C.ERA_TABS.roundhouse_ho || {}).items === 'Roundhouse HO'],
    ['2 roundhouse_ho is NOT on RETIRED_ERA_IDS', C.RETIRED_ERA_IDS.indexOf('roundhouse_ho') < 0, JSON.stringify(C.RETIRED_ERA_IDS)],
  ];
}
console.log('\n== the Roundhouse HO catalog is back (Trainz rows) ==');
checks(load(CFG_SRC)).forEach(c => ok(c[0], c[1], c[2]));
console.log('\n== P · planted: the 2026-11-16 hold line ==');
const from = "const RETIRED_ERA_IDS = ['lionelstore_parts'];";
if (CFG_SRC.indexOf(from) < 0) { ok('P0 the RETIRED_ERA_IDS line is where this test expects it', false); }
else {
  const planted = load(CFG_SRC.replace(from, "const RETIRED_ERA_IDS = ['lionelstore_parts', 'roundhouse_ho'];"));
  ok('P1 PLANTED (roundhouse_ho put back on hold): check 2 goes red', !checks(planted)[1][1]);
  const p2 = load(CFG_SRC.replace(", 'roundhouse_ho', 'preiser_ho'", ", 'preiser_ho'"));
  ok('P2 PLANTED (roundhouse_ho out of REAL_ERA_IDS): check 1 goes red', !checks(p2)[0][1]);
}

// 3 — kept from the old P13 (the independent review of hotabs2, 2026-12-01): the dashboard
// line that keeps a piece from an on-hold catalog under its OWN era (dashboard.js _eraOf)
// still has a planted proof. The held catalog is now lionelstore_parts.
console.log('\n== the dashboard keeps a held catalog\'s piece under its own era ==');
const DASH_SRC = fs.readFileSync(path.join(__dirname, '..', 'app', 'dashboard.js'), 'utf8');
function eraOfWith(dashSrc) {
  const C = load(CFG_SRC);
  // dashmakers (2026-12-13): _eraOf now hands a copy with no era to _rrEraOfMaker
  // (the maker → line rule beside it), so the slice runs through that rule too.
  const a = dashSrc.indexOf('function _eraOf(pd)');
  const endMark = "window._rrEraOfMaker = _rrEraOfMaker;";
  const b = dashSrc.indexOf(endMark, a);
  if (a < 0 || b < 0) return { err: '_eraOf / _rrEraOfMaker not found in dashboard.js' };
  const ctx = { ERAS: C.ERAS, RETIRED_ERA_IDS: C.RETIRED_ERA_IDS, ERA_SCALE: C.ERA_SCALE, ERA_SCALES_MULTI: C.ERA_SCALES_MULTI, RR_DASH_MAKERS: C.RR_DASH_MAKERS };
  vm.createContext(ctx);
  const body = dashSrc.slice(a, dashSrc.lastIndexOf('\n', b));
  vm.runInContext(body + '\n;this.__f = _eraOf;', ctx);
  return { held: C.RETIRED_ERA_IDS[0], heldInEras: !!C.ERAS[C.RETIRED_ERA_IDS[0]], got: ctx.__f({ era: C.RETIRED_ERA_IDS[0], manufacturer: 'Lionel' }), pw: ctx.__f({ era: 'Postwar', manufacturer: 'Lionel' }) };
}
const D = eraOfWith(DASH_SRC);
ok('3 a piece saved from a held catalog (' + D.held + ') keeps that era on the dashboard, never Postwar', !D.err && !D.heldInEras && D.got === D.held && D.pw === 'pw', JSON.stringify(D));
const held = "  if (e && typeof RETIRED_ERA_IDS !== 'undefined' && RETIRED_ERA_IDS.indexOf(e) >= 0) return e;\n";
if (DASH_SRC.indexOf(held) < 0) ok('P3 the dashboard held-era line is where this test expects it', false);
else { const D2 = eraOfWith(DASH_SRC.replace(held, '')); ok('P3 PLANTED (the dashboard forgets held eras): check 3 goes red', !D2.err && D2.got !== D2.held, JSON.stringify(D2)); }
console.log('\n' + (fail ? 'FAILURES' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
