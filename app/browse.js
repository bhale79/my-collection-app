// v0.9.1195 (Brad's abacus): a DOM id must NEVER be built from raw user text.
// Hand-typed item "numbers" are titles — '"Add Up Your 1966 Lionel Profits" —
// Lionel Dealer Promo Abacus' — and the embedded double quote TERMINATED the
// id attribute, so the element's real id became "thumb-", the
// getElementById lookup missed, and the thumbnail silently never loaded.
// 6 of his 168 items have such characters; ALL 6 have photos. The phone path
// (coll-thumb-, ~3503) has sanitized since v0.9.1025; the desktop path never
// did — same idea written twice, hardened once. ONE builder now, used by
// every emit and every lookup, so the two sides cannot disagree again.
function _rrRowDomKey(item) {
  // v0.9.1203 (Brad's 8359s): TWO COPIES of one item are two rows sharing the
  // same number+variation — without the copy suffix they got IDENTICAL DOM
  // ids, getElementById always answered with the first, and the second copy's
  // thumbnail could never fill. The copy's inventoryId (stable, unique) keeps
  // every rendered row addressable.
  // v0.9.1797 (Brad: "the two 6457 shows pictures but not in the thumbnail"):
  // a PERSONAL-ONLY row is its own pd — it carries inventoryId directly and
  // has no _copyPd — so three copies of an off-catalog item still shared ONE
  // id and only the first could ever fill. Same rule, the other lane.
  var _inv = (item && item._copyPd && item._copyPd.inventoryId)
    || (item && item._personalOnly && item.inventoryId) || '';
  var _cp = _inv ? '-c' + String(_inv).replace(/[^A-Za-z0-9_-]/g, '_') : '';
  return (String(item && item.itemNum || '') + '-' + String(item && item.variation || ''))
    .replace(/[^A-Za-z0-9_-]/g, '_') + _cp;   // underscore, not strip: "53 x" and "53x" stay distinct
}

// 2026-11-26 (menardscars): "car 6302" on a My Collection row — ONLY when the
// row is one of several copies drawn for one catalog row (_copyPd, set by
// _expandCopies), the copy carries its own Road Number, and the catalog row is
// a listed maker's car (rrHowManyCarRow, wizard-save.js; RR_HOW_MANY.carMakers).
// Every other row is unchanged. '' = nothing to show.
function rrCopyCarLabel(item, pd) {
  try {
    if (!item || !item._copyPd || !pd) return '';
    var n = String(pd.roadNumber == null ? '' : pd.roadNumber).trim().replace(/^#\s*/, '');
    if (!n || typeof rrHowManyCarRow !== 'function' || typeof RR_HOW_MANY === 'undefined') return '';
    if (!rrHowManyCarRow(item._origItem || item)) return '';
    return String(RR_HOW_MANY.cardWord || 'car') + ' ' + n;
  } catch (e) { return ''; }
}
if (typeof window !== 'undefined') window.rrCopyCarLabel = rrCopyCarLabel;

// v0.9.1203 (Brad: "some say o and some say o gauge. they should all say O
// gauge"): the scale line under the maker badge is fed by THREE sources —
// the saved row's gauge, the master row's gauge, and the era default — and
// they spell O differently ('O' vs 'O Gauge'). Master data is inconsistent
// across tabs and always will be a little; ONE label reader at display time
// makes every source render the same. Only the O family is canonicalized;
// anything else passes through as written.
function rrGaugeLabel(s) {
  var t = String(s == null ? '' : s).trim();
  if (!t) return '';
  var k = t.toUpperCase().replace(/[\s.‑-]/g, '');
  if (k === 'O' || k === 'OGAUGE' || k === 'OSCALE') return 'O Gauge';
  if (k === 'O27' || k === 'O27GAUGE') return 'O-27';
  return t;
}
if (typeof window !== 'undefined') window.rrGaugeLabel = rrGaugeLabel;

// v0.9.1201 (structural audit #4): _rrRowDomKey's sibling for the OTHER place
// raw item text was being spliced — inline onclick strings. A hand-typed
// "number" like '"Add Up Your 1966 Lionel Profits" — …' carries quotes; the
// double quote ended the HTML attribute and the single quote ended the JS
// string, so the camera icon and Quick Entry buttons on exactly the odd-named
// items silently did nothing. One escaper for every interpolation: backslash
// and single-quote escaped for the JS string, double quote entity-encoded for
// the surrounding attribute (the browser decodes it back before the JS runs).
function _rrAttrArg(s) {
  return String(s == null ? '' : s)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

// ── Era-aware browse tab visibility ──
// Session 159 Phase 2d: when the cache has no inventoryId to disambiguate
// duplicates, badge only the FIRST owned copy (lowest sheet row). Matches the
// historical "first match wins" behavior so only one copy lights up.
function _isFirstOwnedCopyByRow(itemNum, variation, pdRow) {
  if (!state.personalData) return false;
  var lowest = null;
  var v = variation || '';
  Object.values(state.personalData).forEach(function(p) {
    if (!p || !p.owned) return;
    if (p.itemNum !== itemNum) return;
    if (!rrSameVar(p.variation, v)) return;   // v0.9.1204: one comparison rule
    if (lowest === null || (p.row && p.row < lowest)) lowest = p.row;
  });
  return lowest !== null && pdRow === lowest;
}

// v0.9.1710 (press audit, finding D — the guarded no-op class): this was
// _updateBrowseTabsForEra, and all but its last three lines showed, hid,
// relabelled and highlighted the old browse tab strip (#btab-items,
// #btab-sets, …). That strip is gone: nothing in the app creates a single
// btab- element, so every one of those lookups came back null and every
// line was skipped by its own `if`. Harmless, invisible, and run on every
// era switch and every browse render — the trap the next reader falls into.
// What is left is the one thing that was doing work, under its real name.
function _refreshBrowseHeadersForEra() {
  // Refresh table headers for the current era (Atlas vs Lionel layouts differ)
  if (typeof _refreshBrowseHeaders === 'function' && !state.filters.owned) {
    _refreshBrowseHeaders();
  }
}


// Phase 5 Step 3a follow-up: manufacturer badge for the first column of each
// master-browse row. Uses _manufacturerOfItem (from app.js, Session 137) +
// WHAT_I_COLLECT.MANUFACTURERS color/label. Returns a full <td>...</td>.
// v0.9.815: scroll helpers for the My Collection section jump bar. The table
// scrolls inside .browse-table-wrap and the thead is sticky, so offset past it.
window._collJumpTo = function(id) {
  var el = document.getElementById(id);
  var wrap = document.querySelector('.browse-table-wrap');
  if (!el || !wrap) return;
  var top = el.offsetTop - 44;
  wrap.scrollTo({ top: top < 0 ? 0 : top, behavior: 'smooth' });
};
window._collJumpTop = function() {
  var wrap = document.querySelector('.browse-table-wrap');
  if (wrap) wrap.scrollTo({ top: 0, behavior: 'smooth' });
};
// ── v0.9.1878 (Brad: "paper filter doesn't show paper items. audit all filters
// to make sure they do.") — THE SHOW ROW FOLLOWS WHAT YOU ASK FOR ──────────
// Measured in a real browser: the Show row (Trains / Catalogs / Paper Items /
// All) was a gate in FRONT of every other filter and it starts on Trains, so
// Type → Paper, Type → Paper Items, Type → Catalogs (all) and a search for a
// paper item all came back empty on a desktop while Trains was lit — the rows
// were thrown out before the Type or the search ever saw them (the phone has
// no Show row, so the same pick worked there). The Show chips and the Type
// pill are two handles on ONE list, so the lit chip is now DERIVED, in one
// place, from the chip the user chose and the Type the user picked:
//   * no Type: the chip as chosen (Trains by default);
//   * All chosen: All — it hides nothing, so nothing moves;
//   * a Type picked: the section that Type lives in — a section option
//     ("📄 Paper Items") lights its section, a train bucket lights Trains, the
//     catalog's Paper / Box / Misc bucket spans sections and lights All.
// Clear the Type pill and the row is back where it was, because nothing was
// written. A chip click clears the Type pill only when that chip would hide
// what the pill names (Paper Items clears "Boxcar"; Trains and All keep it).
// A search is the one WRITTEN move: typing takes the chip to All so the search
// covers every section, clearing it puts the chip back, and a chip clicked
// meanwhile is where you stay (rrCollSearchSection).
// The picker's numbers are made the same way — each Type option is counted
// where picking it would take the row (the count request in _rrBrowseCore).
var _RR_SET_BUCKET = 'Set';       // 2026-11-22 (mysetsfilter): the catalog's Set bucket (type-groups.js) — left off My Collection's Type list; "Sets (n)" stands for it
var _RR_PAPER_BUCKET = 'Paper';   // the short label of the catalog's 'Paper / Box / Misc' bucket (type-groups.js)
var _RR_IS_CHIP = { label: '\ud83d\udccb Instruction Sheets', color: '#16a085' };   // the one place the sheets' chip is spelled and coloured
// Where a Type-filter value lives: a section id, 'trains', 'all' (spans
// sections), or '' for no Type.
function _rrTypeHome(tv) {
  var t = String(tv == null ? '' : tv).trim();
  if (!t) return '';
  var tl = t.toLowerCase();
  var tabs = (typeof EPHEMERA_TABS !== 'undefined') ? EPHEMERA_TABS : [];
  for (var i = 0; i < tabs.length; i++) if (String(tabs[i].single).toLowerCase() === tl) return tabs[i].id;   // a section option
  if (tl === 'instruction sheet') return 'is';
  try {
    var ut = (state.userDefinedTabs || []).filter(function (x) { return String(x.label || '').toLowerCase() === tl; })[0];
    if (ut) return ut.id;
    if (Object.values((state.ephemeraData || {}).catalogs || {}).some(function (it) { return String(it.catType || '').toLowerCase() === tl; })) return 'catalogs';
  } catch (e) {}
  if (t === _RR_PAPER_BUCKET) return 'all';   // paper, catalogs, boxes, magazines… — every section
  return 'trains';                            // every other bucket, and a user's own type word
}
// The lit Show chip = the section the list is drawn from. `sec` is the chip
// the user chose (state._collSection), `tv` the Type filter in force.
function rrCollShowSection(sec, tv) {
  var chosen = sec || 'trains';
  if (chosen === 'all') return 'all';
  return _rrTypeHome(tv) || chosen;
}
// A search in My Collection covers every section: the chip goes to All when a
// search begins and comes back when it is cleared. Called with the search
// text before and after each change (onPageSearch, app.js).
function rrCollSearchSection(prevQ, nextQ) {
  var had = !!String(prevQ || '').trim(), has = !!String(nextQ || '').trim();
  if (!had && has) { state._collSecBeforeSearch = state._collSection || 'trains'; state._collSection = 'all'; }
  else if (had && !has) { if (state._collSecBeforeSearch) state._collSection = state._collSecBeforeSearch; state._collSecBeforeSearch = null; }
}
// The instruction sheets (state.isData) the list draws for a Type filter `tf`
// and a search `sq` (both lower-case): every sheet with no Type or the
// Instruction Sheets option; otherwise only a sheet whose number or linked
// item carries the Type's text. Used by the drawing step AND the count request.
function _rrIsRowsShown(tf, sq) {
  tf = String(tf || '').toLowerCase(); sq = String(sq || '').toLowerCase();
  return Object.values(state.isData || {}).filter(function (it) {
    if (!it) return false;
    if (sq && (String(it.sheetNum || '') + ' ' + String(it.linkedItem || '') + ' ' + String(it.year || '') + ' ' + String(it.notes || '')).toLowerCase().indexOf(sq) < 0) return false;
    if (tf && tf !== 'instruction sheet') {
      if (String(it.linkedItem || '').toLowerCase().indexOf(tf) < 0 && String(it.sheetNum || '').toLowerCase().indexOf(tf) < 0) return false;
    }
    return true;
  });
}
if (typeof window !== 'undefined') { window._rrTypeHome = _rrTypeHome; window.rrCollShowSection = rrCollShowSection; window.rrCollSearchSection = rrCollSearchSection; window._rrIsRowsShown = _rrIsRowsShown; }
// v0.9.985 (Brad): the Jump To bar is now a section FILTER — "Trains" shows
// only train rows, "Catalogs" only catalogs, and so on ('all' = combined view).
window._collSectionSet = function(key) {
  // v0.9.2005: the Service Manual chip opens its own list, not a filter of this one.
  if (typeof RR_SERVICE_MANUAL !== 'undefined' && key === RR_SERVICE_MANUAL.BROWSE_TAB && typeof rrSmOpenMine === 'function') { rrSmOpenMine(); return; }
  state._collSection = key;
  state._collSecBeforeSearch = null;   // v0.9.1878: a chip clicked during a search is where you stay
  // v0.9.1878: a chip that would hide what the Type pill names clears the pill
  // (Paper Items clears "Boxcar"); a chip that can show it keeps it (Trains, All).
  try {
    var _tvNow = state.filters.type || '';
    if (_tvNow && key !== 'all' && _rrTypeHome(_tvNow) !== key) {
      state.filters.type = '';
      var _selT = document.getElementById('filter-type'); if (_selT) _selT.value = '';
      if (typeof _renderHierarchyChips === 'function') _renderHierarchyChips();
    }
  } catch (eT) {}
  state.currentPage = 1;
  var wrap = document.querySelector('.browse-table-wrap');
  if (wrap) wrap.scrollTo({ top: 0 });
  // 2026-11-22 (mysetsfilter): a Show chip picked while My Sets is the list goes back to the items.
  if (state.filters && state.filters.owned && state._browseTab === 'sets' && typeof renderBrowseTab === 'function') { renderBrowseTab('items'); return; }
  if (typeof renderBrowse === 'function') renderBrowse();
};

function _mfrBadge(item) {
  try {
    var mfr = '';
    if (typeof _manufacturerOfItem === 'function') {
      mfr = _manufacturerOfItem(item) || '';
    }
    // Fallback: master-catalog items carry _tab (e.g. 'Lionel PW - Items',
    // 'Atlas O', 'MTH O') but not always a usable era field. Parse _tab.
    if (!mfr && item && item._tab) {
      var t = String(item._tab).toLowerCase();
      if (t.indexOf('lionel') === 0)      mfr = 'lionel';
      else if (t.indexOf('atlas') === 0)  mfr = 'atlas';
      else if (t.indexOf('mth') === 0)    mfr = 'mth';
    }
    if (!mfr) return '<td><span style="color:var(--text-dim);font-size:0.7rem">—</span></td>';
    var WIC = (typeof window !== 'undefined' && window.WHAT_I_COLLECT) || {};
    var mc = (WIC.MANUFACTURERS && WIC.MANUFACTURERS[mfr.toLowerCase()]) || null;
    var lbl = (mc && mc.label) || mfr;
    // 2026-11-30 (makercolors): the colors come from THE one place (rrMakerPill,
    // onboarding-config.js) — readable on every theme; a maker with no color is
    // outlined instead of a var(--text-dim) fill (2.45:1 on the Dark theme).
    var pill = (typeof rrMakerPill === 'function') ? rrMakerPill(mfr) : { bg: 'transparent', ink: 'var(--text)', border: '1px solid var(--text-dim)' };
    // v0.9.1513: class + title so the badge clips inside its own cell and the
    // full maker is still readable on hover (Brad: "CARARAMA" overran Item #).
    // 2026-11-28 (pauldisplay): a made-up maker with a word too long even for
    // a widened pill is marked, so My Collection's table may break that one word
    // rather than lose letters (rrMfrPillSplit). Every one-line pill elsewhere
    // ignores the mark.
    var split = (typeof rrMfrPillSplit === 'function') && rrMfrPillSplit(lbl);
    return '<td style="max-width:9rem;overflow:hidden"><span class="mfr-badge"'
         + (split ? ' data-pill-split="1"' : '') + ' title="'
         + rrEsc(lbl) + '" style="display:inline-block;padding:0.13rem 0.5rem;'
         + 'border-radius:10px;background:' + pill.bg + ';color:' + pill.ink + ';border:' + pill.border + ';'   // v0.9.1851 / 2026-11-30: readable letters on any fill, every theme
         + 'font-weight:700;letter-spacing:0.06em;'   /* 2026-11-28 pauldisplay: the letter size is RR_MFR_PILL.baseRem, set by the .mfr-badge rule below — one place */
         + 'text-transform:uppercase;white-space:nowrap;line-height:1.2">'
         + rrEsc(lbl) + '</span></td>';
  } catch(e) { return '<td><span style="color:var(--text-dim);font-size:0.7rem">—</span></td>'; }
}

// 2026-11-28 (pauldisplay, customer Paul Harris): in My Collection's table a
// pill widens to its LONGEST word, letters kept at normal size ([stated] Brad
// 19:32 CT "yes widen" — not smaller letters). Only a word longer than
// RR_MFR_PILL.wholeWordLetters (a made-up maker; the longest real one is 13)
// may break inside itself, so no letter is ever cut. Words are what the pill
// may break between: spaces, and the break a browser allows after a dash
// ("T- / Reproductions").
function rrMfrPillSplit(label) {
  var P = (typeof RR_MFR_PILL !== 'undefined') ? RR_MFR_PILL : null;
  if (!P) return false;
  var longest = 0;
  // dashes a browser breaks after: - ‐ ‒ – — (not U+2011, the no-break hyphen)
  String(label == null ? '' : label).split(/[\s\-‐‒-—]+/).forEach(function (w) { if (w.length > longest) longest = w.length; });
  return longest > P.wholeWordLetters;
}

// v0.9.1513 (Brad, live: "CARARAMA" ran over the Item # column). The badge
// was sized for LIONEL/MTH; user makers can be much longer. One rule, applied
// wherever a badge renders, keeps it inside its own cell and shows the full
// name on hover instead of truncating information away.
(function _mfrBadgeWidthGuard() {
  try {
    if (document.getElementById('rr-mfr-badge-css')) return;
    var st = document.createElement('style');
    st.id = 'rr-mfr-badge-css';
    // v0.9.1993: in My Collection's table a long maker name WRAPS inside its
    // pill (two short lines, every letter shown) instead of widening the Mfr.
    // column for every row — one "AMERICAN FLYER" made it 129 px wide.
    // 2026-11-28 (pauldisplay, customer Paul Harris): it wraps BETWEEN WORDS
    // only. `overflow-wrap:anywhere` let the table squeeze the Mfr. column to
    // almost nothing (a one-letter minimum), so "Walthers" came out
    // "WALTHE / R'S" and "Walthers Mainline" four lines tall — rows of the same
    // car at different heights. A single word longer than the pill WIDENS it
    // (min-width:min-content wins over max-width), letters kept at normal size;
    // only a made-up word past RR_MFR_PILL.wholeWordLetters may break (_mfrBadge
    // marks it data-pill-split).
    // The pill's letter size is RR_MFR_PILL.baseRem (config.js, loaded first) — one place, every pill.
    var _pb = (typeof RR_MFR_PILL !== 'undefined' && RR_MFR_PILL.baseRem) ? RR_MFR_PILL.baseRem + 'rem' : '';
    st.textContent = '.item-table.collection-view .mfr-badge{white-space:normal!important;max-width:5.5rem;min-width:min-content;word-break:normal;overflow-wrap:normal;text-align:center}' +
      '.item-table.collection-view .mfr-badge[data-pill-split]{min-width:0;overflow-wrap:anywhere}' +
      '.mfr-badge{display:inline-block;max-width:8.5rem;overflow:hidden;' + (_pb ? 'font-size:' + _pb + ';' : '') +
      'text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom}' +
      '@media (max-width:820px){.mfr-badge{max-width:5.5rem}}';
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}
})();

// ── My Collection: sortable table header (Session 162+) ──
// Columns: Mfr | Item # | Var. | Type | Description | Est. Worth | Actions.
// Clicking a header sorts by it; clicking again flips direction.
// v0.9.1862: `field` names the personal-sheet field the column shows, so
// its one-line description (rrFieldHelp, config.js) can be looked up.
var _COLL_COLS = [
  { col: 'mfr',   label: 'Mfr.',   field: 'manufacturer' },
  { col: 'num',   label: 'Item #', field: 'itemNum' },
  { col: 'var',   label: 'Var.',   field: 'variation', noSort: true },
  { col: 'type',  label: 'Type',   field: 'itemType' },
  { col: 'photo', label: 'Photo',  field: 'photoItem', noSort: true },   // v0.9.909 (Brad, item [4]): desktop thumbnail column
  { col: 'desc',  label: 'Description', field: 'description' },
  { col: 'worth', label: 'Est. Worth',  field: 'userEstWorth' },
  { col: 'added', label: 'Date Added',  field: 'dateAdded' },   // v0.9.719/726 (Brad): sortable, AFTER Est. Worth
];

// ══ v0.9.1517 — CHOOSE YOUR COLUMNS (Task #34, Brad: "the column headers
// for the collection list need to be editable so that we can see our new
// custom columns... user should be able to drag them left and right to the
// order they want other than the mfr and item # columns") ══════════════
//
// Mfr and Item # are LOCKED first — they are how you recognise a row.
// Everything else can be shown, hidden and reordered; the choice is per
// user (localStorage) and applies to the My Collection table only.
var _COLL_LOCKED = ['mfr', 'num'];
// v0.9.1864: the list moved to table-columns.js (RR_ROW_EXTRA_COLS) — the
// For Sale table offers the same personal-row columns. This name stays for
// every reader in this file.
var _COLL_EXTRA_COLS = RR_ROW_EXTRA_COLS;
var _COLL_COLS_PREF = 'lv_coll_columns_v1';
function _collAllCols() {
  return _COLL_COLS.concat(_COLL_EXTRA_COLS);
}
function _collColLabel(id) {
  var c = _collAllCols().filter(function (x) { return x.col === id; })[0];
  if (!c) return id;
  // A named custom column shows the user's own name everywhere.
  if (c.userField && typeof rrFieldLabel === 'function') {
    try {
      var def = (window.RR_USER_FIELDS || []).filter(function (f) { return f.key === c.pdKey; })[0];
      if (def) return rrFieldLabel(def);
    } catch (e) {}
  }
  if (c.col === 'locationDetail' || c.col === 'shipper' || c.col === 'subCollection') {
    try {
      var d2 = (window.RR_USER_FIELDS || []).filter(function (f) { return f.key === c.pdKey; })[0];
      if (d2 && typeof rrFieldLabel === 'function') return rrFieldLabel(d2);
    } catch (e) {}
  }
  return c.label;
}
// ── v0.9.1862: what a column IS, in one sentence (Brad: "we need a pop up
// when you hover over these with a short description of what they are").
// The words live in config.js (RR_FIELD_HELP / rrFieldHelp), keyed by the
// personal-sheet field; a column names its field (`pdKey` for the extra
// columns, `field` for the standard ones). Shown on the + Add menu, the
// headings, Preferences → Extra Columns and the import — one copy.
function _collColField(id) { return rrTableField('collection', id); }   // v0.9.1864: the engine's
function _collColHelp(id) { return rrTableHelp('collection', id); }
// ── v0.9.1862: A COLUMN AND ITS PREFERENCES SWITCH ARE ONE DECISION ──────
// Brad, 2026-10-02: "if i add location and location detail here, it needs to
// update my preferences" and "when i add existing columns or add custom
// columns, we need to make sure we then add those to the add item questions
// so that we can fill them out in the future."
//
// The switches in Preferences → Collection decide whether a field is ASKED:
// "Track Storage Location" (lv_location_enabled) for Location, its own row
// for a field with prefToggle (Track Location Detail, Track Sub Types — v1865
// / v1863), and the Extra Columns switches (RR_USER_FIELDS, config.js) for
// Shipper, Sub-collection and the custom slots. Those switches are what wire a
// field into the add wizard, the item page, the edit panel and the import
// (the Session 81 parity rule); the table layout is only where it SHOWS. So
// adding the column here flips its switch on, through the very door
// Preferences uses (_prefSet + _onPrefChange for Location; _ufToggle for the
// rest), and a switch turned on in Preferences puts the column on the table
// (_collAutoNewCols below — v1585's auto-offer, now for Location too).
// Removing a column leaves the switch alone: hiding a column must not stop
// the wizard asking about it. Columns with no switch (Road Name, Notes,
// Condition…) are always asked and have nothing to flip.
function _collColSwitch(id) {
  if (id === 'location') return { pref: 'lv_location_enabled', location: true };
  var c = _COLL_EXTRA_COLS.filter(function (x) { return x.col === id; })[0];
  var f = c ? (window.RR_USER_FIELDS || []).filter(function (x) { return x.key === c.pdKey; })[0] : null;
  // 2026-10-31: a field with no switch (the Command IDs — set only on their
  // own card) has nothing to flip; adding its column only SHOWS it.
  return (f && f.pref) ? { pref: f.pref, field: f } : null;
}
function _collSwitchIsOn(sw) {
  if (!sw) return false;
  try {
    if (sw.location) return (typeof _prefGet === 'function' ? _prefGet(sw.pref, '') : localStorage.getItem(sw.pref)) === 'true';
    return typeof rrFieldEnabled === 'function' ? rrFieldEnabled(sw.field) : localStorage.getItem(sw.pref) === 'true';
  } catch (e) { return false; }
}
// Returns true when a switch was turned on by this call. `quiet` (v0.9.1988):
// no message — the one-time repair below says its own.
function _collSwitchOn(id, quiet) {
  var sw = _collColSwitch(id);
  if (!sw || _collSwitchIsOn(sw)) return false;
  if (sw.location) {
    if (typeof _prefSet === 'function') _prefSet(sw.pref, 'true'); else { try { localStorage.setItem(sw.pref, 'true'); } catch (e) {} }
    if (typeof _onPrefChange === 'function') _onPrefChange('location', true);
    if (!quiet && typeof showToast === 'function') showToast('Storage place is on — new items will ask where they live', 3500);   // 2026-12-10 prefstidy: the switch's name in What I track
    return true;
  }
  // v0.9.1865: a field that needs another switch (Location Detail needs Track
  // Storage Location) brings that one on with it — _ufToggle does the turning;
  // this only says so.
  var _parentWasOff = !!(sw.field.requires && typeof _prefGet === 'function' && _prefGet(sw.field.requires.pref, 'false') !== 'true');
  if (typeof _ufToggle === 'function') _ufToggle(sw.field.key, true, { quiet: true });
  else { try { localStorage.setItem(sw.pref, 'true'); } catch (e) {} }
  if (!quiet && typeof showToast === 'function') {
    var _nm = (typeof rrFieldLabel === 'function') ? rrFieldLabel(sw.field) : sw.field.label;
    showToast(_parentWasOff
      ? _nm + ' and ' + sw.field.requires.label + ' are on in Preferences — new items will ask for both'
      : _nm + ' is on in Preferences — new items will ask for it', 3500);
  }
  return true;
}
// ── v0.9.1988: ONE-TIME REPAIR of columns made before the fix above ──────
// Before v0.9.1988 "+ Custom column" → an existing field (Sub-collection,
// Sub Type, Shipper, Location) put the column on My Collection and filled it,
// but never turned its switch on — Brad's Sub-collection "Mint Cars" was on
// the table and nowhere else. Once per account (RR_COLSW_REPAIR_KEY, through
// _prefSet so it follows the account), after the account's settings have
// arrived: a column ON the table, holding a value on at least one owned item,
// whose switch is off, gets its switch turned on — exactly what adding it
// would have done. A column with no values is left alone (that is not the
// footprint of the old path, and the person may have switched it off).
var RR_COLSW_REPAIR_KEY = 'lv_colsw_repair_1988';
function rrCollRepairColumnSwitches() {
  var done = '';
  try { done = (typeof _prefGet === 'function') ? _prefGet(RR_COLSW_REPAIR_KEY, '') : localStorage.getItem(RR_COLSW_REPAIR_KEY); } catch (e) {}
  if (done === 'done') return [];
  var fixed = [];
  try {
    var owned = Object.values((typeof state !== 'undefined' && state.personalData) || {}).filter(function (p) { return p && p.owned; });
    var vis = rrTableVisible('collection');
    // a place is two columns: Location first, so Location Detail can follow it
    vis = vis.slice().sort(function (a, b) { return (a === 'location' ? -1 : 0) - (b === 'location' ? -1 : 0); });
    vis.forEach(function (id) {
      var sw = _collColSwitch(id);
      if (!sw || _collSwitchIsOn(sw)) return;
      var key = sw.location ? 'location' : sw.field.key;
      var used = owned.some(function (p) { return String(p[key] == null ? '' : p[key]).trim() !== ''; });
      if (!used) return;
      if (_collSwitchOn(id, true)) fixed.push(_collColLabel(id));
    });
  } catch (e) { console.warn('[columns] repair:', e); return fixed; }
  try { if (typeof _prefSet === 'function') _prefSet(RR_COLSW_REPAIR_KEY, 'done'); else localStorage.setItem(RR_COLSW_REPAIR_KEY, 'done'); } catch (e) {}
  if (fixed.length && typeof showToast === 'function') {
    showToast(fixed.join(', ') + (fixed.length === 1 ? ' is' : ' are') + ' now on your item pages and asked when you add an item', 5000);
  }
  return fixed;
}
// Started by buildApp: waits for the account's settings (the layout and the
// switches live there) and for the collection, then runs once.
var _rrColRepairStarted = false;
function rrCollRepairSoon() {
  if (_rrColRepairStarted) return;
  _rrColRepairStarted = true;
  var tries = 0;
  var t = setInterval(function () {
    tries++;
    var ready = (window._rrPrefsSyncDone === true || tries > 60)
      && typeof state !== 'undefined' && state.personalData && Object.keys(state.personalData).length > 0;
    if (ready || tries > 120) { clearInterval(t); if (ready) rrCollRepairColumnSwitches(); }
  }, 500);
}
if (typeof window !== 'undefined') { window.rrCollRepairColumnSwitches = rrCollRepairColumnSwitches; window.rrCollRepairSoon = rrCollRepairSoon; }
// The columns actually rendered, in order. Default = today's layout, so a
// user who never opens the picker sees exactly what they saw before.
// ── v0.9.1585 (Brad: "you have to hit edit on the my collection page
// before you can see them. these should automatically show") ─────────
// The era-prefs roster pattern: a user field that BECOMES enabled (an
// import claimed it, or the user switched it on) joins the visible
// columns AUTOMATICALLY — once. The seen-roster remembers we offered
// it, so hiding it in the picker afterwards is respected forever.
var _COLL_COLS_SEEN = 'lv_coll_columns_seen_v1';
function _collAutoNewCols(current) {
  var out = current.slice();
  try {
    var seen = [];
    try { seen = JSON.parse(rrPrefRead(_COLL_COLS_SEEN) || '[]') || []; } catch (e) {}   // v1867: an account setting
    if (!Array.isArray(seen)) seen = [];
    var fresh = [];
    (typeof rrEnabledUserFields === 'function' ? rrEnabledUserFields() : []).forEach(function (f) {
      var col = _COLL_EXTRA_COLS.filter(function (c) { return c.pdKey === f.key; })[0];
      if (!col) return;
      if (seen.indexOf(col.col) >= 0) return;
      fresh.push(col.col);
      if (out.indexOf(col.col) < 0) out.push(col.col);
    });
    // v0.9.1862: Location follows ITS switch the same way — "Track Storage
    // Location" on in Preferences puts the Location column on the table,
    // once (the switch rule above _collColSwitch).
    if (seen.indexOf('location') < 0 && _collSwitchIsOn(_collColSwitch('location'))) {
      fresh.push('location');
      if (out.indexOf('location') < 0) out.push('location');
    }
    if (fresh.length) {
      rrPrefWrite(_COLL_COLS_SEEN, JSON.stringify(seen.concat(fresh)));   // v1867: the roster follows the account
      // v0.9.1864: persist the layout the user now sees — ALWAYS. This used
      // to save only when a layout was already saved, so for a user on the
      // default layout the offered column appeared for exactly one read and
      // vanished on the next (seen, never stored). Found by the engine test
      // reading the list twice.
      _collSaveCols(out.filter(function (id) { return _COLL_LOCKED.indexOf(id) < 0; }));
    }
  } catch (e) {}
  return out;
}
// v0.9.1864: the layout machinery is table-columns.js (ONE column editor for
// any table — For Sale has it too). These names stay for every reader.
function _collVisibleCols() { return rrTableVisible('collection'); }
function _collSaveCols(list) { rrTableSave('collection', list); }
// ── Column picker modal (v0.9.1517, Task #34) ───────────────────────────
// Drag to reorder, tick to show. Mfr and Item # are pinned and cannot be
// moved or hidden — they are how a row is recognised.
function _openCollColumnsModal() {
  var existing = document.getElementById('cc-overlay');
  if (existing) existing.remove();
  var chosen = _collVisibleCols().filter(function (id) { return _COLL_LOCKED.indexOf(id) < 0; });
  var all = _collAllCols().map(function (c) { return c.col; })
    .filter(function (id) { return _COLL_LOCKED.indexOf(id) < 0; });
  var rest = all.filter(function (id) { return chosen.indexOf(id) < 0; });
  var order = chosen.concat(rest);

  var ov = document.createElement('div');
  ov.id = 'cc-overlay';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9600;display:flex;align-items:center;justify-content:center;padding:1rem';
  var box = document.createElement('div');
  box.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:460px;width:100%;max-height:88vh;max-height:88dvh;overflow:auto;padding:1.1rem';
  box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem">' +
    '<strong style="font-size:1.05rem;color:var(--text)">Choose your columns</strong>' +
    '<button aria-label="Close" onclick="document.getElementById(\'cc-overlay\').remove()" style="background:none;border:none;color:var(--text-dim);font-size:1.4rem;cursor:pointer;line-height:1">&times;</button></div>' +
    '<div style="font-size:0.8rem;color:var(--text-dim);line-height:1.5;margin-bottom:0.7rem">' +
    'Tick what you want to see. Drag the \u2630 handle to reorder. Maker and Item # always come first.</div>' +
    '<div style="display:flex;align-items:center;gap:0.5rem;padding:0.4rem 0.2rem;opacity:0.65;font-size:0.82rem;color:var(--text-dim)">' +
    '<span style="width:1.1rem"></span><span>\uD83D\uDD12 Maker \u00b7 Item # (always shown)</span></div>' +
    '<div id="cc-list"></div>' +
    '<div style="display:flex;gap:0.5rem;margin-top:0.9rem">' +
    '<button onclick="_collResetCols()" style="flex:1;padding:0.55rem;border-radius:9px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text-dim);font-family:var(--font-body);font-size:0.85rem;cursor:pointer">Reset to default</button>' +
    '<button onclick="_collApplyCols()" style="flex:2;padding:0.55rem;border-radius:9px;border:none;background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-weight:700;font-size:0.9rem;cursor:pointer">Done</button></div>';
  ov.appendChild(box);
  rrDismissGuard(ov);   // v0.9.1785
  document.body.appendChild(ov);

  var list = box.querySelector('#cc-list');
  order.forEach(function (id) {
    var row = document.createElement('div');
    row.className = 'cc-row';
    row.draggable = true;
    row.dataset.col = id;
    row.style.cssText = 'display:flex;align-items:center;gap:0.55rem;padding:0.5rem 0.2rem;border-bottom:1px solid var(--border);cursor:grab;background:var(--surface)';
    row.innerHTML = '<span style="color:var(--text-dim);font-size:0.95rem;cursor:grab">\u2630</span>' +
      '<input type="checkbox" ' + (chosen.indexOf(id) >= 0 ? 'checked' : '') +
      ' style="width:1.05rem;height:1.05rem;accent-color:var(--accent);cursor:pointer">' +
      '<span style="flex:1;font-size:0.88rem;color:var(--text)">' + _collColLabel(id) + '</span>';
    row.addEventListener('dragstart', function (e) {
      row.style.opacity = '0.45';
      try { e.dataTransfer.setData('text/plain', id); } catch (err) {}
      window._ccDrag = row;
    });
    row.addEventListener('dragend', function () { row.style.opacity = ''; window._ccDrag = null; });
    row.addEventListener('dragover', function (e) {
      e.preventDefault();
      var src = window._ccDrag;
      if (!src || src === row) return;
      var r = row.getBoundingClientRect();
      var before = (e.clientY - r.top) < r.height / 2;
      list.insertBefore(src, before ? row : row.nextSibling);
    });
    list.appendChild(row);
  });
}
function _collApplyCols() {
  var list = document.getElementById('cc-list');
  if (!list) return;
  var out = [];
  Array.prototype.forEach.call(list.querySelectorAll('.cc-row'), function (r) {
    var cb = r.querySelector('input[type=checkbox]');
    if (cb && cb.checked) out.push(r.dataset.col);
  });
  var _was = _collVisibleCols();
  _collSaveCols(out);
  // v0.9.1862: same rule as + Add — a column that JOINS the table brings its
  // switch on. Only the newcomers: a column already on the table whose switch
  // was turned off in Preferences on purpose is left as it is.
  out.filter(function (id) { return _was.indexOf(id) < 0; }).forEach(function (id) { _collSwitchOn(id); });
  var ov = document.getElementById('cc-overlay');
  if (ov) ov.remove();
  if (typeof _renderCollectionHeader === 'function') _renderCollectionHeader();
  if (typeof renderBrowse === 'function') renderBrowse();
  if (typeof showToast === 'function') showToast('Columns updated', 2000);
}
function _collResetCols() {
  var ov = document.getElementById('cc-overlay');
  if (ov) ov.remove();
  rrTableReset('collection');   // v0.9.1864: the engine clears the layout and repaints
  if (typeof showToast === 'function') showToast('Columns reset', 2000);
}
if (typeof window !== 'undefined') {
  window._openCollColumnsModal = _openCollColumnsModal;
  window._collColEdit = _collColEdit;
  window._collDropCol = _collDropCol;
  window._collAddColMenu = _collAddColMenu;
  window._collAddCol = _collAddCol;
  window._collApplyCols = _collApplyCols;
  window._collResetCols = _collResetCols;
}

// ── Selection gutter (v0.9.1007, Brad) ──────────────────────────────────
// In share mode the checkbox used to live inside the ITEM # cell, sharing it
// with the number, the era badge, the group link and the status icons — the
// one control you actually need was the least visible thing in the row.
// It now gets its own column at the far left, so the eye runs straight down
// a single gutter. Shown ONLY in share mode; the normal view keeps no empty
// column.
//
// EVERY span below is computed from _COLL_COLS, never typed. A hardcoded
// column count is what left the ephemera rows one cell short of the header
// from v0.9.909 until v0.9.985 — same table, same mistake, don't repeat it.
function _collGutterOn() {
  // Owned view only. The catalog (non-owned) list renders through some of the
  // same row templates but has its OWN header with no gutter — without this
  // clause a spacer could land there and shift every column one to the right.
  var _owned = !!(typeof state !== 'undefined' && state.filters && state.filters.owned);
  if (!_owned) return false;
  // v0.9.1555: the same gutter serves bulk tagging. Brad asked for ticking
  // "like the share button", so it IS the share button's gutter.
  if (typeof rrTagActive === 'function' && rrTagActive()) return true;
  return typeof isShareMode === 'function' && isShareMode('collection');
}
function _collColSpan() {
  return _collVisibleCols().length + 1 /* Actions */ + (_collGutterOn() ? 1 : 0);
}
function _collGutterTh() {
  return _collGutterOn()
    ? '<th style="width:40px;text-align:center;padding-left:0.5rem" aria-label="Select"></th>' : '';
}
function _collGutterTd(key, checked) {
  if (!_collGutterOn()) return '';
  // v0.9.1555: in tagging mode the same box drives the tag selection, which
  // has no ten-item cap — you may be marking two hundred mint cars.
  var tagging = (typeof rrTagActive === 'function' && rrTagActive());
  var on = tagging ? (typeof rrTagIsSelected === 'function' && rrTagIsSelected(key)) : checked;
  var fn = tagging ? 'rrTagToggle' : 'toggleShareItem';
  return '<td style="width:40px;text-align:center;vertical-align:middle;padding-left:0.5rem">'
    + '<input type="checkbox" id="share-cb-' + key + '"' + (on ? ' checked' : '')
    + ' onclick="event.stopPropagation();' + fn + '(\'' + key + '\')"'
    + ' style="width:1.15rem;height:1.15rem;accent-color:' + (tagging ? 'var(--accent)' : '#2ecc71') + ';cursor:pointer">'
    + '</td>';
}
// A row that spans the whole table (dividers, empty states) but carries no
// checkbox still needs the gutter to exist, or every cell shifts left.
function _collGutterSpacerTd() {
  return _collGutterOn() ? '<td style="width:40px"></td>' : '';
}


// ── v0.9.1544: the sideways scrollbar you can actually reach ────────────
// Brad, looking at a table wider than the window: "we have the extra scroll
// button on the side to scroll down so you can't see the bottom horizontal
// scroll. we don't need this scroll at all, correct" — correct. The panel
// scrolled vertically AND the page did, and the sideways bar was at the
// bottom of the panel, below the fold. The inner vertical scroll is gone.
//
// That leaves the sideways bar at the bottom of a 3,370-row table, which is
// no better. So this pins a real scrollbar to the bottom of the WINDOW while
// the list is on screen, and keeps it in step with the table both ways. It is
// a genuine scrollbar over a spacer of matching width, not a drawn imitation:
// the browser's own dragging, clicking and keyboard behaviour come free.
function rrStickyHScroll() {
  try {
    var wrap = document.querySelector('#page-browse .browse-table-wrap');
    var bar = document.getElementById('rr-hscroll');
    if (!wrap) { if (bar) bar.style.display = 'none'; return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'rr-hscroll';
      bar.innerHTML = '<div></div>';
      document.body.appendChild(bar);
      // Two-way sync, guarded so each does not re-trigger the other.
      var lock = false;
      bar.addEventListener('scroll', function () {
        if (lock) return; lock = true;
        var w = document.querySelector('#page-browse .browse-table-wrap');
        if (w) w.scrollLeft = bar.scrollLeft;
        lock = false;
      });
      wrap.addEventListener('scroll', function () {
        if (lock) return; lock = true;
        bar.scrollLeft = wrap.scrollLeft;
        lock = false;
      });
      window.addEventListener('resize', rrStickyHScroll);
      window.addEventListener('scroll', rrStickyHScroll, { passive: true });
    }
    var need = wrap.scrollWidth > wrap.clientWidth + 4;
    var page = document.getElementById('page-browse');
    var onScreen = page && page.classList.contains('active') !== false && wrap.offsetParent !== null;
    if (!need || !onScreen) { bar.style.display = 'none'; return; }
    var r = wrap.getBoundingClientRect();
    // Only while some of the table is actually in view.
    if (r.bottom < 40 || r.top > window.innerHeight - 20) { bar.style.display = 'none'; return; }
    bar.style.display = 'block';
    bar.style.left = r.left + 'px';
    bar.style.width = r.width + 'px';
    bar.firstChild.style.width = wrap.scrollWidth + 'px';
    bar.scrollLeft = wrap.scrollLeft;
  } catch (e) {}
}
if (typeof window !== 'undefined') window.rrStickyHScroll = rrStickyHScroll;

// ── v0.9.1864: My Collection on the ONE column editor (table-columns.js) ──
// Everything a table shares — the header in both modes, drag, ×, + Add, the
// hover help — lives there. What is My Collection's OWN is registered here:
// its column widths, the share/tag gutter, the sticky scrollbar, the v1585
// auto-join, the v1862 Preferences-switch rule, and the spare custom slot.
function _renderCollectionHeader() { rrTableRenderHeader('collection'); }
function _collColEdit(on) { rrTableEdit('collection', on); }
function _collDropCol(id) { rrTableDrop('collection', id); }
function _collSetOrder(ids) { rrTableSetOrder('collection', ids); }
function _collAddColMenu(ev) { rrTableAddMenu('collection', ev); }
function _collAddCol(id) { rrTableAdd('collection', id); }
// The heading widths and alignments that are this table's own (v0.9.727,
// 725/726, 938): Est. Worth / Var. / Date Added / Photo centred; Description
// soaks up the spare width; Item # is locked at a fixed width; Date Added
// fitted.
function _collThStyle(c) {
  var st = '';
  if (c.col === 'worth' || c.col === 'var' || c.col === 'added' || c.col === 'photo') st += 'text-align:center;';
  if (c.col === 'worth' || c.col === 'desc') st += 'white-space:normal;';
  if (c.col === 'added') st += 'width:80px;';
  if (c.col === 'num') st += 'width:110px;min-width:110px;';
  return st;
}
// v0.9.1862 (Brad: "what are [Custom 1, 2, 3] and why do we need them if we
// have add custom column button"). The custom slots already exist on
// every sheet; "+ Custom column" only NAMES the next free one. So the menu
// does not list mystery "Custom N" lines: a slot that is unnamed and
// unused is folded into ONE "Spare column — name it…" entry that opens the
// same naming step; a named slot shows under its name.
// 2026-12-31 (columndelete): what this table remembers about a column besides its layout.
function _collForgetCol(col) {
  var L = _collSortLevels(), keep = L.filter(function (l) { return l.col !== col; });
  if (keep.length !== L.length) {
    state._collSort = keep.length ? { col: keep[0].col, dir: keep[0].dir, then: keep.slice(1) } : null;
  }
  try {
    var seen = JSON.parse(rrPrefRead(_COLL_COLS_SEEN) || '[]') || [];
    if (Array.isArray(seen) && seen.indexOf(col) >= 0) rrPrefWrite(_COLL_COLS_SEEN, JSON.stringify(seen.filter(function (c) { return c !== col; })));   // named again, it joins the table again
  } catch (e) {}
}
function _collMenuFilter(c) {
  if (c.userField && rrFieldDeleted(c.pdKey)) return false;   // 2026-12-31 (columndelete): Preferences brings it back
  return !(c.userField && typeof rrTagCustomIsFree === 'function' && rrTagCustomIsFree(c.pdKey));
}
function _collMenuExtra() {
  var spare = 0, spareKey = '';
  _COLL_EXTRA_COLS.forEach(function (c) {
    if (c.userField && typeof rrTagCustomIsFree === 'function' && rrTagCustomIsFree(c.pdKey)) { spare++; if (!spareKey) spareKey = c.pdKey; }
  });
  if (!spare) return '';
  return rrTableMenuEntry('event.stopPropagation();document.getElementById(\'rr-addcol\').remove();rrTagOpen(\'__new\')',
    '\uFF0B Spare column \u2014 name it\u2026' + (spare > 1 ? ' (' + spare + ' left)' : ' (last one)'),
    (typeof rrFieldHelp === 'function') ? rrFieldHelp(spareKey) : '');
}
// v0.9.1558 (Brad): "+ custom column", sitting between Add and Done. + Add
// brings back a column you already have; this one MAKES one, names it, and
// walks you into filling it in.
function _collEditExtras() {
  return '<button type="button" onclick="event.stopPropagation();rrTagOpen(\'__new\')" title="Make a column of your own and fill it in" ' +
    'style="border:1px solid var(--border);background:var(--surface2);color:var(--text);border-radius:7px;' +
    'padding:0.15rem 0.5rem;font-size:0.7rem;font-family:var(--font-body);cursor:pointer;margin-right:0.3rem">+ Custom column</button>';
}
rrTableDefine({
  id: 'collection',
  cols: _COLL_COLS,
  // v0.9.2018: the custom columns the person named — click the heading in
  // column edit to rename (table-columns.js rrTableRename).
  renamable: function (col) {
    var c = _COLL_EXTRA_COLS.filter(function (x) { return x.col === col; })[0];
    return (c && c.userField && rrIsCustomSlot(c.pdKey)) ? c.pdKey : '';
  },
  extras: _COLL_EXTRA_COLS,
  locked: _COLL_LOCKED,
  defaults: _COLL_COLS.map(function (c) { return c.col; }),
  storageKey: _COLL_COLS_PREF,
  theadSel: '#page-browse .item-table thead tr',
  editKey: '_collColEdit',
  sortState: function () { return (typeof state !== 'undefined' && state) ? state._collSort : null; },
  sortCall: '_collSortBy',
  repaint: function () { _renderCollectionHeader(); if (typeof renderBrowse === 'function') renderBrowse(); },
  label: _collColLabel,
  // v0.9.1547 (Brad): every column a user can add IS sortable; Photo is the
  // only one with nothing to sort by.
  noSort: function (c) { return c.col === 'photo'; },
  thStyle: _collThStyle,
  leadTh: _collGutterTh,                                   // v0.9.1007: the selection gutter
  afterHeader: function () { setTimeout(rrStickyHScroll, 30); },   // v0.9.1544: column set changed → bar width changed
  visibleHook: _collAutoNewCols,                           // v1585 / v1862: a switched-on field joins once
  onForget: _collForgetCol,                                // columndelete: a deleted column leaves the sort and the "already offered" list
  onAdd: _collSwitchOn,                                    // v1862: the column's Preferences switch comes on with it
  menuFilter: _collMenuFilter,
  menuExtra: _collMenuExtra,
  editExtras: _collEditExtras,
});
function _collSortBy(col) {
  var cs = state._collSort;
  if (cs && cs.col === col) { cs.dir = (cs.dir === 'asc') ? 'desc' : 'asc'; }
  else { state._collSort = { col: col, dir: 'asc' }; }
  _renderCollectionHeader();
  if (typeof renderBrowse === 'function') renderBrowse();
}
if (typeof window !== 'undefined') { window._renderCollectionHeader = _renderCollectionHeader; window._collSortBy = _collSortBy; }

// ── 2026-11-30 (multisort — PLAN_2026-11-30_MULTI_SORT.md; customer Paul Harris:
// "sort by Reporting Mark, then Road Number" to see at a show whether he owns a car) ──
// ONE sort state: state._collSort keeps { col, dir } — every reader of it is
// unchanged — and gains `then`: [{ col, dir }], the "then by" levels (up to
// RR_MULTI_SORT.max in all). Clicking a heading works exactly as before (a
// first sort, or flip it) and starts over with one level; the "Sorted by" line
// above the list adds, flips and removes the other levels. It is a plain list
// of buttons and drop-downs, so it is the same on a phone (where the cards have
// no headings to click — there the line is always shown) and on a computer.
function _collSortLevels() {
  var cs = state._collSort;
  if (!cs || !cs.col) return [];
  return [{ col: cs.col, dir: cs.dir === 'desc' ? 'desc' : 'asc' }].concat(Array.isArray(cs.then) ? cs.then.filter(function (l) { return l && l.col; }) : []);
}
function _collSortSetLevels(levels) {
  levels = (levels || []).filter(function (l) { return l && l.col; });
  var seen = {};
  levels = levels.filter(function (l) { if (seen[l.col]) return false; seen[l.col] = true; return true; });
  var max = (typeof RR_MULTI_SORT !== 'undefined' && RR_MULTI_SORT.max) || 3;
  levels = levels.slice(0, max);
  state._collSort = levels.length ? { col: levels[0].col, dir: levels[0].dir, then: levels.slice(1).map(function (l) { return { col: l.col, dir: l.dir }; }) } : null;
  _renderCollectionHeader();
  if (typeof renderBrowse === 'function') renderBrowse();
}
// The columns a level may use: the ones on his table that sort (Photo has nothing to sort by).
function _collSortChoices() {
  var t = rrTable('collection');
  return rrTableVisible('collection').filter(function (col) {
    var c = rrTableCol('collection', col);
    if (!c || col === 'actions') return false;
    return !((typeof t.noSort === 'function') ? t.noSort(c) : c.noSort);
  }).map(function (col) { return { col: col, label: String(rrTableLabel('collection', col) || col) }; });
}
function _collSortPick(i, col) {
  var L = _collSortLevels();
  if (!col) return;
  if (i >= L.length) L.push({ col: col, dir: 'asc' }); else L[i] = { col: col, dir: L[i].dir };
  _collSortSetLevels(L);
}
function _collSortFlip(i) { var L = _collSortLevels(); if (!L[i]) return; L[i].dir = L[i].dir === 'desc' ? 'asc' : 'desc'; _collSortSetLevels(L); }
function _collSortDrop(i) { var L = _collSortLevels(); L.splice(i, 1); _collSortSetLevels(L); }
function _collSortClear() { _collSortSetLevels([]); }
function _collSortLineHtml(phone) {
  var W = (typeof RR_MULTI_SORT !== 'undefined') ? RR_MULTI_SORT : {};
  var L = _collSortLevels(), ch = _collSortChoices();
  if (!L.length && !phone) return '';
  var esc = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  var sel = function (i, cur) {
    var used = L.map(function (l) { return l.col; });
    return '<select class="rr-sort-pick" data-level="' + i + '" onchange="_collSortPick(' + i + ',this.value)" ' +
      'style="font-family:var(--font-body);font-size:0.8rem;padding:0.15rem 0.3rem;border-radius:6px;border:1px solid var(--border);background:var(--surface);color:var(--text);max-width:11rem">' +
      (cur ? '' : '<option value="">' + esc(W.pick || 'Pick a column') + '</option>') +
      // review 2026-11-30: a sorted column taken off the table still sorts — it keeps its own name here
      (cur && !ch.some(function (c) { return c.col === cur; }) ? '<option value="' + esc(cur) + '" selected>' + esc(rrTableLabel('collection', cur) || cur) + '</option>' : '') +
      ch.filter(function (c) { return c.col === cur || used.indexOf(c.col) < 0; }).map(function (c) {
        return '<option value="' + esc(c.col) + '"' + (c.col === cur ? ' selected' : '') + '>' + esc(c.label) + '</option>';
      }).join('') + '</select>';
  };
  var btn = 'border:1px solid var(--border);background:var(--surface2);color:var(--text);border-radius:6px;font-size:0.78rem;line-height:1.2;cursor:pointer;padding:0.12rem 0.4rem;font-family:var(--font-body)';
  var parts = L.map(function (l, i) {
    return '<span class="rr-sort-level" data-level="' + i + '" style="display:inline-flex;align-items:center;gap:0.25rem;white-space:nowrap">' +
      (i ? '<span style="color:var(--text-dim)">' + esc(W.thenBy || 'then by') + '</span>' : '') +
      sel(i, l.col) +
      '<button type="button" class="rr-sort-flip" title="' + esc(W.flipTip || '') + '" onclick="_collSortFlip(' + i + ')" style="' + btn + '">' + (l.dir === 'desc' ? '▼' : '▲') + '</button>' +
      (i ? '<button type="button" class="rr-sort-drop" title="' + esc(W.dropTip || '') + '" onclick="_collSortDrop(' + i + ')" style="' + btn + ';color:var(--t-accent)">×</button>' : '') +
      '</span>';
  });
  var max = W.max || 3;
  var addMore = L.length && L.length < max && ch.length > L.length;
  return '<div id="coll-sort-line" style="display:flex;flex-wrap:wrap;align-items:center;gap:0.4rem 0.6rem;font-size:0.82rem;color:var(--text);margin:0 0 0.5rem">' +
    '<strong style="font-weight:700">' + esc(L.length ? (W.sortedBy || 'Sorted by') : (W.sortBy || 'Sort by')) + '</strong>' +
    (L.length ? parts.join('') : sel(0, '')) +
    (addMore ? '<span class="rr-sort-add" style="display:inline-flex;align-items:center;gap:0.25rem"><span style="color:var(--text-dim)">' + esc(W.thenBy || 'then by') + '</span>' + sel(L.length, '') + '</span>' : '') +
    (L.length ? '<button type="button" class="rr-sort-clear" onclick="_collSortClear()" style="' + btn + '">' + esc(W.clear || 'Clear') + '</button>' : '') +
    '</div>';
}
// ── 2026-12-03 (cardsort — PLAN_2026-12-03_PAUL_ITEM_PAGE_AND_PHONE_SORT.md; customer Paul
// Harris: sorted by Reporting Mark, then Road Number, the phone list is "meaningless unless I
// could see these fields together … GTW 620549"; [stated] Brad 11:41 CT "yes" / 11:42 "build it").
// On a phone card: ONE line of the sorted columns' values, in sort order — but ONLY when the sort
// uses a column the card does not already show (RR_MULTI_SORT.onCard). A sort on Road Name and
// Item # alone adds nothing (Brad: "redundant for lionel"). Each value is what that column's table
// cell shows for the row, from the same readers the cells use.
function _collSortCardValue(col, item, pd) {
  try {
    if (col === 'mfr') return pd && typeof rrMakerOf === 'function' ? rrMakerOf({ copy: pd }) : '';
    if (col === 'num') return (typeof _displayItemNum === 'function') ? _displayItemNum(item) : (item.itemNum || '');
    if (col === 'var') return (pd && pd.variation) || item.variation || '';
    if (col === 'type') return (typeof getTypeBucketLabel === 'function' ? getTypeBucketLabel(item) : item.itemType) || '';
    if (col === 'desc') { const _oi = rrOwnShown(item, pd); return (typeof rrCollDescText === 'function') ? rrCollDescText(_oi) : (_oi.description || ''); }
    if (col === 'worth') {
      var n = pd && pd.userEstWorth ? parseFloat(pd.userEstWorth) : NaN;
      return isFinite(n) ? ((typeof _currencySymbol === 'function' ? _currencySymbol() : '$') + n.toLocaleString()) : '';
    }
    if (col === 'added') {
      var d = (typeof rrBestDate === 'function') ? rrBestDate(pd) : ((pd && (pd.dateAdded || pd.datePurchased)) || '');
      return d ? ((typeof _formatDate === 'function') ? _formatDate(d) : d) : '';
    }
    var xc = (typeof _COLL_EXTRA_COLS !== 'undefined' ? _COLL_EXTRA_COLS : []).filter(function (c) { return c.col === col; })[0];
    if (xc) return (typeof rrRowExtraValue === 'function') ? rrRowExtraValue(xc, pd || {}) : String((pd && pd[xc.pdKey]) || '');
  } catch (e) {}
  return '';
}
function _collSortCardLine(item, pd) {
  if (!item || !(state.filters && state.filters.owned) || (state._browseTab || 'items') !== 'items') return '';
  var L = _collSortLevels();
  if (!L.length) return '';
  var on = (typeof RR_MULTI_SORT !== 'undefined' && Array.isArray(RR_MULTI_SORT.onCard)) ? RR_MULTI_SORT.onCard : ['mfr', 'num', 'var', 'type', 'roadName'];
  if (L.every(function (l) { return on.indexOf(l.col) >= 0; })) return '';   // the card already says it
  return L.map(function (l) { return String(_collSortCardValue(l.col, item, pd) || '').trim(); })
          .filter(Boolean).join(' ');
}
if (typeof window !== 'undefined') { window._collSortCardLine = _collSortCardLine; }
// Drawn with the list (renderBrowse) — My Collection's Items view only.
function _collSortLineRender(phone) {
  try {
    var old = document.getElementById('coll-sort-line');
    var on = !!(state.filters && state.filters.owned) && (state._browseTab || 'items') === 'items';
    var html = on ? _collSortLineHtml(!!phone) : '';
    if (!html) { if (old) old.remove(); return; }
    var wrap = document.querySelector('#browse-items-panel .browse-table-wrap');
    if (!wrap || !wrap.parentElement) return;
    var box = document.createElement('div');
    box.innerHTML = html;
    var el = box.firstChild;
    if (old && old.outerHTML === el.outerHTML) return;   // nothing changed: an open drop-down stays open
    if (old) old.replaceWith(el); else wrap.parentElement.insertBefore(el, wrap);
  } catch (e) { console.warn('[sort line]', e); }
}
if (typeof window !== 'undefined') {
  window._collSortLevels = _collSortLevels; window._collSortSetLevels = _collSortSetLevels; window._collSortPick = _collSortPick;
  window._collSortFlip = _collSortFlip; window._collSortDrop = _collSortDrop; window._collSortClear = _collSortClear;
  window._collSortLineRender = _collSortLineRender;
}

// ── Era-aware master catalog table headers ──
// Lionel eras use Road/Variation columns; Atlas uses Sub Type/Track-Power/MSRP;
// MTH (Session 129) uses Road/Description/Category/Track-Power to surface the
// Premier vs RailKing product-line distinction and rail configuration.
// v0.9.1916 (Brad: "all headers need to be sortable except description"):
// the three layouts are ONE spec each. A column with a `kind` sorts; the
// description columns carry none. p4–p7 are POSITIONS, not fields: in the
// mixed (All) view an MTH or Atlas row shows its own fields in those cells,
// so a position sorts by what each row SHOWS there (_browseCellFields).
var _BROWSE_HEAD = {
  lionel: [
    { k: 'mfr', l: 'Mfr.', kind: 'text' }, { k: 'num', l: 'Item #', kind: 'num', st: 'width:110px;min-width:110px' },
    { k: 'type', l: 'Type', kind: 'text' }, { k: 'p4', l: 'Road / Name', kind: 'text' },
    { k: 'p5', l: 'Descr.', st: 'width:60%' }, { k: 'p6', l: 'Var.', kind: 'text' },
    { k: 'p7', l: 'Var. Descr.', st: 'width:39%;min-width:140px' },
    { k: 'year', l: 'Year', kind: 'year' }, { k: 'owned', l: 'Owned', kind: 'rank' } ],
  mth: [
    { k: 'mfr', l: 'Mfr.', kind: 'text' }, { k: 'num', l: 'Item #', kind: 'num', st: 'width:110px;min-width:110px' },
    { k: 'type', l: 'Type', kind: 'text' }, { k: 'p4', l: 'Road / Name', kind: 'text' },
    { k: 'p5', l: 'Descr.', st: 'width:99%' }, { k: 'p6', l: 'Category', kind: 'text' },
    { k: 'p7', l: 'Track/Power', kind: 'text' },
    { k: 'year', l: 'Year', kind: 'year' }, { k: 'owned', l: 'Owned', kind: 'rank' } ],
  atlas: [
    { k: 'mfr', l: 'Mfr.', kind: 'text' }, { k: 'num', l: 'Item #', kind: 'num', st: 'width:110px;min-width:110px' },
    { k: 'type', l: 'Type', kind: 'text' }, { k: 'p4', l: 'Sub Type', kind: 'text' },
    { k: 'p5', l: 'Description', st: 'width:99%' }, { k: 'p6', l: 'Track/Power', kind: 'text' },
    { k: 'p7', l: 'MSRP', kind: 'money' },
    { k: 'year', l: 'Year', kind: 'year' }, { k: 'owned', l: 'Owned', kind: 'rank' } ],
};
function _browseHeadShape() {
  var era = (typeof _currentEra !== 'undefined') ? String(_currentEra || '') : '';
  return era === 'atlas' ? 'atlas' : (era.indexOf('mth_') === 0 ? 'mth' : 'lionel');
}
function _browseHeadHtml(shape) {
  var cur = (typeof state !== 'undefined' && state && state._browseSort) || null;
  return (_BROWSE_HEAD[shape] || _BROWSE_HEAD.lionel).map(function (c) {
    if (!c.kind) return '<th' + (c.st ? ' style="' + c.st + '"' : '') + '>' + c.l + '</th>';
    var on = !!(cur && cur.col === c.k);
    var arrow = on ? (cur.dir === 'desc' ? ' ▼' : ' ▲') : '';
    return '<th data-sort="' + c.k + '" class="rr-sortable' + (on ? ' rr-sorted' : '') + '" title="Sort by ' + c.l + '"'
      + ' onclick="_browseSortBy(\'' + c.k + '\')" style="cursor:pointer;user-select:none;white-space:nowrap' + (c.st ? ';' + c.st : '') + '">'
      + c.l + '<span class="rr-sort-arrow">' + arrow + '</span></th>';
  }).join('');
}
function _atlasBrowseHeaders() { return _browseHeadHtml('atlas'); }
function _lionelBrowseHeaders() { return _browseHeadHtml('lionel'); }
function _mthBrowseHeaders() { return _browseHeadHtml('mth'); }
// Click: ascending, then descending, then back to the normal catalog order.
function _browseSortBy(col) {
  var cur = state._browseSort;
  if (!cur || cur.col !== col) state._browseSort = { col: col, dir: 'asc' };
  else if (cur.dir === 'asc') state._browseSort = { col: col, dir: 'desc' };
  else state._browseSort = null;
  state.currentPage = 1;
  _refreshBrowseHeaders();
  if (typeof renderBrowse === 'function') renderBrowse();
}
if (typeof window !== 'undefined') window._browseSortBy = _browseSortBy;

// Which field each row shows in positions p4..p7 — ONE answer, read by the
// row builder AND the sorter, so a column always sorts by what it shows.
function _browseCellFields(item) {
  if ((_currentEra === 'atlas') || (item && item._tab === 'Atlas O')) {
    return _currentEra === 'all' ? ['description', 'subType', 'trackPower', 'msrp']
                                 : ['subType', 'description', 'trackPower', 'msrp'];
  }
  if ((_currentEra && _currentEra.indexOf('mth_') === 0) || (item && item._tab && item._tab.indexOf('MTH ') === 0)) {
    return ['roadName', 'description', 'category', 'trackPower'];
  }
  return ['roadName', 'description', 'variation', 'varDesc'];
}
// The owned-column word for a catalog row, and its sort rank. ONE place for
// the badge AND the sorter. pd = the row's personal record (_browseRowPd).
// pd0 = what _rrBrowseCore's own _rrPdForRow found (a per-render closure —
// it is NOT a global, so it is handed in); this applies the Manual rule.
function _browseRowPd(item, pd0) {
  return (pd0 && !item._personalOnly && String(pd0.era || '') === 'Manual') ? null : pd0;   // v0.9.718
}
function _browseBadgeOf(item, pd) {
  var isOwned = item._personalOnly ? true : !!(pd && pd.owned);
  var isWanted = !!(state.wantData && state.wantData[item.itemNum + '|' + item.variation]);
  var inv = pd && pd.inventoryId ? pd.inventoryId : '';
  var isForSale = !!(inv && state.forSaleData && state.forSaleData[inv]);
  var isUpg = !!(inv && state.upgradeData && state.upgradeData[inv]);
  if (isOwned) {
    if (isForSale) return { cls: 'forsale', text: '🏷️ For Sale', rank: 1 };
    if (isUpg) return { cls: 'yes', text: '↑ Upgrade', rank: 2 };
    return { cls: 'yes', text: '✓ Owned', rank: 0 };
  }
  if (isWanted) return { cls: 'want', text: '★ Want', rank: 3 };
  return { cls: 'no', text: '—', rank: null };   // blank: last either way
}

// v0.9.1948 (Brad: "the - button should be the details button that brings up
// the screen we just talked about"): the Owned cell of a catalog row. Owned,
// For Sale, Upgrade and Want keep their badge; an item that is none of those
// gets a Details button that opens the details screen (app-collection.js
// rrCatalogDetailsPopup) without going through the row's own click.
function _browseOwnedCell(bdg, globalIdx) {
  bdg = bdg || { cls: 'no', text: '\u2014' };
  if (bdg.cls === 'no' && Number(globalIdx) >= 0) {
    var T = (typeof CATALOG_DETAILS_TEXT !== 'undefined' && CATALOG_DETAILS_TEXT) || {};
    return '<button type="button" class="owned-badge no" data-details="' + Number(globalIdx) + '"'
      + ' title="' + rrEsc(T.detailsTitle || '') + '"'
      + ' onclick="event.stopPropagation();rrCatalogDetailsPopup(' + Number(globalIdx) + ')"'
      + ' style="cursor:pointer;font-family:inherit;border:1px solid var(--border)">' + rrEsc(T.details || 'Details') + '</button>';
  }
  return '<span class="owned-badge ' + bdg.cls + '">' + bdg.text + '</span>';
}
if (typeof window !== 'undefined') window._browseOwnedCell = _browseOwnedCell;

// ── v0.9.1916: the sort keys — ONE set, used by the big catalog table (from
// the row's fields) and the section tables (from the cell's words). A blank
// sorts LAST in both directions; ties keep the catalog order.
function _rrNatKey(t) { return String(t).toLowerCase().replace(/\d+/g, function (d) { return ('0000000000' + d).slice(-10); }); }
function rrSortKey(kind, v) {
  if (kind === 'rank') return (v == null || v === '') ? null : Number(v);
  var s = String(v == null ? '' : v).trim();
  if (!s || s === '—' || s === '-' || s === '–') return null;
  if (kind === 'num') return (typeof rrCatalogNumberKey === 'function') ? rrCatalogNumberKey(s) : _rrNatKey(s);
  if (kind === 'year') { var y = s.match(/\b(1[89]\d\d|20\d\d)\b/); return y ? parseInt(y[1], 10) : null; }
  if (kind === 'money') { var m = parseFloat(s.replace(/[^0-9.]/g, '')); return isNaN(m) ? null : m; }
  if (kind === 'count') { var n = parseInt(s.replace(/[^0-9]/g, ''), 10); return isNaN(n) ? null : n; }
  return _rrNatKey(s);
}
function rrSortCompare(kind, a, b) {
  if (kind === 'num' && typeof a === 'object') return rrCompareCatalogKeys(a, b);
  return a < b ? -1 : (a > b ? 1 : 0);
}
function rrSortList(list, keyOf, kind, dir) {
  var keyed = (list || []).map(function (x, i) { return { x: x, i: i, k: keyOf(x) }; });
  keyed.sort(function (a, b) {
    var an = a.k == null, bn = b.k == null;
    if (an || bn) return (an && bn) ? a.i - b.i : (an ? 1 : -1);
    var c = rrSortCompare(kind, a.k, b.k);
    if (c) return dir === 'desc' ? -c : c;
    return a.i - b.i;
  });
  return keyed.map(function (e) { return e.x; });
}
if (typeof window !== 'undefined') { window.rrSortKey = rrSortKey; window.rrSortList = rrSortList; }
// The value a catalog row shows in a column, for the sorter.
function _browseSortValue(item, col, pdOf) {
  if (col === 'mfr') {
    var m = (typeof _manufacturerOfItem === 'function') ? (_manufacturerOfItem(item) || '') : '';
    if (!m && item && item._tab) { var t = String(item._tab).toLowerCase(); m = t.indexOf('lionel') === 0 ? 'lionel' : t.indexOf('atlas') === 0 ? 'atlas' : t.indexOf('mth') === 0 ? 'mth' : ''; }
    var WIC = (typeof window !== 'undefined' && window.WHAT_I_COLLECT) || {};
    var mc = m && WIC.MANUFACTURERS && WIC.MANUFACTURERS[m.toLowerCase()];
    return (mc && mc.label) || m;
  }
  if (col === 'num') return (typeof _displayItemNum === 'function') ? _displayItemNum(item) : item.itemNum;
  if (col === 'type') return (typeof getTypeBucketLabel === 'function' ? getTypeBucketLabel(item) : item.itemType) || '';
  if (col === 'year') return item.yearProd || '';
  if (col === 'owned') return _browseBadgeOf(item, pdOf ? pdOf(item) : null).rank;
  var pos = { p4: 0, p5: 1, p6: 2, p7: 3 }[col];
  if (pos == null) return '';
  return item[_browseCellFields(item)[pos]] || '';
}
function _browseSortKind(col) {
  var spec = _BROWSE_HEAD[_browseHeadShape()] || _BROWSE_HEAD.lionel;
  for (var i = 0; i < spec.length; i++) if (spec[i].k === col) return spec[i].kind || '';
  return '';
}

// ── v0.9.1916: the SECTION tables (Sets, Catalogs, Instruction Sheets,
// Science, Construction, Paper, Other, Service Tools) are drawn whole, not
// paged, so a header click sorts the rows on the page with the same keys.
// The order is remembered per table and put back after every redraw
// (rrReapplyTableSort, called by each section renderer).
var RR_SECTION_SORT_SKIP = { 'description': 1, 'descr.': 1, 'var. descr.': 1, 'var. description': 1 };
function _rrSectionKindOf(label) {
  var l = String(label || '').toLowerCase().replace(/[▲▼]/g, '').trim();
  if (RR_SECTION_SORT_SKIP[l]) return '';
  if (l === 'year') return 'year';
  if (l === 'items' || l === 'variations') return 'count';
  if (l === 'item #' || l === 'set #' || l === 'id' || l === 'is id') return 'num';
  if (l === 'owned') return 'text';
  return 'text';
}
var _rrSectionSort = {};   // tbody id -> { idx, dir }
function rrReapplyTableSort(tbodyId) {
  try {
    var st = _rrSectionSort[tbodyId];
    var tb = document.getElementById(tbodyId);
    if (!tb) return;
    var table = tb.closest('table');
    var ths = table ? table.querySelectorAll('thead th') : [];
    Array.prototype.forEach.call(ths, function (th, i) {
      var kind = _rrSectionKindOf(th.textContent);
      if (!kind) return;
      th.classList.add('rr-sortable'); th.style.cursor = 'pointer'; th.style.userSelect = 'none';
      th.title = 'Sort by ' + th.textContent.replace(/[▲▼]/g, '').trim();
      var label = th.textContent.replace(/\s*[▲▼]\s*$/, '');
      th.textContent = label + ((st && st.idx === i) ? (st.dir === 'desc' ? ' ▼' : ' ▲') : '');
    });
    if (!st) return;
    var rows = Array.prototype.slice.call(tb.children);
    if (rows.length < 2 || rows.some(function (r) { return r.cells.length < 2; })) return;   // the "No items found" row, a divider
    var kind = _rrSectionKindOf(ths[st.idx] && ths[st.idx].textContent);
    if (!kind) return;
    var sorted = rrSortList(rows, function (r) { return rrSortKey(kind, r.cells[st.idx] ? r.cells[st.idx].textContent : ''); }, kind, st.dir);
    sorted.forEach(function (r) { tb.appendChild(r); });
  } catch (e) { console.warn('[sort] section table:', e); }
}
if (typeof window !== 'undefined') window.rrReapplyTableSort = rrReapplyTableSort;
var RR_SECTION_TBODIES = ['browse-sets-tbody', 'catalogs-tbody', 'is-tbody', 'science-tbody', 'construction-tbody', 'paper-tbody', 'other-tbody', 'service-tbody'];
if (typeof document !== 'undefined') document.addEventListener('click', function (e) {
  var th = e.target && e.target.closest ? e.target.closest('th') : null;
  if (!th) return;
  var table = th.closest('table');
  var tb = table && table.querySelector('tbody');
  if (!tb || RR_SECTION_TBODIES.indexOf(tb.id) < 0) return;
  if (typeof state !== 'undefined' && state && state.filters && state.filters.owned) return;   // Master Catalog only
  var idx = Array.prototype.indexOf.call(th.parentNode.children, th);
  if (!_rrSectionKindOf(th.textContent)) return;
  var cur = _rrSectionSort[tb.id];
  if (!cur || cur.idx !== idx) _rrSectionSort[tb.id] = { idx: idx, dir: 'asc' };
  else if (cur.dir === 'asc') _rrSectionSort[tb.id] = { idx: idx, dir: 'desc' };
  else delete _rrSectionSort[tb.id];
  if (!_rrSectionSort[tb.id]) {
    // back to the drawn order: redraw the section
    var tab = { 'browse-sets-tbody': 'sets', 'catalogs-tbody': 'catalogs', 'is-tbody': 'is' }[tb.id] || tb.id.replace(/-tbody$/, '');
    if (typeof renderBrowseTab === 'function') { try { renderBrowseTab(tab); } catch (e2) {} }
    rrReapplyTableSort(tb.id);
  } else rrReapplyTableSort(tb.id);
});
function _refreshBrowseHeaders() {
  var thead = document.querySelector('#page-browse .item-table thead tr');
  if (!thead) return;
  thead.innerHTML = _browseHeadHtml(_browseHeadShape());   // v0.9.1916: one spec per layout, sortable
}

// ── Phase 5 Step 1: hierarchy chip row (visual preview) ──
// Renders a chip row above the era-bar showing the new filter hierarchy:
// Manufacturer > Scale > Era > Section. Clicking a chip opens a picker that
// updates state and re-renders the chips — but no filtering is wired up yet.
// State lives in localStorage so it survives reloads. Step 2 will wire this
// up to actually filter the master list and remove the old era-select + tab
// strip. For Step 1 this exists only to let Brad eyeball the hierarchy shape.

// S151: time-period era model. Each item maps to one of three periods
// based on its production year. Falls back to internal era key for items
// missing yearProd (catalog refs, sets, etc.).
var _ERA_PERIODS = ['prewar', 'postwar', 'modern'];
var _ERA_PERIOD_LABELS = {
  any:     'Any Era',
  prewar:  'Pre-war (before 1944)',
  postwar: 'Postwar (1945–1969)',
  modern:  'Modern (1970–today)',
};
// Internal era key -> time period (used as fallback when item has no yearProd).
//
// v0.9.1158 — EVERY era whose production window sits inside ONE period must
// appear here. An era that is missing gets period `null`, and a null period is
// excluded from every period chip — so those rows were reachable only under
// "Any Era", in no other filter combination. Measured against Brad's live
// catalog before this fix: 4,709 rows unclassifiable, of which
//   USA Trains 2,198 · LGB 1,608 · Menards 316 · RMT 298 · Atlas HO/N 131
// were makers that only ever produced in one period. All now mapped (4,551 rows
// recovered). The remaining 158 are Other O Brands — see below.
//
// DELIBERATELY ABSENT, do not "complete" these:
//   marx     — Marx O runs 1927-2004 (the 1990s reissues included), which spans all three periods.
//   other_o  — the long tail (AMT 1950s, KMT, Industrial Rail 1990s, Bowser)
//              is several makers from several periods under one tab.
//   all      — the meta-era, not a real one.
// Those fall through to the yearProd / yearMade parse above, which is the only
// honest answer for a row whose era genuinely spans periods.
var _ERA_KEY_TO_PERIOD = {
  prewar:       'prewar',
  pw:           'postwar',
  pw_ho:        'postwar',
  mpc:          'modern',
  mpc_ho:       'modern',
  mod_ho:       'modern',
  mod_s:        'modern',
  atlas:        'modern',
  // Atlas HO / N / Z — same maker, same catalog, same crawl as Atlas O above.
  atlas_ho:     'modern',
  atlas_n:      'modern',
  atlas_z:      'modern',
  mth_o:        'modern',
  mth_ho:       'modern',
  mth_s:        'modern',
  mth_tinplate: 'modern',
  mth_g:        'modern',
  weaver:       'modern',
  af_gilbert:   'postwar',  // v0.9.1686: Gilbert's American Flyer, 1946-66 = the postwar period
  am_s:         'modern',   // v0.9.1686: American Models, 1981-
  shelper:      'modern',   // v0.9.1686: S-Helper Service, 1994-2012
  rmt:          'modern',   // RMT (Ready Made Trains), late 1990s onward
  menards:      'modern',   // Menards store brand, 2014 onward
  menards_ho:   'modern',   // Session 86: the HO split of the same brand
  kline:        'modern',   // K-Line 1975-2021 (see ERAS)
  williams:     'modern',   // Williams Reproductions, 1971 onward
  // Session 85 (v0.9.1577): the nine Phase C eras. All modern by manufacture
  // date — Aristo-Craft ~1988-2013, Accucraft and Bachmann current. Missing
  // entries here are the v1159 disease: year-less rows hide behind the
  // period chips, reachable only under "Any Era". The revived
  // photo-inbox-tests §era-period guard now fails if an era is left out.
  aristocraft:    'modern',
  accucraft:      'modern',
  bachmann_ho:    'modern',
  bachmann_n:     'modern',
  bachmann_g:     'modern',
  bachmann_o:     'modern',
  bachmann_on30:  'modern',
  bachmann_hon30: 'modern',
  bachmann_all:   'modern',
  ross:           'modern',   // rosstab: Ross Custom Switches, current maker (no years on the tab)
  gargraves:      'modern',   // rosstab: GarGraves Trackage, current maker (no years on the tab)
  bluford_n:      'modern',   // sixtabs (2026-11-15): Bluford Shops, founded 2007
  bluford_ho:     'modern',
  blma_n:         'modern',   // blmaahm (2026-11-25): BLMA, 2000s until Atlas bought it (2016)
  blma_ho:        'modern',
  blma_z:         'modern',
  ahm_ho:         'modern',   // blmaahm (2026-11-25): AHM ran ~1957-1986 and its rows carry no years; most of
  ahm_n:          'modern',   //   what it listed (N scale, the kits) is 1970s-80s. Research lists it under Postwar too.
  // hotabs (2026-11-29): the ten HO tabs from Trainz. Their rows carry no years, so each tab
  // needs a period or its rows hide behind the period chips. Accurail (1985-), InterMountain
  // (1985-), IHC (1980s-2010s), Branchline (1990s-2000s), Stewart (1990s-2000s), Tichy (1970s-)
  // and Red Caboose (1980s-) are modern. Bowser (HO from 1961), Tyco (1950s-1993) and Other HO
  // Brands (Varney, Penn Line, Silver Streak … beside current kit makers) reach back into the
  // postwar years, but what Trainz lists is mostly later — modern here, and the research page
  // lists those three under Postwar too (the AHM pattern).
  bowser_ho:        'modern',
  accurail_ho:      'modern',
  intermountain_ho: 'modern',
  ihc_ho:           'modern',
  branchline_ho:    'modern',
  stewart_ho:       'modern',
  tichy_ho:         'modern',
  redcaboose_ho:    'modern',
  tyco_ho:          'modern',
  other_ho:         'modern',
  // hotabs2 (2026-12-01): the eight biggest Trainz HO makers. No years on their rows either.
  // Walthers (since 1932), Athearn (since 1951), Con-Cor and Roundhouse (MDC) go back into the
  // postwar years, but what Trainz lists is mostly later — modern here, and the research page
  // lists Walthers, Athearn and Roundhouse under Postwar too (the Bowser pattern).
  walthers_ho:      'modern',
  athearn_ho:       'modern',
  bli_ho:           'modern',
  rapido_ho:        'modern',
  roundhouse_ho:    'modern',
  preiser_ho:       'modern',
  faller_ho:        'modern',
  concor_ho:        'modern',
  // ntabs (2026-12-04): the three Trainz N tabs. No years on their rows either; N scale
  // itself dates from the 1960s and what Trainz lists is almost all later — modern.
  athearn_n:        'modern',
  bli_n:            'modern',
  other_n:          'modern',
  trepro:       'modern',   // v0.9.1747: T-Reproductions — website line 2011-2019; the earlier tinplate work is 1980s-90s, modern too
  microtrains_n: 'modern',  // v0.9.1719: Micro-Trains, 1972 onward — the maker's own database starts at 1972 and runs to 2026, so the whole tab is modern
  thirdrail:    'modern',   // 3rd Rail / Sunset Models brass, 1990s onward
  usatrains:    'modern',   // USA Trains, 1988 onward
  lgb:          'modern',   // LGB, 1968 onward — effectively all post-1970
  // v0.9.1690: Maerklin. The product database reaches back to the 1930s, but
  // the vast majority of what it lists is post-1970 production, and the era
  // field on the row (when the detail pass fills it) is the prototype's era,
  // not the model's. 'modern' is the honest default; a pre-war Maerklin model
  // still shows under "Any Era".
  marklin_h0:   'modern',
  marklin_z:    'modern',
  marklin_1:    'modern',
  kato_n:       'modern',   // v0.9.1693: Kato USA, 1986 onward
  kato_ho:      'modern',
  kato_parts:   'modern',
  lionel_parts: 'modern',   // v0.9.1749
  mth_parts:    'modern',   // v0.9.1750: lookup-only; the period never gates it (see LOOKUP_ONLY_ERAS)
  traintender_parts: 'modern',   // v0.9.1755: same
  atlas_parts:  'modern',   // v0.9.1802: same
};
function _itemEraPeriod(item) {
  if (!item) return null;
  // Step 1a: parse first 4-digit year from yearProd. Handles '1955',
  // '1957-1966', 'October 2005', etc.
  // Step 0 (v0.9.1425, Brad): an explicit era the user set on the item beats
  // every guess below. Only ever set by hand, only for items a year cannot
  // settle; blank on everything else, so dated items keep deriving as before
  // and there is no second source of truth to drift out of sync.
  var _ov = String(item.eraPeriod || '').toLowerCase();
  if (_ov === 'prewar' || _ov === 'postwar' || _ov === 'modern') return _ov;
  var y = item.yearProd;
  if (y) {
    var m = String(y).match(/(\d{4})/);
    if (m) {
      var yr = parseInt(m[1], 10);
      if (yr && yr < 1944)               return 'prewar';
      if (yr && yr >= 1945 && yr <= 1969) return 'postwar';
      if (yr && yr >= 1970)               return 'modern';
    }
  }
  // Step 1b (S153): yearMade (user-entered on personal row, or matched
  // master row that includes it). Same regex parse.
  var ym = item.yearMade;
  if (ym) {
    var m2 = String(ym).match(/(\d{4})/);
    if (m2) {
      var yr2 = parseInt(m2[1], 10);
      if (yr2 && yr2 < 1944)               return 'prewar';
      if (yr2 && yr2 >= 1945 && yr2 <= 1969) return 'postwar';
      if (yr2 && yr2 >= 1970)               return 'modern';
    }
  }
  // Step 2: fall back to internal era key.
  var eraKey = item._era || item.era;
  if (eraKey && _ERA_KEY_TO_PERIOD[eraKey]) return _ERA_KEY_TO_PERIOD[eraKey];
  // Step 3: try _tab → era via reverse ERA_TABS lookup.
  if (item._tab && typeof ERA_TABS !== 'undefined') {
    for (var ek in ERA_TABS) {
      var tabs = ERA_TABS[ek] || {};
      for (var sk in tabs) {
        if (tabs[sk] === item._tab) return _ERA_KEY_TO_PERIOD[ek] || null;
      }
    }
  }
  return null;
}
if (typeof window !== 'undefined') window._itemEraPeriod = _itemEraPeriod;

function _phState() {
  try {
    var raw = localStorage.getItem('lv_browse_filter_state');
    if (raw) {
      var st = JSON.parse(raw);
      // S151: migrate legacy era keys to time periods.
      // 'pw'/'pw_ho' → 'postwar'; everything else internal → 'modern'.
      // 'prewar' stays as-is (also the period name). 'all' → 'any'.
      if (st && st.era && st.era !== 'any' && st.era !== 'prewar'
          && st.era !== 'postwar' && st.era !== 'modern') {
        if (st.era === 'all') st.era = 'any';
        else if (st.era === 'pw' || st.era === 'pw_ho') st.era = 'postwar';
        else st.era = 'modern';
      }
      return st;
    }
  } catch(e) {}
  // Step 3b default: Any/Any/Any/Items.
  return { manufacturer: 'any', scale: 'any', era: 'any', section: 'items' };
}
function _phSave(st) {
  try { localStorage.setItem('lv_browse_filter_state', JSON.stringify(st)); } catch(e) {}
}

// Manufacturer + scale -> list of era keys. Pre-War (null scale = mixed) is
// shown under O and Standard for now — Phase 3 will split it into per-scale
// tabs, at which point this fallback can go away.
function _phErasFor(mfr, scale) {
  // S151: era is now a time period independent of mfr/scale. Always three.
  // Items with no matching mfr+scale in a given period just show empty results.
  return _ERA_PERIODS.slice();
}
// v0.9.1812 (Brad, release walk-through: a fresh account unticked S/HO/G/N
// and eleven makers in Preferences, opened the Master Catalog's Manufacturer
// picker, and every one of them was still offered): the ROWS have followed
// What I Collect since v1796 (_offShelfEras), but the three picker lists
// never asked. ONE question, the same one the rows ask: does the preference
// tick this manufacturer / scale / period? 'any', dividers and the levels
// that are not a preference axis always pass. Fail OPEN: a missing helper
// hides nothing.
function _phPrefAllows(level, id) {
  try {
    if (id == null || id === '' || id === 'any' || String(id).indexOf('own:') === 0) return true;
    if (level === 'manufacturer') {
      // dashmaker: a maker only a catalog row names (Industrial Rail) is not a
      // What I Collect choice — no tick can hide it; its rows still follow the
      // lines collected.
      var _MFs = ((typeof window !== 'undefined' && window.WHAT_I_COLLECT) || {}).MANUFACTURERS || {};
      if (!_MFs[String(id).toLowerCase()]) return true;
      return (typeof _isManufacturerEnabled !== 'function') || _isManufacturerEnabled(id);
    }
    if (level === 'scale')        return (typeof _isScaleEnabled !== 'function') || _isScaleEnabled(id);
    if (level === 'era') {
      var p = (id === 'postwar') ? 'pw' : id;             // picker says 'postwar'; the preference says 'pw'
      return (typeof _isPeriodEnabled !== 'function') || _isPeriodEnabled(p);
    }
  } catch (e) {}
  return true;
}
if (typeof window !== 'undefined') window._phPrefAllows = _phPrefAllows;

// 2026-11-24 (dashmaker): the makers the catalog's own rows name that What I
// Collect does not list (it lists one maker per tab). Read from rrMakerChoices
// — the ONE maker list — never typed here. Their display names are kept for
// _phLabelFor (a pick is stored by its lowercased name).
var _phCatMakerLabels = {};
function _phCatalogOnlyMakers(known) {
  var out = [];
  try {
    var WIC = (typeof window !== 'undefined' && window.WHAT_I_COLLECT) || {};
    var MFs = WIC.MANUFACTURERS || {};
    var k = known || {};
    var list = (typeof rrMakerChoices === 'function') ? rrMakerChoices() : [];
    // Third review: only a maker with a row ON THE SHELF — the Master Catalog's
    // own rows (state.masterData, less the catalogs What I Collect leaves off).
    // The Add screen's full-catalog copy names makers this list cannot show.
    var word = (typeof _rrMakerWord === 'function') ? _rrMakerWord : function (v) { return String(v || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
    var off = (typeof _offShelfEras === 'function') ? _offShelfEras() : null;
    var onShelf = {};
    ((typeof state !== 'undefined' && state.masterData) || []).forEach(function (r) {
      if (!r || (off && off.has && off.has(r._era))) return;
      if (r.manufacturer) onShelf[word(r.manufacturer)] = 1;
      if (r.alsoSoldAs && typeof rrAlsoSoldAsNames === 'function') rrAlsoSoldAsNames(r).forEach(function (n) { onShelf[word(n)] = 1; });
    });
    list.forEach(function (m) {
      var lc = String(m || '').trim().toLowerCase();
      if (!lc || MFs[lc]) return;
      _phCatMakerLabels[lc] = m;   // its own spelling, for a pick saved earlier too
      if (k[lc] || !onShelf[word(m)]) return;
      out.push(m);
    });
  } catch (e) {}
  return out;
}
if (typeof window !== 'undefined') window._phCatalogOnlyMakers = _phCatalogOnlyMakers;

// 2026-12-19 (addcollect; [stated] Brad 11:08 CT "If I say I collect o gauge why
// do I still have to see all the different manufacturers when I go to add
// something" → 11:15 CT "Yes" to PLAN_2026-12-19_ADD_FOLLOWS_WHAT_I_COLLECT.md):
// the Add / Want screen's Manufacturer and Scale lists ask the SAME question
// the Master Catalog's pickers ask (_phPrefAllows). ONE rule — this is its only
// caller outside the pickers; wizard.js keeps no copy of it. (The Era list keeps
// all three: the found-as "Show it" may set any era.)
//   level  'manufacturer' | 'scale'
//   values the full list, as the drop-down shows it (maker names, scale words)
//   keep   a value always kept — the pick the Add screen remembered
// Never chosen What I Collect → everything (rrCollectEverChosen). Fails OPEN: a
// missing helper, an error, or nothing left → the full list.
function rrAddPrefNarrow(level, values, keep) {
  var all = Array.isArray(values) ? values.slice() : [];
  try {
    if (typeof rrCollectEverChosen === 'function' && !rrCollectEverChosen()) return all;
    if (typeof _phPrefAllows !== 'function') return all;
    var MFs = ((typeof window !== 'undefined' && window.WHAT_I_COLLECT) || {}).MANUFACTURERS || {};
    var lineMakers = null, catOnly = null;
    var out = all.filter(function (v) {
      if (keep && v === keep) return true;
      var lc = String(v == null ? '' : v).trim().toLowerCase();
      if (!lc) return true;
      if (level === 'manufacturer') {
        if (MFs[lc]) return _phPrefAllows('manufacturer', lc);
        // a collected line's own maker, spelled as its tab spells it
        if (!lineMakers) lineMakers = (typeof _getEnabledManufacturers === 'function') ? _getEnabledManufacturers() : [];
        if (lineMakers.indexOf(lc) >= 0) return true;
        // a maker only catalog rows name: kept when a row on a collected catalog names it
        if (!catOnly) { catOnly = {}; _phCatalogOnlyMakers({}).forEach(function (m) { catOnly[String(m).trim().toLowerCase()] = 1; }); }
        return !!catOnly[lc];
      }
      if (level === 'scale') return _phPrefAllows('scale', lc);
      return true;
    });
    return out.length ? out : all;
  } catch (e) { return all; }
}
if (typeof window !== 'undefined') window.rrAddPrefNarrow = rrAddPrefNarrow;

// Manufacturer -> list of scale ids that have at least one era available.
function _phScalesFor(mfr) {
  // Step 3b: mfr='any' -> all scales across all manufacturers.
  var WIC = (typeof window !== 'undefined' && window.WHAT_I_COLLECT) || {};
  var SCs = WIC.SCALES || {};
  if (mfr === 'any') return Object.keys(SCs);
  var out = [];
  Object.keys(SCs).forEach(function(sid) {
    if (_phErasFor(mfr, sid).length > 0) out.push(sid);
  });
  return out;
}

// Section keys that exist as browseable tabs (boxes / companions are sheets but not tabs).
var _PH_NON_TAB_SECTIONS = { boxes: 1, companions: 1 };

// S151: era can be a time period (prewar/postwar/modern) or 'any'. Return
// the union of sections across internal eras that fall in that period.
//
// v0.9.1158 — DERIVED, no longer hand-written. This was a second copy of
// _ERA_KEY_TO_PERIOD, inverted, and the two had already drifted apart: the map
// above knew about Atlas O and Weaver while this one had never heard of Menards,
// RMT, 3rd Rail, K-Line, Williams, USA Trains, LGB or Atlas HO/N/Z. Two tables
// that must agree, maintained by hand, will always drift — so this one is now
// computed from the other (project rule 3: one source of truth). Adding an era
// above is now the whole job.
var _PERIOD_TO_INTERNAL_ERAS = (function () {
  var inv = { prewar: [], postwar: [], modern: [] };
  Object.keys(_ERA_KEY_TO_PERIOD).forEach(function (k) {
    var p = _ERA_KEY_TO_PERIOD[k];
    if (inv[p]) inv[p].push(k);
  });
  return inv;
})();
function _phSectionsFor(era) {
  if (typeof ERA_TABS !== 'object' || !ERA_TABS) return ['items'];
  // Period value: union across all internal eras in that period.
  if (_PERIOD_TO_INTERNAL_ERAS[era]) {
    var seen = {};
    _PERIOD_TO_INTERNAL_ERAS[era].forEach(function(k) {
      if (ERA_TABS[k]) Object.keys(ERA_TABS[k]).forEach(function(s) {
        if (!_PH_NON_TAB_SECTIONS[s]) seen[s] = 1;
      });
    });
    // v0.9.2005: the Service Manual checklist is a section of its period
    // (config.js RR_SERVICE_MANUAL) — not an ERA_TABS key, because it is not
    // a catalog tab the loaders read.
    if (typeof RR_SERVICE_MANUAL !== 'undefined' && RR_SERVICE_MANUAL.PERIOD === era) seen[RR_SERVICE_MANUAL.SECTION] = 1;
    return Object.keys(seen);
  }
  // 'any' or fallback: union across ALL real eras.
  var seen2 = {};
  Object.keys(ERA_TABS).forEach(function(k) {
    if (k === 'all') return;
    Object.keys(ERA_TABS[k] || {}).forEach(function(s) {
      if (!_PH_NON_TAB_SECTIONS[s]) seen2[s] = 1;
    });
  });
  if (typeof RR_SERVICE_MANUAL !== 'undefined') seen2[RR_SERVICE_MANUAL.SECTION] = 1;   // v0.9.2005
  return Object.keys(seen2).length ? Object.keys(seen2) : ['items'];
}

// ERA_TABS section key <-> browse-tab DOM id key.
var _PH_SECTION_TO_TAB = {
  items: 'items', sets: 'sets', catalogs: 'catalogs',
  science: 'science', construction: 'construction', paper: 'paper',
  other: 'other', serviceTools: 'service', instrSheets: 'is',
};
// v0.9.1915 (Brad: "items should not have an x by it … it tells you what type
// of item you are entering"): the words a collector reads for each catalog
// section. ONE map; _phLabelFor('section', …) is the only reader. A section
// missing here is spelled out from its key ("serviceTools" -> "Service Tools")
// rather than shown raw.
var _PH_SECTION_LABELS = {
  items: 'Items', sets: 'Sets', catalogs: 'Catalogs', science: 'Science',
  construction: 'Construction', paper: 'Paper', other: 'Other',
  serviceTools: 'Service Tools', instrSheets: 'Instruction Sheets',
};
var _PH_TAB_TO_SECTION = {
  items: 'items', sets: 'sets', catalogs: 'catalogs',
  science: 'science', construction: 'construction', paper: 'paper',
  other: 'other', service: 'serviceTools', is: 'instrSheets',
};
// v0.9.2005: the Service Manual checklist's keys and words come from its one
// definition (config.js RR_SERVICE_MANUAL), never typed here.
if (typeof RR_SERVICE_MANUAL !== 'undefined') {
  _PH_SECTION_TO_TAB[RR_SERVICE_MANUAL.SECTION] = RR_SERVICE_MANUAL.BROWSE_TAB;
  _PH_TAB_TO_SECTION[RR_SERVICE_MANUAL.BROWSE_TAB] = RR_SERVICE_MANUAL.SECTION;
  _PH_SECTION_LABELS[RR_SERVICE_MANUAL.SECTION] = RR_SERVICE_MANUAL.LABEL;
}

function _phLabelFor(level, id) {
  var WIC = (typeof window !== 'undefined' && window.WHAT_I_COLLECT) || {};
  // Step 3b: 'any' is the explicit wildcard. Each level has its own label.
  if (id === 'any') {
    if (level === 'manufacturer') return 'Any Manufacturer';
    if (level === 'scale')        return 'Any Scale';
    if (level === 'era')          return 'Any Era';
  }
  if (level === 'manufacturer') {
    if (WIC.MANUFACTURERS && WIC.MANUFACTURERS[id] && WIC.MANUFACTURERS[id].label) return WIC.MANUFACTURERS[id].label;
    // dashmaker: a maker a catalog row names (Industrial Rail) — its own spelling
    if (!_phCatMakerLabels[id]) _phCatalogOnlyMakers();
    return _phCatMakerLabels[id] || id;
  }
  if (level === 'scale')        return (WIC.SCALES && WIC.SCALES[id] && WIC.SCALES[id].label) || id;
  if (level === 'era')          return _ERA_PERIOD_LABELS[id] || id;
  if (level === 'section') {
    if (!id) return _PH_SECTION_LABELS.items;
    if (_PH_SECTION_LABELS[id]) return _PH_SECTION_LABELS[id];
    var _sp = String(id).replace(/([a-z])([A-Z])/g, '$1 $2');
    return _sp.charAt(0).toUpperCase() + _sp.slice(1);
  }
  return id;
}

function _renderHierarchyChips() {
  var host = document.getElementById('hierarchy-chips');
  if (!host) return;
  var st = _phState();
  // Step 2: sync chip state to live _currentEra + active browse tab so the
  // chip row reflects whatever the old dropdown / tab strip is showing.
  // 'all' meta-era stays as-is (no single mfr/scale/era maps to it).
  try {
    if (typeof _currentEra !== 'undefined' && _currentEra && _currentEra !== 'all'
        && typeof ERAS !== 'undefined' && ERAS[_currentEra]) {
      var WIC = (typeof window !== 'undefined' && window.WHAT_I_COLLECT) || {};
      var ETS = WIC.ERA_TO_SCALE || {};
      var liveMfr = (ERAS[_currentEra].manufacturer || '').toLowerCase();
      var liveScale = ETS[_currentEra];
      if (liveMfr) st.manufacturer = liveMfr;
      if (liveScale) st.scale = liveScale;
      // mixed-scale (null) keeps prior scale chip value
      st.era = _currentEra;
    }
    if (typeof state !== 'undefined' && state && state._browseTab) {
      var tabSec = _PH_TAB_TO_SECTION[state._browseTab] || state._browseTab;
      st.section = tabSec;
    }
    _phSave(st);
  } catch(e) {}
  // ── v0.9.1546: the filter bar, reworked (Brad) ────────────────────────
  // What was wrong: six dropdowns, two checkboxes and a search box all at one
  // weight, and an OFF filter ("Any Manufacturer") looking exactly like an ON
  // one ("Lionel"). You could not tell at a glance what was actually
  // filtering, and the row wrapped by accident rather than by design.
  //
  // Now: an ON filter is a solid BLUE pill carrying its own \u00d7 (blue, not
  // the app accent — orange already means "for sale" elsewhere). An OFF one
  // is a quiet outlined chip named for the thing itself: "Maker", not "Any
  // Manufacturer". The rarely-used ones live behind More, which carries a
  // count so nothing hides silently. Clear-all only exists when there is
  // something to clear.
  var _FON = '#1f6391';   // the one blue: an active filter (v0.9.1852: the deep link blue, a FILL so a literal — white reads 6.3, was 4.3)
  var chipIdle = 'height:30px;padding:0 0.7rem;border-radius:999px;border:1.5px solid var(--border);'
               + 'background:var(--bg-card);color:var(--text-mid);font-family:var(--font-body);'
               + 'font-size:0.78rem;font-weight:600;cursor:pointer;display:inline-flex;'
               + 'align-items:center;gap:0.25rem;line-height:1;white-space:nowrap';
  // v0.9.1915: the Section selector — square-ish corners and full-strength
  // words so it never reads as a filter pill (round, blue, ×) or an idle chip.
  var chipSection = 'height:30px;padding:0 0.75rem;border-radius:7px;border:1.5px solid var(--text-mid);'
               + 'background:var(--bg-card);color:var(--text);font-family:var(--font-body);'
               + 'font-size:0.8rem;font-weight:700;cursor:pointer;display:inline-flex;'
               + 'align-items:center;gap:0.25rem;line-height:1;white-space:nowrap';
  var chipOn   = 'height:30px;padding:0 0.5rem 0 0.7rem;border-radius:999px;border:1.5px solid ' + _FON + ';'
               + 'background:' + _FON + ';color:#fff;font-family:var(--font-body);'
               + 'font-size:0.78rem;font-weight:600;cursor:pointer;display:inline-flex;'
               + 'align-items:center;gap:0.3rem;line-height:1;white-space:nowrap';
  var _phOwned = !!(typeof state !== 'undefined' && state && state.filters && state.filters.owned);
  var _isSet = function (v) {
    return !!v && v !== 'any' && v !== 'items' && String(v).indexOf('Any ') !== 0 && String(v).indexOf('All ') !== 0;
  };
  // An active pill: its own \u00d7 clears just that one, without touching the rest.
  // 2026-12-26 (filteron): on a phone this row is inside the Filters window, so the
  // Filters button on the page repeats these same words — taken from here, never
  // worked out a second time.
  var _onWords = [];
  var _pillOn = function (label, clearFn, openFn) {
    _onWords.push(String(label == null ? '' : label));
    return '<span style="' + chipOn + '">' +
      '<button type="button" onclick="' + openFn + '" style="border:none;background:none;color:#fff;font:inherit;cursor:pointer;padding:0">' +
      _rrEscAttr(label) + '</button>' +
      '<button type="button" title="Clear this filter" onclick="' + clearFn + '" ' +
      'style="border:none;background:none;color:#fff;font-size:0.95rem;line-height:1;cursor:pointer;padding:0 0.1rem;opacity:0.85">\u00d7</button></span>';
  };
  var _pillIdle = function (label, openFn) {
    return '<button type="button" class="ph-idle" style="' + chipIdle + '" onclick="' + openFn + '">' +
      _rrEscAttr(label) + ' \u25be</button>';
  };

  var st2 = _phState();
  var onCount = 0, html = '';

  // 1. The three that matter most, in the order a collector thinks.
  var _mainLevels = [
    { key: 'manufacturer', idle: 'Maker' },
    { key: 'scale',        idle: 'Scale' },
    { key: 'era',          idle: 'Era'   },
  ];
  // v0.9.1915 (Brad): Section is NOT a filter. It is which part of the catalog
  // you are looking at — there is always exactly one — so it is drawn first, as
  // a selector ("Items ▾"), with no × and never counted by Clear. Its old pill
  // could not be cleared anyway (× "reset" to Items, where you already were),
  // and because the label "Items" never matched the 'items' it was compared
  // with, it always counted as a filter — so Clear showed with nothing set.
  // Not on My Collection (v0.9.1295: the Show chips are the filter there).
  if (!_phOwned) {
    html += '<button type="button" class="ph-section" title="Which part of the catalog you are looking at — tap to switch" '
      + 'onclick="_openLevelPicker(\'section\')" style="' + chipSection + '">'
      + _rrEscAttr(_phLabelFor('section', st2.section)) + ' \u25be</button>';
  }
  _mainLevels.forEach(function (lv) {
    var lbl = _phLabelFor(lv.key, st2[lv.key]);
    if (lv.key === 'manufacturer' && state.filters.ownMaker) lbl = state.filters.ownMaker;
    var on = _isSet(lbl) || (lv.key === 'manufacturer' && !!state.filters.ownMaker);
    if (on) { onCount++; html += _pillOn(lbl, "_phClearOne('" + lv.key + "')", "_openLevelPicker('" + lv.key + "')"); }
    else html += _pillIdle(lv.idle, "_openLevelPicker('" + lv.key + "')");
  });

  // 2. Type — the one filter Brad kept on My Collection (v0.9.1295).
  if (st2.section === 'items' || _phOwned) {
    var _ftSel2 = document.getElementById('filter-type');
    var _tVal2 = _ftSel2 ? _ftSel2.value : '';
    // v0.9.1878: the pill wears the option's own words ("📄 Paper Items",
    // "Paper / Box / Misc"), not the value behind it ("Paper Item", "Paper").
    var _tTxt2 = _tVal2;
    try { var _oSel = _ftSel2 && _ftSel2.options[_ftSel2.selectedIndex]; if (_oSel && _oSel.value === _tVal2 && (_oSel.textContent || '').trim()) _tTxt2 = _oSel.textContent.trim(); } catch (eTx) {}
    // 2026-11-22 (mysetsfilter): while the My Sets list is on screen the pill
    // says "Sets"; its × (→ _setHierarchyChoice('type','')) goes back to the items.
    if (_phOwned && state._browseTab === 'sets') { onCount++; html += _pillOn(RR_OWN_SETS.typeLine, "_phClearOne('type')", "_openLevelPicker('type')"); }
    else if (_tVal2) { onCount++; html += _pillOn(_tTxt2, "_phClearOne('type')", "_openLevelPicker('type')"); }
    // v0.9.2037 ([stated] Brad: the group "should just be under types"): a
    // dashboard card's group — Sets, Engines, Freight … — is worn by the Type
    // pill itself, never a chip of its own. Its × clears the group; the pill
    // still opens the Type list, and a pick there replaces the group.
    else if (_phOwned && state.filters.group) { onCount++; html += _pillOn(state.filters.group, "_phClearOne('group')", "_openLevelPicker('type')"); }
    else html += _pillIdle('Type', "_openLevelPicker('type')");
  }

  // 3. Everything quieter, behind one door. Brad: "fold it into more."
  if (_phOwned) {
    var moreOn = 0;
    if (state.filters.subCollection) moreOn++;
    if (state.filters.subType) moreOn++;
    if (state.filters.imported === 'imported') moreOn++;
    if (state.filters.needsDetails === 'needs') moreOn++;
    onCount += moreOn;
    // The active ones still show as pills — folded away is not the same as hidden.
    if (state.filters.subCollection) html += _pillOn(state.filters.subCollection, "_phClearOne('subCollection')", "_openLevelPicker('subCollection')");
    if (state.filters.subType) html += _pillOn(state.filters.subType, "_phClearOne('subType')", "_openLevelPicker('subType')");
    if (state.filters.imported === 'imported') html += _pillOn('Imported', "_phClearOne('imported')", "_phMoreMenu(event)");
    if (state.filters.needsDetails === 'needs') html += _pillOn('Needs details', "_phClearOne('needsDetails')", "_phMoreMenu(event)");
    html += '<button type="button" class="ph-idle" style="' + chipIdle + '" onclick="_phMoreMenu(event)">More' +
      (moreOn ? ' <span style="background:' + _FON + ';color:#fff;border-radius:999px;padding:0 0.35rem;font-size:0.68rem">' + moreOn + '</span>' : '') +
      ' \u25be</button>';
  }

  // 4. Clear-all, only when there is something to clear.
  if (onCount) {
    html += '<button type="button" class="ph-clear" title="Clear all filters" onclick="_clearHierarchyFilters()" ' +
      'style="height:30px;padding:0 0.7rem;border-radius:999px;border:1.5px solid var(--border);' +
      'background:var(--bg-card);color:var(--text-dim);font-size:0.75rem;font-weight:600;cursor:pointer;' +
      'font-family:var(--font-body);white-space:nowrap">Clear</button>';
  }

  // 5. Narrow screens: one Filters button instead of the idle chips. The CSS
  //    hides .ph-idle and shows this; the active pills stay visible either way.
  html += '<button type="button" id="ph-filters-btn" style="' + chipIdle + ';display:none" onclick="_phMoreMenu(event, true)">' +
    '\u2637 Filters' + (onCount ? ' <span style="background:' + _FON + ';color:#fff;border-radius:999px;padding:0 0.35rem;font-size:0.68rem">' + onCount + '</span>' : '') + '</button>';

  host.innerHTML = html;
  window._rrFiltersOn = _onWords;
  try { _rrFilterBtnSync(); } catch (eFo) {}
}
function _rrEscAttr(v) {
  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}
// Clear ONE filter. Each pill's \u00d7 leaves every other filter alone.
//
// v0.9.1546: this hands the chip levels back to _setHierarchyChoice rather
// than writing the state itself. That function owns the cascade — clearing a
// maker may invalidate the scale and era beneath it — and owns the era switch
// and re-render. A second copy of those rules here would drift within weeks;
// this project has already paid for that mistake more than once.
function _phClearOne(which) {
  if (which === 'manufacturer') {
    try { state.filters.ownMaker = ''; } catch (e) {}
    if (typeof _setHierarchyChoice === 'function') return _setHierarchyChoice('manufacturer', 'any');
  }
  if (which === 'scale' || which === 'era') {
    if (typeof _setHierarchyChoice === 'function') return _setHierarchyChoice(which, 'any');
  }
  // (v0.9.1915: no 'section' here — the Section selector has no ×.)
  if (which === 'type') {
    if (typeof _setHierarchyChoice === 'function') return _setHierarchyChoice('type', '');
  }
  // The rest are plain flags on state.filters with no cascade of their own.
  try {
    if (which === 'subCollection') state.filters.subCollection = '';
    else if (which === 'subType') state.filters.subType = '';
    else if (which === 'imported') state.filters.imported = '';
    else if (which === 'needsDetails') state.filters.needsDetails = '';
    else if (which === 'group') state.filters.group = '';   // v0.9.2037
    state.currentPage = 1;
  } catch (e) {}
  if (typeof renderBrowse === 'function') renderBrowse();
  _renderHierarchyChips();
}
// The More menu — and, on a narrow screen, the whole filter set.
function _phMoreMenu(ev, includeMain) {
  if (ev) ev.stopPropagation();
  var old = document.getElementById('ph-more-menu'); if (old) old.remove();
  var box = document.createElement('div');
  box.id = 'ph-more-menu';
  box.style.cssText = 'position:fixed;z-index:9800;background:var(--surface);border:1px solid var(--border);' +
    'border-radius:10px;box-shadow:0 8px 28px rgba(0,0,0,0.4);padding:0.35rem;min-width:210px;max-height:70vh;max-height:70dvh;overflow:auto';
  var rowCss = 'display:flex;align-items:center;justify-content:space-between;gap:0.6rem;width:100%;' +
    'background:none;border:none;color:var(--text);font-family:var(--font-body);font-size:0.85rem;' +
    'padding:0.45rem 0.6rem;border-radius:7px;cursor:pointer;text-align:left';
  var html = '';
  if (includeMain) {
    [['manufacturer', 'Maker'], ['scale', 'Scale'], ['era', 'Era'], ['type', 'Type']].forEach(function (p) {
      html += '<button type="button" style="' + rowCss + '" onclick="document.getElementById(\'ph-more-menu\').remove();_openLevelPicker(\'' + p[0] + '\')">' +
        p[1] + ' <span style="color:var(--text-dim)">\u203a</span></button>';
    });
    html += '<div style="height:1px;background:var(--border);margin:0.25rem 0"></div>';
  }
  var _vals = (typeof _phOwnValues === 'function') ? _phOwnValues : function () { return {}; };
  if (Object.keys(_vals('subCollection')).length) {
    html += '<button type="button" style="' + rowCss + '" onclick="document.getElementById(\'ph-more-menu\').remove();_openLevelPicker(\'subCollection\')">' +
      'Groups <span style="color:var(--text-dim)">\u203a</span></button>';
  }
  if (Object.keys(_vals('subType')).length) {
    html += '<button type="button" style="' + rowCss + '" onclick="document.getElementById(\'ph-more-menu\').remove();_openLevelPicker(\'subType\')">' +
      'Sub types <span style="color:var(--text-dim)">\u203a</span></button>';
  }
  var hasImported = false, ndCount = 0;
  try {
    Object.values(state.personalData || {}).forEach(function (p) {
      if (!p || !p.owned) return;
      if (p.importBatch) hasImported = true;
      if (!p.manufacturer || !p.itemType || (String(p.era || '') === 'Manual' && !p.yearMade)) ndCount++;
    });
  } catch (e) {}
  // v0.9.1878 (the filter audit): the number beside Needs details counted the
  // whole sheet; it is now what the list shows when the flag is turned on,
  // under the chips in force — asked of the list-builder like every other
  // picker number (v0.9.1798). Imported only gets the same number. A flag
  // that would show nothing here is dimmed, not a dead click.
  var _fc = (typeof _phFlagCounts === 'function') ? _phFlagCounts() : null;
  var _flagRow = function (key, word, on, n) {
    var dead = (_fc && !on && !n);
    var num = (_fc && !on) ? '<span style="color:var(--text-dim)">' + Number(n || 0).toLocaleString() + '</span>' : '<span>' + (on ? '\u2713' : '') + '</span>';
    return '<button type="button" style="' + rowCss + (dead ? ';opacity:0.45;cursor:default' : '') + '"' +
      (dead ? ' disabled title="Nothing under the filters in force"' : ' onclick="_phToggleFlag(\'' + key + '\')"') + '>' + word + ' ' + num + '</button>';
  };
  if (hasImported) html += _flagRow('imported', 'Imported only', state.filters.imported === 'imported', _fc ? _fc.imported : 0);
  if (ndCount) html += _flagRow('needsDetails', 'Needs details', state.filters.needsDetails === 'needs', _fc ? _fc.needs : ndCount);
  if (!html) html = '<div style="padding:0.5rem 0.6rem;font-size:0.82rem;color:var(--text-dim)">Nothing else to filter by yet.</div>';
  box.innerHTML = html;
  document.body.appendChild(box);
  try {
    var r = ev && ev.currentTarget ? ev.currentTarget.getBoundingClientRect() : { bottom: 120, left: 20 };
    box.style.top = Math.min(window.innerHeight - box.offsetHeight - 12, r.bottom + 6) + 'px';
    box.style.left = Math.max(8, Math.min(window.innerWidth - box.offsetWidth - 8, r.left)) + 'px';
  } catch (e) {}
  setTimeout(function () {
    document.addEventListener('click', function _c(e2) {
      if (box.contains(e2.target)) return;
      box.remove(); document.removeEventListener('click', _c, true);
    }, true);
  }, 0);
}
// v0.9.1878: the two More flags, counted where the list is — the same count
// request every picker uses. { imported, needs } or null when it cannot ask.
function _phFlagCounts() {
  try {
    if (!state.filters.owned || typeof _rrBrowseCore !== 'function') return null;
    var cur = _phState(), om = state.filters.ownMaker || '';
    var out = _rrBrowseCore({
      level: 'flags', clearType: state.filters.type || '', clearOwnMaker: om, clearChips: cur,
      clearF: { imported: '', needsDetails: '' },
      variants: [
        { id: 'imported', chips: cur, ownMaker: om, f: { imported: 'imported', needsDetails: state.filters.needsDetails || '' } },
        { id: 'needs',    chips: cur, ownMaker: om, f: { needsDetails: 'needs', imported: state.filters.imported || '' } },
      ],
    });
    return out ? { imported: out.imported || 0, needs: out.needs || 0 } : null;
  } catch (e) { console.warn('[flag counts]', e); return null; }
}
function _phToggleFlag(which) {
  var on = which === 'imported' ? (state.filters.imported === 'imported') : (state.filters.needsDetails === 'needs');
  if (which === 'imported') state.filters.imported = on ? '' : 'imported';
  else state.filters.needsDetails = on ? '' : 'needs';
  state.currentPage = 1;
  var box = document.getElementById('ph-more-menu'); if (box) box.remove();
  if (typeof renderBrowse === 'function') renderBrowse();
  _renderHierarchyChips();
}
// The search box's own clear.
function _rrClearBrowseSearch() {
  var inp = document.getElementById('browse-search');
  if (!inp) return;
  inp.value = '';
  if (typeof onPageSearch === 'function') onPageSearch('', 'browse');
  var x = document.getElementById('browse-search-clear');
  if (x) x.style.display = 'none';
  inp.focus();
}
if (typeof window !== 'undefined') {
  window._phClearOne = _phClearOne;
  window._phMoreMenu = _phMoreMenu;
  window._phToggleFlag = _phToggleFlag;
  window._rrClearBrowseSearch = _rrClearBrowseSearch;
}

// v0.9.649 (Brad): one-tap reset of the whole filter hierarchy.
function _clearHierarchyFilters() {
  // 2026-11-22 (mysetsfilter): the Type pill says "Sets" while My Sets is the
  // list, so Clear counts it — and clears it: back to the item list first
  // (which also takes My Sets' Back step off), then the filters as always.
  if (state.filters && state.filters.owned && state._browseTab === 'sets' && typeof renderBrowseTab === 'function') renderBrowseTab('items');
  var st = _phState();
  // v0.9.1915 (Brad): Clear clears FILTERS. The section you are looking at
  // is not one, so it stays where it is.
  st.manufacturer = 'any'; st.scale = 'any'; st.era = 'any';
  try { state.filters.ownMaker = ''; state.filters.subCollection = ''; state.filters.subType = ''; state.filters.group = '';   // v0.9.1513/1521/2037
    state.filters.imported = ''; state.filters.needsDetails = ''; } catch (eOM) {}   // 2026-12-26 (filteron): counted by Clear, so cleared by it
  _phSave(st);
  var _ftSel = document.getElementById('filter-type');
  if (_ftSel) _ftSel.value = '';
  // v0.9.1298 (Brad: "need it to auto update the list when you hit x to
  // clear filters"). Clearing the SELECT is not clearing the FILTER — the
  // list renders off state.filters.type, which kept its old value, so the ✕
  // reset the chips while the rows stayed filtered. One fact, two answers,
  // the exact bug family this project keeps finding. Sync the state the same
  // way applyFilters does, then the re-render below shows the honest list.
  if (typeof state !== 'undefined' && state && state.filters) {
    state.filters.type = '';
    state.currentPage = 1;
  }
  // Reuse the normal choice flow for its era-switch + re-render side effects.
  _setHierarchyChoice('manufacturer', 'any');
}
if (typeof window !== 'undefined') window._clearHierarchyFilters = _clearHierarchyFilters;

// v0.9.1512: what the USER actually owns, for the collection filters.
// field is a personalData field name ('manufacturer' | 'itemType').
function _phOwnValues(field) {
  var out = {};
  try {
    Object.values(state.personalData || {}).forEach(function (p) {
      var v = p && p[field] ? String(p[field]).trim() : '';
      if (v) out[v] = (out[v] || 0) + 1;
    });
  } catch (e) {}
  return out;
}
// v0.9.1528 (Brad: "your Type filter now has two vocabularies in it").
// The user's own types are now folded through the SAME bucketer the catalog
// rows use, one row at a time — per row, not per string, because a row typed
// simply "Engine" needs its description to land in Diesel or Steam. What
// comes back is the label the filter actually compares against, so counts are
// right and a type stops appearing twice.
function _phOwnTypeValues() {
  var out = {};
  try {
    Object.values(state.personalData || {}).forEach(function (p) {
      if (!p) return;
      // ── v0.9.1797 (Brad: "caboose says 2 next to it but i got 38") ────────
      // The count read the type STORED on the personal row; the list and the
      // filter read the CATALOG row's type (v0.9.798: the catalog decides the
      // type whenever the item is in it). 36 of his cabooses have a blank
      // stored type — correct, the catalog supplies it — so the picker counted
      // 2 and the filter showed 38. Count what the filter will compare: the
      // catalog row this owned row resolves to, through the one resolver, with
      // the row itself as the hint. Off-catalog and manual rows keep the path
      // below. Same population as the list: owned, companions folded away.
      if (!p.owned) return;
      if (typeof _isCollectionCompanion === 'function' && _isCollectionCompanion(p)) {
        // exactly the list's own rule for companions (boxes, sheets, grouped rows)
        if (/-(BOX|MBOX|IS)$/i.test(String(p.itemNum || ''))) return;
        if (typeof _grpFoldActive === 'function' ? _grpFoldActive() : true) return;
      }
      var _cm = null;
      if (String(p.era || '') !== 'Manual' && typeof findMaster === 'function') {
        try { _cm = findMaster(p.itemNum, p.variation || '', p); } catch (eCM) {}
      }
      if (_cm && typeof getTypeBucketLabel === 'function') {
        var _cl = getTypeBucketLabel(_cm);
        if (_cl) { out[_cl] = (out[_cl] || 0) + 1; return; }
      }
      var t = String(p.itemType || '').trim();
      if (!t) return;
      var lbl = t;
      if (typeof getTypeBucketLabel === 'function') {
        lbl = getTypeBucketLabel({
          itemType: t,
          subType: p.subType || '',
          description: p.description || p.yourDescription || '',
          itemNum: p.itemNum || '',
          _personalOnly: true,        // don't let the by-number overrides win
        }) || t;
      }
      out[lbl] = (out[lbl] || 0) + 1;
    });
  } catch (e) {}
  return out;
}
// Step 3b cascade, in ONE place (v0.9.1798) — the picker's counts must
// predict exactly the chips a pick will leave behind, so the pick and the
// prediction share this.
//   * Picking 'any' at any level: no cascade reset. Keep other levels.
//   * Picking specific value: only reset descendants if they're now invalid.
function _phCascade(st, level, value) {
  st = Object.assign({}, st || {});
  st[level] = value;
  if (level === 'manufacturer' && value !== 'any') {
    if (st.scale !== 'any' && _phScalesFor(value).indexOf(st.scale) < 0) st.scale = 'any';
    if (st.era !== 'any' && _phErasFor(value, st.scale).indexOf(st.era) < 0) st.era = 'any';
  } else if (level === 'scale' && value !== 'any') {
    if (st.era !== 'any' && _phErasFor(st.manufacturer, value).indexOf(st.era) < 0) st.era = 'any';
  } else if (level === 'era' && value !== 'any') {
    var se3 = _phSectionsFor(value);
    if (se3.indexOf(st.section) < 0) st.section = se3[0] || 'items';
  }
  return st;
}

// ── v0.9.1798 (Brad: "yes") — THE NUMBER BESIDE AN OPTION IS WHAT PICKING IT
// SHOWS, with every other chip kept. Asked of the list-builder itself
// (_rrBrowseCore's count request), never re-derived here. Returns
// { optionId: rows } or null — null means "could not ask", and the picker
// then shows NO number rather than a guessed one.
function _phChipCounts(level, options) {
  try {
    if (!state.filters.owned || typeof _rrBrowseCore !== 'function') return null;
    if (['manufacturer', 'scale', 'era', 'type', 'subCollection', 'subType'].indexOf(level) < 0) return null;
    var cur = _phState();
    var req = { level: level, clearType: state.filters.type || '', clearOwnMaker: state.filters.ownMaker || '', clearChips: cur, variants: [] };
    if (level === 'type') {
      req.clearType = ''; req.clearF = { group: '' };   // v0.9.2037: a pick replaces the group, so the numbers are counted without it
      // 2026-12-04 (bulkedittypes): a category line is counted as its pick filters — the group, no type
      (options || []).forEach(function (o) {
        if (!o || o.divider || !o.group) return;
        req.variants.push({ id: o.id, chips: cur, ownMaker: state.filters.ownMaker || '', f: { group: o.group } });
      });
    }
    else if (level === 'subCollection' || level === 'subType') {
      // v0.9.1799: the "More" chip's two lists. Same question, same asker.
      var _cf = {}; _cf[level] = ''; req.clearF = _cf;
      (options || []).forEach(function (o) {
        if (!o || o.divider) return;
        var _vf = {}; _vf[level] = o.id;
        req.variants.push({ id: o.id, chips: cur, ownMaker: state.filters.ownMaker || '', f: _vf });
      });
    }
    else {
      var cleared = Object.assign({}, cur); cleared[level] = 'any';
      req.clearChips = cleared;
      if (level === 'manufacturer') req.clearOwnMaker = '';
      (options || []).forEach(function (o) {
        if (!o || o.divider || o.id === '' ) return;
        var own = (level === 'manufacturer' && String(o.id).indexOf('own:') === 0);
        req.variants.push({
          id: o.id,
          chips: own ? cleared : _phCascade(cur, level, o.id),
          ownMaker: own ? String(o.id).slice(4) : (level === 'manufacturer' ? '' : (state.filters.ownMaker || '')),
        });
      });
    }
    return _rrBrowseCore(req);
  } catch (e) { console.warn('[picker counts]', e); return null; }
}

function _openLevelPicker(level) {
  var st = _phState();
  var options = [];
  var WIC = (typeof window !== 'undefined' && window.WHAT_I_COLLECT) || {};
  if (level === 'manufacturer') {
    // Step 3b: 'Any Manufacturer' first.
    options.push({ id: 'any', label: 'Any Manufacturer' });
    var MFs = WIC.MANUFACTURERS || {};
    var _catalogLabels = {};
    Object.keys(MFs).forEach(function(k) {
      var _lbl = MFs[k].label;
      _catalogLabels[String(_lbl).toLowerCase()] = 1;
      _catalogLabels[String(k).toLowerCase()] = 1;
      options.push({ id: k, label: _lbl });
    });
    // 2026-11-24 (dashmaker, PLAN_2026-11-24_DASH_AND_INDUSTRIAL_RAIL item 4):
    // the MASTER CATALOG also offers every maker a catalog row names itself
    // (Industrial Rail, KMT, Crown Model Products … on Other O Brands) — the
    // SAME list the Add screen uses (rrMakerChoices, app.js). Each is picked by
    // its lowercased name, which is what _manufacturerOfItem returns for its rows.
    if (!state.filters.owned) {
      var _catOnly = _phCatalogOnlyMakers(_catalogLabels);
      if (_catOnly.length) {
        options.push({ id: '__divider', label: 'More makers in the catalog', divider: true });
        _catOnly.forEach(function (m) { _catalogLabels[m.toLowerCase()] = 1; options.push({ id: m.toLowerCase(), label: m }); });
      }
    }
    // v0.9.1512 (Brad, live: Scott owns Micro-Trains, Ertl, First Gear,
    // Die-cast Masters... none of which could EVER be filtered to, because
    // this list came only from the catalog). In MY COLLECTION the list is
    // the catalog's makers PLUS the ones the user actually owns, grouped
    // under a divider so it stays obvious which the catalog knows.
    if (state.filters.owned) {
      var _own = _phOwnValues('manufacturer');
      var _extra = Object.keys(_own).filter(function (m) { return !_catalogLabels[m.toLowerCase()]; });
      if (_extra.length) {
        options.push({ id: '__divider', label: 'Also in your collection', divider: true });
        _extra.sort(function (a, b) { return _own[b] - _own[a] || a.localeCompare(b); })
          .forEach(function (m) { options.push({ id: 'own:' + m, label: m }); });
      }
    }
  } else if (level === 'scale') {
    options.push({ id: 'any', label: 'Any Scale' });
    _phScalesFor(st.manufacturer).forEach(function(sid) {
      options.push({ id: sid, label: _phLabelFor('scale', sid) });
    });
  } else if (level === 'era') {
    options.push({ id: 'any', label: 'Any Era' });
    _phErasFor(st.manufacturer, st.scale).forEach(function(eid) {
      options.push({ id: eid, label: _phLabelFor('era', eid) });
    });
  } else if (level === 'section') {
    _phSectionsFor(st.era).forEach(function(s) {
      options.push({ id: s, label: _phLabelFor('section', s) });
    });
  } else if (level === 'subCollection' || level === 'subType') {
    options.push({ id: '', label: (level === 'subCollection') ? 'All Groups' : 'All Sub Types' });
    var _vals = _phOwnValues(level);
    Object.keys(_vals).sort(function (a, b) { return _vals[b] - _vals[a] || a.localeCompare(b); })
      .forEach(function (v) { options.push({ id: v, label: v }); });   // v0.9.1799: the number comes from _phChipCounts below
  } else if (level === 'type') {
    // 2026-12-04 (bulkedittypes; customer Tony's Main Type > Sub Type, [stated] Brad 22:04 CT "yes"): in My
    // Collection the Type list opens with the CATEGORIES — the Dashboard's groups, the same answer the
    // cards count by (dashboard.js _ownedGroupOf) — each one a pick that shows every type under it. Worn
    // by the Type pill, as a card tap's group already is (v0.9.2037: "it should just be under types").
    // Counted like every other line (_phChipCounts → _rrBrowseCore), so one with no rows is not offered.
    // Sets has its own line ("Sets (n)").
    if (state.filters.owned) {
      var _cats = (typeof rrTypeCategoryOptions === 'function') ? rrTypeCategoryOptions() : [];
      if (_cats.length) {
        options.push({ id: '__divider', label: 'Categories', divider: true });
        _cats.forEach(function (c) { options.push(c); });
        options.push({ id: '__divider', label: 'Types', divider: true });
      }
    }
    // Pull options from the live #filter-type <select>. populateFilters()
    // refreshes that select per-era, so we always get the current bucket set.
    var _ftSel = document.getElementById('filter-type');
    var _seenTypes = {};
    if (_ftSel) {
      for (var oi = 0; oi < _ftSel.options.length; oi++) {
        var o = _ftSel.options[oi];
        var lblText = (o.textContent || o.value || '').trim();
        // v0.9.1878: the select's disabled "── My Collection ──" separator used
        // to arrive here as a pickable button that set a nonsense Type and
        // emptied the list. It is a heading, like the own-types divider below.
        if (o.disabled) { options.push({ id: '__divider', label: lblText.replace(/^[\s─—–-]+|[\s─—–-]+$/g, ''), divider: true }); continue; }
        _seenTypes[String(o.value).toLowerCase()] = 1;
        // 2026-11-22 (mysetsfilter): on My Collection the "Set" bucket goes —
        // the sets entered as one item are rows of My Sets, which the
        // "Sets (n)" line below opens (one idea, one line, one number). Kept
        // only while it is the pick already in force, so the way back stays.
        if (state.filters.owned && o.value === _RR_SET_BUCKET && (state.filters.type || '') !== _RR_SET_BUCKET) continue;
        options.push({ id: o.value, label: lblText });
      }
    }
    // v0.9.1512: same treatment for TYPES — Scott's imported custom types
    // (Books, Vehicles, Wings of Texaco) exist on items but were unfilterable.
    if (state.filters.owned) {
      var _ownT = _phOwnTypeValues();
      var _extraT = Object.keys(_ownT).filter(function (t) { return !_seenTypes[t.toLowerCase()] && t !== _RR_SET_BUCKET; });   // mysetsfilter: "Set" is the Sets line's, here too
      if (_extraT.length) {
        options.push({ id: '__divider', label: 'Also in your collection', divider: true });
        _extraT.sort(function (a, b) { return _ownT[b] - _ownT[a] || a.localeCompare(b); })
          .forEach(function (t) { options.push({ id: t, label: t }); });
      }
    }
  }
  if (!options.length) options.push({ id: '', label: '(none available)' });
  // v0.9.1798: one source for every number in this picker.
  var _pc = _phChipCounts(level, options);
  if (_pc) options.forEach(function (o) {
    if (!o || o.divider) return;
    var n = _pc[o.id];
    if (n) o.label += ' (' + n.toLocaleString() + ')';
  });
  // v0.9.1812: the list follows What I Collect. Master Catalog: only what is
  // ticked. My Collection: ticked PLUS anything unticked you actually own
  // something in (its count is non-zero) — owned is never hidden (v1796), so
  // the picker must still be able to reach it. A divider with nothing after
  // it goes too.
  var _inColl = !!(state.filters && state.filters.owned);
  // v0.9.1878 (the filter audit: Power, Science, Track, 22 makers, every
  // scale… offered in My Collection with nothing behind them, each ending in
  // "No items match your filters"): in MY COLLECTION a picker offers only what
  // would show at least one row — plus "Any"/"All", and whatever is picked
  // already, so the way back is always on the list. The Master Catalog keeps
  // the preference rule below. Fails OPEN: no numbers, nothing hidden.
  if (_inColl && _pc) {
    var _curPick = (level === 'type') ? (state.filters.type || '')
      : (level === 'subCollection' || level === 'subType') ? (state.filters[level] || '')
      : (level === 'manufacturer' && state.filters.ownMaker) ? ('own:' + state.filters.ownMaker)
      : (st[level] || '');
    options = options.filter(function (o) {
      if (!o || o.divider) return true;
      if (o.id === '' || o.id === 'any' || o.id === _curPick) return true;
      return _pc[o.id] > 0;
    });
  }
  options = options.filter(function (o) {
    if (!o || o.divider) return true;
    if (_phPrefAllows(level, o.id)) return true;
    return _inColl && !!(_pc && _pc[o.id] > 0);
  });
  options = options.filter(function (o, i, arr) {
    if (!o || !o.divider) return true;
    return arr.slice(i + 1).some(function (x) { return x && !x.divider; });
  });
  if (level === 'type') options = _rrMySetsTypeOptions(options);   // 2026-11-22 (mysetsfilter): the "Sets (n)" line
  if (!options.length) options.push({ id: '', label: '(none available)' });

  var overlayId = 'ph-picker-overlay';
  var existing = document.getElementById(overlayId);
  if (existing) existing.remove();
  var overlay = document.createElement('div');
  overlay.id = overlayId;
  // Session 160: bumped overlay opacity from 0.7 to 0.92 so underlying
  // page text doesn't bleed through and make the modal hard to read.
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.92);z-index:9999;'
                       + 'display:flex;align-items:center;justify-content:center;padding:1rem';
  bindOverlayClose(overlay, function() { overlay.remove(); });
  var modal = document.createElement('div');
  modal.style.cssText = 'background:var(--bg-card);border-radius:12px;padding:1.1rem;'
                     + 'max-width:340px;width:100%;max-height:80vh;max-height:80dvh;overflow:auto;'
                     + 'border:1px solid var(--border);box-shadow:0 12px 36px rgba(0,0,0,0.5)';
  var head = level.charAt(0).toUpperCase() + level.slice(1);
  var heading = document.createElement('div');
  heading.style.cssText = 'font-weight:700;font-size:0.95rem;margin-bottom:0.55rem';
  heading.textContent = (level === 'section') ? 'Show which part of the catalog' : ('Pick ' + head);   // v0.9.1915
  modal.appendChild(heading);
  options.forEach(function(opt) {
    if (opt.divider) {
      var dv = document.createElement('div');
      dv.textContent = opt.label;
      dv.style.cssText = 'margin:0.6rem 0 0.35rem;padding-top:0.5rem;border-top:1px solid var(--border);' +
        'font-size:0.7rem;letter-spacing:0.05em;text-transform:uppercase;color:var(--text-dim)';
      modal.appendChild(dv);
      return;
    }
    var isCur = (level === 'type' && opt.id === RR_OWN_SETS.typeId) ? _rrMySetsOnScreen()
      : (level === 'type' && opt.group) ? (state.filters.group === opt.group)   // 2026-12-04 (bulkedittypes): a category
      : (st[level] === opt.id);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.style.cssText = 'display:block;width:100%;text-align:left;'
                     + 'padding:0.55rem 0.7rem;margin-bottom:0.28rem;border-radius:6px;'
                     + 'border:1.5px solid ' + (isCur ? 'var(--accent)' : 'var(--border)') + ';'
                     + 'background:' + (isCur ? 'rgba(232,64,28,0.08)' : 'var(--bg-card)') + ';'
                     + 'color:var(--text);cursor:pointer;font-family:var(--font-body);'
                     + 'font-size:0.85rem;font-weight:' + (isCur ? '700' : '500');
    btn.textContent = opt.label + (isCur ? '   ✓' : '');
    btn.onclick = function() { _setHierarchyChoice(level, opt.id); overlay.remove(); };
    modal.appendChild(btn);
  });
  var close = document.createElement('button');
  close.type = 'button';
  close.style.cssText = 'margin-top:0.55rem;width:100%;padding:0.45rem;border-radius:6px;'
                     + 'border:1.5px solid var(--border);background:none;color:var(--text-dim);'
                     + 'cursor:pointer;font-family:var(--font-body);font-size:0.8rem';
  close.textContent = 'Cancel';
  close.onclick = function() { overlay.remove(); };
  modal.appendChild(close);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
  if (window.BackStack && BackStack.wire) BackStack.wire(overlay); // v0.9.807 TODO-012: device Back closes this pop-up
}

// 2026-12-04 (bulkedittypes): the Type list's category lines — [{ id, label, group }] for every
// Dashboard group (config.js rrCollGroupNames, card order) holding at least one item he owns, by THE
// rule the cards count with (dashboard.js _ownedGroupOf). Sets is left out (the "Sets (n)" line).
var RR_TYPE_CATEGORY_PREFIX = '__group:';
function rrTypeCategoryOptions() {
  if (typeof rrCollGroupNames !== 'function' || typeof _ownedGroupOf !== 'function') return [];
  var has = {};
  try {
    Object.values(state.personalData || {}).forEach(function (pd) {
      if (!pd || !pd.owned) return;
      has[_ownedGroupOf(pd)] = 1;
    });
  } catch (e) {}
  return rrCollGroupNames().filter(function (g) { return has[g] && g !== 'Sets'; }).map(function (g) {
    return { id: RR_TYPE_CATEGORY_PREFIX + g, label: 'All ' + g, group: g };
  });
}
if (typeof window !== 'undefined') { window.rrTypeCategoryOptions = rrTypeCategoryOptions; window.RR_TYPE_CATEGORY_PREFIX = RR_TYPE_CATEGORY_PREFIX; }

function _setHierarchyChoice(level, value) {
  if (level === 'subCollection' || level === 'subType') {   // v0.9.1521
    state.filters[level] = value || '';
    state.currentPage = 1;
    if (typeof renderBrowse === 'function') renderBrowse();
    if (typeof _renderHierarchyChips === 'function') _renderHierarchyChips();
    return;
  }
  // v0.9.1512: an "own:" maker is one the CATALOG has no era for — it filters
  // purely on what the user's own rows say.
  if (level === 'manufacturer' && String(value || '').indexOf('own:') === 0) {
    state.filters.ownMaker = value.slice(4);
    var _st0 = _phState(); if (_st0) _st0.manufacturer = 'any';
    if (typeof renderBrowse === 'function') { state.currentPage = 1; renderBrowse(); }
    if (typeof _renderHierarchyChips === 'function') _renderHierarchyChips();
    return;
  }
  if (level === 'manufacturer') state.filters.ownMaker = '';
  // S149 follow-up: type chip writes to the hidden #filter-type select
  // and reuses the existing applyFilters() flow. Doesn't persist to chip state.
  if (level === 'type' && typeof value === 'string' && value.indexOf(RR_TYPE_CATEGORY_PREFIX) === 0) {
    // 2026-12-04 (bulkedittypes): a CATEGORY from the Type list — the dashboard card's group filter
    // (state.filters.group, the row test _copyPasses already asks), worn by the Type pill.
    var _grp = value.slice(RR_TYPE_CATEGORY_PREFIX.length);
    if (typeof rrCollGroupNames === 'function' && rrCollGroupNames().indexOf(_grp) < 0) return;
    var _leaveSetsG = !!(state.filters.owned && state._browseTab === 'sets');
    var _ftG = document.getElementById('filter-type'); if (_ftG) _ftG.value = '';
    state.filters.type = ''; state.filters.group = _grp; state.currentPage = 1;
    if (_leaveSetsG && typeof renderBrowseTab === 'function') renderBrowseTab('items');
    else if (typeof renderBrowse === 'function') renderBrowse();
    if (typeof _renderHierarchyChips === 'function') _renderHierarchyChips();
    return;
  }
  if (level === 'type') {
    // 2026-11-22 (mysetsfilter): "Sets (n)" is not a Type a row carries — it
    // opens the My Sets list through its ONE door. Any Type pick in force is
    // replaced (a pick replaces a pick), so the pill wears "Sets" alone.
    if (value === RR_OWN_SETS.typeId) {
      var _ftS = document.getElementById('filter-type'); if (_ftS) _ftS.value = '';
      state.filters.type = ''; state.filters.group = '';
      // The phone's Filters sheet closes (the list it would show is now My
      // Sets), and the list opens only AFTER the Type pop-up and the sheet are
      // gone: both hold a Back step, and My Sets puts its own on top — opened
      // first, the pop-up's closing would rewind My Sets' step instead of its
      // own (back-stack.js matches steps by position). Next tick, the steps
      // owed are settled first.
      if (typeof _rrFilterSheetClose === 'function' && document.getElementById('rr-filter-sheet')) _rrFilterSheetClose();
      setTimeout(function () {
        rrOpenMySets();
        if (typeof _renderHierarchyChips === 'function') _renderHierarchyChips();
      }, 0);
      return;
    }
    // Any other pick (All Types / the pill's × included) while My Sets is on
    // screen goes back to the item list, filtered by that pick.
    var _leaveSets = !!(state.filters.owned && state._browseTab === 'sets');
    var _ftSel = document.getElementById('filter-type');
    if (_ftSel) {
      // v0.9.1528: picking one of the user's OWN types ("Books", "Wings of
      // Texaco") used to do nothing at all. This select is the source of
      // truth, its options are rebuilt from the catalog's buckets, and
      // assigning a value that isn't one of them is silently ignored by the
      // browser — leaving value '' and CLEARING the filter. The chip looked
      // like it worked. Give the select the option first, then select it.
      var _hasOpt = false;
      for (var _oi = 0; _oi < _ftSel.options.length; _oi++) {
        if (_ftSel.options[_oi].value === value) { _hasOpt = true; break; }
      }
      if (!_hasOpt && value) {
        var _newOpt = document.createElement('option');
        _newOpt.value = value; _newOpt.textContent = value;
        _newOpt.setAttribute('data-own-type', '1');
        _ftSel.appendChild(_newOpt);
      }
      _ftSel.value = value || '';
      // v0.9.1799: FOUND BY picker_counts_tests, not by reading. applyFilters()
      // wipes ownMaker / Group / Sub Type / Quick Entry / Imported / Needs-
      // details on its way through — so in My Collection, picking a TYPE
      // silently threw away the Group you had just chosen ("my Disney cars" →
      // Boxcar → every boxcar you own), and the pill vanished with it. The
      // other three chips never did that. In My Collection a type pick now
      // changes the type and nothing else; the catalog view keeps applyFilters.
      if (state.filters.owned) {
        state.filters.type = _ftSel.value;
        state.filters.group = '';   // v0.9.2037: a Type pick (All Types too) replaces a dashboard card's group — the pill wears one or the other
        state.currentPage = 1;
        if (_leaveSets && typeof renderBrowseTab === 'function') renderBrowseTab('items');   // mysetsfilter: off the My Sets list, onto the items
        else if (typeof renderBrowse === 'function') renderBrowse();
      } else if (typeof applyFilters === 'function') applyFilters();
    }
    if (typeof _renderHierarchyChips === 'function') _renderHierarchyChips();
    return;
  }
  var st = _phCascade(_phState(), level, value);
  _phSave(st);

  // S151: era is always a period (prewar/postwar/modern) or 'any' — both
  // span multiple internal eras, so targetEra is always 'all' meta-era.
  var targetEra = 'all';
  var needEra = (typeof _currentEra === 'undefined' || _currentEra !== targetEra);
  var doSection = function() {
    if (!st.section) return;
    var tab = _PH_SECTION_TO_TAB[st.section] || st.section;
    if (typeof renderBrowseTab === 'function'
        && typeof state !== 'undefined' && state._browseTab !== tab) {
      try { renderBrowseTab(tab); } catch(e) {}
    } else if (typeof renderBrowse === 'function') {
      // Same tab but chip state changed (e.g. mfr filter) — re-render.
      renderBrowse();
    }
  };
  if (needEra && targetEra && typeof switchEra === 'function') {
    var p = switchEra(targetEra);
    if (p && typeof p.then === 'function') {
      p.then(doSection, doSection);
    } else {
      doSection();
    }
  } else {
    doSection();
    _renderHierarchyChips();
  }
}

// Expose for inline onclick handlers
if (typeof window !== 'undefined' && !document.getElementById('_spin-kf-style')) {
  var _spinSty = document.createElement('style');
  _spinSty.id = '_spin-kf-style';
  _spinSty.textContent = '@keyframes spin { to { transform: rotate(360deg); } }';
  document.head.appendChild(_spinSty);
}
if (typeof window !== 'undefined') {
  window._openLevelPicker      = _openLevelPicker;
  window._renderHierarchyChips = _renderHierarchyChips;
  window._setHierarchyChoice   = _setHierarchyChoice;
}

// S151: small 'X of Y eras loaded' indicator next to result-count, shown
// while loadAllErasMode background refresh is in flight. Updated by app.js
// after each era's master fetch completes.
function _renderAllLoadingIndicator() {
  var le = state.loading && state.loading.allEras;
  var ind = document.getElementById('all-loading-indicator');
  if (!le || !le.refreshing) {
    if (ind && ind.parentNode) ind.parentNode.removeChild(ind);
    return;
  }
  if (!ind) {
    var rc = document.getElementById('result-count');
    if (!rc) return;
    ind = document.createElement('span');
    ind.id = 'all-loading-indicator';
    ind.style.cssText = 'margin-left:0.4rem;color:var(--t-accent);font-style:italic;'
                     + 'font-size:0.78rem;display:inline-flex;align-items:center;gap:0.3rem';
    rc.appendChild(ind);
  }
  ind.innerHTML = '<span style="display:inline-block;width:10px;height:10px;border:2px solid var(--accent);border-top-color:transparent;border-radius:50%;animation:spin 0.7s linear infinite"></span>'
               + ' loading more eras (' + le.loaded + '/' + le.total + ')…';
}
if (typeof window !== 'undefined') window._renderAllLoadingIndicator = _renderAllLoadingIndicator;

// S151 follow-up: per-item external reference link. Returns inline HTML for
// a small external-link icon. Atlas items use item.refLink (set from the
// sheet) and label 'View on Atlas'. MTH items derive a URL from the item
// number using the mthtrains.com /products/{itemNum} pattern. Lionel items
// have no external catalog wired up yet.
// S152 fix: label the external-link button by destination, not by manufacturer.
// Detection is hostname-based: mthtrains.com -> 'MTH'; atlas.com/atlasrr.com
// -> 'Atlas'; centerlineoftrains.com or anything with 'cott' -> 'COTT'.
// Falls back to 'External' for unknown hosts.
// Bug 13 (Session 154): true when this -BOX row is grouped with an owned
// NON-box item (by groupId or by parent item number). Such boxes are shown
// as "Has Box" + the grouped icon on the parent, so they should not appear
// as their own line / be counted. Standalone box-only rows (no owned parent)
// return false here and still show.
function _isGroupedBoxRow(pd) {
  if (!pd) return false;
  var num = String(pd.itemNum || '').toUpperCase();
  if (!num.endsWith('-BOX')) return false;
  var parent = pd.itemNum.replace(/-BOX$/i, '');
  var pdata = (typeof state !== 'undefined' && state.personalData) ? state.personalData : {};
  return Object.values(pdata).some(function(p) {
    if (!p || !p.owned) return false;
    if (String(p.itemNum || '').toUpperCase().endsWith('-BOX')) return false;
    if (pd.groupId && p.groupId && p.groupId === pd.groupId) return true;
    return p.itemNum === parent;
  });
}
if (typeof window !== 'undefined' && !window._isGroupedBoxRow) window._isGroupedBoxRow = _isGroupedBoxRow;

// Push 2 (Session 154): true when this owned row is a "companion" that should
// fold into its group's lead item — i.e. a grouped box, OR a non-lead member
// of a group (tender, extra set car, etc.) whose lead item is also owned.
// Used to count + display each group as a single item. Lead number is the
// segment embedded in the groupId: GRP-{leadNum}-{timestamp}.
// A group member is a COMPANION (folds into the lead) when it's a non-lead
// piece: a tender, a dummy/trailer (-D/-T), a B-unit (-C), or a box (-BOX/-MBOX/-IS).
// The lead is the engine / powered A-unit. Detected by suffix/type so it works
// for engine+tender AND diesel AA/AB/ABA, regardless of the groupId's lead number.
function _isGroupCompanionSfx(n) {
  var sfx = String(n || '');
  if (/-(D|T|C|BOX|MBOX|IS)$/i.test(sfx)) return true;
  // v0.9.1565 (Brad: "why is it 2 rows") — Lionel B-units carry NO hyphen
  // (2356C), so the rule above looked straight past them and a B-unit drew
  // its own list row beside its lead. A digit must sit immediately before
  // the letter, so letter-only numbers (LTC, ZW) can never match; 'P' stays
  // out because the powered unit IS the lead. Only ever consulted for rows
  // that carry a groupId, so a standalone 2356C is untouched.
  if (/\d[DTC]$/i.test(sfx)) return true;
  if (typeof isTender === 'function' && isTender(sfx)) return true;
  return false;
}
function _isCollectionCompanion(pd) {
  if (!pd || !pd.owned) return false;
  if (typeof _isGroupedBoxRow === 'function' && _isGroupedBoxRow(pd)) return true;
  if (!pd.groupId) return false;
  if (!_isGroupCompanionSfx(pd.itemNum)) return false; // this row is a lead-type piece
  // Fold only when the group's lead (a non-companion member) is actually owned,
  // so an orphaned group (lead removed) still shows its remaining members.
  var pdata = (typeof state !== 'undefined' && state.personalData) ? state.personalData : {};
  var leadOwned = Object.values(pdata).some(function(p) {
    return p && p.owned && p.groupId === pd.groupId && p.itemNum !== pd.itemNum
      && !_isGroupCompanionSfx(p.itemNum);
  });
  return leadOwned;
}
if (typeof window !== 'undefined' && !window._isCollectionCompanion) window._isCollectionCompanion = _isCollectionCompanion;
// Owned companion item numbers (tender, dummy, B-unit) sharing this item's
// group — for the merged display 'engine \ud83d\udd17 tender'. Boxes/IS excluded.
function _ownedCompanions(pd) {
  if (!pd || !pd.groupId) return [];
  var out = [];
  Object.values(state.personalData || {}).forEach(function(p) {
    if (p && p.owned && p.groupId === pd.groupId && p.itemNum !== pd.itemNum
        && !/-(BOX|MBOX|IS)$/i.test(String(p.itemNum || ''))) {
      var n = (typeof _displayItemNum === 'function') ? _displayItemNum(p) : p.itemNum;
      if (n && out.indexOf(n) === -1) out.push(n);
    }
  });
  return out;
}
if (typeof window !== 'undefined') window._ownedCompanions = _ownedCompanions;

// ── v0.9.1569 (SETS AUDIT steps 4+5) ───────────────────────────────────────
// Everything the list row, the delete dialog and bulk-tag need to know about
// ONE group, computed in ONE place: its pieces (owned members minus
// -BOX/-MBOX/-IS accessories), its lead (the non-companion member — the
// engine / powered A-unit — else lowest inventoryId, so a suffix-less member
// can never make the choice random), the badge label ("ABA SET · 3 pieces"),
// and the Worth SUM across pieces (Brad's decision, 2026-08-23: "Folded
// group row's Worth: SUM of the members' Est. Worth").
// Display/dialog only — the counters (_ownedNonBox) never call this, which
// is what keeps Brad's counting law (v1567) structural: 3 pieces count as 3.
function _grpFoldInfo(pd) {
  if (!pd || !pd.groupId) return null;
  var pdata = (typeof state !== 'undefined' && state.personalData) ? state.personalData : {};
  var keys = Object.keys(pdata).filter(function (k) {
    var p = pdata[k];
    return p && p.owned && p.groupId === pd.groupId;
  });
  if (keys.length < 2) return null;
  var pieceKeys = keys.filter(function (k) {
    return !/-(BOX|MBOX|IS)$/i.test(String(pdata[k].itemNum || ''));
  });
  if (!pieceKeys.length) return null;
  var leadKey = pieceKeys.filter(function (k) { return !_isGroupCompanionSfx(pdata[k].itemNum); })
    .sort(function (a, b) { return (parseInt(pdata[a].inventoryId) || 0) - (parseInt(pdata[b].inventoryId) || 0); })[0];
  if (!leadKey) leadKey = pieceKeys.slice()
    .sort(function (a, b) { return (parseInt(pdata[a].inventoryId) || 0) - (parseInt(pdata[b].inventoryId) || 0); })[0];
  var lead = pdata[leadKey];
  var worthSum = 0, worthN = 0;
  pieceKeys.forEach(function (k) {
    var w = parseFloat(pdata[k].userEstWorth);
    if (isFinite(w)) { worthSum += w; worthN++; }
  });
  var mates = pieceKeys.filter(function (k) { return k !== leadKey; })
    .map(function (k) { return pdata[k].itemNum; });
  var cfg = (typeof groupConfigLabel === 'function' || (typeof window !== 'undefined' && typeof window.groupConfigLabel === 'function'))
    ? (typeof groupConfigLabel === 'function' ? groupConfigLabel : window.groupConfigLabel)(lead.itemNum, mates) : 'Set';
  var n = pieceKeys.length;
  var label = (cfg === 'Engine + Tender' ? 'ENGINE + TENDER' : (cfg && cfg !== 'Set' ? cfg + ' SET' : 'SET'))
            + ' · ' + n + ' piece' + (n === 1 ? '' : 's');
  return { groupId: pd.groupId, leadKey: leadKey, lead: lead, keys: keys,
           pieceKeys: pieceKeys, pieceNums: pieceKeys.map(function (k) { return pdata[k].itemNum; }),
           count: n, cfg: cfg, label: label,
           worthSum: worthN ? worthSum : NaN, worthN: worthN };
}
if (typeof window !== 'undefined') window._grpFoldInfo = _grpFoldInfo;

// The fold is only in effect in the PLAIN owned view. Search and column sort
// un-fold so every member stays findable and sortable — Brad's decision
// (2026-08-23), and the same rule the v1121 SET fold has always used.
// v0.9.2037: a dashboard card's group chip un-folds too — the card counts
// every piece ("3 items in a group counts as 3", v1567), so the list under
// its chip draws every piece, one row each, and the two numbers agree.
function _grpFoldActive() {
  try {
    return !!(state.filters.owned && !(state.filters.search || '').trim()
              && !(state._collSort && state._collSort.col) && !state.filters.group);
  } catch (e) { return false; }
}
if (typeof window !== 'undefined') window._grpFoldActive = _grpFoldActive;

// ── v0.9.1122: abandoned set entries ───────────────────────────────────────
// Leaving a set walkthrough partway keeps whatever already saved — by design,
// so a crash or a phone call doesn't lose the cars you'd entered. But if you
// never come back, those rows sit in the collection under a set ID with no set
// record behind it, looking like duplicates of a set you already own. This
// finds them (SET-… group, no matching My Sets row) so the collection can
// offer to finish the job.
function _rrAbandonedSetGroups() {
  var out = [];
  try {
    var known = {};
    Object.values(state.mySetsData || {}).forEach(function (s) { if (s && s.groupId) known[s.groupId] = 1; });
    // 2026-11-08 (setfix): a set removed with "Keep the pieces grouped" — its
    // pieces are kept on purpose, not left over from a walk that never finished.
    if (typeof rrSetKeptGroups === 'function') rrSetKeptGroups().forEach(function (g) { known[g] = 1; });
    var byGid = {};
    Object.values(state.personalData || {}).forEach(function (p) {
      if (!p || !p.owned || !p.groupId) return;
      if (!/^SET-/i.test(String(p.groupId)) || known[p.groupId]) return;
      (byGid[p.groupId] = byGid[p.groupId] || []).push(p);
    });
    Object.keys(byGid).forEach(function (gid) {
      out.push({ groupId: gid, items: byGid[gid],
                 setNum: (String(gid).split('-')[1] || '') });
    });
  } catch (e) { console.warn('[abandonedSets]', e); }
  return out;
}
if (typeof window !== 'undefined') window._rrAbandonedSetGroups = _rrAbandonedSetGroups;

// 2026-11-08 (setfix, review finding 3c): this used to DELETE every row with
// the group's ID (rrRemoveSetGroup). Nothing on a row says whether it was made
// by the unfinished walk or owned before it (an engine joined with "Use the
// one I have" since v0.9.2107; before this release it joined at the pick), so
// the one safe answer is to UNLINK them — the app's own Break Up Group — and
// keep every row. A piece you don't want is removed from its own page.
window._rrDropAbandonedSet = async function (gid) {
  var g = _rrAbandonedSetGroups().find(function (x) { return x.groupId === gid; });
  if (!g) return;
  if (window._rrDropAbandonedSet._busy) return;
  var W = (typeof RR_SET_LEFTOVER !== 'undefined') ? RR_SET_LEFTOVER : {};
  var n = g.items.length;
  var msg = String(W.ask || '').replace('{n}', String(n)) + '\n\n'
    + g.items.map(function (p) { return '  · ' + rrEsc(p.itemNum); }).join('\n')
    + '\n\n' + (W.stays || '');
  var ok = await appConfirm(msg, { ok: W.ok, cancel: W.cancel, title: W.title });
  if (!ok) return;
  window._rrDropAbandonedSet._busy = true;
  try {
    var lead = Object.keys(state.personalData || {}).find(function (k) { var p = state.personalData[k]; return p && p.owned && p.groupId === gid; });
    if (lead && typeof _breakUpGroup === 'function') await _breakUpGroup(lead);
    showToast(String(W.done || '').replace('{n}', String(n)), 3500);
    if (typeof rrSetKeptPrune === 'function') rrSetKeptPrune(gid);
    if (typeof buildDashboard === 'function') buildDashboard();
    renderBrowse();
  } catch (e) {
    console.error('[abandonedSets] unlink:', e);
    showToast('Could not unlink them \u2014 try again', 3000, true);
  } finally { window._rrDropAbandonedSet._busy = false; }
};

// v0.9.1121: expand/collapse a folded SET row in My Collection.
window._rrToggleSetFold = function (gid) {
  window._rrOpenSetFolds = window._rrOpenSetFolds || {};
  window._rrOpenSetFolds[gid] = !window._rrOpenSetFolds[gid];
  try { renderBrowse(); } catch (e) { console.warn('[setFold]', e); }
};

// ── For Sale grouped-item helpers (Session 154) ─────────────────────────────
// The For Sale tab has no Group ID column, so resolve a row's group through its
// Inventory ID against the collection / instruction-sheet records (which DO
// carry groupId). Lets the For Sale list collapse a group to ONE row + count,
// and lets list actions cascade across every piece.
function _fsGroupId(fs) {
  if (!fs) return '';
  var itemNum   = (typeof fs === 'string') ? fs : (fs.itemNum || '');
  var variation = (typeof fs === 'object' && fs) ? (fs.variation || '') : '';
  var invId     = (typeof fs === 'object' && fs) ? (fs.inventoryId || '') : '';
  var pdata = (typeof state !== 'undefined' && state.personalData) ? state.personalData : {};
  var pd = (invId && pdata[invId]) || pdata[itemNum + '|' + variation] || null;
  if (!pd && invId) pd = Object.values(pdata).find(function(p){ return p && p.inventoryId === invId; }) || null;
  if (pd && pd.groupId) return pd.groupId;
  var idata = (typeof state !== 'undefined' && state.isData) ? state.isData : {};
  var isRec = Object.values(idata).find(function(r){
    return r && ((invId && r.inventoryId === invId) || r.sheetNum === itemNum || ((r.linkedItem || '') + '-IS') === itemNum);
  });
  if (isRec && isRec.groupId) return isRec.groupId;
  return '';
}

function _fsGroupLeadNum(gid) {
  var parts = String(gid || '').split('-');
  if (parts.length < 3) return '';
  return parts.slice(1, -1).join('-'); // GRP-{leadNum}-{ts} -> leadNum (keeps hyphens)
}

function _fsIsGroupedCompanion(fs) {
  var gid = _fsGroupId(fs);
  if (!gid) return false;
  var leadNum = _fsGroupLeadNum(gid);
  if (!leadNum) return false;
  var itemNum = (typeof fs === 'string') ? fs : (fs.itemNum || '');
  var base = String(itemNum).replace(/-(BOX|MBOX|IS)$/i, '');
  return !(base === leadNum && !/-(BOX|MBOX|IS)$/i.test(String(itemNum))); // companion = any group member that isn't the lead
}

// Every member of a For Sale row's group: its sibling For Sale rows, plus the
// collection + instruction-sheet records sharing the groupId.
function _fsGroupMembers(fs) {
  var out = { fs: [fs], pd: [], is: [] };
  var gid = _fsGroupId(fs);
  if (!gid) return out;
  var fdata = (typeof state !== 'undefined' && state.forSaleData) ? state.forSaleData : {};
  Object.values(fdata).forEach(function(f){ if (f !== fs && _fsGroupId(f) === gid) out.fs.push(f); });
  var pdata = (typeof state !== 'undefined' && state.personalData) ? state.personalData : {};
  Object.keys(pdata).forEach(function(k){ if (pdata[k] && pdata[k].groupId === gid) out.pd.push({ key: k, rec: pdata[k] }); });
  var idata = (typeof state !== 'undefined' && state.isData) ? state.isData : {};
  Object.keys(idata).forEach(function(k){ if (idata[k] && idata[k].groupId === gid) out.is.push({ key: k, rec: idata[k] }); });
  return out;
}

if (typeof window !== 'undefined') {
  if (!window._fsGroupId) window._fsGroupId = _fsGroupId;
  if (!window._fsIsGroupedCompanion) window._fsIsGroupedCompanion = _fsIsGroupedCompanion;
  if (!window._fsGroupMembers) window._fsGroupMembers = _fsGroupMembers;
}

// v0.9.1162 (Brad: "why doesn't the prewar items not reference the cott
// website"). They DO — 2,088 of his 2,837 Pre-War rows carry a COTT link, and
// 5,811 rows do catalog-wide. This function simply never called them COTT: it
// tested for 'centerlineoftrains' and 'cott', and COTT is Cornucopia Of Toy
// Trains — cornucopiaoftoytrains.com, which contains NEITHER string. So every
// COTT link read "View on External", and exactly 2 rows out of 132,791 were ever
// labelled correctly, by accident. Three other reference sites were unnamed too.
//
// Matched on the HOSTNAME, not the whole URL. Testing the whole URL let a path or
// query decide the label: the app's own Google fallback for a Lionel row is
// google.com/search?q=Lionel..., and any host containing the letters c-o-t-t
// (scottsdale-trains, say) was labelled COTT.
//
// Row counts measured live 2026-07-30 — kept here so the next person can see at a
// glance which references actually carry the catalog.
//
// v0.9.1922: THE one site table. resolveRefLabel (item-search-filters-config.js,
// the Add screens' "COTT ↗" buttons) reads it too, so a site is named here once.
var _SITE_LABELS = [
  ['cornucopiaoftoytrains', 'COTT'],               // 5,811 — Cornucopia Of Toy Trains
  ['atlasrr',               'Atlas'],              // 46,527 (archive.atlasrr.com)
  ['atlasmodel',            'Atlas'],
  ['atlas.com',             'Atlas'],
  ['mthtrains',             'MTH'],                // 37,318
  ['lionel.com',            'Lionel'],             // 14,531
  ['trainz.com',            'Trainz'],             // 3,768 — LGB + USA Trains
  // 2026-11-25: Märklin gave written permission (MARKLIN_PERMISSION_2026-11-25.md) on the
  // condition each item credits Märklin and links back to its own site — so these links
  // must say whose site they open, not "External".
  ['marklin.com',           'Märklin'],            // 7,290 — Marklin H0 / Z / Gauge 1
  ['maerklin.de',           'Märklin'],            // Märklin's German site (spare parts, pictures)
  ['lgb.com',               'LGB'],                // 718 — LGB G, since Master Version 3.20
  ['readymadetoys',         'RMT'],                // 416 — RMT's own site
  ['tandem-associates',     'Tandem Associates'],  // 154 — Lionel postwar accessories
  ['web.archive.org',       'Web Archive'],        // 180 — the 3rd Rail reconstruction
  ['centerlineoftrains',    'COTT'],               // kept: harmless legacy alias
  ['google.com',            'Google'],
];
function _externalSiteLabel(url) {
  if (!url) return 'External';
  var host;
  try {
    host = new URL(String(url)).hostname.toLowerCase();
  } catch (e) {
    host = String(url).toLowerCase();   // relative or malformed: previous behaviour
  }
  // v0.9.1922: an entry with a dot is a whole domain and must END the host
  // (www.lionel.com yes; findmylionel.com — 14 catalog rows, someone else's
  // site — no, it used to read "Lionel"). A dotless entry ('atlasrr',
  // 'mthtrains') still matches anywhere in the host.
  for (var i = 0; i < _SITE_LABELS.length; i++) {
    var part = _SITE_LABELS[i][0];
    if (part.indexOf('.') >= 0
        ? (host === part || host.slice(-(part.length + 1)) === '.' + part)
        : host.indexOf(part) >= 0) return _SITE_LABELS[i][1];
  }
  return 'External';
}
if (typeof window !== 'undefined') window._externalSiteLabel = _externalSiteLabel;

// S152 follow-up: pure-URL version used by both row icon and item detail page.
// Returns the external destination URL for an item, or '' if none. Centralises
// the Atlas/MTH/Lionel/Google branching so app-collection.js can reuse it.
function _itemExternalLinkURL(item) {
  if (!item) return '';
  // linkmaker (2026-12-03): whose item is this, for the link borrow below. A maker saved on
  // the item first (a hand-typed copy's own "Who made this item?"), else its catalog row's
  // maker (rrMakerOf, the one rule) — asked only of a row that names its catalog (_tab /
  // _era), never guessed from a bare number. '' = nobody knows. Inner functions, so every
  // harness that lifts _itemExternalLinkURL alone gets them too.
  function _rrLinkMakerOf(item) {
    if (!item) return '';
    var m = String(item.manufacturer || '').trim();
    if (m) return m;
    if ((item._tab || item._era) && typeof rrMakerOf === 'function') {
      try { return String(rrMakerOf({ row: item }) || '').trim(); } catch (e) { return ''; }   // the one maker rule (app.js)
    }
    return '';
  }
  // May this catalog row lend its page to the item? Its maker must agree with the item's
  // (rrMakerSame, config.js — the app's one maker rule); with no era on the item, both makers
  // must be KNOWN to agree; and when both name a scale, the scales must agree too.
  function _rrLinkLenderFits(item, myMaker, lender) {
    var lm = _rrLinkMakerOf(lender);
    if (!item._era && (!myMaker || !lm)) return false;
    if (myMaker && lm) {
      var same = (typeof rrMakerSame === 'function') ? rrMakerSame(lm, myMaker) : lm.toLowerCase() === myMaker.toLowerCase();
      if (!same) return false;
    }
    var g1 = String(item.gauge || '').trim().toLowerCase(), g2 = String(lender.gauge || '').trim().toLowerCase();
    if (g1 && g2 && g1.indexOf(g2) < 0 && g2.indexOf(g1) < 0) return false;
    return true;
  }
  // ── v0.9.1186 — the oddballs, by name ─────────────────────────────────────
  // Brad: "https://cornucopiaoftoytrains.com/club-cars/#CCTCA should be the
  // link for the x6464-1970 its an odd ball." Club and convention cars don't
  // follow any numbering rule the branches below can reason about, so they get
  // a named map instead of a cleverer pattern.
  //
  // v0.9.1187: the map moved ABOVE the refLink check. The workbook audit showed
  // WHY it has to be: X6464-1970's master row carries a refLink — pointing at
  // the /transformers/ page, which is wrong. These entries are Brad's explicit
  // per-item corrections, and a correction that loses to the data it corrects
  // is dead code. Delete an entry once the master row's link is actually fixed.
  //
  // v0.9.1188: X6464-1970's entry deleted — master 1.59 carries the club-cars
  // link in the row itself now, so the refLink branch serves it. The map stays
  // (empty) for the next oddball Brad names.
  var _ODDBALL_REFS = {};
  var _odd = _ODDBALL_REFS[String(item.itemNum || '').trim().toUpperCase()];
  if (_odd) return _odd;
  // Deep-link COTT references straight to the item anchor (cott-anchors.js).
  if (item.refLink) return (typeof window!=='undefined' && window.cottAnchorUrl)
      ? window.cottAnchorUrl(item.refLink, item.itemNum, window.cottRowWords ? window.cottRowWords(item) : '', item.variation || '') : item.refLink;
  // v0.9.1175 (Brad: "6464-100 is on the cott site. why does this link to a google
  // search for a lionel 6464-100"). Because THIS row has no reference of its own —
  // and his want had matched the BOX row (the card even badged it PAPER / BOX /
  // MISC), which carries the number but not the reference. The master indexes an
  // item, its box and its paperwork under one number; the COTT page describes the
  // item, and it is the same page whichever of those rows the app happened to land
  // on. So: borrow a sibling's reference before falling back to a search.
  //
  // Same era first — a postwar row must not borrow a modern reissue's page.
  try {
    var _sib = null;
    var _bucket = (typeof window !== 'undefined' && window._mbAllGet)
      ? window._mbAllGet(String(item.itemNum || '').trim())
      : ((typeof state !== 'undefined' && state.masterByItem && state.masterByItem.get)
          ? state.masterByItem.get(String(item.itemNum || '').trim()) : null);
    // 2026-12-03 (linkmaker; customer Paul Harris; [stated] Brad 09:02 CT "yes then emergency
    // ship it"): the borrow went by NUMBER alone. Its one guard — same era — does nothing for a
    // hand-typed copy (no era), so Paul's Kadee 40814 boxcar opened "View on Atlas" = Atlas N
    // 40814, a Milwaukee Road hopper. A lender must now be the SAME MAKER (and, when both say,
    // the same scale); a copy with no era and no maker borrows nothing — it falls to the
    // search below (maker + number + its own words). Test: tests/link_maker_tests.js.
    // The item's maker is asked only once a lender is actually in view (a list row with no
    // same-number row to borrow from asks nothing — maker_search_tests X1 counts the asks).
    var _myMaker = null;
    if (_bucket && _bucket.length) {
      for (var _b = 0; _b < _bucket.length; _b++) {
        var _r = _bucket[_b];
        if (!_r || !_r.refLink || _r === item) continue;
        if (item._era && _r._era && _r._era !== item._era) continue;   // same era only
        if (_myMaker === null) {
          _myMaker = _rrLinkMakerOf(item);
          if (!item._era && !_myMaker) break;                          // nobody knows who made it: borrow nothing
        }
        if (!_rrLinkLenderFits(item, _myMaker, _r)) continue;          // same maker (and scale)
        _sib = _r; break;
      }
    }
    if (_sib) {
      return (typeof window !== 'undefined' && window.cottAnchorUrl)
        ? window.cottAnchorUrl(_sib.refLink, item.itemNum, window.cottRowWords ? window.cottRowWords(item) : '', item.variation || '') : _sib.refLink;
    }
  } catch (eSib) {}
  // ── v0.9.1188 — direct link or Google, nothing in between ─────────────────
  // Brad: "if we dont have the direct link for an item, i don't want lionel.com
  // search engine. that is when we google it. the prewar will have to be
  // googled until cott has all their links up."
  //
  // This retires v1187's lionel.com/search tail AND the two rungs that BUILT
  // mthtrains product URLs from the bare number (the v1183 tinplate rung and
  // the MTH-tab rung). Those guesses were checked against MTH's own site index
  // on 2026-07-30: master 1.59 now carries the real link for every MTH item
  // that has a page — including 137 the guess would have 404'd on, because the
  // live page carries a -0/-1 suffix the master number drops. After 1.59, the
  // only rows these rungs could still fire on are the ones PROVEN to have no
  // page, so a constructed URL here is a dead link and nothing else.
  //
  // The Google query restores item 8's v1175 form, which Brad specified
  // ("we need to search the era in this case postwar with it"): a bare
  // "Lionel 6464-100" search is dominated by modern reissues carrying the
  // same number, so the era word a person would type goes in. MTH rows say
  // MTH; 11-##### is MTH's numbering wearing Lionel's name (v1183), so it
  // says MTH whichever tab it sits in.
  if (item.itemNum) {
    var _tabL = String(item._tab || '').toLowerCase();
    var _numT = String(item.itemNum).trim();
    // ── v0.9.1768 ──────────────────────────────────────────────────────────
    // WAS: an MTH branch and a Lionel branch that hardcoded 'Lionel ' for every
    // Lionel-tab row, plus the era word for modern. Brad's item 2300 is
    // AMERICAN FLYER and searched as Lionel; "modern" was ignored by Google
    // ("Missing: modern" on his own result page). Both branches now ask
    // rrSearchTerms (app.js), which is the ONE place that knows the brand
    // follows the GAUGE and which era words are worth sending.
    var _isMth = _tabL.indexOf('mth') === 0 || /^11-\d{3,}$/.test(_numT);
    if (_isMth || _tabL.indexOf('lionel') === 0) {
      var _gq1 = (typeof rrSearchTerms === 'function') ? rrSearchTerms(item) : '';
      if (_gq1) return 'https://www.google.com/search?q=' + encodeURIComponent(_gq1);
    }
    // ── v0.9.1245 — every other maker gets a search too ───────────────────
    // Until now this returned '' for them, so a Weaver, K-Line, Williams,
    // Marx, RMT or Menards item showed NO reference affordance at all — not a
    // bad link, no link. Weaver alone is 12,568 rows.
    //
    // These are makers with no live product site to point at (Weaver closed in
    // 2015), so a search IS the honest answer — but it has to be a search that
    // works, and a 30-item pilot on 2026-08-01 measured what does:
    //
    //   • The bare number is far too generic. Maker + number + road name is
    //     what finds the item.
    //   • Weaver's -L / -S / -LP / -SP suffixes are the 3-rail / 2-rail
    //     version of ONE model. In the wild the suffix is either absent or
    //     written without the dash (U16011L, EBC56D), so searching "1055-S"
    //     matches nothing while "1055" finds it. Strip it.
    //   • A Weaver CUSTOM RUN row has no catalogue number at all — that is
    //     Weaver's own stock-number field saying so. Searching the words
    //     "CUSTOM RUN" is worse than useless, so those rows search on what
    //     they DO have: the road name, the car type and the road number.
    // v0.9.1838 (N5): the number comes from the shared rule (rrSearchNumber —
    // the Weaver suffix strip and the CUSTOM RUN rule), so it exists ONCE. The
    // maker is _makerForTab, which is exactly what rrSearchBrand answers for
    // these tabs (and the gate: a tab with no maker falls to the search below).
    // The wording of this search is unchanged — it was measured on a 30-item pilot.
    var _maker = _makerForTab(_tabL);
    if (_maker) {
      var _isCustom = /^CUSTOM RUN/i.test(_numT);
      var _base = (typeof rrSearchNumber === 'function') ? rrSearchNumber(item) : (_isCustom ? '' : _numT.replace(/-(L|S|LP|SP)$/i, ''));
      var _bits = [_maker, _base, item.roadName || '',
                   _isCustom ? (item.itemType || '') : '',
                   _isCustom ? (item.variation || '') : ''];
      var _gq3 = _bits.filter(Boolean).join(' ').trim();
      if (_gq3 !== _maker) {
        return 'https://www.google.com/search?q=' + encodeURIComponent(_gq3);
      }
    }
  }
  // ── v0.9.1509 (Brad, S81: manual CA-SO8912 had no link at all) ─────────
  // Manual/imported items have no _tab and often a number scheme we can't
  // reason about — but the owner's own words are exactly what a person
  // would Google. Maker + number + first words of their description.
  var _mDesc = String(item.yourDescription || item.description || '').trim();
  // Session 85: CUSTOM RUN is Weaver's stock-number field saying there ISN'T
  // a number (the v1245 rule) — the v1509 fallback was resurrecting a literal
  // "CUSTOM RUN" search for rows with nothing else to say.
  var _mNum = String(item.itemNum || '').trim();
  if (/^custom\s*run$/i.test(_mNum)) _mNum = '';
  if (_mNum || _mDesc) {
    var _mMaker = String(item.manufacturer || '').trim();
    // v0.9.1512 (Brad: a numberless "George H Bush 1992 Whistlestop Michigan"
    // searched the REAL campaign train). Without a maker the query has to say
    // it is a model, or the world answers instead of the hobby.
    var _mQ = [_mMaker,
               _mNum,
               _mDesc.split(/\s+/).slice(0, 8).join(' '),
               _mMaker ? '' : 'model train'].filter(Boolean).join(' ');
    if (_mQ.length > 3) return 'https://www.google.com/search?q=' + encodeURIComponent(_mQ);
  }
  return '';
}

// The maker a tab is about, for tabs whose items have no manufacturer site.
// Named rather than derived from the tab title so a renamed tab fails loudly
// (no link) instead of quietly searching for the wrong company.
function _makerForTab(tabLower) {
  var t = String(tabLower || '');
  var MAKERS = [
    ['weaver',     'Weaver'],
    ['gilbert',    'A.C. Gilbert'],        // v0.9.1686
    ['american models', 'American Models'],
    ['s-helper',   'S-Helper Service'],
    ['k-line',     'K-Line'],
    ['williams',   'Williams'],
    ['marx',       'Marx'],
    ['rmt',        'RMT'],
    ['menards',    'Menards'],
    ['3rd rail',   '3rd Rail'],
    ['usa trains', 'USA Trains'],
    ['lgb',        'LGB'],
    ['marklin',    'Marklin'],  // v0.9.1690
    ['kato',       'Kato']      // v0.9.1693
  ];
  for (var i = 0; i < MAKERS.length; i++) {
    if (t.indexOf(MAKERS[i][0]) === 0) return MAKERS[i][1];
  }
  return '';
}
if (typeof window !== 'undefined') window._makerForTab = _makerForTab;
if (typeof window !== 'undefined') window._itemExternalLinkURL = _itemExternalLinkURL;

function _itemExternalLinkHTML(item) {
  var url = _itemExternalLinkURL(item);
  if (!url) return '';
  var title = 'View on ' + _externalSiteLabel(url);
  // v0.9.1190: the icon stays 11px, but its CLICKABLE box was 11px too — and
  // measured live in Brad's own browser, an 11x11 target is a coin toss.
  // Padding grows the hit area to ~27px; the matching negative margins mean
  // the layout does not move a pixel, so every row and banner using this
  // helper looks exactly as it did. z-index keeps the enlarged box above the
  // row behind it instead of buried under it.
  return '<a href="' + url + '" target="_blank" rel="noopener" '
       + 'onclick="event.stopPropagation()" title="' + title + '" '
       + 'style="margin-left:5px;vertical-align:middle;color:var(--text-dim);'
       + 'opacity:0.6;text-decoration:none;display:inline-flex;'
       + 'padding:8px;margin-top:-8px;margin-bottom:-8px;margin-right:-8px;'
       + 'box-sizing:content-box;position:relative;z-index:1" '
       + 'onmouseover="this.style.opacity=\'1\'" '
       + 'onmouseout="this.style.opacity=\'0.6\'">'
       + '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" '
       + 'stroke="currentColor" stroke-width="2.5">'
       + '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'
       + '<polyline points="15,3 21,3 21,9"/>'
       + '<line x1="10" y1="14" x2="21" y2="3"/></svg></a>';
}
if (typeof window !== 'undefined') window._itemExternalLinkHTML = _itemExternalLinkHTML;

// ── Cross-era search banner ──
// When a search term is active on the master catalog, show a banner offering to
// re-run the same search in other eras. Button click switches era + preserves term.
function _renderCrossEraSearchBanner(searchTerm) {
  var BANNER_ID = 'cross-era-search-banner';
  var existing = document.getElementById(BANNER_ID);
  // Remove banner if no search or on My Collection view
  if (!searchTerm || !searchTerm.trim() || state.filters.owned) {
    if (existing) existing.remove();
    return;
  }
  // S151 follow-up: in 'all' meta-era mode the search already spans every
  // era, so offering 'search in [other era]' is noise. Skip the banner.
  if (typeof _currentEra !== 'undefined' && _currentEra === 'all') {
    if (existing) existing.remove();
    return;
  }
  // Build list of OTHER eras (skip current AND the 'all' meta-era —
  // it's not a real era you can switch a search to). Honor user's
  // enabled-eras preference so disabled eras don't show in the banner.
  var otherEras = Object.keys(ERAS).filter(function(k) {
    if (k === _currentEra) return false;
    // Session 117: keep the 'all' meta-era as an option — clicking it
    // switches to All Collection mode and re-runs the same search across
    // every era at once (cross-era search without era-by-era hopping).
    if (typeof _isEraEnabled === 'function' && !_isEraEnabled(k)) return false;
    return true;
  });
  if (!otherEras.length) { if (existing) existing.remove(); return; }
  // HTML-escape the search term for safe display + safe JS string arg
  var esc = String(searchTerm).replace(/[<>"'&]/g, function(c){
    return {'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c];
  });
  var jsArg = String(searchTerm).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
  var btns = otherEras.map(function(k) {
    var lbl = (ERAS[k] && ERAS[k].label) || k;
    return '<button onclick="_searchInOtherEra(\'' + k + '\', \'' + jsArg + '\')" '
      + 'style="padding:0.35rem 0.75rem;border-radius:6px;border:1px solid var(--border);'
      + 'background:var(--surface2);color:var(--text);font-family:var(--font-body);'
      + 'font-size:0.78rem;font-weight:600;cursor:pointer;white-space:nowrap" '
      + 'title="Search &quot;' + esc + '&quot; in ' + lbl + '">Search ' + lbl + '</button>';
  }).join('');
  var html = '<div id="' + BANNER_ID + '" '
    + 'style="display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;'
    + 'margin:0.4rem 0 0.6rem;padding:0.55rem 0.75rem;'
    + 'background:var(--surface);border:1px solid var(--border);border-radius:14px">'
    + '<span style="font-size:0.78rem;color:var(--text-dim);font-family:var(--font-body)">'
    + 'Not finding it? Search &ldquo;<strong style="color:var(--text)">' + esc + '</strong>&rdquo; in&nbsp;</span>'
    + btns
    + '</div>';
  if (existing) {
    existing.outerHTML = html;
  } else {
    // Insert just above the items table container
    var host = document.querySelector('#page-browse .item-table');
    if (host && host.parentNode) {
      host.insertAdjacentHTML('beforebegin', html);
    }
  }
}

// ── Session 127 ─ Cross-scope search trigger + result renderer ──────────────
// Called from the banner button when an in-scope search returns 0 results and
// the user wants to broaden the search to every other era they have access to.
async function _triggerCrossScopeSearch() {
  if (typeof _crossScopeSearch !== 'function') return;
  var area = document.getElementById('cross-scope-search-area');
  if (area) {
    area.innerHTML = '<div style="padding:2rem 1rem;text-align:center;color:var(--text-dim)">'
      + '<div style="font-size:1.5rem;margin-bottom:0.5rem">🔍</div>'
      + '<p>Searching across all your eras\u2026</p></div>';
  }
  var query = state.filters.search || '';
  var results = await _crossScopeSearch(query);
  if (!area) area = document.getElementById('cross-scope-search-area');
  if (!area) return;
  if (!results || results.length === 0) {
    area.innerHTML = '<div style="padding:2rem 1rem;text-align:center;color:var(--text-dim)">'
      + '<div style="font-size:2rem;margin-bottom:0.5rem">\ud83e\udd14</div>'
      + '<p style="font-weight:600">No matches anywhere</p>'
      + '<p style="font-size:0.85rem;margin-top:0.4rem">Not in any of your other eras either.</p>'
      + '</div>';
    return;
  }
  function _esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function _jsArg(s) {
    return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  }
  var colors = (window.WHAT_I_COLLECT && window.WHAT_I_COLLECT.eraColors) || {};
  var html = '<div style="padding:0.75rem 0.5rem">'
    + '<p style="font-weight:600;margin:0 0 0.6rem;text-align:center">Found ' + results.length + ' result' + (results.length===1?'':'s') + ' in your other eras</p>'
    + '<div style="display:flex;flex-direction:column;gap:0.4rem;text-align:left;max-width:760px;margin:0 auto">';
  results.forEach(function(r) {
    var era = (typeof ERAS !== 'undefined' && ERAS[r.e]) || {};
    var eraLabel = era.label || r.e;
    var accent = colors[r.e] || 'var(--accent)';
    var nEsc = _esc(r.n);
    var rEsc = _esc(r.r);
    var dEsc = _esc(r.d);
    var vEsc = _esc(r.v);
    var dShort = dEsc.length > 100 ? (dEsc.substring(0,100) + '\u2026') : dEsc;
    html += '<div onclick="_openInOtherEra(\'' + _jsArg(r.n) + '\', \'' + r.e + '\', \'' + _jsArg(r.v) + '\')" '
      + 'style="display:flex;align-items:center;gap:0.5rem;padding:0.55rem 0.65rem;border-radius:7px;border:1px solid var(--border);background:var(--surface);cursor:pointer">'
      + '<span style="display:inline-block;padding:2px 7px;border-radius:4px;font-size:0.62rem;font-weight:700;letter-spacing:0.05em;color:' + rrInkOn(accent) + ';background:' + accent + ';white-space:nowrap;flex-shrink:0">' + _esc(eraLabel) + '</span>'
      + '<span style="font-weight:600;font-size:0.9rem;flex-shrink:0">' + nEsc + (vEsc ? ' <span style="color:var(--text-dim);font-weight:400;font-size:0.78rem">' + vEsc + '</span>' : '') + '</span>'
      + (rEsc ? '<span style="color:var(--text-mid);font-size:0.82rem;white-space:nowrap">' + rEsc + '</span>' : '')
      + (dShort ? '<span style="color:var(--text-dim);font-size:0.78rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0">' + dShort + '</span>' : '')
      + '</div>';
  });
  html += '</div></div>';
  area.innerHTML = html;
}
window._triggerCrossScopeSearch = _triggerCrossScopeSearch;

// ══════════════════════════════════════════════════════════════
//  browse.js — Browse Page, Filters, Tab Renderers
//  Extracted from app.js (Session 63)
//
//  Dependencies (globals from app.js, loaded before this file):
//    state, showPage, showToast, normalizeItemNum, showItemDetailPage,
//    buildWantPage, buildSetsPage, buildSoldPage, buildForSalePage,
//    buildQuickEntryList, openItem, openWizard, _isAdmin,
//    findPD, findPDKey, isTender
//
//  Dependencies (from sheets.js):
//    sheetsGet, sheetsAppend
// ══════════════════════════════════════════════════════════════

// ── BROWSE ──────────────────────────────────────────────────────

// Helper: build display item number with P/D suffix for AA/AB units
// Session 168: small "NO #" tag for items that have no catalog number. Their
// auto-generated name lives in the number slot; real catalog numbers never
// contain a space, so a space reliably means "name, not number." Returns ''
// for real numbers, so it is safe to call at ANY number-display spot.
// 2026-11-27 (nonumlabel): "name, not number" is asked of THE one rule,
// rrNoNumberName (config.js) — a space, or the copy's own Custom Name — so a
// one-word name ("Amtrak") gets its tag too.
function _noNumTag(itemNum, pd){
  var v = String(itemNum == null ? '' : itemNum);
  if (!((typeof rrNoNumberName === 'function') ? rrNoNumberName(v, pd) : v.indexOf(' ') !== -1)) return '';
  return ' <span style="font-size:0.58rem;font-weight:700;letter-spacing:0.04em;color:var(--text-dim);background:var(--surface2);border:1px solid var(--border);border-radius:4px;padding:0.05rem 0.3rem;vertical-align:middle;white-space:nowrap">NO #</span>';
}
if (typeof window !== 'undefined') window._noNumTag = _noNumTag;

function _displayItemNum(item) {
  if (!item) return '';
  var num = item.itemNum || '';
  var pd = item.poweredDummy || '';
  if (pd === 'P') return num + '-P';
  if (pd === 'D') return num + '-D';
  return num;
}


// v0.9.1711: the road-name searchable combobox (_roadCombo*) lived here.
// Its elements (#road-combo, #road-combo-list, #filter-road-input,
// #road-combo-clear) are born nowhere, so every function was a guarded
// no-op; window._roadComboValue could only ever be ''. Removed (finding D,
// sweep 2). Road filtering by state.filters.road is unchanged.

// ── Alias-aware search: expands abbreviations & nicknames ──
// v0.9.1316 (Brad: "why does the text search not work"): it ran, but matched
// EVERYTHING. "helicopter" CONTAINS the two-letter alias keys "co", "ic" and
// "el", and the old substring rule (query.includes(key)) expanded all three
// groups — whose term "co" matches nearly every description in the catalog
// ("LOCOmotive", "SunoCO"), so the list never narrowed and the search looked
// dead. Two word-boundary rules fix it without losing the shorthand:
//   1. a key found INSIDE the query counts only as a WHOLE WORD
//      ("c&o boxcar" still expands C&O; "helicopter" no longer trips "co");
//   2. a SHORT alias term (≤3 chars) matches the haystack only as a whole
//      word ("co" hits "C O gondola", never "Sunoco").
// The prefix direction — typing "fairbank" reaching "fairbanks-morse" — is
// unchanged.
function _aliasTermHit(haystack, term) {
  if (term.length > 3) return haystack.includes(term);
  return (' ' + haystack + ' ').indexOf(' ' + term + ' ') >= 0;
}
// v0.9.1582 (Scott's report, act two): the alias KEY SCAN ran per ROW —
// Object.keys(SEARCH_ALIASES) rebuilt and ~100 keys re-tested for every
// one of 141,854 rows, 3.9s per search MEASURED, for an answer that
// depends only on the QUERY. The expansion is now computed once per
// query (memoized) and each row just tests the resulting term list.
// Semantics are byte-identical: same direct-group + partial-key rules,
// same _aliasTermHit word-boundary discipline. 3,905ms -> ~150ms.
var _aliasQCache = { q: null, terms: null };
function _aliasTermsFor(query) {
  if (_aliasQCache.q === query) return _aliasQCache.terms;
  var terms = [];
  var direct = SEARCH_ALIASES[query];
  if (direct) terms = terms.concat(direct);
  var keys = Object.keys(SEARCH_ALIASES);
  var qPad = ' ' + query + ' ';
  for (var k = 0; k < keys.length; k++) {
    var kIn = keys[k].includes(query)                      // query is a fragment of the key (fairbank)
      || qPad.indexOf(' ' + keys[k] + ' ') >= 0;           // key sits in the query as a WHOLE WORD
    if (kIn) terms = terms.concat(SEARCH_ALIASES[keys[k]]);
  }
  _aliasQCache = { q: query, terms: terms };
  return terms;
}
function _aliasSearch(haystack, query) {
  // Direct match first (fast path)
  if (haystack.includes(query)) return true;
  var terms = _aliasTermsFor(query);
  for (var i = 0; i < terms.length; i++) {
    if (_aliasTermHit(haystack, terms[i])) return true;
  }
  return false;
}

function populateFilters() {
  // v0.9.1706: built from every catalog row (261–461ms measured, three times
  // per startup) for two dropdowns nobody can see until the catalog page or
  // My Collection is open. Same hold as the page builders: off screen means
  // stale, and rrPageShown() refills them — BEFORE the repaint whose chips
  // read them (RR_DEFERRABLE lists 'filters' first for exactly that reason).
  if (typeof rrHoldRepaint === 'function' && rrHoldRepaint('filters', populateFilters)) return;
  // v0.9.1711: a Session-155 pass that normalised and counted every road name
  // across the whole catalog ran here on every fill — and fed only the road
  // combobox, whose elements no longer exist. Gone with it.
  const typeEl = document.getElementById('filter-type');
  // Session 118 Phase C: reset dropdown to fix triple-rebuild bug AND populate from TYPE_BUCKETS (clean tier-1 buckets, alphabetical by short label).
  typeEl.innerHTML = '<option value="">All Types</option>';
  // Session 125: only show buckets present in current era's masterData.
  const types = (typeof _bucketsInCurrentEra === 'function')
    ? _bucketsInCurrentEra()
    : (window.TYPE_BUCKETS || []).map(function(b){ return b.label; });
  // v0.9.1878: the catalog's "Paper" bucket is paper AND boxes, magazines,
  // forms, catalogs… (its id, type-groups.js). Shown under its full name so it
  // cannot be mistaken for the collector's own "📄 Paper Items" section below;
  // the VALUE stays the bucket label the row test compares against.
  types.forEach(t => { const o = document.createElement('option'); o.value = t; o.textContent = (t === _RR_PAPER_BUCKET) ? 'Paper / Box / Misc' : t; typeEl.appendChild(o); });

  // Add the non-train sections as a group (EPHEMERA_TABS, config.js — v0.9.1843)
  // Also add catalog sub-types actually present in data
  const catSubTypes = [...new Set(
    Object.values(state.ephemeraData.catalogs||{}).map(it=>it.catType).filter(Boolean)
  )].sort();
  // v0.9.1321 (retired-bucket census, the one live v0.9.1295 blind spot):
  // these options offered themselves ONLY when the old ephemera BUCKETS had
  // entries — but since v0.9.990 typed rows in the items store (itemType
  // 'Paper', 'Catalog', …) belong to those sections too, and an owner whose
  // paper is all typed rows never got the option at all. Both stores count
  // now (type keys mirror renderBrowse's _SEC_TYPES).
  // v0.9.1843: which section a Type names is decided ONCE (ephSectionOfType,
  // config.js) — every accepted spelling, the old ones included.
  const _typedHas = {};
  EPHEMERA_TABS.forEach(function (t) { _typedHas[t.id] = false; });
  Object.values(state.personalData || {}).forEach(function (p) {
    if (!p || !p.owned) return;
    const _sec = ephSectionOfType(p.itemType);
    if (_sec) _typedHas[_sec] = true;
  });
  const hasCatalogs = Object.keys(state.ephemeraData.catalogs||{}).length > 0 || _typedHas.catalogs;
  const hasPaper    = Object.keys(state.ephemeraData.paper||{}).length > 0 || _typedHas.paper;
  const hasMockups  = Object.keys(state.ephemeraData.mockups||{}).length > 0 || _typedHas.mockups;
  const hasOther    = Object.keys(state.ephemeraData.other||{}).length > 0 || _typedHas.other;
  const hasIS       = Object.keys(state.isData||{}).length > 0;
  const userEph = (state.userDefinedTabs||[]).filter(t => Object.keys(state.ephemeraData[t.id]||{}).length > 0);
  const hasAnyEph = hasCatalogs || hasPaper || hasMockups || hasOther || hasIS || userEph.length > 0;

  // Session 125: only show "My Collection" ephemera section if user actually has any.
  if (hasAnyEph) {
    const sep = document.createElement('option');
    sep.disabled = true; sep.textContent = '── My Collection ──';
    typeEl.appendChild(sep);
    if (hasCatalogs) {
      const oCat = document.createElement('option'); oCat.value = 'Catalog'; oCat.textContent = '📒 Catalogs (all)'; typeEl.appendChild(oCat);
      catSubTypes.forEach(ct => {
        const o2 = document.createElement('option'); o2.value = ct; o2.textContent = '  ' + ct + ' Catalog'; typeEl.appendChild(o2);
      });
    }
    // The other three sections: value = the section's `single` (what the row
    // test recognises), text = its emoji + label — both from the ONE definition.
    const _secOpt = function (id) {
      const t = ephTab(id); if (!t) return;
      const o = document.createElement('option'); o.value = t.single; o.textContent = t.emoji + ' ' + t.label; typeEl.appendChild(o);
    };
    if (hasPaper)   _secOpt('paper');
    if (hasMockups) _secOpt('mockups');
    if (hasOther)   _secOpt('other');
    if (hasIS)      { const o = document.createElement('option'); o.value = 'Instruction Sheet'; o.textContent = '📋 Instruction Sheets'; typeEl.appendChild(o); }
    userEph.forEach(t => {
      const o = document.createElement('option'); o.value = t.label; o.textContent = '⭐ ' + t.label; typeEl.appendChild(o);
    });
  }

  // Session 119: re-sync dropdown to whatever filter is held in state.
  // Era-switch rebuilds this dropdown which used to silently blank the
  // visual selection even though state.filters.type was still active.
  // The browser silently no-ops if the value isn't in the new options
  // (self-healing — old raw itemType values from pre-bucket era).
  if (typeEl) typeEl.value = state.filters.type || '';
}

function applyFilters() {
  state.filters.type = document.getElementById('filter-type').value;
  state.filters.quickEntry = '';
  state.filters.imported = '';
  state.filters.needsDetails = '';
  state.filters.ownMaker = ''; state.filters.subCollection = ''; state.filters.subType = ''; // QE filter only applies in My Collection view
  state.filters.road = '';   // v0.9.1711: was window._roadComboValue, which the dead combobox left at ''
  state.filters.wantList = false;
  state.currentPage = 1;
  renderBrowse();
}

function toggleFilter(name) {
  state.filters[name] = !state.filters[name];
  document.getElementById('toggle-' + name).classList.toggle('on', state.filters[name]);
  state.currentPage = 1;
  renderBrowse();
}

function resetFilters() {
  // Restore Master Catalog title and Identify button
  const titleEl = document.querySelector('#page-browse > .page-title > span');
  if (titleEl) {
    titleEl.textContent = 'Master Catalog';
    titleEl.style.cssText = '';
  }
  // Restore table headers to default (era-aware)
  const thead = document.querySelector('#page-browse .item-table thead tr');
  if (thead) {
    // Session 129: consolidated to use the same 3-way (Atlas / MTH / Lionel)
    // logic as _refreshBrowseHeaders so MTH eras get the correct headers here too.
    if (typeof _refreshBrowseHeaders === 'function') {
      _refreshBrowseHeaders();
    } else {
      var _isAtlasEra = (typeof _currentEra !== 'undefined' && _currentEra === 'atlas');
      thead.innerHTML = _isAtlasEra ? _atlasBrowseHeaders() : _lionelBrowseHeaders();
    }
  }
  var _tbl = document.querySelector('#page-browse .item-table');
  if (_tbl) _tbl.classList.remove('collection-view');
  var _fbMaster = document.querySelector('#page-browse .filter-bar');
  if (_fbMaster) _fbMaster.style.display = '';
  removeQEFilter();
  state.filters.owned = false;
  state.filters.unowned = false;
  state.filters.boxed = false;
  state.filters.wantList = false;
  state.filters.type = '';
  state.filters.road = '';
  state.filters.quickEntry = '';
  state.filters.imported = '';
  state.filters.needsDetails = '';
  state.filters.ownMaker = '';
  state.filters.subCollection = '';
  state.filters.subType = '';
  state.filters.group = '';   // v0.9.2037
  state.currentPage = 1;
  document.getElementById('filter-type').value = '';
  applyFilters();   // v0.9.1711: was _roadComboClear(), which only ever reached this call
  state._browseTab = 'items';
  renderBrowseTab('items');
}

function filterOwned(qe, group) {
  resetFilters();
  state.filters.owned = true;
  if (qe) state.filters.quickEntry = qe;
  if (group) state.filters.group = group;   // v0.9.2037: a dashboard card's group (rrCollGroupOpen)
  // Switch title to My Collection List — styled to match button size
  const titleEl = document.querySelector('#page-browse > .page-title > span');
  if (titleEl) {
    titleEl.textContent = 'My Collection List';
    titleEl.style.cssText = 'font-family:var(--font-head);font-size:0.95rem;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:var(--text)';
  }
  // Show Share button for collection view — place it to the RIGHT of the + Add
  // button (inside the quick-actions container) so both sit at the top-right.
  var _qaActions = document.querySelector('#page-browse > .page-title > .qa-tr-actions');
  var _btnArea = _qaActions || document.querySelector('#page-browse > .page-title > div');
  // v0.9.1545 (Brad): "move the button to here, make it the same size and
  // shape as the trains filter, and change the text to Edit Headers." It now
  // lives on the Show: row directly above the headings it edits — see the
  // jump-bar builder below. (v0.9.1711: the line that removed a stray copy of
  // the old #cols-btn-collection is gone — nothing has built one since 1545.)
  if (_btnArea && !document.getElementById('share-btn-collection')) {
    var _shareBtn = document.createElement('button');
    _shareBtn.id = 'share-btn-collection';
    _shareBtn.className = 'btn';
    _shareBtn.onclick = function() { if (typeof startShareMode === 'function') startShareMode('collection'); };
    _shareBtn.style.cssText = 'display:flex;align-items:center;gap:0.4rem;border:1.5px solid #2ecc71;color:var(--t-green);background:rgba(46,204,113,0.1);font-weight:600;font-size:0.85rem;padding:0.5rem 0.9rem';
    _shareBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg> Share';
    _btnArea.appendChild(_shareBtn);
  }
  // Update table headers for collection view
  if (typeof _renderCollectionHeader === 'function') _renderCollectionHeader();
  var _fbOwned = document.querySelector('#page-browse .filter-bar');
  if (_fbOwned) _fbOwned.style.display = 'none';
  var _tbl2 = document.querySelector('#page-browse .item-table');
  if (_tbl2) _tbl2.classList.add('collection-view');
  renderBrowse();
  // Update tab visibility for collection context
  state._browseTab = 'items';
  renderBrowseTab('items');
  // v0.9.1711: a 50ms timer used to remove stray #qe-only-toggle /
  // #imp-only-toggle / #nd-only-toggle pills and then carried the old QE-only
  // checkbox builder after an unconditional return. None of those elements is
  // built anywhere any more; the timer is gone (finding D, sweep 2).
}

// v0.9.2037 — a dashboard card's tap: My Collection, this GROUP only.
// Lars (2026-10-28): "would be cool if these windows were also a link to view
// the specific items". The group names are THE list in config.js
// (rrCollGroupNames); the chip and the row test (_copyPasses) ask the same
// rrCollGroupOf the card counted with, so the card's number is the row count.
// Other holds paper and catalog rows too, so it opens the combined view.
function rrCollGroupOpen(name) {
  if (rrCollGroupNames().indexOf(name) < 0) return;
  state._collSection = (name === RR_COLL_GROUP_OTHER) ? 'all' : 'trains';
  state._collSecBeforeSearch = null;
  showPage('browse', document.querySelector('.nav-item[onclick*="filterOwned"]'));
  filterOwned('', name);
}
if (typeof window !== 'undefined') window.rrCollGroupOpen = rrCollGroupOpen;

function removeQEFilter() {
  // Session 158 removed the QE checkbox and legacy dropdown here; v0.9.1711:
  // neither #qe-only-toggle nor #filter-quick-inline is built anywhere now,
  // so only the state reset remains.
  state.filters.quickEntry = '';
  state.filters.imported = '';
  state.filters.needsDetails = '';
  state.filters.ownMaker = '';
  state.filters.subCollection = '';
  state.filters.subType = '';
  state.filters.group = '';   // v0.9.2037
}

// ── filterByType (from between non-browse blocks) ───────────
function filterByType(type) { document.getElementById('filter-type').value = type; showPage('browse'); applyFilters(); }

function buildBrowse() {
  // Step 3a: restore the section the user last had open (from chip state).
  try {
    var _raw = localStorage.getItem('lv_browse_filter_state');
    if (_raw) {
      var _st = JSON.parse(_raw);
      var _savedSec = (_st && _st.section) ? _st.section : 'items';
      var _tab = (typeof _PH_SECTION_TO_TAB !== 'undefined' && _PH_SECTION_TO_TAB[_savedSec]) || _savedSec;
      if (_tab && _tab !== 'items' && typeof renderBrowseTab === 'function') {
        renderBrowseTab(_tab);
        return;
      }
    }
  } catch(e) {}
  renderBrowse();
}

var _lastBrowseHash = '';

// v0.9.1251 (row-identity audit, finding 13): ONE reader for "the list on
// screen is stale — redraw it".
//
// Rendered rows carry their masterData INDEX baked into their onclick. Any
// code that reorders masterData must therefore repaint whatever list is
// showing. v0.9.1236 fixed this after the background era refresh by calling
// renderBrowse() — but renderBrowse() only draws the ITEMS list. The five
// master sub-tabs (science, construction, paper, other, service) render
// through renderMasterSubTab and were never repainted, so their rows kept
// pre-reorder indices while the user was invited to keep working
// ("loading more eras 2/7"). Clicking a Paper row then opened a different
// catalog item, and answering "yes, I own this" filed the wrong one.
//
// That fix made one caller correct instead of making the fact have one
// answer. This is the one answer: call it after anything that reorders
// masterData, and it draws the tab that is actually visible.
// v0.9.1252 (finding 2): the My Collection PAGE bakes the same masterData
// index into showItemDetailPage(idx), and it is a different page — so
// repainting the browse tab never reached it. It was only ever rebuilt by
// navigating to it. Ask which page is actually on screen and redraw that one.
function rrRepaintBrowse() {
  // v0.9.1706: THE ONE THE STOPWATCH CAUGHT — 36 of the 41 hidden catalog
  // rebuilds in one startup came through here, one per maker as it landed
  // (~300ms each, 12.5s in all, on a desktop). This function already asked
  // "which page is on screen?" — but only to choose WHAT to draw. Now the
  // answer also decides WHETHER: neither the catalog page nor My Collection
  // on screen means mark them stale and stop; rrPageShown() runs this once
  // when either is next revealed. Deferred, never dropped.
  if (typeof rrHoldRepaint === 'function' && rrHoldRepaint('browse-repaint', rrRepaintBrowse)) return;
  var active = '';
  try {
    var el = document.querySelector('.page.active');
    active = (el && el.id) || '';
  } catch (e) {}
  try {
    if (active === 'page-collection' && typeof buildCollectionPage === 'function') {
      buildCollectionPage();
      return;
    }
  } catch (e) { console.warn('[rrRepaintBrowse] collection', e); }
  try {
    if (typeof renderBrowseTab === 'function') {
      renderBrowseTab((typeof state !== 'undefined' && state._browseTab) || 'items');
      return;
    }
  } catch (e) { console.warn('[rrRepaintBrowse]', e); }
  if (typeof renderBrowse === 'function') renderBrowse();
}
if (typeof window !== 'undefined') window.rrRepaintBrowse = rrRepaintBrowse;

// ── Browse Tab Controller ─────────────────────────────────────────────────────
function renderBrowseTab(tab) {
  const inCollection = !!state.filters.owned;
  // v0.9.1843: the old "My Mock-ups & Other Items" panel is gone. It drew
  // the mock-up and fourth-section BUCKETS, which nothing has filled since
  // v0.9.990 (those rows live in My Collection, under their section chips),
  // and no button has led to it since the tab strip went (v0.9.1710) — only
  // a stale saved tab could. A saved 'mockups' lands on Items.
  if (tab === 'mockups') tab = 'items';
  state._browseTab = tab || 'items';

  // v0.9.1710 (press audit, finding D): ~24 lines that showed, hid, relabelled
  // and underlined the old browse tab strip's buttons lived here. No btab-
  // element has existed for a long time, so all of it was guarded no-ops. The
  // PANELS below are the live half — those ids are real, in index.html — and
  // they are what actually switches the tab.
  const panels = { items:'browse-items-panel', sets:'browse-sets-panel', catalogs:'browse-catalogs-panel', science:'browse-science-panel', construction:'browse-construction-panel', paper:'browse-paper-panel', other:'browse-other-panel', service:'browse-service-panel', is:'browse-is-panel' };
  if (typeof RR_SERVICE_MANUAL !== 'undefined') panels[RR_SERVICE_MANUAL.BROWSE_TAB] = RR_SERVICE_MANUAL.PANEL;   // v0.9.2005
  Object.entries(panels).forEach(([key, id]) => {
    const el = document.getElementById(id);
    if (el) el.style.display = key === state._browseTab ? '' : 'none';
  });
  _rrMySetsBackSync();   // 2026-11-08 (mysets): the phone's Back steps from My Sets to My Collection

  const filterBar = document.querySelector('#page-browse .filter-bar');
  const disclaimer = document.getElementById('disclaimer-browse');
  const onItems = state._browseTab === 'items';
  if (filterBar) filterBar.style.display = (onItems && !state.filters.owned) ? '' : 'none';
  if (disclaimer) disclaimer.style.display = (onItems && _prefGet('lv_show_disclaimer', 'true') === 'true') ? 'flex' : 'none';
  // Session 157: top search bar is items-only; each sub-panel (catalogs,
  // sets, IS, science, etc.) has its own search input.
  const searchWrap = document.getElementById('browse-search-wrap');
  if (searchWrap) searchWrap.style.display = onItems ? 'flex' : 'none';   // v0.9.1668: '' ERASED the inline display:flex — the box fell to block, the input collapsed to ~20 chars and the clear x dropped below (the whole v1660-1663 saga)

  const titleEl = document.getElementById('browse-title-text');
  const mTitles = { items:'Master Catalog', sets:'Set Master List', catalogs:'Catalog List', science:'Science Sets', construction:'Construction Sets', paper:'Paper Items', other:'Other Items', service:'Service Tools', is:'Instruction Sheet List' };
  const cTitles = { items:'My Collection', sets:'My Sets', catalogs:'My Catalogs & Paper Items' };
  if (typeof RR_SERVICE_MANUAL !== 'undefined') { mTitles[RR_SERVICE_MANUAL.BROWSE_TAB] = RR_SERVICE_MANUAL.LABEL; cTitles[RR_SERVICE_MANUAL.BROWSE_TAB] = RR_SERVICE_MANUAL.MY_TITLE; }   // v0.9.2005
  if (titleEl) titleEl.textContent = (inCollection ? cTitles : mTitles)[state._browseTab] || 'Master Catalog';

  if (state._browseTab === 'items') renderBrowse();
  else if (state._browseTab === 'sets') renderSetsTab();
  else if (state._browseTab === 'catalogs') renderCatalogsTab();
  else if (state._browseTab === 'is') renderISTab();
  else if (state._browseTab === 'science') renderMasterSubTab('science');
  else if (state._browseTab === 'construction') renderMasterSubTab('construction');
  else if (state._browseTab === 'paper') renderMasterSubTab('paper');
  else if (state._browseTab === 'other') renderMasterSubTab('other');
  else if (state._browseTab === 'service') renderMasterSubTab('service');
  else if (typeof RR_SERVICE_MANUAL !== 'undefined' && state._browseTab === RR_SERVICE_MANUAL.BROWSE_TAB
           && typeof renderServiceManualTab === 'function') renderServiceManualTab();   // v0.9.2005
  // Step 2: keep hierarchy chip row in sync when the old tab strip is used.
  if (typeof _renderHierarchyChips === 'function') _renderHierarchyChips();
  // listtop: only the Items tab is pinned — a switch to My Sets / Catalogs unpins (review 2026-11-29, M1)
  try { if (typeof rrListTop === 'function') rrListTop(); } catch (eLt) {}
}

function renderSetsTab() {
  // v0.9.875: browse panel ids renamed browse-sets-* — they used to clash
  // with the Complete Sets page's sets-search/sets-tbody ids, which sent
  // that page's desktop rows into this hidden panel.
  const tbody = document.getElementById('browse-sets-tbody');
  const countEl = document.getElementById('browse-sets-count');
  if (!tbody) return;
  const inColl = !!state.filters.owned;
  const q = (document.getElementById('browse-sets-search')?.value || '').trim().toLowerCase();
  // 2026-11-08 (mysets): in My Collection this panel IS "My Sets" — its
  // heading and way back, and the phone's cards (a phone hides every table).
  const _ui = _rrMySetsPanelUi(inColl);

  // Build owned set lookup from My Sets personal tab (the Master Catalog's
  // "✓ Owned" mark). Session 115's key-per-entry map is catRows now: each row
  // carries its My Sets key, so its buttons and its tap reach that row.
  const ownedSets = {};       // keyed by setNum lowercase -> [mySet entries]
  // 2026-11-03 (PLAN_2026-11-03_OWN_SETS): the collector's OWN sets (a set the
  // catalog doesn't list) are never matched to a catalog set by their number —
  // they are listed on their own below. So is any older row whose number the
  // catalog doesn't have (it used to vanish from this list).
  const _catSetNums = new Set((state.setData || []).map(function (s) { return String(s.setNum || '').toLowerCase(); }));
  const ownRows = [];   // [key, mySet]
  const catRows = [];   // [key, mySet] — 2026-11-08 (mysets): a catalog set you own, ONE row per My Sets row
  Object.entries(state.mySetsData || {}).forEach(function(entry) {
    const k = entry[0], ms = entry[1];
    if (!ms) return;
    const setKey = (ms.setNum || '').toLowerCase();
    if ((typeof rrMySetIsOwn === 'function' && rrMySetIsOwn(ms)) || !setKey || !_catSetNums.has(setKey)) {
      ownRows.push(entry);
      return;
    }
    if (!ownedSets[setKey]) ownedSets[setKey] = [];
    ownedSets[setKey].push(ms);
    catRows.push(entry);
  });

  const _offShelfSets = inColl ? new Set() : (typeof _offShelfEras === 'function' ? _offShelfEras() : new Set());   // v0.9.1796
  // The Master Catalog's list: every catalog set. (2026-11-08, mysets: My
  // Collection no longer filters this list down — that dropped a second copy
  // of a set and a set saved with another year. It draws catList below.)
  const sets = inColl ? [] : ((typeof rrSetsOnView === 'function') ? rrSetsOnView() : (state.setData || [])).filter(s => {   // 2026-11-15 (prewarsets)
    if (s._era && _offShelfSets.has(s._era)) return false;
    if (!q) return true;
    return (s.setNum + ' ' + s.setName + ' ' + s.year + ' ' + s.gauge).toLowerCase().includes(q);
  });
  // 2026-11-08 (mysets): My Collection — each catalog set you own, by its own
  // My Sets key, with the catalog's record beside it for the name, gauge and
  // pieces (the year you saved, or the first printing of that number).
  const catList = !inColl ? [] : catRows.map(function (e) { return [e[0], e[1], _rrCatalogSetOf(e[1])]; }).filter(function (r) {
    if (!q) return true;
    const ms = r[1], s = r[2] || {};
    return [ms.setNum, s.setName || ms.setName, ms.year || s.year, s.gauge].join(' ').toLowerCase().includes(q);
  });
  // The collector's own sets — only in My Collection (the catalog view lists the catalog).
  const ownList = !inColl ? [] : ownRows.filter(function (e) {
    if (!q) return true;
    const ms = e[1];
    return [ms.setNum, ms.setName, ms.year, (typeof rrMySetMaker === 'function' ? rrMySetMaker(ms) : '')].join(' ').toLowerCase().includes(q);
  });
  // 2026-11-14 (onesets — Lars: "Total sets Vs My sets?? Why do I have one
  // showing separately in My Sets? I want all to show under the same Total
  // Sets."): a set the collector entered as ONE item (a modern Lionel set
  // under its own number, say — its catalog type is Set) used to show only
  // under My Collection's Sets chip, and never here; a set entered as a set
  // (a My Sets row) only here. ONE list now: My Sets shows every set owned,
  // whichever way it came in. Such an item opens its own item page.
  const itemList = !inColl ? [] : rrOwnedSetItems().map(function (pd) { return [pd, _rrOwnedSetItemView(pd)]; }).filter(function (r) {
    if (!q) return true;
    const v = r[1];
    return [r[0].itemNum, v.name, v.year, v.maker, v.gauge].join(' ').toLowerCase().includes(q);
  });
  const _nAll = sets.length + catList.length + ownList.length + itemList.length;
  const emptyMsg = inColl ? RR_OWN_SETS.empty : 'No sets found';
  if (countEl) countEl.textContent = _nAll.toLocaleString() + ' set' + (_nAll !== 1 ? 's' : '');
  if (_ui.cards) _ui.cards.innerHTML = '';
  if (!_nAll) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--text-dim)">${emptyMsg}</td></tr>`;
    if (_ui.cards) _ui.cards.innerHTML = '<div style="text-align:center;padding:2rem 0.5rem;color:var(--text-dim)">' + rrEsc(emptyMsg) + '</div>';
    return;
  }
  window._browseFilteredSets = sets;
  const _chip = function (n) { return '<span style="font-family:var(--font-mono);font-size:0.67rem;padding:1px 5px;border-radius:3px;border:1px solid var(--border);background:var(--surface2);color:var(--text-dim)">' + rrEsc(String(n || '')) + '</span>'; };
  tbody.innerHTML = sets.map((s, si) => {
    const k = s.setNum.toLowerCase();
    const mySet = ownedSets[k] ? ownedSets[k].find(ms => ms.year === s.year) || ownedSets[k][0] : null;
    const owned = !!mySet;
    const isQE = mySet && mySet.quickEntry;
    const worthStr = mySet && mySet.estWorth ? _currencySymbol() + parseFloat(mySet.estWorth).toLocaleString() : '';
    const itemChips = s.items.slice(0, 6).map(n =>
      `<span style="font-family:var(--font-mono);font-size:0.67rem;padding:1px 5px;border-radius:3px;border:1px solid var(--border);background:var(--surface2);color:var(--text-dim)">${n}</span>`
    ).join(' ') + (s.items.length > 6 ? `<span style="font-size:0.67rem;color:var(--text-dim)"> +${s.items.length - 6}</span>` : '');
    const ownedBadge = owned
      ? `<span style="color:var(--green);font-size:0.75rem;font-weight:700">✓ Owned</span>`
        + (isQE ? ' <span style="color:var(--t-orange);font-size:0.68rem;font-weight:700" title="Quick Entry">⚡</span>' : '')
        + (worthStr ? `<div style="font-size:0.72rem;color:var(--text-mid);margin-top:2px">${worthStr}</div>` : '')
      : '<span style="color:var(--text-dim);font-size:0.75rem">—</span>';
    return `<tr onclick="showRefItemPopup(&apos;set&apos;,${si})" style="cursor:pointer${owned ? ';background:rgba(46,204,113,0.04)' : ''}">
      <td><span style="font-family:var(--font-mono);color:var(--accent2)">${s.setNum}</span></td>
      <td style="font-size:0.88rem">${s.setName || '—'}</td>
      <td style="font-size:0.85rem;color:var(--text-mid)">${s.year || '—'}</td>
      <td style="font-size:0.85rem;color:var(--text-mid)">${s.gauge || '—'}</td>
      <td style="font-size:0.82rem">${itemChips || '—'}</td>
      <td style="text-align:center">${ownedBadge}</td>
    </tr>`;
  }).join('') + catList.map(function (r) {
    // 2026-11-08 (mysets): a catalog set you own opens ITS OWN page (your
    // copy — condition, worth, pieces), as an own set does; the catalog's
    // popup is the Master Catalog's.
    const k = r[0], ms = r[1], s = r[2] || { items: [] };
    const its = s.items || [];
    const chips = its.slice(0, 6).map(_chip).join(' ') + (its.length > 6 ? '<span style="font-size:0.67rem;color:var(--text-dim)"> +' + (its.length - 6) + '</span>' : '');
    const worth = ms.estWorth ? _currencySymbol() + parseFloat(ms.estWorth).toLocaleString() : '';
    const badge = '<span style="color:var(--green);font-size:0.75rem;font-weight:700">' + rrEsc(RR_OWN_SETS.ownedTag) + '</span>'
      + (ms.quickEntry ? ' <span style="color:var(--t-orange);font-size:0.68rem;font-weight:700" title="Quick Entry">⚡</span>' : '')
      + (worth ? '<div style="font-size:0.72rem;color:var(--text-mid);margin-top:2px">' + rrEsc(worth) + '</div>' : '');
    const acts = (typeof _collectionActionsHTML === 'function') ? _collectionActionsHTML('sets', k, ms) : '';
    const mine = (typeof rrMySetItems === 'function') ? rrMySetItems(ms) : [];   // the pieces you saved with it, as an own set's card counts them
    if (_ui.cards) _ui.cards.insertAdjacentHTML('beforeend', _rrMySetCardHtml(k, ms.setNum || s.setNum, s.setName || ms.setName,
      [ms.year || s.year, s.gauge, mine.length ? mine.length + ' piece' + (mine.length !== 1 ? 's' : '') : ''], false));
    return '<tr data-my-set-key="' + rrEsc(k) + '" onclick="showNonItemDetailPage(\'sets\',\'' + rrJsArg(k) + '\')" style="cursor:pointer;background:rgba(46,204,113,0.04)">'
      + '<td><span style="font-family:var(--font-mono);color:var(--accent2)">' + rrEsc(ms.setNum || s.setNum || '—') + '</span></td>'
      + '<td style="font-size:0.88rem">' + rrEsc(s.setName || ms.setName || '—') + '</td>'
      + '<td style="font-size:0.85rem;color:var(--text-mid)">' + rrEsc(ms.year || s.year || '—') + '</td>'
      + '<td style="font-size:0.85rem;color:var(--text-mid)">' + rrEsc(s.gauge || '—') + '</td>'
      + '<td style="font-size:0.82rem">' + (chips || '—') + '</td>'
      + '<td style="text-align:center">' + badge + '</td>'
      + '<td onclick="event.stopPropagation()" style="text-align:right;white-space:nowrap">' + acts + '</td>'
      + '</tr>';
  }).join('') + ownList.map(function (e) {
    // 2026-11-03 (PLAN_2026-11-03_OWN_SETS): a set the catalog doesn't list —
    // the collector's own. Its pieces are the copies saved under its Group ID;
    // tapping it opens its own page (never a catalog set's).
    const k = e[0], ms = e[1];
    const pieces = (typeof rrMySetItems === 'function') ? rrMySetItems(ms) : [];
    const chips = pieces.slice(0, 6).map(function (pd) {
      return '<span style="font-family:var(--font-mono);font-size:0.67rem;padding:1px 5px;border-radius:3px;border:1px solid var(--border);background:var(--surface2);color:var(--text-dim)">' + rrEsc(String(pd.itemNum || '')) + '</span>';
    }).join(' ') + (pieces.length > 6 ? '<span style="font-size:0.67rem;color:var(--text-dim)"> +' + (pieces.length - 6) + '</span>' : '');
    const maker = (typeof rrMySetMaker === 'function') ? rrMySetMaker(ms) : '';
    const worth = ms.estWorth ? _currencySymbol() + parseFloat(ms.estWorth).toLocaleString() : '';
    const badge = '<span data-own-set="1" style="color:var(--green);font-size:0.75rem;font-weight:700">' + rrEsc(RR_OWN_SETS.listTag) + '</span>'
      + (ms.quickEntry ? ' <span style="color:var(--t-orange);font-size:0.68rem;font-weight:700" title="Quick Entry">⚡</span>' : '')
      + (worth ? '<div style="font-size:0.72rem;color:var(--text-mid);margin-top:2px">' + rrEsc(worth) + '</div>' : '');
    const acts = (typeof _collectionActionsHTML === 'function') ? _collectionActionsHTML('sets', k, ms) : '';
    if (_ui.cards) _ui.cards.insertAdjacentHTML('beforeend', _rrMySetCardHtml(k, ms.setNum, ms.setName,
      [maker, ms.year, pieces.length ? pieces.length + ' piece' + (pieces.length !== 1 ? 's' : '') : RR_OWN_SETS.noItems], true));
    return '<tr data-own-set-key="' + rrEsc(k) + '" onclick="showNonItemDetailPage(\'sets\',\'' + rrJsArg(k) + '\')" style="cursor:pointer;background:rgba(46,204,113,0.04)">'
      + '<td><span style="font-family:var(--font-mono);color:var(--accent2)">' + (ms.setNum ? rrEsc(ms.setNum) : '—') + '</span></td>'
      + '<td style="font-size:0.88rem">' + rrEsc(ms.setName || '—') + (maker ? '<div style="font-size:0.72rem;color:var(--text-dim)">' + rrEsc(maker) + '</div>' : '') + '</td>'
      + '<td style="font-size:0.85rem;color:var(--text-mid)">' + rrEsc(ms.year || '—') + '</td>'
      + '<td style="font-size:0.85rem;color:var(--text-mid)">—</td>'
      + '<td style="font-size:0.82rem">' + (chips || '<span style="color:var(--text-dim)">' + rrEsc(RR_OWN_SETS.noItems) + '</span>') + '</td>'
      + '<td style="text-align:center">' + badge + '</td>'
      + '<td onclick="event.stopPropagation()" style="text-align:right;white-space:nowrap">' + acts + '</td>'
      + '</tr>';
  }).join('') + itemList.map(function (r) {
    // 2026-11-14 (onesets): a set entered as one item. Its row and card open
    // ITS page — the item's, by Inventory ID (never a position) — where every
    // button it has already lives; no actions column here.
    const pd = r[0], v = r[1];
    const inv = String(pd.inventoryId || '');
    const tap = '_openOwnedByInvId(\'' + rrJsArg(inv) + '\')';
    const worth = pd.userEstWorth ? _currencySymbol() + parseFloat(pd.userEstWorth).toLocaleString() : '';
    const badge = '<span style="color:var(--green);font-size:0.75rem;font-weight:700">' + rrEsc(RR_OWN_SETS.ownedTag) + '</span>'
      + (pd.quickEntry ? ' <span style="color:var(--t-orange);font-size:0.68rem;font-weight:700" title="Quick Entry">⚡</span>' : '')
      + (worth ? '<div style="font-size:0.72rem;color:var(--text-mid);margin-top:2px">' + rrEsc(worth) + '</div>' : '');
    if (_ui.cards) _ui.cards.insertAdjacentHTML('beforeend', _rrMySetCardHtml('item:' + inv, pd.itemNum, v.name, [v.maker, v.year, v.gauge], false, tap));
    return '<tr data-my-set-item="' + rrEsc(inv) + '" onclick="' + tap + '" style="cursor:pointer;background:rgba(46,204,113,0.04)">'
      + '<td><span style="font-family:var(--font-mono);color:var(--accent2)">' + rrEsc(pd.itemNum || '—') + '</span></td>'
      + '<td style="font-size:0.88rem">' + rrEsc(v.name || '—') + (v.maker ? '<div style="font-size:0.72rem;color:var(--text-dim)">' + rrEsc(v.maker) + '</div>' : '') + '</td>'
      + '<td style="font-size:0.85rem;color:var(--text-mid)">' + rrEsc(v.year || '—') + '</td>'
      + '<td style="font-size:0.85rem;color:var(--text-mid)">' + rrEsc(v.gauge || '—') + '</td>'
      + '<td style="font-size:0.82rem">—</td>'
      + '<td style="text-align:center">' + badge + '</td>'
      + '<td></td>'
      + '</tr>';
  }).join('');
  if (typeof rrReapplyTableSort === 'function' && !(state.filters && state.filters.owned)) rrReapplyTableSort('browse-sets-tbody');   // v0.9.1916: keep the clicked column's order
}

// ── 2026-11-14 (onesets) — EVERY SET YOU OWN, whichever way it was entered ──
// Lars Brown (Report a problem, 2026-11-14): "Sets confusion — Total sets Vs My
// sets?? Why do I have one showing separately in My Sets? I want all to show
// under the same Total Sets." → [stated] Brad: "yes and emergency send it".
// His nine modern Lionel sets were each entered as ONE item (their catalog type
// is Set), his 1511S as a set with its twelve pieces (a My Sets row). The
// dashboard's Total Sets counted the nine and opened them under My Collection's
// Sets chip; the My Sets button counted the one and opened the other list.
// Neither list knew the other.
//
// ONE answer now, here: the sets entered as sets (every My Sets row) PLUS the
// owned copies whose own catalog entry is a set (_ownedGroupOf, dashboard.js —
// THE decider every dashboard count uses; never a number matched against
// catalog rows). A copy that is a PIECE of a My Sets row (same Group ID) is
// that set's, and is not listed twice. rrMySetsCount is the size of this
// union, and it is the number on the Type list's "Sets" line (mysetsfilter;
// the My Sets button before it) AND the Total Sets card, which both open the
// same list (rrOpenMySets). Display only — no sheet
// changes; both ways of adding a set keep working. Nothing on the sheet moves.
function rrOwnedSetItems() {
  if (typeof _ownedGroupOf !== 'function') return [];
  const setGids = {};
  Object.values((typeof state !== 'undefined' && state.mySetsData) || {}).forEach(function (ms) { const g = ms && String(ms.groupId || '').trim(); if (g) setGids[g] = true; });
  const owned = (typeof _ownedNonBox === 'function') ? _ownedNonBox(state)
    : Object.values(state.personalData || {}).filter(function (pd) { return pd && pd.owned; });
  return owned.filter(function (pd) {
    const g = String(pd.groupId || '').trim();   // trimmed both sides, as rrMySetItems reads it (app.js)
    if (g && setGids[g]) return false;   // a piece of a set listed above
    return _ownedGroupOf(pd) === 'Sets';
  }).sort(function (a, b) { return String(a.itemNum || '').localeCompare(String(b.itemNum || ''), undefined, { numeric: true }); });
}
// What the list says about such an item: the catalog row's words first (the
// row findMaster gives for the copy itself), the copy's own cells for a manual one.
function _rrOwnedSetItemView(pd) {
  let m = null;
  try { m = (typeof findMaster === 'function') ? findMaster(pd.itemNum, pd.variation, pd) : null; } catch (e) { m = null; }
  m = m || {};
  return {
    name:  String(m.description || pd.description || m.itemType || pd.itemType || ''),
    year:  String(m.yearProd || m.year || pd.yearMade || ''),
    maker: String(pd.manufacturer || m.manufacturer || (m._era && typeof ERAS !== 'undefined' && ERAS[m._era] && ERAS[m._era].manufacturer) || ''),
    gauge: String(m.gauge || pd.gauge || ''),
  };
}
if (typeof window !== 'undefined') { window.rrOwnedSetItems = rrOwnedSetItems; window._rrOwnedSetItemView = _rrOwnedSetItemView; }

// ── 2026-11-08 (mysets) — MY SETS: the door, the list's frame, the cards ──
// Hand-test T-2026-11-04-03 FAILED: an own set saved and its page worked, but
// "no screen in the app shows the My Sets list" — the phone's Sets button
// opens Complete Sets (the catalog), and My Collection had no Sets entry. The
// list existed (this panel, in My Collection mode) with no door to it, and on
// a phone it drew nothing at all (the app hides every table on a phone).
//
// ONE door: rrOpenMySets(). (2026-11-08 → 2026-11-22 it was a "My Sets (n)"
// button on My Collection's title row; since mysetsfilter it is the "Sets (n)"
// line in the Type list's "My Collection" section — _rrMySetsTypeOptions
// below. Not the computer's Show row: that row is computer-only and only
// appears when a collection has paper or catalog sections.) The dashboard's
// Total Sets card opens the same door.
// n = the rows the list shows: one per My Sets row (renderSetsTab files each
// one, catalog or own, and drops none) PLUS one per set entered as a single
// item (2026-11-14 onesets, rrOwnedSetItems above), so the number is the
// count of rows. The dashboard's Total Sets card shows this same number.
function rrMySetsCount() {
  return Object.values((typeof state !== 'undefined' && state.mySetsData) || {}).filter(Boolean).length + rrOwnedSetItems().length;
}
function rrOpenMySets() {
  // 2026-11-14 (onesets): the dashboard's Total Sets card comes here too, so
  // the page is shown whenever it is not the one on screen — not only when
  // My Collection's filter is off (it stays on after leaving the page, and the
  // list would have been drawn into a hidden page).
  const _pg = document.getElementById('page-browse');
  if (!(state.filters && state.filters.owned) || !(_pg && _pg.classList.contains('active'))) {
    showPage('browse', document.querySelector('.nav-item[onclick*="filterOwned"]') || document.getElementById('mnav-collection'));
    filterOwned();
  }
  const s = document.getElementById('browse-sets-search'); if (s) s.value = '';
  renderBrowseTab('sets');
  try { const m = document.getElementById('main-content'); if (m) m.scrollTop = 0; window.scrollTo(0, 0); } catch (e) {}
}
// 2026-11-22 (mysetsfilter — [stated] Brad: "why is sets separated like that,
// that should just be a filter not its own thing" → "what about under
// collections"): the title-row "🎁 My Sets (n)" button is GONE. Its door is
// now ONE line in the Type list (_openLevelPicker → this), in the "My
// Collection" section beside Catalogs (all) and Paper Items, on the phone
// (Filters → Type) and the computer alike. Shown only on My Collection with at
// least one set, never while picking rows to share or to tag. Its number is
// rrMySetsCount() — the one number the Total Sets card and the list's rows
// also show. The section's heading is added when no paper or catalog line put
// one there. Given the picker's options after every other rule has run;
// returns them with the line in place.
function _rrMySetsTypeOptions(options) {
  options = (options || []).slice();
  try {
    if (!(state.filters && state.filters.owned)) return options;
    const picking = (typeof isShareMode === 'function' && isShareMode('collection')) || (typeof rrTagActive === 'function' && rrTagActive());
    if (picking) return options;
    const n = rrMySetsCount();
    if (!(n > 0)) return options;
    const line = { id: RR_OWN_SETS.typeId, label: RR_OWN_SETS.typeLine + ' (' + n.toLocaleString() + ')' };
    const head = String(RR_OWN_SETS.typeHead).toLowerCase();
    const hi = options.findIndex(function (o) { return o && o.divider && String(o.label || '').trim().toLowerCase() === head; });
    if (hi < 0) {
      // No such section yet: it goes before "Also in your collection" (the
      // collector's own type words), or at the end.
      let at = options.findIndex(function (o) { return o && o.divider; });
      if (at < 0) at = options.length;
      options.splice(at, 0, { id: '__divider', label: RR_OWN_SETS.typeHead, divider: true }, line);
    } else {
      // The section's last line, then this one.
      let at = hi + 1;
      while (at < options.length && options[at] && !options[at].divider) at++;
      options.splice(at, 0, line);
    }
  } catch (e) { console.warn('[my sets type line]', e); }
  return options;
}
// Is My Sets the list on screen right now (My Collection, its Sets tab, the
// page showing)?
function _rrMySetsOnScreen() {
  const pg = document.getElementById('page-browse');
  return !!(pg && pg.classList.contains('active') && state.filters && state.filters.owned && state._browseTab === 'sets');
}
// Every repaint of the page: the button, and — when My Sets is the list on
// screen — the list itself (a removal, a save or a sheet load must not leave
// a row behind that opens "Record not found"), and its Back entry.
function _rrMySetsFollow() {
  if (state.filters && state.filters.owned && state._browseTab === 'sets') renderSetsTab();
  _rrMySetsBackSync();
}
// The phone's Back from My Sets goes to My Collection, through the app's ONE
// back stack (back-stack.js). The entry is on the stack exactly while My Sets
// is on screen: put there when it opens (or comes back, e.g. from a set's
// page), taken off with a rewind when its own button or a tab switch leaves
// it, and dropped WITHOUT a rewind when another page opens on top (that
// page's history entry sits above ours — a rewind would undo the wrong step).
var _RR_MYSETS_BACK = 'my-sets-list';
var _rrMySetsPageWatch = null;
function _rrMySetsBackSync() {
  if (typeof BackStack === 'undefined' || !BackStack) return;
  const on = _rrMySetsOnScreen();
  if (on && !BackStack.has(_RR_MYSETS_BACK)) {
    BackStack.push(_RR_MYSETS_BACK, function () { if (_rrMySetsOnScreen()) renderBrowseTab('items'); });
    const pg = document.getElementById('page-browse');
    if (!_rrMySetsPageWatch && pg && typeof MutationObserver === 'function') {
      _rrMySetsPageWatch = new MutationObserver(function () {
        if (!pg.classList.contains('active') && BackStack.has(_RR_MYSETS_BACK) && typeof BackStack.drop === 'function') BackStack.drop(_RR_MYSETS_BACK);
      });
      _rrMySetsPageWatch.observe(pg, { attributes: true, attributeFilter: ['class'] });
    }
  } else if (!on && BackStack.has(_RR_MYSETS_BACK)) {
    const pg = document.getElementById('page-browse');
    if (pg && !pg.classList.contains('active') && typeof BackStack.drop === 'function') BackStack.drop(_RR_MYSETS_BACK);
    else BackStack.pop(_RR_MYSETS_BACK);
  }
}
// The catalog's record for a catalog set you own. The set catalog is kept per
// era, so a number can appear more than once: narrow by what the My Sets row
// knows — the era of the pieces saved with it, the name it was saved with,
// its year — and only then take the first (the row is listed either way).
function _rrCatalogSetOf(ms) {
  const num = String((ms && ms.setNum) || '').toLowerCase();
  let same = (state.setData || []).filter(function (s) { return String(s.setNum || '').toLowerCase() === num; });
  const narrow = function (test) { const hit = same.filter(test); if (hit.length) same = hit; };
  const eras = {};
  try { ((typeof rrMySetItems === 'function') ? rrMySetItems(ms) : []).forEach(function (pd) { if (pd && pd.era) eras[pd.era] = true; }); } catch (e) {}
  if (Object.keys(eras).length) narrow(function (s) { return !!s._era && !!eras[s._era]; });
  const nm = String((ms && ms.setName) || '').trim().toLowerCase();
  if (nm) narrow(function (s) { return String(s.setName || '').trim().toLowerCase() === nm; });
  if (ms && ms.year) narrow(function (s) { return s.year === ms.year; });
  return same[0] || null;
}
// The panel's My Sets frame: a heading with its way back on top, the phone's
// cards under the table. Built once; hidden on the Master Catalog's sets list.
function _rrMySetsPanelUi(inColl) {
  const panel = document.getElementById('browse-sets-panel');
  if (!panel) return { cards: null };
  panel.classList.toggle('rr-mysets', !!inColl);
  let head = document.getElementById('rr-mysets-head');
  if (!head) {
    head = document.createElement('div');
    head.id = 'rr-mysets-head';
    head.innerHTML = '<button type="button" class="btn" onclick="renderBrowseTab(\'items\')" style="height:36px;padding:0 0.85rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer;margin-bottom:0.5rem">' + rrEsc(RR_OWN_SETS.back) + '</button>'
      + '<div style="font-size:1.15rem;font-weight:700;color:var(--text);margin:0.15rem 0 0.5rem">' + rrEsc(RR_OWN_SETS.myTitle) + '</div>';
    panel.insertBefore(head, panel.firstChild);
  }
  head.style.display = inColl ? '' : 'none';
  let cards = document.getElementById('browse-sets-cards');
  if (!cards) {
    cards = document.createElement('div');
    cards.id = 'browse-sets-cards';
    panel.appendChild(cards);
  }
  if (!inColl) { cards.innerHTML = ''; return { cards: null }; }
  return { cards: cards };
}
// One phone card. Tapping it opens the set's own page, exactly as its table row
// does — or, given `tap` (2026-11-14 onesets: a set entered as one item), that.
function _rrMySetCardHtml(k, num, name, subParts, own, tap) {
  const sub = (subParts || []).filter(function (x) { return x != null && String(x).trim() !== ''; }).join(' · ');
  const badge = own
    ? '<span data-own-set="1" style="color:var(--green);font-size:0.75rem;font-weight:700;white-space:nowrap">' + rrEsc(RR_OWN_SETS.listTag) + '</span>'
    : '<span style="color:var(--green);font-size:0.75rem;font-weight:700;white-space:nowrap">' + rrEsc(RR_OWN_SETS.ownedTag) + '</span>';
  return '<div class="browse-card" data-my-set-card="' + rrEsc(k) + '" onclick="' + (tap || 'showNonItemDetailPage(\'sets\',\'' + rrJsArg(k) + '\')') + '">'
    + '<div class="browse-card-left"><div class="browse-card-num">' + rrEsc(num || '—') + '</div>'
    + '<div class="browse-card-name">' + rrEsc(name || '—') + '</div>'
    + (sub ? '<div class="browse-card-sub">' + rrEsc(sub) + '</div>' : '') + '</div>'
    + '<div class="browse-card-right">' + badge + '</div></div>';
}
if (typeof window !== 'undefined') {
  window.rrOpenMySets = rrOpenMySets; window.rrMySetsCount = rrMySetsCount; window._rrMySetsTypeOptions = _rrMySetsTypeOptions;
}

function renderCatalogsTab() {
  const tbody = document.getElementById('catalogs-tbody');
  const countEl = document.getElementById('catalogs-count');
  if (!tbody) return;
  const inColl = !!state.filters.owned;
  const q = (document.getElementById('catalogs-search')?.value || '').trim().toLowerCase();
  // Session 115: keep ephemera catalog keys so action buttons can
  // dispatch to ephemeraDelete / ForSale / Sold by key.
  const ephOwnedEntries = inColl ? Object.entries(state.ephemeraData?.catalogs || {}) : [];
  const ownedEphCats = ephOwnedEntries.map(function(e) { return e[1]; });
  const ephKeyByItemNum = new Map();
  ephOwnedEntries.forEach(function(e) { ephKeyByItemNum.set(String((e[1] && e[1].itemNum) || '').toLowerCase(), e[0]); });
  const ownedCatIds = new Set(ownedEphCats.map(c => (c.itemNum||'').toLowerCase()));
  const _offShelfCats = inColl ? new Set() : (typeof _offShelfEras === 'function' ? _offShelfEras() : new Set());   // v0.9.1796
  const cats = (state.catalogRefData || []).filter(c => {
    if (c._era && _offShelfCats.has(c._era)) return false;
    if (inColl && !ownedCatIds.has(c.id.toLowerCase())) return false;
    if (!q) return true;
    return (c.id + ' ' + c.year + ' ' + c.type + ' ' + c.title).toLowerCase().includes(q);
  });
  const total = cats.length + (inColl ? ephOwnedEntries.length : 0);
  const emptyMsg = inColl ? 'No catalogs or paper items in your collection yet' : 'No catalogs found';
  if (countEl) countEl.textContent = total.toLocaleString() + ' item' + (total !== 1 ? 's' : '');
  if (!total) { tbody.innerHTML = `<tr><td colspan="${inColl ? 5 : 4}" style="text-align:center;padding:2rem;color:var(--text-dim)">${emptyMsg}</td></tr>`; return; }
  // Session 116: collection-view rows now navigate to the new
  // showNonItemDetailPage so click-into-detail-then-Back returns to
  // the same tab + filters (same UX as Items tab).
  const ephRows = ephOwnedEntries.map(function(entry) {
    const k = entry[0], c = entry[1];
    const actionsHTML = inColl && typeof _collectionActionsHTML === 'function'
      ? _collectionActionsHTML('catalogs', k, c) : '';
    const kEsc = String(k).replace(/'/g, "\\'");
    return '<tr onclick="showNonItemDetailPage(&apos;catalogs&apos;,&apos;' + kEsc + '&apos;)" style="cursor:pointer">'
      + '<td><span style="font-family:var(--font-mono);color:var(--accent2)" title="' + String(c.itemNum || '').replace(/"/g,'&quot;') + '">' + ((typeof _catalogDisplayLabel === 'function') ? _catalogDisplayLabel(c.year, c.catType, c.itemNum) : (c.itemNum || '—')) + '</span></td>'
      + '<td style="font-size:0.85rem;color:var(--text-mid)">' + (c.year || '—') + '</td>'
      + '<td style="font-size:0.85rem">' + (c.catType || '—') + '</td>'
      + '<td style="font-size:0.88rem">' + (c.title || '—') + (c.hasMailer === 'Yes' ? ' <span style="font-size:0.7rem;color:var(--accent2)">(w/ mailer)</span>' : '') + '</td>'
      + (inColl ? '<td onclick="event.stopPropagation()" style="text-align:right;white-space:nowrap">' + actionsHTML + '</td>' : '')
      + '</tr>';
  }).join('');
  window._browseFilteredCats = cats;
  tbody.innerHTML = cats.map((c, ci) => {
    const _catOwned = ownedCatIds.has(c.id.toLowerCase());
    const _catBadge = _catOwned ? '<span style="display:inline-block;font-size:0.6rem;font-weight:700;color:var(--t-green);border:1px solid #2ecc71;border-radius:3px;padding:0 3px;margin-left:4px;vertical-align:middle">✓</span>' : '';
    const _catBg = _catOwned ? 'background:rgba(46,204,113,0.04);' : '';
    let actionsHTML = '';
    let _rowClick = `showRefItemPopup(&apos;catalog&apos;,${ci})`;
    if (inColl && _catOwned && typeof _collectionActionsHTML === 'function') {
      const ephKey = ephKeyByItemNum.get(c.id.toLowerCase());
      if (ephKey) {
        const ephEntry = state.ephemeraData.catalogs[ephKey];
        actionsHTML = _collectionActionsHTML('catalogs', ephKey, ephEntry);
        // Owned in collection view → open detail page instead of master popup
        const kEsc = String(ephKey).replace(/'/g, "\\'");
        _rowClick = `showNonItemDetailPage(&apos;catalogs&apos;,&apos;${kEsc}&apos;)`;
      }
    }
    return `<tr onclick="${_rowClick}" style="cursor:pointer;${_catBg}">
    <td><span style="font-family:var(--font-mono);color:var(--accent2)" title="${c.id}">${(typeof _catalogDisplayLabel === 'function') ? _catalogDisplayLabel(c.year, c.type, c.id) : c.id}</span>${_catBadge}</td>
    <td style="font-size:0.85rem;color:var(--text-mid)">${c.year || '—'}</td>
    <td style="font-size:0.85rem">${c.type || '—'}</td>
    <td style="font-size:0.88rem">${c.title || '—'}</td>
    ${inColl ? '<td onclick="event.stopPropagation()" style="text-align:right;white-space:nowrap">' + actionsHTML + '</td>' : ''}
  </tr>`;
  }).join('') + ephRows;
  if (typeof rrReapplyTableSort === 'function' && !(state.filters && state.filters.owned)) rrReapplyTableSort('catalogs-tbody');   // v0.9.1916: keep the clicked column's order
}

function renderISTab() {
  const tbody = document.getElementById('is-tbody');
  const countEl = document.getElementById('is-count');
  if (!tbody) return;
  const q = (document.getElementById('is-search')?.value || '').trim().toLowerCase();
  const inColl = !!state.filters.owned;

  // Session 115: collection view shows the user's owned Instruction
  // Sheets from state.isData rather than the master IS catalog.
  if (inColl) {
    const ownedRows = Object.values(state.isData || {}).filter(function(is) {
      if (!q) return true;
      return ((is.sheetNum || '') + ' ' + (is.linkedItem || '') + ' ' + (is.notes || '')).toLowerCase().includes(q);
    });
    if (countEl) countEl.textContent = ownedRows.length.toLocaleString() + ' sheet' + (ownedRows.length !== 1 ? 's' : '');
    if (!ownedRows.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:2rem;color:var(--text-dim)">No instruction sheets in your collection yet</td></tr>';
      return;
    }
    const isKeyByEntry = new Map();
    Object.keys(state.isData || {}).forEach(function(k) { isKeyByEntry.set(state.isData[k], k); });
    tbody.innerHTML = ownedRows.map(function(is) {
      const cond = is.condition ? 'Cond ' + is.condition : '—';
      const worth = is.estValue ? _currencySymbol() + parseFloat(is.estValue).toLocaleString() : '—';
      const k = isKeyByEntry.get(is) || '';
      const actionsHTML = k && typeof _collectionActionsHTML === 'function'
        ? _collectionActionsHTML('is', k, is)
        : '';
      // Session 116: row navigates to the generic detail page.
      const kEsc = String(k).replace(/'/g, "\\'");
      return '<tr onclick="showNonItemDetailPage(&apos;is&apos;,&apos;' + kEsc + '&apos;)" style="cursor:pointer">'
        + '<td><span style="font-family:var(--font-mono);color:var(--accent2)">' + (is.sheetNum || '—') + '</span></td>'
        + '<td style="font-family:var(--font-mono);font-size:0.85rem">' + (is.linkedItem || '—') + '</td>'
        + '<td style="font-size:0.85rem">' + (is.notes || '—') + '</td>'
        + '<td style="font-size:0.82rem;color:var(--text-mid)">' + cond + '</td>'
        + '<td style="font-size:0.82rem;color:var(--text-mid)">' + worth + '</td>'
        + (actionsHTML ? '<td onclick="event.stopPropagation()" style="text-align:right;white-space:nowrap">' + actionsHTML + '</td>' : '')
        + '</tr>';
    }).join('');
    return;
  }

  // Master catalog view (existing behavior)
  const _offShelfIS = (typeof _offShelfEras === 'function' ? _offShelfEras() : new Set());   // v0.9.1796 (this branch is catalog view only)
  const sheets = (state.isRefData || []).filter(s => {
    if (s._era && _offShelfIS.has(s._era)) return false;
    if (!q) return true;
    return (s.id + ' ' + s.itemNumber + ' ' + s.description + ' ' + s.category).toLowerCase().includes(q);
  });
  if (countEl) countEl.textContent = sheets.length.toLocaleString() + ' sheets';
  if (!sheets.length) { tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:2rem;color:var(--text-dim)">No instruction sheets found</td></tr>'; return; }
  window._browseFilteredIS = sheets;
  const _ownedISNums = new Set(Object.values(state.isData || {}).map(is => (is.sheetNum||'').toLowerCase()));
  tbody.innerHTML = sheets.map((s, si) => {
    const _isOwned = _ownedISNums.has(s.id.toLowerCase());
    const _isBadge = _isOwned ? '<span style="display:inline-block;font-size:0.6rem;font-weight:700;color:var(--t-green);border:1px solid #2ecc71;border-radius:3px;padding:0 3px;margin-left:4px;vertical-align:middle">✓</span>' : '';
    const _isBg = _isOwned ? 'background:rgba(46,204,113,0.04);' : '';
    return `<tr onclick="showRefItemPopup(&apos;is&apos;,${si})" style="cursor:pointer;${_isBg}">
    <td><span style="font-family:var(--font-mono);color:var(--accent2)">${s.id}</span>${_isBadge}</td>
    <td style="font-family:var(--font-mono);font-size:0.85rem">${s.itemNumber || '—'}</td>
    <td style="font-size:0.85rem">${s.description || '—'}</td>
    <td style="font-size:0.82rem;color:var(--text-mid)">${s.category || '—'}</td>
    <td style="font-size:0.82rem;color:var(--text-mid)">${s.variations || '—'}</td>
  </tr>`;
  }).join('');
  if (typeof rrReapplyTableSort === 'function' && !(state.filters && state.filters.owned)) rrReapplyTableSort('is-tbody');   // v0.9.1916: keep the clicked column's order
}



// ── Collection-view renderer for Science / Construction / Paper / Other / Service sub-tabs ──
// Session 115: replaces the "redirect all these tabs to Items" behavior
// that existed before. Each tab now shows the user's owned entries from
// its appropriate personal-data bucket. Service tools have no dedicated
// bucket (items would go to personalData), so filter state.personalData
// by master-sheet _tab for that one.
function _renderOwnedSubTab(tabKey) {
  const tbody = document.getElementById(tabKey + '-tbody');
  const countEl = document.getElementById(tabKey + '-count');
  if (!tbody) return;
  const q = (document.getElementById(tabKey + '-search')?.value || '').trim().toLowerCase();

  let rows = [];
  if (tabKey === 'science') {
    Object.entries(state.scienceData || {}).forEach(function(entry) {
      const k = entry[0], s = entry[1];
      rows.push({
        _type: 'science', _key: k,
        itemNum: s.itemNum || '—',
        itemType: 'Science Set',
        description: s.description || s.varDetail || '—',
        variation: s.variation || '—',
        varDetail: s.varDetail || '',
        year: s.year || '—',
        _actionsHTML: _collectionActionsHTML('science', k, s),
      });
    });
  } else if (tabKey === 'construction') {
    Object.entries(state.constructionData || {}).forEach(function(entry) {
      const k = entry[0], s = entry[1];
      rows.push({
        _type: 'construction', _key: k,
        itemNum: s.itemNum || '—',
        itemType: 'Construction Set',
        description: s.description || s.varDetail || '—',
        variation: s.variation || '—',
        varDetail: s.varDetail || '',
        year: s.year || '—',
        _actionsHTML: _collectionActionsHTML('construction', k, s),
      });
    });
  } else if (tabKey === 'paper') {
    Object.entries((state.ephemeraData && state.ephemeraData.paper) || {}).forEach(function(entry) {
      const k = entry[0], p = entry[1];
      rows.push({
        _type: 'paper', _key: k,
        itemNum: p.itemNum || '—',
        itemType: p.paperType || 'Paper',
        description: p.title || p.description || '—',
        variation: '—',
        varDetail: '',
        year: p.year || '—',
        _actionsHTML: _collectionActionsHTML('paper', k, p),
      });
    });
  } else if (tabKey === 'other') {
    Object.entries((state.ephemeraData && state.ephemeraData.other) || {}).forEach(function(entry) {
      const k = entry[0], o = entry[1];
      rows.push({
        _type: 'other', _key: k,
        itemNum: o.itemNum || '—',
        itemType: 'Other',
        description: o.title || o.description || '—',
        variation: '—',
        varDetail: '',
        year: o.year || '—',
        _actionsHTML: _collectionActionsHTML('other', k, o),
      });
    });
  } else if (tabKey === 'service') {
    // No dedicated bucket — look at personalData items whose master
    // row lives on the Service Tools sheet.
    const svcTab = (SHEET_TABS && SHEET_TABS.serviceTools) || '';
    Object.entries(state.personalData || {}).forEach(function(entry) {
      const k = entry[0], pd = entry[1];
      if (!pd || !pd.owned) return;
      const master = typeof findMaster === 'function' ? findMaster(pd.itemNum, '', pd) : null;
      if (!master || master._tab !== svcTab) return;
      rows.push({
        _type: 'service', _key: k,
        itemNum: pd.itemNum || '—',
        itemType: (master && master.itemType) || 'Service Tool',
        description: (master && master.description) || '—',
        variation: pd.variation || (master && master.variation) || '—',
        varDetail: (master && (master.varDesc || master.varDetail)) || '',   // photoidfix: catalog rows carry varDesc
        year: (master && master.yearProd) || '—',
        _actionsHTML: _collectionActionsHTML('service', k, pd),
      });
    });
  }

  const filtered = rows.filter(function(r) {
    if (!q) return true;
    var h = (r.itemNum + ' ' + r.itemType + ' ' + r.description + ' ' + r.variation + ' ' + r.varDetail).toLowerCase();
    return h.includes(q);
  });

  if (countEl) countEl.textContent = filtered.length.toLocaleString() + ' item' + (filtered.length !== 1 ? 's' : '');

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--text-dim)">'
      + (rows.length === 0 ? 'Nothing here in your collection yet' : 'No matches')
      + '</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(function(r) {
    var vd = r.varDetail || '';
    if (vd.length > 80) vd = vd.substring(0, 77) + '…';
    // Session 116: row navigates to generic detail page. Action-cell
    // clicks already stop propagation so the buttons still work.
    var _kEsc = String(r._key).replace(/'/g, "\\'");
    var _trOpen = '<tr onclick="showNonItemDetailPage(&apos;' + r._type + '&apos;,&apos;' + _kEsc + '&apos;)" style="cursor:pointer">';
    return _trOpen
      + '<td><span class="item-num">' + r.itemNum + '</span>' + ((typeof eraBadgeHTML === 'function' && window.ERA_BADGES && window.ERA_BADGES.showInBrowse) ? eraBadgeHTML(r._tab || 'Lionel PW - Items') : '') + ((typeof lineBadgeHTML === 'function') ? lineBadgeHTML(r) : '') + '</td>'
      + '<td><span class="tag">' + (typeof getTypeBucketLabel === 'function' ? getTypeBucketLabel(r) : r.itemType) + '</span></td>'
      + '<td>' + r.description + '</td>'
      + '<td>' + r.variation + '</td>'
      + '<td>' + (vd || '<span class="text-dim">—</span>') + '</td>'
      + '<td class="text-dim">' + r.year + '</td>'
      + (r._actionsHTML ? '<td onclick="event.stopPropagation()" style="text-align:right;white-space:nowrap">' + r._actionsHTML + '</td>' : '')
      + '</tr>';
  }).join('');
}

// Session 115: row-level action buttons for non-Items collection tabs.
// All four actions (Add to For Sale, Add to Sold, Add to Upgrade, Remove)
// are now wired across every non-Items type. Each type dispatches to
// the right backend:
//   paper / other          -> existing ephemera helpers
//   science / construction -> new _ncShow* modals + Science/Construction sheet
//   is                     -> new _ncShow* modals + Instruction Sheets sheet
//   service                -> existing Lionel collection-action funcs
function _collectionActionsHTML(type, key, entry) {
  const esc = function(s) { return String(s == null ? '' : s).replace(/'/g, "\\'"); };
  const btnStyle = 'padding:0.25rem 0.5rem;border-radius:5px;font-size:0.7rem;cursor:pointer;font-family:var(--font-body);border:1px solid var(--border);background:var(--surface2);color:var(--text-dim);margin-left:0.25rem';
  const keyArg = "'" + esc(key) + "'";
  const typeArg = "'" + esc(type) + "'";
  const fsBtn = '<button onclick="event.stopPropagation();_collectionForSale(' + typeArg + ',' + keyArg + ')" style="' + btnStyle + ';border-color:#e67e22;color:var(--t-orange)">Add to For Sale</button>';
  const sdBtn = '<button onclick="event.stopPropagation();_collectionSold(' + typeArg + ',' + keyArg + ')" style="' + btnStyle + ';border-color:#2ecc71;color:var(--t-green)">Add to Sold</button>';
  const upBtn = '<button onclick="event.stopPropagation();_collectionUpgrade(' + typeArg + ',' + keyArg + ')" style="' + btnStyle + ';border-color:#8b5cf6;color:var(--t-purple)">Add to Upgrade</button>';
  const rmBtn = '<button onclick="event.stopPropagation();_collectionRemove(' + typeArg + ',' + keyArg + ')" style="' + btnStyle + ';color:var(--t-red)">Remove</button>';
  return fsBtn + sdBtn + upBtn + rmBtn;
}

// ── Dispatchers ─────────────────────────────────────────────────────
async function _collectionRemove(type, key, from) {
  if (type === 'paper' || type === 'other' || type === 'catalogs' || type === 'mockups') {
    if (typeof ephemeraDelete === 'function') ephemeraDelete(type, key);
    return;
  }
  if (type === 'science' || type === 'construction') return _removeScienceOrConstruction(type, key);
  if (type === 'is')                                  return _removeInstructionSheet(key);
  if (type === 'sets')                                return _removeOwnedSet(key, { fromPage: from === 'page' });
  if (type === 'service') {
    const pd = state.personalData[key];
    if (!pd) return;
    if (typeof removeCollectionItem === 'function') {
      removeCollectionItem(pd.itemNum, pd.variation || '', pd.row, pd.inventoryId);
    }
    return;
  }
}

function _collectionForSale(type, key) {
  // Paper / Other / Catalogs / Mockups all live in state.ephemeraData
  // and have an existing ephemeraForSale flow that handles their row
  // shape correctly. Use it directly.
  if (type === 'paper' || type === 'other' || type === 'catalogs' || type === 'mockups') {
    return ephemeraForSale(type, key);
  }
  if (type === 'service') return _serviceCollectionAction('forsale', key);
  // Science / Construction / IS / Sets — generic modal
  return _ncShowFsSoldModal(type, key, 'forsale');
}

function _collectionSold(type, key) {
  if (type === 'paper' || type === 'other' || type === 'catalogs' || type === 'mockups') {
    return ephemeraSold(type, key);
  }
  if (type === 'service') return _serviceCollectionAction('sold', key);
  return _ncShowFsSoldModal(type, key, 'sold');
}

function _collectionUpgrade(type, key) {
  if (type === 'service') return _serviceCollectionAction('upgrade', key);
  // Paper / other / catalogs / mockups / science / construction / is /
  // sets — single upgrade modal. _getNonLionelEntry handles the lookup
  // for each type.
  return _ncShowUpgradeModal(type, key);
}

// ── Service tools dispatch (uses existing Lionel flows) ─────────────
function _serviceCollectionAction(action, pdKey) {
  const pd = state.personalData[pdKey];
  if (!pd) return;
  const master = typeof findMaster === 'function' ? findMaster(pd.itemNum, '', pd) : null;
  const globalIdx = master && state.masterData ? _masterIdxOf(master) : -1;
  const itemNum = pd.itemNum;
  const variation = pd.variation || '';
  if (action === 'forsale' && typeof collectionActionForSale === 'function') {
    collectionActionForSale(globalIdx, itemNum, variation, pd.row, pd.inventoryId);
  } else if (action === 'sold' && typeof collectionActionSold === 'function') {
    collectionActionSold(globalIdx, itemNum, variation, pd.row, pd.inventoryId);
  } else if (action === 'upgrade' && typeof showAddToUpgradeModal === 'function') {
    showAddToUpgradeModal(itemNum, variation, pd.row, pd.inventoryId);
  }
}

// ── Generic "non-Lionel" entry lookup ───────────────────────────────
function _getNonLionelEntry(type, key) {
  if (type === 'science')      return state.scienceData ? state.scienceData[key] : null;
  if (type === 'construction') return state.constructionData ? state.constructionData[key] : null;
  if (type === 'is')           return state.isData ? state.isData[key] : null;
  if (type === 'paper')        return (state.ephemeraData && state.ephemeraData.paper)    ? state.ephemeraData.paper[key]    : null;
  if (type === 'other')        return (state.ephemeraData && state.ephemeraData.other)    ? state.ephemeraData.other[key]    : null;
  if (type === 'catalogs')     return (state.ephemeraData && state.ephemeraData.catalogs) ? state.ephemeraData.catalogs[key] : null;
  if (type === 'mockups')      return (state.ephemeraData && state.ephemeraData.mockups)  ? state.ephemeraData.mockups[key]  : null;
  if (type === 'sets')         return state.mySetsData ? state.mySetsData[key] : null;
  return null;
}

// Resolve an itemNum + display title for a non-Lionel entry.
// IS uses sheetNum as the saleable identifier; sets use setNum;
// everything else uses the entry's itemNum.
function _ncIdentifiers(type, entry) {
  if (!entry) return { itemNum: '', variation: '', title: '' };
  if (type === 'is') {
    return {
      itemNum: entry.sheetNum || ('IS-' + (entry.row || '')),
      variation: '',
      title: 'IS ' + (entry.sheetNum || '') + (entry.linkedItem ? ' (for ' + entry.linkedItem + ')' : ''),
    };
  }
  if (type === 'sets') {
    return {
      itemNum: entry.setNum || entry.itemNum || '',
      variation: '',
      title: entry.setName || entry.description || entry.setNum || '',
    };
  }
  return {
    itemNum: entry.itemNum || '',
    variation: entry.variation || '',
    title: entry.description || entry.title || entry.itemNum || '',
  };
}

// Remove an owned set from the My Sets tab.
// 2026-11-08 (setfix — hand-tests T-2026-11-04-05, T-2026-11-05-02). Three
// things were wrong: (a) removed from its own page, the page stayed open
// showing the set that was gone; (b) the question did not say what happens to
// the pieces; (c) the pieces kept their "Grouped set" link with nothing said.
// Now the question says the pieces stay in the collection either way and offers
// ONE choice — keep them grouped (the default; nothing else changes) or break up
// the group (the app's own Break Up Group, _breakUpGroup — not a second copy of
// it). It never offers, and never does, "remove the pieces too". Removed from
// its page (opts.fromPage), the page closes at once — back to the list the
// person came from (My Sets when opened there) through the ONE leave-after-
// remove helper, rrGoToCollectionAfterRemove. The set's row leaves memory the
// moment the person confirms and comes back if the sheet refuses (the
// rrRemoveLeaveNow pattern). Words: RR_SET_REMOVE (config.js).
function _rrSetPieceKeys(gid) {
  gid = String(gid || '');
  if (!gid) return [];
  return Object.keys(state.personalData || {}).filter(function (k) {
    var p = state.personalData[k];
    return p && p.owned && String(p.groupId || '') === gid;
  });
}
// The catalog-set groups a collector chose to keep after removing their set —
// an account setting (rrPrefRead / rrPrefWrite), so every device agrees those
// pieces are not an "Unfinished set entry" (_rrAbandonedSetGroups). Its value
// is a map {groupId: {k: keptAt, r: retiredAt}} combined on every device
// meeting (config.js RR_PREF_ALWAYS_UNION — review finding 3a); a group is
// kept while k > r.
function _rrSetKeptMap() {
  try {
    var W = (typeof RR_SET_REMOVE !== 'undefined') ? RR_SET_REMOVE : null;
    if (!W || typeof rrPrefRead !== 'function') return {};
    var v = JSON.parse(rrPrefRead(W.keptKey) || '{}');
    return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  } catch (e) { return {}; }
}
function rrSetKeptGroups() {
  var m = _rrSetKeptMap();
  return Object.keys(m).filter(function (g) { var e = m[g] || {}; return (Number(e.k) || 0) > (Number(e.r) || 0); });
}
// kept = true: keep it; false: retire it (taken back, broken up, or empty).
function _rrSetKeepGroup(gid, kept) {
  try {
    var W = (typeof RR_SET_REMOVE !== 'undefined') ? RR_SET_REMOVE : null;
    if (!W || !gid || typeof rrPrefWrite !== 'function') return;
    var m = _rrSetKeptMap(), e = m[String(gid)] || { k: 0, r: 0 };
    var now = Math.max(Date.now(), (Number(e.k) || 0) + 1, (Number(e.r) || 0) + 1);
    if (kept === false) { if (!m[String(gid)]) return; e.r = now; } else e.k = now;
    m[String(gid)] = e;
    rrPrefWrite(W.keptKey, typeof window.rrSetKeptUnion === 'function' ? window.rrSetKeptUnion('{}', JSON.stringify(m)) : JSON.stringify(m));
  } catch (e2) {}
}
// Review finding 5: an entry is retired when its group is broken up or has no
// pieces left. Run at the moments a group can empty (a set removed, a group
// broken up, the leftover notice's Unlink) — ONLY for the group just touched
// (review 2 finding 2: the setting is the ACCOUNT's, and the open collection
// is one of several — another collection's kept groups have no pieces here and
// must not be retired from it). Never on a page draw, never before the
// collection has loaded (an empty list would read as "no pieces").
function rrSetKeptPrune(gid) {
  try {
    gid = String(gid || '');
    if (!gid || !state.personalData || !Object.keys(state.personalData).length) return;
    if (rrSetKeptGroups().indexOf(gid) >= 0 && !_rrSetPieceKeys(gid).length) _rrSetKeepGroup(gid, false);
  } catch (e) {}
}
if (typeof window !== 'undefined') { window.rrSetKeptGroups = rrSetKeptGroups; window.rrSetKeptPrune = rrSetKeptPrune; }
async function _removeOwnedSet(key, opts) {
  opts = opts || {};
  const entry = state.mySetsData && state.mySetsData[key];
  if (!entry) return;
  if (_removeOwnedSet._busy) return;   // one removal at a time (double tap)
  const W = (typeof RR_SET_REMOVE !== 'undefined') ? RR_SET_REMOVE : {};
  const label = entry.setName || entry.setNum || 'this set';
  const gid = String(entry.groupId || '');
  const pieces = _rrSetPieceKeys(gid);
  const n = pieces.length;
  const radio = 'rr-set-rm-' + Date.now();
  let choice = 'keep';
  let msg = rrEsc(String(W.ask || '').replace('{set}', label));
  if (n) {
    const opt = function (val, title, desc, on) {
      return '<label style="display:flex;align-items:flex-start;gap:0.55rem;padding:0.5rem 0.6rem;border:1px solid var(--border);border-radius:8px;margin-top:0.4rem;cursor:pointer">'
        + '<input type="radio" name="' + radio + '" value="' + val + '"' + (on ? ' checked' : '') + ' style="margin-top:0.2rem">'
        + '<span><b style="display:block;color:var(--text)">' + rrEsc(title) + '</b><span style="font-size:0.8rem">' + rrEsc(desc) + '</span></span></label>';
    };
    // Review finding 4: a set made through an item page's "Add Another Item"
    // shares THAT item's group (GRP-…): its count and its "break up" take in the
    // items grouped before the set, and the question says so plainly.
    const shared = !/^(SET|OWN)-/i.test(gid);
    const stay = shared ? String(W.piecesShared || '').replace('{n}', String(n))
               : (n === 1 ? W.piecesOne : String(W.piecesMany || '').replace('{n}', String(n)));
    msg += '<div id="rr-set-rm-stay" style="margin-top:0.5rem;color:var(--text)">' + rrEsc(stay) + '</div>'
      + '<div id="rr-set-rm-choice" style="margin-top:0.6rem"><div style="font-size:0.8rem">' + rrEsc(W.choose) + '</div>'
      + opt('keep', W.keep, W.keepDesc, true)
      + opt('break', W.breakUp, shared ? W.breakDescShared : W.breakDesc, false)
      + '</div>';
  } else {
    msg += '<div id="rr-set-rm-stay" style="margin-top:0.5rem">' + rrEsc(W.noPieces) + '</div>';
  }
  // The pick is read as it changes: appConfirm takes its box away before it answers.
  const onPick = function (ev) { const t = ev.target; if (t && t.name === radio) choice = (t.value === 'break') ? 'break' : 'keep'; };
  document.addEventListener('change', onPick, true);
  let ok = false;
  try { ok = await appConfirm(msg, { title: rrEsc(W.title), danger: true, ok: rrEsc(W.ok), cancel: rrEsc(W.cancel) }); }
  finally { document.removeEventListener('change', onPick, true); }
  if (!ok) return;
  if (!state.mySetsData || state.mySetsData[key] !== entry) return;   // gone meanwhile (another device / a refresh)
  _removeOwnedSet._busy = true;
  // Review finding 3b: "keep" is written BEFORE the set leaves memory, so no
  // draw in between can call its pieces an "Unfinished set entry"; taken back
  // below if the sheet refuses.
  const keepIt = !!(n && choice !== 'break' && /^SET-/i.test(gid));
  if (keepIt) _rrSetKeepGroup(gid, true);
  try {
    // Off the screen now; back if the sheet refuses.
    delete state.mySetsData[key];
    if (opts.fromPage && typeof rrGoToCollectionAfterRemove === 'function') {
      rrGoToCollectionAfterRemove();
      if (W.removing) showToast(W.removing, 2500);
    }
    if (entry.row && typeof entry.row === 'number' && entry.row >= 3 && entry.row < 1000000) {
      const blanks = [Array(15).fill('')];   // A–O (2026-11-07: + O Manufacturer)
      // v0.9.1288 (R3-3): wait for the answer. This used to fire the write and
      // fall straight through to "✓ Removed", so a refused write looked like a
      // successful one and the set vanished from the screen while sitting right
      // where it was in the sheet. On failure the set stays put, which is the
      // truth, and the helper has already said why.
      if (!(await rrRemoveRowConfirmed(state.personalSheetId, 'My Sets', entry.row, 'My Sets!A' + entry.row + ':O' + entry.row, blanks, { num: entry.setNum || entry.itemNum || '', invId: entry.inventoryId || '' }, 'sets list'))) {   // 2026-11-03: the Inventory ID too — an own set may have no number
        if (!state.mySetsData[key]) state.mySetsData[key] = entry;   // it is still on the sheet — and on the screen
        if (keepIt) _rrSetKeepGroup(gid, false);   // the set is still there — nothing to keep
        if (typeof renderBrowse === 'function') renderBrowse();
        return;
      }
    }
    if (typeof _cachePersonalData === 'function') _cachePersonalData();
    let done = n ? W.doneKeep : W.doneAlone;
    if (n && choice === 'break') {
      // The app's own Break Up Group: every piece's Group ID cleared, each write
      // identity-checked, a refused one left grouped (and counted below).
      const lead = _rrSetPieceKeys(gid)[0];
      if (lead && typeof _breakUpGroup === 'function') await _breakUpGroup(lead);
      const stuck = _rrSetPieceKeys(gid).length;
      done = stuck ? String(W.breakStuck || '').replace('{n}', String(stuck)) : W.doneBreak;
    }
    rrSetKeptPrune(gid);
    showToast(done, 4500);
    if (typeof renderBrowse === 'function') renderBrowse();
    if (typeof buildDashboard === 'function') buildDashboard();
  } finally {
    _removeOwnedSet._busy = false;
  }
}
_removeOwnedSet._busy = false;

// ── Generic For Sale / Sold modal for science / construction / is ──
function _ncShowFsSoldModal(type, key, action) {
  const entry = _getNonLionelEntry(type, key);
  if (!entry) return;
  const ids = _ncIdentifiers(type, entry);
  const isSold = action === 'sold';
  const title = ids.title || ids.itemNum;
  const today = rrToday();
  const condition = entry.condition || '';
  const estValue  = entry.estValue || '';
  const accent = isSold ? '#2ecc71' : '#e67e22';
  const heading = isSold ? 'Mark as Sold' : 'List For Sale';
  const cta     = isSold ? '💰 Mark as Sold' : '🏷️ List For Sale';

  const ov = document.createElement('div');
  ov.id = '_nc-action-modal';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:10010;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  ov.innerHTML =
      '<div style="background:var(--surface);border-radius:14px;padding:1.5rem;max-width:380px;width:100%;border:1px solid var(--border)">'
    +   '<div style="font-family:var(--font-head);font-size:1rem;font-weight:700;margin-bottom:0.2rem">' + heading + '</div>'
    +   '<div style="font-family:var(--font-mono);color:var(--t-accent);font-size:0.88rem;margin-bottom:0.15rem">' + (ids.itemNum || '—') + '</div>'
    +   '<div style="font-size:0.8rem;color:var(--text-dim);margin-bottom:1rem">' + title + '</div>'
    +   '<div style="margin-bottom:0.7rem">'
    +     '<div style="font-size:0.72rem;color:var(--text-dim);margin-bottom:0.2rem;text-transform:uppercase;letter-spacing:0.06em">' + (isSold ? 'Sale Price ($)' : 'Asking Price ($)') + '</div>'
    +     '<input type="number" id="_nc-price" min="0" step="0.01" placeholder="0.00" value="' + (estValue || '') + '" '
    +       'style="width:100%;padding:0.5rem 0.7rem;border-radius:7px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-family:var(--font-mono);font-size:0.95rem;outline:none;box-sizing:border-box">'
    +   '</div>'
    +   '<div style="margin-bottom:1.1rem">'
    +     '<div style="font-size:0.72rem;color:var(--text-dim);margin-bottom:0.2rem;text-transform:uppercase;letter-spacing:0.06em">' + (isSold ? 'Date Sold' : 'Date Listed') + '</div>'
    +     '<input type="date" id="_nc-date" value="' + today + '" '
    +       'style="width:100%;padding:0.5rem 0.7rem;border-radius:7px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;box-sizing:border-box">'
    +   '</div>'
    +   (isSold && typeof rrSaleFieldsHTML === 'function'   // v0.9.1944: Sold to / Sold at / Notes, the same fields every sale asks
        ? '<div id="_nc-sale-fields">' + rrSaleFieldsHTML('nc-sale', { soldAt: rrSaleShowName(), notes: title }, { notes: true }) + '</div>'
        : '')
    +   (isSold
        ? '<div style="margin-bottom:1.1rem">'
        +   '<div style="font-size:0.72rem;color:var(--text-dim);margin-bottom:0.2rem;text-transform:uppercase;letter-spacing:0.06em">Also remove from collection?</div>'
        +   '<div style="display:flex;gap:0.5rem">'
        +     '<label style="display:flex;align-items:center;gap:0.4rem;font-size:0.85rem;cursor:pointer"><input type="radio" name="_nc-rm" id="_nc-rm-yes" checked> Yes, remove it</label>'
        +     '<label style="display:flex;align-items:center;gap:0.4rem;font-size:0.85rem;cursor:pointer"><input type="radio" name="_nc-rm" id="_nc-rm-no"> Keep in collection</label>'
        +   '</div>'
        + '</div>'
        : '')
    +   '<div style="display:flex;gap:0.6rem">'
    +     '<button onclick="document.getElementById(\'_nc-action-modal\').remove()" '
    +       'style="flex:1;padding:0.65rem;border-radius:8px;border:1px solid var(--border);background:none;color:var(--text-dim);font-family:var(--font-body);cursor:pointer">Cancel</button>'
    +     '<button id="_nc-save" '
    +       'style="flex:2;padding:0.65rem;border-radius:8px;border:none;background:' + accent + ';color:white;font-family:var(--font-body);font-weight:600;cursor:pointer">' + cta + '</button>'
    +   '</div>'
    + '</div>';
  document.body.appendChild(ov);
  if (window.BackStack && BackStack.wire) BackStack.wire(ov); // v0.9.807 TODO-012: device Back closes this pop-up
  if (isSold && typeof rrSaleFieldsWire === 'function') rrSaleFieldsWire(ov, 'nc-sale');   // v0.9.1944

  document.getElementById('_nc-save').onclick = async function() {
    const price = document.getElementById('_nc-price').value;
    const date  = document.getElementById('_nc-date').value;
    const removeIt = isSold ? document.getElementById('_nc-rm-yes').checked : false;
    const _det = (isSold && typeof rrSaleFieldsRead === 'function') ? rrSaleFieldsRead(ov, 'nc-sale') : { notes: title };
    ov.remove();
    try {
      if (isSold) {
        // Audit H4 fix: use _buildSoldRow helper for full 20-col schema.
        const row = (typeof _buildSoldRow === 'function')
          ? _buildSoldRow({
              itemNum: ids.itemNum,
              variation: ids.variation,
              copy: '1',
              condition: condition,
              pricePaid: '',
              salePrice: price,
              dateSold: date,
              notes: _det.notes || '',
              inventoryId: '',
              manufacturer: rrMakerOf({ copy: entry }),
              soldTo: _det.soldTo || '', soldAt: _det.soldAt || '',
            })
          : [ ids.itemNum, ids.variation, '1', condition, '', price, date, title, '',
              rrMakerOf({ copy: entry }),
              '','','','','','','','','','' ];
        await sheetsAppend(state.personalSheetId, 'Sold!A:' + soldEndCol(), [row]);
        // v0.9.1288 (R3-3): the sale is recorded either way — that append is
        // already done. Only the "and take it out of my collection" half can
        // still be refused, so say which of the two happened rather than
        // showing one checkmark that covers for both.
        var _srcGone = removeIt ? await _ncRemoveSourceRow(type, key, rrSaleTag(ids.itemNum, date)) : true;
        showToast(_srcGone
          ? '✓ Marked as sold'
          : '✓ Marked as sold — but it is still in your collection. Refresh and remove it again.', 5500);
      } else {
        // For Sale columns: Item#, Variation, Condition, AskingPrice, DateListed, Notes, OrigPrice, EstWorth, InventoryID, Manufacturer
        const row = [
          ids.itemNum, ids.variation,
          condition, price, date, title,
          '', estValue || '',
          '',
          rrMakerOf({ copy: entry }),
        ];
        await sheetsAppend(state.personalSheetId, 'For Sale!A:J', [row]);
        showToast('✓ Listed for sale');
      }
      if (typeof _cachePersonalData === 'function') _cachePersonalData();   // v0.9.697
      if (typeof renderBrowse === 'function') renderBrowse();
      if (typeof buildDashboard === 'function') buildDashboard();
    } catch(e) {
      showToast(rrSaveError(e, 'your change'), 4000, true);
    }
  };
}

// Remove the source row across all non-Lionel buckets.
//
// v0.9.1288 (R3-3): returns TRUE only when the piece really left the sheet.
// This one is a shade different from the other seven: it runs after the Sold
// row has already been appended, so "✓ Marked as sold" stays true even when
// the removal is refused — the sale IS recorded. What was wrong is that the
// piece was dropped from the screen either way, so a refused removal looked
// like the item had left the collection when it had not. The caller now says
// which of the two happened.
async function _ncRemoveSourceRow(type, key, why) {   // v0.9.1944: why — the sale's tag (rrSaleTag) for Deleted Rows
  const entry = _getNonLionelEntry(type, key);
  if (!entry) return false;
  const sheetMap = {
    science: { name: 'Science Sets', cols: 15 },
    construction: { name: 'Construction Sets', cols: 15 },
    is: { name: 'Instruction Sheets', cols: 11 },
    paper: { name: ephTab('paper').sheetTab, cols: 14 },   // legacy-bucket rows only (v0.9.1843: names from config.js)
    other: { name: ephTab('other').sheetTab, cols: 14 },
  };
  const cfg = sheetMap[type];
  if (!cfg) return false;
  if (entry.row && typeof entry.row === 'number' && entry.row >= 3 && entry.row < 1000000) {
    const lastCol = String.fromCharCode(64 + cfg.cols);
    const blanks = [Array(cfg.cols).fill('')];
    if (!(await rrRemoveRowConfirmed(state.personalSheetId, cfg.name, entry.row, cfg.name + '!A' + entry.row + ':' + lastCol + entry.row, blanks, { num: entry.setNum || entry.itemNum || '', why: why || '' }, 'collection'))) return false;
  }
  // Remove from local state
  if (type === 'science')      delete state.scienceData[key];
  else if (type === 'construction') delete state.constructionData[key];
  else if (type === 'is')      delete state.isData[key];
  else if (type === 'paper' || type === 'other') {
    if (state.ephemeraData && state.ephemeraData[type]) delete state.ephemeraData[type][key];
  }
  if (typeof _cachePersonalData === 'function') _cachePersonalData();
  return true;
}

// ── Generic Upgrade modal for paper / other / science / construction / is ──
function _ncShowUpgradeModal(type, key) {
  const entry = _getNonLionelEntry(type, key);
  if (!entry) return;
  const ids = _ncIdentifiers(type, entry);
  const title = ids.title || ids.itemNum;

  const ov = document.createElement('div');
  ov.id = '_nc-upgrade-modal';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:10010;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  ov.innerHTML =
      '<div class="rr-card">'
    +   '<div style="font-family:var(--font-head);font-size:1rem;font-weight:700;color:var(--t-purple);margin-bottom:0.2rem">↑ Add to Upgrade List</div>'
    +   '<div style="font-family:var(--font-mono);color:var(--t-accent);font-size:0.88rem;margin-bottom:0.15rem">' + (ids.itemNum || '—') + '</div>'
    +   '<div style="font-size:0.8rem;color:var(--text-dim);margin-bottom:1rem">' + title + '</div>'
    +   '<div style="margin-bottom:0.75rem">'
    +     '<div style="font-size:0.72rem;color:var(--text-dim);margin-bottom:0.2rem;text-transform:uppercase;letter-spacing:0.06em">Priority</div>'
    +     '<select id="_nc-up-pri" style="width:100%;padding:0.5rem 0.7rem;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none">'
    +       '<option value="High">High</option><option value="Medium" selected>Medium</option><option value="Low">Low</option>'
    +     '</select>'
    +   '</div>'
    +   '<div style="margin-bottom:1.1rem">'
    +     '<div style="font-size:0.72rem;color:var(--text-dim);margin-bottom:0.2rem;text-transform:uppercase;letter-spacing:0.06em">Max price (optional)</div>'
    +     '<input type="number" id="_nc-up-price" min="0" step="0.01" placeholder="0.00" '
    +       'style="width:100%;padding:0.5rem 0.7rem;border-radius:7px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-family:var(--font-mono);font-size:0.95rem;outline:none;box-sizing:border-box">'
    +   '</div>'
    +   '<div style="display:flex;gap:0.6rem">'
    +     '<button onclick="document.getElementById(\'_nc-upgrade-modal\').remove()" '
    +       'style="flex:1;padding:0.65rem;border-radius:8px;border:1px solid var(--border);background:none;color:var(--text-dim);font-family:var(--font-body);cursor:pointer">Cancel</button>'
    +     '<button id="_nc-up-save" '
    +       'style="flex:2;padding:0.65rem;border-radius:8px;border:none;background:#8b5cf6;color:white;font-family:var(--font-body);font-weight:600;cursor:pointer">↑ Add</button>'
    +   '</div>'
    + '</div>';
  document.body.appendChild(ov);
  if (window.BackStack && BackStack.wire) BackStack.wire(ov); // v0.9.807 TODO-012: device Back closes this pop-up

  document.getElementById('_nc-up-save').onclick = async function() {
    const priority = document.getElementById('_nc-up-pri').value || 'Medium';
    const price    = document.getElementById('_nc-up-price').value || '';
    ov.remove();
    try {
      // Audit H5 fix: tab name was 'Upgrade' (wrong) + 6-col range. Real schema
      // is 'Upgrade List' with 8 cols matching UPGRADE_HEADERS: itemNum,
      // variation, priority, targetCondition, maxPrice, notes, inventoryId,
      // manufacturer. saveUpgradeItem already uses this layout — match it.
      const _brOwnedPd = Object.values(state.personalData||{}).find(function(p){
        return p && p.owned && rrSameNum(p.itemNum, ids.itemNum) && rrSameVar(p.variation, ids.variation);   // v0.9.1204
      });
      const row = [
        ids.itemNum, ids.variation,
        priority,
        '',    // targetCondition (not collected on this quick path)
        price, // maxPrice
        title, // notes
        (_brOwnedPd && _brOwnedPd.inventoryId) || '',
        rrMakerOf({ copy: entry }),
      ];
      // Want-Upgrade combined: append 9-col row with List Type='Upgrade'.
      const _wuRow = [row[0], row[1], 'Upgrade', row[2], row[4], row[3], row[6], row[5], row[7]];
      await sheetsAppend(state.personalSheetId, rrWuAppendRange(), [_wuRow]);
      // Local state mirror — Phase 3: state.upgradeData is inventoryId-keyed.
      if (!state.upgradeData) state.upgradeData = {};
      // v0.9.1204: one comparison rule (rrSameNum / rrSameVar)
      const _brPd = Object.values(state.personalData||{}).find(function(p){ return rrSameNum(p.itemNum, ids.itemNum) && rrSameVar(p.variation, ids.variation) && p.owned; });
      const _brUgEntry = {
        itemNum: ids.itemNum, variation: ids.variation,
        priority, expectedPrice: price,
        notes: title, dateAdded: rrToday(),
        inventoryId: (_brPd && _brPd.inventoryId) || '',
      };
      const _brUgKey = _brUgEntry.inventoryId || ('legacy-row-' + Date.now());
      state.upgradeData[_brUgKey] = _brUgEntry;
      if (typeof _cachePersonalData === 'function') _cachePersonalData();   // v0.9.697 — after the state mirror
      showToast('✓ Added to Upgrade list');
      if (typeof buildDashboard === 'function') buildDashboard();
    } catch(e) {
      showToast(rrSaveError(e, 'your change'), 4000, true);
    }
  };
}

window._collectionForSale = _collectionForSale;
window._collectionSold    = _collectionSold;
window._collectionUpgrade = _collectionUpgrade;

async function _removeScienceOrConstruction(type, key) {
  const bucket = (type === 'science') ? state.scienceData : state.constructionData;
  const entry = bucket && bucket[key];
  if (!entry) return;
  const label = entry.description || entry.itemNum || (type === 'science' ? 'science set' : 'construction set');
  var ok = await appConfirm('Remove "' + rrEsc(label) + '" from your collection?', { title: 'Remove from collection', danger: true, ok: 'Remove' });
  if (!ok) return;
  const sheetName = (type === 'science') ? 'Science Sets' : 'Construction Sets';
  if (entry.row && typeof entry.row === 'number' && entry.row >= 3 && entry.row < 1000000) {
    // Sheet has 15 columns (A–O) — blank them all
    const blanks = [Array(15).fill('')];
    // v0.9.1288 (R3-3): await and branch — see _removeOwnedSet.
    if (!(await rrRemoveRowConfirmed(state.personalSheetId, sheetName, entry.row, sheetName + '!A' + entry.row + ':O' + entry.row, blanks, { num: entry.setNum || entry.itemNum || '' }, 'collection'))) return;
  }
  delete bucket[key];
  if (typeof _cachePersonalData === 'function') _cachePersonalData();
  showToast('✓ Removed from collection');
  renderBrowse();
  buildDashboard();
}

async function _removeInstructionSheet(key) {
  const entry = state.isData && state.isData[key];
  if (!entry) return;
  const label = entry.sheetNum || 'this instruction sheet';
  var ok = await appConfirm('Remove "' + rrEsc(label) + '" from your collection?', { title: 'Remove from collection', danger: true, ok: 'Remove' });
  if (!ok) return;
  if (entry.row && typeof entry.row === 'number' && entry.row >= 3 && entry.row < 1000000) {
    // IS sheet has 11 columns (A–K)
    const blanks = [Array(11).fill('')];
    // v0.9.1288 (R3-3): await and branch — see _removeOwnedSet.
    if (!(await rrRemoveRowConfirmed(state.personalSheetId, 'Instruction Sheets', entry.row, 'Instruction Sheets!A' + entry.row + ':K' + entry.row, blanks, { num: entry.setNum || entry.itemNum || '' }, 'Instruction Sheets list'))) return;
  }
  delete state.isData[key];
  if (typeof _cachePersonalData === 'function') _cachePersonalData();
  showToast('✓ Removed from collection');
  renderBrowse();
  buildDashboard();
}

window._collectionRemove = _collectionRemove;
window._removeScienceOrConstruction = _removeScienceOrConstruction;
window._removeInstructionSheet = _removeInstructionSheet;

// ── Generic renderer for master data sub-tabs (Science, Construction, Paper, Other, Service Tools) ──
function _getMasterTabMap() {
  return {
    science: SHEET_TABS.science,
    construction: SHEET_TABS.construction,
    paper: SHEET_TABS.paper,
    other: SHEET_TABS.other,
    service: SHEET_TABS.serviceTools,
  };
}

function renderMasterSubTab(tabKey) {
  // Session 115: in My Collection view, show only items the user owns
  // from the appropriate personal-data bucket instead of the master
  // catalog. Action buttons per row come in a follow-up commit.
  if (state.filters && state.filters.owned) {
    _renderOwnedSubTab(tabKey);
    return;
  }
  const masterTab = _getMasterTabMap()[tabKey];
  if (!masterTab) return;
  const tbody = document.getElementById(tabKey + '-tbody');
  const countEl = document.getElementById(tabKey + '-count');
  if (!tbody) return;
  const q = (document.getElementById(tabKey + '-search')?.value || '').trim().toLowerCase();

  const items = (state.masterData || []).map(function(item, idx) {
    return { item: item, globalIdx: idx };
  }).filter(function(r) {
    if (r.item._tab !== masterTab) return false;
    if (!q) return true;
    var _h = (r.item.itemNum + ' ' + (r.item.roadName||'') + ' ' + (r.item.itemType||'') + ' ' + (r.item.description||'') + ' ' + (r.item.varDetail||'')).toLowerCase();
    return _aliasSearch(_h, q);
  });

  if (countEl) countEl.textContent = items.length.toLocaleString() + ' item' + (items.length !== 1 ? 's' : '');

  if (!items.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--text-dim)">No items found</td></tr>';
    return;
  }

  tbody.innerHTML = items.map(function(r) {
    var item = r.item;
    var vd = item.varDetail || '';
    if (vd.length > 80) vd = vd.substring(0, 77) + '…';
    var _dispNum = _displayItemNum(item);
    // Check ownership — count how many copies of this item the user owns
    // For P/D items, match the suffixed key (e.g. "210-P|...")
    var _ownedCopies = Object.values(state.personalData).filter(function(p) {
      return rrSameNum(p.itemNum, _dispNum) && rrSameVar(p.variation, item.variation) && p.owned;   // v0.9.1204
    }).length;
    // Also check Science/Construction dedicated tabs
    if (tabKey === 'science') {
      var _itemStr = String(item.itemNum);
      var _varStr = String(item.variation || '');
      _ownedCopies += Object.values(state.scienceData || {}).filter(function(s) {
        return String(s.itemNum) === _itemStr && String(s.variation || '') === _varStr;
      }).length;
    } else if (tabKey === 'construction') {
      var _itemStr2 = String(item.itemNum);
      var _varStr2 = String(item.variation || '');
      _ownedCopies += Object.values(state.constructionData || {}).filter(function(s) {
        return String(s.itemNum) === _itemStr2 && String(s.variation || '') === _varStr2;
      }).length;
    }
    var _ownBadge = _ownedCopies > 0
      ? '<span style="display:inline-block;font-size:0.6rem;font-weight:700;color:var(--t-green);border:1px solid #2ecc71;border-radius:3px;padding:0 3px;margin-left:4px;vertical-align:middle">' + (_ownedCopies > 1 ? '✓' + _ownedCopies : '✓') + '</span>'
      : '';
    var _rowBg = _ownedCopies > 0 ? 'background:rgba(46,204,113,0.04);' : '';
    return '<tr onclick="browseRowClick(event, ' + r.globalIdx + ')" style="cursor:pointer;' + _rowBg + '">' +
      '<td><span class="item-num">' + _dispNum + '</span>' + _noNumTag(item.itemNum) + _ownBadge + '</td>' +
      '<td><span class="tag">' + ((typeof getTypeBucketLabel === 'function' ? getTypeBucketLabel(item) : item.itemType) || '—') + '</span></td>' +
      '<td>' + (item.description || '<span class="text-dim">—</span>') + '</td>' +
      '<td>' + (item.variation || '<span class="text-dim">—</span>') + '</td>' +
      '<td>' + (vd || '<span class="text-dim">—</span>') + '</td>' +
      '<td class="text-dim">' + (item.yearProd || '—') + '</td>' +
    '</tr>';
  }).join('');
  if (typeof rrReapplyTableSort === 'function' && !(state.filters && state.filters.owned)) rrReapplyTableSort(tabKey + '-tbody');   // v0.9.1916: keep the clicked column's order
}

// ═══ THE FOUR FILTERS — ONE RULE, TWO SCREENS (2026-10-31, maintenance chat) ═══
// [stated] Brad: the Workbench's "which item?" picker "need filters here for
// manufacter, scale, era, type" → "yes" (and: no second copy of the rules).
// What My Collection's list asks of a row for the Manufacturer / Scale / Era
// chips and the Type filter now lives HERE, moved out of _rrBrowseCore's row
// test word for word, and BOTH the list and the Workbench picker
// (maintenance.js _wbPick) ask it. Nothing about the rules changed in the move:
// the guards that were `state.filters.owned`, `_currentEra === 'all'` and the
// chip state are now the caller's `mode.owned`, `mode.allEra` and `ch`.
//   item — the catalog row (or the typed-in copy's own row, rrPersonalOnlyRow)
//   pd   — the owned copy (may be null)
//   ch   — { manufacturer, scale, era } ('any' = no filter) or null
//   type — the Type filter value ('' = none)
// workbench_filters_tests proves the Workbench and the list agree, filter by
// filter, on every shape of copy.
function _rrTypeSectionOf(it) { return ephSectionOfType(it.itemType); }
// which section a Type-filter VALUE names — a section's `single` ("Paper Item",
// "Memorabilia"), exactly as the Type list offers it — or ''.
function _rrSectionOfTypeValue(tf) {
  const t = String(tf || '').toLowerCase();
  for (let i = 0; i < EPHEMERA_TABS.length; i++) if (EPHEMERA_TABS[i].single.toLowerCase() === t) return EPHEMERA_TABS[i].id;
  return '';
}
function rrChipRowPasses(item, pd, ch, type, mode) {
  mode = mode || {};
  // v0.9.1509 (Brad, S81 live test): in MY COLLECTION view the chips are
  // STRICT — an item with UNKNOWN maker or period no longer shows under a
  // specific maker/era chip. Reverses v1161/v1425's "unknown shows
  // everywhere" FOR THE OWNED VIEW ONLY (catalog browse keeps the old
  // behavior): imports can create hundreds of unknowns at once, and Texaco
  // planes under "Lionel · Postwar" is noise, not safety. The way back:
  // the "Any" chips, search, and the Needs-details pill.
  if (mode.owned && ch) {
    if (ch.manufacturer && ch.manufacturer !== 'any') {
      var _sMfr = ((typeof _manufacturerOfItem === 'function' && _manufacturerOfItem(item)) || (pd && pd.manufacturer) || '').toLowerCase();
      if (!_sMfr) return false;
    }
    if (ch.era && ch.era !== 'any') {
      var _sPer = (typeof _itemEraPeriod === 'function') ? _itemEraPeriod(item) : null;
      if (!_sPer && !(pd && pd.yearMade)) return false;
    }
    // v0.9.1511 (Brad's N-scale 3474 under the O Gauge chip): the row's
    // OWN gauge cell outranks any derived scale. Normalize the common
    // spellings; an O-27 item still counts as O.
    // v0.9.1805: read through _scalesOfGauge (app.js), the ONE gauge reader.
    // v0.9.1878 (the filter audit): THE ONE scale rule for My Collection, here.
    // v1511 only ever VETOED — the catalog check further down still ran, so
    // his N-gauge 3474 on an O catalog row showed under neither chip; and a
    // row with no gauge anywhere showed under EVERY chip ("N Scale" listing
    // his paper items and a dealer sign). Now: the row's own gauge decides
    // when it has one, else the catalog's; no scale at all → only under Any
    // Scale — strict, like Maker and Era have been since v1509.
    if (ch.scale && ch.scale !== 'any') {
      var _ownG = (pd && pd.gauge && typeof _scalesOfGauge === 'function') ? _scalesOfGauge(pd.gauge) : [];
      var _rowScales = _ownG.length ? _ownG : ((typeof _scalesOfItem === 'function') ? _scalesOfItem(item) : []);
      var _cNorm = String(ch.scale).trim().toLowerCase();
      if (_rowScales.map(function (s) { return String(s).toLowerCase(); }).indexOf(_cNorm) < 0) return false;
    }
  }
  // v0.9.1509: "Needs details" filter — items missing maker, type, or (for
  // manual rows) a year. Set by the pill injected in collection view.
  // v0.9.1512 My maker · v0.9.1521 Group / Sub Type ("he collects 6464 cars,
  // mint cars… I want to see all my Disney cars") · v0.9.1509 Needs details:
  // all per-copy now — see _copyPasses above (v0.9.1820).
  if (type) {
    const _tl = String(type).toLowerCase();
    const _tfSec = _rrSectionOfTypeValue(_tl);
    if (_tfSec) {
      // v0.9.1843 (found on Brad's 26 paper items while renaming the fourth
      // section): the Type list's section options — "📄 Paper Items",
      // "📦 Memorabilia" — name TYPED rows, which have lived in the one
      // inventory since v0.9.990 and are offered since v0.9.1321; but this
      // test still hid EVERY train-store row for them, the rows they named
      // included, and the old buckets they then showed have been empty
      // since v0.9.990. Measured live: "Paper Items" → 0 rows, the bucket
      // word "Paper" → 26. A section option keeps that section's rows.
      if (_rrTypeSectionOf(item) !== _tfSec) return false;
    } else {
      // A user's own tab, an instruction sheet, or a catalog sub-type
      // (e.g. "Advance") — none of these has train-store rows: hide them all.
      const _isEphFilter = (state.userDefinedTabs||[]).some(t=>String(t.label||'').toLowerCase()===_tl)
        || _tl === 'instruction sheet'
        || Object.values(state.ephemeraData.catalogs||{}).some(it=>(it.catType||'').toLowerCase()===_tl);
      if (_isEphFilter) return false;
      // Session 118 Phase C: compare against bucket label (Steam, Diesel, Boxcar...) instead of raw itemType.
      var _bucketLabel = (typeof getTypeBucketLabel === 'function') ? getTypeBucketLabel(item) : item.itemType;
      if (_bucketLabel !== type) return false;
    }
  }
  // Step 3b: chip-state-aware filter (only relevant in 'all' meta-era mode).
  if (mode.allEra && ch) {
    if (ch.manufacturer && ch.manufacturer !== 'any') {
      var _itmMfr = '';
      if (typeof _manufacturerOfItem === 'function') _itmMfr = (_manufacturerOfItem(item) || '').toLowerCase();
      if (!_itmMfr && item._tab) {
        var _tlc = String(item._tab).toLowerCase();
        if (_tlc.indexOf('lionel') === 0)     _itmMfr = 'lionel';
        else if (_tlc.indexOf('atlas') === 0) _itmMfr = 'atlas';
        else if (_tlc.indexOf('mth') === 0)   _itmMfr = 'mth';
      }
      // v0.9.1935: a product carrying the chosen maker's name counts too ("Also Sold As").
      if (_itmMfr !== ch.manufacturer && !(typeof rrRowAlsoSoldBy === 'function' && rrRowAlsoSoldBy(item, ch.manufacturer))) return false;
    }
    if (ch.scale && ch.scale !== 'any' && !mode.owned) {
      // v0.9.1805: a "Standard & O" item carries TWO scales and matches either.
      var _itmScales = (typeof _scalesOfItem === 'function') ? _scalesOfItem(item) : [];
      // Session 154: exclude items that don't DEFINITIVELY match the chosen
      // scale — including items of unknown scale (e.g. pre-war rows with a
      // blank gauge field). Previously `_itmScale && ...` let those leak into
      // every scale filter (pre-war items appearing under "HO Scale").
      // v0.9.1878: catalog browse only — My Collection's rule (own gauge
      // first, else the catalog's, unknown only under Any) lives above.
      if (_itmScales.indexOf(ch.scale) < 0) return false;
    }
    if (ch.era && ch.era !== 'any') {
      // S151: chip era is a time period (prewar/postwar/modern).
      var _itmPeriod = (typeof _itemEraPeriod === 'function') ? _itemEraPeriod(item) : null;
      // v0.9.1161 (Brad chose "show under every period"): hide only on a KNOWN
      // mismatch. A maker whose era genuinely spans periods — Marx 1927-2004,
      // Other O Brands — has no period at all when the row carries no printed
      // production year, and `null !== 'modern'` was excluding those rows from
      // ALL THREE period chips. An item Brad owns could be absent from a list
      // with nothing to explain why. Unknown now shows everywhere instead of
      // nowhere; a real year still wins, so filling years narrows it properly.
      if (_itmPeriod && _itmPeriod !== ch.era) return false;
    }
  }
  return true;
}
// The "Also in your collection" makers (Ertl, Pittman… — on a copy, not in the
// catalog's list): a question about the COPY's own Manufacturer cell. Asked by
// the list's per-copy test (_copyPasses) and by the Workbench picker.
function rrCopyMakerIs(pd, maker) {
  var _omp = pd && pd.manufacturer ? String(pd.manufacturer).trim().toLowerCase() : '';
  return _omp === String(maker || '').trim().toLowerCase();
}
// 2026-11-26 (makersearch — [stated] Brad 13:37 CT "Not thrilled with search of
// already entered items. Put in MTH and only showed 3 entries, when there are
// many more" → 13:38 CT "Emergency fix that now"): the search box never read an
// item's MAKER, so "MTH" found only rows whose description happened to say MTH.
// The words the search adds for the maker, asked the SAME two ways the filters
// ask it: the row's maker through THE ONE maker rule (rrMakerOf, app.js — the
// Manufacturer chip's answer) and the copy's own saved Manufacturer cell (the
// "My maker" pick, rrCopyMakerIs above) when it says something else. The row's
// half is remembered per row object (a WeakMap — a rebuilt catalog is new
// objects, so nothing goes stale), so a keystroke over 165K rows costs a lookup.
var _rrRowMakerMemo = (typeof WeakMap === 'function') ? new WeakMap() : null;
function rrSearchMakerWords(item, pd) {
  var _rm = '';
  if (item && typeof item === 'object') {
    if (_rrRowMakerMemo && _rrRowMakerMemo.has(item)) _rm = _rrRowMakerMemo.get(item);
    else {
      try { _rm = (typeof rrMakerOf === 'function') ? String(rrMakerOf({ row: item }) || '') : ''; } catch (e) { _rm = ''; }
      if (_rrRowMakerMemo) _rrRowMakerMemo.set(item, _rm);
    }
  }
  var _cm = (pd && pd.manufacturer) ? String(pd.manufacturer).trim() : '';
  if (_cm && _cm.toLowerCase() !== _rm.toLowerCase()) return (_rm ? _rm + ' ' : '') + _cm;
  return _rm;
}
if (typeof window !== 'undefined') window.rrSearchMakerWords = rrSearchMakerWords;
// v0.9.985 (perf), moved here 2026-10-31 so the Workbench can build a typed-in
// copy's row the same way: indexed replacement for masterData.find(...) — same
// answer (variation match within the same item number, else the first row
// with that number), O(1) via the masterByItem index.
function _rrMbiFind(num, variation, needType) {
  const bucket = (state.masterByItem && state.masterByItem.get(String(num == null ? '' : num).trim())) || [];
  if (!bucket.length) return undefined;
  if (needType) { for (let i = 0; i < bucket.length; i++) { if (bucket[i].itemType) return bucket[i]; } return undefined; }
  if (variation) { for (let j = 0; j < bucket.length; j++) { if (String(bucket[j].variation || '') === String(variation)) return bucket[j]; } return undefined; }
  return bucket[0];
}
// The row My Collection draws for an owned copy that has no catalog row of its
// own (a typed-in item, a -P with no row…). Moved out of _rrBrowseCore word for
// word 2026-10-31 so the Workbench picker filters the SAME row the list does.
function rrPersonalOnlyRow(pd) {
  const _mbiFind = _rrMbiFind;
  // Infer type from item number suffix for personal-only items
  let _poType = pd.itemType || '';
  const _num = (pd.itemNum || '').toUpperCase();
  if (!_poType) {
    if (_num.endsWith('-MBOX'))      _poType = 'Master Carton';
    else if (_num.endsWith('-BOX'))  _poType = 'Box';
    else if (_num.endsWith('-IS'))   _poType = 'Instruction Sheet';
    else if (_num.endsWith('-P'))    _poType = 'Powered Unit';
    else if (_num.endsWith('-T'))    _poType = 'Dummy Unit';
  }
  // Strip suffix to find the base item for description/roadName
  // v0.9.718: manual entries get NO catalog enrichment (identity is theirs).
  const _pdIsManual = String(pd.era || '') === 'Manual';
  const _baseNum = pd.itemNum.replace(/-(P|T|BOX|MBOX)$/i, '');
  const _baseItem = (!_pdIsManual && _baseNum !== pd.itemNum)
    ? (_mbiFind(_baseNum, pd.variation)
       || findMaster(_baseNum, pd.variation || '', pd))   // v0.9.1796: never number-only — the row says whose it is
    : null;
  // Fallback: if no suffix match, still try to find master entry by item number alone
  // (handles cases like 2426W saved with no variation but master has variations)
  const _masterFallback = (_baseItem || _pdIsManual) ? null
    : (_mbiFind(pd.itemNum, pd.variation)
       || findMaster(pd.itemNum, '', pd));
  const _refItem = _baseItem || _masterFallback;
  return {
    itemNum: pd.itemNum, variation: pd.variation || '',
    manufacturer: pd.manufacturer || '',
    itemType: (function () {
      if (!pd.itemType && _poType) return _poType;   // suffix-derived (-BOX/-IS/-P/-T) synthetic types
      // v0.9.798 (Brad): the CATALOG decides Item Type whenever this number
      // exists in the master — a stored personal type (like a stuck "Paper"
      // on 217C / 6464-425) only applies to true off-catalog items. TYPE
      // ONLY: identity fields keep v0.9.718's no-enrichment rule.
      var _tm = null;
      // v0.9.987 (Brad): MANUAL entries keep THEIR OWN type — the catalog
      // override below (v0.9.798) was for catalog-matched rows with a
      // stuck personal type, but a manual item that happens to share a
      // number with a catalog item (e.g. "4C") must not lose its edited
      // type. v0.9.718 rule: a manual entry's identity is its own.
      if (!_pdIsManual) {
        try { _tm = (typeof findMaster === 'function') ? (findMaster(pd.itemNum, pd.variation || '', pd) || (_baseNum !== pd.itemNum ? findMaster(_baseNum, pd.variation || '', pd) : null)) : null; } catch (eT) {}
        // v0.9.801: variation-blind fallback — the type is the same across
        // every variation, so ANY master row with this number settles it
        // (findMaster can return null when the variation column is blank).
        if (!_tm) { try { _tm = _mbiFind(pd.itemNum, '', true) || null; } catch (eT2) {} }
      }
      if (_tm && _tm.itemType) return _tm.itemType;
      return _poType || (_refItem ? _refItem.itemType : '');
    })(),
    roadName: pd.roadName || (_refItem ? _refItem.roadName : ''),
    // v0.9.1528: two fields the type bucketer reads that were never here.
    // _personalOnly stops the by-number overrides (which exist to correct
    // OUR catalog) from overruling a type the owner set on their own row;
    // subType is what the user calls it more narrowly, and the bucketer
    // reads it when the type itself is vague.
    _personalOnly: true,
    _pd: pd,   // v0.9.1820: the REAL record — _rrPdForRow hands this back, so no field can be "not on the list" again (v1392, v1425, and Group on a manual item)
    subType: pd.subType || '',
    description: (_refItem && !rrOwnMarks(pd).description) ? _refItem.description : (pd.description || pd.notes || ''),   // ownwords: his own when he changed it   // v0.9.718: manual rows carry their own description
    // v0.9.2030 (a York customer's card read "Other · 46212"): the year
    // slot is the YEAR MADE — a typed-in item's own, else its reference
    // row's. It used to show the purchase DATE here, raw (a Sheets serial).
    yearProd: String(pd.yearMade || '').trim() || (_refItem ? _refItem.yearProd : ''),
    marketVal: _refItem ? _refItem.marketVal : '',
    varDesc: _refItem ? ((typeof rrCopyRowView === 'function') ? rrCopyRowView(_refItem, pd).varDesc : _refItem.varDesc) : '',   // 2026-11-08 (notsure): only the copy's own variation's words
    refLink: _refItem ? _refItem.refLink : '',
    // Carry through collection-status fields so icons/actions work for personal-only items
    owned: pd.owned, row: pd.row,
    quickEntry: pd.quickEntry, groupId: pd.groupId || '',
    matchedTo: pd.matchedTo || '', setId: pd.setId || '',
    photoItem: pd.photoItem || '', userEstWorth: pd.userEstWorth || '',
    condition: pd.condition || '', inventoryId: pd.inventoryId || '',
    // ── v0.9.1392 (Brad: "shows in the my collection, but not the recent
    // additions") ────────────────────────────────────────────────────────
    // ROOT CAUSE, not the cell. A personal-only row IS its own pd —
    // _rrPdForRow returns the item itself for these — so every pd-derived
    // cell reads whatever is copied here, and the dates were never on the
    // list. His paper items therefore printed "—" no matter what the sheet
    // held: measured live, the object reaching the date cell had 21 keys,
    // row 194, and no dateAdded at all, while state.personalData held the
    // same row with dateAdded 46241.
    //
    // v0.9.1391 fixed the four date READERS to agree on one precedence.
    // This makes sure they are handed something to read.
    dateAdded: pd.dateAdded || '', datePurchased: pd.datePurchased || '',
    dateAcquired: pd.dateAcquired || '', _savedAt: pd._savedAt || 0,
    // ── v0.9.1425 (Brad: two 1960s paper items sat under the Modern chip) ──
    // The TWIN of the v0.9.1392 date bug directly above, and the same root
    // cause: this object is a hand-copied subset of pd, so any field left
    // off the list is invisible to everything downstream. yearMade was off
    // it, so _itemEraPeriod saw no year, returned null, and a null period
    // shows under EVERY era chip — his ~1967 billboard appeared as Modern.
    // Measured live: the pd records classify as 'postwar' correctly; only
    // the copy handed to the filter was blind. eraPeriod rides along too.
    yearMade: pd.yearMade || '', eraPeriod: pd.eraPeriod || '',
    // ── v0.9.1579 (Brad: Menards O buildings under the G/One Gauge
    // chip) — STRIKE THREE of the v1392/v1425 disease: gauge was never
    // on this hand-copied list, so the v1511 own-gauge-outranks-all
    // rule and _scaleOfItem were both blind for personal-only rows,
    // and every manual item fell into "unknown scale shows under every
    // scale chip". Measured live: pd held gauge 'O'; the copy held
    // nothing. filter_bar_tests pins this field on the list now.
    gauge: pd.gauge || '',
    _personalOnly: true
  };
}

// ═══ ONE ROW'S DESCRIPTION, ONE ROW'S PHOTO (2026-10-31, the Bench list) ═══
// [stated] Brad 2026-10-31 (the Workbench's Bench list): a thumbnail to the
// right of the item number and an Item Description column → "yes". Both are
// drawn the way My Collection draws them — these two were moved out of
// _rrBrowseCore word for word so the Bench asks the same code.
// rrCollDescText(item) — the description a row shows: a typed-in item's own
// words, else road name — description, else road · type.
function rrCollDescText(item) {
  if (!item) return '—';
  if (item._personalOnly && item.description) return item.description;
  return [item.roadName, item.description].filter(Boolean).join(' — ')
    || [item.roadName, item.itemType].filter(Boolean).join(' · ') || '—';
}
// rrFillRowThumbs(jobs) — fill each { id, pd } box (class rr-row-thumb) with
// the copy's first photo: _thumbFor finds it once per copy and remembers it
// (dashboard.js), loadDriveThumb paints it (drive.js); no photo → the stock
// picture (_stockThumb). The first 60 only, as the list always did.
function rrFillRowThumbs(jobs) {
  if (!jobs || !jobs.length || typeof _thumbFor !== 'function') return;
  jobs.slice(0, 60).forEach(function (job) {
    Promise.resolve(_thumbFor(job.pd)).then(function (fid) {
      var host = document.getElementById(job.id);
      if (!host) return;
      if (!fid) { if (typeof window._stockThumb === 'function') window._stockThumb(job.pd, job.id); return; }   // v0.9.1682
      var img = document.createElement('img');
      img.style.cssText = 'opacity:0;transition:opacity 0.3s';   // v0.9.1806: size/fit from .rr-row-thumb
      img.onload = function () { img.style.opacity = 1; };
      host.innerHTML = '';
      host.appendChild(img);
      if (typeof loadDriveThumb === 'function') loadDriveThumb(fid, img, host, null, 'lo');
    }).catch(function () {});
  });
}
if (typeof window !== 'undefined') { window.rrCollDescText = rrCollDescText; window.rrFillRowThumbs = rrFillRowThumbs; }

function renderBrowse() { return _rrBrowseCore(null); }
// 2026-10-31 (Lars #26): which owned copies My Collection draws with the
// filters as they are now — asked of the list-builder itself (the count
// request), never re-derived. { drawn: [pd], folded: [{pd, lead}] }, or null
// when it cannot be asked (catalog not loaded). Draws nothing, changes nothing.
function rrCollectionDrawn(opts) {
  try {
    if (!state || !Array.isArray(state.masterData) || !state.masterData.length) return null;
    var _wasOwned = state.filters.owned;
    state.filters.owned = true;
    try {
      var _cur = (opts && opts.chips) ? opts.chips : ((typeof _phState === 'function') ? _phState() : null);
      return _rrBrowseCore({ level: 'drawn', clearType: state.filters.type || '', clearOwnMaker: state.filters.ownMaker || '', clearChips: _cur, variants: [] });
    } finally { state.filters.owned = _wasOwned; }
  } catch (e) { console.warn('[collection] drawn check failed:', e && e.message); return null; }
}
if (typeof window !== 'undefined') window.rrCollectionDrawn = rrCollectionDrawn;
// ── 2026-10-31 (Lars report #26): THE COUNT CHECK for Report a problem ─────
// [stated] Brad "yes" (PLAN_2026-10-31_REPORT_HIDDEN_ITEMS). His header said
// 54, his list 48, and the report could not say which six or why. This asks
// the list itself (rrCollectionDrawn — the count request, never a copy of the
// list rules):
//   1. which counted copies (_ownedNonBox, the header's counter) have a row of
//      their own; one shown inside a set / group row is named so (counted by
//      design, Brad's v1567 rule);
//   2. for each copy still not drawn, clear ONE filter at a time and ask
//      again — the first that brings it back is the reason;
//   3. not back with everything cleared → a named rule (sold, folded under
//      its lead, a box piece) — otherwise UNEXPLAINED: a real bug.
// Per copy ONLY: number, variation, saved era + maker, its catalog row's ID,
// whether it is grouped, the reason. Never a price, value, note, location,
// photo link or email; a typed search is described by its length only.
// Changes nothing: every filter it clears is put back.
// Returns { counted, drawn, filters: [text], lines: [{…, text}] } or { error }.
function _rrCcEraName(e) {
  e = String(e || '');
  try { if (typeof ERAS !== 'undefined' && ERAS[e]) return String(ERAS[e].label || ERAS[e].name || e); } catch (x) {}
  return e ? e.charAt(0).toUpperCase() + e.slice(1) : '';
}
// THE filters the count check can clear — every `return false` of the owned
// row test (_rowPasses / _copyPasses) is one of these or a named rule below;
// tests/report_hidden_items_tests.js scans for any that is not.
function _rrCcClears() {
  var f = state.filters, ch = (typeof _phState === 'function' ? _phState() : null) || {};
  var any = function (v) { return v && v !== 'any'; };
  var C = [];
  var add = function (id, on, label, apply) { if (on) C.push({ id: id, label: label, apply: apply }); };
  add('type', !!f.type, 'the Type pick (' + f.type + ')', function (o) { state.filters.type = ''; });
  var _perName = function (e) { return (typeof _RR_PERIOD_LABEL !== 'undefined' && _RR_PERIOD_LABEL[e]) || _rrCcEraName(e); };
  add('chipEra', any(ch.era), 'the Era pick (' + _perName(ch.era) + ')', function (o) { o.chips.era = 'any'; });
  add('chipMaker', any(ch.manufacturer), 'the Maker pick (' + ch.manufacturer + ')', function (o) { o.chips.manufacturer = 'any'; });
  add('chipScale', any(ch.scale), 'the Scale pick (' + ch.scale + ')', function (o) { o.chips.scale = 'any'; });
  add('ownMaker', !!f.ownMaker, 'the My maker pick (' + f.ownMaker + ')', function () { state.filters.ownMaker = ''; });
  add('search', !!String(f.search || '').trim(), 'the search box (' + String(f.search || '').trim().length + ' characters typed)', function () { state.filters.search = ''; });
  add('group', !!f.group, 'the Group pick (' + f.group + ')', function () { state.filters.group = ''; });
  add('subCollection', !!f.subCollection, 'the Sub-collection pick', function () { state.filters.subCollection = ''; });
  add('subType', !!f.subType, 'the Sub Type pick', function () { state.filters.subType = ''; });
  add('imported', f.imported === 'imported', 'the Imported only flag', function () { state.filters.imported = ''; });
  add('needsDetails', f.needsDetails === 'needs', 'the Needs details flag', function () { state.filters.needsDetails = ''; });
  add('quickEntry', !!f.quickEntry, 'the Quick Entry flag (' + f.quickEntry + ')', function () { state.filters.quickEntry = ''; });
  add('boxed', !!f.boxed, 'the Boxed flag', function () { state.filters.boxed = false; });
  add('wantList', !!f.wantList, 'the Want list flag', function () { state.filters.wantList = false; });
  add('road', !!f.road, 'the Road pick (' + f.road + ')', function () { state.filters.road = ''; });
  add('section', !rrIsPhone() && !!state._collSection && state._collSection !== 'all', 'the section chip (' + state._collSection + ')', function () { state._collSection = 'all'; });
  add('catalogEra', typeof _currentEra !== 'undefined' && _currentEra !== 'all', 'the catalog in view (' + _rrCcEraName(typeof _currentEra !== 'undefined' ? _currentEra : '') + ') — an item with no catalog row of its own hides under it', function () { _currentEra = 'all'; });
  return C;
}
function rrCollectionCountCheck() {
  try {
    if (!state || !state.personalData || !Array.isArray(state.masterData) || !state.masterData.length) return { error: 'My Collection could not be asked (the catalog is not loaded yet).' };
    var counted = (typeof _ownedNonBox === 'function') ? _ownedNonBox(state) : [];
    var base = rrCollectionDrawn();
    if (!base) return { error: 'My Collection could not be asked.' };
    var seen = function (d) { var v = new Set(d.drawn); d.folded.forEach(function (x) { v.add(x.pd); }); return v; };
    var own = new Set(base.drawn), foldOf = new Map();
    base.folded.forEach(function (x) { foldOf.set(x.pd, x); });
    var missing = counted.filter(function (p) { return !own.has(p); });
    var why = new Map();
    missing.forEach(function (p) {
      var x = foldOf.get(p);
      if (!x) return;
      if (x.kind === 'set') why.set(p, 'shown inside set ' + (x.set || '') + '’s row');
      else why.set(p, 'shown inside ' + ((x.lead && x.lead.itemNum) || 'its lead') + '’s group row');
    });
    var pending = function () { return missing.filter(function (p) { return !why.has(p); }); };
    var clears = _rrCcClears();
    var _snapF = Object.assign({}, state.filters), _snapEra = (typeof _currentEra !== 'undefined') ? _currentEra : undefined, _snapSec = state._collSection;
    var _baseChips = Object.assign({}, (typeof _phState === 'function' ? _phState() : null) || {});
    var restore = function () {
      Object.keys(state.filters).forEach(function (k) { if (!(k in _snapF)) delete state.filters[k]; });
      Object.assign(state.filters, _snapF);
      if (_snapEra !== undefined) _currentEra = _snapEra;
      state._collSection = _snapSec;
    };
    var ask = function (list) {
      var o = { chips: Object.assign({}, _baseChips) };
      try { list.forEach(function (c) { c.apply(o); }); return rrCollectionDrawn({ chips: o.chips }); }
      finally { restore(); }
    };
    for (var i = 0; i < clears.length && pending().length; i++) {
      var d = ask([clears[i]]);
      if (!d) continue;
      var v = seen(d);
      pending().forEach(function (p) { if (v.has(p)) why.set(p, 'hidden by: ' + clears[i].label); });
    }
    if (pending().length && clears.length > 1) {
      var dAll = ask(clears), vAll = dAll ? seen(dAll) : new Set();
      pending().forEach(function (p) { if (vAll.has(p)) why.set(p, 'hidden by: several filters together (' + clears.map(function (c) { return c.label; }).join('; ') + ')'); });
    }
    var soldKeys = new Set();
    Object.values(state.soldData || {}).forEach(function (s) { if (s && s.itemNum) soldKeys.add(s.itemNum + '|' + (s.variation || '')); });
    pending().forEach(function (p) {
      if (typeof _isCollectionCompanion === 'function' && _isCollectionCompanion(p)) why.set(p, 'the companion rule: folded under its group’s lead');
      else if (/-(BOX|MBOX|IS)$/i.test(String(p.itemNum || ''))) why.set(p, 'the box-piece rule: a box / sheet belongs to its item');
      else if (soldKeys.has(p.itemNum + '|' + (p.variation || ''))) why.set(p, 'the sold rule: a sale of this number is on record');
      else why.set(p, 'UNEXPLAINED ← a real bug');
    });
    var lines = missing.map(function (p) {
      var m = null; try { m = (typeof findMaster === 'function') ? findMaster(p.itemNum, p.variation || '', p) : null; } catch (e) {}
      var rid = m ? (String(m.rowId || '').trim() || (typeof rrMasterKeyOf === 'function' ? rrMasterKeyOf(m) : '') || 'found') : 'none matched';
      var g = String(p.groupId || '');
      var o = { itemNum: String(p.itemNum || ''), variation: String(p.variation || ''), era: _rrCcEraName(p.era), maker: String(p.manufacturer || ''),
                row: rid, group: g ? (/^SET-/i.test(g) ? 'in a set' : 'in a group') : '', reason: why.get(p) || 'UNEXPLAINED ← a real bug' };
      o.text = (o.itemNum + '      ').slice(0, Math.max(7, o.itemNum.length + 1)) + ' var ' + (o.variation || '—') + '   saved as ' + (o.era || '?') + ' · ' + (o.maker || '?')
        + '   catalog row: ' + o.row + (o.group ? '   ' + o.group : '') + '   → ' + o.reason;
      return o;
    });
    return { counted: counted.length, drawn: counted.length - missing.length, filters: clears.map(function (c) { return c.label.replace(/^the /, ''); }), lines: lines };
  } catch (e) { return { error: 'My Collection could not be asked (' + String((e && e.message) || e).slice(0, 80) + ').' }; }
}
if (typeof window !== 'undefined') window.rrCollectionCountCheck = rrCollectionCountCheck;
// ── v0.9.1798: ONE LIST, TWO USES ──────────────────────────────────────────
// Brad: the number beside a picker option must be what picking it SHOWS, with
// every other chip kept. The only honest way to know that is to ask the code
// that builds the list — so the list-builder takes an optional COUNT request
// (_co) and, given one, runs the very same row test, copy expansion and set
// folding the screen uses, touches no DOM and no state, and returns counts.
// A second copy of "what the list would show" is exactly how v0.9.1797's
// Caboose (2) vs 38 happened.
function _rrBrowseCore(_co) {
  if (!_co) {
  // v0.9.1703: THE ONE THE RECORDER CAUGHT. On Brad's phone this ran 27 times
  // while a solid-black crop overlay covered the screen — re-filtering 135,000
  // rows for a page nobody could see, 26 of those rebuilds landing as frames
  // over 250ms. The signature cache below cannot help: a background data load
  // changes the data, so the signature changes, so it renders. The only thing
  // that helps is not doing it at all until someone can see it.
  // Deferred, never dropped — rrFlushRepaints() runs it once on close.
  if (typeof rrHoldRepaint === 'function' && rrHoldRepaint('browse', renderBrowse)) return;
  // 2026-11-08 (mysets, review): every repaint of this page — a sheet load, a
  // save, a removal, share on/off — keeps My Sets' button, list and Back
  // entry true. Before the render-skip below, so a skipped draw still asks.
  _rrMySetsFollow();
  // v0.9.985 (perf): if NOTHING this page is built from changed since the last
  // successful render (same filters, page, sort, section, era, chips — and no
  // data write since, tracked by _rrDataRev + a cheap collection fingerprint),
  // keep the DOM we already built. Switching back to this page becomes instant
  // instead of re-filtering the whole 60K-row catalog every time.
  try {
    var _rrSig = [
      JSON.stringify(state.filters),
      (typeof _currentEra !== 'undefined' ? _currentEra : ''),
      (typeof _phState === 'function' ? JSON.stringify(_phState() || null) : ''),
      state.currentPage, state.pageSize,
      JSON.stringify(state._collSort || null),
      JSON.stringify(state._browseSort || null),   // v0.9.1916
      state._collSection || '',
      (window._rrDataRev || 0),
      (typeof _rrDataFingerprint === 'function' ? _rrDataFingerprint() : ''),
      (typeof shareSigToken === 'function' ? shareSigToken() : ''),   // v0.9.1006
      Math.floor(window.innerWidth / 320),
      // v0.9.1871: the tour's sample rows are something this page is drawn from —
      // without this term the page could keep them on screen after the tour ends.
      (typeof rrSamplesRev === 'function' ? rrSamplesRev() : 0),
      // v0.9.1862 (Brad: "when you add or subtract columns, the columns
      // themselves don't update correctly … only when you click on something
      // else does it refresh"). The rows are drawn in the chosen column order,
      // so the chosen columns are something this page is built from. Without
      // this term, + Add / × / drag / Done rewrote the HEADINGS and this check
      // told the ROWS nothing had changed — eleven headings over nine cells
      // until a filter, a sort or a save happened to come along.
      (typeof _collVisibleCols === 'function' ? _collVisibleCols().join(',') : ''),
      // 2026-11-30 (makercolors, review): the maker labels are drawn for the theme
      // and skin in use — a change of either draws them again.
      (document.documentElement.dataset.theme || '') + '|' + (typeof _rrCssVar === 'function' ? _rrCssVar('--accent') : '')
    ].join('~');
    var _rrTb = document.getElementById('browse-tbody');
    if (_rrSig === window._rrBrowseSig && _rrTb && _rrTb.children.length > 0) { try { rrListTop(); } catch (eLt) {} return; }   // listtop: the kept rows still get the right top (review 2026-11-29, M1)
    window._rrBrowseSig = null;               // mark stale until this render finishes
    window._rrBrowseSigPending = _rrSig;
  } catch (eSig) { window._rrBrowseSigPending = null; }
  _refreshBrowseHeadersForEra();
  if (typeof _renderHierarchyChips === 'function') _renderHierarchyChips();
  // 2026-11-30 (multisort, review): the "Sorted by" line is drawn — or taken
  // away — on every real draw, BEFORE any early return (the catalog's "Please
  // select a filter" prompt returned before the rows and left it on screen).
  try { _collSortLineRender(rrIsPhone()); } catch (eSl) {}
  }   // end if (!_co)
  let { type, road, owned, unowned, boxed, search } = state.filters;   // v0.9.1798: `type` is re-pointed per count variant
  // 2026-11-26 (makersearch): a space before or after the words typed (a phone
  // adds one after a picked suggestion — "MTH ") made every search find only
  // rows with that space in them. The ends are trimmed here, the one place the
  // list reads the box; the words between are kept as typed.
  search = String(search == null ? '' : search).trim();
  // v0.9.1007b (Brad): rebuild the collection header in the SAME pass as the
  // rows. It used to be rendered only when you switched INTO My Collection,
  // so turning selection mode on added the gutter cell to every row and left
  // the header one column short — headers sat over the wrong data. Header and
  // body now always agree because nothing can rebuild one without the other.
  if (!_co && owned && typeof _renderCollectionHeader === 'function') _renderCollectionHeader();
  // v0.9.986 (Brad): the Show chips route items by WHAT THEY ARE, not where
  // they're stored — an item typed "Paper" (like the Pittman Erect-A-Wire)
  // belongs under Paper Items even though it lives in the items list, and it
  // leaves the Trains view. Computed up here so the main filter below can
  // route train-store rows; 'all' (and mobile, which has no chip bar) keeps
  // the combined view. Falls back to Trains if the chosen section is empty.
  // v0.9.1878: the chip the user CHOSE is guarded below; the chip that is LIT
  // (and the section the rows come from) is derived from it and the Type in
  // force by rrCollShowSection — the one decider, shared with the chip bar.
  const _secDesk = !!(owned && !rrIsPhone());
  let _secStored = _secDesk ? (state._collSection || 'trains') : 'all';
  // v0.9.990: typed-row section keys and their itemType matches (one source
  // of truth for the availability guard, the filter, and the chips below).
  // v0.9.1843: built from the ONE definition (config.js) — every spelling a
  // section is read under, the old ones included.
  const _SEC_TYPES = {};
  EPHEMERA_TABS.forEach(function (t) { _SEC_TYPES[t.id] = t.reads; });
  if (_secStored !== 'trains' && _secStored !== 'all') {
    let _secAvail = true;
    try {
      if (_secStored === 'is') _secAvail = Object.keys(state.isData || {}).length > 0;
      else _secAvail = Object.keys((state.ephemeraData || {})[_secStored] || {}).length > 0;
      if (!_secAvail && _SEC_TYPES[_secStored]) {
        const _wantT = _SEC_TYPES[_secStored];
        _secAvail = Object.values(state.personalData || {}).some(function(p) {
          return p && p.owned && _wantT.indexOf(String(p.itemType || '').toLowerCase()) >= 0;
        });
      }
    } catch (eAv) { _secAvail = true; }
    if (!_secAvail) { _secStored = 'trains'; if (!_co) state._collSection = 'trains'; }
  }
  let _collSec = _secDesk ? rrCollShowSection(_secStored, type) : 'all';
  const _collSecFiltered = (_collSec !== 'all' && _collSec !== 'trains');
  // Which section does a train-store row belong to by TYPE? '' = a train.
  // v0.9.990 (Phase 3): Mock-Up and the fourth section (Memorabilia) route
  // to their sections too. Plain 'Other' stays a TRAIN type (manual-add
  // off-catalog oddballs). v0.9.1843: ONE decider — ephSectionOfType.
  const _typeSection = _rrTypeSectionOf;   // 2026-10-31: moved above _rrBrowseCore
  // v0.9.1843: which section a Type-filter VALUE names — a section's `single`
  // ("Paper Item", "Memorabilia"), exactly as the Type list offers it — or ''.
  const _sectionOfFilter = _rrSectionOfTypeValue;   // 2026-10-31: moved above _rrBrowseCore
  if (!_co && typeof _renderCrossEraSearchBanner === 'function') _renderCrossEraSearchBanner(search);

  // Session 117: master-browse view in All mode + no search = 30K+ rows. Show
  // a friendly prompt instead and bail before any heavy filtering/rendering.
  // (Doesn't fire on My Collection — that view is bounded by what the user owns.)
  // Session 119: bypass gate when a Type or Road filter is set — those narrow
  // results enough that rendering is bounded and the user clearly wants to
  // see results without typing a search.
  // Step 3b: chip state tightens the gate — if user picked any specific
  // mfr/scale/era, we have a manageable subset and should render rather
  // than show the 'type to search' empty state.
  var _stp3b = (typeof _phState === 'function') ? _phState() : null;
  var _chipNarrow = !!(_stp3b && ((_stp3b.manufacturer && _stp3b.manufacturer !== 'any')
                                 || (_stp3b.scale && _stp3b.scale !== 'any')
                                 || (_stp3b.era && _stp3b.era !== 'any')));
  const _hasFilter = !!(type || road) || _chipNarrow;
  if (_co && !owned) return null;   // counts are a My Collection feature; the catalog gate below paints
  if (!owned && typeof _currentEra !== 'undefined' && _currentEra === 'all'
      && (!search || !search.trim()) && !_hasFilter) {
    const _gtbody = document.getElementById('browse-tbody');
    // v0.9.906 (Brad, item [10]): light-blue "pick a filter" prompt instead of
    // loading all 60,000+ items at once. The last-used era/manufacturer/scale
    // filter is remembered across visits (lv_era + lv_browse_filter_state).
    // Audit finding 13 (2026-11-04): on a PHONE the table is hidden and only the
    // card list shows — the prompt went into the table and the cards were
    // emptied, so a phone saw an empty white box. And the phone's Filters
    // button (the only way to search there) is made at the END of a full
    // render, which this early return skipped — it only appeared once My
    // Collection had been opened. The same prompt now goes in both places
    // (phone words: the filters are behind the Filters button, not "above"),
    // and the button is made here too.
    const _gCount = ((typeof BRAND_CATALOG_COUNT === 'string') ? BRAND_CATALOG_COUNT : '160,000+');
    const _gPrompt = function (phone) {
      return '<div style="max-width:520px;margin:0 auto;background:rgba(41,128,185,0.10);border:1px solid #2980b9;border-radius:12px;padding:1.5rem 1.2rem">'
        + '<div style="font-size:2rem;margin-bottom:0.5rem">🔍</div>'
        + '<p style="font-weight:700;font-size:1rem;margin-bottom:0.45rem;color:var(--t-link)">Please select a filter to start viewing the catalog.</p>'
        + '<p style="font-size:0.85rem;color:var(--text-mid);line-height:1.5">'
        + (phone ? 'Tap Filters to pick an era, manufacturer, or scale — or to type an item number, road name, or description and search all '
                 : 'Pick an era, manufacturer, or scale above — or type an item number, road name, or description to search all ')
        + _gCount + ' items across every era.</p>'
        + '</div>';
    };
    if (_gtbody) _gtbody.innerHTML = '<tr><td colspan="10" id="rr-catalog-prompt-td"><div style="padding:2.5rem 1rem;text-align:center">'
      + _gPrompt(false)
      + '</div></td></tr>';
    try { _rrCatalogPromptFit(); } catch (eFit) {}   // audit finding 18 (2026-11-07): the prompt stays inside the visible pane
    // the Filters button first: the card prompt says "Tap Filters" only when the
    // button is really there (review 2026-11-05: a phone held sideways shows the
    // cards but is too wide for the button — its filters are on screen "above")
    try { if (typeof _rrFilterBtnSync === 'function') _rrFilterBtnSync(); } catch (eFb) {}
    const _gHasBtn = !!document.getElementById('rr-filter-btn');
    const _gcards = document.getElementById('browse-cards');
    if (_gcards) _gcards.innerHTML = '<div id="rr-catalog-prompt" style="padding:1.5rem 0.25rem;text-align:center">' + _gPrompt(_gHasBtn) + '</div>';
    // the card list starts hidden (inline display:none beats the phone CSS); the
    // full render shows it on a phone — this return must too, the same way
    if (_gcards && typeof rrIsPhone === 'function') _gcards.style.display = rrIsPhone() ? 'flex' : 'none';
    // Session 119: clear the count/info elements so leftover stale text
    // (e.g. "0 items" from a previous zero-result render) doesn't linger.
    // (v0.9.1711: #browse-pagination / #browse-count were never built.)
    const _grc = document.getElementById('result-count');
    if (_grc) _grc.textContent = '';
    const _gpi = document.getElementById('page-info');
    if (_gpi) _gpi.textContent = '';
    try { window._rrListPages = 0; rrListTop(); } catch (eLt) {}   // listtop: the catalog gate unpins (review 2026-11-29, M1)
    return;
  }

  // Base list: masterData + any personal-only items (e.g. 2343-P not in master)
  // Era filter: when in My Collection mode with a specific era, exclude
  // personal-only items whose master row isn't loaded for this era. They
  // belong to a different era (or to 'all' mode which loads everything).
  // v0.9.985 (perf): this Set only changes when the catalog itself changes —
  // cache it instead of rebuilding 60K strings on every page switch.
  let masterNums = window.__rrMasterNums;
  if (!masterNums || window.__rrMasterNumsSrc !== state.masterData
      || window.__rrMasterNumsLen !== state.masterData.length) {
    masterNums = new Set(state.masterData.map(m => _displayItemNum(m) + '|' + (m.variation||'')));
    window.__rrMasterNums = masterNums;
    window.__rrMasterNumsSrc = state.masterData;
    window.__rrMasterNumsLen = state.masterData.length;
  }
  // v0.9.985 (perf): indexed replacement for the linear masterData.find(...)
  // scans below — same answer (variation match within the same item number,
  // else the first row with that number), but O(1) via the masterByItem index
  // instead of a full-catalog walk per personal-only item.
  const _mbiFind = _rrMbiFind;   // 2026-10-31: moved above _rrBrowseCore
  // v0.9.1120 (Brad's 1562W): an owned item saved WITHOUT a variation must
  // light up exactly ONE catalog row — its best identity match — instead of
  // whichever blank-variation lookalikes happen to share the number (2444's
  // BOX row instead of the Newark Pullman; the two MPC-era 1053 SETS instead
  // of his postwar 1053 transformer). Scoring: the saved era first, then the
  // v0.9.1119 promo/paper demotion rule (aligned with the item's own type,
  // so a deliberately-saved paper item still lands on a paper row).
  var _bvAdopt = null;
  // v0.9.1880 (CATALOG_ROW_ID_PLAN Step 2): a copy saved with a Row ID sits on
  // EXACTLY that row — keyed by the row's ID, so two products that share number
  // and variation (Pre-War 800: the 1904 motor car and the 1915 boxcar) each
  // keep their own copy, which one number+variation seat never could.
  var _bvById = null, _bvByIdPds = null;
  // 2026-10-31 (Lars #26): a seat whose row does NOT carry the copy's own
  // variation (saved "2613 B" linked to the plain 2613 row) — the seat map
  // above is keyed by the COPY's variation, the row asks with the ROW's, so
  // such a seat was never found and the copy drew nowhere. Keyed by the row.
  var _bvSeatByRow = null;
  if (state.filters.owned) {
    _bvAdopt = new Map();
    _bvSeatByRow = new Map();
    _bvById = new Map(); _bvByIdPds = new Set();
    // v0.9.1817 (S4, measured: 488,154 _displayItemNum calls per My Collection
    // draw = three full walks of 162k rows for 233 items). This map is one of
    // them, and it only changes when the catalog does — cached on the same
    // signature masterNums uses above.
    var _bvByNum = window.__rrBvByNum;
    if (!_bvByNum || window.__rrBvByNumSrc !== state.masterData || window.__rrBvByNumLen !== state.masterData.length) {
      _bvByNum = new Map();
      state.masterData.forEach(function (m) {
        var _bn = _displayItemNum(m);
        if (!_bvByNum.has(_bn)) _bvByNum.set(_bn, []);
        _bvByNum.get(_bn).push(m);
      });
      window.__rrBvByNum = _bvByNum;
      window.__rrBvByNumSrc = state.masterData;
      window.__rrBvByNumLen = state.masterData.length;
    }
    Object.values(state.personalData).forEach(function (p) {
      if (!p || !p.owned || !p.itemNum) return;
      // v0.9.1193 (Brad's phantom Williams 2321 and "53" 1953-catalog rows):
      // items WITH a variation used to bail out here — "strict match handles
      // it". Strict matching answers whether A catalog row matches, never
      // WHICH one, and number+variation is NOT unique: Williams reissued the
      // 2321 Trainmaster and a 1953 paper catalog shares "53" with the snow
      // plow, all as variation 1. Every lookalike called findPD, every one got
      // Brad's single entry, and one owned item rendered as two or three rows
      // wearing contradictory badges (maker LIONEL from his row, era WILLIAMS
      // from the row that claimed it). So: arbitrate variation items too —
      // same era + paper/kind scoring — keyed by number+variation so multiple
      // owned copies (his 2321 var 1 AND var 2) keep separate seats. Only
      // ambiguous cases (2+ same-number-same-variation rows) get an entry;
      // a unique strict match stays on today's path untouched.
      var _pv = String(p.variation || '').trim().toUpperCase();  // same normalization as _pdLookupKey
      if (String(p.era || '') === 'Manual') return;             // a manual entry's identity is its own
      // v0.9.1880: a saved ROW ID settles it before anything else — the one
      // link no two rows share. Same number guard as the stored key below.
      if (p.masterRowId && typeof rrMasterByRowId === 'function') {
        var _idRow = rrMasterByRowId(p.masterRowId);
        if (_idRow && _idRow.rowId && String(_idRow.itemNum).trim() === String(p.itemNum).trim()
            && (typeof _rrRowIdFits !== 'function' || _rrRowIdFits(_idRow, p.itemNum, p.variation))) {
          _bvById.set(String(_idRow.rowId).trim(), p);
          _bvByIdPds.add(p);
          _bvAdopt.set(_pv ? (p.itemNum + '|v|' + _pv) : p.itemNum, { pd: p, row: _idRow });
          return;
        }
      }
      // v0.9.1198: a STORED master key settles it outright — the user
      // confirmed this exact catalog row at save time. No scoring, no
      // guessing; lookalikes never even get a vote. Guarded by item number so
      // a stale key can't hand the item to a different number's row.
      if (p.masterKey && typeof rrMasterByKey === 'function') {
        var _mkRow = rrMasterByKey(p.masterKey);
        if (_mkRow && String(_mkRow.itemNum).trim() === String(p.itemNum).trim()) {
          _bvAdopt.set(_pv ? (p.itemNum + '|v|' + _pv) : p.itemNum, { pd: p, row: _mkRow });
          if (_pv && !rrSameVar(_mkRow.variation, p.variation) && !_bvSeatByRow.has(_mkRow)) _bvSeatByRow.set(_mkRow, p);   // 2026-10-31
          return;
        }
      }
      var _rows = _bvByNum.get(p.itemNum) || [];
      if (_pv) {
        _rows = _rows.filter(function (r) { return String(r.variation == null ? '' : r.variation).trim().toUpperCase() === _pv; });
        if (_rows.length < 2) return;                            // 0 → other lanes; 1 → already unambiguous
      }
      if (!_rows.length) return;                                 // truly off-catalog — personal-only lane
      var _pEra = (typeof _rrEraKeyOf === 'function') ? _rrEraKeyOf(p.era) : String(p.era || '').toLowerCase();
      // 2026-11-07 (onerow): the copy's own kind asks THE rule too (app-data.js rrDemotedRow) — this was a second word list
      var _pPaper = (typeof window.rrDemotedRow === 'function') ? window.rrDemotedRow({ itemType: String(p.itemType || '') }) : false;
      var _best = null, _bestS = -1;
      _rows.forEach(function (r) {
        var s = 0;
        if (_pEra && r._era === _pEra) s += 4;
        var _dem = (typeof window.rrDemotedRow === 'function') ? window.rrDemotedRow(r) : false;
        if (_dem === _pPaper) s += 2;                            // row kind agrees with the item's own kind
        if (s > _bestS) { _bestS = s; _best = r; }
      });
      if (_best) _bvAdopt.set(_pv ? (p.itemNum + '|v|' + _pv) : p.itemNum, { pd: p, row: _best });
    });
  }
  // ONE resolver for "which owned item does this catalog row represent" —
  // the filter, the sorter and the row renderer all use it, so a row can
  // never pass the filter as owned and then render unowned (or vice versa).
  // ── v0.9.1581 (Scott's field report: "search wasn't loading") ──
  // MEASURED on Brad's desktop: 5.9s PER KEYSTROKE in all-eras browse —
  // 141,854 findPD scans to find at most ~213 owned rows (30M+ personal-
  // data callback hits per render). On Scott's 2015 Mac in Safari that
  // was a frozen minute. The haystack was innocent (129ms, measured).
  // Fix: ONE pass over personalData builds the exact-number set; any
  // catalog row whose display number no personal row carries — and no
  // adoption seat names — can NEVER own a pd, so it skips findPD
  // entirely. Exactness is safe by construction: the no-bleed check
  // below already discards every non-exact findPD return, and the
  // adoption branch is consulted before rejecting. Post-fix: ~0.1s.
  var _pdNumsExact = new Set();
  Object.values(state.personalData || {}).forEach(function (p) {
    if (p && p.itemNum) _pdNumsExact.add(p.itemNum);
  });
  function _rrPdForRow(item) {
    if (item._copyPd) return item._copyPd;
    if (item._personalOnly) return item._pd || item;   // v0.9.1820: the real record, not the hand-copied subset
    if (_bvById && item.rowId) {                       // v0.9.1880: the copy saved against THIS row, exactly
      var _byIdPd = _bvById.get(String(item.rowId).trim());
      if (_byIdPd) return _byIdPd;
    }
    var _dn = _displayItemNum(item);
    if (!_pdNumsExact.has(_dn)) {
      if (!_bvAdopt) return null;
      if (!_bvAdopt.get(_dn)
          && !_bvAdopt.get(_dn + '|v|' + String(item.variation == null ? '' : item.variation).trim().toUpperCase())) return (_bvSeatByRow && _bvSeatByRow.get(item)) || null;   // 2026-10-31: a seat by row (below)
    }
    var _p = findPD(_dn, item.variation);
    if (_p && _p.itemNum !== _dn) _p = null;                     // no -P/-D bleed
    if (_p && String(_p.era || '') === 'Manual') _p = null;      // v0.9.718
    // v0.9.1880: a found copy whose saved Row ID names a DIFFERENT row is not
    // this row's copy (a folded twin's ID still counts as this row's). An ID
    // that resolves to no row, or no longer fits the copy, decides nothing.
    if (_p && _p.masterRowId && item.rowId && typeof rrMasterByRowId === 'function') {
      var _pr = rrMasterByRowId(_p.masterRowId), _pid = String(_p.masterRowId).trim();
      if (_pr && _pr !== item && (typeof _rrRowIdFits !== 'function' || _rrRowIdFits(_pr, _p.itemNum, _p.variation))
          && _pid !== String(item.rowId).trim() && (item._altRowIds || []).indexOf(_pid) < 0) _p = null;
    }
    // v0.9.1202: a found copy whose STORED key names a different catalog row
    // is not this row's copy — release it. (The 3545 paper row was lighting
    // up with a flatcar copy findPD happened to return, because two copies
    // share one blank-variation index key and only ONE can win the adopt
    // map's seat; the key check releases the other everywhere.)
    if (_p && _p.masterKey && typeof rrMasterKeyOf === 'function') {
      var _rowKeyPd = rrMasterKeyOf(item);
      if (_rowKeyPd && _rowKeyPd !== _p.masterKey) _p = null;
    }
    if (_bvAdopt) {
      // v0.9.1193: blank-variation entries key by number (unchanged); the new
      // variation entries key by number+variation. Check both.
      var _ad = _bvAdopt.get(_dn)
             || _bvAdopt.get(_dn + '|v|' + String(item.variation == null ? '' : item.variation).trim().toUpperCase());
      if (_ad) {
        if (!_p && _ad.row === item) _p = _ad.pd;                // the adopted row lights up
        else if (_p === _ad.pd && _ad.row !== item) _p = null;   // lookalikes let go of it
      }
    }
    // 2026-10-31 (Lars #26): the row a saved link names draws that copy even
    // when the copy's variation label disagrees with the row's (see _bvSeatByRow).
    if (!_p && _bvSeatByRow) { var _seat = _bvSeatByRow.get(item); if (_seat) _p = _seat; }
    return _p;
  }
  const _eraFilterPersonalOnly = state.filters.owned && typeof _currentEra !== 'undefined' && _currentEra !== 'all';
  // ── 2026-10-31 (Lars report #26): THE NET — an owned copy is never lost ──────
  // His header said 54, his list drew 48: six copies that every catalog row let
  // go of (the v1202 key rule, the v1880 Row ID rule) and that were not
  // "personal-only" either, because their number + variation IS in the catalog.
  // After the rules above, ask every row an owned copy could sit on which copies
  // it draws (the SAME two answers the list uses: _rrPdForRow, and _copiesOfRow
  // for a row with several copies — exactly _expandCopies' rule). A copy no row
  // claims joins the personal-only rows below, so it is drawn (and filtered)
  // like any other row instead of vanishing. Ownership only — no filter is asked.
  var _orphanPds = new Set();
  if (state.filters.owned && _bvByNum) {
    var _claimedPds = new Set(), _netSeen = new Set();
    var _netVisit = function (r) {
      if (!r || _netSeen.has(r)) return;
      _netSeen.add(r);
      var _np = _rrPdForRow(r);
      if (!_np) return;
      var _ncs = _copiesOfRow(r);
      if (_ncs.length <= 1) _claimedPds.add(_np); else _ncs.forEach(function (c) { _claimedPds.add(c); });
    };
    _pdNumsExact.forEach(function (n) { (_bvByNum.get(n) || []).forEach(_netVisit); });
    if (_bvAdopt) _bvAdopt.forEach(function (a) { if (a) _netVisit(a.row); });
    if (_bvSeatByRow) _bvSeatByRow.forEach(function (p, r) { _netVisit(r); });
    Object.values(state.personalData).forEach(function (pd) {
      if (!pd || !pd.owned || !pd.itemNum || _claimedPds.has(pd)) return;
      if (String(pd.era || '') === 'Manual' || !masterNums.has(pd.itemNum + '|' + (pd.variation || ''))) return;   // already the personal-only lane
      if (String(pd.itemNum).toUpperCase().endsWith('-BOX')) return;   // a box is never a catalog row's copy (_copiesOfRow)
      _orphanPds.add(pd);
    });
    if (_orphanPds.size) console.warn('[collection] ' + _orphanPds.size + ' owned item(s) matched no catalog row — drawn on their own row');
  }
  const personalOnlyItems = Object.values(state.personalData)
    .filter(pd => pd.owned && (String(pd.era || '') === 'Manual' || !masterNums.has(pd.itemNum + '|' + (pd.variation||'')) || _orphanPds.has(pd)))   // v0.9.718: manual rows never merge into catalog rows; 2026-10-31: + the net
    .filter(pd => {   // v0.9.1120: adopted items display on their catalog row instead (v0.9.1193: variation-keyed entries too)
      if (!_bvAdopt || _orphanPds.has(pd)) return true;   // 2026-10-31: no row drew it — it draws itself
      if (_bvByIdPds && _bvByIdPds.has(pd)) return false;   // v0.9.1880: seated on its row by Row ID
      var _adN = _bvAdopt.get(pd.itemNum);
      if (_adN && _adN.pd === pd) return false;
      var _adV = _bvAdopt.get(pd.itemNum + '|v|' + String(pd.variation == null ? '' : pd.variation).trim().toUpperCase());
      return !(_adV && _adV.pd === pd);
    })
    .filter(pd => !_eraFilterPersonalOnly)
    .filter(pd => {
      // v0.9.1569 (Brad's decision: "search un-folds — a member's number
      // finds the member's own row"): companions hide only while the fold
      // is ACTIVE. Grouped boxes (_boxish) stay hidden always — a box is
      // an accessory, not a member anyone searches for as an item.
      if (!(typeof _isCollectionCompanion === 'function' ? _isCollectionCompanion(pd) : _isGroupedBoxRow(pd))) return true;
      var _boxish = /-(BOX|MBOX|IS)$/i.test(String(pd.itemNum || ''));
      if (_boxish) return false;
      return !(typeof _grpFoldActive === 'function' ? _grpFoldActive() : true);
    })
    .map(rrPersonalOnlyRow);   // 2026-10-31: moved above _rrBrowseCore word for word (the Workbench builds the same row)
  // Session 117: master browse in All Collection mode pulls items from EVERY
  // era's items tab — not just the SHEET_TABS.items fallback (which would be PW only).
  // Empty-state gate above prevents rendering all 30K+ rows when no search is active.
  const _allItemTabs = (typeof REAL_ERA_IDS !== 'undefined')
    ? REAL_ERA_IDS.map(function(e){ return (typeof ERA_TABS !== 'undefined' && ERA_TABS[e]) ? ERA_TABS[e].items : null; }).filter(Boolean)
    : [];
  // v0.9.1796: an era loaded only because something is OWNED in it stays off
  // the catalog shelf — What I Collect still decides what you browse.
  // v0.9.1817 (S4): in My Collection a catalog row can pass _rowPasses ONLY
  // if _rrPdForRow can return a copy for it — and _rrPdForRow returns null at
  // once unless the row's display number is one the user owns
  // (_pdNumsExact) or an adoption seat names the row (_bvAdopt). Both are
  // known before the walk, so the candidates are exactly the _bvByNum
  // buckets of the owned numbers plus every adopted row; every other row
  // would fall to `owned && !isOwned` (or isSold) and return false anyway.
  // The gate is the first line of _rowPasses, so the 162k non-candidates
  // cost one Set lookup each instead of two _displayItemNum calls and a
  // findPD. Rows, order and rules are unchanged — browse_owned_perf_tests
  // proves the drawn list is identical with the gate on and off.
  // window._rrNoCandidateGate is that test's switch; nothing else sets it.
  var _ownedCandidates = null;
  if (owned && _bvByNum && !window._rrNoCandidateGate) {
    _ownedCandidates = new Set();
    _pdNumsExact.forEach(function (n) { var b = _bvByNum.get(n); if (b) for (var i = 0; i < b.length; i++) _ownedCandidates.add(b[i]); });
    if (_bvAdopt) _bvAdopt.forEach(function (a) { if (a && a.row) _ownedCandidates.add(a.row); });
  }
  const _offShelf = (!owned && typeof _offShelfEras === 'function') ? _offShelfEras() : new Set();
  const _dualWants = (typeof _dualSiblingWants === 'function') ? _dualSiblingWants() : {};   // v0.9.1934
  const baseList = owned ? [...state.masterData, ...personalOnlyItems]
    : (_currentEra === 'all'
        ? state.masterData.filter(function(m) { return ((m._tab && _allItemTabs.indexOf(m._tab) >= 0) || !m._tab) && !(m._era && _offShelf.has(m._era) && !(typeof rrDualScaleWanted === 'function' && rrDualScaleWanted(m, _dualWants))); })   // v0.9.1934: a sibling's dual-scale row is on the shelf
        : state.masterData.filter(function(m) { return m._tab === SHEET_TABS.items || !m._tab; }));

  // v0.9.985 (perf): ONE pass over the Sold list up front, instead of re-
  // scanning it per catalog row inside the filter below (_latestSale scans
  // every sale on every call — across 60K rows that was millions of wasted
  // lookups per page switch). Membership in this Set = "has ever been sold",
  // which is exactly what the old !!_latestSale(...) truthiness tested.
  const _soldKeys = new Set();
  (function() {
    const sd = state.soldData || {};
    for (const k in sd) {
      const s = sd[k];
      if (s && s.itemNum) _soldKeys.add(s.itemNum + '|' + (s.variation || ''));
    }
  })();
  // ── v0.9.1820 (S7, Open List #11): THE COPIES OF A ROW, and the per-copy filters ──
  // Brad owns two 6457s and puts ONE in a Group. The row test used to ask
  // "does this row's owned copy carry the Group?" of ONE copy (whichever
  // findPD returned) and _expandCopies then drew EVERY copy — so the Group
  // showed both, or lost the row when the wrong copy was asked. Now: the
  // copies of a row are found ONCE (the v1326 buckets, the v1202 key rule,
  // the v1204 variation rule), a per-copy filter is answered by EACH copy,
  // a row passes when ANY copy does, and only the passing copies are drawn.
  var _copiesByNum = null;
  // 2026-10-31 (Command IDs): "ID 12", "DCS 12", "TMCC 12", "Legacy 12",
  // "DCC 12" is a question about ONE COPY (its own cells) — answered by each
  // copy like the filters below, so only the copy set to 12 is drawn.
  // A bare "12" is never one (rrCmdIdQuery, command-ids.js).
  var _cmdQ = (typeof rrCmdIdQuery === 'function') ? rrCmdIdQuery(state.filters.search || '') : null;
  // 2026-11-05 (PLAN_2026-11-05_LEADING_ZEROS): a search that is ONE number
  // may also reach the catalog's leading-zero twin (01511 typed, S-Helper's
  // 1511) — but only when no row passing every other filter IS that number
  // (Lionel 022 and 22 are two real items). Twins are let through here and
  // dropped again right after the filter if an exact row turned up.
  var _zQ = String(state.filters.search || '').trim();
  // 2026-11-24 (dashmaker): a one-number search may also reach its dash twin
  // (K-675402 ↔ K675402, IDM-1007 ↔ IDM1007, 6502-2 → 6502) — same hold, same
  // drop beside an exact row. The rule: rrNumLooseTwin (app.js).
  var _dQ = (!_cmdQ && /^[A-Za-z]*-?\d\S*$/.test(_zQ) && typeof rrNumLooseTwin === 'function'
             && typeof rrNumMayHaveLooseTwin === 'function' && rrNumMayHaveLooseTwin(_zQ)) ? _zQ : '';   // a plain 6502 never pays the per-row check
  if (_cmdQ || !/^\d\S*$/.test(_zQ) || typeof rrNumZeroTwin !== 'function') _zQ = '';
  // 2026-11-26 (menardscars): a one-word search may be the number painted on a
  // copy (its own Road Number — two Menards cars under one item number differ
  // only there). Exact, case-blind, a leading # ignored. Asked only of rows the
  // search did NOT already find by their own words (_rowPasses), and those rows
  // draw only the copies carrying the number (_expandCopies).
  var _carQ = (function () {
    var q = String(state.filters.search || '').trim().replace(/^#\s*/, '').toLowerCase();
    return (!q || /\s/.test(q) || _cmdQ) ? '' : q;
  })();
  var _carRows = new Set();
  function _carNumHit(p, q) {
    return !!(p && q && String(p.roadNumber == null ? '' : p.roadNumber).trim().replace(/^#\s*/, '').toLowerCase() === q);
  }
  // Does an OWNED row get in on a copy's painted number? The SAME copy must
  // carry the number AND pass the per-copy filters (Boxed, Group …).
  function _carAdmits(item, pd, isOwned) {
    if (!_carQ || !isOwned) return false;
    var _ccps = _copiesOfRow(item);
    if (_ccps.length <= 1) _ccps = [pd];
    if (_ccps.some(function (p) { return _carNumHit(p, _carQ) && (!_copyFiltersOn() || _copyPasses(p)); })) { _carRows.add(item); return true; }
    return false;
  }
  var _zAdmitted = (_zQ || _dQ) ? new Set() : null;
  // the one "keep the twins?" step, used on every list _rowPasses makes
  // (the screen's rows and every count beside a picker option)
  function _zKeep(list) {
    if (!_zAdmitted || !_zAdmitted.size || !Array.isArray(list)) return list;
    var _zLC = (_zQ || _dQ).toLowerCase();
    var exact = list.some(function (it) { return !_zAdmitted.has(it) && String(it && it.itemNum || '').trim().toLowerCase() === _zLC; });
    return exact ? list.filter(function (it) { return !_zAdmitted.has(it); }) : list;
  }
  // 2026-12-28 (ownwords): in My Collection a row is searched and filtered by the words its
  // copies SHOW (rrOwnWords, app-data.js): [the catalog row] unless a copy changed them.
  function _ownViews(item, pd, isOwned) {
    if (!state.filters.owned || !isOwned || !pd) return [item];
    var cps = item._personalOnly ? [pd] : _copiesOfRow(item);
    if (cps.length <= 1) cps = [pd];
    var out = [];
    cps.forEach(function (cp) { var v = rrOwnWords(item, cp); if (out.indexOf(v) < 0) out.push(v); });
    return out;
  }
  function _ownCopyFound(item, cp) { return _aliasSearch(_rowHay(item, cp, [rrOwnWords(item, cp)]), search); }
  // Every word a row is searched by; `views` = the row as its copies show it.
  function _rowHay(item, pd, views) {
    const haystack = `${item.itemNum} ${typeof rrKwSearchWords === 'function' ? rrKwSearchWords(item) : ''} ${views.map(function (v) { return (v.roadName||'') + ' ' + (v.description||''); }).join(' ')} ${item.itemType||''} ${item.category||''} ${item.alsoSoldAs||''} ${(pd&&pd.yourDescription)||''} ${(pd&&pd.yourGrade)||''} ${(pd&&pd.notes)||''} ${(typeof rrCustomRunNumber === 'function') ? rrCustomRunNumber(item) : ''} ${(typeof rrSearchMakerWords === 'function') ? rrSearchMakerWords(item, pd) : ''}`.toLowerCase();
    return haystack;
  }
  function _copiesOfRow(it) {
    if (!state.filters.owned || it._personalOnly) return [];
    if (!_copiesByNum) {
      _copiesByNum = new Map();
      Object.values(state.personalData).forEach(function (p) {
        if (!p || !p.owned) return;
        if (String(p.itemNum || '').toUpperCase().endsWith('-BOX')) return;
        var _b = _copiesByNum.get(p.itemNum);
        if (_b) _b.push(p); else _copiesByNum.set(p.itemNum, [p]);
      });
    }
    var _itKey = (typeof rrMasterKeyOf === 'function') ? rrMasterKeyOf(it) : '';
    return (_copiesByNum.get(_displayItemNum(it)) || []).filter(function (p) {
      // v0.9.1880: a saved Row ID names exactly one row — it decides first
      // (a folded twin's ID counts as this row's). An ID that resolves to no
      // row, or no longer fits the copy, decides nothing. Without IDs: unchanged.
      if (p.masterRowId && it.rowId) {
        var _idR = (typeof rrMasterByRowId === 'function') ? rrMasterByRowId(p.masterRowId) : null;
        if (_idR && (typeof _rrRowIdFits !== 'function' || _rrRowIdFits(_idR, p.itemNum, p.variation))) {
          var _pid2 = String(p.masterRowId).trim();
          return _idR === it || _pid2 === String(it.rowId).trim() || (it._altRowIds || []).indexOf(_pid2) >= 0;
        }
      }
      if (p.masterKey && _itKey) return p.masterKey === _itKey;
      return rrSameVar(p.variation, it.variation);
    });
  }
  // The filters that are a question about ONE COPY (its own cells), not the
  // catalog row. Everything the old row test asked of `pd` alone.
  function _copyPasses(pd) {
    if (!pd) return false;
    if (_cmdQ && !rrCmdIdMatches(pd, _cmdQ)) return false;
    if (boxed && pd.hasBox !== 'Yes') return false;
    const _qf = state.filters.quickEntry || '';
    if (_qf === 'quick' && !pd.quickEntry) return false;
    if (_qf === 'complete' && pd.quickEntry) return false;
    if (state.filters.imported === 'imported' && !pd.importBatch) return false;
    if (state.filters.ownMaker && !rrCopyMakerIs(pd, state.filters.ownMaker)) return false;   // 2026-10-31: one rule, shared with the Workbench
    if (state.filters.subCollection) {
      var _sc2 = pd.subCollection ? String(pd.subCollection).trim().toLowerCase() : '';
      if (_sc2 !== String(state.filters.subCollection).trim().toLowerCase()) return false;
    }
    if (state.filters.subType) {
      var _st2 = pd.subType ? String(pd.subType).trim().toLowerCase() : '';
      if (_st2 !== String(state.filters.subType).trim().toLowerCase()) return false;
    }
    if (state.filters.needsDetails === 'needs') {
      var _nd = !pd.manufacturer || !pd.itemType || (String(pd.era || '') === 'Manual' && !pd.yearMade);
      if (!_nd) return false;
    }
    // v0.9.2037: a dashboard card's group — THE SAME question the card asked
    // of this copy (_ownedGroupOf, dashboard.js: its own catalog entry's
    // bucket, a manual row's own type, mapped by config.js rrCollGroupOf).
    if (state.filters.group && typeof _ownedGroupOf === 'function' && _ownedGroupOf(pd) !== state.filters.group) return false;
    return true;
  }
  // Is any per-copy filter switched on? When none is, nothing below changes.
  function _copyFiltersOn() {
    return !!(_cmdQ || boxed || state.filters.quickEntry || state.filters.imported === 'imported' || state.filters.ownMaker
      || state.filters.subCollection || state.filters.subType || state.filters.needsDetails === 'needs' || state.filters.group);
  }

  const _rowPasses = item => {
    if (_ownedCandidates && !item._personalOnly && !_ownedCandidates.has(item)) return false;   // v0.9.1817
    const _dispNum = _displayItemNum(item);
    // v0.9.1120: shared resolver — strict item+variation match plus the
    // blank-variation adoption above (authoritative: an item without a
    // variation lights its ONE adopted row and nothing else).
    let pd = _rrPdForRow(item);
    pd = pd || (item._personalOnly ? item : null);
    const isOwned = item._personalOnly ? true : (pd?.owned || false);
    const hasBox = pd?.hasBox === 'Yes';
    // Session 176: Sold is now a history. Only hide an item as "sold" if it isn't
    // currently owned again — re-owned items must still appear in browse.
    const isSold = !isOwned
      && (_soldKeys.has(_dispNum + '|' + (item.variation || '')) || _soldKeys.has(item.itemNum + '|' + (item.variation || '')));
    if (isSold) return false;
    const isWanted = !!state.wantData[`${item.itemNum}|${item.variation}`];
    if (state.filters.wantList && !isWanted) return false;
    if (owned && !isOwned) return false;
    // Push 2 (Session 154): hide companion rows (grouped box, tender, extra set
    // car) so each group shows as one item via its lead.
    // v0.9.1569 (Brad: "search un-folds"): the hide only applies while the
    // fold is ACTIVE — searching or column-sorting shows each piece as its
    // own row, exactly as the v1121 SET fold has always done. Grouped boxes
    // stay hidden regardless: accessories, not members.
    if (owned && pd && typeof _isCollectionCompanion === 'function' && _isCollectionCompanion(pd)) {
      var _boxish = /-(BOX|MBOX|IS)$/i.test(String(pd.itemNum || ''));
      if (_boxish || (typeof _grpFoldActive === 'function' ? _grpFoldActive() : true)) return false;
    }
    // v0.9.986 (Brad): Show-chip routing by type. Trains hides paper/catalog-
    // typed rows; Paper/Catalogs show ONLY their typed rows; other sections
    // (Instruction Sheets, Other…) have no train-store rows at all.
    if (owned && _collSec !== 'all') {
      const _sr = _typeSection(item);
      if (_collSec === 'trains') { if (_sr) return false; }
      else if (_sr !== _collSec) return false;   // v0.9.990: any section key — 'is' etc. simply have no typed train-store rows
    }
    if (unowned && (isOwned || isWanted)) return false;
    // v0.9.1820: the per-copy filters (Boxed, Quick Entry, Imported, My maker,
    // Group, Sub Type, Needs details) — answered by EACH copy of the row; the
    // row is in when ANY copy is. Single-copy rows and personal-only rows ask
    // their one record, exactly as before.
    if (_copyFiltersOn()) {
      if (!isOwned) { if (boxed && !hasBox) return false; if (state.filters.imported === 'imported') return false; }
      else {
        var _cps = _copiesOfRow(item);
        if (_cps.length <= 1) _cps = [pd];
        if (!_cps.some(_copyPasses)) return false;
      }
    }
    // The Manufacturer / Scale / Era chips and the Type filter: ONE rule, shared
    // with the Workbench picker — rrChipRowPasses, above _rrBrowseCore.
    if (!rrChipRowPasses(item, pd, _stp3b, type, { owned: !!state.filters.owned, allEra: _currentEra === 'all' })) return false;
    if (road && !_ownViews(item, pd, isOwned).some(function (v) { return v.roadName === road; })) return false;
    if (search) {
      // 2026-10-31 (Command IDs): an ID search ("ID 12", "DCS 12" …) finds
      // the copies set to that number, whether or not the column is shown —
      // already asked of each copy above (_cmdQ, a per-copy filter); a row
      // nobody owns has no ID.
      if (_cmdQ) return !!(isOwned && pd);
      // v0.9.1506 (Session 81): imported items are searchable by the words THEY
      // wrote — their own description and grade ride the haystack when present.
      // v0.9.1583 (Scott's report #2: "no way to search notes"): his own
      // notes column never joined the haystack — yourDescription and
      // yourGrade did in v1506, notes were simply missed. Owned rows only
      // (pd is null for the other 141K), so the cost is ~nothing.
      // 2026-11-24 (weavercr): a Weaver custom run has no item number — the
      // number on its car (rrCustomRunNumber, app.js) is searched instead.
      // 2026-12-10 (kwnumbers): the KW number (Show KW numbers on) sits right
      // after the item number, so "425 kw4" and "6464-425 kw4" find that variation.
      const haystack = _rowHay(item, pd, _ownViews(item, pd, isOwned));
      // 2026-11-05: a leading-zero twin of a one-number search is let through
      // and held (_zAdmitted) — _zKeep drops it again beside an exact row.
      if (_zQ && rrNumZeroTwin(item.itemNum, _zQ) && !_aliasSearch(haystack, search)) { _zAdmitted.add(item); return true; }
      if (_dQ && rrNumLooseTwin(item, _dQ) && !_aliasSearch(haystack, search)) { _zAdmitted.add(item); return true; }   // dashmaker (the row itself: the ending rule is per catalog)
      // 2026-11-26 (menardscars): …or the number painted on one of the
      // collector's OWN copies (Road Number) — 6302 finds that Menards car
      // (_carAdmits: remembers the row in _carRows; _expandCopies then draws
      // ONLY the copies carrying that number). Still the search box's rule.
      if (!_aliasSearch(haystack, search) && !_carAdmits(item, pd, isOwned)) return false;
    }
    return true;
  };
  // ── v0.9.1878: the instruction sheets drawn beneath the rows ─────────────
  // A sheet (state.isData) has no maker, scale, period or group, so any chip
  // or More filter in force hides the sheets; they are drawn in the combined
  // view (All, the phone) and under their own section or Type option. ONE
  // rule for the drawing step and the count request — before this the sheets
  // were drawn under every scale chip and left out of "N items".
  var _isRowsNow = function (tv, sec) {
    if (!(sec === 'all' || sec === 'is')) return [];
    var ch = _stp3b || {};
    if ((ch.manufacturer && ch.manufacturer !== 'any') || (ch.scale && ch.scale !== 'any') || (ch.era && ch.era !== 'any')) return [];
    if (state.filters.ownMaker || state.filters.subCollection || state.filters.subType || state.filters.imported === 'imported'
        || state.filters.needsDetails === 'needs' || boxed || state.filters.wantList) return [];
    if (state.filters.group) return [];   // 2026-12-04 (bulkedittypes): a sheet has no category either — a category pick (or a card tap) hides them, and its count says so
    return _rrIsRowsShown(tv, search);
  };
  // ── v0.9.1798: THE COUNT REQUEST ──────────────────────────────────────────
  // Everything above is set up; nothing has been painted or stored. Answer
  // with the same three steps the screen uses — _rowPasses, _expandCopies,
  // _foldSets — and leave. `pre` is the list with the asked-about level
  // cleared; every variant can only NARROW it (the row test is a chain of
  // ANDs), so each variant is tested against a few hundred rows, not 150,000.
  if (_co) {
    var _coOut = {}, _savedOM = state.filters.ownMaker, _savedType = type, _savedChips = _stp3b, _savedSec = _collSec;
    // v0.9.1799: Groups / Sub Types live on state.filters and the row test
    // reads them there, so a variant may carry filter overrides too.
    // v0.9.1878: so do the two More flags (Imported only, Needs details).
    var _savedSC = state.filters.subCollection, _savedST = state.filters.subType, _savedIm = state.filters.imported, _savedND = state.filters.needsDetails, _savedG = state.filters.group;
    var _setF = function (f) {
      if (!f) return;
      if ('group' in f) state.filters.group = f.group;   // v0.9.2037
      if ('subCollection' in f) state.filters.subCollection = f.subCollection;
      if ('subType' in f) state.filters.subType = f.subType;
      if ('imported' in f) state.filters.imported = f.imported;
      if ('needsDetails' in f) state.filters.needsDetails = f.needsDetails;
    };
    try {
      _stp3b = _co.clearChips; type = _co.clearType; state.filters.ownMaker = _co.clearOwnMaker || '';
      _setF(_co.clearF);
      // v0.9.1878: a count variant that changes the Type changes the lit chip too
      // (rrCollShowSection) — the rows are drawn from where the pick would go.
      _collSec = _secDesk ? rrCollShowSection(_secStored, type) : 'all';
      var _pre = _zKeep(baseList.filter(_rowPasses));
      // The instruction sheets the combined view draws beneath the rows — part
      // of "N items", so part of the number — for a Type value under a section.
      var _isN = function (tv, sec) { return _isRowsNow(tv, sec).length; };
      if (_co.level === 'drawn') {
        // 2026-10-31 (Lars #26): WHICH owned copies the list draws right now —
        // the same rows, the same copy expansion (a set's members stay in the
        // answer: the set row holds them). A companion folded under its lead
        // (Brad's v1567 rule: it counts, one row shows) is listed apart as
        // `folded`, with the lead it is shown inside.
        // 2026-10-31 (report count check): `drawn` = copies with a row OF THEIR
        // OWN on screen; a copy shown inside a set row or a group's lead row
        // (_foldSets) is listed in `folded` with kind 'set' / 'group'.
        var _pdOfIt = function (it) { return it._copyPd || (it._personalOnly ? (it._pd || it) : _rrPdForRow(it)); };
        var _expD = _expandCopies(_pre), _flD = _foldSets(_expD), _onScreen = new Set(_flD);
        var _dr = new Set(), _fold = [];
        _flD.forEach(function (it) { if (it._setFold) return; var _dp = _pdOfIt(it); if (_dp) _dr.add(_dp); });
        _expD.forEach(function (it) {
          if (_onScreen.has(it)) return;
          var _dp = _pdOfIt(it);
          if (!_dp || _dr.has(_dp)) return;
          var _gidD = String(_dp.groupId || '');
          if (/^SET-/i.test(_gidD)) {
            var _sf = _flD.find(function (f) { return f._setFold && f.groupId === _gidD; });
            _fold.push({ pd: _dp, lead: null, set: _sf ? String(_sf.itemNum || '') : '', kind: 'set' });
          } else {
            var _gi = (typeof _grpFoldInfo === 'function') ? _grpFoldInfo(_dp) : null;
            _fold.push({ pd: _dp, lead: _gi ? _gi.lead : null, kind: 'group' });
          }
        });
        if (typeof _isCollectionCompanion === 'function' && _grpFoldActive()) {
          var _leadOf = {};
          _dr.forEach(function (p) { if (p && p.groupId && !_leadOf[p.groupId]) _leadOf[p.groupId] = p; });
          var _inFold = new Set(_fold.map(function (f) { return f.pd; }));
          Object.values(state.personalData).forEach(function (p) {
            if (!p || !p.owned || _dr.has(p) || _inFold.has(p) || !p.groupId || !_isCollectionCompanion(p)) return;
            if (_leadOf[p.groupId]) _fold.push({ pd: p, lead: _leadOf[p.groupId], kind: 'group' });
          });
        }
        _coOut.drawn = Array.from(_dr);
        _coOut.folded = _fold;
      } else if (_co.level === 'type') {
        // "All Types" clears the Type: the chip as chosen, nothing else moved.
        _coOut[''] = _foldSets(_expandCopies(_pre)).length + _isN('', _collSec);
        // Every other option is counted under All — a train bucket's rows all
        // sit in Trains, so the two agree; the Paper / Box / Misc bucket spans
        // sections and is counted across them, where picking it goes. A
        // SECTION option ("📄 Paper Items") is counted by its SECTION, exactly
        // as the row test routes it — it used to be counted by bucket label,
        // which is why "Paper Items" never carried a number.
        var _preAll = (_collSec === 'all') ? _pre : (function () { _collSec = 'all'; return _zKeep(baseList.filter(_rowPasses)); })();
        var _byLbl = {}, _bySec = {};
        _expandCopies(_preAll).forEach(function (r) {
          var l = (typeof getTypeBucketLabel === 'function' ? getTypeBucketLabel(r) : r.itemType) || '';
          (_byLbl[l] = _byLbl[l] || []).push(r);
          var s = _typeSection(r);
          if (s) (_bySec[s] = _bySec[s] || []).push(r);
        });
        // Each option lands where rrCollShowSection would take the row for it.
        var _secOf = function (tv) { return _secDesk ? rrCollShowSection(_secStored, tv) : 'all'; };
        Object.keys(_byLbl).forEach(function (l) { _coOut[l] = _foldSets(_byLbl[l]).length + _isN(l, _secOf(l)); });
        EPHEMERA_TABS.forEach(function (t) { _coOut[t.single] = (_bySec[t.id] ? _foldSets(_bySec[t.id]).length : 0) + _isN(t.single, _secOf(t.single)); });
        // Instruction Sheets are their own rows (state.isData): under their
        // option every train-store row is hidden and the sheets are drawn.
        _coOut['Instruction Sheet'] = _isN('Instruction Sheet', 'is');
        // 2026-12-04 (bulkedittypes): the category lines — each counted exactly as the general loop below
        // counts a pick: these chips, this maker, the group set, no type
        // (in the section on screen — picking a category stays in it; _preAll above moved _collSec to 'all')
        _collSec = _savedSec;
        (_co.variants || []).forEach(function (v) {
          _stp3b = v.chips; state.filters.ownMaker = v.ownMaker || ''; _setF(v.f);
          _coOut[v.id] = _foldSets(_expandCopies(_zKeep(_pre.filter(_rowPasses)))).length + _isN(type, _collSec);
        });
      } else {
        (_co.variants || []).forEach(function (v) {
          _stp3b = v.chips; state.filters.ownMaker = v.ownMaker || ''; _setF(v.f);
          _coOut[v.id] = _foldSets(_expandCopies(_zKeep(_pre.filter(_rowPasses)))).length + _isN(type, _collSec);
        });
      }
    } finally {
      state.filters.ownMaker = _savedOM; type = _savedType; _stp3b = _savedChips; _collSec = _savedSec;
      state.filters.subCollection = _savedSC; state.filters.subType = _savedST; state.filters.imported = _savedIm; state.filters.needsDetails = _savedND; state.filters.group = _savedG;
    }
    return _coOut;
  }
  // 2026-11-05: the leading-zero twins stay only when no passing row IS the
  // number as typed — a fallback, never a second match (_zKeep).
  state.filteredData = _zKeep(baseList.filter(_rowPasses));

  // Sort My Collection: by item number, with grouped items together
  // (default). Skipped when the user has clicked a column header to sort.
  if (state.filters.owned && !(state._collSort && state._collSort.col)) {
    // v0.9.1902 ([stated] Brad "yes"): the SAME number order as the Master
    // Catalog (rrCompareCatalogKeys, app.js) — the old key stripped every
    // non-digit, so 6-8359 sorted as 68359 and 004 and 4 were not told apart.
    // A set's pieces stay together under the set's lead number (from its
    // GRP-<lead>-<time> id); two sets with the same lead stay apart by group.
    var _gk = state.filteredData.map(function (it, i) {
      var pd = _rrPdForRow(it) || {};   // v0.9.1120: adoption-aware, so set members still cluster
      var g = pd.groupId || '';
      var lead = g ? g.split('-').slice(1, -1).join('-') : it.itemNum;
      return { it: it, i: i, g: g, lk: rrCatalogNumberKey(lead), nk: rrCatalogNumberKey(it.itemNum) };
    });
    _gk.sort(function (a, b) {
      if (a.g && a.g === b.g) return rrCompareCatalogKeys(a.nk, b.nk) || (a.i - b.i);
      return rrCompareCatalogKeys(a.lk, b.lk)
        || (a.g === b.g ? 0 : (a.g < b.g ? -1 : 1))
        || rrCompareCatalogKeys(a.nk, b.nk) || (a.i - b.i);
    });
    state.filteredData = _gk.map(function (x) { return x.it; });
  }
  // My Collection: user-selected column sort (header click).
  // 2026-11-28 (copysort, [stated] Brad 20:04 CT "yes" plan → 21:23 CT "Yes" build;
  // customer Cyg Van: "1, 2 … 8, 147, 9"): this ran BEFORE _expandCopies, one row
  // per item number, keyed by findPD = the FIRST copy — so copies sharing an item
  // number travelled together, placed by the first copy's value. It is now ONE
  // function, run on the copy rows AFTER _expandCopies (below), and each row's
  // key comes from ITS copy (_rrPdForRow — the same record its cells draw), so
  // what is sorted is what is shown. Ties: item number, then Inventory ID.
  function _collColumnSort(_list) {
    // 2026-11-30 (multisort): every level — the heading's sort, then each
    // "then by" — compares with the same rules a one-column sort always used.
    var _levels = _collSortLevels().map(function (l) {
      var num = (l.col === 'num' || l.col === 'worth' || l.col === 'added');   // v0.9.719
      // v0.9.1547: a money column sorts by value, not by the text of the value.
      _COLL_EXTRA_COLS.forEach(function (xc) { if (xc.col === l.col && xc.money) num = true; });
      return { col: l.col, dir: l.dir === 'desc' ? -1 : 1, numeric: num, blankLast: !num };
    });
    var _dir = _levels[0].dir;
    var _keyed = _list.map(function(it) {
      var pd = _browseRowPd(it, _rrPdForRow(it)) || {};   // copysort: exactly the record the row DRAWS (same resolver as its cells)
      var _ow = rrOwnWords(it, pd), _rt = [_ow.roadName, it.itemType].filter(Boolean).join(' \u00b7 ') || _ow.description || '';
      var _w = parseFloat(pd.userEstWorth);
      // v0.9.719: date-added key — save timestamp beats purchase date.
      // v0.9.1194: through rrDateTs, the ONE comparison-grade date reader —
      // raw Date.parse read Sheets serials as year-46000 timestamps, so sheet
      // rows, session rows and blanks sorted into three bands that could
      // never interleave (Brad's 7/30s on page 1 AND page 3). The `pd.row`
      // fallback is GONE: a sheet row number is not a time, and a tiebreak
      // that changes the unit of the sort key is not a tiebreak — undated
      // rows now form one honest bucket (itemNum tiebreak orders within it).
      // v0.9.1204: SAME precedence as the Date Added cell renders
      // (dateAdded → datePurchased → _savedAt). They disagreed: the key put
      // _savedAt second, so a row with no dateAdded, a datePurchased, and an
      // earlier save stamp DISPLAYED one date and SORTED by another — Brad's
      // lone 07-29 sitting under the 07-28 block. One precedence, both places.
      var _addTs = (typeof rrAddedTs === 'function') ? rrAddedTs(pd) : (rrDateTs(pd.dateAdded) || rrDateTs(pd.datePurchased) || pd._savedAt || 0);   // v0.9.1391: one precedence, shared with every date cell
      var _row = {
        it: it,
        mfr: (typeof _manufacturerOfItem === 'function' ? (_manufacturerOfItem(it) || '') : ''),
        num: parseInt(String(_displayItemNum(it)).replace(/[^0-9]/g, '')) || 0,
        numKey: rrCatalogNumberKey(_displayItemNum(it)),
        var: (it.variation || ''),
        type: (typeof getTypeBucketLabel === 'function' ? (getTypeBucketLabel(it) || '') : (it.itemType || '')),
        desc: _rt,
        added: isFinite(_addTs) ? _addTs : 0,
        worth: isFinite(_w) ? _w : -1,
        inv: parseInt(pd.inventoryId, 10) || 0   // copysort: the last tiebreak — the copy's own ID, never a position
      };
      // v0.9.1547 (Brad): "all headers need to be sortable, including the
      // ones that got imported." Every column the user can add is a plain
      // value on their own row, so each one gets a key here. Money columns
      // sort as numbers; blanks sort LAST in both directions, because an
      // empty cell is not "before A" — it is an absence, and burying the
      // absences under the answers is what anyone sorting a column wants.
      // v0.9.2027: a column with a worked-out value (xc.value — the master carton) sorts by what it shows.
      _COLL_EXTRA_COLS.forEach(function (xc) {
        var raw = xc.value ? String(xc.value(pd) || '').trim() : (pd && pd[xc.pdKey] != null ? String(pd[xc.pdKey]).trim() : '');
        if (xc.money) {
          var n = parseFloat(raw.replace(/[^0-9.\-]/g, ''));
          _row[xc.col] = isFinite(n) ? n : -1;
        } else {
          _row[xc.col] = raw;
        }
      });
      return _row;
    });
    _keyed.sort(function(a, b) {
      for (var li = 0; li < _levels.length; li++) {
        var L = _levels[li], _col = L.col, r;
        // v0.9.1547: blanks go to the bottom either way. Sorting by Location
        // to see where things are, and getting 1,300 empty rows first, is not
        // an answer to the question that was asked. (2026-11-30: at every level.)
        if (L.blankLast) {
          var ea = !String(a[_col] || '').trim(), eb = !String(b[_col] || '').trim();
          if (ea !== eb) return ea ? 1 : -1;
          if (ea && eb) continue;
        }
        if (_col === 'num') { r = rrCompareCatalogKeys(a.numKey, b.numKey); }   // v0.9.1902: the one number order
        else if (L.numeric) { r = a[_col] - b[_col]; }
        else { r = String(a[_col]).localeCompare(String(b[_col]), undefined, { numeric: true, sensitivity: 'base' }); }
        if (r) return r * L.dir;
      }
      // the tiebreaks, as before: item number, then the copy's own ID (copysort)
      var t = (a.it.itemNum || '').localeCompare(b.it.itemNum || '', undefined, { numeric: true });
      if (t === 0) t = a.inv - b.inv;
      return t * _dir;
    });
    return _keyed.map(function(x) { return x.it; });
  }
  var _collColSortOn = !!(state.filters.owned && state._collSort && state._collSort.col);   // copysort: runs after _expandCopies
  // v0.9.1901: the Master Catalog is ALWAYS in catalog-number order
  // (rrCompareCatalogKeys, app.js — the one order). Before, only Era All +
  // Maker Any sorted, so picking a maker showed rows in tab-load order
  // (Brad: 1008 on page 1, 004 and 4 pages later). Several makers showing
  // (All + Any) still group Lionel -> MTH -> Atlas first, as before.
  // Pre-War and Postwar mix by number ([stated] Brad 2026-10-08). Keys are
  // worked out once per row; equal numbers keep their loaded order.
  if (!state.filters.owned) {
    var _byMaker = (_currentEra === 'all' && _stp3b && _stp3b.manufacturer === 'any');
    var _MFR_ORDER = { lionel: 1, mth: 2, atlas: 3 };
    var _mfrOf = function(it) {
      var m = (typeof _manufacturerOfItem === 'function') ? _manufacturerOfItem(it) : '';
      if (!m && it && it._tab) {
        var t = String(it._tab).toLowerCase();
        if (t.indexOf('lionel') === 0) m = 'lionel';
        else if (t.indexOf('atlas') === 0) m = 'atlas';
        else if (t.indexOf('mth') === 0) m = 'mth';
      }
      return (m || '').toLowerCase();
    };
    var _ck = state.filteredData.map(function (it, i) {
      return { it: it, i: i, k: rrCatalogNumberKey(it && it.itemNum), o: _byMaker ? (_MFR_ORDER[_mfrOf(it)] || 99) : 0 };
    });
    _ck.sort(function (a, b) { return (a.o - b.o) || rrCompareCatalogKeys(a.k, b.k) || (a.i - b.i); });
    state.filteredData = _ck.map(function (x) { return x.it; });
    // v0.9.1916 (Brad): a clicked header sorts the WHOLE filtered list (not one
    // page) by what that column shows; blanks last; ties keep catalog order.
    var _bs = state._browseSort;
    var _bsKind = _bs ? _browseSortKind(_bs.col) : '';
    if (_bs && _bsKind) {
      var _pdOf = function (it) { return _browseRowPd(it, _rrPdForRow(it)); };   // the same resolver the rows use
      state.filteredData = rrSortList(state.filteredData, function (it) { return rrSortKey(_bsKind, _browseSortValue(it, _bs.col, _pdOf)); }, _bsKind, _bs.dir);
    }
  }
  // v0.9.1668 (Brad: "9723 gave me 19723 first"): when searching, rank
  // EXACT item-number matches first, then numbers that START with the
  // query, then everything else — a stable partition on top of whatever
  // sort ran above, so ties keep their order.
  // copysort: a named step — it runs here and again after the My Collection
  // column sort (which now runs on the copy rows, after _expandCopies).
  function _rrSearchRankPartition() {
    var q = String(state.filters.search || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!q || !Array.isArray(state.filteredData) || state.filteredData.length < 2) return;
    if (!state.filters.owned && state._browseSort && state._browseSort.col) return;   // v0.9.1916: the clicked header's order wins
    var rank = function (r) {
      var n = String(r && r.itemNum || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!n) return 3;
      if (n === q) return 0;
      if (n.indexOf(q) === 0) return 1;
      if (n.indexOf(q) >= 0) return 2;
      return 3;
    };
    var keyed = state.filteredData.map(function (r, i) { return { r: r, k: rank(r), i: i }; });
    keyed.sort(function (a, b) { return a.k - b.k || a.i - b.i; });
    state.filteredData = keyed.map(function (x) { return x.r; });
  }
  _rrSearchRankPartition();
  // Option A (Session 154): in My Collection, show one row per owned COPY.
  // A master item owned multiple times collapses to one row because
  // renderBrowse iterates masterData once. Expand each such item so every
  // copy (each inventory ID) gets its own row, carrying its specific pd so
  // condition / photos / For-Sale status / row actions are per-copy.
  function _expandCopies(_list) {
    if (!state.filters.owned) return _list;
    var _expandedFD = [];
    // v0.9.1326 (MEASURED): one pass builds the copy buckets (923 ms of a
    // 2,000-item render used to go into re-scanning personalData per row).
    // v0.9.1202 (Brad's three 3545s): a copy with a STORED master key belongs
    // to exactly the catalog row that key names; un-keyed copies match by
    // variation text (v0.9.1204: one comparison rule). Both now live in
    // _copiesOfRow, shared with the row test (v0.9.1820).
    var _perCopy = _copyFiltersOn();
    _list.forEach(function(it) {
      if (it._personalOnly) { _expandedFD.push(it); return; }
      var _copiesFD = _copiesOfRow(it);
      // 2026-11-26 (menardscars): a row found by a copy's painted number draws
      // only the copies carrying it — one left is NAMED (_copyPd), like below.
      if (_carRows.has(it) && _copiesFD.length > 1) {
        var _carCps = _copiesFD.filter(function (cp) { return _carNumHit(cp, _carQ) && (!_perCopy || _copyPasses(cp)); });
        if (_carCps.length) _copiesFD = _carCps;
        if (_copiesFD.length === 1) {
          var _cc1 = Object.assign({}, it); _cc1._copyPd = _copiesFD[0]; _cc1._origItem = it;
          _expandedFD.push(_cc1); return;
        }
      }
      // ownwords: a search that only SOME copies' own words answer draws those copies
      if (search && _copiesFD.length > 1 && _copiesFD.some(function (cp) { return Object.keys(rrOwnMarks(cp)).length; })) {
        var _ownCps = _copiesFD.filter(function (cp) { return _ownCopyFound(it, cp); });
        if (_ownCps.length) {
          if (_perCopy) { _ownCps = _ownCps.filter(_copyPasses); if (!_ownCps.length) return; }
          _copiesFD = _ownCps;
        }
        if (_copiesFD.length === 1) {
          var _oc1 = Object.assign({}, it); _oc1._copyPd = _copiesFD[0]; _oc1._origItem = it;
          _expandedFD.push(_oc1); return;
        }
      }
      if (_copiesFD.length <= 1) { _expandedFD.push(it); return; }
      // v0.9.1820: with a per-copy filter on, only the copies that pass are
      // drawn — and when one is left it is NAMED (_copyPd), so the row shows
      // THAT copy rather than whichever findPD would hand back.
      if (_perCopy) { _copiesFD = _copiesFD.filter(_copyPasses); if (!_copiesFD.length) return; }
      _copiesFD.sort(function(a, b) { return (parseInt(a.inventoryId) || 0) - (parseInt(b.inventoryId) || 0); });
      _copiesFD.forEach(function(cp) {
        var _clone = Object.assign({}, it);
        _clone._copyPd = cp;
        _clone._origItem = it;
        _expandedFD.push(_clone);
      });
    });
    return _expandedFD;
  }
  state.filteredData = _expandCopies(state.filteredData);
  // copysort (2026-11-28): the clicked column orders every COPY by its own value;
  // then the search-rank partition again, so exact number matches still lead.
  if (_collColSortOn) {
    state.filteredData = _collColumnSort(state.filteredData);
    _rrSearchRankPartition();
  }
  // v0.9.1121 (Brad: "I thought we kept grouped items on 1 row") — whole
  // SETS fold into one expandable row in My Collection. Only SET-… groups
  // fold: engine+tender pairs are already one sheet row, and GRP-… groups
  // keep their existing companion handling. Display-only — the sheet keeps
  // one row per piece. Folding skips search and column-sort views so
  // members stay findable and sortable.
  function _foldSets(_list) {
    if (!_grpFoldActive()) return _list;   // v0.9.2037: the ONE fold rule (it was a second copy of it)
    var _openFolds = window._rrOpenSetFolds = window._rrOpenSetFolds || {};
    var _foldedFD = [], _foldByGid = {};
    _list.forEach(function (it) {
      var _fp = it._setFold ? null : _rrPdForRow(it);
      // v0.9.1569 (audit step 4 safety net): the companion fold catches
      // suffix-shaped members (D/T/C, tenders); this catches any OTHER
      // member of a GRP- group, so a group can never draw two rows. The
      // lead's row stays exactly as it is — only the stray member folds.
      // Display-only: every dropped row is still in every count.
      if (_fp && _fp.groupId && /^GRP-/i.test(String(_fp.groupId)) && typeof _grpFoldInfo === 'function') {
        var _gnet = _grpFoldInfo(_fp);
        if (_gnet && _gnet.lead !== _fp) return;   // a non-lead member: folds under its lead
      }
      var _gid = (_fp && _fp.groupId && /^SET-/i.test(String(_fp.groupId))) ? String(_fp.groupId) : '';
      if (!_gid) { _foldedFD.push(it); return; }
      var _f = _foldByGid[_gid];
      if (!_f) {
        var _ms = null;
        try { _ms = Object.values(state.mySetsData || {}).find(function (s) { return s && s.groupId === _gid; }) || null; } catch (eMs) {}
        _f = { _setFold: true, groupId: _gid, set: _ms, members: [],
               itemNum: (_ms && _ms.setNum) || (_gid.split('-')[1] || ''), variation: '' };
        _foldByGid[_gid] = _f;
        _foldedFD.push(_f);
      }
      _f.members.push(it);
      if (_openFolds[_gid]) _foldedFD.push(it);   // expanded: members render beneath the set row
    });
    return _foldedFD;
  }
  state.filteredData = _foldSets(state.filteredData);
  // keepplace (2026-11-29, PLAN_2026-11-29_KEEP_MY_PLACE.md): where a COPY sits in this list, by its
  // inventory ID — asked only when the person comes back from an item page (app-collection.js
  // rrReturnToRow picks the page from it). Lazy: nothing runs until asked. The record each row is
  // drawn from (_browseRowPd(it, _rrPdForRow(it))) — never a position remembered from before.
  window._rrCollPosOfInv = owned ? (function (_fd) {
    return function (inv) {
      inv = String(inv || '');
      if (!inv) return -1;
      for (var _i = 0; _i < _fd.length; _i++) {
        var _it = _fd[_i];
        if (!_it || _it._setFold) continue;
        var _p = _browseRowPd(_it, _rrPdForRow(_it));
        if (_p && String(_p.inventoryId || '') === inv) return _i;
      }
      return -1;
    };
  })(state.filteredData) : null;
  const total = state.filteredData.length;
  const pages = Math.ceil(total / state.pageSize);
  // v0.9.1231: nothing pulled the reader back when the list SHRANK beneath
  // him - sell four items off page 4 of a four-page list and you were left
  // looking at an empty table with no page marked. Restoring a saved page
  // makes that far easier to reach, so the guard belongs here, at the one
  // place the page count is known, rather than at each caller.
  if (state.currentPage > pages) state.currentPage = pages > 0 ? pages : 1;
  const start = (state.currentPage - 1) * state.pageSize;
  let pageData = state.filteredData.slice(start, start + state.pageSize);
  let _collSamples = false;   // v0.9.1871: the rows drawn below are the tour's samples
  // v0.9.1871 — the tour's sample rows (config.js rrSampleRows): My Collection
  // only, an EMPTY collection only (nothing owned, no paper or catalogs either),
  // and only here, at the drawing step — never into state.filteredData, the title
  // count or anything else the page keeps. Drawn by the row code below.
  if (owned && typeof rrSampleRows === 'function'
      && !Object.values(state.personalData || {}).some(function (p) { return p && p.owned; })
      && !Object.keys(state.isData || {}).length
      && !Object.keys(state.ephemeraData || {}).some(function (k) { return Object.keys((state.ephemeraData || {})[k] || {}).length > 0; })) {
    const _cSmp = rrSampleRows('collection', 0);
    if (_cSmp.length) { pageData = _cSmp; _collSamples = true; }
  }

  // Ephemera items — shown when owned filter is on OR search has text OR type filter matches an ephemera category
  const _ephemeraRows = [];
  // v0.9.1843: names and marks from the ONE definition (config.js); the
  // colours stay here (the colour ratchet, v0.9.1154).
  const _ephLabels = {}, _ephEmojis = {}, _ephTypeMap = {};
  EPHEMERA_TABS.forEach(function (t) { _ephLabels[t.id] = t.single; _ephEmojis[t.id] = t.emoji; _ephTypeMap[t.single] = t.id; });
  const _ephColors = { catalogs:'#e67e22', paper:'#3498db', mockups:'#9b59b6', other:'#2ecc71' };
  const sq = (state.filters.search||'').toLowerCase();
  const tf = (state.filters.type||'').toLowerCase();
  // Show ephemera if: owned view, searching, or type filter is an ephemera category
  const _showEph = state.filters.owned || sq || Object.keys(_ephTypeMap).some(k => k.toLowerCase() === tf);
  // Instruction Sheets in browse
  // Map IS entries to their state.isData keys so we can attach action
  // buttons (For Sale / Sold / Upgrade / Remove) via _collectionActionsHTML.
  const _isKeyByEntry = new Map();
  Object.keys(state.isData || {}).forEach(function(k) { _isKeyByEntry.set(state.isData[k], k); });
  if (_showEph || tf === 'instruction sheet') {
    // v0.9.1878: the ONE answer to "which instruction sheets are drawn" —
    // _rrIsRowsShown — shared with the picker's count request, so the number
    // beside an option includes the sheets the combined view draws under it.
    // (The old exemption that showed every sheet under the "Catalogs (all)"
    // option is gone: a sheet is not a catalog.)
    const isFiltered = _isRowsNow(tf, _collSec);
    if (isFiltered.length) {
      _ephemeraRows.push({ _divider: true, secKey: 'is', label: _RR_IS_CHIP.label, color: _RR_IS_CHIP.color });
      isFiltered.sort((a,b)=>(a.linkedItem||'').localeCompare(b.linkedItem||'')).forEach(it => {
        _ephemeraRows.push({ _is: true, item: it, label:'Instruction Sheet', emoji:'📋', color: _RR_IS_CHIP.color });
      });
    }
  }
  if (_showEph) {
    Object.entries(state.ephemeraData || {}).forEach(([tabId, bucket]) => {
      const items = Object.values(bucket);
      if (!items.length) return;
      const label = _ephLabels[tabId] || ((state.userDefinedTabs||[]).find(t=>t.id===tabId)||{}).label || tabId;
      const emoji = _ephEmojis[tabId] || '⭐';
      const color = _ephColors[tabId] || '#f39c12';
      // Type filter: if a specific ephemera type is selected, only show that bucket
      if (tf && Object.keys(_ephTypeMap).some(k=>k.toLowerCase()===tf) && label.toLowerCase() !== tf) return;
      // Also filter by catType if type filter matches a subtype like "Advance", "Consumer"
      const filtered = items.filter(it => {
        // Search filter across all fields
        if (sq && !`${it.title||''} ${it.year||''} ${it.notes||''} ${it.catType||''} ${label}`.toLowerCase().includes(sq)) return false;
        // Type dropdown filter — match label (Catalog) or catType (Advance/Consumer/Dealer)
        if (tf) {
          const matchesLabel = label.toLowerCase().includes(tf);
          const matchesCatType = (it.catType||'').toLowerCase().includes(tf);
          if (!matchesLabel && !matchesCatType) return false;
        }
        return true;
      });
      if (!filtered.length) return;
      _ephemeraRows.push({ _divider: true, secKey: tabId, label: emoji + ' ' + label + 's', color });
      filtered.sort((a,b)=>(b.row||0)-(a.row||0)).forEach(it => {
        _ephemeraRows.push({ _eph: true, tabId, item: it, label, emoji, color });
      });
    });
  }
  // v0.9.985/986 (Brad): the Show chips filter the list to one section.
  // _collSec was computed up top (before the main filter) so train-store rows
  // could be routed by type; here the ephemera rows get the same treatment.
  // Chip list is captured BEFORE filtering so every section stays clickable —
  // plus synthetic Paper/Catalogs chips when only TYPED train-store rows exist
  // (e.g. the Pittman "Paper" item with no ephemera paper bucket).
  const _collAllSections = _ephemeraRows
    .filter(function(r) { return r._divider; })
    .map(function(r) { return { key: r.secKey, label: r.label, color: r.color }; });
  if (state.filters.owned) {
    // v0.9.990 (Phase 3): with the old buckets retired, TYPED rows in the one
    // inventory are what create the section chips. One pass over the owned
    // collection finds which sections exist.
    try {
      // v0.9.1843: chip words from the ONE definition (config.js); colours stay here.
      const _chipColors = { catalogs: '#e67e22', paper: '#3498db', mockups: '#9b59b6', other: '#2ecc71' };
      const _chipMeta = {};
      EPHEMERA_TABS.forEach(function (t) { _chipMeta[t.id] = { label: t.emoji + ' ' + t.label, color: _chipColors[t.id] }; });
      const _typedSecs = {};
      Object.values(state.personalData || {}).forEach(function(p) {
        if (!p || !p.owned) return;
        const t = String(p.itemType || '').toLowerCase();
        Object.keys(_SEC_TYPES).forEach(function(k) { if (_SEC_TYPES[k].indexOf(t) >= 0) _typedSecs[k] = true; });
      });
      Object.keys(_chipMeta).forEach(function(k) {
        if (_typedSecs[k] && !_collAllSections.some(function(s) { return s.key === k; })) {
          _collAllSections.push({ key: k, label: _chipMeta[k].label, color: _chipMeta[k].color });
        }
      });
      // v0.9.1878: the Instruction Sheets chip comes from the sheets EXISTING,
      // not from their rows being drawn — the sheets are not drawn under
      // Trains (or under a chip), and the chip has to stay clickable from there.
      if (Object.keys(state.isData || {}).length && !_collAllSections.some(function(s) { return s.key === 'is'; })) {
        _collAllSections.push({ key: 'is', label: _RR_IS_CHIP.label, color: _RR_IS_CHIP.color });
      }
      // v0.9.2005: the Service Manual pages the collector ticked — their own
      // list (service-manual.js), opened by the chip. The count is asked once
      // per session; the chip appears when the answer is "at least one".
      if (typeof RR_SERVICE_MANUAL !== 'undefined' && typeof rrSmOwnedCount === 'function') {
        if (rrSmOwnedCount() > 0) _collAllSections.push({ key: RR_SERVICE_MANUAL.BROWSE_TAB, label: RR_SERVICE_MANUAL.CHIP.label, color: RR_SERVICE_MANUAL.CHIP.color });
        else if (typeof rrSmWarmOwned === 'function') rrSmWarmOwned(function () {
          if (state.filters && state.filters.owned && state._browseTab === 'items' && typeof renderBrowse === 'function') renderBrowse();
        });
      }
    } catch (eChip) {}
  }
  if (state.filters.group) {
    // v0.9.2037: under a dashboard card's group chip the rows are the owned
    // items the card counted — catalogs, paper tabs and instruction sheets
    // live outside that count, so none are drawn beneath the list.
    _ephemeraRows.length = 0;
  } else if (_collSec === 'trains') {
    _ephemeraRows.length = 0;
  } else if (_collSecFiltered) {
    const _secKeep = _ephemeraRows.filter(function(r) {
      if (r._divider) return r.secKey === _collSec;
      if (r._is) return _collSec === 'is';
      if (r._eph) return r.tabId === _collSec;
      return false;
    });
    _ephemeraRows.length = 0;
    Array.prototype.push.apply(_ephemeraRows, _secKeep);
  }
  // v0.9.1878: instruction sheets count in the combined view too — they were
  // drawn under All (and on the phone) but left out of "N items", so a Type
  // pick of Instruction Sheets said "1" and the line read "0 items".
  const ephTotal = _ephemeraRows.filter(r=>r._eph || r._is).length;
  const _secRowCount = _ephemeraRows.filter(r=>r._eph || r._is).length;   // v0.9.985: incl. instruction sheets
  const displayTotal = _collSecFiltered ? total + _secRowCount : total + ephTotal;
  document.getElementById('result-count').textContent = `${displayTotal.toLocaleString()} items`;
  // S151: append all-mode loading indicator if background refresh is running.
  if (typeof _renderAllLoadingIndicator === 'function') _renderAllLoadingIndicator();
  // Page-info text — handle the zero-main-items case so we don't say
  // "Showing 1-0 of 0 trains" when only ephemera/IS rows exist.
  let _pageInfo;
  if (_collSecFiltered) {
    // v0.9.986: single-section view — typed train-store rows + section rows.
    _pageInfo = total > 0
      ? `Showing ${start+1}–${Math.min(start+state.pageSize, total)} of ${total.toLocaleString()} item${total !== 1 ? 's' : ''}${_secRowCount ? ' + ' + _secRowCount + ' more' : ''}`
      : `Showing ${_secRowCount} item${_secRowCount !== 1 ? 's' : ''}`;
  } else if (total === 0 && ephTotal > 0) {
    _pageInfo = `Showing ${ephTotal} other item${ephTotal !== 1 ? 's' : ''}`;
  } else if (total === 0) {
    _pageInfo = 'No items';
  } else {
    _pageInfo = `Showing ${start+1}–${Math.min(start+state.pageSize, total)} of ${total.toLocaleString()} train${total !== 1 ? 's' : ''}${ephTotal ? ' + ' + ephTotal + ' other' : ''}`;
  }
  // v0.9.1871: under the tour's sample rows the footer says nothing — "No items"
  // beneath three rows reads as the page contradicting itself. The counts above
  // stay the collector's own (0) — the rows are tagged SAMPLE.
  document.getElementById('page-info').textContent = _collSamples ? '' : _pageInfo;

  // Rows
  const tbody = document.getElementById('browse-tbody');
  const isMobile = rrIsPhone();
  _collSortLineRender(isMobile);   // 2026-11-30 (multisort): the "Sorted by" line (drawn at the top of the draw too)
  const cardsEl = document.getElementById('browse-cards');
  const tableEl = document.querySelector('.item-table');
  let _ephRowsHtml = '';
  if (_ephemeraRows.length) {
    _ephRowsHtml = _ephemeraRows.map((r, _ri) => {
      if (r._divider) return `<tr id="ephsec-${_ri}"><td colspan="${_collColSpan()}" style="padding:0.5rem 0.75rem;background:var(--surface2);font-size:0.72rem;font-weight:600;letter-spacing:0.1em;color:${r.color};text-transform:uppercase;border-top:2px solid ${r.color}33">${r.label}</td></tr>`;
      const it = r.item;
      const cond = it.condition ? parseInt(it.condition) : null;
      const condClass = cond >= 9 ? 'cond-9' : cond >= 7 ? 'cond-7' : cond >= 5 ? 'cond-5' : cond ? 'cond-low' : '';
      if (r._is) {
        if (state.filters.owned) {
          // Use the real state.isData key (inventoryId when present, else row #)
          // — passing it.row directly silently failed when key was an inventoryId.
          const _isKey = it._key || _isKeyByEntry.get(it) || it.row;
          const _isKeyArg = "'" + String(_isKey).replace(/'/g, "\\'") + "'";
          const _isActions = (typeof _collectionActionsHTML === 'function' && _isKey)
            ? _collectionActionsHTML('is', _isKey, it) : '';
          // v0.9.985 (Brad): 9 columns to match the My Collection header —
          // (MFR | ITEM# | VAR | TYPE | PHOTO | DESCRIPTION | EST.WORTH | DATE | ACTIONS).
          // The PHOTO column was added to the header in v0.9.909 but these rows
          // were never updated, so everything from PHOTO on sat one column left.
          const _cSymIS = (typeof _currencySymbol === 'function') ? _currencySymbol() : '$';
          const _isWorthN = it.estValue ? parseFloat(it.estValue) : NaN;
          return `<tr onclick="openISDetail(${_isKeyArg})" style="cursor:pointer">
            ${_collGutterSpacerTd()}
            <td style="text-align:center;font-size:1.05rem" title="Instruction Sheet">📋</td>
            <td><span style="font-family:var(--font-mono);font-size:0.85rem;color:var(--t-sea);font-weight:600">${rrEsc(it.sheetNum)}</span></td>
            <td style="text-align:center"><span class="text-dim">—</span></td>
            <td><span class="tag" style="border-color:#16a085;color:var(--t-sea);background:#16a08518">Instr. Sheet</span></td>
            <td style="width:52px"></td>
            <td><span style="color:var(--text-mid);font-size:0.85rem">For #${rrEsc(it.linkedItem || '—')}</span></td>
            <td style="font-size:0.82rem;color:var(--gold);white-space:nowrap;text-align:center">${isFinite(_isWorthN) ? _cSymIS + _isWorthN.toLocaleString() : '<span style="color:var(--text-dim)">—</span>'}</td>
            <td style="font-size:0.76rem;color:var(--text-dim);white-space:nowrap;text-align:center">${it.dateAcquired ? ((typeof _formatDate === 'function') ? _formatDate(it.dateAcquired) : it.dateAcquired) : '—'}</td>
            <td class="coll-actions-cell" data-col="actions" onclick="event.stopPropagation()" style="text-align:right;white-space:nowrap">${_isActions}</td>
          </tr>`;
        }
        // v0.9.1251 (finding 14): the master-catalog branch passed the raw
        // row, so clicking an instruction sheet that has an Inventory ID did
        // nothing at all. Use the key the record is stored under.
        const _isKeyM = "'" + String(it._key || _isKeyByEntry.get(it) || it.row).replace(/'/g, "\\'") + "'";
        return `<tr onclick="openISDetail(${_isKeyM})" style="cursor:pointer">
            ${_collGutterSpacerTd()}
          <td><span style="font-family:var(--font-mono);font-size:0.85rem;color:var(--t-sea);font-weight:600">${rrEsc(it.sheetNum)}</span></td>
          <td><span class="tag" style="border-color:#16a085;color:var(--t-sea);background:#16a08518">Instr. Sheet</span></td>
          <td>For item #${rrEsc(it.linkedItem || '—')}</td>
          <td>${rrEsc(it.year || '—')}</td>
          <td></td><td></td>
          <td><span class="owned-badge badge-owned">✓ Owned</span></td>
          <td>${cond ? `<span class="condition-pip ${condClass}"></span>${cond}` : '<span class="text-dim">—</span>'}</td>
          <td class="market-val">—</td>
        </tr>`;
      }
      const val = it.estValue ? _currencySymbol() + parseFloat(it.estValue).toLocaleString() : '—';
      const _itmId = it.itemNum ? `<span style="font-family:var(--font-mono);font-size:0.78rem;color:${r.color};opacity:0.75;font-style:italic">${it.itemNum}</span>` : r.emoji;
      const _ephActions = state.filters.owned ? `
        <div style="display:flex;gap:0.35rem;margin-top:0.5rem;flex-wrap:wrap">
          <button onclick="event.stopPropagation();ephemeraForSale('${r.tabId}',${it.row})" style="flex:1;min-width:0;padding:0.35rem 0.3rem;border-radius:7px;font-size:0.72rem;cursor:pointer;border:1.5px solid #e67e22;background:var(--bg-card);background:color-mix(in srgb, rgb(230,126,34) 12%, var(--bg-card));color:var(--t-orange);font-family:var(--font-body);font-weight:600">🏷️ For Sale</button>
          <button onclick="event.stopPropagation();ephemeraSold('${r.tabId}',${it.row})" style="flex:1;min-width:0;padding:0.35rem 0.3rem;border-radius:7px;font-size:0.72rem;cursor:pointer;border:1.5px solid #2ecc71;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 12%, var(--bg-card));color:var(--t-green);font-family:var(--font-body);font-weight:600">💰 Sold</button>
          <button onclick="event.stopPropagation();ephemeraDelete('${r.tabId}',${it.row})" style="flex:0 0 auto;padding:0.35rem 0.5rem;border-radius:7px;font-size:0.72rem;cursor:pointer;border:1.5px solid var(--border);background:var(--surface2);color:var(--t-accent);font-family:var(--font-body)">Remove</button>
        </div>` : '';

      // ── My Collection view: 9 columns to match the header (v0.9.985:
      //    thumbnail moved to its own PHOTO column, same as train rows) ──
      // v0.9.813 (Brad): real maker badge (these buckets are Lionel paper),
      // item # stays in the ITEM # column, TITLE moves to the wide
      // DESCRIPTION column (was cramped), actions trimmed to the same three
      // buttons as train rows so nothing scrolls off screen. Tap the 📷 by
      // the item # to open the photo folder (same as train rows).
      if (state.filters.owned) {
        const _photoLink = it.photoLink || '';
        const _thumbId = 'eph-thumb-' + r.tabId + '-' + it.row;
        const _ephTypeLabel = it.paperType || r.label;
        const _ephSub = [it.year, it.notes || it.description].filter(Boolean).join(' — ');
        const _cSymE = (typeof _currencySymbol === 'function') ? _currencySymbol() : '$';
        const _ephWorthN = it.estValue ? parseFloat(it.estValue) : NaN;
        const _ephWorth = isFinite(_ephWorthN) ? _cSymE + _ephWorthN.toLocaleString() : '<span style="color:var(--text-dim)">—</span>';
        // v0.9.1391 (Brad: "shows in the my collection, but not the recent
        // additions") — this read dateAcquired and NOTHING else, so every
        // paper item saved by the wizard, which stamps dateAdded, printed
        // "—". Measured in his browser: _formatDate was called ZERO times
        // across 19 paper rows. Same precedence as every other date cell.
        const _ephD = (typeof rrBestDate === 'function') ? rrBestDate(it) : (it.dateAcquired || '');
        const _ephDate = _ephD ? ((typeof _formatDate === 'function') ? _formatDate(_ephD) : _ephD) : '—';
        const _ephBtn = 'padding:0.2rem 0.45rem;border-radius:5px;font-size:0.7rem;cursor:pointer;font-family:var(--font-body);font-weight:600;margin-right:0.2rem';
        // v0.9.814 (Brad): only show a maker badge when the user actually
        // entered one — no Lionel default, blank otherwise.
        const _ephMfrCell = (it.manufacturer && typeof _mfrBadge === 'function')
          ? _mfrBadge({ manufacturer: it.manufacturer })
          : '<td></td>';
        return `<tr onclick="openEphemeraDetail('${r.tabId}',${it.row})" style="cursor:pointer">
            ${_collGutterSpacerTd()}
          ${_ephMfrCell}
          <td style="max-width:170px">
            <span style="min-width:0">
              <span class="item-num" style="display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom" title="${rrEsc(it.itemNum || '')}">${rrEsc((r.tabId === 'catalogs' && typeof _catalogDisplayLabel === 'function') ? _catalogDisplayLabel(it.year, it.catType, it.itemNum) : (it.itemNum || '—'))}</span>
              ${_photoLink ? `<span role="button" data-rr-hascam="eph-${rrEsc(r.tabId)}-${it.row}" onclick="event.stopPropagation();openPhotoFolder('${_rrAttrArg(it.itemNum||'')}',this.getAttribute('data-cam-link')||'${_rrAttrArg(_photoLink)}')" style="font-size:0.85rem;cursor:pointer;display:none" title="Open photo folder">📷</span>` : ''}
            </span>
          </td>
          <td style="text-align:center"><span class="text-dim">—</span></td>
          <td><span class="tag" style="border-color:${r.color};color:${r.color};background:${r.color}18">${rrEsc(_ephTypeLabel)}</span></td>
          <td style="width:52px;text-align:center;padding:2px 4px">${_photoLink ? `<span id="${_thumbId}" style="display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:5px;background:var(--surface2);overflow:hidden;color:var(--text-dim);vertical-align:middle"></span>` : ''}</td>
          <td style="font-size:0.85rem">
            <div style="color:var(--text);font-weight:600;line-height:1.3">${rrEsc(it.title || '—')}</div>
            ${_ephSub ? `<div style="color:var(--text-dim);font-size:0.78rem;margin-top:1px">${rrEsc(_ephSub)}</div>` : ''}
          </td>
          <td style="font-size:0.82rem;color:var(--gold);white-space:nowrap;text-align:center">${_ephWorth}</td>
          <td style="font-size:0.76rem;color:var(--text-dim);white-space:nowrap;width:80px;text-align:center">${_ephDate}</td>
          <td class="coll-actions-cell" data-col="actions" onclick="event.stopPropagation()" style="text-align:right;white-space:nowrap">
            <button onclick="ephemeraForSale('${r.tabId}',${it.row})" style="${_ephBtn};border:1px solid #e67e22;background:var(--bg-card);background:color-mix(in srgb, rgb(230,126,34) 10%, var(--bg-card));color:var(--t-orange)">For Sale</button>
            <button onclick="ephemeraSold('${r.tabId}',${it.row})" style="${_ephBtn};border:1px solid #2ecc71;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 10%, var(--bg-card));color:var(--t-green)">Sold</button>
            <button onclick="ephemeraDelete('${r.tabId}',${it.row})" style="${_ephBtn};margin-right:0;border:1px solid var(--border);background:var(--surface2);color:var(--t-red)">Remove</button>
          </td>
        </tr>`;
      }

      // ── Master browse view: 9-column layout ───────────────────
      const _ephTypeBadge = it.paperType || r.label;
      return `<tr onclick="openEphemeraDetail('${r.tabId}',${it.row})" style="cursor:pointer">
            ${_collGutterSpacerTd()}
        <td>
          <div style="font-size:0.88rem;color:var(--text);font-weight:600">${rrEsc(it.title || it.itemNum || '—')}</div>
          <div style="font-family:var(--font-mono);font-size:0.7rem;color:${r.color};opacity:0.8;margin-top:1px">${rrEsc(it.itemNum || '')}</div>
        </td>
        <td><span class="tag" style="border-color:${r.color};color:${r.color};background:${r.color}18">${rrEsc(_ephTypeBadge)}</span></td>
        <td>${rrEsc(it.description || '—')}</td>
        <td>${rrEsc(it.year || '—')}</td>
        <td style="color:var(--text-dim);font-size:0.8rem">${rrEsc(it.itemNumRef || '—')}</td>
        <td>${rrEsc(it.year || '—')}</td>
        <td><span class="owned-badge badge-owned">✓ Owned</span></td>
        <td class="market-val">${val}${_ephActions}</td>
      </tr>`;
    }).join('');
  }

  if (isMobile) {
    if (tableEl) tableEl.style.display = 'none';
    if (cardsEl) cardsEl.style.display = 'flex';
    try { if (typeof _rrFilterBtnSync === 'function') _rrFilterBtnSync(); } catch (e) {}   // v0.9.1025
  } else {
    if (tableEl) tableEl.style.display = '';
    if (cardsEl) cardsEl.style.display = 'none';
  }

  // ── My Collection: show piece-count in the title, hide the old legend line ──
  if (state.filters.owned) {
    var _le = document.getElementById('coll-icon-legend');
    // v0.9.1122: surface set entries that were left partway, whichever way the
    // user exited — the mid-entry cancel dialog only catches the Cancel button.
    var _aband = (typeof _rrAbandonedSetGroups === 'function') ? _rrAbandonedSetGroups() : [];
    if (_le && _aband.length) {
      _le.style.display = '';
      _le.innerHTML = _aband.map(function (g) {
        var _gidSafe = String(g.groupId).replace(/[^A-Za-z0-9_-]/g, '');
        return '<div style="margin:0 0 0.6rem;padding:0.7rem 0.9rem;border-radius:10px;border:1.5px solid #e67e22;background:rgba(230,126,34,0.1);display:flex;flex-wrap:wrap;gap:0.6rem;align-items:center;justify-content:space-between">'
          + '<div style="font-size:0.86rem;color:var(--text-mid);line-height:1.45">'
          + '⚠️ <strong style="color:var(--t-orange)">Unfinished set entry</strong> — '
          + g.items.length + ' item' + (g.items.length !== 1 ? 's' : '')
          + ' from a ' + (g.setNum || 'set') + ' walkthrough that never finished '
          + '(' + g.items.map(function (p) { return p.itemNum; }).join(', ') + '). '
          + 'They are counted in your collection but have no set behind them.'
          + '</div>'
          + '<button onclick="_rrDropAbandonedSet(\'' + _gidSafe + '\')" style="padding:0.45rem 0.9rem;border-radius:8px;border:1.5px solid #8b8e94;background:var(--bg-card);background:color-mix(in srgb, rgb(139,142,148) 12%, var(--bg-card));color:var(--text);font-family:var(--font-body);font-weight:700;font-size:0.8rem;cursor:pointer;white-space:nowrap">' + rrEsc((typeof RR_SET_LEFTOVER !== 'undefined' && RR_SET_LEFTOVER.button) || 'Unlink them') + '</button>'
          + '</div>';
      }).join('');
    } else if (_le) { _le.style.display = 'none'; _le.innerHTML = ''; }
    // Count = owned pieces that have an item number, excluding boxes/master cartons.
    var _tSpan = document.querySelector('#page-browse > .page-title > span');
    if (_tSpan) {
      var _pieceCount = Object.values(state.personalData || {}).filter(function(p){
        if (!p || !p.owned) return false;
        return !/-(BOX|MBOX|IS)$/i.test(String(p.itemNum || '').toUpperCase());
      }).length;
      // v0.9.703 (Brad: "why does my collection number not add up"): the header
      // counted powered+dummy PAIR members separately (99) while the nav badge
      // and the list itself fold companions into their lead (90). Use the SAME
      // counter as the badge (_ownedNonBox), and show the piece total when the
      // two differ so no info is lost.
      var _itemCount = (typeof _ownedNonBox === 'function') ? _ownedNonBox(state).length : _pieceCount;
      // v0.9.2037 (Lars, on a phone — where the chip bar sits behind the
      // Filters button): under a dashboard card's group the title names the
      // group and the card's own number, "Sets · 2 of 6 items", so the page
      // says what it is showing without the chip. Same counter as the card.
      var _grpTitle = (state.filters.group && typeof _ownedGroupCount === 'function')
        ? _rrEscAttr(state.filters.group) + ' \u00b7 ' + _ownedGroupCount(state, state.filters.group).toLocaleString() + ' of ' : '';
      _tSpan.innerHTML = 'My Collection List '
        + '<span style="font-family:var(--font-body);font-size:0.8rem;color:var(--text-dim);font-weight:400;letter-spacing:0;text-transform:none">'
        + '<span id="rr-shown-of">' + _grpTitle + '</span>' + _itemCount.toLocaleString() + ' item' + (_itemCount !== 1 ? 's' : '')
        + (!_grpTitle && _pieceCount > _itemCount ? '<span id="rr-title-pieces"> · ' + _pieceCount.toLocaleString() + ' pieces (powered/dummy pairs count once)</span>' : '')
        + '</span>';
      // 2026-12-26 (filteron): what the phone's "3 of 226 items" is painted from (_rrShownOfPaint)
      window._rrShown = { n: displayTotal, others: _secRowCount, all: _itemCount, grp: _grpTitle };
      _rrShownOfPaint();
    }
  } else {
    var _le2 = document.getElementById('coll-icon-legend');
    if (_le2) _le2.style.display = 'none';
  }

  var _collThumbJobs = [];   // v0.9.1025: phone row thumbnails
  const rowsHtml = pageData.map((item, i) => {
    // v0.9.1121: a folded SET renders as one row — set number, name, piece
    // count, worth — and clicking it expands/collapses the members beneath.
    if (item._setFold) {
      const _fs = item.set || {};
      const _fOpen = !!(window._rrOpenSetFolds && window._rrOpenSetFolds[item.groupId]);
      const _fW = parseFloat(_fs.estWorth);
      const _fWTxt = (_fs.estWorth && !isNaN(_fW)) ? _currencySymbol() + _fW.toLocaleString() : '';
      const _fName = [_fs.setName, _fs.year].filter(Boolean).join(' · ');
      return `<tr onclick="_rrToggleSetFold('${String(item.groupId).replace(/[^A-Za-z0-9_-]/g, '')}')" style="cursor:pointer;background:rgba(168,85,247,0.07)">`
        + `<td colspan="12" style="padding:0.65rem 0.9rem;border-left:3px solid #a855f7">`
        + `<span style="font-size:0.95rem">${_fOpen ? '▾' : '▸'}</span> \u{1F682} `
        + `<strong style="color:var(--t-purple)">${item.itemNum || 'Set'}</strong>`
        + (_fName ? ` <span style="color:var(--text-mid)">— ${_fName}</span>` : '')
        + ` <span style="color:var(--text-dim);font-size:0.82rem">· ${item.members.length} piece${item.members.length !== 1 ? 's' : ''}${_fWTxt ? ' · ' + _fWTxt : ''} · ${_fOpen ? 'tap to fold' : 'tap to see the pieces'}</span>`
        + `</td></tr>`;
    }
    const pd = _browseRowPd(item, _rrPdForRow(item));   // v0.9.1120 adoption-aware resolver; v0.9.1916: the Manual rule shared with the sorter
    // 2026-11-08 (notsure): in My Collection the variation a row SHOWS is the copy's own (rrCopyRowView,
    // app-data.js) — a copy saved "not sure" sits on its item's Var 1 row and must not read "1"
    const _cv = (state.filters.owned && !item._personalOnly && pd && typeof rrCopyRowView === 'function') ? rrCopyRowView(item, pd) : item;
    // ownwords: the road name / description a row DRAWS in My Collection — the copy's own words with their *
    const _ow = (state.filters.owned && pd) ? rrOwnShown(item, pd) : item;
    // TRR Pro — Capture: an item NOT IDENTIFIED YET (rrToIdentify, the one rule)
    // draws its own row (capture.js) — it has no number, type or catalog row to show.
    if (state.filters.owned && typeof rrToIdentify === 'function' && typeof rrCaptureRowHtml === 'function') {
      const _capRec = pd || item._pd || (item._personalOnly ? item : null);
      if (_capRec && rrToIdentify(_capRec)) return rrCaptureRowHtml(_capRec, isMobile);
    }
    const isOwned = item._personalOnly ? true : (pd?.owned || false);
    const isWanted = !!state.wantData[`${item.itemNum}|${item.variation}`];
    const cond = pd?.condition ? parseInt(pd.condition) : null;
    const condClass = cond >= 9 ? 'cond-9' : cond >= 7 ? 'cond-7' : cond >= 5 ? 'cond-5' : cond ? 'cond-low' : '';
    let globalIdx = _masterIdxOf(item._origItem || item);
    // For _personalOnly items not in masterData, use negative index via global array
    if (globalIdx < 0 && item._personalOnly) {
      // v0.9.1511 (Brad, live: every numberless row opened the SAME detail —
      // a catalog row showed a Trainmaster): findPDKey looks up by number +
      // variation, and fifty blank numbers all resolve to the first row. The
      // personalData key IS the inventoryId, so a row that carries one is
      // addressed by it directly; the number lookup is only the legacy
      // fallback for pre-inventoryId rows.
      const poKey = (item.inventoryId && state.personalData[item.inventoryId])
        ? String(item.inventoryId)
        : findPDKey(_displayItemNum(item), item.variation);
      if (poKey) {
        if (!window._poKeys) window._poKeys = [];
        let poIdx = window._poKeys.indexOf(poKey);
        if (poIdx < 0) poIdx = window._poKeys.push(poKey) - 1;
        globalIdx = -(poIdx + 1000);
      }
    }
    // Bug 15 (Session 154): inventory ID of the specific copy this row
    // represents, so clicking it opens THAT copy's detail (not the first).
    var _copyInv = (item._copyPd && item._copyPd.inventoryId) || (pd && pd.inventoryId) || '';
    // Phase 3: per-copy badges — check by THIS copy's inventoryId only.
    const _outerInvId = pd && pd.inventoryId ? pd.inventoryId : '';
    const isForSale = !!(_outerInvId && state.forSaleData[_outerInvId]);
    const _isUpgradeM = !!(_outerInvId && state.upgradeData[_outerInvId]);
    const _bdg = _browseBadgeOf(item, pd);   // v0.9.1916: ONE place for the word AND its sort rank
    const badgeClass = _bdg.cls;
    const badgeText  = _bdg.text;
    const _mv = parseFloat(item.marketVal);
    const marketVal  = item.marketVal && !isNaN(_mv) ? _currencySymbol() + _mv.toLocaleString() : '';

    if (isMobile) {
      const _escVar = rrJsArg(item.variation||'');   // v0.9.2048: the one handler escape
      const _pdKey = findPDKey(_displayItemNum(item), item.variation);
      const _pdRow = pd && pd.row ? pd.row : 0;
      const _isQE = pd && pd.quickEntry;
      const _isGrouped = pd && pd.groupId;
      const _hasPhoto = pd && pd.photoItem;
      // Phase 3: per-copy detection — direct inventoryId lookup, no legacy
      // fallback (data is migrated; rows without inventoryId are stored under
      // synthetic legacy-row-N keys and won't collide with other copies).
      const _myInvIdM = pd && pd.inventoryId ? pd.inventoryId : '';
      const _fsEntryM = _myInvIdM ? state.forSaleData[_myInvIdM] : null;
      const _ugEntryM = _myInvIdM ? state.upgradeData[_myInvIdM] : null;
      const _isThisCopyFS = !!_fsEntryM;
      const _isThisCopyUG = !!_ugEntryM;
      const _statusIcons = (_isThisCopyFS ? '<span title="This copy is For Sale" style="font-size:0.8rem">🏷️</span>' : '')
                         + (_isThisCopyUG ? '<span title="This copy on Upgrade list" style="font-size:0.8rem;color:var(--t-purple)">↑</span>' : '')
                         + (_isGrouped ? '<span title="Grouped item" style="font-size:0.8rem">🔗</span>' : '')
                         + (_isQE ? '<span title="Quick Entry — details incomplete" style="font-size:0.8rem">⚡</span>' : '')
                         // emptycam (2026-12-01): hidden until the folder answers with a picture (drive.js rrCamReveal).
                         // Drawn only for a copy WITH a photo link (as before): a blank cell would make the camera
                         // pass search Drive by number on every draw (review 2026-12-01).
                         + ((pd && pd.owned && (typeof rrPhotoLinkOf === 'function' ? rrPhotoLinkOf(pd) : pd.photoItem)) ? '<span role="button" data-rr-hascam="' + rrEsc(_rrRowDomKey(item)) + '" title="Has photo" style="font-size:0.8rem;display:none" onclick="event.stopPropagation();openPhotoFolder(\''+_rrAttrArg(item.itemNum)+'\',this.getAttribute(\'data-cam-link\')||\''+_rrAttrArg(_hasPhoto||'')+'\',\''+_rrAttrArg(_myInvIdM||'')+'\')">📷</span>' : '');
      // v0.9.921 (chunk 2): share keys are per-copy identity — use inventoryId
      // (stable) instead of row number (shifts when sheet rows change). Items
      // without an owned copy / legacy rows keep the composite fallback.
      const _shareKey = _myInvIdM || (item.itemNum + '|' + (item.variation||'') + '|' + _pdRow);
      const _inShareMode = typeof isShareMode === 'function' && isShareMode('collection');
      const _isShareSelected = _inShareMode && window._shareItems && window._shareItems[_shareKey];
      if (_inShareMode) { if (!window._shareDataMap) window._shareDataMap = {}; window._shareDataMap[_shareKey] = { itemNum: item.itemNum, variation: item.variation||'', pd: pd, master: item }; }
      // 2026-11-08 phonetap ([stated] Brad "yes", PLAN_2026-11-07_PHONE_CATALOG_TAP.md):
      // in the Master Catalog a card follows the desktop row's rule
      // (rrCatalogCardTap, app-collection.js) — an item you do NOT own opens the
      // catalog details screen, not the owned-item page. My Collection cards
      // (every one an owned copy) keep opening their own page.
      // The card's own answer (isOwned, above — the same resolver as the
      // badge) goes with it, and the copy id is escaped (a free sheet cell).
      const _cardTap = state.filters.owned
        ? 'showItemDetailPage(' + globalIdx + ", '" + rrJsArg(_copyInv) + "')"
        : 'rrCatalogCardTap(' + globalIdx + ", '" + rrJsArg(_copyInv) + "', " + (isOwned ? 'true' : 'false') + ')';
      return `<div class="browse-card"${rrSampleAttrs(item)} id="share-card-${_shareKey}" onclick="${_inShareMode ? 'toggleShareItem(\'' + _shareKey + '\')' : _cardTap}" style="cursor:pointer${_isShareSelected ? ';outline:2px solid #2ecc71;background:rgba(46,204,113,0.08)' : ''}">
        <div style="display:flex;align-items:center;gap:0.5rem;width:100%;min-width:0">
          ${_inShareMode ? '<input type="checkbox" id="share-cb-' + _shareKey + '" ' + (_isShareSelected ? 'checked' : '') + ' onclick="event.stopPropagation();toggleShareItem(\'' + _shareKey + '\')" style="width:1.1rem;height:1.1rem;accent-color:#2ecc71;flex-shrink:0">' : ''}
          <div style="flex:1;min-width:0">
            ${(function(){ var _sl = _collSortCardLine(item, pd); /* 2026-12-03 (cardsort) */ return _sl ? `<div class="browse-card-sortline" style="font-family:var(--font-head);font-weight:600;font-size:1.02rem;color:var(--t-link);letter-spacing:0.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:1px">${rrEsc(_sl)}</div>` : ''; })()}
            <div style="display:flex;align-items:center;gap:0.4rem;flex-wrap:nowrap">
              <span class="browse-card-num" style="white-space:nowrap">${rrEsc(_displayItemNum(item))}${_cv.variation ? ' <span style="font-size:0.72rem;color:var(--text-dim)">' + rrEsc(_cv.variation) + '</span>' : ''}</span>${rrSampleTag(item)}${_noNumTag(item.itemNum)}${(typeof eraBadgeHTML === 'function' && window.ERA_BADGES && window.ERA_BADGES.showInBrowse) ? eraBadgeHTML(item._tab) : ''}${(typeof lineBadgeHTML === 'function') ? lineBadgeHTML(item) : ''}
              <span style="display:flex;gap:0.2rem;align-items:center">${_statusIcons}</span>
            </div>
            ${(function(){ var _car = rrCopyCarLabel(item, pd); /* 2026-11-26 (menardscars) */ var _nm = [_ow.roadName || '', _car].filter(Boolean).join(' · '); return _nm ? `<div class="browse-card-name" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${rrEsc(_ow.roadName || '')}${_car ? `${_ow.roadName ? ' · ' : ''}<span class="rr-car-num" style="font-weight:700;color:var(--text)">${rrEsc(_car)}</span>` : ''}</div>` : ''; })()}
            <div class="browse-card-sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${rrEsc([(typeof getTypeBucketLabel === 'function' ? getTypeBucketLabel(item) : item.itemType), item.yearProd].filter(Boolean).join(' · '))}</div>
            ${(typeof rrCatalogStatusChip === 'function') ? rrCatalogStatusChip(item, { block: true }) : ''}
          </div>
          ${marketVal ? `<div style="display:flex;flex-direction:column;align-items:flex-end;gap:0.25rem;flex-shrink:0">
            <span class="market-val" style="font-size:0.72rem">${marketVal}</span>
          </div>` : ''}
          ${(function(){
            // v0.9.1025 (Brad): thumbnail on the right of every row. The ✕
            // remove button is GONE from phone rows — too easy to hit by
            // accident; removing lives on the item's own page. The condition
            // PIP (the little coloured dot) is gone too: it encoded the same
            // grade the number already states.
            if (!_hasPhoto || !pd) return '';
            var _tid = 'coll-thumb-' + String(_myInvIdM || (item.itemNum + '-' + (item.variation||''))).replace(/[^A-Za-z0-9_-]/g, '');
            _collThumbJobs.push({ id: _tid, pd: pd });
            return '<div id="' + _tid + '" class="rr-row-thumb"></div>';   // v0.9.1806: size/fit in app.css
          })()}
        </div>
      </div>`;
    } else if (state.filters.owned) {
      // ── My Collection view: Item # | Description | Actions (3 clean columns) ──
      const _isQuick = pd && pd.quickEntry;
      const _groupId = pd && pd.groupId ? pd.groupId : '';
      const _escVar = rrJsArg(item.variation||'');   // v0.9.2048: was "\\'" written as "\'" — it escaped nothing, so an apostrophe in a variation killed Sold / Remove / For Sale / Upgrade
      const _dispNum = _displayItemNum(item);
      const _descParts = [_ow.roadName, item.itemType].filter(Boolean);
      // v0.9.720/721 (Brad): show the real DESCRIPTION — road·type was echoing
      // the Type column whenever a catalog row had no road name.
      const _descFull  = rrCollDescText(_ow);   // 2026-10-31: the ONE description rule, shared with the Workbench's Bench list
      const _descShort = _descFull.length > 110 ? _descFull.substring(0, 108) + '…' : _descFull;   // v0.9.938: column is wide now
      const _varText   = _cv.variation ? ` <span style="font-size:0.72rem;color:var(--text-dim);background:var(--surface2);padding:1px 5px;border-radius:4px;margin-left:3px">${rrEsc(_cv.variation)}</span>` : '';   // 2026-11-08: the copy's own (_cv)
      const _typeLabel = (typeof getTypeBucketLabel === 'function' ? getTypeBucketLabel(item) : item.itemType) || '';
      const _typeText = rrEsc(_typeLabel) || '<span style="color:var(--text-dim)">—</span>';
      // 2026-11-28 (pauldisplay, customer Paul Harris): the grey Sub Type line
      // under the group only when it says something the group doesn't —
      // "Freight Car" filed as Boxcar with Sub Type "Boxcar" read "Boxcar / Boxcar" —
      // and never while the Sub Type column is on screen ([stated] Brad 19:44 CT
      // "yes"): that column already shows it ("Boxcar / Repaint" + "Repaint").
      const _subColShown = (typeof _collVisibleCols === 'function') && _collVisibleCols().indexOf('subType') >= 0;
      const _subTypeLine = (pd && pd.subType && !_subColShown && (typeof rrSubTypeAddsToGroup !== 'function' || rrSubTypeAddsToGroup(pd.subType, _typeLabel)))
        ? '<div style="font-size:0.66rem;opacity:0.8;margin-top:1px">' + rrEsc(pd.subType) + '</div>' : '';
      const _ewNum = pd && pd.userEstWorth ? parseFloat(pd.userEstWorth) : NaN;
      const _estWorth = isFinite(_ewNum) ? _currencySymbol() + _ewNum.toLocaleString() : '<span style="color:var(--text-dim)">—</span>';
      // Phase 3: per-copy detection — direct inventoryId lookup only.
      const _myInvId = pd && pd.inventoryId ? pd.inventoryId : '';
      const _fsEntry = _myInvId ? state.forSaleData[_myInvId] : null;
      const _ugEntry = _myInvId ? state.upgradeData[_myInvId] : null;
      const _isThisCopyFS = !!_fsEntry;
      const _isThisCopyUG = !!_ugEntry;
      const _isAnyFS = !!_fsEntry;
      const _isAnyUG = !!_ugEntry;
      // Count how many copies of this item exist in collection
      const _copyCount = Object.values(state.personalData).filter(p => rrSameNum(p.itemNum, item.itemNum) && rrSameVar(p.variation, item.variation) && p.owned).length;   // v0.9.1204
      // Status badges — render on a line UNDER the item number (Brad's
      // request) so they read clearly and don't drift under the Var column.
      const _statusBadges = (_isThisCopyFS ? '<span title="On the For Sale list" style="font-size:0.82rem;margin-left:3px;vertical-align:middle">🏷️</span>' : '')
        + (_isThisCopyUG ? '<span title="On the Upgrade list" style="font-size:0.74rem;margin-left:3px;color:var(--t-purple);font-weight:700;vertical-align:middle">↑</span>' : '');
      // v0.9.921 (chunk 2): per-copy share key by inventoryId, composite fallback.
      const _shareKeyD = _myInvId || (item.itemNum + '|' + (item.variation||'') + '|' + (pd && pd.row ? pd.row : 0));
      const _inShareModeD = typeof isShareMode === 'function' && isShareMode('collection');
      const _isShareSelectedD = _inShareModeD && window._shareItems && window._shareItems[_shareKeyD];
      if (_inShareModeD) { if (!window._shareDataMap) window._shareDataMap = {}; window._shareDataMap[_shareKeyD] = { itemNum: item.itemNum, variation: item.variation||'', pd: pd, master: item }; }
      // Smart buttons based on per-copy list status
      const _fsBtn = _isThisCopyFS
        ? `<button onclick="event.stopPropagation();_removeForSaleFromCollection('${rrJsArg(_myInvId)}')" style="padding:0.2rem 0.45rem;border-radius:5px;font-size:0.7rem;cursor:pointer;border:1px solid #e67e22;background:#e67e22;color:#fff;font-family:var(--font-body);font-weight:600;margin-right:0.2rem" title="Remove from For Sale list">Unlist</button>`
        : `<button onclick="event.stopPropagation();collectionActionForSale(${globalIdx},'${rrJsArg(_dispNum)}','${_escVar}',${pd && pd.row ? pd.row : 0},'${rrJsArg(_myInvId)}')" style="padding:0.2rem 0.45rem;border-radius:5px;font-size:0.7rem;cursor:pointer;border:1px solid #e67e22;background:var(--bg-card);background:color-mix(in srgb, rgb(230,126,34) 10%, var(--bg-card));color:var(--t-orange);font-family:var(--font-body);font-weight:600;margin-right:0.2rem" title="Add to For Sale list">For Sale</button>`;
      const _upgBtn = _isThisCopyUG
        ? `<button onclick="event.stopPropagation();_removeUpgradeFromCollection('${rrJsArg(_myInvId)}')" style="padding:0.2rem 0.45rem;border-radius:5px;font-size:0.7rem;cursor:pointer;border:1px solid #8b5cf6;background:#8b5cf6;color:#fff;font-family:var(--font-body);font-weight:600;margin-right:0.2rem" title="Remove from Upgrade list">Un-Upg.</button>`
        : `<button onclick="event.stopPropagation();showAddToUpgradeModal('${rrJsArg(_dispNum)}','${_escVar}',${pd && pd.row ? pd.row : 0},'${rrJsArg(_myInvId)}')" style="padding:0.2rem 0.45rem;border-radius:5px;font-size:0.7rem;cursor:pointer;border:1px solid #8b5cf6;background:var(--bg-card);background:color-mix(in srgb, rgb(139,92,246) 10%, var(--bg-card));color:var(--t-purple);font-family:var(--font-body);font-weight:600;margin-right:0.2rem" title="Add to Upgrade list">Upgrade</button>`;
      const _inTagModeD = typeof rrTagActive === 'function' && rrTagActive();
      // v0.9.1555: while tagging, a row click ticks it — the same gesture as
      // the checkbox, so nobody opens an item by accident mid-sweep.
      const _rowClickD = _inTagModeD
        ? "rrTagToggle('" + _shareKeyD + "')"
        : (_inShareModeD ? "toggleShareItem('" + _shareKeyD + "')"
                         : 'showItemDetailPage(' + globalIdx + ", '" + _copyInv + "')");
      return `<tr id="share-card-${_shareKeyD}" onclick="${_rowClickD}" style="cursor:pointer${_isQuick ? ';opacity:0.82' : ''}${_inTagModeD ? (rrTagIsSelected(_shareKeyD) ? ';outline:2px solid var(--accent);background:color-mix(in srgb, var(--accent) 8%, transparent)' : '') : (_isShareSelectedD ? ';outline:2px solid #2ecc71;background:rgba(46,204,113,0.06)' : '')}" data-group="${_groupId}" data-item="${item.itemNum}"${rrSampleAttrs(item)}>
        ${_collGutterTd(_shareKeyD, _isShareSelectedD)}
        ${(function(){
        // v0.9.1517 (Task #34): every cell is built into a MAP and emitted in
        // the user's chosen order. Mfr and Item # stay locked at the front.
        var _cells = {};
        _cells.mfr = (function(){
          var _b = (typeof _mfrBadge === 'function') ? _mfrBadge({ manufacturer: pd ? rrMakerOf({ copy: pd }) : '' })   /* 2026-11-03: the one maker rule; blank shows — */ : '<td>\u2014</td>';
          // v0.9.726 (Brad): stack SCALE under the maker badge.
          var _sc = (pd && pd.gauge) || (item && item.gauge) || '';
          if (!_sc && item && item._era && typeof ERA_SCALE !== 'undefined') _sc = ERA_SCALE[item._era] || '';
          if (!_sc && pd && pd.era && typeof ERA_SCALE !== 'undefined') _sc = ERA_SCALE[String(pd.era).toLowerCase()] || '';
          _sc = rrGaugeLabel(_sc);   // v0.9.1203: every source spells O the same way
          // v0.9.1543: the maker cell is built by _mfrBadge, which returns its
          // own <td>. Stamp the column id on it so the width rules — which now
          // follow the COLUMN rather than its position — apply here too.
          var _out = _sc
            ? _b.replace('</td>', '<div style="font-size:0.66rem;color:var(--text-dim);margin-top:2px;letter-spacing:0.04em">' + _sc + '</div></td>')
            : _b;
          return _out.replace('<td', '<td data-col="mfr"');
        })();
        _cells.num = `<td data-col="num" style="max-width:170px;overflow:hidden">
          <span class="item-num" style="display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom" title="${rrEsc(_displayItemNum(item))}">${rrEsc(_displayItemNum(item))}</span>${rrSampleTag(item)}${_noNumTag(item.itemNum)}
          <div class="rr-num-badges" style="margin-top:1px;line-height:1.25">
            ${(function(){ var _car = rrCopyCarLabel(item, pd); /* 2026-11-26 (menardscars): this copy's own car number */ return _car ? '<span class="rr-car-num" style="font-size:0.72rem;font-weight:700;color:var(--text);margin-right:4px">' + rrEsc(_car) + '</span>' : ''; })()}
            ${(typeof eraBadgeHTML === 'function' && window.ERA_BADGES && window.ERA_BADGES.showInBrowse) ? eraBadgeHTML(item._tab) : ''}${(typeof lineBadgeHTML === 'function') ? lineBadgeHTML(item) : ''}
            ${(function(){
              // v0.9.1569 (audit step 4): the folded lead row wears the
              // group's badge WITH the piece count — "ABA SET · 3 pieces".
              // One source of truth (_grpFoldInfo) builds it. When the fold
              // is off (search/sort) each member is its own row and shows
              // only the small 🔗 mark.
              var _gi = (typeof _grpFoldInfo === 'function') ? _grpFoldInfo(pd) : null;
              if (_gi && _gi.lead === pd && (typeof _grpFoldActive !== 'function' || _grpFoldActive())) {
                return '<span style="font-size:0.7rem;color:var(--accent3);font-weight:600" title="Grouped: ' + _gi.pieceNums.join(' + ') + '">🔗 ' + _gi.label + '</span>';
              }
              if (_gi) return '<span style="font-size:0.6rem;color:var(--accent3)" title="Part of ' + _gi.pieceNums.join(' + ') + '">🔗</span>';
              var _co = (typeof _ownedCompanions === 'function') ? _ownedCompanions(pd) : []; if (_co.length) {
              var _gcfg = (typeof groupConfigLabel === 'function') ? groupConfigLabel(_dispNum, _co) : '';
              var _lbl = _gcfg === 'Engine + Tender' ? 'Engine + Tender' : (_gcfg && _gcfg !== 'Set' ? _gcfg + ' Set' : '🔗 ' + _co.join(' '));
              return '<span style="font-size:0.7rem;color:var(--accent3);font-weight:600" title="Grouped: ' + rrEsc(_dispNum + ' + ' + _co.join(', ')) + '">🔗 ' + _lbl + '</span>';
            } return _groupId ? '<span style="font-size:0.6rem;color:var(--accent3)" title="Grouped">🔗</span>' : ''; })()}
            ${_isQuick ? '<span role="button" onclick="event.stopPropagation();completeQuickEntry(\''+_rrAttrArg(item.itemNum)+'\',\''+_escVar+'\','+globalIdx+',\''+(pd.inventoryId||'')+'\')" style="font-size:0.72rem;background:#2ecc71;color:#fff;border-radius:4px;padding:1px 5px;cursor:pointer;font-weight:700" title="Complete this Quick Entry">⚡</span>' : ''}
            ${(pd && pd.owned && (typeof rrPhotoLinkOf === 'function' ? rrPhotoLinkOf(pd) : pd.photoItem)) ? '<span data-rr-hascam="' + rrEsc(_rrRowDomKey(item)) + '" style="font-size:0.78rem;opacity:0.75;display:none" title="Has photo">📷</span>' : ''}
            ${_statusBadges}
          </div>
        </td>`;
        _cells['var'] = `<td data-col="var" style="white-space:nowrap;text-align:center">${_cv.variation ? '<span style="font-size:0.78rem;color:var(--text-mid)">' + rrEsc(_cv.variation) + '</span>' + (typeof rrKwChipHtml === 'function' ? ' ' + rrKwChipHtml(rrKwTag(_cv)) : '') : '<span style="color:var(--text-dim)">—</span>'}</td>`;   // 2026-11-08: the copy's own (_cv)
        _cells.type = `<td data-col="type" style="font-size:0.78rem;color:var(--text-dim)">${_typeText}${_subTypeLine}</td>`;
        _cells.photo = `<td data-col="photo" style="text-align:center;padding:2px 4px"><div id="thumb-${_rrRowDomKey(item)}" class="rr-row-thumb"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg></div></td>`;
        _cells.desc = `<td data-col="desc" style="color:var(--text-mid);font-size:0.85rem" title="${rrEsc(_descFull)}">${rrEsc(_descFull)}${(typeof rrCatalogStatusChip === 'function') ? rrCatalogStatusChip(item, { block: true }) : ''}</td>`;
        _cells.worth = (function(){
          // v0.9.1569 (Brad's decision, 2026-08-23): the folded group row's
          // Worth is the SUM of the pieces' Est. Worth — and the cell says
          // so, so the number is never mistaken for the lead's own worth.
          var _giW = (typeof _grpFoldInfo === 'function') ? _grpFoldInfo(pd) : null;
          if (_giW && _giW.lead === pd && _giW.worthN
              && (typeof _grpFoldActive !== 'function' || _grpFoldActive())) {
            return '<td data-col="worth" style="font-size:0.82rem;color:var(--worth);white-space:nowrap;text-align:center" title="Sum of ' + _giW.worthN + ' of ' + _giW.count + ' pieces">'
              + _currencySymbol() + _giW.worthSum.toLocaleString()
              + (_giW.worthN < _giW.count ? '<span style="color:var(--text-dim);font-size:0.68rem">*</span>' : '')
              + '</td>';
          }
          return `<td data-col="worth" style="font-size:0.82rem;color:var(--worth);white-space:nowrap;text-align:center">${_estWorth}</td>`;
        })();
        _cells.added = `<td data-col="added" style="font-size:0.76rem;color:var(--text-dim);white-space:nowrap;width:80px;text-align:center">${(function(){ var d = (typeof rrBestDate === 'function') ? rrBestDate(pd) : ((pd && (pd.dateAdded || pd.datePurchased)) || ''); if (d) return (typeof _formatDate === 'function') ? _formatDate(d) : d; if (pd && pd._savedAt) { try { return new Date(pd._savedAt).toLocaleDateString(); } catch(e){} } return '—'; })()}</td>`;
        // Extra columns: plain values straight off the personal row.
        _COLL_EXTRA_COLS.forEach(function (xc) {
          // v0.9.1555 (Brad: "let the user see if an item has a pre existing
          // sub collection text"). While tagging, the column being filled is
          // tinted and any value already there is shown in full strength —
          // seen BEFORE ticking, not counted afterwards.
          var _tagCol = (typeof rrTagActive === 'function' && rrTagActive() && rrTagField() === xc.col);
          // v0.9.1864: ONE cell builder for every personal-row column (table-columns.js) — For Sale uses it too.
          _cells[xc.col] = rrRowExtraCellHtml(xc, pd, _tagCol ? ' data-tagcol="1"' : '');
        });
        return _collVisibleCols().map(function (id) { return _cells[id] || '<td><span style="color:var(--text-dim)">—</span></td>'; }).join('');
        })()}
        <td class="coll-actions-cell" data-col="actions" style="text-align:right">
          ${!_inShareModeD ? `${_fsBtn}
          <button onclick="event.stopPropagation();collectionActionSold(${globalIdx},'${rrJsArg(_dispNum)}','${_escVar}',${pd && pd.row ? pd.row : 0},'${rrJsArg(_myInvId)}')" style="padding:0.2rem 0.45rem;border-radius:5px;font-size:0.7rem;cursor:pointer;border:1px solid #2ecc71;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 10%, var(--bg-card));color:var(--t-green);font-family:var(--font-body);font-weight:600;margin-right:0.2rem" title="Mark as sold / add to Sold list">Sold</button>
          ${_upgBtn}
          <button onclick="event.stopPropagation();removeCollectionItem('${rrJsArg(_dispNum)}','${_escVar}',${pd && pd.row ? pd.row : 0},'${rrJsArg(_myInvId)}')" style="padding:0.2rem 0.45rem;border-radius:5px;font-size:0.7rem;cursor:pointer;border:1px solid var(--border);background:var(--surface2);color:var(--t-red);font-family:var(--font-body)">Remove</button>` : ''}
        </td>
      </tr>`;
    } else {
      // v0.9.985 (Brad): truncation now scales with the window — wide screens
      // show far more of the variation text (was a hard 28-char chop).
      const _vdMax = window.innerWidth > 1500 ? 90 : window.innerWidth > 1200 ? 64 : window.innerWidth > 900 ? 44 : 28;
      const vdShort = item.varDesc ? (typeof varShortLabel === 'function' ? varShortLabel(item.varDesc, _vdMax) : (item.varDesc.length > _vdMax ? item.varDesc.substring(0,_vdMax)+'…' : item.varDesc)) : '';
      const vdCell = vdShort
        ? `<span style="cursor:pointer;border-bottom:1px dashed var(--border);color:var(--text-mid)" onclick="event.stopPropagation();showVarDescPopup(${globalIdx})">${rrEsc(vdShort)}</span>`
        : '<span class="text-dim">—</span>';
      const _isErrCar = pd && pd.isError === 'Yes';
      const _isQuick = pd && pd.quickEntry;
      const _eraBadgeHtml = (typeof eraBadgeHTML === 'function' && window.ERA_BADGES && window.ERA_BADGES.showInBrowse) ? eraBadgeHTML(item._tab) : '';
      const _lineBadgeHtml = (typeof lineBadgeHTML === 'function') ? lineBadgeHTML(item) : '';
      const _statusHtml = (typeof rrCatalogStatusChip === 'function') ? rrCatalogStatusChip(item, { block: true }) : '';   // v0.9.1873: under the description, every layout
      return `<tr onclick="browseRowClick(event, ${globalIdx})" style="cursor:pointer${_isQuick ? ';opacity:0.78' : ''}" title="${_isErrCar ? '⚠ Error car: ' + (pd.errorDesc||'see notes') : _isQuick ? '⚡ Quick Entry — details not yet filled in' : ''}">
        ${_mfrBadge(item)}
        <td>
          <span class="item-num">${rrEsc(_displayItemNum(item))}${_isErrCar ? '<sup style="color:var(--t-accent);font-size:0.65rem">*</sup>' : ''}${_isQuick ? '<span role="button" onclick="event.stopPropagation();completeQuickEntry(\''+_rrAttrArg(item.itemNum)+'\',\''+_rrAttrArg(item.variation||'')+'\','+globalIdx+',\''+(pd.inventoryId||'')+'\')" style="font-size:0.6rem;background:#2ecc71;color:#fff;border-radius:3px;padding:1px 4px;vertical-align:middle;font-weight:600;cursor:pointer" title="Complete this Quick Entry">⚡</span>' : ''}</span>${_noNumTag(item.itemNum)}${_eraBadgeHtml}${_lineBadgeHtml}
          ${_itemExternalLinkHTML(item)}
          <span role="button" id="cam-${_rrRowDomKey(item)}" data-rr-hascam="${rrEsc(_rrRowDomKey(item))}" style="margin-left:5px;font-size:0.85rem;cursor:pointer;display:none" onclick="event.stopPropagation();openPhotoFolder('${_rrAttrArg(item.itemNum)}',this.getAttribute('data-cam-link')||'${_rrAttrArg(pd&&pd.photoItem?pd.photoItem:'')}')" title="Open photo folder">📷</span>
        </td>
        <td><span class="tag">${rrEsc((typeof getTypeBucketLabel === 'function' ? getTypeBucketLabel(item) : item.itemType) || '—')}</span></td>
        ${_browseCellFields(item).map(function (f) {
          // v0.9.1916: ONE field map for the cells AND the sorter (_browseCellFields).
          if (f === 'description') return `<td>${item.description ? rrEsc(item.description) : '<span class="text-dim">—</span>'}${_statusHtml}</td>`;
          if (f === 'varDesc') return `<td>${vdCell}</td>`;
          if (f === 'variation' && item.variation) return `<td>${rrEsc(item.variation)}${typeof rrKwChipHtml === 'function' ? ' ' + rrKwChipHtml(rrKwTag(item)) : ''}</td>`;   // kwnumbers
          if (f === 'msrp') return `<td class="text-dim">${item.msrp ? _currencySymbol() + parseFloat(String(item.msrp).replace(/[^0-9.]/g,'')).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2}) : '—'}</td>`;
          return `<td>${item[f] ? rrEsc(item[f]) : '<span class="text-dim">—</span>'}</td>`;
        }).join('')}
        <td class="text-dim">${item.yearProd || '—'}</td>
        <td>${_browseOwnedCell(_bdg, globalIdx)}</td>
      </tr>`;
    }
  });

  // Session 127: cross-scope search banner. When search has content and the
  // current era has no in-scope matches, offer to search across all the user's
  // other eras (powered by the pre-built per-era search indexes in IDB).
  const _ssTerm = (state.filters.search || '').trim();
  const _showCrossScope = _ssTerm && rowsHtml.length === 0 && !state.filters.owned;
  const _ssEsc = _showCrossScope
    ? _ssTerm.replace(/[<>"'&]/g, function(c){ return {'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]; })
    : '';
  const _ssEraLabel = (typeof _currentEra !== 'undefined' && ERAS[_currentEra] && ERAS[_currentEra].label)
    ? ERAS[_currentEra].label : 'this era';
  const _crossScopeBanner = _showCrossScope
    ? ('<div id="cross-scope-search-area" style="padding:2rem 1rem;text-align:center">'
      + '<div style="font-size:2rem;margin-bottom:0.5rem">🔍</div>'
      + '<p style="font-weight:600;margin-bottom:0.4rem">No matches in ' + _ssEraLabel + ' for &ldquo;<span style="color:var(--t-accent)">' + _ssEsc + '</span>&rdquo;</p>'
      + '<p style="font-size:0.85rem;color:var(--text-dim);margin-bottom:0.9rem">Want to look across your other manufacturers and eras?</p>'
      + '<button onclick="_triggerCrossScopeSearch()" style="padding:0.55rem 1rem;border-radius:7px;border:1px solid var(--border);background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-size:0.9rem;font-weight:600;cursor:pointer">Search across all your eras</button>'
      + '</div>')
    : '';

  const emptyHtml = isMobile
    ? (_crossScopeBanner || '<div style="text-align:center;padding:3rem 1rem;color:var(--text-dim)"><div style="font-size:2.5rem;margin-bottom:0.5rem">🔍</div><p>No items match your filters</p></div>')
    : '<tr><td colspan="' + (state.filters.owned ? _collColSpan() : 9) + '">' + (_crossScopeBanner || '<div class="empty-state"><div class="empty-icon">🔍</div><p>No items match your filters</p><p style="font-size:0.8rem;color:var(--text-dim);margin-top:0.25rem">Try clearing some filters</p></div>') + '</td></tr>';

  if (isMobile) {
    let _ephCardsHtml = '';
    if (_ephemeraRows.length) {
      _ephCardsHtml = _ephemeraRows.map(r => {
        if (r._divider) return '<div style="font-size:0.72rem;font-weight:600;letter-spacing:0.1em;color:'+r.color+';text-transform:uppercase;padding:0.6rem 0 0.2rem;border-top:2px solid '+r.color+'33;margin-top:0.5rem">'+r.label+'</div>';
        const it = r.item;
        const val = it.estValue ? '$'+parseFloat(it.estValue).toLocaleString() : '';
        return '<div class="browse-card" onclick="openEphemeraDetail(\''+_rrAttrArg(r.tabId)+'\','+_rrAttrArg(it.row)+')" style="border-left:3px solid '+r.color+';cursor:pointer">'
          +'<div class="browse-card-row"><span style="font-size:0.9rem">'+r.emoji+'</span>'
          +'<span class="browse-card-num" style="color:'+r.color+'">'+rrEsc(it.title || it.itemNum || '—')+'</span>'
          +'<span class="owned-badge badge-owned" style="margin-left:auto">✓</span></div>'
          +'<div class="browse-card-sub">'+r.label+(it.year?' · '+rrEsc(it.year):'')+(val?' · '+val:'')+'</div>'
          +'</div>';
      }).join('');
    }
    if (cardsEl) cardsEl.innerHTML = (rowsHtml.join('') || emptyHtml) + _ephCardsHtml;
    // v0.9.1025: fill the row thumbnails (cached file-id per item, so Drive
    // is asked once per item ever — same helper the dashboard uses).
    rrFillRowThumbs(_collThumbJobs);   // 2026-10-31: moved word for word into rrFillRowThumbs (the Workbench's Bench list fills its photos the same way)
  } else {
    // v0.9.986: single-section view shows its typed train-store rows + the
    // section's own rows; the "no items" banner only when BOTH are empty.
    tbody.innerHTML = _collSecFiltered
      ? ((rowsHtml.join('') + _ephRowsHtml) || emptyHtml)
      : (rowsHtml.join('') || emptyHtml) + _ephRowsHtml;
  }
  // Async: load thumbnails for My Collection view
  if (state.filters.owned) {
    pageData.forEach(function(item) {
      if (item._setFold) return;                       // folded set header has no thumbnail
      // v0.9.1123 (Brad's missing thumbnails), cause 1: this pass still used a
      // strict findPD against the CATALOG row's variation, while the item is
      // saved with a blank one — so every adopted row (v0.9.1120) resolved to
      // nothing and silently skipped its picture. Same resolver as the filter,
      // the sorter and the renderer now.
      if (rrIsSample(item)) return;                    // v0.9.1871: a tour sample has no photos — never look one up by its number
      const pd2 = _rrPdForRow(item);
      if (!pd2 || !pd2.owned) return;
      const thumbEl = document.getElementById('thumb-' + _rrRowDomKey(item));
      if (!thumbEl) return;
      // cause 2: photos can be filed in the item's Drive folder while the
      // sheet's photo-link cell is still blank. The detail page already falls
      // back to the folder; the list now does too (find-only — never creates).
      // v0.9.1197: the ONE photo resolver (drive.js rrPhotoFolderFor).
      const _linkP = (typeof rrPhotoFolderFor === 'function')
        ? rrPhotoFolderFor(pd2, _displayItemNum(item))
        : Promise.resolve(pd2.photoItem || '');
      _linkP.then(function (_link) {
      // v0.9.1682: no folder → the stock photo thumbnail (STOCK tag on it)
      // when the user chose one; same for an empty folder below.
      if (!_link) { if (typeof window._stockThumb === 'function') window._stockThumb(pd2, 'thumb-' + _rrRowDomKey(item)); return; }
      ((typeof rrFolderPhotosOnce === 'function') ? rrFolderPhotosOnce(_link) : driveGetFolderPhotos(_link)).then(function(photos) {   // emptycam: ONE read shared with the camera
        if (photos && photos.length > 0) {
          const fileId = photos[0].id;
          const el = document.getElementById('thumb-' + _rrRowDomKey(item));
          if (el) {
            const img = document.createElement('img');
            // v0.9.1806: size + fit come from .rr-row-thumb (app.css) — the ONE place.
            el.innerHTML = '';
            el.appendChild(img);
            loadDriveThumb(fileId, img, el, (photos[0] && photos[0].thumbnailLink) || null, 'lo');
          }
        } else {
          if (typeof window._stockThumb === 'function' && window._stockThumb(pd2, 'thumb-' + _rrRowDomKey(item))) return;   // v0.9.1682
          const el = document.getElementById('thumb-' + _rrRowDomKey(item));
          if (el) el.innerHTML = '<span style="display:flex;align-items:center;justify-content:center;height:100%"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.35"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg></span>';
        }
      });
      });
    });
  }
  // v0.9.985 (Brad): the bar is now a section FILTER, not a scroll shortcut —
  // each chip shows ONLY that part of the collection (Trains / Catalogs /
  // Paper Items / …), with "All" bringing back the old combined list. The
  // chip list comes from _collAllSections (captured before filtering), so
  // every section stays clickable no matter which one is active.
  (function() {
    var wrapEl = document.querySelector('.browse-table-wrap');
    var bar = document.getElementById('coll-jump-bar');
    var sections = _collAllSections || [];
    // v0.9.1545: this row used to disappear entirely when a collection had no
    // catalogs or paper items — and it carries the fill-a-column button, which
    // every collection needs. Show it whenever we are looking at MY COLLECTION
    // on a desktop; the Show chips simply sit it out when there is nothing to
    // show. (v0.9.1558: Edit Headers left this row for the \u270E on the headings.)
    if (!state.filters.owned || isMobile) { if (bar) bar.style.display = 'none'; return; }
    if (!bar && wrapEl && wrapEl.parentNode) {
      bar = document.createElement('div');
      bar.id = 'coll-jump-bar';
      wrapEl.parentNode.insertBefore(bar, wrapEl);
    }
    if (!bar) return;
    // v0.9.1545 (Brad): the columns control moved down here, onto the row
    // above the table it edits, shaped like the chips beside it. It used to
    // sit top-right beside Share, three feet from the headings it changes.
    bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:0.4rem;align-items:center;margin:0 0 0.5rem';
    // v0.9.1878: the lit chip is the section the rows above came from — the
    // chosen chip, moved by the Type pill when the pill names another section
    // (rrCollShowSection, the one decider the list-builder used).
    var _active = rrCollShowSection(state._collSection || 'trains', state.filters.type);
    function _chip(key, label, color) {
      var on = (_active === key);
      return '<button onclick="_collSectionSet(\'' + key + '\')" style="'
        + 'padding:0.25rem 0.7rem;border-radius:999px;font-size:0.72rem;font-weight:600;cursor:pointer;font-family:var(--font-body);'
        + 'border:1.5px solid ' + color + ';'
        + 'color:' + (on ? '#fff' : color) + ';'
        + 'background:' + (on ? color : 'var(--surface2)') + '">'
        + label + '</button>';
    }
    var _showChips = sections.length
      ? ('<span style="font-size:0.68rem;letter-spacing:0.08em;color:var(--text-dim);text-transform:uppercase;margin-right:0.2rem">Show:</span>'
        + _chip('trains', 'Trains', '#2980b9')
        + sections.map(function(sec) {
            return _chip(sec.key, sec.label.replace(/^[^A-Za-z0-9]+\s*/, ''), sec.color);
          }).join('')
        + _chip('all', 'All', '#7f8c8d'))
      : '';
    bar.innerHTML = _showChips
      // v0.9.1558 (Brad): "get rid of the edit headers button, leave the
      // pencil icon next to actions", then "move the fill column button to
      // between add and done when edit is selected." Both controls now live
      // ON the headings they act upon — see _renderCollectionHeader. This row
      // is back to being the Show chips and nothing else.
      ;
  })();

  // v0.9.812: load ephemera thumbnails — the eph-thumb span was rendered but
  // never populated (always an empty gray box). Same folder-photo approach as
  // the item thumbs above; hides itself if the folder is empty/unreadable.
  if (state.filters.owned && _ephemeraRows.length) {
    _ephemeraRows.forEach(function(r) {
      if (!r._eph || !r.item || !r.item.photoLink) return;
      var _tid = 'eph-thumb-' + r.tabId + '-' + r.item.row;
      // emptycam (2026-12-01): the paper item's 📷 starts hidden too — the same folder read shows it
      var _ecKey = 'eph-' + r.tabId + '-' + r.item.row;
      if (typeof rrCamReveal === 'function') rrCamReveal(_ecKey, r.item.photoLink);
      if (!document.getElementById(_tid)) return;
      ((typeof rrFolderPhotosOnce === 'function') ? rrFolderPhotosOnce(r.item.photoLink) : driveGetFolderPhotos(r.item.photoLink)).then(function(photos) {
        var el = document.getElementById(_tid);
        if (!el) return;
        if (photos && photos.length > 0) {
          var img = document.createElement('img');
          img.style.cssText = 'width:34px;height:34px;object-fit:cover;border-radius:4px';
          el.innerHTML = '';
          el.appendChild(img);
          loadDriveThumb(photos[0].id, img, el);
        } else {
          el.style.display = 'none';
        }
      }).catch(function() {
        var el = document.getElementById(_tid);
        if (el) el.style.display = 'none';
      });
    });
  }

  // Async: check which owned items have photos and reveal their camera icons
  if (state.filters.owned) {
    pageData.forEach(function(item) {
      if (item._setFold) return;
      // v0.9.1123: the camera-icon pass had BOTH of the thumbnail bugs — a
      // strict findPD against the catalog row's variation, and a hard bail on
      // a blank photo-link cell. Same resolver, same find-only fallback (the
      // folder id is cached by the thumbnail pass, so this costs nothing new).
      if (rrIsSample(item)) return;                    // v0.9.1871: same — a sample never looks for a folder
      const pd2 = _rrPdForRow(item);
      if (!pd2 || !pd2.owned) return;
      // emptycam (2026-12-01): EVERY camera of this row — the list, the phone card, the
      // column view — is marked data-rr-hascam and starts hidden; one folder read shows them all.
      const _camKey = _rrRowDomKey(item);
      if (!document.querySelector('[data-rr-hascam="' + String(_camKey).replace(/["\\]/g, '\\$&') + '"]')) return;
      // v0.9.1197: the ONE photo resolver (drive.js rrPhotoFolderFor).
      const _camLinkP = (typeof rrPhotoFolderFor === 'function')
        ? rrPhotoFolderFor(pd2, _displayItemNum(item))
        : Promise.resolve(pd2.photoItem || '');
      _camLinkP.then(function (_camLink) {
        if (!_camLink) return;
        if (typeof rrCamReveal === 'function') rrCamReveal(_camKey, _camLink, (typeof rrThumbKnown === 'function') && rrThumbKnown(pd2));
      });
    });
  }

  // Pagination — only render when there are multiple pages of main items.
  // Filters out the previously-shown page "0" when total === 0, and hides
  // the pager entirely on a single-page result.
  const paginEl = document.getElementById('pagination-btns');
  // v0.9.986: sections paginate their own train-store rows normally.
  // listtop (2026-11-29): ONE builder (rrPagerHtml) — the bottom pager and My Collection's
  // top pager (rrListTop) are drawn from it, so the two can never disagree.
  paginEl.innerHTML = rrPagerHtml(pages, false);
  window._rrListPages = pages;
  // v0.9.985 (perf): render finished — remember what it was built from, so an
  // unchanged revisit can skip all of the above (see the check at the top).
  try { window._rrBrowseSig = window._rrBrowseSigPending || null; } catch (eSig2) {}

  // v0.9.1544: the table may now be a different width — re-measure the pinned bar.
  try { setTimeout(rrStickyHScroll, 40); } catch (e) {}
  try { rrListTop(); setTimeout(rrListTop, 40); } catch (e) {}   // listtop: the pinned top of My Collection follows every render
}

function goPage(p) { state.currentPage = p; renderBrowse(); document.getElementById('main-content').scrollTop = 0; }

// ── listtop (2026-11-29, PLAN_2026-11-29_LIST_TOP_BAR.md) ────────────────────
// Customer Tony (Cyg Van): a heading that stays put, the buttons in reach, page
// numbers at the top. On My Collection the title row (page name, Add, Share,
// Filters on a phone) is PINNED to the top of the scrolling area (app.css
// #page-browse.rr-coll-pin > .page-title); under it the top pager, and on a
// computer a copy of the column titles that shows only while the real ones are
// scrolled away. Measured 2026-11-29: the real titles never stayed — they sit in
// .browse-table-wrap, which scrolls sideways, and a pinned heading inside a
// sideways-scrolling box sticks to that box, not the screen (the same reason
// rrStickyHScroll pins the sideways scrollbar). Words: RR_LIST_TOP (config file).

// THE page-number builder — the bottom pager and the top pager both come from here.
// compact = the phone's short form: ‹ Page 2 of 3 ›.
function rrPagerHtml(pages, compact) {
  if (!(pages > 1)) return '';
  var W = RR_LIST_TOP;   // the config file: the one place these words live
  var cur = state.currentPage || 1, btns = '';
  if (cur > 1) btns += '<button aria-label="' + W.prev + '" class="page-btn" onclick="goPage(' + (cur - 1) + ')">‹</button>';
  if (compact) {
    btns += '<span class="rr-pager-of">' + W.of.replace('{n}', cur).replace('{total}', pages) + '</span>';
  } else {
    var range = [1].concat(Array.from({ length: pages }, function (_, i) { return i + 1; }).filter(function (p) { return Math.abs(p - cur) <= 2; }), [pages]);
    range.filter(function (p, i, a) { return p >= 1 && a.indexOf(p) === i; }).sort(function (a, b) { return a - b; }).forEach(function (p, i, arr) {
      if (i > 0 && arr[i - 1] < p - 1) btns += '<span style="padding:0 4px;color:var(--text-dim)">…</span>';
      btns += '<button class="page-btn ' + (p === cur ? 'active' : '') + '" onclick="goPage(' + p + ')">' + p + '</button>';
    });
  }
  if (cur < pages) btns += '<button aria-label="' + W.next + '" class="page-btn" onclick="goPage(' + (cur + 1) + ')">›</button>';
  return btns;
}
if (typeof window !== 'undefined') window.rrPagerHtml = rrPagerHtml;

var _rrListTopWired = false;
function _rrListTopParts(title) {
  var pager = document.getElementById('rr-top-pager');
  if (!pager) {
    pager = document.createElement('div');
    pager.id = 'rr-top-pager';
    pager.className = 'pagination-btns rr-top-pager';
    title.appendChild(pager);
  }
  var pin = document.getElementById('rr-pin-titles');
  if (!pin) {
    pin = document.createElement('div');
    pin.id = 'rr-pin-titles';
    pin.setAttribute('aria-hidden', 'true');   // a copy of the real titles; the real ones stay the readable ones
    // NOT class item-table: every '#page-browse .item-table …' lookup (the header writer's theadSel
    // above all) must keep finding the REAL table, never this copy.
    pin.innerHTML = '<table class="rr-pin-table"><thead></thead></table>';
    title.appendChild(pin);
  }
  return { pager: pager, pin: pin };
}
function rrListTop() {
  try {
    var page = document.getElementById('page-browse');
    var title = page && page.querySelector(':scope > .page-title');
    var mc = document.getElementById('main-content');
    if (!page || !title || !mc) return;
    var on = !!(state.filters && state.filters.owned) && (state._browseTab || 'items') === 'items' && page.classList.contains('active');
    page.classList.toggle('rr-coll-pin', on);
    var parts = _rrListTopParts(title);
    var phone = (typeof rrIsPhone === 'function') && rrIsPhone();
    page.classList.toggle('rr-pin-phone', on && phone);   // phone: the short pager shares the title's line (app.css)
    // the top pager: the same builder as the bottom one; compact on a phone
    var pages = window._rrListPages || 0;
    var ph = on ? rrPagerHtml(pages, phone) : '';
    if (parts.pager.getAttribute('data-html') !== ph) { parts.pager.innerHTML = ph; parts.pager.setAttribute('data-html', ph); }
    parts.pager.style.display = ph ? '' : 'none';
    if (!_rrListTopWired) {
      _rrListTopWired = true;
      mc.addEventListener('scroll', function () { rrListTop(); }, { passive: true });
      window.addEventListener('resize', function () { rrListTop(); });
    }
    _rrPinTitlesSync(on && !phone, title, parts.pin);
    // keep-my-place / any scrollIntoView lands BELOW the pinned area, never under it
    var _pinH = (parts.pin.style.display === 'block') ? parts.pin.getBoundingClientRect().height : 0;
    mc.style.scrollPaddingTop = on ? Math.ceil(title.getBoundingClientRect().height + _pinH) + 'px' : '';
    // swaponce (2026-11-30): the one-time Item # / MFR # swap card, for the one member it is for (swap-once.js)
    if (typeof rrSwapOnceOffer === 'function') rrSwapOnceOffer();
  } catch (e) {}
}
if (typeof window !== 'undefined') window.rrListTop = rrListTop;

// The copy of the column titles: shown only while the real ones are scrolled
// under the pinned row. Built from the real title cells (their own onclick sorts),
// each column as wide as the real one, following the table when it scrolls sideways.
// Not while the columns are being edited (dragging lives on the real titles).
function _rrPinTitlesSync(allowed, title, pin) {
  var wrap = document.querySelector('#page-browse .browse-table-wrap');
  var realTable = wrap && wrap.querySelector('table.item-table');
  var real = realTable && realTable.querySelector('thead');
  var editing = (typeof rrTableEditOn === 'function') && rrTableEditOn('collection');
  var ok = allowed && real && real.offsetParent !== null && !editing && document.getElementById('page-browse').classList.contains('active');
  var shown = pin.style.display === 'block';
  if (ok) {
    // The copy hangs BELOW the pinned row, out of the page flow (app.css position:absolute), so
    // showing it never changes the row's height — one edge, the row's bottom, both ways
    // (review 2026-11-29, M2: in the flow it moved the list ~50 px and flickered without scroll anchoring).
    ok = real.getBoundingClientRect().bottom <= title.getBoundingClientRect().bottom + 1;
  }
  if (!ok) { if (shown) pin.style.display = 'none'; return; }
  var cloneHead = pin.querySelector('thead');
  var html = real.innerHTML;
  if (pin.getAttribute('data-src') !== html) {
    cloneHead.innerHTML = html;
    pin.setAttribute('data-src', html);
    // a copy to LOOK at and sort by: no buttons (the ✎ column editor works on the real titles —
    // review 2026-11-29, M3) and nothing a keyboard can land on inside aria-hidden (S2)
    Array.prototype.forEach.call(cloneHead.querySelectorAll('button'), function (b) { b.remove(); });
    Array.prototype.forEach.call(cloneHead.querySelectorAll('[tabindex], a, input, select'), function (el) { el.setAttribute('tabindex', '-1'); });
    // a sort from the copy shows the top of the newly sorted list
    Array.prototype.forEach.call(cloneHead.querySelectorAll('th[onclick]'), function (th) {
      th.addEventListener('click', function () {
        setTimeout(function () { var w = document.querySelector('#page-browse .browse-table-wrap'); if (w) try { w.scrollIntoView({ block: 'start' }); } catch (e) {} }, 0);
      });
    });
  }
  pin.style.display = 'block';
  // line it up with the table: same left edge, same width, same column widths
  var wr = wrap.getBoundingClientRect(), tr = title.getBoundingClientRect();
  pin.style.left = Math.round(wr.left - tr.left) + 'px';
  pin.style.width = Math.round(wr.width) + 'px';
  var cloneTable = pin.querySelector('table');
  cloneTable.style.width = realTable.getBoundingClientRect().width + 'px';
  var rs = real.querySelectorAll('th'), cs = cloneHead.querySelectorAll('th');
  for (var i = 0; i < rs.length && i < cs.length; i++) {
    var w = rs[i].getBoundingClientRect().width + 'px';
    cs[i].style.width = w; cs[i].style.minWidth = w; cs[i].style.maxWidth = w; cs[i].style.boxSizing = 'border-box';
  }
  pin.scrollLeft = wrap.scrollLeft;
  if (!wrap._rrPinWired) {
    wrap._rrPinWired = true;
    wrap.addEventListener('scroll', function () { var p = document.getElementById('rr-pin-titles'); if (p) p.scrollLeft = wrap.scrollLeft; }, { passive: true });
  }
}

// ── Phone filter sheet (v0.9.1025, Brad) ────────────────────────────────
// On phones the filter block (maker/scale/era/type chips + search) ate a
// third of the screen. It now lives behind a "Filters" button next to Add
// and Share: the sheet MOVES the real filter DOM in and puts it back on
// close, so every existing control keeps working exactly as it did — no
// duplicate markup, no re-wiring.
function _rrFilterSheetOpen() {
  var row = document.getElementById('hierarchy-chip-row');
  if (!row || document.getElementById('rr-filter-sheet')) return;
  var home = document.createElement('div');
  home.id = 'rr-filter-home';
  home.style.display = 'none';
  row.parentNode.insertBefore(home, row);          // bookmark the spot

  var ov = document.createElement('div');
  ov.id = 'rr-filter-sheet';
  ov.style.cssText = 'position:fixed;inset:0;z-index:99940;background:rgba(0,0,0,0.55);display:flex;align-items:flex-end;justify-content:center';
  // 2026-11-14 (Lars, iPhone: "The filter pop-up view is mostly blocked"): the
  // panel's height is in app.css (#rr-filter-panel), where the phone rule ends
  // it ABOVE the bottom bar's measured cover — .main sits below the bar.
  ov.innerHTML = '<div id="rr-filter-panel" style="background:var(--surface);border-radius:16px 16px 0 0;width:100%;overflow-y:auto;padding:0.9rem 0.9rem 1.1rem">'
    + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.7rem">'
    +   '<strong style="font-family:var(--font-head);font-size:0.95rem;letter-spacing:0.06em;text-transform:uppercase;color:var(--text)">Filters</strong>'
    +   '<button aria-label="Close" onclick="_rrFilterSheetClose()" style="background:none;border:none;color:var(--text-dim);font-size:1.5rem;line-height:1;cursor:pointer;padding:0 0.3rem">\u00d7</button>'
    + '</div>'
    + '<div id="rr-filter-slot"></div>'
    + '<button onclick="_rrFilterSheetClose()" style="width:100%;margin-top:0.9rem;padding:0.75rem;border-radius:10px;border:none;background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-weight:700;font-size:0.95rem;cursor:pointer">Show results</button>'
    + '</div>';
  // v0.9.1791: the backdrop close is gone — Back is already wired for this one.
  // v0.9.1028 (Brad): mount inside .main — the LIGHT theme palette is scoped
  // to .main, so a sheet parked on <body> rendered in the dark palette.
  (document.querySelector('.main') || document.body).appendChild(ov);
  var slot = document.getElementById('rr-filter-slot');
  row.style.display = '';                          // it is hidden on phones by CSS
  row.classList.add('rr-in-sheet');
  slot.appendChild(row);
  if (window.BackStack && BackStack.wire) BackStack.wire(ov);
}
function _rrFilterSheetClose() {
  var ov = document.getElementById('rr-filter-sheet');
  var row = document.getElementById('hierarchy-chip-row');
  var home = document.getElementById('rr-filter-home');
  if (row && home && home.parentNode) {
    row.classList.remove('rr-in-sheet');
    row.style.display = '';
    home.parentNode.insertBefore(row, home);
    home.remove();
  }
  if (ov) ov.remove();
}
// Put a "Filters" button in the page title, left of Add / Share (phones only).
// ══ 2026-11-07 (audit finding 18, iPad 810 px wide) ═══════════════════════════
// The "Please select a filter…" prompt sits in a cell that spans the catalog
// table, and the table is wider than the pane on an iPad in portrait (it scrolls
// sideways, scrollbar hidden). The prompt box centred itself on the TABLE, so
// the right half of its words was off the edge ("…viewing the ca"). Now the
// box is pinned to the left edge of the pane (sticky) and made exactly as
// wide as what is visible, here and again whenever the window changes size.
// ONE place; renderBrowse calls it right after it paints the prompt.
function _rrCatalogPromptFit() {
  var td = document.getElementById('rr-catalog-prompt-td');
  if (!td) return;
  var box = td.firstElementChild;
  var wrap = td.closest ? td.closest('.browse-table-wrap') : null;
  if (!box || !wrap) return;
  var w = wrap.clientWidth || 0;
  if (!w) return;
  try { var cs = getComputedStyle(td); w -= (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) + (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.borderRightWidth) || 0) + 1; } catch (e) {}   // the cell's own padding and borders, and a pixel to spare
  if (w <= 0) return;
  box.style.position = 'sticky';
  box.style.left = '0';
  box.style.boxSizing = 'border-box';
  box.style.width = w + 'px';
}
function _rrFilterBtnSync() {
  var title = document.querySelector('#page-browse > .page-title');
  if (!title) return;
  // 2026-11-15 (filterbtn, found by the filtersheet review): THE phone test,
  // rrIsPhone() — narrow, OR short with a touch screen — the same two clauses
  // as the stylesheet's phone block that hides the inline filter row. Width
  // alone left a phone on its SIDE with the row hidden and no button: no
  // filters, no search box. (v0.9.2032's rule: never `innerWidth <= 640`.)
  var phone = false;
  try { phone = (typeof rrIsPhone === 'function') ? rrIsPhone() : (window.innerWidth || 0) <= RR_PHONE.maxWidth; } catch (e) { phone = false; }
  var btn = document.getElementById('rr-filter-btn');
  if (!phone) { if (btn) btn.parentNode.remove(); _rrShownOfPaint(); return; }
  if (!btn) {
    var host = title.querySelector('.qa-tr-actions') || title.lastElementChild || title;
    var wrap = document.createElement('span');
    wrap.id = 'rr-filter-wrap';
    btn = document.createElement('button');
    btn.id = 'rr-filter-btn';
    btn.className = 'btn';
    btn.setAttribute('onclick', '_rrFilterSheetOpen()');
    btn.style.cssText = 'display:flex;align-items:center;gap:0.3rem;font-size:0.76rem;padding:0.35rem 0.6rem;min-height:38px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text-mid);font-family:var(--font-body);font-weight:600;border-radius:7px;white-space:nowrap';
    wrap.appendChild(btn);
    host.parentNode.insertBefore(wrap, host);         // sits LEFT of Add / Share
  }
  // 2026-12-26 (filteron, Brad's phone: 3 trains on screen, "226 items" above them and
  // nothing saying a filter was on): the button names what is on, with an \u00d7 beside it.
  var on = _rrFilterWords();
  var words = on.length ? 'Filters: ' + on[0] : 'Filters';
  var more = on.length > 1 ? ' +' + (on.length - 1) : '';
  if (btn.getAttribute('data-words') !== words + more) {
    btn.setAttribute('data-words', words + more);
    btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg><span class="rr-fb-words">' + _rrEscAttr(words) + '</span>' + (more ? '<span>' + more + '</span>' : '');
    if (on.length) btn.setAttribute('aria-label', 'Filters on: ' + on.join(', ')); else btn.removeAttribute('aria-label');
    btn.parentNode.classList.toggle('rr-fb-on', !!on.length);
    var x = document.getElementById('rr-filter-clear');
    if (!on.length && x) x.remove();
    if (on.length && !x) {
      x = document.createElement('button');
      x.id = 'rr-filter-clear'; x.type = 'button'; x.title = 'Clear all filters';
      x.setAttribute('aria-label', 'Clear all filters');
      x.setAttribute('onclick', '_rrFilterClearAll()');
      x.textContent = '\u00d7';
      btn.parentNode.appendChild(x);
    }
  }
  _rrShownOfPaint();
}
// What is narrowing the list, in words: the chip row's own pills, then the search box
// (on a phone it is inside the Filters window too).
function _rrFilterWords() {
  var on = (window._rrFiltersOn || []).slice();
  var q = '';
  try { q = (state._browseTab || 'items') === 'items' ? String(state.filters.search || '').trim() : ''; } catch (e) {}
  if (q) on.push('\u201c' + q + '\u201d');
  return on;
}
// The phone's title: "3 of 226 items" while something is on. A computer keeps its title
// (its filter row is on the page). Rows that are not in the whole number (paper,
// catalogs, instruction sheets) are never counted as part "of" it.
function _rrShownOfPaint() {
  var el = document.getElementById('rr-shown-of'), d = window._rrShown;
  if (!el || !d) return;
  var on = document.getElementById('rr-filter-btn') ? _rrFilterWords() : [];
  var justGroup = !!d.grp && on.length === 1;       // a dashboard card's title says it already
  var mine = on.length && !justGroup;
  el.innerHTML = !mine ? d.grp
    : (d.others || d.n > d.all) ? d.n.toLocaleString() + ' shown \u00b7 '
    : d.n.toLocaleString() + ' of ';
  var pc = document.getElementById('rr-title-pieces');
  if (pc) pc.style.display = mine ? 'none' : '';
}
function _rrFilterClearAll() {
  var inp = document.getElementById('browse-search'), x = document.getElementById('browse-search-clear');
  if (inp) inp.value = '';
  if (x) x.style.display = 'none';
  if (String(state.filters.search || '') && typeof onPageSearch === 'function') onPageSearch('', 'browse');
  _clearHierarchyFilters();
  var btn = document.getElementById('rr-filter-btn'); if (btn) btn.focus();
}
if (typeof window !== 'undefined') {
  window._rrFilterSheetOpen = _rrFilterSheetOpen;
  window._rrFilterSheetClose = _rrFilterSheetClose;
  window._rrFilterBtnSync = _rrFilterBtnSync;
  window._rrFilterClearAll = _rrFilterClearAll;
  window._rrCatalogPromptFit = _rrCatalogPromptFit;
  window.addEventListener('resize', function () { try { _rrFilterBtnSync(); } catch (e) {} try { _rrCatalogPromptFit(); } catch (e) {} });
}

// v0.9.1546: show the search box's \u00d7 only when there is something to clear.
if (typeof window !== 'undefined') {
  document.addEventListener('input', function (e) {
    if (!e.target || e.target.id !== 'browse-search') return;
    var x = document.getElementById('browse-search-clear');
    if (x) x.style.display = e.target.value ? 'inline-flex' : 'none';   // v0.9.1660 (Brad): 'block' rendered the × below the box
  });
}

// ── v0.9.1806 (Brad: "do it all now") — hover a row thumbnail, see it big ──
// Desktop mouse only: a phone has no hover, and a tap must keep opening the
// item. ONE delegated listener for every .rr-row-thumb in every list, so a
// re-rendered table needs no re-wiring. The preview never takes a click
// (pointer-events:none in app.css) and follows the pointer, flipping to the
// other side near the window edge so it is never cut off.
(function () {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  var _canHover = false;
  try { _canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) {}
  if (!_canHover) return;
  var box = null, cur = null;
  function _box() {
    if (box) return box;
    box = document.createElement('div');
    box.id = 'rr-thumb-preview';
    box.innerHTML = '<img alt="">';
    // v0.9.1807: it was placed while its picture was still loading (14 px
    // tall), so a tall picture on a row near the bottom ran off the screen.
    // Place it again once the picture has its real size.
    box.firstChild.onload = function () { _place(null); };
    document.body.appendChild(box);
    return box;
  }
  var _lastEv = null;
  function _place(e) {
    if (e) _lastEv = e;
    e = e || _lastEv;
    if (!e || !box || box.style.display !== 'block') return;
    var w = box.offsetWidth, h = box.offsetHeight, pad = 18;
    var x = e.clientX + pad, y = e.clientY + pad;
    if (x + w > window.innerWidth - 8) x = e.clientX - w - pad;
    if (y + h > window.innerHeight - 8) y = Math.max(8, window.innerHeight - h - 8);
    box.style.left = Math.max(8, x) + 'px';
    box.style.top = y + 'px';
  }
  function _hide() { if (box) box.style.display = 'none'; cur = null; }
  window.rrThumbPreviewHide = _hide;
  document.addEventListener('mouseover', function (e) {
    var img = e.target && e.target.closest ? e.target.closest('.rr-row-thumb img') : null;
    if (!img) { if (cur) _hide(); return; }
    if (img === cur) return;
    var src = img.currentSrc || img.src;
    if (!src || img.naturalWidth === 0) return;          // still loading, or failed — nothing to show
    cur = img;
    var b = _box();
    b.firstChild.src = src;
    b.style.display = 'block';
    _place(e);
  }, true);
  document.addEventListener('mousemove', _place, true);
  document.addEventListener('scroll', _hide, true);
  document.addEventListener('click', _hide, true);      // the row opens its item — take the preview down
  window.addEventListener('blur', _hide);
})();
