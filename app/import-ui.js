// ═══════════════════════════════════════════════════════════════
// import-ui.js — Task #25 Phase 1 (Session 81): the import FLOW.
//
// Screens + writes only. All parsing/matching brains live in
// import-core.js (pure, node-tested). The relay's import_map action
// (v3.4) supplies AI suggestions; the user confirms everything;
// ONLY the deterministic code in this file writes.
//
// Phase 1 ships: .xlsx upload + paste entry, header detection,
// AI mapping + interview, grade conversion table (persists), triage,
// preview cards, WRITE of matched + manual rows, red→For Sale flow,
// one-click batch undo. Phase 2 (not here): ambiguous picker,
// custom/optional columns + wizard parity, community queue, photos.
//
// Stability notes:
//  - ExcelJS loads from CDN ONLY when the user opens Import — zero
//    cost to app startup.
//  - Every write carries the batch id (importBatch column) and a fresh
//    inventoryId; undo deletes by re-reading the sheet, never by
//    remembering row numbers (rows shift — Rule: stable ids only).
//  - _impWriteDone guard: the write step can not fire twice.
// ═══════════════════════════════════════════════════════════════

/* global state, PERSONAL_TAB, PERSONAL_SCHEMA, buildPersonalRow, sheetsAppend,
   sheetsGet, nextInventoryId, showToast, vaultPost, vaultGetToken, baseItemNum,
   rrMasterKeyOf, rrMasterRowIdOf, forceRefreshData, _prefGet, _prefSet, accessToken,
   _withTokenRetry, rrImpNormCell, rrImpDetectHeaderRow, rrImpNormHeader,
   rrImpGroupLayouts, rrImpPaletteFromStylesXml, rrImpResolveFillRgb,
   rrImpFillSig, rrImpFillGroups, rrImpHeuristicMap, rrImpApplyMapping,
   rrImpCleanMoney, rrImpCollectGrades, rrImpGuessCondition, rrImpTriage,
   rrImpCopyCounterEvidence, rrImpBuildAiPayload, rrImpValidateAiAnswer */

var _imp = null;          // the whole in-flight import; null = closed
var _impWriteDone = false; // double-fire guard for the write step

var _IMP_EXCELJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';
var _IMP_GRADE_PREF = 'rr_grade_table_v1';
var _IMP_BATCH_PREF = 'rr_import_batches_v1';

// Session 85: ONE writer for the batch record. Created with status
// 'writing' BEFORE the first append (so a half-finished import is still
// removable), updated per chunk with the photo ids uploaded so far, and
// finalised with status 'done'. Merge, never clobber.
function _impRecordBatch(batchId, patch) {
  try {
    var batches = JSON.parse(_prefGet(_IMP_BATCH_PREF, '[]'));
    var b = null;
    for (var i = 0; i < batches.length; i++) if (batches[i].id === batchId) b = batches[i];
    if (!b) { b = { id: batchId, when: new Date().toISOString() }; batches.push(b); }
    Object.keys(patch || {}).forEach(function (k) { b[k] = patch[k]; });
    _prefSet(_IMP_BATCH_PREF, JSON.stringify(batches.slice(-10)));
  } catch (e) {}
}

// ── Entry ───────────────────────────────────────────────────────
function rrImportOpen() {
  if (document.getElementById('imp-overlay')) return;
  _imp = {
    step: 'entry', tabs: [], palette: null, fillGroups: [], groups: [],
    mappings: {},          // tabName → { headerNorm: field }
    tabClass: {},          // tabName → trains|books|vehicles|other
    skipTabs: {},          // tabName → true
    aiUsed: false, aiAnswers: {}, questions: [], answers: {},
    tabMaker: {},          // tabName → confirmed maker ('' = per-row / unknown)
    tabYearMeans: {},      // tabName → true when a year in the description IS the item's year
    tabSubType: {},
    autoResolved: null,  // v0.9.1533: {byDescription, byVariation}
    eraSettled: null,    // v0.9.1533: {postwar, prewar, asked} from the era check
    killPlaceholder: {}, // v0.9.1548: "field|value" the user says means blank
    qtyKey: '',          // the mapped field holding a count, if any
    qtyMode: '',         // '' (undecided) | 'expand' | 'keep' | 'ignore'
    placeholders: [],
    nearMissPicks: {},   // v0.9.1538: number → 'mine' | 'c<index>'
    nearMissResolved: null,
    ambigPicks: {},      // v0.9.1531: groupKey → 'mine' | 'c<index>'
    ambigResolved: null,
    yearsByTab: {},      // v0.9.1530: tab → years filled from descriptions
    unmatchedTabs: [],   // v0.9.1529: tabs where nothing matched the catalog
    tabClassLocked: {},  // v0.9.1529: tabs the user has answered for
    afterCatalog: '',    // v0.9.1527: step to resume once the catalog is ready
    catalogSkipped: false,
    catalogTimer: null,
    typeSkip: {},        // v0.9.1526: types the user unticked on triage
    showTypes: false,        // tabName → optional narrower name (v0.9.1522)
    tabType: {},           // tabName → confirmed item type for non-train tabs
    skippedSummary: 0,     // "Total:" rows dropped (v1509)
    fillMeaning: '',       // for sale | sold | repair | formatting | other
    priceWhen: '',         // now | later
    gradeTable: [],        // [{ raw, condition, count }]
    staged: [], triage: null, itemPrices: {},
    batchId: 'IMP' + Date.now().toString(36).toUpperCase(),
    // 2026-11-29 (importroundtrip)
    exportLayout: null,    // rrImpExportLayout when the file is a Rail Roster export
    customNames: {},       // slot → the member's own name, from an export heading
    alreadyHere: [],       // export rows already in this collection (not added again)
    stickerClash: [],      // sticker codes left off (another copy here has it)
    photoFolderClash: [],  // photo folder links left off (another copy here uses it)
  };
  _impWriteDone = false;
  var ov = document.createElement('div');
  ov.id = 'imp-overlay';
  // v0.9.1524: tells the deploy-reload guard in index.html that a flow is in
  // progress. A new version waits until this overlay closes.
  ov.setAttribute('data-rr-busy', 'import');
  ov.innerHTML = '<div id="imp-panel"><div id="imp-head">' +
    // v0.9.2024 (Brad): "take the beta tag off" — Import is open to every
    // user, so its title carries no BETA badge (recording_mode_beta_tests).
    '<div id="imp-title">Import a Spreadsheet</div>' +
    '<button aria-label="Close" id="imp-close" onclick="rrImportClose()">✕</button></div>' +
    '<div id="imp-body"></div></div>';
  document.body.appendChild(ov);
  _impInjectCss();
  _impRender();
}

function rrImportClose() {
  if (_imp && _imp.step === 'writing') { showToast('Import is writing — let it finish', 2500, true); return; }
  var ov = document.getElementById('imp-overlay');
  if (ov) ov.remove();
  _imp = null;
}

function _impInjectCss() {
  if (document.getElementById('imp-css')) return;
  var s = document.createElement('style');
  s.id = 'imp-css';
  s.textContent =
    '#imp-overlay{position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9500;display:flex;align-items:center;justify-content:center;padding:1rem}' +
    '#imp-panel{background:var(--surface,#1c1c22);color:var(--text,#eee);border:1px solid var(--border,#333);border-radius:14px;width:min(680px,96vw);max-height:92vh;max-height:92dvh;display:flex;flex-direction:column;overflow:hidden}' +
    '#imp-head{display:flex;justify-content:space-between;align-items:center;padding:0.8rem 1rem;border-bottom:1px solid var(--border,#333)}' +
    '#imp-title{font-weight:700;font-size:1.05rem}' +
    '#imp-close{background:none;border:none;color:var(--text-dim,#999);font-size:1.1rem;cursor:pointer;padding:0.2rem 0.5rem}' +
    '#imp-body{padding:1rem;overflow-y:auto}' +
    '.imp-drop{border:2px dashed var(--border,#555);border-radius:12px;padding:2rem 1rem;text-align:center;cursor:pointer;color:var(--text-mid,#bbb)}' +
    '.imp-drop.drag{border-color:var(--accent,#c33)}' +
    '.imp-btn{padding:0.5rem 1rem;border-radius:8px;border:1px solid var(--border,#444);background:var(--surface2,#26262e);color:var(--text,#eee);cursor:pointer;font-size:0.9rem}' +
    '.imp-btn.primary{background:var(--accent,#c33);border-color:var(--accent,#c33);color:#fff;font-weight:600}' +
    '.imp-btn:disabled{opacity:0.45;cursor:default}' +
    '.imp-foot{display:flex;justify-content:space-between;gap:0.5rem;margin-top:1.1rem}' +
    '.imp-row{display:flex;align-items:center;gap:0.6rem;padding:0.4rem 0;border-bottom:1px solid var(--border,#2a2a30);font-size:0.88rem}' +
    '.imp-sel{background:var(--surface2,#26262e);color:var(--text,#eee);border:1px solid var(--border,#444);border-radius:6px;padding:0.25rem 0.4rem;font-size:0.85rem;max-width:12rem}' +
    '.imp-swatch{display:inline-block;width:0.95rem;height:0.95rem;border-radius:3px;border:1px solid #0006;vertical-align:-0.15rem}' +
    '.imp-card{border:1px solid var(--border,#333);border-radius:10px;padding:0.7rem 0.8rem;margin:0.5rem 0;background:var(--surface2,#222228)}' +
    '.imp-qopt{display:block;width:100%;text-align:left;margin:0.25rem 0}' +
    '.imp-muted{color:var(--text-dim,#999);font-size:0.8rem}' +
    '.imp-badge{font-size:0.65rem;border-radius:4px;padding:0.08rem 0.35rem;margin-left:0.4rem;vertical-align:middle}' +
    '.imp-badge.sale{background:#a33;color:#fff}.imp-badge.manual{background:#666;color:#fff}.imp-badge.match{background:#2a6;color:#fff}' +
    '.imp-num{font-family:monospace;font-weight:600}' +
    '.imp-h{font-weight:700;margin:0.2rem 0 0.6rem;font-size:0.98rem}' +
    '.imp-prog{height:8px;background:var(--surface2,#2a2a30);border-radius:4px;overflow:hidden;margin:0.8rem 0}' +
    '.imp-prog>div{height:100%;background:var(--accent,#c33);width:0%;transition:width 0.2s}@keyframes imp-slide{0%{margin-left:-40%}100%{margin-left:100%}}.imp-prog.busy>div{width:40%!important;animation:imp-slide 1.2s linear infinite}' +
    '.imp-money{width:6.5rem;background:var(--surface2,#26262e);color:var(--text,#eee);border:1px solid var(--border,#444);border-radius:6px;padding:0.25rem 0.4rem;font-size:0.85rem}' +
    // v0.9.1523: two-column mapping screen — rows left, definitions right.
    '.imp-2col{display:flex;gap:1rem;align-items:flex-start}' +
    '.imp-2col-main{flex:1;min-width:0}' +
    '.imp-2col-aside{width:270px;flex-shrink:0;position:sticky;top:0;max-height:60vh;max-height:60dvh;overflow:auto}' +
    '#imp-panel.wide{width:min(1080px,96vw);max-width:1080px}' +
    '@media (max-width:900px){.imp-2col{display:block}.imp-2col-aside{width:auto;position:static;max-height:none;margin-top:0.6rem}#imp-panel.wide{max-width:min(680px,96vw)}}';
  document.head.appendChild(s);
}

function _impBody() { return document.getElementById('imp-body'); }
function _impEsc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function _impRender() {
  if (!_imp) return;
  // The mapping step needs room for its definitions panel; every other step
  // keeps the narrow dialog.
  try {
    var _pnl = document.getElementById('imp-panel');
    if (_pnl) _pnl.classList[_imp.step === 'mapping' ? 'add' : 'remove']('wide');
  } catch (e) {}
  var fn = {
    entry: _impStepEntry, consent: _impStepConsent, mapping: _impStepMapping,
    tabfacts: _impStepTabFacts, catalog: _impStepCatalog,
    interview: _impStepInterview, grades: _impStepGrades, cleanup: _impStepCleanup, triage: _impStepTriage,
    prices: _impStepPrices, eracheck: _impStepEraCheck, ambig: _impStepAmbig, nearmiss: _impStepNearMiss, preview: _impStepPreview, photos: _impStepPhotos, writing: _impStepWriting,
    done: _impStepDone,
  }[_imp.step];
  if (fn) fn();
}

// ── Step: entry (file or paste) ─────────────────────────────────
function _impStepEntry() {
  // Session 85: a batch that started writing and never finished (closed
  // tab mid-import) left lv_imp_active behind. Photos and the staged rows
  // cannot resume after a reload — the honest offer is one-tap removal of
  // the partial batch, then a clean re-run.
  var _orphan = '';
  try {
    var _act = JSON.parse(localStorage.getItem('lv_imp_active') || 'null');
    if (_act && _act.id) {
      _orphan = '<div class="imp-card" style="border-color:var(--accent2)"><b>⚠ A previous import was interrupted.</b> ' +
        '<span class="imp-muted">Batch ' + _impEsc(_act.id) + ' started writing and did not finish. ' +
        'Remove the partial import, then run it again with your file and photo folder.</span><br>' +
        '<button class="imp-btn" style="margin-top:0.4rem" onclick="rrImportUndo(\'' + _impEsc(_act.id) + '\',this)">Remove partial import</button></div>';
    }
  } catch (eOr) {}
  _impBody().innerHTML = _orphan +
    '<div class="imp-h">Bring in a collection you already track in a spreadsheet.</div>' +
    '<div class="imp-drop" id="imp-drop" onclick="document.getElementById(\'imp-file\').click()">' +
    '<div style="font-size:1.6rem">📄</div><div><strong>Drop your Excel file here</strong> or tap to choose</div>' +
    '<div class="imp-muted">Excel (.xlsx) works best — row colors and every tab come along. CSV works too.</div></div>' +
    '<input type="file" id="imp-file" accept=".xlsx,.csv" style="display:none">' +
    // v0.9.1542 (Brad). The old one-liner — "Google Sheets: File → Download →
    // Microsoft Excel first" — sat inside the drop zone in small grey type,
    // where someone who keeps their list in Google Sheets is least likely to
    // read it. A browser cannot fetch a Google Sheet directly (Google sends
    // no CORS headers), so downloading really is the route; the least we can
    // do is spell it out where the question actually occurs, once, in full.
    '<div class="imp-card" style="margin-top:0.6rem">' +
      '<div style="font-weight:600;font-size:0.86rem;margin-bottom:0.3rem">Keep your list in Google Sheets?</div>' +
      '<div class="imp-muted" style="font-size:0.78rem;line-height:1.6">' +
        'Save it as an Excel file first — it takes about ten seconds and nothing changes in your original.<br>' +
        '<strong>1.</strong> Open your sheet in Google Sheets.<br>' +
        '<strong>2.</strong> <strong>File</strong> \u2192 <strong>Download</strong> \u2192 ' +
        '<strong>Microsoft Excel (.xlsx)</strong>.<br>' +
        '<strong>3.</strong> Drag that downloaded file into the box above.<br>' +
        '<span style="color:var(--text-dim)">Your tabs, row colours and every column come across. ' +
        'Nothing is shared and nothing is made public \u2014 the file never leaves your computer ' +
        'until you drop it here.</span>' +
      '</div></div>' +
    '<div style="text-align:center;margin:0.7rem 0" class="imp-muted">— or —</div>' +
    '<textarea id="imp-paste" placeholder="Paste rows copied from a simple spreadsheet (headers first)" ' +
    'style="width:100%;min-height:5.5rem;background:var(--surface2,#26262e);color:var(--text,#eee);border:1px solid var(--border,#444);border-radius:8px;padding:0.5rem;font-size:0.82rem"></textarea>' +
    '<div class="imp-foot"><span></span><button class="imp-btn primary" id="imp-paste-go">Use pasted rows</button></div>';
  var drop = document.getElementById('imp-drop');
  drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('drag'); });
  drop.addEventListener('dragleave', function () { drop.classList.remove('drag'); });
  drop.addEventListener('drop', function (e) {
    e.preventDefault(); drop.classList.remove('drag');
    var f = e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) _impLoadAnyFile(f);
  });
  document.getElementById('imp-file').addEventListener('change', function (e) {
    if (e.target.files && e.target.files[0]) _impLoadAnyFile(e.target.files[0]);
  });
  document.getElementById('imp-paste-go').onclick = function () {
    var txt = document.getElementById('imp-paste').value || '';
    if (txt.trim().length < 10) { showToast('Paste a few rows first', 2500, true); return; }
    _impLoadPaste(txt);
  };
}

// v0.9.1508: one entry point for BOTH drop and pick. A .csv (or .txt) is read
// as text and routed to the same parser the paste box uses; anything else goes
// down the ExcelJS path. Keeps colors/tabs for xlsx, adds a path for the many
// people whose list is a plain CSV.
function _impLoadAnyFile(file) {
  var name = String((file && file.name) || '').toLowerCase();
  if (/\.(csv|tsv|txt)$/.test(name)) {
    var reader = new FileReader();
    reader.onload = function () { _impLoadPaste(String(reader.result || '')); };
    reader.onerror = function () { showToast('Could not read that file', 3000, true); };
    reader.readAsText(file);
    return;
  }
  _impLoadFile(file);
}

// ExcelJS on demand — never part of app startup.
function _impEnsureExcelJs() {
  return new Promise(function (resolve, reject) {
    if (typeof ExcelJS !== 'undefined') { resolve(); return; }
    var s = document.createElement('script');
    s.src = _IMP_EXCELJS_URL;
    s.onload = function () { resolve(); };
    s.onerror = function () { reject(new Error('ExcelJS load failed')); };
    document.head.appendChild(s);
  });
}

// Pull one entry's text straight out of the xlsx zip (for styles.xml —
// ExcelJS does not surface custom indexed palettes). Native
// DecompressionStream: no extra library.
async function _impZipEntryText(buf, entryName) {
  try {
    var bytes = new Uint8Array(buf);
    var name = new TextEncoder().encode(entryName);
    outer:
    for (var i = 0; i + 30 < bytes.length; i++) {
      if (bytes[i] !== 0x50 || bytes[i + 1] !== 0x4b || bytes[i + 2] !== 0x03 || bytes[i + 3] !== 0x04) continue;
      var nameLen = bytes[i + 26] | (bytes[i + 27] << 8);
      if (nameLen !== name.length) continue;
      for (var j = 0; j < name.length; j++) if (bytes[i + 30 + j] !== name[j]) continue outer;
      var method = bytes[i + 8] | (bytes[i + 9] << 8);
      var extraLen = bytes[i + 28] | (bytes[i + 29] << 8);
      var start = i + 30 + nameLen + extraLen;
      var slice = bytes.subarray(start);
      if (method === 0) return new TextDecoder().decode(slice);
      if (method === 8 && typeof DecompressionStream !== 'undefined') {
        var ds = new DecompressionStream('deflate-raw');
        var stream = new Blob([slice]).stream().pipeThrough(ds);
        // Streamed entries run past the entry's end; the inflater stops at
        // end-of-stream on its own and we swallow the trailing-junk error.
        var chunks = [], reader = stream.getReader();
        try {
          for (;;) { var r = await reader.read(); if (r.done) break; chunks.push(r.value); }
        } catch (e) { /* deflate hit the next zip entry — fine, we have the data */ }
        var total = chunks.reduce(function (n, c) { return n + c.length; }, 0);
        var out = new Uint8Array(total), off = 0;
        chunks.forEach(function (c) { out.set(c, off); off += c.length; });
        return new TextDecoder().decode(out);
      }
      return null;
    }
  } catch (e) { /* palette is a nice-to-have — fills still group by signature */ }
  return null;
}

async function _impLoadFile(file) {
  _impBody().innerHTML = '<div class="imp-h">Reading ' + _impEsc(file.name) + '…</div><div class="imp-prog busy"><div></div></div>';
  try {
    await _impEnsureExcelJs();
    var buf = await file.arrayBuffer();
    var stylesXml = await _impZipEntryText(buf, 'xl/styles.xml');
    _imp.palette = stylesXml ? rrImpPaletteFromStylesXml(stylesXml) : null;
    var wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    var tabs = [];
    wb.eachSheet(function (ws) {
      var raw = [];
      var scanMax = Math.min(ws.rowCount, 8);
      for (var r = 1; r <= scanMax; r++) raw.push((ws.getRow(r).values || []).slice(1));
      var hIdx = rrImpDetectHeaderRow(raw);
      var tab = { name: ws.name, headerRow: hIdx, headers: [], rows: [] };
      if (hIdx >= 0) {
        tab.headers = raw[hIdx].map(rrImpNormCell);
        for (var dr = hIdx + 2; dr <= ws.rowCount; dr++) {
          var row = ws.getRow(dr);
          // impzeros (2026-12-01): a number Excel SHOWS with leading zeros (format 000000) is read as shown
          var cells = (row.values || []).slice(1).map(function (v, i) { return rrImpZeroPad(v, row.getCell(i + 1).numFmt); });
          var isEmpty = true;
          for (var c = 0; c < cells.length; c++) if (rrImpNormCell(cells[c]) !== '') { isEmpty = false; break; }
          if (isEmpty) continue;
          var fill = row.getCell(1).fill;
          var sig = rrImpFillSig(fill);
          tab.rows.push({
            cells: cells, rowIdx: dr, fillSig: sig,
            fillRgb: sig ? rrImpResolveFillRgb(fill && fill.fgColor, _imp.palette) : null,
          });
        }
      }
      tabs.push(tab);
    });
    _impAfterParse(tabs);
  } catch (e) {
    console.warn('[Import] read failed:', e);
    _impBody().innerHTML = '<div class="imp-h">Could not read that file.</div>' +
      '<div class="imp-muted">Is it a .xlsx? (.xls and .numbers need a "Save as .xlsx" first.)</div>' +
      '<div class="imp-foot"><button class="imp-btn" onclick="_imp.step=\'entry\';_impRender()">← Try again</button><span></span></div>';
  }
}

function _impLoadPaste(txt) {
  // 2026-11-29 (importroundtrip): ONE quote-aware reader (import-core.js) — the
  // old split-on-commas could not read a single cell of the app's own export.
  var _parsed = rrImpParseDelimited(String(txt || ''));
  var grid = _parsed.rows;
  if (_parsed.looseQuotes && typeof showToast === 'function') showToast(RR_IMP_ROUND_TRIP.looseQuotes, 7000, true);
  if (!grid.length) grid = [['']];
  var hIdx = rrImpDetectHeaderRow(grid.slice(0, 8));
  if (hIdx < 0) hIdx = 0;
  var tab = { name: 'Pasted rows', headerRow: hIdx, headers: grid[hIdx].map(rrImpNormCell), rows: [] };
  for (var r = hIdx + 1; r < grid.length; r++) {
    tab.rows.push({ cells: grid[r], rowIdx: r + 1, fillSig: '', fillRgb: null });
  }
  _impAfterParse([tab]);
}

function _impAfterParse(tabs) {
  var usable = tabs.filter(function (t) { return t.headerRow >= 0 && t.rows.length > 0; });
  if (!usable.length) {
    _impBody().innerHTML = '<div class="imp-h">No tables found.</div>' +
      '<div class="imp-muted">We looked for a header row (like "Item #, Brand, …") on every tab and came up empty.</div>' +
      '<div class="imp-foot"><button class="imp-btn" onclick="_imp.step=\'entry\';_impRender()">← Try again</button><span></span></div>';
    return;
  }
  _imp.tabs = usable;
  _imp.skipped = tabs.length - usable.length;
  _imp.fillGroups = rrImpFillGroups(usable);
  _imp.groups = rrImpGroupLayouts(usable);
  // 2026-11-29 (importroundtrip): a Rail Roster export goes back column for
  // column by its own headings — no guessing, nothing sent to the automatic
  // setup. The column screen still shows, so the member sees where each goes.
  _imp.exportLayout = null;
  if (usable.length === 1) {
    var _xl = rrImpExportLayout(usable[0].headers || [], _impExportCtx());
    if (_xl.isExport) { _imp.exportLayout = _xl; _impFillFromExport(); _imp.step = 'mapping'; _impRender(); return; }
  }
  _imp.step = 'consent';
  _impRender();
}

// ── A Rail Roster export (2026-11-29, importroundtrip) ──────────
// What the layout reader needs from the live app: the column list, the
// not-imported list, the extra fields, the Catalog headings the export adds,
// and this account's own custom column names (so "Show Booth" finds the slot
// called Show Booth here).
function _impExportCtx() {
  var byName = {};
  try {
    rrCustomSlotKeys().forEach(function (k) {
      var nm = _impCustomNameOf(k);
      if (nm) byName[rrImpNormHeader(nm)] = k;
    });
  } catch (e) {}
  return {
    schema: (typeof PERSONAL_SCHEMA !== 'undefined' && PERSONAL_SCHEMA) || [],
    not: (typeof RR_IMPORT_NOT_DESTINATIONS !== 'undefined' && RR_IMPORT_NOT_DESTINATIONS) || {},
    userFields: window.RR_USER_FIELDS || [],
    catalogHeads: ((typeof RR_FULL_EXPORT !== 'undefined' && RR_FULL_EXPORT && RR_FULL_EXPORT.catalog) || []).map(function (c) { return c.header; })
      .concat((typeof RR_KW_SHOW !== 'undefined' && RR_KW_SHOW.exportHeader) ? [RR_KW_SHOW.exportHeader] : []),   // kwnumbers: the export's KW column is the catalog's, switch on or off
    customByName: byName,
  };
}
// The mapping straight from the export's headings. A column the member named
// ("Owner (Custom 3)") goes to: a custom column already called Owner here;
// else Custom 3 if it is still unnamed here; else the first unnamed custom
// column; else nowhere yet (shown on the column screen to place).
function _impFillFromExport() {
  var L = _imp.exportLayout, t = _imp.tabs[0];
  _imp.aiUsed = false; _imp.aiGradeTable = []; _imp.aiQuestions = [];
  var map = Object.assign({}, L.map), taken = {};
  _imp.customNames = {};
  // review must-fix 2: every export carries every column, most of them empty.
  // A column with nothing in it on any row goes nowhere — so importing a file
  // never names a spare custom column or switches on a field it has no data for.
  var filled = {};
  (t.headers || []).forEach(function (h, i) {
    var n = rrImpNormHeader(h);
    if (n && (t.rows || []).some(function (r) { return rrImpNormCell((r.cells || [])[i]) !== ''; })) filled[n] = 1;
  });
  Object.keys(map).forEach(function (n) {
    if (map[n] !== 'ignore' && !filled[n]) { map[n] = 'ignore'; L.roles[n] = 'empty'; }
  });
  Object.keys(L.custom).forEach(function (n) {
    if (!filled[n]) return;
    var c = L.custom[n], slot = _impResolveCustomSlot(c, taken);
    if (slot) { map[n] = slot; taken[slot] = 1; _imp.customNames[slot] = c.name || rrImpCustomHeadingName(n.charAt(0).toUpperCase() + n.slice(1)); }
    else delete map[n];
  });
  _imp.mappings[t.name] = map;
  _imp.tabClass[t.name] = 'trains';
  _imp.tabClassLocked[t.name] = true;   // review 2: an export's rows are never re-classed by guesswork
}
function _impResolveCustomSlot(c, taken) {
  var slots = rrCustomSlotKeys(), name = String(c.name || '').trim(), low = name.toLowerCase(), i;
  if (name) {
    for (i = 0; i < slots.length; i++) if (!taken[slots[i]] && _impCustomNameOf(slots[i]).toLowerCase() === low) return slots[i];
  }
  // open = unnamed AND unused by any row (rrTagCustomIsFree, bulk-tag.js — the one rule)
  var isOpen = function (k) { return (typeof rrTagCustomIsFree === 'function') ? rrTagCustomIsFree(k) : !_impCustomNameOf(k); };
  if (c.slot && !taken[c.slot] && isOpen(c.slot)) return c.slot;
  for (i = 0; i < slots.length; i++) if (!taken[slots[i]] && isOpen(slots[i])) return slots[i];
  return '';
}

// ── Step: AI consent ────────────────────────────────────────────
function _impStepConsent() {
  var nRows = _imp.tabs.reduce(function (n, t) { return n + t.rows.length; }, 0);
  _impBody().innerHTML =
    '<div class="imp-h">Found ' + _imp.tabs.length + ' tab' + (_imp.tabs.length > 1 ? 's' : '') + ' with ' + nRows.toLocaleString() + ' rows.</div>' +
    '<div class="imp-card">To set things up automatically, the import program looks at just the <strong>column headers and about 10 example rows per tab</strong> — never your whole inventory.' +
    '<div class="imp-muted" style="margin-top:0.4rem">Your data is never used to train anything. One-time setup; costs you nothing.</div></div>' +
    '<div class="imp-foot">' +
    '<button class="imp-btn" onclick="_impRunHeuristic()">Set up by hand instead</button>' +
    '<button class="imp-btn primary" onclick="_impRunAi()">Continue</button></div>';
}

async function _impRunAi() {
  _impBody().innerHTML = '<div class="imp-h">Looking at your spreadsheet…</div><div class="imp-prog busy"><div></div></div>' +
    '<div class="imp-muted">Working out which column is which.</div>';
  var answered = null;
  try {
    if (typeof vaultPost === 'function' && typeof vaultGetToken === 'function' && vaultGetToken()) {
      var payload = rrImpBuildAiPayload(_imp.tabs, _imp.fillGroups);
      var res = await vaultPost({ action: 'import_map', token: vaultGetToken(), data: payload });
      if (res && res.status === 200 && res.answer) {
        var v = rrImpValidateAiAnswer(res.answer, _imp.tabs);
        if (v.ok) answered = v;
      }
    }
  } catch (e) { console.warn('[Import] AI call failed:', e); }
  if (answered) {
    _imp.aiUsed = true;
    _imp.tabs.forEach(function (t) {
      _imp.mappings[t.name] = _impSanitizeMapping(answered.mappings[t.name] || rrImpHeuristicMap(t.headers).map);
      _imp.tabClass[t.name] = answered.tabClass[t.name] || 'trains';
    });
    _imp.aiGradeTable = answered.gradeTable || [];
    _imp.aiQuestions = answered.questions || [];
  } else {
    showToast('Automatic setup unavailable — using built-in guesses', 3000);
    _impFillHeuristic();
  }
  _imp.step = 'mapping';
  _impRender();
}

// v0.9.1509 (both found in Brad's live test):
// 1. The AI mapped TWO headers to the same field (Owner AND Collection ->
//    notes) — only one can win a write; the other silently vanished. First
//    claim keeps the field; later duplicates go unmapped (visible, fixable).
// 2. The AI mapped Shipper -> Has Box. Brad's spec (Session 80) is explicit:
//    Shipper is the outer shipping carton, NOT Has Box — both can be true.
//    A shipper-ish header may never claim hasBox.
function _impSanitizeMapping(map) {
  var out = {}, used = {};
  Object.keys(map || {}).forEach(function (h) {
    var f = map[h];
    if (!f) return;
    if (f === 'hasBox' && /shipper/i.test(h)) return;
    if (f !== 'ignore' && used[f]) return;
    out[h] = f;
    if (f !== 'ignore') used[f] = 1;
  });
  return out;
}

function _impRunHeuristic() { _impFillHeuristic(); _imp.step = 'mapping'; _impRender(); }
function _impFillHeuristic() {
  _imp.aiUsed = false; _imp.aiGradeTable = []; _imp.aiQuestions = [];
  _imp.tabs.forEach(function (t) {
    _imp.mappings[t.name] = rrImpHeuristicMap(t.headers).map;
    _imp.tabClass[t.name] = 'trains';
  });
}

// ── Step: mapping confirm (once per layout family) ──────────────
var _IMP_FIELD_LABELS = {
  '': '— not imported —', itemNum: 'Item Number', manufacturer: 'Brand / Maker',
  gauge: 'Scale / Gauge', yourDesc: 'Your Description', rawGrade: 'Your Grade / Condition',
  location: 'Location', priceItem: 'Price Paid', userEstWorth: 'Estimated Worth',
  yearMade: 'Year Made', notes: 'Notes', roadName: 'Road Name', roadNumber: 'Road Number',
  hasBox: 'Has Box', datePurchased: 'Date Purchased', purchasedFrom: 'Purchased From',
  quantity: 'Quantity (copies)', photoFile: 'Photo filename', ignore: '— not imported —',
  // v0.9.1514 (Phase 2): Scott's Shipper / Collection / Owner columns finally
  // have real homes. Custom slots show the user's own name once they name one.
  locationDetail: 'Location Detail (Tote 12…)', shipper: RR_MASTER_CARTON,
  subCollection: 'Sub-collection', subType: 'Sub Type',   // v0.9.1863: a user field now
};
// 2026-11-28 (customcols): one label per custom slot, made from RR_CUSTOM_SLOT_COUNT (config.js).
(typeof rrCustomSlotKeys === 'function' ? rrCustomSlotKeys() : []).forEach(function (k, i) { _IMP_FIELD_LABELS[k] = 'Custom column ' + (i + 1); });   // typeof: a test may load this file alone
// 2026-10-31 (Command IDs): the three ID columns are import destinations too,
// named from their ONE definition (RR_USER_FIELDS, config.js).
(window.RR_USER_FIELDS || []).forEach(function (f) {
  if (f && f.ownCard && !_IMP_FIELD_LABELS[f.key]) _IMP_FIELD_LABELS[f.key] = f.label;
});
// 2026-11-29 (importroundtrip): EVERY other destination (rrImpDestinationFields
// — every collection column but the named not-imported ones) is offered too,
// named by its own sheet heading (PERSONAL_SCHEMA). Nothing typed here.
(function () {
  try {
    var hd = {};
    ((typeof PERSONAL_SCHEMA !== 'undefined' && PERSONAL_SCHEMA) || []).forEach(function (s) { hd[rrImpAliasField(s.field)] = s.header; });
    rrImpDestinationFields({ exportOnly: true }).forEach(function (f) { if (!_IMP_FIELD_LABELS[f] && hd[f]) _IMP_FIELD_LABELS[f] = hd[f]; });
  } catch (e) {}   // a test may load this file alone
})();
// What each destination column actually means, in plain English. Shown
// under the dropdown for whatever is selected, and in the "What do these
// mean?" panel. Brad, testing live: "I had no idea."
// v0.9.1862: the words moved to config.js (RR_FIELD_HELP / rrFieldHelp) so
// My Collection's + Add menu, the headings and Preferences → Extra Columns
// say the same thing — ONE copy. The import keeps only what is its own: two
// field ids spelled differently here (yourDesc / rawGrade) and the two
// destinations that exist only in an import (the photo file, "skip").
var _IMP_HELP_ALIAS = { yourDesc: 'yourDescription', rawGrade: 'yourGrade' };
var _IMP_ONLY_HELP = {
  photoFile: 'The photo file for this item (ZW250.JPG). Map it and the import asks for the folder those files live in — every matched photo uploads to your Drive and attaches to its item, all in the same import.',
  ignore: 'Skip this column — nothing from it is saved.',
};
function _impFieldHelp(k) {
  if (_IMP_ONLY_HELP[k]) return _IMP_ONLY_HELP[k];
  var key = _IMP_HELP_ALIAS[k] || k;
  return (typeof rrFieldHelp === 'function') ? rrFieldHelp(key) : '';
}
// The destinations the "What these mean" panel lists, in dropdown order:
// every labelled field that has a sentence, except "skip" and the spare
// custom slots after the first (they would all say the same thing).
// 2026-11-28 (customcols): every slot after Custom 1, read from the ONE count.
function _impHelpKeys() {
  return Object.keys(_IMP_FIELD_LABELS).filter(function (k) {
    var _xo = !(typeof _imp !== 'undefined' && _imp && _imp.exportLayout) && typeof RR_IMPORT_EXPORT_ONLY !== 'undefined' && RR_IMPORT_EXPORT_ONLY[k];   // importroundtrip: export-only columns only on an export
    var _slot = (typeof rrIsCustomSlot === 'function') ? rrIsCustomSlot(k) : /^custom\d+$/.test(k);   // typeof: a test may load this file alone
    return k && k !== 'ignore' && !(_slot && k !== 'custom1') && !_xo && !!_impFieldHelp(k);
  });
}

// Custom slots carry the user's own label when they have named one.
function _impFieldLabel(f) {
  try {
    var def = (window.RR_USER_FIELDS || []).filter(function (x) { return x.key === f; })[0];
    if (def && def.custom && typeof rrFieldLabel === 'function') {
      var l = rrFieldLabel(def);
      if (l && l !== def.label) return l + ' (your column)';
    }
  } catch (e) {}
  return _IMP_FIELD_LABELS[f];
}

function _impStepMapping() {
  // v0.9.1523 (Brad): the definitions live in their own panel to the RIGHT
  // of the mapping rows — inline help made every row a different height and
  // pushed the dropdowns out of line.
  var html = '<div class="imp-h">Check the column matches.</div>' +
    (_imp.exportLayout ? '<div class="imp-card" id="imp-export-seen">' + _impEsc(RR_IMP_ROUND_TRIP.exportSeen) + '</div>' : '') +
    '<div class="imp-muted" style="margin-bottom:0.6rem">' +
    'The import program guessed these — fix anything that looks wrong.' +
    ' Tabs with the same layout are set together.' +
    ' Got a column we don’t have? Choose <strong>“➕ Keep as its own column”</strong> and we’ll make one, named after your heading.</div>' +
    '<div class="imp-2col">' +
    '<div class="imp-2col-main">';
  _imp.groups.forEach(function (g, gi) {
    var rep = g.tabs[0];
    var names = g.tabs.map(function (t) { return t.name; });
    // v0.9.1520 (Brad: "can put the same custom column on two different
    // headers"): de-collide on EVERY render, not just on the AI's first
    // answer. First header to claim a field keeps it; later ones fall back
    // to unmapped, visibly, so the user can place them somewhere real.
    g.tabs.forEach(function (t) {
      _imp.mappings[t.name] = _impSanitizeMapping(_imp.mappings[t.name] || {});
    });
    var repMap = _imp.mappings[rep.name] || {};
    html += '<div class="imp-card"><div style="font-weight:600;font-size:0.86rem;margin-bottom:0.3rem">' +
      _impEsc(names.length > 3 ? names.slice(0, 3).join(', ') + ' +' + (names.length - 3) + ' more' : names.join(', ')) +
      ' <span class="imp-muted">(' + g.tabs.reduce(function (n, t) { return n + t.rows.length; }, 0).toLocaleString() + ' rows)</span></div>' +
      '<div class="imp-row" style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-dim,#999)">' +
      '<div style="flex:1">Your spreadsheet\u2019s columns</div><div>Where it goes in The Rail Roster</div></div>';
    var seen = {};
    g.tabs.forEach(function (t) {
      t.headers.forEach(function (h) {
        var n = rrImpNormHeader(h);
        if (!n || seen[n]) return;
        seen[n] = 1;
        var cur = repMap[n] || (_imp.mappings[t.name] || {})[n] || '';
        // 2026-11-29 (importroundtrip): on a Rail Roster export, the columns the
        // app itself writes say what they are instead of offering a drop-down.
        var _xr = _imp.exportLayout ? _imp.exportLayout.roles[n] : '';
        if (_xr === 'catalog' || _xr === 'link' || _xr === 'app' || _xr === 'empty') {
          html += '<div class="imp-row"><div style="flex:1">' + _impEsc(h) + '</div>' +
            '<div class="imp-muted" data-imp-role="' + _xr + '">' + _impEsc(RR_IMP_ROUND_TRIP[_xr === 'catalog' ? 'catalogCol' : _xr === 'link' ? 'linkCol' : _xr === 'empty' ? 'emptyCol' : 'appCol']) + '</div></div>';
          return;
        }
        html += '<div class="imp-row"><div style="flex:1">' + _impEsc(h) + '</div>' +
          '<select class="imp-sel" onchange="_impSetMap(' + gi + ',\'' + _impEsc(n).replace(/'/g, '&#39;') + '\',this.value,this)">';
        Object.keys(_IMP_FIELD_LABELS).forEach(function (f) {
          if (f === 'ignore') return;
          // importroundtrip (review 4): an export-only column (a group, a set, a Drive
          // folder…) is offered only on a Rail Roster export
          if (!_imp.exportLayout && typeof RR_IMPORT_EXPORT_ONLY !== 'undefined' && RR_IMPORT_EXPORT_ONLY[f]) return;
          // v0.9.1515 (Brad): the generic custom slots are noise on this
          // screen. A slot the user has already NAMED shows its name; the
          // unnamed ones collapse into one action below.
          var _xName = (_imp.exportLayout && _imp.customNames && _imp.customNames[f]) || '';   // importroundtrip: the name it takes at Import
          if (rrIsCustomSlot(f) && !_impCustomNamed(f) && !_xName) return;
          html += '<option value="' + f + '"' + (cur === f ? ' selected' : '') + '>' + (_xName && !_impCustomNamed(f) ? _impEsc(_xName) + ' (your column)' : _impFieldLabel(f)) + '</option>';
        });
        // v0.9.1515 (Brad: "a new user doesn't need to stop, go to preferences,
        // think about what column he might want, then come back"): make the
        // column right here, named after THIS header.
        if (_impFreeCustomSlot()) {
          html += '<option value="__newcol">\u2795 Keep as its own column</option>';
        }
        html += '</select>';
        // v0.9.1519 (Brad: "can't change the name of the custom column"):
        // when a row is mapped to a custom slot, its NAME is editable right
        // here — prefilled with the sheet's own header.
        if (rrIsCustomSlot(cur)) {
          // importroundtrip (review 2): an export names its columns only when it is
          // imported (_impAutoEnableFields) — opening the screen and going Back names nothing
          if (!_impCustomNameOf(cur) && !_imp.exportLayout) {
            // v0.9.1867: the ONE claim writer (config.js) — name + switch, through the account
            // 2026-11-29 (importroundtrip): an export's "Owner (Custom 3)" names the column Owner
            try { var _auto = (_imp.customNames && _imp.customNames[cur]) || rrImpCustomHeadingName(h); rrFieldClaimCustom(cur, _auto.charAt(0).toUpperCase() + _auto.slice(1), { auto: true }); } catch (eA) {}
          }
          var _curName = _impCustomNameOf(cur) || (_imp.exportLayout && _imp.customNames && _imp.customNames[cur]) || (h.charAt(0).toUpperCase() + h.slice(1));
          html += '<input class="imp-sel" style="max-width:9rem;margin-left:0.35rem" value="' +
            _impEsc(_curName).replace(/"/g, '&quot;') + '" title="Name this column" ' +
            'onchange="_impRenameCustom(\'' + cur + '\',this.value)">';
        }
        html += '</div>';
      });
    });
    html += '<label class="imp-muted" style="display:block;margin-top:0.4rem"><input type="checkbox" ' +
      (names.every(function (n) { return _imp.skipTabs[n]; }) ? 'checked' : '') +
      ' onchange="_impSetSkip(' + gi + ',this.checked)"> Skip these tabs entirely</label></div>';
  });
  html += '</div>' +   // /imp-2col-main
    '<aside class="imp-2col-aside"><div class="imp-card" style="margin:0">' +
      '<div style="font-weight:600;margin-bottom:0.4rem;font-size:0.86rem">What these mean</div>' +
      _impHelpKeys().map(function (k) {
        return '<div id="imp-help-' + k + '" style="margin:0.3rem 0;padding:0.25rem 0.35rem;border-radius:6px;font-size:0.76rem;line-height:1.45">' +
          '<strong>' + _impEsc(_impFieldLabel(k) || k) + '</strong><br>' +
          '<span class="imp-muted">' + _impEsc(_impFieldHelp(k)) + '</span></div>';
      }).join('') +
    '</div></aside>' +
    '</div>';   // /imp-2col
  // importroundtrip (review must-fix 1): an export never goes through the
  // automatic-setup screen — Back from its columns goes to picking a file
  html += '<div class="imp-foot"><button class="imp-btn" onclick="_imp.step=(_imp.exportLayout?\'entry\':\'consent\');_impRender()">← Back</button>' +
    '<button class="imp-btn primary" id="imp-map-next" onclick="_impMappingNext()">Looks right →</button></div>';
  _impBody().innerHTML = html;
  // Touching a dropdown highlights the matching definition in the panel.
  Array.prototype.forEach.call(_impBody().querySelectorAll('.imp-2col-main select'), function (sel) {
    var mark = function () { _impHighlightHelp(sel.value); };
    sel.addEventListener('focus', mark);
    sel.addEventListener('change', mark);
    sel.addEventListener('mouseenter', mark);
  });
}

// v0.9.1515 helpers: which custom slots exist / are already named.
function _impCustomNameOf(key) {
  try { return (typeof rrPrefRead === 'function' ? rrPrefRead('lv_label_' + key) : localStorage.getItem('lv_label_' + key)) || ''; } catch (e) { return ''; }   // v1867: an account setting
}
// v0.9.1519: rename a custom column from the mapping screen.
function _impRenameCustom(key, val) {
  var v = String(val || '').trim();
  if (!v) return;
  if (!rrFieldClaimCustom(key, v)) { _impRender(); return; }   // v0.9.1867: the ONE claim writer (v2018: a taken name is refused, with a message)
  showToast('Column renamed to “' + v + '”', 2200);
  _impRender();
}
function _impCustomNamed(key) {
  try {
    var def = (window.RR_USER_FIELDS || []).filter(function (x) { return x.key === key; })[0];
    return !!(def && def.custom && localStorage.getItem('lv_label_' + key));
  } catch (e) { return false; }
}
function _impFreeCustomSlot() {
  var used = {};
  Object.keys(_imp.mappings || {}).forEach(function (t) {
    var m = _imp.mappings[t] || {};
    Object.keys(m).forEach(function (h) { used[m[h]] = 1; });
  });
  var slots = rrCustomSlotKeys();   // customcols: the one count (config.js)
  for (var i = 0; i < slots.length; i++) {
    // columndelete: a deleted column that still has something in it is never handed to a new one
    if (!used[slots[i]] && !_impCustomNamed(slots[i]) && !(typeof rrFieldDeleted === 'function' && rrFieldDeleted(slots[i]) && rrFieldUsedCount(slots[i]))) return slots[i];
  }
  return '';
}

// v0.9.1520: show/hide the plain-English glossary on the mapping screen.
// v0.9.1523: highlight one definition in the side panel.
function _impHighlightHelp(key) {
  try {
    Array.prototype.forEach.call(document.querySelectorAll('[id^="imp-help-"]'), function (el) {
      el.style.background = ''; el.style.outline = '';
    });
    var el = document.getElementById('imp-help-' + key);
    if (el) {
      el.style.background = 'color-mix(in srgb, var(--accent,#c33) 14%, transparent)';
      el.scrollIntoView({ block: 'nearest' });
    }
  } catch (e) {}
}

// v0.9.1526: which staged items the type-reader is allowed to touch.
// A non-train tab that already answered "these are all Books" is NOT one of
// them — that answer is the user's own word and outranks anything read out
// of a description.
function _impTypeCandidates() {
  return (_imp.staged || []).filter(function (it) {
    if (_imp.tabType[it.srcTab]) return false;
    return true;
  });
}
function _impTypeSurvey() {
  try { return rrImpTypeSurvey(_impTypeCandidates(), { onlyEmpty: true }); }
  catch (e) { return { groups: [], read: 0, blank: 0 }; }
}
// One type the user has waved off. Kept as a SKIP list rather than an accept
// list so a type the reader learns about later is on by default.
function _impTypeTick(type, on) {
  if (on) delete _imp.typeSkip[type]; else _imp.typeSkip[type] = true;
}
// v0.9.1529: an answer from the triage screen. Locked so a later pass at the
// tab questions doesn't overwrite what the user just said.
function _impSetTabType(tab, value) {
  var v = String(value || '').trim();
  if (v) {
    _imp.tabType[tab] = v;
    _imp.tabClassLocked = _imp.tabClassLocked || {};
    _imp.tabClassLocked[tab] = true;
  } else {
    delete _imp.tabType[tab];
  }
}
function _impToggleTypes() {
  _imp.showTypes = !_imp.showTypes;
  _impRender();
}
// The single place the guess is turned into a value. Returns '' when the
// reader has nothing, when the user unticked that type, or when we already
// know better from the catalog.
function _impTypeGuessFor(it, master) {
  try {
    if (master && String(master.itemType || '').trim()) return '';
    if (_imp.tabType[it.srcTab]) return '';        // v0.9.1529: their word, whatever the tab was classed as
    var g = rrImpTypeFromText(it.yourDesc || it.description || '');
    if (!g || _imp.typeSkip[g]) return '';
    return g;
  } catch (e) { return ''; }
}

function _impToggleGlossary() {
  _imp.showGlossary = !_imp.showGlossary;
  _impRender();
}

function _impSetMap(gi, headerNorm, field, sel) {
  // v0.9.1515: "Keep as its own column" — take the next free slot, name it
  // after the sheet's own header, switch it on, and re-render so the row now
  // shows the real name. No trip to Preferences, no decision up front.
  if (field === '__newcol') {
    var slot = _impFreeCustomSlot();
    if (!slot) {
      showToast('All ' + RR_CUSTOM_SLOT_COUNT + ' custom columns are in use — free one in Preferences', 4000, true);
      if (sel) sel.value = '';
      return;
    }
    var raw = String(headerNorm || 'Column').trim();
    var nice = raw.charAt(0).toUpperCase() + raw.slice(1);
    if (!rrFieldClaimCustom(slot, nice)) { if (sel) sel.value = ''; return; }   // v0.9.1867: the ONE claim writer (v2018: a taken name → pick that column instead)
    field = slot;
    showToast('New column “' + nice + '” created — you can rename it in Preferences', 3500);
    var g0 = _imp.groups[gi];
    g0.tabs.forEach(function (t) {
      var m = _imp.mappings[t.name] = _imp.mappings[t.name] || {};
      Object.keys(m).forEach(function (k) { if (m[k] === field && k !== headerNorm) delete m[k]; });
      m[headerNorm] = field;
    });
    _impRender();
    return;
  }
  var g = _imp.groups[gi];
  g.tabs.forEach(function (t) {
    var m = _imp.mappings[t.name] = _imp.mappings[t.name] || {};
    if (field === '') delete m[headerNorm];
    else {
      // One column per field within a tab: clear an older claim. (v0.9.1520:
      // this already worked for the header being changed — the render-time
      // sanitize above is what stops two rows arriving doubled up.)
      Object.keys(m).forEach(function (k) { if (m[k] === field && k !== headerNorm) delete m[k]; });
      m[headerNorm] = field;
    }
  });
}
function _impSetSkip(gi, on) {
  _imp.groups[gi].tabs.forEach(function (t) { _imp.skipTabs[t.name] = !!on; });
}

function _impMappingNext() {
  var live = _imp.tabs.filter(function (t) { return !_imp.skipTabs[t.name]; });
  // v0.9.1520: last line of defence — never leave this screen with two
  // headers pointing at one column (the second would silently vanish).
  var dupe = '';
  live.forEach(function (t) {
    var m = _imp.mappings[t.name] || {}, seen = {};
    Object.keys(m).forEach(function (h) {
      var f = m[h];
      if (!f || f === 'ignore') return;
      if (seen[f]) dupe = dupe || (_impFieldLabel(f) || f);
      seen[f] = 1;
    });
  });
  if (dupe) {
    showToast('Two columns are both set to “' + dupe + '” — pick a different one for the second', 4500, true);
    _impRender();
    return;
  }
  var anyItemNum = live.some(function (t) {
    var m = _imp.mappings[t.name] || {};
    return Object.keys(m).some(function (k) { return m[k] === 'itemNum'; });
  });
  if (!live.length) { showToast('Every tab is skipped — nothing to import', 3000, true); return; }
  if (!anyItemNum) { showToast('Pick which column holds the Item Number first', 3500, true); return; }
  // importroundtrip (review 2): an export asks no tab questions — its rows carry
  // their own maker, year and catalog link
  if (_imp.exportLayout) { _impAfterTabFacts(); return; }
  _imp.step = 'tabfacts';
  _impRender();
}

// ── Step: about your tabs (v0.9.1509 — Brad: "are all items under the tab
// 'Lionel' made by Lionel, kind of thing... these are questions we have to
// ask the user"). One compact row per tab; only tabs where the answer
// would actually DO something get a question. Prefills only where there is
// real evidence (tab name matches a known maker); the user confirms.
// A row's own Brand cell ALWAYS beats the tab answer — never overwritten.
function _impKnownMakers() {
  var base;
  try {
    base = (window.MANUAL_MANUFACTURERS && MANUAL_MANUFACTURERS.all) ? MANUAL_MANUFACTURERS.all.slice() : null;
  } catch (e) { base = null; }
  if (!base) base = ['Lionel', 'MTH', 'Atlas', 'K-Line', 'Weaver', 'Williams', 'Marx', 'Menards', 'RMT'];
  // v0.9.1511 (Brad, live): "Atlas O" reads oddly as an ANSWER — say Atlas.
  base = base.map(function (m) { return m === 'Atlas O' ? 'Atlas' : m; });
  // v0.9.1511 (Brad): real makers his own test sheet needed.
  ['Märklin', 'Plasticville', 'Micro-Trains'].forEach(function (m) {
    if (base.indexOf(m) < 0) base.push(m);
  });
  // 2026-11-28 (makerlist): the hand-entry list now has "Atlas" and "Marklin" itself,
  // so "Atlas O" → "Atlas" and the added "Märklin" would show twice. One per maker,
  // case and accents ignored, the first spelling kept.
  var _seen = {};
  return base.filter(function (m) {
    var k = String(m).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (_seen[k]) return false;
    _seen[k] = 1; return true;
  });
}
function _impTabNeedsMaker(t) {
  // Needs a maker answer when SOME rows would land with no manufacturer.
  var m = _imp.mappings[t.name] || {};
  var brandHeader = Object.keys(m).filter(function (h) { return m[h] === 'manufacturer'; })[0];
  if (!brandHeader) return true;
  var col = -1;
  (t.headers || []).forEach(function (h, i) { if (rrImpNormHeader(h) === brandHeader) col = i; });
  if (col < 0) return true;
  var blank = 0;
  (t.rows || []).forEach(function (r) { if (!rrImpNormCell((r.cells || [])[col])) blank++; });
  return blank > 0;
}
// v0.9.1516: how many rows on this tab have a year inside their description.
// v0.9.1530 (Brad: "Year Made dropped to 27, from 406"). ROOT CAUSE: the
// default for this setting used to be assigned INSIDE the tab-questions
// screen, at the moment that question was drawn. A tab whose question was
// never drawn — because the mapping lookup couldn't find its description
// column, or the screen skipped it — kept an undefined value, which reads as
// "no". So the rule silently ran on ONE tab out of eleven and 400+ items lost
// their year with nothing on screen to show for it.
//
// A default that only exists if some UI happened to render is not a default.
// This is the single place the question is answered, used by both the screen
// and the staging rule: trains yes, everything else no, and an explicit
// answer from the user always wins.
function _impTabYearMeansMade(tabName, cls) {
  if (_imp.tabYearMeans[tabName] !== undefined) return !!_imp.tabYearMeans[tabName];
  // v0.9.1533 (Brad, watching a fresh import): "I think we need to say
  // no-leave blank as the auto fill." The default is now NO for every tab,
  // trains included. A year read out of a description is a guess — often a
  // right one, but his 1955-model-car case showed what a confident wrong year
  // looks like, and a blank Year is honest while a wrong one quietly files
  // the item in the wrong era. The rule now runs ONLY where the user says so.
  return false;
}

function _impTabYearRows(t) {
  var m = _imp.mappings[t.name] || {};
  var descHeader = Object.keys(m).filter(function (h) { return m[h] === 'yourDesc'; })[0];
  var col = -1;
  if (descHeader) {
    (t.headers || []).forEach(function (h, i) { if (rrImpNormHeader(h) === descHeader) col = i; });
  }
  var n = 0;
  if (col >= 0) {
    (t.rows || []).forEach(function (r) {
      if (rrImpYearFromText(rrImpNormCell((r.cells || [])[col]))) n++;
    });
    return n;
  }
  // v0.9.1530: the column walk above returned 0 for a tab whose description
  // header couldn't be resolved back from the mapping — and 0 means "don't
  // ask", which is how a whole tab's years went missing without a question.
  // Fall back to the mapped ITEMS, which is what staging actually reads.
  try {
    rrImpApplyMapping(t, m).forEach(function (it) {
      if (!it.yearMade && rrImpYearFromText(it.yourDesc || it.description || '')) n++;
    });
  } catch (e) {}
  return n;
}

// v0.9.1529: before the questions are drawn, override the AI's judgement for
// any tab that plainly cannot be catalogue items. See rrImpTabIsNonCatalog.
function _impInferTabClasses() {
  (_imp.tabs || []).forEach(function (t) {
    if (_imp.skipTabs[t.name]) return;
    if (_imp.tabClassLocked && _imp.tabClassLocked[t.name]) return;   // user's own answer stands
    try {
      var items = rrImpApplyMapping(t, _imp.mappings[t.name] || {});
      if (rrImpTabIsNonCatalog(items)) _imp.tabClass[t.name] = 'other';
    } catch (e) {}
  });
}

function _impStepTabFacts() {
  _impInferTabClasses();
  var live = _imp.tabs.filter(function (t) { return !_imp.skipTabs[t.name]; });
  var makers = _impKnownMakers();
  var rows = live.map(function (t) {
    return { tab: t, needsMaker: _impTabNeedsMaker(t), guess: rrImpMakerFromTab(t.name, makers),
             yearRows: _impTabYearRows(t) };
  }).filter(function (r) { return r.needsMaker || r.yearRows >= 5 || (_imp.tabClass[r.tab.name] || 'trains') !== 'trains'; });
  if (!rows.length) { _impAfterTabFacts(); return; }
  var html = '<div class="imp-h">A couple of questions about your tabs.</div>' +
    '<div class="imp-muted" style="margin-bottom:0.6rem">Your answers fill in blanks only — anything already written on a row is never changed.</div>';
  rows.forEach(function (r) {
    var name = r.tab.name, n = r.tab.rows.length;
    var cls = _imp.tabClass[name] || 'trains';
    html += '<div class="imp-card"><div style="font-weight:600;font-size:0.88rem;margin-bottom:0.4rem">' +
      _impEsc(name) + ' <span class="imp-muted">(' + n.toLocaleString() + ' rows)</span></div>';
    if (r.needsMaker) {
      var extraMakers = [];
      Object.keys(_imp.tabMaker).forEach(function (k) {
        var v = _imp.tabMaker[k];
        if (v && makers.indexOf(v) < 0 && extraMakers.indexOf(v) < 0) extraMakers.push(v);
      });
      html += '<div class="imp-row"><div style="flex:1">Are the items on this tab all made by one company?</div>' +
        '<select class="imp-sel" onchange="_impTabMakerSel(this,' + JSON.stringify(name).replace(/"/g, '&quot;') + ')">' +
        '<option value=""' + (r.guess ? '' : ' selected') + '>Mixed / not sure</option>';
      makers.concat(extraMakers).forEach(function (mk) {
        html += '<option value="' + _impEsc(mk) + '"' + (r.guess === mk || _imp.tabMaker[name] === mk ? ' selected' : '') + '>Yes — ' + _impEsc(mk) + '</option>';
      });
      html += '<option value="__add">+ Add a maker…</option>' +
        '</select></div>';
      if (r.guess) _imp.tabMaker[name] = r.guess;
    }
    // v0.9.1516 (Brad: "you put year 1955 on this and its a modern item of a
    // 1955 model car"). A year in a DIE-CAST description is the year of the
    // real vehicle, not when the model was made — so we ask instead of
    // assuming. Trains default YES (a year in a train description is nearly
    // always the product's year); everything else defaults NO.
    if (r.yearRows >= 5) {
      var defYear = _impTabYearMeansMade(name, cls);
      html += '<div class="imp-row"><div style="flex:1">' + r.yearRows.toLocaleString() +
        ' descriptions here contain a year — does it say when the item was <em>made</em>?' +
        '<div class="imp-muted" style="margin-top:0.15rem;font-size:0.75rem">' +
        'Left blank unless you say otherwise \u2014 a year in a description is often the subject ' +
        '(a 1955 car modelled in 2016), and a wrong year files the item in the wrong era.</div></div>' +
        '<select class="imp-sel" onchange="_imp.tabYearMeans[' + JSON.stringify(name).replace(/"/g, '&quot;') + ']=(this.value===\'yes\')">' +
        '<option value="no"' + (defYear ? '' : ' selected') + '>No — leave Year blank</option>' +
        '<option value="yes"' + (defYear ? ' selected' : '') + '>Yes — that\u2019s the item\u2019s year</option>' +
        '</select></div>';
    }
    if (cls !== 'trains') {
      var def = _imp.tabType[name] || name;
      _imp.tabType[name] = def;
      var defSub = _imp.tabSubType[name] || '';
      html += '<div class="imp-row"><div style="flex:1">What kind of things are these?</div>' +
        '<input class="imp-sel" style="max-width:12rem" value="' + _impEsc(def).replace(/"/g, '&quot;') + '" ' +
        'onchange="_imp.tabType[' + JSON.stringify(name).replace(/"/g, '&quot;') + ']=this.value"></div>' +
        // v0.9.1522 (Brad): "his planes are not train items, so they should go
        // to a custom type... but that's up to him to decide. He may want to
        // say Planes if he has other planes that are not Texaco." So the type
        // is HIS word, and a sub type is offered for the narrower name.
        '<div class="imp-muted" style="margin-top:0.2rem;margin-bottom:0.35rem">Your name for them — whatever you\u2019d look for later. Broad works well here (\u201CPlanes\u201D, \u201CDie-cast Vehicles\u201D, \u201CBooks\u201D).</div>' +
        '<div class="imp-row"><div style="flex:1">Anything more specific? <span class="imp-muted">(optional)</span></div>' +
        '<input class="imp-sel" style="max-width:12rem" placeholder="e.g. Wings of Texaco" value="' + _impEsc(defSub).replace(/"/g, '&quot;') + '" ' +
        'onchange="_imp.tabSubType[' + JSON.stringify(name).replace(/"/g, '&quot;') + ']=this.value"></div>' +
        '<div class="imp-muted" style="margin-top:0.2rem">Saved as the Sub Type, so \u201CPlanes\u201D can hold \u201CWings of Texaco\u201D and any others you add later.</div>';
    }
    html += '</div>';
  });
  html += '<div class="imp-foot"><button class="imp-btn" onclick="_imp.step=\'mapping\';_impRender()">\u2190 Back</button>' +
    '<button class="imp-btn primary" onclick="_impAfterTabFacts()">Next \u2192</button></div>';
  _impBody().innerHTML = html;
}
// v0.9.1510: "+ Add a maker…" swaps the dropdown for a text box in place.
function _impTabMakerSel(sel, tabName) {
  if (sel.value !== '__add') { _imp.tabMaker[tabName] = sel.value; return; }
  var inp = document.createElement('input');
  inp.className = 'imp-sel';
  inp.placeholder = 'Maker name';
  inp.style.maxWidth = '12rem';
  inp.onchange = function () { _imp.tabMaker[tabName] = String(inp.value || '').trim(); };
  inp.onblur = inp.onchange;
  sel.parentNode.replaceChild(inp, sel);
  inp.focus();
}

function _impAfterTabFacts() {
  _impBuildQuestions();
  // v0.9.1527: matching happens in _impStage(), RIGHT HERE. Everything after
  // this point is downstream of it, so this is the last honest moment to ask
  // whether the catalog is actually loaded. Brad's (39) import ran with an
  // empty index and turned 3,370 catalogued items into manual entries without
  // one word of warning.
  _imp.afterCatalog = _imp.questions.length ? 'interview' : 'grades';
  if (!_impCatalogReady()) {
    _imp.step = 'catalog';
    _impRender();
    _impCatalogWait();
    return;
  }
  _imp.step = _imp.afterCatalog;
  _impStage();
  _impRender();
}

// ── The catalog gate ────────────────────────────────────────────
// v0.9.1527. The full-catalog index builds in the background from IndexedDB
// caches, fetching any era this device has never seen. On a fresh device or
// straight after a hard refresh that takes a little while — and an import
// started inside that window matches nothing.
var _IMP_CAT_FLOOR = 20000;    // numbers below which we will NOT bulk-match
function _impCatalogStat() {
  try {
    if (typeof rrCatalogIndexStatus === 'function') return rrCatalogIndexStatus();
  } catch (e) {}
  // Older code without the status helper: fall back to counting directly.
  var all = 0, era = 0;
  try { all = (state.masterByItemAll && state.masterByItemAll.size) || 0; } catch (e) {}
  try { era = (state.masterByItem && state.masterByItem.size) || 0; } catch (e) {}
  return { all: all, era: era, numbers: Math.max(all, era), complete: false, building: false };
}
function _impCatalogReady() {
  if (_imp.catalogSkipped) return true;          // user chose to go ahead
  var st = _impCatalogStat();
  return !!st.complete || st.numbers >= _IMP_CAT_FLOOR;
}
function _impStepCatalog() {
  var st = _impCatalogStat();
  var pct = Math.min(99, Math.round(st.numbers / 1142));   // ~114,000 numbers = 100%
  _impBody().innerHTML =
    '<div class="imp-h">Getting the catalog ready\u2026</div>' +
    '<div class="imp-muted" style="margin-bottom:0.7rem">Your items are matched against the full catalog \u2014 ' +
    'about 114,000 numbers across every maker and era. It loads in the background and is nearly always ' +
    'ready; starting an import in the first moments after opening the app can beat it to the punch. ' +
    '<strong>We wait rather than import everything as a manual entry.</strong></div>' +
    '<div class="imp-card"><div style="display:flex;justify-content:space-between;font-size:0.85rem;margin-bottom:0.3rem">' +
      '<span>' + st.numbers.toLocaleString() + ' numbers loaded</span><span>' + pct + '%</span></div>' +
      '<div style="height:8px;border-radius:5px;background:var(--surface2,#26262e);overflow:hidden">' +
        '<div style="height:100%;width:' + pct + '%;background:var(--accent,#e8401c);transition:width 0.4s"></div></div>' +
      '<div class="imp-muted" style="font-size:0.75rem;margin-top:0.4rem">' +
        (st.building ? 'Loading now \u2014 this screen moves on by itself.'
                     : 'Starting the load\u2026') + '</div>' +
    '</div>' +
    '<div class="imp-foot"><button class="imp-btn" onclick="_imp.step=\'tabfacts\';_impRender()">\u2190 Back</button>' +
    '<button class="imp-btn" onclick="_impCatalogSkip()" title="Only sensible if you are offline">' +
      'Import anyway as manual entries</button></div>';
  // Nudge the build along rather than waiting on its own schedule.
  try {
    if (!st.building && typeof _buildAllErasLookupIndex === 'function') _buildAllErasLookupIndex(true);
  } catch (e) {}
}
function _impCatalogWait() {
  if (_imp.catalogTimer) clearTimeout(_imp.catalogTimer);
  _imp.catalogTimer = setTimeout(function () {
    if (!_imp || _imp.step !== 'catalog') return;
    if (_impCatalogReady()) {
      _imp.step = _imp.afterCatalog || 'grades';
      _impStage();
      _impRender();
      return;
    }
    _impRender();          // repaint the progress bar
    _impCatalogWait();
  }, 1200);
}
// The escape hatch, for someone genuinely offline. Named plainly, because
// what it does is import everything as a manual entry.
async function _impCatalogSkip() {
  if (!(await appConfirm('Without the catalog, every item comes in as a manual entry \u2014 no catalog photos, ' +
               'descriptions or era. You can remove the import and run it again once the catalog loads.', { title: 'Import without the catalog', ok: 'Continue', cancel: 'Wait for it' }))) return;
  _imp.catalogSkipped = true;
  _imp.step = _imp.afterCatalog || 'grades';
  _impStage();
  _impRender();
}

// ── Interview ───────────────────────────────────────────────────
// Behavior-driving questions are built HERE (deterministic — we know
// what each answer does). Extra AI questions ride along; their answers
// are recorded on the batch for Phase 2 (custom columns etc.).
// v0.9.1534: has the user already said where this column goes? The AI names
// the column in quotes ("the 'Owner' column found in several tabs"), so we
// look that heading up in the mappings the user just confirmed. Mapped to
// anything real — including a custom column of its own — means answered.
function _impColumnAlreadyPlaced(text) {
  try {
    var m = /'([^']{2,40})'/.exec(String(text || ''));
    if (!m) return false;
    var want = rrImpNormHeader(m[1]);
    if (!want) return false;
    var placed = false;
    Object.keys(_imp.mappings || {}).forEach(function (tab) {
      var map = _imp.mappings[tab] || {};
      Object.keys(map).forEach(function (h) {
        if (rrImpNormHeader(h) !== want) return;
        var f = map[h];
        if (f && f !== 'ignore') placed = true;
      });
    });
    return placed;
  } catch (e) { return false; }
}

function _impBuildQuestions() {
  var qs = [];
  if (_imp.fillGroups.length) {
    var g = _imp.fillGroups[0];
    // v0.9.1509 (Brad): show 2-3 of the ACTUAL highlighted rows so the user
    // can picture which rows we mean, painted in the sheet's own color.
    var exHtml = '';
    try {
      var shown = 0;
      for (var si = 0; si < (g.samples || []).length && shown < 3; si++) {
        var samp = g.samples[si];
        var tb = _imp.tabs.filter(function (t) { return t.name === samp.tab; })[0];
        var row = tb && tb.rows.filter(function (r) { return r.rowIdx === samp.rowIdx; })[0];
        if (!row) continue;
        var cellsTxt = (row.cells || []).map(rrImpNormCell).filter(Boolean).slice(0, 3).join(' · ');
        if (!cellsTxt) continue;
        exHtml += '<div style="background:#' + (g.rgb || 'FFB5AF') + ';color:#4a1b0c;border-radius:6px;' +
          'padding:0.3rem 0.55rem;margin:0.2rem 0;font-size:0.8rem">' + _impEsc(cellsTxt.slice(0, 80)) +
          ' <span style="opacity:0.7">(' + _impEsc(samp.tab) + ', row ' + samp.rowIdx + ')</span></div>';
        shown++;
      }
      if (exHtml) exHtml = '<div class="imp-muted" style="margin:0.4rem 0 0.1rem;font-size:0.75rem">A few of them, from your sheet:</div>' + exHtml;
    } catch (eEx) {}
    qs.push({
      id: '_fill', text: g.count.toLocaleString() + ' rows are highlighted' +
        (g.rgb ? ' <span class="imp-swatch" style="background:#' + g.rgb + '"></span>' : '') +
        ' — what does that highlight mean?' + exHtml,
      options: ['They’re for sale', 'Already sold', 'Need repair', 'Just formatting', 'Something else'],
    });
  }
  // Copy-counter question ONLY with evidence (identical descriptions).
  var live = _imp.tabs.filter(function (t) { return !_imp.skipTabs[t.name]; });
  var quickItems = [];
  live.forEach(function (t) {
    rrImpApplyMapping(t, _imp.mappings[t.name] || {}).forEach(function (it) { quickItems.push(it); });
  });
  var ev = (typeof baseItemNum === 'function') ? rrImpCopyCounterEvidence(quickItems, baseItemNum) : [];
  if (ev.length >= 3) {
    qs.push({
      id: '_copies',
      text: 'Numbers like ' + _impEsc(ev[0].items[0].itemNum) + ' repeat with the SAME description — are the -1/-2 endings your way of counting copies?',
      options: ['Yes — those are my copy numbers', 'No — they’re real catalog numbers'],
    });
  }
  (_imp.aiQuestions || []).forEach(function (q) {
    if (qs.length >= 5) return;
    if (q.id === '_fill' || /highlight|red row/i.test(q.text) && _imp.fillGroups.length) return;
    // v0.9.1534 (Brad: "why is it asking me this. i already gave it a
    // column?"). These questions were written by the AI while it read the
    // sheet — BEFORE the mapping screen, where the user answers the same
    // thing by choosing where a column goes. His 'Owner' column already had
    // its own custom column, and the interview still asked what to do with
    // it. A question the user has already answered is worse than no question:
    // it suggests the answer did not take.
    if (_impColumnAlreadyPlaced(q.text)) return;
    // v0.9.1509: if the question names a 'Column', append real example values.
    try {
      var hm = /'([^']{2,30})'/.exec(q.text);
      if (hm) {
        var hNorm = rrImpNormHeader(hm[1]);
        var vals = {}, got = 0;
        _imp.tabs.forEach(function (t) {
          var ci = -1;
          (t.headers || []).forEach(function (h, i) { if (rrImpNormHeader(h) === hNorm) ci = i; });
          if (ci < 0) return;
          (t.rows || []).forEach(function (r) {
            if (got >= 4) return;
            var v = rrImpNormCell((r.cells || [])[ci]);
            if (v && !vals[v]) { vals[v] = 1; got++; }
          });
        });
        var list = Object.keys(vals);
        if (list.length) q = { id: q.id, options: q.options, text: q.text +
          '<div class="imp-muted" style="margin-top:0.35rem;font-size:0.75rem">From your sheet: ' +
          _impEsc(list.join(' · ').slice(0, 90)) + '</div>' };
      }
    } catch (eQx) {}
    qs.push(q);
  });
  _imp.questions = qs;
}

function _impStepInterview() {
  var idx = _imp.qIdx || 0;
  if (idx >= _imp.questions.length) { _imp.step = 'grades'; _impRender(); return; }
  var q = _imp.questions[idx];
  var html = '<div class="imp-muted">Question ' + (idx + 1) + ' of ' + _imp.questions.length + '</div>' +
    '<div class="imp-h" style="margin-top:0.3rem">' + q.text + '</div>';
  q.options.forEach(function (opt, oi) {
    html += '<button class="imp-btn imp-qopt" onclick="_impAnswer(' + idx + ',' + oi + ')">' + _impEsc(opt) + '</button>';
  });
  html += '<div class="imp-foot"><button class="imp-btn" onclick="' +
    (idx === 0 ? '_imp.step=\'mapping\';_impRender()' : '_imp.qIdx=' + (idx - 1) + ';_impRender()') +
    '">← Back</button><span></span></div>';
  _impBody().innerHTML = html;
}

function _impAnswer(qi, oi) {
  var q = _imp.questions[qi];
  var opt = q.options[oi];
  _imp.answers[q.id] = opt;
  if (q.id === '_fill') {
    _imp.fillMeaning = oi === 0 ? 'sale' : oi === 1 ? 'sold' : oi === 2 ? 'repair' : oi === 3 ? 'formatting' : 'other';
    if (_imp.fillMeaning === 'sale') {
      // Follow-up, Brad's Session 81 flow: prices now or later.
      _imp.questions.splice(qi + 1, 0, {
        id: '_priceWhen',
        text: 'Want to put asking prices on those now, or later?',
        options: ['Now — I’ll go item by item', 'Later — flag them so I can filter and fill them in'],
      });
    }
  }
  if (q.id === '_priceWhen') _imp.priceWhen = oi === 0 ? 'now' : 'later';
  _imp.qIdx = qi + 1;
  _impRender();
}

// ── Staging + triage ────────────────────────────────────────────
// numforms: rrNumFormIndex over the whole catalog, built once per catalog index
var _impFormIdx = null;
function _impStage() {
  var live = _imp.tabs.filter(function (t) { return !_imp.skipTabs[t.name]; });
  var staged = [];
  var skippedSummary = 0;
  var _yearsByTab = {};      // v0.9.1530: tab → years filled from descriptions
  // v0.9.1548: a quantity column is not one of our fields, so the mapper
  // drops it — and with it the fact that a row means five items. Find it by
  // header and carry the raw value onto the item as _qty, keyed by source
  // row so it cannot be mismatched.
  _imp.qtyKey = '';
  live.forEach(function (t) {
    try {
      var qh = rrImpQuantityHeader(t.headers || []);
      if (!qh) return;
      var qi = -1;
      (t.headers || []).forEach(function (h, i) { if (h === qh) qi = i; });
      if (qi < 0) return;
      t._qtyCol = qi;
      // rowIdx is the row's own label (its place in the sheet), NOT its
      // position in this array — indexing by it would pair a count with the
      // wrong item. Look it up properly.
      t._qtyByRow = {};
      (t.rows || []).forEach(function (r) {
        if (!r || !r.cells) return;
        t._qtyByRow[String(r.rowIdx)] = rrImpNormCell(r.cells[qi]);
      });
      _imp.qtyKey = '_qty';
    } catch (eQH) {}
  });
  live.forEach(function (t) {
    var cls = _imp.tabClass[t.name] || 'trains';
    // importroundtrip: an export's link columns ride along as it._link
    rrImpApplyMapping(t, _imp.mappings[t.name] || {}, _imp.exportLayout ? _imp.exportLayout.link : null).forEach(function (it) {
      if (t._qtyByRow) {
        var _q = t._qtyByRow[String(it.srcRow)];
        if (_q) it._qty = _q;
      }
      // v0.9.1509: Scott's per-tab "Total:" rows imported as items and added
      // $372k of fake value. Summary rows are dropped and COUNTED (shown on
      // the triage screen — never silent).
      if (rrImpIsSummaryItem(it)) { skippedSummary++; return; }
      it.tabClass = cls;
      // v0.9.1548 (Task #40): values that mean blank. A sheet can carry
      // "NO SET" on 1,738 rows, "( )" for an unrecorded code, "None" for a
      // condition — all meaning empty. Only the ones the user confirmed on
      // the cleanup screen are cleared, and only in the field they appeared.
      if (_imp.killPlaceholder) {
        Object.keys(it).forEach(function (k) {
          var v = rrImpNormCell(it[k]);
          if (!v) return;
          if (_imp.killPlaceholder[k + '|' + v.toLowerCase()]) it[k] = '';
        });
      }
      // v0.9.1509 (Brad: "the date is in the title"): a single plausible year
      // in their description becomes Year Made when no Year column exists —
      // 395 of Scott's items get an era from this one rule.
      // v0.9.1516: only when the user said this tab's years mean "made in".
      if (!it.yearMade && _impTabYearMeansMade(t.name, cls) && !_imp.exportLayout) {   // importroundtrip: an export row's blank year stays blank
        var _y = rrImpYearFromText(it.yourDesc);
        if (_y) {
          it.yearMade = _y;
          // v0.9.1530: counted per tab so the triage screen can say what this
          // rule did. It ran on one tab out of eleven for a whole import and
          // nothing on screen mentioned years at all.
          _yearsByTab[t.name] = (_yearsByTab[t.name] || 0) + 1;
        }
      }
      // 2026-11-29 (importroundtrip): a column set to "Condition (1-10)" that
      // holds a grade word (C7, Excellent) is their grade — the grade step
      // converts it, as it always has. And on any sheet but our own export, a
      // column set to the app's "Description" is their description (the one
      // the import has always kept as Your Description).
      if (it.condition !== undefined && !_impOneToTen(it.condition)) {
        if (!it.rawGrade) it.rawGrade = it.condition;
        delete it.condition;
      }
      if (!_imp.exportLayout && it.description !== undefined) {
        if (!it.yourDesc) it.yourDesc = it.description;
        delete it.description;
      }
      staged.push(it);
    });
  });
  _imp.skippedSummary = skippedSummary;
  _imp.yearsByTab = _yearsByTab;
  // 2026-11-29 (importroundtrip): a copy that is ALREADY in this collection is
  // not added again — same Inventory ID AND same item number AND same
  // variation (an Inventory ID alone could be a different item in another
  // account). Counted and shown on the next screen; nothing here is changed.
  _imp.alreadyHere = [];
  if (_imp.exportLayout) {
    var _hereIx = _impHereIndex();
    staged = staged.filter(function (it) {
      if (!_impAlreadyHere(it, _hereIx)) return true;
      _imp.alreadyHere.push(it);
      return false;
    });
  }
  // v0.9.1548: one row of quantity 5 becomes five items, when the user says
  // so. Rows above the cap stay as ONE item carrying the count — 172 pieces
  // of track is a real answer, and 172 rows is not what anyone wants.
  if (_imp.qtyMode === 'expand' && _imp.qtyKey) {
    try { staged = rrImpExpandQuantities(staged, _imp.qtyKey, 25); } catch (eQty) {}
  }
  _imp.staged = staged;
  _imp.gradeTable = _impBuildGradeTable(staged);
  var lookups = {
    candidatesFor: function (num, hints) {
      var k = String(num).trim();
      var list = (state.masterByItem && state.masterByItem.get(k)) || [];
      if ((!list || !list.length) && state.masterByItemAll) list = state.masterByItemAll.get(k) || [];
      list = (list || []).slice();
      // v0.9.1511 (Brad's 3474: a MICRO-TRAINS N-scale car matched LIONEL
      // POSTWAR 3474 — wrong maker, wrong item, confidently): a maker hint
      // is now a VETO, not just a tiebreaker. When the user has told us the
      // maker (their Brand cell or the tab answer) and NO candidate is from
      // that maker, the honest answer is "not in our list" — a manual entry
      // that keeps their words — never a cross-maker match.
      if (list.length && hints && hints.manufacturer) {
        var mfr = String(hints.manufacturer).trim().toLowerCase();
        var mfrWord = mfr.split(/\s+/)[0];   // 'williams by bachmann' → 'williams'
        var narrowed = list.filter(function (m) {
          var tab = String(m._tab || '').toLowerCase();
          var mm = String(m.manufacturer || '').toLowerCase();
          return tab.indexOf(mfrWord) === 0 || mm === mfr || mm.indexOf(mfrWord) === 0;
        });
        return narrowed;   // may be [] — that IS the answer
      }
      return list;
    },
    baseOf: (typeof baseItemNum === 'function') ? baseItemNum : function (n) { return n; },
    // 2026-12-22 (numforms): the catalog rows that are this number written another
    // way (rrNumFormRows, app.js). Whether a row's maker fits is rrNumFormFits
    // (app.js) — the same one rule the community check uses.
    formsFor: function (num, hints) {
      if (typeof rrNumFormRows !== 'function') return [];
      var all = state.masterByItemAll || state.masterByItem;
      if (!all) return [];
      if (!_impFormIdx || _impFormIdx.of !== all) _impFormIdx = { of: all, idx: (typeof rrNumFormIndex === 'function') ? rrNumFormIndex(all) : null };
      var byUpper = _impFormIdx.upper || (_impFormIdx.upper = (function () {
        var m = new Map(); all.forEach(function (v, k) { var u = String(k).trim().toUpperCase(); var b = m.get(u); if (!b) { b = []; m.set(u, b); } b.push.apply(b, v || []); }); return m;
      })());
      // the row's own maker, else the maker confirmed for its whole tab (the same order the save uses)
      var mfr = String((hints && hints.manufacturer) || (hints && hints.tab && _imp.tabMaker && _imp.tabMaker[hints.tab]) || '').trim();
      return rrNumFormRows(num, function (n) { return byUpper.get(String(n).trim().toUpperCase()) || []; }, _impFormIdx.idx)
        .filter(function (h) { return typeof rrNumFormFits === 'function' && rrNumFormFits(mfr, h.row, h.rule); })
        .map(function (h) { return h.row; });
    },
  };
  // Non-train tabs never hit the catalog — straight to manual.
  var trains = staged.filter(function (it) { return it.tabClass === 'trains'; });
  var nonTrains = staged.filter(function (it) { return it.tabClass !== 'trains'; });
  // 2026-11-29 (importroundtrip): an export row names its own catalog row.
  // It is found through the app's ONE resolver for a stored copy
  // (rrCopyCatalogRow — Row ID, key, catalog, number, variation, maker), the
  // way every item the app shows is found; never by number alone. A row the
  // catalog no longer has goes through the normal matching below. A hand-
  // entered copy (era Manual) stays hand-entered — no "did you mean".
  var _xSettled = [], _xManual = [];
  if (_imp.exportLayout) {
    trains = trains.filter(function (it) {
      var L = it._link || {};
      if (String(L.era || '') === 'Manual') { _xManual.push(it); return false; }
      if (!L.era && !L.masterKey && !L.masterRowId) return true;   // review 2: no link at all → the normal matching
      var hit = null;
      try {
        hit = (typeof rrCopyCatalogRow === 'function') ? rrCopyCatalogRow({
          itemNum: it.itemNum || '', variation: it.variation || '', era: L.era || '',
          masterKey: L.masterKey || '', masterRowId: L.masterRowId || '', manufacturer: it.manufacturer || '',
        }) : null;
      } catch (eX) { hit = null; }
      if (!hit) return true;
      _xSettled.push({ item: it, master: hit, matchedVia: 'export' });
      return false;
    });
  }
  _imp.triage = rrImpTriage(trains, lookups);
  _xSettled.forEach(function (m) { _imp.triage.matched.push(m); });
  _xManual.forEach(function (it) { _imp.triage.unmatched.push({ item: it, didYouMean: [], exportManual: true }); });
  nonTrains.forEach(function (it) { _imp.triage.unmatched.push({ item: it, didYouMean: [], nonTrain: true }); });
  // ── v0.9.1533: settle what the user's own words already answer ──
  // Brad: "the description says pennsylvania so why do we not match it."
  // Two settlements, both on evidence, both counted and reported:
  //   1. one candidate wins on two or more independent facts from HIS row
  //      (road name, a quoted number, a colour, a body type);
  //   2. the candidates are the same item and differ only by VARIATION (his
  //      28069 — base entry vs "variation 3, yellow" — which rendered
  //      identically on screen), and his row says nothing about which. The
  //      base entry is the item; a variation is a colour of it.
  var _autoDesc = 0, _autoVar = 0;
  var _stillAmbig = [];
  (_imp.triage.ambiguous || []).forEach(function (a) {
    if (a.eraChoice === 'vintage') { _stillAmbig.push(a); return; }   // the era screen owns those
    var text = a.item.yourDesc || a.item.description || '';
    var pick = null, via = '';
    try {
      // 2026-11-29 (importroundtrip): the row SAYS which variation — the
      // candidate with exactly that variation is the item (never the base
      // entry picked over the member's own word).
      var _wantVar = String(a.item.variation || '').trim().toLowerCase();
      var _vHits = _wantVar ? a.candidates.filter(function (c) { return String((c && c.variation) || '').trim().toLowerCase() === _wantVar; }) : [];
      var byDesc = _vHits.length === 1 ? null : rrImpPickByDescription(text, a.candidates, a.item.itemNum);
      if (_vHits.length === 1) { pick = _vHits[0]; via = 'variation'; }
      else if (byDesc) { pick = a.candidates[byDesc.index]; via = 'description'; a.why = byDesc.why; }
      else if (rrImpOnlyVariationDiffers(a.candidates)) {
        var bi = rrImpBaseVariationIndex(a.candidates);
        if (bi >= 0) { pick = a.candidates[bi]; via = 'base-variation'; }
      }
    } catch (e) {}
    if (!pick) { _stillAmbig.push(a); return; }
    _imp.triage.matched.push({ item: a.item, master: pick, matchedVia: via });
    if (via === 'description') _autoDesc++; else _autoVar++;
  });
  _imp.triage.ambiguous = _stillAmbig;
  _imp.autoResolved = { byDescription: _autoDesc, byVariation: _autoVar };

  // v0.9.1529: the evidence-based half. A tab of 20+ rows where NOTHING
  // matched is not a tab of catalogue items, whatever it was classed as —
  // Scott's Vehicles and Wings of Texaco both carry item numbers, so the
  // numberless test above cannot see them, but their match rate is zero.
  // We ask rather than assume: the tab name is only a suggestion in the box.
  var _byTab = {};
  (_imp.staged || []).forEach(function (it) {
    var k = it.srcTab || '';
    if (!_byTab[k]) _byTab[k] = { rows: 0, matched: 0 };
    _byTab[k].rows++;
  });
  (_imp.triage.matched || []).forEach(function (m) {
    var k = (m.item && m.item.srcTab) || '';
    if (_byTab[k]) _byTab[k].matched++;
  });
  (_imp.triage.ambiguous || []).forEach(function (a) {
    var k = (a.item && a.item.srcTab) || '';
    if (_byTab[k]) _byTab[k].matched++;     // ambiguous still means we KNOW the number
  });
  _imp.unmatchedTabs = Object.keys(_byTab).filter(function (k) {
    if (!k || _byTab[k].rows < 20 || _byTab[k].matched > 0) return false;
    if (_imp.tabType[k]) return false;      // already answered on the tab questions
    return true;
  });
}

function _impBuildGradeTable(staged) {
  // importroundtrip: a row that already holds its 1–10 Condition needs no
  // conversion — only the others' grades are asked about.
  var collected = rrImpCollectGrades((staged || []).filter(function (it) { return !_impOneToTen(it.condition); }));
  var saved = {};
  try { saved = JSON.parse(_prefGet(_IMP_GRADE_PREF, '{}')); } catch (e) {}
  var ai = {};
  (_imp.aiGradeTable || []).forEach(function (g) { ai[g.raw] = g.condition; });
  return collected.map(function (g) {
    return {
      raw: g.grade, count: g.count,
      condition: (saved[g.grade] !== undefined) ? saved[g.grade]
               : (ai[g.grade] !== undefined) ? ai[g.grade]
               : rrImpGuessCondition(g.grade),
    };
  });
}

// ── Step: grade conversion table ────────────────────────────────
function _impStepGrades() {
  if (!_imp.gradeTable.length) { _impAfterGrades(); return; }
  var html = '<div class="imp-h">Your grades → app condition (1–10)</div>' +
    '<div class="imp-muted" style="margin-bottom:0.5rem">Your original grade is kept on every item exactly as you wrote it. ' +
    'This table just adds our 1–10 condition beside it — set it once, we remember it for future adds.</div>';
  _imp.gradeTable.forEach(function (g, i) {
    html += '<div class="imp-row"><div style="flex:1"><span class="imp-num">' + _impEsc(g.raw) + '</span>' +
      ' <span class="imp-muted">× ' + g.count.toLocaleString() + '</span></div>' +
      '<select class="imp-sel" onchange="_imp.gradeTable[' + i + '].condition=this.value">' +
      '<option value=""' + (g.condition === '' ? ' selected' : '') + '>— leave blank —</option>';
    for (var c = 10; c >= 1; c--) {
      html += '<option value="' + c + '"' + (String(g.condition) === String(c) ? ' selected' : '') + '>' + c + '</option>';
    }
    html += '</select></div>';
  });
  html += '<div class="imp-foot"><button class="imp-btn" onclick="_imp.step=\'' +
    (_imp.questions.length ? 'interview' : 'mapping') + '\';_imp.qIdx=0;_impRender()">← Back</button>' +
    '<button class="imp-btn primary" onclick="_impGradesNext()">Next →</button></div>';
  _impBody().innerHTML = html;
}

function _impGradesNext() {
  var saved = {};
  try { saved = JSON.parse(_prefGet(_IMP_GRADE_PREF, '{}')); } catch (e) {}
  _imp.gradeTable.forEach(function (g) { saved[g.raw] = g.condition; });
  try { _prefSet(_IMP_GRADE_PREF, JSON.stringify(saved)); } catch (e) {}
  _impAfterGrades();
}
// v0.9.1548: the cleanup screen only exists when there is something to ask.
function _impAfterGrades() {
  var hasWork = false;
  try {
    // importroundtrip: an export's cells are the app's own stored values — a
    // "None" there is real data, never a word meaning blank
    _imp.placeholders = _imp.exportLayout ? [] : rrImpPlaceholderCandidates(_imp.staged || []);
    hasWork = (_imp.placeholders || []).length > 0 || (_impQtyInfo() && _impQtyInfo().looksLikeCount);
  } catch (e) { hasWork = false; }
  _imp.step = hasWork ? 'cleanup' : 'triage';
  _impRender();
}

// ── Step: values that mean blank, and rows that mean many ───────
// v0.9.1548 (Task #40). Both questions come from a collector-database export
// a non-tester sent Brad as "another way a user thinks": 1,738 rows saying
// NO SET, and 78 rows whose quantity column says 2 to 18.
//
// Neither is guessed at. Both are shown with their real counts and a real
// example, and both default to the SAFE answer — the one that cannot lose
// data or invent it.
function _impQtyInfo() {
  try {
    if (!_imp.qtyKey) return null;
    return rrImpQuantityStats(_imp.staged || [], _imp.qtyKey);
  } catch (e) { return null; }
}
function _impKillToggle(key, on) {
  if (on) _imp.killPlaceholder[key] = true;
  else delete _imp.killPlaceholder[key];
}
function _impQtySet(mode) {
  _imp.qtyMode = mode;
  _impRender();
}
function _impStepCleanup() {
  var cands = _imp.placeholders || [];
  var qi = _impQtyInfo();
  var html = '<div class="imp-h">A couple of things to check.</div>';

  if (cands.length) {
    html += '<div class="imp-card"><strong>Some values look like they mean \u201Cnothing\u201D.</strong>' +
      '<div class="imp-muted" style="margin-top:0.2rem;font-size:0.78rem">Sheets often use a word instead of an empty cell. ' +
      'Ticked ones are stored as blank; unticked ones are kept exactly as written. ' +
      'We only ask about columns you chose to import.</div>';
    cands.slice(0, 12).forEach(function (c) {
      var key = c.field + '|' + String(c.value).toLowerCase();
      if (_imp.killPlaceholder[key] === undefined && c.kind === 'confident') _imp.killPlaceholder[key] = true;
      var on = !!_imp.killPlaceholder[key];
      var id = 'ph-' + key.replace(/[^A-Za-z0-9]/g, '');
      html += '<div style="display:flex;gap:0.5rem;align-items:flex-start;margin-top:0.45rem">' +
        '<input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') +
        ' onchange="_impKillToggle(' + JSON.stringify(key).replace(/"/g, '&quot;') + ',this.checked)" style="margin-top:0.2rem">' +
        '<label for="' + id + '" style="flex:1;cursor:pointer;font-size:0.8rem">' +
        '<strong>' + _impEsc(c.value) + '</strong> in <strong>' + _impEsc(_impFieldLabel(c.field) || c.field) + '</strong> ' +
        '<span class="imp-muted">\u00d7' + c.count.toLocaleString() + '</span>' +
        (c.kind === 'ambiguous' ? '<div class="imp-muted" style="font-size:0.72rem">This one can be real \u2014 ' +
          '\u201CNone\u201D might genuinely mean there is no box. Left unticked unless you say otherwise.</div>' : '') +
        (c.example ? '<div class="imp-muted" style="font-size:0.72rem">e.g. ' + _impEsc(c.example) + '</div>' : '') +
        '</label></div>';
    });
    if (cands.length > 12) {
      html += '<div class="imp-muted" style="font-size:0.75rem;margin-top:0.4rem">' +
        (cands.length - 12) + ' more like this are left exactly as written.</div>';
    }
    html += '</div>';
  }

  if (qi && qi.looksLikeCount) {
    var outs = [];
    try { outs = rrImpQuantityOutliers(_imp.staged || [], _imp.qtyKey, 25); } catch (eO) {}
    if (!_imp.qtyMode) _imp.qtyMode = 'expand';
    html += '<div class="imp-card"><strong>' + qi.over1.toLocaleString() +
      ' rows say you own more than one.</strong> <span class="imp-muted">(up to ' + qi.max.toLocaleString() +
      ' on a single row)</span>' +
      '<div class="imp-muted" style="margin-top:0.2rem;font-size:0.78rem">Each copy is its own item here \u2014 ' +
      'its own condition, location and photo \u2014 so we can create them for you.</div>' +
      '<label style="display:flex;gap:0.5rem;align-items:flex-start;margin-top:0.45rem;cursor:pointer;font-size:0.8rem">' +
      '<input type="radio" name="imp-qty" ' + (_imp.qtyMode === 'expand' ? 'checked' : '') +
      ' onchange="_impQtySet(\'expand\')" style="margin-top:0.2rem">' +
      '<span>Create that many items <span class="imp-muted">\u2014 adds about ' +
      Math.min(qi.extra, 99999).toLocaleString() + ' more rows</span></span></label>' +
      '<label style="display:flex;gap:0.5rem;align-items:flex-start;margin-top:0.3rem;cursor:pointer;font-size:0.8rem">' +
      '<input type="radio" name="imp-qty" ' + (_imp.qtyMode === 'keep' ? 'checked' : '') +
      ' onchange="_impQtySet(\'keep\')" style="margin-top:0.2rem">' +
      '<span>One row each, keeping the number <span class="imp-muted">\u2014 nothing is created, the count stays on the item</span></span></label>';
    if (outs.length) {
      html += '<div class="imp-muted" style="font-size:0.74rem;margin-top:0.4rem">' +
        outs.length + ' row' + (outs.length === 1 ? '' : 's') + ' ask' + (outs.length === 1 ? 's' : '') +
        ' for more than 25 copies (' + outs.slice(0, 3).map(function (o) { return o.qty.toLocaleString(); }).join(', ') +
        (outs.length > 3 ? '\u2026' : '') + '). Those come in as one item with the count kept, either way \u2014 ' +
        '172 pieces of track should not become 172 rows.</div>';
    }
    html += '</div>';
  }

  html += '<div class="imp-foot"><button class="imp-btn" onclick="_imp.step=\'grades\';_impRender()">\u2190 Back</button>' +
    '<button class="imp-btn primary" onclick="_impCleanupNext()">Next \u2192</button></div>';
  _impBody().innerHTML = html;
}
function _impCleanupNext() {
  // Re-stage so the decisions above are applied at the source, then triage
  // reflects them. Staging is the one place that builds items from the sheet.
  _impStage();
  _imp.step = 'triage';
  _impRender();
}

// ── Step: triage summary ────────────────────────────────────────
function _impStepTriage() {
  var t = _imp.triage;
  var redCount = _imp.fillMeaning === 'sale'
    ? _imp.staged.filter(_impIsHighlighted).length : 0;
  var soldSkip = _imp.fillMeaning === 'sold'
    ? _imp.staged.filter(_impIsHighlighted).length : 0;
  var html = '<div class="imp-h">Here’s what we found.</div>';
  // 2026-11-29 (importroundtrip): copies already in this collection, never doubled
  var _ah = (_imp.alreadyHere || []).length;
  if (_ah) {
    html += '<div class="imp-card" id="imp-already-here">' + _impEsc(_ah === 1 ? RR_IMP_ROUND_TRIP.alreadyHereOne : RR_IMP_ROUND_TRIP.alreadyHere.replace('{n}', _ah.toLocaleString())) +
      ((_impWritables().length || (t.ambiguous || []).length) ? '' : '<div class="imp-muted" style="margin-top:0.3rem">' + _impEsc(RR_IMP_ROUND_TRIP.nothingNew) + '</div>') + '</div>';
  }
  // v0.9.1527: a second line of defence. If hundreds of TRAIN rows matched
  // nothing at all, that is not a plausible collection — it is the catalog
  // missing. Say so here, where it can still be stopped, instead of leaving
  // it to be discovered in an exported spreadsheet.
  var _trainRows = (_imp.staged || []).filter(function (it) { return it.tabClass === 'trains'; }).length;
  if (_trainRows >= 200 && t.matched.length === 0) {
    var _cs = _impCatalogStat();
    html += '<div class="imp-card" style="border-color:var(--accent,#e8401c)">' +
      '<strong>\u26a0 None of your ' + _trainRows.toLocaleString() + ' train items matched the catalog.</strong> ' +
      '<span class="imp-muted">That almost always means the catalog had not finished loading (' +
      _cs.numbers.toLocaleString() + ' numbers available). Importing now would file every item as a manual ' +
      'entry with no catalog details. Go back, give it a moment, and start again.</span></div>';
  }
  var viaPrefix = t.matched.filter(function (m) { return m.matchedVia === '6-prefix'; }).length;
  var viaDigits = t.matched.filter(function (m) { return m.matchedVia === 'lionel-digits'; }).length;
  var vintageLeft = _impVintageGroup().length;
  html += '<div class="imp-card"><span class="imp-badge match">MATCHED</span> <strong>' + t.matched.length.toLocaleString() +
    '</strong> items found in our catalog — these import with full catalog details.' +
    (viaPrefix ? ' <span class="imp-muted">(' + viaPrefix.toLocaleString() +
      ' matched by adding Lionel\u2019s \u201C6-\u201D prefix — e.g. your 11169 is catalog 6-11169.)</span>' : '') +
    (viaDigits ? ' <span class="imp-muted">(' + viaDigits.toLocaleString() +
      ' settled by number length — 5+ digits is a modern Lionel number, even for reproductions.)</span>' : '') + '</div>';
  if (vintageLeft) {
    // v0.9.1533: say how many actually need a decision. Nearly all of them
    // are on one list only and settle themselves.
    var _vs = _impVintageSplit();
    var _vAsk = _impVintageAskGroups().length;
    html += '<div class="imp-card">' + vintageLeft.toLocaleString() +
      ' Lionel items are prewar or postwar (four digits or fewer). ' +
      '<span class="imp-muted">' + (vintageLeft - _vs.ask.length).toLocaleString() +
      ' of them appear on one list only and are settled for you; ' +
      (_vAsk ? _vAsk.toLocaleString() + ' number' + (_vAsk === 1 ? '' : 's') +
        ' Lionel reused on both lists \u2014 we\u2019ll ask about ' + (_vAsk === 1 ? 'that one' : 'those') + ' next.'
              : 'none were reused, so there is nothing to ask.') + '</span></div>';
  }
  var _dateJunk = 0;
  try { _dateJunk = rrImpCountDateJunk(_imp.tabs.filter(function (t) { return !_imp.skipTabs[t.name]; })); } catch (eDJ) {}
  if (_dateJunk >= 5) {
    html += '<div class="imp-card imp-muted">\u26a0 ' + _dateJunk.toLocaleString() +
      ' cells look like Excel turned them into dates (entries like 1:20 or 7:38 become times). ' +
      'Those are left blank rather than saved as a wrong value \u2014 you can fill them in later.</div>';
  }
  // v0.9.1526 (Brad: "we seem to be missing the type ... can we not run
  // something to decipher this"). The description usually says what the thing
  // IS — this reads it. Shown here rather than as its own step: it is one more
  // fact about the import, and Brad has enough screens. Open the list to see
  // every type it found with real examples, and untick any group you disagree
  // with; unticked groups are simply not written.
  // v0.9.1529: ask about the tabs that matched nothing, before anything is
  // written. One box each, pre-filled with the tab's own name.
  if ((_imp.unmatchedTabs || []).length) {
    html += '<div class="imp-card">' +
      '<strong>Nothing on these tabs is in our catalog.</strong> ' +
      '<span class="imp-muted">That usually means they aren\u2019t trains \u2014 books, die-cast, ' +
      'planes. Give them a name and they become a type you can filter by. Leave blank to skip.</span>';
    _imp.unmatchedTabs.forEach(function (tab) {
      var n = (_imp.staged || []).filter(function (it) { return it.srcTab === tab; }).length;
      html += '<div class="imp-row" style="margin-top:0.4rem"><div style="flex:1">' +
        _impEsc(tab) + ' <span class="imp-muted">(' + n.toLocaleString() + ' rows)</span></div>' +
        '<input class="imp-sel" style="max-width:12rem" placeholder="' + _impEsc(tab) + '" ' +
        'value="' + _impEsc(_imp.tabType[tab] || '').replace(/"/g, '&quot;') + '" ' +
        'onchange="_impSetTabType(' + JSON.stringify(tab).replace(/"/g, '&quot;') + ',this.value)"></div>';
    });
    html += '</div>';
  }
  // v0.9.1530: say what the year rule did, per tab. Silence is how 400 years
  // went missing unnoticed for a whole import.
  var _yTabs = Object.keys(_imp.yearsByTab || {});
  if (_yTabs.length) {
    var _yTotal = _yTabs.reduce(function (n, k) { return n + _imp.yearsByTab[k]; }, 0);
    _yTabs.sort(function (a, b) { return _imp.yearsByTab[b] - _imp.yearsByTab[a]; });
    html += '<div class="imp-card imp-muted"><strong>' + _yTotal.toLocaleString() +
      '</strong> items got a Year from their description \u2014 ' +
      _yTabs.slice(0, 4).map(function (k) {
        return _impEsc(k) + ' ' + _imp.yearsByTab[k].toLocaleString();
      }).join(', ') + (_yTabs.length > 4 ? ', \u2026' : '') +
      '. <span class="imp-muted">Tabs where a year describes the subject rather than the item ' +
      '(a 1955 car modelled in 2016) are left blank on purpose.</span></div>';
  }
  // v0.9.1539 (Brad: "we need to tell people we included it under Lionel").
  // Someone whose sheet has a K-Line by Lionel tab is about to see those items
  // filed under Lionel, and without a word of explanation that reads like the
  // app got the maker wrong. It didn't — Lionel re-catalogued the line under
  // its own 6- numbers when it bought K-Line in 2006.
  try {
    var _kl = (_imp.staged || []).filter(function (it) {
      return /k[\s-]?line/i.test(String(it.manufacturer || '') + ' ' + String(it.srcTab || ''));
    }).length;
    if (_kl >= 3) {
      html += '<div class="imp-card imp-muted"><strong>About your K-Line items.</strong> ' +
        'Anything K-Line made before 2006 stays under <strong>K-Line</strong>. The later ' +
        '<strong>K-Line by Lionel</strong> run is filed under <strong>Lionel</strong> with a ' +
        '<strong>6-</strong> in front of the number — your 21199 is catalog 6-21199 — because that is how ' +
        'Lionel catalogued it after buying the line. Your own maker wording is kept on every row, so you ' +
        'can still filter your collection by what you call them.</div>';
    }
  } catch (eKL) {}

  // v0.9.1533: what the user's own words settled, before any picker.
  var _ar = _imp.autoResolved || { byDescription: 0, byVariation: 0 };
  if (_ar.byDescription || _ar.byVariation) {
    var _bits = [];
    if (_ar.byDescription) _bits.push('<strong>' + _ar.byDescription.toLocaleString() +
      '</strong> settled by your own wording <span class="imp-muted">(road name, a number you quoted, a colour \u2014 two or more agreeing)</span>');
    if (_ar.byVariation) _bits.push('<strong>' + _ar.byVariation.toLocaleString() +
      '</strong> where the only difference was a colour variation <span class="imp-muted">(we took the main catalog entry)</span>');
    html += '<div class="imp-card imp-muted">Numbers that appear more than once in the catalog: ' +
      _bits.join(', and ') + '.</div>';
  }
  var _tSurvey = _impTypeSurvey();
  if (_tSurvey.read) {
    html += '<div class="imp-card"><span class="imp-badge match">TYPE</span> <strong>' +
      _tSurvey.read.toLocaleString() + '</strong> item types read from your own descriptions ' +
      '<span class="imp-muted">(\u201C40\u2019 Plug Door <strong>Boxcar</strong>\u201D \u2192 Boxcar). ' +
      'Only fills the ones we had nothing for.</span> ' +
      '<a href="#" onclick="event.preventDefault();_impToggleTypes()" style="color:var(--accent2,#d4a843)">' +
      (_imp.showTypes ? 'Hide' : 'Review these') + '</a>' +
      '<div id="imp-type-list" style="display:' + (_imp.showTypes ? 'block' : 'none') + ';margin-top:0.4rem">' +
      _tSurvey.groups.map(function (g) {
        var id = 'imp-ty-' + g.type.replace(/[^A-Za-z]/g, '');
        return '<div style="display:flex;gap:0.5rem;align-items:flex-start;margin:0.3rem 0">' +
          '<input type="checkbox" id="' + id + '"' + (_imp.typeSkip[g.type] ? '' : ' checked') +
          ' onchange="_impTypeTick(\'' + g.type.replace(/'/g, "") + '\',this.checked)" style="margin-top:0.2rem">' +
          '<label for="' + id + '" style="flex:1;cursor:pointer"><strong>' + _impEsc(g.type) + '</strong> ' +
          '<span class="imp-muted">\u00d7' + g.count.toLocaleString() + '</span><br>' +
          '<span class="imp-muted" style="font-size:0.74rem">' +
          g.examples.map(function (e) { return _impEsc(e); }).join(' \u00b7 ') + '</span></label></div>';
      }).join('') +
      (_tSurvey.blank ? '<div class="imp-muted" style="font-size:0.74rem;margin-top:0.35rem">' +
        _tSurvey.blank.toLocaleString() + ' descriptions didn\u2019t say what the item is \u2014 those stay blank ' +
        'and show up under \u201CNeeds details\u201D so you can set them yourself.</div>' : '') +
      '</div></div>';
  }
  if (_imp.skippedSummary) {
    html += '<div class="imp-card imp-muted">' + _imp.skippedSummary +
      ' summary rows (like \u201CTotal:\u201D) were skipped — they\u2019re math, not items.</div>';
  }
  if (t.unmatched.length) {
    html += '<div class="imp-card"><span class="imp-badge manual">MANUAL</span> <strong>' + t.unmatched.length.toLocaleString() +
      '</strong> not found in our list — they’ll be added as manual entries, keeping everything you wrote. ' +
      '<span class="imp-muted">(Custom runs, non-train items, or typos — you can fix any of them later.)</span>';
    var dym = t.unmatched.filter(function (u) { return u.didYouMean && u.didYouMean.length; });
    if (dym.length) {
      // v0.9.1538: the picker this used to promise now exists.
      html += '<div class="imp-muted" style="margin-top:0.3rem">' + dym.length +
        ' of them are close to a catalog number (like ' + _impEsc(dym[0].item.itemNum) +
        ') — you can link those on a screen coming up, or keep your own number.</div>';
    }
    html += '</div>';
  }
  if (t.ambiguous.length) {
    html += '<div class="imp-card">⚠ <strong>' + t.ambiguous.length.toLocaleString() +
      '</strong> match more than one catalog item (same number, different eras). ' +
      // v0.9.1525 (Brad): the old wording here promised that re-running the
      // import later would pick these up "without duplicating anything already
      // imported". There is no dedupe and none is planned — the supported loop
      // is Remove this import, then import the sheet again. A tester who
      // believed the old line would have ended up with the whole sheet twice.
      // v0.9.1531: they are no longer held back. The picker two screens on
      // shows the candidates side by side, and anything not picked is
      // imported as the user's own entry — nothing is dropped.
      '<span class="imp-muted">You\u2019ll choose which one on a screen coming up \u2014 and anything you don\u2019t pick still comes in, kept exactly as you wrote it.</span></div>';
  }
  if (redCount) {
    html += '<div class="imp-card"><span class="imp-badge sale">FOR SALE</span> <strong>' + redCount.toLocaleString() +
      '</strong> highlighted items also go on your For Sale list' +
      (_imp.priceWhen === 'later' ? ' <span class="imp-muted">— without prices, so you can filter to "no asking price" and fill them in anytime.</span>' : '.') + '</div>';
  }
  if (soldSkip) {
    html += '<div class="imp-card">' + soldSkip.toLocaleString() +
      ' highlighted rows are marked SOLD — <span class="imp-muted">those are skipped for now (Sold-list import comes in a later update).</span></div>';
  }
  // importroundtrip: nothing new to add (every copy is already here) → Close, never "Import 0"
  var _nothing = (_imp.alreadyHere || []).length && !_impWritables().length && !((t.ambiguous || []).length);   // review 6: rows still waiting for an answer keep Next
  html += '<div class="imp-foot"><button class="imp-btn" onclick="_imp.step=\'grades\';_impRender()">← Back</button>' +
    (_nothing ? '<button class="imp-btn primary" id="imp-nothing-close" onclick="rrImportClose()">Close</button>'
      : '<button class="imp-btn primary" onclick="_imp.step=\'' + _impNextAfterTriage() + '\';_impRender()">Next →</button>') + '</div>';
  _impBody().innerHTML = html;
}

// v0.9.1518: the vintage group needs verifying before we write it.
function _impNextAfterTriage() {
  if (_imp.fillMeaning === 'sale' && _imp.priceWhen === 'now') return 'prices';
  return _impVintageGroup().length ? 'eracheck' : 'preview';
}
function _impVintageGroup() {
  return (_imp.triage && _imp.triage.ambiguous || []).filter(function (a) { return a.eraChoice === 'vintage'; });
}
// v0.9.1533 (Brad, mid-run, looking at 207 rows on the verify screen: "did we
// look at all of these to see if any are both on the prewar list AND the
// postwar list... the only numbers we need to ask about are the ones Lionel
// reused"). He was right, and the measurement on his own import was stark:
// of 207 rows, 4 existed on BOTH lists. 193 were postwar-only and 10 were
// PREWAR-only — and the screen told him it had "set them all to Postwar",
// which for those 10 was simply false. (The apply step's fallback saved the
// data, but a screen that asks 207 questions to learn 4 answers, while
// mis-stating what it did to 10 of them, is not honest.)
//
// Split the group: only a row with a candidate on each list is a question.
function _impVintageSplit() {
  var ask = [], settled = [];
  _impVintageGroup().forEach(function (a) {
    if (a.prewar && a.postwar) ask.push(a);
    else settled.push(a);
  });
  return { ask: ask, settled: settled };
}
// Rows sharing a number are ONE decision, exactly like the ambiguous picker.
function _impVintageAskGroups() {
  var byNum = {}, out = [];
  _impVintageSplit().ask.forEach(function (a) {
    var num = rrImpNormCell(a.item.itemNum);
    if (!byNum[num]) { byNum[num] = { num: num, items: [], prewar: a.prewar, postwar: a.postwar }; out.push(byNum[num]); }
    byNum[num].items.push(a);
  });
  return out;
}

// ── Step: prewar / postwar bulk verify ──────────────────────────────────
// Brad's rule already ruled OUT modern (5+ digit numbers are modern, even
// for reproductions of postwar items — his 26077 = repro of 6424). What is
// left is prewar vs postwar, which the number alone cannot settle. So we
// group them, default to POSTWAR (far more common in collections), and ask
// the user to tick the exceptions — his words: "let him tick off the ones
// that aren't".
function _impStepEraCheck() {
  var split = _impVintageSplit();
  var groups = _impVintageAskGroups();
  if (!groups.length) { _impApplyEraCheck(); return; }   // nothing to ask — settle and move on
  if (!_imp.prewarPicks) _imp.prewarPicks = {};
  var askRows = split.ask.length;
  var html = '<div class="imp-h">' + groups.length.toLocaleString() +
    (groups.length === 1 ? ' number is' : ' numbers are') + ' on both the prewar and postwar lists.</div>' +
    '<div class="imp-muted" style="margin-bottom:0.6rem">Lionel reused these, so the number alone cannot settle it. ' +
    'Everything else was settled without asking: <strong>' +
    split.settled.filter(function (a) { return a.postwar; }).length.toLocaleString() + ' postwar</strong> and <strong>' +
    split.settled.filter(function (a) { return !a.postwar && a.prewar; }).length.toLocaleString() +
    ' prewar</strong> \u2014 those numbers appear on one list only. ' +
    'These ' + (askRows === groups.length ? '' : askRows.toLocaleString() + ' rows / ') +
    'are set to <strong>Postwar</strong>; tick any that are actually <strong>Prewar</strong>.</div>' +
    '<div class="imp-card" style="max-height:22rem;overflow:auto">';
  groups.forEach(function (g) {
    var it = g.items[0].item;
    // One tick per NUMBER — every row carrying it follows the same answer.
    var key = 'num|' + g.num;
    html += '<label class="imp-row" style="cursor:pointer">' +
      '<input type="checkbox" ' + (_imp.prewarPicks[key] ? 'checked' : '') +
      ' onchange="_imp.prewarPicks[\'' + _impEsc(key).replace(/'/g, '&#39;') + '\']=this.checked" ' +
      'style="margin-right:0.5rem;accent-color:var(--accent)">' +
      '<div style="flex:1"><span class="imp-num">' + _impEsc(g.num) + '</span> ' +
      (g.items.length > 1 ? '<span class="imp-muted">\u00d7' + g.items.length + ' rows</span> ' : '') +
      '<span class="imp-muted">' + _impEsc(String(it.yourDesc || '').slice(0, 52)) + '</span>' +
      '<div class="imp-muted" style="font-size:0.7rem">Postwar: ' +
      _impEsc(String((g.postwar && g.postwar.description) || '\u2014').slice(0, 40)) +
      ' \u00b7 Prewar: ' + _impEsc(String((g.prewar && g.prewar.description) || '\u2014').slice(0, 40)) +
      '</div></div></label>';
  });
  html += '</div>' +
    '<div class="imp-foot"><button class="imp-btn" onclick="_imp.step=\'triage\';_impRender()">← Back</button>' +
    '<button class="imp-btn primary" onclick="_impApplyEraCheck()">Next →</button></div>';
  _impBody().innerHTML = html;
}
function _impApplyEraCheck() {
  var group = _impVintageGroup();
  var stillAmbiguous = [];
  var settledPw = 0, settledPre = 0, asked = 0;
  group.forEach(function (a) {
    var onBoth = !!(a.prewar && a.postwar);
    var pick;
    if (onBoth) {
      // v0.9.1533: the tick is per NUMBER, so both of his 1045 rows move together.
      var key = 'num|' + rrImpNormCell(a.item.itemNum);
      pick = (_imp.prewarPicks && _imp.prewarPicks[key]) ? a.prewar : a.postwar;
      asked++;
    } else {
      // Only one list has this number. No question was asked and none was
      // needed — take the list it is actually on.
      pick = a.postwar || a.prewar;
      if (a.postwar) settledPw++; else if (a.prewar) settledPre++;
    }
    if (pick) _imp.triage.matched.push({ item: a.item, master: pick, matchedVia: onBoth ? 'era-verified' : 'era-single-list' });
    else stillAmbiguous.push(a);
  });
  _imp.eraSettled = { postwar: settledPw, prewar: settledPre, asked: asked };
  // Anything we could not resolve goes to the picker, which now always
  // ends with an import — never a silent drop (v0.9.1531).
  _imp.triage.ambiguous = (_imp.triage.ambiguous || []).filter(function (a) {
    return a.eraChoice !== 'vintage' || stillAmbiguous.indexOf(a) >= 0;
  });
  _impAfterEraCheck();
}
function _impAfterEraCheck() {
  if ((_imp.triage.ambiguous || []).length) { _imp.step = 'ambig'; _impRender(); return; }
  _impAfterAmbig();
}

// ── Step: which one is it? (the ambiguous picker) ───────────────
// v0.9.1531 (Brad chose this next). Some numbers exist in more than one era —
// Lionel reuses them, and 1776 is a Postwar boxcar AND a Modern U36B. Until
// now those rows were held back and NOT IMPORTED: on his (40) run that was
// 106 rows across 92 numbers, absent from his collection with only a line on
// a summary screen to say so. Silently losing a man's items is the worst
// outcome available, so the default here is HIS row, kept exactly as written,
// and every path off this screen imports everything.
function _impAmbigGroups() {
  var byNum = {};
  (_imp.triage.ambiguous || []).forEach(function (a) {
    var num = rrImpNormCell(a.item.itemNum);
    var key = num + '|' + String(a.item.manufacturer || '').toLowerCase();
    if (!byNum[key]) byNum[key] = { key: key, num: num, items: [], candidates: a.candidates || [] };
    byNum[key].items.push(a);
    // Union the candidates: two rows with the same number can arrive with
    // slightly different candidate lists when their maker hints differ.
    (a.candidates || []).forEach(function (c) {
      if (byNum[key].candidates.indexOf(c) < 0) byNum[key].candidates.push(c);
    });
  });
  return Object.keys(byNum).map(function (k) { return byNum[k]; });
}
function _impEraLabel(id) {
  try {
    if (typeof ERAS !== 'undefined' && ERAS[id] && ERAS[id].label) return ERAS[id].label;
  } catch (e) {}
  return id || 'Catalog';
}
function _impCandLine(m) {
  var bits = [];
  if (m.roadName) bits.push(m.roadName);
  if (m.description) bits.push(m.description);
  if (!bits.length && m.itemType) bits.push(m.itemType);
  var line = bits.join(' — ');
  if (line.length > 90) line = line.slice(0, 88) + '…';
  // v0.9.1533 (Brad's 28069: "whats the difference here that i am picking?").
  // There WAS a difference — one was variation 3, "yellow" — and this line
  // did not show it, so two rows rendered identically. Never ask someone to
  // choose between things that look the same.
  var v = String(m.variation || '').trim();
  var vd = String(m.varDesc || '').trim();
  if (v || vd) {
    line += ' · ' + (v ? 'variation ' + v : 'variation') + (vd ? ' — ' + vd : '');
  } else {
    line += ' · main entry';
  }
  return line;
}
function _impAmbigPick(key, val) {
  _imp.ambigPicks[key] = val;
}
// Bulk: every group that HAS a candidate from this era takes it. Groups
// without one are left alone rather than forced to something wrong.
function _impAmbigPickAll(era) {
  _impAmbigGroups().forEach(function (g) {
    for (var i = 0; i < g.candidates.length; i++) {
      if (String(g.candidates[i]._era || '') === era) { _imp.ambigPicks[g.key] = 'c' + i; return; }
    }
  });
  _impRender();
}
function _impAmbigKeepAll() {
  _impAmbigGroups().forEach(function (g) { _imp.ambigPicks[g.key] = 'mine'; });
  _impRender();
}
function _impStepAmbig() {
  var groups = _impAmbigGroups();
  if (!groups.length) { _imp.step = 'preview'; _impRender(); return; }
  var rowCount = groups.reduce(function (n, g) { return n + g.items.length; }, 0);
  // Which eras are on offer across the whole screen — the bulk chips.
  var eraCount = {};
  groups.forEach(function (g) {
    var seen = {};
    g.candidates.forEach(function (c) {
      var e = String(c._era || '');
      if (!e || seen[e]) return;
      seen[e] = 1; eraCount[e] = (eraCount[e] || 0) + 1;
    });
  });
  var eras = Object.keys(eraCount).sort(function (a, b) { return eraCount[b] - eraCount[a]; });

  var html = '<div class="imp-h">' + groups.length.toLocaleString() +
    ' numbers exist in more than one era — which is yours?</div>' +
    '<div class="imp-muted" style="margin-bottom:0.5rem">Lionel reuses numbers, so the same digits can be a ' +
    'Postwar car and a Modern one. <strong>Nothing here is skipped:</strong> anything you don’t pick comes ' +
    'in as your own entry, exactly as you wrote it, and you can fix it later.</div>';

  if (eras.length) {
    html += '<div class="imp-row" style="flex-wrap:wrap;gap:0.35rem;margin-bottom:0.5rem">' +
      '<span class="imp-muted" style="align-self:center">All of them:</span>';
    eras.forEach(function (e) {
      html += '<button class="imp-btn" style="padding:0.25rem 0.6rem;font-size:0.78rem" ' +
        'onclick="_impAmbigPickAll(' + JSON.stringify(e).replace(/"/g, '&quot;') + ')">' +
        _impEsc(_impEraLabel(e)) + ' <span class="imp-muted">(' + eraCount[e] + ')</span></button>';
    });
    html += '<button class="imp-btn" style="padding:0.25rem 0.6rem;font-size:0.78rem" ' +
      'onclick="_impAmbigKeepAll()">Keep my own entries</button></div>';
  }

  html += '<div class="imp-card" style="max-height:24rem;overflow:auto">';
  groups.forEach(function (g) {
    var pick = _imp.ambigPicks[g.key] || 'mine';
    var mine = g.items[0].item;
    html += '<div style="padding:0.45rem 0;border-bottom:1px solid var(--border,#444)">' +
      '<div style="font-weight:600;font-size:0.85rem">' + _impEsc(g.num) +
      (g.items.length > 1 ? ' <span class="imp-muted">×' + g.items.length + ' rows</span>' : '') + '</div>' +
      '<div class="imp-muted" style="font-size:0.76rem;margin-bottom:0.25rem">Your row: ' +
      _impEsc((mine.yourDesc || mine.description || '').slice(0, 90)) + '</div>';
    g.candidates.forEach(function (c, i) {
      var id = 'amb-' + g.key.replace(/[^A-Za-z0-9]/g, '') + '-' + i;
      html += '<label for="' + id + '" style="display:flex;gap:0.45rem;align-items:flex-start;cursor:pointer;padding:0.15rem 0">' +
        '<input type="radio" id="' + id + '" name="amb-' + g.key.replace(/[^A-Za-z0-9]/g, '') + '"' +
        (pick === ('c' + i) ? ' checked' : '') +
        ' onchange="_impAmbigPick(' + JSON.stringify(g.key).replace(/"/g, '&quot;') + ',\'c' + i + '\')" style="margin-top:0.2rem">' +
        '<span style="flex:1;font-size:0.78rem"><strong>' + _impEsc(_impEraLabel(c._era)) + '</strong> ' +
        '<span class="imp-muted">' + _impEsc(_impCandLine(c)) + '</span></span></label>';
    });
    var mid = 'amb-' + g.key.replace(/[^A-Za-z0-9]/g, '') + '-mine';
    html += '<label for="' + mid + '" style="display:flex;gap:0.45rem;align-items:flex-start;cursor:pointer;padding:0.15rem 0">' +
      '<input type="radio" id="' + mid + '" name="amb-' + g.key.replace(/[^A-Za-z0-9]/g, '') + '"' +
      (pick === 'mine' ? ' checked' : '') +
      ' onchange="_impAmbigPick(' + JSON.stringify(g.key).replace(/"/g, '&quot;') + ',\'mine\')" style="margin-top:0.2rem">' +
      '<span style="flex:1;font-size:0.78rem">None of these — <span class="imp-muted">keep my entry as I wrote it</span></span></label>' +
      '</div>';
  });
  html += '</div>';
  html += '<div class="imp-muted" style="font-size:0.75rem;margin-top:0.4rem">' + rowCount.toLocaleString() +
    ' rows in total. Every one of them is imported either way.</div>';
  // Session 85: a photo-shaped column that was NOT mapped gets one honest
  // warning here — Brad's rule: photos cannot be imported automatically
  // later, so say it before the user commits to rows-only.
  var _pcand = _impUnmappedPhotoColumns();
  if (_pcand.length) {
    html += '<div class="imp-card" style="border-color:var(--accent2)"><b>⚠ Your sheet has a photo column that isn\u2019t mapped.</b> ' +
      '<span class="imp-muted">Column \u201c' + _impEsc(_pcand[0].header) + '\u201d looks like photo filenames (' + _pcand[0].count.toLocaleString() + ' rows). ' +
      'If you import without mapping it, those photos cannot be imported automatically later \u2014 you would remove this import and redo it. ' +
      'To include them: go back to the column screen and set that column to \u201cPhoto filename\u201d.</span></div>';
  }
  html += '<div class="imp-foot"><button class="imp-btn" onclick="_imp.step=\'triage\';_impRender()">← Back</button>' +
    '<button class="imp-btn primary" onclick="_impApplyAmbig()">Next →</button></div>';
  _impBody().innerHTML = html;
}
function _impApplyAmbig() {
  var groups = _impAmbigGroups();
  var picked = 0, kept = 0;
  groups.forEach(function (g) {
    var pick = _imp.ambigPicks[g.key] || 'mine';
    var cand = (pick !== 'mine') ? g.candidates[parseInt(String(pick).slice(1), 10)] : null;
    g.items.forEach(function (a) {
      if (cand) { _imp.triage.matched.push({ item: a.item, master: cand, matchedVia: 'user-picked' }); picked++; }
      else { _imp.triage.unmatched.push({ item: a.item, didYouMean: [] }); kept++; }
    });
  });
  _imp.ambigResolved = { picked: picked, kept: kept };
  _imp.triage.ambiguous = [];
  _impAfterAmbig();
}
function _impAfterAmbig() {
  _imp.step = _impNearMissGroups().length ? 'nearmiss' : 'preview';
  _impRender();
}

// ── Step: nearly a catalog number ───────────────────────────────
// v0.9.1538. These are rows whose number is not in the catalog, but a
// SPELLING of it is — "1666 T" for 1666T, "0936-1" for 0936. The triage
// screen has promised this picker for several versions.
//
// The standing suffix rule decides the default: THEIR number wins. 0936-1 and
// 0936-2 are real, different items and must never be silently collapsed into
// 0936. So nothing here is auto-applied; each row is an offer, and doing
// nothing keeps their number exactly as typed.
function _impNearMissGroups() {
  var byNum = {}, out = [];
  (_imp.triage.unmatched || []).forEach(function (u) {
    if (!u.didYouMean || !u.didYouMean.length) return;
    var num = rrImpNormCell(u.item.itemNum);
    if (!num) return;
    // numforms review S6: grouped by number AND maker — the offers depend on the
    // maker, and one pick is applied to every row in a group, so a K-Line 648202
    // and a Lionel 648202 must never share one pick.
    var mk = String(u.item.manufacturer || (_imp.tabMaker && _imp.tabMaker[u.item.srcTab]) || '').trim();
    var key = num + '|' + ((typeof rrMakerKey === 'function' && rrMakerKey(mk)) || mk.toLowerCase());
    if (!byNum[key]) { byNum[key] = { key: key, num: num, items: [], candidates: [] }; out.push(byNum[key]); }
    byNum[key].items.push(u);
    u.didYouMean.forEach(function (c) {
      if (byNum[key].candidates.indexOf(c) < 0) byNum[key].candidates.push(c);
    });
  });
  return out;
}
function _impNearMissPick(key, val) { _imp.nearMissPicks[key] = val; }
function _impNearMissKeepAll() {
  _impNearMissGroups().forEach(function (g) { _imp.nearMissPicks[g.key] = 'mine'; });
  _impRender();
}
function _impStepNearMiss() {
  var groups = _impNearMissGroups();
  if (!groups.length) { _imp.step = 'preview'; _impRender(); return; }
  var html = '<div class="imp-h">' + groups.length.toLocaleString() +
    (groups.length === 1 ? ' number is' : ' numbers are') + ' nearly a catalog number.</div>' +
    '<div class="imp-muted" style="margin-bottom:0.5rem">Usually a space or a dash \u2014 \u201C1666 T\u201D is ' +
    'Lionel\u2019s 1666T. <strong>Your number is kept unless you say otherwise</strong>, because endings often mean ' +
    'something real: 0936-1 and 0936-2 are two different cars, not one car spelled twice.</div>' +
    '<div class="imp-row" style="margin-bottom:0.5rem"><button class="imp-btn" style="padding:0.25rem 0.6rem;font-size:0.78rem" ' +
    'onclick="_impNearMissKeepAll()">Keep all my numbers</button></div>' +
    '<div class="imp-card" style="max-height:24rem;overflow:auto">';
  groups.forEach(function (g, gi) {
    var mine = g.items[0].item;
    var pick = _imp.nearMissPicks[g.key] || 'mine';
    var nm = 'nm-' + gi + '-' + g.num.replace(/[^A-Za-z0-9]/g, '');
    html += '<div style="padding:0.45rem 0;border-bottom:1px solid var(--border,#444)">' +
      '<div style="font-weight:600;font-size:0.85rem">' + _impEsc(g.num) +
      (g.items.length > 1 ? ' <span class="imp-muted">\u00d7' + g.items.length + ' rows</span>' : '') + '</div>' +
      '<div class="imp-muted" style="font-size:0.76rem;margin-bottom:0.25rem">Your row: ' +
      _impEsc(String(mine.yourDesc || mine.description || '').slice(0, 90)) + '</div>';
    g.candidates.forEach(function (c, i) {
      var id = nm + '-' + i;
      html += '<label for="' + id + '" style="display:flex;gap:0.45rem;align-items:flex-start;cursor:pointer;padding:0.15rem 0">' +
        '<input type="radio" id="' + id + '" name="' + nm + '"' + (pick === ('c' + i) ? ' checked' : '') +
        ' onchange="_impNearMissPick(' + JSON.stringify(g.key).replace(/"/g, '&quot;') + ',\'c' + i + '\')" style="margin-top:0.2rem">' +
        '<span style="flex:1;font-size:0.78rem">Use <strong>' + _impEsc(c.itemNum || '') + '</strong> ' +
        '<span class="imp-muted">' + _impEsc(_impEraLabel(c._era)) + ' \u00b7 ' + _impEsc(_impCandLine(c)) + '</span></span></label>';
    });
    var mid = nm + '-mine';
    html += '<label for="' + mid + '" style="display:flex;gap:0.45rem;align-items:flex-start;cursor:pointer;padding:0.15rem 0">' +
      '<input type="radio" id="' + mid + '" name="' + nm + '"' + (pick === 'mine' ? ' checked' : '') +
      ' onchange="_impNearMissPick(' + JSON.stringify(g.key).replace(/"/g, '&quot;') + ',\'mine\')" style="margin-top:0.2rem">' +
      '<span style="flex:1;font-size:0.78rem">Keep <strong>' + _impEsc(g.num) + '</strong> ' +
      '<span class="imp-muted">as my own entry</span></span></label></div>';
  });
  html += '</div>' +
    '<div class="imp-foot"><button class="imp-btn" onclick="_imp.step=\'triage\';_impRender()">\u2190 Back</button>' +
    '<button class="imp-btn primary" onclick="_impApplyNearMiss()">Next \u2192</button></div>';
  _impBody().innerHTML = html;
}
function _impApplyNearMiss() {
  var groups = _impNearMissGroups();
  var fixed = 0, kept = 0;
  groups.forEach(function (g) {
    var pick = _imp.nearMissPicks[g.key] || 'mine';
    if (pick === 'mine') { kept += g.items.length; return; }
    var cand = g.candidates[parseInt(String(pick).slice(1), 10)];
    if (!cand) { kept += g.items.length; return; }
    g.items.forEach(function (u) {
      // Out of unmatched, into matched — carrying the CATALOG number, which
      // is what makes photos, grouping and links work.
      var idx = _imp.triage.unmatched.indexOf(u);
      if (idx >= 0) _imp.triage.unmatched.splice(idx, 1);
      _imp.triage.matched.push({ item: u.item, master: cand, matchedVia: 'near-miss', catalogNum: cand.itemNum || '' });
      fixed++;
    });
  });
  _imp.nearMissResolved = { fixed: fixed, kept: kept };
  _imp.step = 'preview';
  _impRender();
}

function _impIsHighlighted(it) {
  if (!it.fillSig) return false;
  var g = _imp.fillGroups[0];
  return !!(g && g.sigs && g.sigs.indexOf(it.fillSig) >= 0);
}

// ── Step: asking prices now (line by line) ──────────────────────
function _impStepPrices() {
  var reds = _impWritablesFor('sale');
  var html = '<div class="imp-h">Asking prices (' + reds.length + ' for-sale items)</div>' +
    '<div class="imp-muted" style="margin-bottom:0.5rem">Leave any blank to decide later.</div>';
  reds.forEach(function (w, i) {
    var it = w.item;
    var key = it.srcTab + '|' + it.srcRow;
    html += '<div class="imp-row"><div style="flex:1"><span class="imp-num">' + _impEsc(it.itemNum || '(no number)') + '</span> ' +
      '<span class="imp-muted">' + _impEsc(String(it.yourDesc || '').slice(0, 48)) + '</span></div>' +
      '$<input class="imp-money" inputmode="decimal" value="' + _impEsc(_imp.itemPrices[key] || '') + '" ' +
      'onchange="_imp.itemPrices[\'' + _impEsc(key).replace(/'/g, '&#39;') + '\']=this.value"></div>';
  });
  // Session 85: a photo-shaped column that was NOT mapped gets one honest
  // warning here — Brad's rule: photos cannot be imported automatically
  // later, so say it before the user commits to rows-only.
  var _pcand = _impUnmappedPhotoColumns();
  if (_pcand.length) {
    html += '<div class="imp-card" style="border-color:var(--accent2)"><b>⚠ Your sheet has a photo column that isn\u2019t mapped.</b> ' +
      '<span class="imp-muted">Column \u201c' + _impEsc(_pcand[0].header) + '\u201d looks like photo filenames (' + _pcand[0].count.toLocaleString() + ' rows). ' +
      'If you import without mapping it, those photos cannot be imported automatically later \u2014 you would remove this import and redo it. ' +
      'To include them: go back to the column screen and set that column to \u201cPhoto filename\u201d.</span></div>';
  }
  html += '<div class="imp-foot"><button class="imp-btn" onclick="_imp.step=\'triage\';_impRender()">← Back</button>' +
    '<button class="imp-btn primary" onclick="_imp.step=\'' + (_impVintageGroup().length ? 'eracheck' : 'preview') + '\';_impRender()">Next →</button></div>';
  _impBody().innerHTML = html;
}

// Everything that will actually be written, with its master when matched.
// ── importroundtrip helpers (2026-11-29) ────────────────────────
function _impNormKey(v) { return String(v == null ? '' : v).trim().toUpperCase(); }
// The same copy is already in this collection: same Inventory ID AND item
// number AND variation, on any row the collection holds.
// When both carry a Date Added it must agree too (review 8: two collections can
// each have Inventory ID 1 = 6464-1). The collection is read into a lookup once
// per staging pass (_impHereIndex), never once per row.
function _impHereIndex() {
  var ix = {};
  Object.values((state && state.personalData) || {}).forEach(function (p) {
    if (!p) return;
    var k = _impNormKey(p.inventoryId) + '|' + _impNormKey(p.itemNum) + '|' + _impNormKey(p.variation);
    (ix[k] = ix[k] || []).push(p);
  });
  return ix;
}
function _impAlreadyHere(it, ix) {
  var id = _impNormKey(it && it._link && it._link.inventoryId);
  if (!id) return false;
  var hits = (ix || _impHereIndex())[id + '|' + _impNormKey(it.itemNum) + '|' + _impNormKey(it.variation)] || [];
  var d = String(it.dateAdded || '').trim();
  return hits.some(function (p) {
    var pd = String(p.dateAdded || '').trim();
    return !d || !pd || _impSameDay(d, pd);
  });
}
// The same day however it is written (2024-05-01, 5/1/2024, a sheet date).
function _impSameDay(a, b) {
  if (a === b) return true;
  var day = function (x) {
    try { if (typeof rrDateForSheet === 'function') x = String(rrDateForSheet(x)); } catch (e) {}
    x = String(x).trim();
    var iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(x);
    if (iso) return iso[1] + '-' + iso[2] + '-' + iso[3];
    var t = new Date(x);   // "5/1/2024" is read as a local date — compare the local calendar day
    if (isNaN(t.getTime())) return x;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
  };
  return day(a) === day(b);
}
// A yes/no cell the way the sheet holds it (Has Box's rule since v1509): a yes
// word → "Yes"; anything else kept as written.
function _impYesNo(v) {
  var s = String(v == null ? '' : v).trim();
  return /^(y|yes|true|x|1|✓)$/i.test(s) ? 'Yes' : s;   // only a whole yes-word; "Yes, except wheels" is kept as written
}
// A 1–10 condition number, or '' when the cell is not one.
function _impOneToTen(v) {
  var s = String(v == null ? '' : v).trim();
  if (!/^\d+(\.\d+)?$/.test(s)) return '';
  var n = parseFloat(s);
  return (n >= 1 && n <= 10) ? s : '';
}
// A type the app knows (the 26 buckets, type-groups.js) → its bucket; else ''.
function _impKnownType(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  try {
    var b = (typeof window.rrNormalizeTypeToBucket === 'function') ? window.rrNormalizeTypeToBucket(s) : '';
    var ok = (window.TYPE_BUCKETS || []).some(function (x) { return x.id === b; });
    return ok ? b : '';
  } catch (e) { return ''; }
}
// Purchased From: an export writes a saved contact as its NAME. When exactly
// one saved contact answers to that name it is linked back by its id; else the
// words are kept as typed (as every import always has).
function _impContactId(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  var low = s.toLowerCase(), hits = [];
  ((state && state.contactsData) || []).forEach(function (c) {
    if (!c || !c.id) return;
    var lab = '';
    try { lab = (typeof window._ctLabel === 'function') ? String(window._ctLabel(c.id) || '') : ''; } catch (e) { lab = ''; }
    if (String(c.id).toLowerCase() === low || (lab && lab.toLowerCase() === low) || (c.name && String(c.name).toLowerCase() === low)) hits.push(c.id);
  });
  return hits.length === 1 ? hits[0] : s;
}
// Every destination the write step below writes BY HAND (its own rule). Every
// other destination is carried as written by the loop in _impWrite.
var _IMP_WRITTEN_BY_HAND = { itemNum: 1, variation: 1, condition: 1, rawGrade: 1, yourDesc: 1, userEstWorth: 1, priceItem: 1,
  location: 1, gauge: 1, yearMade: 1, notes: 1, roadName: 1, roadNumber: 1, datePurchased: 1, purchasedFrom: 1,
  hasBox: 1, quantity: 1, photoFile: 1, manufacturer: 1, description: 1, itemType: 1 };
var _IMP_MONEY = { priceBox: 1, priceComplete: 1 };
var _IMP_YESNO = { allOriginal: 1, isError: 1, quickEntry: 1 };

function _impWritables() {
  var out = [];
  _imp.triage.matched.forEach(function (m) { out.push({ item: m.item, master: m.master, catalogNum: m.catalogNum || '' }); });
  _imp.triage.unmatched.forEach(function (u) { out.push({ item: u.item, master: null }); });
  if (_imp.fillMeaning === 'sold') out = out.filter(function (w) { return !_impIsHighlighted(w.item); });
  return out;
}
function _impWritablesFor(kind) {
  return _impWritables().filter(function (w) {
    return kind === 'sale' ? (_imp.fillMeaning === 'sale' && _impIsHighlighted(w.item)) : true;
  });
}

// ── Step: preview (real staged rows, variety picked) ────────────
function _impStepPreview() {
  var ws = _impWritables();
  var picks = [];
  function firstWhere(f) { for (var i = 0; i < ws.length; i++) if (f(ws[i]) && picks.indexOf(ws[i]) < 0) return ws[i]; return null; }
  var pMatched = firstWhere(function (w) { return w.master && !_impIsHighlighted(w.item); });
  var pRed = (_imp.fillMeaning === 'sale') ? firstWhere(function (w) { return _impIsHighlighted(w.item); }) : null;
  var pManual = firstWhere(function (w) { return !w.master && w.item.tabClass === 'trains'; });
  var pNonTrain = firstWhere(function (w) { return w.item.tabClass !== 'trains'; });
  var pGrade = firstWhere(function (w) { return w.master && w.item.rawGrade; });
  [pMatched, pRed, pGrade, pManual, pNonTrain].forEach(function (p) { if (p && picks.indexOf(p) < 0) picks.push(p); });
  while (picks.length < Math.min(5, ws.length)) { var extra = firstWhere(function () { return true; }); if (!extra) break; picks.push(extra); }

  var html = '<div class="imp-h">Preview — ' + picks.length + ' real examples from your sheet.</div>' +
    '<div class="imp-muted" style="margin-bottom:0.5rem">These are built from the exact rows the import will write. Spot something off? Go back and fix it — the preview updates.</div>';
  picks.forEach(function (w) { html += _impPreviewCard(w); });
  html += '<div class="imp-card" style="text-align:center"><strong>' + ws.length.toLocaleString() + '</strong> items ready to import.' +
    '<div class="imp-muted" style="margin-top:0.3rem">One tap removes the whole batch afterward if anything looks wrong.</div></div>';
  html += _impAlreadyOwnHtml(ws);   // 2026-11-30 (alreadyown)
  // Session 85: a photo-shaped column that was NOT mapped gets one honest
  // warning here — Brad's rule: photos cannot be imported automatically
  // later, so say it before the user commits to rows-only.
  var _pcand = _impUnmappedPhotoColumns();
  if (_pcand.length) {
    html += '<div class="imp-card" style="border-color:var(--accent2)"><b>⚠ Your sheet has a photo column that isn\u2019t mapped.</b> ' +
      '<span class="imp-muted">Column \u201c' + _impEsc(_pcand[0].header) + '\u201d looks like photo filenames (' + _pcand[0].count.toLocaleString() + ' rows). ' +
      'If you import without mapping it, those photos cannot be imported automatically later \u2014 you would remove this import and redo it. ' +
      'To include them: go back to the column screen and set that column to \u201cPhoto filename\u201d.</span></div>';
  }
  html += '<div class="imp-foot"><button class="imp-btn" onclick="_imp.step=\'triage\';_impRender()">← Back</button>' +
    '<button class="imp-btn primary" onclick="_impToPhotosOrWrite()">Import ' + ws.length.toLocaleString() + ' items</button></div>';
  _impBody().innerHTML = html;
}

// 2026-11-30 (alreadyown — [stated] Brad: "Any time we add something we
// should check"): before the import writes, say how many rows look like items
// already in the collection — by THE one rule (rrOwnedMatches, wizard-pdlookup.js:
// same catalog item, or same Road Name + Road Number). Told, never blocked —
// a second copy is often real. The owned copies are indexed ONCE for the batch.
function _impOwnCandOf(w) {
  var it = w.item || {}, m = w.master;
  var maker = it.manufacturer || '';
  if (m && typeof rrMakerOf === 'function') { try { maker = rrMakerOf({ row: m }) || maker; } catch (e) {} }
  return { itemNum: w.catalogNum || it.itemNum || '', maker: maker, era: m ? (m._era || '') : '',
           roadName: it.roadName || (m && m.roadName) || '', roadNumber: it.roadNumber || '' };
}
function _impAlreadyOwnHtml(ws) {
  if (typeof rrOwnedMatches !== 'function' || typeof rrOwnIndexBuild !== 'function' || !ws || !ws.length) return '';
  var D = (typeof RR_DUPLICATE !== 'undefined' && RR_DUPLICATE.own) || {};
  var idx = rrOwnIndexBuild(), hits = [];
  var track = (typeof RR_HOW_MANY !== 'undefined' && RR_HOW_MANY.bucket) || '';
  ws.forEach(function (w) {
    // track and switches: owning many is the point (the Duplicate Checker's rule too)
    if (track && typeof getTypeBucket === 'function') {
      try { if (getTypeBucket(w.master || { itemType: (w.item || {}).itemType || '' }) === track) return; } catch (e) {}
    }
    var r = rrOwnedMatches(_impOwnCandOf(w), { index: idx });
    if (r.matches.length) hits.push(w);
  });
  if (!hits.length) return '';
  var list = hits.slice(0, 8).map(function (w) {
    var it = w.item || {};
    var name = [it.itemNum, [it.roadName, it.roadNumber].filter(Boolean).join(' ')].filter(Boolean).join(' · ') || ('row ' + it.srcRow);
    return '<li>' + _impEsc(name) + ' <span class="imp-muted">(' + _impEsc(it.srcTab || '') + ', row ' + _impEsc(String(it.srcRow || '')) + ')</span></li>';
  }).join('');
  var more = hits.length > 8 ? '<div class="imp-muted">' + _impEsc(String(D.importMore || '').replace('{n}', (hits.length - 8).toLocaleString())) + '</div>' : '';
  return '<div class="imp-card rr-imp-own" style="border-color:var(--accent2)"><b>' +
    _impEsc(String(D.importLead || '').replace('{n}', hits.length.toLocaleString())) + '</b> ' +
    '<span class="imp-muted">' + _impEsc(D.importNote || '') + '</span>' +
    '<ul style="margin:0.4rem 0 0 1.1rem;padding:0;font-size:0.82rem">' + list + '</ul>' + more + '</div>';
}

function _impGradeFor(raw) {
  if (!raw) return '';
  for (var i = 0; i < _imp.gradeTable.length; i++) {
    if (_imp.gradeTable[i].raw === raw) return _imp.gradeTable[i].condition || '';
  }
  return '';
}

function _impPreviewCard(w) {
  var it = w.item, m = w.master;
  var cond = _impOneToTen(it.condition) || _impGradeFor(it.rawGrade);   // importroundtrip: as the write step decides it
  var html = '<div class="imp-card"><div><span class="imp-num">' + _impEsc(it.itemNum || '(no number)') + '</span>' +
    (m ? '<span class="imp-badge match">IN CATALOG</span>' : '<span class="imp-badge manual">MANUAL ENTRY</span>') +
    ((_imp.fillMeaning === 'sale' && _impIsHighlighted(it)) ? '<span class="imp-badge sale">FOR SALE</span>' : '') + '</div>';
  var desc = m ? (m.description || '') : (it.yourDesc || '');
  if (desc) html += '<div style="font-size:0.88rem;margin:0.25rem 0">' + _impEsc(String(desc).slice(0, 90)) + '</div>';
  if (m && it.yourDesc) html += '<div class="imp-muted">Your description: “' + _impEsc(String(it.yourDesc).slice(0, 70)) + '”</div>';
  if (!m) html += '<div class="imp-muted">Not found in our list — added as a manual entry, everything you wrote is kept.</div>';
  var bits = [];
  if (cond) bits.push('Condition ' + cond);
  if (it.rawGrade) bits.push('Your grade: ' + _impEsc(it.rawGrade));
  if (it.yearMade) bits.push('Year ' + _impEsc(it.yearMade));
  if (it.location) bits.push('📍 ' + _impEsc(it.location));
  if (it.priceItem) bits.push('Paid $' + _impEsc(rrImpCleanMoney(it.priceItem) || it.priceItem));
  if (it.userEstWorth) bits.push('Worth $' + _impEsc(rrImpCleanMoney(it.userEstWorth) || it.userEstWorth));
  if (bits.length) html += '<div class="imp-muted" style="margin-top:0.25rem">' + bits.join(' · ') + '</div>';
  html += '<div class="imp-muted" style="margin-top:0.25rem;font-size:0.7rem">from tab “' + _impEsc(it.srcTab) + '”, row ' + it.srcRow + '</div></div>';
  return html;
}

// v0.9.1508 (Session 81, found by Brad testing live): _impRender's step map
// NAMED this function but nothing ever defined it. Every property in an object
// literal is evaluated when the object is built, so opening Import threw
// "ReferenceError: _impStepWriting is not defined" BEFORE the entry screen was
// drawn — the window opened empty, 100% of the time, for everyone. The node
// suites never caught it because they cover the pure core, not the screens.
// The writing screen is painted by _impWrite (progress bar + counter) and
// re-rendering must not wipe it mid-write, so this is deliberately a no-op.

// ═══ Session 85: the PHOTOS step — photos travel WITH the import ═══
// Brad's spec, decided over Lyle's fullnumber.xlsx: map the photo column
// → this step asks for the folder → matching is case-insensitive EXACT
// filename → rows and photos land as ONE job under one batch id. Skip
// carries the warning; there is NO attach-later surface ("that can
// become a mess").

// Photo-shaped columns the user did NOT map (for the preview warning).
function _impUnmappedPhotoColumns() {
  var out = [];
  try {
    (_imp.tabs || []).forEach(function (t) {
      var cands = (typeof rrImpPhotoColumnCandidates === 'function')
        ? rrImpPhotoColumnCandidates(t, _imp.mappings[t.name] || {}) : [];
      cands.forEach(function (c) {
        if (!out.some(function (o) { return o.header === c.header; })) out.push(c);
      });
    });
  } catch (e) {}
  return out;
}

function _impPhotoMapped() {
  var yes = false;
  try {
    Object.keys(_imp.mappings || {}).forEach(function (tab) {
      var m = _imp.mappings[tab] || {};
      Object.keys(m).forEach(function (h) { if (m[h] === 'photoFile') yes = true; });
    });
  } catch (e) {}
  return yes;
}

// The preview's Import button lands here: photos step only when a photo
// column is mapped AND at least one row names a file. Otherwise straight
// to the write, exactly as before.
function _impToPhotosOrWrite() {
  var any = _impWritables().some(function (w) { return String(w.item.photoFile || '').trim(); });
  if (_impPhotoMapped() && any) { _imp.step = 'photos'; _impRender(); return; }
  _impWrite();
}

// Folder ingestion. Two doors, same index: drag-drop (recurses folders
// via webkitGetAsEntry) and a webkitdirectory picker. File objects live
// only while this page lives — a reload forgets them, which is why the
// import must not be left half-done (see lv_imp_active).
function _impPhotoFilesChosen(files) {
  _imp.photoFiles = files;
  var idx = rrImpPhotoIndex(files);
  var items = _impWritables().map(function (w) { return w.item; });
  _imp.photoMatch = rrImpPhotoMatch(items, idx);
  _impRender();
}

function _impPhotoPick(input) {
  var files = Array.prototype.slice.call(input.files || []);
  _impPhotoFilesChosen(files.map(function (f) { return { name: f.webkitRelativePath || f.name, file: f }; }));
}

async function _impPhotoDrop(ev) {
  ev.preventDefault();
  ev.stopPropagation();
  var out = [];
  async function walk(entry, prefix) {
    if (!entry) return;
    if (entry.isFile) {
      await new Promise(function (res) {
        entry.file(function (f) { out.push({ name: prefix + f.name, file: f }); res(); }, function () { res(); });
      });
    } else if (entry.isDirectory) {
      var reader = entry.createReader();
      // readEntries returns batches of ~100 — drain it.
      var batch;
      do {
        batch = await new Promise(function (res) { reader.readEntries(res, function () { res([]); }); });
        for (var i = 0; i < batch.length; i++) await walk(batch[i], prefix + entry.name + '/');
      } while (batch.length);
    }
  }
  var items = ev.dataTransfer && ev.dataTransfer.items;
  if (items && items.length && items[0].webkitGetAsEntry) {
    for (var i = 0; i < items.length; i++) {
      var e = items[i].webkitGetAsEntry && items[i].webkitGetAsEntry();
      if (e) await walk(e, '');
    }
  } else {
    var fl = (ev.dataTransfer && ev.dataTransfer.files) || [];
    for (var j = 0; j < fl.length; j++) out.push({ name: fl[j].name, file: fl[j] });
  }
  _impPhotoFilesChosen(out);
}

async function _impPhotoSkip() {
  if (!(await appConfirm('Import WITHOUT photos?\n\nPhotos cannot be imported automatically later. ' +
    'If you want them attached, you would remove this import and run it again with the folder handy.', { title: 'Import without photos', ok: 'Import without photos', cancel: 'Go back' }))) return;
  _imp.photoMatch = null;
  _imp.photoFiles = null;
  _impWrite();
}

function _impStepPhotos() {
  var named = _impWritables().filter(function (w) { return String(w.item.photoFile || '').trim(); }).length;
  var html = '<div class="imp-h">Your photos</div>' +
    '<div class="imp-muted">Your sheet names a photo file for ' + named.toLocaleString() +
    ' item' + (named === 1 ? '' : 's') + '. Drag the folder those photos live in below ' +
    '(subfolders are fine) and each one uploads to your own Google Drive and attaches to its item — all part of this one import.</div>';
  html += '<div id="imp-photo-drop" ondragover="event.preventDefault()" ondrop="_impPhotoDrop(event)" ' +
    'style="border:2px dashed var(--border);border-radius:10px;padding:2rem 1rem;text-align:center;margin:0.8rem 0;cursor:pointer" ' +
    'onclick="document.getElementById(\'imp-photo-input\').click()">' +
    '<div style="font-size:2rem">📁</div><div><b>Drag your photo folder here</b></div>' +
    '<div class="imp-muted">or click to choose the folder</div>' +
    '<input id="imp-photo-input" type="file" webkitdirectory multiple style="display:none" onchange="_impPhotoPick(this)"></div>';
  var m = _imp.photoMatch;
  if (m) {
    html += '<div class="imp-card"><b>' + m.matched.length.toLocaleString() + '</b> photo' + (m.matched.length === 1 ? '' : 's') +
      ' matched to items (' + m.uniqueFilesUsed.toLocaleString() + ' files).';
    if (m.missingNames.length) {
      html += '<br><b>' + m.missingNames.length.toLocaleString() + '</b> named in your sheet but not in that folder' +
        ' <span class="imp-muted">(' + _impEsc(m.missingNames.slice(0, 3).join(', ')) + (m.missingNames.length > 3 ? '…' : '') + ')</span> — those rows import without a photo.';
    }
    if (m.unclaimedNames.length) {
      html += '<br><span class="imp-muted">' + m.unclaimedNames.length.toLocaleString() + ' file' + (m.unclaimedNames.length === 1 ? '' : 's') +
        ' in the folder no row names — left alone.</span>';
    }
    if (m.matched.length) {
      var mins = Math.max(1, Math.round(m.uniqueFilesUsed * 1.5 / 60));
      html += '<br><span class="imp-muted">Uploading will take roughly ' + mins + ' minute' + (mins === 1 ? '' : 's') +
        '. Keep this tab open until it finishes.</span>';
    }
    html += '</div>';
  }
  html += '<div class="imp-foot"><button class="imp-btn" onclick="_imp.step=\'preview\';_impRender()">← Back</button>' +
    '<button class="imp-btn" onclick="_impPhotoSkip()">Skip — no photos</button>' +
    (m && m.matched.length
      ? '<button class="imp-btn primary" onclick="_impWrite()">Import items + ' + m.matched.length.toLocaleString() + ' photos</button>'
      : '') +
    '</div>';
  _impBody().innerHTML = html;
}

function _impStepWriting() { /* _impWrite owns this screen */ }

// ── What the import switches ON after it writes ─────────────────
// v0.9.1514 (Brad's spec: "import auto-enables toggles it maps into"): a
// column the import actually wrote turns itself on, so the data is visible
// everywhere at once. A custom slot also takes the sheet's own header as its
// name, so "Owner" is called Owner rather than "Custom column 1". Every
// switch is thrown through its own door: a user field through _ufToggle
// (v1863 — stamped for the account when it follows the account; Location
// Detail brings Track Storage Location on with it, v1865); and — v0.9.1866
// ([stated] Brad: "yes on import") — a mapped Location column turns Track
// Storage Location on the way the Preferences switch does (_prefSet +
// _onPrefChange), so new items are asked where they live. Returns what it
// turned on, for the tests and the live check.
function _impAutoEnableFields(mappings) {
  var out = { fields: [], location: false };
  var used = {};
  Object.keys(mappings || {}).forEach(function (tab) {
    var m = mappings[tab] || {};
    Object.keys(m).forEach(function (hdr) { if (m[hdr]) used[m[hdr]] = hdr; });
  });
  (window.RR_USER_FIELDS || []).forEach(function (f) {
    if (!used[f.key]) return;
    if (!f.pref) return;   // 2026-10-31: no switch to turn on (the Command IDs show on their own card)
    if (typeof _ufToggle === 'function') _ufToggle(f.key, true, { quiet: true });
    else rrPrefWrite(f.pref, 'true');
    out.fields.push(f.key);
    if (f.custom && !_impCustomNameOf(f.key)) {
      var _uh = String(used[f.key] || '');
      var h = String((typeof _imp !== 'undefined' && _imp && _imp.customNames && _imp.customNames[f.key]) || (typeof rrImpCustomHeadingName === 'function' ? rrImpCustomHeadingName(_uh) : _uh)).trim();   // importroundtrip: "Owner (Custom 3)" → Owner; typeof: a test may load this file alone
      if (h) rrFieldClaimCustom(f.key, h.charAt(0).toUpperCase() + h.slice(1), { auto: true });   // v0.9.1867: the ONE claim writer (v2018: auto — the sheet's own header)
    }
  });
  if (used.location && typeof _prefGet === 'function' && _prefGet('lv_location_enabled', 'false') !== 'true') {
    _prefSet('lv_location_enabled', 'true');
    if (typeof _onPrefChange === 'function') _onPrefChange('location', true);
    out.location = true;
  }
  return out;
}

// ── Step: WRITE (chunked, guarded, undoable) ────────────────────
async function _impWrite() {
  if (_impWriteDone) return;          // double-fire guard
  _impWriteDone = true;
  _imp.step = 'writing';
  var ws = _impWritables();
  _impBody().innerHTML = '<div class="imp-h">Importing ' + ws.length.toLocaleString() + ' items…</div>' +
    '<div class="imp-prog"><div id="imp-wbar" style="width:2%"></div></div>' +
    '<div class="imp-muted" id="imp-wmsg">Building rows…</div>';
  try {
    var batchId = _imp.batchId;
    var rows = [], forSale = [], invIds = [];
    // Session 85: photos ride the same job. Matched files by source row.
    var _impPmap = {}, photoJobs = [], photoIds = [], photoFails = [];
    ((_imp.photoMatch && _imp.photoMatch.matched) || []).forEach(function (e) {
      _impPmap[e.item.srcTab + '|' + e.item.srcRow] = (e.file && e.file.file) || e.file;
    });
    // The batch record exists BEFORE anything writes, so a half-finished
    // import (closed tab, network death) is still one-click removable from
    // Preferences. lv_imp_active is the tripwire the next open reads.
    _impRecordBatch(batchId, { status: 'writing', count: 0, photoIds: [] });
    try { localStorage.setItem('lv_imp_active', JSON.stringify({ id: batchId, when: Date.now() })); } catch (eA) {}
    // importroundtrip: the extra fields are written by their own loop below;
    // a sticker already on a copy in this collection is never given to another
    var _ufKeys = {};
    (window.RR_USER_FIELDS || []).forEach(function (f) { if (f && f.key) _ufKeys[f.key] = 1; });
    var _stickTaken = {}, _folderTaken = {};
    Object.values((state && state.personalData) || {}).forEach(function (p) {
      if (!p) return;
      if (String(p.stickerCode || '').trim()) _stickTaken[_impNormKey(p.stickerCode)] = 1;
      ['photoItem', 'photoBox'].forEach(function (f) { var l = String(p[f] || '').trim(); if (l) _folderTaken[l] = 1; });
    });
    _imp.stickerClash = []; _imp.photoFolderClash = [];
    ws.forEach(function (w) {
      var it = w.item, m = w.master;
      var invId = (typeof nextInventoryId === 'function') ? nextInventoryId() : ('IMP-' + Math.random().toString(36).slice(2, 10));
      invIds.push(invId);
      // 2026-11-29 (importroundtrip): a Condition 1–10 column is the number
      // itself; otherwise the grade step converts their own grade, as before.
      var cond = _impOneToTen(it.condition) || _impGradeFor(it.rawGrade);
      var isRed = _imp.fillMeaning === 'sale' && _impIsHighlighted(it);
      var repairNote = (_imp.fillMeaning === 'repair' && _impIsHighlighted(it)) ? 'Needs repair' : '';
      var isExportRow = !!it._link;   // importroundtrip: a row from a Rail Roster export
      var _typeLeft = '';             // review 2: their Item Type when it is not one of the 26 types
      // importroundtrip: a variation the catalog does not have for this item is
      // never written on a catalog copy — their words are kept in Notes.
      var _wantVar = String(it.variation || '').trim();
      var varNote = (m && _wantVar && _impNormKey(m.variation) !== _impNormKey(_wantVar)) ? RR_IMP_ROUND_TRIP.varNote.replace('{v}', _wantVar) : '';
      var fields = {
        // v0.9.1509: a 6-prefix match writes the CATALOG number (6-11169) —
        // Lionel's own convention for the same number, so every app feature
        // (links, grouping, market) works. Not a suffix strip; suffix rule intact.
        // importroundtrip: the variation is the matched row's own (a hand-
        // entered copy keeps the one in the file).
        itemNum: (w.catalogNum || it.itemNum || ''),
        variation: m ? String(m.variation == null ? '' : m.variation).trim() : _wantVar,
        condition: cond,
        userEstWorth: rrImpCleanMoney(it.userEstWorth),
        priceItem: rrImpCleanMoney(it.priceItem),
        location: it.location || '',
        gauge: it.gauge || '',
        yearMade: it.yearMade || '',
        notes: [it.notes || '', repairNote, varNote].filter(Boolean).join(' · '),
        roadName: it.roadName || '', roadNumber: it.roadNumber || '',
        datePurchased: it.datePurchased || '', purchasedFrom: _impContactId(it.purchasedFrom),
        // importroundtrip: an export row's Quick Entry is written as the file holds it
        quickEntry: isExportRow ? (String(it.quickEntry || '').trim() ? _impYesNo(it.quickEntry) : '') : 'No',
        inventoryId: invId, groupId: '',
        importBatch: batchId,
        yourGrade: it.rawGrade || '',
        yourDescription: it.yourDesc || '',
      };
      // importroundtrip: a type the app knows, from their Item Type column; an
      // export row's type exactly as it stored it (review 7)
      if (isExportRow) { if (String(it.itemType || '').trim()) fields.itemType = String(it.itemType).trim(); }
      else { var _kt = _impKnownType(it.itemType); if (_kt) fields.itemType = _kt; else _typeLeft = String(it.itemType || '').trim(); }
      if (m) {
        fields.era = m._era || '';
        if (typeof rrMasterKeyOf === 'function') fields.masterKey = rrMasterKeyOf(m);
        if (typeof rrMasterRowIdOf === 'function') fields.masterRowId = rrMasterRowIdOf(m);   // v0.9.1880
        // importroundtrip: an export row's own maker and description come back
        // exactly as stored (the catalog's stay in the catalog)
        if (isExportRow) { fields.manufacturer = it.manufacturer || ''; fields.description = it.description || ''; }
      } else {
        fields.era = 'Manual';
        // v0.9.1509: tab answer fills maker BLANKS only (their Brand cell wins).
        fields.manufacturer = isExportRow ? (it.manufacturer || '') : (it.manufacturer || _imp.tabMaker[it.srcTab] || '');   // importroundtrip: an export row's maker as stored
        // importroundtrip: an export row's description is its own column
        fields.description = isExportRow ? (it.description || '') : (it.yourDesc || '');
        // v0.9.1529: was `tabClass !== 'trains' && tabType` — which ignored an
        // answer given on the triage screen for a tab still classed as trains
        // (his Vehicles tab). If the user has named this tab's contents, that
        // name is used. This only ever runs for MANUAL rows; a catalog match
        // keeps the catalog's type.
        if (_imp.tabType[it.srcTab] && !isExportRow) {   // importroundtrip: never over an export row's own type
          fields.itemType = _imp.tabType[it.srcTab];
          // v0.9.1522: the narrower name rides along as Sub Type.
          var _ts = _imp.tabSubType[it.srcTab];
          if (_ts && String(_ts).trim() && !fields.subType) fields.subType = String(_ts).trim();
        }
      }
      // v0.9.1526: type read from their own words — only into a BLANK.
      // importroundtrip: never on an export row (its type is what it stored).
      if (!fields.itemType && !isExportRow) {
        var _tg = _impTypeGuessFor(it, m);
        if (_tg) fields.itemType = _tg;
      }
      if (it.yearMade) fields.yearMade = it.yearMade;
      // v0.9.1514 (Phase 2): user columns the mapping filled.
      // v0.9.1863: read off the ONE definition, so a new user field (Sub
      // Type) is written without anyone remembering this list.
      (window.RR_USER_FIELDS || []).forEach(function (f) {
        var k = f.key;
        if (!it[k]) return;
        // 2026-10-31: a whole-number field (the Command IDs) is cleaned the one
        // way (rrCmdIdNorm: "07" = "7"); a cell that is not a number is left out.
        if (f.digits && typeof rrCmdIdNorm === 'function') { var _n = rrCmdIdNorm(it[k], f); if (_n.ok && _n.v) fields[k] = _n.v; return; }
        fields[k] = String(it[k]).trim();
      });
      // review 2: an Item Type that is not one of the 26 is never dropped — it goes
      // to Sub Type when that is empty, else into Notes
      if (_typeLeft) {
        if (!String(fields.subType || '').trim()) fields.subType = _typeLeft;
        else fields.notes = [fields.notes, 'Type: ' + _typeLeft].filter(Boolean).join(' · ');
      }
      if (String(it.hasBox || '').trim()) {
        fields.hasBox = /^(y|yes|true|x|1|✓)/i.test(String(it.hasBox).trim()) ? 'Yes' : String(it.hasBox);
      }
      // 2026-11-29 (importroundtrip): EVERY other destination the mapping
      // filled (rrImpDestinationFields — every collection column but the named
      // not-imported ones) is written as the file holds it, so a column added
      // to the collection later is carried with nothing typed here. Money is
      // cleaned, a yes/no is written the sheet's way, a box condition is a
      // 1–10 number, and one sticker never means two items.
      rrImpDestinationFields({ custom: true, exportOnly: isExportRow }).forEach(function (k) {
        if (_IMP_WRITTEN_BY_HAND[k] || _ufKeys[k]) return;
        var v = String(it[k] == null ? '' : it[k]).trim();
        if (!v) return;
        if (_IMP_MONEY[k]) v = rrImpCleanMoney(v);
        else if (_IMP_YESNO[k]) v = _impYesNo(v);
        else if (k === 'boxCond') {
          var bc = _impOneToTen(v) || rrImpGuessCondition(v);
          if (!bc) { fields.notes = [fields.notes, 'Box condition: ' + v].filter(Boolean).join(' · '); return; }
          v = bc;
        } else if (k === 'photoItem' || k === 'photoBox') {
          // review 5: a Drive photo folder another copy here already uses is never
          // shared (adding or selling one copy would move the other's pictures)
          var fk = String(v).trim();
          if (_folderTaken[fk]) { _imp.photoFolderClash.push({ link: fk, itemNum: fields.itemNum }); return; }
          _folderTaken[fk] = 1;
        } else if (k === 'stickerCode') {
          var sk = _impNormKey(v);
          if (_stickTaken[sk]) { _imp.stickerClash.push({ code: v, itemNum: fields.itemNum }); return; }
          _stickTaken[sk] = 1;
        }
        if (v !== '') fields[k] = v;
      });
      rows.push(buildPersonalRow(fields));
      // Session 85: this row's matched photo becomes an upload job. Each
      // COPY uploads its own file (the per-copy Drive folder model), so two
      // rows sharing a filename mean two uploads of the same picture.
      if (_impPmap && _impPmap[it.srcTab + '|' + it.srcRow]) {
        photoJobs.push({ rowIdx: rows.length - 1, file: _impPmap[it.srcTab + '|' + it.srcRow],
                         invId: invId, itemNum: fields.itemNum });
      }
      if (isRed) {
        var key = it.srcTab + '|' + it.srcRow;
        var ask = (_imp.priceWhen === 'now') ? rrImpCleanMoney(_imp.itemPrices[key] || '') : '';
        forSale.push([
          it.itemNum || '', '', cond, ask, rrToday(),
          (it.yourDesc || '').slice(0, 120), rrImpCleanMoney(it.priceItem),
          rrImpCleanMoney(it.userEstWorth), invId,
          m ? '' : (it.manufacturer || ''),
        ]);
      }
    });

    // Chunked appends — each chunk is ONE atomic server-side append.
    var CHUNK = 100, done = 0, photosDone = 0;
    var _plIdx = -1;
    // 2026-11-29 (importroundtrip, [stated] Brad "Yes, include it"): the column is
    // Item Photo Link (photoItem). Since v0.9.1575 this looked for 'photoLink',
    // which no column is called — every imported photo uploaded to Drive and its
    // item never got the link. The upload returns the copy's folder link, which
    // is what Item Photo Link holds on every save.
    (PERSONAL_SCHEMA || []).forEach(function (c, ci) { if (c.field === 'photoItem') _plIdx = ci; });
    var _units = rows.length + photoJobs.length;
    for (var i = 0; i < rows.length; i += CHUNK) {
      // Session 85: this chunk's photos upload FIRST, so the appended rows
      // already carry their Drive links — one atomic job, no second pass.
      var _jobs = photoJobs.filter(function (j) { return j.rowIdx >= i && j.rowIdx < i + CHUNK; });
      for (var jn = 0; jn < _jobs.length; jn++) {
        var job = _jobs[jn], link = '';
        for (var attempt = 0; attempt < 2 && !link; attempt++) {
          try {
            link = await driveUploadItemPhoto(job.file, job.itemNum, 'RSV', job.invId, null,
              function (up) { if (up && up.id) photoIds.push(up.id); });
          } catch (ePh) {
            if (attempt === 1) { photoFails.push(job.file && job.file.name || job.itemNum); console.warn('[Import] photo failed:', job.itemNum, ePh && ePh.message); }
          }
        }
        if (link && _plIdx >= 0) rows[job.rowIdx][_plIdx] = link;
        photosDone++;
        var elp = document.getElementById('imp-wbar');
        if (elp) elp.style.width = Math.round(((done + photosDone) / _units) * 90) + '%';
        var msgp = document.getElementById('imp-wmsg');
        if (msgp) msgp.textContent = photosDone.toLocaleString() + ' of ' + photoJobs.length.toLocaleString() + ' photos up, ' + done.toLocaleString() + ' of ' + rows.length.toLocaleString() + ' rows written…';
      }
      var chunk = rows.slice(i, i + CHUNK);
      await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', chunk);
      done += chunk.length;
      _impRecordBatch(batchId, { status: 'writing', count: done, photoIds: photoIds });
      var el = document.getElementById('imp-wbar');
      if (el) el.style.width = Math.round(((done + photosDone) / _units) * 90) + '%';
      var msg = document.getElementById('imp-wmsg');
      if (msg) msg.textContent = done.toLocaleString() + ' of ' + rows.length.toLocaleString() + ' written…';
    }
    for (var f = 0; f < forSale.length; f += CHUNK) {
      await sheetsAppend(state.personalSheetId, 'For Sale!A:J', forSale.slice(f, f + CHUNK));
    }

    // v0.9.1514: a column the import actually WROTE turns itself on, so the
    // data is visible everywhere immediately (Brad's spec: "import auto-enables
    // toggles it maps into"). v0.9.1866: the rule is its own function below
    // (_impAutoEnableFields) so it can be tested for real, and it now turns
    // Track Storage Location on for a mapped Location column too.
    try { _impAutoEnableFields(_imp.mappings); } catch (eEnable) {}

    // Batch record — undo + Phase 2 (stored answers) live here. Created
    // before the write (Session 85); this finalises it.
    _impRecordBatch(batchId, {
      status: 'done', count: rows.length, forSale: forSale.length,
      answers: _imp.answers, skippedAmbiguous: _imp.triage.ambiguous.length,
      photoIds: photoIds, photos: photoIds.length, photoFails: photoFails.length,
    });
    try { localStorage.removeItem('lv_imp_active'); } catch (eA2) {}
    _imp.writtenPhotos = photoIds.length;
    _imp.failedPhotos = photoFails.length;

    var bar = document.getElementById('imp-wbar');
    if (bar) bar.style.width = '100%';
    _imp.written = rows.length;
    _imp.writtenForSale = forSale.length;
    _imp.step = 'done';
    _impRender();
    try { if (typeof forceRefreshData === 'function') forceRefreshData(); } catch (e) {}
  } catch (e) {
    console.error('[Import] write failed:', e);
    _impWriteDone = false;   // allow retry — appends are atomic per chunk
    _imp.step = 'preview';
    _impRender();
    console.error('[Import] stopped partway:', e);   // v0.9.1813: the detail lives here, not in the toast
    showToast('The import stopped partway \u2014 the items already written can be removed with Undo in Preferences, then try again.', 6000, true);
  }
}

function _impStepDone() {
  _impBody().innerHTML =
    '<div class="imp-h">✓ Imported ' + _imp.written.toLocaleString() + ' items.</div>' +
    (_imp.writtenPhotos ? '<div class="imp-card">📷 ' + _imp.writtenPhotos.toLocaleString() +
      ' photo' + (_imp.writtenPhotos === 1 ? '' : 's') + ' uploaded to your Drive and attached.' +
      (_imp.failedPhotos ? ' <span class="imp-muted">' + _imp.failedPhotos.toLocaleString() +
        ' failed to upload — those items imported without a photo.</span>' : '') + '</div>' : '') +
    (_imp.writtenForSale ? '<div class="imp-card"><span class="imp-badge sale">FOR SALE</span> ' + _imp.writtenForSale.toLocaleString() +
      ' of them are on your For Sale list' + (_imp.priceWhen === 'later' ? ' waiting for asking prices' : '') + '.</div>' : '') +
    (_imp.nearMissResolved && _imp.nearMissResolved.fixed
      ? '<div class="imp-muted">' + _imp.nearMissResolved.fixed.toLocaleString() +
        ' items were linked to a catalog number you confirmed.</div>' : '') +
    (_imp.ambigResolved && (_imp.ambigResolved.picked || _imp.ambigResolved.kept)
      ? '<div class="imp-muted">Of the items whose number exists in more than one era, ' +
        _imp.ambigResolved.picked.toLocaleString() + ' took the catalog entry you picked and ' +
        _imp.ambigResolved.kept.toLocaleString() + ' kept your own wording.</div>' : '') +
    // importroundtrip: what was not added again, and stickers left off — never silent
    ((_imp.alreadyHere || []).length ? '<div class="imp-muted" id="imp-done-already">' + _impEsc((_imp.alreadyHere.length === 1 ? RR_IMP_ROUND_TRIP.alreadyHereOne : RR_IMP_ROUND_TRIP.alreadyHere.replace('{n}', _imp.alreadyHere.length.toLocaleString()))) + '</div>' : '') +
    ((_imp.photoFolderClash || []).length ? '<div class="imp-muted" id="imp-done-folder">' + _impEsc(RR_IMP_ROUND_TRIP.folderClash.replace('{n}', _imp.photoFolderClash.length.toLocaleString())) + '</div>' : '') +
    ((_imp.stickerClash || []).length ? '<div class="imp-muted" id="imp-done-sticker">' + _impEsc(RR_IMP_ROUND_TRIP.stickerClash.replace('{n}', _imp.stickerClash.length.toLocaleString())) + '</div>' : '') +
    '<div class="imp-card"><strong>Changed your mind?</strong><div class="imp-muted">One tap removes everything this import added — nothing else is touched.</div>' +
    '<button class="imp-btn" style="margin-top:0.4rem" onclick="rrImportUndo(\'' + _imp.batchId + '\',this)">Remove this import</button></div>' +
    '<div class="imp-foot"><span></span><button class="imp-btn primary" onclick="rrImportClose();if(typeof showPage===\'function\')showPage(\'browse\')">Done — see my collection</button></div>';
}

// ── Batch undo ──────────────────────────────────────────────────
// Re-reads the sheet (never trusts remembered row numbers), finds every
// row whose Import Batch column says batchId, deletes them in ONE
// batchUpdate per tab (descending ranges), then refreshes.
async function rrImportUndo(batchId, btn) {
  if (!batchId) return;
  if (btn) { btn.disabled = true; btn.textContent = 'Removing…'; }
  try {
    var removed = 0;
    removed += await _impDeleteBatchRows(PERSONAL_TAB, batchId, null);
    // For Sale rows: matched by inventoryId prefix? No — by reading the
    // collection batch we already removed; For Sale carries inventoryId in
    // col I. Read those ids from the batch record is not enough after a
    // partial failure, so: delete For Sale rows whose inventoryId no longer
    // exists in the collection AND was created by this batch — we stored
    // nothing per-row, so instead match on the batch's time window? Simpler
    // and honest: we delete For Sale rows whose inventoryId is gone from the
    // collection after the main delete.
    removed += await _impDeleteOrphanForSale();
    // Session 85: the batch journaled every uploaded photo id — undo
    // removes BOTH (Brad: rows and photos are one job). Trash, not hard
    // delete, so ~30 days of second thoughts remain.
    var trashedPhotos = 0;
    try {
      var _bts = JSON.parse(_prefGet(_IMP_BATCH_PREF, '[]'));
      var _rec = null;
      for (var _bi = 0; _bi < _bts.length; _bi++) if (_bts[_bi].id === batchId) _rec = _bts[_bi];
      var _pids = (_rec && _rec.photoIds) || [];
      for (var _pi = 0; _pi < _pids.length; _pi++) {
        try {
          if (typeof driveRequest === 'function') {
            await driveRequest('PATCH', '/files/' + _pids[_pi] + '?fields=id', { trashed: true });
            trashedPhotos++;
          }
        } catch (eT) { console.warn('[Import] photo trash failed:', _pids[_pi], eT && eT.message); }
      }
    } catch (eTr) {}
    try { localStorage.removeItem('lv_imp_active'); } catch (eAc) {}
    showToast('✓ Removed ' + removed.toLocaleString() + ' imported rows' +
      (trashedPhotos ? ' and ' + trashedPhotos.toLocaleString() + ' photos' : ''), 4000);
    try {
      var batches = JSON.parse(_prefGet(_IMP_BATCH_PREF, '[]'));
      _prefSet(_IMP_BATCH_PREF, JSON.stringify(batches.filter(function (b) { return b.id !== batchId; })));
    } catch (e) {}
    try { if (typeof forceRefreshData === 'function') forceRefreshData(); } catch (e) {}
    if (btn) btn.textContent = 'Removed';
  } catch (e) {
    console.error('[Import] undo failed:', e);
    if (btn) { btn.disabled = false; btn.textContent = 'Remove this import'; }
    showToast('Could not remove the import \u2014 please try again.', 5000, true);
  }
}

function _impColLetter(n) {   // 1-based → A, B, … AA…
  var s = '';
  while (n > 0) { var r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

async function _impDeleteBatchRows(tabName, batchId) {
  var idx = -1;
  (PERSONAL_SCHEMA || []).forEach(function (c, i) { if (c.field === 'importBatch') idx = i; });
  if (idx < 0) return 0;
  var col = _impColLetter(idx + 1);
  var res = await sheetsGet(state.personalSheetId, "'" + tabName + "'!" + col + ':' + col);
  var vals = (res && res.values) || [];
  var rowNums = [];
  for (var r = 0; r < vals.length; r++) {
    if (vals[r] && String(vals[r][0]) === batchId) rowNums.push(r + 1);
  }
  if (!rowNums.length) return 0;
  await _impBatchDeleteRows(tabName, rowNums);
  return rowNums.length;
}

async function _impDeleteOrphanForSale() {
  // For Sale col I = inventoryId. Remove rows whose id starts with our
  // inventory prefix but no longer exists in the collection.
  var live = {};
  var invIdx = -1;
  (PERSONAL_SCHEMA || []).forEach(function (c, i) { if (c.field === 'inventoryId') invIdx = i; });
  if (invIdx < 0) return 0;
  var colInv = _impColLetter(invIdx + 1);
  var colRes = await sheetsGet(state.personalSheetId, "'" + PERSONAL_TAB + "'!" + colInv + ':' + colInv);
  ((colRes && colRes.values) || []).forEach(function (v) { if (v && v[0]) live[String(v[0])] = 1; });
  var fsRes = await sheetsGet(state.personalSheetId, "'For Sale'!I:I");
  var fsVals = (fsRes && fsRes.values) || [];
  var rowNums = [];
  for (var r = 2; r < fsVals.length; r++) {   // skip title+header rows
    var id = fsVals[r] && String(fsVals[r][0] || '');
    if (id && !live[id]) rowNums.push(r + 1);
  }
  if (!rowNums.length) return 0;
  await _impBatchDeleteRows('For Sale', rowNums);
  return rowNums.length;
}

// ONE batchUpdate, ranges merged and DESCENDING so nothing shifts under us.
async function _impBatchDeleteRows(tabName, rowNums) {
  // ── v0.9.1762 ──────────────────────────────────────────────────────────
  // This is the biggest removal the app can make — an import undo can take
  // hundreds of the user's rows in one request — and it went straight to
  // deleteDimension, around sheetsDeleteRow and therefore around the
  // "Deleted Rows" archive. Found by this release's own sweep rather than by
  // somebody losing an import they wanted back. Copy first, and if the copy
  // cannot be made, remove nothing: the caller already catches this and tells
  // the user the import was not removed.
  if (typeof rrArchiveRowsBeforeRemoval === 'function'
      && !(await rrArchiveRowsBeforeRemoval(state.personalSheetId, tabName, rowNums, 'import undone'))) {
    throw new Error('nothing was removed \u2014 a copy of those rows could not be saved first');
  }
  try { window._rrDataRev = (window._rrDataRev || 0) + 1; } catch (e) {}
  try { if (typeof rrOutboxRowsMoved === 'function') rrOutboxRowsMoved(); } catch (e) {}
  var metaRes = await _withTokenRetry(function () { return fetch(
    'https://sheets.googleapis.com/v4/spreadsheets/' + state.personalSheetId + '?fields=sheets.properties',
    { headers: { Authorization: 'Bearer ' + accessToken } }
  ); });
  var meta = await metaRes.json();
  var sheet = (meta.sheets || []).find(function (s) { return s.properties.title === tabName; });
  if (!sheet) throw new Error('Tab not found: ' + tabName);
  var sheetId = sheet.properties.sheetId;
  var sorted = rowNums.slice().sort(function (a, b) { return b - a; });
  // Merge consecutive rows into ranges (still descending).
  var ranges = [];
  sorted.forEach(function (n) {
    var last = ranges[ranges.length - 1];
    if (last && last.startIndex === n) last.startIndex = n - 1;
    else ranges.push({ startIndex: n - 1, endIndex: n });
  });
  var requests = ranges.map(function (rg) {
    return { deleteDimension: { range: { sheetId: sheetId, dimension: 'ROWS', startIndex: rg.startIndex, endIndex: rg.endIndex } } };
  });
  // Sheets caps a batchUpdate comfortably in the thousands; chunk at 500.
  for (var i = 0; i < requests.length; i += 500) {
    await _withTokenRetry(function () { return fetch(
      'https://sheets.googleapis.com/v4/spreadsheets/' + state.personalSheetId + ':batchUpdate',
      { method: 'POST',
        headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests: requests.slice(i, i + 500) }) }
    ); });
  }
}

// Preferences hook: list recent batches so undo is reachable later.
// v0.9.1537 (Brad, after importing the same sheet twice and finding 6,740
// items): this listed ONLY the most recent import, so an earlier batch was
// unreachable — you could remove it solely by removing the newer one first,
// and if you removed them out of order you were stuck with rows you could not
// get rid of from the UI. Every batch is listed now, newest first, each with
// what it brought and when.
function rrImportRecentBatchesHtml() {
  var batches = [];
  try { batches = JSON.parse(_prefGet(_IMP_BATCH_PREF, '[]')); } catch (e) {}
  if (!batches.length) return '';
  var list = batches.slice().reverse();      // newest first
  var fmt = function (iso) {
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return String(iso).slice(0, 10);
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' +
             d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    } catch (e) { return String(iso).slice(0, 10); }
  };
  var out = '';
  list.forEach(function (b, i) {
    var when = fmt(b.when);
    var bits = [b.count.toLocaleString() + ' items'];
    if (b.forSale) bits.push(b.forSale.toLocaleString() + ' for sale');
    out += '<div class="pref-row"><div class="pref-row-label"><strong>' +
      (i === 0 ? 'Last import' : 'Earlier import') + '</strong>' +
      '<span>' + bits.join(' \u00b7 ') + ' \u2014 ' + when + '</span></div>' +
      '<button class="pref-btn danger" onclick="rrImportUndo(\'' + b.id + '\',this)">Remove it</button></div>';
  });
  if (list.length > 1) {
    out += '<div class="pref-row"><div class="pref-row-label">' +
      '<span>Removing an import takes out only the rows it added \u2014 anything you have edited ' +
      'since stays exactly as it is, and the other imports are untouched.</span></div></div>';
  }
  return out;
}

if (typeof window !== 'undefined') {
  window.rrImportOpen = rrImportOpen;
  window.rrImportClose = rrImportClose;
  window.rrImportUndo = rrImportUndo;
  window.rrImportRecentBatchesHtml = rrImportRecentBatchesHtml;
}
