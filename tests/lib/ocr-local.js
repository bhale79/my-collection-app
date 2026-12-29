// The free label reader (Tesseract.js) served from tests/fixtures/ocr-5.1.1/, so the
// suites that run the REAL reader never wait on cdn.jsdelivr.net.
// 2026-12-28: the nightly had 5 false reds because that site refused the download.
//
// The files are byte for byte what the app downloads (npm packages tesseract.js@5.1.1,
// tesseract.js-core@5.1.1, @tesseract.js-data/eng@1.0.0). ocr_local_tests.js checks the
// sizes and fingerprints below, and that app/ still asks for this same version: when
// the app moves to a new reader, that suite goes red until these files are replaced.
'use strict';
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..', 'fixtures', 'ocr-5.1.1');
const CDN = 'https://cdn.jsdelivr.net/npm/';
const JS = 'application/javascript; charset=utf-8';
const OCR_FILES = [
  { url: CDN + 'tesseract.js@5.1.1/dist/tesseract.min.js', file: 'tesseract.min.js', type: JS, sha256: 'a8e29918d098b2b06e1012bdaeffb4aec0445c5d5654709023e0bd1f442a80e8' },
  { url: CDN + 'tesseract.js@v5.1.1/dist/worker.min.js', file: 'worker.min.js', type: JS, sha256: 'aca1229639fc9907d86f96e825955a2b7c5716d17f3bc3acd71f9c7ab66181fc' },
  { url: CDN + 'tesseract.js-core@v5.1.1/tesseract-core-simd-lstm.wasm.js', file: 'tesseract-core-simd-lstm.wasm.js', type: JS, sha256: 'ce20eda9533cbed1e6c2b4276fbae1e0adc61b6754b5513084be601787b457cf' },
  { url: CDN + '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', file: 'eng.traineddata.gz', type: 'application/gzip', sha256: '45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91' },
];
const _byUrl = new Map(OCR_FILES.map(f => [f.url, f])), _body = new Map();
function ocrBody(f) {
  if (!_body.has(f.file)) _body.set(f.file, fs.readFileSync(path.join(DIR, f.file)));
  return _body.get(f.file);
}
// In a page.route handler: `if (ocrFulfill(r)) return;` — true when it answered the request.
function ocrFulfill(r) {
  const f = _byUrl.get(r.request().url().split('?')[0]);
  if (!f) return false;
  r.fulfill({ body: ocrBody(f), contentType: f.type, headers: { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' } });
  return true;
}
module.exports = { OCR_FILES, OCR_DIR: DIR, ocrBody, ocrFulfill };
