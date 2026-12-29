#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════
// A HAND-TYPED ADD ASKS ABOUT THE INSTRUCTION SHEET; CONTACTS SORT BY DATE ADDED
// (isyesno2 + contactsort2)   (real Chromium, the REAL app)
// 2026-12-28. [stated] Brad 20:33 AST "Build both together if possible" →
// 20:34 AST "Yes" (to the plan).
//   isyesno2 — hand-test T-2026-12-01-08 step 3 FAILED (HOLD isyesno): a
//   hand-typed add never asked about an instruction sheet and saved
//   "Has Instruction Sheet No" though the starting value was Yes; Error Item was
//   hard-coded No.
//     S1  the manual path has "Does it have its instruction sheet?" right after
//         the box questions, starting on the starting value (No / Yes)
//     S2  answered Yes: the item row says Yes + a group, and ONE {item}-IS piece
//         is saved in that group (matchedTo the item, era Manual, the maker)
//     S3  answered No: one row, Has Instruction Sheet No, no group, no piece
//     S4  Error Item follows its starting value (Yes / No)
//     S5  a sheet already recorded (_hasISExisting) makes no twin piece
//     S6  a number-less item's piece is "<its name>-IS"
//   contactsort2 — hand-test T-2026-12-04-04 step 3 FAILED (HOLD contactsort):
//   Date Added came back as a spreadsheet day number and sorted as "no date".
//     C1  46333 → 2026-11-07, 46211 → 2026-07-08 (the day numbers on Brad's sheet)
//     C2  ISO and m/d/yyyy dates read as before; blank stays blank
//   P  planted offenders: the step removed turns S1 red; the sheet answer not
//      written turns S2 red; the day-number reading removed turns C1 red
// ═══════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  isyesno_contacts_tests needs playwright and it is not installed.'); process.exit(1); }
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
      state.masterData = []; _rebuildMasterIndex();
      state.personalData = {}; state.isData = {}; state.personalSheetId = 'SHEET'; _currentEra = 'all';
      state.user = { name: 'Brad', email: 'brad@example.com' };
      window.buildDashboard = () => {}; window.renderBrowse = () => {}; window.loadPersonalData = async () => {};
      window.showToast = () => {}; window.rrMaybeShowAddHelp = () => {};
      var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
      document.getElementById('app').classList.add('active');
      let ROWS = [];
      window.sheetsAppend = async (id, range, rows) => { rows.forEach(r => ROWS.push(r)); return 1000 + ROWS.length; };
      window.sheetsUpdate = async () => ({}); window.sheetsBatchUpdate = async () => ({});
      const F = PERSONAL_FIELD_INDEX;
      const cell = (v) => String(v == null ? '' : v).replace(/^'/, '');   // a number kept as text is written with a leading ' (rrSheetCell)
      const pick = (r) => ({ itemNum: cell(r[F.itemNum]), hasIS: cell(r[F.hasIS]), isError: cell(r[F.isError]), groupId: cell(r[F.groupId]), matchedTo: cell(r[F.matchedTo]), era: cell(r[F.era]), maker: cell(r[F.manufacturer]), inv: cell(r[F.inventoryId]) });
      const setPref = (k, v) => { try { _prefSet(k, v); } catch (e) { localStorage.setItem(k, v); } };
      const manualSteps = async (isPref, errPref) => {
        setPref('lv_def_hasIS', isPref); setPref('lv_def_isError', errPref);
        if (typeof _doCloseWizard === 'function' && window.wizard && wizard.steps && wizard.steps.length) { try { _doCloseWizard(); } catch (e) {} }
        await openWizard('collection'); await sleep(100);
        wizard.data.itemCategory = 'manual';
        const steps = getSteps('collection');
        return { ids: steps.map(s => s.id), hasIS: wizard.data.manualHasIS, isError: wizard.data.manualIsError };
      };
      const save = async (extra) => {
        ROWS = [];
        Object.assign(wizard.data, { manualManufacturer: 'Menards', manualItemNum: '12345', manualItemType: 'Boxcar', manualDesc: 'TEST boxcar', manualCondition: '7', manualHasBox: 'No', userEstWorth: '1' }, extra || {});
        wizard.data._saveComplete = false;
        try { await _saveManualEntry(); } catch (e) { R.errs.push('save: ' + e.message); }
        await sleep(100);
        return ROWS.map(pick);
      };
      // S1
      R.S1no = await manualSteps('No', 'No');
      R.S1yes = await manualSteps('Yes', 'Yes');
      // S2 — starting value Yes, answered Yes
      R.S2 = await save({ manualHasIS: 'Yes' });
      // S4 — Error Item Yes (from S1yes's starting value)
      R.S4yes = R.S2[0] && R.S2[0].isError;
      // S3 — No
      await manualSteps('No', 'No');
      R.S3 = await save({ manualHasIS: 'No' });
      R.S4no = R.S3[0] && R.S3[0].isError;
      // S5 — already recorded
      await manualSteps('Yes', 'No');
      R.S5 = await save({ manualHasIS: 'Yes', _hasISExisting: true });
      // S6 — no number
      await manualSteps('Yes', 'No');
      R.S6 = await save({ manualHasIS: 'Yes', manualItemNum: '', manualRoadName: 'Erie', manualRoadNumber: '77' });
      // S7 — a paper item: no question, No for both, no piece (review #2)
      await manualSteps('Yes', 'Yes');
      R.S7skip = getSteps('collection').find(s => s.id === 'manualHasIS');
      R.S7skip = !!(R.S7skip && R.S7skip.skipIf && R.S7skip.skipIf(Object.assign({}, wizard.data, { manualItemType: 'Paper' })));
      // the save screen for that paper item: no Has Instruction Sheet / Error Item rows
      Object.assign(wizard.data, { manualManufacturer: 'Menards', manualItemNum: '12345', manualItemType: 'Paper', manualDesc: 'TEST paper', manualCondition: '7', manualHasBox: 'No' });
      const _cs = getSteps('collection'); wizard.steps = _cs; wizard.step = _cs.findIndex(s => s.id === 'confirm');
      try { renderWizardStep(); } catch (e) { R.errs.push('render: ' + e.message); }
      await sleep(150);
      const _bt = (document.getElementById('wizard-body') || document.getElementById('wizard-modal') || document.body).textContent;
      R.S7screen = { is: _bt.indexOf('Has Instruction Sheet') >= 0, err: _bt.indexOf('Error Item') >= 0, desc: _bt.indexOf('TEST paper') >= 0 };
      // a hand Boxcar's save screen: ONE "Has Instruction Sheet" row, saying the answer
      wizard.data.manualItemType = 'Boxcar'; wizard.data.manualHasIS = 'Yes'; delete wizard.data.hasIS;
      try { renderWizardStep(); } catch (e) { R.errs.push('render2: ' + e.message); }
      await sleep(150);
      const _bt2 = (document.getElementById('wizard-body') || document.getElementById('wizard-modal') || document.body).textContent;
      R.S7b2 = { n: _bt2.split('Has Instruction Sheet').length - 1, generic: wizard.data.hasIS || '' };
      R.S7 = await save({ manualHasIS: 'Yes', manualItemType: 'Paper' });
      // S8 — "Add Another Item": the hand item joins the copy's group (review #1)
      state.personalData['999'] = { row: 5, itemNum: '999', inventoryId: '999', groupId: 'GRP-999-1', owned: true, status: 'Owned' };
      await manualSteps('No', 'No');
      Object.assign(wizard.data, { _addToGroupKey: 'GRP-999-1', _addToGroupInv: '999', _addToGroupNum: '999' });
      R.S8 = await save({ manualHasIS: 'Yes' });
      R.S8want = (typeof rrAddToGroupId === 'function') ? rrAddToGroupId(Object.assign({}, wizard.data, { _addToGroupKey: 'GRP-999-1', _addToGroupInv: '999', _addToGroupNum: '999' })) : '?';
      delete state.personalData['999'];

      setPref('lv_def_hasIS', 'No'); setPref('lv_def_isError', 'No');
    } catch (e) { R.errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]); }
    return R;
  });
}

// C — the REAL _ctIsoDay (contacts.js) and rrDateTs (app.js), lifted from their source and run here
// (no test hook in the page: photo-inbox-tests 273 counts every window.* handler nothing calls)
function liftFn(src, head) {
  const i = src.indexOf(head); if (i < 0) return null;
  let depth = 0, k = src.indexOf('{', i);
  for (let j = k; j < src.length; j++) { const ch = src[j]; if (ch === '{') depth++; else if (ch === '}') { depth--; if (depth === 0) return src.slice(i, j + 1); } }
  return null;
}
function isoDayFrom(ctSrc) {
  const a = liftFn(read('app.js'), 'function rrDateTs(input)'), b = liftFn(ctSrc, 'function _ctIsoDay(v)');
  if (!a || !b) return null;
  const vm = require('vm'), box = {};
  vm.runInNewContext(a + '\n' + b + '\nthis.d = _ctIsoDay;', box);
  const d = box.d;
  return { a: d(46333), b: d('46211'), c: d('2026-12-04'), e: d('12/4/2026'), f: d(''), g: d('1234'), h: d('2026') };
}
(async () => {
  const ex = '/opt/pw-browsers/chromium';   // the house browser path (browser_launch_path_tests A2)
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const real = await openApp(browser);
  const R = await scenario(real.pg);
  await real.ctx.close();
  ok('setup  no page errors', real.errs.length === 0 && R.errs.length === 0, JSON.stringify(real.errs.concat(R.errs)));
  const after = (ids, a, b) => ids.indexOf(b) === ids.indexOf(a) + 1;
  ok('S1a  the manual path asks about the instruction sheet, right after the box questions', R.S1no && R.S1no.ids.indexOf('manualHasIS') >= 0 && after(R.S1no.ids, 'manualBoxCond', 'manualHasIS'), JSON.stringify(R.S1no && R.S1no.ids));
  ok('S1b  it starts on the starting value: No / Yes', R.S1no && R.S1no.hasIS === 'No' && R.S1yes && R.S1yes.hasIS === 'Yes', JSON.stringify([R.S1no, R.S1yes].map(x => x && x.hasIS)));
  const s2 = R.S2 || [];
  ok('S2a  answered Yes: the item row says Has Instruction Sheet Yes, with a group', s2[0] && s2[0].hasIS === 'Yes' && /^GRP-/.test(s2[0].groupId || ''), JSON.stringify(s2[0]));
  ok('S2b  …and ONE 12345-IS piece in the same group, for the item, era Manual, Menards', s2.length === 2 && s2[1].itemNum === '12345-IS' && s2[1].groupId === s2[0].groupId && s2[1].matchedTo === '12345' && s2[1].era === 'Manual' && s2[1].maker === 'Menards' && s2[1].inv !== s2[0].inv, JSON.stringify(s2));
  const s3 = R.S3 || [];
  ok('S3  answered No: one row, No, no group', s3.length === 1 && s3[0].hasIS === 'No' && !s3[0].groupId, JSON.stringify(s3));
  ok('S4  Error Item follows its starting value (Yes, then No)', R.S4yes === 'Yes' && R.S4no === 'No', JSON.stringify([R.S4yes, R.S4no]));
  ok('S5  a sheet already recorded: no twin piece', (R.S5 || []).length === 1 && R.S5[0].hasIS === 'Yes', JSON.stringify(R.S5));
  ok('S6  a number-less item: its piece is "<its name>-IS"', (R.S6 || []).length === 2 && /-IS$/.test(R.S6[1].itemNum) && R.S6[1].itemNum === R.S6[0].itemNum + '-IS' && R.S6[1].matchedTo === R.S6[0].itemNum, JSON.stringify(R.S6));
  ok('S7  a paper item: the question is skipped; No for both; no piece', R.S7skip === true && (R.S7 || []).length === 1 && R.S7[0].hasIS === 'No' && R.S7[0].isError === 'No', JSON.stringify([R.S7skip, R.S7]));
  ok('S7b  …and its save screen shows neither row', R.S7screen && R.S7screen.desc && !R.S7screen.is && !R.S7screen.err, JSON.stringify(R.S7screen));
  ok('S7c  a hand Boxcar\'s save screen has ONE "Has Instruction Sheet" row (no catalog fallback No)', R.S7b2 && R.S7b2.n === 1 && !R.S7b2.generic, JSON.stringify(R.S7b2));
  ok('S8  "Add Another Item": the hand item and its sheet join the copy\'s group', (R.S8 || []).length === 2 && R.S8[0].groupId === R.S8want && R.S8[1].groupId === R.S8want && !!R.S8want, JSON.stringify([R.S8want, R.S8]));
  const C = isoDayFrom(read('contacts.js')) || {};
  ok('C1  day numbers read as dates: 46333 → 2026-11-07, 46211 → 2026-07-08', C.a === '2026-11-07' && C.b === '2026-07-08', JSON.stringify(C));
  ok('C2  ISO and m/d/yyyy as before; blank, a short number and a bare year stay blank', C.c === '2026-12-04' && C.e === '2026-12-04' && C.f === '' && C.g === '' && C.h === '', JSON.stringify(C));
  // P — planted offenders
  const ws = read('wizard-steps.js'), sv = read('wizard-save.js'), ct = read('contacts.js');
  const P1 = await openApp(browser, { 'wizard-steps.js': plant(ws, "        { id: 'manualHasIS', title: 'Does it have its instruction sheet?', type: 'choice2', choices: ['Yes', 'No'],\n          skipIf: d => _wizManualNoSheet(d) },", '', 'step removed') });
  const R1 = await scenario(P1.pg); await P1.ctx.close();
  ok('P1  the step removed turns S1a red', !(R1.S1no && R1.S1no.ids.indexOf('manualHasIS') >= 0));
  const P2 = await openApp(browser, { 'wizard-save.js': plant(sv, "    isError: isError,\n    hasIS: hasIS,\n", "    isError: isError,\n", 'sheet answer not written') });
  const R2 = await scenario(P2.pg); await P2.ctx.close();
  ok('P2  the sheet answer not written turns S2a red', !((R2.S2 || [])[0] && R2.S2[0].hasIS === 'Yes'), JSON.stringify((R2.S2 || [])[0]));
  const C3 = isoDayFrom(plant(ct, "if (/^\\d{4,5}(\\.\\d+)?$/.test(s) && parseFloat(s) > 25000 && typeof rrDateTs === 'function') {", "if (false) {", 'day numbers not read')) || {};
  ok('P3  the day-number reading removed turns C1 red', C3.a !== '2026-11-07', JSON.stringify(C3));
  ok('W  no test hook in contacts.js (photo-inbox-tests 273)', ct.indexOf('ForTests') < 0);
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + e.message); process.exit(1); });
