#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// KEEP MY PLACE — 2026-11-29 (keepplace)   (real Chromium, the REAL app)
// PLAN_2026-11-29_KEEP_MY_PLACE.md
//
// Customer Tony (Cyg Van): back from an item, the list should keep his place
// and highlight the item he came from. Every page change scrolled to the top,
// so only the page NUMBER was kept. Now My Collection comes back to the row of
// the copy the item page showed last, and it glows briefly — by either road.
//   K1  "Back to Collection": the copy's row is on screen, glowing; not the top
//   K2  the device / browser Back: the same
//   K3  stepped on with the arrow → the copy he ENDED on glows
//   K4  that copy is on another page → that page, then the row
//   K5  two copies of ONE item number → the exact copy, never its twin
//   K6  phone width (cards): the card is on screen and glowing
//   K7  the copy left the collection → nothing glows, no error, the top
//   K8  the glow goes by itself, and a later Back does not glow again
//   K9  a sidebar tap to My Collection after an item page starts at the top
//   K10 the glow's length and colour come from RR_RETURN_ROW (the config file)
//   K11 an older copy is never brought back (a sold / set / catalog page has no copy)
//   K11b the same by a catalog record's own Back to Collection button (P5b alone proves it)
//   K12 another tab (My Sets) showing: the hidden Items list keeps its page
//   PLANTED  P1 no call on the device-Back road · P2 the row found by position
//            (the catalog row's index) instead of the inventory ID · P3 no page pick ·
//            P4 the Back-press condition dropped · P5 the copy taken from the last item
//            page ever drawn (P5b: the button road alone) · P6 no Items-tab check ·
//            P7 leaving a set / catalog page re-picks the page of an older item
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  keep_place_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail))); cond ? pass++ : fail++; }
const rd = f => fs.readFileSync(path.join(APP, f), 'utf8');
function plant(file, from, to, what) {
  const s = rd(file), out = s.replace(from, to);
  if (out === s) throw new Error('planted ' + what + ': the line moved; update this test');
  return { [file]: out };
}
const P1 = () => plant('app.js', "if (name === 'browse' && _rrLeftCopy && _navSuppressHistory && typeof rrReturnToRow === 'function') {", 'if (false) {', 'P1');
const P4 = () => plant('app.js', "if (name === 'browse' && _rrLeftCopy && _navSuppressHistory && typeof rrReturnToRow === 'function') {", "if (name === 'browse' && _rrLeftCopy && typeof rrReturnToRow === 'function') {", 'P4');
// P5: the copy taken from the last item page ever drawn (_lastDetailCopyInv) instead of the page being left — both roads
const P5 = () => {
  const a = plant('app.js', "? rrNavCurCopyInv() : '';", "? String(window._lastDetailCopyInv || '') : '';", 'P5a');
  const b = plant('app-collection.js', "rrReturnToRow(typeof rrNavCurCopyInv === 'function' ? rrNavCurCopyInv() : '');", 'rrReturnToRow(window._lastDetailCopyInv);', 'P5b');
  return Object.assign(a, b);
};
const P5b = () => plant('app-collection.js', "rrReturnToRow(typeof rrNavCurCopyInv === 'function' ? rrNavCurCopyInv() : '');", 'rrReturnToRow(window._lastDetailCopyInv);', 'P5b only');
const P7 = () => plant('app-collection.js', 'var i = fromItemPage === false ? -1 : window._lastDetailIdx;', 'var i = window._lastDetailIdx;', 'P7');
const P6 = () => plant('app-collection.js', "    if ((state._browseTab || 'items') !== 'items') return;", '', 'P6');
const P2 = () => plant('app-collection.js',
  "  var els = document.querySelectorAll('#page-browse [id=\"share-card-' + String(inv).replace(/[\"\\\\]/g, '') + '\"]');",
  "  var els = document.querySelectorAll('#page-browse [onclick^=\"showItemDetailPage(' + window._lastDetailIdx + ',\"]');", 'P2');
const P3 = () => plant('app-collection.js', "if (!el && !paged && typeof window._rrCollPosOfInv === 'function') {", 'if (false) {', 'P3');

async function boot(browser, planted, phone) {
  const pg = await browser.newPage({ viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    const clean = u.split('?')[0];
    const name = Object.keys(planted || {}).find(k => clean.endsWith('/' + k));
    if (name) return r.fulfill({ body: planted[name], contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(800);
  await pg.evaluate(() => {
    try { localStorage.clear(); } catch (e) {}
    const TAB = 'Atlas HO';
    const num = i => 'N' + String(i).padStart(3, '0');
    state.masterData = [];
    for (let i = 1; i <= 120; i++) state.masterData.push({ itemNum: num(i), variation: '', itemType: 'Boxcar', _era: 'atlas', _tab: TAB, description: 'Boxcar ' + i, roadName: 'Road ' + i });
    _rebuildMasterIndex();
    state.personalData = {};
    for (let i = 1; i <= 120; i++) {
      const inv = 'INV-' + String(i).padStart(3, '0');
      state.personalData[inv] = { owned: true, itemNum: num(i), variation: '', era: 'atlas', manufacturer: 'Atlas', inventoryId: inv, row: i + 2 };
    }
    // K5: a second copy of N037 — its twin
    state.personalData['INV-037B'] = { owned: true, itemNum: 'N037', variation: '', era: 'atlas', manufacturer: 'Atlas', inventoryId: 'INV-037B', row: 200 };
    state.wantData = {}; state.upgradeData = {}; state.forSaleData = {}; state.isData = {};
    state.ephemeraData = Object.assign(state.ephemeraData || {}, { catalogs: { C1: { itemNum: '1955 Catalog', title: '1955 Consumer Catalog', year: '1955', condition: '7', inventoryId: 'CAT-1' } } });
    state.soldData = { S1: { itemNum: 'N500', variation: '', description: 'Old boxcar', salePrice: '20', dateSold: '2026-10-01' } };
    state.personalSheetId = 'SHEET';
    state.pageSize = 50;
    _currentEra = 'all';
    window.buildDashboard = () => {};
    window.showToast = function () {};
    RR_RETURN_ROW.flashMs = 700;   // short, so K8 can watch it go
    if (typeof _initBackButton === 'function') _initBackButton();
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    showPage('browse');
    filterOwned();
    // helpers
    window.__mc = () => document.getElementById('main-content');
    window.__row = inv => {
      const els = document.querySelectorAll('#page-browse [id="share-card-' + inv + '"]');
      for (const e of els) if (e.offsetParent !== null) return e;
      return null;
    };
    window.__seen = inv => {
      const e = window.__row(inv); if (!e) return { drawn: false };
      const r = e.getBoundingClientRect();
      return { drawn: true, onScreen: r.top >= 0 && r.bottom <= window.innerHeight, glow: e.classList.contains('rr-return-flash'),
               scrolled: window.__mc().scrollTop > 0 || window.scrollY > 0, page: state.currentPage,
               color: e.style.getPropertyValue('--rr-return-color'), ms: e.style.getPropertyValue('--rr-return-ms') };
    };
    window.__glowing = () => Array.from(document.querySelectorAll('#page-browse .rr-return-flash')).map(e => e.id);
    window.__open = inv => {   // scroll the list to the row and tap it, as a person does
      const e = window.__row(inv); e.scrollIntoView({ block: 'center' }); e.click();
    };
    window.__backBtn = () => {
      const b = Array.from(document.querySelectorAll('#item-detail-content [onclick]')).find(x => /_detailBackToBrowse\(\)/.test(x.getAttribute('onclick')));
      b.click();
    };
  });
  return { pg, errs };
}
const wait = (pg, ms) => pg.waitForTimeout(ms);
const back = async pg => { await pg.evaluate(() => history.back()); await wait(pg, 450); };

// Each walk starts from a fresh page, so one walk's history steps never decide another's.
async function walk(browser, planted, fn) {
  const { pg, errs } = await boot(browser, planted, false);
  const out = await fn(pg);
  out.errs = errs.slice();
  await pg.close();
  return out;
}
const active = pg => pg.evaluate(() => (document.querySelector('.page.active') || {}).id);
async function mainRun(browser, planted, only) {
  const r = {};
  const want = k => !only || only.indexOf(k) >= 0;   // a planted run walks only the walk it targets (time)
  // K1 the Back button, K8 the glow goes by itself, K10 the config values
  if (want('w1')) r.w1 = await walk(browser, planted, async pg => {
    const o = {};
    await pg.evaluate(() => window.__open('INV-030')); await wait(pg, 200);
    o.onItem = await active(pg);
    await pg.evaluate(() => window.__backBtn()); await wait(pg, 300);
    o.k1 = await pg.evaluate(() => window.__seen('INV-030'));
    o.glows = await pg.evaluate(() => window.__glowing());
    await wait(pg, 900);
    o.gone = await pg.evaluate(() => window.__glowing());
    // K8b: on to another list (Sold) and Back to My Collection — no glow again (the last page was not an item page)
    await pg.evaluate(() => showPage('sold')); await wait(pg, 150);
    await back(pg); await wait(pg, 300);
    o.again = await pg.evaluate(() => window.__glowing());
    o.againPage = await active(pg);
    return o;
  });
  // K2 the device Back
  if (want('w2')) r.w2 = await walk(browser, planted, async pg => {
    await pg.evaluate(() => window.__open('INV-041')); await wait(pg, 200);
    await back(pg);
    return { k2: await pg.evaluate(() => window.__seen('INV-041')), page: await active(pg) };
  });
  // K3 the arrow → the copy he ended on
  if (want('w3')) r.w3 = await walk(browser, planted, async pg => {
    await pg.evaluate(() => window.__open('INV-020')); await wait(pg, 200);
    await pg.evaluate(() => rrDetailNavGo(1)); await wait(pg, 250);
    const on = await pg.evaluate(() => window._lastDetailCopyInv);
    await pg.evaluate(() => window.__backBtn()); await wait(pg, 300);
    return { on, seen: await pg.evaluate(inv => window.__seen(inv), on), glowing: await pg.evaluate(() => window.__glowing()) };
  });
  // K4 the copy is on page 2; the list went back to page 1 meanwhile (as a refresh does); device Back
  if (want('w4')) r.w4 = await walk(browser, planted, async pg => {
    await pg.evaluate(() => goPage(2)); await wait(pg, 150);
    await pg.evaluate(() => window.__open('INV-070')); await wait(pg, 200);
    await pg.evaluate(() => { state.currentPage = 1; });
    await back(pg);
    return { k4: await pg.evaluate(() => window.__seen('INV-070')), page: await active(pg) };
  });
  // K5 the twin: the SECOND copy of N037, device Back
  if (want('w5')) r.w5 = await walk(browser, planted, async pg => {
    await pg.evaluate(() => window.__open('INV-037B')); await wait(pg, 200);
    const open = await pg.evaluate(() => window._lastDetailCopyInv);
    await back(pg);
    return { open, glowing: await pg.evaluate(() => window.__glowing()) };
  });
  // K7 the copy left the collection while its page was open
  if (want('w7')) r.w7 = await walk(browser, planted, async pg => {
    await pg.evaluate(() => window.__open('INV-012')); await wait(pg, 200);
    await pg.evaluate(() => { delete state.personalData['INV-012']; });
    await pg.evaluate(() => window.__backBtn());
    await wait(pg, 1500);
    return await pg.evaluate(() => ({ glowing: window.__glowing(), top: window.__mc().scrollTop, row: !!window.__row('INV-012') }));
  });
  // K11 an older copy is never brought back: INV-070 (page 2) opened and returned from, then page 1,
  // then a SOLD record's page (the same item page, no copy) and the device Back
  if (want('w11')) r.w11 = await walk(browser, planted, async pg => {
    await pg.evaluate(() => goPage(2)); await wait(pg, 150);
    await pg.evaluate(() => window.__open('INV-070')); await wait(pg, 200);
    await pg.evaluate(() => window.__backBtn()); await wait(pg, 1100);
    await pg.evaluate(() => goPage(1)); await wait(pg, 150);
    await pg.evaluate(() => showSoldDetailPage('S1')); await wait(pg, 250);
    const onSold = await active(pg);
    await back(pg); await wait(pg, 300);
    return Object.assign({ onSold, page: await active(pg) }, await pg.evaluate(() => ({ glowing: window.__glowing(), listPage: state.currentPage })));
  });
  // K11b the same on the "Back to Collection" button road: a catalog record's page and its own Back button
  if (want('w11b')) r.w11b = await walk(browser, planted, async pg => {
    await pg.evaluate(() => goPage(2)); await wait(pg, 150);
    await pg.evaluate(() => window.__open('INV-070')); await wait(pg, 200);
    await pg.evaluate(() => window.__backBtn()); await wait(pg, 1100);
    await pg.evaluate(() => goPage(1)); await wait(pg, 150);
    await pg.evaluate(() => showNonItemDetailPage('catalogs', 'C1')); await wait(pg, 250);
    const onCat = await active(pg);
    const hasBtn = await pg.evaluate(() => !!Array.from(document.querySelectorAll('#item-detail-content [onclick]')).find(x => /_detailBackToBrowse\(\)/.test(x.getAttribute('onclick'))));
    if (hasBtn) await pg.evaluate(() => window.__backBtn());
    await wait(pg, 400);
    return Object.assign({ onCat, hasBtn, page: await active(pg) }, await pg.evaluate(() => ({ glowing: window.__glowing(), listPage: state.currentPage })));
  });
  // K12 another tab (My Sets) is showing: the hidden Items list keeps its page
  if (want('w12')) r.w12 = await walk(browser, planted, async pg => {
    await pg.evaluate(() => goPage(2)); await wait(pg, 150);
    await pg.evaluate(() => window.__open('INV-070')); await wait(pg, 200);
    await pg.evaluate(() => { state.currentPage = 1; state._browseTab = 'sets'; });   // the device Back then draws My Sets (renderBrowseTab below proves it showed)
    await back(pg); await wait(pg, 400);
    return Object.assign({ page: await active(pg) }, await pg.evaluate(() => ({ glowing: window.__glowing(), listPage: state.currentPage, tab: state._browseTab,
      setsShown: !!(document.getElementById('browse-sets-panel') && document.getElementById('browse-sets-panel').getClientRects().length) })));
  });
  // K9 a sidebar tap to My Collection after an item page
  if (want('w9')) r.w9 = await walk(browser, planted, async pg => {
    await pg.evaluate(() => window.__open('INV-045')); await wait(pg, 200);
    await pg.evaluate(() => { showPage('browse'); filterOwned(); }); await wait(pg, 400);
    return await pg.evaluate(() => ({ glowing: window.__glowing(), top: window.__mc().scrollTop }));
  });
  return r;
}

async function phoneRun(browser) {
  const { pg, errs } = await boot(browser, null, true);
  await pg.evaluate(() => window.__open('INV-033')); await wait(pg, 250);
  await back(pg);
  const s = await pg.evaluate(() => ({ seen: window.__seen('INV-033'), tag: (window.__row('INV-033') || {}).tagName }));
  await pg.close();
  return { s, errs };
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const RRC = { color: /color:\s*'([^']+)'/.exec(/const RR_RETURN_ROW = \{[^}]*\}/.exec(rd('config.js'))[0])[1] };   // read from the config file itself
  const r = await mainRun(browser, null);
  const allErrs = [].concat(...Object.values(r).map(w => w.errs));
  T('K0 the walks ran without a script error', allErrs.length === 0, allErrs);
  T('K0b a row tap opened the item page', r.w1.onItem === 'page-itemdetail', r.w1.onItem);
  T('K1 "Back to Collection": copy INV-030 is on screen and glowing, and the list is not at the top', r.w1.k1.drawn && r.w1.k1.onScreen && r.w1.k1.glow && r.w1.k1.scrolled && r.w1.glows.length === 1, r.w1);
  T('K2 the device Back: back on My Collection with INV-041 on screen and glowing', r.w2.page === 'page-browse' && r.w2.k2.drawn && r.w2.k2.onScreen && r.w2.k2.glow, r.w2);
  T('K3 stepped on with the arrow: the copy he ENDED on glows (not the one he opened)', r.w3.on && r.w3.on !== 'INV-020' && r.w3.seen.glow && r.w3.seen.onScreen && r.w3.glowing.length === 1, r.w3);
  T('K4 the copy is on page 2 and the list went back to page 1: device Back shows page 2, the copy on screen and glowing', r.w4.page === 'page-browse' && r.w4.k4.drawn && r.w4.k4.page === 2 && r.w4.k4.onScreen && r.w4.k4.glow, r.w4);
  T('K5 two copies of N037: the exact copy that was open glows, never its twin', r.w5.open === 'INV-037B' && r.w5.glowing.length === 1 && r.w5.glowing[0] === 'share-card-INV-037B', r.w5);
  T('K7 the copy left the collection: nothing glows, no error, the list at the top', r.w7.glowing.length === 0 && r.w7.top === 0 && !r.w7.row, r.w7);
  T('K8 the glow goes by itself, and a later Back (Sold list → My Collection) does not glow again', r.w1.gone.length === 0 && r.w1.again.length === 0 && r.w1.againPage === 'page-browse', { gone: r.w1.gone, again: r.w1.again, page: r.w1.againPage });
  T('K9 a sidebar tap to My Collection after an item page starts at the top, nothing glows', r.w9.glowing.length === 0 && r.w9.top === 0, r.w9);
  T('K10 the glow uses RR_RETURN_ROW (colour, length) from the config file', r.w1.k1.color === RRC.color && r.w1.k1.ms === '700ms', { color: r.w1.k1.color, ms: r.w1.k1.ms });
  T('K11 an older copy is never brought back: after a sold record\'s page, Back to My Collection glows nothing and stays on page 1', r.w11.onSold === 'page-itemdetail' && r.w11.page === 'page-browse' && r.w11.glowing.length === 0 && r.w11.listPage === 1, r.w11);
  T('K11b the same by a catalog record\'s own "Back to Collection" button: nothing glows, page 1 stays', r.w11b.onCat === 'page-itemdetail' && r.w11b.hasBtn && r.w11b.page === 'page-browse' && r.w11b.glowing.length === 0 && r.w11b.listPage === 1, r.w11b);
  T('K12 My Sets showing: Back leaves the hidden Items list on its page (1), nothing glows', r.w12.page === 'page-browse' && r.w12.tab === 'sets' && r.w12.listPage === 1 && r.w12.glowing.length === 0, r.w12);
  const ph = await phoneRun(browser);
  T('K6 phone width: the CARD of INV-033 is on screen and glowing after Back', ph.errs.length === 0 && ph.s.tag === 'DIV' && ph.s.seen.onScreen && ph.s.seen.glow, ph);

  const p1 = await mainRun(browser, P1(), ['w2']);
  T('P1 PLANTED: no call on the device-Back road → K2 catches it (no glow)', !p1.w2.k2.glow, p1.w2);
  const p2 = await mainRun(browser, P2(), ['w5']);
  T('P2 PLANTED: the row found by the catalog row\'s position → K5 catches it (the twin, or nothing, glows)', !(p2.w5.glowing.length === 1 && p2.w5.glowing[0] === 'share-card-INV-037B'), p2.w5);
  const p3 = await mainRun(browser, P3(), ['w4']);
  T('P3 PLANTED: no page pick → K4 catches it (page 1 stays, the copy is not drawn)', !(p3.w4.k4.drawn && p3.w4.k4.glow), p3.w4);

  const p4 = await mainRun(browser, P4(), ['w9']);
  T('P4 PLANTED: the device-Back condition dropped → K9 catches it (a sidebar tap glows)', p4.w9.glowing.length > 0, p4.w9);
  const p5 = await mainRun(browser, P5(), ['w11']);
  T('P5 PLANTED: the copy taken from the last item page ever drawn → K11 catches it (INV-070 brought back)', p5.w11.glowing.length > 0 || p5.w11.listPage !== 1, p5.w11);
  const p5b = await mainRun(browser, P5b(), ['w11b']);
  T('P5b PLANTED: only the button road takes the last item page ever drawn → K11b catches it', p5b.w11b.glowing.length > 0 || p5b.w11b.listPage !== 1, p5b.w11b);
  const p7 = await mainRun(browser, P7(), ['w11b']);
  T('P7 PLANTED: the old item-number page pick on leaving a catalog page → K11b catches it (an older item\'s page 2)', p7.w11b.listPage !== 1, p7.w11b);
  const p6 = await mainRun(browser, P6(), ['w12']);
  T('P6 PLANTED: no Items-tab check → K12 catches it (the hidden list is paged to 2)', p6.w12.listPage !== 1, p6.w12);

  await browser.close();
  console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e.stack || e)); process.exit(1); });
