#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// IMPORT ROUND TRIP — importroundtrip, 2026-11-29   (real Chromium, the REAL app)
//
// PLAN_2026-11-29_IMPORT_ROUND_TRIP.md ([stated] Brad 15:06 CT "Yes for 1" plan,
// 15:44 CT "Yes" build). Drift audit #1 + #2: Export Full Collection (v0.9.2176)
// writes every column; Import a Spreadsheet could not read the file back (it
// split lines on commas), had places for ~33 columns, read "Era" as Year Made,
// threw Variation away and doubled a collection imported twice.
//
// A  round trip into ANOTHER account: a collection with every kind of copy and
//    EVERY collection column filled goes through the REAL export, then the REAL
//    import screens (the file picked as a .csv, every primary button pressed),
//    and the rows the import writes are compared column by column with the
//    copies they came from:
//    A1 every column comes back exactly (but the named not-imported ones)
//    A2 the catalog copy links to EXACTLY its own row (Row ID, key, catalog) —
//       there are three rows numbered 9001 (two with variation 1, in two eras)
//    A3 a hand-entered copy stays hand-entered (era Manual, no catalog link)
//    A4 a new Inventory ID each, this import's batch, never a moved copy's marks
//    A5 Purchased From: the saved contact's name in the file links back to it
//    A6 a custom column the member named lands in a column of that name
//    A7 the automatic setup is never asked about an export (nothing sent out)
//    A8 the column screen says it is an export and shows the 7 Catalog and the
//       4 link columns as not imported
//    A9 a sticker already on another copy here is left off — and the done
//       screen says so
// B  the SAME file into the SAME collection: nothing written, "2 already in
//    your collection", a Close button instead of Next
// C  any other sheet: a column's own heading is recognised ("Item Only Price",
//    "Variation", "Box Condition (1-10)"), "Era" is NOT Year Made, the
//    automatic setup may answer with every destination (Command IDs too —
//    audit #2), and the CSV reader keeps quoted commas / quotes / line breaks
// P  a spreadsheet's photo: the item gets the copy's photo folder as its Item
//    Photo Link (since v0.9.1575 the link went to a column name that does not
//    exist, so every imported photo was uploaded and never shown — [stated]
//    Brad "Yes, include it")
// S  the not-imported list gives a reason for every column on it, and every
//    collection column is either a destination or on that list
// X  planted offenders — each one turns a named check above red
// ═══════════════════════════════════════════════════════════════════════════
const { T, tally, boot, sourceS, launch, runAllWith } = require('./lib/import-round-trip-lib.js');
// The planted offenders for every check below live in tests/import_round_trip_plants_a_tests.js + _b_tests.js.
(async () => {
  const browser = await launch();
  try {
    const real = await runAllWith(browser)(null);
    Object.keys(real).forEach(k => T(k, real[k].c, real[k].d));
    { const b = await boot(browser, null); const s = await sourceS(b.pg); await b.ctx.close();
      T('S1 every collection column is an import destination or on the not-imported list', s.nowhere.length === 0, s.nowhere);
      T('S2 every column on the not-imported list is a real column and says why', s.noReason.length === 0 && s.unknown.length === 0, s); }
  } finally { await browser.close(); }
  console.log('\n' + tally.pass + ' passed, ' + tally.fail + ' failed');
  process.exit(tally.fail ? 1 : 0);
})();
