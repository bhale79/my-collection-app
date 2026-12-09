#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// A SECOND COPY OF A SET PIECE OPENS ITS OWN PAGE — 2026-12-08 (secondcopy,
// HOLD gotitp; PLAN_2026-12-08_SECOND_COPY_OPENS_ITSELF.md)
// (real Chromium, REAL app-collection.js + the app it runs in)
//
// Hand-test T-2026-11-28-01 failed on 2026-12-01: Brad owns a 2343 ABA set
// (281 = "2343-P"). A second AA set added by Got It saved 368 "2343-P" and 367
// "2343T-D". Opening 368 showed copy 281 (Remove there would have removed 281);
// opening 367 showed a blank catalog page. Cause: showItemDetailPage accepted
// the clicked copy only when its number was spelled EXACTLY like the catalog
// row's ("2343-P" is never "2343P"), and then quietly drew the first copy.
//
//   C1  two 2343-P copies on a "2343P" catalog row: each opens ITS OWN record
//   C2  the same on a "2343" catalog row (the catalog spells it either way)
//   C3  a 2343T-D copy opens its own record on the 2343T row (not blank)
//   C4  the control: two 3545s still each open their own record
//   C5  an Inventory ID that is not in the collection: no copy is drawn, the
//       page's buttons resolve to NO copy, and Remove removes nothing
//   C6  Remove on 368's page removes 368 (not 281)
//   C7  a copy opened on another item's row is drawn on ITS OWN catalog row
//   C8  every button helper (_detailPdKey / _detailPdKeyAny) answers 368 on
//       368's page
//   C10 an old -BOX row sharing its car's Inventory ID: each page draws and
//       acts on its own record
//   C11 a Want page handed a copy id never moves to another row
//   (C1–C4 also check the page stayed on the row it was opened on)
//   P1  PLANTED: the old exact-spelling lookup put back            → red
//   C9  the page is open on 368 and 368 leaves the collection: the buttons
//       answer no copy, Remove removes nothing
//   P2  PLANTED: _detailPdKey falls back to the first copy again   → red
//   P3  PLANTED: a missing copy falls back to the first copy again → red
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  detail_copy_identity_tests needs playwright and it is not installed.'); process.exit(1); }
const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'app');
const SRC = fs.readFileSync(path.join(APP, 'app-collection.js'), 'utf8');

let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail).slice(0, 900))); cond ? pass++ : fail++; }

// ── the planted offenders: the shipped bugs, put back one at a time ────────
function plant(name) {
  let s = SRC, a, b;
  if (name === 'P1') {
    a = 'var _ckey = rrDetailCopyKey(copyInvId, item);';
    b = 'var _ckey = Object.keys(state.personalData).find(function(k){ var p = state.personalData[k]; return p && p.owned && String(p.inventoryId) === String(copyInvId) && p.itemNum === item.itemNum; }) || null;';
  } else if (name === 'P2') {
    a = '    return rrDetailCopyKey(_inv, item);\n  }\n  if (window._lastDetailNoCopy) return null;';
    b = '    for (var _ik in state.personalData) { var _ip = state.personalData[_ik]; if (_ip && _ip.owned && String(_ip.inventoryId) === String(_inv)) return _ik; }\n  }';
  } else if (name === 'P3') {
    a = '      if (_cpd) { pdKey = _ckey; pd = _cpd; }\n      else {\n        pdKey = null; pd = null;';
    b = '      if (_cpd) { pdKey = _ckey; pd = _cpd; }\n      else {';
  }
  if (s.split(a).length !== 2) return null;   // the shape moved — reported as a failure below
  s = s.replace(a, b);
  if (name === 'P3') s = s.replace('window._lastDetailNoCopy = !!(copyInvId && !pd && !_wantMode);', 'window._lastDetailNoCopy = false;');
  return s;
}

async function open(browser, body) {
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 900 } });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url(), base = u.split('?')[0];
    if (!u.startsWith('file://')) return r.abort();
    if (body && base.endsWith('/app/app-collection.js')) return r.fulfill({ body, contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(900);
  await pg.evaluate(() => {
    try { _aiUsageMarkSeen(); } catch (e) {}
    try { localStorage.clear(); } catch (e) {}
    const row = (n, t, d) => ({ itemNum: n, variation: '', itemType: t, description: d, roadName: 'Santa Fe', _era: 'pw', _tab: 'Postwar' });
    state.masterData = [
      row('2343P', 'Diesel', 'F3 A unit, powered'),        // 0
      row('2343T', 'Diesel', 'F3 A unit, dummy'),          // 1
      row('3545',  'Operating Car', 'TV Car'),             // 2
      row('2343',  'Diesel', 'F3 A unit (catalog spelled bare)'),  // 3
      row('3545-BOX', 'Box', 'TV Car box'),                // 4
    ];
    try { _rebuildMasterIndex(); } catch (e) {}
    const c = (id, n, row, extra) => Object.assign({ inventoryId: id, itemNum: n, variation: '', owned: true, condition: '7', row: row, era: 'Postwar',
      masterKey: 'pw|' + n.replace(/-[PDTC]$/, '') + '|1' }, extra || {});
    state.personalData = {
      '281': c('281', '2343-P',  10, { userEstWorth: '350', datePurchased: '2026-08-23' }),
      '282': c('282', '2343T-D', 11),
      '368': c('368', '2343-P',  40, { userEstWorth: '1' }),
      '367': c('367', '2343T-D', 41, { userEstWorth: '1' }),
      '178': c('178', '3545',    20),
      '198': c('198', '3545',    21),
      // an old box row that carries its car's Inventory ID (app-data.js "Bug 14")
      '500': c('500', '3545',    30),
      '500|3545-BOX': c('500', '3545-BOX', 31),
    };
    try { if (typeof _rebuildPdIndex === 'function') _rebuildPdIndex(); } catch (e) {}
    window.__removed = [];
    window.removeCollectionItem = async function (num, v, row, inv) { window.__removed.push({ num, row, inv }); };
    window.rrGoToCollectionAfterRemove = function () {};
    document.getElementById('auth-screen').style.display = 'none'; document.getElementById('app').classList.add('active');
  });
  return { pg, ctx, errs };
}

// What the page drew: the copy it pinned, the row it drew, and what every
// button helper on the page answers.
const at = (pg, idx, inv) => pg.evaluate(async ([idx, inv]) => {
  const S = ms => new Promise(r => setTimeout(r, ms));
  window._lastDetailCopyInv = null; window._lastDetailNoCopy = false;
  showItemDetailPage(idx, inv); await S(150);
  const item = state.masterData[window._lastDetailIdx] || {};
  let any = null; try { any = _detailPdKeyAny(window._lastDetailIdx); } catch (e) { any = 'ERR ' + e.message; }
  return {
    pinned: window._lastDetailCopyInv, drawnIdx: window._lastDetailIdx, drawnNum: item.itemNum,
    btn: _detailPdKey(item), btnAny: any, noCopy: !!window._lastDetailNoCopy,
  };
}, [idx, inv]);

async function suite(browser, body, tag) {
  const r = await open(browser, body);
  const out = {};
  out.c1a = await at(r.pg, 0, '368'); out.c1b = await at(r.pg, 0, '281');
  out.c2a = await at(r.pg, 3, '368'); out.c2b = await at(r.pg, 3, '281');
  out.c3a = await at(r.pg, 1, '367'); out.c3b = await at(r.pg, 1, '282');
  out.c4a = await at(r.pg, 2, '178'); out.c4b = await at(r.pg, 2, '198');
  out.c5 = await at(r.pg, 0, '999');
  out.c5rm = await r.pg.evaluate(async () => { window.__removed = []; await _removeFromCollectionDetail(0, '2343P', ''); return window.__removed.slice(); });
  out.c5b = await at(r.pg, 3, '999');
  out.c5brm = await r.pg.evaluate(async () => { window.__removed = []; await _removeFromCollectionDetail(3, '2343', ''); return window.__removed.slice(); });
  await at(r.pg, 0, '368');
  out.c6rm = await r.pg.evaluate(async () => { window.__removed = []; await _removeFromCollectionDetail(0, '2343P', ''); return window.__removed.slice(); });
  out.c7 = await at(r.pg, 2, '368');
  out.cbCar = await at(r.pg, 2, '500'); out.cbBox = await at(r.pg, 4, '500');
  out.cw = await r.pg.evaluate(async () => { const S = ms => new Promise(r => setTimeout(r, ms)); showItemDetailPage(2, '368', { wantMode: true }); await S(150); return { idx: window._lastDetailIdx, pinned: window._lastDetailCopyInv, noCopy: !!window._lastDetailNoCopy }; });
  // C9: the page is open on 368, then 368 leaves the collection (removed on
  // another device) — the buttons must answer NO copy, not the first 2343.
  await at(r.pg, 3, '368');
  out.c9 = await r.pg.evaluate(async () => { const keep = state.personalData['368']; delete state.personalData['368']; try { if (typeof _rebuildPdIndex === 'function') _rebuildPdIndex(); } catch (e) {}
    const item = state.masterData[window._lastDetailIdx]; const k = _detailPdKey(item); window.__removed = []; await _removeFromCollectionDetail(window._lastDetailIdx, item.itemNum, '');
    const rm = window.__removed.slice(); state.personalData['368'] = keep; return { k, rm }; });
  out.errs = r.errs.slice();
  await r.ctx.close();
  return out;
}

function judge(o, tag) {
  const own = (x, id, idx) => x && x.pinned === id && x.btn === id && x.btnAny === id && (idx === undefined || x.drawnIdx === idx);
  const ok = {
    C1: own(o.c1a, '368', 0) && own(o.c1b, '281', 0),
    C2: own(o.c2a, '368', 3) && own(o.c2b, '281', 3),
    C3: own(o.c3a, '367', 1) && own(o.c3b, '282', 1),
    C4: own(o.c4a, '178', 2) && own(o.c4b, '198', 2),
    C10: o.cbCar && o.cbCar.drawnIdx === 2 && o.cbCar.btn === '500' && o.cbBox && o.cbBox.drawnIdx === 4 && o.cbBox.btn === '500|3545-BOX',
    C11: o.cw && o.cw.idx === 2 && o.cw.pinned === null && o.cw.noCopy === false,
    C5: o.c5 && o.c5.pinned === null && o.c5.btn === null && o.c5.noCopy === true && Array.isArray(o.c5rm) && o.c5rm.length === 0
        && o.c5b && o.c5b.pinned === null && o.c5b.btn === null && Array.isArray(o.c5brm) && o.c5brm.length === 0,
    C9: o.c9 && o.c9.k === null && Array.isArray(o.c9.rm) && o.c9.rm.length === 0,
    C6: Array.isArray(o.c6rm) && o.c6rm.length === 1 && String(o.c6rm[0].inv) === '368',
    C7: o.c7 && o.c7.pinned === '368' && /^2343/.test(String(o.c7.drawnNum)),
    C8: own(o.c1a, '368'),
  };
  return ok;
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});

  const o = await suite(browser, null, 'live');
  const ok = judge(o, 'live');
  T('C1 two 2343-P copies on a "2343P" row: 368 opens 368, 281 opens 281', ok.C1, { a: o.c1a, b: o.c1b });
  T('C2 the same on a "2343" row (the catalog spells it either way)', ok.C2, { a: o.c2a, b: o.c2b });
  T('C3 the new 2343T-D (367) opens its own record, not a blank page; 282 still its own', ok.C3, { a: o.c3a, b: o.c3b });
  T('C4 control: the two 3545s each open their own record', ok.C4, { a: o.c4a, b: o.c4b });
  T('C5 an Inventory ID that is gone: no copy drawn, the buttons answer no copy, Remove removes nothing', ok.C5, { c5: o.c5, rm: o.c5rm, c5b: o.c5b, rmb: o.c5brm });
  T('C6 Remove on 368\'s page removes 368 — not Brad\'s 281', ok.C6, o.c6rm);
  T('C7 368 opened from another item\'s row is drawn on its own 2343 row', ok.C7, o.c7);
  T('C8 every button helper on 368\'s page answers 368', ok.C8, o.c1a);
  T('C9 368\'s page stays open while 368 leaves the collection: its buttons answer no copy, Remove removes nothing (never 281)', ok.C9, o.c9);
  T('C10 an old box row sharing its car\'s Inventory ID: the car\'s page draws the car, the box\'s page the box — each page\'s buttons answer its own record', ok.C10, { car: o.cbCar, box: o.cbBox });
  T('C11 a Want page given a copy id stays on its own row and pins no copy', ok.C11, o.cw);
  T('no page errors', o.errs.length === 0, o.errs);

  // ── planted offenders: each must turn at least one check red ────────────
  const want = { P1: ['C1', 'C2', 'C3'], P2: ['C9'], P3: ['C5'] };
  for (const p of ['P1', 'P2', 'P3']) {
    const body = plant(p);
    if (!body) { T(p + ' planted offender could be built (the code it reverts is still where this suite expects it)', false, p); continue; }
    const po = await suite(browser, body, p);
    const pk = judge(po, p);
    const red = want[p].filter(k => !pk[k]);
    T(p + ' PLANTED (' + ({ P1: 'old exact-spelling lookup', P2: '_detailPdKey falls back to the first copy', P3: 'a missing copy falls back to the first copy' })[p] + ') turns ' + want[p].join('/') + ' red', red.length > 0, pk);
  }

  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  ' + (e && e.stack || e)); process.exit(1); });
