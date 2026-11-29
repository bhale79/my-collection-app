// ═══════════════════════════════════════════════════════════════
// makerlist_tests.js — 2026-11-28 (makerlist). [stated] Brad 17:20 CT "we need
// to add all of his manufacters to the manufacter on the manual add so you
// don't have to type them in" → 18:17 CT "yes, as quickly as possible".
// An HO collector (Tony) found none of his makers on the hand-entry list, and
// the makers he typed with "Add & remember" lived in ONE browser — clearing
// the cache lost them.
//
//   L  the hand-entry list holds his makers + every catalog maker, spelled as
//      the catalog spells it; A-Z, no repeats, common ⊂ all
//   R  remembered makers: ONE reader / ONE writer through the account doors
//      (rrPrefRead / rrPrefWrite), snapping to a known spelling, capped
//   U  two devices' lists are COMBINED on first meeting (RR_PREF_UNION)
//   X  scan: no app file reads or writes rr_custom_makers raw (planted)
//
// Run: node tests/makerlist_tests.js
// ═══════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const APP = path.join(__dirname, '..', 'app');
const CFG_NAME = 'con' + 'fig.js';
const read = f => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('PASS  ' + name + (detail !== undefined ? '  -> ' + detail : '')); }
  else { fail++; console.log('FAIL  ' + name + (detail !== undefined ? '  -> ' + detail : '')); }
}

// The whole config file, in a sandbox with a stand-in account door.
const store = {}, writes = [];
const ls = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const ctx = { console: { log() {}, warn() {}, error() {} }, setTimeout, clearTimeout, localStorage: ls, navigator: { userAgent: 'node' }, document: { addEventListener() {}, createElement: () => ({ style: {} }), querySelector: () => null, getElementById: () => null } };
ctx.window = ctx; ctx.self = ctx; ctx.addEventListener = ctx.removeEventListener = function () {};
// the account door the app gives config.js (app.js _prefGet / _prefSet)
ctx._prefGet = (k, d) => { const v = ls.getItem(k); return v === null ? d : v; };
ctx._prefSet = (k, v) => { writes.push(k); ls.setItem(k, v); ls.setItem(k + '__at', String(Date.now())); };
vm.createContext(ctx);
const CFG = read(CFG_NAME);
let loaded = true;
try { vm.runInContext(CFG + '\n;this.__ERAS = ERAS;', ctx, { filename: CFG_NAME }); }
catch (e) { loaded = false; ok('L0 the config file loads in the sandbox', false, e.message); }

if (loaded) {
  const M = ctx.MANUAL_MANUFACTURERS, all = M.all, common = M.common;
  const has = n => all.indexOf(n) >= 0;
  // Tony's list (his email + the makers in his spreadsheet), as the list spells them
  const TONY = ['Athearn', 'Globe', 'Varney', 'Penn Line', 'Walthers', 'Ulrich', 'MDC Roundhouse', 'Silver Streak',
    'Central Valley', 'Main Line Models', 'Ye Olde Huff N Puff', 'Northeastern Scale Models', 'Train Miniature',
    'Lindberg', 'Bev-Bel', 'Robins Rails', 'Tichy', 'Gould', 'Accurail', 'Branchline', 'InterMountain', 'Red Caboose',
    'New England Models', 'Proto 2000', 'Stewart', 'English', 'Menzies', 'Mantua', 'Tyco', 'Atlas', 'Display-Craft',
    'LaBelle', 'Binkley', 'Life-Like', 'Bowser', 'AHM', 'Bachmann', 'IHC', 'Model Power', 'Lee Town', 'Sparrows Point Division'];
  const missing = TONY.filter(n => !has(n));
  ok('L1 every one of Tony\'s makers is on the hand-entry list (' + TONY.length + ')', missing.length === 0, missing.join(', ') || 'all there');
  // every maker the catalog itself names (ERAS[*].manufacturer), spelled the same
  const SKIP = { '': 1, any: 1, unknown: 1, 'a.c. gilbert': 1 };   // A.C. Gilbert = 'American Flyer' on this list
  const catMakers = [...new Set(Object.values(ctx.__ERAS).map(e => String((e && e.manufacturer) || '')).filter(m => !SKIP[m.toLowerCase()]))];
  const catMissing = catMakers.filter(m => !has(m));
  ok('L2 every catalog maker (' + catMakers.length + ') is on the list, spelled as the catalog spells it', catMissing.length === 0, catMissing.join(', ') || catMakers.join(', '));
  ok('L3 A-Z (case ignored)', all.every((n, i) => i === 0 || all[i - 1].toLowerCase() <= n.toLowerCase()),
     all.filter((n, i) => i > 0 && all[i - 1].toLowerCase() > n.toLowerCase()).join(', ') || 'sorted');
  const lc = all.map(n => n.toLowerCase());
  ok('L4 no maker twice (case ignored)', new Set(lc).size === lc.length);
  ok('L5 every common chip is also on the full list', common.every(has), common.filter(n => !has(n)).join(', ') || 'all');
  ok('L6 the O-gauge makers that were there stay (nothing dropped)',
     ['3rd Rail', 'All-Nation', 'American Flyer', 'Atlas O', 'Bachmann', 'Dorfan', 'Hafner', 'Industrial Rail', 'Ives', 'K-Line', 'Kusan', 'Lionel',
      'LGB', 'Lionel Corporation Tinplate', 'Marx', 'McCoy', 'Menards', 'MTH', 'Pride Lines', 'RMT', 'Right-of-Way Industries', 'Sunset Models',
      'Unique Art', 'USA Trains', 'Weaver', 'Williams', 'Williams by Bachmann'].every(has));

  // ── R: remembered makers ──
  ok('R1 nothing remembered → an empty list', JSON.stringify(ctx.rrCustomMakers()) === '[]');
  const got = ctx.rrCustomMakerAdd('  Elektoy  ', all);
  ok('R2 a new maker is remembered as typed (trimmed) …', got === 'Elektoy' && JSON.stringify(ctx.rrCustomMakers()) === '["Elektoy"]', JSON.stringify(ctx.rrCustomMakers()));
  ok('R3 … through the ACCOUNT door (_prefSet → stamped, so it syncs)', writes.indexOf('rr_custom_makers') >= 0 && store['rr_custom_makers__at'] !== undefined);
  writes.length = 0;
  ok('R4 a maker already on the list snaps to its spelling and writes nothing', ctx.rrCustomMakerAdd('athearn', all) === 'Athearn' && writes.length === 0);
  ok('R5 a remembered one in another capitalization snaps too', ctx.rrCustomMakerAdd('ELEKTOY', all) === 'Elektoy' && ctx.rrCustomMakers().length === 1);
  ok('R6 a blank name is refused', ctx.rrCustomMakerAdd('   ', all) === '' && ctx.rrCustomMakers().length === 1);
  for (let i = 0; i < 120; i++) ctx.rrCustomMakerAdd('Maker ' + i, all);
  ok('R7 capped at ' + ctx.RR_CUSTOM_MAKERS_MAX + ' (was 40)', ctx.RR_CUSTOM_MAKERS_MAX === 100 && ctx.rrCustomMakers().length === ctx.RR_CUSTOM_MAKERS_MAX, ctx.rrCustomMakers().length);
  writes.length = 0;
  const fullName = ctx.rrCustomMakerAdd('One Too Many', all);
  ok('R7b a full list writes NOTHING, says so (rrCustomMakersWasFull), and still hands back the name for the item', fullName === 'One Too Many' && ctx.rrCustomMakersWasFull === true && writes.length === 0 && ctx.rrCustomMakers().indexOf('One Too Many') < 0);
  ctx.rrCustomMakerAdd('Elektoy', all);
  ok('R7c …and the flag is cleared on the next call', ctx.rrCustomMakersWasFull === false);
  store['rr_custom_makers'] = 'not json';
  ok('R8 a damaged saved value reads as empty, never throws', JSON.stringify(ctx.rrCustomMakers()) === '[]');

  // ── U: two devices meet ──
  // review 2026-11-28: a list both devices add to is combined on EVERY meeting (not only the first)
  const AU = ctx.RR_PREF_ALWAYS_UNION.rr_custom_makers;
  ok('U1 rr_custom_makers is on the combine-EVERY-meeting list, and not on the first-meeting one', typeof AU === 'function' && !ctx.RR_PREF_UNION.rr_custom_makers);
  const u = JSON.parse(AU('["Varney","Elektoy"]', '["elektoy","Lee Town"]'));
  ok('U2 combined: every maker either side has, once (case ignored), A-Z', JSON.stringify(u) === '["Elektoy","Lee Town","Varney"]', JSON.stringify(u));
  ok('U2b canonical: the same makers in any order give the same text (so two devices that agree stop writing)', AU('["B","a"]', '[]') === AU('["a"]', '["B"]'));
  const big = JSON.stringify(Array.from({ length: 90 }, (x, i) => 'A' + i)), big2 = JSON.stringify(Array.from({ length: 90 }, (x, i) => 'B' + i));
  ok('U2c a combine never drops a maker (no cap on the combine)', JSON.parse(AU(big, big2)).length === 180);
  ok('U3 one side unreadable → the other side kept', AU('oops', '["A"]') === '["A"]' && AU('["B"]', 'oops') === '["B"]');
}

// ── M: an old per-browser list meets the account on the first sync (review round 2) ──
// Before v0.9.2173 rr_custom_makers was written raw (no __at stamp). The REAL
// _prefsLocalState + rrPrefsMerge (drive.js) must offer that list to the merge so
// the every-meeting combine keeps it with the account's list; a planted copy of
// drive.js without the fix must lose it (proves the check can fail).
if (loaded) {
  const DRIVE = read('drive.js');
  function liftFn(src, name) {
    const a = src.indexOf('function ' + name + '(');
    let i = src.indexOf('{', a), d = 0;
    for (; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}') { d--; if (!d) break; } }
    return src.slice(a, i + 1);
  }
  function firstSync(driveSrc) {
    const st = { rr_custom_makers: '["Varney","Lee Town"]' };   // device B: raw, unstamped (pre-2173)
    const box = {
      localStorage: { get length() { return Object.keys(st).length; }, key: i => Object.keys(st)[i], getItem: k => (k in st ? st[k] : null), setItem: (k, v) => { st[k] = String(v); } },
    };
    box.window = { RR_PREF_UNION: ctx.RR_PREF_UNION, RR_PREF_ALWAYS_UNION: ctx.RR_PREF_ALWAYS_UNION };
    vm.createContext(box);
    vm.runInContext("const PREF_AT_SUFFIX = '__at';\n" + liftFn(driveSrc, '_prefsLocalState') + '\n' + liftFn(driveSrc, 'rrPrefsMerge') +
                    '\nthis.__ls = _prefsLocalState; this.__merge = rrPrefsMerge;', box);
    const L = box.__ls();
    const remote = { rr_custom_makers: { v: '["Athearn","Bowser"]', t: 1700000000000 } };   // the account (device A got there first)
    const res = box.__merge(L.local, L.stamps, remote, 1800000000000, ctx.RR_PREF_UNION, L.met, ctx.RR_PREF_ALWAYS_UNION);
    const kept = res.apply.rr_custom_makers !== undefined ? res.apply.rr_custom_makers : st.rr_custom_makers;
    return { kept: JSON.parse(kept), pushed: res.push.rr_custom_makers ? JSON.parse(res.push.rr_custom_makers.v) : null };
  }
  const FIX = DRIVE.indexOf("const AU = (typeof window !== 'undefined' && window.RR_PREF_ALWAYS_UNION) || {};");
  ok('M0 harness found the fix in _prefsLocalState', FIX > 0);
  const real = firstSync(DRIVE);
  ok('M1 first sync: the device\'s old list AND the account\'s are both kept on the device', ['Athearn', 'Bowser', 'Lee Town', 'Varney'].every(m => real.kept.indexOf(m) >= 0), JSON.stringify(real.kept));
  ok('M2 …and the combined list goes up to the account', !!real.pushed && ['Athearn', 'Bowser', 'Lee Town', 'Varney'].every(m => real.pushed.indexOf(m) >= 0), JSON.stringify(real.pushed));
  // planted: the AU block taken out
  const a = FIX, b = DRIVE.indexOf('});', a) + 3;
  const planted = firstSync(DRIVE.slice(0, a) + DRIVE.slice(b));
  ok('M3 planted: without the fix the device\'s old makers are written over (Varney lost) — so M1 can fail', planted.kept.indexOf('Varney') < 0, JSON.stringify(planted.kept));
}

// ── X: no raw reads/writes of the key outside the config file ──
function code(t) { return t.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'); }
const RAW = /localStorage\.(getItem|setItem|removeItem)\(\s*['"]rr_custom_makers['"]/;
const files = fs.readdirSync(APP).filter(f => /\.js$/.test(f) || f === 'index.html');
const raw = files.filter(f => f !== CFG_NAME && RAW.test(code(read(f))));
ok('X1 no app file reads or writes rr_custom_makers raw (' + files.length + ' files) — the account reader/writer only', raw.length === 0, raw.join(', ') || 'none');
ok('X2 planted: a raw read is caught', RAW.test(code("var a = JSON.parse(localStorage.getItem('rr_custom_makers') || '[]');")));
ok('X3 planted: a raw write is caught', RAW.test(code("localStorage.setItem(\"rr_custom_makers\", '[]');")));
ok('X4 a commented-out raw read is not', !RAW.test(code("// localStorage.getItem('rr_custom_makers')")));
const wiz = read('wizard.js'), appjs = read('app.js');
ok('X5 the Add step reads and writes through rrCustomMakers / rrCustomMakerAdd, and says when the list is full', /_customMakers = rrCustomMakers\(\);/.test(wiz) && /name = rrCustomMakerAdd\(name, _common\.concat\(_all\)\)/.test(wiz) && /window\.rrCustomMakersWasFull && typeof showToast/.test(wiz));
const iu2 = read('import-ui.js');
ok('X7 the import\'s maker picker lists each maker once (case + accents ignored)', /function _impKnownMakers[\s\S]{0,1600}normalize\('NFD'\)[\s\S]{0,200}if \(_seen\[k\]\) return false;/.test(iu2));
ok('X6 rrKnownMakers (app.js) reads the remembered makers through rrCustomMakers', /function rrKnownMakers[\s\S]{0,700}rrCustomMakers\(\)/.test(appjs));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
