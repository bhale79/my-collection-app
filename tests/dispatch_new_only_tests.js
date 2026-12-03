// ═══════════════════════════════════════════════════════════════
// dispatch_new_only_tests.js — 2026-12-03 (dispatchnew).
//
// Brad 2026-12-03 14:01 CT: "does a new customer see every dispatch board we
// have sent?" → 14:03 CT "yes" (plan PLAN_2026-12-03_DISPATCH_NEW_ONLY.md) →
// 14:05 CT "yes" (build it).
//
// A brand-new customer only gets pop-ups / the unread count for announcements
// posted on or after the day they started. Older ones stay on the board.
// Existing customers: nothing changes ('0' = no cut-off).
//
//   • DISPATCH_CFG.startKey (lv_dispatch_start) — ONE account setting;
//   • _dbDecideStart — decided once: known → keep; anything read → '0';
//     nothing read + the settings REALLY arrived (drive.js _rrPrefsSyncOk) →
//     today; otherwise undecided (no pop-up, no count) this session;
//   • _dbBeforeStart — THE rule; a blank date is never "older";
//   • _dbStartUnion — two devices meeting: '0' wins, else the earlier day
//     (registered in RR_PREF_ALWAYS_UNION, run through the real rrPrefsMerge).
//
// The real functions are lifted out of dispatch-board.js / drive.js and run
// against a fake store. Section P plants each fault back; the named check
// must go red.
// Run:  node tests/dispatch_new_only_tests.js
// ═══════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs');
const path = require('path');
const APP = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
const DB = APP('dispatch-board.js'), DRIVE = APP('drive.js');
let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail ? '  -> ' + detail : '')); }
}
function section(t) { console.log('\n== ' + t + ' =='); }
const code = src => src.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');

function grab(src, name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) return '';
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } }
  return '';
}
function cfgOf(src) {
  const i = src.indexOf('var DISPATCH_CFG = {');
  const j = src.indexOf('};', i);
  return src.slice(i, j + 2);
}
// The registration statement (top level of dispatch-board.js).
function regOf(src) {
  const i = src.indexOf('window.RR_PREF_ALWAYS_UNION = window.RR_PREF_ALWAYS_UNION');
  if (i < 0) return '';
  const j = src.indexOf('} catch (e) {}', i);
  return 'try {\n' + src.slice(i, j) + '} catch (e) {}';
}
const FNS = ['_dbParseDate', '_dbListAt', '_dbSeen', '_dbMarkSeen', '_dbIsExpired', '_dbStartText', '_dbStartKnown',
  '_dbBeforeStart', '_dbTodayText', '_dbDecideStart', '_dbStartUnion', '_dbSeenUnion', '_dbUnseen'];

// One "device": its own store, a _prefSet spy, and a window.
function device(src, store, win) {
  const prefSets = [];
  win = win || {};
  const ls = {
    getItem: k => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  };
  const body = 'var _dbItems = null;\n' + cfgOf(src) + '\n' + FNS.map(n => grab(src, n)).join('\n') + '\n' + regOf(src)
    + '\nreturn { decide: _dbDecideStart, before: _dbBeforeStart, known: _dbStartKnown, union: _dbStartUnion, seenUnion: _dbSeenUnion, mark: _dbMarkSeen, today: _dbTodayText,'
    + ' unseen: function (items) { _dbItems = items; return _dbUnseen(); }, cfg: DISPATCH_CFG };';
  const api = new Function('localStorage', '_prefSet', 'window', body)(ls, (k, v) => { prefSets.push([k, v]); store[k] = String(v); }, win);
  return { api, store, prefSets, win };
}

const START = 'lv_dispatch_start', SEEN = 'lv_dispatch_seen', ACCT = 'lv_dispatch_seen_acct';
const DAY = 86400000;
function isoLocal(d) { const p = n => (n < 10 ? '0' : '') + n; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
const TODAY = isoLocal(new Date());
const utc = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); };
// Announcements: one old, one posted today, one with no date, one old + expired.
function items() {
  return [
    { id: 'R100', date: utc('2025-06-01'), title: 'old release', expires: null },
    { id: 'A200', date: utc(TODAY), title: 'posted today', expires: null },
    { id: 'A300', date: null, title: 'no date', expires: null },
    { id: 'A050', date: utc('2025-01-01'), title: 'old expired', expires: new Date(Date.now() - 10 * DAY) },
  ];
}
const ids = arr => (arr || []).map(i => i.id).sort().join(',');

// rrPrefsMerge, the real one from drive.js, with the board's union registered.
function merge(driveSrc, local, stamps, remote, always) {
  const body = 'const PREF_AT_SUFFIX = "__at";\n' + grab(driveSrc, 'rrPrefsMerge') + '\nreturn rrPrefsMerge;';
  return new Function(body)()(local, stamps, remote, Date.now(), {}, {}, always);
}

function run(src, driveSrc) {
  const r = {};
  // N1 — a new account: nothing read, the settings really arrived → today.
  const N = device(src, {}, { _rrPrefsSyncOk: true, _rrPrefsSyncDone: true });
  N.api.decide();
  r.n1_today = N.store[START] === TODAY;
  r.n1_viaPrefSet = N.prefSets.some(([k, v]) => k === START && v === TODAY);
  // N2 — that new account: old ones gone from pop-up/count; today's + undated stay.
  r.n2_unseen = ids(N.api.unseen(items()));
  // N3 — an existing customer on a device that read announcements; settings pull FAILED.
  const E = device(src, { [SEEN]: JSON.stringify(['R090']) }, { _rrPrefsSyncDone: true });
  E.api.decide();
  r.n3_zero = E.store[START] === '0';
  r.n3_unseen = ids(E.api.unseen(items()));
  // N4 — an existing customer on a NEW device: the account's read list arrived.
  const E2 = device(src, { [ACCT]: JSON.stringify(['R090']) }, { _rrPrefsSyncOk: true, _rrPrefsSyncDone: true });
  E2.api.decide();
  r.n4_zero = E2.store[START] === '0';
  // N5 — nothing read, the settings did NOT really arrive (failed pull / 30 s give-up).
  const U = device(src, {}, { _rrPrefsSyncDone: true });
  U.api.decide();
  r.n5_undecided = !Object.prototype.hasOwnProperty.call(U.store, START) && U.prefSets.length === 0;
  r.n5_unseen = ids(U.api.unseen(items()));
  // N6 — a start already known is never overwritten (later sessions read things).
  const K = device(src, { [START]: '2026-12-01', [SEEN]: JSON.stringify(['A200']) }, { _rrPrefsSyncOk: true });
  K.api.decide();
  r.n6_kept = K.store[START] === '2026-12-01' && K.prefSets.length === 0;
  // N7 — the union: '0' wins; else the earlier day; a missing side takes the other.
  const u = N.api.union;
  r.n7 = [u('0', '2026-12-03') === '0', u('2026-12-03', '0') === '0', u('2026-12-05', '2026-12-03') === '2026-12-03',
    u('2026-12-03', '2026-12-05') === '2026-12-03', u('', '2026-12-03') === '2026-12-03', u('2026-12-03', '') === '2026-12-03',
    u('2026-12-03', '2026-12-03') === '2026-12-03'];
  // N8 — registered on RR_PREF_ALWAYS_UNION and run through the REAL merge:
  // a device holding a day meets an account holding '0' → '0' applied here.
  const reg = N.win.RR_PREF_ALWAYS_UNION && N.win.RR_PREF_ALWAYS_UNION[START];
  r.n8_registered = typeof reg === 'function';
  if (r.n8_registered) {
    const m = merge(driveSrc, { [START]: '2026-12-03' }, { [START]: String(Date.now()) }, { [START]: { v: '0', t: 1 } }, { [START]: reg });
    r.n8_merge = m.apply[START] === '0';
    const m2 = merge(driveSrc, { [START]: '2026-12-05' }, { [START]: '5' }, { [START]: { v: '2026-12-03', t: 9 } }, { [START]: reg });
    r.n8_merge2 = m2.apply[START] === '2026-12-03';
  } else { r.n8_merge = false; r.n8_merge2 = false; }
  // N8b — the merge also: pushes a device's day to an account with none; writes
  // nothing when both agree; hands the account's day to a device with none.
  if (r.n8_registered) {
    const p1 = merge(driveSrc, { [START]: '2026-12-03' }, { [START]: '5' }, {}, { [START]: reg });
    const p2 = merge(driveSrc, { [START]: '2026-12-03' }, { [START]: '5' }, { [START]: { v: '2026-12-03', t: 9 } }, { [START]: reg });
    const p3 = merge(driveSrc, {}, {}, { [START]: { v: '2026-12-03', t: 9 } }, { [START]: reg });
    r.n8b = !!p1.push[START] && p1.push[START].v === '2026-12-03'
      && !p2.push[START] && !(START in p2.apply)
      && p3.apply[START] === '2026-12-03' && !p3.push[START];
  } else r.n8b = false;
  // N11 — the account's READ list is combined on every meeting: an early empty
  // list from a fresh device can never wipe it (the board opened before the pull).
  const sreg = N.win.RR_PREF_ALWAYS_UNION && N.win.RR_PREF_ALWAYS_UNION[ACCT];
  r.n11_registered = typeof sreg === 'function';
  if (r.n11_registered) {
    const m = merge(driveSrc, { [ACCT]: '[]' }, { [ACCT]: String(Date.now()) }, { [ACCT]: { v: JSON.stringify(['R090', 'A001']), t: 1 } }, { [ACCT]: sreg });
    r.n11_kept = m.apply[ACCT] === JSON.stringify(['A001', 'R090']) && (!m.push[ACCT] || m.push[ACCT].v === JSON.stringify(['A001', 'R090']));   // the account is never shrunk (a push only re-sorts it)
    r.n11_grow = N.api.seenUnion(JSON.stringify(['B', 'A']), JSON.stringify(['C', 'B'])) === JSON.stringify(['A', 'B', 'C']);
    // canonical: a list _dbMarkSeen wrote equals its own union → no churn
    const C = device(src, { [ACCT]: JSON.stringify(['Z9']) }, {});
    C.api.mark(['A1']);
    r.n11_canon = N.api.seenUnion(C.store[ACCT], C.store[ACCT]) === C.store[ACCT];
    // …and the existing-customer rule then holds on that fresh device
    const F = device(src, { [ACCT]: m.apply[ACCT] }, { _rrPrefsSyncOk: true });
    F.api.decide();
    r.n11_zero = F.store[START] === '0';
  } else { r.n11_kept = r.n11_grow = r.n11_canon = r.n11_zero = false; }
  // N13 — a board visit with nothing new does not re-write the account list.
  const Q = device(src, { [ACCT]: JSON.stringify(['A001', 'R090']), [SEEN]: JSON.stringify(['A001', 'R090']) }, {});
  Q.api.mark(['A001']);
  const q1 = Q.prefSets.length === 0;
  Q.api.mark(['A777']);
  r.n13 = q1 && Q.prefSets.length === 1 && Q.prefSets[0][0] === ACCT;
  // N12 — one day of slack: a post dated the day before the start still counts;
  // two days before does not.
  const G = device(src, { [START]: '2026-12-10' }, {});
  r.n12 = G.api.before({ id: 'a', date: utc('2026-12-09') }) === false
    && G.api.before({ id: 'b', date: utc('2026-12-08') }) === true
    && G.api.before({ id: 'c', date: utc('2026-12-10') }) === false;
  // N9 — a blank date on an announcement is never "older".
  r.n9_blank = N.api.before({ id: 'X', date: null }) === false;
  // N10 — the start day is THIS device's calendar day.
  r.n10_local = N.api.today() === TODAY;

  // Source checks.
  const db = code(src), dr = code(driveSrc);
  // S1 — boot decides the start before fetching (inside the prefs-settled branch).
  const boot = db.slice(db.indexOf('(function _dbBoot()'));
  const iDecide = boot.indexOf('_dbDecideStart();'), iFetch = boot.indexOf('dbFetchAnnouncements();');
  const iBranch = boot.indexOf('if (dataReady && prefsSettled) {');
  const iClear = boot.indexOf('clearInterval(t);', iBranch);
  r.s1_boot = iBranch > 0 && iClear > iBranch && iDecide > iClear && iFetch > iDecide
    && boot.slice(0, iBranch).indexOf('_dbDecideStart') < 0;
  // S5 — still undecided after start-up: keep watching for a SUCCESSFUL pull,
  // then decide, count and pop up.
  const after = boot.slice(iFetch);
  const iWatch = after.indexOf('if (!_dbStartKnown()) {');
  const watch = iWatch > 0 ? after.slice(iWatch) : '';
  const iOk = watch.indexOf('if (_dbStartKnown() || window._rrPrefsSyncOk === true) {');
  // …and the only other way out is the time limit (no silent exit when the start arrives from the account)
  const iStop = watch.indexOf('if (waits > DISPATCH_CFG.pollMax) { clearInterval(w); return; }');
  const iD2 = watch.indexOf('_dbDecideStart();'), iB2 = watch.indexOf('_dbUpdateBadge();'), iP2 = watch.indexOf('_dbMaybePopup();');
  r.s5_watch = iWatch > 0 && iOk > 0 && iD2 > iOk && iB2 > iD2 && iP2 > iB2 && iStop > 0 && iStop < iOk
    && (watch.slice(0, iOk).match(/clearInterval\(w\)/g) || []).length === 1;
  // S2 — drive.js: the success flag is set inside rrPrefsSync AFTER the read check
  // and the apply, and NOT in the finally block (a failed pull must not set it).
  const sync = dr.slice(dr.indexOf('window.rrPrefsSync = async function'));
  const syncEnd = sync.indexOf('\n};');
  const body = sync.slice(0, syncEnd);
  const iOkChk = body.indexOf('if (!got.ok) return false;'), iApply = body.indexOf('_prefsApply(m.apply)');
  const iFlag = body.indexOf('window._rrPrefsSyncOk = true'), iFinally = body.indexOf('finally');
  r.s2_flag = iOkChk > 0 && iApply > iOkChk && iFlag > iApply && iFinally > iFlag
    && body.slice(iFinally).indexOf('_rrPrefsSyncOk') < 0;
  // S3 — the board page lists everything: dbBuildPage does not ask the start rule.
  r.s3_page = grab(src, 'dbBuildPage').indexOf('_dbBeforeStart') < 0 && grab(src, 'dbBuildPage').length > 0;
  // S4 — ONE start setting: the key is spelled only in DISPATCH_CFG.
  r.s4_one = (db.match(/lv_dispatch_start/g) || []).length === 1;
  return r;
}

function check(r) {
  const out = {};
  out.n1 = r.n1_today && r.n1_viaPrefSet;
  out.n2 = r.n2_unseen === 'A200,A300';
  out.n3 = r.n3_zero && r.n3_unseen === 'A200,A300,R100';
  out.n4 = r.n4_zero;
  out.n5 = r.n5_undecided && r.n5_unseen === '';
  out.n6 = r.n6_kept;
  out.n7 = r.n7.every(Boolean);
  out.n8 = r.n8_registered && r.n8_merge && r.n8_merge2 && r.n8b;
  out.n11 = r.n11_registered && r.n11_kept && r.n11_grow && r.n11_canon && r.n11_zero;
  out.n12 = r.n12;
  out.n13 = r.n13;
  out.n9 = r.n9_blank;
  out.n10 = r.n10_local;
  out.s1 = r.s1_boot;
  out.s2 = r.s2_flag;
  out.s3 = r.s3_page;
  out.s4 = r.s4_one;
  out.s5 = r.s5_watch;
  return out;
}

const LABEL = {
  n1: 'N1  a new customer (nothing read, settings really arrived) starts TODAY, written to the account',
  n2: 'N2  that customer: an old announcement never pops up or counts; today\'s and an undated one do',
  n3: 'N3  an existing customer (has read announcements, settings pull failed) gets "0" — nothing hidden',
  n4: 'N4  an existing customer on a new device (the account\'s read list arrived) gets "0"',
  n5: 'N5  nothing read and the settings did NOT arrive → undecided: no start written, no pop-up, no count',
  n6: 'N6  a start day already known is never overwritten',
  n7: 'N7  two devices meeting: "0" wins, otherwise the earlier day',
  n8: 'N8  registered on RR_PREF_ALWAYS_UNION and honoured by the real settings merge (drive.js): apply, push, no churn',
  n9: 'N9  an announcement with no date is never treated as older',
  n11: 'N11 the account\'s read list only grows when devices meet — an early empty list cannot make an existing customer look new',
  n12: 'N12 one day of slack: a post dated the day before the start still counts; two days before does not',
  n13: 'N13 opening the board with nothing new does not re-write the account\'s read list',
  n10: 'N10 the start day is this device\'s own calendar day',
  s1: 'S1  start-up decides the start day before fetching, after the settings have settled',
  s2: 'S2  drive.js marks a SUCCESSFUL settings pull (after the read check and the apply, not in finally)',
  s3: 'S3  the board page still lists every announcement',
  s4: 'S4  ONE start setting: lv_dispatch_start is written only in DISPATCH_CFG',
  s5: 'S5  still undecided after start-up → waits; when the start arrives (from the account or a successful pull) it counts and pops up',
};

section('The real code');
const real = check(run(DB, DRIVE));
Object.keys(LABEL).forEach(k => ok(LABEL[k], real[k]));

section('T · the start day is the device\'s own calendar day in every time zone');
// Run _dbTodayText under real far-apart zones (UTC+14 and UTC-11): their dates
// always differ from UTC's in at least one, so a UTC shortcut cannot pass.
const { spawnSync } = require('child_process');
function tzOk(src) {
  const fn = grab(src, '_dbTodayText');
  const script = fn + "\nconst tz=process.env.TZ;const want=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());process.stdout.write(_dbTodayText()===want?'OK':'BAD '+_dbTodayText()+' '+want);";
  return ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'America/Chicago'].every(tz => {
    const r = spawnSync(process.execPath, ['-e', script], { env: Object.assign({}, process.env, { TZ: tz }), encoding: 'utf8' });
    return r.stdout === 'OK';
  });
}
ok('T1  the start day matches the local date in UTC+14, UTC-11 and Central', tzOk(DB));
const tzBad = DB.split("return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());").join('return d.toISOString().slice(0, 10);');
ok('T1 planted: a UTC day (toISOString) is caught', tzBad !== DB && !tzOk(tzBad));

section('P · planted offenders — each check must see its fault');
function plant(name, file, from, to, mustFail) {
  const base = file === 'drive' ? DRIVE : DB;
  if (base.indexOf(from) < 0) { ok('P ' + name + ' (the planted text was not found — the plant must match the code)', false); return; }
  const bad = base.split(from).join(to);
  let res;
  try { res = check(run(file === 'drive' ? DB : bad, file === 'drive' ? bad : DRIVE)); }
  catch (e) { res = {}; }
  ok('P ' + name + ' → ' + mustFail + ' goes red', res[mustFail] === false);
}
plant('old announcements counted again', 'db', ' && !_dbBeforeStart(it)', '', 'n2');
plant('undecided shows everything', 'db', "  if (!_dbStartKnown()) return [];                // not decided yet: no pop-up, no count\n", '', 'n5');
plant('a failed settings pull taken as new', 'db', 'if (window._rrPrefsSyncOk === true) _prefSet', 'if (true) _prefSet', 'n5');
plant('existing customer not recognised', 'db', "    if (_dbSeen().length) { _prefSet(DISPATCH_CFG.startKey, '0'); return; }\n", '', 'n3');
plant('a known start overwritten', 'db', '    if (_dbStartKnown()) return;\n', '', 'n6');
plant('union lets a day beat "0"', 'db', "if (A === '0' || D === '0') return '0';", "if (A === '0') return D || '0'; if (D === '0') return A || '0';", 'n7');
plant('union keeps the later day', 'db', 'return A < D ? A : D;', 'return A > D ? A : D;', 'n7');
plant('union never registered', 'db', 'window.RR_PREF_ALWAYS_UNION[DISPATCH_CFG.startKey] = _dbStartUnion;', '', 'n8');
plant('read list back to newest-wins', 'db', '  window.RR_PREF_ALWAYS_UNION[DISPATCH_CFG.seenSyncKey] = _dbSeenUnion;\n', '', 'n11');
plant('read-list union drops the account side', 'db', '(A || []).concat(D || [])', '(D || [])', 'n11');
plant('mark writes an unsorted list (churn)', 'db', 'JSON.stringify(seen.slice().sort())', 'JSON.stringify(seen.slice())', 'n11');
plant('account list re-written every visit', 'db', "&& localStorage.getItem(DISPATCH_CFG.seenSyncKey) !== json) _prefSet", ") _prefSet", 'n13');
plant('no slack day', 'db', '  startGraceDays: 1,', '  startGraceDays: 0,', 'n12');
plant('start-up decides before the settings settle', 'db', "      _dbDecideStart();   // 2026-12-03: new customer → only announcements from today on\n", '', 's1');
plant('no second chance after start-up', 'db', "            _dbDecideStart();      // nothing to do when already known", "            void 0;", 's5');
plant('silent exit when the start arrives from the account', 'db', "          if (waits > DISPATCH_CFG.pollMax) { clearInterval(w); return; }", "          if (_dbStartKnown() || waits > DISPATCH_CFG.pollMax) { clearInterval(w); return; }", 's5');
plant('blank date treated as older', 'db', 'if (!m || !item || !item.date) return false;', 'if (!m || !item) return false; if (!item.date) return true;', 'n9');
plant('the start day not today', 'db', "return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());",
  "return '1999-01-01';", 'n10');
plant('start-up never decides', 'db', '      _dbDecideStart();   // 2026-12-03', '      //_dbDecideStart();   // 2026-12-03', 's1');
plant('flag never set', 'drive', '    window._rrPrefsSyncOk = true;                    // 2026-12-03', '    void 0;                    // 2026-12-03', 's2');
plant('flag set on every exit (in finally)', 'drive', '    window._rrPrefsSyncDone = true;\n', '    window._rrPrefsSyncDone = true;\n    window._rrPrefsSyncOk = true;\n', 's2');
plant('the page hides older ones', 'db', "  var items = _dbItems || [];\n  // Visiting", "  var items = (_dbItems || []).filter(function (it) { return !_dbBeforeStart(it); });\n  // Visiting", 's3');
plant('the key spelled twice', 'db', 'localStorage.getItem(DISPATCH_CFG.startKey)', "localStorage.getItem('lv_dispatch_start')", 's4');

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
