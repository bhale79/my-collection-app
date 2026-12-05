#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// PAUL'S DISPLAY FIXES — pauldisplay, 2026-11-28   (real Chromium, the REAL
// app: browse.js + app.css draw My Collection; Update Info on a stand-in Sheets)
//
// PLAN_2026-11-28_PAUL_DISPLAY_FIXES.md ([stated] Brad 18:55 CT "write the plan",
// 18:57 CT "yes" to building it). Customer Paul Harris, his screenshot of three
// Walthers GTW boxcars (40813 "Walthers", 40814 + 40816 "Walthers Mainline"):
// "Why is the first record shorter in height than the other two? … The Type is
// recorded as Freight Car and the Sub Type is Boxcar. Why does the display
// appear to list both as Boxcar? … would it be desirable and/or possible to
// place the fields one after the other in the 'Update Info' screen?"
//
// M  the maker pill in My Collection's table wraps BETWEEN WORDS only: his
//    three rows the same height; "Walthers" one line, "Walthers Mainline" two;
//    no real maker split inside a word, none cut; a long word widens its pill,
//    letters at normal size (RR_MFR_PILL); a made-up 24-letter name keeps every
//    letter; pills outside that table unchanged (one line, normal size)
// T  the Type cell: the grey Sub Type line only when it adds something to the
//    type group ("Boxcar" under "Boxcar" is not printed; "Repaint" is), and
//    never while the Sub Type column is on screen (that column shows it)
// U  Update Info: Sub Type is ONE box right under Type (hand-entered) / right
//    after the Catalog entry line (catalog item) when Track Sub Types is on,
//    with the saved list; Save writes only that column; switch off + a saved
//    value on a hand item → once (it used to be drawn twice); switch off on a
//    catalog item with none → no box
// P  planted offenders — each one turns a named check above red
// ═══════════════════════════════════════════════════════════════════════════
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  paul_display_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + String(JSON.stringify(detail)).slice(0, 900))); cond ? pass++ : fail++; }

function plant(file, from, to) {
  const s = fs.readFileSync(path.join(APP, file), 'utf8');
  if (s.split(from).length !== 2) throw new Error('planted ' + file + ': the anchor moved (' + from.slice(0, 60) + '); update this test');
  return { file: file, body: s.replace(from, to) };
}
const PLANTS = {
  // the v0.9.1993 rule back: a pill may break anywhere (Paul's "WALTHE / R'S")
  breakAnywhere: () => plant('browse.js', "word-break:normal;overflow-wrap:normal;text-align:center}", "word-break:normal;overflow-wrap:anywhere;text-align:center}"),
  // a long word no longer widens the pill
  noWiden: () => plant('browse.js', "max-width:5.5rem;min-width:min-content;word-break:normal;", "max-width:5.5rem;word-break:normal;"),
  // the grey Sub Type line printed every time (the repeat back)
  repeatSub: () => plant('browse.js', "(typeof rrSubTypeAddsToGroup !== 'function' || rrSubTypeAddsToGroup(pd.subType, _typeLabel))", "true"),
  // Reefer off the bucket list / its word rule gone (the v2172 reading)
  noReeferBucket: () => plant('type-groups.js', "    { id: 'Reefer',               label: 'Reefer',       onTrack: true },\n", ''),
  noReeferRule: () => plant('type-groups.js', "      if (/\\breefers?\\b|refrigerator|refrigerated|express reefer|meat reefer/i.test(hay)) return 'Reefer';\n", ''),
  // the Office's description reader / the import / the parts-diagram kinds without Reefer
  noOfficeWord: () => plant('config.js', "  ['Reefer', /\\b(?:reefers?|refrigerator(?:\\s?car)?|refrigerated|express reefer|meat reefer)\\b/i],", ''),
  noImportWord: () => plant('import-core.js', "  [/\\breefers?\\b|refrigerat/i, 'Reefer'],", ''),
  // "Tank" vs "Tank Car": only the short label compared (review 2026-11-28)
  labelOnly: () => plant('type-groups.js', "    TYPE_BUCKETS.forEach(function (b) { if (k(b.label) === same[0] || k(b.id) === same[0]) { same.push(k(b.label)); same.push(k(b.id)); } });\n", ''),
  // the grey line printed even while the Sub Type column is on screen
  subColRepeat: () => plant('browse.js', "(pd && pd.subType && !_subColShown && ", "(pd && pd.subType && "),
  // the user-field loop drawing Sub Type a second time
  loopTwice: () => plant('app-collection.js', "      if (f.key === 'subType') return false;   // 2026-11-28 pauldisplay: drawn once, under Type (above)\n", ""),
  // the old placement: the box under Type only while the switch is off
  oldPlace: () => plant('app-collection.js', "when: function () { return _stUser || _handNow(); } }];", "when: function () { return !_rrSubTypeIsUserField() && _handNow(); } }];"),
};

const PAUL_COLS = ['roadName', 'roadNumber', 'photo', 'type', 'desc', 'paid', 'added', 'subType'];
const REAL_MAKERS = ['Walthers', 'Walthers Mainline', 'American Flyer', 'InterMountain', 'Northeastern Scale Models',
  'T-Reproductions', 'Lionel Corporation Tinplate', 'MDC Roundhouse', 'Right-of-Way Industries', 'Lionel', 'MTH', 'Atlas O'];
const MADE_UP = 'Supercalifragilisticexpi';
const isMadeUp = x => String(x.maker).toLowerCase() === MADE_UP.toLowerCase();

async function page(browser, planted, W) {
  const ctx = await browser.newContext({ viewport: { width: W || 1536, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('lv_welcome_seen', '1'); localStorage.setItem('lv_onboarded', '1'); } catch (e) {} });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    const bare = u.split('?')[0];
    if (planted && bare.endsWith('/app/' + planted.file)) return r.fulfill({ body: planted.body, contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(900);
  return { ctx, pg, errs };
}

// draw My Collection with these hand-entered copies; say what every pill and Type cell looks like
async function table(browser, planted, W, cars, cols, subOff) {
  const { ctx, pg, errs } = await page(browser, planted, W);
  const out = await pg.evaluate(async ([cars, cols, subOff]) => {
    const S = ms => new Promise(r => setTimeout(r, ms));
    if (cols) { try { rrTableSave('collection', cols); } catch (e) {} }
    // Track Sub Types on brings the Sub Type column with it (v1585 auto-join) — off when a check needs no column
    try { _prefSet('lv_subtype_enabled', subOff ? 'false' : 'true'); } catch (e) {}
    state.masterData = []; try { _rebuildMasterIndex(); } catch (e) {}
    state.personalData = {};
    cars.forEach((c, i) => { state.personalData['I' + i] = { inventoryId: String(i + 1), row: i + 3, itemNum: c.num, variation: '', owned: true, condition: '8', dateAdded: '2026-11-28', era: 'Manual',
      manufacturer: c.mfr, itemType: c.type || 'Freight Car', subType: c.sub == null ? 'Boxcar' : c.sub, description: '40’ Rebuilt Steel Boxcar', gauge: 'HO',
      roadName: 'GTW/Grand Trunk Western', roadNumber: '4603' + (10 + i), priceItem: '25', photoItem: 'x' }; });
    document.getElementById('auth-screen').style.display = 'none'; document.getElementById('app').classList.add('active');
    showPage('browse'); state.filters.owned = true; try { filterOwned(); } catch (e) {}
    await S(700); try { _renderCollectionHeader(); } catch (e) {} renderBrowse(); await S(900);
    const rows = [];
    document.querySelectorAll('#browse-tbody tr').forEach(tr => {
      const b = tr.querySelector('td[data-col="mfr"] .mfr-badge'); if (!b) return;
      const tn = b.firstChild, txt = tn.textContent, lines = []; let cur = '', top = null;
      for (let i = 0; i < txt.length; i++) {
        const r = document.createRange(); r.setStart(tn, i); r.setEnd(tn, i + 1);
        const rc = r.getClientRects()[0]; if (!rc || rc.width === 0) { cur += txt[i]; continue; }
        if (top === null) top = rc.top;
        if (rc.top > top + 2) { lines.push(cur); cur = ''; top = rc.top; }
        cur += txt[i];
      }
      lines.push(cur);
      let split = false;
      for (let i = 0; i < lines.length - 1; i++) if (/[A-Za-z0-9']$/.test(lines[i]) && /^[A-Za-z0-9']/.test(lines[i + 1])) split = true;
      const td = b.closest('td');
      const typeTd = tr.querySelector('td[data-col="type"]'), subTd = tr.querySelector('td[data-col="subType"]');
      rows.push({ maker: txt, lines: lines.map(l => l.trim()), split, cut: b.scrollWidth > b.clientWidth + 1 || td.scrollWidth > td.clientWidth + 1,
        font: parseFloat(getComputedStyle(b).fontSize), h: Math.round(tr.getBoundingClientRect().height),
        type: typeTd ? typeTd.innerText.split('\n').map(s => s.trim()).filter(Boolean) : null, subCol: subTd ? subTd.textContent.trim() : null });
    });
    // a pill OUTSIDE My Collection's table (a plain table, as For Sale / Sold draw it)
    const host = document.createElement('table'); host.className = 'item-table'; host.innerHTML = '<tbody><tr>' + _mfrBadge({ manufacturer: 'InterMountain' }) + '</tr></tbody>';
    document.body.appendChild(host);
    const ob = host.querySelector('.mfr-badge');
    const other = { font: parseFloat(getComputedStyle(ob).fontSize), ws: getComputedStyle(ob).whiteSpace };
    host.remove();
    return { rows, other, fit: { short: rrMfrPillSplit('Walthers Mainline'), long: rrMfrPillSplit('InterMountain'), dash: rrMfrPillSplit('Bachmann-Williams-Spectrum'), huge: rrMfrPillSplit('Supercalifragilisticexpi'), cfg: RR_MFR_PILL } };
  }, [cars, cols, !!subOff]);
  await ctx.close();
  return { out, errs };
}

const PAUL = [{ num: '40813', mfr: 'Walthers' }, { num: '40814', mfr: 'Walthers Mainline' }, { num: '40816', mfr: 'Walthers Mainline' }];
const MANY = REAL_MAKERS.concat([MADE_UP]).map((m, i) => ({ num: String(50000 + i), mfr: m }));

// ── Update Info world (stand-in Sheets, from scale_unlink_tests) ────────────
async function boot(browser, planted, switchOn) {
  const { ctx, pg, errs } = await page(browser, planted, 1300);
  await pg.evaluate((switchOn) => {
    const MPC = 'Lionel MPC-Modern';
    const mk = (n, id, v, x) => Object.assign({ itemNum: n, variation: v, itemType: 'Boxcar', description: 'PRR 40-foot boxcar', varDesc: '', _era: 'mpc', _tab: MPC, rowId: id,
      yearProd: '2010', roadName: 'Pennsylvania', manufacturer: 'Lionel', gauge: 'O Gauge', refLink: '' }, x || {});
    state.masterData = [mk('9001', 'LIONLIONLI', '1', { varDesc: 'brown body' }), mk('9001', 'LION2LION2', '2', { varDesc: 'red body' })];
    _rebuildMasterIndex();
    state.masterByItemAll = state.masterByItem; state.masterAllRows = state.masterData.slice(); state.masterByRowIdAll = state.masterByRowId;
    window._allIdxComplete = true;
    state.personalSheetId = 'SID'; window.accessToken = 'tok'; try { accessToken = 'tok'; } catch (e) {}
    const pd = (n, inv, row, x) => Object.assign({ owned: true, itemNum: n, variation: '', inventoryId: inv, row: row }, x || {});
    state.personalData = {
      c: pd('9001', '301', 3, { era: 'mpc', manufacturer: 'Lionel', variation: '1', masterRowId: 'LIONLIONLI', masterKey: 'mpc|9001|1', itemType: 'Boxcar', condition: '8' }),
      h: pd('40813', '401', 4, { era: 'Manual', manufacturer: 'Walthers', itemType: 'Freight Car', subType: 'Boxcar', description: '40’ Rebuilt Steel Boxcar', gauge: 'HO', condition: '8' }),
    };
    state.soldData = {}; state.wantData = {}; state.upgradeData = {}; state.isData = {}; state.partsData = {}; state.forSaleData = {};
    rrSaveSubTypes(['Boxcar', 'Operating']);
    _prefSet('lv_subtype_enabled', switchOn ? 'true' : 'false');
    const T = window.__tabs = { 'My Collection': {} };
    Object.values(state.personalData).forEach(p => { T['My Collection'][p.row] = rrRecordRow(p); });
    window.__before = JSON.parse(JSON.stringify(T));
    window.__puts = [];
    const colIdx = L => { let n = 0; for (const ch of String(L)) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
    const parse = r => { const m = /^'?(.+?)'?!([A-Z]+)(\d+)(?::([A-Z]+)(\d+)?)?$/.exec(r);
      return m ? { tab: m[1], c0: colIdx(m[2]), row: Number(m[3]), c1: m[4] ? colIdx(m[4]) : colIdx(m[2]), column: !!(m[4] && !m[5]) } : null; };
    window.fetch = async function (url, opts) {
      const u = String(url); const method = (opts && opts.method) || 'GET';
      const ok = b => ({ ok: true, status: 200, json: async () => b, text: async () => JSON.stringify(b) });
      if (/:(append|batchGet|batchUpdate|clear)\b/.test(u)) return ok({});
      const m = /\/values\/([^?]+)(\?|$)/.exec(u);
      if (m && method === 'GET') {
        const p = parse(decodeURIComponent(m[1])); if (!p || !T[p.tab]) return ok({ values: [] });
        if (p.column) { const last = Math.max(p.row, ...Object.keys(T[p.tab]).map(Number)); const v = [];
          for (let i = p.row; i <= last; i++) v.push([(T[p.tab][i] || [])[p.c0] == null ? '' : (T[p.tab][i] || [])[p.c0]]); return ok({ values: v }); }
        return ok({ values: [(T[p.tab][p.row] || []).slice(p.c0, p.c1 + 1)] });
      }
      if (m && method === 'PUT') {
        const r = decodeURIComponent(m[1]); const body = JSON.parse(opts.body); const p = parse(r);
        window.__puts.push(r);
        if (p && T[p.tab]) { const cur = T[p.tab][p.row] = T[p.tab][p.row] || []; (body.values[0] || []).forEach((v, k) => { cur[p.c0 + k] = v; }); }
        return ok({ updatedCells: 1 });
      }
      return ok({});
    };
    window.driveRequest = async function () { return {}; };
    window.showToast = function () {};
  }, !!switchOn);
  return { ctx, pg, errs };
}
const OPEN = (pg, key) => pg.evaluate((key) => {
  const p = state.personalData[key];
  const idx = p.era === 'Manual' ? -1 : state.masterData.findIndex(m => m.itemNum === p.itemNum);
  showItemPanel(idx, key, 'edit');
  const ov = document.getElementById('item-panel-overlay');
  return Array.from(ov.querySelectorAll('#item-panel-fields-container > div')).map(d => (d.firstChild || {}).textContent || '');
}, key);
const TYPE_SUB = (pg, value) => pg.evaluate((value) => {
  const ov = document.getElementById('item-panel-overlay');
  const find = () => Array.from(ov.querySelectorAll('#item-panel-fields-container > div')).find(d => ((d.firstChild || {}).textContent || '') === 'Sub Type');
  const r = find(); if (!r) return { found: false };
  const pen = Array.from(r.querySelectorAll('button')).find(b => b.title === 'Edit'); if (!pen) return { found: true, pen: false };
  pen.click();
  const inp = document.getElementById('panel-inp-subType');
  const dl = inp && inp.getAttribute('list') ? Array.from((document.getElementById(inp.getAttribute('list')) || { options: [] }).options).map(o => o.value) : [];
  if (inp && value != null) { inp.value = value; Array.from(find().querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Done').click(); }
  return { found: true, pen: true, list: dl };
}, value);
const SAVE = (pg) => pg.evaluate(async () => {
  const ov = document.getElementById('item-panel-overlay');
  Array.from(ov.querySelectorAll('button')).find(b => /Save All Changes/.test(b.textContent)).click();
  for (let i = 0; i < 60 && document.getElementById('item-panel-overlay'); i++) await new Promise(r => setTimeout(r, 100));
  await new Promise(r => setTimeout(r, 400));
  const F = PERSONAL_FIELD_INDEX, Tb = window.__tabs['My Collection'], B = window.__before['My Collection'];
  const names = {}; Object.keys(F).forEach(k => { names[F[k]] = k; });
  const bare = v => String(v == null ? '' : v).replace(/^'/, '');
  const ch = n => { const a = (B[n] || []).map(bare), b = (Tb[n] || []).map(bare), o = []; for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] || '') !== (b[i] || '')) o.push(names[i] || 'col' + i); return o; };
  return { closed: !document.getElementById('item-panel-overlay'), chH: ch(4), chC: ch(3), subH: bare((Tb[4] || [])[F.subType]), subC: bare((Tb[3] || [])[F.subType]) };
});

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});

  console.log('\n== M · the maker pill ==');
  for (const W of [1536, 1366]) {
    const { out, errs } = await table(browser, null, W, PAUL, PAUL_COLS);
    const r = out.rows;
    T('M1 (' + W + ') his three boxcars: all three rows the same height', r.length === 3 && Math.max(...r.map(x => x.h)) - Math.min(...r.map(x => x.h)) <= 2, r.map(x => [x.maker, x.h, x.lines]));
    T('M2 (' + W + ') "Walthers" on ONE line, "Walthers Mainline" on TWO (walthers / mainline)',
      r.length === 3 && r[0].lines.length === 1 && r[1].lines.join('|').toLowerCase() === 'walthers|mainline' && r[2].lines.join('|').toLowerCase() === 'walthers|mainline', r.map(x => x.lines));
    T('M0 (' + W + ') no script error', errs.length === 0, errs);
  }
  {
    const { out, errs } = await table(browser, null, 1536, MANY, null);
    const real = out.rows.filter(x => !isMadeUp(x));
    T('M3 no real maker is split inside a word (INTERMOUNTAIN, NORTHEASTERN, T-REPRODUCTIONS, …)', real.length === REAL_MAKERS.length && real.every(x => !x.split), real.filter(x => x.split).map(x => x.lines));
    T('M4 no real maker is cut — every letter on screen', real.every(x => !x.cut), real.filter(x => x.cut).map(x => [x.maker, x.font]));
    const im = real.find(x => /intermountain/i.test(x.maker)), wm = real.find(x => /^walthers mainline$/i.test(x.maker));
    T('M5 a long word keeps NORMAL-size letters and widens its pill instead (InterMountain: one line, same letter size as Walthers Mainline) — [stated] Brad "yes widen"',
      im && wm && Math.abs(im.font - wm.font) < 0.05 && Math.abs(wm.font - out.fit.cfg.baseRem * 16) < 0.2 && im.lines.length === 1, { im: im && [im.font, im.lines], wm: wm && wm.font });
    const mu = out.rows.find(isMadeUp);
    T('M6 a made-up 24-letter maker keeps every letter (it may break — the one way left)', mu && !mu.cut, mu);
    T('M7 the limit comes from ONE place (RR_MFR_PILL.wholeWordLetters): real makers and dashed names stay whole; only a made-up 24-letter word may break',
      out.fit.short === false && out.fit.long === false && out.fit.dash === false && out.fit.huge === true && out.fit.cfg.wholeWordLetters >= 13, out.fit);
    T('M8 a pill outside My Collection\'s table is unchanged: one line, normal size', out.other.ws === 'nowrap' && Math.abs(out.other.font - out.fit.cfg.baseRem * 16) < 0.2, out.other);
    T('M0 no script error (many makers)', errs.length === 0, errs);
  }

  console.log('\n== T · the Type cell ==');
  {
    const cars = [{ num: '40813', mfr: 'Walthers' }, { num: '40817', mfr: 'Walthers', sub: 'Box Car' }, { num: '40818', mfr: 'Walthers', sub: 'Repaint' }, { num: '40819', mfr: 'Walthers', sub: '' }, { num: '40821', mfr: 'Walthers', sub: 'Tank Car', type: 'Freight Car' }];
    const NO_SUB_COL = PAUL_COLS.filter(c => c !== 'subType');
    const { out, errs } = await table(browser, null, 1536, cars, NO_SUB_COL, true);
    const r = out.rows;
    T('T1 Type "Freight Car" + Sub Type "Boxcar": the cell says Boxcar ONCE', r[0] && JSON.stringify(r[0].type) === '["Boxcar"]', r[0] && r[0].type);
    T('T2 Sub Type "Box Car" (space, capitals) counts as the same word: once', r[1] && JSON.stringify(r[1].type) === '["Boxcar"]', r[1] && r[1].type);
    T('T3 Sub Type "Repaint" adds something: both lines (Boxcar / Repaint)', r[2] && JSON.stringify(r[2].type) === '["Boxcar","Repaint"]', r[2] && r[2].type);
    T('T4 no Sub Type: the group alone', r[3] && JSON.stringify(r[3].type) === '["Boxcar"]', r[3] && r[3].type);
    T('T7 Sub Type "Tank Car" under the group "Tank" is the same thing (label or full name): once', r[4] && JSON.stringify(r[4].type) === '["Tank"]', r[4] && r[4].type);
    T('T0 no script error', errs.length === 0, errs);
    // his own layout: the Sub Type column on screen — the grey line never repeats it ([stated] Brad 19:44 CT "yes")
    const w = await table(browser, null, 1536, cars, PAUL_COLS);
    const q = w.out.rows;
    T('T5 the Sub Type column shows his word ("Boxcar", "Repaint")', q[0] && q[0].subCol === 'Boxcar' && q[2] && q[2].subCol === 'Repaint', q.map(x => x.subCol));
    T('T6 with the Sub Type column on screen the Type cell is the group alone — no grey "Repaint" repeating the column', q[2] && JSON.stringify(q[2].type) === '["Boxcar"]' && q.every(x => x.type && x.type.length === 1), q.map(x => x.type));
  }

  console.log('\n== U · Update Info: Sub Type under Type ==');
  {
    const { ctx, pg, errs } = await boot(browser, null, true);
    const L = await OPEN(pg, 'h');
    T('U1 switch ON, hand-entered item: "Sub Type" is the very next field after "Type"', L.indexOf('Type') >= 0 && L[L.indexOf('Type') + 1] === 'Sub Type', L);
    T('U2 …and it appears ONCE', L.filter(x => x === 'Sub Type').length === 1, L);
    const e = await TYPE_SUB(pg, 'Operating');
    T('U3 it offers the saved Sub Types list', e.pen && JSON.stringify(e.list) === JSON.stringify(['Boxcar', 'Operating']), e);
    const s = await SAVE(pg);
    T('U4 Save writes "Operating" into Sub Type — and ONLY that column, only on that row', s.closed && s.subH === 'Operating' && JSON.stringify(s.chH) === '["subType"]' && s.chC.length === 0, s);
    T('U0 no script error', errs.length === 0, errs);
    await ctx.close();
  }
  {
    const { ctx, pg } = await boot(browser, null, true);
    const L = await OPEN(pg, 'c');
    const at = L.indexOf('Catalog entry');
    T('U5 switch ON, catalog item: "Sub Type" right after the Catalog entry line, once', at >= 0 && L[at + 1] === 'Sub Type' && L.filter(x => x === 'Sub Type').length === 1, L);
    await ctx.close();
  }
  {
    const { ctx, pg } = await boot(browser, null, false);
    const L = await OPEN(pg, 'h');
    T('U6 switch OFF, hand-entered item with a saved Sub Type: under Type, ONCE (it was drawn twice)', L[L.indexOf('Type') + 1] === 'Sub Type' && L.filter(x => x === 'Sub Type').length === 1, L);
    await ctx.close();
  }
  {
    const { ctx, pg } = await boot(browser, null, false);
    const L = await OPEN(pg, 'c');
    T('U7 switch OFF, catalog item with no Sub Type: no Sub Type box (as before)', L.indexOf('Sub Type') < 0, L);
    await ctx.close();
  }

  console.log('\n== R · Reefer is its own type group ([stated] Brad 19:49 CT "yes") ==');
  const REEFER_WORLD = async (planted) => {
    const { ctx, pg, errs } = await page(browser, planted, 1300);
    const r = await pg.evaluate(() => {
      const B = (x) => getTypeBucket(Object.assign({ itemNum: '40900' }, x));
      const labels = TYPE_BUCKETS.map(b => b.label);
      const rf = TYPE_BUCKETS.filter(b => b.id === 'Reefer')[0] || null;
      const grp = (RR_COLL_GROUPS.filter(g => g[0] === 'Freight')[0] || [null, []])[1];
      return {
        bucket: rf, count: TYPE_BUCKETS.length,
        alpha: labels.map(l => l.toLowerCase()).every((x, i, a) => i === 0 || a[i - 1] < x),
        reefers: [
          B({ itemType: 'Freight Car', subType: 'Reefer', description: '40’ Wood Reefer' }),      // Paul's own entry
          B({ itemType: 'Freight Car', description: 'Swift 40’ Refrigerator Car' }),
          B({ itemType: 'Rolling Stock', description: 'Express Reefer' }),
          B({ itemType: 'Reefer' }), B({ itemType: 'Refrigerator Car', description: 'Santa Fe refrigerator car' }),
          B({ itemType: 'Ice Car' }),
        ],
        boxcars: [
          B({ itemType: 'Freight Car', subType: 'Boxcar', description: '40’ Rebuilt Steel Boxcar' }),
          B({ itemType: 'Freight Car', description: 'GN Double Door Boxcar' }),
          B({ itemType: 'Boxcar' }), B({ itemType: 'Mint Car' }),
          B({ itemType: 'Freight Car', description: 'a car with no body word' }),            // the last-resort default stays Boxcar
        ],
        flatTrailer: B({ itemType: 'Freight Car', description: 'Flatcar with Reefer Trailer' }),
        label: getTypeBucketLabel({ itemType: 'Freight Car', subType: 'Reefer' }),
        icon: getBucketIcon({ itemType: 'Reefer' }),
        freightGroup: grp.indexOf('Reefer') >= 0,
        office: [rrTypeFromDescription('X1', 'NYC Historical Art Wood Sided Reefer'), rrTypeFromDescription('X2', 'GN 1937 AAR Double Door Boxcar')],
        imp: typeof rrImpTypeFromText === 'function' ? [rrImpTypeFromText('40ft Reefer, Pacific Fruit Express'), rrImpTypeFromText('PS-1 Boxcar')] : null,
      };
    });
    await ctx.close();
    return { r, errs };
  };
  {
    const { r, errs } = await REEFER_WORLD(null);
    T('R1 Reefer is a bucket: id and label "Reefer", on the track, in alphabetical order (28 buckets — Maintenance of Way joined 2026-12-04, Vehicle 2026-12-05)', r.bucket && r.bucket.label === 'Reefer' && r.bucket.onTrack === true && r.alpha && r.count === 28, { b: r.bucket, n: r.count, alpha: r.alpha });
    T('R2 reefers file as Reefer — Paul\'s "Freight Car" + Sub Type Reefer, refrigerator / express reefer words, the catalog\'s "Reefer" / "Refrigerator Car" / "Ice Car" types', r.reefers.every(x => x === 'Reefer'), r.reefers);
    T('R3 boxcars stay Boxcar, and a freight car with no body word still falls back to Boxcar', r.boxcars.every(x => x === 'Boxcar'), r.boxcars);
    T('R4 a flatcar carrying a reefer trailer is still a flatcar (the reefer rule sits after the flatcar rule)', r.flatTrailer === 'Flatcar', r.flatTrailer);
    T('R5 its label is "Reefer", its icon the freight one, and the dashboard counts it with Freight (RR_COLL_GROUPS)', r.label === 'Reefer' && r.icon === 'freight' && r.freightGroup, r);
    T('R6 the Office\'s description reader says Reefer for a reefer and still Boxcar for a boxcar', JSON.stringify(r.office) === '["Reefer","Boxcar"]', r.office);
    T('R7 the spreadsheet import reads "Reefer" too (and a boxcar is still a boxcar)', r.imp && r.imp[0] === 'Reefer' && r.imp[1] === 'Boxcar', r.imp);
    T('R0 no script error', errs.length === 0, errs);
  }
  {
    const { out } = await table(browser, null, 1536, [{ num: '40820', mfr: 'Walthers', sub: 'Reefer' }], PAUL_COLS.filter(c => c !== 'subType'), true);
    T('R8 his reefer in My Collection: the Type column says "Reefer", once', JSON.stringify(out.rows[0].type) === '["Reefer"]', out.rows[0].type);
  }
  const R9 = src => /'Reefer': 'car'/.test(src);
  const MAINT = fs.readFileSync(path.join(APP, 'maintenance.js'), 'utf8');
  T('R9 the parts-diagram kinds know a reefer is a car (maintenance.js)', R9(MAINT));
  T('P9 PLANTED maintenance.js without Reefer: R9 goes red', MAINT.split("'Reefer': 'car',").length === 2 && !R9(MAINT.replace(" 'Reefer': 'car',", '')));

  if (plantsOn()) {
  console.log('\n== P · planted offenders ==');
  {
    const { out } = await table(browser, PLANTS.breakAnywhere(), 1536, PAUL, PAUL_COLS);
    const r = out.rows;
    T('P1 PLANTED break-anywhere: his makers split inside a word / rows uneven again (M2 / M1 would go red)', Math.max(...r.map(x => x.h)) - Math.min(...r.map(x => x.h)) > 2 || r.some(x => x.split), r.map(x => [x.h, x.lines]));
  }
  {
    const { out } = await table(browser, PLANTS.noWiden(), 1536, MANY, null);
    T('P2 PLANTED no widening: a long real maker is cut (M4 would go red)', out.rows.filter(x => !isMadeUp(x)).some(x => x.cut), out.rows.map(x => [x.maker, x.cut]));
  }
  {
    const { out } = await table(browser, PLANTS.repeatSub(), 1536, [{ num: '40813', mfr: 'Walthers' }], PAUL_COLS.filter(c => c !== 'subType'), true);
    T('P3 PLANTED the grey line every time: "Boxcar / Boxcar" again (T1 would go red)', JSON.stringify(out.rows[0].type) === '["Boxcar","Boxcar"]', out.rows[0].type);
  }
  {
    const { out } = await table(browser, PLANTS.subColRepeat(), 1536, [{ num: '40818', mfr: 'Walthers', sub: 'Repaint' }], PAUL_COLS);
    T('P6 PLANTED the grey line beside the Sub Type column: "Boxcar / Repaint" + "Repaint" again (T6 would go red)', JSON.stringify(out.rows[0].type) === '["Boxcar","Repaint"]', out.rows[0].type);
  }
  {
    const { ctx, pg } = await boot(browser, PLANTS.loopTwice(), true);
    const L = await OPEN(pg, 'h');
    T('P4 PLANTED the loop draws it too: Sub Type twice (U2 would go red)', L.filter(x => x === 'Sub Type').length === 2, L);
    await ctx.close();
  }
  {
    const { ctx, pg } = await boot(browser, PLANTS.oldPlace(), true);
    const L = await OPEN(pg, 'h');
    T('P5 PLANTED the old placement: with the switch on Sub Type is NOT under Type (U1 would go red)', L[L.indexOf('Type') + 1] !== 'Sub Type', L);
    await ctx.close();
  }

  {
    const { r } = await REEFER_WORLD(PLANTS.noReeferBucket());
    T('P7 PLANTED Reefer taken off the bucket list: R1 goes red', !(r.bucket && r.count === 28), { b: r.bucket, n: r.count });
  }
  {
    const { r } = await REEFER_WORLD(PLANTS.noReeferRule());
    T('P8 PLANTED the reefer word rule removed: reefers fall back to Boxcar (R2 would go red)', r.reefers.some(x => x === 'Boxcar'), r.reefers);
  }

  {
    const { r } = await REEFER_WORLD(PLANTS.noOfficeWord());
    T('P10 PLANTED the Office reader without Reefer: a reefer description reads Boxcar again (R6 would go red)', r.office[0] !== 'Reefer', r.office);
  }
  {
    const { r } = await REEFER_WORLD(PLANTS.noImportWord());
    T('P11 PLANTED the import without Reefer: R7 would go red', !(r.imp && r.imp[0] === 'Reefer'), r.imp);
  }
  {
    const { out } = await table(browser, PLANTS.labelOnly(), 1536, [{ num: '40821', mfr: 'Walthers', sub: 'Tank Car' }], PAUL_COLS.filter(c => c !== 'subType'), true);
    T('P12 PLANTED only the short label compared: "Tank / Tank Car" again (T7 would go red)', JSON.stringify(out.rows[0].type) === '["Tank","Tank Car"]', out.rows[0].type);
  }

  } else plantsSkipped(11);   // 2026-11-29 gate: planted proofs run nightly (tests/lib/plants.js)
  await browser.close();
  console.log('\n' + (fail ? 'FAILED  —  ' : 'ALL PASS  —  ') + 'paul_display_tests: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
