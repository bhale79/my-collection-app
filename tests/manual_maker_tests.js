#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// "WHO MADE THIS ITEM?" IS NEVER SKIPPED ON A HAND-TYPED ADD — 2026-12-01 manualmaker
//
// From hand-test T-2026-12-01-01 (Paul Harris's requests), Brad's computer:
// picking "Manual — item not in our catalogs" skipped "Who made this item?" and
// quietly used the maker on the first screen (the Manufacturer filter, remembered
// from the last add — Lionel). A hand-typed RMT car got no "You have this item"
// box (the check is maker-aware: it saw a Lionel car) until he went back and
// picked RMT — and the item would have SAVED as Lionel.
// Cause: wizardChooseCategory('manual') (wizard-handlers.js) pressed Next 150 ms
// after opening the manual steps, "past the itemCategory step" — a step the manual
// list no longer has; its step 0 IS "Who made this item?".
// [stated] Brad 2026-12-01 08:41 CT "yes and emergency ship it".
//
//   B  BEHAVIOUR — the real wizardChooseCategory, run with the wizard stubbed:
//      choosing Manual opens step 0, renders it, and NEVER presses Next (no timer
//      that calls wizardNext); the carried maker is kept (shown pre-picked);
//      a catalog ('lionel') choice still advances as before.
//   S  the steps — the manual list's FIRST step is "Who made this item?"; the
//      kind switch (_wizSetKind) carries the first screen's maker in as
//      manualManufacturer (pre-picked, not skipped); Next refuses an empty maker.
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

// the body of a top-level function, by brace count (strings here hold no braces that matter)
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

const WH = rd('wizard-handlers.js'), WZ = rd('wizard.js'), WS = rd('wizard-steps.js');
const CHOOSE = grab(WH, 'async function wizardChooseCategory(catId)');

// Run wizardChooseCategory for real, in a sandbox: its own code, the wizard stubbed.
async function runChoose(fnSrc, catId, startData) {
  const timers = [], calls = { next: 0, render: 0 };
  const ctx = {
    wizard: { step: 3, tab: 'collection', data: Object.assign({}, startData), steps: [], matchedItem: { x: 1 } },
    _currentEra: '', switchEra: async () => {},
    getSteps: () => [{ id: 'manualManufacturer', type: 'manualManufacturer' }, { id: 'manualItemNum', type: 'text' }],
    renderWizardStep: () => { calls.render++; },
    wizardNext: () => { calls.next++; },
    setTimeout: (fn, ms) => { timers.push(fn); return timers.length; },
    state: { userDefinedTabs: [] }, appPrompt: async () => '',
  };
  vm.createContext(ctx);
  vm.runInContext(fnSrc + '\n;this.__choose = wizardChooseCategory;', ctx);
  await ctx.__choose(catId);
  timers.forEach(fn => { try { fn(); } catch (e) {} });   // fire every queued timer
  return { w: ctx.wizard, calls, timers: timers.length };
}

const MANUAL_STEPS = (() => {
  const i = WS.indexOf("if (wizard.data.itemCategory === 'manual') {");
  return i < 0 ? '' : WS.slice(i, i + 700);
})();
const SETKIND = grab(WZ, 'function _wizSetKind(kind)');
const NEXT = grab(WZ, 'async function _wizardNextCore()');   // wizardNext's body (the guards live here)

function checksB(fnSrc) {
  return (async () => {
    const r = [];
    const m = await runChoose(fnSrc, 'manual', { manualManufacturer: 'Lionel', itemNum: '9999', _era: '' });
    r.push(['B1 choosing Manual opens step 0 ("Who made this item?") and shows it', m.w.step === 0 && m.calls.render >= 1 && m.w.data._manualEntry === true]);
    r.push(['B2 choosing Manual NEVER presses Next — no timer, no wizardNext (Brad\'s RMT car)', m.calls.next === 0 && m.timers === 0,
      'wizardNext calls ' + m.calls.next + ', timers ' + m.timers]);
    r.push(['B3 the maker carried in from the first screen is kept, to show pre-picked', m.w.data.manualManufacturer === 'Lionel']);
    r.push(['B4 the stale catalog number is still cleared on the way into Manual', !('itemNum' in m.w.data) && m.w.matchedItem === null]);
    const c = await runChoose(fnSrc, 'lionel', { _era: '' });
    r.push(['B5 a catalog choice still advances as before (only Manual changed)', c.calls.next === 1]);
    return r;
  })();
}

function checksS(manualSteps, setKind, next) {
  const firstStep = (manualSteps.match(/return \[\s*\{\s*id:\s*'([^']+)'/) || [])[1];
  return [
    ['S1 the manual step list starts with "Who made this item?" (manualManufacturer)', firstStep === 'manualManufacturer', 'first step: ' + firstStep],
    ['S2 the kind switch carries the first screen\'s maker in as manualManufacturer (pre-picked)',
      /kind === 'manual' && _carryMfr\) wizard\.data\.manualManufacturer = _carryMfr/.test(setKind)],
    ['S3 the kind switch opens Manual through wizardChooseCategory (the one way in)', /wizardChooseCategory\(kind\)/.test(setKind)],
    ['S4 Next refuses an empty maker on "Who made this item?"',
      /s\.type === 'manualManufacturer' && !\(wizard\.data\.manualManufacturer \|\| ''\)\.trim\(\)\)\s*\{\s*showToast/.test(next)],
  ];
}

(async () => {
  ok('found wizardChooseCategory, _wizSetKind, _wizardNextCore and the manual step list', !!(CHOOSE && SETKIND && NEXT && MANUAL_STEPS));
  for (const [n, c, w] of await checksB(CHOOSE)) ok(n, c, w);
  for (const [n, c, w] of checksS(MANUAL_STEPS, SETKIND, NEXT)) ok(n, c, w);

  // ── PLANTED offenders ──
  if (!plantsOn()) { plantsSkipped(4); }
  else {
    const P = [];
    // P1 the old auto-advance put back
    const back = CHOOSE.replace(/(wizard\.step = 0;\s*renderWizardStep\(\);)(\s*\/\/ 2026-12-01 \(manualmaker)/,
      '$1\n    setTimeout(() => wizardNext(), 150);$2');
    ok('P1 planted: the old auto-advance is put back (the plant took)', back !== CHOOSE);
    const b1 = await checksB(back);
    ok('P1 planted: B2 goes red when Manual presses Next again', b1.find(x => x[0].startsWith('B2'))[1] === false);
    // P2 an immediate wizardNext() (no timer) — still a skip
    const now = CHOOSE.replace(/(wizard\.step = 0;\s*renderWizardStep\(\);)(\s*\/\/ 2026-12-01 \(manualmaker)/, '$1\n    wizardNext();$2');
    const b2 = await checksB(now);
    ok('P2 planted: B2 goes red on a direct wizardNext() too', now !== CHOOSE && b2.find(x => x[0].startsWith('B2'))[1] === false);
    // P3 the maker step moved off step 0
    const moved = MANUAL_STEPS.replace("{ id: 'manualManufacturer', title: 'Who made this item?', type: 'manualManufacturer' },\n", '');
    ok('P3 planted: S1 goes red when "Who made this item?" is not the first step',
      moved !== MANUAL_STEPS && checksS(moved, SETKIND, NEXT)[0][1] === false);
    // P4 the empty-maker guard removed from Next
    const noGuard = NEXT.replace("s.type === 'manualManufacturer' && !(wizard.data.manualManufacturer || '').trim()", 'false');
    ok('P4 planted: S4 goes red when Next stops refusing an empty maker',
      noGuard !== NEXT && checksS(MANUAL_STEPS, SETKIND, noGuard)[3][1] === false);
  }

  console.log(`\n${fail ? 'FAILED' : 'PASSED'}  —  ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
