// ═══════════════════════════════════════════════════════════════
// photohome_tests.js — 2026-12-18 (photohome,
// PLAN_2026-12-18_PHOTO_FOLDER_FILING.md; [stated] Brad 2026-12-18 13:41 CT
// "Yes"). Customer Bob could not find his Williams 41603 pictures: a new add's
// first picture made the item's folder before the app knew its maker, so it
// went into "Other Items" (34 of his folders sat there). Proves, against the
// REAL config.js + drive.js and the stand-in Drive (tests/lib/photo-home-lib):
//   A — a new add's folder goes under its maker / era (the add's hint);
//   B — the re-filing pass runs with the automatic tidy-up and moves a
//       misfiled folder home, ids unchanged; never on a number two makers
//       share, never for a number nobody owns, never with no collection;
//   P — planted offenders turn this suite red.
// Run:  node tests/photohome_tests.js
// ═══════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs');
const path = require('path');
const { makeDrive, boot, CFG, DRV, ROOT } = require('./lib/photo-home-lib.js');
const WPH = fs.readFileSync(path.join(ROOT, 'app', 'wizard-photos.js'), 'utf8');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail ? '  -> ' + detail : '')); }
}
function section(t) { console.log('\n== ' + t + ' =='); }

// the main folder (by NAME) a folder sits in
function homeOf(D, fid) {
  const f = D.files.find(x => x.id === fid);
  if (!f) return '(gone)';
  const p = D.files.find(x => x.id === f.parents[0]);
  return p ? p.name : f.parents[0];
}
function own(itemNum, era, maker, inv) { return { owned: true, itemNum: itemNum, era: era, manufacturer: maker || '', inventoryId: inv || '1' }; }

// ── A: a new add files under its maker ────────────────────────
async function addFolder(opts) {
  const B = boot({ driveSrc: opts.driveSrc, owned: opts.owned || {}, catalog: opts.catalog || {} });
  B.ctx.state.masterData = opts.master || [];
  const id = await B.run('driveEnsureItemFolder(' + JSON.stringify(opts.num) + ', ' + JSON.stringify(opts.era || '') + ', ' + JSON.stringify(opts.maker || '') + ')');
  return { B: B, name: homeOf(B.D, id) };
}
async function uploadFolder(opts) {
  const B = boot({ driveSrc: opts.driveSrc });
  let at = '';
  B.ctx.driveUploadFile = async function (file, name, folderId) { at = folderId; return { id: 'UP1' }; };
  B.ctx.driveFolderLink = function (id) { return 'https://drive.google.com/drive/folders/' + id; };
  await B.run('driveUploadItemPhoto({ name: "p.jpg", size: 1 }, "41603", "RSV", "571", undefined, null, ' + JSON.stringify(opts.hint) + ')');
  const copy = B.D.files.find(f => f.id === at);
  const item = copy && B.D.files.find(f => f.id === copy.parents[0]);
  return { name: item ? homeOf(B.D, item.id) : '(no folder)', copyName: copy && copy.name, itemName: item && item.name };
}

// ── B: the automatic pass ──────────────────────────────────────
function world(opts) {
  opts = opts || {};
  const D = makeDrive();
  const other = D.add('Other Items', 'PHOTOS');
  const wil = opts.wilFolder ? D.add('Williams O', 'PHOTOS') : null;
  const f41603 = D.add('41603', other); const c571 = D.add('571', f41603); const pic = D.add('Williams 41603 ID571 RSV.jpg', c571, 'image/jpeg');
  if (opts.mixed) D.add('999', f41603);                       // another item's copy folder inside (the tidy-up's "mixed")
  if (opts.twin) D.add('41603', wil);                          // one of the same name already at the destination
  const f6502 = D.add('6502', other);           // owned under TWO eras → stays
  const fK = D.add('K-9006', other);            // nobody owns it (catalog has it) → stays
  const fMan = D.add('30-1906-01', other);      // a hand-typed MTH copy (MTH has many folders) → stays
  const f1234 = D.add('1234', other);           // blank era, no maker (catalog: a Lionel 1234) → stays
  const f204 = D.add('204', other);             // an A/B pair 204-P + 204-D, both Postwar → moves
  const owned = opts.owned !== undefined ? opts.owned : Object.assign({
    a: own('41603', 'williams', 'Williams', '571'),
    b: own('6502', 'pw', 'Lionel', '10'), c: own('6502', 'atlas', 'Atlas', '11'),
    d: own('30-1906-01', 'Manual', 'MTH', '12'),
    e: own('1234', '', '', '13'),
    f: own('204-P', 'pw', 'Lionel', '14'), g: own('204-D', 'pw', 'Lionel', '15'),
  }, opts.extraOwned || {});
  const B = boot({ drive: D, owned: owned, catalog: { 'K-9006': { _era: 'kline' }, '1234': { _era: 'pw' } }, driveSrc: opts.driveSrc });
  if (opts.cfgRefileOff) B.run('RR_PHOTO_HOME.AUTO_REFILE = false');
  const jobs = [];
  B.ctx.setTimeout = function (fn, ms) { jobs.push({ fn: fn, ms: ms }); return jobs.length; };
  B.ctx.state.personalSheetId = 'SHEET-1';
  return { B, D, jobs, ids: { other, wil, f41603, c571, pic, f6502, fK, fMan, f1234, f204 } };
}
async function autoRun(W) { W.B.run('rrPhotoTidySoon()'); if (W.jobs[0]) await W.jobs[0].fn(); }

(async function () {
  section('A. A new add\'s first picture files under its maker');
  {
    const r = await addFolder({ num: '41603', maker: 'Williams', master: [{ itemNum: '41603', _era: 'williams' }] });
    ok('A1 a Williams the catalog lists under Williams (no owned row yet) → "Williams O", not "Other Items"', r.name === 'Williams O', r.name);
    const r1 = await addFolder({ num: '41603', maker: 'Williams' });
    ok('A1b …but the maker alone (no catalog listing) is a guess → "Other Items" (one folder can hold one scale of many)', r1.name === 'Other Items', r1.name);
    const r2 = await addFolder({ num: '30-2155-1', era: 'mth_o' });
    ok('A2 a catalog add (era known) → its era\'s folder ("MTH O")', r2.name === 'MTH O', r2.name);
    const r3 = await addFolder({ num: '99999' });
    ok('A3 nothing known → "Other Items" (unchanged)', r3.name === 'Other Items', r3.name);
    const r4 = await addFolder({ num: '279-7098', maker: 'Menards' });
    ok('A4 a maker with more than one folder (Menards O / HO) and no catalog hit → "Other Items", never a guess', r4.name === 'Other Items', r4.name);
    const r5 = await addFolder({ num: '41603', maker: 'Williams', owned: { x: own('41603', 'kline', 'K-Line') } });
    ok('A5 an owned copy still outranks the add\'s maker (the existing rule)', r5.name === 'K-Line O', r5.name);
  }
  {
    const u = await uploadFolder({ hint: { era: 'williams', maker: 'Williams' } });
    ok('A6 the upload itself passes the hint: picture → 41603/571 inside "Williams O"', u.name === 'Williams O' && u.itemName === '41603' && u.copyName === '571', JSON.stringify(u));
  }
  {
    const B = boot({});
    B.ctx._rrAddNoRowItem = function (d) { return !!d.noRow; };
    B.ctx._rrAddChosenMaker = function (d) { return d.chosen || ''; };
    const H = (d, m) => JSON.parse(B.run('JSON.stringify(rrPhotoHintOfAdd(' + JSON.stringify(d) + ', ' + JSON.stringify(m) + '))'));
    const h1 = H({}, { _era: 'kline', manufacturer: 'K-Line' });
    const h2 = H({ noRow: true, chosen: 'Williams' }, null);
    const h3 = H({ _era: 'all' }, { _era: 'Manual' });
    const h4 = H({ noRow: true }, { _era: 'pw', manufacturer: 'Lionel' });
    ok('A7 the add\'s hint: a catalog row gives its era and maker', h1.era === 'kline' && h1.maker === 'K-Line', JSON.stringify(h1));
    ok('A8 …a typed-in item gives the chosen maker, no era', h2.era === '' && h2.maker === 'Williams', JSON.stringify(h2));
    ok('A9 …"all" / "Manual" are never an era; a no-row add never borrows a stale catalog row', h3.era === '' && h4.era === '' && h4.maker === '', JSON.stringify([h3, h4]));
  }
  ok('A10 the Add screen hands its hint to the upload (wizard-photos.js)',
     /driveUploadItemPhoto\(file, itemNum, viewKey,[\s\S]{0,2600}rrPhotoHintOfAdd\(d, /.test(WPH));

  section('B. The re-filing pass runs on its own');
  ok('B0 the switch is on in config.js', /\n  AUTO_REFILE: true,/.test(CFG));
  {
    const W = world();
    await autoRun(W);
    ok('B1 the misfiled 41603 moves from "Other Items" to "Williams O"', homeOf(W.D, W.ids.f41603) === 'Williams O', homeOf(W.D, W.ids.f41603));
    ok('B2 …same folder (id), its copy folder and picture still inside it — every link keeps working',
       W.D.files.find(f => f.id === W.ids.c571).parents[0] === W.ids.f41603 && W.D.files.find(f => f.id === W.ids.pic).parents[0] === W.ids.c571
       && !W.D.files.some(f => f.trashed));
    ok('B3 a number owned under two eras (6502: Postwar + Atlas) is NOT moved', homeOf(W.D, W.ids.f6502) === 'Other Items', homeOf(W.D, W.ids.f6502));
    ok('B4 a number nobody owns (K-9006, even though the catalog has it) is NOT moved', homeOf(W.D, W.ids.fK) === 'Other Items', homeOf(W.D, W.ids.fK));
    ok('B5 a hand-typed copy whose maker has many folders (MTH) is NOT moved', homeOf(W.D, W.ids.fMan) === 'Other Items', homeOf(W.D, W.ids.fMan));
    ok('B6 a copy with no era and no maker is NOT moved by the catalog\'s number (1234 → never "Lionel Postwar")', homeOf(W.D, W.ids.f1234) === 'Other Items', homeOf(W.D, W.ids.f1234));
    ok('B7 an A/B pair\'s base folder (204: 204-P + 204-D, both Postwar) moves to "Lionel Postwar"', homeOf(W.D, W.ids.f204) === 'Lionel Postwar', homeOf(W.D, W.ids.f204));
    const stamp = Number(W.B.ctx.localStorage.getItem('lv_photo_tidy_at:SHEET-1'));
    ok('B8 the day is recorded once both passes finish cleanly', stamp > Date.now() - 60000, String(stamp));
  }
  {
    const W = world({ extraOwned: { h: own('7777', '', 'Williams', '16') } });
    const f7777 = W.D.add('7777', W.ids.other);
    await autoRun(W);
    ok('B9 no era, only a maker (even one with a single folder) → stays: the maker alone is a guess', homeOf(W.D, f7777) === 'Other Items', homeOf(W.D, f7777));
  }
  {
    const W = world({ owned: {} });
    await autoRun(W);
    ok('B10 with the collection not loaded (no owned rows) nothing is re-filed', homeOf(W.D, W.ids.f41603) === 'Other Items' && homeOf(W.D, W.ids.fK) === 'Other Items');
  }
  {
    const W = world({ cfgRefileOff: true });
    await autoRun(W);
    ok('B11 with AUTO_REFILE off the pass does not run (the switch works)', homeOf(W.D, W.ids.f41603) === 'Other Items');
  }
  {
    const W = world({ wilFolder: true, twin: true });
    await autoRun(W);
    ok('B12 a folder of the same name already at the destination → this one stays (never two folders for one number)', homeOf(W.D, W.ids.f41603) === 'Other Items', homeOf(W.D, W.ids.f41603));
  }
  {
    const W = world({ mixed: true });
    await autoRun(W);
    ok('B13 a folder holding another item\'s copy folder (the tidy-up\'s "mixed") stays', homeOf(W.D, W.ids.f41603) === 'Other Items', homeOf(W.D, W.ids.f41603));
  }
  {
    const W = world();
    const req = W.D.request;
    W.B.ctx.driveRequest = async function (m, url, body) {
      if (m === 'GET' && decodeURIComponent(url).indexOf("'" + W.ids.f41603 + "' in parents") !== -1) W.B.ctx.state.personalSheetId = 'SHEET-2';   // the member switches collection mid-run
      return req(m, url, body);
    };
    await autoRun(W);
    ok('B14 switching collection mid-run stops the pass before it moves anything', homeOf(W.D, W.ids.f41603) === 'Other Items' && homeOf(W.D, W.ids.f204) === 'Other Items',
       homeOf(W.D, W.ids.f41603) + ' / ' + homeOf(W.D, W.ids.f204));
  }
  {
    const W = world();
    const req = W.D.request;
    W.B.ctx.driveRequest = async function (m, url, body) {
      if (m === 'GET' && decodeURIComponent(url).indexOf("name='41603'") !== -1) W.B.ctx.state.personalSheetId = 'SHEET-2';   // switch at the very last step before the move
      return req(m, url, body);
    };
    await autoRun(W);
    ok('B14b a switch at the last step (after the name check) still stops the move', homeOf(W.D, W.ids.f41603) === 'Other Items', homeOf(W.D, W.ids.f41603));
  }
  {
    const W = world();
    const req = W.D.request;
    W.B.ctx.driveRequest = async function (m, url, body) { if (m === 'PATCH') throw new Error('refused'); return req(m, url, body); };
    await autoRun(W);
    const stamp = Number(W.B.ctx.localStorage.getItem('lv_photo_tidy_at:SHEET-1'));
    const retryH = W.B.run('RR_PHOTO_HOME.TIDY_EVERY_HOURS - RR_PHOTO_HOME.REFILE_RETRY_HOURS');
    ok('B15 a move that fails tries again in REFILE_RETRY_HOURS, not at every start', stamp > 0 && Math.abs((Date.now() - stamp) - retryH * 3600000) < 60000, String((Date.now() - stamp) / 3600000));
  }

  {
    const W = world({ extraOwned: { u: own('41603', '', '', '572') } });
    await autoRun(W);
    ok('B16 one certain copy plus one copy whose home cannot be told → the folder stays', homeOf(W.D, W.ids.f41603) === 'Other Items', homeOf(W.D, W.ids.f41603));
  }

  {
    const W = world({ extraOwned: { m: own('8888', 'pw', 'MTH', '17') } });
    const f8888 = W.D.add('8888', W.ids.other);
    await autoRun(W);
    ok('B17 a copy saved with era Postwar but maker MTH (an old hand entry) is not certain → stays', homeOf(W.D, f8888) === 'Other Items', homeOf(W.D, f8888));
  }
  {
    const W = world({ extraOwned: { x: own('41603-BOX', 'williams', 'Williams', '573') } });
    const fBox = W.D.add('41603-BOX', W.ids.other); W.D.add('573', fBox);
    await autoRun(W);
    ok('B18 a box folder (41603-BOX, its copy folder inside) moves with its item\'s home', homeOf(W.D, fBox) === 'Williams O', homeOf(W.D, fBox));
  }
  {
    const W = world({ owned: {} });
    await autoRun(W);
    const stamp = Number(W.B.ctx.localStorage.getItem('lv_photo_tidy_at:SHEET-1'));
    const retryH = W.B.run('RR_PHOTO_HOME.TIDY_EVERY_HOURS - RR_PHOTO_HOME.REFILE_RETRY_HOURS');
    ok('B19 with the collection not loaded the re-file tries again in REFILE_RETRY_HOURS (not a whole day)', stamp > 0 && Math.abs((Date.now() - stamp) - retryH * 3600000) < 60000, String((Date.now() - stamp) / 3600000));
  }

  section('P. Planted offenders turn this suite red');
  {
    const T = "  const itemFolderId = await driveEnsureItemFolder(itemNum, (hint && hint.era) || '', (hint && hint.maker) || '');\n";
    ok('P1 setup: the upload passes its hint exactly once', DRV.split(T).length === 2);
    const u = await uploadFolder({ hint: { era: 'williams', maker: 'Williams' }, driveSrc: DRV.replace(T, '  const itemFolderId = await driveEnsureItemFolder(itemNum);\n') });
    ok('P1 the old upload (no hint) lands in "Other Items" (A6 catches it)', u.name === 'Other Items', u.name);
  }
  async function planted(label, T, repl, opts, check) {
    ok(label + ' setup: the line is in drive.js exactly once', DRV.split(T).length === 2);
    const W = world(Object.assign({ driveSrc: DRV.replace(T, repl) }, opts || {}));
    await autoRun(W);
    check(W);
  }
  await planted('P2', "        if (RR_PHOTO_HOME.AUTO_REFILE && _pdN) rf = await driveRefileFromOther();\n", "        if (false) rf = rf;\n", {},
    W => ok('P2 without the call the 41603 stays in "Other Items" (B1 catches it)', homeOf(W.D, W.ids.f41603) === 'Other Items'));
  await planted('P3', "    if (!h) return null;\n", "    if (!h) continue;\n", { extraOwned: { u: own('41603', '', '', '572') } },
    W => ok('P3 letting the uncertain copy be skipped moves the 41603 anyway (B16 catches it)', homeOf(W.D, W.ids.f41603) === 'Williams O', homeOf(W.D, W.ids.f41603)));
  await planted('P5', "      if (sub.some(function (c) { return !home.invs[String(c.name)]; })) { result.skipped.push({ name: f.name, why: 'holds other copies' }); continue; }\n", '', { mixed: true },
    W => ok('P5 without the copy-folder check the mixed folder moves (B13 catches it)', homeOf(W.D, W.ids.f41603) === 'Williams O'));
  await planted('P6', "      if ((there.files || []).some(function (x) { return x.id !== f.id; })) { result.skipped.push({ name: f.name, why: 'already one there' }); continue; }\n", '', { wilFolder: true, twin: true },
    W => ok('P6 without the same-name check two 41603 folders end up in "Williams O" (B12 catches it)', homeOf(W.D, W.ids.f41603) === 'Williams O'));
  await planted('P8', "    const h = _rrPhotoCertainHome(rows[i]);\n",
    "    const _hh = _rrPhotoHome(n, ''); const h = _hh.why === 'fallback' ? null : _hh.path.join(_RR_HOME_SEP);\n", {},
    W => ok('P8 deciding by the catalog\'s number instead of the copy moves 1234 into "Lionel Postwar" (B6 catches it)', homeOf(W.D, W.ids.f1234) === 'Lionel Postwar', homeOf(W.D, W.ids.f1234)));
  {
    const T = "      if (em && pm && em !== pm) return null;\n";
    ok('P9 setup: the era/maker agreement check is in drive.js exactly once', DRV.split(T).length === 2);
    const W = world({ driveSrc: DRV.replace(T, ''), extraOwned: { m: own('8888', 'pw', 'MTH', '17') } });
    const f8888 = W.D.add('8888', W.ids.other);
    await autoRun(W);
    ok('P9 without it the Postwar-era MTH copy moves to "Lionel Postwar" (B17 catches it)', homeOf(W.D, f8888) === 'Lionel Postwar', homeOf(W.D, f8888));
  }
  {
    const T = "      if (!same()) { result.listComplete = false; result.skipped.push({ name: f.name, why: 'collection changed' }); break; }\n";
    ok('P7 setup: the collection check before a move is in drive.js exactly once', DRV.split(T).length === 2);
    const W = world({ driveSrc: DRV.replace(T, '') });
    const req = W.D.request;
    W.B.ctx.driveRequest = async function (m, url, body) {
      if (m === 'GET' && decodeURIComponent(url).indexOf("name='41603'") !== -1) W.B.ctx.state.personalSheetId = 'SHEET-2';
      return req(m, url, body);
    };
    await autoRun(W);
    ok('P7 without it the 41603 moves after the switch (B14b catches it)', homeOf(W.D, W.ids.f41603) === 'Williams O');
  }
  {
    const T = "    try { const mk = _rrPhotoMakerEra(makerHint, core || n, true); if (mk) return { path: [mk], why: 'maker' }; } catch (e) {}\n";
    ok('P4 setup: the maker step is in drive.js exactly once', DRV.split(T).length === 2);
    const r = await addFolder({ num: '41603', maker: 'Williams', master: [{ itemNum: '41603', _era: 'williams' }], driveSrc: DRV.replace(T, '') });
    ok('P4 without the maker step the typed-in Williams lands in "Other Items" (A1 catches it)', r.name === 'Other Items', r.name);
  }

  console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(function (e) { console.log('  FAIL  suite crashed: ' + (e && e.stack)); process.exit(1); });
