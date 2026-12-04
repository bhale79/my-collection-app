#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// THE ROAD NAME COLUMN SHOWS — AND SORTS BY — THE CATALOG'S ROAD NAME WHEN
// NOTHING IS TYPED ON THE COPY — 2026-12-03 roadnamesort
//
// Found building Paul Harris's phone sort (v0.9.2202): sorted by Road Name, Brad's
// Lionel 2343 (card: "Santa Fe") landed after every Grand Trunk car — the column
// read only the road name typed on the copy, and catalog items rarely have one.
// [stated] Brad 2026-12-03 16:14 CT "what is teh road name issue" → 16:15 CT "yes".
//
//   R  rrRoadNameShown (table-columns.js): typed first; else the copy's OWN catalog
//      row's road name (rrCopyCatalogRow — never the bare number); a hand-typed
//      copy with no catalog row stays blank; the answer is remembered per copy and
//      re-read when the copy or the catalog changes.
//   S  the Road Name column hands that to every reader (the cell, the sort, the
//      phone sort line) through xc.value.
//   P  PLANTED offenders.
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path'), vm = require('vm');
const APP = path.join(__dirname, '..', 'app');
const TC = fs.readFileSync(path.join(APP, 'table-columns.js'), 'utf8');
const BR = fs.readFileSync(path.join(APP, 'browse.js'), 'utf8');
let pass = 0, fail = 0;
function ok(name, cond, why) {
  if (cond) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (why ? '  —  ' + why : '')); }
}
function grab(src, head) {
  const i = src.indexOf(head);
  if (i < 0) return '';
  let j = src.indexOf('{', i), depth = 0;
  for (let k = j; k < src.length; k++) {
    const c = src[k];
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return src.slice(i, k + 1); }
  }
  return '';
}
const FN = grab(TC, 'function rrRoadNameShown(pd)');

function make(src) {
  const calls = { n: 0 };
  const CAT = { pw: { '2343': { itemNum: '2343', _era: 'pw', roadName: 'Santa Fe' } } };
  const ctx = {
    window: {}, WeakMap,
    state: { masterData: new Array(5) },
    // the safe resolver, stubbed by its contract: only a copy that names its catalog (era) is matched
    rrCopyCatalogRow: pd => { calls.n++; return (pd.era && CAT[pd.era] && CAT[pd.era][pd.itemNum]) || null; },
  };
  vm.createContext(ctx);
  vm.runInContext('var _rrRoadNameCache = (typeof WeakMap === "function") ? new WeakMap() : null;\n' + src + '\n;this.F = rrRoadNameShown;', ctx);
  return { F: ctx.F, calls, ctx, CAT };
}
function checksR(src) {
  const r = [], m = make(src);
  const lio = { itemNum: '2343', era: 'pw', manufacturer: 'Lionel' };
  r.push(['R1 a catalog copy with nothing typed shows its catalog road name ("Santa Fe")', m.F(lio) === 'Santa Fe']);
  r.push(['R2 a road name typed on the copy wins', m.F({ itemNum: '2343', era: 'pw', roadName: 'AT&SF' }) === 'AT&SF']);
  r.push(['R3 a hand-typed copy (no catalog row) stays blank — nothing borrowed by number',
    m.F({ itemNum: '2343', manufacturer: 'Kadee' }) === '']);
  const before = m.calls.n; m.F(lio); m.F(lio);
  r.push(['R4 the catalog answer is remembered per copy (one lookup, not one per draw)', m.calls.n === before]);
  m.CAT.pw['2343'].roadName = 'Santa Fe Railway'; m.ctx.state.masterData = new Array(6);
  r.push(['R5 …and read again when the catalog changes', m.F(lio) === 'Santa Fe Railway']);
  r.push(['R6 nothing in → blank', m.F(null) === '' && m.F({}) === '']);
  return r;
}
function checksS(tc, br) {
  return [
    ['S1 the Road Name column\'s worked-out value is rrRoadNameShown', /\{ col: 'roadName',\s+label: 'Road Name',\s+pdKey: 'roadName', value: function \(pd\) \{ return rrRoadNameShown\(pd\); \} \}/.test(tc)],
    ['S2 the cell reads xc.value (rrRowExtraValue)', /var v = xc\.value \? String\(xc\.value\(pd\) \|\| ''\)\.trim\(\)/.test(tc)],
    ['S3 the list sort reads xc.value (_collColumnSort)', /var raw = xc\.value \? String\(xc\.value\(pd\) \|\| ''\)\.trim\(\)/.test(br)],
  ];
}

ok('found rrRoadNameShown', !!FN);
for (const [n, c, w] of checksR(FN)) ok(n, c, w);
for (const [n, c] of checksS(TC, BR)) ok(n, c);

if (!plantsOn()) { plantsSkipped(3); }
else {
  const p1 = FN.replace("v = row && row.roadName != null ? String(row.roadName).trim() : '';", "v = '';");
  ok('P1 planted: R1 goes red when the catalog road name is not used', p1 !== FN && checksR(p1)[0][1] === false);
  const p2 = FN.replace("if (own) return own;", '');
  ok('P2 planted: R2 goes red when the typed road name does not win', p2 !== FN && checksR(p2)[1][1] === false);
  const p3 = TC.replace("pdKey: 'roadName', value: function (pd) { return rrRoadNameShown(pd); } }", "pdKey: 'roadName' }");
  ok('P3 planted: S1 goes red when the column stops using it', p3 !== TC && checksS(p3, BR)[0][1] === false);
}
console.log(`\n${fail ? 'FAILED' : 'PASSED'}  —  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
