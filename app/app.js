// ── CONFIG ─────────────────────────────────────────────────────
// APP_VERSION, APP_DATE defined in config.js
// Replace with your actual Google OAuth Client ID after setup
const CLIENT_ID = '161569968813-vrhet7p68vkthkunare60nqr34li5uuh.apps.googleusercontent.com';
// v0.9.995 (Brad — kill the "unverified app" red wall): the default sign-in
// asks ONLY for non-sensitive scopes, so Google shows a normal consent screen
// instead of the full-page warning:
//   - drive.file: create/manage files THIS APP created (the user's collection
//     sheet + photo folders) — it cannot see anything else in their Drive.
//   - userinfo: name + email for the account chip.
// The master catalog is public and is read with API_KEY (no login needed), so
// the broad `spreadsheets` scope is gone from sign-in. Features that need
// more ask AT THE MOMENT OF USE via _rrRequestExtraScope (incremental auth):
//   - SCOPE_PHOTOS: "From Google Photos" import (picker-session read-only).
//   - SCOPE_SHEETS_FULL: admin-only master-sheet migration tool.
const SCOPES = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email';
const SCOPE_PHOTOS = 'https://www.googleapis.com/auth/photospicker.mediaitems.readonly';
const SCOPE_SHEETS_FULL = 'https://www.googleapis.com/auth/spreadsheets';
const API_KEY = 'AIzaSyAnCPzgokfatjm0cFJhERG_EOvFpAuQM8c'; // v0.9.995: public-master-catalog read key (Sheets API only, referrer-locked to therailroster.com)
// v0.9.917: dead GEMINI_KEY removed — photo ID goes through the vault relay
// (ai-id.js); the key lives server-side and never ships to the client.
// Sheet name is dynamic — built from what the app calls this person.
// v0.9.1994 (Brad, the support@ sheet read "The Rail Roster - The's
// Collection"): this used Google's first word directly and skipped
// rrGreetName, so the name typed in Preferences never reached the sheet.
// The "<name>'s Collection" wording lives in ONE place, rrCollectionTitle,
// for both the file's title and the Dashboard tab (sheet-builder.js).
const RR_SHEET_TITLE_PREFIX = 'The Rail Roster - ';
function rrCollectionTitle() {
  return rrGreetName() + "'s Collection";
}
function _getPersonalSheetName() {
  return RR_SHEET_TITLE_PREFIX + rrCollectionTitle();
}
// The app's own wording for a file title, whatever name it carried. A title
// the user typed themselves never matches, so it is never renamed.
function rrIsAppSheetTitle(name) {
  var n = String(name || '');
  return n.indexOf(RR_SHEET_TITLE_PREFIX) === 0 && /'s Collection$/.test(n);
}
// Wait (at most maxMs) for the account's settings to have had their first say,
// so a fresh device does not write Google's name over the name typed elsewhere.
function rrAfterPrefsSync(maxMs) {
  return new Promise(function (res) {
    var t0 = Date.now();
    (function tick() {
      if (window._rrPrefsSyncDone === true || Date.now() - t0 >= (maxMs || 10000)) return res();
      setTimeout(tick, 250);
    })();
  });
}

async function _maybeRenamePersonalSheet() {
  // v0.9.2071: only the HOME sheet carries the personal sheet's name — a
  // collection's sheet keeps its own ("The Rail Roster – 7 Hale").
  if (typeof rrIsHome === 'function' && !rrIsHome()) return;
  if (!state.personalSheetId || !accessToken) return;
  try {
    // Get current sheet title via Drive API
    const meta = await fetch('https://www.googleapis.com/drive/v3/files/' + state.personalSheetId + '?fields=name', {
      headers: { Authorization: 'Bearer ' + accessToken }
    }).then(r => r.json());
    if (!meta || !meta.name) return;
    // v0.9.1994: also when the title is still the app's own wording but with a
    // different name (Google's first word, or a name changed in Preferences).
    // A title the user typed themselves is left alone.
    if (!meta.name.includes('Boxcar') && !rrIsAppSheetTitle(meta.name)) return;
    await rrAfterPrefsSync(10000);
    const newName = _getPersonalSheetName();
    if (meta.name === newName) return;
    console.log('[Rename] Sheet:', meta.name, '→', newName);
    await fetch('https://www.googleapis.com/drive/v3/files/' + state.personalSheetId + '?fields=id', {
      method: 'PATCH',
      headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName }),
    });
  } catch(e) { console.warn('Sheet rename error (non-fatal):', e); }
}
// Session 155 v11: PERSONAL_SCHEMA is the SINGLE SOURCE OF TRUTH for
// My Collection column layout. Field names are stable; positions can change
// just by reordering this array (column reorder = 1-line edit).
// Derived: PERSONAL_HEADERS, PERSONAL_FIELD_INDEX, personalColLetter() etc.
// Session 156 (Push 2): reordered to match Brad's manual rearrangement +
// 2 new master-derived columns (D: masterDescription, H: variationDescription).
// CHANGED ORDER. Affects every positional row read/write in the app.
const PERSONAL_SCHEMA = [
  { field: 'itemNum',              header: 'Item Number' },
  { field: 'manufacturer',         header: 'Manufacturer' },
  { field: 'itemType',             header: 'Item Type' },
  { field: 'masterDescription',    header: 'Master Description' },     // NEW — auto from master
  { field: 'roadName',             header: 'Road Name' },
  { field: 'roadNumber',           header: 'Road Number' },
  { field: 'variation',            header: 'Variation' },
  { field: 'variationDescription', header: 'Variation Description' },  // NEW — auto from master
  { field: 'condition',            header: 'Condition (1-10)' },
  { field: 'userEstWorth',         header: 'User Est. Worth' },
  { field: 'notes',                header: 'Notes' },
  { field: 'allOriginal',          header: 'All Original' },
  { field: 'priceItem',            header: 'Item Only Price' },
  { field: 'priceBox',             header: 'Box Only Price' },
  { field: 'priceComplete',        header: 'Item+Box Complete' },
  { field: 'hasBox',               header: 'Has Box' },
  { field: 'boxCond',              header: 'Box Condition (1-10)' },
  { field: 'photoItem',            header: 'Item Photo Link' },
  { field: 'photoBox',             header: 'Box Photo Link' },
  { field: 'datePurchased',        header: 'Date Purchased' },
  { field: 'matchedTo',            header: 'Matched Tender/Engine' },
  { field: 'setId',                header: 'Set ID' },
  { field: 'yearMade',             header: 'Year Made' },
  { field: 'isError',              header: 'Is Error' },
  { field: 'errorDesc',            header: 'Error Description' },
  { field: 'quickEntry',           header: 'Quick Entry' },
  { field: 'inventoryId',          header: 'Inventory ID' },
  { field: 'groupId',              header: 'Group ID' },
  { field: 'location',             header: 'Location' },
  { field: 'era',                  header: 'Era' },
  { field: 'description',          header: 'Description' },
  { field: 'customName',           header: 'Custom Name' },
  { field: 'gauge',                header: 'Scale/Gauge' },              // v0.9.666 — appended at END (column rule)
  { field: 'dateAdded',            header: 'Date Added' },               // v0.9.720 — appended at END (column rule)
  { field: 'purchasedFrom',        header: 'Purchased From' },           // v0.9.782 — Contact ID of the seller (Contacts tab); appended at END (column rule)
  { field: 'subType',              header: 'Sub Type' },                 // v0.9.989 — unified inventory Phase 1: detail under itemType (catType 'Advance', paperType 'Drawing', ...); appended at END (column rule)
  { field: 'masterKey',            header: 'Master Key' },               // v0.9.1198 — WHICH catalog row this item is (era|itemNum|variation), written once at save time when the match is certain. The 07-30 audit's root cause was re-deriving this on every render: two catalog rows can answer to the same number+variation (Williams 2321, the "53" catalog) and the app guessed fresh each time. Stored once = looked up forever. Appended at END (column rule); blank on old rows = fall back to matching.
  // v0.9.1425 (Brad): an EXPLICIT Pre-war / Postwar / Modern override, for the
  // items a year cannot settle — undated ephemera, dealer promos, anything
  // where "~1967" is a guess or there is no year at all. Blank is the normal
  // case and means "derive it from the year", which is what every dated item
  // already does. Genuinely appended at END: inserting it one line earlier
  // would have shifted masterKey's column and orphaned it on every saved row.
  { field: 'eraPeriod',            header: 'Era Period' },
  // v0.9.1506 (Session 81, Task #25 Phase 1 import) — three columns, appended at END (column rule):
  // importBatch: which import wrote this row (blank = not imported) — one-click batch undo keys on it.
  // yourGrade: the user's grade VERBATIM from their sheet (C10/P10 stays C10/P10); Condition holds the converted 1-10.
  // yourDescription: their own description text (testimony column) — importer is the only writer.
  { field: 'importBatch',          header: 'Import Batch' },
  { field: 'yourGrade',            header: 'Your Grade' },
  { field: 'yourDescription',      header: 'Your Description' },
  // v0.9.1514 (Phase 2, Session 81) — user fields, appended at END. Defined
  // once in RR_USER_FIELDS (config.js); this is only their storage.
  // Location Detail: the spot INSIDE a location ("Storage Unit 206" → "Tote 12").
  // Shipper: the outer shipping carton — NOT Has Box; both can be true.
  // Sub-collection: the user's own groupings (6464, Disney, Monopoly).
  // Custom 1-5: user-named columns (Brad: five, names are the user's).
  // 2026-11-28 (customcols): Custom 6-10 are at the END of this list — the
  // HOW MANY is RR_CUSTOM_SLOT_COUNT (config.js); these are only the columns.
  { field: 'locationDetail',       header: 'Location Detail' },
  { field: 'shipper',              header: 'Shipper' },
  { field: 'subCollection',        header: 'Sub-collection' },
  { field: 'custom1',              header: 'Custom 1' },
  { field: 'custom2',              header: 'Custom 2' },
  { field: 'custom3',              header: 'Custom 3' },
  { field: 'custom4',              header: 'Custom 4' },
  { field: 'custom5',              header: 'Custom 5' },
  // v0.9.1682 (Session 90, Brad): the maker's stock photo, BY LINK — never a
  // copied file. Written only by the Find-stock-photos tool (owner + beta),
  // read only by the item page and the My Collection thumbnails, which draw
  // it under a STOCK PHOTO banner. Appended at END (column rule).
  { field: 'stockPhotoLink',       header: 'Stock Photo Link' },
  // v0.9.1880 (CATALOG_ROW_ID_PLAN Step 2): WHICH catalog row this item is, by
  // the row's permanent Row ID — the link no two products share (Master Key's
  // era|number|variation is shared on 655 links). Master Key is still written
  // beside it, so an older copy of the app keeps finding every item; it would
  // HIDE an item if Master Key changed shape, which is why this is its own
  // column. Appended at END (column rule).
  { field: 'masterRowId',          header: 'Master Row ID' },
  // v0.9.2020 ([stated] Brad, 2026-10-23, for a customer with QR stickers on
  // his shelves and items: "scan the item and then scan the shelve and it
  // updates its location" → "yes"): the QR sticker stuck on THIS copy — a
  // pack sticker's own text, or (Release 2) a code the app printed. Written
  // only by scan-shelve.js (rrStickerSetItem / rrStickerClearItem). It belongs
  // to the physical copy, so it is carried when the item number changes.
  // Appended at END (column rule).
  { field: 'stickerCode',          header: 'Sticker Code' },
  // v0.9.2077 (TRR Pro release 6, [stated] Brad 2026-10-30 "yes"): moving an
  // item to another collection. The OLD row is never deleted — "Transferred
  // To" says where it went, and THE row reader (app-data.js) keeps such rows
  // out of every list (state.transferredData, so an old label can forward).
  // The NEW row's "Transferred From" says where it came from. Written ONLY by
  // collections-move.js. Appended at END (column rule).
  { field: 'transferredTo',        header: 'Transferred To' },
  { field: 'transferredFrom',      header: 'Transferred From' },
  // 2026-10-31 (Command IDs, [stated] Brad "yes" to PLAN 2026-10-31): the
  // number THIS copy answers to on each command-control system — set by the
  // owner on their own engine, so it is a fact about the copy, never the
  // catalog. One column per system, so an engine that runs on two systems
  // (MTH Proto-Sound 3: DCS and TMCC) needs no "which system" column. The
  // words people see, the hint, the search words and the duplicate rule live
  // ONCE in config.js (RR_USER_FIELDS / RR_CMDID); these are the sheet
  // headings only. Written by command-ids.js (the item page card, the Add
  // button), the import and a collection move. Appended at END (column rule).
  { field: 'dcsId',                header: 'DCS ID' },
  { field: 'tmccId',               header: 'TMCC / Legacy ID' },
  { field: 'dccAddress',           header: 'DCC Address' },
  // 2026-11-02 ([stated] Brad "yes": the drop-down's fourth system, "Other").
  // Written by command-ids.js like the three above. Appended at END (column rule).
  { field: 'otherCmdId',           header: 'Other Command ID' },
  // 2026-11-28 (customcols, [stated] Brad 16:58 CT "yes" + 17:17 CT "lets get the
  // extra columns fixed first"): five more user-named custom columns. The
  // number of slots is RR_CUSTOM_SLOT_COUNT (config.js) — ONE place; these
  // are their sheet columns, appended at END (column rule). A sheet made
  // before them widens itself on the next start (ensurePersonalHeaders).
  { field: 'custom6',              header: 'Custom 6' },
  { field: 'custom7',              header: 'Custom 7' },
  { field: 'custom8',              header: 'Custom 8' },
  { field: 'custom9',              header: 'Custom 9' },
  { field: 'custom10',             header: 'Custom 10' },
  // 2026-12-01 (isyesno, customer Tony, [stated] Brad 09:20 CT "Yes"): the member's
  // own plain Yes / No to "has an instruction sheet?" — no sheet details needed.
  // A sheet entered as its own record (a -IS piece, an Instruction Sheets row)
  // also counts as Yes (app-collection.js rrCopyHasIS, THE answer). Written by
  // the Add screen and the Update Info box. Appended at END (column rule).
  { field: 'hasIS',                header: 'Has Instruction Sheet' },
  // 2026-12-28 (ownwords, customer Jeff Fiarman; PLAN_2026-12-28_EDIT_CATALOG_ITEMS):
  // WHICH catalog lines the collector changed on this copy ("Road Name, Description").
  // Every catalog copy already holds the catalog's own road name in its Road Name cell,
  // so a filled cell says nothing about who wrote it — this column does. Read by
  // app-data.js rrOwnMarks; written by Update Info and "Put the catalog's back".
  // Appended at END (column rule).
  { field: 'changedFields',        header: 'Changed Fields' },
];
const PERSONAL_HEADERS = PERSONAL_SCHEMA.map(s => s.header);
const PERSONAL_FIELD_INDEX = {};
PERSONAL_SCHEMA.forEach((s, i) => { PERSONAL_FIELD_INDEX[s.field] = i; });

// v0.9.1267 (R3): the index -> letter arithmetic on its own, because
// personalColLetter is no longer the only caller. rrRowStillIs (sheets.js)
// needs the letter of the Inventory ID column on For Sale / Sold /
// Want-Upgrade too, and those tabs are not described by PERSONAL_SCHEMA.
// One copy of the arithmetic, per the single-source-of-truth rule.
// 0-based index in, spreadsheet column letter out: 0 -> A, 25 -> Z, 26 -> AA.
function colLetter(idx) {
  let n = Number(idx) + 1;   // 1-indexed column number
  if (!(n > 0)) return 'A';
  let s = '';
  while (n > 0) {
    n--;
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26);
  }
  return s;
}

// Spreadsheet column letter (A, B, ..., Z, AA, AB, AC, AD, ...) for a field
function personalColLetter(fieldName) {
  const idx = PERSONAL_FIELD_INDEX[fieldName];
  if (idx === undefined) {
    // v0.9.1325: this used to console.warn and return 'A'. Column A is the
    // ITEM NUMBER. So a single typo'd field name — 'inventoryID' for
    // 'inventoryId', say — silently wrote its value over the item number of
    // whatever row was being touched, and the only trace was a warning in a
    // console nobody has open. A caller cannot recover from a wrong answer it
    // cannot detect; it CAN recover from a throw (every writer here is inside
    // a try/catch that reports a save failure). Failing loudly is strictly
    // safer than corrupting the one column that identifies the row.
    //
    // Safe to throw: all 27 call sites pass a literal field name or the
    // schema's own last field — none is user- or data-derived. Checked.
    throw new Error('personalColLetter: unknown field "' + fieldName + '" — '
      + 'refusing to guess (column A is the item number)');
  }
  return colLetter(idx);
}

// Blank row sized to the schema — used to clear a row
function personalBlankRow() {
  return new Array(PERSONAL_HEADERS.length).fill('');
}

// Full-row range like "My Collection!A123:AD123"
function personalFullRowRange(rowNum) {
  const lastCol = personalColLetter(PERSONAL_SCHEMA[PERSONAL_SCHEMA.length - 1].field);
  return PERSONAL_TAB + '!A' + rowNum + ':' + lastCol + rowNum;
}

// v0.9.1267 (R3): the ONE way to replace or blank a whole My Collection row.
//
// A full-row write is the most destructive thing that is not a delete: it
// replaces every column at once, so landing one row off does not corrupt an
// item, it REPLACES one item with another — or, when the values are a blank
// row, erases an item that was never meant to be touched. The row numbers we
// are writing to came from a read that may be minutes or hours old, and a
// second view of the same spreadsheet (a phone, or Brad editing on his PC) can
// have deleted a row above in the meantime.
//
// So: pass the RECORD, not a row number. The record already carries both the
// row and the identity, which means there is no way to hand this function a
// position without also saying whose position it is meant to be.
//
// Returns true if the write happened, false if it was refused because the row
// no longer holds that record. On false the user has already been shown the
// "that row moved — refresh" message, and the caller must NOT go on to update
// its own state: the sheet still says what it said before.
//
// Two call sites deliberately do NOT use this and ask rrRowStillIs themselves:
// the box row in wizard-save.js, which appends instead of stopping (so a toast
// saying nothing was saved would be untrue), and the fill-item write in
// saveWizardItem, which throws 'ROW_MOVED' so its existing caller reports it
// once. Both are commented where they sit. Everywhere else, use this.
async function personalWriteRow(rec, values) {
  if (!rec || !rec.row || rec.row === 99999) return false;
  const _exp = { itemNum: rec.itemNum, inventoryId: rec.inventoryId || '' };
  const _ok = await sheetsUpdateRow(state.personalSheetId, personalFullRowRange(rec.row), [values], _exp);
  if (_ok && _exp.foundRow) rec.row = _exp.foundRow;   // FIND BY ID: it may have landed where the copy moved to
  return _ok;
}

// v0.9.1944 — THE way to take a My Collection row off the sheet by blanking it.
//
// Brad asked for a Returned button on a sold item: "puts it back into the sale
// list". To put a sold item back the way it was, the app needs the row it was
// — and the sale paths blanked that row with personalWriteRow(…, blank) and
// kept NO copy. That shape went around the v0.9.1762 rule ("nothing leaves the
// sheet without a copy"), because the archive sits at the two gates in sheets.js
// and a whole-row blank through sheetsUpdateRow is neither of them. Six places
// did it — four in sales, two in "Remove from For Sale AND collection".
//
// So this is the third gate. Same order as the other two: confirm the row is
// still the record we mean, keep a copy in Deleted Rows (with `why`, which is
// how Returned finds it again), and only then blank it. No copy, no blank.
// tests/sale_details_tests.js A1 fails the build if the old shape comes back.
//   -> true when the row is gone and a copy is kept; false when it is still there
//      (the user has been told why).
async function rrPersonalRemoveRow(rec, why) {
  if (!rec || !rec.row || rec.row === 99999) return false;
  // FIND BY ID (2026-11-04): the row this copy is on NOW — another device may
  // have removed a row above it. Refused only when it is really gone, on two
  // rows, or Google could not be asked (sheets.js rrWhereIsRow says which).
  if (typeof rrWhereIsRow === 'function') {
    const _w = await rrWhereIsRow(state.personalSheetId, PERSONAL_TAB, rec.row, rec.itemNum, rec.inventoryId || '');
    if (!_w.ok) {
      if (typeof rrRowRefusedToast === 'function') rrRowRefusedToast(_w, rec.itemNum);
      return false;
    }
    rec.row = _w.row;
  }
  if (typeof rrArchiveRowBeforeRemoval === 'function'
      && !(await rrArchiveRowBeforeRemoval(state.personalSheetId, PERSONAL_TAB, rec.row, why || 'removed',
                                           { invId: rec.inventoryId || '', num: rec.itemNum || '' }))) return false;
  return await personalWriteRow(rec, personalBlankRow());
}
if (typeof window !== 'undefined') window.rrPersonalRemoveRow = rrPersonalRemoveRow;

// ══ v0.9.2039 — TWO DEVICES NEVER SAVE OVER EACH OTHER (Build Plan Release 1) ══
// [stated] Brad 2026-10-28: "if two phones logged into the same account and
// adding or modifing items … they don't overwrite or not save over anything."
// FOUND first: an edit wrote the WHOLE row from the copy this device loaded
// earlier — so phone B's new Condition was silently put back by phone A saving
// a new price. A single collector with a phone and a computer could hit it too.
// The rule now, for every whole-row EDIT of a My Collection row:
//   1. only the columns THIS save changed are written (never the rest);
//   2. the row is re-read first; a column someone else changed since this
//      device opened the item is kept as they left it;
//   3. when both changed the SAME column, the person is asked which to keep —
//      the app never picks silently.
// The comparison is done in ROW space: the baseline record (the item as this
// device opened it) and the re-read record are both turned into a row by the
// same builder (rrCarryPersonalRow over a blank row), so dates and the TEXT
// guard on Item Number compare like for like with what the save wrote.
// Offline: the row cannot be re-read, so only this save's changed columns go
// into the offline queue — never the whole row. Words: RR_SAFE_SAVE (config.js).
// tests/safe_save_2039_tests.js (two pretend phones, every combination).
function rrRecordRow(rec) {
  return rrCarryPersonalRow(rec || {}, buildPersonalRow(null), []);
}
// PURE. Column arrays in, a plan out:
//   write     — column indexes this save changed and nobody else did (or both
//               made the same change)
//   conflicts — [{ i, field, header, mine, theirs }] both changed, differently
function rrRowMerge(baseRow, mineRow, curRow) {
  const s = function (v) { return String(v == null ? '' : v).trim().replace(/^'/, ''); };
  const write = [], conflicts = [];
  for (let i = 0; i < PERSONAL_SCHEMA.length; i++) {
    const b = s(baseRow && baseRow[i]), m = s(mineRow && mineRow[i]), c = s(curRow && curRow[i]);
    if (m === b) continue;                      // not this save's change: never written
    if (c === b || c === m) { write.push(i); continue; }
    conflicts.push({ i: i, field: PERSONAL_SCHEMA[i].field, header: PERSONAL_SCHEMA[i].header || PERSONAL_SCHEMA[i].field, mine: m, theirs: c });
  }
  return { write: write, conflicts: conflicts };
}
// Consecutive column indexes -> [[from, to], …] so each run is ONE write.
function rrColumnRuns(idx) {
  const sorted = (idx || []).slice().sort(function (a, b) { return a - b; });
  const runs = [];
  sorted.forEach(function (i) {
    const last = runs[runs.length - 1];
    if (last && i === last[1] + 1) last[1] = i; else runs.push([i, i]);
  });
  return runs;
}
// THE whole-row edit of a My Collection row. rec = the record being saved (its
// row + identity), values = the full row this save built, base = the record as
// this device OPENED it. Returns true when the save landed (rec is updated to
// what the sheet now holds), false when it was refused (the row no longer holds
// this item — the person has been told, unless opts.quiet: the caller reports
// it). opts.out.row receives the row as it now stands (for the caller's
// in-memory record). No base -> the old whole-row write.
async function rrPersonalSafeWrite(rec, values, base, opts) {
  if (!rec || !rec.row || rec.row === 99999) return false;
  if (!base) return await personalWriteRow(rec, values);
  const W = (typeof RR_SAFE_SAVE !== 'undefined' && RR_SAFE_SAVE) || {};
  const baseRow = rrRecordRow(base);
  let curRec = null, curRow = null;
  const offline = (typeof _rrOfflineNow === 'function') && _rrOfflineNow();
  // FIND BY ID (2026-11-04): first, the row this copy is on NOW. A copy whose
  // row moved (another device removed one above it) is saved where it is; the
  // save is refused only when it is really gone / on two rows / unreadable.
  if (!offline && typeof rrWhereIsRow === 'function') {
    const _w = await rrWhereIsRow(state.personalSheetId, PERSONAL_TAB, rec.row, base.itemNum || rec.itemNum, rec.inventoryId || '',
                                  { user: !!(opts && opts.user) });   // STALEPAGE: opts.user — the person's own save waits on it (sheets.js)
    if (!_w.ok) {
      if (!(opts && opts.quiet) && typeof rrRowRefusedToast === 'function') rrRowRefusedToast(_w, base.itemNum || rec.itemNum);
      return false;
    }
    if (!_w.offline) rec.row = _w.row;
  }
  if (!offline) {
    try {
      const res = await sheetsGet(state.personalSheetId, personalFullRowRange(rec.row));
      const cells = (((res && res.values) || [[]])[0]) || [];
      curRec = rrPersonalRecordFromRow(cells, rec.row);
      curRow = rrRecordRow(curRec);
    } catch (e) { curRec = null; curRow = null; }
  }
  if (curRec) {
    const bare = function (v) { return String(v == null ? '' : v).trim().replace(/^'/, ''); };
    const wantId = bare(rec.inventoryId), gotId = bare(curRec.inventoryId);
    const wantNum = bare(base.itemNum || rec.itemNum), gotNum = bare(curRec.itemNum);
    const same = (wantId && gotId) ? wantId === gotId : (wantNum ? wantNum === gotNum : true);
    if (!same) {
      console.warn('[safe-save] row ' + rec.row + ' no longer holds this item — refusing to write.');
      if (!(opts && opts.quiet) && typeof rrRowMovedToast === 'function') rrRowMovedToast();
      return false;
    }
  }
  const plan = rrRowMerge(baseRow, values, curRow || baseRow);
  const show = function (v) { v = String(v == null ? '' : v); return v ? '“' + rrEsc(v.length > 40 ? v.slice(0, 39) + '…' : v) + '”' : String(W.blank || ''); };   // sheet text goes into the box's HTML: escaped
  for (const c of plan.conflicts) {
    const msg = String(W.ask || '')
      .replace('{field}', rrEsc(c.header)).replace('{theirs}', show(c.theirs)).replace('{mine}', show(c.mine));
    const keepMine = await appConfirm(msg, { title: W.title,
                                             ok: String(W.keepMine || '').replace('{mine}', show(c.mine)),
                                             cancel: String(W.keepTheirs || '').replace('{theirs}', show(c.theirs)) });
    if (keepMine) plan.write.push(c.i);
  }
  const written = {};
  plan.write.forEach(function (i) { written[i] = true; });
  let firstErr = null;
  for (const run of rrColumnRuns(plan.write)) {
    const range = PERSONAL_TAB + '!' + colLetter(run[0]) + rec.row + ':' + colLetter(run[1]) + rec.row;
    try { await sheetsUpdate(state.personalSheetId, range, [values.slice(run[0], run[1] + 1)],
                             { expect: { tab: PERSONAL_TAB, row: rec.row, num: base.itemNum || rec.itemNum || '', invId: rec.inventoryId || '' } }); }
    catch (e) { if (!firstErr) firstErr = e; }      // offline: every run still reaches the queue
  }
  // The row as it now stands: this save's columns where written, everything
  // else as the sheet holds it (the re-read), else as this device had it.
  const nowRow = values.slice();
  const keepRow = curRow || baseRow;
  for (let i = 0; i < PERSONAL_SCHEMA.length; i++) if (!written[i]) nowRow[i] = keepRow[i];
  if (opts && opts.out) opts.out.row = nowRow;
  if (curRec) PERSONAL_SCHEMA.forEach(function (sc, i) { if (!written[i]) rec[sc.field] = curRec[sc.field]; });
  if (firstErr) throw firstErr;
  return true;
}
if (typeof window !== 'undefined') {
  window.rrRecordRow = rrRecordRow;
  window.rrRowMerge = rrRowMerge;
  window.rrColumnRuns = rrColumnRuns;
  window.rrPersonalSafeWrite = rrPersonalSafeWrite;
}

// v0.9.1919 — THE way to build a whole-row UPDATE of an existing My Collection row.
//
// Brad's beta (found while scripting the booth video): "Update Info/Pictures →
// Save All Changes" rebuilt the row from a hand-kept list of 34 fields, and the
// row has 51. Every column added after that list was written came back BLANK on
// every save — Purchased From, Your Grade, Your Description, Import Batch,
// Location Detail, Shipper, Sub-collection, Custom 1–5, Scale/Gauge, the Era
// override, the Stock Photo Link. The Quick Entry finish and the box re-save in
// wizard-save.js had the same shape. Root cause: each whole-row save kept its OWN
// column list, so a new column was wiped by every list nobody remembered to touch.
//
// The rule now: a whole-row update starts from EVERYTHING the record already
// holds and lays the save's own fields over it.
//   · a field the save names (any value but undefined, '' included) is WRITTEN —
//     that is how a screen clears a value on purpose;
//   · a field the save does not name is CARRIED from the record;
//   · when the save changes the item number or variation, the columns that belong
//     to the old catalog row (its descriptions, key, Row ID, type, road, stock
//     photo) are NOT carried — buildPersonalRow derives them for the new row.
// tests/full_row_carry_tests.js fills all 51 columns and saves through every
// path; its scan fails any whole-row write that does not come through here.
const RR_ITEM_BOUND_FIELDS = ['masterDescription', 'variationDescription', 'masterKey', 'masterRowId',
  'itemType', 'subType', 'roadName', 'roadNumber', 'stockPhotoLink'];
function rrCarryPersonalRow(rec, row, writtenKeys) {
  const out = Array.isArray(row) ? row.slice() : buildPersonalRow(null);
  if (!rec) return out;
  const written = {};
  (writtenKeys || []).forEach(k => { written[k] = true; });
  // Same item? Only a NAMED item number / variation can change it. The row's cell
  // may carry the leading ' that keeps Sheets from reading "800" as a number.
  const _bare = v => String(v == null ? '' : v).trim().replace(/^'/, '');
  const ii = PERSONAL_FIELD_INDEX.itemNum, vi = PERSONAL_FIELD_INDEX.variation;
  const sameItem = (!written.itemNum || _bare(out[ii]) === _bare(rec.itemNum))
                && (!written.variation || _bare(out[vi]) === _bare(rec.variation));
  // ownwords: words he changed stay with THIS item. Another variation of it keeps his road
  // name and its mark; another number, or a copy that is now his own item, drops the marks.
  const _own = (typeof rrOwnMarks === 'function') ? rrOwnMarks(rec) : {};
  const _sameNum = !written.itemNum || _bare(out[ii]) === _bare(rec.itemNum);
  const _manualNow = written.era && String(out[PERSONAL_FIELD_INDEX.era] || '') === 'Manual';
  PERSONAL_SCHEMA.forEach((s, i) => {
    if (written[s.field]) return;
    if (s.field === 'changedFields' && (!_sameNum || _manualNow)) return;
    if (s.field === 'roadName' && !sameItem && _sameNum && _own.roadName) { out[i] = rec.roadName; return; }
    if (!sameItem && RR_ITEM_BOUND_FIELDS.indexOf(s.field) >= 0) return;
    let v = rec[s.field];
    if (s.field === 'quickEntry') v = (v === true || v === 'Yes') ? 'Yes' : '';
    if (v === undefined || v === null || v === '') return;
    if (/^date\b/i.test(String(s.header || '')) && typeof rrDateForSheet === 'function') v = rrDateForSheet(v);
    // the same TEXT guard buildPersonalRow gives these two, so a carried "0401-1" is never read as a date
    if ((s.field === 'itemNum' || s.field === 'matchedTo') && String(v).charAt(0) !== "'") v = "'" + v;
    out[i] = v;
  });
  // 2026-10-31: a SAVE (it names fields) re-points a carried link that disagrees
  // with the variation. rrRecordRow (names none) is "the row as the record holds
  // it" — the base a safe save compares against — so it stays exactly as stored.
  return (writtenKeys && writtenKeys.length) ? rrFixRowLink(out) : out;
}
function rrPersonalUpdateRow(rec, fields) {
  const f = fields || {};
  return rrCarryPersonalRow(rec, buildPersonalRow(f), Object.keys(f).filter(k => f[k] !== undefined));
}

// Master-description helpers (Session 156). Look up description/varDesc from
// master data by itemNum (+ optional variation). Return '' for box rows
// (itemNums ending in -BOX or -MBOX) so boxes don't inherit a parent's text.
function _isBoxItemNum(itemNum) {
  if (!itemNum) return false;
  return /-(M)?BOX$/i.test(String(itemNum).trim());
}
// v0.9.1313 (Brad's mirror labelled his Savings Bank 6050s "Libby's Tomato
// Juice Boxcar"): this looked the description up by NUMBER ONLY, so the first
// 6050 row in the catalog (Libby's, var 1) answered for his var 7 (Savings
// Bank). A catalog number is a MODEL, not an identity — the copy's own
// identity decides: the stored masterKey when the row carries one (findMaster
// honors prefer.masterKey outright), else number + variation with the
// era/maker the save knows. Brad's call: "fix the other using inventory id."
function _lookupMasterDesc(itemNum, variation, prefer) {
  if (!itemNum) return '';
  if (_isBoxItemNum(itemNum)) return '';
  if (typeof findMaster !== 'function') {
    // Audit L2: master data not loaded yet — auto-populated col stays blank
    // until next save. Note in console so this is debuggable if it happens.
    if (typeof console !== 'undefined') console.debug('[_lookupMasterDesc] findMaster not yet loaded for ' + itemNum);
    return '';
  }
  const m = findMaster(itemNum, variation, prefer);
  return (m && m.description) ? String(m.description) : '';
}
function _lookupMasterVarDesc(itemNum, variation, prefer) {
  if (!itemNum) return '';
  if (_isBoxItemNum(itemNum)) return '';
  if (typeof findMaster !== 'function') return '';
  if (variation == null || variation === '') return '';
  const m = findMaster(itemNum, variation, prefer);
  return (m && m.varDesc) ? String(m.varDesc) : '';
}

// Build a row array from a field-name → value map, leaving omitted fields blank.
// Session 156: auto-populates masterDescription + variationDescription from master
// data if itemNum is provided and those fields aren't explicitly set.
function buildPersonalRow(fields) {
  const row = new Array(PERSONAL_HEADERS.length).fill('');
  if (!fields) return row;
  // v0.9.720: stamp Date Added on NEW rows. Full-row UPDATE callers pass the
  // existing value (even '') so re-saves never rewrite the original date.
  if (fields.dateAdded === undefined && fields.itemNum) fields = Object.assign({}, fields, { dateAdded: rrToday() });
  // v0.9.1393 — every column the schema calls a Date is written AS a date.
  // Derived from the schema headers rather than a hand-kept list, so a new
  // date column cannot quietly miss out.
  const _dateFields = (typeof PERSONAL_SCHEMA !== 'undefined' && PERSONAL_SCHEMA)
    ? PERSONAL_SCHEMA.filter(c => /^date\b/i.test(String(c.header || ''))).map(c => c.field)
    : [];
  Object.keys(fields).forEach(k => {
    const i = PERSONAL_FIELD_INDEX[k];
    if (i !== undefined && fields[k] !== undefined && fields[k] !== null) {
      row[i] = (_dateFields.indexOf(k) >= 0 && typeof rrDateForSheet === 'function')
        ? rrDateForSheet(fields[k])
        : fields[k];
    }
  });
  // Auto-populate the 2 master-derived columns if not explicitly provided.
  // v0.9.724 (Brad's 4C Nabisco card, leak #3): MANUAL rows NEVER inherit
  // catalog data — the old "manual items: findMaster returns null" assumption
  // breaks when a manual number COLLIDES with a real catalog number (4C).
  // This was stamping the F3's description INTO the manual row at save time.
  // 2026-11-01: an Add-screen save that holds NO catalog row inside the
  // collector's filters (fields._noCatalogRow, wizard-save.js) is treated the
  // same way — Lionel · Postwar · 1511 must not come back as the Pre-War 1511's
  // description, key and Row ID. (_noCatalogRow is not a column; never written.)
  const _rowIsManual = String(fields.era || '') === 'Manual' || fields._noCatalogRow === true;
  const inum = fields.itemNum || '';
  const vari = fields.variation || '';
  const mdi = PERSONAL_FIELD_INDEX.masterDescription;
  const vdi = PERSONAL_FIELD_INDEX.variationDescription;
  // v0.9.1313: both lookups carry the copy's full identity — variation plus
  // era/maker/masterKey — so the description belongs to THIS row, not to the
  // first row that shares its number.
  // 2026-10-31: a passed-in link that disagrees with the variation is re-pointed
  // FIRST, so the descriptions below come from the variation's own row too.
  if (!_rowIsManual && (fields.masterKey || fields.masterRowId) && typeof rrLinkForVariation === 'function') {
    const _lv = rrLinkForVariation(inum, vari, fields.masterKey, fields.masterRowId);
    if (_lv.changed) fields = Object.assign({}, fields, { masterKey: _lv.masterKey, masterRowId: _lv.masterRowId });
  }
  const _descPrefer = { era: fields.era || '', manufacturer: fields.manufacturer || '', masterKey: fields.masterKey || '', masterRowId: fields.masterRowId || '' };   // v0.9.1880: + the Row ID
  if (!_rowIsManual && mdi !== undefined && (fields.masterDescription === undefined || fields.masterDescription === '')) {
    row[mdi] = _lookupMasterDesc(inum, vari, _descPrefer);
  }
  if (!_rowIsManual && vdi !== undefined && (fields.variationDescription === undefined || fields.variationDescription === '')) {
    row[vdi] = _lookupMasterVarDesc(inum, vari, _descPrefer);
  }
  // Auto-populate Item Type / Road Name / Road Number from the catalog when the
  // caller didn't supply them (e.g. suffixed engines 204-P / 217C resolve via the
  // base number now that findMaster has a base fallback). Manual items: findMaster
  // returns null, so their caller-supplied values are kept.
  if (!_rowIsManual && typeof findMaster === 'function' && inum && !_isBoxItemNum(inum)) {   // v0.9.724
    // v0.9.1198: pass what the save KNOWS (era + maker) as prefer — the
    // standing rule: any lookup fed by an answer that names the maker must
    // pass that maker in. First-row-wins across catalogs is a bug.
    const _mm = findMaster(inum, vari, { era: fields.era || '', manufacturer: fields.manufacturer || '' });
    // v0.9.1198: record WHICH catalog row this is, once, while it is known.
    // The wizard passes the user's CONFIRMED match explicitly; every other
    // caller gets the best save-time resolution. Never re-derived after this.
    const _mki = PERSONAL_FIELD_INDEX.masterKey;
    // 2026-11-07 the COTT renumber: for the five renumbered Postwar numbers a copy
    // that carries no link keeps none here — on the new catalog its OLD number
    // would name a different engine. The catch-up links it (rrVarRenumberCatchUp).
    const _rnHold = (typeof rrVarRenumberHolds === 'function') && rrVarRenumberHolds({ itemNum: inum, variation: vari, masterKey: fields.masterKey || '', era: fields.era || '' });   // 2026-11-08: + variation (a Nabisco sheet's position)
    if (_mki !== undefined && !_rnHold && (fields.masterKey === undefined || fields.masterKey === '') && _mm
        && typeof rrMasterKeyOf === 'function') {
      row[_mki] = rrMasterKeyOf(_mm);
    }
    // v0.9.1880: and the row's permanent Row ID (Master Row ID). The wizard,
    // the import and the edit panel pass the row they KNOW; otherwise the row
    // the stored key names (the row the app shows today), else this save's
    // own match. Never a guess over a stored key that resolves to nothing.
    // Blank until the master carries Row IDs (Master Version 2.20).
    const _mri = PERSONAL_FIELD_INDEX.masterRowId;
    if (_mri !== undefined && !_rnHold && (fields.masterRowId === undefined || fields.masterRowId === '')
        && typeof rrMasterRowIdOf === 'function') {
      let _idRow = null;
      if (fields.masterKey) {
        const _kr = (typeof rrMasterByKey === 'function') ? rrMasterByKey(fields.masterKey) : null;
        if (_kr && (String(_kr.itemNum).trim() === String(inum).trim()
            || (typeof baseItemNum === 'function' && baseItemNum(String(inum).trim()) === String(_kr.itemNum).trim()))) _idRow = _kr;
      } else {
        _idRow = _mm;
      }
      if (_idRow) row[_mri] = rrMasterRowIdOf(_idRow);
    }
    if (_mm) {
      [['itemType','itemType'],['roadName','roadName'],['roadNumber','roadNum']].forEach(function(pair){
        const _ci = PERSONAL_FIELD_INDEX[pair[0]];
        if (_ci !== undefined && (fields[pair[0]] === undefined || fields[pair[0]] === '') && _mm[pair[1]]) {
          row[_ci] = String(_mm[pair[1]]);
        }
      });
    }
  }
  // Brand is a fact about the item: when the item is in the catalog, the
  // master decides the manufacturer (not the filter). Manual items keep theirs.
  var _mfi = PERSONAL_FIELD_INDEX.manufacturer;
  if (!_rowIsManual && _mfi !== undefined) {   // v0.9.724: manual rows keep the maker the user chose
    // v0.9.1882: the brand follows THIS copy's row (its Row ID / key / era), never the first row under the number
    var _mb = (typeof _brandOfItem === 'function') ? _brandOfItem(inum, vari, _descPrefer) : '';
    // v0.9.2026: a PIECE (a -BOX, -MBOX or -IS row) has no catalog row of its
    // own, so it took the era view's maker ('Lionel' in All Collection) or
    // none at all. It takes the maker of the item it belongs to — found with
    // the era the save passes, never the bare number.
    var _pieceOf = /^(.+?)-(BOX|MBOX|IS)$/i.exec(String(inum).trim());   // '30-1234-1-BOX' -> '30-1234-1'
    if (!_mb && typeof _brandOfItem === 'function' && _pieceOf) {
      _mb = _brandOfItem(_pieceOf[1], '', { era: fields.era || '', manufacturer: '' });
    }
    if (_mb) row[_mfi] = _mb;
  }
  // Force identifier columns to TEXT so Google's USER_ENTERED doesn't
  // date-parse item numbers like "0401-1" into a (negative) serial number.
  // 2026-11-26 (menardscars): + roadNumber — the number painted on a car is
  // typed by the collector ("06302", "1-2") and must stay exactly as typed.
  ['itemNum', 'matchedTo', 'roadNumber'].forEach(function (_k) {
    var _ci = PERSONAL_FIELD_INDEX[_k];
    if (_ci !== undefined && row[_ci] !== '' && row[_ci] !== null && row[_ci] !== undefined) {
      var _v = String(row[_ci]);
      if (_v.charAt(0) !== "'") row[_ci] = "'" + _v;
    }
  });
  return rrFixRowLink(row);
}
// 2026-10-31 (Lars report #26): the LAST step of every whole-row build —
// buildPersonalRow and rrCarryPersonalRow both end here. A row whose saved
// catalog link (Master Row ID / Master Key) names a row that does not fit its
// own Variation is re-pointed to that variation's own row (rrLinkForVariation,
// app-data.js — the ONE rule). Only those two cells; nothing else on the row.
// A manual row, or a variation with no row of its own, is left exactly as is.
function rrFixRowLink(row) {
  if (!Array.isArray(row) || typeof rrLinkForVariation !== 'function') return row;
  var X = PERSONAL_FIELD_INDEX;
  if (X.masterKey === undefined || X.masterRowId === undefined) return row;
  if (X.era !== undefined && String(row[X.era] || '') === 'Manual') return row;
  var L = rrLinkForVariation(row[X.itemNum], row[X.variation], row[X.masterKey], row[X.masterRowId]);
  if (L.changed) { row[X.masterKey] = L.masterKey; row[X.masterRowId] = L.masterRowId; }
  return row;
}

if (typeof window !== 'undefined') {
  window.PERSONAL_SCHEMA = PERSONAL_SCHEMA;
  window.rrFixRowLink = rrFixRowLink;   // 2026-10-31
  window.PERSONAL_HEADERS = PERSONAL_HEADERS;
  window.PERSONAL_FIELD_INDEX = PERSONAL_FIELD_INDEX;
  window.colLetter = colLetter;
  window.personalColLetter = personalColLetter;
  window.personalBlankRow = personalBlankRow;
  window.personalFullRowRange = personalFullRowRange;
  window.personalWriteRow = personalWriteRow;
  window.buildPersonalRow = buildPersonalRow;
  window.rrCarryPersonalRow = rrCarryPersonalRow;     // v0.9.1919
  window.rrPersonalUpdateRow = rrPersonalUpdateRow;   // v0.9.1919
  window._lookupMasterDesc = _lookupMasterDesc;
  window._lookupMasterVarDesc = _lookupMasterVarDesc;
}
const SOLD_HEADERS = [
  'Item Number','Variation','Copy #','Condition (1-10)','Item Only Price Paid',
  'Sale Price','Date Sold','Notes','Inventory ID','Manufacturer',
  // Session 176: snapshot columns so each sale is a self-contained record
  // (kept even after the item leaves My Collection) — its own details + photos.
  'All Original','Has Box','Box Condition (1-10)','Item Photo Link','Box Photo Link',
  'Road Name','Description','Est. Worth','Date Purchased','Year',
  // v0.9.1944 (Brad: "we need to be able to track sold to: ex Bob, sold at: ex
  // York Trainshow"). At the END, like every new column (stability rule 7).
  // Sold To holds a Contact ID, the same as Purchased From on My Collection,
  // so renaming the contact never breaks the link; anything typed into the
  // cell by hand is shown as typed.
  'Sold To','Sold At'
];
// The Sold tab's last column, worked out from the headers — never typed as a
// letter. Every Sold range in the app comes from here (single source of truth):
// the last time a column was added, eight places said 'T' by hand.
function soldEndCol() { return colLetter(SOLD_HEADERS.length - 1); }
function soldRowRange(row) { return 'Sold!A' + row + ':' + soldEndCol() + row; }
const FOR_SALE_HEADERS = [
  'Item Number','Variation','Condition (1-10)','Asking Price',
  'Date Listed','Notes','Original Price Paid','Est. Worth','Inventory ID','Manufacturer'
];
const WANT_HEADERS = [
  'Item Number','Variation','Priority','Expected Price','Notes','Manufacturer'
];
const UPGRADE_HEADERS = [
  'Item Number','Variation','Priority','Target Condition','Max Price','Notes','Inventory ID','Manufacturer'
];
// Combined Want/Upgrade tab (Session 161+). One tab replaces 'Want List' +
// 'Upgrade List' with a List Type column (Want or Upgrade). The loader splits
// rows by List Type into state.wantData and state.upgradeData so existing
// read paths keep working with no changes.
// 2026-12-02 (addlink, PLAN_2026-12-02_ADD_FROM_A_LINK.md; [stated] Brad 11:44 CT
// "yes", 14:20 CT "yes" to putting this tab's columns in ONE place first): Name and
// Link added at the END (stability rule 7 — nothing that was there moves). Name is
// filled ONLY for a collector's own item (a store link with no catalog match);
// Link is the store page an item was added from.
// 2026-12-03 (linknumtype, [stated] Brad 16:27 CT "yes"): Store Item # and Item
// Type added at the END after them — an own item's number as the store shows it
// (4024) and its type (Steam Engine), read from the store page and his to change.
// Blank on catalog items: those come from the catalog row.
const WISHLIST_HEADERS = [
  'Item Number','Variation','List Type','Priority','Target Price',
  'Target Condition','Upgrading Inventory ID','Notes','Manufacturer',
  'Name','Link','Store Item #','Item Type','Era'
];
// 2026-12-29 (wantline, [stated] Brad 23:58 ET "Yes"): Era added at the END — the
// catalog line a Want came from (an ERA_TABS key, e.g. atlas_ho). A Want for an
// item in a line he does not collect showed only its maker after the app was
// reopened: the app loads only the lines he collects or owns, and the Want row
// never said which line it was. With Era the app loads that line at start-up
// (_ownedEraKeys, app.js) and findMaster prefers it (_preferEraOf reads .era) —
// so a number several makers share (1001) shows THIS maker's item. Blank on an
// own item (a store link with no catalog row) and on rows saved before this.
// ══ THE Want-Upgrade List's shape — ONE place (2026-12-02 addlink) ══════════
// The tab's width used to be typed as "A:I" in about thirty places across nine
// files, and a blanked row was nine typed ''. A column added at the end would
// have been left behind on every removed row by any of them that was missed.
// Every range and every blank row of this tab now comes from WISHLIST_HEADERS
// through these helpers — add a column to the array and they all follow.
// tests/addlink_tests.js fails the build if a typed range or a typed blank row
// for this tab comes back anywhere in app/.
const RR_WU_TAB = 'Want-Upgrade List';
function rrWuLast() { return colLetter(WISHLIST_HEADERS.length - 1); }
function rrWuCol(header) { return WISHLIST_HEADERS.indexOf(header); }
function rrWuRowRange(row) { return RR_WU_TAB + '!A' + row + ':' + rrWuLast() + row; }
function rrWuAppendRange() { return RR_WU_TAB + '!A:' + rrWuLast(); }
function rrWuDataRange() { return RR_WU_TAB + '!A3:' + rrWuLast(); }
function rrWuHeaderRange() { return RR_WU_TAB + '!A2:' + rrWuLast() + '2'; }
function rrWuBlankRow() { return WISHLIST_HEADERS.map(function () { return ''; }); }
// A Want entry that is the collector's OWN item (added from a store link the
// catalog has no row for): it carries a Name. Its item number is a code the app
// made (RR_ADD_LINK.ownCode, never shown) — so it is never looked up in the
// catalog, and every screen shows its Name instead of a number.
function rrWantIsOwn(e) { return !!(e && String(e.name == null ? '' : e.name).trim()); }
// wantline: THE catalog line to record on a Want row — the line of the catalog row
// it was picked from (row._era), else the line a collection copy names
// (_preferEraOf: its Row ID / key / Era). '' when nothing names a real line.
function rrWantEraOf(src) {
  try {
    if (!src) return '';
    var e = String(src._era == null ? '' : src._era).trim();
    if (!e && typeof _preferEraOf === 'function') e = _preferEraOf(src) || '';
    if (e && typeof ERA_TABS !== 'undefined' && ERA_TABS && ERA_TABS[e]) return e;
  } catch (x) {}
  return '';
}
// wantline: a row typed by position (the older 9-column writers) made full width
// for an APPEND, with its Era — a new row, so the blanks overwrite nothing.
function rrWuFullRow(cells, era) {
  var row = rrWuBlankRow();
  for (var i = 0; i < row.length && i < (cells || []).length; i++) row[i] = (cells[i] == null ? '' : cells[i]);
  var ix = rrWuCol('Era'); if (ix >= 0) row[ix] = String(era || '');
  return row;
}
// wantline: the Era cell of an EXISTING row, written on its own after the row
// update found the row (expect.foundRow) — so the rest of that row (an own item's
// Name, Link, …) is never touched. Through THE guarded row writer
// (rrVerifiedRowUpdate, sheets.js): the row is found again by its number first, and
// a write queued offline is checked again before it is sent. Best effort: the Want
// itself is saved either way.
async function rrWuSaveEra(rowNum, era, num, invId) {
  var ix = rrWuCol('Era');
  if (!(rowNum > 0) || ix < 0 || !era || typeof state === 'undefined' || !state.personalSheetId || typeof rrVerifiedRowUpdate !== 'function') return false;
  try {
    return !!(await rrVerifiedRowUpdate(state.personalSheetId, RR_WU_TAB, rowNum, RR_WU_TAB + '!' + colLetter(ix) + rowNum, [[String(era)]],
      { num: String(num || ''), invId: String(invId || '') }, 'Want list'));
  }
  catch (e) { console.warn('[wantline] Era not saved on row ' + rowNum + ':', e && e.message); return false; }
}
if (typeof window !== 'undefined') {
  window.rrWantEraOf = rrWantEraOf; window.rrWuFullRow = rrWuFullRow; window.rrWuSaveEra = rrWuSaveEra;
  window.RR_WU_TAB = RR_WU_TAB; window.rrWuLast = rrWuLast; window.rrWuCol = rrWuCol;
  window.rrWuRowRange = rrWuRowRange; window.rrWuAppendRange = rrWuAppendRange; window.rrWuDataRange = rrWuDataRange;
  window.rrWuHeaderRange = rrWuHeaderRange; window.rrWuBlankRow = rrWuBlankRow;
  window.rrWantIsOwn = rrWantIsOwn;
}

// ── Manufacturer helper ──
// Returns the manufacturer name for the current era (e.g. "Lionel", "Atlas").
// Reads from ERAS[_currentEra].manufacturer. Defaults to "Lionel" (backward compat).
// 2026-11-03 (PLAN_2026-11-03_NO_QUIET_MAKER, [stated] Brad "we dont need to
// quielty fill anything"): this is the maker of the ERA ON SCREEN — a hint for
// screens that want one (command-ids.js). It is NEVER an item's maker: that is
// rrMakerOf below. No era → '' (it used to answer 'Lionel', and every add with
// no catalog row saved as Lionel — Mike's MTH Hudson and SD40).
function _getEraManufacturer() {
  try {
    if (typeof ERAS !== 'undefined' && typeof _currentEra !== 'undefined'
        && ERAS[_currentEra] && ERAS[_currentEra].manufacturer) {
      return ERAS[_currentEra].manufacturer;
    }
  } catch(e) {}
  return '';
}

// ── Era filter helper for personal lists ──
// Returns true if the given item should be visible in the currently
// selected era. When _currentEra is 'all', everything is visible.
// For specific eras, looks up the master row and compares its _era tag.
// Items whose master row isn't in the loaded era data return false.
function _isInCurrentEra(itemNum) {
  if (typeof _currentEra === 'undefined' || _currentEra === 'all') return true;
  if (typeof findMaster !== 'function' || !state.masterData) return true;
  // v0.9.1821: the question is "does THIS era have this number?" — so ask with
  // the era. A bare lookup answered with whichever maker's row came first and
  // said "no" for a number the current era does hold.
  var m = findMaster(itemNum, '', { era: _currentEra });
  if (!m) return false;
  return m._era === _currentEra;
}



// The four non-train sections (EPHEMERA_TABS) are defined ONCE in config.js
// (v0.9.1843) — names, Type spellings, legacy tab names. The header rows of
// the legacy tabs stay here with the other sheet headers.
const EPHEMERA_HEADERS = [
  'Item ID','Title','Description','Year','Manufacturer','Condition (1-10)',
  'Quantity','Price Paid','Est. Value','Photo Link','Notes','Date Acquired',
  'Type','Item # Ref'
];
const CATALOG_HEADERS = [
  'Item ID','Type','Year','Has Envelope/Mailer','Condition (1-10)',
  'Price Paid','Est. Value','Date Acquired','Notes','Photo Link'
];
// Mock-ups get extra columns
const IS_HEADERS = [
  'Sheet #','Linked Item #','Year/Date Printed','Condition (1-10)','Notes','Photo Link','Inventory ID','Group ID','Form Code','Price Paid','Est. Value'
];
const MOCKUP_HEADERS = [
  'Item ID','Title','Item Number Ref','Description','Year','Manufacturer',
  'Condition (1-10)','Production Status','Material','Dimensions',
  'Provenance','Lionel Verified','Price Paid','Est. Value','Photo Link','Notes','Date Acquired'
];
const SCIENCE_HEADERS = [
  'Item Number','Variation','Description','Year','Condition (1-10)','All Original',
  'Has Case/Box','Case/Box Condition','Price Paid','Est. Worth',
  'Photo Link','Notes','Date Acquired','Inventory ID','Group ID'
];
const CONSTRUCTION_HEADERS = [
  'Item Number','Variation','Description','Year','Condition (1-10)','All Original',
  'Has Case/Box','Case/Box Condition','Price Paid','Est. Worth',
  'Photo Link','Notes','Date Acquired','Inventory ID','Group ID'
];
const MY_SETS_HEADERS = [
  'Set Number','Set Name','Year','Condition (1-10)','Est. Worth',
  'Date Purchased','Group ID','Set ID','Has Set Box','Box Condition',
  'Photo Link','Notes','Quick Entry','Inventory ID',
  'Manufacturer'   // O — 2026-11-07 (setmaker): who made a set you built yourself (added at the END)
];

// ── v0.9.1840 — which piece of an MTH cab-unit family a row is, by its words ──
// MTH's Unit / Powered-Dummy columns are blank, so this is the ONE reader of the
// description (roadmap 4.26). Returns { role, inferred }:
//   'aba-set' / 'aa-set' / 'ab-set'  a set sold under one number ("F-3 ABA Diesel
//                                    Set", "EMD E6 A-B-A Diesel Engine Set")
//   'b'                              a B unit ("F-3 B-Unit", "DL-110 Powered B Unit")
//   'a-dummy'                        a second A unit, non-powered
//   'a'                              a powered A unit
// inferred=true when the words name no unit at all and the role was read from
// the row being a locomotive ("DL-109 Diesel Engine w/Proto-Sound" beside an
// "-3 B Unit"): its family decides whether that counts (see buildPartnerMap).
function rrMthUnitRole(desc, itemType) {
  const d = String(desc || '');
  const np = /non-?powered|unpowered|dummy/i.test(d);
  if (/\bA-?B-?A\b/i.test(d)) return { role: 'aba-set', inferred: false };
  if (/\bA-?A\b/i.test(d))     return { role: 'aa-set',  inferred: false };
  if (/\bA-?B\b/i.test(d))     return { role: 'ab-set',  inferred: false };
  if (/\bB[- ]?unit/i.test(d))  return { role: 'b',       inferred: false };
  if (/\bA[- ]?unit/i.test(d))  return { role: np ? 'a-dummy' : 'a', inferred: false };
  if (/locomotive/i.test(String(itemType || '')) && !/\bset\b/i.test(d)) return { role: np ? 'a-dummy' : 'a', inferred: true };
  return { role: '', inferred: false };
}
if (typeof window !== 'undefined') window.rrMthUnitRole = rrMthUnitRole;

// ── Partner Map — built at startup from Companions + Sets + Master data ──
// state.partnerMap[itemNum] = { tenders:[], locos:[], bUnit:'', aUnit:'', dummyA:'', aUnits:[], isDiesel:false, configs:['AA','AB'] }
function buildPartnerMap() {
  const map = {};
  // v0.9.1840 (roadmap 4.26): dummyA = the engine's SECOND A unit (Lionel's
  // parent#T, MTH's "A Unit (Non-Powered)"); aUnits = every powered-A number a
  // B unit or dummy A pairs with (MTH sells one AA set under -0 / -1 / -2 —
  // rail and control variants — and the B unit fits all three).
  const ensure = (num) => { if (!map[num]) map[num] = { tenders:[], locos:[], bUnit:'', aUnit:'', dummyA:'', aUnits:[], isDiesel:false, configs:[] }; return map[num]; };
  const addUnique = (arr, val) => { if (val && !arr.includes(val)) arr.push(val); };

  // 1. Companions tab: engine <-> tender, engine <-> B-unit, AA pairs
  (state.companionData || []).forEach(c => {
    const eng = c.engineNum;
    const comp = c.companionNum;
    const cType = (c.companionType || '').toLowerCase();
    if (!eng || !comp) return;
    if (cType.includes('tender') || cType === 't') {
      addUnique(ensure(eng).tenders, comp);
      addUnique(ensure(comp).locos, eng);
    } else if (cType.includes('b-unit') || cType.includes('b unit') || cType === 'b') {
      ensure(eng).bUnit = comp;
      ensure(eng).isDiesel = true;
      ensure(comp).aUnit = eng;
      ensure(comp).isDiesel = true;
      // v0.9.1004 (Brad): record the AB config too. This branch set bUnit and
      // isDiesel but never the config, so any loco whose B unit carries a
      // DIFFERENT number (215 -> 218C) knew about its partner and still never
      // offered "AB set". Same omission the A-Dummy branch had in v0.9.1002.
      // Locos whose B unit is simply item+'C' were unaffected, which is why
      // this went unnoticed — the master-data pass covers those.
      addUnique(ensure(eng).configs, 'AB');
    } else if (cType.includes('dummy') || cType.includes('aa') || cType === 'd') {
      ensure(eng).isDiesel = true;
      ensure(comp).isDiesel = true;
      ensure(comp).aUnit = eng;
      ensure(eng).dummyA = ensure(eng).dummyA || comp;   // v0.9.1840: the second A, by number
      // v0.9.1002 (Brad): a companion row naming an A-dummy IS the evidence
      // that this loco comes as an AA pair — record the config. Without this
      // the pair was known but the "AA set" button never appeared.
      addUnique(ensure(eng).configs, 'AA');
    } else {
      // Generic companion — treat as tender if comp looks like a tender (ends in W/T/B)
      if (comp.match(/[WTB]$/i)) {
        addUnique(ensure(eng).tenders, comp);
        addUnique(ensure(comp).locos, eng);
      }
    }
  });

  // 2. Sets tab: steam+tender pairs, diesel configs
  // 2026-11-15 (prewarsets): Postwar's set list only. The map is keyed by
  // number alone, and another era's set would mark a Postwar number a diesel
  // or pair it with a tender it never had (Pre-War 252 is an electric engine,
  // Postwar 252 a crossing gate).
  ((typeof rrPostwarSets === 'function') ? rrPostwarSets() : (state.setData || [])).forEach(s => {
    if (s.steam && s.tender) {
      addUnique(ensure(s.steam).tenders, s.tender);
      addUnique(ensure(s.tender).locos, s.steam);
    }
    if (s.dieselPow) {
      const e = ensure(s.dieselPow);
      e.isDiesel = true;
      if (s.dieselDummy) {
        addUnique(e.configs, 'AA');
        e.dummyA = e.dummyA || s.dieselDummy;   // v0.9.1840
        ensure(s.dieselDummy).isDiesel = true;
        ensure(s.dieselDummy).aUnit = s.dieselPow;
      }
      if (s.dieselB) {
        e.bUnit = e.bUnit || s.dieselB;
        addUnique(e.configs, 'AB');
        ensure(s.dieselB).isDiesel = true;
        ensure(s.dieselB).aUnit = s.dieselPow;
        if (s.dieselDummy) addUnique(e.configs, 'ABA');
      }
    }
  });

  // 3. Master data: poweredDummy field marks diesel A/B units.
  // Session 155: TIGHTENED — only treat as a paired A/B candidate when the
  // sub-type matches a known F-unit / Alco / E-unit body style, OR when a
  // B-unit partner (item+C) exists in master. Switchers, GP, SD etc. that
  // have poweredDummy = P/D no longer get the A/AA/AB/ABA prompts.
  // v0.9.1002 (Brad — the 2333 Santa Fe F3 report): this regex required
  // "F3" with no hyphen, but the master sheet spells it "EMD F-3" (78 rows)
  // and "F-3" (2 rows). Both MISSED, so ~80 F-3 locomotives — including the
  // 2333 — never offered an AA set. Only "Alco FA" (88 rows) matched.
  // Now hyphen-tolerant, and it also accepts the "A-Unit" / "AA-Unit"
  // spellings the sheet uses. Switchers are still excluded further down by
  // _isSingleUnitSubType, which clears configs outright.
  function _isPairedDieselSubType(st) {
    if (!st) return false;
    var s = String(st).toUpperCase();
    if (/SWITCHER/.test(s)) return false;
    // F3 / F-3, F7, F9, FA / FA-1 / FA-2, FB, PA, PB, E7-E9, plus the
    // "A-UNIT" / "AA-UNIT" body-style spellings.
    return /\bF-?[379]\b/.test(s)
        || /\bF[AB]-?\d?\b/.test(s)
        || /\bP[AB]-?\d?\b/.test(s)
        || /\bE-?[789]\b/.test(s)
        || /\bAA?-UNIT\b/.test(s);
  }
  // Pre-build a Set of normalized item numbers for O(1) B-unit existence checks.
  // (Was O(N) .some() inside an O(N) forEach — quadratic. Now linear.)
  const _masterNumSet = new Set();
  const _md = state.masterData || [];
  // v0.9.1002: also remember unit + powered/dummy per number, so an AA pair
  // can be proven from the DATA (a real dummy-A row exists) instead of
  // inferred from how someone spelled the sub-type. Same idea as the
  // existing item+'C' B-unit check, which is why that path always worked.
  const _masterUnitInfo = new Map();
  for (let i = 0; i < _md.length; i++) {
    const _n = normalizeItemNum(_md[i].itemNum);
    _masterNumSet.add(_n);
    if (!_masterUnitInfo.has(_n)) {
      _masterUnitInfo.set(_n, {
        unit: String(_md[i].unit || '').trim().toUpperCase(),
        pd:   String(_md[i].poweredDummy || '').trim().toUpperCase(),
      });
    }
  }
  // True when item+'T' exists in master AND that row really is a dummy A
  // unit. Guards against steam tenders, which also end in T (6026T etc.).
  function _hasDummyAPartner(num) {
    const info = _masterUnitInfo.get(num + 'T');
    return !!info && info.unit === 'A' && info.pd === 'D';
  }
  // 2026-11-11 (eratwins, [stated] Brad "yes"; WAITING (b), hand-test
  // T-2026-11-05-05): the +C rule below paired ANY Lionel number with ANY
  // catalog row named number+'C'. Typing 022 (the O gauge switch) asked
  // "A Powered / A Dummy / AB set" because 022C is the Super O switch
  // controller. Measured on the live master (166,385 rows): 47 pairs came
  // from this rule and 30 were wrong — 16 → 16C a transformer, 550 → 550C a
  // curved track, 19200 → 19200C a second boxcar, SW → SWC, T → TC… The 17
  // real ones (217–229 Alco FA, 2240–2379 F-3) are diesel engines on BOTH
  // numbers. So a number pairs with its C only when both have a Lionel row
  // that IS a diesel engine — the ONE type rule, getTypeBucket (type-groups.js,
  // loaded before this file). The fallback (the row's own Item Type word) is
  // for the node tests that lift this function out of the page.
  function _isDieselEngineRow(m) {
    if (typeof getTypeBucket === 'function') return getTypeBucket(m) === 'Diesel Locomotive';
    return String(m.itemType || '').trim().toLowerCase() === 'diesel locomotive';
  }
  // Only a number that HAS a C twin (or is one) is asked — a few hundred rows,
  // not the whole catalog, so the type rule runs on those alone.
  const _lionelDieselNums = new Set();
  for (let i = 0; i < _md.length; i++) {
    if (String(_md[i]._tab || '').toLowerCase().indexOf('lionel') !== 0) continue;
    const _n = normalizeItemNum(_md[i].itemNum);
    const _twin = _n.endsWith('C') ? _masterNumSet.has(_n.slice(0, -1)) : _masterNumSet.has(_n + 'C');
    if (_twin && _isDieselEngineRow(_md[i])) _lionelDieselNums.add(_n);
  }
  _md.forEach(m => {
    // v0.9.1840: P / T / C is LIONEL's convention (2343 → 2343T → 2343C). Run on
    // every tab, the +C rule paired MTH's smoke-fluid 12-pack 60-1051 with
    // 60-1051C "Diesel ProtoSmoke Fluid" and a 1999 dealer-program set with its
    // caboose — 21 false "B units" measured on the live MTH O tab, each one a
    // wrong Add-partner pop-up waiting to happen. Other makers pair through
    // their own passes (MTH families above); this one is Lionel's alone.
    if (String(m._tab || '').toLowerCase().indexOf('lionel') !== 0) return;
    const num = normalizeItemNum(m.itemNum);
    const pdMatch = (m.poweredDummy || '').match(/^(P|D)$/i);
    const isPaired = _isPairedDieselSubType(m.subType);
    // Only flag as paired-diesel candidate if poweredDummy + sub-type matches
    if (pdMatch && isPaired) {
      ensure(num).isDiesel = true;
    }
    // Check for B-unit existence (itemNum + 'C') via the prebuilt Set
    // B-unit existence is sufficient evidence on its own — sub-type check
    // not required (some PW catalog entries lack a sub-type but DO have a
    // B-unit partner, e.g. early Lionel F-units).
    // 2026-11-11 (eratwins): …as long as BOTH numbers are diesel engines
    // (_lionelDieselNums above) — a switch, a transformer or a boxcar whose
    // number happens to have a C twin is not an A unit.
    if (!num.endsWith('C')) {
      const bNum = num + 'C';
      if (_masterNumSet.has(bNum) && _lionelDieselNums.has(num) && _lionelDieselNums.has(bNum)) {
        const e = ensure(num);
        e.isDiesel = true;
        e.bUnit = e.bUnit || bNum;
        addUnique(e.configs, 'AB');
        addUnique(e.configs, 'ABA');
        ensure(bNum).isDiesel = true;
        ensure(bNum).aUnit = ensure(bNum).aUnit || num;
      }
    }
    // AA configuration — EVIDENCE ONLY (v0.9.1003, Brad).
    // v0.9.1002 also accepted "the sub-type looks like a cab unit", which
    // handed AA to roughly a dozen Alcos that Greenberg and COTT both list
    // as powered-A-only (222, 225, 227, 228, 230, 231, 232, 1055, 1065,
    // 1066, 2024...). Picking AA there filled unit 2 with the SAME number
    // as unit 1 — a duplicate row. A cab-unit body style says nothing about
    // whether Lionel ever sold a second A with it.
    // The only proof accepted now is a real dummy-A row in master. Pairs
    // whose dummy carries a DIFFERENT number (216P -> 213T) come through
    // the Companions branch above, which records AA directly.
    if (pdMatch && !num.endsWith('C') && _hasDummyAPartner(num)) {
      addUnique(ensure(num).configs, 'AA');
      ensure(num).dummyA = ensure(num).dummyA || (num + 'T');   // v0.9.1840: the second A, by number
      ensure(num + 'T').aUnit = ensure(num + 'T').aUnit || num;
    }
  });

  // 4. MTH families — v0.9.1840 (roadmap 4.26: "Want List partner detection for
  // MTH ABA sets — engine A → engine B → engine A"). MTH sells a cab-unit
  // family under ONE base number with a suffix per piece, and the Unit and
  // Powered/Dummy columns are BLANK on every MTH tab, so the DESCRIPTION is the
  // only thing that says which piece a row is (measured on the live MTH O tab,
  // 2026-09-29: 32,080 rows, 1,043 families with set language):
  //     20-2050-0 / -1 / -2   "F-3 AA Diesel Set"  (3-rail horn / Proto-Sound / 2-rail)
  //     20-2050-3             "F-3 B-Unit"
  //     20-20943-1            "F-3 A Unit Diesel Engine w/Proto-Sound 3.0"
  //     20-20943-3 / -4       "F-3 B-Unit (Non-Powered)" / "A Unit (Non-Powered)"
  // rrMthUnitRole reads the role off the words; this pass wires the SAME
  // fields the Lionel passes fill — the engine's bUnit and dummyA, the B unit's
  // and dummy A's aUnit (+ aUnits, every variant) — and nothing else:
  // isDiesel and configs stay untouched for MTH, so the wizard's AA/AB/ABA
  // set questions do not change here (that is a separate item). An "ABA Set"
  // is one number for the whole set — complete, nothing to pair. A family of
  // B units alone (30 measured) pairs with an engine under ANOTHER number that
  // the number cannot name; road + model found a single engine for 2 of the
  // 30 and several for 27, so those stay unpaired rather than guessed.
  const _mthFam = new Map();
  _md.forEach(m => {
    if (String(m._tab || '').toLowerCase().indexOf('mth') !== 0) return;
    const raw = String(m.itemNum || '').trim();
    const fm = raw.match(/^(\d{2}-\d{4,5})-(\d{1,2})$/);
    if (!fm) return;
    const role = rrMthUnitRole(m.description, m.itemType);
    if (!role.role) return;
    if (!_mthFam.has(fm[1])) _mthFam.set(fm[1], []);
    _mthFam.get(fm[1]).push({ num: normalizeItemNum(raw), suf: parseInt(fm[2], 10), role: role.role, inferred: role.inferred });
  });
  _mthFam.forEach(members => {
    members.sort((a, b) => a.suf - b.suf);
    const explicitB = members.some(x => x.role === 'b' && !x.inferred);
    // a role read from the family's shape (no unit words) only counts in a
    // family that names a B unit outright — a lone "Diesel Engine (Non-Powered)"
    // beside its powered twin is a hood unit's dummy, not a second A unit
    const live = members.filter(x => !x.inferred || explicitB);
    const bs = live.filter(x => x.role === 'b');
    const ds = live.filter(x => x.role === 'a-dummy');
    const engines = live.filter(x => x.role === 'a' || x.role === 'aa-set' || x.role === 'ab-set');
    if (!engines.length || (!bs.length && !ds.length)) return;
    engines.forEach(e => {
      const en = ensure(e.num);
      if (bs.length && e.role !== 'ab-set') en.bUnit = en.bUnit || bs[0].num;      // an AB set already has its B
      if (ds.length && e.role !== 'aa-set') en.dummyA = en.dummyA || ds[0].num;    // an AA set already has both As
      // v0.9.1848: what this MTH engine IS ('a' / 'aa-set' / 'ab-set') — the Add
      // screen's set question reads it (getGroupingOptions). isDiesel/configs
      // stay Lionel's: their buttons and the -P/-D suffix are Lionel's numbering.
      en.mthRole = en.mthRole || e.role;
    });
    const engineNums = engines.map(e => e.num);
    bs.concat(ds).forEach(x => {
      const ex = ensure(x.num);
      ex.aUnit = ex.aUnit || engineNums[0];
      engineNums.forEach(n => addUnique(ex.aUnits, n));
    });
  });

  // ── Single-unit locomotives never come as A / AA / AB / ABA ──
  // Switchers, GE 44-Ton, GP-7/9, Fairbanks-Morse, EP-5 rectifiers, GG-1
  // electrics and motorized units are self-contained single pieces. Force
  // them back to 'single' no matter how they got flagged (the Companions /
  // Sets data can mislabel a partner). Cab units (EMD F-3, Alco FA, Alco
  // A-Unit, generic Diesel Locomotive) are left alone so their real AA/AB/ABA
  // grouping keeps working.
  function _isSingleUnitSubType(st) {
    if (!st) return false;
    var s = String(st).toLowerCase();
    return s.indexOf('switcher') >= 0
        || s.indexOf('gp-7') >= 0 || s.indexOf('gp-9') >= 0
        || s.indexOf('gp7')  >= 0 || s.indexOf('gp9')  >= 0
        || s.indexOf('fairbanks') >= 0
        || s.indexOf('rectifier') >= 0 || s.indexOf('ep-5') >= 0
        || s.indexOf('gg-1') >= 0 || s.indexOf('gg1') >= 0
        || s.indexOf('electric') >= 0
        || s.indexOf('motorized') >= 0;
  }
  // ── ABA needs BOTH a second A unit and a B unit (v0.9.1003, Brad) ──
  // The master-data pass adds ABA whenever item+'C' exists, without ever
  // checking for a second A. That gave the 2240/2242 Wabash an ABA it
  // cannot physically make: 2240C exists, 2240T does not. Offered on 17
  // locomotives; only 4 are real. Pruned here, after Companions, Sets and
  // master have all contributed, so it can't matter which one added it.
  Object.keys(map).forEach(function (k) {
    var c = map[k].configs;
    var i = c.indexOf('ABA');
    if (i >= 0 && !(c.indexOf('AA') >= 0 && c.indexOf('AB') >= 0)) c.splice(i, 1);
  });

  _md.forEach(function(m) {
    if (!_isSingleUnitSubType(m.subType)) return;
    [normalizeItemNum(m.itemNum), String(m.itemNum || '').trim()].forEach(function(k) {
      if (k && map[k]) { map[k].isDiesel = false; map[k].configs = []; map[k].bUnit = ''; map[k].aUnit = ''; }
    });
  });

  state.partnerMap = map;
  console.log('[PartnerMap] Built:', Object.keys(map).length, 'items mapped');
}

// ── Lookup helpers — all query state.partnerMap ──
function _stripSuffix(itemNum) {
  return (itemNum || '').toString().trim().replace(/-(P|D)$/i, '');
}
function _getPartner(itemNum) {
  const num = _stripSuffix(itemNum);
  return state.partnerMap ? (state.partnerMap[num] || null) : null;
}
function isTender(itemNum) { const p = _getPartner(itemNum); return p ? p.locos.length > 0 : false; }
function isLocomotive(itemNum) { const p = _getPartner(itemNum); return p ? p.tenders.length > 0 : false; }
function getMatchingTenders(itemNum) { const p = _getPartner(itemNum); return p ? p.tenders : []; }
function getMatchingLocos(tenderNum) { const p = _getPartner(tenderNum); return p ? p.locos : []; }
function isSetUnit(itemNum) {
  const num = _stripSuffix(itemNum);
  if (num.endsWith('C')) return true;
  const p = _getPartner(num);
  return p ? p.isDiesel : false;
}
function getBUnit(itemNum) { const p = _getPartner(itemNum); return (p && p.bUnit) ? p.bUnit : null; }
function getAUnit(itemNum) { const p = _getPartner(itemNum); return (p && p.aUnit) ? p.aUnit : null; }
// v0.9.1840 (roadmap 4.26): the engine's second A unit, and every powered A a
// B unit / dummy A pairs with — read from the map, the one place that knows.
function getADummyPartner(itemNum) { const p = _getPartner(itemNum); return (p && p.dummyA) ? p.dummyA : null; }
function getAUnits(itemNum) { const p = _getPartner(itemNum); if (!p) return []; return (p.aUnits && p.aUnits.length) ? p.aUnits.slice() : (p.aUnit ? [p.aUnit] : []); }
function getSetPartner(itemNum) {
  const num = _stripSuffix(itemNum);
  if (num.endsWith('C')) return getAUnit(num);
  return getBUnit(num);
}
function isF3AlcoUnit(itemNum) {
  const p = _getPartner(itemNum);
  return p ? p.isDiesel : false;
}
function getDieselConfigs(itemNum) {
  const p = _getPartner(itemNum);
  return p ? p.configs : [];
}

// v0.9.714 (Brad): the want list showed engine+tender / A+B pairs as TWO
// rows. Fold companions into their lead for DISPLAY: lead keeps the row,
// gains _wantMates (numbers) + _pairPrice (summed expected price).
//
// 2026-11-25 (wantsets, PLAN_2026-11-25_WANT_SETS_ONE_ROW.md — [stated] Brad
// 11:39 CT "it should just be one row like the my collection"): this is THE
// fold for every want / upgrade list — the Want / Upgrade page, the gift list,
// the menu count, Dashboard, Reports, show mode. (The page had its own fold,
// _wuFoldPairs, that never folded the second A unit: an AA set drew two rows,
// the pair's price on each.) Two ways rows are one set:
//   1. SAVED TOGETHER — the same group (the want save marks every piece of a
//      set with one group). Whatever their numbers, like My Collection.
//   2. ADDED SEPARATELY — the catalog says they belong together (tender,
//      B unit, second A unit), as since v0.9.714.
// Rows are told apart by POSITION in the list handed in, never by number
// alone: two rows with one number (two copies on the Upgrade list) are two
// rows. Each folded lead also carries _mateRows (the pieces' own entries) so
// Got It / Remove can act on every piece.
function _wantGroupOf(e, invMap) {
  // A loaded row keeps its group as a "[grp:ID]" mark at the front of its
  // notes; a row the want save just made keeps it in .groupId (clean notes).
  // Both are the same group — read either. (Reading only the notes is how a
  // just-saved $350 AA set showed $700 on the Dashboard until a reload.)
  if (!e) return '';
  if (e.groupId) return String(e.groupId);
  var m = String(e.notes || '').match(/^\[grp:([^\]]+)\]/);
  return m ? m[1] : _wantOwnedGroupOf(e, invMap);
}
window._wantGroupOf = _wantGroupOf;
// 2026-11-27 (upgradesets3, [stated] Brad 09:19 CT "yes" to
// PLAN_2026-11-27_UPGRADE_SET_THREE_PIECES.md): an UPGRADE row points at a
// copy you own, and that copy already knows its set (its group in My
// Collection). That owned set IS the Upgrade row's group — "Upgrade the whole
// set" writes no mark of its own, and the catalog names the second A "2343T"
// while the set saves "2343T-D", so a 3-piece set split into "AB SET" + a loose
// dummy (T-2026-11-26-03). Want rows (no owned copy) are untouched.
function _wantOwnedGroupOf(e, invMap) {
  if (!e || String(e.listType || '') === 'Want' || !e.inventoryId) return '';
  var want = String(e.inventoryId), pd = null;
  if (invMap) pd = invMap[want] || null;   // the fold builds this map ONCE per redraw (no scan per row)
  else if (typeof _rrPdByInv === 'function') pd = _rrPdByInv(want);
  else if (typeof state !== 'undefined' && state && state.personalData) {
    var all = Object.values(state.personalData);
    for (var i = 0; i < all.length; i++) if (all[i] && String(all[i].inventoryId || '') === want) { pd = all[i]; break; }
  }
  return (pd && pd.groupId) ? 'own:' + String(pd.groupId) : '';
}
// ONE rule for "is this the same piece?": a dummy's "-D" (2343T-D, the save's
// power mark) is the catalog's "2343T"; case, spaces and dashes do not count.
function _wantPieceKey(x) {
  // the "-D" goes only after a letter (2343T-D → 2343T), so a quick-entry
  // "2343-D" never becomes the bare "2343" (review, 2026-11-27)
  return String(x == null ? '' : x).toUpperCase().replace(/\s+/g, '').replace(/([A-Z])-D$/, '$1').replace(/-/g, '');
}
window._wantPieceKey = _wantPieceKey;
function _wantIsCompanion(n) {
  // My Collection's rule for "this piece is never the lead" (browse.js
  // _isGroupCompanionSfx) when it is loaded; the same words otherwise.
  if (typeof _isGroupCompanionSfx === 'function') return _isGroupCompanionSfx(n);
  var s = String(n || '');
  if (/-(D|T|C|BOX|MBOX|IS)$/i.test(s) || /\d[DTC]$/i.test(s)) return true;
  return (typeof isTender === 'function' && isTender(s));
}
function foldWantEntries(rows) {
  rows = rows || [];
  var leadOf = rows.map(function () { return -1; });   // index of the row this one folds into
  var isLead = rows.map(function () { return false; });
  var nk = _wantPieceKey;   // 2026-11-27 (upgradesets3): 2343T-D = 2343T
  // Upgrade rows: each one's owned set, read through ONE map built here (the
  // owned copies are scanned once per redraw, not once per row — review 2026-11-27)
  var invMap = null;
  if (rows.some(function (w) { return w && String(w.listType || '') !== 'Want' && w.inventoryId; })
      && typeof state !== 'undefined' && state && state.personalData) {
    invMap = {};
    Object.values(state.personalData).forEach(function (p) { if (p && p.inventoryId && !(String(p.inventoryId) in invMap)) invMap[String(p.inventoryId)] = p; });
  }
  var gOf = rows.map(function (w) { return _wantGroupOf(w, invMap); });
  var gN = {};
  gOf.forEach(function (g) { if (g) gN[g] = (gN[g] || 0) + 1; });
  // a piece COUNTS as part of an owned set only when 2+ of that set's pieces are
  // on this list — an engine kept with just its box is not a set here, so it can
  // still pair with its tender or B unit (review 2026-11-27)
  var owned = rows.map(function (w, i) { return /^own:/.test(gOf[i]) && gN[gOf[i]] >= 2; });
  // 1. saved together — one group is one set (an Upgrade row: its owned set)
  var byGrp = {};
  rows.forEach(function (w, i) { var g = gOf[i]; if (g) (byGrp[g] = byGrp[g] || []).push(i); });
  Object.keys(byGrp).forEach(function (g) {
    var ix = byGrp[g];
    if (ix.length < 2) return;
    var lead = ix.filter(function (i) { return !_wantIsCompanion(rows[i].itemNum); })[0];
    if (lead === undefined) lead = ix[0];
    ix.forEach(function (i) { if (i !== lead) { leadOf[i] = lead; isLead[lead] = true; } });
  });
  // 2. added separately — the catalog's partners. An Upgrade piece of an owned
  // set never pairs this way: its set already says what belongs with it, and a
  // piece of ANOTHER owned copy is not part of it (2026-11-27 upgradesets3).
  var byNum = {};
  // 2026-12-02 (addlink): an own item (a store link the catalog has no row for)
  // never pairs by number — its number is a code the app made.
  var ownRow = rows.map(function (w) { return typeof rrWantIsOwn === 'function' && rrWantIsOwn(w); });
  rows.forEach(function (w, i) { if (leadOf[i] < 0 && !owned[i] && !ownRow[i]) { var k = nk(w.itemNum); if (!(k in byNum)) byNum[k] = i; } });
  rows.forEach(function (w, i) {
    if (leadOf[i] >= 0 || owned[i] || ownRow[i]) return;
    var n = String(w.itemNum);
    var mates = [];
    try {
      if (typeof getMatchingTenders === 'function') mates = mates.concat(getMatchingTenders(n) || []);
      if (typeof getSetPartner === 'function' && !/C$/i.test(n.replace(/-(P|D)$/i, ''))) {
        var sp = getSetPartner(n); if (sp) mates.push(sp);
        var dA = (typeof getADummyPartner === 'function') ? getADummyPartner(n) : null;   // v0.9.1840: the second A folds in too
        if (dA) mates.push(dA);
      }
    } catch (e) {}
    mates.forEach(function (mn) {
      var j = byNum[nk(mn)];
      if (j === undefined || j === i || leadOf[j] >= 0 || isLead[j] || owned[j]) return;
      // two pieces of two DIFFERENT owned copies are never one set
      if (/^own:/.test(gOf[i]) && /^own:/.test(gOf[j]) && gOf[i] !== gOf[j]) return;
      leadOf[j] = i; isLead[i] = true;
    });
  });
  var out = [];
  rows.forEach(function (w, i) {
    if (leadOf[i] >= 0) return;
    var mi = [];
    rows.forEach(function (x, j) { if (leadOf[j] === i) mi.push(j); });
    if (!mi.length) { out.push(w); return; }
    var o = Object.assign({}, w);
    var mates = mi.map(function (j) { return String(rows[j].itemNum); });
    o._wantMates = mates;
    o._mateRows = mi.map(function (j) { return rows[j]; });
    // v0.9.717 (Brad's $700 AB set showing $1,400): the grouped want-save
    // writes the GROUP price onto EVERY row of the set. Same group ⇒ ONE
    // price, not a sum. Only sum truly separate wants.
    var _leadGrp = gOf[i];
    var sum = 0, _summed = false;
    var _isUpg = String(w.listType || '') === 'Upgrade' || (!w.listType && !!w.inventoryId);   // an Upgrade added from a list row carries no listType until a reload
    if (_isUpg) {
      // 2026-11-27 (upgradesets3): an Upgrade set's price is its pieces' MAX
      // prices. "Upgrade the whole set" writes the ONE price typed for the set
      // on every piece ($300, $300, $300): when every piece is of ONE owned set
      // and the prices are all the same ⇒ that one price. Anything else — pieces
      // priced one by one, or loose pieces paired by the catalog — is added up.
      var _ps = [w].concat(mi.map(function (j) { return rows[j] || {}; }))
        .map(function (r) { return parseFloat(r.maxPrice || r.expectedPrice) || 0; }).filter(function (v) { return v > 0; });
      var _ownSet = /^own:/.test(_leadGrp) && mi.every(function (j) { return gOf[j] === _leadGrp; });
      var _same = _ownSet && _ps.length > 0 && _ps.every(function (v) { return Math.abs(v - _ps[0]) < 0.005; });
      if (_same) sum = _ps[0];
      else { _ps.forEach(function (v) { sum += v; }); _summed = _ps.length > 1; }
    } else {
      sum = parseFloat(w.expectedPrice) || 0;
      mi.forEach(function (j) {
        var mate = rows[j] || {};
        if (_leadGrp && _wantGroupOf(mate, invMap) === _leadGrp) return;   // same group — price already covers it
        var mp = parseFloat(mate.expectedPrice) || 0;
        if (mp) { sum += mp; _summed = true; }
      });
    }
    o._pairPrice = sum > 0 ? String(sum) : '';
    o._pairIsGroup = !_summed;   // label: group price vs summed pieces
    o._groupCfg = (typeof window.groupConfigLabel === 'function') ? window.groupConfigLabel(String(w.itemNum), mates) : '';   // v0.9.723
    out.push(o);
  });
  return out;
}
window.foldWantEntries = foldWantEntries;
// 2026-11-25 (wantsets): the set tag, worded like My Collection's ("AA SET ·
// 2 pieces", browse.js _grpFoldInfo) — ONE place for the want list's words.
function wantSetLabel(e) {
  if (!e || !e._wantMates || !e._wantMates.length) return '';
  var cfg = e._groupCfg || '';
  var n = e._wantMates.length + 1;
  return (cfg === 'Engine + Tender' ? 'ENGINE + TENDER' : (cfg && cfg !== 'Set' ? cfg + ' SET' : 'SET')) + ' · ' + n + ' pieces';
}
window.wantSetLabel = wantSetLabel;
// v0.9.722: ONE badge count — folded want + folded upgrade (pairs count once),
// matching every list view. All nav-wishlist-count writers use this.
// v0.9.723 (Brad): name the pairing — "AA", "AB", "ABA", "Engine + Tender".
window.groupConfigLabel = function (leadNum, mates) {
  if (!mates || !mates.length) return '';
  try {
    if (mates.some(function (m) { return typeof isTender === 'function' && isTender(m); })) return 'Engine + Tender';
    var c = 0, d = 0;
    mates.forEach(function (m) {
      var s = String(m);
      if (/C$/i.test(s.replace(/-(P|D)$/i, ''))) c++;
      else if (/-D$/i.test(s) || /\dT$/i.test(s)) d++;   // 2026-11-25 (wantsets): the want save names the second A "2343T" (no -D)
    });
    if (c && d) return 'ABA';
    if (c) return 'AB';
    if (d) return 'AA';
  } catch (e) {}
  return 'Set';
};

// v0.9.723 (Brad): fold SOLD pairs too — no group marker on sold rows, so a
// mate folds when it's a catalog PARTNER sold on the SAME date. Duplicated
// sale price (group price on both rows) shows once; different prices sum.
window.foldSoldEntries = function (rows) {
  var byNum = {}, absorbedBy = {};
  rows.forEach(function (s) { if (!byNum[s.itemNum]) byNum[s.itemNum] = s; });
  rows.forEach(function (s) {
    var n = String(s.itemNum);
    if (absorbedBy[n]) return;
    var mates = [];
    try {
      if (typeof getMatchingTenders === 'function') mates = mates.concat(getMatchingTenders(n) || []);
      if (typeof getSetPartner === 'function' && !/C$/i.test(n.replace(/-(P|D)$/i, ''))) {
        var sp = getSetPartner(n); if (sp) mates.push(sp);
        var dA = (typeof getADummyPartner === 'function') ? getADummyPartner(n) : null;   // v0.9.1840: the second A folds in too
        if (dA) mates.push(dA);
      }
    } catch (e) {}
    mates.forEach(function (mn) {
      mn = String(mn);
      var mate = byNum[mn];
      if (mn !== n && mate && !absorbedBy[mn] && String(mate.dateSold || '') === String(s.dateSold || '')) absorbedBy[mn] = n;
    });
  });
  return rows.filter(function (s) { return !absorbedBy[String(s.itemNum)]; }).map(function (s) {
    var n = String(s.itemNum);
    var mates = Object.keys(absorbedBy).filter(function (k) { return absorbedBy[k] === n; });
    if (!mates.length) return s;
    var out = Object.assign({}, s);
    out._wantMates = mates;
    out._groupCfg = window.groupConfigLabel(n, mates);
    var lp = parseFloat(s.salePrice) || 0, sum = lp, summed = false;
    mates.forEach(function (k) {
      var mp = parseFloat((byNum[k] || {}).salePrice) || 0;
      if (mp && mp !== lp) { sum += mp; summed = true; }   // equal price = duplicated group price
    });
    out._pairPrice = (summed ? sum : lp) > 0 ? String(summed ? sum : lp) : '';
    return out;
  });
};

window.wishlistFoldedCount = function () {
  try {
    var w = foldWantEntries(Object.values(state.wantData || {})).length;
    var u = foldWantEntries(Object.values(state.upgradeData || {})).length;
    return w + u;
  } catch (e) {
    return Object.keys(state.wantData || {}).length + Object.keys(state.upgradeData || {}).length;
  }
};

// ── Grouping options — SINGLE SOURCE OF TRUTH (Decision Map #1) ──
// Given an item number, returns the grouping buttons it can use: [{id,label}].
// Steam engines -> Engine Only / Engine + Tender. Alco/F-3 diesels -> A Powered /
// A Dummy (+ AA/AB/ABA from partnerMap configs). Steam↔diesel COLLISION numbers
// (221, 224) get BOTH sets; a Steam/Diesel Type filter disambiguates a collision.
// Callers: _updateGroupingButtons (wizard-handlers.js), _qe1RenderGrouping
// (wizard.js), _hasGrouping (app-collection.js). Update RAIL_ROSTER_DECISION_MAP.md
// if this changes.
// v0.9.1848 — the set question for an MTH cab-unit family. MTH numbers each
// piece (20-20943-1 powered A, -3 B unit, -4 non-powered A) and sells some sets
// under ONE number ("F-3 AA Diesel Set"), so the choices come from what the
// partner map (pass 4, the same answers the want list uses) found for THIS
// number — only partners that exist are offered, and none is guessed.
// 'single' = just this number; aa/ab/aba add the map's dummyA / bUnit.
function _mthGroupingOptions(p) {
  var b = !!p.bUnit, d = !!p.dummyA, r = p.mthRole;
  if (r === 'a') {
    if (!b && !d) return [];
    var out = [{ id: 'single', label: 'A unit only' }];
    if (d) out.push({ id: 'aa', label: 'AA set' });
    if (b) out.push({ id: 'ab', label: 'AB set' });
    if (b && d) out.push({ id: 'aba', label: 'ABA set' });
    return out;
  }
  if (r === 'aa-set' && b) return [{ id: 'single', label: 'AA set only' }, { id: 'ab', label: 'AA set + B unit' }];
  if (r === 'ab-set' && d) return [{ id: 'single', label: 'AB set only' }, { id: 'aa', label: 'AB set + second A unit' }];
  return [];
}
function getGroupingOptions(itemNum, typeFilter) {
  var base = String(itemNum || '').trim().replace(/-(P|D)$/i, '');
  if (!base) return [];
  var _mp = _getPartner(base);
  if (_mp && _mp.mthRole) return _mthGroupingOptions(_mp);
  var hasTenders = (typeof getMatchingTenders === 'function') && getMatchingTenders(base).length > 0;
  var isF3Alco   = (typeof isF3AlcoUnit === 'function') && isF3AlcoUnit(base);
  var isBUnit    = /C$/i.test(base);
  var cfgs       = (typeof getDieselConfigs === 'function') ? (getDieselConfigs(base) || []) : [];
  var steam  = !!hasTenders;
  var diesel = !!isF3Alco && !isBUnit;
  var ft = String(typeFilter != null ? typeFilter
              : ((typeof state !== 'undefined' && state.filters && state.filters.type) || '')).toLowerCase();
  var filtSteam = ft.indexOf('steam') >= 0, filtDiesel = ft.indexOf('diesel') >= 0;
  if (steam && diesel) {
    if (filtSteam && !filtDiesel) diesel = false;
    else if (filtDiesel && !filtSteam) steam = false;
  }
  var btns = [];
  if (steam) btns.push({ id: 'engine', label: 'Engine Only' }, { id: 'engine_tender', label: 'Engine + Tender' });
  if (diesel) {
    btns.push({ id: 'a_powered', label: 'A Powered' }, { id: 'a_dummy', label: 'A Dummy' });
    if (cfgs.indexOf('AA')  >= 0) btns.push({ id: 'aa',  label: 'AA set'  });
    if (cfgs.indexOf('AB')  >= 0) btns.push({ id: 'ab',  label: 'AB set'  });
    if (cfgs.indexOf('ABA') >= 0) btns.push({ id: 'aba', label: 'ABA set' });
  }
  return btns;
}

// A-dummy unit lookup for an A-powered diesel (e.g. 204 -> 204T dummy A-unit).
// Scans master (unit A / poweredDummy D) then companion 'A Dummy' rows. Used by
// applyGrouping. (Was the wizard-local _qe1Partners.dummy scan — now global.)
function getADummyUnit(itemNum) {
  var n = String(itemNum || '').trim();
  var base = (typeof baseItemNum === 'function') ? baseItemNum(n) : n.replace(/-(P|D)$/i, '');
  var nn = normalizeItemNum(n), nb = normalizeItemNum(base), dummy = '';
  // v0.9.1840: the partner map answers first — it is where Companions, Sets,
  // the master's T rows and MTH families all file the second A unit. The walk
  // below stays for the one shape the map does not hold (a dummy filed under
  // the engine's OWN number, unit A / D).
  try { var _pm = getADummyPartner(n) || getADummyPartner(base); if (_pm) return _pm; } catch (e) {}
  (state.masterData || []).forEach(function (m) {
    if (dummy || !m.itemNum) return;
    var mi = normalizeItemNum(m.itemNum);
    if (m.unit === 'A' && m.poweredDummy === 'D' && (mi === normalizeItemNum(base + 'T') || mi === nn || mi === nb)) dummy = m.itemNum;
  });
  if (!dummy) (state.companionData || []).forEach(function (c) {
    if (dummy) return; var en = normalizeItemNum(c.engineNum); if (en !== nn && en !== nb) return;
    if (/a\s*dummy/.test((c.companionType || '').toLowerCase()) && c.companionNum) dummy = String(c.companionNum);
  });
  return dummy;
}

// ── Grouping -> data fields — SINGLE SOURCE OF TRUTH (Decision Map #2) ──
// Sets the wizard.data fields a chosen grouping implies (tenderMatch/setMatch/
// unitPower/unit2ItemNum/setType/_setId/_itemGrouping...). Callers: _selectGrouping
// (wizard-handlers.js) + _selectGroupingData (wizard.js). The want-list group-add in
// app-pages.js is a DIFFERENT flow (picks partners off the want list) — not this.
// engine_tender leaves the tender blank so the user confirms it (Session 159); the
// photo steps gate on _itemGrouping, not the tender. Update RAIL_ROSTER_DECISION_MAP.md.
function applyGrouping(data, groupId, itemNum) {
  if (!data) return data;
  var n = String(itemNum || '').trim();
  var gsi = (typeof genSetId === 'function') ? function(){ return genSetId(n); } : function(){ return 'set-' + Date.now(); };
  var bUnit = function(){ return ((typeof getBUnit === 'function' && getBUnit(n)) || (typeof getSetPartner === 'function' && getSetPartner(n)) || (n + 'C')); };
  var aDummy = function(){ return ((typeof getADummyUnit === 'function' && getADummyUnit(n)) || n); };
  data._itemGrouping = groupId;
  // v0.9.1848: every choice states the partner units' power afresh, so a
  // switch from AA to AB can never leave 'Dummy' behind on the B unit (the save
  // reads unit2Power — wizard-save.js _unit2PowerOf).
  data.unit2Power = ''; data.unit3Power = '';
  if (groupId === 'engine') {
    data.tenderMatch = 'none'; data.setMatch = ''; data.unitPower = '';
  } else if (groupId === 'engine_tender') {
    data.tenderMatch = ''; data.tenderIsNonOriginal = false; data._tenderConfirmed = false;
    data.setMatch = ''; data.unitPower = '';
  } else if (groupId === 'a_powered') {
    data.unitPower = 'Powered'; data.setMatch = 'standalone'; data.tenderMatch = '';
  } else if (groupId === 'a_dummy') {
    data.unitPower = 'Dummy'; data.setMatch = 'standalone'; data.tenderMatch = '';
  } else if (groupId === 'aa') {
    data.unitPower = 'Powered'; data.setMatch = 'set-now'; data.setType = 'AA';
    data._setId = gsi(); data.unit2ItemNum = aDummy(); data.unit2Power = 'Dummy'; data.tenderMatch = '';
  } else if (groupId === 'ab') {
    data.unitPower = 'Powered'; data.setMatch = 'set-now'; data.setType = 'AB';
    data._setId = gsi(); data.unit2ItemNum = bUnit(); data.tenderMatch = '';
  } else if (groupId === 'aba') {
    data.unitPower = 'Powered'; data.setMatch = 'set-now'; data.setType = 'ABA';
    data._setId = gsi(); data.unit2ItemNum = bUnit();
    data.unit3ItemNum = aDummy(); data.unit3Power = 'Dummy'; data.tenderMatch = '';
  } else {
    data._itemGrouping = 'single'; data.tenderMatch = ''; data.setMatch = ''; data.unitPower = '';
  }
  // v0.9.1848: an MTH family numbers every piece itself (20-20943-1 / -3 / -4),
  // so its units carry NO power word — the save turns Powered/Dummy into
  // Lionel's -P / -D, and "20-20943-1-P" is a number that does not exist.
  var _mp = _getPartner(n);
  if (_mp && _mp.mthRole) { data.unitPower = ''; data.unit2Power = ''; data.unit3Power = ''; }
  return data;
}

// ── Item subjects — SINGLE SOURCE OF TRUTH (Decision Map #3) ──
// The pieces an add covers: [{prefix,kind,itemNum,power}] (prefix '' = main item).
// Derived from the grouping applyGrouping set. Consumers: _allPrefixes + the photo
// steps (condition columns + save loop still read the same fields — route later).
function getItemSubjects(data) {
  data = data || {};
  var subs = [{ prefix: '', kind: 'main', itemNum: data.itemNum || '' }];
  if (data._setMode) return subs;
  var g = data._itemGrouping || 'single';
  if (g === 'engine_tender') {
    subs.push({ prefix: 'tender', kind: 'tender', itemNum: data.tenderMatch || '' });
  } else if (g === 'aa' || g === 'ab') {
    subs.push({ prefix: 'unit2', kind: 'unit2', itemNum: data.unit2ItemNum || '', power: data.unit2Power || '' });
  } else if (g === 'aba') {
    subs.push({ prefix: 'unit2', kind: 'unit2', itemNum: data.unit2ItemNum || '', power: data.unit2Power || '' });
    subs.push({ prefix: 'unit3', kind: 'unit3', itemNum: data.unit3ItemNum || '', power: data.unit3Power || '' });
  }
  return subs;
}
// v0.9.1761: "whose group?" was answered by the first row carrying the number —
// owned or not — so with two copies the wrong one's group came back. Prefer a
// named copy; with several and no id, return nothing rather than the wrong set.
function getGroupMembers(itemNum, invId) {
  let pd = (invId && state.personalData[invId]) ? state.personalData[invId] : null;
  if (!pd && typeof rrOwnedCopyKeys === 'function') {
    const _keys = rrOwnedCopyKeys(itemNum, '', true);
    if (_keys.length > 1) {
      console.warn('[groups] ' + itemNum + ' names ' + _keys.length + ' owned copies — cannot say whose group without an Inventory ID.');
      return [];
    }
    if (_keys.length === 1) pd = state.personalData[_keys[0]];
  }
  if (!pd) pd = Object.values(state.personalData).find(p => p.itemNum === itemNum);
  if (!pd || !pd.groupId) return [];
  return Object.values(state.personalData).filter(p => p.groupId === pd.groupId);
}

// ── Shared, idempotent box cleanup for ALL sell paths (Session 176) ──
// A box / master-carton is an accessory of its item, never a separate listing.
// Whenever an item is sold — via the dashboard "Record a Sale" / wizard sold
// path OR the For-Sale "Mark as Sold" shortcut — its -BOX / -MBOX companions
// must come off My Collection too, or they strand as orphan rows that inflate
// the Items-I-Own count and never appear in the list. Centralised here so every
// sell path behaves the same. Matches companions by explicit name AND groupId,
// blanks the sheet row (keeps other rows' numbers valid) and drops the state
// entry. Safe to call twice — a second call simply finds nothing.
// v0.9.1944: saleTag — the sale's tag for Deleted Rows (rrSaleTag), so the
// Returned button puts the box back with the item.
async function _cleanupSoldItemBoxes(leadItemNum, leadGroupId, saleTag) {
  try {
    if (!state || !state.personalData) return 0;
    // v0.9.1238 (identity audit): the name test used to run REGARDLESS of the
    // group, so "2343-BOX" matched every 2343 box row in the collection. Own
    // two 2343s, sell one, and BOTH boxes were blanked — the surviving copy
    // silently lost its box.
    //
    // A groupId names a copy; an item number names a model. So:
    //   • lead has a groupId -> that group IS the answer. Name-matching adds
    //     nothing and can only reach into another copy.
    //   • no groupId (older rows) -> name-match, but only when there is
    //     exactly one candidate of that name. Two means we cannot tell which
    //     is this copy's, and an orphan box row is a cosmetic problem while
    //     blanking the wrong one is data loss.
    var lead = String(leadItemNum || '');
    var boxNames = [ (lead + '-BOX').toUpperCase(), (lead + '-MBOX').toUpperCase() ];
    var isBoxRow = function (p) {
      if (!p || !p.owned || !p.itemNum) return false;
      var num = String(p.itemNum).toUpperCase();
      return num.endsWith('-BOX') || num.endsWith('-MBOX');
    };
    var keys;
    if (leadGroupId) {
      keys = Object.keys(state.personalData).filter(function (k) {
        var p = state.personalData[k];
        return isBoxRow(p) && p.groupId && p.groupId === leadGroupId;
      });
    } else {
      keys = [];
      boxNames.forEach(function (want) {
        var hits = Object.keys(state.personalData).filter(function (k) {
          var p = state.personalData[k];
          return isBoxRow(p) && String(p.itemNum).toUpperCase() === want;
        });
        if (hits.length === 1) keys.push(hits[0]);
        else if (hits.length > 1) {
          console.warn('[Sold] ' + hits.length + ' rows named ' + want +
                       ' and no group to tell them apart - leaving all of them');
        }
      });
    }
    for (var i = 0; i < keys.length; i++) {
      var bp = state.personalData[keys[i]];
      // v0.9.1267 (R3): identity-checked. If the box row moved, leave the box
      // in memory too — otherwise the app forgets a box that is still on the
      // sheet, and nothing will ever clean it up.
      // v0.9.1289: …but the catch here left _bpBlanked at its optimistic
      // default, so a write that THREW read exactly like one that landed and
      // the box was forgotten anyway — the very thing the note above says not
      // to do. A throw is now a refusal, which keeps the box on screen where
      // it still is on the sheet.
      var _bpBlanked = true;
      if (bp && bp.row && bp.row !== 99999) {
        try { _bpBlanked = await rrPersonalRemoveRow(bp, saleTag || 'sold \u2014 the box went with the item'); }
        catch(e) { _bpBlanked = false; console.warn('[Sold] box row write failed, keeping it:', e && e.message); }
      }
      if (_bpBlanked) delete state.personalData[keys[i]];
    }
    return keys.length;
  } catch(e) { console.warn('[Sold] box cleanup:', e); return 0; }
}
window._cleanupSoldItemBoxes = _cleanupSoldItemBoxes;

// ── Sale-history helpers (Session 176) ──
// Sold is now a history: multiple sales can share the same item number (you may
// buy & sell the same catalog number more than once over the years). soldData is
// keyed uniquely per sale, so the old state.soldData[itemNum|variation] lookups
// no longer work — use these scans instead.
function _salesFor(itemNum, variation) {
  var v = variation || '';
  var out = [];
  var sd = state.soldData || {};
  Object.keys(sd).forEach(function(k){
    var s = sd[k];
    if (s && s.itemNum === itemNum && (s.variation || '') === v) out.push(s);
  });
  return out;
}
function _latestSale(itemNum, variation) {
  var arr = _salesFor(itemNum, variation);
  if (!arr.length) return null;
  arr.sort(function(a, b){ return String(b.dateSold || '').localeCompare(String(a.dateSold || '')); });
  return arr[0];
}
window._salesFor = _salesFor;
window._latestSale = _latestSale;

// Session 176: ONE builder for a Sold row (SOLD_HEADERS wide) so every sale path snapshots
// the same details + photos. `opts.src` is the owned collection entry to copy
// condition/box/photo/road/etc. from; explicit opts win over src.
function _buildSoldRow(opts) {
  opts = opts || {};
  var src = opts.src || {};
  // v0.9.1821: the owned copy being sold names its catalog — the snapshot must
  // not carry another maker's road name and description into the Sold sheet.
  var master = (typeof findMaster === 'function' && opts.itemNum) ? (findMaster(opts.itemNum, src.variation || opts.variation || '', opts.src || null) || {}) : {};
  var pick = function(a, b, c) {
    if (a !== undefined && a !== null && a !== '' && a !== 'N/A') return a;
    if (b !== undefined && b !== null && b !== '' && b !== 'N/A') return b;
    return (c === undefined ? '' : c);
  };
  return [
    pick(opts.itemNum, src.itemNum),
    pick(opts.variation, src.variation),
    opts.copy || '1',
    pick(opts.condition, src.condition),
    pick(opts.pricePaid, src.priceItem),
    opts.salePrice || '',
    opts.dateSold || rrToday(),
    opts.notes || '',
    pick(opts.inventoryId, src.inventoryId),
    // 2026-11-03: the maker the copy carries, else its own catalog row's — never a default (rrMakerOf)
    pick(opts.manufacturer, src.manufacturer, rrMakerOf({ row: (master && master.itemNum) ? master : null, copy: opts.src || null })),
    pick(src.allOriginal),
    pick(src.hasBox),
    pick(src.boxCond),
    pick(src.photoItem),
    pick(src.photoBox),
    pick(src.roadName, master.roadName),
    pick(src.description, master.description),
    pick(src.userEstWorth),
    pick(src.datePurchased),
    pick(src.yearMade, master.yearProd),
    opts.soldTo || '',
    opts.soldAt || '',
  ];
}
window._buildSoldRow = _buildSoldRow;
if (typeof window !== 'undefined') { window.soldEndCol = soldEndCol; window.soldRowRange = soldRowRange; }
// Unique transient key for an optimistic Sold entry (replaced by the row-based
// key on the next data reload).
function _newSoldKey() { return 'sold-opt-' + Date.now() + '-' + Math.floor(Math.random() * 100000); }
window._newSoldKey = _newSoldKey;
function normalizeItemNum(n) {
  const s = (n || '').toString().trim();
  return s.match(/^\d+\.0$/) ? s.slice(0, -2) : s;
}
// Strip powered/dummy/trailing suffixes for base-number comparison
// Handles Lionel catalog style (2343P, 2343T, 2343C) and app style (2343-P, 2343-D)
// ── v0.9.1040: ONE escape helper for the whole app ─────────────────────────
// Text that comes back out of the Google Sheet — notes especially — used to be
// concatenated straight into innerHTML. A note containing a stray "<", or a
// "</textarea>" pasted from a catalog page, breaks the screen it lands on and
// keeps breaking it on every render, because the bad character is stored.
// Eight files each grew their own private copy of this; new code should use
// this one. Safe on null/undefined/numbers.
function rrEsc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
if (typeof window !== 'undefined') window.rrEsc = rrEsc;

// v0.9.1760 (Brad: "the google the parts diagram button does nothing"). Text that
// lands INSIDE a quoted JavaScript string in an on* handler — a URL, an item
// number, a part's variation, a person's address. rrEsc is NOT enough there, and
// this is the trap: rrEsc protects the ATTRIBUTE, but the browser DECODES the
// attribute before the JavaScript in it is parsed. So an apostrophe in the data
// closes the string literal early and the WHOLE handler fails to parse — the
// button then does nothing at all, with no error and no clue. Brad's 8359 is
// described as EMD GP-7 'GM50' Diesel Locomotive, and those two apostrophes are
// exactly what killed its parts-diagram button (S99).
// Escape for the JS string FIRST (backslashes, then quotes), then for the
// attribute. The attribute's &#39; decodes back to \' — which the JS parser then
// reads as an ordinary apostrophe inside the string, where it belongs.
// Use this for every value dropped between quotes in an onclick/onchange; use
// rrEsc for text the user READS.
function rrJsArg(v) {
  return rrEsc(String(v == null ? '' : v).replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
}
if (typeof window !== 'undefined') window.rrJsArg = rrJsArg;

// ══ v0.9.1786 — an outside click never closes a dialog ═══════════════════
// [stated] Brad, twice, on the "Edit want details" dialog:
//   "if you click outside of the box it disappears."
//   …and after v0.9.1785: "nope, still does it."
//
// v1785 guarded the wrong thing. It asked before discarding CHANGES, and
// closed silently when nothing had been touched — on my reasoning that there
// was nothing to lose. But his dialog opens with the saved values already in
// it, so opening it and clicking away still made it vanish. He reported the
// dialog VANISHING; I fixed losing edits, which is narrower. My call, wrong.
//
// [stated] His answer when asked: "never close if you pick outside."
//
// So the rule is now one sentence with no conditions in it: a click on the
// backdrop does NOTHING. Cancel, Save, the ✕, or the device Back button — an
// explicit choice, every time. A rule that depends on whether the app thinks
// you touched something is a rule you cannot trust; this one you can.
//
// 15 overlays carry typed fields and used to dismiss on a backdrop click.
// EVERY ONE of them was checked for a visible way out before this shipped —
// otherwise "never close" would trap you, which is far worse than the bug.
// dismiss_guard_tests.js keeps that true for any overlay added later.
//
// Read-only popups are untouched and still close on a backdrop click; there
// is nothing to lose in them and making them ask would be noise.
// ── v0.9.1793: WHICH ACCOUNT HAS SEEN THE WELCOME SEQUENCE ──────────────
// [stated] Brad, having signed out and back in: "it starts me completely
// over"; and, on what it should do instead: "it should just go straight to
// the apps dashboard page."
//
// The welcome sequence was gated on one device-wide flag that sign-out wiped,
// so signing back in replayed a tour, an era picker and a privacy consent
// screen he had already answered. But it cannot simply survive sign-out
// either — [stated] "a user may be at a friends house": a DIFFERENT person
// signing in on this machine should get the full sequence.
//
// So the marker records WHICH account finished it. Deliberately a one-way
// fingerprint and not the address itself: this key outlives sign-out, and a
// machine that quietly remembers the email of whoever last used it is exactly
// the wrong thing to leave behind when you hand your laptop to a friend. It
// only ever has to answer "same account as last time, yes or no".
function rrAccountFingerprint(email) {
  var e = String(email || '').trim().toLowerCase();
  if (!e) return '';
  var h1 = 0x811c9dc5, h2 = 0x01000193;
  for (var i = 0; i < e.length; i++) {
    h1 = ((h1 ^ e.charCodeAt(i)) >>> 0) * 16777619 >>> 0;
    h2 = ((h2 + e.charCodeAt(i) * (i + 7)) >>> 0) * 2246822519 >>> 0;
  }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
}
if (typeof window !== 'undefined') window.rrAccountFingerprint = rrAccountFingerprint;

// ── v0.9.2015: A LIST OF ACCOUNTS PER DEVICE, NOT ONE SLOT ──────────────
// [stated] Brad, 2026-10-23: "everytime i sign off and log back on it treats
// me as i am new and ask me to sign up for community and all the new user pop
// ups reset". The finished-setup marker (and the scanning card's) held ONE
// fingerprint, so a device used by two accounts (his own and the support@
// demo) forgot one every time the other finished: switching = the whole setup
// again. The marker is now a list of fingerprints (newest last, at most
// RR_ACCOUNT_LIST_MAX). A value from before — one bare fingerprint, or the old
// device-wide '1' — still reads: the fingerprint as a one-entry list, '1' as
// nobody. Each marker ALSO lives in the account's own settings (_prefSet), so
// it follows the person to a new phone or the booth laptop.
var RR_ACCOUNT_LIST_MAX = 20;
function rrAccountListRead(key) {
  try {
    var v = localStorage.getItem(key);
    if (!v || v === '1') return [];
    if (v.charAt(0) === '[') {
      var a = JSON.parse(v);
      return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && x; }) : [];
    }
    return [v];
  } catch (e) { return []; }
}
function rrAccountListHas(key, fp) {
  return !!fp && rrAccountListRead(key).indexOf(fp) >= 0;
}
function rrAccountListAdd(key, fp) {
  try {
    var list = rrAccountListRead(key);
    if (!fp) {
      // No account known (the legacy fallback): '1' as before, but never over
      // a list that already names accounts.
      if (!list.length) localStorage.setItem(key, '1');
      return;
    }
    list = list.filter(function (x) { return x !== fp; });
    list.push(fp);
    if (list.length > RR_ACCOUNT_LIST_MAX) list = list.slice(list.length - RR_ACCOUNT_LIST_MAX);
    localStorage.setItem(key, JSON.stringify(list));
  } catch (e) {}
}
if (typeof window !== 'undefined') {
  window.rrAccountListRead = rrAccountListRead;
  window.rrAccountListHas = rrAccountListHas;
  window.rrAccountListAdd = rrAccountListAdd;
}

// The two questions the welcome sequence asks, in ONE place so they cannot
// drift: the gate that reads it and the finish that writes it are otherwise
// in different files (app-setup.js and onboarding.js).
var RR_ONBOARDED_KEY = 'lv_onboarded';          // per device: the list of accounts that finished setup
var RR_SETUP_DONE_PREF = 'lv_setup_done';         // per account (its settings file): '1' = finished setup
function rrMarkOnboardingSeen() {
  try {
    var fp = rrAccountFingerprint((window.state && state.user && state.user.email) || '');
    // No account yet (the legacy fallback can fire before sign-in): '1', which
    // every account then treats as "not mine" and re-shows. A tour shown once
    // too often is a nuisance; skipping one for the wrong person leaves them
    // with no idea what the app does.
    rrAccountListAdd(RR_ONBOARDED_KEY, fp);
    if (fp && typeof _prefSet === 'function') _prefSet(RR_SETUP_DONE_PREF, '1');   // v0.9.2015: follows the account
  } catch (e) {}
}
function rrOnboardingSeenByCurrentAccount() {
  try {
    var fp = rrAccountFingerprint((window.state && state.user && state.user.email) || '');
    if (!fp) return false;                 // cannot tell yet -> ask, don't guess
    var onDevice = rrAccountListHas(RR_ONBOARDED_KEY, fp);
    // v0.9.2015: the account's own settings say so (a new device, once the
    // settings have arrived — showOnboarding waits for them). Settings belong
    // to the signed-in account only: sign-out clears them, so another
    // person's answer can never be read here.
    var onAccount = typeof _prefGet === 'function' && _prefGet(RR_SETUP_DONE_PREF, '') === '1';
    if (onDevice && !onAccount && typeof _prefSet === 'function') _prefSet(RR_SETUP_DONE_PREF, '1');   // teach the account what this device knew
    if (onAccount && !onDevice) rrAccountListAdd(RR_ONBOARDED_KEY, fp);                                 // and this device what the account knew
    return onDevice || onAccount;
  } catch (e) { return false; }
}
if (typeof window !== 'undefined') {
  window.RR_ONBOARDED_KEY = RR_ONBOARDED_KEY;
  window.RR_SETUP_DONE_PREF = RR_SETUP_DONE_PREF;
  window.rrMarkOnboardingSeen = rrMarkOnboardingSeen;
  window.rrOnboardingSeenByCurrentAccount = rrOnboardingSeenByCurrentAccount;
}

window.rrDismissGuard = function (ov, closeFn, opts) {
  if (!ov || ov._rrGuarded) return;
  ov._rrGuarded = true;
  // Swallow the backdrop click. Not "ask first" — nothing at all.
  ov.addEventListener('click', function (e) {
    if (e.target === ov) { e.stopPropagation(); e.preventDefault(); }
  });
  // Brad's standing rule (feedback_backstack_pattern): every overlay wires
  // through BackStack so the device Back button closes it. Back is a
  // deliberate press, so it still closes — it is a way OUT, not a stray click.
  // v0.9.1791: closeFn is optional and is passed straight through. Without it
  // Back removes the element; with it, Back runs the overlay's own close, so
  // an overlay that has cleanup to do still gets to do it.
  //
  // Audit findings 5/11/12 (2026-11-04): opts.noBack is for a box that is BUILT
  // ONCE and then only hidden and shown (the photo chooser, Photo ID). Wiring
  // registers with BackStack at once — for such a box that meant an entry while
  // it sat HIDDEN, so the next device Back press anywhere closed nothing and
  // seemed dead (two such boxes = "Back needs three presses"). Those boxes push
  // their own entry when they OPEN and pop it when they close.
  if (opts && opts.noBack) return;
  try { if (window.BackStack && BackStack.wire) BackStack.wire(ov, closeFn); } catch (e) {}
};

function baseItemNum(n) {
  return normalizeItemNum(n).replace(/[-]?[PDTC]$/i, '');
}

// ── 2026-11-10 (numspell): THE product-line prefix rule ──────────────────────
// [stated] Brad 2026-11-10 12:01 CT "we keep hitting this dan 6- no 6- issues.
// I thought we corrected it all?" → 12:02 CT "yes" to ONE rule. Lionel writes a
// modern number two ways: 6-18319 on the box and in its parts lists, 18319 in
// most catalogs. About 39 places in the app each handled the "6-" their own
// way — some only took it off, some only put it on — so a number written the
// other way found nothing (his 18319 New Haven EP-5: 101 parts filed under
// 6-18319, and the parts lookup only ever took a "6-" off). Every place now
// asks these four, and tests/num_spellings_tests.js fails on a fifth copy.
//   rrNumBare(n)        — one digit and a dash in front of 2+ digits taken
//                         off: 6-18319 → 18319, 7-11193 → 11193. MTH 20-66238
//                         (two digits), Postwar 6464-1 (dash later) and a wheel
//                         arrangement 2-6-4 are left as written.
//   rrNumFull(n)        — the number as Lionel's box prints it: 18319 →
//                         6-18319. A number that already carries a one-digit
//                         line prefix keeps it (6-8359, and 7-11193 — another
//                         product line, never turned into 6-11193). Anything
//                         not starting with a digit is returned as written.
//   rrNumSame(a, b)     — the same number written with and without Lionel's
//                         "6-" (18319 = 6-18319, any case). Only "6-": a
//                         7-11193 is another product line, and a "5-54" date
//                         stamp is not catalog No. 54.
//   rrNumSpellings(n, o)— every spelling to look a number up by: as written,
//                         bare (as findMaster has always stripped it), and —
//                         for a bare number of 3+ digits — the "6-" form.
//                         With o.era given (even blank), the "6-" form is
//                         added only for an era whose numbers carry it
//                         (RR_NUM_PREFIX_ERAS) — a Postwar 3100 never reaches
//                         the MPC 6-3100's parts, and an unknown era gets none.
//                         With no o.era, it is added (the barcode and photo
//                         readers then keep only the right maker's rows).
var RR_NUM_PREFIX = '6-';
var RR_NUM_PREFIX_ERAS = ['mpc', 'mod_ho', 'mod_s'];   // Lionel's modern O, HO and S (American Flyer by Lionel)
function rrNumBare(n) {
  return String(n == null ? '' : n).trim().replace(/^\d-(?=\d{2})/, '');
}
function rrNumFull(n) {
  var s = String(n == null ? '' : n).trim();
  return (rrNumBare(s) === s && /^\d/.test(s)) ? RR_NUM_PREFIX + s : s;
}
function rrNumSame(a, b) {
  var x = String(a == null ? '' : a).trim().toLowerCase(), y = String(b == null ? '' : b).trim().toLowerCase();
  if (!x || !y) return false;
  var p = RR_NUM_PREFIX.toLowerCase();
  return x === y || x === p + y || y === p + x;
}
function rrNumSpellings(n, opts) {
  var s = String(n == null ? '' : n).trim();
  if (!s) return [];
  var out = [s], b = rrNumBare(s);
  if (b && out.indexOf(b) < 0) out.push(b);
  var eraAsked = !!opts && Object.prototype.hasOwnProperty.call(opts, 'era');
  var eraOk = !eraAsked || RR_NUM_PREFIX_ERAS.indexOf(String(opts.era || '')) >= 0;
  if (b === s && /^\d{3}/.test(s) && eraOk) {
    var f = RR_NUM_PREFIX + s;
    if (out.indexOf(f) < 0) out.push(f);
  }
  return out;
}
// officedash (2026-11-16, [stated] Brad 06:06 CT "yes and ship it"): THE key for
// "the same catalog number" — the Add screen's rule (rrNumSameAsTyped) and the
// Office's community check (yardmaster.js _ymDupKey, the master read, normNum)
// both use it. Case and the edges never matter; the one-digit line prefix comes
// off (rrNumBare: 6-31705 = 31705); a dash right before letters at the END does
// not count (2343-P = 2343P, 1076-L = 1076L). EVERY OTHER character counts:
// Athearn's RND-1166 (ore car) and RND1166 (boxcar) are two cars; Postwar
// 6464-1 is not 64641; MTH 20-66238 is not 2066238. The Office used to strip
// every dash and space, so a member's RND1166 was stamped "already in the
// catalog" because RND-1166 exists.
function rrNumKey(n) {
  return rrNumBare(String(n == null ? '' : n).trim()).toUpperCase().replace(/-(?=[A-Z]+$)/, '');
}
if (typeof window !== 'undefined') { window.rrNumBare = rrNumBare; window.rrNumFull = rrNumFull; window.rrNumSame = rrNumSame; window.rrNumSpellings = rrNumSpellings; window.rrNumKey = rrNumKey; }

// ── 2026-11-05: THE leading-zero rule (PLAN_2026-11-05_LEADING_ZEROS) ───────
// [stated] Brad 06:16 CT: "on the leading zero, does are app not handle that
// with the search rules" → 07:34 CT "yes" to the fallback-only rule.
// Office commits before v0.9.2044 dropped the zeros off 1,931 catalog numbers
// (S-Helper "01511" became 1511), and nothing found "01511" again. But a zero
// is sometimes the WHOLE difference: on the live catalog 253 numbers exist on
// the same tab both ways and are DIFFERENT items (Lionel 022 switches vs No.
// 22, Pre-War 001 vs 1, Atlas O 0804 vs 804, Williams 00251 vs 251). So:
//   • rrNumZeroKey(n)   — a number with its leading zeros taken off (022 → 22,
//                         0111-7 → 111-7, 0 stays 0); anything not starting
//                         with a digit is returned as written
//   • rrNumZeroTwin(a,b)— the two are the SAME number apart from leading
//                         zeros, and NOT the same as written
// A twin is a FALLBACK, never a match: every caller asks it ONLY when nothing
// answers to the number exactly as written (findMaster's _zeroKinRows, the
// Add list, the Master Catalog search). An exact match always wins, so no
// answer that works today can change. The rule lives here and nowhere else —
// zero_twin_tests scans for a second copy.
function rrNumZeroKey(n) {
  var s = String(n == null ? '' : n).trim();
  return /^\d/.test(s) ? s.replace(/^0+(?=\d)/, '') : s;   // capitals kept: the index is keyed as the catalog writes
}
function rrNumZeroTwin(a, b) {
  var x = String(a == null ? '' : a).trim().toLowerCase();
  var y = String(b == null ? '' : b).trim().toLowerCase();
  if (!x || !y || x === y || !/^\d/.test(x) || !/^\d/.test(y)) return false;
  return rrNumZeroKey(x) === rrNumZeroKey(y);
}
if (typeof window !== 'undefined') { window.rrNumZeroKey = rrNumZeroKey; window.rrNumZeroTwin = rrNumZeroTwin; }

// ── 2026-11-24 (dashmaker) — THE spelling-twin rule for a dash ───────────────
// [stated] Brad 11:59 / 12:04 / 12:15 CT "yes" (PLAN_2026-11-24_DASH_AND_INDUSTRIAL_RAIL).
// Customer Bob typed numbers the way his boxes print them and found nothing:
// K-675402 (the catalog writes K675402), IDM-1007 (IDM1007), Atlas 6502-2
// (Atlas's own archive and the catalog write 6502 — the -2 is the road number).
// A dash is sometimes the WHOLE difference (Athearn RND-1166 ore car vs RND1166
// boxcar; Lionel 6464-1 is its own car), so — exactly like the leading-zero
// rule above — a dash twin is a FALLBACK, never a match: every caller asks it
// ONLY when nothing answers to the number exactly as written. The rule lives
// here and nowhere else — dash_twin_tests scans for a second copy.
//   • rrNumDashKey(n)     — ONE dash between the LEADING letters and the first
//                           digit taken off (K-675402 → K675402, IDM-1007 →
//                           IDM1007); every other dash stays. Capitals kept.
//   • rrNumSuffixBase(n)  — a number ending in "-" + one or two digits, with
//                           that ending taken off (6502-2 → 6502); '' when
//                           there is none (2343-P, 20-66238, K652-1392 → '')
//                           or what is left is under 3 characters (6-14, 30-1
//                           are half-typed numbers, never "6" or "30").
//   • rrNumLooseTwin(row, typed) — `row` is the catalog ROW (or just its
//                           number): its number is the TYPED one apart from
//                           the leading-letters dash (either way), or — ONLY
//                           for a row of a catalog that uses road-number
//                           endings (RR_ROAD_NUMBER_ENDING_ERAS, config.js:
//                           Atlas) — apart from the typed ending, one way only
//                           (6502 never reaches 6502-2). A bare number with no
//                           row never takes the ending rule. Never true when
//                           the two are the same as written.
//   Review 2026-11-24 (fresh agent): a dash ending is usually a DIFFERENT item
//   (Lionel 175-50, 6456-50; Lionel Parts 1001-12 under the 1001 Scout loco);
//   the ending rule for every catalog had them answer as their base.
function rrNumDashKey(n) {
  return String(n == null ? '' : n).trim().replace(/^([A-Za-z]+)-(?=\d)/, '$1');
}
function rrNumSuffixBase(n) {
  var m = String(n == null ? '' : n).trim().match(/^(.*\d)-\d{1,2}$/);
  return (m && m[1].length >= 3) ? m[1] : '';
}
// ── 2026-11-25 (oldnumbers) — A MAKER'S OTHER WAY OF WRITING THE SAME NUMBER ──
// [stated] Brad 2026-11-25 09:32 CT "yes" (to building both for customer Bob).
// Bob typed two MTH numbers the way his paperwork writes them and found nothing:
//   • 30-1906-01 — MTH writes its endings as ONE digit (30-1906-1 = Proto-Sound,
//     -0 = horn / whistle, -3 = Proto 3 Hi-Rail …); the extra zero is how people
//     write it out.
//   • RK-2005LP — MTH's 1990s RailKing number. MTH renumbered the line in 1997:
//     RK-NNNN became 30-NNNN, "L" (loco with horn / whistle) became -0 and "LP"
//     (with Proto-Sound) became -1. Proven on two engines against MTH's own
//     pages: RK-2005LP Conrail SD60 = 30-2005-1 (delivered March 1997) and
//     RK-1111LP Norfolk & Western 0-8-0 = 30-1111-1.
// Both are a FALLBACK like the zero and dash twins above — asked only when
// nothing answers to the number exactly as written — and ONLY for rows of the
// catalogs named in RR_OLD_NUMBER_ERAS (config.js): on K-Line and the parts
// tabs an ending's zero is the WHOLE difference (K2625-01 / K2625-1, Lionel
// Parts 2367-055 / 2367-55 are different things). The rule lives here and
// nowhere else — old_numbers_tests scans for a second copy.
//   • rrNumOtherSpellings(n) — [{ num, rule }]: the other way(s) the typed
//                              number may be written; [] for most numbers
//   • rrNumOldSpellingTwin(row, typed) — the catalog ROW is one of them, and
//                              its catalog takes that rule. Never true when the
//                              two are the same as written.
function rrNumOtherSpellings(n) {
  var s = String(n == null ? '' : n).trim(), out = [];
  // the ENDING of a number that already has a dash before it (30-1906-01): a two-part
  // number (MTH 40-0200) or a half-typed one (30-01) has no ending to speak of
  var z = s.match(/^(.*\d-.*\d)-0+(\d+)$/);
  if (z) out.push({ num: z[1] + '-' + z[2], rule: 'zeroEnding' });
  var k = s.match(/^RK-?(\d{4})(LP|L)?$/i);
  if (k) out.push({ num: '30-' + k[1] + (k[2] ? (k[2].toUpperCase() === 'LP' ? '-1' : '-0') : ''), rule: 'railKing' });
  return out;
}
function rrNumOldSpellingTwin(row, typed) {
  if (!row || typeof row !== 'object') return false;
  var x = String(row.itemNum == null ? '' : row.itemNum).trim().toLowerCase();
  var y = String(typed == null ? '' : typed).trim();
  if (!x || !y || x === y.toLowerCase()) return false;
  var E = (typeof RR_OLD_NUMBER_ERAS !== 'undefined' && RR_OLD_NUMBER_ERAS) ? RR_OLD_NUMBER_ERAS : {};
  var era = String(row._era || '');
  // asked once per catalog row (170,000 a search): a row of a catalog on NO list leaves at
  // once, and the typed number's other spellings are worked out once, not per row (review 2026-11-25)
  var listed = false;
  for (var rule in E) { if (Array.isArray(E[rule]) && E[rule].indexOf(era) >= 0) { listed = true; break; } }
  if (!listed) return false;
  if (_rrOldSpellMemo.typed !== y) { _rrOldSpellMemo.typed = y; _rrOldSpellMemo.out = rrNumOtherSpellings(y); }
  return _rrOldSpellMemo.out.some(function (o) {
    return o.num.toLowerCase() === x && Array.isArray(E[o.rule]) && E[o.rule].indexOf(era) >= 0;
  });
}
var _rrOldSpellMemo = { typed: null, out: [] };
if (typeof window !== 'undefined') { window.rrNumOtherSpellings = rrNumOtherSpellings; window.rrNumOldSpellingTwin = rrNumOldSpellingTwin; }
function rrNumLooseTwin(row, typed) {
  var isRow = !!row && typeof row === 'object';
  var x = String(isRow ? (row.itemNum == null ? '' : row.itemNum) : (row == null ? '' : row)).trim().toLowerCase();
  var y = String(typed == null ? '' : typed).trim().toLowerCase();
  if (!x || !y || x === y) return false;
  if (/^[a-z]/.test(x) && /^[a-z]/.test(y) && rrNumDashKey(x) === rrNumDashKey(y)) return true;
  if (!isRow) return false;
  if (typeof rrNumOldSpellingTwin === 'function' && rrNumOldSpellingTwin(row, typed)) return true;   // oldnumbers: MTH 30-1906-01 → 30-1906-1, RK-2005LP → 30-2005-1
  var eras = (typeof RR_ROAD_NUMBER_ENDING_ERAS !== 'undefined' && Array.isArray(RR_ROAD_NUMBER_ENDING_ERAS)) ? RR_ROAD_NUMBER_ENDING_ERAS : [];
  if (eras.indexOf(String(row._era || '')) < 0) return false;
  var b = rrNumSuffixBase(y);
  return !!b && (x === b.toLowerCase() || (/^[a-z]/.test(x) && rrNumDashKey(x) === rrNumDashKey(b)));
}
// "Could this typed number have a dash twin at all?" — asked ONCE per search,
// so a plain 6502 never pays the per-row check (review finding 5).
function rrNumMayHaveLooseTwin(typed) {
  var y = String(typed == null ? '' : typed).trim();
  return /^[A-Za-z]+-?\d/.test(y) || !!rrNumSuffixBase(y) || (typeof rrNumOtherSpellings === 'function' && rrNumOtherSpellings(y).length > 0);   // oldnumbers
}
// The number an add SAVES once it holds a catalog row. [stated] Brad 2026-11-24
// 13:38 CT "should show the -2": a road-number ending the collector typed
// (Atlas 6502-2, found as the catalog's 6502) is HIS car's number and stays —
// two road numbers of one car stay told apart; the row link (Row ID) still
// points at 6502. Every other form takes the catalog's spelling as before
// (K-675402 → K675402, 6-31705 → 31705, 1076L → 1076-L).
function rrNumSaveAs(row, typed) {
  var rn = (row && typeof row === 'object') ? String(row.itemNum == null ? '' : row.itemNum) : '';
  var y = String(typed == null ? '' : typed).trim();
  if (!rn) return y;
  if (y && typeof rrNumCarTwin === 'function' && rrNumCarTwin(row, y)) return rrCustomRunNumber(row);   // weavercr: a custom run is saved under the number on the car — never "CUSTOM RUN"
  if (!y || !rrNumLooseTwin(row, y)) return rn;
  if (typeof rrNumOldSpellingTwin === 'function' && rrNumOldSpellingTwin(row, y)) return rn;   // oldnumbers: an old spelling is saved as the catalog writes it (30-1906-1), never as typed
  return rrNumSuffixBase(y) ? y : rn;   // the ending kept; a letters' dash (K-675402) has no ending, so takes the catalog's
}
if (typeof window !== 'undefined') { window.rrNumDashKey = rrNumDashKey; window.rrNumSuffixBase = rrNumSuffixBase; window.rrNumLooseTwin = rrNumLooseTwin; window.rrNumMayHaveLooseTwin = rrNumMayHaveLooseTwin; window.rrNumSaveAs = rrNumSaveAs; }

// ── 2026-11-24 (weavercr) — THE NUMBER ON A CAR THAT HAS NO CATALOG NUMBER ───
// [stated] Brad 19:07 CT "Yes" (PLAN_2026-11-24_WEAVER_CUSTOM_RUN_ROAD_NUMBERS).
// Customer Bob typed 311202, the number on his Weaver Norfolk Southern
// Centerflow, and got nothing: Weaver listed the car as Item Number CUSTOM RUN
// with 311202 in Variation (RR_CUSTOM_RUN, config.js). 932 of those car
// numbers are ALSO another catalog's item number (1914, 400, 8521…), so — like
// the dash twin above — this is a FALLBACK the callers ask only when nothing
// answers the number as written, and a number alone never picks a custom run
// for you: findMaster answers with one only when the catalog is NAMED (Weaver),
// and the Add list shows them as choices. The rule lives here and nowhere else
// — weaver_custom_run_tests scans for a second copy.
//   • rrCustomRunRow(row)    — a row of an RR_CUSTOM_RUN catalog whose Item
//                              Number says it has none
//   • rrCustomRunNumber(row) — the number on that car (its Variation), '' when
//                              the Variation holds no digit (166 rows hold words,
//                              56 nothing — there is no number to type)
//   • rrNumCarTwin(row, typed) — `row` IS a custom run and `typed` is the
//                              number on the car (any capitals, a leading "#" or
//                              "No." and spaces ignored). Never for a bare number.
//   • rrCustomRunRunKey(row) — which RUN a row is (the same cars made for the
//                              same order): two rows with one key are one run.
function rrCustomRunRow(row) {
  if (!row || typeof row !== 'object') return false;
  var C = (typeof RR_CUSTOM_RUN !== 'undefined' && RR_CUSTOM_RUN) || null;
  if (!C || !Array.isArray(C.eras) || C.eras.indexOf(String(row._era || '')) < 0) return false;
  return !!(C.noNumber && C.noNumber.test(String(row.itemNum == null ? '' : row.itemNum).trim()));
}
function _rrCarNumKey(n) {
  return String(n == null ? '' : n).trim().replace(/^(#\s*|no\.\s*|no\s+(?=\d))/i, '').replace(/\.+$/, '').replace(/\s+/g, '').toUpperCase();
}
function rrCustomRunNumber(row) {
  if (!rrCustomRunRow(row)) return '';
  // review finding 5: 27 cells carry extra marks — "#90111", "180733.", "26957(yellow"
  // — the number is what is left without them (the row's own Variation is untouched).
  var v = String(row.variation == null ? '' : row.variation).trim()
    .replace(/^(#\s*|no\.\s*|no\s+(?=\d))/i, '').replace(/\(.*$/, '').replace(/[.\s]+$/, '').trim();
  return /\d/.test(v) ? v : '';
}
function rrNumCarTwin(row, typed) {
  var n = rrCustomRunNumber(row);
  if (!n) return false;
  var y = _rrCarNumKey(typed);
  return !!y && /\d/.test(y) && _rrCarNumKey(n) === y;
}
function rrCustomRunRunKey(row) {
  if (!rrCustomRunRow(row)) return '';
  var t = function (v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toUpperCase(); };
  return [row._era, row._tab, row.roadName, row.description, row.yearProd, row.runBy, row.originalDesc].map(t).join('|');
}
if (typeof window !== 'undefined') { window.rrCustomRunRow = rrCustomRunRow; window.rrCustomRunNumber = rrCustomRunNumber; window.rrNumCarTwin = rrNumCarTwin; window.rrCustomRunRunKey = rrCustomRunRunKey; }

// ── 2026-12-22 (numforms) — THE OTHER WAYS THE CATALOG MAY WRITE A NUMBER ─────
// [stated] Brad 2026-12-22 18:44 ET "Let do that" → 18:46 "Yes"
// (PLAN_2026-12-22_NUMBER_FORMS_IMPORT_COMMUNITY). The 823 community items marked
// "not in the catalog" held ~64 that ARE in it, written another way: MTH 30-20403
// (the catalog's 30-20403-1), Micro-Trains 20350 (020 00 350), K-Line 648202
// (K648202), MTH RK-2005LP (30-2005-1). The Add screen's list finds most of these;
// Import a Spreadsheet's "Did you mean" and the community check (vault.js) did not.
// Three SHORT FORMS join the twins above, each only for the catalogs named in
// RR_NUM_SHORT_FORM_ERAS (config.js) — a K648202 is never a Lionel number:
//   • kPrefix       — K-Line numbers typed without their K (648202, 641-5101)
//   • mtSpaced      — a 5-digit Micro-Trains number (20350 = 020 00 350)
//   • versionEnding — an MTH number typed without its one-digit ending
//                     (30-20403 = 30-20403-1; -0 / -1 / -3 are versions of ONE item)
// Like every twin it is a FALLBACK: callers ask only when nothing answers to the
// number as written, and it OFFERS — the collector chooses (RR_ADD_TYPED).
//   • rrNumShortForms(typed)        — [{ num, rule }] for kPrefix / mtSpaced
//   • rrNumShortFormTwin(row, typed)— the rule name when the catalog ROW is the
//                                     typed number in one of the short forms, else ''
//   • rrNumFormIndex(nums)          — the lookups the next one needs, built once
//                                     from every catalog number (any iterable)
//   • rrNumFormRows(typed, rowsOf, idx) — [{ row, rule }]: the catalog rows that are
//                                     the typed number written ANOTHER way. rule is
//                                     'zero' (01511 = 1511), 'dash' (K-675402 = K675402),
//                                     'roadEnding' (Atlas 6502-2 = 6502), 'oldSpelling'
//                                     (MTH RK-2005LP = 30-2005-1) or a short-form rule.
//                                     rowsOf(num) gives the rows stored under a number
//                                     as written.
//   • rrNumFormFits(maker, row, rule) — may this answer count for an item whose maker
//                                     is `maker`? 'zero' and 'dash' are spellings any
//                                     catalog uses, so they pass unless the makers
//                                     disagree (as an exact match would). Every other
//                                     rule belongs to ONE maker's catalog, so it counts
//                                     only when the maker is NAMED and is that maker —
//                                     never a blank, "Other", "Unknown" or "Premier".
// The rule lives here and nowhere else — numforms_tests scans for a second copy.
function rrNumShortForms(typed) {
  var s = String(typed == null ? '' : typed).trim(), out = [];
  if (/^\d[\d-]*\d$/.test(s) && s.length >= 4) { out.push({ num: 'K' + s, rule: 'kPrefix' }); out.push({ num: 'K-' + s, rule: 'kPrefix' }); }
  if (/^\d{5}$/.test(s)) {
    out.push({ num: '0' + s.slice(0, 2) + ' 00 ' + s.slice(2), rule: 'mtSpaced' });
    out.push({ num: '0' + s.slice(0, 2) + '00' + s.slice(2), rule: 'mtSpaced' });
  }
  return out;
}
function _rrNumShortEras(rule) {
  var E = (typeof RR_NUM_SHORT_FORM_ERAS !== 'undefined' && RR_NUM_SHORT_FORM_ERAS) ? RR_NUM_SHORT_FORM_ERAS : {};
  return Array.isArray(E[rule]) ? E[rule] : [];
}
function rrNumShortFormTwin(row, typed) {
  if (!row || typeof row !== 'object') return '';
  var x = String(row.itemNum == null ? '' : row.itemNum).trim().toUpperCase();
  var y = String(typed == null ? '' : typed).trim();
  if (!x || !y || x === y.toUpperCase()) return '';
  var era = String(row._era || '');
  var hit = '';
  rrNumShortForms(y).forEach(function (f) {
    if (!hit && f.num.toUpperCase() === x && _rrNumShortEras(f.rule).indexOf(era) >= 0) hit = f.rule;
  });
  if (hit) return hit;
  // an MTH ending: ONE digit after the typed number, which itself already has its dash (30-20403)
  var m = x.match(/^(.*\d)-(\d)$/);
  if (m && /^[A-Z0-9]+-\d+$/.test(y.toUpperCase()) && m[1] === y.toUpperCase() && _rrNumShortEras('versionEnding').indexOf(era) >= 0) return 'versionEnding';
  return '';
}
function rrNumFormIndex(nums) {
  var idx = { byZero: new Map(), byDash: new Map(), byBase: new Map() };
  var put = function (map, k, n) { if (!k) return; var b = map.get(k); if (!b) { b = []; map.set(k, b); } if (b.indexOf(n) < 0) b.push(n); };
  var each = function (n) {
    n = String(n == null ? '' : n).trim(); if (!n) return;
    var u = n.toUpperCase();
    var z = rrNumZeroKey(u); if (z !== u) put(idx.byZero, z, n);
    var d = rrNumDashKey(u); if (d !== u) put(idx.byDash, d, n);
    var e = u.match(/^(.*\d)-(\d)$/); if (e) put(idx.byBase, e[1], n);
  };
  // a Map gives (rows, number), a Set (number, number), an array (number, position)
  if (nums && typeof nums.forEach === 'function') nums.forEach(function (v, k) { each(typeof k === 'string' ? k : v); });
  return idx;
}
function rrNumFormRows(typed, rowsOf, idx) {
  var y = String(typed == null ? '' : typed).trim();
  if (!y || typeof rowsOf !== 'function') return [];
  var U = y.toUpperCase(), out = [], seen = [];
  var cand = {};
  var want = function (n) { if (n) cand[String(n)] = 1; };
  rrNumShortForms(y).forEach(function (f) { want(f.num); });
  if (typeof rrNumOtherSpellings === 'function') rrNumOtherSpellings(y).forEach(function (o) { want(o.num); });
  want(rrNumSuffixBase(y));                     // Atlas 6502-2 → 6502 (rrNumLooseTwin decides)
  want(rrNumDashKey(y));                        // K-675402 → K675402
  if (rrNumZeroKey(y) !== y) want(rrNumZeroKey(y));   // 01511 → 1511 (the Office dropped the zeros)
  if (idx) {
    [idx.byZero.get(rrNumZeroKey(U)), idx.byDash.get(rrNumDashKey(U)), idx.byBase.get(U)].forEach(function (list) { (list || []).forEach(want); });
  }
  Object.keys(cand).forEach(function (n) {
    (rowsOf(n) || []).forEach(function (row) {
      if (!row || seen.indexOf(row) >= 0) return;
      var rule = '', x = String(row.itemNum == null ? '' : row.itemNum).trim().toLowerCase(), yl = U.toLowerCase();
      if (rrNumZeroTwin(row.itemNum, y)) rule = 'zero';
      else if (x !== yl && /^[a-z]/.test(x) && /^[a-z]/.test(yl) && rrNumDashKey(x) === rrNumDashKey(yl)) rule = 'dash';
      else if (typeof rrNumOldSpellingTwin === 'function' && rrNumOldSpellingTwin(row, y)) rule = 'oldSpelling';
      else if (rrNumLooseTwin(row, y)) rule = 'roadEnding';
      else rule = rrNumShortFormTwin(row, y);
      if (!rule) return;
      seen.push(row); out.push({ row: row, rule: rule });
    });
  });
  return out;
}
var RR_NUM_ANY_MAKER_FORMS = ['zero', 'dash'];
function rrNumFormFits(maker, row, rule) {
  if (!row || typeof row !== 'object') return false;
  var E = (typeof ERAS !== 'undefined' && ERAS) ? ERAS : {};
  var era = E[row._era] || {};
  var rowMaker = String(era.manufacturer || row.manufacturer || '').trim();
  var m = String(maker == null ? '' : maker).trim();
  if (RR_NUM_ANY_MAKER_FORMS.indexOf(rule) >= 0) return !m || rrMakerSame(m, rowMaker);
  var km = m ? rrMakerKey(m) : '';
  return !!km && km === rrMakerKey(rowMaker);
}
if (typeof window !== 'undefined') { window.rrNumShortForms = rrNumShortForms; window.rrNumShortFormTwin = rrNumShortFormTwin; window.rrNumFormIndex = rrNumFormIndex; window.rrNumFormRows = rrNumFormRows; window.rrNumFormFits = rrNumFormFits; }

// ── v0.9.1901 — THE catalog number order (Brad: "i should be seeing 004
// first, then 4, before i see 1008") ───────────────────────────────────────
// The Master Catalog sorted by number ONLY in Era All + Maker Any; every
// narrower view showed rows in the order the tabs loaded (all of Postwar,
// then Pre-War), and the one sort it had stripped dashes ("6-8359" became
// 68359). This is the one order, by the number's VALUE:
//   004 and 4 together (more leading zeros first: 004, 04, 4), then what
//   follows the digits (8 < 8E, 1008 < 1008-50), a letter prefix after the
//   plain number (6454 < X6454 — one letter only, Lionel's X/L/B/D),
//   Lionel's 6-/7- product line read as the number after it (6-8359 sits
//   with 8359). Anything that does not START with a number (OC1/2, CO-1,
//   BB-billboards-001, ZW) comes after every number, in natural A-Z order.
// [stated] Brad 2026-10-08: Pre-War and Postwar MIX by number — "a user can
// use era if they want to get rid of one or the other". Rows with the SAME
// number keep their loaded order (Array.prototype.sort is stable), so one
// tab's variations stay together and in sheet order.
function rrCatalogNumberKey(n) {
  var raw = String(n == null ? '' : n).trim().toUpperCase();
  // natural-order text: every digit run padded, so a plain < compares 2 < 10
  // (Intl's numeric compare was 6x slower on 165,000 rows)
  var nat = function (t) { return t.replace(/\d+/g, function (d) { return ('0000000000' + d).slice(-10); }); };
  var s = raw.replace(/^[67]-(?=\d{4,5}\b)/, '');
  var m = s.match(/^([A-Z]?)(\d+)(.*)$/);   // at most ONE letter before the digits (X6454, L430)
  if (!m) return { has: 0, val: 0, zeros: 0, pre: '', line: 0, rest: nat(raw), raw: raw };
  var digits = m[2], z = (digits.match(/^0+/) || [''])[0].length;
  if (z === digits.length) z = digits.length - 1;   // "0" itself is not a leading zero
  return { has: 1, val: parseInt(digits, 10), zeros: z, pre: m[1], line: s === raw ? 0 : 1, rest: nat(m[3]), raw: raw };
}
function rrCompareCatalogKeys(ka, kb) {
  if (ka.has !== kb.has) return kb.has - ka.has;
  if (ka.has) {
    if (ka.val !== kb.val) return ka.val - kb.val;
    if (ka.zeros !== kb.zeros) return kb.zeros - ka.zeros;
    if (ka.pre !== kb.pre) return ka.pre === '' ? -1 : kb.pre === '' ? 1 : (ka.pre < kb.pre ? -1 : 1);
    if (ka.line !== kb.line) return ka.line - kb.line;   // 8359 before 6-8359, as 6454 before X6454
  }
  if (ka.rest !== kb.rest) return ka.rest === '' ? -1 : kb.rest === '' ? 1 : (ka.rest < kb.rest ? -1 : 1);
  return ka.raw === kb.raw ? 0 : (ka.raw < kb.raw ? -1 : 1);
}
function rrCompareCatalogNumbers(a, b) { return rrCompareCatalogKeys(rrCatalogNumberKey(a), rrCatalogNumberKey(b)); }

// ── v0.9.1839 — the ONE eBay number rule ─────────────────────────────────────
// Brad, v0.9.741: sellers type "lionel 2245", not "2245-P" — so an eBay search
// drops the powered / dummy / B-unit suffix and the companion rows search the
// set's real number. That rule lived in research.js alone; the want list's
// Search eBay and the wizard's eBay Sold Listings sent "2245-P" as written and
// missed every listing the research card found. Three eBay builders, one rule,
// here. Only a NUMERIC catalog number (starts with a digit) is touched: a
// manual entry's "CA-SO8912" stays as typed. Dashed variations (6464-100) are
// not suffixes and stay too — baseItemNum only knows P / D / T / C.
var _RR_EBAY_NUMERIC = /^[0-9][0-9A-Za-z.\/-]{0,14}$/;
function rrEbayIsNumeric(num) { return _RR_EBAY_NUMERIC.test(String(num || '').trim()); }
function rrEbayNumber(num) {
  var n = String(num || '').trim();
  if (rrEbayIsNumeric(n)) { try { n = baseItemNum(n) || n; } catch (e) {} }
  return n;
}
if (typeof window !== 'undefined') { window.rrEbayNumber = rrEbayNumber; window.rrEbayIsNumeric = rrEbayIsNumeric; }

// ══ v0.9.1372 — dashed catalogue families, answered in ONE place ══════════
// Brad's green giraffe car: he typed 3376, the catalogue HAS a 3376, so the
// lookup stopped there and never mentioned 3376-160 — which is the green one
// he was actually holding. He nearly recorded a blue car.
//
// And his 6436-110: there is no plain 6436 at all, so the Photo Inbox
// announced "6436 isn't in the catalog" while fourteen real rows sat there.
//
// Same fact, two surfaces. v0.9.1371 fixed the inbox with a private copy of
// this finder; that copy is GONE and both callers come here now. This project
// has produced eight bugs from one fact answered in two places, and a second
// family-finder would have been the ninth.
//
// rrDashedKin answers ONLY "does the catalogue know this number as a family?"
// It never picks one. Choosing among five would be the number-only
// first-find shape wearing a new hat, and a wrong catalogue identity is far
// worse than an extra question. Callers offer; the human decides.
//
// Matches on the RAW number, requiring the character after the prefix to BE
// the dash. Normalising first would make 6436 a prefix of a bare 64360 — a
// different car, not a relative.
function rrDashedKin(num) {
  var n = String(num == null ? '' : num).trim();
  var out = [], seen = {};
  if (!n) return out;
  var bare = n.indexOf('-') < 0 && n.indexOf('–') < 0;
  try {
    // v0.9.2053 (Mike's MTH audit): the loaded catalogue AND the full-catalogue
    // index. An MTH row is in the full index while the phone is on Lionel, and
    // the family finder used to look only at the loaded era — so "20-20169"
    // found nothing and the add became a hand-made entry.
    var rows = (typeof state !== 'undefined' && state && state.masterData) || [];
    try {
      var _allIdx = (typeof state !== 'undefined' && state && state.masterByItemAll) || null;
      if (_allIdx && typeof _allIdx.forEach === 'function') {
        var _more = [];
        _allIdx.forEach(function (bucket) { if (bucket && bucket.length) for (var b = 0; b < bucket.length; b++) _more.push(bucket[b]); });
        if (_more.length) rows = rows.concat(_more);
      }
    } catch (eAll) {}
    var hasExact = false;
    for (var x = 0; x < rows.length; x++) {
      if (rows[x] && String(rows[x].itemNum || '').replace(/\s+/g, '') === n) { hasExact = true; break; }
    }
    // v0.9.1885 — 6014 -> X6014 : THE LETTER STAMPED ON THE CAR. Brad's Baby
    // Ruth boxcar (2026-10-05) is lettered X6014; the reader offered 6014
    // (Chun King, Frisco, Wix Filters) and the "pick the one you have" list
    // never mentioned X6014, because a plain 6014 EXISTS, so the v1730 bridge
    // in findMaster (which only ever fills a blank) was never consulted.
    //
    // A letter before the same digits is a relative the way a dash after them
    // is — WHEN THE SAME CATALOGUE spells the number both ways. Measured on
    // the whole master (2026-10-05): Lionel's stamp letter is X and only X
    // (X237, X628, X2954, X6014, X9259 … beside their plain numbers); every
    // other single letter is another maker's product code — Weaver's U1001,
    // K-Line's K102, USA Trains' R12000, the L-series lamps — and 1,011 of
    // Weaver's alone sit on digits Lionel also uses. So the letter counts
    // only in a catalogue (era) that also holds the plain number; no list of
    // letters, no reach across makers. One letter, the digits exactly: 601
    // never reaches X6014, nor 6014 X60140.
    var plainEras = {}, anyPlain = false;
    if (bare && /^\d+$/.test(n)) {
      for (var p = 0; p < rows.length; p++) {
        var rp = rows[p];
        if (rp && String(rp.itemNum || '').replace(/\s+/g, '') === n) { plainEras[String(rp._era || '')] = 1; anyPlain = true; }
      }
    }
    // v0.9.2053 — MTH writes its numbers NN-NNNNN(-N). A reader that lost the
    // dashes gives 2020169; with no row of its own, its MTH spelling's family
    // is offered (never chosen — the human picks, as everywhere here).
    var mthForm = (bare && !hasExact && /^\d{7}$/.test(n)) ? n.slice(0, 2) + '-' + n.slice(2) : '';
    // v0.9.2053 — the PARENT of a dashed number is what comes before its LAST
    // dash (20-20169-3 -> 20-20169; 3376-160 -> 3376, unchanged). An MTH-shaped
    // NN-NNNNN has no parent: "20" is MTH's category code, and it used to point
    // at an unrelated catalogue's No. 20.
    var lastCut = bare ? -1 : Math.max(n.lastIndexOf('-'), n.lastIndexOf('–'));
    var parent = (lastCut > 0 && !/^\d{2}-\d{4,5}$/.test(n)) ? n.slice(0, lastCut) : '';
    var push = function (raw) { seen[String(raw)] = 1; out.push(String(raw)); };
    for (var i = 0; i < rows.length; i++) {
      var raw = rows[i] && rows[i].itemNum;
      if (!raw) continue;
      var s = String(raw).replace(/\s+/g, '');
      if (s === n || seen[String(raw)]) continue;
      if (bare) {
        // 3376 -> 3376-160 : the relatives that hide behind a plain number
        if (s.length > n.length && s.slice(0, n.length) === n) {
          var c = s.charAt(n.length);
          if (c === '-' || c === '–') push(raw);
        }
        else if (anyPlain && s.length === n.length + 1 && s.slice(1) === n && /^[A-Za-z]$/.test(s.charAt(0))
                 && plainEras[String(rows[i]._era || '')]) {
          push(raw);
        }
        // 2020169 -> 20-20169 and its family (MTH, dashes lost)
        else if (mthForm && (s === mthForm || (s.length > mthForm.length && s.slice(0, mthForm.length) === mthForm && s.charAt(mthForm.length) === '-'))) {
          push(raw);
        }
      } else {
        // 3376-160 -> 3376 : the reverse, so a dashed number names its parent.
        // Deliberately the PARENT only, not every cousin — someone who typed
        // the specific number has already been specific.
        if (parent && s === parent) { push(raw); continue; }
        // v0.9.2053: 20-20169 -> 20-20169-1 / -2 / -3. A dashed number with NO
        // row of its own is a family name, exactly like a plain 3376 — offer
        // its children. (One that has a row of its own was specific already.)
        if (!hasExact && s.length > n.length && s.slice(0, n.length) === n) {
          var c2 = s.charAt(n.length);
          if (c2 === '-' || c2 === '–') push(raw);
        }
      }
    }
  } catch (e) {}
  return out;
}
if (typeof window !== 'undefined') window.rrDashedKin = rrDashedKin;

// The words that tell one relative from another. "3376-160" on its own means
// nothing to a person holding a green car; "unpainted green molded shell with
// yellow heat stamped lettering" is the whole answer. Built from the master's
// own text so it can never drift out of step with the catalogue — nothing
// here is hand-written per item.
// The first catalogue row for a number. ONE lookup, so the blurb and anything
// ranking these rows agree about which row they are describing.
function rrKinRow(num) {
  try {
    var rows = (typeof state !== 'undefined' && state && state.masterData) || [];
    for (var i = 0; i < rows.length; i++) {
      if (rows[i] && String(rows[i].itemNum) === String(num)) return rows[i];
    }
  } catch (e) {}
  return null;
}
if (typeof window !== 'undefined') window.rrKinRow = rrKinRow;

function rrKinBlurb(num, maxLen) {
  var lim = maxLen || 90;
  try {
    var hit = rrKinRow(num);
    if (!hit) return '';
    // First line of the variation text is the distinguishing sentence; fall
    // back to the catalogue description for a row with no variations.
    //
    // v0.9.1372 — "no variation" is the master's way of saying a row HAS no
    // variations. Printed as a description it is worse than nothing: 3376-118
    // showed "no variation" where its real answer is "Packet — For the
    // Giraffe Cars", and it sat ABOVE the green car Brad was looking for.
    // Treat it as empty and fall through.
    var t = String(hit.varDesc || '').split('\n')[0].trim();
    if (/^no variations?$/i.test(t)) t = '';
    if (!t) t = [hit.roadName, hit.description].filter(Boolean).join(' — ');
    if (!t) t = String(hit.itemType || '');
    t = t.trim();
    return t.length > lim ? t.slice(0, lim - 1).trim() + '…' : t;
  } catch (e) { return ''; }
}
if (typeof window !== 'undefined') window.rrKinBlurb = rrKinBlurb;
// Bug 14 (Session 154): track IDs handed out this session but not yet
// committed to state — e.g. an item's ID assigned moments before its box's —
// so back-to-back saves don't collide on the same Inventory ID.
var _issuedInvIds = {};
function nextInventoryId() {
  let max = 0;
  const _scanMax = (obj) => {
    Object.values(obj || {}).forEach(rec => {
      const id = parseInt(rec.inventoryId);
      if (!isNaN(id) && id > max) max = id;
    });
  };
  _scanMax(state.personalData);
  _scanMax(state.isData);
  _scanMax(state.scienceData);
  _scanMax(state.constructionData);
  _scanMax(state.mySetsData);
  // Audit NEW #8 fix: also scan for-sale/upgrade/want data so we don't
  // re-issue an inventoryId that's already in use in another list.
  _scanMax(state.forSaleData);
  _scanMax(state.upgradeData);
  _scanMax(state.wantData);
  Object.keys(_issuedInvIds).forEach(function(k){ var n=parseInt(k); if(!isNaN(n)&&n>max) max=n; });
  // Persistent high-water-mark (inv-id hardening, v0.9.634): never re-issue an ID
  // at or below the highest ever handed out — protects against a stale/partial
  // in-memory snapshot that would otherwise reuse a number (caused 1931290 to
  // collide with 8359 at inventoryId 97).
  // v0.9.2058 (TRR Pro release 4): the watermark is kept PER COLLECTION —
  // rrInvHwmKey() is lv_inv_hwm for the home collection, exactly as before.
  var _hwmKey = _rrInvHwmKeyNow();
  try { var _hwm = parseInt(localStorage.getItem(_hwmKey)); if (!isNaN(_hwm) && _hwm > max) max = _hwm; } catch (e) {}
  var next = String(max + 1);
  _issuedInvIds[next] = true;
  try { localStorage.setItem(_hwmKey, next); } catch (e) {}
  // …and a number handed out here is checked against the SHEET before and
  // after its row is written (collections.js rrInvGuardBefore / After), so two
  // phones on one account can no longer give two items the same number.
  try { if (typeof rrNoteMinted === 'function') rrNoteMinted(next); } catch (e) {}
  return next;
}
function _rrInvHwmKeyNow() { return (typeof rrInvHwmKey === 'function') ? rrInvHwmKey() : 'lv_inv_hwm'; }
// A switch of collection starts a fresh "handed out this session" list: the
// switch waited for every save, so nothing in it is still on its way.
function rrResetIssuedInvIds() { _issuedInvIds = {}; }
if (typeof window !== 'undefined') window.rrResetIssuedInvIds = rrResetIssuedInvIds;
// Raise the persistent inventory-ID watermark from all loaded lists. Monotonic —
// only ever increases. Called after personal data loads so the watermark knows
// the true global max even when only part of the collection is in memory.
function _seedInvHwm() {
  try {
    var _hk = _rrInvHwmKeyNow();
    var max = parseInt(localStorage.getItem(_hk)); if (isNaN(max)) max = 0;
    var scan = function (obj) { Object.values(obj || {}).forEach(function (r) { var id = parseInt(r && r.inventoryId); if (!isNaN(id) && id > max) max = id; }); };
    // v0.9.2077: a moved row's number (transferredData) is never handed out again.
    scan(state.personalData); scan(state.transferredData); scan(state.isData); scan(state.scienceData); scan(state.constructionData); scan(state.mySetsData); scan(state.forSaleData); scan(state.upgradeData); scan(state.wantData);
    localStorage.setItem(_hk, String(max));
  } catch (e) {}
}
if (typeof window !== 'undefined') window._seedInvHwm = _seedInvHwm;
// Look up known box variations from master data for a given item number
function getBoxVariations(itemNum) {
  if (!itemNum || !state.masterData) return [];
  var num = (itemNum || '').replace(/-(P|T|BOX|MBOX)$/i, '');
  // Perf 2026-04-14: memoize by itemNum — called repeatedly during wizard
  // renders and used to re-scan 18K master rows each time.
  var cacheKey = num + '|' + itemNum;
  if (state._boxVarCache && state._boxVarCache.has(cacheKey)) {
    return state._boxVarCache.get(cacheKey);
  }
  var boxes = state.masterData.filter(function(m) {
    // Session 132: read tab name from config so renames don't break this check
    var _boxesTab = (typeof ERA_TABS !== 'undefined' && ERA_TABS.pw && ERA_TABS.pw.boxes) || 'Lionel PW - Boxes';
    return m._tab === _boxesTab && (m.itemNum === num || m.itemNum === itemNum || baseItemNum(m.itemNum) === baseItemNum(num));
  });
  if (state._boxVarCache) state._boxVarCache.set(cacheKey, boxes);
  return boxes;
}
function _buildGroupBoxRow(unitNum, boxCond, boxPhotoLink, groupId, datePurchased, leadItemNum, boxVariation, boxVariationDesc, era) {
  var noteText = 'Box for ' + unitNum;
  if (boxVariationDesc) noteText += ' — ' + boxVariationDesc;
  // Session 156: uses buildPersonalRow so the field map is schema-agnostic.
  // -BOX items skip master description auto-populate by design (Brad's call).
  return buildPersonalRow({
    itemNum:      unitNum + '-BOX',
    variation:    boxVariation || '',
    condition:    boxCond || '',
    boxCond:      boxCond || '',
    hasBox:       'Yes',
    photoBox:     boxPhotoLink || '',
    notes:        noteText,
    datePurchased: datePurchased || '',
    matchedTo:    unitNum,
    inventoryId:  nextInventoryId(),
    groupId:      groupId,
    era:          era || undefined,   // v0.9.2026: the item's era (its maker follows in buildPersonalRow)
  });
}
function genSetId(baseNum) {
  return 'SET-' + baseNum + '-' + Date.now();
}

// ── STATE ───────────────────────────────────────────────────────
// ── Cached preference values (read once at startup, updated on change) ──
var _prefLocEnabled = _prefGet('lv_location_enabled', '') === 'true';   // v0.9.1825: through the one reader

var state = {
  user: null,
  masterSheetId: null,
  ephemeraData: {},   // keyed by tab name → { rowKey: record }
  userDefinedTabs: [], // array of { id, label } for user-created custom tabs
  isError: false,
  personalSheetId: null,
  masterData: [],      // all rows from master sheet
  personalData: {},    // Phase 3 — keyed by inventoryId -> personal row (owned items)
  transferredData: {}, // v0.9.2077 — rows moved to another collection (never shown; an old label forwards)
  soldData: {},        // keyed by "itemNum|variation" -> sold row
  forSaleData: {},     // Phase 3 — keyed by inventoryId -> for sale row
  wantData: {},
  upgradeData: {},     // Phase 3 — keyed by inventoryId -> upgrade list row
  isData: {},             // keyed by row# -> instruction sheet data
  scienceData: {},        // keyed by row# -> science set personal data
  constructionData: {},   // keyed by row# -> construction set personal data
  partnerMap: {},      // Audit L4: built by buildPartnerMap from companions + sets
  setData: [],         // all rows from Master Set list (read-only reference)
  mySetsData: {},      // Phase 3 — keyed by inventoryId -> owned set record from personal My Sets tab
  companionData: [],   // all rows from Companions tab (engine/tender/B-unit relationships)
  catalogRefData: [],  // all rows from master Catalogs tab (reference list for paper item wizard)
  isRefData: [],       // all rows from master Instruction Sheets tab (reference list for IS wizard)
  filteredData: [],
  currentPage: 1,
  pageSize: (parseInt(_prefGet('lv_page_size', ''), 10) || 50),   // v0.9.1825: through the one reader
  filters: { owned: false, unowned: false, boxed: false, wantList: false, type: '', road: '', search: '', quickEntry: '' },
  currentItem: null,
};

// ── Auth (beta gate, OAuth, sign-in/out, tokens) moved to app-auth.js (Session 110, Round 2 Chunk 11) ──
// ── UI builders, onboarding, sheet init + user-defined tabs moved to app-setup.js (Session 111, Round 2 Chunk 12) ──

// ── Data patches + loadAllData orchestrator moved to app-data.js (Session 111, Round 2 Chunk 13) ──

// ── Master sheet tab name config (era-aware — single source of truth) ────
// SHEET_TABS contents are swapped when the user changes era.
var SHEET_TABS = {};

// ── Session 142 (Tier 4.23) ── Smart default era for new users ──
// If the user has saved lv_era, use that (returning user). Otherwise pick
// the most-likely flagship era based on their Mfr + Scale prefs from
// Sessions 136-138. Falls back to 'all' if prefs unknown (truly brand
// new user before they've gone through onboarding).
function _smartDefaultEra() {
  // Step 3b: chip state is the source of truth for initial era. If any of
  // mfr/scale/era is 'any', we use the 'all' meta-era so the cross-era loader
  // pulls everything. Specific era chip wins otherwise.
  try {
    var rawCh = localStorage.getItem('lv_browse_filter_state');
    if (rawCh) {
      // S151: chip era is now a time period — always means cross-era load.
      // Any chip state with valid mfr/scale/era/section -> 'all' meta-era.
      return 'all';
    }
  } catch(e) {}
  try {
    var saved = localStorage.getItem('lv_era');
    // Session 154: only honor the saved era if it's still a valid ERAS key.
    if (saved && typeof ERAS !== 'undefined' && ERAS[saved]) return saved;
    // v0.9.1909: a member who has saved LINES (What I collect) starts in the
    // all-lines view; it loads only the lines they collect (plus what they own).
    if (localStorage.getItem('lv_collect_lines')) return 'all';
    var rawM = _prefGet('lv_collect_mfrs', null);   // v0.9.1825: through the one reader
    var rawS = _prefGet('lv_collect_scales', null);
    var mfrs = [], scales = [];
    try { if (rawM) mfrs = JSON.parse(rawM); } catch (e) { mfrs = []; }
    try { if (rawS) scales = JSON.parse(rawS); } catch (e) { scales = []; }
    if (!Array.isArray(mfrs)   || !mfrs.length)   return 'all';  // first-time-ever default
    if (!Array.isArray(scales) || !scales.length) return 'all';
    var hasMfr   = function(m) { return mfrs.indexOf(m) >= 0; };
    var hasScale = function(s) { return scales.indexOf(s) >= 0; };
    // Priority order — Lionel collectors are most common, Postwar is flagship
    if (hasMfr('lionel') && hasScale('o'))        return 'pw';
    if (hasMfr('lionel') && hasScale('ho'))       return 'mod_ho';
    if (hasMfr('lionel') && hasScale('s'))        return 'mod_s';
    if (hasMfr('lionel') && hasScale('standard')) return 'prewar';
    if (hasMfr('atlas')  && hasScale('o'))        return 'atlas';
    if (hasMfr('mth')    && hasScale('o'))        return 'mth_o';
    if (hasMfr('mth')    && hasScale('ho'))       return 'mth_ho';
    if (hasMfr('mth')    && hasScale('s'))        return 'mth_s';
    if (hasMfr('mth')    && hasScale('g'))        return 'mth_g';
    if (hasMfr('mth')    && hasScale('standard')) return 'mth_tinplate';
  } catch(e) {}
  return 'all';
}
var _currentEra = _smartDefaultEra();
// Migration: 'mod' era was merged into 'mpc' (MPC/Modern combined)
if (_currentEra === 'mod') { _currentEra = 'mpc'; try { localStorage.setItem('lv_era', 'mpc'); } catch(e) {} }
// Session 154: self-heal orphaned era keys. If the saved era is no longer a
// valid ERAS key (e.g. a manufacturer era that was removed), fall back to the
// 'all' meta-era — otherwise the browse chip filter silently never applies.
if (typeof ERAS === 'undefined' || !ERAS[_currentEra]) {
  _currentEra = 'all'; try { localStorage.setItem('lv_era', 'all'); } catch(e) {}
}
function _applyEraTabs(era) {
  Object.keys(SHEET_TABS).forEach(function(k) { delete SHEET_TABS[k]; });
  // 'all' is a meta-era — fall back to the most data-rich real era
  // (pw) for SHEET_TABS so any code that reads SHEET_TABS during a
  // multi-era load gets sensible defaults. Real era loads still
  // re-apply per-era tabs as they iterate.
  var realEra = (era === 'all') ? 'pw' : era;
  Object.assign(SHEET_TABS, ERA_TABS[realEra] || ERA_TABS.pw);
}
_applyEraTabs(_currentEra);
// Dynamic: returns only master-inventory tabs that exist for the current era
function _getMasterTabs() {
  return MASTER_TAB_KEYS.filter(function(k) { return !!SHEET_TABS[k]; })
    .map(function(k) { return SHEET_TABS[k]; });
}

// ── IndexedDB cache helper (for large data that exceeds localStorage quota) ──
var _idbReady = null;
function _openIDB() {
  if (_idbReady) return _idbReady;
  _idbReady = new Promise(function(resolve, reject) {
    var req = indexedDB.open('RailRosterCache', 1);
    req.onupgradeneeded = function() { req.result.createObjectStore('cache'); };
    req.onsuccess = function() { resolve(req.result); };
    req.onerror = function() { reject(req.error); };
  });
  return _idbReady;
}
function idbGet(key) {
  return _openIDB().then(function(db) {
    return new Promise(function(resolve) {
      var tx = db.transaction('cache', 'readonly');
      var req = tx.objectStore('cache').get(key);
      req.onsuccess = function() { resolve(req.result); };
      req.onerror = function() { resolve(null); };
    });
  }).catch(function() { return null; });
}
function idbSet(key, value) {
  return _openIDB().then(function(db) {
    return new Promise(function(resolve) {
      var tx = db.transaction('cache', 'readwrite');
      tx.objectStore('cache').put(value, key);
      tx.oncomplete = function() { resolve(); };
      tx.onerror = function() { resolve(); };
    });
  }).catch(function() {});
}
function idbRemove(key) {
  return _openIDB().then(function(db) {
    return new Promise(function(resolve) {
      var tx = db.transaction('cache', 'readwrite');
      tx.objectStore('cache').delete(key);
      tx.oncomplete = function() { resolve(); };
      tx.onerror = function() { resolve(); };
    });
  }).catch(function() {});
}

// ══════════════════════════════════════════════════════════════════════
// "WHAT I COLLECT" PREFERENCES — eras, scales, manufacturers
// v0.9.1159: A NEW OPTION MUST DEFAULT TO ON.
//
// All three preferences store the ENABLED ids — an allow-list. That works
// until the app gains a new option, at which point the new id is absent from
// every list ever saved, `_isXEnabled()` answers false, and the new maker /
// scale / era is HIDDEN from everyone who has ever opened the preference
// screen. Nothing distinguishes "the user switched this off" from "this did
// not exist when they saved".
//
// It had already happened. K-Line, Williams and Marx have had eras, master
// tabs and catalog rows since 2026-07-28; Brad's saved list held the nine
// manufacturers that existed before them, so adding the three to the picker
// would have shown him no K-Line items whatsoever. That is the bug this fixes,
// and it is a fix for the mechanism rather than for those three names.
//
// The mechanism: remember WHICH OPTIONS EXISTED at save time (the roster).
// Anything not on that roster is new, so it is on. Explicit opt-outs — ids
// that existed and were left out — are preserved exactly.
//
// A saved list from before the roster existed falls back to
// WHAT_I_COLLECT.PREF_BASELINE, a historical snapshot of the option sets at
// v0.9.1158. Where no baseline is given, the roster becomes the CURRENT id
// set, meaning "nothing is new" — the safe direction, since it can only leave
// behaviour unchanged.
// ══════════════════════════════════════════════════════════════════════
function _prefEnabled(savedKey, rosterKey, allIds, baselineIds) {
  allIds = allIds || [];
  var saved = null;
  try {
    var raw = _prefGet(savedKey, null);   // v0.9.1825: through the one reader (heals an unstamped value)
    if (raw) { var a = JSON.parse(raw); if (Array.isArray(a) && a.length) saved = a; }
  } catch (e) {}
  if (!saved) return allIds.slice();          // never chosen: everything on
  var roster = null;
  try {
    var r = JSON.parse(_prefGet(rosterKey, null) || 'null');
    if (Array.isArray(r) && r.length) roster = r;
  } catch (e2) {}
  if (!roster) roster = (baselineIds && baselineIds.length) ? baselineIds : allIds;
  var out = saved.slice();
  for (var i = 0; i < allIds.length; i++) {
    if (roster.indexOf(allIds[i]) < 0 && out.indexOf(allIds[i]) < 0) out.push(allIds[i]);
  }
  return out;
}
// Written on every save, so the NEXT new option is measured against what the
// user was actually shown this time.
function _prefSaveRoster(rosterKey, allIds) {
  // v0.9.1793: through _prefSet, so the roster rides the account with the
  // value it explains. A synced value beside a device-local roster can
  // disagree on a second device, and the roster is what decides whether a
  // stored choice is still trustworthy.
  try { _prefSet(rosterKey, JSON.stringify(allIds || [])); } catch (e) {}
}
function _prefBaseline(which) {
  try {
    if (typeof WHAT_I_COLLECT !== 'undefined' && WHAT_I_COLLECT.PREF_BASELINE) {
      return WHAT_I_COLLECT.PREF_BASELINE[which] || null;
    }
  } catch (e) {}
  return null;
}

// ══ v0.9.1909 — WHAT I COLLECT IS ONE CHOICE: THE LINES A MEMBER TICKS ══════
// Brad, 2026-10-09, after the "What do you collect" screen turned on 38 lines
// for someone who ticked only Bachmann On30: one choice, everywhere.
//
// Before: THREE independent filters — a time period (Pre-War / Postwar /
// Modern), a manufacturer list and a scale list — and a line was shown when
// all three said yes. The setup screen asked about LINES ("Bachmann On30")
// but stored only their PERIOD ("Modern"), with makers and scales left on
// "everything", so every modern line came on. Preferences edited the three
// filters directly, so the two screens could never agree about what was
// ticked.
//
// Now the stored answer IS the list of lines (era keys), lv_collect_lines,
// read and written here and nowhere else:
//   rrCollectLineIds()      every line a member can pick (one list for the
//                           picker AND the filter — lookup-only catalogs out)
//   rrCollectedLines()      the lines this member collects
//   rrSetCollectedLines(a)  save them (through _prefSet, so they ride the
//                           account like every other preference)
//   _isEraEnabled(era)      is this line collected?  (the one filter)
// The period / maker / scale questions the rest of the app asks
// (_isPeriodEnabled, _isManufacturerEnabled, _isScaleEnabled — the Master
// Catalog pickers, the Tools page) are ANSWERED FROM the lines, so they can
// never disagree with them.
//
// NOBODY'S VIEW CHANGES ON UPDATE: a member who has never saved lines but did
// save the old three filters gets exactly the lines those filters show today
// (_legacyCollectOn — the old rule, kept for this one purpose). Computed on
// the fly rather than written at start-up, so a start-up can never race the
// account's own copy; the first save from the new picker makes it lines.
//
// A line added to the app later is ON for everyone (the roster mechanism
// above, the same rule makers and scales had — a new catalog is never hidden
// by a list saved before it existed). What a member OWNS always loads anyway
// (_erasToLoad below).
var RR_COLLECT_KEY = 'lv_collect_lines';
var RR_COLLECT_ROSTER_KEY = 'lv_collect_lines_roster';
var RR_COLLECT_LEGACY_KEYS = ['lv_collect_eras', 'lv_collect_mfrs', 'lv_collect_scales'];
function rrCollectLineIds() {
  var eras = (typeof ERAS !== 'undefined') ? ERAS : {};
  var ids = (typeof REAL_ERA_IDS !== 'undefined' && REAL_ERA_IDS.length)
    ? REAL_ERA_IDS.slice()
    : Object.keys(eras).filter(function (k) { return k !== 'all' && k !== 'placeholder'; });
  return ids.filter(function (k) {
    if (!eras[k]) return false;
    return !(typeof LOOKUP_ONLY_ERAS !== 'undefined' && LOOKUP_ONLY_ERAS.indexOf(k) >= 0);
  });
}
// A line's scales, as the scale ids WHAT_I_COLLECT.SCALES uses ('o', 'ho',
// 'standard', 'on30' ...). Pre-War and MTH Tinplate are BOTH O and Standard
// (ERA_SCALES_MULTI). The setup screen's scale buttons and the Master
// Catalog's scale picker both ask this, so a button and the picker agree.
function rrLineScales(era) {
  var out = [];
  function add(v) { v = String(v == null ? '' : v).toLowerCase().trim(); if (v && out.indexOf(v) < 0) out.push(v); }
  var multi = (typeof ERA_SCALES_MULTI !== 'undefined') ? ERA_SCALES_MULTI[era] : null;
  if (multi && multi.length) multi.forEach(add);
  else if (typeof ERA_SCALE !== 'undefined') add(ERA_SCALE[era]);
  try {
    var wic = (typeof WHAT_I_COLLECT !== 'undefined' && WHAT_I_COLLECT.ERA_TO_SCALE) || {};
    if (wic[era]) add(wic[era]);
  } catch (e) {}
  var known = (typeof WHAT_I_COLLECT !== 'undefined' && WHAT_I_COLLECT.SCALES) || null;
  return known ? out.filter(function (x) { return !!known[x]; }) : out;
}
function rrCollectEverChosen() {
  try {
    if (_prefGet(RR_COLLECT_KEY, null)) return true;
    return RR_COLLECT_LEGACY_KEYS.some(function (k) { return !!_prefGet(k, null); });
  } catch (e) { return false; }
}
var _rrCollectMemo = { sig: null, val: null };
function rrCollectedLines() {
  var all = rrCollectLineIds();
  var sig;
  try {
    sig = all.length + '|' + [RR_COLLECT_KEY, RR_COLLECT_ROSTER_KEY].concat(RR_COLLECT_LEGACY_KEYS)
      .concat(['lv_collect_eras_roster', 'lv_collect_mfrs_roster', 'lv_collect_scales_roster'])
      .map(function (k) { return localStorage.getItem(k) || ''; }).join('|');
  } catch (e) { sig = null; }
  if (sig !== null && sig === _rrCollectMemo.sig) return _rrCollectMemo.val.slice();
  var out;
  var raw = null;
  try { raw = _prefGet(RR_COLLECT_KEY, null); } catch (e) {}
  if (raw) {
    out = _prefEnabled(RR_COLLECT_KEY, RR_COLLECT_ROSTER_KEY, all, null)
      .filter(function (k) { return all.indexOf(k) >= 0; });
  } else if (!rrCollectEverChosen()) {
    out = all.slice();                                    // never chosen: everything
  } else {
    out = all.filter(_legacyCollectOn);                   // old filters: same view as before
  }
  if (!out.length) out = all.slice();                     // never strand anyone with nothing
  _rrCollectMemo = { sig: sig, val: out.slice() };
  return out;
}
function rrSetCollectedLines(arr) {
  var all = rrCollectLineIds();
  var clean = [];
  (arr || []).forEach(function (k) { if (all.indexOf(k) >= 0 && clean.indexOf(k) < 0) clean.push(k); });
  try { _prefSet(RR_COLLECT_KEY, JSON.stringify(clean)); } catch (e) {}
  _prefSaveRoster(RR_COLLECT_ROSTER_KEY, all);
  // An older copy of the app on another device still reads lv_collect_eras —
  // keep it naming the same lines, so the two never tell different stories.
  try { _prefSet('lv_collect_eras', JSON.stringify(clean)); } catch (e) {}
  _prefSaveRoster('lv_collect_eras_roster', (typeof ERAS !== 'undefined') ? Object.keys(ERAS) : []);
  _rrCollectMemo.sig = null;
}
// The names the rest of the app already calls — kept, now meaning lines.
function _getEnabledEras() { return rrCollectedLines(); }
function _setEnabledEras(arr) { rrSetCollectedLines(arr); }

// ── the OLD three-filter rule, kept ONLY to convert a save made before v1909 ──
function _legacyEnabledPeriods() {
  var saved = _prefEnabled('lv_collect_eras', 'lv_collect_eras_roster',
                           (typeof ERAS !== 'undefined') ? Object.keys(ERAS) : [], _prefBaseline('eras'));
  var set = {};
  for (var i = 0; i < saved.length; i++) {
    var e = saved[i];
    set[(e === 'prewar' || e === 'pw' || e === 'modern') ? e : _eraPeriod(e)] = 1;
  }
  var out = Object.keys(set);
  return out.length ? out : ['prewar', 'pw', 'modern'];
}
function _legacyEnabledManufacturers() {
  return _prefEnabled('lv_collect_mfrs', 'lv_collect_mfrs_roster',
                      _allManufacturerIds(), _prefBaseline('manufacturers'));
}
function _legacyEnabledScales() {
  return _prefEnabled('lv_collect_scales', 'lv_collect_scales_roster',
                      _allScaleIds(), _prefBaseline('scales'));
}
function _legacyCollectOn(era) {
  if (_legacyEnabledPeriods().indexOf(_eraPeriod(era)) < 0) return false;
  var mfr = _manufacturerOfEra(era);
  if (mfr && _legacyEnabledManufacturers().indexOf(mfr) < 0) return false;
  var sc = _scaleOfEra(era);
  if (sc === null) return true;
  return _legacyEnabledScales().indexOf(sc) >= 0;
}

// v0.9.934 ─ Time-period helpers. 'prewar' / 'pw' / 'modern'.
function _eraPeriod(era) {
  if (era === 'prewar') return 'prewar';
  if (era === 'pw' || era === 'pw_ho') return 'pw';
  return 'modern';
}
// v0.9.1909: ANSWERED FROM THE LINES — a period is "collected" when at least
// one collected line is in it. Never stored on its own any more.
function _getEnabledPeriods() {
  var set = {};
  rrCollectedLines().forEach(function (e) { set[_eraPeriod(e)] = 1; });
  var out = Object.keys(set);
  return out.length ? out : ['prewar', 'pw', 'modern'];
}
function _isPeriodEnabled(p) { return _getEnabledPeriods().indexOf(p) >= 0; }
if (typeof window !== 'undefined') {
  window._eraPeriod = _eraPeriod; window._getEnabledPeriods = _getEnabledPeriods; window._isPeriodEnabled = _isPeriodEnabled;
  window.rrCollectLineIds = rrCollectLineIds; window.rrCollectedLines = rrCollectedLines;
  window.rrSetCollectedLines = rrSetCollectedLines; window.rrLineScales = rrLineScales;
  window.rrCollectEverChosen = rrCollectEverChosen;
}

function _isEraEnabled(era) {
  // 'all' meta-era is always available regardless of preferences
  if (era === 'all') return true;
  // v0.9.1749: a lookup-only era (the parts catalog) is never loaded for display.
  if (typeof LOOKUP_ONLY_ERAS !== 'undefined' && LOOKUP_ONLY_ERAS.indexOf(era) >= 0) return false;
  // v0.9.1909: the ONE filter — is this line one the member collects?
  return rrCollectedLines().indexOf(era) >= 0;
}

// v0.9.928: on-demand master load for 'all' mode. Startup now loads only the
// eras the user collects; when they enable a manufacturer/scale/era in prefs,
// this fetches that era's rows (IDB cache first, else Sheets) and merges them
// into the live set without a full reload. No-op if already loaded or in a
// single-era view. Fully guarded — failures are logged, never fatal.
async function _ensureEraLoaded(era) {
  try {
    if (!era || era === 'all') return;
    if (typeof _currentEra !== 'undefined' && _currentEra !== 'all') return;
    var rows = state.masterData || [];
    for (var i = 0; i < rows.length; i++) { if (rows[i] && rows[i]._era === era) return; }
    var arr = await idbGet('lv_master_cache_' + era);
    if (!Array.isArray(arr) || !arr.length) {
      if (typeof _fetchMasterTabs !== 'function') return;
      var fetched = await _fetchMasterTabs(era);
      // v0.9.1264 (finding R8, same shape as the cold path in app-data.js):
      // this wrote the fetch result to IndexedDB *and stamped it fresh for 24
      // hours* without asking whether the fetch had worked. A refused read
      // therefore locked this era's catalog empty for a day — and because the
      // stamp looked current, nothing tried again. Nothing is cached now unless
      // the read genuinely returned rows; a failure just means this era stays
      // unloaded and the next visit retries.
      if (fetched && fetched._failed) return;
      arr = (typeof _deduplicateMaster === 'function') ? _deduplicateMaster(fetched) : fetched;
      if (Array.isArray(arr) && arr.length) {
        try { idbSet('lv_master_cache_' + era, arr); localStorage.setItem('lv_master_cache_ts_' + era, Date.now().toString()); } catch(e) {}
      }
    }
    if (!Array.isArray(arr) || !arr.length) return;
    arr.forEach(function(m) { if (m && !m._era) m._era = era; });
    var rows2 = state.masterData || [];
    for (var j = 0; j < rows2.length; j++) { if (rows2[j] && rows2[j]._era === era) return; }
    state.masterData = (state.masterData || []).concat(arr);
    if (typeof _rebuildMasterIndex === 'function') _rebuildMasterIndex();
    if (typeof buildPartnerMap === 'function') { try { buildPartnerMap(); } catch(e) {} }
    if (typeof buildDashboard === 'function') buildDashboard();
    if (typeof renderBrowse === 'function') renderBrowse();
    rrRedrawWantIfShown();   // wantline: a Want's line just arrived
  } catch (e) { console.warn('[ensureEraLoaded] ' + era + ' failed:', e); }
}
// wantline (2026-12-29): the Want page drawn before a catalog arrived kept its
// rows blank (only the maker) until he left the page and came back — Brad's
// Atlas HO Want, test T-2026-12-29-01 step 7. When a line loads, or the full
// catalog finishes in the background, the Want page is drawn again IF it is
// the page on screen (nothing is drawn for a page he is not looking at).
function rrRedrawWantIfShown() {
  try {
    var pg = (typeof document !== 'undefined') ? document.getElementById('page-upgrade') : null;
    if (pg && pg.classList && pg.classList.contains('active') && typeof buildUpgradePage === 'function') buildUpgradePage();
  } catch (e) { console.warn('[wantline] Want page redraw failed:', e && e.message); }
}
if (typeof window !== 'undefined') window.rrRedrawWantIfShown = rrRedrawWantIfShown;
function _ensureEnabledErasLoaded() {
  try {
    if (typeof _currentEra !== 'undefined' && _currentEra !== 'all') return;
    if (typeof REAL_ERA_IDS === 'undefined') return;
    REAL_ERA_IDS.forEach(function(e) {
      if (typeof _isEraEnabled === 'function' && _isEraEnabled(e)) _ensureEraLoaded(e);
    });
    // v0.9.1934: a newly ticked line's dual-scale sibling comes too
    Object.keys(_dualSiblingWants()).forEach(function (e) { _ensureEraLoaded(e); });
  } catch (e) {}
}
// v0.9.1909: after "What I collect" is saved from Preferences — load any line
// just turned on, then redraw what depends on it. ONE place, so the setup
// screen and Preferences can never refresh differently.
function rrCollectChanged() {
  try { _rrCollectMemo.sig = null; } catch (e) {}
  try { _ensureEnabledErasLoaded(); } catch (e) {}
  try { if (typeof buildDashboard === 'function') buildDashboard(); } catch (e) {}
  try { if (typeof renderBrowse === 'function') renderBrowse(); } catch (e) {}
  try {
    var pg = document.getElementById('page-prefs');
    if (pg && pg.classList.contains('active') && typeof buildPrefsPage === 'function') {
      var sum = document.getElementById('pref-collect-summary');
      if (sum && typeof _prefCollectSummaryHtml === 'function') sum.innerHTML = _prefCollectSummaryHtml();
      else buildPrefsPage();
    }
  } catch (e) {}
  try { if (typeof showToast === 'function') showToast('Saved \u2014 the catalog now shows what you collect.', 2600); } catch (e) {}
}
if (typeof window !== 'undefined') window.rrCollectChanged = rrCollectChanged;

// ── v0.9.1796: THE CATALOG OF AN ERA YOU OWN ITEMS IN IS ALWAYS LOADED ─────
// What I Collect decides which catalogs sit on the browse SHELF. It must never
// decide whether the app has the book it identifies your own trains with.
// Brad unticked Postwar while owning 190 postwar items: My Collection then
// built every one of them as a catalog-less "personal-only" row, the strict
// era chip dropped most of them ("only 8"), and the ones that stayed were
// identified against whatever other maker reused the number.
//
// The list is remembered on the device so the NEXT start can load those eras
// in the first pass, before the personal sheet has even been read. It is a
// cache of a fact the sheet owns — never synced, rebuilt on every load.
var RR_OWNED_ERAS_KEY = 'lv_owned_eras';
// wantline (2026-12-29): the lines his Wants name (the Want-Upgrade List's Era
// column) count too — a Want's line loads at start-up exactly like an owned
// one's (all its rows kept, off the browse shelf), so the Want shows its item.
function _ownedEraKeys() {
  var rows = (typeof state !== 'undefined' && state.personalData) ? Object.values(state.personalData) : [];
  var wants = (typeof state !== 'undefined' && state.wantData) ? Object.values(state.wantData) : [];
  if (!rows.length && !wants.length) {
    try { var st = JSON.parse(localStorage.getItem(RR_OWNED_ERAS_KEY) || '[]'); return Array.isArray(st) ? st.filter(_isLoadableEra) : []; }
    catch (e) { return []; }
  }
  var set = {};
  rows.forEach(function (pd) {
    if (!pd || !pd.owned) return;
    var e = (typeof _preferEraOf === 'function') ? _preferEraOf(pd) : '';
    if (e && _isLoadableEra(e)) set[e] = 1;
  });
  wants.forEach(function (w) {
    if (!w || (typeof rrWantIsOwn === 'function' && rrWantIsOwn(w))) return;
    var e = String(w.era == null ? '' : w.era).trim();
    if (e && _isLoadableEra(e)) set[e] = 1;
  });
  var out = Object.keys(set).sort();
  try { localStorage.setItem(RR_OWNED_ERAS_KEY, JSON.stringify(out)); } catch (e2) {}
  return out;
}
function _isLoadableEra(e) {
  if (typeof REAL_ERA_IDS === 'undefined' || REAL_ERA_IDS.indexOf(e) < 0) return false;
  return !(typeof LOOKUP_ONLY_ERAS !== 'undefined' && LOOKUP_ONLY_ERAS.indexOf(e) >= 0);
}
// The eras loaded for display = ticked ∪ owned ∪ the dual-scale siblings of
// a ticked line (v0.9.1934 — trimmed to their dual-scale rows on arrival,
// rrDualScaleTrim). ONE place decides it.
function _erasToLoad(allEras) {
  var owned = _ownedEraKeys();
  var sib = _dualSiblingWants();
  return (allEras || []).filter(function (e) {
    return (typeof _isEraEnabled === 'function' && _isEraEnabled(e)) || owned.indexOf(e) >= 0
      || Object.prototype.hasOwnProperty.call(sib, e);
  });
}
// ── v0.9.1934 — DUAL-SCALE ROWS FOLLOW EITHER LINE ─────────────────────────
// { siblingEra: [scales wanted from it] } for every sibling (config.js
// RR_DUAL_SCALE_SIBLINGS) of a line the member collects, when the sibling is
// not itself collected. Kato HO ticked, Kato N not → { kato_n: ['ho'] }.
function _dualSiblingWants() {
  var out = {};
  try {
    if (typeof RR_DUAL_SCALE_SIBLINGS === 'undefined' || typeof _isEraEnabled !== 'function') return out;
    Object.keys(RR_DUAL_SCALE_SIBLINGS).forEach(function (e) {
      if (!_isEraEnabled(e)) return;
      var sc = _scaleOfEra(e);
      if (!sc) return;
      (RR_DUAL_SCALE_SIBLINGS[e] || []).forEach(function (s) {
        if (_isEraEnabled(s)) return;
        (out[s] = out[s] || []);
        if (out[s].indexOf(sc) < 0) out[s].push(sc);
      });
    });
  } catch (e) {}
  return out;
}
// Is this catalog row on the shelf only because its own gauge names a scale
// the member collects on its sibling line? (a Kato N "N/HO" row for a Kato HO
// collector who does not collect Kato N)
function rrDualScaleWanted(row, wants) {
  if (!row || !row._era) return false;
  var w = (wants || _dualSiblingWants())[row._era];
  if (!w || !w.length) return false;
  var gs = _scalesOfGauge(row.gauge);
  for (var i = 0; i < w.length; i++) if (gs.indexOf(w[i]) >= 0) return true;
  return false;
}
// A sibling loaded ONLY for its dual-scale rows keeps only those rows (an era
// the member owns something in keeps every row, as before — owned rows must
// resolve). Called where every catalog change passes (_rebuildMasterIndex).
function rrDualScaleTrim(rows) {
  var wants = _dualSiblingWants();
  var eras = Object.keys(wants);
  if (!eras.length || !Array.isArray(rows)) return rows;
  var owned = _ownedEraKeys();
  var only = eras.filter(function (e) { return owned.indexOf(e) < 0; });
  if (!only.length) return rows;
  var out = [], dropped = 0;
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (r && r._era && only.indexOf(r._era) >= 0 && !rrDualScaleWanted(r, wants)) { dropped++; continue; }
    out.push(r);
  }
  return dropped ? out : rows;
}
if (typeof window !== 'undefined') { window._dualSiblingWants = _dualSiblingWants; window.rrDualScaleWanted = rrDualScaleWanted; window.rrDualScaleTrim = rrDualScaleTrim; }
// …and the other half: an era loaded ONLY because something is owned in it
// stays OFF the browse shelf. Browse asks this; nothing else needs to.
function _offShelfEras() {
  var off = new Set();
  try {
    if (typeof REAL_ERA_IDS === 'undefined' || typeof _isEraEnabled !== 'function') return off;
    REAL_ERA_IDS.forEach(function (e) { if (_isLoadableEra(e) && !_isEraEnabled(e)) off.add(e); });
  } catch (e) {}
  return off;
}
var _ownedErasEnsured = {};
function _ensureOwnedErasLoaded() {
  try {
    if (typeof _currentEra !== 'undefined' && _currentEra !== 'all') return;
    _ownedEraKeys().forEach(function (e) {
      if (_ownedErasEnsured[e]) return;
      _ownedErasEnsured[e] = 1;
      _ensureEraLoaded(e);
    });
  } catch (e) {}
}
if (typeof window !== 'undefined') { window._ensureEraLoaded = _ensureEraLoaded; window._ensureEnabledErasLoaded = _ensureEnabledErasLoaded; window._ownedEraKeys = _ownedEraKeys; window._erasToLoad = _erasToLoad; window._offShelfEras = _offShelfEras; window._ensureOwnedErasLoaded = _ensureOwnedErasLoaded; }

// ── Session 136 ─ Scale preference helpers (Tier 3.14) ────────────────────────
// Default: all scales enabled. User can disable scales they don't collect to
// hide every era of every manufacturer in that scale. Admins always see all.
function _allScaleIds() {
  if (typeof WHAT_I_COLLECT !== 'undefined' && WHAT_I_COLLECT.SCALES) {
    return Object.keys(WHAT_I_COLLECT.SCALES);
  }
  return [];
}
// v0.9.1909: ANSWERED FROM THE LINES — a scale is "collected" when at least
// one collected line is in it. The old stored scale list is read only by
// _legacyEnabledScales, to convert a pre-v1909 save.
function _getEnabledScales() {
  // rosstab (2026-11-05, [stated] Brad "Yes, don't add scales"): a catalog whose
  // scale is blank ON PURPOSE (GarGraves — sold in six scales — Bachmann All
  // Scales, Kato parts) is still picked under each of its scales, but it does
  // not WIDEN the Scale picker: an HO-only collector who gets GarGraves with
  // the HO button is offered HO alone (the v0.9.1812 rule), and sees GarGraves's
  // HO track by each row's own gauge. Only when such catalogs are ALL a member
  // collects do their scales count, so the picker is never left empty.
  var out = [], mixed = [];
  rrCollectedLines().forEach(function (e) {
    var blank = (typeof ERA_SCALE !== 'undefined') && Object.prototype.hasOwnProperty.call(ERA_SCALE, e) && !ERA_SCALE[e];
    var into = blank ? mixed : out;
    rrLineScales(e).forEach(function (s) { if (into.indexOf(s) < 0) into.push(s); });
  });
  return out.length ? out : mixed;
}
function _isScaleEnabled(scaleId) {
  if (!scaleId) return true; // unknown scale -> don't hide
  return _getEnabledScales().indexOf(String(scaleId).toLowerCase()) >= 0;
}
// Era -> scale id. null for mixed-scale eras (Pre-War).
function _scaleOfEra(era) {
  if (!era || era === 'all') return null;
  if (typeof WHAT_I_COLLECT !== 'undefined' && WHAT_I_COLLECT.ERA_TO_SCALE
      && Object.prototype.hasOwnProperty.call(WHAT_I_COLLECT.ERA_TO_SCALE, era)) {
    return WHAT_I_COLLECT.ERA_TO_SCALE[era];
  }
  return null;
}
// ══ v0.9.1805 — ONE gauge reader for every scale question ══════════════════
// Brad, 2026-09-26: items sold for any Lionel train (lamps, transformers,
// controllers, paper) get Gauge "Standard & O" and must show under BOTH the
// O and the Standard browse. So the reader returns a LIST of scale ids.
//   _scalesOfGauge(text)  -> [] | ['o'] | ['standard'] | ['standard','o'] ...
//   _scalesOfItem(item)   -> the era's own scale when it has one, else the list
//   _scaleOfItem(item)    -> ONE id or null (a two-gauge item is null here, as
//                            a blank was: "don't know ONE answer")
// Before this, browse.js kept its OWN spelling table for a personal row's
// gauge, which turned 'Standard' into 'std' — a word no scale chip uses — so a
// personal Standard gauge row was hidden under the Standard chip too.
function _scalesOfGauge(gauge, era) {
  var g = String(gauge == null ? '' : gauge).toLowerCase().trim();
  if (!g) return [];
  // gargauge (2026-11-06, [stated] Brad "yes"): "All Gauges" — GarGraves's track
  // pins, screws, wire, bulbs and switch machines fit every gauge it sells. On a
  // tab that sells several scales (ERA_SCALES_MULTI — GarGraves's six) it means
  // EVERY one of them, so those rows show under each scale chip, not only under
  // Any Scale. Anywhere else (no era, or a one-scale tab) it reads as unknown:
  // "all" can only be counted against a known list. Bachmann's "Suitable For
  // Any Scale" is a different spelling and is not changed here.
  if (g === 'all' || g === 'all gauges' || g === 'all scales' || g === 'any gauge') {
    var _multi = (era && typeof ERA_SCALES_MULTI !== 'undefined' && ERA_SCALES_MULTI) ? ERA_SCALES_MULTI[String(era).toLowerCase()] : null;
    return Array.isArray(_multi) ? _multi.map(function (s) { return String(s).toLowerCase(); }) : [];
  }
  // "Standard & O" / "Standard and O" / "O & Standard" — sold for either gauge.
  if (/^(standard|std)(\s*gauge)?\s*(&|and|\+)\s*o(\s*gauge)?$/.test(g)
      || /^o(\s*gauge)?\s*(&|and|\+)\s*(standard|std)(\s*gauge)?$/.test(g)) return ['standard', 'o'];
  // v0.9.1804: the Lionel Pre-War tab writes a bare 'Standard' (557 rows). Only
  // 'standard gauge' was recognised, so every one of them came back null —
  // an unknown scale — and vanished from a catalog browse filtered to Standard.
  // v0.9.1844 — the spellings the master-list audit found the reader could
  // not read (4,300 rows; harmless where the era has one scale, but the
  // reader should know them): "Standard O" and "Super O Gauge" and "027
  // Gauge" are O; "Std Gauge" is Standard; "HO 1:87" is HO; "N 1:160" and
  // Kato's bare "9" (millimetres) are N; "Gauge 1" and every "1:xx / 45 mm"
  // (Accucraft, AML) and Bachmann's "Large – Runs on 45mm Track" are G, the
  // 45 mm track; Bachmann's "Narrow Gauge HO Scale that runs on N Gauge
  // (9mm) Track" is HOn30. Left unknown on purpose: "3¼\"" (T-Reproductions'
  // Buddy L track is no scale the app has), "Toy", "Multi-Scale".
  // v0.9.1933 (Brad: "yes"): Kato's "N/HO" — power packs, turnout switches,
  // cords and UniJoiners sold for both N and HO track — is BOTH, exactly as
  // "Standard & O" is, so those items show under the N and the HO browse.
  if (/^n(\s*(scale|gauge))?\s*(\/|&|and|\+)\s*ho(\s*(scale|gauge))?$/.test(g)
      || /^ho(\s*(scale|gauge))?\s*(\/|&|and|\+)\s*n(\s*(scale|gauge))?$/.test(g)) return ['n', 'ho'];
  // gargauge (2026-11-06): ANY gauges joined by "&", "and" or "+" carry every
  // gauge named — GarGraves's flex track sold for two gauges ("O & S", "G & S",
  // "G & O") shows under both, exactly as "Standard & O" does. Only when EVERY
  // part reads on its own (a part the reader does not know leaves the whole
  // spelling to the rules below). "/" is NOT a joiner here: "N/HO" is handled
  // above, and "Standard/O Gauge", "G/One Gauge" and "1:32 / 45 mm" mean other
  // things below.
  var _joined = (g.indexOf('&') >= 0 || g.indexOf('+') >= 0 || / and /.test(g)) ? g.split(/\s*(?:&|\+|\band\b)\s*/) : null;
  if (_joined && _joined.length > 1) {
    var _all = [], _okAll = true;
    for (var _ji = 0; _ji < _joined.length; _ji++) {
      var _pw = _joined[_ji];
      // a part that starts with "o" counts only when it IS an O spelling — the
      // catch-all below ("starts with o" = O) must not turn "Other Scales" or
      // "other" into O inside a joined spelling ("HO & Other Scales")
      var _part = (_pw && (_pw.charAt(0) !== 'o' || /^(o|o\s*gauge|o\s*scale|o-?27(\s*gauge)?|o-?72|super o(\s*gauge)?)$/.test(_pw))) ? _scalesOfGauge(_pw) : [];
      if (!_part.length) { _okAll = false; break; }
      for (var _pk = 0; _pk < _part.length; _pk++) if (_all.indexOf(_part[_pk]) < 0) _all.push(_part[_pk]);
    }
    if (_okAll) return _all;
  }
  if (g === 'standard o' || g === 'super o' || g === 'super o gauge' || g === '027 gauge' || g === 'o27 gauge' || g === 'o-27 gauge') return ['o'];
  if (g === 'std gauge') return ['standard'];
  if (g === 'ho 1:87' || g === 'ho scale 1:87') return ['ho'];
  if (g === 'n 1:160' || g === 'n scale 1:160' || g === '9' || g === '9mm' || g === '9 mm') return ['n'];
  if (g === 'gauge 1' || g === 'gauge one' || g === '1 gauge' || /\b45\s*mm\b/.test(g) || /^1:\d+(\.\d+)?\s*\/\s*45\b/.test(g) || /^g scale\b/.test(g)) return ['g'];
  if (/^narrow gauge ho\b/.test(g) || g === 'hon30' || g === 'hon2½' || g === 'hon2.5') return ['hon30'];
  if (g === 'standard' || g === 'std' || g === 'standard gauge' || g === 'standard/o gauge' || g.indexOf('2-7/8') === 0) return ['standard'];
  if (g === 'oo scale' || g === 'oo') return ['standard'];
  if (g.indexOf('tinplate') >= 0) return ['standard'];
  if (g === 'ho scale' || g === 'ho') return ['ho'];
  if (g === 's gauge' || g === 's' || g === 's scale') return ['s'];
  if (g === 'g scale' || g === 'g' || g === 'g/one gauge' || g === 'g / one gauge') return ['g'];
  // v0.9.1160: N and Z. The live Atlas N/Z rows write a bare 'N' / 'Z' in the
  // Gauge column (17,554 and 42 of them), with one stray 'N Scale'. Those rows
  // now get their scale from the era anyway, so this is for rows in a MIXED era
  // that happen to name N or Z themselves.
  if (g === 'n scale' || g === 'n' || g === 'n gauge') return ['n'];
  if (g === 'z scale' || g === 'z' || g === 'z gauge') return ['z'];
  // O variants: 'o gauge', 'o', 'o27', 'o-27', '027', 'o72'
  if (g.charAt(0) === 'o' || g === '027' || g === '072') return ['o'];
  return [];
}
// ══ stdmodern (2026-11-08) — A ROW'S OWN GAUGE ON A ONE-SCALE LINE ════════
// [stated] Brad: "there are many standard guage lionel modern trains, they have
// mth badge. see whats going on" -> "yes" to PLAN_2026-11-08_LIONEL_STANDARD_MODERN.
// The Lionel MPC-Modern tab is O, and every row on it read as O — the tab's one
// scale outranked the row's own Gauge cell — so Lionel's own Standard gauge
// Classics (13100 390E ...) could never show under Standard, whatever the cell
// said. The same held for MTH Tinplate (Standard) rows whose cell says O.
// THE rule, asked by _scalesOfItem, _scaleOfItem, the Add screen's Scale filter
// (_wizScaleOfRow) and the lookup split (rrSplitByFilter): on a one-scale line,
// a row whose OWN Gauge names exactly one scale that the line may also carry
// (RR_LINE_ROW_SCALES, or the line's ERA_SCALES_MULTI — config.js) reads as
// that scale. Anything else — a blank Gauge, "Standard O", "O27", a scale the
// line does not carry — answers '' and the row keeps the line's scale, as before.
// A mixed line (Pre-War, GarGraves: no one scale) already reads every row's own
// Gauge and is not asked here.
function rrLineRowScales(era) {
  var out = [], own = String((typeof _scaleOfEra === 'function' && _scaleOfEra(era)) || '').toLowerCase();
  var lists = [
    (typeof RR_LINE_ROW_SCALES !== 'undefined' && RR_LINE_ROW_SCALES) ? RR_LINE_ROW_SCALES[era] : null,
    (typeof ERA_SCALES_MULTI !== 'undefined' && ERA_SCALES_MULTI) ? ERA_SCALES_MULTI[era] : null,
  ];
  lists.forEach(function (l) {
    (Array.isArray(l) ? l : []).forEach(function (s) {
      s = String(s == null ? '' : s).toLowerCase().trim();
      if (s && s !== own && out.indexOf(s) < 0) out.push(s);
    });
  });
  return out;
}
// era / lineScale / gs already worked out by the caller (the browse asks this
// for every row, so nothing is read twice). gs = _scalesOfGauge(row's Gauge).
function _rrLineRowScale(era, lineScale, gs) {
  if (!lineScale || !gs || gs.length !== 1 || gs[0] === lineScale) return '';
  return rrLineRowScales(era).indexOf(gs[0]) >= 0 ? gs[0] : '';
}
function rrRowOwnLineScale(item) {
  if (!item) return '';
  var era = (typeof _itemEraKey === 'function') ? _itemEraKey(item) : String(item._era || item.era || '').toLowerCase();
  var lineScale = (typeof _scaleOfEra === 'function') ? _scaleOfEra(era) : null;
  if (!lineScale) return '';
  return _rrLineRowScale(era, lineScale, _scalesOfGauge(item.gauge, era));
}
// A catalog row's scale in ERA_SCALE's own words ('O', 'Standard', 'HO' …) — the
// vocabulary the Add screen's Scale drop-down and findMaster's scale hint use:
// the tab's scale, unless the row's own Gauge names another its line carries.
function rrRowEraScale(m) {
  var s = (m && typeof ERA_SCALE !== 'undefined' && ERA_SCALE[m._era]) || '';
  var own = s ? rrRowOwnLineScale(m) : '';
  if (!own) return s;
  return (typeof _RR_CHIP_SCALE_LABEL !== 'undefined' && _RR_CHIP_SCALE_LABEL[own]) || own;
}
if (typeof window !== 'undefined') { window.rrRowOwnLineScale = rrRowOwnLineScale; window.rrLineRowScales = rrLineRowScales; window.rrRowEraScale = rrRowEraScale; }
function _scalesOfItem(item) {
  if (!item) return [];
  var era = _itemEraKey ? _itemEraKey(item) : ((item._era || item.era || '').toLowerCase());
  var eraScale = _scaleOfEra(era);
  var gs = _scalesOfGauge(item.gauge, era);   // gargauge: the era lets "All Gauges" count the tab's scales
  // v0.9.1933: a row whose own gauge names TWO scales, one of them its tab's,
  // carries both (a Kato N row marked "N/HO" also shows under HO). Never
  // narrower than the tab; never a scale the tab's gauge does not include.
  if (eraScale) {
    if (gs.length > 1 && gs.indexOf(eraScale) >= 0) return gs;
    // stdmodern: the row's own Gauge names another scale its line may carry
    var _own = (typeof _rrLineRowScale === 'function') ? _rrLineRowScale(era, eraScale, gs) : '';
    return _own ? [_own] : [eraScale];
  }
  return gs;
}
// Item -> ONE scale id. Uses _scaleOfEra first; falls back to the gauge field
// for mixed-scale eras like Pre-War. Returns null if unknown OR two-gauge
// (caller treats null as "don't know one answer"). v0.9.1933: a row on a
// one-scale tab answers with the tab's scale, as it always did — the second
// scale of an "N/HO" row widens the browse (_scalesOfItem), not the one answer.
function _scaleOfItem(item) {
  if (!item) return null;
  var era = _itemEraKey ? _itemEraKey(item) : ((item._era || item.era || '').toLowerCase());
  var eraScale = _scaleOfEra(era);
  // stdmodern: a Lionel modern row whose own Gauge says Standard answers Standard
  if (eraScale) return ((typeof _rrLineRowScale === 'function') ? _rrLineRowScale(era, eraScale, _scalesOfGauge(item.gauge, era)) : '') || eraScale;
  var a = _scalesOfGauge(item.gauge, era);
  return a.length === 1 ? a[0] : null;
}

// ── v0.9.1768 — rrSearchTerms: the ONE place that knows how to NAME an item ──
// Brad, 2026-09-19: he clicked item 2300 (Oil Drum Loader) and landed on the
// wrong train. The link searched "Lionel 2300 modern oil drum loader". 2300 is
// an AMERICAN FLYER S-gauge item, and Google was told Lionel.
//
// Four rules live here and NOWHERE else. Before this, the Lionel branch in
// browse.js hardcoded 'Lionel ' and wantSearchOtherSites in app-pages.js
// hardcoded lowercase 'lionel', so a wrong brand could not be fixed in one go.
//
//  1. BRAND FOLLOWS GAUGE, not the tab. Brad: "all lionel s guage are branded
//     american flyer". O and HO are Lionel. The gauge comes from the ERA
//     (_scaleOfItem), which is why this only became correct once the 456
//     American Flyer items were moved off the O-gauge tab on 2026-09-19.
//  2. THE ERA WORD IS FOR PREWAR AND POSTWAR ONLY. It was added at Brad's ask
//     because a bare "Lionel 6464-100" is swamped by modern reissues, and it
//     earns its place there. For MODERN it separates nothing — Google's own
//     result page said "Missing: modern". Dropped.
//  3. MODERN LIONEL: a bare five-digit number gets its 6 back. NOT a guess —
//     measured 2026-09-05 against the real store (84631 misses, 684631 loads),
//     i.e. the catalogue number genuinely is 6-84631. Same rule as
//     stock-photos.js STOCK.lionelStore.
//  4. The ROAD NAME and the first clause of the DESCRIPTION come along. On
//     9504 the word "Erie" is the ONLY reason Google found the right car.
//
// DELIBERATELY NOT DONE: guessing the American Flyer 4- / 6- prefix. Brad's
// hypothesis (4- in the 80s, 6- later) fits two examples and is unproven. With
// the brand right, "American Flyer 9504 Erie combination car" is already
// unambiguous. A WRONG prefix is worse than none — it turns a vague search into
// a confident search for the wrong item.
function rrSearchBrand(item) {
  var tab = String((item && item._tab) || '').toLowerCase();
  var num = String((item && item.itemNum) || '').trim();
  // 11-##### is MTH's numbering wearing Lionel's name (v1183) — MTH whichever
  // tab it sits on.
  if (tab.indexOf('mth') === 0 || /^11-\d{3,}$/.test(num)) return 'MTH';
  if (tab.indexOf('lionel') === 0) {
    var sc = '';
    try { sc = (typeof _scaleOfItem === 'function') ? (_scaleOfItem(item) || '') : ''; } catch (e) {}
    return (sc === 's') ? 'American Flyer' : 'Lionel';
  }
  if (typeof _makerForTab === 'function') { var m = _makerForTab(tab); if (m) return m; }
  return String((item && item.manufacturer) || '').trim();
}
function rrSearchNumber(item) {
  var num = String((item && item.itemNum) || '').trim();
  if (!num) return '';
  if (/^CUSTOM RUN/i.test(num)) return '';        // Weaver's field saying there ISN'T one
  num = num.replace(/-(L|S|LP|SP)$/i, '');        // Weaver 3-rail/2-rail suffix (v1245)
  var tab = String((item && item._tab) || '').toLowerCase();
  if (tab.indexOf('lionel') === 0 && /^\d{5}$/.test(num)) {
    var per = '';
    try { per = (typeof _itemEraPeriod === 'function') ? (_itemEraPeriod(item) || '') : ''; } catch (e) {}
    if (per === 'modern') num = rrNumFull(num);   // rule 3 (the ONE prefix rule, numspell)
  }
  return num;
}
// v0.9.1783 — a period only ends a clause when it ends a SENTENCE.
// Splitting on every '.' chopped "No. 390 Locomotive green" down to the bare
// word "No", so the Google query for an MTH tinplate reissue ended in "No" and
// threw away the single most searchable thing in the row: 11-1005 IS the MTH
// reissue of the prewar Lionel No. 390, and "No. 390" is what a collector
// types. 933 catalog rows were affected across Lionel MPC-Modern, PW - Items
// and Pre-War; the surviving clause is never SHORTER than before, only longer.
// Three things that are not sentence ends: a decimal ("2.5\" Straight"), an
// initial ("U.S.", "Wile E. Coyote", "M.O.W."), and a listed abbreviation
// ("No.", "Bros.", "St.", "Co.", "Ry."). Everything else still breaks, so
// "Coal dump car. Cataloged but not produced" still stops at "car".
function _rrFirstClause(s) {
  // the list lives INSIDE the function on purpose: it is the only thing that
  // makes this rule what it is, and a helper a test can lift whole is a helper
  // a test can actually run.
  var abbrev = /(?:^|[\s(.])(?:no|nos|st|co|ry|rr|bros|mr|mrs|ms|jr|sr|dept|mfg|inc|ltd|corp|ave|[a-z])$/i;
  s = String(s || '');
  for (var i = 0; i < s.length; i++) {
    var c = s.charAt(i);
    if (c === '—' || c === '|' || c === ',' || c === ';') return s.slice(0, i);
    if (c !== '.') continue;
    if (/\d/.test(s.charAt(i - 1) || '') && /\d/.test(s.charAt(i + 1) || '')) continue;
    if (abbrev.test(s.slice(0, i))) continue;
    return s.slice(0, i);
  }
  return s;
}
function rrSearchTerms(item) {
  if (!item) return '';
  var brand = rrSearchBrand(item);
  var num   = rrSearchNumber(item);
  var bits  = [brand, num, String(item.roadName || '').trim()];
  // first clause of the description, max 5 words, no parentheticals — the shape
  // research.js _searchQuery proved (v0.9.711: "148 train" found Thomas posters)
  var d = _rrFirstClause(String(item.description || '').replace(/\([^)]*\)/g, ''))
            .trim().split(/\s+/).slice(0, 5).join(' ');
  if (d && num && d.toLowerCase() === num.toLowerCase()) d = '';
  var _rn = String(item.roadName || '').trim();
  // v0.9.1769: BOTH directions. The road name can contain the description
  // ("Western Pacific" / "Western Pacific"), or the description can START with
  // the road name ("Western Pacific" + "Western Pacific Boxcar"). v1768 only
  // guarded the first, and 6464-1 came out as
  // "Lionel 6464-1 Western Pacific Western Pacific Boxcar postwar" — caught on
  // Brad's own live data. The adjacent-word dedupe below cannot see a repeated
  // PHRASE, only a repeated word.
  if (d && _rn && _rn.toLowerCase().indexOf(d.toLowerCase()) >= 0) d = '';
  if (d && _rn && d.toLowerCase().indexOf(_rn.toLowerCase()) === 0) {
    d = d.slice(_rn.length).replace(/^[\s,\-]+/, '').trim();
  }
  bits.push(d);
  // a CUSTOM RUN row has no number, so it leans on what it DOES have (v1245)
  if (!num) { bits.push(String(item.itemType || '').trim()); bits.push(String(item.variation || '').trim()); }
  // rule 2 — prewar/postwar only
  var per2 = '';
  try { per2 = (typeof _itemEraPeriod === 'function') ? (_itemEraPeriod(item) || '') : ''; } catch (e) {}
  if (per2 === 'prewar' || per2 === 'postwar') bits.push(per2);
  var q = bits.filter(Boolean).join(' ').trim();
  // drop adjacent duplicate words ("Lionel Lionel ...") — v0.9.740
  q = q.split(/\s+/).filter(function (w, i, a) { return !i || w.toLowerCase() !== a[i - 1].toLowerCase(); }).join(' ');
  return q;
}
if (typeof window !== 'undefined') {
  window.rrSearchBrand  = rrSearchBrand;
  window.rrSearchNumber = rrSearchNumber;
  window.rrSearchTerms  = rrSearchTerms;
}

// ── Session 137 ─ Manufacturer preference helpers (Tier 3.15) ─────────────────
// Parallel to the era + scale pref pattern. Default: all manufacturers in
// WHAT_I_COLLECT.MANUFACTURERS are enabled. Admins always see all.
function _allManufacturerIds() {
  if (typeof WHAT_I_COLLECT !== 'undefined' && WHAT_I_COLLECT.MANUFACTURERS) {
    return Object.keys(WHAT_I_COLLECT.MANUFACTURERS);
  }
  return [];
}
// v0.9.1909: ANSWERED FROM THE LINES — a maker is "collected" when at least
// one collected line is theirs. The old stored maker list is read only by
// _legacyEnabledManufacturers, to convert a pre-v1909 save.
function _getEnabledManufacturers() {
  var out = [];
  rrCollectedLines().forEach(function (e) {
    var m = _manufacturerOfEra(e);
    if (m && out.indexOf(m) < 0) out.push(m);
  });
  return out;
}
function _isManufacturerEnabled(mfrId) {
  if (!mfrId) return true; // unknown manufacturer -> don't hide
  return _getEnabledManufacturers().indexOf(String(mfrId).toLowerCase()) >= 0;
}
// Era -> manufacturer id. Reads ERAS[era].manufacturer (already exists) and
// lowercases for the config-key match.
function _manufacturerOfEra(era) {
  if (!era || era === 'all') return null;
  if (typeof ERAS !== 'undefined' && ERAS[era] && ERAS[era].manufacturer) {
    return String(ERAS[era].manufacturer).toLowerCase();
  }
  return null;
}
// Item -> manufacturer id. Uses pd.manufacturer if set, else derives from era.
function _manufacturerOfItem(item) {
  if (!item) return null;
  if (item.manufacturer) return String(item.manufacturer).toLowerCase();
  // 2026-11-03 (PLAN_2026-11-03_NO_QUIET_MAKER): a hand-added item with no maker
  // saved has NO maker — it used to fall through 'Manual' -> postwar -> Lionel.
  if (String(item.era || '') === 'Manual') return null;
  var era = (typeof _itemEraKey === 'function') ? _itemEraKey(item) : ((item._era || item.era || '').toLowerCase());
  return _manufacturerOfEra(era);
}
// ── v0.9.1935 — "Also Sold As" ─────────────────────────────────────────────
// [stated] Brad 2026-10-13, on MTH's licensed "Lionel Corporation Tinplate"
// trains (made by MTH, MTH's own 11- numbers, the Lionel name on them): "we
// need to figure out how someone can find them either way because it is
// confusing." They had been typed onto the Lionel tab a SECOND time.
//
// A row is MADE by one maker — the tab it sits on (or its own Manufacturer
// cell); _manufacturerOfItem above is unchanged and still decides badges,
// saves and the Lionel-only steps. The master's optional "Also Sold As"
// column names any other maker whose name the product carries ("Lionel
// Corporation"; several are separated by ";"). One item, one row, found
// under EITHER maker: every maker FILTER asks rrRowAlsoSoldBy after its own
// test (the scan in also_sold_as_tests fails one that doesn't).
function rrAlsoSoldAsNames(row) {
  if (!row || !row.alsoSoldAs) return [];
  return String(row.alsoSoldAs).split(/\s*;\s*/).map(function (s) { return s.trim(); }).filter(Boolean);
}
function _rrMakerWord(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
// want: a maker in any of the shapes the filters hold ('lionel', 'Lionel',
// '3rd Rail'). A name counts when it IS that maker or starts with it
// ("Lionel Corporation" is Lionel).
function rrRowAlsoSoldBy(row, want) {
  var w = _rrMakerWord(want);
  if (!w) return false;
  return rrAlsoSoldAsNames(row).some(function (n) {
    var k = _rrMakerWord(n);
    return k === w || k.indexOf(w) === 0;
  });
}
if (typeof window !== 'undefined') { window.rrAlsoSoldAsNames = rrAlsoSoldAsNames; window.rrRowAlsoSoldBy = rrRowAlsoSoldBy; }
// ── 2026-11-24 (dashmaker) — THE Add screen's maker list ─────────────────────
// [stated] Brad 11:59 / 12:04 CT "yes" (PLAN_2026-11-24_DASH_AND_INDUSTRIAL_RAIL).
// Customer Bob: "Not even the manufacturer!" — the list held ONE maker per tab
// (ERAS[..].manufacturer), and "Other O Brands" names no maker of its own on
// purpose: its rows carry their own Manufacturer cell (Industrial Rail, KMT,
// Crown Model Products, RGS …), so none of them could ever be picked, although
// the maker filter (_wizRowFitsFilters → rrRowMakerWord) already understands a
// row's own maker. The list is now every maker the catalog HOLDS: the tabs'
// makers, then each row's own Manufacturer cell, then its "Also Sold As" names
// (a name a listed maker already covers — "Lionel Corporation" under Lionel —
// is not repeated; rrRowAlsoSoldBy matches it from the shorter name). Read from
// the loaded catalog and the full-catalog copy when it exists; built again only
// when either changes size. Names keep the catalog's own spelling.
var _rrMakerChoicesMemo = null;
function rrMakerChoices() {
  var lists = [];
  try { if (typeof state !== 'undefined' && Array.isArray(state.masterData)) lists.push(state.masterData); } catch (e) {}
  try { if (typeof _allErasSearchCache !== 'undefined' && Array.isArray(_allErasSearchCache)) lists.push(_allErasSearchCache); } catch (e) {}
  var sig = lists.map(function (l) { return l.length; }).join('|') + '|' + ((typeof ERAS !== 'undefined') ? Object.keys(ERAS).length : 0);
  if (_rrMakerChoicesMemo && _rrMakerChoicesMemo.sig === sig) return _rrMakerChoicesMemo.list.slice();
  var seen = {}, out = [];
  var put = function (name) {
    var n = String(name == null ? '' : name).trim(), k = _rrMakerWord(n);
    if (!k || seen[k]) return;
    seen[k] = 1; out.push(n);
  };
  if (typeof ERAS !== 'undefined') Object.keys(ERAS).forEach(function (k) { put(ERAS[k] && ERAS[k].manufacturer); });
  var alsoNames = [];
  lists.forEach(function (list) {
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (!r) continue;
      if (r.manufacturer) put(r.manufacturer);
      if (r.alsoSoldAs) rrAlsoSoldAsNames(r).forEach(function (n) { alsoNames.push(n); });
    }
  });
  alsoNames.forEach(function (n) {
    var k = _rrMakerWord(n);
    if (!k || Object.keys(seen).some(function (s) { return k.indexOf(s) === 0; })) return;   // already covered by a listed maker's name
    put(n);
  });
  out.sort(function (a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : (a.toLowerCase() > b.toLowerCase() ? 1 : 0); });
  _rrMakerChoicesMemo = { sig: sig, list: out };
  return out.slice();
}
if (typeof window !== 'undefined') window.rrMakerChoices = rrMakerChoices;
// 2026-11-24 (dashmaker, third review): a maker no TAB is made by — named only
// in its rows' own Manufacturer / Also Sold As cells (Industrial Rail, KMT on
// Other O Brands). Returns the catalogs (era keys) whose rows name it, or null
// when a tab IS made by that maker (the tab rule then answers, as always).
// Read from the loaded rows (state.masterData + the full-catalog copy).
// opts.shown: only state.masterData rows on catalogs What I Collect keeps on
// the shelf — the Master Catalog's own list.
// hotabs (2026-11-29, independent review): a maker that HAS a tab and ALSO has rows on a
// catalog with no maker of its own (Bowser: the Bowser HO tab + 4 O rows on Other O Brands;
// Bachmann: its tabs + 13 rows there) returns its own tabs PLUS those catalogs — each row
// there must name the maker (rowMaker) — so the O rows are not lost behind the new HO tab.
// No such rows → null, exactly as before.
function rrErasOfRowMaker(mfr, opts) {
  var w = _rrMakerWord(mfr);
  if (!w) return null;
  // hotabs (review): remembered per maker until a catalog list changes size (the rrMakerChoices
  // rule) — every maker with a tab now scans the rows, and this runs on each lookup.
  var _memoKey = null;
  if (!(opts && opts.shown)) {
    try {
      _memoKey = w + '|' + ((typeof state !== 'undefined' && state && Array.isArray(state.masterData)) ? state.masterData.length : -1) + '|'
        + ((typeof _allErasSearchCache !== 'undefined' && Array.isArray(_allErasSearchCache)) ? _allErasSearchCache.length : -1) + '|' + ((typeof ERAS !== 'undefined') ? Object.keys(ERAS).length : 0);
      var _memo = rrErasOfRowMaker._memo || (rrErasOfRowMaker._memo = {});
      if (Object.prototype.hasOwnProperty.call(_memo, _memoKey)) { var _m = _memo[_memoKey]; return _m ? _m.slice() : null; }
    } catch (eM) { _memoKey = null; }
  }
  var _res = (function () {
  var tabMade = [];
  try {
    if (typeof ERAS !== 'undefined') {
      var _ids = (typeof REAL_ERA_IDS !== 'undefined') ? REAL_ERA_IDS : Object.keys(ERAS);
      var _lk = (typeof LOOKUP_ONLY_ERAS !== 'undefined') ? LOOKUP_ONLY_ERAS : [];
      tabMade = _ids.filter(function (k) { return ERAS[k] && ERAS[k].manufacturer && _rrMakerWord(ERAS[k].manufacturer) === w && _lk.indexOf(k) < 0; });
    }
  } catch (e) {}
  var lists = [];
  try { if (typeof state !== 'undefined' && Array.isArray(state.masterData)) lists.push(state.masterData); } catch (e) {}
  if (!(opts && opts.shown)) { try { if (typeof _allErasSearchCache !== 'undefined' && Array.isArray(_allErasSearchCache)) lists.push(_allErasSearchCache); } catch (e) {} }
  var off = (opts && opts.shown && typeof _offShelfEras === 'function') ? _offShelfEras() : null;
  var out = [];
  lists.forEach(function (list) {
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (!r || !r._era || out.indexOf(r._era) >= 0) continue;
      if (off && off.has && off.has(r._era)) continue;
      if (tabMade.length) {   // only a catalog with no maker of its own, and only the row's own Manufacturer cell
        if (!(typeof ERAS !== 'undefined' && ERAS[r._era] && !ERAS[r._era].manufacturer)) continue;
        if (r.manufacturer && _rrMakerWord(r.manufacturer) === w) out.push(r._era);
        continue;
      }
      if ((r.manufacturer && _rrMakerWord(r.manufacturer) === w) || (r.alsoSoldAs && rrRowAlsoSoldBy(r, mfr))) out.push(r._era);
    }
  });
  if (tabMade.length) {
    if (!out.length) return null;
    var own = tabMade.filter(function (k) { return !(off && off.has && off.has(k)); });
    return own.concat(out);
  }
  return out;
  })();
  if (_memoKey) {
    try {
      if (Object.keys(rrErasOfRowMaker._memo).length > 200) rrErasOfRowMaker._memo = {};
      rrErasOfRowMaker._memo[_memoKey] = _res ? _res.slice() : null;
    } catch (eS) {}
  }
  return _res;
}
if (typeof window !== 'undefined') window.rrErasOfRowMaker = rrErasOfRowMaker;
// Brand LABEL for an item, derived from the master catalog (Lionel/MTH/Atlas/...).
// Single source of truth for 'what brand is this item' on every SAVE path.
// Returns '' when the item isn't in the catalog (manual entry) so callers fall back.
var _BRAND_LABELS = { lionel:'Lionel', mth:'MTH', atlas:'Atlas', menards:'Menards', '3rd rail':'3rd Rail', thirdrail:'3rd Rail', sunset:'3rd Rail', 'usa trains':'USA Trains', usatrains:'USA Trains', lgb:'LGB', williams:'Williams', weaver:'Weaver', rmt:'RMT', kline:'K-Line', 'k-line':'K-Line', 'k line':'K-Line', marx:'Marx', ives:'Ives', american:'American Flyer', 'american flyer':'American Flyer', 'ross custom switches':'Ross Custom Switches', gargraves:'GarGraves', 'bluford shops':'Bluford Shops', bluford:'Bluford Shops', roundhouse:'Roundhouse', blma:'BLMA', 'blma models':'BLMA', bowser:'Bowser', accurail:'Accurail', intermountain:'InterMountain', ihc:'IHC', branchline:'Branchline', stewart:'Stewart', tichy:'Tichy', 'red caboose':'Red Caboose', tyco:'Tyco', ahm:'AHM', walthers:'Walthers', athearn:'Athearn', 'broadway limited':'Broadway Limited', bli:'Broadway Limited', rapido:'Rapido', preiser:'Preiser', faller:'Faller', 'con-cor':'Con-Cor', concor:'Con-Cor' };   // rosstab: else the fallback saves "Ross custom switches" / "Gargraves"
function _brandLabel(key) {
  if (!key) return '';
  var k = String(key).toLowerCase().trim();
  return _BRAND_LABELS[k] || (k.charAt(0).toUpperCase() + k.slice(1));
}
function _brandOfItem(itemOrNum, variation, prefer) {
  // v0.9.1821: a third argument, the row the number came from, when the caller has one.
  var item = (itemOrNum && typeof itemOrNum === 'object') ? itemOrNum
    : ((typeof findMaster === 'function' && itemOrNum) ? findMaster(itemOrNum, variation, prefer || null) : null);
  if (!item) return '';
  var key = (typeof _manufacturerOfItem === 'function') ? _manufacturerOfItem(item) : null;
  if (!key) return '';
  // hotabs (2026-11-29): a row that names its own maker in its Manufacturer cell (Other O
  // Brands, Other HO Brands) keeps the catalog's spelling — "Central Valley", "Lee Town",
  // "Industrial Rail" — instead of the first-letter fallback ("Central valley"). A known
  // label still wins ("Bachmann", "IHC"); an all-lowercase cell still gets the fallback.
  var k = String(key).toLowerCase().trim();
  if (!_BRAND_LABELS[k] && item.manufacturer && /[A-Z]/.test(String(item.manufacturer))) return String(item.manufacturer).trim();
  return _brandLabel(key);
}
if (typeof window !== 'undefined') { window._brandOfItem = _brandOfItem; window._brandLabel = _brandLabel; }

// ── 2026-11-03: THE ONE RULE FOR AN ITEM'S MAKER ────────────────────────────
// PLAN_2026-11-03_NO_QUIET_MAKER ([stated] Brad: "we dont need to quielty fill
// anything. thats an issue"). An item's maker is, in this order:
//   1. the maker of its OWN catalog row — the row handed in (o.row), or, for a
//      copy, the row the copy itself points at (findMaster with the copy as the
//      preference: its Row ID / key / era / maker — never the bare number);
//   2. the maker the collector CHOSE (o.chosen: the Add screen's maker filter,
//      the "Who made this item?" step, a hand-added item's maker);
//   3. the maker already SAVED on the copy (o.copy.manufacturer);
//   4. otherwise '' — blank. Never the era on screen, never 'Lionel'.
// Every save and every list that writes a maker calls this; the scan in
// no_quiet_maker_tests fails a second way of doing it.
// The catalog row a saved COPY is tied to, or null. A copy is looked up ONLY
// when it names its own catalog (its saved Row ID, key or era — _preferEraOf),
// and the answer counts ONLY when it comes from that catalog. A copy that names
// nothing (a hand-added item, an old Want row with just a number) is never
// matched by number alone — 165,000 rows reuse numbers across makers.
function rrCopyCatalogRow(copy) {
  if (!copy || typeof copy !== 'object' || !copy.itemNum) return null;
  if (typeof findMaster !== 'function' || typeof _preferEraOf !== 'function') return null;
  var want = '';
  try { want = _preferEraOf(copy) || ''; } catch (e0) { want = ''; }
  if (!want) return null;
  try {
    var hit = findMaster(copy.itemNum, copy.variation || '', copy);
    if (!hit || String(hit._era || '') !== want) return null;
    // 2026-11-03 (found building PLAN_2026-11-03_OWN_SETS): a copy found by its
    // ERA alone (no saved Row ID or key) must also agree with the maker saved on
    // it. An add with no catalog row is saved with an era the collector may
    // never have chosen (the era on screen, else postwar), so an Atlas item
    // typed as 6464 would read as Lionel's postwar 6464.
    if (!copy.masterRowId && !copy.masterKey && copy.manufacturer && typeof rrMakerSame === 'function') {
      if (!rrMakerSame(rrMakerOf({ row: hit }), String(copy.manufacturer))) return null;
    }
    return hit;
  } catch (e) { return null; }
}
if (typeof window !== 'undefined') window.rrCopyCatalogRow = rrCopyCatalogRow;
function rrMakerOf(o) {
  o = o || {};
  var row = (o.row && typeof o.row === 'object') ? o.row : null;
  var copy = (o.copy && typeof o.copy === 'object') ? o.copy : null;
  if (!row && copy) row = rrCopyCatalogRow(copy);
  if (row) {
    var b = '';
    try { b = _brandOfItem(row); } catch (e2) { b = ''; }
    if (b) return b;
  }
  var chosen = String(o.chosen == null ? '' : o.chosen).trim();
  if (chosen) return chosen;
  if (copy && copy.manufacturer) return String(copy.manufacturer).trim();
  return '';
}
if (typeof window !== 'undefined') window.rrMakerOf = rrMakerOf;
// Is this saved copy tied to a catalog entry? Its saved Row ID or key says so,
// or its own catalog holds it (rrCopyCatalogRow). A hand-added item never is.
// Only an item that is NOT tied gets a Manufacturer line in Update Info and a
// place on the Check makers list — a catalog item's maker is its row's.
function rrCopyIsUnlinked(copy) {
  if (!copy || typeof copy !== 'object') return false;
  if (String(copy.era || '') === 'Manual') return true;
  if (copy.masterRowId || copy.masterKey) return false;
  return !rrCopyCatalogRow(copy);
}
// The makers to offer when the collector names one: the hand-entry list's
// common and full makers, any maker remembered on this device, then extras.
function rrKnownMakers(extra) {
  var out = [], seen = {};
  function add(m) { m = String(m == null ? '' : m).trim(); if (!m) return; var k = m.toLowerCase(); if (seen[k]) return; seen[k] = 1; out.push(m); }
  try { var c = (typeof window !== 'undefined' && window.MANUAL_MANUFACTURERS) || {}; (c.common || []).forEach(add); (c.all || []).forEach(add); } catch (e) {}
  try { ((typeof rrCustomMakers === 'function') ? rrCustomMakers() : []).forEach(add); } catch (e2) {}   // makerlist: the account's remembered makers (config.js)
  (extra || []).forEach(add);
  return out;
}
if (typeof window !== 'undefined') { window.rrCopyIsUnlinked = rrCopyIsUnlinked; window.rrKnownMakers = rrKnownMakers; }
// 2026-11-29 (roadnames, PLAN_2026-11-29_ROAD_NAMES_AND_DUPLICATE.md; customer Paul
// Harris: "I'm getting tired of typing 'GTW/Grand Trunk Western' over and over").
// THE road names to offer when a member types one — the Add steps' hand-entry box
// and Update Info's Road Name line both ask HERE (a field behaves the same everywhere):
//   1. the member's OWN road names, read from his rows on every list, most-used
//      first — what he typed is already on his sheet, so "remember my entries"
//      needs no store of its own and follows the account to every device;
//   2. then the catalog's road names for the maker he named (never the whole
//      catalog's list — one railroad is spelled many ways across 170,000 rows).
// Twins differing only in case or spacing are offered once. `extra` (this item's
// own value) is always kept. Suggestions only — the box stays free text.
var _rrRoadIdx = { ref: null, n: -1, byBrand: null };
function _rrRoadKey(v) { return String(v == null ? '' : v).trim().replace(/\s+/g, ' ').toLowerCase(); }
function _rrCatalogRoadsByBrand() {
  var rows = (typeof state !== 'undefined' && state && ((state.masterAllRows && state.masterAllRows.length) ? state.masterAllRows : state.masterData)) || [];
  if (_rrRoadIdx.byBrand && _rrRoadIdx.ref === rows && _rrRoadIdx.n === rows.length) return _rrRoadIdx.byBrand;
  var by = {};
  var nonRoad = (typeof _NON_ROAD_TABS !== 'undefined' && _NON_ROAD_TABS) || {};
  // review 2026-11-29 (a phone with the whole catalog): a row's maker is decided by
  // its tab and era, and on the "Other … Brands" tabs by its own Manufacturer cell —
  // so it is worked out ONCE per (tab, era, cell) through THE maker rule, not per row.
  var makerOf = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!r) continue;
    var road = String(r.roadName == null ? '' : r.roadName).trim();
    if (!road || (r._tab && nonRoad[r._tab])) continue;
    if (typeof _isLikelyRoadName === 'function' && !_isLikelyRoadName(road)) continue;
    var cell = String(r.manufacturer == null ? '' : r.manufacturer).trim();
    var era = String(r._era || '');
    // a row with no era stamp (or 'all') and no Manufacturer cell is answered from its
    // own number (_itemEraKey) — never shared through the shortcut (review round 2)
    var shareable = !!cell || (era && era !== 'all');
    var mk = shareable ? (r._tab || '') + '\u0001' + era + '\u0001' + cell : null;
    var b = shareable ? makerOf[mk] : undefined;
    if (b === undefined) {
      try { b = rrMakerOf({ row: r }) || ''; } catch (e) { b = ''; }   // THE maker rule (rrMakerOf), from the row itself
      if (shareable) makerOf[mk] = b;
    }
    if (!b) continue;
    var slot = by[b] || (by[b] = { list: [], seen: {} });
    var k = _rrRoadKey(road);
    if (!slot.seen[k]) { slot.seen[k] = 1; slot.list.push(road); }
  }
  _rrRoadIdx = { ref: rows, n: rows.length, byBrand: by };
  return by;
}
function rrRoadNameChoices(maker, extra) {
  var out = [], seen = {};
  function add(v) { var s = String(v == null ? '' : v).trim().replace(/\s+/g, ' '); if (!s) return; var k = s.toLowerCase(); if (seen[k]) return; seen[k] = 1; out.push(s); }
  // 1. his own, most-used first (then A-Z)
  var count = {}, spell = {};
  var lists = (typeof state !== 'undefined' && state) ? [state.personalData, state.wantData, state.upgradeData, state.forSaleData, state.soldData] : [];
  lists.forEach(function (x) {
    var arr = Array.isArray(x) ? x : (x && typeof x === 'object') ? Object.keys(x).map(function (k) { return x[k]; }) : [];
    arr.forEach(function (rec) {
      var s = String((rec && rec.roadName) || '').trim().replace(/\s+/g, ' ');
      if (!s) return;
      var k = s.toLowerCase();
      count[k] = (count[k] || 0) + 1;
      if (!spell[k]) spell[k] = s;
    });
  });
  (extra || []).forEach(add);
  Object.keys(count).sort(function (a, b) { return (count[b] - count[a]) || spell[a].localeCompare(spell[b]); })
    .forEach(function (k) { add(spell[k]); });
  // 2. the catalog's, for the maker he named — none when no maker (or "Other / Unknown")
  var m = String(maker == null ? '' : maker).trim();
  if (m && !/^other\b|unknown/i.test(m) && typeof rrMakerSame === 'function') {
    var by = _rrCatalogRoadsByBrand();
    var cat = [];
    Object.keys(by).forEach(function (b) { if (rrMakerSame(b, m)) cat = cat.concat(by[b].list); });
    cat.sort(function (a, b) { return a.localeCompare(b, undefined, { sensitivity: 'base' }); }).forEach(add);
  }
  return out;
}
if (typeof window !== 'undefined') window.rrRoadNameChoices = rrRoadNameChoices;
// 2026-11-03 (PLAN_2026-11-03_OWN_SETS): the pieces saved with a My Sets row —
// the owned copies that carry its Group ID (never matched by a set number).
function rrMySetItems(ms) {
  var gid = String((ms && ms.groupId) || '').trim();
  if (!gid || typeof state === 'undefined' || !state || !state.personalData) return [];
  return Object.keys(state.personalData).map(function (k) { return state.personalData[k]; })
    .filter(function (pd) { return pd && pd.owned !== false && String(pd.groupId || '').trim() === gid; });
}
// Who made a My Sets row's set. 2026-11-07 ([stated] Brad "Yes" — PLAN_2026-11-07
// _SET_MAKER): the maker saved ON the set (column O — chosen on the "My set isn't
// listed" form, or in the set's Edit) comes first. A set saved before that, or a
// catalog set (O blank), still answers with its pieces' maker (the one maker
// rule — the set catalog has no maker column). '' when none is known.
// Every "Made by" line, the Sets list and its search ask THIS.
function rrMySetMaker(ms) {
  var saved = String((ms && ms.manufacturer) || '').trim();
  if (saved) return saved;
  var items = rrMySetItems(ms);
  for (var i = 0; i < items.length; i++) {
    var m = '';
    try { m = rrMakerOf({ copy: items[i] }); } catch (e) { m = ''; }
    if (m) return m;
  }
  return '';
}
if (typeof window !== 'undefined') { window.rrMySetItems = rrMySetItems; window.rrMySetMaker = rrMySetMaker; }

// ── Session 121 ─ the era an item belongs to ─────────────────────────────────
function _itemEraKey(item) {
  // Returns canonical era key (pw / mpc / mod / atlas / etc.) for any item that
  // has an itemNum. Tries item.era first (personalData carries it), falls back
  // to an O(1) master-catalog lookup via findMaster().
  if (!item) return null;
  // v0.9.1157 (Brad: "why do the filters not work" — Atlas rows badged LIONEL
  // while filtered to Lionel / O Gauge / Modern). The row already KNOWS its era:
  // every master / set / catalog row is stamped with `_era` by the loader, from
  // the tab it was read out of. That is a fact, not a guess.
  //
  // This function used to walk straight past that stamp to a findMaster()
  // lookup BY NUMBER — and catalog numbers are NOT unique across makers. Atlas
  // 3300 found Lionel Pre-War 3300 (a Summer Trolley Trailer) and answered
  // 'prewar', so _manufacturerOfItem answered 'lionel'. That single wrong
  // answer both mis-badged the row AND let it through a Lionel-only chip
  // filter, because both read from the same helper.
  //
  // Same bug class as AUDIT_QUESTIONS §5: treating a number as an identity.
  // The by-number lookup stays below as the fallback for rows carrying no
  // stamp of their own (manual / personal entries).
  if (item._era) {
    var e_ = String(item._era).toLowerCase().trim();
    // 'all' is the meta-era, not a real one — a row stamped 'all' (the
    // phase-6 fallback path) has no era of its own, so let it fall through.
    if (e_ && e_ !== 'all' && typeof ERAS !== 'undefined' && ERAS[e_]) return e_;
  }
  if (item.era) {
    var e = (item.era || '').toLowerCase().trim();
    if (typeof ERAS !== 'undefined' && ERAS[e]) return e;
    if (e === 'postwar' || e === 'post-war' || e === 'manual') return 'pw';
    if (e === 'modern' || e === 'mod') return 'mod';
    if (e === 'mpc') return 'mpc';
    if (typeof ERAS !== 'undefined') {
      var keys = Object.keys(ERAS);
      for (var i = 0; i < keys.length; i++) {
        if (ERAS[keys[i]].label && ERAS[keys[i]].label.toLowerCase() === e) return keys[i];
      }
    }
  }
  if (item.itemNum && typeof findMaster === 'function') {
    var m = findMaster(item.itemNum, item.variation, item);   // v0.9.1821: whatever the row itself knows (maker, key, period) rides along
    if (m && m._era) return m._era;
  }
  return null;
}
// v0.9.1796: _pdEraEnabled and _filterByEraPref are GONE, on purpose. Their
// only callers ran the user's OWN rows — owned, wanted, for sale, sold —
// through What I Collect, which is how a man with 223 items was shown cards
// about 29 of them. The preference narrows the catalog shelf (_offShelfEras);
// it has no say over rows the user put there himself. own_rows_tests fails if
// either name comes back anywhere in app/.

// ── Session 125 ─ Type-filter dropdown helper ───────────────────────────────
// Returns the subset of canonical TYPE_BUCKETS that actually have at least one
// item in the current era's masterData. Replaces hardcoded lists like
//   (window.TYPE_BUCKETS || []).map(b => b.label)
// in browse.js + wizard.js so Atlas/MTH eras don't show Lionel-only types like
// Tender, Trolley, Operating Freight when those eras have none of them.
// Preserves the canonical (alphabetical-by-short-label) order from TYPE_BUCKETS.
function _bucketsInCurrentEra() {
  if (!state || !state.masterData || !state.masterData.length) {
    // Before data loads, fall back to all buckets so dropdowns aren't empty.
    return (window.TYPE_BUCKETS || []).map(function(b){ return b.label; });
  }
  if (typeof getTypeBucketLabel !== 'function') {
    return (window.TYPE_BUCKETS || []).map(function(b){ return b.label; });
  }
  var present = Object.create(null);
  for (var i = 0; i < state.masterData.length; i++) {
    var lbl = getTypeBucketLabel(state.masterData[i]);
    if (lbl) present[lbl] = true;
  }
  return (window.TYPE_BUCKETS || [])
    .filter(function(b){ return present[b.label]; })
    .map(function(b){ return b.label; });
}

// ── Catalog loading status (Tiers 1-3): pill, auto-recover, stall banner ──
var _catWatchTimer = null, _catWatchStart = 0, _catLastLoaded = -1, _catProgressAt = 0;
function _catalogReady() {
  return !!(typeof state !== 'undefined' && state.masterData && state.masterData.length > 0);
}
function _wizRelookupIfOpen() {
  try {
    if (typeof wizard !== 'undefined' && wizard && wizard.data && document.getElementById('wiz-match') && typeof lookupItem === 'function') {
      lookupItem(wizard.data.itemNum || '');
    }
  } catch(e) {}
}
function _catalogLoadingBegin() {
  if (_catalogReady()) return;       // already have a catalog to search
  if (_catWatchTimer) return;        // already watching
  _catWatchStart = Date.now(); _catProgressAt = Date.now(); _catLastLoaded = -1;
  _catalogPillShow();
  _catWatchTimer = setInterval(_catalogLoadingTick, 700);
}
function _catalogLoadingTick() {
  if (_catalogReady()) { _catalogLoadingEnd(true); return; }
  var le = (typeof state !== 'undefined' && state.loading) ? state.loading.allEras : null;
  var loaded = le ? le.loaded : 0;
  if (loaded !== _catLastLoaded) { _catLastLoaded = loaded; _catProgressAt = Date.now(); _catalogStallBanner(false); }
  _catalogPillShow();
  // Stalled = no era completed for 14s (and at least 10s in) -> offer refresh.
  if (Date.now() - _catProgressAt > 14000 && Date.now() - _catWatchStart > 10000) _catalogStallBanner(true);
}
function _catalogLoadingEnd(ready) {
  if (_catWatchTimer) { clearInterval(_catWatchTimer); _catWatchTimer = null; }
  _catalogPillHide();
  _catalogStallBanner(false);
  if (ready) _wizRelookupIfOpen();
}
function _catalogPillShow() {
  if (document.getElementById('cat-stall-banner')) return; // banner replaces pill
  var pill = document.getElementById('cat-loading-pill');
  if (!pill) {
    pill = document.createElement('div');
    pill.id = 'cat-loading-pill';
    pill.style.cssText = 'position:fixed;bottom:calc(1.1rem + var(--rr-safe-b, 0px));left:50%;transform:translateX(-50%);z-index:9998;background:var(--surface2,#222);border:1px solid var(--border,#444);border-radius:20px;padding:0.5rem 1rem;font-size:0.82rem;color:var(--text-mid,#ccc);box-shadow:0 4px 16px rgba(0,0,0,0.35);display:flex;align-items:center;gap:0.5rem;max-width:90vw';
    document.body.appendChild(pill);
  }
  var le = (typeof state !== 'undefined' && state.loading) ? state.loading.allEras : null;
  var prog = (le && le.total) ? (' ' + le.loaded + ' of ' + le.total) : '';
  // v0.9.883 (Brad): the pill used to RECREATE its spinner + text every
  // 700ms tick, forcing a repaint loop for the whole catalog load \u2014 it
  // made the (translucent) crop screen flicker on phones. Build the
  // spinner once; only touch the text node when the count changes.
  var txt = document.getElementById('cat-loading-pill-txt');
  if (!txt) {
    pill.innerHTML = '<span style="display:inline-block;width:12px;height:12px;border:2px solid var(--accent,#f05008);border-top-color:transparent;border-radius:50%;animation:spin 0.7s linear infinite"></span><span id="cat-loading-pill-txt"></span>';
    txt = document.getElementById('cat-loading-pill-txt');
  }
  var msg = 'Loading your catalog' + prog + '\u2026';
  if (txt && txt.textContent !== msg) txt.textContent = msg;
}
function _catalogPillHide() {
  var pill = document.getElementById('cat-loading-pill');
  if (pill && pill.parentNode) pill.parentNode.removeChild(pill);
}
function _catalogStallBanner(show) {
  var b = document.getElementById('cat-stall-banner');
  if (show) {
    if (b) return;
    _catalogPillHide();
    b = document.createElement('div');
    b.id = 'cat-stall-banner';
    b.onclick = function() { location.reload(); };
    b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;background:#7a1f1f;color:#fff;font:600 0.9rem/1.4 sans-serif;padding:0.85rem 1rem;padding-bottom:calc(0.85rem + var(--rr-safe-b, 0px));text-align:center;cursor:pointer';
    b.textContent = '\u26A0\uFE0F Your catalog is taking a while to load \u2014 tap here to refresh.';
    document.body.appendChild(b);
  } else if (b && b.parentNode) {
    b.parentNode.removeChild(b);
  }
}

// ── Switch era: swap tabs, clear caches, reload ──
async function switchEra(era) {
  if (!ERAS[era]) return;
  if (typeof _catalogLoadingBegin === 'function') _catalogLoadingBegin();
  // Session 116: 'all' is the meta-era — orchestrate all real eras.
  if (era === 'all') return loadAllErasMode();

  _currentEra = era;
  localStorage.setItem('lv_era', era);
  _applyEraTabs(era);
  // Reset state data — per-era IDB caches stay intact so other eras
  // can still hydrate quickly when the user comes back to them.
  state.masterData = [];
  _rebuildMasterIndex();
  state.setData = [];
  state.companionData = [];
  state.partnerMap = {};
  state.catalogRefData = [];
  state.isRefData = [];
  // (The browse page's #era-select dropdown is gone — the hierarchy chips
  // replaced it — so there is nothing to sync here any more; v0.9.1708.)
  // Reload data
  showLoading();
  showToast('Switching to ' + ERAS[era].label + ' era…');
  try {
    await loadMasterData();
    if (SHEET_TABS.sets) await loadSetData();
    if (SHEET_TABS.companions) await loadCompanionData();
    if (SHEET_TABS.companions || SHEET_TABS.sets) buildPartnerMap();
    await loadCatalogRefData();
    if (SHEET_TABS.instrSheets) await loadISRefData();
    await loadPersonalData();
    populateFilters();
    // If a cross-era search was in flight, re-apply the search term now that data is loaded
    if (state._pendingSearch) {
      var _ps = state._pendingSearch;
      state._pendingSearch = null;
      state.filters.search = _ps.toLowerCase();
      var _sInput = document.getElementById('browse-search');
      if (_sInput) _sInput.value = _ps;
      if (typeof showPage === 'function') showPage('browse');
    }
    // Session 127: cross-scope search click-through — open the requested item's
    // detail page after the new era's data finishes loading.
    if (state._pendingOpen) {
      var _po = state._pendingOpen;
      state._pendingOpen = null;
      var _idx = (state.masterData || []).findIndex(function(m) {
        if (!m) return false;
        if (typeof normalizeItemNum === 'function') {
          if (normalizeItemNum(m.itemNum) !== normalizeItemNum(_po.itemNum)) return false;
        } else if ((m.itemNum || '') !== _po.itemNum) {
          return false;
        }
        if (_po.variation === '' || _po.variation == null) return true;
        return (m.variation || '') === _po.variation;
      });
      if (_idx >= 0 && typeof showItemDetailPage === 'function') {
        if (typeof showPage === 'function') showPage('browse');
        // v0.9.1761: say which copy, so the page's buttons cannot pick another.
        showItemDetailPage(_idx, _po.inventoryId
          || (typeof rrCopyInvFor === 'function' ? rrCopyInvFor(_po.itemNum, _po.variation) : ''));
      }
    }
    if (typeof renderBrowse === 'function') renderBrowse();
    if (typeof buildDashboard === 'function') buildDashboard();
    showToast(ERAS[era].label + ' era loaded — ' + (state.masterData||[]).length + ' items');
  } catch(e) { console.error('[switchEra]', e); showToast(rrSaveError(e, 'the catalog switch'), 5000, true); }
}

// ── Load 'All Collection' meta-era ────────────────────────────────
// Session 116: hydrates state.masterData (and set/catalog/IS/companion
// data) from per-era IDB caches in parallel, then sequentially refreshes
// each era from Sheets in the background. Each item is tagged with
// `_era` so renderers can show era badges or filter when desired.
//
// UX: dashboard + collection light up in ~1-2s from cache. Refresh
// happens in the background — user is already clicking around while
// each era's fresh data lands and triggers a re-render.
// v0.9.1818: THE decision "which cached catalogs need the sheet again". One
// function so the parallel master loop and the sequential sets/catalogs loop
// cannot disagree, and so catalog_refresh_gate_tests can run the real rule.
// A maker is refreshed when it did not come from the cache, when its stamp is
// zero (the Master Version changed — v1801 — or it was never fetched), or when
// its stamp is older than CATALOG_REFRESH_MAX_AGE_DAYS (config.js).
function _rrCatalogsToRefresh(eras, hydratedEras, now) {
  var days = (typeof CATALOG_REFRESH_MAX_AGE_DAYS === 'number') ? CATALOG_REFRESH_MAX_AGE_DAYS : 7;
  var maxAgeMs = days * 86400000;
  return (eras || []).filter(function (e) {
    if (!hydratedEras || !hydratedEras.has(e)) return true;
    var ts = 0; try { ts = parseInt(localStorage.getItem('lv_master_cache_ts_' + e) || '0', 10) || 0; } catch (eTs) {}
    return !ts || (now - ts) > maxAgeMs;
  });
}
if (typeof window !== 'undefined') window._rrCatalogsToRefresh = _rrCatalogsToRefresh;

async function loadAllErasMode() {
  // v0.9.1873: a catalog-shape bump marks the saved catalogs stale BEFORE
  // _rrCatalogsToRefresh reads their stamps below (the single-era loader runs
  // the same rule; whichever runs first does it, the other finds it done).
  if (typeof _rrCatalogShapeCheck === 'function') { try { _rrCatalogShapeCheck(); } catch (eSC) {} }
  _currentEra = 'all';
  localStorage.setItem('lv_era', 'all');
  if (typeof _catalogLoadingBegin === 'function') _catalogLoadingBegin();
  _applyEraTabs('all'); // SHEET_TABS gets pw fallback for bystander code

  // Reset state — we're about to rebuild it cross-era
  state.masterData = [];
  state.setData = [];
  state.companionData = [];
  state.partnerMap = {};
  state.catalogRefData = [];
  state.isRefData = [];
  _rebuildMasterIndex();

  showLoading();
  showToast('Loading your Master Catalog…');

  // Step 1: Hydrate from per-era IDB caches in parallel for instant
  // first paint. Each cache may or may not exist depending on whether
  // the user has visited that era before.
  var realEras = (typeof REAL_ERA_IDS !== 'undefined' && Array.isArray(REAL_ERA_IDS))
    ? REAL_ERA_IDS.slice()
    : ['pw', 'mpc', 'prewar', 'atlas', 'mth_o', 'mth_ho', 'mth_s', 'mth_tinplate', 'mth_g'];
  // v0.9.928: only load the eras the user actually collects (Manufacturers +
  // Scales + Lionel-era prefs). Big startup speedup for focused collectors.
  // Guarded: if the filter would empty the list, or throws, load everything so
  // the app is never blank.
  try {
    if (typeof _isEraEnabled === 'function') {
      var _wantedEras = _erasToLoad(realEras);   // v0.9.1796: ticked ∪ owned
      if (_wantedEras.length) realEras = _wantedEras;
    }
  } catch (e) { console.warn('[loadAllErasMode] era-pref filter failed; loading all:', e); }
  var hydrated = 0;
  var hydratedEras = new Set();   // v0.9.1818: which makers came from the cache
  try {
    var masterCaches = await Promise.all(realEras.map(function(e) {
      return idbGet('lv_master_cache_' + e).catch(function() { return null; });
    }));
    masterCaches.forEach(function(arr, i) {
      if (Array.isArray(arr) && arr.length) {
        var era = realEras[i];
        // Tag each row with its era of origin
        arr.forEach(function(m) { if (!m._era) m._era = era; });
        state.masterData = state.masterData.concat(arr);
        hydrated++;
        hydratedEras.add(era);
      }
    });
    // Hydrate set/catalog/IS/companion from localStorage caches in
    // parallel as well (they're small, fast to JSON.parse).
    realEras.forEach(function(era) {
      try {
        var s = localStorage.getItem('lv_set_cache_' + era);
        if (s) {
          var arr = JSON.parse(s);
          if (Array.isArray(arr)) { arr.forEach(function(x){ if (!x._era) x._era = era; }); state.setData = state.setData.concat(arr); }
        }
        var c = localStorage.getItem('lv_catalog_ref_cache_' + era);
        if (c) {
          var carr = JSON.parse(c);
          if (Array.isArray(carr)) { carr.forEach(function(x){ if (!x._era) x._era = era; }); state.catalogRefData = state.catalogRefData.concat(carr); }
        }
        var ix = localStorage.getItem('lv_is_ref_cache_' + era);
        if (ix) {
          var iarr = JSON.parse(ix);
          if (Array.isArray(iarr)) { iarr.forEach(function(x){ if (!x._era) x._era = era; }); state.isRefData = state.isRefData.concat(iarr); }
        }
        var co = localStorage.getItem('lv_companion_cache_' + era);
        if (co) {
          var carr2 = JSON.parse(co);
          if (Array.isArray(carr2)) { carr2.forEach(function(x){ if (!x._era) x._era = era; }); state.companionData = state.companionData.concat(carr2); }
        }
      } catch (e) { /* skip stale cache */ }
    });
    _rebuildMasterIndex();
    if (state.companionData.length || state.setData.length) buildPartnerMap();
    // Personal data is already cross-era; load it once.
    await loadPersonalData();
    // v0.9.1796: now that we KNOW what is owned, make sure those catalogs are
    // in — covers the first start after this release and a brand-new device.
    _ensureOwnedErasLoaded();
    populateFilters();
    // Session 117: cross-era search — if a search term was queued from
    // _searchInOtherEra('all', ...), apply it now so the user lands on
    // results across every era without typing again.
    if (state._pendingSearch) {
      var _ps = state._pendingSearch;
      state._pendingSearch = null;
      state.filters.search = _ps.toLowerCase();
      var _sInput = document.getElementById('browse-search');
      if (_sInput) _sInput.value = _ps;
      if (typeof showPage === 'function') showPage('browse');
    }
    // Session 127: cross-scope search click-through — open the requested item's
    // detail page after the new era's data finishes loading.
    if (state._pendingOpen) {
      var _po = state._pendingOpen;
      state._pendingOpen = null;
      var _idx = (state.masterData || []).findIndex(function(m) {
        if (!m) return false;
        if (typeof normalizeItemNum === 'function') {
          if (normalizeItemNum(m.itemNum) !== normalizeItemNum(_po.itemNum)) return false;
        } else if ((m.itemNum || '') !== _po.itemNum) {
          return false;
        }
        if (_po.variation === '' || _po.variation == null) return true;
        return (m.variation || '') === _po.variation;
      });
      if (_idx >= 0 && typeof showItemDetailPage === 'function') {
        if (typeof showPage === 'function') showPage('browse');
        // v0.9.1761: say which copy, so the page's buttons cannot pick another.
        showItemDetailPage(_idx, _po.inventoryId
          || (typeof rrCopyInvFor === 'function' ? rrCopyInvFor(_po.itemNum, _po.variation) : ''));
      }
    }
    if (typeof renderBrowse === 'function') renderBrowse();
    if (typeof buildDashboard === 'function') buildDashboard();
  } catch (e) {
    console.warn('[loadAllErasMode] cache hydration error:', e);
  }

  if (hydrated === 0) {
    showToast('Loading your Master Catalog from your sheet — first time may take ~15s…', 5000);
  } else {
    showToast('Master Catalog loaded. Refreshing in the background…', 3500);
  }

  // Step 2: Sequentially refresh each era from Sheets in the background
  // while the user is already interacting. Each era's fresh data
  // replaces the cached version of that era only — other eras stay
  // intact. The _skipBackgroundRefresh flag suppresses the loaders'
  // own stale-while-revalidate background refresh so a late .then()
  // can't clobber the wrong era's data.
  (async function refreshAllErasInBackground() {
    var savedEra = _currentEra;
    var savedTabs = Object.assign({}, SHEET_TABS);
    window._skipBackgroundRefresh = true;

    // v0.9.972 (Brad): fault-tolerant catalog refresh. Was Promise.all of all
    // eras at once — all-or-nothing, so one Google throttle dumped every
    // success, and a catalog that failed was silently missing all session
    // (the "10-2204 not in catalog" bug). Now:
    //   • 4 at a time — ducks Google's burst throttling in the first place
    //   • each era succeeds or fails on its own; a failure keeps the cached
    //     copy on screen instead of dropping the catalog
    //   • failed eras keep retrying after the rest are done (15s, 30s, 45s…
    //     up to 5 rounds) until every catalog is fresh — per Brad: "keep
    //     going till all are successful"
    //   • anything that still won't refresh gets a visible toast, not a
    //     buried console line
    // ── v0.9.1818 (release readiness S3, MEASURED 2026-09-27) ────────────
    // Every start re-downloaded all 44 makers from the sheet — 28 requests,
    // ~12 s, seven reindex+repaint freezes between 8.5 s and 23 s — whether
    // anything had changed or not. The app already knows when something
    // changed: the Master Version row (v1801) zeroes every catalog stamp.
    // So: read the version FIRST (one small request), then refresh ONLY the
    // makers whose stamp is zero (version changed / never fetched), that did
    // not come from the cache, or whose stamp is older than
    // CATALOG_REFRESH_MAX_AGE_DAYS (config.js). A normal start refreshes
    // nothing. ONE decision, written once: refreshEras drives both the
    // parallel master loop and the sequential sets/catalogs/IS loop below.
    try { if (typeof _loadMasterVersion === 'function') await _loadMasterVersion(); } catch (eMV) {}
    var refreshEras = _rrCatalogsToRefresh(realEras, hydratedEras, Date.now());
    console.log('[loadAllErasMode] catalogs to refresh: ' + refreshEras.length + ' of ' + realEras.length
      + (refreshEras.length ? ' (' + refreshEras.join(', ') + ')' : ' — all current'));
    if (!refreshEras.length) {
      window._skipBackgroundRefresh = false;
      if (state.loading && state.loading.allEras) { state.loading.allEras.refreshing = false; if (typeof _renderAllLoadingIndicator === 'function') _renderAllLoadingIndicator(); }
      try { if (typeof rrWarmStale === 'function') rrWarmStale(); } catch (eWarm0) {}
      return;
    }
    state.loading = state.loading || {};
    state.loading.allEras = { total: refreshEras.length, loaded: 0, refreshing: true };
    if (typeof _renderAllLoadingIndicator === 'function') _renderAllLoadingIndicator();
    var _phase6OK = false;
    var _eraFailed = [];
    function _sleepMs(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

    // ── THE HOLDING PEN (v0.9.1710, startup perf) ─────────────────────────
    //
    // A maker that landed used to swap its rows in, reindex the whole catalog
    // and repaint, on its own, immediately. With 43 makers that is ~40 of
    // those, and over Brad's 147,970-row catalog each one costs ~70ms of
    // FROZEN screen — the 3s the deferred-render work (v0.9.1706) measured
    // and left alone.
    //
    // The three steps must stay TOGETHER — see the v0.9.1236 note inside
    // _applyPendingEras — but they need not run once per maker. Landed rows
    // wait here and are applied in ONE batch every _ERA_APPLY_MS, and once
    // more the moment a round ends. Four makers are always in flight, so most
    // land inside the same window and share a single reindex.
    //
    // Nothing else reads the pen: until a batch is applied, state.masterData
    // holds exactly what it held before — that maker's CACHED rows, which is
    // what was on screen a moment ago. The only thing that changes is that a
    // fresh maker appears up to half a second later, during a phase that is
    // already showing "loading more eras 2/7".
    var _ERA_APPLY_MS = 500;
    var _eraPen = new Map();       // era -> its deduped rows, waiting
    var _eraPenTimer = null;
    function _applyPendingEras() {
      if (_eraPenTimer) { clearTimeout(_eraPenTimer); _eraPenTimer = null; }
      if (!_eraPen.size) return 0;
      var pending = _eraPen; _eraPen = new Map();
      var drop = new Set(pending.keys());
      var incoming = [];
      pending.forEach(function (rows) { for (var i = 0; i < rows.length; i++) incoming.push(rows[i]); });
      // Swap in these makers' slices — every other maker's rows stay untouched.
      state.masterData = (state.masterData || []).filter(function (m) { return !drop.has(m._era); }).concat(incoming);
      // v0.9.1236 (identity audit): that line MOVES these makers' blocks to the
      // end of the array, so every row at or after them changes index. The
      // rendered browse rows carry their index baked into their onclick, and
      // the app invites the user to keep working while eras load ("loading
      // more eras 2/7"). Clicking a row during that window opened a different
      // item — and answering "yes, I own this" filed the wrong one. Rebuilding
      // here also bumps _rrDataRev, which is what tells the browse render its
      // cached DOM is stale; the length-based fingerprint cannot see a
      // reorder. Swap, reindex, repaint: one step, never split.
      if (typeof _rebuildMasterIndex === 'function') _rebuildMasterIndex();
      // v0.9.1251 (finding 13): repaint the VISIBLE tab, not just the Items
      // list — the sub-tabs bake the same masterData index into their rows.
      if (typeof rrRepaintBrowse === 'function') rrRepaintBrowse();
      else if (typeof renderBrowse === 'function') renderBrowse();
      try { window._rrEraApplies = (window._rrEraApplies || 0) + 1; } catch (e) {}   // what the stopwatch counts
      return drop.size;
    }

    async function _refreshOneEra(_era) {
      var rows = await _fetchMasterTabs(_era);
      if (!rows || !rows.length) throw new Error('no rows returned');   // empty = failure: never cache a blank catalog over a good one
      var deduped = _deduplicateMaster(rows);
      deduped.forEach(function(m) { m._era = _era; });
      idbSet('lv_master_cache_' + _era, deduped);
      try { localStorage.setItem('lv_master_cache_ts_' + _era, Date.now().toString()); } catch(e) {}
      // Into the pen; applied with everything else that lands in this window.
      // The timer is started by the FIRST maker of a window only, so a batch
      // can never be starved by a steady trickle of arrivals.
      _eraPen.set(_era, deduped);
      if (!_eraPenTimer) _eraPenTimer = setTimeout(_applyPendingEras, _ERA_APPLY_MS);
      // The counter measures makers fetched, which is what the indicator has
      // always shown; their rows reach the screen within _ERA_APPLY_MS.
      if (state.loading && state.loading.allEras) {
        state.loading.allEras.loaded++;
        if (typeof _renderAllLoadingIndicator === 'function') _renderAllLoadingIndicator();
      }
    }
    try {
      var _queue = refreshEras.slice();   // v0.9.1818: only what is out of date
      async function _worker() {
        while (_queue.length) {
          var _era = _queue.shift();
          try { await _refreshOneEra(_era); }
          catch (e) { console.warn('[loadAllErasMode] ' + _era + ' refresh failed (will retry):', e && e.message); _eraFailed.push(_era); }
        }
      }
      await Promise.all([_worker(), _worker(), _worker(), _worker()]);
      // v0.9.1710: nothing waits on the timer once the round is over. The
      // flush reindexes itself; the bare rebuild is for the case where the pen
      // was already empty (every maker failed, or the last batch just landed).
      if (!_applyPendingEras()) _rebuildMasterIndex();
      _phase6OK = true;
      if (state.loading && state.loading.allEras) {
        state.loading.allEras.refreshing = false;
        if (typeof _renderAllLoadingIndicator === 'function') _renderAllLoadingIndicator();
      }
      // Show fresh master data right away while sets/companions continue below.
      if (typeof renderBrowse === 'function') renderBrowse();
    } catch (e) {
      console.warn('[loadAllErasMode] catalog refresh crashed, falling back to sequential:', e);
      if (state.loading && state.loading.allEras) {
        state.loading.allEras.refreshing = false;
        if (typeof _renderAllLoadingIndicator === 'function') _renderAllLoadingIndicator();
      }
    }
    // Straggler loop: after the rest are loaded, keep retrying the failures
    // until all are successful (or 5 rounds, so a dead connection doesn't
    // hammer forever — cached copies stay on screen and next start retries).
    if (_phase6OK && _eraFailed.length) {
      (async function _retryFailedEras() {
        for (var round = 1; round <= 5 && _eraFailed.length; round++) {
          await _sleepMs(15000 * round);
          // Stop only on a REAL era switch (the sequential loop below toggles
          // _currentEra temporarily while _skipBackgroundRefresh is true).
          if (_currentEra !== savedEra && !window._skipBackgroundRefresh) return;
          var _still = [];
          for (var _r = 0; _r < _eraFailed.length; _r++) {
            var _e3 = _eraFailed[_r];
            try { await _refreshOneEra(_e3); console.log('[loadAllErasMode] ' + _e3 + ' refreshed on retry round ' + round); }
            catch (eR) { _still.push(_e3); }
          }
          if (_still.length < _eraFailed.length) {
            if (!_applyPendingEras()) _rebuildMasterIndex();   // v0.9.1710: the retries fill the same pen
            if (typeof renderBrowse === 'function') renderBrowse();
            if (typeof _scheduleLookupIndex === 'function') _scheduleLookupIndex(2000, true);
          }
          _eraFailed = _still;
        }
        // v0.9.973 (Brad): no user-facing warning — the cached copy keeps
        // everything working, so there's nothing the user needs to act on.
        // Next app start retries automatically. Console note for debugging only.
        if (_eraFailed.length) console.warn('[loadAllErasMode] still stale after retries (cached copies in use):', _eraFailed.join(', '));
      })();
    }

    for (var i = 0; i < refreshEras.length; i++) {   // v0.9.1818: same decision as the master loop
      var era = refreshEras[i];
      try {
        // Temporarily make the regular loaders see this era so they
        // pull from the right SHEET_TABS and write to the right cache
        // keys (the loaders read _currentEra for cache keys).
        _currentEra = era;
        _applyEraTabs(era);

        // Capture current state buckets so we can replace just this
        // era's slice after the load.
        var priorMaster = state.masterData;
        var priorSets = state.setData;
        var priorCats = state.catalogRefData;
        var priorIS = state.isRefData;
        var priorComps = state.companionData;

        // Stash empty buckets for the loaders to write into.
        // Phase 2 #6: leave state.masterData alone if parallel master fetch
        // already populated it. Sequential master fallback only runs when
        // _phase6OK is false (parallel block crashed).
        if (!_phase6OK) state.masterData = [];
        state.setData = [];
        state.catalogRefData = [];
        state.isRefData = [];
        state.companionData = [];

        if (!_phase6OK) await loadMasterData();
        if (SHEET_TABS.sets) await loadSetData();
        if (SHEET_TABS.companions) await loadCompanionData();
        await loadCatalogRefData();
        if (SHEET_TABS.instrSheets) await loadISRefData();

        // Tag the fresh data with its era (master already tagged in parallel block)
        if (!_phase6OK) state.masterData.forEach(function(m){ m._era = era; });
        state.setData.forEach(function(s){ s._era = era; });
        state.catalogRefData.forEach(function(c){ c._era = era; });
        state.isRefData.forEach(function(s){ s._era = era; });
        state.companionData.forEach(function(c){ c._era = era; });

        // Merge fresh era data with the OTHER eras' data already in state.
        // Master already merged in parallel block.
        var freshSets = state.setData;
        var freshCats = state.catalogRefData;
        var freshIS = state.isRefData;
        var freshComps = state.companionData;

        if (!_phase6OK) {
          var freshMaster = state.masterData;
          state.masterData = priorMaster.filter(function(m){ return m._era !== era; }).concat(freshMaster);
        }
        state.setData = priorSets.filter(function(s){ return s._era !== era; }).concat(freshSets);
        state.catalogRefData = priorCats.filter(function(c){ return c._era !== era; }).concat(freshCats);
        state.isRefData = priorIS.filter(function(s){ return s._era !== era; }).concat(freshIS);
        state.companionData = priorComps.filter(function(c){ return c._era !== era; }).concat(freshComps);
      } catch (e) {
        console.warn('[loadAllErasMode] refresh ' + era + ' failed:', e);
      }
    }
    // Restore meta-era state
    _currentEra = savedEra;
    Object.keys(SHEET_TABS).forEach(function(k){ delete SHEET_TABS[k]; });
    Object.assign(SHEET_TABS, savedTabs);
    window._skipBackgroundRefresh = false;

    // Final rebuilds + render with full fresh data
    _rebuildMasterIndex();
    if (state.companionData.length || state.setData.length) buildPartnerMap();
    populateFilters();
    // v0.9.1251 (finding 13): this path also rebuilt masterData from scratch.
    if (typeof rrRepaintBrowse === 'function') rrRepaintBrowse();
    else if (typeof renderBrowse === 'function') renderBrowse();
    if (typeof buildDashboard === 'function') buildDashboard();
    showToast('Master Catalog up to date — ' + (state.masterData||[]).length + ' items', 2500);
    // v0.9.1707: the load has settled — fill the hidden filter dropdowns
    // once, quietly, when the browser is next idle (desktop only).
    try { if (typeof rrWarmStale === 'function') rrWarmStale(); } catch (eWarm) {}
  })().catch(function(e) {
    window._skipBackgroundRefresh = false;
    console.error('[loadAllErasMode] background refresh failed:', e);
    showToast('Some of the Master Catalog could not refresh — using the cached copy.', 4000, true);
  });
}

// ── Cross-era search: switch era and re-run the current search term ──
function _searchInOtherEra(era, searchTerm) {
  if (!ERAS[era] || era === _currentEra) return;
  state._pendingSearch = searchTerm || '';
  switchEra(era);
}

// ── Session 127 ─ Cross-scope search (across all eras' indexes) ─────────────
// Reads pre-built per-era search indexes from IDB in parallel and filters by
// query. Falls back to the era's full master cache if its index hasn't been
// built yet (first-time-in-all-mode-without-visiting-individual-eras case).
// Skips the current era — those results are already shown in the browse table.
async function _crossScopeSearch(query) {
  if (!query || !String(query).trim()) return [];
  const q = String(query).toLowerCase().trim();
  const eras = (typeof REAL_ERA_IDS !== 'undefined' && Array.isArray(REAL_ERA_IDS))
    ? REAL_ERA_IDS
    : ['pw','mpc','prewar','atlas','mth_o','mth_ho','mth_s','mth_tinplate','mth_g'];
  const curEra = (typeof _currentEra !== 'undefined') ? _currentEra : '';
  const buckets = await Promise.all(eras.map(async function(era) {
    if (era === curEra) return { era: era, rows: [] };
    let idx = await idbGet('lv_search_index_' + era);
    if (idx && Array.isArray(idx) && idx.length) return { era: era, rows: idx };
    const master = await idbGet('lv_master_cache_' + era);
    if (master && Array.isArray(master)) {
      const rows = master.map(function(r) {
        return {
          n: r.itemNum || '', r: r.roadName || '', d: r.description || '',
          t: r.itemType || '', v: r.variation || '', e: era,
        };
      });
      return { era: era, rows: rows };
    }
    return { era: era, rows: [] };
  }));
  const results = [];
  buckets.forEach(function(entry) {
    if (!entry.rows.length) return;
    entry.rows.forEach(function(row) {
      if (
        (row.n && row.n.toLowerCase().indexOf(q) >= 0) ||
        (row.r && row.r.toLowerCase().indexOf(q) >= 0) ||
        (row.d && row.d.toLowerCase().indexOf(q) >= 0) ||
        (row.t && row.t.toLowerCase().indexOf(q) >= 0) ||
        (row.v && row.v.toLowerCase().indexOf(q) >= 0)
      ) {
        results.push(row);
      }
    });
  });
  return results;
}

// Open a cross-scope search result: switch to that era, then show item detail
// once the era's data has loaded. Uses the same _pendingOpen handler that the
// switchEra + loadAllErasMode post-load blocks know to consume.
function _openInOtherEra(itemNum, era, variation) {
  if (typeof ERAS === 'undefined' || !ERAS[era] || era === _currentEra) return;
  state._pendingOpen = { itemNum: itemNum, variation: variation || '', era: era };
  switchEra(era);
}

// ── Master/Catalog/IS/Set/Companion/Personal data loaders moved to app-data.js (Session 111, Round 2 Chunk 13) ──

// ── BUILD APP ───────────────────────────────────────────────────
// ── Uniform Quick Actions in page title row (Session 161+, Brad) ──
// Each list page (Master Catalog, My Collection, Want/Upgrade, For Sale,
// Sold) gets the same 5 buttons on the RIGHT side of its title row,
// matching the dashboard's top-right layout. Existing page-specific
// right-side content (Identify on browse, Share on forsale) stays put;
// the standard buttons get appended next to them. Idempotent.
function _injectQuickActionsBar() {
  var QA_PAGES = ['page-browse', 'page-upgrade', 'page-forsale', 'page-sold'];
  // Clean up any prior bar from earlier implementations.
  document.querySelectorAll('.qa-actions-bar').forEach(function(el) { el.remove(); });
  var svgPlus     = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
  var svgHeart    = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 21.593c-5.63-5.539-11-10.297-11-14.402 0-3.791 3.068-5.191 5.281-5.191 1.312 0 4.151.501 5.719 4.457 1.59-3.968 4.464-4.447 5.726-4.447 2.54 0 5.274 1.621 5.274 5.181 0 4.069-5.136 8.625-11 14.402z"/></svg>';
  var svgUpgrade  = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  var svgTag      = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>';
  var svgDollar   = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>';
  var btn = function(handler, label, color, bg, svg) {
    return '<button class="btn qa-tr-btn" onclick="' + handler + '" style="display:flex;align-items:center;gap:0.35rem;font-size:0.78rem;padding:0.45rem 0.65rem;border:1.5px solid ' + color + ';color:' + color + ';background:' + bg + ';font-weight:600">' + svg + label + '</button>';
  };
  // Compact UI: ALL actions (Add to Collection/Want/Upgrade/ForSale, Record a Sale,
  // Share) collapse into one + Add dropdown menu. Share is context-aware: it
  // routes through _qaShareCurrentPage which picks the right source by the
  // currently active page.
  var svgChevron = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>';
  var svgShare = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>';
  var actionsHtml =
    '<span class="qa-add-dropdown-wrap">'
    + '<button class="btn qa-tr-btn qa-add-btn" onclick="_qaToggleAddMenu(event)" style="display:flex;align-items:center;gap:0.35rem;font-size:0.78rem;padding:0.45rem 0.65rem;border:1.5px solid var(--accent);color:var(--t-accent);background:var(--bg-card);background:color-mix(in srgb, rgb(232,64,28) 12%, var(--bg-card));font-weight:600">'
    +   svgPlus + 'Add' + svgChevron
    + '</button>'
    + '<div class="qa-add-dropdown-menu" style="display:none">'
    +   '<button onclick="_qaCloseAdd();startWizardFor(\'collection\')"><span style="color:var(--t-accent);display:inline-flex">' + svgPlus + '</span>Add to My Collection</button>'
    +   '<button onclick="_qaCloseAdd();_pinBatchStart()"><span style="display:inline-flex">📷</span>Add Photos to Inbox</button>'
    +   '<button onclick="_qaCloseAdd();startWizardFor(\'want\')"><span style="color:var(--t-link);display:inline-flex">' + svgHeart + '</span>Add to Want List</button>'
    +   '<button onclick="_qaCloseAdd();pickItemForUpgrade()"><span style="color:var(--t-purple);display:inline-flex">' + svgUpgrade + '</span>Add Upgrade</button>'
    +   '<button onclick="_qaCloseAdd();startWizardFor(\'forsale\')"><span style="color:var(--t-orange);display:inline-flex">' + svgTag + '</span>Add to For Sale List</button>'
    +   '<div style="height:1px;background:var(--border);margin:0.25rem 0.4rem"></div>'
    +   '<button onclick="_qaCloseAdd();startWizardFor(\'sold\')"><span style="color:var(--t-green);display:inline-flex">' + svgDollar + '</span>Record a Sale</button>'
    +   '<button onclick="_qaCloseAdd();_qaShareCurrentPage()"><span style="color:var(--t-green);display:inline-flex">' + svgShare + '</span>Share This Page</button>'
    +   '<button onclick="_qaCloseAdd();openResearch()"><span style="color:var(--t-sea);display:inline-flex">\ud83d\udcf8</span>Research an Item</button>'
    + '</div>'
    + '</span>';

  QA_PAGES.forEach(function(pid) {
    var p = document.getElementById(pid);
    if (!p) return;
    var title = p.querySelector(':scope > .page-title');
    if (!title) return;
    // Drop any prior qa-tr-actions container in this title so re-runs replace.
    var prior = title.querySelector('.qa-tr-actions');
    if (prior) prior.remove();
    // Ensure title is a flex row with space-between so right-side actions sit at the right.
    if (!title.style.display)        title.style.display        = 'flex';
    if (!title.style.alignItems)     title.style.alignItems     = 'center';
    if (!title.style.justifyContent) title.style.justifyContent = 'space-between';
    if (!title.style.gap)            title.style.gap            = '0.75rem';
    if (!title.style.flexWrap)       title.style.flexWrap       = 'wrap';
    var container = document.createElement('div');
    container.className = 'qa-tr-actions';
    container.style.cssText = 'display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;margin-left:auto';
    container.innerHTML = actionsHtml;
    title.appendChild(container);

    // Brad (Session 161+): relocate the page-specific Share button below the
    // title row so it sits under Record-A-Sale.
    // - On page-upgrade, the existing filter-chip row sits right below the
    //   title — put Share into THAT row, right-aligned, so it shares the line.
    // - On other pages, create a small strip below the title.
    var shareBtn = title.querySelector('[id^="share-btn-"]');
    if (shareBtn) {
      // Drop any prior relocation strip.
      var oldStrip = p.querySelector(':scope > .qa-share-strip');
      if (oldStrip) {
        // If the share button was placed inside this strip earlier, move it back to a fresh container below.
        oldStrip.remove();
      }
      if (pid === 'page-upgrade') {
        // Brad: dropdown replaced the chip — put Share at the right end of the row that contains the new dropdown + search + filters.
        var filterDrop = p.querySelector('#wishlist-filter-dropdown');
        var filterRow = filterDrop ? filterDrop.parentElement : null;
        if (filterRow) {
          shareBtn.style.marginLeft = 'auto';
          filterRow.appendChild(shareBtn);
        } else {
          // Fallback — strip below title.
          var s = document.createElement('div');
          s.className = 'qa-share-strip';
          s.style.cssText = 'display:flex;justify-content:flex-end;margin-bottom:0.5rem';
          s.appendChild(shareBtn);
          if (title.nextSibling) p.insertBefore(s, title.nextSibling);
          else p.appendChild(s);
        }
      } else if (pid === 'page-browse') {
        // v0.9.816 (Brad): maximize rows — on My Collection the Share button
        // sits inline next to + Add; its own strip cost a full header row.
        shareBtn.style.marginLeft = '';
        container.appendChild(shareBtn);
      } else {
        var strip = document.createElement('div');
        strip.className = 'qa-share-strip';
        strip.style.cssText = 'display:flex;justify-content:flex-end;margin-bottom:0.5rem';
        strip.appendChild(shareBtn);
        if (title.nextSibling) p.insertBefore(strip, title.nextSibling);
        else p.appendChild(strip);
      }
    }
  });
}
if (typeof window !== 'undefined') window._injectQuickActionsBar = _injectQuickActionsBar;

function _qaToggleAddMenu(e) {
  if (e && e.stopPropagation) e.stopPropagation();
  var btn = e && e.currentTarget ? e.currentTarget : null;
  var menu = btn ? btn.parentElement.querySelector('.qa-add-dropdown-menu') : null;
  if (!menu) return;
  var showing = menu.style.display !== 'none';
  document.querySelectorAll('.qa-add-dropdown-menu').forEach(function(m) { m.style.display = 'none'; });
  menu.style.display = showing ? 'none' : 'flex';
  if (!showing) setTimeout(function() { document.addEventListener('click', _qaCloseAddOnOutside); }, 0);
}
function _qaCloseAddOnOutside(e) {
  if (e.target.closest && e.target.closest('.qa-add-dropdown-wrap')) return;
  _qaCloseAdd();
}
function _qaCloseAdd() {
  document.querySelectorAll('.qa-add-dropdown-menu').forEach(function(m) { m.style.display = 'none'; });
  document.removeEventListener('click', _qaCloseAddOnOutside);
}
// Share router: pick the right source for the currently active page.
function _qaShareCurrentPage() {
  var pid = '';
  try {
    var active = document.querySelector('.page.active');
    pid = active ? active.id : '';
  } catch(e) {}
  if (typeof startShareMode !== 'function') return;
  if (pid === 'page-upgrade')      startShareMode('upgrade');
  else if (pid === 'page-forsale') startShareMode('forsale');
  else if (pid === 'page-want')    startShareMode('want');
  else if (pid === 'page-browse')  startShareMode('collection');
  else {
    if (typeof showToast === 'function') showToast('Share is available on Collection, Want/Upgrade, and For Sale pages', 3000);
  }
}
if (typeof window !== 'undefined') window._qaShareCurrentPage = _qaShareCurrentPage;

function _applyCompactMode() {
  try {
    var on = (typeof _prefGet === 'function') ? (_prefGet('lv_compact_mode', 'false') === 'true') : false;
    document.body.classList.toggle('compact-mode', on);
  } catch(e) {}
}
if (typeof window !== 'undefined') {
  window._qaToggleAddMenu = _qaToggleAddMenu;
  window._qaCloseAdd = _qaCloseAdd;
  window._applyCompactMode = _applyCompactMode;
}


function buildApp() {
  showApp();
  // v0.9.1988: a column on My Collection whose switch was never turned on gets
  // it, once per account (browse.js rrCollRepairColumnSwitches).
  try { if (typeof rrCollRepairSoon === 'function') rrCollRepairSoon(); } catch (e) {}
  // v0.9.1995: loose photo folders into their main folder (RR_PHOTO_HOME.AUTO_TIDY).
  try { if (typeof rrPhotoTidySoon === 'function') rrPhotoTidySoon(); } catch (e) {}
  populateFilters();
  buildDashboard();
  _applyDisclaimerPref();
  // Wishlist badge: combined Want + Upgrade count (Session 161+).
  // Previously only counted state.upgradeData, so on hard refresh the badge
  // showed '—' for users with only Want entries until they clicked the nav.
  const _uEl = document.getElementById('nav-wishlist-count');
  if (_uEl) {
    const _total = (typeof wishlistFoldedCount === 'function') ? wishlistFoldedCount() : 0;   // v0.9.722
    _uEl.textContent = _total > 0 ? _total.toLocaleString() : '—';
  }
  // (v0.9.1711: the sidebar #nav-sheet-link is born nowhere — the Preferences
  // page carries its own #nav-sheet-link-p — so its wiring is gone.)
  _injectQuickActionsBar();
  _applyCompactMode();
  // (v0.9.1711: the hidden #pref-location-toggle is born nowhere; Preferences
  // uses #ptog-location and _prefLocEnabled directly.)
  // Browse, Sold, For Sale, Want, Reports built lazily on first nav via showPage()
  // v0.9.1893: no welcome card at startup any more (Brad: "more clutter than
  // help"). A new account's first run is the two setup questions, then the
  // guided tour (onboarding.js → startDashboardTour); an existing account
  // goes straight to the dashboard.
  // Initialize back-button interception after app is ready
  _initBackButton();
  // v0.9.709 (Brad's mobile-vs-desktop mismatch): a resumed PWA never re-runs
  // boot, so a phone can show DAYS-old numbers while the sheet moved on.
  // When the app returns to the foreground with a snapshot older than 5 min,
  // re-fetch and redraw.
  if (!window._fgRefreshListener) {
    window._fgRefreshListener = true;
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return;
      try {
        if (!state.personalSheetId || typeof _loadPersonalFromSheets !== 'function') return;
        var _ts = parseInt(localStorage.getItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ts') : 'lv_personal_cache_ts')) || '0');
        if (Date.now() - _ts < 5 * 60 * 1000) return;
        if (window._fgRefreshing) return;
        window._fgRefreshing = true;
        _loadPersonalFromSheets(state.personalSheetId).then(function () {
          if (typeof _cachePersonalData === 'function') _cachePersonalData();
          if (typeof buildDashboard === 'function') buildDashboard();
          if (typeof renderBrowse === 'function') renderBrowse();
        }).catch(function () {}).then(function () { window._fgRefreshing = false; });
      } catch (e) {}
    });
  }
  // Session 162: kick off background preloading of OTHER eras' master data
  // so subsequent era-switches are instant. Runs 3s after init to let the
  // user's chosen era render and breathe first.
  setTimeout(function() {
    try { _preloadOtherErasInBackground(); } catch(e) { console.warn('[preload] start failed', e); }
  }, 3000);
}

// ──────────────────────────────────────────────────────────────────────
// Session 162: Background era preloader.
// Fetches every OTHER era's master tabs in the background and writes the
// result to per-era IDB cache (lv_master_cache_<era>). Once cached, era
// switches are instant (loadMasterData checks IDB first).
//
// Runs 2 in parallel — kind to Google Sheets, finishes in ~30-60s on a
// typical connection. Stops immediately if the user switches eras (no
// point burning bandwidth on data they're now using directly).
//
// A small status pill in the bottom-right shows progress. Click ✕ to
// dismiss early.
// ──────────────────────────────────────────────────────────────────────
var _preloadActive = false;
var _preloadStartEra = null;

async function _preloadOtherErasInBackground() {
  if (_preloadActive) return;
  if (typeof _currentEra === 'undefined' || _currentEra === 'all') return;
  if (typeof REAL_ERA_IDS === 'undefined' || !Array.isArray(REAL_ERA_IDS)) return;

  _preloadActive = true;
  _preloadStartEra = _currentEra;

  // Eras eligible for preload: not current, not 'all', cache stale or missing.
  var TTL = 24 * 60 * 60 * 1000;
  var now = Date.now();
  var eligible = [];
  for (var i = 0; i < REAL_ERA_IDS.length; i++) {
    var era = REAL_ERA_IDS[i];
    if (era === _currentEra) continue;
    if (!ERAS || !ERAS[era]) continue;
    var ts = parseInt(localStorage.getItem('lv_master_cache_ts_' + era) || '0', 10);
    if (now - ts > TTL) eligible.push(era);
  }

  if (!eligible.length) { _preloadActive = false; return; }

  var pill = _showPreloadPill(eligible.length);
  var done = 0;
  var idx = 0;

  function fetchOne() {
    if (idx >= eligible.length) return Promise.resolve();
    if (_currentEra !== _preloadStartEra) return Promise.resolve(); // user switched eras
    var era = eligible[idx++];
    _updatePreloadPill(pill, done, eligible.length, era);
    return _fetchMasterTabs(era)
      .then(function(rows) {
        if (!rows || !rows.length) return;
        var deduped = (typeof _deduplicateMaster === 'function') ? _deduplicateMaster(rows) : rows;
        idbSet('lv_master_cache_' + era, deduped);
        localStorage.setItem('lv_master_cache_ts_' + era, Date.now().toString());
        if (typeof ERAS !== 'undefined' && ERAS[era]) {
          ERAS[era]._total = deduped.length;
          try { localStorage.setItem('lv_era_total_' + era, deduped.length); } catch(e) {}
        }
      })
      .catch(function(e) { console.warn('[preload] era ' + era + ' failed:', e); })
      .then(function() {
        done++;
        _updatePreloadPill(pill, done, eligible.length, '');
        return fetchOne();
      });
  }

  // Two workers running in parallel
  Promise.all([fetchOne(), fetchOne()]).then(function() {
    _hidePreloadPill(pill);
    _preloadActive = false;
    // v0.9.971: fold the freshly cached eras into the full-catalog lookup index.
    if (typeof _scheduleLookupIndex === 'function') _scheduleLookupIndex(1500, true);
  });
}

function _showPreloadPill(total) {
  var existing = document.getElementById('preload-status-pill');
  if (existing) existing.remove();
  var pill = document.createElement('div');
  pill.id = 'preload-status-pill';
  pill.style.cssText = 'position:fixed;bottom:calc(18px + var(--rr-safe-b, 0px));right:18px;z-index:1000;'
    + 'background:var(--surface);color:var(--text-dim);'
    + 'border:1px solid var(--border);border-radius:18px;'
    + 'padding:0.45rem 0.85rem;font-size:0.78rem;font-family:var(--font-body);'
    + 'display:flex;align-items:center;gap:0.55rem;'
    + 'box-shadow:0 4px 14px rgba(0,0,0,0.25);opacity:0.94';
  var dot = document.createElement('span');
  dot.style.cssText = 'display:inline-block;width:8px;height:8px;border-radius:50%;'
    + 'background:var(--accent2,#c9922a);animation:none';
  pill.appendChild(dot);
  var msg = document.createElement('span');
  msg.id = 'preload-status-msg';
  msg.textContent = 'Preloading 0 of ' + total + ' eras…';
  pill.appendChild(msg);
  var x = document.createElement('button');
  x.textContent = '✕';
  x.title = 'Hide this notice';
  x.className = 'rr-notice-x';   // v0.9.2032: a 40 px tap target on a phone
  x.style.cssText = 'background:none;border:none;color:var(--text-dim);'
    + 'cursor:pointer;font-size:0.85rem;padding:0 0 0 0.35rem;opacity:0.7';
  x.onclick = function() { pill.remove(); };
  pill.appendChild(x);
  document.body.appendChild(pill);
  return pill;
}

function _updatePreloadPill(pill, done, total, eraJustStarted) {
  if (!pill || !pill.isConnected) return;
  var msg = document.getElementById('preload-status-msg');
  if (!msg) return;
  var label = (eraJustStarted && ERAS && ERAS[eraJustStarted]) ? ERAS[eraJustStarted].label : '';
  msg.textContent = label
    ? 'Preloading ' + (done + 1) + ' of ' + total + ' — ' + label + '…'
    : 'Preloaded ' + done + ' of ' + total;
}

function _hidePreloadPill(pill) {
  if (!pill || !pill.isConnected) return;
  var msg = document.getElementById('preload-status-msg');
  if (msg) msg.textContent = 'All eras cached ✓';
  setTimeout(function() {
    if (pill && pill.isConnected) {
      pill.style.transition = 'opacity 0.6s ease-out';
      pill.style.opacity = '0';
      setTimeout(function() { if (pill && pill.isConnected) pill.remove(); }, 700);
    }
  }, 2500);
}

function showLoading() {
  const tb = document.getElementById('browse-tbody');
  if (tb) tb.innerHTML = '<tr><td colspan="9"><div class="loading" style="padding:3rem;flex-direction:column;gap:0.75rem"><div class="spinner" style="width:36px;height:36px;border-width:3px"></div><div style="font-size:0.9rem;color:var(--text-dim)">Loading The Rail Roster…</div><div style="font-size:0.75rem;color:var(--text-dim);opacity:0.7">Loading your collection</div></div></td></tr>';
  // Session 161 watchdog: if the splash is still visible 4s later AND master
  // data has actually loaded, force a re-render. If that throws, show a
  // recovery message with a Refresh button instead of leaving the user stuck.
  setTimeout(function() {
    var tb2 = document.getElementById('browse-tbody');
    if (!tb2) return;
    if (tb2.innerHTML.indexOf('Loading The Rail Roster') === -1) return;
    if (!state.masterData || state.masterData.length === 0) return;
    // v0.9.1706: a hidden catalog page is no longer rendered at boot, so its
    // splash is EXPECTED to still be there — it is replaced the moment the
    // page is shown (rrPageShown). Only a splash the user can see is stuck.
    if (typeof rrPageOnScreen === 'function' && !rrPageOnScreen(['page-browse'])) return;
    try {
      if (typeof renderBrowse === 'function') renderBrowse();
    } catch(e) {
      console.error('[watchdog] renderBrowse failed:', e);
    }
    // Re-check after the retry — if STILL stuck, replace splash with error UI.
    var tb3 = document.getElementById('browse-tbody');
    if (tb3 && tb3.innerHTML.indexOf('Loading The Rail Roster') !== -1) {
      tb3.innerHTML = '<tr><td colspan="10" style="padding:2rem;text-align:center;color:var(--text-dim);font-size:0.88rem">'
        + 'The catalog finished loading but the page didn\'t refresh. '
        + '<button onclick="location.reload()" style="margin-left:0.5rem;padding:0.35rem 0.9rem;border-radius:7px;border:1.5px solid var(--accent);background:var(--bg-card);background:color-mix(in srgb, rgb(232,64,28) 10%, var(--bg-card));color:var(--t-accent);cursor:pointer;font-weight:600">Reload</button>'
        + '</td></tr>';
    }
  }, 4000);
}

// v0.9.984: counterpart to showLoading() — clears the browse-table spinner.
// It was referenced in app-auth.js error paths but never defined, so a failed
// new-user setup threw "hideLoading is not defined" on top of the real error.
function hideLoading() {
  const tb = document.getElementById('browse-tbody');
  if (tb && tb.innerHTML.indexOf('Loading The Rail Roster') !== -1) tb.innerHTML = '';
}

// ── DASHBOARD ───────────────────────────────────────────────────


async function forceRefreshData() {
  const btn  = document.getElementById('refresh-btn');
  const icon = document.getElementById('refresh-icon');
  if (btn) btn.disabled = true;
  if (icon) icon.style.animation = 'spin 0.8s linear infinite';
  try {
    // v0.9.1710 (press audit A2): do NOT wipe first and do NOT drop the cache
    // first. The loader (v0.9.824, BUG-003 "Brad's vanished collection") keeps
    // the old data when a tab fails to read — but only if there is old data
    // to keep. Wiping beforehand meant a failed read left the collection
    // EMPTY on screen, cached that empty result, and then said "✓ Synced".
    // A forced load replaces every store on a clean read, which is all the
    // wipe was ever for; the one store the loader ADDS to rather than
    // replaces (upgradeData) starts empty here and is put back on failure.
    const _before = { personal: state.personalData, sold: state.soldData, forSale: state.forSaleData, upgrade: state.upgradeData, want: state.wantData };
    state.upgradeData = {};
    window._plLastFailed = false;
    await _loadPersonalFromSheets(state.personalSheetId, true);
    if (window._plLastFailed) {
      state.personalData = _before.personal; state.soldData = _before.sold; state.forSaleData = _before.forSale;
      state.upgradeData = _before.upgrade; state.wantData = _before.want;
      resetFilters(); buildDashboard(); buildSoldPage(); buildForSalePage(); buildWantPage(); renderBrowse();
      showToast(window._plRetryPending
        ? "Couldn't reach Google Sheets — your collection is unchanged. Retrying in a few seconds…"
        : "Couldn't reach Google Sheets — your collection is unchanged. Check your connection or sign-in and try again.", 5000, true);
      return;
    }
    localStorage.removeItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('') : 'lv_personal_cache'));
    localStorage.removeItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ts') : 'lv_personal_cache_ts'));
    _cachePersonalData();
    resetFilters();
    buildDashboard();
    buildSoldPage();
    buildForSalePage();
    buildWantPage();
    renderBrowse();
    showToast('✓ Synced from Google Sheet');
    // Update sheet dashboard in background — non-blocking
    applySheetFormatting(state.personalSheetId).catch((e) => console.warn('[applySheetFormatting failed]', e && e.message));
  } catch(e) {
    console.error('Sync error:', e);
    showToast(rrSaveError(e, 'the sync'), 5000, true);
  } finally {
    if (btn)  btn.disabled = false;
    if (icon) icon.style.animation = '';
  }
}



// ── Dashboard — moved to dashboard.js (Session 63) ───────────

// ── Browse filters — moved to browse.js (Session 63) ────────


function goToMyCollection() {
  const navBtn = document.querySelector('.nav-item[onclick*="filterOwned"]');
  showPage('browse', navBtn);
  filterOwned();
  // mobile
  const mNav = document.getElementById('mnav-browse');
  if (mNav && rrIsPhone()) { showPage('browse', mNav); filterOwned(); }
}
function goToWantList() {
  // v0.9.1348: points at Want/Upgrade now. The old selector looked for a
  // nav item wired to buildWantPage — there has never been one on the
  // sidebar, so navBtn was always null and landing here from the dashboard
  // tile left NOTHING highlighted in the menu. Fixed with the merge.
  const navBtn = document.querySelector('.nav-item[onclick*="buildUpgradePage"]');
  showPage('upgrade', navBtn);
  buildUpgradePage();
  const mNav = document.getElementById('mnav-want');
  if (mNav && rrIsPhone()) { showPage('upgrade', mNav); buildUpgradePage(); }
}


function onPageSearch(val, page) {
  const q = val.toLowerCase();
  if (page === 'browse') {
    // v0.9.1581 (Scott's report): five keystrokes used to mean five full
    // 141K-row renders back to back. The state updates INSTANTLY (anything
    // else that renders meanwhile sees the current query); only the render
    // waits for a 250ms typing pause, so a burst of keystrokes costs ONE
    // pass instead of five.
    // v0.9.1878: in My Collection a search covers every section — the Show
    // row goes to All while there is a search and comes back when it is
    // cleared (rrCollSearchSection, browse.js — the one place that moves it).
    if (state.filters.owned && typeof rrCollSearchSection === 'function') rrCollSearchSection(state.filters.search, q);
    state.filters.search = q;
    state.currentPage = 1;
    clearTimeout(window._rrBrowseSearchT);
    window._rrBrowseSearchT = setTimeout(function () { renderBrowse(); }, 250);
  } else if (page === 'sold') {
    state._soldSearch = q;
    buildSoldPage();
  } else if (page === 'sets') {
    state._setsSearch = q;
    buildSetsPage();
  } else if (page === 'forsale') {
    state._forsaleSearch = q;
    buildForSalePage();
  } else if (page === 'want') {
    state._wantSearch = q;
    buildWantPage();
  }
}

// ── Browse rendering — moved to browse.js (Session 63) ──────

// ── Item detail, owned-item menu, item modal, collection actions, saveItem, and want-partner prompt moved to app-collection.js (Session 111, Round 2 Chunk 15) ──
// ── REPORTS ─────────────────────────────────────────────────────

// v0.9.1825 (S9, Brad's phone: "everything is ticked" while the desktop said MTH O only):
// a value saved BEFORE its key went through _prefSet (pre-v1779 / v1793) carries no
// __at stamp, and the sync only looks at stamped keys — so it never reached the
// account and the other device never heard of it. THE READER is the one door
// every setting passes through on its way to the screen, so it heals this: the
// first read of an unstamped key stamps it 0 and queues a push. The merge then
// does exactly what it was designed to do — the account's value wins if the file
// has one; otherwise this value seeds the account, dated now (rrPrefsMerge).
// Once per key per session; a key with no value is not stamped (nothing to seed).
var _prefSeen = {};
function _prefGet(key, def) {
  const v = localStorage.getItem(key);
  if (v === null) return def;
  _prefSeen = _prefSeen || {};   // two callers run at script load, above the var line (hoisted, still undefined there)
  if (!_prefSeen[key]) {
    _prefSeen[key] = 1;
    try {
      if (localStorage.getItem(key + '__at') === null) {
        localStorage.setItem(key + '__at', '0');
        if (typeof window.rrPrefsQueuePush === 'function') window.rrPrefsQueuePush(key);
      }
    } catch (e) {}
  }
  return v;
}
// v0.9.1779: preferences follow the ACCOUNT now. This is the ONE write path
// for every setting in the app — 25 call sites, one chokepoint — so stamping
// here is what makes "the newer change wins" possible per setting, exactly as
// _idsSave does for photo reads (v0.9.1771).
// The local value is written FIRST and unconditionally: the screen must never
// wait on Drive, and a device with no network still behaves as it always did.
// The push is a hook rather than a direct call because drive.js may not have
// loaded yet; a missing hook simply means this device is not syncing yet.
function _prefSet(key, val) {
  localStorage.setItem(key, val);
  try { localStorage.setItem(key + '__at', String(Date.now())); } catch (e) {}
  try { if (typeof window.rrPrefsQueuePush === 'function') window.rrPrefsQueuePush(key); } catch (e) {}
}
// v0.9.1836: the THIRD door — a value this device MADE UP (the random
// Collector's Market / photo-ID ticket) that the account may overrule. Stored
// and pushed like _prefSet, but stamped 0: the merge then lets any value the
// account already holds win, and only when the account has none does this one
// seed it (the merge dates it then). Without this a brand-new device would
// stamp its made-up ticket "now", beat the account's ticket on its very first
// sync, and every other device would fall in behind the newcomer — a fresh
// daily count and a second Market contributor, the exact thing one-ticket-
// per-account exists to end. Never for a value the user chose: that is _prefSet.
// v0.9.1920 (Brad, booth: the greeting read "Good Evening, The" because the
// support@ Google account is named "The Rail Roster"): THE two readers of what
// the app calls this person. The name typed in Preferences wins; blank falls
// back to Google's name. rrUserName → buttons, menus, reports (whole name);
// rrGreetName → the Dashboard greeting (the typed name as typed, else Google's
// first word, else "Collector"). Never read state.user.name for display.
function rrUserName() {
  var mine = '';
  try { mine = String(_prefGet(typeof RR_DISPLAY_NAME_KEY !== 'undefined' ? RR_DISPLAY_NAME_KEY : 'lv_display_name', '') || '').trim(); } catch (e) {}
  return mine || ((state && state.user && state.user.name) || '');
}
// v0.9.1994: a Google account named like a business ("The Rail Roster",
// "The Smith Family") has no first NAME — its first word is an article. Those
// words never stand for the person; the app says "Collector" instead.
const RR_NOT_A_FIRST_NAME = ['the', 'a', 'an'];
function rrGreetName() {
  var mine = '';
  try { mine = String(_prefGet(typeof RR_DISPLAY_NAME_KEY !== 'undefined' ? RR_DISPLAY_NAME_KEY : 'lv_display_name', '') || '').trim(); } catch (e) {}
  if (mine) return mine;
  var first = String((state && state.user && state.user.name) || '').trim().split(/\s+/)[0] || '';
  if (!first || RR_NOT_A_FIRST_NAME.indexOf(first.toLowerCase()) !== -1) return 'Collector';
  return first;
}
// v0.9.1994: the name on the user's sheet (Dashboard tab + file title) follows
// a name change — typed in Preferences, or arriving from another device.
var _rrSheetNameTimer = null;
function rrSheetNameRefresh() {
  if (_rrSheetNameTimer) clearTimeout(_rrSheetNameTimer);
  _rrSheetNameTimer = setTimeout(function () {
    _rrSheetNameTimer = null;
    if (!state || !state.personalSheetId) return;
    try { if (typeof _writeDashboardContent === 'function') _writeDashboardContent(state.personalSheetId).catch(function (e) { console.warn('[Dashboard] name refresh:', e); }); } catch (e) {}
    try { _maybeRenamePersonalSheet().catch(function () {}); } catch (e) {}
  }, 2000);
}
function _prefSeed(key, val) {
  localStorage.setItem(key, val);
  try { localStorage.setItem(key + '__at', '0'); } catch (e) {}
  try { if (typeof window.rrPrefsQueuePush === 'function') window.rrPrefsQueuePush(key); } catch (e) {}
}

// ── Currency / Date formatting helpers (Session 120) ─────────────
// Single source of truth for how prices and dates render across the app.
// Reads lv_currency / lv_date_fmt prefs (set in Preferences). Every place
// that displays a price or a date should route through these — never
// hardcode '$' or call toLocaleDateString() directly on user-facing data.

function _currencySymbol() { return _prefGet('lv_currency', '$'); }

// Format a number as a price with the user's currency symbol. Returns
// empty string for null / undefined / '' / NaN so callers can do
// `price ? _formatPrice(price) : '—'` without extra null checks.
function _formatPrice(val) {
  if (val === null || val === undefined || val === '') return '';
  var n = parseFloat(val);
  if (isNaN(n)) return '';
  return _currencySymbol() + n.toLocaleString();
}

// Format a date string (or Date) per the user's date format pref.
// Accepts ISO strings ('2026-04-19'), Date objects, or empty.
// Returns '' for blank input; original string for unparseable.
// Audit M5: defensive currency parser. Phase 3i made API return raw numbers,
// but if a user hand-edits a sheet cell to a $-prefixed string, parseFloat()
// returns NaN. Use this anywhere money-like values are read from user input
// or untrusted sources.
function _money(v) {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  var n = parseFloat(String(v).replace(/[$,\s]/g, ''));
  return isFinite(n) ? n : 0;
}
if (typeof window !== 'undefined') window._money = _money;

// v0.9.1893: the same date in WORDS — "October 29, 2026" — for the money
// screens (trial start, renewals, the subscription row), where a stranger
// reads it once and must not have to decode 2026-10-29 (Brad's phone test).
// Everywhere else keeps the user's own date format through _formatDate.
// Timezone-safe: a YYYY-MM-DD string is read as that calendar day, never
// through new Date('YYYY-MM-DD') (which is UTC midnight = the day before in
// the US — feedback_timezone_iso_dates).
function _formatDateLong(input) {
  if (input === null || input === undefined || input === '') return '';
  var y, m, d;
  var iso = (typeof input === 'string') ? input.match(/^(\d{4})-(\d{2})-(\d{2})/) : null;
  if (iso) { y = +iso[1]; m = +iso[2]; d = +iso[3]; }
  else {
    var dt = (input instanceof Date) ? input : new Date(input);
    if (isNaN(dt.getTime())) return String(input);
    y = dt.getFullYear(); m = dt.getMonth() + 1; d = dt.getDate();
  }
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
                'August', 'September', 'October', 'November', 'December'];
  if (m < 1 || m > 12) return String(input);
  return MONTHS[m - 1] + ' ' + d + ', ' + y;
}
if (typeof window !== 'undefined') window._formatDateLong = _formatDateLong;

function _formatDate(input) {
  if (input === null || input === undefined || input === '') return '';
  var fmt = _prefGet('lv_date_fmt', 'YYYY-MM-DD');
  var yyyy, mm, dd;
  // Audit H8: Sheets API UNFORMATTED_VALUE returns dates as Excel serial
  // numbers (days since 1899-12-30). Detect serial-shaped values and convert
  // to a real Date. Serial 25569 = 1970-01-01; values above ~25500 and below
  // ~80000 (year ~2089) are date-shaped.
  var _serialNum = (typeof input === 'number') ? input
                  : (typeof input === 'string' && /^\d{4,5}(\.\d+)?$/.test(input) ? parseFloat(input) : NaN);
  if (isFinite(_serialNum) && _serialNum > 25000 && _serialNum < 80000) {
    var _ms = Math.round((_serialNum - 25569) * 86400000);
    var _sd = new Date(_ms);
    if (!isNaN(_sd.getTime())) {
      yyyy = _sd.getUTCFullYear();
      mm = String(_sd.getUTCMonth() + 1).padStart(2, '0');
      dd = String(_sd.getUTCDate()).padStart(2, '0');
    }
  }
  // Timezone-safe path: parse YYYY-MM-DD strings directly without Date()
  // to avoid UTC-midnight → local-day-before drift in western timezones.
  if (!yyyy && typeof input === 'string') {
    var iso = input.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) { yyyy = iso[1]; mm = iso[2]; dd = iso[3]; }
    else {
      var us = input.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (us) { yyyy = us[3]; mm = us[1].padStart(2,'0'); dd = us[2].padStart(2,'0'); }
    }
  }
  if (!yyyy) {
    var d = (input instanceof Date) ? input : new Date(input);
    if (isNaN(d.getTime())) return String(input);
    yyyy = d.getFullYear();
    mm = String(d.getMonth() + 1).padStart(2, '0');
    dd = String(d.getDate()).padStart(2, '0');
  }
  if (fmt === 'MM/DD/YYYY') return mm + '/' + dd + '/' + yyyy;
  if (fmt === 'DD/MM/YYYY') return dd + '/' + mm + '/' + yyyy;
  return yyyy + '-' + mm + '-' + dd;
}

// v0.9.1194 (Brad: "i filtered by date, and page 1 had several 7/30s, page 2
// had none, page 3 had several") — ONE date reader for COMPARING, the sibling
// of _formatDate's reading for DISPLAY. The date-sort key used raw Date.parse,
// which reads a Sheets serial like "46226" as the YEAR 46226 — a timestamp a
// thousand times larger than a real one. Rows loaded from the sheet (serials)
// sorted into year-46000 territory, rows added this session (ISO strings /
// _savedAt) into 2026, and blanks fell through to `pd.row` — a sheet ROW
// NUMBER (~150) posing as a time. Three magnitude bands that can never
// interleave: the display said 2026-07-30 (via _formatDate, which converts
// serials) while the sort thought year 46226. Two readers of one field WILL
// drift — this is the reader every comparison must use.
// Returns epoch ms, or 0 for blank/unreadable (undated rows form ONE bucket
// at the end of the order instead of secretly sorting by sheet position).
function rrDateTs(input) {
  if (input === null || input === undefined || input === '') return 0;
  if (input instanceof Date) return isNaN(input.getTime()) ? 0 : input.getTime();
  // Same serial rule as _formatDate: days since 1899-12-30, plausible window
  // 25000 (1968) .. 80000 (2089). Serial 25569 = 1970-01-01.
  var n = (typeof input === 'number') ? input
        : (typeof input === 'string' && /^\d{4,5}(\.\d+)?$/.test(input.trim()) ? parseFloat(input) : NaN);
  if (isFinite(n) && n > 25000 && n < 80000) return Math.round((n - 25569) * 86400000);
  if (typeof input === 'number') return 0;   // a number outside the serial window is not a date
  var t = Date.parse(input);
  // Reject parses outside 1900..2100 — that's how "46226" became year 46226.
  return (isFinite(t) && t > -2208988800000 && t < 4102444800000) ? t : 0;
}
if (typeof window !== 'undefined') window.rrDateTs = rrDateTs;

// ══ v0.9.1391 — ONE ANSWER TO "WHEN DID THIS JOIN THE COLLECTION" ═════════
//
// Brad: "shows in the my collection, but not the recent additions."
//
// Three places each had their own idea, and they disagreed:
//   · the owned-list sort key     dateAdded -> datePurchased -> _savedAt
//   · the train row's date cell   dateAdded -> datePurchased -> _savedAt
//   · the EPHEMERA row's cell     dateAcquired, and nothing else
//   · Recent Additions            datePurchased -> dateAcquired, no dateAdded
//
// So his 1872 Boiler Blueprint — saved today, dateAdded 46241 sitting right
// there in the sheet — showed "—" in the list and could not reach the
// dashboard at all: Recent Additions sorts anything WITH a purchase date above
// anything without, and paper items have no purchase date. Measured in his
// browser: ranked by dateAdded that blueprint is #1 of 188 items.
//
// One precedence, used everywhere. rrBestDate for DISPLAY, rrAddedTs for
// SORTING (which additionally falls back to the session save stamp, since a
// row saved seconds ago may not have reached the sheet yet).
function rrBestDate(o) {
  if (!o) return '';
  return o.dateAdded || o.datePurchased || o.dateAcquired || '';
}
function rrAddedTs(o) {
  if (!o) return 0;
  return rrDateTs(o.dateAdded) || rrDateTs(o.datePurchased) || rrDateTs(o.dateAcquired) || o._savedAt || 0;
}
if (typeof window !== 'undefined') { window.rrBestDate = rrBestDate; window.rrAddedTs = rrAddedTs; }

// ── v0.9.1393 — A DATE GOES BACK TO THE SHEET AS A DATE ────────────────────
//
// Brad: "find it." Two rows in his sheet hold a raw NUMBER in Date Added
// (row 130 "148" = 46226, row 136 "#75 lamp post dwg" = 46227) where the other
// 76 hold real dates, plus one Date Purchased the same way.
//
// It is a ROUND TRIP, not a broken writer. The sheet is read with
// UNFORMATTED_VALUE, so a date comes back as the serial 46227. Three callers
// then legitimately preserve that value on a re-save — the panel save, the
// owned-row update, the paired-engine write — and 46227 written with
// USER_ENTERED lands as a plain number in a cell with no date format. The
// value is not wrong; its TYPE is. rrDateTs copes, which is exactly why this
// went unnoticed: nothing broke, the cell just stopped being a date.
//
// One conversion, at the single chokepoint every personal row passes through.
// Anything rrDateTs cannot read — "Summer 1998", a note someone typed — is
// passed through untouched rather than blanked.
function rrDateForSheet(v) {
  if (v === null || v === undefined || v === '') return '';
  // ONLY convert shapes that are unambiguously a date. Date.parse is far too
  // eager — it reads "Summer 1998" as 1998-01-01, and this function must never
  // rewrite something a person typed into a date they did not mean. A value
  // that is not clearly a date is passed straight through.
  var str = (typeof v === 'string') ? v.trim() : v;
  var looksLikeDate =
        (v instanceof Date) ||
        (typeof str === 'number') ||
        (typeof str === 'string' && (
          /^\d{4,5}(\.\d+)?$/.test(str) ||           // sheet serial
          /^\d{4}-\d{1,2}-\d{1,2}$/.test(str) ||     // ISO
          /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)));  // US
  if (!looksLikeDate) return (typeof v === 'string') ? v : String(v);
  if (typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str)) return str;   // already exact
  var t = (typeof rrDateTs === 'function') ? rrDateTs(v) : 0;
  if (!t) return (typeof v === 'string') ? v : String(v);   // e.g. 99999 — a number, not a date
  var d = new Date(t), p = function (n) { return (n < 10 ? '0' : '') + n; };
  return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
}
if (typeof window !== 'undefined') window.rrDateForSheet = rrDateForSheet;

// ── Theme ────────────────────────────────────────────────────────
// Skins foundation (v0.9.944): applyTheme() is now generic — it applies ANY
// theme key registered in a11y-config.js (window.A11Y.theme.options), so future
// railroad "skins" are added by data alone (a CSS html[data-theme="..."] block
// + a registry entry), with NO code change here. Two special cases:
//   • 'light' also toggles the .sidebar-light class (unchanged behavior).
//   • 'custom' is the user-customizable skin: it applies a saved map of
//     CSS-variable overrides (lv_skin_custom) as inline vars on <html>, layered
//     on the dark base. No picker UI ships yet — this is just the apply path so
//     the custom-skin feature is a small add later.
// The Rail Roster default (dark) is unchanged; only 'dark'/'light' are offered
// in the menu today (brand-first — users learn our look before skins ship).
function applyTheme() {
  const root = document.documentElement;
  const sidebar = document.querySelector('.sidebar');
  const main  = document.getElementById('main-content');
  if (!main) return;

  const themeCfg = (window.A11Y && window.A11Y.theme) || {};
  const validKeys = (themeCfg.options || [{ key: 'dark' }, { key: 'light' }]).map(o => o.key);
  let theme = _prefGet(themeCfg.storageKey || 'lv_theme', themeCfg.defaultKey || 'dark');
  if (theme !== 'custom' && validKeys.indexOf(theme) < 0) theme = themeCfg.defaultKey || 'dark';
  // v0.9.1957: recording mode shows what a new member sees — the colours made
  // in Appearance (the 'custom' look) are not theirs. Nothing saved changes.
  if (theme === 'custom' && typeof rrRecordingMode === 'function' && rrRecordingMode()) theme = themeCfg.defaultKey || 'dark';

  // Clear any inline custom-skin variables from a previous 'custom' selection
  // so switching to a normal theme doesn't leave stale overrides behind.
  if (root._customSkinVars) {
    root._customSkinVars.forEach(v => root.style.removeProperty(v));
    root._customSkinVars = null;
  }

  if (theme === 'custom') {
    // User-defined skin: dark base + saved variable overrides applied inline.
    root.dataset.theme = 'dark';
    if (sidebar) sidebar.classList.remove('sidebar-light');
    let map = {};
    try { map = JSON.parse(_prefGet(themeCfg.customStorageKey || 'lv_skin_custom', '{}')) || {}; }
    catch (e) { map = {}; }
    const applied = [];
    Object.keys(map).forEach(k => {
      const name = (k.charAt(0) === '-') ? k : ('--' + k);
      if (typeof map[k] === 'string') { root.style.setProperty(name, map[k]); applied.push(name); }
    });
    root._customSkinVars = applied;
    return;
  }

  // Standard / future-skin themes: the CSS html[data-theme="<key>"] block does
  // the recoloring. Only 'light' also flips the sidebar class.
  root.dataset.theme = theme;
  if (sidebar) sidebar.classList.toggle('sidebar-light', theme === 'light');
}


// ── Ephemera/Want/eBay/Sold/ForSale page builders moved to app-pages.js (Session 111, Round 2 Chunk 14) ──

function showPage(name, clickedEl) {
  // ── v0.9.1348 — the Want List page is retired ──────────────────────────
  // There used to be TWO live pages both called "Want List" somewhere: the
  // dashboard's "Top Want List Items" tile and the phone quick-action opened
  // page-want, while the sidebar, the bottom bar and the Upgrade Targets tile
  // opened page-upgrade. Different columns on each, so which one a user
  // landed on decided what they could see.
  //
  // page-want is gone and Want/Upgrade carries its Variation, Variation
  // Description, era and type filters. This ONE line retires it for every
  // caller — present and future — instead of editing ten call sites across
  // seven files and hoping none was missed. getElementById('page-want') would
  // now return null and throw two lines down, so the redirect must come
  // FIRST, before anything reads `name`.
  if (name === 'want') name = 'upgrade';
  // v0.9.2071 (TRR Pro release 5): a list switched off in the open collection
  // is never shown — whatever door asked for it. Home has every list.
  try {
    if (typeof rrPageAllowed === 'function' && !rrPageAllowed(name)) {
      var _offDef = (typeof rrListForPage === 'function') ? rrListForPage(name) : null;
      if (typeof showToast === 'function' && typeof RR_COLL_UI !== 'undefined') showToast(String(RR_COLL_UI.words.listOff).replace('{list}', _offDef ? _offDef.word : name), 3500);
      name = 'browse'; clickedEl = null;
    }
  } catch (eOff) {}
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelectorAll('.mobile-nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + name).classList.add('active');
  // v0.9.1706: this is the ONE line in the app that reveals a page, so it is
  // the one place a page marked stale while hidden (rrHoldRepaint in
  // config.js) gets rebuilt — before anything below can show old data, and
  // whichever door opened it: sidebar, phone bar, a dashboard card, the
  // device back button, a deep link. The builder calls further down still
  // run; they find a fresh page and their signature caches make them cheap.
  try { if (typeof rrPageShown === 'function') rrPageShown('page-' + name); } catch (eStale) {}
  // v0.9.905 (Brad, item [7]): single source of truth for "where the user is",
  // recorded on every navigation. The Add wizard is a modal (it doesn't call
  // showPage), so this still holds the page the user was viewing when they
  // opened it — and that's where Cancel returns them, instead of a per-flow
  // guess that could stray to the Dashboard.
  var _rrPrevPage = (typeof window !== 'undefined') ? window._rrLastPage : '';   // keepplace: the page being left
  try { window._rrLastPage = name; } catch (e) {}
  // 2026-11-11 (backtruth): the visit list that used to be kept here
  // (_rrPageTrail, v0.9.1022) is RETIRED. It was a second record of where the
  // person had been, beside the browser's own history, and it held an item
  // page only as the word "itemdetail" — so Back onto "an item page" showed
  // whichever item was drawn last (hand-test T-2026-11-08-06: the car just
  // sold, still "In Collection"). The browser's history is the ONE record
  // now: each step says its page and, for an item page, WHICH item
  // (rrNavItem below; back-stack.js nav).
  // keepplace (review 2026-11-29, 1): the copy the item page being LEFT showed — read from that
  // page's own history record before it is cleared just below (a set / catalog / sold page has no copy)
  var _rrLeftCopy = (name === 'browse' && _rrPrevPage === 'itemdetail') ? rrNavCurCopyInv() : '';
  if (name !== 'itemdetail') { try { window._rrNavItemCur = 0; } catch (e) {} }
  if (name !== 'itemdetail') { try { delete window._detailReturn; } catch (e) {} }
  if (clickedEl) clickedEl.classList.add('active');
  // v0.9.2017 ([stated] Brad: the share bar "just stays up at the bottom"):
  // leaving the page a share selection belongs to ends it — BEFORE the new
  // page is built, so it draws without checkboxes. share.js owns the rule.
  try { if (typeof rrShareLeavePage === 'function') rrShareLeavePage(name); } catch (eSh) {}
  // v0.9.1847: fill the page in from THE ONE LIST (config.js RR_PAGE_BUILDERS)
  // — every route to a page comes through here, so every route fills it in.
  rrBuildPage(name);
  // v0.9.873 (Brad): a page opened from a dashboard card gets a Back to
  // Dashboard bar at the top. Any other navigation removes it.
  try {
    var _fd = window._fromDash === true; delete window._fromDash;
    var _oldBar = document.getElementById('page-back-dash');
    if (_oldBar) _oldBar.remove();
    if (_fd && name !== 'dashboard') {
      var _pgEl = document.getElementById('page-' + name);
      if (_pgEl) {
        var _bar = document.createElement('div');
        _bar.id = 'page-back-dash';
        _bar.innerHTML = '<button onclick="showPage(\'dashboard\');if(typeof buildDashboard===\'function\')buildDashboard()" style="background:none;border:none;color:var(--t-link);font-family:var(--font-body);font-size:0.95rem;font-weight:700;cursor:pointer;padding:0;display:flex;align-items:center;gap:0.4rem;margin-bottom:0.6rem"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>Back to Dashboard</button>';
        _pgEl.insertBefore(_bar, _pgEl.firstChild);
      }
    }
  } catch(e) {}
  document.getElementById('main-content').scrollTop = 0;
  // keepplace (2026-11-29): the device / browser Back from an item page onto My Collection
  // comes back to the row of the copy that page showed (app-collection.js rrReturnToRow —
  // the one owner; the "Back to Collection" button asks it too). Only while a Back press
  // is being answered (_navSuppressHistory): a sidebar tap to the list starts at the top.
  if (name === 'browse' && _rrLeftCopy && _navSuppressHistory && typeof rrReturnToRow === 'function') {
    try { rrReturnToRow(_rrLeftCopy); } catch (eRet) {}
  }
  // This page's history step — back-stack.js owns every step the app makes
  // (2026-11-11, backtruth). Nothing is written while a Back press is being
  // answered (_navSuppressHistory).
  if (!_navSuppressHistory) {
    if (window.BackStack && typeof BackStack.nav === 'function') BackStack.nav(rrNavCtx(name));
  }
}

// ── 2026-11-11 (backtruth): WHICH item an item page shows ─────────────────
// A history step can only hold plain values, and a catalog row is found by
// the row itself, never by a bare number. So what an item page showed is kept
// here, in memory, under a small number, and the page's history step carries
// that number. Identity is the copy's Inventory ID first; a catalog-only page
// keeps the catalog ROW; a set / catalog / paper page keeps its kind and key;
// a sale record its key. Never a position.
var _rrNavItems = {}, _rrNavItemSeq = 0;
var RR_NAV_ITEMS_KEPT = 80;        // how many item pages back the table remembers
if (typeof window !== 'undefined') window._rrNavItemCur = 0;
function _rrNavSameItem(a, b) {
  if (!a || !b || a.k !== b.k) return false;
  if (a.k === 'item') {
    if (a.inv || b.inv) return String(a.inv || '') === String(b.inv || '');
    return !!a.row && a.row === b.row && !!(a.opts && a.opts.wantMode) === !!(b.opts && b.opts.wantMode);
  }
  if (a.k === 'non') return a.type === b.type && String(a.key) === String(b.key);
  return String(a.key) === String(b.key);
}
// Called by the three item-page openers, just BEFORE showPage('itemdetail').
function rrNavItem(rec) {
  try {
    var cur = _rrNavItems[window._rrNavItemCur];
    if (cur && _rrNavSameItem(cur, rec)) { _rrNavItems[window._rrNavItemCur] = rec; return window._rrNavItemCur; }
    var n = ++_rrNavItemSeq;
    _rrNavItems[n] = rec;
    delete _rrNavItems[n - RR_NAV_ITEMS_KEPT];
    window._rrNavItemCur = n;
    return n;
  } catch (e) { return 0; }
}
// keepplace (2026-11-29): the copy the item page on screen shows, by its
// inventory ID — from THIS page's own record (rrNavItem above), so a set,
// catalog or sold page (no copy) and a Want-list view answer '' — never a copy
// left over from an older item page. app-collection.js rrReturnToRow uses it.
function rrNavCurCopyInv() {
  try {
    var cur = _rrNavItems[window._rrNavItemCur];
    if (!cur || cur.k !== 'item' || (cur.opts && cur.opts.wantMode)) return '';
    return String(cur.inv || '').trim();
  } catch (e) { return ''; }
}
if (typeof window !== 'undefined') window.rrNavCurCopyInv = rrNavCurCopyInv;
// What KIND of page the item page on screen is: 'item' (a catalog item or a
// copy), 'non' (set / catalog / paper), 'sold', or '' — from the same record.
function rrNavCurKind() {
  try { var cur = _rrNavItems[window._rrNavItemCur]; return cur && cur.k ? String(cur.k) : ''; } catch (e) { return ''; }
}
if (typeof window !== 'undefined') window.rrNavCurKind = rrNavCurKind;
// What is on screen now, for a history step.
function rrNavCtx(name) {
  var pg = name;
  if (!pg) { var a = document.querySelector('.page.active'); pg = a ? a.id.replace('page-', '') : 'dashboard'; }
  return { appPage: pg, item: pg === 'itemdetail' ? (window._rrNavItemCur || 0) : 0 };
}
// Does this step's item page show what is on screen right now?
function _rrNavStepIsCurrent(st) {
  var loadOk = !!(window.BackStack && BackStack.load && st.s === BackStack.load());
  if (!loadOk) return false;
  return _rrNavSameItem(_rrNavItems[st.item], _rrNavItems[window._rrNavItemCur]);
}
// Draw the item a step names. false = it cannot be shown (the copy was sold or
// removed, the record is gone, the step is from before a reload) — Back then
// moves on to the step before it.
function _rrNavShowItem(st) {
  // Review 2026-11-11 (F6): "the item on screen" moves to this step's item
  // only when it really was drawn; a step passed over leaves it as it was.
  var was = window._rrNavItemCur, ok = false;
  try { ok = _rrNavShowItemTry(st); } finally { if (!ok) window._rrNavItemCur = was; }
  return ok;
}
function _rrNavShowItemTry(st) {
  try {
    if (!(window.BackStack && BackStack.load && st.s === BackStack.load())) return false;
    var r = _rrNavItems[st.item];
    if (!r) return false;
    window._rrNavItemCur = st.item;
    if (r.k === 'item') {
      if (r.inv) {
        var inv = String(r.inv);
        var pd = (state.personalData || {})[inv]
          || Object.values(state.personalData || {}).find(function (p) { return p && String(p.inventoryId) === inv; });
        if (!pd || typeof _openOwnedByInvId !== 'function') return false;
        _openOwnedByInvId(inv);
      } else {
        if (!r.row) return false;
        var i = (typeof _masterIdxOf === 'function') ? _masterIdxOf(r.row) : -1;
        if (i < 0 && typeof findMaster === 'function') {
          var m = findMaster(r.row.itemNum, r.row.variation, r.row);   // the row itself says which catalog
          i = (m && typeof _masterIdxOf === 'function') ? _masterIdxOf(m) : -1;
        }
        if (i < 0) return false;
        showItemDetailPage(i, '', r.opts);
      }
    } else if (r.k === 'non') {
      var cfg = (window.NON_ITEM_DETAIL_CONFIG || {})[r.type];
      if (!cfg) return false;
      var bucket = state;
      cfg.bucketPath.split('.').forEach(function (seg) { bucket = bucket && bucket[seg]; });
      if (!bucket || !bucket[r.key]) return false;
      showNonItemDetailPage(r.type, r.key);
    } else if (r.k === 'sold') {
      if (!(state.soldData || {})[r.key] || typeof showSoldDetailPage !== 'function') return false;
      showSoldDetailPage(r.key);
    } else return false;
    var dp = document.getElementById('page-itemdetail');
    return !!(dp && dp.classList.contains('active'));
  } catch (e) { console.warn('[back] item step', e); return false; }
}
if (typeof window !== 'undefined') {
  window.rrNavItem = rrNavItem; window.rrNavCtx = rrNavCtx;
  try { if (window.BackStack && BackStack.setCtx) BackStack.setCtx(function () { return rrNavCtx(); }); } catch (e) {}
}

// v0.9.1847 — the core pages' builders, on THE ONE LIST (config.js). The
// dashboard is not on it on purpose: it is built at start and kept current by
// data events (v1834), and showing it must not rebuild it.
rrRegisterPage('browse', function () { renderBrowse(); _applyDisclaimerPref(); });
rrRegisterPage('collection', function () { if (typeof buildCollectionPage === 'function') buildCollectionPage(); });
rrRegisterPage('reports', function () { if (typeof renderReportLibrary === 'function') renderReportLibrary(); });
rrRegisterPage('sold', function () { buildSoldPage(); });
rrRegisterPage('forsale', function () { buildForSalePage(); });
rrRegisterPage('parts', function () { if (typeof buildPartsPage === 'function') buildPartsPage(); });
rrRegisterPage('sets', function () { buildSetsPage(); _applyDisclaimerPref(); });
rrRegisterPage('upgrade', function () { buildUpgradePage(); });
rrRegisterPage('prefs', function () { buildPrefsPage(); });
rrRegisterPage('vault', function () { vaultRenderPage(); });
rrRegisterPage('tools', function () { if (typeof buildToolsPage === 'function') buildToolsPage(); });
rrRegisterPage('contacts', function () { if (typeof buildContactsPage === 'function') buildContactsPage(); });   // contacts hook

// ── Sets/Disclaimer/Contact modal/Upgrade page builders moved to app-pages.js (Session 111, Round 2 Chunk 14) ──
// ── parseJwt moved to app-auth.js (Session 110, Round 2 Chunk 11) ──

// ── INIT ────────────────────────────────────────────────────────

// v0.9.1287 — PAINT THE FIRST SCREEN AS SOON AS THE PAGE IS READ.
//
// window.onload (below) does not fire until EVERY subresource has arrived —
// every stylesheet, every image, Google's sign-in script, Google's fonts. The
// app's own 68 scripts parse in about half a second, but the first screen was
// built inside onload, so on a slow connection the user stared at a blank
// page for as long as Google's servers took. Measured 2026-08-03 with the
// font server stalled 3s: 3.2s to first screen. With this, 0.58s.
//
// DOMContentLoaded fires when the HTML and scripts are parsed — no waiting on
// anything external. _rrShowFirstScreen() (app-auth.js) is the ONE place that
// decides which screen applies, and it needs only localStorage, sessionStorage
// and the URL, so it is safe to run this early. onload still calls it again;
// everything it does is idempotent.
//
// Two things it must NOT do, and does not:
//   1. Touch _checkOAuthRedirect(). That function consumes the token out of
//      the URL. When _rrOAuthReturnPending() says we are mid-redirect we paint
//      nothing and leave that whole path to initGoogle() — which is exactly
//      what happens today, so no regression, just no early paint that once.
//   2. Throw. If anything in here fails the app must still boot normally, so
//      the failure is logged and onload paints the screen the old way.
function _rrEarlyFirstScreen() {
  try {
    if (typeof _rrShowFirstScreen !== 'function') return;
    if (typeof _rrOAuthReturnPending === 'function' && _rrOAuthReturnPending()) return;
    _rrShowFirstScreen();
  } catch (e) {
    console.warn('[boot] early first screen failed; window.onload will paint it', e);
  }
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', _rrEarlyFirstScreen);
} else {
  _rrEarlyFirstScreen();
}

window.onload = () => {
  // If a sign-in was in progress when the page reloaded (mobile Chrome
  // sometimes reloads on OAuth return), show the overlay immediately so
  // users don't see the auth screen flash before the token callback fires.
  try {
    if (sessionStorage.getItem('lv_signing_in') === '1' && typeof _showSignInLoadingOverlay === 'function') {
      _showSignInLoadingOverlay();
      window._signInInFlight = true;
    }
  } catch(e) {}
  if (typeof google !== 'undefined') { initGoogle(); return; }
  // v0.9.826 (TODO-003): Google's sign-in script didn't load — slow network
  // or fully offline. Give it a moment (async script may still arrive), then
  // fall back to view-only offline mode for returning users.
  setTimeout(function () {
    if (typeof google !== 'undefined') { initGoogle(); return; }
    setTimeout(function () {
      if (typeof google !== 'undefined') { initGoogle(); return; }
      if (typeof _enterOfflineMode === 'function') _enterOfflineMode();
    }, 2500);
  }, 1500);
};

// ── Back-button handler — initialized inside buildApp() ─────────────────────
var _navSuppressHistory = false;
var _backButtonInited = false;

function _initBackButton() {
  if (_backButtonInited) return;
  _backButtonInited = true;

  // The floor and the first page (back-stack.js seed): the floor is where
  // "press back again to exit" leaves the app from.
  try { if (window.BackStack && BackStack.setCtx) BackStack.setCtx(function () { return rrNavCtx(); }); } catch (eCtx) {}
  if (window.BackStack && typeof BackStack.seed === 'function') BackStack.seed({ appPage: 'dashboard', item: 0 });

  // ── 2026-11-11 (backtruth) — THE Back rule ────────────────────────────────
  // back-stack.js hears every Back press first: an open pop-up is closed there
  // and this never runs. What reaches here is a Back press that landed on a
  // history step with no pop-up to close. That step says what it shows; this
  // shows it. NOTHING HERE ADDS A HISTORY STEP — a step added while answering
  // a Back press made Chrome close the app on the next Back (T-2026-11-08-03).
  // tests/backtruth_tests.js holds the guard: no pushState inside this
  // handler, proved on a planted offender.
  var _stayOn = function (c) { if (window.BackStack && typeof BackStack.stay === 'function') BackStack.stay(c || null); };
  var _hops = 0;
  window.addEventListener('popstate', function(e) {
    var state = e.state || {};

    // The Add window's own return stamp (v0.9.1191) is spent here and nowhere
    // else; the window's rewind never reaches this handler (back-stack.js
    // swallows its own walks), so a stamp found here is only ever stale.
    if (window._rrWizardReturn) window._rrWizardReturn = null;

    // ── Case 1: the Add window is open and back-stack.js did not hold it ──
    var wizModal = document.getElementById('wizard-modal');
    if (wizModal && wizModal.classList.contains('open')) {
      // review 2026-11-05 (A2): never below the step a part-way window opened at (wizard._floorStep)
      var _wFloor = (typeof wizard !== 'undefined' && wizard && typeof wizard._floorStep === 'number') ? wizard._floorStep : 0;
      if (typeof wizard !== 'undefined' && wizard.step > _wFloor) {
        wizard.step--;
        // Step back over any skipIf steps
        while (wizard.step > _wFloor && wizard.steps[wizard.step] && wizard.steps[wizard.step].skipIf && wizard.steps[wizard.step].skipIf(wizard.data)) {
          wizard.step--;
        }
        if (typeof renderWizardStep === 'function') renderWizardStep();
      } else {
        if (typeof closeWizard === 'function') closeWizard();
      }
      _stayOn();
      return;
    }

    // ── Case 2: a pop-up with no step of its own is open — close it ──
    var openOverlay = document.querySelector('.rb-overlay.open');
    if (openOverlay) {
      openOverlay.classList.remove('open');
      document.body.style.overflow = '';
      _stayOn();
      return;
    }

    var activePage = document.querySelector('.page.active');
    var activePageId = activePage ? activePage.id.replace('page-', '') : 'dashboard';
    var ours = state.rr === 1;
    var isFloor = !ours || state.appPage === 'base';   // a step this app did not write is below the floor

    // ── Case 4: on the Dashboard — "press back again to exit" ──
    // The next Back must leave the app, so walk down to the floor and stay
    // there. A tap on anything instead adds a fresh step above it.
    if (activePageId === 'dashboard') {
      _hops = 0;
      if (typeof showToast === 'function') showToast('Press back again to exit', 2000);   // how long the exit holds: back-stack.js CFG.exitMs
      if (window.BackStack && typeof BackStack.toFloor === 'function') BackStack.toFloor(isFloor ? 0 : state.d);
      return;
    }

    var _show = function (fn) {
      _navSuppressHistory = true;
      // v0.9.1325: the flag MUST come back down even when a page builder
      // throws — stuck true, no page ever wrote a history step again.
      try { return fn(); } finally { _navSuppressHistory = false; }
    };

    // ── Case 3a: the floor, from a page — the Dashboard, and stay above the floor ──
    if (isFloor) {
      _hops = 0;
      _show(function () { _rrGoBackTo('dashboard'); });
      _stayOn({ appPage: 'dashboard', item: 0 });
      return;
    }

    // ── Case 3b: show what this step says ──
    var dest = String(state.appPage || '');
    var shown = false;
    if (dest && document.getElementById('page-' + dest)) {
      if (dest === 'itemdetail') {
        if (!(activePageId === 'itemdetail' && _rrNavStepIsCurrent(state))) shown = _show(function () { return _rrNavShowItem(state); });
      } else if (dest !== activePageId) {
        _show(function () { _rrGoBackTo(dest); });
        shown = true;
      }
    }
    if (shown) { _hops = 0; return; }
    // Nothing to show for this step (the page already on screen, an item that
    // was sold or removed, a step from before a reload): this Back press moves
    // on to the step before it. Bounded, so a broken history can never spin.
    if (_hops < RR_BACK_MAX_HOPS) { _hops++; history.back(); }
    else { _hops = 0; _show(function () { _rrGoBackTo('dashboard'); }); }
  });
}
var RR_BACK_MAX_HOPS = 60;         // the most steps one Back press will pass over


// ── iOS INSTALL HINT ────────────────────────────────────────────
// Shows a one-time banner on iOS Safari when app is not installed as PWA
// ── iOS install hint + offline banner + listeners (moved to app-misc.js — Session 110, Round 2 Chunk 10) ──


// ── Bottom-nav "more" hint (v0.9.1019, Brad) ────────────────────────────
// Fade+chevron on the bar's right edge while there are off-screen buttons;
// hidden once scrolled to (near) the end. Re-checked on scroll and resize.
(function () {
  function _mnavHintSync() {
    var items = document.querySelector('.mobile-nav-items');
    var hint = document.getElementById('mnav-more');
    if (!items || !hint) return;
    var atEnd = items.scrollLeft + items.clientWidth >= items.scrollWidth - 8;
    var fits = items.scrollWidth <= items.clientWidth + 4;
    hint.classList.toggle('gone', atEnd || fits);
  }
  function _mnavHintWire() {
    var items = document.querySelector('.mobile-nav-items');
    if (!items || items._mnavHintWired) return;
    items._mnavHintWired = true;
    items.addEventListener('scroll', _mnavHintSync, { passive: true });
    window.addEventListener('resize', _mnavHintSync);
    _mnavHintSync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _mnavHintWire);
  else _mnavHintWire();
})();


// ── Device-back navigation helper (v0.9.1022, Brad) ─────────────────────
// showPage() alone leaves several pages showing stale content, so going back
// to them must also call their builder — the same calls the nav buttons make.
function _rrGoBackTo(name) {
  var mnav = document.getElementById('mnav-' + name)
          || document.querySelector('.mobile-nav-item[onclick*="\'' + name + '\'"]');
  showPage(name, mnav || null);
  // v0.9.1847: showPage fills the page in from THE ONE LIST — this used to
  // keep its own second copy of it (which built most pages twice). Only the
  // dashboard, which is deliberately not on the list, is refreshed here.
  try {
    if (name === 'dashboard' && typeof buildDashboard === 'function') buildDashboard();
  } catch (e) { console.warn('[back nav]', name, e); }
}
if (typeof window !== 'undefined') window._rrGoBackTo = _rrGoBackTo;
