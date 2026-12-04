#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// CONTACTS — SORT AND FILTER — 2026-12-04 contactsort
//
// PLAN_2026-12-04_CONTACTS_SORT_FILTER.md. Customer Paul Harris (email 2026-12-03 9:08 PM CT):
// "it would be nice to have some type of sorting and filtering on Contacts".
// [stated] Brad 2026-12-04 11:02 CT "yes" (the five sorts), 11:03 CT "yes" (American Flyer),
// 11:34 CT "either" (several chips = any of them), 12:45 CT "build it and then ship it".
//
// Runs the REAL helpers from app/contacts.js with the REAL shared sorter (browse.js rrSortList /
// rrSortKey) and the REAL lists (config.js RR_CONTACTS):
//   C  the config: five sorts in Brad's order, last name first; American Flyer a built-in chip
//   R  _ctFilterSort: default last name; each sort and its flip; a blank sorts last; date added
//      read whatever way it was written; search; several chips = ANY; preferred; bought from;
//      search + chip together
//   H  _ctFilterChips: built-in chips in their order, then typed ones A–Z, only ones in use
//   S  the page: the list draws through _ctFilterSort, counts bought-from once, shows the count
//      line and Clear only when filtered; the edit form's chip rows read RR_CONTACTS; the Share
//      list keeps last name
//   P  PLANTED offenders
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path'), vm = require('vm');
const APP = path.join(__dirname, '..', 'app');
const CT = fs.readFileSync(path.join(APP, 'contacts.js'), 'utf8');
const BR = fs.readFileSync(path.join(APP, 'browse.js'), 'utf8');
const CF = fs.readFileSync(path.join(APP, 'config.js'), 'utf8');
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
function grabConst(src, head) {   // 'const X = {' … '};'
  const i = src.indexOf(head);
  if (i < 0) return '';
  const j = src.indexOf('\n};', i);
  return j < 0 ? '' : src.slice(i, j + 3);
}
const PARTS = {
  cfg: grabConst(CF, 'const RR_CONTACTS = {'),
  nat: grab(BR, 'function _rrNatKey(t)'), key: grab(BR, 'function rrSortKey(kind, v)'),
  cmp: grab(BR, 'function rrSortCompare(kind, a, b)'), list: grab(BR, 'function rrSortList(list, keyOf, kind, dir)'),
  last: grab(CT, 'function _ctLastNameKey(n)'), skey: grab(CT, 'function _ctSortKey(c)'),
  def: grab(CT, 'function _ctSortDef(key)'), specs: grab(CT, 'function _ctSpecs(c)'),
  iso: grab(CT, 'function _ctIsoDay(v)'), val: grab(CT, 'function _ctSortValue(c, key, counts)'),
  chips: grab(CT, 'function _ctFilterChips(rows)'), fs: grab(CT, 'function _ctFilterSort(all, view, q, counts)'),
};
function make(P) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext([P.cfg, 'var RR_CONTACTS_ = RR_CONTACTS;', P.nat, P.key, P.cmp, P.list, P.last, P.skey, P.def, P.specs, P.iso, P.val, P.chips, P.fs,
    'this.FS = _ctFilterSort; this.CH = _ctFilterChips; this.CFG = RR_CONTACTS;'].join('\n'), ctx);
  return ctx;
}
const C = [
  { id: 'C-1', name: 'Dean Walker', business: 'Hilltop Hobbies', specialties: 'Postwar, Lionel, Repairs', metAt: 'York show', dateAdded: '2026-10-21', preferredVendor: true, notes: '' },
  { id: 'C-2', name: 'Nathan Graham', business: '', specialties: 'American Flyer, Parts', metAt: 'Club meeting', dateAdded: '2026-11-30', notes: '' },
  { id: 'C-3', name: '', business: 'Choo Choo Barn', specialties: 'MTH, Atlas, Sets', metAt: 'Online', dateAdded: '2026-09-02', notes: '' },
  { id: 'C-4', name: 'Ruth Adams', business: 'Adams Trains & Paper', specialties: 'Paper, Prewar, Kadee', metAt: 'Train show', dateAdded: '11/15/2026', preferredVendor: true, notes: 'reprints' },
  { id: 'C-5', name: 'Sam Price', business: 'Price Repairs', specialties: 'repairs, American Flyer', metAt: '', dateAdded: '', notes: '' },
];
const BOUGHT = { 'C-1': 2, 'C-2': 1 };
const ids = rows => rows.map(c => c.id).join(',');

function checksC(ctx) {
  const S = ctx.CFG.sorts || [];
  return [
    ['C1 five sorts in Brad\'s order, last name first', S.map(s => s.key).join(',') === 'last,business,added,met,bought'],
    ['C2 American Flyer is a built-in specialty chip', (ctx.CFG.specialtyChips || []).indexOf('American Flyer') >= 0],
    ['C3 newest added and most bought start high-to-low', S.filter(s => s.key === 'added' || s.key === 'bought').every(s => s.dir === 'desc')],
  ];
}
function checksR(ctx) {
  const F = ctx.FS;
  return [
    ['R1 no choice → last name A to Z (as before)', ids(F(C, {}, '', BOUGHT)) === 'C-4,C-3,C-2,C-5,C-1'],
    ['R2 last name flipped → Z to A', ids(F(C, { sort: 'last', dir: 'desc' }, '', BOUGHT)) === 'C-1,C-5,C-2,C-3,C-4'],
    ['R3 business name A to Z; no business sorts last', ids(F(C, { sort: 'business' }, '', BOUGHT)) === 'C-4,C-3,C-1,C-5,C-2'],
    ['R4 newest added first, any written date; no date last', ids(F(C, { sort: 'added' }, '', BOUGHT)) === 'C-2,C-4,C-1,C-3,C-5'],
    ['R5 newest added flipped → oldest first; no date still last', ids(F(C, { sort: 'added', dir: 'asc' }, '', BOUGHT)) === 'C-3,C-1,C-4,C-2,C-5'],
    ['R6 where met A to Z; blank last', ids(F(C, { sort: 'met' }, '', BOUGHT)) === 'C-2,C-3,C-4,C-1,C-5'],
    ['R7 most bought from first; ties and none keep last-name order', ids(F(C, { sort: 'bought' }, '', BOUGHT)) === 'C-1,C-2,C-4,C-3,C-5'],
    ['R8 several chips show contacts with ANY of them (any case)', ids(F(C, { spec: ['American Flyer', 'Repairs'] }, '', BOUGHT)) === 'C-2,C-5,C-1'],
    ['R9 preferred vendors only', ids(F(C, { pref: true }, '', BOUGHT)) === 'C-4,C-1'],
    ['R10 bought from only', ids(F(C, { bought: true }, '', BOUGHT)) === 'C-2,C-1'],
    ['R11 search and a chip together', ids(F(C, { spec: ['Paper'] }, 'reprint', BOUGHT)) === 'C-4' && F(C, { spec: ['Lionel'] }, 'reprint', BOUGHT).length === 0],
    ['R12 the list given is not changed', C.map(c => c.id).join(',') === 'C-1,C-2,C-3,C-4,C-5'],
  ];
}
function checksH(ctx) {
  return [
    ['H1 chips in use: built-in ones in their order, then typed ones A–Z', ctx.CH(C).join('|') === 'Prewar|Postwar|Lionel|American Flyer|MTH|Atlas|Parts|Repairs|Paper|Sets|Kadee'],
    ['H2 no contacts → no chips', ctx.CH([]).length === 0],
  ];
}
function checksS(ct) {
  const render = grab(ct, 'window._ctRenderList = function ()');
  const form = ct.slice(ct.indexOf('var _knownChips'), ct.indexOf("fld('Other specialties'"));
  return [
    ['S1 the list draws through _ctFilterSort', /var rows = _ctFilterSort\(all, _ctView, q, _boughtN\);/.test(render)],
    ['S2 bought-from counted once per draw, not once per card', /var _boughtN = _ctBoughtCounts\(\);/.test(render) && /var boughtN = _boughtN\[c\.id\] \|\| 0;/.test(render) && !/purchasedFrom === c\.id/.test(render)],
    ['S3 the sort line and chips draw above the list; count + Clear only when filtered', /tools\.innerHTML = all\.length \? _ctToolsHtml\(_ctFilterChips\(all\), rows\.length, all\.length, filtered\) : ''/.test(render)
      && /\(filtered \? '<button type="button" id="ct-f-clear"/.test(ct) && /\(filtered \? '<div id="ct-count"/.test(ct)],
    ['S4 the edit form\'s chips come from RR_CONTACTS', /var ERA_CHIPS = RR_CONTACTS\.eraChips;/.test(ct) && /var SPECIALTY_CHIPS = RR_CONTACTS\.specialtyChips;/.test(ct) && /_chipRow\(SPECIALTY_CHIPS\)/.test(ct)],
    ['S5 the page has the tools slot between the search row and the list', /'<div id="ct-tools"><\/div>'\s*\+ '<div id="ct-list">/.test(ct)],
    ['S6 the Share list keeps last-name order', /var rows = \(state\.contactsData \|\| \[\]\)\.slice\(\)\.sort\(function \(a, b\) \{ return _ctSortKey\(a\)\.localeCompare\(_ctSortKey\(b\)\); \}\);/.test(ct)],
  ];
}

const missing = Object.keys(PARTS).filter(k => !PARTS[k]);
ok('found every helper', !missing.length, missing.join(', '));
const ctx = make(PARTS);
for (const [n, c] of checksC(ctx)) ok(n, c);
for (const [n, c] of checksR(ctx)) ok(n, c);
for (const [n, c] of checksH(ctx)) ok(n, c);
for (const [n, c] of checksS(CT)) ok(n, c);

if (!plantsOn()) { plantsSkipped(6); }
else {
  const P1 = Object.assign({}, PARTS, { fs: PARTS.fs.replace('if (!spec.some(', 'if (!spec.every(') });
  ok('P1 planted: R8 goes red when several chips need ALL of them', P1.fs !== PARTS.fs && checksR(make(P1))[7][1] === false);
  const P2 = Object.assign({}, PARTS, { fs: PARTS.fs.replace("if (view.bought && !((counts || {})[c.id] > 0)) return false;", '') });
  ok('P2 planted: R10 goes red when "Bought from" stops filtering', P2.fs !== PARTS.fs && checksR(make(P2))[9][1] === false);
  const P3 = Object.assign({}, PARTS, { cfg: PARTS.cfg.replace("'American Flyer', ", '') });
  ok('P3 planted: C2 goes red without American Flyer', P3.cfg !== PARTS.cfg && checksC(make(P3))[1][1] === false);
  const P4 = Object.assign({}, PARTS, { iso: PARTS.iso.replace("if (!m) { m = s.match(", "if (false) { m = s.match(") });
  ok('P4 planted: R4 goes red when an older written date is not read', P4.iso !== PARTS.iso && checksR(make(P4))[3][1] === false);
  const p5 = CT.replace('var rows = _ctFilterSort(all, _ctView, q, _boughtN);', 'var rows = all.slice();');
  ok('P5 planted: S1 goes red when the list skips _ctFilterSort', p5 !== CT && checksS(p5)[0][1] === false);
  const P6 = Object.assign({}, PARTS, { fs: PARTS.fs.replace("if (def.key === 'last') return dir === 'desc' ? rows.reverse() : rows;", "if (def.key === 'last') return rows;") });
  ok('P6 planted: R2 goes red when the flip does nothing', P6.fs !== PARTS.fs && checksR(make(P6))[1][1] === false);
}
console.log(`\n${fail ? 'FAILED' : 'PASSED'}  —  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
