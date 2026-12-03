// ══════════════════════════════════════════════════════════════
// officemaker_tests.js — the Office Commit tells two makers' same number apart
// on a tab with a Manufacturer column, and writes the maker into that column.
//
// [stated] Brad 2026-12-02 "Yes, build it" (PLAN_2026-12-01_OFFICE_COMMIT_BY_MAKER,
// Chat 2 of PLAN_2026-12-02_TRAINZ_REST). Other HO Brands holds many makers and
// makers reuse numbers: 5,177 of the 21,131 Trainz HO rows of 2026-12-01 share a
// number with another maker's row, and the number-only Commit held every one.
//
// This suite runs the REAL _ymCommit (app/yardmaster.js) in a sandbox against an
// in-memory Vault + master, with the app's REAL maker rule (config.js rrMakerSame,
// through tests/lib/maker-rule.js), and checks what was appended, what each row's
// Manufacturer cell says, and what the confirm box said. Then it plants the
// offenders (the old number-only key among them) and proves each is caught.
//
// Run:  node tests/officemaker_tests.js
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

// ── the in-memory Vault + master ───────────────────────────────
// The Office's review tab with the new 'manufacturer' column at the END (W).
const DH = ['batch_id', 'delta_id', 'action', 'proposed_tab', 'item_num', 'item_type', 'road_name', 'description', 'gauge', 'variation', 'years', 'ref_link', 'msrp', 'source', 'flag', 'status', 'decided', 'image_url', 'var_desc', 'sub_type', 'notes', 'category', 'manufacturer'];
const OHB = 'Other HO Brands';
// the real tab's header (2026-12-02 read), Manufacturer after Image URL
const OHB_HEAD = ['Item Number', 'Item Type', 'Sub Type', 'Unit', 'Powered/Dummy', 'Control', 'Road Name', 'Description', 'Gauge', 'Year Produced', 'Variation', 'Variation Description', 'Reference Link', 'Notes', 'Market Value', 'Source', 'COTT Code', 'Original Description', 'Category', 'Track Power', 'MSRP', 'UPC / Barcode', 'Stamped Markings', 'Row ID', 'Image URL', 'Manufacturer'];
const M = OHB_HEAD.indexOf('Manufacturer'), V = OHB_HEAD.indexOf('Variation'), D = OHB_HEAD.indexOf('Description');

function makeVault() {
  const deltas = [DH.slice()];
  let n = 0;
  const row = (num, tab, maker, desc, status) => {
    const r = DH.map(() => '');
    n++; r[0] = 'X'; r[1] = 'X-' + String(n).padStart(4, '0'); r[2] = 'add'; r[3] = tab;
    r[4] = num; r[5] = 'Freight Car'; r[7] = desc; r[8] = 'HO'; r[13] = 'trainz.com'; r[15] = status || 'approved'; r[16] = '2026-12-02';
    r[DH.indexOf('manufacturer')] = maker;
    return r;
  };
  deltas.push(row('3003', OHB, 'Faller', 'Faller 3003 — a different item from the Life-Like 3003 on the tab'));   // IN (another maker)
  deltas.push(row('3003', OHB, 'Life-Like', 'Life-Like 3003 again'));                                          // HELD — same maker already on the tab
  deltas.push(row('3003', OHB, 'Faller', 'Faller 3003 second copy'));                                          // HELD — same maker twice in this batch
  deltas.push(row('7777', OHB, 'Rapido', 'Rapido 7777'));                                                      // IN
  deltas.push(row('7777', OHB, 'Preiser', 'Preiser 7777'));                                                    // IN — two makers inside the load
  deltas.push(row('4004', OHB, 'Varney', 'Varney 4004'));                                                      // HELD — the tab has a 4004 with a BLANK maker
  deltas.push(row('8888', OHB, '', '8888 maker unknown'));                                                     // IN (first of its number)
  deltas.push(row('8888', OHB, 'Bowser', 'Bowser 8888'));                                                      // HELD — a blank maker in the batch: number only
  deltas.push(row('1001', OHB, 'ulrich', 'ulrich 1001, other spelling'));                                      // HELD — same maker as the tab's Ulrich 1001
  deltas.push(row('9999', OHB, 'MTH', 'MTH 9999'));                                                            // IN
  deltas.push(row('9999', OHB, 'M.T.H.', 'M.T.H. 9999'));                                                      // HELD — the same maker by the app's rule
  deltas.push(row('6006', OHB, 'Campbell Scale Models', 'Campbell 6006 — NOT Model Power, whatever the first word says'));  // IN
  deltas.push(row('6007', OHB, 'Barclay', 'Barclay 6007'));                                                    // IN — Bar Mills is another company
  deltas.push(row('9100', OHB, "Mike's Train House", 'MTH 9100 under its full name'));                    // HELD — same maker by KEY only (mth)
  deltas.push(row('9101', OHB, 'Wm. K. Walthers Inc', 'Walthers 9101 under its company name'));               // HELD — tab says "Walthers Mainline" (key walthers)
  deltas.push(row('3100', OHB, 'Faller', 'Faller 3100'));                                                     // HELD — a blank maker in the batch for 3100 → number only
  deltas.push(row('3100', OHB, '', '3100 maker unknown'));                                                    // HELD — number only, already on the tab
  deltas.push(row('9200', OHB, 'Rail-King', 'Rail-King 9200'));                                              // HELD — a chain: Rail-King = RailKing (punctuation), RailKing = MTH (key)
  deltas.push(row('9200', OHB, 'RailKing', 'RailKing 9200'));                                                 // HELD
  deltas.push(row('9300', OHB, 'Life Like', 'Life Like 9300, no hyphen'));                                    // HELD — "Life Like" = "Life-Like" (punctuation ignored)
  deltas.push(row('9400', OHB, 'Electrotren', 'Electrotren 9400, no accent'));                                // HELD — "Electrotren" = "Électrotren"
  deltas.push(row('9500', OHB, 'カツミ', 'Katsumi 9500'));                                                      // IN — not Tenshodo, though neither name has a-z
  deltas.push(row('5150', OHB, 'Lindberg', 'Lindberg 5150', 'rejected'));                                      // rejected — never considered
  // a tab WITHOUT a Manufacturer column — byte for byte the old number-only rule
  deltas.push(row('N10', 'Marx O', 'Marx', 'Marx N10'));                                                       // IN
  deltas.push(row('N10', 'Marx O', 'Unique Art', 'N10 by another maker'));                                    // HELD — number only on this tab
  deltas.push(row('N1', 'Marx O', 'Unique Art', 'N1 by another maker'));                                      // HELD — number already on the tab
  const batches = [['batch_id', 'source', 'created', 'label', 'status', 'total', 'note'], ['X', 'trainz.com', '2026-12-02', 'Batch X', 'pending', String(n), '']];
  const ohbRow = (num, maker, desc) => { const r = OHB_HEAD.map(() => ''); r[0] = num; r[1] = 'Freight Car'; r[D] = desc; r[M] = maker; r[OHB_HEAD.indexOf('Row ID')] = 'RID' + num + maker.replace(/\W/g, ''); return r; };
  const ohb = [OHB_HEAD.slice(), ohbRow('3003', 'Life-Like', 'Life-Like turnout'), ohbRow('1001', 'Ulrich', 'Ulrich gondola'),
               ohbRow('4004', 'Lindberg', 'Lindberg kit'), ohbRow('4004', '', 'maker not recorded'),
               ohbRow('6006', 'Model Power', 'Model Power girder bridge'), ohbRow('6007', 'Bar Mills', 'Bar Mills kit'),
               ohbRow('9100', 'MTH', 'MTH 9100'), ohbRow('9101', 'Walthers Mainline', 'Walthers 9101'), ohbRow('3100', 'Life-Like', 'Life-Like 3100'),
               ohbRow('9200', 'MTH', 'MTH 9200'), ohbRow('9300', 'Life-Like', 'Life-Like 9300'),
               ohbRow('9400', 'Électrotren', 'Électrotren 9400'), ohbRow('9500', '天賞堂', 'Tenshodo 9500')];
  const marx = [['Item Number', 'Item Type', 'Description'], ['N1', 'Boxcar', 'one'], ['N2', 'Boxcar', 'two']];
  return { tabs: { crawl_batches: batches, crawl_deltas: deltas, submissions: [['token']], barcode_pairs: [['upc']], chores: [['a']], usage: [['a']],
                   [OHB]: ohb, 'Marx O': marx }, log: [], drive: [] };
}

function colIdx(letter) { let x = 0; for (const ch of letter) x = x * 26 + (ch.charCodeAt(0) - 64); return x - 1; }
function parseRange(rng) {
  const m = rng.match(/^'?([^'!]+)'?!([A-Z]+)(\d+)(?::([A-Z]+)(\d*))?$/);
  if (!m) throw new Error('bad range ' + rng);
  return { tab: m[1], c1: colIdx(m[2]), r1: +m[3], c2: m[4] ? colIdx(m[4]) : colIdx(m[2]), r2: m[5] ? +m[5] : (m[4] ? null : +m[3]) };
}
function readRange(v, rng) {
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

function boot(v, src, makerRule) {
  const page = { innerHTML: '', id: 'page-yardmaster' };
  const asks = [], toasts = [], appended = [];
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => 0,
    state: { user: { email: 'bhale@ipd-llc.com' } },
    accessToken: 'tok',
    fetch: makeFetch(v),
    showToast: (msg) => toasts.push(String(msg)),
    appConfirm: async (msg) => { asks.push(String(msg)); return true; },
    document: { getElementById: (id) => (id === 'page-yardmaster' ? page : null), querySelector: () => null, createElement: () => ({}) },
    REAL_ERA_IDS: ['ohb', 'marx'], ERA_TABS: { ohb: { items: OHB }, marx: { items: 'Marx O' } },
    ERAS: { ohb: { manufacturer: 'Other' }, marx: { manufacturer: 'Marx' } },
    rrNewRowId: () => 'NEWID' + String(Math.random()).slice(2, 7),
    MASTER_SHEET_ID: 'master',
    MASTER_READ_LAST_COL: LAST_COL,
    MASTER_COL_SPEC: MCS.MASTER_COL_SPEC, _normHdr: MCS._normHdr,
    rrEsc: (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'),
    rrRegisterPage: () => {},
    sheetsAppend: async (id, range, rows) => { const tab = range.replace(/'/g, '').split('!')[0]; rows.forEach(r0 => { const r = r0.map(c => (typeof c === 'string' && c.charAt(0) === "'") ? c.slice(1) : c); v.tabs[tab].push(r); appended.push(tab + '|' + r[0]); }); return true; }
  };
  Object.assign(sandbox, makerRule || RULE);   // the app's ONE maker rule (config.js), as the live page has it
  sandbox.rrJsArg = (x) => sandbox.rrEsc(String(x == null ? '' : x).replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
  sandbox.window = sandbox;
  sandbox.encodeURIComponent = encodeURIComponent;
  vm.createContext(sandbox);
  sandbox.rrToday = require('./lib/rr-today.js');
  vm.runInContext(src, sandbox, { filename: 'yardmaster.js' });
  return { sandbox, page, asks, toasts, appended };
}
const tick = (ms) => new Promise(r => setTimeout(r, ms || 30));

async function runCommit(src, makerRule) {
  const v = makeVault(); const ctx = boot(v, src, makerRule);
  ctx.sandbox.ymBuildPage(true);
  for (let i = 0; i < 60 && !/Catalog review queue/.test(ctx.page.innerHTML); i++) await tick();
  ctx.sandbox._ymBatchOpen('X', false);
  await ctx.sandbox._ymCommit(); await tick(120);
  const ohb = v.tabs[OHB].slice(1);
  const rowsOf = (num) => ohb.filter(r => String(r[0]).trim() === num);
  const marx = v.tabs['Marx O'].slice(1).map(r => String(r[0]).trim());
  return { v, ctx, ohb, rowsOf, marx, ask: ctx.asks[0] || '' };
}
const makersOf = (rows) => rows.map(r => String(r[M] == null ? '' : r[M])).sort().join(',');

(async () => {
  // ═══ 1. the real file ═══
  const r = await runCommit(SRC);
  ok('the Office loaded the batch and Commit asked once', r.ctx.asks.length === 1, JSON.stringify(r.ctx.toasts));
  ok('3003: Faller goes in beside the tab\'s Life-Like 3003 (two makers, two items)', makersOf(r.rowsOf('3003')) === 'Faller,Life-Like', makersOf(r.rowsOf('3003')));
  ok('3003: the FIRST Faller copy is the one that landed', (r.rowsOf('3003').find(x => x[M] === 'Faller') || [])[D] === 'Faller 3003 — a different item from the Life-Like 3003 on the tab');
  ok('7777: Rapido AND Preiser both go in — two makers inside one load', makersOf(r.rowsOf('7777')) === 'Preiser,Rapido', makersOf(r.rowsOf('7777')));
  ok('7777: neither row gets a Variation — different makers are not variations', r.rowsOf('7777').every(x => !String(x[V] || '').trim()), JSON.stringify(r.rowsOf('7777').map(x => x[V])));
  ok('4004: Varney HELD — the tab has a 4004 whose maker is blank (the careful side)', r.rowsOf('4004').length === 2 && !r.rowsOf('4004').some(x => x[M] === 'Varney'), makersOf(r.rowsOf('4004')));
  ok('8888: a blank maker in the batch → number only → only the first 8888 lands', r.rowsOf('8888').length === 1 && r.rowsOf('8888')[0][M] === '', makersOf(r.rowsOf('8888')));
  ok('1001: "ulrich" HELD — the same maker as the tab\'s "Ulrich" by the app\'s rule', r.rowsOf('1001').length === 1, makersOf(r.rowsOf('1001')));
  ok('9999: "M.T.H." HELD — the same maker as "MTH" by the app\'s rule', r.rowsOf('9999').length === 1 && r.rowsOf('9999')[0][M] === 'MTH', makersOf(r.rowsOf('9999')));
  ok('6006: Campbell Scale Models goes in beside Model Power — exact names, not the loose first-word rule', makersOf(r.rowsOf('6006')) === 'Campbell Scale Models,Model Power', makersOf(r.rowsOf('6006')));
  ok('6007: Barclay goes in beside Bar Mills', makersOf(r.rowsOf('6007')) === 'Bar Mills,Barclay', makersOf(r.rowsOf('6007')));
  ok('9100: "Mike\'s Train House" HELD beside "MTH" — the same maker by the app\'s known-maker key', r.rowsOf('9100').length === 1, makersOf(r.rowsOf('9100')));
  ok('9101: "Wm. K. Walthers Inc" HELD beside "Walthers Mainline" — the same maker by key', r.rowsOf('9101').length === 1, makersOf(r.rowsOf('9101')));
  ok('3100: a blank maker in the batch → number only → Faller AND the blank row held (tab has Life-Like 3100)', r.rowsOf('3100').length === 1, makersOf(r.rowsOf('3100')));
  ok('9200: a chain (Rail-King = RailKing = MTH) counts as one maker → both held', r.rowsOf('9200').length === 1, makersOf(r.rowsOf('9200')));
  ok('9300: "Life Like" HELD beside "Life-Like" — punctuation and spaces ignored', r.rowsOf('9300').length === 1, makersOf(r.rowsOf('9300')));
  ok('9400: "Electrotren" HELD beside "Électrotren" — accents ignored', r.rowsOf('9400').length === 1, makersOf(r.rowsOf('9400')));
  ok('9500: カツミ goes in beside 天賞堂 — two names with no a-z are not "the same" by being empty', r.rowsOf('9500').length === 2, makersOf(r.rowsOf('9500')));
  ok('a rejected row is never considered (5150 not on the tab)', r.rowsOf('5150').length === 0);
  ok('the Commit WRITES each row\'s maker into the Manufacturer cell', ['Faller', 'Rapido', 'Preiser', 'MTH'].every(mk => r.ohb.some(x => x[M] === mk && /^NEWID/.test(x[OHB_HEAD.indexOf('Row ID')]))), JSON.stringify(r.ohb.map(x => x[M])));
  ok('the tab\'s own rows are untouched', r.v.tabs[OHB].slice(1, 14).map(x => x[M]).join('|') === 'Life-Like|Ulrich|Lindberg||Model Power|Bar Mills|MTH|Walthers Mainline|Life-Like|MTH|Life-Like|Électrotren|天賞堂', r.v.tabs[OHB].slice(1, 14).map(x => x[M]).join('|'));
  ok('Other HO Brands: exactly 8 rows appended (3003 Faller, 7777 Rapido + Preiser, 8888, 9999 MTH, 6006 Campbell, 6007 Barclay, 9500 カツミ)', r.ctx.appended.filter(x => x.indexOf(OHB + '|') === 0).length === 8, JSON.stringify(r.ctx.appended));
  // a tab with no Manufacturer column: the old rule, byte for byte
  ok('Marx O (no Manufacturer column): N10 by two makers → number only → appended ONCE', r.marx.filter(x => x === 'N10').length === 1, JSON.stringify(r.marx));
  ok('Marx O: N1 by another maker still held — number already in master', r.marx.filter(x => x === 'N1').length === 1);
  ok('Marx O: no Manufacturer cell invented (its rows keep the tab\'s 3 columns)', r.v.tabs['Marx O'].slice(1).every(x => x.length === 3), JSON.stringify(r.v.tabs['Marx O']));
  ok('the confirm box: "Append 9 rows"', /^Append 9 rows/.test(r.ask), r.ask);
  ok('the confirm box: 12 held — number already in master (3003 Life-Like, 4004, 1001, 9100, 9101, 3100 ×2, 9200 ×2, 9300, 9400, N1)', /12 held — number already in master\./.test(r.ask), r.ask);
  ok('the confirm box: 4 held — same item twice in this batch (3003 Faller, 8888, 9999, N10)', /4 held — same item twice in this batch\./.test(r.ask), r.ask);
  ok('backups were still written before the append (one per tab)', r.v.drive.length === 2, String(r.v.drive.length));

  // ═══ 2. the keyer on its own: a tab with no Manufacturer column returns the number unchanged ═══
  const v0 = makeVault(); const c0 = boot(v0, SRC.replace('window._ymCommit = async function', 'window.__keyer = _ymCommitKeyer; window._ymCommit = async function'));
  const k0 = c0.sandbox.__keyer([['Item Number'], ['3003']], 0, -1, [{ num: '3003', manufacturer: 'Faller' }], 'num');
  ok('no Manufacturer column → keyOf("3003", "Faller") is "3003" — today\'s key exactly', k0('3003', 'Faller') === '3003' && k0('9', 'x') === '9');
  const k1 = c0.sandbox.__keyer([['Item Number', 'Manufacturer'], ['3003', 'Life-Like'], ['42', 'Faller']], 0, 1, [{ num: '3003', manufacturer: 'Faller' }, { num: '42', manufacturer: 'Faller' }], 'num');
  ok('Manufacturer column, two makers → two keys; one maker → the number alone', k1('3003', 'Life-Like') !== k1('3003', 'Faller') && k1('42', 'Faller') === '42', [k1('3003', 'Life-Like'), k1('3003', 'Faller'), k1('42', 'Faller')].join(' / '));

  // ═══ 3. one keyer for both sides; the maker from one place ═══
  const cm = SRC.slice(SRC.indexOf('window._ymCommit ='), SRC.indexOf('async function _ymStampSubmissions'));
  ok('_ymCommitKeyer is defined once', (SRC.match(/function _ymCommitKeyer\(/g) || []).length === 1);
  ok('the tab side AND the batch side both go through keyOf', /n = keyOf\(n, mfrIdx >= 0 \? r\[mfrIdx\] : ''\)/.test(cm) && /k = keyOf\(k, dd\.manufacturer\)/.test(cm));
  ok('the Manufacturer column is found by MEANING (_ymHeaderField), not by name', /f === 'manufacturer' && mfrIdx < 0/.test(cm) && !/indexOf\('Manufacturer'\)/.test(SRC));
  ok('the maker comes from the review tab\'s "manufacturer" column only (no Notes parsing)', /manufacturer: g\(r, 'manufacturer'\)/.test(SRC) && !/Manufacturer: \(/.test(SRC));
  const ms = SRC.slice(SRC.indexOf('function _ymMakerSame'), SRC.indexOf('function _ymCommitKeyer'));
  ok('the Queue button sizes its append from the live header (a fixed A:V refuses the new W column)', /encodeURIComponent\(YM\.DELTAS_TAB \+ '!A1:' \+ _ymColLetter\(dh\.length - 1\)\) \+ ':append/.test(SRC) && !/DELTAS_TAB \+ '!A1:[A-Z]+'\) \+ ':append/.test(SRC));
  ok('community submissions carry their maker in the new column too', /category: '', manufacturer: s\.mfr \|\| '' \}\)\);/.test(SRC));
  ok('makers are compared through the app\'s own name list (rrMakerNorm aliases + rrMakerKey), not the loose rrMakerSame', /var na = _ymMakerNorm\(a\), nb = _ymMakerNorm\(b\)/.test(ms) && /rrMakerKey\(a\)/.test(ms) && !/rrMakerSame\(/.test(ms));

  // ═══ 4. planted offenders — the suite must catch each ═══
  if (plantsOn()) {
    // (a) the OLD number-only key on every tab
    const kLine = 'var keyOf = _ymCommitKeyer(vals, numIdx, mfrIdx, byTab[t2], numCol.field);';
    ok('planted: the keyer line exists exactly once', SRC.split(kLine).length === 2);
    const a = await runCommit(SRC.replace(kLine, 'var keyOf = function (n) { return n; };'));
    ok('planted offender (number-only key) → Faller 3003 / Preiser 7777 held again, and the suite sees it', !a.rowsOf('3003').some(x => x[M] === 'Faller') && a.rowsOf('7777').length === 1, makersOf(a.rowsOf('3003')) + ' | ' + makersOf(a.rowsOf('7777')));
    // (b) the batch side forgets the keyer — two key rules drifting apart
    const bLine = 'k = keyOf(k, dd.manufacturer);';
    ok('planted: the batch keyer line exists exactly once', SRC.split(bLine).length === 2);
    const b = await runCommit(SRC.replace(bLine, ''));
    ok('planted offender (batch side number-only, tab side by maker) → "ulrich" 1001 lands as a DUPLICATE of the tab\'s Ulrich 1001, and the suite sees it', b.rowsOf('1001').length === 2, makersOf(b.rowsOf('1001')));
    // (c) the blank-maker rule taken out
    const cLine = 'if (e.blank || e.makers.length < 2) return;';
    ok('planted: the blank-maker line exists exactly once', SRC.split(cLine).length === 2);
    const c = await runCommit(SRC.replace(cLine, 'if (e.makers.length < 2) return;'));
    ok('planted offender (a blank tab maker no longer blocks) → Varney 4004 lands, and the suite sees it', c.rowsOf('4004').some(x => x[M] === 'Varney'), makersOf(c.rowsOf('4004')));
    // (d) the Manufacturer cell not written
    const dLine = "case 'manufacturer': return dd.manufacturer || '';";
    ok('planted: the Manufacturer cell line exists exactly once', SRC.split(dLine).length === 2);
    const d = await runCommit(SRC.replace(dLine, ''));
    ok('planted offender (maker not written) → the landed rows have a blank Manufacturer, and the suite sees it', !d.ohb.some(x => x[M] === 'Rapido'), JSON.stringify(d.ohb.map(x => x[M])));
    // (e) an exact-spelling maker rule instead of the app's
    const eBody = SRC.slice(SRC.indexOf('function _ymMakerSame(a, b) {'), SRC.indexOf('function _ymCommitKeyer'));
    const e = await runCommit(SRC.replace(eBody, 'function _ymMakerSame(a, b) { return String(a).trim() === String(b).trim(); }\n  '));
    ok('planted offender (raw spelling, no alias list / known-maker key) → "ulrich" 1001 and "M.T.H." 9999 land as new items, and the suite sees it', e.rowsOf('1001').length === 2 && e.rowsOf('9999').length === 2, makersOf(e.rowsOf('1001')) + ' | ' + makersOf(e.rowsOf('9999')));
    // (f) the maker never read from the review tab
    const fLine = "manufacturer: g(r, 'manufacturer')";
    ok('planted: the maker read exists exactly once', SRC.split(fLine).length === 2);
    const f = await runCommit(SRC.replace(fLine, "manufacturer: ''"));
    ok('planted offender (maker not read) → every number falls back to number-only and Faller 3003 is held, and the suite sees it', !f.rowsOf('3003').some(x => x[M] === 'Faller'), makersOf(f.rowsOf('3003')));
    // (g) the app's LOOSE first-word rule (rrMakerSame) instead of exact names
    const gBody = SRC.slice(SRC.indexOf('function _ymMakerSame(a, b) {'), SRC.indexOf('function _ymCommitKeyer'));
    const g = await runCommit(SRC.replace(gBody, 'function _ymMakerSame(a, b) { return rrMakerSame(a, b); }\n  '));
    ok('planted offender (the loose rrMakerSame rule) → Campbell 6006 and Barclay 6007 held as "already in master", and the suite sees it', g.rowsOf('6006').length === 1 && g.rowsOf('6007').length === 1, makersOf(g.rowsOf('6006')) + ' | ' + makersOf(g.rowsOf('6007')));
    // (h) the known-maker key branch taken out
    const hLine = 'return !!(ka && kb && ka === kb);';
    ok('planted: the key line exists exactly once', SRC.split(hLine).length === 2);
    const h = await runCommit(SRC.replace(hLine, 'return false;'));
    ok('planted offender (no known-maker key) → "Mike\'s Train House" 9100 lands beside MTH, and the suite sees it', h.rowsOf('9100').length === 2, makersOf(h.rowsOf('9100')));
    // (i) a blank maker in the BATCH no longer forces number-only
    const iLine = "if (!m) e.blank = true; else if (e.makers.indexOf(m) < 0) e.makers.push(m);";
    ok('planted: the blank-note line exists exactly once', SRC.split(iLine).length === 2);
    const i2 = await runCommit(SRC.replace(iLine, "if (!m) { if (!e.tabSide) {} } else if (e.makers.indexOf(m) < 0) e.makers.push(m);"));
    ok('planted offender (a batch blank maker ignored) → the 3100 rows land beside Life-Like 3100, and the suite sees it', i2.rowsOf('3100').length > 1, makersOf(i2.rowsOf('3100')));
    // (j) the chain union replaced by a naive overwrite
    const jLine = 'if (_ymMakerSame(e.makers[i], e.makers[j])) { var a = root(i), b = root(j); if (a !== b) up[Math.max(a, b)] = Math.min(a, b); }';
    ok('planted: the union line exists exactly once', SRC.split(jLine).length === 2);
    const j = await runCommit(SRC.replace(jLine, 'if (_ymMakerSame(e.makers[i], e.makers[j])) up[j] = i;'));
    ok('planted offender (no chain union) → Rail-King 9200 lands as a second MTH 9200, and the suite sees it', j.rowsOf('9200').length > 1, makersOf(j.rowsOf('9200')));
    // (k) punctuation no longer ignored
    const kLine2 = "if (sa && sa === sb) return true;";
    ok('planted: the punctuation line exists exactly once', SRC.split(kLine2).length === 2);
    const k2 = await runCommit(SRC.replace(kLine2, ''));
    ok('planted offender (punctuation counted) → "Life Like" 9300 lands beside "Life-Like", and the suite sees it', k2.rowsOf('9300').length === 2, makersOf(k2.rowsOf('9300')));
    // (l) the Queue append back on a fixed A:V — caught by the source check above
    const lSrc = SRC.replace("encodeURIComponent(YM.DELTAS_TAB + '!A1:' + _ymColLetter(dh.length - 1)) + ':append", "encodeURIComponent(YM.DELTAS_TAB + '!A1:V') + ':append");
    ok('planted offender (Queue append on fixed A:V) → the source check fails on it', lSrc !== SRC && /DELTAS_TAB \+ '!A1:[A-Z]+'\) \+ ':append/.test(lSrc));
    // (m) accents kept
    const mSrc = SRC.replace(".normalize('NFD').replace(/[\\u0300-\\u036f]/g, '')", '');
    ok('planted: the accent fold exists to take out', mSrc !== SRC);
    const m2 = await runCommit(mSrc);
    ok('planted offender (accents counted) → "Electrotren" 9400 lands beside "Électrotren", and the suite sees it', m2.rowsOf('9400').length === 2, makersOf(m2.rowsOf('9400')));
    // (n) the empty-name guard taken out
    const n2 = await runCommit(SRC.replace("if (sa && sa === sb) return true;", "if (sa === sb) return true;"));
    ok('planted offender (empty names equal) → カツミ 9500 held as Tenshodo, and the suite sees it', n2.rowsOf('9500').length === 1, makersOf(n2.rowsOf('9500')));
  } else plantsSkipped(23);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  FAIL  crashed: ' + (e && e.stack)); process.exit(1); });
