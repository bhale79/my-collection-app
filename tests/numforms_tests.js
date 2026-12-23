#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// THE OTHER WAYS THE CATALOG MAY WRITE A NUMBER (numforms, 2026-12-22)
// [stated] Brad 2026-12-22 18:44 ET "Let do that" → 18:46 "Yes"
// (PLAN_2026-12-22_NUMBER_FORMS_IMPORT_COMMUNITY).
//
// The 823 community items marked "not in the catalog" held ~64 that ARE in it,
// written another way: MTH 30-20403 (the catalog's 30-20403-1), Micro-Trains 20350
// (020 00 350), K-Line 648202 (K648202), MTH RK-2005LP (30-2005-1). The Add
// screen's list finds them; Import a Spreadsheet's "Did you mean" and the community
// check (vault.js) now ask the same rules — and only ever within the SAME maker.
//   R  the rule (rrNumShortForms / rrNumShortFormTwin / rrNumFormIndex /
//      rrNumFormRows, app.js; RR_NUM_SHORT_FORM_ERAS, config.js)
//   V  the community check (vault.js _vaultInMaster / _vaultMasterMatch / _vaultFormLookup, with the
//      one maker rule rrNumFormFits, app.js — the REAL maker code, not a stub)
//   I  the import (import-core.js rrImpTriage + import-ui.js lookups.formsFor and
//      the near-miss screen's groups)
//   S  scans (one copy of the rule; every caller uses it)
//   P  planted offenders — each must turn its check red
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const APP = path.join(__dirname, '..', 'app');
const read = f => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function ok(n, cond, extra) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + String(extra === undefined ? '' : extra).slice(0, 400))); cond ? pass++ : fail++; }
function grab(src, head) {
  const i = src.indexOf(head);
  if (i < 0) throw new Error('missing ' + head);
  let d = 0;
  const j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (d === 0) return src.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + head);
}
function plant(src, from, to, label) {
  if (src.indexOf(from) < 0) throw new Error('planted offender "' + label + '" no longer matches the source — update the test');
  return src.replace(from, to);
}
const APPJS = read('app.js'), CFG = read('config.js'), VAULT = read('vault.js'), IMPC = read('import-core.js'), IMPU = read('import-ui.js');

// the REAL rule in a sandbox: the number twins, the numforms block, and the REAL
// maker code (rrMakerKey / rrMakerSame and their word lists) and catalog list (ERAS)
function ruleWorld(appSrc, cfgSrc) {
  const A = appSrc || APPJS, C = cfgSrc || CFG;
  const objConst = name => { const a = C.indexOf('const ' + name + ' = '); if (a < 0) throw new Error('missing ' + name); return C.slice(a, C.indexOf('};', a) + 2).replace(/^const /, 'var '); };
  const lineConst = name => { const a = C.indexOf('const ' + name + ' = '); if (a < 0) throw new Error('missing ' + name); return C.slice(a, C.indexOf(';\n', a) + 1).replace(/^const /, 'var '); };
  const listConst = name => { const a = C.indexOf('const ' + name + ' = '); if (a < 0) throw new Error('missing ' + name); return C.slice(a, C.indexOf('\n];', a) + 3).replace(/^const /, 'var '); };
  const src = [
    objConst('RR_NUM_SHORT_FORM_ERAS'), objConst('RR_OLD_NUMBER_ERAS'), lineConst('RR_ROAD_NUMBER_ENDING_ERAS'),
    grab(C, 'const ERAS = {').replace(/^const /, 'var '),
    objConst('RR_MAKER_ALIASES'), grab(C, 'function rrMakerNorm('), listConst('RR_MAKER_WORDS'), lineConst('RR_MAKER_LINE_WORDS'),
    grab(C, 'function _rrMakerHit('), grab(C, 'function rrMakerKey('), grab(C, 'function rrMakerSame('),
    grab(A, 'function rrNumZeroKey('), grab(A, 'function rrNumZeroTwin('),
    grab(A, 'function rrNumDashKey('), grab(A, 'function rrNumSuffixBase('), grab(A, 'function rrNumOtherSpellings('),
    'var _rrOldSpellMemo = { typed: null, out: [] };', grab(A, 'function rrNumOldSpellingTwin('), grab(A, 'function rrNumLooseTwin('),
    grab(A, 'function rrNumShortForms('), grab(A, 'function _rrNumShortEras('), grab(A, 'function rrNumShortFormTwin('),
    grab(A, 'function rrNumFormIndex('), grab(A, 'function rrNumFormRows('),
    A.slice(A.indexOf('var RR_NUM_ANY_MAKER_FORMS = '), A.indexOf(';\n', A.indexOf('var RR_NUM_ANY_MAKER_FORMS = ')) + 1),
    grab(A, 'function rrNumFormFits('),
  ].join('\n');
  const sb = { console };
  vm.createContext(sb);
  vm.runInContext(src, sb);
  return sb;
}
// a small catalog: number → rows (as the app's indexes hold them)
const ROWS = [
  { itemNum: '30-20403-1', _era: 'mth_o', description: 'SW-1 Switcher' },
  { itemNum: '30-2229-0', _era: 'mth_o' }, { itemNum: '30-2229-1', _era: 'mth_o' },
  { itemNum: '30-2005-1', _era: 'mth_o', description: 'Conrail SD-60' },
  { itemNum: '020 00 350', _era: 'microtrains_n', description: "40' Standard Box Car" },
  { itemNum: 'K648202', _era: 'kline', description: 'Fresca Classic Boxcar' },
  { itemNum: 'K641-5102', _era: 'kline' },
  { itemNum: '175-50', _era: 'pw', description: 'Extra Rocket' },
  { itemNum: '175', _era: 'atlas', description: 'an Atlas 175 — never a Lionel 175-50' },
  { itemNum: '6502-2', _era: 'atlas', description: 'Burlington Northern' },
  { itemNum: '6511', _era: 'atlas', description: 'an Atlas car whose road numbers are 6511-1, 6511-2' },
  { itemNum: '0804', _era: 'atlas' },
  { itemNum: '1511', _era: 'shelper', description: 'the Office dropped its zero (01511)' },
  { itemNum: 'K75402', _era: 'other_o' },
  { itemNum: '20-6538-2', _era: 'mth_parts', description: 'a part — its ending is another part' },
];
function rowsOfFor(list) {
  const m = new Map();
  list.forEach(r => { const k = r.itemNum.toUpperCase(); if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
  return { map: m, rowsOf: n => m.get(String(n).trim().toUpperCase()) || [] };
}

// ── R: the rule ──────────────────────────────────────────────────────────────
function checkRule(W) {
  const r = (num, era) => ROWS.find(x => x.itemNum === num && (!era || x._era === era));
  const T = (num, typed) => W.rrNumShortFormTwin(r(num), typed);
  const res = {
    kPrefix: T('K648202', '648202') === 'kPrefix',
    kPrefixDash: W.rrNumShortFormTwin(r('K641-5102'), '641-5102') === 'kPrefix',
    mtSpaced: T('020 00 350', '20350') === 'mtSpaced',
    version: T('30-20403-1', '30-20403') === 'versionEnding',
    notLionelEnding: W.rrNumShortFormTwin(r('175-50'), '175') === '',
    notAtlasEnding: W.rrNumShortFormTwin(r('6502-2'), '6502') === '',
    notKOnOtherCatalog: W.rrNumShortFormTwin(r('K75402'), '75402') === '',
    notSame: W.rrNumShortFormTwin(r('K648202'), 'K648202') === '',
    notMthParts: W.rrNumShortFormTwin(r('20-6538-2'), '20-6538') === '',
  };
  const R = rowsOfFor(ROWS);
  const idx = W.rrNumFormIndex(R.map);
  const rows = t => W.rrNumFormRows(t, R.rowsOf, idx).map(h => h.row.itemNum + ':' + h.rule).sort().join(',');
  res.rows_mth = rows('30-20403') === '30-20403-1:versionEnding';
  res.rows_two_versions = rows('30-2229') === '30-2229-0:versionEnding,30-2229-1:versionEnding';
  res.rows_mt = rows('20350') === '020 00 350:mtSpaced';
  res.rows_k = rows('648202') === 'K648202:kPrefix';
  res.rows_rk = rows('RK-2005LP') === '30-2005-1:oldSpelling';
  res.rows_road = rows('6511-2') === '6511:roadEnding';
  res.rows_dash = rows('K-648202') === 'K648202:dash';
  res.rows_zero = rows('804') === '0804:zero';
  res.rows_zero_back = rows('01511') === '1511:zero';
  res.rows_atlas_ending = rows('6502') === '';            // Atlas endings never run backwards (6502 never reaches 6502-2)
  res.rows_lionel = rows('175') === '';
  res.rows_missing = rows('K623-1851') === '' && rows('623-1851') === '';
  return res;
}
const W = ruleWorld();
const R1 = checkRule(W);
ok('R1  K-Line 648202 is the catalog\'s K648202 (kPrefix), and 641-5102 is K641-5102', R1.kPrefix && R1.kPrefixDash, JSON.stringify(R1));
ok('R2  Micro-Trains 20350 is the catalog\'s 020 00 350 (mtSpaced)', R1.mtSpaced, JSON.stringify(R1));
ok('R3  MTH 30-20403 is the catalog\'s 30-20403-1 (versionEnding)', R1.version, JSON.stringify(R1));
ok('R4  never across catalogs: a Lionel 175 is not 175-50, an MTH part 20-6538 not 20-6538-2, an Atlas 6502 not 6502-2, a K on another catalog is nothing, the same spelling is no twin', R1.notLionelEnding && R1.notAtlasEnding && R1.notKOnOtherCatalog && R1.notSame && R1.notMthParts, JSON.stringify(R1));
ok('R5  rrNumFormRows finds each through the index: MTH (one and two versions), Micro-Trains, K-Line, a leading zero', R1.rows_mth && R1.rows_two_versions && R1.rows_mt && R1.rows_k && R1.rows_zero, JSON.stringify(R1));
ok('R6  …and nothing for the wrong way round (Atlas 6502, Lionel 175) or a number the catalog lacks (K623-1851)', R1.rows_atlas_ending && R1.rows_lionel && R1.rows_missing, JSON.stringify(R1));
ok('R7  each answer names its rule: RK-2005LP is an oldSpelling, Atlas 6511-2 a roadEnding, K-648202 a letters\' dash — never one shared "dash"', R1.rows_rk && R1.rows_road && R1.rows_dash, JSON.stringify(R1));
ok('R8  a leading zero works BOTH ways: 804 reaches 0804, and 01511 reaches the catalog\'s 1511 (review S3)', R1.rows_zero && R1.rows_zero_back, JSON.stringify(R1));

// ── V: the community check (vault.js, real code, real maker rule) ──────────
function vaultWorld(vaultSrc, appSrc, cfgSrc) {
  const Wv = ruleWorld(appSrc, cfgSrc);
  const V = vaultSrc || VAULT;
  vm.runInContext([
    'function baseItemNum(n) { return n; }',
    'function rrNumSpellings(n) { return [String(n)]; }',
    grab(V, 'function _vaultInMaster('), grab(V, 'function _vaultMasterMatch('), 'var _vaultFormCache = null;', grab(V, 'function _vaultFormLookup('),
  ].join('\n'), Wv);
  const set = new Set(ROWS.map(r => r.itemNum.toUpperCase()));
  set.loaded = true;
  set.src = [{ arr: ROWS, era: '' }];
  return { W: Wv, set };
}
function checkVault(vw) {
  const f = (n, mk) => vw.W._vaultInMaster(n, vw.set, true, mk);
  const num = (n, mk) => vw.W._vaultMasterMatch(n, vw.set, true, mk);
  return {
    exact: f('K648202', '') === true,
    mth: f('30-20403', 'MTH Electric Trains,') === true,
    mthNoMaker: f('30-20403', '') === false,
    mthWrongMaker: f('30-20403', 'Lionel') === false,
    mt: f('20350', 'Micro-Trains') === true,
    k: f('648202', 'K-Line') === true,
    kKLINE: f('648202', 'KLINE') === true,
    kLionel: f('648202', 'Lionel') === false,
    rk: f('RK-2005LP', 'MTH') === true,
    zeroNoMaker: f('804', '') === true,
    zeroBack: f('01511', 'S-Helper Service') === true,
    missing: f('K623-1851', 'K-Line') === false,
    atlasWrongWay: f('6502', 'Lionel') === false,
    // review S1: "Other", "Unknown", "Premier", "N/A" and a bare "Trains" are not a maker
    other: f('20350', 'Other') === false,
    unknown: f('648202', 'Unknown') === false,
    premier: f('30-20403', 'Premier') === false,
    na: f('648202', 'N/A') === false,
    trains: f('20350', 'Trains') === false,
    // review S2: an Atlas road-number ending never counts a Lionel 175-50 with no maker
    roadNoMaker: f('175-50X', '') === false && f('175-50', '') === true && f('6511-2', '') === false,
    roadAtlas: f('6511-2', 'Atlas') === true,
    roadLionel: f('6511-2', 'Lionel') === false,
    oldNoMaker: f('RK-2005LP', '') === false,
    // review S4: the number SENT is the catalog's when one number answers; two answers stay out
    sendsCatalog: num('30-20403', 'MTH').num === '30-20403-1' && num('20350', 'Micro-Trains').num === '020 00 350',
    sendsTyped: num('K648202', '').num === 'K648202',
    twoStayOut: f('30-2229', 'MTH') === false,
    // review 2, should-fix 1: a box keeps its -BOX on the catalog's number, never the loco's own number
    boxKeepsBox: num('30-20403-BOX', 'MTH').num === '30-20403-1-BOX' && num('6511-2-BOX', 'Atlas').num === '6511-BOX',
    // review 2, should-fix 2: the lookup is built once and KEPT while the catalog lists are the same
    cacheKept: (function () {
      vw.W._vaultMasterMatch('20350', vw.set, true, 'Micro-Trains');
      const first = vw.W._vaultFormCache;
      const set2 = new Set(vw.set); set2.loaded = true; set2.src = [{ arr: ROWS, era: '' }];
      vw.W._vaultMasterMatch('648202', set2, true, 'K-Line');
      const kept = vw.W._vaultFormCache === first && !!first;
      const set3 = new Set(vw.set); set3.loaded = true; set3.src = [{ arr: ROWS.slice(0, -1), era: '' }];
      vw.W._vaultMasterMatch('648202', set3, true, 'K-Line');
      return kept && vw.W._vaultFormCache !== first;   // a changed catalog list builds afresh
    })(),
  };
}
const V1 = checkVault(vaultWorld());
ok('V1  the community check counts MTH 30-20403, Micro-Trains 20350, K-Line 648202, RK-2005LP as in the catalog (maker named)', V1.mth && V1.mt && V1.k && V1.kKLINE && V1.rk && V1.exact, JSON.stringify(V1));
ok('V2  …only for the SAME maker: no maker or another maker never counts a short form (number reuse)', V1.mthNoMaker && V1.mthWrongMaker && V1.kLionel && V1.atlasWrongWay, JSON.stringify(V1));
ok('V3  a leading zero counts with no maker, both ways (804, 01511); a number the catalog lacks stays NOT in the catalog', V1.zeroNoMaker && V1.zeroBack && V1.missing, JSON.stringify(V1));
ok('V4  "Other", "Unknown", "Premier", "N/A" or a bare "Trains" is not a maker — no short form counts for them (review S1)', V1.other && V1.unknown && V1.premier && V1.na && V1.trains, JSON.stringify(V1));
ok('V5  an Atlas road-number ending or an old MTH spelling needs that maker named — never a blank (review S2)', V1.roadNoMaker && V1.roadAtlas && V1.roadLionel && V1.oldNoMaker, JSON.stringify(V1));
ok('V6  the Market gets the CATALOG\'s number (30-20403-1, 020 00 350) when one number answers, and two answers (30-2229-0/-1) stay out (review S4)', V1.sendsCatalog && V1.sendsTyped && V1.twoStayOut, JSON.stringify(V1));
ok('V6b a box keeps its -BOX: 30-20403-BOX is sent as 30-20403-1-BOX, never as the loco\'s 30-20403-1 (review 2)', V1.boxKeepsBox, JSON.stringify(V1));
ok('V6c the other-forms lookup is built once and kept between sends while the catalog lists are the same; a changed list builds afresh (review 2)', V1.cacheKept, JSON.stringify(V1));
const V7scan = src => /const _match = _vaultMasterMatch\(itemNum, masterSet, canFlag, makerOf\(pd\)\);/.test(src) && /item_num: +_match\.num,/.test(src)
  && /const _sMatch = _vaultMasterMatch\(itemNum, masterSet, canFlag, makerOf\(sd\)\);/.test(src) && /item_num: +_sMatch\.num,/.test(src);
ok('V7  both callers (owned rows and sales) pass the maker and send the number the check gives back', V7scan(VAULT), '');
const V8scan = src => /if \(add\(state\.masterData\) > 0\) loaded = true;/.test(src) && /set\.src = src;/.test(src) && /add\(await idbGet\('lv_master_cache_' \+ era\), era\)/.test(src)
  && /_vaultFormLookup\(masterSet\)/.test(src) && !/set\.rows = rows;\n  return set;/.test(src)
  && /if \(typeof rrIsAppMadeNumber === 'function' && rrIsAppMadeNumber\(_noBox\)\) return no;/.test(src);
ok('V8  the rows under each number are built only when a number first misses (_vaultFormLookup), from every catalog, never for a number the app made — the Market send pays nothing when all match', V8scan(VAULT), '');

// ── I: the import ──────────────────────────────────────────────────────────
function importWorld(impcSrc) {
  const sb = { console };
  vm.createContext(sb);
  const C = impcSrc || IMPC;
  vm.runInContext([grab(C, 'function rrImpNormCell('), grab(C, 'function rrImpNumberVariants('), grab(C, 'function rrImpLionelEraClass('), grab(C, 'function rrImpEraClassOfRow('), grab(C, 'function rrImpVintagePeriod('), grab(C, 'function rrImpTriage(')].join('\n'), sb);
  return sb;
}
function checkImport(iw) {
  const target = { itemNum: '30-20403-1', _era: 'mth_o' };
  const lookups = { candidatesFor: () => [], baseOf: n => n, formsFor: (n) => n === '30-20403' ? [target] : [] };
  const res = iw.rrImpTriage([{ itemNum: '30-20403', manufacturer: 'MTH Electric Trains,' }], lookups);
  const dym = (res.unmatched[0] || {}).didYouMean || [];
  return { offered: dym.indexOf(target) >= 0, notMatched: res.matched.length === 0 };
}
const I1 = checkImport(importWorld());
ok('I1  an unmatched 30-20403 is OFFERED the catalog\'s 30-20403-1 ("Did you mean") — never matched for the collector', I1.offered && I1.notMatched, JSON.stringify(I1));
// the import's lookup: its real formsFor, against the real rule, real maker rule and a small catalog
function checkFormsFor(impuSrc, appSrc) {
  const Wf = ruleWorld(appSrc);
  vm.runInContext([
    'var state = { masterByItemAll: null };',
    'var _impFormIdx = null;',
    'var _imp = { tabMaker: { "My Micro-Trains": "Micro-Trains" } };',
    'var formsFor = ' + grab(impuSrc || IMPU, 'formsFor: function (num, hints) {').replace(/^formsFor: /, '') + ';',
  ].join('\n'), Wf);
  Wf.state.masterByItemAll = new Map(ROWS.map(r => [r.itemNum, [r]]));
  const f = (n, mk) => (Wf.formsFor(n, { manufacturer: mk }) || []).map(r => r.itemNum).join(',');
  return { mth: f('30-20403', 'MTH Electric Trains,') === '30-20403-1', mt: f('20350', 'Micro-Trains') === '020 00 350',
           wrongMaker: f('30-20403', 'Lionel') === '', other: f('20350', 'Other') === '',
           noMaker: (Wf.formsFor('30-20403', {}) || []).length === 0, zeroNoMaker: f('01511', '') === '1511',
           tabMaker: (Wf.formsFor('20350', { manufacturer: '', tab: 'My Micro-Trains' }) || []).map(r => r.itemNum).join() === '020 00 350',
           rowBeatsTab: (Wf.formsFor('20350', { manufacturer: 'Lionel', tab: 'My Micro-Trains' }) || []).length === 0 };
}
const I2 = checkFormsFor();
ok('I2  the import\'s lookup (formsFor) finds them for the collector\'s maker, never for another maker or "Other", a short form needs the maker, a leading zero does not', I2.mth && I2.mt && I2.wrongMaker && I2.other && I2.noMaker && I2.zeroNoMaker, JSON.stringify(I2));
ok('I2b a tab whose maker was confirmed ("My Micro-Trains" = Micro-Trains) gets the offer with no maker column; a row\'s own maker still wins (review 2)', I2.tabMaker && I2.rowBeatsTab, JSON.stringify(I2));
// the near-miss screen: one pick per number AND maker (review S6)
function checkNearMiss(impuSrc) {
  const Wn = ruleWorld();
  vm.runInContext([grab(IMPC, 'function rrImpNormCell('), 'var _imp = { triage: { unmatched: [] }, nearMissPicks: {}, tabMaker: { "K tab": "K-Line" } };',
    grab(impuSrc || IMPU, 'function _impNearMissGroups(')].join('\n'), Wn);
  const k = { itemNum: 'K648202', _era: 'kline' }, l = { itemNum: '648202-X', _era: 'pw' };
  Wn._imp.triage.unmatched = [
    { item: { itemNum: '648202', manufacturer: 'K-Line' }, didYouMean: [k] },
    { item: { itemNum: '648202', manufacturer: 'KLINE' }, didYouMean: [k] },
    { item: { itemNum: '648202', manufacturer: 'Lionel' }, didYouMean: [l] },
    { item: { itemNum: '648202', manufacturer: '', srcTab: 'K tab' }, didYouMean: [k] },
  ];
  const g = Wn._impNearMissGroups();
  const kg = g.find(x => x.candidates.indexOf(k) >= 0) || {};
  return { two: g.length === 2, kTogether: (kg.items || []).length === 3, lionelApart: (kg.candidates || []).indexOf(l) < 0, keyed: g.every(x => x.key && x.num === '648202') };
}
const I3 = checkNearMiss();
ok('I3  "nearly a catalog number" groups by number AND maker — a K-Line pick never links a Lionel row (review S6)', I3.two && I3.kTogether && I3.lionelApart && I3.keyed, JSON.stringify(I3));
const I4scan = src => /_imp\.nearMissPicks\[g\.key\] \|\| 'mine'/.test(src) && (src.match(/_impNearMissPick\(' \+ JSON\.stringify\(g\.key\)/g) || []).length === 2 && !/nearMissPicks\[g\.num\]/.test(src);
ok('I4  every pick on that screen is stored and read by the group\'s key, never by the number alone', I4scan(IMPU), '');

// ── S: scans ───────────────────────────────────────────────────────────────
const appFiles = fs.readdirSync(APP).filter(f => /\.js$/.test(f));
const S1scan = files => {
  const marks = ["' 00 ' +", "num: 'K' + s", "num: 'K-' + s", 'RR_NUM_ANY_MAKER_FORMS = ', "rule = 'roadEnding'", "rule = 'oldSpelling'"];
  return marks.every(mk => { const where = Object.keys(files).filter(f => files[f].indexOf(mk) >= 0); return where.length === 1 && where[0] === 'app.js'; });
};
const FILES = {}; appFiles.forEach(f => { FILES[f] = read(f); });
ok('S1  ONE copy of each short form and of the maker rule for other forms (app.js only)', S1scan(FILES), '');
const S2scan = files => Object.keys(files).filter(f => /const RR_NUM_SHORT_FORM_ERAS\b/.test(files[f])).join() === 'config.js';
ok('S2  ONE list of the catalogs each short form belongs to (RR_NUM_SHORT_FORM_ERAS, config.js)', S2scan(FILES), '');
const S3scan = (impc, impu, vault) => /lookups\.formsFor\(num, \{ manufacturer: hints\.manufacturer, tab: it\.srcTab \|\| '' \}\)/.test(impc) && /rrNumFormRows\(num,/.test(impu) && /rrNumFormFits\(mfr, h\.row, h\.rule\)/.test(impu)
  && /rrNumFormFits\(maker, h\.row, h\.rule\)/.test(vault) && !/\['kPrefix'|rule === 'zero'|rrMakerSame\(/.test(impu.slice(impu.indexOf('formsFor: function'), impu.indexOf('formsFor: function') + 1500)) && !/_vaultFormMakerFits/.test(vault);
ok('S3  the import and the community check both ask the ONE maker rule (rrNumFormFits) — neither keeps its own copy', S3scan(IMPC, IMPU, VAULT), '');

// ── P: planted offenders ───────────────────────────────────────────────────
function planted(label, fn) { let red; try { red = fn(); } catch (e) { red = 'threw: ' + e.message; } ok('P  ' + label, red === true, red); }
planted('a short form taken for ANY catalog (era check gone) turns R4 red', () => {
  const r = checkRule(ruleWorld(plant(APPJS, "if (!hit && f.num.toUpperCase() === x && _rrNumShortEras(f.rule).indexOf(era) >= 0) hit = f.rule;", "if (!hit && f.num.toUpperCase() === x) hit = f.rule;", 'era check')));
  return !(r.notKOnOtherCatalog);
});
planted('an MTH ending allowed on every catalog turns R4 red (the parts catalog\'s 20-6538 → 20-6538-2)', () => {
  const r = checkRule(ruleWorld(plant(APPJS, "m[1] === y.toUpperCase() && _rrNumShortEras('versionEnding').indexOf(era) >= 0", "m[1] === y.toUpperCase()", 'version eras')));
  return !r.notMthParts;
});
planted('the 01511 → 1511 candidate dropped turns R8 / V3 red', () => {
  const src = plant(APPJS, "  if (rrNumZeroKey(y) !== y) want(rrNumZeroKey(y));", "", 'zero back');
  return !checkRule(ruleWorld(src)).rows_zero_back && !checkVault(vaultWorld(null, src)).zeroBack;
});
planted('an Atlas ending labelled a plain "dash" again turns R7 / V5 red (a blank-maker Lionel 175-50 hidden)', () => {
  const src = plant(APPJS, "else if (rrNumLooseTwin(row, y)) rule = 'roadEnding';", "else if (rrNumLooseTwin(row, y)) rule = 'dash';", 'road label');
  return !checkRule(ruleWorld(src)).rows_road && !checkVault(vaultWorld(null, src)).roadNoMaker;
});
planted('the loose maker test for short forms (rrMakerSame) turns V4 red ("Other" counted as Micro-Trains)', () => {
  const r = checkVault(vaultWorld(null, plant(APPJS, "return !!km && km === rrMakerKey(rowMaker);", "return !!m && rrMakerSame(m, rowMaker);", 'strict maker')));
  return !(r.other && r.premier);
});
planted('a short form counted with no maker turns V2 red', () => {
  const r = checkVault(vaultWorld(null, plant(APPJS, "return !!km && km === rrMakerKey(rowMaker);", "return !m || km === rrMakerKey(rowMaker);", 'blank maker')));
  return !r.mthNoMaker;
});
planted('a community check that ignores the maker turns V2 red', () => {
  const r = checkVault(vaultWorld(plant(VAULT, "if (!rrNumFormFits(maker, h.row, h.rule)) return;", "", 'maker check')));
  return !(r.mthWrongMaker && r.kLionel);
});
planted('a community check without the new forms turns V1 red', () => {
  const r = checkVault(vaultWorld(plant(VAULT, "if (typeof rrNumFormRows !== 'function' || typeof rrNumFormFits !== 'function') return no;", "return no;", 'forms')));
  return !(r.mth && r.mt && r.k);
});
planted('sending every answer instead of exactly one turns V6 red (30-2229 counted)', () => {
  const r = checkVault(vaultWorld(plant(VAULT, "return _nums.length === 1 ? { inMaster: true, num: _nums[0] + typed.slice(_noBox.length) } : no;", "return _nums.length ? { inMaster: true, num: typed } : no;", 'one answer')));
  return !(r.twoStayOut && r.sendsCatalog);
});
planted('a sale sent under the typed number turns V7 red', () => !V7scan(plant(VAULT, "item_num:     _sMatch.num,", "item_num:     itemNum,", 'sale num')));
planted('the owned rows without the maker turn V7 red', () => !V7scan(plant(VAULT, "_vaultMasterMatch(itemNum, masterSet, canFlag, makerOf(pd));", "_vaultMasterMatch(itemNum, masterSet, canFlag);", 'owned maker')));
planted('rows built on every send again turn V8 red', () => !V8scan(plant(VAULT, "  set.src = src;\n  return set;", "  set.src = src;\n  set.rows = rows;\n  return set;", 'eager rows')));
planted('a box sent under the loco\'s own number turns V6b red', () => !checkVault(vaultWorld(plant(VAULT, "num: _nums[0] + typed.slice(_noBox.length) }", "num: _nums[0] }", 'box suffix'))).boxKeepsBox);
planted('the lookup rebuilt on every send turns V6c red', () => !checkVault(vaultWorld(plant(VAULT, "if (_vaultFormCache && _vaultFormCache.sig === sig) return _vaultFormCache;", "", 'cache'))).cacheKept);
planted('the app-made skip gone turns V8 red', () => !V8scan(plant(VAULT, "if (typeof rrIsAppMadeNumber === 'function' && rrIsAppMadeNumber(_noBox)) return no;", "", 'app-made skip')));
planted('the tab\'s maker ignored turns I2b red', () => !checkFormsFor(plant(IMPU, "|| (hints && hints.tab && _imp.tabMaker && _imp.tabMaker[hints.tab])", "", 'tab maker')).tabMaker);
planted('the near-miss key without the tab\'s maker turns I3 red', () => !checkNearMiss(plant(IMPU, "var mk = String(u.item.manufacturer || (_imp.tabMaker && _imp.tabMaker[u.item.srcTab]) || '').trim();", "var mk = String(u.item.manufacturer || '').trim();", 'near tab')).kTogether);
planted('the current catalog read under another call turns V8 red (photo-inbox reads that line)', () => !V8scan(plant(VAULT, "if (add(state.masterData) > 0) loaded = true;", "if (add(state.masterData, 'x') > 0) loaded = true;", 'masterData line')));
planted('an import without the forms offer turns I1 red', () => {
  const r = checkImport(importWorld(plant(IMPC, "if (lookups && typeof lookups.formsFor === 'function') {", "if (false) {", 'import offer')));
  return !r.offered;
});
planted('an import lookup without the maker rule turns I2 red', () => {
  const r = checkFormsFor(plant(IMPU, ".filter(function (h) { return typeof rrNumFormFits === 'function' && rrNumFormFits(mfr, h.row, h.rule); })", ".filter(function (h) { return true; })", 'import maker'));
  return !(r.wrongMaker && r.other);
});
planted('near-miss groups by number alone turn I3 red', () => {
  const r = checkNearMiss(plant(IMPU, "var key = num + '|' + ((typeof rrMakerKey === 'function' && rrMakerKey(mk)) || mk.toLowerCase());", "var key = num;", 'group key'));
  return !(r.two && r.lionelApart);
});
planted('a pick read by the number alone turns I4 red', () => !I4scan(plant(IMPU, "var pick = _imp.nearMissPicks[g.key] || 'mine';\n    if (pick === 'mine') { kept", "var pick = _imp.nearMissPicks[g.num] || 'mine';\n    if (pick === 'mine') { kept", 'pick by num')));
planted('a second copy of the Micro-Trains spacing (in vault.js) turns S1 red', () => { const F = Object.assign({}, FILES); F['vault.js'] += "\nvar x = '0' + ' 00 ' + 'y';"; return !S1scan(F); });
planted('a second copy of the maker rule (in import-ui.js) turns S1 red', () => { const F = Object.assign({}, FILES); F['import-ui.js'] += "\nvar RR_NUM_ANY_MAKER_FORMS = ['zero'];"; return !S1scan(F); });
planted('a second short-form list (in app.js) turns S2 red', () => { const F = Object.assign({}, FILES); F['app.js'] += "\nconst RR_NUM_SHORT_FORM_ERAS = {};"; return !S2scan(F); });
planted('the import keeping its own maker check turns S3 red', () => !S3scan(IMPC, plant(IMPU, "var mfr = String((hints && hints.manufacturer)", "var _x = rrMakerSame('a', 'b'); var mfr = String((hints && hints.manufacturer)", 'own check'), VAULT));
planted('Micro-Trains dropped from the list turns R2 red', () => !checkRule(ruleWorld(null, plant(CFG, "mtSpaced: ['microtrains_n'],", "mtSpaced: [],", 'mt list'))).mtSpaced);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
