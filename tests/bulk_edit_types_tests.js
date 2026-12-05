#!/usr/bin/env node
// ══════════════════════════════════════════════════════════════════════════
// BULK EDIT + TYPES AND PICK LISTS (bulkedittypes) — real Chromium, the REAL app
//
// PLAN_2026-12-04_TONY_BULK_EDIT_AND_TYPES.md (customer Tony's 2026-11-28 asks):
//   [stated] Brad 2026-12-04 21:50 CT Condition and Box Condition allowed in bulk;
//   22:04 CT "yes" to the rework (no built-in Prototype Builder column — every custom
//   column remembers its values; MOW a type choice, the catalog not re-typed);
//   22:06 CT both for everyone; 22:07 CT one release; 22:09 CT the hand-entry Type
//   list offers the specific types, grouped.
//
// Part 1 — bulk edit (bulk-tag.js; words + facts config.js RR_BULK_EDIT):
//   B1  the facts are offered; identity, sets, photos and money never are
//   B2  each fact gets its own box: a number, a Yes/No list, the grouped type list, a date
//   B3  a value is checked (Condition 11 refused, 8 accepted)
//   B4  Apply writes each item at the row that holds its Inventory ID NOW (one read)
//   B5  "leave those alone": a cell filled on another device meanwhile is not written over
//   B6  Scale / Type only on items not tied to a catalog entry (Update Info's rule), counted
//   B7  Undo finds each item by ID and puts back only cells still holding the bulk value
//   B8  a date read back as a day serial compares as the date
//   B9  Collection Tools has the "Edit Many Items" card and its button opens the tool
// Part 2 — types and pick lists:
//   T1  Maintenance of Way is a type ("MOW" too), under Freight; catalog words do not move
//   T2  the hand-entry list is the specific types under the Dashboard's groups; no "Freight Car"
//   T3  every hand-entry word files into its own type (a reefer is never a Boxcar)
//   T4  the importer reads MOW words; a work caboose stays a caboose
//   T5  the Type list opens with the categories he owns; a pick filters by the group
//   T6  the Category column / item-page line are the Dashboard's answer
//   T7  a custom column offers its own values (most used first); an ID column and the
//       "number it for me" column offer none
//   T8  near spellings in a custom column are grouped and merged on his say-so
//   S   source: the Add screen and Update Info draw the grouped list; the hint says class
//   P   planted offenders — each turns its check red
// ══════════════════════════════════════════════════════════════════════════
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  bulk_edit_types_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function ok(n, cond, extra) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (extra == null ? '' : String(extra)).slice(0, 900))); cond ? pass++ : fail++; }

async function scenario(pg) {
  return pg.evaluate(async () => {
    const R = {};
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const pd = (inv, n, row, x) => Object.assign({ owned: true, itemNum: n, variation: '', era: 'Manual', manufacturer: 'Athearn',
      inventoryId: String(inv), row: row, condition: '', hasBox: '', itemType: 'Boxcar' }, x || {});
    state.personalSheetId = 'SHEETBE';
    window.accessToken = 'test-token';
    const said = []; window.showToast = (m) => { said.push(String(m)); };
    let confirmAnswer = false; window.appConfirm = async () => confirmAnswer;

    // ── B1 / B2 / B3 ──
    const F = rrTagFields();
    const keys = F.map(f => f.key);
    R.b1 = { facts: F.filter(f => f.fact).map(f => f.key), keys };
    rrTagOpen('');
    const pickField = (k) => { const s = document.getElementById('rr-tag-field'); s.value = k; s.dispatchEvent(new Event('change')); };
    const box = () => { const v = document.getElementById('rr-tag-value'); return v ? { tag: v.tagName, type: v.type || '', kind: v.getAttribute('data-kind'),
      opts: v.tagName === 'SELECT' ? Array.from(v.options).map(o => o.value) : [],
      groups: v.tagName === 'SELECT' ? Array.from(v.querySelectorAll('optgroup')).map(g => g.label) : [] } : null; };
    pickField('condition'); R.b2cond = box();
    pickField('hasBox'); R.b2box = box();
    pickField('itemType'); R.b2type = box();
    const fr = Array.from(document.querySelectorAll('#rr-tag-value optgroup')).filter(g => g.label === 'Freight')[0];
    R.b2freight = fr ? Array.from(fr.querySelectorAll('option')).map(o => o.value) : [];
    pickField('datePurchased'); R.b2date = box();
    pickField('condition');
    document.getElementById('rr-tag-value').value = '11';
    rrTagNext();
    R.b3bad = { open: !!document.getElementById('rr-tag-setup'), tag: !!window._rrTag, said: said.slice(-1)[0] || '' };
    document.getElementById('rr-tag-value').value = '8';
    rrTagNext();
    R.b3ok = { tag: !!window._rrTag, value: window._rrTag && window._rrTag.value, fact: window._rrTag && window._rrTag.fact };
    rrTagDone();

    // ── B4 / B5 / B6 ── a sheet where rows moved since this device loaded
    const condL = _rrTagColLetter('condition'), idL = _rrTagColLetter('inventoryId'), typeL = _rrTagColLetter('itemType');
    state.personalData = {
      a: pd(101, '1001', 3),                                  // local row 3 — on the sheet it is row 5 now
      b: pd(102, '1002', 4),                                  // blank here — filled with 6 on another device
      c: pd(103, '1003', 5, { condition: '5' }),              // already has 5 here and there: left alone (not replacing)
      d: pd(104, '1004', 6),                                  // gone from the sheet: left alone
      e: pd(105, '1005', 7, { era: 'Postwar', masterKey: 'K1', itemType: 'Boxcar' }),   // a catalog item
      f: pd(106, '1006', 8, { itemType: 'Freight Car' }),     // a hand item
      g: pd('', '1007', 12),                                  // no inventory number (an older row)
      h: pd(108, '1008', 13),                                 // its ID is on two rows of the sheet
    };
    let sheet = {};
    const setSheet = () => {
      sheet = { [idL]: { 1: 'Inventory ID', 5: '101', 6: '102', 7: '103', 9: '105', 10: '106', 13: '108', 14: '108' },
                [condL]: { 1: 'Condition', 5: '', 6: 6, 7: 5, 9: '', 10: '', 13: '', 14: '' },
                [typeL]: { 1: 'Item Type', 5: 'Boxcar', 6: 'Boxcar', 7: 'Boxcar', 9: 'Boxcar', 10: 'Freight Car' } };
    };
    setSheet();
    const col = (L) => { const m = sheet[L] || {}; const n = Math.max(0, ...Object.keys(m).map(Number)); const out = []; for (let r = 1; r <= n; r++) out.push([m[r] == null ? '' : m[r]]); return out; };
    const reads = [];
    window.sheetsBatchGet = async (id, ranges) => { reads.push(ranges.slice()); return { valueRanges: ranges.map(r => ({ range: r, values: col(r.split('!')[1].split(':')[0]) })) }; };
    const writes = [];
    window.fetch = async (url, o) => {
      if (/values:batchUpdate/.test(String(url))) {
        const b = JSON.parse(o.body);
        b.data.forEach(d => { writes.push({ range: d.range, v: d.values[0][0] }); const m = d.range.match(/!([A-Z]+)(\d+)$/); (sheet[m[1]] = sheet[m[1]] || {})[Number(m[2])] = d.values[0][0]; });
        return { ok: true, json: async () => ({}) };
      }
      return { ok: false, json: async () => ({}) };
    };
    window._rrTag = { field: 'condition', label: 'Condition', value: '8', sel: { '101': true, '102': true, '103': true, '104': true, '1007||12': true, '108': true }, replace: false,
      pair: '', pairLabel: '', pairValue: '', fact: true, own: false, words: '8', def: rrTagFields().filter(f => f.key === 'condition')[0] };
    confirmAnswer = false;   // "Leave those alone"
    await rrTagApply();
    R.b4 = { writes: writes.slice(), reads: reads.length, rowA: state.personalData.a.row, condA: state.personalData.a.condition, condB: state.personalData.b.condition, said: said.slice(-1)[0] || '', condL };
    // B6 — Type on a catalog item and a hand item
    writes.length = 0;
    window._rrTag = { field: 'itemType', label: 'Type', value: 'Reefer', sel: { '105': true, '106': true }, replace: false,
      pair: '', pairLabel: '', pairValue: '', fact: true, own: true, words: 'Reefer', def: rrTagFields().filter(f => f.key === 'itemType')[0] };
    R.b6skips = rrTagOwnSkips();
    confirmAnswer = true;    // "Replace those too" (the hand item says Freight Car)
    await rrTagApply();
    R.b6 = { writes: writes.slice(), typeE: state.personalData.e.itemType, typeF: state.personalData.f.itemType, said: said.slice(-1)[0] || '', typeL };
    // B10 — Box Condition only on items whose Has Box is Yes
    writes.length = 0;
    state.personalData.a.hasBox = 'Yes'; state.personalData.f.hasBox = 'No';
    sheet[_rrTagColLetter('boxCond')] = { 1: 'Box Condition', 5: '', 10: '' };
    window._rrTag = { field: 'boxCond', label: 'Box Condition', value: '7', sel: { '101': true, '106': true }, replace: false,
      pair: '', pairLabel: '', pairValue: '', fact: true, own: true, words: '7', def: rrTagFields().filter(f => f.key === 'boxCond')[0] };
    R.b10skips = rrTagOwnSkips();
    await rrTagApply();
    R.b10 = { writes: writes.slice(), said: said.slice(-1)[0] || '', L: _rrTagColLetter('boxCond') };
    // B7 — undo the Condition Apply; item a was changed to 9 since → kept
    const undo = JSON.parse(localStorage.getItem('rr_tag_undo_v1') || '[]');
    R.b7rec = undo.map(u => ({ field: u.field, kind: u.kind, rows: u.rows.map(r => r.invId) }));
    writes.length = 0;
    const ci = undo.findIndex(u => u.field === 'condition');
    writes.length = 0;
    sheet[condL][5] = 9;          // item a changed again elsewhere
    await rrTagUndo(ci, null);
    R.b7 = { writes: writes.slice(), said: said.slice(-1)[0] || '' };
    rrTagDone();
    // B8
    R.b8 = { same: _rrTagSame('date', 46240, new Date(Math.round((46240 - 25569) * 86400000)).toISOString().slice(0, 10)), num: _rrTagSame('number', 7, '7'), diff: _rrTagSame('date', 46241, new Date(Math.round((46240 - 25569) * 86400000)).toISOString().slice(0, 10)) };
    // B9
    try { buildToolsPage(); } catch (e) { R.b9err = String(e); }
    const btn = document.getElementById('bulkedit-open');
    R.b9 = { card: !!document.getElementById('tools-card-bulkedit'), btn: !!btn };
    if (btn) { btn.click(); await sleep(50); }
    R.b9.opened = !!document.getElementById('rr-tag-setup');
    const ov = document.getElementById('rr-tag-setup'); if (ov) ov.remove();

    // ── T1 – T4 ──
    const B = (t, x) => getTypeBucket(Object.assign({ itemType: t }, x || {}));
    R.t1 = { mow: B('Maintenance of Way'), mow2: B('MOW'), mow3: B('mow', { _manualRow: true }), label: getTypeBucketLabel({ itemType: 'MOW' }),
             group: rrCollGroupOf('Maintenance of Way'), workCar: B('Work Car'), workCab: B('Caboose - Work Caboose'), freightWords: B('Freight Car', { description: 'maintenance of way work car' }),
             inList: TYPE_BUCKETS.some(b => b.id === 'Maintenance of Way') };
    const G = rrTypeChoiceGroups('');
    R.t2 = { groups: G.map(g => g.group), freight: (G.filter(g => g.group === 'Freight')[0] || {}).types || [], engines: (G.filter(g => g.group === 'Engines')[0] || {}).types || [],
             all: MANUAL_ITEM_TYPES.all.slice(), extra: (rrTypeChoiceGroups('Freight Car').filter(g => g.group === 'Freight')[0] || {}).types || [] };
    R.t3 = MANUAL_ITEM_TYPES.all.map(w => ({ w, b: getTypeBucket({ itemType: w, _manualRow: true }) }));
    R.t4 = { mow: rrImpTypeFromText('MOW tool car'), work: rrImpTypeFromText('Work car'), mow3: rrImpTypeFromText('Maintenance-of-Way crew car'), cab: rrImpTypeFromText('Work Caboose'), crane: rrImpTypeFromText('Crane car'),
             eng: rrImpTypeFromText('MOW GP-9 diesel'), eng2: rrImpTypeFromText('Maintenance of Way SD40 locomotive'), pull: rrImpTypeFromText('Work car Pullman'), box: rrImpTypeFromText('MOW boxcar'), tm: rrImpTypeFromText('MOW Trainmaster'), fa: rrImpTypeFromText('MOW FA-2 unit'), sp: rrImpTypeFromText('MOW speeder') };

    // ── T5 / T6 ──
    state.personalData = {
      x1: pd(201, '2001', 2, { itemType: 'Reefer' }), x2: pd(202, '2002', 3, { itemType: 'Steam Engine' }),
      x3: pd(203, '2003', 4, { itemType: 'Maintenance of Way' }), x4: pd(204, '2004', 5, { itemType: 'Caboose', owned: false }),
    };
    state.filters = state.filters || {}; state.filters.owned = true; state.filters.type = 'Boxcar'; state.filters.group = '';
    R.t5opts = rrTypeCategoryOptions().map(o => o.label);
    _setHierarchyChoice('type', RR_TYPE_CATEGORY_PREFIX + 'Freight');
    R.t5 = { group: state.filters.group, type: state.filters.type };
    _setHierarchyChoice('type', RR_TYPE_CATEGORY_PREFIX + 'Nonsense');
    R.t5bad = state.filters.group;
    const cat = RR_ROW_EXTRA_COLS.filter(c => c.col === 'category')[0];
    R.t6 = { has: !!cat, x1: cat && cat.value(state.personalData.x1), x2: cat && cat.value(state.personalData.x2), x3: cat && cat.value(state.personalData.x3),
             same: cat && cat.value(state.personalData.x3) === _ownedGroupOf(state.personalData.x3), help: !!(RR_FIELD_HELP && RR_FIELD_HELP.category) };

    // ── T7 / T8 ──
    const pdc = {};
    ['ACF', 'ACF', 'ACF', 'Pullman', 'A.C.F.', 'acf'].forEach((v, i) => { pdc['c' + i] = pd(300 + i, '300' + i, 10 + i, { custom1: v }); });
    for (let i = 0; i < 30; i++) pdc['n' + i] = pd(400 + i, '400' + i, 50 + i, { custom2: String(1000 + i) });
    pdc.sold = pd(499, '4999', 99, { custom1: 'Sold Builder', owned: false });
    state.personalData = pdc;
    R.t7 = { builder: rrColumnChoices('custom1', []), ids: rrColumnChoices('custom2', []), extra: rrColumnChoices('custom2', ['X9']) };
    rrPrefWrite(RR_NEXTINV_KEY_PREF, 'custom1');
    R.t7.nextinv = rrColumnChoices('custom1', []);
    rrPrefWrite(RR_NEXTINV_KEY_PREF, '');
    R.t8groups = rrColumnNearGroups('custom1').map(g => g.spellings.map(x => x.s + ':' + x.n));
    const wrote = [];
    window.rrPersonalWriteOneField = async (p, f, v) => { wrote.push([p.inventoryId, f, v]); return true; };
    confirmAnswer = true;
    const g0 = rrColumnNearGroups('custom1')[0];
    R.t8merge = await _rrColumnMerge('custom1', g0.key, 'ACF');
    R.t8 = { wrote: wrote.slice(), now: Object.values(state.personalData).filter(p => p.owned).map(p => p.custom1).filter(Boolean) };
    return R;
  });
}

async function openApp(browser, served) {
  const pg = await browser.newPage({ viewport: { width: 1400, height: 900 } });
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
const has = (arr, v) => Array.isArray(arr) && arr.indexOf(v) >= 0;
const RULES = {
  B1: ['the facts are offered — Condition, Has Box, Box Condition, All Original, Scale, Type, Year Made, Bought From, Date Purchased — and never Item Number, Variation, Maker, Inventory ID, set, photo or price',
    r => ['condition', 'hasBox', 'boxCond', 'allOriginal', 'gauge', 'itemType', 'yearMade', 'purchasedFrom', 'datePurchased'].every(k => has(r.b1.facts, k))
      && !['itemNum', 'variation', 'manufacturer', 'inventoryId', 'groupId', 'setId', 'photoItem', 'photoBox', 'priceItem', 'priceBox', 'userEstWorth'].some(k => has(r.b1.keys, k))],
  B2: ['each fact gets its own box: Condition a number, Has Box Yes/No, Type the grouped list (Freight holds Reefer and Maintenance of Way), Date a date box',
    r => r.b2cond.type === 'number' && r.b2box.tag === 'SELECT' && J(r.b2box.opts) === J(['', 'Yes', 'No'])
      && r.b2type.tag === 'SELECT' && has(r.b2type.groups, 'Freight') && has(r.b2type.groups, 'Engines') && has(r.b2freight, 'Reefer') && has(r.b2freight, 'Maintenance of Way')
      && r.b2date.type === 'date'],
  B3: ['a value is checked: Condition 11 is refused (the box stays open), 8 is accepted', r => r.b3bad.open && !r.b3bad.tag && /1 to 10/.test(r.b3bad.said) && r.b3ok.tag && r.b3ok.value === '8' && r.b3ok.fact],
  B4: ['Apply reads the sheet ONCE and writes item 101 at the row that holds it NOW (5, not 3)', r => r.b4.reads === 1 && J(r.b4.writes) === J([{ range: 'My Collection!' + r.b4.condL + '5', v: '8' }]) && r.b4.rowA === 5 && r.b4.condA === '8'],
  B5: ['"leave those alone": the cell filled elsewhere (102) and the item already rated (103) are not written; the gone (104), no-ID and two-row items are left; each reason said plainly', r => r.b4.condB === '' && r.b4.writes.length === 1 && /1 changed somewhere else first/.test(r.b4.said) && /1 are no longer on your sheet/.test(r.b4.said) && /1 have no inventory number yet/.test(r.b4.said) && /1 are on two rows of your sheet/.test(r.b4.said)],
  B6: ['Type is set only on the hand item (106), never on the catalog item (105) — counted in the bar and the message', r => r.b6skips === 1 && J(r.b6.writes) === J([{ range: 'My Collection!' + r.b6.typeL + '10', v: 'Reefer' }]) && r.b6.typeE === 'Boxcar' && r.b6.typeF === 'Reefer' && /1 catalog item\(s\) left alone/.test(r.b6.said)],
  B10: ['Box Condition is set only on items whose Has Box is Yes — the boxless one is counted and left alone', r => r.b10skips === 1 && J(r.b10.writes) === J([{ range: 'My Collection!' + r.b10.L + '5', v: '7' }]) && /1 with no box left alone/.test(r.b10.said)],
  B7: ['Undo finds items by ID and puts back only cells still holding the bulk value (101 was changed to 9 since → kept)', r => r.b7rec.some(u => u.field === 'condition' && u.kind === 'number' && J(u.rows) === J(['101'])) && r.b7.writes.length === 0 && /changed since and left as they are/.test(r.b7.said)],
  B8: ['a date read back as a day serial compares as the date; a number as the number', r => r.b8.same && r.b8.num && !r.b8.diff],
  B9: ['Collection Tools has the Edit Many Items card; its button opens the tool', r => r.b9.card && r.b9.btn && r.b9.opened],
  T1: ['Maintenance of Way is a type ("MOW" too, any case), label "Maint. of Way", under Freight; "Work Car", a work caboose and a Freight Car with MOW words do not move', r => r.t1.inList && r.t1.mow === 'Maintenance of Way' && r.t1.mow2 === 'Maintenance of Way' && r.t1.mow3 === 'Maintenance of Way' && r.t1.label === 'Maint. of Way' && r.t1.group === 'Freight' && r.t1.workCar === 'Work Car' && r.t1.workCab === 'Caboose' && r.t1.freightWords !== 'Maintenance of Way'],
  T2: ['the hand-entry list is the specific types under the Dashboard groups (Engines first); no "Freight Car" / "Rolling Stock"; an item\'s old "Freight Car" joins Freight', r => r.t2.groups[0] === 'Engines' && has(r.t2.groups, 'Freight') && ['Boxcar', 'Reefer', 'Tank Car', 'Hopper', 'Gondola', 'Flatcar', 'Stock Car', 'Maintenance of Way'].every(t => has(r.t2.freight, t)) && has(r.t2.engines, 'Steam Engine') && !has(r.t2.all, 'Freight Car') && !has(r.t2.all, 'Rolling Stock') && has(r.t2.extra, 'Freight Car')],
  T3: ['every hand-entry word files into its own type — Reefer, Tank Car, Hopper… never Boxcar unless it IS Boxcar', r => r.t3.every(x => x.w === 'Boxcar' ? x.b === 'Boxcar' : x.b !== 'Boxcar') && r.t3.filter(x => x.w === 'Reefer')[0].b === 'Reefer' && r.t3.filter(x => x.w === 'Tank Car')[0].b === 'Tank Car' && r.t3.filter(x => x.w === 'Maintenance of Way')[0].b === 'Maintenance of Way'],
  T4: ['the importer reads MOW / work car / maintenance-of-way as Maintenance of Way (before the passenger words); an engine painted for MOW stays an engine, a MOW boxcar a boxcar, a work caboose a caboose', r => r.t4.mow === 'Maintenance of Way' && r.t4.work === 'Maintenance of Way' && r.t4.mow3 === 'Maintenance of Way' && r.t4.pull === 'Maintenance of Way' && r.t4.cab === 'Caboose' && r.t4.crane === 'Freight Car' && r.t4.eng === 'Engine' && r.t4.eng2 === 'Engine' && r.t4.box === 'Boxcar' && r.t4.tm !== 'Maintenance of Way' && r.t4.fa !== 'Maintenance of Way' && r.t4.sp !== 'Maintenance of Way'],   // review r2: engine names with no "diesel"/"engine" word
  T5: ['the Type list opens with the categories he OWNS (not a sold one); a category pick sets the group and clears the type; an unknown one is refused', r => J(r.t5opts) === J(['All Engines', 'All Freight']) && r.t5.group === 'Freight' && r.t5.type === '' && r.t5bad === 'Freight'],
  T6: ['the Category column is the Dashboard\'s answer (Freight / Engines / Freight for MOW) and has its help line', r => r.t6.has && r.t6.x1 === 'Freight' && r.t6.x2 === 'Engines' && r.t6.x3 === 'Freight' && r.t6.same && r.t6.help],
  T7: ['a custom column offers its own values, most used first (a sold item\'s are not); an ID column offers none; the "number it for me" column offers none', r => r.t7.builder[0] === 'ACF' && has(r.t7.builder, 'Pullman') && !has(r.t7.builder, 'Sold Builder') && J(r.t7.ids) === '[]' && J(r.t7.extra) === J(['X9']) && J(r.t7.nextinv) === '[]'],
  T8: ['near spellings are grouped (ACF / A.C.F. / acf) and merged on his say-so, one cell each through the safe save', r => r.t8groups.length === 1 && r.t8groups[0].length === 3 && r.t8merge.changed === 2 && r.t8.wrote.length === 2 && r.t8.wrote.every(w => w[1] === 'custom1' && w[2] === 'ACF') && r.t8.now.filter(v => v === 'ACF').length === 5],
};

(async () => {
  const src = (n) => fs.readFileSync(path.join(APP, n), 'utf8');
  // S — source: the grouped list is what the Add screen and Update Info draw; the hint names a class
  ok('S1 the Add screen draws the types under group headings (rrTypeChoiceGroups)', /rrTypeChoiceGroups\(cur\)/.test(src('wizard.js')) && /data-rr-type-group=/.test(src('wizard.js')));
  ok('S2 Update Info\'s Type box offers the grouped list', /rrTypeChoiceGroups\(cur\)\.forEach\(function \(g\) \{ g\.types\.forEach\(function \(t\) \{ seen\[t\] = 1; go\.push\(\{ v: t, t: t, g: g\.group \}\)/.test(src('app-collection.js')) && /createElement\('optgroup'\)/.test(src('app-collection.js')));
  ok('S3 the Sub Type hint says a class or model goes there', /key: 'subType', label: 'Sub Type', hint: 'Class or model/.test(src('config.js')));
  ok('S4 the item page shows the Category line (the Dashboard\'s answer)', /\{ id: 'category', label: 'Category', val: \(pd && pd\.owned && typeof _ownedGroupOf === 'function'\)/.test(src('app-collection.js')));
  ok('S5 the Add screen and Update Info offer a custom column\'s own values', /f\.custom && !\(_niCol && f\.key === _niCol\.key\)[\s\S]{0,200}rrColumnChoices\(f\.key/.test(src('wizard.js')) && /f\.suggest === 'own' && typeof rrColumnChoices === 'function'/.test(src('app-collection.js')));

  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const o = await openApp(browser, null);
  let R = null;
  try { R = await scenario(o.pg); } catch (e) { ok('scenario runs', false, e.message); }
  if (R) Object.keys(RULES).forEach(k => { let v = false; try { v = !!RULES[k][1](R); } catch (e) {} ok(k + ' ' + RULES[k][0], v, J(R)); });
  ok('no page errors', o.errs.length === 0, o.errs.join(' | '));
  await o.pg.close();

  const plant = (n, from, to) => { const s = src(n); const c = s.split(from).length - 1; if (c !== 1) throw new Error('plant anchor found ' + c + ' times in ' + n + ': ' + from.slice(0, 70)); return { [n]: s.split(from).join(to) }; };
  const both = (a, b) => Object.assign({}, a, b);
  const plants = [
    ['P1 Item Number offered in bulk', () => plant('config.js', "    { key: 'condition',     label: 'Condition',      kind: 'number', min: 1, max: 10 },", "    { key: 'condition',     label: 'Condition',      kind: 'number', min: 1, max: 10 },\n    { key: 'itemNum', label: 'Item Number', kind: 'select', options: [] },"), ['B1']],
    ['P2 every fact gets a plain text box', () => plant('bulk-tag.js', "  if (def && def.fact && def.kind === 'select') {", "  if (false) {"), ['B2']],
    ['P3 the value is not checked', () => plant('bulk-tag.js', "  var _chk = _rrTagCheck(def, val);", "  var _chk = { v: val };"), ['B3']],
    ['P4 the write goes to the row this device remembers', () => plant('bulk-tag.js', "    t.row = at;\n", "    t.row = t.pd.row;\n"), ['B4']],
    ['P5 a cell filled elsewhere meanwhile is written over', () => plant('bulk-tag.js', "    if (now && now !== t.prev && !replaceThem) { left.changed++; return false; }", ""), ['B5']],
    ['P6 Type set on catalog items too', () => plant('bulk-tag.js', "  if (!def.own) return true;\n  return (typeof rrCopyIsUnlinked", "  return true;\n  return (typeof rrCopyIsUnlinked"), ['B6']],
    ['P7 undo puts back cells changed since', () => plant('bulk-tag.js', "      if (!_rrTagSame(b.kind, fresh.cell[col][at], b.value)) { kept++; return; }", ""), ['B7']],
    ['P8 a date compared as raw text', () => plant('bulk-tag.js', "  if (kind === 'date') {", "  if (false) {"), ['B8']],
    ['P9 no Edit Many Items card', () => plant('tools.js', "  if (CARD_BULK_EDIT) {\n", "  if (false) {\n"), ['B9']],
    ['P10 MOW not a type', () => plant('type-groups.js', "    { id: 'Maintenance of Way',   label: 'Maint. of Way', onTrack: true },\n", ""), ['T1']],
    ['P11 a catalog "Work Car" re-typed as MOW', () => plant('type-groups.js', "'mow': 'Maintenance of Way', 'maintenance-of-way': 'Maintenance of Way',", "'mow': 'Maintenance of Way', 'maintenance-of-way': 'Maintenance of Way', 'work car': 'Maintenance of Way',"), ['T1']],
    ['P12 the broad "Freight Car" back on the hand-entry list', () => plant('config.js', "    'Boxcar', 'Reefer', 'Tank Car', 'Hopper',", "    'Freight Car', 'Boxcar', 'Reefer', 'Tank Car', 'Hopper',"), ['T2']],
    ['P13 a hand-entry word that files as Boxcar', () => plant('config.js', "    'Operating Car', 'Maintenance of Way',", "    'Operating Car', 'Maintenance of Way', 'Rolling Stock',"), ['T3']],
    ['P14 the importer reads a work car as Freight Car again', () => plant('import-core.js', ".*(?:\\bMOW\\b|maintenance[- ]of[- ]way|\\bwork (?:car|train)\\b)/i, 'Maintenance of Way'],", ".*(?:\\bZZZNEVER\\b)/i, 'Maintenance of Way'],"), ['T4']],
    ['P20 a MOW-painted engine imported as a car', () => plant('import-core.js', "[/^(?!.*(?:\\blocomotive\\b|", "[/^(?!ZZZNEVER(?:\\blocomotive\\b|"), ['T4']],
    ['P21 Box Condition set on items with no box', () => plant('bulk-tag.js', "  if (def.boxOnly && String((pd && pd.hasBox) || '') !== 'Yes') return false;\n", ""), ['B10']],
    ['P22 every reason lumped as "changed elsewhere"', () => plant('bulk-tag.js', "    if (!id) { left.noId++; return false; }\n", "    if (!id) { left.changed++; return false; }\n"), ['B5']],
    ['P15 a sold item\'s category is offered', () => plant('browse.js', "      if (!pd || !pd.owned) return;\n      has[_ownedGroupOf(pd)] = 1;", "      if (!pd) return;\n      has[_ownedGroupOf(pd)] = 1;"), ['T5']],
    ['P16 a category pick does nothing', () => plant('browse.js', "    state.filters.type = ''; state.filters.group = _grp; state.currentPage = 1;", "    state.currentPage = 1;"), ['T5']],
    ['P17 the Category column reads its own guess', () => plant('table-columns.js', "return (typeof _ownedGroupOf === 'function') ? String(_ownedGroupOf(pd) || '') : '';", "return String(pd.itemType || '');"), ['T6']],
    ['P18 an ID column offers its numbers', () => plant('config.js', "  if (window.rrColumnLooksLikeIds(c)) return out;", ""), ['T7']],
    ['P19 the merge writes every spelling, the kept one too', () => plant('prefs.js', "    if (!cur || cur === keep || rrSubTypeTidyKey(cur) !== key) return;\n    targets.push({ k: k, pd: pd, from: String(pd[col]) });", "    if (!cur || rrSubTypeTidyKey(cur) !== key) return;\n    targets.push({ k: k, pd: pd, from: String(pd[col]) });"), ['T8']],
  ];
  if (!plantsOn()) plantsSkipped(plants.length);
  else for (const [name, mkServed, mustRed] of plants) {
    let served; try { served = mkServed(); } catch (e) { ok(name + ' — plant applies', false, e.message); continue; }
    const op = await openApp(browser, served);
    let Rp = null, threw = '';
    try { Rp = await scenario(op.pg); } catch (e) { threw = String(e && e.message || e); }
    const red = mustRed.filter(k => { if (!Rp) return true; try { return !RULES[k][1](Rp); } catch (e) { return true; } });
    ok(name + ' → turns ' + mustRed.join(', ') + ' red', red.length === mustRed.length, 'still green: ' + mustRed.filter(k => red.indexOf(k) < 0).join(', ') + (threw ? ' (threw: ' + threw.slice(0, 160) + ')' : ''));
    await op.pg.close();
  }
  await browser.close();
  console.log((fail ? 'FAILED' : 'PASSED') + '  —  bulk_edit_types: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
