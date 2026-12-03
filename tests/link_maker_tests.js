#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// "VIEW ON …" NEVER LENDS ANOTHER MAKER'S PAGE — 2026-12-03 linkmaker
//
// Customer Paul Harris's screenshot: his hand-typed Kadee 40814 GTW boxcar showed
// "View on Atlas", and it opened Atlas N 40814 — a Milwaukee Road 2-bay hopper.
// Cause: _itemExternalLinkURL (browse.js) borrows a same-number catalog row's
// page when the item has none, by NUMBER alone; its only guard (same era) does
// nothing for a hand-typed copy, which has no era. The item page's copy object
// (app-collection.js, no catalog row) also dropped the copy's own maker.
// [stated] Brad 2026-12-03 09:02 CT "yes then emergency ship it".
//
//   B  BEHAVIOUR — the real _itemExternalLinkURL (its two helpers are inner functions), run with the
//      catalog stubbed: Paul's Kadee car gets a search that names Kadee, never the
//      Atlas page; a copy with no maker and no era borrows nothing; a catalog row
//      still borrows its own maker's sibling page (unchanged); a hand-typed Atlas
//      car borrows Atlas's page only when the scale agrees.
//   S  the item page's no-catalog-row copy carries the copy's own maker.
//   P  PLANTED offenders — each turns its check red.
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path'), vm = require('vm');
const APP = path.join(__dirname, '..', 'app');
const rd = f => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function ok(name, cond, why) {
  if (cond) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (why ? '  —  ' + why : '')); }
}
function grab(src, head) {
  const i = src.indexOf(head);
  if (i < 0) return '';
  let j = src.indexOf('{', i), depth = 0;
  for (let k = j; k < src.length; k++) {
    const c = src[k];
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return src.slice(i, k + 1); }
  }
  return '';
}

const BR = rd('browse.js'), AC = rd('app-collection.js');
// the helpers are INNER functions of _itemExternalLinkURL, so lifting it alone carries them
const SRC = { link: grab(BR, 'function _itemExternalLinkURL(item)') };

const ATLAS_N_PAGE = 'https://archive.atlasrr.com/NFreight/arc-n2bayoffsethopper.htm';
const ATLAS_N_40814 = { itemNum: '40814', _tab: 'Atlas N', _era: 'atlasN', gauge: 'N', roadName: 'Milwaukee Road', refLink: ATLAS_N_PAGE };

function run(src, item, bucket) {
  const brandOfTab = { 'Atlas N': 'Atlas', 'Atlas HO': 'Atlas', 'Walthers HO': 'Walthers' };
  const ctx = {
    window: {},
    state: { masterByItem: new Map([['40814', bucket]]) },
    rrMakerOf: o => (o && o.row && brandOfTab[o.row._tab]) || '',
    rrMakerSame: (a, b) => !a || !b || String(a).toLowerCase() === String(b).toLowerCase(),
    _makerForTab: t => brandOfTab[Object.keys(brandOfTab).find(k => k.toLowerCase() === t)] || '',
    rrSearchTerms: () => '', rrSearchNumber: it => it.itemNum,
  };
  vm.createContext(ctx);
  vm.runInContext(src.link + '\n;this.__link = _itemExternalLinkURL;', ctx);
  return ctx.__link(item);
}

function checksB(src) {
  const r = [];
  const paul = { itemNum: '40814', manufacturer: 'Kadee', description: "40' Rebuilt Steel Boxcar", roadName: 'Grand Trunk Western', yearProd: '1951-01' };
  const u1 = run(src, paul, [ATLAS_N_40814]);
  r.push(['B1 Paul\'s Kadee 40814 never opens Atlas N 40814 (the Milwaukee Road hopper)', u1 !== ATLAS_N_PAGE, 'got ' + u1]);
  r.push(['B2 ...it gets a search that names Kadee and his own words instead', /google\.com\/search\?q=Kadee%2040814/.test(u1 || ''), 'got ' + u1]);
  const u3 = run(src, { itemNum: '40814', description: 'boxcar' }, [ATLAS_N_40814]);
  r.push(['B3 a copy with no maker and no era borrows nothing', u3 !== ATLAS_N_PAGE, 'got ' + u3]);
  const box = { itemNum: '40814', _tab: 'Atlas N', _era: 'atlasN', gauge: 'N', itemType: 'Box' };
  r.push(['B4 a catalog row still borrows its own maker\'s sibling page (unchanged)', run(src, box, [ATLAS_N_40814, box]) === ATLAS_N_PAGE]);
  const other = { itemNum: '40814', _tab: 'Walthers HO', _era: 'walthersHO', gauge: 'HO' };
  r.push(['B5 a catalog row of another era/maker never borrows it (unchanged)', run(src, other, [ATLAS_N_40814]) !== ATLAS_N_PAGE]);
  r.push(['B6 a hand-typed Atlas N car borrows Atlas N\'s page (same maker, same scale)',
    run(src, { itemNum: '40814', manufacturer: 'Atlas', gauge: 'N' }, [ATLAS_N_40814]) === ATLAS_N_PAGE]);
  r.push(['B7 a hand-typed Atlas HO car does not borrow the Atlas N page (scales differ)',
    run(src, { itemNum: '40814', manufacturer: 'Atlas', gauge: 'HO' }, [ATLAS_N_40814]) !== ATLAS_N_PAGE]);
  return r;
}

function checkS(ac) {
  const i = ac.indexOf('const it = item ? (');
  const block = i < 0 ? '' : ac.slice(i, i + 3000);
  return ['S1 the item page\'s no-catalog-row copy carries the copy\'s own maker (pd.manufacturer)',
    /manufacturer:\s*_baseItem \? '' : String\(\(pd && pd\.manufacturer\) \|\| ''\)\.trim\(\)/.test(block)];
}

ok('found _itemExternalLinkURL with its two inner helpers', !!SRC.link && SRC.link.indexOf('function _rrLinkMakerOf(') > 0 && SRC.link.indexOf('function _rrLinkLenderFits(') > 0);
for (const [n, c, w] of checksB(SRC)) ok(n, c, w);
{ const [n, c] = checkS(AC); ok(n, c); }

if (!plantsOn()) { plantsSkipped(4); }
else {
  // P1 the maker check removed — the number-only borrow is back
  const p1 = { link: SRC.link.replace('if (!_rrLinkLenderFits(item, _myMaker, _r)) continue;', '') };
  ok('P1 planted: B1 goes red when the lender\'s maker is not checked', p1.link !== SRC.link && checksB(p1)[0][1] === false);
  // P2 the "no era and no maker → borrow nothing" gate removed (and the helper's own guard)
  const p2 = { link: SRC.link.replace('if (!item._era && !_myMaker) break;', '').replace("if (!item._era && (!myMaker || !lm)) return false;", '') };
  ok('P2 planted: B3 goes red when a copy with no maker and no era may borrow', checksB(p2)[2][1] === false);
  // P3 the scale check removed
  const p3 = { link: SRC.link.replace('if (g1 && g2 && g1.indexOf(g2) < 0 && g2.indexOf(g1) < 0) return false;', '') };
  ok('P3 planted: B7 goes red when the scales are not compared', p3.link !== SRC.link && checksB(p3)[6][1] === false);
  // P4 the copy's maker dropped from the item page object
  const p4 = AC.replace("manufacturer: _baseItem ? '' : String((pd && pd.manufacturer) || '').trim(),", '');
  ok('P4 planted: S1 goes red when the item page drops the copy\'s maker', p4 !== AC && checkS(p4)[1] === false);
}

console.log(`\n${fail ? 'FAILED' : 'PASSED'}  —  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
