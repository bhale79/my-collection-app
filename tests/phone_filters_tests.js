#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════════════
// THE PHONE'S FILTERS WINDOW SHOWS THE FILTERS — 2026-12-26 (phonefilters)
//
// Report #89 (Android phone, 443×896, My Collection): "needs another drop down
// to choose steam, diesel". The choice was there, behind a second "Filters"
// button inside the Filters window: the fold for a narrow ROW (app.css, 1100px)
// also folded the chips once the row had moved into the window.
//
//   B  the real app in Chromium, real taps: Filters → Maker, Scale, Era, Type
//      and More are on screen and tappable, no second Filters button; Type →
//      a locomotive type → the list shows just that type; picked pill + ×;
//      the Master Catalog's window; sideways; a tablet's row and the computer
//      are as they were.
//   P  the new rule removed → the second Filters button is back → B1 red;
//      the search box free to grow again → sideways the chips leave the window → B1 red.
// ═════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  phone_filters_tests needs playwright: ' + e.message); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
const { SEED } = require('./lib/guide-fixture');
const SHOTS = process.env.RR_SHOTS || '';
let pass = 0, fail = 0;
function ok(n, cond, extra) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (extra || ''))); cond ? pass++ : fail++; }
const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36';

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  let browser;
  try { browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {}); }
  catch (e) { console.log('FAILED  —  Chromium would not start: ' + e.message.split('\n')[0]); process.exit(1); }

  async function boot(w, h, phone, css) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: !!phone, hasTouch: !!phone, userAgent: phone ? UA_ANDROID : undefined });
    await ctx.addInitScript(() => { try { localStorage.setItem('lv_welcome_seen', '1'); localStorage.setItem('lv_onboarded', '1'); } catch (e) {} });
    const pg = await ctx.newPage();
    const errs = []; pg.on('pageerror', e => errs.push(e.message.slice(0, 140)));
    await ctx.route('**', r => {
      const u = r.request().url();
      if (!/^(file|data|about|blob):/.test(u)) return r.abort();
      if (css && u.split('?')[0].split('/').pop() === 'app.css') return r.fulfill({ body: css, contentType: 'text/css' });
      return r.continue();
    });
    await pg.goto('file://' + path.join(APP, 'index.html'));
    await pg.waitForTimeout(2200);
    await pg.evaluate(SEED); await pg.waitForTimeout(300);
    await pg.evaluate(() => { const ob = document.getElementById('offline-banner'); if (ob) ob.style.display = 'none'; });
    return { ctx, pg, errs };
  }
  const collection = async pg => { await pg.evaluate(() => { showPage('browse', document.getElementById('mnav-collection')); filterOwned(); }); await pg.waitForTimeout(700); };
  const catalog = async pg => { await pg.evaluate(() => { showPage('browse', document.getElementById('mnav-collection')); state.filters.owned = false; renderBrowse(); _renderHierarchyChips(); }); await pg.waitForTimeout(700); };
  const openSheet = async pg => { await pg.click('#rr-filter-btn'); await pg.waitForTimeout(400); };
  // every button in the window's filter row: its words, and is it the element really on top at its centre
  const row = pg => pg.evaluate(() => [...document.querySelectorAll('#hierarchy-chips button')].filter(b => b.getClientRects().length).map(b => {
    const q = b.getBoundingClientRect(), t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
    return { t: b.textContent.replace(/[▾\s]+/g, ' ').trim(), top: !!(t && (t === b || b.contains(t))), h: Math.round(q.height), inX: q.left >= 0 && q.right <= innerWidth };
  }));
  const WANT = ['Maker', 'Scale', 'Era', 'Type', 'More'];
  const good = r => WANT.every(w => r.some(x => x.t === w)) && !r.some(x => /^.?\s*Filters/.test(x.t)) && r.every(x => x.top && x.inX && x.h >= 40);
  const shot = async (pg, n) => { if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  const tap = async (pg, sel, re) => { for (const b of await pg.$$(sel)) { if (await b.isVisible() && re.test((await b.textContent()).trim())) { await b.tap(); await pg.waitForTimeout(400); return true; } } return false; };

  for (const [w, h] of [[443, 896], [360, 693], [896, 443]]) {
    const { ctx, pg, errs } = await boot(w, h, true);
    await collection(pg); await openSheet(pg);
    const r = await row(pg); await shot(pg, 'sheet_' + w);
    ok('B1 ' + w + '×' + h + ' My Collection → Filters: Maker, Scale, Era, Type, More at once, all tappable, no second Filters button', good(r), JSON.stringify(r));
    const tapped = await tap(pg, '#rr-filter-sheet #hierarchy-chips button', /^Type/);
    const lines = await pg.$$eval('#ph-picker-overlay button', bs => bs.map(b => b.textContent.trim()));
    await shot(pg, 'types_' + w);
    ok('B2 ' + w + '×' + h + ' Type opens the list, with a locomotive type in it', tapped && lines.some(l => /(Steam|Diesel).*\(\d+\)/.test(l)), JSON.stringify(lines));
    const line = lines.find(l => /(Steam|Diesel).*\(\d+\)/.test(l)) || '';
    const n = Number((line.match(/\((\d+)\)/) || [])[1]);
    await tap(pg, '#ph-picker-overlay button', new RegExp('^' + line.replace(/[()\/]/g, '\\$&')));
    const after = await row(pg);
    const type = await pg.evaluate(() => state.filters.type);
    ok('B3 ' + w + '×' + h + ' the pick is worn in the window as a pill, Clear is there, the others stay', !!type && !after.some(x => x.t === 'Type') && after.some(x => x.t === '×') && after.some(x => x.t === 'Clear') && after.some(x => x.t === 'Maker'), type + ' ' + JSON.stringify(after));
    const showed = await tap(pg, '#rr-filter-panel > button', /Show/);
    const cards = await pg.$$eval('.browse-card', c => c.filter(x => x.getClientRects().length).length); await shot(pg, 'picked_' + w);
    ok('B4 ' + w + '×' + h + ' Show results: the window closes and the list holds that type only (' + n + ')', showed && !(await pg.$('#rr-filter-sheet')) && n > 0 && cards === n, 'cards ' + cards + ' of ' + n);
    ok('B5 ' + w + '×' + h + ' no page errors', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, pg } = await boot(443, 896, true);
    await catalog(pg); await openSheet(pg);
    const r = await row(pg); await shot(pg, 'catalog_443');
    ok('B6 the Master Catalog’s window: Maker, Scale, Era, Type at once, no second Filters button', ['Maker', 'Scale', 'Era'].every(w => r.some(x => x.t === w) || r.some(x => x.t === '×')) && r.some(x => x.t === 'Type') && !r.some(x => /Filters/.test(x.t)) && r.every(x => x.top && x.inX), JSON.stringify(r));
    await ctx.close();
  }
  {
    const { ctx, pg } = await boot(820, 1180, false);
    await collection(pg); const r = await row(pg);
    ok('B7 a tablet’s row on the page still folds behind its one Filters button', r.some(x => /Filters/.test(x.t)) && !r.some(x => x.t === 'Type'), JSON.stringify(r));
    await ctx.close();
  }
  {
    const { ctx, pg } = await boot(1400, 900, false);
    await collection(pg); const r = await row(pg);
    ok('B8 the computer: every chip in the row, no Filters button', WANT.every(w => r.some(x => x.t === w)) && !r.some(x => /Filters/.test(x.t)), JSON.stringify(r));
    await ctx.close();
  }
  {
    const css = fs.readFileSync(path.join(APP, 'app.css'), 'utf8');
    const bad = css.replace('#rr-filter-sheet #hierarchy-chip-row .ph-idle { display: inline-flex !important; }', '').replace('#rr-filter-sheet #hierarchy-chip-row #ph-filters-btn { display: none !important; }', '');
    if (bad.length > css.length - 100) throw new Error('planted offender no longer matches app.css — update the test');
    const { ctx, pg } = await boot(443, 896, true, bad);
    await collection(pg); await openSheet(pg); const r = await row(pg); await shot(pg, 'before_443');
    ok('P1 the new rule removed → a second Filters button and no Type (B1 red)', !good(r) && r.some(x => /Filters/.test(x.t)) && !r.some(x => x.t === 'Type'), JSON.stringify(r));
    await ctx.close();
  }
  {
    const css = fs.readFileSync(path.join(APP, 'app.css'), 'utf8');
    const bad = css.replace('#rr-filter-sheet #browse-search-wrap { flex: 0 0 auto !important; }', '');
    if (bad === css) throw new Error('planted offender P2 no longer matches app.css — update the test');
    const { ctx, pg } = await boot(896, 443, true, bad);
    await collection(pg); await openSheet(pg); const r = await row(pg);
    ok('P2 the search box free to grow → sideways the chips are pushed out of the window (B1 red)', !good(r) && r.some(x => x.t === 'Type' && !x.top), JSON.stringify(r));
    await ctx.close();
  }
  await browser.close();
  console.log((fail ? 'FAILED' : 'GREEN') + '  phone_filters_tests  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
