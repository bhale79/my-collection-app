// tests/appfiles_tests.js — a release downloads only the files it changed (appfiles, 2026-12-12)
//
// [stated] Brad 2026-12-12 07:31 CT: "it takes way to long to get to the app on the phone … can we do
// something … so that its not forever" → timed: the first open after a release took 27.4 s at phone
// speed because every ?v= stamp was the version number, so all 104 files (10.3 MB) came down again —
// and the offline helper downloaded them a second time. 16:02 CT "Yes" to PLAN_2026-12-12_PHONE_SPEED.md
// Part 2: each file is stamped with its own fingerprint, the version moves to app/version.js, and the
// offline helper copies unchanged files instead of downloading them.
//
//   A  the live tree agrees (trio + stamps-lib + tools/stamps.js --check)
//   B  every kind of wrong stamp is caught (planted, one at a time)
//   C  the writer: only a changed file's stamp moves; --version bumps the trio; idempotent
//   D  the patch cleaner: stamp-only lines dropped, real changes kept, two train members no longer collide
//   E  the offline helper (the REAL sw.js in a stand-in worker): copies unchanged files, downloads changed
//      ones, keeps the page fresh, precaches the QR maker bare; own stamps served with no network
//   F  the update checks read the tiny version.js, never the 580 KB config.js
//   P  planted offenders for E and F must turn their checks red
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync, execFileSync } = require('child_process');
const S = require('./lib/stamps-lib');
const T = require('./lib/version-trio');

const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'app');
const rd = f => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (detail ? ' — ' + detail : '')); }
}
const VER = rd('version.js'), SW = rd('sw.js'), IX = rd('index.html');
const CFG = fs.readFileSync(path.join(APP, 'config' + '.js'), 'utf8');
const N = parseInt(/const APP_VERSION = 'v0\.9\.(\d+)';/.exec(VER)[1], 10);

console.log('A — the live tree');
T.checkTrio(ok, { cfg: CFG });
ok('A1 stamps-lib finds nothing wrong', S.problems(APP, { cfg: CFG }).length === 0, S.problems(APP, { cfg: CFG }).join('; '));
let toolOut = '';
try { toolOut = execFileSync(process.execPath, [path.join(ROOT, 'tools', 'stamps.js'), '--check']).toString(); } catch (e) { toolOut = 'EXIT ' + e.status + ' ' + e.stdout; }
ok('A2 node tools/stamps.js --check agrees', /all agree with the bytes/.test(toolOut), toolOut.trim());
const assets = S.assetsOf(IX);
ok('A3 every stamp but version.js is 12 hex characters', assets.filter(a => a.file !== './version.js').every(a => /^[0-9a-f]{12}$/.test(a.stamp)));
ok('A4 version.js is stamped with the version number', (assets.find(a => a.file === './version.js') || {}).stamp === String(N));
ok('A5 version.js comes before config.js', IX.indexOf('./version.js?v=') > 0 && IX.indexOf('./version.js?v=') < IX.indexOf('./config.js?v='));
ok('A6 version.js is precached', /'\.\/version\.js',/.test(SW.slice(SW.indexOf('const SHELL_FILES'))));

console.log('B — planted: each wrong stamp is caught');
const plant = (id, label, src, rx) => {
  const p = S.problems(APP, Object.assign({ cfg: CFG }, src));
  ok(id + ' ' + label, p.some(x => rx.test(x)), p.join('; ') || 'NOT CAUGHT');
};
plant('B1', 'a changed file keeps its old stamp', { files: { './app.js': 'changed bytes' } }, /\.\/app\.js is stamped/);
plant('B2', 'a script tag without a stamp', { ix: IX.replace(/\.\/browse\.js\?v=[0-9a-f]+/, './browse.js') }, /browse\.js has no \?v= stamp/);
plant('B3', 'sw.js STAMPS disagrees with the bytes', { sw: SW.replace(/('\.\/drive\.js': ')[0-9a-f]+(')/, '$1000000000000$2') }, /STAMPS \.\/drive\.js/);
plant('B4', 'sw.js STAMPS lists a file index.html does not load', { sw: SW.replace("const STAMPS = {\n", "const STAMPS = {\n  './ghost.js': 'abcdefabcdef',\n") }, /ghost\.js, which index\.html does not load/);
plant('B5', 'config.js declares APP_VERSION again', { cfg: "const APP_VERSION = 'v0.9.1';\n" + CFG }, /config\.js declares APP_VERSION again/);
plant('B6', 'CACHE_NAME not the version + 10', { sw: SW.replace(/const CACHE_NAME = 'mca-v\d+';/, "const CACHE_NAME = 'mca-v" + (N + 9) + "';") }, /CACHE_NAME is/);
plant('B7', 'sw.js registered at another number', { ix: IX.replace("sw.js?v=" + N + "'", "sw.js?v=" + (N - 1) + "'") }, /registers sw\.js\?v=/);
plant('B8', 'version.js stamped with a fingerprint instead of the version', { ix: IX.replace('./version.js?v=' + N, './version.js?v=abcdefabcdef') }, /version\.js is stamped/);
plant('B9', 'version.js loaded after config.js', { ix: IX.replace(/<script src="\.\/version\.js\?v=\d+"><\/script>[^\n]*\n/, '').replace('</body>', '<script src="./version.js?v=' + N + '"></script>\n</body>') }, /FIRST script/);
plant('B10', 'an emptied index.html', { ix: '<html><script src="./version.js?v=' + N + '"></script><script>navigator.serviceWorker.register(\'./sw.js?v=' + N + "')</script></html>" }, /loads only 1 local/);
plant('B11', 'a script that does not exist', { ix: IX.replace('./browse.js?v=', './browze.js?v=') }, /browze\.js is loaded by index\.html but does not exist/);

console.log('C — the writer (a copy of app/)');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'appfiles-'));
const tapp = path.join(tmp, 'app');
fs.mkdirSync(tapp);
['version.js', 'sw.js', 'index.html'].forEach(f => fs.copyFileSync(path.join(APP, f), path.join(tapp, f)));
assets.forEach(a => { const f = a.file.slice(2); fs.mkdirSync(path.dirname(path.join(tapp, f)), { recursive: true }); fs.copyFileSync(path.join(APP, f), path.join(tapp, f)); });
let r0 = S.write(tapp);
ok('C1 writing on an unchanged tree changes no stamp', r0.changed.length === 0, r0.changed.join(', '));
fs.appendFileSync(path.join(tapp, 'browse.js'), '\n// a change\n');
const ixBefore = fs.readFileSync(path.join(tapp, 'index.html'), 'utf8');
const r1 = S.write(tapp);
ok('C2 one changed file → exactly that one stamp moves', r1.changed.length === 1 && r1.changed[0] === './browse.js', r1.changed.join(', '));
ok('C3 …and index.html keeps its size (a stamp is always 12 characters)', fs.readFileSync(path.join(tapp, 'index.html'), 'utf8').length === ixBefore.length);
ok('C4 …and the copy checks clean', S.problems(tapp).length === 0, S.problems(tapp).join('; '));
const r2 = S.write(tapp, 'v0.9.' + (N + 1));
const tv = fs.readFileSync(path.join(tapp, 'version.js'), 'utf8'), tsw = fs.readFileSync(path.join(tapp, 'sw.js'), 'utf8'), tix = fs.readFileSync(path.join(tapp, 'index.html'), 'utf8');
ok('C5 --version: version.js says the new version', tv.indexOf("const APP_VERSION = 'v0.9." + (N + 1) + "';") >= 0);
ok('C6 --version: CACHE_NAME = new + 10', tsw.indexOf("const CACHE_NAME = 'mca-v" + (N + 11) + "';") >= 0);
ok('C7 --version: sw.js registered and version.js stamped at the new number',
   tix.indexOf("register('./sw.js?v=" + (N + 1) + "')") >= 0 && tix.indexOf('./version.js?v=' + (N + 1) + '"') >= 0 && tsw.indexOf("'./version.js': '" + (N + 1) + "',") >= 0);
ok('C8 --version moves ONLY version.js\'s stamp (every other file kept its address)', r2.changed.length === 1 && r2.changed[0] === './version.js', r2.changed.join(', '));
ok('C9 the bumped copy checks clean', S.problems(tapp).length === 0, S.problems(tapp).join('; '));
let threw = '';
try { S.write(tapp, '0.9.1'); } catch (e) { threw = e.message; }
ok('C10 a badly written version is refused', /must look like/.test(threw), threw);

console.log('D — the patch cleaner (a scratch git repo)');
const g = path.join(tmp, 'repo');
fs.mkdirSync(path.join(g, 'app'), { recursive: true });
const git = (args, input) => execSync('git ' + args, { cwd: g, input, stdio: ['pipe', 'pipe', 'pipe'] }).toString();
git('init -q'); git('config user.email t@t'); git('config user.name t');
fs.copyFileSync(path.join(APP, 'index.html'), path.join(g, 'app', 'index.html'));
fs.copyFileSync(path.join(APP, 'sw.js'), path.join(g, 'app', 'sw.js'));
git('add -A'); git('commit -qm base');
const restamp = (file, to) => {
  let ix = fs.readFileSync(path.join(g, 'app', 'index.html'), 'utf8');
  ix = ix.replace(new RegExp('(\\./' + file.replace('.', '\\.') + '\\?v=)[0-9a-f]+'), '$1' + to);
  fs.writeFileSync(path.join(g, 'app', 'index.html'), ix);
  let sw = fs.readFileSync(path.join(g, 'app', 'sw.js'), 'utf8');
  sw = sw.replace(new RegExp("('\\./" + file.replace('.', '\\.') + "': ')[0-9a-f]+(')"), '$1' + to + '$2');
  fs.writeFileSync(path.join(g, 'app', 'sw.js'), sw);
};
// member 1: app.js changed (its stamp moved) + a new script tag + a real sw.js change
restamp('app.js', 'aaaaaaaaaaaa');
let ix1 = fs.readFileSync(path.join(g, 'app', 'index.html'), 'utf8').replace('<script src="./browse.js', '<script src="./brand-new.js?v=bbbbbbbbbbbb"></script>\n<script src="./browse.js');
fs.writeFileSync(path.join(g, 'app', 'index.html'), ix1);
fs.appendFileSync(path.join(g, 'app', 'sw.js'), '\n// a real change\n');
const p1 = git('diff');
git('checkout -q -- .');
// member 2: app.js changed differently
restamp('app.js', 'cccccccccccc');
const p2 = git('diff');
git('checkout -q -- .');
const s1 = S.stripPatch(p1), s2 = S.stripPatch(p2);
ok('D1 a stamp-only patch cleans to nothing', s2.trim() === '', s2.slice(0, 200));
ok('D2 the new script tag is kept', /^\+<script src="\.\/brand-new\.js\?v=bbbbbbbbbbbb"><\/script>$/m.test(s1));
ok('D3 the real sw.js change is kept', /^\+\/\/ a real change$/m.test(s1));
ok('D4 app.js\'s stamp change is gone', !/aaaaaaaaaaaa/.test(s1));
let applied = '';
try { git('apply --check -', s1); applied = 'ok'; } catch (e) { applied = String(e.stderr || e.message); }
ok('D5 the cleaned patch applies to the base', applied === 'ok', applied);
// the collision it exists for: both members raw → the second conflicts; cleaned → both apply
git('apply -', p1);
let raw2 = 'applied';
try { git('apply --check -', p2); } catch (e) { raw2 = 'conflict'; }
git('checkout -q -- .'); try { fs.unlinkSync(path.join(g, 'app', 'brand-new.js')); } catch (e) {}
ok('D6 (control) the RAW patches collide on app.js\'s stamp line', raw2 === 'conflict');
let both = 'ok';
try { git('apply -', s1); if (s2.trim()) git('apply -', s2); } catch (e) { both = String(e.stderr || e.message); }
ok('D7 the CLEANED patches apply one after the other', both === 'ok', both);
git('checkout -q -- .');
const viaCli = path.join(tmp, 'p1.clean');
fs.writeFileSync(path.join(tmp, 'p1.patch'), p1);
execFileSync(process.execPath, [path.join(ROOT, 'tools', 'stamps.js'), '--strip-patch', path.join(tmp, 'p1.patch'), viaCli]);
ok('D8 tools/stamps.js --strip-patch gives the same result', fs.readFileSync(viaCli, 'utf8') === s1);
const PS = require('../tools/page-scripts/page_scripts.js');
const l1 = PS.lintPatch(p1).map(b => b.file), l2 = PS.lintPatch(p2).map(b => b.file);
ok('D9 page_scripts lint-patch: a re-stamped tag is not "a script added to the page"…', l2.length === 0, l2.join(', '));
ok('D10 …but a really added script tag is still refused', l1.length === 1 && l1[0] === 'brand-new.js', l1.join(', '));

console.log('E — the offline helper (the real sw.js in a stand-in worker)');
const ORIGIN = 'https://therailroster.com';
function makeWorld(swSrc, opts) {
  opts = opts || {};
  const stores = {};             // name → Map(url → Resp)
  const net = [];                // every network fetch
  const inits = {};              // url → the fetch options it was asked with
  const abs = u => new URL(u, ORIGIN + '/app/sw.js').href;
  // the real bytes of an app file (what the server would send), or a stand-in for anything else
  const bytesOf = a => {
    const u = new URL(a); const rel = u.pathname.replace(/^\/app\//, '');
    if (opts.wrong && opts.wrong[rel]) return Buffer.from(opts.wrong[rel]);
    try { return fs.readFileSync(path.join(APP, rel)); } catch (e) { return Buffer.from('NET ' + a); }
  };
  const Resp = function (body, init) { this.body = Buffer.isBuffer(body) ? body : Buffer.from(String(body)); this.ok = !init || !init.status || init.status < 400; this.status = (init && init.status) || 200; };
  Resp.prototype.clone = function () { return new Resp(this.body, { status: this.status }); };
  Resp.prototype.arrayBuffer = function () { return Promise.resolve(this.body.buffer.slice(this.body.byteOffset, this.body.byteOffset + this.body.length)); };
  Resp.prototype.text = function () { return Promise.resolve(this.body.toString('utf8')); };
  const Req = function (u, init) { this.url = abs(u); this.init = init || {}; };
  const doFetch = (u, init) => { const a = abs(typeof u === 'string' ? u : u.url); net.push(a); inits[a] = (u && u.init) || init || {}; return Promise.resolve(new Resp(bytesOf(a))); };
  const keyOfReq = u => abs(typeof u === 'string' ? u : u.url);
  const mkCache = name => {
    const m = stores[name] || (stores[name] = new Map());
    return {
      add: u => doFetch(u).then(r => { m.set(keyOfReq(u), r); }),
      put: (u, r) => { m.set(keyOfReq(u), r); return Promise.resolve(); },
      match: u => Promise.resolve(m.get(keyOfReq(u))),
    };
  };
  const caches = {
    open: n => Promise.resolve(mkCache(n)),
    match: u => { const k = keyOfReq(u); for (const n of Object.keys(stores)) if (stores[n].has(k)) return Promise.resolve(stores[n].get(k)); return Promise.resolve(undefined); },
    keys: () => Promise.resolve(Object.keys(stores)),
    delete: n => { delete stores[n]; return Promise.resolve(true); },
  };
  const handlers = {};
  const self = { location: { href: ORIGIN + '/app/sw.js?v=' + N, origin: ORIGIN }, addEventListener: (t, f) => { handlers[t] = f; },
                 clients: { claim: () => {} }, skipWaiting: () => {}, registration: { scope: ORIGIN + '/app/' } };
  const quiet = { warn: () => {}, error: () => {}, log: () => {}, info: () => {} };
  new Function('self', 'caches', 'fetch', 'Response', 'Request', 'URL', 'console', 'crypto', swSrc)(self, caches, doFetch, Resp, Req, URL, quiet, globalThis.crypto);
  return { stores, net, inits, handlers, abs, Resp, bytesOf, caches, cacheName: /const CACHE_NAME = '([^']+)'/.exec(swSrc)[1] };
}
const install = w => new Promise(res => { let p; w.handlers.install({ waitUntil: x => { p = x; } }); p.then(res, res); });
const fetchVia = (w, url, mode) => new Promise(res => {
  let rp; w.handlers.fetch({ request: { url: w.abs(url), method: 'GET', mode: mode || 'no-cors', destination: mode === 'navigate' ? 'document' : 'script' }, respondWith: x => { rp = x; } });
  if (!rp) return res({ passed: true });
  Promise.resolve(rp).then(r => res({ r }), e => res({ e }));
});
async function sectionE(swSrc, tag, opts) {
  const out = {};
  const stamps = S.stampsBlock(swSrc).map;
  const w = makeWorld(swSrc, opts);
  // an OLD saved set from the previous release: everything, except browse.js (changed since)
  const old = w.stores['mca-old'] = new Map();
  Object.keys(stamps).forEach(k => { if (k !== './browse.js') old.set(w.abs(k + '?v=' + stamps[k]), new w.Resp(fs.readFileSync(path.join(APP, k.slice(2))))); });
  if (opts && opts.poisonOld) old.set(w.abs('./drive.js?v=' + stamps['./drive.js']), new w.Resp('POISONED old copy'));
  // …and everything else the previous release precached bare (page, manifest, pictures, the QR maker)
  const shell = [...swSrc.slice(swSrc.indexOf('const SHELL_FILES')).matchAll(/^  '(\.\/[^']+)',?/gm)].map(x => x[1]);
  shell.filter(k => !stamps[k]).forEach(k => old.set(w.abs(k), new w.Resp('OLD ' + k)));
  out.shellCount = shell.length;
  await install(w);
  const mine = w.stores[w.cacheName];
  const netSet = new Set(w.net);
  out.copied = !netSet.has(w.abs('./app.js?v=' + stamps['./app.js'])) && !!mine && mine.has(w.abs('./app.js?v=' + stamps['./app.js']));
  out.pageReload = (w.inits[w.abs('./index.html')] || {}).cache === 'reload' && (w.inits[w.abs('./manifest.json')] || {}).cache === 'reload';
  out.browseSaved = !!mine && mine.has(w.abs('./browse.js?v=' + stamps['./browse.js']));
  out.driveSaved = !!mine && mine.has(w.abs('./drive.js?v=' + stamps['./drive.js']));
  out.driveBody = mine && mine.get(w.abs('./drive.js?v=' + stamps['./drive.js'])) ? String(mine.get(w.abs('./drive.js?v=' + stamps['./drive.js'])).body.slice(0, 20)) : null;
  out.driveFetched = netSet.has(w.abs('./drive.js?v=' + stamps['./drive.js']));
  out.changedFetched = netSet.has(w.abs('./browse.js?v=' + stamps['./browse.js']));
  out.pageFresh = netSet.has(w.abs('./index.html'));
  out.picCopied = !netSet.has(w.abs('./conductor.png'));
  out.qrBare = !!(mine && mine.has(w.abs('./vendor/qrcode-generator-2.0.4.js'))) && !Array.from((mine || new Map()).keys()).some(k => /qrcode-generator-2\.0\.4\.js\?v=/.test(k));
  out.netCount = w.net.length;
  // fetch handler: own stamp served from the cache with no network; a foreign stamp → network, never filed
  const before = w.net.length;
  const a = await fetchVia(w, './app.js?v=' + stamps['./app.js']);
  out.ownNoNet = w.net.length === before && !!a.r;
  const b4 = w.net.length;
  await fetchVia(w, './app.js?v=ffffffffffff');
  await new Promise(r => setTimeout(r, 5));
  out.foreignNet = w.net.length === b4 + 1 && !mine.has(w.abs('./app.js?v=ffffffffffff'));
  // runtime: a request at its OWN stamp whose bytes are NOT that stamp (the deploy race) is served, never saved
  mine.delete(w.abs('./app.js?v=' + stamps['./app.js']));
  const w2 = await fetchVia(w, './app.js?v=' + stamps['./app.js']);
  await new Promise(r => setTimeout(r, 20));
  out.runtimeGoodSaved = mine.has(w.abs('./app.js?v=' + stamps['./app.js']));
  mine.delete(w.abs('./app.js?v=' + stamps['./app.js']));
  if (opts) opts.wrong = undefined;
  return out;
}

async function activateKeeps(swSrc) {
  const w = makeWorld(swSrc);
  const n = parseInt(/mca-v(\d+)/.exec(w.cacheName)[1], 10);
  ['mca-v' + (n - 1), 'mca-v' + (n + 1), 'some-old-name', w.cacheName].forEach(k => { w.stores[k] = new Map(); });
  await new Promise(res => { let p; w.handlers.activate({ waitUntil: x => { p = x; } }); p.then(res, res); });
  return Object.keys(w.stores).sort();
}

(async () => {
  const e = await sectionE(SW, 'live');
  const ePoison = await sectionE(SW, 'poison', { poisonOld: true, wrong: { 'browse.js': 'wrong bytes on the server' } });
  ok('E1 an unchanged file is COPIED from the old saved set, not downloaded', e.copied);
  ok('E2 a changed file is downloaded', e.changedFetched);
  ok('E3 the page itself is always fetched fresh', e.pageFresh);
  ok('E4 pictures are copied too (refreshed on use, as before)', e.picCopied);
  ok('E5 the QR maker is precached bare — the address scan-shelve.js really asks for', e.qrBare);
  ok('E6 one changed file → the install downloads 3 files (it, the page, the manifest), not all ' + e.shellCount, e.netCount === 3, String(e.netCount));
  ok('E7 a file at this worker\'s own stamp is served from the cache with no network', e.ownNoNet);
  ok('E8 a stamp that is not this worker\'s goes to the network and is never filed', e.foreignNet);
  ok('E9 the page and the manifest are fetched past the browser cache (cache: reload)', e.pageReload);
  ok('E10 a download whose bytes are NOT its stamp is never saved (a release missing a file)', !ePoison.browseSaved && e.browseSaved);
  ok('E11 an old copy whose bytes are not its stamp is not copied — it is downloaded and saved right', ePoison.driveFetched && ePoison.driveSaved && ePoison.driveBody !== 'POISONED old copy');
  ok('E12 at runtime, the right bytes at a file\'s own stamp are saved', e.runtimeGoodSaved);
  const kept = await activateKeeps(SW);
  const nn = parseInt(/mca-v(\d+)/.exec(/const CACHE_NAME = '([^']+)'/.exec(SW)[1])[1], 10);
  ok('E13 activate deletes OLDER saved sets only — never a newer release still installing',
     JSON.stringify(kept) === JSON.stringify(['mca-v' + nn, 'mca-v' + (nn + 1)].sort()), JSON.stringify(kept));

  console.log('F — the update checks read version.js');
  ok('F1 config.js asks for version.js?rr_selfcheck=1 (three checks)', (CFG.match(/fetch\('\.\/version\.js\?rr_selfcheck=1'/g) || []).length === 3);
  ok('F2 …and never downloads config.js to read the version', !/config\.js\?rr_selfcheck/.test(CFG));
  ok('F3 sw.js still skips anything tagged rr_selfcheck=1', /url\.includes\('rr_selfcheck=1'\)\) return;/.test(SW));
  // the update card reads the NEW version to remember it once per version — from version.js (review of
  // the build itself found it still downloading config.js, which no longer holds the version at all)
  const card = IX.slice(IX.indexOf('const _rrOfferUpdate = () => {'), IX.indexOf("navigator.serviceWorker.addEventListener('controllerchange'"));
  const cardReads = s2 => /fetch\('\.\/version\.js\?rr_selfcheck=1', \{ cache: 'no-store' \}\)/.test(s2) && !/conf\x69g\.js\?/.test(s2);
  ok('F4 the update card reads the new version from version.js (tagged, never filed), not from config.js', card.length > 200 && cardReads(card));

  console.log('P — planted offenders turn E and F red');
  const pCopy = await sectionE(SW.replace(/function _copyable\(url\) \{\n  return [^\n]+\n\}/, 'function _copyable(url) {\n  return false;\n}'), 'p1');
  ok('P1 a worker that never copies → E1 goes red', !pCopy.copied && pCopy.netCount > 50, String(pCopy.netCount));
  const pOwn = await sectionE(SW.replace('const _ownStamped = !!(_reqV !== null && _myV !== null && _reqV === _myV);', 'const _ownStamped = false;'), 'p2');
  ok('P2 a worker that never trusts its own stamps → E7 goes red', !pOwn.ownNoNet);
  const pFor = await sectionE(SW.replace('const _foreignV = !!(_reqV !== null && _reqV !== _myV);', 'const _foreignV = false;'), 'p3');
  ok('P3 a worker that files foreign stamps → E8 goes red', !pFor.foreignNet);
  const pChk = await sectionE(SW.replace('if (!stamp) return Promise.resolve(true);', 'return Promise.resolve(true);'), 'p5', { poisonOld: true, wrong: { 'browse.js': 'wrong' } });
  ok('P7 a worker that saves without checking the bytes → E10 goes red', pChk.browseSaved);
  const keptOld = await activateKeeps(SW.replace('k !== CACHE_NAME && _cacheNum(k) < _cacheNum(CACHE_NAME)', 'k !== CACHE_NAME'));
  ok('P8 the old delete-everything-else rule → E13 goes red', keptOld.length === 1, JSON.stringify(keptOld));
  const pReload = await sectionE(SW.replace("_copyable(url) ? {} : { cache: 'reload' }", '{}'), 'p6');
  ok('P9 a plain precache of the page → E9 goes red', !pReload.pageReload);
  const pQr = await sectionE(SW.replace("return Object.prototype.hasOwnProperty.call(STAMPS, url) ? (url + '?v=' + STAMPS[url]) : url;", "return /\\.(js|css)$/.test(url) ? (url + '?v=' + (STAMPS[url] || '" + N + "')) : url;"), 'p4');
  ok('P4 the old stamp-everything rule → E5 goes red', !pQr.qrBare);
  const f2 = src => (src.match(/fetch\('\.\/version\.js\?rr_selfcheck=1'/g) || []).length === 3 && !/conf\x69g\.js\?rr_selfcheck/.test(src);
  ok('P5 (the F1+F2 rule, run on the real source) passes now…', f2(CFG));
  ok('P5 …and a check that downloads config.js again turns it red', !f2(CFG.replace("fetch('./version.js?rr_selfcheck=1'", "fetch('./conf' + 'ig.js?rr_selfcheck=1'").replace("fetch('./conf' + 'ig.js", "fetch('./conf\x69g.js")));
  ok('P6 the card reading config.js again → F4 goes red', !cardReads(card.replace("'./version.js?rr_selfcheck=1'", "'./conf' + 'ig.js?rrv=' + Date.now()").replace("fetch('./conf' + 'ig.js", "fetch('./conf\x69g.js")) && !cardReads(card.replace('./version.js?rr_selfcheck=1', './conf' + 'ig.js?rrv=1')));

  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e2) {}
  console.log('\nappfiles: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
