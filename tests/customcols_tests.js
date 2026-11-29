// ═══════════════════════════════════════════════════════════════
// customcols_tests.js — 2026-11-28 (customcols). [stated] Brad 16:58 CT "yes"
// to PLAN_2026-11-28_TEN_CUSTOM_COLUMNS.md, 17:17 CT "lets get the extra
// columns fixed first": a customer's spreadsheet carries seven facts of his
// own and the app had five custom columns. Now there are ten, and HOW MANY is
// ONE number, RR_CUSTOM_SLOT_COUNT (config.js).
//
//   C  the one count: keys, the "is it a slot" rule, the field list
//   S  the sheet: PERSONAL_SCHEMA (app.js) names exactly those slots, 1-5
//      where they always were, 6-10 appended at the END
//   T  table-columns.js builds its custom columns from the count
//   I  the import: the model never gets ANY custom slot; the screen's labels
//      and free-slot search come from the count
//   B  Fill-a-column (bulk-tag.js) finds custom6 once 1-5 are named
//   X  scan: no app file hand-types a slot list, a [1-5] slot pattern or the
//      "five custom" words — proven on planted offenders (and NOT on a
//      commented-out one)
//
// Run: node tests/customcols_tests.js
// ═══════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const APP = path.join(__dirname, '..', 'app');
const CFG_NAME = 'con' + 'fig.js';
function src(f) { return fs.readFileSync(path.join(APP, f), 'utf8'); }

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('PASS  ' + name + (detail !== undefined ? '  -> ' + detail : '')); }
  else { fail++; console.log('FAIL  ' + name + (detail !== undefined ? '  -> ' + detail : '')); }
}

// ── C: lift the count + helpers + RR_USER_FIELDS from the config file ──
const cfg = src(CFG_NAME);
const cStart = cfg.indexOf('window.RR_CUSTOM_SLOT_COUNT = ');
const fStart = cfg.indexOf('window.RR_USER_FIELDS = [', cStart);
const fEnd = cfg.indexOf('\n]);', fStart);
ok('C0: harness found the count, the field list and its end', cStart > 0 && fStart > cStart && fEnd > fStart);
const sb = { window: {} };
sb.window.window = sb.window;
vm.createContext(sb);
vm.runInContext(cfg.slice(cStart, fEnd + 4), sb);
const W = sb.window;
ok('C1: RR_CUSTOM_SLOT_COUNT is 10', W.RR_CUSTOM_SLOT_COUNT === 10, W.RR_CUSTOM_SLOT_COUNT);
const keys = W.rrCustomSlotKeys();
ok('C2: rrCustomSlotKeys = custom1 … custom10, in order',
   JSON.stringify(keys) === JSON.stringify(['custom1','custom2','custom3','custom4','custom5','custom6','custom7','custom8','custom9','custom10']), keys.join(','));
ok('C3: rrIsCustomSlot says yes to custom1, custom5, custom6, custom10',
   ['custom1','custom5','custom6','custom10'].every(W.rrIsCustomSlot));
ok('C4: …and no to custom0, custom11, custom01, customX, Custom1, uf_custom1, blank',
   !['custom0','custom11','custom01','customX','Custom1','uf_custom1','',null,undefined].some(W.rrIsCustomSlot));
const fields = W.RR_USER_FIELDS;
const cust = fields.filter(f => f.custom);
ok('C5: the field list holds one custom field per slot, in order',
   JSON.stringify(cust.map(f => f.key)) === JSON.stringify(keys), cust.map(f => f.key).join(','));
ok('C6: each custom field: label "Custom N", its own switch lv_customN_enabled, no hint',
   cust.every((f, i) => f.label === 'Custom ' + (i + 1) && f.pref === 'lv_custom' + (i + 1) + '_enabled' && f.hint === ''));
const order = fields.map(f => f.key);
ok('C7: the customs still sit between Sub Type and the Command IDs (screens list them in this order)',
   order.indexOf('subType') === order.indexOf('custom1') - 1 && order.indexOf('custom10') === order.indexOf('tmccId') - 1, order.join(','));
ok('C8: the fields before and after are unchanged (locationDetail … otherCmdId all present once)',
   ['locationDetail','shipper','subCollection','subType','tmccId','dcsId','dccAddress','otherCmdId'].every(k => order.filter(x => x === k).length === 1));
// planted: a count of 7 must give 7 slots and refuse custom8 (proves the helpers READ the count)
W.RR_CUSTOM_SLOT_COUNT = 7;
ok('C9: planted count 7 → 7 keys, custom8 refused (the helpers read the one number)',
   W.rrCustomSlotKeys().length === 7 && !W.rrIsCustomSlot('custom8') && W.rrIsCustomSlot('custom7'));
W.RR_CUSTOM_SLOT_COUNT = 10;

// ── S: the sheet columns ──
const appjs = src('app.js');
const sm = appjs.match(/const PERSONAL_SCHEMA = \[([\s\S]*?)\n\];/);
const schema = sm ? [...sm[1].matchAll(/^\s*\{ field: '([^']+)'/gm)].map(x => x[1]) : [];
ok('S0: harness read PERSONAL_SCHEMA', schema.length > 50, schema.length);
const schemaCust = schema.filter(f => /^custom\d+$/.test(f));
ok('S1: PERSONAL_SCHEMA names exactly the slots the count makes',
   JSON.stringify(schemaCust) === JSON.stringify(keys), schemaCust.join(','));
// A sheet column is a POSITION: Custom 1-5 were columns 45-49 (0-based 44-48)
// on every member's sheet before this change. Pinned on purpose — moving them
// would put every member's custom values under the wrong heading.
ok('S2: Custom 1-5 keep their columns (0-based 44-48) — pinned, never moves',
   schema.indexOf('custom1') === 44 && schema.indexOf('custom5') === 48, schema.indexOf('custom1') + '-' + schema.indexOf('custom5'));
ok('S3: Custom 6-10 are appended AFTER every column that existed before (after Other Command ID), together and in order',
   schema.indexOf('custom6') > schema.indexOf('otherCmdId') && schema.indexOf('otherCmdId') === 57 &&
   [6,7,8,9,10].every((n, i) => schema.indexOf('custom' + n) === schema.indexOf('custom6') + i));
ok('S4: every Custom N column is headed "Custom N"',
   [1,2,3,4,5,6,7,8,9,10].every(n => new RegExp("field: 'custom" + n + "',\\s+header: 'Custom " + n + "' }").test(sm[1])));
ok('S5: no field name appears twice in PERSONAL_SCHEMA', new Set(schema).size === schema.length);

// ── T: table-columns.js ──
const tc = src('table-columns.js');
ok('T1: the custom table columns are built from rrCustomSlotKeys()',
   /\]\.concat\(\(typeof rrCustomSlotKeys === 'function' \? rrCustomSlotKeys\(\) : \[\]\)\.map\(function \(k, i\) \{[\s\S]{0,300}return \{ col: k, label: 'Custom ' \+ \(i \+ 1\), pdKey: k, userField: true \};/.test(tc));

// ── I: the import ──
global.window = undefined;
eval(require('./lib/num-rule').numRuleGlobal());
// The import model's answer is checked against the fields it was offered
// (rrImpBuildAiPayload's appFields), which never include a custom slot — so to
// prove the slot filter itself, the sandbox OFFERS custom7 and the filter must
// still refuse it; a planted copy without the filter must keep it.
const coreSrc = fs.readFileSync(path.join(APP, 'import-core.js'), 'utf8');
function runValidate(source) {
  const box = { console: { log() {}, warn() {} } };
  box.global = box; box.window = box;
  vm.createContext(box);
  vm.runInContext(require('./lib/num-rule').numRuleGlobal() + '\n' + source, box);
  const real = box.rrImpBuildAiPayload;
  box.rrImpBuildAiPayload = function () { const p = real.apply(this, arguments); p.appFields = p.appFields.concat(['custom7', 'custom1']); return p; };
  const r = box.rrImpValidateAiAnswer({ mappings: { Archive: { 'Inv #': 'custom7', 'Item No': 'custom1', 'Brand': 'manufacturer' } }, tabClass: {}, gradeTable: [], questions: [] },
                                      [{ name: 'Archive', headers: ['Inv #', 'Item No', 'Brand'], rows: [] }]);
  return (r && r.mappings && r.mappings.Archive) || {};
}
const FILTER = "          if (/^custom\\d+$/.test(f)) return;";
ok('I0: harness found the slot filter line in import-core.js', coreSrc.indexOf(FILTER) > 0);
const mapped = runValidate(coreSrc);
ok('I1: the import model can never place a column in a custom slot — custom7 and custom1 refused even when offered, Brand kept',
   !Object.values(mapped).some(v => /^custom/.test(v)) && mapped['brand'] === 'manufacturer', JSON.stringify(mapped));
const plantedMap = runValidate(coreSrc.replace(FILTER, '          // (planted: filter removed)'));
ok('I1b: planted — with the filter line removed, custom7 gets through (so I1 can fail)', Object.values(plantedMap).indexOf('custom7') >= 0, JSON.stringify(plantedMap));
const iu = src('import-ui.js');
ok('I2: the import screen labels every slot from the count',
   /rrCustomSlotKeys\(\) : \[\]\)\.forEach\(function \(k, i\) \{ _IMP_FIELD_LABELS\[k\] = 'Custom column ' \+ \(i \+ 1\); \}\);/.test(iu));
ok('I3: …and searches the count\'s slots for a free one',
   /function _impFreeCustomSlot\(\) \{[\s\S]{0,300}var slots = rrCustomSlotKeys\(\);/.test(iu));
ok('I5: the "What these mean" panel lists ONE spare slot (Custom 1), whatever the count — read from the count',
   /var _slot = \(typeof rrIsCustomSlot === 'function'\) \? rrIsCustomSlot\(k\)[\s\S]{0,120}!\(_slot && k !== 'custom1'\)/.test(iu));
ok('I4: …and the "all in use" words say the real number',
   /'All ' \+ RR_CUSTOM_SLOT_COUNT \+ ' custom columns are in use/.test(iu));

// ── B: Fill-a-column finds custom6 once 1-5 are named ──
const bt = src('bulk-tag.js');
function lift(s, name) {
  const a = s.indexOf('function ' + name + '(');
  let i = s.indexOf('{', a), d = 0;
  for (; i < s.length; i++) { if (s[i] === '{') d++; else if (s[i] === '}') { d--; if (!d) break; } }
  return s.slice(a, i + 1);
}
const prefs = {};
const bsb = { state: { personalData: {} }, rrPrefRead: k => prefs[k] || '', rrCustomSlotKeys: W.rrCustomSlotKeys, rrIsCustomSlot: W.rrIsCustomSlot };
vm.createContext(bsb);
vm.runInContext(lift(bt, 'rrTagCustomIsFree') + '\n' + lift(bt, 'rrTagFreeCustomSlot'), bsb);
for (let n = 1; n <= 5; n++) prefs['lv_label_custom' + n] = 'Col ' + n;
ok('B1: with Custom 1-5 named, the next free slot is custom6', bsb.rrTagFreeCustomSlot() === 'custom6', bsb.rrTagFreeCustomSlot());
bsb.state.personalData = { a: { custom6: 'filled last year' } };
ok('B2: a slot with data in it is never offered — next is custom7', bsb.rrTagFreeCustomSlot() === 'custom7', bsb.rrTagFreeCustomSlot());
for (let n = 6; n <= 10; n++) prefs['lv_label_custom' + n] = 'Col ' + n;
ok('B3: all ten named → no free slot', bsb.rrTagFreeCustomSlot() === '');
ok('B4: custom11 is never a free slot', bsb.rrTagCustomIsFree('custom11') === false);
ok('B5: the "all in use" words say the real number (both places)',
   (bt.match(/'All ' \+ RR_CUSTOM_SLOT_COUNT \+ ' spare columns are in use/g) || []).length === 2);

// ── X: the scan ──
// Strip full-line // comments only (never /* */ — a regex can open one).
function code(text) { return text.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'); }
const OFFENDERS = [
  // any hand-typed digit RANGE or SET after 'custom' ([1-5], [2-5], [12345], ([1-5])) — the review found a [2-5] the first scan missed
  { id: 'a hand-typed slot range', re: /custom\(?\[\d+(-\d+)?\]/ },
  { id: 'a hand-typed custom1…custom5 list', re: /['"]custom1['"][\s\S]{0,120}['"]custom5['"]/ },
  { id: "a loop to 5 building 'custom' + i", re: /i\s*<=\s*5[\s\S]{0,80}['"]custom['"]\s*\+/ },
  { id: 'a label table typing custom5', re: /\bcustom5\s*:/ },
  { id: '"five" custom/spare column words', re: /\b(five|5)\s+(custom|spare)\b|up to 5 columns/i },
];
function offences(name, text) {
  const out = [];
  const c = code(text);
  OFFENDERS.forEach(o => { if (o.re.test(c)) out.push(name + ': ' + o.id); });
  return out;
}
// PERSONAL_SCHEMA is the one allowed place to name slot columns (positions);
// it is checked by S1-S4 instead, so its { field: 'customN' } lines are blanked.
function scanText(name, text) {
  if (name === 'app.js') text = text.replace(/^\s*\{ field: 'custom\d+',\s+header: 'Custom \d+' \},?$/gm, '');
  // the ONE rule itself (rrIsCustomSlot in the config file) names the slot shape — that line only
  if (name === CFG_NAME) text = text.replace("var m = /^custom([1-9]\\d*)$/.exec(String(key || ''));", '');
  return offences(name, text);
}
const files = fs.readdirSync(APP).filter(f => /\.js$/.test(f) || f === 'index.html');
let found = [];
files.forEach(f => { found = found.concat(scanText(f, src(f))); });
ok('X1: no app file (' + files.length + ', incl. index.html) hand-types a slot list, a [1-5] pattern or "five custom" words',
   found.length === 0, found.join(' | ') || 'none');
// planted offenders — each must fire
const PLANTS = [
  "if (/^custom[1-5]$/.test(k)) return;",
  "return k !== 'ignore' && !/^custom[2-5]$/.test(k);",
  "var m = /^uf_(custom[12345])$/.exec(id);",
  "var slots = ['custom1', 'custom2', 'custom3', 'custom4', 'custom5'];",
  "for (var i = 1; i <= 5; i++) { x('custom' + i); }",
  "var L = { custom1:'Custom 1', custom5:'Custom 5' };",
  "showToast('All five custom columns are in use');",
  "<span>and up to 5 columns you name yourself</span>",
];
PLANTS.forEach((p, i) => ok('X2.' + (i + 1) + ': planted offender caught — ' + p.slice(0, 50), scanText('planted.js', 'var a = 1;\n' + p + '\n').length > 0));
ok('X3: a commented-out offender is NOT caught', scanText('planted.js', "// if (/^custom[1-5]$/.test(k)) return;\nvar a = 1;\n").length === 0);
ok('X4: a schema line in app.js is allowed, but the same line in another file is caught',
   scanText('app.js', "  { field: 'custom5',              header: 'Custom 5' },\n").length === 0 &&
   scanText('other.js', "var x = { custom1: 1 }; var y = ['custom1','custom5'];").length > 0);
// the one count is read — not a second number somewhere
const second = files.filter(f => f !== CFG_NAME && /RR_CUSTOM_SLOT_COUNT\s*=[^=]/.test(code(src(f))));
ok('X4b: the slot rule\'s own line is allowed in the config file only', scanText(CFG_NAME, "  var m = /^custom([1-9]\\d*)$/.exec(String(key || ''));\n").length === 0 && scanText('other.js', "  var m = /^custom([1-9]\\d*)$/.exec(String(key || ''));\n").length > 0);
ok('X5: RR_CUSTOM_SLOT_COUNT is SET in one file only (the config file)', second.length === 0, second.join(',') || 'none');

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
