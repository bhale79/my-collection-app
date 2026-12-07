#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// makerdedupe_tests.js — the maker in the app's "same row" check
// 2026-12-06, [stated] Brad 19:19 CT → 20:05 CT "Yes and ship it" (WAITING line
// "SUGGESTION — the maker in the app's 'same row' check", found by Chat 1 HO finish
// in MASTER_EDIT_2026-12-04_TZHO2_OHB.md).
//
// The app folds catalog rows that say the same thing into one (app-data.js
// _deduplicateMaster). Its key had no maker, so on Other HO Brands 13 pairs —
// two makers, one number, the same words (E. Suydam & Co / California Model Co
// re-issues and the like) — showed as ONE item. Measured on the live master
// 2026-12-06: 242,990 rows shown → 243,003 with the maker; the 13 pairs are the
// only change in any era. The audit (tools/master-audit/audit.js) lifts the same
// key, and its "one product" grouping now carries the maker too: 9,933 flags →
// 1,323 (dup-key 8,907 → 323, dup-exact 144 → 118), nothing else moved.
//
//   A  the app's dedupe, lifted from the real app-data.js
//   B  the audit's rules on a planted tab with a Manufacturer column
//   C  planted offenders — each proves a check above can fail
// ════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path');
const { plantsOn, plantsSkipped } = require('./lib/plants');
const audit = require('../tools/master-audit/audit.js');

let pass = 0, fail = 0;
function T(n, cond, detail) {
  console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (detail === undefined ? '' : JSON.stringify(detail))));
  cond ? pass++ : fail++;
}
function section(t) { console.log('\n== ' + t + ' =='); }

const DAT = fs.readFileSync(path.join(__dirname, '..', 'app', 'app-data.js'), 'utf8');
function grab(src, name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('could not find ' + name);
  let d = 0; const s0 = src.indexOf('{', i);
  for (let k = s0; k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}
const liftDedupe = src => new Function(grab(src, '_deduplicateMaster') + '\nreturn _deduplicateMaster;')();
const MAKER_PART = " + '|' + String(m.manufacturer || '').trim().toLowerCase()";

const row = o => Object.assign({ itemNum: '', roadName: '', variation: '', poweredDummy: '', description: '', trackPower: '', subType: '', _yearRaw: '', manufacturer: '', rowId: '' }, o);
const SUYDAM = row({ itemNum: '563', description: 'Complete Lumber Company Building Kit', manufacturer: 'E. Suydam & Co', rowId: 'AAAAAAAAAA' });
const CALMOD = row({ itemNum: '563', description: 'Complete Lumber Company Building Kit', manufacturer: 'California Model Co', rowId: 'BBBBBBBBBB' });
const SUYDAM2 = row({ itemNum: '563', description: 'Complete Lumber Company Building Kit', manufacturer: 'E. Suydam & Co', rowId: 'CCCCCCCCCC' });
const SUYDAM_CASE = row({ itemNum: '563', description: 'Complete Lumber Company Building Kit', manufacturer: '  e. suydam & CO ', rowId: 'DDDDDDDDDD' });
const LIONEL_A = row({ itemNum: '6464-1', roadName: 'Western Pacific', description: 'Boxcar', rowId: 'EEEEEEEEEE' });
const LIONEL_B = row({ itemNum: '6464-1', roadName: 'Western Pacific', description: 'Boxcar', rowId: 'FFFFFFFFFF' });

function checkA(dedupe) {
  const r = {};
  const a1 = dedupe([row(SUYDAM), row(CALMOD)]);   // copies: a fold writes _altRowIds onto the row it keeps
  r.A1 = a1.length === 2;
  const a2 = dedupe([row(SUYDAM), row(SUYDAM2)]);
  r.A2 = a2.length === 1 && a2[0].rowId === 'AAAAAAAAAA' && JSON.stringify(a2[0]._altRowIds) === '["CCCCCCCCCC"]';
  r.A3 = dedupe([row(SUYDAM), row(SUYDAM_CASE)]).length === 1;
  r.A4 = dedupe([row(LIONEL_A), row(LIONEL_B)]).length === 1;
  const rail = dedupe([row({ itemNum: '9017', description: 'two rails or three', trackPower: '3-Rail', manufacturer: 'Atlas' }),
                       row({ itemNum: '9017', description: 'two rails or three', trackPower: '2-Rail', manufacturer: 'Atlas' })]);
  const words = dedupe([row({ itemNum: '501', description: 'Mission Style Station', manufacturer: 'Ayres' }),
                        row({ itemNum: '501', description: 'Mission Style Depot', manufacturer: 'Ayres' })]);
  r.A5 = rail.length === 2 && words.length === 2;
  return r;
}

(async () => {
  // ── A ───────────────────────────────────────────────────────────────────
  section('A · the app\'s dedupe (lifted from app-data.js)');
  const dedupe = liftDedupe(DAT);
  const a = checkA(dedupe);
  T('A1  two makers, one number, the same words — BOTH rows show (the 13 Other HO Brands pairs)', a.A1);
  T('A2  the same maker twice — still one row, and the twin keeps answering to its Row ID (_altRowIds)', a.A2);
  T('A3  the same maker written with other capitals or spaces is still one maker — one row', a.A3);
  T('A4  rows with no maker (the Lionel tabs) fold exactly as before', a.A4);
  T('A5  every other field still counts: a 3-rail / 2-rail pair and two descriptions stay two rows', a.A5);
  const A = audit.loadApp();
  const key = A.masterDedupeKey(SUYDAM);
  T('A6  the maker is the LAST field of the key (the audit reads it off the end)', /\|e\. suydam & co$/.test(key) && key.split('|').length === 9, key);
  // the maker comes off the sheet by its header, wherever the column sits
  const H = ['Item Number', 'Item Type', 'Description', 'Manufacturer', 'Gauge'];
  const H2 = ['Manufacturer', 'Item Number', 'Item Type', 'Description', 'Gauge'];
  const cm = A.buildMasterColMap(H), cm2 = A.buildMasterColMap(H2);
  const p1 = A.parseMasterRow(['563', 'Accessory', 'Complete Lumber Company Building Kit', 'E. Suydam & Co', 'HO'], 'Other HO Brands', cm);
  const p2 = A.parseMasterRow(['California Model Co', '563', 'Accessory', 'Complete Lumber Company Building Kit', 'HO'], 'Other HO Brands', cm2);
  T('A7  the Manufacturer column is read by its header name (first or fourth column) — and the two sheet rows stay two',
    p1.manufacturer === 'E. Suydam & Co' && p2.manufacturer === 'California Model Co' && dedupe([p1, p2]).length === 2, [p1.manufacturer, p2.manufacturer]);
  // A8 scans EVERY app file (review finding 5): the key's tail, written anywhere, is a second copy
  const APPDIR = path.join(__dirname, '..', 'app');
  const appTexts = fs.readdirSync(APPDIR).filter(f => /\.js$/.test(f)).map(f => ({ f, t: f === 'app-data.js' ? DAT : fs.readFileSync(path.join(APPDIR, f), 'utf8') }));
  const keyCopies = texts => texts.reduce((n, x) => n + (x.t.match(/\(m\.trackPower \|\| ''\) \+ '\|' \+ \(m\.subType/g) || []).length, 0);
  T('A8  there is ONE dedupe key in the whole app — no second copy of it to drift', keyCopies(appTexts) === 1, keyCopies(appTexts));

  // ── B ───────────────────────────────────────────────────────────────────
  section('B · the audit on a planted tab with a Manufacturer column');
  const AH = ['Item Number', 'Item Type', 'Road Name', 'Description', 'Gauge', 'Year Produced', 'Variation #', 'Manufacturer'];
  const r8 = (num, desc, mk, road) => [num, 'Accessory', road || '', desc, 'HO', '1965', '', mk];
  const TAB = [AH,
    r8('563', 'Complete Lumber Company Building Kit', 'E. Suydam & Co'), r8('563', 'Complete Lumber Company Building Kit', 'California Model Co'),
    r8('82', 'Purina Chow Feed Mill Building Kit', 'E. Suydam & Co'), r8('82', 'Purina Chow Feed Mill', 'E. Suydam & Co'),
    r8('781', 'Cattle Loading Pens Kit', 'Campbell Scale Models'), r8('781', 'Cattle Loading Pens Kit', ''),
    r8('88', 'Bekins Storage Warehouse Building Kit', 'Alpine Division Scale Models'), r8('88', 'Bekins Storage Warehouse Building Kit', ' alpine division scale models'),
    r8('30102', 'Double Timber Tunnel Portal', 'G.L.R. Industries'), r8('30102', 'Timber Tunnel Portal, double', 'Model Dynamics'),
    r8('700', 'Water Tower Kit', 'Foo | Bar'), r8('700', 'Water Tower', 'Baz | Bar'),
    r8('11010', 'Union Trust Bank Building Kit', 'SLM'), r8('11010', 'Union Trust Bank, built up', '')];
  const fake = { tab: 'Other HO Brands', era: 'other_ho', key: 'items' };
  const flagsOf = (AA) => { const res = audit.checkTab(AA, fake, TAB); const by = {}; res.flags.forEach(f => { (by[f.itemNum + '|' + f.rule] = by[f.itemNum + '|' + f.rule] || []).push(f); }); return by; };
  const checkB = by => ({
    B1: !by['563|dup-exact'] && !by['563|dup-key'] && !by['563|dup-maker-gap'],
    B2: (by['82|dup-key'] || []).length === 2,
    B3: (by['781|dup-maker-gap'] || []).length === 2 && !by['781|dup-exact'],
    B4: (by['88|dup-exact'] || []).length === 2,
    B5: !by['30102|dup-key'] && !by['30102|dup-exact'],
    B7: !by['700|dup-key'] && !by['700|dup-maker-gap'],
    B8: !by['11010|dup-maker-gap'] && (by['11010|dup-key'] || []).length === 0,
    B9: (by['781|dup-maker-gap'] || []).map(f => f.value).sort().join('/') === '/Campbell Scale Models',
  });
  const b = checkB(flagsOf(A));
  T('B1  two makers, one number, the same words — no flag of any kind (two products)', b.B1);
  T('B2  ONE maker telling one product two ways is still dup-key', b.B2);
  T('B3  a maker on one row and none on its twin — dup-maker-gap on both (the app would show both)', b.B3);
  T('B4  the same maker with other capitals or spaces is one maker — dup-exact (the app keeps one)', b.B4);
  T('B5  two makers, one number, different words — not dup-key any more (the 8,579 Other HO Brands flags of 2026-12-04)', b.B5);
  T('B7  a maker name with a "|" in it is read whole — "Foo | Bar" and "Baz | Bar" are two makers', b.B7);
  T('B8  a maker row and a blank row that say DIFFERENT things are not twins — no maker-gap flag', b.B8);
  T('B9  a maker-gap flag shows the maker cell of each row (one blank, one filled), not the item number', b.B9);
  T('B6  the audit\'s rule table names the new rule as a check, and dup-key now says "maker"',
    audit.TAB_RULES.some(r => r.id === 'dup-maker-gap' && r.sev === 'check') && /maker\)/.test(audit.TAB_RULES.find(r => r.id === 'dup-key').title));

  // ── C ───────────────────────────────────────────────────────────────────
  section('C · planted offenders');
  if (plantsOn()) {
    T('C0  the planted app key below really is the shipped key minus the maker', DAT.indexOf(MAKER_PART) > 0);
    const oldDedupe = liftDedupe(DAT.replace(MAKER_PART, ''));
    T('C1  the old key (no maker) shows ONE of the two makers — A1 goes red on it', !checkA(oldDedupe).A1 && checkA(oldDedupe).A2);
    const noCase = liftDedupe(DAT.replace(MAKER_PART, " + '|' + (m.manufacturer || '')"));
    T('C2  a maker compared as typed (no trim, no lower-case) splits "E. Suydam & Co" from "e. suydam & CO" — A3 goes red', !checkA(noCase).A3 && checkA(noCase).A1);
    const Aold = Object.assign({}, A, { masterDedupeKey: m => { const k = A.masterDedupeKey(m); return k.slice(0, k.lastIndexOf('|')); } });
    const bOld = checkB(flagsOf(Aold));
    T('C3  an audit key without the maker calls the two-maker pair a duplicate — B1 goes red', !bOld.B1);
    // C4: the first makerOf read the maker after the LAST '|' — "Foo | Bar" and "Baz | Bar" both read "bar" (review finding 1)
    const AUD = fs.readFileSync(path.join(__dirname, '..', 'tools', 'master-audit', 'audit.js'), 'utf8');
    const oldMaker = "function makerOf(A, m) { const k = A.masterDedupeKey(m); return k.slice(k.lastIndexOf('|') + 1); }";
    const doctored = AUD.replace(/function makerOf\(A, m\) \{[^\n]*\}/, oldMaker)
      .replace("path.join(__dirname, '..', '..', 'app')", JSON.stringify(path.join(__dirname, '..', 'app')));
    const tmpF = path.join(require('os').tmpdir(), 'makerdedupe_plant_' + process.pid + '.js');
    fs.writeFileSync(tmpF, doctored);
    let b4 = null; try { const aud2 = require(tmpF); const by = {}; aud2.checkTab(A, fake, TAB).flags.forEach(f => { (by[f.itemNum + '|' + f.rule] = by[f.itemNum + '|' + f.rule] || []).push(f); }); b4 = checkB(by); } finally { fs.unlinkSync(tmpF); }
    T('C4  a maker read off the last "|" (the first cut) calls "Foo | Bar" and "Baz | Bar" one maker — B7 goes red', doctored.indexOf(oldMaker) > 0 && b4 && !b4.B7 && b4.B1);
    const twoKeys = DAT.replace('function _deduplicateMaster(', "function _x(m){ return m.itemNum + '|' + (m.roadName || '') + '|' + m.variation + '|' + (m.poweredDummy || '') + '|' + (m.description || '') + '|' + (m.trackPower || '') + '|' + (m.subType || ''); }\nfunction _deduplicateMaster(");
    T('C5  a second copy of the key pasted into app-data.js turns A8 red', keyCopies(appTexts.map(x => x.f === 'app-data.js' ? { f: x.f, t: twoKeys } : x)) === 2);
  } else plantsSkipped(6);

  console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
