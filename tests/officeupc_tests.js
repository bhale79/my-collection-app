// ══════════════════════════════════════════════════════════════
// officeupc_tests.js — the Office writes a row's UPC into the tab's own UPC column.
//
// [stated] Brad 2026-12-29 08:53 CT "Yes" (the Bachmann crawl's UPC in its own column) and 15:08 CT "yes"
// (this app change). Until now a crawl's UPC could only ride in Notes, and the barcode Commit looked for the
// heading "UPC / Barcode" only — the Bachmann tabs say "UPC", so it would have added a SECOND UPC column.
//
// Runs the REAL _ymCommit / _ymCommitBarcodes / _ymCrawlCheck (app/yardmaster.js) in a sandbox against an
// in-memory Vault + master with the tabs' real headers (read 2026-12-29), then plants the offenders.
//
// Run:  node tests/officeupc_tests.js
// ══════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { plantsOn, plantsSkipped } = require('./lib/plants.js');
const { installMakerRule } = require('./lib/maker-rule.js');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail ? '  — ' + detail : '')); }
}

const SRC = fs.readFileSync(path.join(__dirname, '..', 'app', 'yardmaster.js'), 'utf8');
const CFG = fs.readFileSync(path.join(__dirname, '..', 'app', 'config.js'), 'utf8');
const MCS = require('./lib/master-col-spec.js');
const LAST_COL = (CFG.match(/const MASTER_READ_LAST_COL = '([A-Z]+)'/) || [])[1];
const RULE = installMakerRule({});

const OLD_DH = ['batch_id', 'delta_id', 'action', 'proposed_tab', 'item_num', 'item_type', 'road_name', 'description', 'gauge', 'variation', 'years', 'ref_link', 'msrp', 'source', 'flag', 'status', 'decided', 'image_url', 'var_desc', 'sub_type', 'notes', 'category', 'manufacturer'];
const NEW_DH = OLD_DH.concat(['upc']);      // the new column, at the END (X)
const START = ['Item Number', 'Item Type', 'Sub Type', 'Unit', 'Powered/Dummy', 'Control', 'Road Name', 'Description', 'Gauge', 'Year Produced', 'Variation', 'Variation Description', 'Reference Link', 'Notes'];
const BN_HEAD = START.concat(['MSRP', 'UPC', 'Image URL', 'Row ID']);                                                  // Bachmann N
const WM_HEAD = START.concat(['Market Value', 'Source', 'MSRP', 'UPC / Barcode', 'Stamped Markings', 'Row ID']);        // Williams O
const LGB_HEAD = START.concat(['Market Value', 'Source', 'COTT Code', 'Original Description', 'Category', 'Track Power', 'MSRP', 'Stamped Markings', 'Row ID']);  // LGB G: no UPC column
const at = (h, n) => h.indexOf(n);

function makeVault(rows, dh) {
  dh = dh || NEW_DH;
  const deltas = [dh.slice()];
  rows.forEach((x, i) => deltas.push(dh.map(h => h === 'batch_id' ? 'X' : h === 'delta_id' ? 'X-' + (i + 1) : h === 'status' ? (x.status || 'approved') : h === 'action' ? (x.action || 'add') : (x[h] || ''))));
  const line = (h, o) => h.map(k => o[k] || '');
  return { tabs: {
    crawl_batches: [['batch_id', 'source', 'created', 'label', 'status', 'total', 'note'], ['X', 'shop', '2026-12-29', 'Batch X', 'pending', String(rows.length), '']],
    crawl_deltas: deltas, submissions: [['token']], barcode_pairs: [['upc']], chores: [['a']], usage: [['a']],
    'Bachmann N': [BN_HEAD.slice(), line(BN_HEAD, { 'Item Number': '58791', Description: 'Thomas', UPC: '022899587912', 'Row ID': 'OLD1' }), line(BN_HEAD, { 'Item Number': '58792', Description: 'Percy', 'Row ID': 'OLD2' })],
    'Williams O': [WM_HEAD.slice(), line(WM_HEAD, { 'Item Number': '42751', Description: 'Sedan', 'Row ID': 'OLD3' })],
    'LGB G': [LGB_HEAD.slice(), line(LGB_HEAD, { 'Item Number': '40000', Description: 'Car', 'Row ID': 'OLD4' })]
  }, log: [], drive: [], added: [] };
}

function colIdx(letter) { let x = 0; for (const ch of letter) x = x * 26 + (ch.charCodeAt(0) - 64); return x - 1; }
function parseRange(rng) {
  const m = rng.match(/^'?([^'!]+)'?!([A-Z]+)(\d+)(?::([A-Z]+)(\d*))?$/);
  if (!m) throw new Error('bad range ' + rng);
  return { tab: m[1], c1: colIdx(m[2]), r1: +m[3], c2: m[4] ? colIdx(m[4]) : colIdx(m[2]), r2: m[5] ? +m[5] : (m[4] ? null : +m[3]) };
}
function readRange(v, rng) {
  const whole = rng.match(/^'([^']+)'!1:1$/);      // the header row read-back
  if (whole) return [v.tabs[whole[1]][0].slice()];
  const p = parseRange(rng), t = v.tabs[p.tab];
  if (!t) return [];
  const out = [];
  const last = p.r2 == null ? t.length : Math.min(p.r2, t.length);
  for (let r = p.r1; r <= last; r++) out.push((t[r - 1] || []).slice(p.c1, p.c2 + 1));
  while (out.length && out[out.length - 1].every(c => c === '' || c == null)) out.pop();
  return out;
}
function writeRange(v, rng, values) {
  const p = parseRange(rng), t = v.tabs[p.tab];
  values.forEach((vr, i) => { const r = p.r1 - 1 + i; while (t.length <= r) t.push([]); vr.forEach((c, j) => { t[r][p.c1 + j] = c; }); });
}
function res(status, body) { return { ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) }; }
function makeFetch(v) {
  return async function (url, init) {
    init = init || {};
    const method = init.method || 'GET';
    v.log.push(method + ' ' + url);
    let m;
    if ((m = url.match(/\/values:batchGet\?(.*)$/))) {
      const ranges = m[1].split('&').filter(x => x.startsWith('ranges=')).map(x => decodeURIComponent(x.slice(7)));
      return res(200, { valueRanges: ranges.map(r => ({ range: r, values: readRange(v, r) })) });
    }
    if ((m = url.match(/\/values:batchUpdate$/))) { JSON.parse(init.body).data.forEach(d => writeRange(v, d.range, d.values)); return res(200, {}); }
    if ((m = url.match(/\/values\/([^?]+)$/)) && method === 'GET') return res(200, { values: readRange(v, decodeURIComponent(m[1])) });
    if (url.match(/\/spreadsheets\/[^/]+\?fields=sheets\.properties$/)) return res(200, { sheets: Object.keys(v.tabs).map((t, i) => ({ properties: { title: t, sheetId: i + 1 } })) });
    if (url.match(/\/drive\/v3\/files\?q=/)) return res(200, { files: [{ id: 'folder1' }] });
    if (url.match(/\/upload\/drive\/v3\/files\?uploadType=multipart/)) { v.drive.push(init.body); return res(200, { id: 'bk' + v.drive.length }); }
    return res(404, { error: 'unhandled ' + method + ' ' + url });
  };
}


function boot(v, src) {
  const page = { innerHTML: '', id: 'page-yardmaster' };
  const asks = [], toasts = [], raw = [];
  const sb = {
    console, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => 0,
    state: { user: { email: 'bhale@ipd-llc.com' } }, accessToken: 'tok', fetch: makeFetch(v),
    showToast: (m) => toasts.push(String(m)), appConfirm: async (m) => { asks.push(String(m)); return true; },
    document: { getElementById: (id) => (id === 'page-yardmaster' ? page : null), querySelector: () => null, createElement: () => ({}) },
    REAL_ERA_IDS: ['bn', 'wm', 'lgb'], ERA_TABS: { bn: { items: 'Bachmann N' }, wm: { items: 'Williams O' }, lgb: { items: 'LGB G' } },
    ERAS: { bn: { manufacturer: 'Bachmann' }, wm: { manufacturer: 'Williams' }, lgb: { manufacturer: 'LGB' } },
    rrNewRowId: () => 'NEWID' + String(Math.random()).slice(2, 7), MASTER_SHEET_ID: 'master', MASTER_READ_LAST_COL: LAST_COL,
    MASTER_COL_SPEC: MCS.MASTER_COL_SPEC, _normHdr: MCS._normHdr,
    RR_CRAWL_FILE: { FORMAT: 'rr-crawl-batch-1', BATCH_ID_RE: /^CB-[A-Z0-9][A-Z0-9-]{2,60}$/, ACTIONS: ['add', 'barcode'], MAX_ROWS: 20000 },
    rrEsc: (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'),
    rrRegisterPage: () => {},
    rrEnsureGridColumns: async () => ({ widened: 1 }),
    sheetsUpdate: async (id, rng, vals) => { v.added.push(rng + '=' + vals[0][0]); writeRange(v, rng, vals); },
    // USER_ENTERED, as the real one: a leading ' is the text mark and is not stored; bare digits become a number
    sheetsAppend: async (id, range, rows) => { const tab = range.replace(/'/g, '').split('!')[0]; rows.forEach(r0 => { raw.push(r0); v.tabs[tab].push(r0.map(c => typeof c !== 'string' ? c : c.charAt(0) === "'" ? c.slice(1) : /^\d+$/.test(c) ? Number(c) : c)); }); return true; }
  };
  Object.assign(sb, RULE);
  sb.rrJsArg = (x) => sb.rrEsc(String(x == null ? '' : x).replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
  sb.window = sb; sb.encodeURIComponent = encodeURIComponent;
  vm.createContext(sb); sb.rrToday = require('./lib/rr-today.js');
  vm.runInContext(src, sb, { filename: 'yardmaster.js' });
  return { sb, page, asks, toasts, raw };
}
const tick = (ms) => new Promise(r => setTimeout(r, ms || 20));
async function run(src, rows, dh) {
  const v = makeVault(rows, dh), c = boot(v, src);
  c.sb.ymBuildPage(true);
  for (let i = 0; i < 80 && !/Catalog review queue/.test(c.page.innerHTML); i++) await tick();
  c.sb._ymBatchOpen('X', false); await tick();
  const html = c.page.innerHTML;     // the review list as it opens: the rows still pending
  await c.sb._ymCommit(); await tick(80);
  const cell = (tab, num, col) => { const t = v.tabs[tab], r = t.slice(1).find(x => String(x[0]) === num); const i = t[0].indexOf(col); return !r ? 'NO ROW' : i < 0 ? 'NO COLUMN' : (r[i] == null ? '' : r[i]); };
  return { v, c, html, cell, ask: c.asks[0] || '', heads: (t) => v.tabs[t][0] };
}
const add = (tab, num, upc, more) => Object.assign({ proposed_tab: tab, item_num: num, item_type: 'Boxcar', description: 'Item ' + num, gauge: 'N', msrp: '$35.00', source: 'shop', notes: 'store product id 9', upc }, more || {});
const bar = (tab, num, upc) => ({ action: 'barcode', proposed_tab: tab, item_num: num, description: 'UPC ' + upc, notes: 'UPC ' + upc + '; barcode_pairs row 2' });
const upcCols = (h) => h.filter(x => /upc/i.test(x)).length;

const ADDS = [add('Bachmann N', '17260', '022899172608'), add('Bachmann N', '44810', ''), add('Bachmann N', '99999', '12AB'), add('Williams O', '23702', '022899237022')];

(async () => {
  // ═══ 1. adding items ═══
  const r = await run(SRC, ADDS);
  ok('A1 a Bachmann row\'s UPC lands in the tab\'s "UPC" column', r.cell('Bachmann N', '17260', 'UPC') === '022899172608', String(r.cell('Bachmann N', '17260', 'UPC')) + ' ' + JSON.stringify(r.c.toasts));
  ok('A2 it is stored as TEXT — the leading zero is kept', typeof r.cell('Bachmann N', '17260', 'UPC') === 'string');
  ok('A3 a Williams row\'s UPC lands in "UPC / Barcode"', r.cell('Williams O', '23702', 'UPC / Barcode') === '022899237022');
  ok('A4 a row with no UPC leaves the cell blank', r.cell('Bachmann N', '44810', 'UPC') === '');
  ok('A5 something that is not a UPC is never written, and the window says so', r.cell('Bachmann N', '99999', 'UPC') === '' && / 1 UPC left out — not 8 to 14 digits\./.test(r.ask), r.ask);
  ok('A6 the window says how many carry a UPC', / 2 with a UPC\./.test(r.ask), r.ask);
  ok('A7 no column is added to a tab that has one, under either name', r.v.added.length === 0 && upcCols(r.heads('Bachmann N')) === 1 && upcCols(r.heads('Williams O')) === 1);
  ok('A8 every other cell is as before (Notes, MSRP, Row ID)', r.cell('Bachmann N', '17260', 'Notes') === 'store product id 9' && r.cell('Bachmann N', '17260', 'MSRP') === '$35.00' && /^NEWID/.test(r.cell('Bachmann N', '17260', 'Row ID')));
  ok('A9 the tab\'s own rows are untouched', r.cell('Bachmann N', '58791', 'UPC') === '022899587912' && r.cell('Bachmann N', '58792', 'UPC') === '');
  const PEND = [add('Bachmann N', '17260', '022899172608', { status: 'pending' }), add('Bachmann N', '17261', '', { status: 'pending', msrp: '40' })];
  const p0 = await run(SRC, PEND);
  ok('A10 the review row shows the UPC, and "$35.00" with ONE dollar sign', /UPC 022899172608/.test(p0.html) && /\$35\.00/.test(p0.html) && !/\$\$35/.test(p0.html));
  ok('A11 a row with no UPC shows none; a plain price still gets its dollar sign', (p0.html.match(/UPC \d/g) || []).length === 1 && /\$40/.test(p0.html));

  // ═══ 2. a tab with no UPC column ═══
  const l = await run(SRC, [add('LGB G', '41027', '4011525410276')]);
  ok('B1 the column is added once, at the END, named like the other tabs\'', l.heads('LGB G').join('|') === LGB_HEAD.concat(['UPC / Barcode']).join('|') && l.v.added.length === 1, JSON.stringify(l.v.added));
  ok('B2 and the UPC lands in it', l.cell('LGB G', '41027', 'UPC / Barcode') === '4011525410276');
  ok('B3 the window says the tab gets a new column BEFORE anything is written', /LGB G gets a new UPC \/ Barcode column at the end\./.test(l.ask), l.ask);
  const l2 = await run(SRC, [add('LGB G', '41028', ''), add('LGB G', '41029', 'n/a')]);
  ok('B4 no usable UPC = no column added', l2.v.added.length === 0 && l2.heads('LGB G').length === LGB_HEAD.length);

  // ═══ 3. today's review tab, before the "upc" heading exists ═══
  const o = await run(SRC, ADDS, OLD_DH);
  ok('C1 without the review tab\'s "upc" column everything commits as before, UPC blank', o.cell('Bachmann N', '17260', 'UPC') === '' && o.cell('Bachmann N', '17260', 'Description') === 'Item 17260' && !/UPC/.test(o.ask), o.ask);

  // ═══ 4. the barcode Commit ═══
  const b = await run(SRC, [bar('Bachmann N', '58792', '022899587929'), bar('Williams O', '42751', '022899427511')]);
  ok('D1 a barcode for a Bachmann item goes in its "UPC" column', b.cell('Bachmann N', '58792', 'UPC') === '022899587929', JSON.stringify(b.c.toasts));
  ok('D2 no second UPC column', b.v.added.length === 0 && upcCols(b.heads('Bachmann N')) === 1, JSON.stringify(b.heads('Bachmann N')));
  ok('D3 "UPC / Barcode" tabs work as before', b.cell('Williams O', '42751', 'UPC / Barcode') === '022899427511');
  const b2 = await run(SRC, [bar('Bachmann N', '58791', '099999999999')]);
  ok('D4 a DIFFERENT UPC already on a Bachmann row is held, never overwritten', b2.cell('Bachmann N', '58791', 'UPC') === '022899587912' && upcCols(b2.heads('Bachmann N')) === 1);

  // ═══ 5. loading a crawl file ═══
  const file = { format: 'rr-crawl-batch-1', batch_id: 'CB-BACHMANN-20270125', source: 's', label: 'l', rows: [{ action: 'add', item_num: '1', upc: '022899172608' }] };
  const chk = r.c.sb._ymCrawlCheck;
  const good = chk(file, NEW_DH, '2026-12-29');
  ok('E1 a crawl file with a upc column loads once the review tab has it', !good.error && good.rows[0][NEW_DH.length - 1] === '022899172608', good.error);
  ok('E2 and is refused whole before that (so the crawl\'s switch matters)', /upc/.test(chk(file, OLD_DH, '2026-12-29').error || ''));
  ok('E3 the Vault read reaches the new column (X is the ' + NEW_DH.length + 'th)', /'crawl_deltas!A1:X'/.test(SRC) && NEW_DH.length === 24);

  // ═══ 6. one owner ═══
  ok('F1 the UPC column is found in ONE place, by meaning', (SRC.match(/function _ymUpcCol\(/g) || []).length === 1 && !/indexOf\('UPC/.test(SRC));

  // ═══ 7. planted offenders ═══
  if (plantsOn()) {
    const plant = async (name, from, to, rows, caught) => {
      const n = SRC.split(from).length - 1;
      ok('planted: "' + name + '" anchor is there once', n === 1, String(n));
      const x = await run(SRC.split(from).join(to), rows);
      ok('planted offender (' + name + ') is caught', caught(x));
    };
    await plant('UPC never written', "case 'upc': return numText(_ymUpcOf(dd));", "case 'upc': return '';", ADDS, x => x.cell('Bachmann N', '17260', 'UPC') !== '022899172608');
    await plant('UPC as a number', "case 'upc': return numText(_ymUpcOf(dd));", "case 'upc': return _ymUpcOf(dd);", ADDS, x => typeof x.cell('Bachmann N', '17260', 'UPC') !== 'string');
    await plant('anything taken as a UPC', "return /^\\d{8,14}$/.test(u) ? u : '';", 'return u;', ADDS, x => x.cell('Bachmann N', '99999', 'UPC') === '12AB');
    await plant('the long heading only, as before', "if (_ymHeaderField(heads[i]) === 'upc') return i;", "if (heads[i] === 'UPC / Barcode') return i;", [bar('Bachmann N', '58792', '022899587929')], x => upcCols(x.heads('Bachmann N')) === 2);
    await plant('no column made', 'plan[t4].fresh.some(_ymUpcOf) && _ymUpcCol(plan[t4].heads) < 0', 'false', [add('LGB G', '41027', '4011525410276')], x => x.cell('LGB G', '41027', 'UPC / Barcode') === 'NO COLUMN');
    await plant('two dollar signs', ".replace(/^\\s*\\$/, '')", '', PEND, x => /\$\$35/.test(x.html));
  } else plantsSkipped(12);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  FAIL  crashed: ' + (e && e.stack)); process.exit(1); });
