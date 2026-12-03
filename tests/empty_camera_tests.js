#!/usr/bin/env node
// ══════════════════════════════════════════════════════════════════════════
// EMPTY CAMERA — a 📷 that says "has photos" shows only when the item's folder
// HOLDS a picture (emptycam)   (real Chromium, the REAL app)
//
// Customer Tony (cygvan), 2026-12-01 07:16: "a camera icon next to the Item #
// on items I never added a picture to — and I can't clear it." [stated] Brad
// 09:20 CT "Yes" to building the three fixes. PLAN_2026-12-01_TONY_THREE_FIXES.md.
// Cause: some views drew the 📷 when the photo cell held a folder LINK, without
// looking inside the folder; 20 of his items link to EMPTY folders. The main
// list already looked inside. Now every one of these cameras asks ONE question
// (drive.js rrCamReveal / rrFolderPhotosOnce): "does this folder hold a picture?"
//
// Owner: drive.js rrFolderPhotosOnce (ONE read of a folder shared between the
// passes of one draw) + rrCamReveal (shows every hidden [data-rr-hascam] of a key);
// browse.js marks each camera data-rr-hascam and starts it hidden; dashboard.js
// rrThumbKnown (a picture already known → no Drive call).
//
//   A  computer list: empty folder → no 📷; a folder with a picture → 📷; no link → no 📷
//   B  phone cards: the same three
//   C  paper items (catalogs) in My Collection: the same, empty vs full
//   D  the Instruction Sheet pop-up's "View Photos": only when the folder holds a picture
//   E  cost: ONE Drive read per folder per draw (computer and phone); a picture
//      already known for the item → the 📷 with NO Drive read
//   F  a failed read (signed out / offline) shows no 📷 (the main list's look)
//   G  the tap opens the folder the check found
//   P  planted offenders — each old "trust the link" habit put back must turn red
// ══════════════════════════════════════════════════════════════════════════
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  empty_camera_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function ok(n, cond, extra) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (extra == null ? '' : String(extra)).slice(0, 600))); cond ? pass++ : fail++; }

const F = (id) => 'https://drive.google.com/drive/folders/' + id;

async function scenario(pg, width) {
  return pg.evaluate(async (args) => {
    const { width, EMPTY, FULL, EMPTY2, FULL2, BROKEN, KNOWN, ISE, ISF, FOUND } = args;
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const R = { width };
    window.showToast = () => {};
    const TAB = 'Atlas HO';
    const mk = (n, t) => ({ itemNum: n, variation: '', itemType: t, _era: 'atlas', _tab: TAB, description: t + ' ' + n, roadName: '' });
    state.masterData = [mk('1111', 'Boxcar'), mk('2222', 'Tank Car'), mk('3333', 'Hopper'), mk('4444', 'Gondola'), mk('5555', 'Flatcar'), mk('6666', 'Caboose')];
    _rebuildMasterIndex();
    const pd = (inv, n, x) => Object.assign({ owned: true, itemNum: n, variation: '', era: 'atlas', manufacturer: 'Atlas', inventoryId: String(inv), row: inv + 1 }, x || {});
    state.personalData = {
      a: pd(101, '1111', { photoItem: EMPTY }),     // Tony's case: a link to an EMPTY folder
      b: pd(102, '2222', { photoItem: FULL }),      // a folder with a picture
      c: pd(103, '3333'),                           // no link at all
      d: pd(104, '4444', { photoItem: BROKEN }),    // the read fails (signed out / offline)
      e: pd(105, '5555', { photoItem: KNOWN }),     // its picture is already known (thumbnail memory)
      f: pd(106, '6666'),                           // a blank photo cell whose folder a NUMBER search would find (it holds a picture)
    };
    // the thumbnail's remembered main photo for item 105, fresh
    try {
      const fk = (typeof _thumbFidKey === 'function') ? _thumbFidKey() : null;
      if (fk) { const c = {}; c['105'] = 'KNOWNFID'; localStorage.setItem(fk, JSON.stringify(c)); }
      if (typeof _thumbSeenKey === 'function') { const s = {}; s['105'] = Date.now(); localStorage.setItem(_thumbSeenKey(), JSON.stringify(s)); }
    } catch (e) { R.knownErr = String(e.message || e); }
    state.ephemeraData = { catalogs: {
      7: { row: 7, itemNum: 'CAT-E', title: '1957 Consumer', year: '1957', photoLink: EMPTY2 },
      8: { row: 8, itemNum: 'CAT-F', title: '1958 Consumer', year: '1958', photoLink: FULL2 },
    } };
    state.isData = { 'is-e': { sheetNum: '2343-10', photoLink: ISE }, 'is-f': { sheetNum: '2343-11', photoLink: ISF } };
    window.accessToken = 'test-token';
    const calls = [];
    window.driveGetFolderPhotos = async (l) => {
      calls.push(l);
      await sleep(20);
      if (/BROKEN/.test(l)) return null;                                  // driveGetFolderPhotos answers null on a failed read
      return /FULL|KNOWN|FOUND/.test(l) ? [{ id: 'F-' + l.slice(-6), name: 'a.jpg', thumbnailLink: '' }] : [];
    };
    window.rrPhotoFolderFor = async (p) => (p && p.photoItem) || ((p && p.inventoryId === '106') ? FOUND : '');
    window.loadDriveThumb = () => {};
    _currentEra = 'all';
    const au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-browse').classList.add('active');
    filterOwned();
    state._collSection = 'all';
    await sleep(50);
    if (typeof rrFolderReadForget === 'function') rrFolderReadForget();
    calls.length = 0;
    window._rrBrowseSig = null; renderBrowse();
    await sleep(700);
    // every 📷 in the list, by what it belongs to
    const shown = (el) => !!el && getComputedStyle(el).display !== 'none';
    const camsIn = (root) => Array.from(root.querySelectorAll('*')).filter(e => e.children.length === 0 && e.textContent.trim() === '📷');
    const owner = (el) => {
      const k = el.getAttribute('data-rr-hascam') || '';
      if (/^eph-catalogs-7$/.test(k)) return 'CAT-E';
      if (/^eph-catalogs-8$/.test(k)) return 'CAT-F';
      const m = k.match(/^(\d{4})-/); if (m) return m[1];
      let n = el;
      while (n && n !== document.body) {
        const t = n.textContent || '';
        if (/\b1111\b/.test(t) && !/2222|3333|4444|5555|CAT-/.test(t)) return '1111';
        for (const k of ['2222', '3333', '4444', '5555', '6666']) if (new RegExp('\\b' + k + '\\b').test(t) && !/1111/.test(t) && !/CAT-/.test(t)) { const others = ['1111','2222','3333','4444','5555','6666'].filter(x => x !== k && new RegExp('\\b' + x + '\\b').test(t)); if (!others.length) return k; }
        if (/CAT-E|1957 Consumer/.test(t) && !/CAT-F|1958/.test(t)) return 'CAT-E';
        if (/CAT-F|1958 Consumer/.test(t) && !/CAT-E|1957/.test(t)) return 'CAT-F';
        n = n.parentElement;
      }
      return '?';
    };
    const page = document.getElementById('page-browse');
    R.cams = {};
    camsIn(page).forEach(el => { const o = owner(el); if (!R.cams[o]) R.cams[o] = []; R.cams[o].push(shown(el)); });
    R.visible = Object.keys(R.cams).filter(k => R.cams[k].some(Boolean)).sort();
    R.calls = calls.slice();
    // G — the tap opens the folder the check found
    const fullCam = camsIn(page).find(el => shown(el) && owner(el) === '2222' && el.getAttribute('onclick'));
    R.tapTo = '';
    if (fullCam) {
      const real = window.openPhotoFolder;
      window.openPhotoFolder = (n, link) => { R.tapTo = String(link || ''); };
      try { fullCam.click(); } catch (e) { R.tapErr = String(e.message || e); }
      window.openPhotoFolder = real;
    }
    // D — the Instruction Sheet pop-up
    const isShown = async (key) => {
      openISDetail(key);
      await sleep(300);
      const ov = Array.from(document.querySelectorAll('body > div')).pop();
      const link = Array.from(ov.querySelectorAll('a')).find(a => /View Photos/.test(a.textContent));
      const vis = !!link && shown(link) && shown(link.parentElement);
      ov.remove();
      return vis;
    };
    // H — the read is shared only WHILE it is in flight; once Drive answers, the next look reads afresh
    // (v0.9.2193 gate: a 3-second keep made a just-changed main picture show late — list_photo_tests)
    rrFolderReadForget(); calls.length = 0;
    await Promise.all([rrFolderPhotosOnce(FULL), rrFolderPhotosOnce(FULL)]); const n1 = calls.length;   // together: one read
    await rrFolderPhotosOnce(FULL); const n2 = calls.length;                                            // after: fresh
    const pA = rrFolderPhotosOnce(FULL); rrThumbBust(state.personalData.b); const pB = rrFolderPhotosOnce(FULL);   // a photo change mid-read
    await Promise.all([pA, pB]); const n3 = calls.length;                                               // forgets the in-flight read
    R.forget = [n1, n2, n3];
    R.isEmpty = await isShown('is-e');
    R.isFull = await isShown('is-f');
    return R;
  }, Object.assign({ width }, { EMPTY: F('EMPTY_aaaaaa'), FULL: F('FULL_bbbbbbb'), EMPTY2: F('EMPTY_cccccc'), FULL2: F('FULL_ddddddd'), BROKEN: F('BROKEN_eeeee'), KNOWN: F('KNOWN_fffff'), ISE: F('EMPTY_isisis'), ISF: F('FULL_isisisi'), FOUND: F('FOUND_ggggg') }));
}

async function openApp(browser, served, width) {
  const pg = await browser.newPage({ viewport: { width, height: 900 } });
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
const count = (arr, re) => (arr || []).filter(x => re.test(x)).length;
// the two layouts share every rule; W is filled in per run
const RULES = {
  A1: ['an item linked to an EMPTY folder shows no 📷 (Tony\'s case)', r => !!r.cams['1111'] && r.cams['1111'].every(v => v === false)],
  A2: ['an item whose folder holds a picture shows its 📷', r => !!r.cams['2222'] && r.cams['2222'].some(Boolean)],
  A3: ['an item with no link shows no 📷', r => !(r.cams['3333'] || []).some(Boolean)],
  F1: ['a failed folder read (signed out / offline) shows no 📷', r => !(r.cams['4444'] || []).some(Boolean)],
  // phone: the thumbnail's remembered picture answers — no read at all. Computer: its thumbnail reads
  // the folder every draw (as it always has); the camera adds no read of its own.
  E2: ['a picture already known for the item → its 📷, with no Drive read of its own (phone: none at all)', r => (r.cams['5555'] || []).some(Boolean) && count(r.calls, /KNOWN/) <= (r.width < 700 ? 0 : 1)],
  // the phone's paper-item cards carry no 📷 at all (they never did) — these two are the computer list's
  C1: ['a paper item (catalog) linked to an EMPTY folder shows no 📷', r => !(r.cams['CAT-E'] || []).some(Boolean)],
  C2: ['a paper item whose folder holds a picture shows its 📷', r => r.width < 700 || (r.cams['CAT-F'] || []).some(Boolean)],
  E1: ['at most ONE Drive read per folder per draw (the thumbnail and the camera share it)', r => count(r.calls, /EMPTY_aaaaaa/) === 1 && count(r.calls, /FULL_bbbbbbb/) <= 1 && count(r.calls, /EMPTY_cccccc/) <= 1 && count(r.calls, /FULL_ddddddd/) <= 1],
  // the computer column view's 📷 is a marker, not a button (it never was); the phone card's is a button
  // review 2026-12-01: the phone and column cameras are drawn only for a copy WITH a photo link (as
  // before) — a blank cell would make the camera pass search Drive by number on every draw
  A4: ['a blank photo cell draws no 📷 at all on the phone card or the column view (no Drive search for it)', r => (r.cams['6666'] || []).length === 0 && (r.cams['3333'] || []).length === 0],
  G1: ['tapping the 📷 opens that item\'s folder', r => r.width >= 700 || r.tapTo === 'https://drive.google.com/drive/folders/FULL_bbbbbbb'],
  H1: ['two looks at once share ONE read; a look after it answered reads afresh; a photo change mid-read forgets the read in flight', r => J(r.forget) === J([1, 2, 4])],
  D1: ['the Instruction Sheet pop-up shows no "View Photos" for an EMPTY folder', r => r.isEmpty === false],
  D2: ['…and shows it for a folder with a picture', r => r.isFull === true],
};

(async () => {
  const src = (n) => fs.readFileSync(path.join(APP, n), 'utf8');
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const WIDTHS = [['computer', 1400], ['phone', 390]];
  const runAll = async (served) => {
    const out = {};
    for (const [w, px] of WIDTHS) {
      const o = await openApp(browser, served, px);
      let R = null, threw = '';
      try { R = await scenario(o.pg, px); } catch (e) { threw = String(e && e.message || e); }
      out[w] = { R, threw, errs: o.errs };
      await o.pg.close();
    }
    return out;
  };
  const live = await runAll(null);
  for (const [w] of WIDTHS) {
    const { R, threw, errs } = live[w];
    if (!R) { ok(w + ': scenario runs', false, threw); continue; }
    Object.keys(RULES).forEach(k => { let v = false; try { v = !!RULES[k][1](R); } catch (e) {} ok(w + ' ' + k + ' ' + RULES[k][0], v, J({ cams: R.cams, calls: R.calls, tapTo: R.tapTo, isEmpty: R.isEmpty, isFull: R.isFull, knownErr: R.knownErr })); });
    ok(w + ' no page errors', errs.length === 0, errs.join(' | '));
  }
  ok('S1 the scenario reached every kind of row on both widths (the checks above are not vacuous)',
    WIDTHS.every(([w]) => live[w].R && (w === 'phone' ? ['1111', '2222', '4444', '5555'] : ['1111', '2222', '4444', '5555', 'CAT-E', 'CAT-F']).every(k => (live[w].R.cams[k] || []).length > 0)) && live.phone.R.tapTo !== '',
    J(WIDTHS.map(([w]) => live[w].R && Object.keys(live[w].R.cams))));

  // ── P — planted offenders: the old "a link means a camera" put back ──
  const plant = (n, from, to) => { const s = src(n); const c = s.split(from).length - 1; if (c !== 1) throw new Error('plant anchor found ' + c + ' times in ' + n + ': ' + from.slice(0, 70)); return { [n]: s.split(from).join(to) }; };
  const merge = (...a) => Object.assign({}, ...a);
  const plants = [
    ['P1 the computer list\'s 📷 back to "has a link"', () => plant('browse.js',
      `            \${(pd && pd.owned && (typeof rrPhotoLinkOf === 'function' ? rrPhotoLinkOf(pd) : pd.photoItem)) ? '<span data-rr-hascam="' + rrEsc(_rrRowDomKey(item)) + '" style="font-size:0.78rem;opacity:0.75;display:none" title="Has photo">📷</span>' : ''}`,
      `            \${pd && pd.photoItem ? '<span style="font-size:0.78rem;opacity:0.75" title="Has photo">📷</span>' : ''}`), [['computer', 'A1']]],
    ['P2 the phone card\'s 📷 back to "has a link"', () => plant('browse.js',
      `data-rr-hascam="' + rrEsc(_rrRowDomKey(item)) + '" title="Has photo" style="font-size:0.8rem;display:none"`,
      `data-rr-hascam="' + rrEsc(_rrRowDomKey(item)) + '" title="Has photo" style="font-size:0.8rem"`), [['phone', 'A1']]],
    ['P3 the one check trusts the link (any answer shows the 📷)', () => plant('drive.js',
      `    if (!(photos && photos.length > 0)) return false;\n    rrCamShow(key, link);`,
      `    rrCamShow(key, link);`), [['computer', 'A1'], ['phone', 'A1'], ['computer', 'F1'], ['computer', 'C1'], ['computer', 'D1']]],
    ['P4 the paper item\'s 📷 back to "has a link"', () => plant('browse.js',
      "this.getAttribute('data-cam-link')||'${_rrAttrArg(_photoLink)}')\" style=\"font-size:0.85rem;cursor:pointer;display:none\"",
      "this.getAttribute('data-cam-link')||'${_rrAttrArg(_photoLink)}')\" style=\"font-size:0.85rem;cursor:pointer\""), [['computer', 'C1']]],
    ['P5 the Instruction Sheet "View Photos" back to "has a link"', () => plant('app-collection.js',
      "<div data-rr-hascam=\"is-${String(rowKey).replace(/[^A-Za-z0-9_-]/g, '_')}\" style=\"margin-top:0.75rem;display:none\">",
      "<div data-rr-hascam=\"is-${String(rowKey).replace(/[^A-Za-z0-9_-]/g, '_')}\" style=\"margin-top:0.75rem\">"), [['computer', 'D1']]],
    ['P6 the thumbnail reads the folder on its own again (two reads per folder)', () => plant('browse.js',
      "((typeof rrFolderPhotosOnce === 'function') ? rrFolderPhotosOnce(_link) : driveGetFolderPhotos(_link)).then(function(photos) {   // emptycam: ONE read shared with the camera",
      "driveGetFolderPhotos(_link).then(function(photos) {"), [['computer', 'E1']]],
    ['P7 the phone thumbnail reads the folder on its own again', () => plant('dashboard.js',
      "  var files = await ((typeof rrFolderPhotosOnce === 'function') ? rrFolderPhotosOnce(_link) : driveGetFolderPhotos(_link)).catch(function () { return null; });",
      "  var files = await driveGetFolderPhotos(_link).catch(function () { return null; });"), [['phone', 'E1']]],
    ['P8 a picture already known is ignored (a Drive read every draw)', () => plant('browse.js',
      ", (typeof rrThumbKnown === 'function') && rrThumbKnown(pd2));", ");"), [['phone', 'E2']]],
    ['P9 the phone and column cameras drawn for every copy again (a Drive search per blank cell, every draw)', () => merge(
      plant('browse.js', "+ ((pd && pd.owned && (typeof rrPhotoLinkOf === 'function' ? rrPhotoLinkOf(pd) : pd.photoItem)) ? '<span role=\"button\" data-rr-hascam=", "+ ((pd && pd.owned) ? '<span role=\"button\" data-rr-hascam="),
      ), [['phone', 'A4']]],
    ['P10 …and on the column view', () => plant('browse.js', "${(pd && pd.owned && (typeof rrPhotoLinkOf === 'function' ? rrPhotoLinkOf(pd) : pd.photoItem)) ? '<span data-rr-hascam=", "${(pd && pd.owned) ? '<span data-rr-hascam="), [['computer', 'A4']]],
    ['P11 a finished read is kept for good (no clean-up when Drive answers)', () => plant('drive.js', "  entry.p = p.then(function (r) { if (_rrFolderReadMemo[link] === entry) delete _rrFolderReadMemo[link]; _rrPhotoAnswerKeep(link, r, gen0); return r; },", "  entry.p = p.then(function (r) { _rrPhotoAnswerKeep(link, r, gen0); return r; },"), [['computer', 'H1']]],
    ['P12 a photo change mid-read no longer forgets the read in flight', () => plant('dashboard.js', "var _fl = rrPhotoLinkOf(pdOrKey); if (_fl) { rrFolderReadForget(_fl); delete _dashPhotoFailed[_fl]; }", ""), [['computer', 'H1']]],
  ];
  if (!plantsOn()) plantsSkipped(plants.length);   // the gate skips planted proofs; they run nightly (tests/lib/plants.js)
  else for (const [name, mkServed, mustRed] of plants) {
    let served; try { served = mkServed(); } catch (e) { ok(name + ' — plant applies', false, e.message); continue; }
    const P = await runAll(served);
    const red = mustRed.filter(([w, k]) => { const R = P[w].R; if (!R) return true; try { return !RULES[k][1](R); } catch (e) { return true; } });
    ok(name + ' → turns ' + mustRed.map(x => x.join(' ')).join(', ') + ' red', red.length === mustRed.length,
      'still green: ' + mustRed.filter(x => red.indexOf(x) < 0).map(x => x.join(' ')).join(', '));
  }
  await browser.close();
  console.log((fail ? 'FAILED' : 'PASSED') + '  —  empty_camera: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
