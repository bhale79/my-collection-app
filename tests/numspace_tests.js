#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════
// A NUMBER TYPED IN PARTS IS ONE NUMBER (numspace)   (real Chromium, the REAL app)
// 2026-12-29. [stated] Brad 00:25 CT "Yes" (to the plan). Found during hand-test
// T-2026-12-29-01: typing Atlas "10 004 627" on the Add screen showed
// "✓ Found: Science" — the number reader took only the first part, "10", and
// Lionel Postwar 10 is a Microscope Set. 22,856 catalog numbers are written
// with spaces (Micro-Trains "101 00 821") and met the same fate.
//   E1  grouped like a big number, in no catalog → one number (10004627)
//   E2  spelled WITH spaces in the catalog → that spelling (101 00 821)
//   E3  in the catalog without the spaces → that (10 005 152 → 10005152)
//   E4  maker words before / words after are skipped as before
//   E5  anything else keeps the old rule (6464 425 → 6464, 773 1950 → 773)
//   L1  the Add screen: "10 004 627" never says Found (no Science set held)
//   L2  the Add screen: "101 00 821" finds the Micro-Trains row
//   L3  the Add screen: "10 005 152" finds the Atlas row
//   S1  what is SAVED keeps the spaces (numsave): "Atlas 10 004 627" →
//       "10 004 627", "Micro-Trains 101 00 821" → "101 00 821"
//   E5b two words keep the old rule ("140 58" → 140, never BLMA 14058) — review R1
//   E7/E8 three parts in no catalog, not grouped like a big number → the old rule;
//         a big number still being typed is read whole; a run after the number is not it
//   N1  Next (the box as typed) takes the row those parts make — review R1
//   LS  the list under the box shows the spaced row; the nothing-found box names
//       the number as typed and offers the complete catalog — review R1
//   P   planted: the parts rule off → E1 / L1 red; the save's parts step off → S1 red;
//       two-word runs → E5b red; parts as description words → LS1 red; Next as
//       typed only → N1 red
// ═══════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  numspace_tests needs playwright and it is not installed.'); process.exit(1); }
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
      const SCI = { itemNum: '10', variation: '', itemType: 'Science Set', description: 'Microscope Set', manufacturer: 'Lionel', _era: 'pw', _tab: 'Lionel PW - Items', rowId: 'TNS1' };
      const MT = { itemNum: '101 00 821', variation: '', itemType: 'Boxcar', roadName: 'Union Pacific', manufacturer: 'Micro-Trains', _era: 'mtl_n', _tab: 'Micro-Trains N', rowId: 'TNS2' };
      const AT = { itemNum: '10005152', variation: '', itemType: 'Boxcar', roadName: 'CSX', manufacturer: 'Atlas', _era: 'atlas_ho', _tab: 'Atlas HO', rowId: 'TNS3' };
      const LP = { itemNum: '6464', variation: '425', itemType: 'Boxcar', roadName: 'New Haven', manufacturer: 'Lionel', _era: 'pw', _tab: 'Lionel PW - Items', rowId: 'TNS4' };
      const BL = { itemNum: '14058', variation: '', itemType: 'Boxcar', roadName: 'Santa Fe', manufacturer: 'BLMA', _era: 'blma_n', _tab: 'BLMA N', rowId: 'TNS5' };
      const L140 = { itemNum: '140', variation: '58', itemType: 'Accessory', description: 'Automatic Banjo Signal', manufacturer: 'Lionel', _era: 'pw', _tab: 'Lionel PW - Items', rowId: 'TNS6' };
      const SC2 = { itemNum: '610 1956', variation: '', itemType: 'Science Set', manufacturer: 'Lionel', _era: 'pw', _tab: 'Lionel PW - Science', rowId: 'TNS7' };
      const L610 = { itemNum: '610', variation: '', itemType: 'Diesel', roadName: 'Erie', manufacturer: 'Lionel', _era: 'pw', _tab: 'Lionel PW - Items', rowId: 'TNS8' };
      const L464 = { itemNum: '464', variation: '', itemType: 'Accessory', description: 'Lumber Mill', manufacturer: 'Lionel', _era: 'pw', _tab: 'Lionel PW - Items', rowId: 'TNS9' };
      state.masterData = [SCI, MT, AT, LP, BL, L140, SC2, L610, L464]; _rebuildMasterIndex();
      try { window._catalogReady = () => true; } catch (e) {}
      state.masterByItemAll = null;
      state.personalData = {}; state.personalSheetId = 'SHEET'; _currentEra = 'all';
      window.buildDashboard = () => {}; window.renderBrowse = () => {}; window.showToast = () => {};
      var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
      document.getElementById('app').classList.add('active');
      const x = (q) => _extractSearchItemNum(q);
      R.E = { e1: x('10 004 627'), e2: x('101 00 821'), e3: x('10 005 152'), e4a: x('Atlas 10 005 152 CSX'), e4b: x('Micro-Trains 101 00 821 boxcar'),
        e5a: x('6464 425'), e5b: x('773 1950'), e5c: x('2343'), e5d: x('Lionel 736 berkshire'), e5e: x('4-6-4 hudson 773'),
        e5f: x('140 58'), e5g: x('610 1956'), e7: x('101 00 822'), e8: x('2343P 10 004 627'), e9: x('Atlas 10 004 627'),
        e10: x('6464 425 1956'), e11: x('1:160 101 00 821'), e12: x('4-6-4 10 004 627'), e13: x('10 004 6'), e14: x('4 6 4 hudson') };
      // Next's fallback (no exact row): a part-typed Atlas number goes to the picker, which keeps the spaces
      if (typeof _doCloseWizard === 'function' && window.wizard && wizard.steps && wizard.steps.length) { try { _doCloseWizard(); } catch (e) {} }
      await openWizard('collection'); await sleep(120);
      wizard.data.itemNum = '10 005 15';
      const _gi = (wizard.steps || []).findIndex(st => st.type === 'itemNumGrouping');
      R.NX = { gi: _gi };
      if (_gi >= 0) {
        wizard.step = _gi;
        try { await wizardNext(); } catch (eN) { R.NX.err = eN.message; }
        await sleep(150);
        R.NX.partial = (wizard.data._partialMatches || []).map(r => r.rowId);
        R.NX.num = wizard.data._partialNum || '';
      }
      // Next asks with the box AS TYPED (raw): the row those parts make
      const rr = (t) => { const r = _wizResolveAddRow(t, { raw: true }); return r ? r.rowId : ''; };
      R.N = { a: rr('10 005 152'), b: rr('101 00 821'), c: rr('140 58') };
      // the list under the box
      const list = async (typed) => {
        if (typeof _doCloseWizard === 'function' && window.wizard && wizard.steps && wizard.steps.length) { try { _doCloseWizard(); } catch (e) {} }
        await openWizard('collection'); await sleep(120);
        wizard.data.itemNum = typed;
        let el = document.getElementById('wiz-suggestions');
        if (!el) { el = document.createElement('div'); el.id = 'wiz-suggestions'; document.getElementById('wizard-modal').appendChild(el); }
        updateItemSuggestions(typed); await sleep(120);
        el = document.getElementById('wiz-suggestions');
        return (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
      };
      R.LS = { mt: await list('101 00 821'), nf: await list('10 004 627') };
      // the full background index answers too (a line not loaded)
      state.masterByItemAll = new Map([['30 012 345', [{ itemNum: '30 012 345' }]]]);
      R.E.e6 = x('30 012 345');
      state.masterByItemAll = null;

      const look = async (typed) => {
        if (typeof _doCloseWizard === 'function' && window.wizard && wizard.steps && wizard.steps.length) { try { _doCloseWizard(); } catch (e) {} }
        await openWizard('collection'); await sleep(120);
        wizard.matchedItem = null;
        wizard.data.itemNum = typed;
        let el = document.getElementById('wiz-match');
        if (!el) { el = document.createElement('div'); el.id = 'wiz-match'; document.getElementById('wizard-modal').appendChild(el); }
        lookupItem(typed); await sleep(80);
        el = document.getElementById('wiz-match');
        return { text: (el ? el.textContent : '').replace(/\s+/g, ' ').trim(), held: wizard.matchedItem ? wizard.matchedItem.rowId : '' };
      };
      R.L1 = await look('10 004 627');
      R.L2 = await look('101 00 821');
      R.L3 = await look('10 005 152');

      const n = (q) => _normalizeEnteredItemNum(q);
      R.S = { a: n('Atlas 10 004 627'), b: n('Micro-Trains 101 00 821'), c: n('10 004 627'), d: n('Atlas 10 005 152 CSX'), e: n('No. 6464 boxcar'), f: n('12345 (Ser A1)'), g: n('Lionel 1 2 12') };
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
  const E = R.E || {};
  ok('E1  "10 004 627" (grouped like a big number, in no catalog) reads as ONE number: 10004627', E.e1 === '10004627', JSON.stringify(E));
  ok('E2  "101 00 821" (spelled with spaces in the catalog) reads as that spelling', E.e2 === '101 00 821', JSON.stringify(E));
  ok('E3  "10 005 152" (in the catalog without spaces) reads as 10005152', E.e3 === '10005152', JSON.stringify(E));
  ok('E4  maker words before and words after are skipped as before', E.e4a === '10005152' && E.e4b === '101 00 821', JSON.stringify(E));
  ok('E5  anything else keeps the old rule (6464 425 → 6464, 773 1950 → 773, 2343, Lionel 736 berkshire → 736, 4-6-4 skipped → 773)', E.e5a === '6464' && E.e5b === '773' && E.e5c === '2343' && E.e5d === '736' && E.e5e === '773', JSON.stringify(E));
  ok('E5b  two words keep the old rule even when the pair would make another maker\'s number ("140 58" → 140, never BLMA 14058; "610 1956" → 610)', E.e5f === '140' && E.e5g === '610', JSON.stringify(E));
  ok('E7  three parts in no catalog and not grouped like a big number keep the old rule ("101 00 822" → 101)', E.e7 === '101', JSON.stringify(E));
  ok('E7b  a big number still being typed ("10 004 6") is read whole — no "Found: Science" flash', E.e13 === '100046', JSON.stringify(E));
  ok('E8  a run AFTER the item number is not the number ("2343P 10 004 627" → 2343P); maker words before are fine', String(E.e8).toLowerCase() === '2343p' && E.e9 === '10004627', JSON.stringify(E));
  ok('E10b  a wheel arrangement typed with spaces never joins into a short catalog number ("4 6 4 hudson" → 4, never 464)', E.e14 === '4', JSON.stringify(E));
  ok('E10  three numbers in no catalog, not grouped like a big number, keep the old rule ("6464 425 1956" → 6464)', E.e10 === '6464', JSON.stringify(E));
  ok('E11  a scale or a wheel arrangement before the number does not block it ("1:160 101 00 821", "4-6-4 10 004 627")', E.e11 === '101 00 821' && E.e12 === '10004627', JSON.stringify(E));
  const NX = R.NX || {};
  ok('N2  Next with a part-typed "10 005 15": the picker gets the Atlas row and keeps "10 005 15" as typed (not "10" → Science)', NX.gi >= 0 && (NX.partial || []).indexOf('TNS3') >= 0 && (NX.partial || []).indexOf('TNS1') < 0 && NX.num === '10 005 15', JSON.stringify(NX));
  const N = R.N || {};
  ok('N1  Next (the box as typed): "10 005 152" takes the Atlas row, "101 00 821" the Micro-Trains row; "140 58" takes no BLMA row', N.a === 'TNS3' && N.b === 'TNS2' && N.c !== 'TNS5', JSON.stringify(N));
  const LS = R.LS || {};
  ok('LS1  the list under the box shows the Micro-Trains row for "101 00 821" (its parts are not description words)', /Union Pacific/.test(LS.mt || '') && !/No item found/i.test(LS.mt || ''), LS.mt);
  ok('LS2  "10 004 627": the nothing-found box (no Science set), never the joined 10004627 shown, and the complete-catalog offer', /No item found/i.test(LS.nf || '') && !/Science/.test(LS.nf || '') && !/10004627/.test(LS.nf || '') && /complete/i.test(LS.nf || ''), LS.nf);
  ok('E6  a spaced number only the full background index holds is found that way', E.e6 === '30 012 345', JSON.stringify(E));
  const L1 = R.L1 || {};
  ok('L1  the Add screen: "10 004 627" never says Found and holds no row (was: "✓ Found: Science")', !/Found/.test(L1.text || '') && !/Science/.test(L1.text || '') && !L1.held, JSON.stringify(L1));
  ok('L2  the Add screen: "101 00 821" finds the Micro-Trains row', (R.L2 || {}).held === 'TNS2' && /Found/.test((R.L2 || {}).text || ''), JSON.stringify(R.L2));
  ok('L3  the Add screen: "10 005 152" finds the Atlas row', (R.L3 || {}).held === 'TNS3', JSON.stringify(R.L3));
  const S = R.S || {};
  ok('S1  what is saved keeps the spaces: "Atlas 10 004 627" → "10 004 627", "Micro-Trains 101 00 821" → "101 00 821", "10 004 627" as typed', S.a === '10 004 627' && S.b === '101 00 821' && S.c === '10 004 627', JSON.stringify(S));
  ok('S2  …words after it stay, and the numsave answers are unchanged ("No. 6464 boxcar" → "6464 boxcar", "12345 (Ser A1)", loose digits "Lionel 1 2 12" → "12")', S.d === '10 005 152 CSX' && S.e === '6464 boxcar' && S.f === '12345 (Ser A1)' && S.g === '12', JSON.stringify(S));

  // P — planted offenders
  const sug = read('wizard-suggestions.js'), sv = read('wizard-save.js');
  const P1 = await openApp(browser, { 'wizard-suggestions.js': plant(sug, '  if (_sp) return _sp;\n', '', 'the parts rule off') });
  const R1 = await scenario(P1.pg); await P1.ctx.close();
  ok('P1  the parts rule off turns E1 and L1 red (the Science set comes back)', (R1.E || {}).e1 !== '10004627' && /Science/.test((R1.L1 || {}).text || ''), JSON.stringify([R1.E && R1.E.e1, R1.L1]));
  const P2 = await openApp(browser, { 'wizard-save.js': plant(sv, "      if (part.join('') === tok || part.join(' ') === tok) return words.slice(i).join(' ');\n", '', 'the save\'s parts step off') });
  const R2 = await scenario(P2.pg); await P2.ctx.close();
  ok('P2  the save\'s parts step off turns S1 red (the spaces would be lost)', (R2.S || {}).a !== '10 004 627', JSON.stringify(R2.S));
  const P3 = await openApp(browser, { 'wizard-suggestions.js': plant(sug, '    if (j - i < 3) return null;\n', '    if (j - i < 2) return null;\n', 'two-word runs allowed') });
  const R3 = await scenario(P3.pg); await P3.ctx.close();
  ok('P3  two-word runs allowed turns E5b red ("140 58" becomes BLMA 14058)', (R3.E || {}).e5f !== '140', JSON.stringify(R3.E && R3.E.e5f));
  const P4 = await openApp(browser, { 'wizard-suggestions.js': plant(sug, ' && _runParts.indexOf(p) < 0);', ');', 'the parts as description words') });
  const R4 = await scenario(P4.pg); await P4.ctx.close();
  ok('P4  the parts read as description words again turns LS1 red', !/Union Pacific/.test((R4.LS || {}).mt || ''), (R4.LS || {}).mt);
  const P5 = await openApp(browser, { 'wizard-suggestions.js': plant(sug, 'if (_spR && _spR !== numLC && !_asTypedRow) numLC = _spR;', 'if (false) numLC = _spR;', 'Next as typed only') });
  const R5 = await scenario(P5.pg); await P5.ctx.close();
  ok('P5  Next reading the box only as typed turns N1 red (the Atlas row dropped)', (R5.N || {}).a !== 'TNS3', JSON.stringify(R5.N));
  const P6 = await openApp(browser, { 'wizard-suggestions.js': plant(sug, '    while (i < toks.length && _skip(toks[i])) i++;\n', '    while (i < toks.length && !/^\\d+$/.test(toks[i])) i++;\n', 'the run may start anywhere') });
  const R6 = await scenario(P6.pg); await P6.ctx.close();
  ok('P6  a run allowed to start after the item number turns E8 red', String((R6.E || {}).e8).toLowerCase() !== '2343p', JSON.stringify(R6.E && R6.E.e8));
  const wz = read('wizard.js');
  const P7 = await openApp(browser, { 'wizard.js': plant(wz, wz.slice(wz.indexOf("    const _nsRun = (typeof _rrSpacedRun"), wz.indexOf("    const _keyParts = (_nsRun ?")),
    "    const _nsRun = null;\n    const _numPart = _inputParts[0];\n    const _nsTyped = _numPart;\n", 'Next takes the first part') });
  const R7 = await scenario(P7.pg); await P7.ctx.close();
  ok('P7  Next taking the first part again turns N2 red', !(((R7.NX || {}).partial || []).indexOf('TNS3') >= 0 && (R7.NX || {}).num === '10 005 15'), JSON.stringify(R7.NX));
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + e.message); process.exit(1); });
