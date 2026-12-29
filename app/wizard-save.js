// ═══════════════════════════════════════════════════════════════
// wizard-save.js — Wizard save functions
//
// Extracted from wizard.js in Session 110 (App Split Round 1, Chunk 9 — final).
// Loaded AFTER wizard.js in index.html. All functions are called
// either from the wizard's Save button via wizardNext/_wizardNextCore
// or from inline handlers in set/ephemera flows.
//
// Includes 12 functions:
//   - generateEphemeraItemNum / generatePaperItemNum — system item # generators
//   - _quickEntrySaveSet — batch save for Quick Entry on a set
//   - launchSetItemWizard — hop into collection wizard for one item in a set
//   - saveSet / saveInstructionSheet / _saveCatalogFromPaper —
//     category-specific saves
//   - saveEphemeraItem — generic ephemera save (catalog/paper/mockup/other/user-defined)
//   - savePhotoOnlyUpdate — updates only the photo fields of an existing item
//   - _saveManualEntry — manual-entry flow (non-Lionel items)
//   - _saveScienceConstructionItem — science/construction sets
//   - saveWizardItem — the main collection-save function (the big one)
// ═══════════════════════════════════════════════════════════════

// Session 115: tiny stamp used by every save handler. Lets the Dashboard's
// Recent Additions card sort cross-type adds by "when saved this session"
// — row numbers aren't comparable across tabs (Catalogs!A5 isn't "older"
// than My Collection!A800), and user-entered dates are often blank at
// save time. This timestamp survives just this session in memory; on
// reload the card falls back to user dates / row order.

// ── _resolveSaveEra (Session 117) ─────────────────────────────────────
// Returns a real era id (never 'all', never empty) for stamping the Era
// column on rows we save to the personal sheet. Resolution order:
//   1. wizard.data._era (if set and not 'all')
//   2. wizard.matchedItem._era (if available and not 'all')
//   3. localStorage 'rr_default_era' (user-saved era preference)
//   4. _currentEra (if a real era — never 'all')
//   5. 'pw' fallback
// Bug context: in All Collection mode (_currentEra === 'all'), the
// previous inline `_currentEra || 'pw'` could stamp the literal 'all'
// onto rows when wizard.data._era hadn't been set, breaking era
// filters and dashboard counts. This helper is the single guard.
// v0.9.1514 (Phase 2, Session 81): whatever user fields are ENABLED ride
// along on every collection save. ONE reader (RR_USER_FIELDS in config.js),
// so the wizard cannot save a field the detail page will not show — that is
// Brad's parity rule expressed as code rather than as discipline.
// 2026-11-29 (roadnames): the one exception is a value Duplicate copied from an
// existing item (d._dupKeep, below) — kept even when its switch is off, so the
// copy never loses what the original has.
// 2026-12-28 (ownwords): Duplicate carries the words he changed AND their mark — only while
// the add is still on the entry they were written for (another number picked = the catalog's).
function rrDupOwnFields(d, row) {
  var o = d && d._dupOwn;
  if (!o || !row || String(o._key || '') !== String(rrMasterKeyOf(row) || '')) return {};
  var out = { changedFields: o.changedFields };
  Object.keys(RR_OWN_FIELDS).forEach(function (k) { if (o[k]) out[k] = o[k]; });
  return out;
}
// A tender / unit is born wearing its engine's road name: 'Road Name' when the engine's is a changed one.
function rrOwnLeadMark(row) {
  var said = String((row && row[PERSONAL_FIELD_INDEX.changedFields]) || '').split(',').map(function (w) { return w.trim(); });
  return said.indexOf(RR_OWN_FIELDS.roadName) >= 0 ? RR_OWN_FIELDS.roadName : undefined;
}
function _rrUserFieldValues(d) {
  var out = {};
  try {
    (typeof rrEnabledUserFields === 'function' ? rrEnabledUserFields() : []).forEach(function (f) {
      var v = d && d[f.key];
      if (v !== undefined && v !== null && String(v).trim() !== '') out[f.key] = String(v).trim();
    });
    // 2026-11-29 (roadnames — Duplicate, review): a value copied from an existing
    // item (Sub Type, Location Detail) is kept even when its switch is off — the
    // copy must not lose what the original has. Only fields the app defines, only
    // the ones Duplicate named (app-collection.js rrDuplicateData → d._dupKeep).
    if (d && Array.isArray(d._dupKeep)) {
      var _known = {};
      (window.RR_USER_FIELDS || []).forEach(function (f) { if (f && f.key) _known[f.key] = 1; });
      d._dupKeep.forEach(function (k) {
        var v = d[k];
        if (_known[k] && out[k] === undefined && v != null && String(v).trim() !== '') out[k] = String(v).trim();
      });
    }
  } catch (e) {}
  return out;
}

function _resolveSaveEra() {
  function _isReal(e) { return !!e && e !== 'all'; }
  try {
    if (typeof wizard !== 'undefined' && wizard && wizard.data) {
      // 2026-11-15 (prewarsets): a catalog set's pieces are saved under the set's own era
      // 2026-11-15 (unknownnum): no catalog row → "Manual", never the era of the view that was open
      if (_rrAddNoRowItem(wizard.data)) return 'Manual';
      var _rs = wizard.data._resolvedSet;
      if (_rs && !wizard.data._ownSet && _rs._era && typeof rrSetEra === 'function' && _isReal(rrSetEra(_rs))) return rrSetEra(_rs);
      if (_isReal(wizard.data._era)) return wizard.data._era;
      if (wizard.matchedItem && _isReal(wizard.matchedItem._era)) return wizard.matchedItem._era;
    }
  } catch(e) {}
  try {
    var pref = localStorage.getItem('rr_default_era');
    if (_isReal(pref)) return pref;
  } catch(e) {}
  if (typeof _currentEra !== 'undefined' && _isReal(_currentEra)) return _currentEra;
  return 'pw';
}

// v0.9.2025 — the maker a save writes. "Add a Piece to Group" carries the
// copy's own maker (wizard.data._manufacturer) so an MTH engine's box is saved
// as MTH.
// 2026-11-03 (PLAN_2026-11-03_NO_QUIET_MAKER): every other add takes its own
// catalog row's maker, else the maker the collector chose, else '' — through
// rrMakerOf (app.js), the one rule. It used to fall back to the era on screen,
// which answered 'Lionel' for an add with no catalog row (Mike's MTH Hudson).
// The maker the collector CHOSE during this add, most direct first: Add a
// Piece's copy, the "Who made this item?" step (and a hand-added item's maker
// step — the same field), a maker typed with the number, the Add screen's
// maker filter. The step's answer outranks the filter: a sticky Lionel filter
// must never overrule the MTH the collector just tapped.
function _rrAddChosenMaker(d) {
  try {
    d = d || ((typeof wizard !== 'undefined' && wizard) ? wizard.data : null) || {};
    return String(d._manufacturer || d.manualManufacturer || d._typedSearchMfr || d._searchFilterManufacturer || '').trim();
  } catch (e) { return ''; }
}
// 2026-11-03 (PLAN_2026-11-03_NO_QUIET_MAKER, change 2): does this collection
// add need the "Who made this item?" step (wizard-steps.js, id addMaker)?
// Yes when the item has NO catalog row and the collector has not named a maker
// for THIS item (Add a Piece's copy, a maker typed with the number, or the
// step itself). The Add screen's sticky maker filter does not count as naming
// it — it only pre-selects the step's answer, on screen, for one tap.
// Once asked, the step stays in the flow (so Back returns to it) for as long
// as there is still no catalog row. An add WITH a row never sees it.
// ── 2026-11-15 (unknownnum) — A NUMBER THE CATALOG DOES NOT KNOW IS NEVER SAVED BLIND
// Problem report #34: Pre-War sets typed into the item box were saved with NO
// TYPE and as "Lionel Postwar" (the era of the view that was open), so they
// never reached the collector's set list. [stated] Brad 2026-11-03 "we dont
// need to quielty fill anything"; 2026-11-15 13:21 CT "yes on what is it".
// The maker was already asked (addMaker, below). Now the same add also asks
// WHAT THE ITEM IS (the addType step, the hand-entry type buttons) and is
// saved under era "Manual" — the app's word for "no catalog row; never look
// this number up in somebody's catalog".
// THE one test: an item add to My Collection that holds a number and NO
// catalog row. `soft` = for wording only (does not wait for the catalog).
function _rrAddNoRowItem(d, soft) {
  try {
    d = d || ((typeof wizard !== 'undefined' && wizard) ? wizard.data : null) || {};
    if (typeof wizard === 'undefined' || !wizard || wizard.tab !== 'collection') return false;
    if (d._manualEntry || d._setMode || d._ownSet || d._updatePdKey || d.boxOnly || d._fillItemMode || d._completingQuickEntry) return false;
    if (!String(d.itemNum || '').trim()) return false;
    if (!soft && typeof _catalogReady === 'function' && !_catalogReady()) return false;   // the catalog is not in yet: nothing is known about the number
    if ((typeof _wizAddRow === 'function') ? _wizAddRow() : wizard.matchedItem) return false;
    return true;
  } catch (e) { return false; }
}
// The type the collector chose on the addType step, for the save ('' = none).
function _rrAddChosenType(d) {
  d = d || ((typeof wizard !== 'undefined' && wizard) ? wizard.data : null) || {};
  return _rrAddNoRowItem(d) ? String(d.manualItemType || '').trim() : '';
}
if (typeof window !== 'undefined') { window._rrAddNoRowItem = _rrAddNoRowItem; window._rrAddChosenType = _rrAddChosenType; }

// ── 2026-11-22 (howmany) — "HOW MANY?" FOR TRACK AND SWITCHES ──────────────
// Brad's rule (config.js RR_HOW_MANY): 6 means SIX ROWS, identical except the
// Inventory ID; the price is each; asked only for track and switches.
// THREE functions own it — the Purchase & Value screen, the review screen and
// the save all ask these and nothing else:
//   rrHowManyOffered(d)  is this add asked "How many?" at all
//   rrHowManyCount(d)    the number the save acts on (1 = today's save, exactly)
//   rrHowManyCopies(...) the extra rows, made from the row the save built
// The count is kept in ONE place: wizard.data._howMany (an underscore key, so
// the review screen never lists it as an editable row).
// Offered ONLY to a plain new add of one piece to My Collection: not a set
// walk, a pair, an edit, a quick-entry fill, a box on its own, a photo-inbox
// add, an add that is also listed for sale, or a piece added into a group.
function rrHowManyOffered(d) {
  try {
    d = d || ((typeof wizard !== 'undefined' && wizard) ? wizard.data : null) || {};
    if (typeof RR_HOW_MANY === 'undefined' || typeof wizard === 'undefined' || !wizard || wizard.tab !== 'collection') return false;
    if (d._manualEntry || d._setMode || d._ownSet || d._updatePdKey || d.boxOnly || d._fillItemMode || d._completingQuickEntry) return false;
    if (d._fromInbox || d._alsoListForSale || d._photoOnly || d._existingInventoryId || d._existingGroupId) return false;
    if (d._addToGroupInv || d._addToGroupKey || d._addToGroupGid) return false;
    if ((d.tenderMatch && d.tenderMatch !== 'none') || d.setMatch === 'set-now' || d.setMatch === 'link') return false;
    var row = (typeof _wizAddRow === 'function') ? _wizAddRow() : wizard.matchedItem;
    var typed = row ? '' : _rrAddChosenType(d);
    var src = row || (typed ? { itemType: typed } : null);
    if (!src || typeof getTypeBucket !== 'function') return false;
    var bucket = getTypeBucket(src);
    if (bucket === RR_HOW_MANY.bucket) return true;
    // 2026-11-26 (menardscars): …or a car / engine of a listed maker (rrHowManyCarRow)
    return rrHowManyCarRow(row, bucket);
  } catch (e) { return false; }
}
// 2026-11-26 (menardscars): is this CATALOG row a car or engine of a maker on
// RR_HOW_MANY.carMakers? A bucket that runs on the track (rrBucketOnTrack, the
// one answer in type-groups.js), never a Set, never Track itself; the maker is
// the row's own (rrMakerOf — THE maker rule, app.js). No catalog row = no.
function rrHowManyCarRow(row, bucket) {
  try {
    if (!row || typeof row !== 'object' || typeof RR_HOW_MANY === 'undefined') return false;
    var makers = RR_HOW_MANY.carMakers || [];
    if (!makers.length || typeof rrMakerOf !== 'function') return false;
    if (bucket == null) bucket = (typeof getTypeBucket === 'function') ? getTypeBucket(row) : '';
    if (!bucket || bucket === RR_HOW_MANY.bucket || bucket === 'Set') return false;
    if (typeof rrBucketOnTrack !== 'function' || !rrBucketOnTrack(bucket)) return false;
    var m = String(rrMakerOf({ row: row }) || '').trim().toLowerCase();
    return !!m && makers.some(function (x) { return String(x).trim().toLowerCase() === m; });
  } catch (e) { return false; }
}
// Does this add get the "Number on the car" lines? Only a How-many add of a
// listed maker's car — track and switches never do.
function rrCarNumbersOffered(d) {
  try {
    d = d || ((typeof wizard !== 'undefined' && wizard) ? wizard.data : null) || {};
    if (!rrHowManyOffered(d)) return false;
    var row = (typeof _wizAddRow === 'function') ? _wizAddRow() : wizard.matchedItem;
    return rrHowManyCarRow(row);
  } catch (e) { return false; }
}
// The car numbers the save acts on: exactly rrHowManyCount(d) entries, each
// the typed number trimmed ('' when the line was left blank or the add has no
// car lines). Kept in ONE place: wizard.data._carNums (an underscore key).
function rrCarNumbers(d) {
  d = d || ((typeof wizard !== 'undefined' && wizard) ? wizard.data : null) || {};
  var n = rrHowManyCount(d), out = [];
  var on = rrCarNumbersOffered(d);
  var src = (on && Array.isArray(d._carNums)) ? d._carNums : [];
  for (var i = 0; i < n; i++) out.push(on ? String(src[i] == null ? '' : src[i]).trim().replace(/^#\s*/, '') : '');
  return out;
}
// What a typed number counts as: a whole number from 1 to the cap, else 1.
function rrHowManyClamp(v) {
  var max = (typeof RR_HOW_MANY !== 'undefined' && RR_HOW_MANY.max) || 1;
  var n = parseInt(String(v == null ? '' : v).trim(), 10);
  if (isNaN(n) || n < 1) return 1;
  return n > max ? max : n;
}
function rrHowManyCount(d) {
  d = d || ((typeof wizard !== 'undefined' && wizard) ? wizard.data : null) || {};
  return rrHowManyOffered(d) ? rrHowManyClamp(d._howMany) : 1;
}
// The EXTRA rows for a count of n: n - 1 copies of the row the save built.
// Every cell is the first row's, except:
//   · the Inventory ID — its own, handed out here, all before anything is written;
//   · the two photo links — blank. A copy's pictures live in a Drive folder named
//     for its Inventory ID, and selling a copy moves THAT folder to Sold
//     (drive.js driveMoveToSold); six rows on one folder would send the other
//     five rows' link to Sold with it. The pictures stay with the first.
//   · the Group ID — a copy that has its box gets a group of its own
//     (opts.ownGroup); otherwise none (a link to a box you already had is the
//     first row's alone).
//   · the Road Number — 2026-11-26 (menardscars): when opts.roadNumbers is given
//     (a listed maker's cars, rrCarNumbersOffered), copy i takes opts.roadNumbers[i]
//     — ITS OWN car number, never the first car's.
function rrHowManyCopies(row, n, opts) {
  opts = opts || {};
  var out = [];
  n = parseInt(n, 10) || 1;
  if (!Array.isArray(row) || n <= 1) return out;
  var F = PERSONAL_FIELD_INDEX;
  var ts = Date.now();
  for (var i = 1; i < n; i++) {
    var c = row.slice();
    c[F.inventoryId] = nextInventoryId();
    c[F.photoItem] = '';
    c[F.photoBox] = '';
    c[F.groupId] = opts.ownGroup ? ('GRP-' + (opts.lead || '') + '-' + (ts + i)) : '';
    if (Array.isArray(opts.roadNumbers) && F.roadNumber !== undefined) {
      // kept as TEXT, the way buildPersonalRow writes the first car's ("06302" stays 06302)
      var _rn = String(opts.roadNumbers[i] == null ? '' : opts.roadNumbers[i]);
      c[F.roadNumber] = (_rn && _rn.charAt(0) !== "'") ? "'" + _rn : _rn;
    }
    out.push(c);
  }
  return out;
}
if (typeof window !== 'undefined') {
  window.rrHowManyOffered = rrHowManyOffered; window.rrHowManyClamp = rrHowManyClamp;
  window.rrHowManyCount = rrHowManyCount; window.rrHowManyCopies = rrHowManyCopies;
  window.rrHowManyCarRow = rrHowManyCarRow; window.rrCarNumbersOffered = rrCarNumbersOffered; window.rrCarNumbers = rrCarNumbers;
}

function _rrAddNeedsMaker(d) {
  try {
    d = d || ((typeof wizard !== 'undefined' && wizard) ? wizard.data : null) || {};
    if (d._manualEntry || d._setMode || d._updatePdKey || d.boxOnly || d._fillItemMode || d._completingQuickEntry) return false;
    if (!String(d.itemNum || '').trim()) return false;
    if ((typeof _wizAddRow === 'function') ? _wizAddRow() : ((typeof wizard !== 'undefined' && wizard) ? wizard.matchedItem : null)) return false;
    if (d._askedAddMaker) return true;
    if (String(d._manufacturer || d._typedSearchMfr || d.manualManufacturer || '').trim()) return false;
    d._askedAddMaker = true;
    var f = String(d._searchFilterManufacturer || '').trim();
    if (f && !d.manualManufacturer) d.manualManufacturer = f;   // shown pre-selected on the step
    return true;
  } catch (e) { return false; }
}
// ── 2026-11-03 — YOUR OWN SET, finished (PLAN_2026-11-03_OWN_SETS) ───────────
// v0.9.2105 added the "My set isn't listed" form (d._ownSet, _ownSetName /
// _ownSetNum / _ownSetYear / _ownSetMaker). These are the rest of the plan:
// a piece of an own set takes only a row from the SET'S maker, and the set's
// details ride through the pieces in Full Entry (they were lost there, so the
// My Sets row saved with no name, number or own-set mark).
function rrIsOwnSetAdd(d) {
  d = d || ((typeof wizard !== 'undefined' && wizard) ? wizard.data : null) || {};
  return !d._resolvedSet && d._ownSet === true;
}
// A piece of an own set: its catalog row FROM THE SET'S MAKER, or null — never
// another maker's row that happens to share the number. "Other / Unknown"
// can be checked against nothing, so no row is taken at all.
function rrOwnSetRow(itemNum, maker) {
  var m = String(maker || '').trim();
  if (!itemNum || !m || typeof findMaster !== 'function') return null;
  var known = (typeof rrMakerKey === 'function') ? rrMakerKey(m) : '';
  if (!known && typeof RR_MAKER_LINE_WORDS !== 'undefined' && RR_MAKER_LINE_WORDS.test(m)) return null;
  var r = null;
  try { r = findMaster(itemNum, '', { manufacturer: m }); } catch (e) { r = null; }
  if (!r) return null;
  var rb = '';
  try { rb = (typeof rrMakerOf === 'function') ? rrMakerOf({ row: r }) : ''; } catch (e2) { rb = ''; }
  if (!rb) return null;
  var same = (typeof rrMakerSame === 'function') ? rrMakerSame(rb, m) : (rb.toLowerCase() === m.toLowerCase());
  return same ? r : null;
}
if (typeof window !== 'undefined') { window.rrIsOwnSetAdd = rrIsOwnSetAdd; window.rrOwnSetRow = rrOwnSetRow; }

function _resolveSaveMfr() {
  try {
    if (typeof wizard !== 'undefined' && wizard && wizard.data) {
      var m = String(wizard.data._manufacturer || '').trim();
      if (m) return m;
    }
  } catch (e) {}
  var row = (typeof _wizAddRow === 'function') ? _wizAddRow() : ((typeof wizard !== 'undefined' && wizard && wizard.matchedItem) || null);
  return rrMakerOf({ row: row, chosen: _rrAddChosenMaker() });
}
if (typeof window !== 'undefined') { window._rrAddChosenMaker = _rrAddChosenMaker; window._rrAddNeedsMaker = _rrAddNeedsMaker; window._resolveSaveMfr = _resolveSaveMfr; }

// v0.9.2025 — "Add a Piece to Group" (app-collection.js rrAddPieceStart) aims
// a Box / Master Carton / Instruction Sheet at ONE copy. At save time that copy
// is found again by its inventory ID (a state key can change when the
// collection reloads) and must still carry the number being saved — if the
// person typed a different number on the way, the aim is dropped and the flow
// behaves exactly as a plain Add. -> { key, pd } or null.
function _rrAddPieceTarget(d, num) {
  if (!d || !d._addPieceKey) return null;
  var all = (typeof state !== 'undefined' && state.personalData) || {};
  var key = d._addPieceKey;
  var inv = String(d._addPieceInv || '');
  if (inv) {
    key = null;
    var ks = Object.keys(all);
    for (var i = 0; i < ks.length; i++) {
      var p = all[ks[i]];
      if (p && p.owned && String(p.inventoryId || '') === inv) { key = ks[i]; break; }
    }
  }
  var pd = key ? all[key] : null;
  var same = function (a, b) { return String(a || '').trim().toUpperCase() === String(b || '').trim().toUpperCase(); };
  if (pd && pd.owned && same(pd.itemNum, num) && same(pd.itemNum, d._addPieceNum)) {
    d._groupingLinkChoices = {}; d._groupingLinkChoices[key] = true;
    return { key: key, pd: pd };
  }
  delete d._addPieceKey; delete d._manufacturer; delete d._era;
  d._groupingLinkChoices = {};
  return null;
}

// v0.9.2025 — after an aimed piece saves, the item page it was started from
// repaints through THE detail repaint (rrDetailRepaint — by the copy's
// inventory ID, never a remembered list position).
function _rrAddPieceRepaint(d) {
  try {
    if (!d || !d._addPieceKey || typeof rrDetailRepaint !== 'function') return;
    var pg = document.getElementById('page-itemdetail');
    if (!pg || !/\bactive\b/.test(pg.className || '')) return;
    rrDetailRepaint(0, d._addPieceInv || '');
  } catch (e) {}
}

// v0.9.2025 — THE group a new piece joins: the copy's own group, or (when the
// copy is in none yet) a new one written onto the copy too, identity-checked.
// Used by the Box Only save and the Instruction Sheet save, so a piece and its
// item can never end up holding different group IDs.
function rrGroupIdForCopy(existingItem, rawNum) {
  if (!existingItem) return '';
  if (existingItem.groupId) return existingItem.groupId;
  var gid = 'GRP-' + String(rawNum || existingItem.itemNum || '').replace(/[^A-Za-z0-9-]/g, '-') + '-' + Date.now();
  existingItem.groupId = gid;
  var existingInvId = existingItem.inventoryId || nextInventoryId();
  if (!existingItem.inventoryId) existingItem.inventoryId = existingInvId;
  // Audit NEW #1 fix: schema-derived columns (hardcoded U,V once corrupted
  // matchedTo + setId). v0.9.1323: identity-checked — a moved row must never
  // get a stranger's IDs. invId is '' on purpose: the row may predate ids
  // (that is why it is being backfilled), so the item NUMBER is the check. A
  // refused backfill is harmless: state carries the ids, and the next
  // full-row save writes them.
  if (existingItem.row && existingItem.row !== 99999) {
    var _invCol = personalColLetter('inventoryId');
    var _grpCol = personalColLetter('groupId');
    rrVerifiedRowUpdate(state.personalSheetId, PERSONAL_TAB, existingItem.row,
      PERSONAL_TAB + '!' + _invCol + existingItem.row + ':' + _invCol + existingItem.row,
      [[existingInvId]], { num: existingItem.itemNum || '', invId: '' }, 'collection')
      .catch(function (e) { console.warn('Inventory ID backfill:', e); });
    rrVerifiedRowUpdate(state.personalSheetId, PERSONAL_TAB, existingItem.row,
      PERSONAL_TAB + '!' + _grpCol + existingItem.row + ':' + _grpCol + existingItem.row,
      [[gid]], { num: existingItem.itemNum || '', invId: '' }, 'collection')
      .catch(function (e) { console.warn('Group ID backfill:', e); });
  }
  return gid;
}

// v0.9.2029 — "Add Another Item" (app-collection.js rrAddPieceStart kind
// 'item'): the Add steps carry the copy they were started from by inventory ID
// (d._addToGroupInv; a row older than inventory IDs by its key AND number).
// The item saved joins that copy's group — rrGroupIdForCopy, the same one-place
// rule the Box / Sheet pieces use, so an ungrouped copy gets the new group too.
// Minted once per add (d._addToGroupGid), so every member of a set added this
// way lands in the same group.
function _rrAddToGroupCopy(d) {
  if (!d || !(d._addToGroupInv || d._addToGroupKey)) return null;
  var all = (typeof state !== 'undefined' && state.personalData) || {};
  var inv = String(d._addToGroupInv || '');
  if (inv) {
    var ks = Object.keys(all);
    for (var i = 0; i < ks.length; i++) {
      var p = all[ks[i]];
      if (p && p.owned && String(p.inventoryId || '') === inv) return p;
    }
    return null;
  }
  var q = all[d._addToGroupKey];
  var same = String((q && q.itemNum) || '').trim().toUpperCase() === String(d._addToGroupNum || '').trim().toUpperCase();
  return (q && q.owned && same) ? q : null;
}
function rrAddToGroupId(d) {
  if (!d) return '';
  if (d._addToGroupGid) return d._addToGroupGid;
  var copy = _rrAddToGroupCopy(d);
  if (!copy) return '';
  d._addToGroupGid = rrGroupIdForCopy(copy, copy.itemNum);
  return d._addToGroupGid;
}
// Back on the item page it was started from, the new item shows in the group.
function _rrAddToGroupRepaint(d) {
  try {
    if (!d || !(d._addToGroupInv || d._addToGroupKey) || typeof rrDetailRepaint !== 'function') return;
    var pg = document.getElementById('page-itemdetail');
    if (!pg || !/\bactive\b/.test(pg.className || '')) return;
    rrDetailRepaint(0, d._addToGroupInv || '');
  } catch (e) {}
}

// ══ 2026-11-03 — AN ITEM ALREADY OWNED JOINS A GROUP / SET ═════════════════
// PLAN_2026-11-03_GROUP_EXISTING.md (Lars Brown: "Is it possible to group
// items after already entered or do I need to start over?"). Until now a
// Group ID was written only while a piece was being ADDED — nothing could put
// an item that already existed into a set. This is THE one place that does:
// the item page's "A Piece I Already Own", the set page's button, and the set
// walk's "use the one I have" all come here.
//
//   rrLinkOwnedToGroup(copyKey, targetGid, { target }) -> { ok, moved, sheets, reason }
//
// What it writes: the Group ID cell of the copy's row — and of every row in
// the copy's present group (an engine brings its box, carton and instruction
// sheet; they are never split from it). Each write is the identity-checked
// rrVerifiedRowUpdate (number + inventory ID), never a blind cell write. Every
// row is checked BEFORE the first write, so a group is moved whole or not at
// all. State follows the sheet (never the other way round), the cache is
// refreshed, and the caller repaints.
//
// Refused, with the reason said (RR_LINK_OWNED.stamp, config.js):
//   · the copy is in ANOTHER set (SET- / OWN- group) — never moved out of a
//     set quietly; the collector removes it there first
//   · the copy is not on the sheet yet (no row) — refresh and try again
//   · a second call while one is still writing (busy guard)
// Nothing here reads a list position: the copy is its state key / inventory ID.
function rrSetLabelOfGroup(gid) {
  gid = String(gid || '');
  if (!gid) return '';
  var hit = null;
  try {
    Object.keys(state.mySetsData || {}).some(function (k) {
      var s = state.mySetsData[k];
      if (s && String(s.groupId || '') === gid) { hit = s; return true; }
      return false;
    });
  } catch (e) {}
  if (hit) return hit.setNum ? ('Set ' + hit.setNum) : (hit.setName || 'another set');
  return /^(SET|OWN)-/i.test(gid) ? 'another set' : 'another group';
}
function _rrLinkSay(key, pd, extra) {
  var W = (typeof RR_LINK_OWNED !== 'undefined' && RR_LINK_OWNED.stamp) ? RR_LINK_OWNED.stamp : {};
  var t = String(W[key] || '');
  if (!t) return;
  t = t.replace('{num}', String((pd && pd.itemNum) || ''))
       .replace('{target}', String((extra && extra.target) || W.target || 'this group'))
       .replace('{set}', String((extra && extra.set) || ''))
       .replace('{n}', String((extra && extra.n) || ''));
  if (typeof showToast === 'function') showToast(t, 4500, key !== 'done' && key !== 'doneMany');
}
// The instruction-sheet tab and its Group ID column come from the sheet's own
// config (NON_ITEM_DETAIL_CONFIG, bucket isData) — not typed here a second time.
function _rrIsSheetCols() {
  try {
    var cfgs = (typeof NON_ITEM_DETAIL_CONFIG !== 'undefined') ? NON_ITEM_DETAIL_CONFIG : (window.NON_ITEM_DETAIL_CONFIG || {});
    var keys = Object.keys(cfgs);
    for (var i = 0; i < keys.length; i++) {
      var c = cfgs[keys[i]];
      if (!c || c.bucketPath !== 'isData' || !c.sheetTab || !c.rowSchema) continue;
      var g = c.rowSchema.find(function (r) { return r && r.key === 'groupId'; });
      if (g && g.col) return { tab: c.sheetTab, col: g.col };
    }
  } catch (e) {}
  return null;
}
async function rrLinkOwnedToGroup(copyKey, targetGid, opts) {
  var target = (opts && opts.target) || '';
  var all = (typeof state !== 'undefined' && state.personalData) || {};
  var pd = all[copyKey];
  targetGid = String(targetGid || '').trim();
  if (!pd || !pd.owned) { _rrLinkSay('gone', pd); return { ok: false, reason: 'gone', moved: [] }; }
  if (!targetGid) { _rrLinkSay('refused', pd); return { ok: false, reason: 'noTarget', moved: [] }; }
  var cur = String(pd.groupId || '').trim();
  if (cur === targetGid) { _rrLinkSay('already', pd, { target: target }); return { ok: true, already: true, moved: [] }; }
  if (cur && /^(SET|OWN)-/i.test(cur)) {
    _rrLinkSay('inSet', pd, { set: rrSetLabelOfGroup(cur) });
    return { ok: false, reason: 'inSet', set: rrSetLabelOfGroup(cur), moved: [] };
  }
  var checkOnly = !!(opts && opts.checkOnly);   // 2026-11-08 (setfix): ask every question, write nothing
  if (rrLinkOwnedToGroup._busy && !checkOnly) { _rrLinkSay('busy', pd); return { ok: false, reason: 'busy', moved: [] }; }
  // The copy and everything grouped with it.
  var members = [];
  if (cur) {
    Object.keys(all).forEach(function (k) { var m = all[k]; if (m && m.owned && String(m.groupId || '') === cur) members.push(k); });
  }
  if (members.indexOf(copyKey) < 0) members.unshift(copyKey);
  var sheets = [];
  if (cur && state.isData) {
    Object.keys(state.isData).forEach(function (k) { var s = state.isData[k]; if (s && String(s.groupId || '') === cur) sheets.push(k); });
  }
  // Every row must be on the sheet, or nothing is written.
  for (var i = 0; i < members.length; i++) {
    var mm = all[members[i]];
    if (!mm.row || Number(mm.row) === 99999) { _rrLinkSay('noRow', mm); return { ok: false, reason: 'noRow', moved: [] }; }
  }
  if (checkOnly) return { ok: true, checked: true, moved: [] };
  rrLinkOwnedToGroup._busy = true;
  try {
    var sid = state.personalSheetId;
    var grpCol = personalColLetter('groupId');
    // Check first — the whole group, before the first write.
    if (sid && typeof rrRowStillIs === 'function') {
      for (var c = 0; c < members.length; c++) {
        var mc = all[members[c]];
        // FIND BY ID: where each member is NOW (a row above it may have been removed elsewhere).
        var _wm = await rrWhereIsRow(sid, PERSONAL_TAB, mc.row, mc.itemNum || '', mc.inventoryId || '', { user: true });   // STALEPAGE: the person's own link
        if (!_wm.ok) {
          if (typeof showToast === 'function') showToast((_wm.why === 'gone' || _wm.why === 'twice' || _wm.why === 'busy') && typeof rrRowRefusedWords === 'function'
            ? rrRowRefusedWords(_wm, mc.itemNum) : 'Your collection changed somewhere else — nothing was written. Refresh and try again.', 5000, true);
          return { ok: false, reason: 'refused', moved: [] };
        }
        if (!_wm.offline) mc.row = _wm.row;
      }
    }
    var moved = [];
    for (var w = 0; w < members.length; w++) {
      var mw = all[members[w]];
      if (sid) {
        var okW = await rrVerifiedRowUpdate(sid, PERSONAL_TAB, mw.row,
          PERSONAL_TAB + '!' + grpCol + mw.row + ':' + grpCol + mw.row, [[targetGid]],
          { num: mw.itemNum || '', invId: mw.inventoryId || '' }, 'collection');
        if (!okW) return { ok: false, reason: 'refused', moved: moved };   // it has already said so
      }
      mw.groupId = targetGid;
      moved.push(members[w]);
    }
    var isc = _rrIsSheetCols();
    var movedSheets = [];
    for (var s = 0; s < sheets.length; s++) {
      var sh = state.isData[sheets[s]];
      if (!sh || !sh.row || Number(sh.row) === 99999 || !isc || !sid) continue;
      try {
        var okS = await rrVerifiedRowUpdate(sid, isc.tab, sh.row,
          isc.tab + '!' + isc.col + sh.row + ':' + isc.col + sh.row, [[targetGid]],
          { num: sh.sheetNum || '', invId: sh.inventoryId || '' }, 'instruction sheets');
        if (okS) { sh.groupId = targetGid; movedSheets.push(sheets[s]); }
      } catch (eS) { console.warn('[link] instruction sheet:', eS); }
    }
    try { if (typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (eC) {}
    var others = moved.length - 1 + movedSheets.length;
    if (others > 0) _rrLinkSay('doneMany', pd, { target: target, n: others });
    else _rrLinkSay('done', pd, { target: target });
    return { ok: true, moved: moved, sheets: movedSheets };
  } catch (e) {
    try { if (typeof rrSaveMissed === 'function') rrSaveMissed(e, 'the link'); else console.warn('[link]', e); } catch (e2) {}
    return { ok: false, reason: 'error', moved: [] };
  } finally {
    rrLinkOwnedToGroup._busy = false;
  }
}
rrLinkOwnedToGroup._busy = false;
if (typeof window !== 'undefined') { window.rrLinkOwnedToGroup = rrLinkOwnedToGroup; window.rrSetLabelOfGroup = rrSetLabelOfGroup; }

// ══ 2026-11-08 (setfix) — "USE THE ONE I HAVE" JOINS THE SET WHEN IT SAVES ══
// Hand-test T-2026-11-04-05: adding catalog set 2124W, "Use the one I have"
// stamped Brad's 2332 with the set's Group ID AT ONCE — three cars before the
// set existed. Cancelling the walk then went worse than "left linked": the
// cancel removes every row carrying the set's Group ID (rrRemoveSetGroup), so
// "Yes, Delete All" deleted the engine he already owned, with its box. An
// abandoned walk left it in the "Unfinished set entry" notice, whose Remove
// does the same.
// Now the walk only CHECKS the copy when it is picked (rrLinkOwnedToGroup with
// checkOnly — the same refusals, nothing written) and remembers it
// (d._setUsedOwned). THIS is the one place it is written: saveSet calls it once
// the set's My Sets row is on the sheet. Cancel, Discard, Back, or closing the
// app before then leave the copy exactly as it was.
// Guard (double execution): d._setOwnedLinked is set before the first write, so
// a second call — a double save, a re-entry — writes nothing.
// Returns { linked: [keys], refused: [keys] }.
async function rrSetLinkUsedOwned(d, gid, target) {
  var out = { linked: [], refused: [] };
  if (!d || d._setOwnedLinked) return out;
  d._setOwnedLinked = true;
  var keys = (d._setUsedOwned || []).slice();
  for (var i = 0; i < keys.length; i++) {
    var r = null;
    try { r = await rrLinkOwnedToGroup(keys[i], gid, { target: target }); } catch (e) { r = null; }
    if (r && r.ok) out.linked.push(keys[i]); else out.refused.push(keys[i]);
  }
  return out;
}
if (typeof window !== 'undefined') window.rrSetLinkUsedOwned = rrSetLinkUsedOwned;

// ══ 2026-11-08 (setfix, coordinator: the same root as "use the one I have") ══
// WHAT A SET WALK ADDED — the one record Cancel deletes from.
// The walk's Cancel used to remove EVERY row carrying the walk's Group ID
// (rrRemoveSetGroup). A set started from an item page's "Add Another Item"
// walks under THAT item's existing group (rrAddToGroupId), so "Yes, Delete All"
// deleted the item it was started from and everything already grouped with it.
// Now each save inside a walk (saveWizardItem, quickEntryAdd) RECORDS what it
// created, in d._setAddedKeys — one record per row:
//   { key, inv, num, gid }  store key, inventory ID, item number, Group ID
// A row is recorded only if it is new since that save began (`before`, its
// snapshot of store keys) AND it is the walk's: it carries the walk's Group ID
// (opts.gid), or its id was minted by THIS save (opts.minted — quick entry's
// rows carry their own group). So a row another device's data brings in during
// the save (a refresh, the outbox's re-read — review finding 1) is never taken
// for the walk's. The list is ONE array shared from piece to piece
// (launchSetItemWizard carries it; this pushes into it), so a record made in a
// save's finally — a save that failed half-way, review finding 2 — still
// reaches the next piece. The cancel deletes only rows that still match their
// record (rrSetWalkAddedNow, wizard.js); a finished save never reads the list.
function rrSetWalkRecordAdded(d, before, opts) {
  if (!d) return [];
  opts = opts || {};
  var gid = String(opts.gid || '');
  var minted = (opts.minted || []).map(String);
  var had = {};
  (before || []).forEach(function (k) { had[k] = 1; });
  if (!Array.isArray(d._setAddedKeys)) d._setAddedKeys = [];
  var list = d._setAddedKeys;
  var pdAll = (typeof state !== 'undefined' && state.personalData) || {};
  Object.keys(pdAll).forEach(function (k) {
    if (had[k]) return;
    var p = pdAll[k];
    if (!p || !p.owned) return;
    var inv = String(p.inventoryId || '');
    var ours = (gid && String(p.groupId || '') === gid) || (inv && minted.indexOf(inv) >= 0) || minted.indexOf(String(k)) >= 0;
    if (!ours) return;
    if (list.some(function (r) { return r && r.key === k && r.inv === inv; })) return;
    list.push({ key: k, inv: inv, num: String(p.itemNum || ''), gid: String(p.groupId || '') });
  });
  return list;
}
// Review 2 finding 3: the walk's Cancel puts back a piece you already had that
// one of its saves linked into the walk's group (a box, tender, partner or
// instruction sheet adopted on a piece's Confirm step). Only while the row still
// carries the walk's group, through the same identity-checked writer the
// adoption used. Once per walk (d._setUnadopted).
async function rrSetWalkUnadopt(d) {
  if (!d || d._setUnadopted || !Array.isArray(d._setAdopted) || !d._setAdopted.length) return 0;
  d._setUnadopted = true;
  var n = 0;
  for (var i = 0; i < d._setAdopted.length; i++) {
    var a = d._setAdopted[i];
    if (!a || !a.inv) continue;
    var bucket = a.src === 'is' ? (state.isData || {}) : (state.personalData || {});
    var key = null;
    Object.keys(bucket).some(function (k) {
      var p = bucket[k];
      if (p && String(p.inventoryId || '') === a.inv && String(p.groupId || '') === a.gid
          && String(p.itemNum || p.sheetNum || '') === a.num) { key = k; return true; }
      return false;
    });
    if (!key) continue;
    var p = bucket[key], ok = true;
    if (p.row && Number(p.row) !== 99999 && state.personalSheetId) {
      try {
        ok = a.src === 'is'
          ? await rrVerifiedRowUpdate(state.personalSheetId, 'Instruction Sheets', p.row, 'Instruction Sheets!H' + p.row, [[a.prev]], { num: p.itemNum || '' }, 'Instruction Sheets list')
          : await rrVerifiedRowUpdate(state.personalSheetId, PERSONAL_TAB, p.row, PERSONAL_TAB + '!' + personalColLetter('groupId') + p.row, [[a.prev]], { num: p.itemNum || '', invId: p.inventoryId || '' }, 'collection');
      } catch (e) { ok = false; }
    }
    if (ok) { p.groupId = a.prev; n++; }
  }
  try { if (n && typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (eC) {}
  return n;
}
if (typeof window !== 'undefined') window.rrSetWalkUnadopt = rrSetWalkUnadopt;
// Review finding 1: the outbox re-mints a queued row's inventory ID when that
// id turned out to belong to a different real item (app-data.js, 'rr-remint').
// The walk's record follows the row to its new id, so Cancel deletes the piece
// it added — never the other item that now wears the old id.
if (typeof document !== 'undefined') {
  document.addEventListener('rr-remint', function (ev) {
    try {
      var x = (ev && ev.detail) || {};
      var list = (typeof wizard !== 'undefined' && wizard && wizard.data && wizard.data._setAddedKeys) || [];
      list.forEach(function (r) {
        if (r && typeof r === 'object' && r.inv === String(x.from) && r.num === String(x.num || '')) {
          // the row is keyed by its id once the sheet is read back — a temp_ key
          // too (review 2 finding 4); rrSetWalkAddedNow also finds it by id.
          // Review 3 gap 3: until that read-back (a re-mint whose send then
          // failed), the piece in memory still wears the OLD id — kept in
          // r.prev, so the Cancel still finds it (number and group must match).
          r.prev = (r.prev || []).concat([r.inv]);
          r.key = String(x.to);
          r.inv = String(x.to);
        }
      });
    } catch (e) {}
  });
}
if (typeof window !== 'undefined') window.rrSetWalkRecordAdded = rrSetWalkRecordAdded;

// ══ v0.9.2072 — INBOX PHOTOS FOR A ROW OUTSIDE THE COLLECTION TAB ══════════
// PLAN_2026-10-30_INBOX_PAPER_SAVES.md. An add that started in the Photo Inbox
// holds its photos until a save arms them, and the background mover then files
// them into the saved row — but it only reads the Collection. A paper Catalog
// and a Science / Construction Set save to their OWN tabs, so their inbox
// photos never moved. These saves file the held photos themselves, in two
// steps so a failed save never strands a photo outside the inbox:
//   _rrInboxPhotosPrep  BEFORE the row is written: the folder the item's photos
//                       live in (folderFn gives its id; called only when there
//                       is something to file and a connection) — its link goes
//                       on the row when the row has none of its own.
//   _rrInboxPhotosFile  AFTER the row is saved: the photos move there, the hold
//                       is let go, and anything that could not move stays in
//                       the Photo Inbox and is SAID (RR_INBOX_PHOTOS_STAYED).
function _rrInboxHoldIds(d) {
  if (!d || !d._pinStagedNum) return [];
  return (d._addPhotoDriveIds && d._addPhotoDriveIds.length) ? d._addPhotoDriveIds : (d._addPhotoDriveId ? [d._addPhotoDriveId] : []);
}
async function _rrInboxPhotosPrep(d, folderFn) {
  const ids = _rrInboxHoldIds(d);
  if (!ids.length || typeof rrPinFileHoldNow !== 'function') return null;
  const offline = !!(window._offlineMode || (typeof navigator !== 'undefined' && navigator.onLine === false));
  let fid = '';
  if (!offline) { try { fid = await folderFn(); } catch (eF) { console.warn('[Save] inbox photo folder:', eF); fid = ''; } }
  return { ids: ids, fid: fid || '', link: (fid && typeof driveFolderLink === 'function') ? driveFolderLink(fid) : '' };
}
async function _rrInboxPhotosFile(d, prep, num) {
  if (!prep) return;
  const r = await rrPinFileHoldNow(d._pinStagedNum, prep.ids, prep.fid, num);
  const left = (r && r.total) ? (r.total - r.moved) : 0;
  if (left > 0 && typeof rrSaveNotice === 'function' && typeof RR_INBOX_PHOTOS_STAYED !== 'undefined') {
    const W = RR_INBOX_PHOTOS_STAYED;
    const t = r.offline ? (left === 1 ? W.offlineOne : W.offlineMany) : (left === 1 ? W.failedOne : W.failedMany);
    rrSaveNotice(t.split('{n}').join(String(left)));
  }
}

function _stampSaved(obj) {
  if (obj && typeof obj === 'object') obj._savedAt = Date.now();
  return obj;
}

// Generate a system item number for ephemera/non-train items
// Catalogs:  80YY-CON/ADV/DLR/OTH
// Paper:     81YY-PAP
// Mock-Ups:  82YY-MU
// Other:     82YY-OTH
// User tabs: 83YY-USR
function generateEphemeraItemNum(tabId, year, catType) {
  const yy = year ? String(year).slice(-2).padStart(2,'0') : '00';
  const prefixMap = { catalogs:'80', paper:'81', mockups:'82', other:'82' };
  const prefix = prefixMap[tabId] || '83';
  const base = prefix + yy;

  // Suffix by tab
  let suffix = 'OTH';
  if (tabId === 'catalogs') {
    const catMap = { Consumer:'CON', Advance:'ADV', Dealer:'DLR', Other:'OTH' };
    suffix = catMap[catType] || 'OTH';
  } else if (tabId === 'paper')   { suffix = 'PAP'; }
  else if (tabId === 'mockups')   { suffix = 'MU';  }
  else if (tabId === 'other')     { suffix = 'OTH'; }
  else { suffix = 'USR'; }

  // Return the base number — collectors can own multiples of the same item
  // and they all share the same item number (like real Lionel catalog numbers)
  return base + '-' + suffix;
}

function generatePaperItemNum(paperType, year) {
  // Format: [type abbrev]-[year]-[3-digit sequence]
  // e.g. CAT-1957-001, MAG-1930-001, DPP-1956-001
  const typeMap = {
    'Catalog':            'CAT',
    'Operating Manual':   'OPM',
    'Dealer Promo Kit':   'DPK',
    'Magazine':           'MAG',
    'Dealer Paper':       'DPP',
    'Dealer Display Poster': 'POS',
    'Reference Book':     'REF',
    'Promotional Item':   'PRO',
    'Instruction Sheet':  'IS',
    'Blueprint / Drawing': 'DWG',   // v0.9.1388 (Brad): "add drawing to the list"
    'Other':              'OTH',
  };
  const typeCode = typeMap[paperType] || 'PAP';
  const yr = year ? String(year).trim() : '';
  const seq = String((Date.now() % 1000)).padStart(3, '0');
  return yr ? typeCode + '-' + yr + '-' + seq : typeCode + '-' + seq;
}


// 2026-11-15 (prewarsets): the Era a piece of a catalog set is saved with. A
// Postwar set's pieces keep the word they always had ('Postwar'); any other
// era's set writes its era key, the way every other save does.
function rrSetSaveEra(resolvedSet) {
  var e = (resolvedSet && resolvedSet._era && typeof rrSetEra === 'function') ? rrSetEra(resolvedSet) : 'pw';
  return e === 'pw' ? 'Postwar' : e;
}
if (typeof window !== 'undefined') window.rrSetSaveEra = rrSetSaveEra;

// ── Quick Entry Save for Sets — batch saves all items ──
async function _quickEntrySaveSet(condition, worth, photoFiles) {
  const d = wizard.data;
  const resolvedSet = d._resolvedSet;
  const isOwnSet = !!d._ownSet;
  const items = d._setFinalItems || (resolvedSet ? resolvedSet.items : []);
  const setNum = isOwnSet ? (d._ownSetNum || d.set_num || '') : (resolvedSet ? resolvedSet.setNum : (d.set_num || ''));
  const groupId = rrAddToGroupId(d) || d._setGroupId || ((isOwnSet ? 'OWN-' : 'SET-') + setNum + '-' + Date.now());   // v0.9.2029
  d._setGroupId = groupId;
  const setId = isOwnSet ? 'OWN-SET' : ('SET-' + setNum);
  const year = isOwnSet ? (d._ownSetYear || '') : (resolvedSet ? (resolvedSet.year || '') : '');

  if (!items.length) { showToast('No items to save'); return; }

  // Upload QE photos if provided
  let photoLink = '';
  const photoKeys = Object.keys(photoFiles || {});
  if (photoKeys.length > 0) {
    const _pTotal = photoKeys.filter(vk => photoFiles[vk]).length; let _pTried = 0;   // v0.9.2048 (C17)
    try {
      await driveEnsureSetup();
      const folderName = setNum || groupId;
      const parentId = driveCache.vaultId || await driveFindOrCreateFolder('The Rail Roster', null);
      const folderId = await driveFindOrCreateFolder(folderName, parentId);
      photoLink = 'https://drive.google.com/drive/folders/' + folderId;
      for (const vk of photoKeys) {
        const file = photoFiles[vk];
        if (!file) continue;
        const fname = folderName + ' ' + vk + '.' + (file.name.split('.').pop() || 'jpg');
        await driveUploadPhoto(file, fname, folderId).catch(e => rrPhotoMissed(e, 'QE photo')); _pTried++;
      }
    } catch(e) { rrPhotoMissed(e, 'QE photo folder', _pTotal - _pTried); }
  }

  const savedItems = [];
  const failedItems = [];   // v0.9.1043: items whose write threw — named in the toast
  for (let i = 0; i < items.length; i++) {
    const itemNum = items[i];
    const isEngine = (i === 0);
    const invId = nextInventoryId();

    // Match to master data for metadata
    // v0.9.1821: this WRITES identity to the sheet — the set's era/maker preference
    // goes with the lookup, or a component number shared with another maker
    // saves the other maker's variation and description.
    // 2026-11-03: a piece of an OWN set takes only a row from the set's maker (rrOwnSetRow).
    const master = isOwnSet ? rrOwnSetRow(itemNum, d._ownSetMaker) : (typeof findMaster==='function') ? findMaster(itemNum, '', (typeof _wizMasterPrefer === 'function') ? _wizMasterPrefer() : null) : state.masterData.find(m => normalizeItemNum(m.itemNum) === normalizeItemNum(itemNum));
    const variation = master ? (master.variation || '') : '';

    // Build personal sheet row — Session 156 buildPersonalRow form
    const row = buildPersonalRow({
      itemNum: itemNum,
      variation: variation,
      condition: String(condition),
      priceItem: isEngine ? worth : '',
      hasBox: 'No',
      photoItem: photoLink,
      notes: isEngine ? '' : ('Part of set ' + (setNum || (isOwnSet ? (d._ownSetName || '') : '')) + ' \u2014 price on ' + items[0]),
      userEstWorth: isEngine ? worth : '',
      setId: setId,
      yearMade: year,
      quickEntry: 'Yes',
      inventoryId: invId,
      groupId: groupId,
      era: isOwnSet ? ((master && master._era) || '') : rrSetSaveEra(resolvedSet),   // 2026-11-15 (prewarsets): the set's own era ('Postwar' as before for a Postwar set)
      // 2026-11-03: the component's own catalog row decides; a set off Lionel's
      // Postwar set list (the only set list the master has) is Lionel by fact;
      // a piece of an own set with no row takes the set's maker, with no catalog link.
      manufacturer: rrMakerOf({ row: master, chosen: resolvedSet ? 'Lionel' : (isOwnSet ? (d._ownSetMaker || '') : _rrAddChosenMaker(d)) }),
      _noCatalogRow: (isOwnSet && !master) ? true : undefined,
    });

    try {
      const actualRow = await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [row]);
      state.personalData[invId] = rrSavedRecord(row, actualRow, {
        row: actualRow, itemNum, variation, condition: String(condition),
        allOriginal: '', priceItem: isEngine ? worth : '', priceBox: '',
        priceComplete: '', hasBox: 'No', boxCondition: '', itemPhoto: photoLink,
        boxPhoto: '', notes: row[PERSONAL_FIELD_INDEX.notes], datePurchased: '', userEstWorth: isEngine ? worth : '',
        matchedTo: '', setId, yearMade: year, isError: '', errorDesc: '',
        quickEntry: 'Yes', inventoryId: invId, groupId, location: '',
        era: row[PERSONAL_FIELD_INDEX.era] || '', manufacturer: row[PERSONAL_FIELD_INDEX.manufacturer] || '', owned: true,   // 2026-11-03: what the row wrote
      });
      _stampSaved(state.personalData[invId]);
      savedItems.push(itemNum);
    } catch(e) {
      // v0.9.1043: a failed item used to be logged and forgotten, and the final
      // toast just reported a smaller number as a success — add a six-car set,
      // one write fails, you are told "5 items saved" and never learn which one
      // is missing. Failures are collected and named below.
      console.warn('Error saving set item ' + itemNum + ':', e);
      failedItems.push(itemNum);
    }
  }

  d._setItemsSaved = savedItems;
  d._setEntryMode = 'quick';

  // Write My Sets record
  try {
    const mySetsRow = [
      setNum,                                                                           // A: Set Number
      isOwnSet ? (d._ownSetName || '') : (resolvedSet ? (resolvedSet.setName || '') : ''), // B: Set Name
      year,                                // C: Year
      String(condition),                   // D: Condition
      worth,                               // E: Est Worth
      '',                                  // F: Date Purchased
      groupId,                             // G: Group ID
      setId,                               // H: Set ID
      d.set_hasBox || 'No',                // I: Has Set Box
      '',                                  // J: Box Condition
      photoLink,                           // K: Photo Link
      '',                                  // L: Notes
      'Yes',                               // M: Quick Entry
      nextInventoryId(),                   // N: Inventory ID
      isOwnSet ? (d._ownSetMaker || '') : '',   // O: Manufacturer — 2026-11-07 (setmaker): the maker you chose; a catalog set's comes from its pieces
    ];
    const _msApRow = await sheetsAppend(state.personalSheetId, 'My Sets!A:A', [mySetsRow]);   // v0.9.1196: keep the REAL row
    const _msInvId = mySetsRow[13];
    state.mySetsData[_msInvId] = {
      row: _msApRow || 0, setNum, setName: isOwnSet ? (d._ownSetName || '') : (resolvedSet ? (resolvedSet.setName || '') : ''),
      year, condition: String(condition), estWorth: worth, datePurchased: '',
      groupId, setId, hasSetBox: d.set_hasBox || 'No', boxCondition: '',
      photoLink, notes: '', quickEntry: true, inventoryId: _msInvId,
      manufacturer: mySetsRow[14],
    };
  } catch(e) { rrSaveMissed(e, 'the set\u2019s entry in My Sets'); }   // v0.9.2048 (C17): was console-only — the items saved, the set's own row did not, unsaid

  // Quick Entry always closes — no follow-up questions
  localStorage.removeItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('') : 'lv_personal_cache'));
  localStorage.removeItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ts') : 'lv_personal_cache_ts'));
  d._saveComplete = true;
  if (failedItems.length) {
    // Say what did NOT save, and keep it on screen long enough to read.
    showToast('\u26a0 ' + setNum + ': ' + savedItems.length + ' of ' + (savedItems.length + failedItems.length)
      + ' items saved. These did not save \u2014 ' + failedItems.join(', ') + '. Add them again to finish the set.', 9000, true);
  } else {
    showToast('\u2713 ' + setNum + ' saved \u2014 ' + savedItems.length + ' item' + (savedItems.length !== 1 ? 's' : '') + ' in your collection!');
  }
  _doCloseWizard();
  buildDashboard();
  renderBrowse();
}

// Launch the standard collection wizard for one item in a set
function launchSetItemWizard() {
  const d = wizard.data;
  const items = d._setFinalItems || [];
  const idx   = d._setItemIndex || 0;
  if (idx >= items.length) {
    // All items done — return to set wizard at set_hasBox step
    wizard.tab   = 'set';
    wizard.data._setMode = false;  // Clear per-item mode so header doesn't show "ITEM X of Y"
    // Pre-fill set box condition from set-level condition
    if (!wizard.data.set_boxCond && wizard.data._setCondition) {
      wizard.data.set_boxCond = wizard.data._setCondition;
    }
    wizard.steps = getSteps('set');
    // Advance to set_hasBox step
    wizard.step  = wizard.steps.findIndex(s => s.id === 'set_hasBox');
    if (wizard.step < 0) wizard.step = wizard.steps.length - 1;
    renderWizardStep();
    return;
  }
  const itemNum = items[idx];
  // Snapshot set-level data we need to preserve
  const _setGroupId      = rrAddToGroupId(d) || d._setGroupId;   // v0.9.2029: a set added through "Add Another Item" joins that group
  // 2026-11-03 (PLAN_2026-11-03_GROUP_EXISTING.md item 3): this piece may already
  // be in the collection. Asked ONCE per slot (d._setOwnedAsked[idx]) — "use the
  // one I have" checks that copy (the one stamp's own refusals, nothing written)
  // and remembers it; it is stamped with the set's Group ID only when the set
  // saves (2026-11-08 setfix: rrSetLinkUsedOwned, called by saveSet). "Add
  // another copy" walks the Add steps exactly as before. A refused check (the
  // copy sits in another set, or is not on the sheet yet) falls through to the
  // Add steps, with the reason already said. Copies already used by this set are
  // not offered twice.
  if (typeof rrSetOwnedPieceAsk === 'function' && typeof rrSetOwnedCandidates === 'function') {
    const _asked = d._setOwnedAsked || {};
    if (!_asked[idx]) {
      const _cands = rrSetOwnedCandidates(itemNum, d);
      if (_cands.length) {
        _asked[idx] = true; d._setOwnedAsked = _asked;
        const _setLbl = d._resolvedSet ? ('Set ' + d._resolvedSet.setNum) : (d._ownSetName || 'your set');
        rrSetOwnedPieceAsk(itemNum, _cands, {
          onUse: async function (pickKey) {
            // 2026-11-08 (setfix): CHECKED now, written when the set saves
            // (saveSet → rrSetLinkUsedOwned) — never before the set exists.
            const r = await rrLinkOwnedToGroup(pickKey, _setGroupId, { target: _setLbl, checkOnly: true });
            if (!r || !r.ok) { launchSetItemWizard(); return; }   // falls through to the Add steps
            const _used = d._setUsedOwned || []; _used.push(pickKey); d._setUsedOwned = _used;
            const _saved = d._setItemsSaved || []; _saved.push(itemNum); d._setItemsSaved = _saved;
            try {
              const _wj = (typeof RR_LINK_OWNED !== 'undefined' && RR_LINK_OWNED.setFlow) ? RR_LINK_OWNED.setFlow.willJoin : '';
              if (_wj && typeof showToast === 'function') showToast(_wj.replace('{num}', String((state.personalData[pickKey] || {}).itemNum || itemNum)).replace('{target}', _setLbl), 4000);
            } catch (eW) {}
            d._setItemIndex = idx + 1;
            try { buildDashboard(); renderBrowse(); } catch (eB) {}
            launchSetItemWizard();
          },
          onAdd: function () { launchSetItemWizard(); },
        });
        return;
      }
    }
  }
  const _setFinalItems   = d._setFinalItems;
  const _setItemIndex    = idx;
  const _setItemsSaved   = d._setItemsSaved || [];
  const _setEntryMode    = d._setEntryMode;
  const _resolvedSet     = d._resolvedSet;
  const _setHasBox       = d.set_hasBox;
  const _setBoxCond      = d.set_boxCond;
  const _setBoxPhotos    = d.set_boxPhotos;
  const _setNotes        = d.set_notes;
  const _returnPage      = d._returnPage;
  // 2026-11-03 (PLAN_2026-11-03_OWN_SETS): the set's own details ride from piece
  // to piece — the walk rebuilds wizard.data per piece, and without these an own
  // set reached the final save as a nameless, numberless, unmarked My Sets row
  // (the reader then skipped it). The set's number and condition ride too: they
  // were dropped for every set the catalog doesn't list.
  const _ownSet          = rrIsOwnSetAdd(d);
  const _setCarry = {
    set_num: d.set_num, _setCondition: d._setCondition,
    ...(_ownSet ? { _ownSet: true, _ownSetName: d._ownSetName, _ownSetNum: d._ownSetNum, _ownSetYear: d._ownSetYear,
                    _ownSetMaker: d._ownSetMaker, manualManufacturer: d._ownSetMaker } : {}),
  };

  const _setLocoNum      = d._setLocoNum || (items[0] || '');
  const _setMemberPhotos = d._setMemberPhotos || null;   // v0.9.1117
  const _setUploadsAll   = d._setUploadsAll || [];      // 2026-11-07 (finding 10): the saved members' pictures, for a cancelled set
  const _setPrice        = d._setPrice || '';
  const _setDate         = d._setDate  || '';
  const _setWorth        = d._setWorth || '';

  // Build fresh wizard data for this collection item
  wizard.tab  = 'collection';
  wizard.data = {
    tab: 'collection',
    itemCategory: 'lionel',
    itemNum: itemNum,
    entryMode: _setEntryMode,
    _setMode: true,
    _itemGrouping: 'single',  // Each set item is standalone — no paired columns
    _setGroupId,
    _setFinalItems,
    _setItemIndex:  idx,
    _setItemsSaved,
    _setEntryMode,
    _resolvedSet,
    _setLocoNum,
    _setPrice,
    _setDate,
    _setWorth,
    _setMemberPhotos,
    _setUploadsAll,
    set_hasBox: _setHasBox,
    set_boxCond: _setBoxCond,
    set_boxPhotos: _setBoxPhotos,
    set_notes: _setNotes,
    _returnPage,
    ..._setCarry,
    _existingGroupId: _setGroupId,
    // v0.9.2029: the aimed group rides from member to member
    _addToGroupInv: d._addToGroupInv, _addToGroupKey: d._addToGroupKey, _addToGroupNum: d._addToGroupNum, _addToGroupGid: d._addToGroupGid,
    // 2026-11-03 (GROUP_EXISTING): which slots were already asked "use the one I
    // have", and which copies said yes (the own set's details ride in _setCarry above)
    _setOwnedAsked: d._setOwnedAsked, _setUsedOwned: d._setUsedOwned,
    // 2026-11-08 (setfix): the rows this walk has ADDED so far — ONE array, shared
    // from piece to piece (rrSetWalkRecordAdded pushes into it); Cancel deletes only these
    _setAddedKeys: Array.isArray(d._setAddedKeys) ? d._setAddedKeys : (d._setAddedKeys = []),
    // …and the pieces you already had that this walk linked in (Cancel puts them back)
    _setAdopted: Array.isArray(d._setAdopted) ? d._setAdopted : (d._setAdopted = []),
    tenderMatch: 'none',  // Prevent paired engine+tender detection
    setMatch: '',          // Prevent set detection
    // For the locomotive (item 0): pre-fill purchase fields
    ...(idx === 0 ? {} : {
      // Non-loco items: no price/date/worth — note will be added on save
    }),
    ...(idx === 0 ? {
      priceItem:     _setPrice,
      datePurchased: _setDate,
      userEstWorth:  _setWorth,
    } : {}),
    // Pre-fill condition from set-level slider
    _prefilledCondition: d._setCondition || 7,
    condition: d._setCondition || 7,
  };
  wizard.steps = getSteps('collection');
  // v0.9.1034: same maker/era preference as everywhere else — a bare
  // findMaster() here could write the WRONG catalog's identity to the sheet
  // for a colliding number (Lionel vs Atlas 6-8359).
  var _smPrefer = (typeof _wizMasterPrefer === 'function') ? _wizMasterPrefer() : null;
  // v0.9.1821: the bare retry after the hinted lookup is gone — findMaster already
  // falls through every catalog with the hint; a hint-less retry could only ever
  // answer with another maker's row.
  // 2026-11-03: a piece of an OWN set takes only a row from the set's maker
  // (rrOwnSetRow) — no row → saved as the set's maker, with no catalog link.
  wizard.matchedItem = _ownSet ? rrOwnSetRow(itemNum, d._ownSetMaker)
    : (((typeof findMaster==='function') ? findMaster(itemNum, '', _smPrefer) : state.masterData.find(m => normalizeItemNum(m.itemNum) === normalizeItemNum(itemNum))) || null);
  // v0.9.1117 (Brad's 2442): Lionel reused numbers across decades — a 1946
  // brown sheet-metal Pullman and the 1956 silver plastic car share "2442".
  // A set member is not just a number, it is a number FROM THE SET'S YEAR:
  // when the master holds several rows for it, the row whose production run
  // covers the set's year wins over whichever happened to be listed first.
  try {
    var _setYr = parseInt(String((_resolvedSet && _resolvedSet.year) || '').slice(0, 4), 10);
    if (_setYr && typeof state !== 'undefined' && state.masterData) {
      var _yrCands = state.masterData.filter(function (mm) {
        return normalizeItemNum(mm.itemNum) === normalizeItemNum(itemNum);
      });
      var _inYear = _yrCands.filter(function (mm) {
        var _ym = String(mm.yearProd || mm._yearRaw || '').match(/(\d{4})(?:\s*[-\u2013]\s*(\d{4}))?/);
        if (!_ym) return false;
        var _y1 = parseInt(_ym[1], 10), _y2 = _ym[2] ? parseInt(_ym[2], 10) : _y1;
        return _setYr >= _y1 - 1 && _setYr <= _y2 + 1;
      });
      if (_inYear.length && wizard.matchedItem && _inYear.indexOf(wizard.matchedItem) < 0) {
        wizard.matchedItem = _inYear[0];
      } else if (_inYear.length && !wizard.matchedItem) {
        wizard.matchedItem = _inYear[0];
      }
    }
  } catch (eYr) {}
  if (wizard.matchedItem) {
    wizard.data.itemNum = wizard.matchedItem.itemNum; // use canonical form
    // v0.9.1120 (Brad's 1562W): record the matched row's variation too — a
    // blank variation is how set members ended up lighting the wrong catalog
    // rows (2444's box row, MPC 1053 sets) in My Collection. This also makes
    // the year-aware 2442 pick (silver vs brown) actually land in the sheet.
    if (!wizard.data.variation && String(wizard.matchedItem.variation == null ? '' : wizard.matchedItem.variation).trim() !== '') {
      wizard.data.variation = String(wizard.matchedItem.variation);
    }
  }
  // v0.9.1117 — this member's own inbox photo lands in its photo slot, the
  // same _addPhotoDriveId lane a single-item add from the inbox uses.
  try {
    if (_setMemberPhotos) {
      var _mpKeys = Object.keys(_setMemberPhotos);
      // v0.9.1560 — the same tiered match the arm uses: exact/normalized
      // first (original behavior), then dash-insensitive (2343P == 2343-P),
      // then base number (2344 == 2344-P) as a last resort. Without this, a
      // member saved with a -P suffix never claimed the photo staged under
      // the number read off it, and the hero slot stayed empty.
      var _mpNrm  = function (x) { return normalizeItemNum(x); };
      var _mpDash = function (x) { return String(_mpNrm(x)).toUpperCase().replace(/-/g, ''); };
      var _mpBase = function (x) {   // v0.9.1563: strip stacked suffixes (2356T-D), digit-guarded
        var s = _mpDash(x);
        return /\d/.test(s) ? s.replace(/[PDTC]+$/, '') : s;
      };
      var _mpEq = function (a, b) { return _mpNrm(a) === _mpNrm(b); };
      var _mpHit = _mpKeys.find(function (k) { return _mpEq(k, itemNum); });
      if (!_mpHit) { _mpHit = _mpKeys.find(function (k) { return _mpDash(k) === _mpDash(itemNum); }); if (_mpHit) _mpEq = function (a, b) { return _mpDash(a) === _mpDash(b); }; }
      if (!_mpHit) { _mpHit = _mpKeys.find(function (k) { return _mpBase(k) === _mpBase(itemNum); }); if (_mpHit) _mpEq = function (a, b) { return _mpBase(a) === _mpBase(b); }; }
      for (var _mpI = 0; _mpI < _mpKeys.length; _mpI++) {
        if (_mpKeys[_mpI] !== _mpHit) continue;
        var _mpVal = _setMemberPhotos[_mpKeys[_mpI]];
        var _mpList = Array.isArray(_mpVal) ? _mpVal : [_mpVal];   // pre-1122 notes held one id
        // v0.9.1122: when a set lists this number more than once (1562W's two
        // 2442 Vista Domes), each slot takes its OWN photo — count how many
        // earlier slots share this number and read that far down the list.
        var _occ = 0;
        for (var _oi = 0; _oi < idx && _oi < (items || []).length; _oi++) {
          if (_mpEq(items[_oi], itemNum)) _occ++;   // v0.9.1560: count through the tier that matched
        }
        wizard.data._addPhotoDriveId = _mpList[_occ] || _mpList[0];
        // v0.9.1369 — a set member can flip through every photo of ITS OWN
        // slot; the viewer opens on the hero picked just above.
        wizard.data._addPhotoDriveIds = _mpList.filter(Boolean);
        break;
      }
    }
  } catch (eMp) {}

  // Fast-forward past itemCategory, itemNumGrouping, itemPicker to variation
  wizard.step = 0;
  const _skip = new Set(['itemCategory', 'itemNumGrouping', 'itemPicker', 'entryMode']);
  while (wizard.step < wizard.steps.length - 1) {
    const s = wizard.steps[wizard.step];
    if (_skip.has(s.id) || (s.skipIf && s.skipIf(wizard.data))) {
      wizard.step++;
    } else {
      break;
    }
  }

  renderWizardStep();
}

async function saveSet() {
  // v0.9.1325: the double-execution guard the project's own stability rule #5
  // requires ("any save/write operation should have a flag guard that prevents
  // it from firing twice, regardless of how it's triggered"). saveWizardItem
  // had one; these seven did not.
  //
  // The reachable case was saveEphemeraItem: it appends the row, THEN calls
  // buildDashboard() — a large unguarded function — and only then sets
  // _saveComplete and closes. Any throw in between is caught by the broad
  // catch and reported as "could not save your item", even though the row
  // landed. The wizard stays open and wizard.js re-enables the Save button, so
  // the user does the obvious thing, presses Save again, and gets TWO rows
  // with two different inventory IDs and no error. The others are protected
  // today only by statement ORDER, which is not written down anywhere.
  if (wizard.data._saveComplete) { console.warn('[Save] Blocked \u2014 this item was already saved'); return; }
  // 2026-11-08 (setfix): _saveComplete is only set at the END, after the awaits
  // below — a second Save pressed while the first is still writing got through.
  // Now there are writes here that must happen once (the My Sets row, and the
  // copies picked with "use the one I have"), so the guard holds from the start.
  if (wizard.data._setSaveLock) { console.warn('[Save] Blocked \u2014 the set is already being saved'); return; }
  wizard.data._setSaveLock = true;

  // Items were already saved one-by-one via saveWizardItem.
  // This function now only records set box notes and closes.
  const d = wizard.data;
  const isOwnSet = !!d._ownSet;
  const setNum  = isOwnSet ? (d._ownSetNum || d.set_num || '') : (d._resolvedSet ? d._resolvedSet.setNum : (d.set_num || ''));
  // 2026-11-08 (setfix, review finding 6): a set started from an item page's
  // "Add Another Item" belongs to THAT item's group — even when every piece was
  // "use the one I have" and no piece save ever moved d._setGroupId off SET-.
  const groupId = ((typeof rrAddToGroupId === 'function') ? rrAddToGroupId(d) : '') || d._setGroupId || '';
  const saved   = d._setItemsSaved || [];

  // Upload set box photos if any
  if (d.set_hasBox === 'Yes') {
    const photoObj = d.set_boxPhotos || {};
    if (Object.keys(photoObj).some(k => photoObj[k]?.file)) {
      const _pTotal = Object.keys(photoObj).filter(k => photoObj[k]?.file).length; let _pTried = 0;   // v0.9.2048 (C17)
      try {
        await driveEnsureSetup();
        const folderName = setNum || groupId || 'SetBox';
        const parentId   = driveCache.vaultId || await driveFindOrCreateFolder('The Rail Roster', null);
        const folderId   = await driveFindOrCreateFolder(folderName, parentId);
        for (const [viewKey, fileObj] of Object.entries(photoObj)) {
          if (!fileObj?.file) continue;
          const fname = folderName + ' ' + viewKey + '.' + (fileObj.file.name.split('.').pop() || 'jpg');
          await driveUploadPhoto(fileObj.file, fname, folderId).catch(e => rrPhotoMissed(e, 'set box photo')); _pTried++;
        }
      } catch(e) { rrPhotoMissed(e, 'set box photo folder', _pTotal - _pTried); }
    }
  }

  // Write My Sets record
  let _ownedLink = null;   // 2026-11-08 (setfix): what "use the one I have" did, once the set exists
  try {
    const _resolvedSet = d._resolvedSet;
    const year = isOwnSet ? (d._ownSetYear || '') : (_resolvedSet ? (_resolvedSet.year || '') : '');
    const setId = isOwnSet ? 'OWN-SET' : (d._setGroupId ? 'SET-' + setNum : '');
    const mySetsRow = [
      setNum,                              // A: Set Number
      isOwnSet ? (d._ownSetName || '') : (_resolvedSet ? (_resolvedSet.setName || '') : ''), // B: Set Name
      year,                                // C: Year
      d._setCondition ? String(d._setCondition) : '', // D: Condition
      d._setWorth || '',                   // E: Est Worth
      '',                                  // F: Date Purchased
      groupId,                             // G: Group ID
      setId,                               // H: Set ID
      d.set_hasBox || 'No',                // I: Has Set Box
      d.set_hasBox === 'Yes' ? (d.set_boxCond || '') : '',   // J: Box Condition — only with a set box (the slider is pre-set from the set's condition)
      '',                                  // K: Photo Link
      d.set_notes || '',                   // L: Notes
      'No',                                // M: Quick Entry
      nextInventoryId(),                   // N: Inventory ID
      isOwnSet ? (d._ownSetMaker || '') : '',   // O: Manufacturer — 2026-11-07 (setmaker), as the quick-entry writer above
    ];
    const _msApRow2 = await sheetsAppend(state.personalSheetId, 'My Sets!A:A', [mySetsRow]);   // v0.9.1196
    const _msInvId2 = mySetsRow[13];
    state.mySetsData[_msInvId2] = {
      row: _msApRow2 || 0, setNum, setName: isOwnSet ? (d._ownSetName || '') : (_resolvedSet ? (_resolvedSet.setName || '') : ''),
      year, condition: mySetsRow[3], estWorth: d._setWorth || '', datePurchased: '',
      groupId, setId, hasSetBox: d.set_hasBox || 'No', boxCondition: mySetsRow[9],
      photoLink: '', notes: d.set_notes || '', quickEntry: false, inventoryId: _msInvId2,
      manufacturer: mySetsRow[14],
    };
    // 2026-11-08 (setfix): the set is on the sheet — NOW the copies picked with
    // "use the one I have" join it (never before; a cancelled walk leaves them
    // as they were). If the row above failed, this line is never reached.
    if (groupId && (d._setUsedOwned || []).length && typeof rrSetLinkUsedOwned === 'function') {
      _ownedLink = await rrSetLinkUsedOwned(d, groupId, setNum ? ('Set ' + setNum) : ((isOwnSet ? d._ownSetName : '') || 'your set'));
    }
  } catch(e) { rrSaveMissed(e, 'the set\u2019s entry in My Sets'); }   // v0.9.2048 (C17): was console-only — the items saved, the set's own row did not, unsaid

  localStorage.removeItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('') : 'lv_personal_cache'));
  localStorage.removeItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ts') : 'lv_personal_cache_ts'));
  wizard.data._saveComplete = true;
  const _refused = (_ownedLink && _ownedLink.refused) || [];
  const _inSet = saved.length - _refused.length;
  if (_refused.length) {
    const _nums = _refused.map(function (k) { return String((state.personalData[k] || {}).itemNum || ''); }).filter(Boolean).join(', ');
    const _nj = (typeof RR_LINK_OWNED !== 'undefined' && RR_LINK_OWNED.setFlow) ? RR_LINK_OWNED.setFlow.notJoined : '';
    showToast('\u2713 ' + (setNum || (isOwnSet ? d._ownSetName : '') || 'Set') + ' complete \u2014 ' + _inSet + ' item' + (_inSet !== 1 ? 's' : '') + '. ' + _nj.replace('{nums}', _nums || 'One piece'), 9000, true);
  } else {
    showToast('\u2713 ' + (setNum || (isOwnSet ? d._ownSetName : '') || 'Set') + ' complete \u2014 ' + saved.length + ' item' + (saved.length !== 1 ? 's' : '') + ' in your collection!');
  }
  _doCloseWizard();
  buildDashboard();
  renderBrowse();
}

async function saveInstructionSheet() {
  // v0.9.1325: see saveSet — stability rule #5, one guard per writer.
  if (wizard.data._saveComplete) { console.warn('[Save] Blocked \u2014 this item was already saved'); return; }

  const d = wizard.data;
  const linkedItem = (d.is_linkedItem || '').trim();
  // Sheet number is optional — fall back to picked item ID or auto-generate
  const sheetNum = (d.is_sheetNum || '').trim()
    || (d.is_pick ? d.is_pick.id : '')
    || (linkedItem ? linkedItem + '-IS' : 'IS-' + Date.now());

  // Resolve Group ID — if user opted to group with the collection item
  let resolvedGroupId = '';
  // v0.9.2025: "Add a Piece to Group" names the exact copy; otherwise the first
  // owned row with the number, as before. Either way the group comes from
  // rrGroupIdForCopy, which writes a NEW group onto the item too — before, an
  // ungrouped item's sheet got a group ID its item never held.
  const _isAim = _rrAddPieceTarget(d, linkedItem);
  if (d.is_groupChoice === 'Yes') {
    const found = _isAim ? _isAim.pd : _findCollectionItemByNum(linkedItem);
    if (found) resolvedGroupId = rrGroupIdForCopy(found, linkedItem);
  }

  // Photo handling — use group folder if grouped, otherwise IS Photos folder
  let photoLink = '';
  const photoObj = d.is_photos || {};
  if (Object.keys(photoObj).some(k => photoObj[k]?.file)) {
    const _pTotal = Object.keys(photoObj).filter(k => photoObj[k]?.file).length; let _pTried = 0;   // v0.9.2048 (C17)
    try {
      await driveEnsureSetup();
      let parentFolderId;
      if (resolvedGroupId) {
        // Place photos in the group's Drive folder (same as where train item photos live)
        const groupFolderName = linkedItem;
        if (!driveCache.groupFolders) driveCache.groupFolders = {};
        if (!driveCache.groupFolders[groupFolderName]) {
          driveCache.groupFolders[groupFolderName] = await driveFindOrCreateFolder(groupFolderName, driveCache.vaultId);
        }
        parentFolderId = driveCache.groupFolders[groupFolderName];
      } else {
        if (!driveCache.isPhotosId) {
          driveCache.isPhotosId = await driveFindOrCreateFolder('Instruction Sheet Photos', driveCache.vaultId);
        }
        parentFolderId = driveCache.isPhotosId;
      }
      const folderName = linkedItem ? linkedItem + ' - ' + sheetNum : sheetNum;
      const isFolderId = await driveFindOrCreateFolder(folderName, parentFolderId);
      photoLink = 'https://drive.google.com/drive/folders/' + isFolderId;
      for (const [viewKey, fileObj] of Object.entries(photoObj)) {
        if (!fileObj?.file) continue;
        const fname = folderName + ' ' + viewKey + '.' + (fileObj.file.name.split('.').pop() || 'jpg');
        await driveUploadPhoto(fileObj.file, fname, isFolderId).catch(e => rrPhotoMissed(e, 'instruction sheet photo')); _pTried++;
      }
    } catch(e) { rrPhotoMissed(e, 'instruction sheet photo folder', _pTotal - _pTried); }
  }

  // Session 154: a sheet is now a normal My Collection item. Grouped (linked
  // to an item) -> {linkedItem}-IS so it folds like a box; standalone ->
  // {sheetNum}-IS so it stays recognizable and counts. Form code -> notes.
  const isStandaloneInvId = nextInventoryId();
  const _isItemNum = (resolvedGroupId && linkedItem)
    ? linkedItem + '-IS'
    : (/-IS$/i.test(String(sheetNum)) ? String(sheetNum) : sheetNum + '-IS');
  let _isNotes = (resolvedGroupId && linkedItem) ? ('Instruction Sheet for ' + linkedItem) : '';
  if (d.is_notes) _isNotes += (_isNotes ? ' \u00B7 ' : '') + String(d.is_notes).trim();
  if (d.is_formCode) _isNotes += (_isNotes ? ' \u00B7 ' : '') + 'Form ' + d.is_formCode;
  const row = buildPersonalRow({
    itemNum: _isItemNum,
    condition: d.is_condition || '',
    priceItem: d.is_pricePaid || '',
    photoItem: photoLink || '',
    notes: _isNotes,
    userEstWorth: d.is_estValue || '',
    matchedTo: linkedItem || '',
    yearMade: d.is_year || '',
    inventoryId: isStandaloneInvId,
    groupId: resolvedGroupId || '',
    // v0.9.2025: a sheet added to a copy's group carries that copy's era and maker
    era: _isAim ? (_isAim.pd.era || undefined) : undefined,
    manufacturer: _isAim ? (_isAim.pd.manufacturer || undefined) : undefined,
  });
  try {
    const _apRowIS = await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [row]);
    state.personalData[isStandaloneInvId] = rrSavedRecord(row, _apRowIS || 0, {
      row: _apRowIS || 0, itemNum: _isItemNum, variation: '',   // v0.9.1196: 0 = honestly unknown, never a fake row
      status: 'Owned', owned: true,
      condition: d.is_condition||'', notes: _isNotes,
      photoItem: photoLink || '', matchedTo: linkedItem || '',
      priceItem: d.is_pricePaid||'', userEstWorth: d.is_estValue||'', yearMade: d.is_year||'',
      inventoryId: isStandaloneInvId, groupId: resolvedGroupId || '',
    });
    _stampSaved(state.personalData[isStandaloneInvId]);
    // v0.9.2072 (PLAN_2026-10-30_INBOX_PAPER_SAVES.md): an Instruction Sheet is a
    // Collection row like a train, so an add from the Photo Inbox hands its
    // photos over the same way: hold checked, re-keyed to the sheet's number,
    // armed — the background mover files them into this row. It never did.
    try {
      if (d._pinStagedNum) {
        if (typeof rrPinEnsureStaged === 'function')
          rrPinEnsureStaged(d._pinStagedNum, (d._addPhotoDriveIds && d._addPhotoDriveIds.length) ? d._addPhotoDriveIds : [d._addPhotoDriveId]);
        if (typeof rrPinRekeyStaged === 'function') rrPinRekeyStaged(d._pinStagedNum, _isItemNum);
        if (typeof rrPinSetPhotoSaved === 'function') rrPinSetPhotoSaved(_isItemNum);
      }
    } catch (ePhIS) {}
    showToast('✓ Instruction Sheet ' + (sheetNum || _isItemNum) + ' saved!');
    d._saveComplete = true;   // v0.9.689: closeWizard's discard-guard must not fire after a real save
    closeWizard();
    buildDashboard();
    renderBrowse();
    _rrAddPieceRepaint(d);   // v0.9.2025
  } catch(e) {
    showToast(rrSaveError(e, 'your item'), 5000, true);
  }
}

async function _saveCatalogFromPaper() {
  // v0.9.1325: see saveSet — stability rule #5, one guard per writer.
  if (wizard.data._saveComplete) { console.warn('[Save] Blocked \u2014 this item was already saved'); return; }

  const d = wizard.data;
  const picked = d.eph_catalogPick;
  const subType = d.eph_paperSubType || '';
  const year = picked ? (picked.year || '') : (d.eph_year || '');
  const title = picked ? picked.title : (d.eph_title || [year, subType, 'Catalog'].filter(Boolean).join(' '));

  // Simplify sub-type to catalog type for item number generation
  const _ctMap = {
    'Consumer Postwar':'Consumer', 'Consumer Pre-war':'Consumer',
    'Advance/Dealer':'Advance', 'Display':'Other', 'Accessory':'Other',
    'HO':'Other', 'Science/Other':'Other'
  };
  const simpleType = _ctMap[subType] || subType || 'Other';
  const itemNum = generateEphemeraItemNum('catalogs', year, simpleType);

  // Upload photos if any
  let photoFolderLink = '';
  const photoObj = d.eph_photos || {};
  const hasPhotos = Object.values(photoObj).some(v => v && v.file);
  if (hasPhotos) {
    const _pTotal = Object.values(photoObj).filter(v => v && v.file).length; let _pTried = 0;   // v0.9.2048 (C17)
    try {
      await driveEnsureSetup();
      // v0.9.1389 — same split as saveEphemeraItem, one flow over. "Catalog"
      // is one of the paper types reachable from the Photo Inbox's numberless
      // door, so leaving this on its own "Catalog Photos" tree would reproduce
      // Brad's exact bug for anyone who picks Catalog instead of Drawing.
      // One pile, named by item number, and the row points at it.
      const catFolderId = await driveEnsureItemFolder(itemNum);
      const folderName = title.substring(0, 60);
      photoFolderLink = driveFolderLink(catFolderId);
      for (const [viewKey, fileObj] of Object.entries(photoObj)) {
        if (!fileObj || !fileObj.file) continue;
        try {
          const fname = folderName + ' ' + viewKey + '.' + (fileObj.file.name.split('.').pop() || 'jpg');
          await driveUploadPhoto(fileObj.file, fname, catFolderId);
        } catch(e) { rrPhotoMissed(e, 'catalog photo'); }
        _pTried++;
      }
    } catch(e) { rrPhotoMissed(e, 'catalog photo folder', _pTotal - _pTried); }
  }

  // v0.9.795 (Brad's GM50 dwgs): the drivePhotos step uploads AS YOU ADD and
  // stores the Drive FOLDER LINK per view — this save only looked for raw
  // files, so the photo column stayed blank ("No Photos Uploaded") while the
  // photos sat in Drive. Use the step's link when no raw files are present.
  if (!photoFolderLink) {
    var _upl = Object.values(photoObj).find(function (v) { return typeof v === 'string' && v.indexOf('drive.google.com') >= 0; });
    if (_upl) photoFolderLink = _upl;
  }

  // v0.9.2072: photos this add brought from the Photo Inbox go into the same
  // per-number folder (the Catalogs tab is never read by the background mover):
  // the folder now, the move once the row is saved; the row points at the folder
  // when it had no link of its own.
  const _inboxCat = await _rrInboxPhotosPrep(d, async function () { await driveEnsureSetup(); return driveEnsureItemFolder(itemNum); });
  if (!photoFolderLink && _inboxCat && _inboxCat.link) photoFolderLink = _inboxCat.link;

  // Build row matching Catalogs tab layout: ItemID, Type, Year, HasMailer, Condition, PricePaid, EstValue, DateAcq, Notes, PhotoLink
  const row = [
    itemNum,
    subType || '',
    year,
    '',                         // Has Envelope/Mailer — not asked in paper flow
    d.eph_condition || '',
    d.eph_pricePaid || '',
    d.eph_estValue || '',
    d.eph_dateAcquired || '',
    d.eph_notes || '',
    photoFolderLink,
  ];
  try {
    await ensureEphemeraSheets(state.personalSheetId);
    await sheetsAppend(state.personalSheetId, 'Catalogs!A:J', [row]);
    await _rrInboxPhotosFile(d, _inboxCat, itemNum);   // v0.9.2072: the row is saved — now the photos move
    // Reload catalog data from sheet
    if (!state.ephemeraData) state.ephemeraData = {};
    if (!state.ephemeraData.catalogs) state.ephemeraData.catalogs = {};
    try {
      const freshCat = await sheetsGet(state.personalSheetId, 'Catalogs!A3:J');
      state.ephemeraData.catalogs = {};
      (freshCat.values || []).forEach((r, idx) => {
        if (!r[0] || r[0] === 'Item ID' || r[0] === 'Type' || r[0] === 'Catalogs') return;
        // Row-builder String coercion (memory rule).
        const _s = (v) => (v !== null && v !== undefined && v !== '') ? String(v) : '';
        const key = idx + 3;
        const catType2 = _s(r[1]); const year2 = _s(r[2]);
        const t = [year2, catType2, 'Catalog'].filter(Boolean).join(' ');
        state.ephemeraData.catalogs[key] = {
          row: key, itemNum: _s(r[0]), title: t,
          catType: catType2, year: year2, hasMailer: _s(r[3]) || 'No',
          condition: _s(r[4]), pricePaid: _s(r[5]), estValue: _s(r[6]), dateAcquired: _s(r[7]),
          notes: _s(r[8]), photoLink: _s(r[9]),
        };
      });
      // Session 115: the re-fetch wipes any _savedAt we might have set pre-fetch.
      // Stamp it on the entry whose itemNum matches the one we just saved so the
      // Dashboard's Recent Additions card puts this catalog at the top.
      Object.values(state.ephemeraData.catalogs).forEach(function(c) {
        if (c && c.itemNum === itemNum) _stampSaved(c);
      });
    } catch(e) {
      const newKey = Date.now();
      state.ephemeraData.catalogs[newKey] = {
        row: newKey, itemNum, title,
        catType: subType, year, hasMailer: '',
        condition: d.eph_condition || '', pricePaid: d.eph_pricePaid || '',
        estValue: d.eph_estValue || '', dateAcquired: d.eph_dateAcquired || '',
        notes: d.eph_notes || '', photoLink: photoFolderLink,
      };
      _stampSaved(state.ephemeraData.catalogs[newKey]);
    }
    showToast('✓ ' + title + ' saved!');
    d._saveComplete = true;   // v0.9.2072: a real save — the close must not treat it as abandoned
    _doCloseWizard();
    buildDashboard();
    populateFilters();
    renderBrowse();
  } catch(e) {
    showToast(rrSaveError(e, 'your item'), 5000, true);
  }
}

async function saveEphemeraItem() {
  // v0.9.1325: see saveSet — stability rule #5, one guard per writer.
  if (wizard.data._saveComplete) { console.warn('[Save] Blocked \u2014 this item was already saved'); return; }

  const d = wizard.data;
  const tab = wizard.tab;
  // v0.9.1843: a known section (EPHEMERA_TABS, config.js) or one of the
  // user's own tabs — anything else has nowhere to go. (Since v0.9.990 the
  // row is written to My Collection, so this is only the "is it a real
  // tab" guard; the legacy tab name is never written to.)
  const _ephDef = (typeof ephTab === 'function') ? ephTab(tab) : null;
  const _userTab = (state.userDefinedTabs||[]).find(t => t.id === tab);
  const sheetName = (_ephDef && _ephDef.sheetTab) || (_userTab && _userTab.label) || null;
  if (!sheetName) { closeWizard(); return; }

  const ephItemNum = tab === 'paper'
    ? generatePaperItemNum(d.eph_paperType || '', d.eph_year || '')
    : generateEphemeraItemNum(tab, d.eph_year || '', '');

  // Upload photos if any
  let photoFolderLink = '';
  const photoObj = d.eph_photos || {};
  const hasPhotos = Object.values(photoObj).some(v => v && v.file);
  if (hasPhotos) {
    const _pTotal = Object.values(photoObj).filter(v => v && v.file).length; let _pTried = 0;   // v0.9.2048 (C17)
    try {
      await driveEnsureSetup();
      // ══ v0.9.1389 — ONE PILE, AND THE ROW POINTS AT IT ═══════════════════
      //
      // This used to upload into "Ephemera Photos / <title>" while photos
      // arriving from the Photo Inbox filed into the normal item-folder tree
      // under the generated number. Two different homes for one item's
      // pictures — and because _flushPending only writes its link when the row
      // has none, the row kept THIS link and the inbox photos ended up in a
      // folder nothing pointed at. Silent, and unrecoverable for photos with no
      // other copy, which is exactly what Brad's drawings are.
      //
      // Brad's call, asked and answered: paper items file where every other
      // item files, named by item number. Old items keep their existing links —
      // this changes where NEW photos land, it does not move anything.
      const itemFolderId = await driveEnsureItemFolder(ephItemNum);
      const folderTitle = (d.eph_title || ephItemNum).substring(0, 60);
      photoFolderLink = driveFolderLink(itemFolderId);
      for (const [viewKey, fileObj] of Object.entries(photoObj)) {
        if (!fileObj || !fileObj.file) continue;
        try {
          const ext = fileObj.file.name.split('.').pop() || 'jpg';
          await driveUploadPhoto(fileObj.file, folderTitle + ' ' + viewKey + '.' + ext, itemFolderId);
        } catch(e) { rrPhotoMissed(e, 'paper item photo'); }
        _pTried++;
      }
    } catch(e) { rrPhotoMissed(e, 'paper item photo folder', _pTotal - _pTried); }
  }

  // v0.9.795 (Brad's GM50 dwgs): the drivePhotos step uploads AS YOU ADD and
  // stores the Drive FOLDER LINK per view — this save only looked for raw
  // files, so the photo column stayed blank ("No Photos Uploaded") while the
  // photos sat in Drive. Use the step's link when no raw files are present.
  if (!photoFolderLink) {
    var _upl = Object.values(photoObj).find(function (v) { return typeof v === 'string' && v.indexOf('drive.google.com') >= 0; });
    if (_upl) photoFolderLink = _upl;
  }

  // ── v0.9.990 (unified inventory Phase 3): every ephemera flow saves into
  // the ONE inventory (My Collection tab / PERSONAL_SCHEMA) instead of its
  // own tab. The tailored wizard questions stay; only the destination
  // changed. Old tabs are LEGACY-renamed and no longer written.
  // The Type written is the section's `type` from the ONE definition
  // (EPHEMERA_TABS, config.js — v0.9.1843: the fourth section writes
  // "Memorabilia"; it wrote "Other Lionel" until v0.9.1842, which the
  // definition's `reads` still accepts). NOTE: never plain 'Other' — the
  // manual-add wizard uses 'Other' for off-catalog TRAIN oddballs, which
  // must stay under Trains.
  const _uniItemType = (_ephDef && _ephDef.type) || ((_userTab && _userTab.label) || 'Other');
  const _uniSubType = (d.eph_paperType || '') + (d.eph_paperSubType ? ' — ' + d.eph_paperSubType : '');
  // Description = title, with the free-text description folded in after it
  const _uniDesc = [d.eph_title || '', d.eph_description || ''].filter(Boolean).join(' — ');
  // Category-specific extras that have no schema column fold into notes
  const _noteParts = [];
  if (d.eph_notes) _noteParts.push(d.eph_notes);
  if (d.eph_itemNumRef) _noteParts.push('For item ' + d.eph_itemNumRef);
  if (d.eph_quantity && String(d.eph_quantity) !== '1') _noteParts.push('Qty ' + d.eph_quantity);
  if (tab === 'mockups') {
    if (d.eph_productionStatus) _noteParts.push('Production status: ' + d.eph_productionStatus);
    if (d.eph_material) _noteParts.push('Material: ' + d.eph_material);
    if (d.eph_dimensions) _noteParts.push('Dimensions: ' + d.eph_dimensions);
    if (d.eph_provenance) _noteParts.push('Provenance: ' + d.eph_provenance);
    if (d.eph_lionelVerified) _noteParts.push('Lionel verified: ' + d.eph_lionelVerified);
  }
  const _uniInvId = (typeof nextInventoryId === 'function') ? String(nextInventoryId()) : '';
  const row = buildPersonalRow({
    itemNum: ephItemNum,
    manufacturer: String(d.eph_manufacturer || '').trim(),   // 2026-11-03: what the collector entered (the paper step shows Lionel there to start) — never a hidden default
    itemType: _uniItemType,
    subType: _uniSubType,
    condition: d.eph_condition || '',
    userEstWorth: d.eph_estValue || '',
    notes: _noteParts.join(' — '),
    priceItem: d.eph_pricePaid || '',
    photoItem: photoFolderLink,
    datePurchased: d.eph_dateAcquired || '',
    yearMade: d.eph_year || '',
    inventoryId: _uniInvId,
    era: 'Manual',
    description: _uniDesc,
  });

  try {
    const actualRow = await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [row]);
    // Add to local state as a regular owned collection item
    const pdObj = rrSavedRecord(row, actualRow, {
      row: actualRow, status: 'Owned', owned: true,
      itemNum: ephItemNum, variation: '',
      manufacturer: String(d.eph_manufacturer || '').trim(),
      itemType: _uniItemType, subType: _uniSubType,
      condition: d.eph_condition || '', userEstWorth: d.eph_estValue || '',
      notes: _noteParts.join(' — '), priceItem: d.eph_pricePaid || '',
      photoItem: photoFolderLink, datePurchased: d.eph_dateAcquired || '',
      yearMade: d.eph_year || '', inventoryId: _uniInvId, era: 'Manual',
      description: _uniDesc,
      dateAdded: rrToday(),
    });
    _stampSaved(pdObj);
    state.personalData[_uniInvId || (ephItemNum + '||' + actualRow)] = pdObj;
    if (typeof _cachePersonalData === 'function') _cachePersonalData();
    // v0.9.1278 (Brad's framed Southern poster): this add may have STARTED on
    // an inbox review card, whose staged photo note is keyed by the number
    // typed there — while this row just saved under the generated number.
    // Re-key the note to the row's real number, then arm it: the inbox
    // photos file into this entry exactly like a train add's, and the row's
    // photo link is written by the same flush that handles every other add.
    try {
      if (d._pinStagedNum) {
        if (typeof rrPinEnsureStaged === 'function')   // v0.9.2053: the safety net (see the collection save)
          rrPinEnsureStaged(d._pinStagedNum, (d._addPhotoDriveIds && d._addPhotoDriveIds.length) ? d._addPhotoDriveIds : [d._addPhotoDriveId]);
        if (typeof rrPinRekeyStaged === 'function') rrPinRekeyStaged(d._pinStagedNum, ephItemNum);
        if (typeof rrPinSetPhotoSaved === 'function') rrPinSetPhotoSaved(ephItemNum);
      }
    } catch (ePh) {}
    buildDashboard();  // Session 174: refresh Items-I-Own + Collection Value so the new item counts immediately
    showToast('✓ ' + (d.eph_title||'Item') + ' saved!');
    d._saveComplete = true;   // v0.9.689
    closeWizard();
    if (state.filters.owned) renderBrowse();
  } catch(e) {
    showToast(rrSaveError(e, 'your item'), 5000, true);
  }
}

async function savePhotoOnlyUpdate() {
  // v0.9.1325: see saveSet — stability rule #5, one guard per writer.
  if (wizard.data._saveComplete) { console.warn('[Save] Blocked \u2014 this item was already saved'); return; }

  const d = wizard.data;
  const pdKey = d._updatePdKey;
  if (!pdKey || !state.personalData[pdKey]) {
    closeWizard(); return;
  }
  const pd = state.personalData[pdKey];
  // v0.9.695: self-heal fake row numbers (99999 placeholders from older saves)
  if (typeof _healPdRow === 'function') { try { await _healPdRow(pd); } catch (eH) {} }
  // Get the folder link from whichever photo step just ran
  const photoObj = d.photosItem || d.photosBox || {};
  const folderLink = Object.values(photoObj).find(v => v) || '';
  if (folderLink && pd.row) {
    // Write folder link to col J (index 9) of the existing row
    try {
      // STALEPAGE: user — the person's own save; a copy removed elsewhere closes this window and its page
      var _phOk = await rrVerifiedRowUpdate(state.personalSheetId, PERSONAL_TAB, pd.row, PERSONAL_TAB + '!' + personalColLetter('photoItem') + pd.row, [[folderLink]], { num: pd.itemNum || '', invId: pd.inventoryId || '', user: true }, 'collection');
      if (_phOk) pd.photoItem = folderLink;
      try { if (typeof rrThumbBust === 'function') rrThumbBust(pd); } catch (eTB) {}   // v0.9.1201: photo set changed
      // v0.9.697: without this, the 2-hour personal-data cache reloads WITHOUT
      // the new photo link — "saved" data vanished on next app load (Brad).
      if (typeof _cachePersonalData === 'function') _cachePersonalData();
      if (_phOk) showToast('✓ Photos saved!');   // STALEPAGE: never "saved" over the refusal it just said
      // v0.9.696 (Brad): the detail page under the wizard is STALE — the new
      // photo never appeared at the bottom until back-and-reopen. Re-render.
      try {
        var _dp = document.getElementById('page-itemdetail');
        if (_dp && _dp.classList.contains('active') && typeof rrDetailRepaint === 'function') {
          rrDetailRepaint(0);   // v0.9.1765: by identity, not by remembered position
        }
      } catch (eRR) {}
    } catch(e) {
      showToast(rrSaveError(e, 'your item'), 5000, true);
    }
  } else {
    showToast('✓ Photos uploaded!');
  }
  d._saveComplete = true;   // v0.9.689
  closeWizard();
  // Refresh camera icons on current browse view. emptycam (2026-12-01): the old
  // cam-<num>-<var> ids no longer existed anywhere (rows are keyed by copy now), so
  // this showed nothing. The folder just got pictures: forget any shared read of it,
  // and show this folder's cameras now (the next list draw asks the folder afresh).
  if (folderLink) {
    if (typeof rrFolderReadForget === 'function') rrFolderReadForget(folderLink);
    var rrEndsWith = function (s, t) { return s.length >= t.length && s.slice(s.length - t.length) === t; };
    try {
      document.querySelectorAll('[data-rr-hascam]').forEach(function (el) {
        var on = (el.getAttribute('data-cam-link') === folderLink) || (pd && pd.inventoryId && rrEndsWith(String(el.getAttribute('data-rr-hascam') || ''), '-c' + String(pd.inventoryId).replace(/[^A-Za-z0-9_-]/g, '_')));
        if (on) el.style.display = 'inline';
      });
    } catch (eCam) {}
  }
  // Bug 12 (Session 154): re-render the item detail page so the newly added
  // photo shows immediately instead of requiring a back-out / refresh.
  if (typeof rrDetailRepaint === 'function') {
    rrDetailRepaint(0);   // v0.9.1765: by identity, not by remembered position
  }
}

// Session 166: build a readable display name for a manually-entered item.
// Used when the item has no catalog number — the composed name is written to
// the item-number slot so it shows + reloads everywhere with no extra wiring.
// Custom name wins; otherwise maker + road + type + #road-number, falling back
// to description when there is no road and no number.
function _composeItemName(p) {
  p = p || {};
  var custom = (p.customName || '').toString().trim();
  if (custom) return custom;
  var mfr = (p.manufacturer || '').toString().trim();
  var road = (p.roadName || '').toString().trim();
  var type = (p.itemType || '').toString().trim();
  var num = (p.roadNumber || '').toString().trim().replace(/^#/, '');
  var desc = (p.description || '').toString().trim();
  var segs = [];
  if (mfr) segs.push(mfr);
  if (road) {
    segs.push(road);
    if (type) segs.push(type);
    if (num) segs.push('#' + num);
  } else {
    if (type) segs.push(type);
    if (num) segs.push('#' + num);
    else if (desc) segs.push(desc);
  }
  return segs.join(' \u00B7 ') || (mfr || 'Unnamed item');
}
if (typeof window !== 'undefined') window._composeItemName = _composeItemName;

// ── 2026-12-21 (wanthand, PLAN_2026-12-21_WANT_HAND_ENTRY.md) ─────────────────
// Customer Paul Harris: "I have tried twice to add an item to my Want List and it
// is ending up in my Collection." [stated] Brad 18:35 ET "Yes and emergency ship it".
// ONE writer of a new Want row (the hand-typed Want add below and "Move to Want
// List", app-collection.js): the row built from WISHLIST_HEADERS (never typed
// positions), appended, then put in memory as the loader reads it back.
// entry: { itemNum, variation, manufacturer, name, storeNum, itemType, priority,
// expectedPrice, targetCondition, notes, era }. Returns the entry (with its row) or throws.
async function rrWantAddRow(entry) {
  if (!state.personalSheetId) throw new Error('not signed in');
  var e = Object.assign({ variation: '', manufacturer: '', name: '', link: '', storeNum: '', itemType: '',
    priority: 'Medium', expectedPrice: '', targetCondition: '', notes: '', listType: 'Want', groupId: '', era: '' }, entry || {});
  e.itemNum = String(e.itemNum || '').trim();
  if (!e.itemNum) throw new Error('no item number');
  var row = rrWuBlankRow(), put = function (h, v) { var i = rrWuCol(h); if (i >= 0) row[i] = (v == null ? '' : String(v)); };
  put('Item Number', e.itemNum); put('Variation', e.variation); put('List Type', 'Want'); put('Priority', e.priority || 'Medium');
  put('Target Price', e.expectedPrice); put('Target Condition', e.targetCondition); put('Notes', e.notes);
  put('Manufacturer', e.manufacturer); put('Name', e.name); put('Link', e.link);
  put('Store Item #', e.storeNum); put('Item Type', e.itemType);
  // wantline: the catalog line it came from — never on an own item (no catalog row)
  if (typeof rrWantIsOwn === 'function' && rrWantIsOwn(e)) e.era = '';
  put('Era', e.era);
  var ap = await sheetsAppend(state.personalSheetId, rrWuAppendRange(), [row]);
  e.row = ap || 0;
  state.wantData[e.itemNum + '|' + (e.variation || '')] = e;
  return e;
}
// An own Want item's number: a code the app makes, never shown (the addlink one,
// RR_ADD_LINK.ownCode) — unique on every device.
function _rrWantOwnCode() {
  if (typeof _alNewCode === 'function') { try { return _alNewCode(); } catch (e) {} }
  var pre = ((typeof window !== 'undefined' && window.RR_ADD_LINK) || {}).ownCode || 'LINK-';
  for (var i = 0; i < 50; i++) {
    var c = pre + (Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).toUpperCase();
    if (!(state.wantData || {})[c + '|']) return c;
  }
  return pre + Date.now().toString(36).toUpperCase() + String(Math.random()).slice(2, 8);
}
// An own item's Name: the name the collection would give it, without the maker
// (the Want list shows the maker in its own column).
function rrWantOwnName(p) {
  p = p || {};
  var custom = String(p.customName || '').trim();
  if (custom) return custom;
  var composed = (typeof _composeItemName === 'function')
    ? _composeItemName({ manufacturer: '', roadName: p.roadName, itemType: p.itemType, roadNumber: p.roadNumber, description: p.description })
    : '';
  if (composed && composed !== 'Unnamed item') return composed;
  return String(p.description || '').trim() || String(p.storeNum || '').trim()
    || (((typeof window !== 'undefined' && window.RR_WANT_HAND) || {}).unnamed || 'Unnamed item');
}
// review: the words the Name leaves out — the description he typed (required), the
// scale, his own notes — kept in the Want row's Notes, never thrown away.
function rrWantOwnNotes(name, description, gauge, notes) {
  var out = [], n = String(name || '').toLowerCase();
  var desc = String(description || '').trim();
  if (desc && n.indexOf(desc.toLowerCase()) < 0) out.push(desc);
  var g = String(gauge || '').trim();
  if (g) out.push(String(((typeof window !== 'undefined' && window.RR_WANT_HAND) || {}).scaleWord || 'Scale') + ': ' + g);
  var own = String(notes || '').trim();
  if (own) out.push(own);
  return out.join(' \u00B7 ').slice(0, 500);
}
// The Want add's hand-typed item (the steps in getSteps('want')). ONE own Want row.
async function _saveWantOwnItem() {
  var d = wizard.data;
  if (d._saveComplete) { console.warn('[Save] Blocked \u2014 this item was already saved'); return; }
  if (d._wantOwnSaving) return;   // one save at a time (stability rule 4)
  if (typeof rrAddAllowed === 'function' && !rrAddAllowed('want')) return;
  var W = (typeof window !== 'undefined' && window.RR_WANT_HAND) || {};
  d._wantOwnSaving = true;
  try {
    var num = (typeof _normalizeEnteredItemNum === 'function') ? _normalizeEnteredItemNum(d.manualItemNum || '') : String(d.manualItemNum || '').trim();
    var mfr = String(d.manualManufacturer || '').trim();
    var type = String(d.manualItemType || '').trim();
    var group = (typeof _alTypeOk === 'function') ? _alTypeOk(type) : type;
    var name = rrWantOwnName({ customName: d.manualCustomName, roadName: d.manualRoadName, itemType: type,
      roadNumber: d.manualRoadNumber, description: d.manualDesc, storeNum: num });
    var e = await rrWantAddRow({
      itemNum: _rrWantOwnCode(), manufacturer: mfr, name: String(name).slice(0, 200), storeNum: String(num).slice(0, 30),
      notes: rrWantOwnNotes(name, d.manualDesc, d.manualGauge, ''),
      itemType: group, priority: d.priority || 'Medium', expectedPrice: d.expectedPrice || '',
      targetCondition: (d.targetCondition != null && d.targetCondition !== '') ? String(d.targetCondition) : '',
    });
    d._saveComplete = true;   // a real save — closeWizard must not ask "discard?"
    closeWizard();
    try { if (typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (eC) {}   // review: as addlink — a reload shows it
    try { if (typeof buildWantPage === 'function') buildWantPage(); } catch (eW) {}
    try { if (typeof buildUpgradePage === 'function') buildUpgradePage(); } catch (eU) {}
    try { if (typeof buildDashboard === 'function') buildDashboard(); } catch (eD) {}
    setTimeout(function () {
      try { if (typeof buildUpgradePage === 'function') buildUpgradePage(); } catch (eU2) {}
      try { if (typeof buildDashboard === 'function') buildDashboard(); } catch (eD2) {}
    }, 250);
    showToast(String(W.saved || '\u2713 {name} added to your Want list').replace('{name}', e.name));
  } catch (err) {
    showToast(rrSaveError(err, 'your Want list'), 5000, true);   // the helper is a top-level function (write-outbox.js) — no raw-text fallback
  } finally {
    d._wantOwnSaving = false;
  }
}
if (typeof window !== 'undefined') {
  window.rrWantAddRow = rrWantAddRow; window.rrWantOwnName = rrWantOwnName;
  window._saveWantOwnItem = _saveWantOwnItem; window._rrWantOwnCode = _rrWantOwnCode; window.rrWantOwnNotes = rrWantOwnNotes;
}

async function _saveManualEntry() {
  // v0.9.1325: see saveSet — stability rule #5, one guard per writer.
  if (wizard.data._saveComplete) { console.warn('[Save] Blocked \u2014 this item was already saved'); return; }
  // 2026-12-21 (wanthand): the backstop — a Want add is never written to My Collection
  if (wizard.tab === 'want') { await _saveWantOwnItem(); return; }

  const d = wizard.data;
  const itemNum = _normalizeEnteredItemNum(d.manualItemNum || '');
  // Session 166: item number is optional now — no-number items get an
  // auto-generated display name (see displayId below).

  const manufacturer = (d.manualManufacturer || '').trim();
  const itemType = d.manualItemType || '';
  const description = (d.manualDesc || '').trim();
  const year = (d.manualYear || '').trim();
  const condition = d.manualCondition || '';
  const hasBox = d.manualHasBox || 'No';
  const boxCond = hasBox === 'Yes' ? (d.manualBoxCond || '') : '';
  // 2026-12-28 (isyesno2): the answers the add asked / started on (wizard-steps.js
  // manual path) — never a hard-coded No. A Yes sheet becomes the same grouped
  // {item}-IS piece a catalog add makes (saveWizardItem), unless one is recorded.
  const _noSheetM = (typeof _wizManualNoSheet === 'function') && _wizManualNoSheet(d);   // review: catalog / paper / science sets — No for both
  const hasIS = (!_noSheetM && d.manualHasIS === 'Yes') ? 'Yes' : 'No';
  const isError = (!_noSheetM && d.manualIsError === 'Yes') ? 'Yes' : 'No';
  const _isPieceComingM = hasIS === 'Yes' && !d._hasISExisting;
  const notes = (d.manualNotes || '').trim();
  const priceItem = d.priceItem || '';
  const userEstWorth = d.userEstWorth || '';
  const datePurchased = d.datePurchased || '';
  const location = d.location || '';
  const roadName = (d.manualRoadName || '').trim();
  const roadNumber = (d.manualRoadNumber || '').trim();
  const customName = (d.manualCustomName || '').trim();
  // For a no-number item this composed name is stored in the item-number
  // slot so it displays + reloads with no extra wiring.
  const _composedName = _composeItemName({ manufacturer: manufacturer, roadName: roadName, itemType: itemType, roadNumber: roadNumber, description: description, customName: customName });
  const displayId = itemNum || _composedName;
  // v0.9.2001: the photo step already took this item's inventory number when
  // the first photo was uploaded (wizard-photos.js, d._photoInventoryId) and
  // filed the pictures under it. Taking a fresh number here saved the row one
  // HIGHER than its photos — measured on Brad's Drive: the I. C. RR Lantern is
  // 307 with its photos in "306"; RMT-92499-402, 30-9107, Pittman and 6-24177
  // the same. Same order as the catalog save (_engineInvId below).
  const invId = String(d._existingInventoryId || d._photoInventoryId || nextInventoryId());
  // review: "Add Another Item" — the new item joins the copy's group (the catalog save's order, rrAddToGroupId)
  const _atgM = (typeof rrAddToGroupId === 'function') ? rrAddToGroupId(d) : '';
  const groupIdM = _atgM || d._existingGroupId || (_isPieceComingM ? ('GRP-' + String(itemNum || 'MAN').replace(/\s+/g, '') + '-' + Date.now()) : '');

  // Photos: the manualPhotos drivePhotos step uploads LIVE and stores links on
  // d.manualPhotos — read those first (v0.9.694: they were being thrown away;
  // only the legacy d._drivePhotos field was consulted, which nothing fills).
  let photoLink = '';
  const _mp = d.manualPhotos || {};
  photoLink = Object.values(_mp).find(function (v) { return v; }) || '';
  if (!photoLink && d._drivePhotos && d._drivePhotos.length > 0) {
    // v0.9.1592 (Session 87 offline audit): same disease as Quick Entry —
    // a bare console.warn ate the photo. Offline skips the attempt; any
    // failure is SAID, with the way to recover.
    if (window._offlineMode || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      showToast('You\u2019re offline \u2014 the item will save, but its photo can\u2019t upload. Add the photo from the item\u2019s page when you\u2019re back online.', 5200, true);
    } else {
      try {
        photoLink = await driveUploadItemPhoto(d._drivePhotos[0].file || d._drivePhotos[0], displayId, 'MANUAL') || '';
      } catch(e) {
        console.warn('[Manual] Photo upload failed:', e);
        showToast('The photo did not upload \u2014 the item saved without it. Add it from the item\u2019s page later.', 5000, true);
      }
    }
  }

  // v0.9.1760 (Brad: "storing the description inside Notes as well is two copies
  // of the same sentence that can't stay in sync" — his 6-24177 carried the same
  // doubled sentence in BOTH fields). Notes used to be built as
  //     itemType — description | the user's own notes
  // so every add wrote a second copy of the description that went stale the
  // moment the description was edited. The item type is its own field and shows
  // as a badge on the card; the description is its own field. Notes is now only
  // what the user actually typed.

  // Construct row — Session 156 buildPersonalRow form
  const row = buildPersonalRow({
    itemNum: displayId,
    condition: condition,
    priceItem: priceItem,
    priceComplete: priceItem ? parseFloat(priceItem).toFixed(2) : '',
    hasBox: hasBox,
    boxCond: boxCond,
    photoItem: photoLink,
    notes: notes || '',
    datePurchased: datePurchased,
    purchasedFrom: d.purchasedFrom || '',
    userEstWorth: userEstWorth,
    yearMade: year,
    isError: isError,
    hasIS: hasIS,
    inventoryId: invId,
    groupId: groupIdM,
    location: location,
    ..._rrUserFieldValues(d),
    ...((typeof rrCmdIdSaveValues === 'function') ? rrCmdIdSaveValues(d) : {}),   // 2026-10-31: Command IDs (command-ids.js) — this item's own row only
    era: 'Manual',
    gauge: (d.manualGauge || '').trim(),
    manufacturer: manufacturer,
    itemType: itemType,
    roadName: roadName,
    roadNumber: roadNumber,
    description: description,
    customName: customName,
  });

  const _apRow = await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [row]);

  // Optimistic state update — v0.9.695: record the ACTUAL row (the fake 99999
  // made every later update on this item fail with a Sheets "exceeds grid
  // limits" 400 — Brad's abacus photo/description case).
  state.personalData[invId] = rrSavedRecord(row, _apRow || 0, {
    row: _apRow || 0, itemNum: displayId, variation: '',   // v0.9.1196
    status: 'Owned', owned: true,
    condition, allOriginal: '',
    priceItem, priceBox: '', priceComplete: row[PERSONAL_FIELD_INDEX.priceComplete],
    hasBox, boxCond,
    photoItem: photoLink, photoBox: '',
    notes: row[PERSONAL_FIELD_INDEX.notes],
    datePurchased, userEstWorth, purchasedFrom: d.purchasedFrom || '',
    matchedTo: '', setId: '',
    yearMade: year, isError: isError, errorDesc: '', hasIS: hasIS,
    quickEntry: false,
    inventoryId: invId, groupId: groupIdM,
    location,
    ..._rrUserFieldValues(d),
    ...((typeof rrCmdIdSaveValues === 'function') ? rrCmdIdSaveValues(d) : {}),
    itemType: itemType, roadName: roadName, roadNumber: roadNumber, description: description, customName: customName,
    era: 'Manual', manufacturer,
  });
  _stampSaved(state.personalData[invId]);

  // isyesno2: the instruction sheet as its own grouped piece, as the catalog add does
  if (_isPieceComingM) {
    try {
      const isInvIdM = nextInventoryId();
      const _isNumM = displayId + '-IS';
      const _isNotesM = 'Instruction Sheet for ' + displayId;
      const isRowM = buildPersonalRow({
        itemNum: _isNumM,
        notes: _isNotesM,
        datePurchased: datePurchased, purchasedFrom: d.purchasedFrom || '',
        matchedTo: displayId,
        inventoryId: isInvIdM,
        groupId: groupIdM,
        era: 'Manual',
        manufacturer: manufacturer,
      });
      const _isApRowM = await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [isRowM]);
      state.personalData[isInvIdM] = rrSavedRecord(isRowM, _isApRowM || 0, {
        row: _isApRowM || 0, itemNum: _isNumM, variation: '',
        status: 'Owned', owned: true,
        notes: _isNotesM, matchedTo: displayId,
        inventoryId: isInvIdM, groupId: groupIdM,
        era: 'Manual', manufacturer,
      });
      _stampSaved(state.personalData[isInvIdM]);
    } catch (e) { rrSaveMissed(e, 'the instruction sheet'); }
  }
  if (_atgM && typeof _rrAddToGroupRepaint === 'function') { try { _rrAddToGroupRepaint(d); } catch (eRG) {} }   // as the catalog save (v0.9.2029)

  // v0.9.2053 (Mike's audit — the likeliest root of his first report, "Photos
  // get uploaded but I get message that the app hasn't finished saving them"):
  // an add from the Photo Inbox that became a HAND-MADE entry (a maker spelled
  // "M.T.H.", a number the catalog didn't have yet) saved its row — and never
  // armed the inbox's hold. The photos stayed in the inbox, never reached the
  // item, and every retry said the add "has not finished saving". The manual
  // save now does what the catalog and paper saves do: hold checked, re-keyed
  // to the number the row carries, armed — and the photos file into this item.
  try {
    if (d._pinStagedNum) {
      if (typeof rrPinEnsureStaged === 'function')
        rrPinEnsureStaged(d._pinStagedNum, (d._addPhotoDriveIds && d._addPhotoDriveIds.length) ? d._addPhotoDriveIds : [d._addPhotoDriveId]);
      if (typeof rrPinRekeyStaged === 'function') rrPinRekeyStaged(d._pinStagedNum, displayId);
      if (typeof rrPinSetPhotoSaved === 'function') rrPinSetPhotoSaved(displayId);
    }
  } catch (ePhM) {}

  // 2026-12-02 (addlink, PLAN_2026-12-02_ADD_FROM_A_LINK.md): Got It on an own
  // Want item (a store link the catalog has no row for) is saved HERE, as a hand
  // entry — it comes off the Want list exactly as a catalog Got It does.
  if (d._fromWantList && d._fromWantKey) {
    _wsTakeOffWant(d._fromWantKey);
    try { if (typeof buildUpgradePage === 'function') buildUpgradePage(); } catch (eWU) {}
  }
  _cachePersonalData();
  d._saveComplete = true;   // v0.9.689: was throwing "cancel and discard?" AFTER a successful manual save
  closeWizard();
  showToast('\u2713 ' + itemNum + ' saved (manual entry)');
  buildDashboard();
  renderBrowse();
}

// Save Science Set or Construction Set to dedicated personal sheet tab
async function _saveScienceConstructionItem(sheetTabName, stateKey) {
  // v0.9.1325: see saveSet — stability rule #5, one guard per writer.
  if (wizard.data._saveComplete) { console.warn('[Save] Blocked \u2014 this item was already saved'); return; }

  const d = wizard.data;
  const master = wizard.matchedItem || {};
  const itemNum = _normalizeEnteredItemNum(d.itemNum || '');
  const variation = String(d.variation || master.variation || '').trim();
  const description = master.description || master.roadName || master.itemType || '';
  const year = master.yearProd || d.yearMade || '';
  const condition = d.condition || 7;
  const allOriginal = d.allOriginal || '';
  const hasCase = d.hasBox || 'No';
  const caseCond = hasCase === 'Yes' ? (d.boxCond || '') : '';
  const pricePaid = d.priceItem || '';
  const estWorth = d.userEstWorth || '';
  const notes = d.notes || '';
  const dateAcquired = d.dateAcquired || d.datePurchased || '';
  const invId = nextInventoryId();
  const groupId = d._existingGroupId || '';

  // Photos
  let photoLink = '';
  const photoObj = d.photosItem || {};
  const hasPhotos = Object.values(photoObj).some(v => v && v.file);
  if (hasPhotos) {
    const _pTotal = Object.values(photoObj).filter(v => v && v.file).length; let _pTried = 0;   // v0.9.2048 (C17)
    try {
      await driveEnsureSetup();
      const folderName = itemNum + ' ' + (description || sheetTabName).substring(0, 40);
      if (!driveCache.vaultId) driveCache.vaultId = await driveFindOrCreateFolder('The Rail Roster - My Collection', 'root');
      const folderId = await driveFindOrCreateFolder(folderName, driveCache.vaultId);
      photoLink = 'https://drive.google.com/drive/folders/' + folderId;
      for (const [viewKey, fileObj] of Object.entries(photoObj)) {
        if (!fileObj || !fileObj.file) continue;
        const ext = fileObj.file.name.split('.').pop() || 'jpg';
        await driveUploadPhoto(fileObj.file, folderName + ' ' + viewKey + '.' + ext, folderId).catch(e => rrPhotoMissed(e, 'item photo')); _pTried++;
      }
    } catch(e) { rrPhotoMissed(e, 'item photo folder', _pTotal - _pTried); }
  }

  // v0.9.2072: photos this add brought from the Photo Inbox go into this
  // item's folder (the Science / Construction tabs are never read by the
  // background mover): the folder now, the move once the row is saved; the row
  // points at it when it had no link.
  const _inboxSc = await _rrInboxPhotosPrep(d, async function () {
    await driveEnsureSetup();
    if (!driveCache.vaultId) driveCache.vaultId = await driveFindOrCreateFolder('The Rail Roster - My Collection', 'root');
    return driveFindOrCreateFolder(itemNum + ' ' + (description || sheetTabName).substring(0, 40), driveCache.vaultId);
  });
  if (!photoLink && _inboxSc && _inboxSc.link) photoLink = _inboxSc.link;

  const row = [
    itemNum,           // A: Item Number
    variation,         // B: Variation
    description,       // C: Description
    year,              // D: Year
    String(condition), // E: Condition
    allOriginal,       // F: All Original
    hasCase,           // G: Has Case/Box
    caseCond,          // H: Case/Box Condition
    pricePaid,         // I: Price Paid
    estWorth,          // J: Est. Worth
    photoLink,         // K: Photo Link
    notes,             // L: Notes
    dateAcquired,      // M: Date Acquired
    invId,             // N: Inventory ID
    groupId,           // O: Group ID
  ];

  await ensureEphemeraSheets(state.personalSheetId);
  await sheetsAppend(state.personalSheetId, sheetTabName + '!A:O', [row]);
  await _rrInboxPhotosFile(d, _inboxSc, itemNum);   // v0.9.2072: the row is saved — now the photos move

  // Update local state
  const newKey = Date.now();
  state[stateKey][newKey] = {
    row: newKey, itemNum, variation, description, year,
    condition: String(condition), allOriginal, hasCase, caseCond,
    pricePaid, estValue: estWorth, photoLink, notes, dateAcquired,
    inventoryId: invId, groupId,
  };

  _cachePersonalData();
  d._saveComplete = true;   // v0.9.689
  closeWizard();
  showToast('\u2713 ' + itemNum + ' ' + description + ' saved!');
  buildDashboard();
  // Force re-render of current browse sub-tab so badge appears immediately
  if (typeof renderBrowse === 'function') renderBrowse();
  if (state._browseTab === 'science' && typeof renderMasterSubTab === 'function') renderMasterSubTab('science');
  if (state._browseTab === 'construction' && typeof renderMasterSubTab === 'function') renderMasterSubTab('construction');
}

// Push 1 (Session 154): strip prefixes a user may type into an item-number
// field — "mth No. 20-93699" -> "20-93699", "Lionel 736" -> "736" — so the
// stored item number is clean and can match the catalog. Only normalizes when
// there's whitespace AND the extracted token has digits (so a legit
// multi-word manual name like "Custom Caboose" is left alone).
// 2026-12-19 (numsave — hand-test T-2026-12-01-06 FAILED, HOLD nonumspace;
// [stated] Brad 2026-12-19 07:35 CT "Yes" → 07:39 CT "Yes" to building it):
// ONLY words IN FRONT of the number are a prefix. When the FIRST word already
// holds a digit, the value IS the number and is kept exactly as typed — real
// maker numbers carry a space ("12345 (Ser A1)", "21362 (Ser A1499)",
// "AC100 (Ser 1441)", "R36 *") and so do ~28,700 catalog numbers (Atlas
// "10 004 627", Micro-Trains "020 00 000"), which this used to cut to their
// first word ("12345", "10", "020"). A maker typed in front comes off and the
// number keeps everything after it ("Atlas 10 004 627" → "10 004 627"). A KW
// word ("KW15", Show KW numbers on) is a search word, never part of the number
// — such a value keeps the old answer, the number alone ("425 KW4" → "425").
// tests/numsave_tests.js.
function _normalizeEnteredItemNum(raw) {
  raw = (raw == null ? '' : raw).toString().trim();
  if (!raw || !/\s/.test(raw)) return raw;
  var words = raw.split(/\s+/);
  var hasKw = (typeof rrKwFromQuery === 'function') && words.some(function (w) { return !!rrKwFromQuery(w); });
  if (!hasKw && /\d/.test(words[0])) return raw;
  var tok = (typeof _extractSearchItemNum === 'function') ? _extractSearchItemNum(raw) : '';
  if (!tok || !/\d/.test(tok)) return raw;
  if (hasKw) return tok;
  for (var i = 1; i < words.length; i++) {
    if (words[i] === tok || (typeof rrNumBare === 'function' && rrNumBare(words[i]) === tok)) {
      return [tok].concat(words.slice(i + 1)).join(' ');
    }
    // numspace (2026-12-29): a number typed in parts reads as ONE number
    // ("Atlas 10 004 627" → 10004627, "101 00 821") — what is saved is still
    // what was typed, spaces and all, from that number on
    // (review R4: only for a number the reader took as one — never for loose single digits)
    for (var j = i + 2; typeof _rrSpacedNumOf === 'function' && _rrSpacedNumOf(words) === tok && j <= words.length; j++) {
      var part = words.slice(i, j);
      if (part.join('') === tok || part.join(' ') === tok) return words.slice(i).join(' ');
    }
  }
  return tok;
}

// wantline (2026-12-29): is this catalog row the number being saved? Every
// spelling the catalog lookup itself accepts (2343-P / 2343P, 01511 / 1511,
// 18319 / 6-18319, K-675402 / K675402, a Weaver car's own number).
function _rrRowIsNum(row, num) {
  try {
    var a = String((row && row.itemNum) || '').trim(), b = String(num || '').trim();
    if (!a || !b) return false;
    if (a === b) return true;
    if (typeof baseItemNum === 'function' && baseItemNum(a) === baseItemNum(b)) return true;
    if (typeof rrNumSame === 'function' && rrNumSame(a, b)) return true;
    if (typeof rrNumZeroTwin === 'function' && rrNumZeroTwin(a, b)) return true;
    if (typeof rrNumLooseTwin === 'function' && rrNumLooseTwin(row, b)) return true;
    if (typeof rrNumCarTwin === 'function' && rrNumCarTwin(row, b)) return true;
  } catch (e) {}
  return false;
}
async function saveWizardItem() {
  const d = wizard.data;
  var _rrSaleKeptNum = '';   // FIND BY ID: set when a sale is saved but its copy could not be taken off My Collection
  var _rrLeadKept = false;   // review R4 (2026-11-05): the SOLD copy itself was not taken off (a group piece is separate)
  // Guided walkthrough is on screen — never write to the sheet.
  if (typeof document !== 'undefined' && document.getElementById('wiz-coach')) { if (typeof _coachPlaying !== 'undefined') _coachPlaying = false; return; }
  // Guard: prevent any save if a save already completed this wizard session
  if (d._saveComplete) { console.warn('[Save] Blocked — save already completed this wizard session'); return; }
  // v0.9.2071: backstop — never write to a list switched off in this collection.
  if (wizard.tab && typeof rrAddAllowed === 'function' && !rrAddAllowed(wizard.tab)) return;
  var _rrSoldLeft = [];   // STALEPAGE: the Inventory IDs this sale took out of the collection — their page follows (rrCopyLeftCollection)
  // 2026-11-08 (setfix): inside a set walk, what was in the collection BEFORE
  // this save — so the set branch below can record what this save ADDED.
  var _rrSetBefore = d._setMode ? Object.keys(state.personalData || {}) : null;
  // Bug 11 (Session 154): make sure any in-flight photo uploads have finished
  // so their Drive URLs are in photosItem before we build the row.
  if (typeof _awaitPhotoUploads === 'function' && (d._photoUploadsInFlight || 0) > 0) {
    await _awaitPhotoUploads();
  }
  // Bug 12 (Session 154): photo-only flows must NEVER append a new row. If we
  // reached the full save in photo-only mode (e.g. the skip button advanced to
  // the confirm step), redirect to the update path that writes the photo link
  // to the EXISTING row — this is what was creating duplicate item rows.
  if (d._photoOnly && d._updatePdKey && state.personalData && state.personalData[d._updatePdKey]
      && typeof savePhotoOnlyUpdate === 'function') {
    await savePhotoOnlyUpdate();
    return;
  }
  // v0.9.1325 — A GUARD THAT COULD NEVER FIRE IS WORSE THAN NO GUARD.
  //
  // This line used to read `if (d._qeSaving)`. Nothing in the entire repo ever
  // assigned `true` to _qeSaving (or to its sibling _wizSaveLock) — the only
  // writes were two `= false` resets in wizardBack(). So both guards were
  // dead, and this file READ as if concurrent saves were handled when the only
  // real protection was wizard.js disabling the Next button. Anyone wiring a
  // new trigger for saveWizardItem would inherit no protection at all and no
  // warning that they hadn't.
  //
  // Replaced with a real in-flight lock, set here and released in a finally at
  // the end so a throw cannot wedge it. _saveComplete guards AFTER a save;
  // this guards DURING one. They are different questions.
  if (d._wizSaveLock) { console.warn('[Save] Blocked — a save is already in flight'); return; }
  d._wizSaveLock = true;
  try {
  const tab = wizard.tab;
  // 2026-12-02 (nextinv): a filled-in number is checked again now (another screen or
  // device may have used it since) and remembered as handed out (config.js).
  if (tab === 'collection' && typeof rrNextInvRecheck === 'function') {
    try { await rrNextInvRecheck(d); } catch (eNi) { console.warn('[nextinv] recheck:', eNi); }
  }
  // Apply powered/dummy suffix to A units (B units ending in C are never powered)
  const _rawItemNum = _normalizeEnteredItemNum(d.itemNum || d.set_num || '');
  const _pdSuffix = (raw, power) => {
    if (!power || raw.endsWith('C')) return raw;
    const _mark = (power === 'Powered' ? '-P' : '-D');
    // 2026-11-27 (gotitp, PLAN_2026-11-26_GOT_IT_DOUBLE_P.md): a number that
    // already carries this mark keeps it — never 2343-P-P (Got It on a Want set
    // handed over "2343-P" and the save added -P again).
    if (raw.toUpperCase().endsWith(_mark)) return raw;
    // …and the catalog's own spelling of a powered unit (2343P, no dash) takes
    // the app's dash (2343-P), never 2343P-P (the fresh review of gotitp).
    if (power === 'Powered' && /\dP$/i.test(raw)) return raw.slice(0, -1) + '-P';
    return raw + _mark;
  };
  // v0.9.1848: the second unit's power is what the grouping SAID (applyGrouping
  // sets unit2Power on every choice — '' for an MTH family, whose numbers carry
  // no -P / -D). Only a flow that never states it falls back to the old rule.
  const _unit2PowerOf = (dd) => (typeof dd.unit2Power === 'string') ? dd.unit2Power : (dd.setType === 'AA' ? 'Dummy' : '');
  const itemNum = _pdSuffix(_rawItemNum, d.unitPower);
  // 2026-11-24 (weavercr): a Weaver custom run added by the number on its car
  // (rrNumCarTwin, app.js) — that number IS the catalog row's variation, so it
  // is saved as the copy's variation too (the copy is that one car).
  const _carRow = (!d.variation && typeof rrNumCarTwin === 'function' && wizard.matchedItem && rrNumCarTwin(wizard.matchedItem, _rawItemNum)) ? wizard.matchedItem : null;
  const variation = (d.variation || (_carRow ? String(_carRow.variation) : '')).trim();
  const key = `${itemNum}|${variation}`;
  // Photos are now Drive URL objects keyed by view
  const photoObj = d.photosItem || {};
  const boxPhotoObj = d.photosBox || {};
  const errorPhotoObj = d.photosError || {};
  // Primary display photo = Front View, fallback to first available
  // All views return the same folder link — just grab the first one found
  const anyItemLink = Object.values(photoObj).find(v => v) || '';
  const anyBoxLink  = Object.values(boxPhotoObj).find(v => v) || '';
  const photos    = [anyItemLink];
  const boxPhotos = [anyBoxLink];

  // Pre-compute Group ID for grouped saves — any item entered with a box, paired, or set gets a Group ID
  const _isPairedCheck = d.tenderMatch && d.tenderMatch !== 'none';
  const _isSetCheck = d.setMatch === 'set-now';
  const _hasAnyBox = d.hasBox === 'Yes' || _isPairedCheck || _isSetCheck;
  // 2026-12-01 (isyesno, Tony: "Yes ends up No"): an instruction sheet is a grouped piece too
  // (Session 154) — the save makes a {num}-IS piece on Yes, and since 2026-11-29 a piece counts
  // for its item only inside a group. A group was minted for a box only, so a Yes with no box
  // saved a loose piece the item never saw. A sheet about to be made gets its group as a box does.
  // Exactly when the sheet block below makes its piece (same {itemNum}-IS check as _isAlready there),
  // so a second copy of a number that already has a sheet piece gets no empty group.
  const _isPieceComing = d.hasIS === 'Yes' && !d._hasISExisting && tab === 'collection' && !d.boxOnly && !d._setMode
    && !Object.values(state.personalData || {}).some(function (p) { return p && p.owned && String(p.itemNum || '').trim() === itemNum + '-IS'; });
  // v0.9.2029: "Add Another Item" — the new item joins the copy's group.
  if (tab === 'collection' && !d.boxOnly && !d._setMode) {
    const _atg = rrAddToGroupId(d);
    if (_atg) d._existingGroupId = _atg;
  }
  let groupId = d._existingGroupId || ((_hasAnyBox || _isPieceComing) ? ('GRP-' + _rawItemNum + '-' + Date.now()) : '');

  // Session 115: mint a groupId when the user opted to link ANY
  // candidate on the Confirm step (box, tender, engine, A/B partner,
  // or instruction sheet). Per-candidate choices live on
  // d._groupingLinkChoices (new map); legacy type-level flags are
  // honored as a fallback for any caller that didn't build the map.
  if (!groupId && tab === 'collection') {
    var _preCands = (typeof findGroupingCandidates === 'function')
      ? findGroupingCandidates(d) : [];
    var _anyOptIn = _preCands.some(function(c) {
      if (d._groupingLinkChoices && (c.invKey in d._groupingLinkChoices)) {
        return d._groupingLinkChoices[c.invKey] === true;
      }
      // Legacy fallback — type-level flag
      if (c.flagKey === '_groupWithExistingBox') return d._groupWithExistingBox !== false;
      if (c.flagKey === 'boxGroupSuggest')       return d.boxGroupSuggest === 'Yes';
      return d[c.flagKey] === true;
    });
    if (_anyOptIn && _preCands.length > 0) {
      groupId = 'GRP-' + _rawItemNum + '-' + Date.now();
    }
  }

  // Hoisted to function scope — used by both collection save and group box save blocks
  let row;
  let _mainFields = null;   // v0.9.1919: what the main row WRITES, by name (the fill-item update carries the rest)
  let isSetSave = false;
  let isPairedSave = false;
  let setId = '';

  try {
    if (tab === 'collection') {
      // Find existing by row-keyed lookup (key includes row number now)
      // When completing a quick entry, use the specific row passed in —
      // avoids overwriting a different copy of the same item number
      let existing = (d._fillTargetKey && state.personalData[d._fillTargetKey])
        ? state.personalData[d._fillTargetKey]
        : (Object.keys(state.personalData)
            .map(k => state.personalData[k])
            .find(pd => pd.itemNum === itemNum && pd.variation === variation && pd.quickEntry) || null);
      if (d.boxOnly) {
        // Box-only entry: create a standalone -BOX row as its own inventory item
        // v0.9.2025: the Box Only flow also saves a MASTER CARTON when "Add a
        // Piece to Group" opened it for one (d._boxKind 'mbox'); same screens,
        // same grouping, its own ending and words (RR_ADD_PIECE.mbox).
        const _isMbox = d._boxKind === 'mbox';
        const _MB = (typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.mbox) || {};
        const boxItemNum = itemNum + (_isMbox ? '-MBOX' : '-BOX');
        const boxInvId = nextInventoryId();
        let boxGroupId = '';
        _rrAddPieceTarget(d, itemNum);   // re-finds the aimed copy by inventory ID, or drops the aim

        // If user said Yes to grouping, find or create a Group ID shared with the item.
        // Session 115: when the Confirm step showed multiple candidates of
        // the same type (e.g. user owns 3 copies of item 55), the radio
        // group recorded exactly ONE selected invKey in
        // d._groupingLinkChoices. Honor that choice here instead of
        // blindly grabbing the first match — that previously linked the
        // box to whichever copy Object.values hit first, ignoring the
        // user's pick.
        if (d.boxGroupSuggest === 'Yes') {
          let existingItem = null;
          if (d._groupingLinkChoices) {
            const _pickedKey = Object.keys(d._groupingLinkChoices).find(function(k) {
              return d._groupingLinkChoices[k] === true && state.personalData[k];
            });
            if (_pickedKey) existingItem = state.personalData[_pickedKey];
          }
          if (!existingItem) {
            // Fallback (legacy / no per-candidate choices recorded):
            // first owned matching item.
            // v0.9.1761: first-owned-match wrote a groupId, and an Inventory ID
            // backfill, onto whichever copy came first. With several copies the
            // user has to say which — the grouping choices above are how they
            // say it — so no choice recorded plus several copies means no write.
            const _giCands = (typeof rrOwnedCopyKeys === 'function') ? rrOwnedCopyKeys(itemNum, '', true) : [];
            if (_giCands.length > 1) {
              console.warn('[grouping] ' + itemNum + ' names ' + _giCands.length + ' owned copies and no copy was chosen — not backfilling a group onto a guess.');
              existingItem = null;
            } else {
              existingItem = _giCands.length === 1 ? state.personalData[_giCands[0]]
                                                   : Object.values(state.personalData).find(pd => pd.itemNum === itemNum && pd.owned);
            }
          }
          // v0.9.2025: join the item's group, or start one and write it onto
          // the item too — ONE helper (rrGroupIdForCopy, top of this file),
          // shared with the Instruction Sheet save.
          if (existingItem) boxGroupId = rrGroupIdForCopy(existingItem, _rawItemNum);
        }

        const _boVar = _isMbox ? '' : (d.boxVariation || variation);
        const _boDesc = _isMbox ? '' : (d.boxVariationDesc || '');
        const _boDefault = _isMbox ? String(_MB.note || 'Master carton for {num}').replace('{num}', itemNum) : 'Box for ' + itemNum;
        var _boNote = (d.notes || '').trim() || _boDefault;
        if (_boDesc && _boNote === _boDefault) _boNote += ' — ' + _boDesc;
        // v0.9.2025: the photo picked on the box screen was held and never
        // uploaded — the Box Only save read only the photo STEPS. It goes into
        // the piece's own folder now, the way the master carton's photos do.
        let _boPhotoLink = boxPhotos[0] || '';
        if (!_boPhotoLink && d._boxPhotoFile) {
          try {
            await driveEnsureSetup();
            const _boFolderId = await driveEnsureItemFolder(boxItemNum);
            _boPhotoLink = 'https://drive.google.com/drive/folders/' + _boFolderId;
            const _boExt = (String((d._boxPhotoFile && d._boxPhotoFile.name) || '').split('.').pop() || 'jpg').replace(/[^A-Za-z0-9]/g, '') || 'jpg';
            await driveUploadPhoto(d._boxPhotoFile, boxItemNum + ' BOX-FV.' + _boExt, _boFolderId);
          } catch (eBP) {
            console.warn('[box] photo upload:', eBP);
            if (typeof showToast === 'function') showToast('The box was saved, but its photo did not upload \u2014 add it from Edit / Photos.', 6000, true);
          }
        }
        // Session 156: boxRow via buildPersonalRow
        const _boxFields = {
          itemNum: boxItemNum,
          variation: _boVar,
          condition: d.boxCond || '',
          priceBox: d.priceBox || '',
          hasBox: 'Yes',
          boxCond: d.boxCond || '',
          photoBox: _boPhotoLink,
          notes: _boNote,
          datePurchased: d.purchaseDate || '',
          userEstWorth: d.userEstWorth || '',
          matchedTo: itemNum,
          inventoryId: boxInvId,
          groupId: boxGroupId,
          location: d.location || '',
          ..._rrUserFieldValues(d),
          era: _resolveSaveEra(),
          manufacturer: _resolveSaveMfr(),   // v0.9.2025: the copy's maker when Add a Piece aimed it
        };
        if (_isMbox) _boxFields.itemType = 'Master Carton';
        const boxRow = buildPersonalRow(_boxFields);

        // v0.9.1267 (R3): identity-checked — but this one asks rrRowStillIs
        // directly rather than going through personalWriteRow, because it has
        // somewhere better to go when the answer is no. Everywhere else a moved
        // row means "stop and tell the user"; here it means "append a fresh box
        // row instead of overwriting whatever is now sitting there". A duplicate
        // box row is a far smaller problem than an erased engine, and telling
        // the user nothing was saved would be untrue — the box gets saved either
        // way. So: no toast on this path, just a different destination.
        var _bxUpdated = false;
        var _bxWritten = boxRow;   // v0.9.1941: the row as written — the record in memory is built from it
        // v0.9.1919: an UPDATE carries every column this box save does not name
        // (Purchased From, Custom 1–5, Import Batch …) from the row it replaces;
        // quickEntry is named — finishing the entry clears the flag.
        if (existing && existing.row && existing.itemNum === boxItemNum) {
          // FIND BY ID: the box row where it is NOW — a moved box is updated where
          // it went, never appended a second time.
          var _bxW = await rrWhereIsRow(state.personalSheetId, PERSONAL_TAB, existing.row, existing.itemNum, existing.inventoryId || '');
          // Review R6 (2026-11-05): Google busy, or the box's id on two rows → stop and
          // say so. Falling through would APPEND a second box row (a duplicate box once
          // Google answers). Only a box row that is really gone, or an old row with no
          // id that moved, gets a new row — as before.
          if (!_bxW.ok && (_bxW.why === 'busy' || _bxW.why === 'twice')) {
            var _bxErr = new Error('ROW_MOVED');
            if (typeof rrRowRefusedWords === 'function') _bxErr.rrWords = rrRowRefusedWords(_bxW, existing.itemNum);
            throw _bxErr;
          }
          if (_bxW.ok && !_bxW.offline) existing.row = _bxW.row;
          _bxUpdated = !!_bxW.ok;
          if (_bxUpdated) {
            _bxWritten = rrCarryPersonalRow(existing, boxRow, Object.keys(_boxFields).filter(k => _boxFields[k] !== undefined).concat(['quickEntry']));
            // v0.9.2039: changed columns only; another device's change is kept (app.js)
            var _bxOut = {};
            _bxUpdated = await rrPersonalSafeWrite(Object.assign({}, existing), _bxWritten, Object.assign({}, existing), { out: _bxOut, quiet: true });
            if (_bxUpdated && _bxOut.row) _bxWritten = _bxOut.row;
            if (!_bxUpdated) _bxWritten = boxRow;
          }
          else console.warn('[box] row ' + existing.row + ' moved — appending a new box row instead.');
        }
        if (_bxUpdated) {
          var _bxApRow = existing.row;                 // v0.9.1196: updates know their row
        } else {
          var _bxApRow = await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [boxRow]);
        }

        // Optimistic state update
        state.personalData[boxInvId] = rrSavedRecord(_bxWritten, _bxApRow || 0, {
          row: _bxApRow || 0, itemNum: boxItemNum, variation,
          status: 'Owned', owned: true,
          itemType: _isMbox ? 'Master Carton' : 'Box',
          condition: d.boxCond || '', hasBox: 'Yes', boxCond: d.boxCond || '',
          priceBox: d.priceBox || '',
          notes: _boNote,
          datePurchased: d.purchaseDate || '',
          userEstWorth: d.userEstWorth || '',
          matchedTo: itemNum,
          inventoryId: boxInvId, groupId: boxGroupId,
          location: d.location || '',
          ..._rrUserFieldValues(d),
          era: _resolveSaveEra(), manufacturer: boxRow[PERSONAL_FIELD_INDEX.manufacturer] || '',   // 2026-11-03: what the row wrote
        });
        _stampSaved(state.personalData[boxInvId]);

        d._saveComplete = true;
        closeWizard();
        showToast((_isMbox ? String(_MB.saved || '\u2713 Master carton for {num} saved!').replace('{num}', itemNum) : '✓ Box for ' + itemNum + ' saved!') + (boxGroupId ? ' (grouped)' : ''));
        _rrAddPieceRepaint(d);   // v0.9.2025: back on the item's page, the new piece shows in its group
        buildDashboard();
        renderBrowse();
        return;  // Done — box-only exits here

      }
      {
        // Session 163: paired engine+tender saves used to divide priceItem
        // and userEstWorth by 2, halving the values the user typed. The
        // tender row already writes blank to those columns (see PAIRED SAVE
        // block below), so the engine row should carry the FULL amount.
        const enginePrice = d.priceItem || '';
        const engineWorth = d.userEstWorth || '';
        const calcComplete = (parseFloat(d.priceItem)||0) + (parseFloat(d.priceBox)||0);
        // Session 163: capture engine inv ID into a variable so the tender
        // row can use (engineInvId + 1) — fixes the dupe-ID bug where both
        // rows landed at the same number because nextInventoryId() scans
        // state.personalData which isn't updated mid-save.
        // 2026-11-01: does this add hold NO catalog row? (a typed number with
        // nothing inside the Add screen's filters). Not for a set member, an
        // edit of an owned copy or an inbox add — those carry their own row.
        var _wizNoRow = !(typeof wizard !== 'undefined' && wizard && wizard.matchedItem)
          && (!d._setMode || rrIsOwnSetAdd(d)) && !d._updatePdKey && !d._fromInbox && !d._manualEntry;   // 2026-11-03: a piece of an own set with no row is one too
        // 2026-11-03: the maker = the add's row's, else the collector's choice, else '' (rrMakerOf via _resolveSaveMfr).
        var _engineInvId = d._existingInventoryId || d._photoInventoryId || nextInventoryId();  // Session 165 hotfix: var, not const, so tender block at line 1206 can reference it
        // Session 156: paired engine row via buildPersonalRow
        // v0.9.1919: the fields are kept by name so the fill-item UPDATE below
        // can carry every column this save does not write.
        _mainFields = {
          dateAdded: (typeof existing !== 'undefined' && existing) ? (existing.dateAdded || '') : undefined,   // v0.9.720: updates keep their date
          // v0.9.1198: the user CONFIRMED this catalog row in the wizard — the
          // one moment the match is certain. Store it; never re-guess it.
          // 2026-10-31 (Lars #26): the row for THIS variation (rrRowForVariation) —
          // a typed / photo-read / edited variation re-points it right before writing.
          masterKey: (typeof wizard !== 'undefined' && wizard && wizard.matchedItem && typeof rrMasterKeyOf === 'function')
            ? rrMasterKeyOf(rrRowForVariation(wizard.matchedItem, itemNum, variation)) : undefined,
          // v0.9.1880: and the row's permanent Row ID — the exact row the user confirmed
          masterRowId: (typeof wizard !== 'undefined' && wizard && wizard.matchedItem && typeof rrMasterRowIdOf === 'function')
            ? rrMasterRowIdOf(rrRowForVariation(wizard.matchedItem, itemNum, variation)) : undefined,
          itemNum: itemNum,
          variation: variation,
          condition: d.condition || '',
          allOriginal: d.allOriginal || '',
          priceItem: enginePrice,
          priceBox: d.priceBox || '',
          priceComplete: calcComplete > 0 ? calcComplete.toFixed(2) : '',
          hasBox: d.hasBox || 'No',
          boxCond: d.boxCond || '',
          photoItem: photos[0] || '',
          photoBox: boxPhotos[0] || '',
          notes: [
            d.notOriginalDesc ? 'Modifications: ' + d.notOriginalDesc.trim() : '',
            (d.notes || '').trim(),
            (d._setMode && (d._setItemIndex || 0) > 0 && d._resolvedSet)
              ? 'Part of set ' + d._resolvedSet.setNum + ' — price & value on ' + (d._setLocoNum || d._setFinalItems[0] || 'locomotive')
              : '',
          ].filter(Boolean).join(' | '),
          datePurchased: d.datePurchased || '', purchasedFrom: d.purchasedFrom || '',
          userEstWorth: engineWorth,
          matchedTo: d.tenderMatch && d.tenderMatch !== 'none' ? d.tenderMatch : '',
          yearMade: d.yearMade || '',
          isError: d.isError === 'Yes' ? 'Yes' : 'No',
          errorDesc: d.isError === 'Yes' ? (d.errorDesc || '') : '',
          // 2026-12-01 (isyesno): the member's own plain answer, on the item's own row (app.js
          // Has Instruction Sheet). Not asked (a set, a hidden toggle) = undefined = carried.
          hasIS: (d.hasIS === 'Yes' || (d.hasIS === 'No' && !d._hasISDefaulted)) ? d.hasIS : undefined,   // only the review page's fallback No is not an answer (carried, never written) — a Yes, however it was set, always is
          inventoryId: _engineInvId,
          location: d.location || '',
          ...rrDupOwnFields(d, (typeof wizard !== 'undefined' && wizard) ? wizard.matchedItem : null),   // ownwords: Duplicate
          ..._rrUserFieldValues(d),
          ...((typeof rrCmdIdSaveValues === 'function') ? rrCmdIdSaveValues(d) : {}),   // 2026-10-31: Command IDs (command-ids.js) — the item's OWN row, never its box, tender or set mates (each is its own copy)
          era: _resolveSaveEra(),
          manufacturer: _resolveSaveMfr(),
          // 2026-11-15 (unknownnum): what the collector said the item is (the addType step) — only when there is no catalog row
          itemType: _rrAddChosenType(d) || undefined,
          // 2026-11-26 (menardscars): the FIRST car's own number (rrCarNumbers);
          // blank / not a car add = undefined, so the catalog's number fills it as before
          roadNumber: (rrCarNumbers(d)[0] || undefined),
          // 2026-11-01: an Add-screen number with NO catalog row inside the
          // filters saves as exactly that — buildPersonalRow must not go and
          // borrow another maker's or era's row (its description, key or Row ID)
          // for it. The one row of the add (wizard.matchedItem) decides.
          _noCatalogRow: _wizNoRow || undefined,
        };
        row = buildPersonalRow(_mainFields);
      }
      // ── SET UNIT SAVE: if diesel set, save unit2 (and unit3) rows with shared Set ID ──
  isSetSave = d.setMatch === 'set-now';
  setId = d._setId || '';
  // Apply Group ID to unit 1 row
  if (groupId) { row[PERSONAL_FIELD_INDEX.groupId] = groupId; }

  if (isSetSave && d.unit2ItemNum) {
    const _u2Raw = (d.unit2ItemNum || '').trim();
    const _u2Power = _unit2PowerOf(d);
    const u2Num = _pdSuffix(_u2Raw, _u2Power);
    // Unit 1 keeps full price/worth; other units get $0 with a note pointing to unit 1
    const setPriceNote = (baseNote, leadNum) => {
      const ref = 'Set price on item ' + leadNum;
      return baseNote ? baseNote + '; ' + ref : ref;
    };

    // Session 156: u2Row via buildPersonalRow
    const u2Row = buildPersonalRow({
      itemNum: u2Num,
      // v0.9.735: companions are born with the LEAD's identity. Same-base units
      // (212-D of a 212-P) share the lead's variation so findMaster resolves the
      // RIGHT catalog row (Lionel reused numbers: 212 Marines '58 vs Santa Fe '64);
      // road name inherits outright (a set's units wear the set's road).
      variation: (typeof baseItemNum === 'function' && baseItemNum(u2Num) === baseItemNum(itemNum)) ? variation : undefined,
      roadName: row[PERSONAL_FIELD_INDEX.roadName] || undefined,
      changedFields: rrOwnLeadMark(row),   // ownwords: …and its mark, when that road name is the collector's own
      condition: d.unit2Condition || '',
      allOriginal: d.unit2AllOriginal || '',
      hasBox: d.unit2HasBox || 'No',
      boxCond: d.unit2BoxCond || '',
      notes: ((d.unit2NotOriginalDesc || '').trim() ? 'Modifications: ' + d.unit2NotOriginalDesc.trim() + ' | ' : '')
           + setPriceNote((d.notes || '').trim(), itemNum),   // v0.9.1624: the unit's own damage note survives
      // v0.9.1127 — the B unit's photos uploaded to Drive and were never linked.
      photoItem: Object.values(d.photosUnit2Item || {}).find(v => v) || '',
      photoBox:  Object.values(d.photosUnit2Box  || {}).find(v => v) || '',
      datePurchased: d.datePurchased || '', purchasedFrom: d.purchasedFrom || '',
      matchedTo: itemNum,
      setId: setId,
      isError: d.unit2IsError === 'Yes' ? 'Yes' : '',
      errorDesc: d.unit2IsError === 'Yes' ? (d.unit2ErrorDesc || '') : '',
      inventoryId: nextInventoryId(),
      groupId: groupId,
      location: d.location || '',
      ..._rrUserFieldValues(d),
      era: _resolveSaveEra(),
      manufacturer: _resolveSaveMfr(),   // 2026-11-03: the set's maker (rrMakerOf), never the era on screen
    });
    await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [u2Row]);

    // Unit 3 (ABA second A unit)
    if (d.setType === 'ABA') {
      const u3Num = _pdSuffix((d.unit3ItemNum || _rawItemNum).trim(), d.unit3Power);
      // Session 156: u3Row via buildPersonalRow
      const u3Row = buildPersonalRow({
        itemNum: u3Num,
        variation: (typeof baseItemNum === 'function' && baseItemNum(u3Num) === baseItemNum(itemNum)) ? variation : undefined,   // v0.9.735: see u2Row
        roadName: row[PERSONAL_FIELD_INDEX.roadName] || undefined,
      changedFields: rrOwnLeadMark(row),   // ownwords: …and its mark, when that road name is the collector's own
        condition: d.unit3Condition || '',
        allOriginal: d.unit3AllOriginal || '',
        hasBox: d.unit3HasBox || 'No',
        boxCond: d.unit3BoxCond || '',
        notes: ((d.unit3NotOriginalDesc || '').trim() ? 'Modifications: ' + d.unit3NotOriginalDesc.trim() + ' | ' : '')
           + setPriceNote((d.notes || '').trim(), itemNum),   // v0.9.1624: the unit's own damage note survives
        // v0.9.1127 — the second A unit's photos, same gap.
        photoItem: Object.values(d.photosUnit3Item || {}).find(v => v) || '',
        photoBox:  Object.values(d.photosUnit3Box  || {}).find(v => v) || '',
        datePurchased: d.datePurchased || '', purchasedFrom: d.purchasedFrom || '',
        matchedTo: u2Num,
        setId: setId,
        isError: d.unit3IsError === 'Yes' ? 'Yes' : '',
        errorDesc: d.unit3IsError === 'Yes' ? (d.unit3ErrorDesc || '') : '',
        inventoryId: nextInventoryId(),
        groupId: groupId,
        location: d.location || '',
        ..._rrUserFieldValues(d),
        era: _resolveSaveEra(),
        manufacturer: _resolveSaveMfr(),
      });
      await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [u3Row]);
      // Update u2Row matchedTo to also reference u3Num

    }

    // Update unit 1 row to include setId
    row[PERSONAL_FIELD_INDEX.setId] = setId;
    row[PERSONAL_FIELD_INDEX.matchedTo] = row[PERSONAL_FIELD_INDEX.matchedTo] || u2Num;
  }

  // Link-to-existing: just tag unit 1 with the existing set's setId
  if (d.setMatch === 'link' && d._setId) {
    row[PERSONAL_FIELD_INDEX.setId] = d._setId;
    // Update the existing unit's setId if it doesn't have one
    // v0.9.1761: this took the first row carrying the partner's number —
    // owned or not — and stamped a setId on it. Name the copy or leave it.
    const _partnerNum = itemNum.endsWith('C') ? itemNum.slice(0, -1) : itemNum + 'C';
    const _suCands = (typeof rrOwnedCopyKeys === 'function') ? rrOwnedCopyKeys(_partnerNum, '', true) : [];
    if (_suCands.length > 1) console.warn('[sets] ' + _partnerNum + ' names ' + _suCands.length + ' owned copies — not stamping a set id on a guess.');
    const existingUnit = _suCands.length === 1 ? state.personalData[_suCands[0]] : null;
    if (existingUnit && existingUnit.row && !existingUnit.setId) {
      rrVerifiedRowUpdate(state.personalSheetId, PERSONAL_TAB, existingUnit.row, PERSONAL_TAB + '!' + personalColLetter('setId') + existingUnit.row, [[d._setId]], { num: existingUnit.itemNum || '', invId: existingUnit.inventoryId || '' }, 'collection')
        .catch(e => console.warn('Set ID backfill:', e));
    }
  }

  // ── PAIRED SAVE: if engine+tender together, save a second row for the tender ──
  isPairedSave = d.tenderMatch && d.tenderMatch !== 'none';
  if (isPairedSave) {
    const tNum = d.tenderMatch.trim();
    // ── v0.9.1127 (audit #3) ────────────────────────────────────────────────
    // The tender's photos upload to Drive and then went nowhere: saveWizardItem
    // never read photosTenderItem / photosTenderBox, so the tender's row had a
    // blank photo link and its pictures were invisible everywhere in the app
    // while sitting safely in Drive the whole time. Same derivation the engine
    // uses at line ~1104 — every view returns the same folder link, so the
    // first non-empty one is the folder.
    const anyTenderLink    = Object.values(d.photosTenderItem || {}).find(v => v) || '';
    const anyTenderBoxLink = Object.values(d.photosTenderBox  || {}).find(v => v) || '';
    // v0.9.1127: the tender's variation was hardcoded blank, so a tender WITH
    // catalog variations (2046W) always resolved to whichever row loaded first.
    // Take the matched catalog row's variation when there is one.
    let tVariation = '';
    try {
      const _tm = (typeof findMaster === 'function')
        ? findMaster(tNum, '', (typeof _wizMasterPrefer === 'function' ? _wizMasterPrefer() : null))
        : null;
      if (_tm && String(_tm.variation || '').trim()) tVariation = String(_tm.variation);
    } catch (eTV) {}
    const tenderNote = (() => {
      const ref = 'Set price on item ' + itemNum;
      const nonOrigFlag = d.tenderIsNonOriginal ? '; non-original tender' : '';
      // v0.9.1624 (Brad's "missing eye on left side"): the tender screen's
      // modifications box saves under tenderNotOriginalDesc — and NOTHING
      // ever read it, so the text silently vanished. Each piece's damage
      // note now lands on its own row, in the engine row's own spelling.
      const mods = (d.tenderNotOriginalDesc || '').trim();
      return (mods ? 'Modifications: ' + mods + ' | ' : '')
           + (d.notes ? d.notes.trim() + '; ' + ref : ref) + nonOrigFlag;
    })();
    // Session 156: tRow (tender) via buildPersonalRow
    const tRow = buildPersonalRow({
      itemNum: tNum,
      variation: tVariation,
      roadName: row[PERSONAL_FIELD_INDEX.roadName] || undefined,   // v0.9.735: tender wears the engine's road; blank lead -> tender's own catalog entry decides
      changedFields: rrOwnLeadMark(row),   // ownwords: …and its mark, when that road name is the collector's own
      condition: d.tenderCondition || '',
      allOriginal: d.tenderAllOriginal || '',
      hasBox: d.tenderHasBox || 'No',
      boxCond: d.tenderBoxCond || '',
      notes: tenderNote,
      photoItem: anyTenderLink,          // v0.9.1127 — was never written
      photoBox: anyTenderBoxLink,        // v0.9.1127 — was never written
      datePurchased: d.datePurchased || '', purchasedFrom: d.purchasedFrom || '',
      matchedTo: itemNum,
      isError: d.tenderIsError === 'Yes' ? 'Yes' : '',
      errorDesc: d.tenderIsError === 'Yes' ? (d.tenderErrorDesc || '') : '',
      // v0.9.1127 (audit #9): was String(parseInt(_engineInvId) + 1), which
      // bypasses the allocator — so the watermark never learned this id was
      // used and the NEXT row (typically the box) was handed the same number.
      // Two rows sharing an inventory id breaks For Sale linkage, Upgrade
      // cleanup and the per-copy photo subfolder.
      inventoryId: (typeof nextInventoryId === 'function')
        ? nextInventoryId() : String(parseInt(_engineInvId) + 1),
      groupId: groupId,
      location: d.location || '',
      ..._rrUserFieldValues(d),
      era: _resolveSaveEra(),
      manufacturer: _resolveSaveMfr(),   // 2026-11-03: the engine's maker; buildPersonalRow takes the tender's own row when it has one
    });
    await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [tRow]);
    // Update engine row matchedTo to point to tender
    row[PERSONAL_FIELD_INDEX.matchedTo] = tNum;
  }

  // Cross-link: if a tender/engine was matched, update that item's matchedTo column too
  const matchedNum = (!isPairedSave && d.tenderMatch && d.tenderMatch !== 'none') ? d.tenderMatch : null;
  if (matchedNum) {
    // v0.9.1761: the engine/tender cross-link took the first row with that
    // number — not checking owned, not checking the variation — and wrote
    // matchedTo onto it. Name the copy or write nothing.
    const _meCands = (typeof rrOwnedCopyKeys === 'function') ? rrOwnedCopyKeys(matchedNum, '', true) : [];
    if (_meCands.length > 1) console.warn('[match] ' + matchedNum + ' names ' + _meCands.length + ' owned copies — not cross-linking a guess.');
    const matchedEntry = _meCands.length === 1 ? state.personalData[_meCands[0]] : null;
    if (matchedEntry && matchedEntry.row) {
      // Update col O (index 14) of the matched row
      rrVerifiedRowUpdate(state.personalSheetId, PERSONAL_TAB, matchedEntry.row, PERSONAL_TAB + '!' + personalColLetter('matchedTo') + matchedEntry.row, [[itemNum]], { num: matchedEntry.itemNum || '', invId: matchedEntry.inventoryId || '' }, 'collection').catch(e => console.warn('Cross-link update:', e));
      matchedEntry.matchedTo = itemNum;
    }
  }

  // v0.9.1600 (show mode 2): a staged offline photo waiting for this save
  // claims it NOW — before the append, so an offline save (which records to
  // the outbox and answers row-unknown) still pairs. The invId is read from
  // the built row itself, so every branch above agrees on it.
  try {
    if (window._rrPendingStagePair && typeof window._rrStagePairCommit === 'function' && typeof row !== 'undefined' && row) {
      var _spIdx = PERSONAL_SCHEMA.findIndex(function (f) { return f.field === 'inventoryId'; });
      window._rrStagePairCommit(itemNum, (_spIdx >= 0 && row[_spIdx]) || '');
    }
  } catch (eSP) {}

  var _mainApRow = 0;   // v0.9.1196: the sheet row this item actually landed on
  var _hmCopies = [];   // 2026-11-22 (howmany): the extra rows of a "How many?" add (rrHowManyCopies) — empty for every other add
  // v0.9.1941: the row as WRITTEN (an update carries the old row's columns) —
  // the in-memory record after the save is built from THIS, never a field list.
  var _mainWrittenRow = (typeof row !== 'undefined') ? row : null;
  if (d._fillItemMode && existing?.row) {
        // Updating existing row with new item details (e.g. filling in a quick-entry row)
        //
        // v0.9.1267 (R3): identity-checked, and it throws rather than returning
        // false. saveWizardItem is a long function whose caller already catches
        // and reports through rrSaveError; a mid-function `return` here would
        // skip the grouping, partner and cache work below and leave the wizard
        // believing it had saved. ROW_MOVED is the sentinel rrSaveError reads
        // to say "refresh" instead of "try again" — the toast is raised once,
        // by the caller, so no toast is raised here.
        // v0.9.1919: the update carries every column this save does not write
        // (Purchased From, Your Grade, Custom 1–5, Import Batch …) from the row it
        // replaces. groupId / setId / matchedTo are set on the row after it is
        // built, and quickEntry is cleared on purpose — all four count as written.
        // FIND BY ID: the row this copy is on NOW; refused only when it is really
        // gone / on two rows / Google could not be asked — with those words.
        var _fillW = await rrWhereIsRow(state.personalSheetId, PERSONAL_TAB, existing.row, existing.itemNum, existing.inventoryId || '', { user: true });   // STALEPAGE
        if (!_fillW.ok) {
          var _fillErr = new Error('ROW_MOVED');
          if ((_fillW.why === 'gone' || _fillW.why === 'twice' || _fillW.why === 'busy') && typeof rrRowRefusedWords === 'function') _fillErr.rrWords = rrRowRefusedWords(_fillW, existing.itemNum);
          throw _fillErr;
        }
        if (!_fillW.offline) existing.row = _fillW.row;
        _mainWrittenRow = rrCarryPersonalRow(existing, row, Object.keys(_mainFields || {}).filter(k => _mainFields[k] !== undefined)
            .concat(['groupId', 'setId', 'matchedTo', 'quickEntry']));
        // v0.9.2039: only the columns this save changed are written; another
        // device's change since this device loaded the row is kept (app.js).
        var _fillOut = {};
        if (!(await rrPersonalSafeWrite(Object.assign({}, existing), _mainWrittenRow, Object.assign({}, existing), { out: _fillOut, quiet: true }))) {
          throw new Error('ROW_MOVED');
        }
        if (_fillOut.row) _mainWrittenRow = _fillOut.row;
        _mainApRow = existing.row;
      } else {
        // Always append for a plain new collection add — never overwrite existing rows
        // 2026-11-22 (howmany): a count above 1 sends ALL its rows in this ONE
        // append — Google lands them together or not at all. 1 (every other add)
        // is the single row, exactly as before.
        // 2026-11-26 (menardscars): a listed maker's cars each carry their OWN
        // number (rrCarNumbers) — a line left blank takes what the catalog row
        // says, exactly what a blank first car gets.
        var _hmCars = null;
        if (tab === 'collection' && rrCarNumbersOffered(d)) {
          var _hmCatRoad = String((wizard && wizard.matchedItem && wizard.matchedItem.roadNum) || '');
          _hmCars = rrCarNumbers(d).map(function (v) { return v || _hmCatRoad; });   // index i = car i+1 (copy i of rrHowManyCopies)
        }
        _hmCopies = (tab === 'collection') ? rrHowManyCopies(row, rrHowManyCount(d), { ownGroup: d.hasBox === 'Yes' && !!groupId, lead: _rawItemNum, roadNumbers: _hmCars || undefined }) : [];
        // 2026-12-02 (nextinv): with "Number new items for me" on, each copy gets its
        // OWN number (rrNextInvCopyNumbers, config.js), written the way the first
        // copy's cell is written. Off, or not plain digits: every copy as before.
        // (review 2026-12-02: the last top is cleared first, so a failed save then a save
        // of ONE never remembers a number nothing used; a fault here never stops the
        // save — the copies then keep the first number, as before.)
        d._nextInvCopiesTop = '';
        if (_hmCopies.length && typeof rrNextInvCopyNumbers === 'function') {
          var _niCol = null, _niNums = [];
          try { _niCol = rrNextInvColumn(); _niNums = _niCol ? await rrNextInvCopyNumbers(d, _hmCopies.length + 1) : []; }
          catch (eNiC) { console.warn('[nextinv] copy numbers:', eNiC); _niNums = []; }
          if (_niCol && _niNums.length === _hmCopies.length) {
            var _niI = PERSONAL_FIELD_INDEX[_niCol.key];
            var _niPre = String(row[_niI] == null ? '' : row[_niI]).match(/^'*/)[0];
            for (var _niC = 0; _niC < _hmCopies.length; _niC++) _hmCopies[_niC][_niI] = _niPre + _niNums[_niC];
            d._nextInvCopiesTop = _niNums[_niNums.length - 1];
          }
        }
        _mainApRow = (await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [row].concat(_hmCopies))) || 0;
      }

      // Session 115: general "adopt candidates into the group" block.
      // Walks findGroupingCandidates(d) — covers item↔box, engine↔tender,
      // A↔B partner, and instruction sheets — and applies the new groupId
      // to each candidate the user opted into on the Confirm step.
      // Type-aware sheet/column routing: IS candidates update the
      // Instruction Sheets tab column H; everything else updates the
      // My Collection tab column V.
      if (groupId) {
        var _postCands = (typeof findGroupingCandidates === 'function')
          ? findGroupingCandidates(d) : [];
        _postCands.forEach(function(c) {
          // Per-candidate choice from the Confirm step is the source
          // of truth. Each type renders single-select (radio) when
          // there are multiple candidates, so at most one invKey per
          // type will be true. Fallback: legacy type-level flags.
          var opted;
          if (d._groupingLinkChoices && (c.invKey in d._groupingLinkChoices)) {
            opted = d._groupingLinkChoices[c.invKey] === true;
          } else if (c.flagKey === '_groupWithExistingBox') {
            opted = d._groupWithExistingBox !== false;
          } else if (c.flagKey === 'boxGroupSuggest') {
            opted = d.boxGroupSuggest === 'Yes';
          } else {
            opted = d[c.flagKey] === true;
          }
          if (!opted) return;
          var pdRow = c.pd;
          if (!pdRow || pdRow.groupId) return;
          pdRow.groupId = groupId;
          // 2026-11-08 (setfix, review 2 finding 3): inside a set walk, a piece you
          // already had is linked into the walk's group here — remembered, so the
          // walk's Cancel can put it back (rrSetWalkUnadopt). It had no group.
          if (d._setMode) {
            if (!Array.isArray(d._setAdopted)) d._setAdopted = [];
            d._setAdopted.push({ src: c.type === 'is' ? 'is' : 'pd', inv: String(pdRow.inventoryId || ''),
              num: String(pdRow.itemNum || pdRow.sheetNum || ''), gid: String(groupId), prev: '' });
          }
          if (pdRow.row && pdRow.row !== 99999) {
            // Route to the right sheet/column by candidate type
            if (c.type === 'is') {
              rrVerifiedRowUpdate(state.personalSheetId, 'Instruction Sheets', pdRow.row, `Instruction Sheets!H${pdRow.row}`, [[groupId]], { num: pdRow.itemNum || '' }, 'Instruction Sheets list')
                .catch(function(e) { console.warn('Auto-group IS backfill for ' + c.itemNum + ':', e); });
            } else {
              rrVerifiedRowUpdate(state.personalSheetId, PERSONAL_TAB, pdRow.row, PERSONAL_TAB + '!' + personalColLetter('groupId') + pdRow.row, [[groupId]], { num: pdRow.itemNum || '', invId: pdRow.inventoryId || '' }, 'collection')
                .catch(function(e) { console.warn('Auto-group backfill for ' + c.itemNum + ':', e); });
            }
          }
        });
      }

    } else if (tab === 'forsale') {
      const collectionEntry = d.selectedForSaleKey && d.selectedForSaleKey !== '__new__' ? state.personalData[d.selectedForSaleKey] : null;
      const fsVariation = collectionEntry ? (collectionEntry.variation || '') : variation;
      const fsCondition = d.condition || (collectionEntry?.condition !== 'N/A' ? collectionEntry?.condition : '') || '';
      const fsOrigPrice = d.originalPrice || (collectionEntry?.priceItem !== 'N/A' ? collectionEntry?.priceItem : '') || '';
      const fsEstWorth = d.estWorth || collectionEntry?.userEstWorth || '';
      // For direct entries, append box/original status to notes
      let fsNotes = (d.notes || '').trim();
      if (!collectionEntry) {
        const extras = [];
        if (d.hasBox) extras.push('Box: ' + d.hasBox);
        if (d.allOriginal) extras.push('All Original: ' + d.allOriginal);
        if (extras.length) fsNotes = fsNotes ? fsNotes + ' | ' + extras.join(', ') : extras.join(', ');
      }

      // Audit H3 fix: include Manufacturer column. FOR_SALE_HEADERS is 10 cols.
      const row = [
        itemNum, fsVariation,
        fsCondition,
        d.askingPrice || '',
        d.dateListed || rrToday(),
        fsNotes,
        fsOrigPrice,
        fsEstWorth,
        collectionEntry?.inventoryId || '',
        // 2026-11-03: the copy's own maker (its catalog row, else what it carries), else this add's row / choice — never a default
        collectionEntry ? rrMakerOf({ copy: collectionEntry }) : rrMakerOf({ row: (typeof _wizAddRow === 'function') ? _wizAddRow() : null, chosen: _rrAddChosenMaker(d) }),
      ];
      // Phase 3: state.forSaleData is keyed by inventoryId. Look up the existing
      // row by the collection entry's inventoryId; fall back to a one-time scan
      // for legacy rows that pre-date the inventoryId column.
      const _fsInvId = collectionEntry?.inventoryId || '';
      let existingFs = _fsInvId ? state.forSaleData[_fsInvId] : null;
      if (!existingFs && _fsInvId) {
        // legacy-row-N fallback: locate by inventoryId in entry
        existingFs = Object.values(state.forSaleData || {}).find(function(e) { return e && e.inventoryId === _fsInvId; });
      }
      if (existingFs?.row) {
        await rrVerifiedRowUpdate(state.personalSheetId, 'For Sale', existingFs.row, `For Sale!A${existingFs.row}:J${existingFs.row}`, [row], { num: existingFs.itemNum || '', invId: existingFs.inventoryId || '' }, 'For Sale list');
      } else {
        await sheetsAppend(state.personalSheetId, 'For Sale!A:J', [row]);
      }
      // Optimistic update
      const _fsEntry = {
        row: existingFs?.row || 0, itemNum, variation: fsVariation,   // v0.9.1196
        condition: fsCondition, askingPrice: d.askingPrice || '',
        dateListed: row[4], notes: row[5], originalPrice: fsOrigPrice, estWorth: fsEstWorth,
        inventoryId: _fsInvId,
      };
      const _fsKey = _fsInvId || ('legacy-row-' + (existingFs?.row || 0));   // v0.9.1196
      state.forSaleData[_fsKey] = _fsEntry;
      // Session 154: "Sell individually" deferred the group-break to here so a
      // cancelled wizard never dismantles the group. Now the sale saved, so
      // ungroup the rest (they stay in the collection as standalone items).
      if (d._ungroupOnForSaleSave) {
        var _ugid = d._ungroupOnForSaleSave;
        for (var _uk in state.personalData) {
          var _up = state.personalData[_uk];
          if (_up && _up.groupId === _ugid) {
            // Session 175: keep the box / master-carton grouped to its item so it
            // sells WITH the item. Without this, listing "individually" unlinked
            // the box, and selling the item later stranded it as an orphan -BOX
            // row. Other companions (tender, A/B unit, IS) still ungroup.
            if (/-BOX$|-MBOX$/i.test(String(_up.itemNum || ''))) continue;
            if (_up.row && _up.row !== 99999) { try { await rrVerifiedRowUpdate(state.personalSheetId, PERSONAL_TAB, _up.row, PERSONAL_TAB + '!' + personalColLetter('groupId') + _up.row, [['']], { num: _up.itemNum || '', invId: _up.inventoryId || '' }, 'collection'); } catch(e){} }
            _up.groupId = '';
          }
        }
        if (state.isData) {
          for (var _ik in state.isData) {
            var _ip = state.isData[_ik];
            if (_ip && _ip.groupId === _ugid) {
              if (_ip.row) { try { await rrVerifiedRowUpdate(state.personalSheetId, 'Instruction Sheets', _ip.row, 'Instruction Sheets!H' + _ip.row, [['']], { num: _ip.itemNum || '' }, 'Instruction Sheets list'); } catch(e){} }
              _ip.groupId = '';
            }
          }
        }
        d._ungroupOnForSaleSave = null;
      }

    } else if (tab === 'sold') {
      // Session 176: the dashboard "Record a Sale" path (openWizard('sold')) never
      // sets selectedSoldKey, so fall back to a lookup by item number. That resolves
      // the real collection row (and its exact -P/-D itemNum) so the box cleanup
      // below can find and remove the matching -BOX companion.
      //
      // v0.9.1240 (identity audit, finding K2): that fallback was findPDKey,
      // which is first-one-wins and cannot even see a second copy of the same
      // number and variation — the lookup index holds one key per pair. Own two
      // and it retired an arbitrary one, taking its condition, its price paid
      // and its photos into the sale record.
      //
      // Now: exactly one candidate is knowledge and is used. More than one is a
      // question, and the picker step is where it gets asked — the user cannot
      // walk past it (see wizardNext). Reaching here with several and no choice
      // means something skipped the picker, and the right answer is to record
      // the sale WITHOUT attaching it to a copy, not to retire a guess.
      var _copyKeys = (typeof soldCopyKeys === 'function') ? soldCopyKeys(itemNum) : [];
      let _collKey = d.selectedSoldKey ||
        (_copyKeys.length === 1 ? _copyKeys[0]
          : (typeof findPDKey === 'function' && _copyKeys.length === 0 ? findPDKey(itemNum, variation) : null));
      if (!d.selectedSoldKey && _copyKeys.length > 1) {
        console.warn('[Sold] ' + _copyKeys.length + ' copies of ' + itemNum +
                     ' and none chosen - recording the sale without retiring a copy');
      }
      const collectionEntry = _collKey ? state.personalData[_collKey] : null;
      const soldVariation = collectionEntry ? (collectionEntry.variation || '') : variation;
      const soldCondition = d.condition || (collectionEntry?.condition !== 'N/A' ? collectionEntry?.condition : '') || '';
      const soldPricePaid = d.priceItem || (collectionEntry?.priceItem !== 'N/A' ? collectionEntry?.priceItem : '') || '';

      // Session 176: each sale is its own row — ALWAYS append, never overwrite.
      // Build the full 20-col snapshot (details + photos) from the collection entry.
      const row = _buildSoldRow({
        itemNum: itemNum, variation: soldVariation, copy: '1',
        condition: soldCondition, pricePaid: soldPricePaid,
        salePrice: d.salePrice || '', dateSold: d.dateSold || '',
        notes: (d.notes || '').trim(),
        inventoryId: collectionEntry ? collectionEntry.inventoryId : '',
        soldTo: d.soldTo || '', soldAt: (d.soldAt || '').trim(),   // v0.9.1944
        src: collectionEntry || {},
      });
      // v0.9.1944: every row this sale takes off the sheet is copied to Deleted
      // Rows under this tag first, so Returned can put exactly those rows back.
      var _soldInvIdForState = (collectionEntry && collectionEntry.inventoryId) || '';   // read by the optimistic Sold entry below
      var _saleTag = rrSaleTag((collectionEntry && collectionEntry.inventoryId) || itemNum, row[6]);
      // FIND BY ID (2026-11-04, audit F7): find the copy being sold BEFORE the
      // sale is written. The sale used to go to Sold first and the collection
      // row was then refused ("it had moved") — the item ended up both owned and
      // sold under "✓ Added to Sold!". Now: found (where it is now) → go on;
      // gone / on two rows / Google could not be asked → nothing is written.
      if (collectionEntry && collectionEntry.row && collectionEntry.row !== 99999 && typeof rrWhereIsRow === 'function') {
        var _sw = await rrWhereIsRow(state.personalSheetId, PERSONAL_TAB, collectionEntry.row,
                                     collectionEntry.itemNum || itemNum, collectionEntry.inventoryId || '', { user: true });   // STALEPAGE
        if (!_sw.ok) {
          var _swErr = new Error('SALE_STOPPED');
          _swErr.rrWords = (_sw.why === 'busy' && typeof rrRowRefusedWords === 'function')
            ? rrRowRefusedWords(_sw, itemNum)
            : String(((typeof RR_FIND_BY_ID !== 'undefined' && RR_FIND_BY_ID.saleStopped) || '')).replace('{num}', collectionEntry.itemNum || itemNum);
          throw _swErr;
        }
        if (!_sw.offline) collectionEntry.row = _sw.row;
      }
      var _soldApRow = (await sheetsAppend(state.personalSheetId, 'Sold!A:' + soldEndCol(), [row])) || 0;   // v0.9.1196
      // Bug 19 (Session 154): group sale — handle the other selected pieces
      // BEFORE deleting the lead row (clearing rows doesn't shift row numbers
      // the way a delete does, so companion rows stay valid).
      if (window._pendingGroupSell) {
        var _gs = window._pendingGroupSell;
        for (var _i=0; _i<(_gs.sellPd||[]).length; _i++) {
          var _sp = state.personalData[_gs.sellPd[_i]];
          // v0.9.1267 (R3): identity-checked. A member whose row moved stays in
          // memory, because it is still on the sheet — forgetting it here is how
          // an item disappears from the app while sitting in the spreadsheet.
          var _spBlanked = true;
          if (_sp && _sp.row) { try { _spBlanked = await rrPersonalRemoveRow(_sp, _saleTag); } catch(e){ _spBlanked = false; } }
          if (_spBlanked) _rrSoldLeft.push(String(_gs.sellPd[_i]), String((_sp && _sp.inventoryId) || ''));   // STALEPAGE: its page follows (key, and id when it has one)
          if (_spBlanked) delete state.personalData[_gs.sellPd[_i]];
          // FIND BY ID (2026-11-04): a piece the sheet kept is named in the
          // last message, never "✓ Added to Sold!" over it.
          else if (!_rrSaleKeptNum) _rrSaleKeptNum = (_sp && _sp.itemNum) || itemNum;
        }
        for (var _j=0; _j<(_gs.sellIs||[]).length; _j++) {
          var _ip = (state.isData||{})[_gs.sellIs[_j]];
          // v0.9.1944: through the gate that keeps a copy first, and only
          // forgotten here once the sheet let go of it.
          var _isGone = !(_ip && _ip.row);
          if (_ip && _ip.row) { try { _isGone = await rrRemoveRowConfirmed(state.personalSheetId, 'Instruction Sheets', _ip.row, 'Instruction Sheets!A'+_ip.row+':K'+_ip.row, [['','','','','','','','','','','']], { num: _ip.itemNum || '', why: _saleTag }, 'Instruction Sheets list'); } catch(e){ _isGone = false; } }
          if (state.isData && _isGone) delete state.isData[_gs.sellIs[_j]];
        }
        for (var _k=0; _k<(_gs.ungroupPd||[]).length; _k++) {
          var _up = state.personalData[_gs.ungroupPd[_k]];
          if (_up && _up.row) {
            // Audit NEW #2 fix: hardcoded col V was groupId pre-Session-156,
            // post-reorder it's setId. Use personalColLetter('groupId') for the
            // right column (currently AB).
            try {
              var _gcUngroup = personalColLetter('groupId');
              await rrVerifiedRowUpdate(state.personalSheetId, PERSONAL_TAB, _up.row, PERSONAL_TAB + '!' + _gcUngroup + _up.row, [['']], { num: _up.itemNum || '', invId: _up.inventoryId || '' }, 'collection');
            } catch(e){}
            if (_up) _up.groupId='';
          }
        }
        for (var _m=0; _m<(_gs.ungroupIs||[]).length; _m++) {
          var _uip = (state.isData||{})[_gs.ungroupIs[_m]];
          if (_uip && _uip.row) { try { await rrVerifiedRowUpdate(state.personalSheetId, 'Instruction Sheets', _uip.row, 'Instruction Sheets!H'+_uip.row, [['']], { num: _uip.itemNum || '' }, 'Instruction Sheets list'); } catch(e){} if (_uip) _uip.groupId=''; }
        }
        window._pendingGroupSell = null;
      }
      // Session 176: ALWAYS clear the item's box / master-carton companion(s).
      // On the dashboard "Record a Sale" path _pendingGroupSell is null, so the
      // box was never removed and stranded as an orphan -BOX row. Run this BEFORE
      // the lead row delete so the box's stored row number is still valid.
      if (typeof _cleanupSoldItemBoxes === 'function') {
        try { await _cleanupSoldItemBoxes((collectionEntry && collectionEntry.itemNum) || itemNum, collectionEntry && collectionEntry.groupId, _saleTag); } catch(e) {}
      }
      // Delete the row from My Collection
      if (collectionEntry?.row) {
        // v0.9.1267 (R3): name the copy being sold. The Sold row has already
        // been written at this point, so a refused delete leaves the item in
        // BOTH places — which is recoverable and visible. Silently deleting
        // somebody else's 2343 instead is neither, so refusing is still right.
        const _soldGone = await sheetsDeleteRow(state.personalSheetId, PERSONAL_TAB, collectionEntry.row,
                                                { itemNum: collectionEntry.itemNum || itemNum,
                                                  inventoryId: collectionEntry.inventoryId || '',
                                                  why: _saleTag });   // v0.9.1944: the copy in Deleted Rows carries the sale's tag
        if (!_soldGone) {
          // FIND BY ID: the sale is saved but the copy is still in the collection —
          // say THAT (below, instead of "✓ Added to Sold!") and keep it on screen.
          console.warn('[sold] My Collection row was not removed — the sale is saved, the copy is still owned.');
          _rrSaleKeptNum = collectionEntry.itemNum || itemNum;
          _rrLeadKept = true;
        } else if (typeof _adjustRowsAfterDelete === 'function') {
          _adjustRowsAfterDelete(state.personalData, _soldGone, PERSONAL_TAB);   // the rows below it moved up
        }
      }
      // Session 176: drop the sold item from state right away so Items-I-Own and the
      // collection list update immediately (don't wait for the background reload).
      // FIND BY ID: only when the sheet really let go of it.
      // Review R4: by THIS copy's own answer — a group piece the sheet kept does not
      // keep the sold copy on screen after its row was deleted.
      if (!_rrLeadKept && _collKey && state.personalData[_collKey]) _rrSoldLeft.push(String(_collKey), String((collectionEntry && collectionEntry.inventoryId) || ''));   // STALEPAGE: its page follows (key, and id when it has one)
      if (!_rrLeadKept && _collKey && state.personalData[_collKey]) delete state.personalData[_collKey];
      // Bugfix 2026-04-14: clear any matching For Sale row when an item is marked sold.
      // Wizard sold path used to leave a stale row on the For Sale tab even though the
      // item was also in Sold. Mirror the cleanup that markForSaleAsSold already does.
      try {
        // Phase 3: look up For Sale by the sold item's inventoryId. The
        // collectionEntry is the item being sold so its inventoryId is the key.
        const _soldInvId = collectionEntry?.inventoryId || '';
        let fsEntry = _soldInvId ? state.forSaleData[_soldInvId] : null;
        let fsKey = _soldInvId;
        if (!fsEntry) {
          // Legacy fallback: scan for matching itemNum|variation
          const _ent = Object.entries(state.forSaleData || {}).find(function(e) {
            return e[1] && e[1].itemNum === itemNum && (e[1].variation || '') === (soldVariation || '');
          });
          if (_ent) { fsKey = _ent[0]; fsEntry = _ent[1]; }
        }
        // Audit H10: guard 99999 placeholder rows. Try a fresh lookup before write.
        if (fsEntry && fsEntry.row && fsEntry.row !== 99999 && fsEntry.row < 100000) {
          try {
            // v0.9.1944: this cleared the listing with NO copy kept — the one
            // removal in the sale paths the v0.9.1762 archive never saw. Now it
            // goes through the gate, tagged, so Returned can put the listing back.
            // …and the listing is only forgotten here once the sheet let go.
            var _fsGone = await rrRemoveRowConfirmed(state.personalSheetId, 'For Sale', fsEntry.row, `For Sale!A${fsEntry.row}:J${fsEntry.row}`, [['','','','','','','','','','']], { num: fsEntry.itemNum || '', invId: fsEntry.inventoryId || '', why: _saleTag }, 'For Sale list');
            if (_fsGone) delete state.forSaleData[fsKey];
          } catch (e) {
            console.warn('[H10] For Sale clear failed at row ' + fsEntry.row + ':', e && e.message);
          }
        } else if (fsEntry) {
          // synthetic row — just clean the in-memory entry; sheet row will be tidied on next Sync
          delete state.forSaleData[fsKey];
        }
      } catch(e) { console.warn('[Sold] clearing For Sale row failed:', e); }
      // 2026-05-18: also clear matching Upgrade row when sold. Without this the
      // Upgrade list shows a phantom row for an item the user no longer owns.
      try {
        // Phase 3: look up Upgrade by the sold item's inventoryId.
        const _soldInvId2 = collectionEntry?.inventoryId || '';
        let ugEntry = _soldInvId2 ? state.upgradeData[_soldInvId2] : null;
        let ugKey = _soldInvId2;
        if (!ugEntry) {
          const _ent = Object.entries(state.upgradeData || {}).find(function(e) {
            return e[1] && e[1].itemNum === itemNum && (e[1].variation || '') === (soldVariation || '');
          });
          if (_ent) { ugKey = _ent[0]; ugEntry = _ent[1]; }
        }
        // Audit H10: guard 99999 placeholder rows.
        if (ugEntry && ugEntry.row && ugEntry.row !== 99999 && ugEntry.row < 100000) {
          try {
            await rrVerifiedRowUpdate(state.personalSheetId, 'Want-Upgrade List', ugEntry.row, rrWuRowRange(ugEntry.row), [rrWuBlankRow()], { num: ugEntry.itemNum || '', invId: ugEntry.inventoryId || '' }, 'Want list');
          } catch (e) {
            console.warn('[H10] Upgrade clear failed at row ' + ugEntry.row + ':', e && e.message);
          }
          delete state.upgradeData[ugKey];
        }
      } catch(e) { console.warn('[Sold] clearing Upgrade row failed:', e); }
      // Move photo folder to Sold in Drive
      if (collectionEntry?.itemNum) {
        // v0.9.1238: pass the copy, not just the number — see driveMoveToSold.
        //
        // v0.9.1268 (R7): the answer used to be thrown away, so "the photos
        // moved", "there were none to move", "Drive refused" and "we looked in
        // the wrong place entirely" all looked identical from here. That is why
        // R7 could have survived a whole era migration without anyone noticing.
        //
        // The sale still stands either way — it is already written to the sheet,
        // and a Drive hiccup is not a reason to fail it. But the user is now
        // told where their photos actually are.
        let _photosMoved = false, _moveErr = '';
        try { _photosMoved = await driveMoveToSold(collectionEntry.itemNum, collectionEntry.inventoryId); }
        catch (e) { _moveErr = (e && e.message) || String(e); console.warn('Drive move failed:', e); }
        if (!_photosMoved) {
          console.warn('[Sold] photos for ' + collectionEntry.itemNum +
                       ' were NOT moved to Sold' + (_moveErr ? ': ' + _moveErr : ''));
          try {
            if (typeof showToast === 'function') {
              showToast('Sold — but the photos for ' + collectionEntry.itemNum +
                        ' could not be moved. They are still under My Collection Photos in your Drive.',
                        6000, true);
            }
          } catch (eT) {}
        }
      }

    } else if (tab === 'want') {
      // Audit H6 fix: include Manufacturer column. WANT_HEADERS is 6 cols.
      const _wMfr = rrMakerOf({ row: (typeof _wizAddRow === 'function') ? _wizAddRow() : null, chosen: _rrAddChosenMaker(d) });   // 2026-11-03: the row's maker, else the collector's choice, else blank
      const _wPriority = d.priority || 'Medium';
      const _wPrice = d.expectedPrice || '';
      const _wNotes = (d.notes || '').trim();
      const _wTargetCond = (d.targetCondition != null && d.targetCondition !== '') ? String(d.targetCondition) : '';
      // wantline (2026-12-29): the catalog line of the row he picked — recorded on the
      // Want row (Era column) so it shows its item after the app reopens, even in a
      // line he does not collect. Only when that row IS this number. The partners
      // (tender, B unit, second A) are filed in the same line as the lead.
      const _wLeadRow = (typeof _wizAddRow === 'function') ? _wizAddRow() : null;
      const _wEra = (_wLeadRow && typeof rrWantEraOf === 'function' && (_rrRowIsNum(_wLeadRow, itemNum) || _rrRowIsNum(_wLeadRow, _rawItemNum))) ? rrWantEraOf(_wLeadRow) : '';

      // Brad (Session 161+): if the user picked a grouping in the wizard
      // (engine+tender / AA / AB / ABA), build a list of partner item#s and
      // write a Want row for EACH item with a shared groupId. Single items
      // skip the partner list and write one row.
      var _wPartners = [];
      var _wuLastApRow = 0;   // v0.9.1196: last appended want row, for the fallback optimistic insert
      var _wGrp = d._itemGrouping || 'single';
      if (_wGrp === 'engine_tender' && d.tenderMatch && d.tenderMatch !== 'none') {
        _wPartners.push({ num: String(d.tenderMatch), variation: '' });
      } else if ((_wGrp === 'aa' || _wGrp === 'ab' || _wGrp === 'aba') && d.unit2ItemNum) {
        _wPartners.push({ num: String(d.unit2ItemNum), variation: '' });
        if (_wGrp === 'aba' && d.unit3ItemNum) {
          _wPartners.push({ num: String(d.unit3ItemNum), variation: '' });
        }
      }

      // Generate a groupId shared by all partners (incl. the lead item) when grouping is set.
      var _wGroupId = '';
      if (_wPartners.length > 0) {
        _wGroupId = (typeof genGroupId === 'function') ? genGroupId() :
          ('grp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7));
      }

      // Build full list of items to save (lead + partners).
      var _wAllItems = [{ num: itemNum, variation: variation }].concat(_wPartners);

      for (const _w of _wAllItems) {
        var _wKey = (_w.num + '|' + (_w.variation || ''));
        const row = [_w.num, _w.variation || '', _wPriority, _wPrice, _wNotes, _wMfr];
        const existing = state.wantData[_wKey];
        // Want-Upgrade combined 9-col schema: [item#, var, ListType, priority,
        // targetPrice, targetCondition, upgradingInvId, notes, manufacturer].
        // For Want rows we also store groupId in the Notes column suffix when
        // partners exist, so the renderer can show paperclip grouping. (Notes
        // field carries "[grp:<id>] <user notes>" if grouped.)
        var _notesWithGrp = _wGroupId ? ('[grp:' + _wGroupId + '] ' + _wNotes).trim() : _wNotes;
        if (existing && existing.row) {
          const wuRow = [row[0], row[1], 'Want', row[2], row[3], _wTargetCond, '', _notesWithGrp, row[5]];
          const _wExp = { num: existing.itemNum || '', invId: existing.inventoryId || '' };
          const _wOk = await rrVerifiedRowUpdate(state.personalSheetId, 'Want-Upgrade List', existing.row, rrWuRowRange(existing.row), [wuRow], _wExp, 'Want list');
          // wantline: its line, in its own cell (the rest of the row untouched)
          if (_wOk) {
            // review #1: the entry in memory says what the sheet now says (the later
            // optimistic write keeps this entry, so it must be current)
            Object.assign(existing, { priority: _wPriority, expectedPrice: _wPrice, targetCondition: _wTargetCond,
              notes: _wNotes, manufacturer: _wMfr, groupId: _wGroupId });   // as the sheet now says (review R2)
            if (_wExp.foundRow) existing.row = _wExp.foundRow;
          }
          if (_wOk && _wEra && String(existing.era || '') !== _wEra && typeof rrWuSaveEra === 'function') {
            // in memory either way (review R2): a write queued offline still goes up,
            // and this session loads the line now
            await rrWuSaveEra(_wExp.foundRow || existing.row, _wEra, existing.itemNum || _w.num, existing.inventoryId || '');
            existing.era = _wEra;
          }
        } else {
          const wuAppendRow = (typeof rrWuFullRow === 'function')
            ? rrWuFullRow([row[0], row[1], 'Want', row[2], row[3], _wTargetCond, '', _notesWithGrp, row[5]], _wEra)   // wantline
            : [row[0], row[1], 'Want', row[2], row[3], _wTargetCond, '', _notesWithGrp, row[5]];
          var _wuApRow = await sheetsAppend(state.personalSheetId, rrWuAppendRange(), [wuAppendRow]);   // v0.9.1196
          _wuLastApRow = _wuApRow || 0;
          // Optimistic state mirror — store CLEAN notes (without [grp:xxx])
          // and the parsed groupId as a separate field, matching how the
          // loader will parse it back when next fetched.
          state.wantData[_wKey] = {
            row: _wuApRow || 0, itemNum: _w.num, variation: _w.variation || '',
            priority: _wPriority, expectedPrice: _wPrice,
            targetCondition: _wTargetCond, notes: _wNotes,
            manufacturer: _wMfr, listType: 'Want', groupId: _wGroupId,
            era: _wEra,   // wantline
          };
        }
      }

      // Only run the post-save partner prompt when the wizard's own grouping
      // didn't already capture a partner (so single-item saves still get the
      // "also add tender?" prompt).
      if (_wPartners.length === 0 && typeof _checkWantPartners === 'function') {
        setTimeout(() => _checkWantPartners(itemNum, variation, _wPriority, _wPrice, _wNotes, _wMfr), 500);   // v0.9.1840: the maker rides along as the partners' lookup hint
      }
    }

    // ── Save individual box rows for grouped items (each box gets its own Inventory ID) ──
    if (groupId && tab === 'collection') {
      try {
        // Unit 1 box
        if (d.hasBox === 'Yes') {
          const _bxVar = d.boxVariation || '';
          const _bxDesc = d.boxVariationDesc || '';
          const u1BoxRow = _buildGroupBoxRow(itemNum, d.boxCond || row[PERSONAL_FIELD_INDEX.boxCond], boxPhotos[0] || row[PERSONAL_FIELD_INDEX.photoBox] || '', groupId, d.datePurchased, itemNum, _bxVar, _bxDesc, _resolveSaveEra());
          // 2026-11-22 (howmany): each copy that has its box gets its OWN box row in
          // its own group — as if added one at a time. All the box rows go in one
          // append. The box photo stays with the first.
          const _hmBoxRows = _hmCopies.filter(c => c[PERSONAL_FIELD_INDEX.groupId]).map(c =>
            _buildGroupBoxRow(itemNum, d.boxCond || row[PERSONAL_FIELD_INDEX.boxCond], '', c[PERSONAL_FIELD_INDEX.groupId], d.datePurchased, itemNum, _bxVar, _bxDesc, _resolveSaveEra()));
          const _bx1ApRow = await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [u1BoxRow].concat(_hmBoxRows));   // v0.9.1196
          var _bxNote = 'Box for ' + itemNum;
          if (_bxDesc) _bxNote += ' — ' + _bxDesc;
          state.personalData[u1BoxRow[PERSONAL_FIELD_INDEX.inventoryId]] = rrSavedRecord(u1BoxRow, _bx1ApRow || 0, {
            row: _bx1ApRow || 0, itemNum: itemNum + '-BOX', variation: _bxVar,
            status: 'Owned', owned: true,
            condition: d.boxCond || row[PERSONAL_FIELD_INDEX.boxCond] || '', hasBox: 'Yes', boxCond: d.boxCond || row[PERSONAL_FIELD_INDEX.boxCond] || '',
            notes: _bxNote, matchedTo: itemNum,
            inventoryId: u1BoxRow[PERSONAL_FIELD_INDEX.inventoryId], groupId: groupId,
          });
          _stampSaved(state.personalData[u1BoxRow[PERSONAL_FIELD_INDEX.inventoryId]]);
          // 2026-11-22 (howmany): the copies' box rows, in memory as written
          _hmBoxRows.forEach(function (bx, bi) {
            var _hbId = bx[PERSONAL_FIELD_INDEX.inventoryId], _hbRow = _bx1ApRow ? (_bx1ApRow + 1 + bi) : 0;
            state.personalData[_hbId] = rrSavedRecord(bx, _hbRow, {
              row: _hbRow, itemNum: itemNum + '-BOX', variation: _bxVar,
              status: 'Owned', owned: true,
              condition: d.boxCond || row[PERSONAL_FIELD_INDEX.boxCond] || '', hasBox: 'Yes', boxCond: d.boxCond || row[PERSONAL_FIELD_INDEX.boxCond] || '',
              notes: _bxNote, matchedTo: itemNum,
              inventoryId: _hbId, groupId: bx[PERSONAL_FIELD_INDEX.groupId],
            });
            _stampSaved(state.personalData[_hbId]);
          });
        }
        // Unit 2 box (set save)
        if (isSetSave && d.unit2HasBox === 'Yes' && d.unit2ItemNum) {
          const u2Num = (d.unit2ItemNum || '').trim();
          const u2BoxRow = _buildGroupBoxRow(u2Num, d.unit2BoxCond || '', Object.values(d.photosUnit2Box || {}).find(v => v) || '', groupId, d.datePurchased, itemNum, undefined, undefined, _resolveSaveEra());
          const _bx2ApRow = await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [u2BoxRow]);   // v0.9.1196
          state.personalData[u2BoxRow[PERSONAL_FIELD_INDEX.inventoryId]] = rrSavedRecord(u2BoxRow, _bx2ApRow || 0, {
            row: _bx2ApRow || 0, itemNum: u2Num + '-BOX', variation: '',
            status: 'Owned', owned: true,
            condition: d.unit2BoxCond || '', hasBox: 'Yes', boxCond: d.unit2BoxCond || '',
            notes: 'Box for ' + u2Num, matchedTo: u2Num,
            inventoryId: u2BoxRow[PERSONAL_FIELD_INDEX.inventoryId], groupId: groupId,
          });
          _stampSaved(state.personalData[u2BoxRow[PERSONAL_FIELD_INDEX.inventoryId]]);
        }
        // Unit 3 box (ABA save)
        if (isSetSave && d.setType === 'ABA' && d.unit3HasBox === 'Yes') {
          const u3Num = _pdSuffix((d.unit3ItemNum || _rawItemNum).trim(), d.unit3Power);
          const u3BoxRow = _buildGroupBoxRow(u3Num, d.unit3BoxCond || '', Object.values(d.photosUnit3Box || {}).find(v => v) || '', groupId, d.datePurchased, itemNum, undefined, undefined, _resolveSaveEra());
          const _bx3ApRow = await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [u3BoxRow]);   // v0.9.1196
          state.personalData[u3BoxRow[PERSONAL_FIELD_INDEX.inventoryId]] = rrSavedRecord(u3BoxRow, _bx3ApRow || 0, {
            row: _bx3ApRow || 0, itemNum: u3Num + '-BOX', variation: '',
            status: 'Owned', owned: true,
            condition: d.unit3BoxCond || '', hasBox: 'Yes', boxCond: d.unit3BoxCond || '',
            notes: 'Box for ' + u3Num, matchedTo: u3Num,
            inventoryId: u3BoxRow[PERSONAL_FIELD_INDEX.inventoryId], groupId: groupId,
          });
          _stampSaved(state.personalData[u3BoxRow[PERSONAL_FIELD_INDEX.inventoryId]]);
        }
        // Tender box (paired save)
        if (isPairedSave && d.tenderHasBox === 'Yes') {
          const tNum = d.tenderMatch.trim();
          const tBoxRow = _buildGroupBoxRow(tNum, d.tenderBoxCond || '', Object.values(d.photosTenderBox || {}).find(v => v) || '', groupId, d.datePurchased, itemNum, undefined, undefined, _resolveSaveEra());
          const _bxtApRow = await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [tBoxRow]);   // v0.9.1196
          state.personalData[tBoxRow[PERSONAL_FIELD_INDEX.inventoryId]] = rrSavedRecord(tBoxRow, _bxtApRow || 0, {
            row: _bxtApRow || 0, itemNum: tNum + '-BOX', variation: '',
            status: 'Owned', owned: true,
            condition: d.tenderBoxCond || '', hasBox: 'Yes', boxCond: d.tenderBoxCond || '',
            notes: 'Box for ' + tNum, matchedTo: tNum,
            inventoryId: tBoxRow[PERSONAL_FIELD_INDEX.inventoryId], groupId: groupId,
          });
          _stampSaved(state.personalData[tBoxRow[PERSONAL_FIELD_INDEX.inventoryId]]);
        }
      } catch(e) { rrSaveMissed(e, 'the box'); }   // v0.9.2048 (C17): was console-only — the item saved, its box did not, unsaid
    }

    // ── Save instruction sheet if user said they have one ──
    // v0.9.1585: IDEMPOTENT. On an edit of an item that already owns its
    // {itemNum}-IS row (derived Yes, or the user re-answered Yes), saving
    // must not mint a TWIN -IS row. The guard checks the live data, not
    // just the wizard flag, so even a fresh add that raced a previous
    // save cannot double up.
    var _isAlready = false;
    try {
      var _wantIS2 = itemNum + '-IS';
      _isAlready = Object.values(state.personalData || {}).some(function (p) {
        return p && p.owned && String(p.itemNum || '').trim() === _wantIS2;
      });
    } catch (e) {}
    // 2026-12-01 (isyesno, review r2): a copy being finished whose sheet is already RECORDED (a -IS piece or an
    // Instruction Sheets row of its own — wizard.js sets _hasISExisting) never gets a twin piece either.
    if (d.hasIS === 'Yes' && tab === 'collection' && !_isAlready && !d._hasISExisting) {
      try {
        const isSheetNum = (d.is_sheetNum || '').trim() || itemNum + '-IS';
        const isPhotoObj = d.photosIS || {};
        let isPhotoLink = '';
        if (Object.keys(isPhotoObj).some(k => isPhotoObj[k]?.file)) {
          await driveEnsureSetup();
          if (!driveCache.isPhotosId) {
            driveCache.isPhotosId = await driveFindOrCreateFolder('Instruction Sheet Photos', driveCache.vaultId);
          }
          const isFolderName = itemNum + ' - ' + isSheetNum;
          const isFolderId = await driveFindOrCreateFolder(isFolderName, driveCache.isPhotosId);
          isPhotoLink = 'https://drive.google.com/drive/folders/' + isFolderId;
          for (const [viewKey, fileObj] of Object.entries(isPhotoObj)) {
            if (!fileObj?.file) continue;
            const fname = isFolderName + ' ' + viewKey + '.' + (fileObj.file.name.split('.').pop() || 'jpg');
            await driveUploadPhoto(fileObj.file, fname, isFolderId).catch(e => rrPhotoMissed(e, 'instruction sheet photo'));
          }
        }
        // Session 154: an instruction sheet is now a normal grouped item (like
        // a box) — itemNum is always {parent}-IS so it folds via the -IS tag.
        // The user's own sheet number / form code go into the notes.
        const isInvId = nextInventoryId();
        const _isItemNum = itemNum + '-IS';
        let _isNotes = 'Instruction Sheet for ' + itemNum;
        if (isSheetNum && isSheetNum !== _isItemNum) _isNotes += ' \u00B7 Sheet ' + isSheetNum;
        if (d.is_formCode) _isNotes += ' \u00B7 Form ' + d.is_formCode;
        // Session 156: isRow via buildPersonalRow
        const isRow = buildPersonalRow({
          itemNum: _isItemNum,
          condition: d.is_condition || '',
          photoItem: isPhotoLink || '',
          notes: _isNotes,
          datePurchased: d.datePurchased || '', purchasedFrom: d.purchasedFrom || '',
          matchedTo: itemNum,
          inventoryId: isInvId,
          groupId: groupId,
          era: _resolveSaveEra(),   // v0.9.2026: the item's era (its maker follows in buildPersonalRow) — it was saved blank and counted as Lionel Postwar
        });
        const _isApRow2 = await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [isRow]);   // v0.9.1196
        state.personalData[isInvId] = rrSavedRecord(isRow, _isApRow2 || 0, {
          row: _isApRow2 || 0, itemNum: _isItemNum, variation: '',
          status: 'Owned', owned: true,
          condition: d.is_condition || '', notes: _isNotes,
          photoItem: isPhotoLink || '', matchedTo: itemNum,
          inventoryId: isInvId, groupId: groupId,
        });
        _stampSaved(state.personalData[isInvId]);
      } catch(e) { rrSaveMissed(e, 'the instruction sheet'); }   // v0.9.2048 (C17): was console-only — the item saved, its sheet did not, unsaid
    }

    // ── Save master box if user said they have one (grouped items only) ──
    if (d.hasMasterBox === 'Yes' && tab === 'collection') {
      try {
        const mbItemNum = _rawItemNum + '-MBOX';
        const mbInvId = nextInventoryId();
        // Upload master box photos if any
        let mbPhotoLink = '';
        const mbPhotoObj = d.photosMasterBox || {};
        if (Object.keys(mbPhotoObj).some(k => mbPhotoObj[k]?.file)) {
          await driveEnsureSetup();
          const mbFolderId = await driveEnsureItemFolder(mbItemNum);
          mbPhotoLink = 'https://drive.google.com/drive/folders/' + mbFolderId;
          for (const [viewKey, fileObj] of Object.entries(mbPhotoObj)) {
            if (!fileObj?.file) continue;
            const fname = mbItemNum + ' ' + viewKey + '.' + (fileObj.file.name.split('.').pop() || 'jpg');
            await driveUploadPhoto(fileObj.file, fname, mbFolderId).catch(e => rrPhotoMissed(e, 'master carton photo'));
          }
        }
        // Session 156: mbRow (master box) via buildPersonalRow
        const mbRow = buildPersonalRow({
          itemNum: mbItemNum,
          condition: d.masterBoxCond || '',
          hasBox: 'Yes',
          boxCond: d.masterBoxCond || '',
          photoBox: mbPhotoLink,
          notes: (d.masterBoxNotes || '').trim() || RR_MASTER_CARTON + ' for ' + _rawItemNum,   // v0.9.2026: the name
          datePurchased: d.datePurchased || '', purchasedFrom: d.purchasedFrom || '',
          matchedTo: itemNum,
          setId: setId || '',
          inventoryId: mbInvId,
          groupId: groupId,
          location: d.location || '',
          ..._rrUserFieldValues(d),
          era: _resolveSaveEra(),
          manufacturer: _resolveSaveMfr(),
        });
        const _mbApRow = await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [mbRow]);   // v0.9.1196
        // Add to local state
        state.personalData[mbInvId] = rrSavedRecord(mbRow, _mbApRow || 0, {
          row: _mbApRow || 0, itemNum: mbItemNum, variation: '',
          status: 'Owned', owned: true,
          itemType: 'Master Carton',
          condition: d.masterBoxCond || '', hasBox: 'Yes', boxCond: d.masterBoxCond || '',
          notes: (d.masterBoxNotes || '').trim() || RR_MASTER_CARTON + ' for ' + _rawItemNum,
          matchedTo: itemNum, setId: setId || '',
          inventoryId: mbInvId, groupId: groupId,
        });
        _stampSaved(state.personalData[mbInvId]);
      } catch(e) { rrSaveMissed(e, 'the ' + RR_MASTER_CARTON.toLowerCase()); }   // v0.9.2048 (C17): was console-only
    }

    // ── Set mode: record saved item, advance to next item or return to set box steps ──
    if (d._setMode && tab === 'collection') {
      const _saved   = d._setItemsSaved || [];
      _saved.push(itemNum);
      const _curIdx  = d._setItemIndex || 0;
      const _nextIdx = _curIdx + 1;

      // After loco (item 0) saves, snapshot its purchase data for reference in other items
      const _setPrice = _curIdx === 0 ? (d.priceItem || '') : (d._setPrice || '');
      const _setDate  = _curIdx === 0 ? (d.datePurchased || '') : (d._setDate  || '');
      const _setWorth = _curIdx === 0 ? (d.userEstWorth || '') : (d._setWorth || '');

      wizard.data._setItemsSaved = _saved;
      wizard.data._setUploadsAll = (d._setUploadsAll || []).concat(d._rrAddUploads || []);   // 2026-11-07 (finding 10): this member's pictures, kept for a cancelled set
      wizard.data._setItemIndex  = _nextIdx;
      wizard.data._setPrice      = _setPrice;
      wizard.data._setDate       = _setDate;
      wizard.data._setWorth      = _setWorth;
      // ── v0.9.1124 (audit finding) ────────────────────────────────────────
      // Every OTHER save path drops the new row straight into state.personalData
      // so it appears without waiting for Sheets (the "optimistic update" block
      // further down). Set members return HERE, a hundred lines before it — so
      // a set member was written to the sheet and existed nowhere in memory
      // until the next full reload. Three things broke off that one gap:
      //   · Cancelling a set mid-entry reported "0 items removed" and left the
      //     rows behind, because rrRemoveSetGroup scans state.personalData.
      //     (This is exactly what left Brad four orphan 1562W rows.)
      //   · _flushPending waits for an owned row with that number to exist, so
      //     set photos could not file until a reload.
      //   · The set didn't show in My Collection until a reload either.
      // Same shape and same fields as the main optimistic insert below.
      try {
        var _setOptId = (row && row[PERSONAL_FIELD_INDEX.inventoryId]) || ('temp_' + itemNum + '_' + _curIdx);
        // v0.9.1941: the member's record is the ROW it was written as, through the
        // load's own reader — the same rule as the main insert below.
        state.personalData[_setOptId] = rrSavedRecord(_mainWrittenRow || row, _mainApRow || 0, {
          inventoryId: _setOptId, itemNum: itemNum, variation: variation, groupId: groupId || '',
          setId: (typeof setId !== 'undefined' ? (setId || '') : ''),
          era: _resolveSaveEra(), manufacturer: ((_mainWrittenRow || row) || [])[PERSONAL_FIELD_INDEX.manufacturer] || '',   // 2026-11-03: what the row wrote
        });
        _stampSaved(state.personalData[_setOptId]);
      } catch (eOpt) { console.warn('[set] optimistic insert:', eOpt); }
      // 2026-11-08 (setfix): the rows THIS save created — the only rows the
      // walk's Cancel may delete (rrSetWalkRecordAdded).
      try { if (_rrSetBefore) rrSetWalkRecordAdded(d, _rrSetBefore, { gid: d._existingGroupId || d._setGroupId }); } catch (eAd) { console.warn('[set] added record:', eAd); }
      // v0.9.1122: THIS member is now on the sheet — arm its staged inbox
      // photo so the very next _flushPending (inside buildDashboard) files it.
      // Before this, set photos were armed at button-click time and filed
      // themselves against a set Brad had already added once, which no cancel
      // could undo. (The insert above is what lets that flush actually find
      // the item without a reload.)
      try { if (typeof rrPinSetPhotoSaved === 'function') rrPinSetPhotoSaved(itemNum); } catch (ePh) {}
      buildDashboard();
      renderBrowse();
      showToast(`✓ ${itemNum} saved (${_saved.length} of ${(d._setFinalItems||[]).length})`);
      launchSetItemWizard();
      return;
    }

    // v0.9.1130 (audit #4): a single add from the photo inbox parks its
    // "file these photos" note in staging now, exactly like a set member.
    // THIS is the moment it becomes real — the row is on the sheet, so the
    // note can be armed. Cancel before here and the photos stay in the inbox.
    if (tab === 'collection') {
      try {
        // v0.9.1560 — the ephemera lane has re-keyed its staged note to the
        // row's REAL number before arming since v0.9.1109; this lane never
        // did. A powered unit stages under the number the inbox read (2344)
        // but saves as 2344-P. Re-key first so the arm finds the note under
        // its exact name; the tiered matcher in rrPinSetPhotoSaved is the
        // safety net, not the plan.
        // v0.9.2053: the safety net — the hold is still there before it is armed
        // (re-made from this Add screen's own photos if it was let go meanwhile).
        if (d._pinStagedNum && typeof rrPinEnsureStaged === 'function')
          rrPinEnsureStaged(d._pinStagedNum, (d._addPhotoDriveIds && d._addPhotoDriveIds.length) ? d._addPhotoDriveIds : [d._addPhotoDriveId]);
        if (d._pinStagedNum && d._pinStagedNum !== itemNum &&
            typeof rrPinRekeyStaged === 'function') rrPinRekeyStaged(d._pinStagedNum, itemNum);
        if (typeof rrPinSetPhotoSaved === 'function') {
          rrPinSetPhotoSaved(itemNum);
          // v0.9.1560 — partner units were NEVER armed: only the lead got
          // its staged photos, so -T / -C rows sat photoless forever. Arm
          // each partner row that just reached the sheet, using the same
          // suffixing their rows were built with above.
          if (isSetSave && d.unit2ItemNum)
            rrPinSetPhotoSaved(_pdSuffix((d.unit2ItemNum || '').trim(), _unit2PowerOf(d)));
          if (isSetSave && d.unit3ItemNum)
            rrPinSetPhotoSaved(_pdSuffix((d.unit3ItemNum || '').trim(), d.unit3Power));
        }
      } catch (ePs) {}
    }
    try { if (typeof rrSyncLog === 'function') rrSyncLog('saveComplete', String(itemNum || '').slice(0, 24) + ' row=' + _mainApRow); } catch (eL) {}
    d._saveComplete = true;
    closeWizard();

    // ── If _alsoListForSale flag is set (For Sale page → "Not in my collection"),
    // ── append a For Sale row for the newly-saved collection item. ──
    if (d._alsoListForSale && tab === 'collection') {
      try {
        // Resolve the inventoryId from the just-saved row, or fall back to a synthetic key.
        var _alfInvId = (row && PERSONAL_FIELD_INDEX && row[PERSONAL_FIELD_INDEX.inventoryId])
          ? String(row[PERSONAL_FIELD_INDEX.inventoryId])
          : '';
        var _alfFsRow = [
          d.itemNum || '',
          d.variation || '',
          String(d.condition || ''),
          String(d.forSale_salePrice || ''),     // Asking price
          d.forSale_dateListed || '',             // Date listed
          d.notes || '',                          // Notes pulled from condition-details
          String(d.priceItem || ''),              // Original price paid
          String(d.userEstWorth || ''),           // Est worth
          _alfInvId,
          (row && row[PERSONAL_FIELD_INDEX.manufacturer]) || '',   // 2026-11-03: the maker the collection row just wrote
        ];
        var _alfApRow = (await sheetsAppend(state.personalSheetId, 'For Sale!A:J', [_alfFsRow])) || 0;   // v0.9.1196
        // Mirror into state for instant rendering
        if (!state.forSaleData) state.forSaleData = {};
        var _alfKey = _alfInvId || ('legacy-row-' + Date.now());
        state.forSaleData[_alfKey] = {
          row: _alfApRow || 0,  // v0.9.1196: real row from the append (0 only if the API answered oddly)
          itemNum: d.itemNum || '',
          variation: d.variation || '',
          condition: String(d.condition || ''),
          askingPrice: String(d.forSale_salePrice || ''),
          dateListed: d.forSale_dateListed || '',
          notes: d.notes || '',
          originalPrice: String(d.priceItem || ''),
          estWorth: String(d.userEstWorth || ''),
          inventoryId: _alfInvId,
          manufacturer: (row && row[PERSONAL_FIELD_INDEX.manufacturer]) || '',
        };
        if (typeof showToast === 'function') showToast('Listed for sale at $' + (d.forSale_salePrice || '0'), 2800);
        if (typeof buildForSalePage === 'function') buildForSalePage();
      } catch(e) {
        rrSaveMissed(e, 'the For Sale listing');   // v0.9.2048 (C17): was console-only — the item saved, the listing did not, unsaid
      }
    }

    // ── If this came from the Want List, clean up the want entry ──
    if (d._fromWantList && d._fromWantKey && tab === 'collection') {
      _wsTakeOffWant(d._fromWantKey);   // 2026-12-02 (addlink): the ONE take-off (the hand-entry save uses it too)
      // 2026-11-25 (wantsets, [stated] Brad "it should just be one row like the
      // my collection"): Got It on a want SET adds every piece — so every piece's
      // want row comes off too, not just the lead's. Only a partner this save
      // really added (the walk can be changed to one piece on the way).
      var _wmSaved = [d.tenderMatch, d.unit2ItemNum, d.unit3ItemNum].filter(function (x) { return x && x !== 'none'; }).map(String);
      if ((d._itemGrouping || 'single') !== 'single') (d._fromWantMateKeys || []).forEach(function (mk) {
        if (!mk || !_wmSaved.some(function (x) { return _wsPieceKey(x) === _wsPieceKey(mk.num); })) return;   // 2026-11-27 (upgradesets3): 2343T = 2343T-D
        var _we = state.wantData[mk.key];
        if (!_we) return;
        if (_we.row) rrVerifiedRowUpdate(state.personalSheetId, 'Want-Upgrade List', _we.row, rrWuRowRange(_we.row), [rrWuBlankRow()], { num: _we.itemNum || '', invId: _we.inventoryId || '' }, 'Want list').catch(e => console.warn('Want cleanup error:', e));
        delete state.wantData[mk.key];
      });
      buildWantPage();
      if (typeof showToast === 'function') showToast('Removed from Want list', 2500);
    }
    // ── If this came from the Upgrade List, clean up the upgrade entry ──
    if (d._fromUpgradeList && d._fromUpgradeKey && tab === 'collection') {
      const ugEntry = state.upgradeData[d._fromUpgradeKey];
      if (ugEntry && ugEntry.row) {
        rrVerifiedRowUpdate(state.personalSheetId, 'Want-Upgrade List', ugEntry.row, rrWuRowRange(ugEntry.row), [rrWuBlankRow()], { num: ugEntry.itemNum || '', invId: ugEntry.inventoryId || '' }, 'Want list').catch(e => console.warn('Upgrade cleanup error:', e));
      }
      delete state.upgradeData[d._fromUpgradeKey];
      // 2026-11-25 (upgradesets): Got It on an Upgrade SET — every piece this
      // save really added comes off the Upgrade list (one owner: removeUpgradeItem).
      var _umSaved = [d.tenderMatch, d.unit2ItemNum, d.unit3ItemNum].filter(function (x) { return x && x !== 'none'; }).map(String);
      if ((d._itemGrouping || 'single') !== 'single' && typeof removeUpgradeItem === 'function') (d._fromUpgradeMateKeys || []).forEach(function (mk) {
        if (!mk || !_umSaved.some(function (x) { return _wsPieceKey(x) === _wsPieceKey(mk.num); }) || !state.upgradeData[mk.key]) return;   // 2026-11-27 (upgradesets3): 2343T = 2343T-D
        removeUpgradeItem(mk.key, { quiet: true }).catch(function (e) { console.warn('Upgrade cleanup error:', e); });
      });
      if (typeof buildUpgradePage === 'function') buildUpgradePage();
      if (typeof showToast === 'function') showToast('Removed from Upgrade list', 2500);
    }
    // ── General case: user added an item that happens to match a wishlist entry.
    // The banner on the conditionDetails step sets d._cleanupWishlistMatches with
    // any matching entry's identifying info. We only clean rows the user
    // confirmed (checkbox stayed checked).
    if (d._cleanupWishlistMatches && Array.isArray(d._cleanupWishlistMatches) && tab === 'collection') {
      d._cleanupWishlistMatches.forEach(function(m) {
        if (!m || !m.row || m.unchecked) return;
        // v0.9.1252 (row-identity audit, finding 10): m.row was captured when
        // the banner appeared, which can be many wizard steps and several photo
        // uploads earlier. m.key is the stable store key and is right here —
        // read the row off the live entry instead of the stale snapshot, so a
        // Want-Upgrade row deleted in the meantime cannot make this blank a
        // different want entry.
        var _tbl = (m.listType === 'Upgrade') ? state.upgradeData : state.wantData;
        var _live = (_tbl && m.key) ? _tbl[m.key] : null;
        var _row = (_live && _live.row) || m.row;
        if (m.key && !_live) {
          console.warn('[wishlist cleanup] entry', m.key, 'is gone — not blanking row', m.row);
          return;
        }
        // v0.9.1323: the v0.9.1252 fix re-reads the row off the LIVE entry,
        // which beats the stale snapshot — but state can still lag the sheet
        // (another device deletes a want row between load and save). The two
        // sibling cleanups above already write through the guarded writer;
        // this one joins them, checked against the entry's own identity.
        rrVerifiedRowUpdate(state.personalSheetId, 'Want-Upgrade List', _row,
          rrWuRowRange(_row),
          [rrWuBlankRow()],
          { num: (_live && _live.itemNum) || m.itemNum || '', invId: (_live && _live.inventoryId) || '' },
          'Want list'
        ).catch(e => console.warn('Wishlist cleanup error:', e));
        if (m.listType === 'Upgrade' && m.key && state.upgradeData) delete state.upgradeData[m.key];
        if (m.listType === 'Want'    && m.key && state.wantData)    delete state.wantData[m.key];
      });
      if (typeof buildUpgradePage === 'function') buildUpgradePage();
      if (typeof buildWantPage    === 'function') buildWantPage();
      var _removed = d._cleanupWishlistMatches.filter(m => m && !m.unchecked).length;
      if (_removed > 0 && typeof showToast === 'function') {
        showToast('Removed from ' + (_removed > 1 ? 'wishlist entries' : (d._cleanupWishlistMatches[0].listType + ' list')), 2500);
      }
    }

    // ── Optimistic update: inject directly into state so item appears immediately ──
    // Don't wait for Sheets to propagate — add it to state right now
    const _optInvId = row && row[PERSONAL_FIELD_INDEX.inventoryId] ? row[PERSONAL_FIELD_INDEX.inventoryId] : ('temp_' + Date.now());
    // For updates (completing QE), remove old key first then insert under inventoryId
    if (d._fillTargetKey && d._fillTargetKey !== _optInvId && state.personalData[d._fillTargetKey]) {
      delete state.personalData[d._fillTargetKey];
    }
    if (tab === 'collection') {
      // v0.9.1941: the record is the ROW THIS SAVE WROTE, read by the same reader
      // the start-up load uses (rrPersonalRecordFromRow, app-data.js) — so the
      // photo folder, box photo, Master Row ID and every other column are in
      // memory exactly as the next load will read them. The hand-kept field
      // list that stood here dropped the photo link: Brad's three new photos
      // showed nowhere until a reload. Only what a sheet row cannot carry is
      // laid over it: the session's own era / maker words when the row's are blank.
      state.personalData[_optInvId] = rrSavedRecord(_mainWrittenRow || row, _mainApRow || 0, {
        inventoryId: _optInvId, itemNum: itemNum, variation: variation, groupId: groupId || '',
        era: _resolveSaveEra(), manufacturer: ((_mainWrittenRow || row) || [])[PERSONAL_FIELD_INDEX.manufacturer] || '',   // 2026-11-03: what the row wrote
      });
      _stampSaved(state.personalData[_optInvId]);
      // 2026-11-22 (howmany): every copy is in memory as its own piece, read
      // from the row it was written as — same reader, same rule as the first.
      _hmCopies.forEach(function (c, ci) {
        var _hcId = c[PERSONAL_FIELD_INDEX.inventoryId];
        state.personalData[_hcId] = rrSavedRecord(c, _mainApRow ? (_mainApRow + 1 + ci) : 0, {
          inventoryId: _hcId, itemNum: itemNum, variation: variation, groupId: c[PERSONAL_FIELD_INDEX.groupId] || '',
          era: _resolveSaveEra(), manufacturer: c[PERSONAL_FIELD_INDEX.manufacturer] || '',
        });
        _stampSaved(state.personalData[_hcId]);
      });
    } else if (tab === 'sold') {
      var _osk = _newSoldKey();
      state.soldData[_osk] = {
        row: (typeof _soldApRow !== 'undefined' && _soldApRow) || 0, key: _osk, itemNum, variation,   // v0.9.1196
        condition: d.condition || '',
        priceItem: d.priceItem || '',
        salePrice: d.salePrice || '',
        dateSold: d.dateSold || (rrToday()),
        notes: d.notes || '',
        soldTo: d.soldTo || '', soldAt: (d.soldAt || '').trim(),   // v0.9.1944
        inventoryId: (typeof _soldInvIdForState !== 'undefined' && _soldInvIdForState) || '',
      };
    } else if (tab === 'want') {
      // wantline (2026-12-29): the entry the Want branch above just wrote (its own
      // row, maker, group, target and Era) is KEPT — this used to replace it
      // whole, so the Want lost its line (and maker, group) until a reload, and a
      // lead saved with partners took the LAST partner's row number.
      var _wOptKey = `${itemNum}|${variation}`, _wOptPrev = state.wantData[_wOptKey] || {};
      state.wantData[_wOptKey] = Object.assign({}, _wOptPrev, {
        row: _wOptPrev.row || _wuLastApRow || 0, itemNum, variation,   // v0.9.1196
        priority: d.priority || 'Medium',
        expectedPrice: d.expectedPrice || '',
        notes: _wOptPrev.notes != null ? _wOptPrev.notes : (d.notes || ''),
      });
    }

    // Rebuild UI immediately with the optimistic data
    buildDashboard();
    buildSoldPage();
    buildForSalePage();
    if (tab === 'want') {
      buildWantPage();
      if (typeof buildUpgradePage === 'function') buildUpgradePage();
      // Safety net: re-run the Want/Upgrade render after the wizard modal close
      // transition completes. Inline call sometimes fired before DOM settled,
      // leaving the page stale until the user clicked the nav.
      setTimeout(function() {
        if (typeof buildUpgradePage === 'function') buildUpgradePage();
        if (typeof buildDashboard === 'function') buildDashboard();
      }, 250);
    }
    renderBrowse();
    // Audit finding 7 (2026-11-04): a listing made from the item page left that
    // page saying "List for Sale" (it is drawn once and nothing redrew it).
    // Repaint it by identity once the window has closed — the same repaint the
    // photo save uses; it does nothing if the page shows another item.
    if (tab === 'forsale') {
      try {
        var _dpFs = document.getElementById('page-itemdetail');
        // review 2026-11-05 (A3): and only if it is STILL the page when the repaint fires
        if (_dpFs && _dpFs.classList.contains('active') && typeof rrDetailRepaint === 'function') setTimeout(function () {
          var _dpNow = document.getElementById('page-itemdetail');
          if (_dpNow && _dpNow.classList.contains('active')) rrDetailRepaint(0);
        }, 250);
      } catch (eFs) {}
    }
    if (tab === 'sold' && _rrSaleKeptNum) {
      // FIND BY ID: never "✓ Added to Sold!" over a copy that is still owned.
      showToast(String(((typeof RR_FIND_BY_ID !== 'undefined' && RR_FIND_BY_ID.saleKept) || '')).replace('{num}', _rrSaleKeptNum), 9000, true);
    } else {
      if (tab === 'collection' && _hmCopies.length) showToast(String(RR_HOW_MANY.saved).replace('{n}', _hmCopies.length + 1).replace('{num}', itemNum));   // 2026-11-22 (howmany)
      else showToast(`✓ Item ${itemNum} added to ${tab === 'collection' ? 'My Collection' : tab === 'forsale' ? 'For Sale' : tab === 'sold' ? 'Sold' : 'Want List'}!`);
    }
    // STALEPAGE (T-2026-11-05-01): the item page that sold copy was on said
    // "In Collection · 3 of 4" until a reload. The page follows the sale — left
    // for where it was opened from, the way Remove leaves — and a page showing
    // a copy still owned (only a piece of its group was sold) is redrawn.
    if (tab === 'sold' && typeof rrCopyLeftCollection === 'function') {
      try { rrCopyLeftCollection(_rrSoldLeft, { repaint: true }); } catch (eLeft) { console.warn('[Sold] page after the sale:', eLeft); }
    }
    if (tab === 'collection') _rrAddToGroupRepaint(d);   // v0.9.2029

    // ── Vault: submit updated collection data in background ──
    if (typeof vaultIsOptedIn === 'function' && vaultIsOptedIn()) {
      localStorage.removeItem(VAULT.KEY_LAST_SUB);
      setTimeout(function() {
        if (typeof vaultSubmitData === 'function') vaultSubmitData().catch(function(e) { console.warn('[Vault] Submit after save failed:', e); });
      }, 2000);
    }

    // ── Background sync: bust cache and re-fetch from Sheets to get real row numbers ──
    // Longer delay on mobile to give Sheets time to propagate
    localStorage.removeItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('') : 'lv_personal_cache'));
    localStorage.removeItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ts') : 'lv_personal_cache_ts'));
    const _syncDelay = window.IS_MOBILE_UA ? 3000 : 1500;   // v0.9.699
    setTimeout(async function() {
      try {
        await loadPersonalData();
        buildDashboard();
        buildSoldPage();
        buildForSalePage();
        renderBrowse();
        // Brad (Session 161+): the Want/Upgrade page render was missing here,
        // so after loadPersonalData replaced state.wantData, the page stayed
        // stuck on whatever render fired at save time. Now both Want and
        // Upgrade get a refresh from the background sync.
        if (typeof buildWantPage === 'function') buildWantPage();
        if (typeof buildUpgradePage === 'function') buildUpgradePage();
      } catch(e) { console.warn('Background sync after save:', e); }
    }, _syncDelay);

  } catch(e) {
    console.error('Save error:', e, '| accessToken:', accessToken ? 'present' : 'MISSING');
    // v0.9.1979 (Brad, "issue 6"): a lapsed sign-in NEVER puts up the sign-in
    // screen over the app any more — that screen is what he kept landing on
    // ("having to log in alot"), and tapping it took two or three tries. The
    // write is kept on this device by the outbox; rrSaveError says so in the
    // ONE wording for every failed save, and the renewal keeps going (the
    // relay, then a tap, then the Reconnect bar).
    showToast(rrSaveError(e, 'your item'), 8000, true);
    try { if (rrIsSignInError(e) && typeof rrEnsureFreshToken === 'function') rrEnsureFreshToken('save'); } catch (_se) {}
  }
  // v0.9.1325: releases the in-flight lock opened at the top of this function.
  // In a finally so a throw anywhere above — including one the catch above
  // re-raises — cannot leave the wizard permanently unable to save.
  } finally {
    d._wizSaveLock = false;
    // 2026-11-08 (setfix, review finding 2): a walk save that failed half-way
    // (a box, sheet or carton append threw after earlier rows were stored) is
    // recorded too, so the walk's Cancel can take those rows back. Same rules;
    // a row already recorded is not recorded twice.
    try { if (_rrSetBefore && d._setMode) rrSetWalkRecordAdded(d, _rrSetBefore, { gid: d._existingGroupId || d._setGroupId }); } catch (eAdF) {}
    // 2026-12-02 (nextinv, review): the number is remembered as handed out only once
    // the save has really happened — a failed save hands nothing out.
    if (d._saveComplete && wizard.tab === 'collection' && typeof rrNextInvSaved === 'function') {
      try { rrNextInvSaved(d); } catch (eNs) {}
    }
  }
}

// 2026-11-27 (upgradesets3): "is this the same piece?" for the Got It clean-ups
// above — app.js _wantPieceKey is the ONE rule (a dummy's "-D" = the catalog's
// "2343T"); the same words if it is ever not loaded.
// 2026-12-02 (addlink): THE take-off of one Want row after a Got It — the
// catalog save (saveWizardItem) and the hand-entry save (_saveManualEntry) both
// ask here. The row is blanked across the tab's whole width (rrWuBlankRow, app.js).
function _wsTakeOffWant(key) {
  var we = (state.wantData || {})[key];
  if (we && we.row) {
    rrVerifiedRowUpdate(state.personalSheetId, 'Want-Upgrade List', we.row, rrWuRowRange(we.row), [rrWuBlankRow()],
      { num: we.itemNum || '', invId: we.inventoryId || '' }, 'Want list').catch(function (e) { console.warn('Want cleanup error:', e); });
  }
  if (state.wantData) delete state.wantData[key];
}
function _wsPieceKey(x) {
  if (typeof _wantPieceKey === 'function') return _wantPieceKey(x);
  return String(x == null ? '' : x).toUpperCase().replace(/\s+/g, '').replace(/([A-Z])-D$/, '$1').replace(/-/g, '');
}
