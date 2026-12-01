#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// THE LEFT MENU'S WIDTH — the second half of the planted offenders (menuwidth,
// 2026-11-29). Every claim in menu_width_tests.js must be able to go red; these
// are P17–P39 (the walks, checks and plants are in tests/lib/menu-width-world.js).
// Split from menu_width_tests.js so each suite stays well inside 180 s with four
// suites running at once.
// ═══════════════════════════════════════════════════════════════════════════
const W = require('./lib/menu-width-world.js');
const { plantsOn, plantsSkipped } = require('./lib/plants.js');
if (!W.L.pw) { console.log('FAILED  —  menu_width_plants_tests needs playwright and it is not installed.'); process.exit(1); }
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail))); cond ? pass++ : fail++; }

(async () => {
  const browser = await W.launch();
  try {
    const ids = ['P17', 'P18', 'P19', 'P20', 'P21', 'P22', 'P23', 'P24', 'P25', 'P26', 'P27', 'P28', 'P29', 'P30', 'P31', 'P32', 'P33', 'P34', 'P35', 'P36', 'P37', 'P38', 'P39'];
    if (plantsOn()) await W.runPlanted(browser, ids, T); else plantsSkipped(ids.length);
  } finally { await browser.close(); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILED'); process.exit(1); }
})().catch(e => { console.log('FAILED  —  ' + e.message); process.exit(1); });
