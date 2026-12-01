#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════
// MAKER LABELS READ ON EVERY THEME — makercolors, 2026-11-30   (real Chromium, the REAL app)
//
// PLAN_2026-11-30_MAKER_LABEL_COLORS.md ([stated] Brad 2026-11-30 20:38 CT "i thought we
// would look at the colors", 20:45 CT "yes and then emergency ship all of them at the
// same time"). Customer Paul Harris: the Walthers label was "dark blue text on a dark
// background". MEASURED before the fix: on the Dark theme every maker with no color of
// its own read 2.45:1 (a var(--text-dim) fill that the cream page paints dark brown,
// with letters chosen against the root's light tan); Lionel, Atlas, Menards and
// A.C. Gilbert read 4.27–4.4. The standard is 4.5.
//
// M  every maker label in the REAL My Collection table — every MANUFACTURERS maker,
//    Walthers, Walthers Mainline, a maker typed by hand — reads ≥ 4.5 on Dark, Light,
//    High contrast and two custom skins (a dark and a light accent — the cream list
//    keeps its own palette, so the accent is what a skin changes there)
// K  the skin changed while the list is already drawn: Lionel's accent label still reads
// N  a maker with no color is OUTLINED (no fill, the page's text color, a border)
// W  Walthers has a color of its own and the whole family shares it
// H  a colored maker keeps its hue (only the lightness moves, and only when needed)
// S  source: the maker label gets its colors from rrMakerPill — one place
// X  planted offenders — each turns its named checks red
// ═══════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path');
const { plantsOn, plantsSkipped } = require('./lib/plants');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  maker_pill_contrast_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + String(JSON.stringify(detail === undefined ? null : detail)).slice(0, 900))); cond ? pass++ : fail++; }
function plant(file, from, to) {
  const s = src(file);
  if (s.split(from).length !== 2) throw new Error('planted ' + file + ': the anchor moved (' + from.slice(0, 70) + '); update this test');
  return { file, body: s.replace(from, to) };
}
const PLANTS = {
  // the old fill for a maker with no color, letters chosen at the root (the 2.45:1)
  oldFill: () => plant('onboarding-config.js', "    return { bg: 'transparent', ink: 'var(--text)', border: '1px solid var(--text-dim)', outlined: true };",
    "    return { bg: 'var(--text-dim)', ink: rrInkOn('var(--text-dim)'), border: '0', outlined: true };"),
  // no lightness nudge: a color under 4.5 is drawn as it is (Lionel 4.27)
  noNudge: () => plant('config.js', "  if (Math.max(cd, cl) >= RR_PILL_MIN_CONTRAST) return { bg: fill, ink: useDark ? 'var(--ink-dark)' : 'var(--ink-light)' };",
    "  return { bg: fill, ink: useDark ? 'var(--ink-dark)' : 'var(--ink-light)' };"),
  // Walthers family not matched
  noFamily: () => plant('onboarding-config.js', "  return fam ? P[fam].color : '';", "  return '';"),
};
const THEMES = [['dark', null], ['light', null], ['high-contrast', null],
  ['custom skin, dark accent', { '--bg': '#101010', '--surface': '#1a1a1a', '--surface2': '#262626', '--text': '#f2f2f2', '--text-dim': '#3a3a5a', '--accent': '#1a2a6c' }],
  ['custom skin, light accent', { '--bg': '#fafafa', '--surface': '#ffffff', '--surface2': '#eeeeee', '--text': '#111111', '--text-dim': '#d8d8d8', '--accent': '#ffe066' }]];

async function measure(browser, planted, theme, custom) {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  await ctx.addInitScript(([th, custom]) => { try { localStorage.setItem('lv_welcome_seen', '1'); localStorage.setItem('lv_onboarded', '1');
    localStorage.setItem('lv_theme', custom ? 'custom' : th); if (custom) localStorage.setItem('lv_skin_custom', JSON.stringify(custom)); } catch (e) {} }, [theme, custom]);
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    if (planted && u.split('?')[0].endsWith('/app/' + planted.file)) return r.fulfill({ body: planted.body, contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded', timeout: 120000 }   /* a busy gate machine can take longer than 30 s */);
  await pg.waitForTimeout(900);
  const out = await pg.evaluate(async ([th]) => {
    const S = ms => new Promise(r => setTimeout(r, ms));
    try { applyTheme(); } catch (e) {}
    if (th === 'high-contrast') document.documentElement.dataset.theme = 'high-contrast';
    // hotabs2: Walthers became a real maker choice — each maker name is checked ONCE (case-insensitive), so the family is still 3 rows
    const M = Object.keys((window.WHAT_I_COLLECT || {}).MANUFACTURERS || {}).concat(['walthers', 'walthers mainline', 'WalthersProto', 'a maker typed by hand']).filter((k, i, a) => a.findIndex(x => x.toLowerCase() === k.toLowerCase()) === i);
    state.masterData = []; try { _rebuildMasterIndex(); } catch (e) {}
    state.personalData = {};
    M.forEach((m, i) => { state.personalData['I' + i] = { inventoryId: String(i + 1), row: i + 3, itemNum: String(50000 + i), variation: '', owned: true, condition: '8', era: 'Manual', manufacturer: m, itemType: 'Boxcar', description: 'x' }; });
    try { _prefSet('lv_page_size', '200'); state.pageSize = 200; } catch (e) {}
    document.getElementById('auth-screen').style.display = 'none'; document.getElementById('app').classList.add('active');
    showPage('browse'); state.filters.owned = true; try { filterOwned(); } catch (e) {}
    await S(600); try { _renderCollectionHeader(); } catch (e) {} renderBrowse(); await S(800);
    const lum = c => { const m = c.match(/rgba?\(\s*(\d+)[, ]+(\d+)[, ]+(\d+)(?:[, /]+([\d.]+))?/); if (!m) return null; const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return { L: 0.2126 * f(+m[1]) + 0.7152 * f(+m[2]) + 0.0722 * f(+m[3]), a: m[4] == null ? 1 : +m[4] }; };
    const cr = (a, b) => { const x = lum(a), y = lum(b); if (!x || !y) return null; return +(((Math.max(x.L, y.L) + 0.05) / (Math.min(x.L, y.L) + 0.05)).toFixed(2)); };
    const bgOf = el => { while (el) { const c = getComputedStyle(el).backgroundColor; const l = lum(c); if (l && l.a > 0.5) return c; el = el.parentElement; } return 'rgb(255, 255, 255)'; };
    const rows = [];
    document.querySelectorAll('#browse-tbody td[data-col="mfr"] .mfr-badge').forEach(b => {
      const cs = getComputedStyle(b), own = lum(cs.backgroundColor);
      const filled = !!(own && own.a > 0.5);
      const fill = filled ? cs.backgroundColor : bgOf(b.parentElement);
      rows.push({ maker: b.textContent, filled, fill, ink: cs.color, ratio: cr(cs.color, fill), border: parseFloat(cs.borderTopWidth) > 0 && (lum(cs.borderTopColor) || {}).a > 0.5 });
    });
    const hue = c => { const m = c.match(/(\d+)\D+(\d+)\D+(\d+)/); const [r, g, b] = [+m[1], +m[2], +m[3]].map(v => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0;
      let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; return h < 0 ? h + 360 : h; };
    const atlas = rows.find(r => /^Atlas$/i.test(r.maker));
    return { rows, atlasHue: atlas ? Math.round(hue(atlas.fill)) : null, theme: document.documentElement.dataset.theme };
  }, [theme]);
  out.errs = errs;
  await ctx.close();
  return out;
}

async function skinSwitch(browser, planted) {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('lv_welcome_seen', '1'); localStorage.setItem('lv_onboarded', '1');
    localStorage.setItem('lv_theme', 'custom'); localStorage.setItem('lv_skin_custom', JSON.stringify({ '--accent': '#ffe066' })); } catch (e) {} });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    if (planted && u.split('?')[0].endsWith('/app/' + planted.file)) return r.fulfill({ body: planted.body, contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded', timeout: 120000 }   /* a busy gate machine can take longer than 30 s */);
  await pg.waitForTimeout(900);
  const out = await pg.evaluate(async () => {
    const S = ms => new Promise(r => setTimeout(r, ms));
    try { applyTheme(); } catch (e) {}
    state.masterData = []; try { _rebuildMasterIndex(); } catch (e) {}
    state.personalData = { a: { inventoryId: '1', row: 3, itemNum: '2338', owned: true, era: 'pw', manufacturer: 'lionel', itemType: 'Diesel' } };
    document.getElementById('auth-screen').style.display = 'none'; document.getElementById('app').classList.add('active');
    showPage('browse'); state.filters.owned = true; try { filterOwned(); } catch (e) {}
    await S(500); renderBrowse(); await S(500);
    const lum = c => { const m = c.match(/(\d+)\D+(\d+)\D+(\d+)/); const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(+m[1]) + 0.7152 * f(+m[2]) + 0.0722 * f(+m[3]); };
    const ratio = () => { const b = document.querySelector('#browse-tbody td[data-col="mfr"] .mfr-badge'); if (!b) return null; const cs = getComputedStyle(b);
      const x = lum(cs.color), y = lum(cs.backgroundColor); return +(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2)); };
    const before = ratio();
    localStorage.setItem('lv_skin_custom', JSON.stringify({ '--accent': '#1a2a6c' }));
    try { _prefSet('lv_skin_custom', JSON.stringify({ '--accent': '#1a2a6c' })); } catch (e) {}
    try { applyTheme(); } catch (e) {}
    await S(300);
    showPage('dashboard'); await S(300); showPage('browse'); await S(300); try { renderBrowse(); } catch (e) {} await S(400);
    return { before, after: ratio(), accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() };
  });
  out.errs = errs;
  await ctx.close();
  return out;
}

async function runAll(browser, planted) {
  const res = {};
  const ok = (n, c, d) => { res[n] = { c: !!c, d }; };
  const K = await skinSwitch(browser, planted);
  ok('K the skin changed (light accent → dark accent) with the list already drawn: the Lionel label still reads ≥ 4.5 — before and after',
    K.before >= 4.5 && K.after >= 4.5 && /1a2a6c/i.test(K.accent), K);
  for (const [th, custom] of THEMES) {
    const m = await measure(browser, planted, th, custom);
    const bad = m.rows.filter(r => !(r.ratio >= 4.5)).map(r => r.maker + ' ' + r.ratio);
    ok('M ' + th + ': every maker label reads ≥ 4.5 (' + m.rows.length + ' labels)', m.rows.length >= 40 && bad.length === 0, bad.slice(0, 8));
    const typed = m.rows.find(r => /typed by hand/i.test(r.maker)), marx = m.rows.find(r => /^Marx$/i.test(r.maker));
    ok('N ' + th + ': a maker with no color is outlined (no fill, a border)', typed && !typed.filled && typed.border && marx && !marx.filled && marx.border, { typed, marx });
    const w = m.rows.filter(r => /^walthers/i.test(r.maker.replace(/\s/g, '')));
    ok('W ' + th + ': Walthers has its own color and the family shares it', w.length === 3 && w.every(r => r.filled && r.fill === w[0].fill), w);
    ok('H ' + th + ': Atlas keeps its blue (hue within 10° of #2980b9\'s 204°)', m.atlasHue != null && Math.abs(m.atlasHue - 204) <= 10, m.atlasHue);
    ok('E ' + th + ': no page errors', m.errs.length === 0, m.errs);
  }
  return res;
}

function sourceChecks(files) {
  const f = n => (files && files[n]) || src(n);
  const out = {};
  const b = f('browse.js');
  const fn = b.slice(b.indexOf('function _mfrBadge('), b.indexOf('(function _mfrBadgeWidthGuard()'));
  out.S1 = { c: /rrMakerPill\(mfr\)/.test(fn) && /background:' \+ pill\.bg/.test(fn) && /color:' \+ pill\.ink/.test(fn) && !/rrInkOn\(/.test(fn) && !/var\(--text-dim\)'\s*;/.test(fn), d: '_mfrBadge' };
  const all = fs.readdirSync(APP).filter(n => /\.js$/.test(n));
  const defs = all.reduce((n, name) => n + (f(name).match(/function rrMakerPill\s*\(/g) || []).length, 0);
  const readers = all.filter(name => name !== 'onboarding-config.js' && /MANUFACTURERS\s*\[[^\]]+\]\s*\.\s*color|\bmc\.color\b/.test(f(name)));
  out.S2 = { c: defs === 1 && readers.length === 0, d: { defs, readers } };
  return out;
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  try {
    const real = await runAll(browser, null);
    Object.keys(real).forEach(k => T(k, real[k].c, real[k].d));
    const S = sourceChecks();
    T('S1 the maker label takes its colors from rrMakerPill — no fill or letters of its own', S.S1.c, S.S1.d);
    T('S2 one rrMakerPill; nothing else reads a maker\'s color', S.S2.c, S.S2.d);
    if (plantsOn()) {
      const expect = { oldFill: ['M dark', 'N dark'], noNudge: ['M dark'], noFamily: ['W dark'] };
      for (const name of Object.keys(PLANTS)) {
        const res = await runAll(browser, PLANTS[name]());
        const turned = expect[name].filter(pre => Object.keys(res).some(k => k.startsWith(pre + ':') && !res[k].c));
        T('X planted ' + name + ' turns ' + expect[name].join(' + ') + ' red', turned.length === expect[name].length, { turned, red: Object.keys(res).filter(k => !res[k].c) });
      }
      const s1 = sourceChecks({ 'browse.js': src('browse.js').replace("';color:' + pill.ink + ';", "';color:' + rrInkOn(pill.bg) + ';") });
      T('X-S1 PLANTED: the label choosing its own letters again → S1 red', !s1.S1.c);
      const s2 = sourceChecks({ 'tools.js': src('tools.js') + '\nvar c = WHAT_I_COLLECT.MANUFACTURERS[m].color;\n' });
      T('X-S2 PLANTED: a second reader of a maker\'s color → S2 red', !s2.S2.c);
    } else plantsSkipped(5);
  } finally { await browser.close(); }
  console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
