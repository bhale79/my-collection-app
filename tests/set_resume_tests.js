#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// A SET PART-WAY THROUGH SURVIVES THE APP STARTING OVER — setresume, 2026-12-21   (real Chromium, the REAL app)
//
// addresume (v0.9.2235, customer Ralph's report #85) offered back a single item
// but not a set with pieces already saved. [stated] Brad 2026-12-21 18:30 ET
// "Yes" (to "Do you want me to add the set part next?").
//
// The page is RELOADED in the middle of a set; the Google Sheet stand-in keeps
// its rows across the reload, and the app's own loader reads them back. Pieces
// are saved by the REAL saveWizardItem, the set by the REAL saveSet.
//   A  piece 2 half done → restart → "piece 2 of 4" → same step, same answers;
//      finishing gives exactly 4 pieces in one group and ONE My Sets row
//   B  the page dies between "piece saved" and the next piece: that piece is
//      found on the sheet and passed over, never saved twice; Cancel still
//      takes back every piece the walk added
//   C  the set was already saved: said, nothing opens, no second My Sets row
//   D  the sheet cannot be read: said, nothing opens, the set stays kept
//   E  Stop here: the saved pieces stay, nothing is deleted
//   F  a set just begun (no pieces saved) comes back
//   G  "use the one I have" still joins the right copy after the restart
//   H  "add them all at once" cut short goes on from the first piece missing
//   I  a save's lock caught in the kept add does not block the next save
//   J  a single item already on the sheet is not offered to be saved again
//   K  a piece whose inventory number was changed by the send queue is not
//      mistaken for a new piece (three identical cars)
//   P  planted offenders
// ═════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  set_resume_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
const SRC = f => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail))); cond ? pass++ : fail++; }
function plant(src, from, to, label) {
  if (src.indexOf(from) < 0) throw new Error('planted offender "' + label + '" no longer matches the source — update the test');
  return src.split(from).join(to);
}
async function open(browser, planted) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 900 }, hasTouch: true });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await ctx.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    const name = Object.keys(planted || {}).find(k => u.split('?')[0].endsWith('/' + k));
    if (name) return r.fulfill({ body: planted[name], contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  return { ctx, pg, errs };
}
// the app, started (again). The sheet stand-in lives in localStorage ('t_sheet').
async function boot(pg, seed) {
  await pg.waitForTimeout(600);
  await pg.evaluate(async (seed) => {
    const load = () => JSON.parse(localStorage.getItem('t_sheet') || '{"coll":[],"sets":[]}');
    const keep = (s) => localStorage.setItem('t_sheet', JSON.stringify(s));
    window.__sheet = load; window.__keepSheet = keep;
    window.__toasts = []; window.__deleted = []; window.__down = false;
    window.sheetsAppend = async (id, range, rows) => {
      const s = load(), k = /My Sets/.test(range) ? 'sets' : 'coll';
      s[k].push(rows[0].map(v => typeof v === 'string' ? v.replace(/^'/, '') : v)); keep(s); return s[k].length + 2;
    };
    window.sheetsBatchGet = async (id, ranges) => {
      if (window.__down) throw new Error('no answer (test)');
      const s = load();
      return { valueRanges: ranges.map(r => ({ range: r, values: /^'?My Sets/.test(r) ? s.sets : (r.indexOf(PERSONAL_TAB) === 0 ? s.coll : []) })) };
    };
    window.sheetsGet = async (id, r) => { if (window.__down) throw new Error('no answer (test)'); return (await window.sheetsBatchGet(id, [r])).valueRanges[0]; };
    window.sheetsDeleteRow = async (id, tab, row) => { const s = load(); const g = s.coll.splice(row - 3, 1)[0]; keep(s); window.__deleted.push(g && g[0]); return row; };
    window.rrVerifiedRowUpdate = async (id, tab, row, range, vals) => {
      if (tab === PERSONAL_TAB && range.indexOf('!' + personalColLetter('groupId')) > 0) { const s = load(); s.coll[row - 3][PERSONAL_FIELD_INDEX.groupId] = vals[0][0]; keep(s); }
      return true;
    };
    window.rrRowStillIs = async () => true; window.rrWhereIsRow = async (sid, tab, row) => ({ ok: true, row: row });
    window.driveEnsureSetup = async () => {}; window.driveEnsureItemFolder = async n => 'FOLDER-' + n; window.driveUploadPhoto = async () => ({});
    window.rrDiscardAddUploads = async () => {};
    window.buildDashboard = () => {}; window.renderBrowse = () => {}; window.rrMaybeShowAddHelp = () => {};
    window.showToast = m => { window.__toasts.push(String(m)); };
    window.rrOutboxCount = () => 0;
    const mk = (n, t, y) => ({ itemNum: n, variation: '', itemType: t, _era: 'pw', _tab: 'Lionel PW - Items', yearProd: y, description: t + ' ' + n, roadName: 'Pennsylvania', manufacturer: 'Lionel' });
    state.masterData = [mk('2332', 'Electric', '1947'), mk('2625', 'Passenger Car', '1947'), mk('6464-1', 'Boxcar', '1953')];
    _rebuildMasterIndex();
    state.setData = [{ setNum: '2124W', setName: 'Passenger Set', year: '1947', gauge: 'O', items: ['2332', '2625', '2625', '2625'], alts: [], notes: '', _era: 'pw' }];
    state.isData = {}; state.mySetsData = {}; state.wantData = {}; state.upgradeData = {}; state.forSaleData = {}; state.soldData = {};
    state.personalSheetId = 'SHEET'; _currentEra = 'all';
    state.user = { name: 'Tester', email: 'ralph@example.com' };
    if (seed) {
      const row = o => { const r = PERSONAL_SCHEMA.map(() => ''); Object.keys(o).forEach(k => { r[PERSONAL_FIELD_INDEX[k]] = o[k]; }); return r; };
      const s = load(); seed.forEach(o => s.coll.push(row(o))); keep(s);
    }
    state.personalData = {};
    await _loadPersonalFromSheets('SHEET');
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
  }, seed || null);
}
// a catalog set, begun: the walk opens on its first piece
const begin = (pg, extra) => pg.evaluate(async (extra) => {
  _buildWizardModal(); document.getElementById('wizard-modal').classList.add('open');
  wizard = { step: 0, tab: 'set', steps: getSteps('set'), matchedItem: null, data: Object.assign({
    tab: 'set', _returnPage: 'browse', _resolvedSet: { setNum: '2124W', setName: 'Passenger Set', year: '1947', items: ['2332', '2625', '2625', '2625'], alts: [], _era: 'pw' },
    _setFinalItems: ['2332', '2625', '2625', '2625'], _setGroupId: 'SET-2124W-1', _setItemIndex: 0, _setItemsSaved: [], _setAddedKeys: [], _setAdopted: [],
    _setEntryMode: 'full', _setCondition: 7, _setWorth: '100' }, extra || {}) };
  launchSetItemWizard();
  await new Promise(r => setTimeout(r, 60));
}, extra || null);
const savePiece = (pg) => pg.evaluate(async () => {
  const was = wizard.data._setItemIndex || 0;
  Object.assign(wizard.data, { allOriginal: 'Yes', hasBox: 'No' });
  await saveWizardItem();
  for (let i = 0; i < 60 && (wizard.data._setItemIndex || 0) === was; i++) await new Promise(r => setTimeout(r, 25));
  await new Promise(r => setTimeout(r, 60));
  return wizard.data._setItemIndex;
});
async function restart(pg) { await pg.reload({ waitUntil: 'domcontentloaded' }); await boot(pg); }
async function waitAsk(pg, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const t = await pg.evaluate(() => { const y = document.getElementById('_ac-yes'); return y ? y.parentNode.parentNode.textContent : null; });
    if (t) return t;
    await pg.waitForTimeout(200);
  }
  return null;
}
async function answer(pg, id) { await pg.evaluate(i => document.getElementById(i).click(), id); await pg.waitForTimeout(900); }
const now = (pg) => pg.evaluate(() => {
  const F = PERSONAL_FIELD_INDEX, s = window.__sheet(), m = document.getElementById('wizard-modal');
  return { open: !!m && m.classList.contains('open'), tab: wizard && wizard.tab, step: wizard && wizard.steps && (wizard.steps[wizard.step] || {}).id,
    num: wizard && wizard.data && wizard.data.itemNum, idx: wizard && wizard.data && wizard.data._setItemIndex, notes: wizard && wizard.data && wizard.data.notes,
    saved: ((wizard && wizard.data && wizard.data._setItemsSaved) || []).join(','), used: ((wizard && wizard.data && wizard.data._setUsedOwned) || []).join(','),
    rows: s.coll.map(r => r[F.itemNum] + '@' + r[F.groupId]), ids: s.coll.map(r => String(r[F.inventoryId])), sets: s.sets.length,
    kept: !!localStorage.getItem('rr_add_draft'), toasts: window.__toasts.slice(), deleted: window.__deleted.slice() };
});
const pieces = (n) => n.rows.filter(r => /@SET-2124W-1$/.test(r)).map(r => r.split('@')[0]).join(',');
async function finishSet(pg) {
  await pg.evaluate(async () => { Object.assign(wizard.data, { set_hasBox: 'No' }); await saveSet(); await new Promise(r => setTimeout(r, 100)); });
}
// piece 2 is saved, but the page dies before the kept add moves on
async function diesAfterSave(pg) {
  await savePiece(pg);
  const before = await pg.evaluate(() => localStorage.getItem('rr_add_draft'));
  await savePiece(pg);
  await pg.evaluate(k => localStorage.setItem('rr_add_draft', k), before);
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  {
    const { ctx, pg, errs } = await open(browser);
    await boot(pg); await begin(pg);
    await savePiece(pg);
    const step = await pg.evaluate(() => {
      wizard.data.notes = 'window cracked'; wizard.data.condition = 5;
      const i = wizard.steps.findIndex(s => s && /photo/i.test(s.id || '')); if (i > 0) wizard.step = i;
      renderWizardStep(); return wizard.steps[wizard.step].id;
    });
    await restart(pg);
    const ask = await waitAsk(pg, 9000);
    T('A1  after the restart the app asks to finish set 2124W, piece 2 of 4', !!ask && /set 2124W/.test(ask) && /piece 2 of 4/.test(ask) && /Stop here/.test(ask), ask);
    await answer(pg, '_ac-yes');
    let n = await now(pg);
    T('A2  Finish it opens piece 2 on the same step with its answers', n.open && n.tab === 'collection' && n.num === '2625' && n.idx === 1 && n.step === step && n.notes === 'window cracked' && n.saved.split(',').length === 1, { step, n });
    await savePiece(pg); await savePiece(pg); await savePiece(pg);
    n = await now(pg);
    T('A3  after the last piece the set\'s own steps follow', n.tab === 'set' && n.idx === 4, n);
    await finishSet(pg);
    n = await now(pg);
    T('A4  exactly four pieces in one group and ONE My Sets row', pieces(n) === '2332,2625,2625,2625' && new Set(n.ids).size === 4 && n.sets === 1, n);
    T('A5  the kept set is gone and there are no page errors', !n.kept && !n.open && errs.length === 0, { n, errs });
    await ctx.close();
  }
  async function between(planted) {
    const { ctx, pg } = await open(browser, planted);
    await boot(pg); await begin(pg);
    await diesAfterSave(pg);
    await restart(pg);
    await waitAsk(pg, 9000); await answer(pg, '_ac-yes');
    const mid = await now(pg);
    return { ctx, pg, mid };
  }
  {
    const { ctx, pg, mid } = await between();
    T('B1  a piece saved as the page closed is passed over: the walk is on piece 3', mid.open && mid.idx === 2 && mid.saved.split(',').length === 2 && mid.num === '2625', mid);
    T('B2  … and the app says which piece that was', mid.toasts.some(t => /Already saved/.test(t) && /2625/.test(t)), mid.toasts);
    await savePiece(pg); await savePiece(pg); await finishSet(pg);
    const n = await now(pg);
    T('B3  the finished set has four pieces, not five', pieces(n) === '2332,2625,2625,2625' && n.sets === 1, n);
    await ctx.close();
  }
  {
    const { ctx, pg } = await between();
    await pg.evaluate(async () => {
      closeWizard(); await new Promise(r => setTimeout(r, 80));
      const b = document.getElementById('set-cancel-confirm'); window.__cancelText = b ? b.closest('.rr-card').textContent : '';
      if (b) b.click(); await new Promise(r => setTimeout(r, 500));
    });
    const n = await now(pg), t = await pg.evaluate(() => window.__cancelText);
    T('B4  Cancel afterwards counts and removes both pieces the walk added', /All 2 items/.test(t) && pieces(n) === '' && n.deleted.length === 2 && !n.kept, { t, n });
    await ctx.close();
  }
  {
    const { ctx, pg } = await open(browser);
    await boot(pg); await begin(pg);
    for (let i = 0; i < 4; i++) await savePiece(pg);
    const k = await pg.evaluate(() => localStorage.getItem('rr_add_draft'));
    await finishSet(pg);
    await pg.evaluate(k => localStorage.setItem('rr_add_draft', k), k);
    await restart(pg);
    const ask = await waitAsk(pg, 9000);
    T('C1  every piece in: the question says only the set\'s last questions are left', !!ask && /last questions/.test(ask), ask);
    await answer(pg, '_ac-yes');
    const n = await now(pg);
    T('C2  the set was already saved: said, nothing opens, no second My Sets row', !n.open && n.sets === 1 && !n.kept && n.toasts.some(t => /already saved/.test(t)), n);
    await ctx.close();
  }
  {
    const { ctx, pg } = await open(browser);
    await boot(pg); await begin(pg); await savePiece(pg);
    await restart(pg);
    await waitAsk(pg, 9000);
    await pg.evaluate(() => { window.__down = true; });
    await answer(pg, '_ac-yes');
    const n = await now(pg);
    T('D1  the sheet cannot be read: said, nothing opens, the set stays kept', !n.open && n.kept && n.toasts.some(t => /couldn.t be checked/.test(t)), n);
    const held = await pg.evaluate(async () => { await openWizard('collection'); Object.assign(wizard.data, { itemNum: '6464-1' }); renderWizardStep(); _doCloseWizard(); const r = localStorage.getItem('rr_add_draft'); return r && JSON.parse(r).data._setGroupId; });
    T('D2  … and another add begun meanwhile does not replace it', held === 'SET-2124W-1', held);
    await ctx.close();
  }
  {
    const { ctx, pg } = await open(browser);
    await boot(pg); await begin(pg); await savePiece(pg); await savePiece(pg);
    await restart(pg);
    await waitAsk(pg, 9000); await answer(pg, '_ac-no');
    const n = await now(pg);
    T('E1  Stop here: the two saved pieces stay, nothing is deleted, the kept set is gone', pieces(n) === '2332,2625' && n.deleted.length === 0 && !n.kept && !n.open, n);
    await ctx.close();
  }
  {
    const { ctx, pg } = await open(browser);
    await boot(pg);
    await pg.evaluate(async () => { await openWizard('set'); Object.assign(wizard.data, { _enteredNums: ['2332', '2625'] }); renderWizardStep(); });
    await restart(pg);
    const ask = await waitAsk(pg, 9000);
    if (ask) await answer(pg, '_ac-yes');
    const n = await now(pg), e = await pg.evaluate(() => (wizard.data._enteredNums || []).join(','));
    T('F1  a set just begun comes back with the numbers entered', !!ask && /Throw it away/.test(ask) && n.open && n.tab === 'set' && e === '2332,2625', { ask, n, e });
    await ctx.close();
  }
  async function usedOwned(planted) {
    const { ctx, pg } = await open(browser, planted);
    await boot(pg, [{ itemNum: '2332', inventoryId: '100', condition: '8', era: 'pw', manufacturer: 'Lionel' }]);
    await begin(pg);
    await pg.evaluate(async () => {
      document.querySelector('#rr-set-owned-ask button[data-use]').click();
      for (let i = 0; i < 40 && wizard.data._setItemIndex !== 1; i++) await new Promise(r => setTimeout(r, 25));
      await new Promise(r => setTimeout(r, 80));
      // the remembered name of that copy is an old one (a store key is not an identity)
      const k = JSON.parse(localStorage.getItem('rr_add_draft')); k.data._setUsedOwned = ['2332||3']; k.setUsed[0].key = '2332||3';
      localStorage.setItem('rr_add_draft', JSON.stringify(k));
    });
    await restart(pg);
    await waitAsk(pg, 9000); await answer(pg, '_ac-yes');
    for (let i = 0; i < 3; i++) await savePiece(pg);
    await finishSet(pg);
    const n = await now(pg); await ctx.close(); return n;
  }
  {
    const n = await usedOwned();
    T('G1  "use the one I have" joins the set after the restart — one 2332, not two', pieces(n) === '2332,2625,2625,2625' && n.sets === 1, n);
  }
  {
    const { ctx, pg } = await open(browser);
    await boot(pg);
    const k = await pg.evaluate(async () => {
      _buildWizardModal(); document.getElementById('wizard-modal').classList.add('open');
      wizard = { step: 0, tab: 'set', steps: getSteps('set'), matchedItem: null, data: { tab: 'set', _returnPage: 'browse',
        _resolvedSet: { setNum: '2124W', setName: 'Passenger Set', year: '1947', items: ['2332', '2625', '2625', '2625'], alts: [], _era: 'pw' },
        _setFinalItems: ['2332', '2625', '2625', '2625'], _setGroupId: 'SET-2124W-1', _setItemIndex: 0, _setItemsSaved: [], _setAddedKeys: [], _setAdopted: [] } };
      wizard.step = wizard.steps.findIndex(s => s.id === 'set_entryMode');
      renderWizardStep();
      const k = localStorage.getItem('rr_add_draft');
      const real = window.sheetsAppend; let c = 0;
      window.sheetsAppend = async function () { if (++c > 2) return new Promise(() => {}); return real.apply(this, arguments); };   // the page dies during the third piece
      _quickEntrySaveSet(6, '250', {});
      await new Promise(r => setTimeout(r, 300));
      return k;
    });
    T('H0  the set is kept at the "how do you want to add" step', !!k, k);
    await pg.evaluate(k => localStorage.setItem('rr_add_draft', k), k);
    await restart(pg);
    await waitAsk(pg, 9000); await answer(pg, '_ac-yes');
    let n = await now(pg);
    T('H1  "all at once" cut short after two: goes on at piece 3', n.open && n.idx === 2 && n.num === '2625', n);
    await savePiece(pg); await savePiece(pg); await finishSet(pg);
    n = await now(pg);
    const worth = await pg.evaluate(() => String(window.__sheet().sets[0][4]));
    T('H2  … four pieces, one set, the worth entered is kept', pieces(n) === '2332,2625,2625,2625' && n.sets === 1 && worth === '250', { n, worth });
    await ctx.close();
  }
  async function locked(planted) {
    const { ctx, pg } = await open(browser, planted);
    await boot(pg); await begin(pg); await savePiece(pg);
    await pg.evaluate(() => { wizard.data._wizSaveLock = true; rrAddDraftSave(); });
    await restart(pg);
    await waitAsk(pg, 9000); await answer(pg, '_ac-yes');
    await savePiece(pg);
    const n = await now(pg); await ctx.close(); return n;
  }
  {
    const n = await locked();
    T('I1  a lock kept from a save that never finished does not block Save', pieces(n) === '2332,2625', n);
  }
  {
    const { ctx, pg } = await open(browser);
    await boot(pg);
    await pg.evaluate(async () => {
      await openWizard('collection'); Object.assign(wizard.data, { itemNum: '6464-1', condition: 7, _photoInventoryId: '31' });
      wizard.step = 2; renderWizardStep();
      const r = PERSONAL_SCHEMA.map(() => ''); r[PERSONAL_FIELD_INDEX.itemNum] = '6464-1'; r[PERSONAL_FIELD_INDEX.inventoryId] = '31';
      const s = window.__sheet(); s.coll.push(r); window.__keepSheet(s);
    });
    await restart(pg);
    await waitAsk(pg, 9000); await answer(pg, '_ac-yes');
    const n = await now(pg);
    T('J1  a single item already on the sheet: said, not opened to be saved twice', !n.open && !n.kept && n.toasts.some(t => /6464-1 was already saved/.test(t)), n);
    await ctx.close();
  }
  {
    const { ctx, pg } = await open(browser);
    await boot(pg); await begin(pg); await savePiece(pg); await savePiece(pg);
    await pg.evaluate(() => { const s = window.__sheet(); s.coll[1][PERSONAL_FIELD_INDEX.inventoryId] = '900'; window.__keepSheet(s); });
    await restart(pg);
    await waitAsk(pg, 9000); await answer(pg, '_ac-yes');
    const n = await now(pg);
    T('K1  a saved car whose inventory number was changed is not counted as a third', n.open && n.idx === 2 && n.saved.split(',').length === 2, n);
    await ctx.close();
  }

  console.log('== P · planted offenders ==');
  {
    const w = plant(SRC('wizard.js'), 'caught = rrAddDraftSetCatchUp(d, rec, sheet.rows);', 'caught = [];', 'the catch-up');
    const { ctx, pg, mid } = await between({ 'wizard.js': w });
    for (let i = mid.idx; i < 4; i++) await savePiece(pg);
    await finishSet(pg);
    const n = await now(pg);
    T('P1  without the look at the sheet the set ends with five pieces (B3 turns red)', pieces(n).split(',').length === 5, n);
    await ctx.close();
  }
  {
    const w = plant(SRC('wizard.js'), 'return same(u.key) ? u.key : (Object.keys(all).find(same) || \'\');', 'return u.key;', 'the copy by identity');
    const n = await usedOwned({ 'wizard.js': w });
    T('P2  trusting the old store key leaves the 2332 out of its set (G1 turns red)', pieces(n) === '2625,2625,2625', n);
  }
  {
    const w = plant(SRC('wizard.js'), 'delete d._wizSaveLock; ', '', 'the lock let go');
    const n = await locked({ 'wizard.js': w });
    T('P3  a lock carried over blocks Save (I1 turns red)', pieces(n) === '2332', n);
  }
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILED'); process.exit(1); }
  console.log('ALL PASS');
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
