#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// MY COLLECTION — THE TOP STAYS IN REACH — 2026-11-29 (listtop)
// (real Chromium, the REAL app)   PLAN_2026-11-29_LIST_TOP_BAR.md
//
// Customer Tony (Cyg Van): a heading that stays put, the buttons in reach,
// page numbers at the top. Measured before the change: scrolled 1,500 px down,
// the column titles sat 1,178 px above the screen and Add / Share were gone.
//   T1  scrolled far down: the title row with Share is at the top (computer, phone)
//   T2  the top page numbers = the bottom ones; "2" at the top goes to page 2,
//       and both pagers then mark page 2
//   T3  one page only: no pager at the top
//   T4  computer, scrolled down: the copy of the column titles shows, each column
//       lined up with the table's (≤ 2 px), and a click on a title in it sorts
//       exactly as the real title does
//   T5  a wide table scrolled sideways: the titles copy follows it
//   T6  back at the top: the copy is gone
//   T7  phone: no titles copy (cards); the short pager "Page 1 of 3"
//   T8  keep-my-place: back from an item, the glowing row is fully visible BELOW
//       the pinned area
//   T9  the Master Catalog list: nothing pinned
//   T10 the header writer still writes into the REAL table (never the copy)
//   T8b a row brought into view at its start lands below the pinned area
//   T11 no scroll anchoring (Safari): the copy switches on once, the list never jumps
//   T12 My Sets unpins · T13 leaving the page clears the scroll padding
//   T14 the copy has no buttons and nothing focusable (aria-hidden)
//   PLANTED  P1 the title row not pinned → T1 · P2 a top pager that does not
//            follow the page (a frozen copy) → T2 · P3 the copy not following
//            sideways scrolling → T5 · P4–P11 one for each later claim (named below)
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  list_top_bar_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail))); cond ? pass++ : fail++; }
const rd = f => fs.readFileSync(path.join(APP, f), 'utf8');
function plant(file, from, to, what) {
  const s = rd(file), out = s.replace(from, to);
  if (out === s) throw new Error('planted ' + what + ': the line moved; update this test');
  return { [file]: out };
}
const P1 = () => plant('app.css', 'position: sticky; top: calc(-1 * var(--rr-main-pt)); z-index: 30;', '', 'P1');
const P2 = () => plant('browse.js', "var ph = on ? rrPagerHtml(pages, phone) : '';", "var ph = on ? (window.__frozen = window.__frozen || rrPagerHtml(pages, phone)) : '';", 'P2');
const P3 = () => {   // both places the copy follows the table sideways
  const once = plant('browse.js', '  pin.scrollLeft = wrap.scrollLeft;\n', '', 'P3a')['browse.js'];
  const out = once.replace("if (p) p.scrollLeft = wrap.scrollLeft;", '');
  if (out === once) throw new Error('planted P3b: the line moved; update this test');
  return { 'browse.js': out };
};
const P4 = () => plant('browse.js', "    mc.style.scrollPaddingTop = on ? Math.ceil(title.getBoundingClientRect().height + _pinH) + 'px' : '';", '', 'P4');
const P5 = () => plant('browse.js', "    try { window._rrListPages = 0; rrListTop(); } catch (eLt) {}   // listtop: the catalog gate unpins (review 2026-11-29, M1)\n", '', 'P5');
const P6 = () => plant('browse.js', "  try { if (typeof rrListTop === 'function') rrListTop(); } catch (eLt) {}\n}", '}', 'P6');
const P7 = () => plant('config.js', "  try { if (typeof rrListTop === 'function') rrListTop(); } catch (eLt) {}\n  var todo = [];", '  var todo = [];', 'P7');
const P8 = () => plant('app.css', '#rr-pin-titles { display: none; position: absolute; top: 100%; left: 0;', '#rr-pin-titles { display: none;', 'P8');
const P9 = () => plant('browse.js', "  if (!ok) { if (shown) pin.style.display = 'none'; return; }", '  if (!ok) { return; }', 'P9');
const P10 = () => plant('browse.js', 'pin.innerHTML = \'<table class="rr-pin-table"><thead></thead></table>\';', 'pin.innerHTML = \'<table class="item-table rr-pin-table"><thead></thead></table>\';', 'P10');
const P11 = () => plant('browse.js', "    cs[i].style.width = w; cs[i].style.minWidth = w; cs[i].style.maxWidth = w; cs[i].style.boxSizing = 'border-box';", '', 'P11');
const TYPES = { js: 'application/javascript', css: 'text/css' };

async function boot(browser, planted, phone, items) {
  const pg = await browser.newPage({ viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 } });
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
  await pg.evaluate((n) => {
    try { localStorage.clear(); } catch (e) {}
    const num = i => 'N' + String(i).padStart(3, '0');
    state.masterData = [];
    for (let i = 1; i <= n; i++) state.masterData.push({ itemNum: num(i), variation: '', itemType: 'Boxcar', _era: 'atlas', _tab: 'Atlas HO', description: 'Boxcar ' + i, roadName: 'Road ' + i });
    _rebuildMasterIndex();
    state.personalData = {};
    for (let i = 1; i <= n; i++) {
      const inv = 'INV-' + String(i).padStart(3, '0');
      state.personalData[inv] = { owned: true, itemNum: num(i), variation: '', era: 'atlas', manufacturer: 'Atlas', inventoryId: inv, row: i + 2 };
    }
    state.wantData = {}; state.upgradeData = {}; state.forSaleData = {}; state.soldData = {}; state.isData = {};
    state.personalSheetId = 'SHEET'; state.pageSize = 50; _currentEra = 'all';
    window.buildDashboard = () => {}; window.showToast = function () {};
    if (typeof _initBackButton === 'function') _initBackButton();
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    showPage('browse'); filterOwned();
    window.__mc = () => document.getElementById('main-content');
    window.__wait = ms => new Promise(r => setTimeout(r, ms));
    window.__scroll = async y => { window.__mc().scrollTop = y; window.__mc().dispatchEvent(new Event('scroll')); await window.__wait(120); };
    window.__top = el => el ? Math.round(el.getBoundingClientRect().top) : null;
  }, items || 120);
  return { pg, errs };
}

async function desktopRun(browser, planted) {
  const { pg, errs } = await boot(browser, planted, false);
  const o = await pg.evaluate(async () => {
    const r = {};
    const mcTop = window.__top(window.__mc());
    // T2 the top pager and the bottom pager, page 1
    r.top1 = document.getElementById('rr-top-pager').innerHTML;
    r.bot1 = document.getElementById('pagination-btns').innerHTML;
    // T1 / T4 scrolled far down
    await window.__scroll(1500);
    const share = document.getElementById('share-btn-collection');
    r.t1 = { mcTop, shareTop: window.__top(share), scrolled: window.__mc().scrollTop };
    const pin = document.getElementById('rr-pin-titles');
    const real = Array.from(document.querySelectorAll('#page-browse .browse-table-wrap thead th'));
    const copy = Array.from(pin.querySelectorAll('th'));
    r.t4 = { shown: pin.style.display === 'block', pinTop: window.__top(pin), count: [real.length, copy.length],
      leftOff: Math.max.apply(null, real.map((th, i) => copy[i] ? Math.abs(th.getBoundingClientRect().left - copy[i].getBoundingClientRect().left) : 99)),
      widthOff: Math.max.apply(null, real.map((th, i) => copy[i] ? Math.abs(th.getBoundingClientRect().width - copy[i].getBoundingClientRect().width) : 99)) };
    r.t14 = { buttons: pin.querySelectorAll('button').length, focusable: pin.querySelectorAll('a,input,select,button,[tabindex]:not([tabindex="-1"])').length };
    // the copy's sort = the real one's
    const sortable = copy.find(th => /sort/i.test(th.getAttribute('onclick') || '') || (th.getAttribute('onclick') || '').length);
    r.sortCol = sortable ? sortable.getAttribute('data-col') : null;
    if (sortable) { sortable.click(); await window.__wait(150); }
    r.sortAfterCopy = JSON.stringify(state._collSort || null);
    // T10 the header writer still writes into the REAL table
    const realTh = document.querySelector('#page-browse .browse-table-wrap thead th[data-col="' + r.sortCol + '"]');
    r.t10 = { realArrow: realTh ? /[▲▼]/.test(realTh.textContent) : null, copyIsItemTable: !!pin.querySelector('table.item-table') };
    state._collSort = null; window._rrBrowseSig = null; renderBrowse();
    if (r.sortCol) { const rt = document.querySelector('#page-browse .browse-table-wrap thead th[data-col="' + r.sortCol + '"]'); rt.click(); await window.__wait(150); }
    r.sortAfterReal = JSON.stringify(state._collSort || null);
    state._collSort = null; window._rrBrowseSig = null; renderBrowse(); await window.__wait(80);
    // T2 the top "2"
    await window.__scroll(1500);
    const two = Array.from(document.querySelectorAll('#rr-top-pager .page-btn')).find(b => b.textContent.trim() === '2');
    if (two) two.click();
    await window.__wait(150);
    r.afterTwo = { page: state.currentPage, topActive: (document.querySelector('#rr-top-pager .page-btn.active') || {}).textContent, botActive: (document.querySelector('#pagination-btns .page-btn.active') || {}).textContent };
    // T5 a wide table, scrolled sideways
    goPage(1); await window.__wait(100);
    const tbl = document.querySelector('#page-browse .browse-table-wrap table'); tbl.style.minWidth = '2600px';
    await window.__scroll(1500);
    const wrap = document.querySelector('#page-browse .browse-table-wrap');
    wrap.scrollLeft = 500; wrap.dispatchEvent(new Event('scroll')); await window.__wait(120); rrListTop(); await window.__wait(60);
    const real2 = Array.from(document.querySelectorAll('#page-browse .browse-table-wrap thead th')), copy2 = Array.from(document.querySelectorAll('#rr-pin-titles th'));
    r.t5 = { wrapLeft: wrap.scrollLeft, pinLeft: document.getElementById('rr-pin-titles').scrollLeft,
      leftOff: Math.max.apply(null, real2.map((th, i) => copy2[i] ? Math.abs(th.getBoundingClientRect().left - copy2[i].getBoundingClientRect().left) : 99)) };
    tbl.style.minWidth = ''; wrap.scrollLeft = 0;
    // T6 back at the top
    await window.__scroll(0);
    r.t6 = { shown: document.getElementById('rr-pin-titles').style.display === 'block' };
    // T8 keep-my-place under the pinned row
    await window.__scroll(0);
    const row = document.getElementById('share-card-INV-030'); row.scrollIntoView({ block: 'center' }); row.click(); await window.__wait(200);
    const btn = Array.from(document.querySelectorAll('#item-detail-content [onclick]')).find(x => /_detailBackToBrowse\(\)/.test(x.getAttribute('onclick')));
    if (btn) btn.click();
    await window.__wait(400);
    const row2 = document.getElementById('share-card-INV-030'), title = document.querySelector('#page-browse > .page-title');
    r.t8 = row2 ? { rowTop: window.__top(row2), rowBottom: Math.round(row2.getBoundingClientRect().bottom), titleBottom: Math.round(title.getBoundingClientRect().bottom), h: innerHeight, glow: row2.classList.contains('rr-return-flash') } : null;
    // T8b a row brought into view at its START lands below the pinned area (the scroll padding)
    await window.__scroll(0); await window.__scroll(1500);
    const r40 = document.getElementById('share-card-INV-040'); r40.scrollIntoView({ block: 'start' }); await window.__wait(150); rrListTop(); await window.__wait(60);
    const ttl = document.querySelector('#page-browse > .page-title'), pinEl = document.getElementById('rr-pin-titles');
    const coverBottom = Math.max(ttl.getBoundingClientRect().bottom, pinEl.style.display === 'block' ? pinEl.getBoundingClientRect().bottom : 0);
    r.t8b = { rowTop: Math.round(r40.getBoundingClientRect().top), coverBottom: Math.round(coverBottom) };
    // T11 stepping slowly through the point where the copy appears, WITHOUT scroll anchoring (Safari):
    // the copy must switch on once, not flicker, and the list must not jump
    const mc = window.__mc(); mc.style.overflowAnchor = 'none';
    await window.__scroll(0);
    let flips = 0, last = null, jumps = 0, prevRow = null;
    const probe = document.getElementById('share-card-INV-020');
    for (let y = 150; y <= 450; y += 3) {
      mc.scrollTop = y; mc.dispatchEvent(new Event('scroll')); await window.__wait(8);
      const on = document.getElementById('rr-pin-titles').style.display === 'block';
      if (last !== null && on !== last) flips++;
      // the rows must move with the scroll (3 px a step), never leap: a leap = the pinned row changed height
      const rowTop = probe.getBoundingClientRect().top;
      if (prevRow !== null && Math.abs((prevRow - rowTop) - 3) > 6) jumps++;
      if (Math.abs(mc.scrollTop - y) > 2) jumps++;
      prevRow = rowTop; last = on;
    }
    mc.style.overflowAnchor = '';
    r.t11 = { flips, jumps, endOn: last };
    // T13 leaving the page clears the scroll padding (from the top, so no scroll event helps)
    await window.__scroll(0); rrListTop();
    r.padOnList = window.__mc().style.scrollPaddingTop;
    showPage('dashboard'); await window.__wait(80);
    r.t13 = { pad: window.__mc().style.scrollPaddingTop };
    showPage('browse'); filterOwned(); await window.__wait(120);
    // T12 My Sets: unpinned, no items pager
    await window.__scroll(0);
    renderBrowseTab('sets'); await window.__wait(120);
    r.t12 = { pin: document.getElementById('page-browse').classList.contains('rr-coll-pin'), pagerShown: getComputedStyle(document.getElementById('rr-top-pager')).display !== 'none', page: state.currentPage };
    renderBrowseTab('items'); await window.__wait(80);
    // T9b the catalog gate on its own (no tab switch along the way), from the top
    await window.__scroll(0); rrListTop();
    state.filters.owned = false; window._rrBrowseSig = null; renderBrowse(); await window.__wait(120);
    r.t9b = { pin: document.getElementById('page-browse').classList.contains('rr-coll-pin'), pagerShown: getComputedStyle(document.getElementById('rr-top-pager')).display !== 'none' };
    filterOwned(); await window.__wait(120);
    // T9 the Master Catalog, the way the sidebar goes there, from the top of the list
    await window.__scroll(0);
    showPage('browse'); resetFilters(); renderBrowse(); await window.__wait(150);
    const pt = document.querySelector('#page-browse > .page-title');
    r.t9 = { pin: document.getElementById('page-browse').classList.contains('rr-coll-pin'), position: getComputedStyle(pt).position,
      pagerShown: getComputedStyle(document.getElementById('rr-top-pager')).display !== 'none', pad: window.__mc().style.scrollPaddingTop, owned: !!state.filters.owned };
    return r;
  });
  await pg.close();
  return { o, errs };
}

async function onePageRun(browser) {
  const { pg, errs } = await boot(browser, null, false, 20);
  const o = await pg.evaluate(() => ({ html: document.getElementById('rr-top-pager').innerHTML, shown: getComputedStyle(document.getElementById('rr-top-pager')).display !== 'none' }));
  await pg.close();
  return { o, errs };
}

async function phoneRun(browser, planted) {
  const { pg, errs } = await boot(browser, planted, true);
  const o = await pg.evaluate(async () => {
    const mcTop = window.__top(window.__mc());
    await window.__scroll(1500);
    const share = document.getElementById('share-btn-collection'), tp = document.getElementById('rr-top-pager');
    const title = document.querySelector('#page-browse > .page-title');
    return { mcTop, shareTop: window.__top(share), pager: tp.textContent.trim(), pinShown: document.getElementById('rr-pin-titles').style.display === 'block',
      titleH: Math.round(title.getBoundingClientRect().height), cards: !!(document.getElementById('browse-cards') && document.getElementById('browse-cards').offsetParent) };
  });
  await pg.close();
  return { o, errs };
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const d = await desktopRun(browser, null); const o = d.o;
  T('T0 no script error (computer)', d.errs.length === 0, d.errs);
  T('T1 computer, scrolled 1,500 px: Share is at the top of the screen', o.t1.scrolled >= 1400 && o.t1.shareTop >= o.t1.mcTop && o.t1.shareTop <= o.t1.mcTop + 80, o.t1);
  T('T2 the top page numbers are the bottom ones (one builder)', o.top1 && o.top1 === o.bot1, { top: o.top1, bottom: o.bot1 });
  T('T2b "2" at the top goes to page 2, and BOTH pagers then mark page 2', o.afterTwo.page === 2 && o.afterTwo.topActive === '2' && o.afterTwo.botActive === '2', o.afterTwo);
  T('T4 computer, scrolled down: the titles copy shows, every column lined up with the table (≤ 2 px left and width)', o.t4.shown && o.t4.count[0] > 3 && o.t4.count[0] === o.t4.count[1] && o.t4.leftOff <= 2 && o.t4.widthOff <= 2, o.t4);
  T('T4b a click on a title in the copy sorts exactly as the real title does', o.sortCol && o.sortAfterCopy !== 'null' && o.sortAfterCopy === o.sortAfterReal, { col: o.sortCol, copy: o.sortAfterCopy, real: o.sortAfterReal });
  T('T5 a wide table scrolled sideways: the copy follows it and stays lined up', o.t5.wrapLeft === 500 && o.t5.pinLeft === 500 && o.t5.leftOff <= 2, o.t5);
  T('T6 back at the top: the titles copy is gone', !o.t6.shown, o.t6);
  T('T8 keep-my-place: back from an item, the glowing row is fully visible below the pinned row', o.t8 && o.t8.glow && o.t8.rowTop >= o.t8.titleBottom && o.t8.rowBottom <= o.t8.h, o.t8);
  T('T9 the Master Catalog the way the sidebar goes there (from the top): nothing pinned, no top pager, no padding', !o.t9.owned && !o.t9.pin && o.t9.position !== 'sticky' && !o.t9.pagerShown && o.t9.pad === '', o.t9);
  T('T9b the catalog list drawn on its own (no tab switch) unpins too', !o.t9b.pin && !o.t9b.pagerShown, o.t9b);
  T('T8b a row brought into view at its start lands below the pinned area, never under it', o.t8b.rowTop >= o.t8b.coverBottom - 1, o.t8b);
  T('T11 without scroll anchoring (Safari), stepping through the switch point: the copy switches on once and the list never jumps', o.t11.flips === 1 && o.t11.jumps === 0 && o.t11.endOn === true, o.t11);
  T('T12 My Sets: unpinned, no items pager (the hidden Items list is never paged)', !o.t12.pin && !o.t12.pagerShown, o.t12);
  T('T13 leaving My Collection clears its scroll padding', o.padOnList !== '' && o.t13.pad === '', { onList: o.padOnList, after: o.t13 });
  T('T14 the copy carries no buttons and nothing a keyboard can land on (it is aria-hidden)', o.t14.buttons === 0 && o.t14.focusable === 0, o.t14);
  T('T10 the header writer still writes into the REAL table (the copy is not an .item-table)', o.t10.realArrow === true && !o.t10.copyIsItemTable, o.t10);
  const one = await onePageRun(browser);
  T('T3 one page only: no pager at the top', one.errs.length === 0 && one.o.html === '' && !one.o.shown, one);
  const ph = await phoneRun(browser, null);
  T('T7 phone: Share stays at the top, the short pager says "Page 1 of 3", no titles copy (cards)', ph.errs.length === 0 && ph.o.shareTop <= ph.o.mcTop + 140 && /Page 1 of 3/.test(ph.o.pager) && !ph.o.pinShown && ph.o.cards, ph);
  T('T7b phone: the pinned area stays at most about two lines (≤ 120 px at 390 wide)', ph.o.titleH <= 120, ph.o);

  // the planted runs, four pages at a time (time inside the runner's limit)
  const plants = { p1: P1, p2: P2, p3: P3, p4: P4, p5: P5, p6: P6, p7: P7, p8: P8, p9: P9, p10: P10, p11: P11 };
  const keys = Object.keys(plants), got = {};
  for (let i = 0; i < keys.length; i += 4) {
    const batch = keys.slice(i, i + 4);
    const res = await Promise.all(batch.map(k => desktopRun(browser, plants[k]())));
    batch.forEach((k, j) => { got[k] = res[j]; });
  }
  const { p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11 } = got;
  T('P1 PLANTED: the title row not pinned → T1 catches it', !(p1.o.t1.shareTop >= p1.o.t1.mcTop && p1.o.t1.shareTop <= p1.o.t1.mcTop + 80), p1.o.t1);
  T('P2 PLANTED: a top pager that does not follow the page → T2b catches it', p2.o.afterTwo.topActive !== '2', p2.o.afterTwo);
  T('P3 PLANTED: the copy not following sideways scrolling → T5 catches it', !(p3.o.t5.pinLeft === 500 && p3.o.t5.leftOff <= 2), p3.o.t5);

  T('P4 PLANTED: no scroll padding → T8b catches it', !(p4.o.t8b.rowTop >= p4.o.t8b.coverBottom - 1), p4.o.t8b);
  T('P5 PLANTED: the catalog gate does not unpin → T9b catches it', p5.o.t9b.pin || p5.o.t9b.pagerShown, p5.o.t9b);
  T('P6 PLANTED: a tab switch does not unpin → T12 catches it', p6.o.t12.pin || p6.o.t12.pagerShown, p6.o.t12);
  T('P7 PLANTED: leaving the page does not tell the top → T13 catches it', p7.o.t13.pad !== '', p7.o.t13);
  T('P8 PLANTED: the copy back in the page flow → T11 catches it (flicker or jumps)', !(p8.o.t11.flips === 1 && p8.o.t11.jumps === 0), p8.o.t11);
  T('P9 PLANTED: the copy never hides → T6 catches it', p9.o.t6.shown, p9.o.t6);
  T('P10 PLANTED: the copy as an .item-table → T10 catches it', p10.o.t10.copyIsItemTable || p10.o.t10.realArrow !== true, p10.o.t10);
  T('P11 PLANTED: column widths not copied → T4 catches it', !(p11.o.t4.leftOff <= 2 && p11.o.t4.widthOff <= 2), p11.o.t4);

  await browser.close();
  console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e.stack || e)); process.exit(1); });
