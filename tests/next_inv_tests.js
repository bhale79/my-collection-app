#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// THE NEXT INVENTORY NUMBER, FILLED IN — 2026-12-02 (nextinv;
// PLAN_2026-12-01_TONY_IDEAS.md item 3; [stated] Brad 2026-12-01 brainstorm "ok",
// 2026-12-02 05:11 CT "Can you start those for tony", 05:54 CT "go"). Real
// Chromium, the REAL config file, wizard.js, wizard-save.js and prefs.js.
//
//   N1  THE number: highest ever used + 1 with its zeros — every row (sold ones
//       too), the Deleted Rows tab, the highest ever handed out; plain digits only;
//       no plain-digit value → no number
//   N2  the Add steps fill the chosen column once, say so, never over what he typed,
//       never on a preview; nothing when the fill-in is Off
//   N3  a piece added to a copy's group takes that group's number; every piece of a
//       NEW set being walked gets the same number
//   N4  at save time an untouched filled-in number used meanwhile is replaced; a
//       number he typed is kept; the number saved is remembered as handed out
//   N5  as he types, a number used outside this group is pointed out; his own
//       group's number is not
//   N6  the Deleted Rows tab, read once: a higher number there moves an untouched box
//   N7  Preferences → Extra Columns: "Number new items for me" lists only his own
//       columns; picking one saves its KEY; Off turns it off
//   P   PLANTED — broken copies, each must turn a check red
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  next_inv_tests needs playwright and it is not installed.'); process.exit(1); }
const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'app');
const SRC = {
  cfg: fs.readFileSync(path.join(APP, 'config.js'), 'utf8'),
  wiz: fs.readFileSync(path.join(APP, 'wizard.js'), 'utf8'),
  save: fs.readFileSync(path.join(APP, 'wizard-save.js'), 'utf8'),
  prefs: fs.readFileSync(path.join(APP, 'prefs.js'), 'utf8'),
};
const FILES = { cfg: '/app/config.js', wiz: '/app/wizard.js', save: '/app/wizard-save.js', prefs: '/app/prefs.js' };

let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail).slice(0, 700))); cond ? pass++ : fail++; }

async function open(browser, src) {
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
  await pg.evaluate(() => {
    try { _aiUsageMarkSeen(); } catch (e) {}
    try { localStorage.clear(); } catch (e) {}
    window.rrPrefsQueuePush = function () {};
    window.__setp = (k, v) => { try { if (typeof _prefSet === 'function') _prefSet(k, v); else localStorage.setItem(k, v); } catch (e) {} };
    __setp('lv_label_custom2', 'Inv #'); __setp('lv_custom2_enabled', 'true');
    __setp('lv_label_custom3', 'Shelf'); __setp('lv_custom3_enabled', 'true');
    const P = (id, num, inv, extra) => Object.assign({ inventoryId: id, itemNum: num, variation: '', owned: true, itemType: 'Boxcar', custom2: inv, row: 2 + Number(id.slice(1)) }, extra || {});
    state.personalData = {
      I1: P('I1', '6464-1', '000351'),
      I2: P('I2', '6464-25', '000352', { groupId: 'GRP-A' }),
      I3: P('I3', '6464-25B', '000352', { groupId: 'GRP-A' }),
      I4: P('I4', '2343', '000355', { owned: false }),       // SOLD — still counts as used
      I5: P('I5', '3464', 'A12'),                             // not a plain number — ignored
      I6: P('I6', '3656', '2026-0003'),                       // not a plain number — ignored
      I7: P('I7', '6017', ''),
    };
    window.__trash = [];
    window.rrTrashList = async function () { return window.__trash.map(v => { const cells = []; cells[PERSONAL_FIELD_INDEX.custom2] = v; return { tab: PERSONAL_TAB, cells }; }); };
    document.getElementById('auth-screen').style.display = 'none'; document.getElementById('app').classList.add('active');
  });
  return { pg, ctx, errs };
}

async function run(browser, src) {
  const R = {};
  let r = await open(browser, src);
  // N7 first: the Preferences picker (the fill-in is Off until he picks)
  R.n7 = await r.pg.evaluate(() => {
    _openUserFieldsModal();
    const sel = document.getElementById('uf-nextinv-pick');
    const opts = sel ? [...sel.options].map(o => [o.value, o.textContent]) : null;
    const offBefore = rrNextInvColumn();
    if (sel) { sel.value = 'custom2'; sel.dispatchEvent(new Event('change')); }
    const saved = rrPrefRead(RR_NEXTINV_KEY_PREF);
    if (sel) { sel.value = ''; sel.dispatchEvent(new Event('change')); }
    const off = rrNextInvColumn();
    const ov = document.getElementById('uf-modal-overlay'); if (ov) ov.remove();
    return { opts, offBefore, saved, off: off === null };
  });
  // N2 Off: nothing filled
  R.n2off = await r.pg.evaluate(() => {
    wizard.tab = 'collection'; wizard.data = {};
    const h = document.createElement('div'); h.innerHTML = _wizUserFieldsHtml(wizard.data);
    const v = (h.querySelector('#wiz-uf-custom2') || {}).value;
    return { v, data: wizard.data.custom2 || '' };
  });
  await r.pg.evaluate(() => rrNextInvChoose('custom2'));
  R.n1 = await r.pg.evaluate(() => {
    const a = rrNextInvNext('custom2');
    __setp(rrNextInvHighPref('custom2'), '000360');
    const b = rrNextInvNext('custom2');
    __setp(rrNextInvHighPref('custom2'), '');
    const none = rrNextInvNext('custom3');   // Shelf holds no plain number
    // 999 → 1000, width kept when it fits
    state.personalData.Z1 = { inventoryId: 'Z1', itemNum: 'Z', owned: true, custom3: '0999', row: 90 };
    const roll = rrNextInvNext('custom3');
    delete state.personalData.Z1;
    return { a, b, none, roll };
  });
  // N2 the Add steps
  R.n2 = await r.pg.evaluate(() => {
    wizard.tab = 'collection'; wizard.data = {};
    const h = document.createElement('div'); h.innerHTML = _wizUserFieldsHtml(wizard.data); document.body.appendChild(h);
    const out = { v: (h.querySelector('#wiz-uf-custom2') || {}).value, data: wizard.data.custom2, note: (h.querySelector('#wiz-ni-note') || {}).textContent || '' };
    h.remove();
    // drawn again (Back, Next): the same number, not +1 again
    const h2 = document.createElement('div'); h2.innerHTML = _wizUserFieldsHtml(wizard.data);
    out.again = (h2.querySelector('#wiz-uf-custom2') || {}).value;
    // typed by him: never replaced
    wizard.data = { custom2: '42' };
    const h3 = document.createElement('div'); h3.innerHTML = _wizUserFieldsHtml(wizard.data);
    out.typed = (h3.querySelector('#wiz-uf-custom2') || {}).value;
    // a preview's data is left alone
    wizard.data = {}; const pv = {};
    _wizUserFieldsHtml(pv); out.preview = pv.custom2 || '';
    return out;
  });
  // N3 groups
  R.n3 = await r.pg.evaluate(() => {
    wizard.tab = 'collection';
    wizard.data = { _addToGroupInv: 'I2' }; _wizUserFieldsHtml(wizard.data);
    const g = { v: wizard.data.custom2, kind: wizard.data._nextInvKind };
    const w1 = {}; w1._setGroupId = 'SET-NEW-1'; wizard.data = w1; _wizUserFieldsHtml(w1);
    const w2 = {}; w2._setGroupId = 'SET-NEW-1'; wizard.data = w2; _wizUserFieldsHtml(w2);
    return { g, w1: w1.custom2, w2: w2.custom2, w2kind: w2._nextInvKind };
  });
  // N5 clash as he types
  R.n5 = await r.pg.evaluate(() => {
    wizard.tab = 'collection'; wizard.data = {};
    const h = document.createElement('div'); h.innerHTML = _wizUserFieldsHtml(wizard.data); document.body.appendChild(h);
    _wizNiTyped('351');
    const clash = (document.getElementById('wiz-ni-note') || {}).textContent || '';
    _wizNiTyped('999');
    const quiet = (document.getElementById('wiz-ni-note') || {}).textContent || '';
    h.remove();
    wizard.data = { _addToGroupInv: 'I2' };
    const own = rrNextInvClash('000352', wizard.data);
    return { clash, quiet, own };
  });
  // N8 finishing a copy already in his collection never takes a new number
  R.n8 = await r.pg.evaluate(() => {
    wizard.tab = 'collection';
    const flows = [{ _fillItemMode: true, _existingInventoryId: 'I7' }, { _completingQuickEntry: true }, { _fillTargetKey: 'I7' }, { _updatePdKey: 'I7', _photoOnly: true }, { boxOnly: true }];
    return flows.map(f => { wizard.data = f; _wizUserFieldsHtml(f); return f.custom2 || ''; });
  });
  // N4 save-time recheck
  R.n4 = await r.pg.evaluate(async () => {
    wizard.tab = 'collection'; wizard.data = {};
    _wizUserFieldsHtml(wizard.data);
    const first = wizard.data.custom2;
    // let the screen's own Deleted Rows read finish first, so only the save's check can move the number
    await rrNextInvLoadTrash('custom2'); await new Promise(x => setTimeout(x, 50));
    // another device used it meanwhile
    state.personalData.X1 = { inventoryId: 'X1', itemNum: 'Q', owned: true, custom2: first, row: 80 };
    await rrNextInvRecheck(wizard.data);
    const after = wizard.data.custom2;
    const highBefore = rrPrefRead(rrNextInvHighPref('custom2')) || '';   // nothing handed out before the save happens
    rrNextInvSaved(wizard.data);
    const high = rrPrefRead(rrNextInvHighPref('custom2'));
    // typed by him: kept even if used
    const d2 = { custom2: '000351' };
    await rrNextInvRecheck(d2);
    delete state.personalData.X1;
    return { first, after, highBefore, high, typed: d2.custom2 };
  });
  // N6 the Deleted Rows tab
  R.n6 = await r.pg.evaluate(async () => {
    __setp(rrNextInvHighPref('custom2'), '');
    window._rrNextInvTrash = {}; window._rrNextInvTrashP = {};
    window.__trash = ['000400', 'B7'];
    wizard.tab = 'collection'; wizard.data = {};
    const h = document.createElement('div'); h.innerHTML = _wizUserFieldsHtml(wizard.data); document.body.appendChild(h);
    const before = (h.querySelector('#wiz-uf-custom2') || {}).value;
    await new Promise(x => setTimeout(x, 150));
    const box = (h.querySelector('#wiz-uf-custom2') || {}).value;
    h.remove();
    return { before, box, data: wizard.data.custom2 };
  });
  R.errs = r.errs.slice();
  // S1 (source): the save asks for the check, inside saveWizardItem, before any row is built
  const sv = src.save, a = sv.indexOf('async function saveWizardItem()'), b = sv.indexOf('await rrNextInvRecheck(d)', a), c = sv.indexOf('_rrUserFieldValues(d)', a);
  R.s1 = { a, b, c };
  await r.ctx.close();
  return R;
}

function checks(R) {
  const out = {};
  out.N1 = R.n1 && R.n1.a === '000356' && R.n1.b === '000361' && R.n1.none === '' && R.n1.roll === '1000';
  out.N2 = R.n2off && R.n2off.v === '' && R.n2off.data === '' &&
    R.n2 && R.n2.v === '000356' && R.n2.data === '000356' && /Filled in for you/.test(R.n2.note) && R.n2.again === '000356' && R.n2.typed === '42' && R.n2.preview === '';
  out.N3 = R.n3 && R.n3.g.v === '000352' && R.n3.g.kind === 'group' && R.n3.w1 === '000356' && R.n3.w2 === '000356' && R.n3.w2kind === 'group';
  out.N4 = R.n4 && R.n4.first === '000356' && R.n4.after === '000357' && R.n4.highBefore === '' && R.n4.high === '000357' && R.n4.typed === '000351';
  out.N5 = R.n5 && /already used on 6464-1/.test(R.n5.clash) && R.n5.quiet === '' && R.n5.own === '';
  out.N6 = R.n6 && R.n6.before === '000356' && R.n6.box === '000401' && R.n6.data === '000401';
  out.N7 = R.n7 && JSON.stringify(R.n7.opts) === JSON.stringify([['', 'Off'], ['custom2', 'Inv #'], ['custom3', 'Shelf']]) && R.n7.offBefore === null && R.n7.saved === 'custom2' && R.n7.off;
  out.N8 = Array.isArray(R.n8) && R.n8.length === 5 && R.n8.every(v => v === '');
  out.S1 = R.s1 && R.s1.a > 0 && R.s1.b > R.s1.a && R.s1.c > R.s1.b;
  out.E = (R.errs || []).length === 0;
  return out;
}
const NAMES = {
  N1: 'highest ever used + 1 with zeros (sold rows, handed-out high); plain digits only; none → no number; 0999 → 1000',
  N2: 'the Add steps fill once and say so; never over his number; never a preview; nothing when Off',
  N3: 'a piece joining a group takes its number; every piece of a new set gets the same number',
  N4: 'save time: an untouched number used meanwhile is replaced; his own kept; handed-out high remembered',
  N5: 'a number used outside this group is pointed out as he types; his own group is not',
  N6: 'the Deleted Rows tab: a higher number there moves an untouched box',
  N7: 'Preferences: only his own columns + Off; picking saves the KEY; Off turns it off',
  N8: 'finishing a Quick Entry, a captured row or a photo-only update keeps the copy\'s own number; a box on its own gets none',
  S1: 'the save asks for the check inside saveWizardItem, before any row is built',
  E: 'no page errors',
};

const PLANTS = [
  ['P1', 'N1', 'sold copies do not count as used', s => Object.assign({}, s, { cfg: s.cfg.replace("Object.keys(pdm).forEach(function (k) { var p = pdm[k]; if (p) see(p[colKey]); });   // sold copies too", "Object.keys(pdm).forEach(function (k) { var p = pdm[k]; if (p && p.owned) see(p[colKey]); });") })],
  ['P2', 'N1', 'the zeros are dropped', s => Object.assign({}, s, { cfg: s.cfg.replace("return best ? _rrNiPlusOne(best) : '';", "return best ? String(parseInt(best, 10) + 1) : '';") })],
  ['P3', 'N1', 'the handed-out high is not read', s => Object.assign({}, s, { cfg: s.cfg.replace("  try { see(window.rrPrefRead(window.rrNextInvHighPref(colKey))); } catch (e) {}\n", "") })],
  ['P4', 'N2', 'the box is filled over what he typed', s => Object.assign({}, s, { cfg: s.cfg.replace("  if (_rrNiClean(d[col.key])) return null;\n  var s = window.rrNextInvSuggest(d);", "  var s = window.rrNextInvSuggest(d);") })],
  ['P5', 'N2', 'every redraw takes a new number', s => Object.assign({}, s, { cfg: s.cfg.replace("  if (!d || d._nextInvDone) return null;", "  if (!d) return null;").replace("  if (_rrNiClean(d[col.key])) return null;\n  var s = window.rrNextInvSuggest(d);", "  if (_rrNiClean(d[col.key]) && d[col.key] !== d._nextInvAuto) return null;\n  if (d._nextInvAuto) { __setp(window.rrNextInvHighPref(col.key), d._nextInvAuto); }\n  var s = window.rrNextInvSuggest(d);") })],
  ['P6', 'N3', 'a piece joining a group gets a new number', s => Object.assign({}, s, { cfg: s.cfg.replace("    if (tv) return { value: tv, kind: 'group' };", "") })],
  ['P7', 'N3', 'a new set\'s pieces each get their own number', s => Object.assign({}, s, { cfg: s.cfg.replace("    window._rrNextInvWalk[gid] = nw;\n", "") })],
  ['P8', 'N4', 'no check at save time', s => Object.assign({}, s, { cfg: s.cfg.replace("    if (fresh && _rrNiCmp(fresh, v) > 0) {", "    if (false) {") })],
  ['P9', 'N4', 'a number he typed is replaced at save time', s => Object.assign({}, s, { cfg: s.cfg.replace("  if (d._nextInvAuto && d._nextInvKind === 'next' && v === d._nextInvAuto) {", "  if (true) {") })],
  ['P10', 'S1', 'the save never asks for the check', s => Object.assign({}, s, { save: s.save.replace("    try { await rrNextInvRecheck(d); } catch (eNi) { console.warn('[nextinv] recheck:', eNi); }", "") })],
  ['P11', 'N5', 'his own group is pointed out as a clash', s => Object.assign({}, s, { cfg: s.cfg.replace("    if (own && (String(p.groupId || '') === own || ('inv:' + p.inventoryId) === own)) return;\n", "") })],
  ['P12', 'N6', 'the Deleted Rows tab is never read', s => Object.assign({}, s, { cfg: s.cfg.replace("      var rows = await rrTrashList(1000000);", "      var rows = [];") })],
  ['P13', 'N7', 'the picker lists every slot, not only his own', s => Object.assign({}, s, { prefs: s.prefs.replace("  var cols = rrDupColChoices();\n  if (!cols.length) return '';\n  var cur = rrNextInvColumn();", "  var cols = rrCustomSlotKeys().map(function (k) { return { key: k, label: k }; });\n  var cur = rrNextInvColumn();") })],
  ['P15', 'N8', 'finishing a copy takes a new number', s => Object.assign({}, s, { cfg: s.cfg.replace("  if (d._fillItemMode || d._completingQuickEntry || d._existingInventoryId || d._fillTargetKey || d._updatePdKey || d._photoOnly) return null;", "") })],
  ['P16', 'N4', 'the number is handed out before the save happens', s => Object.assign({}, s, { cfg: s.cfg.replace("      if (d._setGroupId) window._rrNextInvWalk[d._setGroupId] = fresh;\n    }\n  }\n};", "      if (d._setGroupId) window._rrNextInvWalk[d._setGroupId] = fresh;\n    }\n  }\n  window.rrNextInvSaved(d);\n};") })],
  ['P17', 'N8', 'a box on its own gets a new number', s => Object.assign({}, s, { cfg: s.cfg.replace("  if (d.boxOnly) return null;", "") })],
  ['P14', 'N2', 'a preview\'s data is filled too', s => Object.assign({}, s, { wiz: s.wiz.replace("if (_niCol && typeof wizard !== 'undefined' && wizard && d === wizard.data && wizard.tab === 'collection') {", "if (_niCol) {") })],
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
        let Rp; try { Rp = await run(browser, s); } catch (e) { Rp = { crashed: String(e).slice(0, 200) }; }
        const cp = checks(Rp);
        T(id + ' ' + what + ' → ' + chk + ' goes red', !cp[chk], chk);
      }));
    }
  } finally { await browser.close(); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
