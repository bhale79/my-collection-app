#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// IMPORT ROUND TRIP — the planted offenders, part B (importroundtrip, 2026-11-29)
// Each planted mistake (the old code served in place of the real file) must turn
// its named check in tests/import_round_trip_tests.js red. Harness:
// tests/lib/import-round-trip-lib.js. Split from the real checks so each suite
// stays near a minute alone (rules_testing).
// ═══════════════════════════════════════════════════════════════════════════
const { T, tally, PLANTS, EXPECT, launch, runAllWith } = require('./lib/import-round-trip-lib.js');
const HALF = 'b';   // second half of PLANTS (split so each suite stays near half a minute alone)
(async () => {
  const browser = await launch();
  const runAll = runAllWith(browser);
  try {
    if (HALF === 'a') T('X0 every planted offender names the check it must turn red', Object.keys(PLANTS).every(k => EXPECT[k] && EXPECT[k].length) && Object.keys(EXPECT).every(k => PLANTS[k]), Object.keys(PLANTS).filter(k => !EXPECT[k]));
    // (each planted check is GREEN on the real code in tests/import_round_trip_tests.js — run beside it)
    const names = Object.keys(PLANTS), half = Math.ceil(names.length / 2);
    for (const name of (HALF === 'a' ? names.slice(0, half) : names.slice(half))) {
      const p = PLANTS[name]();
      const which = Array.from(new Set(EXPECT[name].map(k => k[0]))).join('');
      const res = await runAll(p, which);
      const turned = EXPECT[name].filter(pre => Object.keys(res).some(k => k.startsWith(pre + ' ') && !res[k].c));
      T('X planted ' + name + ' turns ' + EXPECT[name].join(' + ') + ' red', turned.length === EXPECT[name].length, { turned, red: Object.keys(res).filter(k => !res[k].c) });
    }
  } finally { await browser.close(); }
  console.log('\n' + tally.pass + ' passed, ' + tally.fail + ' failed');
  process.exit(tally.fail ? 1 : 0);
})();
