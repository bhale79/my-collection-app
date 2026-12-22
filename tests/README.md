# The test battery

## Run everything (Session 94)

    npm test                          every quick suite — about a minute, 4 abreast
    node tests/run-all.js --browser   the slow real-Chromium gates (guides, photo viewer, sw) —
                                      one at a time, minutes to an hour; run when guides,
                                      the wizard's photo viewer or app/sw.js change
    node tests/run-all.js --all       both
    node tests/run-all.js --only inbox   just the suites whose file name contains "inbox"
    node tests/run-all.js --list      show which tier every file is in

## THE ship gate: --ship (2026-12-22, fastgate)

    node tests/run-all.js --ship --receipt /abs/ship_vNNNN.receipt.json

Brad 2026-12-21: "We can't take hours to update the app." The runner picks the
suites itself from what the tree changes against origin/main:

- every small check (suites that open no page, ~10 min in all);
- every suite whose source (its file + every tests/ file it requires) names a
  name the release changes in an app file: a function, class, const or
  window.X, read with acorn at the top level AND at the top of an IIFE body,
  plus every name in that file whose source mentions a changed one, followed
  through (so the export a suite names is caught when only its helper changed);
  in an .html file the ids, classes, data-* and onclick functions on the changed
  lines; in a .css file the classes and ids of the changed rules (a 1–2 letter
  or stock name such as `t` or `init` picks nothing by itself);
- every suite that opens the page (index.html) when the change is PAGE-WIDE:
  code that runs as the page loads was added, changed or moved; an inline
  script, a stylesheet link or a script tag for a file that already existed
  changed; a CSS rule with no class or id changed; a data file changed;
- every suite the release adds or changes or whose tests/ helpers changed;
- `tests/lib/core-smoke.json` "smoke" when a CORE file changes, and its "page"
  walks (layout, contrast, cover, guide, keyboard, Safari — ~5 min) when markup,
  styles or page-wide code change. A suite on either list that is missing makes
  the receipt fail receipt_guard.py.

EVERYTHING runs when git can't say what changed, something outside app/ and
tests/ changed, an app file will not parse, acorn is missing, or the tree changes
`tests/run-all.js` or `tests/lib/core-*.json` — the runner cannot pick its own
suites, so such a release ships on `--gate`. Planted proofs as --gate. Receipt
tier "ship" with a "ship" record; receipt_guard.py accepts it only on the FINAL
bytes (never as a builder's quick-gate receipt), and only when the record saw
every staged app and tests/ file, ran every staged suite, and ran every smoke
suite it needed. Estimated over the 18 releases v0.9.2196 → v0.9.2213 (from
the suites' own run times): 10 in 3–23 min, 3 in ~28 min, 3 big ones in 47–58 min,
and the 2 that changed files outside app/ and tests/ the full hour; wanthand
v0.9.2236 ~45 min. --gate took ~62 min for every one. The full `--all`
stays nightly and catches what the pick leaves (a suite that reaches a changed
function only through a caller it does not name, onclick / window[...]
dispatch, words read through a function).
Plan: PLAN_2026-12-22_FAST_RELEASE_GATE.md.

## The old ship gate: --gate (2026-11-29)

    node tests/run-all.js --gate --receipt ../ship_x.receipt.json

Every suite of `--all`, but a suite whose OWN file is unchanged against
origin/main skips its planted-offender proofs (the re-runs that prove a test
can fail). Those run every night in `--all`. A suite this release adds or
changes always runs its proofs; a changed `tests/lib/` helper runs them all.
A suite opts in with `tests/lib/plants.js`: `if (plantsOn()) { …planted… }
else plantsSkipped(n)` — the skip prints "n SKIPPED", never silent. Receipt
tier "gate"; receipt_guard.py accepts it for CORE files only when every staged
suite is in the receipt's `plants.ran_for`. Why: TEST_TIME_AUDIT_2026-11-29.md.

## A load flake doesn't void the gate: re-check alone (2026-11-30)

At the end of a WHOLE run that writes a receipt (`--all --receipt`, `--gate
--receipt`, `--ship --receipt`; never `--only` / `--fast`, never a run without `--receipt` such as
the nightly run), up to 2 red QUICK-tier suites are run again with nothing
beside them, 3 times in a row. All 3 green → RECOVERED: the run passes, and the
receipt lists it under `recovered` (the full-run FAIL lines + all 3 alone runs)
beside `first_run_red`. Never re-checked: a browser-tier suite (it already ran
alone); a suite this tree adds or edits. (Until 2026-12-22 a suite whose source
named an app file this tree changes was kept red too; fastgate retired that rule —
kw_book_tests, an 80 ms wait green alone 5/5, cost wanthand a whole hour.)
No re-check at all when more than 2 are red, a file is unclassified, git can't
list this tree's changes, or the tree changes the runner itself, any tests/ file
that is not a top-level suite or .md (a helper, a fixture), or anything outside
app/ and tests/ (suites run tools/ scripts too). A suite is also never
re-checked when anything it requires under tests/ (followed through) changed. The receipt
records the main it compared against and the app files it saw changed. receipt_guard.py checks the recovered list again before a ship and
names recovered suites in the ship log. Why: v0.9.2182 needed the 63-minute gate
three times for two one-off load flakes. PLAN_2026-11-29_LONE_FLAKE_RERUN.md.

## Before a release: the fast gate (2026-10-19)

    node tests/run-all.js --fast --with report_builder,custom_columns

Brad: "its still too slow, its really holding me up". Before shipping, run the
quick tier WITHOUT the suites that open a real browser (about a minute), plus
`--with` the browser suites for the screen the release touched and its own new
test. Everything else — the full run and the `--browser` tier — runs EVERY
NIGHT as a scheduled task that alerts Brad on red. A suite counts as "browser"
when its own source loads a whole page (playwright or jsdom); nothing to keep in step.

`tests/run-all.js` FINDS the suites by file name — `*_tests.js` and
`*-tests.js` are the quick tier, `guide-*.js` / `photo-viewer.js` /
`sw-nav-cache.js` the browser tier, and the audits (below) are never run by
it. A new test file joins the battery the moment it is saved. A `.js` file in
`tests/` that fits no tier turns the run red until it is given one — a test
that runs nowhere is exactly how `filter_bar_tests.js` sat red for five days
(v0.9.1660 changed the search box on purpose; the old `npm test` chain ran
15 suites of 57 and that was not one of them).

A suite is green when it exits 0; its last line of output is its verdict on
the scoreboard. A red suite shows its `FAIL` lines beneath its row; a red
suite with no `FAIL` line (an uncaught throw, a timeout kill) shows the five
lines before its verdict instead, stack frames dropped — a crash's verdict
is just `Node.js v22…`, which says nothing on its own (`run_all_tests.js`
proves this against planted suites). A verdict that says `N SKIPPED` is
shown, not hidden:
`import_core_tests.js` skips its 18 fixture pins when Scott's workbook is
not on the machine. That workbook is Scott's real inventory and is
deliberately NOT in the repo; it lives at
`C:\Users\Brad\Documents\TheRailRoster\TheRailRoster\Scott_Inventory_TEST_FIXTURE.xlsx`.
Run the fixture pins with `node tests/import_core_tests.js <path>` or
`RR_IMPORT_FIXTURE=<path> npm test` (they need `exceljs` — `npm install`).

## Headless tests for the Photo Inbox

`node tests/photo-inbox-tests.js` — about 4,000 checks covering the reader,
the paid-read reconciliation, grouping, tagging, the era filter, the "tag
settles it" bridge and the review card. Nearly every check encodes a real
failure Brad photographed. The harness stubs the browser (DOM, localStorage,
Tesseract) and runs the REAL Photo Inbox code inside the stub.

### The Photo Inbox is several files — read it ONLY through tests/lib/pin-source.js (2026-10-20)

Since the split (PLAN_2026-10-20_PHOTO_INBOX_SPLIT.md) the Photo Inbox is
`app/photo-inbox.js` plus its pieces `app/photo-inbox-*.js` (first:
`photo-inbox-reader.js`, the on-device number reader). A test that opened
`app/photo-inbox.js` by name would quietly stop seeing code that moved, so:

- `pinSource()` — the whole Photo Inbox, every piece joined in load order
  (the pieces are read from index.html, never typed into a test)
- `pinRead(name, readFn)` — for a list of app files; `'photo-inbox.js'`
  means the whole Photo Inbox
- `pinMerge(files)` — a file map with the pieces folded into one entry
- `pinHook(src, code, piece)` — a test-only door, put inside the piece that
  defines what it opens
- `pinFulfill(route, url, text)` — a browser test serving its own planted
  copy: the whole text on the first piece, an empty script on the rest

The rules that hold it together, each with planted offenders:
`pin_source_tests.js` (no test opens a Photo Inbox file itself; the pieces
load together; sw.js keeps every piece), `pin_state_tests.js` (the shared
values live on ONE object, PIN), `pin_handover_tests.js` (a function one
piece calls in another is handed over on PINF, and nothing else crosses).

These tests are not served by the app — the site publishes only what
`.github/site-files.txt` marks `publish:`.

## The audits (Session 94)

Audits write a report and exit 0. They become red pins only as findings are
fixed — a gate born red is a gate everyone learns to ignore.

    node tests/button-audit.js     every inline handler names a real function
    node tests/phone-audit.js      every page at phone widths (needs playwright)
    node tests/silent-audit.js     no control may do nothing without saying so
                                   (needs acorn — `npm install`)
    node tests/press-audit.js      Sweep 2: PRESS every control on every page at
                                   four widths and record what happened — about
                                   40 minutes; `--pages x,y --widths 360` for a
                                   subset, `--count` to enumerate only

`silent-audit` hunts the class the review card's › arrow belonged to
(v0.9.1705): a handler that fetches an element, finds nothing because that
element only exists in one layout, and returns without a word. Its first run
is written up in `SILENT_CONTROL_AUDIT_2026-09-09.md` (Brad's folder and the
project). `tests/silent_fixes_tests.js` pins what that run fixed.

`press-audit` is the second half (v0.9.1710): the real app booted headless
with the synthetic collection, every visible control pressed from a fresh
boot of its page, the outcome sorted (NAVIGATED / OPENED / SPOKE / CHANGED /
… / NOTHING); destructive controls are on a deny-list printed at the top of
every run; the page under an open overlay is not pressed. Its first run is
written up in `PRESS_AUDIT_SWEEP2_2026-09-10.md`; `tests/press_fixes_tests.js`
pins what it fixed (the want/upgrade report's retry loop, Sync from Sheet
wiping the collection on a failed read, three sign-in messages) by running
the app headless with Google unreachable. Run it again after any release
that touches navigation, modals or the reports.

<!-- 2026-11-02: re-publish of v0.9.2097 after GitHub's "Publish website" deploy step failed (artifact metadata fetch). No test change. -->
<!-- 2026-11-14: re-publish of v0.9.2148 after GitHub's "Publish website" deploy step failed (artifact metadata fetch) — the same GitHub-side failure as 2026-11-02. No test change. -->
<!-- 2026-11-24: re-publish of v0.9.2159 after GitHub's "Publish website" deploy step failed (artifact metadata fetch) — the same GitHub-side failure as 2026-11-02 and 2026-11-14. No test change. -->
<!-- 2026-11-25: re-publish of v0.9.2160 + v0.9.2161 after GitHub's "Publish website" deploy step failed twice (artifact metadata fetch) — the same GitHub-side failure as 2026-11-02, 2026-11-14 and 2026-11-24. No test change. -->
<!-- re-publish 2026-11-25: GitHub's "Publish website" run for b47f97bc (v0.9.2163) failed at deploy-pages on their side; this one line re-runs it. -->
<!-- re-publish 2026-11-25 (second try): GitHub's deploy-pages step said "Deployment failed, try again later" for a05f2643 too. No test change. -->
<!-- re-publish 2026-11-25: GitHub's "Publish website" run for 19a470dd (v0.9.2164) failed at deploy-pages on their side ("Deployment failed, try again later"); this one line re-runs it. No test change. -->
<!-- re-publish 2026-11-25 (second try for v0.9.2164): GitHub's deploy-pages step failed for beaffc52 too ("Deployment failed, try again later"). No test change. -->
<!-- re-publish 2026-11-25: GitHub's "Publish website" run for 67daab5a (v0.9.2165) failed at deploy-pages on their side ("No artifacts named github-pages"); this one line re-runs it. No test change. -->
