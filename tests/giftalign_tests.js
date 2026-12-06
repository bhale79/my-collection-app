// ═══════════════════════════════════════════════════════════════════════════
// giftalign_tests.js — 2026-12-05 (giftalign, ISSUES I-2026-12-04-01)
//
// [stated] Brad 2026-12-04 09:03 CT (hand-test T-2026-11-28-03, the gift Preview):
// "the numbers should line up so there needs to be space for a picture if there is
// not picture" → 09:04 CT "yes" to fixing it before the wish list goes to everyone.
//
// The REAL app/gift-list.js + RR_GIFT (config.js) + store-links.js in jsdom (the
// gift_max_tests harness) make the real Preview and the real printed page; those
// and the REAL gift/index.html family page are then laid out in real Chromium:
//   A  Preview: every item's number + name starts at the same x, picture or not;
//      the space is picture-sized; with NO pictures on the list there is no space
//   B  the printed page: the same
//   C  the family page (phone 390 px and computer 1280 px): the same
//   D  one picture rule: an http:// (not https) picture is not drawn anywhere,
//      so the Preview shows exactly what the family sees
//   P  planted offenders: each turns its own check red
// Run:  node tests/giftalign_tests.js
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const APPDIR = path.join(__dirname, '..', 'app');
const APP = f => fs.readFileSync(path.join(APPDIR, f), 'utf8');
const GIFT = APP('gift-list.js'), CONFIG = APP('config.js'), STORE = APP('store-links.js');
const QRLIB = APP('vendor/qrcode-generator-2.0.4.js');
const FAMILY = fs.readFileSync(path.join(__dirname, '..', 'gift', 'index.html'), 'utf8');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail ? '  -> ' + detail : '')); }
}
function section(t) { console.log('\n== ' + t + ' =='); }
let JSDOM;
try { JSDOM = require('jsdom').JSDOM; } catch (e) { JSDOM = null; }

function block(src, start, end) {
  const i = src.indexOf(start);
  if (i < 0) return '';
  const j = src.indexOf(end, i);
  return src.slice(i, j + end.length);
}
const GIFT_CFG = block(CONFIG, 'const RR_GIFT = {', '\n};');
const AFF_BLANK = block(CONFIG, 'const RR_AFFILIATE = [', '];');
const AFF_CODE = "const RR_AFFILIATE = [ { store: 'Trainz', host: 'trainz.com', params: { ref: 'TEST1' }, wrap: '' } ];";
const tick = (w, ms) => new Promise(r => w.setTimeout(r, ms || 15));

// One page: the real blocks and files, the app's helpers stubbed and recorded.
function page(opts) {
  opts = opts || {};
  const dom = new JSDOM('<!doctype html><html><body><span id="gift-list-slot"></span></body></html>',
    { runScripts: 'outside-only', url: 'https://therailroster.com/app/' });
  const w = dom.window;
  w._opened = []; w._writes = []; w._appends = []; w._updates = []; w._toasts = []; w._shared = []; w._printed = [];
  w._qrData = [];
  w.open = function () { w._opened.push(Array.prototype.slice.call(arguments)); return null; };
  w.state = { personalSheetId: 'SHEET1', user: { email: 'bhale@ipd-llc.com' }, contactsData: [{}],
    wantData: opts.wants || {
      '2343|': { itemNum: '2343', variation: '', manufacturer: 'Lionel', expectedPrice: '350', listType: 'Want' },
      '6464-1|': { itemNum: '6464-1', variation: '', manufacturer: 'Lionel', expectedPrice: '', listType: 'Want' },
    } };
  w.accessToken = 'tok';
  w.rrFeatureOn = function (n) { return opts.featureOn !== false && n === 'giftlist'; };
  w.rrBetaBadge = function () { return '<span>BETA</span>'; };
  w.findMaster = function (num) { return (opts.masters || { '2343': { roadName: 'Santa Fe', description: 'F3 A unit' }, '6464-1': { roadName: 'Western Pacific', description: 'Boxcar' } })[num] || null; };
  w.rrToday = function () { return '2026-10-31'; };
  // 2026-12-05 (giftbob): a PHONE — Text uses the phone's share sheet (a computer gets the copy-and-scan box, giftbob_tests.js)
  w.rrIsHandheld = function () { return true; };
  w._formatDate = function (d) { return d; };
  w._formatPrice = function (n) { return '$' + Number(n).toLocaleString(); };
  w._money = function (v) { const n = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(n) ? n : 0; };
  w.rrUserName = function () { return 'Brad'; };
  w.showToast = function (m) { w._toasts.push(m); };
  w._ctPreferredVendors = function () { return [{ name: 'Trainz', site: 'trainz.com' }, { name: "Mr. Muffin's", site: 'mrmuffinstrains.com' }]; };
  w._ctOpenEdit = function () {};
  // 2026-11-07 (giftfixes): Text asks to turn the family link on ([stated] Brad "do 1")
  w._asked = []; w._published = [];
  w.appConfirm = function (msg) { w._asked.push(msg); return Promise.resolve(opts.confirm !== false); };
  w.vaultPost = function (p) {
    if (p.action === 'gift_link') return Promise.resolve({ status: 200, listId: '' });
    if (p.action === 'gift_publish') { w._published.push(p); return Promise.resolve({ status: 200, listId: 'b'.repeat(32) }); }
    return Promise.resolve(null);
  };
  w._withTokenRetry = function (fn) { return fn(); };
  w._tabExists = !!opts.tabExists;
  w.fetch = function (url, init) {
    if (/batchUpdate/.test(url)) { w._writes.push({ kind: 'addSheet', body: init.body }); w._tabExists = true; return Promise.resolve({ json: () => Promise.resolve({}) }); }
    return Promise.resolve({ json: () => Promise.resolve({ sheets: w._tabExists ? [{ properties: { title: 'Gift List' } }] : [] }) });
  };
  w.sheetsGet = function () { return opts.giftRows ? Promise.resolve({ values: opts.giftRows }) : Promise.reject(new Error('Unable to parse range: Gift List!A2:K')); };
  w.sheetsUpdate = function (sh, range, values) { w._updates.push({ range, values }); w._writes.push({ kind: 'update', range, values }); return Promise.resolve({}); };
  w.sheetsAppend = function (sh, range, values) {
    w._appends.push({ range, values }); w._writes.push({ kind: 'append', range, values });
    return new Promise(r => w.setTimeout(() => r(3), 20));   // a real append takes a moment
  };
  w.rrVerifiedRowUpdate = function (sh, tab, row, range, values) { w._writes.push({ kind: 'rowupdate', row, range, values }); return Promise.resolve(true); };
  w.rrOpenLater = function () {
    const doc = { _html: '', open() {}, write(h) { this._html += h; }, close() { w._printed.push(this._html); } };
    return { tab: { document: doc, focus() {}, print() {} }, drop() {} };
  };
  Object.defineProperty(w.navigator, 'share', { value: function (d) { w._shared.push(d); return Promise.resolve(); }, configurable: true });
  w.eval((opts.aff || AFF_BLANK) + '\nwindow.RR_AFFILIATE = RR_AFFILIATE;');
  w.eval(GIFT_CFG + '\nwindow.RR_GIFT = RR_GIFT;');
  w.eval(opts.store || STORE);
  w.eval(QRLIB);
  // record what the QR maker is asked to draw
  const realQr = w.qrcode;
  w.qrcode = function (t, l) { const q = realQr(t, l); const add = q.addData.bind(q); q.addData = function (d) { w._qrData.push(d); return add(d); }; return q; };
  w.eval(opts.gift || GIFT);
  return w;
}
const $ = (w, sel) => w.document.querySelector(sel);
const $$ = (w, sel) => Array.prototype.slice.call(w.document.querySelectorAll(sel));

const TRAINZ_URL = 'https://www.trainz.com/products/lionel-2343-santa-fe-f3';
// a page whose store reader sees Trainz asking $450 for the 2343
function pageWithStore(opts) {
  const w = page(opts);
  // the store reader's own settings (RR_STORE_READ, config.js) — which stores are read directly
  w.eval(block(CONFIG, 'const RR_STORE_READ = {', '\n};').replace(/timeoutMs: \d+/, 'timeoutMs: 1000') + '\nwindow.RR_STORE_READ = RR_STORE_READ;');
  const sheetsFetch = w.fetch;
  w._fetched = [];
  w.fetch = function (url, init) {
    url = String(url);
    if (/googleapis\.com/.test(url)) return sheetsFetch(url, init);
    w._fetched.push(url);
    if (url === TRAINZ_URL + '.js') return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ title: 'Lionel 2343 Santa Fe F3', price: 45000, available: true, featured_image: 'https://cdn.shopify.com/s/2343.jpg', variants: [] }) });
    return sheetsFetch(url, init);
  };
  return w;
}
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  giftalign_tests needs playwright: ' + e.message); process.exit(1); }
if (!JSDOM) { console.log('FAILED  —  giftalign_tests needs jsdom'); process.exit(1); }
function plant(src, from, to, label) {
  if (src.indexOf(from) < 0) throw new Error('planted offender "' + label + '" no longer matches — update the test');
  return src.split(from).join(to);
}
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const URL_PIC = 'https://www.trainz.com/products/pic', URL_NOPIC = 'https://www.trainz.com/products/nopic', URL_HTTP = 'https://www.trainz.com/products/httppic';
const WANTS = {
  '2343|': { itemNum: '2343', variation: '', manufacturer: 'Lionel', expectedPrice: '350', listType: 'Want' },
  '6464-1|': { itemNum: '6464-1', variation: '', manufacturer: 'Lionel', expectedPrice: '', listType: 'Want' },
  '2056|': { itemNum: '2056', variation: '', manufacturer: 'Lionel', expectedPrice: '400', listType: 'Want' },
  '6017|': { itemNum: '6017', variation: '', manufacturer: 'Lionel', expectedPrice: '40', listType: 'Want' } };
const MASTERS = { '2343': { roadName: 'Santa Fe', description: 'F3 A unit' }, '6464-1': { roadName: 'Western Pacific', description: 'Boxcar' }, '2056': { roadName: '', description: 'Hudson' }, '6017': { roadName: '', description: 'Caboose' } };
const row = (num, url) => [num, '', 'Yes', '', url ? 'trainz.com' : '', url || '', url ? '2026-12-01' : '', '', '', '', '', ''];
// 2343 has a store picture; 6464-1 and 2056 links whose store gives no picture; 6017 an http (not https) picture.
// 2026-12-05 (giftbob, [stated] Brad "every item has a store or a link or it don't go on the list"): the 6464-1 had
// no link here; an item with no store is now left off, so it has one whose store gives no picture.
const URL_NOPIC2 = 'https://www.trainz.com/products/nopic2';
const ROWS_MIXED = [row('2343', URL_PIC), row('6464-1', URL_NOPIC2), row('2056', URL_NOPIC), row('6017', URL_HTTP)];
const ROWS_NONE = [row('6464-1', URL_NOPIC2), row('2056', URL_NOPIC)];

async function made(gift, rows) {
  const w = page({ gift: gift, wants: WANTS, masters: MASTERS, giftRows: rows, tabExists: true });
  w.rrStoreProduct = url => Promise.resolve(url === URL_PIC ? { state: 'ok', name: 'x', price: 350, inStock: true, image: 'https://cdn.shopify.com/pic.png' }
    : url === URL_HTTP ? { state: 'ok', name: 'x', price: 40, inStock: true, image: 'http://cdn.example.com/pic.png' }
    : { state: 'ok', name: 'x', price: 400, inStock: true, image: '' });
  await w.rrGiftOpen(); await tick(w, 80);
  if (typeof w.rrGiftCheckAll === 'function') { await w.rrGiftCheckAll(); await tick(w, 150); }
  await w.rrGiftView('preview'); await tick(w, 40);
  const prev = (w.document.querySelector('[data-gift-preview]') || {}).outerHTML || '';
  await w.rrGiftPrint(); await tick(w, 500);
  return { prev: prev, print: w._printed[w._printed.length - 1] || '' };
}
const FAM_LIST = imgs => ({ title: 'Gift ideas', who: 'Brad', footer: 'Made with The Rail Roster.', items: [
  { key: 'a|', name: 'Lionel 2343 Santa Fe F3', price: '$350', image: imgs ? 'https://cdn.shopify.com/pic.png' : '', links: [{ store: 'Trainz', url: 'https://www.trainz.com/products/a' }] },
  { key: 'b|', name: 'Lionel 6464-1 Western Pacific boxcar', price: '$60', image: '', links: [{ store: 'Trainz', url: 'https://www.trainz.com/products/b' }] },
  { key: 'c|', name: 'Lionel 6017 caboose', price: '$40', image: imgs ? 'http://cdn.example.com/http.png' : '', links: [{ store: 'Trainz', url: 'https://www.trainz.com/products/c' }] } ] });

// left x of each item's name line; and the picture/space widths
async function measure(browser, html, nameSel, width) {
  const p = await browser.newPage({ viewport: { width: width || 900, height: 900 } });
  await p.route('https://cdn.shopify.com/**', r => r.fulfill({ contentType: 'image/png', body: PNG }));
  await p.route('http://cdn.example.com/**', r => r.fulfill({ contentType: 'image/png', body: PNG }));
  await p.setContent(html, { waitUntil: 'load' });
  const R = await p.evaluate(sel => {
    const names = Array.from(document.querySelectorAll(sel)).map(n => Math.round(n.getBoundingClientRect().left));
    const imgs = Array.from(document.querySelectorAll('img')).filter(i => !/qr/.test(i.className)).map(i => [Math.round(i.getBoundingClientRect().width), i.getAttribute('src')]);
    const gaps = Array.from(document.querySelectorAll('[data-gift-nopic]')).map(d => Math.round(d.getBoundingClientRect().width));
    return { names, imgs, gaps };
  }, nameSel);
  await p.close();
  return R;
}
async function family(browser, page_html, list, width) {
  const p = await browser.newPage({ viewport: { width: width, height: 900 } });
  await p.route('https://therailroster.com/gift/**', r => r.fulfill({ contentType: 'text/html', body: page_html }));
  await p.route('https://cdn.shopify.com/**', r => r.fulfill({ contentType: 'image/png', body: PNG }));
  await p.route('http://cdn.example.com/**', r => r.fulfill({ contentType: 'image/png', body: PNG }));
  await p.route('https://script.google.com/**', r => {
    let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const out = b.action === 'gift_get' ? { status: 200, list: list } : { status: 200, keys: [] };
    return r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(out) });
  });
  let R = {};
  try {
    await p.goto('https://therailroster.com/gift/?l=' + 'a'.repeat(32));
    await p.waitForSelector('[data-item="b|"]', { timeout: 15000 });
    R = await p.evaluate(() => ({
      names: Array.from(document.querySelectorAll('[data-item] .name')).map(n => Math.round(n.getBoundingClientRect().left)),
      imgs: Array.from(document.querySelectorAll('[data-item] img')).map(i => [Math.round(i.getBoundingClientRect().width), i.getAttribute('src')]),
      gaps: Array.from(document.querySelectorAll('[data-item] [data-gift-nopic]')).map(d => Math.round(d.getBoundingClientRect().width)) }));
  } catch (e) { R = { err: String(e.message || e) }; }
  await p.close();
  return R;
}
const CSS = '<style>:root{--border:#ccc;--bg-card:#fff;--text:#111;--text-dim:#666;--t-link:#15c;--t-red:#c00}body{font-family:sans-serif;width:700px}</style>';
const prevDoc = h => '<!doctype html><html><head>' + CSS + '</head><body>' + h + '</body></html>';
const PREV_NAME = '[data-gift-preview] > div[style*="display:flex"] > div:last-child > div:first-child';
const allSame = a => a.length > 1 && a.every(x => x === a[0]);

async function run(browser, gift, fam) {
  const R = {};
  const m = await made(gift, ROWS_MIXED), n = await made(gift, ROWS_NONE);
  const pm = await measure(browser, prevDoc(m.prev), PREV_NAME), pn = await measure(browser, prevDoc(n.prev), PREV_NAME);
  R.prevItems = pm.names.length === 4;
  R.prevAligned = allSame(pm.names);
  R.prevGapSized = pm.gaps.length === 3 && pm.imgs.length === 1 && pm.gaps.every(g => g === pm.imgs[0][0]);
  R.prevNoneNoGap = pn.names.length === 2 && pn.gaps.length === 0 && allSame(pn.names);
  R.prevHttpNotDrawn = !pm.imgs.some(i => /^http:/.test(i[1] || ''));
  const rm = await measure(browser, m.print, '.it .nm'), rn = await measure(browser, n.print, '.it .nm');
  R.printItems = rm.names.length === 4;
  R.printAligned = allSame(rm.names);
  R.printGapSized = rm.gaps.length === 3 && rm.imgs.length === 1 && rm.gaps.every(g => g === rm.imgs[0][0]);
  R.printNoneNoGap = rn.names.length === 2 && rn.gaps.length === 0;
  for (const wd of [390, 1280]) {
    const f = await family(browser, fam, FAM_LIST(true), wd), g = await family(browser, fam, FAM_LIST(false), wd);
    R['fam' + wd] = !f.err && f.names.length === 3 && allSame(f.names) && f.imgs.length === 1 && f.gaps.length === 2 && f.gaps.every(x => x === f.imgs[0][0]);
    R['famNone' + wd] = !g.err && g.names.length === 3 && g.gaps.length === 0;
    R['famHttp' + wd] = !f.err && !f.imgs.some(i => /^http:/.test(i[1] || ''));
    R['_f' + wd] = f; R['_g' + wd] = g;
  }
  R._pm = pm; R._pn = pn; R._rm = rm; R._rn = rn;
  return R;
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';   // the same launch as the other real-browser suites (browser_launch_path_tests)
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  try {
    const R = await run(browser, GIFT, FAMILY);
    section('A  the Preview');
    ok('A1 the Preview shows the four ticked items', R.prevItems, JSON.stringify(R._pm));
    ok('A2 every number + name starts at the same place, picture or not', R.prevAligned, JSON.stringify(R._pm.names));
    ok('A3 an item with no picture keeps a space the size of the picture', R.prevGapSized, JSON.stringify(R._pm));
    ok('A4 a list with no pictures at all has no empty space', R.prevNoneNoGap, JSON.stringify(R._pn));
    section('B  the printed page');
    ok('B1 the printed page lists the four items', R.printItems, JSON.stringify(R._rm));
    ok('B2 every number + name starts at the same place', R.printAligned, JSON.stringify(R._rm.names));
    ok('B3 the space is the size of the picture', R.printGapSized, JSON.stringify(R._rm));
    ok('B4 no pictures → no space', R.printNoneNoGap, JSON.stringify(R._rn));
    section('C  the family page');
    ok('C1 phone (390 px): names line up; the space is picture-sized', R.fam390, JSON.stringify(R._f390));
    ok('C2 computer (1280 px): the same', R.fam1280, JSON.stringify(R._f1280));
    ok('C3 no pictures → no space (both widths)', R.famNone390 && R.famNone1280, JSON.stringify([R._g390, R._g1280]));
    section('D  one picture rule');
    ok('D1 an http:// picture is drawn nowhere — the Preview shows what the family sees', R.prevHttpNotDrawn && R.famHttp390 && R.famHttp1280, JSON.stringify([R._pm.imgs, R._f390.imgs]));

    section('E  for everyone (2026-12-05, giftall)');
    const ew = page({ wants: WANTS, masters: MASTERS });
    ew.rrBetaBadge = function () { return '<span>BETA</span>'; };
    const eslot = ew.document.getElementById('gift-list-slot'); ew.rrGiftPaintButton();
    ok('E1 the Gift list button carries no BETA tag', !!ew.document.getElementById('gift-list-btn') && !/BETA/.test(eslot.innerHTML), eslot.innerHTML);
    const ew2 = page({ wants: WANTS, masters: MASTERS, gift: plant(GIFT, "🎁 Gift list</button>'", "🎁 Gift list ' + rrBetaBadge() + '</button>'", 'P7') });
    ew2.rrBetaBadge = function () { return '<span>BETA</span>'; }; ew2.rrGiftPaintButton();
    ok('E1-P a BETA tag put back is caught', /BETA/.test(ew2.document.getElementById('gift-list-slot').innerHTML));

    section('P  planted offenders');
    const P = [
      ['P1 the Preview without its space: A2 can fail', async () => (await run(browser, plant(GIFT, ": anyPic ? '<div data-gift-nopic=\"1\" aria-hidden=\"true\" style=\"width:56px;height:56px;flex:none\"></div>' : '')", ": '')", 'P1'), FAMILY)).prevAligned === false],
      ['P2 the printed page without its space: B2 can fail', async () => (await run(browser, plant(GIFT, ": (anyPic ? '<div class=\"ph\" data-gift-nopic=\"1\"></div>' : '')", ": ''", 'P2'), FAMILY)).printAligned === false],
      ['P3 the family page without its space: C1 can fail', async () => (await run(browser, GIFT, plant(FAMILY, "else if (anyPic) {", "else if (false) {", 'P3'))).fam390 === false],
      ['P4 a space even with no pictures: A4 can fail', async () => (await run(browser, plant(GIFT, "var anyPic = o.items.some(function (it) { return !!_giftPic(it); });\n    o.items.forEach", "var anyPic = true;\n    o.items.forEach", 'P4'), FAMILY)).prevNoneNoGap === false],
      ['P5 the Preview drawing any picture (the old it.image test): D1 can fail', async () => (await run(browser, plant(GIFT, "function _giftPic(it) { var u = String((it && it.image) || ''); return /^https:\\/\\/[^\\s]+$/i.test(u) ? u : ''; }", "function _giftPic(it) { return String((it && it.image) || ''); }", 'P5'), FAMILY)).prevHttpNotDrawn === false],
      ['P6 a space smaller than the picture: C1 can fail', async () => (await run(browser, GIFT, plant(FAMILY, '.item .nopic { width:84px; height:84px; flex:none; }', '.item .nopic { width:40px; height:84px; flex:none; }', 'P6'))).fam390 === false],
    ];
    if (process.env.RR_PLANTS === 'off') console.log('  SKIPPED  planted offenders (RR_PLANTS=off)');
    else for (const [n, f] of P) { let r = false; try { r = await f(); } catch (e) { console.log('    ' + e.message); r = false; } ok(n, r); }
  } finally { await browser.close(); }
  console.log('\n' + (fail ? 'FAILED' : 'PASSED') + '  —  giftalign: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
