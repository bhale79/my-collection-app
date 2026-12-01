#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════
// SORT BY MORE THAN ONE COLUMN — multisort, 2026-11-30   (real Chromium, the REAL app)
//
// PLAN_2026-11-30_MULTI_SORT.md ([stated] Brad 2026-11-30 20:45 CT "yes and then
// emergency ship all of them at the same time"). Customer Paul Harris: sort by
// Reporting Mark (his custom column), THEN Road Number, so at a show he can tell
// quickly whether he owns a car.
//
// A  Reporting Mark ▲ then Road Number ▲: marks in order, numbers in NUMBER order
//    inside each mark (9 before 10), blanks last at every level
// B  flip a level; a third level; remove the middle level; Clear → the normal order
// C  a one-column sort is exactly today's order (the copy-sort world: 0,1,2,8,9,147,"")
// D  the "Sorted by" line: shown when a sort is on; its drop-downs list the table's
//    sortable columns (no Photo, nothing twice); headings carry 1, 2, 3; one level
//    looks as before (no number); clicking a heading starts over with one level
// E  a phone (cards, no headings): the line is always there and can start a sort
// F  leaving for an item page and coming back keeps the whole sort
// X  planted offenders — each turns its named checks red
// ═══════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path');
const { plantsOn, plantsSkipped } = require('./lib/plants');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  multi_sort_tests needs playwright and it is not installed.'); process.exit(1); }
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
  // the "then by" levels ignored — only the first column sorts
  firstOnly: () => plant('browse.js', "      for (var li = 0; li < _levels.length; li++) {", "      for (var li = 0; li < 1; li++) {"),
  // a level's blanks not kept last (both blank → still compared, one blank → compared as text)
  blanksMixed: () => plant('browse.js', "          if (ea !== eb) return ea ? 1 : -1;\n          if (ea && eb) continue;", "          void ea; void eb;"),
  // the line never drawn
  noLine: () => plant('browse.js', "function _collSortLineRender(phone) {\n  try {", "function _collSortLineRender(phone) { return;\n  try {"),
  // headings without their place numbers
  // the line drawn only with the rows (a catalog prompt that returns early leaves it behind)
  lineLate: () => plant('browse.js', "  try { _collSortLineRender(rrIsPhone()); } catch (eSl) {}\n", ''),
  noNumbers: () => plant('table-columns.js', "(_lv.length > 1 ? '<sup class=\"rr-sort-n\" style=\"font-size:0.65em;margin-left:1px\">' + (_li + 1) + '</sup>' : '')", "''"),
};

async function world(browser, planted, vp) {
  const ctx = await browser.newContext({ viewport: vp || { width: 1400, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('lv_welcome_seen', '1'); localStorage.setItem('lv_onboarded', '1'); } catch (e) {} });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    if (planted && u.split('?')[0].endsWith('/app/' + planted.file)) return r.fulfill({ body: planted.body, contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded', timeout: 120000 }   /* a busy gate machine can take longer than 30 s */);
  await pg.waitForTimeout(800);
  await pg.evaluate(() => {
    state.masterData = []; _rebuildMasterIndex();
    try { rrPrefWrite('lv_label_custom1', 'Reporting Mark'); rrPrefWrite('lv_custom1_enabled', 'true'); } catch (e) {}
    try { localStorage.setItem('lv_label_custom1', 'Reporting Mark'); localStorage.setItem('lv_custom1_enabled', 'true'); } catch (e) {}
    const pd = (inv, n, mark, rn, x) => Object.assign({ owned: true, itemNum: n, variation: '', era: 'Manual', manufacturer: 'Walthers', itemType: 'Boxcar', description: 'boxcar',
      inventoryId: String(inv), row: inv + 2, custom1: mark, roadName: mark ? mark + ' road' : 'none', roadNumber: rn }, x || {});
    state.personalData = {
      a: pd(1, '40813', 'GTW', '10'), b: pd(2, '40814', 'GTW', '9'), c: pd(3, '40815', 'GTW', '100'),
      d: pd(4, '40816', 'CN', '7'), e: pd(5, '40817', 'CN', ''), f: pd(6, '40818', '', '5'),
      g: pd(7, '40819', 'ATSF', '2'), h: pd(8, '40820', 'GTW', ''),
    };
    try { rrTableSave('collection', ['mfr', 'num', 'custom1', 'roadNumber', 'photo', 'type', 'desc', 'worth', 'added']); } catch (e) {}
    _currentEra = 'all';
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-browse').classList.add('active');
    filterOwned();
    localStorage.setItem('lv_browse_filter_state', JSON.stringify({ manufacturer: 'any', scale: 'any', era: 'any', section: 'items' }));
    window.__rows = () => (state.filteredData || []).map(it => {
      const p = it._copyPd || Object.values(state.personalData).find(x => x.itemNum === it.itemNum) || {};
      return (p.custom1 || '-') + ':' + (String(p.roadNumber || '') || '-');
    });
    window.__draw = () => { window._rrBrowseSig = null; renderBrowse(); };
  });
  return { ctx, pg, errs };
}

async function runAll(browser, planted) {
  const res = {};
  const ok = (n, c, d) => { res[n] = { c: !!c, d }; };
  let { ctx, pg, errs } = await world(browser, planted);
  try {
    const A = await pg.evaluate(async () => {
      const S = ms => new Promise(r => setTimeout(r, ms));
      const out = {};
      _collSortSetLevels([{ col: 'custom1', dir: 'asc' }, { col: 'roadNumber', dir: 'asc' }]); await S(200);
      out.two = __rows();
      const line = document.getElementById('coll-sort-line');
      out.line = line ? line.textContent.replace(/\s+/g, ' ') : null;
      out.picks = line ? Array.from(line.querySelectorAll('select.rr-sort-pick')).map(s => Array.from(s.options).map(o => o.value).join('|')) : [];
      out.heads = Array.from(document.querySelectorAll('#page-browse .item-table thead th[data-col]')).map(th => th.getAttribute('data-col') + '=' + ((th.querySelector('sup.rr-sort-n') || {}).textContent || ''))
        .filter(x => !/=$/.test(x)).join(',');
      _collSortFlip(1); await S(150); out.flip = __rows();
      _collSortPick(2, 'num'); await S(150); out.three = _collSortLevels().map(l => l.col + ':' + l.dir).join(',');
      _collSortDrop(1); await S(150); out.dropMid = _collSortLevels().map(l => l.col + ':' + l.dir).join(',');
      _collSortSetLevels([{ col: 'custom1', dir: 'asc' }, { col: 'roadNumber', dir: 'asc' }]); await S(150);
      // a heading click starts over with one level
      _collSortBy('num'); await S(150); out.headClick = JSON.stringify(_collSortLevels());
      out.headOne = Array.from(document.querySelectorAll('#page-browse .item-table thead th sup.rr-sort-n')).length;
      _collSortClear(); await S(150); out.cleared = { state: state._collSort, line: !!document.getElementById('coll-sort-line') };
      // C: one level is today's order
      _collSortSetLevels([{ col: 'custom1', dir: 'asc' }]); await S(150); out.one = __rows();
      _collSortSetLevels([{ col: 'custom1', dir: 'desc' }]); await S(150); out.oneDesc = __rows();
      // F: away to an item page and back
      _collSortSetLevels([{ col: 'custom1', dir: 'asc' }, { col: 'roadNumber', dir: 'desc' }]); await S(150);
      try { showPage('dashboard'); await S(250); showPage('browse'); await S(400); } catch (e) { out.navErr = e.message; }
      out.back = { levels: _collSortLevels().map(l => l.col + ':' + l.dir).join(','), line: !!document.getElementById('coll-sort-line') };
      // G: a sorted column taken off the table keeps its own name on the line
      try { rrTableDrop('collection', 'roadNumber'); } catch (e) { out.dropErr = e.message; }
      __draw(); await S(200);
      const sels = Array.from(document.querySelectorAll('#coll-sort-line select.rr-sort-pick'));
      out.hidden = sels.map(x => (x.options[x.selectedIndex] || {}).value || '').join(',');
      // H: off to the catalog's "Please select a filter" — the line goes with the list
      state.filters.owned = false; state.filters.search = ''; _currentEra = 'all'; __draw(); await S(250);
      out.catalogLine = !!document.getElementById('coll-sort-line');
      return out;
    });
    ok('A1 Reporting Mark ▲ then Road Number ▲: marks in order, numbers in NUMBER order (9 before 10 before 100), blanks last at each level',
      JSON.stringify(A.two) === JSON.stringify(['ATSF:2', 'CN:7', 'CN:-', 'GTW:9', 'GTW:10', 'GTW:100', 'GTW:-', '-:5']), A.two);
    ok('B1 flipping the second level: GTW 100, 10, 9 — blanks still last', JSON.stringify(A.flip) === JSON.stringify(['ATSF:2', 'CN:7', 'CN:-', 'GTW:100', 'GTW:10', 'GTW:9', 'GTW:-', '-:5']), A.flip);
    ok('B2 a third level can be added', A.three === 'custom1:asc,roadNumber:desc,num:asc', A.three);
    ok('B3 removing the middle level keeps the others in order', A.dropMid === 'custom1:asc,num:asc', A.dropMid);
    ok('B4 Clear goes back to the normal order and the line goes away (a computer)', A.cleared.state === null && !A.cleared.line, A.cleared);
    ok('C1 one level ▲ is exactly the one-column order (blank mark last)', JSON.stringify(A.one.map(x => x.split(':')[0])) === JSON.stringify(['ATSF', 'CN', 'CN', 'GTW', 'GTW', 'GTW', 'GTW', '-']), A.one);
    ok('C2 one level ▼ — blank still last', A.oneDesc[0].startsWith('GTW') && A.oneDesc[A.oneDesc.length - 1] === '-:5', A.oneDesc);
    ok('D1 the "Sorted by" line names both levels', /Sorted by/.test(A.line || '') && /then by/.test(A.line || '') && /Clear/.test(A.line || ''), A.line);
    ok('D2 its drop-downs list the table\'s sortable columns — no Photo, and never a column twice', A.picks.length >= 2 && A.picks.every(p => p.indexOf('photo') < 0)
      && A.picks[0].split('|').indexOf('roadNumber') < 0 && A.picks[1].split('|').indexOf('custom1') < 0, A.picks);
    ok('D3 the sorted headings carry 1 and 2', A.heads === 'custom1=1,roadNumber=2', A.heads);
    ok('D4 a heading click starts over with that one column, and one level shows no number', A.headClick === JSON.stringify([{ col: 'num', dir: 'asc' }]) && A.headOne === 0, A);
    ok('F1 leaving the list and coming back keeps the whole sort', A.back.levels === 'custom1:asc,roadNumber:desc' && A.back.line, A.back);
    ok('G1 a sorted column taken off the table still shows its own name on the line (not the first column\'s)', A.hidden === 'custom1,roadNumber,', { hidden: A.hidden, err: A.dropErr });
    ok('H1 leaving My Collection for the catalog takes the line away', A.catalogLine === false, A);
    ok('E0 no page errors (computer)', errs.length === 0, errs);
  } finally { await ctx.close(); }

  ({ ctx, pg, errs } = await world(browser, planted, { width: 390, height: 844 }));
  try {
    const P = await pg.evaluate(async () => {
      const S = ms => new Promise(r => setTimeout(r, ms));
      state._collSort = null; __draw(); await S(300);
      const line = document.getElementById('coll-sort-line');
      const out = { phone: rrIsPhone(), line: line ? line.textContent.replace(/\s+/g, ' ') : null };
      const sel = line && line.querySelector('select.rr-sort-pick');
      if (sel) { sel.value = 'custom1'; sel.dispatchEvent(new Event('change', { bubbles: true })); await S(250); }
      out.after = _collSortLevels().map(l => l.col).join(',');
      out.rows = __rows().slice(0, 3);
      return out;
    });
    ok('E1 a phone: the line is there with no sort on, and starts one', P.phone && /Sort by/.test(P.line || '') && P.after === 'custom1' && P.rows[0].startsWith('ATSF'), P);
    ok('E2 no page errors (phone)', errs.length === 0, errs);
  } finally { await ctx.close(); }
  return res;
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  try {
    const real = await runAll(browser, null);
    Object.keys(real).forEach(k => T(k, real[k].c, real[k].d));
    const b = src('browse.js');
    T('S1 one sort state: the levels live on state._collSort (then), set in ONE place', (b.match(/state\._collSort = levels\.length/g) || []).length === 1 && !/state\._collThen\b/.test(b));
    T('S2 the words live in the config file (RR_MULTI_SORT)', /const RR_MULTI_SORT = \{/.test(src('config.js')));
    if (plantsOn()) {
      const expect = { firstOnly: ['A1', 'B1'], blanksMixed: ['A1'], noLine: ['D1', 'E1'], noNumbers: ['D3'], lineLate: ['H1'] };
      for (const name of Object.keys(PLANTS)) {
        const res = await runAll(browser, PLANTS[name]());
        const turned = expect[name].filter(pre => Object.keys(res).some(k => k.startsWith(pre + ' ') && !res[k].c));
        T('X planted ' + name + ' turns ' + expect[name].join(' + ') + ' red', turned.length === expect[name].length, { turned, red: Object.keys(res).filter(k => !res[k].c) });
      }
    } else plantsSkipped(5);
  } finally { await browser.close(); }
  console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
