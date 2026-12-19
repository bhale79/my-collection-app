// ═══════════════════════════════════════════════════════════════════════════
// numsave_tests.js — 2026-12-19 (numsave; HOLD nonumspace)
//
// [stated] Brad 2026-12-19 07:35 CT "Yes" (the building chat starts on the
// self-run failures, nonumspace first) → 07:39 CT "Yes" (build it here).
//
// What was wrong (live v0.9.2230, hand-test T-2026-12-01-06 FAILED): a
// hand-typed Menards number "12345 (Ser A1)" showed whole on the save screen
// but SAVED as "12345". The 2026-12-01 nonumspace fix changed only how a
// spaced number is SHOWN (config.js rrNoNumberName); the save still ran
// _normalizeEnteredItemNum (wizard-save.js), which cut any value with a space
// down to its first word holding a digit — meant only for a maker typed in
// FRONT of the number ("mth No. 20-93699", "Lionel 736"). The same cut hit the
// catalog's own spaced numbers: Atlas "10 004 627" saved as "10",
// Micro-Trains "020 00 000" as "020".
//
// THE RULES THIS SUITE PROTECTS:
//   1. When the first word holds a digit, the value is the number: it is
//      saved exactly as typed (spaces, brackets, serials, the catalog's
//      spaced numbers).
//   2. A prefix typed IN FRONT of the number still comes off as before
//      ("mth No. 20-93699" → "20-93699", "Lionel 736" → "736"), and the
//      number keeps everything after it ("Atlas 10 004 627" → "10 004 627").
//   3. A name with no digit ("Custom Caboose") and a number with no space
//      ("6464-100", "6-18319") are untouched.
//   4. With "Show KW numbers" on, a KW word is a search word, never part of
//      the number ("425 KW4" → "425", as before).
//   5. The three saves that store a typed number (hand entry, the main Add
//      save, Science / Construction) each read it through this ONE function
//      (section S pins those three; it cannot see a future fourth save).
// Everything runs the REAL code lifted out of wizard-save.js,
// wizard-suggestions.js and app.js. Section P plants the old shape back;
// each plant must go red.
//
// Run: node tests/numsave_tests.js
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs');
const path = require('path');
const { plantsOn, plantsSkipped } = require('./lib/plants');
const APP = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail ? '  -> ' + detail : '')); }
}
function section(t) { console.log('\n== ' + t + ' =='); }
function grab(src, name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('could not find function ' + name);
  let d = 0;
  for (let k = src.indexOf('{', i); k < src.length; k++) {
    if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}
const SRC = { save: APP('wizard-save.js'), sug: APP('wizard-suggestions.js'), app: APP('app.js'), cfg: APP('config.js') };

// The real helpers the save leans on, with the REAL KW-word reader
// (rrKwFromQuery + _rrKwClean); rrKwShown stands in for the "Show KW numbers"
// switch, so each check runs with the switch ON (KW words are search words)
// and OFF (rrKwFromQuery answers '' for everything).
const HELPERS = [grab(SRC.app, 'rrNumBare'), grab(SRC.sug, '_rrIsWheelArrangement'), grab(SRC.sug, '_extractSearchItemNum'),
  grab(SRC.cfg, '_rrKwClean'), grab(SRC.cfg, 'rrKwFromQuery')].join('\n');
function build(normSrc, kwOn) {
  return new Function('rrKwShown', HELPERS + '\n' + normSrc + '\nreturn _normalizeEnteredItemNum;')(() => !!kwOn);
}
const REAL = grab(SRC.save, '_normalizeEnteredItemNum');

// [typed, saved]
const KEEP = [
  ['12345 (Ser A1)', '12345 (Ser A1)'],          // T-2026-12-01-06, Menards
  ['21362 (Ser A1499)', '21362 (Ser A1499)'],    // customer Tony's numbers
  ['AC100 (Ser 1441)', 'AC100 (Ser 1441)'],
  ['R36 *', 'R36 *'],
  ['10 004 627', '10 004 627'],                  // Atlas HO/N/Z catalog spelling
  ['020 00 000', '020 00 000'],                  // Micro-Trains catalog spelling
  ['  12345 (Ser A1)  ', '12345 (Ser A1)'],      // outer spaces still trimmed
];
const PREFIX = [
  ['mth No. 20-93699', '20-93699'],
  ['Lionel 736', '736'],
  ['No. 736', '736'],
  ['Atlas 10 004 627', '10 004 627'],            // the maker comes off, the spaced number stays whole
  ['Menards 12345 (Ser A1)', '12345 (Ser A1)'],
  ['Lionel 6-18319', '18319'],                   // as before: the prefix word goes and "6-" with it (rrNumBare)
];
const UNTOUCHED = [
  ['Custom Caboose', 'Custom Caboose'],
  ['6464-100', '6464-100'],
  ['6-18319', '6-18319'],
  ['', ''],
];
// Words typed after the number are KEPT — what the number box holds is what is
// saved (the hand-entry screen shows it in its own field before Save).
const WORDS = [
  ['6464 boxcar', '6464 boxcar'],
  ['Lionel 6464 boxcar', '6464 boxcar'],
];
// "Show KW numbers" ON: a KW word is a search word, never part of the number.
const KW_ON = [
  ['425 KW4', '425'],
  ['KW15 425', '425'],
  ['12345 (Ser A1)', '12345 (Ser A1)'],
];
// Switch OFF: "KW4" is an ordinary word.
const KW_OFF = [
  ['425 KW4', '425 KW4'],
];

function checkAll(fn, tag) {
  const bad = [];
  KEEP.concat(PREFIX, UNTOUCHED, WORDS).forEach(([typed, want]) => {
    const got = fn(typed);
    if (got !== want) bad.push(JSON.stringify(typed) + ' → ' + JSON.stringify(got) + ' (want ' + JSON.stringify(want) + ')');
  });
  return bad;
}

section('A — a number with a space is saved as typed');
{
  const fn = build(REAL);
  KEEP.forEach(([typed, want]) => ok('A ' + JSON.stringify(typed) + ' saves as ' + JSON.stringify(want), fn(typed) === want, JSON.stringify(fn(typed))));
}

section('B — a prefix in front of the number still comes off');
{
  const fn = build(REAL);
  PREFIX.forEach(([typed, want]) => ok('B ' + JSON.stringify(typed) + ' → ' + JSON.stringify(want), fn(typed) === want, JSON.stringify(fn(typed))));
}

section('C — names and plain numbers are untouched');
{
  const fn = build(REAL);
  UNTOUCHED.forEach(([typed, want]) => ok('C ' + JSON.stringify(typed) + ' unchanged', fn(typed) === want, JSON.stringify(fn(typed))));
  ok('C null and undefined give ""', fn(null) === '' && fn(undefined) === '');
}

section('D — words after the number are kept; KW words follow the switch');
{
  const off = build(REAL, false), on = build(REAL, true);
  WORDS.forEach(([typed, want]) => ok('D ' + JSON.stringify(typed) + ' → ' + JSON.stringify(want), off(typed) === want, JSON.stringify(off(typed))));
  KW_ON.forEach(([typed, want]) => ok('D KW on: ' + JSON.stringify(typed) + ' → ' + JSON.stringify(want), on(typed) === want, JSON.stringify(on(typed))));
  KW_OFF.forEach(([typed, want]) => ok('D KW off: ' + JSON.stringify(typed) + ' → ' + JSON.stringify(want), off(typed) === want, JSON.stringify(off(typed))));
  // every A/B/C case answers the same with the switch on (none holds a KW word)
  const diff = KEEP.concat(PREFIX, UNTOUCHED, WORDS).filter(([t]) => on(t) !== off(t));
  ok('D the switch changes nothing for a value with no KW word', diff.length === 0, diff.map(x => x[0]).join(' | '));
}

section('S — every typed-number save goes through the ONE function');
{
  const s = SRC.save;
  ok('S1 the hand-entry save reads its number through _normalizeEnteredItemNum',
    /async function _saveManualEntry\(\)[\s\S]{0,600}?const itemNum = _normalizeEnteredItemNum\(d\.manualItemNum \|\| ''\);/.test(s));
  ok('S2 the main Add save reads its number through _normalizeEnteredItemNum',
    s.indexOf("const _rawItemNum = _normalizeEnteredItemNum(d.itemNum || d.set_num || '');") > -1);
  ok('S3 the Science / Construction save reads its number through _normalizeEnteredItemNum',
    /async function _saveScienceConstructionItem\([\s\S]{0,700}?const itemNum = _normalizeEnteredItemNum\(d\.itemNum \|\| ''\);/.test(s));
  ok('S4 _normalizeEnteredItemNum is written once', (s.match(/function _normalizeEnteredItemNum\(/g) || []).length === 1);
}

section('P — planted offenders (each must turn red)');
if (plantsOn()) {
  // P1: the old body (live v0.9.2230, word for word) must cut the spaced numbers again.
  const OLD = "function _normalizeEnteredItemNum(raw) {\n  raw = (raw == null ? '' : raw).toString().trim();\n  if (!raw || !/\\s/.test(raw)) return raw;\n"
    + "  var tok = (typeof _extractSearchItemNum === 'function') ? _extractSearchItemNum(raw) : '';\n  if (tok && /\\d/.test(tok)) return tok;\n  return raw;\n}";
  const p1 = checkAll(build(OLD), 'P1');
  ok('P1 plant: the old save is caught (cuts "12345 (Ser A1)" and "10 004 627")',
    p1.some(x => x.indexOf('"12345 (Ser A1)" →') === 0) && p1.some(x => x.indexOf('"10 004 627" →') === 0), p1.join(' | '));
  // P2: a save that keeps every spaced value whole would stop taking a prefix off.
  const p2 = checkAll(build('function _normalizeEnteredItemNum(raw) { return (raw == null ? "" : raw).toString().trim(); }'), 'P2');
  ok('P2 plant: no prefix handling at all is caught ("Lionel 736" stays whole)', p2.some(x => x.indexOf('"Lionel 736" →') === 0), p2.join(' | '));
  // P4: the maker rule cut back to the number alone — "Atlas 10 004 627" → "10" — is caught.
  const p4src = REAL.replace("return [tok].concat(words.slice(i + 1)).join(' ');", 'return tok;');
  const p4 = p4src !== REAL ? checkAll(build(p4src), 'P4') : [];
  ok('P4 plant: the number cut after a maker word is caught', p4src !== REAL && p4.some(x => x.indexOf('"Atlas 10 004 627" →') === 0), p4.join(' | '));
  // P5: the KW guard removed — "425 KW4" would save whole with the switch on.
  const p5src = REAL.replace('var hasKw = (typeof rrKwFromQuery', 'var hasKw = false && (typeof rrKwFromQuery');
  const on5 = build(p5src, true);
  ok('P5 plant: a KW word saved inside the number is caught', p5src !== REAL && on5('425 KW4') !== '425', on5('425 KW4'));
  // P3: a save path that stores the raw number itself (bypassing the function) is caught by S.
  const planted = SRC.save.replace("const itemNum = _normalizeEnteredItemNum(d.manualItemNum || '');", "const itemNum = String(d.manualItemNum || '').split(' ')[0];");
  ok('P3 plant: the hand-entry save cutting the number itself is caught',
    planted !== SRC.save && !/async function _saveManualEntry\(\)[\s\S]{0,600}?const itemNum = _normalizeEnteredItemNum\(d\.manualItemNum \|\| ''\);/.test(planted));
} else {
  plantsSkipped(5);   // P1, P2, P3, P4, P5
}

console.log('\n' + (fail ? 'FAILED' : 'PASSED') + '  —  numsave_tests: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
