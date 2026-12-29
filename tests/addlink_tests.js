// ════════════════════════════════════════════════════════════════════════════
// addlink_tests.js — 2026-12-02 (addlink): "Add from a link" on the Want list and
// the gift list, and the Want sheet's columns in ONE place.
//
// [stated] Brad 2026-12-02 11:28 CT "copy the link and put it on my wish and want
// list. if its a catalog number, we should be able to add it to both … think how
// to add non catalog stuff to the want list too", 11:37 CT "just links from hobby
// stores", 11:44 CT "yes" to PLAN_2026-12-02_ADD_FROM_A_LINK.md, 14:20 CT "yes" to
// putting the Want sheet's columns in one place first.
//
// The REAL code: app.js (WISHLIST_HEADERS + the rrWu* helpers + rrWantIsOwn,
// foldWantEntries), app-pages.js (the Add from a link block, the Want page's
// item-number cell, Got It, the row tap), store-links.js (the store reader),
// gift-list.js (the gift list), config.js (RR_ADD_LINK, RR_GIFT, RR_STORE_READ,
// RR_LINK_TRACKERS, the maker rule), the REAL findMaster (tests/lib/findmaster-real.js)
// and the REAL rrMakerOf (tests/lib/maker-of.js) — in jsdom.
//   S  ONE shape for the Want-Upgrade List: Name + Link at the END, every range and
//      blank row from WISHLIST_HEADERS; no typed "A:I" range or nine-blank row left
//      anywhere in app/ (a planted one is caught); both loaders read Name + Link
//   M  the catalog match: WITH the maker, never a number alone — no known maker →
//      no lookup at all; another maker's row → never offered; two catalogs of one
//      maker → "Which one is it?"
//   A  the Add screen: Is this it? → a catalog Want row; None / no match → an own
//      item (a code, never shown); can't read → typed name; gone → nothing; already
//      there → told (or, gift ticked, onto the gift list); one tap, one row
//   G  the gift list: the own item reads as its name everywhere (his screen, the
//      preview, the text, the family copy) — never its code; Add with the gift box
//      ticks the item with its link and price
//   W  the Want page and Got It: an own item shows "Your own item", never its code;
//      a tap opens its store page; Got It opens Add as a hand entry; the hand-entry
//      save takes it off the Want list; the fold never pairs an own item
//   P  planted offenders: each old shape put back turns its check red
// Run:  node tests/addlink_tests.js
// ════════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const APPDIR = path.join(__dirname, '..', 'app');
const APP = f => fs.readFileSync(path.join(APPDIR, f), 'utf8');
const APPJS = APP('app.js'), PAGES = APP('app-pages.js'), CONFIG = APP('config.js'), STORE = APP('store-links.js');
const GIFT = APP('gift-list.js'), DATA = APP('app-data.js'), SAVE = APP('wizard-save.js'), UTILS = APP('wizard-utils.js');
const { makerRuleSource } = require('./lib/maker-rule');
const { buildFindMaster, grab } = require('./lib/findmaster-real');
const { makerOfSource } = require('./lib/maker-of');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail !== undefined ? '  -> ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : '')); }
}
function section(t) { console.log('\n== ' + t + ' =='); }
let JSDOM;
try { JSDOM = require('jsdom').JSDOM; } catch (e) { JSDOM = null; }

function block(src, start, end) {
  const i = src.indexOf(start);
  if (i < 0) return '';
  const j = src.indexOf(end, i);
  return j < 0 ? '' : src.slice(i, j + end.length);
}
function between(src, start, endMarker) {
  const i = src.indexOf(start);
  if (i < 0) return '';
  const j = src.indexOf(endMarker, i);
  return j < 0 ? '' : src.slice(i, j);
}
const WU_BLOCK = (app) => block(app || APPJS, 'const WISHLIST_HEADERS = [', 'window.rrWantIsOwn = rrWantIsOwn;\n}');
const AL_BLOCK = (pages) => between(pages || PAGES, '// ══ 2026-12-02 (addlink) — "ADD FROM A LINK"', "// ── v0.9.2076 — THE 📷 SHOWS YOUR COPY'S PHOTO");
const ADD_CFG = block(CONFIG, 'const RR_ADD_LINK = {', '\n};');
const GIFT_CFG = block(CONFIG, 'const RR_GIFT = {', '\n};');
const READ_CFG = block(CONFIG, 'const RR_STORE_READ = {', '\n};').replace(/timeoutMs: \d+/, 'timeoutMs: 1000');
const TRACK_CFG = block(CONFIG, 'const RR_LINK_TRACKERS = {', '\n};');
const AFF_BLANK = block(CONFIG, 'const RR_AFFILIATE = [', '];');
const tick = (w, ms) => new Promise(r => w.setTimeout(r, ms || 15));

// ── the catalog: the REAL findMaster over these rows ──
const ERAS = { pw: { label: 'Lionel Postwar' }, mpc: { label: 'Lionel MPC' }, af: { label: 'American Flyer' }, mthrk: { label: 'MTH RailKing' } };
const ERA_TABS = { pw: { items: 'Lionel PW - Items' }, mpc: { items: 'Lionel MPC - Items' }, af: { items: 'American Flyer - Items' }, mthrk: { items: 'MTH RailKing - Items' } };
const R = (num, era, road, desc, brand, extra) => Object.assign({ itemNum: num, variation: '', _era: era, _tab: ERA_TABS[era].items, roadName: road, description: desc, itemType: 'Diesel', brand: brand }, extra || {});
const L1 = [
  R('2343', 'pw', 'Santa Fe', 'F3 AA Diesel', 'Lionel'),
  R('520', 'af', '', 'Knuckle Coupler Kit', 'American Flyer'),
  R('2056', 'pw', 'Lionel Lines', 'Hudson', 'Lionel'),
  R('30-1234-1', 'mthrk', 'Pennsylvania', 'GP9', 'MTH'),
  R('82987', 'mpc', 'Union Pacific', 'Big Boy', 'Lionel'),
  R('2343T', 'pw', 'Santa Fe', 'F3 A unit, dummy', 'Lionel'),
  R('2343C', 'pw', 'Santa Fe', 'F3 B unit', 'Lionel'),
];
const L2 = L1.concat([
  R('2056', 'mpc', 'Lionel Lines', 'Hudson reissue', 'Lionel'),
]);

// One page: the real blocks and files, the app's helpers stubbed and recorded.
function page(opts) {
  opts = opts || {};
  const dom = new JSDOM('<!doctype html><html><body><div id="addlink-host"></div></body></html>',
    { runScripts: 'outside-only', url: 'https://therailroster.com/app/' });
  const w = dom.window;
  w._opened = []; w._appends = []; w._writes = []; w._toasts = []; w._fmCalls = []; w._giftAdds = [];
  w.open = function () { w._opened.push(Array.prototype.slice.call(arguments)); return null; };
  w.state = { personalSheetId: 'SHEET1', user: { name: 'Brad' }, contactsData: [{}], personalData: {},
    wantData: opts.wants || {}, upgradeData: {} };
  // the REAL findMaster over L1 / L2, with its own index maps on state
  const fm = buildFindMaster({ layer1: opts.layer1 || L1, layer2: opts.layer2 || L2, eras: ERAS, eraTabs: ERA_TABS });
  w.state.masterByItem = fm.state.masterByItem;
  w.state.masterByItemAll = fm.state.masterByItemAll;
  w.findMaster = function (num, v, pref) { w._fmCalls.push({ num: num, pref: pref }); return fm.findMaster(num, v, pref); };
  w.ERAS = ERAS; w.ERA_TABS = ERA_TABS;
  // the REAL maker rule (config.js) and the REAL rrMakerOf (app.js); a catalog
  // row's brand is the stand-in for _brandOfItem (its maker label)
  w.eval(makerRuleSource(CONFIG) + '\nwindow.rrMakerKey = rrMakerKey; window.rrMakerName = rrMakerName; window.rrMakerSame = rrMakerSame;');
  w._brandOfItem = function (row) { return (row && row.brand) || ''; };
  w._preferEraOf = function () { return ''; };
  w.eval(makerOfSource(['rrCopyCatalogRow', 'rrMakerOf']) + '\nwindow.rrMakerOf = rrMakerOf;');
  w.rrNumSaveAs = function (row) { return String(row.itemNum); };   // the catalog's spelling (its own tests: num-rule)
  w._rrLookupDemoted = function (row) { return /Box|Paper/i.test(String(row && row._tab || '')); };
  w.rrFindOwnedCopy = function (num) { return (opts.owned || {})[num] || null; };
  w._wcPartnersOf = function (num) { return (opts.partners || {})[num] || { tender: '', bunit: '', dummy: '' }; };   // THE partner finder (its own tests: want_sets)
  w.rrEsc = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); };
  w.rrJsArg = function (v) { return w.rrEsc(String(v == null ? '' : v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")); };
  w.rrToday = function () { return '2026-12-02'; };
  w._formatDate = function (d) { return d; };
  w._formatPrice = function (n) { return '$' + Number(n).toLocaleString(); };
  w._money = function (v) { const n = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(n) ? n : 0; };
  w.rrUserName = function () { return 'Brad'; };
  w.showToast = function (m) { w._toasts.push(m); };
  w.rrSaveError = function (e, what) { return 'could not save ' + what; };
  w._cachePersonalData = function () {}; w.buildUpgradePage = function () {}; w.buildDashboard = function () {};
  w.rrFeatureOn = function (n) { return opts.giftOn !== false && n === 'giftlist'; };
  // 2026-12-05 (giftbob): a PHONE — Text uses the phone's share sheet (a computer gets the copy-and-scan box, giftbob_tests.js)
  w.rrIsHandheld = function () { return true; };
  w.rrBetaBadge = function () { return ''; };
  w._ctPreferredVendors = function () { return [{ name: 'Trainz', site: 'trainz.com' }, { name: 'Hobby Barn', site: 'hobbybarn.example' }]; };
  w.appConfirm = function () { return Promise.resolve(true); };
  w._withTokenRetry = function (fn) { return fn(); };
  w.accessToken = 'tok';
  w._tabExists = true;
  w.sheetsGet = function () { return Promise.resolve({ values: opts.giftRows || [] }); };
  w.sheetsUpdate = function (sh, range, values) { w._writes.push({ kind: 'update', range: range, values: values }); return Promise.resolve({}); };
  w.sheetsAppend = function (sh, range, values) {
    w._appends.push({ range: range, values: values }); w._writes.push({ kind: 'append', range: range, values: values });
    return new Promise(r => w.setTimeout(() => r(opts.appendRow || 7), 20));   // a real append takes a moment
  };
  w.rrVerifiedRowUpdate = function (sh, tab, row, range, values) { w._writes.push({ kind: 'rowupdate', tab: tab, row: row, range: range, values: values }); return Promise.resolve(true); };
  // the store reader: Trainz is read directly (fetch), any other store through the relay (vaultPost)
  w._fetched = []; w._relayed = [];
  w.fetch = function (url, init) {
    url = String(url);
    if (/googleapis\.com/.test(url)) return Promise.resolve({ json: () => Promise.resolve({ sheets: [{ properties: { title: 'Gift List' } }] }) });
    w._fetched.push(url);
    const hit = (opts.direct || {})[url];
    if (hit === 404) return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) });
    if (hit) return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(hit) });
    return Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve({}) });
  };
  w.vaultPost = function (p) {
    if (p.action === 'store_read') {
      w._relayed.push(p.url);
      const hit = (opts.relay || {})[p.url];
      if (hit === 'gone') return Promise.resolve({ status: 200, state: 'gone' });
      if (hit) return Promise.resolve({ status: 200, state: 'ok', product: hit });
      return Promise.resolve({ status: 200, state: 'unreadable' });
    }
    if (p.action === 'gift_link') return Promise.resolve({ status: 200, listId: '' });
    if (p.action === 'gift_publish') { (w._published = w._published || []).push(p); return Promise.resolve({ status: 200, listId: 'c'.repeat(32) }); }
    return Promise.resolve(null);
  };
  w.eval(grab(APPJS, 'colLetter') + '\n' + (opts.wu || WU_BLOCK()) + '\nwindow.WISHLIST_HEADERS = WISHLIST_HEADERS;');
  w.eval(AFF_BLANK + '\nwindow.RR_AFFILIATE = RR_AFFILIATE;');
  w.eval(TRACK_CFG + '\nwindow.RR_LINK_TRACKERS = RR_LINK_TRACKERS;');
  w.eval(READ_CFG + '\nwindow.RR_STORE_READ = RR_STORE_READ;');
  w.eval(GIFT_CFG + '\nwindow.RR_GIFT = RR_GIFT;');
  w.eval(ADD_CFG + '\nwindow.RR_ADD_LINK = RR_ADD_LINK;');
  w.eval(STORE);
  w.eval('var _rrOnceBusy = {};\n' + grab(UTILS, 'rrOnce') + '\nwindow.rrOnce = rrOnce;');
  w.eval(opts.gift || GIFT);
  w.eval(opts.al || AL_BLOCK());
  return w;
}
const $ = (w, sel) => w.document.querySelector(sel);
const $$ = (w, sel) => Array.prototype.slice.call(w.document.querySelectorAll(sel));
// Paste a link into the open Add screen and wait for the store to answer.
async function paste(w, url) { w.rrAddLinkUrl(url); await tick(w, 700); }
async function add(w) { const b = $(w, '[data-addlink-add]'); const p = w.rrAddLinkSave(b); await p; await tick(w, 60); }

// What the stores say (Shopify product data — prices in cents)
const TZ = 'https://www.trainz.com/products/lionel-2343-santa-fe-f3-aa';
const TZ_JS = 'https://www.trainz.com/products/lionel-2343-santa-fe-f3-aa.js';
const LIONEL_2343 = { title: 'Lionel 2343 Santa Fe F3 AA Diesel Set', vendor: 'Lionel', price: 89500, available: true, featured_image: 'https://cdn.shopify.com/2343.jpg', variants: [{ id: 1, title: 'Default Title', price: 89500, available: true, sku: '2343' }] };
const HB = 'https://www.hobbybarn.example/products/mth-new-preorder';
const MTH_NEW = { title: 'MTH 30-9999-1 New York Central Niagara (Pre-Order)', vendor: 'MTH Electric Trains', price: 129999, available: true, featured_image: '', variants: [{ id: 2, title: 'Default Title', price: 129999, available: true, sku: '30-9999-1' }] };

async function main() {
  if (!JSDOM) { ok('jsdom is installed (npm install jsdom)', false); return; }

  // ═══════════════════════════════════════════════════════════ S
  section('S — the Want-Upgrade List has ONE shape');
  {
    const w = page();
    const H = w.WISHLIST_HEADERS;
    ok('S1 the nine columns that were there are unchanged, in order', H.slice(0, 9).join('|') === 'Item Number|Variation|List Type|Priority|Target Price|Target Condition|Upgrading Inventory ID|Notes|Manufacturer', H.join('|'));
    // 2026-12-03 (linknumtype): Store Item # and Item Type follow Name and Link at the END
    // 2026-12-29 (wantline): Era follows Item Type at the END
    ok('S2 Name and Link are added at the END (then Store Item #, Item Type, Era)', H.length === 14 && H[9] === 'Name' && H[10] === 'Link' && H[11] === 'Store Item #' && H[12] === 'Item Type' && H[13] === 'Era', H.join('|'));
    ok('S3 every range comes from the headers: row, append, data, header', w.rrWuRowRange(5) === 'Want-Upgrade List!A5:N5' && w.rrWuAppendRange() === 'Want-Upgrade List!A:N'
      && w.rrWuDataRange() === 'Want-Upgrade List!A3:N' && w.rrWuHeaderRange() === 'Want-Upgrade List!A2:N2', [w.rrWuRowRange(5), w.rrWuAppendRange(), w.rrWuDataRange(), w.rrWuHeaderRange()]);
    ok('S4 a blanked row is the whole width (14 blanks)', w.rrWuBlankRow().length === 14 && w.rrWuBlankRow().every(x => x === ''));
    ok('S5 one more header → every range and the blank row follow', (function () {
      const w2 = page({ wu: WU_BLOCK().replace("'Item Type','Era'", "'Item Type','Era','Extra'") });
      return w2.rrWuRowRange(9) === 'Want-Upgrade List!A9:O9' && w2.rrWuBlankRow().length === 15;
    })());
  }
  // the scan: no typed range or nine-blank row for this tab anywhere in app/
  const files = fs.readdirSync(APPDIR).filter(f => /\.js$/.test(f));
  // a typed width for the tab, in any of the three shapes the code used:
  //   `Want-Upgrade List!A${r}:I${r}` · 'Want-Upgrade List!A:I' / 'A3:I' · 'Want-Upgrade List!A' + r + ':I' + r
  const RANGE_RE = /Want-Upgrade List!A[^'"`\n]*:I/g;
  const CONCAT_RE = /Want-Upgrade List!A['"`]\s*\+[^\n]{0,80}?['"`]:I/g;
  const LAST_I_RE = /tab:\s*'Want-Upgrade List'[^\n]*last:\s*'I'/g;
  const BLANK9_RE = /\[\['',\s*'',\s*'',\s*'',\s*'',\s*'',\s*'',\s*'',\s*''\]\]/;
  function offenders(src) {
    let n = 0;
    n += (src.match(RANGE_RE) || []).length + (src.match(CONCAT_RE) || []).length + (src.match(LAST_I_RE) || []).length;
    const L = src.split('\n');
    L.forEach((l, i) => { if (BLANK9_RE.test(l) && L.slice(Math.max(0, i - 3), i + 1).some(x => /Want-Upgrade/.test(x))) n++; });   // a nine-blank row on its own line too
    return n;
  }
  {
    let total = 0; const where = [];
    files.forEach(f => { const c = offenders(APP(f)); if (c) { total += c; where.push(f + ':' + c); } });
    ok('S6 no typed "A…:I" range for the Want-Upgrade List left in app/', total === 0, where.join(' '));
    const planted = "rrVerifiedRowUpdate(state.personalSheetId, 'Want-Upgrade List', r, `Want-Upgrade List!A${r}:I${r}`, [['','','','','','','','','']], {}, 'Want list');";
    ok('S7 PLANTED: an old typed range + nine blanks put back is caught', offenders(planted) === 2, offenders(planted));
    ok('S8 PLANTED: an old append range is caught', offenders("sheetsAppend(sid, 'Want-Upgrade List!A:I', [row]);") === 1);
    ok('S8b PLANTED: the old concatenated shape is caught', offenders("rrRemoveRowConfirmed(sid, 'Want-Upgrade List', r, 'Want-Upgrade List!A' + r + ':I' + r, x);") === 1);
    ok('S8c PLANTED: a nine-blank row on its own line under the tab is caught', offenders("rrVerifiedRowUpdate(sid, 'Want-Upgrade List', r,\n  rng,\n  [['','','','','','','','','']],") === 1);
    ok('S8d PLANTED: the renumber table\'s typed last column is caught', offenders("    U: { tab: 'Want-Upgrade List', last: 'I', id: 6, v: 1, m: 8 },") === 1);
    ok('S9 the header check reads the whole width (app-setup.js asks rrWuHeaderRange)', /const _R_WU = rrWuHeaderRange\(\);/.test(APP('app-setup.js')));
  }
  {
    const n1 = (DATA.match(/name: _wu\(r\[rrWuCol\('Name'\)\]\)/g) || []).length + (DATA.match(/name: _us\(r\[rrWuCol\('Name'\)\]\)/g) || []).length;
    const n2 = (DATA.match(/link: _wu\(r\[rrWuCol\('Link'\)\]\)/g) || []).length + (DATA.match(/link: _us\(r\[rrWuCol\('Link'\)\]\)/g) || []).length;
    ok('S10 BOTH Want loaders (the start and the fresh fetch) read Name and Link', n1 === 2 && n2 === 2, [n1, n2]);
    const reads = (DATA.match(/rrWuDataRange\(\)/g) || []).length;
    ok('S11 every Want-Upgrade read in app-data.js asks the whole width (3 reads)', reads === 3, reads);
  }

  // ═══════════════════════════════════════════════════════════ M
  section('M — the catalog match: with the maker, never a number alone');
  {
    const w = page();
    const m1 = w.rrAddLinkMatch({ state: 'ok', name: LIONEL_2343.title, vendor: 'Lionel', sku: '2343' });
    ok('M1 a Lionel 2343 page → ONE choice: Lionel Postwar 2343', m1.choices.length === 1 && m1.choices[0].row._era === 'pw' && m1.choices[0].num === '2343', m1.choices.map(c => c.row._era + ' ' + c.num));
    ok('M2 the maker is the app\'s own name for it', m1.maker === 'Lionel' && m1.makerKey === 'lionel', m1);
    const w2 = page();
    const m2 = w2.rrAddLinkMatch({ state: 'ok', name: 'Hudson 2343 Santa Fe F3', vendor: 'Hobby Barn House Brand', sku: '' });
    ok('M3 no maker the app knows → no catalog choice at all', m2.choices.length === 0, m2.choices.length);
    ok('M4 …and the catalog is never even asked (no number-only lookup)', w2._fmCalls.length === 0, w2._fmCalls);
    const w3 = page({ layer1: L1, layer2: L1 });
    const m3 = w3.rrAddLinkMatch({ state: 'ok', name: 'Lionel 520 Box Cab Electric', vendor: 'Lionel', sku: '520' });
    ok('M5 only another maker\'s row has the number (American Flyer 520) → never offered', m3.choices.length === 0, m3.choices.map(c => c.row.brand));
    ok('M6 …though the lookup was asked WITH the maker', w3._fmCalls.length > 0 && w3._fmCalls.every(c => c.pref && c.pref.manufacturer === 'Lionel'), w3._fmCalls);
    const w4 = page({ layer2: L2.concat([R('520', 'pw', 'Lionel', 'Box Cab Electric', 'Lionel')]) });
    const m4 = w4.rrAddLinkMatch({ state: 'ok', name: 'Lionel 520 Box Cab Electric', vendor: 'Lionel', sku: '' });
    ok('M7 the maker\'s own 520 sits only in the whole catalog → that one is offered, the Flyer one never', m4.choices.length === 1 && m4.choices[0].row.brand === 'Lionel', m4.choices.map(c => c.row.brand + ' ' + c.row._era));
    const w5 = page();
    const m5 = w5.rrAddLinkMatch({ state: 'ok', name: 'Lionel 2056 Hudson', vendor: 'Lionel', sku: '' });
    ok('M8 two catalogs of one maker have the number → both offered ("Which one is it?")', m5.choices.length === 2 && m5.choices.map(c => c.row._era).sort().join() === 'mpc,pw', m5.choices.map(c => c.row._era));
    const w6 = page();
    const m6 = w6.rrAddLinkMatch({ state: 'ok', name: 'Lionel 6-82987 Union Pacific Big Boy', vendor: 'Lionel', sku: '' });
    ok('M9 the store writes 6-82987, the catalog 82987 → found through THE lookup, with the maker', m6.choices.length === 1 && m6.choices[0].row.itemNum === '82987', m6.choices.map(c => c.row.itemNum));
    ok('M10 a maker in the NAME counts when the store gives no vendor', w6.rrAddLinkMatch({ state: 'ok', name: 'MTH RailKing 30-1234-1 Pennsylvania GP9', vendor: '', sku: '' }).choices.length === 1);
    ok('M11 the numbers tried: the part number first, then the name\'s numbers', JSON.stringify(w.rrAddLinkNumbers({ sku: 'LNL-2343', name: 'Lionel 2343 (1950) Santa Fe' })) === JSON.stringify(['LNL-2343', '2343', '1950']), w.rrAddLinkNumbers({ sku: 'LNL-2343', name: 'Lionel 2343 (1950) Santa Fe' }));
  }

  // ═══════════════════════════════════════════════════════════ A
  section('A — the Add screen');
  {
    // A1–A6: a Trainz page for a catalog item
    const w = page({ direct: { [TZ_JS]: LIONEL_2343 } });
    w.rrAddLinkOpen('want');
    ok('A1 the screen opens with the paste box', !!$(w, '#addlink-ov') && !!$(w, '[data-addlink-url]'));
    await paste(w, TZ + '?srsltid=AYCXabc123&utm_source=google');
    ok('A2 the store\'s page is read (Trainz directly) and shown', w._fetched.indexOf(TZ_JS) >= 0 && !!$(w, '[data-addlink-state="ok"]') && /Santa Fe F3 AA/.test($(w, '#addlink-result').textContent), w._fetched);
    ok('A3 "Is this it?" with the catalog item and "None of these"', /Is this it\?/.test($(w, '#addlink-result').textContent) && $$(w, '[data-addlink-pick]').length === 2 && /Lionel Postwar 2343/.test($(w, '[data-addlink-pick="0"]').textContent));
    ok('A4 nothing is picked for him — Add waits', $(w, '[data-addlink-add]').disabled === true && $(w, '[data-addlink-pick="0"]').getAttribute('aria-pressed') === 'false');
    w.rrAddLinkPick(0);
    ok('A5 Yes → his price starts at the store\'s price', $(w, '[data-addlink-price]') && $(w, '[data-addlink-price]').value === '895');
    await add(w);
    const ap = w._appends[0] || { values: [[]] };
    const row = ap.values[0];
    ok('A6 ONE Want row, the whole width (A:N)', w._appends.length === 1 && ap.range === 'Want-Upgrade List!A:N' && row.length === 14, ap);
    ok('A7 the row: number, Want, Medium, his price, the maker, NO name, the link without tracking codes',
      row[0] === '2343' && row[1] === '' && row[2] === 'Want' && row[3] === 'Medium' && row[4] === '895' && row[8] === 'Lionel' && row[9] === '' && row[10] === TZ, row);
    const e = w.state.wantData['2343|'];
    ok('A8 the Want list holds it at once (its row, link, maker)', e && e.row === 7 && e.link === TZ && e.manufacturer === 'Lionel' && e.name === '', e);
    ok('A9 he is told, and the screen closes', w._toasts.indexOf('✓ Added to your Want list') >= 0 && !$(w, '#addlink-ov'), w._toasts);
  }
  {
    // A10–A13: a page the catalog has no row for → his own item
    const w = page({ relay: { [HB]: MTH_NEW } });
    w.rrAddLinkOpen('want');
    await paste(w, HB);
    ok('A10 another store is read through the relay', w._relayed.indexOf(HB) >= 0 && !!$(w, '[data-addlink-state="ok"]'), w._relayed);
    ok('A11 no catalog match → straight to his own item, its name filled in', !$(w, '[data-addlink-pick]') && $(w, '[data-addlink-own]') && $(w, '[data-addlink-name]').value === MTH_NEW.title && $(w, '[data-addlink-maker]').value === 'MTH');
    await add(w);
    const row = (w._appends[0] || { values: [[]] }).values[0];
    ok('A12 an own row: a LINK- code, the name, the maker, the price, the link', /^LINK-[0-9A-Z]{6,}$/.test(row[0]) && row[9] === MTH_NEW.title && row[8] === 'MTH' && row[4] === '1299.99' && row[10] === HB, row);
    const k = Object.keys(w.state.wantData)[0], e = w.state.wantData[k];
    ok('A13 its key is the code, and it is an own item', k === row[0] + '|' && w.rrWantIsOwn(e) && e.name === MTH_NEW.title, k);
  }
  {
    // A14–A16: a page that can't be read
    const w = page({});
    w.rrAddLinkOpen('want');
    await paste(w, 'https://www.somestore.example/item/12345');
    ok('A14 can\'t read the page → said so, the name and price boxes to fill', !!$(w, '[data-addlink-state="unreadable"]') && $(w, '[data-addlink-name]').value === '');
    await add(w);
    ok('A15 no name typed → "Type a name for it first." and nothing written', w._appends.length === 0 && w._toasts.indexOf('Type a name for it first.') >= 0, w._toasts);
    w.rrAddLinkField('name', '=HYPERLINK("x") Custom caboose');
    w.rrAddLinkField('price', '$65');
    await add(w);
    const row = (w._appends[0] || { values: [[]] }).values[0];
    ok('A16 typed → an own row, the name as typed, his price, the link', row[9] === '=HYPERLINK("x") Custom caboose' && row[4] === '65' && row[10] === 'https://www.somestore.example/item/12345', row);
    const cellRule = new Function(grab(APP('sheets.js'), 'rrSheetCell') + '\nreturn rrSheetCell;')();
    ok('A16b …and the ONE writer rule keeps a name that starts like a formula as words in his sheet', cellRule(row[9]) === "'" + row[9], cellRule(row[9]));
  }
  {
    // A17: a page the store took down
    const w = page({ direct: { [TZ_JS]: 404 } });
    w.rrAddLinkOpen('want');
    await paste(w, TZ);
    ok('A17 the store took the page down → said so, no Add button, nothing written', !!$(w, '[data-addlink-state="gone"]') && !$(w, '[data-addlink-add]') && w._appends.length === 0);
    await w.rrAddLinkSave(null);
    ok('A18 …and a save asked anyway writes nothing', w._appends.length === 0);
  }
  {
    // A19: not a web address
    const w = page({});
    w.rrAddLinkOpen('want');
    w.rrAddLinkUrl('lionel 2343');
    ok('A19 words that are not a web address → said so', !!$(w, '[data-addlink-state="notlink"]'));
  }
  {
    // A20–A21: already on the Want list
    const w = page({ direct: { [TZ_JS]: LIONEL_2343 }, wants: { '2343|': { itemNum: '2343', variation: '', manufacturer: 'Lionel', listType: 'Want', row: 4 } }, giftOn: false });
    w.rrAddLinkOpen('want');
    await paste(w, TZ); w.rrAddLinkPick(0); await add(w);
    ok('A20 the item is already on the Want list → told, nothing written, the screen stays', w._appends.length === 0 && w._toasts.indexOf('That item is already on your Want list.') >= 0 && !!$(w, '#addlink-ov'), w._toasts);
    const w2 = page({ relay: { [HB]: MTH_NEW }, wants: { 'LINK-AAA|': { itemNum: 'LINK-AAA', variation: '', name: 'Niagara', link: 'https://hobbybarn.example/products/mth-new-preorder/', listType: 'Want', row: 5 } }, giftOn: false });
    w2.rrAddLinkOpen('want');
    await paste(w2, HB); await add(w2);
    ok('A21 the same link (www., a closing / aside) is already there → told, nothing written', w2._appends.length === 0 && w2._toasts.indexOf('That link is already on your Want list.') >= 0, w2._toasts);
  }
  {
    // A22: one tap, one row
    const w = page({ direct: { [TZ_JS]: LIONEL_2343 } });
    w.rrAddLinkOpen('want');
    await paste(w, TZ); w.rrAddLinkPick(0);
    const b = $(w, '[data-addlink-add]');
    const p1 = w.rrAddLinkSave(b), p2 = w.rrAddLinkSave(b);
    await p1; await tick(w, 80);
    ok('A22 a quick second tap adds nothing more (one Want row)', w._appends.length === 1 && p2 === null, w._appends.length);
  }
  {
    // A23: "None of these" on a catalog match → his own item
    const w = page({ direct: { [TZ_JS]: LIONEL_2343 } });
    w.rrAddLinkOpen('want');
    await paste(w, TZ); w.rrAddLinkPick(-1);
    ok('A23 "None of these" → the own-item boxes', !!$(w, '[data-addlink-name]') && $(w, '[data-addlink-name]').value === LIONEL_2343.title);
    await add(w);
    const row = (w._appends[0] || { values: [[]] }).values[0];
    ok('A24 …saved as his own item, never as catalog 2343', /^LINK-/.test(row[0]) && row[9] === LIONEL_2343.title, row);
  }

  {
    // A25–A29: a catalog item that comes as a set
    const P = { '2343': { tender: '', bunit: '2343C', dummy: '2343T' } };
    const w = page({ direct: { [TZ_JS]: LIONEL_2343 }, partners: P });
    w.rrAddLinkOpen('want');
    await paste(w, TZ); w.rrAddLinkPick(0);
    const sets = $$(w, '[data-addlink-set]');
    ok('A25 an F3 with a dummy and a B unit → "What does this page sell?": just it, AA, AB, ABA', sets.length === 4 && /Just 2343/.test(sets[0].textContent) && /The AA set . 2343 \+ 2343T/.test(sets[1].textContent) && /2343 \+ 2343C \+ 2343T/.test(sets[3].textContent), sets.map(b => b.textContent));
    ok('A26 the page says "AA … Set" → the AA set starts picked, shown (never chosen unseen)', sets[1].getAttribute('aria-pressed') === 'true' && sets[0].getAttribute('aria-pressed') === 'false');
    await add(w);
    const rows = w._appends.map(a => a.values[0]);
    const g0 = rows[0] ? rows[0][7] : '', g1 = rows[1] ? rows[1][7] : '';
    ok('A27 the AA set → TWO Want rows, 2343 and 2343T, ONE group, the set\'s one price on each, the link on the lead',
      rows.length === 2 && rows[0][0] === '2343' && rows[1][0] === '2343T' && /^\[grp:[^\]]+\]$/.test(g0) && g0 === g1 && rows[0][4] === '895' && rows[1][4] === '895' && rows[0][10] === TZ && rows[1][10] === '', rows);
    const e0 = w.state.wantData['2343|'], e1 = w.state.wantData['2343T|'];
    ok('A28 the Want list holds both with the same group (one row, one price on the page)', e0 && e1 && e0.groupId && e0.groupId === e1.groupId && e0.notes === '' && e1.notes === '', [e0, e1]);
    const w2 = page({ direct: { [TZ_JS]: LIONEL_2343 }, partners: P });
    w2.rrAddLinkOpen('want'); await paste(w2, TZ); w2.rrAddLinkPick(0); w2.rrAddLinkSet(0); await add(w2);
    ok('A29 "Just 2343" → one row, no group', w2._appends.length === 1 && w2._appends[0].values[0][7] === '', w2._appends.map(a => a.values[0][0] + ':' + a.values[0][7]));
    const w3 = page({ direct: { [TZ_JS]: LIONEL_2343 }, partners: P, wants: { '2343T|': { itemNum: '2343T', variation: '', listType: 'Want', row: 3 } } });
    w3.rrAddLinkOpen('want'); await paste(w3, TZ); w3.rrAddLinkPick(0); await add(w3);
    ok('A30 a piece already on the Want list is left as it is (only the lead written)', w3._appends.length === 1 && w3._appends[0].values[0][0] === '2343' && w3.state.wantData['2343T|'].row === 3, w3._appends.map(a => a.values[0][0]));
    const w4 = page({ direct: { [TZ_JS]: LIONEL_2343 } });
    w4.rrAddLinkOpen('want'); await paste(w4, TZ); w4.rrAddLinkPick(0);
    ok('A31 an item with no set partners → no set question', $$(w4, '[data-addlink-set]').length === 0);
  }

  // ═══════════════════════════════════════════════════════════ G
  section('G — the gift list');
  {
    const own = { itemNum: 'LINK-MIXYZ12', variation: '', name: 'MTH 30-9999-1 New York Central Niagara (Pre-Order)', manufacturer: 'MTH', expectedPrice: '1299.99', listType: 'Want', row: 9, link: HB };
    const w = page({ wants: { 'LINK-MIXYZ12|': own }, giftRows: [['LINK-MIXYZ12', '', 'Yes', '1299.99', 'Hobby Barn', HB, '2026-12-02', '', '', '', '', '']] });
    await w.rrGiftOpen(); await tick(w, 60);
    const txt = $(w, '#gift-body').textContent;
    ok('G1 his gift screen shows the own item by its name — never its code', /New York Central Niagara/.test(txt) && !/LINK-/.test(txt), txt.slice(0, 300));
    ok('G2 "Add from a link" is on the gift list too', !!$(w, '[data-gift-add-link]'));
    await w.rrGiftView('preview'); await tick(w, 200);
    const pv = $(w, '[data-gift-preview]') ? $(w, '[data-gift-preview]').textContent : '';
    ok('G3 the preview (what family sees) reads "MTH 30-9999-1 New York Central Niagara…" — no code', /MTH 30-9999-1 New York Central Niagara/.test(pv) && !/LINK-/.test(pv) && !/MTH MTH/.test(pv), pv);
    // Text turns the family link on (one tap does both) and sends one line; the family copy is the published list
    let sent = '';
    Object.defineProperty(w.navigator, 'share', { value: function (d) { sent = d.text; return Promise.resolve(); }, configurable: true });
    await w.rrGiftText(); await tick(w, 200);
    // what the family page SHOWS: each item's name, price, limit and store links (its key is only the
    // page's own handle for the bought marks — gift/index.html puts it in data- attributes, never in words)
    const shown = JSON.stringify(((w._published || [])[0] || { list: { items: [] } }).list.items.map(it => [it.name, it.price, it.max, it.links]));
    ok('G4 the family copy shows the name and no code', (w._published || []).length >= 1 && /New York Central Niagara/.test(shown) && !/LINK-/.test(shown), shown.slice(0, 300));
    ok('G4c the family page uses an item\'s key only as a data- handle, never as words', !/el\([^)]*it\.key/.test(fs.readFileSync(path.join(__dirname, '..', 'gift', 'index.html'), 'utf8')));
    ok('G4b the text sent carries no code', !!sent && !/LINK-/.test(sent), sent);
  }
  {
    // G5–G7: Add with the gift box ticked
    const w = page({ direct: { [TZ_JS]: LIONEL_2343 } });
    w.rrAddLinkOpen('gift');
    await paste(w, TZ);
    ok('G5 before he picks there is nothing to tick yet (the box comes with the price)', !$(w, '[data-addlink-gift]'));
    w.rrAddLinkPick(0);
    ok('G5b opened from the gift list → "Also put it on my gift list" is there and ticked', !!$(w, '[data-addlink-gift]') && $(w, '[data-addlink-gift]').checked === true);
    await add(w); await tick(w, 120);
    const wantRow = w._appends.find(a => /Want-Upgrade/.test(a.range));
    const giftRow = w._appends.find(a => /Gift List/.test(a.range));
    ok('G6 the Want row AND the gift row are written', !!wantRow && !!giftRow, w._appends.map(a => a.range));
    const g = giftRow ? giftRow.values[0] : [];
    ok('G7 the gift row: ticked, his price, the store\'s name and the link, checked today', g[0] === '2343' && g[2] === 'Yes' && g[3] === 895 && g[4] === 'Trainz' && g[5] === TZ && g[6] === '2026-12-02', g);
    ok('G8 he is told both', w._toasts.indexOf('✓ Added to your Want list and your gift list') >= 0, w._toasts);
  }
  {
    // G9: already on the Want list + gift ticked → onto the gift list only
    const w = page({ direct: { [TZ_JS]: LIONEL_2343 }, wants: { '2343|': { itemNum: '2343', variation: '', manufacturer: 'Lionel', listType: 'Want', row: 4 } } });
    w.rrAddLinkOpen('gift');
    await paste(w, TZ); w.rrAddLinkPick(0); await add(w); await tick(w, 120);
    ok('G9 already on the Want list, gift ticked → no second Want row; it goes on the gift list', !w._appends.some(a => /Want-Upgrade/.test(a.range)) && w._appends.some(a => /Gift List/.test(a.range)) && w._toasts.indexOf('✓ Already on your Want list — now on your gift list too') >= 0, w._toasts);
  }
  {
    // G10: gift list switched off for this account → no box, nothing written there
    const w = page({ direct: { [TZ_JS]: LIONEL_2343 }, giftOn: false });
    w.rrAddLinkOpen('gift');
    await paste(w, TZ); w.rrAddLinkPick(0);
    ok('G10 no gift list on this account → no gift box on the Add screen', !$(w, '[data-addlink-gift]'));
    await add(w); await tick(w, 80);
    ok('G11 …and only the Want row is written', w._appends.length === 1 && /Want-Upgrade/.test(w._appends[0].range));
  }
  {
    // G12: the same link is not added twice to a gift item
    const w = page({ wants: { '2343|': { itemNum: '2343', variation: '', manufacturer: 'Lionel', listType: 'Want', row: 4 } },
      giftRows: [['2343', '', 'Yes', '800', 'Trainz', TZ, '2026-11-30', '', '', '', '', '']] });
    await w.rrGiftAddFromLink(w.state.wantData['2343|'], { url: TZ + '?srsltid=x', price: '895' }); await tick(w, 60);
    const upd = w._writes.filter(x => x.kind === 'rowupdate');
    const vals = upd.length ? upd[upd.length - 1].values[0] : [];
    ok('G12 a link the item already has is not added a second time', vals[5] === TZ && vals[8] === '', vals);
  }

  // ═══════════════════════════════════════════════════════════ W
  section('W — the Want page, a tap, Got It, the fold');
  {
    const w = page();
    w.eval(grab(PAGES, '_wuNumText')); w.eval(grab(PAGES, '_wuItemNumHTML'));   // linknumtype: the number cell reads THE shown number
    const own = { itemNum: 'LINK-MIXYZ12', variation: '', name: 'Custom caboose', listType: 'Want' };
    const cat = { itemNum: '2343', variation: '', listType: 'Want' };
    const h1 = w._wuItemNumHTML(own), h2 = w._wuItemNumHTML(cat);
    ok('W1 an own item\'s number cell reads "Your own item" — never its code', /Your own item/.test(h1) && !/LINK-/.test(h1), h1);
    ok('W2 a catalog item\'s number cell is its number, as before', h2 === '2343', h2);
    ok('W3 rrWantIsOwn: an entry with a Name is an own item, a catalog entry is not', w.rrWantIsOwn(own) === true && w.rrWantIsOwn(cat) === false && w.rrWantIsOwn({ itemNum: 'X', name: '  ' }) === false);
  }
  {
    // a tap on an own item opens its store page
    const w = page({ wants: { 'LINK-Q|': { itemNum: 'LINK-Q', variation: '', name: 'Kit', link: HB, listType: 'Want' } } });
    w._detailOpened = [];
    w._itemMasterIdx = function () { return 3; };
    w.showItemDetailPage = function (i) { w._detailOpened.push(i); };
    w.eval(grab(PAGES, '_wantViewDetail'));
    w._wantViewDetail('LINK-Q', '');
    ok('W4 a tap on an own item opens its store page, never a catalog page', w._opened.length === 1 && w._opened[0][0] === HB && w._detailOpened.length === 0, w._opened);
  }
  {
    // Got It on an own item → Add as a hand entry, filled in
    const w = page({ wants: { 'LINK-Q|': { itemNum: 'LINK-Q', variation: '', name: 'MTH 30-9999-1 New York Central Niagara', manufacturer: 'MTH', link: HB, listType: 'Want' } } });
    w.eval('var wizard = { data: { itemNum: "OLD" }, steps: [], step: 3, matchedItem: { itemNum: "OLD" } };');
    w._wiz = [];
    w.openWizard = function (t) { w._wiz.push('open:' + t); };
    w.getSteps = function (t) { w._wiz.push('steps:' + t); return [{ id: 'manualManufacturer' }]; };
    w.renderWizardStep = function () { w._wiz.push('render'); };
    w.eval(grab(PAGES, 'moveWantToCollection'));
    w.moveWantToCollection('LINK-Q', '');
    await tick(w, 220);
    const d = w.eval('wizard.data');
    ok('W5 Got It opens Add for the collection', w._wiz[0] === 'open:collection', w._wiz);
    ok('W6 …as a hand entry: its maker, its name as the description, no guessed number', d._manualEntry === true && d.itemCategory === 'manual' && d.manualManufacturer === 'MTH' && !d.manualItemNum && d.manualDesc === 'MTH 30-9999-1 New York Central Niagara' && !('itemNum' in d), d);
    ok('W7 …and the save knows to take it off the Want list', d._fromWantList === true && d._fromWantKey === 'LINK-Q|', d);
  }
  {
    // the take-off: ONE helper, asked by the catalog save AND the hand-entry save
    const saveItem = grab(SAVE, 'saveWizardItem'), manual = grab(SAVE, '_saveManualEntry'), off = grab(SAVE, '_wsTakeOffWant');
    ok('W8 the hand-entry save takes a Got It off the Want list', /_wsTakeOffWant\(d\._fromWantKey\)/.test(manual), '');
    ok('W9 the catalog save asks the same helper', /_wsTakeOffWant\(d\._fromWantKey\)/.test(saveItem));
    ok('W10 the helper blanks the row across the whole width', /rrWuRowRange\(we\.row\), \[rrWuBlankRow\(\)\]/.test(off), off);
    const w = page({ wants: { 'LINK-Q|': { itemNum: 'LINK-Q', variation: '', name: 'Kit', listType: 'Want', row: 12 } } });
    w.eval(off);
    w._wsTakeOffWant('LINK-Q|'); await tick(w, 10);
    const wr = w._writes.find(x => x.kind === 'rowupdate');
    ok('W11 run: row 12 blanked A:N (14 blanks) and gone from the list', wr && wr.range === 'Want-Upgrade List!A12:N12' && wr.values[0].length === 14 && !w.state.wantData['LINK-Q|'], wr);
  }
  {
    // the fold never pairs an own item by its made-up number
    const foldSrc = ['_wantGroupOf', '_wantOwnedGroupOf', '_wantPieceKey', '_wantIsCompanion', 'foldWantEntries'].map(n => grab(APPJS, n)).join('\n');
    const run = (src) => {
      const ctx = { window: {}, state: { personalData: {} }, rrWantIsOwn: function (e) { return !!(e && e.name); },
        getMatchingTenders: function (n) { return n === 'LINK-A' ? ['LINK-B'] : []; }, getSetPartner: function () { return null; }, getADummyPartner: function () { return null; } };
      vm.createContext(ctx); vm.runInContext(src, ctx);
      return ctx.foldWantEntries([{ itemNum: 'LINK-A', name: 'Engine kit', listType: 'Want' }, { itemNum: 'LINK-B', name: 'Tender kit', listType: 'Want' }]).length;
    };
    ok('W12 two own items are never folded into one row by their codes', run(foldSrc) === 2, run(foldSrc));
    const planted = foldSrc.replace('if (leadOf[i] >= 0 || owned[i] || ownRow[i]) return;', 'if (leadOf[i] >= 0 || owned[i]) return;')
      .replace("if (leadOf[i] < 0 && !owned[i] && !ownRow[i])", "if (leadOf[i] < 0 && !owned[i])");
    ok('W13 PLANTED: the own-item guard taken out → they fold (the W12 check would catch it)', planted !== foldSrc && run(planted) === 1, run(planted));
  }
  {
    // every other screen that lists Want items shows an own item by its name
    const checks = [
      ['reports.js', /const _ow=\(typeof rrWantIsOwn==='function'\)&&rrWantIsOwn\(e\)/],
      ['dashboard.js', /var _wOwn = \(typeof rrWantIsOwn === 'function'\) && rrWantIsOwn\(w\);/],
      ['show-mode.js', /var own = \(typeof rrWantIsOwn === 'function'\) && rrWantIsOwn\(w\);/],
      ['gift-list.js', /function _master\(e\) \{ if \(_own\(e\)\) return \{\};/],
    ];
    checks.forEach(c => ok('W14 ' + c[0] + ' asks rrWantIsOwn before it looks an entry up or prints its number', c[1].test(APP(c[0]))));
    const cardBranches = (PAGES.match(/const master = _wOwn \? null : \(u\._master \|\| findMaster\(u\.itemNum, '', u\)\);/g) || []).length;
    ok('W15 the Want page\'s card AND table branches never look an own item up', cardBranches === 2, cardBranches);
    const titles = (PAGES.match(/title: _wOwn \? name : /g) || []).length;
    ok('W16 the ⋯ sheet\'s title shows an own item\'s name, not its code (both branches)', titles === 2, titles);
    ok('W17 a store-provided name is escaped on the Want page (card and table)', (PAGES.match(/\$\{(?:name \? )?rrEsc\(name\)(?:\}\$\{| \+ \()_wOwn \? '' : rrOwnStar\(pd, 'roadName'\)/g) || []).length === 2);
  }

  // ═══════════════════════════════════════════════════════════ R
  section('R — the independent review\'s findings, each proven');
  {
    // R1: the eBay pop-up — an own item shows its name only, every word escaped, every argument safe
    const w = page({ wants: { 'LINK-Q|': { itemNum: 'LINK-Q', variation: '', name: 'Kit 40" <img src=x onerror=alert(1)>', listType: 'Want' } } });
    w.rrDismissGuard = function () {};
    w.rrNumLabel = function (n) { return 'No. ' + n; };
    w.eval(grab(PAGES, '_wantRowFor') + '\n' + grab(PAGES, 'wantFindOnEbay'));
    w.wantFindOnEbay('LINK-Q', 'Kit 40" <img src=x onerror=alert(1)>', '');
    const m = $(w, '#ebay-search-modal');
    const html = m ? m.innerHTML : '';
    ok('R1 eBay for an own item: no "No. LINK-…" line', !!m && !/LINK-Q/.test(m.textContent), m && m.textContent.slice(0, 160));
    ok('R2 …the store\'s title is text, never markup (no <img> made)', !!m && !m.querySelector('img') && /Kit 40"/.test(m.textContent));
    const btn = m ? Array.prototype.slice.call(m.querySelectorAll('button')).filter(b => /_ebayDoSearch/.test(b.getAttribute('onclick') || ''))[0] : null;
    let called = null; w._ebayDoSearch = function (a, b, c) { called = [a, b, c]; };
    try { if (btn) w.eval(btn.getAttribute('onclick')); } catch (e) {}   // the inline handler as the browser would run it
    ok('R3 …and the Search button still works with a " in the title (the right words reach the search)', !!called && called[1] === 'Kit 40" <img src=x onerror=alert(1)>', called);
    const plantedEb = grab(PAGES, 'wantFindOnEbay').replace("${rrJsArg(roadName || '')}", "${(roadName||'').replace(/'/g,\"\\\\'\")}");
    const w2 = page({ wants: { 'LINK-Q|': { itemNum: 'LINK-Q', variation: '', name: 'Kit 40"', listType: 'Want' } } });
    w2.rrDismissGuard = function () {}; w2.rrNumLabel = function (n) { return 'No. ' + n; };
    w2.eval(grab(PAGES, '_wantRowFor') + '\n' + plantedEb);
    w2.wantFindOnEbay('LINK-Q', 'Kit 40"', '');
    let called2 = null; w2._ebayDoSearch = function (a, b) { called2 = [a, b]; };
    const b2 = Array.prototype.slice.call(w2.document.querySelectorAll('#ebay-search-modal button')).filter(b => /_ebayDoSearch/.test(b.getAttribute('onclick') || ''))[0];
    try { if (b2) w2.eval(b2.getAttribute('onclick')); } catch (e) {}
    ok('R4 PLANTED: the old quote-only escaping put back → the Search button breaks on a " (R3 would catch it)', plantedEb !== grab(PAGES, 'wantFindOnEbay') && !(called2 && called2[1] === 'Kit 40"'), called2);
  }
  {
    // R5: the maker column and the store's words — escaped on the page, cleaned at the source
    ok('R5 the Want table\'s maker cell is escaped', /\$\{u\.manufacturer \? rrEsc\(u\.manufacturer\) : '<span class="text-dim">—<\/span>'\}/.test(PAGES));
    ok('R5b PLANTED: the raw maker cell put back is caught', !/\$\{u\.manufacturer \? rrEsc\(u\.manufacturer\)/.test(PAGES.replace('${u.manufacturer ? rrEsc(u.manufacturer) : ', '${u.manufacturer || ')));
    const w = page({ relay: { [HB]: Object.assign({}, MTH_NEW, { title: 'Niagara <b>Pre-Order</b>\u0007', vendor: 'Odd <Shop> Brand' }) } });
    w.rrAddLinkOpen('want'); await paste(w, HB);
    ok('R6 a store\'s title and vendor arrive as plain words (no < > or control characters)', $(w, '[data-addlink-name]').value === 'Niagara b Pre-Order /b' && $(w, '[data-addlink-maker]').value === 'Odd Shop Brand', [$(w, '[data-addlink-name]').value, $(w, '[data-addlink-maker]').value]);
  }
  {
    // R7: a Want-Upgrade tab narrower than its columns heals itself (header repair, Remove, Got It, the add)
    const heal = 'async ' + grab(APP('sheets.js'), '_rrGridHeal');
    ok('R7 the grid heal widens the Want-Upgrade List to WISHLIST_HEADERS', /tab === 'Want-Upgrade List' && typeof WISHLIST_HEADERS !== 'undefined'[\s\S]{0,200}rrEnsureGridColumns\(spreadsheetId, 'Want-Upgrade List', WISHLIST_HEADERS\.length\)/.test(heal));
    const ctx = { state: { personalSheetId: 'S' }, WISHLIST_HEADERS: new Array(11), PERSONAL_TAB: 'My Collection', SOLD_HEADERS: [], console: { warn() {} }, asked: [] };
    ctx.rrEnsureGridColumns = function (sid, tab, n) { ctx.asked.push([tab, n]); return Promise.resolve({ cols: 9, widened: n - 9 }); };
    vm.createContext(ctx); vm.runInContext(heal, ctx);
    const grew = await ctx._rrGridHeal('S', 'Want-Upgrade List!A2:K2', { error: { message: 'Range (Want-Upgrade List!A2:K2) exceeds grid limits. Max columns: 9' } });
    ok('R8 run: a write past a 9-wide Want tab → widened to 11, and the write tries once more', grew === true && JSON.stringify(ctx.asked) === JSON.stringify([['Want-Upgrade List', 11]]), ctx.asked);
    const ctx2 = Object.assign({}, ctx, { asked: [] }); ctx2.rrEnsureGridColumns = ctx.rrEnsureGridColumns.bind(null); vm.createContext(ctx2);
    vm.runInContext(heal.replace("tab === 'Want-Upgrade List' && typeof WISHLIST_HEADERS", "false && typeof WISHLIST_HEADERS"), ctx2);
    ok('R8b PLANTED: the Want tab taken out of the heal → no widening (R8 would catch it)', (await ctx2._rrGridHeal('S', 'Want-Upgrade List!A2:K2', { error: { message: 'exceeds grid limits' } })) === false);
  }
  {
    // R9: Show Mode "Found it" on an own item → the hand-entry road, never the code in the number box
    const sm = APP('show-mode.js');
    ok('R9 Show Mode\'s Found it sends an own item to moveWantToCollection (the hand-entry road)', /rrWantIsOwn\(_ow\) && typeof moveWantToCollection === 'function'\) \{\s*_handoff\(function \(\) \{ moveWantToCollection\(num, ''\); \}\);/.test(sm));
    ok('R9b PLANTED: that branch taken out is caught', !/moveWantToCollection\(num, ''\)/.test(sm.replace("_handoff(function () { moveWantToCollection(num, ''); });", '')));
  }
  {
    // R10: the set partners — this maker, this catalog only
    const w = page({ direct: { [TZ_JS]: LIONEL_2343 }, partners: { '2343': { tender: '', bunit: '2343C', dummy: '520' } } });
    w.rrAddLinkOpen('want'); await paste(w, TZ); w.rrAddLinkPick(0);
    const labels = $$(w, '[data-addlink-set]').map(b => b.textContent);
    ok('R10 a "partner" that is another maker\'s row (Flyer 520) is never offered; the real B unit is', labels.length === 2 && /2343 \+ 2343C/.test(labels[1]) && !labels.some(t => /520/.test(t)), labels);
    const al = AL_BLOCK();
    const pl = al.replace("if (!mine(p.dummy)) p.dummy = '';", '');
    const w2 = page({ al: pl, direct: { [TZ_JS]: LIONEL_2343 }, partners: { '2343': { tender: '', bunit: '2343C', dummy: '520' } } });
    w2.rrAddLinkOpen('want'); await paste(w2, TZ); w2.rrAddLinkPick(0);
    ok('R10b PLANTED: the partner check taken out → the Flyer 520 is offered as the dummy (R10 would catch it)', pl !== al && $$(w2, '[data-addlink-set]').some(b => /520/.test(b.textContent)));
  }
  {
    // R11: a set whose second piece fails to save says so — never "✓ Added"
    const w = page({ direct: { [TZ_JS]: LIONEL_2343 }, partners: { '2343': { tender: '', bunit: '', dummy: '2343T' } } });
    let n = 0; const realAppend = w.sheetsAppend;
    w.sheetsAppend = function (sh, r, v) { n++; if (n === 2) return Promise.reject(new Error('503')); return realAppend(sh, r, v); };
    w.rrAddLinkOpen('want'); await paste(w, TZ); w.rrAddLinkPick(0); await add(w);
    ok('R11 the lead saved, the dummy did not → "1 piece(s) … could not be saved", no "✓ Added"', w._toasts.some(t => /1 piece\(s\) of the set could not be saved/.test(t)) && !w._toasts.some(t => /^✓ Added/.test(t)) && !!w.state.wantData['2343|'] && !w.state.wantData['2343T|'], w._toasts);
  }
  {
    // R12: the same number from ANOTHER maker is said so, never taken for this one
    const w = page({ direct: { [TZ_JS]: LIONEL_2343 }, wants: { '2343|': { itemNum: '2343', variation: '', manufacturer: 'MTH', listType: 'Want', row: 4 } } });
    w.rrAddLinkOpen('gift'); await paste(w, TZ); w.rrAddLinkPick(0); await add(w); await tick(w, 80);
    ok('R12 an MTH 2343 on the list, a Lionel 2343 picked → told why, nothing written, not put on the gift list in its place', w._appends.length === 0 && w._toasts.some(t => /already has a MTH 2343/.test(t)), w._toasts);
    // R13: a link already saved (as an own item) is not added again as a catalog pick
    const w2 = page({ direct: { [TZ_JS]: LIONEL_2343 }, giftOn: false, wants: { 'LINK-Z|': { itemNum: 'LINK-Z', variation: '', name: 'Santa Fe set', link: TZ, listType: 'Want', row: 6 } } });
    w2.rrAddLinkOpen('want'); await paste(w2, TZ); w2.rrAddLinkPick(0); await add(w2);
    ok('R13 the same store page already on the list (as an own item) → not added again as a catalog item', w2._appends.length === 0 && w2._toasts.indexOf('That link is already on your Want list.') >= 0, w2._toasts);
  }
  {
    // R14–R16: editing an own item
    const own = { itemNum: 'LINK-Q', variation: '', name: 'Kit', manufacturer: 'MTH', expectedPrice: '50', priority: 'Medium', listType: 'Want', link: HB, row: 12 };
    const w = page({ wants: { 'LINK-Q|': own } });
    w.eval(grab(PAGES, '_wuMenu').replace(/RR_LIST_LAYOUT\.\w+/g, "'x'"));
    const menu = w._wuMenu(own, true, 'Kit').filter(Boolean).map(x => x.label);
    ok('R14 the ⋯ sheet of an own item has Edit (and the store page)', menu.indexOf('✎ Edit') >= 0 && menu.indexOf('🔗 Store page') >= 0, menu);
    w.rrAddLinkEdit('LINK-Q|');
    const ov = $(w, '#addlink-edit-ov');
    ov.querySelector('[data-addlink-edit="name"]').value = 'Niagara kit';
    ov.querySelector('[data-addlink-edit="price"]').value = '$75';
    ov.querySelector('[data-addlink-edit="priority"]').value = 'High';
    await w.rrAddLinkEditSave($(w, '[data-addlink-edit-save]')); await tick(w, 30);
    const wr = w._writes.filter(x => x.kind === 'rowupdate').pop() || {};
    ok('R15 Save writes the WHOLE row back (A:N) — the new name, price, priority; the link and the code kept', wr.range === 'Want-Upgrade List!A12:N12' && wr.values[0][0] === 'LINK-Q' && wr.values[0][3] === 'High' && wr.values[0][4] === '75' && wr.values[0][9] === 'Niagara kit' && wr.values[0][10] === HB, wr);
    ok('R16 the list shows the change at once, and the edit box closes', own.name === 'Niagara kit' && own.expectedPrice === '75' && !$(w, '#addlink-edit-ov'));
  }
  {
    // R17: the screens the review named — Deleted Rows and the share sheet — never show the code
    const bk = APP('backup.js'), sh = APP('share.js');
    ok('R17 Deleted Rows names a removed own item by its Name', /t\.tab === 'Want-Upgrade List' && typeof rrWuCol === 'function'\) \? String\(t\.cells\[rrWuCol\('Name'\)\]/.test(bk));
    ok('R17b PLANTED: that line taken out is caught', !/rrWuCol\('Name'\)/.test(bk.replace("String(t.cells[rrWuCol('Name')] || '').trim()", "''")));
    ok('R18 the share sheet prints an own item\'s name on its number line, never "No. "', /doc\.text\(itemNum \? \(/.test(sh));
    ok('R18b PLANTED: the old number line put back is caught', !/doc\.text\(itemNum \? \(/.test(sh.replace('doc.text(itemNum ? (', 'doc.text((')));
  }
  {
    // planted copies for the source scans above (rule 6: every scan proves it can fail)
    const plant = (name, re, src, from, to) => { const p = src.split(from).join(to);   // every copy (some lines are in both the card and the table branch)
      ok('R19 PLANTED: ' + name, p !== src && !re.test(p)); };
    plant('S9 the header check typed again', /const _R_WU = rrWuHeaderRange\(\);/, APP('app-setup.js'), 'const _R_WU = rrWuHeaderRange();', "const _R_WU = 'Want-Upgrade List!A2:I2';");
    plant('W8 the hand-entry take-off removed', /_wsTakeOffWant\(d\._fromWantKey\)/, grab(SAVE, '_saveManualEntry'), '_wsTakeOffWant(d._fromWantKey);', '');
    plant('W9 the catalog take-off removed', /_wsTakeOffWant\(d\._fromWantKey\)/, grab(SAVE, 'saveWizardItem'), '_wsTakeOffWant(d._fromWantKey);', '');
    plant('W10 the take-off cut back to nine', /rrWuRowRange\(we\.row\), \[rrWuBlankRow\(\)\]/, grab(SAVE, '_wsTakeOffWant'), 'rrWuRowRange(we.row), [rrWuBlankRow()]', "rng, [['','','','','','','','','']]");
    plant('W14 the report\'s own-item check removed', /const _ow=\(typeof rrWantIsOwn==='function'\)&&rrWantIsOwn\(e\)/, APP('reports.js'), "const _ow=(typeof rrWantIsOwn==='function')&&rrWantIsOwn(e)", 'const _ow=false');
    plant('W15 the Want page\'s lookup guard removed', /const master = _wOwn \? null : \(u\._master \|\| findMaster\(u\.itemNum, '', u\)\);/, PAGES, "const master = _wOwn ? null : (u._master || findMaster(u.itemNum, '', u));", "const master = u._master || findMaster(u.itemNum, '', u);");
    plant('W17 the escaped own-item name removed', /\$\{name \? rrEsc\(name\) \+ \(_wOwn/, PAGES, '${name ? rrEsc(name) + (_wOwn', '${name ? name + (_wOwn');
    const n10 = (d) => (d.match(/name: _wu\(r\[rrWuCol\('Name'\)\]\)/g) || []).length + (d.match(/name: _us\(r\[rrWuCol\('Name'\)\]\)/g) || []).length;
    ok('R19 PLANTED: S10 a loader that stops reading Name is caught', n10(DATA.replace("name: _us(r[rrWuCol('Name')]),", '')) === 1);
    ok('R19 PLANTED: S11 a typed read put back is caught', (DATA.replace('sheetsGet(_p3bSheet, rrWuDataRange())', "sheetsGet(_p3bSheet, 'Want-Upgrade List!A3:I')").match(/rrWuDataRange\(\)/g) || []).length === 2);
    ok('R19 PLANTED: G4c a family page that printed an item\'s key is caught', /el\([^)]*it\.key/.test("var p = el('p', 'x', it.key);"));
  }

  // ═══════════════════════════════════════════════════════════ P
  section('P — planted offenders');
  {
    // P1: the maker check removed from the match → another maker's row offered
    const al = AL_BLOCK();
    const pl = al.replace("if (row && _alRowMakerKey(row) === key) rows = _alRowsOf(row.itemNum, key, row);", "if (row) rows = [row];");
    const w = page({ al: pl, layer1: L1, layer2: L1 });
    const m = w.rrAddLinkMatch({ state: 'ok', name: 'Lionel 520 Box Cab Electric', vendor: 'Lionel', sku: '520' });
    ok('P1 PLANTED: the maker check on THE lookup\'s answer taken out → the Flyer 520 is offered (M5 would catch it)', pl !== al && m.choices.length === 1 && m.choices[0].row.brand === 'American Flyer', m.choices.length);
    // P2: no-maker guard removed → a number-only lookup happens
    const pl2 = al.replace("if (!key || typeof findMaster !== 'function') return res;", "if (typeof findMaster !== 'function') return res;");
    const w2 = page({ al: pl2 });
    w2.rrAddLinkMatch({ state: 'ok', name: 'Hudson 2343 Santa Fe F3', vendor: 'House Brand', sku: '' });
    ok('P2 PLANTED: the "no maker → no lookup" guard taken out → the catalog is asked by number alone (M4 would catch it)', pl2 !== al && w2._fmCalls.length > 0, w2._fmCalls.length);
    // P3: the maker filter on the index rows removed → another maker's row offered
    const pl3 = al.replace("if (!m || eras[e] || _alRowMakerKey(m) !== key) return;", "if (!m || eras[e]) return;");
    const w3 = page({ al: pl3, layer2: L2.concat([R('2343', 'af', '', 'Flyer 2343', 'American Flyer')]) });
    const m3 = w3.rrAddLinkMatch({ state: 'ok', name: 'Lionel 2343 Santa Fe F3 AA', vendor: 'Lionel', sku: '' });
    ok('P3 PLANTED: the maker filter on the catalog rows taken out → a Flyer 2343 is offered (M1 would catch it)', pl3 !== al && m3.choices.some(c => c.row.brand === 'American Flyer'), m3.choices.map(c => c.row.brand));
    // P4: the save guard removed → a double tap writes two rows
    const pl4 = al.replace("if (typeof rrOnce === 'function') return rrOnce('addlink-save', _alSaveNow, btn);", '');
    const w4 = page({ al: pl4, direct: { [TZ_JS]: LIONEL_2343 } });
    w4.rrAddLinkOpen('want'); await paste(w4, TZ); w4.rrAddLinkPick(0);
    const pa = w4.rrAddLinkSave(null), pb = w4.rrAddLinkSave(null); await pa; await pb; await tick(w4, 80);
    ok('P4 PLANTED: the one-tap guard taken out → two Want rows (A22 would catch it)', pl4 !== al && w4._appends.length === 2, w4._appends.length);
    // P5: the own-item name shown with its code on the gift list
    const pg = GIFT.replace("    if (_own(e)) {\n      var nm", "    if (false) {\n      var nm");
    const own = { itemNum: 'LINK-MIXYZ12', variation: '', name: 'Custom caboose', manufacturer: 'MTH', listType: 'Want', row: 9 };
    const w5 = page({ gift: pg, wants: { 'LINK-MIXYZ12|': own }, giftRows: [['LINK-MIXYZ12', '', 'Yes', '50', '', '', '', '', '', '', '', '']] });
    await w5.rrGiftOpen(); await tick(w5, 60);
    ok('P5 PLANTED: the gift list\'s own-item name taken out → the code shows (G1 would catch it)', pg !== GIFT && /LINK-/.test($(w5, '#gift-body').textContent));
    // P6: a blank row cut back to nine → the scan catches it
    const ps = SAVE.replace('rrWuRowRange(we.row), [rrWuBlankRow()]', "`Want-Upgrade List!A${we.row}:I${we.row}`, [['','','','','','','','','']]");
    ok('P6 PLANTED: the take-off cut back to a typed nine-wide row → the S6 scan counts it', ps !== SAVE && offenders(ps) === offenders(SAVE) + 2, offenders(ps) - offenders(SAVE));
    // P7: a set saved without its group → two loose rows (the fold could not show one row, one price)
    const pl7 = al.replace("put('Notes', grp ? '[grp:' + grp + ']' : '');", "put('Notes', '');");
    const w7 = page({ al: pl7, direct: { [TZ_JS]: LIONEL_2343 }, partners: { '2343': { tender: '', bunit: '', dummy: '2343T' } } });
    w7.rrAddLinkOpen('want'); await paste(w7, TZ); w7.rrAddLinkPick(0); await add(w7);
    const n7 = w7._appends.map(a => a.values[0][7]);
    ok('P7 PLANTED: the set\'s group taken off its rows → no [grp:] on them (A27 would catch it)', pl7 !== al && n7.length === 2 && n7.every(x => x === ''), n7);
  }

  // ── T · the shared test helper (tests/lib/wu-helpers.js) hands harnesses the app's OWN shape ──
  // Eight older harnesses lift slices of app code that now ask rrWuRowRange & co.
  // They get them from this one lifter — never a typed stand-in — so prove it.
  section('T — the shared Want-shape lifter');
  {
    const WU = require('./lib/wu-helpers');
    const H = WU.api.WISHLIST_HEADERS;
    ok('T1 it lifts the app\'s real column list (14 wide: Name, Link, Store Item #, Item Type, Era at the end)', H.length === 14 && H[9] === 'Name' && H[10] === 'Link' && H[12] === 'Item Type' && H[13] === 'Era', H);
    ok('T2 its ranges follow that list (A5:N5, A:N, A3:N, A2:N2, 14 blanks)',
      WU.api.rrWuRowRange(5) === 'Want-Upgrade List!A5:N5' && WU.api.rrWuAppendRange() === 'Want-Upgrade List!A:N' &&
      WU.api.rrWuDataRange() === 'Want-Upgrade List!A3:N' && WU.api.rrWuHeaderRange() === 'Want-Upgrade List!A2:N2' &&
      WU.api.rrWuBlankRow().length === 14);
    ok('T3 the helpers-only text declares no column list (a harness keeps its own)', !/WISHLIST_HEADERS\s*=/.test(WU.helpersSrc) && /WISHLIST_HEADERS\s*=/.test(WU.src));
    let threw = '';
    try { WU._lift.braceBlock('function colLetter(i) { return i; }', 'function rrWuBlankRow()'); } catch (e) { threw = e.message; }
    ok('T4 PLANTED: a helper gone from app.js → the lifter THROWS (never a silent stand-in)', /not in app\/app\.js/.test(threw), threw);
  }
}

main().then(function () {
  console.log('\n' + pass + ' passed, ' + fail + ' failed  (addlink_tests)');
  process.exit(fail ? 1 : 0);
}, function (e) {
  console.log('CRASH ' + (e && e.stack || e));
  process.exit(1);
});
