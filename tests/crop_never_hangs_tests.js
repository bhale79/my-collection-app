#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// THE CROP SCREEN NEVER HANGS — 2026-11-29 (cropnohang)   (real Chromium, the
// REAL app, the REAL Cropper 1.6.1 and the REAL photo-crop.js against the
// stand-in Drive of tests/lib/crop-original-lib.js)
//
// Bob (Android 10, Chrome 158), problem report 2026-11-29: "Tried to crop. Just
// said loading picture. Never came up." His trail: ✂, eight seconds, Apply crop,
// back on the item page. A picture the browser cannot draw fired the image's
// error event, which _openCropper ignored unless it came from its own smaller
// copy — "Loading photo…" forever — and Apply crop on the empty screen closed it
// without a word. PLAN_2026-11-29_CROP_NEVER_HANGS.md.
//
// THE RULES, each run for real:
//   N · a picture that cannot be drawn ends the wait at once: a plain message
//       and Close; nothing written; Close = Cancel; the problem-report trail
//       gets ONE line with the picture's type and size (never a name)
//   G · a good picture opens and crops exactly as before
//   L · until the picture is up only Cancel works — Apply is dimmed and inert
//   S · a picture that never answers ends at the time limit ("too slow"); one
//       that arrives after the message builds nothing
//   F · an ORIGINAL that cannot be drawn falls back to the CURRENT picture once
//       (no Restore, no box from the original's frame); both bad → the message
//   PLANTED · the old "ignore the error" line, no time limit, Apply acting
//       before the picture is up, no fallback — each must turn a rule red.
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  crop_never_hangs_tests needs playwright and it is not installed.'); process.exit(1); }
const L = require('./lib/crop-original-lib.js');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail))); cond ? pass++ : fail++; }

const CROP = fs.readFileSync(path.join(L.APP, 'photo-crop.js'), 'utf8');
const CFG = fs.readFileSync(path.join(L.APP, 'config.js'), 'utf8');
// A planted copy of photo-crop.js: every [from, to] must occur exactly once.
function variant(label, pairs) {
  let src = CROP, ok = true;
  pairs.forEach(([from, to]) => {
    const n = src.split(from).length - 1;
    if (n !== 1) { ok = false; T('PLANTED ' + label + ': the anchor is in the source exactly once', false, { from: from.slice(0, 90), found: n }); }
    else src = src.replace(from, to);
  });
  if (ok) T('PLANTED ' + label + ': the anchors are in the source exactly once', true);
  return ok ? { 'photo-crop.js': src } : null;
}
const LIMIT_LINE = 'var _RR_CROP_OPEN_LIMIT_MS = 20000;';
const SHORT_LIMIT = [LIMIT_LINE, 'var _RR_CROP_OPEN_LIMIT_MS = 1500;'];   // the same rule, a test-sized wait

// Bytes a browser cannot draw: the start of an iPhone (HEIC) file and nothing else.
const HEIC = Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63, 0, 0, 0, 0, 0x6d, 0x69, 0x66, 0x31, 0x68, 0x65, 0x69, 0x63, 1, 2, 3, 4, 5, 6, 7, 8]);

async function jpegBytes(pg, w, h) {
  const b64 = await pg.evaluate(({ w, h }) => __photo(w, h).split(',')[1], { w, h });
  return Buffer.from(b64, 'base64');
}
// The screen's state, polled until `want` says yes or the time runs out.
async function screenWhen(pg, want, maxMs) {
  return pg.evaluate(({ want, maxMs }) => new Promise(res => {
    const t0 = Date.now();
    const look = () => {
      const ov = document.querySelector('[data-rr-crop-loading]');
      const cant = document.getElementById('_rrCropCant');
      const ap = document.getElementById('_rrCropApply');
      const img = document.getElementById('_rrCropImg');
      return {
        open: !!document.getElementById('_rrCropStage'),
        waiting: !!document.getElementById('_rrCropWait'),
        cant: cant ? cant.textContent : null,
        closeBtn: !!document.getElementById('_rrCropCantClose'),
        failed: ov ? ov.getAttribute('data-rr-crop-failed') : null,
        loading: ov ? ov.getAttribute('data-rr-crop-loading') : null,
        applyShown: !!(ap && ap.style.display !== 'none'),
        applyDim: ap ? ap.style.opacity : null, applyPE: ap ? ap.style.pointerEvents : null,
        built: !!(img && img.cropper && img.cropper.ready),
        hint: (document.getElementById('_rrCropHint') || {}).textContent || '',
        restoreShown: !!(document.getElementById('_rrCropRestore') && document.getElementById('_rrCropRestore').style.display !== 'none'),
        ms: Date.now() - t0,
      };
    };
    (function poll() {
      const s = look();
      const ok = want === 'cant' ? !!s.cant : want === 'built' ? s.built : want === 'closed' ? !s.open : want === 'open' ? s.open : false;
      if (ok || Date.now() - t0 > maxMs) return res(Object.assign(s, { reached: ok }));
      setTimeout(poll, 60);
    })();
  }), { want, maxMs });
}
const notes = pg => pg.evaluate(() => (typeof errReportCrumbs === 'function' ? errReportCrumbs() : []).filter(c => c.kind === 'note').map(c => c.text));
const wrote = (D, k) => D.since(k).filter(s => /^(POST|PATCH|DELETE)/.test(s));
const cfgText = key => { const m = new RegExp(key + ":\\s*'([^']*)'").exec(CFG.slice(CFG.indexOf('const RR_CROP_CANT_OPEN'))); return m ? m[1].replace(/\\u2019/g, '’').replace(/\\u2014/g, '—') : null; };

// Serve a picture from a test address after `ms` (never, when ms is null).
async function slowRoute(pg, host, bytes, ms) {
  await pg.route('https://' + host + '/**', r => {
    if (ms == null) return;   // never answers
    setTimeout(() => r.fulfill({ status: 200, contentType: 'image/jpeg', body: bytes, headers: { 'Access-Control-Allow-Origin': '*' } }).catch(() => {}), ms);
  });
}
// Open the screen straight on a URL; results land on window.__r.
const openUrl = (pg, u) => pg.evaluate(u => {
  window.__r = { result: 0, cancel: 0 };
  _openCropper(u, function () { window.__r.result++; }, function () { window.__r.cancel++; });
}, u);

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const D = L.makeDrive();
  const phone = { w: 412, h: 860 };
  let pg, errs, k, s;

  // ═══ N · a picture that cannot be drawn
  console.log('== N · a picture the browser cannot draw ends the wait, says so, writes nothing ==');
  ({ pg, errs } = await L.openApp(browser, D, phone));
  const fBad = D.create('Bob K648002 ID9 RSV.heic', 'image/heic', HEIC);
  k = D.log.length;
  await pg.evaluate(id => { __open(id); }, fBad);
  s = await screenWhen(pg, 'cant', 8000);
  T('N1  the screen gives up with a plain message instead of "Loading photo…" forever', s.reached && !s.waiting && s.cant && s.cant.indexOf(cfgText('text')) >= 0, s);
  T('N2  …it says the photo has not been changed, and offers Close', s.cant && s.cant.indexOf(cfgText('sub')) >= 0 && s.closeBtn, s);
  T('N3  …Apply crop is gone (nothing to apply), the screen is marked failed', !s.applyShown && s.failed === 'error' && s.loading === '0' && !s.built, s);
  T('N4  …within a few seconds, not the time limit (the error ends it)', s.ms < 6000, s.ms);
  await pg.waitForTimeout(400);
  const n1 = await notes(pg);
  T('N5  the problem-report trail gets ONE line: could not be drawn, its type and size, which copy', n1.length === 1 && /could not be drawn/.test(n1[0]) && /image\/heic/.test(n1[0]) && /\d+ KB/.test(n1[0]) && /current$/.test(n1[0]), n1);
  T('N6  …and never the file name', n1.every(t => !/K648002|Bob|RSV|\.heic/.test(t)), n1);
  await pg.evaluate(() => __press('_rrCropCantClose'));
  const nDone = await pg.evaluate(() => __waitDone(3000).catch(e => ({ err: e.message })));
  s = await screenWhen(pg, 'closed', 2000);
  T('N7  Close closes the screen and reports a cancel (exactly like Cancel)', nDone && nDone.cancelled === true && s.reached, { nDone, s });
  T('N8  nothing was written to Drive', wrote(D, k).length === 0 && D.files[fBad].revisions.length === 1, wrote(D, k));
  T('N9  the screen let go of the app (rebuilds may run again)', await pg.evaluate(() => window._rrCropOpen === false));
  T('N10 no page errors', errs.length === 0, errs);
  await pg.close();

  // ═══ G · a good picture, as before
  console.log('\n== G · a good picture opens and crops exactly as before ==');
  ({ pg, errs } = await L.openApp(browser, D, phone));
  const fGood = D.create('Lionel 2343 ID1 RSV.jpg', 'image/jpeg', await jpegBytes(pg, 1600, 1200));
  k = D.log.length;
  await pg.evaluate(id => { __open(id); }, fGood);
  s = await screenWhen(pg, 'built', 8000);
  T('G1  the picture comes up; no message', s.reached && !s.cant && !s.waiting, s);
  T('G2  the controls are live once it is up (Apply not dimmed, takes taps)', s.loading === '0' && s.applyShown && s.applyDim === '' && s.applyPE === '', s);
  await pg.evaluate(() => { __setBox({ x: 200, y: 150, width: 800, height: 600 }); __press('_rrCropApply'); });
  const gDone = await pg.evaluate(() => __waitDone(8000).catch(e => ({ err: e.message })));
  T('G3  Apply crops and saves as before (a new version on the photo)', gDone && gDone.ok === true && gDone.kind === 'crop' && D.files[fGood].revisions.length === 2, gDone);
  T('G4  no trail line for a picture that opened', (await notes(pg)).length === 0);
  T('G5  no page errors', errs.length === 0, errs);
  await pg.close();

  // ═══ L · while the picture is loading only Cancel works
  console.log('\n== L · until the picture is up, Apply is dimmed and does nothing ==');
  ({ pg, errs } = await L.openApp(browser, D, phone));
  const jp = await jpegBytes(pg, 1200, 900);
  await slowRoute(pg, 'slow.example', jp, 2500);
  await openUrl(pg, 'https://slow.example/p.jpg');
  s = await screenWhen(pg, 'open', 1000);
  T('L1  while loading: "Loading photo…", the screen marked loading, Apply dimmed and taking no taps', s.open && s.waiting && s.loading === '1' && s.applyDim === '0.35' && s.applyPE === 'none', s);
  await pg.evaluate(() => document.getElementById('_rrCropApply').click());   // a click that gets past the dimming
  await pg.waitForTimeout(300);
  s = await screenWhen(pg, 'open', 200);
  const lr = await pg.evaluate(() => window.__r);
  T('L2  Apply pressed before the picture is up does NOTHING — the screen stays, no result, no cancel', s.open && lr.result === 0 && lr.cancel === 0, { s, lr });
  s = await screenWhen(pg, 'built', 9000);
  T('L3  the picture arrives and the screen comes alive', s.reached && s.loading === '0' && s.applyDim === '', s);
  await pg.evaluate(() => __press('_rrCropApply'));
  await pg.waitForTimeout(800);
  T('L4  …and now Apply crops (one result)', (await pg.evaluate(() => window.__r)).result === 1);
  // Cancel during loading still closes, and a late picture does nothing
  await slowRoute(pg, 'slow2.example', jp, 1500);
  await openUrl(pg, 'https://slow2.example/p.jpg');
  await screenWhen(pg, 'open', 1000);
  await pg.evaluate(() => __press('_rrCropCancel'));
  await pg.waitForTimeout(2500);
  s = await screenWhen(pg, 'closed', 200);
  const lc = await pg.evaluate(() => window.__r);
  T('L5  Cancel works while loading: closed, one cancel; the late picture built nothing', s.reached && lc.cancel === 1 && lc.result === 0, { s, lc });
  T('L6  no page errors', errs.length === 0, errs);
  await pg.close();

  // ═══ S · the time limit (a test-sized copy of the same rule: 1.5 s)
  console.log('\n== S · a picture that never answers ends at the time limit ==');
  const short = variant('test-sized limit', [SHORT_LIMIT]);
  ({ pg, errs } = await L.openApp(browser, D, Object.assign({ files: short }, phone)));
  await slowRoute(pg, 'never.example', null, null);
  await openUrl(pg, 'https://never.example/p.jpg');
  s = await screenWhen(pg, 'cant', 6000);
  T('S1  a picture that never answers: the screen gives up at the limit and says it is taking too long', s.reached && s.failed === 'slow' && s.cant.indexOf(cfgText('slowText')) >= 0 && s.closeBtn, s);
  T('S2  …at the limit, not before it', s.ms >= 1000 && s.ms < 5000, s.ms);
  await pg.waitForTimeout(200);
  const sN = await notes(pg);
  T('S3  the trail says "too slow" (no type: the picture never came)', sN.length === 1 && /too slow/.test(sN[0]) && /unknown type/.test(sN[0]), sN);
  await pg.evaluate(() => __press('_rrCropCantClose'));
  T('S4  Close: one cancel', (await pg.evaluate(() => window.__r)).cancel === 1);
  // a picture that arrives AFTER the message builds nothing
  await slowRoute(pg, 'late.example', jp, 3000);
  await openUrl(pg, 'https://late.example/p.jpg');
  await screenWhen(pg, 'cant', 6000);
  await pg.waitForTimeout(3500);
  s = await screenWhen(pg, 'cant', 200);
  T('S5  a picture that arrives after the message builds nothing — the message stays, no crop tool behind it', s.cant && !s.built && !s.applyShown, s);
  T('S6  no page errors', errs.length === 0, errs);
  await pg.close();

  // ═══ F · an original that cannot be drawn
  console.log('\n== F · a cropped photo whose ORIGINAL will not draw opens on the current picture ==');
  ({ pg, errs } = await L.openApp(browser, D, phone));
  const cur = await jpegBytes(pg, 1000, 750);
  const fOrig = D.create('Atlas 6337-1 ID4 RSV.jpg', 'image/heic', HEIC, { rrBox: '100,100,500,400,0.0,4032' });
  D.files[fOrig].revisions.push({ id: 'r2', modifiedTime: new Date(D._t += 1000).toISOString(), keepForever: false, bytes: cur, mimeType: 'image/jpeg' });
  D.files[fOrig].revisions[0].keepForever = true;
  k = D.log.length;
  await pg.evaluate(id => { __open(id); }, fOrig);
  s = await screenWhen(pg, 'built', 9000);
  T('F1  the screen opens — on the CURRENT picture (1000x750), not a message', s.reached && !s.cant, s);
  const fNat = await pg.evaluate(() => { const c = document.getElementById('_rrCropImg').cropper; const d = c.getImageData(); return [d.naturalWidth, d.naturalHeight]; });
  T('F2  …it is the current picture', fNat[0] === 1000 && fNat[1] === 750, fNat);
  T('F3  …it says so, and offers no Restore (the original cannot be shown here)', s.hint === cfgText('fallbackHint') && !s.restoreShown, s);
  T('F4  it asked for the original first, then fetched the current picture', D.since(k).some(x => /revisions\/r1\?alt=media$/.test(x)) && D.since(k).some(x => x === 'GET files/' + fOrig + '?alt=media'), D.since(k));
  await pg.waitForTimeout(300);
  const fN = await notes(pg);
  T('F5  the trail names the ORIGINAL as the copy that would not open', fN.length === 1 && /image\/heic/.test(fN[0]) && /original$/.test(fN[0]), fN);
  await pg.evaluate(() => { __setBox({ x: 100, y: 100, width: 600, height: 400 }); __press('_rrCropApply'); });
  const fDone = await pg.evaluate(() => __waitDone(8000).catch(e => ({ err: e.message })));
  T('F6  Apply replaces the current picture (a third version), the original kept', fDone && fDone.ok === true && D.files[fOrig].revisions.length === 3 && D.files[fOrig].revisions[0].keepForever === true, fDone);
  T('F7  …and keeps no box (a box on the current picture is not in the original\'s frame)', !D.files[fOrig].appProperties.rrBox, D.files[fOrig].appProperties);
  T('F8  no page errors', errs.length === 0, errs);
  await pg.close();
  // both copies bad → the message
  ({ pg, errs } = await L.openApp(browser, D, phone));
  const fBoth = D.create('Both bad.heic', 'image/heic', HEIC);
  D.files[fBoth].revisions.push({ id: 'r2', modifiedTime: new Date(D._t += 1000).toISOString(), keepForever: false, bytes: HEIC, mimeType: 'image/heic' });
  k = D.log.length;
  await pg.evaluate(id => { __open(id); }, fBoth);
  s = await screenWhen(pg, 'cant', 9000);
  T('F9  original AND current both undrawable: the message, Close, nothing written', s.reached && s.closeBtn && wrote(D, k).length === 0, { s, w: wrote(D, k) });
  await pg.waitForTimeout(300);
  T('F10 …two trail lines: the original, then the current', (await notes(pg)).map(t => /original$/.test(t) ? 'o' : /current$/.test(t) ? 'c' : '?').join('') === 'oc', await notes(pg));
  T('F11 no page errors', errs.length === 0, errs);
  await pg.close();
  // the download of the current picture stalls → still ends (review 2), with the test-sized limit
  const fStall = D.create('Stall.heic', 'image/heic', HEIC);
  D.files[fStall].revisions.push({ id: 'r2', modifiedTime: new Date(D._t += 1000).toISOString(), keepForever: false, bytes: cur, mimeType: 'image/jpeg' });
  const stallCheck = async (files) => {
    const o = await L.openApp(browser, D, Object.assign({ files }, phone));
    await o.pg.route('https://www.googleapis.com/drive/v3/files/' + fStall + '?alt=media', () => {});   // never answers
    await o.pg.evaluate(id => { __open(id); }, fStall);
    const r = await screenWhen(o.pg, 'cant', 6000);
    await o.pg.close();
    return { s: r, errs: o.errs };
  };
  const st = await stallCheck(short);
  T('F12 the original will not draw AND the current picture never downloads: ends at the limit as "too slow", with Close', st.s.reached && st.s.failed === 'slow' && st.s.closeBtn && st.s.cant.indexOf(cfgText('slowText')) >= 0, st.s);
  T('F13 no page errors', st.errs.length === 0, st.errs);
  // a caller whose Cancel carries on keeps its own word on the button
  ({ pg, errs } = await L.openApp(browser, D, phone));
  await pg.evaluate(() => { window.__r = { result: 0, cancel: 0 }; _openCropper(URL.createObjectURL(new Blob([new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112])], { type: 'image/heic' })), () => window.__r.result++, () => window.__r.cancel++, { cancelLabel: 'Use whole photo' }); });
  await screenWhen(pg, 'cant', 6000);
  T('F14 a caller whose Cancel goes on ("Use whole photo") keeps that word instead of Close', await pg.evaluate(() => (document.getElementById('_rrCropCantClose') || {}).textContent === 'Use whole photo'));
  await pg.close();

  // ═══ PLANTED — each old way must turn a rule red
  console.log('\n== PLANTED ==');
  // P1 · the old line: ignore the picture's error
  let v = variant('ignore the error (the old line)', [["        // not read). This used to return here and leave \"Loading photo…\" up for good.\n        _fail('error');", '        return;']]);
  if (v) {
    ({ pg } = await L.openApp(browser, D, Object.assign({ files: v }, phone)));
    await pg.evaluate(id => { __open(id); }, D.create('p1.heic', 'image/heic', HEIC));
    s = await screenWhen(pg, 'cant', 6000);
    T('PLANTED P1 caught: with the error ignored the screen sits on "Loading photo…" (N1 would be red)', !s.reached && s.waiting, s);
    await pg.close();
  }
  // P2 · no time limit
  v = variant('no time limit', [SHORT_LIMIT, ["  var _limitT = setTimeout(function () { _fail('slow'); }, _RR_CROP_OPEN_LIMIT_MS);\n", '  var _limitT = null;\n']]);
  if (v) {
    ({ pg } = await L.openApp(browser, D, Object.assign({ files: v }, phone)));
    await slowRoute(pg, 'never.example', null, null);
    await openUrl(pg, 'https://never.example/p.jpg');
    s = await screenWhen(pg, 'cant', 4000);
    T('PLANTED P2 caught: with no limit a picture that never answers waits for good (S1 would be red)', !s.reached && s.waiting, s);
    await pg.close();
  }
  // P3 · Apply acts before the picture is up
  v = variant('Apply before the picture is up', [["    if (!_ready || _failed) return;              // 2026-11-29 (cropnohang): nothing to crop yet — never a silent close\n", '']]);
  if (v) {
    ({ pg } = await L.openApp(browser, D, Object.assign({ files: v }, phone)));
    await slowRoute(pg, 'slow.example', jp, 2500);
    await openUrl(pg, 'https://slow.example/p.jpg');
    await screenWhen(pg, 'open', 1000);
    await pg.evaluate(() => document.getElementById('_rrCropApply').click());
    await pg.waitForTimeout(300);
    s = await screenWhen(pg, 'open', 200);
    T('PLANTED P3 caught: Apply before the picture is up closes the screen without a word (L2 would be red)', !s.open, s);
    await pg.close();
  }
  // P4 · no fallback to the current picture
  v = variant('no fallback', [['    fallback: showingOriginal ? function () {', '    fallback: false ? function () {']]);
  if (v) {
    ({ pg } = await L.openApp(browser, D, Object.assign({ files: v }, phone)));
    const fP4 = D.create('p4.jpg', 'image/heic', HEIC);
    D.files[fP4].revisions.push({ id: 'r2', modifiedTime: new Date(D._t += 1000).toISOString(), keepForever: false, bytes: cur, mimeType: 'image/jpeg' });
    await pg.evaluate(id => { __open(id); }, fP4);
    s = await screenWhen(pg, 'built', 6000);
    T('PLANTED P4 caught: with no fallback an undrawable original never shows the current picture (F1 would be red)', !s.reached && !!s.cant, s);
    await pg.close();
  }

  // P5 · the fallback download with no limit (review 2)
  v = variant('fallback download with no limit', [SHORT_LIMIT, ["      _limitT = setTimeout(function () { _fail('slow'); }, _RR_CROP_OPEN_LIMIT_MS);\n      _gen++;", '      _gen++;']]);
  if (v) {
    const p5 = await stallCheck(v);
    T('PLANTED P5 caught: with no limit on the fallback download the screen waits for good (F12 would be red)', !p5.s.reached && p5.s.waiting, p5.s);
  }

  // ═══ the wording lives in ONE place
  console.log('\n== wording ==');
  T('W1  the screen\'s words come from RR_CROP_CANT_OPEN in the config file (text, slowText, sub, close, fallbackHint)',
    ['text', 'slowText', 'sub', 'close', 'fallbackHint'].every(kk => !!cfgText(kk)) && /RR_CROP_CANT_OPEN/.test(CROP));
  T('W2  no "AI" in the new words', ['text', 'slowText', 'sub', 'close', 'fallbackHint'].every(kk => !/\bAI\b/.test(cfgText(kk) || '')));

  await browser.close();
  console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
