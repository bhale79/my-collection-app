#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════
// "YOU HAVE THIS ITEM" ON EVERY ADD — alreadyown, 2026-11-30   (real Chromium, the REAL app)
//
// PLAN_2026-11-30_ALREADY_OWN_CHECK.md v2 ([stated] Brad 20:20 CT "Any time we add
// something we should check", 20:36 CT "yes" to upgrading the existing box, 20:45 CT
// "yes and then emergency ship all of them at the same time"). Customer Paul Harris:
// Duplicate gave no warning on his hand-typed Walthers cars; "for me it would be
// Road Name and Road Number".
//
// The world: a Lionel 2338 (twice) and an MTH 2338; Paul's hand-typed Walthers GTW
// cars plus a Walthers Mainline car carrying the SAME road name and number under
// another item number; a Menards car; three pieces of Lionel track; a 2343-P on the
// For Sale list; a 2343-P that was sold (not owned).
//
// O  THE rule (wizard-pdlookup.js rrOwnedMatches / rrOwnSame): same catalog item
//    only when maker / era / road number don't clash; same Road Name + Road Number
//    (case, spaces, "#", leading zeros, the sheet's apostrophe ignored); a box is not
//    "this item"; For Sale and sold copies are not counted; a bare number lists the
//    whole number family; rrFindOwnedCopy answers from the same rule
// B  the Add screen's box: a catalog add lists ONLY the same maker's copies and names
//    the other maker's on the "Same number, different item" line; a hand-typed add
//    gets the box from its road name + number as they are typed; on a phone the band
//    sits under the road number and at the top of the Ready-to-save step
// C  the Duplicate Checker groups by the same rule: road name + number pairs found,
//    Lionel and MTH 2338 never paired, track not reported, each group says why
// I  the spreadsheet Import's preview counts the rows that look already owned
// S  source: one rule, no number-only owned search left behind
// X  planted offenders — each turns its named checks red
// ═══════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path');
const { plantsOn, plantsSkipped } = require('./lib/plants');
const { pinSource } = require('./lib/pin-source');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  already_own_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + String(JSON.stringify(detail === undefined ? null : detail)).slice(0, 900))); cond ? pass++ : fail++; }

function plant(file, from, to) {
  const s = src(file);
  if (s.split(from).length !== 2) throw new Error('planted ' + file + ': the anchor moved (' + from.slice(0, 70) + '); update this test');
  return { file: file, body: s.replace(from, to) };
}
const PLANTS = {
  // the number alone decides (maker / era / road number never clash)
  numberOnly: () => plant('wizard-pdlookup.js', "    return clash ? 'other' : 'number';", "    return 'number';"),
  // the road name + number rule switched off
  noRoad: () => plant('wizard-pdlookup.js', "  if (a.road && a.rnum && b.road && b.rnum && a.road === b.road && a.rnum === b.rnum && makerOk) return 'road';", "  if (false) return 'road';"),
  // a copy that cannot tell joins any group it fits — the Lionel/MTH bridge
  bridge: () => plant('tools.js', "    if (ok.length === 1 || (ok.length > 1 && !blankPass)) { addTo(ok[0].g, e, ok[0].w); return; }\n    if (ok.length > 1) return;", "    if (ok.length >= 1) { addTo(ok[0].g, e, ok[0].w); return; }"),
  // the dummy / B-unit no different from the powered unit
  noUnitKind: () => plant('wizard-pdlookup.js', "             || (a.kind && b.kind && a.kind !== b.kind);", ";"),
  // the Add screen's box back on the bare number
  wizardNumOnly: () => plant('wizard.js', "var _own = rrOwnedMatches(_wizOwnedCand());", "var _own = rrOwnedMatches({ itemNum: wizard.data.itemNum });"),
  // no band on a phone's Ready-to-save step
  noConfirmBand: () => plant('wizard.js', "} else if (_st.type === 'confirm') {", "} else if (false) {"),
  // copies on the For Sale list counted again
  forSaleCounted: () => plant('wizard-pdlookup.js', "    if (!opts.keepForSale && inv && onSale[inv]) { idx.onSale++; return; }\n", ''),
  // track reported by the Duplicate Checker again
  trackReported: () => plant('tools.js', "    try { return getTypeBucket(e.pd) !== _trackBucket; } catch (eB) { return true; }", "    return true;"),
  // the Import preview says nothing
  importSilent: () => plant('import-ui.js', "    if (r.matches.length) hits.push(w);", "    void r;"),
};

async function boot(browser, planted, vp) {
  const ctx = await browser.newContext({ viewport: vp || { width: 1920, height: 1080 } });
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
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded', timeout: 120000 }   /* a busy gate machine can take longer than 30 s */);
  await pg.waitForTimeout(900);
  await pg.evaluate(() => {
    const row = (n, id, v, tab, era, road, type, x) => Object.assign({ itemNum: n, variation: v, itemType: type || 'Diesel', description: 'GP7 Diesel', varDesc: '', _era: era, _tab: tab, rowId: id,
      yearProd: '1955', roadName: road, manufacturer: '', gauge: 'O Gauge', refLink: '' }, x || {});
    state.masterData = [
      row('2338', 'LIONPW2338', '1', 'Lionel PW - Items', 'pw', 'Milwaukee Road', 'Diesel', { manufacturer: 'Lionel' }),
      row('2338', 'MTHO2338XX', '', 'MTH O', 'mth_o', 'Union Pacific', 'Diesel', { manufacturer: 'MTH' }),
      row('279-1111', 'MENA279111', '', 'Menards O', 'menards', 'Chessie', 'Boxcar', { manufacturer: 'Menards' }),
      row('6-65500', 'LIONTRK001', '', 'Lionel MPC-Modern', 'mpc', '', 'Track', { manufacturer: 'Lionel', description: 'FasTrack straight' }),
    ];
    _rebuildMasterIndex();
    state.masterByItemAll = state.masterByItem; state.masterAllRows = state.masterData.slice(); state.masterByRowIdAll = state.masterByRowId;
    window._allIdxComplete = true;
    state.personalSheetId = 'SID'; window.accessToken = 'tok'; try { accessToken = 'tok'; } catch (e) {}
    const pd = (n, inv, x) => Object.assign({ owned: true, itemNum: n, variation: '', inventoryId: inv, row: Number(inv) }, x || {});
    const walthers = { era: 'Manual', manufacturer: 'Walthers', itemType: 'Boxcar', description: '40ft boxcar', gauge: 'HO', condition: '9' };
    state.personalData = {
      '101': pd('2338', '101', { era: 'pw', manufacturer: 'Lionel', variation: '1', roadName: 'Milwaukee Road', condition: '7', itemType: 'Diesel' }),
      '103': pd('2338', '103', { era: 'pw', manufacturer: 'Lionel', variation: '1', roadName: 'Milwaukee Road', condition: '5', itemType: 'Diesel' }),
      '102': pd('2338', '102', { era: 'mth_o', manufacturer: 'MTH', variation: '1', roadName: 'Union Pacific', condition: '9', itemType: 'Diesel' }),   // same variation text: only the maker tells it apart
      '301': pd('40813', '301', Object.assign({}, walthers, { roadName: 'GTW/Grand Trunk Western', roadNumber: "'516001" })),
      '302': pd('40814', '302', Object.assign({}, walthers, { roadName: 'GTW/Grand Trunk Western', roadNumber: '516002' })),
      '309': pd('910-40813', '309', Object.assign({}, walthers, { manufacturer: 'Walthers Mainline', roadName: '  gtw/grand   TRUNK western ', roadNumber: '#0516001' })),
      '601': pd('279-1111', '601', { era: 'menards', manufacturer: 'Menards', roadName: 'Chessie', roadNumber: '100', itemType: 'Boxcar' }),
      '501': pd('6-65500', '501', { era: 'mpc', manufacturer: 'Lionel', itemType: 'Track' }),
      '502': pd('6-65500', '502', { era: 'mpc', manufacturer: 'Lionel', itemType: 'Track' }),
      '503': pd('6-65500', '503', { era: 'mpc', manufacturer: 'Lionel', itemType: 'Track' }),
      '701': pd('2343-P', '701', { era: 'pw', manufacturer: 'Lionel', itemType: 'Diesel' }),
      '702': pd('2343P', '702', { era: 'pw', manufacturer: 'Lionel', itemType: 'Diesel', owned: false }),
      '703': pd('2343-P', '703', { era: 'pw', manufacturer: 'Lionel', itemType: 'Diesel' }),
      '704': pd('2343-BOX', '704', { era: 'pw', manufacturer: 'Lionel', itemType: 'Box' }),
      // review 2026-11-30: the cases the first build got wrong
      '105': pd('2338', '105', { variation: '1', condition: '4', itemType: 'Diesel' }),   // no maker, no era: "cannot tell"
      '802': pd('2343T', '802', { era: 'pw', manufacturer: 'Lionel', itemType: 'Diesel' }),   // the dummy of the AA — not the powered 2343-P
      '803': pd('2338', '803', { era: 'mth_o', manufacturer: 'M.T.H.', variation: '1', condition: '6', itemType: 'Diesel' }),   // MTH spelled another way
      '901': pd('N/A', '901', { era: 'Manual', manufacturer: 'Walthers', itemType: 'Boxcar' }),
      '902': pd('N/A', '902', { era: 'Manual', manufacturer: 'Walthers', itemType: 'Boxcar' }),
      '904': pd('6-18319', '904', { era: 'mpc', manufacturer: 'Lionel', itemType: 'Electric' }),
      '905': pd('18319', '905', { era: 'mpc', manufacturer: 'Lionel', itemType: 'Electric' }),
    };
    state.soldData = {}; state.wantData = {}; state.upgradeData = {}; state.isData = {}; state.partsData = {};
    state.forSaleData = { '701': { inventoryId: '701', itemNum: '2343-P' } };
    window.fetch = async function () { return { ok: true, status: 200, json: async () => ({}), text: async () => '{}' }; };
    window.driveRequest = async function () { return {}; };
    window.showToast = function () {};
  });
  return { ctx, pg, errs };
}

async function runAll(browser, planted) {
  const res = {};
  const ok = (n, c, d) => { res[n] = { c: !!c, d }; };
  // ── O, B (computer), C, I ──
  let { ctx, pg, errs } = await boot(browser, planted);
  try {
    const O = await pg.evaluate(() => {
      const keys = r => r.matches.map(m => m.key + ':' + m.why).sort().join(',');
      const oth = r => r.others.map(m => m.key).sort().join(',');
      const lio = rrOwnedMatches({ itemNum: '2338', maker: 'Lionel', era: 'pw' });
      const mth = rrOwnedMatches({ itemNum: '2338', maker: 'MTH', era: 'mth_o' });
      const road = rrOwnedMatches({ itemNum: '', maker: 'Walthers', roadName: 'GTW/GRAND trunk western', roadNumber: '#516001' });
      const road2 = rrOwnedMatches({ itemNum: '40815', maker: 'Walthers', roadName: 'GTW/Grand Trunk Western', roadNumber: '516003' });
      const menOther = rrOwnedMatches({ itemNum: '279-1111', maker: 'Menards', era: 'menards', roadNumber: '200' });
      const menSame = rrOwnedMatches({ itemNum: '279-1111', maker: 'Menards', era: 'menards', roadNumber: '0100' });
      const bare = rrOwnedCopies('2343P').map(m => m.key).sort().join(',');
      const bareSale = rrOwnedCopies('2343P', { keepForSale: true }).map(m => m.key).sort().join(',');
      const box = rrOwnedCopies({ itemNum: '2343-BOX' }).length;
      const dummy = rrOwnedMatches({ itemNum: '2343T', maker: 'Lionel', era: 'pw' });
      const na = rrOwnedCopies({ itemNum: 'N/A', maker: 'Walthers' }).length;
      const kato = rrOwnedMatches({ itemNum: '', maker: 'Kato', roadName: 'GTW/Grand Trunk Western', roadNumber: '516001' });
      const six = rrOwnedCopies({ itemNum: '18319', maker: 'Lionel', era: 'mpc' }).map(m => m.key).sort().join(',');
      const fo1 = rrFindOwnedCopy('2338', state.masterData[1]);   // MTH row: owns the MTH one
      state.personalData['102'].owned = false; state.personalData['803'].owned = false; state.personalData['105'].owned = false;
      const fo2 = rrFindOwnedCopy('2338', state.masterData[1]);   // MTH row, only Lionel copies left → different item
      state.personalData['102'].owned = true; state.personalData['803'].owned = true; state.personalData['105'].owned = true;
      return { lio: keys(lio), lioO: oth(lio), mth: keys(mth), mthO: oth(mth), road: keys(road), road2: keys(road2),
        menOther: keys(menOther), menOtherO: oth(menOther), menSame: keys(menSame), bare, bareSale, box,
        fo1: fo1 && { k: fo1.pd.inventoryId, a: fo1.agrees }, fo2: fo2 && { k: fo2.pd.inventoryId, a: fo2.agrees, label: fo2.label },
        dummy: keys(dummy), dummyO: oth(dummy), na, kato: keys(kato), six };
    });
    ok('O1 a Lionel 2338 matches the Lionel copies (and the copy with no maker); the MTH ones are "same number, different item"', O.lio === '101:number,103:number,105:number' && O.lioO === '102,803', O);
    ok('O1 …and the other way round — "M.T.H." is MTH (the app\'s one maker rule)', O.mth === '102:number,105:number,803:number' && O.mthO === '101,103', O);
    ok('O2 same Road Name + Road Number matches whatever the case, spaces, "#", leading zero or the sheet\'s apostrophe — across item numbers and makers',
      O.road === '301:road,309:road', O.road);
    ok('O2 …a different road number is not a match', O.road2 === '', O.road2);
    ok('O3 same Menards number with a different car number is not this car (told as different)', O.menOther === '' && O.menOtherO === '601', O);
    ok('O3 …the same car number is ("0100" = "100")', O.menSame === '601:number', O.menSame);
    ok('O4 a bare number lists the whole family (2343P / 2343-P) — the For Sale copy and the sold one left out', O.bare === '703', O.bare);
    ok('O5 the attach-photos picker keeps the For Sale copy', O.bareSale === '701,703', O.bareSale);
    ok('O6 adding a box on its own is not "this item"', O.box === 0, O.box);
    ok('O8 a 2343T (the dummy) matches the 2343T he owns, never the powered 2343-P (told as different)', O.dummy === '802:number' && O.dummyO === '703', O);
    ok('O9 a "number" with no digits ("N/A") is no number', O.na === 0, O.na);
    ok('O10 the same road name and number from another maker (Kato) is not this car', O.kato === '', O.kato);
    ok('O11 Lionel\'s "6-" prefix is one spelling: 18319 finds 6-18319', O.six === '904,905', O.six);
    ok('O7 rrFindOwnedCopy answers from the same rule (agrees, then "different item")',
      O.fo1 && O.fo1.k === '102' && O.fo1.a === true && O.fo2 && O.fo2.a === false && /2338/.test(O.fo2.label), O);

    // B — the Add screen's box, catalog add (a computer: the card beside the window)
    const B1 = await pg.evaluate(async () => {
      await openWizard('collection');
      wizard.matchedItem = state.masterData[0];
      Object.assign(wizard.data, { itemNum: '2338', _era: 'pw', itemCategory: 'lionel' });
      renderWizardStep();
      await new Promise(r => setTimeout(r, 120));
      const side = document.getElementById('wiz-owned-side');
      const t = side ? side.textContent : '';
      try { closeWizard(); } catch (e) { document.getElementById('wizard-modal').classList.remove('open'); }
      return { has: !!side, t, copies: (t.match(/Cond \d/g) || []).length };
    });
    ok('B1 a catalog Lionel 2338: "You have this item — 3 copies" (its Lionel copies and the one with no maker), the MTH ones only on the "different item" line',
      B1.has && /You have this item/.test(B1.t) && /3 copies/.test(B1.t) && B1.copies === 3 && /Same number, different item:.*2338/.test(B1.t) && !/Cond 9/.test(B1.t) && !/Cond 6/.test(B1.t), B1);

    const B2 = await pg.evaluate(async () => {
      await openWizard('collection');
      Object.assign(wizard.data, { itemCategory: 'manual', manualManufacturer: 'Walthers', manualItemType: 'Boxcar' });
      wizard.steps = getSteps('collection');
      wizard.step = wizard.steps.findIndex(s => s.id === 'manualDesc');
      renderWizardStep();
      await new Promise(r => setTimeout(r, 100));
      const before = !!document.getElementById('wiz-owned-side');
      const type = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
      type('manual-roadname', 'GTW/Grand Trunk Western');
      type('manual-roadnum', '516001');
      await new Promise(r => setTimeout(r, 400));
      const side = document.getElementById('wiz-owned-side');
      const t = side ? side.textContent : '';
      type('manual-roadnum', '516009');
      await new Promise(r => setTimeout(r, 400));
      const gone = !document.getElementById('wiz-owned-side');
      try { closeWizard(); } catch (e) { document.getElementById('wizard-modal').classList.remove('open'); }
      return { before, t, gone };
    });
    ok('B2 a hand-typed car: the box appears as its road name and number are typed, listing both copies with that car (301 and the Mainline 910-40813)',
      !B2.before && /You have this item/.test(B2.t) && /40813/.test(B2.t) && /910-40813/.test(B2.t), B2);
    ok('B2 …and goes away when the road number is changed to one he does not own', B2.gone, B2);

    // C — the Duplicate Checker
    const C = await pg.evaluate(async () => {
      showPage('tools'); await new Promise(r => setTimeout(r, 500));
      runDuplicateChecker(); await new Promise(r => setTimeout(r, 200));
      const res = document.getElementById('duplicate-checker-results');
      const groups = Array.from(res.querySelectorAll('.tools-result-row')).map(g => ({
        t: g.textContent.replace(/\s+/g, ' ').slice(0, 160),
        invs: Array.from(g.querySelectorAll('.rr-dupe-copy')).map(c => ((c.getAttribute('onclick') || '').match(/_openOwnedByInvId\('([^']+)'/) || [])[1] || '').sort().join(','),
      }));
      return { groups, note: (res.querySelector('.rr-dupe-salenote') || {}).textContent || '' };
    });
    const gInv = C.groups.map(g => g.invs).sort();
    const has = (g, k) => g.invs.split(',').indexOf(k) >= 0;
    ok('C1 the Lionel 2338s are reported ("same catalog item"); the copy with no maker fits BOTH groups, so it joins neither — never the bridge between Lionel and MTH',
      C.groups.some(g => g.invs === '101,103' && /same catalog item/.test(g.t)) && !C.groups.some(g => has(g, '105')) && !C.groups.some(g => has(g, '101') && (has(g, '102') || has(g, '803'))), C.groups);
    ok('C5 "MTH" and "M.T.H." 2338 are one group', C.groups.some(g => g.invs === '102,803'), C.groups);
    ok('C6 the powered 2343-P and the dummy 2343T are not duplicates; "N/A" numbers are not a group; 6-18319 and 18319 are',
      !C.groups.some(g => has(g, '802')) && !C.groups.some(g => has(g, '901')) && C.groups.some(g => g.invs === '904,905'), C.groups);
    ok('C2 the GTW 516001 pair under two item numbers is found ("same road name and number")',
      C.groups.some(g => g.invs === '301,309' && /same road name and number/.test(g.t)), C.groups);
    ok('C3 three pieces of track are not reported', !C.groups.some(g => /50\d/.test(g.invs)), gInv);
    ok('C4 the For Sale copy is still left out and counted in the note', /1 copy on your For Sale list isn.t counted/.test(C.note) && !C.groups.some(g => /701/.test(g.invs)), C);

    // I — the Import preview
    const I = await pg.evaluate(() => {
      const ws = [
        { item: { itemNum: '40850', roadName: 'GTW/Grand Trunk Western', roadNumber: '516002', manufacturer: 'Walthers', srcTab: 'Cars', srcRow: 4 }, master: null },
        { item: { itemNum: '2338', srcTab: 'Engines', srcRow: 2 }, master: state.masterData[0], catalogNum: '2338' },
        { item: { itemNum: '40999', roadName: 'CN', roadNumber: '1', manufacturer: 'Walthers', srcTab: 'Cars', srcRow: 5 }, master: null },
      ];
      return _impAlreadyOwnHtml(ws).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    });
    ok('I1 the Import preview says 2 of the rows look like items he already has, and names them', /2 of these look like items you already have/.test(I) && /40850/.test(I) && /2338/.test(I) && !/40999/.test(I), I);
    ok('E1 no page errors (computer)', errs.length === 0, errs);
  } finally { await ctx.close(); }

  // ── B on a phone ──
  ({ ctx, pg, errs } = await boot(browser, planted, { width: 390, height: 844 }));
  try {
    const P = await pg.evaluate(async () => {
      await openWizard('collection');
      Object.assign(wizard.data, { itemCategory: 'manual', manualManufacturer: 'Walthers', manualItemType: 'Boxcar',
        manualDesc: '40ft boxcar', manualRoadName: 'GTW/Grand Trunk Western', manualRoadNumber: '516002', manualCondition: '8', manualHasBox: 'No' });
      wizard.steps = getSteps('collection');
      wizard.step = wizard.steps.findIndex(s => s.id === 'manualDesc');
      renderWizardStep();
      await new Promise(r => setTimeout(r, 150));
      const b1 = document.getElementById('wiz-owned-band');
      const rn = document.getElementById('manual-roadnum');
      const underRoad = !!(b1 && rn && (rn.compareDocumentPosition(b1) & Node.DOCUMENT_POSITION_FOLLOWING));
      wizard.step = wizard.steps.findIndex(s => s.id === 'confirm');
      renderWizardStep();
      await new Promise(r => setTimeout(r, 150));
      const b2 = document.getElementById('wiz-owned-band');
      const wb = document.getElementById('wizard-body');
      return { side: !!document.getElementById('wiz-owned-side'), underRoad, t1: b1 ? b1.textContent : '', onConfirm: !!(b2 && wb && wb.contains(b2)), t2: b2 ? b2.textContent : '' };
    });
    ok('B3 on a phone the band sits under the road number while typing', !P.side && P.underRoad && /40814/.test(P.t1), P);
    ok('B4 …and at the top of the Ready-to-save step', P.onConfirm && /You have this item/.test(P.t2), P);
    ok('E2 no page errors (phone)', errs.length === 0, errs);
  } finally { await ctx.close(); }
  return res;
}

function sourceChecks(files) {
  const f = n => (files && files[n]) || src(n);
  const out = {};
  const all = fs.readdirSync(APP).filter(n => /\.js$/.test(n));
  const defs = all.reduce((n, name) => n + (f(name).match(/function rrOwnSame\s*\(/g) || []).length, 0);
  out.S1 = { c: defs === 1, d: defs };
  out.S2 = { c: !/window\.rrOwnedCopies\s*=/.test(f('wizard.js')), d: 'wizard.js' };
  const pin = (files && files.__pin) || pinSource();   // the whole Photo Inbox, every piece (tests/lib/pin-source.js)
  out.S3 = { c: !/p\.owned && String\(p\.itemNum\) === num/.test(pin), d: 'the Photo Inbox' };
  const calls = [];
  all.forEach(name => { const re = /rrOwnedCopies\(([^)]{0,40})/g; let m; while ((m = re.exec(f(name)))) calls.push(name + ': ' + m[1]); });
  const bad = calls.filter(c => !/: (\{|_ownCand|cand\b)/.test(c) && !/wizard-pdlookup\.js/.test(c));
  out.S4 = { c: bad.length === 0, d: bad };
  const tl = f('tools.js');
  out.S5 = { c: /rrOwnSame\(/.test(tl) && !/\(pd\.itemNum \|\| ''\)\.trim\(\)\.toUpperCase\(\) \+ '\|'/.test(tl), d: 'tools.js grouping' };
  const iu = f('import-ui.js');
  const prev = iu.slice(iu.indexOf('function _impStepPreview('), iu.indexOf('function _impAlreadyOwnHtml('));
  out.S6 = { c: /html \+= _impAlreadyOwnHtml\(ws\)/.test(prev), d: 'the preview step' };
  return out;
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  try {
    const real = await runAll(browser, null);
    Object.keys(real).forEach(k => T(k, real[k].c, real[k].d));
    const S = sourceChecks();
    T('S1 the rule is defined once (rrOwnSame)', S.S1.c, S.S1.d);
    T('S2 the number-only rrOwnedCopies is gone from wizard.js', S.S2.c, S.S2.d);
    T('S3 no number-only "already own" search left in the Photo Inbox', S.S3.c, S.S3.d);
    T('S4 every rrOwnedCopies call passes what it knows (an object), never a bare number', S.S4.c, S.S4.d);
    T('S5 the Duplicate Checker groups by the rule, not by "itemNum|variation" text', S.S5.c, S.S5.d);
    T('S6 the Import preview step shows the "already have" card', S.S6.c, S.S6.d);
    if (plantsOn()) {
      const expect = {
        numberOnly: ['O1', 'B1', 'C1'], noRoad: ['O2', 'B2', 'C2'], wizardNumOnly: ['B1', 'B2'], noConfirmBand: ['B4'],
        forSaleCounted: ['O4', 'C4'], trackReported: ['C3'], importSilent: ['I1'], bridge: ['C1'], noUnitKind: ['O8', 'C6'],
      };
      for (const name of Object.keys(PLANTS)) {
        const res = await runAll(browser, PLANTS[name]());
        const turned = expect[name].filter(pre => Object.keys(res).some(k => k.startsWith(pre + ' ') && !res[k].c));
        T('X planted ' + name + ' turns ' + expect[name].join(' + ') + ' red', turned.length === expect[name].length, { turned, red: Object.keys(res).filter(k => !res[k].c) });
      }
      // source scans can fail
      const sx = sourceChecks({ 'wizard.js': src('wizard.js') + '\nwindow.rrOwnedCopies = function (n) {};\n' });
      T('X-S2 PLANTED: a number-only rrOwnedCopies back in wizard.js → S2 red', !sx.S2.c);
      const sy = sourceChecks({ 'tools.js': src('tools.js') + '\nvar q = rrOwnedCopies(pd.itemNum);\n' });
      T('X-S4 PLANTED: a bare-number call → S4 red', !sy.S4.c);
      const sz = sourceChecks({ 'browse.js': src('browse.js') + '\nfunction rrOwnSame(a, b) { return ""; }\n' });
      T('X-S1 PLANTED: a second copy of the rule → S1 red', !sz.S1.c);
      const sw = sourceChecks({ 'import-ui.js': src('import-ui.js').replace("  html += _impAlreadyOwnHtml(ws);   // 2026-11-30 (alreadyown)\n", '') });
      T('X-S6 PLANTED: the preview without the card → S6 red', !sw.S6.c);
    } else plantsSkipped(10);
  } finally { await browser.close(); }
  console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
