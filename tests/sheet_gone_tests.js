#!/usr/bin/env node
// ══════════════════════════════════════════════════════════════════════════
// SHEET GONE — when a member's collection sheet is in the Drive trash or gone,
// say so plainly and offer a clean start (sheetgone)   (real Chromium, the REAL app)
//
// [stated] Brad 2026-11-28 13:15 CT forwarded customer Cyg Van's email (he
// deleted the Rail Roster folder and sheet from his Drive and "could not get
// this stupid api to start fresh") → 13:21 CT "yes" (plan) → 13:23 CT "yes"
// (build). PLAN_2026-11-28_SHEET_GONE.md.
//
// Owners: drive.js rrSheetStatus (THE answer — 'gone' only on Drive's own 404),
// app-data.js rrSheetGoneCheck / _rrSgScreen / rrSheetGoneStartNew, and the
// _pdLoadBanner hand-off. Words: config.js RR_SHEET_GONE.
//
//   A  the answer: ok / trashed / gone (404) / unknown (403, 500, offline, not signed in)
//   B  the start check shows the TRASH screen only — never "gone"
//   C  a failed load: trash → trash screen; gone → gone screen; anything else →
//      the old banner, exactly as before
//   D  owner accounts never see Start a new collection
//   E  Start a new collection: second yes, re-check, forget the dead id, ONE create
//   F  a tap outside the screen does nothing
//   P  planted offenders — each rule undone in a served copy must turn red
// ══════════════════════════════════════════════════════════════════════════
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  sheet_gone_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function ok(n, cond, extra) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (extra == null ? '' : String(extra)).slice(0, 600))); cond ? pass++ : fail++; }

async function scenario(pg, only) {
  return pg.evaluate(async (only) => {
    const want = (k) => !only || only.indexOf(k) >= 0;   // a planted copy runs only the parts its rules need (180 s budget)
    const R = {};
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    window.showToast = (m) => { (window.__toasts = window.__toasts || []).push(String(m)); };
    window.buildDashboard = () => {}; window.renderBrowse = () => {};
    window.rrPassLapsed = () => false;
    window.rrWaitForPass = async () => false;   // a 401 gets no renewed pass (no 25 s wait in a test)
    window.errReportOpen = () => { window.__help = (window.__help || 0) + 1; };
    accessToken = 'TEST-PASS';
    // Drive answers whatever __drive says; every other Google call is refused
    const realFetch = window.fetch;
    window.__driveCalls = 0;
    window.fetch = async (url, o) => {
      const u = String(url);
      if (u.indexOf('googleapis.com/drive/v3/files/') >= 0) {
        window.__driveCalls++;
        window.__lastDriveUrl = u;
        const d = window.__drive;
        if (d === 'offline') throw new TypeError('Failed to fetch');
        const id = decodeURIComponent(u.split('/files/')[1].split('?')[0]);
        if (d === 'ok' || d === 'trashed') return new Response(JSON.stringify({ id, trashed: d === 'trashed' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        if (d === 'wrongid') return new Response(JSON.stringify({ kind: 'drive#file' }), { status: 200 });
        return new Response(JSON.stringify({ error: { code: d, message: 'x' } }), { status: d });
      }
      return realFetch(url, o);
    };
    const member = { name: 'Test', email: 'member@example.test' };
    const owner = { name: 'Owner', email: RR_OWNER_EMAILS[0] };
    const reset = (user) => {
      document.querySelectorAll('#rr-sheet-gone,#pd-load-banner').forEach(e => e.remove());
      for (const k in _rrSgShown) delete _rrSgShown[k];
      for (const k in _rrSgStartAsked) delete _rrSgStartAsked[k];
      _rrSgStarting = false;
      window._offlineMode = false;
      state.user = user || member;
      rrSetHomeSheet('DEAD-SHEET', 'test');
      localStorage.setItem('lv_personal_id', 'DEAD-SHEET');
      localStorage.setItem(rrPersonalCacheKey(''), '{"x":1}');
      window.__creates = 0; window.__loads = 0; window.__help = 0; window.__toasts = [];
    };
    const screen = () => { const s = document.getElementById('rr-sheet-gone'); return s ? s.getAttribute('data-kind') : null; };
    const has = (id) => !!document.querySelector('#rr-sheet-gone #' + id);
    const until = async (fn, max) => { const t0 = Date.now(); while (!fn() && Date.now() - t0 < (max || 1500)) await sleep(10); };

    if (want('A')) {
    // A — the answer
    reset();
    R.answers = {};
    for (const d of ['ok', 'trashed', 404, 403, 401, 500, 'offline', 'wrongid']) { window.__drive = d; R.answers[d] = await rrSheetStatus('DEAD-SHEET'); }
    accessToken = null; localStorage.removeItem('lv_token'); window.__drive = 404;
    R.answers.signedOut = await rrSheetStatus('DEAD-SHEET');
    accessToken = 'TEST-PASS';
    R.answers.noId = await rrSheetStatus('');
    window.__drive = 'ok'; await rrSheetStatus('DEAD-SHEET');
    R.allDrives = /[?&]supportsAllDrives=true/.test(window.__lastDriveUrl || '');
    }

    if (want('B')) {
    // B — the start check
    reset(); window.__drive = 'trashed';
    R.startTrashed = await rrSheetGoneCheck('start'); R.startTrashedScreen = screen();
    R.startTrashedOpen = has('rr-sg-open') && document.querySelector('#rr-sg-open').getAttribute('href') === RR_SHEET_GONE.driveTrashUrl;
    reset(); window.__drive = 404;
    R.startGone = await rrSheetGoneCheck('start'); R.startGoneScreen = screen();
    reset(); window.__drive = 'ok';
    R.startOk = await rrSheetGoneCheck('start'); R.startOkScreen = screen();
    const callsBefore = window.__driveCalls;
    R.startTwice = await rrSheetGoneCheck('start'); R.startTwiceCalls = window.__driveCalls - callsBefore;
    reset(); window.__drive = 500;
    R.startUnknown = await rrSheetGoneCheck('start');
    window.__drive = 'trashed';
    R.startAfterUnknown = await rrSheetGoneCheck('start'); R.startAfterUnknownScreen = screen();
    reset(); window.__drive = 'trashed'; window._offlineMode = true;
    R.startOffline = await rrSheetGoneCheck('start');
    }

    // C — a failed load
    const loadCase = async (d, user) => {
      reset(user); window.__drive = d;
      _pdLoadBanner('load');
      await until(() => screen() || document.getElementById('pd-load-banner'));
      const b = document.getElementById('pd-load-banner');
      return { screen: screen(), banner: !!b, bannerText: b ? b.textContent : '', start: has('rr-sg-start'), help: has('rr-sg-help') };
    };
    if (want('C')) {
    R.load = {};
    for (const d of [404, 'trashed', 403, 500, 'offline', 'ok']) R.load[d] = await loadCase(d);
    // already told: Not now, then another failed load → nothing more (no banner, no second screen)
    reset(); window.__drive = 404;
    _pdLoadBanner('load'); await until(() => screen());
    document.querySelector('#rr-sg-later').click();
    _pdLoadBanner('load'); await sleep(120);
    R.afterNotNow = { screen: screen(), banner: !!document.getElementById('pd-load-banner') };
    }

    if (want('D')) {
    // D — owner
    R.ownerGone = await loadCase(404, owner);
    reset(owner); window.__drive = 404;
    R.ownerStart = await rrSheetGoneStartNew('DEAD-SHEET', null);
    R.ownerCreates = window.__creates;
    }

    if (want('E')) {
    // E — Start a new collection
    window.createPersonalSheet = async () => {
      window.__creates++;
      window.__atCreate = { sheet: state.personalSheetId, ls: localStorage.getItem('lv_personal_id'), cache: localStorage.getItem(rrPersonalCacheKey('')) };
      await sleep(30);
      rrSetHomeSheet('NEW-SHEET', 'set-up'); localStorage.setItem('lv_personal_id', 'NEW-SHEET');
      return 'NEW-SHEET';
    };
    window.loadAllData = async () => {
      window.__loads++;
      window.__atLoad = { failed: window._pdLoadFailed, retried: window._pdEmptyRetried, banner: !!document.getElementById('pd-load-banner') };
      _pdLoadBanner('link');   // as a drain's load does while the home sheet is empty for those seconds
    };
    window.driveWriteConfig = async (patch) => { (window.__cfgWrites = window.__cfgWrites || []).push(patch); };
    let answer = true;
    window.appConfirm = async (msg, o) => { window.__asked = (window.__asked || 0) + 1; await sleep(40); return answer; };
    const startCase = async (ans, recheck) => {
      reset(); window.__drive = 404; window.__asked = 0; window.__atCreate = null; window.__atLoad = null;
      localStorage.removeItem(RR_SHEET_GONE.keptIdKey); window.__cfgWrites = [];
      window._pdLoadFailed = true; window._pdEmptyRetried = true;   // as the real failed load leaves them
      _pdLoadBanner('load'); await until(() => has('rr-sg-start'));
      answer = ans;
      const p = (async () => { await sleep(10); window.__drive = recheck; })();
      document.querySelector('#rr-sg-start').click();
      await p; await sleep(60); await until(() => !_rrSgStarting);
      return { asked: window.__asked, creates: window.__creates, loads: window.__loads, at: window.__atCreate, atLoad: window.__atLoad,
               keptId: localStorage.getItem(RR_SHEET_GONE.keptIdKey), cfgWrites: (window.__cfgWrites || []).slice(),
               bannerAfter: !!document.getElementById('pd-load-banner'),
               idNow: localStorage.getItem('lv_personal_id'), screenAfter: screen(), toasts: window.__toasts.slice() };
    };
    R.startYes = await startCase(true, 404);
    // the NEW, empty collection then runs the REAL empty-collection guard: no "Nothing is lost" banner
    window._loadPersonalFromSheets = async () => {};   // the new sheet answers, with no rows
    state.personalData = {}; window.__drive = 'ok';
    const _st = window.setTimeout;   // the guard's 4-second retry, run at once (the suite has a 180 s budget)
    window.setTimeout = (fn, ms, ...a) => _st(fn, ms >= 4000 ? 5 : ms, ...a);
    try { _pdEmptyGuard(); } finally { window.setTimeout = _st; }
    await sleep(400);
    R.newEmpty = { banner: !!document.getElementById('pd-load-banner'), screen: screen() };
    R.startNo = await startCase(false, 404);
    R.startBack = await startCase(true, 'ok');
    // a double tap: two clicks before the first question is answered
    reset(); window.__drive = 404; answer = true;
    _pdLoadBanner('load'); await until(() => has('rr-sg-start'));
    // 2026-12-21 (steady E4 / P5): both taps' "Are you sure?" answers are released
    // TOGETHER once both have asked — so without the guard the two starts truly
    // overlap every time. Before, each answer came on its own 40 ms timer, and under
    // load the second could land after the first had already moved the home sheet,
    // making the planted "no double-tap guard" (P5) pass by luck (2 of 15 alone on
    // the v0.9.2233 train). With the guard only one tap asks: its answer comes at 400 ms.
    const _confirm1 = window.appConfirm;
    let _held = [];
    window.appConfirm = (msg, o) => {
      window.__asked = (window.__asked || 0) + 1;
      return new Promise(res => {
        _held.push(res);
        if (_held.length === 2) { const h = _held; _held = []; h.forEach(r => r(answer)); }
        else setTimeout(() => { const i = _held.indexOf(res); if (i >= 0) { _held.splice(i, 1); res(answer); } }, 400);
      });
    };
    try { await Promise.all([rrSheetGoneStartNew('DEAD-SHEET', null), rrSheetGoneStartNew('DEAD-SHEET', null)]); }
    finally { window.appConfirm = _confirm1; }
    R.doubleCreates = window.__creates;
    }

    if (want('F')) {
    // F — a tap outside does nothing
    reset(); window.__drive = 'trashed';
    await rrSheetGoneCheck('start');
    const ov = document.getElementById('rr-sheet-gone');
    ov.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await sleep(50);
    R.outside = screen();
    R.guarded = !!ov._rrGuarded;
    }
    reset();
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

const J = (a) => JSON.stringify(a);
const RULES = {
  A1: ['Drive "has it" → ok; "in the trash" → trashed; 404 → gone', r => r.answers.ok === 'ok' && r.answers.trashed === 'trashed' && r.answers[404] === 'gone'],
  A2: ['403, 401, 500, offline, an answer naming no file, not signed in, no id → unknown (never gone)', r => ['403', '401', '500', 'offline', 'wrongid', 'signedOut', 'noId'].every(k => r.answers[k] === 'unknown')],
  B1: ['start + trashed → the trash screen, with the Drive trash link', r => r.startTrashed === true && r.startTrashedScreen === 'trashed' && r.startTrashedOpen],
  B2: ['start + gone → nothing (gone is decided only after a failed load)', r => r.startGone === false && r.startGoneScreen === null],
  A3: ['the question asks for shared drives too (a sheet in one is not "gone")', r => r.allDrives === true],
  B3: ['the start check asks Drive once per sheet per session (an "ok" sheet: no screen, no second call)', r => r.startOk === false && r.startOkScreen === null && r.startTwice === false && r.startTwiceCalls === 0],
  B5: ['a start check with no answer (500) asks again next time', r => r.startUnknown === false && r.startAfterUnknown === true && r.startAfterUnknownScreen === 'trashed'],
  B4: ['offline → no check, no screen', r => r.startOffline === false],
  C1: ['failed load + gone → the gone screen, not "Nothing is lost"', r => r.load[404].screen === 'gone' && !r.load[404].banner && r.load[404].start && r.load[404].help],
  C2: ['failed load + trashed → the trash screen', r => r.load.trashed.screen === 'trashed' && !r.load.trashed.banner],
  C3: ['failed load + 403 / 500 / offline / ok → the old banner exactly as before, no screen', r => [403, 500, 'offline', 'ok'].every(k => r.load[k].screen === null && r.load[k].banner && /couldn't load your saved collection/.test(r.load[k].bannerText))],
  C4: ['already told: after Not now, another failed load shows nothing more', r => r.afterNotNow.screen === null && r.afterNotNow.banner === false],
  D1: ['owner + gone → the screen has Get help and NO Start a new collection', r => r.ownerGone.screen === 'gone' && r.ownerGone.help && !r.ownerGone.start],
  D2: ['owner → Start a new collection refuses even when called', r => r.ownerStart === false && r.ownerCreates === 0],
  E1: ['Start → asked once more → ONE create, made with the dead id already forgotten (device + stored copy)', r => r.startYes.asked === 1 && r.startYes.creates === 1 && r.startYes.loads === 1 && r.startYes.at && r.startYes.at.sheet === null && r.startYes.at.ls === null && r.startYes.at.cache === null && r.startYes.idNow === 'NEW-SHEET' && r.startYes.screenAfter === null],
  E5: ['the new collection starts with the failed load\'s flags cleared and no banner', r => r.startYes.atLoad && r.startYes.atLoad.failed === false && r.startYes.atLoad.retried === false && r.startYes.atLoad.banner === false],
  E6: ['…and the REAL empty-collection guard then shows no "Nothing is lost" banner', r => r.newEmpty.banner === false && r.newEmpty.screen === null],
  E7: ['the old sheet\'s id is kept — on the device and in the Drive settings file', r => r.startYes.keptId === 'DEAD-SHEET' && r.startYes.cfgWrites.some(p => p && p.replacedSheetId === 'DEAD-SHEET')],
  E8: ['a "lost its link" banner put up while the new sheet was made is gone afterwards', r => r.startYes.bannerAfter === false],
  E2: ['answering Go back → nothing made, the old id kept', r => r.startNo.asked === 1 && r.startNo.creates === 0 && r.startNo.idNow === 'DEAD-SHEET'],
  E3: ['Drive answers again on the re-check → nothing made, the old id kept, the member told', r => r.startBack.creates === 0 && r.startBack.idNow === 'DEAD-SHEET' && r.startBack.toasts.some(t => t === RR_SHEET_GONE_changed)],
  E4: ['two taps at once → ONE create', r => r.doubleCreates === 1],
  F1: ['a tap outside the screen leaves it open — through the one guard (rrDismissGuard)', r => r.outside === 'trashed' && r.guarded === true],
};
let RR_SHEET_GONE_changed = '';

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const o = await openApp(browser, null);
  try { RR_SHEET_GONE_changed = await o.pg.evaluate(() => RR_SHEET_GONE.changed); } catch (e) {}
  let R = null;
  try { R = await scenario(o.pg); } catch (e) { ok('scenario runs', false, e.message); }
  if (R) Object.keys(RULES).forEach(k => { let v = false; try { v = !!RULES[k][1](R); } catch (e) {} ok(k + ' ' + RULES[k][0], v, J(R)); });
  ok('no page errors', o.errs.length === 0, o.errs.join(' | '));
  await o.pg.close();

  // ── P — planted offenders ──
  const src = (n) => fs.readFileSync(path.join(APP, n), 'utf8');
  const plant = (n, from, to) => { const s = src(n); const c = s.split(from).length - 1; if (c !== 1) throw new Error('plant anchor found ' + c + ' times in ' + n + ': ' + from.slice(0, 60)); return { [n]: s.split(from).join(to) }; };
  // 2026-11-29 (trashfolder): rrSheetStatus now keeps its answer in `st` (to note the hold) —
  // P1 is planted on that line (was: `return (e && e.status === 404) ? 'gone' : 'unknown';`), same rule.
  const plants = [
    ['P1 any Drive error read as "gone"', () => plant('drive.js', "st = (e && e.status === 404) ? 'gone' : 'unknown';", "st = 'gone';"), ['A2', 'C3']],
    ['P2 the start check shows "gone" too', () => plant('app-data.js', "if (st === 'gone' && why === 'load')", "if (st === 'gone')"), ['B2']],
    ['P3 no owner guard on the screen', () => plant('app-data.js', "  var owner = (typeof rrIsRealOwner === 'function') && rrIsRealOwner();\n", "  var owner = false;\n"), ['D1']],
    ['P4 no re-check before making the new sheet', () => plant('app-data.js', "if ((await rrSheetStatus(sid)) !== 'gone') {", "if (false) {"), ['E3']],
    ['P5 no double-tap guard', () => plant('app-data.js', "  if (_rrSgStarting) return false;\n", "\n"), ['E4']],
    ['P6 the load banner skips the check', () => plant('app-data.js', "if (kind === 'load' && !checked) {", "if (false) {"), ['C1', 'C2']],
    ['P7 the dead id is not forgotten', () => plant('app-data.js', "['lv_personal_id', 'lv_vault_id',", "['lv_vault_id',"), ['E1']],
    ['P8 no second yes', () => plant('app-data.js', "    var yes = await appConfirm(W.confirmBody,", "    var yes = true || await appConfirm(W.confirmBody,"), ['E1', 'E2']],
    ['P9 the failed load\'s flags kept for the new collection', () => plant('app-data.js', "    window._pdLoadFailed = false;\n    window._pdEmptyRetried = false;\n", "\n"), ['E5', 'E6']],
    ['P10 no shared-drive flag', () => plant('drive.js', "?fields=id,trashed&supportsAllDrives=true'", "?fields=id,trashed'"), ['A3']],
    ['P11 "already told" forgotten (a later failed load shows the banner)', () => plant('app-data.js', "    if (told()) return why === 'load';\n    if (why === 'start')", "    if (told()) return false;\n    if (why === 'start')"), ['C4']],
    ['P12 the old id not kept on the device', () => plant('app-data.js', "    try { localStorage.setItem(W.keptIdKey, String(sid)); } catch (e) {}\n", "\n"), ['E7']],
    ['P12b the old id not written to the settings file', () => plant('app-data.js', "await driveWriteConfig({ replacedSheetId: String(sid) });", "void 0;"), ['E7']],
    ['P16 the in-between banner left up', () => plant('app-data.js', "    var _b2 = document.getElementById('pd-load-banner'); if (_b2) _b2.remove();\n", "\n"), ['E8']],
    ['P13 no answer still uses up the start check', () => plant('app-data.js', "    if (why === 'start' && st === 'unknown') delete _rrSgStartAsked[sid];", ""), ['B5']],
    ['P14 the offline guard removed', () => plant('app-data.js', "    if (!sid || !state.user || window._offlineMode) return false;", "    if (!sid || !state.user) return false;"), ['B4']],
    ['P15 no dismiss guard on the screen', () => plant('app-data.js', "  if (typeof window.rrDismissGuard === 'function') window.rrDismissGuard(ov, close);", ""), ['F1']],
  ];
  if (!plantsOn()) plantsSkipped(plants.length);   // 2026-11-29 gate: planted proofs run nightly (tests/lib/plants.js)
  else for (const [name, mkServed, mustRed] of plants) {
    let served; try { served = mkServed(); } catch (e) { ok(name + ' — plant applies', false, e.message); continue; }
    const op = await openApp(browser, served);
    let Rp = null, threw = '';
    try { Rp = await scenario(op.pg, [...new Set(mustRed.map(k => k[0]))]); } catch (e) { threw = String(e && e.message || e); }
    const red = mustRed.filter(k => { if (!Rp) return true; try { return !RULES[k][1](Rp); } catch (e) { return true; } });
    ok(name + ' → turns ' + mustRed.join(', ') + ' red', red.length === mustRed.length, 'still green: ' + mustRed.filter(k => red.indexOf(k) < 0).join(', ') + (threw ? ' (scenario threw: ' + threw.slice(0, 120) + ')' : ''));
    await op.pg.close();
  }
  await browser.close();
  console.log((fail ? 'FAILED' : 'PASSED') + '  —  sheet_gone: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
