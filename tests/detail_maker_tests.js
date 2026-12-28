#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// PAUL'S TWO ASKS — 2026-12-03 detailmaker + cardsort
// PLAN_2026-12-03_PAUL_ITEM_PAGE_AND_PHONE_SORT.md ([stated] Brad 11:41 CT "yes",
// 11:42 CT "build it"; customer Paul Harris's email of 2026-12-02).
//
//   M  THE ITEM PAGE — who made it, above the number (rrDetailMakerLine): the
//      catalog row's maker, else the copy's own; nobody knows → no line. The road
//      line (rrDetailRoadLine): "Grand Trunk Western - 630320".
//   C  THE PHONE CARD — a sorted list shows what it is sorted by (_collSortCardLine):
//      only when a sorted column is NOT already on the card (RR_MULTI_SORT.onCard);
//      then ONE line of every sorted column's value, in sort order ("GTW 620549").
//      Road Name + Item # alone add nothing (Brad: "redundant for lionel").
//   S  the page header and the phone card actually call them.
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
const AC = rd('app-collection.js'), BR = rd('browse.js'), CF = rd('config' + '.js');
const ON_CARD = (CF.match(/onCard:\s*\[([^\]]*)\]/) || [])[1];

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ── M: the item page ──
function runM(src) {
  const ctx = {
    rrEsc: esc, window: {},
    // the one maker rule, stubbed by its contract: the row's maker first, else the copy's saved maker
    rrMakerOf: o => (o.row && o.row._brand) || (o.copy && o.copy.manufacturer) || '',
  };
  vm.createContext(ctx);
  vm.runInContext(src.maker + '\n' + src.road + '\n;this.M = rrDetailMakerLine; this.R = rrDetailRoadLine;', ctx);
  return ctx;
}
function checksM(src) {
  const c = runM(src), r = [];
  const strip = h => String(h).replace(/<[^>]+>/g, '');
  r.push(['M1 a hand-typed copy shows its own maker above the number (Paul\'s Kadee)', strip(c.M(null, { manufacturer: 'Kadee' })) === 'Kadee']);
  r.push(['M2 a catalog item shows its catalog row\'s maker (Lionel too)', strip(c.M({ _brand: 'Lionel' }, { manufacturer: 'MTH' })) === 'Lionel']);
  r.push(['M3 nobody knows the maker → no line at all (never a guess)', c.M(null, { manufacturer: '' }) === '' && c.M(null, null) === '']);
  r.push(['M4 the maker line is escaped', c.M(null, { manufacturer: '<b>X' }).indexOf('<b>X') < 0]);
  r.push(['M5 road name + road number → "Grand Trunk Western - 630320"', strip(c.R('Grand Trunk Western', '630320')) === 'Grand Trunk Western - 630320']);
  r.push(['M5b the dash and the number never split ("- 630320" kept together)', /<span class="rr-detail-roadtail" style="white-space:nowrap">- <span class="rr-detail-roadnum"[^>]*>630320<\/span><\/span>$/.test(c.R('Grand Trunk Western', '630320'))]);
  r.push(['M6 no road number → the road name exactly as before', c.R('Santa Fe', '') === 'Santa Fe' && c.R('Santa Fe', undefined) === 'Santa Fe']);
  r.push(['M7 a road number with no road name stands alone; a leading # is dropped', strip(c.R('', '#630320')) === '630320']);
  return r;
}

// ── C: the phone card ──
function runC(src, levels, opts) {
  opts = opts || {};
  const ctx = {
    window: {},
    state: { filters: { owned: opts.owned !== false }, _browseTab: opts.tab || 'items' },
    RR_MULTI_SORT: { onCard: ON_CARD ? ON_CARD.split(',').map(s => s.trim().replace(/^'|'$/g, '')) : ['mfr', 'num', 'var', 'type', 'roadName'] },
    _collSortLevels: () => levels,
    _displayItemNum: it => it.itemNum,
    getTypeBucketLabel: it => it.itemType || '',
    rrCollDescText: it => it.description || '',
    rrMakerOf: o => (o.copy && o.copy.manufacturer) || '',
    _currencySymbol: () => '$', rrBestDate: pd => pd && pd.dateAdded, _formatDate: d => d,
    _COLL_EXTRA_COLS: [{ col: 'custom1', pdKey: 'custom1' }, { col: 'roadNumber', pdKey: 'roadNumber' }, { col: 'roadName', pdKey: 'roadName' }],
    rrRowExtraValue: (xc, pd) => String((pd && pd[xc.pdKey]) || '').trim(),
  };
  vm.createContext(ctx);
  vm.runInContext(src.val + '\n' + src.line + '\n;this.L = _collSortCardLine;', ctx);
  return ctx.L;
}
const PAUL = { item: { itemNum: '40814', roadName: 'Grand Trunk Western', itemType: 'Freight Car' },
               pd: { manufacturer: 'Kadee', custom1: 'GTW', roadNumber: '620549', roadName: 'Grand Trunk Western' } };
const LIO = { item: { itemNum: '2343-P', roadName: 'Santa Fe', itemType: 'Diesel Locomotive' }, pd: { manufacturer: 'Lionel', roadName: 'Santa Fe' } };
function checksC(src) {
  const r = [];
  const lv = (...cols) => cols.map(c => ({ col: c, dir: 'asc' }));
  r.push(['C1 Paul: sorted by Reporting Mark (custom) then Road Number → "GTW 620549"',
    runC(src, lv('custom1', 'roadNumber'))(PAUL.item, PAUL.pd) === 'GTW 620549']);
  r.push(['C2 Brad\'s Lionel: sorted by Road Name then Item # → nothing added (already on the card)',
    runC(src, lv('roadName', 'num'))(LIO.item, LIO.pd) === '']);
  r.push(['C3 once a column NOT on the card is sorted, the line carries every sorted column, in order',
    runC(src, lv('roadName', 'custom1'))(PAUL.item, PAUL.pd) === 'Grand Trunk Western GTW']);
  r.push(['C4 blank values are skipped (no stray spaces)',
    runC(src, lv('custom1', 'roadNumber'))(LIO.item, LIO.pd) === '']);
  r.push(['C5 no sort → no line', runC(src, [])(PAUL.item, PAUL.pd) === '']);
  r.push(['C6 only on My Collection\'s items (not the Master Catalog, not other tabs)',
    runC(src, lv('custom1'), { owned: false })(PAUL.item, PAUL.pd) === '' && runC(src, lv('custom1'), { tab: 'sets' })(PAUL.item, PAUL.pd) === '']);
  r.push(['C7 three levels in order (Est. Worth formatted as the table shows it)',
    runC(src, lv('custom1', 'roadNumber', 'worth'))(PAUL.item, Object.assign({ userEstWorth: '45' }, PAUL.pd)) === 'GTW 620549 $45']);
  return r;
}

function checksS(ac, br, cf) {
  return [
    ['S1 the item page header draws the maker line above the number', /<div style="flex:1;min-width:0">\s*\$\{_hdrMakerHtml\}\s*<div style="display:flex;align-items:center;gap:0\.75rem/.test(ac)
      && /var _hdrMakerHtml = rrDetailMakerLine\(item, \(!_wantMode && pd\) \? pd : null\);/.test(ac)],
    ['S2 the item page header draws the road line with the copy\'s Road Number', /var _hdrRoadDiv = '<div class="rr-detail-road"[^']*>' \+ _hdrRoadHtml \+ '<\/div>';/.test(ac)
      && /var _hdrRoadHtml = rrDetailRoadLine\(it\.roadName, _ownPd \? pd\.roadNumber : '', rrOwnMarkHtml\(_ownPd, 'roadName'\)\);/.test(ac) && /const _ownPd = \(!_wantMode && pd\) \? pd : null;/.test(ac)],
    // 2026-12-04 (roadwrap): wide screen — in the left column as before; narrow screen — under the
    // header at full width (beside the In Collection badge it had half a phone and wrapped).
    ['S5 wide screen: the road line stays in the header\'s left column', /\$\{_isPhoneDetail \? '' : _hdrRoadDiv\}\s*\$\{_isPhoneDetail \? '' : _descBlock/.test(ac)],
    ['S6 narrow screen: the road line sits under the header at full width', /\$\{_copyChip\}`\}\s*<\/div>\s*<\/div>\s*\$\{_isPhoneDetail \? _hdrRoadDiv : ''\}\s*<\/div>`;/.test(ac)],
    ['S3 the phone card draws the sort line at its top', /var _sl = _collSortCardLine\(item, pd\);[^\n]*browse-card-sortline/.test(br)],
    ['S4 the card\'s own columns are named once, in RR_MULTI_SORT.onCard', /onCard:\s*\['mfr', 'num', 'var', 'type', 'roadName'\]/.test(cf)],
  ];
}

const SRC = {
  maker: grab(AC, 'function rrDetailMakerLine(row, pd)'), road: grab(AC, 'function rrDetailRoadLine(roadName, roadNumber, markHtml)'),
  val: grab(BR, 'function _collSortCardValue(col, item, pd)'), line: grab(BR, 'function _collSortCardLine(item, pd)'),
};
ok('found rrDetailMakerLine, rrDetailRoadLine, _collSortCardValue and _collSortCardLine', !!(SRC.maker && SRC.road && SRC.val && SRC.line));
for (const [n, c, w] of checksM(SRC)) ok(n, c, w);
for (const [n, c, w] of checksC(SRC)) ok(n, c, w);
for (const [n, c] of checksS(AC, BR, CF)) ok(n, c);

if (!plantsOn()) { plantsSkipped(7); }
else {
  const P1 = Object.assign({}, SRC, { maker: SRC.maker.replace("if (!m) return '';", "if (!m) m = 'Lionel';") });
  ok('P1 planted: M3 goes red when an unknown maker is filled in', P1.maker !== SRC.maker && checksM(P1)[2][1] === false);
  const P2 = Object.assign({}, SRC, { road: SRC.road.replace(/return nm \? rrEsc\(nm\) \+ \(markHtml \|\| ''\) \+ ' <span class="rr-detail-roadtail"[^\n]*/, 'return rrEsc(nm);') });
  ok('P2 planted: M5 goes red when the road number is dropped', P2.road !== SRC.road && checksM(P2)[4][1] === false);
  const P3 = Object.assign({}, SRC, { line: SRC.line.replace("if (L.every(function (l) { return on.indexOf(l.col) >= 0; })) return '';", '') });
  ok('P3 planted: C2 goes red when a sort the card already shows still adds a line', P3.line !== SRC.line && checksC(P3)[1][1] === false);
  const P4 = Object.assign({}, SRC, { line: SRC.line.replace('.filter(Boolean).join(\' \')', '.join(\' \')') });
  ok('P4 planted: C4 goes red when blanks are not skipped', P4.line !== SRC.line && checksC(P4)[3][1] === false);
  const p5 = AC.replace('        ${_hdrMakerHtml}\n', '');
  ok('P5 planted: S1 goes red when the header stops drawing the maker line', p5 !== AC && checksS(p5, BR, CF)[0][1] === false);
  const P6 = Object.assign({}, SRC, { road: SRC.road.replace(' style="white-space:nowrap"', '') });
  ok('P6 planted: M5b goes red when the dash and number may split', P6.road !== SRC.road && checksM(P6)[5][1] === false);
  const p7 = AC.replace("    ${_isPhoneDetail ? _hdrRoadDiv : ''}\n", '');
  ok('P7 planted: S6 goes red when the phone loses the full-width road line', p7 !== AC && checksS(p7, BR, CF)[3][1] === false);
}

console.log(`\n${fail ? 'FAILED' : 'PASSED'}  —  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
