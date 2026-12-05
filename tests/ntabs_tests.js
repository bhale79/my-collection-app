#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// ntabs (2026-12-04) — the three Trainz N tabs become part of the app:
// "Athearn N", "Broadway Limited N" and "Other N Brands".
//
// [stated] Brad 2026-12-03 16:58 CT "thats fine" / "fine" to "Give Athearn N and
// Broadway Limited N their own tabs, and put everyone else on a new Other N Brands
// tab?"; 17:04 CT "yes" to making the three empty tabs (record bb85d5ce,
// MASTER_EDIT_2026-12-03_TRAINZ_N_TABS.md); 2026-12-04 10:04 CT "yes" to this build.
// PLAN_2026-12-02_TRAINZ_REST.md, Chat 4 (N scale). Until this change the Office
// Commit cannot write to the tabs (it writes only to tabs the app lists) and no
// screen reads them. The machinery (rrErasOfRowMaker, a row's own Manufacturer
// cell, the Office's scale check, the by-maker Commit key) was built by hotabs /
// officemaker; this suite proves the three new tabs are on every list and that the
// machinery answers for N.
//
//   A  config, evaluated for real: every list a catalog must be on carries all
//      three, with the master tabs' exact names; Other N Brands names no maker of
//      its own (each row's Manufacturer cell, the Other HO Brands pattern)
//   B  Photo ID gives Roundhouse no one-tab home any more (Trainz lists Roundhouse
//      N pieces, which go on Other N Brands); the Office still flags a one-tab
//      maker's N submission for a person (Walthers has only an HO tab)
//   C  real Chromium, the REAL app: an Other N Brands row is tagged with its own
//      maker · N; Athearn's HO and N rows with the same number are never crossed;
//      Walthers' N rows on Other N Brands are found behind its HO tab
//   P  planted offenders — each turns its own check red
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { plantsOn, plantsSkipped } = require('./lib/plants');
const APP = path.join(__dirname, '..', 'app');
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { console.log((c ? 'PASS' : 'FAIL') + '  ' + n + (c || x === undefined ? '' : '  -> ' + String(x).slice(0, 400))); c ? pass++ : fail++; }
const J = (o) => { try { return JSON.stringify(o); } catch (e) { return String(o); } };
function plant(src, from, to, label) { if (src.indexOf(from) < 0) throw new Error('planted offender "' + label + '" no longer matches — update the test'); return src.replace(from, to); }

// The master tabs exactly as made 2026-12-04 (record harvests/master-fixes-2026-12-03-trainzn-tabs.json).
const NEW = [
  { id: 'athearn_n', tab: 'Athearn N',          mfr: 'Athearn' },
  { id: 'bli_n',     tab: 'Broadway Limited N', mfr: 'Broadway Limited' },
  { id: 'other_n',   tab: 'Other N Brands',     mfr: '' },
];

function world(files) {
  const ctx = { window: {}, console, localStorage: undefined, navigator: { userAgent: 'test' }, location: { hostname: 'test', search: '', origin: 'https://test' }, document: undefined,
    setTimeout() {}, setInterval() {}, addEventListener() {} };
  ctx.window.addEventListener = function () {};
  vm.createContext(ctx);
  vm.runInContext(files['config.js'] + '\n;window.__cfg = { ERAS, REAL_ERA_IDS, ERA_SCALE, ERA_TABS, RR_MAKER_ALIASES, RETIRED_ERA_IDS, LOOKUP_ONLY_ERAS, MANUAL_MANUFACTURERS: window.MANUAL_MANUFACTURERS };', ctx);
  vm.runInContext(files['onboarding-config.js'] + '\n;window.__wic = WHAT_I_COLLECT;', ctx);
  vm.runInContext(files['era-badges-config.js'] + '\n;window.__badges = ERA_BADGES;', ctx);
  const bc = files['barcode.js'], s = bc.indexOf('function eraSupportsBarcode'), e = bc.indexOf('window.eraSupportsBarcode');
  vm.runInContext(bc.slice(s, e) + '\n;window.__bc = eraSupportsBarcode;', ctx);
  const wp = files['wizard-photos.js'], ws = wp.indexOf('function _eraForMfr('), we = wp.indexOf('\n}\n', ws) + 3;
  vm.runInContext(wp.slice(ws, we) + '\n;window.__eraForMfr = _eraForMfr;', ctx);
  return { CFG: ctx.window.__cfg, WIC: ctx.window.__wic, BADGES: ctx.window.__badges, BC: ctx.window.__bc, EFM: ctx.window.__eraForMfr, files };
}
const FILES = {}; ['config.js', 'onboarding-config.js', 'era-badges-config.js', 'browse.js', 'research.js', 'app.js', 'wizard-photos.js', 'barcode.js', 'yardmaster.js'].forEach(f => FILES[f] = read(f));

// ═════ A · config, for real ═════════════════════════════════════════════════
function checksA(W) {
  const r = [];
  const { CFG, WIC, BADGES, BC, files } = W;
  const badges = BADGES.shortLabel || {};
  const bl = (files['app.js'].match(/var _BRAND_LABELS = \{[^\n]*\}/) || [''])[0];
  const rs = files['research.js'], ri = rs.indexOf('var ERA_GROUP'), rg = rs.slice(ri, ri + 3600);
  const rsPw = (rg.match(/pw:\s*\[([^\]]*)\]/) || ['', ''])[1], rsModern = (rg.match(/modern:\s*\[([^\]]*)\]/) || ['', ''])[1];
  NEW.forEach(e => {
    const d = CFG.ERAS[e.id] || {};
    r.push(['A ' + e.id + ': ERAS, label = prefix = the tab name "' + e.tab + '", maker "' + e.mfr + '", years All', d.label === e.tab && d.prefix === e.tab && d.manufacturer === e.mfr && d.years === 'All', J(d)]);
    r.push(['A ' + e.id + ': REAL_ERA_IDS (or the index never fetches the tab and the Office Commit refuses it)', CFG.REAL_ERA_IDS.indexOf(e.id) >= 0]);
    r.push(['A ' + e.id + ': not retired, not lookup-only (a catalog the member browses)', CFG.RETIRED_ERA_IDS.indexOf(e.id) < 0 && CFG.LOOKUP_ONLY_ERAS.indexOf(e.id) < 0, J(CFG.RETIRED_ERA_IDS)]);
    r.push(['A ' + e.id + ': ERA_SCALE N', CFG.ERA_SCALE[e.id] === 'N', CFG.ERA_SCALE[e.id]]);
    r.push(['A ' + e.id + ': ERA_TABS items = the tab name', (CFG.ERA_TABS[e.id] || {}).items === e.tab, J(CFG.ERA_TABS[e.id])]);
    r.push(['A ' + e.id + ': a badge of its own (no other era uses it)', !!badges[e.id] && Object.keys(badges).filter(k => badges[k] === badges[e.id]).length === 1, J(badges[e.id])]);
    r.push(['A ' + e.id + ': What I Collect — in the era order, under scale "n", with a colour', WIC.eraOrder.indexOf(e.id) >= 0 && JSON.stringify(WIC).indexOf('"' + e.id + '":"n"') >= 0 && !!WIC.eraColors[e.id], J([WIC.eraOrder.indexOf(e.id), WIC.eraColors[e.id]])]);
    r.push(['A ' + e.id + ': Master Catalog browse group (modern — the rows carry no years)', new RegExp('\\b' + e.id + ":\\s*'modern'").test(files['browse.js'])]);
    r.push(['A ' + e.id + ': the research page — Modern only', rsModern.indexOf("'" + e.id + "'") >= 0 && rsPw.indexOf("'" + e.id + "'") < 0]);
    r.push(['A ' + e.id + ': barcode lookup OFF (the Trainz rows carry no barcodes)', BC(e.id) === false, String(BC(e.id))]);
    if (e.mfr) {
      r.push(['A ' + e.id + ': the maker choice key = its maker lowercased (an allow-list — a mismatch HIDES the tab)', !!(WIC.MANUFACTURERS || {})[e.mfr.toLowerCase()] && WIC.MANUFACTURERS[e.mfr.toLowerCase()].label === e.mfr]);
      r.push(['A ' + e.id + ': the brand label "' + e.mfr + '" (_BRAND_LABELS)', bl.indexOf("'" + e.mfr.toLowerCase() + "':'" + e.mfr + "'") >= 0 || new RegExp("[{ ,]" + e.mfr.toLowerCase() + ":'" + e.mfr + "'").test(bl), bl.slice(-260)]);
      r.push(['A ' + e.id + ': the hand-entry maker list spells it "' + e.mfr + '"', (CFG.MANUAL_MANUFACTURERS.all || []).indexOf(e.mfr) >= 0]);
      r.push(['A ' + e.id + ': the maker now has an HO tab AND this N tab (two tabs — the scale decides, the Bluford pattern)',
        Object.keys(CFG.ERAS).filter(k => CFG.REAL_ERA_IDS.indexOf(k) >= 0 && CFG.ERAS[k].manufacturer === e.mfr).map(k => CFG.ERA_SCALE[k]).sort().join(',') === 'HO,N']);
    } else {
      r.push(['A ' + e.id + ': no maker of its own and no maker-choice key (each row names its maker in its Manufacturer cell — the Other HO Brands pattern)', !(WIC.MANUFACTURERS || {})['']]);
    }
  });
  r.push(['A the three tabs are three different sheets, none shared with another era', new Set(NEW.map(e => (CFG.ERA_TABS[e.id] || {}).items)).size === 3
    && Object.keys(CFG.ERA_TABS).filter(k => NEW.some(e => (CFG.ERA_TABS[k] || {}).items === e.tab)).length === 3]);
  return r;
}
console.log('\n== A · config, for real ==');
checksA(world(FILES)).forEach(c => ok(c[0], c[1], c[2]));

// ═════ B · Photo ID home, the Office's one-tab rule ═════════════════════════
function ymWorld(files) {
  const W = world(files);
  const ctx = { ERAS: W.CFG.ERAS, ERA_TABS: W.CFG.ERA_TABS, ERA_SCALE: W.CFG.ERA_SCALE, RR_OTHER_O_BRANDS: [], rrNumBare: (n) => String(n || ''),
    rrMakerNorm: (m) => { const k = String(m || '').trim().toLowerCase().replace(/\s+/g, ' '); return W.CFG.RR_MAKER_ALIASES[k] || k; } };
  vm.createContext(ctx);
  const y = files['yardmaster.js'], s0 = y.indexOf('  function _ymMakerNorm('), e0 = y.indexOf('  // v0.9.1714: the no-tab flag says WHY'), e1 = y.indexOf('  // v0.9.1714: config\'s pre-sort reasons');
  if (s0 < 0 || e0 < 0 || e1 < 0) throw new Error('yardmaster.js moved');
  vm.runInContext(y.slice(s0, e1) + '\n;this.__tabFor = _ymTabFor; this.__noTab = _ymNoTabFlag;', ctx);
  return { T: ctx.__tabFor, F: ctx.__noTab };
}
function checksB(files) {
  const W = world(files), Y = ymWorld(files);
  return [
    ['B1 Photo ID: Roundhouse has no one-tab home now (HO tab + Roundhouse N rows on Other N Brands — a one-tab hint would file an N piece as HO); Athearn and Broadway Limited have none either',
      W.EFM('roundhouse') === '' && W.EFM('athearn') === '' && W.EFM('broadway limited') === '', J([W.EFM('roundhouse'), W.EFM('athearn'), W.EFM('broadway limited')])],
    ['B2 the Office: a Walthers submission saying "N Scale" is NOT filed on Walthers HO (flagged for a person); a plain Walthers one still is',
      Y.T('Walthers', '1', 'N Scale 40\' Boxcar') === '' && Y.T('Walthers', '1', 'Station kit') === 'Walthers HO', J([Y.T('Walthers', '1', 'N Scale 40\' Boxcar'), Y.T('Walthers', '1', 'Station kit')])],
    ['B3 the Office: Athearn now has two tabs, so an Athearn submission is flagged "has several" for a person to pick (as Bluford, BLMA and AHM already are)',
      Y.T('Athearn', '1', 'Boxcar') === '' && /Athearn has several/.test(Y.F('Athearn')), J([Y.T('Athearn', '1', 'Boxcar'), Y.F('Athearn')])],
  ];
}
console.log('\n== B · Photo ID home, the Office ==');
checksB(FILES).forEach(c => ok(c[0], c[1], c[2]));

// ═════ P (config) · planted offenders ══════════════════════════════════════
console.log('\n== P · planted (config) ==');
const F = (file, from, to, label) => Object.assign({}, FILES, { [file]: plant(FILES[file], from, to, label) });
const redA = (files, re) => checksA(world(files)).some(c => re.test(c[0]) && !c[1]);
const redB = (files, re) => checksB(files).some(c => re.test(c[0]) && !c[1]);
if (plantsOn()) {
  ok('P1 PLANTED (Other N Brands left off REAL_ERA_IDS): A goes red', redA(F('config.js', "'athearn_n', 'bli_n', 'other_n', 'aristocraft',", "'athearn_n', 'bli_n', 'aristocraft',", 'REAL_ERA_IDS'), /other_n: REAL_ERA_IDS/));
  ok('P2 PLANTED (a tab name that is not the sheet\'s — "Broadway Limited Imports N"): A goes red', redA(F('config.js', "  bli_n:            { items: 'Broadway Limited N' },", "  bli_n:            { items: 'Broadway Limited Imports N' },", 'ERA_TABS'), /bli_n: ERA_TABS/));
  ok('P3 PLANTED (Athearn N scaled HO): A goes red', redA(F('config.js', "  athearn_n: 'N', bli_n: 'N',", "  athearn_n: 'HO', bli_n: 'N',", 'ERA_SCALE'), /athearn_n: ERA_SCALE/));
  ok('P4 PLANTED (Other N Brands given a maker — Trix — so its other makers\' rows read as Trix): A goes red', redA(F('config.js', "prefix: 'Other N Brands',   manufacturer: '' },", "prefix: 'Other N Brands',   manufacturer: 'Trix' },", 'ERAS'), /other_n: ERAS/));
  ok('P5 PLANTED (Broadway Limited N given Athearn N\'s badge): A goes red', redA(F('era-badges-config.js', "    bli_n:            'BLIN',", "    bli_n:            'ATHN',", 'badge'), /bli_n: a badge/));
  ok('P6 PLANTED (Other N Brands left out of the browse groups — its year-less rows hide behind the period chips): A goes red', redA(F('browse.js', "  other_n:          'modern',\n", "", 'browse'), /other_n: Master Catalog browse/));
  ok('P7 PLANTED (Athearn N missing from What I Collect\'s scale map — the N chip would hide it): A goes red', redA(F('onboarding-config.js', "    athearn_n:        'n',    // ntabs", "    athearn_n:        'ho',   // ntabs", 'scale map'), /athearn_n: What I Collect/));
  ok('P8 PLANTED (Broadway Limited N left out of the research page): A goes red', redA(F('research.js', "    'athearn_n', 'bli_n', 'other_n',   // ntabs", "    'athearn_n', 'other_n',   // ntabs", 'research'), /bli_n: the research page/));
  ok('P9 PLANTED (Roundhouse given its HO home back in Photo ID): B1 goes red', redB(F('wizard-photos.js', " /* roundhouse: no home tab", ", roundhouse: 'roundhouse_ho' /* roundhouse: no home tab", 'photo map'), /^B1/));
  ok('P10 PLANTED (the Office\'s scale check dropped — a Walthers N car filed on Walthers HO): B2 goes red', redB(F('yardmaster.js', "    if (one && !_ymScaleClash(one, desc)) return one;", "    if (one) return one;", 'scale clash'), /^B2/));
  ok('P11 PLANTED (Athearn N filed under maker "Athearn Trains" — one maker, two keys): A goes red', redA(F('config.js', "prefix: 'Athearn N',        manufacturer: 'Athearn' },", "prefix: 'Athearn N',        manufacturer: 'Athearn Trains' },", 'maker spelling'), /athearn_n: ERAS/));
} else plantsSkipped(11);

// ═════ C · real Chromium, the real app ═════════════════════════════════════
let chromium;
try { chromium = require('playwright').chromium; } catch (e) { console.log('FAILED  —  ntabs_tests needs playwright'); process.exit(1); }
const L = (tab, era, num, type, desc, extra) => Object.assign({ _tab: tab, _era: era, itemNum: num, itemType: type, description: desc, subType: '', unit: '', poweredDummy: '', roadName: '',
  variation: '', varDesc: '', yearProd: '', gauge: 'N', rowId: (era + num).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) }, extra || {});
const ROWS = [
  // the same number on Athearn's two tabs — the scale/era must keep them apart
  L('Athearn HO', 'athearn_ho', '12345', 'Boxcar', "An Athearn HO stand-in 40' Boxcar", { gauge: 'HO', rowId: 'ATHHO12345' }),
  L('Athearn N', 'athearn_n', '12345', 'Boxcar', "An Athearn N stand-in 40' Boxcar", { rowId: 'ATHN12345X' }),
  L('Broadway Limited N', 'bli_n', '3456', 'Steam Locomotive', 'A Broadway Limited N stand-in 4-8-2 with sound', { rowId: 'BLIN3456XX' }),
  // Other N Brands: each row names its maker in its own Manufacturer cell
  L('Other N Brands', 'other_n', '8001', 'Boxcar', "A Fox Valley Models stand-in 50' Boxcar", { manufacturer: 'Fox Valley Models', rowId: 'ONBFVM8001' }),
  L('Other N Brands', 'other_n', '9001', 'Building', 'A Walthers N stand-in station kit', { manufacturer: 'Walthers', rowId: 'ONBWAL9001' }),
  // Walthers' own (HO) tab, sharing the number — the number alone must never decide
  L('Walthers HO', 'walthers_ho', '9001', 'Building', 'A Walthers HO stand-in station kit', { gauge: 'HO', rowId: 'WALHO9001X' }),
];
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
async function openApp(browser, served) {
  const ctx = await browser.newContext(PHONE); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await ctx.route('**', r => { const u = r.request().url(); if (!u.startsWith('file://') && !u.startsWith('about:')) return r.abort();
    const name = u.split('?')[0].split('/').pop(); if (served && served[name] != null) return r.fulfill({ body: served[name], contentType: 'application/javascript' }); return r.continue(); });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(700);
  return { ctx, pg, errs };
}
async function road(pg) {
  await pg.evaluate((ROWS) => {
    state.masterData = ROWS.map(r => Object.assign({}, r)); _rebuildMasterIndex(); state.companionData = []; state.setData = [{ setNum: '9999', items: [] }];
    if (typeof buildPartnerMap === 'function') buildPartnerMap();
    state.personalData = {}; state.isData = {}; state.personalSheetId = 'SHEET'; _currentEra = 'all'; state.user = { name: 'Tester', email: 'tester@example.test' };
    window.showToast = () => {}; window.rrMaybeShowAddHelp = () => {}; window._getAllErasMasterForSearch = async () => {}; window._allErasSearchCache = null;
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none'; document.getElementById('app').classList.add('active');
  }, ROWS);
  const step = (num, mfr) => pg.evaluate(async ([num, mfr]) => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    try { localStorage.removeItem('lv_add_mfr'); localStorage.removeItem('lv_add_era'); localStorage.removeItem('lv_add_scale'); if (mfr) localStorage.setItem('lv_add_mfr', mfr); } catch (e) {}
    if (typeof _doCloseWizard === 'function' && wizard && wizard.steps && wizard.steps.length) { try { _doCloseWizard(); } catch (e) {} }
    await openWizard('collection'); wizard.data._era = 'all'; await sleep(150);
    for (let k = 0; k < 4 && (wizard.steps[wizard.step] || {}).type !== 'itemNumGrouping'; k++) { await wizardNext(); await sleep(120); }
    const i = document.getElementById('wiz-input'); i.value = num; i.dispatchEvent(new Event('input', { bubbles: true })); await sleep(800);
    const rows = Array.from(document.querySelectorAll('#wiz-suggestions [data-idx]')).map(r => r.textContent.replace(/\s+/g, ' ').trim());
    return { rows };
  }, [num, mfr || '']);
  const fm = await pg.evaluate(() => {
    const g = (n, era) => { const m = findMaster(n, '', era ? { era } : undefined); return m ? m.rowId : ''; };
    const af = (st) => { window._phState = () => st; const f = rrActiveFilter(); return f ? { era: f.era, eras: f.eras, rowMaker: f.rowMaker || '' } : null; };
    return {
      athHO: g('12345', 'athearn_ho'), athN: g('12345', 'athearn_n'), walHO: g('9001', 'walthers_ho'), walN: g('9001', 'other_n'),
      makerFvm: (typeof rrMakerOf === 'function') ? rrMakerOf({ row: state.masterData[3] }) : '',
      brandFvm: (typeof _brandOfItem === 'function') ? _brandOfItem(state.masterData[3]) : '',
      rowErasWal: rrErasOfRowMaker('Walthers'), rowErasFvm: rrErasOfRowMaker('Fox Valley Models'),
      chipsAthN: rrErasMatchingChips({ manufacturer: 'athearn', scale: 'n', era: 'any' }), chipsAthHO: rrErasMatchingChips({ manufacturer: 'athearn', scale: 'ho', era: 'any' }),
      chipsBliN: rrErasMatchingChips({ manufacturer: 'broadway limited', scale: 'n', era: 'any' }), chipsWalN: rrErasMatchingChips({ manufacturer: 'walthers', scale: 'n', era: 'any' }),
      afWalN: af({ manufacturer: 'walthers', scale: 'n', era: 'any' }),
      split: (function () { window._phState = () => ({ manufacturer: 'walthers', scale: 'n', era: 'any' }); const sp = rrSplitByFilter([state.masterData[3], state.masterData[4]]); return sp.inEra.map(r => r.rowId); })(),
    };
  });
  return { fm, fvm: await step('8001'), ath: await step('12345 athearn') };
}
(async () => {
  const ex = '/opt/pw-browsers/chromium'; const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  try {
    console.log('\n== C · the real app ==');
    const { ctx, pg, errs } = await openApp(browser, null);
    const R = await road(pg).catch(e => ({ err: String(e && e.stack || e) }));
    if (R.err) ok('the road runs', false, R.err);
    else {
      ok('C1 an Other N Brands row is tagged with its OWN maker and N: 8001 → FOX VALLEY MODELS · N', /^8001\s*FOX VALLEY MODELS\s*·\s*NBoxcar/.test(R.fvm.rows[0] || ''), J(R.fvm.rows));
      ok('C2 the saved maker of that row is "Fox Valley Models" (rrMakerOf) and its brand keeps the catalog\'s spelling', R.fm.makerFvm === 'Fox Valley Models' && R.fm.brandFvm === 'Fox Valley Models', J([R.fm.makerFvm, R.fm.brandFvm]));
      ok('C3 findMaster with the era asked: Athearn 12345 → the HO row or the N row, never crossed; Walthers 9001 → its HO tab or its Other N Brands row', R.fm.athHO === 'ATHHO12345' && R.fm.athN === 'ATHN12345X' && R.fm.walHO === 'WALHO9001X' && R.fm.walN === 'ONBWAL9001', J(R.fm));
      ok('C4 typed "12345 athearn" → both Athearn rows, each tagged with its own scale (ATHEARN · HO, ATHEARN · N)', R.ath.rows.length === 2 && R.ath.rows.some(t => /^12345\s*ATHEARN\s*·\s*HOBoxcar/.test(t)) && R.ath.rows.some(t => /^12345\s*ATHEARN\s*·\s*NBoxcar/.test(t)), J(R.ath.rows));
      ok('C5 maker chips: Athearn + N → Athearn N; Athearn + HO → Athearn HO; Broadway Limited + N → Broadway Limited N', J(R.fm.chipsAthN) === J(['athearn_n']) && J(R.fm.chipsAthHO) === J(['athearn_ho']) && J(R.fm.chipsBliN) === J(['bli_n']), J([R.fm.chipsAthN, R.fm.chipsAthHO, R.fm.chipsBliN]));
      ok('C6 Walthers\' N rows on Other N Brands are not lost behind its HO tab: rrErasOfRowMaker("Walthers") = Walthers HO + Other N Brands; a maker with no tab (Fox Valley Models) = Other N Brands',
        J(R.fm.rowErasWal) === J(['walthers_ho', 'other_n']) && J(R.fm.rowErasFvm) === J(['other_n']), J([R.fm.rowErasWal, R.fm.rowErasFvm]));
      ok('C7 Walthers + N: the chips give Other N Brands, the active filter asks each row there to name Walthers', J(R.fm.chipsWalN) === J(['other_n']) && R.fm.afWalN && R.fm.afWalN.era === '' && J(R.fm.afWalN.eras) === J(['other_n']) && /walthers/i.test(R.fm.afWalN.rowMaker), J([R.fm.chipsWalN, R.fm.afWalN]));
      ok('C8 a lookup split under Walthers + N: the Walthers row on Other N Brands is in, the Fox Valley Models row beside it is not', J(R.fm.split) === J(['ONBWAL9001']), J(R.fm.split));
      ok('C9 no page errors', errs.length === 0, errs.join(' | '));
    }
    await ctx.close();
    console.log('\n== P · planted (the app) ==');
    if (plantsOn()) {
      // Other N Brands given no scale: its rows lose the "· N" tag and the N chip no longer finds the Walthers rows (C1, C7 must go red)
      const bad1 = plant(read('config.js'), "  athearn_n: 'N', bli_n: 'N', other_n: 'N',", "  athearn_n: 'N', bli_n: 'N',", 'scale');
      const o1 = await openApp(browser, { 'config.js': bad1 });
      const R1 = await road(o1.pg).catch(e => ({ err: String(e) }));
      ok('P12 PLANTED (Other N Brands left off ERA_SCALE, in the real app): C1/C7 go red', !R1.err && (!/^8001\s*FOX VALLEY MODELS\s*·\s*NBoxcar/.test(R1.fvm.rows[0] || '') || J(R1.fm.chipsWalN) !== J(['other_n'])), R1.err || J([R1.fvm.rows, R1.fm.chipsWalN]));
      await o1.ctx.close();
      // Athearn N filed under no maker: Athearn + N finds nothing (C5 must go red)
      const bad2 = plant(read('config.js'), "prefix: 'Athearn N',        manufacturer: 'Athearn' },", "prefix: 'Athearn N',        manufacturer: '' },", 'athearn maker');
      const o2 = await openApp(browser, { 'config.js': bad2 });
      const R2 = await road(o2.pg).catch(e => ({ err: String(e) }));
      ok('P13 PLANTED (Athearn N with no maker, in the real app): C5 goes red', !R2.err && J(R2.fm.chipsAthN) !== J(['athearn_n']), R2.err || J(R2.fm.chipsAthN));
      await o2.ctx.close();
    } else plantsSkipped(2);
  } finally { await browser.close(); }
  console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL  crashed: ' + (e && e.stack || e)); process.exit(1); });
