#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// hotabs2 (2026-12-01) — eight more HO tabs from Trainz become part of the app:
// Walthers HO, Athearn HO, Broadway Limited HO, Rapido HO, Roundhouse HO, Preiser HO,
// Faller HO, Con-Cor HO (the eight makers with over 1,000 HO rows on Trainz).
//
// [stated] Brad 2026-11-28 18:00 CT "include everything we can. we can always update the
// list when we get permission"; 18:37 CT "we will include all that trainz has";
// 2026-11-30 20:45 CT "yes on their own tabs"; 20:58 CT "yes" to the empty tabs.
// PLAN_2026-11-28_CYGVAN_HO_MAKERS.md. The machinery (rrErasOfRowMaker, the Office's
// scale-clash rule, a row's own Manufacturer cell) was built and proven by hotabs
// (tests/hotabs_tests.js); this suite proves the eight new tabs are on every list.
//
//   A  config, evaluated for real: every list a catalog must be on carries all eight,
//      with the tabs' exact names; Roundhouse is back (not retired)
//   B  the maker words: each maker's own name reads as that maker; ordinary words do
//      not ("Broadway Limited" the PRR train, "a roundhouse", a tree faller);
//      "Athearn Roundhouse" stays Roundhouse; "Walthers Proto" is the Proto 2000 line
//   P  planted offenders — each turns its own check red
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const APP = path.join(__dirname, '..', 'app');
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { console.log((c ? 'PASS' : 'FAIL') + '  ' + n + (c || x === undefined ? '' : '  -> ' + String(x).slice(0, 400))); c ? pass++ : fail++; }
const J = (o) => { try { return JSON.stringify(o); } catch (e) { return String(o); } };
function plant(src, from, to, label) { if (src.indexOf(from) < 0) throw new Error('planted offender "' + label + '" no longer matches — update the test'); return src.replace(from, to); }

const NEW = [
  { id: 'walthers_ho',   tab: 'Walthers HO',         mfr: 'Walthers' },
  { id: 'athearn_ho',    tab: 'Athearn HO',          mfr: 'Athearn' },
  { id: 'bli_ho',        tab: 'Broadway Limited HO', mfr: 'Broadway Limited' },
  { id: 'rapido_ho',     tab: 'Rapido HO',           mfr: 'Rapido' },
  { id: 'roundhouse_ho', tab: 'Roundhouse HO',       mfr: 'Roundhouse' },
  { id: 'preiser_ho',    tab: 'Preiser HO',          mfr: 'Preiser' },
  { id: 'faller_ho',     tab: 'Faller HO',           mfr: 'Faller' },
  { id: 'concor_ho',     tab: 'Con-Cor HO',          mfr: 'Con-Cor' },
];
// Walthers (1932), Athearn (1951) and Roundhouse (MDC) reach back into the postwar
// years: the research page lists them under Postwar as well as Modern (the Bowser pattern).
const RESEARCH_PW = ['walthers_ho', 'athearn_ho', 'roundhouse_ho'];
// Photo ID: a one-tab hint would file a maker's other scales as HO (the hotabs B8 rule).
// hotabs2 gave Roundhouse (then thought HO-only) the home roundhouse_ho; ntabs (2026-12-04)
// takes it away — the Trainz N review lists 97 Roundhouse N pieces, which go on Other N
// Brands (tests/ntabs_tests.js B1). Was: { roundhouse: 'roundhouse_ho' }.
const PHOTO_HOME = {};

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
  const rs = files['research.js'], ri = rs.indexOf('var ERA_GROUP'), rg = rs.slice(ri, ri + 3200);
  const rsPw = (rg.match(/pw:\s*\[([^\]]*)\]/) || ['', ''])[1], rsModern = (rg.match(/modern:\s*\[([^\]]*)\]/) || ['', ''])[1];
  NEW.forEach(e => {
    const d = CFG.ERAS[e.id] || {};
    r.push(['A ' + e.id + ': ERAS, label = prefix = the tab name "' + e.tab + '", maker "' + e.mfr + '", years All', d.label === e.tab && d.prefix === e.tab && d.manufacturer === e.mfr && d.years === 'All', J(d)]);
    r.push(['A ' + e.id + ': REAL_ERA_IDS (or the index never fetches the tab and the Office Commit refuses it)', CFG.REAL_ERA_IDS.indexOf(e.id) >= 0]);
    r.push(['A ' + e.id + ': not retired, not lookup-only (a catalog the member browses)', CFG.RETIRED_ERA_IDS.indexOf(e.id) < 0 && CFG.LOOKUP_ONLY_ERAS.indexOf(e.id) < 0, J(CFG.RETIRED_ERA_IDS)]);
    r.push(['A ' + e.id + ': ERA_SCALE HO', CFG.ERA_SCALE[e.id] === 'HO', CFG.ERA_SCALE[e.id]]);
    r.push(['A ' + e.id + ': ERA_TABS items = the tab name', (CFG.ERA_TABS[e.id] || {}).items === e.tab, J(CFG.ERA_TABS[e.id])]);
    r.push(['A ' + e.id + ': a badge of its own (no other era uses it)', !!badges[e.id] && Object.keys(badges).filter(k => badges[k] === badges[e.id]).length === 1, J(badges[e.id])]);
    r.push(['A ' + e.id + ': What I Collect — in the era order, under scale "ho", with a colour', WIC.eraOrder.indexOf(e.id) >= 0 && JSON.stringify(WIC).indexOf('"' + e.id + '":"ho"') >= 0 && !!WIC.eraColors[e.id], J([WIC.eraOrder.indexOf(e.id), WIC.eraColors[e.id]])]);
    r.push(['A ' + e.id + ': the maker choice key = its maker lowercased (an allow-list — a mismatch HIDES the tab)', !!(WIC.MANUFACTURERS || {})[e.mfr.toLowerCase()] && WIC.MANUFACTURERS[e.mfr.toLowerCase()].label === e.mfr]);
    r.push(['A ' + e.id + ': the brand label "' + e.mfr + '" (_BRAND_LABELS)', bl.indexOf("'" + e.mfr.toLowerCase() + "':'" + e.mfr + "'") >= 0 || new RegExp("[{ ,]" + e.mfr.toLowerCase() + ":'" + e.mfr + "'").test(bl), bl.slice(-260)]);
    r.push(['A ' + e.id + ': the hand-entry maker list spells it "' + e.mfr + '" (a hand-added piece can later match the catalog)', (CFG.MANUAL_MANUFACTURERS.all || []).indexOf(e.mfr) >= 0]);
    r.push(['A ' + e.id + ': Master Catalog browse group (modern — the rows carry no years)', new RegExp('\\b' + e.id + ":\\s*'modern'").test(files['browse.js'])]);
    r.push(['A ' + e.id + ': the research page — Modern' + (RESEARCH_PW.indexOf(e.id) >= 0 ? ' and Postwar' : ' only'),
      rsModern.indexOf("'" + e.id + "'") >= 0 && (rsPw.indexOf("'" + e.id + "'") >= 0) === (RESEARCH_PW.indexOf(e.id) >= 0)]);
    r.push(['A ' + e.id + ': barcode lookup OFF (the Trainz rows carry no barcodes)', BC(e.id) === false, String(BC(e.id))]);
  });
  const all = CFG.MANUAL_MANUFACTURERS.all || [];
  r.push(['A the hand-entry maker list is still in A-Z order (case ignored)', all.every((m, i) => i === 0 || all[i - 1].toLowerCase() <= m.toLowerCase()), J(all.filter((m, i) => i && all[i - 1].toLowerCase() > m.toLowerCase()))]);
  r.push(['A the eight tabs are eight different sheets (no two eras share a tab name)', new Set(NEW.map(e => (CFG.ERA_TABS[e.id] || {}).items)).size === 8]);
  return r;
}
console.log('\n== A · config, for real ==');
checksA(world(FILES)).forEach(c => ok(c[0], c[1], c[2]));

function checksB(W) {
  const hit = (s) => { const h = W.CFG._rrMakerHit(s); return h ? h[1] : ''; };
  const sf = W.files['item-search-filters-config.js'], ws = W.files['wizard-suggestions.js'];
  const sfStop = (sf.match(/searchStopWords:\s*\[([\s\S]*?)\]/) || ['', ''])[1].replace(/\/\/[^\n]*/g, '');
  const wsWords = (ws.match(/var _MFR_WORDS = \{[^\n]*\}/) || [''])[0];
  return [
    ['B1 each maker\'s own name reads as that maker', NEW.every(e => hit(e.mfr) === e.mfr.toLowerCase()), J(NEW.map(e => hit(e.mfr)))],
    ['B2 longer forms: "Walthers 932-1234 HO Kit", "Walthers Mainline 910-1234", "Athearn Genesis G6312", "Broadway Limited Imports", "BLI 2345", "Broadway Limited HO 4-8-4", "Rapido Trains Inc", "MDC Roundhouse", "Preiser 10012", "Faller 130100", "Con Cor 0001-001", "Concor"',
      hit('Walthers 932-1234 HO Kit') === 'walthers' && hit('Walthers Mainline 910-1234') === 'walthers' && hit('Athearn Genesis G6312') === 'athearn'
      && hit('Broadway Limited Imports') === 'broadway limited' && hit('BLI 2345') === 'broadway limited' && hit('Broadway Limited HO 4-8-4') === 'broadway limited'
      && hit('Rapido Trains Inc') === 'rapido' && hit('MDC Roundhouse') === 'roundhouse' && hit('Preiser 10012') === 'preiser' && hit('Faller 130100') === 'faller'
      && hit('Con Cor 0001-001') === 'con-cor' && hit('Concor') === 'con-cor',
      J(['Walthers Mainline 910-1234', 'Broadway Limited Imports', 'BLI 2345', 'Rapido Trains Inc', 'Con Cor 0001-001', 'Concor'].map(hit))],
    ['B3 "Athearn Roundhouse" stays Roundhouse; "Walthers Proto 2000" is NOT Walthers (the Proto 2000 line sits on Other HO Brands)',
      hit('Athearn Roundhouse') === 'roundhouse' && hit('Athearn Roundhouse RND1166') === 'roundhouse' && hit('Walthers Proto 2000 GP7') !== 'walthers', J([hit('Athearn Roundhouse'), hit('Walthers Proto 2000 GP7')])],
    ['B4 ordinary words are NOT the maker: "Lionel 2625 Broadway Limited passenger car" (Lionel), "PRR Broadway Limited train", "a 3-stall roundhouse", "tree faller", "Rapidoseal"',
      hit('Lionel 2625 Broadway Limited passenger car') === 'lionel' && hit('PRR Broadway Limited train') !== 'broadway limited' && hit('a 3-stall roundhouse') !== 'roundhouse'
      && hit('Preiser tree faller figure') === 'preiser' && hit('tree faller') !== 'faller' && hit('Rapidoseal') !== 'rapido' && hit('Faller tree house kit') === 'faller',
      J(['Lionel 2625 Broadway Limited passenger car', 'PRR Broadway Limited train', 'a 3-stall roundhouse', 'tree faller', 'Rapidoseal'].map(hit))],
    ['B5 the spellings on a submission settle on the maker', W.CFG.RR_MAKER_ALIASES['broadway limited imports'] === 'broadway limited' && W.CFG.RR_MAKER_ALIASES['rapido trains'] === 'rapido'
      && W.CFG.RR_MAKER_ALIASES['mdc'] === 'roundhouse' && W.CFG.RR_MAKER_ALIASES['concor'] === 'con-cor' && W.CFG.RR_MAKER_ALIASES['athearn roundhouse'] === 'roundhouse'],
    ['B6 search maker words: walthers, athearn, rapido, preiser, faller, con-cor ("932-1234 walthers" finds Walthers\' 932-1234)', ['walthers', 'athearn', 'rapido', 'preiser', 'faller', 'con-cor', 'concor'].every(w => sfStop.indexOf("'" + w + "'") >= 0)],
    ['B7 …but NOT "broadway", "limited" or "roundhouse" (a street, a famous train, a building)', ['broadway', 'limited', 'roundhouse'].every(w => sfStop.indexOf("'" + w + "'") < 0)],
    ['B8 typed in the Add box, the six one-word makers filter to that maker', /\bwalthers:'Walthers'/.test(wsWords) && /\bathearn:'Athearn'/.test(wsWords) && /\brapido:'Rapido'/.test(wsWords)
      && /\bpreiser:'Preiser'/.test(wsWords) && /\bfaller:'Faller'/.test(wsWords) && /'con-cor':'Con-Cor'/.test(wsWords) && !/broadway/.test(wsWords), wsWords.slice(-300)],
    ['B9 Photo ID: none of the eight gets a one-tab home (each also made N, O or Z — Roundhouse\'s N pieces since ntabs 2026-12-04)',
      NEW.every(e => W.EFM(e.mfr.toLowerCase()) === (PHOTO_HOME[e.mfr.toLowerCase()] || '')), J(NEW.map(e => W.EFM(e.mfr.toLowerCase())))],
    ['B10 (review 2026-12-01) "Athearn-Roundhouse" / "Athearn/Roundhouse" are Roundhouse; "VIA Rapido coach" / "CN Rapido car" are NOT the maker, "Rapido Trains VIA Rapido coach" and "Rapido 100123" are',
      hit('Athearn-Roundhouse RND1166') === 'roundhouse' && hit('Athearn/Roundhouse 40ft boxcar') === 'roundhouse' && hit('Athearn 94123') === 'athearn'
      && hit('VIA Rapido coach') !== 'rapido' && hit('CN Rapido passenger car') !== 'rapido' && hit('Rapido Trains VIA Rapido coach') === 'rapido' && hit('Rapido 100123') === 'rapido',
      J(['Athearn-Roundhouse RND1166', 'Athearn/Roundhouse 40ft boxcar', 'VIA Rapido coach', 'CN Rapido passenger car', 'Rapido Trains VIA Rapido coach', 'Rapido 100123'].map(hit))],
  ];
}
console.log('\n== B · the maker words ==');
checksB(world(FILES)).forEach(c => ok(c[0], c[1], c[2]));

console.log('\n== P · planted offenders ==');
const F = (file, from, to, label) => Object.assign({}, FILES, { [file]: plant(FILES[file], from, to, label) });
const redA = (files, re) => checksA(world(files)).some(c => re.test(c[0]) && !c[1]);
const redB = (files, re) => checksB(world(files)).some(c => re.test(c[0]) && !c[1]);
ok('P1 PLANTED (Con-Cor HO left off REAL_ERA_IDS): A goes red', redA(F('config.js', ", 'faller_ho', 'concor_ho',", ", 'faller_ho',", 'REAL_ERA_IDS'), /concor_ho: REAL_ERA_IDS/));
ok('P2 PLANTED (Roundhouse put back on hold): A goes red', redA(F('config.js', "const RETIRED_ERA_IDS = ['lionelstore_parts'];", "const RETIRED_ERA_IDS = ['lionelstore_parts', 'roundhouse_ho'];", 'RETIRED'), /roundhouse_ho: not retired/));
ok('P3 PLANTED (a tab name that is not the sheet\'s — "Broadway Limited Imports HO"): A goes red', redA(F('config.js', "bli_ho:           { items: 'Broadway Limited HO' },", "bli_ho:           { items: 'Broadway Limited Imports HO' },", 'ERA_TABS'), /bli_ho: ERA_TABS/));
ok('P4 PLANTED (Faller HO left off ERA_SCALE): A goes red', redA(F('config.js', "preiser_ho: 'HO', faller_ho: 'HO', concor_ho: 'HO',", "preiser_ho: 'HO', concor_ho: 'HO',", 'ERA_SCALE'), /faller_ho: ERA_SCALE/));
ok('P5 PLANTED (the Con-Cor maker choice keyed "concor" — the allow-list then HIDES the tab): A goes red', redA(F('onboarding-config.js', "    'con-cor':          { id: 'con-cor',", "    concor:             { id: 'con-cor',", 'MANUFACTURERS'), /concor_ho: the maker choice key/));
ok('P6 PLANTED (Rapido HO given Walthers\' badge): A goes red', redA(F('era-badges-config.js', "    rapido_ho:        'RAPHO',", "    rapido_ho:        'WALHO',", 'badge'), /rapido_ho: a badge/));
ok('P7 PLANTED (no "Con-Cor" brand label — the fallback says "Con-cor"): A goes red', redA(F('app.js', ", 'con-cor':'Con-Cor', concor:'Con-Cor' };", " };", 'brand label'), /concor_ho: the brand label/));
ok('P8 PLANTED (Preiser HO left out of the browse groups — its year-less rows hide behind the period chips): A goes red', redA(F('browse.js', "  preiser_ho:       'modern',\n", "", 'browse'), /preiser_ho: Master Catalog browse/));
ok('P9 PLANTED (Athearn left out of the research page\'s Postwar group): A goes red', redA(F('research.js', "'other_ho', 'walthers_ho', 'athearn_ho', 'roundhouse_ho'],", "'other_ho', 'walthers_ho', 'roundhouse_ho'],", 'research pw'), /athearn_ho: the research page/));
ok('P10 PLANTED (Faller missing from the hand-entry maker list): A goes red', redA(F('config.js', "'English', 'Faller', 'GarGraves',", "'English', 'GarGraves',", 'manual list'), /faller_ho: the hand-entry/));
ok('P11 PLANTED (the hand-entry list out of order): A goes red', redA(F('config.js', "'Broadway Limited', 'Central Valley', 'Con-Cor',", "'Central Valley', 'Broadway Limited', 'Con-Cor',", 'manual order'), /A-Z order/));
ok('P12 PLANTED ("Broadway Limited" anywhere = the maker): B4 goes red', redB(F('config.js', "[/^\\s*broadway\\s+limited\\s*$|\\bbroadway\\s+limited\\s+imports\\b|\\bbli\\b|^\\s*broadway\\s+limited\\s+(?:ho\\b|paragon|\\d)/i,", "[/\\bbroadway\\s+limited\\b|\\bbli\\b/i,", 'bli word'), /^B4/));
ok('P13 PLANTED (Walthers no longer steps aside for "Walthers Proto"): B3 goes red', redB(F('config.js', "[/\\bwalthers\\b(?!\\s+proto)|", "[/\\bwalthers\\b|", 'walthers word'), /^B3/));
ok('P14 PLANTED ("roundhouse" made a search stop word): B7 goes red', redB(F('item-search-filters-config.js', "'con-cor', 'concor',   // hotabs2", "'con-cor', 'concor', 'roundhouse',   // hotabs2", 'stop word'), /^B7/));
ok('P15 PLANTED (Walthers given a one-tab photo hint): B9 goes red', redB(F('wizard-photos.js', " /* roundhouse: no home tab", ", walthers: 'walthers_ho' /* roundhouse: no home tab", 'photo map'), /^B9/));   // ntabs (2026-12-04): re-anchored — the Roundhouse entry it sat beside is gone
ok('P17 PLANTED ("faller" anywhere = the maker): B4 goes red', redB(F('config.js', "[/^(?![\\s\\S]*\\b(?:tree|timber)\\s+faller)[\\s\\S]*\\bfaller\\b/i,", "[/\\bfaller\\b/i,", 'faller word'), /^B4/));
ok('P16 PLANTED (the Con-Cor alias "concor" lost): B2/B5 go red', redB(F('config.js', "'concor': 'con-cor', ", "", 'alias'), /^B5/));
ok('P18 PLANTED ("rapido" anywhere = the maker, VIA\'s train included): B10 goes red', redB(F('config.js', "[/\\brapido\\s+trains\\b|^(?![\\s\\S]*\\b(?:via|cn)\\s+rapido\\b)[\\s\\S]*\\brapido\\b/i,", "[/\\brapido\\b/i,", 'rapido word'), /^B10/));
ok('P19 PLANTED (the Roundhouse word knows only "Athearn Roundhouse" with a space): B10 goes red', redB(F('config.js', "|\\bathearn[\\s\\-\\/]+roundhouse\\b|", "|\\bathearn\\s+roundhouse\\b|", 'roundhouse word'), /^B10/));

console.log('\n' + (fail ? 'FAILURES' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
