#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// THE ADD SCREEN'S MAKER AND SCALE LISTS FOLLOW WHAT I COLLECT   (real Chromium, the REAL app)
// 2026-12-19 (addcollect). [stated] Brad 11:08 CT: "If I say I collect o gauge
// why do I still have to see all the different manufacturers when I go to add
// something" → plan PLAN_2026-12-19_ADD_FOLLOWS_WHAT_I_COLLECT.md → 11:15 CT "Yes".
//
//   A  never chosen: every maker and every scale, no "Show all" line
//   B  collects Lionel Postwar + Lionel Modern + MTH O: only those makers (and a
//      row-only maker with a row on a collected line), only O; "Show all makers…"
//      and "Show all scales…" are the last line of each list
//   C  the remembered maker (Atlas, not collected) stays on the list, picked
//   D  "Show all makers…" brings every maker back, the pick unchanged and no
//      filter set by the line itself; same for scales
//   E  the number search is unchanged: typing 1511 finds the same rows either way
//   F  the Want tab narrows the same way
//   W  the words live only in config.js (RR_ADD_FILTERS)
//   P  planted offenders: a gate that says yes to everything turns B red; the
//      "Show all makers…" line taken out turns B red
// ════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  add_collect_filters_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function ok(n, cond, extra) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (extra || ''))); cond ? pass++ : fail++; }
function read(f) { return fs.readFileSync(path.join(APP, f), 'utf8'); }
function plant(src, from, to, label) {
  if (src.indexOf(from) < 0) throw new Error('planted offender "' + label + '" no longer matches the source — update the test');
  return src.replace(from, to);
}

async function openApp(browser, served) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await ctx.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://') && !u.startsWith('about:')) return r.abort();
    const name = u.split('?')[0].split('/').pop();
    if (served && served[name] != null) return r.fulfill({ body: served[name], contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(700);
  return { ctx, pg, errs };
}

const ROWS = [
  { itemNum: '1511', variation: '', itemType: 'Steam Locomotive', description: '0-4-0 Locomotive (O)', roadName: '', yearProd: '1936', _era: 'prewar', _tab: 'Lionel Pre-War', gauge: 'O', rowId: 'PRE1511A' },
  { itemNum: '1511', variation: '', itemType: 'Boxcar', description: "CSX Link 50' Rib-sided Boxcar", roadName: 'CSX', yearProd: '1998', _era: 'am_s', _tab: 'American Models S', gauge: 'S', rowId: 'AMS1511' },
  { itemNum: '1511-1', variation: '', itemType: 'Boxcar', description: 'Atlas boxcar', roadName: 'Erie', yearProd: '2006', _era: 'atlas', _tab: 'Atlas O', gauge: 'O', rowId: 'AO15111' },
  { itemNum: '1511', variation: '', itemType: 'Boxcar', description: 'HO boxcar', roadName: 'Erie', yearProd: '2004', _era: 'atlas_ho', _tab: 'Atlas HO', gauge: 'HO', rowId: 'AHO1511' },
  { itemNum: '2343', variation: '', itemType: 'Diesel Locomotive', description: 'Santa Fe F3', roadName: 'Santa Fe', yearProd: '1950', _era: 'pw', _tab: 'Lionel PW - Items', gauge: 'O', rowId: 'PW2343' },
  { itemNum: '30-1001', variation: '', itemType: 'Boxcar', description: 'MTH boxcar', roadName: 'NYC', yearProd: '2005', _era: 'mth_o', _tab: 'MTH O', gauge: 'O', manufacturer: 'Industrial Rail', rowId: 'MTH301001' },
  { itemNum: '1511', variation: '', itemType: 'Boxcar', description: 'Rivarossi HO boxcar', roadName: 'Erie', yearProd: '1990', _era: 'atlas_ho', _tab: 'Atlas HO', gauge: 'HO', manufacturer: 'Rivarossi', rowId: 'AHORIV1511' },
];

async function scenario(pg) {
  return pg.evaluate(async (ROWS) => {
    const R = { errs: [] };
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    state.masterData = ROWS.map(r => Object.assign({}, r));
    _rebuildMasterIndex();
    state.personalData = {}; state.isData = {}; state.personalSheetId = 'SHEET'; _currentEra = 'all';
    state.user = { name: 'Brad', email: 'brad@example.com' };
    window.buildDashboard = () => {}; window.renderBrowse = () => {}; window.loadPersonalData = async () => {};
    window.showToast = () => {}; window.rrMaybeShowAddHelp = () => {};
    window._getAllErasMasterForSearch = async () => {}; window._allErasSearchCache = null;
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    const W = RR_ADD_FILTERS;
    const stepType = () => (wizard.steps[wizard.step] || {}).type;
    const opts = (id) => { const s = document.getElementById(id); return s ? Array.from(s.options).map(o => o.value) : null; };
    const optText = (id) => { const s = document.getElementById(id); return s ? Array.from(s.options).map(o => o.textContent) : null; };
    const val = (id) => { const s = document.getElementById(id); return s ? s.value : null; };
    const setSel = (id, v) => { const s = document.getElementById(id); if (!s) return false; s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); return true; };
    const clearCollect = () => ['lv_collect_mfrs', 'lv_collect_mfrs_roster', 'lv_collect_scales', 'lv_collect_scales_roster',
      'lv_collect_eras', 'lv_collect_eras_roster', 'lv_collect_lines', 'lv_collect_lines_roster'].forEach(k => localStorage.removeItem(k));
    const fresh = async (tab, mfr) => {
      try { localStorage.setItem('lv_add_mfr', mfr || ''); localStorage.setItem('lv_add_era', ''); localStorage.removeItem('lv_add_scale'); } catch (e) {}
      if (typeof _doCloseWizard === 'function' && window.wizard && wizard.steps && wizard.steps.length) { try { _doCloseWizard(); } catch (e) {} }
      await openWizard(tab); wizard.data._era = 'all'; await sleep(150);
      for (let k = 0; k < 4 && stepType() !== 'itemNumGrouping'; k++) { await wizardNext(); await sleep(120); }
    };
    const rowsFor = async (num) => {
      const i = document.getElementById('wiz-input'); if (!i) return null;
      i.value = num; i.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(350);
      return Array.from(document.querySelectorAll('#wiz-suggestions [data-idx]')).map(r => (r.querySelector('span') || {}).textContent).sort().join(',');
    };
    const snap = () => ({ mfr: opts('wiz-search-mfr'), scale: opts('wiz-search-scale'), era: opts('wiz-search-era'),
      mfrText: optText('wiz-search-mfr'), scaleText: optText('wiz-search-scale'), mfrVal: val('wiz-search-mfr') });
    R.SA = W.showAllValue; R.wordsM = W.showAllMakers; R.wordsS = W.showAllScales;
    try {
      // A — never chosen
      localStorage.clear(); clearCollect();
      await fresh('collection', '');
      R.A = snap();
      R.A.rows = await rowsFor('1511');
      // B — Lionel Postwar + Lionel Modern + MTH O
      _setEnabledEras(['pw', 'mpc', 'mth_o']);
      await fresh('collection', '');
      R.B = snap();
      R.B.rows = await rowsFor('1511');
      R.B.filter = wizard.data._searchFilterManufacturer || '';
      // C — remembered maker Atlas (not collected)
      await fresh('collection', 'Atlas');
      R.C = snap();
      // D — Show all makers… with Atlas still picked
      setSel('wiz-search-mfr', R.SA); await sleep(150);
      R.D = snap();
      R.D.filter = wizard.data._searchFilterManufacturer || '';
      R.D.saved = localStorage.getItem('lv_add_mfr');
      setSel('wiz-search-scale', R.SA); await sleep(150);
      R.D2 = snap();
      R.D2.scaleFilter = wizard.data._searchFilterScale || '';
      // a fresh add starts narrowed again
      await fresh('collection', '');
      R.D3 = snap();
      // F — the Want tab
      await fresh('want', '');
      R.F = snap();
    } catch (e) { R.errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]); }
    return R;
  }, ROWS);
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';   // the house browser path (browser_launch_path_tests A2)
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const real = await openApp(browser);
  const R = await scenario(real.pg);
  await real.ctx.close();
  const SA = R.SA;
  const has = (arr, v) => !!arr && arr.indexOf(v) >= 0;
  const hasCI = (arr, v) => !!arr && arr.some(x => String(x).toLowerCase() === v.toLowerCase());
  const last = (arr) => arr ? arr[arr.length - 1] : undefined;
  ok('setup  no page errors', real.errs.length === 0 && R.errs.length === 0, JSON.stringify(real.errs.concat(R.errs)));

  console.log('== A · nothing chosen yet: everything ==');
  ok('A1  Manufacturer list has Atlas, Lionel, MTH, Rivarossi', R.A && ['Atlas', 'Lionel', 'MTH', 'Rivarossi'].every(m => hasCI(R.A.mfr, m)), JSON.stringify(R.A && R.A.mfr));
  ok('A2  no "Show all makers…" line', R.A && !has(R.A.mfr, SA), JSON.stringify(R.A && R.A.mfr));
  ok('A3  Scale list has O, S and HO; no "Show all" line', R.A && hasCI(R.A.scale, 'O') && hasCI(R.A.scale, 'S') && hasCI(R.A.scale, 'HO') && !has(R.A.scale, SA), JSON.stringify(R.A && R.A.scale));

  console.log('== B · collects Lionel Postwar + Modern + MTH O ==');
  const mB = (R.B && R.B.mfr || []).filter(v => v && v !== SA);
  ok('B1  makers are Lionel, MTH and the row-only Industrial Rail — nothing else', mB.length === 3 && hasCI(mB, 'Lionel') && hasCI(mB, 'MTH') && hasCI(mB, 'Industrial Rail'), JSON.stringify(mB));
  ok('B2  Atlas and Rivarossi are not offered', !hasCI(mB, 'Atlas') && !hasCI(mB, 'Rivarossi'), JSON.stringify(mB));
  ok('B3  "Show all makers…" is the last line, in config words', R.B && last(R.B.mfr) === SA && last(R.B.mfrText) === R.wordsM, JSON.stringify(R.B && R.B.mfrText));
  const sB = (R.B && R.B.scale || []).filter(v => v && v !== SA);
  ok('B4  scales are only O', sB.length === 1 && String(sB[0]).toLowerCase() === 'o', JSON.stringify(sB));
  ok('B5  "Show all scales…" is the last scale line, in config words', R.B && last(R.B.scale) === SA && last(R.B.scaleText) === R.wordsS, JSON.stringify(R.B && R.B.scaleText));
  ok('B6  the Era list still holds all three', R.B && ['prewar', 'postwar', 'modern'].every(e => has(R.B.era, e)), JSON.stringify(R.B && R.B.era));
  ok('B7  no maker filter is set by narrowing', R.B && R.B.filter === '', R.B && R.B.filter);

  console.log('== C · the remembered maker stays ==');
  ok('C1  Atlas (remembered, not collected) is on the list and picked', R.C && hasCI(R.C.mfr, 'Atlas') && R.C.mfrVal === 'Atlas', JSON.stringify(R.C && { v: R.C.mfrVal, m: R.C.mfr }));
  ok('C2  Rivarossi still hidden', R.C && !hasCI(R.C.mfr, 'Rivarossi'), JSON.stringify(R.C && R.C.mfr));

  console.log('== D · "Show all…" ==');
  ok('D1  every maker is back (same list as never-chosen)', R.D && R.A && JSON.stringify(R.D.mfr) === JSON.stringify(R.A.mfr), JSON.stringify({ D: R.D && R.D.mfr, A: R.A && R.A.mfr }));
  ok('D2  Atlas is still picked, the filter is still Atlas, the saved pick is still Atlas', R.D && R.D.mfrVal === 'Atlas' && R.D.filter === 'Atlas' && R.D.saved === 'Atlas', JSON.stringify(R.D && { v: R.D.mfrVal, f: R.D.filter, s: R.D.saved }));
  ok('D3  every scale is back after "Show all scales…", no scale filter set', R.D2 && R.A && JSON.stringify(R.D2.scale) === JSON.stringify(R.A.scale) && R.D2.scaleFilter === '', JSON.stringify(R.D2 && { s: R.D2.scale, f: R.D2.scaleFilter }));
  ok('D4  a new add starts narrowed again', R.D3 && has(R.D3.mfr, SA) && !hasCI(R.D3.mfr, 'Atlas'), JSON.stringify(R.D3 && R.D3.mfr));

  console.log('== E · the number search is unchanged ==');
  ok('E1  typing 1511 finds the same rows with or without What I Collect', R.A && R.B && R.A.rows && R.A.rows === R.B.rows, JSON.stringify({ A: R.A && R.A.rows, B: R.B && R.B.rows }));

  console.log('== F · the Want tab ==');
  ok('F1  the Want tab narrows the same way', R.F && R.B && JSON.stringify(R.F.mfr) === JSON.stringify(R.B.mfr) && JSON.stringify(R.F.scale) === JSON.stringify(R.B.scale), JSON.stringify(R.F && R.F.mfr));

  console.log('== W · the words live in config.js only ==');
  const files = fs.readdirSync(APP).filter(f => f.endsWith('.js') && !/config\.js$/.test(f));
  // this feature's words, in quotes, on a line that is code (comments may name them)
  const quoted = /['"`]Show all (makers|scales)[^'"`]*['"`]|__rr_show_all__/;
  const codeOnly = (src) => src.split('\n').map(l => l.replace(/^\s*\/\/.*$/, '').replace(/\s\/\/\s.*$/, '')).join('\n');
  const strays = files.filter(f => quoted.test(codeOnly(read(f))));
  ok('W1  no other app file types the "Show all…" words or the value in quotes', strays.length === 0, strays.join(','));
  // the check can fail: a planted copy of the words in wizard.js is caught
  ok('W2  (planted) the words typed into wizard.js would be caught', quoted.test(codeOnly(read('wizard.js') + "\nvar x = 'Show all makers…';")), '');

  console.log('== P · planted offenders ==');
  // P1: the gate says yes to everything → Atlas comes back on the Add screen
  {
    const o = await openApp(browser);
    await o.pg.evaluate(() => { window._phPrefAllows = function () { return true; }; });
    const P = await scenario(o.pg);
    await o.ctx.close();
    const m = (P.B && P.B.mfr || []).filter(v => v && v !== SA);
    ok('P1  with a yes-to-everything gate, B1 turns red (Atlas offered)', hasCI(m, 'Atlas'), JSON.stringify(m));
  }
  // P2: the "Show all makers…" line taken out → B3 turns red
  {
    const src = plant(read('wizard.js'), "if (_lists.mfrsCut) _wizAddShowAllOption(_mfrW.querySelector('select'), 'showAllMakers'); ", '', 'show-all line');
    const o = await openApp(browser, { 'wizard.js': src });
    const P = await scenario(o.pg);
    await o.ctx.close();
    ok('P2  with the "Show all makers…" line removed, B3 turns red', P.B && last(P.B.mfr) !== SA, JSON.stringify(P.B && P.B.mfr));
  }
  // P3: the narrowing taken out → B1 turns red
  {
    const src = plant(read('wizard.js'), "var narrow = (tabOk && typeof rrAddPrefNarrow === 'function') ? rrAddPrefNarrow : null;", 'var narrow = null;', 'narrowing');
    const o = await openApp(browser, { 'wizard.js': src });
    const P = await scenario(o.pg);
    await o.ctx.close();
    const m = (P.B && P.B.mfr || []).filter(v => v && v !== SA);
    ok('P3  with the narrowing removed, B1 turns red', m.length > 3, JSON.stringify(m));
  }
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILED'); process.exit(1); }
  console.log('ALL PASS');
})().catch(e => { console.log('FAILED  —  ' + e.message); process.exit(1); });
