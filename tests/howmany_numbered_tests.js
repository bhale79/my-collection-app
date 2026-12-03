#!/usr/bin/env node
// ══════════════════════════════════════════════════════════════════════════
// "HOW MANY?" COPIES EACH GET THEIR OWN NUMBER — howmany_numbered   (real Chromium, the REAL app)
//
// nextinv, 2026-12-02. [stated] Brad 08:26 CT "every piece, every item, gets an individual inventory number";
// 11:00 CT "Set pieces share the set's number, per the plan" (How many is never offered in a set walk).
// With "Number new items for me" on a column of his own, the copies of a How-many add each get their own
// number, counting on from the first and past the highest ever used (rows, Deleted Rows, remembered high).
// Its own suite (split out of howmany_tests so that one stays inside run-all's 180 s).
//
// Owners: config.js rrNextInvCopyNumbers / rrNextInvSaved · wizard-save.js the numbered copies before the ONE
// append · wizard.js _cfNiCopiesLine (the review screen).
//   N1–N6 through the app's own save (Sheets stood in for and recorded) · P20–P24 planted offenders.
// ══════════════════════════════════════════════════════════════════════════
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  howmany_numbered_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function ok(n, cond, extra) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (extra == null ? '' : String(extra)).slice(0, 300))); cond ? pass++ : fail++; }

async function openApp(browser, served) {
  const pg = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    const name = u.split('?')[0].split('/').pop();
    if (served && served[name] != null) return r.fulfill({ body: served[name], contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(800);
  return { pg, errs };
}

async function scenario(pg) {
  return pg.evaluate(async () => {
    const R = {};
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const mk = (n, t, d, x) => Object.assign({ itemNum: n, variation: '', itemType: t, _era: 'pw', _tab: 'Lionel PW - Items', yearProd: '1950', description: d, roadName: '', rowId: 'RID-' + n }, x || {});
    state.masterData = [ mk('022', 'Track', 'Remote Control Switches, pair'), mk('6464-1', 'Boxcar', 'Western Pacific Boxcar') ];
    _rebuildMasterIndex();
    state.isData = {}; state.forSaleData = {}; state.wantData = {}; state.upgradeData = {};
    state.personalSheetId = 'SHEET';
    try { localStorage.removeItem('lv_inv_hwm'); } catch (e) {}
    _currentEra = 'all';
    const calls = [];
    let failNext = false;
    window.sheetsAppend = async (id, range, rows) => {
      if (failNext) throw new Error('Sheets write failed: planted');
      calls.push({ range: String(range), rows: rows.map(r => r.slice()) });
      return 200 + calls.reduce((a, c) => a + c.rows.length, 0) - rows.length + 1;
    };
    window.rrVerifiedRowUpdate = async () => true;
    window.rrRowStillIs = async () => true;
    window.rrWhereIsRow = async (sid, tab, row) => ({ ok: true, row: row });
    window.driveEnsureSetup = async () => {};
    window.driveEnsureItemFolder = async (n) => 'FOLDER-' + n;
    window.driveUploadPhoto = async () => ({});
    window.buildDashboard = () => {}; window.renderBrowse = () => {};
    window.buildSoldPage = () => {}; window.buildForSalePage = () => {};
    window.loadPersonalData = async () => {};
    window.showToast = () => {};
    window.rrMaybeShowAddHelp = () => {};
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    const F = PERSONAL_FIELD_INDEX;
    const cell = (row, f) => String(row[F[f]] == null ? '' : row[F[f]]).replace(/^'/, '');
    const coll = () => calls.filter(c => /^My Collection!/.test(c.range) || c.range.indexOf(PERSONAL_TAB + '!') === 0);
    const open = async (num, extra) => {
      try { if (typeof closeWizard === 'function' && window.wizard && wizard.steps) { wizard.data._saveComplete = true; closeWizard(); } } catch (e) {}
      openWizard('collection');
      await sleep(60);
      Object.assign(wizard.data, { itemNum: num, variation: '', condition: 7, allOriginal: 'Yes', hasBox: 'No',
        _itemGrouping: 'single', tenderMatch: 'none', setMatch: '', priceItem: '12.50', userEstWorth: '20', datePurchased: '2026-11-22', hasIS: 'No' }, extra || {});
      wizard.matchedItem = num ? (findMaster(num, '', { era: 'pw' }) || null) : null;
    };
    const showStep = async (id) => {
      const i = wizard.steps.findIndex(s => s.id === id);
      if (i < 0) return false;
      wizard.step = i; renderWizardStep(); await sleep(120); return true;
    };
    {
      const setp = (k, v) => { try { if (typeof _prefSet === 'function') _prefSet(k, v); else localStorage.setItem(k, v); } catch (e) {} };
      setp('lv_label_custom2', 'Inv #'); setp('lv_custom2_enabled', 'true');
      state.personalData = { k9: { owned: true, itemNum: '6464-1', variation: '', inventoryId: '9', row: 5, era: 'pw', manufacturer: 'Lionel', custom2: '000351' } };
      window.rrTrashList = async () => [];
      window._rrNextInvTrash = {}; window._rrNextInvTrashP = {};
      rrNextInvChoose('custom2'); setp(rrNextInvHighPref('custom2'), '');
      const nums = async (val, n) => {
        await open('022', { _howMany: n }); wizard.data.custom2 = val; calls.length = 0;
        await saveWizardItem(); await sleep(50);
        const c = coll(); return (c[0] ? c[0].rows : []).map(x => cell(x, 'custom2'));
      };
      R.nA = await nums('000352', 3);
      R.nHigh = String(rrPrefRead(rrNextInvHighPref('custom2')) || '');
      R.nB = await nums('000100', 3);                     // a lower number typed: copies never reuse one
      R.nText = await nums('A12', 3);                     // not a plain number: as before
      // the review screen says so
      await open('022', { _howMany: 3 }); wizard.data.custom2 = '000357'; await showStep('confirm');
      R.nLine = (document.getElementById('cf-ni-copies') || {}).textContent || '';
      // a failed save of 3, then a save of ONE: only the number really saved is remembered
      calls.length = 0; failNext = true;
      try { await saveWizardItem(); } catch (e) {}
      failNext = false; await sleep(30);
      wizard.data._howMany = 1; wizard.data._wizSaveLock = false;
      await saveWizardItem(); await sleep(50);
      R.nStaleRows = coll().map(c => c.rows.map(x => cell(x, 'custom2')).join(',')).join(' / ');
      R.nStale = String(rrPrefRead(rrNextInvHighPref('custom2')) || '');
      // a higher number in the Deleted Rows tab moves the copies on; 0999 rolls to 1000
      window._rrNextInvTrash = { custom2: ['000900'] };
      R.nTrash = await rrNextInvCopyNumbers({ custom2: '000358' }, 3);
      window._rrNextInvTrash = { custom2: ['1'] };
      R.n999 = await rrNextInvCopyNumbers({ custom2: '0999' }, 3);
      R.nOne = await rrNextInvCopyNumbers({ custom2: '000358' }, 1);
      window._rrNextInvTrash = {};
      rrNextInvChoose('');
      R.nOff = await nums('7', 3);                        // the fill-in Off: as before
      try { wizard.data._saveComplete = true; closeWizard(); } catch (e) {}
    }
    return R;
  });
}

const RULES = {
  N1: ['"Number new items for me" on: 3 copies are 000352, 000353, 000354, and 000354 is remembered as handed out', r => r.nA.join() === '000352,000353,000354' && r.nHigh === '000354'],
  N2: ['a lower number typed: the other copies count on from the highest ever used (000355, 000356), never reuse one', r => r.nB.join() === '000100,000355,000356'],
  N3: ['the fill-in Off, or a value that is not a plain number: every copy keeps what the first has, as before', r => r.nOff.join() === '7,7,7' && r.nText.join() === 'A12,A12,A12'],
  N4: ['the review screen says each one gets its own Inv #, counting on from the first', r => r.nLine === 'Each one gets its own Inv #, counting on from 000357.'],
  N5: ['a failed save of 3, then a save of one: only 000357 is remembered, not the failed copies\' 000359', r => r.nStaleRows === '000357' && r.nStale === '000357'],
  N6: ['a higher number in the Deleted Rows tab moves the copies on (000901, 000902); 0999 rolls to 1000, 1001; one copy needs none', r => r.nTrash.join() === '000901,000902' && r.n999.join() === '1000,1001' && r.nOne.length === 0],
};

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const { pg, errs } = await openApp(browser);
  let R;
  try { R = await scenario(pg); } catch (e) { console.log('FAIL  the scenario threw  -> ' + String(e && e.message || e).slice(0, 600)); console.log('FAILED  —  howmany_numbered: the scenario did not run'); await browser.close(); process.exit(1); }
  Object.keys(RULES).forEach(k => { let v = false, x = ''; try { v = !!RULES[k][1](R); } catch (e) { x = String(e); } ok(k + ' ' + RULES[k][0], v, x || JSON.stringify(R).slice(0, 300)); });
  const appErrs = errs.filter(e => !/fonts|Failed to fetch|net::/i.test(e));
  ok('no page errors', appErrs.length === 0, appErrs.slice(0, 3).join(' | '));
  await pg.close();

  // ── P — planted offenders: undo one rule in a served copy; its check must go red ──
  const src = (n) => fs.readFileSync(path.join(APP, n), 'utf8');
  const plant = (n, from, to) => { const s = src(n); const c = s.split(from).length - 1; if (c !== 1) throw new Error('plant anchor found ' + c + ' times in ' + n + ': ' + from.slice(0, 60)); return { [n]: s.split(from).join(to) }; };
  const plants = [
    ['P20 every copy keeps the first copy\'s number', () => plant('wizard-save.js', "            for (var _niC = 0; _niC < _hmCopies.length; _niC++) _hmCopies[_niC][_niI] = _niPre + _niNums[_niC];", ''), ['N1']],
    ['P21 the copies count on from a lower typed number (reusing used ones)', () => plant('config.js', "  if (hi && _rrNiCmp(hi, next) > 0) next = _rrNiPad(hi.replace(/^0+(?=\\d)/, ''), v.length);", ''), ['N2']],
    ['P22 the last copy\'s number not remembered as handed out', () => plant('config.js', "  if (/^\\d+$/.test(String(d._nextInvCopiesTop || '')) && (!/^\\d+$/.test(v) || _rrNiCmp(d._nextInvCopiesTop, v) > 0)) v = d._nextInvCopiesTop;", ''), ['N1']],
    ['P23 a failed save\'s top number kept for the next save', () => plant('wizard-save.js', "        d._nextInvCopiesTop = '';\n", ''), ['N5']],
    ['P24 the review screen silent about the numbers', () => plant('wizard.js', "        + _cfNiCopiesLine() + '</div>';", "        + '</div>';"), ['N4']],
  ];
  if (!plantsOn()) plantsSkipped(plants.length);   // the gate: planted proofs run nightly (tests/lib/plants.js)
  else for (const [name, mkServed, mustRed] of plants) {
    let served; try { served = mkServed(); } catch (e) { ok(name + ' — plant applies', false, e.message); continue; }
    const o = await openApp(browser, served);
    let Rp = null, threw = '';
    try { Rp = await scenario(o.pg); } catch (e) { threw = String(e && e.message || e); }
    const red = mustRed.filter(k => { if (!Rp) return true; try { return !RULES[k][1](Rp); } catch (e) { return true; } });
    ok(name + ' → turns ' + mustRed.join(', ') + ' red', red.length === mustRed.length, 'still green: ' + mustRed.filter(k => red.indexOf(k) < 0).join(', ') + (threw ? ' (scenario threw: ' + threw.slice(0, 120) + ')' : ''));
    await o.pg.close();
  }
  await browser.close();
  console.log((fail ? 'FAILED' : 'PASSED') + '  —  howmany_numbered: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
