#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// THE PHOTO STRIP'S DIRECTION BUTTON — tickerdir, 2026-12-20   (real Chromium, the REAL app)
//
// Customer Paul Harris: with the right-side view as the main picture, a steam
// engine "was running backwards in the scrolling … it would make more sense to
// scroll from left to right". [stated] Brad 2026-12-20 22:07 CT "Direction button".
//
//   A  never chosen: the strip moves LEFT TO RIGHT, the button shows →
//   B  the button flips it: right to left, ←, saved as an account setting,
//      and the strip stays where it was on screen (no jump)
//   C  a refill and a rebuild keep the chosen direction; a saved "rtl" starts rtl
//   D  the speed arrows still work in both directions
//   W  the button's words live in config.js only
//   P  planted offenders: the CSS rule removed, the position-keeping removed,
//      the save removed — each turns its check red
// ═════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  ticker_direction_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
const SRC = f => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail))); cond ? pass++ : fail++; }
function plant(src, from, to, label) {
  if (src.indexOf(from) < 0) throw new Error('planted offender "' + label + '" no longer matches the source — update the test');
  return src.split(from).join(to);
}
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

async function run(browser, planted, savedDir) {
  const pg = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    const clean = u.split('?')[0];
    const name = Object.keys(planted || {}).find(k => clean.endsWith('/' + k));
    if (name) return r.fulfill({ body: planted[name], contentType: name.endsWith('.css') ? 'text/css' : 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(900);
  await pg.evaluate(({ PNG, savedDir }) => {
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    const fids = {}, pds = {};
    for (let i = 1; i <= 8; i++) {
      pds['inv' + i] = { inventoryId: 'inv' + i, itemNum: '646' + i, variation: '', owned: true, photoItem: 'https://drive.google.com/drive/folders/f' + i, era: 'pw', condition: '7', hasBox: 'Yes' };
      fids['inv' + i] = 'fid' + i;
      _thumbLinkCache['fid' + i] = PNG;
      try { _rrBankMiss['fid' + i] = 1; } catch (e) {}
    }
    localStorage.setItem('lv_thumb_fids', JSON.stringify(fids)); window._thumbFidCache = null;
    state.personalData = pds;
    state.masterData = Object.values(pds).map(p => ({ itemNum: p.itemNum, variation: '', description: 'Boxcar ' + p.itemNum, _era: 'pw', manufacturer: 'Lionel', itemType: 'Boxcar', roadName: 'GN' }));
    try { if (typeof _rebuildMasterIndex === 'function') _rebuildMasterIndex(); } catch (e) {}
    localStorage.setItem('lv_dash_ticker', '1');
    localStorage.setItem('lv_dash_ticker_speed', '5');   // 3× — motion that a short wait can see
    if (savedDir) localStorage.setItem('lv_dash_ticker_dir', savedDir); else localStorage.removeItem('lv_dash_ticker_dir');
    window.__pushed = [];
    window.rrPrefsQueuePush = function (k) { window.__pushed.push(k); };
    try { showPage('dashboard'); } catch (e) {}
    buildDashboard();
  }, { PNG, savedDir });
  await pg.waitForTimeout(1800);
  return { pg, errs };
}
// where the strip is (px) — read twice, so the drift direction shows
async function drift(pg, ms) {
  return pg.evaluate(async (ms) => {
    const t = document.getElementById('rr-ticker-track');
    const x = () => new DOMMatrixReadOnly(getComputedStyle(t).transform).m41;
    const a = x(); await new Promise(r => setTimeout(r, ms)); const b = x();
    return { a, b, d: b - a };
  }, ms);
}
async function look(pg) {
  return pg.evaluate(() => {
    const t = document.getElementById('rr-ticker-track'), b = document.getElementById('rr-ticker-dir');
    return {
      track: !!t, cells: t ? t.querySelectorAll('[data-tk]').length : 0,
      ltr: t ? t.classList.contains('rr-ticker-ltr') : null,
      animDir: t ? getComputedStyle(t).animationDirection : null,
      icon: b ? b.textContent : null, title: b ? b.title : null, aria: b ? b.getAttribute('aria-label') : null,
      saved: localStorage.getItem('lv_dash_ticker_dir'), stamp: localStorage.getItem('lv_dash_ticker_dir__at'),
      pushed: (window.__pushed || []).slice(), W: window.RR_TICKER_DIR,
      speedBtns: !!document.getElementById('rr-ticker-faster') && !!document.getElementById('rr-ticker-slower'),
    };
  });
}
// one click on the button; where the strip was just before and just after
async function flip(pg) {
  return pg.evaluate(async () => {
    const t = document.getElementById('rr-ticker-track');
    const x = () => new DOMMatrixReadOnly(getComputedStyle(t).transform).m41;
    const before = x();
    document.getElementById('rr-ticker-dir').click();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const after = x();
    return { before, after, jump: Math.abs(after - before) };
  });
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';   // the house browser path (browser_launch_path_tests A2)
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});

  // ── A + B + D: never chosen, then the button ──
  const R = await run(browser);
  const L0 = await look(R.pg);
  T('setup  the strip is drawn with its pictures, no page errors', L0.track && L0.cells >= 8 && R.errs.length === 0, { L0, errs: R.errs });
  console.log('== A · never chosen: left to right ==');
  T('A1  the track carries the left-to-right class and plays the loop in reverse', L0.ltr === true && L0.animDir === 'reverse', L0);
  const d0 = await drift(R.pg, 900);
  T('A2  the pictures really move LEFT TO RIGHT (x grows)', d0.d > 2, d0);
  T('A3  the button shows → with the config words', L0.icon === L0.W.ltr.icon && L0.title === L0.W.ltr.title && L0.aria === L0.W.ltr.aria, L0);
  T('A4  nothing was saved just by looking', L0.saved === null, L0.saved);
  console.log('== B · the button flips it ==');
  const F1 = await flip(R.pg);
  const L1 = await look(R.pg);
  T('B1  right to left: the class is gone, the loop plays forwards', L1.ltr === false && L1.animDir === 'normal', L1);
  const d1 = await drift(R.pg, 900);
  T('B2  the pictures really move RIGHT TO LEFT (x shrinks)', d1.d < -2, d1);
  T('B3  the button shows ← with the config words', L1.icon === L1.W.rtl.icon && L1.title === L1.W.rtl.title, L1);
  T('B4  saved as an account setting (value, stamp, pushed to the account)', L1.saved === 'rtl' && !!L1.stamp && L1.stamp !== '0' && L1.pushed.indexOf('lv_dash_ticker_dir') >= 0, L1);
  T('B5  the strip stays where it was on screen — no jump', F1.jump < 12, F1);
  const F2 = await flip(R.pg);
  const L2 = await look(R.pg);
  const d2 = await drift(R.pg, 900);
  T('B6  a second click: back to left to right, saved, no jump', L2.ltr === true && L2.saved === 'ltr' && d2.d > 2 && F2.jump < 12, { L2, F2, d2 });
  console.log('== D · the speed arrows ==');
  const sp = await R.pg.evaluate(async () => {
    const t = document.getElementById('rr-ticker-track');
    const before = t.style.getPropertyValue('--rr-ticker-dur');
    _tickerSpeedStep(-1);
    return { before, after: t.style.getPropertyValue('--rr-ticker-dur'), ltr: t.classList.contains('rr-ticker-ltr') };
  });
  const d3 = await drift(R.pg, 900);
  T('D1  a speed arrow changes the speed and keeps the direction', L2.speedBtns && sp.before !== sp.after && sp.ltr && d3.d > 0, { sp, d3 });
  console.log('== C · a refill and a rebuild keep it ==');
  await R.pg.evaluate(async () => { _tickerDirToggle(); await window._tickerFill(); });   // → rtl, then a fresh fill
  const L3 = await look(R.pg);
  T('C1  a refill keeps right to left', L3.ltr === false && L3.icon === L3.W.rtl.icon, L3);
  await R.pg.evaluate(() => { const h = document.getElementById('dash-ticker-host'); if (h) h.innerHTML = ''; buildDashboard(); });
  await R.pg.waitForTimeout(1500);
  const L4 = await look(R.pg);
  T('C2  a fresh strip keeps right to left', L4.track && L4.ltr === false && L4.icon === L4.W.rtl.icon, L4);
  await R.pg.close();
  const S = await run(browser, null, 'rtl');
  const L5 = await look(S.pg);
  const d5 = await drift(S.pg, 900);
  T('C3  a saved "rtl" (from another device) starts right to left', L5.ltr === false && d5.d < -2 && S.errs.length === 0, { L5, d5 });
  await S.pg.close();

  console.log('== W · the words live in config.js only ==');
  const quoted = /['"`]Photos move (left to right|right to left)/;
  const codeOnly = (src) => src.split('\n').map(l => l.replace(/^\s*\/\/.*$/, '')).join('\n');
  const strays = fs.readdirSync(APP).filter(f => f.endsWith('.js') && f !== 'config.js').filter(f => quoted.test(codeOnly(SRC(f))));
  T('W1  no other app file types the button\'s words', strays.length === 0, strays);
  T('W2  (planted) the words typed into dashboard.js would be caught', quoted.test(codeOnly(SRC('dashboard.js') + "\nvar x = 'Photos move left to right';")), '');

  console.log('== P · planted offenders ==');
  {
    const css = plant(SRC('app.css'), '.rr-ticker-track.rr-ticker-ltr { animation-direction: reverse; }', '', 'the ltr rule');
    const P = await run(browser, { 'app.css': css });
    const d = await drift(P.pg, 900);
    T('P1  without the CSS rule the strip does not move left to right (A2 turns red)', !(d.d > 2), d);
    await P.pg.close();
  }
  {
    const js = plant(SRC('dashboard.js'), 'if (half > 0) pos = Math.min(1, Math.max(0, -m.m41 / half));', 'if (half > 0) pos = null;', 'position keeping');
    const P = await run(browser, { 'dashboard.js': js });
    await P.pg.waitForTimeout(2500);   // far enough from the loop's start that a restart shows
    const F = await flip(P.pg);
    T('P2  without the position keeping the strip jumps on a flip (B5 turns red)', F.jump >= 12, F);
    await P.pg.close();
  }
  {
    const js = plant(SRC('dashboard.js'), "try { _prefSet(D.key, _tickerDir() === 'ltr' ? 'rtl' : 'ltr'); } catch (e) {}", '', 'the save');
    const P = await run(browser, { 'dashboard.js': js });
    await flip(P.pg);
    const L = await look(P.pg);
    T('P3  without the save the click does nothing (B1/B4 turn red)', !(L.ltr === false && L.saved === 'rtl'), L);
    await P.pg.close();
  }
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILED'); process.exit(1); }
  console.log('ALL PASS');
})().catch(e => { console.log('FAILED  —  ' + e.message); process.exit(1); });
