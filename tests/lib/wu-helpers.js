'use strict';
// tests/lib/wu-helpers.js — THE Want-Upgrade List shape helpers, lifted from
// the REAL app/app.js (2026-12-02, addlink).
//
// Since addlink, every range and blank row of the Want-Upgrade List comes from
// WISHLIST_HEADERS through rrWuRowRange / rrWuAppendRange / rrWuDataRange /
// rrWuHeaderRange / rrWuBlankRow (app.js). A harness that lifts a slice of app
// code into new Function(...) needs those helpers too — this file hands it the
// app's own text, never a typed stand-in, so a harness can never drift from
// what the app runs.
//
//   const WU = require('./lib/wu-helpers');
//   new Function(..., WU.src + '\n' + slice)          // headers + helpers
//   new Function(..., WU.helpersSrc + '\n' + slice)   // helpers only (harness
//                                                       // declares its own
//                                                       // WISHLIST_HEADERS)
//
// If app.js stops carrying any piece, this file THROWS — a missing helper is a
// loud failure, never a silent stand-in.
const fs = require('fs');
const path = require('path');

const APP = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'app.js'), 'utf8');

function braceBlock(src, head) {
  const at = src.indexOf(head);
  if (at < 0) throw new Error('wu-helpers: "' + head + '" is not in app/app.js any more');
  let i = src.indexOf('{', at), depth = 0;
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) return src.slice(at, i + 1); }
  }
  throw new Error('wu-helpers: unbalanced braces after "' + head + '"');
}

function between(src, startText, endText) {
  const a = src.indexOf(startText);
  if (a < 0) throw new Error('wu-helpers: "' + startText + '" is not in app/app.js any more');
  const b = src.indexOf(endText, a);
  if (b < 0) throw new Error('wu-helpers: "' + endText + '" not found after "' + startText + '"');
  return src.slice(a, b + endText.length);
}

const colLetterSrc = braceBlock(APP, 'function colLetter(idx)');
const headersSrc = between(APP, 'const WISHLIST_HEADERS = [', '];');
const blockSrc = between(APP, 'const RR_WU_TAB = ', braceBlock(APP, 'function rrWantIsOwn(e)'));

const NEEDED = ['function rrWuLast(', 'function rrWuCol(', 'function rrWuRowRange(', 'function rrWuAppendRange(',
  'function rrWuDataRange(', 'function rrWuHeaderRange(', 'function rrWuBlankRow(', 'function rrWantIsOwn('];
NEEDED.forEach(function (n) { if (blockSrc.indexOf(n) < 0) throw new Error('wu-helpers: ' + n + ' missing from the lifted block'); });

const helpersSrc = colLetterSrc + '\n' + blockSrc;
const src = headersSrc + '\n' + helpersSrc;

// Evaluated once, for a harness that wants the values rather than the text.
const api = new Function(src + '\nreturn { WISHLIST_HEADERS, RR_WU_TAB, colLetter, rrWuLast, rrWuCol, rrWuRowRange, rrWuAppendRange, rrWuDataRange, rrWuHeaderRange, rrWuBlankRow, rrWantIsOwn };')();

module.exports = { src, helpersSrc, headersSrc, api, _lift: { braceBlock, between } };
