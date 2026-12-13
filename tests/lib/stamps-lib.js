// ══ tests/lib/stamps-lib.js — every file's stamp is its own fingerprint ══
//
// appfiles (2026-12-12, [stated] Brad "Yes" to PLAN_2026-12-12_PHONE_SPEED.md).
// Until v0.9.2222 every ?v= stamp in app/index.html WAS the version number, so
// each release changed all 104 and every phone downloaded the whole app again
// (~10 MB, 27 s at phone speed, timed) — and the offline helper downloaded it
// a second time. Now:
//
//   ./version.js      stamped with the version NUMBER (its content IS the version)
//   every other file  stamped with the first 12 characters of the sha256 of its bytes
//
// A file that did not change keeps its stamp, so phones keep their copy.
// app/sw.js carries the same stamps in its STAMPS block, so the offline helper
// precaches exactly the addresses the page asks for.
//
// ONE module does all of it — the writer (tools/stamps.js), the trio check
// (tests/lib/version-trio.js) and the patch cleaner the shipping chat runs
// before `git apply`. Nothing types a stamp by hand.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const LEN = 12;
const VERSION_KEY = './version.js';
const APPDIR = path.join(__dirname, '..', '..', 'app');

// a local .js/.css index.html loads: src="./x.js?v=…" / href="./x.css?v=…" (stamp optional)
// (with or without the leading ./ — a tag written src="x.js" must not escape the check; it is keyed './x.js')
const ASSET_RX = /((?:src|href)=")((?!https?:|\/\/|data:)[^"?#]+\.(?:js|css))(?:\?v=([^"]*))?(")/g;
const keyOf = raw => raw.indexOf('./') === 0 ? raw : './' + raw;
const REG_RX = /(navigator\.serviceWorker\.register\('\.\/sw\.js\?v=)([^']*)(')/g;
const VER_RX = /const APP_VERSION = '(v0\.9\.(\d+))';/;
const CACHE_RX = /const CACHE_NAME = '(mca-v(\d+))';/;
const BLOCK_RX = /(\/\/ ── STAMPS — written by tools\/stamps\.js, never by hand ──\nconst STAMPS = \{\n)([\s\S]*?)(\};\n\/\/ ── end STAMPS ──)/;
const ENTRY_RX = /^  '(\.\/[^']+)': '([^']*)',$/;

const fingerprint = buf => crypto.createHash('sha256').update(buf).digest('hex').slice(0, LEN);

function readSrc(appDir, src) {
  const rd = f => fs.readFileSync(path.join(appDir, f), 'utf8');
  src = src || {};
  return {
    ver: src.ver !== undefined ? src.ver : rd('version.js'),
    sw: src.sw !== undefined ? src.sw : rd('sw.js'),
    ix: src.ix !== undefined ? src.ix : rd('index.html'),
    // bytes of an asset: from src.files (tests) or the folder
    bytes: f => (src.files && Object.prototype.hasOwnProperty.call(src.files, f))
      ? Buffer.from(src.files[f]) : fs.readFileSync(path.join(appDir, f.replace(/^\.\//, ''))),
  };
}

function assetsOf(ix) {
  const out = []; let m; ASSET_RX.lastIndex = 0;
  while ((m = ASSET_RX.exec(ix))) out.push({ file: keyOf(m[2]), stamp: m[3] === undefined ? null : m[3] });
  return out;
}
function stampsBlock(sw) {
  const m = BLOCK_RX.exec(sw);
  if (!m) return null;
  const map = {}; const bad = [];
  m[2].split('\n').filter(Boolean).forEach(l => { const e = ENTRY_RX.exec(l); if (e) map[e[1]] = e[2]; else bad.push(l); });
  return { map, bad };
}
// what every stamp SHOULD be, from the real bytes → { file: stamp }
function wanted(r, n, files) {
  const want = {};
  files.forEach(f => {
    if (f === VERSION_KEY) { want[f] = String(n); return; }
    try { want[f] = fingerprint(r.bytes(f)); } catch (e) { want[f] = null; }   // missing file
  });
  return want;
}

// ── the check: [] when all is well, else one plain line per problem ─────────
function problems(appDir, src) {
  const r = readSrc(appDir || APPDIR, src);
  const out = [];
  const mV = VER_RX.exec(r.ver), mC = CACHE_RX.exec(r.sw);
  if (!mV) { out.push("version.js has no const APP_VERSION = 'v0.9.N';"); return out; }
  const n = parseInt(mV[2], 10);
  if ((r.ver.match(/const APP_VERSION =/g) || []).length !== 1) out.push('version.js must declare APP_VERSION exactly once');
  if (src && src.cfg !== undefined && /const APP_VERSION\s*=/.test(src.cfg)) out.push('config.js declares APP_VERSION again — it lives in version.js only');
  if (!mC) out.push('sw.js has no CACHE_NAME');
  else if (parseInt(mC[2], 10) !== n + 10) out.push('CACHE_NAME is ' + mC[1] + ', must be mca-v' + (n + 10) + ' (the version + 10)');
  const regs = []; let m; REG_RX.lastIndex = 0;
  while ((m = REG_RX.exec(r.ix))) regs.push(m[2]);
  if (regs.length !== 1) out.push('index.html must register ./sw.js exactly once (found ' + regs.length + ')');
  else if (regs[0] !== String(n)) out.push('index.html registers sw.js?v=' + regs[0] + ', must be ?v=' + n);
  const assets = assetsOf(r.ix);
  if (assets.length < 50) out.push('index.html loads only ' + assets.length + ' local scripts/styles — is it the right file?');
  const firstJs = assets.filter(a => /\.js$/.test(a.file))[0];
  if (!firstJs || firstJs.file !== VERSION_KEY) out.push('version.js must be the FIRST script index.html loads (before config.js)');
  const files = assets.map(a => a.file);
  const want = wanted(r, n, files);
  assets.forEach(a => {
    if (want[a.file] === null) out.push(a.file + ' is loaded by index.html but does not exist');
    else if (a.stamp === null) out.push(a.file + ' has no ?v= stamp');
    else if (a.stamp !== want[a.file]) out.push(a.file + ' is stamped ' + a.stamp + ' but its bytes say ' + want[a.file] + ' — run: node tools/stamps.js');
  });
  const blk = stampsBlock(r.sw);
  if (!blk) out.push('sw.js has no STAMPS block');
  else {
    blk.bad.forEach(l => out.push('sw.js STAMPS has a line it cannot read: ' + l.trim()));
    files.forEach(f => { if (blk.map[f] !== want[f]) out.push('sw.js STAMPS ' + f + ' is ' + (blk.map[f] || 'missing') + ', must be ' + want[f] + ' — run: node tools/stamps.js'); });
    Object.keys(blk.map).forEach(f => { if (files.indexOf(f) < 0) out.push('sw.js STAMPS has ' + f + ', which index.html does not load'); });
  }
  return out;
}

// ── the writer: stamps from the bytes (and, with newVersion, the version bump) ──
function write(appDir, newVersion) {
  appDir = appDir || APPDIR;
  const P = f => path.join(appDir, f);
  let ver = fs.readFileSync(P('version.js'), 'utf8');
  let sw = fs.readFileSync(P('sw.js'), 'utf8');
  let ix = fs.readFileSync(P('index.html'), 'utf8');
  if (newVersion) {
    const mN = /^v0\.9\.(\d+)$/.exec(newVersion);
    if (!mN) throw new Error('version must look like v0.9.2223');
    if (!VER_RX.test(ver)) throw new Error('version.js has no APP_VERSION line');
    if (!CACHE_RX.test(sw)) throw new Error('sw.js has no CACHE_NAME line');
    ver = ver.replace(VER_RX, "const APP_VERSION = '" + newVersion + "';");
    sw = sw.replace(CACHE_RX, "const CACHE_NAME = 'mca-v" + (parseInt(mN[1], 10) + 10) + "';");
  }
  const mV = VER_RX.exec(ver);
  if (!mV) throw new Error('version.js has no APP_VERSION line');
  const n = parseInt(mV[2], 10);
  const r = readSrc(appDir, { ver, sw, ix });
  const files = assetsOf(ix).map(a => a.file);
  const want = wanted(r, n, files);
  const missing = files.filter(f => want[f] === null);
  if (missing.length) throw new Error('index.html loads files that do not exist: ' + missing.join(', '));
  const changed = [];
  ASSET_RX.lastIndex = 0;
  ix = ix.replace(ASSET_RX, (all, a, raw, st, z) => {
    const f = keyOf(raw);
    if (st !== want[f]) changed.push(f);
    return a + raw + '?v=' + want[f] + z;
  });
  REG_RX.lastIndex = 0;
  ix = ix.replace(REG_RX, (all, a, st, z) => a + n + z);
  if (!BLOCK_RX.test(sw)) throw new Error('sw.js has no STAMPS block');
  const body = files.map(f => "  '" + f + "': '" + want[f] + "',\n").join('');
  sw = sw.replace(BLOCK_RX, (all, a, b, z) => a + body + z);
  fs.writeFileSync(P('version.js'), ver);
  fs.writeFileSync(P('sw.js'), sw);
  fs.writeFileSync(P('index.html'), ix);
  return { version: mV[1], files: files.length, changed };
}

// ── the patch cleaner: drop stamp-only line changes from a hand-over patch ──
// A building chat's patch carries the stamps its own tree needed. Two patches on
// one train that both touched app.js would then both rewrite app.js's stamp
// line — a conflict on a line the shipping chat rewrites anyway. So before
// `git apply` the shipping chat cleans each patch: a removed line and an added
// line that differ ONLY in stamps become one unchanged (old) line. Old and new
// line counts of a hunk are unchanged by that, so headers stay valid; a hunk
// left with no change is dropped, and a file left with no hunk too. Every other
// change — a new script tag, a moved one, real code — is kept exactly.
const norm = l => l.replace(/\?v=[0-9A-Za-z]+/g, '?v=').replace(/^(.)(  '\.\/[^']+': ')[^']*(',)$/, '$1$2$3');
function lcsPairs(a, b) {
  const n = a.length, m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const pairs = []; let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { pairs.push([i, j]); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  }
  return pairs;
}
function stripBlock(minus, plus) {
  const pairs = lcsPairs(minus.map(l => norm('-' + l.slice(1))), plus.map(l => norm('-' + l.slice(1))));
  const out = []; let i = 0, j = 0;
  pairs.concat([[minus.length, plus.length]]).forEach(([pi, pj]) => {
    while (i < pi) out.push(minus[i++]);
    while (j < pj) out.push(plus[j++]);
    if (pi < minus.length) { out.push(' ' + minus[pi].slice(1)); i++; j++; }
  });
  return out;
}
function stripHunk(lines) {
  const out = []; let k = 0;
  while (k < lines.length) {
    if (lines[k][0] !== '-' && lines[k][0] !== '+') { out.push(lines[k++]); continue; }
    const minus = [], plus = [];
    while (k < lines.length && lines[k][0] === '-') minus.push(lines[k++]);
    while (k < lines.length && lines[k][0] === '+') plus.push(lines[k++]);
    out.push.apply(out, stripBlock(minus, plus));
  }
  return out;
}
const STAMPED_FILES = ['app/index.html', 'app/sw.js'];
function stripPatch(text) {
  const parts = text.split(/(?=^diff --git )/m);
  return parts.map(part => {
    const h = /^diff --git a\/(\S+) b\/(\S+)/.exec(part);
    if (!h || STAMPED_FILES.indexOf(h[2]) < 0) return part;
    const lines = part.split('\n');
    const head = []; let k = 0;
    while (k < lines.length && !/^@@ /.test(lines[k])) head.push(lines[k++]);
    if (k >= lines.length) return part;   // no hunk to read (a new/deleted/binary file, or not a real diff) — leave it exactly as it is
    const hunks = [];
    while (k < lines.length) {
      const hdr = lines[k++]; const body = [];
      while (k < lines.length && !/^@@ /.test(lines[k]) && !(lines[k] === '' && k === lines.length - 1)) body.push(lines[k++]);
      if (k === lines.length - 1 && lines[k] === '') k++;
      const kept = stripHunk(body);
      if (kept.some(l => l[0] === '-' || l[0] === '+')) hunks.push([hdr].concat(kept).join('\n'));
    }
    if (!hunks.length) return '';
    return head.join('\n') + '\n' + hunks.join('\n') + '\n';
  }).join('');
}

module.exports = { LEN, VERSION_KEY, fingerprint, assetsOf, stampsBlock, problems, write, stripPatch, norm };
