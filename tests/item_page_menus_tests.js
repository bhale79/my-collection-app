#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// THE ITEM PAGE'S BUTTONS, TIDIED — 2026-12-08 itempagetidy  (real Chromium,
// the REAL showItemDetailPage / showNonItemDetailPage, phone 390 and computer 1400)
//
// [stated] Brad 15:39 CT (No. 53 on his phone): "too many buttons and it has become
// a cluster" → 15:43 CT "update should stay the same, maintenance and share buttons
// should be underneath and side by side, then ... two drop downs, 1 for record sale,
// list for sale, and add to upgrade list, the other is modify entry ... duplicate,
// move to another, remove collection" → the names "Sell or Upgrade ▾" and
// "Manage Item ▾" → 15:55 CT "yes". PLAN_2026-12-08_ITEM_PAGE_TIDY.md.
//
//   M1  the page shows five buttons, in three rows: Update Info/Pictures alone on
//       top; Maintenance and Share side by side; Sell or Upgrade ▾ and Manage Item ▾
//       side by side. Nothing else shows.
//   M2  phone: every one at least 44 px tall, the two in a row share it evenly,
//       no sideways scroll
//   M3  Sell or Upgrade ▾: Record Sale · List for Sale · Add to Upgrade List (a copy
//       on the For Sale list: Remove from For Sale in List for Sale's place)
//   M4  Manage Item ▾: Duplicate … Break Up Group (a group) … Remove from Collection
//       LAST, in the danger colour, under a line
//   M5  every button the page had is there exactly once (same id) — none lost, none twice
//   M6  a tap outside the menu does NOT close it; ✕ Close does; Escape does; the
//       device Back button does (and the page stays); the menu fits on the screen
//   M7  picking a line runs that button's own click for THIS copy, closes the menu
//       and puts the button back (hidden) — Record Sale, then Remove from Collection
//   M8  the page for a set (showNonItemDetailPage) has the same two drop-downs:
//       Record Sale / List for Sale / Add to Upgrade List and Remove from Collection
//   M9  no page errors
//   M10 the page is redrawn (a sync) while a menu is open: picking a line acts on
//       nothing old, says "The page just updated", closes; every button once again
//   X1  PLANTED: the old row of buttons (pools shown, no drop-downs) → M1 fails
//   X2  PLANTED: a menu that closes on an outside tap → M6 fails
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  item_page_menus_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
const COLL = fs.readFileSync(path.join(APP, 'app-collection.js'), 'utf8');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + String(JSON.stringify(detail)).slice(0, 900))); cond ? pass++ : fail++; }

const MASTER = [
  { itemNum: '53', variation: '', itemType: 'Diesel Locomotive', description: 'Rio Grande Snow Plow', roadName: 'Rio Grande', yearProd: '1957', _era: 'pw', _tab: 'Lionel PW - Items' },
  { itemNum: '2343', variation: '', itemType: 'Diesel Locomotive', description: 'F-3 A unit', roadName: 'Santa Fe', yearProd: '1950', _era: 'pw', _tab: 'Lionel PW - Items' },
];
const P = (n, inv, row, x) => Object.assign({ itemNum: n, variation: '', owned: true, inventoryId: inv, row: row, manufacturer: 'Lionel', condition: '7', era: 'pw' }, x || {});
const PD = { '201': P('53', '201', 3), '202': P('2343', '202', 4, { groupId: 'GRP-1' }), '203': P('2343', '203', 5, { groupId: 'GRP-1' }) };

async function open(browser, phone, swap) {
  const ctx = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' }
    : { viewport: { width: 1400, height: 900 } });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url(), base = u.split('?')[0];
    if (!u.startsWith('file://')) return r.abort();
    if (swap && base.endsWith('/app/app-collection.js')) return r.fulfill({ body: swap, contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(700);
  await pg.evaluate(({ master, pd }) => {
    try { localStorage.clear(); } catch (e) {}
    state.masterData = master.slice(); try { _rebuildMasterIndex(); } catch (e) {}
    state.masterAllRows = master.slice();
    state.personalData = JSON.parse(JSON.stringify(pd));
    state.personalSheetId = 'SHEET';
    state.forSaleData = state.forSaleData || {};
    state.mySetsData = { M1: { row: 40, setNum: '2124W', setName: 'Passenger Set', year: '1947', groupId: '', setId: 'SET-2124W', inventoryId: 'M1' } };
    window._maintIsOwner = function () { return true; };
    window.__toasts = []; window.showToast = function (m) { window.__toasts.push(String(m)); };
    window.__calls = [];
    window.collectionActionSold = function (idx, num, v, row, inv) { window.__calls.push(['sold', num, inv]); };
    window._removeFromCollectionDetail = function (idx, num) { window.__calls.push(['remove', num, (window._lastDetailPdKey || '')]); };
    window._collectionSold = function (t, k) { window.__calls.push(['setSold', t, k]); };
    window._collectionRemove = function (t, k) { window.__calls.push(['setRemove', t, k]); };
    document.getElementById('auth-screen').style.display = 'none'; document.getElementById('app').classList.add('active');
  }, { master: MASTER, pd: PD });
  return { pg, ctx, errs };
}

// what a person can see in the actions block
const LOOK = () => {
  const w = document.querySelector('#page-itemdetail.active .rr-detail-actions') || document.querySelector('.page.active .rr-detail-actions');
  if (!w) return { none: true };
  const vis = el => el.offsetParent !== null && el.getBoundingClientRect().height > 0;
  const btns = Array.from(w.querySelectorAll('button')).filter(vis).map(b => {
    const r = b.getBoundingClientRect();
    return { text: b.textContent.replace(/\s+/g, ' ').trim(), top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) };
  });
  const ids = ['detail-record-sale', 'detail-list-sale', 'detail-remove-forsale', 'detail-upgrade', 'detail-duplicate', 'detail-add-piece', 'detail-breakup', 'detail-move-item', 'detail-remove-item', 'detail-maintenance', 'detail-share-item'];
  const counts = {}; ids.forEach(id => { counts[id] = document.querySelectorAll('#' + id).length; });
  return { btns, counts, vw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth };
};
const MENU = () => {
  const m = document.querySelector('#rr-act-menu .rr-act-menu');
  if (!m) return null;
  const r = m.getBoundingClientRect();
  const kids = Array.from(m.children).filter(k => !k.classList.contains('rr-act-head'));
  return {
    lines: Array.from(m.querySelectorAll('.rr-act-line')).map(l => ({ id: l.id, text: l.textContent.replace(/\s+/g, ' ').trim(), danger: l.classList.contains('rr-act-danger'), color: getComputedStyle(l).color, h: l.getBoundingClientRect().height })),
    sepBeforeLast: kids.length > 1 && kids[kids.length - 2].classList.contains('rr-act-sep'),
    close: (() => { const c = m.querySelector('.rr-act-close'); return !!c && c.offsetParent !== null && /Close/.test(c.textContent); })(),
    fits: r.left >= 0 && r.top >= 0 && r.right <= window.innerWidth + 0.5 && r.bottom <= window.innerHeight + 0.5,
    danger: getComputedStyle(document.documentElement).getPropertyValue('--t-danger').trim(),
  };
};

async function scenario(browser, phone, swap, quick) {
  const { pg, ctx, errs } = await open(browser, phone, swap);
  const R = {};
  await pg.evaluate(async () => { showItemDetailPage(0, '201'); await new Promise(r => setTimeout(r, 250)); });
  R.look = await pg.evaluate(LOOK);
  const tap = async sel => { const el = await pg.$(sel); if (el && await el.isVisible()) { await el.click(); await pg.waitForTimeout(120); return true; } return false; };
  R.openSell = await tap('.rr-act-toggle[data-rr-menu="sell"]');
  R.sell = await pg.evaluate(MENU);
  // M6: outside tap (the page corner), then Close
  await pg.mouse.click(5, phone ? 830 : 890); await pg.waitForTimeout(120);
  R.afterOutside = !!(await pg.evaluate(MENU));
  if (quick) { R.errs = errs.slice(); await ctx.close(); return R; }
  await tap('#rr-act-menu .rr-act-close');
  R.afterClose = await pg.evaluate(() => ({ gone: !document.getElementById('rr-act-menu'), pooled: !!document.querySelector('.rr-act-pool[hidden] #detail-record-sale') }));
  await tap('.rr-act-toggle[data-rr-menu="manage"]');
  R.manage = await pg.evaluate(MENU);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(120);
  R.afterEsc = !(await pg.evaluate(MENU));
  await tap('.rr-act-toggle[data-rr-menu="manage"]');
  await pg.evaluate(() => history.back()); await pg.waitForTimeout(500);
  R.afterBack = await pg.evaluate(() => ({ gone: !document.getElementById('rr-act-menu'), page: (document.querySelector('.page.active') || {}).id || '' }));
  // M7: pick Record Sale, then Remove from Collection
  await tap('.rr-act-toggle[data-rr-menu="sell"]');
  R.pickSale = await tap('#rr-act-menu #detail-record-sale');
  R.afterSale = await pg.evaluate(() => ({ gone: !document.getElementById('rr-act-menu'), pooled: !!document.querySelector('.rr-act-pool[hidden] #detail-record-sale'), styled: !!(document.getElementById('detail-record-sale') || {}).getAttribute && /padding/.test(document.getElementById('detail-record-sale').getAttribute('style') || '') }));
  await tap('.rr-act-toggle[data-rr-menu="manage"]');
  R.pickRemove = await tap('#rr-act-menu #detail-remove-item');
  R.calls = await pg.evaluate(() => window.__calls.slice());
  // M10: redrawn under an open menu
  await tap('.rr-act-toggle[data-rr-menu="sell"]');
  await pg.evaluate(async () => { window.__calls.length = 0; window.__toasts.length = 0; showItemDetailPage(0, '201'); await new Promise(r => setTimeout(r, 200)); });
  await tap('#rr-act-menu #detail-record-sale');
  R.redrawn = await pg.evaluate(() => ({ calls: window.__calls.length, toast: window.__toasts.slice(-1)[0] || '', gone: !document.getElementById('rr-act-menu'), ids: document.querySelectorAll('#detail-record-sale').length }));
  // M3/M4 variants: a copy on the For Sale list, a copy in a group
  await pg.evaluate(async () => { state.forSaleData = { '201': { itemNum: '53', inventoryId: '201', row: 2 } }; showItemDetailPage(0, '201'); await new Promise(r => setTimeout(r, 200)); });
  await tap('.rr-act-toggle[data-rr-menu="sell"]');
  R.sellListed = await pg.evaluate(MENU);
  await tap('#rr-act-menu .rr-act-close');
  await pg.evaluate(async () => { state.forSaleData = {}; showItemDetailPage(1, '202'); await new Promise(r => setTimeout(r, 200)); });
  R.lookGroup = await pg.evaluate(LOOK);
  await tap('.rr-act-toggle[data-rr-menu="manage"]');
  R.manageGroup = await pg.evaluate(MENU);
  await tap('#rr-act-menu .rr-act-close');
  // M8: a set's page
  await pg.evaluate(async () => { showNonItemDetailPage('sets', 'M1'); await new Promise(r => setTimeout(r, 250)); });
  R.lookSet = await pg.evaluate(LOOK);
  await tap('.page.active .rr-act-toggle[data-rr-menu="sell"]');
  R.sellSet = await pg.evaluate(MENU);
  await tap('#rr-act-menu .rr-act-close');
  await tap('.page.active .rr-act-toggle[data-rr-menu="manage"]');
  R.manageSet = await pg.evaluate(MENU);
  R.pickSetRemove = await tap('#rr-act-menu #detail-remove-item');
  R.callsSet = await pg.evaluate(() => window.__calls.slice());
  R.errs = errs.slice();
  await ctx.close();
  return R;
}

const shapeOk = L => {
  if (!L || L.none || !L.btns) return false;
  const b = L.btns, t = s => b.findIndex(x => x.text.indexOf(s) >= 0);
  if (b.length !== 5) return false;
  const up = b[t('Update Info')], mt = b[t('Maintenance')], sh = b[t('Share')], se = b[t('Sell or Upgrade')], mg = b[t('Manage Item')];
  if (!up || !mt || !sh || !se || !mg) return false;
  const same = (a, c) => Math.abs(a.top - c.top) <= 2;
  return up.top < mt.top && same(mt, sh) && mt.left < sh.left && mt.top < se.top && same(se, mg) && se.left < mg.left
    && !same(up, mt) && up.w >= sh.w;
};

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  for (const phone of [true, false]) {
    const N = phone ? 'phone' : 'computer';
    const R = await scenario(browser, phone, null);
    T(N + ' M1 five buttons in three rows: Update · Maintenance+Share · Sell or Upgrade ▾ + Manage Item ▾', shapeOk(R.look), R.look.btns);
    if (phone) {
      const b = R.look.btns || [];
      const sh = b.find(x => /Share/.test(x.text)), mt = b.find(x => /Maintenance/.test(x.text));
      T(N + ' M2 every button ≥ 44 px tall, the pairs share the row evenly, no sideways scroll',
        b.length === 5 && b.every(x => x.h >= 44) && sh && mt && Math.abs(sh.w - mt.w) <= 2 && R.look.sw <= R.look.vw + 1, R.look);
    }
    const S = R.sell || { lines: [] }, sl = S.lines.map(l => l.text);
    T(N + ' M3 Sell or Upgrade ▾: Record Sale · List for Sale · Add to Upgrade List, ✕ Close shown, on screen',
      R.openSell && sl.length === 3 && /Record Sale/.test(sl[0]) && /List for Sale/.test(sl[1]) && /Add to Upgrade List/.test(sl[2]) && S.close && S.fits && S.lines.every(l => !l.danger), S);
    const LS = (R.sellListed || { lines: [] }).lines.map(l => l.text);
    T(N + ' M3 …a copy on the For Sale list: Remove from For Sale in its place', LS.length === 3 && /Remove from For Sale/.test(LS[1]), LS);
    const M = R.manage || { lines: [] }, ml = M.lines;
    T(N + ' M4 Manage Item ▾: Duplicate first … Remove from Collection last, danger, under a line',
      ml.length >= 2 && /Duplicate/.test(ml[0].text) && /Remove from Collection/.test(ml[ml.length - 1].text) && ml[ml.length - 1].danger
      && ml.slice(0, -1).every(l => !l.danger) && M.sepBeforeLast && ml[ml.length - 1].color !== ml[0].color && M.fits, M);
    const MG = (R.manageGroup || { lines: [] }).lines.map(l => l.text);
    T(N + ' M4 …a copy in a group: Break Up Group is in it, before Remove', MG.some(x => /Break Up Group/.test(x)) && /Remove from Collection/.test(MG[MG.length - 1]), MG);
    const C = R.look.counts || {};
    T(N + ' M5 every button the page had is there exactly once',
      C['detail-record-sale'] === 1 && C['detail-list-sale'] === 1 && C['detail-upgrade'] === 1 && C['detail-duplicate'] === 1 && C['detail-remove-item'] === 1
      && C['detail-maintenance'] === 1 && C['detail-share-item'] === 1 && (R.lookGroup.counts || {})['detail-breakup'] === 1, { C, g: R.lookGroup.counts });
    T(N + ' M6 an outside tap keeps it open; ✕ Close, Escape and Back close it (the page stays)',
      R.afterOutside && R.afterClose.gone && R.afterClose.pooled && R.afterEsc && R.afterBack.gone && R.afterBack.page === 'page-itemdetail', { o: R.afterOutside, c: R.afterClose, e: R.afterEsc, b: R.afterBack });
    T(N + ' M7 picking a line runs its own click for this copy, closes, and the button goes back as it was',
      R.pickSale && R.pickRemove && R.afterSale.gone && R.afterSale.pooled && R.afterSale.styled
      && JSON.stringify(R.calls.slice(0, 2)) === JSON.stringify([['sold', '53', '201'], ['remove', '53', '201']]), { calls: R.calls, a: R.afterSale });
    const SS = (R.sellSet || { lines: [] }).lines.map(l => l.text), MS = (R.manageSet || { lines: [] }).lines.map(l => l.text);
    T(N + ' M8 a set\'s page: Update + the two drop-downs; Record Sale · List for Sale · Add to Upgrade List; Remove last; it acts',
      R.lookSet.btns && R.lookSet.btns.length === 3 && /Update Info/.test(R.lookSet.btns[0].text)
      && /Record Sale/.test(SS[0]) && /List for Sale/.test(SS[1]) && /Add to Upgrade List/.test(SS[2])
      && /Remove from Collection/.test(MS[MS.length - 1]) && R.pickSetRemove && R.callsSet.some(c => c[0] === 'setRemove' && c[2] === 'M1'), { look: R.lookSet, SS, MS, calls: R.callsSet });
    T(N + ' M9 no page errors', R.errs.length === 0, R.errs);
    T(N + ' M10 redrawn under an open menu: nothing old runs, it says so, closes, one of each button',
      R.redrawn.calls === 0 && /page just updated/.test(R.redrawn.toast) && R.redrawn.gone && R.redrawn.ids === 1, R.redrawn);
  }

  if (plantsOn()) {
    // X1: the old row — pools shown, no drop-downs
    let old = COLL.split('<div class="rr-act-pool" data-rr-pool="sell" hidden>').join('<div class="rr-act-pool" data-rr-pool="sell">')
      .split('<div class="rr-act-pool" data-rr-pool="manage" hidden>').join('<div class="rr-act-pool" data-rr-pool="manage">')
      .split('${rrItemMenuTogglesHtml()}').join('');
    if (old === COLL) throw new Error('planted X1: nothing changed; update this test');
    const X1 = await scenario(browser, true, old);
    T('X1 PLANTED the old row of buttons: M1 fails', !shapeOk(X1.look), X1.look.btns);
    // X2: closes on an outside tap
    const a = '  rrDismissGuard(ov, function () { close(true); });';
    if (COLL.indexOf(a) < 0) throw new Error('planted X2: the guard line moved; update this test');
    const X2 = await scenario(browser, false, COLL.replace(a, '  ov.addEventListener("click", function (e) { if (e.target === ov) close(true); });'), true);
    T('X2 PLANTED a menu that closes on an outside tap: M6 fails', X2.afterOutside === false, X2.afterOutside);
  } else plantsSkipped(2);

  await browser.close();
  console.log('\nitem_page_menus_tests: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL  crashed: ' + (e && e.stack || e)); process.exit(1); });
