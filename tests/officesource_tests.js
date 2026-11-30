#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════════════
// OFFICE SOURCE TESTS — officesource (PLAN_2026-11-29_OFFICE_SOURCE.md)
//
// [stated] Brad 2026-11-29 14:32 CT "Yes" (build step 1). The Office's Commit
// wrote "Wayback sweep" into the master's Source column for EVERY row it
// added (21,429 rows by 2026-11-29): the crawl_deltas reader never carried a
// row's own `source`, so _ymMasterCell fell back to those words. Now:
// the row's own source → its batch's source → "source not recorded".
// Everything here runs the REAL functions, lifted from app/yardmaster.js:
//   A  the Source cell (_ymMasterCell, items tabs AND Sets/Catalogs shapes)
//   B  the reader (_summarize) carries each row's source and its batch's
//   C  PLANTED: the old reader and the old cell each fail A / B
//   D  no "Wayback sweep" fallback is left anywhere in app/ (PLANTED: the old line is caught)
// ═════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path');
const APP = path.join(__dirname, '..', 'app');
const ym = fs.readFileSync(path.join(APP, 'yardmaster.js'), 'utf8');
const MCS = require('./lib/master-col-spec.js');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (detail === undefined ? '' : JSON.stringify(detail)))); cond ? pass++ : fail++; }
function section(t) { console.log('\n== ' + t + ' =='); }
function grab(text, head) {
  const i = text.indexOf(head);
  if (i < 0) throw new Error('missing ' + head);
  let d = 0, j = text.indexOf('{', i);
  for (let k = j; k < text.length; k++) {
    if (text[k] === '{') d++;
    else if (text[k] === '}') { d--; if (d === 0) return text.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + head);
}
const OLD_TRAIL = "    var trail = (dd.source || 'Wayback sweep') + ' \\u2014 approved ' + today + ' (Yardmaster cockpit)';";

// ── A · the Source cell ───────────────────────────────────────────────────
section('A · the Source cell says where the row came from');
function liftCell(text) {
  return new Function('MASTER_COL_SPEC', '_normHdr', grab(text, 'function _ymHeaderField(') + '\n' + grab(text, 'function _ymMasterCell(') + '\nreturn _ymMasterCell;')(MCS.MASTER_COL_SPEC, MCS._normHdr);
}
const cell = liftCell(ym);
const D = '2026-11-29', TAIL = ' — approved 2026-11-29 (Yardmaster cockpit)';
T('A1 a Trainz row → "trainz.com — approved …"', cell('Source', { num: '3125', source: 'trainz.com', batchSource: 'Trainz HO group 1' }, D, null) === 'trainz.com' + TAIL, cell('Source', { source: 'trainz.com' }, D, null));
T('A2 a row with no source of its own → its batch’s source', cell('Source', { num: '1', source: '', batchSource: 'marklin.com' }, D, null) === 'marklin.com' + TAIL);
T('A3 neither → "source not recorded" (never a guess)', cell('Source', { num: '1', source: '', batchSource: '' }, D, null) === 'source not recorded' + TAIL);
T('A4 blanks and spaces count as none', cell('Source', { num: '1', source: '   ', batchSource: '  ' }, D, null) === 'source not recorded' + TAIL);
T('A5 an older delta with no batchSource field at all still works', cell('Source', { num: '1', source: 'community submission 2026-11-20' }, D, null) === 'community submission 2026-11-20' + TAIL);
const shape = { map: { 'Set Number': 'num', 'Notes': 'notesWithTrail' } };
T('A6 a Sets / Catalogs tab’s notes trail carries the same source', cell('Notes', { num: '1464W', notes: 'boxed', source: 'cott' }, D, shape) === 'boxed — cott' + TAIL);
T('A7 the other cells are untouched (number as text, type, notes)', cell('Item Number', { num: '3125' }, D, null) === "'3125" && cell('Item Type', { type: 'Boxcar' }, D, null) === 'Boxcar' && cell('Notes', { notes: 'n' }, D, null) === 'n');

// ── B · the reader ────────────────────────────────────────────────────────
section('B · the crawl_deltas reader carries each row’s source and its batch’s');
function liftSummarize(text) {
  const stubs = 'function _colIdx(rows, name) { var h = (rows && rows[0]) || []; for (var i = 0; i < h.length; i++) if (String(h[i]) === name) return i; return -1; }\n'
    + 'function _ymColLetter(i) { return String.fromCharCode(65 + i); }\n'
    + 'function _ymBetaRows() { return []; }\n';
  return new Function(stubs + grab(text, 'function _summarize(') + '\nreturn _summarize;')();
}
const DH = ['batch_id', 'delta_id', 'action', 'proposed_tab', 'item_num', 'item_type', 'road_name', 'description', 'gauge', 'variation', 'years', 'ref_link', 'msrp', 'source', 'flag', 'status', 'decided'];
const BH = ['batch_id', 'source', 'created', 'label', 'status', 'total', 'note'];
const data = {
  crawlDeltas: [DH,
    ['CB-A', 'CB-A-00001', 'add', 'Bowser HO', '100', 'Boxcar', '', 'x', 'HO', '', '', '', '', 'trainz.com', '', 'approved', ''],
    ['CB-A', 'CB-A-00002', 'add', 'Bowser HO', '101', 'Boxcar', '', 'y', 'HO', '', '', '', '', '', '', 'approved', ''],
    ['CB-B', 'CB-B-00001', 'add', 'Marklin H0', '200', 'Boxcar', '', 'z', 'HO', '', '', '', '', '', '', 'pending', '']],
  crawlBatches: [BH, ['CB-A', 'Trainz HO crawl', '2026-11-28', 'a', 'pending', '2', ''], ['CB-B', '', '2026-11-28', 'b', 'pending', '1', '']]
};
const S = liftSummarize(ym)(data);
const by = id => S.deltas.find(x => x.id === id);
T('B1 a row’s own source is read', by('CB-A-00001').source === 'trainz.com', by('CB-A-00001'));
T('B2 every row knows its batch’s source', by('CB-A-00001').batchSource === 'Trainz HO crawl' && by('CB-A-00002').batchSource === 'Trainz HO crawl');
T('B3 a batch with no source leaves it blank (the cell then says so)', by('CB-B-00001').batchSource === '');
T('B4 reader + cell together: row source, batch source, not recorded',
  cell('Source', by('CB-A-00001'), D, null) === 'trainz.com' + TAIL && cell('Source', by('CB-A-00002'), D, null) === 'Trainz HO crawl' + TAIL && cell('Source', by('CB-B-00001'), D, null) === 'source not recorded' + TAIL);
const S2 = liftSummarize(ym)({ crawlDeltas: data.crawlDeltas });
T('B5 no crawl_batches sheet → rows still carry their own source', S2.deltas[0].source === 'trainz.com');

// ── C · planted offenders ─────────────────────────────────────────────────
section('C · PLANTED: the old code fails these checks');
const newTrailIdx = ym.indexOf("    var _src = String((dd && dd.source)");
const newTrailEnd = ym.indexOf("(Yardmaster cockpit)';", newTrailIdx) + "(Yardmaster cockpit)';".length;
const ymOldCell = newTrailIdx > 0 ? ym.slice(0, newTrailIdx) + OLD_TRAIL + ym.slice(newTrailEnd) : '';
T('C1 the new Source line was found and swapped for the old one', ymOldCell && ymOldCell.indexOf(OLD_TRAIL) > 0 && ymOldCell.indexOf('source not recorded') < 0);
const oldCell = liftCell(ymOldCell);
T('C2 PLANTED: the old cell writes "Wayback sweep" for a row with no source — A2/A3 catch it', oldCell('Source', { source: '', batchSource: 'marklin.com' }, D, null) === 'Wayback sweep' + TAIL);
const ymOldReader = ym.replace(/,\s*\n\s*\/\/ officesource \(2026-11-29[^\n]*\n(?:\s*\/\/[^\n]*\n)*\s*source: g\(r, 'source'\), batchSource: ''/, '');
T('C3 the reader’s source field was found and cut', ymOldReader !== ym && ymOldReader.indexOf("source: g(r, 'source')") < 0);
const So = liftSummarize(ymOldReader)(data);
const oldRow = So.deltas.find(x => x.id === 'CB-A-00001');
T('C4 PLANTED: the old reader loses trainz.com — B1 catches it', oldRow.source !== 'trainz.com');
T('C5 PLANTED: old reader + old cell = "Wayback sweep" on a Trainz row (the 21,429-row bug)', liftCell(ymOldCell)('Source', So.deltas.find(x => x.id === 'CB-A-00001'), D, null).indexOf('Wayback sweep') === 0);

// ── D · no fallback left anywhere ─────────────────────────────────────────
section('D · no "Wayback sweep" fallback anywhere in app/');
const quoted = /(['"`])Wayback sweep\1/;
const noComments = t => t.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map(l => l.replace(/(^|[^:'"\\])\/\/.*$/, '$1')).join('\n');
const offenders = fs.readdirSync(APP).filter(f => f.endsWith('.js')).filter(f => quoted.test(noComments(fs.readFileSync(path.join(APP, f), 'utf8'))));
T('D1 no app file writes the words "Wayback sweep" as a value (comments may name them)', offenders.length === 0, offenders);
T('D2 PLANTED: the old Source line is caught by D1’s check (comments stripped the same way)', quoted.test(noComments(OLD_TRAIL)) && quoted.test(noComments(ymOldCell)));
T('D3 …and a comment naming the words is not an offender', !quoted.test(noComments('  // it said "Wayback sweep" before')));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
