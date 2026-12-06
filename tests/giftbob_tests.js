// ════════════════════════════════════════════════════════════════════════════
// giftbob_tests.js — 2026-12-05 (giftbob): four fixes from customer Bob's first
// try of the Gift list (PLAN_2026-12-05_GIFT_LIST_BOB_FOUR_FIXES.md).
//
// Bob (Windows), 2026-12-05: he added an E-Z Catch hopper with "Add from a link"
// and the list his wife got said WHAT he wants but not WHERE; "Ask me where to
// find this one" spoils the surprise; Text "brought up my phone, clicked on that
// but nothing happened"; Contact → "Send an Email" did nothing.
// [stated] Brad 16:59 CT "Yes" (plan), 17:03 CT "Make sure every item has a store
// or a link or it don't go on the list", 20:29 CT "Yes" (build).
//
// The REAL app in real Chromium (tests/lib/list-layout-world.js — index.html and
// every app file). Only the outside world is stood in for: Google Sheets, the
// backend (vaultPost), the store reader, new windows, the clipboard, the share
// sheet.
//   W  the Want item's store link reaches the gift list: an item ticked before
//      (Bob's hopper) takes it when the list opens, and is saved; an item ticked
//      now takes it at once; an item with its own store keeps its own
//   N  no store, not on the list: left off the preview, the email, the printout
//      and the family copy; named for HIM above the preview; a red note on his
//      screen; "Ask me where" nowhere; nothing ready → no Email / Text / Print
//   T  Text on a computer: the copy-and-scan box (the text copied, a text-message
//      code holding it), never the share box; on a phone: the share sheet, as before
//   C  Contact on a computer: "Send an Email" opens the web email page addressed
//      to us, the address shows with Copy; on a phone the mail link does its job
//   F  the family page leaves off an item with no link that opens
//   P  planted offenders: each old shape put back turns its check red
// Run:  node tests/giftbob_tests.js
// ════════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path');
const { pw, world, show, APP } = require('./lib/list-layout-world');
const { plantsOn, plantsSkipped } = require('./lib/plants');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail !== undefined ? '  -> ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 600) : '')); }
}
function section(t) { console.log('\n== ' + t + ' =='); }
const read = f => fs.readFileSync(path.join(APP, f), 'utf8');
const FAMILY_FILE = path.join(APP, '..', 'gift', 'index.html');

const EZ_URL = 'https://www.ezcatch.example/products/hopper-24123';
const TICK_URL = 'https://www.trainz.com/products/atlas-boxcar-77';
const TZ_URL = 'https://www.trainz.com/products/lionel-6464-275';

// The outside world, stood in. G = what the gift tab holds on the sheet.
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const STAND_INS = (rows, o) => `
(function () {
  ${(o && o.phoneUA) ? "Object.defineProperty(navigator, 'userAgent', { configurable: true, get: () => " + JSON.stringify(IPHONE_UA) + " });" : ''}
  window._t = { opened: [], writes: [], shared: [], copied: [], published: [], printed: [], toasts: [] };
  const realFeature = window.rrFeatureOn;
  window.rrFeatureOn = n => n === 'giftlist' ? true : realFeature(n);
  state.personalSheetId = 'SHEET1';
  accessToken = 'tok';
  // two own items from "Add from a link" (Bob's hopper was ticked on the gift list BEFORE this release)
  state.wantData['LINK-EZ1|'] = { itemNum: 'LINK-EZ1', variation: '', name: 'E-Z Catch hopper 24123', manufacturer: 'Atlas O',
    priority: 'Medium', expectedPrice: '45', listType: 'Want', row: 10, link: '${EZ_URL}' };
  state.wantData['LINK-TICK1|'] = { itemNum: 'LINK-TICK1', variation: '', name: 'Atlas boxcar 77', manufacturer: 'Atlas O',
    priority: 'Medium', expectedPrice: '60', listType: 'Want', row: 11, link: '${TICK_URL}' };
  window._withTokenRetry = fn => fn();   // Google's sign-in pass: there is none in a test
  const realFetch = window.fetch;
  window.fetch = function (u, init) {
    if (/sheets\\.googleapis\\.com/.test(String(u))) return Promise.resolve({ json: () => Promise.resolve({ sheets: [{ properties: { title: 'Gift List' } }] }) });
    return realFetch.apply(this, arguments);
  };
  // the gift tab: what is written is what is read next time (a second opening sees the saves)
  const ROWS = ${JSON.stringify(rows)};
  const realGet = window.sheetsGet;
  window.sheetsGet = function (sh, range) { return /Gift List/.test(String(range)) ? Promise.resolve({ values: JSON.parse(JSON.stringify(ROWS)) }) : realGet.apply(this, arguments); };
  window.sheetsAppend = function (sh, range, values) { _t.writes.push({ kind: 'append', range, values }); ROWS.push(values[0].slice()); return Promise.resolve(ROWS.length + 1); };
  window.sheetsUpdate = function (sh, range, values) { _t.writes.push({ kind: 'update', range, values }); return Promise.resolve({}); };
  window.rrVerifiedRowUpdate = function (sh, tab, row, range, values) { _t.writes.push({ kind: 'rowupdate', row, range, values }); ROWS[row - 2] = values[0].slice(); return Promise.resolve(true); };
  window.vaultPost = function (p) {
    if (p.action === 'gift_link') return Promise.resolve({ status: 200, listId: ${(o && o.shared) ? "'a'.repeat(32)" : "''"} });
    if (p.action === 'gift_publish') { _t.published.push(p.list); return Promise.resolve({ status: 200, listId: 'a'.repeat(32) }); }
    return Promise.resolve({ status: 400, message: 'Unknown action' });
  };
  window.rrStoreProduct = url => Promise.resolve(/gone/.test(url) ? { state: 'gone' } : { state: 'ok', name: 'x', price: 50, inStock: true, image: '' });
  window.appConfirm = () => Promise.resolve(true);
  window.open = function (u) { _t.opened.push(String(u)); return null; };
  window.rrOpenLater = function () {
    const doc = { _h: '', open() {}, write(h) { this._h += h; }, close() { _t.printed.push(this._h); } };
    return { tab: { document: doc, focus() {}, print() {} }, drop() {} };
  };
  const realToast = window.showToast;
  window.showToast = function (m) { _t.toasts.push(String(m)); };
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { _t.copied.push(String(t)); return Promise.resolve(); } } });
  Object.defineProperty(navigator, 'share', { configurable: true, value: d => { _t.shared.push(d); return Promise.resolve(); } });
})();`;

// the saved rows: Bob's hopper ticked with NO store (before this release), the
// 6464-275 ticked with its own confirmed store, the 2333 ticked with no store anywhere
const ROW = (num, v, url) => [num, v, 'Yes', '50', url ? 'Trainz' : '', url || '', url ? '2026-12-01' : '', '', '', '', '', ''];
const ROWS = [ROW('LINK-EZ1', '', ''), ROW('6464-275', '1', TZ_URL), ROW('2333', '1', '')];

async function scenario(browser, size, plants, opts) {
  opts = opts || {};
  const { ctx, pg, errs } = await world(browser, size, plants);
  const out = { errs };
  await pg.evaluate(STAND_INS(opts.rows || ROWS, opts));
  await show(pg, 'upgrade');
  await pg.evaluate(() => rrGiftOpen()); await pg.waitForTimeout(400);
  out.today = await pg.evaluate(() => rrToday());
  // W — the hopper took its Want link when the list opened, and it was saved
  out.edit = await pg.evaluate(() => {
    const body = document.getElementById('gift-body');
    const card = k => document.querySelector('[data-gift-key="' + k + '"]');
    const ez = card('LINK-EZ1|');
    return {
      ezLink: ez ? [...ez.querySelectorAll('a')].map(a => a.getAttribute('href')) : null,
      ezNeed: !!document.querySelector('[data-gift-needstore="LINK-EZ1|"]'),
      need2333: !!document.querySelector('[data-gift-needstore="2333|1"]'),
      needWords: (document.querySelector('[data-gift-needstore="2333|1"]') || {}).textContent || '',
      tzKept: card('6464-275|1') ? [...card('6464-275|1').querySelectorAll('a')].map(a => a.getAttribute('href')) : null,
      tzNeed: !!document.querySelector('[data-gift-needstore="6464-275|1"]'),
      text: body ? body.textContent : '',
      writes: _t.writes.slice(),
    };
  });
  if (opts.stopAfterOpen) { await ctx.close(); return out; }
  // W — tick an item now: it takes its Want link at once
  await pg.evaluate(() => rrGiftTick('LINK-TICK1|', true)); await pg.waitForTimeout(250);
  out.tick = await pg.evaluate(() => ({
    links: [...(document.querySelector('[data-gift-key="LINK-TICK1|"]') || document.body).querySelectorAll('a')].map(a => a.getAttribute('href')),
    saved: _t.writes.filter(w => w.kind === 'append').map(w => w.values[0]),
  }));
  // N — Preview, email, print, the family copy
  await pg.evaluate(() => rrGiftView('preview')); await pg.waitForTimeout(500);
  out.preview = await pg.evaluate(() => {
    const p = document.querySelector('[data-gift-preview]');
    const need = document.querySelector('[data-gift-needstore-list]');
    return {
      items: p ? [...p.querySelectorAll('[data-gift-item]')].map(el => el.textContent.replace(/\s+/g, ' ').trim()) : [],
      html: p ? p.innerHTML : '',
      need: need ? need.textContent.replace(/\s+/g, ' ').trim() : '',
      needN: need ? need.getAttribute('data-gift-needstore-list') : '',
      bodyText: (document.getElementById('gift-body') || {}).textContent || '',
      buttons: [...document.querySelectorAll('#gift-body button')].map(b => b.textContent.trim()),
    };
  });
  await pg.evaluate(() => rrGiftEmail()); await pg.waitForTimeout(100);
  out.mail = await pg.evaluate(() => decodeURIComponent(_t.opened.filter(u => /mail\.google\.com/.test(u)).pop() || ''));
  await pg.evaluate(() => rrGiftPrint()); await pg.waitForTimeout(700);
  out.print = await pg.evaluate(() => _t.printed.join(''));
  // T — Text (the family link turns on first, after asking)
  await pg.waitForTimeout(1600);   // the quick-second-tap guard
  await pg.evaluate(() => rrGiftText()); await pg.waitForTimeout(900);
  out.text = await pg.evaluate(() => {
    const ov = document.getElementById('gift-text-ov');
    const qr = ov && ov.querySelector('[data-gift-text-qr]');
    return {
      box: !!ov, shared: _t.shared.slice(), copied: _t.copied.slice(),
      qrText: qr ? qr.getAttribute('data-qr-text') : '', qrSvg: !!(qr && qr.querySelector('svg')),
      // the picture itself: drawn again here from the text, written as UTF-8 — the same modules or not
      qrSame: (function () {
        if (!qr || !qr.querySelector('svg')) return false;
        const body = (ov.querySelector('[data-gift-text-body]') || {}).value || '';
        const q = qrcode(0, (typeof RR_SHELVE !== 'undefined' && RR_SHELVE.qrLevel) || 'M');
        const was = qrcode.stringToBytes; qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
        try { q.addData('SMSTO::' + body, 'Byte'); } finally { qrcode.stringToBytes = was; }
        q.make();
        const d = document.createElement('div'); d.innerHTML = q.createSvgTag(4, 4);
        return d.querySelector('svg').innerHTML === qr.querySelector('svg').innerHTML;
      })(),
      nonAscii: /[^\x00-\x7f]/.test((ov && (ov.querySelector('[data-gift-text-body]') || {}).value) || ''),
      copiedSaid: ov ? ((ov.querySelector('[data-gift-text-copied]') || {}).textContent || '') : '',
      bodyText: ov ? ((ov.querySelector('[data-gift-text-body]') || {}).value || '') : '',
      published: _t.published.slice(),
    };
  });
  if (out.text.box) {
    await pg.click('[data-gift-text-close]'); await pg.waitForTimeout(100);
    out.textClosed = await pg.evaluate(() => !document.getElementById('gift-text-ov'));
  }
  // R — a Want link he removes stays removed: reopen, and tick again
  await pg.evaluate(() => { rrGiftClose(); }); await pg.evaluate(() => rrGiftOpen()); await pg.waitForTimeout(400);
  await pg.evaluate(() => { const c = document.querySelector('[data-gift-key="LINK-EZ1|"]'); const b = c && [...c.querySelectorAll('button')].find(x => /Remove/.test(x.textContent)); if (b) b.click(); });
  await pg.waitForTimeout(250);
  out.removed = await pg.evaluate(() => ({ saved: _t.writes.filter(w => w.values && w.values[0][0] === 'LINK-EZ1').pop() }));
  await pg.evaluate(() => { rrGiftClose(); }); await pg.evaluate(() => rrGiftOpen()); await pg.waitForTimeout(400);
  out.removed.reopened = await pg.evaluate(() => [...(document.querySelector('[data-gift-key="LINK-EZ1|"]') || document.body).querySelectorAll('a')].map(a => a.getAttribute('href')));
  await pg.evaluate(() => { rrGiftTick('LINK-EZ1|', false); rrGiftTick('LINK-EZ1|', true); }); await pg.waitForTimeout(250);
  out.removed.retick = await pg.evaluate(() => [...(document.querySelector('[data-gift-key="LINK-EZ1|"]') || document.body).querySelectorAll('a')].map(a => a.getAttribute('href')));
  out.removed.need = await pg.evaluate(() => !!document.querySelector('[data-gift-needstore="LINK-EZ1|"]'));
  // C — Contact
  await pg.evaluate(() => { rrGiftClose(); showContactModal(); }); await pg.waitForTimeout(150);
  const opened0 = await pg.evaluate(() => _t.opened.length);
  out.contact = await pg.evaluate(() => {
    const a = document.querySelector('#contact-modal [data-contact-email]');
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
    const went = a ? a.dispatchEvent(ev) : null;   // false = the mailto: link was held back
    return { address: ADMIN_EMAIL, href: a ? a.getAttribute('href') : '', mailtoFollowed: went,
             shown: ((document.querySelector('#contact-modal [data-contact-address]') || {}).textContent || ''),
             mailApp: ((document.querySelector('#contact-modal [data-contact-mailapp]') || {}).getAttribute || (() => ''))
               .call(document.querySelector('#contact-modal [data-contact-mailapp]'), 'href') || '' };
  });
  out.contact.opened = await pg.evaluate(n => _t.opened.slice(n), opened0);
  await pg.evaluate(() => { const b = document.querySelector('#contact-modal [data-contact-copy]'); if (b) b.click(); }); await pg.waitForTimeout(100);
  out.contact.copied = await pg.evaluate(() => _t.copied.slice());
  out.contact.toasts = await pg.evaluate(() => _t.toasts.slice());
  await ctx.close();
  return out;
}

// N — nothing ticked has a store
async function noneReady(browser, plants, shared) {
  const { ctx, pg } = await world(browser, 'wide', plants);
  await pg.evaluate(STAND_INS([ROW('2333', '1', '')], { shared: !!shared }));
  await show(pg, 'upgrade');
  await pg.evaluate(() => rrGiftOpen()); await pg.waitForTimeout(400);
  await pg.evaluate(() => rrGiftView('preview')); await pg.waitForTimeout(400);
  const r = await pg.evaluate(() => ({
    none: !!document.querySelector('[data-gift-none-ready]'),
    named: ((document.querySelector('[data-gift-needstore-list]') || {}).textContent || ''),
    buttons: [...document.querySelectorAll('#gift-body button')].map(b => b.textContent.trim()),
    published: _t.published.length,
    stale: !!document.querySelector('[data-gift-stale-family]'), stopBtn: !!document.querySelector('[data-gift-none-ready] ~ [data-gift-family-stop], [data-gift-family-stop]'),
  }));
  await ctx.close();
  return r;
}

// F — the family page, with the backend stood in
async function familyPage(browser, html) {
  const CODE = 'a'.repeat(32);
  const LIST = { title: 'Gift ideas — from Bob', who: 'Bob', footer: 'Made with The Rail Roster.', items: [
    { key: 'h|', name: 'Atlas O E-Z Catch hopper', price: '$45', image: '', links: [{ store: 'ezcatch.example', url: EZ_URL }] },
    { key: 'n|', name: 'Lionel 2333 F3', price: '$500', image: '', links: [] },
    { key: 'j|', name: 'Lionel 1317-2 set', price: '', image: '', links: [{ store: 'Evil', url: 'javascript:alert(1)' }] } ] };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route('**', r => {
    const u = r.request().url();
    if (/^https:\/\/script\.google\.com\//.test(u)) {
      let p = {}; try { p = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      const body = p.action === 'gift_get' ? { status: 200, list: LIST } : p.action === 'gift_marks' ? { status: 200, keys: [] } : { status: 400 };
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) });
    }
    if (!/^(file|data|about|blob):/.test(u)) return r.abort();
    return r.continue();
  });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message.slice(0, 160)));
  let url = 'file://' + FAMILY_FILE + '?l=' + CODE;
  if (html) {
    const tmp = path.join(require('os').tmpdir(), 'giftbob_family_' + process.pid + '.html');
    fs.writeFileSync(tmp, html);
    url = 'file://' + tmp + '?l=' + CODE;
  }
  await pg.goto(url); await pg.waitForTimeout(700);
  const r = await pg.evaluate(() => ({
    keys: [...document.querySelectorAll('[data-item]')].map(el => el.getAttribute('data-item')),
    names: [...document.querySelectorAll('[data-item] .name')].map(el => el.textContent),
    visible: document.getElementById('page').innerText,
  }));
  r.errs = errs;
  await ctx.close();
  return r;
}

(async function main() {
  if (!pw) { console.log('  FAIL  playwright is not installed'); console.log('\n0 passed, 1 failed  (giftbob_tests)'); process.exit(1); }
  const exC = '/opt/pw-browsers/chromium';   // the browser path every suite passes (browser_launch_path_tests)
  const browser = await pw.chromium.launch(fs.existsSync(exC) ? { executablePath: exC } : {});
  const ezIn = s => String(s).indexOf(EZ_URL) >= 0;
  try {
    const o = await scenario(browser, 'wide', {});
    const ezSaved = o.edit.writes.find(w => w.kind === 'rowupdate' && w.values[0][0] === 'LINK-EZ1');
    section('W — the Want item\'s store link reaches the gift list');
    ok('W1 Bob\'s hopper (ticked before, no store) shows its E-Z Catch link when the list opens', (o.edit.ezLink || []).indexOf(EZ_URL) >= 0 && !o.edit.ezNeed, o.edit);
    ok('W2 …and it is saved on his gift tab: store, link, checked today', !!ezSaved && ezSaved.values[0][5] === EZ_URL && ezSaved.values[0][4] === 'ezcatch.example' && ezSaved.values[0][6] === o.today, ezSaved);
    ok('W3 an item with its own store keeps its own (nothing added)', JSON.stringify((o.edit.tzKept || []).filter(h => /^https/.test(h))) === JSON.stringify([TZ_URL]) && !o.edit.writes.some(w => w.values && w.values[0][0] === '6464-275'), o.edit.tzKept);
    ok('W4 an item ticked now takes its Want link at once, and it is saved', o.tick.links.indexOf(TICK_URL) >= 0 && o.tick.saved.some(v => v[0] === 'LINK-TICK1' && v[2] === 'Yes' && v[5] === TICK_URL), o.tick);

    section('N — no store, not on the list');
    ok('N1 his screen: the 2333 (no store) says "Needs a store before it goes on the list."', o.edit.need2333 && /^Needs a store before it goes on the list\.$/.test(o.edit.needWords.trim()), o.edit.needWords);
    const prevHas = re => o.preview.items.some(t => re.test(t));
    ok('N2 Preview: the hopper, the 6464-275 and the boxcar go out; the 2333 does not', prevHas(/E-Z Catch hopper/) && prevHas(/6464-275/) && prevHas(/Atlas boxcar 77/) && !prevHas(/2333/) && o.preview.items.length === 3, o.preview.items);
    ok('N3 Preview: the hopper shows WHERE (its E-Z Catch link)', ezIn(o.preview.html), o.preview.html.slice(0, 300));
    ok('N4 Preview names what was left off, for him: the 2333', o.preview.needN === '1' && /need a store/.test(o.preview.need) && /2333/.test(o.preview.need), o.preview.need);
    ok('N5 "Ask me where" appears nowhere', !/Ask me where|where to find this one/i.test(o.preview.bodyText + o.mail + o.print), '');
    ok('N6 the email: the hopper with its link; no 2333', ezIn(o.mail) && !/2333/.test(o.mail), o.mail.slice(0, 400));
    ok('N7 the printout: the hopper\'s link; no 2333', ezIn(o.print) && !/2333/.test(o.print), '');
    const pub = (o.text.published || []).slice(-1)[0] || { items: [] };
    ok('N8 the family copy: no 2333, the hopper with its link', !pub.items.some(i => /2333/.test(i.key)) && pub.items.some(i => i.links.some(L => L.url === EZ_URL)), pub.items.map(i => i.key));
    const nr = await noneReady(browser, {});
    ok('N9 nothing ready: says so, names the 2333, no Email / Text / Print, nothing sent', nr.none && /2333/.test(nr.named) && !nr.buttons.some(b => /^(Email|Text|Print)$/.test(b)) && nr.published === 0 && !nr.stale, nr);
    const nrs = await noneReady(browser, {}, true);
    ok('N10 nothing ready while the family link is on: he is told the page still shows the last list, with Stop sharing', nrs.none && nrs.stale && nrs.stopBtn && nrs.published === 0, nrs);

    section('R — a Want link he removes stays removed');
    ok('R1 Remove notes it on his gift tab (plain words, his sheet only)', !!o.removed.saved && o.removed.saved.values[0][5] === '' && /Store link from the Want list removed/.test(o.removed.saved.values[0][10]), o.removed.saved);
    ok('R2 the list opened again: the link is not put back', o.removed.reopened.indexOf(EZ_URL) < 0, o.removed.reopened);
    ok('R3 ticked again: still not put back — and it says it needs a store', o.removed.retick.indexOf(EZ_URL) < 0 && o.removed.need, o.removed);

    section('T — Text');
    ok('T1 a computer: the copy-and-scan box opens; the share box is never used', o.text.box && o.text.shared.length === 0, o.text);
    const fam = 'https://therailroster.com/gift/?l=' + 'a'.repeat(32);
    ok('T2 …the text (with the family link) is copied and shown, and it says so', o.text.copied.some(t => t.indexOf(fam) >= 0) && o.text.bodyText.indexOf(fam) >= 0 && /copied/i.test(o.text.copiedSaid), o.text);
    ok('T3 …the code holds a text message with that text (SMSTO::)', o.text.qrSvg && o.text.qrText === 'SMSTO::' + o.text.bodyText, o.text.qrText);
    ok('T3b …and the code\'s picture IS that text message, written as UTF-8 (the dash and curly quote kept)', o.text.qrSame && o.text.nonAscii, o.text);
    ok('T4 …Done closes it', o.textClosed === true);
    const nw = await scenario(browser, 'phone', {});
    ok('T6 a NARROW computer window (390 px, touch screen, a computer underneath): still the box — never the share box', nw.text.box && nw.text.shared.length === 0, nw.text);
    ok('T7 …and Contact there still opens the web email page', nw.contact.opened.length === 1 && nw.contact.mailtoFollowed === false, nw.contact);
    const ph = await scenario(browser, 'phone', {}, { phoneUA: true });
    ok('T5 a phone: the share sheet, as before — no box', !ph.text.box && ph.text.shared.length === 1 && String(ph.text.shared[0].text || '').indexOf(fam) >= 0, ph.text);

    section('C — Contact');
    ok('C1 a computer: "Send an Email" opens the web email page addressed to us', o.contact.opened.length === 1 && /^https:\/\/mail\.google\.com\/mail\/\?/.test(o.contact.opened[0]) && o.contact.opened[0].indexOf('to=' + encodeURIComponent(o.contact.address)) >= 0, o.contact.opened);
    ok('C2 …and the mail link is held back (nothing else opens)', o.contact.mailtoFollowed === false, o.contact.mailtoFollowed);
    ok('C3 the address shows in the box, and Copy copies it', o.contact.shown === o.contact.address && o.contact.copied.indexOf(o.contact.address) >= 0 && o.contact.toasts.some(t => /copied/i.test(t)), o.contact);
    ok('C4 a phone: no web page — the mail link does its job', ph.contact.opened.length === 0 && ph.contact.mailtoFollowed === true && /^mailto:/.test(ph.contact.href), ph.contact);
    ok('C5 a computer with a mail program keeps that door: "Or use the mail program on this computer"', /^mailto:/.test(o.contact.mailApp), o.contact.mailApp);

    section('F — the family page');
    const f = await familyPage(browser);
    ok('F1 an item with no link, and one whose only link is not a web link, are left off', JSON.stringify(f.keys) === JSON.stringify(['h|']), f.keys);
    ok('F2 the hopper is item 1; no "Ask … where" line anywhere', /^1\. /.test(f.names[0] || '') && !/where to find/i.test(f.visible), f);

    section('Z — the page');
    ok('Z1 no page errors (computer, narrow window, phone)', o.errs.length === 0 && nw.errs.length === 0 && ph.errs.length === 0 && f.errs.length === 0, o.errs.concat(nw.errs, ph.errs, f.errs));

    section('P — planted offenders');
    if (plantsOn()) {
      const GIFT = read('gift-list.js'), PAGES = read('app-pages.js'), FAM = fs.readFileSync(FAMILY_FILE, 'utf8');
      const p1 = GIFT.replace('if (!links.length) { needStore.push(_name(e, true)); return; }', '');
      const p2 = GIFT.replace('    await _load();\n    _takeWantLinks();\n', '    await _load();\n');
      const p3 = GIFT.replace('if (!_handheld()) { _textBox(text); return; }', '');
      const p4 = PAGES.replace(' onclick="return rrContactEmail()"', '');
      const p5 = FAM.replace('return (it.links || []).some(function (L) { return !!safeLink(L.url); });', 'return true;');
      const p6 = GIFT.replace('    if (on) _takeWantLink(e);', '');
      const p7 = GIFT.replace("try { if (lib.stringToBytesFuncs && lib.stringToBytesFuncs['UTF-8']) lib.stringToBytes = lib.stringToBytesFuncs['UTF-8']; q.addData('SMSTO::' + text, 'Byte'); }", "try { q.addData('SMSTO::' + text, 'Byte'); }");
      const p8 = GIFT.replace("if (String(g.notes || '').indexOf(WANT_LINK_OFF) >= 0) return false;", '');
      const CFGF = read('con' + 'fig.js');
      const p9 = CFGF.replace("if (/iPhone|iPad|iPod|Android/i.test(ua)) return true;", "if (/iPhone|iPad|iPod|Android/i.test(ua)) return true;\n    if (window.innerWidth <= 640) return true;");
      ok('P0 the nine plants each change their file', p1 !== GIFT && p2 !== GIFT && p3 !== GIFT && p4 !== PAGES && p5 !== FAM && p6 !== GIFT && p7 !== GIFT && p8 !== GIFT && p9 !== CFGF);
      const r1 = await scenario(browser, 'wide', { files: { 'gift-list.js': p1 } });
      ok('P1 an item with no store sent anyway → N2 goes red', r1.preview.items.some(t => /2333/.test(t)), r1.preview.items);
      const r2 = await scenario(browser, 'wide', { files: { 'gift-list.js': p2 } }, { stopAfterOpen: true });
      ok('P2 the Want link not taken when the list opens → W1 goes red', !((r2.edit.ezLink || []).indexOf(EZ_URL) >= 0) && r2.edit.ezNeed, r2.edit);
      const r3 = await scenario(browser, 'wide', { files: { 'gift-list.js': p3 } });
      ok('P3 Text on a computer through the share box (Bob\'s dead end) → T1 goes red', !r3.text.box && r3.text.shared.length === 1, r3.text);
      const r4 = await scenario(browser, 'wide', { files: { 'app-pages.js': p4 } });
      ok('P4 Contact back to the bare mail link → C1 goes red', r4.contact.opened.length === 0 && r4.contact.mailtoFollowed === true, r4.contact);
      const r5 = await familyPage(browser, p5);
      ok('P5 the family page showing an item with no link → F1 goes red', r5.keys.length === 3, r5.keys);
      const r6 = await scenario(browser, 'wide', { files: { 'gift-list.js': p6 } });
      ok('P6 a tick that does not take the Want link → W4 goes red', r6.tick.links.indexOf(TICK_URL) < 0, r6.tick);
      const r7 = await scenario(browser, 'wide', { files: { 'gift-list.js': p7 } });
      ok('P7 the code written without UTF-8 → T3b goes red', !r7.text.qrSame, r7.text.qrSame);
      const r8 = await scenario(browser, 'wide', { files: { 'gift-list.js': p8 } });
      ok('P8 a removed Want link put back on reopening → R2 goes red', r8.removed.reopened.indexOf(EZ_URL) >= 0, r8.removed);
      const r9 = await scenario(browser, 'phone', { files: { ['con' + 'fig.js']: p9 } });
      ok('P9 "phone" judged by the window width → T6 goes red', !r9.text.box && r9.text.shared.length === 1, r9.text);
    } else plantsSkipped(10);
  } catch (e) {
    fail++; console.log('  FAIL  crashed: ' + (e && e.stack || e));
  } finally {
    await browser.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed  (giftbob_tests)');
  process.exit(fail ? 1 : 0);
})();
