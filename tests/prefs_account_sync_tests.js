// ════════════════════════════════════════════════════════════════════════
// prefs_account_sync_tests.js — v0.9.1779
//
// [stated] Brad, on the Photo ID switch: "my mobile photo read still says off,
// while my desktop says 20 left." v0.9.1775 fixed THAT one setting and said
// plainly that every other preference was still per-device. He then chose to
// finish the job, for all eighteen, display settings included.
//
// The merge is lifted out of drive.js and RUN. Everything below exercises the
// real `rrPrefsMerge`, not a description of it. Section F plants an offender
// for every rule and requires each to be caught.
// ════════════════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');

const DRIVE = fs.readFileSync(path.join(__dirname, '..', 'app', 'drive.js'), 'utf8');
const APP   = fs.readFileSync(path.join(__dirname, '..', 'app', 'app.js'), 'utf8');
const AUTH  = fs.readFileSync(path.join(__dirname, '..', 'app', 'app-auth.js'), 'utf8');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail ? '  -> ' + detail : '')); }
}
function grab(src, name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('could not find ' + name);
  let d = 0; const s0 = src.indexOf('{', i);
  for (let k = s0; k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); }
  }
  throw new Error('unbalanced braces in ' + name);
}
function build(src) {
  return new Function("const PREF_AT_SUFFIX = '__at';\n" + grab(src || DRIVE, 'rrPrefsMerge')
                      + '\nreturn rrPrefsMerge;')();
}
const merge = build();
const NOW = 1000000;

console.log('\n== A. The newer change wins, ONE SETTING AT A TIME ==');
{
  // The whole point of per-key stamps. With one stamp for the file, the phone
  // changing the theme would stamp over a dashboard tweak just made on the
  // desktop — the v0.9.1771 bug, one layer up.
  const r = merge(
    { lv_theme: 'light', lv_dash_slots: '6' },
    { lv_theme: '500',   lv_dash_slots: '900' },
    { lv_theme: { v: 'dark', t: 800 }, lv_dash_slots: { v: '4', t: 100 } },
    NOW);
  ok('a NEWER remote setting is adopted', r.apply.lv_theme === 'dark', JSON.stringify(r.apply));
  ok('…carrying DRIVE\'s clock, not a fresh local one',
     r.apply['lv_theme__at'] === '800', r.apply['lv_theme__at']);
  ok('…and is NOT pushed back', !('lv_theme' in r.push), JSON.stringify(r.push));
  ok('a NEWER local setting is pushed', r.push.lv_dash_slots &&
     r.push.lv_dash_slots.v === '6' && r.push.lv_dash_slots.t === 900, JSON.stringify(r.push));
  ok('…and the local value is left alone', !('lv_dash_slots' in r.apply));
  ok('ONE setting moving does not disturb the other — the whole reason for per-key stamps',
     Object.keys(r.apply).filter(function (k) { return k.indexOf('__at') < 0; }).length === 1 &&
     Object.keys(r.push).length === 1);
}

console.log('\n== B. Agreement is silent ==');
{
  const r = merge({ lv_currency: '$' }, { lv_currency: '500' },
                  { lv_currency: { v: '$', t: 500 } }, NOW);
  ok('equal stamps write nothing', Object.keys(r.push).length === 0, JSON.stringify(r.push));
  ok('…and change nothing locally', Object.keys(r.apply).length === 0, JSON.stringify(r.apply));
}

console.log('\n== C. Settings this device has never seen ==');
{
  const r = merge({}, {}, { lv_page_size: { v: '100', t: 700 } }, NOW);
  ok('a setting only the account has is adopted', r.apply.lv_page_size === '100');
  ok('…with the account\'s clock', r.apply['lv_page_size__at'] === '700');
  ok('…and nothing is pushed', Object.keys(r.push).length === 0);

  const r2 = merge({ lv_def_hasBox: 'true' }, { lv_def_hasBox: '650' }, {}, NOW);
  ok('a setting only this device has is pushed', r2.push.lv_def_hasBox.v === 'true');
  ok('…with its own clock, not now()', r2.push.lv_def_hasBox.t === 650);
}

console.log('\n== D. FIRST RUN: the device that seeds wins, then newest-wins ==');
{
  // A value set before v1779 has no stamp. Brad's two devices both have
  // eighteen of them and they disagree. Whoever syncs first seeds the file;
  // the others adopt. Without this rule "whichever synced last" wins forever,
  // which is the bug, not the rule.
  const seeder = merge({ lv_theme: 'light' }, {}, {}, NOW);
  ok('with an empty account, an unstamped local value SEEDS the file',
     seeder.push.lv_theme.v === 'light' && seeder.push.lv_theme.t === NOW,
     JSON.stringify(seeder.push));

  const second = merge({ lv_theme: 'dark' }, {}, { lv_theme: { v: 'light', t: NOW } }, NOW);
  ok('the SECOND device adopts the seeded value rather than fighting it',
     second.apply.lv_theme === 'light', JSON.stringify(second.apply));
  ok('…and does not push its own unstamped value', !('lv_theme' in second.push));

  // And from then on a real change on that second device wins normally.
  const later = merge({ lv_theme: 'dark' }, { lv_theme: String(NOW + 50) },
                      { lv_theme: { v: 'light', t: NOW } }, NOW + 60);
  ok('after seeding, a real change on the second device wins normally',
     later.push.lv_theme.v === 'dark', JSON.stringify(later.push));
}

console.log('\n== E. It is wired to the one write path, and to sign-in ==');
{
  ok('_prefSet stamps the setting it just wrote',
     /function _prefSet\(key, val\) \{[\s\S]{0,400}?localStorage\.setItem\(key \+ '__at'/.test(APP));
  ok('…AFTER writing the value, so the screen never waits on Drive',
     APP.indexOf("localStorage.setItem(key, val);") <
     APP.indexOf("localStorage.setItem(key + '__at', String(Date.now()))"));   // v0.9.1825: the reader's '0' stamp sits earlier in the file
  ok('…and asks for a push through a hook, so load order cannot break it',
     /typeof window\.rrPrefsQueuePush === 'function'/.test(APP));
  ok('the push is debounced — a settings page fires several changes in a row',
     /_prefsPushTimer = setTimeout\(/.test(DRIVE) && /clearTimeout\(_prefsPushTimer\)/.test(DRIVE));
  // v0.9.1816 — THIS CHECK USED TO PASS ON A PULL THAT NEVER RAN. It asked only
  // whether the call EXISTED; the call sat in the branch that runs when the
  // Drive config file is missing, so a normal start skipped it for five weeks
  // (proven live: 12 s after start, rrPrefsSync had not run). The rule now:
  // ONE copy, in _rrPullAccountPrefs, called from onTokenReceived on the path
  // every initial start takes — BEFORE the config read forks into branches.
  const onTok = AUTH.slice(AUTH.indexOf('function onTokenReceived('));
  const callAt = onTok.indexOf('_rrPullAccountPrefs()');
  const forkAt = onTok.indexOf('driveReadConfig().then(');
  ok('the account is read once at sign-in — through ONE function, _rrPullAccountPrefs',
     /function _rrPullAccountPrefs\(\)[\s\S]{0,300}window\.rrPrefsSync\(\)\.then\(/.test(AUTH)
     && (AUTH.match(/window\.rrPrefsSync\(\)/g) || []).length === 1);
  ok('…called on EVERY initial start: inside onTokenReceived, BEFORE the config read forks',
     callAt > 0 && forkAt > 0 && callAt < forkAt, JSON.stringify({ callAt, forkAt }));
  ok('…gated on the initial token only, not every background refresh',
     /if \(isInitial\) _rrPullAccountPrefs\(\);/.test(onTok));
  ok('…without blocking the collection from loading (fire-and-forget, never awaited)',
     !/await _rrPullAccountPrefs|await window\.rrPrefsSync/.test(AUTH));
  // planted offender: the call moved back into the fallback branch
  {
    const moved = AUTH.replace('  if (isInitial) _rrPullAccountPrefs();\n', '')
                      // 2026-11-29 (trashfolder): the set-up line now asks rrSheetStatus first — planted on
                      // the new line (was: `        driveEnsureSetup().catch(…)` alone), same v1779 mistake.
                      .replace("        if (_sgSt !== 'trashed' && _sgSt !== 'gone') driveEnsureSetup().catch(e => console.warn('Drive setup:', e));\n",
                               "        if (_sgSt !== 'trashed' && _sgSt !== 'gone') driveEnsureSetup().catch(e => console.warn('Drive setup:', e));\n        if (isInitial) _rrPullAccountPrefs();\n");
    const ot = moved.slice(moved.indexOf('function onTokenReceived('));
    ok('OFFENDER: the pull moved back below the config fork -> red (the exact v1779 mistake)',
       moved !== AUTH && !(ot.indexOf('_rrPullAccountPrefs()') < ot.indexOf('driveReadConfig().then(')));
  }
  // A first draft replayed a function that does not exist; the typeof guard
  // hid it. Both of these are checked to be real.
  ok('the settings that PAINT are replayed, and both replay functions exist',
     /applyTheme\(\)/.test(AUTH) && /_applyCompactMode\(\)/.test(AUTH) &&
     /function applyTheme\(\)/.test(APP) && /function _applyCompactMode\(\)/.test(APP));
}

console.log('\n== F. The rules that keep it safe ==');
{
  ok('a FAILED read never leads to a write',
     /if \(!got\.ok\) return false;\s*\/\/ read failed: never write/.test(DRIVE),
     'the read-before-write guard is missing');
  ok('…and a failed read is told apart from "no file yet"',
     /if \(!id\) return \{ ok: true, prefs: \{\} \};/.test(DRIVE));
  ok('the push MERGES onto what the file already holds',
     /Object\.assign\(\{\}, got\.prefs, m\.push\)/.test(DRIVE),
     'a push that ignores the current file would drop another device\'s settings');
  ok('the timestamps stay LOCAL — they are never written to Drive',
     !/PREF_AT_SUFFIX/.test(DRIVE.slice(DRIVE.indexOf('async function _prefsWrite'),
                                        DRIVE.indexOf('function _prefsLocalState'))));
  ok('it lives in its OWN file, not the one holding the sheet and vault ids',
     /const PREFS_FILENAME = 'rail-roster-prefs\.json';/.test(DRIVE) &&
     /const CONFIG_FILENAME = 'rail-roster-config\.json';/.test(DRIVE));
  ok('…and only a file the user OWNS is written, as the config writer learned',
     /name='\$\{PREFS_FILENAME\}' and trashed=false and 'me' in owners/.test(DRIVE));
  ok('what syncs is exactly what went through _prefSet — no list to keep in step',
     /k\.slice\(-PREF_AT_SUFFIX\.length\) !== PREF_AT_SUFFIX/.test(DRIVE));
}

console.log('\n== G. THE OFFENDERS: break each one, require red ==');
{
  // 1 — newest-wins collapses to "this device always wins".
  const bad1 = build(DRIVE.replace('if (rt > lt) {', 'if (false) {'));
  const r1 = bad1({ lv_theme: 'light' }, { lv_theme: '500' }, { lv_theme: { v: 'dark', t: 800 } }, NOW);
  ok('losing the newest-wins pull is caught', r1.apply.lv_theme !== 'dark',
     'the section A check would have passed on broken source');

  // 2 — a pull stamps itself with now() instead of carrying Drive's clock,
  //     so it instantly looks local and re-wins the next round. This exact
  //     mistake is recorded from v0.9.1771.
  const bad2 = build(DRIVE.replace(/apply\[k \+ PREF_AT_SUFFIX\] = String\(rt\); \}\n\s*else if \(lt > rt\)/,
                                   'apply[k + PREF_AT_SUFFIX] = String(now); }\n    else if (lt > rt)'));
  const r2 = bad2({ lv_theme: 'light' }, { lv_theme: '500' }, { lv_theme: { v: 'dark', t: 800 } }, NOW);
  ok('a pull stamping itself locally is caught', r2.apply['lv_theme__at'] !== '800',
     'the Drive-clock check would have passed on broken source');

  // 3 — agreement starts writing on every load.
  const bad3 = build(DRIVE.replace('else if (lt > rt) { push[k] = { v: local[k], t: lt }; }',
                                   'else { push[k] = { v: local[k], t: lt }; }'));
  const r3 = bad3({ lv_currency: '$' }, { lv_currency: '500' }, { lv_currency: { v: '$', t: 500 } }, NOW);
  ok('write amplification on agreement is caught', Object.keys(r3.push).length !== 0,
     'the silence check would have passed on broken source');

  // 4 — seeding dates an unstamped value 0 instead of now, so the very first
  //     settings this account ever had lose to literally any later change,
  //     including one the user did not make. (The first version of this
  //     offender deleted an `lt === 0` branch and the suite stayed green —
  //     correctly, because that branch was DEAD: an unstamped value already
  //     scores 0 and the newest-wins line handles it. The offender that would
  //     not offend is what proved the code wrong, so the branch went.)
  const bad4 = build(DRIVE.replace('t: lt > 0 ? lt : now', 't: 0'));
  const r4 = bad4({ lv_theme: 'light' }, {}, {}, NOW);
  ok('seeding with a worthless clock is caught', r4.push.lv_theme.t !== NOW,
     'the seed check would have passed on broken source');

  // 5 — the push stops merging and drops the other device's settings.
  ok('a push that overwrites instead of merging is caught',
     !/Object\.assign\(\{\}, got\.prefs, m\.push\)/.test(DRIVE.replace('Object.assign({}, got.prefs, m.push)', 'm.push')));

  // 6 — the read-before-write guard is removed.
  ok('removing the failed-read guard is caught',
     !/if \(!got\.ok\) return false;/.test(DRIVE.replace('if (!got.ok) return false;', '')));

  // 7 — _prefSet stops stamping, so nothing can ever be compared.
  ok('a _prefSet that stops stamping is caught',
     !/localStorage\.setItem\(key \+ '__at', String\(Date\.now\(\)\)\)/.test(APP.replace(/localStorage\.setItem\(key \+ '__at', String\(Date\.now\(\)\)\);/, '')));
}

// ════════════════════════════════════════════════════════════════════════
// v0.9.1793 — THE THREE "WHAT I COLLECT" SETTINGS WERE NEVER IN THE SET.
//
// v1779's rule was: what syncs is exactly what is written through _prefSet.
// The rule was right; nothing checked it. Eras, manufacturers AND scales all
// wrote with a raw localStorage.setItem, so all three stayed per-device while
// this suite happily reported that every preference followed the account.
//
// [stated] Brad found it from the far end, signing out and back in: "it starts
// me completely over" — and the welcome tour asking "none chosen yet" was the
// same three keys, gone with the sign-out.
//
// A SWEEP DEFINED AS "WRITTEN THROUGH X" NEEDS A CHECK THAT NOTHING WRITES IT
// ANY OTHER WAY. That check is the point of this section — not the three
// fixes, which are one line each.
// ════════════════════════════════════════════════════════════════════════
console.log('\n== G. Every synced preference actually goes through _prefSet ==');
{
  const PREFS = fs.readFileSync(path.join(__dirname, '..', 'app', 'prefs.js'), 'utf8');
  const ALL = APP + '\n' + PREFS;
  // v0.9.1909: "What I collect" is ONE value now — the lines (lv_collect_lines,
  // written through _prefSet(RR_COLLECT_KEY …)). lv_collect_eras is still
  // written beside it so an older copy of the app reads the same lines; the
  // maker and scale lists are never written again (read only to convert).
  const KEYS = ['lv_collect_eras'];
  ok('lv_collect_lines is written through _prefSet (by its one constant)',
     /var RR_COLLECT_KEY = 'lv_collect_lines';/.test(APP) && /_prefSet\(RR_COLLECT_KEY,/.test(APP));
  ok('…and NOT with a raw localStorage.setItem anywhere',
     !/localStorage\.setItem\((RR_COLLECT_KEY|'lv_collect_lines')/.test(ALL));
  ['lv_collect_mfrs', 'lv_collect_scales'].forEach(function (k) {
    ok(k + ' is retired — written nowhere (read only to convert an old save)',
       !new RegExp("(_prefSet|localStorage\\.setItem)\\('" + k + "'").test(ALL));
  });

  KEYS.forEach(function (k) {
    ok(k + ' is written through _prefSet',
       new RegExp("_prefSet\\('" + k + "'").test(ALL));
    ok('…and NOT with a raw localStorage.setItem anywhere',
       !new RegExp("localStorage\\.setItem\\('" + k + "'").test(ALL),
       'raw write still present');
  });

  ok('the roster beside each value rides the account too — a synced value with a device-local roster can disagree',
     /function _prefSaveRoster[\s\S]{0,400}_prefSet\(rosterKey/.test(APP));

  // The general rule, not the three instances: anything _prefEnabled reads is
  // a synced preference by definition, so it must not be written raw.
  const readKeys = [];
  const re = /_prefEnabled\('([^']+)',\s*'([^']+)'/g;
  let m;
  while ((m = re.exec(ALL)) !== null) { readKeys.push(m[1]); readKeys.push(m[2]); }
  ok('_prefEnabled reads the keys we think it does', readKeys.length >= 6, readKeys.join(', '));
  const rawWritten = readKeys.filter(function (k) {
    return new RegExp("localStorage\\.setItem\\('" + k + "'").test(ALL);
  });
  ok('NO key that _prefEnabled reads is written raw — the rule, not the instances',
     rawWritten.length === 0, rawWritten.join(', '));
}

console.log('\n== G. Planted offenders ==');
{
  const PREFS = fs.readFileSync(path.join(__dirname, '..', 'app', 'prefs.js'), 'utf8');
  const ALL = APP + '\n' + PREFS;
  const reverted = ALL.replace("_prefSet('lv_collect_eras'", "localStorage.setItem('lv_collect_eras'");
  ok('a collect setting going back to a raw write is caught — the exact bug',
     /localStorage\.setItem\('lv_collect_eras'/.test(reverted)
     && !/_prefSet\('lv_collect_eras'/.test(reverted));
  const rosterRaw = APP.replace(/(function _prefSaveRoster[\s\S]{0,400}?)_prefSet\(rosterKey/, '$1localStorage.setItem(rosterKey');
  ok('a roster left behind on the device is caught',
     !/function _prefSaveRoster[\s\S]{0,400}_prefSet\(rosterKey/.test(rosterRaw));
}

console.log('\n== H. v0.9.1825 — a value saved BEFORE it synced still reaches the account ==');
// Brad's phone (S9, 2026-09-27): "everything is ticked" while the desktop said
// MTH O only. The desktop's lv_collect_eras was written before v1793 put it
// through _prefSet, so it carried no __at stamp; _prefsLocalState only gathers
// stamped keys; the value was invisible to the account for weeks. The READER
// heals it: the first _prefGet of an unstamped key stamps it 0 and queues a
// push, and the merge then does what it was designed to do.
{
  const liftGet = (src) => {
    const i = src.indexOf('var _prefSeen = {};'); const j = src.indexOf('\n}\n', i) + 3;
    return (store, pushes) => {
      const ls = { getItem: k => Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null, setItem: (k, v) => { store[k] = String(v); } };
      return new Function('localStorage', 'window', src.slice(i, j) + '; return _prefGet;')(ls, { rrPrefsQueuePush: k => pushes.push(k) });
    };
  };
  const store = { lv_collect_eras: '["mth_o"]', lv_dash_ticker: '1', lv_dash_ticker__at: '777' }, pushes = [];
  const get = liftGet(APP)(store, pushes);
  ok('an unstamped value is returned as-is', get('lv_collect_eras') === '["mth_o"]');
  ok('…and now carries a ZERO stamp (not "now" — the account must still be able to win)', store['lv_collect_eras__at'] === '0');
  ok('…and a push is queued for it', pushes.indexOf('lv_collect_eras') >= 0, pushes.join(','));
  ok('a stamped value is left alone', get('lv_dash_ticker') === '1' && store['lv_dash_ticker__at'] === '777');
  ok('a missing value gets the default and NO stamp (nothing to seed)', get('lv_nothing', 'd') === 'd' && !('lv_nothing__at' in store));
  get('lv_collect_eras'); get('lv_collect_eras');
  ok('the check runs once per key (one push, however many reads)', pushes.filter(k => k === 'lv_collect_eras').length === 1);
  // and _prefsLocalState now sees it, and the merge treats it as designed
  const merge = build(DRIVE);
  const seeded = merge({ lv_collect_eras: '["mth_o"]' }, { lv_collect_eras: '0' }, {}, NOW);
  ok('the account has nothing → the value SEEDS the account, dated now', seeded.push.lv_collect_eras && seeded.push.lv_collect_eras.v === '["mth_o"]' && seeded.push.lv_collect_eras.t === NOW, JSON.stringify(seeded));
  const yields = merge({ lv_collect_eras: '["mth_o"]' }, { lv_collect_eras: '0' }, { lv_collect_eras: { v: '["pw"]', t: 500 } }, NOW);
  ok('the account already has one → the account wins, nothing pushed', yields.apply.lv_collect_eras === '["pw"]' && Object.keys(yields.push).length === 0, JSON.stringify(yields));
  // the keys that used to be read raw now go through the reader
  const raw = (s) => s.replace(/\/\/[^\n]*/g, '');
  ok('What I Collect is READ through _prefGet (_prefEnabled)', /var raw = _prefGet\(savedKey, null\)/.test(raw(APP)) && /JSON\.parse\(_prefGet\(rosterKey, null\)/.test(raw(APP)));
  ok('…and no synced preference is still read raw', !/localStorage\.getItem\('lv_(collect_eras|collect_mfrs|collect_scales|location_enabled|page_size|default_cond)'\)/.test(raw(APP) + raw(fs.readFileSync(path.join(__dirname, '..', 'app', 'prefs.js'), 'utf8')) + raw(fs.readFileSync(path.join(__dirname, '..', 'app', 'wizard.js'), 'utf8')) + raw(fs.readFileSync(path.join(__dirname, '..', 'app', 'onboarding.js'), 'utf8'))));
  // OFFENDER: the reader that does not heal — the old _prefGet
  const old = APP.replace(/if \(localStorage\.getItem\(key \+ '__at'\) === null\) \{[\s\S]*?\}\n/, '');
  ok('offender changed the source', old !== APP);
  const s2 = { lv_collect_eras: '["mth_o"]' }, p2 = [];
  liftGet(old)(s2, p2)('lv_collect_eras');
  ok('OFFENDER: a reader that does not stamp leaves the value invisible to the account -> red', !('lv_collect_eras__at' in s2) && p2.length === 0);
}

console.log('\n== I. v0.9.1830 — a RETIRED key leaves every device and the file ==');
// The crop-flash recorder's diary (rr_crop_flash) rode the account file from
// v1826. The recorder is gone; the merge can only add or update, so without a
// retire step the key would sit in the file for ever and be re-applied to
// every device that signs in. _prefsRetire runs BEFORE the local state is
// read, so the merge never sees the key on either side.
{
  const liftRetire = (src) => (store, remote) => new Function('localStorage', 'PREFS_RETIRED', 'PREF_AT_SUFFIX',
    grab(src, '_prefsRetire') + '\nreturn _prefsRetire;')(
    { removeItem: k => { delete store[k]; } }, ['rr_crop_flash'], '__at')(remote);
  const store = { rr_crop_flash: '{"head":"crop 13.4s"}', rr_crop_flash__at: '1790547120138', lv_dash_ticker: '1', lv_dash_ticker__at: '777' };
  const remote = { rr_crop_flash: { v: '{"head":"crop 13.4s"}', t: 1790547120138 }, lv_dash_ticker: { v: '1', t: 777 } };
  const dropped = liftRetire(DRIVE)(store, remote);
  ok('the retired key and its stamp leave the device', !('rr_crop_flash' in store) && !('rr_crop_flash__at' in store), JSON.stringify(store));
  ok('…and the account\'s map — and the sync is told to REWRITE the file (dropped = true)', dropped === true && !('rr_crop_flash' in remote), JSON.stringify(remote));
  ok('…while every other key is untouched on both sides', store.lv_dash_ticker === '1' && store.lv_dash_ticker__at === '777' && remote.lv_dash_ticker && remote.lv_dash_ticker.v === '1');
  ok('a file that never held it → nothing to rewrite (dropped = false)', liftRetire(DRIVE)({}, { lv_dash_ticker: { v: '1', t: 777 } }) === false);
  ok('a missing remote map does not throw', liftRetire(DRIVE)({}, null) === false);
  ok('the list names the diary key, once, in ONE place', /const PREFS_RETIRED = \['rr_crop_flash'\];/.test(DRIVE) && (DRIVE.match(/rr_crop_flash/g) || []).length === 2);
  // the sync: read → retire → local state → merge → write when pushed OR dropped
  const sync = DRIVE.slice(DRIVE.indexOf('window.rrPrefsSync = async function'), DRIVE.indexOf('window.rrPrefsQueuePush'));
  const iRead = sync.indexOf('await _prefsRead()'), iRet = sync.indexOf('_prefsRetire(got.prefs)'), iLocal = sync.indexOf('_prefsLocalState()');
  ok('the sync retires AFTER reading the file and BEFORE reading the device (so the merge never sees the key)', iRead > 0 && iRet > iRead && iLocal > iRet, [iRead, iRet, iLocal].join(','));
  ok('…and writes the file when a key was dropped even with nothing else to push', /if \(Object\.keys\(m\.push\)\.length \|\| dropped\) \{/.test(sync));
  ok('the recorder itself is gone from the app (nothing writes the key any more)',
     !/rr_crop_flash|_flashStart|_flashStop|_flashRestampOld/.test(fs.readFileSync(path.join(__dirname, '..', 'app', 'photo-crop.js'), 'utf8').replace(/\/\/[^\n]*/g, ''))
     && !/cropFlash|rr_crop_flash/.test(fs.readFileSync(path.join(__dirname, '..', 'app', 'error-report.js'), 'utf8').replace(/\/\/[^\n]*/g, '')));
  // OFFENDER: a retire that only cleans the device — the file keeps the key
  const oldSrc = DRIVE.replace("if (remotePrefs && Object.prototype.hasOwnProperty.call(remotePrefs, k)) { delete remotePrefs[k]; dropped = true; }", '');
  ok('offender changed the source', oldSrc !== DRIVE);
  const r2 = { rr_crop_flash: { v: 'x', t: 1 } };
  const d2 = liftRetire(oldSrc)({ rr_crop_flash: 'x' }, r2);
  ok('OFFENDER: the key survives in the file and the sync is never told to rewrite -> red', ('rr_crop_flash' in r2) && d2 === false);
}

console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
