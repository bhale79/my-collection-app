#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// officescale (2026-12-04) — the Office files a several-tab maker's submission on the
// tab whose scale the words name.
//
// [stated] Brad 2026-12-04 12:49 CT "yes" to: "when an Office submission says 'N scale'
// and the maker has an N tab, the Office could pick that tab by itself. That would cover
// Athearn, Broadway Limited, Atlas, Kato, Bachmann, BLMA, Bluford and AHM."
// Before: a maker with several tabs (Atlas O/HO/N/Z …) was always flagged "needs a tab —
// Atlas has several" for a person to pick, even when the words said "N Scale".
//
// The REAL yardmaster.js tab rules (_ymMakerNorm … _ymNoTabFlag) run against the REAL
// config.js (ERAS, ERA_TABS, ERA_SCALE, the maker aliases) in a vm.
//   S  the pick, maker by maker, and every case that must still go to a person
//   K  what must NOT change: Lionel's own rules, a one-tab maker and its scale check
//   P  planted offenders — each turns its own check red
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { plantsOn, plantsSkipped } = require('./lib/plants');
const APP = path.join(__dirname, '..', 'app');
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { console.log((c ? 'PASS' : 'FAIL') + '  ' + n + (c || x === undefined ? '' : '  -> ' + String(x).slice(0, 400))); c ? pass++ : fail++; }
const J = (o) => JSON.stringify(o);
function plant(src, from, to, label) { if (src.indexOf(from) < 0) throw new Error('planted offender "' + label + '" no longer matches — update the test'); return src.replace(from, to); }

const FILES = { cfg: read('con' + 'fig.js'), ym: read('yardmaster.js') };
// a world: the real config, then the real tab rules sliced out of yardmaster.js
function world(files, cfgTail) {
  const ctx = { window: {}, console, navigator: { userAgent: 'test' }, location: { hostname: 'test', search: '', origin: 'https://test' }, setTimeout() {}, setInterval() {}, addEventListener() {} };
  ctx.window.addEventListener = function () {};
  vm.createContext(ctx);
  vm.runInContext(files.cfg + '\n;' + (cfgTail || '') + '\n;this.ERAS = ERAS; this.ERA_TABS = ERA_TABS; this.ERA_SCALE = ERA_SCALE; this.rrMakerNorm = rrMakerNorm; this.RR_OTHER_O_BRANDS = (typeof RR_OTHER_O_BRANDS !== "undefined") ? RR_OTHER_O_BRANDS : [];', ctx);
  if (typeof ctx.rrNumBare !== 'function') ctx.rrNumBare = (n) => String(n || '').replace(/^6-/, '').replace(/[^0-9A-Za-z]/g, '');
  const y = files.ym, s0 = y.indexOf('  function _ymMakerNorm('), e1 = y.indexOf('  // v0.9.1714: config\'s pre-sort reasons');
  if (s0 < 0 || e1 < 0) throw new Error('yardmaster.js moved — the slice anchors are gone');
  vm.runInContext(y.slice(s0, e1) + '\n;this.__T = _ymTabFor; this.__F = _ymNoTabFlag;', ctx);
  return { T: ctx.__T, F: ctx.__F, ERA_TABS: ctx.ERA_TABS };
}
const tabName = (W, id) => (W.ERA_TABS[id] || {}).items;

function checksS(W) {
  const T = W.T, t = (id) => tabName(W, id);
  return [
    ['S1 Atlas (O, HO, N, Z): "N Scale" → Atlas N, "HO scale" → Atlas HO, "O gauge" → Atlas O, "Z scale" → Atlas Z',
      T('Atlas', '50001234', "N Scale 40' Boxcar") === t('atlas_n') && T('Atlas', '20001234', 'HO scale GP38') === t('atlas_ho') && T('Atlas', '30001234', 'O gauge 3-rail tank car') === t('atlas') && T('Atlas', '1', 'Z scale hopper') === t('atlas_z'),
      J([T('Atlas', '50001234', "N Scale 40' Boxcar"), T('Atlas', '20001234', 'HO scale GP38'), T('Atlas', '30001234', 'O gauge 3-rail tank car'), T('Atlas', '1', 'Z scale hopper')])],
    ['S2 Kato: "N-Scale" (a hyphen) → Kato N; "(HO Scale)" → Kato HO; "H0 scale" spelled with a zero → Kato HO',
      T('Kato', '176-6024', 'N-Scale SD40-2') === t('kato_n') && T('Kato', '37-01', 'GP35 (HO Scale)') === t('kato_ho') && T('Kato', '37-02', 'H0 scale EMD') === t('kato_ho'),
      J([T('Kato', '176-6024', 'N-Scale SD40-2'), T('Kato', '37-01', 'GP35 (HO Scale)'), T('Kato', '37-02', 'H0 scale EMD')])],
    ['S3 Bachmann: "On30 scale" → Bachmann On30, "HOn30 scale" → Bachmann HOn30, "N scale" → Bachmann N (never the All Scales tab)',
      T('Bachmann', '1', 'On30 scale caboose') === t('bachmann_on30') && T('Bachmann', '2', 'HOn30 scale tram') === t('bachmann_hon30') && T('Bachmann', '3', 'N scale 2-6-2') === t('bachmann_n'),
      J([T('Bachmann', '1', 'On30 scale caboose'), T('Bachmann', '2', 'HOn30 scale tram'), T('Bachmann', '3', 'N scale 2-6-2')])],
    ['S4 BLMA "Z scale" → BLMA Z; Bluford Shops "HO scale" → Bluford Shops HO; AHM "N gauge" → AHM N; Menards "O gauge" → Menards O',
      T('BLMA', '1', 'Z scale gondola') === t('blma_z') && T('Bluford Shops', '1', 'HO scale boxcar') === t('bluford_ho') && T('AHM', '1', 'N gauge caboose') === t('ahm_n') && T('Menards', '1', 'O gauge building') === t('menards'),
      J([T('BLMA', '1', 'Z scale gondola'), T('Bluford Shops', '1', 'HO scale boxcar'), T('AHM', '1', 'N gauge caboose'), T('Menards', '1', 'O gauge building')])],
    ['S5 Märklin "H0 scale" → Märklin H0 (the maker alias "Märklin" with the umlaut too)',
      T('Marklin', '1', 'H0 scale coach') === t('marklin_h0') && T('Märklin', '1', 'H0 scale coach') === t('marklin_h0'), J([T('Marklin', '1', 'H0 scale coach'), T('Märklin', '1', 'H0 scale coach')])],
    ['S6 words that name NO scale still go to a person, flagged "has several"',
      T('Atlas', '1', "40' Boxcar") === '' && /Atlas has several/.test(W.F('Atlas')), J([T('Atlas', '1', "40' Boxcar"), W.F('Atlas')])],
    ['S7 a scale the maker has no tab for still goes to a person (Bluford "O scale"; Kato "Z scale"; MTH "Standard gauge" — no reader for it)',
      T('Bluford Shops', '1', 'O scale boxcar') === '' && T('Kato', '1', 'Z scale') === '' && T('MTH', '1', 'Standard gauge No. 9E') === '',
      J([T('Bluford Shops', '1', 'O scale boxcar'), T('Kato', '1', 'Z scale'), T('MTH', '1', 'Standard gauge No. 9E')])],
    ['S8 a letter that does not stand alone is not a scale ("Kid\'s scale" is not S; "Pianos gauge" is not S)',
      T('MTH', '1', "Kid's scale toy") === '' && T('MTH', '1', 'Pianos gauge') === '', J([T('MTH', '1', "Kid's scale toy"), T('MTH', '1', 'Pianos gauge')])],
  ];
}
function checksK(W) {
  const T = W.T, t = (id) => tabName(W, id);
  return [
    ['K1 Lionel keeps its own rules: a 4-digit number saying "HO scale" still waits for a person; 6-12345 → MPC-Modern; 12345 "HO" → Lionel Modern HO',
      T('Lionel', '0800', 'HO scale boxcar') === '' && T('Lionel', '6-12345', 'boxcar') === t('mpc') && T('Lionel', '12345', 'HO boxcar') === t('mod_ho'),
      J([T('Lionel', '0800', 'HO scale boxcar'), T('Lionel', '6-12345', 'boxcar'), T('Lionel', '12345', 'HO boxcar')])],
    ['K2 a one-tab maker is unchanged: Walthers plain or "HO-scale" → Walthers HO; Walthers "N scale" / "N-Scale" → a person (its one tab is HO)',
      T('Walthers', '1', 'Station kit') === t('walthers_ho') && T('Walthers', '1', 'HO-scale station') === t('walthers_ho') && T('Walthers', '1', 'N scale station') === '' && T('Walthers', '1', 'N-Scale station') === '',
      J([T('Walthers', '1', 'Station kit'), T('Walthers', '1', 'HO-scale station'), T('Walthers', '1', 'N scale station'), T('Walthers', '1', 'N-Scale station')])],
    ['K3 a small O brand still goes to Other O Brands (Industrial Rail); an unknown maker still gets no tab, scale words or not',
      T('Industrial Rail', '1', 'O gauge boxcar') === t('other_o') && T('Nobody Trains', '1', 'N scale boxcar') === '', J([T('Industrial Rail', '1', 'O gauge boxcar'), T('Nobody Trains', '1', 'N scale boxcar')])],
  ];
}
console.log('\n== S · the pick ==');
const W0 = world(FILES);
checksS(W0).forEach(c => ok(c[0], c[1], c[2]));
console.log('\n== K · what must not change ==');
checksK(W0).forEach(c => ok(c[0], c[1], c[2]));
// two tabs of one maker sharing a scale: nobody guesses (made in config for this check only)
const Wshare = world(FILES, "ERA_SCALE.mth_tinplate = 'O';");
const shareOk = Wshare.T('MTH', '1', 'O gauge boxcar') === '' && Wshare.T('MTH', '1', 'HO scale boxcar') === tabName(Wshare, 'mth_ho');
ok('S9 two of a maker\'s tabs with the SAME scale (MTH O + Tinplate both "O", made up for this check): "O gauge" goes to a person, "HO scale" still → MTH HO', shareOk,
  J([Wshare.T('MTH', '1', 'O gauge boxcar'), Wshare.T('MTH', '1', 'HO scale boxcar')]));

console.log('\n== P · planted ==');
if (plantsOn()) {
  const Y = (from, to, label) => Object.assign({}, FILES, { ym: plant(FILES.ym, from, to, label) });
  const red = (files, re, tail) => { const W = world(files, tail); return checksS(W).concat(checksK(W)).some(c => re.test(c[0]) && !c[1]); };
  ok('P1 PLANTED (the pick taken out of _ymTabFor — the old behaviour): S1 goes red',
    red(Y("    if (!one && m !== 'lionel') { var bys = _ymTabForScale(mfr, desc); if (bys) return bys; }   // officescale\n", '', 'the pick'), /^S1/));
  ok('P2 PLANTED (Lionel let through the pick): K1 goes red',
    red(Y("if (!one && m !== 'lionel') {", 'if (!one) {', 'lionel'), /^K1/));
  ok('P3 PLANTED (no hyphen: "N-Scale" not read): S2 goes red',
    red(Y("(hon3|hon30|on30|on3|sn3|ho|h0|n|o|s|g|z|tt|oo)[\\s-]*(?:scale|gauge)", "(hon3|hon30|on30|on3|sn3|ho|h0|n|o|s|g|z|tt|oo)\\s*(?:scale|gauge)", 'hyphen'), /^S2/));
  const share = world(Y("      return hits.length === 1 ? hits[0] : '';", "      return hits[0] || '';", 'one only'), "ERA_SCALE.mth_tinplate = 'O';");
  ok('P4 PLANTED (the FIRST of two same-scale tabs taken): S9 goes red', share.T('MTH', '1', 'O gauge boxcar') !== '', share.T('MTH', '1', 'O gauge boxcar'));
  ok('P5 PLANTED (the one-tab scale check dropped — a Walthers N station filed on Walthers HO): K2 goes red',
    red(Y("    if (one && !_ymScaleClash(one, desc)) return one;", "    if (one) return one;", 'clash'), /^K2/));
  ok('P6 PLANTED (the "stands alone" rule dropped — "Kid\'s scale" read as S): S8 goes red',
    red(Y("/(?:^|[\\s(\\/,;-])(hon3|", "/(hon3|", 'alone'), /^S8/));
} else plantsSkipped(6);

console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
