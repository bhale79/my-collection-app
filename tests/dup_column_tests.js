#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// THE DUPLICATE CHECKER BY ONE OF YOUR OWN COLUMNS — 2026-12-02 (dupbycolumn;
// PLAN_2026-12-01_TONY_IDEAS.md item 2; [stated] Brad 2026-12-01 brainstorm "ok",
// 2026-12-02 05:11 CT "Can you start those for tony"). Real Chromium, the REAL
// config file and tools.js.
//
// Customer Tony keeps his own inventory number in a column of his own. A number
// used twice is right inside a set and a typing mistake anywhere else.
//
//   B1  the card: "Scan for Duplicates by Item #" always; a second button only for
//       a member with columns of his own; both with hover words and an ⓘ that
//       shows them on a tap; the card's extra line only with the second button
//   B2  no own columns → no second button, no extra line
//   K1  the first press asks which column (only his own columns offered); the
//       choice is saved as the column's KEY; the button then reads "Scan by <name>"
//       with a "change" link; a renamed column keeps working
//   R1  THE rule: owned only (a sold copy never counts); 000123 = 123 = " 123 ";
//       copies in one group/set are ONE entry (a set sharing its number is never
//       reported); a number used once is not reported
//   R2  a set and a loose copy sharing a number ARE reported (two entries)
//   F1  "These are fine" hides that value from then on (saved per column); the
//       note counts it and "Show them again" brings it back
//   L1  "Link as a set" asks first (the copies listed); Cancel writes nothing
//   L2  linking goes ONLY through rrLinkOwnedToGroup, every entry into ONE group
//       (an existing set's own group when one is a set); never two sets at once
//   C1  "Change the number" writes ONLY that cell, through the safe save with the
//       record as opened (rrPersonalWriteOneField → rrPersonalSafeWrite), for each
//       copy of that entry; the same number again writes nothing; a number already
//       used elsewhere is refused
//   C2  two presses at once write once
//   X1  his values are escaped on screen and in the questions
//   P   PLANTED — broken copies, each must turn a check red
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  dup_column_tests needs playwright and it is not installed.'); process.exit(1); }
const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'app');
const SRC = {
  cfg: fs.readFileSync(path.join(APP, 'config.js'), 'utf8'),
  tools: fs.readFileSync(path.join(APP, 'tools.js'), 'utf8'),
};
const FILES = { cfg: '/app/config.js', tools: '/app/tools.js' };

let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail).slice(0, 700))); cond ? pass++ : fail++; }

async function open(browser, src, withCols) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url(), base = u.split('?')[0];
    if (!u.startsWith('file://')) return r.abort();
    for (const k of Object.keys(FILES)) {
      if (base.endsWith(FILES[k]) && src[k] !== SRC[k]) return r.fulfill({ body: src[k], contentType: 'application/javascript' });
    }
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(900);
  await pg.evaluate((withCols) => {
    try { _aiUsageMarkSeen(); } catch (e) {}
    try { localStorage.clear(); } catch (e) {}
    window.rrPrefsQueuePush = function () {};
    const setp = (k, v) => { try { if (typeof _prefSet === 'function') _prefSet(k, v); else localStorage.setItem(k, v); } catch (e) {} };
    if (withCols) { setp('lv_label_custom2', 'Inv #'); setp('lv_custom2_enabled', 'true'); setp('lv_label_custom4', 'Shelf'); setp('lv_custom4_enabled', 'true'); }
    const P = (id, num, inv, extra) => Object.assign({ inventoryId: id, itemNum: num, variation: '', owned: true, itemType: 'Boxcar', condition: '7', custom2: inv, row: 2 + Number(id.slice(1)) }, extra || {});
    state.personalData = {
      I1: P('I1', '6464-1', '000123'),
      I2: P('I2', '6464-25', '123'),                                    // same number as I1 (zeros)
      I3: P('I3', '2343', '200', { groupId: 'SET-K1' }),                 // a set sharing 200…
      I4: P('I4', '2343C', '200', { groupId: 'SET-K1' }),
      I5: P('I5', '2343T', ' 200 ', { groupId: 'SET-K1' }),              // …never reported
      I8: P('I8', '3464', '300', { groupId: 'GRP-3464-1' }),             // a plain group (car + box) listed FIRST…
      I6: P('I6', '6017', '300', { groupId: 'SET-K2' }),                 // …and a set, both with 300 → reported;
      I7: P('I7', '6017-B', '300', { groupId: 'SET-K2' }),               //    linking goes INTO the set
      I9: P('I9', '3656', '400'),
      I10: P('I10', '3662', '400', { owned: false }),                    // sold → 400 is used once
      I11: P('I11', '6520', '<b>X</b>&1'),
      I12: P('I12', '6418', '<B>x</B>&1'),
      I13: P('I13', '6419', '500'),                                      // used once
    };
    window.__writes = []; window.__bare = []; window.__links = []; window.__delay = 0;
    window.rrPersonalSafeWrite = async function (rec, values, base, opts) {
      if (window.__delay) await new Promise(x => setTimeout(x, window.__delay));
      const was = base ? rrRecordRow(base) : null;
      const diff = []; if (was) values.forEach((v, i) => { if (String(v == null ? '' : v) !== String(was[i] == null ? '' : was[i])) diff.push(i); });
      window.__writes.push({ id: rec.inventoryId, v: values[PERSONAL_FIELD_INDEX.custom2], base: !!base, user: !!(opts && opts.user), diff, ci: PERSONAL_FIELD_INDEX.custom2 });
      return !(window.__refuseWrite && window.__refuseWrite[rec.inventoryId]);
    };
    window.personalWriteRow = async function (rec) { window.__bare.push(rec && rec.inventoryId); return true; };
    window.__refuseLink = {}; window.__refuseWrite = {};
    window.rrLinkOwnedToGroup = async function (key, gid, o) {
      if (window.__refuseLink[key]) return { ok: false, reason: 'noRow', moved: [] };
      if (o && o.checkOnly) { window.__checks = (window.__checks || 0) + 1; return { ok: true, checked: true, moved: [] }; }
      window.__links.push({ key, gid });
      const all = state.personalData, cur = String(all[key].groupId || '');
      Object.keys(all).forEach(k => { if (k === key || (cur && String(all[k].groupId || '') === cur)) all[k].groupId = gid; });
      return { ok: true, moved: [key] };
    };
    window.__toasts = []; window.showToast = function (t) { window.__toasts.push(String(t)); };
    document.getElementById('auth-screen').style.display = 'none'; document.getElementById('app').classList.add('active');
    const pgT = document.getElementById('page-tools'); if (pgT) pgT.classList.add('active');
    buildToolsPage();
  }, withCols);
  return { pg, ctx, errs };
}

async function run(browser, src) {
  const R = {};
  // ── no own columns ──
  let r0 = await open(browser, src, false);
  R.b2 = await r0.pg.evaluate(() => ({ col: !!document.getElementById('rr-dup-by-col'), item: (document.getElementById('rr-dup-by-item') || {}).textContent || '', extra: (document.getElementById('rr-dupcol-desc') || {}).textContent || '' }));
  await r0.ctx.close();
  // ── Tony: two own columns ──
  let r = await open(browser, src, true);
  R.b1 = await r.pg.evaluate(() => {
    const it = document.getElementById('rr-dup-by-item'), co = document.getElementById('rr-dup-by-col');
    const tipC = document.getElementById('rr-dup-tip-col');
    const infos = [...document.querySelectorAll('#rr-dup-btns button')].filter(b => b.textContent.trim() === 'ⓘ');
    const before = tipC ? getComputedStyle(tipC).display : '';
    if (infos[1]) infos[1].click();
    const after = tipC ? getComputedStyle(tipC).display : '';
    return { item: it && it.textContent, itemTip: it && it.title, col: co && co.textContent, colTip: co && co.title, infos: infos.length, before, after,
      extra: (document.getElementById('rr-dupcol-desc') || {}).textContent || '' };
  });
  // K1: first press asks; only his columns
  R.k1 = await r.pg.evaluate(async () => {
    document.getElementById('rr-dup-by-col').click();
    const choices = [...document.querySelectorAll('.rr-dupcol-choice')].map(b => ({ key: b.getAttribute('data-key'), label: b.textContent }));
    const btn = [...document.querySelectorAll('.rr-dupcol-choice')].find(b => b.textContent === 'Inv #');
    if (btn) btn.click();
    const saved = rrPrefRead(RR_DUPCOL_KEY_PREF);
    const label = (document.getElementById('rr-dup-by-col') || {}).textContent;
    const change = !!document.getElementById('rr-dup-col-change');
    // a rename keeps working
    try { _prefSet('lv_label_custom2', 'My Inv'); } catch (e) { localStorage.setItem('lv_label_custom2', 'My Inv'); }
    rrDupBtnsRender();
    const renamed = (document.getElementById('rr-dup-by-col') || {}).textContent;
    try { _prefSet('lv_label_custom2', 'Inv #'); } catch (e) { localStorage.setItem('lv_label_custom2', 'Inv #'); }
    rrDupBtnsRender();
    return { choices, saved, label, change, renamed };
  });
  // R1 / R2 the rule
  R.r1 = await r.pg.evaluate(() => {
    const g = rrDupColGroups('custom2');
    return g.groups.map(x => ({ norm: x.norm, units: x.units.map(u => u.keys) }));
  });
  R.screen = await r.pg.evaluate(() => {
    rrDupColRun(false);
    const out = document.getElementById('duplicate-checker-results');
    return { groups: out.querySelectorAll('.rr-dupcol-group').length, html: out.innerHTML, hasRaw: out.innerHTML.indexOf('<b>X</b>') >= 0 };
  });
  // L1 link asks; cancel writes nothing
  R.l1 = await r.pg.evaluate(async () => {
    let msg = null; window.appConfirm = async (m) => { msg = String(m); return false; };
    const gi = _rrDupColLast.groups.findIndex(g => g.norm === '123');
    await rrDupColLink(gi);
    return { msg, links: window.__links.length };
  });
  // L2 link a set + a loose copy → into the set's own group
  R.l2 = await r.pg.evaluate(async () => {
    window.appConfirm = async () => true; window.__links = [];
    const gi = _rrDupColLast.groups.findIndex(g => g.norm === '300');
    await rrDupColLink(gi);
    const after = rrDupColGroups('custom2').groups.map(g => g.norm);
    return { links: window.__links.slice(), i8: state.personalData.I8.groupId, after };
  });
  // L2b two different sets → refused, nothing linked
  R.l2b = await r.pg.evaluate(async () => {
    state.personalData.J1 = { inventoryId: 'J1', itemNum: 'X1', owned: true, custom2: '900', groupId: 'SET-A', row: 50 };
    state.personalData.J2 = { inventoryId: 'J2', itemNum: 'X2', owned: true, custom2: '900', groupId: 'OWN-B', row: 51 };
    rrDupColRun(false); window.__links = []; window.__toasts = [];
    let asked = 0; window.appConfirm = async () => { asked++; return true; };
    const gi = _rrDupColLast.groups.findIndex(g => g.norm === '900');
    await rrDupColLink(gi);
    delete state.personalData.J1; delete state.personalData.J2;
    return { links: window.__links.length, asked, toast: window.__toasts.join(' | ') };
  });
  // L2c two loose copies → one NEW group, both moved through the one door
  R.l2c = await r.pg.evaluate(async () => {
    rrDupColRun(false); window.__links = [];
    window.appConfirm = async () => true;
    const gi = _rrDupColLast.groups.findIndex(g => g.norm === '123');
    await rrDupColLink(gi);
    return { links: window.__links.slice(), g1: state.personalData.I1.groupId, g2: state.personalData.I2.groupId };
  });
  // L3 the second of two loose copies is refused by the door → NOTHING is linked
  R.l3 = await r.pg.evaluate(async () => {
    state.personalData.M1 = { inventoryId: 'M1', itemNum: 'N1', owned: true, custom2: '950', row: 80 };
    state.personalData.M2 = { inventoryId: 'M2', itemNum: 'N2', owned: true, custom2: '950', row: 81 };
    window.__refuseLink = { M2: true }; window.__links = []; window.__toasts = [];
    window.appConfirm = async () => true;
    rrDupColRun(false);
    const gi = _rrDupColLast.groups.findIndex(g => g.norm === '950');
    await rrDupColLink(gi);
    const out = { links: window.__links.length, m1: state.personalData.M1.groupId || '' };
    window.__refuseLink = {};
    delete state.personalData.M1; delete state.personalData.M2;
    return out;
  });
  // C3 a set's two copies get a new number; the sheet refuses the second → the toast says so
  R.c3 = await r.pg.evaluate(async () => {
    state.personalData.S1 = { inventoryId: 'S1', itemNum: 'T1', owned: true, custom2: '960', groupId: 'SET-S', row: 90 };
    state.personalData.S2 = { inventoryId: 'S2', itemNum: 'T2', owned: true, custom2: '960', groupId: 'SET-S', row: 91 };
    state.personalData.S3 = { inventoryId: 'S3', itemNum: 'T3', owned: true, custom2: '960', row: 92 };
    window.__refuseWrite = { S2: true }; window.__toasts = []; window.__writes = [];
    window.appPrompt = async () => '961';
    rrDupColRun(false);
    const gi = _rrDupColLast.groups.findIndex(g => g.norm === '960');
    const ui = _rrDupColLast.groups[gi].units.findIndex(u => u.keys.length === 2);
    await rrDupColChange(gi, ui);
    const out = { toasts: window.__toasts.slice(), s1: state.personalData.S1.custom2, s2: state.personalData.S2.custom2, writes: window.__writes.length };
    window.__refuseWrite = {};
    ['S1', 'S2', 'S3'].forEach(k => delete state.personalData[k]);
    return out;
  });
  // C1 change the number: the X1 group's first copy
  R.c1 = await r.pg.evaluate(async () => {
    rrDupColRun(false); window.__writes = []; window.__bare = []; window.__toasts = [];
    const gi = _rrDupColLast.groups.findIndex(g => g.norm.indexOf('<b>') === 0);
    let pmsg = null, ptitle = null;
    window.appPrompt = async (m, d, o) => { pmsg = String(m); ptitle = o && o.title; return '777'; };
    await rrDupColChange(gi, 0);
    const w = window.__writes.slice();
    // the same number again writes nothing
    rrDupColRun(false); window.__writes = [];
    window.appPrompt = async () => '0123';
    state.personalData.K9 = { inventoryId: 'K9', itemNum: 'Z9', owned: true, custom2: '123', row: 60 };
    state.personalData.K8 = { inventoryId: 'K8', itemNum: 'Z8', owned: true, custom2: '123', row: 61 };
    rrDupColRun(false);
    const gj = _rrDupColLast.groups.findIndex(g => g.norm === '123' && g.units.some(u => u.keys.indexOf('K9') >= 0));
    const uk = gj >= 0 ? _rrDupColLast.groups[gj].units.findIndex(u => u.keys.indexOf('K9') >= 0) : -1;
    await rrDupColChange(gj, uk);
    const same = window.__writes.length;
    // a number used elsewhere is refused
    window.appPrompt = async () => '500';
    await rrDupColChange(gj, uk);
    const taken = window.__writes.length;
    return { w, pmsg, ptitle, i11: state.personalData.I11.custom2, same, taken, toasts: window.__toasts.slice(), bare: window.__bare.length };
  });
  // C2 two presses at once
  R.c2 = await r.pg.evaluate(async () => {
    rrDupColRun(false); window.__writes = []; window.__delay = 40;
    const gj = _rrDupColLast.groups.findIndex(g => g.norm === '123' && g.units.some(u => u.keys.indexOf('K9') >= 0));
    if (gj < 0) return { n: -1, groups: _rrDupColLast.groups.map(g => [g.norm, g.units.map(u => u.keys)]), k9: state.personalData.K9 };
    const uk = _rrDupColLast.groups[gj].units.findIndex(u => u.keys.indexOf('K9') >= 0);
    window.appPrompt = async () => '888';
    await Promise.all([rrDupColChange(gj, uk), rrDupColChange(gj, uk)]);
    window.__delay = 0;
    return { n: window.__writes.length };
  });
  // F1 these are fine
  R.f1 = await r.pg.evaluate(async () => {
    state.personalData.F1 = { inventoryId: 'F1', itemNum: 'Q1', owned: true, custom2: 'LOT7', row: 70 };
    state.personalData.F2 = { inventoryId: 'F2', itemNum: 'Q2', owned: true, custom2: 'lot7', row: 71 };
    rrDupColRun(false);
    const gi = _rrDupColLast.groups.findIndex(g => g.norm === 'lot7');
    rrDupColFine(gi);
    const out = document.getElementById('duplicate-checker-results');
    const hidden = !rrDupColGroups('custom2').groups.some(g => g.norm === 'lot7');
    const note = (out.querySelector('.rr-dupcol-hidden') || {}).textContent || '';
    const other = rrDupColGroups('custom4').fineHidden;   // another column: not hidden there
    const un = out.querySelector('.rr-dupcol-unhide'); if (un) un.click();
    const back = rrDupColGroups('custom2').groups.some(g => g.norm === 'lot7');
    return { hidden, note, other, back };
  });
  R.errs = r.errs.slice();
  await r.ctx.close();
  return R;
}

function checks(R) {
  const out = {};
  out.B1 = R.b1 && R.b1.item === 'Scan for Duplicates by Item #' && /same item number/.test(R.b1.itemTip || '') && R.b1.col === 'Scan by My Column' &&
    /column you made/.test(R.b1.colTip || '') && R.b1.infos === 2 && R.b1.before === 'none' && R.b1.after === 'block' && /own columns/.test(R.b1.extra);
  out.B2 = R.b2 && !R.b2.col && R.b2.item === 'Scan for Duplicates by Item #' && R.b2.extra === '';
  out.K1 = R.k1 && JSON.stringify(R.k1.choices) === JSON.stringify([{ key: 'custom2', label: 'Inv #' }, { key: 'custom4', label: 'Shelf' }]) &&
    R.k1.saved === 'custom2' && R.k1.label === 'Scan by Inv #' && R.k1.change && R.k1.renamed === 'Scan by My Inv';
  const r1 = R.r1 || [];
  const by = n => r1.find(g => g.norm === n);
  out.R1 = !!by('123') && by('123').units.length === 2 && !by('200') && !by('400') && !by('500');
  out.R2 = !!by('300') && by('300').units.length === 2 && by('300').units.some(u => u.length === 2) && by('300').units.some(u => u.length === 1 && u[0] === 'I8');
  out.X1 = R.screen && !R.screen.hasRaw && R.screen.html.indexOf('&lt;b&gt;X&lt;/b&gt;') >= 0 &&
    R.c1 && typeof R.c1.pmsg === 'string' && R.c1.pmsg.indexOf('<') < 0 && R.c1.pmsg.indexOf('Inv #') >= 0;
  out.L1 = R.l1 && typeof R.l1.msg === 'string' && R.l1.msg.indexOf('6464-1') >= 0 && R.l1.msg.indexOf('6464-25') >= 0 && R.l1.links === 0;
  out.L2 = R.l2 && R.l2.links.length === 1 && R.l2.links[0].key === 'I8' && R.l2.links[0].gid === 'SET-K2' && R.l2.i8 === 'SET-K2' && R.l2.after.indexOf('300') < 0 &&
    R.l2b && R.l2b.links === 0 && R.l2b.asked === 0 && /different sets/.test(R.l2b.toast) &&
    R.l2c && R.l2c.links.length === 2 && R.l2c.links[0].gid === R.l2c.links[1].gid && /^GRP-/.test(R.l2c.links[0].gid) && R.l2c.g1 === R.l2c.g2;
  const w = (R.c1 && R.c1.w) || [];
  out.C1 = R.c1 && w.length === 1 && w[0].id === 'I11' && w[0].v === '777' && w[0].base && w[0].user && JSON.stringify(w[0].diff) === JSON.stringify([w[0].ci]) &&
    R.c1.i11 === '777' && R.c1.same === 0 && R.c1.taken === 0 && R.c1.bare === 0 && R.c1.toasts.some(t => /already used/.test(t));
  out.C2 = R.c2 && R.c2.n === 1;
  out.L3 = R.l3 && R.l3.links === 0 && R.l3.m1 === '';
  out.C3 = R.c3 && R.c3.writes === 2 && R.c3.s1 === '961' && R.c3.s2 === '960' && R.c3.toasts.some(t => /^1 of 2 now say/.test(t));
  out.F1 = R.f1 && R.f1.hidden && /1 value/.test(R.f1.note) && R.f1.other === 0 && R.f1.back;
  out.E = (R.errs || []).length === 0;
  return out;
}
const NAMES = {
  B1: 'the card: by Item # + Scan by My Column, hover words and an ⓘ that opens them, the extra line',
  B2: 'no own columns: no second button, no extra line',
  K1: 'the first press asks (only his columns); the KEY is saved; "Scan by Inv #" + change; a rename keeps working',
  R1: 'owned only; zeros, case and spaces set aside; a set counts once; used once is not reported',
  R2: 'a set and a loose copy sharing a number are reported as two entries',
  X1: 'his values escaped on screen and in the question',
  L1: 'Link as a set asks first, listing the copies; Cancel writes nothing',
  L2: 'linking only through rrLinkOwnedToGroup, into ONE group (the set\'s own); two sets refused; two loose copies → one new group',
  C1: 'Change the number: only that cell, through the safe save with the record; same number and a used number write nothing',
  C2: 'two presses at once write once',
  L3: 'one entry refused by the grouping door → nothing is linked (every entry is asked first)',
  C3: 'a set\'s copies renumbered, one refused → the message says how many changed',
  F1: 'These are fine hides the value (per column), the note counts it, Show them again brings it back',
  E: 'no page errors',
};

const PLANTS = [
  ['P1', 'R1', 'a sold copy counts', s => Object.assign({}, s, { cfg: s.cfg.replace("if (!p || !p.owned) return;\n    var raw = p[colKey];", "if (!p) return;\n    var raw = p[colKey];") })],
  ['P2', 'R1', 'leading zeros are not set aside', s => Object.assign({}, s, { cfg: s.cfg.replace("return String(window.rrNumZeroKey ? window.rrNumZeroKey(s) : s).toLowerCase();", "return s.toLowerCase();") })],
  ['P3', 'R1', 'a set\'s copies are counted one by one', s => Object.assign({}, s, { cfg: s.cfg.replace("if (gid && b.unitOf[gid]) { b.unitOf[gid].keys.push(k); return; }", ";") })],
  ['P4', 'B2', 'the second button shows with no own columns', s => Object.assign({}, s, { tools: s.tools.replace("  if (cols.length) {\n    var ch = rrDupColChosen();", "  if (true) {\n    var ch = rrDupColChosen();") })],
  ['P5', 'K1', 'the choice is saved by name, not key', s => Object.assign({}, s, { cfg: s.cfg.replace("window.rrPrefWrite(window.RR_DUPCOL_KEY_PREF, key);", "window.rrPrefWrite(window.RR_DUPCOL_KEY_PREF, window.rrFieldLabel((window.RR_USER_FIELDS || []).filter(function (f) { return f.key === key; })[0]));") })],
  ['P6', 'L1', 'linking does not ask first', s => Object.assign({}, s, { tools: s.tools.replace("    if (!ok) return;\n    var lead = state.personalData", "    ok = true;\n    var lead = state.personalData") })],
  ['P7', 'L2', 'linking mints its own group even when one is a set', s => Object.assign({}, s, { tools: s.tools.replace("var target = setIds[0] || ((g.units.filter", "var target = ((g.units.filter") })],
  ['P8', 'L2', 'two sets are linked anyway', s => Object.assign({}, s, { tools: s.tools.replace("if (setIds.length > 1) { if (typeof showToast", "if (false) { if (typeof showToast") })],
  ['P9', 'C1', 'the number is written with the bare whole-row writer', s => Object.assign({}, s, { tools: s.tools.replace("try { wrote = await rrPersonalWriteOneField(pd, L.colKey, val); }", "try { wrote = await personalWriteRow(pd, rrPersonalUpdateRow(pd, (function(){var o={};o[L.colKey]=val;return o;})())); }") })],
  ['P10', 'C1', 'a number already used elsewhere is written anyway', s => Object.assign({}, s, { tools: s.tools.replace("if (taken) { stop = true;", "if (false) { stop = true;") })],
  ['P11', 'C2', 'no guard against two presses', s => Object.assign({}, s, { tools: s.tools.replace("  if (_rrDupColBusy) { if (typeof showToast === 'function') showToast(W.busy, 2500); return false; }", "") })],
  ['P12', 'X1', 'his values are not escaped on screen', s => Object.assign({}, s, { tools: s.tools.replace("'<div style=\"font-size:0.88rem;color:var(--text)\"><strong>' + _rrDupEsc(ch.label) + ' ' + _rrDupEsc(g.shown) + '</strong> '", "'<div style=\"font-size:0.88rem;color:var(--text)\"><strong>' + _rrDupEsc(ch.label) + ' ' + g.shown + '</strong> '") })],
  ['P13', 'F1', 'These are fine is not remembered', s => Object.assign({}, s, { tools: s.tools.replace("  rrDupColFineAdd(L.colKey, g.norm);\n", "\n") })],
  ['P15', 'L3', 'no first check: entries are linked until one is refused', s => Object.assign({}, s, { tools: s.tools.replace("      if (!rc || !rc.ok) { refusedFirst = true; return; }", "") })],
  ['P16', 'C3', 'a part-done change says nothing was written', s => Object.assign({}, s, { tools: s.tools.replace("(changed ? W.changePart(changed, changed + left, val) : W.changeLeft)", "W.changeLeft") })],
  ['P14', 'B1', 'the ⓘ does not open the words', s => Object.assign({}, s, { tools: s.tools.replace("if (el) el.style.display = (el.style.display === 'none' || !el.style.display) ? 'block' : 'none';", ";") })],
];

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  try {
    const R = await run(browser, SRC);
    const c = checks(R);
    Object.keys(NAMES).forEach(k => T(k + ' ' + NAMES[k], !!c[k], k === 'E' ? R.errs : R[k.toLowerCase()]));
    for (let i = 0; i < PLANTS.length; i += 4) {
      const batch = PLANTS.slice(i, i + 4);
      await Promise.all(batch.map(async ([id, chk, what, mk]) => {
        const s = mk(SRC);
        const changed = Object.keys(SRC).some(k => s[k] !== SRC[k]);
        if (!changed) { T(id + ' plant applies: ' + what, false, 'the planted text was not found'); return; }
        // a planted break may stop the walk part-way: what it did not reach counts as not passing
        let Rp; try { Rp = await run(browser, s); } catch (e) { Rp = { crashed: String(e).slice(0, 200) }; }
        const cp = checks(Rp);
        T(id + ' ' + what + ' → ' + chk + ' goes red', !cp[chk], chk);
      }));
    }
  } finally { await browser.close(); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
