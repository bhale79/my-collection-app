#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// TEN HO TABS FROM TRAINZ — "Bowser HO", "Accurail HO", "InterMountain HO",
// "IHC HO", "Branchline HO", "Stewart HO", "Tichy HO", "Red Caboose HO",
// "Tyco HO" and "Other HO Brands" become visible to the app (hotabs, 2026-11-29).
// [stated] Brad 2026-11-28 17:39 CT "yes" to PLAN_2026-11-28_CYGVAN_HO_MAKERS.md,
// 18:00 CT "include everything we can", 2026-11-29 08:11 CT "yes" to the ten
// empty tabs (MASTER_EDIT_2026-11-29_TEN_HO_TABS.md), 08:27 CT "yes" to this
// build. Customer Cyg Van / Tony (HO). Until this change the Office Commit could
// not write to the tabs (it writes only to tabs the app lists) and no screen read them.
//
//   A  config, evaluated for real: every list a catalog must be on (the blmaahm
//      list) carries all ten, with the tabs' exact names. "Other HO Brands" is the
//      Other O Brands pattern: no maker of its own (each row's Manufacturer cell)
//   B  the maker words: whole words; "red caboose", "stewart" and "branch line"
//      are also ordinary words, so they name the maker only as the whole field or
//      in the maker's own name; search / typed words; Photo ID gives no home tab
//   D  a row's own Manufacturer cell keeps the catalog's spelling ("Central
//      Valley", not "Central valley") — _brandOfItem
//   C  real Chromium, the REAL app: a Bowser number tagged BOWSER · HO; the maker
//      filter keeps Bowser apart from another maker's same number; an Other HO
//      Brands row is tagged with its own maker; findMaster with the era asked
//   P  planted offenders — each turns its own check red
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function ok(n, c, x) { console.log((c ? 'PASS' : 'FAIL') + '  ' + n + (c ? '' : '  -> ' + (x || ''))); c ? pass++ : fail++; }
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
function plant(src, from, to, label) { if (src.indexOf(from) < 0) throw new Error('planted offender "' + label + '" no longer matches — update the test'); return src.replace(from, to); }
const J = (o) => String(JSON.stringify(o)).slice(0, 400);
const NEW = [
  { id: 'bowser_ho',        tab: 'Bowser HO',        mfr: 'Bowser' },
  { id: 'accurail_ho',      tab: 'Accurail HO',      mfr: 'Accurail' },
  { id: 'intermountain_ho', tab: 'InterMountain HO', mfr: 'InterMountain' },
  { id: 'ihc_ho',           tab: 'IHC HO',           mfr: 'IHC' },
  { id: 'branchline_ho',    tab: 'Branchline HO',    mfr: 'Branchline' },
  { id: 'stewart_ho',       tab: 'Stewart HO',       mfr: 'Stewart' },
  { id: 'tichy_ho',         tab: 'Tichy HO',         mfr: 'Tichy' },
  { id: 'redcaboose_ho',    tab: 'Red Caboose HO',   mfr: 'Red Caboose' },
  { id: 'tyco_ho',          tab: 'Tyco HO',          mfr: 'Tyco' },
  { id: 'other_ho',         tab: 'Other HO Brands',  mfr: '' },
];
// Bowser, Tyco and Other HO Brands reach back into the postwar years: the research
// page lists them under Postwar as well as Modern (the AHM pattern).
const RESEARCH_PW = ['bowser_ho', 'tyco_ho', 'other_ho'];
function world(files) {
  const ctx = { window: {}, console, localStorage: undefined, navigator: { userAgent: 'test' }, location: { hostname: 'test', search: '', origin: 'https://test' }, document: undefined,
    setTimeout() {}, setInterval() {}, addEventListener() {} };
  ctx.window.addEventListener = function () {};
  vm.createContext(ctx);
  vm.runInContext(files['config.js'] + '\n;window.__cfg = { ERAS, REAL_ERA_IDS, ERA_SCALE, ERA_TABS, RR_MAKER_WORDS, RR_MAKER_ALIASES, RETIRED_ERA_IDS, LOOKUP_ONLY_ERAS, _rrMakerHit, MANUAL_MANUFACTURERS: window.MANUAL_MANUFACTURERS };', ctx);
  vm.runInContext(files['onboarding-config.js'] + '\n;window.__wic = WHAT_I_COLLECT;', ctx);
  vm.runInContext(files['era-badges-config.js'] + '\n;window.__badges = ERA_BADGES;', ctx);
  const bc = files['barcode.js'], s = bc.indexOf('function eraSupportsBarcode'), e = bc.indexOf('window.eraSupportsBarcode');
  vm.runInContext(bc.slice(s, e) + '\n;window.__bc = eraSupportsBarcode;', ctx);
  const wp = files['wizard-photos.js'], ws = wp.indexOf('function _eraForMfr('), we = wp.indexOf('\n}\n', ws) + 3;
  vm.runInContext(wp.slice(ws, we) + '\n;window.__eraForMfr = _eraForMfr;', ctx);
  return { CFG: ctx.window.__cfg, WIC: ctx.window.__wic, BADGES: ctx.window.__badges, BC: ctx.window.__bc, EFM: ctx.window.__eraForMfr, files };
}
const FILES = {}; ['config.js', 'onboarding-config.js', 'era-badges-config.js', 'browse.js', 'research.js', 'item-search-filters-config.js', 'app.js', 'wizard-photos.js', 'wizard-suggestions.js', 'barcode.js'].forEach(f => FILES[f] = read(f));
function checksA(W) {
  const r = [];
  const { CFG, WIC, BADGES, BC, files } = W;
  const badges = BADGES.shortLabel || {};
  const bl = (files['app.js'].match(/var _BRAND_LABELS = \{[^\n]*\}/) || [''])[0];
  const rs = files['research.js'], ri = rs.indexOf('var ERA_GROUP'), rg = rs.slice(ri, ri + 2600);
  const rsPw = (rg.match(/pw:\s*\[([^\]]*)\]/) || ['', ''])[1], rsModern = (rg.match(/modern:\s*\[([^\]]*)\]/) || ['', ''])[1];
  NEW.forEach(e => {
    const d = CFG.ERAS[e.id] || {};
    r.push(['A ' + e.id + ': ERAS, label = prefix = the tab name "' + e.tab + '", maker "' + e.mfr + '", years All', d.label === e.tab && d.prefix === e.tab && d.manufacturer === e.mfr && d.years === 'All', J(d)]);
    r.push(['A ' + e.id + ': REAL_ERA_IDS (or the index never fetches the tab and the Office Commit refuses it)', CFG.REAL_ERA_IDS.indexOf(e.id) >= 0]);
    r.push(['A ' + e.id + ': not retired, not lookup-only (a catalog the member browses)', CFG.RETIRED_ERA_IDS.indexOf(e.id) < 0 && CFG.LOOKUP_ONLY_ERAS.indexOf(e.id) < 0]);
    r.push(['A ' + e.id + ': ERA_SCALE HO', CFG.ERA_SCALE[e.id] === 'HO', CFG.ERA_SCALE[e.id]]);
    r.push(['A ' + e.id + ': ERA_TABS items = the tab name', (CFG.ERA_TABS[e.id] || {}).items === e.tab, J(CFG.ERA_TABS[e.id])]);
    r.push(['A ' + e.id + ': a badge of its own (no other era uses it)', !!badges[e.id] && Object.keys(badges).filter(k => badges[k] === badges[e.id]).length === 1, J(badges[e.id])]);
    r.push(['A ' + e.id + ': What I Collect — in the era order, under scale "ho", with a colour', WIC.eraOrder.indexOf(e.id) >= 0 && JSON.stringify(WIC).indexOf('"' + e.id + '":"ho"') >= 0 && !!WIC.eraColors[e.id], J([WIC.eraOrder.indexOf(e.id), WIC.eraColors[e.id]])]);
    if (e.mfr) {
      r.push(['A ' + e.id + ': the maker choice key = its maker lowercased (an allow-list — a mismatch HIDES the tab)', !!(WIC.MANUFACTURERS || {})[e.mfr.toLowerCase()] && WIC.MANUFACTURERS[e.mfr.toLowerCase()].label === e.mfr]);
      r.push(['A ' + e.id + ': the brand label "' + e.mfr + '" (_BRAND_LABELS)', bl.indexOf("'" + e.mfr.toLowerCase() + "':'" + e.mfr + "'") >= 0 || new RegExp("[{ ,]" + e.mfr.toLowerCase() + ":'" + e.mfr + "'").test(bl), bl.slice(-200)]);
      r.push(['A ' + e.id + ': the hand-entry maker list spells it "' + e.mfr + '" (a hand-added piece can later match the catalog)', (CFG.MANUAL_MANUFACTURERS.all || []).indexOf(e.mfr) >= 0]);
    } else {
      r.push(['A ' + e.id + ': no maker of its own (each row names its maker — the Other O Brands pattern), so no maker choice key', !d.manufacturer]);
    }
    r.push(['A ' + e.id + ': Master Catalog browse group (modern — the rows carry no years)', new RegExp('\\b' + e.id + ":\\s*'modern'").test(files['browse.js'])]);
    r.push(['A ' + e.id + ': the research page — Modern' + (RESEARCH_PW.indexOf(e.id) >= 0 ? ' and Postwar' : ' only'),
      rsModern.indexOf("'" + e.id + "'") >= 0 && (rsPw.indexOf("'" + e.id + "'") >= 0) === (RESEARCH_PW.indexOf(e.id) >= 0)]);
    r.push(['A ' + e.id + ': barcode lookup OFF (the Trainz rows carry no barcodes)', BC(e.id) === false, String(BC(e.id))]);
  });
  return r;
}
console.log('\n== A · config, for real ==');
checksA(world(FILES)).forEach(c => ok(c[0], c[1], c[2]));

console.log('\n== B · the maker words ==');
function checksB(W) {
  const hit = (s) => { const h = W.CFG._rrMakerHit(s); return h ? h[1] : ''; };
  const all = (list, want) => list.every(s => hit(s) === want);
  const none = (list, want) => list.every(s => hit(s) !== want);
  const sf = W.files['item-search-filters-config.js'], ws = W.files['wizard-suggestions.js'];
  const sfStop = (sf.match(/searchStopWords:\s*\[([\s\S]*?)\]/) || ['', ''])[1].replace(/\/\/[^\n]*/g, '');
  const wsWords = (ws.match(/var _MFR_WORDS = \{[^\n]*\}/) || [''])[0];
  const tabMakers = NEW.filter(e => e.mfr);
  return [
    ['B1 each maker\'s own name reads as that maker', tabMakers.every(e => hit(e.mfr) === e.mfr.toLowerCase()), J(tabMakers.map(e => hit(e.mfr)))],
    ['B2 longer forms: "Bowser 41234 HO Boxcar", "Inter Mountain", "Intermountain Railway", "International Hobby Corp", "Branchline Trains", "Stewart Hobbies", "Tichy Train Group", "Red Caboose Inc", "Tyco 327 HO Caboose"',
      hit('Bowser 41234 HO Boxcar') === 'bowser' && hit('Inter Mountain') === 'intermountain' && hit('Intermountain Railway') === 'intermountain' && hit('International Hobby Corp') === 'ihc'
      && hit('Branchline Trains') === 'branchline' && hit('Stewart Hobbies') === 'stewart' && hit('Tichy Train Group') === 'tichy' && hit('Red Caboose Inc') === 'red caboose' && hit('Tyco 327 HO Caboose') === 'tyco',
      J(['Bowser 41234 HO Boxcar', 'Inter Mountain', 'International Hobby Corp', 'Stewart Hobbies', 'Red Caboose Inc'].map(hit))],
    ['B3 ordinary words are NOT the maker: "a red caboose", "Lionel 6257 red caboose" (Lionel), "Martha Stewart", "Stewart & Stevenson", "Branch Line Caboose", "Tycoon", "Bowsers", "Tichyville"',
      none(['a red caboose', 'Lionel 6257 red caboose', 'NYC red caboose 1950'], 'red caboose') && hit('Lionel 6257 red caboose') === 'lionel'
      && none(['Martha Stewart', 'Stewart & Stevenson', 'Jimmy Stewart Station'], 'stewart') && none(['Branch Line Caboose', 'branch line depot'], 'branchline')
      && none(['Tycoon'], 'tyco') && none(['Bowsers'], 'bowser') && none(['Tichyville'], 'tichy'),
      J(['a red caboose', 'Martha Stewart', 'Stewart & Stevenson', 'Branch Line Caboose', 'Tycoon'].map(hit))],
    ['B4 the spellings on a submission settle on the maker', W.CFG.RR_MAKER_ALIASES['inter mountain'] === 'intermountain' && W.CFG.RR_MAKER_ALIASES['international hobby corp'] === 'ihc'
      && W.CFG.RR_MAKER_ALIASES['branchline trains'] === 'branchline' && W.CFG.RR_MAKER_ALIASES['stewart hobbies'] === 'stewart' && W.CFG.RR_MAKER_ALIASES['tichy train group'] === 'tichy'],
    ['B5 search maker words: bowser, accurail, intermountain, ihc, tichy, tyco ("1050 accurail" finds Accurail\'s 1050)', ['bowser', 'accurail', 'intermountain', 'ihc', 'tichy', 'tyco'].every(w => sfStop.indexOf("'" + w + "'") >= 0)],
    ['B6 …but NOT "stewart", "red", "caboose" or "branchline" (a person, a road, any red caboose, Lionel\'s "Branchline Water Tank Kit")', ['stewart', 'red', 'caboose', 'branchline'].every(w => sfStop.indexOf("'" + w + "'") < 0)],
    ['B7 typed in the Add box, the six one-word makers filter to that maker; "red caboose", "stewart" and "branchline" do not ("lionel red caboose" stays Lionel; "branchline water tank" still finds Lionel\'s kit)',
      /\bbowser:'Bowser'/.test(wsWords) && /\baccurail:'Accurail'/.test(wsWords) && /\bintermountain:'InterMountain'/.test(wsWords) && /\bihc:'IHC'/.test(wsWords)
      && /\btichy:'Tichy'/.test(wsWords) && /\btyco:'Tyco'/.test(wsWords) && !/red caboose/.test(wsWords) && !/stewart/.test(wsWords) && !/branchline/.test(wsWords), wsWords.slice(0, 300)],
    ['B8 Photo ID gives none of the ten makers a home tab (each also made N, O or S — a one-tab hint would file those as HO)', tabMakers.every(e => W.EFM(e.mfr) === '' && W.EFM(e.mfr.toLowerCase()) === '') && W.EFM('atlas') === 'atlas',
      J(tabMakers.map(e => W.EFM(e.mfr.toLowerCase())))],
  ];
}
checksB(world(FILES)).forEach(c => ok(c[0], c[1], c[2]));

console.log('\n== D · a row\'s own Manufacturer cell keeps the catalog\'s spelling ==');
function brandWorld(files) {
  // _brandOfItem / _brandLabel / _manufacturerOfItem / _manufacturerOfEra / _BRAND_LABELS, from app.js as shipped
  const ctx = { window: {}, console };
  vm.createContext(ctx);
  vm.runInContext(files['config.js'].slice(0, 0) + 'var ERAS = ' + JSON.stringify(world(files).CFG.ERAS) + ';', ctx);
  const a = files['app.js'];
  const grab = (startTok, endTok) => { const s = a.indexOf(startTok); const e = a.indexOf(endTok, s); if (s < 0 || e < 0) throw new Error('app.js moved: ' + startTok); return a.slice(s, e); };
  vm.runInContext(grab('function _manufacturerOfEra(', '// ── v0.9.1935'), ctx);
  vm.runInContext(grab('var _BRAND_LABELS = ', "if (typeof window !== 'undefined') { window._brandOfItem"), ctx);
  return (item) => ctx._brandOfItem(item);
}
function checksD(files) {
  const B = brandWorld(files);
  return [
    ['D1 an Other HO Brands row: "Central Valley", "Lee Town", "Northeastern Scale Models", "Ye Olde Huff N Puff" — as the catalog spells them',
      B({ _era: 'other_ho', manufacturer: 'Central Valley' }) === 'Central Valley' && B({ _era: 'other_ho', manufacturer: 'Lee Town' }) === 'Lee Town'
      && B({ _era: 'other_ho', manufacturer: 'Northeastern Scale Models' }) === 'Northeastern Scale Models' && B({ _era: 'other_ho', manufacturer: 'Ye Olde Huff N Puff' }) === 'Ye Olde Huff N Puff',
      J([B({ _era: 'other_ho', manufacturer: 'Central Valley' }), B({ _era: 'other_ho', manufacturer: 'Lee Town' })])],
    ['D2 an Other O Brands row keeps "Industrial Rail" too (it said "Industrial rail")', B({ _era: 'other_o', manufacturer: 'Industrial Rail' }) === 'Industrial Rail', B({ _era: 'other_o', manufacturer: 'Industrial Rail' })],
    ['D3 the ten tabs\' own rows: IHC, InterMountain, Red Caboose, Bowser (from the tab\'s maker, no cell)',
      B({ _era: 'ihc_ho' }) === 'IHC' && B({ _era: 'intermountain_ho' }) === 'InterMountain' && B({ _era: 'redcaboose_ho' }) === 'Red Caboose' && B({ _era: 'bowser_ho' }) === 'Bowser',
      J([B({ _era: 'ihc_ho' }), B({ _era: 'intermountain_ho' }), B({ _era: 'redcaboose_ho' })])],
    ['D4 a known label still wins ("lionel" cell → Lionel, "IHC" cell → IHC); an all-lowercase unknown cell keeps the old fallback ("industrial rail" → "Industrial rail")',
      B({ manufacturer: 'lionel' }) === 'Lionel' && B({ manufacturer: 'IHC' }) === 'IHC' && B({ manufacturer: 'industrial rail' }) === 'Industrial rail',
      J([B({ manufacturer: 'lionel' }), B({ manufacturer: 'industrial rail' })])],
    ['D5 a hand-added piece with no maker still has none', B({ era: 'Manual' }) === ''],
  ];
}
checksD(FILES).forEach(c => ok(c[0], c[1], c[2]));

console.log('\n== Y · the Office files a one-tab maker\'s submission only when the scale fits ==');
function ymWorld(files) {
  const W = world(files);
  const ctx = { ERAS: W.CFG.ERAS, ERA_TABS: W.CFG.ERA_TABS, ERA_SCALE: W.CFG.ERA_SCALE, RR_OTHER_O_BRANDS: ['red caboose', 'kmt'], rrNumBare: (n) => String(n || ''),
    rrMakerNorm: (m) => { const k = String(m || '').trim().toLowerCase().replace(/\s+/g, ' '); return W.CFG.RR_MAKER_ALIASES[k] || k; } };
  vm.createContext(ctx);
  const y = read('yardmaster.js'), s0 = y.indexOf('  function _ymMakerNorm('), e0 = y.indexOf('  // v0.9.1714: the no-tab flag says WHY');
  if (s0 < 0 || e0 < 0) throw new Error('yardmaster.js moved');
  vm.runInContext(y.slice(s0, e0) + '\n;this.__tabFor = _ymTabFor;', ctx);
  return ctx.__tabFor;
}
function checksY(files) {
  const T = ymWorld(files);
  return [
    ['Y1 "Bowser", "70 Ton Hopper" → Bowser HO; "Accurail", "HO Scale 40\' Boxcar" → Accurail HO', T('Bowser', '1', '70 Ton Hopper') === 'Bowser HO' && T('Accurail', '1', 'HO Scale 40\' Boxcar') === 'Accurail HO', T('Bowser', '1', '70 Ton Hopper')],
    ['Y2 "Bowser", "N Scale 40\' Boxcar" / "InterMountain", "O Scale Reefer" → NO tab (flagged for a person)', T('Bowser', '1', 'N Scale 40\' Boxcar') === '' && T('InterMountain', '1', 'O Scale Reefer') === '', J([T('Bowser', '1', 'N Scale 40\' Boxcar'), T('InterMountain', '1', 'O Scale Reefer')])],
    ['Y4 "Kid\'s scale" is not S scale: "Bowser", "Kid\'s scale house" keeps Bowser HO', T('Bowser', '1', "Kid's scale house") === 'Bowser HO', T('Bowser', '1', "Kid's scale house")],
    ['Y3 "Red Caboose", "O gauge caboose" → Other O Brands (the small-O-brands list still answers); plain "Red Caboose" → Red Caboose HO', T('Red Caboose', '1', 'O gauge caboose') === 'Other O Brands' && T('Red Caboose', '1', 'Tank car kit') === 'Red Caboose HO', J([T('Red Caboose', '1', 'O gauge caboose'), T('Red Caboose', '1', 'Tank car kit')])],
  ];
}
checksY(FILES).forEach(c => ok(c[0], c[1], c[2]));

console.log('\n== P · planted (config) ==');
{
  const redA = (files, re) => checksA(world(files)).some(c => !c[1] && re.test(c[0]));
  const redB = (files, re) => checksB(world(files)).some(c => !c[1] && re.test(c[0]));
  const redD = (files, re) => checksD(files).some(c => !c[1] && re.test(c[0]));
  const F = (file, from, to, label) => Object.assign({}, FILES, { [file]: plant(FILES[file], from, to, label) });
  ok('P1 PLANTED (Other HO Brands left off REAL_ERA_IDS): A goes red', redA(F('config.js', ", 'tyco_ho', 'other_ho', 'walthers_ho',", ", 'tyco_ho', 'walthers_ho',", 'REAL_ERA_IDS'), /other_ho: REAL_ERA_IDS/));
  ok('P2 PLANTED (the maker choice keyed "red-caboose"): A goes red', redA(F('onboarding-config.js', "    'red caboose':   { id: 'red caboose'", "    'red-caboose':   { id: 'red caboose'", 'maker key'), /redcaboose_ho: the maker choice/));
  ok('P3 PLANTED (a tab name that is not the sheet\'s — "Intermountain HO"): A goes red', redA(F('config.js', "  intermountain_ho: { items: 'InterMountain HO' },", "  intermountain_ho: { items: 'Intermountain HO' },", 'tab name'), /intermountain_ho: ERA_TABS/));
  ok('P4 PLANTED (Tichy HO left off ERA_SCALE): A goes red', redA(F('config.js', " tichy_ho: 'HO',", "", 'ERA_SCALE'), /tichy_ho: ERA_SCALE/));
  ok('P5 PLANTED (IHC HO\'s maker written "Ihc"): A goes red', redA(F('config.js', "prefix: 'IHC HO',           manufacturer: 'IHC' }", "prefix: 'IHC HO',           manufacturer: 'Ihc' }", 'ERAS maker'), /ihc_ho: ERAS/));
  ok('P6 PLANTED (Tyco HO given Bowser\'s badge): A goes red', redA(F('era-badges-config.js', "    tyco_ho:          'TYCHO',", "    tyco_ho:          'BOWHO',", 'badge'), /tyco_ho: a badge/));
  ok('P7 PLANTED (no "InterMountain" brand label — the fallback says "Intermountain"): A goes red', redA(F('app.js', " intermountain:'InterMountain',", "", 'brand label'), /intermountain_ho: the brand label/));
  ok('P8 PLANTED (Branchline HO left out of the browse groups — its year-less rows hide behind the period chips): A goes red', redA(F('browse.js', "  branchline_ho:    'modern',\n", "", 'browse group'), /branchline_ho: Master Catalog browse/));
  ok('P9 PLANTED (Stewart HO left out of the What I Collect era order): A goes red', redA(F('onboarding-config.js', "                'stewart_ho', 'tichy_ho',", "                'tichy_ho',", 'era order'), /stewart_ho: What I Collect/));
  ok('P10 PLANTED (Accurail HO put on the barcode list): A goes red', redA(F('barcode.js', "'blma_n','blma_ho','blma_z'];", "'blma_n','blma_ho','blma_z','accurail_ho'];", 'barcode list'), /accurail_ho: barcode lookup/));
  ok('P11 PLANTED (Tyco left out of the research page\'s Postwar group): A goes red', redA(F('research.js', "'ahm_ho', 'bowser_ho', 'tyco_ho', 'other_ho',", "'ahm_ho', 'bowser_ho', 'other_ho',", 'research pw'), /tyco_ho: the research page/));
  ok('P12 PLANTED ("red caboose" anywhere in the words names the maker): B goes red', redB(F('config.js', "[/^\\s*red\\s+caboose\\s*$|\\bred\\s+caboose\\s+inc\\b|^\\s*red\\s+caboose\\s+(?:ho\\b|rc[\\s\\-]?\\d)/i, 'red caboose', 'Red Caboose']", "[/\\bred\\s+caboose\\b/i, 'red caboose', 'Red Caboose']", 'maker word'), /^B3/));
  ok('P13 PLANTED ("stewart" anywhere names the maker): B goes red', redB(F('config.js', "[/^\\s*stewart\\s*$|\\bstewart\\s+hobbies\\b|^\\s*stewart\\s+(?:ho\\b|kit)/i, 'stewart', 'Stewart']", "[/\\bstewart\\b/i, 'stewart', 'Stewart']", 'maker word'), /^B3/));
  ok('P14 PLANTED ("branch line" as two words names the maker): B goes red', redB(F('config.js', "[/\\bbranchline\\b/i, 'branchline', 'Branchline']", "[/\\bbranch[\\s\\-]?line\\b/i, 'branchline', 'Branchline']", 'maker word'), /^B3/));
  ok('P15 PLANTED (Photo ID sends every Bowser read to the HO tab): B goes red', redB(F('wizard-photos.js', "gargraves: 'gargraves', 'gar graves': 'gargraves',", "gargraves: 'gargraves', 'gar graves': 'gargraves', bowser: 'bowser_ho',", 'Photo ID map'), /^B8/));
  ok('P16 PLANTED ("stewart" made a search stop word): B goes red', redB(F('item-search-filters-config.js', "'tichy', 'tyco',   // hotabs", "'tichy', 'tyco', 'stewart',   // hotabs", 'stop word'), /^B6/));
  ok('P16b PLANTED ("accurail" left off the search words): B goes red', redB(F('item-search-filters-config.js', "    'bowser', 'accurail', 'intermountain',", "    'bowser', 'intermountain',", 'stop word accurail'), /^B5/));
  ok('P16c PLANTED ("branchline" typed as a maker again): B goes red', redB(F('wizard-suggestions.js', " ihc:'IHC', tichy:", " ihc:'IHC', branchline:'Branchline', tichy:", 'typed branchline'), /^B7/));
  ok('P16d PLANTED ("tyco" not a typed maker word): B goes red', redB(F('wizard-suggestions.js', " tyco:'Tyco', kline:", " kline:", 'typed tyco'), /^B7/));
  ok('P16e PLANTED (the hand-entry maker list spells it "Intermountain"): A goes red', redA(F('config.js', "'IHC', 'Industrial Rail', 'InterMountain', 'Ives',", "'IHC', 'Industrial Rail', 'Intermountain', 'Ives',", 'manual makers'), /intermountain_ho: the hand-entry/));
  ok('P16f PLANTED (Accurail HO left out of the research page\'s Modern group): A goes red', redA(F('research.js', "    'bowser_ho', 'accurail_ho', 'intermountain_ho',", "    'bowser_ho', 'intermountain_ho',", 'research modern'), /accurail_ho: the research page/));
  ok('P16g PLANTED (the scale check dropped — a Bowser N car filed on Bowser HO): Y goes red', checksY(Object.assign({}, FILES)).length && (function () { const y = read('yardmaster.js'); const bad = plant(y, "    if (one && !_ymScaleClash(one, desc)) return one;", "    if (one) return one;", 'scale clash'); const T = (function () { const W = world(FILES); const ctx = { ERAS: W.CFG.ERAS, ERA_TABS: W.CFG.ERA_TABS, ERA_SCALE: W.CFG.ERA_SCALE, RR_OTHER_O_BRANDS: [], rrNumBare: (n) => n, rrMakerNorm: (m) => String(m).toLowerCase() }; vm.createContext(ctx); vm.runInContext(bad.slice(bad.indexOf('  function _ymMakerNorm('), bad.indexOf('  // v0.9.1714: the no-tab flag says WHY')) + '\n;this.__t = _ymTabFor;', ctx); return ctx.__t; })(); return T('Bowser', '1', 'N Scale 40\' Boxcar') === 'Bowser HO'; })());
  ok('P17 PLANTED (the row\'s own spelling dropped — back to the first-letter fallback): D goes red', redD(F('app.js', "  if (!_BRAND_LABELS[k] && item.manufacturer && /[A-Z]/.test(String(item.manufacturer))) return String(item.manufacturer).trim();\n", "", '_brandOfItem'), /^D1/));
  ok('P18 PLANTED (the row\'s cell beats a known label — "lionel" saved lowercase): D goes red', redD(F('app.js', "  if (!_BRAND_LABELS[k] && item.manufacturer && /[A-Z]/.test(String(item.manufacturer)))", "  if (item.manufacturer)", '_brandOfItem label'), /^D4/));
}

// ═════ C · real Chromium, the real app ═════════════════════════════════════
let chromium;
try { chromium = require('playwright').chromium; } catch (e) { console.log('FAILED  —  hotabs_tests needs playwright'); process.exit(1); }
const L = (tab, era, num, type, desc, extra) => Object.assign({ _tab: tab, _era: era, itemNum: num, itemType: type, description: desc, subType: '', unit: '', poweredDummy: '', roadName: '',
  variation: '', varDesc: '', yearProd: '', gauge: 'HO', rowId: (era + num).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) }, extra || {});
const ROWS = [
  // rows as the Office will write them (from the 2026-11-29 batches)
  L('Accurail HO', 'accurail_ho', '3125', 'Boxcar', "Wabash 40' Plug Door Box Car", { roadName: 'Wabash (WAB)', rowId: 'ACC3125XXX' }),
  L('Bowser HO', 'bowser_ho', '24538', 'Diesel Locomotive', 'New York Central U25b Diesel Locomotive #2561 with Sound', { roadName: 'New York Central (NYC)', rowId: 'BOW24538XX' }),
  L('Other HO Brands', 'other_ho', '1900', 'Accessory', 'Double-Track Heavy-Duty Laced-Truss Bridge Kit', { manufacturer: 'Central Valley', rowId: 'OHB1900CVM' }),
  // stand-ins: another HO maker using the same number — the number alone must never decide
  L('Atlas HO', 'atlas_ho', '3125', 'Hopper', "An Atlas HO stand-in sharing Accurail's number", { rowId: 'ATLHO3125X' }),
  // the real case the review found: Bowser O rows on Other O Brands (each names Bowser in its own cell)
  L('Other O Brands', 'other_o', '9001', 'Boxcar', 'A Bowser O stand-in', { manufacturer: 'Bowser', gauge: 'O', rowId: 'OOBOW9001X' }),
  L('Other O Brands', 'other_o', '9002', 'Boxcar', 'An Industrial Rail stand-in', { manufacturer: 'Industrial Rail', gauge: 'O', rowId: 'OOIDR9002X' }),
];
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
async function openApp(browser, served) {
  const ctx = await browser.newContext(PHONE); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await ctx.route('**', r => { const u = r.request().url(); if (!u.startsWith('file://') && !u.startsWith('about:')) return r.abort();
    const name = u.split('?')[0].split('/').pop(); if (served && served[name] != null) return r.fulfill({ body: served[name], contentType: 'application/javascript' }); return r.continue(); });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(700);
  return { ctx, pg, errs };
}
async function road(pg) {
  await pg.evaluate((ROWS) => {
    state.masterData = ROWS.map(r => Object.assign({}, r)); _rebuildMasterIndex(); state.companionData = []; state.setData = [{ setNum: '9999', items: [] }];
    if (typeof buildPartnerMap === 'function') buildPartnerMap();
    state.personalData = {}; state.isData = {}; state.personalSheetId = 'SHEET'; _currentEra = 'all'; state.user = { name: 'Tester', email: 'tester@example.com' };
    window.showToast = () => {}; window.rrMaybeShowAddHelp = () => {}; window._getAllErasMasterForSearch = async () => {}; window._allErasSearchCache = null;
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none'; document.getElementById('app').classList.add('active');
  }, ROWS);
  const step = (num, mfr) => pg.evaluate(async ([num, mfr]) => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    try { localStorage.removeItem('lv_add_mfr'); localStorage.removeItem('lv_add_era'); localStorage.removeItem('lv_add_scale'); if (mfr) localStorage.setItem('lv_add_mfr', mfr); } catch (e) {}
    if (typeof _doCloseWizard === 'function' && wizard && wizard.steps && wizard.steps.length) { try { _doCloseWizard(); } catch (e) {} }
    await openWizard('collection'); wizard.data._era = 'all'; await sleep(150);
    for (let k = 0; k < 4 && (wizard.steps[wizard.step] || {}).type !== 'itemNumGrouping'; k++) { await wizardNext(); await sleep(120); }
    const i = document.getElementById('wiz-input'); i.value = num; i.dispatchEvent(new Event('input', { bubbles: true })); await sleep(800);
    const rows = Array.from(document.querySelectorAll('#wiz-suggestions [data-idx]')).map(r => r.textContent.replace(/\s+/g, ' ').trim());
    return { rows, held: wizard.matchedItem ? wizard.matchedItem.rowId : '' };
  }, [num, mfr || '']);
  const fm = await pg.evaluate(() => { const g = (n, era) => { const m = findMaster(n, '', era ? { era } : undefined); return m ? m.rowId : ''; };
    const af = (st) => { window._phState = () => st; const f = rrActiveFilter(); return f ? { era: f.era, eras: f.eras, rowMaker: f.rowMaker || '' } : null; };
    const pref = rrReaderPreferFrom({ manufacturer: 'Bowser', scale: 'O' });
    return { acc: g('3125', 'accurail_ho'), atl: g('3125', 'atlas_ho'), cv: g('1900', 'other_ho'), maker: (typeof rrMakerOf === 'function') ? rrMakerOf({ row: state.masterData[2] }) : '',
      rowEras: rrErasOfRowMaker('Bowser'), rowErasAcc: rrErasOfRowMaker('Accurail'), rowErasIdr: rrErasOfRowMaker('Industrial Rail'),
      chipsHO: rrErasMatchingChips({ manufacturer: 'bowser', scale: 'ho', era: 'any' }), chipsO: rrErasMatchingChips({ manufacturer: 'bowser', scale: 'o', era: 'any' }),
      afHO: af({ manufacturer: 'bowser', scale: 'ho', era: 'any' }), afO: af({ manufacturer: 'bowser', scale: 'o', era: 'any' }),
      split: (function () { window._phState = () => ({ manufacturer: 'bowser', scale: 'o', era: 'any' }); const sp = rrSplitByFilter([state.masterData[4], state.masterData[5]]); return sp.inEra.map(r => r.rowId); })(),
      prefEras: pref && pref.eras, fitsBow: rrRowFitsPrefer(state.masterData[4], pref), fitsIdr: rrRowFitsPrefer(state.masterData[5], pref) }; });
  return { fm, bow: await step('24538'), cv: await step('1900'), mfrAcc: await step('3125', 'Accurail'), typed: await step('3125 accurail') };
}
(async () => {
  const ex = '/opt/pw-browsers/chromium'; const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  try {
    console.log('\n== C · the real app ==');
    const { ctx, pg, errs } = await openApp(browser, null);
    const R = await road(pg).catch(e => ({ err: String(e && e.stack || e) }));
    if (R.err) ok('the road runs', false, R.err);
    else {
      ok('C1 24538 → tagged BOWSER · HO', R.bow.rows.length >= 1 && /^24538\s*BOWSER\s*·\s*HO/i.test(R.bow.rows[0]), J(R.bow.rows));
      ok('C2 an Other HO Brands row is tagged with its OWN maker: 1900 → CENTRAL VALLEY · HO', /^1900\s*CENTRAL VALLEY\s*·\s*HO/i.test(R.cv.rows[0] || ''), J(R.cv.rows));
      ok('C3 maker filter "Accurail", typing 3125 (Atlas HO uses 3125 too) → only the Accurail row', R.mfrAcc.rows.length >= 1 && R.mfrAcc.rows.every(t => /^3125\s*ACCURAIL\s*·/i.test(t)), J(R.mfrAcc.rows));
      ok('C4 typed "3125 accurail" → only the Accurail row', R.typed.rows.length >= 1 && R.typed.rows.every(t => /ACCURAIL/i.test(t)), J(R.typed.rows));
      ok('C5 findMaster with the era asked: 3125 → Accurail HO or Atlas HO, never crossed; 1900 → the Central Valley row', R.fm.acc === 'ACC3125XXX' && R.fm.atl === 'ATLHO3125X' && R.fm.cv === 'OHB1900CVM', J(R.fm));
      ok('C6 the saved maker of the Central Valley row is "Central Valley" (rrMakerOf)', R.fm.maker === 'Central Valley', R.fm.maker);
      ok('C8 the Bowser O row on Other O Brands is not lost behind the new tab: rrErasOfRowMaker("Bowser") = Bowser HO + Other O Brands; Accurail (no such rows) = null, as before; Industrial Rail = Other O Brands, as before',
        J(R.fm.rowEras) === J(['bowser_ho', 'other_o']) && R.fm.rowErasAcc === null && J(R.fm.rowErasIdr) === J(['other_o']), J([R.fm.rowEras, R.fm.rowErasAcc, R.fm.rowErasIdr]));
      ok('C9 maker chips: Bowser + HO → Bowser HO; Bowser + O → Other O Brands (it used to find nothing once Bowser had a tab)', J(R.fm.chipsHO) === J(['bowser_ho']) && J(R.fm.chipsO) === J(['other_o']), J([R.fm.chipsHO, R.fm.chipsO]));
      ok('C10 the active filter: Bowser + HO is still ONE era (bowser_ho); Bowser + O asks each Other O row to name Bowser', R.fm.afHO && R.fm.afHO.era === 'bowser_ho' && R.fm.afO && R.fm.afO.era === '' && J(R.fm.afO.eras) === J(['other_o']) && /bowser/i.test(R.fm.afO.rowMaker), J([R.fm.afHO, R.fm.afO]));
      ok('C11 a reader asked for Bowser + O: the Bowser O row fits, the Industrial Rail row beside it does not', J(R.fm.prefEras) === J(['other_o']) && R.fm.fitsBow === true && R.fm.fitsIdr === false, J([R.fm.prefEras, R.fm.fitsBow, R.fm.fitsIdr]));
      ok('C12 a lookup split under Bowser + O: the Bowser O row is in the filter, the Industrial Rail row with it is not', J(R.fm.split) === J(['OOBOW9001X']), J(R.fm.split));
      ok('C7 no page errors', errs.length === 0, errs.join(' | '));
    }
    await ctx.close();
    console.log('\n== P · planted (the app) ==');
    {
      // the row's own spelling dropped from _brandOfItem: the saved maker goes back to "Central valley" — C6 must go red
      const bad2 = plant(read('app.js'), "  if (!_BRAND_LABELS[k] && item.manufacturer && /[A-Z]/.test(String(item.manufacturer))) return String(item.manufacturer).trim();\n", "", '_brandOfItem');
      const o2 = await openApp(browser, { 'app.js': bad2 });
      const R2 = await road(o2.pg).catch(e => ({ err: String(e) }));
      ok('P19 PLANTED (the row\'s own spelling dropped, in the real app): C6 goes red', !R2.err && R2.fm.maker !== 'Central Valley', R2.err || R2.fm.maker);
      await o2.ctx.close();
      // the review's case put back: a tab-made maker returns null again — the Bowser O row is lost (C8/C9 must go red)
      const bad3 = plant(read('app.js'), "  if (tabMade.length) {\n    if (!out.length) return null;", "  if (tabMade.length) {\n    return null;", 'rrErasOfRowMaker');
      const o3 = await openApp(browser, { 'app.js': bad3 });
      const R3 = await road(o3.pg).catch(e => ({ err: String(e) }));
      ok('P20 PLANTED (a maker with a tab never looks at row cells again): C8/C9 go red', !R3.err && (J(R3.fm.rowEras) !== J(['bowser_ho', 'other_o']) && J(R3.fm.chipsO) !== J(['other_o'])), R3.err || J([R3.fm.rowEras, R3.fm.chipsO]));
      await o3.ctx.close();
      // Bowser + HO no longer ONE era (the single-era keep removed): C10 must go red
      const bad4 = plant(read('config.js'), "if (hits.length === 1 && (!_rowMk || _ownTab))", "if (hits.length === 1 && !_rowMk)", 'single era');
      const o4 = await openApp(browser, { 'config.js': bad4 });
      const R4 = await road(o4.pg).catch(e => ({ err: String(e) }));
      ok('P21 PLANTED (Bowser + HO loses its one era): C10 goes red', !R4.err && !(R4.fm.afHO && R4.fm.afHO.era === 'bowser_ho'), R4.err || J(R4.fm.afHO));
      await o4.ctx.close();
      // the split ignores rowMaker again: the Industrial Rail row reads as in-filter (C12 must go red)
      const bad5 = plant(read('config.js'), "      if (isIn && f.rowMaker && !mfr &&", "      if (false && isIn && f.rowMaker && !mfr &&", 'split rowMaker');
      const o5 = await openApp(browser, { 'config.js': bad5 });
      const R5 = await road(o5.pg).catch(e => ({ err: String(e) }));
      ok('P22 PLANTED (the lookup split ignores the row maker): C12 goes red', !R5.err && J(R5.fm.split) !== J(['OOBOW9001X']), R5.err || J(R5.fm.split));
      await o5.ctx.close();
    }
  } finally { await browser.close(); }
  console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL  crashed: ' + (e && e.stack || e)); process.exit(1); });
