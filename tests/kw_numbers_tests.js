#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// KW NUMBERS — 2026-12-10 (kwnumbers)   (source scan + real Chromium, the REAL app)
//
// PLAN_2026-12-08_KW_NUMBERS.md, Part A. [stated] Brad (voice, 2026-12-08):
// "If someone has that book, they would know what variations they have, but if
// they don't, then those mean nothing to most people." · "we need to be able to
// turn that column on or off for those people that have that book." Build
// "yes" 2026-12-10 17:38 CT. Master column "KW #" (Lionel PW - Items, MV 3.47).
//
//  A  ONE place: RR_KW_SHOW + the rrKw* helpers live in config.js, OFF by
//     default; the Preferences row reads its words and key from there.
//  B  No other code reads a row's KW number — every screen asks the helpers.
//     Every "Var. <n>" label in the app also asks for the KW suffix. Both scans
//     PROVE they can fail on a planted offender.
//  C  Real app: the switch (default off, Display section, follows the
//     account); the catalog reader picks up "KW #" by name; a copy never
//     borrows a KW number that is not its own variation's; off = nothing shows.
//  D  Real app, switch on: the Add screen's variation cards, the Add search
//     ("425 KW4", "kw15 425", "kw4"), the card picked from a typed KW, the
//     Report Builder column, the report text, the full export column.
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail))); cond ? pass++ : fail++; }
const rd = f => fs.readFileSync(path.join(APP, f), 'utf8');
const code = s => s.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
const JS = fs.readdirSync(APP).filter(f => /\.js$/.test(f));

// ── A · one place ───────────────────────────────────────────────────────────
console.log('== A · one place for the switch ==');
const CFG = code(rd('config.js'));
T('A1 RR_KW_SHOW is defined once, in config.js, with its key and an OFF default',
  (CFG.match(/const RR_KW_SHOW = \{/g) || []).length === 1 && /pref: 'lv_show_kw'/.test(CFG) && /def: 'false'/.test(CFG), null);
for (const fn of ['rrKwShown', 'rrKwTag', 'rrKwForCopy', 'rrKwSuffix', 'rrKwChipHtml', 'rrKwSearchWords', 'rrKwFromQuery', 'rrVarWithKw']) {
  const where = JS.filter(f => new RegExp('function ' + fn + '\\(').test(rd(f)));
  T('A2 ' + fn + '() is defined once, in config.js', where.join(',') === 'config.js', where);
}
const PREFS = code(rd('prefs.js'));
T('A3 the Preferences row takes its words and key from RR_KW_SHOW (no second copy of the words)',
  /toggle\('kwshow', RR_KW_SHOW\.pref, RR_KW_SHOW\.def, \{ checked: rrKwShown\(\) \}\)/.test(PREFS)   /* 2026-12-18 (kwbook): drawn as it reads — on only with the book's pass */ && /RR_KW_SHOW\.label/.test(PREFS) && /RR_KW_SHOW\.help/.test(PREFS)
  && PREFS.indexOf('Show KW numbers') < 0, null);
T('A4 no other file spells the switch key — every reader goes through rrKwShown',
  JS.filter(f => f !== 'config.js').filter(f => code(rd(f)).indexOf('lv_show_kw') >= 0), []);
T('A5 the catalog cache shape was bumped so saved catalogs pick up the new column (>= 130)',
  +((CFG.match(/CATALOG_CACHE_VER\s*=\s*'(\d+)'/) || [])[1]) >= 130, null);
// A7/A8 — beta only ([stated] Brad 2026-12-10 19:27 CT "can you make the kw beta only"):
// the ONE reader asks the feature ring first, and the Preferences row is drawn only behind it.
const kwShownBody = s => (s.match(/function rrKwShown\(\) \{[\s\S]*?\n\}/) || [''])[0];
const asksRing = s => /if \(typeof rrFeatureOn !== 'function' \|\| !rrFeatureOn\(RR_KW_SHOW\.feature\)\) return false;/.test(kwShownBody(s));
T('A7 rrKwShown asks the beta ring (feature kw_numbers) before the saved switch',
  asksRing(CFG) && /feature: 'kw_numbers'/.test(CFG), null);
T('A7b PLANTED: a reader that skips the ring is caught',
  !asksRing(CFG.replace("if (typeof rrFeatureOn !== 'function' || !rrFeatureOn(RR_KW_SHOW.feature)) return false;", '')), null);
const rowGuarded = s => /\(typeof rrFeatureOn === 'function' && rrFeatureOn\(RR_KW_SHOW\.feature\)\) \? `\s*<div class="pref-row" id="pref-row-kwshow">/.test(s);
T('A8 the Preferences row is drawn only for the beta ring', rowGuarded(PREFS), null);
T('A8b PLANTED: an unguarded row is caught',
  !rowGuarded(PREFS.replace("(typeof rrFeatureOn === 'function' && rrFeatureOn(RR_KW_SHOW.feature)) ? `", "true ? `")), null);
T('A6 the words carry no "AI"', !/\bAI\b/.test((CFG.match(/const RR_KW_SHOW = \{[\s\S]*?\n\};/) || [''])[0]), null);

// ── B · nobody else reads the KW number; every Var label asks ───────────────
console.log('== B · source scans ==');
const READ = /\.kwNum\b|\[\s*['"]kwNum['"]\s*\]/;
function readers(files) {
  return files.filter(([f]) => f !== 'config.js').filter(([, src]) => READ.test(code(src))).map(([f]) => f);
}
const ALL = JS.map(f => [f, rd(f)]);
T('B1 no file but config.js reads a row\'s kwNum', readers(ALL).length === 0, readers(ALL));   // 2026-12-18 (kwbook): was readers(ALL) itself — an array is always truthy, so B1 could never fail
T('B2 PLANTED: a screen that reads row.kwNum itself is caught',
  readers(ALL.map(([f, s]) => [f, f === 'browse.js' ? s + '\nvar _x = item.kwNum;\n' : s])).join(',') === 'browse.js', null);
// Every place the app builds "Var. <n>" / "Var <n>" from a variation must ask
// for the KW suffix on the same line. Listed exceptions are the edit form's
// stored VALUE (its option list, which the member picks from, carries the KW).
const VARLBL = /['"`](?:Var\.?|Variation) ?['"`] *\+ *[\w.()]*(?:variation|_rmVar|varNum|\bv\b|\bid\b|o\.v)/;
const VAR_EXEMPT = [
  "val: 'Var ' + (pd.variation || '—'), type: 'select'",   // the edit field's current value (its options carry the KW)
  "f.val = 'Var ' + o.v;",                                  // the same value after a pick
  "(f.key === 'variation' ? 'Var ' + inp.value : inp.value)", // the same value typed
  "onclick=\"_vpUse(",                                      // the "Use Variation 3" button — the card above it carries the KW
];
function unasked(files) {
  const out = [];
  files.forEach(([f, src]) => {
    if (f === 'config.js') return;
    code(src).split('\n').forEach((l, i) => {
      if (!VARLBL.test(l)) return;
      if (/rrKw|rrVarWithKw/.test(l)) return;
      if (VAR_EXEMPT.some(x => l.indexOf(x) >= 0)) return;
      out.push(f + ': ' + l.trim().slice(0, 120));
    });
  });
  return out;
}
T('B3 every "Var. <n>" label in the app asks for the KW suffix', unasked(ALL), []);
T('B4 PLANTED: a new "Var. " label without the KW suffix is caught',
  unasked(ALL.map(([f, s]) => [f, f === 'tools.js' ? s + "\nvar _y = 'Var. ' + p.variation;\n" : s])).length === 1, null);
const BR = code(rd('browse.js'));
T('B5 Browse search: the KW word sits right after the item number (so "425 kw4" is one run of text)',
  /const haystack = `\$\{item\.itemNum\} \$\{typeof rrKwSearchWords === 'function' \? rrKwSearchWords\(item\) : ''\}/.test(BR), null);
const AD = code(rd('app-data.js'));
T('B6 the catalog reader names the "KW #" column (header "kw")', /\['kwNum',\s*null, \['kw', 'kwnumber'\]\]/.test(AD), null);
T('B7 a copy shown on another variation\'s row drops that row\'s KW number', /variation: cv, varDesc: '', kwNum: ''/.test(AD), null);

// ── C + D · the real app ────────────────────────────────────────────────────
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  kw_numbers_tests needs playwright and it is not installed.'); process.exit(1); }

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const pg = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => r.request().url().startsWith('file://') ? r.continue() : r.abort());
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(800);

  const r = await pg.evaluate(async () => {
    const out = {};
    try { localStorage.removeItem('lv_show_kw'); localStorage.removeItem('lv_show_kw__at'); } catch (e) {}
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    const show = id => { document.querySelectorAll('.page').forEach(p => p.classList.remove('active')); document.getElementById(id).classList.add('active'); };

    // the catalog reader, from a real header row
    const hdr = ['Item Number', 'Item Type', 'Sub-Type', 'Unit', 'Powered/Dummy', 'Control', 'Road Name', 'Description', 'Gauge', 'Year Produced',
      'Variation #', 'Variation Details', 'Reference Link', 'Notes', 'Est. Market Value', 'Source', 'COTT Code', 'Original COTT Desc', 'Row ID', 'KW #'];
    const cm = buildMasterColMap(hdr);
    const parsed = parseMasterRow(['6464-425', 'Box Car', '', '', '', '', 'New Haven', 'Boxcar', 'O', '1956', '1', 'black body', '', '', '', 'COTT', '', '', 'R1', 'KW4'], 'Lionel PW - Items', cm);
    out.parsedKw = parsed.kwNum;
    const noKwTab = parseMasterRow(['2046', 'Steam Locomotive'], 'Lionel PW - Items', buildMasterColMap(hdr.slice(0, 19)));
    out.noKwColumn = noKwTab.kwNum;

    const ROW = (v, kw, extra) => Object.assign({ itemNum: '6464-425', variation: v, itemType: 'Box Car', roadName: 'New Haven', description: 'Boxcar',
      varDesc: 'black body ' + v, _era: 'pw', _tab: 'Lionel PW - Items', rowId: 'R425-' + v, kwNum: kw }, extra || {});
    state.masterData = [ROW('1', 'KW4'), ROW('2', 'KW5'), ROW('3', ''), ROW('4', 'KW15B'),
      { itemNum: '6464-1', variation: '1', itemType: 'Box Car', roadName: 'Western Pacific', description: 'Boxcar', varDesc: 'silver', _era: 'pw', _tab: 'Lionel PW - Items', rowId: 'R1-1', kwNum: 'KW4' },
      { itemNum: '2046', variation: '', itemType: 'Steam Locomotive', roadName: 'Lionel Lines', description: 'Hudson', _era: 'pw', _tab: 'Lionel PW - Items', rowId: 'R2046', kwNum: '' }];
    _rebuildMasterIndex();
    state.personalData = {}; state.wantData = {};

    // ── B2 · the beta door ([stated] Brad 2026-12-10 19:27 CT "make the kw beta only"):
    // NOT a beta tester → no Preferences row, and even a saved "true" reads OFF
    window._subState = { sub: 'active', features: [] };
    localStorage.setItem('lv_show_kw', 'true');
    out.nonBetaShown = rrKwShown();
    out.nonBetaTag = rrKwTag(state.masterData[0]);
    out.nonBetaQuery = rrKwFromQuery('425 kw4');
    show('page-prefs'); buildPrefsPage();
    out.nonBetaRow = !!document.getElementById('pref-row-kwshow');
    localStorage.removeItem('lv_show_kw'); localStorage.removeItem('lv_show_kw__at');
    // a beta tester (the Vault features row kw_numbers reaches them)
    window._subState = { sub: 'beta', features: ['kw_numbers'] };
    // 2026-12-18 (kwbook): KW numbers read ON only for an account that answered the
    // book question (the Vault keeps it; this device keeps a note naming the account).
    // This page plays a member who already answered it — kw_book_tests.js tests the question.
    state.user = Object.assign({}, state.user || {}, { email: 'kwtester@example.org' });
    localStorage.setItem(RR_KW_SHOW.passKey, JSON.stringify({ email: 'kwtester@example.org', at: 1 }));

    // ── C · switch off (the default) ──
    out.defaultOff = !rrKwShown();
    out.offTag = rrKwTag(state.masterData[0]);
    out.offCopy = rrKwForCopy({ itemNum: '6464-425', variation: '1', masterRowId: 'R425-1' });
    out.offFromQuery = rrKwFromQuery('425 kw4');
    out.offVarWithKw = rrVarWithKw({ itemNum: '6464-425', variation: '1', masterRowId: 'R425-1' });
    out.offExtract = _extractSearchItemNum('kw15 425');   // unchanged: the old rule

    show('page-prefs'); buildPrefsPage();
    const cb = document.getElementById('ptog-kwshow');
    out.hasSwitch = !!cb;
    out.checkedByDefault = !!(cb && cb.checked);
    const row = document.getElementById('pref-row-kwshow');
    const sec = row ? row.closest('.pref-section') : null;
    out.section = sec ? sec.querySelector('.pref-section-title').textContent.replace(/[▶\s]+$/, '').trim() : '';
    out.rowWords = row ? row.textContent.replace(/\s+/g, ' ').trim() : '';
    if (cb) { cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true })); }
    out.onStored = localStorage.getItem('lv_show_kw');
    out.onStamped = Number(localStorage.getItem('lv_show_kw__at')) > 0;
    out.onReads = rrKwShown();

    // ── C · switch on: the helpers ──
    out.tag = rrKwTag(state.masterData[0]);
    out.tagNone = rrKwTag(state.masterData[2]);
    out.tagB = rrKwTag(state.masterData[3]);
    out.tagJunk = rrKwTag({ kwNum: 'see book' });
    out.copy = rrKwForCopy({ itemNum: '6464-425', variation: '2', masterRowId: 'R425-2' });
    out.copyNoVar = rrKwForCopy({ itemNum: '6464-425', variation: '', masterRowId: 'R425-1' });   // saved "not sure": never borrows Var 1's KW
    out.copyOtherVar = rrKwForCopy({ itemNum: '6464-425', variation: '9', masterRowId: 'R425-1' });
    out.copyOtherNum = rrKwForCopy({ itemNum: '6464-1', variation: '1' });
    out.varWithKw = rrVarWithKw({ itemNum: '6464-425', variation: '1', masterRowId: 'R425-1' });
    out.suffix = rrKwSuffix('KW4');
    out.chip = rrKwChipHtml('KW4');
    out.chipEmpty = rrKwChipHtml('');
    out.fromQuery = [rrKwFromQuery('425 kw4'), rrKwFromQuery('KW 15b 6464-425'), rrKwFromQuery('kwik'), rrKwFromQuery('2046')];
    out.extract = [_extractSearchItemNum('kw15 425'), _extractSearchItemNum('425 kw15'), _extractSearchItemNum('kw15'), _extractSearchItemNum('6464-425 kw4')];

    // ── D · the Add search ──
    const sugg = async (q) => {
      try { openWizard('collection'); } catch (e) {}
      await new Promise(res => setTimeout(res, 250));
      wizard.tab = 'collection';
      let el = document.getElementById('wiz-suggestions');
      if (!el) { el = document.createElement('div'); el.id = 'wiz-suggestions'; document.body.appendChild(el); }
      updateItemSuggestions(q);
      return { html: el.innerHTML, typedKw: wizard.data._typedKw || '' };
    };
    const s1 = await sugg('425 kw4');
    out.s425kw4 = { has425: s1.html.indexOf('6464-425') >= 0, typedKw: s1.typedKw };
    const s2 = await sugg('kw15b 425');
    out.skw15b = { has425: s2.html.indexOf('6464-425') >= 0, typedKw: s2.typedKw };
    const s3 = await sugg('425 kw99');
    out.s425kw99 = s3.html.indexOf('6464-425') >= 0;

    // ── D · the variation cards: the KW chip, and the card a typed KW picks ──
    async function cards(data) {
      wizard.steps = [{ id: 'variation', title: 'Which variation is it?', type: 'variation', optional: true }, { id: 'zz', type: 'notes', optional: true }];
      wizard.step = 0; wizard.tab = 'collection';
      wizard.data = Object.assign({ itemNum: '6464-425' }, data || {});
      wizard.matchedItem = state.masterData[0];
      const _gs = window.getSteps; window.getSteps = () => wizard.steps;
      try { renderWizardStep(); } catch (e) { window.getSteps = _gs; return { err: e.message }; }
      window.getSteps = _gs;
      const b = document.getElementById('var-cards');
      return { chips: b ? [...b.querySelectorAll('.rr-kw-chip')].map(x => x.textContent) : null, picked: wizard.data.variation || '', row: wizard.matchedItem && wizard.matchedItem.rowId };
    }
    out.cardsOn = await cards({});
    out.cardsTyped = await cards({ _typedKw: 'KW5' });
    out.cardsTypedOnce = await cards({ _typedKw: 'KW5', _typedKwFor: '6464-425' });   // already used for this number: "not sure" stays not sure
    out.cardsTypedNone = await cards({ _typedKw: 'KW99' });

    // ── D · reports and the export ──
    state.personalData = { a: { itemNum: '6464-425', variation: '2', masterRowId: 'R425-2', owned: true, inventoryId: 'I1', row: 2 },
                           b: { itemNum: '2046', variation: '', masterRowId: 'R2046', owned: true, inventoryId: 'I2', row: 3 } };
    const colsOn = _rbColumns(null, null).map(c => c.key);
    out.rbOn = { has: colsOn.indexOf('kwCol'), afterVar: colsOn.indexOf('kwCol') === colsOn.indexOf('variation') + 1 };
    const exOn = rrFullExportTable(Object.values(state.personalData));
    const kwI = exOn.heads.indexOf(RR_KW_SHOW.exportHeader);
    out.exportOn = { col: kwI, vals: exOn.rows.map(rw => rw[kwI]) };

    // ── switch OFF again: nothing shows anywhere ──
    _prefSet('lv_show_kw', 'false');
    out.cardsOff = await cards({ _typedKw: 'KW5' });
    out.rbOff = _rbColumns(null, null).map(c => c.key).indexOf('kwCol');
    out.rbOffKept = _rbColumns(null, { colEnabled: { kwCol: true } }).map(c => c.key).indexOf('kwCol') >= 0;   // a saved report that shows it keeps the column
    out.exportOffHas = rrFullExportTable(Object.values(state.personalData)).heads.indexOf(RR_KW_SHOW.exportHeader);
    const sOff = await sugg('kw4');
    out.offTypedKw = sOff.typedKw;
    try { if (typeof closeWizard === 'function') closeWizard(); } catch (e) {}
    return out;
  });

  console.log('== C · the switch and the helpers (real app) ==');
  T('C1 the catalog reader picks up "KW #" by its header', r.parsedKw === 'KW4', r.parsedKw);
  T('C2 a tab without the column reads blank (never a neighbouring cell)', r.noKwColumn === '', r.noKwColumn);
  T('C2b NOT a beta tester: no Preferences row, and a saved "true" still shows nothing',
    r.nonBetaRow === false && r.nonBetaShown === false && r.nonBetaTag === '' && r.nonBetaQuery === '', [r.nonBetaRow, r.nonBetaShown, r.nonBetaTag, r.nonBetaQuery]);
  T('C3 the switch is OFF by default (for a beta tester)', r.defaultOff === true, r.defaultOff);
  T('C4 off: no KW tag, no copy KW, no typed KW, plain variation', r.offTag === '' && r.offCopy === '' && r.offFromQuery === '' && r.offVarWithKw === '1',
    [r.offTag, r.offCopy, r.offFromQuery, r.offVarWithKw]);
  T('C5 off: the Add search picks its number word exactly as before', r.offExtract === 'kw15', r.offExtract);
  T('C6 the switch is in Preferences → Display (not Collection), unticked', r.hasSwitch && !r.checkedByDefault && /^Display/.test(r.section), [r.hasSwitch, r.checkedByDefault, r.section]);
  T('C7 its words name the book and say what it does', /Show KW numbers/.test(r.rowWords) && /Everyone Loves Box Cars/.test(r.rowWords), r.rowWords);
  T('C8 ticking it stores "true", stamped so it follows the account', r.onStored === 'true' && r.onStamped && r.onReads === true, [r.onStored, r.onStamped, r.onReads]);
  T('C9 on: a row\'s KW tag; none for a row without one; B-variations kept; junk refused',
    r.tag === 'KW4' && r.tagNone === '' && r.tagB === 'KW15B' && r.tagJunk === '', [r.tag, r.tagNone, r.tagB, r.tagJunk]);
  T('C10 on: a copy gets ITS variation\'s KW', r.copy === 'KW5', r.copy);
  T('C11 a copy saved "not sure" (no variation) never borrows variation 1\'s KW', r.copyNoVar === '', r.copyNoVar);
  T('C12 a copy whose variation is not its row\'s gets no KW', r.copyOtherVar === '', r.copyOtherVar);
  T('C13 the same KW on another item number stays that number\'s', r.copyOtherNum === 'KW4', r.copyOtherNum);
  T('C14 reports print "1 · KW4"', r.varWithKw === '1 · KW4' && r.suffix === ' · KW4', [r.varWithKw, r.suffix]);
  T('C15 the chip shows the KW and says where it is from; nothing for no KW',
    /KW4<\/span>$/.test(r.chip) && /Everyone Loves Box Cars/.test(r.chip) && r.chipEmpty === '', [r.chip, r.chipEmpty]);
  T('C16 a typed KW is read ("kw4", "KW 15b"); other words are not', JSON.stringify(r.fromQuery) === JSON.stringify(['KW4', 'KW15B', '', '']), r.fromQuery);
  T('C17 a typed KW is never the item number ("kw15 425" is 425)', JSON.stringify(r.extract) === JSON.stringify(['425', '425', '', '6464-425']), r.extract);

  console.log('== D · the screens (real app, switch on) ==');
  T('D1 Add search "425 kw4" finds 6464-425 and remembers KW4', r.s425kw4.has425 && r.s425kw4.typedKw === 'KW4', r.s425kw4);
  T('D2 Add search "kw15b 425" (KW first) finds 6464-425', r.skw15b.has425 && r.skw15b.typedKw === 'KW15B', r.skw15b);
  T('D3 Add search with a KW the number does not have finds nothing for it', r.s425kw99 === false, r.s425kw99);
  T('D4 the variation cards carry each row\'s KW chip (none on the row without one)',
    JSON.stringify(r.cardsOn.chips) === JSON.stringify(['KW4', 'KW5', 'KW15B']) && r.cardsOn.picked === '', r.cardsOn);
  T('D5 a typed KW picks that card, and the add follows that variation\'s own row',
    r.cardsTyped.picked === '2' && r.cardsTyped.row === 'R425-2', r.cardsTyped);
  T('D6 …only once per number (back to "not sure" stays not sure)', r.cardsTypedOnce.picked === '', r.cardsTypedOnce);
  T('D7 a typed KW no card carries picks nothing', r.cardsTypedNone.picked === '', r.cardsTypedNone);
  T('D8 the Report Builder offers a KW # column right after Variation #', r.rbOn.has >= 0 && r.rbOn.afterVar, r.rbOn);
  T('D9 the full export adds "Catalog KW #": KW5 for the copy, blank for the Hudson',
    r.exportOn.col > 0 && r.exportOn.vals.indexOf('KW5') >= 0 && r.exportOn.vals.indexOf('') >= 0, r.exportOn);

  console.log('== E · switched off again ==');
  T('E1 off: no chips on the cards, and a typed KW picks nothing', r.cardsOff.chips && r.cardsOff.chips.length === 0 && r.cardsOff.picked === '', r.cardsOff);
  T('E2 off: no KW # column offered in the Report Builder…', r.rbOff === -1, r.rbOff);
  T('E3 …but a saved report that already shows it keeps it', r.rbOffKept === true, r.rbOffKept);
  T('E4 off: no KW column in the export', r.exportOffHas === -1, r.exportOffHas);
  T('E5 off: a typed "kw4" is not remembered', r.offTypedKw === '', r.offTypedKw);
  T('E6 no page errors', errs.length === 0, errs.slice(0, 3));

  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  console.log(fail ? 'FAILED' : 'PASSED');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + e.message); process.exit(1); });
