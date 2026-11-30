#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// NOTES ON THE ITEM PAGE FOLLOWS "EDIT FIELDS" — 2026-11-29 (notesondetails)
// (real Chromium, REAL app-collection.js + the config file)
//
// Customer Tony (Cyg Van): "the notes field disappeared. not displayed in item
// detail, not on the make active (edit fields) list." Nothing was broken — the
// Notes box showed only when a copy had a note and was never on Edit fields.
// [stated] Brad 2026-11-29 18:25 CT "Yes" to PLAN_2026-11-29_NOTES_ON_DETAILS.md.
//
//   N1  the Edit fields list has a Notes line
//   N2  no choice saved: the old card — a note shows, no note = no box
//   N3  a choice saved BEFORE this release (no "notes", no "-notes"): a note
//       still shows (nobody's notes vanish the day it ships)
//   N4  …and its Notes line starts TICKED, so Done without a change keeps it
//   N5  ticked + empty: a dash and "Add a note", which opens Update Info
//       (the edit panel) for THIS copy
//   N6  ticked + filled: the note shows, escaped (no markup gets through)
//   N7  unticked: the box is gone, the note is still on the copy, the choice
//       holds the "off" mark; ticking again brings it back
//   N8  Update Info always has a Notes box (the place "Add a note" leads)
//   N9  a Want page keeps its own rule (never reads the Edit fields choice)
//   P   PLANTED — eight broken copies of app-collection.js, each must turn a check red
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  notes_on_details_tests needs playwright and it is not installed.'); process.exit(1); }
const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'app');
const COLL = fs.readFileSync(path.join(APP, 'app-collection.js'), 'utf8');

let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail).slice(0, 700))); cond ? pass++ : fail++; }
const KEY = 'lv_detail_fields_v1';

async function open(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 900 } });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url(), base = u.split('?')[0];
    if (!u.startsWith('file://')) return r.abort();
    if (o.coll && base.endsWith('/app/app-collection.js')) return r.fulfill({ body: o.coll, contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(900);
  await pg.evaluate((pre) => {
    try { _aiUsageMarkSeen(); } catch (e) {}
    try { localStorage.clear(); } catch (e) {}
    if (pre) localStorage.setItem('lv_detail_fields_v1', pre);   // a choice saved before this release
    window.rrPrefsQueuePush = function () {};
    state.masterData = [
      { itemNum: '10-2204', variation: '', itemType: 'Stock Car', description: 'Blue 4020 Stock Car', _era: 'mth_std', _tab: 'MTH Standard' },
      { itemNum: '10-2205', variation: '', itemType: 'Box Car', description: 'Red Box Car', _era: 'mth_std', _tab: 'MTH Standard' }];
    try { _rebuildMasterIndex(); } catch (e) {}
    state.personalData = {
      I1: { inventoryId: 'I1', itemNum: '10-2204', variation: '', owned: true, condition: '7', userEstWorth: '125', notes: 'Bought at York <b>bold</b>', row: 3 },
      I2: { inventoryId: 'I2', itemNum: '10-2205', variation: '', owned: true, condition: '8', userEstWorth: '90', notes: '', row: 4 } };
    document.getElementById('auth-screen').style.display = 'none'; document.getElementById('app').classList.add('active');
  }, o.pre || null);
  return { pg, ctx, errs };
}
// The item page's Notes box: { shown, text, html, link }.
const notesBox = (pg, idx, inv, opts) => pg.evaluate(async ([idx, inv, opts]) => {
  const S = ms => new Promise(r => setTimeout(r, ms));
  showItemDetailPage(idx, inv, opts || undefined); await S(200);
  const root = document.getElementById('item-detail-content');
  const lab = root && [...root.querySelectorAll('div')].find(d => d.children.length === 0 && d.textContent.trim() === 'Notes' && /margin-bottom:\s*0\.3rem/.test(d.getAttribute('style') || ''));
  if (!lab) return { shown: false };
  const body = lab.nextElementSibling;
  const a = body && body.querySelector('a');
  return { shown: true, text: body ? body.textContent.trim() : '', html: body ? body.innerHTML : '', link: a ? a.textContent.trim() : '' };
}, [idx, inv, opts || null]);
// Open Edit fields, set the Notes tick (true/false) or leave all as they are (null), press Done.
const pick = (pg, notes) => pg.evaluate(async (notes) => {
  const S = ms => new Promise(r => setTimeout(r, ms));
  _rrDetailFieldsPicker(); await S(50);
  const rows = [...document.querySelectorAll('#df-list .df-row')];
  const nrow = rows.find(r => r.dataset.field === 'notes');
  const before = nrow ? nrow.querySelector('input').checked : null;
  if (nrow && notes !== null) nrow.querySelector('input').checked = notes;
  _rrDetailFieldsApply(); await S(250);
  return { listed: !!nrow, label: nrow ? nrow.textContent.trim() : '', before, saved: localStorage.getItem('lv_detail_fields_v1') };
}, notes);

async function run(browser, coll) {
  const R = {};
  // default card
  let r = await open(browser, { coll });
  R.n2a = await notesBox(r.pg, 0, 'I1');
  R.n2b = await notesBox(r.pg, 1, 'I2');
  // N1 + N5: tick Notes on an empty copy
  await r.pg.evaluate(async () => { showItemDetailPage(1, 'I2'); await new Promise(x => setTimeout(x, 200)); });
  R.n5pick = await pick(r.pg, true);
  R.n5 = await notesBox(r.pg, 1, 'I2');
  R.n5open = await r.pg.evaluate(async () => {
    window.__panel = null;
    window.showItemPanel = function (i, k, m) { window.__panel = [i, k, m]; };
    const root = document.getElementById('item-detail-content');
    const a = [...root.querySelectorAll('a')].find(x => x.textContent.trim() === 'Add a note');
    if (a) a.click();
    await new Promise(x => setTimeout(x, 100));
    return window.__panel;
  });
  R.n6 = await notesBox(r.pg, 0, 'I1');
  // N7: untick
  await r.pg.evaluate(async () => { showItemDetailPage(0, 'I1'); await new Promise(x => setTimeout(x, 200)); });
  R.n7pick = await pick(r.pg, false);
  R.n7 = await notesBox(r.pg, 0, 'I1');
  R.n7keep = await r.pg.evaluate(() => state.personalData.I1.notes);
  // N9: a Want page keeps its own rule even while the saved choice says "-notes"
  R.n9 = await notesBox(r.pg, 0, null, { wantMode: true, wantEntry: { itemNum: '10-2204', variation: '', notes: 'Want one with box', priority: 'High' } });
  R.n7back = await pick(r.pg, true);
  R.n7again = await notesBox(r.pg, 0, 'I1');
  R.errs1 = r.errs.slice();
  await r.ctx.close();
  // N3 / N4: an old saved choice
  r = await open(browser, { coll, pre: JSON.stringify(['condition', 'estWorth']) });
  R.n3 = await notesBox(r.pg, 0, 'I1');
  R.n4pick = await pick(r.pg, null);
  R.n4 = await notesBox(r.pg, 0, 'I1');
  R.errs2 = r.errs.slice();
  await r.ctx.close();
  return R;
}
function judge(R) {
  return {
    N1: R.n5pick.listed && R.n5pick.label.replace('☰', '').trim() === 'Notes',
    N2: R.n2a.shown && R.n2a.text.indexOf('Bought at York') === 0 && !R.n2b.shown,
    N3: R.n3.shown && R.n3.text.indexOf('Bought at York') === 0,
    N4: R.n4pick.before === true && R.n4.shown && /"notes"/.test(R.n4pick.saved || ''),
    N5: R.n5.shown && R.n5.link === 'Add a note' && /^—/.test(R.n5.text) && Array.isArray(R.n5open) && R.n5open[2] === 'edit' && R.n5open[1] === 'I2',
    N6: R.n6.shown && R.n6.text === 'Bought at York <b>bold</b>' && !/<b>/.test(R.n6.html),
    N9: R.n9.shown && R.n9.text === 'Want one with box' && !R.n9.link,
    N7: !R.n7.shown && R.n7keep === 'Bought at York <b>bold</b>' && /"-notes"/.test(R.n7pick.saved || '') && R.n7again.shown,
  };
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});

  const R = await run(browser, null);
  const J = judge(R);
  T('N1 the Edit fields list has a Notes line', J.N1, R.n5pick);
  T('N2 no choice saved: the old card — a note shows, no note = no box', J.N2, [R.n2a, R.n2b]);
  T('N3 a choice saved before this release still shows the note', J.N3, R.n3);
  T('N4 …and its Notes line starts ticked; Done without a change keeps the note', J.N4, [R.n4pick, R.n4]);
  T('N5 ticked + empty: a dash and "Add a note", which opens Update Info for THIS copy', J.N5, [R.n5, R.n5open]);
  T('N6 ticked + filled: the note shows, escaped', J.N6, R.n6);
  T('N7 unticked: box gone, note kept, "off" mark saved; ticking again brings it back', J.N7, [R.n7, R.n7keep, R.n7pick, R.n7again]);
  T('N9 a Want page keeps its own Notes rule (shown, no "Add a note") even when Notes is unticked', J.N9, R.n9);
  T('N0 no page errors', !R.errs1.length && !R.errs2.length, [R.errs1, R.errs2]);
  // N8 — Update Info's Notes box has no condition (it is always there)
  T('N8 Update Info always has a Notes box', /\{\s*label:\s*'Notes',\s*key:\s*'notes',\s*val:\s*pd\.notes \|\| '—',\s*type:\s*'textarea'\s*\}/.test(COLL));

  // ── PLANTED offenders ───────────────────────────────────────────────────
  const plants = [
    ['P1 Notes left off the Edit fields list → N1', 'N1',
      "if (!_wantMode) window._rrDetailFieldDefs.push({ id: _rrNotesCfg().id, label: _rrNotesCfg().label });", ''],
    ['P2 an old choice read as "unticked" → N3', 'N3',
      "  if (cfg.indexOf(N.id) >= 0) return 'always';\n  return 'filled';", "  if (cfg.indexOf(N.id) >= 0) return 'always';\n  return 'hidden';"],
    ['P3 untick not written as the off mark → N7', 'N7',
      "if (out.length && list.querySelector('.df-row[data-field=\"' + N.id + '\"]') && out.indexOf(N.id) < 0) out.push(N.off);", ''],
    ['P4 ticked + empty draws nothing → N5', 'N5',
      "(_ntHas || (_ntMode === 'always' && pd))", '(_ntHas)'],
    ['P5 the note written raw (not escaped) → N6', 'N6',
      '${rrEsc(pd && pd.notes ? pd.notes : _wmNotes)}', '${pd && pd.notes ? pd.notes : _wmNotes}'],
    ['P6 an old choice\'s Notes line starts unticked → N4', 'N4',
      "  if (rrNotesMode(cfg) === 'filled') chosen.push(_rrNotesCfg().id);", ''],
    ['P7 a Want page reads the Edit fields choice → N9', 'N9',
      "var _ntMode = _wantMode ? 'filled' : rrNotesMode(_dfCfg);", 'var _ntMode = rrNotesMode(_dfCfg);'],
    ['P8 no saved choice read as "ticked" (every empty copy shows a box) → N2', 'N2',
      "  if (!Array.isArray(cfg) || !cfg.length) return 'filled';", "  if (!Array.isArray(cfg) || !cfg.length) return 'always';"],
  ];
  // The planted copies run side by side, four at a time (each in its own browser windows),
  // so the suite stays well inside run-all's time limit under load.
  for (let i = 0; i < plants.length; i += 4) {
    const batch = plants.slice(i, i + 4);
    const res = await Promise.all(batch.map(([name, key, from, to]) =>
      COLL.split(from).length !== 2 ? Promise.resolve(null) : run(browser, COLL.replace(from, to))));
    batch.forEach(([name, key, from], j) => {
      if (!res[j]) { T(name + ' (the line to break was not found exactly once)', false, from); return; }
      const PJ = judge(res[j]);
      T(name, PJ[key] === false, PJ);
    });
  }
  await browser.close();
  console.log(fail ? `${pass} passed, ${fail} FAILED` : `ALL PASS  —  ${pass} passed, 0 failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
