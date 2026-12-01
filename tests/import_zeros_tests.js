#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// IMPORT KEEPS LEADING ZEROS — 2026-12-01 (impzeros)   PLAN_2026-12-01_IMPORT_LEADING_ZEROS.md
//
// Excel can STORE 123 and SHOW 000123 (number format "000000"). Import read the stored number,
// so a member's 000123 arrived as 123 (customer Tony's Inv #). Now a cell whose format is zeros
// only is read the way Excel shows it; every other cell exactly as before.
//
// Real Chromium runs the REAL reader (_impLoadFile in import-ui.js) on a real .xlsx written by
// ExcelJS here — the same library the app loads — and reads what the reader hands on.
//   Z1  a zeros-format column: plain numbers AND formulas (=A2+1) arrive as Excel shows them
//       (000001, 000002, 000123); a number longer than its format keeps every digit (123456)
//   Z2  every other cell exactly as before: a plain number with no format (123), a "0" format,
//       a "0.00" format, money, #,##0, a date, text that already has zeros ("000777"), a blank,
//       a negative number and a fraction in a zeros format (left alone)
//   Z3  the helper alone, on every shape the reader can meet (numbers, formulas, odd formats)
//   Z4  what the reader hands on is written so Google keeps the zero (rrSheetCell → '000123)
//   Z5  the customer's own file, when it is on this machine (never committed): every Inv # is six
//       digits, exactly as Excel shows it (skipped, and said so, when the file is not here)
//   PLANTED  P1 drop the format check · P2 pad every number · P3 the reader skips the helper ·
//            P4 formulas not padded · P5 the "[$]" tag of the customer's own format not looked past
//            — each must turn a check red.
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const { plantsOn, plantsSkipped } = require('./lib/plants.js');
let pw, ExcelJS;
try { pw = require('playwright'); } catch (e) { console.log('FAILED  —  import_zeros_tests needs playwright and it is not installed.'); process.exit(1); }
try { ExcelJS = require('exceljs'); } catch (e) { console.log('FAILED  —  import_zeros_tests needs exceljs (devDependency — npm install).'); process.exit(1); }
const ROOT = path.join(__dirname, '..');
const EXCELJS_DIST = path.join(ROOT, 'node_modules', 'exceljs', 'dist', 'exceljs.min.js');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail).slice(0, 600))); cond ? pass++ : fail++; }

// A planted copy of an app file: the anchor must be there exactly once.
function planted(file, from, to, id) {
  const src = fs.readFileSync(path.join(ROOT, 'app', file), 'utf8');
  const n = src.split(from).length - 1;
  if (n !== 1) throw new Error('planted ' + id + ': the line moved (' + n + ' matches); update this test');
  return { file, code: src.replace(from, to) };
}

async function workbook() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Archive');
  ws.addRow(['Inv #', 'Plain', 'Zero fmt', 'Two dp', 'Money', 'Thousands', 'Bought', 'Text zeros', 'Blank', 'Odd']);
  const rows = [
    [1, 123, 5, 1.5, 12.5, 1234, new Date(Date.UTC(2020, 4, 17)), '000777', null, -4],
    [null, 7, 0, 2, 3, 1000000, new Date(Date.UTC(1999, 0, 2)), '0042', null, 2.5],
    [123, 45, 9, 0.25, 0.5, 12, new Date(Date.UTC(2024, 11, 31)), 'ABC', null, 123456],
  ];
  rows.forEach(r => ws.addRow(r));
  // the second Inv # is a formula, as in the customer's file (=A2+1), with its result kept
  ws.getCell('A3').value = { formula: 'A2+1', result: 2 };
  for (let r = 2; r <= 4; r++) {
    ws.getCell('A' + r).numFmt = r === 2 ? '000000' : '[$]000000';   // the customer's own file uses "[$]000000"
    ws.getCell('C' + r).numFmt = '0';
    ws.getCell('D' + r).numFmt = '0.00';
    ws.getCell('E' + r).numFmt = '"$"#,##0.00';
    ws.getCell('F' + r).numFmt = '#,##0';
    ws.getCell('G' + r).numFmt = 'yyyy-mm-dd';
    ws.getCell('J' + r).numFmt = '0000';   // -4, 2.5 (left alone) and 123456 (longer than the format)
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const PAGE = '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><div id="imp-body"></div></body></html>';

async function readWith(browser, buf, plant) {
  const pg = await browser.newPage();
  const errs = [];
  pg.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await pg.setContent(PAGE);
  await pg.addScriptTag({ path: EXCELJS_DIST });
  for (const f of ['config.js', 'sheets.js', 'import-core.js', 'import-ui.js']) {
    if (plant && plant.file === f) await pg.addScriptTag({ content: plant.code });
    else await pg.addScriptTag({ path: path.join(ROOT, 'app', f) });
  }
  const out = await pg.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    let got = null;
    window._impBody = () => document.getElementById('imp-body');
    window._impAfterParse = (tabs) => { got = tabs; };
    _imp = { step: 'entry', tabs: [], palette: null };   // as the import window starts it (rrImportOpen)
    await _impLoadFile(new File([bytes], 'test.xlsx'));
    if (!got) return { err: document.getElementById('imp-body').textContent.slice(0, 200) };
    return got.map(t => ({ name: t.name, headers: t.headers, rows: t.rows.map(r => Array.from({ length: t.headers.length }, (_, i) => rrImpNormCell(r.cells[i]))) }));
  }, buf.toString('base64'));
  out.errs = errs;
  await pg.close();
  return out;
}

function col(tab, name) { const i = tab.headers.indexOf(name); return tab.rows.map(r => r[i]); }

const CHECK = {
  z1: t => { const a = col(t, 'Inv #'), j = col(t, 'Odd'); return a[0] === '000001' && a[1] === '000002' && a[2] === '000123' && j[2] === '123456'; },
  z2: t => {
    const g = n => col(t, n);
    return g('Plain').join() === '123,7,45' && g('Zero fmt').join() === '5,0,9' && g('Two dp').join() === '1.5,2,0.25'
      && g('Money').join() === '12.5,3,0.5' && g('Thousands').join() === '1234,1000000,12'
      && g('Bought').join() === '2020-05-17,1999-01-02,2024-12-31' && g('Text zeros').join() === '000777,0042,ABC'
      && g('Blank').join() === ',,' && g('Odd')[0] === '-4' && g('Odd')[1] === '2.5';
  },
};

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await pw.chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  try {
    const buf = await workbook();
    const r = await readWith(browser, buf, null);
    const tab = Array.isArray(r) ? r[0] : null;
    if (!tab) console.log('READ: ' + JSON.stringify(r).slice(0, 400));   // why the reader refused, when it did
    T('Z1 a zeros-format column: numbers and formulas arrive as Excel shows them (000001, 000002, 000123); longer keeps every digit', !!tab && CHECK.z1(tab), tab && [col(tab, 'Inv #'), col(tab, 'Odd')]);
    T('Z2 every other cell exactly as before (plain, 0, 0.00, money, #,##0, date, text zeros, blank, negative, fraction)', !!tab && CHECK.z2(tab), tab);

    // Z3 the helper alone
    const core = require(path.join(ROOT, 'app', 'import-core.js'));
    const zp = core.rrImpZeroPad;
    const z3 = [
      [zp(123, '000000'), '000123'], [zp(1234567, '000000'), '1234567'], [zp(0, '0000'), '0000'],
      [zp(123, '0'), 123], [zp(123, '0.00'), 123], [zp(123, '#,##0'), 123], [zp(123, ''), 123], [zp(123, undefined), 123],
      [zp(-5, '000'), -5], [zp(2.5, '000'), 2.5], [zp('42', '000000'), '42'], [zp(null, '000'), null],
      [zp(7, '000;(000)'), '007'], [zp(5, '[$]000000'), '000005'], [zp(5, '[$-409]0000'), '0005'], [zp(5, '[Red]000'), '005'],
      [zp(5, '[<100]000'), 5], [zp(5, '[$]0.00'), 5], [JSON.stringify(zp({ formula: 'A2+1', result: 2 }, '000000')), JSON.stringify({ formula: 'A2+1', result: '000002' })],
      [JSON.stringify(zp({ formula: 'B2', result: 'x' }, '000000')), JSON.stringify({ formula: 'B2', result: 'x' })],
    ];
    const z3bad = z3.map((p, i) => [i, p[0], p[1]]).filter(p => p[1] !== p[2]);
    T('Z3 the helper: only whole, non-negative numbers in a zeros-only format are padded; everything else untouched', z3bad.length === 0, z3bad);

    // Z4 the save side keeps the zero
    const sheetsSrc = fs.readFileSync(path.join(ROOT, 'app', 'sheets.js'), 'utf8');
    const rrSheetCell = new Function(sheetsSrc.slice(sheetsSrc.indexOf('function rrSheetCell('), sheetsSrc.indexOf('function rrSheetCells(')) + '; return rrSheetCell;')();
    T('Z4 what the reader hands on is written so Google keeps the zero (000123 → \'000123)', rrSheetCell('000123') === "'000123" && rrSheetCell('000001') === "'000001", [rrSheetCell('000123')]);

    // Z5 the customer's own file, when it is here (read only; never committed)
    const own = process.env.RR_ZEROS_FILE || '/mnt/user-data/uploads/TheRailRoster/TheRailRoster/_Claude_Work_Files/customer_cygvan/RR Archive.xlsx';
    if (fs.existsSync(own)) {
      const ro = await readWith(browser, fs.readFileSync(own), null);
      const t5 = Array.isArray(ro) ? ro[0] : null;
      const inv = t5 ? col(t5, t5.headers.find(h => /^inv\s*#?$/i.test(h)) || 'Inv #') : [];
      const bad = inv.filter(v => !/^\d{6}$/.test(v));
      T('Z5 the customer\'s own file: every Inv # arrives as six digits, as Excel shows it (' + inv.length + ' rows)', inv.length > 300 && bad.length === 0, { rows: inv.length, bad: bad.slice(0, 5), first: inv.slice(0, 3) });
    } else console.log('SKIP  Z5 the customer\'s own file is not on this machine (it is on Brad\'s PC, never committed)');

    const errs = (r.errs || []);
    T('Z0 no page errors', errs.length === 0, errs);

    const P = {
      P1: ['the format check dropped', () => planted('import-core.js', "  if (!/^0{2,}$/.test(f)) return v;", "  f = f || '000000';", 'P1'), 'z1z2'],
      P2: ['every number padded', () => planted('import-core.js', "  if (!/^0{2,}$/.test(f)) return v;", "  f = '000000';", 'P2'), 'z2'],
      P3: ['the reader skips the helper', () => planted('import-ui.js', ".map(function (v, i) { return rrImpZeroPad(v, row.getCell(i + 1).numFmt); });", ";", 'P3'), 'z1'],
      P5: ['the [$] tag not looked past', () => planted('import-core.js', "    .replace(/\\[\\$[^\\]]*\\]/g, '')\n", '', 'P5'), 'z1'],
      P4: ['formulas not padded', () => planted('import-core.js', "    var q = pad(v.result);", "    var q = null;", 'P4'), 'z1'],
    };
    if (plantsOn()) {
      for (const id of Object.keys(P)) {
        let red;
        if (!tab || !CHECK.z1(tab) || !CHECK.z2(tab)) { T('PLANTED ' + id + ' — not tried: the plain run did not pass', false, null); continue; }
        try {
          const rr = await readWith(browser, buf, P[id][1]());
          const tt = Array.isArray(rr) ? rr[0] : null;
          red = !tt || (P[id][2] === 'z1z2' ? !(CHECK.z1(tt) && CHECK.z2(tt)) : !CHECK[P[id][2]](tt));
        } catch (e) { red = 'ERR ' + e.message; }
        T('PLANTED ' + id + ' (' + P[id][0] + ') → ' + P[id][2].toUpperCase() + ' goes red', red === true, red);
      }
    } else plantsSkipped(Object.keys(P).length);
  } finally { await browser.close(); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILED'); process.exit(1); }
})().catch(e => { console.log('FAILED  —  ' + e.message); process.exit(1); });
