// Does a page load actually reach the server?
//
//   node tests/sw-nav-cache.js
//
// Not part of `npm test` — it drives a real Chromium and takes about a minute.
// Run it whenever app/sw.js changes. The node suite's §210 is the cheap guard
// that runs on every push; this is the one that proves the guard is guarding
// the right thing.
//
// ── why this file exists ────────────────────────────────────────────────────
// v0.9.1259 made navigations network-first, to fix "I reset twice and it still
// looks the same." It was verified against a local static server. That server
// sent no caching headers, and GitHub Pages sends `cache-control: max-age=600`.
//
// With that header present the fix did almost nothing, because a re-fetch
// inside a service worker inherits the cache MODE of the request it was handed,
// and a navigation's mode is "default" — which permits the browser's own disk
// cache to answer without a round trip. Measured: a typed URL, a bookmark, a
// home-screen launch, the landing page's hop into /app/, and an in-page
// `location.href =` all got the previous build, and the server was never asked.
// The stale index.html then re-registered the OLD sw.js, so the update did not
// arrive late — it never began.
//
// So this harness sends the real header, and asserts on the SERVER LOG rather
// than on what appeared on screen. "The page looked right" is not the question.
//
// Each scenario gets its own fresh browser profile. The first draft shared one
// and quietly lied: the Refresh scenario pulled the new build into the HTTP
// cache, and the next scenario read it from disk and looked like a pass.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) {
  console.error('playwright is not installed here — skipping.\n' +
                'This test needs a browser; the node suite’s §210 does not.');
  process.exit(0);
}

// Chromium is preinstalled in the dev container. Do not run `playwright
// install` — PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD is set for a reason.
const CHROME = process.env.CHROME_PATH || '/opt/pw-browsers/chromium';

const REPO = path.join(__dirname, '..');
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'sw-nav-'));
const APP = path.join(ROOT, 'app');
fs.cpSync(path.join(REPO, 'app'), APP, { recursive: true });

// The app under test is the real one; only a build marker is injected, so the
// question "which build is this page" has an answer that does not depend on
// reading the app's own version banner (which is itself cache-sensitive).
const INDEX = path.join(APP, 'index.html');
const ORIGINAL = fs.readFileSync(INDEX, 'utf8');
// appfiles (2026-12-12): the script stamps are per-file fingerprints now, so a
// release no longer moves them all — it moves the version: sw.js's registration
// and version.js's stamp. A "deploy" here moves exactly those (as a real one does).
const STAMP = (ORIGINAL.match(/register\('\.\/sw\.js\?v=(\d+)'\)/) || [])[1];
if (!STAMP) { console.error('could not find sw.js?v=<version> in app/index.html'); process.exit(2); }

function setBuild(marker, stamp) {
  let h = ORIGINAL.split("sw.js?v=" + STAMP + "'").join("sw.js?v=" + stamp + "'")
                  .split('./version.js?v=' + STAMP + '"').join('./version.js?v=' + stamp + '"');
  h = h.replace('<head>', '<head>\n<meta name="build-marker" content="' + marker + '">');
  fs.writeFileSync(INDEX, h);
}

// The landing page hop, the way the real root page does it.
fs.writeFileSync(path.join(ROOT, 'index.html'),
  '<!doctype html><meta charset=utf-8><title>landing</title>' +
  '<script>location.replace("/app/");</script>');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif' };
let log = [];
// swnavtest (2026-12-06): a slow server for the page itself, to prove the reads
// wait for the page to land. The nightly box is slow under load; this makes it
// slow on purpose, every run.
let PAGE_DELAY = 0;
const server = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  log.push(u);
  if (PAGE_DELAY && (u === '/app/' || u === '/app/index.html')) {
    const ms = PAGE_DELAY;
    return setTimeout(() => { serve(u, res); }, ms);
  }
  serve(u, res);
});
function serve(u, res) {
  let file = path.join(ROOT, decodeURIComponent(u));
  if (u.endsWith('/')) file = path.join(file, 'index.html');
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404, { 'cache-control': 'max-age=600' }); return res.end('nope');
  }
  res.writeHead(200, {
    'content-type': TYPES[path.extname(file)] || 'application/octet-stream',
    // The one header that made the earlier verification worthless.
    'cache-control': 'max-age=600',
  });
  res.end(fs.readFileSync(file));
}

let BASE = '';
const results = [];
let PLANTING = false;   // a planted run's own line is a measurement, not a verdict
function say(pass, name, detail) {
  results.push({ name, pass });
  console.log((PLANTING ? '  plant ' : pass ? '  PASS  ' : '  FAIL  ') + name.padEnd(44) + ' ' + detail);
}
const readMarker = p => p.evaluate(() =>
  (document.querySelector('meta[name=build-marker]') || {}).content || '(none)');

// swnavtest (2026-12-06, ISSUES I-2026-12-01-01): read the marker only once the
// page has LANDED. The nightly's "in-page location assignment" read it after a
// fixed 1.4 s and, on the slow nightly box, hit the page mid-navigation
// ("Execution context was destroyed") — red on 2026-12-01, 03, 05 and 06, green
// alone. A navigation can also be followed by the app's own reload when the
// new worker takes over, so a read that lands in the middle of one waits for
// the page to load again and reads once more. 15 s with nothing settled = FAIL.
async function readSettled(p, ms) {
  const end = Date.now() + (ms || 15000);
  for (;;) {
    try {
      await p.waitForLoadState('load', { timeout: Math.max(1000, end - Date.now()) });
      return await readMarker(p);
    } catch (e) {
      const moving = /Execution context was destroyed|navigat|Cannot find context/i.test(String(e && e.message));
      if (!moving || Date.now() > end) return '(never settled: ' + String(e && e.message).slice(0, 60) + ')';
      await p.waitForTimeout(250);
    }
  }
}

// An in-page `location.href = location.href`, then wait for THAT navigation to
// land (the click leaves the evaluate first, so the evaluate itself is never torn
// down mid-call). oldWay = the shape that went red: a fixed 1.4 s, then read.
async function assignAndRead(page, oldWay) {
  if (oldWay) {
    await page.evaluate(() => { setTimeout(() => { location.href = location.href; }, 0); });
    await page.waitForTimeout(1400);
    const got = await Promise.race([
      readMarker(page).catch(e => '(read failed: ' + String(e.message).slice(0, 50) + ')'),
      new Promise(r => setTimeout(() => r('(read hung)'), 8000)),
    ]);
    await readSettled(page);   // let the page land before it is closed, so nothing is torn down mid-flight
    return got;
  }
  const landed = page.waitForEvent('framenavigated', { predicate: f => f === page.mainFrame(), timeout: 15000 })
    .then(() => true, () => false);
  await page.evaluate(() => { setTimeout(() => { location.href = location.href; }, 0); });
  if (!(await landed)) return '(the navigation never started)';
  return readSettled(page);
}

async function fresh(tag) {
  const dir = path.join(ROOT, 'profile-' + tag.replace(/\W+/g, '_'));
  fs.rmSync(dir, { recursive: true, force: true });
  return chromium.launchPersistentContext(dir,
    { executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
}

// Warm on build A until the worker is in charge, deploy build B, then run one
// entry path and see what it gets.
async function scenario(name, run) {
  const ctx = await fresh(name);
  try {
    setBuild('A', STAMP);
    const warm = await ctx.newPage(); warm.on('pageerror', () => {});
    await warm.goto(BASE + '/app/', { waitUntil: 'load' });
    await warm.evaluate(() => navigator.serviceWorker.ready);
    await warm.waitForTimeout(1200);
    const controlled = await warm.evaluate(() => !!navigator.serviceWorker.controller);
    await warm.close();
    if (!controlled) return say(false, name, 'SETUP BROKEN — the worker never took control');

    setBuild('B', String(Number(STAMP) + 1));    // a deploy. Nothing tells the browser.
    log = [];
    const page = await ctx.newPage(); page.on('pageerror', () => {});
    const marker = await run(page);
    const asked = log.some(u => u === '/app/' || u === '/app/index.html');
    await closeWithin(page.close(), 'page');
    say(marker === 'B' && asked, name,
        'server asked: ' + String(asked).padEnd(5) + ' page got: ' + marker + ' (want B)');
  } finally { await closeWithin(ctx.close(), 'browser'); }
}

// A close that hangs (a page torn down mid-navigation) must not hang the suite:
// 20 s, then say so and go on.
function closeWithin(p, what) {
  let t;
  const late = new Promise(r => { t = setTimeout(() => { console.log('  (note: the ' + what + ' did not close within 20 s)'); r(); }, 20000); });
  return Promise.race([p.catch(() => {}), late]).finally(() => clearTimeout(t));
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  BASE = 'http://127.0.0.1:' + server.address().port;
  console.log('\nservice worker page loads, on a host that sends cache-control: max-age=600\n');

  // A typed URL, a bookmark and a home-screen PWA launch are one navigation as
  // far as the browser is concerned. This was the main regression.
  await scenario('typed URL / bookmark / PWA launch', async page => {
    await page.goto(BASE + '/app/', { waitUntil: 'load' });
    return readSettled(page);
  });

  // How most visits actually arrive.
  await scenario('landing page hop into the app', async page => {
    await page.goto(BASE + '/', { waitUntil: 'load' });
    // browsergate (2026-12-01): wait for the hop to LAND, not a fixed 0.9 s. On
    // Chrome for Testing 158 the hop took longer and the marker read hit the page
    // mid-navigation ("Execution context was destroyed"). No hop in 10 s = FAIL.
    const landed = await page.waitForURL(u => u.pathname === '/app/' || u.pathname === '/app/index.html',
      { waitUntil: 'load', timeout: 10000 }).then(() => true, () => false);
    if (!landed) return '(never reached /app/)';
    return readSettled(page);
  });

  // Refresh always worked. It has to keep working.
  await scenario('browser Refresh', async page => {
    await page.goto(BASE + '/app/', { waitUntil: 'load' });
    log = [];
    await page.reload({ waitUntil: 'load' });
    return readSettled(page);
  });

  // `location.href = …` is an ordinary navigation, not a reload navigation, so
  // it was broken too even though `location.reload()` was fine.
  await scenario('in-page location assignment', async page => {
    await page.goto(BASE + '/app/', { waitUntil: 'load' });
    log = [];
    return assignAndRead(page, false);
  });

  // swnavtest (2026-12-06): the same, with the server taking 2.5 s to answer for
  // the page — the slow nightly box on purpose. The read must wait for the page.
  await scenario('in-page location assignment, slow server', async page => {
    await page.goto(BASE + '/app/', { waitUntil: 'load' });
    log = [];
    PAGE_DELAY = 2500;
    try { return await assignAndRead(page, false); } finally { PAGE_DELAY = 0; }
  });

  // PLANTED: the old fixed 1.4 s wait, on the slow server, must come out wrong —
  // proof that the slow-server check can tell the two apart.
  if (process.env.RR_PLANTS !== 'off') {
    const before = results.length;
    PLANTING = true;
    await scenario('old 1.4 s wait, slow server', async page => {
      await page.goto(BASE + '/app/', { waitUntil: 'load' });
      log = [];
      PAGE_DELAY = 2500;
      try { return await assignAndRead(page, true); } finally { PAGE_DELAY = 0; }
    });
    PLANTING = false;
    const r = results.splice(before, 1)[0];
    say(!!r && !r.pass, 'PLANT old 1.4 s wait — caught', r && !r.pass ? '(it came out wrong, as it must)' : 'NOT CAUGHT — the slow check cannot tell');
  } else {
    console.log('  1 SKIPPED (planted proofs run nightly; the gate skips them for an unchanged suite)');
  }

  // v0.9.1336 note, kept for the next reader: a "warm open hits the server
  // for zero stamped files" scenario was written here and REMOVED the same
  // hour — its mutation drill passed WITHOUT the fix, because this harness
  // (correctly) mirrors GitHub Pages' cache-control: max-age=600, and the
  // browser's own HTTP cache absorbs the background re-downloads for ten
  // minutes, so a server-side counter cannot see them either way. The
  // behavioural gate for the immutable-hit short-circuit is §210 in the node
  // suite: it drives the REAL fetch handler with a cache hit and counts
  // calls to fetch itself — proven red when the short-circuit is removed.

  // The guard on the fix. `cache: 'reload'` bypasses the browser's HTTP cache.
  // If it were ever mistaken for bypassing the PRECACHE as well, the app would
  // stop opening without a signal — much worse than the bug being fixed.
  {
    const ctx = await fresh('offline');
    setBuild('A', STAMP);
    const page = await ctx.newPage(); page.on('pageerror', () => {});
    await page.goto(BASE + '/app/', { waitUntil: 'load' });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForTimeout(1500);
    await ctx.setOffline(true);
    let scripts = 0;
    try {
      await page.goto(BASE + '/app/', { waitUntil: 'load', timeout: 15000 });
      scripts = await page.evaluate(() => document.querySelectorAll('script').length);
    } catch (e) { /* stays 0 */ }
    await ctx.setOffline(false);
    say(scripts > 10, 'offline still opens the whole app',
        'script tags served from the precache: ' + scripts);
    await page.close(); await ctx.close();
  }

  server.close();
  fs.rmSync(ROOT, { recursive: true, force: true });
  const bad = results.filter(r => !r.pass);
  console.log('\n' + (bad.length ? bad.length + ' of ' + results.length + ' FAILED'
                                 : 'ALL PASS  —  ' + results.length + ' checks passed'));
  // exit now — a browser left behind must not keep the suite open
  setTimeout(() => process.exit(bad.length ? 1 : 0), 0);
  process.exitCode = bad.length ? 1 : 0;
})().catch(e => { console.error(e); server.close(); process.exit(2); });
