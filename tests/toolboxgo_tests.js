#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// THE TOOLBOX OPENS TO EVERYONE — 2026-12-11 (toolboxgo)   (real Chromium, the REAL app)
//
// PLAN_2026-12-11_TOOLBOX_RELEASE.md. [stated] Brad 2026-12-11 09:11 CT "what do we need
// to do … for the toolbox feature to go live" → 10:24 CT "yes".
//   · The Maintenance box no longer says "Beta preview — only you (and invited testers)…",
//     and the item page's Maintenance button's hover note is plain words (RR_TOOLBOX).
//   · [stated] Brad 10:22 CT "the stock photos button is its own thing and do not turn it
//     on" → 10:23 CT "turn it off for everyone but myself and cooper": Find Stock Photos asks
//     its OWN switch (RR_TOOLBOX.stockFeature = 'stockphotos') through rrFeatureOn. The
//     owners always pass; a Toolbox tester does NOT get it unless the Vault names him for it.
// Section P plants the offenders the design must catch.
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  toolboxgo_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function T(n, got, want) { const ok = JSON.stringify(got) === JSON.stringify(want); console.log((ok ? 'PASS' : 'FAIL') + '  ' + n + (ok ? '' : '  -> got ' + JSON.stringify(got) + ', wanted ' + JSON.stringify(want))); ok ? pass++ : fail++; }
const rd = f => fs.readFileSync(path.join(APP, f), 'utf8');

const TESTER = 'tester@example.test';

// who: 'owner' (the first RR_OWNER_EMAILS address, read from the page) or a tester with the
// given feature list; rec: recording mode on.
async function walk(browser, who, opts) {
  opts = opts || {};
  const pg = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    const clean = u.split('?')[0];
    const name = Object.keys(opts.planted || {}).find(k => clean.endsWith('/' + k));
    if (name) return r.fulfill({ body: opts.planted[name], contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(800);
  const out = await pg.evaluate(async ({ who, features, rec, TESTER }) => {
    localStorage.clear();
    const email = who === 'owner' ? RR_OWNER_EMAILS[0] : TESTER;
    state.user = { email: email, name: 'Dana' };
    window._subState = null;
    if (who !== 'owner') localStorage.setItem(RR_FEATURES_CACHE_KEY, JSON.stringify({ email: email, features: features, plan: 'regular', at: Date.now() }));
    if (rec) localStorage.setItem(RR_RECORDING_MODE_KEY, '1');   // the one key rrRecordingMode reads
    const PW = 'Lionel PW - Items';
    state.masterData = [{ itemNum: '2332', variation: '1', itemType: 'Electric Locomotive', _era: 'pw', _tab: PW, yearProd: '1947', description: 'GG-1 Electric', roadName: 'Pennsylvania' }];
    _rebuildMasterIndex();
    state.personalData = { a: { owned: true, itemNum: '2332', variation: '1', era: 'pw', manufacturer: 'Lionel', inventoryId: '109', row: 2, condition: '7' } };
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    const res = { recording: typeof rrRecordingMode === 'function' ? rrRecordingMode() : null };
    res.toolbox = typeof _maintIsOwner === 'function' && _maintIsOwner();
    res.stock = typeof rrStockPhotosOn === 'function' && rrStockPhotosOn();
    // Collection Tools — the real page builder
    try { document.querySelectorAll('.page').forEach(p => p.classList.remove('active')); document.getElementById('page-tools').classList.add('active'); buildToolsPage(); } catch (e) { res.toolsErr = String(e); }
    res.stockCard = /Find Stock Photos/.test((document.getElementById('page-tools') || document.body).textContent);
    // the item page — its Maintenance button and hover note
    try { showItemDetailPage(0, '109'); } catch (e) { res.itemErr = String(e); }
    await new Promise(r => setTimeout(r, 900));
    const mb = document.getElementById('detail-maintenance');
    res.maintBtn = !!mb;
    res.maintTip = mb ? mb.getAttribute('data-ctip') : null;
    res.anyPreviewWords = /Owner preview|Beta preview|invited testers|Only you see this/.test(document.body.innerHTML);
    // the Workbench's menu line (drawn for a Toolbox member) and its hover note
    const wb = document.getElementById('nav-workbench-btn');
    res.workbench = !!wb;
    res.workbenchTip = wb ? wb.getAttribute('data-ctip') : null;
    // the stock picture DRAWN on an item (not only the finder): a row that has a saved stock link
    res.stockDrawn = typeof _stockLinkOf === 'function' ? !!_stockLinkOf({ itemNum: '2332', variation: '1', stockPhotoLink: 'https://www.lionelstore.com/LionelStore-Product-Images/123456-01.jpg' }) : null;
    // the Maintenance box itself
    if (mb) { mb.click(); await new Promise(r => setTimeout(r, 900)); }
    const ov = document.getElementById('maint-overlay');
    res.panel = !!ov;
    res.panelHasLauncher = !!(ov && ov.querySelector('#maint-launcher'));
    res.panelPreview = !!(ov && /Beta preview|invited testers|Owner preview/.test(ov.textContent));
    return res;
  }, { who, features: opts.features || [], rec: !!opts.rec, TESTER });
  out.errs = errs.filter(e => !/Failed to fetch|NetworkError|net::/.test(e));
  await pg.close();
  return out;
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const tip = (rd('config.js').match(/maintTip: '([^']+)'/) || [])[1];

  console.log('== A · an owner (Brad) ==');
  const O = await walk(browser, 'owner');
  T('A0 no page errors', O.errs, []);
  T('A1 the Toolbox and Find Stock Photos are both on', [O.toolbox, O.stock, O.stockCard], [true, true, true]);
  T('A2 the item page\'s Maintenance button reads plain words (RR_TOOLBOX.maintTip)', [O.maintBtn, O.maintTip, !!tip], [true, tip, true]);
  T('A3 the Maintenance box opens with no "preview" words', [O.panel, O.panelHasLauncher, O.panelPreview, O.anyPreviewWords], [true, true, false, false]);
  const wtip = (rd('config.js').match(/workbenchTip: '([^']+)'/) || [])[1];
  T('A4 the Workbench menu line\'s hover note is plain words (RR_TOOLBOX.workbenchTip), not "Only you see this"', [O.workbench, O.workbenchTip, !!wtip], [true, wtip, true]);
  T('A5 an owner\'s saved stock pictures are drawn', O.stockDrawn, true);

  console.log('\n== B · a Toolbox tester (the Vault gives him maintenance only) ==');
  const B = await walk(browser, 'tester', { features: ['maintenance'] });
  T('B0 no page errors', B.errs, []);
  T('B1 he has the Toolbox: the Maintenance button and box', [B.toolbox, B.maintBtn, B.panel, B.panelHasLauncher], [true, true, true, true]);
  T('B2 …but NOT Find Stock Photos — its own switch, off ([stated] Brad "do not turn it on")', [B.stock, B.stockCard], [false, false]);
  T('B3 no "preview" words anywhere he looks, the Workbench\'s note included', [B.panelPreview, B.anyPreviewWords, B.workbench, B.workbenchTip === wtip], [false, false, true, true]);
  T('B4 a stock picture saved earlier is NOT drawn for him (the pictures are part of Find Stock Photos)', B.stockDrawn, false);

  console.log('\n== C · a member the Vault names for stockphotos (e.g. Scott Knerr) ==');
  const C = await walk(browser, 'tester', { features: ['stockphotos'] });
  T('C1 the stockphotos switch on its own turns Find Stock Photos on — card and pictures — without the Toolbox', [C.stock, C.stockCard, C.stockDrawn, C.toolbox], [true, true, true, false]);

  console.log('\n== D · an ordinary member (no switches) ==');
  const D = await walk(browser, 'tester', { features: [] });
  T('D1 no Toolbox, no Find Stock Photos (until the Vault opens the Toolbox to everyone)', [D.toolbox, D.maintBtn, D.stock, D.stockCard], [false, false, false, false]);

  console.log('\n== E · recording mode on an owner\'s device ==');
  const E = await walk(browser, 'owner', { rec: true });
  T('E1 recording mode hides both (rrFeatureOn refuses first)', [E.recording, E.toolbox, E.stock, E.stockCard, E.maintBtn], [true, false, false, false, false]);

  console.log('\n== P · planted offenders — each must turn a check red ==');
  const plant = async (label, file, from, to, who, features, check) => {
    const src = rd(file), n = src.split(from).length - 1;
    T('P  ' + label + ' — the spot to plant is there exactly once', n, 1);
    if (n !== 1) return;
    const r = await walk(browser, who, { features, planted: { [file]: src.replace(from, to) } });
    T('P  ' + label + ' — caught', check(r), false);
  };
  await plant('Find Stock Photos back on the Toolbox\'s switch', 'stock-photos.js',
    "return typeof window.rrFeatureOn === 'function' && window.rrFeatureOn(f);",
    "return typeof window._maintIsOwner === 'function' && window._maintIsOwner();",
    'tester', ['maintenance'], r => r.stock === false && r.stockCard === false);
  await plant('the Collection Tools card drawn on the Toolbox\'s switch', 'tools.js',
    "var CARD_STOCK_PHOTOS = (typeof rrStockPhotosOn === 'function' && rrStockPhotosOn()) ?",
    "var CARD_STOCK_PHOTOS = (typeof _maintIsOwner === 'function' && _maintIsOwner()) ?",
    'tester', ['maintenance'], r => r.stockCard === false);
  await plant('the stock pictures drawn on the Toolbox\'s switch', 'stock-photos.js',
    "function _linkOf(pd) { return (_gate() && pd && pd[STOCK.field])",
    "function _linkOf(pd) { return ((typeof window._maintIsOwner === 'function' && window._maintIsOwner()) && pd && pd[STOCK.field])",
    'tester', ['maintenance'], r => r.stockDrawn === false);
  await plant('the item page\'s "Owner preview" hover note back', 'app-collection.js',
    'data-ctip="${typeof RR_TOOLBOX !== \'undefined\' ? rrEsc(RR_TOOLBOX.maintTip) : \'\'}"',
    'data-ctip="Owner preview: manuals, parts diagrams, repair videos and parts search for this item."',
    'tester', ['maintenance'], r => r.anyPreviewWords === false && r.maintTip !== null && !/Owner preview/.test(r.maintTip));
  await plant('the Workbench\'s "Only you see this" note back', 'maintenance.js',
    "btn.setAttribute('data-ctip', (typeof RR_TOOLBOX !== 'undefined' && RR_TOOLBOX.workbenchTip) || 'The Workbench');",
    "btn.setAttribute('data-ctip', 'The Workbench — open chores and parts, per item. Only you see this.');",
    'tester', ['maintenance'], r => r.anyPreviewWords === false);
  await plant('the "Beta preview" line back in the Maintenance box', 'maintenance.js',
    "      + '<div id=\"maint-launcher\"",
    "      + '<div>Beta preview — only you (and invited testers) can see this button.</div>'\n      + '<div id=\"maint-launcher\"",
    'tester', ['maintenance'], r => r.panelPreview === false);

  await browser.close();
  console.log('\n' + (fail ? fail + ' FAILED, ' : '') + pass + ' passed' + (fail ? '' : ' — ALL GREEN'));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
