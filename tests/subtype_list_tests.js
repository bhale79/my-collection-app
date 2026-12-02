#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// SUB TYPE: HIS OWN SUB TYPES OFFERED, AND A TIDY-UP OF SPELLINGS — 2026-12-01
// (subtypelist; PLAN_2026-12-01_TONY_IDEAS.md item 1; [stated] Brad 2026-12-01
// 16:28 CT "Yes"). Real Chromium, the REAL config file, wizard.js,
// app-collection.js and prefs.js.
//
// Customer Tony: Sub Type should offer "the ones he has already used, as well as
// typing a new one — it is hard to remember the exact spelling he used before".
//
//   L1  THE list (rrSubTypeChoices): the item's own value, the saved list, then
//       every sub type in his collection as he spelled it, most used first;
//       one entry per word (case), never a sold copy, a paper section's word or
//       an instruction-sheet row
//   L2  the Add steps' Sub Type box offers that list as he types (datalist);
//       the chips stay the saved list
//   L3  Update Info's Sub Type box offers the same list
//   L4  Update Info's Sub Type box offers it even with Track Sub Types off
//   G1  near spellings are grouped (case, spaces, punctuation set aside), most
//       used first; different words are not
//   T1  Preferences → Sub Types shows the tidy-up with each group, the most
//       used spelling picked; none when there is nothing to tidy
//   M1  a merge asks first; Cancel writes nothing
//   M2  a merge writes ONLY the copies spelled another way, each by its RECORD
//       (inventory ID) through the guarded writer, with subType = the kept
//       spelling and every other cell carried
//   M3  a copy the sheet refuses keeps its spelling and is counted, not lost
//   M4  the saved list follows (the old spelling becomes the kept one)
//   M5  two presses at once write once
//   M6  after the merge the group is gone from the tidy-up
//   M7  each write goes through the SAFE save (rrPersonalSafeWrite) with the
//       record as this device opened it, and the row it hands over differs from
//       that record in the Sub Type cell ONLY — an edit made on another device
//       is never put back (review 2026-12-01)
//   M8  a reload while the question is open: the copy is found again by its
//       inventory ID and the NEW record is the one written and changed
//   X1  the question shows his spellings escaped (it is drawn as HTML)
//   G2  any alphabet: Ä and Ö stay different letters, a word of only such
//       letters still has a key
//   P   PLANTED — broken copies, each must turn a check red
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  subtype_list_tests needs playwright and it is not installed.'); process.exit(1); }
const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'app');
const SRC = {
  cfg: fs.readFileSync(path.join(APP, 'config.js'), 'utf8'),
  wiz: fs.readFileSync(path.join(APP, 'wizard.js'), 'utf8'),
  coll: fs.readFileSync(path.join(APP, 'app-collection.js'), 'utf8'),
  prefs: fs.readFileSync(path.join(APP, 'prefs.js'), 'utf8'),
};
const FILES = { cfg: '/app/config.js', wiz: '/app/wizard.js', coll: '/app/app-collection.js', prefs: '/app/prefs.js' };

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
    state.masterData = [{ itemNum: '10-2204', variation: '', itemType: 'Reefer', description: 'Blue Reefer', _era: 'mth_std', _tab: 'MTH Standard' }];
    try { _rebuildMasterIndex(); } catch (e) {}
    const P = (id, num, st, extra) => Object.assign({ inventoryId: id, itemNum: num, variation: '', owned: true, itemType: 'Reefer', subType: st, condition: '7', row: 2 + Number(id.slice(1)) }, extra || {});
    state.personalData = {
      I1: P('I1', '10-2204', 'PFE R-40-23'),
      I2: P('I2', 'A100', 'PFE R-40-23'),
      I3: P('I3', 'A101', 'PFE R-40-23'),
      I4: P('I4', 'A102', 'PFE R40-23'),
      I5: P('I5', 'A103', 'pfe r40 23'),
      I6: P('I6', 'A104', 'Operating car'),
      I7: P('I7', 'A105', 'Operating Car'),
      I8: P('I8', 'A106', 'Repaint'),
      I9: P('I9', 'A107', 'Sold One', { owned: false }),
      I10: P('I10', 'A108-IS', 'Sheet word'),
      I11: P('I11', 'C1950', 'Consumer Postwar', { itemType: 'Catalog' }),
      I12: P('I12', 'A200', '', { era: 'Manual' }),   // hand-entered, no sub type yet
    };
    if (typeof rrSaveSubTypes === 'function') rrSaveSubTypes(['Saved First']);
    // the writers, recorded: the SAFE save (what the merge must use) and the bare whole-row writer
    window.__writes = []; window.__bare = []; window.__refuse = {}; window.__delay = 0;
    window.rrPersonalSafeWrite = async function (rec, values, base, opts) {
      if (window.__delay) await new Promise(x => setTimeout(x, window.__delay));
      const was = base ? rrRecordRow(base) : null;
      const diff = []; if (was) values.forEach((v, i) => { if (String(v == null ? '' : v) !== String(was[i] == null ? '' : was[i])) diff.push(i); });
      window.__writes.push({ id: rec.inventoryId, st: values[PERSONAL_FIELD_INDEX.subType], cond: values[PERSONAL_FIELD_INDEX.condition],
        base: !!base, user: !!(opts && opts.user), diff, live: rec === state.personalData[rec.inventoryId] });
      return !window.__refuse[rec.inventoryId];
    };
    window.personalWriteRow = async function (rec) { window.__bare.push(rec && rec.inventoryId); return true; };
    document.getElementById('auth-screen').style.display = 'none'; document.getElementById('app').classList.add('active');
  });
  return { pg, ctx, errs };
}

async function run(browser, src) {
  const R = {};
  let r = await open(browser, src);
  R.l1 = await r.pg.evaluate(() => (typeof rrSubTypeChoices === 'function') ? rrSubTypeChoices(['Mine Now']) : null);
  R.g1 = await r.pg.evaluate(() => (typeof rrSubTypeNearGroups === 'function') ? rrSubTypeNearGroups() : null);
  // L2 the Add steps' box (Track Sub Types on, so it is asked)
  R.l2 = await r.pg.evaluate(() => {
    try { if (typeof _prefSet === 'function') _prefSet('lv_subtype_enabled', 'true'); else localStorage.setItem('lv_subtype_enabled', 'true'); } catch (e) {}
    const host = document.createElement('div'); host.innerHTML = _wizUserFieldsHtml({}); document.body.appendChild(host);
    const inp = host.querySelector('#wiz-uf-subType');
    const dl = inp && inp.getAttribute('list') ? host.querySelector('datalist#' + inp.getAttribute('list')) : null;
    const chips = [...host.querySelectorAll('#wiz-chips-subType .wiz-choice-chip')].map(b => b.getAttribute('data-val'));
    const out = { box: !!inp, list: dl ? [...dl.querySelectorAll('option')].map(o => o.value) : null, chips };
    host.remove();
    return out;
  });
  // L3 / L4 Update Info's box — with the switch on, then off
  const panelList = async (on, who) => r.pg.evaluate(async ([on, who]) => {
    const S = ms => new Promise(x => setTimeout(x, ms));
    try { if (typeof _prefSet === 'function') _prefSet('lv_subtype_enabled', on ? 'true' : 'false'); else localStorage.setItem('lv_subtype_enabled', on ? 'true' : 'false'); } catch (e) {}
    document.querySelectorAll('datalist[id^="panel-dl-"]').forEach(d => d.remove());
    try { showItemPanel(1, who, 'edit'); } catch (e) { return { err: String(e) }; }
    await S(250);
    // the Sub Type row's ✏️ (title "Edit"): the row whose label reads Sub Type
    let btn = null;
    const labels = [...document.querySelectorAll('span,div,label')].filter(el => el.children.length === 0 && el.textContent.trim() === 'Sub Type');
    for (const l of labels) {
      let p = l.parentElement;
      for (let i = 0; i < 3 && p && !btn; i++) { btn = [...p.querySelectorAll('button')].find(x => (x.title || '') === 'Edit'); p = p.parentElement; }
      if (btn) break;
    }
    if (!btn) return { noRow: true, labels: labels.length };
    btn.click(); await S(150);
    const inp = document.getElementById('panel-inp-subType');
    const dl = inp && inp.getAttribute('list') ? document.getElementById(inp.getAttribute('list')) : null;
    const out = { input: !!inp, list: dl ? [...dl.querySelectorAll('option')].map(o => o.value) : null };
    try { document.querySelectorAll('.modal-overlay, #item-panel, [id^="item-panel"]').forEach(x => x.remove()); } catch (e) {}
    return out;
  }, [on, who]);
  R.l3 = await panelList(true, 'I2');
  R.l4 = await panelList(false, 'I12');
  // T1 + M: Preferences → Sub Types
  R.t1 = await r.pg.evaluate(async () => {
    const S = ms => new Promise(x => setTimeout(x, ms));
    _openSubTypesModal(); await S(100);
    const el = document.getElementById('st-tidy');
    const groups = el ? [...el.querySelectorAll('.st-tidy-group')].map(g => ({
      spell: [...g.querySelectorAll('input[type=radio]')].map(i => i.value),
      picked: (g.querySelector('input[type=radio]:checked') || {}).value || '' })) : null;
    return { groups };
  });
  // M1 cancel
  R.m1 = await r.pg.evaluate(async () => {
    window.__writes = []; window.__bare = [];
    window.appConfirm = async function () { return false; };
    const res = await _rrSubTypeMerge(rrSubTypeTidyKey('PFE R-40-23'), 'PFE R-40-23');
    return { res, writes: window.__writes.length + window.__bare.length, i4: state.personalData.I4.subType };
  });
  // X1 the question escapes his spellings
  R.x1 = await r.pg.evaluate(async () => {
    const P = (id, st) => ({ inventoryId: id, itemNum: 'X' + id, variation: '', owned: true, itemType: 'Reefer', subType: st, condition: '7', row: 90 });
    state.personalData.X1 = P('X1', '<b>Tag</b> and <i>x'); state.personalData.X2 = P('X2', '<b>Tag</b> and <i>x'); state.personalData.X3 = P('X3', '<B>tag</B> AND <I>X');
    let msg = null;
    window.appConfirm = async function (m) { msg = String(m); return false; };
    try { await _rrSubTypeMerge(rrSubTypeTidyKey('<b>Tag</b> and <i>x'), '<b>Tag</b> and <i>x'); } catch (e) { msg = 'THREW ' + e; }
    delete state.personalData.X1; delete state.personalData.X2; delete state.personalData.X3;
    return msg;
  });
  R.g2 = await r.pg.evaluate(() => {
    const k = rrSubTypeTidyKey;
    return { aeoe: k('Ä-car') !== k('Ö-car'), same: k('ä car') === k('Ä-Car'), only: k('Ää') !== '', punct: k('-- --') === '' };
  });
  // M2 – M5
  R.m2 = await r.pg.evaluate(async () => {
    window.__writes = []; window.__bare = []; window.__asked = 0;
    window.__delay = 30; window.__refuse = { I5: true };   // the sheet refuses I5 (moved / changed elsewhere)
    window.appConfirm = async function () { window.__asked++; return true; };
    const k = rrSubTypeTidyKey('PFE R-40-23');
    const [a, b] = await Promise.all([_rrSubTypeMerge(k, 'PFE R-40-23'), _rrSubTypeMerge(k, 'PFE R-40-23')]);
    window.__delay = 0; window.__refuse = {};
    return { a, b, writes: window.__writes.slice(), bare: window.__bare.slice(), asked: window.__asked, sti: PERSONAL_FIELD_INDEX.subType,
      st: Object.keys(state.personalData).reduce((o, k2) => (o[k2] = state.personalData[k2].subType, o), {}) };
  });
  R.m4 = await r.pg.evaluate(() => { rrSaveSubTypes(['PFE R40-23', 'Repaint']); window.appConfirm = async () => true; return null; });
  R.m4b = await r.pg.evaluate(async () => { await _rrSubTypeMerge(rrSubTypeTidyKey('Operating car'), 'Operating car'); await _rrSubTypeMerge(rrSubTypeTidyKey('PFE R-40-23'), 'PFE R-40-23'); return rrSavedSubTypes(); });
  R.m6 = await r.pg.evaluate(() => { const el = document.getElementById('st-tidy'); return { groups: el ? el.querySelectorAll('.st-tidy-group').length : -1, near: rrSubTypeNearGroups().length }; });
  // M8 a reload while the question is open swaps in new records
  R.m8 = await r.pg.evaluate(async () => {
    const P = (id, st) => ({ inventoryId: id, itemNum: 'K' + id, variation: '', owned: true, itemType: 'Reefer', subType: st, condition: '7', row: 95 + Number(id.slice(1)) });
    state.personalData.K1 = P('K1', 'Kit A'); state.personalData.K2 = P('K2', 'Kit A'); state.personalData.K3 = P('K3', 'kit-a');
    window.__writes = []; window.__bare = [];
    window.appConfirm = async function () {
      const fresh = {}; Object.keys(state.personalData).forEach(k => { fresh[k] = Object.assign({}, state.personalData[k]); });
      state.personalData = fresh; return true;
    };
    const res = await _rrSubTypeMerge(rrSubTypeTidyKey('Kit A'), 'Kit A');
    return { res, k3: state.personalData.K3.subType, writes: window.__writes.slice() };
  });
  R.errs = r.errs.slice();
  await r.ctx.close();
  return R;
}

function checks(R, tag) {
  const out = {};
  const l1 = R.l1 || [];
  out.L1 = Array.isArray(R.l1) && l1[0] === 'Mine Now' && l1[1] === 'Saved First' && l1[2] === 'PFE R-40-23'
    && l1.includes('PFE R40-23') && l1.includes('Operating car') && l1.includes('Repaint')
    && l1.filter(x => x.toLowerCase() === 'operating car').length === 1
    && !l1.includes('Sold One') && !l1.includes('Sheet word') && !l1.includes('Consumer Postwar');
  out.L2 = R.l2 && R.l2.box && Array.isArray(R.l2.list) && R.l2.list.includes('PFE R-40-23') && R.l2.list.includes('Repaint')
    && JSON.stringify(R.l2.chips) === JSON.stringify(['Saved First']);
  out.L3 = R.l3 && R.l3.input && Array.isArray(R.l3.list) && R.l3.list.includes('PFE R-40-23') && R.l3.list.includes('Repaint');
  out.L4 = R.l4 && R.l4.input && Array.isArray(R.l4.list) && R.l4.list.includes('PFE R-40-23');
  const g = R.g1 || [];
  out.G1 = Array.isArray(R.g1) && g.length === 2
    && g[0].spellings[0].s === 'PFE R-40-23'
    && JSON.stringify(g[0].spellings.map(x => x.s).slice(1).sort()) === JSON.stringify(['PFE R40-23', 'pfe r40 23'])
    && JSON.stringify(g[0].spellings.map(x => x.n)) === JSON.stringify([3, 1, 1])
    && JSON.stringify(g[1].spellings.map(x => x.s).sort()) === JSON.stringify(['Operating Car', 'Operating car']);
  out.T1 = R.t1 && Array.isArray(R.t1.groups) && R.t1.groups.length === 2 && R.t1.groups[0].picked === 'PFE R-40-23'
    && R.t1.groups[0].spell.length === 3;
  out.M1 = R.m1 && R.m1.writes === 0 && R.m1.i4 === 'PFE R40-23';
  const w = (R.m2 && R.m2.writes) || [];
  out.M2 = R.m2 && R.m2.asked === 1 && w.length === 2
    && w.map(x => x.id).sort().join() === 'I4,I5'
    && w.every(x => x.st === 'PFE R-40-23' && String(x.cond) === '7')
    && R.m2.st.I4 === 'PFE R-40-23' && R.m2.st.I1 === 'PFE R-40-23';
  out.M3 = R.m2 && R.m2.st.I5 === 'pfe r40 23' && (R.m2.a.left === 1 || (R.m2.b && R.m2.b.left === 1));
  out.M4 = Array.isArray(R.m4b) && R.m4b.includes('PFE R-40-23') && !R.m4b.includes('PFE R40-23') && R.m4b.includes('Repaint');
  out.M5 = R.m2 && ((R.m2.a && R.m2.a.busy) || (R.m2.b && R.m2.b.busy)) && w.length === 2;
  out.M6 = R.m6 && R.m6.groups === 0 && R.m6.near === 0;
  out.M7 = R.m2 && w.length === 2 && (R.m2.bare || []).length === 0
    && w.every(x => x.base && x.user && JSON.stringify(x.diff) === JSON.stringify([R.m2.sti]));
  const w8 = (R.m8 && R.m8.writes) || [];
  out.M8 = R.m8 && R.m8.k3 === 'Kit A' && w8.length === 1 && w8[0].id === 'K3' && w8[0].live === true;
  out.X1 = typeof R.x1 === 'string' && R.x1.indexOf('&lt;b&gt;Tag&lt;/b&gt; and &lt;i&gt;x') >= 0 && R.x1.indexOf('<b>') < 0 && R.x1.indexOf('<B>') < 0 && R.x1.indexOf('<i>') < 0;
  out.G2 = R.g2 && R.g2.aeoe && R.g2.same && R.g2.only && R.g2.punct;
  out.E = (R.errs || []).length === 0;
  Object.keys(out).forEach(k => { out[k] = !!out[k]; });
  return out;
}

const NAMES = {
  L1: 'THE list: his value, the saved list, then his own sub types (most used first); once per word; no sold copy, paper word or sheet row',
  L2: "the Add steps' Sub Type box offers that list as he types; the chips stay the saved list",
  L3: "Update Info's Sub Type box offers the same list",
  L4: "…even with Track Sub Types off",
  G1: 'near spellings are grouped (case, spaces, punctuation set aside), most used first; different words are not',
  T1: 'Preferences → Sub Types shows each group, the most used spelling picked',
  M1: 'a merge asks first; Cancel writes nothing',
  M2: 'a merge writes only the copies spelled another way, by record, sub type = the kept spelling, the rest carried',
  M3: 'a copy the sheet refuses keeps its spelling and is counted',
  M4: 'the saved list follows the kept spelling',
  M5: 'two presses at once write once',
  M6: 'after the merges nothing is left to tidy',
  M7: 'each write is the SAFE save, with the record as opened, and changes the Sub Type cell only',
  M8: 'a reload while the question is open: the new record is the one written and changed',
  X1: 'the question shows his spellings escaped',
  G2: 'any alphabet: Ä and Ö stay different; a word of only such letters still has a key',
  E: 'no page errors',
};

const PLANTS = [
  ['P1', 'L1', 'the list never reads his collection', s => Object.assign({}, s, { cfg: s.cfg.replace("var c = window.rrSubTypeCounts();\n  Object.keys(c)", "var c = {};\n  Object.keys(c)") })],
  ['P2', 'L1', 'a sold copy counts', s => Object.assign({}, s, { cfg: s.cfg.replace("if (!pd || !pd.owned) return false;\n  if (!String(pd.subType", "if (!pd) return false;\n  if (!String(pd.subType") })],
  ['P3', 'L2', "the Add steps' box offers nothing", s => Object.assign({}, s, { wiz: s.wiz.replace("_dl2 = rrDatalistFor('wiz-' + f.key + '-list', rrSubTypeChoices([d[f.key]]));", ';') })],
  ['P4', 'L3', 'Update Info offers only the saved list', s => Object.assign({}, s, { coll: s.coll.replace('_sVals = rrSubTypeChoices([pd.subType]);', '_sVals = rrSavedSubTypes();') })],
  ['P5', 'L4', 'Update Info offers it only with the switch on', s => Object.assign({}, s, { coll: s.coll.replace("suggest: 'subtypes',   // 2026-12-01 (subtypelist)", "suggest: (_stUser && _stDef.choices === 'subtypes') ? 'subtypes' : '',   // planted") })],
  ['P6', 'G1', 'case is not set aside', s => Object.assign({}, s, { cfg: s.cfg.replace("s = String(s == null ? '' : s).toLowerCase();\n  if (_RR_ST_NOT_WORD)", "s = String(s == null ? '' : s);\n  if (_RR_ST_NOT_WORD)") })],
  ['P7', 'M2', 'the merge also rewrites the copies already spelled right', s => Object.assign({}, s, { prefs: s.prefs.replace("if (cur === keep || rrSubTypeTidyKey(cur) !== key) return;", "if (rrSubTypeTidyKey(cur) !== key) return;") })],
  ['P8', 'M1', 'the merge does not ask first', s => Object.assign({}, s, { prefs: s.prefs.replace("if (!ok) { _rrStTidyBusy = false; return { cancelled: true }; }", "if (false) { return null; }") })],
  ['P9', 'M3', 'a refused copy is marked changed anyway', s => Object.assign({}, s, { prefs: s.prefs.replace("if (wrote) { t.pd.subType = keep; changed++; } else { left++; }", "t.pd.subType = keep; if (wrote) changed++; else left++;") })],
  ['P10', 'M5', 'no guard against two presses', s => Object.assign({}, s, { prefs: s.prefs.replace("if (_rrStTidyBusy){ if (typeof showToast", "if (false){ if (typeof showToast") })],
  ['P11', 'M4', 'the saved list keeps the old spelling', s => Object.assign({}, s, { prefs: s.prefs.replace("if (had) rrSaveSubTypes(list);", ';') })],
  ['P12', 'G2', 'only a–z and 0–9 count as letters', s => Object.assign({}, s, { cfg: s.cfg.replace("[^\\\\p{L}\\\\p{N}]', 'gu'", "[^a-z0-9]', 'g'") })],
  // 2026-12-02 (dupbycolumn): the single-cell write moved to rrPersonalWriteOneField (config.js) — P13/P14/P17 plant there
  ['P13', 'M7', 'the merge writes the whole row with the bare writer', s => Object.assign({}, s, { prefs: s.prefs.replace("wrote = await rrPersonalWriteOneField(t.pd, 'subType', keep);", "wrote = await personalWriteRow(t.pd, rrPersonalUpdateRow(t.pd, { subType: keep }));") })],
  ['P14', 'M7', 'the safe save is given no record to compare with', s => Object.assign({}, s, { cfg: s.cfg.replace("return await rrPersonalSafeWrite(pd, vals, Object.assign({}, pd), { user: true, quiet: true });", "return await rrPersonalSafeWrite(pd, vals, null, { user: true, quiet: true });") })],
  ['P15', 'X1', 'the question shows his spellings unescaped', s => Object.assign({}, s, { prefs: s.prefs.replace("return '“' + _locEsc(s) + '”'; }).join(' / ');", "return '“' + s + '”'; }).join(' / ');") })],
  ['P16', 'M8', 'the merge writes the record it had before the reload', s => Object.assign({}, s, { prefs: s.prefs.replace("      t.pd = now;\n", "\n") })],
  ['P17', 'M7', 'the merge hands over the re-linked whole row', s => Object.assign({}, s, { cfg: s.cfg.replace("for (var c = 0; c < vals.length; c++) { if (c !== i) vals[c] = was[c]; }   // every other cell exactly as he has it", "upd.condition = ''; vals = rrPersonalUpdateRow(pd, upd);") })],
];

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const R = await run(browser, SRC);
  const C = checks(R, 'real');
  Object.keys(NAMES).forEach(k => T(k + ' ' + NAMES[k], C[k], k === 'E' ? R.errs : (R[k.toLowerCase()] !== undefined ? R[k.toLowerCase()] : R)));
  // planted copies, four at a time
  const plantOnly = process.env.RR_SKIP_PLANTS === '1';
  if (!plantOnly) {
    for (let i = 0; i < PLANTS.length; i += 4) {
      const batch = PLANTS.slice(i, i + 4);
      const res = await Promise.all(batch.map(async ([id, check, what, mk]) => {
        const src = mk(SRC);
        const changed = Object.keys(src).some(k => src[k] !== SRC[k]);
        if (!changed) return [id, check, what, false, 'the plant did not change any file'];
        const RP = await run(browser, src);
        const CP = checks(RP, id);
        return [id, check, what, CP[check] === false, CP];
      }));
      res.forEach(([id, check, what, caught, d]) => T(id + ' PLANTED: ' + what + ' — ' + check + ' must go red', caught, d));
    }
  }
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
