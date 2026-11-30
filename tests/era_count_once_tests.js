// ═══════════════════════════════════════════════════════════════════════════
// era_count_once_tests.js — phonestart (2026-11-28, [stated] Brad 07:47 CT
// "yes" to PLAN_2026-11-28_PHONE_STARTUP.md, Fix 1).
//
// The Dashboard's Era Progress card asks _eraMasterRows(ek) for ~58 eras, and
// the Dashboard is built ~10 times per open. The old body filtered the WHOLE
// catalog once per era: ~29 s of work per open at ordinary-Android speed on the
// 170,571-row catalog (MEASURE_2026-11-28_PHONE_STARTUP.md). Now one pass
// counts every era, kept until the catalog list changes.
//
// Proves, on a stand-in catalog with the real era ids and tab names (ERA_TABS):
//   E  the new counts EQUAL the old function's for every era — the loaded list,
//      the full-index fallback for an owned-but-unticked era, single-era mode
//   W  58 eras x 10 builds walk the catalog ONCE (a new list or a new length
//      walks it once more, never per era)
//   C  a changed catalog gives the new number (concat, push, tick, refresh)
//   P  planted offenders: the old per-era body is caught by W and by the scan
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const APP = path.join(__dirname, '..', 'app');
const read = f => fs.readFileSync(path.join(APP, f), 'utf8');

function grab(src, name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('missing function ' + name);
  let d = 0; const j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (d === 0) return src.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}
function grabConst(src, name) {
  const i = src.indexOf('const ' + name + ' = {');
  if (i < 0) throw new Error('missing const ' + name);
  let d = 0; const j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (d === 0) return src.slice(i, k + 1) + ';'; }
  }
  throw new Error('unbalanced ' + name);
}
function grabVarLine(src, name) {
  const m = new RegExp('^var ' + name + ' = .*$', 'm').exec(src);
  if (!m) throw new Error('missing var ' + name);
  return m[0];
}

let pass = 0, fail = 0;
function T(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (ok ? '' : '  -> got ' + JSON.stringify(got) + ', wanted ' + JSON.stringify(want)));
  ok ? pass++ : fail++;
}

const dash = read('dashboard.js');
const cfgSrc = read('config.js');
const ERA_TABS = eval('(' + grabConst(cfgSrc, 'ERA_TABS').replace(/^const ERA_TABS = /, '').replace(/;$/, '') + ')');

// The body as it was on live v0.9.2169 (main 75e383f4) — the reference.
const OLD_BODY = `function _eraMasterRows(ek) {
  var md = state.masterData || [], only = ERA_MASTER_TABS[ek];
  function _count(rows) {
    return rows.filter(function (m) {
      return m._era === ek && (!only || only.indexOf(m._tab) >= 0);
    }).length;
  }
  var n = _count(md);
  if (!n && state.masterAllRows && state.masterAllRows.length) n = _count(state.masterAllRows);
  if (!n && !only && typeof _currentEra !== 'undefined' && ek === _currentEra) n = md.length;
  return n;
}`;

// The counter, loaded from a dashboard.js source into one scope we can read.
function load(src, world) {
  const parts = ['var ERA_MASTER_TABS = ' + JSON.stringify(eval('(' + /var ERA_MASTER_TABS = (\{.*\});/.exec(src)[1] + ')')) + ';'];
  if (src.indexOf('function _eraCountAll(') >= 0) {
    parts.push(grabVarLine(src, '_eraCountMemo'), grab(src, '_eraCountAll'), grab(src, '_eraCountOf'));
  }
  parts.push(grab(src, '_eraMasterRows'));
  const f = new Function('world', 'var state = world.state; var _currentEra = world.era;\n' + parts.join('\n') +
    '\n;return { count: function (ek) { _currentEra = world.era; state = world.state; return _eraMasterRows(ek); } };');
  return f(world);
}

// ── a stand-in catalog with the real era ids and tab names ──
const eras = Object.keys(ERA_TABS).filter(e => ERA_TABS[e] && typeof ERA_TABS[e] === 'object');
let seed = 7;
const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
function catalog(nRows, eraList) {
  const rows = [];
  for (let i = 0; i < nRows; i++) {
    const e = eraList[rnd(eraList.length)];
    const tabs = Object.values(ERA_TABS[e]).filter(v => typeof v === 'string' && v);
    rows.push({ itemNum: String(1000 + i), _era: e, _tab: tabs[rnd(tabs.length)] || ('tab ' + e) });
  }
  return rows;
}
T('the stand-in uses the real era list (50+ eras)', eras.length >= 50, true);
T('Lionel Postwar has more than one tab (exercises ERA_MASTER_TABS)', Object.values(ERA_TABS.pw || {}).filter(v => typeof v === 'string' && v).length > 1, true);

const ticked = eras.filter((e, i) => i % 5 !== 0);           // every 5th era unticked
const md = catalog(170000, ticked);
const all = md.concat(catalog(40000, eras.filter((e, i) => i % 5 === 0)));

// E — the same numbers as the old body, every era
{
  const wNew = { state: { masterData: md, masterAllRows: all }, era: 'all' };
  const wOld = { state: { masterData: md, masterAllRows: all }, era: 'all' };
  const N = load(dash, wNew), O = load(OLD_BODY.replace('function _eraMasterRows', 'var ERA_MASTER_TABS = ' + /var ERA_MASTER_TABS = (\{.*\});/.exec(dash)[1] + ';\nfunction _eraMasterRows'), wOld);
  let diff = [];
  eras.concat(['all', 'nosuch']).forEach(ek => { const a = N.count(ek), b = O.count(ek); if (a !== b) diff.push(ek + ' new ' + a + ' old ' + b); });
  T('E1 every era: new count = old count (loaded list + full-index fallback), ' + eras.length + ' eras', diff, []);
  T('E2 Lionel Postwar counts its Items tab only (as before)', N.count('pw'), md.filter(m => m._era === 'pw' && m._tab === 'Lionel PW - Items').length);
  const unt = eras.find((e, i) => i % 5 === 0 && all.some(m => m._era === e));
  T('E3 an owned-but-unticked era is counted from the full index', N.count(unt), all.filter(m => m._era === unt).length);
  // single-era mode: rows not stamped with _era; the current era with no tab rule = everything loaded
  const single = md.slice(0, 5000).map(m => ({ itemNum: m.itemNum, _tab: m._tab }));
  const nonPw = eras.find(e => e !== 'pw');
  const w1 = { state: { masterData: single, masterAllRows: null }, era: nonPw };
  const w2 = { state: { masterData: single, masterAllRows: null }, era: nonPw };
  T('E4 single-era mode: the current era (no tab rule) = whatever is loaded', load(dash, w1).count(nonPw), O && load(OLD_BODY.replace('function _eraMasterRows', 'var ERA_MASTER_TABS = ' + /var ERA_MASTER_TABS = (\{.*\});/.exec(dash)[1] + ';\nfunction _eraMasterRows'), w2).count(nonPw));
  T('E5 single-era mode: Postwar keeps its tab rule (0 unstamped rows, as before)', load(dash, { state: { masterData: single }, era: 'pw' }).count('pw'), 0);
  T('E6 an empty catalog counts 0', load(dash, { state: { masterData: [] }, era: 'all' }).count('pw'), 0);
}

// W — walks of the catalog, counted through a Proxy on the list
function walking(rows) {
  const st = { reads: 0 };
  const p = new Proxy(rows, { get(t, k) { if (typeof k === 'string' && /^[0-9]+$/.test(k)) st.reads++; return t[k]; } });
  return { list: p, st };
}
function builds(src, rows, allRows, n) {
  const a = walking(rows), b = allRows ? walking(allRows) : null;
  const w = { state: { masterData: a.list, masterAllRows: b ? b.list : null }, era: 'all' };
  const C = load(src, w);
  for (let k = 0; k < n; k++) eras.forEach(ek => C.count(ek));
  return { walksMd: a.st.reads / rows.length, walksAll: b ? b.st.reads / allRows.length : 0, w, C, a };
}
{
  const small = md.slice(0, 20000), smallAll = small.concat(all.slice(md.length, md.length + 5000));
  const r = builds(dash, small, smallAll, 10);
  T('W1 ' + eras.length + ' eras x 10 builds walk the loaded catalog ONCE', r.walksMd, 1);
  T('W2 ... and the full index at most once', r.walksAll <= 1, true);
  // C — a change gives a fresh count
  const before = r.C.count(ticked[1]);
  r.w.state.masterData = small.concat(catalog(300, [ticked[1]]));      // a refresh/concat replaces the list
  T('C1 a new catalog list (concat) is counted again', r.C.count(ticked[1]), before + 300);
  const grown = r.w.state.masterData; grown.push({ itemNum: 'x', _era: ticked[1], _tab: 'tab' });
  T('C2 the same list grown in place (push) is counted again', r.C.count(ticked[1]), before + 301);
  r.w.state.masterData = grown.filter(m => m._era !== ticked[1]);       // a maker unticked
  T('C3 a maker taken off the list counts from the full index, not a stale number', r.C.count(ticked[1]), smallAll.filter(m => m._era === ticked[1]).length);
  // timing, for the record (not a gate)
  const t0 = Date.now(); builds(dash, md, all, 10); const ms = Date.now() - t0;
  console.log('INFO  58 eras x 10 builds on ' + md.length + ' rows: ' + ms + ' ms');
}

// P — planted offenders
{
  const planted = dash.replace(grab(dash, '_eraMasterRows'), OLD_BODY);
  T('P0 the plant replaced the body', planted !== dash && planted.indexOf('rows.filter(function (m)') >= 0, true);
  const r = builds(planted, md.slice(0, 20000), null, 10);
  T('P1 PLANTED old per-era body: W1 catches it (walks > 1)', r.walksMd > 1, true);
  const scan = src => { const b = grab(src, '_eraMasterRows'); return /\.filter\(/.test(b) || b.indexOf('_eraCountOf(') < 0; };
  T('S1 scan: _eraMasterRows counts through _eraCountOf, no per-era filter', scan(dash), false);
  T('S1 PLANTED old body is caught by the scan', scan(planted), true);
}

console.log('\n' + (fail ? fail + ' FAILED, ' : '') + pass + ' passed' + (fail ? '' : ' — ALL GREEN'));
process.exit(fail ? 1 : 0);
