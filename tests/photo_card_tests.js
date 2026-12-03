#!/usr/bin/env node
// ══════════════════════════════════════════════════════════════════════════
// The Dashboard card "Items with Photos" counts REAL pictures (photocard)
// (real Chromium, the REAL app)
//
// [stated] Brad 2026-12-02 14:20 CT "yes": the card counted every item with a
// photo-folder LINK, so customer Tony's items linked to EMPTY folders counted as
// "with photos". It now counts an item only when its folder holds a picture,
// asked in the background at most once a day per folder.
//
// Owner: drive.js — the day memory (rrPhotoDayKeep / rrPhotoDayKnown /
// rrPhotoDayForget; every folder read refreshes it, a photo change forgets it, a
// read across a Drive change is not kept); dashboard.js — the card
// (_dashPhotoFigures / _dashPhotoCheck / _dashPhotoPaint).
//   D0  first look: only the remembered thumbnail counts; the rest "checking…"
//   D1  after the check: empty folders don't count; a failed read is "couldn't be checked"
//   D2  the day memory is saved (yes / no; never a failed read)
//   D3  the next visit the same day asks only the folder that failed
//   D4  a day later the "no picture" folders are asked again; D4b a week later all of them
//   D11 no sign-in pass: nothing asked; D12 a failed read is asked again 10 minutes later
//   D5  a photo change forgets that folder's day answer (and re-asks a failed one)
//   D6  a read on its way across a Drive change is not kept (both read paths)
//   D7  the card fills in where it stands (no dashboard rebuild)
//   D8  offline: nothing asked, "not checked (offline)"
//   D9  the item page's own folder reads refresh the day memory too
//   D10 an answer thrown away mid-check (Drive changed) is asked once more
//   P   planted offenders — each turns its check red
// ══════════════════════════════════════════════════════════════════════════
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  photo_card_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function ok(n, cond, extra) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (extra == null ? '' : String(extra)).slice(0, 900))); cond ? pass++ : fail++; }

const F = (id) => 'https://drive.google.com/drive/folders/' + id;
const LINKS = { EMPTY: F('EMPTY_aaaa'), FULL: F('FULL_bbbbb'), BROKEN: F('BROKEN_ccc'), FULL2: F('FULL_ddddd'), FULL3: F('FULL_thumb'), FULL4: F('FULL_eeeee'), X: F('XDIRECT_ff'), Y: F('YDIRECT_gg'), FULL5: F('FULL_hhhhh') };

async function scenario(pg) {
  return pg.evaluate(async (L) => {
    const R = {};
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const pd = (inv, n, x) => Object.assign({ owned: true, itemNum: n, variation: '', era: 'pw', manufacturer: 'Lionel', inventoryId: String(inv), row: inv + 1, condition: '7' }, x || {});
    state.personalSheetId = 'SHEETPC';
    RR_PHOTO_DAY.saveMs = 60;   // the app saves 1.5 s after the last answer; the test need not wait that long
    state.personalData = {
      '101': pd(101, '2343', { photoItem: L.EMPTY }),     // a link to an EMPTY folder (Tony's case)
      '102': pd(102, '2343', { photoItem: L.FULL }),      // a folder with a picture
      '103': pd(103, '2343'),                             // no link
      '104': pd(104, '2343', { photoItem: L.BROKEN }),    // the read fails
      '201': pd(201, '6464', { photoItem: L.FULL2 }),
      '202': pd(202, '6464', { photoItem: L.FULL3 }),     // its thumbnail is already remembered
      '301': pd(301, '726', { owned: false, photoItem: L.FULL4 }),   // not owned: never counted or asked
    };
    try { localStorage.setItem('lv_thumb_fids:SHEETPC', JSON.stringify({ '202': 'FID202' })); localStorage.setItem('lv_thumb_fids:SHEETPC:seen', JSON.stringify({ '202': Date.now() })); } catch (e) {}
    window._thumbFidCache = null; window._thumbSeenCache = null;
    window.accessToken = 'test-token';
    const calls = [];
    const fake = async (l) => {
      calls.push(l);
      await sleep(40);
      if (/BROKEN/.test(l)) return null;
      return /FULL/.test(l) ? [{ id: 'P-' + l.slice(-5), name: 'a.jpg' }] : [];
    };
    const realGet = window.driveGetFolderPhotos, realReq = window.driveRequest;
    window.driveGetFolderPhotos = fake;
    rrFolderReadForget();
    const card = CARD_CATALOG.find(c => c.id === 'photos');
    const host = document.createElement('div'); document.body.appendChild(host);
    const read = () => ({ v: (host.querySelector('[data-rr-photocard="value"]') || {}).textContent, s: (host.querySelector('[data-rr-photocard="sub"]') || {}).textContent });
    const dayRaw = () => { try { return JSON.parse(localStorage.getItem('lv_photo_day:SHEETPC') || '{}'); } catch (e) { return {}; } };

    // D0 / D7 — the first look, then the card fills in where it stands
    host.innerHTML = card.compute(state).html;
    R.d0 = read();
    await sleep(250);
    R.d1 = Object.assign(read(), { calls: calls.slice() });

    // D2 — saved a moment later
    await sleep(250);
    R.d2 = dayRaw();

    // D3 — the next visit the same day (this visit's answers gone, the memory read back)
    rrFolderReadForget(); window._dashPhotoFailed = {}; window._rrPhotoDayCache = null; calls.length = 0;
    host.innerHTML = card.compute(state).html;
    R.d3a = read();
    await sleep(250);
    R.d3 = Object.assign(read(), { calls: calls.slice() });

    // D4 — a day later
    await sleep(250);
    const aged = dayRaw(); Object.keys(aged).forEach(k => { aged[k][0] -= 25 * 3600; });
    localStorage.setItem('lv_photo_day:SHEETPC', JSON.stringify(aged));
    localStorage.setItem('lv_thumb_fids:SHEETPC:seen', JSON.stringify({ '202': Date.now() - 25 * 3600 * 1000 }));
    rrFolderReadForget(); window._dashPhotoFailed = {}; window._rrPhotoDayCache = null; window._thumbSeenCache = null; calls.length = 0;
    host.innerHTML = card.compute(state).html;
    await sleep(250);
    R.d4 = Object.assign(read(), { calls: calls.slice().sort() });

    // D4b — a week later every "has a picture" answer is asked again too
    await sleep(250);
    const aged2 = dayRaw(); Object.keys(aged2).forEach(k => { aged2[k][0] -= 7 * 24 * 3600 + 60; });
    localStorage.setItem('lv_photo_day:SHEETPC', JSON.stringify(aged2));
    localStorage.setItem('lv_thumb_fids:SHEETPC:seen', JSON.stringify({ '202': Date.now() - 25 * 3600 * 1000 }));
    rrFolderReadForget(); window._dashPhotoFailed = {}; window._rrPhotoDayCache = null; window._thumbSeenCache = null; calls.length = 0;
    host.innerHTML = card.compute(state).html;
    await sleep(250);
    R.d4b = Object.assign(read(), { calls: calls.slice().sort() });

    // D12 — a failed read is asked again 10 minutes later (not only after a reload)
    calls.length = 0; rrFolderReadForget();
    host.innerHTML = card.compute(state).html; await sleep(300);
    R.d12a = calls.length;
    Object.keys(window._dashPhotoFailed).forEach(k => { window._dashPhotoFailed[k] -= 11 * 60 * 1000; });
    rrFolderReadForget();
    host.innerHTML = card.compute(state).html; await sleep(300);
    R.d12b = calls.slice();

    // D5 — a photo change on a copy forgets its folder's day answer, and re-asks a failed one
    R.d5a = rrPhotoDayKnown(L.EMPTY);
    rrThumbBust(state.personalData['101']);
    R.d5b = rrPhotoDayKnown(L.EMPTY);
    R.d5c = _dashPhotoFigures(state).failed;
    rrThumbBust(state.personalData['104']);
    const f5 = _dashPhotoFigures(state);
    R.d5d = { failed: f5.failed, ask: f5.ask.slice().sort() };

    // D6 — a read on its way when Drive changes is not kept (the shared read, and the direct read)
    const slow = rrFolderPhotosOnce(L.FULL4);
    rrPhotoDriveChanged();
    await slow;
    R.d6a = rrPhotoDayKnown(L.FULL4);
    window.driveGetFolderPhotos = realGet;
    window.driveRequest = async (m, u) => { rrPhotoDriveChanged(); await sleep(10); return { files: [{ id: 'Q', name: 'q.jpg' }] }; };
    await window.driveGetFolderPhotos(L.Y);
    R.d6b = rrPhotoDayKnown(L.Y);

    // D9 — the item page's own read (driveGetFolderPhotos, not the shared read) refreshes the memory
    window.driveRequest = async () => ({ files: [] });
    await window.driveGetFolderPhotos(L.X);
    R.d9 = rrPhotoDayKnown(L.X);
    window.driveRequest = realReq;
    window.driveGetFolderPhotos = fake;

    // D8 — offline: nothing asked
    rrFolderReadForget(); window._dashPhotoFailed = {}; window._rrPhotoDayCache = null; calls.length = 0;
    localStorage.removeItem('lv_photo_day:SHEETPC'); window._rrPhotoDayCache = null;
    window._offlineMode = true;
    host.innerHTML = card.compute(state).html;
    await sleep(300);
    R.d8 = Object.assign(read(), { calls: calls.length });
    window._offlineMode = false;

    // D11 — no Google sign-in pass at that moment (renewing / back from sleep): nothing asked, nothing marked failed
    calls.length = 0; window.accessToken = '';
    host.innerHTML = card.compute(state).html;
    await sleep(300);
    R.d11 = Object.assign(read(), { calls: calls.length, failedMarks: Object.keys(window._dashPhotoFailed).length });
    window.accessToken = 'test-token';

    // D10 — Drive changes in the middle of the card's check: that folder is asked once more
    rrFolderReadForget(); window._dashPhotoFailed = {}; calls.length = 0;
    state.personalData = { '501': pd(501, '2343', { photoItem: L.FULL5 }), '502': pd(502, '2343', { photoItem: L.EMPTY }) };
    let first = true;
    window.driveGetFolderPhotos = async (l) => { const r = await fake(l); if (first && /FULL_hhhhh/.test(l)) { first = false; rrPhotoDriveChanged(); } return r; };
    host.innerHTML = card.compute(state).html;
    await sleep(300);
    R.d10 = Object.assign(read(), { calls: calls.filter(c => /FULL_hhhhh/.test(c)).length });
    window.driveGetFolderPhotos = fake;
    return R;
  }, LINKS);
}

async function openApp(browser, served) {
  const pg = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url(), base = u.split('?')[0];
    if (!u.startsWith('file://')) return r.abort();
    const name = base.split('/').pop();
    if (served && served[name] != null) return r.fulfill({ body: served[name], contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(900);
  return { pg, errs };
}

const J = (a) => JSON.stringify(a);
const RULES = {
  D0: ['first look: only the remembered thumbnail counts (1); the 4 unknown folders say "checking 4 photo folders…"', r => r.d0.v === '1' && /^of 6 items have photos · checking 4 photo folders…$/.test(r.d0.s)],
  D1: ['after the check: 3 with pictures; the empty folder does not count; the failed read "couldn’t be checked"; the thumbnail folder and the unowned item never read', r => r.d1.v === '3' && r.d1.s === 'of 6 items have photos · 1 couldn’t be checked' && r.d1.calls.length === 4 && r.d1.calls.indexOf('https://drive.google.com/drive/folders/FULL_thumb') < 0 && r.d1.calls.indexOf('https://drive.google.com/drive/folders/FULL_eeeee') < 0],
  D2: ['the day memory is saved: yes for pictures, no for the empty folder, nothing for the failed read', r => r.d2.FULL_bbbbb && r.d2.FULL_bbbbb[1] === 1 && r.d2.FULL_ddddd && r.d2.FULL_ddddd[1] === 1 && r.d2.EMPTY_aaaa && r.d2.EMPTY_aaaa[1] === 0 && !r.d2.BROKEN_ccc],
  D3: ['the next visit the same day: 3 at once, and only the failed folder is asked', r => r.d3a.v === '3' && /checking 1 photo folder…$/.test(r.d3a.s) && J(r.d3.calls) === J(['https://drive.google.com/drive/folders/BROKEN_ccc']) && r.d3.v === '3'],
  D4: ['a day later only the "no picture" folder, the failed one and the never-read one are asked (3); "has a picture" answers still hold; the count is the same', r => JSON.stringify(r.d4.calls) === JSON.stringify(['https://drive.google.com/drive/folders/BROKEN_ccc', 'https://drive.google.com/drive/folders/EMPTY_aaaa', 'https://drive.google.com/drive/folders/FULL_thumb']) && r.d4.v === '3'],
  D4b: ['a week later every linked folder is asked again (5), and the count is the same', r => r.d4b.calls.length === 5 && r.d4b.v === '3'],
  D11: ['no sign-in pass: no folder asked, none marked failed; "not checked yet"', r => r.d11.calls === 0 && r.d11.failedMarks === 0 && /· 5 not checked yet$/.test(r.d11.s)],
  D12: ['a failed read is not re-asked at once, but is 10 minutes later', r => r.d12a === 0 && JSON.stringify(r.d12b) === JSON.stringify(['https://drive.google.com/drive/folders/BROKEN_ccc'])],
  D5: ['a photo change forgets that folder\'s day answer, and re-asks a folder whose read had failed', r => r.d5a === false && r.d5b === undefined && r.d5c === 1 && r.d5d.failed === 0 && r.d5d.ask.indexOf('https://drive.google.com/drive/folders/BROKEN_ccc') >= 0],
  D6: ['a read on its way across a Drive change is not kept (the shared read and the item page\'s read)', r => r.d6a === undefined && r.d6b === undefined],
  D7: ['the card fills in where it stands — the same element goes from 1 to 3', r => r.d0.v === '1' && r.d1.v === '3'],
  D8: ['offline: no folder asked; "not checked (offline)"', r => r.d8.calls === 0 && /· 5 not checked \(offline\)$/.test(r.d8.s)],
  D9: ['the item page\'s own folder read refreshes the day memory (an empty folder → no)', r => r.d9 === false],
  D10: ['Drive changes mid-check: that folder is asked once more and then counts', r => r.d10.calls === 2 && r.d10.v === '1' && r.d10.s === 'of 2 items have photos'],
};

(async () => {
  const src = (n) => fs.readFileSync(path.join(APP, n), 'utf8');
  // S — the card no longer counts the link alone (source scan)
  const OLD = "return pd.owned && pd.photoItem; }).length;";
  ok('S1 the card no longer counts a folder link as a photo', src('dashboard.js').indexOf(OLD) < 0);

  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const o = await openApp(browser, null);
  let R = null;
  try { R = await scenario(o.pg); } catch (e) { ok('scenario runs', false, e.message); }
  if (R) Object.keys(RULES).forEach(k => { let v = false; try { v = !!RULES[k][1](R); } catch (e) {} ok(k + ' ' + RULES[k][0], v, J(R)); });
  ok('no page errors', o.errs.length === 0, o.errs.join(' | '));
  await o.pg.close();

  const plant = (n, from, to) => { const s = src(n); const c = s.split(from).length - 1; if (c !== 1) throw new Error('plant anchor found ' + c + ' times in ' + n + ': ' + from.slice(0, 70)); return { [n]: s.split(from).join(to) }; };
  const plants = [
    ['P1 the card counts the link again', () => plant('dashboard.js', "  if (!l) return false;\n  if (typeof rrFolderHasPhotosCheckAll !== 'function') return true;", "  if (!l) return false;\n  return true;"), ['D1']],
    ['P2 the shared folder read does not refresh the day memory', () => plant('drive.js', "  if (typeof rrPhotoDayKeep === 'function') rrPhotoDayKeep(link, r);   // 2026-12-02 (photocard): the day memory too\n", ""), ['D2', 'D3']],
    ['P3 the day memory never expires', () => plant('drive.js', "    if (Date.now() - Number(e[0]) * 1000 > keep) return undefined;\n", ""), ['D4', 'D4b']],
    ['P3b a "has a picture" answer kept only a day (a whole collection re-read daily)', () => plant('drive.js', "    var keep = RR_PHOTO_DAY.noMs;\n    if (e[1] === 1) {", "    var keep = RR_PHOTO_DAY.noMs;\n    if (false) {"), ['D4']],
    ['P13 no sign-in pass still asks every folder (and marks them all failed)', () => plant('dashboard.js', "if (_dashPhotoFailedNow(l) || f.offline || f.noPass) { f.failed++; return; }", "if (_dashPhotoFailedNow(l) || f.offline) { f.failed++; return; }"), ['D11']],
    ['P14 a failed read is never asked again until reload', () => plant('dashboard.js', "if (Date.now() - t < RR_PHOTO_CARD.retryMs) return true;", "return true;"), ['D12']],
    ['P4 a photo change keeps the day answer', () => plant('drive.js', " if (typeof rrPhotoDayForget === 'function') rrPhotoDayForget(link); }", " }"), ['D5']],
    ['P5 the item page\'s read keeps an answer across a Drive change', () => plant('drive.js', "rrPhotoDayKeep(folderLink, res.files || [], _dayGen);", "rrPhotoDayKeep(folderLink, res.files || []);"), ['D6']],
    ['P6 an answer thrown away mid-check is never asked again', () => plant('dashboard.js', "if (s === undefined && round < RR_PHOTO_CARD.rounds) { again.push(l); return; }", "if (false) { again.push(l); return; }"), ['D10']],
    ['P7 a failed read is never marked (the card says "checking…" for ever)', () => plant('dashboard.js', "      _dashPhotoFailed[l] = Date.now();\n    });", "    });"), ['D1']],
    ['P8 the card is not repainted where it stands', () => plant('dashboard.js', "    Array.prototype.forEach.call(vs, function (el) { el.textContent = v; });\n", ""), ['D7']],
    ['P9 offline still asks every folder', () => plant('dashboard.js', "if (_dashPhotoFailedNow(l) || f.offline || f.noPass) { f.failed++; return; }", "if (_dashPhotoFailedNow(l) || f.noPass) { f.failed++; return; }"), ['D8']],
    ['P10 the remembered thumbnail is not used (one more Drive read)', () => plant('dashboard.js', "  if (rrThumbKnown(pd)) return true;\n  return undefined;", "  return undefined;"), ['D0', 'D1']],
    ['P11 a photo change does not re-ask a failed folder', () => plant('dashboard.js', " delete _dashPhotoFailed[_fl]; }", " }"), ['D5']],
    ['P12 the item page\'s own read does not refresh the day memory', () => plant('drive.js', "    if (typeof rrPhotoDayKeep === 'function') rrPhotoDayKeep(folderLink, res.files || [], _dayGen);\n", ""), ['D9']],
  ];
  if (!plantsOn()) plantsSkipped(plants.length);
  else for (const [name, mkServed, mustRed] of plants) {
    let served; try { served = mkServed(); } catch (e) { ok(name + ' — plant applies', false, e.message); continue; }
    const op = await openApp(browser, served);
    let Rp = null, threw = '';
    try { Rp = await scenario(op.pg); } catch (e) { threw = String(e && e.message || e); }
    const red = mustRed.filter(k => { if (!Rp) return true; try { return !RULES[k][1](Rp); } catch (e) { return true; } });
    ok(name + ' → turns ' + mustRed.join(', ') + ' red', red.length === mustRed.length, 'still green: ' + mustRed.filter(k => red.indexOf(k) < 0).join(', ') + (threw ? ' (threw: ' + threw.slice(0, 160) + ')' : ''));
    await op.pg.close();
  }
  await browser.close();
  console.log((fail ? 'FAILED' : 'PASSED') + '  —  photo_card: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
