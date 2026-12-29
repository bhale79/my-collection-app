#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════
// A WANT KEEPS ITS CATALOG LINE (wantline)   (real Chromium, the REAL app)
// 2026-12-29. [stated] Brad 23:25 ET "Yes" (build the fix) → 23:58 ET "Yes" (to
// the plan). Hand-test T-2026-12-29-01 step 7 FAILED (HOLD wantline): an Atlas
// HO Want — a line Brad does not collect — showed only "Atlas" after the app
// was reopened. The Want row never said which catalog line it came from, the
// app loads only the lines he collects or owns, and the Want page drawn before
// the full catalog finished was never drawn again.
//   L1  the Want-Upgrade List has an Era column, at the END (14 wide)
//   L2  a catalog Want saved from the wizard records the picked row's line;
//       its partner rows are filed in the same line; in memory too (the later
//       optimistic entry no longer replaces it whole — the lead kept the LAST
//       partner's row number and lost its maker, group and line until a reload)
//   L3  re-adding a Want already on the list writes ONLY its Era cell (row N)
//   L4  a Want's line loads at start-up like an owned one's (_ownedEraKeys,
//       _erasToLoad) — an own item's or a blank Era adds nothing
//   L5  findMaster takes the Want's line: 1001 in two lines → the Want's one
//   L6  the Want page is drawn again when a line arrives / the full catalog
//       finishes — only when it is the page on screen
//   L7  "Move to Want List" records the copy's line; an own item none
//   L8  an Upgrade that becomes a Want on a sale keeps the sold copy's line
//   L9  every writer and both loaders carry it (source: add-from-link, the
//       partner prompt, the own-item edit keeps the cell)
//   P   planted offenders: Era out of the headers → L1 red; the wizard Want
//       without its line → L2 red; Wants left out of _ownedEraKeys → L4 red;
//       no redraw → L6 red; the optimistic entry replaced whole → L2e red;
//       the existing Want in memory not updated → L3c red
// ═══════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  wantline_tests needs playwright and it is not installed.'); process.exit(1); }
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

async function scenario(pg) {
  return pg.evaluate(async () => {
    const R = { errs: [] };
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    try {
      const HO = { itemNum: '10005152', variation: '', roadName: 'CSX', itemType: 'Boxcar', manufacturer: 'Atlas', _era: 'atlas_ho', _tab: 'Atlas HO', rowId: 'TWL1' };
      state.masterData = [HO]; _rebuildMasterIndex();
      state.personalData = {}; state.wantData = {}; state.upgradeData = {}; state.personalSheetId = 'SHEET'; _currentEra = 'all';
      state.user = { name: 'Tester' };
      window.buildDashboard = () => {}; window.renderBrowse = () => {}; window.loadPersonalData = async () => {};
      window.showToast = () => {}; window.rrMaybeShowAddHelp = () => {}; window._cachePersonalData = () => {};
      var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
      document.getElementById('app').classList.add('active');
      let AP = [], UP = [];
      window.sheetsAppend = async (id, range, rows) => { rows.forEach(r => AP.push({ range, row: r.slice() })); return 40 + AP.length; };
      window.sheetsUpdate = async (id, range, values, opts) => { UP.push({ range, values, expect: opts && opts.expect }); return {}; };
      window.sheetsBatchUpdate = async () => ({});
      window.rrVerifiedRowUpdate = async (sid, tab, row, range, values, expect) => { UP.push({ range, values, verified: true, expect: expect }); if (expect) expect.foundRow = row; return true; };
      const W = WISHLIST_HEADERS, col = (row, h) => row[W.indexOf(h)];

      // L1
      R.L1 = { n: W.length, last: W[W.length - 1], full: rrWuFullRow(['a', 'b', 'Want', 'Medium', '', '', '', 'n', 'Atlas'], 'atlas_ho') };

      // L2 — a catalog Want from the wizard
      await openWizard('want'); await sleep(80);
      wizard.matchedItem = HO;
      Object.assign(wizard.data, { itemNum: '10005152', variation: '', priority: 'High', expectedPrice: '30', _itemGrouping: 'single' });
      window._checkWantPartners = () => {};
      AP = []; UP = [];
      await saveWizardItem(); await sleep(300);
      const ap = AP.filter(a => /^Want-Upgrade List!/.test(a.range));
      R.L2 = { n: ap.length, width: ap.length ? ap[0].row.length : 0, era: ap.length ? col(ap[0].row, 'Era') : '?', num: ap.length ? col(ap[0].row, 'Item Number') : '',
        mem: (state.wantData['10005152|'] || {}).era };
      // L2b — a lead with a partner (AA): both rows in the lead's line
      if (typeof _doCloseWizard === 'function') { try { _doCloseWizard(); } catch (e) {} }
      state.wantData = {};
      await openWizard('want'); await sleep(80);
      wizard.matchedItem = HO;
      Object.assign(wizard.data, { itemNum: '10005152', variation: '', priority: 'High', _itemGrouping: 'aa', unit2ItemNum: '10005153' });
      AP = []; UP = [];
      await saveWizardItem(); await sleep(300);
      R.L2b = AP.filter(a => /^Want-Upgrade List!/.test(a.range)).map(a => [col(a.row, 'Item Number'), col(a.row, 'Era')]);
      const _ld = state.wantData['10005152|'] || {};
      R.L2e = { row: _ld.row, era: _ld.era, mfr: _ld.manufacturer, grp: !!_ld.groupId };
      // L2c — a matched row that is NOT this number records nothing (never a wrong line)
      if (typeof _doCloseWizard === 'function') { try { _doCloseWizard(); } catch (e) {} }
      state.wantData = {};
      await openWizard('want'); await sleep(80);
      wizard.matchedItem = HO;
      Object.assign(wizard.data, { itemNum: '777', variation: '', priority: 'High', _itemGrouping: 'single' });
      AP = []; UP = [];
      await saveWizardItem(); await sleep(300);
      R.L2c = AP.filter(a => /^Want-Upgrade List!/.test(a.range)).map(a => col(a.row, 'Era'));

      // L3 — the same Want added again: the row updated, then ONLY its Era cell
      if (typeof _doCloseWizard === 'function') { try { _doCloseWizard(); } catch (e) {} }
      state.wantData = { '10005152|': { row: 12, itemNum: '10005152', variation: '', listType: 'Want', era: '', priority: 'High', notes: 'old note', manufacturer: 'Atlas' } };
      await openWizard('want'); await sleep(80);
      wizard.matchedItem = HO;
      Object.assign(wizard.data, { itemNum: '10005152', variation: '', priority: 'Low', notes: 'new note', expectedPrice: '25', _itemGrouping: 'single' });
      AP = []; UP = [];
      await saveWizardItem(); await sleep(300);
      const _l3 = state.wantData['10005152|'];
      R.L3 = { ap: AP.length, up: UP.map(u => [u.range, (u.values[0] || []).length, u.verified ? 'v' : '', u.values[0][0]]), mem: _l3.era,
        exp: UP[1] ? [UP[1].verified ? 'guarded' : 'raw', UP[1].expect && UP[1].expect.num].join('|') : '',
        memNow: [_l3.priority, _l3.notes, _l3.expectedPrice, _l3.row].join('|') };
      if (typeof _doCloseWizard === 'function') { try { _doCloseWizard(); } catch (e) {} }

      // L4 — a Want's line loads like an owned one's
      try { localStorage.removeItem('lv_owned_eras'); } catch (e) {}
      state.personalData = {};
      state.wantData = { 'a|': { itemNum: 'a', era: 'atlas_ho' }, 'b|': { itemNum: 'b', era: 'mth_o', name: 'My own thing' }, 'c|': { itemNum: 'c', era: '' } };
      const own = _ownedEraKeys();
      const realEn = window._isEraEnabled; window._isEraEnabled = (e) => e === 'pw';   // he collects Lionel Postwar only
      R.L4 = { keys: own, toLoad: _erasToLoad(['pw', 'atlas_ho', 'mth_o']), stored: localStorage.getItem('lv_owned_eras') };
      window._isEraEnabled = realEn;

      // L5 — findMaster takes the Want's line
      const PW = { itemNum: '1001', variation: '', roadName: 'Lionel 1001', manufacturer: 'Lionel', _era: 'pw', _tab: 'Lionel PW - Items', rowId: 'TWL2' };
      const AO = { itemNum: '1001', variation: '', roadName: 'Atlas 1001', manufacturer: 'Atlas', _era: 'atlas', _tab: 'Atlas O', rowId: 'TWL3' };
      state.masterData = [PW]; _rebuildMasterIndex();
      state.masterByItemAll = new Map([['1001', [PW, AO]]]);
      const f1 = findMaster('1001', '', { itemNum: '1001', era: 'atlas', manufacturer: 'Atlas' });
      const f0 = findMaster('1001', '', { itemNum: '1001', manufacturer: 'Atlas' });
      R.L5 = { withEra: f1 && f1.rowId, without: f0 && f0.rowId };

      // L6 — the Want page drawn again only when it is on screen
      let drawn = 0; const realBuild = window.buildUpgradePage;
      window.buildUpgradePage = () => { drawn++; };
      document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
      rrRedrawWantIfShown(); const off = drawn;
      document.getElementById('page-upgrade').classList.add('active');
      rrRedrawWantIfShown(); const on = drawn;
      // a line arriving (_ensureEraLoaded) draws it too
      window._fetchMasterTabs = async () => [{ itemNum: '42', _era: 'mth_o' }];
      window.idbGet = async () => null; window.idbSet = async () => {};
      const before = drawn;
      try { await _ensureEraLoaded('mth_o'); } catch (e) {}
      R.L6 = { off, on, arrived: drawn - before };
      window.buildUpgradePage = realBuild;
      document.getElementById('page-upgrade').classList.remove('active');

      // L7 — Move to Want List (rrWantAddRow) records the copy's line; an own item none
      state.masterData = [HO]; _rebuildMasterIndex(); state.wantData = {};
      AP = [];
      await rrWantAddRow({ itemNum: '10005152', manufacturer: 'Atlas', era: rrWantEraOf({ itemNum: '10005152', masterKey: 'atlas_ho|10005152|' }) });
      await rrWantAddRow({ itemNum: 'LINK-X1', manufacturer: 'Kadee', name: 'Kadee coupler', era: 'atlas_ho' });
      R.L7 = AP.map(a => [col(a.row, 'Item Number'), col(a.row, 'Era')]);

      // L8 — an Upgrade becomes a Want on a sale: the sold copy's line is kept
      state.personalData = { 'k1': { row: 9, itemNum: '10005152', variation: '', inventoryId: '501', owned: true, masterKey: 'atlas_ho|10005152|' } };
      state.upgradeData = { '501': { row: 22, itemNum: '10005152', variation: '', inventoryId: '501', listType: 'Upgrade', priority: 'Medium' } };
      state.wantData = {};
      UP = [];
      await _convertUpgradeToWantOnSell('501'); await sleep(50);
      R.L8 = { up: UP.map(u => [u.range, JSON.stringify(u.values)]), mem: (state.wantData['10005152|'] || {}).era };
    } catch (e) { R.errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]); }
    return R;
  });
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';   // the house browser path (browser_launch_path_tests A2)
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const real = await openApp(browser);
  const R = await scenario(real.pg);
  await real.ctx.close();
  ok('setup  no page errors', real.errs.length === 0 && R.errs.length === 0, JSON.stringify(real.errs.concat(R.errs)));
  const L1 = R.L1 || {};
  ok('L1a  the Want-Upgrade List has an Era column, at the END (14 wide)', L1.n === 14 && L1.last === 'Era', JSON.stringify(L1));
  ok('L1b  a positional row made full width carries its Era in the last cell, blanks between', L1.full && L1.full.length === 14 && L1.full[13] === 'atlas_ho' && L1.full.slice(9, 13).every(x => x === '') && L1.full[0] === 'a', JSON.stringify(L1.full));
  const L2 = R.L2 || {};
  ok('L2a  a catalog Want from the wizard: ONE row, full width, Era = the picked row\'s line', L2.n === 1 && L2.width === 14 && L2.era === 'atlas_ho' && L2.num === '10005152', JSON.stringify(L2));
  ok('L2b  …and the Want in memory carries it', L2.mem === 'atlas_ho', JSON.stringify(L2));
  ok('L2c  its partner (an AA set\'s second unit) is filed in the same line', JSON.stringify(R.L2b) === JSON.stringify([['10005152', 'atlas_ho'], ['10005153', 'atlas_ho']]), JSON.stringify(R.L2b));
  ok('L2e  in memory the lead keeps its OWN row (41, not the partner\'s 42), its line, maker and group', JSON.stringify(R.L2e) === JSON.stringify({ row: 41, era: 'atlas_ho', mfr: 'Atlas', grp: true }), JSON.stringify(R.L2e));
  ok('L2d  a matched row that is not this number records no line (never a wrong one)', JSON.stringify(R.L2c) === JSON.stringify(['']), JSON.stringify(R.L2c));
  const L3 = R.L3 || {};
  ok('L3  the same Want added again: its row updated (9 cells, the rest untouched), then ONLY its Era cell N12', L3.ap === 0 && L3.up && L3.up.length === 2
    && L3.up[0][0] === 'Want-Upgrade List!A12:N12' && L3.up[0][1] === 9 && L3.up[0][2] === 'v'
    && L3.up[1][0] === 'Want-Upgrade List!N12' && L3.up[1][1] === 1 && L3.up[1][3] === 'atlas_ho' && L3.mem === 'atlas_ho', JSON.stringify(L3));
  ok('L3b  …the Era write goes through THE guarded row writer, naming whose row it is (10005152) — never a raw cell write', L3.exp === 'guarded|10005152', JSON.stringify(L3));
  ok('L3c  …and the Want in memory shows what the sheet now says (Low, the new note, 25) — not the old note', L3.memNow === 'Low|new note|25|12', JSON.stringify(L3));
  const L4 = R.L4 || {};
  ok('L4a  a Want\'s line counts as a line to load; an own item\'s and a blank Era add nothing', JSON.stringify(L4.keys) === JSON.stringify(['atlas_ho']), JSON.stringify(L4));
  ok('L4b  …so it is loaded at start-up although he does not collect it (Postwar ticked, an own item\'s line not)', JSON.stringify(L4.toLoad) === JSON.stringify(['pw', 'atlas_ho']), JSON.stringify(L4));
  ok('L4c  …and remembered for the next start (before his lists arrive)', /atlas_ho/.test(L4.stored || ''), L4.stored);
  const L5 = R.L5 || {};
  ok('L5a  1001 in two lines: a Want carrying its line (atlas) gets the Atlas O row', L5.withEra === 'TWL3', JSON.stringify(L5));
  ok('L5b  (without its line, the loaded Lionel 1001 answers — what Era prevents)', L5.without === 'TWL2', JSON.stringify(L5));
  const L6 = R.L6 || {};
  ok('L6a  the Want page is drawn again when it is the page on screen — never when it is not', L6.off === 0 && L6.on === 1, JSON.stringify(L6));
  ok('L6b  a line arriving draws it again', L6.arrived === 1, JSON.stringify(L6));
  ok('L7  Move to Want List records the copy\'s line; an own item records none', JSON.stringify(R.L7) === JSON.stringify([['10005152', 'atlas_ho'], ['LINK-X1', '']]), JSON.stringify(R.L7));
  const L8 = R.L8 || {};
  ok('L8  an Upgrade that becomes a Want on a sale keeps the sold copy\'s line (its own cell, N22)', L8.up && L8.up.length === 2 && L8.up[1][0] === 'Want-Upgrade List!N22' && L8.up[1][1] === '[["atlas_ho"]]' && L8.mem === 'atlas_ho', JSON.stringify(L8));

  // L9 — source: every writer and both loaders
  const ad = read('app-data.js'), pgs = read('app-pages.js'), coll = read('app-collection.js'), app = read('app.js');
  ok('L9a  both Want loaders read the Era column', (ad.match(/era: _(us|wu)\(r\[rrWuCol\('Era'\)\]\)/g) || []).length === 2);
  ok('L9b  add-from-link records its catalog row\'s line; a set\'s pieces the lead\'s; an own item none', /era: \(typeof rrWantEraOf === 'function'\) \? rrWantEraOf\(c\.row\)/.test(pgs) && /if \(!pc\.name\) pc\.era = String\(entry\.era \|\| ''\); else pc\.era = '';\s*put\('Era', pc\.era\);/.test(pgs));
  ok('L9c  the partner prompt looks partners up in the lead\'s line and records theirs', /_wpLeadEra \? \{ era: _wpLeadEra \}/.test(coll) && /rrWuFullRow\(\[row\[0\], row\[1\], 'Want'[^\n]*_wpEra\)/.test(coll));
  ok('L9c2  …and a partner row from another maker (a lookup fallback) records the lead\'s line, not its own', /const _wpEra = \(_wpRowOk \? _wpRowEra : ''\) \|\| _wpLeadEra;/.test(coll) && /_wpRowEra === _wpLeadEra/.test(coll) && /String\(rrMakerOf\(\{ row: _pRow \}\) \|\| ''\)\.trim\(\) && rrMakerSame/.test(coll));
  ok('L9g  Move to Want List passes the copy\'s line to the one Want writer', /era: \(!ent\.own && typeof rrWantEraOf === 'function'\) \? rrWantEraOf\(pd\) : '' \}\);/.test(coll));
  const tl = read('tools.js');
  ok('L9h  the Set Builder\'s ★ add records the line of the row it showed', /_sbEra = \(master && typeof rrWantEraOf === 'function'\) \? rrWantEraOf\(master\) : ''/.test(tl) && /_wuRow = rrWuFullRow\(_wuRow, _sbEra\)/.test(tl) && /row: _sbRow, itemNum: itemNum/.test(tl));
  ok('L9d  the own-item edit writes the whole row with its Era kept', /put\('Era', e\.era \|\| ''\);/.test(pgs));
  ok('L9e  the full catalog finishing draws the Want page again', /rrRedrawWantIfShown\(\)/.test(ad.slice(ad.indexOf('async function _buildAllErasLookupIndex'), ad.indexOf('function _scheduleLookupIndex'))));
  ok('L9f  no test hook added to app code', !/wantline[^\n]*ForTests|_wlForTests/.test(app + ad + pgs + coll));

  // P — planted offenders
  const sv = read('wizard-save.js');
  const P1 = await openApp(browser, { 'app.js': plant(app, "'Name','Link','Store Item #','Item Type','Era'\n];", "'Name','Link','Store Item #','Item Type'\n];", 'Era out of the headers') });
  const R1 = await scenario(P1.pg); await P1.ctx.close();
  ok('P1  Era out of the headers turns L1a red', !((R1.L1 || {}).n === 14 && (R1.L1 || {}).last === 'Era'), JSON.stringify(R1.L1));
  const P2 = await openApp(browser, { 'wizard-save.js': plant(sv, "? rrWantEraOf(_wLeadRow) : '';", "? '' : '';", 'wizard Want without its line') });
  const R2 = await scenario(P2.pg); await P2.ctx.close();
  ok('P2  the wizard Want without its line turns L2a red', (R2.L2 || {}).era !== 'atlas_ho', JSON.stringify(R2.L2));
  const P3 = await openApp(browser, { 'app.js': plant(app, "    if (e && _isLoadableEra(e)) set[e] = 1;\n  });\n  var out", "  });\n  var out", 'Wants left out of _ownedEraKeys') });
  const R3 = await scenario(P3.pg); await P3.ctx.close();
  ok('P3  Wants left out of the lines to load turns L4a red', JSON.stringify((R3.L4 || {}).keys) !== JSON.stringify(['atlas_ho']), JSON.stringify(R3.L4));
  const P4 = await openApp(browser, { 'app.js': plant(app, "    if (pg && pg.classList && pg.classList.contains('active') && typeof buildUpgradePage === 'function') buildUpgradePage();", "", 'no redraw') });
  const R4 = await scenario(P4.pg); await P4.ctx.close();
  ok('P4  no redraw turns L6a red', !((R4.L6 || {}).on === 1), JSON.stringify(R4.L6));
  const P5 = await openApp(browser, { 'wizard-save.js': plant(sv, sv.slice(sv.indexOf("      var _wOptKey = `${itemNum}|${variation}`"), sv.indexOf("      });\n    }\n\n    // Rebuild UI immediately") + 9),
    "      state.wantData[`${itemNum}|${variation}`] = {\n        row: _wuLastApRow || 0, itemNum, variation,   // v0.9.1196\n        priority: d.priority || 'Medium',\n        expectedPrice: d.expectedPrice || '',\n        notes: d.notes || '',\n      };\n", 'the old optimistic entry (replaced whole)') });
  const R5 = await scenario(P5.pg); await P5.ctx.close();
  ok("P5  the OLD optimistic entry (replaced whole, the last row number) turns L2e red", (R5.errs || []).length === 0 && R5.L2e && R5.L2e.row === 42 && !R5.L2e.era, JSON.stringify(R5.L2e));
  const P6 = await openApp(browser, { 'wizard-save.js': plant(sv, "            Object.assign(existing, { priority: _wPriority,", "            Object.assign({}, { priority: _wPriority,", 'the existing Want in memory not updated') });
  const R6 = await scenario(P6.pg); await P6.ctx.close();
  ok('P6  the existing Want in memory not updated turns L3c red', (R6.errs || []).length === 0 && R6.L3 && R6.L3.memNow !== 'Low|new note|25|12', JSON.stringify(R6.L3));
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + e.message); process.exit(1); });
