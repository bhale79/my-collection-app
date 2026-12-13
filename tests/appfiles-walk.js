// tests/appfiles-walk.js — the whole upgrade, in a real Chromium with the real offline helper (appfiles, 2026-12-12)
//
//   node tests/appfiles-walk.js           (browser tier: nightly and --all, never --fast; about 3–4 minutes)
//
// [stated] Brad 2026-12-12 16:02 CT "Yes" to PLAN_2026-12-12_PHONE_SPEED.md Part 2. The node suite
// (appfiles_tests.js) proves the pieces; this proves the PHONE's experience, from the SERVER's log —
// what was really downloaded — not from what appeared on screen:
//
//   0  BEFORE (control): two releases the old way (every stamp = the version) — the second open
//      downloads everything again. This is the 27-second open Brad timed.
//   1  a phone on today's release (the old way, the real live bytes of origin/main), offline helper installed
//   2  the release WITH appfiles lands: one last full download (the phone has no fingerprinted copies yet);
//      the new helper installs, the update card's Update now hands over, the page runs the new version
//   3  the NEXT release changes two files: only those two (+ the page, the version file and the helper)
//      come down — measured in bytes — and the helper copies the rest
//   4  after Update now: a reload asks the server for no script at all
//   5  offline: the app still opens, on the new version, with the QR maker saved bare
//   6  a rollback to the old way still loads and takes over
//
// Timings are at phone speed (CPU 4x slower; ~10 Mbps / 150 ms through ONE simulated radio at the server, shared by
// the page and the offline helper, as on a phone) and are printed, not judged — the byte counts are the verdict.
'use strict';
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');

let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { console.error('playwright is not installed here — skipping.'); process.exit(0); }
const CHROME = process.env.CHROME_PATH || undefined;
const S = require('./lib/stamps-lib');

const REPO = path.join(__dirname, '..');
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), 'appfiles-walk-'));
const N = parseInt(/const APP_VERSION = 'v0\.9\.(\d+)';/.exec(fs.readFileSync(path.join(REPO, 'app', 'version.js'), 'utf8'))[1], 10);

// ── the trees ────────────────────────────────────────────────────────────
function tree(name) { const d = path.join(WORK, name); fs.mkdirSync(d, { recursive: true }); return d; }
// The "old way" is PINNED to the last release before appfiles (v0.9.2222), not origin/main: once appfiles
// is live, origin/main is the new way, and a walk that read it would have nothing old to upgrade FROM
// (the independent review caught a first draft that then exited 0 — green, having run nothing).
// No history here → exit 2 (red = UNKNOWN), never a silent pass.
const PRE_APPFILES = '36e1bff1ec2ac8c2d7394b496af7cd4c11813432';
let OLD;
try {
  OLD = tree('old');
  execSync('git archive ' + PRE_APPFILES + ' app | tar -x -C ' + JSON.stringify(OLD), { cwd: REPO, stdio: ['ignore', 'ignore', 'pipe'] });
  OLD = path.join(OLD, 'app');
  if (fs.existsSync(path.join(OLD, 'version.js'))) { console.error('the pinned pre-appfiles commit has version.js — wrong pin'); process.exit(2); }
} catch (e) { console.error('UNKNOWN — git archive ' + PRE_APPFILES.slice(0, 8) + ' failed (this walk needs the repo history, e.g. a full clone): ' + e.message); process.exit(2); }
const OLD_N = parseInt(/const APP_VERSION = 'v0\.9\.(\d+)';/.exec(fs.readFileSync(path.join(OLD, 'config.js'), 'utf8'))[1], 10);
// the old way, one release later: every stamp + CACHE_NAME + APP_VERSION moved (exactly what a bump did)
function oldBump(src, n) {
  const d = path.join(tree('old' + n), 'app'); fs.cpSync(src, d, { recursive: true });
  const P = f => path.join(d, f);
  fs.writeFileSync(P('index.html'), fs.readFileSync(P('index.html'), 'utf8').replace(new RegExp('\\?v=' + OLD_N + '(?!\\d)', 'g'), '?v=' + n));
  fs.writeFileSync(P('sw.js'), fs.readFileSync(P('sw.js'), 'utf8').replace(/const CACHE_NAME = 'mca-v\d+';/, "const CACHE_NAME = 'mca-v" + (n + 10) + "';"));
  fs.writeFileSync(P('config.js'), fs.readFileSync(P('config.js'), 'utf8').replace(/const APP_VERSION = 'v0\.9\.\d+';/, "const APP_VERSION = 'v0.9." + n + "';"));
  return d;
}
function newTree(name, n, touch) {
  const d = path.join(tree(name), 'app'); fs.cpSync(path.join(REPO, 'app'), d, { recursive: true });
  (touch || []).forEach(f => fs.appendFileSync(path.join(d, f), '\n/* a change in release ' + n + ' */\n'));
  S.write(d, 'v0.9.' + n);
  const p = S.problems(d); if (p.length) throw new Error(name + ': ' + p.join('; '));
  return d;
}
const OLD2 = oldBump(OLD, OLD_N + 1);
const NEW1 = newTree('new1', OLD_N + 1);
const NEW2 = newTree('new2', OLD_N + 2, ['browse.js', 'app.css']);
const ROLL = oldBump(OLD, OLD_N + 3);   // a rollback ships the old bytes under the next number

// ── the server (GitHub Pages' header; every byte logged) ─────────────────
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.pdf': 'application/pdf' };
let CUR = OLD, LOG = [];
const server = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  let rel = decodeURIComponent(u).replace(/^\/app\/?/, '');
  if (!rel) rel = 'index.html';
  if (!/^\/app\//.test(u + '/')) { res.writeHead(404); return res.end(); }
  const file = path.join(CUR, rel);
  if (!file.startsWith(CUR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404, { 'cache-control': 'max-age=600' }); return res.end('nope'); }
  const body = fs.readFileSync(file);
  LOG.push({ url: req.url, rel, bytes: body.length });
  // ONE phone radio for everything — the page AND the offline helper (Chromium's own brake slows only the
  // page's requests, so it cannot time a release honestly): 150 ms to answer, then ~10 Mbps, one at a time.
  const start = Math.max(Date.now() + 150, RADIO_FREE);
  RADIO_FREE = start + body.length / 1250000 * 1000;
  setTimeout(() => {
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'max-age=600' });
    res.end(body);
  }, RADIO_FREE - Date.now());
});
let RADIO_FREE = 0;

let pass = 0, fail = 0;
const ok = (name, cond, detail) => { if (cond) { pass++; console.log('  PASS  ' + name + (detail ? '  (' + detail + ')' : '')); } else { fail++; console.log('  FAIL  ' + name + (detail ? '  — ' + detail : '')); } };
const MB = b => (b / 1048576).toFixed(2) + ' MB';
const sum = l => l.reduce((s, x) => s + x.bytes, 0);
const scripts = l => Array.from(new Set(l.filter(x => /\.(js|css)$/.test(x.rel) && x.rel !== 'sw.js').map(x => x.rel))).sort();

async function phone(ctx, page) {
  const c = await ctx.newCDPSession(page);
  await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });   // the signal is slowed at the server (one radio)
}
async function open(ctx, page, BASE) {
  const t0 = Date.now();
  await page.goto(BASE + '/app/', { waitUntil: 'load', timeout: 180000 });
  return (Date.now() - t0) / 1000;
}
// every page read has a time limit — a page caught mid-navigation, or a request queued behind the radio, must
// fail the step, never hang the walk
const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timed out after ' + ms / 1000 + ' s: ' + what)), ms))]);
const regState = page => within(page.evaluate(async () => {
  const r = await navigator.serviceWorker.getRegistration();
  const u = s => (s && s.scriptURL) || null;
  return { active: u(r && r.active), waiting: u(r && r.waiting), installing: u(r && r.installing), controller: u(navigator.serviceWorker.controller),
           caches: await caches.keys(), ver: (typeof APP_VERSION !== 'undefined') ? APP_VERSION : null };
}), 20000, 'reading the helper state').catch(e => ({ error: String(e.message) }));
// "the new helper is ready": waiting for Update now — or, on the sign-in screen, already handed over (index.html
// _rrOfferUpdate hands over at once there, since there is nothing on screen to lose; the waiting moment is too brief
// to catch at phone speed)
const readyFor = v => x => !!((x.waiting && x.waiting.indexOf('sw.js?v=' + v) > 0) || (x.active && x.active.indexOf('sw.js?v=' + v) > 0));
async function until(page, test, ms) {
  const end = Date.now() + (ms || 90000); let s;
  for (;;) { s = await regState(page); if (test(s) || Date.now() > end) return s; await page.waitForTimeout(500); }
}
// A reload the app itself interrupts (it hands over to a new helper and reloads on the sign-in screen) is
// not a failure of the walk: wait for whichever page lands. Anything else is still thrown.
async function safeReload(page) {
  try { await page.reload({ waitUntil: 'load', timeout: 90000 }); }
  catch (e) {
    if (!/ERR_ABORTED|detached|destroyed|interrupted/i.test(String(e && e.message))) throw e;
    await page.waitForLoadState('load', { timeout: 90000 }).catch(() => {});
  }
  await page.waitForTimeout(1500);
}
// press Update now the way the card does, and wait for the new page to land
async function updateNow(page) {
  const nav = page.waitForNavigation({ waitUntil: 'load', timeout: 60000 }).catch(() => null);
  await within(page.evaluate(() => { setTimeout(() => window._rrActivateUpdate && window._rrActivateUpdate(), 0); }), 20000, 'pressing Update now').catch(() => {});
  await nav; await page.waitForTimeout(1500);
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch(CHROME ? { executablePath: CHROME } : {});
  const blockOutside = ctx => ctx.route('**', r => r.request().url().startsWith(BASE) ? r.continue() : r.abort());
  const timings = {};
  try {
    // ── 0. BEFORE: the old way, release to release ──────────────────────
    console.log('0 — BEFORE (control): two releases the old way');
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); await blockOutside(ctx);
      const page = await ctx.newPage(); await phone(ctx, page);
      CUR = OLD; await open(ctx, page, BASE);
      await until(page, s => s.controller || s.active, 60000); await safeReload(page);
      await until(page, s => s.controller, 60000); await page.waitForTimeout(3000);
      CUR = OLD2; LOG = [];
      timings.oldOpen = await open(ctx, page, BASE);
      const pageLog = LOG.slice();
      await until(page, s => s.waiting, 120000);
      timings.oldBytesOpen = sum(pageLog); timings.oldBytesAll = sum(LOG);
      ok('0a the old way: the first open after a release downloads every script again', scripts(pageLog).length >= 100, scripts(pageLog).length + ' scripts, ' + MB(sum(pageLog)) + ', ' + timings.oldOpen.toFixed(1) + ' s');
      await ctx.close();
    }

    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); await blockOutside(ctx);
    const page = await ctx.newPage(); await phone(ctx, page);

    // ── 1. today's release, helper installed ─────────────────────────────
    console.log('1 — a phone on today\'s release (v0.9.' + OLD_N + ', the old way)');
    CUR = OLD; await open(ctx, page, BASE);
    let s = await until(page, x => x.controller || x.active, 60000);
    await safeReload(page); s = await until(page, x => x.controller, 60000);
    ok('1a the old helper controls the page', !!s.controller && /sw\.js\?v=/.test(s.controller), JSON.stringify(s.controller));
    await page.waitForTimeout(3000);

    // ── 2. the appfiles release lands ────────────────────────────────────
    console.log('2 — the release WITH appfiles (v0.9.' + (OLD_N + 1) + ')');
    CUR = NEW1; LOG = [];
    timings.transOpen = await open(ctx, page, BASE);
    const transPage = LOG.slice();
    const t2 = Date.now();
    s = await until(page, readyFor(OLD_N + 1), 300000);   // the one-time switch-over: ~20 MB through one phone radio
    timings.transInstall = (Date.now() - t2) / 1000;
    ok('2a the page opened on the new release (one last full download, expected)', scripts(transPage).length >= 100, scripts(transPage).length + ' scripts, ' + MB(sum(transPage)) + ', ' + timings.transOpen.toFixed(1) + ' s');
    ok('2b the new helper installed (waiting for Update now, or handed over at once on the sign-in screen)', readyFor(OLD_N + 1)(s), JSON.stringify([s.waiting, s.active]));
    await updateNow(page);
    s = await until(page, x => x.controller && x.controller.indexOf('v=' + (OLD_N + 1)) > 0, 30000);
    ok('2c after Update now the new helper runs the page, on the new version',
       !!s.controller && s.controller.indexOf('sw.js?v=' + (OLD_N + 1)) > 0 && s.ver === 'v0.9.' + (OLD_N + 1), JSON.stringify([s.controller, s.ver]));
    ok('2d the old saved set is gone (one saved set, the new one)', s.caches.length === 1 && s.caches[0] === 'mca-v' + (OLD_N + 11), JSON.stringify(s.caches));
    await page.waitForTimeout(3000);

    // ── 3. the NEXT release changes two files ────────────────────────────
    console.log('3 — the next release (v0.9.' + (OLD_N + 2) + ') changes browse.js and app.css');
    CUR = NEW2; LOG = [];
    timings.newOpen = await open(ctx, page, BASE);
    const newPage = LOG.slice();
    s = await until(page, readyFor(OLD_N + 2), 180000);
    await page.waitForTimeout(3000);
    const all3 = LOG.slice();
    timings.newBytesOpen = sum(newPage); timings.newBytesAll = sum(all3);
    const allowed = ['app.css', 'browse.js', 'version.js'];
    ok('3a the open downloads ONLY the changed files and the version file',
       scripts(newPage).every(f => allowed.indexOf(f) >= 0) && scripts(newPage).length === 3, scripts(newPage).join(', '));
    // what may come down in a release: the changed files, the page, the version file, the helper, the manifest —
    // and the pictures the open refreshes in the background (that happens on EVERY open, release or not)
    const expect = new Set(allowed.concat(['index.html', 'sw.js', 'manifest.json']));
    const extra = Array.from(new Set(all3.map(x => x.rel))).filter(f => !expect.has(f) && !/\.(png|jpe?g|gif|svg)$/.test(f));
    ok('3b the whole release — open + the helper\'s install — downloads nothing else (' + MB(timings.newBytesAll) + ', was ' + MB(timings.oldBytesAll) + ')',
       extra.length === 0 && timings.newBytesAll < 2.5 * 1048576, extra.join(', ') || Array.from(new Set(all3.map(x => x.rel + ' ' + Math.round(x.bytes / 1024) + 'KB'))).join(', '));
    ok('3c the helper\'s install downloaded no unchanged script', scripts(all3).every(f => allowed.indexOf(f) >= 0), scripts(all3).join(', '));
    ok('3d the new helper is ready (waiting for Update now, or handed over on the sign-in screen), as before', readyFor(OLD_N + 2)(s), JSON.stringify([s.waiting, s.active]));

    // ── 4. after Update now: nothing from the server ─────────────────────
    console.log('4 — after Update now');
    await updateNow(page);
    s = await until(page, x => x.controller && x.controller.indexOf('v=' + (OLD_N + 2)) > 0, 30000);
    ok('4a the page runs v0.9.' + (OLD_N + 2) + ' under its own helper', s.ver === 'v0.9.' + (OLD_N + 2) && s.controller.indexOf('sw.js?v=' + (OLD_N + 2)) > 0, JSON.stringify([s.ver, s.controller]));
    LOG = [];
    const tReload = Date.now(); await safeReload(page); timings.warmOpen = (Date.now() - tReload - 1500) / 1000;
    ok('4b a normal open asks the server for no script at all (only the page itself)', scripts(LOG).length === 0, scripts(LOG).join(', ') || 'none');
    const hasChange = await within(page.evaluate(() => fetch('./browse.js?v=' + (document.querySelector('script[src^="./browse.js"]').src.split('v=')[1])).then(r => r.text()).then(t => /a change in release/.test(t))), 60000, 'reading browse.js').catch(e => 'ERR ' + e.message);
    ok('4c the changed file the page runs IS the new one', hasChange === true, String(hasChange));

    // ── 5. offline ───────────────────────────────────────────────────────
    console.log('5 — offline');
    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'load' }).catch(() => {});
    const off = await within(page.evaluate(async () => ({ ver: typeof APP_VERSION !== 'undefined' ? APP_VERSION : null,
      booted: typeof window.showPage === 'function', qr: !!(await caches.match('./vendor/qrcode-generator-2.0.4.js')) })), 20000, 'reading offline').catch(e => ({ error: e.message }));
    ok('5a with no signal the app still opens, on the new version', off.ver === 'v0.9.' + (OLD_N + 2) && off.booted, JSON.stringify(off));
    ok('5b the QR maker is saved under the address it is asked for (bare)', off.qr === true);
    await ctx.setOffline(false);

    // ── 6. a rollback to the old way ─────────────────────────────────────
    console.log('6 — a rollback to the old way (v0.9.' + (OLD_N + 3) + ' = the old bytes)');
    CUR = ROLL; LOG = [];
    await open(ctx, page, BASE);
    s = await until(page, readyFor(OLD_N + 3), 300000);
    ok('6a the old helper installs over the new one (waiting, or handed over on the sign-in screen)', readyFor(OLD_N + 3)(s), JSON.stringify([s.waiting, s.active]));
    await updateNow(page);
    s = await until(page, x => x.controller && x.controller.indexOf('v=' + (OLD_N + 3)) > 0, 30000);
    const back = await within(page.evaluate(() => ({ ver: typeof APP_VERSION !== 'undefined' ? APP_VERSION : null, booted: typeof window.showPage === 'function' })), 20000, 'reading the rolled-back page').catch(e => ({ error: e.message }));
    ok('6b after Update now the rolled-back app runs, on the old way', back.ver === 'v0.9.' + (OLD_N + 3) && back.booted && s.caches.length === 1, JSON.stringify([back, s.caches]));
    await ctx.close();
  } catch (e) {
    fail++; console.log('  FAIL  the walk stopped: ' + (e && e.stack || e));
  }
  await browser.close(); server.close();
  console.log('\nAT PHONE SPEED (printed, not judged):');
  console.log('  the old way, first open after a release: ' + (timings.oldOpen || 0).toFixed(1) + ' s, ' + MB(timings.oldBytesOpen || 0) + ' (the whole release: ' + MB(timings.oldBytesAll || 0) + ')');
  console.log('  appfiles, first open after a release:    ' + (timings.newOpen || 0).toFixed(1) + ' s, ' + MB(timings.newBytesOpen || 0) + ' (the whole release: ' + MB(timings.newBytesAll || 0) + ')');
  console.log('  the one-time switch-over release:        ' + (timings.transOpen || 0).toFixed(1) + ' s to open, the helper ready ' + (timings.transInstall || 0).toFixed(1) + ' s later');
  console.log('  a normal open after Update now:          ' + (timings.warmOpen || 0).toFixed(1) + ' s');
  try { fs.rmSync(WORK, { recursive: true, force: true }); } catch (e) {}
  console.log('\nappfiles-walk: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
