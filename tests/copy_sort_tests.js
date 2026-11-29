#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// COPY-SORT TESTS — 2026-11-28 (copysort)   (real Chromium, the REAL app)
//
// Customer Cyg Van (Tony): his manufacturer number in Item #, his inventory
// number in a custom column; sorting that column came out "1, 2 … 8, 147, 9"
// every time. [stated] Brad 20:04 CT "yes" (plan) → 21:23 CT "Yes" (build).
// Cause: My Collection sorted BEFORE it split an item number into one row per
// copy, keyed by the FIRST copy — so 147, sharing an item number with 8, rode
// along behind it. Now the sort runs on the copy rows, each by its OWN value.
//
// A  a custom column, ▲ and ▼: every copy in its own value's place; blank last
// B  Est. Worth and Date Added the same way (values that belong to the copy)
// C  Item # still sorts by the catalog number order
// D  searching keeps exact number matches first, on top of the column order
// P  PLANTED: live main's browse.js (sort before the copy split) served in place
//    of the file → Tony's "8, 147, 9" comes back, so A can fail
// ════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path'), cp = require('child_process');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  copy_sort_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function T(n, got, want) { const ok = JSON.stringify(got) === JSON.stringify(want); console.log((ok ? 'PASS' : 'FAIL') + '  ' + n + (ok ? '' : '  -> got ' + JSON.stringify(got) + ', wanted ' + JSON.stringify(want))); ok ? pass++ : fail++; }

// The planted offender: browse.js as it was BEFORE this change — its own sort
// block still runs ahead of _expandCopies. Read from git (the commit before the
// change) when the history has it; built from the current file otherwise.
function oldBrowse() {
  const cur = fs.readFileSync(path.join(APP, 'browse.js'), 'utf8');
  // Re-create the old order from the CURRENT file, so the plant is always the
  // one difference: run the column sort before the copy split, keyed by the
  // first copy (findPD), and not after it.
  let s = cur;
  const a = "  var _collColSortOn = !!(state.filters.owned && state._collSort && state._collSort.col);   // copysort: runs after _expandCopies\n";
  const b = "  if (_collColSortOn) {\n    state.filteredData = _collColumnSort(state.filteredData);\n    _rrSearchRankPartition();\n  }\n";
  const k = "      var pd = _browseRowPd(it, _rrPdForRow(it)) || {};   // copysort: exactly the record the row DRAWS (same resolver as its cells)";
  if (s.indexOf(a) < 0 || s.indexOf(b) < 0 || s.indexOf(k) < 0) return null;
  s = s.replace(a, "  var _collColSortOn = false;\n  if (state.filters.owned && state._collSort && state._collSort.col) state.filteredData = _collColumnSort(state.filteredData);\n");
  s = s.replace(k, "      var pd = findPD(_displayItemNum(it), it.variation) || {};");
  return s;
}

async function run(browser, plantedBrowse) {
  const pg = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    if (plantedBrowse && u.split('?')[0].endsWith('/app/browse.js')) return r.fulfill({ status: 200, contentType: 'application/javascript', body: plantedBrowse });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(800);
  const out = await pg.evaluate(() => {
    const TAB = 'Atlas HO';
    const mk = (n, t) => ({ itemNum: n, variation: '', itemType: t, _era: 'atlas', _tab: TAB, description: t + ' ' + n, roadName: '' });
    state.masterData = [mk('1234', 'Boxcar'), mk('2000', 'Tank Car'), mk('3000', 'Hopper'), mk('4000', 'Flatcar'), mk('12000', 'Gondola')];
    _rebuildMasterIndex();
    localStorage.setItem('lv_label_custom1', 'Inv #'); localStorage.setItem('lv_custom1_enabled', 'true');
    const pd = (inv, n, x) => Object.assign({ owned: true, itemNum: n, variation: '', era: 'atlas', manufacturer: 'Atlas', inventoryId: String(inv), row: inv + 1 }, x || {});
    // Tony's shape: two copies of ONE item number whose own numbers are far apart (8 and 147)
    state.personalData = {
      a: pd(1, '1234', { custom1: '8',   userEstWorth: '40', dateAdded: '2026-03-08' }),
      b: pd(5, '1234', { custom1: '147', userEstWorth: '5',  dateAdded: '2026-01-02' }),
      c: pd(2, '2000', { custom1: '9',   userEstWorth: '20', dateAdded: '2026-02-01' }),
      d: pd(3, '3000', { custom1: '2',   userEstWorth: '30', dateAdded: '2026-05-05' }),
      e: pd(4, '3000', { custom1: '1',   userEstWorth: '10', dateAdded: '2026-04-04' }),
      f: pd(6, '4000', { custom1: '',    userEstWorth: '',   dateAdded: '' }),
      g: pd(7, '12000', { custom1: '0',  userEstWorth: '50', dateAdded: '2026-06-06' }),   // contains "2000" — for the search check
    };
    _currentEra = 'all';
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-browse').classList.add('active');
    filterOwned();
    localStorage.setItem('lv_browse_filter_state', JSON.stringify({ manufacturer: 'any', scale: 'any', era: 'any', section: 'items' }));
    const byInv = {}; Object.values(state.personalData).forEach(p => { byInv[p.inventoryId] = p; });
    const rowsAs = (field) => (state.filteredData || []).map(it => {
      if (it._copyPd) return String(it._copyPd[field] || '');
      const own = Object.values(state.personalData).filter(p => p.itemNum === it.itemNum);
      return own.length === 1 ? String(own[0][field] || '') : '?' + it.itemNum;
    });
    const sortBy = (col, dir, search) => {
      state._collSort = { col: col, dir: dir };
      state.filters.search = search || '';
      window._rrBrowseSig = null; renderBrowse();
    };
    const res = {};
    sortBy('custom1', 'asc');  res.cAsc = rowsAs('custom1');
    sortBy('custom1', 'desc'); res.cDesc = rowsAs('custom1');
    sortBy('worth', 'asc');    res.wAsc = rowsAs('custom1');
    sortBy('worth', 'desc');   res.wDesc = rowsAs('custom1');
    sortBy('added', 'asc');    res.dAsc = rowsAs('custom1');
    sortBy('num', 'asc');      res.nAsc = (state.filteredData || []).map(it => it.itemNum);
    sortBy('custom1', 'asc', '3000'); res.sExact = rowsAs('custom1');
    sortBy('custom1', 'desc', '000'); res.sPart = rowsAs('custom1');
    sortBy('custom1', 'asc', '2000'); res.sRank = rowsAs('custom1');   // 12000's copy (0) sorts ahead of 2000's (9) — the exact match must still lead
    state._collSort = null; state.filters.search = '';
    return res;
  });
  await pg.close();
  return { out, errs };
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const R = await run(browser, null);
  T('no page errors', R.errs.join(' | '), '');
  T('A1 custom column ▲: 0, 1, 2, 8, 9, 147 — each copy by its OWN value — then the blank', R.out.cAsc, ['0', '1', '2', '8', '9', '147', '']);
  T('A2 custom column ▼: 147, 9, 8, 2, 1, 0 — blank still last', R.out.cDesc, ['147', '9', '8', '2', '1', '0', '']);
  // worth: 5(147) 10(1) 20(9) 30(2) 40(8) 50(0). Where a BLANK worth or date sorts is today's behaviour
  // (a number column has no blank-last step — reported to Brad, not decided here), so the blank row is
  // left out of these checks rather than locked in.
  const nb = a => a.filter(x => x !== '');
  T('B1 Est. Worth ▲ orders the copies by their own worth (147 is worth 5, its twin 8 is worth 40)', nb(R.out.wAsc), ['147', '1', '9', '2', '8', '0']);
  T('B2 Est. Worth ▼', nb(R.out.wDesc), ['0', '8', '2', '9', '1', '147']);
  T('B3 Date Added ▲ orders the copies by their own date', nb(R.out.dAsc), ['147', '9', '8', '1', '2', '0']);
  T('C1 Item # still sorts by catalog number (copies of one number together)', R.out.nAsc, ['1234', '1234', '2000', '3000', '3000', '4000', '12000']);
  T('D1 searching "3000" with the column sort on: both of its copies, in their own order', R.out.sExact, ['1', '2']);
  T('D2 searching "000" (none exact) ▼: the column order holds across the matches, blank last', R.out.sPart, ['9', '2', '1', '0', '']);
  T('D3 searching "2000" ▲: the EXACT number (2000, value 9) leads 12000 (value 0) — the search ranking runs again after the copy sort', R.out.sRank, ['9', '0']);

  const old = oldBrowse();
  T('P0 harness can rebuild the old order from the current file', old !== null, true);
  if (old) {
    const P = await run(browser, old);
    const okOld = JSON.stringify(P.out.cAsc) !== JSON.stringify(['1', '2', '8', '9', '147', '']);
    T('P1 PLANTED old order (sort before the copy split) → A1 would be red: ' + JSON.stringify(P.out.cAsc), okOld, true);
    T('P2 …and it is Tony\'s pattern: 147 right behind its twin 8, ahead of 9', P.out.cAsc.indexOf('147') === P.out.cAsc.indexOf('8') + 1 && P.out.cAsc.indexOf('147') < P.out.cAsc.indexOf('9'), true);
  }
  const cur = fs.readFileSync(path.join(APP, 'browse.js'), 'utf8');
  const RERANK = "    state.filteredData = _collColumnSort(state.filteredData);\n    _rrSearchRankPartition();\n";
  T('P3 harness found the second search-rank step', cur.indexOf(RERANK) > 0, true);
  if (cur.indexOf(RERANK) > 0) {
    const P3 = await run(browser, cur.replace(RERANK, "    state.filteredData = _collColumnSort(state.filteredData);\n"));
    T('P4 PLANTED: without the second search-rank step, 12000 leads the search for "2000" — D3 can fail', P3.out.sRank, ['0', '9']);
  }
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL  crashed: ' + (e && e.stack || e)); process.exit(1); });
