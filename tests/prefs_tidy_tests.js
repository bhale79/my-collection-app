#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// PREFERENCES → COLLECTION, TIDIED — 2026-12-10 (prefstidy)   (real Chromium, the REAL app)
//
// [stated] Brad 17:47 CT: "we have way to many options it can be overwelming
// how can we combine some of these like track storage locations. track sub
// types, extra columns" → 17:52 CT "yes" to PLAN_2026-12-10_PREFS_COLLECTION_TIDY.md.
//
// THE DESIGN: Preferences → Collection keeps three things —
//   · "What I track about each item" → ONE window: Storage place, the spot
//     inside it, Sub type, Ask what each item is worth (same settings, same
//     switch ids as before), the two set-up buttons, then the extra columns.
//   · "Starting values for new items" → the six default boxes, in a window.
//   · What I Collect (untouched).
// Items Per Page moved to Display. NO saved setting changed its name.
//
// Every click here is a real pointer click on the real page (page.click),
// and every switch runs its own onchange — the same handler a person hits.
// Section P plants the offenders the design must catch.
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  prefs_tidy_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function T(n, got, want) { const ok = JSON.stringify(got) === JSON.stringify(want); console.log((ok ? 'PASS' : 'FAIL') + '  ' + n + (ok ? '' : '  -> got ' + JSON.stringify(got) + ', wanted ' + JSON.stringify(want))); ok ? pass++ : fail++; }
const rd = f => fs.readFileSync(path.join(APP, f), 'utf8');
const PREFS = rd('prefs.js');
// prefs.js with its comments taken out (// lines, trailing // notes, <!-- --> blocks) — for the word checks
const PREFS_CODE = PREFS.replace(/<!--[\s\S]*?-->/g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).map(l => l.replace(/\s\/\/\s.*$/, '')).join('\n');

async function open(browser, planted, seed) {
  const pg = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    const clean = u.split('?')[0];
    const name = Object.keys(planted || {}).find(k => clean.endsWith('/' + k));
    if (name) return r.fulfill({ body: planted[name], contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(800);
  await pg.evaluate((seed) => {
    localStorage.clear();
    Object.keys(seed || {}).forEach(k => localStorage.setItem(k, seed[k]));
    const PW = 'Lionel PW - Items';
    const mk = (n, v, t) => ({ itemNum: n, variation: v, itemType: t, _era: 'pw', _tab: PW, yearProd: '1950', description: t + ' ' + n, roadName: '' });
    state.masterData = [mk('6457', '3', 'Caboose'), mk('6464', '1', 'Boxcar')];
    _rebuildMasterIndex();
    state.personalData = { a: { owned: true, itemNum: '6457', variation: '3', era: 'pw', manufacturer: 'Lionel', inventoryId: '1', row: 2, location: 'Basement' } };
    _prefLocEnabled = (typeof _prefGet === 'function') && _prefGet('lv_location_enabled', 'false') === 'true';
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-prefs').classList.add('active');
    buildPrefsPage();
    // open the Collection and Display sections the way a person does
    document.querySelectorAll('#prefs-content .pref-section-title').forEach(t => { if (/^(Collection|Display)\b/.test(t.textContent.trim())) t.click(); });
  }, seed || {});
  return { pg, errs };
}

// What a section holds: the bold row names, and the ids of its rows.
const SECTION = name => {
  const t = Array.from(document.querySelectorAll('#prefs-content .pref-section-title')).find(x => x.textContent.trim().indexOf(name) === 0);
  const sec = t ? t.closest('.pref-section') : null;
  if (!sec) return null;
  return {
    names: Array.from(sec.querySelectorAll('.pref-row-label strong')).map(s => s.textContent.trim()),
    rows: Array.from(sec.querySelectorAll('.pref-row')).map(r => r.id || '(no id)'),
    pageSize: !!sec.querySelector('select[onchange*="lv_page_size"]'),
    defaultsOnPage: sec.querySelectorAll('[onchange*="lv_def_"], [onchange*="lv_default_cond"]').length,
  };
};
const WIZ_ASKS = () => Array.from(new DOMParser().parseFromString(_wizUserFieldsHtml({}), 'text/html').querySelectorAll('input[id^="wiz-uf-"]')).map(i => i.id.replace('wiz-uf-', ''));

async function walk(browser, planted) {
  const { pg, errs } = await open(browser, planted);
  const out = {};
  out.collection = await pg.evaluate('(' + SECTION + ')("Collection")');
  out.display = await pg.evaluate('(' + SECTION + ')("Display")');
  out.summaryFresh = await pg.$eval('#pref-track-summary', e => e.textContent.trim());
  // the window opens from its button — a real click
  await pg.click('#pref-track-open');
  out.win = await pg.evaluate(() => {
    const ov = document.getElementById('uf-modal-overlay');
    const box = ov && ov.querySelector('[role=dialog]');
    const sw = id => { const el = document.getElementById('ptog-' + id); return el ? { inWindow: ov.contains(el), checked: el.checked, disabled: el.disabled } : null; };
    return {
      open: !!ov, label: box ? box.getAttribute('aria-label') : null,
      heads: Array.from(ov.querySelectorAll('.uf-heading')).map(h => h.textContent.trim()),
      names: Array.from(ov.querySelectorAll('.pref-row-label strong')).map(s => s.textContent.trim()),
      location: sw('location'), locdetail: sw('locdetail'), subtype: sw('subtype'), worthask: sw('worthask'),
      spotDim: document.getElementById('pref-row-locdetail').style.opacity === String(RR_PREF_DIM_OPACITY),
      columns: ov.querySelectorAll('input[id^="uf-on-"]').length,
    };
  });
  // a greyed spot switch cannot be thrown — a real click on it
  await pg.click('#ptog-locdetail', { force: true }).catch(() => {});
  out.spotWhileOff = await pg.evaluate(() => localStorage.getItem('lv_locdetail_enabled'));
  // Storage place ON — a real click on the switch
  await pg.click('label:has(#ptog-location)');
  out.placeOn = await pg.evaluate((WIZ) => {
    const asks = eval('(' + WIZ + ')')();
    const det = document.getElementById('ptog-locdetail');
    return { v: localStorage.getItem('lv_location_enabled'), at: !!localStorage.getItem('lv_location_enabled__at'), flag: !!_prefLocEnabled,
             spotDisabled: det.disabled, spotDim: document.getElementById('pref-row-locdetail').style.opacity === String(RR_PREF_DIM_OPACITY),
             summary: document.getElementById('pref-track-summary').textContent.trim(), asks };
  }, WIZ_ASKS.toString());
  await pg.click('label:has(#ptog-locdetail)');
  out.spotOn = await pg.evaluate((WIZ) => ({ v: localStorage.getItem('lv_locdetail_enabled'), at: !!localStorage.getItem('lv_locdetail_enabled__at'), asks: eval('(' + WIZ + ')')(), summary: document.getElementById('pref-track-summary').textContent.trim() }), WIZ_ASKS.toString());
  await pg.click('label:has(#ptog-subtype)');
  out.subOn = await pg.evaluate((WIZ) => ({ v: localStorage.getItem('lv_subtype_enabled'), at: !!localStorage.getItem('lv_subtype_enabled__at'), asks: eval('(' + WIZ + ')')(), summary: document.getElementById('pref-track-summary').textContent.trim() }), WIZ_ASKS.toString());
  await pg.click('label:has(#ptog-worthask)');
  out.worthOff = await pg.evaluate(() => ({ v: localStorage.getItem(RR_WORTH_ASK.pref), at: !!localStorage.getItem(RR_WORTH_ASK.pref + '__at'), asks: rrWorthRequired(), summary: document.getElementById('pref-track-summary').textContent.trim() }));
  // a column in the bottom part — its own box, the label joins the line
  await pg.click('#uf-on-shipper');
  out.colOn = await pg.evaluate(() => ({ summary: document.getElementById('pref-track-summary').textContent.trim(), label: rrFieldLabel(RR_USER_FIELDS.filter(f => f.key === 'shipper')[0]) }));
  // the two set-up buttons open their screens (on top of this window)
  await pg.click('[data-uf-places]');
  out.places = await pg.evaluate(() => { const m = document.getElementById('loc-setup-modal'); const r = { open: !!m, above: m ? Number(getComputedStyle(m).zIndex) > Number(getComputedStyle(document.getElementById('uf-modal-overlay')).zIndex) : false }; if (m) m.remove(); return r; });
  await pg.click('[data-uf-subtypes]');
  out.subtypes = await pg.evaluate(() => { const m = document.getElementById('st-setup-modal'); const r = { open: !!m }; if (m) m.remove(); return r; });
  // Done closes it
  await pg.click('[data-uf-done]');
  out.closed = await pg.evaluate(() => !document.getElementById('uf-modal-overlay'));
  // Storage place OFF from the window again → the spot goes off with it (the cascade still holds)
  await pg.click('#pref-track-open');
  await pg.click('label:has(#ptog-location)');
  out.placeOff = await pg.evaluate(() => ({ loc: localStorage.getItem('lv_location_enabled'), det: localStorage.getItem('lv_locdetail_enabled'), spotDisabled: document.getElementById('ptog-locdetail').disabled, summary: document.getElementById('pref-track-summary').textContent.trim() }));
  // the house rule ([stated] Brad: "never close if you pick outside", rrDismissGuard): a real click on the backdrop leaves it open…
  await pg.mouse.click(5, 5);
  out.backdropStays = await pg.evaluate(() => !!document.getElementById('uf-modal-overlay'));
  // …and the × closes it
  await pg.click('#uf-modal-overlay button[aria-label="Close"]');
  out.xCloses = await pg.evaluate(() => !document.getElementById('uf-modal-overlay'));

  // ── Starting values for new items ──
  out.defSummaryFresh = await pg.$eval('#pref-defaults-summary', e => e.textContent.trim());
  await pg.click('#pref-defaults-open');
  out.defWin = await pg.evaluate(() => {
    const ov = document.getElementById('pref-defaults-overlay');
    return { open: !!ov, label: ov ? (ov.querySelector('[role=dialog]') || {}).getAttribute('aria-label') : null,
             keys: ov ? Array.from(ov.querySelectorAll('select')).map(s => (s.getAttribute('onchange').match(/lv_def[a-zA-Z_]*|lv_default_cond/) || [''])[0]) : [] };
  });
  await pg.selectOption('#pref-defaults-overlay select[onchange*="lv_def_hasBox"]', 'Yes');
  out.hasBoxYes = await pg.evaluate(() => ({ v: localStorage.getItem('lv_def_hasBox'), at: !!localStorage.getItem('lv_def_hasBox__at'), read: _prefGet('lv_def_hasBox', 'No'), summary: document.getElementById('pref-defaults-summary').textContent.trim() }));
  await pg.click('[data-pref-defaults-done]');
  out.defClosed = await pg.evaluate(() => !document.getElementById('pref-defaults-overlay'));
  // the same table door still works with the page open: + Add Sub type turns the switch off→on and the line follows
  out.addCol = await pg.evaluate(() => {
    _prefSet('lv_subtype_enabled', 'false'); if (typeof _onPrefChange === 'function') _onPrefChange('subtype', false);
    const before = document.getElementById('pref-track-summary').textContent.trim();
    _collAddCol('subType');
    return { v: localStorage.getItem('lv_subtype_enabled'), before: /sub type/.test(before), after: /sub type/.test(document.getElementById('pref-track-summary').textContent) };
  });
  out.errs = errs;
  await pg.close();
  return out;
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const W = await walk(browser);
  const C = { title: 'What I track about each item', def: 'Starting values for new items' };

  console.log('== A · the page: three things under Collection ==');
  T('A0 no page errors', W.errs, []);
  T('A1 Collection holds the two new rows and What I Collect — none of the old twelve', [W.collection.rows, W.collection.names],
    [['pref-row-track', 'pref-row-defaults', 'pref-collect-row'], [C.title, C.def]]);
  T('A2 none of the old rows or switches are on the page', [W.collection.defaultsOnPage, W.collection.pageSize,
    ['Track Storage Location', 'Track Location Detail', 'Storage Locations', 'Location Details', 'Track Sub Types', 'Sub Types', 'Extra Columns', 'Items Per Page'].filter(n => W.collection.names.indexOf(n) >= 0)], [0, false, []]);
  T('A3 Items Per Page moved to Display', [W.display.pageSize, W.display.names.indexOf('Items Per Page') >= 0], [true, true]);
  T('A4 a brand-new account: the line shows only what is on by default (asking what it\u2019s worth)', W.summaryFresh, 'On: what it\u2019s worth');

  console.log('\n== B · "What I track about each item" ==');
  T('B1 it opens from its button (a real click), named for screen readers', [W.win.open, W.win.label], [true, C.title]);
  T('B2 headings and switches in order', [W.win.heads, W.win.names], [['Where it’s kept', 'Sorting', 'Value', 'More columns'], ['Storage place', 'The spot inside the place', 'Sub type', 'Ask what each item is worth']]);
  T('B3 the four switches are IN the window, with their old ids, showing the saved state (worth on by default)',
    [W.win.location, W.win.subtype, W.win.worthask], [{ inWindow: true, checked: false, disabled: false }, { inWindow: true, checked: false, disabled: false }, { inWindow: true, checked: true, disabled: false }]);
  T('B4 the spot switch is greyed out until Storage place is on — and a click on it does nothing', [W.win.locdetail, W.win.spotDim, W.spotWhileOff], [{ inWindow: true, checked: false, disabled: true }, true, null]);
  T('B5 the extra columns are still there below (2 + one per custom slot)', W.win.columns >= 3, true);
  T('B6 Storage place ON — saved for the account (stamped), the add screen asks, the spot wakes up, the line says so',
    [W.placeOn.v, W.placeOn.at, W.placeOn.flag, W.placeOn.spotDisabled, W.placeOn.spotDim, W.placeOn.summary], ['true', true, true, false, false, 'On: storage place · what it’s worth']);
  T('B7 the spot ON — saved (stamped), the add screen asks for it, the line says "storage place + spot"',
    [W.spotOn.v, W.spotOn.at, W.spotOn.asks.indexOf('locationDetail') >= 0, W.spotOn.summary], ['true', true, true, 'On: storage place + spot · what it’s worth']);
  T('B8 Sub type ON — saved (stamped), the add screen asks for it, the line follows',
    [W.subOn.v, W.subOn.at, W.subOn.asks.indexOf('subType') >= 0, W.subOn.summary], ['true', true, true, 'On: storage place + spot · sub type · what it’s worth']);
  T('B9 Ask what it’s worth OFF — saved (stamped), the add screen stops requiring it, the line drops it',
    [W.worthOff.v, W.worthOff.at, W.worthOff.asks, W.worthOff.summary], ['false', true, false, 'On: storage place + spot · sub type']);
  T('B10 a column switched on below joins the line by its own name', W.colOn.summary, 'On: storage place + spot · sub type · ' + W.colOn.label);
  T('B11 "Set up places and spots" opens the places screen, on top of this window', W.places, { open: true, above: true });
  T('B12 "Set up sub types" opens the sub types screen', W.subtypes, { open: true });
  T('B13 Done closes the window', W.closed, true);
  T('B14 Storage place OFF → the spot goes off with it, greys out, and the line follows', W.placeOff, { loc: 'false', det: 'false', spotDisabled: true, summary: 'On: sub type · ' + W.colOn.label });
  T('B15 a click outside does NOT close it (the house rule); the \u00d7 does', [W.backdropStays, W.xCloses], [true, true]);

  console.log('\n== C · "Starting values for new items" ==');
  T('C1 the line shows today’s starting values', W.defSummaryFresh, 'All Original Yes · Has Box No · Instruction Sheet No · Error Item No · Master Carton / Outside Shipper No · Condition 7');
  T('C2 it opens from its button, named, with all six boxes', [W.defWin.open, W.defWin.label, W.defWin.keys.slice().sort()],
    [true, C.def, ['lv_def_allOriginal', 'lv_def_hasBox', 'lv_def_hasIS', 'lv_def_isError', 'lv_def_masterBox', 'lv_default_cond'].sort()]);
  T('C3 Has Box → Yes: saved for the account (stamped), the add screen reads Yes, the line follows at once',
    [W.hasBoxYes.v, W.hasBoxYes.at, W.hasBoxYes.read, /Has Box Yes/.test(W.hasBoxYes.summary)], ['Yes', true, 'Yes', true]);
  T('C4 Done closes it', W.defClosed, true);
  T('C5 the add screen reads that same setting for a new item’s Has Box', /const _defHasBox\s*=\s*_prefGet\('lv_def_hasBox'/.test(rd('wizard.js')), true);

  console.log('\n== D · a customer who already set things up sees them ==');
  {
    const { pg, errs } = await open(browser, null, { lv_location_enabled: 'true', lv_subtype_enabled: 'true', lv_worth_required: 'false', lv_def_hasBox: 'Yes', lv_default_cond: '8' });
    const summary = await pg.$eval('#pref-track-summary', e => e.textContent.trim());
    const defSummary = await pg.$eval('#pref-defaults-summary', e => e.textContent.trim());
    await pg.click('#pref-track-open');
    const sw = await pg.evaluate(() => ['location', 'locdetail', 'subtype', 'worthask'].map(id => { const e = document.getElementById('ptog-' + id); return [id, e.checked, e.disabled]; }));
    await pg.click('[data-uf-done]');
    await pg.click('#pref-defaults-open');
    const vals = await pg.evaluate(() => ['lv_def_hasBox', 'lv_default_cond'].map(k => document.querySelector('#pref-defaults-overlay select[onchange*="' + k + '"]').value));
    T('D0 no page errors', errs, []);
    T('D1 his saved choices show on the line', [summary, /Has Box Yes/.test(defSummary), /Condition 8/.test(defSummary)], ['On: storage place · sub type', true, true]);
    T('D2 …and ticked in the window (the spot awake because his place is on)', sw, [['location', true, false], ['locdetail', false, false], ['subtype', true, false], ['worthask', false, false]]);
    T('D3 …and chosen in the Starting values boxes', vals, ['Yes', '8']);
    await pg.close();
  }

  console.log('\n== F · "Put items here" from inside the window lands on a clear My Collection ==');
  const putItems = async (planted) => {
    const { pg, errs } = await open(browser, planted);
    await pg.evaluate(() => { rrSaveSubTypes(['Repaint']); });
    await pg.click('#pref-track-open');
    await pg.click('[data-uf-subtypes]');
    await pg.click('#st-setup-modal [data-st-fill="0"]');
    const r = await pg.evaluate(() => ({ trackGone: !document.getElementById('uf-modal-overlay'), subGone: !document.getElementById('st-setup-modal'), tagOpen: !!document.getElementById('rr-tag-setup') }));
    await pg.close();
    return Object.assign(r, { errs });
  };
  const F1 = await putItems();
  T('F1 Sub types → "Put items here": both windows close and the fill-in screen opens (review 2026-12-10: the What I track window stayed over My Collection)', F1, { trackGone: true, subGone: true, tagOpen: true, errs: [] });
  { const BT = rd('bulk-tag.js'), from = "  if (typeof _ufClose === 'function') _ufClose();\n";
    T('F2 PLANTED — the spot to plant is there exactly once', BT.split(from).length - 1, 1);
    const P = await putItems({ 'bulk-tag.js': BT.replace(from, '') });
    T('F2 PLANTED — without that line the What I track window is left behind: caught', P.trackGone, false); }

  console.log('\n== E · the source keeps one copy ==');
  T('E1 every word of the two rows and the window comes from RR_PREFS_TRACK (config.js)', ['What I track about each item', 'Starting values for new items', 'Set up places and spots', 'Set up sub types', 'The spot inside the place'].filter(w => PREFS_CODE.indexOf(w) >= 0), []);
  T('E2 one switch-drawing helper (no second copy of the ptog- switch markup)', (PREFS_CODE.match(/id="ptog-\$\{/g) || []).length, 1);
  T('E3 the old rows are gone from the page builder', ['id="pref-row-subtype"', 'Track Storage Location</strong>', 'Extra Columns</strong>'].filter(w => PREFS.indexOf(w) >= 0), []);

  console.log('\n== P · planted offenders — each must turn a check red ==');
  const plant = async (label, from, to, check) => {
    const n = PREFS.split(from).length - 1;
    T('P  ' + label + ' — the spot to plant is there exactly once', n, 1);
    if (n !== 1) return;
    const r = await walk(browser, { 'prefs.js': PREFS.replace(from, to) }).catch(e => ({ crashed: String(e && e.message || e).slice(0, 80) }));
    T('P  ' + label + ' — the planted page still ran (a crash would not prove the check)', r.crashed || null, null);
    T('P  ' + label + ' — caught', check(r), false);
  };
  // 1. an old row put back on the page
  await plant('an old "Track Sub Types" row back on Collection',
    '      <div class="pref-row" id="pref-row-defaults">',
    '      <div class="pref-row" id="pref-row-oldsub"><div class="pref-row-label"><strong>Track Sub Types</strong><span>x</span></div></div>\n      <div class="pref-row" id="pref-row-defaults">',
    r => !r.crashed && JSON.stringify(r.collection.rows) === JSON.stringify(['pref-row-track', 'pref-row-defaults', 'pref-collect-row']));
  // 2. a switch wired to the wrong setting
  await plant('the Sub type switch writing the wrong setting',
    "_prefToggleHtml('subtype', 'lv_subtype_enabled', 'false')",
    "_prefToggleHtml('subtype', 'lv_subtype_enabledX', 'false')",
    r => !r.crashed && r.subOn.v === 'true' && r.subOn.asks.indexOf('subType') >= 0);
  // 3. the spot switch not greyed while the place is off
  await plant('the spot switch live while Storage place is off',
    "{ disabled: !locOn, checked: !!(locOn && detOn) }",
    "{ disabled: false, checked: !!(locOn && detOn) }",
    r => !r.crashed && r.win.locdetail.disabled === true && r.spotWhileOff === null);
  // 4. the Preferences line not following a switch
  await plant('the "On:" line not refreshed when a switch changes',
    '  _prefsTrackRefresh();   // 2026-12-10 (prefstidy): the Preferences row\'s "On:" line follows every switch',
    '',
    r => !r.crashed && /storage place/.test(r.placeOn.summary));
  // 5. Starting values line not following a change
  await plant('the Starting values line not refreshed on a change',
    "function _prefsDefaultsRefresh() {\n  try {",
    "function _prefsDefaultsRefresh() { return;\n  try {",
    r => !r.crashed && /Has Box Yes/.test(r.hasBoxYes.summary));

  await browser.close();
  console.log('\n' + (fail ? fail + ' FAILED, ' : '') + pass + ' passed' + (fail ? '' : ' — ALL GREEN'));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
