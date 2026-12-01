// ══ tests/lib/swap-once-world.js ══════════════════════════════════════════
// The world of the swaponce suite (2026-11-30, PLAN_2026-11-30_TONY_SWAP_ONCE.md):
// the REAL app in real Chromium, a collection shaped like the member's file (his
// six-digit inventory numbers in Item #, the maker numbers in a custom column named
// MFR #, a set whose pieces share one inventory number), and a STAND-IN Google sheet
// in the page: every Sheets call swap-once.js makes (tabs, duplicate, add, delete,
// read, batch write, clear) is answered from window.__sheet, which keeps text and
// numbers the way Google does (USER_ENTERED: "'000123" is text, "000123" becomes 123).
// The checks read the stand-in sheet — the truth — never the app's own word.
'use strict';
const fs = require('fs'), path = require('path');
const APP = path.join(__dirname, '..', '..', 'app');
let pw = null; try { pw = require('playwright'); } catch (e) {}
const TYPES = { js: 'application/javascript', css: 'text/css' };
const rd = f => fs.readFileSync(path.join(APP, f), 'utf8');
function plant(file, from, to, what) {
  const s = rd(file), out = s.split(from).join(to);
  if (s.split(from).length !== 2) throw new Error('planted ' + what + ': the line moved or is not unique; update this test');
  return { [file]: out };
}

async function boot(browser, planted) {
  const pg = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    const clean = u.split('?')[0];
    const name = Object.keys(planted || {}).find(k => clean.endsWith('/' + k));
    if (name) return r.fulfill({ body: planted[name], contentType: TYPES[name.split('.').pop()] });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(800);
  await pg.evaluate(SETUP);
  await pg.waitForTimeout(150);
  return { pg, errs };
}

// In the page: the collection, the stand-in sheet, the fingerprint for a TEST address.
const SETUP = async () => {
  try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
  const T = PERSONAL_TAB;
  // ── the collection ──
  const recs = [];
  let row = 2;
  const mk = (o) => {
    const r = Object.assign({ owned: true, variation: '', era: 'Manual', manufacturer: 'Athearn', description: '', row: row++ }, o);
    recs.push(r); return r;
  };
  for (let i = 1; i <= 12; i++) mk({ itemNum: '0001' + String(i).padStart(2, '0'), custom3: 'ATH' + (1000 + i), inventoryId: 'INV-' + i, description: 'Boxcar ' + i });
  mk({ itemNum: '000113', custom3: '', inventoryId: 'INV-13', description: 'No maker number' });                       // blank: left alone
  mk({ itemNum: '000114', custom3: 'n/a', inventoryId: 'INV-14', description: 'Scratch built' });                     // n/a: swapped as is
  mk({ itemNum: '000115', custom3: '2300', inventoryId: 'INV-15', description: 'Linked by mistake', era: 'atlas', masterKey: 'atlas|115|V-FROM-WRONG-ROW', masterRowId: 'R-115', masterDescription: 'Wrong catalog words', variation: 'V-FROM-WRONG-ROW', roadName: 'Kept Road', groupId: 'G-15' });
  mk({ itemNum: '000116', custom3: '1,234', inventoryId: 'INV-16', description: 'A number Google would turn into 1234' });   // stays text, exactly
  mk({ itemNum: '000117', custom3: '37-1', inventoryId: 'INV-17', description: 'A number Google would turn into a date' });
  mk({ itemNum: '000118', custom3: 'ATH2000', inventoryId: 'INV-18', description: 'Rightly matched to the maker number', era: 'athearn', masterKey: 'athearn|ATH2000|', masterRowId: 'R-ATH2000', variation: 'V-RIGHT' });
  mk({ itemNum: 'ATH3000', custom3: 'ath3000', inventoryId: 'INV-19', description: 'Already right' });
  // a set: three pieces share inventory number 000120, one group, and a box named after that number
  mk({ itemNum: '000120', custom3: 'BB-1', inventoryId: 'INV-20', groupId: 'G-SET', description: 'Set engine' });
  mk({ itemNum: '000120', custom3: 'BB-2', inventoryId: 'INV-21', groupId: 'G-SET', description: 'Set car' });
  mk({ itemNum: '000120-BOX', custom3: '', inventoryId: 'INV-22', groupId: 'G-SET', description: 'Set box' });
  // a single item with its own box piece, a For Sale listing and an instruction sheet
  mk({ itemNum: '000130', custom3: 'WK37', inventoryId: 'INV-30', groupId: 'G-30', description: 'Caboose' });
  mk({ itemNum: '000130-BOX', custom3: '', inventoryId: 'INV-31', groupId: 'G-30', description: '' });
  // matched to the maker number, written the catalog's way (2343P) and the app's (2343-P): kept
  mk({ itemNum: '000123', custom3: '2343-P', inventoryId: 'INV-23', description: 'Matched without the dash', era: 'pw', masterKey: 'pw|2343P|1' });
  // matched by its catalog Row ID alone, to the maker number: kept
  mk({ itemNum: '000124', custom3: 'ATH2400', inventoryId: 'INV-24', description: 'Matched by Row ID only', era: 'athearn', masterRowId: 'R-2400' });
  // matched by a Row ID whose catalog row is not loaded (still loading, or gone): never judged, kept
  mk({ itemNum: '000125', custom3: 'ATH2500', inventoryId: 'INV-25', description: 'Row ID not loaded', era: 'athearn', masterRowId: 'R-NOT-LOADED' });
  // a wrong match, but the variation is HIS OWN (not the wrong row's 'A'): kept
  mk({ itemNum: '000126', custom3: 'AT126', inventoryId: 'INV-26', description: 'His own variation', era: 'atlas', masterKey: 'atlas|126|A', variation: 'MY-OWN' });
  // the box of the wrongly matched INV-15, carrying the wrong row's variation: follows the number and loses it
  mk({ itemNum: '000115-BOX', custom3: '', inventoryId: 'INV-33', groupId: 'G-15', description: '', variation: 'V-FROM-WRONG-ROW' });
  state.personalData = {};
  recs.forEach(r => { state.personalData[r.inventoryId] = r; });
  state.forSaleData = { 'INV-30': { itemNum: '000130', variation: '', condition: '8', inventoryId: 'INV-30', row: 2 } };
  state.isData = { 'IS-1': { sheetNum: '000130-IS', linkedItem: '000130', groupId: 'G-30', inventoryId: 'INV-32', row: 2 } };
  state.upgradeData = {}; state.wantData = {}; state.soldData = {}; state.partsData = {};
  state.masterData = state.masterData || []; if (typeof _rebuildMasterIndex === 'function') _rebuildMasterIndex();
  state.masterByRowId = new Map([['R-2400', { itemNum: 'ATH2400', rowId: 'R-2400' }]]);
  state.personalSheetId = 'TESTSHEET'; state.pageSize = 50;
  accessToken = 'TEST-PASS';   // the stand-in sheet answers every call; no real Google
  window.buildDashboard = () => {}; window.showToast = function (m) { (window.__toasts = window.__toasts || []).push(String(m)); };
  window.forceRefreshData = async function () {};
  window.appConfirm = async function () { return window.__confirm !== false; };
  // the named custom column
  rrPrefWrite('lv_label_custom3', 'MFR #'); rrPrefWrite('lv_custom3_enabled', 'true');
  // ── the stand-in sheet ──
  const head = PERSONAL_HEADERS.slice();
  const toSheet = (v) => { v = String(v == null ? '' : v); return v.charAt(0) === "'" ? v.slice(1) : v; };
  const mcRows = [head].concat(recs.map(r => rrRecordRow(r).map(toSheet)));
  window.__sheet = { nextId: 10, calls: [], writes: 0, tabs: {
    [T]: { id: 1, grid: { rows: 1000, cols: Math.max(60, head.length + 5) }, rows: mcRows },
    'For Sale': { id: 2, grid: { rows: 1000, cols: 26 }, rows: [['Item Number', 'Variation', 'Condition', 'Asking', 'Date', 'Notes', 'Orig', 'Est', 'Inventory ID', 'Maker'], ['000130', '', '8', '', '', '', '', '', 'INV-30', 'Athearn']] },
    'Instruction Sheets': { id: 3, grid: { rows: 1000, cols: 26 }, rows: [IS_HEADERS.slice(), ['000130-IS', '000130', '', '', '', '', 'INV-32', 'G-30', '', '', '']] },
  } };
  window.__orig = JSON.parse(JSON.stringify(window.__sheet.tabs));
  const colNum = (L) => { let n = 0; for (const c of L) n = n * 26 + (c.charCodeAt(0) - 64); return n; };
  const parse = (range) => {
    const i = range.lastIndexOf('!'); const tab = range.slice(0, i).replace(/^'|'$/g, ''); const a = range.slice(i + 1);
    const m = /^([A-Z]+)(\d*)(?::([A-Z]+)(\d*))?$/.exec(a);
    return { tab, c1: colNum(m[1]), r1: m[2] ? +m[2] : 1, c2: m[3] ? colNum(m[3]) : colNum(m[1]), r2: m[4] ? +m[4] : (m[3] ? 1e6 : (m[2] ? +m[2] : 1e6)) };
  };
  const store = (v) => {   // USER_ENTERED, as Google does it: numbers, 1,234, $5, 50%, dates, TRUE
    if (typeof v !== 'string') return v;
    if (v.charAt(0) === "'") return v.slice(1);
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(v)) return Number(v.replace(/,/g, ''));
    if (/^\$\d+(\.\d+)?$/.test(v)) return Number(v.slice(1));
    if (/^\d+(\.\d+)?%$/.test(v)) return Number(v.slice(0, -1)) / 100;
    if (/^\d{1,4}[-\/]\d{1,2}([-\/]\d{1,4})?$/.test(v)) return 45000 + v.length;   // a date serial
    if (/^(true|false)$/i.test(v)) return /^true$/i.test(v);
    return v;
  };
  const ok = (body) => Promise.resolve(new Response(JSON.stringify(body || {}), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  // Google refuses ANY cell past a tab's rows or columns ("exceeds grid limits"), the whole request
  const tooBig = (t, p) => t && t.grid && (p.c1 > t.grid.cols || (p.c2 !== 1e6 && p.c2 > t.grid.cols) || p.r1 > t.grid.rows);
  const gridFail = () => Promise.resolve(new Response('{"error":{"message":"Range exceeds grid limits"}}', { status: 400 }));
  const fail = () => Promise.resolve(new Response('{"error":{"message":"stand-in failure"}}', { status: 500 }));
  const realFetch = window.fetch.bind(window);
  window.fetch = function (url, opts) {
    url = String(url);
    if (!/sheets\.googleapis\.com/.test(url)) return realFetch(url, opts);
    const S = window.__sheet, method = (opts && opts.method) || 'GET';
    S.calls.push(method + ' ' + decodeURIComponent(url.replace(/^.*spreadsheets\/[^/?:]+/, '')));
    const body = opts && opts.body ? JSON.parse(opts.body) : {};
    if (/\/values:batchUpdate$/.test(url)) {
      S.writes++;
      const raw = body.valueInputOption === 'RAW';
      if (window.__failOnWrite && S.writes === window.__failOnWrite) return fail();
      for (const d of (body.data || [])) {
        const p = parse(d.range), t = S.tabs[p.tab];
        if (t && t.grid && (p.c1 - 1 + Math.max(0, ...d.values.map(r => r.length)) > t.grid.cols || p.r1 - 1 + d.values.length > t.grid.rows)) return gridFail();
      }
      (body.data || []).forEach(d => {
        const p = parse(d.range), t = S.tabs[p.tab]; if (!t) return;
        d.values.forEach((r, ri) => r.forEach((v, ci) => {
          const R = p.r1 - 1 + ri, C = p.c1 - 1 + ci;
          while (t.rows.length <= R) t.rows.push([]);
          while (t.rows[R].length <= C) t.rows[R].push('');
          t.rows[R][C] = raw ? v : store(v);
        }));
      });
      return ok({});
    }
    let m = /\/values\/([^?]+):clear/.exec(url);
    if (m) {   // clear: only the cells in the range asked for
      const p = parse(decodeURIComponent(m[1])), t = S.tabs[p.tab];
      if (tooBig(t, p)) return gridFail();
      if (t) t.rows.forEach((row, ri) => { if (ri + 1 < p.r1 || ri + 1 > p.r2) return; for (let ci = p.c1 - 1; ci < Math.min(row.length, p.c2); ci++) row[ci] = ''; });
      if (t) while (t.rows.length && t.rows[t.rows.length - 1].every(v => v === '' || v == null)) t.rows.pop();
      return ok({});
    }
    m = /\/values\/([^?]+)\?/.exec(url) || /\/values\/([^?]+)$/.exec(url);
    if (m && method === 'GET') {
      const p = parse(decodeURIComponent(m[1])), t = S.tabs[p.tab];
      if (p.tab === 'Swap log' && p.c1 === 13) {   // the claim: __stealToken = every read; __stealFrom = n → from the nth read on
        S.m1 = (S.m1 || 0) + 1;
        if (window.__onM1 && window.__onM1.at === S.m1) window.__onM1.fn();   // another screen acts at this exact moment
        if (window.__stealToken || (window.__stealFrom && S.m1 >= window.__stealFrom)) {
          const L = S.tabs['Swap log']; while (L.rows.length < 1) L.rows.push([]); while (L.rows[0].length < 13) L.rows[0].push('');
          L.rows[0][12] = 'starting another-screen';   // another screen's token really is in the cell now
        }
      }
      if (tooBig(t, p)) return gridFail();
      if (!t) return Promise.resolve(new Response('{"error":{"message":"Unable to parse range"}}', { status: 400 }));
      const out = t.rows.slice(p.r1 - 1, Math.min(p.r2, t.rows.length)).map(r => (r || []).slice(p.c1 - 1, p.c2));
      return ok({ values: out });
    }
    if (/:batchUpdate$/.test(url)) {
      // Google applies a request list together or not at all: a copy onto a name in use is refused
      const names = new Set(Object.keys(S.tabs));
      for (const rq of (body.requests || [])) {
        if (rq.deleteSheet) Object.keys(S.tabs).forEach(k => { if (S.tabs[k].id === rq.deleteSheet.sheetId) names.delete(k); });
        const nm = rq.duplicateSheet ? rq.duplicateSheet.newSheetName : rq.addSheet ? rq.addSheet.properties.title : null;
        if (nm) { if (names.has(nm)) return Promise.resolve(new Response('{"error":{"message":"A sheet with the name already exists"}}', { status: 400 })); names.add(nm); }
      }
      (body.requests || []).forEach(rq => {
        if (rq.appendDimension) Object.keys(S.tabs).forEach(k => { const t = S.tabs[k]; if (t.id === rq.appendDimension.sheetId) { t.grid = t.grid || { rows: 1000, cols: 26 }; t.grid[rq.appendDimension.dimension === 'ROWS' ? 'rows' : 'cols'] += rq.appendDimension.length; } });
        if (rq.deleteSheet) Object.keys(S.tabs).forEach(k => { if (S.tabs[k].id === rq.deleteSheet.sheetId) delete S.tabs[k]; });
        if (rq.duplicateSheet) {
          const src = Object.keys(S.tabs).find(k => S.tabs[k].id === rq.duplicateSheet.sourceSheetId);
          S.tabs[rq.duplicateSheet.newSheetName] = { id: S.nextId++, grid: Object.assign({}, S.tabs[src].grid), rows: JSON.parse(JSON.stringify(S.tabs[src].rows)) };
        }
        if (rq.addSheet) { const g = rq.addSheet.properties.gridProperties || {}; S.tabs[rq.addSheet.properties.title] = { id: S.nextId++, grid: { rows: g.rowCount || 1000, cols: g.columnCount || 26 }, rows: [] }; }
      });
      return ok({});
    }
    if (/\?fields=/.test(url) || method === 'GET') return ok({ sheets: Object.keys(S.tabs).map(k => ({ properties: { sheetId: S.tabs[k].id, title: k, gridProperties: { rowCount: (S.tabs[k].grid || {}).rows || 1000, columnCount: (S.tabs[k].grid || {}).cols || 26 } } })) });
    return ok({});
  };
  // a TEST address and its fingerprint (never a real member's)
  const enc = new TextEncoder().encode('tester@example.test');
  const buf = await crypto.subtle.digest('SHA-256', enc);
  window.__testPrint = Array.from(new Uint8Array(buf)).map(b => ('0' + b.toString(16)).slice(-2)).join('');
  RR_SWAP_ONCE.who = [window.__testPrint];
  window.__signIn = (email) => { state.user = { name: 'Tester', email: email }; };
  window.__signIn('tester@example.test');
  var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
  document.getElementById('app').classList.add('active');
  showPage('browse'); filterOwned();
  // helpers the checks read
  window.__cell = (tab, row, field) => { const t = window.__sheet.tabs[tab]; if (!t) return undefined; const i = PERSONAL_FIELD_INDEX[field]; return ((t.rows[row - 1] || [])[i]); };
  window.__rowOf = (inv) => { const t = window.__sheet.tabs[PERSONAL_TAB]; const i = PERSONAL_FIELD_INDEX.inventoryId; return t.rows.findIndex(r => r && r[i] === inv) + 1; };
  window.__wait = ms => new Promise(r => setTimeout(r, ms));
  window.__card = () => { const c = document.getElementById('rr-swap-once-card'); return c ? c.getAttribute('data-mode') : null; };
};

module.exports = { pw, boot, plant, APP };
