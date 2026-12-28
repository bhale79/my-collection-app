#!/usr/bin/env node
// ══════════════════════════════════════════════════════════════════════════
// INSTRUCTION SHEET YES / NO — a plain answer again (isyesno)   (real Chromium, the REAL app)
//
// Customer Tony (cygvan), 2026-12-01 07:16: (a) "I can no longer just say Yes —
// the line shows No with an 'Add instruction sheet' button"; (b) choosing Yes
// while adding an item (or his Preferences default of Yes) still ends up No;
// (c) the "Add instruction sheet" steps will not save without an Est. Worth.
// [stated] Brad 09:20 CT "Yes" to building the three fixes.
// PLAN_2026-12-01_TONY_THREE_FIXES.md.
//
// (b) REPRODUCED FIRST (R0 below runs the live rule on Tony's steps): the Add
// screen saved its Yes as a {num}-IS piece with NO group — a group was minted
// for a box only — and since 2026-11-29 a piece counts for its item only inside
// a group, so the item read No.
//
// Owner: app.js PERSONAL_SCHEMA hasIS ("Has Instruction Sheet", the END column);
// app-collection.js rrCopyHasIS (THE answer: the plain Yes, or a record) and
// rrCopyISRecord (a sheet ENTERED as its own record); the Update Info line;
// wizard-save.js (the group for a sheet piece, the column on the item's row);
// wizard.js (a finished copy's own answer; Est. Worth optional on sheet steps).
//
//   Y  the Add screen: Yes → the item reads Yes (column + a grouped -IS piece);
//      No → No; the Preferences default Yes → Yes
//   U  the Update Info box: a plain Yes / No that saves to the copy's own row;
//      a sheet record shows Yes and its help, no choice to contradict it
//   L  a loose -IS piece saved before this fix counts for the ONLY copy of its
//      number — never borrowed by a second copy
//   A  Add a Piece still offers the sheet when the answer is a plain Yes
//   E  the sheet steps move on with Est. Worth blank; other types keep their rule
//   F  finishing a copy (Quick Entry) starts from its own saved Yes
//   P  planted offenders
// ══════════════════════════════════════════════════════════════════════════
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  is_yes_no_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function ok(n, cond, extra) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (extra == null ? '' : String(extra)).slice(0, 700))); cond ? pass++ : fail++; }

async function scenario(pg) {
  return pg.evaluate(async () => {
    const R = {};
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const F = PERSONAL_FIELD_INDEX;
    const mk = (n, t) => ({ itemNum: n, variation: '', itemType: t, _era: 'pw', _tab: 'Lionel PW - Items', yearProd: '1953', description: t + ' ' + n, roadName: '', rowId: 'RID-' + n });
    const reset = () => {
      state.masterData = [mk('6464-1', 'Boxcar'), mk('2343', 'Diesel'), mk('6457', 'Caboose'), mk('726', 'Steam'), mk('3656', 'Accessory')];
      _rebuildMasterIndex();
      state.personalData = {}; state.isData = {}; state.forSaleData = {}; state.wantData = {}; state.upgradeData = {}; state.soldData = {};
      state.personalSheetId = 'SHEET';
      try { localStorage.removeItem('lv_inv_hwm'); localStorage.removeItem('lv_def_hasIS'); } catch (e) {}
    };
    const calls = [];
    window.sheetsAppend = async (id, range, rows) => { calls.push({ range: String(range), rows: rows.map(r => r.slice()) }); return 200 + calls.length; };
    window.rrVerifiedRowUpdate = async () => true; window.rrRowStillIs = async () => true;
    window.rrWhereIsRow = async (sid, tab, row) => ({ ok: true, row: row });
    window.driveEnsureSetup = async () => {}; window.driveEnsureItemFolder = async (n) => 'F-' + n; window.driveUploadPhoto = async () => ({});
    window.buildDashboard = () => {}; window.renderBrowse = () => {}; window.loadPersonalData = async () => {};
    window.showToast = (m) => { R.toasts = (R.toasts || []).concat([String(m)]); };
    window.rrMaybeShowAddHelp = () => {};
    window._writes = [];
    window._healPdRow = async function () {}; window._cachePersonalData = function () {};
    window.rrPersonalSafeWrite = async function (pd, newRow, base, o) { window._writes.push(newRow.slice()); if (o && o.out) o.out.row = newRow; return true; };
    const au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    _currentEra = 'all';
    const add = async (num, extra) => {
      try { if (window.wizard && wizard.steps) { wizard.data._saveComplete = true; closeWizard(); } } catch (e) {}
      openWizard('collection'); await sleep(60);
      Object.assign(wizard.data, { itemNum: num, variation: '', condition: 8, allOriginal: 'Yes', hasBox: 'No', _itemGrouping: 'single',
        tenderMatch: 'none', setMatch: '', priceItem: '10', userEstWorth: '20', datePurchased: '2026-12-01' }, extra || {});
      wizard.matchedItem = findMaster(num, '', { era: 'pw' });
    };
    const owned = (num) => Object.values(state.personalData).filter(p => p && String(p.itemNum) === num);
    const col = (row) => String(row[F.hasIS] == null ? '' : row[F.hasIS]);
    const mainRow = (num) => { for (const c of calls) for (const r of c.rows) if (String(r[F.itemNum]).replace(/^'/, '') === num) return r; return null; };

    // ── Y1 — Add screen Yes, no box (Tony's steps) ──
    reset(); calls.length = 0;
    await add('6464-1', { hasIS: 'Yes' });
    await saveWizardItem(); await sleep(80);
    const m1 = owned('6464-1')[0], s1 = owned('6464-1-IS')[0];
    R.y1 = { has: rrCopyHasIS(m1), col: mainRow('6464-1') ? col(mainRow('6464-1')) : 'NO ROW', piece: !!s1,
      sameGroup: !!(m1 && s1 && m1.groupId && m1.groupId === s1.groupId), rec: rrCopyISRecord(m1) };
    // ── Y2 — Add screen No ──
    reset(); calls.length = 0;
    await add('2343', { hasIS: 'No' });
    await saveWizardItem(); await sleep(80);
    const m2 = owned('2343')[0];
    R.y2 = { has: rrCopyHasIS(m2), col: mainRow('2343') ? col(mainRow('2343')) : 'NO ROW', piece: owned('2343-IS').length };
    // ── Y3 — the Preferences default Yes, through the conditions screen ──
    reset(); calls.length = 0;
    localStorage.setItem('lv_def_hasIS', 'Yes');
    await add('6457', {});
    delete wizard.data.hasIS;
    const ci = wizard.steps.findIndex(s => s.type === 'conditionDetails');
    if (ci >= 0) { wizard.step = ci; renderWizardStep(); await sleep(150); }
    R.y3pre = wizard.data.hasIS || '';
    await saveWizardItem(); await sleep(80);
    R.y3 = { stepFound: ci >= 0, has: rrCopyHasIS(owned('6457')[0]), col: mainRow('6457') ? col(mainRow('6457')) : 'NO ROW' };
    localStorage.removeItem('lv_def_hasIS');

    // ── Y4 — a second copy of a number whose FIRST copy has a sheet piece borrows nothing ──
    reset(); calls.length = 0;
    const pdA = (inv, n, x) => Object.assign({ owned: true, itemNum: n, variation: '', era: 'pw', manufacturer: 'Lionel', inventoryId: String(inv), row: inv + 1, condition: '7' }, x || {});
    state.personalData = { '501': pdA(501, '6464-1', { groupId: 'GA' }), '502': pdA(502, '6464-1-IS', { groupId: 'GA', matchedTo: '6464-1' }) };
    try { localStorage.setItem('lv_inv_hwm', '600'); } catch (e) {}
    await add('6464-1', {});
    delete wizard.data.hasIS;
    const ci4 = wizard.steps.findIndex(s => s.type === 'conditionDetails');
    if (ci4 >= 0) { wizard.step = ci4; renderWizardStep(); await sleep(150); }
    R.y4pre = wizard.data.hasIS || '';
    await saveWizardItem(); await sleep(80);
    const newCopy = Object.values(state.personalData).find(p => p && p.itemNum === '6464-1' && p.inventoryId !== '501');
    const rowsOf = []; calls.forEach(c => c.rows.forEach(r => { if (String(r[F.itemNum]).replace(/^'/, '') === '6464-1') rowsOf.push(r); }));
    R.y4 = { pre: R.y4pre, col: rowsOf[0] ? col(rowsOf[0]) : 'NO ROW', has: newCopy ? rrCopyHasIS(newCopy) : 'NO COPY', group: newCopy ? (newCopy.groupId || '') : 'NO COPY',
      first: rrCopyHasIS(state.personalData['501']), pieces: Object.values(state.personalData).filter(p => p && p.itemNum === '6464-1-IS').length };

    // ── Y5 — that second copy answered Yes: its own Yes, no twin piece, no empty group ──
    reset(); calls.length = 0;
    state.personalData = { '511': pdA(511, '6464-1', { groupId: 'GB' }), '512': pdA(512, '6464-1-IS', { groupId: 'GB', matchedTo: '6464-1' }) };
    try { localStorage.setItem('lv_inv_hwm', '700'); } catch (e) {}
    await add('6464-1', { hasIS: 'Yes' });
    await saveWizardItem(); await sleep(80);
    const nc5 = Object.values(state.personalData).find(p => p && p.itemNum === '6464-1' && p.inventoryId !== '511');
    const r5 = []; calls.forEach(c => c.rows.forEach(r => { if (String(r[F.itemNum]).replace(/^'/, '') === '6464-1') r5.push(r); }));
    R.y5 = { col: r5[0] ? col(r5[0]) : 'NO ROW', has: nc5 ? rrCopyHasIS(nc5) : 'NO COPY', group: nc5 ? (nc5.groupId || '') : 'NO COPY',
      pieces: Object.values(state.personalData).filter(p => p && p.itemNum === '6464-1-IS').length };

    // ── X — the full export says what the app shows ──
    reset();
    state.personalData = { '601': pdA(601, '2343', { groupId: 'GX' }), '602': pdA(602, '2343-IS', { groupId: 'GX', matchedTo: '2343' }), '603': pdA(603, '726', { hasIS: 'No' }), '604': pdA(604, '6457', { hasIS: 'Yes' }) };
    try {
      const T = rrFullExportTable([state.personalData['601'], state.personalData['603'], state.personalData['604']]);
      const hi = T.heads.indexOf('Has Instruction Sheet'), ni = T.heads.indexOf('Item Number');
      const by = {}; T.rows.forEach(r => { by[String(r[ni]).replace(/^'/, '')] = r[hi]; });
      R.x1 = { hi, ni, cells: [by['2343'], by['726'], by['6457']] };
    } catch (e) { R.x1 = { err: String(e.message || e) }; }

    // ── U — the Update Info box ──
    reset();
    const pd = (inv, n, x) => Object.assign({ owned: true, itemNum: n, variation: '', era: 'pw', manufacturer: 'Lionel', inventoryId: String(inv), row: inv + 1, condition: '7' }, x || {});
    state.personalData = { '101': pd(101, '726'), '102': pd(102, '2343', { groupId: 'G1' }), '103': pd(103, '2343-IS', { groupId: 'G1', matchedTo: '2343' }) };
    const lineOf = () => {
      const row = document.querySelector('#item-panel-overlay [data-rr-panel-sheet]');
      if (!row) return { there: false };
      const sel = row.querySelector('select');
      return { there: true, flag: row.getAttribute('data-rr-panel-sheet'), sel: !!sel, value: sel ? sel.value : null,
        text: sel ? '' : ((row.children[1] && row.children[1].querySelector('span')) || {}).textContent || '', help: /delete it there/.test(row.textContent),
        addBtn: !!row.querySelector('#panel-add-sheet') };
    };
    const closePanel = () => { const o = document.getElementById('item-panel-overlay'); if (o) o.remove(); };
    const saveBtn = () => Array.from(document.querySelectorAll('#item-panel-overlay button')).find(x => /Save All Changes/.test(x.textContent));
    showItemPanel(state.masterData.findIndex(m => m.itemNum === '726'), '101', 'edit'); await sleep(150);
    R.u1 = lineOf();                                     // no record, no answer → a No choice + Add button
    const sel = document.querySelector('#panel-inp-hasIS');
    if (sel) { sel.value = 'Yes'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    window._writes = [];
    const b1 = saveBtn(); if (b1) b1.click(); await sleep(450);
    R.u2 = { writes: window._writes.length, cell: window._writes[0] ? col(window._writes[0]) : null, live: state.personalData['101'].hasIS || '', has: rrCopyHasIS(state.personalData['101']) };
    closePanel();
    showItemPanel(state.masterData.findIndex(m => m.itemNum === '726'), '101', 'edit'); await sleep(150);
    R.u3 = lineOf();                                     // reopened: the choice shows Yes
    const sel2 = document.querySelector('#panel-inp-hasIS');
    if (sel2) { sel2.value = 'No'; sel2.dispatchEvent(new Event('change', { bubbles: true })); }
    window._writes = [];
    const b2 = saveBtn(); if (b2) b2.click(); await sleep(450);
    R.u4 = { cell: window._writes[0] ? col(window._writes[0]) : null, has: rrCopyHasIS(state.personalData['101']) };
    closePanel();
    showItemPanel(state.masterData.findIndex(m => m.itemNum === '2343'), '102', 'edit'); await sleep(150);
    R.u5 = lineOf();                                     // a record (grouped -IS piece) → Yes + help, no choice
    closePanel();
    // the item page line asks the same answer
    state.personalData['101'].hasIS = 'Yes';
    R.u6 = rrCopyHasIS(state.personalData['101']);

    // ── L — a loose -IS piece saved before this fix ──
    reset();
    state.personalData = { '201': pd(201, '3656'), '202': pd(202, '3656-IS', { matchedTo: '3656' }) };
    R.l1 = rrCopyHasIS(state.personalData['201']);
    state.personalData['203'] = pd(203, '3656');
    R.l2 = [rrCopyHasIS(state.personalData['201']), rrCopyHasIS(state.personalData['203'])];

    // ── A — Add a Piece still offers the sheet on a plain Yes ──
    reset();
    state.personalData = { '301': pd(301, '726', { hasIS: 'Yes' }) };
    R.a1 = { has: rrCopyHasIS(state.personalData['301']), offers: rrAddPieceMissing(state.personalData['301']).some(p => p.kind === 'is') };

    // ── E — the sheet steps with Est. Worth blank ──
    reset();
    try { if (window.wizard && wizard.steps) { wizard.data._saveComplete = true; closeWizard(); } } catch (e) {}
    openWizard('instrsheet'); await sleep(80);
    const pi = wizard.steps.findIndex(s => s.id === 'is_photos');
    R.eFound = pi >= 0;
    if (pi >= 0) {
      wizard.step = pi; wizard.data.is_estValue = ''; renderWizardStep(); await sleep(120);
      R.toasts = [];
      await _wizardNextCore(); await sleep(120);
      R.e1 = { moved: wizard.step !== pi, worthToast: (R.toasts || []).some(t => /estimated worth/i.test(t)) };
    }
    // a Catalog (another embedded type) still asks for its worth
    const embedded = (typeof _wizardNextCore === 'function') ? String(_wizardNextCore) : '';
    R.e2 = /\['Science Set','Construction Set','Catalog'\]/.test(embedded);

    // ── F — finishing a copy starts from its own saved Yes ──
    reset();
    state.personalData = { '401': pd(401, '726', { hasIS: 'Yes', quickEntry: true }) };
    try { if (window.wizard && wizard.steps) { wizard.data._saveComplete = true; closeWizard(); } } catch (e) {}
    await add('726', { _existingInventoryId: '401' });
    delete wizard.data.hasIS;
    const ci2 = wizard.steps.findIndex(s => s.type === 'conditionDetails');
    if (ci2 >= 0) { wizard.step = ci2; renderWizardStep(); await sleep(150); }
    R.f1 = wizard.data.hasIS || '';
    try { wizard.data._saveComplete = true; closeWizard(); } catch (e) {}

    // ── F2 — a finished copy's own stored No wins over a preference of Yes ──
    reset();
    state.personalData = { '402': pd(402, '726', { hasIS: 'No', quickEntry: true }) };
    localStorage.setItem('lv_def_hasIS', 'Yes');
    await add('726', { _existingInventoryId: '402' });
    delete wizard.data.hasIS;
    const ci3 = wizard.steps.findIndex(s => s.type === 'conditionDetails');
    if (ci3 >= 0) { wizard.step = ci3; renderWizardStep(); await sleep(150); }
    R.f2 = wizard.data.hasIS || '';
    try { wizard.data._saveComplete = true; closeWizard(); } catch (e) {}
    localStorage.removeItem('lv_def_hasIS');

    // ── T1 — finishing a copy whose sheet is an Instruction Sheets ROW: no twin -IS piece ──
    reset(); calls.length = 0;
    state.personalData = { '403': pd(403, '3656', { quickEntry: true, groupId: 'GT' }) };
    state.isData = { 'r9': { sheetNum: '3656-10', linkedItem: '3656', groupId: 'GT', row: 9 } };
    await add('3656', { _existingInventoryId: '403' });
    delete wizard.data.hasIS;
    const ci5 = wizard.steps.findIndex(s => s.type === 'conditionDetails');
    if (ci5 >= 0) { wizard.step = ci5; renderWizardStep(); await sleep(150); }
    R.t1pre = { has: wizard.data.hasIS || '', existing: !!wizard.data._hasISExisting };
    await saveWizardItem(); await sleep(80);
    const madeIS = []; calls.forEach(c => c.rows.forEach(r => { if (/-IS$/.test(String(r[F.itemNum]).replace(/^'/, ''))) madeIS.push(r[F.itemNum]); }));
    R.t1 = { madeIS: madeIS.length, pieces: Object.values(state.personalData).filter(p => p && /-IS$/.test(String(p.itemNum))).length };

    // ── R — the review page's fallback ──
    reset(); calls.length = 0;
    state.personalData = { '404': pd(404, '6457', { hasIS: 'Yes', quickEntry: true }) };
    await add('6457', { _existingInventoryId: '404' });
    delete wizard.data.hasIS;
    let cf = wizard.steps.findIndex(s => s.id === 'confirm' || s.type === 'confirm');
    if (cf >= 0) { wizard.step = cf; renderWizardStep(); await sleep(150); }
    R.r1 = { found: cf >= 0, has: wizard.data.hasIS || '', flag: !!wizard.data._hasISDefaulted };
    try { wizard.data._saveComplete = true; closeWizard(); } catch (e) {}
    reset(); calls.length = 0;
    await add('2343', {});
    delete wizard.data.hasIS;
    cf = wizard.steps.findIndex(s => s.id === 'confirm' || s.type === 'confirm');
    if (cf >= 0) { wizard.step = cf; renderWizardStep(); await sleep(150); }
    R.r2pre = { has: wizard.data.hasIS || '', flag: !!wizard.data._hasISDefaulted };
    await saveWizardItem(); await sleep(80);
    R.r2 = { col: mainRow('2343') ? col(mainRow('2343')) : 'NO ROW', piece: owned('2343-IS').length };
    // R3 — the fallback No, then Yes picked ON the review page, for a second copy whose first copy owns the piece
    reset(); calls.length = 0;
    state.personalData = { '521': pd(521, '6464-1', { groupId: 'GC' }), '522': pd(522, '6464-1-IS', { groupId: 'GC', matchedTo: '6464-1' }) };
    try { localStorage.setItem('lv_inv_hwm', '800'); } catch (e) {}
    await add('6464-1', {});
    delete wizard.data.hasIS;
    cf = wizard.steps.findIndex(s => s.id === 'confirm' || s.type === 'confirm');
    if (cf >= 0) { wizard.step = cf; renderWizardStep(); await sleep(150); }
    const r3pre = { has: wizard.data.hasIS || '', flag: !!wizard.data._hasISDefaulted };
    _confirmPickOpt('hasIS', 'Yes');
    await saveWizardItem(); await sleep(80);
    const nc3 = Object.values(state.personalData).find(p => p && p.itemNum === '6464-1' && p.inventoryId !== '521');
    const r3rows = []; calls.forEach(c => c.rows.forEach(r => { if (String(r[F.itemNum]).replace(/^'/, '') === '6464-1') r3rows.push(r); }));
    R.r3 = { pre: r3pre, col: r3rows[0] ? col(r3rows[0]) : 'NO ROW', has: nc3 ? rrCopyHasIS(nc3) : 'NO COPY' };
    return R;
  });
}

async function openApp(browser, served) {
  const pg = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url(), base = u.split('?')[0];
    if (!u.startsWith('file://')) return r.abort();
    const name = base.split('/').pop();
    if (served && served[name] != null) return r.fulfill({ body: served[name], contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(900);
  return { pg, errs };
}

const J = (a) => JSON.stringify(a);
const RULES = {
  Y1: ['Add screen Yes with no box → the item reads Yes: its own column says Yes and the -IS piece shares its group (Tony\'s "Yes ends up No")',
       r => r.y1.has === true && r.y1.col === 'Yes' && r.y1.piece && r.y1.sameGroup && r.y1.rec === true],
  Y2: ['Add screen No → No, column No, no piece', r => r.y2.has === false && r.y2.col === 'No' && r.y2.piece === 0],
  Y3: ['the Preferences default Yes → the screen starts Yes and the item reads Yes', r => r.y3.stepFound && r.y3pre === 'Yes' && r.y3.has === true && r.y3.col === 'Yes'],
  Y4: ['a second copy of a number whose first copy has a sheet starts from the preference (No), saves No, borrows nothing, gets no empty group', r => r.y4.pre === 'No' && r.y4.col === 'No' && r.y4.has === false && r.y4.group === '' && r.y4.first === true && r.y4.pieces === 1],
  Y5: ['…answering Yes: its own column says Yes, it reads Yes, no twin piece and no empty group', r => r.y5.col === 'Yes' && r.y5.has === true && r.y5.group === '' && r.y5.pieces === 1],
  F2: ['a finished copy\'s own stored No wins over a preference of Yes', r => r.f2 === 'No'],
  T1: ['finishing a copy whose sheet is an Instruction Sheets ROW: answers Yes, makes NO twin -IS piece', r => r.t1pre.has === 'Yes' && r.t1pre.existing === true && r.t1.madeIS === 0 && r.t1.pieces === 0],
  R1: ['the review page shows a finished copy\'s OWN Yes (never the fallback No)', r => r.r1.found && r.r1.has === 'Yes' && r.r1.flag === false],
  R2: ['a new add that never reached the sheet question: the review shows No, and the save writes nothing in the column', r => r.r2pre.has === 'No' && r.r2pre.flag === true && r.r2.col === '' && r.r2.piece === 0],
  R3: ['the fallback No, then Yes picked on the review page (a second copy, the piece already owned): the Yes is saved and read', r => r.r3.pre.has === 'No' && r.r3.pre.flag === true && r.r3.col === 'Yes' && r.r3.has === true],
  X1: ['the full export\'s "Has Instruction Sheet" says what the app shows (a record → Yes; No; a plain Yes)', r => r.x1 && r.x1.hi >= 0 && JSON.stringify(r.x1.cells) === JSON.stringify(['Yes', 'No', 'Yes'])],
  U1: ['Update Info with no sheet: a plain No / Yes choice, with "Add instruction sheet" beside it', r => r.u1.there && r.u1.sel && r.u1.value === 'No' && r.u1.addBtn && !r.u1.help],
  U2: ['choosing Yes and saving writes Yes to the copy\'s own row; the copy reads Yes', r => r.u2.writes === 1 && r.u2.cell === 'Yes' && r.u2.live === 'Yes' && r.u2.has === true],
  U3: ['reopened, the choice shows Yes', r => r.u3.sel && r.u3.value === 'Yes' && r.u3.flag === 'yes'],
  U4: ['choosing No again writes No; the copy reads No', r => r.u4.cell === 'No' && r.u4.has === false],
  U5: ['a sheet RECORD (a grouped -IS piece) shows Yes with its help, and no choice to contradict it', r => r.u5.there && !r.u5.sel && r.u5.text === 'Yes' && r.u5.help && r.u5.flag === 'yes'],
  U6: ['the item page\'s answer is the same (rrCopyHasIS: the plain Yes)', r => r.u6 === true],
  L1: ['a loose -IS piece saved before this fix counts for the ONLY copy of its number', r => r.l1 === true],
  L2: ['…and with two copies it counts for neither (never borrowed)', r => J(r.l2) === J([false, false])],
  A1: ['a plain Yes still lets Add a Piece offer the sheet (its details and pictures)', r => r.a1.has === true && r.a1.offers === true],
  E1: ['the sheet steps move on with Est. Worth blank (no "enter an estimated worth")', r => r.eFound && r.e1 && r.e1.moved && !r.e1.worthToast],
  E2: ['other embedded types (Science, Construction, Catalog) keep their worth rule', r => r.e2 === true],
  F1: ['finishing a copy (Quick Entry) starts from its own saved Yes, not the preference', r => r.f1 === 'Yes'],
};

(async () => {
  const src = (n) => fs.readFileSync(path.join(APP, n), 'utf8');
  // the schema: the new column is the LAST one (column rule) — never inserted
  const sch = src('app.js');
  const iHas = sch.indexOf("{ field: 'hasIS',"), iEnd = sch.indexOf('];', iHas);
  ok('S1 "Has Instruction Sheet" was added at the END; only Changed Fields (ownwords, 2026-12-28) follows it', iHas > 0 && sch.slice(iHas, iEnd).split('{ field:').length === 3 && sch.indexOf("{ field: 'changedFields'") > iHas && sch.indexOf("{ field: 'custom10'") < iHas);
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const o = await openApp(browser, null);
  let R = null;
  try { R = await scenario(o.pg); } catch (e) { ok('scenario runs', false, e.message); }
  if (R) Object.keys(RULES).forEach(k => { let v = false; try { v = !!RULES[k][1](R); } catch (e) {} ok(k + ' ' + RULES[k][0], v, J(R)); });
  ok('no page errors', o.errs.length === 0, o.errs.join(' | '));
  await o.pg.close();

  // R0 — the reproduction: today's live rule on Tony's steps (the group minted for a box only)
  const plant = (n, from, to) => { const s = src(n); const c = s.split(from).length - 1; if (c !== 1) throw new Error('plant anchor found ' + c + ' times in ' + n + ': ' + from.slice(0, 70)); return { [n]: s.split(from).join(to) }; };
  const merge = (...a) => Object.assign({}, ...a);
  const plants = [
    ['P1 (R0, the reproduction) a sheet piece gets no group again → Tony\'s Yes reads No', () => plant('wizard-save.js', "((_hasAnyBox || _isPieceComing) ? ('GRP-'", "(_hasAnyBox ? ('GRP-'"), ['Y1']],
    ['P2 the plain Yes is ignored (only records count, as on 2026-11-29)', () => plant('app-collection.js', "  if (String(pd.hasIS == null ? '' : pd.hasIS).trim().toLowerCase() === 'yes') return true;\n", ""), ['U2', 'U6']],
    ['P3 the Add screen does not write the answer on the item\'s row', () => plant('wizard-save.js', "          hasIS: (d.hasIS === 'Yes' || (d.hasIS === 'No' && !d._hasISDefaulted)) ? d.hasIS : undefined,", ""), ['Y1', 'Y2']],
    ['P4 the Update Info line back to a fixed Yes / No (no choice)', () => plant('app-collection.js', "        if (!_rec && mode === 'edit') {", "        if (false) {"), ['U1', 'U2']],
    ['P5 the loose -IS piece rule gone', () => plant('app-collection.js', "    if (loose && copies === 1) return true;\n", ""), ['L1']],
    ['P6 the loose rule borrows (any number of copies)', () => plant('app-collection.js', "    if (loose && copies === 1) return true;", "    if (loose) return true;"), ['L2']],
    ['P7 Add a Piece asks the answer, not the record (a plain Yes hides the sheet)', () => plant('app-collection.js', "  var hasIS = rrCopyISRecord(pd);", "  var hasIS = rrCopyHasIS(pd);"), ['A1']],
    ['P8 Est. Worth required again on the sheet steps', () => plant('wizard.js', "if (s.type === 'drivePhotos' && s.moneyField && !s.moneyField.optional && rrWorthRequired()) {", "if (s.type === 'drivePhotos' && s.moneyField && rrWorthRequired()) {"), ['E1']],
    ['P9 a finished copy\'s own Yes ignored (the preference decides)', () => plant('wizard.js', "            wizard.data.hasIS = 'Yes';\n            if (typeof rrCopyISRecord === 'function' && rrCopyISRecord(_exPd)) wizard.data._hasISExisting = true;", "            if (typeof rrCopyISRecord === 'function' && rrCopyISRecord(_exPd)) wizard.data._hasISExisting = true;"), ['F1']],
    ['P10 a record no longer wins in Update Info (the choice shows on a recorded sheet)', () => plant('app-collection.js', "        const _rec = (typeof rrCopyISRecord === 'function') ? rrCopyISRecord(_live) : ((typeof rrCopyHasIS === 'function') && rrCopyHasIS(_live));", "        const _rec = false;"), ['U5']],
    ['P11 the number-only lookup back (a second copy borrows the first copy\'s sheet)', () => plant('wizard.js', "      if (!_cdHideToggles && !wizard.data.hasIS && wizard.data._existingInventoryId) {\n",
      "      if (!_cdHideToggles && !wizard.data.hasIS && Object.values(state.personalData || {}).some(function (p) { return p && p.owned && String(p.itemNum || '').trim() === String(wizard.data.itemNum || '').trim() + '-IS'; })) wizard.data.hasIS = 'Yes';\n      if (!_cdHideToggles && !wizard.data.hasIS && wizard.data._existingInventoryId) {\n"), ['Y4']],
    ['P12 a group minted even when no sheet piece is made (an empty group)', () => plant('wizard-save.js', "    && !Object.values(state.personalData || {}).some(function (p) { return p && p.owned && String(p.itemNum || '').trim() === itemNum + '-IS'; });", ";"), ['Y5']],
    ['P13 the export writes the stored word only (a record-backed copy exports blank)', () => plant('prefs.js', "    if (field === 'hasIS' && typeof rrCopyHasIS === 'function') { try { if (rrCopyHasIS(pd)) return 'Yes'; } catch (e) {} }\n", ""), ['X1']],
    ['P14 the sheet piece made even when this copy\'s sheet is already recorded (a twin)', () => plant('wizard-save.js', "    if (d.hasIS === 'Yes' && tab === 'collection' && !_isAlready && !d._hasISExisting) {", "    if (d.hasIS === 'Yes' && tab === 'collection' && !_isAlready) {"), ['T1']],
    ['P15 a finished copy\'s stored No ignored (the preference decides)', () => plant('wizard.js', "            wizard.data.hasIS = 'No';   // its own stored No wins over the preference too\n", ""), ['F2']],
    ['P16 the review page\'s fallback No is SAVED (overwrites the copy\'s answer)', () => plant('wizard-save.js', "hasIS: (d.hasIS === 'Yes' || (d.hasIS === 'No' && !d._hasISDefaulted)) ? d.hasIS : undefined,", "hasIS: (d.hasIS === 'Yes' || d.hasIS === 'No') ? d.hasIS : undefined,"), ['R2']],
    ['P18 a Yes picked on the review page after the fallback is not saved (the flag wins)', () => merge(
      plant('wizard-save.js', "hasIS: (d.hasIS === 'Yes' || (d.hasIS === 'No' && !d._hasISDefaulted)) ? d.hasIS : undefined,", "hasIS: (!d._hasISDefaulted && (d.hasIS === 'Yes' || d.hasIS === 'No')) ? d.hasIS : undefined,"),
      plant('wizard-handlers.js', "  if (key === 'hasIS') delete wizard.data._hasISDefaulted;   // 2026-12-01 (isyesno): picked on the review page = a real answer, saved\n", "")), ['R3']],
    ['P17 the review page ignores the copy\'s own Yes', () => plant('wizard.js', "      if (_rvPd && typeof rrCopyHasIS === 'function' && rrCopyHasIS(_rvPd)) {", "      if (false) {"), ['R1']],
  ];
  if (!plantsOn()) plantsSkipped(plants.length);   // planted proofs run nightly (tests/lib/plants.js)
  else for (const [name, mkServed, mustRed] of plants) {
    let served; try { served = mkServed(); } catch (e) { ok(name + ' — plant applies', false, e.message); continue; }
    const op = await openApp(browser, served);
    let Rp = null, threw = '';
    try { Rp = await scenario(op.pg); } catch (e) { threw = String(e && e.message || e); }
    const red = mustRed.filter(k => { if (!Rp) return true; try { return !RULES[k][1](Rp); } catch (e) { return true; } });
    ok(name + ' → turns ' + mustRed.join(', ') + ' red', red.length === mustRed.length, 'still green: ' + mustRed.filter(k => red.indexOf(k) < 0).join(', ') + (threw ? ' (scenario threw: ' + threw.slice(0, 160) + ')' : ''));
    await op.pg.close();
  }
  await browser.close();
  console.log((fail ? 'FAILED' : 'PASSED') + '  —  is_yes_no: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
