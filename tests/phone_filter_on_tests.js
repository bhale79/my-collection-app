#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════════════
// A PHONE SAYS WHEN A FILTER IS ON — 2026-12-26 (filteron)
//
// Brad's phone, My Collection with Type: Steam: three trains on screen, "226
// items" above them, and a Filters button that looked the same as with nothing
// set. Now the button names what is on ("Filters: Steam +1"), an × beside it
// clears it all, and the title reads "3 of 226 items".
//
//   B  the real app in Chromium at 443, 360 and sideways, real taps: nothing on →
//      plain; one, two, a search; × → everything back; Imported / Needs details
//      cleared too; a dashboard card's title kept; My Sets; the Master Catalog;
//      nothing off the side of the screen; the computer unchanged.
//   P  each rule broken on purpose → red.
// ═════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  phone_filter_on_tests needs playwright: ' + e.message); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
const { SEED } = require('./lib/guide-fixture');
const SHOTS = process.env.RR_SHOTS || '';
let pass = 0, fail = 0;
function ok(n, cond, extra) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (extra || ''))); cond ? pass++ : fail++; }
const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36';

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  let browser;
  try { browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {}); }
  catch (e) { console.log('FAILED  —  Chromium would not start: ' + e.message.split('\n')[0]); process.exit(1); }

  async function boot(w, h, phone, js) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: !!phone, hasTouch: !!phone, userAgent: phone ? UA : undefined });
    await ctx.addInitScript(() => { try { localStorage.setItem('lv_welcome_seen', '1'); localStorage.setItem('lv_onboarded', '1'); } catch (e) {} });
    const pg = await ctx.newPage();
    const errs = []; pg.on('pageerror', e => errs.push(e.message.slice(0, 140)));
    await ctx.route('**', r => {
      const u = r.request().url();
      if (!/^(file|data|about|blob):/.test(u)) return r.abort();
      if (js && u.split('?')[0].split('/').pop() === 'browse.js') return r.fulfill({ body: js, contentType: 'application/javascript' });
      return r.continue();
    });
    await pg.goto('file://' + path.join(APP, 'index.html'));
    await pg.waitForTimeout(2200);
    await pg.evaluate(SEED); await pg.waitForTimeout(300);
    await pg.evaluate(() => {
      const ob = document.getElementById('offline-banner'); if (ob) ob.style.display = 'none';
      Object.values(state.personalData).forEach((p, i) => { if (i < 2) p.importBatch = 'b1'; });
      showPage('browse', document.getElementById('mnav-collection')); filterOwned();
    });
    await pg.waitForTimeout(700);
    return { ctx, pg, errs };
  }
  const look = pg => pg.evaluate(() => {
    const b = document.getElementById('rr-filter-btn'), x = document.getElementById('rr-filter-clear');
    const onTop = el => { if (!el) return false; const q = el.getBoundingClientRect(), t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !!t && (t === el || el.contains(t)) && q.left >= 0 && q.right <= innerWidth + 0.5; };
    const add = document.querySelector('#page-browse > .page-title .qa-tr-actions');
    const vis = el => !!(el && el.getClientRects().length);
    return { btn: b ? b.textContent.trim() : null, blue: b ? getComputedStyle(b).backgroundColor : '', ink: b ? [...b.querySelectorAll('span')].map(e => getComputedStyle(e).color).join() : '', btnTop: onTop(b), x: !!x, xTop: onTop(x), xW: x ? Math.round(x.getBoundingClientRect().width) : 0, xH: x ? Math.round(x.getBoundingClientRect().height) : 0,
      title: (document.querySelector('#page-browse > .page-title > span').innerText || '').replace(/\s+/g, ' ').trim(),
      addIn: !add || !vis(add) || add.getBoundingClientRect().right <= innerWidth + 0.5, side: document.documentElement.scrollWidth <= innerWidth,
      cards: [...document.querySelectorAll('.browse-card')].filter(vis).length };
  });
  const tap = async (pg, sel, re) => { for (const b of await pg.$$(sel)) { if (await b.isVisible() && re.test((await b.textContent()).trim())) { await b.tap(); await pg.waitForTimeout(400); return true; } } return false; };
  const shot = async (pg, n) => { if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  const pickType = async (pg, re) => { await tap(pg, '#rr-filter-btn', /Filters/); await tap(pg, '#rr-filter-sheet #hierarchy-chips button', /^Type/); await tap(pg, '#ph-picker-overlay button', re); await tap(pg, '#rr-filter-panel > button', /Show/); };
  const BLUE = 'rgb(31, 99, 145)';
  const plain = r => r.btn === 'Filters' && !r.x && r.blue !== BLUE && /^MY COLLECTION LIST 4 items$/i.test(r.title) && r.cards === 4;
  const steam = r => /^Filters: Steam( Engine| Locomotive)?$/.test(r.btn) && r.blue === BLUE && r.ink === 'rgb(255, 255, 255)' && r.btnTop && r.xTop && r.xW >= 44 && r.xH >= 38 && /^MY COLLECTION LIST 1 of 4 items$/i.test(r.title) && r.cards === 1 && r.addIn && r.side;
  const J = JSON.stringify;

  for (const [w, h] of [[443, 896], [360, 693], [896, 443]]) {
    const t = ' ' + w + '×' + h + ' ';
    const { ctx, pg, errs } = await boot(w, h, true);
    let r = await look(pg);
    ok('B1' + t + 'nothing on: a plain Filters button, no ×, "4 items"', plain(r), J(r));
    await pickType(pg, /^Steam.*\(\d+\)/); r = await look(pg); await shot(pg, 'on_' + w);
    ok('B2' + t + 'Steam: the button says so, white on blue, × beside it on screen, "1 of 4 items", nothing off the side', steam(r), J(r));
    await pg.evaluate(() => { state.filters.imported = 'imported'; renderBrowse(); _renderHierarchyChips(); });
    r = await look(pg); await shot(pg, 'two_' + w);
    ok('B3' + t + 'a second one: "Filters: Steam +1", still on screen', /^Filters: Steam.* \+1$/.test(r.btn) && r.ink === 'rgb(255, 255, 255),rgb(255, 255, 255)' && r.btnTop && r.xTop && r.addIn && r.side, J(r));
    await pg.tap('#rr-filter-clear'); await pg.waitForTimeout(700); r = await look(pg);
    const f = await pg.evaluate(() => ({ t: state.filters.type, i: state.filters.imported, o: state.filters.owned }));
    ok('B4' + t + '× : all of it off (Imported too), the four back, still My Collection', plain(r) && !f.t && !f.i && f.o, J([r, f]));
    await tap(pg, '#rr-filter-btn', /Filters/);
    await pg.fill('#browse-search', 'maine'); await pg.waitForTimeout(500);
    await tap(pg, '#rr-filter-panel > button', /Show/); r = await look(pg); await shot(pg, 'search_' + w);
    ok('B5' + t + 'a search counts as on: the button shows the words', r.btn === 'Filters: “maine”' && r.x && /1 (of|shown)/.test(r.title) && r.cards === 1, J(r));
    await pg.tap('#rr-filter-clear'); await pg.waitForTimeout(700); r = await look(pg);
    const q = await pg.evaluate(() => document.getElementById('browse-search').value + state.filters.search);
    ok('B6' + t + '× clears the search box too', plain(r) && q === '', J([r, q]));
    ok('B7' + t + 'no page errors', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, pg } = await boot(443, 896, true);
    await pg.evaluate(() => rrCollGroupOpen('Engines')); await pg.waitForTimeout(500); let r = await look(pg);
    ok('B8 a dashboard card keeps its own title ("Engines · 2 of 4 items") and the button names it', /Engines · 2 of 4 items$/i.test(r.title) && r.btn === 'Filters: Engines' && r.x, J(r));
    await pg.evaluate(() => { _clearHierarchyFilters(); state.filters.needsDetails = 'needs'; renderBrowse(); _renderHierarchyChips(); }); await pg.waitForTimeout(300);
    r = await look(pg);
    await pg.tap('#rr-filter-clear'); await pg.waitForTimeout(500); const r2 = await look(pg);
    ok('B9 Needs details: named, and × clears it', r.btn === 'Filters: Needs details' && plain(r2), J([r, r2]));
    await pg.evaluate(() => { state.filters.search = 'a very long search for a chesapeake and ohio hopper'; document.getElementById('browse-search').value = state.filters.search; renderBrowse(); }); await pg.waitForTimeout(300);
    r = await look(pg); await shot(pg, 'long_443');
    ok('B10 long words are cut short: button, × and Add all stay on screen', r.btnTop && r.xTop && r.addIn && r.side, J(r));
    await pg.tap('#rr-filter-clear'); await pg.waitForTimeout(600);
    await pg.evaluate(() => { resetFilters(); _setHierarchyChoice('manufacturer', 'lionel'); }); await pg.waitForTimeout(700);
    r = await look(pg); await shot(pg, 'catalog_on_443');
    ok('B11 the Master Catalog: the button names the maker, no collection count in the title', /^Filters: Lionel/.test(r.btn) && r.x && r.btnTop && r.xTop && !/ of | shown/.test(r.title), J(r));
    await ctx.close();
  }
  {
    const { ctx, pg } = await boot(1400, 900, false);
    await pg.evaluate(() => { _setHierarchyChoice('type', 'Steam'); }); await pg.waitForTimeout(500);
    const r = await look(pg);
    ok('B12 the computer: no Filters button, the title as it was', r.btn === null && !r.x && /4 items$/.test(r.title) && !/ of /.test(r.title), J(r));
    await ctx.close();
  }
  const src = fs.readFileSync(path.join(APP, 'browse.js'), 'utf8');
  const plant = (a, b) => { if (src.split(a).length !== 2) throw new Error('planted offender no longer matches browse.js: ' + a); return src.replace(a, b); };
  for (const [n, js, bad] of [
    ['P1 the chip row stops telling the button → B2 red', plant('window._rrFiltersOn = _onWords;', ''), async pg => { await pickType(pg, /^Steam.*\(\d+\)/); return !steam(await look(pg)); }],
    ['P2 the title goes back to the whole number → B2 red', plant("d.n.toLocaleString() + ' of '", "''"), async pg => { await pickType(pg, /^Steam.*\(\d+\)/); return !steam(await look(pg)); }],
    ['P3 Clear leaves Imported on, as it used to → B4 red', plant("state.filters.imported = ''; state.filters.needsDetails = ''; } catch (eOM)", '} catch (eOM)'), async pg => { await pg.evaluate(() => { state.filters.imported = 'imported'; renderBrowse(); _renderHierarchyChips(); }); await pg.tap('#rr-filter-clear'); await pg.waitForTimeout(600); return !plain(await look(pg)); }],
  ]) {
    const { ctx, pg } = await boot(443, 896, true, js);
    ok(n, await bad(pg)); await ctx.close();
  }
  await browser.close();
  console.log((fail ? 'FAILED' : 'GREEN') + '  phone_filter_on_tests  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
