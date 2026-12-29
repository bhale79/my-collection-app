#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// THE TESTS' OWN COPY OF THE LABEL READER (tests/fixtures/ocr-5.1.1)
// 2026-12-28: five Photo ID suites went red in the nightly because cdn.jsdelivr.net
// refused the reader download; the app had not changed. [stated] Brad "Yes" to
// keeping our own copy for the tests.
//   A  The four files are the exact ones (fingerprints), and the app still asks for
//      this version. When the app moves to a new reader, A goes red: replace the files.
//   B  No suite lets the reader's outside sites through. PLANTED: the old line.
//   C  Real Chromium, every outside site refused: the reader reads a label.
//      PLANTED: without our copy the same page cannot read.
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { OCR_FILES, OCR_DIR, ocrBody, ocrFulfill } = require('./lib/ocr-local');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  ocr_local_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + String(JSON.stringify(detail)).slice(0, 700))); cond ? pass++ : fail++; }

// ── A ──
for (const f of OCR_FILES) {
  let got = ''; try { got = crypto.createHash('sha256').update(ocrBody(f)).digest('hex'); } catch (e) { got = e.message; }
  T('A ' + f.file + ' is the exact file the app downloads', got === f.sha256, got);
}
const asked = [];
for (const n of fs.readdirSync(APP).filter(x => /\.(js|html)$/.test(x))) {
  const src = fs.readFileSync(path.join(APP, n), 'utf8');
  for (const m of src.match(/https:\/\/cdn\.jsdelivr\.net\/npm\/tesseract\.js[^'"\s)]*/g) || []) asked.push([n, m]);
}
T('A the app asks for the reader (scan sanity)', asked.length >= 2, asked);
T('A …and every place asks for the version we keep', asked.every(a => a[1] === OCR_FILES[0].url), asked);

// ── B ──
// a code line that names a reader site and lets the request through
const letsOut = src => src.split('\n').filter(l => !/^\s*\/\//.test(l) && /cdn\.jsdelivr\.net|tessdata\.projectnaptha\.com/.test(l) && /\.continue\(\)/.test(l));
const files = [__dirname, path.join(__dirname, 'lib')].flatMap(d => fs.readdirSync(d).filter(x => x.endsWith('.js') && x !== path.basename(__filename)).map(x => path.join(d, x)));
const out = files.filter(f => letsOut(fs.readFileSync(f, 'utf8')).length).map(f => path.basename(f));
T('B no suite goes to the reader\'s outside sites', !out.length, out);
const OLD = "    if (o.ocr && (u.startsWith('https://cdn.jsdelivr.net/') || u.startsWith('https://tessdata.projectnaptha.com/'))) return r.continue();";

// ── C ──
async function readLabel(browser, ours) {
  const pg = await browser.newPage(), refused = [];
  await pg.route('**', r => {
    const u = r.request().url();
    if (u.startsWith('file://')) return r.continue();
    if (ours && ocrFulfill(r)) return;
    refused.push(u); return r.abort();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window._ensureTesseract === 'function', null, { timeout: 15000 });
  const text = await pg.evaluate(async () => {
    try {
      const T = await window._ensureTesseract();
      const c = document.createElement('canvas'); c.width = 520; c.height = 120;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 520, 120); x.fillStyle = '#000'; x.font = '60px sans-serif'; x.fillText('LIONEL 6464', 20, 80);
      return (await T.recognize(c, 'eng')).data.text.trim();
    } catch (e) { return 'ERR ' + ((e && e.message) || e); }
  });
  await pg.close();
  return { text, refused: refused.filter(u => /tess/i.test(u)) };
}
(async function () {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  try {
    const r = await readLabel(browser, true);
    T('C every outside site refused: the reader still reads "LIONEL 6464"', r.text === 'LIONEL 6464', r);
    T('C …and asked for nothing we do not keep', !r.refused.length, r.refused);
    if (plantsOn()) {
      T('B PLANTED: the old line is caught', letsOut(OLD).length === 1);
      T('B PLANTED: a commented-out one is not', letsOut('// ' + OLD).length === 0);
      const p = await readLabel(browser, false);
      T('C PLANTED: without our copy the page cannot read', /^ERR/.test(p.text) && p.refused.length > 0, p);
    } else plantsSkipped(3);
  } catch (e) { T('crashed: ' + e.message, false); }
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  console.log(fail ? 'OCR LOCAL TESTS FAILING' : 'OCR LOCAL TESTS PASS');
  process.exit(fail ? 1 : 0);
})();
