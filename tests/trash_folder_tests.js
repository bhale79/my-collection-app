#!/usr/bin/env node
// ══════════════════════════════════════════════════════════════════════════
// TRASH FOLDER — while the home sheet is in the Drive trash (or gone), the app
// makes NO "The Rail Roster" folder and writes NO settings file (trashfolder)
// (real Chromium, the REAL app, a stand-in Drive that counts what it is asked)
//
// [stated] Brad 2026-11-29 13:39 CT "yes" (plan) → 13:44 CT "Yes" (build).
// PLAN_2026-11-29_TRASH_NO_SECOND_FOLDER.md. Found while shipping v0.9.2172
// sheetgone: a member who moved the folder to the trash got a SECOND folder +
// settings file from driveSetupVault before the trash screen showed.
//
// Owners: drive.js rrSheetStatus (notes 'trashed' / 'gone'), rrHomeSheetHeld,
// driveSetupVault's hold; app-auth.js onTokenReceived's remembered-id branch;
// app-data.js the after-load settings writes + rrSheetGoneStartNew.
//
//   A  the hold: set by 'trashed' / 'gone', cleared by 'ok', never by 'unknown'
//   B  driveSetupVault while held: 0 folders, 0 settings writes, an error with
//      the plain words, the words shown ONCE; not held: it runs as before
//   C  start-up's remembered-id branch asks first: trashed / gone → no set-up;
//      ok / unknown → the set-up runs; the collection loads either way
//   D  the after-load settings writes carry the hold (source rule, planted)
//   E  Start a new collection clears the hold: the new set-up makes folders
//   P  planted offenders
// ══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  trash_folder_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function ok(n, cond, extra) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (extra == null ? '' : String(extra)).slice(0, 700))); cond ? pass++ : fail++; }

async function scenario(pg, only) {
  return pg.evaluate(async (only) => {
    const want = (k) => !only || only.indexOf(k) >= 0;
    const R = {};
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    window.showToast = (m) => { (window.__toasts = window.__toasts || []).push(String(m)); };
    window.buildDashboard = () => {}; window.renderBrowse = () => {};
    window.rrPassLapsed = () => false;
    window.rrWaitForPass = async () => false;
    accessToken = 'TEST-PASS';
    // ── the stand-in Drive ──
    const D = { folders: 0, cfg: 0, searches: 0 };
    window.__D = D;
    window.__sheet = {};          // sheet id → 'ok' | 'trashed' | 404 | 500
    window.__photoTrashed = true; // the remembered photo folder is in the trash
    const realFetch = window.fetch;
    const J = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { 'Content-Type': 'application/json' } });
    window.fetch = async (url, o) => {
      const u = String(url), m = ((o && o.method) || 'GET').toUpperCase();
      if (u.indexOf('googleapis.com/upload/drive/v3/files') >= 0) { D.cfg++; return J({ id: 'CFG' }); }
      if (u.indexOf('googleapis.com/drive/v3/files') < 0) return realFetch(url, o);
      const rest = u.split('/drive/v3/files')[1] || '';
      if (rest.charAt(0) === '?') {                       // a search, or a create
        if (m === 'POST') { D.folders++; return J({ id: 'NEWFOLDER' + D.folders }); }
        D.searches++; return J({ files: [] });            // nothing outside the trash
      }
      const id = decodeURIComponent(rest.slice(1).split('?')[0]);
      if (m === 'PATCH') return J({ id });
      if (rest.indexOf('fields=parents') >= 0) return J({ parents: ['root'] });
      if (rest.indexOf('alt=media') >= 0) return J({});
      if (id.indexOf('PHOTOS') === 0) return J({ id, trashed: !!window.__photoTrashed });
      const s = window.__sheet[id] == null ? 'ok' : window.__sheet[id];
      if (s === 'ok' || s === 'trashed') return J({ id, trashed: s === 'trashed' });
      return J({ error: { code: s, message: 'x' } }, s);
    };
    const reset = (sheetId, st) => {
      D.folders = 0; D.cfg = 0; D.searches = 0;
      window.__toasts = [];
      window.__sheet = {}; if (sheetId) window.__sheet[sheetId] = st;
      for (const k in _rrSheetHeld) delete _rrSheetHeld[k];
      for (const k in _rrSheetLoaded) delete _rrSheetLoaded[k];
      _rrHeldSaid = false;
      driveCache.vaultId = 'VAULT-OLD'; driveCache.photosId = 'PHOTOS-OLD'; driveCache.soldPhotosId = 'PHOTOS-SOLD-OLD';
      driveCache._validated = false; driveCache.itemFolders = {};
      localStorage.setItem('lv_vault_id', 'VAULT-OLD'); localStorage.setItem('lv_photos_id', 'PHOTOS-OLD'); localStorage.setItem('lv_sold_photos_id', 'PHOTOS-SOLD-OLD');
      state.user = { name: 'Tester', email: 'tester@example.test' };
      if (sheetId) { rrSetHomeSheet(sheetId, 'test'); localStorage.setItem('lv_personal_id', sheetId); }
    };

    if (want('A')) {
      reset('SHEET-A', 'trashed');
      R.a = {};
      R.a.trashed = await rrSheetStatus('SHEET-A'); R.a.heldT = rrHomeSheetHeld();
      window.__sheet['SHEET-A'] = 500; R.a.unknown = await rrSheetStatus('SHEET-A'); R.a.heldU = rrHomeSheetHeld();
      window.__sheet['SHEET-A'] = 'ok'; await rrSheetStatus('SHEET-A'); R.a.heldOk = rrHomeSheetHeld();
      window.__sheet['SHEET-A'] = 404; await rrSheetStatus('SHEET-A'); R.a.heldGone = rrHomeSheetHeld();
      await rrSheetStatus('OTHER-SHEET'); rrSetHomeSheet('SHEET-B', 'test');
      R.a.otherSheet = rrHomeSheetHeld();                 // another home sheet → not held
      // a sheet that LOADED this session is never held as gone (a 404 from the file question) — trashed still is
      reset('SHEET-L', 404); rrNoteSheetLoaded('SHEET-L'); await rrSheetStatus('SHEET-L'); R.a.loadedGone = rrHomeSheetHeld();
      window.__sheet['SHEET-L'] = 'trashed'; await rrSheetStatus('SHEET-L'); R.a.loadedTrashed = rrHomeSheetHeld();
      reset('SHEET-M', 404); await rrSheetStatus('SHEET-M'); rrNoteSheetLoaded('SHEET-M'); R.a.goneThenLoaded = rrHomeSheetHeld();
    }

    if (want('B')) {
      // held: the folder set-up refuses (through driveEnsureSetup, as a photo upload calls it)
      reset('SHEET-B', 'trashed'); await rrSheetStatus('SHEET-B');
      let e1 = null, e2 = null;
      try { await driveEnsureSetup(); } catch (e) { e1 = e; }
      driveCache._validated = false;
      try { await driveEnsureSetup(); } catch (e) { e2 = e; }
      R.b = { folders: D.folders, cfg: D.cfg, searches: D.searches, words1: e1 && e1.rrWords, held1: !!(e1 && e1.rrHeld), threw2: !!e2,
              toasts: window.__toasts.filter(t => t === RR_SHEET_GONE.heldNoFolders).length };
      // not held: the set-up runs as before (folders made, settings written)
      reset('SHEET-C', 'ok'); await rrSheetStatus('SHEET-C');
      let e3 = null; try { await driveEnsureSetup(); } catch (e) { e3 = e; }
      await sleep(80);
      R.bOk = { folders: D.folders, cfg: D.cfg, err: e3 ? String(e3.message) : '' };
      // the settings file was found (it sits in My Drive's root), so start-up asked nothing:
      // the folder set-up asks at the moment it would make a NEW folder
      reset('SHEET-F', 'trashed');
      let e4 = null; try { await driveEnsureSetup(); } catch (e) { e4 = e; }
      R.bFound = { folders: D.folders, cfg: D.cfg, held: !!(e4 && e4.rrHeld), msg: e4 ? String(e4.message) : '' };
      reset('SHEET-G', 500);
      let e5 = null; try { await driveEnsureSetup(); } catch (e) { e5 = e; }
      await sleep(80);
      R.bUnknown = { folders: D.folders, err: e5 ? String(e5.message) : '' };
    }

    if (want('C')) {
      // start-up's remembered-id branch, the REAL onTokenReceived
      const runStart = async (st) => {
        reset('REMEMBERED', st);
        for (const k in _rrSheetHeld) delete _rrSheetHeld[k];
        window.__ensures = 0; window.__loads = 0;
        window._rrAccountGate = () => true;
        window._rrDriveScopeDenied = () => false;
        window._rrNoteGrantedScopes = () => {};
        window._rrPullAccountPrefs = () => {};
        window.updateUserUI = () => {};
        window.driveReadConfig = async () => null;
        window.driveFindPersonalSheet = async () => null;
        window.createPersonalSheet = async () => { window.__creates = (window.__creates || 0) + 1; };
        const realEnsure = window.__realEnsure || (window.__realEnsure = window.driveEnsureSetup);
        window.driveEnsureSetup = async () => { window.__ensures++; };
        window.loadAllData = async () => { window.__loads++; };
        _tokenIsInitial = true;
        onTokenReceived({ access_token: 'TEST-PASS', scope: 'https://www.googleapis.com/auth/drive.file' });
        const t0 = Date.now(); while (!window.__loads && Date.now() - t0 < 3000) await sleep(20);
        await sleep(60);
        window.driveEnsureSetup = realEnsure;
        return { ensures: window.__ensures, loads: window.__loads, held: rrHomeSheetHeld(), home: state.personalSheetId };
      };
      R.c = {};
      for (const st of ['trashed', 404, 'ok', 500]) R.c[st] = await runStart(st);
    }

    if (want('F')) {
      // a refused photo says WHY after the count (the REAL rrPhotoMissed, its 0.9 s gather)
      reset('SHEET-P', 'trashed'); await rrSheetStatus('SHEET-P');
      let ep = null; try { await driveEnsureSetup(); } catch (e) { ep = e; }
      window.__toasts = [];
      rrPhotoMissed(ep, 'test photo');
      await sleep(1200);
      R.f = { toasts: window.__toasts.slice() };
      window.__toasts = [];
      rrPhotoMissed(new Error('plain failure'), 'test photo');
      await sleep(1200);
      R.f.plain = window.__toasts.slice();
    }

    if (want('E')) {
      // Start a new collection after a GONE sheet: the hold is cleared, the new set-up makes folders
      reset('DEAD-SHEET', 404); await rrSheetStatus('DEAD-SHEET');
      R.e = { heldBefore: rrHomeSheetHeld() };
      window.appConfirm = async () => true;
      window.loadAllData = async () => {};
      window.driveWriteConfig = async () => {};
      window.createPersonalSheet = async () => {
        let err = '';
        try { await driveSetupVault(); } catch (x) { err = String(x && x.message); }
        window.__setupErr = err;
        rrSetHomeSheet('NEW-SHEET', 'set-up');
      };
      window.__setupErr = null;
      await rrSheetGoneStartNew('DEAD-SHEET', null);
      R.e.setupErr = window.__setupErr; R.e.folders = D.folders;
    }
    return R;
  }, only || null);
}

async function openApp(browser, served) {
  const pg = await browser.newPage({ viewport: { width: 1200, height: 900 } });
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

// D — the after-load settings writes (source rule): every driveWriteConfig call in
// app-data.js is on a line that asks rrHomeSheetHeld, except the one that records
// the replaced sheet (it runs after the hold is cleared, for the NEW collection).
function afterLoadRule(src) {
  const lines = src.split('\n');
  const calls = lines.map((l, i) => ({ l, i })).filter(x => /driveWriteConfig\(\{/.test(x.l) && !/^\s*\/\//.test(x.l));
  const bad = calls.filter(x => !/replacedSheetId/.test(x.l) && !/rrHomeSheetHeld\(\)/.test(x.l));
  return { calls: calls.length, bad: bad.map(x => x.i + 1) };
}

const J = (a) => JSON.stringify(a);
const RULES = {
  A1: ['"trashed" and "gone" hold the home sheet', r => r.a.heldT === 'trashed' && r.a.heldGone === 'gone'],
  A2: ['an answer of "unknown" changes nothing; "ok" lets go', r => r.a.unknown === 'unknown' && r.a.heldU === 'trashed' && r.a.heldOk === ''],
  A3: ['only the HOME sheet is held', r => r.a.otherSheet === ''],
  A4: ['a sheet that loaded this session is never held as "gone" (a trashed one still is)', r => r.a.loadedGone === '' && r.a.loadedTrashed === 'trashed' && r.a.goneThenLoaded === ''],
  B1: ['held: the folder set-up asks Drive nothing, makes 0 folders, writes 0 settings', r => r.b.folders === 0 && r.b.cfg === 0 && r.b.searches === 0],
  B2: ['held: the caller gets an error with the plain words (as its message too), shown once', r => r.b.held1 && r.b.words1 === RR_HELD_WORDS && r.b.threw2 && r.b.toasts === 1],
  B4: ['settings file found, nothing asked yet: the set-up asks before making a NEW folder and refuses (0 folders)', r => r.bFound.folders === 0 && r.bFound.cfg === 0 && r.bFound.held && r.bFound.msg === RR_HELD_WORDS],
  B5: ['…and with no answer from Drive it makes the folders as before', r => r.bUnknown.folders === 3 && r.bUnknown.err === ''],
  B3: ['not held: the set-up runs as before (folders made, settings written)', r => r.bOk.folders === 3 && r.bOk.cfg >= 1 && r.bOk.err === ''],
  C1: ['start-up, remembered sheet in the trash → no folder set-up, the collection loads, held', r => r.c.trashed.ensures === 0 && r.c.trashed.loads === 1 && r.c.trashed.held === 'trashed'],
  C2: ['start-up, remembered sheet gone → no folder set-up, the load still runs (the gone screen follows)', r => r.c[404].ensures === 0 && r.c[404].loads === 1 && r.c[404].held === 'gone'],
  C3: ['start-up, sheet fine or no answer → the set-up runs exactly as before', r => r.c.ok.ensures === 1 && r.c.ok.loads === 1 && r.c[500].ensures === 1 && r.c[500].loads === 1 && r.c[500].held === ''],
  F1: ['a refused photo says why after the count; a plain failure keeps the plain count', r => r.f.toasts.some(t => /did not upload/.test(t) && t.indexOf(RR_HELD_WORDS) >= 0) && r.f.plain.length === 1 && r.f.plain[0].indexOf(RR_HELD_WORDS) < 0],
  E1: ['Start a new collection: the hold is cleared and the new set-up makes its folders', r => r.e.heldBefore === 'gone' && r.e.setupErr === '' && r.e.folders === 3],
};
let RR_HELD_WORDS = '';

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const o = await openApp(browser, null);
  try { RR_HELD_WORDS = await o.pg.evaluate(() => RR_SHEET_GONE.heldNoFolders); } catch (e) {}
  ok('the words live in RR_SHEET_GONE.heldNoFolders', !!RR_HELD_WORDS && /trash/.test(RR_HELD_WORDS), RR_HELD_WORDS);
  let R = null;
  try { R = await scenario(o.pg); } catch (e) { ok('scenario runs', false, e.message); }
  if (R) Object.keys(RULES).forEach(k => { let v = false; try { v = !!RULES[k][1](R); } catch (e) {} ok(k + ' ' + RULES[k][0], v, J(R)); });
  ok('no page errors', o.errs.length === 0, o.errs.join(' | '));
  await o.pg.close();

  const src = (n) => fs.readFileSync(path.join(APP, n), 'utf8');
  const dRule = afterLoadRule(src('app-data.js'));
  ok('D1 every after-load settings write asks the hold (' + dRule.calls + ' calls)', dRule.calls >= 3 && dRule.bad.length === 0, 'unguarded at line(s) ' + dRule.bad.join(', '));

  // ── P — planted offenders ──
  const plant = (n, from, to) => { const s = src(n); const c = s.split(from).length - 1; if (c !== 1) throw new Error('plant anchor found ' + c + ' times in ' + n + ': ' + from.slice(0, 70)); return { [n]: s.split(from).join(to) }; };
  const plants = [
    ['P1 "unknown" holds too', () => plant('drive.js', "  if (st === 'trashed' || st === 'gone') _rrSheetHeld[k] = st;", "  if (st !== 'ok') _rrSheetHeld[k] = st;"), ['A2']],
    ['P2 the folder set-up ignores the hold at its door', () => plant('drive.js', "  // The member is told once; the caller gets an error carrying the same words.\n  if (typeof rrHomeSheetHeld === 'function' && rrHomeSheetHeld()) throw _rrHeldRefusal();", "  // (planted)"), ['B1']],
    ['P2b no question before making a NEW folder', () => plant('drive.js', "      try { await rrSheetStatus(_homeId); } catch (eSt) {}\n      if (typeof rrHomeSheetHeld === 'function' && rrHomeSheetHeld()) throw _rrHeldRefusal();", "      void 0;"), ['B4']],
    ['P2c refusing on no answer too', () => plant('drive.js', "      try { await rrSheetStatus(_homeId); } catch (eSt) {}\n      if (typeof rrHomeSheetHeld === 'function' && rrHomeSheetHeld()) throw _rrHeldRefusal();", "      try { await rrSheetStatus(_homeId); } catch (eSt) {}\n      throw _rrHeldRefusal();"), ['B5']],
    ['P9 a loaded sheet held as gone', () => plant('drive.js', "  if (st === 'gone' && _rrSheetLoaded[k]) return;\n", "\n"), ['A4']],
    ['P10 a refused photo gives only the count', () => plant('write-outbox.js', "    if (err && err.rrWords) _rrPhotoMissWhy = String(err.rrWords);", "    void 0;"), ['F1']],
    ['P3 the words shown every time', () => plant('drive.js', "  if (!_rrHeldSaid) { _rrHeldSaid = true;", "  if (true) { _rrHeldSaid = true;"), ['B2']],
    ['P4 start-up does not ask first', () => plant('app-auth.js', "        if (_sgSt !== 'trashed' && _sgSt !== 'gone') driveEnsureSetup()", "        driveEnsureSetup()"), ['C1', 'C2']],
    ['P5 start-up skips the set-up for every answer', () => plant('app-auth.js', "        if (_sgSt !== 'trashed' && _sgSt !== 'gone') driveEnsureSetup()", "        if (false) driveEnsureSetup()"), ['C3']],
    ['P7 the hold kept for every sheet, not the home one', () => plant('drive.js', "    return (id && _rrSheetHeld[String(id)]) || '';", "    var _ks = Object.keys(_rrSheetHeld); return _ks.length ? _rrSheetHeld[_ks[0]] : '';"), ['A3', 'E1']],
  ];
  for (const [name, mkServed, mustRed] of plants) {
    let served; try { served = mkServed(); } catch (e) { ok(name + ' — plant applies', false, e.message); continue; }
    const op = await openApp(browser, served);
    let Rp = null, threw = '';
    try { Rp = await scenario(op.pg, [...new Set(mustRed.map(k => k[0]))]); } catch (e) { threw = String(e && e.message || e); }
    const red = mustRed.filter(k => { if (!Rp) return true; try { return !RULES[k][1](Rp); } catch (e) { return true; } });
    ok(name + ' → turns ' + mustRed.join(', ') + ' red', red.length === mustRed.length, 'still green: ' + mustRed.filter(k => red.indexOf(k) < 0).join(', ') + (threw ? ' (scenario threw: ' + threw.slice(0, 160) + ')' : ''));
    await op.pg.close();
  }
  // D's planted offender: one after-load write without the hold
  const dp = afterLoadRule(src('app-data.js').replace("      if (!(typeof rrHomeSheetHeld === 'function' && rrHomeSheetHeld())) driveWriteConfig({", '      driveWriteConfig({'));
  ok('P8 an after-load settings write without the hold → D1 red', dp.bad.length === 1, J(dp));
  const dc = afterLoadRule(src('app-data.js').replace("      if (!(typeof rrHomeSheetHeld === 'function' && rrHomeSheetHeld())) driveWriteConfig({", '      // driveWriteConfig({'));
  ok('P8b a commented-out write is not counted as a call', dc.bad.length === 0 && dc.calls === dRule.calls - 1, J(dc));
  await browser.close();
  console.log((fail ? 'FAILED' : 'PASSED') + '  —  trash_folder: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
