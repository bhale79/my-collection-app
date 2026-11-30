// ══ tests/lib/plants.js — when do a suite's planted-offender proofs run? ═══
//
// [stated] Brad 2026-11-29 13:23 CT: "can we audit or combine any of those
// together to shorten test time?" → audit (TEST_TIME_AUDIT_2026-11-29.md): the
// ship gate's 58 minutes are mostly the real-browser suites re-running their
// whole scenario once per PLANTED OFFENDER (the "prove this test can fail"
// checks — menards_cars: 1 real run + 12 planted runs). → 14:50 CT "No just
// change what you think we should do".
//
// The rule:
//   - Planted proofs prove the TEST can still see a fault. They always run in
//     the NIGHTLY run (node tests/run-all.js --all), which alerts on red.
//   - The SHIP GATE (node tests/run-all.js --gate) skips them for suites whose
//     own file is unchanged. A suite this release adds or changes ALWAYS runs
//     its planted proofs before it ships.
//   - The real checks (everything that tests the app) run in both.
//
// run-all decides per suite and tells the suite through RR_PLANTS=off.
// A suite asks:  if (plantsOn()) { ...planted section... } else plantsSkipped(n)
// plantsSkipped prints "N SKIPPED (planted proofs run nightly)" so the board
// counts it — a skipped section is visible, never silent.
'use strict';

function plantsOn() {
  return process.env.RR_PLANTS !== 'off';
}

function plantsSkipped(count) {
  const n = Number(count) > 0 ? Number(count) : 1;
  const line = '  ' + n + ' SKIPPED (planted proofs run nightly; the gate skips them for an unchanged suite)';
  console.log(line);
  return line;
}

module.exports = { plantsOn, plantsSkipped };
