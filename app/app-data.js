// The Rail Roster — app-data.js
// Extracted from app.js in Session 111 (Round 2 Chunk 13).
//
// Contents:
//   • Post-load data patches (_patchMasterData)
//   • Top-level data orchestrator (loadAllData)
//   • Master data loading + parse + dedup (loadMasterData, _fetchMasterTabs,
//     parseMasterRow, _deduplicateMaster, parseMasterRows)
//   • Master index + lookup helpers (_rebuildMasterIndex, findMaster, findAllMaster)
//   • Reference data loaders (loadCatalogRefData, loadISRefData, loadSetData,
//     loadCompanionData, parseCompanionRows, parseSetRows, suggestSets)
//   • Personal data load + cache (loadPersonalData, _cachePersonalData,
//     _loadPersonalFromSheets)
//
// Depends on globals defined in app.js: state, SHEET_TABS, _currentEra,
// _getMasterTabs(), idbGet/idbSet/idbRemove, PERSONAL_HEADERS family,
// MY_SETS_HEADERS, and sheets.js/drive.js helpers; EPHEMERA_TABS + ephCanonType
// come from config.js (v0.9.1843).

// ── Post-load data patches (correct known errors in master sheet) ──
// Phase 3 (Session 159 follow-up): state.forSaleData and state.upgradeData
// are keyed by inventoryId directly. These thin helpers remain in place for
// any callers that still call them — they're just a direct lookup now.
window._fsByInv = function(invId) {
  return invId ? (state.forSaleData || {})[invId] : undefined;
};
window._ugByInv = function(invId) {
  return invId ? (state.upgradeData || {})[invId] : undefined;
};
function _patchMasterData() {
  // Fix 6017: itemType should be 'Caboose' not 'Accessory'
  (state.masterData || []).forEach(m => {
    if (m.itemNum === '6017' && m.itemType === 'Accessory') m.itemType = 'Caboose';
  });

  // Fix set component references — book errors, missing suffixes, COTT X-prefix
  const _setItemFixes = {
    '2046':     '2046W',     // tender, not engine
    '6414-75':  '6414-85',   // book error
    '6476-125': '6476-135',  // book error
    '6438-500': '6436-500',  // book error (wrong base number)
    '6014-325': '6014-335',  // book error
    '6119-110': '6119-100',  // book error
    '6462':     '6462-1',    // bare number needs suffix
    '6476':     '6476-25',   // bare number needs suffix
    '6112':     '6112-1',    // bare number needs suffix
    '1004':     'X1004',     // COTT X-prefix
    '6004':     'X6004',     // COTT X-prefix
    '2454':     'X2454',     // COTT X-prefix
  };
  const _fixItem = (v) => _setItemFixes[v] || v;
  (state.setData || []).forEach(s => {
    if (typeof rrSetEra === 'function' && rrSetEra(s) !== 'pw') return;   // 2026-11-15 (prewarsets): these are the Postwar book's fixes — never another era's numbers
    if (s.steam)       s.steam       = _fixItem(s.steam);
    if (s.tender)      s.tender      = _fixItem(s.tender);
    if (s.dieselPow)   s.dieselPow   = _fixItem(s.dieselPow);
    if (s.dieselB)     s.dieselB     = _fixItem(s.dieselB);
    if (s.dieselDummy) s.dieselDummy = _fixItem(s.dieselDummy);
    s.items = s.items.map(_fixItem);
  });

  // Fix 726 RR: remove stale V7/V8 under 726 if 726RR already has COTT entries
  var has726RR = (state.masterData || []).some(m => m.itemNum === '726RR' && m.source === 'COTT');
  if (has726RR) {
    state.masterData = (state.masterData || []).filter(m =>
      !(m.itemNum === '726' && /\bRR\b/.test(m.description))
    );
    _rebuildMasterIndex();
  }
}

async function loadAllData() {
  showLoading();
  // v0.9.840 (Phase C): subscription/trial check rides behind every full
  // load — non-blocking, fail-open, dark until the backend enforce flag.
  // v0.9.1892: 2500 → 600 ms. From launch this answer decides whether a new
  // or lapsed account sees the welcome / lock screen, so it should not sit
  // behind the app for seconds. It is a separate request, so loading is not
  // slowed by it.
  // v0.9.1900: 600 ms → at once, through rrSubGateStart (vault.js), which also
  // keeps the app covered for an account it cannot yet vouch for, so a new
  // account sees the welcome screen and never the app or the Dispatch Board
  // flashing first (Brad's phone test, 2026-10-08).
  try {
    if (typeof rrSubGateStart === 'function') rrSubGateStart();
    else if (typeof subCheck === 'function') subCheck();
  } catch (e) {}
  try {
    loadUserDefinedTabs();
    // Audit NEW #9: also sync from sheet metadata so custom tabs survive
    // across devices. Fires once per load — idempotent.
    if (state.personalSheetId && typeof syncUserDefinedTabsFromSheet === 'function') {
      syncUserDefinedTabsFromSheet(state.personalSheetId).catch(function(e) {
        console.warn('[UserTabs initial sync]', e && e.message);
      });
    }
    // Session 116: 'all' meta-era has its own orchestrator that
    // hydrates from per-era IDB caches in parallel and refreshes
    // each era from Sheets in sequence in the background.
    if (_currentEra === 'all' && typeof loadAllErasMode === 'function') {
      await loadAllErasMode();   // v0.9.1818: reads the Master Version itself, before deciding what to refresh
      _patchMasterData();
      buildApp(); if (typeof _auditCatalogResolution === 'function') setTimeout(_auditCatalogResolution, 1500);
      try { if (typeof rrCollectionsBoot === 'function') rrCollectionsBoot(); } catch (eCB) {}   // v0.9.2071: Pro collections (off unless switched on)
      try { if (typeof window._rrOfflineAppendDrain === 'function') setTimeout(window._rrOfflineAppendDrain, 2500); } catch (eAD) {}
      _scheduleLookupIndex(6000);   // v0.9.971: full-catalog lookup index (background)
    // v0.9.1535 (Brad: "what about the beta tester sheets, when will they get
      // updated if they are already created?"). Fair question — the answer was
      // "only if they press Sync from Sheet or a button in Preferences", which
      // for a formatting FIX means most people never. applySheetFormatting
      // checks the version stamp itself and returns almost immediately when the
      // sheet is current, so calling it at startup costs one small read for
      // everyone and repairs the sheet exactly once for anyone behind.
      if (typeof applySheetFormatting === 'function' && state.personalSheetId) {
        setTimeout(function () {
          applySheetFormatting(state.personalSheetId)
            .catch(function (e) { console.warn('[startup format check]', e && e.message); });
        }, 15000);
      }
      showOnboarding();
      if (typeof vaultInit === 'function') vaultInit();
      // v0.9.1303: the photo-link autotimer — un-share anything past its deadline.
      if (typeof rrSweepExpiredShares === 'function') setTimeout(rrSweepExpiredShares, 8000);
      // v0.9.1317: the shareable For Sale sheet can't go stale — background re-sync.
      if (typeof rrSellSheetStartupSync === 'function') setTimeout(rrSellSheetStartupSync, 12000);
      if (state.personalSheetId) {
        // v0.9.1266 (R2): the `|| ''` that used to sit on these three turned
        // "driveCache has not been populated on this device yet" into a blank
        // written over the real folder ids in the shared config file. Passing
        // the raw value lets driveWriteConfig tell "I do not know" apart from
        // "erase this" — it drops the unknown and keeps what is on record.
        // trashfolder (2026-11-29): never while the home sheet is in the trash or
        // gone — the search skips the trashed settings file and would make a 2nd.
        if (!(typeof rrHomeSheetHeld === 'function' && rrHomeSheetHeld())) driveWriteConfig({
          personalSheetId: (typeof rrHomeSheet === 'function' ? rrHomeSheet() : state.personalSheetId),   // v0.9.2071: the settings file names the HOME sheet, whatever collection is open
          vaultId: driveCache.vaultId,
          photosId: driveCache.photosId,
          soldPhotosId: driveCache.soldPhotosId,
        }).catch(e => console.warn('Config refresh:', e));
        _maybeRenamePersonalSheet().catch(e => console.warn('Sheet rename:', e));
        // v0.9.1269 (R10): the sheet lock's first-time entry point. See
        // ensureSheetProtection — before this line it had none.
        if (typeof _scheduleProtectionCheck === 'function') _scheduleProtectionCheck(state.personalSheetId);
      }
      return;
    }
    // Single-era mode — load master data (uses cache if fresh) and personal data in parallel
    await Promise.all([loadMasterData(), loadPersonalData(), loadSetData(), loadCompanionData(), loadCatalogRefData(), loadISRefData()]);
    _patchMasterData();
    buildPartnerMap();
    _loadMasterVersion();   // v0.9.1103 — which master sheet is live (fail-silent)
    buildApp(); if (typeof _auditCatalogResolution === 'function') setTimeout(_auditCatalogResolution, 1500);
      try { if (typeof rrCollectionsBoot === 'function') rrCollectionsBoot(); } catch (eCB) {}   // v0.9.2071: Pro collections (off unless switched on)
    // v0.9.1707: single-era boot has no background era loop to settle after —
    // warm the hidden filter dropdowns once the browser is idle (desktop only).
    try { if (typeof rrWarmStale === 'function') rrWarmStale(); } catch (eWarm) {}
    // v0.9.1599: fresh sheet data is finally in hand — offline-added rows
    // (stranded appends) can drain with the duplicate guard armed.
    try { if (typeof window._rrOfflineAppendDrain === 'function') setTimeout(window._rrOfflineAppendDrain, 2500); } catch (eAD) {}
    _scheduleLookupIndex(6000);   // v0.9.971: full-catalog lookup index (background)
    // v0.9.1535 (Brad: "what about the beta tester sheets, when will they get
    // updated if they are already created?"). Fair question — the answer was
    // "only if they press Sync from Sheet or a button in Preferences", which
    // for a formatting FIX means most people never. applySheetFormatting
    // checks the version stamp itself and returns almost immediately when the
    // sheet is current, so calling it at startup costs one small read for
    // everyone and repairs the sheet exactly once for anyone behind.
    if (typeof applySheetFormatting === 'function' && state.personalSheetId) {
      setTimeout(function () {
        applySheetFormatting(state.personalSheetId)
          .catch(function (e) { console.warn('[startup format check]', e && e.message); });
      }, 15000);
    }
    showOnboarding();
    if (typeof vaultInit === 'function') vaultInit();
    // v0.9.1303: the photo-link autotimer — un-share anything past its deadline.
    if (typeof rrSweepExpiredShares === 'function') setTimeout(rrSweepExpiredShares, 8000);
    // v0.9.1317: the shareable For Sale sheet can't go stale — background re-sync.
    if (typeof rrSellSheetStartupSync === 'function') setTimeout(rrSellSheetStartupSync, 12000);
    // Re-write config after every successful load so all devices can always find the Sheet ID
    if (state.personalSheetId) {
      // v0.9.1266 (R2) — same as the 'all'-era branch above: no `|| ''`.
      // trashfolder (2026-11-29): and the same hold while the home sheet is trashed / gone.
      if (!(typeof rrHomeSheetHeld === 'function' && rrHomeSheetHeld())) driveWriteConfig({
        personalSheetId: (typeof rrHomeSheet === 'function' ? rrHomeSheet() : state.personalSheetId),   // v0.9.2071: the settings file names the HOME sheet, whatever collection is open
        vaultId: driveCache.vaultId,
        photosId: driveCache.photosId,
        soldPhotosId: driveCache.soldPhotosId,
      }).catch(e => console.warn('Config refresh:', e));
      // Auto-rename sheet if it still has the old Boxcar Files name
      _maybeRenamePersonalSheet().catch(e => console.warn('Sheet rename:', e));
      // v0.9.1269 (R10): the sheet lock's first-time entry point. See
      // ensureSheetProtection — before this line it had none.
      if (typeof _scheduleProtectionCheck === 'function') _scheduleProtectionCheck(state.personalSheetId);
    }
  } catch(e) {
    showToast(rrSaveError(e, 'the load'), 5000, true);
    const tb = document.getElementById('browse-tbody');
    if (tb) tb.innerHTML = '<tr><td colspan="9" style="padding:2rem;color:var(--red);text-align:center">Error loading data. Please refresh.<br><small>' + e.message + '</small></td></tr>';
  }
}

// ══════════════════════════════════════════════════════════════════════
// DATA LOADERS
// (era config + IndexedDB helpers remain in app.js — they're core infra)
// ══════════════════════════════════════════════════════════════════════

async function loadMasterData() {
  // Use cached master data for instant load, refresh in background.
  // Master data stored in IndexedDB (too large for localStorage).
  // Session 116: cache keys are now era-suffixed so each era's
  // master data sticks around independently. This is what makes
  // 'all' mode fast on warm load — every era hydrates from its
  // own IDB cache rather than re-fetching from Sheets.
  _rrCatalogShapeCheck();   // v0.9.1873: one rule, also run by loadAllErasMode

  // 'all' meta-era is handled by loadAllErasMode in app.js — it
  // orchestrates per-era loads and merges results. Loaders never
  // run with _currentEra === 'all' directly.
  if (_currentEra === 'all') return;

  const _IDB_KEY = 'lv_master_cache_' + _currentEra;
  const _TS_KEY  = 'lv_master_cache_ts_' + _currentEra;
  var cached = await idbGet(_IDB_KEY);
  const cachedAt = parseInt(localStorage.getItem(_TS_KEY) || '0');
  const cacheAge = Date.now() - cachedAt;
  const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

  // v0.9.826 (TODO-003): offline accepts the master cache at any age.
  if (cached && (cacheAge < CACHE_TTL || window._offlineMode || navigator.onLine === false)) {
    try {
      state.masterData = cached;
      _rebuildMasterIndex();
      if (typeof ERAS !== 'undefined' && _currentEra && ERAS[_currentEra]) { ERAS[_currentEra]._total = state.masterData.length; try { localStorage.setItem('lv_era_total_' + _currentEra, state.masterData.length); } catch(e) {} }
      // Background refresh from multi-tab — but skip when called from
      // the loadAllErasMode orchestrator. Without the guard, the
      // detached .then() would resolve after the orchestrator has
      // moved on to a different era and overwrite state.masterData
      // with stale-era data.
      if (!window._skipBackgroundRefresh) {
        _fetchMasterTabs().then(allRows => {
          if (allRows.length) {
            state.masterData = _deduplicateMaster(allRows);
            _rebuildMasterIndex();
            if (typeof ERAS !== 'undefined' && _currentEra && ERAS[_currentEra]) { ERAS[_currentEra]._total = state.masterData.length; try { localStorage.setItem('lv_era_total_' + _currentEra, state.masterData.length); } catch(e) {} }
            idbSet(_IDB_KEY, state.masterData);
            localStorage.setItem(_TS_KEY, Date.now().toString());
            // v0.9.1251 (finding 13): masterData was just replaced wholesale —
            // repaint whichever tab is on screen, not only the Items list.
            if (typeof rrRepaintBrowse === 'function') rrRepaintBrowse();
            else if (typeof renderBrowse === 'function') renderBrowse();
          }
        }).catch(() => {});
      }
      return;
    } catch(e) {}
  }

  const allRows = await _fetchMasterTabs();
  // v0.9.1264 (finding R8): the warm path seventeen lines above already guards
  // its cache write with `if (allRows.length)`. This one — the COLD path, the
  // one that runs when there is no usable cache — did not, so a single refused
  // read wrote an empty catalog into IndexedDB *and stamped it fresh for 24
  // hours*. The user's catalog went blank and stayed blank for a day, with the
  // app entirely convinced it was up to date. Reloading did not help, which is
  // the worst property a cache bug can have.
  //
  // A failed read is now allowed to raise. Every caller of loadMasterData
  // already handles that, and an error the user can retry beats a blank screen
  // that insists it is correct.
  if (allRows && allRows._failed) {
    throw new Error('Could not load the catalog' + (allRows._why ? ' (' + allRows._why + ')' : ''));
  }
  state.masterData = _deduplicateMaster(allRows);
  _rebuildMasterIndex();
  if (typeof ERAS !== 'undefined' && _currentEra && ERAS[_currentEra]) { ERAS[_currentEra]._total = state.masterData.length; try { localStorage.setItem('lv_era_total_' + _currentEra, state.masterData.length); } catch(e) {} }
  idbSet(_IDB_KEY, state.masterData);
  localStorage.setItem(_TS_KEY, Date.now().toString());
}

// Session 156: one-time skip flag for the Master Inventory legacy fallback
var _legacyFallbackBlocked = false;

// v0.9.1264 (audit 2026-08-02 round 2, finding R8): _fetchMasterTabs answers
// "the catalog is empty" and "I could not read the catalog" with the same
// value — an empty array. Callers then cache that emptiness, and stamp it fresh
// for 24 hours, over a catalog that was perfectly good.
//
// The codebase already knew the rule. app.js:1890 states it outright:
//   if (!rows || !rows.length) throw new Error('no rows returned');
//   // empty = failure: never cache a blank catalog over a good one
// and _loadPersonalFromSheets carries a `_failed` sentinel for exactly this.
// This is that sentinel, applied to the one loader that lacked it.
//
// It is a marked ARRAY rather than a wrapper object on purpose: every existing
// caller does `if (rows && rows.length)` and keeps working untouched. Only the
// callers that write to a cache have to care, and they now say so out loud.
function _masterFetchFailed(why) {
  const out = [];
  out._failed = true;
  out._why = why || '';
  return out;
}
async function _fetchMasterTabs(era) {
  // Session 117 (Phase 2 #6): added optional `era` param so loadAllErasMode
  // can fetch every era's tabs in parallel without mutating SHEET_TABS.
  // When called without `era`, behavior is unchanged (uses _getMasterTabs() / SHEET_TABS).
  var _mt;
  var _itemsTabForFallback;
  if (era && typeof ERA_TABS !== 'undefined' && ERA_TABS[era]) {
    var _eraTabs = ERA_TABS[era];
    _mt = (typeof MASTER_TAB_KEYS !== 'undefined' ? MASTER_TAB_KEYS : ['items'])
            .map(function(k) { return _eraTabs[k]; })
            .filter(Boolean);
    _itemsTabForFallback = _eraTabs.items;
  } else {
    _mt = _getMasterTabs();
    _itemsTabForFallback = SHEET_TABS.items;
  }
  // Try multi-tab batchGet first, fall back to old single-tab
  try {
    // v0.9.1133: A1 (not A2) so row 1 arrives and can be read as the header,
    // and out to AD so appended columns are actually fetched. The old A2:U cut
    // off at MSRP, which is why Body Color and UPC / Barcode never loaded.
    const ranges = _mt.map(t => `${t}!A1:${MASTER_READ_LAST_COL}`);   // v0.9.1873: the width lives in config.js
    const res = await sheetsBatchGet(state.masterSheetId, ranges);
    const allRows = [];
    (res.valueRanges || []).forEach((vr, i) => {
      const tabName = _mt[i];
      const vals = vr.values || [];
      if (!vals.length) return;
      // Row 1 is the header on every tab in the master workbook. Build the
      // column map from it, then parse the data rows beneath.
      const cm = buildMasterColMap(vals[0]);
      for (let n = 1; n < vals.length; n++) {
        allRows.push(parseMasterRow(vals[n], tabName, cm));
      }
    });
    if (allRows.length > 0) return allRows;
  } catch(e) {
    console.warn('[Master] batchGet failed' + (era ? ' for era ' + era : '') + ', trying legacy single tab:', e.message);
  }
  // Fallback: old single-tab approach
  // Session 156: skip after first failure — was spamming 400s ~5x per sign-in
  // v0.9.1264 (R8): the skip is still right, but it is a *failure* being
  // skipped, not an empty catalog — say which.
  if (_legacyFallbackBlocked) return _masterFetchFailed('legacy fallback already failed once this session');
  try {
    let res = await sheetsGet(state.masterSheetId, 'Master Inventory!A2:U');
    if (!res.values) res = await sheetsGet(state.masterSheetId, 'Sheet1!A2:U');
    return (res.values || []).map(r => parseMasterRow(r, _itemsTabForFallback));
  } catch(e2) {
    console.warn('[Master] Legacy fallback also failed (will skip on subsequent calls):', e2.message);
    _legacyFallbackBlocked = true;
    return _masterFetchFailed(e2 && e2.message);
  }
}

// ═══════════════════════════════════════════════════════════════
// 2026-12-28 (addcollect2) — ONE NUMBER, THE WHOLE CATALOG, ON DEMAND.
// [stated] Brad 2026-12-28 17:38 AST "item not found in the scales you collect,
// search the complete master catalog?" → "Yes"; the plan → 18:22 AST "Yes".
// Hand-test T-2026-12-21-02 step 6: with What I Collect = O only, Atlas HO
// 10005152 said "No item found" — the app loads only the collected lines (plus
// the lines a collector owns, _erasToLoad), and that must stay so for start-up.
// So, only when the collector presses the button on the Add screen:
//   1  rrWholeCatalogTabs() — every master tab of a loadable line that has NO
//      row in state.masterData, less any tab a loaded line already reads
//   2  read each such tab's header row → its Item Number column
//      (buildMasterColMap, the one header reader), then that ONE column
//   3  match the typed number with the app's own number rules
//      (rrNumSameAsTyped / rrNumZeroTwin / rrNumPlusLetter — never a
//      "contains" match, which would flood 60,000 rows), then read ONLY the
//      matching rows, parsed by parseMasterRow like every catalog row.
// Steps 2's answers are kept for this session (_rrWholeCols), so a second
// number is one read. Nothing is cached on the device and nothing joins
// state.masterData here — picking a row loads that one line through
// _ensureEraLoaded (the way an owned line loads), wizard-suggestions.js.
// Returns the rows (each with _era, _tab and _rrWhole), [] when none; a read
// that fails THROWS (the caller says so — never "not found").
// ═══════════════════════════════════════════════════════════════
var _rrWholeCols = Object.create(null);   // tab name → { cm, nums } — this session only
var _rrWholeTabsMemo = { sig: '', out: null };   // asked on every keystroke — answer once per catalog (a signature, never a hold on the old array)
function _rrWholeSig(md) {
  var a = md[0] || {}, z = md[md.length - 1] || {};
  return md.length + '|' + (a._era || '') + (a.rowId || a.itemNum || '') + '|' + (z._era || '') + (z.rowId || z.itemNum || '');
}
function rrWholeCatalogTabs() {
  var md = state.masterData || [], sig = _rrWholeSig(md);
  if (_rrWholeTabsMemo.sig === sig && _rrWholeTabsMemo.out) return _rrWholeTabsMemo.out.slice();
  var out = _rrWholeCatalogTabsNow();
  _rrWholeTabsMemo = { sig: sig, out: out };
  return out.slice();
}
function _rrWholeCatalogTabsNow() {
  var loaded = Object.create(null);
  (state.masterData || []).forEach(function (m) { if (m && m._era) loaded[m._era] = 1; });
  // review #3: a dual-scale sibling line (Kato N for a Kato HO collector) holds
  // only its dual-scale rows (rrDualScaleTrim) — the rest of it is NOT loaded,
  // so it is searched; rows the app already holds are left out by Row ID below.
  try {
    var dual = (typeof _dualSiblingWants === 'function') ? _dualSiblingWants() : {};
    var owned = (typeof _ownedEraKeys === 'function') ? _ownedEraKeys() : [];
    Object.keys(dual).forEach(function (e) { if (owned.indexOf(e) < 0) delete loaded[e]; });
  } catch (eD) {}
  var keys = (typeof MASTER_TAB_KEYS !== 'undefined' && Array.isArray(MASTER_TAB_KEYS)) ? MASTER_TAB_KEYS : ['items'];
  var eras = (typeof REAL_ERA_IDS !== 'undefined' && Array.isArray(REAL_ERA_IDS)) ? REAL_ERA_IDS : [];
  var tabs = (typeof ERA_TABS !== 'undefined' && ERA_TABS) ? ERA_TABS : {};
  var byTab = Object.create(null), taken = Object.create(null), order = [];
  eras.forEach(function (e) {
    var t = tabs[e]; if (!t || typeof t !== 'object') return;
    var loadable = (typeof _isLoadableEra === 'function') ? _isLoadableEra(e) : true;
    keys.forEach(function (k) {
      var name = t[k]; if (typeof name !== 'string' || !name.trim()) return;
      name = name.trim();
      if (loaded[e]) { taken[name] = 1; return; }
      if (!loadable || byTab[name]) return;
      byTab[name] = e; order.push(name);
    });
  });
  return order.filter(function (n) { return !taken[n]; }).map(function (n) { return { tab: n, era: byTab[n] }; });
}
function _rrColLetter(i) {   // 0 → A, 25 → Z, 26 → AA
  var s = ''; i = Number(i);
  do { s = String.fromCharCode(65 + (i % 26)) + s; i = Math.floor(i / 26) - 1; } while (i >= 0);
  return s;
}
function _rrWholeNumHit(v, lc) {
  v = String(v == null ? '' : v).trim();
  if (!v) return false;
  return (typeof rrNumSameAsTyped === 'function' && rrNumSameAsTyped(v, lc))
    || (typeof rrNumZeroTwin === 'function' && rrNumZeroTwin(v, lc))
    || (typeof rrNumPlusLetter === 'function' && rrNumPlusLetter(v, lc));
}
// review #6: the dash twin (K-675402 ↔ K675402) — asked only when nothing above answers
function _rrWholeDashHit(v, lc) {
  v = String(v == null ? '' : v).trim();
  if (!v || typeof rrNumDashKey !== 'function') return false;
  var a = rrNumDashKey(v).toLowerCase(), b = rrNumDashKey(lc).toLowerCase();
  return !!a && a === b && v.toLowerCase() !== lc;
}
// review #5 (round 2): one batch for every tab — but one tab the master no
// longer has must not stop the rest. A refused batch is split in halves until
// the refused range is found. A range the master cannot parse (400 "Unable to
// parse range") is a tab that is not there → {missing:true}; any other refusal
// (no signal, 5xx, 429) → {failed:true}, which is NEVER remembered as "no
// numbers" — the result is marked partial and the box says so. Everything
// refused → throw.
async function _rrWholeBatch(ranges) {
  var anyOk = false;
  var rec = async function (rg) {
    try { var v = ((await sheetsBatchGet(state.masterSheetId, rg)) || {}).valueRanges || []; anyOk = true; return rg.map(function (r, i) { return v[i] || { values: [] }; }); }
    catch (err) {
      var msg = String((err && err.message) || '');
      var is400 = /\b400\b/.test(msg);   // only a 400 can be one bad tab name — no signal, 429 or 5xx fail the whole batch at once
      if (rg.length > 1 && is400) { var h = Math.ceil(rg.length / 2); return (await rec(rg.slice(0, h))).concat(await rec(rg.slice(h))); }
      if (rg.length > 1) { try { console.warn('[addcollect2] could not read ' + rg.length + ' tabs — ' + msg.slice(0, 120)); } catch (e3) {} return rg.map(function () { return { values: [], missing: false, failed: true, err: err }; }); }
      var missing = is400 && /parse range/i.test(msg);
      if (missing) anyOk = true;
      try { console.warn('[addcollect2] ' + (missing ? 'no such tab: ' : 'could not read ') + rg[0] + ' — ' + msg.slice(0, 120)); } catch (e2) {}
      return [{ values: [], missing: missing, failed: !missing, err: err }];
    }
  };
  var out = await rec(ranges);
  if (!anyOk) { var f = out.filter(function (x) { return x && x.err; })[0]; throw (f && f.err) || new Error('complete-catalog read failed'); }
  return out;
}
var _rrWholeColsBusy = null;   // review #7: one header + column read at a time, shared
async function _rrWholeReadCols(need, last) {
  var hv = await _rrWholeBatch(need.map(function (x) { return x.tab + '!A1:' + last + '1'; }));
  var cms = {}, answered = {};
  hv.forEach(function (vr, i) {
    if (!need[i] || (vr && vr.failed)) return;   // not answered — asked again next time
    answered[need[i].tab] = 1;
    var cm = buildMasterColMap(((vr && vr.values) || [])[0]);
    if (cm) cms[need[i].tab] = cm;
  });
  var withCol = need.filter(function (x) { return cms[x.tab]; });
  if (withCol.length) {
    var nv = await _rrWholeBatch(withCol.map(function (x) {
      var L = _rrColLetter(cms[x.tab].itemNum); return x.tab + '!' + L + '2:' + L;
    }));
    nv.forEach(function (vr, i) {
      var x = withCol[i]; if (!x) return;
      if (vr && vr.failed) { delete answered[x.tab]; return; }   // the column did not come — asked again next time
      _rrWholeCols[x.tab] = { cm: cms[x.tab], nums: ((vr && vr.values) || []).map(function (r) { return (r && r[0] != null) ? String(r[0]) : ''; }) };
    });
  }
  // a tab that ANSWERED with no items header (or is not there) holds no item numbers — remembered as empty
  need.forEach(function (x) { if (!_rrWholeCols[x.tab] && answered[x.tab]) _rrWholeCols[x.tab] = { cm: null, nums: [] }; });
}
async function rrWholeCatalogLookup(num) {
  var lc = String(num == null ? '' : num).trim().toLowerCase();
  if (!lc || !state.masterSheetId) return [];
  var list = rrWholeCatalogTabs();
  if (!list.length) return [];
  var last = (typeof MASTER_READ_LAST_COL !== 'undefined' && MASTER_READ_LAST_COL) ? MASTER_READ_LAST_COL : 'AD';
  var need = list.filter(function (x) { return !_rrWholeCols[x.tab]; });
  if (need.length) {
    if (!_rrWholeColsBusy) _rrWholeColsBusy = _rrWholeReadCols(need, last).then(function () { _rrWholeColsBusy = null; }, function (e) { _rrWholeColsBusy = null; throw e; });
    await _rrWholeColsBusy;
  }
  var partial = list.some(function (x) { return !_rrWholeCols[x.tab]; });   // a tab that could not be read this time
  var W = (typeof RR_ADD_FILTERS !== 'undefined' && RR_ADD_FILTERS) || {};
  var cap = Number(W.wholeCap) > 0 ? Number(W.wholeCap) : 40;
  var find = function (test) {
    var hits = [], more = false;
    list.forEach(function (x) {
      var c = _rrWholeCols[x.tab]; if (!c || !c.cm) return;
      for (var i = 0; i < c.nums.length; i++) {
        if (!test(c.nums[i], lc)) continue;
        if (hits.length >= cap) { more = true; return; }
        hits.push({ tab: x.tab, era: x.era, row: i + 2, cm: c.cm, test: test });
      }
    });
    hits.more = more;
    return hits;
  };
  var hits = find(_rrWholeNumHit);
  if (!hits.length) hits = find(_rrWholeDashHit);
  if (!hits.length) { var none = []; if (partial) none.partial = true; return none; }
  var rv = await _rrWholeBatch(hits.map(function (h) { return h.tab + '!A' + h.row + ':' + last + h.row; }));
  var held = Object.create(null);   // rows the app already holds (a dual-scale line's N/HO rows) are not offered twice
  (state.masterData || []).forEach(function (m) { if (m && m.rowId) held[String(m.rowId)] = 1; (m && m._altRowIds || []).forEach(function (a) { held[String(a)] = 1; }); });
  var out = [];
  rv.forEach(function (vr, i) {
    var h = hits[i], vals = (vr && vr.values) || [];
    if (vr && vr.failed) { partial = true; return; }
    if (!h || !vals[0]) return;
    var m = parseMasterRow(vals[0], h.tab, h.cm);
    if (!h.test(m.itemNum, lc)) return;   // the row moved since the column was read — not this number
    if (m.rowId && held[String(m.rowId)]) return;
    m._era = h.era; m._rrWhole = true;
    out.push(m);
  });
  if (hits.more) out.more = true;   // review #8: more than the cap — the list says so
  if (partial) out.partial = true;  // review round 2: some catalogs could not be searched — never "not found"
  return out;
}
if (typeof window !== 'undefined') { window.rrWholeCatalogTabs = rrWholeCatalogTabs; window.rrWholeCatalogLookup = rrWholeCatalogLookup; window._rrColLetter = _rrColLetter; }

// v0.9.658 — Atlas (and some MPC) Year Produced cells hold real DATES
// ("2022-04-01 00:00:00" — accurate release dates, month distinguishes waves).
// Display wants just the year; the dedupe key needs the FULL date so rows that
// differ only by release month stay distinct. So: yearProd = display-formatted,
// _yearRaw = untouched original (used in _deduplicateMaster).
function _fmtYearProd(s) {
  var t = String(s).trim();
  var m = t.match(/^(\d{4})-\d{1,2}-\d{1,2}(?:[T ]\d{1,2}:\d{2}(?::\d{2})?)?$/);
  if (m) return m[1];
  m = t.match(/^\d{1,2}\/\d{1,2}\/(\d{4})$/);
  if (m) return m[1];
  return t;
}

// ══ v0.9.1103 — the master sheet says which VERSION it is ═══════════════════
// Brad: "is there a place on the master sheet we can put what version it is?"
// A tiny 'Master Version' tab (Version | Date | Notes) that every delivered
// workbook bumps. The app reads it once after the master loads and shows it in
// Preferences — so a stale upload (the _59/_60 mix-up) is visible at a glance
// instead of a mystery. Fail-silent: no tab, no error, no change.
//
// ⚠ v0.9.1339 — WHY THIS NO LONGER READS ROW 2.
//   The tab held ONE data row when this was written, so "row 2" and "the
//   current version" were the same fact by accident. v1338 turned it into a
//   HISTORY — and wrote it oldest-first, so row 2 became the OLDEST entry and
//   Preferences announced "sheet v60" on a 1.72 sheet. The order was never
//   written down anywhere; it was an assumption two pieces of code had to
//   share silently, which is this project's oldest failure shape.
//   The fix is to stop depending on the order at all: read the whole history
//   and pick the HIGHEST version. Newest-first is still the convention (the
//   workbook and the tidy tool both write it that way, and a human reading
//   the tab wants the latest on top) — but nothing BREAKS if someone appends
//   a row at the bottom, which is exactly what a convention should cost.
function _mvCompare(a, b) {
  // Compare dotted version strings numerically, segment by segment, so
  // 1.9 < 1.10 and the bare "60" of the workbook lineage still sorts.
  var pa = String(a).split('.'), pb = String(b).split('.');
  for (var i = 0; i < Math.max(pa.length, pb.length); i++) {
    var na = parseFloat(pa[i]), nb = parseFloat(pb[i]);
    if (isNaN(na)) na = -1;
    if (isNaN(nb)) nb = -1;
    if (na !== nb) return na - nb;
  }
  return 0;
}
// ⚠ The version NUMBER cannot rank these rows, and the test caught it before
// Brad did: the oldest entry is "60" — workbook lineage numbering from before
// the 1.x series — and 60 is numerically larger than 1.72. Ranking by version
// would have re-reported v60 and re-shipped the very bug this replaces.
// THE DATE is what "current" actually means, it is already in the tab, and it
// has no discontinuity. Version order only breaks ties (two uploads one day),
// where both entries are necessarily in the same numbering series.
//
// Dates arrive in two shapes and both are handled: text "2026-08-05" (what the
// tidy writes) and a Sheets serial like 46239 (what USER_ENTERED made of it).
// Both normalise to epoch-days, so a mixed tab still ranks correctly.
function _mvDateKey(raw) {
  var s = String(raw == null ? '' : raw).trim();
  if (!s) return null;
  var m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(s);
  if (m) return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000);
  if (/^[0-9]+(\.[0-9]+)?$/.test(s)) return Number(s) - 25569;   // Sheets serial → epoch-days
  return null;
}
function _mvPickLatest(rows) {
  var best = null, bestKey = null;
  for (var i = 0; i < (rows || []).length; i++) {
    var r = rows[i] || [];
    var v = String(r[0] == null ? '' : r[0]).trim();
    if (!v) continue;
    // A version is digits and dots. Anything else on this tab is a stray note
    // or a re-typed header, and must never be reported as the version.
    if (!/^[0-9]+(\.[0-9]+)*$/.test(v)) continue;
    var cand = { v: v, date: String(r[1] == null ? '' : r[1]).trim(), notes: String(r[2] == null ? '' : r[2]).trim() };
    var k = _mvDateKey(cand.date);
    if (!best) { best = cand; bestKey = k; continue; }
    var win;
    if (k != null && bestKey != null && k !== bestKey) win = k > bestKey;         // date decides
    else if (k != null && bestKey == null) win = true;                            // a dated row beats an undated one
    else if (k == null && bestKey != null) win = false;
    else win = _mvCompare(v, best.v) > 0;                                         // same day, or no dates: version breaks the tie
    if (win) { best = cand; bestKey = k; }
  }
  return best;
}
if (typeof window !== 'undefined') { window._mvCompare = _mvCompare; window._mvDateKey = _mvDateKey; window._mvPickLatest = _mvPickLatest; }

// ══ v0.9.1873 — "every catalog this device saved is out of date", said ONCE ══
// Two things make a saved catalog stale: the SHEET changed (a new Master
// Version — v1801) or the app now reads MORE from each row than the saved rows
// carry (CATALOG_CACHE_VER bumped — a new column such as Delivery Status).
// Both clear every catalog's freshness stamp so the loaders and the lookup
// index fetch them again. Never deletes a saved catalog: a failed fetch still
// leaves the old rows, offline included.
function _rrMarkCatalogsStale(why) {
  try {
    var eras = (typeof REAL_ERA_IDS !== 'undefined' && Array.isArray(REAL_ERA_IDS)) ? REAL_ERA_IDS : [];
    eras.forEach(function (e) { localStorage.setItem('lv_master_cache_ts_' + e, '0'); });
  } catch (e) { return false; }
  console.log('[catalog] ' + (why || 'out of date') + ': catalogs marked out of date');
  if (typeof _scheduleLookupIndex === 'function') _scheduleLookupIndex(8000, true);
  return true;
}
if (typeof window !== 'undefined') window._rrMarkCatalogsStale = _rrMarkCatalogsStale;

// The catalog-shape stamp. Before v1873 a bump only wiped the pre-Session-116
// single-key caches, so the per-maker catalogs every device actually uses kept
// the OLD row shape until they aged out (a week) — the comment in config.js
// said "bump it" and the bump did nothing to them. Now a bump marks every
// catalog stale too. Run by both loaders (single-era and all-eras); the
// second call in a start finds the stamp current and does nothing.
// nolionelstore (2026-11-16): a catalog the app no longer reads (RETIRED_ERA_IDS,
// config.js) is DELETED from this device — its saved rows and its freshness stamp —
// on EVERY start, never marked done: an old app window still open on the device can
// save the rows again after this one deleted them (independent review, 2026-11-16),
// and deleting a missing key costs one tiny transaction. Never touches a catalog the
// app still reads: an id that is also in REAL_ERA_IDS is skipped.
function _rrRetiredCatalogSweep() {
  var gone = (typeof RETIRED_ERA_IDS !== 'undefined' && Array.isArray(RETIRED_ERA_IDS)) ? RETIRED_ERA_IDS : [];
  var live = (typeof REAL_ERA_IDS !== 'undefined' && Array.isArray(REAL_ERA_IDS)) ? REAL_ERA_IDS : [];
  var swept = [];
  gone.forEach(function (e) {
    if (!e || live.indexOf(e) >= 0) return;
    try { if (typeof idbRemove === 'function') idbRemove('lv_master_cache_' + e); } catch (eI) {}
    try { localStorage.removeItem('lv_master_cache_ts_' + e); } catch (eL) {}
    swept.push(e);
  });
  return swept;
}
if (typeof window !== 'undefined') window._rrRetiredCatalogSweep = _rrRetiredCatalogSweep;

function _rrCatalogShapeCheck() {
  _rrRetiredCatalogSweep();   // nolionelstore: every start, both loaders
  var want = (typeof CATALOG_CACHE_VER !== 'undefined') ? String(CATALOG_CACHE_VER) : '125';
  var seen = null;
  try { seen = localStorage.getItem('lv_cache_ver'); } catch (e) { return false; }
  if (seen === want) return false;
  // Wipe legacy single-key caches from prior versions; per-era keys
  // take their place.
  try { if (typeof idbRemove === 'function') idbRemove('lv_master_cache'); } catch (eI) {}
  try {
    ['lv_master_cache', 'lv_master_cache_ts', 'lv_personal_cache', 'lv_catalog_ref_cache', 'lv_catalog_ref_ts',
     'lv_is_ref_cache', 'lv_is_ref_ts', 'lv_set_cache', 'lv_set_cache_ts', 'lv_companion_cache', 'lv_companion_cache_ts']
      .forEach(function (k) { localStorage.removeItem(k); });
  } catch (eL) {}
  _rrMarkCatalogsStale('catalog shape ' + (seen || 'none') + ' \u2192 ' + want);
  try { localStorage.setItem('lv_cache_ver', want); } catch (eS) {}
  return true;
}
if (typeof window !== 'undefined') window._rrCatalogShapeCheck = _rrCatalogShapeCheck;

// v0.9.1801: the sheet changed → every catalog this device saved is out of date.
// Remembers the last Master Version seen HERE; when the tab shows a different
// one, clears every catalog's freshness stamp so the loaders and the lookup
// index fetch them again, then rebuilds the index. A device that has never
// recorded a version counts as changed, once — that is what carries today's
// edits to devices already out in the field. Pure bookkeeping: it never
// deletes a cached catalog, so a failed fetch still leaves the old rows.
var _MV_SEEN_KEY = 'lv_master_ver_seen';
// phonestart (2026-11-28, [stated] Brad 07:47 CT "yes" to PLAN_2026-11-28_PHONE_STARTUP.md,
// Fix 2): ONLY THE MAKERS THE EDIT TOUCHED. Every new Master Version used to mark all
// 54 makers out of date, so a one-cell edit on Marx O (3.22) made every member's next
// open download ~94 MB of catalog (measured: 48 s on 4G, 65 s on a weak signal). The
// tab's 4th column, "Tabs changed" (D — the END of that tab), names the exact tabs an
// edit touched (" | " between them) or ALL.
// WHICH ROWS ARE NEW is decided by MEMORY, never by date order: the device keeps a
// fingerprint of every Master Version row it has already acted on (_MV_ROWS_KEY), and
// any row it has not seen is new — whatever its date says. (Independent review,
// 2026-11-28: ordering by date would skip a row with a blank or mistyped date, or a
// "3.30" Sheets stored as the number 3.3, and its makers would never be marked.)
// ANYTHING UNCERTAIN MARKS EVERY MAKER, exactly as before: no rows read, no memory yet
// (the first change after this ships, a new device), a new row with a blank "Tabs
// changed" or ALL, a tab name no maker reads, or a version change with no new row at all
// (a row deleted or renumbered), or no remembered row still in view (away a month+).
// So a writer who forgets column D costs one full
// refresh — never a missed edit. A failed read marks nothing and remembers nothing; the
// next successful read catches up.
var _MV_ROWS_KEY = 'lv_master_ver_rows';
function _mvRowFp(r) {   // a short fingerprint of one row: version, date, notes, tabs
  var k = [0, 1, 2, 3].map(function (i) { return String(r[i] == null ? '' : r[i]).trim(); }).join('\u0001');
  var h = 0x811c9dc5;
  for (var i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return ('0000000' + h.toString(16)).slice(-8) + k.length.toString(36);
}
function _mvRowsNow(rows) {   // the version rows only: [{fp, v, tabs}]
  var out = [], seenFp = Object.create(null);
  (Array.isArray(rows) ? rows : []).forEach(function (r) {
    r = r || [];
    var v = String(r[0] == null ? '' : r[0]).trim();
    if (!/^[0-9]+(\.[0-9]+)*$/.test(v)) return;
    var fp = _mvRowFp(r);
    seenFp[fp] = (seenFp[fp] || 0) + 1;              // two identical rows stay two (review 2, nit 5)
    out.push({ fp: fp + (seenFp[fp] > 1 ? '#' + seenFp[fp] : ''), v: v, tabs: String(r[3] == null ? '' : r[3]).trim() });
  });
  return out;
}
// tab name → the makers (REAL_ERA_IDS) that read it, from ERA_TABS — the one place.
function _mvTabMakers() {
  var out = Object.create(null);
  var tabs = (typeof ERA_TABS !== 'undefined' && ERA_TABS) ? ERA_TABS : {};
  var real = (typeof REAL_ERA_IDS !== 'undefined' && Array.isArray(REAL_ERA_IDS)) ? REAL_ERA_IDS : [];
  real.forEach(function (e) {
    var t = tabs[e]; if (!t || typeof t !== 'object') return;
    Object.keys(t).forEach(function (k) {
      var name = t[k]; if (typeof name !== 'string' || !name.trim()) return;
      name = name.trim();
      (out[name] = out[name] || []);
      if (out[name].indexOf(e) < 0) out[name].push(e);
    });
  });
  return out;
}
// The makers named by the rows this device has not seen, [] when there are none,
// or null = ALL (no memory, or anything uncertain in a new row).
function _mvMakersSince(now, known) {
  if (!Array.isArray(known)) return null;
  var seenFp = Object.create(null); known.forEach(function (f) { seenFp[f] = 1; });
  // Not ONE remembered row still in view (A2:D60 holds 59 rows — about a month of
  // edits): rows may have slid off the bottom before this device saw them, so their
  // tabs are unknowable → every maker (independent review 2, 2026-11-28). New rows go
  // in at the top (row 2), so while any remembered row is visible, every newer row is.
  if (!now.some(function (x) { return seenFp[x.fp]; })) return null;
  var fresh = now.filter(function (x) { return !seenFp[x.fp]; });
  if (!fresh.length) return [];
  var map = _mvTabMakers(), makers = [];
  for (var i = 0; i < fresh.length; i++) {
    var t = fresh[i].tabs;
    if (!t || /^all$/i.test(t)) return null;
    var names = t.split('|'), any = false;
    for (var j = 0; j < names.length; j++) {
      var name = names[j].trim();
      if (!name) continue;
      var es = map[name];
      if (!es || !es.length) return null;                 // a tab no maker reads
      any = true;
      es.forEach(function (e) { if (makers.indexOf(e) < 0) makers.push(e); });
    }
    if (!any) return null;                                // only bars, no tab
  }
  return makers;
}
// Mark ONLY these makers out of date — the same stamp and the same index rebuild as
// _rrMarkCatalogsStale, for a named few.
function _rrMarkSomeCatalogsStale(makers, why) {
  try {
    (makers || []).forEach(function (e) { localStorage.setItem('lv_master_cache_ts_' + e, '0'); });
  } catch (e) { return false; }
  console.log('[catalog] ' + (why || 'out of date') + ': ' + (makers || []).length + ' catalog(s) marked out of date — ' + (makers || []).join(', '));
  if (typeof _scheduleLookupIndex === 'function') _scheduleLookupIndex(8000, true);
  return true;
}
if (typeof window !== 'undefined') { window._mvMakersSince = _mvMakersSince; window._mvRowsNow = _mvRowsNow; window._rrMarkSomeCatalogsStale = _rrMarkSomeCatalogsStale; }

function _rrMasterVersionCheck(v, rows) {
  v = String(v == null ? '' : v).trim(); if (!v) return false;
  var seen = null, known = null;
  try { seen = localStorage.getItem(_MV_SEEN_KEY); } catch (e) { return false; }
  try { known = JSON.parse(localStorage.getItem(_MV_ROWS_KEY) || 'null'); } catch (eK) { known = null; }
  if (!Array.isArray(known)) known = null;
  var now = Array.isArray(rows) ? _mvRowsNow(rows) : null;
  function remember() {
    try {
      if (now) localStorage.setItem(_MV_ROWS_KEY, JSON.stringify(now.map(function (x) { return x.fp; })));
      else localStorage.removeItem(_MV_ROWS_KEY);    // no rows read: forget, so the next change marks every maker
    } catch (eR) {}
  }
  var some = (now && known) ? _mvMakersSince(now, known) : null;
  if (seen === v) {
    // Same newest version. Rows this device never saw can still be new — a second
    // row under the same number (the 3.08 collision of 2026-11-24): act on them.
    if (now && known && some && some.length) {
      if (!_rrMarkSomeCatalogsStale(some, '[master-version] new row under ' + v)) return false;
      remember(); return true;
    }
    if (now && known && some === null) {
      if (!_rrMarkCatalogsStale('[master-version] new row under ' + v)) return false;
      remember(); return true;
    }
    if (now) remember();                               // first sight since this shipped, or nothing new
    return false;
  }
  var why = '[master-version] ' + (seen || 'none') + ' → ' + v;
  if (some && some.length) { if (!_rrMarkSomeCatalogsStale(some, why)) return false; }
  else if (!_rrMarkCatalogsStale(why)) return false;  // null, or [] = changed with no new row
  try { localStorage.setItem(_MV_SEEN_KEY, v); } catch (e) { return false; }
  remember();
  return true;
}
if (typeof window !== 'undefined') window._rrMasterVersionCheck = _rrMasterVersionCheck;

async function _loadMasterVersion() {
  try {
    if (!state.masterSheetId || typeof sheetsGet !== 'function') return;
    var resp = await sheetsGet(state.masterSheetId, "'Master Version'!A2:D60");
    var latest = _mvPickLatest(resp && resp.values);
    if (latest) {
      state.masterVersion = latest;
      _rrMasterVersionCheck(latest.v, resp && resp.values);
      var el = document.getElementById('pref-catalog-count');
      if (el) el.textContent = el.textContent.replace(/ · sheet v.*$/, '') + ' \u00b7 sheet v' + state.masterVersion.v;
    }
  } catch (e) { /* silent — older masters simply have no version tab */ }
}

// ══ v0.9.1133 — master columns are read BY HEADER NAME, not by position ═════
// Brad found the cause of a whole bug class here. Every master tab used to be
// fetched `A2:U` — 21 columns — and parsed by fixed index. Two consequences,
// both silent:
//
//   1. Body Color (column V, added in _60) was NEVER fetched. The colour-clash
//      check fell back to parsing prose and reported no error, because the
//      fallback is written as a normal alternative rather than a failure. The
//      curated column sat in the sheet doing nothing from the day it shipped.
//   2. Column V means Body Color on Lionel PW - Items but UPC / Barcode on the
//      MTH / K-Line / Williams / Marx / Other O tabs. Simply widening the range
//      would have started feeding barcodes into the colour check.
//
// Reading by name fixes both at once and makes every future column free: append
// it to the sheet, name it, and it arrives. No range to widen, no positions to
// keep in sync across tabs whose schemas legitimately differ.
//
// Names are normalised (lowercased, non-alphanumerics stripped) so the real
// spelling drift across tabs collapses on its own: "Track Power" / "Track/Power"
// both become `trackpower`, "Variation #" becomes `variation`.
function _normHdr(s) {
  return String(s === null || s === undefined ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
}

// field -> accepted normalised header names, in preference order.
// `pos` is the legacy fixed index, used ONLY when a tab has no usable header
// row (the legacy 'Master Inventory' / 'Sheet1' fallback). Fields with pos
// null never had a position and are name-only.
//
// The alias lists are not hypothetical. The master workbook spells the SAME
// column four different ways across its tabs, and every one of these is real:
//   Item Number / Item #            Description / Item Description
//   Variation # / Variation         Variation Details / Variation Description
//   Est. Market Value / Market Value    Original COTT Desc / Original Description
//   Sub-Type / Sub Type             Track Power / Track/Power
// The last two collapse under normalisation; the rest need naming here. Miss
// one and that field silently goes blank on every tab that uses the other
// spelling — which is a worse failure than the positional bug this replaces.
const MASTER_COL_SPEC = [
  ['itemNum',        0,    ['itemnumber', 'item']],
  ['itemType',       1,    ['itemtype']],
  ['subType',        2,    ['subtype']],
  ['unit',           3,    ['unit']],
  ['poweredDummy',   4,    ['powereddummy']],
  ['control',        5,    ['control']],
  ['roadName',       6,    ['roadname']],
  ['description',    7,    ['description', 'itemdescription']],
  ['gauge',          8,    ['gauge']],
  ['yearProd',       9,    ['yearproduced']],
  ['variation',      10,   ['variation', 'variationnumber']],
  ['varDesc',        11,   ['variationdetails', 'variationdescription']],
  ['refLink',        12,   ['referencelink']],
  ['notes',          13,   ['notes']],
  ['marketVal',      14,   ['estmarketvalue', 'marketvalue']],
  ['source',         15,   ['source']],
  ['cottCode',       16,   ['cottcode']],
  ['originalDesc',   17,   ['originalcottdesc', 'originaldescription']],
  // Unified-schema extension columns (used by Atlas rows; blank for Lionel rows):
  ['category',       18,   ['category']],
  ['trackPower',     19,   ['trackpower']],
  ['msrp',           20,   ['msrp']],
  // Name-only columns. These are the ones position could never carry safely,
  // because the same index holds a different column on different tabs.
  ['bodyColor',      null, ['bodycolor', 'bodycolour']],
  ['upc',            null, ['upcbarcode', 'upc']],
  ['manufacturer',   null, ['manufacturer']],
  ['stampedMarkings', null, ['stampedmarkings']],
  // v0.9.1682: the maker's product-photo address, filled by the crawls
  // (Bachmann tabs have it since S83; Lionel/MTH/Atlas as their crawls run).
  // Data only — nothing displays it except the stock-photo tool, by link.
  ['imageUrl',       null, ['imageurl']],
  // v0.9.1749: the parts catalog's own columns — which items a part fits
  // ("2343; 2344; 2353") and the exploded diagrams it appears on.
  ['fits',           null, ['fits']],
  ['diagrams',       null, ['diagrams']],
  // v0.9.1800: the maker's own PARTS LIST numbers, when a maker files its parts
  // that way (MTH: item -> parts list -> parts). On a part row: the lists the
  // part is on. On an item row: the lists the item uses. Numbers only, "; "
  // between them. Read by _partsFitsIndex / _partsForItem — never capped.
  ['partsLists',     null, ['partslists']],
  // v0.9.1802: a parts catalog's own caution for one row ("Atlas's diagram
  // prints this same number for another part … confirm with Atlas when
  // ordering"). Shown under the part as written — see _checkNoteHtml.
  ['checkNote',      null, ['checknote']],
  // v0.9.1873: the maker's own delivery word for the item, read off its page
  // ("Delivered MAR. 2021", "Cancelled", an expected month) — MTH tabs since
  // Master Version 1.95. What it MEANS is decided in one place only:
  // rrCatalogStatus (catalog-display-config.js).
  ['deliveryStatus', null, ['deliverystatus']],
  // v0.9.1880: the row's PERMANENT ID ("Row ID", last column on every item
  // tab from Master Version 2.20) — what an owned item saves as Master Row ID.
  // Format and minting: RR_ROW_ID_* / rrNewRowId (config.js). Blank until then.
  ['rowId',          null, ['rowid']],
  // v0.9.1935: another maker whose NAME the product carries ("Lionel
  // Corporation" on MTH's licensed tinplate) — optional column, added at the
  // end of a tab. Read by rrAlsoSoldAsNames / rrRowAlsoSoldBy (app.js) only.
  ['alsoSoldAs',     null, ['alsosoldas']],
  // 2026-11-24 (weavercr): who ordered a Weaver custom run ("Run Commissioned
  // By", Weaver O since Master Version 1.71) — shown beside a custom run on the
  // Add list, and part of which RUN a row is (rrCustomRunRunKey, app.js).
  ['runBy',          null, ['runcommissionedby']],
  // 2026-12-10 (kwnumbers): Gerry Worner's KW variation number from Everyone
  // Loves Box Cars ("KW #", Lionel PW - Items, Master Version 3.47). Shown only
  // through rrKwTag (config.js), and only for a member who turns it on.
  ['kwNum',          null, ['kw', 'kwnumber']],
];

// Build a field -> column-index map from a sheet's header row.
// Returns null when the row isn't a recognisable header, which tells
// parseMasterRow to fall back to the legacy fixed positions.
function buildMasterColMap(headerRow) {
  if (!headerRow || !headerRow.length) return null;
  var pos = {};
  headerRow.forEach(function (h, i) {
    var k = _normHdr(h);
    if (k && !(k in pos)) pos[k] = i;   // first wins — duplicates are typos, not data
  });
  var map = {}, hits = 0;
  MASTER_COL_SPEC.forEach(function (spec) {
    for (var j = 0; j < spec[2].length; j++) {
      if (spec[2][j] in pos) { map[spec[0]] = pos[spec[2][j]]; hits++; return; }
    }
  });
  // Anchor check: without Item Number it isn't an items tab header, and a
  // couple of stray matches shouldn't be enough to trust the whole row.
  if (map.itemNum === undefined || hits < 5) return null;
  return map;
}

// Read one field. With a column map, a field the tab doesn't have reads blank —
// it must NOT fall through to the legacy position, because that is exactly the
// collision that put a barcode where a colour belonged.
function _mcell(r, cm, field, posIdx) {
  var i;
  if (cm) { i = cm[field]; if (i === undefined) return ''; }
  else { i = posIdx; if (i === null || i === undefined) return ''; }
  var v = r[i];
  // Phase 3k: coerce all fields to strings — UNFORMATTED_VALUE returns
  // numbers/dates raw, but the rest of the app expects string fields.
  return (v !== null && v !== undefined && v !== '') ? String(v) : '';
}

function parseMasterRow(r, tabName, cm) {
  var out = {};
  MASTER_COL_SPEC.forEach(function (spec) {
    out[spec[0]] = _mcell(r, cm, spec[0], spec[1]);
  });
  // Year needs both shapes: display-formatted for the UI, raw for the dedupe key.
  out._yearRaw = out.yearProd;
  out.yearProd = out.yearProd ? _fmtYearProd(out.yearProd) : '';
  out._tab = tabName;
  return out;
}

function _deduplicateMaster(rows) {
  const seen = new Map();   // v0.9.1880: key -> the row kept (was a Set)
  return rows.filter(m => {
    if (!m.itemNum) return false;
    // trackPower included so Atlas rail variants (3-Rail TMCC vs 2-Rail DC, etc.)
    // are NOT deduped into one row. Blank for Lionel rows so behavior is unchanged.
    // v0.9.658: subType + _yearRaw added — Atlas rows that differ only by sub-type
    // (40' vs 45' container assortments) or release DATE (Jan vs Sep waves, month
    // matters) are real distinct products and must not be dropped. _yearRaw keeps
    // the full date; the display-formatted yearProd would re-collapse same-year waves.
    // 2026-12-06 (makerdedupe, [stated] Brad "Yes and ship it"): the MAKER is the
    // last field. Two makers can sell the same number with the same words (E. Suydam
    // and California Model Co re-issues on Other HO Brands — 13 pairs on 2026-12-06);
    // without the maker the app showed only one of them. Trimmed and lower-cased so
    // "E. Suydam & Co" and "e. suydam & co " stay one maker. The maker stays LAST:
    // tools/master-audit/audit.js lifts this line and reads the maker off the end.
    const key = m.itemNum + '|' + (m.roadName || '') + '|' + m.variation + '|' + (m.poweredDummy || '') + '|' + (m.description || '') + '|' + (m.trackPower || '') + '|' + (m.subType || '') + '|' + (m._yearRaw || '') + '|' + String(m.manufacturer || '').trim().toLowerCase();
    const kept = seen.get(key);
    if (kept) {
      // v0.9.1880: the twin the app folds away keeps answering to its own
      // Row ID — an owned item may have been saved against it.
      if (m.rowId && m.rowId !== kept.rowId) (kept._altRowIds || (kept._altRowIds = [])).push(m.rowId);
      return false;
    }
    seen.set(key, m);
    return true;
  });
}

// Keep parseMasterRows for any external callers (backwards compat)
function parseMasterRows(rows) {
  state.masterData = _deduplicateMaster(
    rows.map(r => parseMasterRow(r, SHEET_TABS.items))
  );
  _rebuildMasterIndex();
  if (typeof ERAS !== 'undefined' && _currentEra) { ERAS[_currentEra]._total = state.masterData.length; try { localStorage.setItem('lv_era_total_' + _currentEra, state.masterData.length); } catch(e) {} }
}

// ══════════════════════════════════════════════════════════════
// Fast master-data lookups (2026-04-14 perf pass)
//
// Was doing findMaster(X) ~77 places.
// Linear scan across 18K rows per call = noticeable lag when adding
// items. Now we index once on load and look up by item# in O(1).
//
// Also memoize getBoxVariations which is called 3x per add-flow.
// ══════════════════════════════════════════════════════════════
state.masterByItem = new Map();          // itemNum -> [master rows]
state._boxVarCache = new Map();          // itemNum -> cached getBoxVariations result

// ══ v0.9.1884 — A CATALOG CAN NEVER SIT IN THE LOADED LIST TWICE ═══════════
// On the first start after Master Version 2.20 (2026-10-04, app v1880) ten
// makers' rows were in state.masterData TWICE — 197,175 rows, 10,245 Row IDs
// doubled (MTH Tinplate / G, the three Märklin, Kato HO / Parts, T-Repro,
// Micro-Trains N, Weaver). The next start was clean. Every path that adds
// catalog rows was read — the hydrate in loadAllErasMode, the holding pen
// (_applyPendingEras drops the maker before it adds), the on-demand load
// (_ensureEraLoaded checks twice) and the sequential fallback — and each
// guards on its own; a rebuilt version-change start on Brad's PC (44 makers
// re-downloaded, a tripwire on every assignment) and a test copy under slow
// and failing reads with two loads racing all came back clean. Until the
// cause is caught in the act, the loaded list is checked HERE, at the one
// place every change passes through: a Row ID seen twice keeps its LAST copy
// (the freshest — new rows are appended) and the doubles are counted per
// maker and written to the console with the moment, so the next time leaves
// evidence (window._rrCatalogDoubles). Rows with no Row ID are left alone —
// a Row ID is the only identity the app trusts (v1880).
function rrDropDoubledCatalogRows(rows) {
  rows = rows || [];
  var seen = new Set(), kept = [], doubled = {}, n = 0;
  for (var i = rows.length - 1; i >= 0; i--) {
    var r = rows[i];
    var id = (r && r.rowId) ? String(r.rowId).trim() : '';
    if (id) {
      if (seen.has(id)) { var e = String((r && r._era) || '?'); doubled[e] = (doubled[e] || 0) + 1; n++; continue; }
      seen.add(id);
    }
    kept.push(r);
  }
  if (!n) return rows;
  kept.reverse();
  var at = Date.now(), secs = '';
  try { secs = ' at ' + (performance.now() / 1000).toFixed(1) + ' s'; } catch (eP) {}
  Object.keys(doubled).sort().forEach(function (e) {
    try { window._rrCatalogDoubles.push({ era: e, rows: doubled[e], at: at }); } catch (eW) {}
    console.warn('[catalog] ' + e + ': ' + doubled[e] + ' rows were loaded twice' + secs + ' — the extra copy dropped');
  });
  return kept;
}
if (typeof window !== 'undefined') { window._rrCatalogDoubles = window._rrCatalogDoubles || []; window.rrDropDoubledCatalogRows = rrDropDoubledCatalogRows; }

function _rebuildMasterIndex() {
  const m = new Map();
  const im = new Map();                  // v0.9.985 (perf): master row -> its index
  // v0.9.1884: the one check that a maker is never in the list twice.
  const rows0 = state.masterData || [];
  // v0.9.1934: a sibling loaded only for its dual-scale rows keeps just those (app.js)
  const rows = rrDropDoubledCatalogRows(typeof rrDualScaleTrim === 'function' ? rrDualScaleTrim(rows0) : rows0);
  if (rows !== rows0) state.masterData = rows;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r) continue;
    im.set(r, i);                        // v0.9.985: O(1) replacement for masterData.indexOf
    const k = String(r.itemNum || '').trim();
    if (!k) continue;
    let bucket = m.get(k);
    if (!bucket) { bucket = []; m.set(k, bucket); }
    bucket.push(r);
  }
  state.masterByItem = m;
  state.masterByRowId = _rrIndexByRowId(rows);   // v0.9.1880
  state._masterIdxMap = im;              // v0.9.985: see _masterIdxOf below
  state._boxVarCache = new Map();        // bust box-variation cache on reindex
  // v0.9.985: master data changed — invalidate cached page renders.
  try { window._rrDataRev = (window._rrDataRev || 0) + 1; } catch (e) {}
  // Session 127: also build the per-era search index used by cross-scope
  // search. Fire-and-forget IDB write — never blocks the UI.
  if (typeof _writeSearchIndex === 'function') _writeSearchIndex();
}

// v0.9.985 (perf): O(1) lookup of a master row's index. Replaces 17 call
// sites that did state.masterData.indexOf(row) — a front-to-back scan of the
// whole catalog (up to 60K rows) PER ITEM, which made My Collection and the
// dashboard noticeably slow. The map is rebuilt alongside masterByItem every
// time the catalog loads, so it can never go stale. Falls back to indexOf if
// the map somehow isn't built yet (identical behavior, just slower).
function _masterIdxOf(m) {
  if (!m) return -1;
  if (m._ownOf) m = m._ownOf;   // ownwords: a row wearing the collector's words is still its catalog row
  const map = state._masterIdxMap;
  if (map) {
    const v = map.get(m);
    return v === undefined ? -1 : v;
  }
  return (state.masterData || []).indexOf(m);
}
if (typeof window !== 'undefined') window._masterIdxOf = _masterIdxOf;

// v0.9.985 (perf): cheap fingerprint of everything the browse / My Collection
// lists are built from. Used (together with window._rrDataRev) to answer "has
// anything changed since the last render?" — if not, the page keeps its
// existing DOM instead of rebuilding from scratch on every visit. Cost is
// proportional to the OWNED collection (hundreds), never the 60K catalog.
function _rrDataFingerprint() {
  let f = 0, n = 0;
  try {
    const pd = state.personalData || {};
    for (const k in pd) {
      n++;
      const p = pd[k];
      if (p) { f += (p._savedAt || 0) % 1e7; if (p.owned) f += 13; }
    }
    f += n * 1000003;
    f += Object.keys(state.soldData || {}).length * 7919;
    f += Object.keys(state.wantData || {}).length * 104729;
    f += Object.keys(state.isData || {}).length * 1299709;
    f += Object.keys(state.mySetsData || {}).length * 15485863;
    f += Object.keys(state.forSaleData || {}).length * 512927;
    const eph = state.ephemeraData || {};
    for (const t in eph) { f += Object.keys(eph[t] || {}).length * 999331; }
    f += (state.masterData || []).length;
  } catch (e) { return 'x' + Date.now(); }   // any error = treat as changed
  return f;
}
if (typeof window !== 'undefined') window._rrDataFingerprint = _rrDataFingerprint;

// ── Session 127 ─ Per-era search index for cross-scope search ───────────────
// Compact subset of fields written to IDB at lv_search_index_<era>, used by
// _crossScopeSearch() in app.js. Skipped in 'all' meta-era mode — the per-era
// indexes are built when each individual era is loaded.
function _writeSearchIndex() {
  if (typeof _currentEra === 'undefined' || _currentEra === 'all') return;
  if (!state.masterData || !state.masterData.length) return;
  const era = _currentEra;
  const rows = state.masterData;
  const compact = new Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    compact[i] = {
      n: r.itemNum     || '',
      r: r.roadName    || '',
      d: r.description || '',
      t: r.itemType    || '',
      v: r.variation   || '',
      e: era,
    };
  }
  // Fire-and-forget — IDB writes shouldn't block UI flow.
  idbSet('lv_search_index_' + era, compact);
}

// Find first master row matching itemNum (+ optional variation). O(1) lookup.
// ── Catalog resolver ────────────────────────────────────────────────
// THE single source of truth for turning a collection item number into its
// catalog row. Collection numbers carry suffixes (204-P powered, 204-D dummy,
// 217C B-unit, NNNN-T trailer) but the catalog is indexed by the BASE number
// ("204", "217"). Some base numbers ALSO collide with unrelated items (205 is
// an Alco AND an accessory AND a science set), so when a suffix is present we
// score candidates: prefer motive-power entries and match the powered/dummy/
// B-unit/trailer role + variation. Always route catalog lookups through this.
function _mIsMotive(t) { return /diesel|electric|locomotive|motoriz/i.test(String(t || '')); }
function _mSuffix(num) { const m = String(num || '').trim().match(/-?([PDTC])$/i); return m ? m[1].toUpperCase() : ''; }
// ── v0.9.1198: the stored master key — WHICH catalog row an owned item is ──
// Format: era|itemNum|variation (e.g. "pw|2321|1"). Written by
// buildPersonalRow at save time (the wizard passes the user's confirmed
// match), read back on every personal row as pd.masterKey. A stored key makes
// the personal→catalog join a LOOKUP; every re-derivation is a fresh chance
// for a lookalike (Williams 2321, the "53" catalog) to claim the item.
function rrMasterKeyOf(m) {
  if (!m || !m.itemNum) return '';
  return String(m._era || '') + '|' + String(m.itemNum) + '|' + String(m.variation == null ? '' : m.variation).trim();
}
function rrMasterByKey(key) {
  if (!key || typeof key !== 'string') return null;
  var parts = key.split('|');
  if (parts.length < 2) return null;
  var era = parts[0], num = parts[1], vari = (parts.slice(2).join('|') || '').trim();
  function _scan(idx) {
    if (!idx) return null;
    var rows = idx.get(String(num).trim()) || [];
    for (var i = 0; i < rows.length; i++) {
      var m = rows[i];
      if (String(m._era || '') === era && String(m.variation == null ? '' : m.variation).trim() === vari) return m;
    }
    return null;
  }
  return _scan(state.masterByItem) || _scan(state.masterByItemAll) || null;
}
if (typeof window !== 'undefined') { window.rrMasterKeyOf = rrMasterKeyOf; window.rrMasterByKey = rrMasterByKey; }
// ── v0.9.1880: the PERMANENT link — a catalog row's Row ID ──────────────────
// [stated] Brad: "yes" — CATALOG_ROW_ID_PLAN_2026-10-04, Step 2. era|number|
// variation is shared by different products on 655 links; a Row ID never is.
// An owned item saves it as Master Row ID (its own column, beside Master Key,
// which is still written so an older copy of the app finds every item).
function rrMasterRowIdOf(m) { return (m && m.rowId) ? String(m.rowId).trim() : ''; }
// Row ID -> row, in both indexes (the loaded catalogs, then the whole-catalog
// lookup index). A row folded away as a duplicate answers through its twin.
function _rrIndexByRowId(rows) {
  var ids = new Map();
  (rows || []).forEach(function (r) {
    if (!r) return;
    var id = r.rowId ? String(r.rowId).trim() : '';
    if (id && !ids.has(id)) ids.set(id, r);
    if (r._altRowIds) r._altRowIds.forEach(function (a) { if (a && !ids.has(a)) ids.set(a, r); });
  });
  return ids;
}
function rrMasterByRowId(id) {
  id = String(id == null ? '' : id).trim();
  if (!id) return null;
  return (state.masterByRowId && state.masterByRowId.get(id))
      || (state.masterByRowIdAll && state.masterByRowIdAll.get(id)) || null;
}
// A saved Row ID is trusted only when its row carries the item's own number
// (or base number, 520-P -> 520) and, when the copy names a variation, that
// variation: an older copy of the app that changed the variation rewrote
// Master Key but never this column, and a stale ID must not win then.
function _rrRowIdFits(row, itemNum, variation) {
  if (!row) return false;
  var _kn = String(row.itemNum).trim(), _in = String(itemNum == null ? '' : itemNum).trim();
  // 2026-11-05: or the same number apart from leading zeros — a copy saved as
  // 1511 keeps its Row ID link when the catalog row gets its real 01511 back
  // (PLAN_2026-11-05_LEADING_ZEROS step 2). The Row ID is the identity; this
  // check only refuses a stale or foreign ID, and a zero twin is neither.
  var _zt = (typeof rrNumZeroTwin === 'function') && (rrNumZeroTwin(_kn, _in) || (typeof baseItemNum === 'function' && rrNumZeroTwin(_kn, baseItemNum(_in))));
  var _6t = (typeof rrNumSame === 'function') && (rrNumSame(_kn, _in) || (typeof baseItemNum === 'function' && rrNumSame(_kn, baseItemNum(_in))));   // numspell: 18319 saved, 6-18319 in the catalog
  var _lt = (typeof rrNumLooseTwin === 'function') && rrNumLooseTwin(row, _in);   // dashmaker: K-675402 saved, K675402 in the catalog
  var _ct = (typeof rrNumCarTwin === 'function') && rrNumCarTwin(row, _in);       // weavercr: 311202 saved, the car's CUSTOM RUN row in the catalog
  if (!(_kn === _in || (typeof baseItemNum === 'function' && baseItemNum(_in) === _kn) || _zt || _6t || _lt || _ct)) {
    // zerobridge: a copy of a deleted book row whose link a back-fill moved to
    // its keeper (RR_BOOK_COPY_REDIRECT) keeps that link — the pair is the table's
    return (typeof _rrBookCopyPairFits === 'function') && _rrBookCopyPairFits(row, _in, variation);
  }
  var v = String(variation == null ? '' : variation).trim();
  if (!v) return true;
  var rv = String(row.variation == null ? '' : row.variation).trim();
  if (typeof rrSameVar === 'function') return rrSameVar(v, rv);
  return v.toUpperCase() === rv.toUpperCase();
}
if (typeof window !== 'undefined') { window.rrMasterRowIdOf = rrMasterRowIdOf; window.rrMasterByRowId = rrMasterByRowId; }
// ── 2026-10-31 (PLAN_..._VARIATION_LINK, Lars report #26): THE LINK FOLLOWS THE VARIATION ──
// Lars picked the plain 2613 on the Add screen, then variation B. The sheet
// said "variation B" but linked the PLAIN row (Row ID + Master Key), and the
// list then had no row that would draw the copy. ONE answer to "which catalog
// row is this number + this variation, in the SAME catalog as the row picked":
//   · the picked row already fits the variation (or no variation) → that row;
//   · else the variation's own row, when it exists EXACTLY ONCE in the same
//     catalog (same era, and same tab when both rows name one) → that row;
//   · else (a variation the catalog does not list, or two candidates) → the
//     picked row, unchanged — the case _rrRowIdFits already treats as
//     "decides nothing"; the list still draws it.
// A different item NUMBER is never re-pointed here — only the variation.
// `exact` (the variation step only — the person picked THAT card): a blank
// variation then means the blank row too, so picking B and going back to the
// plain card moves back to the plain row. Everywhere else a blank variation
// fits any row (the _rrRowIdFits rule) and nothing moves.
function rrRowForVariation(row, itemNum, variation, exact) {
  if (!row) return row;
  var fits = function (r) {
    if (!exact) return _rrRowIdFits(r, itemNum, variation);
    return _rrRowIdFits(r, itemNum, '') && (typeof rrSameVar === 'function' ? rrSameVar(r.variation, variation)
      : String(r.variation == null ? '' : r.variation).trim().toUpperCase() === String(variation == null ? '' : variation).trim().toUpperCase());
  };
  if (fits(row)) return row;
  if (!_rrRowIdFits(row, itemNum, '')) return row;           // the number itself disagrees — not ours to fix
  var era = String(row._era || ''), tab = String(row._tab || '');
  var own = (typeof rrCatalogCandidates === 'function' ? rrCatalogCandidates(itemNum) : []).filter(function (r) {
    if (!r || r === row) return false;
    if (String(r._era || '') !== era) return false;
    if (tab && r._tab && String(r._tab) !== tab) return false;
    return fits(r);
  });
  return own.length === 1 ? own[0] : row;
}
// The link an owned copy SHOULD carry, from the link it carries now. Every
// door that writes Master Row ID / Master Key asks this (the save, the row
// builder, the edit carry, the backfills, the repair) — never a copy of it.
// Returns { masterKey, masterRowId, changed, row }; `changed` only when the
// saved link names a row that does not fit the variation AND the variation's
// own row was found. Nothing to go on (no link, a manual row) → unchanged.
function rrLinkForVariation(itemNum, variation, masterKey, masterRowId) {
  var k = String(masterKey == null ? '' : masterKey).trim(), id = String(masterRowId == null ? '' : masterRowId).trim();
  var out = { masterKey: k, masterRowId: id, changed: false, row: null };
  var num = String(itemNum == null ? '' : itemNum).trim().replace(/^'/, '');
  if (!num || !String(variation == null ? '' : variation).trim()) return out;
  var byId = id ? rrMasterByRowId(id) : null;
  var byKey = k ? rrMasterByKey(k) : null;
  var base = byId || byKey;
  if (!base) return out;
  // 2026-11-07 the COTT renumber: a link that names a row the renumber moved (by
  // Row ID or by key) is the catch-up's to change, never this — on a device whose catalog is still the old
  // one, a moved copy would be flipped back to the Nabisco row (rrVarRenumberCatchUp).
  if ((byId && _rrRnTouches(rrMasterRowIdOf(byId))) || (byKey && _rrRnTouches(rrMasterRowIdOf(byKey)))) { out.row = base; return out; }
  var fits = function (r) { return !r || _rrRowIdFits(r, num, variation); };
  if (fits(byId) && fits(byKey)) { out.row = base; return out; }
  // A Row ID that fits wins (it names one product); only a stale key moves then.
  var own = (byId && fits(byId)) ? byId : rrRowForVariation(byId || byKey, num, variation);
  if (!own || !_rrRowIdFits(own, num, variation)) { out.row = base; return out; }   // no own row — keep as is
  out.row = own;
  var nk = rrMasterKeyOf(own), nid = rrMasterRowIdOf(own);
  if (nk !== k || nid !== id) { out.masterKey = nk; out.masterRowId = nid; out.changed = true; }
  return out;
}
if (typeof window !== 'undefined') { window.rrRowForVariation = rrRowForVariation; window.rrLinkForVariation = rrLinkForVariation; }
// ── THE REPAIR of copies already saved with the wrong link (part 3) ──────────
// Which owned copies carry a link that disagrees with their variation AND whose
// variation's own row exists exactly once in the same catalog. Ambiguous, or no
// own row → not listed (the list still draws them). Asked only of a COMPLETE
// catalog (the v0.9.1527 rule: never resolve in bulk against a half-built one).
// Returns [{ pd, from: {masterKey, masterRowId}, to: {...} }] or null (not ready).
function rrVarLinkRepairPlan() {
  if (!state || !state.personalData) return null;
  if (typeof rrCatalogIndexStatus === 'function' && !rrCatalogIndexStatus().complete) return null;
  var out = [];
  Object.keys(state.personalData).forEach(function (k) {
    var p = state.personalData[k];
    if (!p || !p.owned || !p.itemNum) return;
    if (String(p.era || '') === 'Manual') return;
    if (!p.row || Number(p.row) === 99999) return;             // a placeholder is not a sheet row
    if (/-(BOX|MBOX)$/i.test(String(p.itemNum))) return;
    var L = rrLinkForVariation(p.itemNum, p.variation, p.masterKey, p.masterRowId);
    if (!L.changed) return;
    out.push({ pd: p, from: { masterKey: String(p.masterKey || ''), masterRowId: String(p.masterRowId || '') },
               to: { masterKey: L.masterKey, masterRowId: L.masterRowId } });
  });
  return out;
}
// One diary line per copy: number, variation, the old and new link. Never a
// price, value, note, location or photo — the sync diary's privacy line.
function _rrVarLinkLine(t) {
  return String(t.pd.itemNum) + ' var ' + String(t.pd.variation || '') + ' inv ' + String(t.pd.inventoryId || '')
    + ': ' + (t.from.masterKey || '-') + ' [' + (t.from.masterRowId || '-') + '] -> ' + (t.to.masterKey || '-') + ' [' + (t.to.masterRowId || '-') + ']';
}
// The repair itself. Switched OFF (RR_VARLINK_REPAIR_ON, config.js) it is a
// DRY RUN: the would-change list goes to the sync diary, nothing is written.
// ON: ONE row at a time — the row is RE-READ first and written only when it
// still holds this copy (Inventory ID / number) with the SAME variation and the
// SAME link the plan was made from; the new row is built by the ONE whole-row
// path (rrPersonalUpdateRow over the re-read record) and only its Master Key /
// Master Row ID cells are sent. Each repair (and each skip) is a diary line.
// Once per session; a flag guards a second start (stability rule 5). A second
// load finds nothing to repair. Returns { planned, repaired, skipped, dryRun }.
var _rrVarLinkBusy = false, _rrVarLinkDone = false;
async function rrVarLinkRepair(opts) {
  opts = opts || {};
  if (_rrVarLinkBusy || (_rrVarLinkDone && !opts.force)) return null;
  var plan = rrVarLinkRepairPlan();
  if (!plan) return null;                                       // catalog not complete yet — the next dashboard build asks again
  _rrVarLinkBusy = true;
  var log = function (e, i) { try { if (typeof rrSyncLog === 'function') rrSyncLog(e, i); } catch (eL) {} };
  var on = (typeof RR_VARLINK_REPAIR_ON !== 'undefined') && !!RR_VARLINK_REPAIR_ON && !opts.dryRun;
  var res = { planned: plan.length, repaired: 0, skipped: 0, dryRun: !on, lines: plan.map(_rrVarLinkLine) };
  try {
    if (!plan.length) return res;
    if (!on) {
      log('varlink-dry', plan.length + ' would re-link: ' + res.lines.join(' | ').slice(0, 900));
      console.log('[varlink] DRY RUN — ' + plan.length + ' item(s) would be re-linked:\n  ' + res.lines.join('\n  '));
      return res;
    }
    if (!state.personalSheetId) return res;
    var X = PERSONAL_FIELD_INDEX, bare = function (v) { return String(v == null ? '' : v).trim().replace(/^'/, ''); };
    for (var i = 0; i < plan.length; i++) {
      var t = plan[i], p = t.pd;
      try {
        var got = await sheetsGet(state.personalSheetId, personalFullRowRange(p.row));
        var cells = (((got && got.values) || [[]])[0]) || [];
        var cur = rrPersonalRecordFromRow(cells, p.row);
        var wantId = bare(p.inventoryId), gotId = bare(cur.inventoryId);
        var same = ((wantId && gotId) ? wantId === gotId : bare(cur.itemNum) === bare(p.itemNum))
          && bare(cur.itemNum) === bare(p.itemNum)
          && bare(cur.variation) === bare(p.variation)
          && bare(cur.masterKey) === bare(t.from.masterKey)
          && bare(cur.masterRowId) === bare(t.from.masterRowId);
        if (!same) { res.skipped++; log('varlink-skip', _rrVarLinkLine(t) + ' (row ' + p.row + ' changed since load)'); continue; }
        var L = rrLinkForVariation(cur.itemNum, cur.variation, cur.masterKey, cur.masterRowId);
        if (!L.changed) { res.skipped++; continue; }
        var curRow = rrRecordRow(cur);
        var newRow = rrPersonalUpdateRow(cur, { masterKey: L.masterKey, masterRowId: L.masterRowId });
        var cols = [X.masterKey, X.masterRowId].filter(function (c) { return bare(newRow[c]) !== bare(curRow[c]); });
        // through the guarded writer: the row is checked once more (Inventory ID /
        // number) at the moment of writing; refused → nothing written, a skip line
        var _landed = true;
        for (var r = 0, runs = rrColumnRuns(cols); r < runs.length && _landed; r++) {
          _landed = await rrVerifiedRowUpdate(state.personalSheetId, PERSONAL_TAB, p.row,
            PERSONAL_TAB + '!' + colLetter(runs[r][0]) + p.row + ':' + colLetter(runs[r][1]) + p.row,
            [newRow.slice(runs[r][0], runs[r][1] + 1)], { num: p.itemNum || '', invId: p.inventoryId || '' }, 'collection');
        }
        if (!_landed) { res.skipped++; log('varlink-skip', _rrVarLinkLine(t) + ' (row ' + p.row + ' refused at write)'); continue; }
        p.masterKey = bare(newRow[X.masterKey]); p.masterRowId = bare(newRow[X.masterRowId]);
        res.repaired++;
        log('varlink-fix', _rrVarLinkLine(t));
      } catch (e) { res.skipped++; log('varlink-skip', _rrVarLinkLine(t) + ' (' + String((e && e.message) || e).slice(0, 60) + ')'); }
    }
    if (res.repaired) { try { if (typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (eC) {} }
    return res;
  } finally {
    _rrVarLinkBusy = false;
    _rrVarLinkDone = true;
  }
}
if (typeof window !== 'undefined') { window.rrVarLinkRepairPlan = rrVarLinkRepairPlan; window.rrVarLinkRepair = rrVarLinkRepair; }
// ── 2026-11-07 THE COTT RENUMBER CATCH-UP (table: RR_VAR_RENUMBER, config.js) ──
// [stated] Brad: "we line up with the cott website when it comes to
// variations" → "Yes". The master renumbered five engine numbers (the real
// engines now start at 1, the Nabisco sheet went last). A collection saved
// under the OLD numbers is brought along here — ONLY where a row says for
// certain which catalog row it is, so nothing can ever be moved twice or
// moved by a guess:
//   · a My Collection copy with a Row ID in the table, still at that row's OLD
//     number → the new number (the Row ID names the item; its variation was
//     written in the old numbering);
//   · a For Sale / Upgrade row tied to such a copy by Inventory ID, still at
//     the copy's OLD number → the new number;
//   · a Postwar copy with NO Row ID added BEFORE the master edit's day
//     (RR_VAR_RENUMBER.from): it was written in the OLD numbering (saves and
//     the back-fills never fill in a link for these numbers — buildPersonalRow
//     and rrVarRenumberHolds — so a missing link stays missing) → the new
//     number + its Row ID.
// After a move the row is at the NEW number, which is never the old one, so a
// second pass — on any device, any day — finds nothing to do. No mark, no
// clock, no plan to keep.
// NOT moved: Want and Sold rows. They carry no catalog link, so "2338 var 2"
// cannot say which numbering it was written in. They are listed (the sync
// diary, and the result's `listed`) and left exactly as they are.
// Runs only when the catalog on THIS device shows every new number
// (rrVarRenumberLive), online and not read-only, from a FRESH read of the
// sheet (never memory). A copy is written link first, variation LAST, so a
// pass cut off half way is finished by the next one. A device that finished a
// sheet with nothing left over remembers it and stops asking.
// Nothing else may re-point these rows: rrLinkForVariation leaves a link that
// names one of them alone (an old catalog would flip a moved copy back to the
// Nabisco row), and the two load-time back-fills never link these numbers
// (rrVarRenumberHolds).
function _rrRnBare(v) { return String(v == null ? '' : v).trim().replace(/^'/, ''); }
function _rrRnSame(a, b) {
  if (typeof rrSameVar === 'function') return rrSameVar(_rrRnBare(a), _rrRnBare(b));
  return _rrRnBare(a).toUpperCase() === _rrRnBare(b).toUpperCase();
}
function _rrRnTable() {
  return (typeof RR_VAR_RENUMBER !== 'undefined' && RR_VAR_RENUMBER && RR_VAR_RENUMBER.rows) ? RR_VAR_RENUMBER : null;
}
// A Row ID the renumber moved.
function _rrRnTouches(rowId) { var T = _rrRnTable(); return !!(T && rowId && T.rows[_rrRnBare(rowId)]); }
// "2338" → { "2": {id, old, nu}, … } — the OLD numbers of one item number.
function _rrRnOldOf(num) {
  var T = _rrRnTable(), out = null, n = _rrRnBare(num);
  if (!T || !n) return null;
  Object.keys(T.rows).forEach(function (id) {
    var e = T.rows[id];
    if (e[0] !== n) return;
    out = out || {};
    out[String(e[1]).toUpperCase()] = { id: id, old: e[1], nu: e[2] };
  });
  return out;
}
function _rrRnOldEntry(num, variation) {
  var m = _rrRnOldOf(num); if (!m) return null;
  return m[_rrRnBare(variation).toUpperCase()] || null;
}
// A copy of the renumbered catalog: its stored key says Postwar; with no key,
// its era says Postwar and its maker is Lionel or blank.
function _rrRnCopyIsOurs(p) {
  var T = _rrRnTable();
  var k = _rrRnBare(p.masterKey);
  if (k) return k.split('|')[0] === T.era;
  var e = (typeof _rrEraKeyOf === 'function') ? _rrEraKeyOf(p.era) : _rrRnBare(p.era).toLowerCase();
  var m = _rrRnBare(p.manufacturer).toLowerCase();
  return e === T.era && (!m || m === 'lionel');
}
// A copy with no Row ID was written in the OLD numbering when it was added
// before the master edit's day (`from`); no date at all = an older row still.
function _rrRnBeforeChange(dateAdded) {
  var T = _rrRnTable(), f = T && T.from ? Date.parse(T.from + 'T00:00:00Z') : NaN;
  if (!isFinite(f)) return false;
  var ts = (typeof rrDateTs === 'function') ? rrDateTs(dateAdded) : Date.parse(dateAdded);
  return !ts || ts < f;
}
// The catalog loaded on this device shows EVERY listed row at its new number.
function rrVarRenumberLive() {
  var T = _rrRnTable(); if (!T) return false;
  if (typeof rrCatalogIndexStatus === 'function' && !rrCatalogIndexStatus().complete) return false;
  if (typeof rrMasterByRowId !== 'function') return false;
  var ids = Object.keys(T.rows);
  if (!ids.length) return false;
  for (var i = 0; i < ids.length; i++) {
    if (_rrNpOwns(ids[i])) continue;   // 2026-11-08: a Nabisco row — removed from the master; the Paper pass's (rrNabPaperCatchUp)
    var e = T.rows[ids[i]], row = rrMasterByRowId(ids[i]);
    if (!row || _rrRnBare(row.itemNum) !== e[0] || !_rrRnSame(row.variation, e[2])) return false;
  }
  return true;
}
// The load-time back-fills (and a save, buildPersonalRow) ask this: true =
// never write a link for this copy — one of the five renumbered numbers, or
// (2026-11-08) a copy at a Nabisco sheet's number + variation (now, or before
// the renumber) — Postwar or of unknown era. The catch-ups link those: a
// back-fill would tie a Nabisco copy to an ENGINE once its Items row is gone.
function rrVarRenumberHolds(p) {
  if (!p || !(_rrRnOldOf(p.itemNum) || _rrNpAt(p.itemNum, p.variation, false) || _rrNpAt(p.itemNum, p.variation, true))) return false;
  var k = _rrRnBare(p.masterKey);
  if (k) return k.split('|')[0] === _rrRnTable().era;
  var e = (typeof _rrEraKeyOf === 'function') ? _rrEraKeyOf(p.era) : _rrRnBare(p.era).toLowerCase();
  return !e || e === _rrRnTable().era;
}
// The tabs the pass reads. `id` = the Inventory ID column (0-based) or -1;
// `v` = the Variation column; `m` = the maker column.
function _rrRnTabs() {
  var X = PERSONAL_FIELD_INDEX;
  return {
    P: { tab: PERSONAL_TAB, last: personalColLetter(PERSONAL_SCHEMA[PERSONAL_SCHEMA.length - 1].field), id: X.inventoryId, v: X.variation },
    F: { tab: 'For Sale', last: 'J', id: 8, v: 1, m: 9 },
    U: { tab: 'Want-Upgrade List', last: rrWuLast(), id: 6, v: 1, m: 8 },   // addlink: the width from WISHLIST_HEADERS
    S: { tab: 'Sold', last: (typeof soldEndCol === 'function' ? soldEndCol() : 'V'), id: 8, v: 1, m: 9 }
  };
}
// THE plan, from rows as the sheet holds them now. Pure — tests call it.
// sheet = { P: [[cells]…], F: […], WU: […], S: […] } (row 3 first).
// plan entry: { t: 'P'|'F'|'U', r: sheet row, n: number, i: Inventory ID, o: old, v: new, id: Row ID (P) }
// listed: the Want / Sold rows of these numbers at an old number — never moved.
// stuck: copies of these numbers that are neither (no Row ID, no Postwar key or era).
function rrVarRenumberPlanFrom(sheet) {
  var T = _rrRnTable(), plan = [], listed = [], stuck = [];
  if (!T || !sheet) return { plan: plan, listed: listed, stuck: stuck };
  var B = _rrRnTabs(), copyTarget = {};
  (sheet.P || []).forEach(function (cells, k) {
    var p = rrPersonalRecordFromRow(cells || [], k + 3);
    var n = _rrRnBare(p.itemNum); if (!n || !_rrRnOldOf(n) || String(p.era || '') === 'Manual') return;
    var rid = _rrRnBare(p.masterRowId), inv = _rrRnBare(p.inventoryId), t = null;
    if (rid) {
      var e = T.rows[rid];
      if (!e || e[0] !== n) return;                    // another catalog's row (or not a renumbered one)
      if (_rrNpOwns(rid)) return;                      // 2026-11-08: a Nabisco sheet — the Paper pass moves it (rrNabPaperCatchUp)
      t = { id: rid, old: e[1], nu: e[2] };
      if (inv) copyTarget[inv] = t;
      // still at the old number (a copy cut off half way is too: its variation is written LAST)
      if (_rrRnSame(p.variation, t.old)) plan.push({ t: 'P', r: k + 3, n: n, i: inv, o: t.old, v: t.nu, id: rid });
      return;
    }
    if (!_rrRnCopyIsOurs(p)) { if (!_rrRnBare(p.masterKey) && !_rrRnBare(p.era)) stuck.push('P row ' + (k + 3) + ' ' + n + ' var ' + _rrRnBare(p.variation)); return; }
    t = _rrRnOldEntry(n, p.variation);
    if (!t) return;
    // added on or after the master edit's day → written in the NEW numbering (a save that found no row)
    if (!_rrRnBeforeChange(p.dateAdded)) {
      if (_rrNpAt(n, p.variation, false)) return;      // 2026-11-08: added after — that number is the Nabisco sheet's; the Paper pass's
      stuck.push('P row ' + (k + 3) + ' ' + n + ' var ' + _rrRnBare(p.variation) + ' (added after the change)'); return; }
    if (_rrNpOwns(t.id)) return;                       // 2026-11-08: the old Var 1 = a Nabisco sheet — the Paper pass's
    if (inv) copyTarget[inv] = t;
    plan.push({ t: 'P', r: k + 3, n: n, i: inv, o: t.old, v: t.nu, id: t.id, noId: 1 });
  });
  var tied = function (rows, kind) {
    (rows || []).forEach(function (c, k) {
      c = c || []; var n = _rrRnBare(c[0]); if (!n) return;
      if (kind === 'U' && _rrRnBare(c[2]).toLowerCase() !== 'upgrade') return;
      var inv = _rrRnBare(c[B[kind].id]), t = copyTarget[inv];
      if (!inv || !t || T.rows[t.id][0] !== n) return;
      if (_rrRnSame(c[1], t.old)) plan.push({ t: kind, r: k + 3, n: n, i: inv, o: t.old, v: t.nu });
    });
  };
  tied(sheet.F, 'F');
  tied(sheet.WU, 'U');
  var list = function (rows, kind) {
    (rows || []).forEach(function (c, k) {
      c = c || []; var n = _rrRnBare(c[0]); if (!n) return;
      if (kind === 'W' && _rrRnBare(c[2]).toLowerCase() === 'upgrade') return;
      var m = _rrRnBare(c[kind === 'W' ? 8 : 9]).toLowerCase();
      if (m && m !== 'lionel') return;
      var _o = _rrRnOldEntry(n, c[1]);
      if (_o && !_rrNpOwns(_o.id)) listed.push(kind + ' row ' + (k + 3) + ' ' + n + ' var ' + _rrRnBare(c[1]));   // a Nabisco position is the Paper pass's to list
    });
  };
  list(sheet.WU, 'W');
  list(sheet.S, 'S');
  return { plan: plan, listed: listed, stuck: stuck };
}
// The tabs, each read on its own (a tab the sheet does not have is empty).
async function _rrRnReadSheet(sid) {
  var B = _rrRnTabs(), out = {};
  var parts = [['P', B.P], ['F', B.F], ['WU', B.U], ['S', B.S]];
  for (var i = 0; i < parts.length; i++) {
    var d = parts[i][1], got = null;
    try { got = await sheetsGet(sid, d.tab + '!A3:' + d.last); }
    catch (e) {
      if (/Unable to parse range/i.test(String((e && e.message) || e))) { out[parts[i][0]] = []; continue; }
      return null;
    }
    if (got && got.error) {
      if (/Unable to parse range/i.test(String(got.error.message || ''))) { out[parts[i][0]] = []; continue; }
      return null;
    }
    out[parts[i][0]] = (got && got.values) || [];
  }
  return out;
}
function _rrRnLine(e) { return e.t + ' ' + e.n + ' var ' + e.o + ' -> ' + e.v + (e.i ? ' inv ' + e.i : '') + ' row ' + e.r; }
// One planned row: 'fixed' | 'settled' (already new, or not that item any more
// — left alone) | 'pending' (could not be checked or written; the next start
// tries again). Found again by Inventory ID when it moved; checked on a fresh
// read; written only while it still holds the same item at the OLD number.
async function _rrRnApplyOne(sid, e, log) {
  var B = _rrRnTabs(), d = B[e.t];
  var row = e.r;
  if (e.i) {
    var w = await rrWhereIsRow(sid, d.tab, row, e.n, e.i);
    if (!w.ok) { if (w.why === 'busy') return 'pending'; log('renumber-skip', _rrRnLine(e) + ' (' + w.why + ')'); return 'settled'; }
    row = w.row;
  }
  var got = await sheetsGet(sid, d.tab + '!A' + row + ':' + d.last + row);
  var cells = (((got && got.values) || [[]])[0]) || [];
  if (_rrRnBare(cells[0]) !== e.n || (e.i && _rrRnBare(cells[d.id]) !== e.i)) { log('renumber-skip', _rrRnLine(e) + ' (row changed)'); return 'settled'; }
  if (e.t === 'P') {   // the same copy: its Row ID is the planned one (or still blank for a copy saved before Row IDs) and it is this catalog's
    var _c = rrPersonalRecordFromRow(cells, row), _rid = _rrRnBare(_c.masterRowId);
    if (!(_rid === e.id || (e.noId && !_rid && _rrRnCopyIsOurs(_c)))) { log('renumber-skip', _rrRnLine(e) + ' (row changed)'); return 'settled'; }
  }
  if (!_rrRnSame(cells[d.v], e.o)) { log('renumber-skip', _rrRnLine(e) + ' (now var ' + _rrRnBare(cells[d.v]) + ')'); return 'settled'; }
  var expect = { num: e.n, invId: e.i || '' };
  if (e.t === 'P') {
    var X = PERSONAL_FIELD_INDEX;
    var cur = rrPersonalRecordFromRow(cells, row);
    var target = rrMasterByRowId(e.id);
    var curRow = rrRecordRow(cur);
    var newRow = rrPersonalUpdateRow(cur, { variation: e.v, masterKey: target ? rrMasterKeyOf(target) : '', masterRowId: e.id });
    // the link cells FIRST, the variation LAST: a pass cut off in between
    // leaves the row at the old number, and the next pass finishes it
    var linkCols = [X.masterKey, X.masterRowId].filter(function (c) {
      return c !== undefined && _rrRnBare(newRow[c]) !== _rrRnBare(curRow[c]);
    }).sort(function (a, b) { return a - b; });
    // each write through THE guarded writer (it confirms the row still holds this
    // copy, re-finding it by Inventory ID); refused → nothing more is written
    var cells2 = rrColumnRuns(linkCols).map(function (r) { return [r[0], r[1]]; }).concat([[X.variation, X.variation]]);
    for (var k = 0; k < cells2.length; k++) {
      var ok = await rrVerifiedRowUpdate(sid, d.tab, row, d.tab + '!' + colLetter(cells2[k][0]) + row + ':' + colLetter(cells2[k][1]) + row,
        [newRow.slice(cells2[k][0], cells2[k][1] + 1)], expect, 'collection');
      if (!ok) { log('renumber-wait', _rrRnLine(e) + ' (refused at write)'); return 'pending'; }
      if (expect.foundRow) row = expect.foundRow;
    }
    e._row = row; e._key = _rrRnBare(newRow[X.masterKey]);
  } else {
    if (!(await rrVerifiedRowUpdate(sid, d.tab, row, d.tab + '!B' + row + ':B' + row, [[e.v]], expect, d.tab))) { log('renumber-wait', _rrRnLine(e) + ' (refused at write)'); return 'pending'; }
    if (expect.foundRow) row = expect.foundRow;
    e._row = row;
  }
  log('renumber-fix', _rrRnLine(e));
  return 'fixed';
}
// Memory learns what was written (found by sheet row + number).
function _rrRnRemember(fixed) {
  var at = function (list, row, num, inv) {   // by Inventory ID first, else sheet row + number
    var hit = null;
    if (inv) Object.keys(list || {}).some(function (k) { var x = list[k]; if (x && _rrRnBare(x.inventoryId) === inv && _rrRnBare(x.itemNum) === num) { hit = x; return true; } return false; });
    if (!hit) Object.keys(list || {}).some(function (k) { var x = list[k]; if (x && Number(x.row) === Number(row) && _rrRnBare(x.itemNum) === num && (!inv || !_rrRnBare(x.inventoryId))) { hit = x; return true; } return false; });
    return hit;
  };
  fixed.forEach(function (e) {
    var x = null;
    if (e.t === 'P') { x = at(state.personalData, e._row, e.n, e.i); if (x) { x.masterKey = e._key; x.masterRowId = e.id; } }
    else if (e.t === 'F') x = at(state.forSaleData, e._row, e.n, e.i);
    else if (e.t === 'U') x = at(state.upgradeData, e._row, e.n, e.i);
    if (x) x.variation = e.v;
  });
  try { if (typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (eC) {}
}
var _rrRnTried = {};
function _rrRnDoneKey(sid) { return 'rr_var_renumber_done|' + _rrRnTable().id + '|' + sid; }
// THE pass. At most once per sheet per session. Returns null (not now) or
// { state: 'done'|'pending'|'unreachable', fixed, settled, pending, listed, stuck }.
async function rrVarRenumberCatchUp() {
  if (!_rrRnTable() || !state || !state.personalSheetId) return null;
  var sid = state.personalSheetId;
  if (_rrRnTried[sid]) return null;
  try { if (localStorage.getItem(_rrRnDoneKey(sid))) return null; } catch (e) {}
  if (window._readOnlyMode || (typeof _rrOfflineNow === 'function' && _rrOfflineNow())) return null;
  if (!rrVarRenumberLive()) return null;
  _rrRnTried[sid] = true;
  var log = function (ev, info) { try { if (typeof rrSyncLog === 'function') rrSyncLog(ev, info); } catch (eL) {} };
  var res = { state: '', fixed: 0, settled: 0, pending: 0, listed: [], stuck: [] };
  var fresh = await _rrRnReadSheet(sid);
  if (!fresh) { res.state = 'unreachable'; log('renumber-wait', 'the sheet could not be read'); return res; }
  var made = rrVarRenumberPlanFrom(fresh);
  res.listed = made.listed; res.stuck = made.stuck;
  if (made.listed.length) log('renumber-listed', 'Want / Sold rows at an old number, NOT moved: ' + made.listed.join(' | ').slice(0, 600));
  if (made.stuck.length) log('renumber-listed', 'copies with no era, no link — NOT moved: ' + made.stuck.join(' | ').slice(0, 600));
  var fixed = [];
  for (var i = 0; i < made.plan.length; i++) {
    if (state.personalSheetId !== sid || window._readOnlyMode) { res.pending += made.plan.length - i; break; }
    var e = Object.assign({}, made.plan[i]), out;
    try { out = await _rrRnApplyOne(sid, e, log); }
    catch (err) { out = 'pending'; log('renumber-wait', _rrRnLine(e) + ' (' + String((err && err.message) || err).slice(0, 60) + ')'); }
    if (out === 'fixed') { res.fixed++; fixed.push(e); } else if (out === 'settled') res.settled++; else res.pending++;
  }
  if (fixed.length && state.personalSheetId === sid) _rrRnRemember(fixed);
  if (res.pending) { res.state = 'pending'; return res; }
  try { localStorage.setItem(_rrRnDoneKey(sid), '1'); } catch (eS) {}
  res.state = 'done';
  log('renumber-done', res.fixed + ' moved, ' + res.settled + ' already right or changed');
  return res;
}
if (typeof window !== 'undefined') {
  window.rrVarRenumberLive = rrVarRenumberLive; window.rrVarRenumberHolds = rrVarRenumberHolds;
  window.rrVarRenumberPlanFrom = rrVarRenumberPlanFrom; window.rrVarRenumberCatchUp = rrVarRenumberCatchUp;
}
// ── 2026-11-08 THE NABISCO SHEETS GO TO THE PAPER TAB (table: RR_NAB_TO_PAPER, config.js) ──
// [stated] Brad 2026-11-08: "yes" → "yes" → "yes" (PLAN_2026-11-08_NABISCO_PAPER_ONLY.md).
// The ten Nabisco Train-O-Rama rows are removed from Lionel PW - Items; each
// sheet stays on Lionel PW - Paper (TO520 … TO2360). A copy saved on one of the
// Items rows becomes that Paper row's copy — item number TO…, everything the
// catalog entry decides (rrCopyFieldsFromEntry, the same rule as "Change
// catalog entry") — ONLY where the row says for certain it is the sheet:
//   · a My Collection copy whose Row ID is one of the ten, at that sheet's
//     variation (the rule beside the plan: for the five the renumber moved, a
//     blank variation or an unmoved old copy proves nothing) — any other copy
//     with that Row ID is listed, not moved;
//   · a Postwar copy of this catalog with NO Row ID at the sheet's position —
//     the variation it held BEFORE the 2.87 renumber when added before that
//     day (RR_VAR_RENUMBER.from), else the one it holds now;
//   · a For Sale / Upgrade row tied to such a copy by Inventory ID.
// After a move the row's number is TO…, which is not in the table, so a second
// pass — any device, any day — finds nothing to move (it still lets a For Sale /
// Upgrade row follow a moved copy). Only the changed cells are written, through
// THE guarded writer: the link first, the item number last — a pass cut off half
// way leaves the Paper row's link under the old number, and the next one finishes.
// The Type written is the Paper Items section's ("Paper"), so the copy lists there.
// NOT moved: Want and Sold rows — listed in the sync diary, left as they are
// (Brad's 2026-11-07 rule for the renumber, kept).
// Runs only when THIS device's catalog no longer has the ten Items rows and
// does have the ten Paper rows (rrNabPaperLive) — never on an older catalog,
// where the Items row is still the copy's real entry.
function _rrNpTable() {
  return (typeof RR_NAB_TO_PAPER !== 'undefined' && RR_NAB_TO_PAPER && RR_NAB_TO_PAPER.rows) ? RR_NAB_TO_PAPER : null;
}
// An Items-tab Row ID this pass owns.
function _rrNpOwns(rowId) { var N = _rrNpTable(); return !!(N && rowId && N.rows[_rrRnBare(rowId)]); }
// The entry whose sheet sits at `num` + `variation` (`before`: in the numbering
// before the 2.87 renumber), or null. { id, e: [num, var, varBefore, paperNum, paperId] }
function _rrNpAt(num, variation, before) {
  var N = _rrNpTable(), n = _rrRnBare(num), v = _rrRnBare(variation), hit = null;
  if (!N || !n || !v) return null;
  Object.keys(N.rows).some(function (id) {
    var e = N.rows[id];
    if (e[0] === n && _rrRnSame(v, before ? e[2] : e[1])) { hit = { id: id, e: e }; return true; }
    return false;
  });
  return hit;
}
// The entry whose PAPER row this Row ID is (a copy already moved, or half way), or null.
function _rrNpByPaper(rowId) {
  var N = _rrNpTable(), id = _rrRnBare(rowId), hit = null;
  if (!N || !id) return null;
  Object.keys(N.rows).some(function (k) { if (N.rows[k][4] === id) { hit = { id: k, e: N.rows[k] }; return true; } return false; });
  return hit;
}
// The Type a moved copy is written with: the Paper Items section's own word
// (EPHEMERA_TABS, config.js) — so it lists under Paper Items (the plan, A.2).
function _rrNpPaperType() { var t = (typeof ephTab === 'function') ? ephTab('paper') : null; return (t && t.type) || 'Paper'; }
function _rrNpNums() { var N = _rrNpTable(), o = {}; if (N) Object.keys(N.rows).forEach(function (id) { o[N.rows[id][0]] = 1; }); return o; }
// The catalog on THIS device: every Items row gone, every Paper row there.
function rrNabPaperLive() {
  var N = _rrNpTable(); if (!N) return false;
  if (typeof rrCatalogIndexStatus === 'function' && !rrCatalogIndexStatus().complete) return false;
  if (typeof rrMasterByRowId !== 'function') return false;
  var ids = Object.keys(N.rows);
  if (!ids.length) return false;
  for (var i = 0; i < ids.length; i++) {
    var e = N.rows[ids[i]];
    if (rrMasterByRowId(ids[i])) return false;                                   // the Items row is still in the catalog
    var p = rrMasterByRowId(e[4]);
    if (!p || _rrRnBare(p.itemNum) !== e[3]) return false;                       // the Paper row is not (yet)
  }
  return true;
}
// THE plan, from rows as the sheet holds them now. Pure — tests call it.
// sheet = { P, F, WU, S } (row 3 first), as rrVarRenumberPlanFrom reads them.
// plan entry: { t: 'P'|'F'|'U', r, n: number now, i: Inventory ID, v: variation now, to: paper number, pid: paper Row ID, id: Items Row ID, noId? }
function rrNabPaperPlanFrom(sheet) {
  var N = _rrNpTable(), plan = [], listed = [], stuck = [];
  if (!N || !sheet) return { plan: plan, listed: listed, stuck: stuck };
  var B = _rrRnTabs(), nums = _rrNpNums(), copyTarget = {};
  (sheet.P || []).forEach(function (cells, k) {
    var p = rrPersonalRecordFromRow(cells || [], k + 3);
    var n = _rrRnBare(p.itemNum); if (!n || String(p.era || '') === 'Manual') return;
    var rid = _rrRnBare(p.masterRowId), inv = _rrRnBare(p.inventoryId), hit = null, fin = false;
    var bp = rid ? _rrNpByPaper(rid) : null;
    if (bp) {
      // already linked to its Paper row: moved (TO… — only its For Sale / Upgrade rows
      // may still follow, e.g. after a refused write) or half way (still the engine's number)
      if (n === bp.e[3]) { if (inv) copyTarget[inv] = { n: bp.e[0], to: bp.e[3], pid: bp.e[4], id: bp.id }; return; }
      if (n !== bp.e[0]) return;
      hit = bp; fin = true;
    } else if (!nums[n]) {
      return;
    } else if (rid) {
      var e = N.rows[rid];
      if (!e || e[0] !== n) return;                    // another row (an engine, another catalog)
      // the Row ID names the sheet AND the copy sits at the sheet's number. For the
      // five the 2.87 renumber moved (the sheet WAS Var 1, where a number with no
      // variation landed before 2026-11-07 — Brad's own GP-7 was tied to it so), a
      // blank variation proves nothing, and a copy from before the renumber day at
      // the sheet's NEW number counts only when the renumber pass wrote it there
      // (its Master Key says that number); before the day, the OLD number. The
      // other five never moved: now, or blank. Anything else is listed, never moved.
      var moved = e[1] !== e[2], before = _rrRnBeforeChange(p.dateAdded);
      var keyVar = _rrRnBare(p.masterKey).split('|')[2] || '';
      var vOk = moved
        ? (before ? (_rrRnSame(p.variation, e[2]) || (_rrRnSame(p.variation, e[1]) && _rrRnSame(keyVar, e[1]))) : _rrRnSame(p.variation, e[1]))
        : (!_rrRnBare(p.variation) || _rrRnSame(p.variation, e[1]));
      if (!vOk) { stuck.push('P row ' + (k + 3) + ' ' + n + ' var ' + _rrRnBare(p.variation) + ' (a Nabisco link on another variation)'); return; }
      hit = { id: rid, e: e };
    } else {
      if (!_rrRnCopyIsOurs(p)) { if (!_rrRnBare(p.masterKey) && !_rrRnBare(p.era)) stuck.push('P row ' + (k + 3) + ' ' + n + ' var ' + _rrRnBare(p.variation)); return; }
      hit = _rrNpAt(n, p.variation, _rrRnBeforeChange(p.dateAdded));
      if (!hit) return;
    }
    var x = { t: 'P', r: k + 3, n: n, i: inv, v: _rrRnBare(p.variation), to: hit.e[3], pid: hit.e[4], id: hit.id };
    if (!rid) x.noId = 1;
    if (fin) x.fin = 1;
    if (inv) copyTarget[inv] = x;
    plan.push(x);
  });
  var tied = function (rows, kind) {
    (rows || []).forEach(function (c, k) {
      c = c || []; var n = _rrRnBare(c[0]); if (!n) return;
      if (kind === 'U' && _rrRnBare(c[2]).toLowerCase() !== 'upgrade') return;
      var inv = _rrRnBare(c[B[kind].id]), t = copyTarget[inv];
      if (!inv || !t || t.n !== n) return;
      plan.push({ t: kind, r: k + 3, n: n, i: inv, v: _rrRnBare(c[1]), to: t.to, pid: t.pid, id: t.id });
    });
  };
  tied(sheet.F, 'F');
  tied(sheet.WU, 'U');
  var list = function (rows, kind) {
    (rows || []).forEach(function (c, k) {
      c = c || []; var n = _rrRnBare(c[0]); if (!n || !nums[n]) return;
      if (kind === 'W' && _rrRnBare(c[2]).toLowerCase() === 'upgrade') return;
      var m = _rrRnBare(c[kind === 'W' ? 8 : 9]).toLowerCase();
      if (m && m !== 'lionel') return;
      if (_rrNpAt(n, c[1], false) || _rrNpAt(n, c[1], true)) listed.push(kind + ' row ' + (k + 3) + ' ' + n + ' var ' + _rrRnBare(c[1]));
    });
  };
  list(sheet.WU, 'W');
  list(sheet.S, 'S');
  return { plan: plan, listed: listed, stuck: stuck };
}
function _rrNpLine(e) { return e.t + ' ' + e.n + ' var ' + e.v + ' -> ' + e.to + (e.i ? ' inv ' + e.i : '') + ' row ' + e.r; }
// One planned row: 'fixed' | 'settled' (not that copy any more, or already
// moved — left alone) | 'pending' (the next start tries again).
async function _rrNpApplyOne(sid, e, log) {
  var B = _rrRnTabs(), d = B[e.t];
  var row = e.r;
  if (e.i) {
    var w = await rrWhereIsRow(sid, d.tab, row, e.n, e.i);
    if (!w.ok) { if (w.why === 'busy') return 'pending'; log('nabpaper-skip', _rrNpLine(e) + ' (' + w.why + ')'); return 'settled'; }
    row = w.row;
  }
  var got = await sheetsGet(sid, d.tab + '!A' + row + ':' + d.last + row);
  var cells = (((got && got.values) || [[]])[0]) || [];
  if (_rrRnBare(cells[0]) !== e.n || (e.i && _rrRnBare(cells[d.id]) !== e.i) || !_rrRnSame(cells[d.v], e.v)) { log('nabpaper-skip', _rrNpLine(e) + ' (row changed)'); return 'settled'; }
  var expect = { num: e.n, invId: e.i || '' };
  if (e.t === 'P') {
    var cur = rrPersonalRecordFromRow(cells, row), rid = _rrRnBare(cur.masterRowId);
    if (!(rid === e.id || (e.fin && rid === e.pid) || (e.noId && !rid && _rrRnCopyIsOurs(cur)))) { log('nabpaper-skip', _rrNpLine(e) + ' (row changed)'); return 'settled'; }
    var paper = rrMasterByRowId(e.pid);
    if (!paper || _rrRnBare(paper.itemNum) !== e.to) { log('nabpaper-wait', _rrNpLine(e) + ' (the Paper row is not in this catalog)'); return 'pending'; }
    var X = PERSONAL_FIELD_INDEX, curRow = rrRecordRow(cur);
    // the catalog entry's fields (THE rule, rrCopyFieldsFromEntry), the Paper Items
    // section's Type, the sheet's own number; Date Added named so a blank stays blank
    var newRow = rrPersonalUpdateRow(cur, Object.assign({ itemNum: e.to, dateAdded: cur.dateAdded || '' },
      rrCopyFieldsFromEntry(paper, cur), { itemType: _rrNpPaperType() }));
    var ch = [];
    newRow.forEach(function (v, c) { if (_rrRnBare(v) !== _rrRnBare(curRow[c])) ch.push(c); });
    if (!ch.length) { log('nabpaper-skip', _rrNpLine(e) + ' (already right)'); return 'settled'; }
    // ONLY the changed cells. The link FIRST, the item number LAST: a pass cut off in
    // between leaves the copy on its Paper row's link under the old number, and the
    // next pass finishes it (the plan's half-way case). Each through THE guarded writer.
    var runs = rrColumnRuns(ch).map(function (r) { return [r[0], r[1]]; });
    var isLink = function (r) { return [X.masterKey, X.masterRowId].some(function (c) { return c !== undefined && c >= r[0] && c <= r[1]; }); };
    var hasNum = function (r) { return X.itemNum >= r[0] && X.itemNum <= r[1]; };
    runs.sort(function (a, b) { return (hasNum(a) - hasNum(b)) || (isLink(b) - isLink(a)) || (a[0] - b[0]); });
    for (var q = 0; q < runs.length; q++) {
      var ok = await rrVerifiedRowUpdate(sid, d.tab, row, d.tab + '!' + colLetter(runs[q][0]) + row + ':' + colLetter(runs[q][1]) + row,
        [newRow.slice(runs[q][0], runs[q][1] + 1)], expect, 'collection');
      if (!ok) { log('nabpaper-wait', _rrNpLine(e) + ' (refused at write)'); return 'pending'; }
      if (expect.foundRow) row = expect.foundRow;
    }
    e._row = row; e._cells = newRow;
  } else {
    if (!(await rrVerifiedRowUpdate(sid, d.tab, row, d.tab + '!A' + row + ':B' + row, [[e.to, '1']], expect, d.tab))) { log('nabpaper-wait', _rrNpLine(e) + ' (refused at write)'); return 'pending'; }
    if (expect.foundRow) row = expect.foundRow;
    e._row = row;
  }
  log('nabpaper-fix', _rrNpLine(e));
  return 'fixed';
}
// Memory learns what was written (by Inventory ID first, else sheet row + number).
function _rrNpRemember(fixed) {
  var find = function (list, row, num, inv) {
    var key = null;
    if (inv) Object.keys(list || {}).some(function (k) { var x = list[k]; if (x && _rrRnBare(x.inventoryId) === inv && _rrRnBare(x.itemNum) === num) { key = k; return true; } return false; });
    if (!key) Object.keys(list || {}).some(function (k) { var x = list[k]; if (x && Number(x.row) === Number(row) && _rrRnBare(x.itemNum) === num && (!inv || !_rrRnBare(x.inventoryId))) { key = k; return true; } return false; });
    return key;
  };
  fixed.forEach(function (e) {
    var list = e.t === 'P' ? state.personalData : (e.t === 'F' ? state.forSaleData : state.upgradeData);
    var k = find(list, e._row, e.n, e.i); if (!k) return;
    if (e.t === 'P') {
      // as the sheet will hand it back: a cell written "as typed" ('2338 kept as text) reads without its '
      var rec = rrPersonalRecordFromRow(e._cells.map(function (v) { return v == null ? '' : String(v).replace(/^'/, ''); }), e._row);
      list[k] = Object.assign(list[k], rec);
    } else { list[k].itemNum = e.to; list[k].variation = '1'; }
  });
  try { if (typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (eC) {}
}
var _rrNpTried = {};
function _rrNpDoneKey(sid) { return 'rr_nab_paper_done|' + _rrNpTable().id + '|' + sid; }
// THE pass. At most once per sheet per session. Returns null (not now) or
// { state: 'done'|'pending'|'unreachable', fixed, settled, pending, listed, stuck }.
async function rrNabPaperCatchUp() {
  if (!_rrNpTable() || !state || !state.personalSheetId) return null;
  var sid = state.personalSheetId;
  if (_rrNpTried[sid]) return null;
  try { if (localStorage.getItem(_rrNpDoneKey(sid))) return null; } catch (e) {}
  if (window._readOnlyMode || (typeof _rrOfflineNow === 'function' && _rrOfflineNow())) return null;
  if (!rrNabPaperLive()) return null;
  _rrNpTried[sid] = true;
  var log = function (ev, info) { try { if (typeof rrSyncLog === 'function') rrSyncLog(ev, info); } catch (eL) {} };
  var res = { state: '', fixed: 0, settled: 0, pending: 0, listed: [], stuck: [] };
  var fresh = await _rrRnReadSheet(sid);
  if (!fresh) { res.state = 'unreachable'; log('nabpaper-wait', 'the sheet could not be read'); return res; }
  var made = rrNabPaperPlanFrom(fresh);
  res.listed = made.listed; res.stuck = made.stuck;
  if (made.listed.length) log('nabpaper-listed', 'Want / Sold rows at a Nabisco sheet\'s number, NOT moved: ' + made.listed.join(' | ').slice(0, 600));
  if (made.stuck.length) log('nabpaper-listed', 'copies not certain to be a Nabisco sheet — NOT moved: ' + made.stuck.join(' | ').slice(0, 600));
  var fixed = [], waiting = {};
  for (var i = 0; i < made.plan.length; i++) {
    if (state.personalSheetId !== sid || window._readOnlyMode) { res.pending += made.plan.length - i; break; }
    var e = Object.assign({}, made.plan[i]), out;
    // a For Sale / Upgrade row moves only once its copy has (the plan lists copies first)
    if (e.t !== 'P' && e.i && waiting[e.i]) {
      if (waiting[e.i] === 'pending') { res.pending++; log('nabpaper-wait', _rrNpLine(e) + ' (its copy is not moved yet)'); }
      else { res.settled++; log('nabpaper-skip', _rrNpLine(e) + ' (its copy changed)'); }
      continue;
    }
    try { out = await _rrNpApplyOne(sid, e, log); }
    catch (err) { out = 'pending'; log('nabpaper-wait', _rrNpLine(e) + ' (' + String((err && err.message) || err).slice(0, 60) + ')'); }
    if (out === 'fixed') { res.fixed++; fixed.push(e); } else if (out === 'settled') res.settled++; else res.pending++;
    if (out !== 'fixed' && e.t === 'P' && e.i) waiting[e.i] = out;   // its For Sale / Upgrade rows stay where they are
  }
  if (fixed.length && state.personalSheetId === sid) _rrNpRemember(fixed);
  if (res.pending) { res.state = 'pending'; return res; }
  try { localStorage.setItem(_rrNpDoneKey(sid), '1'); } catch (eS) {}
  res.state = 'done';
  log('nabpaper-done', res.fixed + ' moved, ' + res.settled + ' already right or changed');
  return res;
}
if (typeof window !== 'undefined') {
  window.rrNabPaperLive = rrNabPaperLive; window.rrNabPaperPlanFrom = rrNabPaperPlanFrom; window.rrNabPaperCatchUp = rrNabPaperCatchUp;
}
// ── The fields a catalog entry decides on an owned copy (v0.9.1882 rule) ─────
// ONE rule, used by "Change catalog entry" (app-collection.js) and the
// Nabisco → Paper pass: a picked entry IS the identity — everything the entry
// decides follows it, the way a fresh save of that row would write it.
// Item Type is named only when the entry has one (a blank never wipes it).
function rrCopyFieldsFromEntry(entry, copy) {
  var out = {
    masterRowId: (typeof rrMasterRowIdOf === 'function') ? rrMasterRowIdOf(entry) : '',
    masterKey: (typeof rrMasterKeyOf === 'function') ? rrMasterKeyOf(entry) : '',
    era: entry._era || (copy && copy.era) || '',
    variation: String(entry.variation == null ? '' : entry.variation),
    masterDescription: String(entry.description || ''),
    variationDescription: String(entry.varDesc || ''),
    manufacturer: rrMakerOf({ row: entry, copy: copy }),
    roadName: String(entry.roadName || ''),
    roadNumber: String(entry.roadNum || ''),
    changedFields: ''   // ownwords: another entry's words are the catalog's again
  };
  if (entry.itemType) out.itemType = String(entry.itemType);
  if (copy && rrOwnMarks(copy).description) out.description = '';   // …and his description of the old one goes with it
  return out;
}
if (typeof window !== 'undefined') window.rrCopyFieldsFromEntry = rrCopyFieldsFromEntry;
// ── v0.9.1882 (Step 4): every catalog row an owned copy COULD be ────────────
// The rows under the copy's number and under its base number (2343-P → 2343),
// every maker and era, from the whole-catalog index when it is up and the
// loaded catalogs otherwise. Loaded rows first (they carry live edits); a row
// counts once (by Row ID, else by its old signature). This is the list "Change
// catalog entry" offers — the one place that decides what an item may become.
function rrCatalogCandidates(itemNum) {
  var n = String(itemNum == null ? '' : itemNum).trim();
  if (!n) return [];
  var keys = [n];
  var b = (typeof baseItemNum === 'function') ? String(baseItemNum(n) || '').trim() : '';
  if (b && b !== n) keys.push(b);
  var out = [], seen = {};
  var take = function (r) {
    if (!r) return;
    var sig = r.rowId ? ('#' + String(r.rowId).trim())
      : (String(r.itemNum) + '|' + String(r.variation || '') + '|' + String(r._tab || '') + '|' + String(r._era || '') + '|' + String(r.description || ''));
    if (seen[sig]) return;
    seen[sig] = 1; out.push(r);
  };
  [state.masterByItem, state.masterByItemAll].forEach(function (idx) {
    if (!idx || typeof idx.get !== 'function') return;
    keys.forEach(function (k) {
      var plain = idx.get(k) || [];
      plain.forEach(take);
      // v0.9.1885: the letter stamped on the car (6014 → X6014 Baby Ruth) is
      // a candidate too — the same rule rrDashedKin gives the Photo Inbox:
      // only from a catalogue (era) that also holds the plain number (Lionel
      // spells it both ways; Weaver's U1001 is not a Lionel 1001), from the
      // catalogue's own spellings (_letterKinRows), never a list of letters.
      if (plain.length && typeof _letterKinRows === 'function') {
        var eras = {}; plain.forEach(function (r) { if (r) eras[String(r._era || '')] = 1; });
        _letterKinRows(idx, k).forEach(function (r) { if (r && eras[String(r._era || '')]) take(r); });
      }
    });
  });
  // 2026-11-05: nothing under the number as written — the catalog may hold it
  // with (or without) its leading zeros (a copy saved as 1511 before the
  // catalog's S-Helper 01511 got its zero back). Fills a blank only.
  if (!out.length && typeof _zeroKinRows === 'function') {
    [state.masterByItem, state.masterByItemAll].forEach(function (idx) {
      keys.forEach(function (k) { _zeroKinRows(idx, k).forEach(take); });
    });
  }
  // 2026-11-24 (dashmaker): then its dash twin (K-675402 ↔ K675402, 6502-2 →
  // 6502) — candidates the member picks from, each showing its own catalog.
  if (!out.length && typeof _looseKinRows === 'function') {
    [state.masterByItem, state.masterByItemAll].forEach(function (idx) {
      keys.forEach(function (k) {
        _looseKinRows(idx, k, { suffix: true }).forEach(function (r) {
          // oldnumbers (2026-11-25): the base key of RK-2005LP is RK-2005L (the P off), whose old-number
          // twin is the HORN engine 30-2005-0 — a different item. An old-spelling twin counts only for
          // the number as saved.
          if (k !== n && typeof rrNumOldSpellingTwin === 'function' && rrNumOldSpellingTwin(r, k) && !rrNumOldSpellingTwin(r, n)) return;
          take(r);
        });
      });
    });
  }
  // 2026-11-24 (weavercr): then the custom-run cars that carry the number (a
  // copy typed by hand as Weaver 311202) — candidates the member picks from,
  // each showing its own catalog; "Now in the catalog" keeps only the copy's maker.
  if (!out.length && typeof rrCarNumberRows === 'function') rrCarNumberRows(n).forEach(take);
  return out;
}
if (typeof window !== 'undefined') window.rrCatalogCandidates = rrCatalogCandidates;

// ── 2026-11-12 — "CHANGE ITEM NUMBER": THE plan of what follows a copy ──────
// PLAN_2026-11-12_CHANGE_ITEM_NUMBER.md ([stated] Brad 10:52 CT "yes", 10:56 CT
// "yes and we need to emergency ship it"). A copy saved under the wrong number
// (Mike Caruso's Burlington SD80MAC on Lionel 38586, Norfolk Southern 7209)
// moves to the catalog entry the collector picked under ANOTHER number. PURE:
// it reads the lists and says which rows follow; the Update Info panel
// (app-collection.js rrApplyNumberMove) writes them. ONE place decides, so the
// panel and its tests can never disagree on what "follows" means.
//   copy   — the record (its inventoryId / groupId / itemNum as SAVED)
//   entry  — the picked catalog row (another number)
// Everything that follows is found by INVENTORY ID or GROUP — never by the old
// number alone (two copies of 38586 are two different engines):
//   pieces  — rows in the copy's group named <old>-BOX / -IS / -MBOX → <new>-…
//   forSale — the For Sale listing of THIS copy (by inventory id)
//   upgrade — the Upgrade-list entry of THIS copy (by inventory id)
//   sheets  — Instruction Sheets rows in the copy's group linked to the old number
//   parts   — Parts Needed rows for THIS copy (forInv) naming the old number
//   others  — how many OTHER copies of the new number are already owned
//   partners — group members (a tender) whose Matched To names the old number
//   oldShared / sharedGroup — other owned copies of the old number (anywhere / in
//             its group); a shared group leaves its boxes and sheets alone
// typed — the number the collector typed (its -P / -T / -C is kept). An entry
// from the copy's OWN list is never a move (review 2026-11-12, finding 1).
function rrNumberMovePlan(copy, entry, st, typed) {
  st = st || (typeof state !== 'undefined' ? state : {});
  var bare = function (v) { return String(v == null ? '' : v).trim().replace(/^'/, ''); };
  var up = function (v) { return bare(v).toUpperCase(); };
  var base = function (v) { return (typeof baseItemNum === 'function') ? up(baseItemNum(bare(v))) : up(v); };
  var from = bare(copy && copy.itemNum), entNum = bare(entry && entry.itemNum), ty = bare(typed).toUpperCase();
  // one spelling of a unit letter: 2343P = 2343-P (the catalog writes no dash, the app does)
  var canon = function (v) { return up(v).replace(/[-\s]?([PDTC])$/, '-$1'); };
  var suffixed = function (v) { return /[-\s]?[PDTC]$/i.test(bare(v)) && canon(v) !== up(v).replace(/[-\s]?[PDTC]$/i, ''); };
  // The number the copy takes: what the collector TYPED (in capitals) when it names
  // this entry (2367-P keeps its -P; the catalog writes 2367P / 2367), else the entry's own.
  var to = (ty && (up(ty) === up(entNum) || base(ty) === base(entNum))) ? ty : entNum;
  // 2026-11-24 (weavercr, review finding 1): a Weaver custom run has no item
  // number — the copy takes the number on the car (311202), never "CUSTOM RUN".
  if (typeof rrCustomRunNumber === 'function' && rrCustomRunNumber(entry)) to = rrCustomRunNumber(entry);
  var out = { from: from, to: to, change: false, pieces: [], partners: [], forSale: null, upgrade: null, sheets: [], parts: [],
              others: 0, oldShared: 0, sharedGroup: 0 };
  if (!copy || !entry || !from || !to || canon(from) === canon(to)) return out;
  // Review 2026-11-12 (finding 1): an entry from the copy's OWN list (its number,
  // its base number 2343 for a 2343-P, a letter or zero twin) is an entry change,
  // never a number change — the copy keeps the number it was saved under.
  if (!ty && typeof rrCatalogCandidates === 'function') {
    var own = rrCatalogCandidates(from) || [];
    var eid = bare(entry.rowId);
    if (own.some(function (r) { return r === entry || (eid && bare(r && r.rowId) === eid); })) return out;
  }
  // typed the same engine with no unit letter (2343 for a 2343-P): not a move. A
  // different letter (2343-T for a 2343-P — a powered / dummy mix-up) IS a move.
  if (ty && base(ty) === base(from) && !suffixed(ty)) return out;
  out.change = true;
  var inv = bare(copy.inventoryId), gid = bare(copy.groupId);
  var pieceRe = (typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.pieceRe) || /-(BOX|MBOX|IS)$/i;
  var pd = st.personalData || {};
  var isSelf = function (k, p) { return p === copy || (inv && bare(p.inventoryId) === inv); };
  // Review (finding 3): a group holding ANOTHER copy of the old number (two 2442s in
  // a set) — its boxes, sheets and partners could be either copy's, so they stay.
  Object.keys(pd).forEach(function (k) {
    var p = pd[k];
    if (!p || !p.owned || isSelf(k, p)) return;
    var n = bare(p.itemNum);
    if (up(n) === up(from)) { out.oldShared++; if (gid && bare(p.groupId) === gid) out.sharedGroup++; }
    if (!pieceRe.test(n) && up(n) === up(to)) out.others++;
  });
  Object.keys(pd).forEach(function (k) {
    var p = pd[k];
    if (!p || !p.owned || isSelf(k, p) || !gid || bare(p.groupId) !== gid || out.sharedGroup) return;
    var n = bare(p.itemNum);
    if (pieceRe.test(n)) {   // a piece of THIS copy: same group, named after the old number
      var stem = n.replace(pieceRe, ''), tail = n.slice(stem.length);
      if (up(stem) !== up(from)) return;
      var shared = 0;   // other owned rows with the piece's number (a shared Add-a-Piece folder)
      Object.keys(pd).forEach(function (k2) { var q = pd[k2]; if (q && q.owned && k2 !== k && up(q.itemNum) === up(n)) shared++; });
      out.pieces.push({ key: k, from: n, to: to + tail.toUpperCase(), shared: shared });
    } else if (up(p.matchedTo) === up(from)) {
      out.partners.push(k);   // a tender / partner in its group that names it (Matched To)
    }
  });
  if (inv && st.forSaleData && st.forSaleData[inv] && up(st.forSaleData[inv].itemNum) === up(from)) out.forSale = inv;
  if (inv && st.upgradeData && st.upgradeData[inv] && up(st.upgradeData[inv].itemNum) === up(from)) out.upgrade = inv;
  if (gid && !out.sharedGroup && st.isData) {
    Object.keys(st.isData).forEach(function (k) {
      var s = st.isData[k];
      if (!s || bare(s.groupId) !== gid || up(s.linkedItem) !== up(from)) return;
      var sn = bare(s.sheetNum);
      out.sheets.push({ key: k, sheetNum: sn, newSheetNum: up(sn) === up(from) + '-IS' ? to + '-IS' : sn });
    });
  }
  if (inv && st.partsData) {
    Object.keys(st.partsData).forEach(function (k) {
      var p = st.partsData[k];
      if (p && bare(p.forInv) === inv && up(p.forItem) === up(from)) out.parts.push(k);
    });
  }
  return out;
}
if (typeof window !== 'undefined') window.rrNumberMovePlan = rrNumberMovePlan;

// ══ 2026-11-07 (onerow) — WHICH CATALOG ROW IS THIS ITEM: THE ONE RULE ════
// [stated] Brad: "ONE place that decides 'which catalog row is this item', used
// by everything". His postwar 2338 GP-7 had no Trainz diagram button because
// the copy was tied to the Nabisco cereal-promo row that shares its number (it
// holds Var 1 and sits in front of the engine): Promotional → Accessory, and an
// accessory never matches a diesel drawing. Brad's 2.08–2.21 decision: "the
// 2338 is a nabisco cereal prize. so it is an accessory. the 2338 lionel
// engine, is an engine" — both rows are right; the LOOKUP was wrong.
// rrRowKind is THE answer to "is this catalog row the thing itself?". It used
// to live in the Photo Inbox (photo-inbox.js _pinDemotedRow, v0.9.1119) and
// only two places asked it; findMaster, the backfills, the dashboard and the
// Trainz button never did. Measured on the master 2026-11-07: 31 such rows
// share a tab and a number with a real item; the old word list caught 11
// (promos only — no packet, no replacement part) and wrongly caught the MPC
// "Instruction Car" (a real car).
//   'set'   — a set row (sets tab, or a type with the word Set)
//   'paper' — promos, paper, catalogs, displays, instruction SHEETS, sales
//             material, memorabilia, ephemera, manuals, magazines, records,
//             certificates, newsletters, boxes (type or tab)
//   'part'  — parts packets, "Separate Sale" replacement parts, parts rows /
//             parts catalogs
//   'item'  — everything else: the thing itself
// The words live in RR_ROW_KIND_WORDS (config.js) — one list.
function rrRowKind(row) {
  if (!row) return 'item';
  var W = (typeof RR_ROW_KIND_WORDS !== 'undefined') ? RR_ROW_KIND_WORDS : null;
  if (!W) return 'item';
  var t = String(row.itemType || '').trim(), tab = String(row._tab || '').trim();
  if (W.set.type.test(t) || W.set.tab.test(tab)) return 'set';
  if (W.item.test(t)) return 'item';                 // "Instruction Car" — a real car
  if (W.paper.type.test(t) || W.paper.tab.test(tab)) return 'paper';
  if (W.part.type.test(t) || W.part.tab.test(tab)) return 'part';
  return 'item';
}
// The Photo Inbox and My Collection's tie-break demote sets and paper (a photo
// of a car is never the set or the box it came in) — the same rule, read
// through here. Parts rows are NOT demoted there: a photo of a part is read
// against the parts catalogs as before (only findMaster holds parts back).
function rrDemotedRow(row) { var k = rrRowKind(row); return k === 'set' || k === 'paper'; }
// findMaster's question: a promo / paper / box / part row must never WIN a
// lookup on its own while a real item answers the same number. Sets are NOT
// held back here — a collector owns a diesel set as one thing.
function _rrLookupDemoted(row) { var k = rrRowKind(row); return k === 'paper' || k === 'part'; }
// The owner of the box, the promo sheet or the part says so in the copy's own
// type (the v0.9.1731 box-owner rule) — then nothing is held back.
function _rrPreferWantsDemoted(prefer) {
  if (!prefer) return false;
  var t = String(prefer.type || prefer.itemType || '').trim();
  return !!t && _rrLookupDemoted({ itemType: t });
}
// The era a caller names, as an ERA_TABS key — "Postwar" / "Lionel Postwar"
// (what set-member saves write) and "pw" all mean pw. The ONE era cleaner is
// _rrEraKeyOf (wizard-pdlookup.js, which My Collection already uses); before
// this, findMaster read ERA_TABS["Postwar"], found nothing, and gave the
// postwar row no weight at all.
function _rrPreferEraKey(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  var k = (typeof _rrEraKeyOf === 'function') ? _rrEraKeyOf(s) : s;
  try { if (typeof ERA_TABS !== 'undefined') { if (ERA_TABS[k]) return k; if (ERA_TABS[s]) return s; } } catch (e) {}
  return '';
}
// THE catalog row of an OWNED copy, and THE type that goes with it. When a
// catalog row answers, its type wins everywhere (the dashboard, reports,
// labels, the Trainz button); the copy's own Item Type column only speaks for
// an item with no catalog row (a manual entry). Brad's 58 snow plow carried
// "Accessory" in its own column while its catalog row says Motorized Unit.
function rrCopyRow(pd) {
  try {
    if (!pd || !pd.itemNum || typeof findMaster !== 'function') return null;
    return findMaster(pd.itemNum, pd.variation, pd);
  } catch (e) { return null; }
}
// 2026-11-08 (notsure): THE catalog row AS AN OWNED COPY SHOWS IT. A copy saved
// "not sure" of its variation is drawn on its item's real row (the v0.9.1120
// rule: one row lights up), and that row carries a variation — so the item
// page said "Var. 1", showed variation 1's description, the Update Info box
// read Var. 1 back as the copy's own and wrote it, and the remove box said
// "(Var. 1)". The variation shown, and its description, are the COPY's: when
// the copy's variation is not the row's, the row is shown with the copy's
// variation and no variation description. The same row object when they agree.
function rrCopyRowView(row, pd) {
  if (!row || !pd || !pd.itemNum) return row;   // no copy in hand ({} from a missed key) — the row as it is
  var cv = String(pd.variation == null ? '' : pd.variation).trim();
  var rv = String(row.variation == null ? '' : row.variation).trim();
  var out = (typeof rrSameVar === 'function' ? rrSameVar(cv, rv) : cv.toUpperCase() === rv.toUpperCase()) ? row
    : Object.assign({}, row, { variation: cv, varDesc: '', kwNum: '', _kwNoBook: true });   // kwnumbers: and not the row's KW number either (kwbook: nor the book's)
  // 2026-12-18 (kwbook): with KW numbers on, a 6464 is shown in the book's words —
  // a car COTT also has keeps its row and variation; a car only in the book was
  // saved with its KW number as the variation (kw-book.js, rrKwBookView).
  if (typeof rrKwBookView === 'function') { var kv = rrKwBookView(out, pd); if (kv) return rrOwnWords(kv, pd); }
  return rrOwnWords(out, pd);   // ownwords: his own road name / description, when he changed one
}
// ══ 2026-12-28 — A COLLECTOR'S OWN WORDS ON A CATALOG ITEM (ownwords) ════════
// [stated] Brad: "if a customer want to change a cataloged item, we allow them but
// we put an astrix denoting it's been modified". PLAN_2026-12-28_EDIT_CATALOG_ITEMS.
// THE one place that says what a copy shows for its road name and description:
//   rrOwnMarks(pd)       the fields he changed ({} on every untouched copy)
//   rrOwnWords(row, rec) the catalog row with his words in it — for searching,
//                        sorting, filtering and links. THE SAME ROW OBJECT when
//                        nothing was changed, so an untouched copy cannot differ.
//   rrOwnShown(row, rec) the same with the * drawn on — for the screen, print, sharing
//   rrOwnStar(rec, key)  '*' or ''
// rec is the owned copy, or a For Sale / Upgrade entry that names one (inventoryId).
// The * is never saved. Road name lives in the copy's Road Name cell, description
// in its Description cell; Changed Fields says which of them count.
var RR_OWN_FIELDS = { roadName: 'Road Name', description: 'Description' };
function _rrOwnCopy(rec) {
  if (!rec || typeof rec !== 'object') return null;
  if (rec.changedFields !== undefined) return rec;
  var inv = String(rec.inventoryId == null ? '' : rec.inventoryId).trim();
  var all = (typeof state !== 'undefined' && state && state.personalData) || null;
  var pd = (inv && all) ? all[inv] : null;
  return (pd && pd !== rec && String(pd.inventoryId || '').trim() === inv) ? pd : rec;
}
function rrOwnMarks(rec) {
  var pd = _rrOwnCopy(rec), out = {};
  var raw = String((pd && pd.changedFields) || '').trim();
  if (!raw || String(pd.era || '') === 'Manual') return out;   // a hand-typed item is all his own words
  var said = raw.toLowerCase().split(',').map(function (w) { return w.trim(); });
  Object.keys(RR_OWN_FIELDS).forEach(function (k) {
    if (said.indexOf(RR_OWN_FIELDS[k].toLowerCase()) >= 0 && String(pd[k] == null ? '' : pd[k]).trim()) out[k] = 1;
  });
  return out;
}
function rrOwnMarksCell(marks) {
  return Object.keys(RR_OWN_FIELDS).filter(function (k) { return marks && marks[k]; }).map(function (k) { return RR_OWN_FIELDS[k]; }).join(', ');
}
function _rrOwnRow(row, rec, star) {
  if (!row || !rec) return row;
  var m = rrOwnMarks(rec), keys = Object.keys(m);
  if (!keys.length) return row._ownOf || row;   // never another copy's words
  var pd = _rrOwnCopy(rec), base = row._ownOf || row;
  var out = Object.assign({}, row, { _ownOf: base });
  keys.forEach(function (k) { out[k] = String(pd[k]).trim() + (star ? '*' : ''); });
  return out;
}
function rrOwnWords(row, rec) { return _rrOwnRow(row, rec, false); }
function rrOwnShown(row, rec) { return _rrOwnRow(row, rec, true); }
function rrOwnStar(rec, key) { return rrOwnMarks(rec)[key] ? '*' : ''; }

// "Did you mean …?" — [stated] Brad: "it maybe the customer picked the wrong number or
// missed a -1 or something like that". The SAME maker's entries close to the copy's number
// (its own list, another ending, the number written another way) whose road name is the
// one he typed. Offered, never taken by itself.
function rrOwnRoadKey(v) {
  return String(v == null ? '' : v).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(the|railroad|railway|rail|road|rr|ry|rwy|lines?|company|co)\b/g, ' ').replace(/\s+/g, ' ').trim();
}
function rrOwnRoadHits(num, maker, road, current) {
  var want = rrOwnRoadKey(road), n = String(num == null ? '' : num).trim().replace(/^'/, '');
  if (!want || !n) return [];
  var rows = [], seen = [];
  var take = function (r) { if (r && seen.indexOf(r) < 0) { seen.push(r); rows.push(r); } };
  rrCatalogCandidates(n).forEach(take);
  var stem = n.replace(/-\d{1,3}$/, '');
  if ((stem.match(/\d/g) || []).length < 3) stem = n;   // 6-8359: the 6 is Lionel's prefix, not a number with an ending
  var up = stem.toUpperCase(), rowsOf = function (k) {
    var got = [];
    [state.masterByItem, state.masterByItemAll].forEach(function (idx) { if (idx && typeof idx.get === 'function') got = got.concat(idx.get(k) || []); });
    return got;
  };
  [state.masterByItem, state.masterByItemAll].forEach(function (idx) {
    if (!idx || typeof idx.forEach !== 'function') return;
    idx.forEach(function (list, k) {
      var K = String(k).toUpperCase();
      if (K === up || (K.indexOf(up + '-') === 0 && /^\d{1,3}$/.test(K.slice(up.length + 1)))) (list || []).forEach(take);
    });
  });
  if (typeof rrNumFormRows === 'function') rrNumFormRows(n, rowsOf).forEach(function (x) { take(x.row); });
  var curId = String((current && (current._ownOf || current).rowId) || '').trim(), words = want.split(' ');
  var key = function (r) { return [r.rowId || '', r.itemNum, r.variation || '', r._era || '', r.description || ''].join('|'); }, had = {};
  rows = rows.filter(function (r) {
    if (r === current || (current && r === current._ownOf) || (curId && String(r.rowId || '').trim() === curId)) return false;
    if (_rrLookupDemoted(r) || had[key(r)]) return false;
    if (maker && !rrMakerSame(maker, rrMakerOf({ row: r }))) return false;
    had[key(r)] = 1; return true;
  });
  var exact = [], near = [];
  rows.forEach(function (r) {
    var full = rrOwnRoadKey(r.roadName);
    if (!full) return;
    var marks = (String(r.roadName).match(/\(([^)]+)\)/) || [])[1];   // "Santa Fe (ATSF)"
    var bare = rrOwnRoadKey(String(r.roadName).replace(/\([^)]*\)/g, ' '));
    if (full === want || bare === want || (marks && rrOwnRoadKey(marks) === want)) { exact.push(r); return; }
    var has = full.split(' ');
    if (words.every(function (w) { return has.indexOf(w) >= 0; }) || (bare && bare.split(' ').every(function (w) { return words.indexOf(w) >= 0; }))) near.push(r);
  });
  return (exact.length ? exact : near).slice(0, 6);
}
if (typeof window !== 'undefined') {
  window.RR_OWN_FIELDS = RR_OWN_FIELDS; window.rrOwnMarks = rrOwnMarks; window.rrOwnMarksCell = rrOwnMarksCell;
  window.rrOwnWords = rrOwnWords; window.rrOwnShown = rrOwnShown; window.rrOwnStar = rrOwnStar;
  window.rrOwnRoadKey = rrOwnRoadKey; window.rrOwnRoadHits = rrOwnRoadHits;
}

function rrCopyTypeWord(pd, row) {
  var m = (row === undefined) ? rrCopyRow(pd) : row;
  return String((m && m.itemType) || (pd && pd.itemType) || '').trim();
}
function rrCopyBucket(pd, row) {
  if (!pd || typeof getTypeBucket !== 'function') return '';
  var m = (row === undefined) ? rrCopyRow(pd) : row;
  if (m) return getTypeBucket(m) || '';
  var t = String(pd.itemType || '').trim();
  return t ? (getTypeBucket({ itemType: t }) || '') : '';
}
if (typeof window !== 'undefined') {
  window.rrRowKind = rrRowKind; window.rrDemotedRow = rrDemotedRow;
  window.rrCopyRow = rrCopyRow; window.rrCopyTypeWord = rrCopyTypeWord; window.rrCopyBucket = rrCopyBucket;
  window.rrCopyRowView = rrCopyRowView;
}

function findMaster(itemNum, variation, prefer) {
  if (!itemNum) return null;
  // v0.9.732 (Brad's 4C, FINAL): when the caller passes the personal row as
  // `prefer` and that row is a MANUAL entry, there is no catalog identity —
  // ever. One guard here covers every display/lookup path at once.
  if (prefer && String(prefer.era || '') === 'Manual') return null;
  // v0.9.1880: a saved ROW ID answers first and exactly — the one link two
  // products can never share. Checked against the item's own number and
  // variation (_rrRowIdFits); otherwise the stored key / scoring below.
  if (prefer && prefer.masterRowId) {
    var _byId = rrMasterByRowId(prefer.masterRowId);
    if (_byId && _rrRowIdFits(_byId, itemNum, variation)) return _byId;
  }
  // zerobridge (2026-11-08): a saved copy of a reference-book row the master
  // deleted lands on the row the delete record names as its keeper
  // (rrBookCopyRedirect; table RR_BOOK_COPY_REDIRECT, config.js).
  if (prefer && typeof rrBookCopyRedirect === 'function') {
    var _bcK = rrBookCopyRedirect(prefer, itemNum, variation);
    if (_bcK) return _bcK;
  }
  // v0.9.1198: a STORED key answers outright — no scoring, no guessing. Many
  // call sites already pass the personal row as `prefer`; rows saved from
  // v0.9.1198 on carry pd.masterKey, so those joins upgrade to lookups
  // automatically. Guarded by item number so a stale/foreign key can never
  // hand back a different item's row.
  if (prefer && prefer.masterKey) {
    var _byKey = rrMasterByKey(prefer.masterKey);
    // v0.9.1795: the app writes 520-P, the catalog files it as 520, and the
    // key says pw|520|1 — so the plain comparison refused EVERY stored key on a
    // -P / -D / -T row and sent it to the guessing path below. baseItemNum is
    // the bridge the rest of the app already uses for exactly this.
    // 2026-11-07 (onerow): a key with a BLANK variation names no row on
    // purpose — on 772 postwar numbers the only blank-variation row is the
    // BOX ("pw|6427|" → Lionel PW - Boxes). It answers only for the box's
    // owner or when the era holds no real item under that number. It is
    // swapped for that real row — same number, same catalog — never dropped
    // (dropping it let the scorer below pick another catalog's 810).
    if (_byKey && _rrLookupDemoted(_byKey) && !_rrPreferWantsDemoted(prefer)
        && !String(prefer.masterKey).split('|').slice(2).join('|').trim()) {
      var _kReal = _rrRealRowsOf(_byKey);
      if (_kReal.length) _byKey = _kReal[0];
    }
    if (_byKey) {
      var _kn = String(_byKey.itemNum).trim(), _in = String(itemNum).trim();
      if (_kn === _in || (typeof baseItemNum === 'function' && baseItemNum(_in) === _kn)
          || (typeof rrNumZeroTwin === 'function' && rrNumZeroTwin(_kn, _in))   // 2026-11-05: 1511 saved, 01511 in the catalog
          || (typeof rrNumSame === 'function' && rrNumSame(_kn, _in))           // numspell: 18319 saved, 6-18319 in the catalog
          || (typeof rrNumLooseTwin === 'function' && rrNumLooseTwin(_byKey, _in)) // dashmaker: K-675402 saved, K675402 in the catalog
          || (typeof rrNumCarTwin === 'function' && rrNumCarTwin(_byKey, _in))     // weavercr: 311202 saved, the car's CUSTOM RUN row in the catalog
          || (typeof _rrBookCopyPairFits === 'function' && _rrBookCopyPairFits(_byKey, _in, variation))) return _byKey;   // zerobridge: a back-filled keeper's key holds
    }
  }
  // v0.9.971 (Brad): ONE lookup, TWO layers. Layer 1 is the loaded (enabled-
  // era) index — byte-for-byte the old behavior, so nothing regresses. Only
  // on a total miss does Layer 2 answer: the FULL-catalog index covering every
  // era (built in the background below), so an MTH/Atlas/Weaver number
  // resolves even when those catalogs aren't in the user's collecting prefs.
  // ── v0.9.1795: LAYER 1 WINNING ON *ANY* HIT WAS NUMBER-ONLY FIRST-FIND ────
  // Brad's 520-P Box Cab Electric came up as a "Knuckle Coupler Kit". Measured
  // against the master: American Flyer S (Gilbert) 520 IS a Knuckle Coupler
  // Kit. With Postwar unticked in What I Collect the Lionel Postwar catalog is
  // not in Layer 1, the Gilbert one is, and "return the first layer that
  // answers at all" handed back another maker's 520 while the right row sat in
  // Layer 2 — and while the owned row itself said era: pw.
  //
  // So: when the owned row NAMES its catalog, a Layer-1 answer from a
  // DIFFERENT catalog does not end the search. Layer 2 is asked, and its
  // answer is taken only if it IS from the named catalog. Otherwise nothing
  // changes — this can only ever replace a wrong-catalog answer with a
  // right-catalog one.
  var _want = _preferEraOf(prefer);
  var _r = _findMasterCore(state.masterByItem, itemNum, variation, prefer);
  // 2026-11-05: a Layer-1 answer that is only the number's leading-zero twin
  // (01511 → 1511) does not end the search either — the full catalog may hold
  // the number exactly as written, and an exact row always wins.
  // 2026-11-24 (dashmaker): nor does one that is only its dash twin (K-675402 → K675402).
  var _twinOf = function (r) { return !!r && ((typeof rrNumZeroTwin === 'function' && rrNumZeroTwin(r.itemNum, itemNum)) || (typeof rrNumLooseTwin === 'function' && rrNumLooseTwin(r, itemNum))); };
  var _rTwin = !!(_r && _twinOf(_r));
  // 2026-11-10 (numspell): nor does an answer that is only the number's "6-"
  // spelling (18319 asked, 6-18319 found) — the full catalog may hold 18319.
  var _asked = String(itemNum).trim();
  var _rSpell = !!(_r && typeof rrNumFull === 'function' && String(_r.itemNum).trim() !== _asked && String(_r.itemNum).trim() === rrNumFull(_asked));
  if (_r && (_rTwin || _rSpell) && state.masterByItemAll) {
    var _rX = _findMasterCore(state.masterByItemAll, itemNum, variation, prefer);
    var _rXok = _rX && (_rTwin ? !_twinOf(_rX) : String(_rX.itemNum).trim() === _asked);
    if (_rXok && (!_want || String(_rX._era || '') === _want)) return _rX;
  }
  if (_r && (!_want || String(_r._era || '') === _want)) return _r;
  if (state.masterByItemAll) {
    var _r2 = _findMasterCore(state.masterByItemAll, itemNum, variation, prefer);
    if (_r2 && (!_r || String(_r2._era || '') === _want)) return _r2;
    // stdmodern C2: the named catalog has no row of this number any more (a
    // Lionel-tab copy of an MTH 11- train, deleted once the MTH row says "Also
    // Sold As: Lionel Corporation"). A row also sold as that catalog's maker IS
    // its row now — never another maker's row of the same number (MTH O).
    if (_r2 && typeof _rrRowSoldAsEra === 'function' && !_rrRowSoldAsEra(_r, _want) && _rrRowSoldAsEra(_r2, _want)) return _r2;
  }
  return _r || null;
}
// ══ stdmodern C2 (2026-11-08) — A SAVED COPY WHOSE CATALOG ROW IS GONE ══════
// [stated] Brad, PLAN_2026-11-08_LIONEL_STANDARD_MODERN ("yes"; "put a, b, and
// c together"): MTH's licensed Lionel Corporation Tinplate trains live ONCE, on
// the MTH tab, with "Also Sold As: Lionel Corporation"; the 374 copies typed onto
// Lionel MPC-Modern are to be removed. A collector who saved one of those copies
// still names the Lionel modern catalog (era / masterKey / masterRowId); when
// its row is gone the number alone lands on whichever row of that number loaded
// first. Measured 2026-11-08: each of the Lionel tab's 373 different 11- numbers
// has exactly ONE other row today (238 on MTH Tinplate, 58 on MTH O, none on
// both) — so the risk comes once Part B moves / deletes rows and a number gains a
// second row on another tab (a copied MTH Tinplate row beside MTH O's, say), the
// MTH O one loading first. So: a row "also sold as" the named catalog's maker
// counts as that catalog — but ONLY when the catalog itself holds no row of the
// number (_findMasterCore arms it; findMaster asks it last), so nothing changes
// for a copy whose own row still exists. Same period only, and a period must be
// KNOWN on both sides (_itemEraPeriod — a year, or the era's own entry; never
// guessed): a Lionel Postwar copy never lands on a modern MTH reissue this way.
function _rrRowSoldAsEra(row, era) {
  if (!row || !era || String(row._era || '') === era) return false;
  var mk = '';
  try { mk = (typeof ERAS !== 'undefined' && ERAS[era] && ERAS[era].manufacturer) || ''; } catch (e) {}
  if (!mk || typeof rrRowAlsoSoldBy !== 'function' || !rrRowAlsoSoldBy(row, mk)) return false;
  try {
    if (typeof _itemEraPeriod !== 'function') return false;   // no period to compare: no match
    var a = _itemEraPeriod(row), b = _itemEraPeriod({ _era: era });
    if (!a || !b || a !== b) return false;                    // an unknown period never matches
  } catch (e2) { return false; }
  return true;
}
if (typeof window !== 'undefined') window._rrRowSoldAsEra = _rrRowSoldAsEra;
// ══ zerobridge (2026-11-08) — THE BOOK COPIES THE MASTER DELETES ════════════
// (table: RR_BOOK_COPY_REDIRECT, config.js — FINAL_RECORD's Write 2, by Row ID)
// [stated] Brad 20:17 CT "yes" (PLAN_2026-11-08_LIONEL_STANDARD_MODERN, Q7 /
// Q8): a saved copy of a deleted reference-book row lands on the row that keeps
// its train — MTH's "-0" (else "-1") where the book wrote the number without
// MTH's ending (11-1005 -> 11-1005-0). stdmodern C2 only reaches a row of the
// SAME number; these numbers differ, so no rule may guess: the keeper is named,
// row by row, in the table. A saved copy is redirected ONLY when
//   · its Row ID (or, with none, its Master Key) is one of the deleted rows,
//   · it is the deleted row's own item: its number, and its variation when it
//     names one (_rrBcEntryFits — the SAME rule the back-filled pair is held to),
//   · that row does not answer (rrMasterByRowId) — before the master's delete
//     it does, so nothing changes,
//   · and the keeper is in the catalog, still under the keeper's number.
// No wait for the whole catalog: a table row names its keeper, the same train,
// so a copy lands on it as soon as the keeper's row is loaded — no flicker on
// start-up (a copy whose deleted row merely is not loaded YET also lands on its
// keeper meanwhile: the same train). Nothing else changes.
function _rrBcTable() {
  return (typeof RR_BOOK_COPY_REDIRECT !== 'undefined' && RR_BOOK_COPY_REDIRECT && RR_BOOK_COPY_REDIRECT.rows) ? RR_BOOK_COPY_REDIRECT : null;
}
// The table read two ways, once: by the deleted row's Master Key, and by keeper.
var _rrBcIdx = null;
function _rrBcIndex() {
  var T = _rrBcTable();
  if (!T) return null;
  if (_rrBcIdx && _rrBcIdx.t === T) return _rrBcIdx;
  var byKey = new Map(), byKeeper = new Map();
  Object.keys(T.rows).forEach(function (id) {
    var e = T.rows[id];
    byKey.set(e[0] + '|' + e[1] + '|' + e[2], id);
    if (!byKeeper.has(e[3])) byKeeper.set(e[3], []);
    byKeeper.get(e[3]).push(id);
  });
  _rrBcIdx = { t: T, byKey: byKey, byKeeper: byKeeper };
  return _rrBcIdx;
}
// THE one rule: is this copy (its number, its variation) the deleted row's item?
// The number exactly; a variation the copy names must be the row's (blank names none).
function _rrBcEntryFits(e, itemNum, variation) {
  if (!e || String(itemNum == null ? '' : itemNum).trim() !== e[1]) return false;
  var v = String(variation == null ? '' : variation).trim();
  return !v || (typeof rrSameVar === 'function' ? rrSameVar(v, e[2]) : v.toUpperCase() === String(e[2]).toUpperCase());
}
// The keeper row for a saved copy (prefer) looked up under itemNum, or null.
function rrBookCopyRedirect(prefer, itemNum, variation) {
  if (!prefer) return null;
  var I = _rrBcIndex();
  if (!I) return null;
  var id = String(prefer.masterRowId || '').trim();
  if (!id || !I.t.rows[id]) {
    if (id) return null;                                                     // its Row ID names another row: not ours
    id = I.byKey.get(String(prefer.masterKey || '').trim()) || '';           // no Row ID: its Master Key
    if (!id) return null;
  }
  var e = I.t.rows[id];
  if (!_rrBcEntryFits(e, itemNum, variation)) return null;                 // only the deleted row's own item
  try {
    if (rrMasterByRowId(id)) return null;                                    // the row is still there
    var k = rrMasterByRowId(e[3]);
    if (!k || String(k.itemNum == null ? '' : k.itemNum).trim() !== e[4]) return null;   // the keeper must be there, under its number
    return k;
  } catch (eX) { return null; }
}
// A copy the redirect landed on its keeper keeps it: once a back-fill writes the
// keeper's Row ID (or Master Key) onto the copy, that link names a row of
// ANOTHER number — this says the pair is the table's own (the copy is the
// deleted row's item, _rrBcEntryFits; the row is its keeper, under the keeper's
// number), so the link holds.
function _rrBookCopyPairFits(row, itemNum, variation) {
  var I = _rrBcIndex();
  if (!I || !row || !row.rowId) return false;
  var ids = I.byKeeper.get(String(row.rowId).trim());
  if (!ids) return false;
  var rn = String(row.itemNum == null ? '' : row.itemNum).trim();
  return ids.some(function (id) {
    var e = I.t.rows[id];
    if (rn !== e[4]) return false;                                           // the keeper still under its number
    return _rrBcEntryFits(e, itemNum, variation);
  });
}
if (typeof window !== 'undefined') { window.rrBookCopyRedirect = rrBookCopyRedirect; window._rrBookCopyPairFits = _rrBookCopyPairFits; }
// The real item rows (rrRowKind 'item' or 'set') filed under a row's number in
// the same era — the test for "something real answers this number".
function _rrRealRowsOf(row) {
  try {
    var k = String(row.itemNum || '').trim();
    var a = (state.masterByItem && state.masterByItem.get(k)) || [];
    var b = (state.masterByItemAll && state.masterByItemAll.get(k)) || [];
    return a.concat(b).filter(function (r) { return r && r._era === row._era && !_rrLookupDemoted(r); });
  } catch (e) { return []; }
}
// The catalog an owned row names: its stored key first (exact), else its era
// column. Only a REAL era counts — 'Manual', a label, or a blank names nothing.
function _preferEraOf(prefer) {
  if (!prefer) return '';
  try {
    var mr = String(prefer.masterRowId || '');   // v0.9.1880: the saved row, exactly
    if (mr) { var rr0 = rrMasterByRowId(mr); if (rr0 && rr0._era && typeof ERA_TABS !== 'undefined' && ERA_TABS[rr0._era]) return rr0._era; }
    var mk = String(prefer.masterKey || '');
    if (mk.indexOf('|') > 0) { var e1 = mk.split('|')[0]; if (typeof ERA_TABS !== 'undefined' && ERA_TABS[e1]) return e1; }
    var e2 = _rrPreferEraKey(prefer.era);    // 2026-11-07: "Postwar" = pw
    if (e2) return e2;
  } catch (e) {}
  return '';
}
// ══ v0.9.1730 — THE LETTER STAMPED ON THE CAR ═════════════════════════════
// Brad photographed his Erie boxcar and the app answered "3830 — Flatcar with
// Operating Submarine". Its own trace showed it had READ the right number:
// "Numbers seen: 6454 …". The car is stencilled X6454 BUILT BY LIONEL.
//
// Nothing was missing from the catalog. The reference book transcribed this
// family under the mark on the car's side, so all 23 rows (Baby Ruth, Santa
// Fe, New York Central, Erie, Pennsylvania, Southern Pacific) are filed under
// "X6454" — and the plain "6454" belongs to ATLAS. So the postwar lookup for
// 6454 missed, the only 6454 in the master was another maker's, the era filter
// correctly refused it, and the reader fell through to a number assembled out
// of loose digits. Twenty-nine postwar numbers carry such a letter (X2454,
// X2458, X3464, X3474, X4454, X6004, the L-series lamps); thirteen cannot be
// reached by typing the number at all, and X6454 lands on a different maker.
//
// This is the P/D/T/C suffix problem with the affix on the other end, so it
// gets the same answer: one bridge, at the one function every lookup already
// routes through — the Photo Inbox, typed entry, Lens, the wizard and Research
// all cross it at once.
//
// Deliberately NOT a list of letters to try. Guessing "L" onto a typed 430
// would hand back a lamp instead of the 430 someone meant. The bridge is built
// FROM the master, so only a spelling the catalog actually contains can ever
// be offered — and it is consulted ONLY when the number as typed has nothing
// for the catalog being asked about, so no answer that works today can change.
var _lkCache = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
function _letterKinRows(idx, bare) {
  if (!idx || typeof idx.forEach !== 'function') return [];
  if (!bare || !/^\d{2,6}$/.test(bare)) return [];
  var ent = _lkCache && _lkCache.get(idx);
  if (!ent || ent.n !== idx.size) {
    var m = new Map();
    idx.forEach(function (rows, key) {
      var hit = /^([A-Za-z])(\d{2,6})$/.exec(String(key || ''));
      if (!hit || !Array.isArray(rows)) return;
      var b = hit[2], cur = m.get(b);
      if (!cur) { cur = []; m.set(b, cur); }
      for (var i = 0; i < rows.length; i++) if (cur.indexOf(rows[i]) < 0) cur.push(rows[i]);
    });
    ent = { n: idx.size, map: m };
    if (_lkCache) _lkCache.set(idx, ent);
  }
  return ent.map.get(bare) || [];
}
if (typeof window !== 'undefined') window._letterKinRows = _letterKinRows;
// ══ 2026-11-05 — THE LEADING ZERO (PLAN_2026-11-05_LEADING_ZEROS) ═══════════
// The same bridge as _letterKinRows, for the zeros: the catalog rows whose
// number is the asked number apart from its leading zeros (01511 ↔ 1511), the
// asked spelling itself never included. Built FROM the master — only a
// spelling the catalog holds is ever offered — and, like the letter bridge,
// consulted ONLY when the number as written has nothing for the catalog being
// asked about (_findMasterCore, findAllMaster). The rule is rrNumZeroKey
// (app.js); this only indexes it.
var _zkCache = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
function _zeroKinRows(idx, num) {
  if (!idx || typeof idx.forEach !== 'function' || typeof rrNumZeroKey !== 'function') return [];
  var asked = String(num == null ? '' : num).trim();
  if (!/^\d/.test(asked)) return [];
  var ent = _zkCache && _zkCache.get(idx);
  if (!ent || ent.n !== idx.size) {
    // only the keys that START with a zero need an entry: a key without one
    // is already its own zero-key and is reached by idx.get below
    var m = new Map();
    idx.forEach(function (rows, key) {
      var s = String(key || '');
      if (!/^0\d/.test(s) || !Array.isArray(rows)) return;
      var z = rrNumZeroKey(s).toLowerCase(), cur = m.get(z);
      if (!cur) { cur = []; m.set(z, cur); }
      for (var i = 0; i < rows.length; i++) if (cur.indexOf(rows[i]) < 0) cur.push(rows[i]);
    });
    ent = { n: idx.size, map: m };
    if (_zkCache) _zkCache.set(idx, ent);
  }
  var z0 = rrNumZeroKey(asked), out = [];
  var add = function (r) {
    if (!r || out.indexOf(r) >= 0) return;
    if (String(r.itemNum == null ? '' : r.itemNum).trim().toLowerCase() === asked.toLowerCase()) return;   // the asked spelling is never its own twin
    out.push(r);
  };
  ((idx.get(z0)) || []).forEach(add);                   // 01511 asked → the 1511 rows (the index keeps the catalog's own capitals)
  (ent.map.get(z0.toLowerCase()) || []).forEach(add);   // 1511 / 01511 asked → the 01511 / 001511 rows
  return out;
}
if (typeof window !== 'undefined') window._zeroKinRows = _zeroKinRows;

// ── 2026-11-24 (dashmaker) — rows whose number is the asked number apart
// from a dash: the one after its leading letters (K-675402 ↔ K675402, IDM-1007
// ↔ IDM1007) and, with o.suffix, the asked number's road-number ending
// (6502-2 → 6502). Built FROM the master — only a spelling the catalog holds is
// offered — and, like _zeroKinRows, consulted ONLY when the number as written
// has nothing for the catalog being asked about. The rule is rrNumLooseTwin /
// rrNumDashKey / rrNumSuffixBase (app.js); this only indexes it.
var _dkCache = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
function _looseKinRows(idx, num, o) {
  if (!idx || typeof idx.forEach !== 'function' || typeof rrNumLooseTwin !== 'function') return [];
  var asked = String(num == null ? '' : num).trim();
  if (!asked) return [];
  // Exact always wins, in EITHER index and in any capitals: a number the catalog
  // holds as written (GarGraves DZ-1000 for a typed dz-1000; Lionel Parts 1001-12
  // in the full catalog) never has a twin (review findings 1b, 3). With
  // o.belongs (the caller named a catalog) only an exact row OF THAT CATALOG
  // counts — another maker's 6464-1 never hides the named Atlas 6464.
  var _bel = (o && typeof o.belongs === 'function') ? o.belongs : null;
  var _exactSomewhere = [state && state.masterByItem, state && state.masterByItemAll].some(function (ix) {
    return ix && typeof ix.get === 'function' && [asked, asked.toUpperCase(), asked.toLowerCase()].some(function (k) {
      var g = ix.get(k);
      return Array.isArray(g) && g.length && (!_bel || g.some(_bel));
    });
  });
  if (_exactSomewhere) return [];
  var ent = _dkCache && _dkCache.get(idx);
  if (!ent || ent.n !== idx.size) {
    // only the keys that START with letters and then reach a digit need an entry
    var m = new Map();
    idx.forEach(function (rows, key) {
      var s = String(key || '');
      if (!/^[A-Za-z]+-?\d/.test(s) || !Array.isArray(rows)) return;
      var d = rrNumDashKey(s).toLowerCase(), cur = m.get(d);
      if (!cur) { cur = []; m.set(d, cur); }
      for (var i = 0; i < rows.length; i++) if (cur.indexOf(rows[i]) < 0) cur.push(rows[i]);
    });
    ent = { n: idx.size, map: m };
    if (_dkCache) _dkCache.set(idx, ent);
  }
  var out = [];
  var add = function (r) {
    if (!r || out.indexOf(r) >= 0) return;
    if (!rrNumLooseTwin(r, asked)) return;   // the rule decides, row by row — never the index alone (the ending rule is per catalog)
    out.push(r);
  };
  var looks = [asked];
  var base = (o && o.suffix && typeof rrNumSuffixBase === 'function') ? rrNumSuffixBase(asked) : '';
  if (base) looks.push(base);
  // oldnumbers (2026-11-25): the maker's other way of writing it (MTH 30-1906-01 → 30-1906-1,
  // RK-2005LP → 30-2005-1) — looked up as the catalog writes it; the rule still decides per row.
  if (typeof rrNumOtherSpellings === 'function') rrNumOtherSpellings(asked).forEach(function (o) { if (looks.indexOf(o.num) < 0) looks.push(o.num); });
  looks.forEach(function (n) {
    if (n !== asked) { (idx.get(n) || []).forEach(add); (idx.get(n.toUpperCase()) || []).forEach(add); }
    if (/^[A-Za-z]+-?\d/.test(n)) (ent.map.get(rrNumDashKey(n).toLowerCase()) || []).forEach(add);
  });
  return out;
}
if (typeof window !== 'undefined') window._looseKinRows = _looseKinRows;

// ── 2026-11-24 (weavercr) — the custom runs whose CAR carries the asked number
// (Weaver's CUSTOM RUN rows: the number on the car is the row's Variation —
// RR_CUSTOM_RUN, config.js; the rule is rrNumCarTwin, app.js; this only
// indexes it). Built FROM the index's own "no number" rows, once per index,
// keyed by the car number — so only a number some car really carries is ever
// offered. Like the other bridges it is consulted ONLY when the number as
// written has nothing for the catalog being asked about, and findMaster takes
// one only for a caller that NAMED the catalog (see _findMasterCore).
var _ckCache = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
function _carKinRows(idx, num) {
  if (!idx || typeof idx.forEach !== 'function' || typeof rrNumCarTwin !== 'function' || typeof _rrCarNumKey !== 'function') return [];
  var asked = String(num == null ? '' : num).trim();
  if (!asked || !/\d/.test(asked)) return [];
  var ent = _ckCache && _ckCache.get(idx);
  if (!ent || ent.n !== idx.size) {
    var m = new Map();
    idx.forEach(function (rows, key) {
      if (!Array.isArray(rows)) return;
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i], n = (typeof rrCustomRunNumber === 'function') ? rrCustomRunNumber(r) : '';
        if (!n) continue;   // not a custom run, or a car with no number to type
        var k = _rrCarNumKey(n), cur = m.get(k);
        if (!cur) { cur = []; m.set(k, cur); }
        if (cur.indexOf(r) < 0) cur.push(r);
      }
    });
    ent = { n: idx.size, map: m };
    if (_ckCache) _ckCache.set(idx, ent);
  }
  return (ent.map.get(_rrCarNumKey(asked)) || []).filter(function (r) { return rrNumCarTwin(r, asked); });
}
// The custom runs carrying a car number, from BOTH indexes (the loaded
// catalogs, then the whole-catalog index), each row once. The Add list and the
// "Now in the catalog" scan ask this — the choices, never a pick.
function rrCarNumberRows(num) {
  var out = [], seen = {};
  [state && state.masterByItem, state && state.masterByItemAll].forEach(function (idx) {
    _carKinRows(idx, num).forEach(function (r) {
      var sig = r.rowId ? '#' + String(r.rowId).trim() : (String(r._tab || '') + '|' + String(r.variation || '') + '|' + (typeof rrCustomRunRunKey === 'function' ? rrCustomRunRunKey(r) : ''));
      if (seen[sig]) return;
      seen[sig] = 1; out.push(r);
    });
  });
  return out;
}
if (typeof window !== 'undefined') { window._carKinRows = _carKinRows; window.rrCarNumberRows = rrCarNumberRows; }

function _findMasterCore(idx, itemNum, variation, prefer) {
  const k = String(itemNum).trim();
  const exact = (idx && idx.get(k)) || [];
  const suf = _mSuffix(k);
  // v0.9.648: optional third arg = the OWNED row (or {manufacturer, era}).
  // Cross-catalog numbers collide (Lionel MPC 8359 Chessie GP-7 vs Atlas 8359
  // WM hopper) — when the caller knows whose copy this is, prefer the catalog
  // row from that manufacturer/era instead of whichever loaded first.
  let _prefTab = null, _prefMfr = '', _prefPeriod = '', _prefScale = '';
  if (prefer) {
    _prefPeriod = String(prefer.period || '').trim();   // v0.9.1483
    _prefScale = String(prefer.scale || '').trim();     // v0.9.1483
    _prefMfr = String(prefer.manufacturer || '').trim().toLowerCase();
    try {
      var _pEraK = _rrPreferEraKey(prefer.era);   // 2026-11-07: "Postwar" = pw, the ONE era cleaner
      if (_pEraK && ERA_TABS[_pEraK].items) _prefTab = ERA_TABS[_pEraK].items;
    } catch (e) {}
  }
  // stdmodern C2: the catalog the copy names (its saved row, key or era — the
  // same answer findMaster's _want gives). When that catalog holds NO row of
  // this number, a row "also sold as" its maker is that catalog's row
  // (_rrRowSoldAsEra) and outranks another maker's row of the same number.
  // Armed per scoring pass (_armSoldAs) — never while the catalog has its own row.
  let _prefSoldEra = '', _soldAsLive = false;
  if (prefer) {
    try { _prefSoldEra = (typeof _preferEraOf === 'function') ? _preferEraOf(prefer) : _rrPreferEraKey(prefer.era); } catch (eSE) {}
  }
  const _armSoldAs = (list) => {
    _soldAsLive = !!_prefSoldEra && typeof _rrRowSoldAsEra === 'function'
      && !list.some(r => r && String(r._era || '') === _prefSoldEra);
  };
  function _prefBoost(m) {
    if (!prefer) return 0;
    let b = 0;
    const t = String(m._tab || '').toLowerCase();
    if (_prefTab && m._tab === _prefTab) b += 8;
    if (_soldAsLive && _rrRowSoldAsEra(m, _prefSoldEra)) b += 6;   // stdmodern C2
    if (_prefMfr && t.indexOf(_prefMfr) === 0) b += 4;   // tabs start with the maker name
    // v0.9.1483 (Brad: "we keep running into the first-in-load-order
    // issue"): findMaster is the ONE function nearly every lookup calls —
    // teaching IT the period and scale hints makes every hint-passing
    // caller safe at once. Weights: an on-screen period pick is the
    // strongest signal (matches _wizPickMasterRow's philosophy); scale
    // next; unknown row values never penalize.
    if (_prefPeriod && typeof window !== 'undefined' && typeof window._wizPeriodOfRow === 'function') {
      try { var _bp = window._wizPeriodOfRow(m); if (_bp === _prefPeriod) b += 10; else if (_bp) b -= 5; } catch (eBP) {}
    }
    if (_prefScale) {
      // stdmodern: the row's scale by the ONE row rule (rrRowEraScale, app.js) —
      // Lionel's modern 13100 marked Standard is Standard, not its tab's O
      try { var _bs = (typeof rrRowEraScale === 'function') ? rrRowEraScale(m) : ((typeof ERA_SCALE !== 'undefined' && ERA_SCALE[m._era]) || ''); if (_bs === _prefScale) b += 6; else if (_bs) b -= 3; } catch (eBS) {}
    }
    return b;
  }
  // v0.9.1730 — the car-side letter (see _letterKinRows above). The ONE test
  // that keeps this from ever changing a working answer: does the exact bucket
  // already hold a row from the catalog the caller named? If it does, nothing
  // is added. If the caller named no catalog, nothing is added unless the
  // bucket is empty. So the only reachable case is the broken one — a number
  // that the asked-for catalog does not have under that spelling.
  // The Photo Inbox names its catalogs as an era LIST (prefer.eras) rather
  // than the single prefer.era the wizard passes, and a maker prefix alone
  // ("lionel") spans prewar, postwar and MPC. Honouring the list keeps the
  // bridge pointed at the catalog the photo was actually tagged with. It can
  // only ever narrow what the bridge offers.
  const _prefEraList = (prefer && Array.isArray(prefer.eras) && prefer.eras.length)
    ? prefer.eras.map(e => String(e))
    : (_prefTab && prefer && prefer.era ? [_rrPreferEraKey(prefer.era)] : []);
  // "Belongs to the catalog the caller named" is a question about the ERA, not
  // about which tab inside it. An era names a whole catalog — its items, its
  // boxes, its paper — so once the caller has given one, the era alone settles
  // it. The tab and maker tests are the fallback for a caller that gave no era.
  // (v0.9.1731: this used to require the exact items tab even when an era was
  // present, which meant a Boxes row did not "belong" to its own catalog. That
  // silently disarmed the box-owner guard below — the owner of the 3464 box
  // got the boxcar. Caught by a canary, not by reading it.)
  const _kinBelongs = (m) => {
    if (!m) return false;
    if (_prefEraList.length) return _prefEraList.indexOf(String(m._era || '')) >= 0;
    if (_prefTab && m._tab === _prefTab) return true;
    if (_prefMfr && String(m._tab || '').toLowerCase().indexOf(_prefMfr) === 0) return true;
    return false;
  };
  const _kinNamed = !!(_prefTab || _prefMfr || _prefEraList.length);
  // ══ v0.9.1731 — A CAR IS NOT ITS OWN EMPTY BOX ═══════════════════════════
  // Found while verifying v1730 against the real master, so it is measured,
  // not supposed: FIVE cars were still wrong. X2458, X3464, X3474, X4454 and
  // X6004 each have a real boxcar under the X spelling — but the PLAIN number
  // already exists in "Lionel PW - Boxes" as a Paper / Box / Misc row. v1730's
  // gate asked "does this catalog have ANY row for this number?", the box
  // answered yes, the bridge stayed out, and a photo of the car resolved to
  // the empty box it came in. (Confirmed live: findMaster('3464') under a
  // Lionel Postwar tag returned Lionel PW - Boxes.)
  //
  // So the gate asks a sharper question: does the catalog have a real ITEM?
  // "Real item" is not a new fact to keep in step — it is read off ERA_TABS,
  // where `items` names the one tab per era that holds items and every other
  // key (boxes, paper, catalogs, sets, science, instrSheets) does not.
  //
  // And when the caller genuinely means the box, nothing moves. A personal row
  // carries its own itemType (PERSONAL_SCHEMA column C) and a tagged photo
  // carries prefer.type, so someone who owns the 3464 BOX still resolves to
  // the box — that is the regression this guard exists to prevent, not a
  // nicety. The kind is read through getTypeBucket rather than a private list
  // of paper-ish words, so it cannot drift out of step with it. getTypeBucket
  // and NOT rrNormalizeTypeToBucket: the normalizer passes "Box" through
  // unchanged, and "Box" is the exact value a personal row carries for the
  // thing this guard protects. Only the full classifier folds Box, Box
  // Reference, Form and Service Manual onto Paper / Box / Misc. Measured, not
  // assumed — the normalizer was the first thing tried here and it was wrong.
  let _prefWantsPaper = false;
  if (prefer) {
    try {
      const _pk = String(prefer.type || prefer.itemType || '').trim();
      if (_pk && typeof getTypeBucket === 'function') {
        _prefWantsPaper = (getTypeBucket({ itemType: _pk }) === 'Paper / Box / Misc');
      }
    } catch (ePK) {}
  }
  const _isItemsRow = (m) => {
    if (!m || !m._tab) return true;          // unknown shape — never judge on a guess
    let t = '';
    try { t = (typeof ERA_TABS !== 'undefined' && ERA_TABS[m._era] && ERA_TABS[m._era].items) || ''; } catch (eIR) {}
    return !t || m._tab === t;               // era with no items tab mapped — leave it alone
  };
  // The bridge is only held back by a row that is actually the THING asked
  // for. Note this loosens the gate, never the offer: what the bridge may then
  // add is still filtered by _kinBelongs, and ranking still has to earn it.
  const _kinSatisfied = (m) => _kinBelongs(m) && (_prefWantsPaper || _isItemsRow(m));
  let pool = exact;
  if (/^\d{2,6}$/.test(k) && !(_kinNamed ? exact.some(_kinSatisfied) : exact.length)) {
    const _kin = _letterKinRows(idx, k)
      .filter(r => exact.indexOf(r) < 0 && (!_kinNamed || _kinBelongs(r)));
    // Kin go FIRST, and that ordering is the whole answer, not a nicety. The
    // scorer below can only separate rows it has a hint for: a caller that
    // names its catalogs as an era list gives _prefBoost nothing to weigh, so
    // every row ties at zero and the first one wins. With the exact bucket
    // first that is the Atlas 6454 all over again — bridge built, unused.
    // Putting kin first is sound because the bridge fires ONLY when the exact
    // bucket holds nothing for the catalog that was asked about: by
    // construction these are the only rows that answer the question.
    if (_kin.length) pool = _kin.concat(exact);
  }
  // 2026-11-05 — the leading zero (_zeroKinRows, rule rrNumZeroKey in app.js).
  // The SAME gate as the letter bridge, asked of everything found so far: only
  // when nothing answers for the catalog the caller named (or, naming none,
  // nothing at all) may 01511 reach the catalog's 1511. Lionel's 022 and 22 are
  // two real items — with 022 in the catalog asked about, 22 is never offered.
  if (/^\d/.test(k) && typeof _zeroKinRows === 'function'
      && !(_kinNamed ? pool.some(_kinSatisfied) : pool.length)) {
    const _zk = _zeroKinRows(idx, k)
      .filter(r => pool.indexOf(r) < 0 && (!_kinNamed || _kinBelongs(r)));
    if (_zk.length) pool = _zk.concat(pool);
  }
  // 2026-11-24 (dashmaker) — the dash twin (_looseKinRows, rule rrNumLooseTwin
  // in app.js), behind the SAME gate. The leading-letters dash (K-675402 ↔
  // K675402) is asked like the zero; the road-number ending (6502-2 → 6502) only
  // when the caller NAMES its catalog — a bare 6502 is Lionel's flatcar AND
  // Atlas's boxcar, and a number alone must never pick between makers.
  if (typeof _looseKinRows === 'function'
      && !(_kinNamed ? pool.some(_kinSatisfied) : pool.length)) {
    // Named: "exact wins" is asked of the NAMED catalog only (second review,
    // finding 1 — Lionel PW 6464-1 must not hide Atlas 6464 when Atlas is asked).
    const _lk = _looseKinRows(idx, k, { suffix: _kinNamed, belongs: _kinNamed ? _kinSatisfied : null })
      .filter(r => pool.indexOf(r) < 0 && (!_kinNamed || _kinBelongs(r)));
    // A twin answers only when every twin is ONE catalog's (maker AND era) —
    // the number alone never picks between makers (first review, finding 2:
    // American Models RB2024 vs Ross RB2024 for a typed RB-2024), nor between
    // one maker's scales (second review, finding 3: Atlas O 4001 vs Atlas HO
    // 4001 for a typed 4001-2 with only "Atlas" named).
    const _lkCats = {};
    _lk.forEach(r => { _lkCats[String((typeof _manufacturerOfItem === 'function' ? _manufacturerOfItem(r) : '') || '').toLowerCase() + '|' + String(r._era || '')] = 1; });
    if (_lk.length && Object.keys(_lkCats).length === 1) pool = _lk.concat(pool);
  }
  // 2026-11-24 (weavercr) — the number on a custom-run car (_carKinRows, rule
  // rrNumCarTwin in app.js), behind the SAME gate, and ONLY for a caller that
  // NAMED its catalog (Weaver): 932 car numbers are also another catalog's
  // item number, so the number alone never picks a custom run. And only when
  // exactly ONE car carries it — 108 car numbers are on two or more runs
  // (98539 is on three), and findMaster must never choose between them.
  if (_kinNamed && typeof _carKinRows === 'function' && !pool.some(_kinSatisfied)) {
    const _ck = _carKinRows(idx, k).filter(r => pool.indexOf(r) < 0 && _kinBelongs(r));
    if (_ck.length === 1) pool = _ck.concat(pool);
  }
  // Non-suffixed item whose exact key exists = the common case → keep legacy
  // behavior exactly (variation match, else first) so nothing regresses —
  // unless a prefer hint is given and there are multiple candidates.
  // 2026-11-07 (onerow): a promo / paper / box / part row never wins on its
  // own while a real item answers the SAME NUMBER in the SAME CATALOG (the
  // Nabisco 2338 held Var 1 and sat in front of the GP-7). The pick itself is
  // unchanged — the old scoring chooses the catalog — and only then a held row
  // is swapped for the real row of its own number and catalog (the best-scoring
  // one). Measured on the whole master 2026-11-07: a penalty inside the scoring
  // let another catalog's row win (77, 3462P — found by the independent review);
  // the swap can never leave the row's own number or catalog. A variation the
  // copy NAMES still answers exactly, and the owner of the box / promo / part
  // (his own type says so) is never held back.
  const _demOk = _rrPreferWantsDemoted(prefer);
  const _swap = (m, from) => {
    if (_demOk || !m || !_rrLookupDemoted(m)) return m;
    const n0 = String(m.itemNum || '').trim(), e0 = String(m._era || '');
    let best = null, bs = -Infinity;
    (from || pool).forEach(r => {
      if (!r || r === m || _rrLookupDemoted(r) || String(r.itemNum || '').trim() !== n0 || String(r._era || '') !== e0) return;
      const sc = _prefBoost(r);
      if (sc > bs) { best = r; bs = sc; }
    });
    return best || m;
  };
  if (!suf && pool.length) {
    if (variation != null && variation !== '') {
      const hit = pool.find(r => String(r.variation || '') === String(variation));
      if (hit) return hit;      // named: exact, as before
    }
    if (prefer && pool.length > 1) {
      _armSoldAs(pool);   // stdmodern C2
      let bestE = pool[0], bsE = _prefBoost(pool[0]);
      for (let i = 1; i < pool.length; i++) { const s2 = _prefBoost(pool[i]); if (s2 > bsE) { bestE = pool[i]; bsE = s2; } }
      return _swap(bestE);
    }
    return _swap(pool[0]);
  }
  // Build candidate pool = exact bucket + base bucket (for suffixed/missing).
  let cands = pool.slice();
  if (typeof baseItemNum === 'function') {
    const bk = baseItemNum(k);
    if (bk && bk !== k) {
      ((idx && idx.get(bk)) || []).forEach(b => { if (cands.indexOf(b) < 0) cands.push(b); });
    }
  }
  // MPC / modern Lionel carry a single-digit product-line prefix ("6-8359",
  // "7-11193") but the master indexes the bare number ("8359"). Strip a leading
  // "N-" so Lens / typed entries resolve. Postwar "6464-1" is NOT affected (that
  // is not an "N-" prefix). Also try the suffix-base of the stripped number.
  // 2026-11-10 (numspell): the spellings come from the ONE rule (rrNumSpellings,
  // app.js). The bare form is tried as before; the "6-" form ("18319" → the
  // catalog's "6-18319") only when nothing else answered, so no answer that
  // works today can change.
  const _sp = (typeof rrNumSpellings === 'function') ? rrNumSpellings(k).slice(1) : [];
  const _spAdd = (s) => {
    ((idx && idx.get(s)) || []).forEach(b => { if (cands.indexOf(b) < 0) cands.push(b); });
    if (typeof baseItemNum === 'function') { const _mb = baseItemNum(s); if (_mb && _mb !== s) ((idx && idx.get(_mb)) || []).forEach(b => { if (cands.indexOf(b) < 0) cands.push(b); }); }
  };
  const _bare = (typeof rrNumBare === 'function') ? rrNumBare(k) : k;
  if (_bare !== k) _spAdd(_bare);
  if (!cands.length && (!_prefSoldEra || (typeof RR_NUM_PREFIX_ERAS !== 'undefined' && RR_NUM_PREFIX_ERAS.indexOf(_prefSoldEra) >= 0))) {
    _sp.filter(s => s !== _bare).forEach(_spAdd);
    // only Lionel's modern catalogs file a number with the 6- (a Postwar copy is
    // never handed the MPC 6-3100), and inside a named catalog list only rows
    // that belong to it
    cands = cands.filter(r => r && typeof RR_NUM_PREFIX_ERAS !== 'undefined' && RR_NUM_PREFIX_ERAS.indexOf(String(r._era || '')) >= 0
      && (!_kinNamed || _kinBelongs(r)));
  }
  if (!cands.length) return null;
  const want = (variation != null && variation !== '') ? String(variation) : null;
  function score(m) {
    let sc = 0;
    if (suf) {
      if (_mIsMotive(m.itemType)) sc += 4;
      if (suf === 'P' && (m.poweredDummy === 'P' || m.unit === 'A')) sc += 2;
      else if (suf === 'D' && m.poweredDummy === 'D') sc += 2;
      else if (suf === 'C' && m.unit === 'B') sc += 2;
      else if (suf === 'T' && (m.unit === 'T' || m.poweredDummy === 'T')) sc += 2;
    }
    if (want != null && String(m.variation || '') === want) sc += 1;
    sc += _prefBoost(m);   // v0.9.648
    return sc;
  }
  _armSoldAs(cands);   // stdmodern C2
  let best = cands[0], bestS = score(cands[0]);
  for (let i = 1; i < cands.length; i++) { const sc = score(cands[i]); if (sc > bestS) { best = cands[i]; bestS = sc; } }
  return _swap(best, cands);   // 2026-11-07 (onerow): same number, same catalog only
}

// v0.9.971 (Brad): merged bucket across the loaded index AND the full-catalog
// index, deduped by identity (itemNum|variation|tab) so an era cached in both
// doesn't list twice. Loaded rows come first (they carry any in-session edits).
function _mbAllGet(k) {
  const a = (state.masterByItem && state.masterByItem.get(k)) || [];
  const extra = (state.masterByItemAll && state.masterByItemAll.get(k)) || [];
  if (!extra.length) return a;
  const out = a.slice(), seen = {};
  out.forEach(function (r) { seen[(r.itemNum || '') + '|' + (r.variation || '') + '|' + (r._tab || '')] = 1; });
  extra.forEach(function (r) {
    const s = (r.itemNum || '') + '|' + (r.variation || '') + '|' + (r._tab || '');
    if (!seen[s]) { seen[s] = 1; out.push(r); }
  });
  return out;
}
window._mbAllGet = _mbAllGet;

// v0.9.1756 (Brad: the Need-a-part popup's fourth lane, "Catalog parts for
// No. 2343"): the REVERSE of the parts catalogs' Fits column. Item number →
// every Part row, from every parts tab (Lionel Parts, Train Tender Parts,
// MTH Parts, Atlas Parts…), whose Fits names it. Built once from the
// same rows _mbAllGet reads (the full-catalog index when it is up, else the
// loaded eras) and rebuilt only when those rows change — so the popup, the
// item card and anything later all answer from ONE place.
var _fitsIdx = null, _fitsIdxRows = null, _fitsIdxLen = -1;
function _partsFitsIndex() {
  var rows = (state.masterAllRows && state.masterAllRows.length) ? state.masterAllRows : (state.masterData || []);
  if (_fitsIdx && _fitsIdxRows === rows && _fitsIdxLen === rows.length) return _fitsIdx;
  var m = new Map();
  // v0.9.1800 (Brad, 2026-09-23: MTH parts "so that it works like the lionel
  // parts does"): the second road to the same answer. MTH files its parts the
  // way its own site does — item -> parts list -> parts — because one screw fits
  // 9,495 MTH items and no sheet cell can hold that as a Fits list (Google caps a
  // cell at 50,000 characters; never cap a Fits list). So a PART row names the
  // lists it is on and an ITEM row names the lists it uses, both in the "Parts
  // Lists" column, and the two meet here. Built in the SAME pass and cached the
  // SAME way as the Fits index, and hung on it, so every caller that already
  // asks _partsFitsIndex() gets both roads with no second cache to go stale.
  //   m.lists     list number -> [part rows on that list]
  //   m.itemLists item number -> [{ era, ids: [list numbers] }]
  // A list number only means something inside ONE maker's catalog, so it is
  // keyed with the maker: 'MTH|294'. (No store or maker is named in this code.)
  var lists = new Map(), itemLists = new Map();
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!r) continue;
    var isPart = /^part$/i.test(String(r.itemType || ''));
    if (r.partsLists) {
      var mk = _partsMakerOf(r._era);
      var ids = String(r.partsLists).split(/\s*;\s*/).map(function (x) { return x.trim(); }).filter(Boolean);
      if (isPart) {
        ids.forEach(function (id) { var lk = mk + '|' + id, lb = lists.get(lk); if (!lb) { lb = []; lists.set(lk, lb); } lb.push(r); });
      } else if (ids.length) {
        var ik = String(r.itemNum || '').trim();
        if (ik) { var ib = itemLists.get(ik); if (!ib) { ib = []; itemLists.set(ik, ib); } ib.push({ era: r._era || '', maker: mk, ids: ids }); }
      }
    }
    if (!r.fits || !isPart) continue;
    var toks = String(r.fits).split(/\s*;\s*/);
    for (var j = 0; j < toks.length; j++) {
      var k = toks[j].trim(); if (!k) continue;
      var b = m.get(k); if (!b) { b = []; m.set(k, b); }
      b.push(r);
    }
  }
  m.lists = lists; m.itemLists = itemLists;
  _fitsIdx = m; _fitsIdxRows = rows; _fitsIdxLen = rows.length;
  return m;
}
// The parts rows that fit an item, deduped by identity (itemNum|variation|tab),
// in catalog order (loaded eras first, then the index). The item is looked up
// as typed, by its base (2343-P → 2343) and without a product-line prefix
// (6-8632 → 8632) — the same three spellings findMaster accepts.
// v0.9.1757: the maker guard. A part number's fitment is only meaningful within
// ONE maker's numbering, and the makers collide: Lionel's modern 6-xxxxx line is
// keyed here as the bare xxxxx, which runs straight into the short catalog numbers
// S-Helper Service, American Models, Atlas N and Maerklin use. Measured on the real
// catalog: 1,641 item numbers matched a part from a DIFFERENT maker, 1,537 of them
// five digits — an S-Helper hopper numbered 124 was being offered Lionel parts.
// So a parts catalog answers only for items its own manufacturer built. `forEra` is
// the era of the item being asked about (ERAS[forEra].manufacturer); omit it and
// nothing is filtered, which is what the drawer wants when the user types a PART
// number and no item is in hand. A catalog or an item with no manufacturer on its
// era is never filtered out — silence is not evidence of a mismatch.
function _partsMakerOf(era) {
  return (typeof ERAS !== 'undefined' && ERAS[era] && ERAS[era].manufacturer) || '';
}
function _partsForItem(itemNum, forEra, item) {
  var k = String(itemNum || '').trim(); if (!k) return [];
  var idx = _partsFitsIndex(), keys = [k];
  if (typeof baseItemNum === 'function') { var bk = baseItemNum(k); if (bk && bk !== k) keys.push(bk); }
  // 2026-11-10 (numspell): every spelling from the ONE rule (rrNumSpellings,
  // app.js) — with the "6-" too. Lionel's parts lists file a modern engine as
  // 6-18319 while the item is saved as 18319; taking a "6-" off was the only
  // direction tried, so those parts never showed. The item's era decides: a
  // Postwar 3100 is never offered the MPC 6-3100's parts.
  var _pe = forEra || '';
  if (!_pe && item) { try { _pe = (typeof _rrPreferEraKey === 'function') ? (_rrPreferEraKey(item._era || item.era) || '') : String(item._era || item.era || ''); } catch (ePE) { _pe = ''; } }
  var sp = (typeof rrNumSpellings === 'function') ? rrNumSpellings(k, { era: _pe }) : [k];
  sp.forEach(function (s) {
    if (keys.indexOf(s) < 0) keys.push(s);
    if (typeof baseItemNum === 'function') { var sb = baseItemNum(s); if (sb && keys.indexOf(sb) < 0) keys.push(sb); }
  });
  var want = forEra ? _partsMakerOf(forEra) : '';
  var out = [], seen = {};
  function take(r) {
    var s = (r.itemNum || '') + '|' + (r.variation || '') + '|' + (r._tab || '');
    if (seen[s]) return;
    if (want) { var got = _partsMakerOf(r._era); if (got && got !== want) return; }
    seen[s] = 1; out.push(r);
  }
  keys.forEach(function (key) {
    (idx.get(key) || []).forEach(take);
    // v0.9.1800: the parts-list road (see _partsFitsIndex). The item's own
    // catalog row says which lists it uses; every part on those lists fits.
    // The maker guard needs nothing extra here: list keys carry the maker, and
    // take() already refuses a part from another maker's catalog. (A separate
    // item-row maker filter was drafted and its planted offender could not turn
    // anything red — it was dead, so it is gone.) When this item's own era is
    // known, a row from THAT era wins over a same-numbered row elsewhere.
    var il = (idx.itemLists && idx.itemLists.get(key)) || [];
    var own = forEra ? il.filter(function (e) { return e.era === forEra; }) : [];
    (own.length ? own : il).forEach(function (e) {
      e.ids.forEach(function (id) { ((idx.lists && idx.lists.get(e.maker + '|' + id)) || []).forEach(take); });
    });
  });
  // v0.9.1802: the same parts-list road for a maker whose ITEM rows name no
  // lists — the list is worked out from the item itself (which parts diagram
  // fits this model — see the *-diagrams-config.js files). Each source registers
  // on window.ITEM_PARTS_LIST_SOURCES and answers [{ maker, ids }], the shape
  // an item's own "Parts Lists" cell gives. No maker is named here.
  if (item && typeof window !== 'undefined' && Array.isArray(window.ITEM_PARTS_LIST_SOURCES)) {
    window.ITEM_PARTS_LIST_SOURCES.forEach(function (src) {
      var got = [];
      try { got = src(item, forEra) || []; } catch (e) { got = []; }
      got.forEach(function (e) {
        (e.ids || []).forEach(function (id) { ((idx.lists && idx.lists.get(e.maker + '|' + id)) || []).forEach(take); });
      });
    });
  }
  return out;
}
window._partsMakerOf = _partsMakerOf;
window._partsForItem = _partsForItem;

// ── v0.9.1770 — the two addresses a catalog part line offers ────────────────
// Brad, 2026-09-19: "a part should have 2 links always, in this case, lionel
// link, no trainz direct link, but a google search to search trainz for the
// part" and "if the same part is available from a trainz link, you show that
// link to, if its not then we have search link".
//
// NO STORE IS NAMED IN THIS CODE, and none ever should be (Brad, 2026-09-01).
// A store is recognised by its web address matched against the addresses already
// sitting in the parts catalogs we hold: Trainz is found because the Lionel Parts
// rows ARE trainz.com addresses. Add a Kato or Atlas parts catalog tomorrow and
// these answer for it with no code change.
//
// What the overlap actually is, measured 2026-09-19 on the real catalogs:
// 55,955 Lionel-store parts, 12,469 Trainz parts, 896 part numbers in both
// (1.6%). The two use different numbering worlds — Trainz keeps the old-style
// numbers (001E-144), the Lionel store uses the modern SKU (02882021311). So a
// direct second link is the RARE case and a search is the normal one. That is
// the data, not a bug, and it is why nothing here tries to be clever: only an
// exact part number counts as the same part. Description matching was measured
// too (924 rows) and thrown away — "GEAR / WORM SHAFT W/ BEARINGS" alone matches
// four different Lionel parts, and a wrong part is worse than a search box.

// "https://www.trainz.com/products/x" -> "trainz.com"; "Joe's Train Shop" -> ''.
// The ONE place that decides what counts as a web address (maintenance.js's
// _dealerSite defers to this).
function _linkHost(u) {
  var s = String(u == null ? '' : u).trim()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
    .replace(/[\/?#].*$/, '')
    .replace(/:\d+$/, '')
    .replace(/^www\./i, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(s) ? s.toLowerCase() : '';
}

// Part number -> every catalog address we hold for it. Built from the same rows
// _partsFitsIndex reads and cached the same way, so it costs one pass.
var _plIdx = null, _plIdxRows = null, _plIdxLen = -1;
function _partLinksIndex() {
  var rows = (state.masterAllRows && state.masterAllRows.length) ? state.masterAllRows : (state.masterData || []);
  if (_plIdx && _plIdxRows === rows && _plIdxLen === rows.length) return _plIdx;
  var m = new Map();
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!r || !r.refLink || !/^part$/i.test(String(r.itemType || ''))) continue;
    var host = _linkHost(r.refLink); if (!host) continue;
    var k = String(r.itemNum || '').trim().toUpperCase(); if (!k) continue;
    var b = m.get(k); if (!b) { b = []; m.set(k, b); }
    b.push({ link: String(r.refLink), host: host, era: r._era || '' });
  }
  _plIdx = m; _plIdxRows = rows; _plIdxLen = rows.length;
  return m;
}

// The address we hold for THIS part on `host` — the row's own link first (it is
// the row being drawn), then any other catalog row carrying the same part number.
// `maker` is the same guard _partsForItem uses: one maker's numbering must not
// answer for another's. A catalog with no manufacturer is never filtered out.
function _partLinkOn(row, host, maker) {
  host = _linkHost(host); if (!host || !row) return '';
  if (row.refLink && _linkHost(row.refLink) === host) return String(row.refLink);
  var k = String(row.itemNum || '').trim().toUpperCase(); if (!k) return '';
  var hits = _partLinksIndex().get(k) || [];
  for (var i = 0; i < hits.length; i++) {
    if (hits[i].host !== host) continue;
    if (maker) { var got = _partsMakerOf(hits[i].era); if (got && got !== maker) continue; }
    return hits[i].link;
  }
  return '';
}

// The MAKER'S OWN page for this part: the row's own address when the row came
// from the maker's own store (ERAS[era].partsOfficial), otherwise a same-numbered
// row from one of that maker's official catalogs. Returns the era it came from
// too, because the era owns the word the link is labelled with (partsLink).
function _partOfficialLink(row, maker) {
  var none = { href: '', era: '' };
  if (!row) return none;
  var era = (typeof ERAS !== 'undefined' && ERAS[row._era]) || {};
  if (era.partsOfficial && row.refLink) return { href: String(row.refLink), era: row._era || '' };
  var k = String(row.itemNum || '').trim().toUpperCase(); if (!k) return none;
  var hits = _partLinksIndex().get(k) || [];
  for (var i = 0; i < hits.length; i++) {
    var e = (typeof ERAS !== 'undefined' && ERAS[hits[i].era]) || {};
    if (!e.partsOfficial) continue;
    if (maker && e.manufacturer && e.manufacturer !== maker) continue;
    return { href: hits[i].link, era: hits[i].era };
  }
  return none;
}
window._linkHost = _linkHost;
window._partLinksIndex = _partLinksIndex;
window._partLinkOn = _partLinkOn;
window._partOfficialLink = _partOfficialLink;

// Return ALL master rows for a given itemNum. O(1) lookup.
function findAllMaster(itemNum) {
  if (!itemNum) return [];
  const k = String(itemNum).trim();
  let b = _mbAllGet(k);
  if (!b.length && typeof baseItemNum === 'function') {
    const bk = baseItemNum(k);
    if (bk && bk !== k) b = _mbAllGet(bk);
  }
  // v0.9.1730 — still nothing, and it is a plain number: the catalog may file
  // it under the letter stamped on the car ("X6454"). Only ever fills a blank,
  // never replaces an answer, so "6454" still lists its Atlas rows.
  if (!b.length && /^\d{2,6}$/.test(k)) {
    const seenK = {}, merged = [];
    [state.masterByItem, state.masterByItemAll].forEach(function (ix) {
      _letterKinRows(ix, k).forEach(function (r) {
        const s = (r.itemNum || '') + '|' + (r.variation || '') + '|' + (r._tab || '');
        if (!seenK[s]) { seenK[s] = 1; merged.push(r); }
      });
    });
    if (merged.length) b = merged;
  }
  // 2026-11-05 — still nothing: the catalog may hold it with (or without) its
  // leading zeros (01511 ↔ 1511). Fills a blank only, as the letter bridge does.
  if (!b.length && /^\d/.test(k) && typeof _zeroKinRows === 'function') {
    const seenZ = {}, mergedZ = [];
    [state.masterByItem, state.masterByItemAll].forEach(function (ix) {
      _zeroKinRows(ix, k).forEach(function (r) {
        const s = (r.itemNum || '') + '|' + (r.variation || '') + '|' + (r._tab || '');
        if (!seenZ[s]) { seenZ[s] = 1; mergedZ.push(r); }
      });
    });
    if (mergedZ.length) b = mergedZ;
  }
  // 2026-11-24 (dashmaker) — still nothing: its dash twin (K-675402 ↔ K675402,
  // 6502-2 → 6502). A list of candidates, each with its own maker, so the
  // road-number ending is offered here; fills a blank only.
  if (!b.length && typeof _looseKinRows === 'function') {
    const seenL = {}, mergedL = [];
    [state.masterByItem, state.masterByItemAll].forEach(function (ix) {
      _looseKinRows(ix, k, { suffix: true }).forEach(function (r) {
        const s = (r.itemNum || '') + '|' + (r.variation || '') + '|' + (r._tab || '');
        if (!seenL[s]) { seenL[s] = 1; mergedL.push(r); }
      });
    });
    if (mergedL.length) b = mergedL;
  }
  // 2026-11-24 (weavercr) — still nothing: the custom-run cars that carry the
  // number (Weaver's CUSTOM RUN rows). A list, each with its own maker; fills a blank only.
  if (!b.length && typeof rrCarNumberRows === 'function') b = rrCarNumberRows(k);
  return b;
}
window.findMaster = findMaster;
window.findAllMaster = findAllMaster;

// ── v0.9.971 (Brad): the FULL-CATALOG lookup index ──────────────────────────
// Display stays filtered to the eras the user collects (fast startup, no
// clutter in browse), but LOOKUPS consult this index of EVERY era, so "what
// is this number?" always has the whole catalog to answer from — the Photo
// Inbox, wizard, barcode, and Research all read off these same instructions.
// Built in the background from the per-era IDB caches; an era with no cache
// yet (a brand the user doesn't collect) is fetched once from the sheet and
// cached like any other era, so later builds are instant.
var _allIdxBuiltAt = 0, _allIdxBuilding = false;
// v0.9.1527 (Brad's export (39): 3,370 rows imported, ZERO matched to the
// catalog — Master Key blank on every one). ROOT CAUSE: this index builds in
// the background after the app loads, and the spreadsheet import matched
// against it without ever asking whether it was ready. An empty index does
// not throw; it answers "not in our list" 3,370 times, which reads exactly
// like a genuine result. _allIdxComplete is the missing signal: TRUE only
// after every era has been added, so callers can wait instead of guessing.
var _allIdxComplete = false;
// v0.9.1801 (Brad, 2026-09-24: changes to the master must reach every device —
// "the app refreshes its catalog when the sheet changes"). Two holes, both here:
//   1. A catalog this index had cached was NEVER fetched again. Only MISSING
//      eras were fetched, so a catalog the app does not load for display — the
//      four parts catalogs, and every maker the user neither ticks nor owns —
//      stayed at whatever it was the day it was first cached. On Brad's own PC
//      three parts catalogs had no timestamp at all and Pre-War was 97 h old.
//   2. Nothing told a device the SHEET had changed. The Master Version tab
//      already said so; it was only displayed.
// Now a cached catalog with no freshness stamp is used at once AND fetched
// again in the background, then swapped in. _rrMasterVersionCheck clears every
// stamp when the Master Version changes, so an edit to the sheet reaches every
// device on its next start — and a device re-downloads ONLY when the sheet
// changed, never on a timer (the parts catalogs are tens of MB).
// Catalogs the app loads for display are skipped here: their own loader
// refreshes them, and fetching them twice is waste.
var _allIdxRerun = false;
// ══ v0.9.1890 (open-list item 7, [stated] Brad "yes") — THE INDEX IS BUILT ONCE PER CHANGE ══
// A version-change start used to build this index TWICE: _rrMarkCatalogsStale
// schedules a FORCED build 8 s after the Master Version check, and the boot
// schedules a plain one 6 s after loadAllErasMode returns. Whichever fired
// first built; when the plain one went first, the forced request arrived
// mid-build, set _allIdxRerun, and the whole 165,000-row assembly ran again
// (6 s + 8 s on Brad's PC, v1884) — for nothing, because the first build had
// already read the cleared stamps. It was a race: today's rebuilt start on his
// PC built once (the forced timer won), v1884's built twice.
// Now a forced request carries the MOMENT the world changed (`dirtyAt`, stamped
// by _scheduleLookupIndex when the change is scheduled). A build that STARTED
// at or after that moment has already seen the change, so the request is
// satisfied: while that build runs, no rerun; after it, no second build. A
// change that lands AFTER a build started (dirtyAt > _allIdxStartedAt) still
// forces a rerun — nothing is ever missed. A direct forced call with no
// dirtyAt (the spreadsheet import) behaves as before: it always builds.
var _allIdxStartedAt = 0;
async function _buildAllErasLookupIndex(force, dirtyAt) {
  var _seen = (dirtyAt > 0 && _allIdxStartedAt > 0 && dirtyAt <= _allIdxStartedAt);   // the newest build already saw this change
  if (_allIdxBuilding) { if (force && !_seen) _allIdxRerun = true; return; }
  if (!force && _allIdxBuiltAt && (Date.now() - _allIdxBuiltAt) < 10 * 60 * 1000) return;
  if (force && _seen && _allIdxBuiltAt) { console.log('[lookup-index] already rebuilt since that change \u2014 not built again'); return; }
  _allIdxBuilding = true;
  _allIdxStartedAt = Date.now();
  _allIdxComplete = false;
  try {
    var eras = (typeof REAL_ERA_IDS !== 'undefined' && Array.isArray(REAL_ERA_IDS))
      ? REAL_ERA_IDS.slice()
      : ['pw', 'mpc', 'prewar', 'atlas', 'mth_o', 'mth_ho', 'mth_s', 'mth_tinplate', 'mth_g'];
    var eraRows = {};                     // era -> the rows this index holds for it
    function assemble() {
      var map = new Map(), rowsAll = [], seen = {};
      function add(rows, era) {
        if (!Array.isArray(rows)) return;
        for (var i = 0; i < rows.length; i++) {
          var r = rows[i]; if (!r) continue;
          var k = String(r.itemNum || '').trim(); if (!k) continue;
          // v0.9.1880: a Row ID is the row's identity; without one, the old
          // signature (which also merged two products sharing number +
          // variation + tab — the very thing a Row ID tells apart).
          var sig = r.rowId ? ('#' + String(r.rowId).trim())
            : (k + '|' + String(r.variation || '') + '|' + String(r._tab || '') + '|' + String(r._era || era || ''));
          if (seen[sig]) continue; seen[sig] = 1;
          if (!r._era && era) r._era = era;
          var b = map.get(k); if (!b) { b = []; map.set(k, b); } b.push(r);
          rowsAll.push(r);
        }
      }
      add(state.masterData, null);        // loaded rows first — they carry live edits
      eras.forEach(function (e) { if (eraRows[e]) add(eraRows[e], e); });
      state.masterByItemAll = map;
      state.masterAllRows = rowsAll;
      state.masterByRowIdAll = _rrIndexByRowId(rowsAll);   // v0.9.1880
      _allIdxBuiltAt = Date.now();
      return map;
    }
    var shown = {};
    (state.masterData || []).forEach(function (r) { if (r && r._era) shown[r._era] = 1; });
    var missing = [], stale = [];
    for (var i2 = 0; i2 < eras.length; i2++) {
      var era2 = eras[i2], cached = null;
      try { cached = await idbGet('lv_master_cache_' + era2); } catch (e) {}
      if (Array.isArray(cached) && cached.length) {
        eraRows[era2] = cached;
        var ts = 0; try { ts = parseInt(localStorage.getItem('lv_master_cache_ts_' + era2) || '0', 10) || 0; } catch (eT) {}
        if (!(ts > 0) && !shown[era2]) stale.push(era2);
      } else missing.push(era2);
    }
    // Publish what we have NOW — lookups start working before any fetches.
    assemble();
    // One-time fetch for eras never loaded on this device (e.g. MTH for a
    // Lionel-only collector), then the stale ones. Cached to IDB either way.
    var toFetch = missing.concat(stale);
    for (var j = 0; j < toFetch.length; j++) {
      var e2 = toFetch[j];
      try {
        if (typeof _fetchMasterTabs !== 'function') break;
        var fresh = await _fetchMasterTabs(e2);
        // A failed or empty read keeps the cached rows — never replace a catalog with nothing.
        if (fresh && fresh.length && !fresh._failed) {
          var ded = (typeof _deduplicateMaster === 'function') ? _deduplicateMaster(fresh) : fresh;
          ded.forEach(function (r) { if (r && !r._era) r._era = e2; });
          idbSet('lv_master_cache_' + e2, ded);
          try { localStorage.setItem('lv_master_cache_ts_' + e2, Date.now().toString()); } catch (eT) {}
          eraRows[e2] = ded;
        }
      } catch (eF) { console.warn('[lookup-index] fetch ' + e2 + ' failed:', eF && eF.message); }
    }
    var map = assemble();
    _allIdxComplete = map.size > 0;
    // v0.9.1795: cards drawn before this moment resolved owned items against
    // Layer 1 alone. Draw them again now that the named catalogs can answer.
    try { if (typeof buildDashboard === 'function') buildDashboard(); } catch (eBD) {}
    try { if (typeof renderBrowse === 'function') renderBrowse(); } catch (eRC) {}
    // wantline (2026-12-29): and the Want page, when it is the page on screen —
    // a Want whose line is not loaded resolves only now (Layer 2)
    try { if (typeof rrRedrawWantIfShown === 'function') rrRedrawWantIfShown(); } catch (eWP) {}
    // v0.9.1899: and an open Need-a-part's catalog-parts list (maintenance.js)
    try { if (typeof window._maintCatalogLaneRefresh === 'function') window._maintCatalogLaneRefresh(); } catch (eML) {}
    console.log('[lookup-index] full catalog ready: ' + map.size + ' numbers / ' + state.masterAllRows.length + ' rows (' + stale.length + ' refreshed, ' + missing.length + ' new)');
  } finally {
    _allIdxBuilding = false;
    if (_allIdxRerun) { _allIdxRerun = false; _scheduleLookupIndex(500, true); }
  }
}
function _scheduleLookupIndex(delayMs, force) {
  var dirtyAt = force ? Date.now() : 0;   // v0.9.1890: a forced request remembers when the change happened
  try {
    setTimeout(function () {
      _buildAllErasLookupIndex(force, dirtyAt).catch(function (e) { console.warn('[lookup-index]', e); });
    }, delayMs || 4000);
  } catch (e) {}
}
// v0.9.1527: one honest answer to "can I look numbers up right now?".
// Anything that matches in BULK (the spreadsheet import today, batch tools
// later) must ask this first — a half-built catalog silently turns real
// items into manual entries.
function rrCatalogIndexStatus() {
  var all = 0, era = 0;
  try { all = (state.masterByItemAll && state.masterByItemAll.size) || 0; } catch (e) {}
  try { era = (state.masterByItem && state.masterByItem.size) || 0; } catch (e) {}
  return {
    all: all,
    era: era,
    numbers: Math.max(all, era),
    complete: !!_allIdxComplete && all > 0,
    building: !!_allIdxBuilding,
  };
}
window.rrCatalogIndexStatus = rrCatalogIndexStatus;
window._buildAllErasLookupIndex = _buildAllErasLookupIndex;
window._scheduleLookupIndex = _scheduleLookupIndex;

// Tripwire: after data loads, warn (quietly, to the console) if any owned item
// fails to resolve to a catalog entry — so a future suffix/grouping gap surfaces
// instead of silently leaving blank Type/Description/Road. Runs once per session.
var _catalogAuditDone = false;
function _auditCatalogResolution() {
  if (_catalogAuditDone) return;
  try {
    if (typeof state === 'undefined' || !state.personalData || typeof findMaster !== 'function') return;
    if (!state.masterData || !state.masterData.length) return; // catalog not loaded yet — try again next build
    var owned = Object.values(state.personalData).filter(function (pd) {
      return pd && pd.owned && pd.itemNum && !(typeof _isBoxItemNum === 'function' && _isBoxItemNum(pd.itemNum));
    });
    if (!owned.length) return;
    var _rowOf = new Map();
    owned.forEach(function (pd) { _rowOf.set(pd, findMaster(pd.itemNum, pd.variation, pd)); });
    var bad = owned.filter(function (pd) { return !_rowOf.get(pd); });
    // 2026-11-07 (onerow): a copy tied to a promo / paper / box / part row
    // while a real item answers the same number is named here too — Brad's
    // 2338 sat on the Nabisco promo row for a month without a word.
    var onDemoted = owned.filter(function (pd) {
      var m = _rowOf.get(pd);
      return m && _rrLookupDemoted(m) && _rrRealRowsOf(m).length;   // listed even when the copy's own type agrees — that type was usually copied from the row
    });
    window._rrCopiesOnDemotedRows = onDemoted.map(function (p) { return { inventoryId: p.inventoryId, itemNum: p.itemNum }; });
    if (onDemoted.length) console.warn('[Catalog Audit] ' + onDemoted.length + ' owned item(s) are tied to a promo / paper / box / part row while the real item has its own row: ' + onDemoted.slice(0, 25).map(function (p) { return p.itemNum; }).join(', '));
    _catalogAuditDone = true;
    if (bad.length) {
      console.warn('[Catalog Audit] ' + bad.length + ' owned item(s) did NOT resolve to a catalog entry (Type/Description/Road will be blank): ' + bad.slice(0, 25).map(function (p) { return p.itemNum; }).join(', '));
    } else {
      console.log('[Catalog Audit] OK — all ' + owned.length + ' owned items resolve to the catalog.');
    }
  } catch (e) { console.warn('[Catalog Audit] check failed:', e); }
}
window._auditCatalogResolution = _auditCatalogResolution;
window._rebuildMasterIndex = _rebuildMasterIndex;

// v0.9.2048 (known-problems sweep, C16): a catalog list whose read FAILS keeps
// the copy this device saved last time — however old — instead of emptying.
// Before this, a failed read (offline at a show, a Google hiccup) on a day-old
// copy set the Sets / companions / catalog references / instruction-sheet
// references to [] — in All mode that era's slice vanished for the session
// (no set completion, no tender pairing) although the old copy sat right there.
// A read that ANSWERS with an error is a failed read too (_rrListReadOk).
// Only a tab that does not exist ("Unable to parse range") means "none".
function _rrKeepCachedList(cacheKey) {
  try { var a = JSON.parse(localStorage.getItem(cacheKey) || 'null'); return Array.isArray(a) ? a : []; }
  catch (e) { return []; }
}
function _rrListReadOk(res) {
  if (res && res.error) throw new Error('Sheets read failed: ' + (res.error.message || res.error.status || 'error'));
  return res;
}
function _rrIsMissingTab(e) { return /Unable to parse range/i.test(String((e && e.message) || e || '')); }

async function loadCatalogRefData() {
  // Fetch Catalogs tab from master sheet — used by paper item wizard for searchable picker
  // Columns: A=Catalog ID, B=Year, C=Type, D=Title, E=Has Envelope/Mailer, F=Notes, G=Description
  if (_currentEra === 'all') return; // 'all' is handled by app.js orchestrator
  const CACHE_KEY = 'lv_catalog_ref_cache_' + _currentEra;
  const CACHE_TS  = 'lv_catalog_ref_ts_'  + _currentEra;
  const TTL = 24 * 60 * 60 * 1000; // 24 hours
  const cached = localStorage.getItem(CACHE_KEY);
  const cachedAt = parseInt(localStorage.getItem(CACHE_TS) || '0');
  if (cached && (Date.now() - cachedAt) < TTL) {
    try { state.catalogRefData = JSON.parse(cached); return; } catch(e) {}
  }
  try {
    let res;
    if (!SHEET_TABS.catalogs) { state.catalogRefData = []; return; }
    try { res = _rrListReadOk(await sheetsGet(state.masterSheetId, SHEET_TABS.catalogs + '!A2:G')); }
    catch(_) { res = _rrListReadOk(await sheetsGet(state.masterSheetId, 'catalogs!A2:G')); }
    const rows = (res && res.values) || [];
    state.catalogRefData = rows
      .filter(r => r[0] && r[3] && r[0] !== 'Catalog ID') // skip header/empty
      .map(r => ({
        id:          String(r[0] || ''),
        year:        String(r[1] || ''),
        type:        String(r[2] || ''),
        title:       String(r[3] || ''),
        description: String(r[6] || ''),
      }));
    localStorage.setItem(CACHE_KEY, JSON.stringify(state.catalogRefData));
    localStorage.setItem(CACHE_TS, Date.now().toString());
  } catch(e) {
    console.warn('loadCatalogRefData: read failed — keeping the saved copy', e);
    state.catalogRefData = _rrKeepCachedList(CACHE_KEY);   // v0.9.2048 (C16)
  }
}

async function loadISRefData() {
  if (_currentEra === 'all') return; // 'all' handled by orchestrator
  if (!SHEET_TABS.instrSheets) { state.isRefData = []; return; }
  // Fetch Instruction Sheets tab from master sheet
  // Columns: A=IS ID, B=Item Number, C=Description, D=Category, E=Variations, F=Notes
  const CACHE_KEY = 'lv_is_ref_cache_' + _currentEra;
  const CACHE_TS  = 'lv_is_ref_ts_'  + _currentEra;
  const TTL = 24 * 60 * 60 * 1000;
  const cached = localStorage.getItem(CACHE_KEY);
  const cachedAt = parseInt(localStorage.getItem(CACHE_TS) || '0');
  if (cached && (Date.now() - cachedAt) < TTL) {
    try { state.isRefData = JSON.parse(cached); return; } catch(e) {}
  }
  // Try multiple possible tab names (full name, Excel-truncated 31-char, legacy short name)
  const _isTabNames = [
    SHEET_TABS.instrSheets,
    'Instruction Sheets',
  ];
  let res = null, _isErr = null;
  for (const tabName of _isTabNames) {
    try { res = _rrListReadOk(await sheetsGet(state.masterSheetId, tabName + '!A2:F')); break; }
    catch(e) { if (!_rrIsMissingTab(e)) _isErr = e; /* a missing tab: try the next name; anything else is a FAILED read */ }
  }
  if (!res && _isErr) {
    // v0.9.2048 (C16): the read FAILED (offline, sign-in, Google) — keep the
    // saved copy and do NOT cache an empty answer for a day.
    console.warn('loadISRefData: read failed — keeping the saved copy', _isErr);
    state.isRefData = _rrKeepCachedList(CACHE_KEY);
    return;
  }
  if (!res) {
    // Tab doesn't exist yet — cache empty result so we don't retry for 24h
    state.isRefData = [];
    localStorage.setItem(CACHE_KEY, JSON.stringify([]));
    localStorage.setItem(CACHE_TS, Date.now().toString());
    return;
  }
  try {
    const rows = (res && res.values) || [];
    state.isRefData = rows
      .filter(r => r[0] && r[2] && r[0] !== 'Instruction Sheet ID')
      .map(r => ({
        id:          String(r[0] || ''),
        itemNumber:  String(r[1] || ''),
        description: String(r[2] || ''),
        category:    String(r[3] || ''),
        variations:  String(r[4] || ''),
        notes:       String(r[5] || ''),
      }));
    localStorage.setItem(CACHE_KEY, JSON.stringify(state.isRefData));
    localStorage.setItem(CACHE_TS, Date.now().toString());
  } catch(e) {
    state.isRefData = _rrKeepCachedList(CACHE_KEY);   // v0.9.2048 (C16)
  }
}

async function loadSetData() {
  if (_currentEra === 'all') return; // 'all' handled by orchestrator
  const SET_CACHE = 'lv_set_cache_' + _currentEra;
  const SET_TS    = 'lv_set_cache_ts_'  + _currentEra;
  const _setEra   = _currentEra;   // 2026-11-15 (prewarsets): the era these rows are, whatever is on screen when a late read lands
  const _tagSets  = function (list) { return (typeof rrSetsTagEra === 'function') ? rrSetsTagEra(list, _setEra) : list; };   // a saved copy from before this release has no era on its rows
  try {
    const cached = localStorage.getItem(SET_CACHE);
    const cachedAt = parseInt(localStorage.getItem(SET_TS) || '0');
    if (cached && (Date.now() - cachedAt) < 24*60*60*1000) {
      state.setData = _tagSets(JSON.parse(cached));
      // Background refresh — skip during all-eras orchestration to
      // avoid the late .then() clobbering another era's slice.
      if (!window._skipBackgroundRefresh) {
        (SHEET_TABS.sets ? sheetsGet(state.masterSheetId, SHEET_TABS.sets + '!A2:U').catch(() => sheetsGet(state.masterSheetId, 'Master Set list!A2:U')) : Promise.resolve({values:[]})).then(res => {
          if (res && res.values) {
            parseSetRows(res.values, _setEra);
            try { localStorage.setItem(SET_CACHE, JSON.stringify(state.setData));
                  localStorage.setItem(SET_TS, Date.now().toString()); } catch (e) { /* quota — skip cache */ }
          }
        }).catch(() => {});
      }
      return;
    }
    let res;
    if (!SHEET_TABS.sets) { state.setData = []; return; }
    try { res = _rrListReadOk(await sheetsGet(state.masterSheetId, SHEET_TABS.sets + '!A2:U')); }
    catch(_) { res = _rrListReadOk(await sheetsGet(state.masterSheetId, 'Master Set list!A2:U')); }
    parseSetRows((res && res.values) || [], _setEra);
    localStorage.setItem(SET_CACHE, JSON.stringify(state.setData));
    localStorage.setItem(SET_TS, Date.now().toString());
  } catch(e) { console.warn('loadSetData: read failed — keeping the saved copy', e); state.setData = _tagSets(_rrKeepCachedList(SET_CACHE)); }   // v0.9.2048 (C16)
}

// ── 2026-11-01 — THE LIONEL POSTWAR SET LIST, WHEREVER IT IS ASKED FOR ──────
// The set list loads with the Postwar catalog (loadSetData above). When it is
// not in yet — "all eras" for a collector whose makers leave Postwar out, or a
// single era that is not Postwar — the ONE way to fetch it: the saved Postwar
// copy first, then the master's Sets tab. Asked by the Set Builder (tools.js)
// and the Add screen's item box (wizard-suggestions.js, Lars's 1467W). Fills
// state.setData only while it is empty; one try per app load when it finds
// nothing, so a keystroke never re-reads the sheet (`again`: a button the
// collector pressed — the Set Builder's Scan — tries once more).
var _rrPwSetsPromise = null, _rrPwSetsTried = false;
// 2026-11-15 (prewarsets): the same door now brings in EVERY era's set list
// that is not in yet (Postwar's and Pre-War's) — one era at a time, each
// added beside the others, never replacing them. The name stays: it is what
// the Set Builder and the item box call.
function rrEnsurePostwarSets(again) {
  var _missing = function () { return rrSetEraIds().filter(function (e) { return !rrSetsOfEra(e).length; }); };
  if (!_missing().length) return Promise.resolve(state.setData);
  if (_rrPwSetsPromise) return _rrPwSetsPromise;
  if (_rrPwSetsTried && !again) return Promise.resolve(state.setData || []);
  _rrPwSetsPromise = (async function () {
    var _eras = _missing();
    for (var _i = 0; _i < _eras.length; _i++) {
      var _e = _eras[_i], _got = null;
      try {
        var _c = localStorage.getItem('lv_set_cache_' + _e);
        if (_c) { var _a = JSON.parse(_c); if (Array.isArray(_a) && _a.length) _got = rrSetsTagEra(_a, _e); }
      } catch (e) {}
      if (!_got && state.masterSheetId && typeof sheetsGet === 'function') {
        try {
          var _r = await sheetsGet(state.masterSheetId, ERA_TABS[_e].sets + '!A2:U');
          if (_r && _r.values) {
            var _keep = state.setData || [];
            parseSetRows(_r.values, _e);            // fills state.setData with this era's rows
            _got = state.setData; state.setData = _keep;
          }
        } catch (e) {}
      }
      if (_got && _got.length && !rrSetsOfEra(_e).length) state.setData = (state.setData || []).concat(_got);
    }
    _rrPwSetsTried = _missing().length > 0;   // only a try that left a list missing counts as "tried" — a list dropped by an era switch is fetched again
    _rrPwSetsPromise = null;
    return state.setData || [];
  })();
  return _rrPwSetsPromise;
}
// A set list that is not in yet and has not been tried: the item box waits
// for it (rrEnsurePostwarSets) before it answers "is this number a set".
function rrSetListsPending() {
  if (_rrPwSetsTried) return false;
  return rrSetEraIds().some(function (e) { return !rrSetsOfEra(e).length; });
}
if (typeof window !== 'undefined') { window.rrEnsurePostwarSets = rrEnsurePostwarSets; window.rrSetListsPending = rrSetListsPending; }

async function loadCompanionData() {
  if (_currentEra === 'all') return; // 'all' handled by orchestrator
  const COMP_CACHE = 'lv_companion_cache_' + _currentEra;
  const COMP_TS    = 'lv_companion_cache_ts_'  + _currentEra;
  try {
    const cached = localStorage.getItem(COMP_CACHE);
    const cachedAt = parseInt(localStorage.getItem(COMP_TS) || '0');
    if (cached && (Date.now() - cachedAt) < 24*60*60*1000) {
      state.companionData = JSON.parse(cached);
      if (!window._skipBackgroundRefresh) {
        (SHEET_TABS.companions ? sheetsGet(state.masterSheetId, SHEET_TABS.companions + '!A2:E').catch(() => sheetsGet(state.masterSheetId, 'Companions!A2:E')) : Promise.resolve({values:[]})).then(res => {
          if (res && res.values) {
            parseCompanionRows(res.values);
            try { localStorage.setItem(COMP_CACHE, JSON.stringify(state.companionData));
                  localStorage.setItem(COMP_TS, Date.now().toString()); } catch (e) { /* quota — skip cache */ }
          }
        }).catch(() => {});
      }
      return;
    }
    let res;
    if (!SHEET_TABS.companions) { state.companionData = []; return; }
    try { res = _rrListReadOk(await sheetsGet(state.masterSheetId, SHEET_TABS.companions + '!A2:E')); }
    catch(_) { res = _rrListReadOk(await sheetsGet(state.masterSheetId, 'Companions!A2:E')); }
    parseCompanionRows((res && res.values) || []);
    localStorage.setItem(COMP_CACHE, JSON.stringify(state.companionData));
    localStorage.setItem(COMP_TS, Date.now().toString());
  } catch(e) { console.warn('loadCompanionData: read failed — keeping the saved copy', e); state.companionData = _rrKeepCachedList(COMP_CACHE); }   // v0.9.2048 (C16)
}

function parseCompanionRows(rows) {
  state.companionData = rows
    .filter(r => r[0] && r[2])
    .map(r => ({
      engineNum:     String(r[0] || '').trim(),
      engineVar:     String(r[1] || '').trim(),
      companionNum:  String(r[2] || '').trim(),
      companionType: String(r[3] || '').trim(),
      notes:         String(r[4] || '').trim(),
    }));
}

// ── 2026-11-15 (prewarsets) — A SET LIST IS KEPT PER ERA ─────────────────────
// [stated] Brad 09:42 CT: "lets get these into the master and get the app
// where it can read them". Lionel Pre-War has its own Sets tab now (Master
// Version 2.97), beside Postwar's. Set numbers repeat across the two (1611 is
// a 1932 Ives transition set AND a Postwar set) and so do the piece numbers
// inside them, so a set row SAYS which catalog it is from (`_era`) and every
// reader asks the row — never the number alone:
//   rrSetEra(s)        the set's era ('pw' for a row that does not say — every
//                      row saved before this release is Postwar's)
//   rrSetsOfEra(era)   that era's sets; rrPostwarSets() for the Postwar-only
//                      readers (the partner map, the Set Builder, the book's
//                      set fixes) — they keep reading exactly what they read
//   rrSetEraIds()      the eras that HAVE a Sets tab (ERA_TABS.<era>.sets)
//   rrSetFind(num, hint)  the set with this number — narrowed by hint.era,
//                      then hint.year, then the era on screen; then the first
function rrSetEra(s) { return String((s && s._era) || (typeof RR_PHOTO_HOME !== 'undefined' && RR_PHOTO_HOME && RR_PHOTO_HOME.SET_ERA) || 'pw'); }
function rrSetsTagEra(list, era) {
  if (!Array.isArray(list)) return [];
  var e = (era && era !== 'all') ? String(era) : '';
  if (e) list.forEach(function (s) { if (s && !s._era) s._era = e; });
  return list;
}
function rrSetsOfEra(era) {
  return ((typeof state !== 'undefined' && state.setData) || []).filter(function (s) { return s && rrSetEra(s) === String(era); });
}
function rrPostwarSets() { return rrSetsOfEra('pw'); }
// The sets a set LIST shows: in one era's view, that era's own list when it
// has one (the item box may have fetched another era's list beside it — that
// one belongs to its own view); every loaded set otherwise (all eras, or an
// era with no set list of its own — unchanged).
function rrSetsOnView() {
  var all = (typeof state !== 'undefined' && state.setData) || [];
  var e = (typeof _currentEra !== 'undefined') ? String(_currentEra || '') : '';
  if (!e || e === 'all' || rrSetEraIds().indexOf(e) === -1) return all;
  return all.filter(function (s) { return s && rrSetEra(s) === e; });
}
if (typeof window !== 'undefined') window.rrSetsOnView = rrSetsOnView;
function rrSetEraIds() {
  if (typeof ERA_TABS === 'undefined') return ['pw'];
  return Object.keys(ERA_TABS).filter(function (e) { return ERA_TABS[e] && ERA_TABS[e].sets; });
}
function rrSetFind(setNum, hint) {
  var num = String(setNum == null ? '' : setNum).trim();
  if (!num) return null;
  var same = ((typeof state !== 'undefined' && state.setData) || []).filter(function (s) { return s && String(s.setNum || '').trim() === num; });
  if (!same.length) return null;
  var narrow = function (test) { var hit = same.filter(test); if (hit.length) same = hit; };
  var h = hint || {};
  if (h.era) narrow(function (s) { return rrSetEra(s) === String(h.era); });
  if (h.year) narrow(function (s) { return String(s.year || '') === String(h.year); });
  if (!h.era && typeof _currentEra !== 'undefined' && _currentEra && _currentEra !== 'all') narrow(function (s) { return rrSetEra(s) === String(_currentEra); });
  return same[0];
}
if (typeof window !== 'undefined') {
  window.rrSetEra = rrSetEra; window.rrSetsOfEra = rrSetsOfEra; window.rrPostwarSets = rrPostwarSets;
  window.rrSetEraIds = rrSetEraIds; window.rrSetFind = rrSetFind; window.rrSetsTagEra = rrSetsTagEra;
}

function parseSetRows(rows, era) {
  // `era`: whose Sets tab these rows are (the loader that read another era's
  // tab passes it); otherwise the era on screen.
  var _era = String(era || ((typeof _currentEra !== 'undefined' && _currentEra !== 'all') ? _currentEra : '') || '');
  state.setData = rows
    .filter(r => r[0])
    .map(r => ({
      _era:        _era || undefined,
      setNum:      String(r[0]  || '').trim(),
      setName:     String(r[1]  || '').trim(),
      year:        String(r[2]  || '').trim(),
      gauge:       String(r[3]  || '').trim(),
      price:       String(r[4]  || '').trim(),
      steam:       String(r[5]  || '').trim(),
      tender:      String(r[6]  || '').trim(),
      dieselPow:   String(r[7]  || '').trim(),
      dieselB:     String(r[8]  || '').trim(),
      dieselDummy: String(r[9]  || '').trim(),
      // All component item numbers in one flat array (cols F–T)
      items:    [r[5],r[6],r[7],r[8],r[9],r[10],r[11],r[12],r[13],r[14],r[15],r[16],r[17],r[18],r[19]]
                  .map(v => String(v == null ? '' : v).trim()).filter(Boolean),
      alts:     [],   // no longer used — all components are in items[]
      notes:    String(r[20] || '').trim(),
    }));
}

// Find sets that match a list of item numbers (for set suggestion)
function suggestSets(enteredItems) {
  if (!enteredItems.length) return [];
  const norm = n => normalizeItemNum((n||'').trim());
  return state.setData
    .map(s => {
      const allItems = s.items;
      const allAlts  = s.alts;
      let primaryMatches = 0, altMatches = 0, matchedAlts = [];
      enteredItems.forEach(ei => {
        const en = norm(ei);
        const eb = baseItemNum(ei);
        if (allItems.some(si => norm(si) === en || baseItemNum(si) === eb)) {
          primaryMatches++;
        } else if (allAlts.some(ai => norm(ai) === en || baseItemNum(ai) === eb)) {
          altMatches++;
          matchedAlts.push(ei);
        }
      });
      const total = primaryMatches + altMatches;
      return { ...s, primaryMatches, altMatches, matchedAlts, total };
    })
    .filter(s => s.total >= 1)
    .sort((a, b) => b.total - a.total || b.primaryMatches - a.primaryMatches)
    .slice(0, 5);
}

// v0.9.1617: does this row LOOK like a leftover header rather than data?
// See the note at its call site in the My Collection parser.
function _rrHeaderishRow(r) {
  try {
    const itemNumCol = PERSONAL_FIELD_INDEX.itemNum;
    const a = String(r[itemNumCol] || '').trim().toLowerCase();
    if (/^item\s*(number|no\.?|#)$/.test(a)) return true;
    let hits = 0;
    for (let i = 0; i < PERSONAL_HEADERS.length && i < r.length; i++) {
      const cell = String(r[i] || '').trim().toLowerCase();
      if (cell && cell === String(PERSONAL_HEADERS[i] || '').trim().toLowerCase()) {
        hits++;
        if (hits >= 3) return true;
      }
    }
  } catch (e) {}
  return false;
}
if (typeof window !== 'undefined') window._rrHeaderishRow = _rrHeaderishRow;

async function loadPersonalData() {
  if (!state.personalSheetId) {
    // v0.9.2058: through the ONE writer of the home sheet (collections.js).
    rrSetHomeSheet(localStorage.getItem('lv_personal_id'), 'load');
  }
  if (!state.personalSheetId) {
    // ── v0.9.1450 (Cooper's report #1f1ooqx4y3): after weeks away, the
    // browser can evict this site's storage — including lv_personal_id, the
    // note of WHICH sheet is his. This return used to be silent, so a
    // returning user saw an empty collection with no explanation. A device
    // that has a remembered user but no sheet link now says so. A true
    // first-timer (no lv_user yet) still passes through quietly.
    try { if (localStorage.getItem('lv_user')) _pdLoadBanner('link'); } catch (eB) {}
    return;
  }
  // sheetgone (2026-11-28): once per start, in the background (never delays
  // the load), ask Drive whether the home sheet is in the trash. Only a
  // positive "trashed" answer shows anything here; "gone" is decided only
  // when the load itself has failed (_pdLoadBanner below).
  try { setTimeout(function () { if (typeof rrSheetGoneCheck === 'function') rrSheetGoneCheck('start').catch(function () {}); }, 0); } catch (eSg) {}

  // Cache schema version. Bump this whenever the on-disk shape of any field
  // in lv_personal_cache changes so old caches are skipped (Session 161+: the
  // Want-Upgrade combined tab introduced new state.wantData/upgradeData shapes
  // with a listType field).
  const _PERSONAL_CACHE_VER = (typeof PERSONAL_CACHE_VER !== 'undefined' ? PERSONAL_CACHE_VER : 'wu1');
  const _pcacheVer = localStorage.getItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ver') : 'lv_personal_cache_ver')) || '';
  if (_pcacheVer !== _PERSONAL_CACHE_VER) {
    // Old cache predates the current schema — drop it so we fetch fresh.
    localStorage.removeItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('') : 'lv_personal_cache'));
    localStorage.removeItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ts') : 'lv_personal_cache_ts'));
    localStorage.setItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ver') : 'lv_personal_cache_ver'), _PERSONAL_CACHE_VER);
    console.log('[Cache] Personal cache version mismatch, cleared (was', JSON.stringify(_pcacheVer), 'now', _PERSONAL_CACHE_VER + ')');
  }
  // Use cached personal data for instant load (2 hour TTL)
  const _pcache = localStorage.getItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('') : 'lv_personal_cache'));
  const _ptime  = parseInt(localStorage.getItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ts') : 'lv_personal_cache_ts')) || '0');
  const _PAGE_TTL    = 2 * 60 * 60 * 1000; // 2 hours
  const _BG_REFRESH  = 5 * 60 * 1000;      // background refresh throttle: 5 min
  // v0.9.826 (TODO-003): ALWAYS restore the last-saved snapshot first —
  // whatever its age — then refresh in the background when online. The old
  // 2-hour gate left the screen empty at a weekend train show (and made every
  // cold start wait on Google).
  if (_pcache) {
    try {
      const _pd = JSON.parse(_pcache);
      state.personalData  = _pd.personalData  || {};
      state.transferredData = _pd.transferredData || {};   // v0.9.2077
      state.soldData      = _pd.soldData      || {};
      state.forSaleData   = _pd.forSaleData   || {};
      state.wantData      = _pd.wantData      || {};
      state.isData        = _pd.isData        || {};
      state.scienceData   = _pd.scienceData   || {};
      state.constructionData = _pd.constructionData || {};
      state.ephemeraData  = _pd.ephemeraData  || { catalogs:{}, paper:{}, mockups:{}, other:{} };
      state.mySetsData   = _pd.mySetsData   || {};
      // v0.9.827: Parts + Contacts restore from the phone snapshot too.
      state.partsData    = _pd.partsData    || state.partsData    || {};
      state.contactsData = _pd.contactsData || state.contactsData || [];
      setTimeout(function () { try { if (typeof _updatePartsBadge === 'function') _updatePartsBadge(); } catch (e) {} }, 500);
      // Audit M2: restore user-defined tabs (custom buckets disappeared on
      // cache-hit reload until next sheet refetch).
      if (_pd.userDefinedTabs && Array.isArray(_pd.userDefinedTabs)) {
        state.userDefinedTabs = _pd.userDefinedTabs;
      }
      // Session 159 Phase 2g: restore upgrade + byInv maps from cache too.
      // Without this, the cache-hit fast path returned early without populating
      // upgradeData, leaving badges broken until the user did something that
      // re-fetched the sheet.
      state.upgradeData  = _pd.upgradeData  || {};
      // Phase 3: forSaleData + upgradeData are now keyed by inventoryId
      // directly. If we restored an OLD cache snapshot (composite keys),
      // rebuild as inventoryId-keyed so readers don't see legacy keys.
      function _reKeyByInv(map) {
        var out = {};
        Object.values(map || {}).forEach(function(e) {
          if (!e) return;
          var k = e.inventoryId || ('legacy-row-' + (e.row || Math.random().toString(36).slice(2)));
          out[k] = e;
        });
        return out;
      }
      var _fsKeys = Object.keys(state.forSaleData || {});
      if (_fsKeys.some(function(k){ return k.indexOf('|') >= 0; })) {
        state.forSaleData = _reKeyByInv(state.forSaleData);
      }
      var _ugKeys = Object.keys(state.upgradeData || {});
      if (_ugKeys.some(function(k){ return k.indexOf('|') >= 0; })) {
        state.upgradeData = _reKeyByInv(state.upgradeData);
      }
      // v0.9.2058: the copy just restored belongs to THIS collection's sheet.
      try { if (typeof rrMarkDataSheet === 'function') rrMarkDataSheet(state.personalSheetId); } catch (eM) {}
      // v0.9.836 (BUG-006, Brad's phone-still-shows-it): a COLD page load
      // always background-refreshes, whatever the snapshot's age — reloading
      // is how users ask "check again" after changing things on another
      // device. The 5-minute throttle now only applies to repeat loads
      // within the same running session. Never refresh while offline.
      if (window._offlineMode) {
        console.log('[Cache] offline mode — snapshot only, no refresh');
      } else if (!window._pdColdRefreshed || (Date.now() - _ptime) > _BG_REFRESH) {
        window._pdColdRefreshed = true;
        // v0.9.1881: a cached start never ran the header / grid check (it sits
        // on the cold path below), so a schema that grew a column left every
        // existing sheet one column short — and every full-row save failing
        // with "exceeds grid limits" (v0.9.1880, Brad's sheet). Run it once
        // per device per schema width, in the background; it widens the
        // sheet and repairs the header row before the first save needs them.
        try {
          if (typeof ensurePersonalHeaders === 'function' && typeof PERSONAL_HEADERS !== 'undefined'
              && localStorage.getItem('lv_pd_schema_ok') !== String(PERSONAL_HEADERS.length)) {
            ensurePersonalHeaders(state.personalSheetId).catch(function () {});
          }
        } catch (eH) {}
        _loadPersonalFromSheets(state.personalSheetId).then(() => {
          _cachePersonalData();
          buildDashboard();
          renderBrowse();
        }).catch(() => {});
      } else if (!window._offlineMode) {
        // Phase 3b: ALWAYS refresh forSale + upgrade after cache restore.
        // These are small lookup tables; if the cache has stale (or empty)
        // entries from a failed prior fetch, we need fresh data immediately
        // so badges render correctly on first paint.
        var _p3bSheet = state.personalSheetId;   // v0.9.2058: the answer belongs to THIS sheet
        Promise.all([
          sheetsGet(_p3bSheet, 'For Sale!A3:J').catch(() => null),
          sheetsGet(_p3bSheet, rrWuDataRange()).catch(() => null),
        ]).then(function(results) {
          if (typeof rrLoadIsStale === 'function' && rrLoadIsStale(_p3bSheet)) return;   // another collection is open now
          var fsRes = results[0];
          var ugRes = results[1];
          var changed = false;
          if (fsRes && fsRes.values) {
            var newFs = {};
            fsRes.values.forEach(function(r, idx) {
              if (!r[0] || r[0] === 'Item Number') return;
              var row = idx + 3;
              // Phase 3j parity: coerce UNFORMATTED_VALUE numeric returns to String.
              // Without this, variation/itemNum/condition can be numbers and
              // any downstream .replace() / .toUpperCase() throws.
              var _s = function(v) { return (v !== null && v !== undefined && v !== '') ? String(v) : ''; };
              var entry = {
                row: row, itemNum: _s(r[0]), variation: _s(r[1]),
                condition: _s(r[2]), askingPrice: _s(r[3]), dateListed: _s(r[4]),
                notes: _s(r[5]), originalPrice: _s(r[6]), estWorth: _s(r[7]),
                inventoryId: _s(r[8]),
                manufacturer: _s(r[9]),   // 2026-11-03: a blank maker stays blank (was 'Lionel')
              };
              newFs[entry.inventoryId || ('legacy-row-' + row)] = entry;
            });
            // Audit NEW #5 fix: merge instead of wholesale replace. Preserve
            // any optimistic entries (row=99999) that a user-initiated save
            // added between the cache restore and this background fetch.
            Object.keys(state.forSaleData || {}).forEach(function(k) {
              var e = state.forSaleData[k];
              if (e && e.row === 99999 && !newFs[k]) newFs[k] = e;
            });
            state.forSaleData = newFs;
            changed = true;
          }
          if (ugRes && ugRes.values) {
            // Want-Upgrade combined: same fetch returns BOTH Want and Upgrade
            // rows. Split into newUg + newWant and refresh both state slices.
            var newUg = {};
            var newWant = {};
            ugRes.values.forEach(function(r, idx) {
              if (!r[0] || r[0] === 'Item Number') return;
              var row = idx + 3;
              // Phase 3j parity: coerce to String to survive UNFORMATTED_VALUE numerics.
              var _us = function(v) { return (v !== null && v !== undefined && v !== '') ? String(v) : ''; };
              var listType = _us(r[2]).toLowerCase();
              if (listType === 'upgrade') {
                var entry = {
                  row: row, itemNum: _us(r[0]), variation: _us(r[1]),
                  priority: _us(r[3]) || 'Medium', targetCondition: _us(r[5]),
                  maxPrice: _us(r[4]),  // Target Price column
                  notes: _us(r[7]),
                  inventoryId: _us(r[6]),  // Upgrading Inventory ID column
                  manufacturer: _us(r[8]),   // 2026-11-03: a blank maker stays blank (was 'Lionel')
                  listType: 'Upgrade',
                };
                newUg[entry.inventoryId || ('legacy-row-' + row)] = entry;
              } else {
                // Want (or empty/unknown defaults to Want)
                var wantKey = _us(r[0]) + '|' + _us(r[1]);
                newWant[wantKey] = {
                  row: row, itemNum: _us(r[0]), variation: _us(r[1]),
                  priority: _us(r[3]) || 'Medium',
                  expectedPrice: _us(r[4]),  // Target Price -> expectedPrice
                  targetCondition: _us(r[5]),  // Brad: keep Target on Want
                  notes: _us(r[7]),
                  manufacturer: _us(r[8]),   // 2026-11-03: a blank maker stays blank (was 'Lionel')
                  listType: 'Want',
                  // 2026-12-02 (addlink): the same two as the main load reads (an own item's name, its store page)
                  name: _us(r[rrWuCol('Name')]),
                  link: _us(r[rrWuCol('Link')]),
                  // 2026-12-03 (linknumtype): an own item's store number and type
                  storeNum: _us(r[rrWuCol('Store Item #')]),
                  itemType: _us(r[rrWuCol('Item Type')]),
                  era: _us(r[rrWuCol('Era')]),   // wantline: the catalog line it came from
                };
              }
            });
            // Audit NEW #5 fix: preserve optimistic 99999 entries on merge.
            Object.keys(state.upgradeData || {}).forEach(function(k) {
              var e = state.upgradeData[k];
              if (e && e.row === 99999 && !newUg[k]) newUg[k] = e;
            });
            state.upgradeData = newUg;
            // Also refresh wantData from the same fetch (combined tab).
            Object.keys(state.wantData || {}).forEach(function(k) {
              var e = state.wantData[k];
              if (e && e.row === 99999 && !newWant[k]) newWant[k] = e;
            });
            state.wantData = newWant;
            changed = true;
          }
          if (changed) {
            console.log('[Phase 3b] forSale + upgrade fresh-fetch:',
              Object.keys(state.forSaleData||{}).length, 'fs,',
              Object.keys(state.upgradeData||{}).length, 'ug');
            // v0.9.710 (Brad's stale-forever loop): this snapshot carries the
            // OLD personalData — re-stamping the freshness timestamp here reset
            // the 5-minute clock on every reload, so frequent refreshers NEVER
            // hit the full re-fetch. Snapshot the data, keep the old clock.
            var _p3bTs = localStorage.getItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ts') : 'lv_personal_cache_ts'));
            _cachePersonalData();
            if (_p3bTs) localStorage.setItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ts') : 'lv_personal_cache_ts'), _p3bTs);
            if (typeof buildDashboard === 'function') buildDashboard();
            if (typeof renderBrowse === 'function') renderBrowse();
          }
        }).catch(function(e) { console.warn('[Phase 3b] post-cache refresh failed:', e && e.message); });
      }
      _pdEmptyGuard();   // v0.9.1450: a cached-but-empty snapshot is suspect too
      return;
    } catch(e) {}
  }

  ensureEphemeraSheets(state.personalSheetId).catch(() => {});
  await ensurePersonalHeaders(state.personalSheetId).catch(() => {});
  // v0.9.1450 (Cooper): a failed fresh fetch used to escape as an exception
  // (or worse, quietly leave every map empty) and the boot showed the failure
  // as an empty collection. Mark it, never cache it, and let the guard below
  // retry and — failing that — say so out loud.
  var _pdReadSid = state.personalSheetId;   // sheetgone review S4: a failure counts only for the sheet still open
  try {
    await _loadPersonalFromSheets(_pdReadSid);
    _cachePersonalData();
  } catch (eLoad) {
    if (state.personalSheetId === _pdReadSid) window._pdLoadFailed = true;
    console.warn('[boot] personal data load failed:', eLoad && eLoad.message);
  }
  _pdEmptyGuard();
}

// ── v0.9.1450 (Cooper's report #1f1ooqx4y3): he logged in after weeks away
// and saw an EMPTY collection — local snapshot evicted, fresh fetch failed
// quietly, and the app presented the failure as the truth. He recovered only
// by finding "Sync from Sheet" himself. The rule now: NEVER show a failed
// load as an empty collection. If the user is signed in, has a sheet, and
// zero rows came back, retry once automatically a few seconds later (tokens
// are often not ready at cold boot); if rows arrive, rebuild and say so. If
// the load genuinely failed, show a banner whose Retry button does exactly
// what Cooper had to discover by himself. A real first-timer — clean fetch,
// truly empty sheet — sees no banner and no retry side effects.
function _pdEmptyGuard() {
  try {
    if (!state.personalSheetId) return;
    if (Object.keys(state.personalData || {}).length) return;   // rows loaded — all good
    if (window._pdEmptyRetried) {
      if (window._pdLoadFailed) _pdLoadBanner('load');
      return;
    }
    window._pdEmptyRetried = true;
    var _pdGuardSid = state.personalSheetId;
    setTimeout(async function () {
      if (state.personalSheetId !== _pdGuardSid) return;   // sheetgone review S4: another sheet is open now
      try {
        await _loadPersonalFromSheets(state.personalSheetId, true);
        if (Object.keys(state.personalData || {}).length) {
          window._pdLoadFailed = false;
          _cachePersonalData();
          if (typeof buildDashboard === 'function') buildDashboard();
          if (typeof renderBrowse === 'function') renderBrowse();
          if (typeof showToast === 'function') showToast('✓ Your collection loaded');
          var b0 = document.getElementById('pd-load-banner'); if (b0) b0.remove();
          return;
        }
      } catch (e2) { if (state.personalSheetId === _pdGuardSid) window._pdLoadFailed = true; }
      if (state.personalSheetId !== _pdGuardSid) return;
      if (window._pdLoadFailed) _pdLoadBanner('load');
    }, 4000);
  } catch (eG) {}
}
function _pdLoadBanner(kind, checked) {
  // sheetgone (2026-11-28): before saying "Nothing is lost — it lives safely
  // in your Google Sheet", ask Drive whether that sheet still exists. A sheet
  // in the trash or gone gets its own plain screen; any other answer
  // (offline, a refusal, a timeout) gets this banner exactly as before.
  if (kind === 'load' && !checked) {
    try {
      rrSheetGoneCheck('load').then(function (shown) { if (!shown) _pdLoadBanner('load', true); },
                                    function () { _pdLoadBanner('load', true); });
      return;
    } catch (eSg) { /* fall through to the banner */ }
  }
  try {
    if (document.getElementById('pd-load-banner')) return;
    var d = document.createElement('div');
    d.id = 'pd-load-banner';
    d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:11000;background:#7a2f10;color:#fff;padding:0.6rem 1rem;display:flex;gap:0.8rem;align-items:center;justify-content:center;flex-wrap:wrap;font-family:var(--font-body,sans-serif);font-size:0.9rem;box-shadow:0 2px 10px rgba(0,0,0,0.4)';
    var msg = (kind === 'link')
      ? 'This device lost its link to your collection sheet. Sign out and back in to reconnect — nothing is lost, your data lives safely in your Google Sheet.'
      : 'We couldn\'t load your saved collection from Google. Nothing is lost — it lives safely in your Google Sheet.';
    var btn = (kind === 'link')
      ? ''
      : '<button onclick="this.parentElement.remove();if(typeof forceRefreshData===\'function\')forceRefreshData()" style="padding:0.35rem 0.9rem;border-radius:7px;border:none;background:#fff;color:#7a2f10;font-weight:700;cursor:pointer">Retry</button>';
    d.innerHTML = '<span>⚠ ' + msg + '</span>' + btn
      + '<button onclick="this.parentElement.remove()" title="Dismiss" style="background:none;border:none;color:#fff;font-size:1rem;cursor:pointer">✕</button>';
    document.body.appendChild(d);
  } catch (eB2) {}
}

// ── sheetgone (2026-11-28) — THE sheet-gone check + its two screens ─────
// [stated] Brad 2026-11-28 13:21 CT "yes" (plan) → 13:23 CT "yes" (build).
// PLAN_2026-11-28_SHEET_GONE.md. Customer Cyg Van deleted the Rail Roster
// folder and sheet from his Drive; the app went on using the id this device
// remembered, and the only way out (sign out, sign in) was nowhere on screen.
//   why 'start' — once per start, background: shows the TRASH screen only.
//   why 'load'  — the collection load failed: TRASH or GONE screen.
// Returns true when it showed a screen (the caller then shows nothing else).
// Owner of the answer: drive.js rrSheetStatus ('gone' = Drive's explicit 404
// only). Words: RR_SHEET_GONE (config.js). Home collection only.
var _rrSgShown = {};       // sheet id → a screen was shown for it this session
var _rrSgStartAsked = {};  // sheet id → the start check already ran
var _rrSgStarting = false; // Start a new collection is running (double-tap guard)
async function rrSheetGoneCheck(why) {
  try {
    var sid = state && state.personalSheetId;
    if (!sid || !state.user || window._offlineMode) return false;
    if (typeof rrIsHome === 'function' && !rrIsHome()) return false;
    if (typeof rrSheetStatus !== 'function' || typeof RR_SHEET_GONE === 'undefined') return false;
    // Already told (the screen is up, or was closed with Not now / Get help):
    // a later failed load shows nothing more — never the "Nothing is lost"
    // banner over or after the screen (independent review S2).
    var told = function () { return !!(_rrSgShown[sid] || document.getElementById('rr-sheet-gone')); };
    if (told()) return why === 'load';
    if (why === 'start') { if (_rrSgStartAsked[sid]) return false; _rrSgStartAsked[sid] = true; }
    var st = await rrSheetStatus(sid);
    if (why === 'start' && st === 'unknown') delete _rrSgStartAsked[sid];   // no answer (pass not ready) — ask again on the next load
    if (state.personalSheetId !== sid) return false;            // another sheet is open now
    if (told()) return why === 'load';
    if (st === 'trashed') { _rrSgScreen('trashed', sid); return true; }
    if (st === 'gone' && why === 'load') { _rrSgScreen('gone', sid); return true; }
    return false;
  } catch (e) { return false; }
}
function _rrSgScreen(kind, sid) {
  var W = RR_SHEET_GONE;
  _rrSgShown[sid] = true;
  var owner = (typeof rrIsRealOwner === 'function') && rrIsRealOwner();
  var b0 = document.getElementById('pd-load-banner'); if (b0) b0.remove();
  // theme colours only (color-count budget): var() with no fixed fallback
  var btnCss = 'padding:0.6rem 1rem;border-radius:9px;font-family:inherit;font-size:0.92rem;cursor:pointer;';
  var main = 'border:none;background:var(--accent);color:var(--on-accent);font-weight:700;';
  var plain = 'border:1px solid var(--border);background:transparent;color:var(--text);';
  var title, body, btns;
  if (kind === 'trashed') {
    title = W.trashTitle; body = W.trashBody;
    btns = '<a id="rr-sg-open" href="' + W.driveTrashUrl + '" target="_blank" rel="noopener" style="' + btnCss + main + 'text-decoration:none;text-align:center">' + W.trashOpen + '</a>'
         + '<button id="rr-sg-retry" style="' + btnCss + plain + '">' + W.trashRetry + '</button>';
  } else {
    title = W.goneTitle; body = owner ? W.goneOwnerBody : W.goneBody;
    btns = (owner ? '' : '<button id="rr-sg-start" style="' + btnCss + plain + '">' + W.goneStart + '</button>')
         + '<button id="rr-sg-help" style="' + btnCss + main + '">' + W.goneHelp + '</button>';
  }
  btns += '<button id="rr-sg-later" style="' + btnCss + plain + 'border:none;color:var(--text-dim)">' + W.notNow + '</button>';
  var ov = document.createElement('div');
  ov.id = 'rr-sheet-gone';
  ov.setAttribute('data-kind', kind);
  ov.style.cssText = 'position:fixed;inset:0;background:var(--scrim);z-index:100050;display:flex;align-items:center;justify-content:center;padding:1rem';
  ov.innerHTML = '<div role="dialog" aria-modal="true" style="position:relative;max-width:460px;width:100%;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:1.3rem;color:var(--text);font-family:var(--font-body)">'
    + '<button id="rr-sg-x" title="Close" aria-label="Close" style="position:absolute;top:0.5rem;right:0.6rem;background:none;border:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer">✕</button>'
    + '<div style="font-size:1.08rem;font-weight:700;margin-bottom:0.6rem;padding-right:1.6rem">' + title + '</div>'
    + '<div style="font-size:0.95rem;line-height:1.5;color:var(--text-mid);margin-bottom:1.1rem">' + body + '</div>'
    + '<div style="display:flex;flex-direction:column;gap:0.5rem">' + btns + '</div></div>';
  document.body.appendChild(ov);
  var close = function () { try { ov.remove(); } catch (e) {} };   // BackStack.wire pops its own entry when the box leaves the page
  if (typeof window.rrDismissGuard === 'function') window.rrDismissGuard(ov, close);   // a tap outside does nothing; Back closes
  var q = function (id) { return ov.querySelector('#' + id); };
  if (q('rr-sg-retry')) q('rr-sg-retry').onclick = function () { location.reload(); };
  if (q('rr-sg-help')) q('rr-sg-help').onclick = function () { close(); if (typeof errReportOpen === 'function') errReportOpen(); };
  if (q('rr-sg-later')) q('rr-sg-later').onclick = close;
  if (q('rr-sg-x')) q('rr-sg-x').onclick = close;
  if (q('rr-sg-start')) q('rr-sg-start').onclick = function () { rrSheetGoneStartNew(sid, close); };
}
// Start a new collection — only after the member's tap AND a second "yes",
// only when Drive STILL says the old sheet is gone, never on an owner account,
// never twice at once. Nothing is deleted; the dead id is forgotten on this
// device (the Drive settings file gets the new id from createPersonalSheet,
// and again from the first load). The same set-up a new member gets.
async function rrSheetGoneStartNew(sid, close) {
  var W = RR_SHEET_GONE;
  if (_rrSgStarting) return false;
  if ((typeof rrIsRealOwner === 'function') && rrIsRealOwner()) return false;
  _rrSgStarting = true;
  try {
    var yes = await appConfirm(W.confirmBody, { title: W.confirmTitle, ok: W.confirmOk, cancel: W.confirmNo });
    if (!yes) return false;
    if (state.personalSheetId !== sid) return false;
    if ((await rrSheetStatus(sid)) !== 'gone') { if (close) close(); if (typeof showToast === 'function') showToast(W.changed, 6000); return false; }
    if (close) close();
    var _cacheKey = (typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('') : 'lv_personal_cache');
    // keep the old sheet's id first — if the sheet turns up, or for Get help
    // (review S3). On this device here, and in the Drive settings file below
    // (it survives sign-out and reaches every device).
    try { localStorage.setItem(W.keptIdKey, String(sid)); } catch (e) {}
    // forget the dead sheet — and the stored copy and folder ids that went with it
    ['lv_personal_id', 'lv_vault_id', 'lv_photos_id', 'lv_sold_photos_id', _cacheKey,
     (typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ts') : 'lv_personal_cache_ts')
    ].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    try { if (typeof driveCache !== 'undefined' && driveCache) { driveCache.vaultId = null; driveCache.photosId = null; driveCache.soldPhotosId = null; driveCache._validated = false; driveCache.itemFolders = {}; } } catch (e) {}
    rrSetHomeSheet(null, 'sheet gone');
    // (trashfolder, 2026-11-29: the dead sheet's hold needs no clearing here — the
    // hold follows the HOME sheet only, and from this line the home sheet is not
    // the dead one; trash_folder_tests E1 + P7 prove the new set-up makes folders.)
    state.personalData = {};
    // the failed load's flags belong to the dead sheet: an empty NEW collection
    // must not open with "We couldn't load … Nothing is lost" (review M1)
    window._pdLoadFailed = false;
    window._pdEmptyRetried = false;
    var _b1 = document.getElementById('pd-load-banner'); if (_b1) _b1.remove();
    if (typeof showToast === 'function') showToast(W.working, 8000);
    await createPersonalSheet();
    try { if (typeof driveWriteConfig === 'function') await driveWriteConfig({ replacedSheetId: String(sid) }); } catch (eCfg) { console.warn('[sheetgone] note of the replaced sheet not saved:', eCfg); }
    await loadAllData();
    // a "lost its link" banner can be put up while the new sheet was being
    // made (the home sheet is empty for those seconds) — it belongs to then (review S4)
    var _b2 = document.getElementById('pd-load-banner'); if (_b2) _b2.remove();
    if (typeof showToast === 'function') showToast(W.done, 4000);
    return true;
  } catch (e) {
    console.error('[sheetgone] Start a new collection failed:', e);
    if (typeof showToast === 'function') showToast(W.failed, 8000, true);   // the detail is in the console line above, never in a member's toast
    return false;
  } finally {
    _rrSgStarting = false;
  }
}
if (typeof window !== 'undefined') { window.rrSheetGoneCheck = rrSheetGoneCheck; window.rrSheetGoneStartNew = rrSheetGoneStartNew; }

function _cachePersonalData() {
  // v0.9.2058: never save one collection's lists under another's key.
  try { if (typeof rrDataIsCurrent === 'function' && !rrDataIsCurrent()) return; } catch (eC) {}
  try {
    const _snap = {
      personalData: state.personalData,
      transferredData: state.transferredData || {},   // v0.9.2077: an old label forwards offline too
      soldData: state.soldData,
      forSaleData: state.forSaleData,    // Phase 3 — keyed by inventoryId
      wantData: state.wantData,
      upgradeData: state.upgradeData,    // Phase 3 — keyed by inventoryId
      isData: state.isData,
      scienceData: state.scienceData,
      constructionData: state.constructionData,
      ephemeraData: state.ephemeraData,
      mySetsData: state.mySetsData,
      partsData: state.partsData || {},        // v0.9.827: offline snapshot
      contactsData: state.contactsData || [],  // v0.9.827: offline snapshot
      userDefinedTabs: state.userDefinedTabs || [], // Audit M2: persist user-defined tabs
    };
    localStorage.setItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('') : 'lv_personal_cache'), JSON.stringify(_snap));
    localStorage.setItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ts') : 'lv_personal_cache_ts'), Date.now().toString());
  } catch(e) {
    // Audit M8: surface localStorage quota errors. iOS Safari and quota-limited
    // browsers fail silently here — Brad has reported "the app keeps re-fetching
    // every time" symptoms that trace back to this swallow.
    console.warn('[cache write failed]', e && e.message);
    // v0.9.1326 (MEASURED): "surface" meant a console line, which no user has
    // open. Reproduced by filling the 5MB quota and calling this: it does not
    // throw, the snapshot silently keeps the OLD data, and nothing appears on
    // screen. The offline copy is what makes the app work at a train show with
    // no signal — so the failure mode was "you are looking at stale data in
    // the one place you cannot tell." Measured headroom: 5,000 items = 2.50MB,
    // about half the budget, so ~10,000 items reaches the wall.
    //
    // Told once per session, not per write — this runs on every save.
    if (!window._rrQuotaWarned && /quota|exceeded|QuotaExceeded/i.test(String((e && e.message) || e))) {
      window._rrQuotaWarned = true;
      if (typeof showToast === 'function') {
        showToast('Your device is out of storage room, so the offline copy of your '
          + 'collection has stopped updating. The app still works online.', 8000, true);
      }
    }
  }
}

// ══ v0.9.1941 — THE way a My Collection ROW becomes the record the app works with ══
// Brad, recording the booth video: "i added 3 photos and they don't show up on
// recent additions nor in the detail sheet" — and a reload brought them back.
// The save wrote the photo-folder link to the sheet, then rebuilt the item in
// memory from its OWN hand-kept list of 17 fields; the link was not on it (nor
// were Box Photo, Master Row ID, Year Made and 25 more columns). Until the next
// load the item looked photoless, so the detail page fell back to the item-
// number folder (empty — the photos are in the copy's subfolder) and Recent
// Additions had no thumbnail. Same disease as v0.9.1919: a hand-kept column
// list that falls behind the row.
// The rule now: the start-up load AND every save turn a row into a record HERE,
// so the record in memory after a save is exactly what the next load will read.
// A save hands over the row it WROTE (rrPersonalRecordFromWrittenRow strips the
// leading ' TEXT guard the writer puts on Item Number / Matched To, which
// Sheets itself strips — a load never sees it). tests/saved_record_tests.js.
function rrPersonalRecordFromRow(r, rowNum) {
  const obj = { row: rowNum, status: 'Owned', owned: true };
  PERSONAL_SCHEMA.forEach((s, i) => {
    // Phase 3j: coerce to string. UNFORMATTED_VALUE returns numbers/dates raw,
    // but the rest of the app assumes string fields (e.g. .replace() on variation).
    const v = r ? r[i] : undefined;
    obj[s.field] = (v !== null && v !== undefined && v !== '') ? String(v) : '';
  });
  // Special: quickEntry stored as 'Yes'/'No' but consumed as boolean
  obj.quickEntry = (obj.quickEntry === 'Yes');
  // v0.9.1843: a non-train section's Type is read in ONE spelling — the
  // one this release writes (EPHEMERA_TABS, config.js). A row typed
  // "Other Lionel" by an older release is Memorabilia from here on; the
  // sheet cell keeps its old word until the row is next saved. Trains
  // and everything else pass through untouched.
  if (typeof ephCanonType === 'function') obj.itemType = ephCanonType(obj.itemType);
  return obj;
}
// TRR Pro release 8: the loader's three questions about a My Collection row,
// each in ONE place, so a screen that reads ANOTHER collection's sheet (the
// All Collections view) holds exactly the items that collection's own list
// holds. v0.9.1509: a row with no number but an Inventory ID is a real item.
function rrPersonalRowHasItem(r) {
  if (!r) return false;
  const n = PERSONAL_FIELD_INDEX.itemNum, i = PERSONAL_FIELD_INDEX.inventoryId;
  return !!(r[n] || (i !== undefined && r[i]));
}
// TRR Pro — Capture (PLAN_2026-11-09_PRO_CAPTURE.md): a row with an inventory
// number and NO item number is an item captured on the floor and not
// identified yet. THE one rule — every list, name and screen asks this, never
// its own test of a blank number. A box / piece row always has a number, so it
// is never one.
function rrToIdentify(rec) {
  if (!rec || typeof rec !== 'object') return false;
  if (String(rec.itemNum == null ? '' : rec.itemNum).trim()) return false;
  if (!String(rec.inventoryId == null ? '' : rec.inventoryId).trim()) return false;
  if (rec.owned === false) return false;
  if (typeof rrRecordMovedOut === 'function' && rrRecordMovedOut(rec)) return false;
  return true;
}
// v0.9.2077: a row moved to another collection (or, release 7A, returned to
// the client) says so in Transferred To — never deleted, never held here.
function rrRecordMovedOut(rec) { return !!String((rec && rec.transferredTo) || '').trim(); }
// The record a list holds for a sheet row, or null (a header row, a junk row,
// a row moved out). THE answer for reading a collection that is not open.
function rrHeldRecordFromRow(r, rowNum) {
  if (!r || (typeof _rrHeaderishRow === 'function' && _rrHeaderishRow(r))) return null;
  if (!rrPersonalRowHasItem(r)) return null;
  const rec = rrPersonalRecordFromRow(r, rowNum);
  return rrRecordMovedOut(rec) ? null : rec;
}
function rrPersonalRecordFromWrittenRow(row, rowNum) {
  const cells = (row || []).map(v => (typeof v === 'string' && v.charAt(0) === "'") ? v.slice(1) : v);
  return rrPersonalRecordFromRow(cells, rowNum);
}
// The record a SAVE puts in memory: the row it wrote, read as a load reads it.
// `fill` holds what the save knows that the row may leave blank (the session's
// era / maker words, a Box / Master Carton type, a temp key) — it fills ONLY a
// blank; the written row always wins, so memory equals what a reload will show.
function rrSavedRecord(writtenRow, rowNum, fill) {
  const rec = rrPersonalRecordFromWrittenRow(writtenRow, rowNum);
  Object.keys(fill || {}).forEach(k => {
    if (k === 'row') return;
    const v = rec[k];
    if (v === undefined || v === null || v === '') rec[k] = fill[k];
  });
  return rec;
}
if (typeof window !== 'undefined') {
  window.rrPersonalRecordFromRow = rrPersonalRecordFromRow;
  window.rrPersonalRowHasItem = rrPersonalRowHasItem; window.rrToIdentify = rrToIdentify; window.rrRecordMovedOut = rrRecordMovedOut; window.rrHeldRecordFromRow = rrHeldRecordFromRow;   // TRR Pro release 8
  window.rrPersonalRecordFromWrittenRow = rrPersonalRecordFromWrittenRow;
  window.rrSavedRecord = rrSavedRecord;
}

// v0.9.1947 — THE way to read one For Sale row into a listing. The loader
// used it inline; Returned (app-pages.js) needs the same thing for the row it
// just put back, so the list can show it without waiting for a reload. One
// reader, so the two can never disagree about a column.
//   -> { row, itemNum, …, inventoryId, manufacturer, _key }  (the storage key)
function rrForSaleEntryFromRow(r, rowNum) {
  r = r || [];
  // Phase 3j: coerce numeric-from-UNFORMATTED_VALUE fields to strings
  const _s = (v) => (v !== null && v !== undefined && v !== '') ? String(v) : '';
  const entry = {
    row: rowNum, itemNum: _s(r[0]), variation: _s(r[1]),
    condition: _s(r[2]), askingPrice: _s(r[3]), dateListed: _s(r[4]),
    notes: _s(r[5]), originalPrice: _s(r[6]), estWorth: _s(r[7]),
    inventoryId: _s(r[8]),
    manufacturer: _s(r[9]),   // 2026-11-03: a blank maker stays blank (was 'Lionel')
  };
  entry._key = entry.inventoryId || ('legacy-row-' + rowNum);
  return entry;
}
if (typeof window !== 'undefined') window.rrForSaleEntryFromRow = rrForSaleEntryFromRow;

// Audit finding 3 (2026-11-04, four-platform audit P0): one app load made
// ~18 separate Google reads, and Google allows 60 a minute per person across
// ALL their devices — two devices loading together ran out, and saves then
// failed ("too many requests"). Tabs that every sheet has are now read in ONE
// request (values:batchGet answers them in the order asked). If that one
// request fails for any reason — a missing tab, an error reply, a network
// drop — the tabs are read one by one exactly as before, so a failure costs
// what it always did and nothing new can go wrong.
async function _rrReadTabs(sheetId, ranges, labels) {
  const _failAll = function (why) {
    return ranges.map(function (r, i) { console.warn('[' + labels[i] + ' load failed]', why); return { values: [], _failed: true }; });
  };
  const _busy = function (m) { return /\b429\b|Quota exceeded|RESOURCE_EXHAUSTED|rate limit/i.test(String(m || '')); };
  try {
    const bg = await sheetsBatchGet(sheetId, ranges);
    const vr = (bg && !bg.error && Array.isArray(bg.valueRanges)) ? bg.valueRanges : null;
    if (vr && vr.length === ranges.length && vr.every(function (v) { return v && typeof v.range === 'string'; })) {
      // an empty tab answers { range } with no values — the same shape a single read gives
      return vr.map(function (v) { return Object.assign({ values: [] }, v); });
    }
    const _em = bg && bg.error ? (bg.error.message || bg.error.status || bg.error.code || '') : '';
    // Google is out of reads for this minute: reading tab by tab would only
    // spend more. Each tab is "not read" — what is on screen is kept, exactly
    // as when each single read failed.
    if (bg && bg.error && (bg.error.code === 429 || _busy(_em))) return _failAll('Google is busy (too many requests): ' + _em);
    console.warn('[Personal load] one-request read did not answer every tab — reading them one by one', _em);
  } catch (e) {
    if (_busy(e && e.message)) return _failAll(e && e.message);
    console.warn('[Personal load] one-request read failed — reading the tabs one by one:', e && e.message);
  }
  return Promise.all(ranges.map(function (r, i) {
    return sheetsGet(sheetId, r).catch(function (e) { console.warn('[' + labels[i] + ' load failed]', e && e.message); return { values: [], _failed: true }; });
  }));
}
if (typeof window !== 'undefined') window._rrReadTabs = _rrReadTabs;

async function _loadPersonalFromSheets(sheetId, forceOverwrite) {
  // Use temporary objects — only commit to state if fetch succeeds
  // This prevents a failed/slow fetch from wiping items that were just saved
  const newPersonal = {};
  const newSold     = {};
  const newWant     = {};
  const newIsData   = {};
  const newScienceData = {};
  const newConstructionData = {};
  const newEphemera = { catalogs:{}, paper:{}, mockups:{}, other:{} };
  const newForSale = {};
  const newMySetsData = {};
  const newUpgrade = {};   // v0.9.1946: collected, then committed by the same rule as the other lists
  const newTransferred = {};   // v0.9.2077: rows moved to another collection (kept out of every list)

  // Perf 2026-04-14 (Phase B): split into primary + secondary fetches.
  // Primary tabs (5) are needed immediately for dashboard + list pages.
  // Secondary tabs (8) are loaded after primary commits state so UI renders
  // faster. Total wait time drops from max-of-13-fetches to max-of-5.
  // Audit finding 3: the four primary tabs in ONE request (_rrReadTabs —
  // tab by tab only if that fails). Ranges unchanged.
  const [collRes, soldRes, forSaleRes, wishlistRes] = await _rrReadTabs(sheetId, [
    // v0.9.989 (unified inventory Phase 1): read range is schema-driven. The old
    // hardcoded A3:AF (32 cols) silently DROPPED the last 3 schema columns —
    // gauge, dateAdded, purchasedFrom were saved but never loaded (why the
    // Date Added column always showed "—").
    PERSONAL_TAB + '!A3:' + personalColLetter(PERSONAL_SCHEMA[PERSONAL_SCHEMA.length - 1].field),
    'Sold!A3:' + soldEndCol(),
    'For Sale!A3:J',
    rrWuDataRange(),   // addlink: the width from WISHLIST_HEADERS
  ], ['My Collection', 'Sold', 'For Sale', 'Want-Upgrade']);
  // v0.9.2058 (collections, rule 3): the collection changed while this read
  // was out — its answer is another collection's lists. Drop it.
  if (typeof rrLoadIsStale === 'function' && rrLoadIsStale(sheetId)) { console.warn('[Personal load] collection changed during the read — answer dropped'); return; }
  // v0.9.1946 (Brad's ghost No. 115, 2026-10-14): sheetsGet hands back
  // Google's reply without checking it, so an ERROR reply ({error: …}) looked
  // like an empty list. That is half of why the commits below refused to
  // believe any empty list: an empty list and a failed read looked alike.
  // An error reply is a failed read now, and is treated as one.
  [collRes, soldRes, forSaleRes, wishlistRes].forEach(function (r) {
    if (r && r.error && !r._failed) {
      console.warn('[Personal load] Google answered with an error — keeping what is on screen:', (r.error && r.error.message) || r.error);
      r._failed = true; r.values = [];
    }
  });
  // …and a real answer from Google always names the range it read — even
  // when that range is empty ({range: 'Sold!A3:V1000', majorDimension: 'ROWS'}).
  // That is how an empty list is told apart from a read that never landed.
  const _plAnswered = function (r) { return !!(r && !r._failed && !r.error && typeof r.range === 'string'); };
  // trashfolder (2026-11-29, review S3): Google answered for this sheet's
  // collection tab — it exists, so a later "not found" from Drive's file
  // question never holds it (drive.js rrNoteSheetLoaded; every read passes here).
  try { if (_plAnswered(collRes) && typeof rrNoteSheetLoaded === 'function') rrNoteSheetLoaded(sheetId); } catch (eNL) {}
  // 2026-11-02: the parts change count as this read STARTS — a part changed on
  // this device while it runs makes the read older than the list (rrPartsTake).
  const _partsGen0 = (typeof rrPartsGen === 'function') ? rrPartsGen() : null;
  // Secondary tabs fire off in parallel, NOT awaited in the main flow
  // Audit finding 3: the four set / instruction-sheet tabs (made at sign-in by
  // ensureEphemeraSheets) in ONE request. Parts Needed and Contacts stay
  // separate: a new account has neither tab yet, and one missing tab fails a
  // whole one-request read.
  const _setTabs = _rrReadTabs(sheetId,
    ['Instruction Sheets!A3:K', 'Science Sets!A3:O', 'Construction Sets!A3:O', 'My Sets!A3:O'],   // 2026-11-07: + O Manufacturer (setmaker)
    ['Instruction Sheets', 'Science Sets', 'Construction Sets', 'My Sets']);
  const _secondaryFetch = Promise.all([
    // v0.9.992 (unified inventory Phase 5): the four ephemera tabs are
    // LEGACY-renamed and their items live in My Collection now — skip the
    // fetches entirely (they only produced a failed request + console noise
    // per tab per load). Positions kept so the destructure below is unchanged.
    Promise.resolve({values:[]}),   // Catalogs — retired (unified inventory)
    Promise.resolve({values:[]}),   // Paper Items — retired (unified inventory)
    Promise.resolve({values:[]}),   // Mock-Ups — retired (unified inventory)
    Promise.resolve({values:[]}),   // the fourth section's old tab (Memorabilia; "Other Lionel" before v0.9.1843) — retired (unified inventory)
    _setTabs.then(function (a) { return a[0]; }),   // Instruction Sheets
    _setTabs.then(function (a) { return a[1]; }),   // Science Sets
    _setTabs.then(function (a) { return a[2]; }),   // Construction Sets
    _setTabs.then(function (a) { return a[3]; }),   // My Sets
    // v0.9.827 (Brad): Parts + Contacts join the offline snapshot — small
    // lists you want at a train show (part numbers, dealer phone numbers).
    sheetsGet(sheetId, 'Parts Needed!A3:M').catch((e) => { console.warn('[Parts Needed load failed]', e && e.message); return {values:[], _failed:true}; }),
    // v0.9.2058: Contacts always come from the HOME collection (shared by the business).
    // 2026-11-07 (giftfixes): the ONE range (config.js RR_CONTACTS) — this read
    // said A2:P and dropped column Q, "Preferred Vendor", on every refresh.
    sheetsGet((typeof rrHomeSheet === 'function' && rrHomeSheet()) || sheetId, 'Contacts!' + RR_CONTACTS.readRange).catch((e) => { console.warn('[Contacts load failed]', e && e.message); return {values:[], _failed:true}; }),
  ]);
  // Defaults — overwritten once the secondary promise resolves below
  let catRes={values:[]}, paperRes={values:[]}, mockRes={values:[]},
      otherRes={values:[]}, isRes={values:[]}, sciRes={values:[]},
      conRes={values:[]}, mySetsRes={values:[]};

  // My Collection (Session 155 v11: schema-driven parser)
  (collRes.values || []).forEach((r, idx) => {
    const itemNumCol = PERSONAL_FIELD_INDEX.itemNum;
    // v0.9.1617 (Brad's first beta tester: emptied his sheet, the app said
    // 1 item; added one, it said 2). The app reads from row 3, trusting
    // every sheet to carry exactly two header rows above it — but an
    // EARLY-GENERATION sheet can have a header row inside that window, and
    // the old guard here was an exact match on the MODERN spelling at the
    // MODERN column position. A different wording ('Item #') or an older
    // column order slipped past it, and the v1509 rule (no number but
    // something at the inventory-id position = a legitimate imported item)
    // then counted the stray header as an item. The sniff now catches any
    // header variant in the number cell, and — the strong signal — any row
    // where THREE OR MORE cells literally spell their own column headers.
    // No real item can do that; no migration touches anyone's sheet.
    if (_rrHeaderishRow(r)) return;
    // v0.9.1509 (found live: Brad's Scott-sheet import): 378 imported rows —
    // books, Texaco planes, anything with no catalog number — were WRITTEN to
    // the sheet but this guard made them INVISIBLE in the app (and on the For
    // Sale list). A blank number used to mean a junk row; since the importer,
    // a numberless row with an inventoryId is a legitimate item. Rows with
    // NEITHER number NOR inventoryId are still skipped as junk.
    if (!rrPersonalRowHasItem(r)) return;   // TRR Pro release 8: the rule lives in ONE place (below the row reader)
    const rowNum = idx + 3;
    const invIdCol = PERSONAL_FIELD_INDEX.inventoryId;
    const varCol = PERSONAL_FIELD_INDEX.variation;
    const _invId = r[invIdCol] || '';
    let key = _invId || `${r[itemNumCol]}|${r[varCol] || ''}|${rowNum}`;
    // Bug 14 (Session 154): a box row can carry the SAME Inventory ID as its
    // parent item — disambiguate on collision so both survive.
    //
    // v0.9.1250: disambiguate on the ITEM NUMBER, not the row number.
    // A ROW NUMBER IS A POSITION, NOT AN IDENTITY. It changes the moment
    // anything above it is deleted, and this key is cached to localStorage —
    // so a key built from a row number silently starts naming a DIFFERENT
    // item after the next deletion. That is the same bug that blanked the
    // wrong box record (v0.9.1239) and moved the wrong copy's photos, and it
    // was still armed here: it fires whenever a -BOX row carries its parent's
    // Inventory ID, which is exactly the case this branch exists for.
    // The colliding rows are a parent and its -BOX/-MBOX companion, so the
    // item number tells them apart — and keeps telling them apart forever.
    if (newPersonal[key]) {
      const _tag = String(r[itemNumCol] || '').trim().toUpperCase();
      let _alt = _tag ? key + '|' + _tag : key;
      if (!_tag || newPersonal[_alt]) {
        // Two rows sharing an Inventory ID AND an item number are genuinely
        // ambiguous — that is a problem in the sheet, not something code can
        // resolve. Keep both rows rather than dropping one, but say so: a
        // silent collision here is how a copy goes missing from the list.
        console.warn('[personal] two rows share Inventory ID "' + key +
          '" and item number "' + (_tag || '(blank)') + '" — rows ' +
          ((newPersonal[_alt] && newPersonal[_alt].row) || '?') + ' and ' + rowNum +
          '. Give one of them its own Inventory ID.');
        _alt = key + '|' + _tag + '|' + rowNum;
      }
      key = _alt;
    }
    // v0.9.1941: through THE one row reader (rrPersonalRecordFromRow, above) — the same one a save uses.
    const _rec = rrPersonalRecordFromRow(r, rowNum);
    // v0.9.2077 (TRR Pro release 6): a row MOVED to another collection is
    // never deleted — it says where it went in "Transferred To". It is kept
    // out of every list, count, report and share HERE, at THE row reader, and
    // held aside so an old label can say where the item went (scan-shelve.js).
    if (rrRecordMovedOut(_rec)) { _rec.owned = false; _rec.status = 'Transferred'; newTransferred[key] = _rec; return; }
    newPersonal[key] = _rec;
  });

  // v0.9.1198: one-time, fire-and-forget — label the new Master Key column in
  // the sheet's header row (row 2) so Brad sees what it is when he opens the
  // spreadsheet. Purely cosmetic (every read is positional); a failure just
  // retries on a later load because the flag is only set on success.
  try {
    if (!localStorage.getItem('rr_mk_header_v1') && state.personalSheetId
        && typeof personalColLetter === 'function' && typeof sheetsSetupUpdate === 'function'
        && PERSONAL_FIELD_INDEX && PERSONAL_FIELD_INDEX.masterKey !== undefined) {
      sheetsSetupUpdate(state.personalSheetId, PERSONAL_TAB + '!' + personalColLetter('masterKey') + '2', [['Master Key']])
        .then(function () { try { localStorage.setItem('rr_mk_header_v1', '1'); } catch (e) {} })
        .catch(function (e) { console.warn('[MasterKey] header label deferred:', e && e.message); });
    }
  } catch (eMk) {}

  // Sold — Session 176: each sale is its own row (a history). Key uniquely by
  // sheet row so two sales of the same item number don't collide/overwrite. Read
  // snapshot columns 10-19 so each record keeps its own details + photos.
  (soldRes.values || []).forEach((r, idx) => {
    if (!r[0] || r[0] === 'Item Number') return;
    const key = 'sold-' + (idx+3);
    const _ss = (v) => (v !== null && v !== undefined && v !== '') ? String(v) : '';
    newSold[key] = {
      row: idx+3, key: key, itemNum: _ss(r[0]), variation: _ss(r[1]),
      copy: _ss(r[2]) || '1', condition: _ss(r[3]), priceItem: _ss(r[4]),
      salePrice: _ss(r[5]), dateSold: _ss(r[6]), notes: _ss(r[7]),
      inventoryId: _ss(r[8]),
      manufacturer: _ss(r[9]),   // 2026-11-03: a blank maker stays blank (was 'Lionel')
      allOriginal: _ss(r[10]), hasBox: _ss(r[11]), boxCond: _ss(r[12]),
      photoItem: _ss(r[13]), photoBox: _ss(r[14]),
      roadName: _ss(r[15]), description: _ss(r[16]),
      userEstWorth: _ss(r[17]), datePurchased: _ss(r[18]), year: _ss(r[19]),
      soldTo: _ss(r[20]), soldAt: _ss(r[21]),   // v0.9.1944 — see SOLD_HEADERS
    };
  });

  // For Sale
  // Phase 3: key by inventoryId so per-copy disambiguation is automatic.
  // Rows without an inventoryId fall back to a synthetic legacy-row key.
  (forSaleRes.values || []).forEach((r, idx) => {
    if (!r[0] || r[0] === 'Item Number') return;
    const _row = idx + 3;
    const entry = rrForSaleEntryFromRow(r, _row);   // v0.9.1947: one reader — Returned builds its entry with it too
    // v0.9.1251 (row-identity audit, finding 8): mint the storage key ONCE and
    // carry it on the entry. It used to be recomputed later by _fsEntryKey()
    // from entry.row — but _adjustRowsAfterDelete mutates entry.row in place
    // after a deletion and never rekeys the table, so the recomputed key
    // stopped naming the entry it was built from. Remove then pointed at a
    // different listing. Two names for one thing, drifting apart on the first
    // delete; now there is one name, and it never moves.
    const key = entry.inventoryId || ('legacy-row-' + _row);
    entry._key = key;
    newForSale[key] = entry;
  });

  // Want-Upgrade List (combined tab, Session 161+)
  // New schema: A=Item#, B=Variation, C=List Type, D=Priority, E=Target Price,
  // F=Target Condition, G=Upgrading Inventory ID, H=Notes, I=Manufacturer.
  // Split rows by List Type (col C) into newWant + state.upgradeData with the
  // SAME shape the rest of the app already expects (so no downstream changes).
  (wishlistRes.values || []).forEach((r, idx) => {
    if (!r[0] || r[0] === 'Item Number') return;
    const _row = idx + 3;
    const _wu = (v) => (v !== null && v !== undefined && v !== '') ? String(v) : '';
    const listType = _wu(r[2]).toLowerCase();
    if (listType === 'upgrade') {
      // Phase 3 keying: by Upgrading Inventory ID (col G = index 6)
      const entry = {
        row: _row, itemNum: _wu(r[0]), variation: _wu(r[1]),
        priority: _wu(r[3]) || 'Medium',
        targetCondition: _wu(r[5]),
        maxPrice: _wu(r[4]),  // Target Price -> maxPrice (legacy field name)
        notes: _wu(r[7]),
        inventoryId: _wu(r[6]),  // Upgrading Inventory ID -> inventoryId (legacy)
        manufacturer: _wu(r[8]),   // 2026-11-03: a blank maker stays blank (was 'Lionel')
        listType: 'Upgrade',
      };
      // v0.9.1251: same as For Sale above — the key is minted once and carried.
      const key = entry.inventoryId || ('legacy-row-' + _row);
      entry._key = key;
      newUpgrade[key] = entry;   // v0.9.1946: committed below, with the other lists
    } else {
      // Default to Want (covers 'Want', empty, or anything unrecognized)
      const key = `${_wu(r[0])}|${_wu(r[1])}`;
      newWant[key] = {
        row: _row, itemNum: _wu(r[0]), variation: _wu(r[1]),
        priority: _wu(r[3]) || 'Medium',
        expectedPrice: _wu(r[4]),  // Target Price -> expectedPrice (legacy)
        targetCondition: _wu(r[5]),  // Brad's preference: track Target on Want too
        notes: _wu(r[7]),
        manufacturer: _wu(r[8]),   // 2026-11-03: a blank maker stays blank (was 'Lionel')
        listType: 'Want',
        // 2026-12-02 (addlink): an own item's name, and the store page it came from
        name: _wu(r[rrWuCol('Name')]),
        link: _wu(r[rrWuCol('Link')]),
        // 2026-12-03 (linknumtype): an own item's store number and type
        storeNum: _wu(r[rrWuCol('Store Item #')]),
        itemType: _wu(r[rrWuCol('Item Type')]),
        era: _wu(r[rrWuCol('Era')]),   // wantline: the catalog line it came from
      };
    }
  });

  // Session 159 Phase 2f: ALWAYS verify upgrade load completed, log + retry.
  // The Phase 2e conditional retry didn't fire — too restrictive. Now we
  // always log the initial state and retry if empty.
  console.log('[Wishlist load] initial state has', Object.keys(state.upgradeData).length, 'upgrade entries; fetch returned', (wishlistRes.values || []).length, 'rows');
  // Audit finding 3: this re-read ran on EVERY load where the person has no
  // Upgrade entries (most people) — one more read each time, for nothing.
  // It now runs only when there is something to heal: the read did not land,
  // or it landed WITH Upgrade rows and none reached the list.
  const _ugRowsRead = (wishlistRes.values || []).filter(function (r) { return r && String(r[2] == null ? '' : r[2]).toLowerCase() === 'upgrade'; }).length;
  const _ugReadLanded = _plAnswered(wishlistRes);
  setTimeout(function() {
    if (Object.keys(state.upgradeData).length > 0) return;
    if (_ugReadLanded && _ugRowsRead === 0) return;   // the sheet holds no Upgrade rows — nothing to heal
    console.log('[Upgrade self-heal] state empty after load — retrying fetch...');
    sheetsGet(sheetId, rrWuDataRange()).then(function(retryRes) {
      console.log('[Upgrade self-heal] retry returned', (retryRes.values || []).length, 'rows');
      var added = 0;
      (retryRes.values || []).forEach(function(r, idx) {
        if (!r[0] || r[0] === 'Item Number') return;
        // Phase 3j parity: coerce to String for UNFORMATTED_VALUE safety.
        var _hs = function(v) { return (v !== null && v !== undefined && v !== '') ? String(v) : ''; };
        // New schema: only pick up Upgrade rows here (self-heal is upgrade-only)
        if (_hs(r[2]).toLowerCase() !== 'upgrade') return;
        var entry = {
          row: idx+3, itemNum: _hs(r[0]), variation: _hs(r[1]),
          priority: _hs(r[3]) || 'Medium', targetCondition: _hs(r[5]),
          maxPrice: _hs(r[4]),  // Target Price column
          notes: _hs(r[7]),
          inventoryId: _hs(r[6]),  // Upgrading Inventory ID column
          manufacturer: _hs(r[8]),   // 2026-11-03: a blank maker stays blank (was 'Lionel')
          listType: 'Upgrade',
        };
        var _key = entry.inventoryId || ('legacy-row-' + (idx+3));
        state.upgradeData[_key] = entry;
        added++;
      });
      if (added > 0) {
        console.log('[Upgrade self-heal] picked up', added, 'rows on retry');
        if (typeof buildDashboard === 'function') buildDashboard();
        if (typeof renderBrowse === 'function') renderBrowse();
        var _badge = document.getElementById('nav-wishlist-count');
        if (_badge) _badge.textContent = (Object.keys(state.wantData||{}).length + Object.keys(state.upgradeData||{}).length).toLocaleString();
      }
    }).catch(function(e) { console.warn('[Upgrade self-heal failed]', e && e.message); });
  }, 1500);

  // ── PRIMARY COMMIT — commit collection/sold/forSale/want to state first
  // so the UI can render from fresh primary data while secondary (ephemera,
  // IS, science, construction, mySets) continues loading in the background.
  // v0.9.2077: a collection whose every item was moved away is truly empty —
  // Google answered, and the moved rows are on the sheet.
  if (!collRes._failed && (forceOverwrite || Object.keys(newPersonal).length > 0 || Object.keys(newTransferred).length > 0 || Object.keys(state.personalData).length === 0)) {
    // v0.9.1254 (audit finding L): personalData keys are re-minted here from
    // the CURRENT rows. window._poKeys holds key strings captured earlier and
    // is append-only, so after this rebuild an old entry can name a different
    // copy — for a legacy row with no Inventory ID the key carries its row
    // number, and a copy that moved up into that row now answers to it. The
    // detail page would then open, and act on, the wrong copy.
    //
    // Brad's own sheet is fully populated with Inventory IDs, so his keys never
    // carry a row and this cannot fire for him. It can for a tester importing
    // older data — and it costs one line to close: the index is only ever a
    // within-session shorthand, so it is rebuilt whenever its subject is.
    try { window._poKeys = []; } catch (e) {}
    state.personalData = newPersonal;
    state.transferredData = newTransferred;   // v0.9.2077
  }
  // inv-id hardening (v0.9.634): re-seed the inventory-ID watermark from the
  // freshly-loaded personal data so nextInventoryId() can never reuse a number.
  if (typeof _seedInvHwm === 'function') _seedInvHwm();
  // v0.9.2058: the lists in memory are THIS sheet's now (collections rule 3).
  try { if (typeof rrMarkDataSheet === 'function') rrMarkDataSheet(sheetId); } catch (eM) {}
  // v0.9.1946 (Brad's ghost No. 115): these three used to keep the OLD list
  // whenever the new one came back empty — a guard against a read that went
  // wrong. But Sold, For Sale and the Want list are emptied on purpose: take
  // the last sale off (Returned, or Remove this sale record) and the sheet IS
  // empty. The app kept showing the sale it had just removed, and pressing
  // Returned on that ghost said the sale could not be taken off — because it
  // was not there. A list Google says is empty is empty now; only a read that
  // failed keeps what is on screen. (My Collection keeps the old guard: it is
  // never emptied on purpose, and an empty collection is the one surprise
  // nobody can afford.)
  if (!soldRes._failed && (forceOverwrite || _plAnswered(soldRes) || Object.keys(newSold).length > 0 || Object.keys(state.soldData).length === 0)) {
    state.soldData = newSold;
  }
  if (!forSaleRes._failed && (forceOverwrite || _plAnswered(forSaleRes) || Object.keys(newForSale).length > 0 || Object.keys(state.forSaleData).length === 0)) {
    state.forSaleData = newForSale;
  }
  if (!wishlistRes._failed && (forceOverwrite || _plAnswered(wishlistRes) || Object.keys(newWant).length > 0 || Object.keys(state.wantData).length === 0)) {
    state.wantData = newWant;
  }
  // The Upgrade half of the same tab was only ever ADDED to, so an upgrade
  // taken off the sheet stayed on screen until a restart. Same rule now, and
  // the same care the background refresh above takes: an upgrade still being
  // saved (row 99999) is kept. A read that failed adds, as it always did.
  if (!wishlistRes._failed && (forceOverwrite || _plAnswered(wishlistRes))) {
    Object.keys(state.upgradeData || {}).forEach(function (k) {
      var e = state.upgradeData[k];
      if (e && e.row === 99999 && !newUpgrade[k]) newUpgrade[k] = e;
    });
    state.upgradeData = newUpgrade;
  } else {
    Object.keys(newUpgrade).forEach(function (k) { state.upgradeData[k] = newUpgrade[k]; });
  }

  // v0.9.824 (BUG-003, Brad's vanished collection): a FAILED fetch is NOT an
  // empty tab. If any primary tab failed we kept the old data above — now say
  // so and retry the whole load once after 5s (mirrors the upgrade self-heal).
  var _plFailed = [collRes, soldRes, forSaleRes, wishlistRes].some(function(r) { return r && r._failed; });
  // v0.9.1710 (press audit A2): the result of THIS load, for callers that must
  // know (forceRefreshData). _plRetryPending is not that — it can already be
  // true from an earlier failure and is cleared by a retry, not by a caller.
  window._plLastFailed = _plFailed;
  if (_plFailed && !window._plRetryPending && !window._offlineMode && navigator.onLine !== false) {
    window._plRetryPending = true;
    if (typeof showToast === 'function') showToast("Couldn't reach Google Sheets for part of your data — retrying in a few seconds…", 4500, true);
    setTimeout(function() {
      _loadPersonalFromSheets(sheetId, forceOverwrite).then(function() {
        window._plRetryPending = false;
        try { if (typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (e) {}
        try { if (typeof buildDashboard === 'function') buildDashboard(); } catch (e) {}
        try { if (typeof renderBrowse === 'function') renderBrowse(); } catch (e) {}
      }).catch(function() { window._plRetryPending = false; });
    }, 5000);
  } else if (!_plFailed) {
    window._plRetryPending = false;
  }

  // Kick off secondary parsing asynchronously — does not block function return.
  _secondaryFetch.then(async function(results) {
    if (typeof rrLoadIsStale === 'function' && rrLoadIsStale(sheetId)) return;   // v0.9.2058: another collection is open now
    const [catRes2, paperRes2, mockRes2, otherRes2, isRes2, sciRes2, conRes2, mySetsRes2, partsRes2, contactsRes2] = results;
    isRes = isRes2; catRes = catRes2; paperRes = paperRes2; mockRes = mockRes2;
    otherRes = otherRes2; sciRes = sciRes2; conRes = conRes2; mySetsRes = mySetsRes2;

    // Instruction Sheets
    const _isRows = (isRes && isRes.values) || [];
    _isRows.forEach((r, idx) => {
    if (!r[0] || r[0] === 'Sheet #' || r[0] === 'Instruction Sheets') return;
    const _rowNum = idx + 3;
    const _isInvId = String(r[6] || '');
    // v0.9.1251 (finding 14): carry the storage key on the record. Three
    // render sites used to pass `it.row` into openISDetail(), which looks up
    // state.isData[key] — and the key is the inventoryId whenever the record
    // has one, so those clicks silently did nothing. One branch had already
    // been fixed with a lookup map and a comment explaining why; the other two
    // were missed. Stamping the key here means no site has to re-derive it.
    const key = _isInvId || _rowNum;
    newIsData[key] = {
      _key: key,
      row: _rowNum, sheetNum: String(r[0]||''), linkedItem: String(r[1]||''), year: String(r[2]||''),
      condition: String(r[3]||''), notes: String(r[4]||''), photoLink: String(r[5]||''),
      inventoryId: _isInvId, groupId: String(r[7]||''), formCode: String(r[8]||''),
      pricePaid: String(r[9]||''), estValue: String(r[10]||''),
    };
  });

  // Science Sets & Construction Sets — 15-col layout (A-O) with Variation
  function _parseSetTab(res, bucket, tabTitle) {
    (res.values || []).forEach((r, idx) => {
      if (!r[0] || r[0] === 'Item Number' || r[0] === tabTitle) return;
      const _rowNum = idx + 3;
      const _stInvId = String(r[13] || '');
      const key = _stInvId || _rowNum;
      bucket[key] = {
        row: _rowNum, itemNum: String(r[0]||''), variation: String(r[1]||''), description: String(r[2]||''), year: String(r[3]||''),
        condition: String(r[4]||''), allOriginal: String(r[5]||''), hasCase: String(r[6]||''),
        caseCond: String(r[7]||''), pricePaid: String(r[8]||''), estValue: String(r[9]||''),
        photoLink: String(r[10]||''), notes: String(r[11]||''), dateAcquired: String(r[12]||''),
        inventoryId: String(r[13]||''), groupId: String(r[14]||''),
      };
    });
  }
  _parseSetTab(sciRes, newScienceData, 'Science Sets');
  _parseSetTab(conRes, newConstructionData, 'Construction Sets');

  // My Sets
  (mySetsRes.values || []).forEach((r, idx) => {
    // 2026-11-03 (PLAN_2026-11-03_OWN_SETS): a set the catalog doesn't list may
    // have no number — its name or its Inventory ID keeps the row (rows saved
    // that way were read as empty and never shown).
    if (!(r[0] || r[1] || r[13]) || r[0] === 'Set Number') return;
    const rowNum = idx + 3;
    const _msInvId = String(r[13] || '');
    const key = _msInvId || `${r[0]}|${String(r[2] || '')}|${rowNum}`;
    newMySetsData[key] = {
      row: rowNum, setNum: String(r[0]||''), setName: String(r[1]||''), year: String(r[2]||''),
      condition: String(r[3]||''), estWorth: String(r[4]||''), datePurchased: String(r[5]||''),
      groupId: String(r[6]||''), setId: String(r[7]||''), hasSetBox: String(r[8]||''),
      boxCondition: String(r[9]||''), photoLink: String(r[10]||''), notes: String(r[11]||''),
      quickEntry: r[12] === 'Yes', inventoryId: String(r[13]||''),
      manufacturer: String(r[14]||''),   // O — 2026-11-07 (setmaker): the maker saved on a set you built yourself
    };
  });

  // Ephemera tabs
  // Initialize user-defined tab buckets
  (state.userDefinedTabs||[]).forEach(t => { newEphemera[t.id] = {}; });

  function parseEphemeraRows(rows, bucket) {
    (rows || []).forEach((r, idx) => {
      if (!r[0] || r[0] === 'Item ID' || r[0] === 'Title') return;
      const key = idx + 3;
      // Detect old format (no Item ID): if r[0] looks like a title (not a system ID like 8157-PAP)
      const hasItemId = /^(\d{4}-[A-Z]+|[A-Z]{2,4}-\d{4}|[A-Z]{2,4}-\d{3}$)/.test(r[0]);
      if (hasItemId) {
        bucket[key] = {
          row: key, itemNum: String(r[0]||''), title: String(r[1]||''), description: String(r[2]||''), year: String(r[3]||''),
          manufacturer: String(r[4]||''), condition: String(r[5]||''), quantity: String(r[6]||'1'),
          pricePaid: String(r[7]||''), estValue: String(r[8]||''), photoLink: String(r[9]||''), notes: String(r[10]||''), dateAcquired: String(r[11]||''),
          paperType: String(r[12]||''), itemNumRef: String(r[13]||''),
        };
      } else {
        // Legacy row without Item ID — predates Price Paid column
        bucket[key] = {
          row: key, itemNum: '', title: String(r[0]||''), description: String(r[1]||''), year: String(r[2]||''),
          manufacturer: String(r[3]||''), condition: String(r[4]||''), quantity: String(r[5]||'1'),
          pricePaid: '', estValue: String(r[6]||''), photoLink: String(r[7]||''), notes: String(r[8]||''), dateAcquired: String(r[9]||''),
          paperType: '', itemNumRef: '',
        };
      }
    });
  }
  // Catalogs have their own column layout
  (catRes.values || []).forEach((r, idx) => {
    // Skip header rows: first cell is 'Item ID', 'Type', or 'Catalogs'
    if (!r[0] || r[0] === 'Item ID' || r[0] === 'Type' || r[0] === 'Catalogs') return;
    const key = idx + 3;
    // Columns: ItemID(0) Type(1) Year(2) HasMailer(3) Condition(4) PricePaid(5) EstValue(6) DateAcq(7) Notes(8) PhotoLink(9)
    const catType = String(r[1]||'');
    const year = String(r[2]||'');
    const title = [year, catType, 'Catalog'].filter(Boolean).join(' ');
    newEphemera.catalogs[key] = {
      row: key, itemNum: String(r[0]||''), title,
      catType, year, hasMailer: String(r[3]||'No'),
      condition: String(r[4]||''), pricePaid: String(r[5]||''), estValue: String(r[6]||''), dateAcquired: String(r[7]||''),
      notes: String(r[8]||''), photoLink: String(r[9]||''),
    };
  });
  parseEphemeraRows(paperRes.values, newEphemera.paper);
  parseEphemeraRows(otherRes.values, newEphemera.other);
  // Re-populate type filter now that ephemera data is loaded (only if already populated)
  // Session 112: guard the filter element — it can be null if the user
  // hasn't visited the Browse page yet, which caused the TypeError warning.
  // (v0.9.1711: #filter-road is gone; only #filter-type is reset here.)
  if (typeof populateFilters === 'function' && document.getElementById('filter-type') &&
      document.getElementById('filter-type').options.length > 1) {
    var _ftype = document.getElementById('filter-type');
    if (_ftype) _ftype.innerHTML = '<option value="">All Types</option>';
    populateFilters();
  }

  // User-defined tabs — load their sheet data.
  // Guard: never load standalone feature tabs (e.g. 'Parts Needed') as
  // collection/ephemera tabs, even if a stale userDefinedTabs entry exists
  // in cache before syncUserDefinedTabsFromSheet prunes it.
  // v0.9.1426: 'Barcode Map' joins them — scanner plumbing, never a collection
  // tab. Belt and braces with the canonical set in syncUserDefinedTabsFromSheet:
  // this one stops it LOADING even if a stale cached userDefinedTabs entry
  // survives, which is exactly how it kept its Show chip.
  // v0.9.1861: read from the ONE registry (config.js RR_FEATURE_TABS) — a
  // feature registers its tab where the name is born, so this guard can no
  // longer be missing one. (History: v0.9.794 Contacts; v0.9.1658 the
  // Workbench tabs leaked in as sellable phantom items; v0.9.1667 Parts Bin;
  // v0.9.1861 Deleted Rows — the fourth tab left off a hand-typed list.)
  const _RESERVED_TABS = {};
  (typeof RR_FEATURE_TABS !== 'undefined' ? RR_FEATURE_TABS : []).forEach(n => { _RESERVED_TABS[n] = 1; });
  const _utPromises = (state.userDefinedTabs||[]).filter(ut => ut && !_RESERVED_TABS[ut.label]).map(ut =>
    sheetsGet(sheetId, ut.label + '!A3:J').catch((e) => { console.warn('[Custom tab ' + ut.label + ' load failed]', e && e.message); return {values:[], _failed:true}; })
      .then(utRes => parseEphemeraRows(utRes.values, newEphemera[ut.id]))
      .catch(() => {})
  );
  await Promise.all(_utPromises);

  // Mock-ups have extra fields
  (mockRes.values || []).forEach((r, idx) => {
    if (!r[0] || r[0] === 'Item ID' || r[0] === 'Title') return;
    const key = idx + 3;
    newEphemera.mockups[key] = {
      row: key, itemNum: String(r[0]||''), title: String(r[1]||''), itemNumRef: String(r[2]||''), description: String(r[3]||''),
      year: String(r[4]||''), manufacturer: String(r[5]||''), condition: String(r[6]||''),
      productionStatus: String(r[7]||''), material: String(r[8]||''), dimensions: String(r[9]||''),
      provenance: String(r[10]||''), lionelVerified: String(r[11]||''),
      pricePaid: String(r[12]||''), estValue: String(r[13]||''),
      photoLink: String(r[14]||''), notes: String(r[15]||''), dateAcquired: String(r[16]||''),
    };
  });

    // ── Commit secondary to state ──
    // (primary tabs — personalData/soldData/forSaleData/wantData — already
    // committed earlier. This block only handles secondary/ephemera tabs.)
    // v0.9.827 (Brad): Parts + Contacts — parsed by THE parsers their pages
    // own (window._parsePartsRows / window._ctParseRows), committed only on a
    // successful fetch so a hiccup keeps the previous data (BUG-003 rule).
    // 2026-11-02 ([stated] Brad's 84631 smoke funnels): through THE taker —
    // it keeps a change made here while this read ran, and redraws an open
    // Maintenance card / Workbench that was drawn from an older copy. The
    // device copy is saved once, below, with everything else.
    if (partsRes2 && !partsRes2._failed && typeof window.rrPartsTake === 'function') {
      window.rrPartsTake(partsRes2.values, { gen: _partsGen0, save: false });
    } else if (partsRes2 && !partsRes2._failed && typeof window._parsePartsRows === 'function') {
      state.partsData = window._parsePartsRows(partsRes2.values);
      try { if (typeof _updatePartsBadge === 'function') _updatePartsBadge(); } catch (e) {}
    }
    if (contactsRes2 && !contactsRes2._failed && typeof window._ctParseRows === 'function') {
      state.contactsData = window._ctParseRows(contactsRes2.values);
      try { if (typeof rrCollHeaderPaint === 'function') rrCollHeaderPaint(); } catch (eCH) {}   // v0.9.2071: the client's name arrives with Contacts
    }
    // v0.9.824 (BUG-003): failed fetches keep the previous data.
    if (!isRes._failed) state.isData = newIsData;
    if (!sciRes._failed) state.scienceData = newScienceData;
    if (!conRes._failed) state.constructionData = newConstructionData;
    if (!(catRes._failed || paperRes._failed || mockRes._failed || otherRes._failed)) state.ephemeraData = newEphemera;
    if (!mySetsRes._failed) state.mySetsData = newMySetsData;
    _cachePersonalData();
    // Re-render dashboard now that secondary counts are in
    try { if (typeof buildDashboard === 'function') buildDashboard(); } catch(e) {}
    try { if (typeof renderBrowse === 'function') renderBrowse(); } catch(e) {}
  }).catch(function(e) { console.warn('[Secondary personal data fetch failed]', e && e.message); });
}






// ── v0.9.1599: the append drain's duplicate guard (Session 87, show mode) ──
// A train-show network can die AFTER a request reached Google — the row
// landed, the response didn't, and the outbox kept the append. Draining it
// blind would write the item twice. Collection rows carry an inventoryId,
// so a drained append is checked against the FRESHLY LOADED sheet first:
// found = already up there, drop the queued copy. Rows without a readable
// inventoryId (want/parts/other tabs) replay without the check — the worst
// case is a visible duplicate row the user deletes, never a lost save.
window._rrOfflineAppendDrain = async function () {
  try {
    if (typeof rrOutboxDrainAppends !== 'function') return;
    if (window._offlineMode || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    var invIdx = -1;
    try { invIdx = PERSONAL_SCHEMA.findIndex(function (f) { return f.field === 'inventoryId'; }); } catch (e) {}

    // ── v0.9.1607 — THE BUG THAT ATE BRAD'S ITEM ────────────────────────
    // Reported: added an item in airplane mode, Recent Additions showed it,
    // came back online — and it was GONE. Not in the sheet, not in Recent
    // Additions, its photo still sitting in the inbox.
    //
    // CAUSE, exactly here: `have` was built from state.personalData — which
    // is the app's LOCAL MIRROR, and an offline save writes the new item
    // into it immediately (that is why Recent Additions showed it). So the
    // drain asked "is this queued row already in the sheet?", found the
    // app's own local copy of the very row it was about to send, called it
    // a duplicate, and DELETED the queued write without ever sending it.
    // The item existed only in memory; the next load from the sheet erased
    // it. The guard meant to prevent a double-add caused a silent loss —
    // the one outcome this whole outbox exists to prevent.
    //
    // THE DISCRIMINATOR: a row that came FROM the sheet carries its real
    // row number. A row created by an offline save carries 0 (sheetsAppend
    // answers row-unknown offline, by design since v1600) — and 99999 is
    // the app's long-standing "row unknown" sentinel. So only a row with a
    // real sheet row number is evidence the sheet has it.
    //
    // AND THE STANDING RULE, written here because this cost a real item: a
    // visible duplicate row is something Brad can delete in ten seconds; a
    // silently dropped save is unrecoverable. When the evidence is anything
    // short of certain, SEND.
    //
    // Best evidence of all is a fresh read, so when there are queued
    // appends we re-read the sheet FIRST and judge against that.
    var queued = [];
    try {
      queued = (typeof rrOutboxList === 'function' ? rrOutboxList() : []).filter(function (e) { return e && e.kind === 'append'; });
    } catch (e) {}
    try { if (typeof rrSyncLog === 'function') rrSyncLog('drainStart', 'queuedAppends=' + queued.length + ' online=' + (navigator.onLine !== false)); } catch (eL) {}
    if (!queued.length) { try { if (window._pinStageDrainNow) window._pinStageDrainNow(); } catch (e) {} return; }
    try {
      if (typeof loadPersonalData === 'function') await loadPersonalData();
    } catch (e) { /* no fresh read — the row-number rule below still holds */ }

    // ── v0.9.1610 — THE SECOND EATER: inventory-id COLLISION ──────────
    // Brad again: saved offline, no pill, not in the sheet. The v1607 guard
    // judged by inventoryId alone — but an OFFLINE save MINTS its id from
    // whatever data the device booted with (nextInventoryId = local max+1),
    // and a stale snapshot mints an id a DIFFERENT, real item already
    // wears. Reconnect: the guard finds that id in the fresh sheet at a
    // real row, calls the queued row a duplicate of it, and deletes the
    // save. His sheet ended at row 226 with neither queued row on it.
    //
    // IDENTITY IS id + ITEM NUMBER now. Three outcomes:
    //   • same id, same itemNum, real row  → genuinely landed — drop.
    //   • same id, DIFFERENT itemNum      → collision: REMINT the queued
    //     row's id past the fresh max and SEND. (The v1607 rule again:
    //     when the evidence is short of certain, send.)
    //   • id unknown                      → send.
    var have = {};
    var _maxInv = 0;
    var _numIdx = -1;
    try { _numIdx = PERSONAL_SCHEMA.findIndex(function (f) { return f.field === 'itemNum'; }); } catch (e) {}
    try {
      Object.keys(state.personalData || {}).forEach(function (k) {
        var r = state.personalData[k];
        if (!r || r.inventoryId == null || r.inventoryId === '') return;
        var _ivN = parseInt(r.inventoryId, 10);
        if (_ivN > _maxInv) _maxInv = _ivN;          // max over EVERYTHING, mirror included
        var rowNum = parseInt(r.row, 10);
        if (!(rowNum > 0) || rowNum === 99999) return;   // local mirror — NOT proof
        have[String(r.inventoryId)] = String(r.itemNum || '');
      });
    } catch (e) {}

    // 2026-11-22 (howmany, review): a fresh id must be past every WAITING row's
    // id as well — after a reload the waiting rows are not in memory, and a
    // re-minted row could otherwise be handed the number its own sibling holds.
    try {
      queued.forEach(function (q) {
        if (q && q.args && q.args.sheetId && state.personalSheetId && String(q.args.sheetId) !== String(state.personalSheetId)) return;
        ((q && q.args && q.args.values) || []).forEach(function (r) {
          var n = parseInt(r && r[invIdx], 10);
          if (!isNaN(n) && n > _maxInv) _maxInv = n;
        });
      });
    } catch (e) {}

    var _drainP = rrOutboxDrainAppends(function (entry) {
      try {
        if (invIdx < 0) return false;
        // v0.9.2058 (collections, rule 2): a waiting row for ANOTHER collection's
        // sheet cannot be judged against this one's lists — `have` and the
        // numbers above are the open collection's. Send it exactly as queued;
        // its own sheet's duplicate guard is the number check on the way in.
        if (entry && entry.args && entry.args.sheetId && state.personalSheetId && String(entry.args.sheetId) !== String(state.personalSheetId)) return false;
        var row = entry && entry.args && entry.args.values && entry.args.values[0];
        if (!row) return false;
        var iv = row[invIdx];
        if (iv == null || iv === '') return false;   // not a collection row — replay it
        // 2026-11-22 (howmany): an add of several copies waits as ONE entry of
        // several rows (one append — at Google all of them land, or none).
        //   • EVERY row's id is in the sheet at a real row as the same item
        //     → the entry landed — drop it, never double it.
        //   • anything less → SEND, and every row whose id the sheet already
        //     holds (another device's piece) takes a fresh id first. One clash
        //     on the first row must not delete six pieces: track is exactly
        //     where "same number, another copy" is the everyday case.
        // A one-row entry never comes in here — it is judged below, as always.
        var _vs = entry.args.values;
        if (_vs.length > 1) {
          var _numOf = function (r) { return (_numIdx >= 0) ? String((r && r[_numIdx]) || '') : ''; };
          var _allLanded = _vs.every(function (r) {
            var v = r && r[invIdx];
            return v != null && v !== '' && (String(v) in have) && have[String(v)] === _numOf(r);
          });
          if (_allLanded) {
            try { console.warn('[outbox] queued add of ' + _vs.length + ' \u00d7 ' + _numOf(row) + ' is already in the sheet at real rows — dropping the duplicate'); } catch (eM1) {}
            try { if (typeof rrSyncLog === 'function') rrSyncLog('DROP-dup', _numOf(row) + ' x' + _vs.length + ' inv=' + iv); } catch (eM2) {}
            try { if (typeof showToast === 'function') showToast(_numOf(row) + ' was already in your sheet — the queued copies were dropped, not doubled.', 4000); } catch (eM3) {}
            return true;
          }
          for (var ri = 0; ri < _vs.length; ri++) {
            var rv = _vs[ri] && _vs[ri][invIdx];
            if (rv == null || rv === '' || !(String(rv) in have)) continue;
            var rf = String(++_maxInv);
            try { if (typeof rrSyncLog === 'function') rrSyncLog('REMINT', _numOf(_vs[ri]) + ' ' + rv + '->' + rf); } catch (eM4) {}
            _vs[ri][invIdx] = rf;
            try { document.dispatchEvent(new CustomEvent('rr-remint', { detail: { from: String(rv), to: rf, num: _numOf(_vs[ri]) } })); } catch (eM5) {}
          }
          return false;
        }
        if (!(String(iv) in have)) return false;     // unknown id — send
        var sheetNum = have[String(iv)];
        var queuedNum = (_numIdx >= 0) ? String(row[_numIdx] || '') : '';
        if (sheetNum === queuedNum) {
          // A drop is a deletion. Never let one happen silently again.
          try { console.warn('[outbox] queued add ' + queuedNum + ' (inv ' + iv + ') is already in the sheet at a real row — dropping the duplicate'); } catch (e2) {}
          try { if (typeof rrSyncLog === 'function') rrSyncLog('DROP-dup', queuedNum + ' inv=' + iv); } catch (e5) {}
          try { if (typeof showToast === 'function') showToast(queuedNum + ' was already in your sheet — the queued copy was dropped, not doubled.', 4000); } catch (e3) {}
          return true;
        }
        // COLLISION: the sheet's row with this id is a DIFFERENT item.
        var fresh = String(++_maxInv);
        try { console.warn('[outbox] inventory id ' + iv + ' belongs to ' + sheetNum + ' in the sheet — reminting queued ' + queuedNum + ' as inv ' + fresh + ' and sending'); } catch (e4) {}
        try { if (typeof rrSyncLog === 'function') rrSyncLog('REMINT', queuedNum + ' ' + iv + '->' + fresh); } catch (e6) {}
        row[invIdx] = fresh;
        // 2026-11-08 (setfix, review finding 1): say so — a set walk in progress
        // follows its piece to the fresh id (wizard-save.js 'rr-remint').
        try { document.dispatchEvent(new CustomEvent('rr-remint', { detail: { from: String(iv), to: fresh, num: queuedNum } })); } catch (e7) {}
        return false;                                 // send, with the fresh id
      } catch (e) { return false; }
    });
    if (_drainP && _drainP.then) {
      _drainP.then(function (r) {
        if (!r || !r.sent) { try { if (window._pinStageDrainNow) window._pinStageDrainNow(); } catch (e) {} return; }
        // v0.9.1600 (show mode 2): rows just landed — refresh personal data
        // so the paired-photo drain can find them (row numbers + ids), then
        // kick it. Fire-and-forget; every step tolerates being early.
        Promise.resolve(typeof loadPersonalData === 'function' ? loadPersonalData() : null)
          .then(function () {
            try { if (typeof buildPartnerMap === 'function') buildPartnerMap(); } catch (e) {}
            // v0.9.1607: the rows are real now — repaint, or Recent Additions
            // keeps showing the pre-drain picture.
            try { if (typeof buildApp === 'function') buildApp(); } catch (e) {}
            try { if (window._pinStageDrainNow) window._pinStageDrainNow(); } catch (e) {}
            // v0.9.1602: rows are in the sheet AND freshly loaded — pending
            // photo-filing notes can find their rows and real row numbers.
            try { if (typeof window._pinFlushPendingNow === 'function') window._pinFlushPendingNow(); } catch (e) {}
          })
          .catch(function () { try { if (window._pinStageDrainNow) window._pinStageDrainNow(); } catch (e) {} });
      }).catch(function () {});
    }
  } catch (e) {}
};
