// tests/phonepics_tests.js — the phone's saved pictures come first (phonepics, 2026-12-13)
//
// [stated] Brad 2026-12-12 07:31 CT "the pictures are horendous for load times" → 2026-12-13 07:33 CT "yes"
// to PLAN_2026-12-12_PHONE_SPEED.md Part 1. Timed at phone speed: the saved small copies ("the bank") were
// used only OFFLINE; online every picture went back to Drive on every open (an address ask + the picture),
// and filling the bank downloaded each FULL photo in the screen's own six slots.
//
// The REAL drive.js code (the picture section and the folder read, sliced out of the file) runs against a
// stand-in Drive that counts every request:
//   A  the saved copy first, online too — no Drive request; a re-draw shows it at once
//   B  no saved copy → Drive as before; a known address (from the folder read) is used, never asked again
//   C  never stale — a photo changed after its copy was made: the copy is dropped at the folder read
//   D  a saved copy the phone cannot read → Drive at once, and not tried again this visit
//   E  the slow lane — filling the bank waits for the screen, runs one at a time, never in the six slots
//   F  offline and crop keep their old behaviour
//   P  planted offenders: each old/broken rule turns its check red
'use strict';
const fs = require('fs');
const path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app', 'drive.js'), 'utf8');
const OFF = require('./lib/pin-source').pinPieces()['photo-inbox-offline.js'];   // the Photo Inbox is read ONLY through pin-source
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (d ? ' — ' + d : '')); } };
const tick = (ms) => new Promise(r => setTimeout(r, ms || 0));

function slice(src, from, to) {
  const i = src.indexOf(from), j = src.indexOf(to, i + 1);
  if (i < 0 || j < 0) throw new Error('marker missing: ' + (i < 0 ? from : to));
  return src.slice(i, j);
}
function functionText(src, head) {
  const i = src.indexOf(head); if (i < 0) throw new Error('missing ' + head);
  let d = 0, k = src.indexOf('{', i);
  for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } }
  throw new Error('unbalanced ' + head);
}

// A world: the picture code + a stand-in bank, Drive and browser. opts.src replaces drive.js (planted).
function world(opts) {
  opts = opts || {};
  const src = opts.src || SRC;
  const pics = slice(src, '// Fetch a Drive file as an authenticated blob URL', 'async function _loadDriveThumbFull(');
  const full = functionText(src, 'async function _loadDriveThumbFull(');
  const folder = functionText(src, 'async function driveGetFolderPhotos(');
  const net = [];                           // every Drive request: { kind, id }
  // the saved-copy store: instant, or answering after bankDelay ms (each answer what it held when asked —
  // as IndexedDB answers in order), or never (bankHang — a stuck store on an iPhone)
  const later = (v) => opts.bankHang ? new Promise(() => {}) : opts.bankDelay ? new Promise(r => setTimeout(() => r(v), opts.bankDelay)) : Promise.resolve(v);
  const bank = new Map();                   // fileId → { blob, at, mt }
  const bankCalls = { get: 0, del: [] };
  const win = {
    _offlineMode: !!opts.offline, innerHeight: 800,
    _rrThumbCache: opts.noBank ? undefined : {
      get: (id) => { bankCalls.get++; const r = bank.get(id); return later(r ? r.blob : null); },
      rec: (id) => later(bank.get(id) || null),
      del: (id) => { bankCalls.del.push(id); return later(true).then(v => { bank.delete(id); return v; }); },
      put: (id, blob, mt) => { bank.set(id, { blob, at: Date.now(), mt: mt || '' }); return Promise.resolve(); },
    },
  };
  const fetchStub = (url, o) => {
    const m = /files\/([^?]+)\?(alt=media|fields=thumbnailLink)/.exec(url);
    const id = m && m[1], kind = m ? (m[2] === 'alt=media' ? 'full' : 'address') : 'other';
    net.push({ kind, id, t: Date.now() });
    if (opts.stall && opts.stall[id] && kind === 'full') return new Promise((res, rej) => {   // a download that never finishes
      if (o && o.signal) o.signal.addEventListener('abort', () => { net.push({ kind: 'aborted', id }); rej(new Error('aborted')); });
    });
    return new Promise(r => setTimeout(() => r({
      ok: !(opts.fail && opts.fail[id]), status: (opts.fail && opts.fail[id]) || 200,
      json: async () => ({ thumbnailLink: 'https://lh3.example/' + id + '=s220' }),
      blob: async () => ({ size: 2500000, big: id }),
    }), opts.netMs || 5));
  };
  const driveRequest = async (method, p) => {
    net.push({ kind: 'folder', id: p });
    return { files: (opts.folderFiles || []).map(f => Object.assign({}, f)) };
  };
  const urls = { made: 0 };
  const URLx = { createObjectURL: (b) => { urls.made++; return 'blob:' + (b && (b.big || b.tag) || 'x'); }, revokeObjectURL: () => {} };
  const code = pics + '\n' + full + '\n' + folder + '\n'
    + 'return { loadDriveThumb, _thumbQ, _bankQ, _thumbLinkCache, _blobCache, rrBankCheckFresh, driveGetFolderPhotos, '
    + '_rrBankStale: (typeof _rrBankStale === "function" ? _rrBankStale : null), rrPhotoBytesChanged: window.rrPhotoBytesChanged, RR_PHOTO_BANK: (typeof RR_PHOTO_BANK !== "undefined" ? RR_PHOTO_BANK : null) };';
  const api = new Function('window', 'navigator', 'fetch', 'URL', 'accessToken', 'driveRequest', 'rrPhotoDayKeep', '_rrPhotoGen',
    'createImageBitmap', 'document', 'AbortController', 'console', code)(
    win, { onLine: !opts.offline }, fetchStub, URLx, 'tok', driveRequest, () => {}, 0,
    () => Promise.reject(new Error('no canvas here')), {}, AbortController, { error() {}, warn() {}, log() {} });
  if (api.RR_PHOTO_BANK) {
    api.RR_PHOTO_BANK.settleMs = opts.settleMs != null ? opts.settleMs : 30;
    if (opts.waitMs != null) api.RR_PHOTO_BANK.waitMs = opts.waitMs;
    if (opts.fetchMs != null) api.RR_PHOTO_BANK.fetchMs = opts.fetchMs;
  }
  return { api, net, bank, bankCalls, win, urls, count: (k) => net.filter(x => x.kind === k).length };
}
const img = (top) => { const o = { _src: '', onerror: null, isConnected: true, getBoundingClientRect: () => ({ top: top == null ? 100 : top, bottom: (top == null ? 100 : top) + 60 }) }; Object.defineProperty(o, 'src', { get() { return o._src; }, set(v) { o._src = v; } }); return o; };
const box = () => ({ innerHTML: '' });

(async () => {
  console.log('A — the saved copy first, online too');
  {
    const w = world();
    w.bank.set('F1', { blob: { tag: 'saved-F1' }, at: Date.now(), mt: '' });
    const i1 = img();
    const now = w.api.loadDriveThumb('F1', i1, box(), null, 'lo');
    await tick(20);
    ok('A1 a picture the phone has saved shows from the saved copy', i1.src === 'blob:saved-F1', i1.src);
    ok('A2 …with NO Drive request at all (no address ask, no picture, no full photo)', w.net.length === 0, JSON.stringify(w.net));
    ok('A3 …and nothing went into the screen\'s queue', w.api._thumbQ.active === 0 && !w.api._thumbQ.lo.length);
    const i2 = img();
    const again = w.api.loadDriveThumb('F1', i2, box(), null, 'lo');
    ok('A4 a re-draw shows it AT ONCE (no fade, no waiting on the saved-copy store)', again === true && i2.src === 'blob:saved-F1' && now === false);
    // the folder read knows its address too — the saved copy still wins
    const w2 = world({ folderFiles: [{ id: 'F2', name: 'a.jpg', thumbnailLink: 'https://lh3.example/F2=s220', modifiedTime: '2026-01-01T00:00:00Z' }] });
    w2.bank.set('F2', { blob: { tag: 'saved-F2' }, at: Date.now(), mt: '2026-01-01T00:00:00Z' });
    await w2.api.driveGetFolderPhotos('https://drive.google.com/drive/folders/FOLDERX');
    const i3 = img(); w2.api.loadDriveThumb('F2', i3, box(), null, 'lo');
    await tick(20);
    ok('A5 a known address does not beat the saved copy (no network picture)', i3.src === 'blob:saved-F2', i3.src);
  }

  console.log('B — no saved copy: Drive as before, the address asked once at most');
  {
    const w = world();
    const i1 = img(); w.api.loadDriveThumb('N1', i1, box(), null, 'lo');
    await tick(40);
    ok('B1 a picture with no saved copy loads from Drive (its small picture)', /lh3\.example\/N1=s400/.test(i1.src), i1.src);
    ok('B2 …with one address ask when nothing knew the address', w.count('address') === 1);
    const w2 = world({ folderFiles: [{ id: 'N2', name: 'a.jpg', thumbnailLink: 'https://lh3.example/N2=s220', modifiedTime: '2026-01-01T00:00:00Z' }] });
    await w2.api.driveGetFolderPhotos('https://drive.google.com/drive/folders/FOLDERY');
    const i2 = img(); w2.api.loadDriveThumb('N2', i2, box(), null, 'lo');
    await tick(40);
    ok('B3 after a folder read, its picture\'s address is KEPT — no second ask', w2.count('address') === 0 && /N2=s400/.test(i2.src), JSON.stringify(w2.net));
    const i3 = img(); const at = w2.api.loadDriveThumb('N2', i3, box(), null, 'lo');
    ok('B4 …and once the phone knows it has no copy, the next draw uses the address at once', at === true && /N2=s400/.test(i3.src));
  }

  console.log('C — never stale');
  {
    const files = [{ id: 'S1', name: 'a.jpg', thumbnailLink: 'L', modifiedTime: '2026-12-13T10:00:00Z' },
                   { id: 'S2', name: 'b.jpg', thumbnailLink: 'L', modifiedTime: '2026-12-13T10:00:00Z' },
                   { id: 'S3', name: 'c.jpg', thumbnailLink: 'L', modifiedTime: '2026-12-13T10:00:00Z' },
                   { id: 'S4', name: 'd.jpg', thumbnailLink: 'L', modifiedTime: '2026-12-13T10:00:00Z' }];
    const w = world({ folderFiles: files });
    w.bank.set('S1', { blob: { tag: 'old' }, at: Date.parse('2026-12-13T11:00:00Z'), mt: '2026-12-12T09:00:00Z' });   // made from an older version
    w.bank.set('S2', { blob: { tag: 'same' }, at: Date.parse('2026-12-13T11:00:00Z'), mt: '2026-12-13T10:00:00Z' });  // made from this version
    w.bank.set('S3', { blob: { tag: 'pre' }, at: Date.parse('2026-12-13T09:00:00Z'), mt: '' });                       // pre-phonepics copy, saved before the change
    w.bank.set('S4', { blob: { tag: 'pre2' }, at: Date.parse('2026-12-13T12:00:00Z'), mt: '' });                      // pre-phonepics copy, saved after it
    const got = await w.api.driveGetFolderPhotos('https://drive.google.com/drive/folders/FOLDERZ');
    await tick(20);
    ok('C1 the folder read asks Drive for each photo\'s modifiedTime (and hands it on)', /modifiedTime/.test(String(w.net[0].id)) && got[0].modifiedTime === '2026-12-13T10:00:00Z');
    ok('C2 a copy made from an OLDER version of the photo is dropped', !w.bank.has('S1') && w.bankCalls.del.indexOf('S1') >= 0);
    ok('C3 a copy made from THIS version is kept', w.bank.has('S2'));
    ok('C4 an older-style copy saved BEFORE the photo changed is dropped; one saved after is kept', !w.bank.has('S3') && w.bank.has('S4'));
    const i1 = img(); w.api.loadDriveThumb('S1', i1, box(), null, 'lo');
    await tick(40);
    ok('C5 the next draw of a dropped copy loads the NEW picture from Drive (the address the folder read gave)', i1.src === 'L' && w.count('address') === 0, i1.src);
  }

  console.log('D — a saved copy the phone cannot read');
  {
    const w = world();
    w.bank.set('U1', { blob: { tag: 'broken' }, at: Date.now(), mt: '' });
    const i1 = img(); w.api.loadDriveThumb('U1', i1, box(), null, 'lo');
    await tick(20);
    ok('D1 the saved copy is tried first', i1.src === 'blob:broken' && typeof i1.onerror === 'function');
    i1.onerror();
    await tick(40);
    ok('D2 when it will not show, the picture comes from Drive at once', /U1=s400/.test(i1.src), i1.src);
    const i2 = img(); w.api.loadDriveThumb('U1', i2, box(), null, 'lo');
    await tick(40);
    ok('D3 …and that copy is not tried again this visit', i2.src !== 'blob:broken' && /U1=s400/.test(i2.src), i2.src);
  }

  console.log('E — the slow lane');
  {
    const w = world({ netMs: 30, settleMs: 40 });
    // five pictures on screen with no saved copy → each, once shown, asks to be saved
    const shown = ['Q1', 'Q2', 'Q3', 'Q4', 'Q5'].map(id => { const i = img(); w.api.loadDriveThumb(id, i, box(), null, 'lo'); return i; });
    await tick(5);
    let fullWhileBusy = 0, maxAtOnce = 0, sawScreenBusy = false;
    for (let t = 0; t < 60; t++) {
      const busy = !!(w.api._thumbQ.active || w.api._thumbQ.lo.length || w.api._thumbQ.hi.length);
      if (busy) { sawScreenBusy = true; fullWhileBusy = Math.max(fullWhileBusy, w.count('full')); }
      maxAtOnce = Math.max(maxAtOnce, w.api._bankQ.active);
      await tick(10);
    }
    ok('E1 no full photo is downloaded while the screen\'s pictures are still loading', sawScreenBusy && fullWhileBusy === 0, 'full while busy: ' + fullWhileBusy);
    ok('E2 the saving runs ONE at a time', maxAtOnce === 1, String(maxAtOnce));
    await tick(800);
    ok('E3 …and does get done afterwards (every picture shown gets its saved copy fetched)', w.count('full') === 5, String(w.count('full')));
    ok('E4 the screen\'s six slots never carried a saving job', w.api._thumbQ.max === 6 && shown.every(i => /=s400/.test(i.src)));
  }
  async function laneOrder(src) {
    const w = world({ src, netMs: 5, settleMs: 300 });
    ['R1', 'R2', 'R3'].forEach(id => w.api.loadDriveThumb(id, img(2000), box(), null, 'lo'));   // further down the page
    w.api.loadDriveThumb('R4', img(100), box(), null, 'lo');                                      // on screen, loaded last
    await tick(2500);
    const full = w.net.filter(x => x.kind === 'full');
    const gaps = full.slice(1).map((x, i) => x.t - full[i].t);
    return { first: full[0] && full[0].id, n: full.length, maxGap: gaps.length ? Math.max.apply(null, gaps) : -1 };
  }
  {
    // a re-drawn list: the on-screen picture's first <img> is gone, a new one shows the same picture
    const w = world({ netMs: 5, settleMs: 300 });
    ['R1', 'R2'].forEach(id => w.api.loadDriveThumb(id, img(2000), box(), null, 'lo'));
    const gone = img(100); w.api.loadDriveThumb('R3', gone, box(), null, 'lo');
    await tick(60); gone.isConnected = false;
    w.api.loadDriveThumb('R3', img(100), box(), null, 'lo');      // the re-draw
    await tick(2000);
    const f = w.net.filter(x => x.kind === 'full');
    ok('E7 after the list is re-drawn, the picture on screen is still saved first', f[0] && f[0].id === 'R3', JSON.stringify(f.map(x => x.id)));
  }
  {
    const r = await laneOrder();
    ok('E5 the lane saves the picture ON SCREEN first, though it finished loading last', r.first === 'R4' && r.n === 4, JSON.stringify(r));
    ok('E6 it waits for a quiet screen ONCE, not before every picture (gaps well under the wait)', r.maxGap >= 0 && r.maxGap < 200, JSON.stringify(r));
  }

  console.log('F — offline and crop, as before');
  {
    const w = world({ offline: true });
    w.bank.set('O1', { blob: { tag: 'saved-O1' }, at: Date.now(), mt: '' });
    const i1 = img(), b2 = box(), i2 = img();
    w.api.loadDriveThumb('O1', i1, box(), null, 'lo'); w.api.loadDriveThumb('O2', i2, b2, null, 'lo');
    await tick(40);
    ok('F1 offline: a saved picture shows', i1.src === 'blob:saved-O1');
    ok('F2 offline: one never saved shows the "not saved on this device yet" mark, no request', /Not saved on this device yet/.test(b2.innerHTML) && w.net.length === 0);
    const w2 = world();
    w2.bank.set('C1', { blob: { tag: 'before-crop' }, at: Date.now(), mt: '' });
    const i3 = img(); w2.api.loadDriveThumb('C1', i3, box(), null, 'lo'); await tick(20);
    w2.api.rrPhotoBytesChanged('C1', { tag: 'cropped' });
    const i4 = img(); const at = w2.api.loadDriveThumb('C1', i4, box(), null, 'lo');
    ok('F3 a crop on this phone shows itself at once, over the older saved copy', at === true && i4.src === 'blob:cropped', i4.src);
    ok('F4 …and the crop is what the phone saves', w2.bank.get('C1') && w2.bank.get('C1').blob.tag === 'cropped');
  }

  console.log('H — the review findings (2026-12-13): a store that answers late or never, re-draws, stalls, crops');
  async function staleRightAfterRead(src) {
    const w = world({ src, bankDelay: 15, folderFiles: [{ id: 'S1', name: 'a.jpg', thumbnailLink: 'L1', modifiedTime: '2026-12-13T10:00:00Z' }] });
    w.bank.set('S1', { blob: { tag: 'old' }, at: Date.parse('2026-12-13T11:00:00Z'), mt: '2026-12-12T09:00:00Z' });
    await w.api.driveGetFolderPhotos('https://drive.google.com/drive/folders/F');
    const i1 = img(); w.api.loadDriveThumb('S1', i1, box(), null, 'lo');    // drawn straight after the read, as the screens do
    await tick(120);
    const i2 = img(); w.api.loadDriveThumb('S1', i2, box(), null, 'lo');    // and re-drawn
    await tick(60);
    return { first: i1.src, again: i2.src };
  }
  {
    const r = await staleRightAfterRead();
    ok('H1 a copy the folder read found out of date is NOT shown on that same screen, even when the store answers late', r.first !== 'blob:old' && r.again !== 'blob:old' && r.first === 'L1', JSON.stringify(r));
    const w = world({ bankHang: true, waitMs: 60 });
    const i1 = img(); w.api.loadDriveThumb('X1', i1, box(), null, 'lo');
    await tick(150);
    ok('H2 a stuck saved-copy store never leaves a blank picture — Drive after waitMs', /X1=s400/.test(i1.src), i1.src);
    const w3 = world();
    w3.bank.set('U2', { blob: { tag: 'broken' }, at: Date.now(), mt: '' });
    const a = img(); w3.api.loadDriveThumb('U2', a, box(), null, 'lo'); await tick(20);
    const b = img(); const at = w3.api.loadDriveThumb('U2', b, box(), null, 'lo');   // a re-draw before the first errors
    ok('H3a a re-draw shows the saved copy at once…', at === true && b.src === 'blob:broken');
    b.onerror && b.onerror(); await tick(40);
    ok('H3b …and if it will not show, that picture still falls back to Drive', /U2=s400/.test(b.src), b.src);
    const w4 = world({ netMs: 5, settleMs: 20, fetchMs: 150, stall: { T1: true } });
    w4.api.loadDriveThumb('T1', img(100), box(), null, 'lo');
    w4.api.loadDriveThumb('T2', img(2000), box(), null, 'lo');
    await tick(700);
    ok('H4 a stalled saving download is given up after fetchMs and the lane carries on', w4.net.some(x => x.kind === 'aborted' && x.id === 'T1') && w4.net.some(x => x.kind === 'full' && x.id === 'T2'), JSON.stringify(w4.net.filter(x => x.kind !== 'address')));
    const w5 = world({ netMs: 40, settleMs: 10 });
    w5.api.loadDriveThumb('K1', img(100), box(), null, 'lo');
    await tick(80);                                   // its saving download is under way
    w5.api.rrPhotoBytesChanged('K1', { tag: 'cropped' });
    await tick(300);
    ok('H5 a crop on this phone is not overwritten by a saving download that started before it', w5.bank.get('K1') && w5.bank.get('K1').blob.tag === 'cropped', JSON.stringify(w5.bank.get('K1')));
  }
  console.log('G — the saved-copy store');
  {
    ok('G1 photo-inbox-offline.js stores which version a copy was made from (mt) and can read/drop a copy',
       /put: function \(fileId, blob, mt\)/.test(OFF) && /mt: mt \|\| ''/.test(OFF) && /rec: function \(fileId\)/.test(OFF) && /del: function \(fileId\)/.test(OFF));
    ok('G2 every bank save passes the version it was made from', (SRC.match(/_rrThumbCache\.put\(fileId, (small|sm), _rrFileMt\[fileId\] \|\| ''\)/g) || []).length === 2);
  }

  console.log('P — planted offenders');
  {
    // P1 the old rule: the saved copy only offline
    const old1 = SRC.replace("  _rrBankFirst(fileId, imgEl, containerEl, thumbLink, priority);   // phonepics: the saved copy first\n  return false;",
      "  _thumbEnqueue(function() { return _loadDriveThumbSmall(fileId, imgEl, containerEl, thumbLink); }, priority === 'hi' ? 'hi' : 'lo');\n  return false;");
    const p1 = world({ src: old1 }); p1.bank.set('F1', { blob: { tag: 'saved-F1' }, at: Date.now(), mt: '' });
    const pi = img(); p1.api.loadDriveThumb('F1', pi, box(), null, 'lo'); await tick(40);
    ok('P1 the old offline-only rule → A1/A2 go red (Drive asked, network picture shown)', old1 !== SRC && pi.src !== 'blob:saved-F1' && p1.net.length > 0);
    // P2 saving in the screen's slots
    const old2 = SRC.replace("      _bankEnqueue(async function () {", "      _thumbEnqueue(async function () {")
                    .replace("          if (small && small.size && !_rrBankHold[fileId]) { window._rrThumbCache.put(fileId, small, _rrFileMt[fileId] || ''); _rrThumbBanked++; }\n        } catch (e) {}\n      }, imgEl, fileId);",
                             "          if (small && small.size && !_rrBankHold[fileId]) { window._rrThumbCache.put(fileId, small, _rrFileMt[fileId] || ''); _rrThumbBanked++; }\n        } catch (e) {}\n      }, 'lo');");
    if (old2.indexOf("}, imgEl, fileId);") >= 0) throw new Error('P2 plant did not take');
    const p2 = world({ src: old2, netMs: 30 });
    ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7'].forEach(id => p2.api.loadDriveThumb(id, img(), box(), null, 'lo'));
    let fwb = 0;
    for (let t = 0; t < 40; t++) { if (p2.api._thumbQ.active || p2.api._thumbQ.lo.length) fwb = Math.max(fwb, p2.count('full')); await tick(10); }
    ok('P2 saving in the screen\'s own slots → E1 goes red (full photos while the screen loads)', old2 !== SRC && fwb > 0, String(fwb));
    // P3 the folder read without modifiedTime
    const old3 = SRC.replace('fields=files(id,name,thumbnailLink,modifiedTime)', 'fields=files(id,name,thumbnailLink)');
    const p3 = world({ src: old3, folderFiles: [{ id: 'S1', name: 'a', thumbnailLink: 'L' }] });   // Drive sends only what is asked for
    p3.bank.set('S1', { blob: { tag: 'old' }, at: 1, mt: '2020-01-01T00:00:00Z' });
    await p3.api.driveGetFolderPhotos('https://drive.google.com/drive/folders/X'); await tick(20);
    ok('P3 a folder read that does not ask for modifiedTime → C1/C2 go red (stale copy kept)', old3 !== SRC && p3.bank.has('S1') && !/modifiedTime/.test(String(p3.net[0].id)));
    // P4 no fallback when the saved copy will not show
    const old4 = SRC.replace("    fallback();\n  };\n  imgEl.src = url;", "  };\n  imgEl.src = url;");
    const p4 = world({ src: old4 }); p4.bank.set('U1', { blob: { tag: 'broken' }, at: Date.now(), mt: '' });
    const pj = img(); p4.api.loadDriveThumb('U1', pj, box(), null, 'lo'); await tick(20); if (pj.onerror) pj.onerror(); await tick(40);
    ok('P4 no fallback for an unreadable copy → D2 goes red (picture stays broken)', old4 !== SRC && pj.src === 'blob:broken');
    // P5 the folder read throws the address away again
    const old5 = SRC.replace("    if (f.thumbnailLink) _thumbLinkCache[f.id] = f.thumbnailLink;\n", '');
    const p5 = world({ src: old5, folderFiles: [{ id: 'N2', name: 'a', thumbnailLink: 'https://lh3.example/N2=s220', modifiedTime: '2026-01-01T00:00:00Z' }] });
    await p5.api.driveGetFolderPhotos('https://drive.google.com/drive/folders/Y');
    p5.api.loadDriveThumb('N2', img(), box(), null, 'lo'); await tick(40);
    ok('P5 a folder read that forgets the address → B3 goes red (asked again)', old5 !== SRC && p5.count('address') === 1);
    // P6 the known address used before the saved copy
    const old6 = SRC.replace("    if (window._rrThumbCache && typeof window._rrThumbCache.get === 'function' && !_rrBankMiss[fileId] && !_rrBankBad[fileId]) return false;\n", '');
    const p6 = world({ src: old6, folderFiles: [{ id: 'F2', name: 'a', thumbnailLink: 'https://lh3.example/F2=s220', modifiedTime: '2026-01-01T00:00:00Z' }] });
    p6.bank.set('F2', { blob: { tag: 'saved-F2' }, at: Date.now(), mt: '2026-01-01T00:00:00Z' });
    await p6.api.driveGetFolderPhotos('https://drive.google.com/drive/folders/X');
    const pk = img(); p6.api.loadDriveThumb('F2', pk, box(), null, 'lo'); await tick(20);
    ok('P6 a known address used before the saved copy → A5 goes red', old6 !== SRC && pk.src !== 'blob:saved-F2', pk.src);
  }

  {
    const old7 = SRC.replace('var job = _bankQ.q.splice(_bankPick(), 1)[0], task = job.task;', 'var job = _bankQ.q.splice(0, 1)[0], task = job.task;');
    const r7 = await laneOrder(old7);
    ok('P7 the lane in load order → E5 goes red', old7 !== SRC && r7.first !== 'R4', JSON.stringify(r7));
    const old8 = SRC.replace('}, Math.max(0, RR_PHOTO_BANK.settleMs - quiet));', '}, RR_PHOTO_BANK.settleMs);');
    const r8 = await laneOrder(old8);
    ok('P8 a wait before every picture → E6 goes red', old8 !== SRC && r8.maxGap >= 250, JSON.stringify(r8));
    const old9 = SRC.replace('if (_rrThumbTried[fileId]) { if (_bankEls[fileId]) _bankFollow(fileId, imgEl); return; }', 'if (_rrThumbTried[fileId]) return;');
    const w9 = world({ src: old9, netMs: 5, settleMs: 300 });
    ['R1', 'R2'].forEach(id => w9.api.loadDriveThumb(id, img(2000), box(), null, 'lo'));
    const g9 = img(100); w9.api.loadDriveThumb('R3', g9, box(), null, 'lo');
    await tick(60); g9.isConnected = false; w9.api.loadDriveThumb('R3', img(100), box(), null, 'lo');
    await tick(2000);
    const f9 = w9.net.filter(x => x.kind === 'full');
    ok('P9 a job that does not follow the re-drawn picture → E7 goes red', old9 !== SRC && f9[0] && f9[0].id !== 'R3', JSON.stringify(f9.map(x => x.id)));
  }

  {
    const p10 = SRC.replace("    if (!_rrBankHold[fileId] && _rrBankStale(rec, _rrFileMt[fileId])) {", "    if (false) {");
    const r10 = await staleRightAfterRead(p10);
    ok('P10 the draw not checking the folder read\'s version → H1 goes red', p10 !== SRC && (r10.first === 'blob:old' || r10.again === 'blob:old'), JSON.stringify(r10));
    const p11 = SRC.replace("var t = setTimeout(function () { if (done) return; done = true; net(); }, RR_PHOTO_BANK.waitMs);", "var t = 0;");
    const w11 = world({ src: p11, bankHang: true, waitMs: 60 }); const i11 = img(); w11.api.loadDriveThumb('X1', i11, box(), null, 'lo'); await tick(150);
    ok('P11 no wait limit on the store → H2 goes red (blank picture)', p11 !== SRC && i11.src === '', i11.src);
    const p12 = SRC.replace("      _bankShow(fileId, imgEl, _bankUrl[fileId], function () { _thumbEnqueue(function () { return _loadDriveThumbSmall(fileId, imgEl, containerEl, thumbLink); }, 'lo'); });", "      imgEl.src = _bankUrl[fileId];");
    const w12 = world({ src: p12 }); w12.bank.set('U2', { blob: { tag: 'broken' }, at: Date.now(), mt: '' });
    w12.api.loadDriveThumb('U2', img(), box(), null, 'lo'); await tick(20);
    const b12 = img(); w12.api.loadDriveThumb('U2', b12, box(), null, 'lo'); b12.onerror && b12.onerror(); await tick(40);
    ok('P12 a re-draw without the fallback → H3b goes red', p12 !== SRC && b12.src === 'blob:broken', b12.src);
    const p13 = SRC.replace("{ headers: { Authorization: 'Bearer ' + accessToken }, signal: ac ? ac.signal : undefined }", "{ headers: { Authorization: 'Bearer ' + accessToken } }");
    const w13 = world({ src: p13, netMs: 5, settleMs: 20, fetchMs: 150, stall: { T1: true } });
    w13.api.loadDriveThumb('T1', img(100), box(), null, 'lo'); w13.api.loadDriveThumb('T2', img(2000), box(), null, 'lo'); await tick(700);
    ok('P13 a saving download with no time limit → H4 goes red (lane stuck)', p13 !== SRC && !w13.net.some(x => x.kind === 'full' && x.id === 'T2'));
    const p14 = SRC.replace("if (small && small.size && !_rrBankHold[fileId]) {", "if (small && small.size) {");
    const w14 = world({ src: p14, netMs: 40, settleMs: 10 });
    w14.api.loadDriveThumb('K1', img(100), box(), null, 'lo'); await tick(80); w14.api.rrPhotoBytesChanged('K1', { tag: 'cropped' }); await tick(300);
    ok('P14 a download allowed to overwrite a crop → H5 goes red', p14 !== SRC && w14.bank.get('K1') && w14.bank.get('K1').blob.tag !== 'cropped');
  }

  console.log('\nphonepics: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
