// ═══════════════════════════════════════════════════════════════
// COLLECTION TOOLS — Group Finder & Set Builder
// Desktop only. Loaded after app.js, wizard.js, vault.js.
// ═══════════════════════════════════════════════════════════════

// ── PAGE BUILDER ─────────────────────────────────────────────────
function buildToolsPage() {
  var container = document.getElementById('page-tools');
  if (!container) return;

  // ── Session 141 (Tier 3.17) ──
  // Tools split into Universal (any manufacturer) and Lionel-Specific.
  // The Lionel section hides entirely if the user has disabled Lionel in
  // Preferences > What I Collect (v0.9.1909: answered from the lines collected). Future tools per the brainstorm
  // (MTH ABA detection, Atlas track-power tools, etc.) get their own
  // sections when they ship.

  var SECTION_HEADER = function(id, label, note, closed) {   // 2026-11-03: closed = the section starts folded (caret turned)
    return '<div onclick="_toolsToggleSection(\'' + id + '\')" style="cursor:pointer;font-size:0.72rem;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--text-dim);margin:0.85rem 0 0.5rem;padding-bottom:0.3rem;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:0.5rem">' +
      '<span>' + label +
        (note ? '<span style="font-weight:400;letter-spacing:0;text-transform:none;margin-left:0.6rem;font-style:italic;color:var(--text-dim)">' + note + '</span>' : '') +
      '</span>' +
      '<span id="' + id + '-caret" style="font-size:0.9rem;transition:transform 0.15s;flex-shrink:0' + (closed ? ';transform:rotate(-90deg)' : '') + '">\u25be</span>' +
      '</div>';
  };

  // ── Tool card markups ──
  var CARD_GROUP_FINDER =
    '<div class="tools-card">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>' +
        'Smart Group Finder' +
      '</div>' +
      '<div class="tools-card-desc">Scans your collection for engine/tender pairs, boxes, and instruction sheets that belong together but aren\'t yet linked. Review each suggestion and group them with one click.</div>' +
      '<button onclick="runGroupFinder()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #8b5cf6;background:var(--bg-card);background:color-mix(in srgb, rgb(139,92,246) 10%, var(--bg-card));color:var(--t-purple);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Scan My Collection</button>' +
      '<div id="group-finder-results" style="margin-top:1rem"></div>' +
    '</div>';

  var CARD_DUPLICATE_CHECKER =
    '<div class="tools-card">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#d4a843" stroke-width="2"><rect x="2" y="2" width="13" height="13" rx="2"/><rect x="9" y="9" width="13" height="13" rx="2"/><line x1="12" y1="6" x2="12" y2="12"/><line x1="9" y1="9" x2="15" y2="9"/></svg>' +
        'Duplicate Checker' +
      '</div>' +
      '<div class="tools-card-desc">Works across all eras and manufacturers. Scans your collection for items you own more than once — same item number and variation. Review each duplicate group to decide which copy to keep, sell, or remove.<span id="rr-dupcol-desc"></span></div>' +
      // 2026-12-02 (dupbycolumn): the buttons are drawn when the page opens
      // (rrDupBtnsRender) — the second one only for a member with columns of his own.
      '<div id="rr-dup-btns"><button onclick="runDuplicateChecker()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #d4a843;background:var(--bg-card);background:color-mix(in srgb, rgb(212,168,67) 10%, var(--bg-card));color:var(--t-gold);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Scan for Duplicates</button></div>' +
      '<div id="duplicate-checker-results" style="margin-top:1rem"></div>' +
    '</div>';



  // 2026-12-04 (bulkedittypes — bulk edit; PLAN_2026-12-04_TONY_BULK_EDIT_AND_TYPES.md part 1,
  // [stated] Brad 22:06 CT "if bulk edit is good for everyone, lets go ahead and do it"): the door to
  // the fill-in tool (bulk-tag.js rrTagOpen), which now sets facts too. Words: config.js RR_BULK_EDIT.
  var _BE = (typeof RR_BULK_EDIT !== 'undefined' && RR_BULK_EDIT) || {};
  var CARD_BULK_EDIT = (typeof rrTagOpen !== 'function') ? '' :
    '<div class="tools-card" id="tools-card-bulkedit">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#e67e22" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>' +
        rrEsc(_BE.cardName || '') +
      '</div>' +
      '<div class="tools-card-desc">' + rrEsc(_BE.cardDesc || '') + '</div>' +
      '<button id="bulkedit-open" onclick="rrTagOpen(\'\')" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #e67e22;background:var(--bg-card);background:color-mix(in srgb, rgb(230,126,34) 10%, var(--bg-card));color:var(--text);font-family:var(--font-body);font-size:0.88rem;font-weight:600;cursor:pointer">' + rrEsc(_BE.cardButton || '') + '</button>' +
    '</div>';

  // 2026-11-03 (PLAN_2026-11-03_NO_QUIET_MAKER, change 6): the items an older
  // version may have labelled Lionel on its own — not tied to a catalog entry,
  // maker Lionel or not set. Each row has its photo and a Manufacturer box;
  // nothing changes until the collector saves a row.
  var CARD_CHECK_MAKERS =
    '<div class="tools-card">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2980b9" stroke-width="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>' +
        'Check Makers' +
      '</div>' +
      '<div class="tools-card-desc">Lists the items in your collection that are not tied to a catalog entry and show Lionel or no maker at all. Earlier versions could label such an item Lionel on their own. Check each one and set the right maker &mdash; nothing changes until you tap Save on a row.</div>' +
      '<button onclick="runCheckMakers()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #2980b9;background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 10%, var(--bg-card));color:var(--t-link);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Check Makers</button>' +
      '<div id="check-makers-results" style="margin-top:1rem"></div>' +
    '</div>';

  // 2026-11-24 (catalognow): "Now in the catalog" — every word from RR_CATALOG_NOW (the config file)
  var _CNW = (typeof RR_CATALOG_NOW !== 'undefined' && RR_CATALOG_NOW) || {};
  // [stated] Brad 2026-11-24 13:50 CT "on the button, should say the '3 of you......' line" /
  // "well, next to the button itself, not on it directly": when the scan finds some, the
  // line BESIDE the button (and the folded heading) says how many. The button keeps its words.
  var _cnwOn = (typeof rrCatalogNowOn === 'function') && rrCatalogNowOn();   // who sees it: the one switch, RR_CATALOG_NOW.who
  var _cnwWords = (_cnwOn && typeof rrCatalogNowButtonWords === 'function') ? rrCatalogNowButtonWords() : { button: _CNW.button || '', beside: '', note: _CNW.note || '' };
  var CARD_CATALOG_NOW =
    '<div class="tools-card">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#27ae60" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><polyline points="9 11 11 13 15 9"/></svg>' +
        rrEsc(_CNW.name || '') +
      '</div>' +
      '<div class="tools-card-desc">' + rrEsc(_CNW.desc || '') + '</div>' +
      '<button id="catalog-now-run" onclick="runCatalogNow()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #27ae60;background:var(--bg-card);background:color-mix(in srgb, rgb(39,174,96) 10%, var(--bg-card));color:var(--text);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">' + rrEsc(_cnwWords.button) + '</button>' +
      '<span id="catalog-now-count" style="display:inline-block;margin-left:0.7rem;font-size:0.88rem;font-weight:700;color:var(--text);vertical-align:middle">' + rrEsc(_cnwWords.beside) + '</span>' +
      '<div id="catalog-now-results" style="margin-top:1rem"></div>' +
    '</div>';

  var CARD_SET_BUILDER =
    '<div class="tools-card">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0891b2" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><line x1="12" y1="12" x2="12" y2="16"/><line x1="10" y1="14" x2="14" y2="14"/></svg>' +
        'Set Builder \u00b7 Lionel Postwar' +
      '</div>' +
      '<div class="tools-card-desc"><strong>Lionel postwar sets only.</strong> Finds Lionel postwar catalog sets you can form from items already in your collection. Choose how complete the set needs to be, then link owned pieces or add missing ones to your want list.</div>' +
      '<div style="display:flex;align-items:center;gap:0.75rem;margin-bottom:0.85rem;flex-wrap:wrap">' +
        '<label style="font-size:0.85rem;color:var(--text-mid)">Show sets where I need</label>' +
        '<select id="set-threshold" style="padding:0.35rem 0.6rem;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.85rem">' +
          '<option value="0">0 — I have all pieces</option>' +
          '<option value="1">1 — missing 1 item</option>' +
          '<option value="2" selected>2 — missing 2 items</option>' +
          '<option value="3">3 — missing 3 items</option>' +
          '<option value="4">4 — missing 4 items</option>' +
          '<option value="99">5+ — missing many items</option>' +
        '</select>' +
        '<label style="font-size:0.85rem;color:var(--text-mid)">or fewer items to complete</label>' +
        '<button onclick="runSetBuilder()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #0891b2;background:var(--bg-card);background:color-mix(in srgb, rgb(8,145,178) 10%, var(--bg-card));color:var(--t-teal);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Scan Sets</button>' +
      '</div>' +
      '<div id="set-builder-results" style="margin-top:0.5rem"></div>' +
    '</div>';

  var CARD_COMPANION_SUGGESTER =
    '<div class="tools-card">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2ecc71" stroke-width="2"><circle cx="9" cy="9" r="4"/><path d="M20 20c0-3.31-2.69-6-6-6H9a6 6 0 0 0-6 6"/><path d="M19 8l2 2-2 2"/><path d="M15 10h6"/></svg>' +
        'Companion Suggester \u00b7 Lionel Postwar' +
      '</div>' +
      '<div class="tools-card-desc"><strong>Lionel postwar only.</strong> Scans your collection for missing Lionel postwar companions — tenders without their engine, B units without their A unit, and engines without their tender or B unit. Add any missing piece straight to your Want List.</div>' +
      '<button onclick="runCompanionSuggester()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #2ecc71;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 10%, var(--bg-card));color:var(--t-green);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Scan My Collection</button>' +
      '<div id="companion-suggester-results" style="margin-top:1rem"></div>' +
    '</div>';

  // ── Photo name cleanup card RETIRED (v0.9.1012, Brad) ──
  // The one-time cleanup ran successfully on Brad's collection 2026-07-25;
  // new uploads name themselves via _photoFileName (drive.js), so the card
  // is hidden from the Tools page. The machinery (runPhotoNameCleanup /
  // _photoNamesApply at the bottom of this file) is kept dormant — to bring
  // the button back, re-add its card here and put it in universal-body.

  // ── Compose page ──
  var showLionelSection = (typeof _isManufacturerEnabled !== 'function') || _isManufacturerEnabled('lionel');

  // v0.9.1303 (Brad): the un-share button for clickable photo links. Every
  // photo the share sheet opened up is listed here with its deadline; Stop
  // sharing puts the lock back on regardless of the timer.
  // v0.9.1682 (Session 90, Brad): stock photos BY LINK for items with no
  // photo or only a box photo. Its own switch since 2026-12-11 (toolboxgo):
  // rrStockPhotosOn (stock-photos.js) — owners, plus anyone the Vault names.
  // The whole feature lives in stock-photos.js; this card is its only door.
  var CARD_STOCK_PHOTOS = (typeof rrStockPhotosOn === 'function' && rrStockPhotosOn()) ?
    '<div class="tools-card">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2980b9" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>' +
        'Find Stock Photos' +
      '</div>' +
      '<div class="tools-card-desc">Beta. Checks every item that has no photo (or only a box photo) for the maker\'s own product picture and lets you pick which ones to use. Shown by link with a STOCK PHOTO banner — nothing is copied, and they never go into sale listings or reports. Modern Lionel, MTH and Atlas today; other makers as their catalogs are crawled.</div>' +
      '<button onclick="runStockPhotoFinder()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #2980b9;background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 10%, var(--bg-card));color:var(--t-link);font-family:var(--font-body);font-size:0.85rem;cursor:pointer;font-weight:600">Find stock photos</button>' +
      '<div id="stock-photos-results" style="margin-top:1rem"></div>' +
    '</div>' : '';

  var CARD_SHARED_PHOTOS =
    '<div class="tools-card">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#e67e22" stroke-width="2"><rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>' +
        'Shared Photos' +
      '</div>' +
      '<div class="tools-card-desc">Photos you made clickable on a share sheet are viewable by anyone with the link until their timer runs out — or until you stop sharing them here. Stopping kills the old links immediately.</div>' +
      '<button onclick="runSharedPhotos()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #e67e22;background:var(--bg-card);background:color-mix(in srgb, rgb(230,126,34) 10%, var(--bg-card));color:var(--t-orange);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Show Shared Photos</button>' +
      '<div id="shared-photos-results" style="margin-top:1rem"></div>' +
    '</div>';

  // v0.9.1312 (Brad's three twin-folder-scan decisions, 2026-08-03): a
  // ONE-TIME cleanup with a preview-then-confirm flow, same pattern as the
  // photo-name cleanup that ran 2026-07-25. Hides itself once it has run.
  // v0.9.1327 — GATED BEHIND DIAGNOSTICS BEFORE THE BETA.
  //
  // This card was showing to EVERY user with fresh localStorage, and its text
  // names Brad's own Drive folders: "merge the doubled 20-93699", "remove three
  // empty leftover folders (84631, 84631-BOX, 0028CC)", "the old Lionel Vault".
  // A beta tester would open Collection Tools and find a red-bordered one-time
  // chore citing item numbers from someone else's collection, an old product
  // name, and — because _vcFindFolders would not match their Drive — the reply
  // "The legacy 'Lionel Vault - My Collection' was not found."
  //
  // Gating rather than rewording is the honest fix: the strings only exist to
  // service one migration, which Brad already RAN and verified on 2026-08-03,
  // so there is nothing here for anyone else to do. rrDiagnostics() is false
  // for beta, so it disappears; flip DIAGNOSTICS_ENABLED and it comes back
  // intact if the tool is ever needed again. The done-flag check stays, so
  // Brad's own copy stays hidden even with diagnostics on.
  var _vcShow = (typeof rrDiagnostics === 'function') ? rrDiagnostics() : false;
  var CARD_VAULT_CLEANUP = (!_vcShow || localStorage.getItem('rr_vault_cleanup_done') === '1') ? '' :
    '<div class="tools-card">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#e74c3c" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>' +
        'Vault Cleanup · one-time' +
      '</div>' +
      '<div class="tools-card-desc">From the Aug 3 Drive scan: merge the doubled 20-93699 into MTH O, remove three empty leftover folders (84631, 84631-BOX, 0028CC — today’s 2205 is left alone), and move the old Lionel Vault’s stranded photos into the active vault so the app can finally see them. Preview shows every step before anything moves.</div>' +
      '<button onclick="rrVaultCleanupPreview()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #e74c3c;background:var(--bg-card);background:color-mix(in srgb, rgb(231,76,60) 10%, var(--bg-card));color:var(--t-danger);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Preview the cleanup</button>' +
      '<div id="vault-cleanup-results" style="margin-top:1rem"></div>' +
    '</div>';

  // ═══ v0.9.1338 — MASTER FIX-UP (2026-08-05), ONE-TIME, diagnostics-gated ═══
  // Applies Brad's five duplicate-row decisions from the 08-04 master audit
  // to the LIVE master sheet, and rewrites the Master Version tab as clean
  // one-row-per-version history ending at 1.72 — matching the rebuilt
  // "TheRailRoster Master List - LIVE.xlsx" workbook exactly. Same contract
  // as Vault Cleanup (v1312): preview is READ-ONLY, every step re-verifies
  // its row's content at write time and REFUSES on any mismatch, the row
  // delete goes last (a delete moves every row beneath it), and the card
  // hides itself once the run succeeds.
  var _mfxShow = (typeof rrDiagnostics === 'function') ? rrDiagnostics() : false;
  var CARD_MASTER_FIXUP = (!_mfxShow || localStorage.getItem('rr_master_fixup_172_done') === '1') ? '' :
    '<div class="tools-card">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#e74c3c" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>' +
        'Master Fix-Up · one-time (v1.72)' +
      '</div>' +
      '<div class="tools-card-desc">Applies the five duplicate-row decisions from the Aug 4 master audit to the live master sheet (1130T, 2243, 2245, 50, 55) and tidies the Master Version tab into one row per version, ending at 1.72 — matching the rebuilt LIVE workbook. Preview shows every step and verifies each row before anything is written.</div>' +
      '<button onclick="rrMasterFixupPreview()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #e74c3c;background:var(--bg-card);background:color-mix(in srgb, rgb(231,76,60) 10%, var(--bg-card));color:var(--t-danger);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Preview the fix-up</button>' +
      '<div id="master-fixup-results" style="margin-top:1rem;color:var(--text)"></div>' +
    '</div>';

  // ═══════════════════════════════════════════════════════════════════
  // v0.9.1339 — MASTER VERSION TIDY · one-time.
  //
  //   v1338's fix-up wrote the version HISTORY oldest-first, and left one
  //   stray note below it. Two consequences on the live sheet:
  //     • Preferences read row 2 as "the current version" and announced
  //       "sheet v60" on a 1.72 sheet (the reader is now order-proof —
  //       see _mvPickLatest in app-data.js — but the tab should still
  //       READ correctly to a human, newest on top);
  //     • Google parsed "1.70" as a number and showed it as 1.7, and
  //       turned the dates into serials, so Preferences showed "(46230)".
  //   This card rewrites the tab newest-first with versions and dates
  //   forced to TEXT, and sweeps every stray row below the history.
  //   Same contract as every one-time tool here: read-only preview,
  //   re-verify the tab still holds the history we expect before writing,
  //   refuse on any surprise, hide once it lands.
  // ═══════════════════════════════════════════════════════════════════
  var _mvtShow = (typeof rrDiagnostics === 'function') ? rrDiagnostics() : false;
  var CARD_VERSION_TIDY = (!_mvtShow || localStorage.getItem('rr_master_vtidy_172_done') === '1') ? '' :
    '<div class="tools-card">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#e74c3c" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>' +
        'Master Version tab · tidy (one-time)' +
      '</div>' +
      '<div class="tools-card-desc">Puts the newest version on top where Preferences and a human both look for it, keeps 1.70 from displaying as 1.7, shows the dates as dates instead of numbers, and clears one stray note left below the history. Touches nothing but the Master Version tab \u2014 no item rows. Preview shows the before and after first.</div>' +
      '<button onclick="rrVersionTidyPreview()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #e74c3c;background:var(--bg-card);background:color-mix(in srgb, rgb(231,76,60) 10%, var(--bg-card));color:var(--t-danger);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Preview the tidy-up</button>' +
      '<div id="version-tidy-results" style="margin-top:1rem;color:var(--text)"></div>' +
    '</div>';

  // ═══════════════════════════════════════════════════════════════════
  // v0.9.1345 — MASTER FIX-UP 1.73 · the last four collisions.
  //
  //   The 08-04 audit found 6 rows sharing a number AND a variation.
  //   Brad walked five of them (v1.72). Four groups were left, and on
  //   08-05 they turned out to be a DIFFERENT problem: 193, 195 and 455
  //   are real, distinct accessory variations — different colours,
  //   years and COTT codes — that were simply never given variation
  //   numbers. Nothing to discard; they need numbering. Only 6511-2 was
  //   a true collision, and Brad picked which row keeps variation 1.
  //
  //   Numbering is SEQUENTIAL, not the reference book's TYPE number:
  //   measured across this tab, 186 rows differ from the book's stated
  //   TYPE and only 31 match, so sequential is the house convention and
  //   copying the book here would have invented a rule.
  // ═══════════════════════════════════════════════════════════════════
  var _m73Show = (typeof rrDiagnostics === 'function') ? rrDiagnostics() : false;
  var CARD_MASTER_173 = (!_m73Show || localStorage.getItem('rr_master_fixup_173_done') === '1') ? '' :
    '<div class="tools-card">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#e74c3c" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>' +
        'Master Fix-Up \u00b7 one-time (v1.73)' +
      '</div>' +
      '<div class="tools-card-desc">Numbers the ten unnumbered accessory variations (193, 195, 455) and settles the 6511-2 collision \u2014 eleven cells, no rows added or removed. Each row is found by its COTT code, which is unique, and checked again at write time. Preview first.</div>' +
      '<button onclick="rrMaster173Preview()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #e74c3c;background:var(--bg-card);background:color-mix(in srgb, rgb(231,76,60) 10%, var(--bg-card));color:var(--t-danger);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Preview the fix-up</button>' +
      '<div id="master-173-results" style="margin-top:1rem;color:var(--text)"></div>' +
    '</div>';

  // ═══════════════════════════════════════════════════════════════════
  // v0.9.1346 — MASTER FIX-UP 1.74 (one-time). THE CORRECTION TO 1.73.
  //
  // What 1.73 got wrong, in one sentence: it assumed a blank Variation #
  // meant the item had never been numbered, and started at 1 — but 193,
  // 195 and 455 each appear TWICE on this tab, once from the reference
  // book (Source "Tandem") and once from COTT, and the Tandem family was
  // ALREADY numbered 1..N. So 1.73 wrote 1..N straight on top of it and
  // turned four collisions into nine. Verified by reading the tab back.
  //
  // Brad's rule, 2026-08-05: COTT is the ultimate source. Comparing the
  // two families row by row, COTT describes the parts that actually tell
  // the variations apart (cap holes and ears, molded base text, winch
  // base, mounting holes) while Tandem mostly describes colour, and the
  // Tandem prose in this sheet was TRUNCATED on import besides — three
  // of those cells end mid-word. One sentence is worth keeping: Tandem
  // says the black 193 is "believed to be the first production in 1953",
  // which COTT does not say anywhere. It moves before its row goes.
  //
  // 455 is deliberately NOT in this tool. COTT sorts those four by
  // hardware and Tandem by colour, they do not map one-to-one, and
  // Tandem documents an apple-green that COTT does not list at all —
  // applying the rule mechanically there would delete a real variation.
  // It comes to Brad on its own. So this tool takes 193 and 195 to zero
  // collisions and leaves 455's four standing, on purpose.
  // ═══════════════════════════════════════════════════════════════════
  var _m74Show = (typeof rrDiagnostics === 'function') ? rrDiagnostics() : false;
  var CARD_MASTER_174 = (!_m74Show || localStorage.getItem('rr_master_fixup_174_done') === '1') ? '' :
    '<div class="tools-card">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#e74c3c" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>' +
        'Master Fix-Up · one-time (v1.74)' +
      '</div>' +
      '<div class="tools-card-desc">Fixes what v1.73 broke on 193 and 195. Each is in the sheet twice — once from the reference book, once from COTT — and v1.73 numbered the COTT rows 1..N on top of book rows that were already numbered 1..N. This keeps COTT’s rows, moves the one sentence only the book has, and removes the five duplicate book rows. 455 is left alone and comes to you separately. Preview is read-only.</div>' +
      '<button onclick="rrMaster174Preview()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #e74c3c;background:var(--bg-card);background:color-mix(in srgb, rgb(231,76,60) 10%, var(--bg-card));color:var(--t-danger);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Preview the fix-up</button>' +
      '<div id="master-174-results" style="margin-top:1rem;color:var(--text)"></div>' +
    '</div>';

  // ═══════════════════════════════════════════════════════════════════
  // v0.9.1347 — MASTER FIX-UP 1.75 (one-time). The 455 Oil Derrick.
  //
  // Brad's call, 2026-08-05, after seeing the two families side by side:
  // KEEP COTT's four AND the two the reference book adds.
  //
  //   COTT separates its four by HARDWARE — winch base, mounting holes,
  //   flat vs ridged bulb cover. The book separates by PAINT and never
  //   mentions any of those. So the two families do not map one-to-one
  //   and "COTT wins" could not be applied mechanically here.
  //
  //   Book var 2 (dark green, matching top)  = COTT A0292. Covered.
  //   Book var 1 (dark green, red top)       = COTT A0156 AND A0698 —
  //       the book records no mounting-hole/cover difference, so it is
  //       a coarser description of two COTT rows, not a fifth derrick.
  //   Book var 3 (dull APPLE GREEN, red top) — COTT lists no apple
  //       green anywhere. KEPT as variation 5.
  //   Book var 4 (pale green, MATCHING top)  — COTT A0585 is also pale
  //       green but with a RED top. The sources conflict. KEPT as
  //       variation 6 so the disagreement stays visible rather than
  //       being silently resolved by whoever ran a script.
  //
  // The book is also more precise on dates than COTT's flat 1950-1954:
  // red top ran 1952-54; matching dark green top was first production
  // 1950-51 and the most common. That moves onto the COTT rows.
  //
  // TWO JUDGMENT CALLS, surfaced in the Preview so Brad can veto:
  //   1. The two surviving book rows get Description normalised to
  //      "455 Oil Derrick and Pumper". Six variations of one item that
  //      render under two different names read as a bug.
  //   2. Their Variation Details are TRUNCATED in the sheet (row 1574
  //      ends "This was"; row 1575 ends "under the No. 2305 in"), so
  //      each is trimmed to its last COMPLETE sentence. Trimming is not
  //      restoring — the Notes say so, and the book page is the fix.
  // ═══════════════════════════════════════════════════════════════════
  var _m75Show = (typeof rrDiagnostics === 'function') ? rrDiagnostics() : false;
  var CARD_MASTER_175 = (!_m75Show || localStorage.getItem('rr_master_fixup_175_done') === '1') ? '' :
    '<div class="tools-card">' +
      '<div class="tools-card-title">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#e74c3c" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>' +
        'Master Fix-Up · one-time (v1.75) — the 455 Oil Derrick' +
      '</div>' +
      '<div class="tools-card-desc">Settles 455. COTT’s four keep variations 1–4; the book’s apple green becomes 5 and its matching-top pale green becomes 6. The two book rows COTT already covers are removed, and the book’s better dates move onto the COTT rows. Run v1.74 first. Preview is read-only and shows every edit before anything is written.</div>' +
      '<button onclick="rrMaster175Preview()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #e74c3c;background:var(--bg-card);background:color-mix(in srgb, rgb(231,76,60) 10%, var(--bg-card));color:var(--t-danger);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Preview the 455 fix-up</button>' +
      '<div id="master-175-results" style="margin-top:1rem;color:var(--text)"></div>' +
    '</div>';

  // v0.9.1869: #tools-all wraps every section so the tour can ring ALL the tool
  // boxes at once (Brad: "need to highlight all the boxes") — #page-tools itself
  // is display:contents and has no box.
  var html = '<div class="page-title" style="margin-bottom:0.5rem">Collection Tools</div><div id="tools-all">';
  // Universal = works across every manufacturer.
  html += SECTION_HEADER('universal', 'Universal Tools', 'Work across all manufacturers');
  html += '<div id="universal-body">' + CARD_DUPLICATE_CHECKER + CARD_STOCK_PHOTOS + CARD_VAULT_CLEANUP + CARD_MASTER_FIXUP + CARD_VERSION_TIDY + CARD_MASTER_173 + CARD_MASTER_174 + CARD_MASTER_175 + CARD_SHARED_PHOTOS + '</div>';

  // 2026-12-04 (bulkedittypes): Edit Many Items — its own section, like Check Makers below and for the same
  // reason: a card in the Universal grid shares the row's width and squeezes the Duplicate Checker's table
  // (dupe_checker_fit_2016). Folded like them, so the page stays the height it was; its heading says what it is.
  if (CARD_BULK_EDIT) {
    html += SECTION_HEADER('bulkedit', rrEsc(_BE.cardName || ''), rrEsc(_BE.sectionNote || ''), true);
    html += '<div id="bulkedit-body" style="display:none">' + CARD_BULK_EDIT + '</div>';
  }

  // 2026-11-03: Check Makers — its own section, every collector, every maker.
  // Not a card in the Universal grid: the grid shares the row's width among its
  // cards, and a third card squeezed the Duplicate Checker's columns. It starts
  // FOLDED (one tap on its heading opens it), so the page — and the tour's ring
  // around every tool — stays the height it was.
  html += SECTION_HEADER('makers', 'Check Makers', 'Items whose maker needs a look', true);
  html += '<div id="makers-body" style="display:none">' + CARD_CHECK_MAKERS + '</div>';

  // 2026-11-24 (catalognow): its own section beside Check Makers, folded the same way
  if (_cnwOn) {
    html += SECTION_HEADER('catalognow', rrEsc(_CNW.name || ''), rrEsc(_cnwWords.note), true);
    html += '<div id="catalognow-body" style="display:none">' + CARD_CATALOG_NOW + '</div>';
  }

  // Postwar Lionel = tools that rely on Lionel postwar catalog data (grouping,
  // sets, companions). Smart Group Finder lives here (it's postwar-Lionel only).
  if (showLionelSection) {
    html += SECTION_HEADER('lionel', 'Postwar Lionel Collection Tools', 'Grouping, sets & companions');
    html += '<div id="lionel-body">' + CARD_GROUP_FINDER + CARD_SET_BUILDER + CARD_COMPANION_SUGGESTER + '</div>';
  }

  html += '</div>';   // v0.9.1869: closes #tools-all
  container.innerHTML = html;
  try { rrDupBtnsRender(); } catch (eDB) { console.warn('[dupcol] buttons:', eDB); }

  // v0.9.1310 (Brad): "when you hit details, and hit back, it goes to
  // collection tools, not the duplicate checker." Coming back from a
  // duplicate-copy detail page re-runs the scan (fresh data — a copy he
  // just removed is gone from the list) and brings the checker into view.
  if (window._toolsRerun === 'dupes') {
    delete window._toolsRerun;
    setTimeout(function () {
      try {
        runDuplicateChecker();
        var el = document.getElementById('duplicate-checker-results');
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start', behavior: 'auto' });
      } catch (e) {}
    }, 0);
  }
}



// ═══ 2026-11-03 — CHECK MAKERS (PLAN_2026-11-03_NO_QUIET_MAKER, change 6) ═══
// [stated] Brad: "we dont need to quielty fill anything. thats an issue".
// Which items: OWNED copies not tied to a catalog entry (rrCopyIsUnlinked —
// a hand-added item, or a number the catalog lacks) whose saved maker is
// Lionel or blank. App-made numbers (paper items, parts) are left out: their
// maker was typed on screen. Keyed by the copy's store key (its inventory id),
// never by row or position.
function rrCheckMakersList() {
  var out = [];
  var pdAll = (typeof state !== 'undefined' && state && state.personalData) || {};
  Object.keys(pdAll).forEach(function (k) {
    var pd = pdAll[k];
    if (!pd || !pd.owned || !pd.itemNum) return;
    if (typeof rrIsAppMadeNumber === 'function' && rrIsAppMadeNumber(pd.itemNum)) return;
    if (typeof rrCopyIsUnlinked !== 'function' || !rrCopyIsUnlinked(pd)) return;
    var mk = String(pd.manufacturer || '').trim().toLowerCase();
    if (mk && mk !== 'lionel') return;
    out.push({ key: k, pd: pd });
  });
  out.sort(function (a, b) {
    return String(a.pd.itemNum || '').localeCompare(String(b.pd.itemNum || ''), undefined, { numeric: true });
  });
  return out;
}
if (typeof window !== 'undefined') window.rrCheckMakersList = rrCheckMakersList;

function runCheckMakers() {
  var out = document.getElementById('check-makers-results');
  if (!out) return;
  if (!state.personalData || !Object.keys(state.personalData).length) {
    out.innerHTML = '<div style="padding:0.75rem;background:rgba(240,80,8,0.08);border:1px solid rgba(240,80,8,0.25);border-radius:8px;color:var(--t-accent);font-size:0.85rem">Collection data not loaded yet. Open My Collection first, then try again.</div>';
    return;
  }
  var list = rrCheckMakersList();
  if (!list.length) {
    out.innerHTML = '<div style="padding:0.75rem;background:rgba(46,204,113,0.08);border:1px solid rgba(46,204,113,0.25);border-radius:8px;color:#4dc880;font-size:0.85rem">\u2713 Nothing to check \u2014 every item not tied to a catalog entry already names its maker.</div>';
    return;
  }
  var makers = (typeof rrKnownMakers === 'function') ? rrKnownMakers() : [];
  var html = '<div style="font-size:0.82rem;color:var(--text-dim);margin-bottom:0.6rem">' + list.length + ' item' + (list.length === 1 ? '' : 's') + ' to check:</div>'
    + '<datalist id="ckm-makers">' + makers.map(function (m) { return '<option value="' + rrEsc(m) + '">'; }).join('') + '</datalist>';
  var jobs = [];
  list.forEach(function (e, i) {
    var pd = e.pd;
    var thumbId = 'ckm-thumb-' + i;
    jobs.push({ id: thumbId, pd: pd });
    var desc = String(pd.description || pd.customName || pd.masterDescription || pd.itemType || '').trim();
    var cur = String(pd.manufacturer || '').trim();
    html += '<div class="ckm-row" data-key="' + rrEsc(e.key) + '" style="display:flex;gap:0.6rem;align-items:center;padding:0.55rem 0;border-top:1px solid var(--border);flex-wrap:wrap">'
      + '<div class="rr-row-thumb" id="' + thumbId + '"></div>'
      + '<div style="flex:1;min-width:9rem">'
      +   '<div style="font-family:var(--font-mono);font-weight:700;color:var(--t-accent)">' + rrEsc(String(pd.itemNum || '')) + '</div>'
      +   (desc ? '<div style="font-size:0.78rem;color:var(--text-mid);line-height:1.4">' + rrEsc(desc.length > 80 ? desc.slice(0, 79) + '\u2026' : desc) + '</div>' : '')
      +   '<div style="font-size:0.72rem;color:var(--text-dim)">Maker now: ' + (cur ? rrEsc(cur) : 'not set') + '</div>'
      + '</div>'
      + '<div style="display:flex;gap:0.35rem;align-items:center;flex:1;min-width:12rem">'
      +   '<input type="text" id="ckm-in-' + i + '" list="ckm-makers" autocomplete="off" placeholder="Maker, e.g. MTH" value="' + rrEsc(cur) + '"'
      +     ' style="flex:1;min-width:0;padding:0.5rem 0.6rem;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.9rem">'
      +   '<button id="ckm-save-' + i + '" onclick="rrCheckMakerSave(' + i + ', this)" style="padding:0.5rem 0.8rem;border-radius:7px;border:none;background:#2980b9;color:#fff;font-weight:700;font-family:var(--font-body);font-size:0.85rem;cursor:pointer;min-height:38px">Save</button>'
      + '</div>'
      + '</div>';
  });
  out.innerHTML = html;
  window._ckmList = list;
  if (typeof rrFillRowThumbs === 'function') rrFillRowThumbs(jobs);
}

// Saves ONE row's maker: only the Manufacturer column of that copy, through the
// same safe write Update Info uses (a column another device changed is kept).
function rrCheckMakerSave(i, btn) {
  var e = (window._ckmList || [])[i];
  if (!e) return null;
  var run = async function () {
    var inp = document.getElementById('ckm-in-' + i);
    var mk = String((inp && inp.value) || '').trim().slice(0, 40);
    if (!mk) { showToast('Pick or type the maker first', 2500, true); return false; }
    var live = state.personalData[e.key];
    if (!live) { showToast('That item is no longer in your collection \u2014 refresh and try again.', 4000, true); return false; }
    var base = Object.assign({}, live);
    var pd = Object.assign({}, live, { manufacturer: mk });
    try {
      var newRow = rrPersonalUpdateRow(pd, { manufacturer: mk, _noCatalogRow: true });
      var _out = {};
      if (!(await rrPersonalSafeWrite(pd, newRow, base, { out: _out, user: true }))) return false;   // STALEPAGE: the person's own save
      var _now = (_out.row && typeof rrSavedRecord === 'function') ? rrSavedRecord(_out.row, pd.row, {}) : {};
      Object.assign(live, { manufacturer: mk }, _now);
      if (typeof _cachePersonalData === 'function') _cachePersonalData();
      var rowEl = btn && btn.closest ? btn.closest('.ckm-row') : null;
      if (rowEl) {
        rowEl.style.opacity = '0.6';
        var tag = document.createElement('div');
        tag.style.cssText = 'font-size:0.8rem;color:#4dc880;font-weight:700;width:100%';
        tag.textContent = '\u2713 Saved \u2014 ' + mk;
        rowEl.appendChild(tag);
        if (btn) btn.remove();
        if (inp) inp.disabled = true;
      }
      showToast('\u2713 Maker saved \u2014 ' + mk);
      return true;
    } catch (err) {
      showToast((typeof rrSaveError === 'function') ? rrSaveError(err, 'the maker') : 'Could not save the maker', 4000, true);
      return false;
    }
  };
  return (typeof rrOnce === 'function') ? rrOnce('check-maker:' + e.key, run, btn || null) : run();
}
if (typeof window !== 'undefined') { window.runCheckMakers = runCheckMakers; window.rrCheckMakerSave = rrCheckMakerSave; }

// ═══ 2026-11-24 — NOW IN THE CATALOG (catalognow) ═══════════════════════════
// PLAN_2026-11-24_HAND_TYPED_NOW_IN_CATALOG.md. Customer Bob's idea; [stated]
// Brad: "a collection button that checks their list for manual entries, see if
// its cataloged now, show each line item and what would update. then it would
// leave what they input in its notes" / "once they okay it, it would then
// update their list".
//
// WHICH COPIES (rrCatalogNowList — the ONE scan): owned copies that are not
// tied to a catalog entry (rrCopyIsUnlinked, the Check Makers rule). Left out,
// and said on the screen: a piece saved in a group, a set, a box / sheet /
// carton row, an app-made number, and a copy with no maker.
// WHICH ROWS (rrCatalogNowFits): the rows the copy COULD be — the ONE list
// "Change catalog entry" offers (rrCatalogCandidates, app-data.js) — kept only
// when the row's maker is the maker saved on the copy (rrMakerSame). NEVER the
// number alone: 165,000 rows reuse numbers across makers. One row = a line;
// several = the member picks; none = not listed.
// THE UPDATE (rrCatalogNowUpdateOne): the fields a catalog entry decides
// (rrCopyFieldsFromEntry — the same rule as Update Info's "Change catalog
// entry"), through the same safe write (rrPersonalSafeWrite), one copy at a
// time, each found again by its Inventory ID. What the member typed is ADDED
// to the notes. The copy keeps its number: an entry from the copy's own list
// is never a number move (rrNumberMovePlan says so, and is asked).
// 2026-12-17 (catnowgroup — PLAN_2026-12-08_UNTIED_ITEM_OFFERED_BACK.md + addendum;
// [stated] Brad 2026-12-08 "yes", 2026-12-17 20:13 CT "yes"; customer Bob's MTH
// 30-1906-1): a group (or Set ID) is NOT a set when it holds only the item's OWN
// pieces — its -BOX / -IS / -MBOX — and at most ONE tender paired to it (the
// tender names the engine in Matched To and looks like a tender: _cnwIsTender).
// The tender's own pieces may be there too. Anything else (another item, a
// second tender, a piece of some other number) = a real set, skipped as before.
// { ok, pieces: [keys of the item's own pieces], tender: key | '' }.
// Review 2026-12-17: the app writes the SAME note ("paired with" / "Set price on
// item") on a diesel's B unit or dummy A — so the note alone counts only beside a
// STEAM engine, and a row with a diesel unit's number (-P / -D / -C, 2343C) or a
// diesel / electric Type is never a tender. An AA / AB pair stays a set.
function _cnwBare(v) { return String(v == null ? '' : v).trim().replace(/^'/, ''); }
function _cnwTenderNote(p) {
  var re = (typeof RR_CATALOG_NOW !== 'undefined' && RR_CATALOG_NOW && RR_CATALOG_NOW.tenderNote) || /paired with|set price on item/i;
  return re.test(String(p.notes || ''));
}
function _cnwTenderSigns(p) {   // the row itself says tender (the catalog's tender list, or its Type)
  var n = _cnwBare(p.itemNum);
  try { if (n && typeof isTender === 'function' && isTender(n)) return true; } catch (e) {}
  return /tender/i.test(String(p.itemType || ''));
}
// Could this row BE a tender? (a copy that could is never offered on its own — the safe side)
function _cnwIsTender(p) { return !!p && (_cnwTenderSigns(p) || _cnwTenderNote(p)); }
// Is p the tender paired to THIS engine? (a partner that is not = a real set)
function _cnwTenderOf(p, item) {
  if (!p || !item) return false;
  var unitRe = /(-[PDC]|\dC)$/i, dieselRe = /diesel|electric/i;
  if (unitRe.test(_cnwBare(p.itemNum)) || unitRe.test(_cnwBare(item.itemNum))) return false;
  if (dieselRe.test(String(p.itemType || '')) || dieselRe.test(String(item.itemType || ''))) return false;
  if (_cnwTenderSigns(p)) return true;
  return _cnwTenderNote(p) && /steam/i.test(String(item.itemType || ''));
}
function rrCatalogNowFamily(pd) {
  var out = { ok: false, pieces: [], tender: '' };
  if (!pd) return out;
  var up = function (v) { return _cnwBare(v).toUpperCase(); };
  var pieceRe = (typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.pieceRe) || /-(BOX|MBOX|IS)$/i;
  var gid = _cnwBare(pd.groupId), sid = _cnwBare(pd.setId), num = up(pd.itemNum), inv = _cnwBare(pd.inventoryId);
  if (!num || pieceRe.test(num) || (!gid && !sid)) return out;
  if (_cnwIsTender(pd)) return out;   // a tender is never offered on its own
  var all = (typeof state !== 'undefined' && state && state.personalData) || {};
  var members = [];
  Object.keys(all).forEach(function (k) {
    var p = all[k];
    if (!p || !p.owned || p === pd || (inv && _cnwBare(p.inventoryId) === inv)) return;
    if ((gid && _cnwBare(p.groupId) === gid) || (sid && _cnwBare(p.setId) === sid)) members.push(k);
  });
  var tenders = [], other = false;
  members.forEach(function (k) {
    var p = all[k];
    if (pieceRe.test(_cnwBare(p.itemNum))) return;
    if (up(p.matchedTo) === num && _cnwTenderOf(p, pd)) tenders.push(k); else other = true;
  });
  if (other || tenders.length > 1) return out;
  var tNum = tenders.length ? up(all[tenders[0]].itemNum) : '';
  var pieces = [];
  members.forEach(function (k) {
    var n = _cnwBare(all[k].itemNum);
    if (!pieceRe.test(n)) return;
    var stem = up(n.replace(pieceRe, ''));
    if (stem === num) { if (gid && _cnwBare(all[k].groupId) === gid) pieces.push(k); }   // review: pieces from its OWN group only (Set IDs repeat)
    else if (!(tNum && stem === tNum)) other = true;   // a piece of some other item: a set
  });
  if (other) return out;
  // review: a tender with the item's OWN number (MTH) — its box could be either's;
  // the pieces stay as they are (the rule rrOwnPiecesPlan / rrNumberMovePlan keep)
  if (tNum && tNum === num) pieces = [];
  out.ok = true; out.pieces = pieces; out.tender = tenders[0] || '';
  return out;
}
function rrCatalogNowSkips(pd) {
  if (!pd || !pd.owned || !pd.itemNum) return 'not-owned';
  var n = String(pd.itemNum).trim();
  if (typeof rrIsAppMadeNumber === 'function' && rrIsAppMadeNumber(n)) return 'app-made';
  var pieceRe = (typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.pieceRe) || /-(BOX|MBOX|IS)$/i;
  if (pieceRe.test(n)) return 'piece';
  if (typeof rrCopyIsUnlinked !== 'function' || !rrCopyIsUnlinked(pd)) return 'linked';   // review: before the family walk (hand-typed copies only)
  if ((String(pd.groupId || '').trim() || String(pd.setId || '').trim()) && !rrCatalogNowFamily(pd).ok) return 'group';
  if (!String(pd.manufacturer || '').trim()) return 'no-maker';
  return '';
}
function rrCatalogNowFits(pd) {
  if (rrCatalogNowSkips(pd)) return [];
  if (typeof rrCatalogCandidates !== 'function' || typeof rrMakerOf !== 'function' || typeof rrMakerSame !== 'function') return [];
  var mk = String(pd.manufacturer || '').trim();
  var rows = [];
  try { rows = rrCatalogCandidates(pd.itemNum) || []; } catch (e) { rows = []; }
  var keep = function (r) {
    if (!r || !r.itemNum) return false;
    if (/\bSets$/i.test(String(r._tab || '').trim())) return false;   // a Sets tab row is a set, not an item
    var rm = '';
    try { rm = rrMakerOf({ row: r }); } catch (e2) { rm = ''; }
    return !!rm && rrMakerSame(rm, mk);
  };
  var out = rows.filter(keep);
  // 2026-11-24 (weavercr, review finding 4): a Weaver hand entry whose number is
  // ALSO another maker's item number (1914) — the candidates are that maker's, so
  // the custom-run cars carrying the number are asked for this maker directly.
  if (!out.length && typeof rrCarNumberRows === 'function') {
    try { out = (rrCarNumberRows(pd.itemNum) || []).filter(keep); } catch (e3) { out = []; }
  }
  return out;
}
// The scan. { list: [{ key, pd, rows }], noMaker: n } — keyed by the copy's
// store key (its Inventory ID), never by a row number or a place on a list.
function rrCatalogNowList() {
  var out = [], noMaker = 0;
  var pdAll = (typeof state !== 'undefined' && state && state.personalData) || {};
  Object.keys(pdAll).forEach(function (k) {
    var pd = pdAll[k];
    var why = rrCatalogNowSkips(pd);
    if (why === 'no-maker') { noMaker++; return; }
    if (why) return;
    var rows = rrCatalogNowFits(pd);
    if (rows.length) out.push({ key: k, pd: pd, rows: rows });
  });
  out.sort(function (a, b) {
    return String(a.pd.itemNum || '').localeCompare(String(b.pd.itemNum || ''), undefined, { numeric: true });
  });
  return { list: out, noMaker: noMaker };
}
// The button's words, the line BESIDE the button and the words by the folded
// heading. beside = the count when the scan finds some ("3 of your hand-typed
// items are in the catalog now"), blank when it finds none or the collection is
// not loaded yet. The button itself always reads the same. ONE place.
function rrCatalogNowButtonWords() {
  var C = (typeof RR_CATALOG_NOW !== 'undefined' && RR_CATALOG_NOW) || {};
  var n = 0;
  try { n = rrCatalogNowList().list.length; } catch (e) { n = 0; }
  if (!n) return { n: 0, button: String(C.button || ''), beside: '', note: String(C.note || '') };
  var line = String(C.nudge || '').replace('{n}', n).replace('{are}', n === 1 ? 'is' : 'are');
  return { n: n, button: String(C.button || ''), beside: line, note: line };
}
if (typeof window !== 'undefined') window.rrCatalogNowButtonWords = rrCatalogNowButtonWords;
// What the member typed, in one line — for the notes.
function rrCatalogNowTyped(pd) {
  var seen = {}, parts = [];
  [pd.itemNum, pd.customName, pd.description, pd.roadName, pd.itemType].forEach(function (v) {
    v = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    if (!v || seen[v.toLowerCase()]) return;
    seen[v.toLowerCase()] = 1; parts.push(v);
  });
  var mk = String(pd.manufacturer || '').trim();
  return parts.join(' ') + (mk ? ' (' + mk + ')' : '');
}
// The notes after the update: the notes as they are + ONE line. Never replaced;
// a line already there is not added twice.
function rrCatalogNowNotes(pd) {
  var C = (typeof RR_CATALOG_NOW !== 'undefined' && RR_CATALOG_NOW) || {};
  var old = String(pd.notes == null ? '' : pd.notes).trim();
  var d = String(pd.dateAdded || '').trim();
  var line = String(C.noteLine || '').replace('{date}', d ? String(C.noteDate || ' {date}').replace('{date}', d) : '')
    .replace('{what}', rrCatalogNowTyped(pd)).slice(0, C.maxNote || 500);
  if (!line) return old;
  if (old.indexOf(line) >= 0) return old;
  return old ? old + ' | ' + line : line;
}
// THE fields one update writes. entry = the picked catalog row; notSure = the
// member is not sure of the variation: tied to the item, variation left blank
// (the Add screen's rule — never a silent variation 1).
function rrCatalogNowFields(pd, entry, notSure) {
  var f = rrCopyFieldsFromEntry(entry, pd);
  if (notSure) { f.variation = ''; f.variationDescription = ''; }
  f.description = '';
  f.customName = '';
  f.notes = rrCatalogNowNotes(pd);
  return f;
}
function _cnwEraLabel(r) {
  return (typeof ERAS !== 'undefined' && r && r._era && ERAS[r._era]) ? ERAS[r._era].label : String((r && (r._era || r._tab)) || '');
}
function _cnwRowLabel(r) {
  return [_cnwEraLabel(r), r.variation ? 'Var ' + r.variation + (typeof rrKwSuffix === 'function' ? rrKwSuffix(rrKwTag(r)) : '') : '', [r.itemType, r.roadName].filter(Boolean).join(' \u00b7 '),
    String(r.varDesc || r.description || '').slice(0, 60), r.yearProd].filter(Boolean).join(' \u00b7 ');
}
function _cnwRowSig(r) {
  return r && r.rowId ? '#' + String(r.rowId).trim()
    : [r.itemNum, r.variation || '', r._tab || '', r._era || '', r.description || ''].join('|');
}
// "Not sure of the variation" is offered only when every choice is the same
// item in the same catalog — the choices differ by variation alone.
function _cnwSameItem(rows) {
  if (!rows || rows.length < 2) return false;
  // weavercr (second review): Weaver custom runs that carry one number are
  // DIFFERENT cars (the ERIE and the READING 98539), never variations of one item
  if (typeof rrCustomRunRow === 'function' && rows.some(rrCustomRunRow)) return false;
  var a = rows[0];
  return rows.every(function (r) {
    return String(r.itemNum) === String(a.itemNum) && String(r._era || '') === String(a._era || '') && String(r._tab || '') === String(a._tab || '');
  });
}
function _cnwFacts(pairs) {
  return pairs.filter(function (p) { return String(p[1] == null ? '' : p[1]).trim(); }).map(function (p) {
    return '<div style="display:flex;gap:0.4rem;font-size:0.8rem;line-height:1.45"><span style="color:var(--text-dim);flex:0 0 4.6rem">' + rrEsc(p[0]) + '</span><span style="color:var(--text);min-width:0;overflow-wrap:anywhere">' + rrEsc(String(p[1])) + '</span></div>';
  }).join('');
}
function _cnwEntryFacts(r) {
  return _cnwFacts([['Catalog', _cnwEraLabel(r)], ['Maker', (typeof rrMakerOf === 'function') ? rrMakerOf({ row: r }) : ''], ['Type', r.itemType],
    ['Road', r.roadName], ['Describes', r.description], ['Variation', [r.variation, r.varDesc].filter(Boolean).join(' \u2014 ')], ['Year', r.yearProd]]);
}
function runCatalogNow() {
  var out = document.getElementById('catalog-now-results');
  var C = (typeof RR_CATALOG_NOW !== 'undefined' && RR_CATALOG_NOW) || {};
  if (!out) return;
  if (typeof rrCatalogNowOn !== 'function' || !rrCatalogNowOn()) return;
  var note = function (msg, good) {
    return '<div style="padding:0.75rem;background:' + (good ? 'rgba(46,204,113,0.08)' : 'rgba(240,80,8,0.08)') + ';border:1px solid ' + (good ? 'rgba(46,204,113,0.25)' : 'rgba(240,80,8,0.25)') + ';border-radius:8px;color:' + (good ? '#4dc880' : 'var(--t-accent)') + ';font-size:0.85rem">' + rrEsc(msg) + '</div>';
  };
  if (!state.personalData || !Object.keys(state.personalData).length) { out.innerHTML = note(C.notLoaded, false); return; }
  var got = rrCatalogNowList(), list = got.list;
  var tail = '<div style="font-size:0.75rem;color:var(--text-dim);margin-top:0.7rem;line-height:1.45">' + rrEsc(C.leftOut || '') + '</div>'
    + (got.noMaker ? '<div id="cnw-nomaker" style="font-size:0.75rem;color:var(--text-dim);margin-top:0.3rem;line-height:1.45">'
      + rrEsc(String(C.noMaker || '').replace('{n}', got.noMaker).replace('{items}', got.noMaker === 1 ? 'item has' : 'items have').replace('{them}', got.noMaker === 1 ? 'it' : 'them')) + '</div>' : '');
  window._cnwList = list;
  if (!list.length) { out.innerHTML = note(C.none, true) + tail; return; }
  var html = '<div style="font-size:0.85rem;color:var(--text);margin-bottom:0.4rem">'
    + rrEsc(String(C.found || '').replace('{n}', list.length).replace('{are}', list.length === 1 ? 'is' : 'are')) + '</div>'
    + '<div style="font-size:0.78rem;color:var(--text-mid);line-height:1.45;margin-bottom:0.7rem">' + rrEsc(C.keeps || '') + ' ' + rrEsc(C.noteAdds || '') + '</div>';
  var jobs = [];
  list.forEach(function (e, i) {
    var pd = e.pd, one = e.rows.length === 1;
    var thumbId = 'cnw-thumb-' + i;
    jobs.push({ id: thumbId, pd: pd });
    var pick = '';
    if (!one) {
      pick = '<div style="font-size:0.78rem;color:var(--text-mid);margin:0.2rem 0">' + rrEsc(C.pick || '') + '</div>'
        + '<select id="cnw-pick-' + i + '" onchange="rrCatalogNowPick(' + i + ')" aria-label="' + rrEsc(C.pick || '') + '" style="width:100%;max-width:100%;padding:0.5rem;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.85rem">'
        + '<option value="">' + rrEsc(C.choose || '') + '</option>'
        + e.rows.map(function (r, j) { return '<option value="' + j + '">' + rrEsc(_cnwRowLabel(r)) + '</option>'; }).join('')
        + (_cnwSameItem(e.rows) ? '<option value="notsure">' + rrEsc(C.notSure || '') + '</option>' : '')
        + '</select>';
    }
    html += '<div class="cnw-row" data-key="' + rrEsc(e.key) + '" style="border:1px solid var(--border);border-radius:10px;padding:0.7rem;margin-bottom:0.6rem;background:var(--surface2)">'
      + '<div style="display:flex;gap:0.6rem;align-items:center;margin-bottom:0.5rem">'
      +   '<div class="rr-row-thumb" id="' + thumbId + '"></div>'
      +   '<div style="font-family:var(--font-mono);font-weight:700;color:var(--t-accent);min-width:0;overflow-wrap:anywhere">' + rrEsc(String(pd.itemNum || '')) + '</div>'
      + '</div>'
      + '<div style="display:flex;gap:0.6rem;flex-wrap:wrap">'
      +   '<div style="flex:1 1 13rem;min-width:0"><div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-dim);margin-bottom:0.2rem">' + rrEsc(C.yours || '') + '</div>'
      +     _cnwFacts([['Maker', pd.manufacturer], ['Type', pd.itemType], ['Road', pd.roadName], ['Name', pd.customName], ['Describes', pd.description], ['Year', pd.yearMade]]) + '</div>'
      +   '<div style="flex:1 1 13rem;min-width:0"><div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-dim);margin-bottom:0.2rem">' + rrEsc(C.theirs || '') + '</div>'
      +     '<div id="cnw-entry-' + i + '">' + (one ? _cnwEntryFacts(e.rows[0]) : '') + '</div>' + pick + '</div>'
      + '</div>'
      + '<label id="cnw-lab-' + i + '" style="display:flex;gap:0.5rem;align-items:center;margin-top:0.55rem;font-size:0.88rem;color:var(--text);cursor:pointer">'
      +   '<input type="checkbox" id="cnw-tick-' + i + '"' + (one ? '' : ' disabled') + ' style="width:1.15rem;height:1.15rem;flex-shrink:0">' + rrEsc(C.tick || '') + '</label>'
      + '<div id="cnw-msg-' + i + '" style="font-size:0.8rem;margin-top:0.35rem"></div>'
      + '</div>';
  });
  html += '<button id="cnw-go" onclick="rrCatalogNowApply(this)" style="padding:0.65rem 1.2rem;border-radius:8px;border:none;background:#27ae60;color:#fff;font-weight:700;font-family:var(--font-body);font-size:0.9rem;cursor:pointer">' + rrEsc(C.go || '') + '</button>'
    + '<div id="cnw-sum" style="font-size:0.85rem;margin-top:0.5rem;color:var(--text)"></div>' + tail;
  out.innerHTML = html;
  if (typeof rrFillRowThumbs === 'function') rrFillRowThumbs(jobs);
}
// A line with several choices: the pick shows that entry's facts and frees the tick box.
function rrCatalogNowPick(i) {
  var e = (window._cnwList || [])[i];
  var sel = document.getElementById('cnw-pick-' + i), box = document.getElementById('cnw-entry-' + i), tick = document.getElementById('cnw-tick-' + i);
  if (!e || !sel) return;
  var v = sel.value;
  var r = v === 'notsure' ? e.rows[0] : (v === '' ? null : e.rows[Number(v)]);
  if (box) box.innerHTML = r ? _cnwEntryFacts(v === 'notsure' ? Object.assign({}, r, { variation: '', varDesc: '' }) : r) : '';
  if (tick) { tick.disabled = !r; if (!r) tick.checked = false; }
}
// One copy. Returns { ok, why }. Found again by its key AND its Inventory ID;
// still hand-typed; the entry still one of its own. undo keeps the old values.
var _cnwUndo = {};
async function rrCatalogNowUpdateOne(key, inv, entry, notSure) {
  var C = (typeof RR_CATALOG_NOW !== 'undefined' && RR_CATALOG_NOW) || {};
  if (typeof rrCatalogNowOn !== 'function' || !rrCatalogNowOn()) return { ok: false, why: '' };   // not switched on for this person: nothing is written
  var live = state.personalData[key];
  if (!live || String(live.inventoryId || '') !== String(inv || '')) return { ok: false, why: C.gone };
  var fits = rrCatalogNowFits(live), sig = _cnwRowSig(entry);
  if (!fits.some(function (r) { return r === entry || _cnwRowSig(r) === sig; })) return { ok: false, why: C.gone };
  // the copy keeps its number — a row from its own list is never a number move (the ONE rule says so)
  var mv = (typeof rrNumberMovePlan === 'function') ? rrNumberMovePlan(live, entry, null, '') : null;
  if (mv && mv.change) return { ok: false, why: '' };
  var base = Object.assign({}, live);
  var fam = rrCatalogNowFamily(live);   // catnowgroup: its own pieces, decided BEFORE the item changes
  var fields = rrCatalogNowFields(live, entry, !!notSure);
  var pd = Object.assign({}, live, fields);
  var newRow = rrPersonalUpdateRow(pd, Object.assign({ dateAdded: live.dateAdded || '' }, fields));
  var _out = {};
  if (!(await rrPersonalSafeWrite(pd, newRow, base, { out: _out, user: true }))) return { ok: false, why: '' };   // STALEPAGE: the person's own save
  var old = {};
  Object.keys(fields).forEach(function (k) { old[k] = base[k] == null ? '' : base[k]; });
  var _now = (_out.row && typeof rrSavedRecord === 'function') ? rrSavedRecord(_out.row, pd.row, {}) : {};
  Object.assign(live, fields, _now);
  _cnwUndo[key] = { inv: String(inv || ''), old: old, pieces: [] };
  // catnowgroup: its own box / sheet / carton come back with it — the reverse of
  // rrApplyOwnPieces (app-collection.js): the item's catalog, maker and (when the
  // piece has none) variation, the way Add a Piece saves a catalog item's box.
  // A paired tender is left exactly as it is (the copy keeps its number, so the
  // tender's Matched To still names it). One identity-checked write each.
  var left = await _cnwPiecesFollow(live, base, fam.ok ? fam.pieces : [], _cnwUndo[key].pieces);
  return { ok: true, left: left };
}
async function _cnwPiecesFollow(item, itemBase, keys, undoList) {
  var left = [];
  var P = (typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.pieces) || [];
  for (var q = 0; q < keys.length; q++) {
    var k = keys[q], live = (state.personalData || {})[k];
    if (!live) continue;
    if (String(live.era || '') !== 'Manual') continue;   // only a piece still saved as typed by hand
    var end = String(live.itemNum || '').replace(/^.*(-[A-Z]+)$/i, '$1').toUpperCase();
    var kind = P.find(function (x) { return String(x.ending).toUpperCase() === end; });
    var word = kind ? String(kind.label).toLowerCase() : end.slice(1).toLowerCase();
    try {
      var pBase = Object.assign({}, live), p = Object.assign({}, live);
      var f = { era: String(item.era || ''), manufacturer: String(item.manufacturer || p.manufacturer || '') };
      if (!_cnwBare(p.variation)) f.variation = String(item.variation || '');
      var was = {};
      Object.keys(f).concat(['masterKey', 'masterRowId', 'masterDescription', 'variationDescription']).forEach(function (fk) { was[fk] = pBase[fk] == null ? '' : pBase[fk]; });
      Object.assign(p, f);
      var keep = {};
      ['itemType', 'subType', 'roadName', 'roadNumber'].forEach(function (fk) { keep[fk] = String(p[fk] == null ? '' : p[fk]); });
      var row = rrPersonalUpdateRow(p, Object.assign(keep, f, { variation: p.variation || '', inventoryId: p.inventoryId || '', groupId: p.groupId || '' }));
      var o = {};
      if (!(await rrPersonalSafeWrite(p, row, pBase, { out: o, user: true, quiet: true }))) { left.push(word); continue; }
      var now = (o.row && typeof rrSavedRecord === 'function') ? rrSavedRecord(o.row, p.row, {}) : {};
      Object.assign(live, p, now);
      undoList.push({ key: k, inv: _cnwBare(live.inventoryId), old: was });
    } catch (e) { console.warn('[now in the catalog] piece', live && live.itemNum, e && e.message); left.push(word); }
  }
  return left;
}
// The line beside the button follows what is left to update (the list on screen stays put).
function _cnwRecount() {
  var b = document.getElementById('catalog-now-count');
  if (b) b.textContent = rrCatalogNowButtonWords().beside;
}
// "Update the ticked items": one at a time; a line that fails says so and is
// left as it was; the others are neither rolled back nor sent again.
async function rrCatalogNowApply(btn) {
  var C = (typeof RR_CATALOG_NOW !== 'undefined' && RR_CATALOG_NOW) || {};
  if (window._cnwBusy) return;
  var list = window._cnwList || [], todo = [];
  list.forEach(function (e, i) {
    var t = document.getElementById('cnw-tick-' + i);
    if (!t || !t.checked || t.disabled || e._done) return;
    var sel = document.getElementById('cnw-pick-' + i), v = sel ? sel.value : '0';
    if (v === '') return;
    todo.push({ i: i, e: e, entry: v === 'notsure' ? e.rows[0] : e.rows[Number(v)], notSure: v === 'notsure' });
  });
  if (!todo.length) { showToast(C.goNone, 2500, true); return; }
  if (typeof _rrOfflineNow === 'function' && _rrOfflineNow()) { showToast(C.offline, 5000, true); return; }
  window._cnwBusy = true;
  var label = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = C.busy; }
  var good = 0, bad = 0;
  try {
    for (var q = 0; q < todo.length; q++) {
      var j = todo[q], res;
      try { res = await rrCatalogNowUpdateOne(j.e.key, j.e.pd.inventoryId, j.entry, j.notSure); }
      catch (err) { res = { ok: false, why: (typeof rrSaveError === 'function') ? rrSaveError(err, 'this item') : '' }; }
      var msg = document.getElementById('cnw-msg-' + j.i), tick = document.getElementById('cnw-tick-' + j.i), sel = document.getElementById('cnw-pick-' + j.i);
      if (res.ok) {
        good++; j.e._done = true;
        if (tick) { tick.checked = false; tick.disabled = true; }
        if (sel) sel.disabled = true;
        if (msg) msg.innerHTML = '<span style="color:#4dc880;font-weight:700">' + rrEsc(C.done) + '</span> '
          + '<button onclick="rrCatalogNowUndo(' + j.i + ', this)" style="margin-left:0.4rem;padding:0.3rem 0.7rem;border-radius:7px;border:1px solid var(--border);background:var(--bg-card);color:var(--text);font-family:var(--font-body);font-size:0.8rem;cursor:pointer">' + rrEsc(C.undo) + '</button>'
          + ((res.left && res.left.length) ? '<div class="cnw-left" style="color:var(--t-accent);margin-top:0.3rem">'   // catnowgroup: a piece that did not follow
            + rrEsc(String(C.piecesLeft || '').replace('{what}', res.left.join(', ')).replace('{it}', res.left.length === 1 ? 'it' : 'them')) + '</div>' : '');
      } else {
        bad++;
        if (msg) msg.innerHTML = '<span style="color:var(--t-accent)">' + rrEsc(String(C.failed || '').replace('{why}', res.why || '')) + '</span>';
      }
    }
  } finally {
    window._cnwBusy = false;
    if (btn) { btn.disabled = false; btn.textContent = label; }
  }
  if (good) {
    if (typeof _rebuildPdIndex === 'function') { try { _rebuildPdIndex(); } catch (eIx) {} }
    if (typeof _cachePersonalData === 'function') _cachePersonalData();
  }
  _cnwRecount();
  var sum = document.getElementById('cnw-sum');
  if (sum) sum.textContent = bad ? String(C.summaryLeft || '').replace('{n}', good).replace('{m}', bad) : String(C.summary || '').replace('{n}', good);
}
// "Put it back": the old values of exactly the fields the update wrote, through
// the same safe write. Kept for this visit to the page only.
function rrCatalogNowUndo(i, btn) {
  var C = (typeof RR_CATALOG_NOW !== 'undefined' && RR_CATALOG_NOW) || {};
  var e = (window._cnwList || [])[i];
  if (!e) return null;
  var run = async function () {
    var u = _cnwUndo[e.key], live = state.personalData[e.key];
    if (!u || !live || String(live.inventoryId || '') !== u.inv) { showToast(C.gone, 4000, true); return false; }
    if (typeof _rrOfflineNow === 'function' && _rrOfflineNow()) { showToast(C.offline, 5000, true); return false; }
    var base = Object.assign({}, live), pd = Object.assign({}, live, u.old);
    try {
      var newRow = rrPersonalUpdateRow(pd, Object.assign({ dateAdded: live.dateAdded || '', _noCatalogRow: true }, u.old));
      var _out = {};
      if (!(await rrPersonalSafeWrite(pd, newRow, base, { out: _out, user: true }))) return false;   // STALEPAGE: the person's own save
      var _now = (_out.row && typeof rrSavedRecord === 'function') ? rrSavedRecord(_out.row, pd.row, {}) : {};
      Object.assign(live, u.old, _now);
      // catnowgroup: its pieces go back to exactly what they were (typed by hand)
      var _pcLeft = [];
      for (var q = 0; q < (u.pieces || []).length; q++) {
        var pu = u.pieces[q], pl = state.personalData[pu.key];
        if (!pl || _cnwBare(pl.inventoryId) !== pu.inv) { _pcLeft.push(pu); continue; }
        try {
          var pB = Object.assign({}, pl), pp = Object.assign({}, pl, pu.old);
          var pRow = rrPersonalUpdateRow(pp, Object.assign({ _noCatalogRow: true, inventoryId: pp.inventoryId || '', groupId: pp.groupId || '' }, pu.old));
          var po = {};
          if (!(await rrPersonalSafeWrite(pp, pRow, pB, { out: po, user: true, quiet: true }))) { _pcLeft.push(pu); continue; }
          var pNow = (po.row && typeof rrSavedRecord === 'function') ? rrSavedRecord(po.row, pp.row, {}) : {};
          Object.assign(pl, pu.old, pNow);
        } catch (ePc) { console.warn('[now in the catalog] put back piece', pl && pl.itemNum, ePc && ePc.message); _pcLeft.push(pu); }
      }
      // review: a piece that could not go back is SAID, and kept for another press of "Put it back"
      var _pcWords = _pcLeft.map(function (pu) { var pl = state.personalData[pu.key]; return String((pl && pl.itemNum) || '').replace(/^.*-([A-Z]+)$/i, '$1').toLowerCase(); });
      if (_pcLeft.length) _cnwUndo[e.key] = { inv: u.inv, old: u.old, pieces: _pcLeft }; else delete _cnwUndo[e.key];
      e._done = false;
      if (typeof _rebuildPdIndex === 'function') { try { _rebuildPdIndex(); } catch (eIx) {} }
      if (typeof _cachePersonalData === 'function') _cachePersonalData();
      var msg = document.getElementById('cnw-msg-' + i), tick = document.getElementById('cnw-tick-' + i), sel = document.getElementById('cnw-pick-' + i);
      if (msg) msg.innerHTML = '<span style="color:#4dc880">' + rrEsc(C.undone) + '</span>'
        + (_pcLeft.length ? '<div class="cnw-left" style="color:var(--t-accent);margin-top:0.3rem">' + rrEsc(String(C.piecesNotBack || '').replace('{what}', _pcWords.join(', ')).replace('{it}', _pcLeft.length === 1 ? 'it' : 'them'))
          + ' <button onclick="rrCatalogNowUndo(' + i + ', this)" style="margin-left:0.4rem;padding:0.3rem 0.7rem;border-radius:7px;border:1px solid var(--border);background:var(--bg-card);color:var(--text);font-family:var(--font-body);font-size:0.8rem;cursor:pointer">' + rrEsc(C.undo) + '</button></div>' : '');
      _cnwRecount();
      if (sel) sel.disabled = false;
      if (tick) tick.disabled = !!(sel && sel.value === '');
      return true;
    } catch (err) {
      showToast((typeof rrSaveError === 'function') ? rrSaveError(err, 'this item') : String(C.failed || '').replace('{why}', ''), 4000, true);
      return false;
    }
  };
  return (typeof rrOnce === 'function') ? rrOnce('catalog-now-undo:' + e.key, run, btn || null) : run();
}
if (typeof window !== 'undefined') {
  window.rrCatalogNowSkips = rrCatalogNowSkips; window.rrCatalogNowFamily = rrCatalogNowFamily; window.rrCatalogNowFits = rrCatalogNowFits; window.rrCatalogNowList = rrCatalogNowList;
  window.rrCatalogNowTyped = rrCatalogNowTyped; window.rrCatalogNowNotes = rrCatalogNowNotes; window.rrCatalogNowFields = rrCatalogNowFields;
  window.runCatalogNow = runCatalogNow; window.rrCatalogNowPick = rrCatalogNowPick; window.rrCatalogNowUpdateOne = rrCatalogNowUpdateOne;
  window.rrCatalogNowApply = rrCatalogNowApply; window.rrCatalogNowUndo = rrCatalogNowUndo;
}

// Collapsible Collection-Tools sections.
function _toolsToggleSection(id) {
  var body = document.getElementById(id + '-body');
  var caret = document.getElementById(id + '-caret');
  if (!body) return;
  var hidden = (body.style.display === 'none');
  body.style.display = hidden ? '' : 'none';
  if (caret) caret.style.transform = hidden ? '' : 'rotate(-90deg)';
}
if (typeof window !== 'undefined') window._toolsToggleSection = _toolsToggleSection;

// ── GROUP FINDER ─────────────────────────────────────────────────
function runGroupFinder() {
  var out = document.getElementById('group-finder-results');
  if (!out) return;
  out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Scanning…</div>';

  var ownedPd = Object.values(state.personalData).filter(function(p) { return p.owned; });

  // Build lookup: itemNum (uppercase) → list of pd entries
  var byNum = {};
  ownedPd.forEach(function(p) {
    var key = (p.itemNum || '').toUpperCase();
    if (!byNum[key]) byNum[key] = [];
    byNum[key].push(p);
  });

  var suggestions = [];
  var seen = new Set();

  ownedPd.forEach(function(pd) {
    var num = (pd.itemNum || '').toUpperCase();

    // Skip already-grouped items
    if (pd.groupId) return;
    if (seen.has(num)) return;

    var group = [pd]; // start with this item

    // 1. Engine → find matching tender(s)
    var tenderNums = (window.LOCO_TO_TENDERS && LOCO_TO_TENDERS[pd.itemNum]) || [];
    tenderNums.forEach(function(t) {
      var matches = (byNum[t.toUpperCase()] || []).filter(function(p) { return !p.groupId; });
      matches.forEach(function(m) { if (!group.includes(m)) group.push(m); });
    });

    // 2. Tender → find matching engine(s)
    var locoNums = (window.TENDER_TO_LOCOS && TENDER_TO_LOCOS[pd.itemNum]) || [];
    locoNums.forEach(function(l) {
      var matches = (byNum[l.toUpperCase()] || []).filter(function(p) { return !p.groupId; });
      matches.forEach(function(m) { if (!group.includes(m)) group.push(m); });
    });

    // 3. Find base item number for -BOX / -MBOX / -IS suffixes
    // If this item is a base, look for suffixed variants
    var suffixes = ['-BOX', '-MBOX', '-IS', '-P', '-T'];
    suffixes.forEach(function(sfx) {
      var suffixedNum = (num + sfx).toUpperCase();
      var matches = (byNum[suffixedNum] || []).filter(function(p) { return !p.groupId; });
      matches.forEach(function(m) { if (!group.includes(m)) group.push(m); });
    });

    // If this item IS a suffixed variant, find the base item
    var baseNum = num.replace(/-(BOX|MBOX|IS|P|T)$/i, '');
    if (baseNum !== num) {
      var baseMatches = (byNum[baseNum] || []).filter(function(p) { return !p.groupId; });
      baseMatches.forEach(function(m) { if (!group.includes(m)) group.push(m); });
      // Also look for sibling suffixes from the base
      suffixes.forEach(function(sfx) {
        var sibNum = (baseNum + sfx).toUpperCase();
        if (sibNum === num) return; // skip self
        var sibs = (byNum[sibNum] || []).filter(function(p) { return !p.groupId; });
        sibs.forEach(function(m) { if (!group.includes(m)) group.push(m); });
      });
    }

    if (group.length > 1) {
      // Mark all as seen so we don't duplicate suggestions
      group.forEach(function(p) { seen.add((p.itemNum || '').toUpperCase()); });
      suggestions.push(group);
    } else {
      seen.add(num);
    }
  });

  if (!suggestions.length) {
    out.innerHTML = '<div style="padding:0.75rem;background:rgba(46,204,113,0.08);border:1px solid rgba(46,204,113,0.25);border-radius:8px;color:#4dc880;font-size:0.85rem">✓ No ungrouped pairs found — your collection looks well organized!</div>';
    return;
  }

  var html = '<div style="font-size:0.82rem;color:var(--text-dim);margin-bottom:0.75rem">' + suggestions.length + ' suggested grouping' + (suggestions.length > 1 ? 's' : '') + ' found:</div>';

  suggestions.forEach(function(group, idx) {
    var labels = group.map(function(p) {
      return '<strong>' + p.itemNum + '</strong>' + (p.variation ? ' <span style="color:var(--text-dim);font-size:0.78rem">Var.' + p.variation + rrEsc((typeof rrKwSuffix === 'function' ? rrKwSuffix(rrKwForCopy(p)) : '')) + '</span>' : '');
    }).join(' + ');
    var types = group.map(function(p) { return p.itemType || ''; }).filter(Boolean).join(', ');
    html += '<div class="tools-result-row" id="grp-row-' + idx + '">' +
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" stroke-width="2" style="flex-shrink:0"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>' +
      '<div style="flex:1;min-width:0">' +
        '<div style="font-size:0.88rem;color:var(--text)">' + labels + '</div>' +
        (types ? '<div style="font-size:0.75rem;color:var(--text-dim);margin-top:1px">' + types + '</div>' : '') +
      '</div>' +
      '<button onclick="confirmGroupItems(' + idx + ')" style="padding:0.35rem 0.75rem;border-radius:7px;border:1.5px solid #8b5cf6;background:var(--bg-card);background:color-mix(in srgb, rgb(139,92,246) 10%, var(--bg-card));color:var(--t-purple);font-family:var(--font-body);font-size:0.78rem;font-weight:600;cursor:pointer;white-space:nowrap">Group Them</button>' +
      '<button onclick="skipGroupSuggestion(' + idx + ')" style="padding:0.35rem 0.65rem;border-radius:7px;border:1px solid var(--border);background:var(--surface);color:var(--text-dim);font-family:var(--font-body);font-size:0.78rem;cursor:pointer;margin-left:0.35rem">Skip</button>' +
    '</div>';
  });

  // Store suggestions on window for button handlers
  window._toolGroupSuggestions = suggestions;
  out.innerHTML = html;
}

function skipGroupSuggestion(idx) {
  var row = document.getElementById('grp-row-' + idx);
  if (row) {
    row.style.opacity = '0.4';
    row.style.pointerEvents = 'none';
    var btns = row.querySelectorAll('button');
    btns.forEach(function(b) { b.textContent = 'Skipped'; });
  }
}

async function confirmGroupItems(idx) {
  var group = window._toolGroupSuggestions && window._toolGroupSuggestions[idx];
  if (!group || !group.length) return;

  var btn = document.querySelector('#grp-row-' + idx + ' button');
  if (btn) { btn.textContent = 'Saving…'; btn.disabled = true; }

  var groupId = 'GRP-' + group[0].itemNum.replace(/[^A-Za-z0-9]/g, '-') + '-' + Date.now();

  try {
    for (var i = 0; i < group.length; i++) {
      var pd = group[i];
      if (!pd.row) continue;
      // Audit NEW #3 fix: col V was groupId pre-Session-156; after the reorder
      // it's setId. Use personalColLetter('groupId') so this lands in the right
      // column regardless of future schema changes.
      var _grpCol = (typeof personalColLetter === 'function') ? personalColLetter('groupId') : 'AB';
      await sheetsUpdate(state.personalSheetId,
        PERSONAL_TAB + '!' + _grpCol + pd.row + ':' + _grpCol + pd.row,
        [[groupId]]);
      // v0.9.1764: this looked the copy up again by NUMBER to update memory —
      // so with two copies of an item the badge could appear on the wrong one
      // until the next reload (the sheet was always right; the screen was not).
      // `pd` IS the object in state.personalData, so there is nothing to look
      // up: set it on the copy in hand.
      pd.groupId = groupId;
    }
    var row = document.getElementById('grp-row-' + idx);
    if (row) {
      row.style.background = 'rgba(46,204,113,0.1)';
      row.style.borderColor = 'rgba(46,204,113,0.3)';
      row.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4dc880" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>' +
        '<span style="font-size:0.85rem;color:#4dc880;font-weight:600">Grouped — ' + group.map(function(p){ return p.itemNum; }).join(' + ') + '</span>';
    }
    showToast('✓ Grouped ' + group.length + ' items', 2500);
  } catch(e) {
    showToast('Error saving group — try again', 3000, true);
    if (btn) { btn.textContent = 'Group Them'; btn.disabled = false; }
  }
}

// ── SET BUILDER ───────────────────────────────────────────────────
async function runSetBuilder() {
  var out = document.getElementById('set-builder-results');
  if (!out) return;

  var threshold = parseInt(document.getElementById('set-threshold').value || '2');
  out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Scanning sets…</div>';

  // Set Builder is strictly Lionel postwar. Make sure the postwar set list is
  // loaded even in "all eras" mode (where the era orchestrator can leave
  // state.setData empty) — the ONE loader, rrEnsurePostwarSets (app-data.js):
  // the fast postwar cache, then the master tab.
  // 2026-11-15 (prewarsets): Postwar's list only (rrPostwarSets) — it matches
  // by number, and a Pre-War set's numbers are other things in Postwar.
  var _pwSets = function () { return (typeof rrPostwarSets === 'function') ? rrPostwarSets() : (state.setData || []); };
  if (!_pwSets().length) {
    out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Loading Lionel postwar set data…</div>';
    try { if (typeof rrEnsurePostwarSets === 'function') await rrEnsurePostwarSets(true); } catch (e) {}
  }
  if (!_pwSets().length) {
    out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Could not load Lionel postwar set data. Tap Sync, then Scan again.</div>';
    return;
  }

  var norm = function(n) { return (n || '').trim().toUpperCase().replace(/\s+/g, ''); };

  // Build owned item number set for fast lookup
  var ownedNums = new Set();
  Object.values(state.personalData).forEach(function(pd) {
    if (pd.owned) ownedNums.add(norm(pd.itemNum));
  });

  // Score each set
  var results = [];
  _pwSets().forEach(function(s) {
    if (!s.items || !s.items.length) return;
    var total = s.items.length;
    var owned = s.items.filter(function(itm) { return ownedNums.has(norm(itm)); });
    var missing = s.items.filter(function(itm) { return !ownedNums.has(norm(itm)); });
    var ownedCount = owned.length;
    var missingCount = missing.length;

    // Must own at least 1 piece, and missing count must meet threshold
    if (ownedCount === 0) return;
    if (missingCount > threshold) return;

    results.push({
      set: s,
      total: total,
      ownedCount: ownedCount,
      missingCount: missingCount,
      missing: missing,
      owned: owned,
      pct: Math.round((ownedCount / total) * 100),
    });
  });

  // Sort: most complete first, then by set number
  results.sort(function(a, b) {
    if (b.pct !== a.pct) return b.pct - a.pct;
    return a.set.setNum.localeCompare(b.set.setNum);
  });

  if (!results.length) {
    out.innerHTML = '<div style="padding:0.75rem;background:rgba(212,168,67,0.08);border:1px solid rgba(212,168,67,0.25);border-radius:8px;color:var(--gold);font-size:0.85rem">No sets found matching that criteria. Try increasing the missing item count.</div>';
    return;
  }

  window._toolSetResults = results;

  var html = '<div style="font-size:0.82rem;color:var(--text-dim);margin-bottom:0.85rem">' + results.length + ' set' + (results.length > 1 ? 's' : '') + ' found:</div>';

  results.forEach(function(r, idx) {
    var pctWidth = r.pct + '%';
    var pctColor = r.pct === 100 ? '#4dc880' : r.pct >= 75 ? '#0891b2' : '#d4a843';
    var completeBadge = r.missingCount === 0
      ? '<span style="font-size:0.7rem;font-weight:700;color:#4dc880;background:rgba(46,204,113,0.12);border:1px solid rgba(46,204,113,0.3);border-radius:6px;padding:0.1rem 0.45rem;margin-left:0.4rem">Complete</span>'
      : '';

    html += '<div class="tools-set-row" id="set-row-' + idx + '">' +
      '<div class="tools-set-header" onclick="toggleSetRow(' + idx + ')">' +
        '<div style="flex:1;min-width:0">' +
          '<div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap">' +
            '<span style="font-family:var(--font-head);font-size:0.92rem;color:var(--t-accent)">Set ' + r.set.setNum + '</span>' +
            (r.set.setName ? '<span style="font-size:0.82rem;color:var(--text-mid)">' + r.set.setName + '</span>' : '') +
            completeBadge +
            (r.set.year ? '<span style="font-size:0.75rem;color:var(--text-dim)">' + r.set.year + '</span>' : '') +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:0.6rem;margin-top:0.35rem">' +
            '<div class="tools-progress-bar"><div class="tools-progress-fill" style="width:' + pctWidth + ';background:' + pctColor + '"></div></div>' +
            '<span style="font-size:0.75rem;color:' + pctColor + ';font-weight:600;white-space:nowrap">' + r.ownedCount + ' / ' + r.total + '</span>' +
          '</div>' +
        '</div>' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-dim)" stroke-width="2" style="flex-shrink:0;margin-left:0.5rem;transition:transform 0.2s" id="set-chevron-' + idx + '"><polyline points="6 9 12 15 18 9"/></svg>' +
      '</div>' +
      '<div class="tools-set-body" id="set-body-' + idx + '">' +
        _buildSetBody(r, idx) +
      '</div>' +
    '</div>';
  });

  out.innerHTML = html;
}

function _buildSetBody(r, idx) {
  var html = '';

  // Owned items
  r.owned.forEach(function(itm) {
    html += '<div style="display:flex;align-items:center;gap:0.5rem;padding:0.3rem 0;border-bottom:1px solid var(--border)">' +
      '<span style="color:#4dc880;font-size:0.85rem;flex-shrink:0">✓</span>' +
      '<span style="font-size:0.85rem;color:var(--text);font-family:var(--font-mono)">' + itm + '</span>' +
      _getMasterName(itm) +
    '</div>';
  });

  // Missing items
  if (r.missing.length) {
    r.missing.forEach(function(itm) {
      var alreadyWanted = !!state.wantData[(itm + '|')];
      html += '<div style="display:flex;align-items:center;gap:0.5rem;padding:0.3rem 0;border-bottom:1px solid var(--border)">' +
        '<span style="color:var(--text-dim);font-size:0.85rem;flex-shrink:0">✗</span>' +
        '<span style="font-size:0.85rem;color:var(--text-dim);font-family:var(--font-mono)">' + itm + '</span>' +
        _getMasterName(itm) +
        (alreadyWanted
          ? '<span style="font-size:0.72rem;color:var(--gold);margin-left:auto;white-space:nowrap">★ On want list</span>'
          : '<button onclick="toolAddToWantList(\'' + itm.replace(/'/g, "\\'") + '\',' + idx + ',this)" style="margin-left:auto;padding:0.2rem 0.55rem;border-radius:6px;border:1px solid var(--gold);background:var(--bg-card);background:color-mix(in srgb, rgb(212,168,67) 8%, var(--bg-card));color:var(--gold);font-family:var(--font-body);font-size:0.72rem;cursor:pointer;white-space:nowrap;flex-shrink:0">+ Want List</button>') +
      '</div>';
    });

    // Disclaimer
    html += '<div style="margin-top:0.75rem;padding:0.55rem 0.65rem;background:rgba(212,168,67,0.07);border:1px solid rgba(212,168,67,0.2);border-radius:7px;font-size:0.75rem;color:var(--gold);line-height:1.5">' +
      '⚠️ Please verify item details from a set reference book before adding items to your want list. Set contents may vary by production year or variation.' +
    '</div>';
  }

  // Create Set button (only if not all missing)
  if (r.ownedCount > 0) {
    var setIdStr = 'SET-' + r.set.setNum;
    // Check if already linked
    var alreadyLinked = Object.values(state.personalData).some(function(pd) {
      return pd.owned && pd.setId === setIdStr;
    });
    html += '<div style="margin-top:0.85rem;display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap">' +
      (alreadyLinked
        ? '<span style="font-size:0.82rem;color:var(--t-teal);font-weight:600">✓ Set already linked in your collection</span>'
        : '<button onclick="toolCreateSet(' + idx + ')" style="padding:0.45rem 0.9rem;border-radius:8px;border:1.5px solid #0891b2;background:var(--bg-card);background:color-mix(in srgb, rgb(8,145,178) 10%, var(--bg-card));color:var(--t-teal);font-family:var(--font-body);font-size:0.82rem;font-weight:600;cursor:pointer">Link Owned Pieces as Set ' + r.set.setNum + '</button>') +
    '</div>';
  }

  return html;
}

function _getMasterName(itemNum) {
  var norm = function(n) { return (n || '').trim().toUpperCase(); };
  var master = state.masterData && state.masterData.find(function(m) {
    return norm(m.itemNum) === norm(itemNum);
  });
  if (!master) return '';
  var name = master.roadName || master.itemType || '';
  return name ? '<span style="font-size:0.78rem;color:var(--text-dim);margin-left:0.25rem">' + name + '</span>' : '';
}

function toggleSetRow(idx) {
  var body = document.getElementById('set-body-' + idx);
  var chevron = document.getElementById('set-chevron-' + idx);
  if (!body) return;
  var isOpen = body.classList.contains('open');
  body.classList.toggle('open', !isOpen);
  if (chevron) chevron.style.transform = isOpen ? '' : 'rotate(180deg)';
}

// v0.9.2047 (known-problems sweep): the ★ button stayed live while the row was
// being added — a quick second tap put the item on the Want List twice. One
// add at a time per item (rrOnce, wizard-utils.js); the button reads "Saving…".
function toolAddToWantList(itemNum, setIdx, btn) {
  return rrOnce('setbuilder-want:' + itemNum, function () { return _toolAddToWantListNow(itemNum, setIdx); }, btn);
}
async function _toolAddToWantListNow(itemNum, setIdx) {
  // Find master data for this item
  var norm = function(n) { return (n || '').trim().toUpperCase(); };
  var master = state.masterData && state.masterData.find(function(m) {
    return norm(m.itemNum) === norm(itemNum);
  });
  var variation = master ? (master.variation || '') : '';
  var wantRow = [itemNum, variation, '', '', 'Added via Set Builder tool'];

  try {
    // Want-Upgrade combined: append 9-col row with List Type='Want'.
    var _wuRow = [wantRow[0], wantRow[1], 'Want', wantRow[2], wantRow[3], '', '', wantRow[4], wantRow[5]];
    // wantline (2026-12-29): the catalog line of the row this tool showed
    var _sbEra = (master && typeof rrWantEraOf === 'function') ? rrWantEraOf(master) : '';
    if (typeof rrWuFullRow === 'function') _wuRow = rrWuFullRow(_wuRow, _sbEra);
    var _sbRow = (await sheetsAppend(state.personalSheetId, rrWuAppendRange(), [_wuRow])) || 0;
    // Update in-memory want data (review R2: with its row, so a later edit finds it)
    var wantKey = itemNum + '|' + variation;
    state.wantData[wantKey] = { row: _sbRow, itemNum: itemNum, variation: variation, notes: wantRow[4], era: _sbEra };
    showToast('★ ' + itemNum + ' added to Want List', 2500);
    // Refresh just this set row body
    var r = window._toolSetResults && window._toolSetResults[setIdx];
    if (r) {
      var body = document.getElementById('set-body-' + setIdx);
      if (body && body.classList.contains('open')) {
        body.innerHTML = _buildSetBody(r, setIdx);
      }
    }
  } catch(e) {
    showToast('Could not add to want list — try again', 3000, true);
  }
}

async function toolCreateSet(idx) {
  var r = window._toolSetResults && window._toolSetResults[idx];
  if (!r) return;

  var setIdStr = 'SET-' + r.set.setNum;
  var btn = document.querySelector('#set-body-' + idx + ' button[onclick*="toolCreateSet"]');
  if (btn) { btn.textContent = 'Saving…'; btn.disabled = true; }

  var norm = function(n) { return (n || '').trim().toUpperCase(); };

  try {
    var linked = 0;
    for (var i = 0; i < r.owned.length; i++) {
      var itemNum = r.owned[i];
      // Find all owned pd entries that match this item number
      var matches = Object.values(state.personalData).filter(function(pd) {
        return pd.owned && norm(pd.itemNum) === norm(itemNum);
      });
      for (var j = 0; j < matches.length; j++) {
        var pd = matches[j];
        if (!pd.row) continue;
        // Audit NEW #4 fix: col P was setId pre-Session-156; after the reorder
        // P is hasBox. Use personalColLetter('setId') for the right column.
        var _sidCol = (typeof personalColLetter === 'function') ? personalColLetter('setId') : 'V';
        await sheetsUpdate(state.personalSheetId,
          PERSONAL_TAB + '!' + _sidCol + pd.row + ':' + _sidCol + pd.row,
          [[setIdStr]]);
        // v0.9.1764: same as the group badge above — `pd` IS the object in
        // state.personalData, so the number lookup was both wrong and needless.
        pd.setId = setIdStr;
        linked++;
      }
    }
    showToast('✓ ' + linked + ' items linked as ' + setIdStr, 3000);
    // Refresh the set body
    var body = document.getElementById('set-body-' + idx);
    if (body) body.innerHTML = _buildSetBody(r, idx);
  } catch(e) {
    showToast('Error linking set — try again', 3000, true);
    if (btn) { btn.textContent = 'Link Owned Pieces as Set ' + r.set.setNum; btn.disabled = false; }
  }
}

// ── COMPANION SUGGESTER ──────────────────────────────────────────────
// ── DUPLICATE CHECKER ────────────────────────────────────────────
// v0.9.2016: the Duplicate Checker's columns — ONE list for the header and
// every copy (#, Inv #, Condition, Price Paid, Grouped?). The buttons are on
// their own line, so they are not a column.
var DUPE_COLS = '2rem 4rem 4.5rem 5rem minmax(0,1fr)';
// v0.9.2016: a copy already on the For Sale list is not counted.
// 2026-11-30 (alreadyown): the For Sale skip that lived here (_dupeOnForSale)
// is now part of the one rule's index — wizard-pdlookup.js rrOwnIndexBuild.
// ══ 2026-12-02 — THE DUPLICATE CHECKER BY ONE OF YOUR OWN COLUMNS (dupbycolumn) ══
// PLAN_2026-12-01_TONY_IDEAS.md item 2. The words, the saved column and the rule are
// config.js (RR_DUP_COLUMN, rrDupColChosen, rrDupColGroups); this is the screen.
//   rrDupBtnsRender()      the card's buttons: "…by Item #" always; "Scan by <column>"
//                          only for a member with columns of his own. Each has its
//                          hover words (title) and an ⓘ that shows them on a tap.
//   rrDupColRun(pick)      asks which column the first time (or on "change"), then lists
//                          every value used more than once. Sets count once.
//   rrDupColLink / rrDupColChange / rrDupColFine — the three answers to each value.
// Every write goes through an existing one-way door: linking is rrLinkOwnedToGroup
// (wizard-save.js), a number is rrPersonalWriteOneField (config.js). A busy flag
// stops a second press while one is writing.
var _rrDupColBusy = false;
var _rrDupColLast = null;   // what is on screen: { colKey, label, groups }
var RR_DUP_BTN_STYLE = 'padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #d4a843;background:var(--bg-card);background:color-mix(in srgb, rgb(212,168,67) 10%, var(--bg-card));color:var(--t-gold);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer';
var RR_DUP_INFO_STYLE = 'width:1.6rem;height:1.6rem;border-radius:50%;border:1px solid var(--border);background:var(--surface);color:var(--text-dim);font-family:var(--font-body);font-size:0.8rem;cursor:pointer;margin-left:0.3rem;vertical-align:middle';
function _rrDupEsc(s) { return (typeof rrEsc === 'function') ? rrEsc(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function rrDupInfoToggle(id) {
  var el = document.getElementById(id);
  if (el) el.style.display = (el.style.display === 'none' || !el.style.display) ? 'block' : 'none';
}
function rrDupBtnsRender() {
  var box = document.getElementById('rr-dup-btns');
  if (!box || typeof RR_DUP_COLUMN === 'undefined') return;
  var W = RR_DUP_COLUMN;
  var tipBox = 'display:none;margin:0.45rem 0 0.2rem;padding:0.5rem 0.65rem;border-radius:8px;background:var(--surface2);color:var(--text-mid);font-size:0.8rem;line-height:1.4';
  var html = '<div style="display:flex;flex-wrap:wrap;gap:0.5rem 1rem;align-items:center">' +
    '<span><button id="rr-dup-by-item" onclick="runDuplicateChecker()" title="' + _rrDupEsc(W.tipItem) + '" style="' + RR_DUP_BTN_STYLE + '">' + _rrDupEsc(W.btnItem) + '</button>' +
      '<button onclick="rrDupInfoToggle(\'rr-dup-tip-item\')" aria-label="' + _rrDupEsc(W.info) + '" title="' + _rrDupEsc(W.info) + '" style="' + RR_DUP_INFO_STYLE + '">ⓘ</button></span>';
  var cols = (typeof rrDupColChoices === 'function') ? rrDupColChoices() : [];
  var desc = document.getElementById('rr-dupcol-desc');
  if (desc) desc.textContent = cols.length ? ' ' + W.descExtra : '';
  if (cols.length) {
    var ch = rrDupColChosen();
    html += '<span><button id="rr-dup-by-col" onclick="rrDupColRun(false)" title="' + _rrDupEsc(W.tipCol) + '" style="' + RR_DUP_BTN_STYLE + '">' +
        _rrDupEsc(ch ? W.btnColNamed(ch.label) : W.btnCol) + '</button>' +
      '<button onclick="rrDupInfoToggle(\'rr-dup-tip-col\')" aria-label="' + _rrDupEsc(W.info) + '" title="' + _rrDupEsc(W.info) + '" style="' + RR_DUP_INFO_STYLE + '">ⓘ</button>' +
      (ch ? ' <a href="#" id="rr-dup-col-change" onclick="rrDupColRun(true);return false" title="' + _rrDupEsc(W.changeTip) + '" style="font-size:0.78rem;color:var(--text-dim);margin-left:0.3rem">' + _rrDupEsc(W.change) + '</a>' : '') +
      '</span>';
  }
  html += '</div>' +
    '<div id="rr-dup-tip-item" style="' + tipBox + '">' + _rrDupEsc(W.tipItem) + '</div>' +
    (cols.length ? '<div id="rr-dup-tip-col" style="' + tipBox + '">' + _rrDupEsc(W.tipCol) + '</div>' : '');
  box.innerHTML = html;
}
// A copy in words: number (variation) · road or type.
function _rrDupColCopyWords(pd) {
  if (!pd) return '';
  var road = [String(pd.roadName || '').trim(), String(pd.roadNumber || '').replace(/^'+/, '').trim()].filter(Boolean).join(' ');
  return String(pd.itemNum || '') + (pd.variation ? ' (' + pd.variation + ')' : '') + ((road || pd.itemType) ? ' · ' + (road || pd.itemType) : '');
}
function rrDupColRun(pick) {
  var out = document.getElementById('duplicate-checker-results');
  if (!out || typeof RR_DUP_COLUMN === 'undefined') return;
  var W = RR_DUP_COLUMN;
  if (!state.personalData || !Object.keys(state.personalData).length) {
    out.innerHTML = '<div style="padding:0.75rem;background:rgba(240,80,8,0.08);border:1px solid rgba(240,80,8,0.25);border-radius:8px;color:var(--t-accent);font-size:0.85rem">' + _rrDupEsc(W.notLoaded) + '</div>';
    return;
  }
  var ch = rrDupColChosen();
  if (pick || !ch) {
    var cols = rrDupColChoices();
    out.innerHTML = '<div class="rr-dupcol-pick" style="padding:0.75rem;border:1px solid var(--border);border-radius:8px">' +
      '<div style="font-weight:600;margin-bottom:0.3rem">' + _rrDupEsc(W.pickTitle) + '</div>' +
      '<div style="font-size:0.82rem;color:var(--text-dim);margin-bottom:0.6rem">' + _rrDupEsc(W.pickIntro) + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:0.4rem">' +
      cols.map(function (c) {
        return '<button class="rr-dupcol-choice" data-key="' + _rrDupEsc(c.key) + '" onclick="rrDupColPick(this.getAttribute(\'data-key\'))" style="' + RR_DUP_BTN_STYLE + '">' + _rrDupEsc(c.label) + '</button>';
      }).join('') +
      '<button onclick="document.getElementById(\'duplicate-checker-results\').innerHTML=\'\'" style="padding:0.55rem 1rem;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--text-dim);font-family:var(--font-body);cursor:pointer">' + _rrDupEsc(W.pickCancel) + '</button>' +
      '</div></div>';
    return;
  }
  out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">' + _rrDupEsc(W.scanning) + '</div>';
  var res = rrDupColGroups(ch.key);
  _rrDupColLast = { colKey: ch.key, label: ch.label, groups: res.groups };
  var hiddenNote = res.fineHidden ? '<div class="rr-dupcol-hidden" style="font-size:0.78rem;color:var(--text-dim);margin-top:0.4rem">' + _rrDupEsc(W.hidden(res.fineHidden)) +
    ' <a href="#" class="rr-dupcol-unhide" onclick="rrDupColFineClear(_rrDupColLast.colKey);rrDupColRun(false);return false" style="color:var(--text-dim)">' + _rrDupEsc(W.fineReset) + '</a></div>' : '';
  if (!res.groups.length) {
    out.innerHTML = '<div class="rr-dupcol-none" style="padding:0.75rem;background:rgba(46,204,113,0.08);border:1px solid rgba(46,204,113,0.25);border-radius:8px;color:#4dc880;font-size:0.85rem">' + _rrDupEsc(W.none(ch.label)) + '</div>' + hiddenNote;
    return;
  }
  var small = 'padding:0.35rem 0.7rem;border-radius:7px;font-family:var(--font-body);font-size:0.78rem;cursor:pointer;';
  var html = '<div style="font-size:0.82rem;color:var(--text-dim);margin-bottom:0.75rem">' + _rrDupEsc(W.head(res.groups.length, ch.label)) + hiddenNote + '</div>';
  res.groups.forEach(function (g, gi) {
    var nItems = g.units.reduce(function (t, u) { return t + u.keys.length; }, 0);
    html += '<div class="tools-result-row rr-dupcol-group" data-norm="' + _rrDupEsc(g.norm) + '" style="flex-direction:column;align-items:flex-start;gap:0.45rem">' +
      '<div style="font-size:0.88rem;color:var(--text)"><strong>' + _rrDupEsc(ch.label) + ' ' + _rrDupEsc(g.shown) + '</strong> ' +
        '<span style="color:var(--text-dim);font-size:0.78rem">· ' + _rrDupEsc(W.used(nItems)) + '</span></div>';
    g.units.forEach(function (u, ui) {
      var pds = u.keys.map(function (k) { return state.personalData[k]; }).filter(Boolean);
      var words = pds.map(_rrDupColCopyWords).join(' + ');
      html += '<div class="rr-dupcol-unit" style="display:flex;flex-wrap:wrap;align-items:center;gap:0.4rem;font-size:0.82rem;padding-left:0.4rem">' +
        '<span>' + _rrDupEsc(words) + '</span>' +
        (u.keys.length > 1 ? '<span style="font-size:0.72rem;color:var(--text-dim);border:1px solid var(--border);border-radius:4px;padding:0 0.35rem">' + _rrDupEsc(W.inSet(u.keys.length)) + '</span>' : '') +
        '<button class="rr-dupcol-change" onclick="rrDupColChange(' + gi + ',' + ui + ')" style="' + small + 'border:1px solid var(--border);background:var(--surface);color:var(--text-mid)">' + _rrDupEsc(W.changeNum) + '</button>' +
        '</div>';
    });
    html += '<div style="display:flex;flex-wrap:wrap;gap:0.4rem">' +
      '<button class="rr-dupcol-link" onclick="rrDupColLink(' + gi + ')" style="' + small + 'border:1.5px solid #8b5cf6;background:var(--bg-card);color:var(--t-purple);font-weight:600">' + _rrDupEsc(W.link) + '</button>' +
      '<button class="rr-dupcol-fine" onclick="rrDupColFine(' + gi + ')" title="' + _rrDupEsc(W.fineTip) + '" style="' + small + 'border:1px solid var(--border);background:transparent;color:var(--text-dim)">' + _rrDupEsc(W.fine) + '</button>' +
      '</div></div>';
  });
  out.innerHTML = html;
}
function rrDupColPick(key) {
  if (!rrDupColChoose(key)) return;
  rrDupBtnsRender();
  rrDupColRun(false);
}
function _rrDupColCanWrite() {
  var W = RR_DUP_COLUMN;
  if (_rrDupColBusy) { if (typeof showToast === 'function') showToast(W.busy, 2500); return false; }
  // offline (no network, or the app started offline): a write would only be queued, so none is started
  var _off = (typeof _rrOfflineNow === 'function') ? _rrOfflineNow() : (typeof navigator !== 'undefined' && navigator.onLine === false);
  if (_off) { if (typeof showToast === 'function') showToast(W.offline, 3500, true); return false; }
  return true;
}
async function rrDupColLink(gi) {
  var W = RR_DUP_COLUMN, L = _rrDupColLast, g = L && L.groups[gi];
  if (!g || !_rrDupColCanWrite()) return;
  _rrDupColBusy = true;   // before the question, so a second press cannot ask twice
  var bad = 0, linked = 0, ok = false, refusedFirst = false;
  try {
    var sets = {};
    g.units.forEach(function (u) { if (/^(SET|OWN)-/i.test(u.gid)) sets[u.gid] = true; });
    var setIds = Object.keys(sets);
    if (setIds.length > 1) { if (typeof showToast === 'function') showToast(W.linkTwoSets, 5000, true); return; }
    var lines = g.units.map(function (u) {
      return '• ' + _rrDupEsc(u.keys.map(function (k) { return _rrDupColCopyWords(state.personalData[k]); }).join(' + '));
    }).join('\n');
    ok = await appConfirm(W.linkAsk(g.units.length, _rrDupEsc(g.shown)) + '\n\n' + lines, { title: _rrDupEsc(W.linkTitle), ok: _rrDupEsc(W.linkOk), cancel: _rrDupEsc(W.pickCancel) });
    if (!ok) return;
    var lead = state.personalData[g.units[0].keys[0]] || {};
    var target = setIds[0] || ((g.units.filter(function (u) { return u.gid; })[0] || {}).gid) ||
      ('GRP-' + String(lead.itemNum || 'set').replace(/[^A-Za-z0-9-]/g, '-') + '-' + Date.now());
    var todo = g.units.filter(function (u) { return u.gid !== target; });
    var words = L.label + ' ' + g.shown;
    // Every entry is asked FIRST (the door's own refusals, nothing written), so a
    // refusal links nothing rather than half of them. The door says why itself.
    for (var c = 0; c < todo.length; c++) {
      var rc = null;
      try { rc = await rrLinkOwnedToGroup(todo[c].keys[0], target, { target: words, checkOnly: true }); } catch (e) { rc = null; }
      if (!rc || !rc.ok) { refusedFirst = true; return; }
    }
    for (var i = 0; i < todo.length; i++) {
      var r = null;
      try { r = await rrLinkOwnedToGroup(todo[i].keys[0], target, { target: words }); } catch (e) { r = null; }
      if (r && r.ok) linked++; else bad++;
    }
  } finally {
    _rrDupColBusy = false;
  }
  if (!ok) return;
  if (refusedFirst) { if (typeof showToast === 'function') setTimeout(function () { showToast(W.linkNone, 3000, true); }, 4600); return; }
  if (typeof showToast === 'function') showToast(bad ? W.linkPart(linked, linked + bad) : W.linkDone, bad ? 6000 : 4000, !!bad);
  rrDupColRun(false);
}
async function rrDupColChange(gi, ui) {
  var W = RR_DUP_COLUMN, L = _rrDupColLast, g = L && L.groups[gi], u = g && g.units[ui];
  if (!u || !_rrDupColCanWrite()) return;
  var pd0 = state.personalData[u.keys[0]];
  if (!pd0) return;
  _rrDupColBusy = true;
  var changed = 0, left = 0, val = null, stop = false;
  try {
    val = await appPrompt(W.changeAsk(_rrDupEsc(pd0.itemNum || ''), _rrDupEsc(L.label)), String(pd0[L.colKey] == null ? '' : pd0[L.colKey]).replace(/^'+/, ''),
      { title: _rrDupEsc(W.changeTitle(L.label)), ok: _rrDupEsc(W.changeOk), cancel: _rrDupEsc(W.pickCancel) });
    if (val == null) { stop = true; return; }
    val = String(val).trim();
    var nv = rrDupColNorm(val);
    if (nv === g.norm) { stop = true; if (typeof showToast === 'function') showToast(W.changeSame, 3000); return; }
    if (nv) {
      var mine = {}; u.keys.forEach(function (k) { mine[k] = true; });
      var taken = Object.keys(state.personalData).some(function (k) {
        var p = state.personalData[k];
        return !mine[k] && p && p.owned && rrDupColNorm(p[L.colKey]) === nv;
      });
      if (taken) { stop = true; if (typeof showToast === 'function') showToast(W.changeTaken(val), 5000, true); return; }
    }
    for (var i = 0; i < u.keys.length; i++) {
      var pd = state.personalData[u.keys[i]];
      // still the old number on this device? (an edit since the list was drawn wins)
      if (!pd || rrDupColNorm(pd[L.colKey]) !== g.norm) { left++; continue; }
      var wrote = false;
      try { wrote = await rrPersonalWriteOneField(pd, L.colKey, val); } catch (e) { console.warn('[dupcol] write failed:', e); wrote = false; }
      if (wrote) { pd[L.colKey] = val; changed++; } else { left++; }
    }
  } finally {
    _rrDupColBusy = false;
  }
  if (stop) return;
  if (typeof showToast === 'function') showToast(!left ? W.changeDone(val) : (changed ? W.changePart(changed, changed + left, val) : W.changeLeft), left ? 6000 : 4000, !!left);
  rrDupColRun(false);
}
function rrDupColFine(gi) {
  var W = RR_DUP_COLUMN, L = _rrDupColLast, g = L && L.groups[gi];
  if (!g) return;
  rrDupColFineAdd(L.colKey, g.norm);
  if (typeof showToast === 'function') showToast(W.fineDone(g.shown), 3500);
  rrDupColRun(false);
}
if (typeof window !== 'undefined') {
  window.rrDupBtnsRender = rrDupBtnsRender; window.rrDupInfoToggle = rrDupInfoToggle;
  window.rrDupColRun = rrDupColRun; window.rrDupColPick = rrDupColPick;
  window.rrDupColLink = rrDupColLink; window.rrDupColChange = rrDupColChange; window.rrDupColFine = rrDupColFine;
}

function runDuplicateChecker() {
  var out = document.getElementById('duplicate-checker-results');
  if (!out) return;
  out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Scanning…</div>';

  if (!state.personalData || !Object.keys(state.personalData).length) {
    out.innerHTML = '<div style="padding:0.75rem;background:rgba(240,80,8,0.08);border:1px solid rgba(240,80,8,0.25);border-radius:8px;color:var(--t-accent);font-size:0.85rem">Collection data not loaded yet — try again in a moment.</div>';
    return;
  }

  // 2026-11-30 (alreadyown — Paul Harris): copies are grouped by THE one
  // "already own" rule (rrOwnSame, wizard-pdlookup.js), the same rule the Add
  // screen's "You have this item" box uses:
  //   · same item number family, same variation, and no known difference in
  //     maker, era or road number (it grouped by "itemNum|variation" text alone,
  //     so a Lionel 2343 and an MTH 2343 were reported as duplicates); or
  //   · same Road Name + Road Number (hand-typed cars — never compared before).
  // Each group says why. Kept from before: copies on the For Sale list are not
  // counted (v0.9.2016), and each row carries its REAL store key (v0.9.919).
  // Track and switches are not reported — owning many is the point ("How many?").
  var idx = rrOwnIndexBuild();
  var onSale = idx.onSale;
  var _trackBucket = (typeof RR_HOW_MANY !== 'undefined' && RR_HOW_MANY.bucket) || '';
  var entries = idx.all.filter(function (e) {
    if (!_trackBucket || typeof getTypeBucket !== 'function') return true;
    try { return getTypeBucket(e.pd) !== _trackBucket; } catch (eB) { return true; }
  });
  // review 2026-11-30: the rule is not transitive — a copy with no maker
  // "matches" a Lionel 2338 AND an MTH 2338, which do not match each other — so
  // a copy joins a group only when it is the same thing as EVERY copy already in
  // it. Copies that know the most (maker, era) go first, so a blank copy joins
  // the first group it fits instead of bridging two.
  function same(x, y) {
    var w = rrOwnSame(x.rec, y.rec);
    if (w === 'road') return 'road';
    if (w === 'number' && x.rec.variation === y.rec.variation) return 'number';
    return '';
  }
  var inSet = {}, near = {};
  entries.forEach(function (e) { inSet[e.key] = true; near[e.key] = []; });
  function link(list) {
    list = list.filter(function (e) { return inSet[e.key]; });
    for (var i = 0; i < list.length; i++) for (var j = i + 1; j < list.length; j++) {
      near[list[i].key].push(list[j]); near[list[j].key].push(list[i]);
    }
  }
  Object.keys(idx.byNum).forEach(function (k) { link(idx.byNum[k]); });
  Object.keys(idx.byRoad).forEach(function (k) { link(idx.byRoad[k]); });
  var known = function (e) { return (e.rec.maker ? 2 : 0) + (e.rec.era ? 1 : 0); };
  var groupOf = {}, groupsList = [];
  function fits(e, g) {
    var whys = [];
    var all = g.members.every(function (m) { var w = same(e, m); if (w) whys.push(w); return !!w; });
    return all ? whys : null;
  }
  function addTo(g, e, whys) { g.members.push(e); groupOf[e.key] = g; whys.forEach(function (w) { g.why[w] = true; }); }
  function place(e, blankPass) {
    var gs = [], seen = {};
    near[e.key].forEach(function (o) { var g = groupOf[o.key]; if (g && !seen[g.id]) { seen[g.id] = true; gs.push(g); } });
    var ok = gs.map(function (g) { return { g: g, w: fits(e, g) }; }).filter(function (x) { return x.w; });
    // a copy that cannot tell (no maker, no era) joins only when ONE group fits —
    // never the bridge between a Lionel and an MTH group
    if (ok.length === 1 || (ok.length > 1 && !blankPass)) { addTo(ok[0].g, e, ok[0].w); return; }
    if (ok.length > 1) return;
    var mate = near[e.key].filter(function (o) { return !groupOf[o.key] && (blankPass || known(o) > 0) && same(e, o); })[0];
    if (!mate) return;
    var g = { id: groupsList.length + 1, members: [], why: {} };
    groupsList.push(g);
    addTo(g, mate, []); addTo(g, e, [same(e, mate)]);
  }
  var withNear = entries.filter(function (e) { return near[e.key].length; });
  withNear.filter(function (e) { return known(e) > 0; }).forEach(function (e) { if (!groupOf[e.key]) place(e, false); });
  withNear.filter(function (e) { return known(e) === 0; }).forEach(function (e) { if (!groupOf[e.key]) place(e, true); });
  var groups = {};
  groupsList.forEach(function (g) {
    // the list shows the copies in collection order, as before
    var ms = entries.filter(function (e) { return groupOf[e.key] === g; });
    var first = ms[0].pd;
    groups[g.id] = { itemNum: first.itemNum, variation: first.variation, why: Object.keys(g.why),
      copies: ms.map(function (e) { return { storeKey: e.key, pd: e.pd }; }),
      road: [String(first.roadName || '').trim(), String(first.roadNumber || '').replace(/^'+/, '').trim()].filter(Boolean).join(' ') };
  });

  // Keep only groups with 2+ copies
  var dupes = Object.values(groups).filter(function(g) { return g.copies.length > 1; });

  var saleNote = onSale ? '<div class="rr-dupe-salenote" style="font-size:0.78rem;color:var(--text-dim);margin-top:0.5rem">' +
    onSale + ' cop' + (onSale === 1 ? 'y' : 'ies') + ' on your For Sale list ' + (onSale === 1 ? 'isn’t' : 'aren’t') + ' counted.</div>' : '';

  if (!dupes.length) {
    out.innerHTML = '<div style="padding:0.75rem;background:rgba(46,204,113,0.08);border:1px solid rgba(46,204,113,0.25);border-radius:8px;color:#4dc880;font-size:0.85rem">✓ No duplicates found — every item in your collection is unique!</div>' + saleNote;
    return;
  }

  // Sort by item number
  dupes.sort(function(a, b) {
    var na = parseFloat(a.itemNum) || 0, nb = parseFloat(b.itemNum) || 0;
    if (na !== nb) return na - nb;
    return (a.itemNum || '').localeCompare(b.itemNum || '');
  });

  var html = '<div style="font-size:0.82rem;color:var(--text-dim);margin-bottom:0.75rem">' +
    dupes.length + ' item' + (dupes.length > 1 ? 's' : '') + ' with duplicates:' + saleNote + '</div>';

  dupes.forEach(function(g) {
    // 2026-11-30 (alreadyown): the group's own words, never a number-only
    // catalog lookup (that named an MTH 2343 with Lionel's road).
    var _g0 = g.copies[0].pd || {};
    var roadName = g.road || _g0.itemType || '';
    var _D = (typeof RR_DUPLICATE !== 'undefined' && RR_DUPLICATE.own) || {};
    var _whyTxt = g.why.map(function (w) { return w === 'road' ? (_D.whyRoad || 'same road name and number') : (_D.whyNumber || 'same catalog item'); }).join(' \u00b7 ');
    var varLabel = g.variation ? ' <span style="font-size:0.75rem;color:var(--text-dim);background:var(--surface2);padding:1px 5px;border-radius:4px">' + rrEsc(String(g.variation)) + '</span>' : '';

    html += '<div class="tools-result-row" style="flex-direction:column;align-items:flex-start;gap:0.5rem">' +
      '<div style="font-size:0.88rem;color:var(--text);display:flex;align-items:center;gap:0.5rem">' +
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#d4a843" stroke-width="2" style="flex-shrink:0"><rect x="2" y="2" width="13" height="13" rx="2"/><rect x="9" y="9" width="13" height="13" rx="2"/></svg>' +
        '<strong>' + rrEsc(String(g.itemNum || g.road || '')) + '</strong>' + varLabel +
        (roadName && roadName !== (g.itemNum || g.road) ? '<span style="color:var(--text-dim);font-size:0.8rem">· ' + rrEsc(roadName) + '</span>' : '') +
        (_whyTxt ? '<span class="rr-dupe-why" style="color:var(--text-dim);font-size:0.72rem;font-style:italic">' + rrEsc(_whyTxt) + '</span>' : '') +
        '<span style="font-size:0.75rem;color:var(--t-gold);border:1px solid rgba(212,168,67,0.4);border-radius:4px;padding:0.1rem 0.4rem;flex-shrink:0">' + g.copies.length + ' copies</span>' +
      '</div>';

    // 2026-11-30 (alreadyown): no number-only catalog lookup for the group —
    // each copy finds its own row through findMaster below; a copy with none
    // (hand-typed) hands -1 on, and the For Sale step reads the copy itself.
    var masterIdx = -1;

    // Column header row
    // v0.9.2016 ([stated] Brad: "add to sales list goes beyound the box"):
    // the header and every copy share ONE column list, DUPE_COLS, and the
    // buttons sit on their own line under each copy — a row of fixed columns
    // plus two buttons that cannot shrink was wider than the half-width card.
    // minmax(0,1fr) lets Grouped? use the room left and wrap only when there
    // is none (a phone), never push past the card.
    html += '<div class="rr-dupe-head" style="display:grid;grid-template-columns:' + DUPE_COLS + ';gap:0.4rem;padding:0.25rem 0.5rem;font-size:0.67rem;font-weight:700;letter-spacing:0.07em;text-transform:uppercase;color:var(--text-dim);border-bottom:1px solid var(--border);margin-top:0.25rem;width:100%;box-sizing:border-box">' +
      '<span>#</span>' +
      '<span>Inv #</span>' +
      '<span>Condition</span>' +
      '<span>Price Paid</span>' +
      '<span>Grouped?</span>' +
    '</div>';

    g.copies.forEach(function(copy, i) {
      var pd = copy.pd;
      var invId    = pd.inventoryId ? rrEsc(String(pd.inventoryId)) : '—';
      var condStr  = pd.condition ? pd.condition + '/10' : '—';
      var condColor = pd.condition ? (pd.condition >= 8 ? '#2ecc71' : pd.condition >= 5 ? '#d4a843' : '#e74c3c') : 'var(--text-dim)';
      var price    = pd.priceItem ? _currencySymbol() + parseFloat(pd.priceItem).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2}) : '—';
      var isQE     = pd.quickEntry ? ' <span style="font-size:0.65rem;background:#2ecc71;color:#fff;border-radius:3px;padding:1px 4px;margin-left:3px">⚡QE</span>' : '';
      var hasBox   = pd.hasBox === 'Yes' ? ' <span style="font-size:0.65rem;color:var(--text-dim)">📦</span>' : '';

      // Grouped info — look up groupId in personalData to find partner
      var groupedStr = '—';
      if (pd.groupId) {
        var partners = Object.values(state.personalData).filter(function(p) {
          return p.groupId === pd.groupId && p.itemNum !== pd.itemNum;
        });
        if (partners.length > 0) {
          groupedStr = rrEsc(partners.map(function(p){ return p.itemNum; }).join(', '));
        } else if (pd.matchedTo) {
          groupedStr = rrEsc(String(pd.matchedTo));
        } else {
          groupedStr = '<span style="color:var(--text-dim)">Yes</span>';
        }
      } else if (pd.matchedTo) {
        groupedStr = rrEsc(String(pd.matchedTo));
      }

      // v0.9.919: pass the real store key so listForSaleFromCollection finds
      // this exact copy (pre-fills condition/price and links the listing).
      var pdKey = copy.storeKey;

      // v0.9.1310 (Brad): "the 205 rows don't go to details but the others
      // do. Also, when you hit details, and hit back, it goes to collection
      // tools, not the duplicate checker." The row used a shared number-only
      // masterIdx (variation-blind; -1 when the spelling differs — the 205s)
      // for EVERY copy. Each row now opens ITS copy through
      // _openOwnedByInvId — the same variation-aware, manual-safe resolver
      // the Dashboard and For Sale pages use — keyed by the copy's own store
      // key, with a visible Details button. _toolsRerun makes Back land on
      // the checker with results re-scanned, not a bare tools page.
      var _dOpen = 'window._detailReturn=&apos;tools&apos;;window._toolsRerun=&apos;dupes&apos;;_openOwnedByInvId(&apos;' + String(pdKey).replace(/'/g, '') + '&apos;)';
      // The For Sale hand-off resolves THIS copy's master row too — the same
      // number-only shared index would have crossed variations for it.
      var _cIdx = masterIdx;
      try {
        var _cm = (typeof findMaster === 'function') ? findMaster(pd.itemNum, pd.variation, pd) : null;
        if (_cm) { var _ci = state.masterData.indexOf(_cm); if (_ci >= 0) _cIdx = _ci; }
      } catch (eCi) {}

      html += '<div class="rr-dupe-copy" style="padding:0.35rem 0.5rem;background:var(--surface);border-radius:7px;width:100%;box-sizing:border-box;cursor:pointer;margin-top:0.2rem" onclick="' + _dOpen + '" title="View this copy">' +
        '<div style="display:grid;grid-template-columns:' + DUPE_COLS + ';gap:0.4rem;align-items:center">' +
        '<span style="font-size:0.75rem;color:var(--text-dim);font-weight:600">' + (i + 1) + '</span>' +
        '<span style="font-family:var(--font-mono);font-size:0.78rem;color:var(--text-mid)">' + invId + '</span>' +
        '<span style="font-size:0.8rem;font-weight:700;color:' + condColor + '">' + condStr + hasBox + isQE + '</span>' +
        '<span style="font-size:0.78rem;color:var(--text-mid)">' + price + '</span>' +
        '<span class="rr-dupe-grouped" style="font-size:0.75rem;color:var(--accent2);font-family:var(--font-mono);min-width:0;overflow-wrap:anywhere">' + groupedStr + '</span>' +
        '</div>' +
        '<span class="rr-dupe-acts" style="display:flex;flex-wrap:wrap;justify-content:flex-end;gap:0.35rem;margin-top:0.3rem">' +
        '<button onclick="event.stopPropagation();' + _dOpen + '" ' +
          'style="padding:0.2rem 0.5rem;border-radius:5px;font-size:0.7rem;cursor:pointer;border:1px solid #2980b9;background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 10%, var(--bg-card));color:var(--t-link);font-family:var(--font-body);font-weight:600;white-space:nowrap" ' +
          'title="Open this copy’s detail page">Details</button>' +
        // v0.9.2016 ([stated] Brad: "it should update the list and show that
        // item is no longer there"): the same return flag as Details — the
        // wizard closes back onto Collection Tools, which re-scans.
        '<button onclick="event.stopPropagation();window._toolsRerun=&apos;dupes&apos;;listForSaleFromCollection(' + _cIdx + ',&apos;' + pdKey + '&apos;)" ' +
          'style="padding:0.2rem 0.5rem;border-radius:5px;font-size:0.7rem;cursor:pointer;border:1px solid #e67e22;background:var(--bg-card);background:color-mix(in srgb, rgb(230,126,34) 10%, var(--bg-card));color:var(--t-orange);font-family:var(--font-body);font-weight:600;white-space:nowrap" ' +
          'title="Add this copy to your For Sale list">🏷️ Add to For Sale List</button>' +
        '</span>' +
      '</div>';
    });

    html += '</div>';
  });

  out.innerHTML = html;
}

async function runCompanionSuggester() {
  var out = document.getElementById('companion-suggester-results');
  if (!out) return;
  out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Scanning…</div>';

  // Companion Suggester is Lionel postwar only. Make sure the postwar companion
  // list is loaded even in "all eras" mode (mirrors the Set Builder).
  if (!state.companionData || !state.companionData.length) {
    try {
      var _cc = localStorage.getItem('lv_companion_cache_pw');
      if (_cc) { var _ca = JSON.parse(_cc); if (Array.isArray(_ca) && _ca.length) state.companionData = _ca; }
    } catch (e) {}
  }
  if (!state.companionData || !state.companionData.length) {
    out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Loading Lionel postwar companion data…</div>';
    try {
      var _ctab = (typeof SHEET_TABS !== 'undefined' && SHEET_TABS.companions) ? SHEET_TABS.companions : 'Lionel PW - Companions';
      var _cr = await sheetsGet(state.masterSheetId, _ctab + '!A2:E');
      if (_cr && _cr.values && typeof parseCompanionRows === 'function') parseCompanionRows(_cr.values);
    } catch (e) {}
  }
  if (!state.companionData || !state.companionData.length) {
    out.innerHTML = '<div style="padding:0.75rem;background:rgba(240,80,8,0.08);border:1px solid rgba(240,80,8,0.25);border-radius:8px;color:var(--t-accent);font-size:0.85rem">Could not load Lionel postwar companion data. Tap Sync, then Scan again.</div>';
    return;
  }

  var norm = function(n) { return (n || '').toString().trim().toUpperCase(); };
  // v0.9.756 (Brad audit): CONVENTION BRIDGE. The Companions tab speaks
  // catalog (bare engine "217", B unit "217C", dummy "213T"); personal rows
  // speak app ("217-P", "204-D"). Raw compares produced BOTH false positives
  // (217C "missing" the A unit owned as 217-P) and false negatives (owning
  // only 2245-P never surfaced the missing 2245C — bare anchor "2245" never
  // matched). Canon: strip the dash, T≡D (catalog dummy letter vs app's).
  function _ccCanon(n) {
    n = norm(n);
    var m = n.match(/^(.+?\d)[-]?([PDTC])$/);
    if (!m) return { key: n, base: n, unit: '' };
    var u = m[2] === 'T' ? 'D' : m[2];
    return { key: m[1] + u, base: m[1], unit: u };
  }
  var ownedExact = new Set(), ownedPoweredBases = new Set();
  Object.values(state.personalData).forEach(function(pd) {
    if (!pd.owned) return;
    var c = _ccCanon(pd.itemNum);
    ownedExact.add(c.key);
    if (c.unit === '' || c.unit === 'P') ownedPoweredBases.add(c.base);
  });
  function _ccOwned(n) {
    var c = _ccCanon(n);
    if (c.unit === 'P') return ownedExact.has(c.key) || ownedExact.has(c.base);
    if (c.unit) return ownedExact.has(c.key);
    return ownedExact.has(c.key) || ownedPoweredBases.has(c.key);   // bare engine anchor = any powered/plain form
  }
  var wantedKeys = new Set(
    Object.keys(state.wantData).map(function(k) { return _ccCanon(k.split('|')[0]).key; })
  );

  // ══ v0.9.1308 (Brad's 224): a catalog number is a MODEL, not an identity ══
  // "i also don't have the navy alco at all, but i have a 224 steam engine so
  //  i think there is an issue with that." The Companions row anchors the U.S.
  // Navy ALCO 224; Brad's STEAM 224 satisfied a number-only ownership check
  // and got told it needs the Alco's B unit. The owned copy's own master row
  // knows what it is — resolve it (variation included) and classify.
  function _ccFamily(m) {
    if (!m) return '';
    var t = norm((m.itemType || '') + ' ' + (m.subType || '') + ' ' + (m.description || ''));
    if (/TENDER/.test(t)) return 'tender';
    if (/STEAM|TURBINE|\b[024]-[468]-[024]\b/.test(t)) return 'steam';
    if (/ALCO|DIESEL|EMD|F-?3\b|F-?7\b|GP-?\d|NW-?2|ELECTRIC|GG-?1|B UNIT|A UNIT|TRAINMASTER|RAIL DIESEL|BUDD/.test(t)) return 'diesel';
    return '';
  }
  function _ccMasterOf(pd) {
    try {
      if (typeof findMaster === 'function') { var m = findMaster(pd.itemNum, pd.variation, pd); if (m) return m; }
    } catch (e) {}
    return (state.masterData || []).find(function (m) { return norm(m.itemNum) === norm(pd.itemNum); }) || null;
  }
  // What family must the OWNED anchor be, for this suggestion to make sense?
  // Only a positive CONFLICT blocks — an unknown family never manufactures
  // certainty either way.
  function _ccConflicts(ownedFamily, missingType) {
    var r = norm(missingType || '');
    if (r === 'B UNIT' || r === 'A UNIT') return ownedFamily === 'steam' || ownedFamily === 'tender';
    if (r === 'TENDER' || r === 'ENGINE') return ownedFamily === 'diesel';
    return false;   // AA-scan suffixed items carry their own evidence
  }
  // ══ v0.9.1314 (Brad, seeing the 218 upsell): "don't ever suggest a
  // companion for an item that is grouped with another item, its okay if
  // they are combined with a box." An item already linked to another ITEM
  // (groupId partner, or a matchedTo pairing) is settled — it never anchors
  // a suggestion, not even an optional one. A partner that is a BOX
  // (-BOX / -MBOX) does not count as "another item".
  function _ccItemGrouped(pd) {
    if (pd.matchedTo && String(pd.matchedTo).trim()) return true;
    if (!pd.groupId) return false;
    return Object.values(state.personalData).some(function (p) {
      return p !== pd && p.owned && p.groupId === pd.groupId
        && !/-M?BOX$/i.test(String(p.itemNum || '').trim());
    });
  }

  // Owned copies of an anchor number that are COMPATIBLE with the suggestion,
  // each with its resolved master for the "you have a …" display.
  function _ccOwnedTriggers(anchorNum, missingType) {
    var aCanon = _ccCanon(anchorNum);
    var trigs = [];
    Object.values(state.personalData).forEach(function (pd) {
      if (!pd.owned) return;
      var c = _ccCanon(pd.itemNum);
      var matches = (aCanon.unit === 'P')
        ? (c.key === aCanon.key || c.key === aCanon.base)
        : aCanon.unit ? (c.key === aCanon.key)
        : (c.key === aCanon.key || (c.base === aCanon.base && (c.unit === 'P' || c.unit === '')));
      if (!matches) return;
      if (_ccItemGrouped(pd)) return;                        // v0.9.1314: settled pairs stay silent
      var m = _ccMasterOf(pd);
      if (_ccConflicts(_ccFamily(m), missingType)) return;   // steam 224 ≠ Alco 224
      trigs.push({ pd: pd, master: m });
    });
    return trigs;
  }
  // Does an owned item GROUPED/MATCHED to the anchor already fill the role?
  // Role is judged STRUCTURALLY from the partner's own number/type — the old
  // roleMap only knew catalog spellings, so "217-P" never matched a role.
  function _ccFillsRole(p, role) {
    var c = _ccCanon(p.itemNum);
    role = norm(role);
    if (role === 'TENDER') return (typeof isTender === 'function' && isTender(p.itemNum)) || /TENDER/.test(norm(p.itemType || ''));
    if (role === 'B UNIT') return c.unit === 'C';
    if (/DUMMY/.test(role)) return c.unit === 'D';
    if (role === 'A UNIT' || role === 'ENGINE' || role === 'POWERED A UNIT') return c.unit === 'P' || c.unit === '';
    return false;
  }
  function _hasGroupedCompanion(anchorKey, role) {
    var aCanon = _ccCanon(anchorKey);
    var anchors = Object.values(state.personalData).filter(function(pd){
      if (!pd.owned) return false;
      var c = _ccCanon(pd.itemNum);
      if (c.key === aCanon.key) return true;
      return !aCanon.unit && c.base === aCanon.base && (c.unit === 'P' || c.unit === '');   // bare anchor owned as -P
    });
    return anchors.some(function(a){
      return Object.values(state.personalData).some(function(p){
        if (!p.owned || p.inventoryId === a.inventoryId) return false;
        var linked = (a.groupId && p.groupId && a.groupId === p.groupId)
                  || (a.matchedTo && _ccCanon(p.itemNum).key === _ccCanon(a.matchedTo).key)
                  || (p.matchedTo && _ccCanon(p.matchedTo).key === aCanon.key);
        if (!linked) return false;
        return _ccFillsRole(p, role);
      });
    });
  }

  // ══ v0.9.1723 (Brad, 2026-09-12) — TWO FEATURES, TWO DIFFERENT BOOKS ══
  // "the companion checker is not see the 665 engine in my collection to match
  //  it with the 2046w. but if i add a new 2046w tender it wants to add it to
  //  the 665."
  // He was looking at one app disagreeing with itself. This tool read the
  // Companions tab ALONE — 160 rows, which know 7 engines for the 2046W and
  // none of them the 665. The wizard reads state.partnerMap, which app.js
  // builds from Companions AND Sets AND the master itself — 12 engines for the
  // 2046W, the 665 among them. So the tool could not see a partner he already
  // owned, and told him seven engines were missing.
  // The partner map is the wider book and the one the rest of the app already
  // trusts, so the OWNERSHIP question is asked there. Note what is NOT changed:
  // suggestions still come from the Companions tab. The map is used only to
  // answer "do you already have one?", so this can only ever make the tool
  // quieter, never noisier.
  function _ccPartnerNums(anchorNum) {
    var out = [];
    try { (getMatchingLocos(anchorNum)   || []).forEach(function (x) { out.push(x); }); } catch (e) {}
    try { (getMatchingTenders(anchorNum) || []).forEach(function (x) { out.push(x); }); } catch (e) {}
    try { var sp = getSetPartner(anchorNum); if (sp) out.push(sp); } catch (e) {}
    return out;
  }
  // An owned item that fills this role for the anchor and is not yet joined to
  // it. That is the whole of Brad's case: he owns the 665, it is simply not
  // linked to the 2046W. Finding it turns seven wrong "you don't have it"
  // lines into one offer worth acting on.
  function _ccOwnedUnlinkedMate(anchorNum, role) {
    var aCanon = _ccCanon(anchorNum);
    var mates = _ccPartnerNums(anchorNum).map(function (n) { return _ccCanon(n).key; });
    if (!mates.length) return null;
    var found = null;
    Object.values(state.personalData).forEach(function (p) {
      if (found || !p.owned) return;
      var c = _ccCanon(p.itemNum);
      if (c.key === aCanon.key) return;                        // the anchor itself
      if (mates.indexOf(c.key) < 0 && mates.indexOf(c.base) < 0) return;
      if (!_ccFillsRole(p, role)) return;                      // a tender cannot be the engine
      if (_ccItemGrouped(p)) return;                           // already spoken for elsewhere
      found = p;
    });
    return found;
  }

  // suggestMap: keyed by the owned item number, groups missing companions
  var suggestMap = {};

  function addSuggestion(ownedNum, missingNum, missingType) {
    var ownedKey = norm(ownedNum);
    var missingKey = norm(missingNum);

    if (!_ccOwned(ownedNum)) return;  // don't own the anchor item (bridge: 217 anchors match an owned 217-P)

    // v0.9.1308: the owned copy must BE the kind of thing this pairing is
    // about — a steam 224 cannot anchor the Navy Alco's B unit. If no owned
    // copy is compatible, there is no suggestion; the first compatible copy
    // becomes the named trigger ("You have a …").
    var _trigs = _ccOwnedTriggers(ownedNum, missingType);
    if (!_trigs.length) return;
    var _trig = _trigs[0];

    // For same-item-number pairs, check B unit ownership specifically
    if (ownedKey === missingKey) {
      var ownsBUnit = Object.values(state.personalData).some(function(pd) {
        if (!pd.owned) return false;
        if (norm(pd.itemNum) !== missingKey) return false;
        var m = state.masterData && state.masterData.find(function(m) {
          return norm(m.itemNum) === norm(pd.itemNum) && m.unit === 'B';
        });
        return !!m;
      });
      if (ownsBUnit) return;  // already own the B unit
    } else {
      if (_ccOwned(missingNum)) return;  // already own the companion (dash/T-D insensitive)
    }

    // Already grouped/matched with an owned partner that fills this role -> not missing.
    if (_hasGroupedCompanion(ownedKey, missingType)) return;

    // v0.9.1723: he already owns something that fills this role — it is only
    // unlinked. Nothing is missing, so no suggestion is pushed; the anchor
    // carries a link offer instead, and every later pairing for the same role
    // hits this same return. Seven lines become one.
    var _mate = _ccOwnedUnlinkedMate(ownedNum, missingType);
    if (_mate) {
      if (!suggestMap[ownedKey]) suggestMap[ownedKey] = { ownedNum: ownedNum, suggestions: [], trig: _trig };
      var _offers = suggestMap[ownedKey].linkOffers || (suggestMap[ownedKey].linkOffers = []);
      var _dup = _offers.some(function (o) { return o.pd === _mate; });
      if (!_dup) _offers.push({ pd: _mate, role: missingType, master: _ccMasterOf(_mate) });
      return;
    }

    // v0.9.1308 (Brad's 218): "i have the 218-p paired with a 218-d unit. so
    // i shouldn't need a companion for that." Greenberg lists 218 as sold BOTH
    // ways — AA and AB. To an owner of the complete AA pair, the B unit is not
    // a gap, it is the OTHER configuration: shown, but labelled an optional
    // extra, never "missing".
    var _aaUpsell = norm(missingType) === 'B UNIT'
      && ownedExact.has(_ccCanon(ownedNum).base + 'D')
      && ownedPoweredBases.has(_ccCanon(ownedNum).base);

    if (!suggestMap[ownedKey]) suggestMap[ownedKey] = { ownedNum: ownedNum, suggestions: [], trig: _trig };
    suggestMap[ownedKey].suggestions.push({
      companionNum:  missingNum,
      companionType: missingType,
      alreadyWanted: wantedKeys.has(_ccCanon(missingNum).key),
      upsell: _aaUpsell,
      trigNum: _trig.pd.itemNum,
    });
  }

  state.companionData.forEach(function(c) {
    // Forward: own engine/A unit → suggest tender or B unit
    addSuggestion(c.engineNum, c.companionNum, c.companionType);

    // Reverse: own tender → suggest engine; own B unit → suggest A unit
    var reverseType = c.companionType === 'B Unit' ? 'A Unit' : 'Engine';
    addSuggestion(c.companionNum, c.engineNum, reverseType);
  });

  // AA-unit scan: powered (-P) and dummy (-D) A units are stored with suffixes
  // in personal data. If you own one, suggest the other.
  // v0.9.756: dummy suggestions are GATED on evidence a dummy EXISTS — the
  // blind P→D scan invented phantom products (520-D for a boxcab electric,
  // 217-D for an AB-only pair). Evidence: a Companions dummy row, a master
  // T/D row, or a dummy anywhere in this collection. Powered suggestions
  // stay ungated (the powered unit always existed).
  var dummyBases = new Set();
  state.companionData.forEach(function(c) {
    if (/dummy/i.test(c.companionType || '')) { dummyBases.add(_ccCanon(c.companionNum).base); dummyBases.add(_ccCanon(c.engineNum).base); }
  });
  Object.values(state.personalData).forEach(function(pd) { var c = _ccCanon(pd.itemNum); if (c.unit === 'D') dummyBases.add(c.base); });
  (state.masterData || []).forEach(function(m) {
    var c = _ccCanon(m.itemNum); var u = norm(m.unit || '');
    if (c.unit === 'D' || u === 'T' || u === 'D') dummyBases.add(c.base);
  });
  Object.values(state.personalData).forEach(function(pd) {
    if (!pd.owned) return;
    var num = (pd.itemNum || '').trim();
    if (num.endsWith('-P')) {
      if (!dummyBases.has(_ccCanon(num).base)) return;   // no evidence a dummy exists — don't invent one
      addSuggestion(num, num.slice(0, -2) + '-D', 'Dummy A Unit');
    } else if (num.endsWith('-D')) {
      addSuggestion(num, num.slice(0, -2) + '-P', 'Powered A Unit');
    }
  });

  // v0.9.1723: an anchor whose only outcome is a link offer still has
  // something to say, so it must survive this filter.
  var items = Object.values(suggestMap).filter(function(e) {
    return e.suggestions.length > 0 || (e.linkOffers && e.linkOffers.length > 0);
  });

  if (!items.length) {
    out.innerHTML = '<div style="padding:0.75rem;background:rgba(46,204,113,0.08);border:1px solid rgba(46,204,113,0.25);border-radius:8px;color:#4dc880;font-size:0.85rem">✓ All items in your collection have their companions — nothing missing!</div>';
    return;
  }

  // Sort by item number
  items.sort(function(a, b) {
    var na = parseFloat(a.ownedNum) || 0, nb = parseFloat(b.ownedNum) || 0;
    if (na !== nb) return na - nb;
    return (a.ownedNum || '').localeCompare(b.ownedNum || '');
  });

  var html = '<div style="font-size:0.82rem;color:var(--text-dim);margin-bottom:0.75rem">' + items.length + ' item' + (items.length > 1 ? 's' : '') + ' with companion suggestions:</div>';

  items.forEach(function(e, idx) {
    // v0.9.1308: the header names the owned TRIGGER from its own resolved
    // master row — the old number-only first-find would have captioned
    // Brad's steam 224 with the Navy Alco's road name (the very collision
    // this build fixes).
    var _tm = e.trig && e.trig.master;
    var _tBits = [];
    if (_tm && e.trig.pd) _tm = rrOwnShown(_tm, e.trig.pd);   // ownwords
    if (_tm && _tm.roadName) _tBits.push(_tm.roadName);
    if (_tm && _tm.itemType) _tBits.push(_tm.itemType);
    var itemLabel = 'You have a <strong>' + rrEsc(e.trig ? e.trig.pd.itemNum : e.ownedNum) + '</strong>'
      + (_tBits.length ? ' <span style="color:var(--text-dim);font-size:0.8rem">· ' + rrEsc(_tBits.join(' · ')) + '</span>' : '');

    html += '<div class="tools-result-row" style="flex-direction:column;align-items:flex-start;gap:0.5rem" id="comp-engine-' + idx + '">' +
      '<div style="font-size:0.88rem;color:var(--text);display:flex;align-items:center;gap:0.5rem">' +
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#2ecc71" stroke-width="2" style="flex-shrink:0"><circle cx="9" cy="9" r="4"/><path d="M20 20c0-3.31-2.69-6-6-6H9a6 6 0 0 0-6 6"/></svg>' +
        itemLabel +
      '</div>';

    // v0.9.1723: the link offers come FIRST — they are the useful half. Brad's
    // 2046W showed seven engines he does not own while the 665 sat in his
    // collection two rows away, unlinked. One offer says what is actually true
    // and gives him the button that makes it so.
    // Colours are tokens only (--green, --green-light): tools.js sits exactly
    // on its hardcoded-colour budget, and the ratchet refuses a 149th literal.
    (e.linkOffers || []).forEach(function (o, oIdx) {
      var _om = rrOwnShown(o.master, o.pd);
      var _oBits = [];
      if (_om && _om.roadName) _oBits.push(_om.roadName);
      if (_om && _om.description) _oBits.push(_om.description);
      if (o.pd.condition) _oBits.push('condition ' + o.pd.condition);
      html += '<div style="display:flex;align-items:center;gap:0.6rem;padding:0.4rem 0.5rem;background:var(--surface);border:1px solid var(--green);border-radius:7px;width:100%;box-sizing:border-box">' +
        '<span style="font-size:0.75rem;color:var(--green-light);flex-shrink:0">you already have the</span>' +
        '<span style="font-family:var(--font-mono);font-size:0.85rem;color:var(--text)">' + rrEsc(o.pd.itemNum) + '</span>' +
        '<span style="font-size:0.75rem;color:var(--green);border:1px solid var(--green);border-radius:4px;padding:0.1rem 0.4rem;flex-shrink:0">' + rrEsc(o.role) + '</span>' +
        '<span style="font-size:0.78rem;color:var(--text-dim);flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
          (_oBits.length ? rrEsc(_oBits.join(' · ')) + ' — ' : '') + 'they are just not linked</span>' +
        '<button id="comp-link-btn-' + idx + '-' + oIdx + '" onclick="companionLinkItems(' + idx + ',' + oIdx + ')" style="margin-left:auto;padding:0.25rem 0.6rem;border-radius:6px;border:1px solid var(--green);background:var(--bg-card);color:var(--green-light);font-size:0.75rem;cursor:pointer;white-space:nowrap;flex-shrink:0">Link them</button>' +
      '</div>';
    });

    // Deduplicate suggestions by companion number
    var seen = {};
    var dedupedSuggestions = e.suggestions.filter(function(s) {
      if (seen[norm(s.companionNum)]) return false;
      seen[norm(s.companionNum)] = true;
      return true;
    });
    // v0.9.1729: the + Want List button indexes THIS list, not e.suggestions,
    // so it has to be reachable from the handler. Stashing it also lets the
    // button use the very master row the card resolved and displayed, instead
    // of looking the number up a second time and getting a different answer.
    e._shown = dedupedSuggestions;

    dedupedSuggestions.forEach(function(s, sIdx) {
      // Get companion road name/description from master
      // v0.9.1321: the COMPANION's description resolved by its ROLE, not by
      // first-find — the last known number-only lookup (noted in
      // COMPANION_SUGGESTER_AUDIT.md since 08-03). A 224C suggestion must
      // describe the B UNIT row, and a tender suggestion the TENDER row,
      // even when another era or another product shares the number. The
      // suggester is Lionel-postwar-only, so candidates scope to pw rows.
      var compMaster = null;
      if (state.masterData) {
        var _cCands = state.masterData.filter(function(m) {
          return norm(m.itemNum) === norm(s.companionNum) && (!m._era || m._era === 'pw');
        });
        var _cRole = norm(s.companionType || '');
        compMaster = _cCands.find(function(m) {
          if (_cRole === 'B UNIT') return norm(m.unit || '') === 'B' || _ccFamily(m) === 'diesel';
          if (_cRole === 'TENDER') return _ccFamily(m) === 'tender';
          if (_cRole === 'ENGINE' || _cRole === 'A UNIT' || _cRole === 'POWERED A UNIT' || _cRole === 'DUMMY A UNIT') return _ccFamily(m) !== 'tender';
          return false;
        }) || _cCands[0] || null;
      }
      var compDesc = compMaster ? (compMaster.roadName || compMaster.subType || '') : '';
      // v0.9.1729: hand the resolved row to the + Want List button. This block
      // already does the careful work — postwar-scoped, role-checked — and the
      // button used to redo it as a bare number-only find. See the note on
      // companionAddToWantList for what that cost.
      s.master = compMaster;

      // Type label and color
      var typeLabel, typeColor;
      if (s.companionType === 'B Unit')           { typeLabel = 'B Unit';         typeColor = '#8b5cf6'; }
      else if (s.companionType === 'A Unit')      { typeLabel = 'A Unit';         typeColor = '#8b5cf6'; }
      else if (s.companionType === 'Powered A Unit') { typeLabel = 'Powered A Unit'; typeColor = '#2980b9'; }
      else if (s.companionType === 'Dummy A Unit')   { typeLabel = 'Dummy A Unit';   typeColor = '#7f8c8d'; }
      else if (s.companionType === 'Engine')      { typeLabel = 'Engine';         typeColor = '#d4a843'; }
      else                                        { typeLabel = 'Tender';         typeColor = '#0891b2'; }

      // v0.9.1308 (Brad): "it should say you have a 'xxxx' which normally
      // goes with a 'xxxxx' that you don't have." And the AA-pair owner's
      // B unit reads as the optional OTHER configuration, never a gap.
      var _lead = s.upsell ? 'also sold as AB with the' : 'normally goes with the';
      html += '<div style="display:flex;align-items:center;gap:0.6rem;padding:0.35rem 0.5rem;background:var(--surface);border-radius:7px;width:100%;box-sizing:border-box' + (s.upsell ? ';opacity:0.85' : '') + '">' +
        '<span style="font-size:0.75rem;color:var(--text-dim);flex-shrink:0">' + _lead + '</span>' +
        '<span style="font-family:var(--font-mono);font-size:0.85rem;color:var(--text)">' + s.companionNum + '</span>' +
        '<span style="font-size:0.75rem;color:' + typeColor + ';border:1px solid ' + typeColor + ';border-radius:4px;padding:0.1rem 0.4rem;flex-shrink:0">' + typeLabel + '</span>' +
        (s.upsell
          ? '<span style="font-size:0.73rem;color:var(--text-dim);flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">optional extra — you have the complete AA pair</span>'
          : (compDesc ? '<span style="font-size:0.78rem;color:var(--text-dim);flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + compDesc + ' — you don’t have it</span>' : '<span style="font-size:0.78rem;color:var(--text-dim);flex:1">you don’t have it</span>')) +
        (s.alreadyWanted
          ? '<span style="font-size:0.75rem;color:var(--gold);white-space:nowrap;flex-shrink:0">★ On want list</span>'
          : '<button onclick="companionAddToWantList(&apos;' + s.companionNum + '&apos;,' + idx + ',' + sIdx + ')" style="margin-left:auto;padding:0.25rem 0.6rem;border-radius:6px;border:1px solid var(--gold);background:var(--bg-card);background:color-mix(in srgb, rgb(212,168,67) 8%, var(--bg-card));color:var(--gold);font-family:var(--font-body);font-size:0.75rem;cursor:pointer;white-space:nowrap;flex-shrink:0">+ Want List</button>'
        ) +
      '</div>';
    });

    html += '</div>';
  });

  window._companionEngines = items;
  out.innerHTML = html;
}

// v0.9.1723 — join an owned pair the suggester found unlinked.
// Deliberately the SAME writer the Smart Group Finder uses (confirmGroupItems
// above): one GRP- id written to the groupId column of both rows through
// personalColLetter, so a future column reorder cannot send it somewhere else.
// Two features writing groups two different ways is how the 665 got missed in
// the first place.
async function companionLinkItems(idx, offerIdx) {
  var e = window._companionEngines && window._companionEngines[idx];
  var offer = e && e.linkOffers && e.linkOffers[offerIdx];
  if (!e || !offer || !e.trig) return;

  var a = e.trig.pd, b = offer.pd;
  var btn = document.getElementById('comp-link-btn-' + idx + '-' + offerIdx);
  if (btn) { btn.textContent = 'Linking…'; btn.disabled = true; }

  // Guard against a double press writing two group ids over each other.
  if (a._ccLinking) return;
  a._ccLinking = true;

  var groupId = 'GRP-' + String(a.itemNum || '').replace(/[^A-Za-z0-9]/g, '-') + '-' + Date.now();
  var _grpCol = (typeof personalColLetter === 'function') ? personalColLetter('groupId') : 'AB';

  try {
    var pair = [a, b];
    for (var i = 0; i < pair.length; i++) {
      var pd = pair[i];
      if (!pd.row || pd.row === 99999) continue;
      await sheetsUpdate(state.personalSheetId,
        PERSONAL_TAB + '!' + _grpCol + pd.row + ':' + _grpCol + pd.row,
        [[groupId]]);
      pd.groupId = groupId;
    }
    showToast('✓ Linked ' + a.itemNum + ' + ' + b.itemNum, 2500);
    a._ccLinking = false;
    runCompanionSuggester();
  } catch (err) {
    a._ccLinking = false;
    showToast('Could not link — try again', 3000, true);
    if (btn) { btn.textContent = 'Link them'; btn.disabled = false; }
  }
}

// ══ v0.9.1729 (Brad, 2026-09-12) ═══════════════════════════════════════════
// "when i used the companion finder, it suggested an engine 736. i hit add to
//  want list. it added it but it should have went to the add to want list add
//  menu. then when i went to the want list, i could [not] edit it."
//
// Three faults, one cause — this function did the job itself instead of using
// the flow that already exists.
//
// 1. THE WRONG 736. It re-looked-up the number with a bare
//    `masterData.find(m => m.itemNum === '736')`. There are FIFTEEN rows
//    numbered 736 in the master; the first is American Flyer's "Missouri
//    Pacific Stock Car", and the Lionel postwar Berkshire the suggester was
//    actually talking about is the fourth. So his want list gained a Missouri
//    Pacific stock car with a Steam Locomotive badge. The card above had
//    already resolved the right row — postwar-scoped and role-checked — and
//    this threw that away. It now uses the row the card showed him, so what he
//    clicked and what he gets cannot differ.
// 2. IT COULD NOT BE EDITED. The optimistic in-memory row was
//    `{ itemNum, variation, notes }` — no `row`, and the want editor opens with
//    `if (!u || !u.row) showToast('Could not find this want entry')`. So every
//    item added this way was uneditable until a reload told him so.
// 3. IT SKIPPED THE ADD MENU. Nothing asked for priority, expected price or
//    target condition; the row was appended silently.
//
// Handing it to openWizard('want') answers all three at once: the wizard does
// its own correct lookup, writes a COMPLETE row (so the editor finds it), and
// is the add menu. Same pattern research.js has used since v0.9.742, which is
// Brad's own earlier "straight into the normal want-list steps, item
// prefilled."
function companionAddToWantList(companionNum, engineIdx, suggIdx) {
  var e = window._companionEngines && window._companionEngines[engineIdx];
  var s = e && e._shown && e._shown[suggIdx];
  var master = s && s.master;            // the row the CARD resolved and displayed

  if (typeof openWizard !== 'function') {
    showToast('Want list is still loading — try again', 3000, true);
    return;
  }
  Promise.resolve(openWizard('want')).then(function () {
    try {
      wizard.data.itemNum = String(companionNum || '');
      // Only seed a variation we are sure of. A wrong one is worse than none:
      // the wizard can still ask, but it cannot un-pick a stock car.
      if (master && master.variation) wizard.data.variation = String(master.variation);
      if (typeof renderWizardStep === 'function') renderWizardStep();
    } catch (err) {}
  });
}

// ═══════════════════════════════════════════════════════════════
// PHOTO NAME CLEANUP (v0.9.1011, Brad)
// Renames existing Drive photos to the standard "Mfr ItemNum ID## [SET] VIEW"
// format that new wizard uploads use (see _photoFileName in drive.js).
// Safety model: SCAN builds a full before/after plan and shows it; nothing
// is renamed until the user clicks Rename. Skips photos already in the new
// format and anything it can't confidently attribute to one copy.
// ═══════════════════════════════════════════════════════════════

var _photoNamePlan = null;

// Compute the new name for one photo (no extension). Returns null to skip.
// ownerPd = the personalData copy this photo belongs to.
function _photoNameFor(stem, ownerPd) {
  var tokens = String(stem || '').trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return null;
  // Already in the new format (has an ID## token) — leave it alone.
  if (tokens.some(function (t) { return /^ID\d+$/i.test(t); })) return null;
  var invId = ownerPd && ownerPd.inventoryId ? String(ownerPd.inventoryId) : '';
  if (!invId) return null;   // no inventory ID — can't build the standard name
  // Photo-inbox names end in a numeric uniquifier ("2025 RSV 1721…") — drop
  // it; the view tag must be the LAST word so gallery labels stay right.
  var uniq = '';
  if (tokens.length > 2 && /^\d{6,}$/.test(tokens[tokens.length - 1])) tokens.pop();
  // SET (together-shot) tag can sit anywhere in old names — pull it out.
  var setTag = false;
  tokens = tokens.filter(function (t) { if (/^SET$/i.test(t)) { setTag = true; return false; } return true; });
  if (!tokens.length) return null;
  var view = tokens.pop();
  var mfr = '';
  try { mfr = String(rrMakerOf({ copy: ownerPd }) || ''); } catch (e) { mfr = String(ownerPd.manufacturer || ''); }   // 2026-11-03: the copy's own maker
  // Make sure the item number is present (hand-uploaded files like
  // "IMG_1234.jpg" have only their own name — keep it as the view word).
  var restLower = tokens.join(' ').toLowerCase();
  if (restLower.indexOf(String(ownerPd.itemNum || '').toLowerCase()) === -1) {
    tokens.unshift(String(ownerPd.itemNum || ''));
  }
  // Don't double the maker if the old name already started with it.
  if (mfr && tokens.length && tokens[0].toLowerCase() === mfr.toLowerCase()) tokens.shift();
  var parts = [];
  if (mfr) parts.push(mfr);
  parts = parts.concat(tokens);
  parts.push('ID' + invId);
  if (setTag) parts.push('SET');
  parts.push(view);
  var out = parts.join(' ');
  return (out === String(stem || '').trim()) ? null : out;
}

async function runPhotoNameCleanup() {
  var out = document.getElementById('photo-names-results');
  if (!out) return;
  if (window._offlineMode) { out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">You’re offline — this tool needs a connection.</div>'; return; }
  out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem"><div class="spinner" style="display:inline-block;width:14px;height:14px;border-width:2px;margin-right:0.4rem;vertical-align:-2px"></div>Scanning your photo folders… this can take a minute.</div>';

  // Group owned copies by photo folder — engine/dummy pairs share one folder,
  // and each photo must get the ID of the copy it actually shows.
  var byFolder = {};
  Object.values(state.personalData).forEach(function (p) {
    if (!p || !p.owned || !p.photoItem) return;
    (byFolder[p.photoItem] = byFolder[p.photoItem] || []).push(p);
  });
  var links = Object.keys(byFolder);
  var plan = [], skipped = 0, folderErrs = 0, done = 0;
  for (var i = 0; i < links.length; i++) {
    var link = links[i], owners = byFolder[link], photos = null;
    try { photos = await driveGetFolderPhotos(link); } catch (e) { photos = null; }
    if (photos === null) { folderErrs++; continue; }
    // Collision guard: two old photos can map to the same new name (e.g.
    // "2025 RSV" + the photo-inbox's "2025 RSV 1721…"). Track every name
    // that will exist in this folder; a collision gets "-2", "-3" appended
    // to the view word so nothing ends up indistinguishable again.
    var taken = {};
    (photos || []).forEach(function (ph) { taken[String(ph.name || '').toLowerCase()] = true; });
    (photos || []).forEach(function (ph) {
      var m = String(ph.name || '').match(/^(.*?)(\.[^.]+)?$/);
      var stem = (m && m[1]) || '', ext = (m && m[2]) || '';
      // Attribute the photo to ONE copy: sole owner, else the copy whose
      // item number starts the filename (pair folders: "205-P FV" vs
      // "205-D FV"). Anything ambiguous is skipped, never guessed.
      var owner = null;
      if (owners.length === 1) owner = owners[0];
      else {
        var first = stem.split(/\s+/)[0] || '';
        var hits = owners.filter(function (o) { return String(o.itemNum || '').toLowerCase() === first.toLowerCase(); });
        if (hits.length === 1) owner = hits[0];
      }
      if (!owner) { skipped++; return; }
      var newStem = _photoNameFor(stem, owner);
      if (!newStem) { skipped++; return; }
      var finalStem = newStem, n = 2;
      while (taken[(finalStem + ext).toLowerCase()]) { finalStem = newStem + '-' + n; n++; }
      taken[(finalStem + ext).toLowerCase()] = true;
      delete taken[String(ph.name || '').toLowerCase()];   // its old name frees up
      plan.push({ id: ph.id, folder: link, oldName: ph.name, newName: finalStem + ext, item: owner.itemNum });
    });
    done++;
    if (done % 10 === 0) out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem"><div class="spinner" style="display:inline-block;width:14px;height:14px;border-width:2px;margin-right:0.4rem;vertical-align:-2px"></div>Scanning… ' + done + ' of ' + links.length + ' folders checked.</div>';
  }

  _photoNamePlan = plan;
  if (!plan.length) {
    out.innerHTML = '<div style="color:var(--text-mid);font-size:0.85rem">✓ All your photos already follow the standard naming'
      + (skipped ? ' — ' + skipped + ' left alone (already named or not clearly one copy’s photo)' : '')
      + (folderErrs ? ' · ' + folderErrs + ' folder' + (folderErrs > 1 ? 's' : '') + ' could not be read' : '') + '.</div>';
    return;
  }
  var rows = plan.map(function (p, i) {
    return '<div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;padding:0.3rem 0;border-bottom:1px solid var(--border);font-size:0.78rem">'
      + '<span style="color:var(--text-dim);word-break:break-word">' + String(p.oldName).replace(/</g, '&lt;') + '</span>'
      + '<span style="color:var(--text);word-break:break-word">' + String(p.newName).replace(/</g, '&lt;') + '</span>'
      + '</div>';
  }).join('');
  out.innerHTML =
    '<div style="font-size:0.85rem;color:var(--text-mid);margin-bottom:0.5rem"><strong style="color:var(--text)">' + plan.length + ' photo' + (plan.length > 1 ? 's' : '') + '</strong> will be renamed'
      + (skipped ? ' · ' + skipped + ' left alone' : '')
      + (folderErrs ? ' · ' + folderErrs + ' folder' + (folderErrs > 1 ? 's' : '') + ' unreadable' : '') + '. Nothing changes until you click Rename.</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;font-size:0.7rem;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--accent2);padding-bottom:0.3rem;border-bottom:1px solid var(--border)"><span>Current name</span><span>New name</span></div>'
    + '<div style="max-height:340px;overflow-y:auto">' + rows + '</div>'
    + '<div style="display:flex;gap:0.6rem;margin-top:0.85rem">'
    +   '<button onclick="_photoNamesApply()" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #2ecc71;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 10%, var(--bg-card));color:var(--t-green);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Rename ' + plan.length + ' Photo' + (plan.length > 1 ? 's' : '') + '</button>'
    +   '<button onclick="document.getElementById(\'photo-names-results\').innerHTML=\'\';_photoNamePlan=null" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text-dim);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Cancel</button>'
    + '</div>';
}
if (typeof window !== 'undefined') window.runPhotoNameCleanup = runPhotoNameCleanup;

var _photoNamesRunning = false;   // double-click guard
async function _photoNamesApply() {
  if (_photoNamesRunning) return;
  var plan = _photoNamePlan;
  var out = document.getElementById('photo-names-results');
  if (!plan || !plan.length || !out) return;
  _photoNamesRunning = true;
  var ok = 0, fail = 0;
  try {
    for (var i = 0; i < plan.length; i++) {
      var p = plan[i];
      try {
        await driveRequest('PATCH', '/files/' + p.id, { name: p.newName });
        ok++;
      } catch (e) { console.warn('[photo rename]', p.oldName, e); fail++; }
      if ((i + 1) % 5 === 0 || i === plan.length - 1) {
        out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem"><div class="spinner" style="display:inline-block;width:14px;height:14px;border-width:2px;margin-right:0.4rem;vertical-align:-2px"></div>Renaming… ' + (i + 1) + ' of ' + plan.length + '</div>';
      }
    }
  } finally { _photoNamesRunning = false; }
  _photoNamePlan = null;
  out.innerHTML = '<div style="font-size:0.85rem;color:var(--text-mid)">✓ <strong style="color:var(--text)">' + ok + '</strong> photo' + (ok === 1 ? '' : 's') + ' renamed'
    + (fail ? ' · <span style="color:var(--t-danger)">' + fail + ' failed — run the scan again to retry</span>' : '') + '.</div>';
  if (typeof showToast === 'function') showToast('✓ Photo names cleaned up (' + ok + ')');
}
if (typeof window !== 'undefined') window._photoNamesApply = _photoNamesApply;

// ═══════════════════════════════════════════════════════════════
// SHARED PHOTOS (v0.9.1303, Brad) — the un-share button for
// clickable photo links, plus the plain-English deadline text.
// The list, the lock, and the sweep all live in share.js (ONE
// owner: rrSharedPhotosList / rrUnsharePhoto / rrSweepExpiredShares);
// this page just draws them.
// ═══════════════════════════════════════════════════════════════

// Pure: how long a shared photo's link has left, in words.
function rrShareExpText(expMs, nowMs) {
  if (!expMs) return 'shared until you turn it off';
  var left = expMs - nowMs;
  if (left <= 0) return 'past due — un-sharing now';
  var h = Math.ceil(left / 3600000);
  if (h < 24) return h + ' hour' + (h > 1 ? 's' : '') + ' left';
  var d = Math.ceil(h / 24);
  return d + ' day' + (d > 1 ? 's' : '') + ' left';
}

async function runSharedPhotos() {
  var out = document.getElementById('shared-photos-results');
  if (!out) return;
  out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Checking…</div>';
  try {
    // Enforce deadlines before drawing, so a past-due photo never shows
    // as still shared.
    await rrSweepExpiredShares();
    var files = await rrSharedPhotosList();
    if (!files.length) {
      out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">No photos are shared right now.</div>';
      return;
    }
    var now = Date.now();
    var rows = files.map(function (f) {
      return '<div style="display:flex;align-items:center;gap:0.7rem;padding:0.5rem 0;border-bottom:1px solid var(--border)">' +
        '<img id="shp-' + f.id + '" alt="" style="width:44px;height:44px;object-fit:cover;border-radius:7px;background:var(--surface2);flex-shrink:0">' +
        '<div style="flex:1;min-width:0">' +
          '<div style="font-size:0.85rem;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + rrEsc(f.name || 'photo') + '</div>' +
          '<div class="shp-exp" style="font-size:0.75rem;color:var(--text-dim)">' + rrShareExpText(parseInt((f.appProperties || {}).rrShareExp || '0', 10), now) + '</div>' +
        '</div>' +
        '<button onclick="rrStopSharingOne(\'' + f.id + '\')" style="padding:0.4rem 0.8rem;border-radius:8px;border:1.5px solid #e67e22;background:var(--bg-card);background:color-mix(in srgb, rgb(230,126,34) 10%, var(--bg-card));color:var(--t-orange);font-family:var(--font-body);font-size:0.78rem;font-weight:600;cursor:pointer;flex-shrink:0">Stop sharing</button>' +
      '</div>';
    }).join('');
    out.innerHTML =
      '<div style="font-size:0.8rem;color:var(--text-mid);margin-bottom:0.4rem">' + files.length + ' photo' + (files.length > 1 ? 's' : '') + ' currently shared</div>' +
      rows +
      '<button onclick="rrStopSharingAll()" style="margin-top:0.7rem;padding:0.5rem 1rem;border-radius:8px;border:1.5px solid #e74c3c;background:var(--bg-card);background:color-mix(in srgb, rgb(231,76,60) 10%, var(--bg-card));color:var(--t-danger);font-family:var(--font-body);font-size:0.82rem;font-weight:600;cursor:pointer">Stop sharing all</button>';
    files.forEach(function (f) {
      var im = document.getElementById('shp-' + f.id);
      if (im && typeof loadDriveThumb === 'function') loadDriveThumb(f.id, im);
    });
  } catch (e) {
    out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Could not check right now — make sure you are signed in, then try again.</div>';
  }
}

async function rrStopSharingOne(fileId) {
  try {
    await rrUnsharePhoto(fileId);
    showToast('Stopped sharing — old links are dead now');
  } catch (e) {
    showToast('Could not stop sharing that photo — try again', 3000, true);
  }
  runSharedPhotos();
}

async function rrStopSharingAll() {
  var files = [];
  try { files = await rrSharedPhotosList(); } catch (e) {}
  var n = 0;
  for (var i = 0; i < files.length; i++) {
    try { await rrUnsharePhoto(files[i].id); n++; } catch (e) {}
  }
  showToast('Stopped sharing ' + n + ' photo' + (n === 1 ? '' : 's') + ' — old links are dead now');
  runSharedPhotos();
}

if (typeof window !== 'undefined') {
  window.rrShareExpText = rrShareExpText;
  window.runSharedPhotos = runSharedPhotos;
  window.rrStopSharingOne = rrStopSharingOne;
  window.rrStopSharingAll = rrStopSharingAll;
}

// ═══════════════════════════════════════════════════════════════
// VAULT CLEANUP (v0.9.1312, one-time) — Brad's three decisions from the
// 2026-08-03 twin-folder scan (TWIN_FOLDER_SCAN_2026-08-03.md):
//   1. "Yes, merge and clean up"      — 20-93699 into MTH O, trash the twin
//   2. "Delete the 3 old, keep 2205"  — 84631, 84631-BOX, 0028CC (empty only)
//   3. "Migrate into the active vault"— legacy Lionel Vault photos move in,
//                                       the emptied vault renamed ARCHIVE
// Preview discovers everything READ-ONLY and lists each primitive step;
// nothing moves until Brad clicks Run. Every trash is guarded: a folder is
// only trashed when the preview (and the run, again) sees it empty or its
// contents are moved out first, in plan order. 2205 is never referenced.
// ═══════════════════════════════════════════════════════════════

var _vcPlan = null;

async function _vcKids(parentId) {
  var q = encodeURIComponent("'" + parentId + "' in parents and trashed=false");
  var r = await driveRequest('GET', '/files?q=' + q + '&fields=files(id,name,mimeType)&pageSize=1000');
  return (r && r.files) || [];
}
function _vcIsFolder(f) { return f && f.mimeType === 'application/vnd.google-apps.folder'; }
async function _vcFindFolders(name, parentId) {
  var q = "name='" + rrDriveQ(name) + "' and mimeType='application/vnd.google-apps.folder' and trashed=false"
        + (parentId ? " and '" + parentId + "' in parents" : '');
  var r = await driveRequest('GET', '/files?q=' + encodeURIComponent(q) + '&fields=files(id,name,parents)&pageSize=10');
  return (r && r.files) || [];
}

async function rrVaultCleanupPreview() {
  var out = document.getElementById('vault-cleanup-results');
  if (!out) return;
  out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Looking (read-only)…</div>';
  var plan = [], notes = [];
  try {
    var rootId = (typeof driveCache !== 'undefined' && driveCache.photosId) || localStorage.getItem('lv_photos_id');
    var soldId = (typeof driveCache !== 'undefined' && driveCache.soldPhotosId) || localStorage.getItem('lv_sold_photos_id');
    if (!rootId) { out.innerHTML = '<div style="color:var(--t-accent);font-size:0.85rem">Photos folder not known yet — open the app fully signed in, then try again.</div>'; return; }

    // ── 1. the doubled 20-93699 ──
    var twins = await _vcFindFolders('mth No. 20-93699', rootId);
    if (!twins.length) notes.push('The loose “mth No. 20-93699” folder was not found — maybe already cleaned.');
    else {
      var mthEra = (await _vcFindFolders('MTH O', rootId))[0];
      var target = mthEra ? (await _vcFindFolders('20-93699', mthEra.id))[0] : null;
      if (!target) notes.push('“20-93699” under MTH O was not found — the merge is skipped.');
      else {
        var src = twins[0];
        var srcKids = await _vcKids(src.id);
        var tgtKids = await _vcKids(target.id);
        for (var i = 0; i < srcKids.length; i++) {
          var k = srcKids[i];
          var clash = tgtKids.filter(function (t) { return t.name === k.name && _vcIsFolder(t) === _vcIsFolder(k); })[0];
          if (clash && _vcIsFolder(k)) {
            var inner = await _vcKids(k.id);
            inner.forEach(function (f) {
              plan.push({ act: 'reparent', id: f.id, from: k.id, to: clash.id, label: 'Move “' + f.name + '” into MTH O › 20-93699 › ' + clash.name });
            });
            plan.push({ act: 'trash-empty', id: k.id, label: 'Remove the emptied copy folder “' + k.name + '”' });
          } else {
            plan.push({ act: 'reparent', id: k.id, from: src.id, to: target.id, label: 'Move “' + k.name + '” into MTH O › 20-93699' });
          }
        }
        plan.push({ act: 'trash-empty', id: src.id, label: 'Remove the emptied loose “mth No. 20-93699” folder' });
      }
    }

    // ── 2. the three empty leftovers (2205 deliberately untouched) ──
    var empt = ['84631', '84631-BOX', '0028CC'];
    for (var e = 0; e < empt.length; e++) {
      var found = await _vcFindFolders(empt[e]);
      if (!found.length) { notes.push('“' + empt[e] + '” was not found — maybe already gone.'); continue; }
      for (var f2 = 0; f2 < found.length; f2++) {
        var kids2 = await _vcKids(found[f2].id);
        if (kids2.length) notes.push('“' + empt[e] + '” is not empty any more (' + kids2.length + ' item' + (kids2.length > 1 ? 's' : '') + ' inside) — left alone.');
        else plan.push({ act: 'trash-empty', id: found[f2].id, label: 'Remove the empty folder “' + empt[e] + '”' });
      }
    }

    // ── 3. the legacy vault ──
    var legacy = (await _vcFindFolders('Lionel Vault - My Collection'))[0];
    if (!legacy) notes.push('The legacy “Lionel Vault - My Collection” was not found.');
    else {
      var pwEra = (await _vcFindFolders('Lionel Postwar', rootId))[0];
      if (!pwEra) notes.push('The “Lionel Postwar” era folder was not found — legacy migration skipped.');
      else {
        var lKids = await _vcKids(legacy.id);
        var pwKids = await _vcKids(pwEra.id);
        for (var l = 0; l < lKids.length; l++) {
          var lk = lKids[l];
          if (!_vcIsFolder(lk)) { notes.push('“' + lk.name + '” (a file, not an item folder) stays in the archive.'); continue; }
          var dest = pwEra, destName = 'Lionel Postwar';
          if (lk.name === '736' && soldId) { dest = { id: soldId }; destName = 'Sold photos'; }
          var twin2 = (dest.id === pwEra.id ? pwKids : await _vcKids(dest.id)).filter(function (t) { return t.name === lk.name && _vcIsFolder(t); })[0];
          if (twin2) {
            var inner2 = await _vcKids(lk.id);
            /* eslint-disable no-loop-func */
            inner2.forEach(function (f3) {
              plan.push({ act: 'reparent', id: f3.id, from: lk.id, to: twin2.id, label: 'Move “' + f3.name + '” into ' + destName + ' › ' + lk.name });
            });
            plan.push({ act: 'trash-empty', id: lk.id, label: 'Remove the emptied legacy “' + lk.name + '” folder' });
          } else {
            plan.push({ act: 'reparent', id: lk.id, from: legacy.id, to: dest.id, label: 'Move the whole “' + lk.name + '” folder into ' + destName });
          }
        }
        plan.push({ act: 'rename', id: legacy.id, name: 'ARCHIVE — Lionel Vault (migrated 2026-08-03)', label: 'Rename the old vault to ARCHIVE — Lionel Vault (migrated 2026-08-03)' });
      }
    }
  } catch (err) {
    out.innerHTML = '<div style="color:var(--t-accent);font-size:0.85rem">Could not finish looking: ' + rrEsc(err && err.message || 'error') + ' — nothing was changed.</div>';
    return;
  }

  _vcPlan = plan;
  var h = '';
  if (notes.length) h += notes.map(function (n) { return '<div style="font-size:0.76rem;color:var(--text-dim);padding:0.15rem 0">ℹ ' + rrEsc(n) + '</div>'; }).join('');
  if (!plan.length) {
    h += '<div style="padding:0.6rem;background:rgba(46,204,113,0.08);border:1px solid rgba(46,204,113,0.25);border-radius:8px;color:#4dc880;font-size:0.85rem">Nothing left to do — the vault already looks clean.</div>'
       + '<button onclick="localStorage.setItem(\'rr_vault_cleanup_done\',\'1\');buildToolsPage()" style="margin-top:0.5rem;padding:0.4rem 0.8rem;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--text-dim);font-size:0.78rem;cursor:pointer">Dismiss this card</button>';
  } else {
    h += '<div style="font-size:0.8rem;color:var(--text-mid);margin:0.4rem 0">' + plan.length + ' step' + (plan.length > 1 ? 's' : '') + ' — nothing has moved yet:</div>'
       + plan.map(function (s) { return '<div style="font-size:0.78rem;color:var(--text);padding:0.15rem 0;border-bottom:1px solid var(--border)">' + rrEsc(s.label) + '</div>'; }).join('')
       + '<button onclick="rrVaultCleanupRun()" style="margin-top:0.7rem;padding:0.55rem 1.1rem;border-radius:8px;border:none;background:#e74c3c;color:#fff;font-family:var(--font-body);font-size:0.85rem;font-weight:700;cursor:pointer">Run these ' + plan.length + ' steps</button>';
  }
  out.innerHTML = h;
}

async function rrVaultCleanupRun() {
  var out = document.getElementById('vault-cleanup-results');
  if (!out || !_vcPlan || !_vcPlan.length) return;
  var plan = _vcPlan; _vcPlan = null;
  var done = 0, failed = [];
  for (var i = 0; i < plan.length; i++) {
    var s = plan[i];
    out.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Step ' + (i + 1) + ' of ' + plan.length + ' — ' + rrEsc(s.label) + '</div>';
    try {
      if (s.act === 'reparent') {
        await driveRequest('PATCH', '/files/' + s.id + '?addParents=' + s.to + '&removeParents=' + s.from, {});
      } else if (s.act === 'trash-empty') {
        // re-verify at run time: a folder is only trashed while truly empty
        var kids = await _vcKids(s.id);
        if (kids.length) throw new Error('not empty (' + kids.length + ')');
        await driveRequest('PATCH', '/files/' + s.id, { trashed: true });
      } else if (s.act === 'rename') {
        await driveRequest('PATCH', '/files/' + s.id, { name: s.name });
      }
      done++;
    } catch (err) { failed.push(s.label + ' — ' + (err && err.message || 'error')); }
  }
  var h = '<div style="padding:0.6rem;background:rgba(46,204,113,0.08);border:1px solid rgba(46,204,113,0.25);border-radius:8px;color:#4dc880;font-size:0.85rem">✓ ' + done + ' of ' + plan.length + ' steps done.</div>';
  if (failed.length) {
    h += '<div style="font-size:0.78rem;color:var(--t-accent);margin-top:0.4rem">' + failed.length + ' step' + (failed.length > 1 ? 's' : '') + ' could not run (nothing was half-done — each step stands alone):</div>'
       + failed.map(function (f) { return '<div style="font-size:0.74rem;color:var(--text-dim);padding:0.1rem 0">' + rrEsc(f) + '</div>'; }).join('')
       + '<div style="font-size:0.76rem;color:var(--text-dim);margin-top:0.3rem">Preview again to retry what is left.</div>';
  } else {
    localStorage.setItem('rr_vault_cleanup_done', '1');
    h += '<div style="font-size:0.78rem;color:var(--text-dim);margin-top:0.4rem">Trashed folders sit in your Drive trash for 30 days. This card will not show again.</div>';
  }
  out.innerHTML = h;
}

if (typeof window !== 'undefined') {
  window.rrVaultCleanupPreview = rrVaultCleanupPreview;
  window.rrVaultCleanupRun = rrVaultCleanupRun;
}


// ═══════════════════════════════════════════════════════════════════
// MASTER FIX-UP (v0.9.1338, 2026-08-05) — one-time, diagnostics-gated.
//
// Brad's five decisions from the 08-04 duplicate audit, applied to the
// LIVE master sheet. Design rules inherited from Vault Cleanup (1312):
//   • the preview is READ-ONLY;
//   • every target is located by CONTENT (number + variation + an anchor
//     cell), never by a remembered row number — and must match EXACTLY
//     once, or the step refuses (refusing beats guessing);
//   • at APPLY time each row is re-fetched and re-verified immediately
//     before its write — a row that moved or changed is refused, not
//     guessed at;
//   • the row DELETE goes last, because a delete moves every row
//     beneath it;
//   • the Master Version tab is rewritten as clean one-row-per-version
//     history ending at 1.72, matching the rebuilt LIVE workbook.
// ═══════════════════════════════════════════════════════════════════

var _MFX_TAB = 'Lionel PW - Items';
// phonestart (2026-11-28): THE ONE-TIME MASTER FIX-UPS ARE FINISHED — they stop when the
// sheet is past them. Each of the August tools below (1.72 fix-up, 1.73, 1.74, 1.75) ends
// by REWRITING the Master Version tab's history in columns A:C (the 1.72 one overwrites
// rows 1-8 outright). On today's tab that would put an August version on top of the
// current one and — now that column D "Tabs changed" says which makers each version
// touched — slide A:C past D, pairing every version with another's tabs. So before
// writing ANYTHING, a fix-up reads the tab and stops when its newest version (picked by
// the app's own _mvPickLatest) is at or past the fix-up's own. A failed read stops too.
async function _rrMvToolBehind(myV) {
  try {
    var mv = await sheetsGet(state.masterSheetId, "'Master Version'!A2:D60");
    var latest = (typeof _mvPickLatest === 'function') ? _mvPickLatest(mv && mv.values) : null;
    if (!latest) return true;
    return _mvCompare(latest.v, myV) >= 0 ? latest.v : false;   // AT its own version = already applied
  } catch (e) { return true; }
}
if (typeof window !== 'undefined') window._rrMvToolBehind = _rrMvToolBehind;

var _MFX_DONE_KEY = 'rr_master_fixup_172_done';
// Column letters in the master items tab: A=Item Number, B=Item Type,
// K=Variation #, Q=COTT Code (header row 1; data from row 2).
var _MFX_STEPS = [
  { id: 'a', label: '1130T restored tender → base row (variation blanked)',
    num: '1130T', variation: '1', anchorCol: 'COTT Code', anchorVal: 'SE0100',
    set: { 'K': '' } },
  { id: 'b', label: '2243 orange-shell A unit → variation 5',
    num: '2243', variation: '4', anchorCol: 'COTT Code', anchorVal: 'SDE0012',
    set: { 'K': '5' } },
  { id: 'c', label: '2245 factory-error Texas Special → variation 5',
    num: '2245', variation: '1', anchorCol: 'COTT Code', anchorVal: 'DE0321',
    set: { 'K': '5' } },
  { id: 'd', label: '50 no-lettering Gang Car → variation 7, type Motorized Unit',
    num: '50', variation: '6', anchorCol: 'COTT Code', anchorVal: 'M0006',
    set: { 'K': '7', 'B': 'Motorized Unit' } },
  { id: 'e', label: '55 box row removed from Items (its box stays in the Boxes tab)',
    num: '55', variation: '3', anchorCol: 'Item Type', anchorVal: 'Accessory',
    del: true }
];
// The clean history — byte-identical to the rebuilt workbook's tab.
var _MFX_HISTORY = [
  ['Version', 'Date', 'Notes'],
  ['60', '2026-07-27', '[workbook lineage] Body Color column added to Lionel PW - Items (2,704 rows). Reserved schema headers (Category / Track Power / MSRP) written in.'],
  ['1.66', '2026-07-28', 'Stamped Markings column added to all 28 items tabs; populated for all 224 Lionel postwar caboose rows from COTT photographs plus Variation Details. 6119-100 var 9 road name corrected to D. L. & W.; five en-dash Year Produced cells normalised.'],
  ['1.68', '2026-08-01', 'Stamped Markings populated for Boxcar (317) and Flatcar (257) rows from Cornucopia of Toy Trains photographs. Cabooses unchanged.'],
  ['1.69', '2026-08-01', 'Stamped Markings: 6464-125 and 3530 read (the model photos were never the FIRST image at their anchor); 6431 and 6264 resolved; 2461 and 6830 corrected after re-examining the source. 3424 remains unread - no side view exists.'],
  ['1.70', '2026-08-01', 'Weaver O: removed a duplicated header row sitting in the data at row 4010, which the app would have loaded as an item called "Item Number".'],
  ['1.71', '2026-08-01', 'Weaver O: new column "Run Commissioned By" - who ordered each special run, from the Weaver Ultra Line production list. Blank means regular Weaver catalogue production. Contact details in the source were deliberately not imported.'],
  ['1.72', '2026-08-05', 'Five duplicate number+variation rows resolved in Lionel PW - Items: 1130T restored row -> base (variation blanked); 2243 orange-shell A unit -> var 5; 2245 factory-error Texas Special -> var 5; 50 no-lettering Gang Car -> var 7 + type corrected to Motorized Unit; 55 box row removed from Items (its box remains in Lionel PW - Boxes). Master Version tab tidied to one row per version. Matches workbook "TheRailRoster Master List - LIVE.xlsx". RULE: bump this version with every master upload, one row per version, and keep it matching the workbook.']
];

// PURE locator: takes the header row + data rows (as fetched), returns
// { targets: [{step, row, current}], problems: ['...'] }. Row numbers are
// 1-based SHEET rows (data row i → sheet row i+2). Exactly-once or refuse.
function _mfxLocate(hdr, rows) {
  var ci = {}; for (var i = 0; i < hdr.length; i++) ci[hdr[i]] = i;
  function cell(r, name) {
    var idx = ci[name];
    return (idx == null || idx >= r.length || r[idx] == null) ? '' : String(r[idx]).trim();
  }
  var targets = [], problems = [];
  for (var s = 0; s < _MFX_STEPS.length; s++) {
    var st = _MFX_STEPS[s], hits = [];
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      if (cell(row, 'Item Number') !== st.num) continue;
      if (cell(row, 'Variation #') !== st.variation) continue;
      if (cell(row, st.anchorCol) !== st.anchorVal) continue;
      hits.push({ row: r + 2, current: { num: cell(row, 'Item Number'), variation: cell(row, 'Variation #'), type: cell(row, 'Item Type'), anchor: cell(row, st.anchorCol), desc: cell(row, 'Description') } });
    }
    if (hits.length === 1) targets.push({ step: st, row: hits[0].row, current: hits[0].current });
    else if (hits.length === 0) problems.push(st.label + ' — TARGET NOT FOUND (already fixed, or the sheet changed). Nothing will be written for this step.');
    else problems.push(st.label + ' — AMBIGUOUS: ' + hits.length + ' rows match. REFUSING this step; a human eye is needed.');
  }
  return { targets: targets, problems: problems };
}
if (typeof window !== 'undefined') window._mfxLocate = _mfxLocate;

async function _mfxFetch() {
  var res = await sheetsGet(state.masterSheetId, _MFX_TAB + '!A1:R');
  var values = (res && res.values) || [];
  return { hdr: values[0] || [], rows: values.slice(1) };
}

async function rrMasterFixupPreview() {
  var box = document.getElementById('master-fixup-results');
  if (!box) return;
  box.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Reading the master sheet…</div>';
  try {
    var g = await _mfxFetch();
    var loc = _mfxLocate(g.hdr, g.rows);
    window._mfxPlan = loc;
    var html = '';
    for (var i = 0; i < loc.targets.length; i++) {
      var t = loc.targets[i];
      html += '<div style="padding:0.5rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.4rem;font-size:0.82rem">'
        + '<strong>' + t.step.label + '</strong><br>'
        + '<span style="color:var(--text-dim)">Row ' + t.row + ' — now: No. ' + t.current.num + ' var ' + (t.current.variation || '(blank)') + ' · ' + t.current.type + ' · ' + t.current.desc.slice(0, 60) + '</span>'
        + '</div>';
    }
    html += '<div style="padding:0.5rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.4rem;font-size:0.82rem"><strong>Master Version tab → clean history, 1.72 on top</strong><br><span style="color:var(--text-dim)">Rewrites rows 1–8 as one row per version and clears the four split entries at rows 1000–1011.</span></div>';
    for (var p = 0; p < loc.problems.length; p++) {
      html += '<div style="padding:0.5rem 0.7rem;border:1.5px solid #e74c3c;border-radius:8px;margin-bottom:0.4rem;font-size:0.82rem;color:var(--t-danger)">' + loc.problems[p] + '</div>';
    }
    if (loc.targets.length) {
      html += '<button onclick="rrMasterFixupApply()" style="margin-top:0.4rem;padding:0.55rem 1.1rem;border-radius:8px;border:none;background:#e74c3c;color:var(--on-accent);font-family:var(--font-body);font-size:0.85rem;font-weight:700;cursor:pointer">Apply ' + loc.targets.length + ' step' + (loc.targets.length === 1 ? '' : 's') + ' + version 1.72</button>';
    } else {
      html += '<div style="color:var(--text-dim);font-size:0.82rem;margin-top:0.4rem">Nothing to apply.</div>';
    }
    box.innerHTML = html;
  } catch (e) {
    box.innerHTML = '<div style="color:var(--t-danger);font-size:0.85rem">Could not read the master sheet: ' + String(e && e.message || e).replace(/</g, '&lt;') + '</div>';
  }
}

var _mfxBusy = false;
async function rrMasterFixupApply() {
  if (_mfxBusy) return;
  _mfxBusy = true;
  var box = document.getElementById('master-fixup-results');
  var log = [];
  // v0.9.1339 (Brad: "the text color here is terrible"): these lines used to
  // set no colour and inherited the card's muted tone — near-invisible on the
  // cream background. State the colour; do not inherit it.
  function say(m) { log.push(m); if (box) box.innerHTML = log.map(function (x) { return '<div style="font-size:0.82rem;margin-bottom:0.25rem;color:var(--text)">' + x + '</div>'; }).join(''); }
  var okAll = true;
  try {
    var plan = window._mfxPlan;
    if (!plan || !plan.targets || !plan.targets.length) { say('No previewed plan — run Preview first.'); _mfxBusy = false; return; }
    var _behind = await _rrMvToolBehind('1.72');
    if (_behind) { say('⚠ Stopped — the master is already past version 1.72' + (typeof _behind === 'string' ? ' (it is at ' + rrEsc(_behind) + ')' : ' (or its Master Version tab could not be read)') + '. This one-time fix-up is finished; nothing was written.'); _mfxBusy = false; return; }
    // Cell writes first, delete LAST (a delete moves every row beneath it).
    var writes = plan.targets.filter(function (t) { return !t.step.del; });
    var dels   = plan.targets.filter(function (t) { return t.step.del; });
    for (var i = 0; i < writes.length; i++) {
      var t = writes[i];
      // Re-verify the row RIGHT NOW — content, not memory: variation AND
      // content anchor, because two rows can share a number (55 does).
      // The write itself then goes through rrVerifiedRowUpdate — the app's
      // ONE guarded writer (§234) — which re-checks column A at write time
      // and refuses if the row moved.
      var re = await sheetsGet(state.masterSheetId, _MFX_TAB + '!A' + t.row + ':R' + t.row);
      var row = ((re && re.values) || [[]])[0] || [];
      var numNow = String(row[0] == null ? '' : row[0]).trim();
      var varNow = String(row[10] == null ? '' : row[10]).trim();
      var aIdx = (t.step.anchorCol === 'COTT Code') ? 16 : 1;
      var anchorNow = String(row[aIdx] == null ? '' : row[aIdx]).trim();
      if (numNow !== t.step.num || varNow !== t.step.variation || anchorNow !== t.step.anchorVal) {
        okAll = false; say('⚠ SKIPPED (row ' + t.row + ' changed): ' + t.step.label); continue;
      }
      var cols = Object.keys(t.step.set), landed = true;
      for (var c = 0; c < cols.length; c++) {
        var w1 = await rrVerifiedRowUpdate(state.masterSheetId, _MFX_TAB, t.row,
          "'" + _MFX_TAB + "'!" + cols[c] + t.row, [[t.step.set[cols[c]]]],
          { num: t.step.num }, 'master sheet');
        if (w1 !== true) { landed = false; break; }
      }
      if (!landed) { okAll = false; say('⚠ SKIPPED (row ' + t.row + ' moved at write time): ' + t.step.label); continue; }
      say('✓ ' + t.step.label + ' (row ' + t.row + ')');
    }
    for (var d = 0; d < dels.length; d++) {
      var td = dels[d];
      var re2 = await sheetsGet(state.masterSheetId, _MFX_TAB + '!A' + td.row + ':R' + td.row);
      var row2 = ((re2 && re2.values) || [[]])[0] || [];
      var numNow2 = String(row2[0] == null ? '' : row2[0]).trim();
      var typeNow2 = String(row2[1] == null ? '' : row2[1]).trim();
      if (numNow2 !== td.step.num || typeNow2 !== td.step.anchorVal) {
        okAll = false; say('⚠ SKIPPED delete (row ' + td.row + ' changed since preview): ' + td.step.label); continue;
      }
      // sheetsDeleteRow REQUIRES the expected identity and re-checks column A
      // itself (rrRowStillIs) before deleting — our stronger A+B check above,
      // then its own, belt and braces.
      var deleted = await sheetsDeleteRow(state.masterSheetId, _MFX_TAB, td.row, { itemNum: td.step.num, inventoryId: '' });
      if (deleted) say('✓ ' + td.step.label + ' (row ' + td.row + ' deleted)');
      else { okAll = false; say('⚠ Delete refused for row ' + td.row); }
    }
    // Version tab: clean history + clear the split entries.
    await sheetsUpdate(state.masterSheetId, "'Master Version'!A1:C8", _MFX_HISTORY);
    var blanks = []; for (var b = 0; b < 12; b++) blanks.push(['', '', '']);
    await sheetsUpdate(state.masterSheetId, "'Master Version'!A1000:C1011", blanks);
    say('✓ Master Version tab: one row per version, 1.72 on top');
    if (okAll) {
      localStorage.setItem(_MFX_DONE_KEY, '1');
      say('<strong>Done. The live sheet now matches the LIVE workbook at version 1.72.</strong> This card will disappear.');
    } else {
      say('<strong>Finished with skipped steps — the card stays until everything applies cleanly. Run Preview again to see what remains.</strong>');
    }
  } catch (e) {
    say('⚠ Stopped: ' + String(e && e.message || e).replace(/</g, '&lt;'));
  } finally {
    _mfxBusy = false;
  }
}
if (typeof window !== 'undefined') {
  window.rrMasterFixupPreview = rrMasterFixupPreview;
  window.rrMasterFixupApply = rrMasterFixupApply;
}

// ═══════════════════════════════════════════════════════════════════
// v0.9.1339 — MASTER VERSION TIDY (one-time).
//
// v1338 left the version tab correct in CONTENT and wrong in two ways
// that only show up when something reads it:
//   • oldest-first, so the app's "row 2 is the current version" read
//     announced v60 on a 1.72 sheet (the reader is order-proof now, but
//     a human reading the tab still wants the newest on top);
//   • written with valueInputOption=USER_ENTERED, so Sheets helpfully
//     turned "1.70" into the number 1.7 and the dates into serials —
//     Preferences showed "sheet v60 (46230)".
//   • one stray note survived the sweep at row 1012 (the clear stopped
//     at 1011 — the old mess ran one row further than I measured).
//
// Leading apostrophes force TEXT under USER_ENTERED; Sheets strips them
// on read, so the app still sees "1.70", not "'1.70".
// ═══════════════════════════════════════════════════════════════════

var _MVT_DONE_KEY = 'rr_master_vtidy_172_done';
// NEWEST FIRST. Versions and dates carry a leading apostrophe so Sheets
// stores them as text — without it "1.70" becomes 1.7 and "2026-08-05"
// becomes 46239.
var _MVT_HISTORY = [
  ['Version', 'Date', 'Notes'],
  ["'1.72", "'2026-08-05", 'Five duplicate number+variation rows resolved in Lionel PW - Items: 1130T restored row -> base (variation blanked); 2243 orange-shell A unit -> var 5; 2245 factory-error Texas Special -> var 5; 50 no-lettering Gang Car -> var 7 + type corrected to Motorized Unit; 55 box row removed from Items (its box remains in Lionel PW - Boxes). Master Version tab tidied to one row per version, NEWEST FIRST. Matches workbook "TheRailRoster Master List - LIVE.xlsx". RULE: bump this version with every master upload, one row per version, newest on top, and keep it matching the workbook.'],
  ["'1.71", "'2026-08-01", 'Weaver O: new column "Run Commissioned By" - who ordered each special run, from the Weaver Ultra Line production list. Blank means regular Weaver catalogue production. Contact details in the source were deliberately not imported.'],
  ["'1.70", "'2026-08-01", 'Weaver O: removed a duplicated header row sitting in the data at row 4010, which the app would have loaded as an item called "Item Number".'],
  ["'1.69", "'2026-08-01", 'Stamped Markings: 6464-125 and 3530 read (the model photos were never the FIRST image at their anchor); 6431 and 6264 resolved; 2461 and 6830 corrected after re-examining the source. 3424 remains unread - no side view exists.'],
  ["'1.68", "'2026-08-01", 'Stamped Markings populated for Boxcar (317) and Flatcar (257) rows from Cornucopia of Toy Trains photographs. Cabooses unchanged.'],
  ["'1.66", "'2026-07-28", 'Stamped Markings column added to all 28 items tabs; populated for all 224 Lionel postwar caboose rows from COTT photographs plus Variation Details. 6119-100 var 9 road name corrected to D. L. & W.; five en-dash Year Produced cells normalised.'],
  ["'60",   "'2026-07-27", '[workbook lineage] Body Color column added to Lionel PW - Items (2,704 rows). Reserved schema headers (Category / Track Power / MSRP) written in.']
];
// The versions the tab MUST already contain for the rewrite to be safe. If the
// sheet holds a version this list does not know about, someone uploaded a newer
// master and this tool would silently destroy its entry — so it refuses.
var _MVT_EXPECT = ['60', '1.66', '1.68', '1.69', '1.7', '1.70', '1.71', '1.72'];

// PURE: given the tab's rows (data only, sheet row = index + 2), work out what
// the tidy would do. { versionsFound, strayRows, unknown, lastContentRow }.
function _mvtInspect(rows) {
  var versionsFound = [], strayRows = [], unknown = [], lastContentRow = 1;
  for (var i = 0; i < (rows || []).length; i++) {
    var r = rows[i] || [];
    var a = String(r[0] == null ? '' : r[0]).trim();
    var b = String(r[1] == null ? '' : r[1]).trim();
    var c = String(r[2] == null ? '' : r[2]).trim();
    if (!a && !b && !c) continue;
    var sheetRow = i + 2;
    lastContentRow = sheetRow;
    if (a && /^[0-9]+(\.[0-9]+)*$/.test(a)) {
      versionsFound.push(a);
      if (_MVT_EXPECT.indexOf(a) === -1) unknown.push(a + ' (row ' + sheetRow + ')');
    } else {
      // Content with no version in column A — a stray, wherever it sits.
      strayRows.push(sheetRow);
    }
  }
  return { versionsFound: versionsFound, strayRows: strayRows, unknown: unknown, lastContentRow: lastContentRow };
}
if (typeof window !== 'undefined') window._mvtInspect = _mvtInspect;

async function rrVersionTidyPreview() {
  var box = document.getElementById('version-tidy-results');
  if (!box) return;
  box.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Reading the Master Version tab…</div>';
  try {
    var res = await sheetsGet(state.masterSheetId, "'Master Version'!A2:C1200");
    var rows = (res && res.values) || [];
    var ins = _mvtInspect(rows);
    window._mvtPlan = ins;
    var cur = rows[0] || [];
    var html = '';
    html += '<div style="padding:0.5rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.4rem;font-size:0.82rem;color:var(--text)">'
      + '<strong>Now</strong><br><span style="color:var(--text-dim)">Row 2 (what the old code called "the current version") holds <strong>'
      + rrEsc(String(cur[0] == null ? '(blank)' : cur[0])) + '</strong> — ' + ins.versionsFound.length + ' version rows'
      + (ins.strayRows.length ? ', plus ' + ins.strayRows.length + ' stray row' + (ins.strayRows.length === 1 ? '' : 's') + ' (row ' + ins.strayRows.slice(0, 6).join(', ') + ')' : ', no strays')
      + '.</span></div>';
    html += '<div style="padding:0.5rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.4rem;font-size:0.82rem;color:var(--text)">'
      + '<strong>After</strong><br><span style="color:var(--text-dim)">Rows 1–8: header, then <strong>1.72</strong> on top, down to 60. Versions and dates written as text, so 1.70 stays 1.70 and the date reads 2026-08-05 instead of 46239. Everything below row 8 cleared.</span></div>';
    if (ins.unknown.length) {
      html += '<div style="padding:0.5rem 0.7rem;border:1.5px solid #e74c3c;border-radius:8px;margin-bottom:0.4rem;font-size:0.82rem;color:var(--t-danger)">'
        + 'REFUSING: this tab holds a version this tool does not know about — ' + rrEsc(ins.unknown.join(', '))
        + '. A newer master may have been uploaded. Nothing will be written.</div>';
    } else {
      html += '<button onclick="rrVersionTidyApply()" style="margin-top:0.4rem;padding:0.55rem 1.1rem;border-radius:8px;border:none;background:#e74c3c;color:var(--on-accent);font-family:var(--font-body);font-size:0.85rem;font-weight:700;cursor:pointer">Apply the tidy-up</button>';
    }
    box.innerHTML = html;
  } catch (e) {
    box.innerHTML = '<div style="color:var(--t-danger);font-size:0.85rem">Could not read the Master Version tab: ' + rrEsc(String(e && e.message || e)) + '</div>';
  }
}

var _mvtBusy = false;
async function rrVersionTidyApply() {
  if (_mvtBusy) return;
  _mvtBusy = true;
  var box = document.getElementById('version-tidy-results');
  var log = [];
  function say(m) { log.push(m); if (box) box.innerHTML = log.map(function (x) { return '<div style="font-size:0.82rem;margin-bottom:0.25rem;color:var(--text)">' + x + '</div>'; }).join(''); }
  try {
    if (!window._mvtPlan) { say('No previewed plan — run Preview first.'); _mvtBusy = false; return; }
    // Re-verify RIGHT NOW, against the sheet, not against the preview: an
    // unknown version appearing between preview and apply is exactly the case
    // where a blind rewrite would destroy someone's upload.
    var res = await sheetsGet(state.masterSheetId, "'Master Version'!A2:C1200");
    var rows = (res && res.values) || [];
    var ins = _mvtInspect(rows);
    if (ins.unknown.length) {
      say('⚠ Stopped — the tab holds an unknown version (' + rrEsc(ins.unknown.join(', ')) + '). Nothing was written.');
      _mvtBusy = false; return;
    }
    await sheetsUpdate(state.masterSheetId, "'Master Version'!A1:C8", _MVT_HISTORY);
    say('✓ History rewritten newest-first — 1.72 on top, versions and dates as text');
    // Clear everything below the history, out to the last row that actually
    // holds anything. A blank block sized to real content, not to a guess.
    var lastRow = Math.max(ins.lastContentRow, 8);
    if (lastRow > 8) {
      var blanks = [];
      for (var r = 9; r <= lastRow; r++) blanks.push(['', '', '']);
      await sheetsUpdate(state.masterSheetId, "'Master Version'!A9:C" + lastRow, blanks);
      say('✓ Cleared ' + blanks.length + ' row' + (blanks.length === 1 ? '' : 's') + ' below the history (through row ' + lastRow + ')');
    } else {
      say('✓ Nothing below the history to clear');
    }
    localStorage.setItem(_MVT_DONE_KEY, '1');
    say('<strong>Done. Preferences will say sheet v1.72 (2026-08-05) on the next load.</strong> This card will disappear.');
  } catch (e) {
    say('⚠ Stopped: ' + rrEsc(String(e && e.message || e)));
  } finally {
    _mvtBusy = false;
  }
}
if (typeof window !== 'undefined') {
  window.rrVersionTidyPreview = rrVersionTidyPreview;
  window.rrVersionTidyApply = rrVersionTidyApply;
}

// ═══════════════════════════════════════════════════════════════════
// v0.9.1345 — MASTER FIX-UP 1.73 (one-time).
//
// Eleven cell writes in Lionel PW - Items. No rows added, none removed —
// which is why this one has no delete step and no row-shift to reason
// about. Same contract as 1.72 otherwise: read-only preview, every row
// found by CONTENT exactly once, re-verified at write time, writes going
// through rrVerifiedRowUpdate, and the card hides once it lands.
//
// The anchor is the COTT Code. Verified 2026-08-05 against the live tab:
// each of the eleven codes appears exactly ONCE in the whole tab, so the
// locator cannot pick a neighbour even if rows move.
// ═══════════════════════════════════════════════════════════════════

var _M73_TAB = 'Lionel PW - Items';
var _M73_DONE_KEY = 'rr_master_fixup_173_done';
// { num, variation (as it stands NOW), cott, set } — variation '' means the
// cell is currently blank, which is the whole point for 193 / 195 / 455.
var _M73_STEPS = [
  { num: '193',    variation: '', cott: 'A0116', set: '1', label: '193 Water Tower — black superstructure → var 1' },
  { num: '193',    variation: '', cott: 'A0117', set: '2', label: '193 Water Tower — red superstructure → var 2' },
  { num: '195',    variation: '', cott: 'A0680', set: '1', label: '195 Floodlight Tower — 1957, plain top → var 1' },
  { num: '195',    variation: '', cott: 'A0678', set: '2', label: '195 Floodlight Tower — 1958, tan cap → var 2' },
  { num: '195',    variation: '', cott: 'A0679', set: '3', label: '195 Floodlight Tower — 1961, tan cap → var 3' },
  { num: '195',    variation: '', cott: 'A0357', set: '4', label: '195 Floodlight Tower — 1968-69, unpainted → var 4' },
  { num: '455',    variation: '', cott: 'A0585', set: '1', label: '455 Oil Derrick — light pale green → var 1' },
  { num: '455',    variation: '', cott: 'A0156', set: '2', label: '455 Oil Derrick — dark green, red top → var 2' },
  { num: '455',    variation: '', cott: 'A0292', set: '3', label: '455 Oil Derrick — dark green, matching top → var 3' },
  { num: '455',    variation: '', cott: 'A0698', set: '4', label: '455 Oil Derrick — dark green, red top, later → var 4' },
  // The only true collision of the four. Brad's call: the 1953 row (F0179)
  // keeps variation 1 and is NOT touched; the 1959-60 row moves to 2.
  { num: '6511-2', variation: '1', cott: 'F0098', set: '2', label: '6511-2 — 1959-60 red shell → var 2 (the 1953 row keeps var 1)' }
];
// Master Version, newest first — matching the workbook and the tidy tool.
var _M73_VERSION_ROW = ['1.73', '2026-08-05', 'Lionel PW - Items: the last four number+variation collisions from the 08-04 audit resolved. 193 (2), 195 (4) and 455 (4) were real accessory variations that had never been given variation numbers - numbered sequentially in sheet order, which is this tab\'s convention (measured: 186 rows differ from the reference book\'s stated TYPE, 31 match, so book-type numbering is not what this sheet does). 6511-2 had two different flatcars both numbered variation 1: the 1953 plain flatcar (COTT F0179) keeps variation 1, the 1959-60 unpainted red shell (COTT F0098) becomes variation 2. Eleven cells changed; no rows added or removed. Zero number+variation collisions remain on this tab.'];

// PURE locator. Exactly-once on (number, current variation, COTT code) or refuse.
function _m73Locate(hdr, rows) {
  var ci = {}; for (var i = 0; i < hdr.length; i++) ci[hdr[i]] = i;
  function cell(r, name) {
    var idx = ci[name];
    return (idx == null || idx >= r.length || r[idx] == null) ? '' : String(r[idx]).trim();
  }
  var targets = [], problems = [];
  for (var s = 0; s < _M73_STEPS.length; s++) {
    var st = _M73_STEPS[s], hits = [];
    for (var r = 0; r < rows.length; r++) {
      if (cell(rows[r], 'Item Number') !== st.num) continue;
      if (cell(rows[r], 'Variation #') !== st.variation) continue;
      if (cell(rows[r], 'COTT Code') !== st.cott) continue;
      hits.push({ row: r + 2, desc: cell(rows[r], 'Description') });
    }
    if (hits.length === 1) targets.push({ step: st, row: hits[0].row, desc: hits[0].desc });
    else if (hits.length === 0) problems.push(st.label + ' — TARGET NOT FOUND (already fixed, or the sheet changed). Nothing written for this step.');
    else problems.push(st.label + ' — AMBIGUOUS: ' + hits.length + ' rows match. REFUSING this step.');
  }
  return { targets: targets, problems: problems };
}
if (typeof window !== 'undefined') window._m73Locate = _m73Locate;

async function rrMaster173Preview() {
  var box = document.getElementById('master-173-results');
  if (!box) return;
  box.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Reading the master sheet…</div>';
  try {
    var res = await sheetsGet(state.masterSheetId, _M73_TAB + '!A1:R');
    var values = (res && res.values) || [];
    var loc = _m73Locate(values[0] || [], values.slice(1));
    window._m73Plan = loc;
    var html = '';
    for (var i = 0; i < loc.targets.length; i++) {
      var t = loc.targets[i];
      html += '<div style="padding:0.45rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--text)">'
        + '<strong>' + rrEsc(t.step.label) + '</strong><br>'
        + '<span style="color:var(--text-dim)">Row ' + t.row + ' · ' + rrEsc(t.desc.slice(0, 60)) + ' · COTT ' + rrEsc(t.step.cott) + '</span></div>';
    }
    html += '<div style="padding:0.45rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--text)"><strong>Master Version → 1.73 added on top</strong></div>';
    for (var p = 0; p < loc.problems.length; p++) {
      html += '<div style="padding:0.45rem 0.7rem;border:1.5px solid #e74c3c;border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--t-danger)">' + rrEsc(loc.problems[p]) + '</div>';
    }
    html += loc.targets.length
      ? '<button onclick="rrMaster173Apply()" style="margin-top:0.4rem;padding:0.55rem 1.1rem;border-radius:8px;border:none;background:#e74c3c;color:var(--on-accent);font-family:var(--font-body);font-size:0.85rem;font-weight:700;cursor:pointer">Apply ' + loc.targets.length + ' change' + (loc.targets.length === 1 ? '' : 's') + ' + version 1.73</button>'
      : '<div style="color:var(--text-dim);font-size:0.82rem;margin-top:0.4rem">Nothing to apply.</div>';
    box.innerHTML = html;
  } catch (e) {
    box.innerHTML = '<div style="color:var(--t-danger);font-size:0.85rem">Could not read the master sheet: ' + rrEsc(String(e && e.message || e)) + '</div>';
  }
}

var _m73Busy = false;
async function rrMaster173Apply() {
  if (_m73Busy) return;
  _m73Busy = true;
  var box = document.getElementById('master-173-results');
  var log = [];
  function say(m) { log.push(m); if (box) box.innerHTML = log.map(function (x) { return '<div style="font-size:0.82rem;margin-bottom:0.25rem;color:var(--text)">' + x + '</div>'; }).join(''); }
  var okAll = true;
  try {
    var plan = window._m73Plan;
    if (!plan || !plan.targets || !plan.targets.length) { say('No previewed plan — run Preview first.'); _m73Busy = false; return; }
    var _behind = await _rrMvToolBehind('1.73');
    if (_behind) { say('⚠ Stopped — the master is already past version 1.73' + (typeof _behind === 'string' ? ' (it is at ' + rrEsc(_behind) + ')' : ' (or its Master Version tab could not be read)') + '. This one-time fix-up is finished; nothing was written.'); _m73Busy = false; return; }
    for (var i = 0; i < plan.targets.length; i++) {
      var t = plan.targets[i];
      // Re-verify by CONTENT right now: number, the variation as it should
      // still stand, and the COTT code that makes the row unique.
      var re = await sheetsGet(state.masterSheetId, _M73_TAB + '!A' + t.row + ':R' + t.row);
      var row = ((re && re.values) || [[]])[0] || [];
      var numNow = String(row[0] == null ? '' : row[0]).trim();
      var varNow = String(row[10] == null ? '' : row[10]).trim();
      var cottNow = String(row[16] == null ? '' : row[16]).trim();
      if (numNow !== t.step.num || varNow !== t.step.variation || cottNow !== t.step.cott) {
        okAll = false; say('⚠ SKIPPED (row ' + t.row + ' changed): ' + rrEsc(t.step.label)); continue;
      }
      var w = await rrVerifiedRowUpdate(state.masterSheetId, _M73_TAB, t.row,
        "'" + _M73_TAB + "'!K" + t.row, [[t.step.set]], { num: t.step.num }, 'master sheet');
      if (w !== true) { okAll = false; say('⚠ SKIPPED (row ' + t.row + ' moved at write time): ' + rrEsc(t.step.label)); continue; }
      say('✓ ' + rrEsc(t.step.label));
    }
    // Version history: INSERT 1.73 above 1.72 rather than rewriting the tab.
    // The tidy tool already put it newest-first, so this reads rows 2..N,
    // writes 1.73 into row 2 and pushes the rest down by one.
    var mv = await sheetsGet(state.masterSheetId, "'Master Version'!A2:C60");
    var hist = ((mv && mv.values) || []).filter(function (r) { return r && String(r[0] || '').trim(); });
    if (hist.length && String(hist[0][0]).trim() === '1.73') {
      say('✓ Master Version already at 1.73');
    } else {
      var rows73 = [_M73_VERSION_ROW.slice()].concat(hist.map(function (r) {
        return ["'" + String(r[0] == null ? '' : r[0]), "'" + String(r[1] == null ? '' : r[1]), r[2] == null ? '' : r[2]];
      }));
      rows73[0] = ["'" + _M73_VERSION_ROW[0], "'" + _M73_VERSION_ROW[1], _M73_VERSION_ROW[2]];
      await sheetsUpdate(state.masterSheetId, "'Master Version'!A2:C" + (1 + rows73.length), rows73);
      say('✓ Master Version: 1.73 added on top, history preserved');
    }
    if (okAll) {
      localStorage.setItem(_M73_DONE_KEY, '1');
      say('<strong>Done. Zero number+variation collisions remain on Lionel PW - Items.</strong> This card will disappear.');
    } else {
      say('<strong>Finished with skipped steps — the card stays. Run Preview again to see what remains.</strong>');
    }
  } catch (e) {
    say('⚠ Stopped: ' + rrEsc(String(e && e.message || e)));
  } finally {
    _m73Busy = false;
  }
}
if (typeof window !== 'undefined') {
  window.rrMaster173Preview = rrMaster173Preview;
  window.rrMaster173Apply = rrMaster173Apply;
}

// ═══════════════════════════════════════════════════════════════════
// v0.9.1346 — MASTER FIX-UP 1.74 (one-time). The correction to 1.73.
// Rationale in the card comment above. One cell edited, five rows
// removed, on Lionel PW - Items.
//
// THE GUARD 1.73 DID NOT HAVE, and the reason this file exists:
// _m74Collide() counts number+variation collisions across the WHOLE tab
// from the same rows the locator read. Preview shows the count before
// and after, computed — not asserted in a sentence I wrote. Apply
// re-reads the tab at the end and refuses the done-flag unless 193 and
// 195 actually reached zero. A tool that says "Done" has not been
// verified; this one checks its own work before it claims anything.
// ═══════════════════════════════════════════════════════════════════

var _M74_TAB = 'Lionel PW - Items';
var _M74_DONE_KEY = 'rr_master_fixup_174_done';

// The one sentence the reference book has and COTT does not. Appended to
// the SURVIVING COTT row for the black 193 (A0116, variation 1) before
// the book's own row is removed, so nothing it knew is lost.
var _M74_MERGE = {
  num: '193', variation: '1', cott: 'A0116',
  append: ' · believed to be the first production run, 1953 (reference book)',
  label: '193 black-superstructure tower — carry over the book’s "first production in 1953" note'
};

// The five duplicate reference-book rows. Anchored on Item Number +
// Variation # + Source + Description together: within each item number
// the Tandem and COTT families carry different Source and Description
// values, so this quartet lands on exactly one row or refuses.
var _M74_DELETES = [
  { num: '193', variation: '1', src: 'Tandem', desc: 'Water Tower',      label: '193 — book row "painted RED tower" (COTT A0117 variation 2 describes it)' },
  { num: '193', variation: '2', src: 'Tandem', desc: 'Water Tower',      label: '193 — book row "painted BLACK tower" (COTT A0116 variation 1 describes it)' },
  { num: '195', variation: '1', src: 'Tandem', desc: 'Floodlight Tower', label: '195 — book row, light tan base (COTT A0680 variation 1 describes it)' },
  { num: '195', variation: '2', src: 'Tandem', desc: 'Floodlight Tower', label: '195 — book row, "199 MICROWAVE TOWER" base (COTT A0678 variation 2 describes it)' },
  { num: '195', variation: '3', src: 'Tandem', desc: 'Floodlight Tower', label: '195 — book row, unpainted base (COTT A0357 variation 4 describes it)' }
];

var _M74_VERSION_ROW = ['1.74', '2026-08-05', 'Lionel PW - Items: corrects v1.73 on 193 and 195. Each of those item numbers appears twice on this tab — once from the reference book (Source "Tandem") and once from COTT — and the book family was already numbered 1..N while the COTT family was blank. v1.73 numbered the COTT rows starting at 1 and collided head-on with the book rows, turning 4 collisions into 9. Per the rule that COTT is the ultimate source, the COTT rows and their numbering are kept: 193 has 2 variations, 195 has 4. The five duplicate book rows are removed, after carrying the one detail only the book had (the black 193 is believed to be the first 1953 production) onto the surviving COTT row. 455 is NOT touched — COTT sorts its four by hardware and the book by colour, they do not map one-to-one, and the book documents an apple-green finish COTT does not list; that one is decided separately. One cell edited, five rows deleted. Collisions on 193 and 195: zero. 455 still has four, on purpose.'];

// ── PURE: count number+variation collisions, optionally ignoring rows ──
// `skipRows` holds 1-based sheet row numbers to treat as already gone, so
// the same function answers "before" and "after" without a second read.
function _m74Collide(hdr, rows, skipRows, onlyNums) {
  var ci = {}; for (var i = 0; i < hdr.length; i++) ci[hdr[i]] = i;
  var iNum = ci['Item Number'], iVar = ci['Variation #'];
  var skip = {}; (skipRows || []).forEach(function (r) { skip[r] = true; });
  var seen = {};
  for (var r = 0; r < rows.length; r++) {
    var sheetRow = r + 2;
    if (skip[sheetRow]) continue;
    var row = rows[r];
    var num = (iNum == null || row[iNum] == null) ? '' : String(row[iNum]).trim();
    if (!num) continue;
    if (onlyNums && onlyNums.indexOf(num) === -1) continue;
    var vari = (iVar == null || row[iVar] == null) ? '' : String(row[iVar]).trim();
    var key = num + '|' + vari;
    (seen[key] = seen[key] || []).push(sheetRow);
  }
  var out = [];
  Object.keys(seen).forEach(function (k) { if (seen[k].length > 1) out.push({ key: k, rows: seen[k] }); });
  return out;
}
if (typeof window !== 'undefined') window._m74Collide = _m74Collide;

// ── PURE locator: exactly-once per step, or refuse that step ──
function _m74Locate(hdr, rows) {
  var ci = {}; for (var i = 0; i < hdr.length; i++) ci[hdr[i]] = i;
  function cell(r, name) {
    var idx = ci[name];
    return (idx == null || idx >= r.length || r[idx] == null) ? '' : String(r[idx]).trim();
  }
  var problems = [];

  // The merge target — a COTT row, found by its unique COTT code.
  var mergeHits = [];
  for (var m = 0; m < rows.length; m++) {
    if (cell(rows[m], 'Item Number') !== _M74_MERGE.num) continue;
    if (cell(rows[m], 'Variation #') !== _M74_MERGE.variation) continue;
    if (cell(rows[m], 'COTT Code') !== _M74_MERGE.cott) continue;
    mergeHits.push({ row: m + 2, details: cell(rows[m], 'Variation Details') });
  }
  var merge = null;
  if (mergeHits.length === 1) {
    if (mergeHits[0].details.indexOf('first production run, 1953') !== -1) {
      problems.push(_M74_MERGE.label + ' — already carried over. Skipping (not an error).');
    } else {
      merge = { row: mergeHits[0].row, before: mergeHits[0].details, after: mergeHits[0].details + _M74_MERGE.append };
    }
  } else if (mergeHits.length === 0) {
    problems.push(_M74_MERGE.label + ' — TARGET NOT FOUND. Nothing written for this step.');
  } else {
    problems.push(_M74_MERGE.label + ' — AMBIGUOUS: ' + mergeHits.length + ' rows match. REFUSING this step.');
  }

  // The five deletes.
  var dels = [];
  for (var s = 0; s < _M74_DELETES.length; s++) {
    var st = _M74_DELETES[s], hits = [];
    for (var r = 0; r < rows.length; r++) {
      if (cell(rows[r], 'Item Number') !== st.num) continue;
      if (cell(rows[r], 'Variation #') !== st.variation) continue;
      if (cell(rows[r], 'Source') !== st.src) continue;
      if (cell(rows[r], 'Description') !== st.desc) continue;
      hits.push({ row: r + 2, details: cell(rows[r], 'Variation Details') });
    }
    if (hits.length === 1) dels.push({ step: st, row: hits[0].row, details: hits[0].details });
    else if (hits.length === 0) problems.push(st.label + ' — TARGET NOT FOUND (already removed, or the sheet changed). Nothing deleted for this step.');
    else problems.push(st.label + ' — AMBIGUOUS: ' + hits.length + ' rows match. REFUSING this step.');
  }

  // Deletes run bottom-up so an earlier removal cannot shift a later target.
  dels.sort(function (a, b) { return b.row - a.row; });
  return { merge: merge, dels: dels, problems: problems };
}
if (typeof window !== 'undefined') window._m74Locate = _m74Locate;

async function rrMaster174Preview() {
  var box = document.getElementById('master-174-results');
  if (!box) return;
  box.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Reading the master sheet…</div>';
  try {
    var res = await sheetsGet(state.masterSheetId, _M74_TAB + '!A1:R');
    var values = (res && res.values) || [];
    var hdr = values[0] || [], body = values.slice(1);
    var loc = _m74Locate(hdr, body);
    window._m74Plan = loc;

    var delRows = loc.dels.map(function (d) { return d.row; });
    var before = _m74Collide(hdr, body, [], ['193', '195']);
    var after = _m74Collide(hdr, body, delRows, ['193', '195']);
    var all455 = _m74Collide(hdr, body, delRows, ['455']);

    var html = '';
    if (loc.merge) {
      html += '<div style="padding:0.45rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--text)">'
        + '<strong>' + rrEsc(_M74_MERGE.label) + '</strong><br>'
        + '<span style="color:var(--text-dim)">Row ' + loc.merge.row + ' · Variation Details gains: “' + rrEsc(_M74_MERGE.append.trim()) + '”</span></div>';
    }
    for (var i = 0; i < loc.dels.length; i++) {
      var d = loc.dels[i];
      html += '<div style="padding:0.45rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--text)">'
        + '<strong>DELETE row ' + d.row + ' — ' + rrEsc(d.step.label) + '</strong><br>'
        + '<span style="color:var(--text-dim)">' + rrEsc(d.details.slice(0, 110)) + (d.details.length > 110 ? '…' : '') + '</span></div>';
    }
    html += '<div style="padding:0.45rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--text)">'
      + '<strong>193 + 195 collisions: ' + before.length + ' now → ' + after.length + ' after</strong><br>'
      + '<span style="color:var(--text-dim)">Counted from the rows just read, not assumed. 455 keeps ' + all455.length + ' — left alone on purpose, decided separately.</span></div>';
    html += '<div style="padding:0.45rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--text)"><strong>Master Version → 1.74 added on top</strong></div>';
    for (var p = 0; p < loc.problems.length; p++) {
      html += '<div style="padding:0.45rem 0.7rem;border:1.5px solid #e74c3c;border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--t-danger)">' + rrEsc(loc.problems[p]) + '</div>';
    }
    if (after.length > 0) {
      html += '<div style="padding:0.45rem 0.7rem;border:1.5px solid #e74c3c;border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--t-danger)">'
        + 'These steps would NOT clear 193/195 — ' + after.length + ' collision(s) would remain. Not applying. Tell Claude what the preview says.</div>';
    }
    var canApply = (loc.merge || loc.dels.length) && after.length === 0;
    html += canApply
      ? '<button onclick="rrMaster174Apply()" style="margin-top:0.4rem;padding:0.55rem 1.1rem;border-radius:8px;border:none;background:#e74c3c;color:var(--on-accent);font-family:var(--font-body);font-size:0.85rem;font-weight:700;cursor:pointer">Apply ' + (loc.merge ? '1 edit + ' : '') + loc.dels.length + ' deletion' + (loc.dels.length === 1 ? '' : 's') + ' + version 1.74</button>'
      : '<div style="color:var(--text-dim);font-size:0.82rem;margin-top:0.4rem">Nothing to apply.</div>';
    box.innerHTML = html;
  } catch (e) {
    box.innerHTML = '<div style="color:var(--t-danger);font-size:0.85rem">Could not read the master sheet: ' + rrEsc(String(e && e.message || e)) + '</div>';
  }
}

var _m74Busy = false;
async function rrMaster174Apply() {
  if (_m74Busy) return;
  _m74Busy = true;
  var box = document.getElementById('master-174-results');
  var log = [];
  function say(m) { log.push(m); if (box) box.innerHTML = log.map(function (x) { return '<div style="font-size:0.82rem;margin-bottom:0.25rem;color:var(--text)">' + x + '</div>'; }).join(''); }
  var okAll = true;
  try {
    var plan = window._m74Plan;
    if (!plan || (!plan.merge && !(plan.dels && plan.dels.length))) { say('No previewed plan — run Preview first.'); _m74Busy = false; return; }
    var _behind = await _rrMvToolBehind('1.74');
    if (_behind) { say('⚠ Stopped — the master is already past version 1.74' + (typeof _behind === 'string' ? ' (it is at ' + rrEsc(_behind) + ')' : ' (or its Master Version tab could not be read)') + '. This one-time fix-up is finished; nothing was written.'); _m74Busy = false; return; }

    // 1. The merge FIRST, while every row number in the plan is still valid.
    if (plan.merge) {
      var mr = await sheetsGet(state.masterSheetId, _M74_TAB + '!A' + plan.merge.row + ':R' + plan.merge.row);
      var mrow = ((mr && mr.values) || [[]])[0] || [];
      var mNum = String(mrow[0] == null ? '' : mrow[0]).trim();
      var mVar = String(mrow[10] == null ? '' : mrow[10]).trim();
      var mCott = String(mrow[16] == null ? '' : mrow[16]).trim();
      if (mNum !== _M74_MERGE.num || mVar !== _M74_MERGE.variation || mCott !== _M74_MERGE.cott) {
        okAll = false; say('⚠ SKIPPED the note (row ' + plan.merge.row + ' changed since preview)');
      } else {
        var w = await rrVerifiedRowUpdate(state.masterSheetId, _M74_TAB, plan.merge.row,
          "'" + _M74_TAB + "'!L" + plan.merge.row, [[plan.merge.after]], { num: _M74_MERGE.num }, 'master sheet');
        if (w !== true) { okAll = false; say('⚠ SKIPPED the note (row moved at write time)'); }
        else say('✓ ' + rrEsc(_M74_MERGE.label));
      }
    }

    // 2. Deletes, bottom-up (the locator already sorted them descending).
    for (var d = 0; d < plan.dels.length; d++) {
      var td = plan.dels[d];
      var re = await sheetsGet(state.masterSheetId, _M74_TAB + '!A' + td.row + ':R' + td.row);
      var row = ((re && re.values) || [[]])[0] || [];
      var numNow = String(row[0] == null ? '' : row[0]).trim();
      var varNow = String(row[10] == null ? '' : row[10]).trim();
      var srcNow = String(row[15] == null ? '' : row[15]).trim();
      var descNow = String(row[7] == null ? '' : row[7]).trim();
      if (numNow !== td.step.num || varNow !== td.step.variation || srcNow !== td.step.src || descNow !== td.step.desc) {
        okAll = false; say('⚠ SKIPPED delete (row ' + td.row + ' changed since preview): ' + rrEsc(td.step.label)); continue;
      }
      var deleted = await sheetsDeleteRow(state.masterSheetId, _M74_TAB, td.row, { itemNum: td.step.num, inventoryId: '' });
      if (deleted) say('✓ Deleted row ' + td.row + ' — ' + rrEsc(td.step.label));
      else { okAll = false; say('⚠ Delete refused for row ' + td.row); }
    }

    // 3. Read the tab back and CHECK. The done-flag is earned, not assumed.
    var check = await sheetsGet(state.masterSheetId, _M74_TAB + '!A1:R');
    var cv = (check && check.values) || [];
    var left = _m74Collide(cv[0] || [], cv.slice(1), [], ['193', '195']);
    if (left.length) {
      okAll = false;
      say('⚠ Verified after writing: 193/195 still have ' + left.length + ' collision(s) — ' + rrEsc(left.map(function (c) { return c.key; }).join(', ')));
    } else {
      say('✓ Verified by reading the sheet back: 193 and 195 have zero collisions');
    }

    // 4. Version history — 1.74 on top, newest-first, text-forced.
    var mv = await sheetsGet(state.masterSheetId, "'Master Version'!A2:C60");
    var hist = ((mv && mv.values) || []).filter(function (r) { return r && String(r[0] || '').trim(); });
    if (hist.length && String(hist[0][0]).trim() === '1.74') {
      say('✓ Master Version already at 1.74');
    } else {
      var rows74 = [["'" + _M74_VERSION_ROW[0], "'" + _M74_VERSION_ROW[1], _M74_VERSION_ROW[2]]].concat(hist.map(function (r) {
        return ["'" + String(r[0] == null ? '' : r[0]), "'" + String(r[1] == null ? '' : r[1]), r[2] == null ? '' : r[2]];
      }));
      await sheetsUpdate(state.masterSheetId, "'Master Version'!A2:C" + (1 + rows74.length), rows74);
      say('✓ Master Version: 1.74 added on top, history preserved');
    }

    if (okAll) {
      localStorage.setItem(_M74_DONE_KEY, '1');
      say('<strong>Done, and checked. 193 has 2 variations, 195 has 4, no collisions on either.</strong> 455 is untouched and still has four — that one is coming to you on its own. This card will disappear.');
    } else {
      say('<strong>Finished with skipped steps — the card stays. Run Preview again to see what remains.</strong>');
    }
  } catch (e) {
    say('⚠ Stopped: ' + rrEsc(String(e && e.message || e)));
  } finally {
    _m74Busy = false;
  }
}
if (typeof window !== 'undefined') {
  window.rrMaster174Preview = rrMaster174Preview;
  window.rrMaster174Apply = rrMaster174Apply;
}

// ═══════════════════════════════════════════════════════════════════
// v0.9.1347 — MASTER FIX-UP 1.75 (one-time). The 455 Oil Derrick.
// Rationale in the card comment above. Five rows edited, two removed.
//
// ORDER MATTERS AND IS NOT COSMETIC: rows 1572 and 1573 sit ABOVE every
// row this edits, so deleting them first would shift 1574-1579 up by two
// and every subsequent edit would land on the wrong derrick. Edits run
// first, deletes last and bottom-up. 1.74 has the same shape for the
// same reason.
// ═══════════════════════════════════════════════════════════════════

var _M75_TAB = 'Lionel PW - Items';
var _M75_DONE_KEY = 'rr_master_fixup_175_done';
var _M75_DESC_COTT = '455 Oil Derrick and Pumper';

// ── Book rows that SURVIVE, renumbered onto the end of COTT's sequence.
// Anchored on number + current variation + Source + Description, the same
// quartet 1.74 proved load-bearing.
var _M75_KEEPS = [
  {
    num: '455', variation: '3', src: 'Tandem', desc: 'Oil Derrick',
    newVar: '5', newDesc: _M75_DESC_COTT,
    newDetails: 'dull APPLE GREEN finish with a RED painted "A Frame" at the top.',
    newNotes: 'Reference book variation 3, kept as variation 5 — COTT lists no apple green finish for the 455 anywhere. Book text was truncated on import and has been trimmed to its last complete sentence; the book page is the fix, not this text.',
    label: '455 apple green → variation 5 (COTT has no apple green)'
  },
  {
    num: '455', variation: '4', src: 'Tandem', desc: 'Oil Derrick',
    newVar: '6', newDesc: _M75_DESC_COTT,
    newDetails: 'semi-gloss PALE GREEN finish and an A Frame top that matches this color. This was another factory error and is hard to find.',
    newNotes: 'Reference book variation 4, kept as variation 6 — the book describes a MATCHING pale green top where COTT A0585 (variation 1) describes a RED top on the same pale green derrick. The sources conflict; both are kept so the disagreement stays visible. Book text was truncated on import and has been trimmed to its last complete sentence.',
    label: '455 pale green, matching top → variation 6 (conflicts with COTT A0585’s red top — both kept)'
  }
];

// ── COTT rows that gain the book's better dates. COTT dates three of its
// four as a flat 1950-1954; the book is more specific and that is worth
// keeping even though COTT wins on identity.
var _M75_NOTES = [
  { num: '455', variation: '2', cott: 'A0156', append: ' · reference book: this red top ran 1952–1954', label: '455 var 2 (A0156) — add the book’s 1952–1954 red-top dates' },
  { num: '455', variation: '4', cott: 'A0698', append: ' · reference book: this red top ran 1952–1954', label: '455 var 4 (A0698) — add the book’s 1952–1954 red-top dates' },
  { num: '455', variation: '3', cott: 'A0292', append: ' · reference book: the matching dark green top was the first production, 1950–51, and the most common', label: '455 var 3 (A0292) — add the book’s first-production note' }
];

// ── Book rows COTT already covers, removed.
var _M75_DELETES = [
  { num: '455', variation: '1', src: 'Tandem', desc: 'Oil Derrick', label: '455 — book row, dark green with RED top (COTT A0156 and A0698 both describe it, split by mounting holes and bulb cover)' },
  { num: '455', variation: '2', src: 'Tandem', desc: 'Oil Derrick', label: '455 — book row, dark green with MATCHING top (COTT A0292 describes it)' }
];

var _M75_VERSION_ROW = ['1.75', '2026-08-05', 'Lionel PW - Items: the 455 Oil Derrick settled. COTT and the reference book split this item differently — COTT by hardware (winch base, mounting holes, flat vs ridged bulb cover), the book by paint — so the two families do not map one-to-one and the COTT-wins rule could not be applied mechanically. Brad\'s call: keep COTT\'s four as variations 1-4 AND the two the book adds. The book\'s dull apple green becomes variation 5 (COTT lists no apple green). The book\'s semi-gloss pale green with a matching top becomes variation 6; COTT A0585 is also pale green but with a RED top, so the two sources conflict and both are kept rather than one being silently dropped. The two book rows COTT already covers are deleted: dark green with a red top (COTT A0156 and A0698 split it by mounting holes) and dark green with a matching top (COTT A0292). The book\'s more precise dates move onto the COTT rows - red top 1952-54, matching dark green top first production 1950-51 and most common. Note: the book text for the surviving rows was truncated on import and has been trimmed to its last complete sentence, not restored. Five rows edited, two deleted. 455 now has variations 1-6, each once, no collisions.'];

// ── PURE locator. Every step exactly-once or that step refuses. ──
function _m75Locate(hdr, rows) {
  var ci = {}; for (var i = 0; i < hdr.length; i++) ci[hdr[i]] = i;
  function cell(r, name) {
    var idx = ci[name];
    return (idx == null || idx >= r.length || r[idx] == null) ? '' : String(r[idx]).trim();
  }
  var problems = [], keeps = [], notes = [], dels = [];

  function findOne(match) {
    var hits = [];
    for (var r = 0; r < rows.length; r++) if (match(rows[r])) hits.push({ row: r + 2, row0: rows[r] });
    return hits;
  }

  for (var k = 0; k < _M75_KEEPS.length; k++) {
    (function (st) {
      var hits = findOne(function (r) {
        return cell(r, 'Item Number') === st.num && cell(r, 'Variation #') === st.variation
          && cell(r, 'Source') === st.src && cell(r, 'Description') === st.desc;
      });
      if (hits.length === 1) keeps.push({ step: st, row: hits[0].row, wasDetails: cell(hits[0].row0, 'Variation Details') });
      else if (hits.length === 0) problems.push(st.label + ' — TARGET NOT FOUND (already applied, or the sheet changed). Nothing written for this step.');
      else problems.push(st.label + ' — AMBIGUOUS: ' + hits.length + ' rows match. REFUSING this step.');
    })(_M75_KEEPS[k]);
  }

  for (var n = 0; n < _M75_NOTES.length; n++) {
    (function (st) {
      var hits = findOne(function (r) {
        return cell(r, 'Item Number') === st.num && cell(r, 'Variation #') === st.variation
          && cell(r, 'COTT Code') === st.cott;
      });
      if (hits.length === 1) {
        var cur = cell(hits[0].row0, 'Variation Details');
        if (cur.indexOf('reference book:') !== -1) problems.push(st.label + ' — already carried over. Skipping (not an error).');
        else notes.push({ step: st, row: hits[0].row, before: cur, after: cur + st.append });
      } else if (hits.length === 0) problems.push(st.label + ' — TARGET NOT FOUND. Nothing written for this step.');
      else problems.push(st.label + ' — AMBIGUOUS: ' + hits.length + ' rows match. REFUSING this step.');
    })(_M75_NOTES[n]);
  }

  for (var d = 0; d < _M75_DELETES.length; d++) {
    (function (st) {
      var hits = findOne(function (r) {
        return cell(r, 'Item Number') === st.num && cell(r, 'Variation #') === st.variation
          && cell(r, 'Source') === st.src && cell(r, 'Description') === st.desc;
      });
      if (hits.length === 1) dels.push({ step: st, row: hits[0].row, details: cell(hits[0].row0, 'Variation Details') });
      else if (hits.length === 0) problems.push(st.label + ' — TARGET NOT FOUND (already removed, or the sheet changed). Nothing deleted for this step.');
      else problems.push(st.label + ' — AMBIGUOUS: ' + hits.length + ' rows match. REFUSING this step.');
    })(_M75_DELETES[d]);
  }

  // Deletes bottom-up. Both delete targets sit ABOVE every edited row, so
  // the caller must run edits FIRST — see the header note.
  dels.sort(function (a, b) { return b.row - a.row; });

  // A keep must not be renumbered onto a variation something else holds.
  var delRows = {}; dels.forEach(function (x) { delRows[x.row] = true; });
  for (var kk = 0; kk < keeps.length; kk++) {
    var want = keeps[kk].step.newVar, clash = [];
    for (var r2 = 0; r2 < rows.length; r2++) {
      var sheetRow = r2 + 2;
      if (sheetRow === keeps[kk].row || delRows[sheetRow]) continue;
      if (cell(rows[r2], 'Item Number') === '455' && cell(rows[r2], 'Variation #') === want) clash.push(sheetRow);
    }
    if (clash.length) problems.push(keeps[kk].step.label + ' — REFUSING: variation ' + want + ' is already used by row ' + clash.join(', ') + '.');
  }

  return { keeps: keeps, notes: notes, dels: dels, problems: problems };
}
if (typeof window !== 'undefined') window._m75Locate = _m75Locate;

// PURE: what variation numbers does 455 end up holding? Answers "did it
// actually work" without trusting any step's own report.
function _m75Shape(hdr, rows, skipRows) {
  var ci = {}; for (var i = 0; i < hdr.length; i++) ci[hdr[i]] = i;
  var skip = {}; (skipRows || []).forEach(function (r) { skip[r] = true; });
  var vars = {};
  for (var r = 0; r < rows.length; r++) {
    if (skip[r + 2]) continue;
    var num = (ci['Item Number'] == null || rows[r][ci['Item Number']] == null) ? '' : String(rows[r][ci['Item Number']]).trim();
    if (num !== '455') continue;
    var v = (ci['Variation #'] == null || rows[r][ci['Variation #']] == null) ? '' : String(rows[r][ci['Variation #']]).trim();
    (vars[v] = vars[v] || []).push(r + 2);
  }
  var keys = Object.keys(vars).sort();
  var dupes = keys.filter(function (k) { return vars[k].length > 1; });
  return { variations: keys, dupes: dupes, count: keys.length };
}
if (typeof window !== 'undefined') window._m75Shape = _m75Shape;

async function rrMaster175Preview() {
  var box = document.getElementById('master-175-results');
  if (!box) return;
  box.innerHTML = '<div style="color:var(--text-dim);font-size:0.85rem">Reading the master sheet…</div>';
  try {
    var res = await sheetsGet(state.masterSheetId, _M75_TAB + '!A1:R');
    var values = (res && res.values) || [];
    var hdr = values[0] || [], body = values.slice(1);
    var loc = _m75Locate(hdr, body);
    window._m75Plan = loc;

    var html = '';
    for (var k = 0; k < loc.keeps.length; k++) {
      var kp = loc.keeps[k];
      html += '<div style="padding:0.45rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--text)">'
        + '<strong>KEEP row ' + kp.row + ' — ' + rrEsc(kp.step.label) + '</strong><br>'
        + '<span style="color:var(--text-dim)">Variation ' + rrEsc(kp.step.variation) + ' → ' + rrEsc(kp.step.newVar)
        + ' · name → “' + rrEsc(kp.step.newDesc) + '”<br>text trimmed to: “' + rrEsc(kp.step.newDetails) + '”</span></div>';
    }
    for (var n = 0; n < loc.notes.length; n++) {
      var nt = loc.notes[n];
      html += '<div style="padding:0.45rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--text)">'
        + '<strong>' + rrEsc(nt.step.label) + '</strong><br>'
        + '<span style="color:var(--text-dim)">Row ' + nt.row + ' gains: “' + rrEsc(nt.step.append.trim()) + '”</span></div>';
    }
    for (var d = 0; d < loc.dels.length; d++) {
      var dl = loc.dels[d];
      html += '<div style="padding:0.45rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--text)">'
        + '<strong>DELETE row ' + dl.row + ' — ' + rrEsc(dl.step.label) + '</strong><br>'
        + '<span style="color:var(--text-dim)">' + rrEsc(dl.details.slice(0, 110)) + (dl.details.length > 110 ? '…' : '') + '</span></div>';
    }

    var before = _m75Shape(hdr, body, []);
    html += '<div style="padding:0.45rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--text)">'
      + '<strong>455 now holds variations: ' + rrEsc(before.variations.join(', ') || '(blank)') + '</strong>'
      + (before.dupes.length ? '<br><span style="color:var(--t-danger)">duplicated: ' + rrEsc(before.dupes.join(', ')) + '</span>' : '')
      + '<br><span style="color:var(--text-dim)">After this runs it should hold 1, 2, 3, 4, 5, 6 — each once. Checked by reading the sheet back before this card is allowed to disappear.</span></div>';
    html += '<div style="padding:0.45rem 0.7rem;border:1px solid var(--border);border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--text)"><strong>Master Version → 1.75 added on top</strong></div>';
    for (var p = 0; p < loc.problems.length; p++) {
      html += '<div style="padding:0.45rem 0.7rem;border:1.5px solid #e74c3c;border-radius:8px;margin-bottom:0.35rem;font-size:0.82rem;color:var(--t-danger)">' + rrEsc(loc.problems[p]) + '</div>';
    }
    var work = loc.keeps.length + loc.notes.length + loc.dels.length;
    html += work
      ? '<button onclick="rrMaster175Apply()" style="margin-top:0.4rem;padding:0.55rem 1.1rem;border-radius:8px;border:none;background:#e74c3c;color:var(--on-accent);font-family:var(--font-body);font-size:0.85rem;font-weight:700;cursor:pointer">Apply ' + (loc.keeps.length + loc.notes.length) + ' edit' + ((loc.keeps.length + loc.notes.length) === 1 ? '' : 's') + ' + ' + loc.dels.length + ' deletion' + (loc.dels.length === 1 ? '' : 's') + ' + version 1.75</button>'
      : '<div style="color:var(--text-dim);font-size:0.82rem;margin-top:0.4rem">Nothing to apply.</div>';
    box.innerHTML = html;
  } catch (e) {
    box.innerHTML = '<div style="color:var(--t-danger);font-size:0.85rem">Could not read the master sheet: ' + rrEsc(String(e && e.message || e)) + '</div>';
  }
}

var _m75Busy = false;
async function rrMaster175Apply() {
  if (_m75Busy) return;
  _m75Busy = true;
  var box = document.getElementById('master-175-results');
  var log = [];
  function say(m) { log.push(m); if (box) box.innerHTML = log.map(function (x) { return '<div style="font-size:0.82rem;margin-bottom:0.25rem;color:var(--text)">' + x + '</div>'; }).join(''); }
  var okAll = true;
  try {
    var plan = window._m75Plan;
    if (!plan || !(plan.keeps.length || plan.notes.length || plan.dels.length)) { say('No previewed plan — run Preview first.'); _m75Busy = false; return; }
    var _behind = await _rrMvToolBehind('1.75');
    if (_behind) { say('⚠ Stopped — the master is already past version 1.75' + (typeof _behind === 'string' ? ' (it is at ' + rrEsc(_behind) + ')' : ' (or its Master Version tab could not be read)') + '. This one-time fix-up is finished; nothing was written.'); _m75Busy = false; return; }

    // 1. RENUMBERED BOOK ROWS — while every row number is still valid.
    for (var k = 0; k < plan.keeps.length; k++) {
      var kp = plan.keeps[k];
      var kr = await sheetsGet(state.masterSheetId, _M75_TAB + '!A' + kp.row + ':R' + kp.row);
      var krow = ((kr && kr.values) || [[]])[0] || [];
      if (String(krow[0] == null ? '' : krow[0]).trim() !== kp.step.num
       || String(krow[10] == null ? '' : krow[10]).trim() !== kp.step.variation
       || String(krow[15] == null ? '' : krow[15]).trim() !== kp.step.src
       || String(krow[7] == null ? '' : krow[7]).trim() !== kp.step.desc) {
        okAll = false; say('⚠ SKIPPED (row ' + kp.row + ' changed since preview): ' + rrEsc(kp.step.label)); continue;
      }
      var landed = true;
      var writes = [
        ['H', kp.step.newDesc], ['K', kp.step.newVar],
        ['L', kp.step.newDetails], ['N', kp.step.newNotes]
      ];
      for (var w = 0; w < writes.length; w++) {
        var ok = await rrVerifiedRowUpdate(state.masterSheetId, _M75_TAB, kp.row,
          "'" + _M75_TAB + "'!" + writes[w][0] + kp.row, [[writes[w][1]]], { num: kp.step.num }, 'master sheet');
        if (ok !== true) { landed = false; break; }
      }
      if (!landed) { okAll = false; say('⚠ SKIPPED (row ' + kp.row + ' moved at write time): ' + rrEsc(kp.step.label)); continue; }
      say('✓ ' + rrEsc(kp.step.label));
    }

    // 2. THE BOOK'S DATES onto the COTT rows.
    for (var n = 0; n < plan.notes.length; n++) {
      var nt = plan.notes[n];
      var nr = await sheetsGet(state.masterSheetId, _M75_TAB + '!A' + nt.row + ':R' + nt.row);
      var nrow = ((nr && nr.values) || [[]])[0] || [];
      if (String(nrow[0] == null ? '' : nrow[0]).trim() !== nt.step.num
       || String(nrow[16] == null ? '' : nrow[16]).trim() !== nt.step.cott) {
        okAll = false; say('⚠ SKIPPED note (row ' + nt.row + ' changed since preview): ' + rrEsc(nt.step.label)); continue;
      }
      var okn = await rrVerifiedRowUpdate(state.masterSheetId, _M75_TAB, nt.row,
        "'" + _M75_TAB + "'!L" + nt.row, [[nt.after]], { num: nt.step.num }, 'master sheet');
      if (okn !== true) { okAll = false; say('⚠ SKIPPED note (row moved at write time): ' + rrEsc(nt.step.label)); continue; }
      say('✓ ' + rrEsc(nt.step.label));
    }

    // 3. DELETES LAST, bottom-up. These rows sit above everything edited.
    for (var d = 0; d < plan.dels.length; d++) {
      var td = plan.dels[d];
      var re = await sheetsGet(state.masterSheetId, _M75_TAB + '!A' + td.row + ':R' + td.row);
      var row = ((re && re.values) || [[]])[0] || [];
      if (String(row[0] == null ? '' : row[0]).trim() !== td.step.num
       || String(row[10] == null ? '' : row[10]).trim() !== td.step.variation
       || String(row[15] == null ? '' : row[15]).trim() !== td.step.src
       || String(row[7] == null ? '' : row[7]).trim() !== td.step.desc) {
        okAll = false; say('⚠ SKIPPED delete (row ' + td.row + ' changed since preview): ' + rrEsc(td.step.label)); continue;
      }
      var deleted = await sheetsDeleteRow(state.masterSheetId, _M75_TAB, td.row, { itemNum: td.step.num, inventoryId: '' });
      if (deleted) say('✓ Deleted row ' + td.row + ' — ' + rrEsc(td.step.label));
      else { okAll = false; say('⚠ Delete refused for row ' + td.row); }
    }

    // 4. READ IT BACK. 455 must hold 1-6, each exactly once.
    var check = await sheetsGet(state.masterSheetId, _M75_TAB + '!A1:R');
    var cv = (check && check.values) || [];
    var shape = _m75Shape(cv[0] || [], cv.slice(1), []);
    var want = '1,2,3,4,5,6';
    if (shape.variations.join(',') !== want || shape.dupes.length) {
      okAll = false;
      say('⚠ Verified after writing: 455 holds ' + rrEsc(shape.variations.join(', ') || '(nothing)')
        + (shape.dupes.length ? ' with ' + rrEsc(shape.dupes.join(', ')) + ' duplicated' : '') + ' — expected 1, 2, 3, 4, 5, 6');
    } else {
      say('✓ Verified by reading the sheet back: 455 holds variations 1–6, each once');
    }

    // 5. Version history — 1.75 on top, newest-first, text-forced.
    var mv = await sheetsGet(state.masterSheetId, "'Master Version'!A2:C60");
    var hist = ((mv && mv.values) || []).filter(function (r) { return r && String(r[0] || '').trim(); });
    if (hist.length && String(hist[0][0]).trim() === '1.75') {
      say('✓ Master Version already at 1.75');
    } else {
      var rows75 = [["'" + _M75_VERSION_ROW[0], "'" + _M75_VERSION_ROW[1], _M75_VERSION_ROW[2]]].concat(hist.map(function (r) {
        return ["'" + String(r[0] == null ? '' : r[0]), "'" + String(r[1] == null ? '' : r[1]), r[2] == null ? '' : r[2]];
      }));
      await sheetsUpdate(state.masterSheetId, "'Master Version'!A2:C" + (1 + rows75.length), rows75);
      say('✓ Master Version: 1.75 added on top, history preserved');
    }

    if (okAll) {
      localStorage.setItem(_M75_DONE_KEY, '1');
      say('<strong>Done, and checked. 455 has six variations: COTT’s four, plus the book’s apple green and its matching-top pale green.</strong> The pale green still disagrees with COTT A0585 about the top colour — that is recorded on the row, not hidden. This card will disappear.');
    } else {
      say('<strong>Finished with skipped steps — the card stays. Run Preview again to see what remains.</strong>');
    }
  } catch (e) {
    say('⚠ Stopped: ' + rrEsc(String(e && e.message || e)));
  } finally {
    _m75Busy = false;
  }
}
if (typeof window !== 'undefined') {
  window.rrMaster175Preview = rrMaster175Preview;
  window.rrMaster175Apply = rrMaster175Apply;
}
