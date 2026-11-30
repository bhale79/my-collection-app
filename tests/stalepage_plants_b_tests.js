#!/usr/bin/env node
// STALEPAGE — 2026-11-08 · the planted offenders, second half (P14–P25).
// Real Chromium through playwright, the REAL app. Everything — the scenarios,
// the checks, the planted offenders and the story — lives in ONE place,
// tests/lib/stalepage_lib.js; the suite is split in four files (2026-11-09,
// stalesplit) only so each one finishes well inside run-all's 180 s limit for
// a quick suite. Run:  node tests/run-all.js --only stalepage
'use strict';
// 2026-11-29 gate: this whole file is planted proofs — they run nightly; the ship gate skips it when the file is unchanged (tests/lib/plants.js).
if (!require('./lib/plants').plantsOn()) { require('./lib/plants').plantsSkipped(1); process.exit(0); }
require('./lib/stalepage_lib.js').runSection('plants_b', 'stalepage_plants_b_tests')
  .catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
