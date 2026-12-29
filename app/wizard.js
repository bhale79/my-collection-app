// Session 118 Phase E1: display-only helper that returns the short bucket label for a master item
// (Steam, Diesel, Boxcar, etc.) when type-groups.js is loaded; otherwise falls back to raw itemType.
// Used in suggestion cards, photo headers, and detail panels — does NOT change matching/save logic.
function _typeLabel(m){ return (typeof getTypeBucketLabel === 'function') ? getTypeBucketLabel(m) : ((m && m.itemType) || ''); }

// Bug 10 (Session 154): compose "Road Name — Description" for banners and
// item cards so users see the road (e.g. "Norfolk Southern — 50' Dbl. Door
// Plugged Box Car"). Skips the prefix when the road is already inside the
// description, and falls back to whichever piece is present.
function _composeRoadDesc(m) {
  if (!m) return '';
  var rd = String(m.roadName || '').trim();
  var ds = String(m.description || _typeLabel(m) || '').trim();
  if (rd && ds && ds.toLowerCase().indexOf(rd.toLowerCase()) === -1) return rd + ' \u2014 ' + ds;
  return ds || rd;
}

// Picker state — declared at top so available to all onclick handlers
// ── _pickerStepId / _pickerViewKey state moved to wizard-photos.js (Session 110, Chunk 4) ──

// v0.9.1241 (Brad): a step's example must be an example of what the step is
// asking for. "Title of this Dealer Display Poster" was showing
// "e.g. 1957 Advance Catalog" — a different kind of paper entirely — because
// the title followed the chosen paper type and the placeholder was a fixed
// string written for catalogs. A placeholder may now be a function of the
// answers so far, exactly like a title.
function _wizPlaceholder(s) {
  if (!s) return '';
  var p = s.placeholder;
  try { if (typeof p === 'function') p = p((typeof wizard !== 'undefined' && wizard.data) || {}); }
  catch (e) { return ''; }
  return String(p == null ? '' : p).replace(/"/g, '&quot;');
}
window._wizPlaceholder = _wizPlaceholder;

// ── Facts the catalog already knows (v0.9.1237) ────────────────────────
// These used to be whole steps of their own — see the note where they were
// removed in wizard-steps.js. They are shown beside the item's description on
// Condition & Details instead: same information, no extra tap.
//
// A table rather than two if-statements, so the next era that carries a fact
// worth showing is one line here and nothing else.
var _CD_ERA_FACTS = [
  { era: 'atlas',   field: 'trackPower', label: 'Track / Power' },
  { prefix: 'mth_', field: 'category',   label: 'Product line'  }
];
function _cdEraFacts(master, era) {
  era = String(era || '');
  if (!master) return [];
  return _CD_ERA_FACTS.filter(function (f) {
    if (f.era && era !== f.era) return false;
    if (f.prefix && era.indexOf(f.prefix) !== 0) return false;
    return !!String(master[f.field] || '').trim();
  }).map(function (f) {
    return { label: f.label, value: String(master[f.field]).trim() };
  });
}
window._cdEraFacts = _cdEraFacts;

// ── How big is the wizard box? ONE answer. ──────────────────────────────
// v0.9.1232 (Brad): "the add step needs to be as wide as it can on the desktop
// to minimize scrolling down."
//
// The box was pinned to 520 × 580 by two inline styles in renderWizardStep —
// the same box on a phone and on a 27-inch monitor. On a 1080p desktop that is
// roughly a quarter of the width and half the height, and everything past
// 580px scrolled inside it.
//
// It was pinned in TWO places, which is the part worth remembering: the phone
// keyboard guard (_kbApply) also wrote 580 as its "keyboard is down again"
// height. visualViewport fires on DESKTOP window resizes too, so any desktop
// height set in renderWizardStep would have been quietly stamped back to 580
// the first time Brad resized his window. One fact, two readers, disagreeing —
// the same shape as every bug of 07-30/31. Both now ask this.
//
// The box stays a FIXED size per step rather than hugging its content: that is
// deliberate and predates this change. A box that resizes as you page through
// makes the Next button move under the cursor.
function _wizBoxHeight() {
  var vv = (window.visualViewport && window.visualViewport.height) || window.innerHeight || 800;
  // Phone keyboard up, or any genuinely short viewport: take what is left and
  // keep the footer on screen. This case is why the guard exists — unchanged.
  if (vv < 596) return Math.max(300, Math.round(vv - 16));
  // Desktop: use the screen instead of ignoring it. The cap keeps a very tall
  // monitor from stretching a six-field step down an entire wall.
  if (_wizWide()) return Math.min(Math.round(vv * 0.9), 900);
  // v0.9.1407 (Brad: the grouping question sat below the fold) — a PHONE gets
  // the same courtesy the desktop got above: use the screen. At 390x844 the
  // box was 580px in an 844px window — 260 dead pixels while Engine Only /
  // Engine + Tender scrolled 142px out of sight. 92% of the VISUAL viewport
  // (not dvh, which ignores the keyboard) keeps this inside the keyboard
  // guard above: keyboard up -> vv < 596 -> the short branch already won.
  // Scoped to PHONES so small tablets keep their exact old box.
  // 2026-11-01 (Brad's iPhone: Photo ID / ✕ / Next under the menu bar): a phone's
  // box ends ABOVE the bottom menu bar — the bar's MEASURED cover
  // (back-stack.js rrBottomBarMeasure), never a share of the screen that guesses
  // how tall the bar is. Same space app.css leaves (bar + 23px).
  // 2026-11-25 (phonechecks): "phone" is rrIsPhone() (config.js), the one test —
  // this was the last width-only spelling in the box. Nothing on screen moves:
  // a phone on its side is short, so the vv < 596 branch above already wins.
  if (typeof window.rrIsPhone === 'function' && window.rrIsPhone()) {
    var _bar = (typeof window.rrBottomBarMeasure === 'function') ? window.rrBottomBarMeasure() : 85;
    return Math.max(300, Math.round(Math.min(vv * 0.92, vv - _bar - 23)));
  }
  return 580;   // small tablets — exactly as before
}
window._wizBoxHeight = _wizBoxHeight;

// v0.9.1233: "wide enough to spread out on" is asked in four places now — the
// box height, the modal width, the Condition & Details columns and the
// variation description. It is ONE fact, so it gets one number and one reader.
var WIZ_WIDE_AT = 900;
function _wizWide() { return (window.innerWidth || 0) >= WIZ_WIDE_AT; }
window._wizWide = _wizWide;

// v0.9.1971 (Brad): on a computer every Add step is ONE width, so the box does
// not grow and shrink as you step through. This is that width — the one place
// it is set. _wizOneWidth() is the one place that asks "is this a computer
// with room for it?"; a phone or tablet keeps its own sizes.
var WIZ_STEP_W = 720;
function _wizOneWidth() { return !window.IS_MOBILE_UA && _wizWide(); }
window._wizOneWidth = _wizOneWidth;

// v0.9.1233 (Brad, screenshot of Step 2 of 8): a variation description is one
// attribute per line — "silver rubber stamped numbers", "black stack", "with
// water scoop" — and in a 520px box that turns a two-inch list into a ribbon a
// mile long, using about a third of each line.
//
// The reference book writes these in SECTIONS: a preamble, then ENGINE, then
// TENDER. Brad's call was to keep those whole rather than let the text flow
// freely into columns, so a heading can never sit at the foot of one column
// with its own list starting the next.
//
// A heading is a line in capitals with no lower-case in it. "1952" is not one
// (no letters); "(with RR on the side of the cab under 726)" is not one.
function _wizVarSections(txt) {
  var lines = String(txt == null ? '' : txt).split(/\r?\n/);
  var isHead = function (l) {
    var t = l.trim();
    if (!t || t.length > 32) return false;
    if (!/[A-Z]/.test(t)) return false;
    return !/[a-z]/.test(t);
  };
  var secs = [], cur = null;
  lines.forEach(function (l) {
    if (isHead(l)) { cur = { head: l.trim(), lines: [] }; secs.push(cur); return; }
    if (!cur) { cur = { head: '', lines: [] }; secs.push(cur); }
    cur.lines.push(l);
  });
  // Drop sections that ended up with nothing but blank lines under them.
  return secs.filter(function (sc) {
    return sc.head || sc.lines.join('').trim();
  });
}
window._wizVarSections = _wizVarSections;

// ── ADD ITEM WIZARD ─────────────────────────────────────────────

// Session 159: variation-aware tender helpers — must live at global scope
// so they're available on Step 3 regardless of whether QE Step 1 ever rendered.
window.getTenderCandidates = function(engineNum, pickedVarNum) {
  var out = [];
  var seen = new Set();
  var data = (window.state && state.masterData) || [];
  var engineVars = data.filter(function(m) {
    return String(m.itemNum||'').trim() === String(engineNum||'').trim();
  });
  function tenderForCode(code) {
    if (!code) return null;
    for (var i = 0; i < data.length; i++) {
      var m = data[i];
      var c = String(m.cottCode || m.COTTCode || m['COTT Code'] || '').trim();
      var t = String(m.itemType || m['Item Type'] || '').toLowerCase();
      if (c === code && t.indexOf('tender') !== -1) return m;
    }
    return null;
  }
  engineVars.forEach(function(v) {
    var code = String(v.cottCode || v.COTTCode || v['COTT Code'] || '').trim();
    var slashIdx = code.indexOf('/');
    if (slashIdx < 0) return;
    var prefix = code.match(/^([A-Z]+)/);
    if (!prefix) return;
    var tenderCode = prefix[1] + code.slice(slashIdx + 1);
    var t = tenderForCode(tenderCode);
    if (t) {
      var key = String(t.itemNum).trim();
      if (!seen.has(key)) {
        seen.add(key);
        out.push({
          itemNum: t.itemNum,
          year: t.yearProduced || t['Year Produced'] || '',
          varNum: t.varNum || t['Variation #'] || 1,
          variationSpecific: String(v.varNum || v['Variation #'] || 1) === String(pickedVarNum || ''),
        });
      }
    }
  });
  out.sort(function(a, b) {
    if (a.variationSpecific && !b.variationSpecific) return -1;
    if (!a.variationSpecific && b.variationSpecific) return 1;
    return String(a.itemNum).localeCompare(String(b.itemNum));
  });
  return out;
};

window._pickTender = function(tNum) {
  var known = (typeof getMatchingTenders === 'function')
    ? getMatchingTenders((wizard.data.itemNum||'').trim()) : [];
  wizard.data.tenderMatch = tNum;
  wizard.data.tenderIsNonOriginal = (tNum && tNum !== 'Unknown') && !known.includes(tNum);
  wizard.data._tenderConfirmed = true;
  var modal = document.getElementById('tender-picker-modal');
  if (modal) modal.remove();
  if (typeof renderWizardStep === 'function') renderWizardStep();
};

let wizard = {
  step: 0,
  tab: null,       // 'collection' | 'sold' | 'want'
  data: {},
  steps: [],
  matchedItem: null,
};

// Step definitions per tab
// ── getSteps() (moved to wizard-steps.js — Session 110, Round 1 Chunk 8) ──


// ── v0.9.1034 (Brad's Lionel/Atlas 6-8359, second time round) ─────────────
// Cross-catalog numbers collide: Lionel MPC 6-8359 (Chessie GP-7) and Atlas O
// 6-8359 (Western Maryland hopper) are both real. Several lookups in the
// wizard used to take whichever row came FIRST in the master list, which is
// Atlas — so a Lionel item identified correctly by photo got re-decided into
// an Atlas one a moment later. This is the one place that says what we know
// about the maker and era, and every one of those lookups now asks it.
// Order of confidence: the era the wizard is actually working in, then the
// Manufacturer/Era dropdowns on the search bar, then the maker the identify
// answer stated.
function _wizMasterPrefer() {
  var d = (typeof wizard !== 'undefined' && wizard && wizard.data) ? wizard.data : null;
  if (!d) return null;
  // ── v0.9.1459 (Brad: "on mobile I have Lionel Postwar selected and type 238,
  // it says 1939 steam; on desktop it gives the correct 1964"). No. 238 exists
  // in BOTH the pre-war and postwar catalogs. wizard.data._era is only set for
  // the Want flow, so on an ordinary add this read empty, no era hint reached
  // findMaster, and it returned whichever matching row happened to load FIRST
  // — postwar on one device, pre-war on the other. Not a mobile bug: a missing
  // hint that the two devices resolved differently by luck of load order.
  // The era the user actually picked lives in _currentEra (and in the filter
  // chips), so fall back to those before giving up.
  var era = String(d._era || '').trim();
  // 2026-11-15 (prewarsets): a piece of a CATALOG set is looked up in that
  // set's own catalog, before anything else — the era on screen or a filter
  // must never send a Pre-War set's 2815 to another catalog's 2815.
  if (d._resolvedSet && !d._ownSet && typeof rrSetEra === 'function' && d._resolvedSet._era) era = rrSetEra(d._resolvedSet);
  // v0.9.1501 (task #27): an add that STARTED in the Photo Inbox answers to
  // its photo's tag and nothing else (the v0.9.1488 rule). The two global
  // fallbacks below were the backlog's known offender for inbox adds -- a
  // stale era selector nudging lookups for a photo that never saw it. A
  // tagged photo's era already arrives in d._era via the prefill match; an
  // untagged photo gets NO era nudge at all.
  if (!era && !d._fromInbox && typeof _currentEra !== 'undefined') era = String(_currentEra || '').trim();
  if (!era && !d._fromInbox) {
    try {
      var _af = (typeof rrActiveFilter === 'function') ? rrActiveFilter() : null;
      if (_af && _af.era) era = String(_af.era).trim();
    } catch (eAF) {}
  }
  if (era === 'all') era = '';
  var mfr = String(d._searchFilterManufacturer || '').trim();
  if (!mfr && d._identifyMeta && d._identifyMeta.manufacturer) mfr = String(d._identifyMeta.manufacturer).trim();
  if (!mfr && era && typeof _manufacturerOfEra === 'function') {
    try { mfr = _manufacturerOfEra(era) || ''; } catch (e) {}
  }
  // v0.9.1034b (Brad: "in this case, it says 1973"). The identify answer's YEAR
  // is the strongest hint available when no era has been picked — 1973 rules
  // out every pre-war and postwar catalog on its own, whoever made the thing.
  var year = '';
  [(d._identifyMeta && d._identifyMeta.year), d._identifyYear, d.yearProd, d.manualYear].some(function (v) {
    var m = String(v || '').match(/\d{4}/);
    if (m) { year = m[0]; return true; }
    return false;
  });
  // ── v0.9.1461 (Brad, third pass at No. 238): the Era dropdown on the add
  // screen sets a PERIOD — prewar | postwar | modern — in _searchFilterPeriod.
  // It was never carried here, so _wizPickMasterRow (which scores the
  // candidate rows and feeds the "✓ Found" banner) never saw the one filter
  // the user had actually set, and 238 kept answering 1939 with Postwar on
  // screen. My earlier two attempts fixed real but DIFFERENT lookup paths;
  // this is the one that draws that banner.
  var period = String(d._searchFilterPeriod || '').trim();
  // v0.9.1483: the Scale dropdown joins the hint set (it never had a voice
  // in any lookup before — an O/HO collision resolved by load order).
  var scale = String(d._searchFilterScale || '').trim();
  // v0.9.1463: a period word TYPED in the box ("postwar 238") filters the
  // suggestion list (_effPeriod, wizard-suggestions.js) but never reached
  // this scorer — so the list and the banner could disagree on the same
  // query. The suggestion scan stashes the word in _typedSearchPeriod;
  // an explicit dropdown pick still wins.
  if (!period) period = String(d._typedSearchPeriod || '').trim();
  if (!mfr && !era && !year && !period && !scale) return null;
  return { manufacturer: mfr, era: era, year: year, period: period, scale: scale };
}

// v0.9.1975 (Brad: "why the wrong suggestion when i say its lionel o guage" —
// Photo ID read a stock car's "LT WT 43725" and offered a Marklin HO coach):
// THE Add screen's filters as a picture-reader preference — the same shape the
// Photo Inbox gives its reader (_pinPreferOf: era / eras / manufacturer /
// scale / period / type), so the reader treats a number outside these catalogs
// as unconfirmed. eras = every catalog of the chosen maker that carries the
// chosen scale (rrLineScales knows Pre-War is O and Standard). null when
// nothing is set: an unfiltered Add screen asks a neutral question.
// v0.9.1977 — ONE READER: any screen's filters (maker / scale / period / type)
// as a reader preference, so the Add screen and Research hand the reader the
// same shape. Research calls its era 'pw'; the reader's word is 'postwar'.
function rrReaderPreferFrom(f) {
  f = f || {};
  var mfr = String(f.manufacturer || f.mfr || '').trim();
  var scale = String(f.scale || '').trim();
  var period = String(f.period || '').trim();
  if (period === 'pw') period = 'postwar';
  var type = String(f.type || '').trim();
  if (!mfr && !scale && !period) return type ? { era: '', eras: [], manufacturer: '', scale: '', period: '', type: type, kind: '', _fromFilter: true } : null;
  var norm = function (v) { return String(v || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var eras = [], maker = '', lineEras = [];
  // 2026-11-24 (dashmaker, third review): a maker no catalog TAB is made by
  // (Industrial Rail — named in its rows' own cells on Other O Brands) means the
  // catalogs whose rows name it, and each row must name it too (rowMaker).
  var rowEras = (mfr && typeof rrErasOfRowMaker === 'function') ? rrErasOfRowMaker(mfr) : null;
  try {
    // the item catalogs (REAL_ERA_IDS) — the parts lists are lookup-only
    var _lookupOnly = (typeof LOOKUP_ONLY_ERAS !== 'undefined') ? LOOKUP_ONLY_ERAS : [];
    ((typeof REAL_ERA_IDS !== 'undefined') ? REAL_ERA_IDS : Object.keys(ERAS || {})).forEach(function (k) {
      var e = ERAS[k];
      if (!e || e._isAll || k === 'all' || _lookupOnly.indexOf(k) >= 0) return;
      if (rowEras ? rowEras.indexOf(k) < 0 : (mfr && norm(e.manufacturer) !== norm(mfr))) return;
      if (scale) {
        var sc = (typeof rrLineScales === 'function') ? rrLineScales(k) : [String((typeof ERA_SCALE !== 'undefined' && ERA_SCALE[k]) || '').toLowerCase()];
        if (sc.indexOf(scale.toLowerCase()) < 0) {   // a catalog of no stated scale does not carry O
          // stdmodern (2026-11-08): …but a one-scale line whose rows may be another
          // scale by their own Gauge (Lionel modern's Standard 13100 —
          // rrLineRowScales, app.js) is searched too; each row then answers for
          // itself (rrRowFitsPrefer -> _wizScaleOfRow). It is never the ONE era.
          var rs = (typeof rrLineRowScales === 'function') ? rrLineRowScales(k) : [];
          if (rs.indexOf(scale.toLowerCase()) >= 0) { eras.push(k); if (!maker) maker = e.manufacturer || ''; }
          return;
        }
      }
      eras.push(k); lineEras.push(k);
      if (!maker) maker = e.manufacturer || '';
    });
  } catch (eE) {}
  return { era: lineEras.length === 1 ? lineEras[0] : '', eras: eras, manufacturer: rowEras ? mfr : (maker || mfr), scale: scale, period: period,
           type: type, kind: '', label: '', years: '', _fromFilter: true, rowMaker: rowEras ? mfr : '' };
}
// Does a catalog row fit a reader preference? Its catalog is one of the
// preference's catalogs, and its period / scale agree when the row knows them
// (the same per-row answers _wizRowFitsFilters gives the Add screen).
function rrRowFitsPrefer(m, pref) {
  if (!m || !pref) return true;
  try {
    var es = (pref.eras && pref.eras.length) ? pref.eras : (pref.era ? [pref.era] : []);
    if (es.length && m._era && es.indexOf(m._era) < 0) return false;
    if (!es.length && pref.manufacturer && pref.scale && !pref.rowMaker) return false;   // no catalog of that maker carries that scale (a row-cell maker: each row answers below)
    // dashmaker: a maker named only in row cells — the row itself must name it
    if (pref.rowMaker && typeof rrRowMakerWord === 'function') {
      var _rmN = (typeof _rrMakerWord === 'function') ? _rrMakerWord : function (v) { return String(v || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };   // the ONE maker-name rule (app.js)
      if (_rmN(rrRowMakerWord(m)) !== _rmN(pref.rowMaker) && !(typeof rrRowAlsoSoldBy === 'function' && rrRowAlsoSoldBy(m, pref.rowMaker))) return false;
    }
    if (pref.period) { var rp = _wizPeriodOfRow(m); if (rp && rp !== pref.period) return false; }
    if (pref.scale) { var rs = _wizScaleOfRow(m); if (rs && rs.toLowerCase() !== String(pref.scale).toLowerCase()) return false; }
  } catch (eR) {}
  return true;
}
function _wizReaderPrefer() {
  var d = (typeof wizard !== 'undefined' && wizard && wizard.data) ? wizard.data : null;
  if (!d) return null;
  return rrReaderPreferFrom({ manufacturer: d._searchFilterManufacturer, scale: d._searchFilterScale,
                              period: d._searchFilterPeriod || d._typedSearchPeriod, type: d._searchFilterType });
}
if (typeof window !== 'undefined') { window.rrReaderPreferFrom = rrReaderPreferFrom; window.rrRowFitsPrefer = rrRowFitsPrefer; }
if (typeof window !== 'undefined') window._wizReaderPrefer = _wizReaderPrefer;

// Which of the three collecting periods a 4-digit year falls in. Same
// boundaries the suggestion list and the era filters already use.
function _wizPeriodOfYear(year) {
  var y = parseInt(String(year || '').slice(0, 4), 10);
  if (!y) return '';
  if (y <= 1942) return 'prewar';
  if (y <= 1969) return 'postwar';
  return 'modern';
}

// The period a master row belongs to — by its era tag first, by its printed
// production year otherwise.
function _wizPeriodOfRow(m) {
  if (!m) return '';
  try {
    if (typeof _itemEraPeriod === 'function') {
      var p = _itemEraPeriod(m);
      if (p) return p;
    }
  } catch (e) {}
  var e2 = String(m._era || '');
  if (e2 === 'prewar') return 'prewar';
  if (e2 === 'pw' || e2 === 'pw_ho') return 'postwar';
  // photoid666 (2026-11-12, Brad's Marx 666): a row with NO year in a catalog
  // the period map does not place (_ERA_KEY_TO_PERIOD, browse.js — today Marx
  // O, 1927-2004, and Other O Brands) is of UNKNOWN period, not "modern": the
  // undated Marx 1666 and the windup 666 vanished under Era = Postwar, and a
  // read of 1666 fell through to a part that "fits 666/1666". Unknown ('')
  // fits any Era filter (every caller asks `period && …`).
  return _wizPeriodOfYear(String(m.yearProd || ''));
}
if (typeof window !== 'undefined') window._wizMasterPrefer = _wizMasterPrefer;
if (typeof window !== 'undefined') window._wizPeriodOfRow = _wizPeriodOfRow;   // v0.9.1483: findMaster's period boost reads it

// v0.9.1483: a row's SCALE, by era config — the same source the suggestion
// list's Scale filter has always used (ERA_SCALE[m._era]).
// stdmodern (2026-11-08): a row whose own Gauge names another scale its line
// carries (Lionel's modern 13100, Gauge "Standard") answers that scale — the
// ONE rule, rrRowOwnLineScale (app.js), so the Add screen and the Master
// Catalog agree. Spelled as ERA_SCALE spells it (the drop-down's words).
function _wizScaleOfRow(m) {
  try {
    if (typeof rrRowEraScale === 'function') return rrRowEraScale(m) || '';
    return (m && typeof ERA_SCALE !== 'undefined' && ERA_SCALE[m._era]) || '';
  } catch (e) { return ''; }
}
if (typeof window !== 'undefined') window._wizScaleOfRow = _wizScaleOfRow;

// ── v0.9.1483 (Brad: "do this work for scale too or the other filters? we
// keep running into the first-steam-238-in-load-order issue"): THE shared
// answer to "does this row fit the filters on screen?" — period AND scale.
// (Manufacturer stays with the scorers: per-row maker detection is fuzzy.)
// Every held-match guard and lookup fallback consults this ONE predicate;
// a row with an UNKNOWN scale is never excluded (absence isn't a mismatch).
// ── 2026-11-01 (Brad: "i want the filters to actually filter. if there is no
// 1511 for lionel postwar, nothing shows up"): THE answer to "does this catalog
// row fit what the collector picked" — Manufacturer, Era, Type, Scale (and the
// Road box, on the tabs that show it). Blank = any. The suggestion list, the
// "Found" banner, Next, every step after it, the save and the reference link
// all go through this ONE test; there is no copy anywhere else, and no lookup
// on the Add screen may "ignore the filter rather than fail" (the scan in
// add_filters_strict_tests turns red on one).
//   The filters are the drop-downs plus a maker / period word TYPED in the box
// ("lionel 1511", "postwar 238" — stashed by the suggestion scan in
// _typedSearchMfr / _typedSearchPeriod); a drop-down outranks a typed word.
//   An add that started in the Photo Inbox answers to its photo's tag, never to
// the Add screen's remembered drop-downs (the v0.9.1488 rule) — so it gets no
// filters here; nor does a set member or an edit of an owned copy.
//   `f` (optional): an explicit filter set, as _wizAddFilters returns it.
function _wizAddFilters() {
  var d = (typeof wizard !== 'undefined' && wizard && wizard.data) ? wizard.data : {};
  // Inbox adds answer to their photo's tag; a set's members come from the set
  // and an edit of an owned copy from that copy's own saved row — none of them
  // is a search, so the Add screen's search filters do not apply.
  if (d._fromInbox || d._setMode || d._updatePdKey) return { mfr: '', period: '', type: '', scale: '', road: '' };
  return {
    mfr:    String(d._searchFilterManufacturer || d._typedSearchMfr || '').trim(),
    period: String(d._searchFilterPeriod || d._typedSearchPeriod || '').trim(),
    type:   String(d._searchFilterType || '').trim(),
    scale:  String(d._searchFilterScale || '').trim(),
    road:   String(d._searchFilterRoad || '').trim(),
  };
}
function _wizAnyAddFilter(f) {
  f = f || _wizAddFilters();
  return !!(f.mfr || f.period || f.type || f.scale || f.road);
}
// 2026-11-24 (dashmaker): the Manufacturer drop-down already on screen picks up
// makers the full-catalog copy brings (it loads after the box opens). The list
// is rrMakerChoices (app.js); the choice already made is kept.
function _wizRefreshMakerList() {
  try {
    var sel = document.getElementById('wiz-search-mfr');
    if (!sel || typeof rrMakerChoices !== 'function') return;
    // 2026-12-19 (addcollect): the same list the bar was drawn from — narrowed by
    // What I Collect on the Add / Want tabs, with its "Show all makers…" line.
    var lists = _wizAddFilterLists();
    var list = lists.mfrs.slice();
    var showAll = _wizShowAllValue();
    var want = (typeof wizard !== 'undefined' && wizard && wizard.data && wizard.data._searchFilterManufacturer) || (sel.value !== showAll ? sel.value : '') || '';
    if (want && list.indexOf(want) < 0) {   // the chosen maker stays a choice (review finding 4) — in its A–Z place
      list = list.concat([want]).sort(function (a, b) { return String(a).toLowerCase().localeCompare(String(b).toLowerCase()); });
    }
    var target = lists.mfrsCut ? list.concat([showAll]) : list;
    var have = Array.prototype.slice.call(sel.options, 1).map(function (o) { return o.value; });
    if (have.join('\u0001') === target.join('\u0001')) return;
    var cur = want, first = sel.options[0] ? sel.options[0].cloneNode(true) : null;
    while (sel.options.length) sel.remove(0);
    if (first) sel.add(first);
    list.forEach(function (m) { var o = document.createElement('option'); o.value = m; o.textContent = m; sel.add(o); });
    if (lists.mfrsCut) _wizAddShowAllOption(sel, 'showAllMakers');
    if (cur && list.indexOf(cur) >= 0) sel.value = cur;
  } catch (e) {}
}
if (typeof window !== 'undefined') window._wizRefreshMakerList = _wizRefreshMakerList;

function _wizRowFitsFilters(m, f) {
  if (!m) return false;
  f = f || _wizAddFilters();
  try {
    if (f.mfr) {
      var _n = function (v) { return String(v || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
      var rk = (typeof rrRowMakerWord === 'function') ? rrRowMakerWord(m) : '';
      // v0.9.1935: a product carrying the chosen maker's name counts too ("Also Sold As")
      if (_n(rk) !== _n(f.mfr) && !(typeof rrRowAlsoSoldBy === 'function' && rrRowAlsoSoldBy(m, f.mfr))) return false;
    }
    if (f.period) { var _rpF = _wizPeriodOfRow(m); if (_rpF && _rpF !== f.period) return false; }   // photoid666: unknown period fits
    if (f.type) {
      var bt = (typeof getTypeBucketLabel === 'function') ? getTypeBucketLabel(m) : String(m.itemType || '').trim();
      if (bt !== f.type) return false;
    }
    if (f.scale && _wizScaleOfRow(m) !== f.scale) {
      // rosstab (2026-11-05): a catalog whose scale is blank ON PURPOSE (GarGraves,
      // Bachmann All Scales, Kato parts — several scales on one tab) answers with
      // the ROW's own Gauge, exactly as the Master Catalog does (_scalesOfGauge).
      // Before, every one of its rows failed any Scale pick here, so GarGraves's
      // 101 vanished under Scale O while the Master Catalog showed it.
      var _blankOnPurpose = !!(m && m._era && typeof ERA_SCALE !== 'undefined' && Object.prototype.hasOwnProperty.call(ERA_SCALE, m._era) && !ERA_SCALE[m._era]);
      if (!_blankOnPurpose || typeof _scalesOfGauge !== 'function' || _scalesOfGauge(m.gauge, m._era).indexOf(String(f.scale).toLowerCase()) < 0) return false;   // gargauge: + the era, for "All Gauges"
    }
    if (f.road && String(m.roadName || '').trim() !== f.road) return false;
  } catch (e) {}
  return true;
}
if (typeof window !== 'undefined') { window._wizRowFitsFilters = _wizRowFitsFilters; window._wizAddFilters = _wizAddFilters; window._wizAnyAddFilter = _wizAnyAddFilter; }

// The wizard's own pick between rows that share an item number. Returns the
// best row, or null when the number isn't in the catalog at all.
// `rows` may be omitted — it scans state.masterData when so.
// 2026-11-01: only rows that fit the Add screen's filters (_wizRowFitsFilters)
// are ever candidates — a number with no row inside the filters returns null,
// never another maker's or era's row.
function _wizSameNum(a, b) {
  return (typeof rrNumSameAsTyped === 'function') ? rrNumSameAsTyped(a, b) : String(a || '').toLowerCase() === String(b || '').toLowerCase();
}
function _wizPickMasterRow(numLC, rows) {
  try {
    var _f = _wizAddFilters();
    var list = (rows || (state.masterData || []).filter(function (i) {
      return _wizSameNum(i.itemNum, numLC);   // 2026-11-02: 6-8359 = 8359
    })).filter(function (i) { return _wizRowFitsFilters(i, _f); });
    if (!list.length) return null;
    if (list.length === 1) return list[0];
    var pref = _wizMasterPrefer();
    if (!pref) return list[0];
    var eraKey = String(pref.era || '');
    var mfrLC = String(pref.manufacturer || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    var year = String(pref.year || '');
    var yearPeriod = _wizPeriodOfYear(year);
    var best = null, bestScore = -1;
    var wantPeriod = String(pref.period || '');
    list.forEach(function (m) {
      var sc = 0;
      // v0.9.1461: the period the user PICKED on screen is the strongest
      // signal available — stronger than an era inferred from app state or a
      // year guessed from a photo — so it outscores them. A row from the
      // wrong period is pushed below one from the right period, and only
      // wins if nothing in the right period exists at all.
      if (wantPeriod && typeof _wizPeriodOfRow === 'function') {
        sc += (_wizPeriodOfRow(m) === wantPeriod) ? 12 : -6;
      }
      // v0.9.1483: the Scale filter joins the scorer.
      if (pref.scale && typeof _wizScaleOfRow === 'function') {
        var _rsc = _wizScaleOfRow(m);
        if (_rsc === pref.scale) sc += 5; else if (_rsc) sc -= 3;
      }
      if (eraKey && String(m._era || '') === eraKey) sc += 8;
      // Year: an exact hit on the catalog's printed year is near-proof; the
      // period it lands in is a good sanity check on its own.
      if (year && String(m.yearProd || '').indexOf(year) !== -1) sc += 6;
      else if (yearPeriod && _wizPeriodOfRow(m) === yearPeriod) sc += 3;
      if (mfrLC) {
        var rowMfr = '';
        try { rowMfr = String((typeof _manufacturerOfEra === 'function' && _manufacturerOfEra(m._era)) || '').toLowerCase().replace(/[^a-z0-9]/g, ''); } catch (e) {}
        if (rowMfr && rowMfr === mfrLC) sc += 4;
        else if (String(m._tab || '').toLowerCase().replace(/[^a-z0-9]/g, '').indexOf(mfrLC) === 0) sc += 4;
        else if (typeof rrRowAlsoSoldBy === 'function' && rrRowAlsoSoldBy(m, mfrLC)) sc += 4;   // v0.9.1935: Also Sold As
      }
      if (sc > bestScore) { bestScore = sc; best = m; }
    });
    return best || list[0];
  } catch (e) { return null; }
}
if (typeof window !== 'undefined') window._wizPickMasterRow = _wizPickMasterRow;

// ── 2026-11-01 — THE ROW OF THIS ADD. Every step after the number step (the
// Condition & Details card and its "View on …" link, the photo views, the
// Purchase & Value / year skips, the save) reads the ONE row the add holds —
// set by the "Found" lookup, a tapped suggestion, Next, the photo reader, the
// barcode, a set or an edit — and never looks the number up again. Before this,
// step 2 asked findMaster a second time; with no Lionel Postwar 1511 it fell
// through to American Models' 1511 while the banner showed the Pre-War one.
// null = no catalog row: step 2 then shows no catalog card and no link.
function _wizAddRow() {
  return (typeof wizard !== 'undefined' && wizard && wizard.matchedItem) || null;
}
if (typeof window !== 'undefined') window._wizAddRow = _wizAddRow;

// 2026-11-22 (howmany): the "How many?" box on Purchase & Value (track and
// switches only — rrHowManyOffered, wizard-save.js). The box writes the ONE
// count (wizard.data._howMany); the price and worth labels say "each" while
// the count is above 1. Typing past the cap stops at the cap and says why.
function rrHowManyHtml(d) {
  if (typeof rrHowManyOffered !== 'function' || !rrHowManyOffered(d)) return '';
  var H = RR_HOW_MANY, n = rrHowManyCount(d);
  return '<div id="pv-howmany-wrap" style="margin-bottom:0.75rem"><div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.3rem">' + rrEsc(H.label) + '</div>'
    + '<div style="display:flex;align-items:center;gap:0.5rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.75rem">'
    + '<input type="number" inputmode="numeric" pattern="[0-9]*" id="pv-howmany" value="' + n + '" min="1" max="' + H.max + '" step="1" aria-label="' + rrEsc(H.label) + '" style="flex:1;min-width:0;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:1rem" oninput="rrHowManyInput(this)" onblur="rrHowManyBlur(this)"></div>'
    + '<div id="pv-howmany-hint" style="font-size:0.75rem;color:var(--text-dim);margin-top:0.2rem">' + rrEsc(H.hint) + '</div>'
    + '<div id="pv-carnums">' + rrCarNumbersHtml(d) + '</div></div>';
}
// 2026-11-26 (menardscars): one "Number on the car" line per car, under the
// "How many?" box — only for a listed maker's car (rrCarNumbersOffered,
// wizard-save.js). Each line writes its own place in wizard.data._carNums;
// a changed count redraws the lines and keeps what was typed.
function rrCarNumbersHtml(d) {
  if (typeof rrCarNumbersOffered !== 'function' || !rrCarNumbersOffered(d)) return '';
  var H = RR_HOW_MANY, n = rrHowManyCount(d);
  var vals = Array.isArray(d._carNums) ? d._carNums : [];
  var h = '<div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin:0.6rem 0 0.3rem">' + rrEsc(H.carLabel) + '</div>';
  for (var i = 0; i < n; i++) {
    var lab = n > 1 ? String(H.carLineLabel).replace('{i}', i + 1) : H.carLabel;
    h += '<div style="display:flex;align-items:center;gap:0.5rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.5rem 0.75rem;margin-bottom:0.35rem">'
      + (n > 1 ? '<span style="color:var(--text-dim);font-size:0.85rem;white-space:nowrap;min-width:3.2rem">' + rrEsc(lab) + '</span>' : '')
      + '<input type="text" inputmode="text" autocomplete="off" class="pv-carnum" data-car="' + i + '" value="' + rrEsc(vals[i] == null ? '' : String(vals[i])) + '" placeholder="' + rrEsc(H.carPlaceholder) + '" aria-label="' + rrEsc(lab) + '" style="flex:1;min-width:0;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:1rem" oninput="rrCarNumInput(this)"></div>';
  }
  h += '<div id="pv-carnums-hint" style="font-size:0.75rem;color:var(--text-dim);margin-top:0.1rem">' + rrEsc(H.carHint) + '</div>';
  return h;
}
function rrCarNumInput(el) {
  var i = parseInt(el.getAttribute('data-car'), 10);
  if (isNaN(i) || i < 0) return;
  if (!Array.isArray(wizard.data._carNums)) wizard.data._carNums = [];
  wizard.data._carNums[i] = el.value;
}
function _rrCarNumsRepaint() {
  var box = document.getElementById('pv-carnums');
  if (box) box.innerHTML = rrCarNumbersHtml(wizard.data);
}
function rrHowManyEachHtml(d) {
  if (typeof rrHowManyOffered !== 'function' || !rrHowManyOffered(d)) return '';
  return '<span class="pv-each"' + (rrHowManyCount(d) > 1 ? '' : ' style="display:none"') + '> ' + rrEsc(RR_HOW_MANY.each) + '</span>';
}
function _rrHowManyPaint(over) {
  var n = rrHowManyCount(wizard.data);
  document.querySelectorAll('.pv-each').forEach(function (e) { e.style.display = n > 1 ? '' : 'none'; });
  var h = document.getElementById('pv-howmany-hint');
  if (h) {
    h.textContent = over ? String(RR_HOW_MANY.over).replace('{max}', RR_HOW_MANY.max) : RR_HOW_MANY.hint;
    h.style.color = over ? 'var(--t-accent)' : 'var(--text-dim)';
  }
}
function rrHowManyInput(el) {
  var raw = parseInt(String(el.value || '').trim(), 10);
  var over = !isNaN(raw) && raw > RR_HOW_MANY.max;
  var _was = rrHowManyCount(wizard.data);
  wizard.data._howMany = rrHowManyClamp(el.value);
  if (over) el.value = String(RR_HOW_MANY.max);
  _rrHowManyPaint(over);
  if (rrHowManyCount(wizard.data) !== _was) _rrCarNumsRepaint();   // 2026-11-26 (menardscars): one line per car
}
function rrHowManyBlur(el) {
  var _was = rrHowManyCount(wizard.data);
  wizard.data._howMany = rrHowManyClamp(el.value);
  el.value = String(wizard.data._howMany);
  if (rrHowManyCount(wizard.data) !== _was) _rrCarNumsRepaint();
}
if (typeof window !== 'undefined') { window.rrHowManyHtml = rrHowManyHtml; window.rrHowManyEachHtml = rrHowManyEachHtml; window.rrHowManyInput = rrHowManyInput; window.rrHowManyBlur = rrHowManyBlur; window.rrCarNumbersHtml = rrCarNumbersHtml; window.rrCarNumInput = rrCarNumInput; }

// v0.9.1463: the ONE answer to "which variation rows belong to this item".
// Shared by the variation screen (wizard.js) and the three variation
// skipIf checks (wizard-steps.js) — previously FOUR copies of the same
// filter. Scope: itemType + roadName (Session 115) AND period. Without
// the period, a number living in two catalogs (No. 238: prewar 1939 AND
// postwar 1963) pooled both sets — the list mixed eras and the skipIf
// counted them together, so the step could appear when the in-period row
// had fewer than 2 variations.
// Period source, most-trusted first: the matched row's own period, then
// the user's on-screen Era/period pick via _wizMasterPrefer().
function _wizVariationRows(itemNum) {
  var d = (typeof wizard !== 'undefined' && wizard && wizard.data) ? wizard.data : {};
  var num = itemNum || d.itemNum || '';
  var mi = (typeof wizard !== 'undefined' && wizard && wizard.matchedItem
            && String(wizard.matchedItem.itemNum || '') === String(num))
    ? wizard.matchedItem : null;
  var mt = (mi && mi.itemType) || d._suggestedItemType || '';
  var mr = (mi && mi.roadName) || d._suggestedRoadName || '';
  // photoidfix (2026-11-11, review fix): Photo ID found ONE item (its catalog +
  // number) and sent him straight here — every row of it is a variation to
  // show, read from the full catalog (a maker he doesn't collect is not in
  // masterData), whatever its type / year cell says. Key set by _wizApplyIdResult.
  if (mi && d._idOneThing && d._idOneThing === String(mi._tab || '') + '|' + String(mi.itemNum || '')) {
    var _all = (typeof rrCatalogCandidates === 'function') ? rrCatalogCandidates(num) : (state.masterData || []);
    var _oneT = String(d._idOneThingType || '');   // set when the tab + number holds two types sharing letters (Pre-War No. 8)
    var _one = _all.filter(function (m) { return m && m.itemNum === num && m.variation && String(m._tab || '') === String(mi._tab || '') && (!_oneT || String(m.itemType || '').trim() === _oneT); });
    _one.sort(function (a, b) { return String(a.variation).localeCompare(String(b.variation), undefined, { numeric: true }); });
    if (_one.length) return (typeof rrKwCombined === 'function') ? rrKwCombined(num, _one, mi) : _one;   // kwbook
  }
  var wantPeriod = mi ? _wizPeriodOfRow(mi) : '';
  if (!wantPeriod) {
    try {
      var pref = _wizMasterPrefer();
      if (pref && pref.period) wantPeriod = String(pref.period);
    } catch (e) {}
  }
  var rows = (state.masterData || []).filter(function (m) {
    if (m.itemNum !== num) return false;
    if (!m.variation) return false;
    if (mt && String(m.itemType || '').trim() !== String(mt).trim()) return false;
    if (wantPeriod) { var _rpV = _wizPeriodOfRow(m); if (_rpV && _rpV !== wantPeriod) return false; }   // photoid666: unknown period fits
    // photoidfix (2026-11-11): with a row held, its variations are the rows of
    // its OWN catalog (tab) — never another maker's same number in the same
    // period (Marx 666 vs Lionel 666, chosen with no maker filter on).
    if (mi && mi._tab && m._tab && m._tab !== mi._tab) return false;
    // 2026-11-01: only variations that fit the filters on screen (the one test)
    // — with no catalog row held, never another maker's variations.
    // photoidfix: …unless the held row itself sits outside them (he chose it
    // through Photo ID's "Wrong item?" with another maker) — its own tab rules then.
    if (!(mi && mi._tab && !_wizRowFitsFilters(mi)) && !_wizRowFitsFilters(m)) return false;
    return true;
  });
  // ══ v0.9.1734 — THE ROAD NAME RANKS, IT NO LONGER DELETES ════════════════
  // Brad's 6050 Lionel Savings Bank boxcar. The Photo Inbox card resolved the
  // number to variation 1 — Libby's Tomato Juice, first in load order — and
  // this filter then threw away every row whose road name was not Libby's.
  // So the Add flow offered him five Libby's variations and silently removed
  // the three Savings Bank rows that are his actual car.
  //
  // That made a guess self-sealing: the wrong headline deleted the evidence
  // needed to correct it, and there was no way through the normal flow at all.
  //
  // Matching rows still come FIRST, so the common case looks exactly as it did
  // — but nothing is hidden, and a number whose variations span several roads
  // (6050: Libby's, Savings Bank, Swift) can always be corrected by hand. The
  // itemType and period filters stay hard: they separate genuinely different
  // things (the 773 fish-plate sets from the tender pairings), whereas road
  // names separate variations of the same thing, which is what this list is
  // FOR. Soft-ranking rather than filtering is the same shape _pinBestMaster
  // already uses for type, period and scale.
  if (mr && rows.length > 1) {
    var _hit = [], _rest = [];
    rows.forEach(function (m) {
      (String(m.roadName || '').trim() === String(mr).trim() ? _hit : _rest).push(m);
    });
    if (_hit.length && _rest.length) rows = _hit.concat(_rest);
  }
  // 2026-12-18 (kwbook, PLAN_2026-12-18_KW_APP_BUILD.md): KW numbers on → for a
  // 6464, the combined list — the book's cars in the book's words (COTT's row and
  // picture where COTT has the car), then COTT's cars the book does not have.
  // KW off → exactly the rows above (rrKwCombined hands them back untouched).
  return (typeof rrKwCombined === 'function') ? rrKwCombined(num, rows, mi) : rows;
}
if (typeof window !== 'undefined') window._wizVariationRows = _wizVariationRows;
// 2026-11-08 (notsure, T-2026-11-05-01): WILL THE ADD ASK "Which variation is it?" — the
// ONE answer, read by the variation step's three skipIf checks (wizard-steps.js) AND the
// "Found" line under the number box (wizard-suggestions.js lookupItem). The step is built to
// auto-skip when fewer than two variations fit (one, or none, is nothing to choose between);
// the Found line used to promise "select on next step" whenever the row it found HAD a
// variation, so Add → 6017-200 promised a step that never came. Now it promises only this.
function _wizAsksVariation(itemNum) {
  return _wizVariationRows(itemNum).length >= 2;
}
if (typeof window !== 'undefined') window._wizAsksVariation = _wizAsksVariation;

// v0.9.1033: put a focused field just under the top of the wizard's scroll
// area, leaving room for its little label. Silent no-op off the wizard.
// v0.9.1038: one handler for both identify buttons (body block on desktop,
// footer button on phones) so they can never drift apart.
function _wizIdentifyFromFooter() {
  if (typeof _wizScanBarcode === 'function') _wizScanBarcode();
  else if (typeof openIdentify === 'function') openIdentify('wizard');
}
if (typeof window !== 'undefined') window._wizIdentifyFromFooter = _wizIdentifyFromFooter;

// Show the footer's Photo ID button only where it belongs: phones, on the
// item-number step, when the user is actually entering a number by hand.
function _wizSyncIdPhotoBtn(step) {
  var btn = document.getElementById('wizard-idphoto-btn');
  if (!btn) return;
  var show = false;
  try {
    show = !!window.IS_MOBILE_UA
      && !!step && (step.id === 'itemNum' || step.type === 'itemNumGrouping')
      && wizard.tab !== 'sold'
      && !(wizard.data && wizard.data._fillItemMode && wizard.matchedItem && (wizard.data.itemNum || '').trim());
  } catch (e) { show = false; }
  btn.style.display = show ? 'inline-flex' : 'none';
}

function _wizScrollFieldIntoView(el) {
  try {
    var body = document.getElementById('wizard-body');
    if (!body || !el || !body.contains(el)) return;
    var b = body.getBoundingClientRect(), r = el.getBoundingClientRect();
    var delta = (r.top - b.top) - 28;
    if (Math.abs(delta) < 4) return;
    body.scrollTop = Math.max(0, body.scrollTop + delta);
  } catch (e) {}
}
if (typeof window !== 'undefined') window._wizScrollFieldIntoView = _wizScrollFieldIntoView;
// A box the collector types into — the only thing the phone keyboard can hide.
// Buttons, check boxes, sliders, file pickers and drop-downs open no keyboard.
function _wizIsTypingField(el) {
  if (!el || !el.tagName) return false;
  var tag = String(el.tagName).toLowerCase();
  if (tag === 'textarea') return true;
  if (el.isContentEditable) return true;
  if (tag !== 'input') return false;
  var t = String(el.getAttribute('type') || 'text').toLowerCase();
  return ['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'file', 'color', 'image', 'hidden'].indexOf(t) < 0;
}
if (typeof window !== 'undefined') window._wizIsTypingField = _wizIsTypingField;

// ── v0.9.1033 (Brad): full-screen item number field on phones ──────────────
// Tapping the item number box hands the whole screen to that one field: the
// box pinned at the top where the keyboard can never reach it, and the list of
// matching items filling everything between it and the keyboard.
// The real <input> and the real suggestion list are MOVED here and moved back
// on close — never copied. Same box, same code, same event handlers; it just
// changes address for a minute. (Same trick as the Filters sheet on My
// Collection — a second copy is what drifts out of sync three sessions later.)
var _wizFocusHome = null;      // where the borrowed nodes came from
var _wizFocusBusy = false;     // guards the blur that a DOM move causes

function _wizFieldFocusOpen(inp) {
  if (_wizFocusHome || !inp) return;
  if (document.getElementById('wiz-focus-panel')) return;
  var sug = document.getElementById('wiz-suggestions');
  var titleEl = document.getElementById('wizard-title');
  var title = (titleEl && titleEl.textContent) || 'Item Number';

  var p = document.createElement('div');
  p.id = 'wiz-focus-panel';
  // Below the crop overlay (100010), above the wizard modal.
  p.style.cssText = 'position:fixed;top:0;left:0;right:0;height:100vh;height:100svh;z-index:100005;'
    + 'background:var(--surface,#141d2b);display:flex;flex-direction:column';
  p.innerHTML =
    '<div style="display:flex;align-items:center;gap:0.6rem;padding:0.65rem 0.9rem;border-bottom:1px solid var(--border)">' +
      '<div style="flex:1;min-width:0;font-family:var(--font-head);font-size:0.95rem;font-weight:700;color:var(--text);' +
        'overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + title + '</div>' +
      '<button id="wiz-focus-done" style="padding:0.5rem 1.1rem;min-height:40px;border-radius:8px;border:none;' +
        'background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-size:0.9rem;font-weight:700">Done</button>' +
    '</div>' +
    '<div id="wiz-focus-field" style="padding:0.7rem 0.9rem 0.5rem"></div>' +
    '<div id="wiz-focus-list" style="flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:0 0.9rem 0.9rem"></div>';
  document.body.appendChild(p);

  _wizFocusHome = {
    inp: inp, inpParent: inp.parentNode, inpNext: inp.nextSibling,
    sug: sug, sugParent: sug && sug.parentNode, sugNext: sug && sug.nextSibling,
    sugMaxH: sug ? sug.style.maxHeight : '', sugBorder: sug ? sug.style.border : ''
  };

  _wizFocusBusy = true;
  p.querySelector('#wiz-focus-field').appendChild(inp);
  if (sug) {
    p.querySelector('#wiz-focus-list').appendChild(sug);
    sug.style.maxHeight = 'none';       // fill the panel instead of a 340px box
    sug.style.border = 'none';
  }
  // Moving a node in the DOM blurs it — put the cursor back and keep typing.
  try { inp.focus(); var _v = inp.value; inp.value = ''; inp.value = _v; } catch (e) {}
  setTimeout(function () { _wizFocusBusy = false; }, 60);

  // Size the panel to the part of the screen the keyboard ISN'T covering, so
  // the results list ends exactly where the keyboard starts — you can see how
  // many matches there are and scroll them without fighting the keyboard.
  _wizFocusFit();
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', _wizFocusFit);
    window.visualViewport.addEventListener('scroll', _wizFocusFit);
  }

  p.querySelector('#wiz-focus-done').onclick = function () { _wizFieldFocusClose(); };
  // A tap in the list is a pick — hand the wizard back so the user sees the
  // number land and whatever follow-up the pick opened.
  p.querySelector('#wiz-focus-list').addEventListener('click', function () {
    setTimeout(_wizFieldFocusClose, 260);
  });
  inp.addEventListener('keydown', _wizFocusKey);
  if (window.BackStack) BackStack.push('_wiz-focus', function () { _wizFieldFocusClose(true); });
}

function _wizFocusFit() {
  var p = document.getElementById('wiz-focus-panel');
  if (!p) return;
  try {
    var vv = window.visualViewport;
    if (!vv) return;
    p.style.height = Math.max(220, Math.round(vv.height)) + 'px';
    p.style.top = Math.max(0, Math.round(vv.offsetTop || 0)) + 'px';
  } catch (e) {}
}

function _wizFocusKey(e) {
  if (e && e.key === 'Enter') setTimeout(function () { _wizFieldFocusClose(); }, 160);
}

function _wizFieldFocusClose(fromBack) {
  var h = _wizFocusHome;
  if (!h) return;
  _wizFocusHome = null;
  _wizFocusBusy = true;
  try { h.inp.removeEventListener('keydown', _wizFocusKey); } catch (e) {}
  try { h.inp.blur(); } catch (e) {}
  // Back to the exact spot each node came from.
  try {
    if (h.inpParent) h.inpParent.insertBefore(h.inp, h.inpNext || null);
    if (h.sug && h.sugParent) {
      h.sug.style.maxHeight = h.sugMaxH;
      h.sug.style.border = h.sugBorder;
      h.sugParent.insertBefore(h.sug, h.sugNext || null);
    }
  } catch (e) { console.warn('[wiz focus] restore', e); }
  if (window.visualViewport) {
    try { window.visualViewport.removeEventListener('resize', _wizFocusFit); } catch (e) {}
    try { window.visualViewport.removeEventListener('scroll', _wizFocusFit); } catch (e) {}
  }
  var p = document.getElementById('wiz-focus-panel');
  if (p) p.remove();
  if (!fromBack && window.BackStack) { try { BackStack.pop('_wiz-focus'); } catch (e) {} }
  setTimeout(function () { _wizFocusBusy = false; }, 60);
}
if (typeof window !== 'undefined') {
  window._wizFieldFocusOpen = _wizFieldFocusOpen;
  window._wizFieldFocusClose = _wizFieldFocusClose;
}

function _buildWizardModal() {
  if (document.getElementById('wizard-modal')) return;
  var overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'wizard-modal';
  // v0.9.1791: the backdrop close is gone — Back is already wired for this one.
  overlay.innerHTML =
    '<div class="modal" style="max-width:520px;height:580px;display:flex;flex-direction:column;overflow:hidden">' +
      '<div class="modal-header">' +
        // v0.9.1039 (Brad): on phones the ITEM TYPE selector takes the title's
        // place on the item-number step — the step number above it still says
        // where you are, and the field right below is plainly the item number,
        // so the word "Item Number" was paying for a whole row of screen.
        '<div style="flex:1;min-width:0">' +
          '<div class="modal-item-num" id="wizard-step-label"></div>' +
          // 2026-11-08 setlayout (T-2026-11-04-03): on a phone the Item Type box
          // sits ABOVE the step's question, so a question like "Do you know the
          // set number?" stays right on top of its Yes / No (_syncWizKindBar).
          '<div id="wizard-kind-head" style="display:none;margin-top:0.15rem"></div>' +
          '<div class="modal-title" id="wizard-title"></div>' +
        '</div>' +
        // v0.9.1369 (Brad): "i want a thumbnail at the top right that i can
        // click and bring up a large view". It lives between the title and the
        // ✕ so it is in the same place on every step, and it hides itself when
        // the entry has no photo (a plain manual add).
        // v0.9.1970: Item Type on a computer's wide box (see _syncWizKindBar)
        '<div id="wizard-kind-side" class="wiz-kind-side" style="display:none"></div>' +
        '<button type="button" class="wiz-hero-photo" id="wiz-hero-photo" title="Tap to see the full photo" style="display:none"></button>' +
        '<button aria-label="Close" class="btn-close" onclick="closeWizard()">&#x2715;</button>' +
      '</div>' +
      // v0.9.1033: id so the keyboard-open compact mode can hide the whole
      // progress strip, not just the bar inside it.
      '<div id="wizard-progress-wrap" style="padding:0 1.5rem;padding-top:0.75rem">' +
        '<div style="background:var(--border);border-radius:4px;height:4px">' +
          '<div id="wizard-progress" style="height:100%;border-radius:4px;background:var(--accent);transition:width 0.3s ease;width:0%"></div>' +
        '</div>' +
      '</div>' +
      // Session 115: persistent "Adding No. 55 — Motorized Unit" banner
      // shown on every step once an item number is known. Populated by
      // _renderAddingBanner() in renderWizardStep.
      '<div id="wizard-adding-banner" style="padding:0 1.5rem"></div>' +
      // v0.9.993 (Brad): ITEM TYPE selector — the first question of the add
      // flow. Cream + blue + bold so it stands out from the filters below.
      // Synced by _syncWizKindBar(). (The last-used memory was removed in v0.9.1281.)
      '<div id="wizard-kind-bar" style="padding:0 1.5rem;display:none"></div>' +
      '<div class="modal-body" id="wizard-body" style="flex:1;overflow-y:auto;min-height:0"></div>' +
      '<div class="modal-footer">' +
        // v0.9.1038 (Brad): on phones the identify-by-photo button moves down
        // here, left of the X and Next, so the big dashed block stops eating a
        // row of the form. Shown only on the item-number step (renderWizardStep).
        '<button class="btn btn-secondary" id="wizard-idphoto-btn" onclick="_wizIdentifyFromFooter()" ' +
          'style="display:none;margin-right:auto;border-color:#2980b9;color:var(--t-link);background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 10%, var(--bg-card));' +
          'align-items:center;gap:0.35rem;min-width:0" aria-label="Photo ID">' +
          '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="flex-shrink:0">' +
          '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 0 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>' +
          '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Photo ID</span>' +
        '</button>' +
        '<button class="btn btn-secondary" id="wizard-back-btn" onclick="if(!wizardBack())_doCloseWizard();" style="display:none" aria-label="Back">' +
          '&#x2190;<span class="wiz-lbl-full"> Back</span>' +
        '</button>' +
        // v0.9.1029 (Brad): on phones Back and Cancel shrink to their symbols
        // so "Done with Photos" stays READABLE rather than truncating to an
        // ambiguous "Done".
        '<button class="btn btn-secondary rr-wiz-cancel" onclick="closeWizard()" aria-label="Cancel">' +
          '<span class="wiz-lbl-full">Cancel</span><span class="wiz-lbl-short">&#x2715;</span>' +
        '</button>' +
        '<button class="btn btn-secondary" id="wizard-skip-photos-btn" onclick="wizardSkipAllPhotos()" style="display:none">' +
          '&#x2713; Done with Photos &#x2192;' +
        '</button>' +
        '<button class="btn btn-primary" id="wizard-next-btn" onclick="wizardNext()">Next &#x2192;</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(overlay);
  // v0.9.662 — phone-keyboard guard (Brad: keyboard buried the Next button).
  // The modal is a fixed 580px box; when the on-screen keyboard shrinks the
  // visual viewport below that, cap the box height so the footer stays
  // visible, and auto-scroll the focused field into view.
  if (window.visualViewport && !window._wizKbGuard) {
    window._wizKbGuard = true;
    var _kbApply = function () {
      // v0.9.1031 (Brad): stand down while the crop screen is open. On Android
      // the URL bar sliding in and out fires this repeatedly, and resizing the
      // modal underneath nudged the page height — which moved the URL bar
      // again. That loop is what made the crop screen flash for seconds.
      if (window._rrCropOpen) return;
      var m = document.getElementById('wizard-modal');
      var box = m && m.querySelector('.modal');
      if (!box) return;
      var vh = window.visualViewport.height;
      box.style.height = _wizBoxHeight() + 'px';
      // v0.9.1033 (Brad: "when the keyboard pops up, you can hardly see what
      // you're typing"). The box shrinks to what's left of the screen, but the
      // two-line header, the progress strip and the Adding banner keep their
      // full size — so the field you're typing in gets squeezed off the bottom.
      // While the keyboard is up, that chrome stands down (see .wiz-kb in
      // app.css) and hands its space to the field. Everything comes back the
      // moment the keyboard closes.
      try {
        var kbUp = (window.innerHeight - vh) > 120;
        box.classList.toggle('wiz-kb', !!kbUp);
      } catch (eK) {}
    };
    window.visualViewport.addEventListener('resize', _kbApply);
    window.visualViewport.addEventListener('scroll', _kbApply);
    document.addEventListener('focusin', function (e) {
      var body = document.getElementById('wizard-body');
      if (!body || !body.contains(e.target)) return;
      // v0.9.1926 (Brad: "i have to scroll up to the beginning every time for
      // some reason when you first click add"). This guard is for the PHONE
      // keyboard — but computers have window.visualViewport too, so on a
      // computer the item-number box's own auto-focus scrolled the window to
      // put that box at the top, pushing the filters above it out of sight.
      // A computer has no on-screen keyboard to dodge: stand down there.
      if (!window.IS_MOBILE_UA) return;
      // 2026-11-02 (found building Lars's set line): only a box you TYPE into
      // has a keyboard to dodge. Android Chrome also focuses a tapped BUTTON,
      // and sliding that button to the top moved it out from under the finger
      // between touch-down and the click — "Clear filters", "Add manually" and
      // "Add as a set" missed their taps. iPhone Safari never focuses a tapped
      // button, so it never showed there.
      if (!_wizIsTypingField(e.target)) return;
      // v0.9.1033: was scrollIntoView({block:'center'}) — centring can't work
      // for a field near the END of the list (there is nothing below it to
      // scroll up), which is exactly where the item number field sits, so it
      // stayed jammed against the bottom edge. Put the field just under the
      // top of the scroll area instead, and do it twice: once now and once
      // after the keyboard has finished sliding up and changed the height.
      _wizScrollFieldIntoView(e.target);
      setTimeout(function () { _wizScrollFieldIntoView(e.target); }, 320);
      setTimeout(function () { _wizScrollFieldIntoView(e.target); }, 700);
    });
  }


  // Build photo source picker sheet if not already present
  if (!document.getElementById('photo-picker-sheet')) {
    var _pickerEl = document.createElement('div');
    _pickerEl.id = 'photo-picker-sheet';
    _pickerEl.innerHTML = "<div id=\"photo-picker-inner\"><div style=\"text-align:center;font-family:var(--font-head);font-size:0.8rem;letter-spacing:0.12em;color:var(--text-dim);text-transform:uppercase;margin-bottom:0.25rem\">Add Photo</div><button id=\"picker-btn-cam\" class=\"picker-btn\" style=\"display:none\"><span class=\"picker-icon\">\ud83d\udcf7</span><span id=\"picker-cam-label\">Take Photo</span></button><button id=\"picker-btn-lib\" class=\"picker-btn\"><span class=\"picker-icon\">\ud83d\uddbc\ufe0f</span><span id=\"picker-lib-label\">Choose from Library</span></button><button id=\"picker-btn-paste\" class=\"picker-btn rr-paste-btn\" data-paste=\"slot\"><span class=\"picker-icon\">\ud83d\udccb</span><span id=\"picker-paste-label\">Paste a copied picture</span></button><button class=\"picker-btn\" style=\"border-color:var(--text-dim);color:var(--text-dim)\" onclick=\"closePhotoPicker()\"><span class=\"picker-icon\">\u2715</span><span>Cancel</span></button></div>";
    // Wire up camera button (creates hidden input on click)
    var _camBtn = _pickerEl.querySelector('#picker-btn-cam');
    if (_camBtn) _camBtn.addEventListener('click', function() {
      var inp = document.getElementById('picker-input-cam');
      if (!inp) {
        inp = document.createElement('input');
        inp.type = 'file'; inp.id = 'picker-input-cam';
        inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
        inp.style.display = 'none';
        inp.addEventListener('change', function() { pickerHandleFile(inp, true); });
        document.body.appendChild(inp);
      }
      inp.value = ''; inp.click();
    });
    // Wire up library button
    var _libBtn = _pickerEl.querySelector('#picker-btn-lib');
    if (_libBtn) _libBtn.addEventListener('click', function() {
      var inp = document.getElementById('picker-input-lib');
      if (!inp) {
        inp = document.createElement('input');
        inp.type = 'file'; inp.id = 'picker-input-lib';
        inp.accept = 'image/*';
        inp.style.display = 'none';
        inp.addEventListener('change', function() { pickerHandleFile(inp, false); });
        document.body.appendChild(inp);
      }
      inp.value = ''; inp.click();
    });
    // 2026-11-01 ([stated] Brad: paste a screenshot straight into a photo slot):
    // the picture goes into THIS slot through the same upload as a picked file.
    // config.js rrPasteInto reads the clipboard (one reader) and explains when it can't.
    var _pasteBtn = _pickerEl.querySelector('#picker-btn-paste');
    if (_pasteBtn) _pasteBtn.addEventListener('click', function() {
      rrPasteInto(null, function (f) {
        var sid = _pickerStepId, vk = _pickerViewKey;
        closePhotoPicker();
        if (!sid || !vk) { showToast('Photo slot lost — please try again', 3000, true); return; }
        uploadWizardPhoto(f, sid, vk);
      });
    });
    // Close on backdrop click
    // noBack: this sheet is built once and hidden; showPhotoSourcePicker pushes
    // 'photo-picker' when it OPENS (audit findings 5/11/12 — see rrDismissGuard)
    bindOverlayClose(_pickerEl, function() { closePhotoPicker(); }, { noBack: true });
    document.body.appendChild(_pickerEl);
  }

  // Build identify modal v2 if not already present.
  // Photo drop / file picker + scale + type + multi-mfr hints + Drive-staged Lens search.
  if (!document.getElementById('identify-modal')) {
    var _identEl = document.createElement('div');
    _identEl.id = 'identify-modal';
    var _isMobileIm = !!window.IS_MOBILE_UA;   // v0.9.699: width/touch offered the WEBCAM on desktops
    var _photoButtons = _isMobileIm
      ? '<button type="button" id="id-take-photo" style="flex:1;padding:0.6rem;border-radius:9px;border:1.5px solid var(--accent);background:var(--bg-card);background:color-mix(in srgb, rgb(232,64,28) 8%, var(--bg-card));color:var(--t-accent);font-family:var(--font-body);font-weight:600;font-size:0.85rem;cursor:pointer">\ud83d\udcf7 Take Photo</button>'
        + '<button type="button" id="id-pick-photo" style="flex:1;padding:0.6rem;border-radius:9px;border:1.5px solid var(--accent2);background:var(--bg-card);background:color-mix(in srgb, rgb(201,146,42) 8%, var(--bg-card));color:var(--accent2);font-family:var(--font-body);font-weight:600;font-size:0.85rem;cursor:pointer">\ud83d\uddbc\ufe0f From Gallery</button>'
      : '<button type="button" id="id-pick-photo" style="flex:1;padding:0.7rem;border-radius:9px;border:1.5px dashed var(--accent2);background:var(--bg-card);background:color-mix(in srgb, rgb(201,146,42) 6%, var(--bg-card));color:var(--accent2);font-family:var(--font-body);font-weight:600;font-size:0.9rem;cursor:pointer">\ud83d\udcc1 Upload Photo</button>';
    var _mfrChips = ['Lionel','MTH','Atlas','K-Line','Weaver','Williams','RMT','Menards','Marx','Not sure'].map(function(m) {
      return '<label class="id-mfr-chip" data-mfr="' + m + '" style="display:inline-flex;align-items:center;gap:0.35rem;padding:0.35rem 0.7rem;border-radius:14px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text-mid);font-size:0.78rem;cursor:pointer;user-select:none">'
        + '<input type="checkbox" data-mfr-cb="' + m + '" style="margin:0;cursor:pointer">'
        + '<span>' + m + '</span></label>';
    }).join(' ');
    _identEl.innerHTML =
      '<div id="identify-panel">'
      +   '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem">'
      +     '<div style="font-family:var(--font-head);font-size:1.05rem;color:var(--text);letter-spacing:0.04em">Photo ID</div>'
      +     '<button aria-label="Close" onclick="closeIdentify()" style="background:none;border:none;color:var(--text-dim);font-size:1.3rem;cursor:pointer;line-height:1">\u2715</button>'
      +   '</div>'
      +   '<div id="id-photo-area" style="margin-bottom:0.85rem">'
      +     '<div id="id-photo-preview" style="display:none;position:relative;border-radius:10px;overflow:hidden;border:1.5px solid var(--accent2);background:#000;text-align:center;margin-bottom:0.4rem">'
      +       '<img id="id-photo-img" style="max-width:100%;max-height:180px;display:block;margin:0 auto">'
      +       '<button aria-label="Remove this photo" id="id-photo-clear" type="button" style="position:absolute;top:6px;right:6px;background:rgba(0,0,0,0.7);border:1px solid var(--border);color:#fff;border-radius:6px;width:26px;height:26px;cursor:pointer;font-size:0.9rem">\u2715</button>'
      +     '</div>'
      +     '<div id="id-photo-buttons" style="display:flex;gap:0.4rem;flex-wrap:wrap">' + _photoButtons
      // 2026-11-01: a copied picture goes into the same box "pick a photo" fills (config.js rrPasteInto)
      +       rrPasteBtn('id-file-gallery', 'flex:1;padding:0.6rem;border-radius:9px;border:1.5px dashed var(--accent2);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer', true) + '</div>'
      +     '<input type="file" id="id-file-camera" accept="image/*" capture="environment" style="display:none">'
      +     '<input type="file" id="id-file-gallery" accept="image/*" style="display:none">'
      +   '</div>'
      +   '<div id="id-hints-row" style="display:flex;gap:0.4rem;margin-bottom:0.6rem">'
      +     '<div style="flex:1">'
      +       '<label style="font-size:0.7rem;color:var(--text-dim);letter-spacing:0.06em;text-transform:uppercase;font-weight:600;display:block;margin-bottom:0.2rem">Scale</label>'
      +       '<select id="id-scale" style="width:100%;padding:0.5rem;border-radius:7px;background:var(--surface2);border:1.5px solid var(--border);color:var(--text);font-size:0.85rem">'
      +         '<option value="">(any)</option>'
      +         '<option value="O gauge">O Gauge</option>'
      +         '<option value="S gauge">S Gauge</option>'
      +         '<option value="HO scale">HO</option>'
      +         '<option value="G scale">G Scale</option>'
      +         '<option value="Standard gauge">Standard Gauge</option>'
      +         '<option value="OO scale">OO</option>'
      +       '</select>'
      +     '</div>'
      +     '<div style="flex:1">'
      +       '<label style="font-size:0.7rem;color:var(--text-dim);letter-spacing:0.06em;text-transform:uppercase;font-weight:600;display:block;margin-bottom:0.2rem">Type</label>'
      +       '<select id="id-type" style="width:100%;padding:0.5rem;border-radius:7px;background:var(--surface2);border:1.5px solid var(--border);color:var(--text);font-size:0.85rem">'
      +         '<option value="">(any)</option>'
      +         '<option value="engine">Engine</option>'
      +         '<option value="boxcar">Boxcar</option>'
      +         '<option value="caboose">Caboose</option>'
      +         '<option value="passenger car">Passenger Car</option>'
      +         '<option value="flatcar">Flatcar</option>'
      +         '<option value="hopper">Hopper</option>'
      +         '<option value="tank car">Tank Car</option>'
      +         '<option value="gondola">Gondola</option>'
      +         '<option value="accessory">Accessory</option>'
      +         '<option value="building">Building / Structure</option>'
      +         '<option value="paper or advertising item">Paper / Advertising</option>'
      +         '<option value="set">Set</option>'
      +       '</select>'
      +     '</div>'
      +   '</div>'
      +   '<div id="id-mfr-block" style="margin-bottom:0.75rem">'
      +     '<label style="font-size:0.7rem;color:var(--text-dim);letter-spacing:0.06em;text-transform:uppercase;font-weight:600;display:block;margin-bottom:0.3rem">Manufacturer (pick any that might apply)</label>'
      +     '<div id="id-mfr-chips" style="display:flex;flex-wrap:wrap;gap:0.3rem">' + _mfrChips + '</div>'
      +   '</div>'
      // v0.9.1327: this was the ONE path in the app that spends a photo ID with
      // the cost stated NOWHERE — no label, no remaining count, no opt-out —
      // while the Photo Inbox card, the barcode crop screen and both batch
      // paths all say what they cost. A user reaching this modal via the Lens
      // fail-safe could press it three times on a stubborn item and spend three
      // of the day's reads without a single screen having mentioned a price.
      // Named like every other button ("Photo ID") and carrying the same
      // remaining-count line barcode.js already renders.
      +   '<button id="id-search-btn" type="button" disabled style="width:100%;padding:0.75rem;border-radius:9px;background:var(--surface2);border:1.5px solid var(--border);color:var(--text-dim);font-family:var(--font-head);font-size:0.95rem;letter-spacing:0.05em;cursor:not-allowed;margin-bottom:0.35rem">' + (((typeof rrAutoReadOn === 'function') && rrAutoReadOn()) ? '\ud83d\udd0d Photo ID \u2014 uses 1 photo ID read' : '\ud83d\udd0d Photo ID') + '</button>'
      // v0.9.1927: the reads-left line belongs to Auto Read (a beta feature).
      +   (((typeof rrAutoReadOn === 'function') && rrAutoReadOn())
          ? '<div style="font-size:0.72rem;color:var(--text-dim);text-align:center;margin-bottom:0.5rem">'
            + '<span id="id-ai-left" style="color:var(--gold)">' + ((typeof rrAiRemainingLabel === 'function' && rrAiRemainingLabel()) || ((typeof rrAiOptedOut === 'function' && rrAiOptedOut()) ? '' : 'checking reads left\u2026')) + '</span>'
            + '</div>'
          : '<div style="height:0.3rem"></div>')
      +   '<button id="id-lens-btn" type="button" disabled style="width:100%;padding:0.6rem;border-radius:9px;background:var(--surface2);border:1.5px solid var(--border);color:var(--text);font-family:var(--font-head);font-size:0.9rem;letter-spacing:0.04em;cursor:not-allowed;opacity:0.55;margin-bottom:0.5rem">\ud83d\udd0d Search Google Lens \u2197</button>'
      +   '<button id="id-paste-btn" type="button" style="width:100%;padding:0.6rem;border-radius:9px;background:var(--bg-card);background:color-mix(in srgb, rgb(58,110,165) 15%, var(--bg-card));border:1.5px solid #3a6ea5;color:#cfe3ff;font-family:var(--font-head);font-size:0.9rem;letter-spacing:0.04em;cursor:pointer;margin-bottom:0.5rem">\ud83d\udccb Paste Lens Result</button>'
      +   '<button id="id-shot-btn" type="button" style="width:100%;padding:0.6rem;border-radius:9px;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 12%, var(--bg-card));border:1.5px solid #2ecc71;color:#c9f5dc;font-family:var(--font-head);font-size:0.9rem;letter-spacing:0.04em;cursor:pointer;margin-bottom:0.5rem">\ud83d\udcf8 Read a Screenshot of the Results</button>'
      +   '<input type="file" id="id-shot-file" accept="image/*" multiple style="display:none">'
      // v0.9.1013 (Brad): tip matches the device — phones screenshot, computers
      // copy the answer and it auto-pastes on return.
      +   '<div id="id-shot-tip" style="font-size:0.72rem;color:var(--text-dim);margin:-0.2rem 0 0.5rem;text-align:center">' + (window.IS_MOBILE_UA
            ? 'Tip: your phone\'s <b>scroll capture</b> ("Capture more") grabs the whole answer in one tall screenshot — or pick several screenshots at once.'
            : 'Tip: if you copied the answer on the Google tab (<b>Ctrl+C</b>), switching back here pastes it automatically — these buttons are the backups.') + '</div>'
      +   '<details id="id-help-block" style="background:var(--surface2);border:1px solid var(--border);border-radius:7px;padding:0.4rem 0.65rem;font-size:0.75rem;color:var(--text-mid);margin-bottom:0.5rem">'
      +     '<summary style="cursor:pointer;color:var(--text);font-weight:600;font-size:0.78rem;list-style:none">How does this work? \u25b8</summary>'
      +     '<ol style="margin:0.5rem 0 0.15rem 1.1rem;padding:0;line-height:1.5">'
      +       '<li><strong>\ud83d\udd0d Photo ID</strong> answers right here in the app (fastest). Prefer Google? <strong>\ud83d\udd0d Search Google Lens</strong> opens a new tab</li>'
      +       '<li>On the Google page, <strong>select the answer text at the very top</strong> (the boxed summary Google shows first)</li>'
      +       '<li>Copy it (<kbd>Ctrl</kbd>+<kbd>C</kbd>)</li>'
      +       '<li>OR just <strong>screenshot the answer</strong> (use scroll capture for long answers)</li>'
      +       '<li>Come back to this app (app switcher / Back button) \u2014 tap <strong>\ud83d\udcf8 Read a Screenshot</strong> and pick it, or <strong>\ud83d\udccb Paste Lens Result</strong> if you copied text</li>'
      +     '</ol>'
      +     '<div style="margin-top:0.4rem;font-size:0.72rem;color:var(--text-dim)">Tip: if Google can\'t identify a real item number, you can type one below.</div>'
      +   '</details>'
      +   '<div id="id-manual-divider" style="font-size:0.7rem;color:var(--text-dim);text-align:center;margin:0.5rem 0 0.4rem">\u2014 or paste the item # you found \u2014</div>'
      +   '<div id="id-manual-row" style="display:flex;gap:0.4rem;align-items:stretch">'
      +     '<textarea id="identify-manual-input" rows="2" placeholder="e.g. 736 or paste Lens response (Enter=submit)" onkeydown="if(event.key===\'Enter\' && !event.shiftKey){event.preventDefault();useIdentifiedItem();}" style="flex:1;padding:0.5rem 0.65rem;border-radius:7px;background:var(--surface2);border:1.5px solid var(--border);color:var(--text);font-family:var(--font-mono);font-size:0.9rem;box-sizing:border-box;resize:vertical;min-height:2.4rem;line-height:1.3"></textarea>'
      +     '<button onclick="useIdentifiedItem()" style="padding:0 0.9rem;border-radius:7px;background:var(--surface2);border:1.5px solid var(--gold);color:var(--gold);font-family:var(--font-head);font-size:0.85rem;letter-spacing:0.03em;cursor:pointer;white-space:nowrap">Enter \u2192</button>'
      +   '</div>'
      // v0.9.1296 (request #28, second half): the visible landing spot for the
      // Lens paste. Every paste, clipboard read and screenshot read fills this
      // box (they all pass through _identifyProcessText), so what the answer
      // was built FROM is always on screen \u2014 especially on a hedged answer,
      // which used to swallow the pasted text entirely.
      +   '<div id="id-paste-echo" style="display:none;margin-top:0.5rem">'
      +     '<div style="font-size:0.7rem;color:var(--text-dim);letter-spacing:0.06em;text-transform:uppercase;font-weight:600;margin-bottom:0.25rem">What you pasted</div>'
      +     '<div id="id-paste-echo-text" style="max-height:96px;overflow-y:auto;background:var(--surface2);border:1px solid var(--border);border-radius:7px;padding:0.45rem 0.6rem;font-size:0.75rem;color:var(--text-mid);white-space:pre-wrap;word-break:break-word;line-height:1.45"></div>'
      +   '</div>'
      + '</div>';
    // v0.9.1791: guarded HERE, where the modal is built. The wiring used to
    // sit in a window 'load' handler in wizard-photos.js that looked this
    // element up by id — and it is created ON DEMAND when the wizard first
    // opens, which is always AFTER load. So that handler found null every
    // time and wired nothing: dead code that read like coverage.
    // noBack: built once and hidden — openIdentify pushes its Back entry when it
    // OPENS, closeIdentify pops it (audit findings 5/11/12 — see rrDismissGuard)
    rrDismissGuard(_identEl, function () { closeIdentify(); }, { noBack: true });
    document.body.appendChild(_identEl);
    // Wire interactive bits AFTER DOM insert (handlers live in wizard-photos.js).
    if (typeof _wireIdentifyModalV2 === 'function') _wireIdentifyModalV2();
  }
}

// ── Session 140 (Tier 3.19) ── Wizard manufacturer helper ──
// Returns the lowercase manufacturer for the current wizard context, derived
// from wizard.data._era via _manufacturerOfEra (defined in app.js Session 137).
// Used to gate Lionel-specific steps explicitly rather than via implicit
// data-presence checks (skipIf when no companions tab match, etc.).
function _wizardMfr() {
  try {
    if (typeof wizard === 'undefined' || !wizard.data) return '';
    // v0.9.765 (BUG-001): identify the brand from the ITEM being added FIRST.
    // The era fallback returns '' in the All Collection view, which made every
    // Lionel-only gate fail (tender photo steps skipped, box-variation hidden).
    var m = _wizAddRow() || wizard.data.matchedItem || null;   // 2026-11-01: the add's one row — no second lookup
    if (m && typeof _manufacturerOfItem === 'function') {
      var mk = _manufacturerOfItem(m);
      if (mk) return String(mk).toLowerCase();
    }
    var era = wizard.data._era || (typeof _currentEra !== 'undefined' ? _currentEra : '');
    if (typeof _manufacturerOfEra === 'function') {
      return (_manufacturerOfEra(era) || '').toLowerCase();
    }
  } catch(e) {}
  return '';
}

// v0.9.743: price-step Research — opens the same Google AI-Overview price
// search as the Research card, for the item currently in the wizard.
// v0.9.1435 (Brad): ONE resolver for "which item is this flow about" —
// Research and eBay Sold Listings ask the same identity question, and the
// v0.9.1337 era-aware answer (his 6469: Lionel PW and Atlas share numbers)
// must not exist in two copies drifting apart.
window._wizResearchIdentity = function () {
  var d = (typeof wizard !== 'undefined' && wizard.data) || {};
  var num = (d.itemNum || d.manualItemNum || d.set_num || d.is_linkedItem || '').toString().trim();
  var m = (typeof wizard !== 'undefined' && wizard.matchedItem) || d.matchedItem || {};
  if (m && m.itemNum && num && String(m.itemNum).trim() !== num) m = {};
  if ((!m || !m.itemNum) && num && typeof findMaster === 'function') {
    var _rpOwn = (d._updatePdKey && typeof state !== 'undefined' && state.personalData)
      ? state.personalData[d._updatePdKey] : null;
    // v0.9.1459: same missing-hint hole as the item-number lookup above.
    var _rpPref = _rpOwn || (typeof _wizMasterPrefer === 'function' ? _wizMasterPrefer() : null)
                  || (d._era ? { era: d._era, manufacturer: d.manufacturer || '' } : null);
    m = findMaster(num, d.variation, _rpPref) || {};
  }
  // v0.9.1838 (N5): a matched catalog row answers through the shared rules —
  // rrSearchBrand (the brand follows the GAUGE: an American Flyer piece says
  // American Flyer, not the Lionel its tab is named for) and rrSearchNumber
  // (gnum — the catalogs' spelling, 6-84631 for a modern Lionel 84631, for the
  // Google search; eBay keeps the bare number, v0.9.740). A manual entry keeps
  // its own maker and number.
  var _rowBrand = '', _gnum = num;
  if (m && m.itemNum) {
    try { if (typeof rrSearchBrand === 'function') _rowBrand = rrSearchBrand(m) || ''; } catch (eB) {}
    try { if (typeof rrSearchNumber === 'function') _gnum = rrSearchNumber(m) || num; } catch (eN) {}
  }
  return {
    num: num,
    gnum: _gnum,
    mfr: _rowBrand || m.manufacturer || ((typeof _rrAddChosenMaker === 'function') ? _rrAddChosenMaker(d) : (d.manualManufacturer || '')),   // 2026-11-03: no number-only maker
    road: m.roadName || d.manualRoadName || d.suggestedRoadName || '',
    desc: m.description || d.manualDesc || ''
  };
};

// v0.9.1435 (Brad): "add another one that does our Ebay sold prices" — same
// sold-listings URL the Want list's eBay search builds (LH_Sold + LH_Complete,
// affiliate tag included when configured), but with the RESOLVED manufacturer
// instead of that page's hardcoded 'lionel', so an MTH item searches as MTH.
window._wizEbaySold = function () {
  try {
    var i = window._wizResearchIdentity();
    if (!i.num && !i.desc) { if (typeof showToast === 'function') showToast('Enter an item number first', 2600, true); return; }
    // v0.9.1839: the number the way sellers type it (rrEbayNumber, app.js —
    // the v741 rule): a 2245-P searches as 2245. Google keeps i.gnum.
    var _ebn = (typeof rrEbayNumber === 'function') ? rrEbayNumber(i.num) : i.num;
    var q = [i.mfr || 'lionel', _ebn, i.road].filter(Boolean).join(' ').trim();
    var url = 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent(q)
      + '&_sacat=180250&LH_Sold=1&LH_Complete=1'
      + ((typeof _EPN_PARAMS !== 'undefined') ? _EPN_PARAMS : '');
    window.open(url, '_blank');
  } catch (e) { console.warn('[ebay sold]', e); }
};

window._wizResearchPrice = function () {
  try {
    var d = (typeof wizard !== 'undefined' && wizard.data) || {};
    // v0.9.839 (BUG-004, Brad's 10-2210): resolve the item the same way the
    // ADDING banner does — manual entries store manualItemNum/manualDesc,
    // and the match can live in wizard.matchedItem OR d.matchedItem.
    // v0.9.1435: resolution moved to _wizResearchIdentity (shared with the
    // eBay Sold Listings button) — the v0.9.1337 era-aware logic lives there.
    var _id = window._wizResearchIdentity();
    var num = _id.num, mfr = _id.mfr, road = _id.road, desc = _id.desc;
    // v0.9.1485 (Brad: "if the road name is in the description of the item
    // (from our master list) then we should include that too"): when the
    // row's roadName column is empty but its description NAMES a known
    // road, mine it — longest match wins, names under 4 chars skipped (the
    // v1195 'UP' lesson). GOOGLE-ONLY: eBay stays untouched (v740 — extra
    // words EXCLUDE matches there).
    try {
      if (!road && desc && typeof getMasterDistinct === 'function') {
        var _dlx = String(desc).toLowerCase();
        var _roadsAll = getMasterDistinct('roadName') || [];
        var _bestRoad = '';
        for (var _ri = 0; _ri < _roadsAll.length; _ri++) {
          var _rn = String(_roadsAll[_ri] || '').trim();
          if (_rn.length >= 4 && _dlx.indexOf(_rn.toLowerCase()) >= 0 && _rn.length > _bestRoad.length) _bestRoad = _rn;
        }
        if (_bestRoad) road = _bestRoad;
      }
    } catch (eRX) {}
    // v0.9.1477: the price search carries the era — the visible period
    // filter first, else the matched row's own period — plus the row's
    // printed production years. Without these, Google priced the prewar
    // 238 Torpedo for Brad's postwar 238 Columbia.
    var _eraTerms = '';
    try {
      var _mi = (typeof wizard !== 'undefined' && wizard.matchedItem) || null;
      // v0.9.1838 (N5): prewar and postwar only — "modern" is our internal era
      // word and Google ignores it ("Missing: modern"); year and scale still ride.
      var _pMap = { prewar: 'prewar', postwar: 'postwar' };
      var _p = String(d._searchFilterPeriod || '').trim();
      if (!_p && _mi && typeof _wizPeriodOfRow === 'function') _p = _wizPeriodOfRow(_mi) || '';
      var _yr = (_mi && _mi.yearProd) ? String(_mi.yearProd).trim() : '';
      // v0.9.1484 (Brad: "manufacturer, item number, type, era or year, AND
      // scale in the search"): scale joins — the visible Scale filter first,
      // else the matched row's own scale.
      var _sc = String(d._searchFilterScale || '').trim();
      if (!_sc && _mi && typeof _wizScaleOfRow === 'function') _sc = _wizScaleOfRow(_mi) || '';
      _eraTerms = [_pMap[_p] || '', _yr, _sc ? (_sc + ' gauge') : ''].filter(Boolean).join(' ');
    } catch (eET) {}
    var _gn = _id.gnum || num;   // v0.9.1838: the catalogs' spelling of the number (6-84631)
    var url = (typeof window._googlePriceUrl === 'function')
      ? window._googlePriceUrl(_gn, mfr, road, desc, _eraTerms)
      : 'https://www.google.com/search?q=' + encodeURIComponent([mfr, _gn, road, desc, _eraTerms].filter(Boolean).join(' ') + ' sold prices value');
    window.open(url, '_blank');
  } catch (e) { console.warn('[research price]', e); }
};

// ── Research the SET you are adding (v0.9.1234) ────────────────────────
// Brad: "add to list for later, need a research button for the set add".
//
// Every other flow has a Research button beside its value field; the set flow
// never got one. It also needs a different question asked. The price buttons
// research an ITEM — "what did one of these sell for". Standing over a box of
// trains, the question is "what IS this", and there are two ways to ask it:
//
//   • With a set number, search the number: "Lionel 1467W set …".
//   • WITHOUT one, search the pieces. The item numbers already entered on the
//     identify step are the only description of the set that exists, and
//     searching them together is exactly how a collector identifies an
//     unnumbered box. This is the case the price buttons cannot cover.
//
// One button, on the identify step, because both paths through the set flow
// (knows the number / does not) converge there.
window._wizResearchSet = function () {
  try {
    var d = (typeof wizard !== 'undefined' && wizard.data) || {};
    var rs = d._resolvedSet || null;
    var num = String((rs && rs.setNum) || d.set_num || '').trim();
    // 2026-11-03 (PLAN_2026-11-03_OWN_SETS): only a catalog set (Lionel Postwar)
    // is Lionel by fact; any other set searches under the maker the collector
    // named for it, else under no maker at all — never an assumed Lionel.
    var brand = rs ? 'Lionel' : String(d._ownSetMaker || d._searchFilterManufacturer || '').trim();
    if (/^other/i.test(brand)) brand = '';
    var q;
    if (num) {
      q = [brand, num, 'set', String((rs && rs.setName) || d._ownSetName || '').trim(),
           String((rs && rs.year) || d._ownSetYear || '').trim()]
          .filter(Boolean).join(' ') + ' sold prices value';
    } else {
      var nums = (d._enteredNums || []).slice(0, 6).filter(Boolean);
      if (!nums.length && d.set_loco) nums = [String(d.set_loco).trim()];
      if (!nums.length) {
        if (typeof showToast === 'function') {
          showToast('Add the set number, or an item number or two, and I can look it up', 3500);
        }
        return;
      }
      // a named maker searches under it; otherwise the search stays the one
      // that identifies an unnumbered Lionel Postwar set box (v0.9.1234)
      q = (brand ? brand + ' train set ' : 'Lionel postwar set ') + nums.join(' ');
    }
    window.open('https://www.google.com/search?q=' + encodeURIComponent(q), '_blank');
  } catch (e) { console.warn('[research set]', e); }
};

// What the button says depends on what it is about to search — a button that
// reads "Research this set" when no set has been named yet is a small lie.
window._wizResearchSetLabel = function () {
  var d = (typeof wizard !== 'undefined' && wizard.data) || {};
  var rs = d._resolvedSet || null;
  var num = String((rs && rs.setNum) || d.set_num || '').trim();
  if (num) return '\uD83D\uDD0D Research set ' + num;
  var n = ((d._enteredNums || []).filter(Boolean)).length;
  if (!n && d.set_loco) n = 1;
  if (!n) return '';
  return '\uD83D\uDD0D Look up what set these ' + (n === 1 ? 'number is from' : 'numbers are from');
};

// v0.9.748 (Brad): "i want our detail page and photo page" — no imitation
// modal. Hide (don't close) the wizard, open the REAL item detail page via
// _openOwnedByInvId (full header, descriptions, details card, photo grids),
// and float a return pill that drops the user back on the pricing step.
window._wizPeekDetail = function () {
  try {
    var k = wizard.data._collectionPdKey || wizard.data.selectedForSaleKey || wizard.data.selectedSoldKey;
    var pd = k ? state.personalData[k] : null;
    if (!pd) return;
    var modal = document.getElementById('wizard-modal');
    if (modal) modal.classList.remove('open');          // hide only — the sale stays in progress
    document.body.style.overflow = '';
    var old = document.getElementById('wiz-return-pill');
    if (old) old.remove();
    var pill = document.createElement('button');
    pill.id = 'wiz-return-pill';
    pill.innerHTML = '\u2190 Back to your ' + (wizard.tab === 'sold' ? 'sale' : 'listing');
    pill.style.cssText = 'position:fixed;bottom:calc(1.1rem + var(--rr-safe-b, 0px));left:50%;transform:translateX(-50%);z-index:8000;padding:0.7rem 1.3rem;border-radius:999px;border:none;background:var(--accent,#e8401c);color:#fff;font-weight:700;font-size:0.9rem;cursor:pointer;box-shadow:0 4px 18px rgba(0,0,0,0.45);font-family:var(--font-body)';
    pill.onclick = function () {
      pill.remove();
      var m = document.getElementById('wizard-modal');
      if (m) { m.classList.add('open'); document.body.style.overflow = 'hidden'; }
    };
    document.body.appendChild(pill);
    if (typeof _openOwnedByInvId === 'function' && pd.inventoryId) _openOwnedByInvId(pd.inventoryId);
    else if (typeof goToMyCollection === 'function') goToMyCollection();
  } catch (e) { console.warn('[peek]', e); }
};

// v0.9.751 (Brad): sold flow picks from the For Sale list OR the collection.
window._soldPickSrcSet = function (src) {
  if (typeof wizard !== 'undefined' && wizard.data) { wizard.data._soldPickSrc = src; renderWizardStep(); }
};

// ── v0.9.993 (Brad): ITEM TYPE dropdown — "what are you adding?" ─────────
// Replaces the "Adding something else?" chip row. Shown at the start of the
// add flow; picking a kind rebuilds the wizard for that flow. (It used to
// remember the last-used kind across adds — removed in v0.9.1281, after one
// paper add made every later "Add item" open on Paper.)
// v0.9.1036 (Brad): plain text, no picture icons — they carried no meaning
// and the phone's own dropdown blew them up to the size of the words.
const _WIZ_KINDS = [
  { id: 'cataloged', label: 'Cataloged Item' },
  // v0.9.994 (Brad): Lionel Postwar is the only era with set-composition data.
  // v0.9.2106 renamed this to plain "Set"; [stated] Brad 2026-11-04 05:18 CT:
  // "This should be left alone!" → 05:20 "that should stay the Lionel Postwar
  // set". It is the Lionel Postwar set catalog; any other maker's set is the
  // choice below it ("My Own Set — not in our catalogs"). Do not rename again.
  { id: 'set',       label: 'Lionel Postwar Set' },
  // 2026-11-03 ([stated] Brad 22:26 CT: "add a custom set, like add an item"):
  // the set-side partner of "Manual — item not in our catalogs". Opens the set
  // flow with the own-set path already chosen (_wizSetKind 'ownset'): the
  // pieces box, then "My set isn't listed — tell us about it", no catalog
  // set search. The search step's own way on stays for anyone who searched
  // first. PLAN_2026-11-03_GROUP_EXISTING.md item 7.
  { id: 'ownset',    label: 'My Own Set — not in our catalogs' },
  { id: 'paper',     label: 'Paper Item' },
  { id: 'catalogs',  label: 'Catalog' },
  { id: 'mockups',   label: 'Mock-Up' },
  { id: 'other',     label: 'Other' },
  { id: 'manual',    label: 'Manual — item not in our catalogs' },
];
function _wizCurrentKind() {
  try {
    if (wizard.data && wizard.data._manualEntry) return 'manual';
    if (wizard.tab === 'set') return (wizard.data && wizard.data._ownSet) ? 'ownset' : 'set';
    if (['paper', 'catalogs', 'mockups', 'other'].indexOf(wizard.tab) >= 0) return wizard.tab;
  } catch (e) {}
  return 'cataloged';
}
function _wizSetKind(kind) {
  // v0.9.1281: no longer remembered across adds — see openWizard.
  if (kind === _wizCurrentKind()) return;
  // Fresh restart of the add flow in the chosen kind (only offered on the
  // first screen, so nothing typed is lost).
  const _rp = (wizard.data && wizard.data._returnPage) || undefined;
  // v0.9.1278: an inbox-born add carries its photo and its staged-note key.
  // Switching kind restarts the flow — these must survive the restart, or
  // choosing "Paper Item" would silently orphan the photos back in the inbox.
  // v0.9.2053 (Mike's audit): the list is RR_INBOX_CARRY_KEYS (config.js), the
  // same one the inbox hands over — this one used to keep 4 of them, and a type
  // switched away and back dropped which photo is which view, the unit roles and
  // "also list for sale". The NUMBER rides along too: a number on screen before
  // the switch is the number after it (Cataloged ↔ Manual), never a blank box.
  const _keep = {};
  let _carryNum = '', _carryMfr = '';
  try {
    const _ck = (typeof RR_INBOX_CARRY_KEYS !== 'undefined') ? RR_INBOX_CARRY_KEYS : ['_addPhotoDriveId', '_addPhotoDriveIds', '_fromInbox', '_pinStagedNum'];
    _ck.forEach(function (k) {
      if (wizard.data && wizard.data[k] !== undefined) _keep[k] = wizard.data[k];
    });
    const _d0 = wizard.data || {};
    _carryNum = String(_d0.itemNum || _d0.manualItemNum || '').trim();
    // 2026-11-01 ("Add manually?" on the nothing-found lines): the maker
    // picked in the Manufacturer filter rides into Manual's "Who made this
    // item?" — the collector already told us.
    _carryMfr = String(_d0._searchFilterManufacturer || _d0._typedSearchMfr || _d0.manualManufacturer || '').trim();
  } catch (e) {}
  // 2026-12-21 (wanthand, PLAN_2026-12-21_WANT_HAND_ENTRY.md; customer Paul Harris:
  // "I have tried twice to add an item to my Want List and it is ending up in my
  // Collection"; [stated] Brad 18:35 ET "Yes and emergency ship it"): a Want add
  // STAYS a Want add. This line used to restart every kind as tab 'collection', so
  // "Add manually?" on the Want list's nothing-found box saved to My Collection.
  if (wizard && wizard.tab === 'want') { _wizSetKindWant(kind, _rp, _carryNum, _carryMfr); return; }
  wizard = { step: 0, tab: 'collection', data: Object.assign({ tab: 'collection', _returnPage: _rp, itemCategory: 'lionel' }, _keep), steps: getSteps('collection'), matchedItem: null };
  if (kind === 'cataloged') {
    if (_carryNum) wizard.data.itemNum = _carryNum;
    renderWizardStep();
    if (_carryNum) {
      try { const _inp = document.getElementById('wiz-input'); if (_inp) _inp.value = _carryNum; } catch (eI) {}
      try { if (typeof debouncedItemSuggestions === 'function') debouncedItemSuggestions(_carryNum); } catch (eS) {}
    }
    return;
  }
  if (kind === 'manual' && _carryNum) wizard.data.manualItemNum = _carryNum;
  if (kind === 'manual' && _carryMfr) wizard.data.manualManufacturer = _carryMfr;
  // 2026-11-01 (Lars typed the set 1467W in the item box): the SAME carry takes
  // a Lionel Postwar set number into the set flow, which opens ON that set —
  // its variant picker when the number has several, its pieces either way.
  // A number that is not a Postwar set starts the set flow as before.
  let _carrySet = '';
  if (kind === 'set' && _carryNum && typeof rrPostwarSetVariants === 'function') {
    let _tok = _carryNum;
    try { if (typeof _extractSearchItemNum === 'function') _tok = _extractSearchItemNum(_carryNum.toLowerCase()) || _carryNum; } catch (eT) {}
    const _sv = rrPostwarSetVariants(_tok);
    if (_sv.length) _carrySet = _sv[0].setNum;
  }
  if (_carrySet) { wizard.data.set_knowsNum = 'Yes'; wizard.data.set_num = _carrySet; }
  // 2026-11-03: "My Own Set" is the set flow with the own-set path chosen up
  // front. A number typed before the switch rides in as the first piece; the
  // maker filter rides in as the set's maker (shown on the own-set step).
  if (kind === 'ownset') {
    const _chosenOwn = wizardChooseCategory('set');
    Promise.resolve(_chosenOwn).then(function () { _wizOpenOwnSet(_carryNum, _carryMfr); });
    return;
  }
  const _chosen = wizardChooseCategory(kind);
  if (_carrySet) Promise.resolve(_chosen).then(function () { _wizOpenSetOn(_carrySet); });
}
// wanthand: the kind switch on a Want add. Manual → the Want list's own hand-entry
// steps (getSteps('want'), wizard-steps.js), the number and maker carried in; Set →
// the Want list's set steps with the set number filled in; anything else → the Want
// add again (the kind selector is not offered on a Want add). Never a collection add.
function _wizSetKindWant(kind, rp, carryNum, carryMfr) {
  var d = { tab: 'want', _returnPage: rp, _era: 'all', itemCategory: 'lionel' };
  if (kind === 'manual') {
    d.itemCategory = 'manual';
    d._manualEntry = true;
    if (carryNum) d.manualItemNum = carryNum;
    if (carryMfr) d.manualManufacturer = carryMfr;
  } else if (kind === 'set' || kind === 'ownset') {
    d.itemCategory = 'set';
    // review: set_num only — the save reads itemNum first, so an edited set box must win
    if (carryNum) { d.set_num = carryNum; d.want_set_num = carryNum; }
  } else if (carryNum) {
    d.itemNum = carryNum;
  }
  wizard = { step: 0, tab: 'want', data: d, steps: [], matchedItem: null };
  wizard.steps = getSteps('want');
  renderWizardStep();
  if (kind !== 'manual' && kind !== 'set' && kind !== 'ownset' && carryNum) {
    try { const _inp = document.getElementById('wiz-input'); if (_inp) _inp.value = carryNum; } catch (eI) {}
    try { if (typeof debouncedItemSuggestions === 'function') debouncedItemSuggestions(carryNum); } catch (eS) {}
  }
}
if (typeof window !== 'undefined') window._wizSetKindWant = _wizSetKindWant;
// The set flow, opened as the collector's OWN set (no Lionel set search): the
// pieces box ("Identify your set" with _ownSet already on — no catalog
// suggestions, the continue button reads "My set isn't listed — continue"),
// then the own-set step. Same _startOwnSet as the link on the search step.
function _wizOpenOwnSet(carryNum, carryMfr) {
  try {
    if (!wizard || wizard.tab !== 'set') return;
    const _ix = (wizard.steps || []).findIndex(function (st) { return st && st.id === 'set_components'; });
    if (_ix < 0) return;
    wizard.data._ownSet = true;
    wizard.data.set_knowsNum = 'No';
    wizard.data._enteredNums = carryNum ? [String(carryNum).toUpperCase()] : [];
    if (carryMfr) { wizard.data._ownSetMaker = carryMfr; wizard.data._searchFilterManufacturer = carryMfr; }
    wizard.step = _ix;
    renderWizardStep();
  } catch (e) { console.warn('[own set from the Add list]', e); }
}
if (typeof window !== 'undefined') window._wizOpenOwnSet = _wizOpenOwnSet;
// The set flow, opened on one Lionel Postwar set: the "Identify your set" step,
// then its own _confirmSetMatch — the variant picker for a number with several
// variants, otherwise straight on to the set's details with its pieces.
function _wizOpenSetOn(setNum) {
  try {
    if (!wizard || wizard.tab !== 'set') return;
    const _ix = (wizard.steps || []).findIndex(function (st) { return st && st.id === 'set_components'; });
    if (_ix < 0) return;
    wizard.data.set_knowsNum = 'Yes';
    wizard.data.set_num = setNum;
    wizard.step = _ix;
    renderWizardStep();
    // 2026-11-15 (prewarsets): the era of the set row that was tapped (left by
    // _wizPickSetRow) — a number on two set lists opens the one that was tapped.
    const _pickEra = String((typeof window !== 'undefined' && window._rrPickSetEra) || '');
    if (typeof window !== 'undefined') window._rrPickSetEra = '';
    if (typeof window._confirmSetMatch === 'function') window._confirmSetMatch(setNum, undefined, _pickEra);
  } catch (e) { console.warn('[set from item box]', e); }
}
if (typeof window !== 'undefined') window._wizOpenSetOn = _wizOpenSetOn;
// v0.9.1039: ONE definition of the Item Type selector. The header (phones)
// and the in-form bar (desktop) both render this — they cannot drift apart.
function _wizKindSelectHtml(cur, compact) {
  return '<select id="wiz-kind-select" onchange="_wizSetKind(this.value)" style="' +
    'width:100%;padding:' + (compact ? '0.4rem 0.55rem' : '0.6rem 0.75rem') + ';border-radius:8px;border:2px solid #2980b9;' +
    'background:#f7f0dc;color:var(--t-link);font-family:var(--font-head);font-weight:700;' +
    'font-size:' + (compact ? '0.9rem' : '0.92rem') + ';cursor:pointer;box-sizing:border-box">' +
    _WIZ_KINDS.map(function (k) {
      return '<option value="' + k.id + '"' + (k.id === cur ? ' selected' : '') + '>' + k.label + '</option>';
    }).join('') +
    '</select>';
}

function _syncWizKindBar(s) {
  const bar = document.getElementById('wizard-kind-bar');
  if (!bar) return;
  let show = false;
  try {
    const d = wizard.data || {};
    // 2026-12-21 (wanthand, review): a Want add offers no Item Type selector — its
    // kinds (Paper, Mock-Up, Own Set …) are collection kinds the Want list has not
    if (wizard.tab === 'want') {
      show = false;
    } else if (d._manualEntry) {
      show = !!(s && s.id === 'manualManufacturer');
    } else if (wizard.tab === 'collection') {
      show = !!(s && s.id === 'itemNumGrouping' && d.itemCategory === 'lionel' && !d._fillItemMode && !d.boxOnly)
          // v0.9.1278 (Brad's framed Southern poster): an add from the photo
          // inbox jumps PAST the first screen when the number matches the
          // catalog (v0.9.889, his ask) — which also jumped past the only
          // place the Item Type selector lives. A poster is not a train.
          // For inbox-born adds the selector stays available on the landing
          // step too, so "paper item" is one dropdown away, not a dead end.
          || !!(d._fromInbox && wizard.step <= 1 && d.itemCategory === 'lionel' && !d._fillItemMode && !d.boxOnly);
    } else if (['set', 'paper', 'catalogs', 'mockups', 'other'].indexOf(wizard.tab) >= 0) {
      show = wizard.step === 0;
    }
  } catch (e) { show = false; }
  const head = document.getElementById('wizard-kind-head');
  const title = document.getElementById('wizard-title');
  if (!show) {
    bar.style.display = 'none'; bar.innerHTML = '';
    { const _ks = document.getElementById('wizard-kind-side'); if (_ks) { _ks.style.display = 'none'; _ks.innerHTML = ''; } }   // v0.9.1970
    if (head) { head.style.display = 'none'; head.innerHTML = ''; }
    if (title) title.style.display = '';
    return;
  }
  const cur = _wizCurrentKind();
  // v0.9.1039 (Brad): phones put it in the header, in place of the title.
  // 2026-11-08 setlayout (T-2026-11-04-03, Brad's phone: the "Do you know the
  // set number?" title was missing above Yes / No): only the item-number step
  // gives its title up — there the box right below is plainly the number. Every
  // other first step (Set, Paper, Catalogs, Mock-Ups, Other) asks a question,
  // and the question stays, under the Item Type box.
  if (window.IS_MOBILE_UA && head) {
    { const _ks = document.getElementById('wizard-kind-side'); if (_ks) { _ks.style.display = 'none'; _ks.innerHTML = ''; } }   // v0.9.1970
    head.style.display = '';
    head.innerHTML = _wizKindSelectHtml(cur, true);
    if (title) title.style.display = (s && s.type === 'itemNumGrouping') ? 'none' : '';
    bar.style.display = 'none'; bar.innerHTML = '';
    return;
  }
  if (title) title.style.display = '';
  if (head) { head.style.display = 'none'; head.innerHTML = ''; }
  // v0.9.1970 (Brad: step 1 scrolled on his laptop): a computer's wide box
  // puts Item Type in the header, beside the title — a whole row back for the
  // match list. Same selector (_wizKindSelectHtml), same handler.
  const side = document.getElementById('wizard-kind-side');
  if (side) { side.style.display = 'none'; side.innerHTML = ''; }
  if (side && typeof _wizWide === 'function' && _wizWide()) {
    bar.style.display = 'none'; bar.innerHTML = '';
    side.style.display = '';
    side.innerHTML = '<div class="wiz-kind-side-lbl">Item Type</div>' + _wizKindSelectHtml(cur, true);
    return;
  }
  bar.style.display = '';
  bar.innerHTML =
    '<div style="font-size:0.7rem;color:var(--text-dim);letter-spacing:0.08em;text-transform:uppercase;font-weight:600;margin:0.6rem 0 0.25rem">Item Type</div>' +
    _wizKindSelectHtml(cur, false);
}
if (typeof window !== 'undefined') { window._wizSetKind = _wizSetKind; }

async function openWizard(tab) {
  // v0.9.1599 (Brad: train shows have no wifi): the v826 view-only refusal
  // is gone. The wizard runs on cached catalog data offline; the save is
  // recorded by the write-outbox (sheets.js) and auto-sends after reconnect
  // (appends) or waits behind Review & send (edits). Photos: the wizard's
  // photo step stages nothing itself offline — Quick Capture / Batch Add
  // stage into the inbox (v1590) and that is the offline photo path.
  if (window._offlineMode && typeof showToast === 'function') {
    showToast('You\u2019re offline \u2014 items save on this device and go up when you reconnect.', 3200);
  }
  // v0.9.840 (Phase C): no subscription = read-only. v0.9.1893: the welcome /
  // lock screen (vault.js) covers the app then, so this is only a backstop.
  if (window._readOnlyMode) {
    if (typeof rrReadOnlyToast === 'function') rrReadOnlyToast();   // v0.9.1900: one wording (RR_READONLY_TEXT)
    return;
  }
  // v0.9.2071: a list switched off in this collection — say so BEFORE any
  // loading, so nothing opens late (renderWizardStep holds the same door for
  // the paths that do not come through here).
  if (typeof rrAddAllowed === 'function' && !rrAddAllowed(tab)) return;
  // Session 154: Want lookups span the whole catalog — load every era first
  // (instant if cached) so search isn't capped to the current era.
  if (tab === 'want' && typeof _currentEra !== 'undefined' && _currentEra !== 'all'
      && typeof loadAllErasMode === 'function') {
    try { await loadAllErasMode(); } catch(e) { console.warn('[want all-eras load]', e); }
  }
  _buildWizardModal();
  // Start wizard pre-set to a specific tab, skipping the tab picker step
  const _activePg = document.querySelector('.page.active');
  // v0.9.905 (Brad, item [7]): prefer the single-source last-page memory so
  // Cancel returns the user to where they actually were, never a stray
  // Dashboard default.
  const _returnPage = window._rrLastPage || (_activePg ? _activePg.id.replace('page-', '') : 'dashboard');
  // v0.9.1942 (Brad: "then i cancelled and tried again, and it still shows the
  // picture. it shouldn't show anything as i haven't selected anything yet"):
  // the Photo ID / Lens shot is held in window._idLastPhotoFile for the add it
  // was taken in; a NEW add starts with none. _rrClearHeldIdPhoto is the one clear.
  _rrClearHeldIdPhoto();
  wizard = { step: 0, tab: tab, data: { tab: tab, _returnPage: _returnPage }, steps: getSteps(tab), matchedItem: null };
  // Phase 2 streamline (Session post-216): for collection adds, default
  // itemCategory to 'lionel' so the category-picker step auto-skips. The
  // user can still switch to Set/Paper/Mock-Up/Other/Manual via the chip
  // row on the Item Number step.
  if (tab === 'collection') {
    wizard.data.itemCategory = 'lionel';
    wizard.steps = getSteps(tab);
    // Session 157: pre-warm the all-eras fallback dataset so that if the
    // user searches for an item outside the current era, the widened search
    // is instant. Non-blocking; never changes the current view/era.
    if (typeof _currentEra !== 'undefined' && _currentEra !== 'all'
        && typeof _getAllErasMasterForSearch === 'function') {
      _getAllErasMasterForSearch().then(function () {
        // dashmaker: the full catalog is in — its makers join the list on screen
        if (typeof _wizRefreshMakerList === 'function') _wizRefreshMakerList();
      }).catch(function(){});
    }
  }
  // Session 154: Want skips the category/era picker and lands on the catalog
  // search, scoped to All Collection so any item is findable.
  if (tab === 'want') {
    wizard.data.itemCategory = 'lionel';
    wizard.data._era = 'all';
    wizard.steps = getSteps(tab);
  }
  document.getElementById('wizard-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
  // Register with BackStack so device back cleanly steps through wizard
  // steps (and closes on step 1). Replaces the old in-line pushState
  // because BackStack handles history entry pushing itself.
  if (window.BackStack) window.BackStack.push('wizard', _wizardBackHandler);
  // Skip old-style 'choice' tab picker — but NOT itemCategory (we want that shown)
  if (wizard.steps[0] && wizard.steps[0].type === 'choice') {
    wizard.step = 1;
  }
  // Pre-set lionel category if opening collection directly
  if (tab === 'collection' && !wizard.data.itemCategory) {
    // Don't pre-set — let user choose category first
  }
  renderWizardStep();
  // v0.9.1281 (Brad: "when i hit add item, it goes straight to add paper").
  // v0.9.993 made the ITEM TYPE selector remember last-used, so the wizard
  // reopened on whatever kind the previous add was. That memory was near
  // harmless while the selector was hard to reach — and became a trap the
  // day v0.9.1278 made it easy: one paper add and every add after opened on
  // Paper. Removed. "Add item" always starts as an item; the selector is one
  // tap away when it is not one. The stored key is cleared so devices that
  // carry it do not keep a dead value forever (same rule as v0.9.1276's
  // rr_capture_home_era cleanup).
  if (tab === 'collection') {
    try { localStorage.removeItem('lv_add_kind'); } catch (e) {}
  }
  // v0.9.1893 (Brad): "the first time they go to add an item we need a pop up
  // to explain scanning and photo id" — once per account (app-misc.js).
  try { if (typeof rrMaybeShowAddHelp === 'function') rrMaybeShowAddHelp(); } catch (e) {}
}

// ── 2026-12-21 (addresume): an unfinished add survives the app starting over ──
// Customer Ralph (report #85, Android 10): "Item did not save to collection. App
// rebooted and went to collection page." A phone short of memory closes the
// page while the camera is open; coming back starts the app over and the Add
// window's answers were gone (they lived only in wizard.data until Save).
// [stated] Brad 2026-12-21 15:04 CT "Yes and then emergency ship it"
// (PLAN_2026-12-21_ADD_RESUME.md).
// ONE owner for the kept add: rrAddDraftSave / rrAddDraftLoad / rrAddDraftClear /
// rrAddDraftOffer / rrAddDraftResume. Kept in localStorage (written at once —
// the page can be closed a moment later) per device and per signed-in account.
// Saved after every step drawn (the renderWizardStep wrapper below), after each
// picture upload, and when a picture chooser opens. Cleared by every close of
// the window (_doCloseWizard). Words and limits: RR_ADD_RESUME (config.js).

// Is there anything in this add worth asking about / keeping? ONE answer —
// closeWizard's "Discard this item?" asks it too.
function _wizHasData(d) {
  d = d || {};
  return !!(
    d.itemNum || d.variation || d.condition || d.pricePaid || d.priceItem ||
    d.userEstWorth || d.notes || d.salePrice || d.askingPrice ||
    (d._drivePhotos && d._drivePhotos.length > 0) || d.manualItemNum ||
    (d._rrAddUploads && d._rrAddUploads.length > 0)   // 2026-11-07: a picture already uploaded is something to ask about
  );
}
if (typeof window !== 'undefined') window._wizHasData = _wizHasData;

function _rrAddDraftCfg() {
  var C = (typeof window !== 'undefined' && window.RR_ADD_RESUME) || {};
  return {
    key: C.key || 'rr_add_draft', days: C.days || 7, maxChars: C.maxChars || 400000,
    tabs: C.tabs || ['collection', 'want'], words: C
  };
}
function _rrAddDraftAcct() {
  try { return String((state && state.user && state.user.email) || '').trim().toLowerCase(); } catch (e) { return ''; }
}
// What can be kept: plain words, numbers, lists and objects. Pictures in the
// page's memory (File / Blob), page parts and blob: addresses mean nothing after
// a restart and are left out; a very long text (a picture as text) too.
function _rrAddDraftReplacer(k, v) {
  if (v === null || v === undefined) return v;
  if (typeof v === 'function') return undefined;
  if (typeof Blob !== 'undefined' && v instanceof Blob) return undefined;
  if (typeof Node !== 'undefined' && v instanceof Node) return undefined;
  if (typeof v === 'string') {
    if (/^blob:/.test(v)) return undefined;
    if (v.length > 20000) return undefined;
  }
  return v;
}
// Kept only for a collection / Want / set add with something in it. A set walk
// (setresume, 2026-12-21; [stated] Brad 18:30 ET "Yes") is kept too, saved
// pieces and all: before it is opened again the sheet is read, so a piece that
// was saved just as the page closed is never asked for — or saved — twice
// (rrAddDraftSetCatchUp).
function _rrAddDraftEligible(tab, d) {
  var cfg = _rrAddDraftCfg();
  if (cfg.tabs.indexOf(tab) < 0) return false;
  if (!d || d._saveComplete || d._rrDiscardConfirmed || d._rrDiscarded) return false;
  if (d._photoOnly || d._updatePdKey) return false;   // adding pictures to / updating a copy already saved: not an add
  if (tab === 'set' && (d._resolvedSet || d._ownSetName || (d._enteredNums && d._enteredNums.length) || (d._setFinalItems && d._setFinalItems.length))) return true;
  return _wizHasData(d);
}
// The rows of the collection that carry this walk's Group ID, as { inv, num }.
function _rrAddDraftGroupRows(gid) {
  var all = (state && state.personalData) || {};
  return Object.keys(all).filter(function (k) { var p = all[k]; return p && p.owned && gid && String(p.groupId || '') === String(gid); })
    .map(function (k) { return { inv: String(all[k].inventoryId || ''), num: String(all[k].itemNum || '') }; });
}
// An add kept BEFORE this start of the app and not asked about yet: a new add
// begun before the question shows (a slow phone still loading) must neither
// replace it nor clear it. The question comes when that new add is closed.
var _rrAddDraftMine = false, _rrAddDraftAsked = false;
var _rrAddDraftBusy = false;   // setresume: the sheet is being read before a kept add opens — nothing may replace it meanwhile
function _rrAddDraftHeld() { return !_rrAddDraftMine && (_rrAddDraftBusy || !_rrAddDraftAsked) && !!rrAddDraftLoad(); }
function rrAddDraftSave() {
  try {
    if (_rrAddDraftHeld()) return false;
    if (typeof wizard === 'undefined' || !wizard || !wizard.data) return false;
    var m = document.getElementById('wizard-modal');
    if (!m || !m.classList.contains('open')) return false;
    var cfg = _rrAddDraftCfg(), acct = _rrAddDraftAcct();
    if (!acct) return false;
    if (!_rrAddDraftEligible(wizard.tab, wizard.data)) {
      // an add that is no longer worth keeping (emptied, saved, discarded) lets go
      var cur = rrAddDraftLoad(true);
      if (cur) rrAddDraftClear();
      return false;
    }
    var st = wizard.steps && wizard.steps[wizard.step];
    var d = wizard.data;
    var rec = {
      v: 1, acct: acct, at: Date.now(), tab: wizard.tab, step: wizard.step,
      stepId: (st && st.id) || '', label: String(d.itemNum || d.manualItemNum || d.eph_title || '').trim(),
      data: d, matched: wizard.matchedItem || null
    };
    if (d._setGroupId) {
      // what is in the group NOW — a row found later that is not here is a piece saved after this
      rec.setKnown = _rrAddDraftGroupRows(d._setGroupId);
      // the copies picked with "use the one I have", by identity (a store key can be a position)
      rec.setUsed = (d._setUsedOwned || []).map(function (k) { var p = (state.personalData || {})[k] || {}; return { key: k, inv: String(p.inventoryId || ''), num: String(p.itemNum || '') }; });
    }
    var txt = JSON.stringify(rec, _rrAddDraftReplacer);
    if (!txt || txt.length > cfg.maxChars) return false;
    localStorage.setItem(cfg.key, txt);
    _rrAddDraftMine = true;
    return true;
  } catch (e) { return false; }
}
// The kept add for THIS account, or null. anyAcct: any account's (to clear it).
function rrAddDraftLoad(anyAcct) {
  try {
    var cfg = _rrAddDraftCfg();
    var txt = localStorage.getItem(cfg.key);
    if (!txt) return null;
    var rec = JSON.parse(txt);
    if (!rec || !rec.data || !rec.tab) return null;
    if (!rec.at || (Date.now() - rec.at) > cfg.days * 86400000) {   // older than the limit: gone quietly
      localStorage.removeItem(cfg.key);
      return null;
    }
    if (!anyAcct && rec.acct !== _rrAddDraftAcct()) return null;
    return rec;
  } catch (e) { return null; }
}
function rrAddDraftClear() {
  if (_rrAddDraftHeld()) return;
  try { localStorage.removeItem(_rrAddDraftCfg().key); } catch (e) {}
}
// ── setresume (2026-12-21): what the SHEET says, before a kept add is opened ──
// Null when it cannot be told (offline, saves still waiting to go out, Google
// not answering). rows: every collection row as its record; sets: My Sets rows.
async function _rrAddDraftReadSheet(ms) {
  try {
    if (window._offlineMode || (typeof navigator !== 'undefined' && navigator.onLine === false)) return null;
    if (typeof window.rrOutboxCount === 'function' && window.rrOutboxCount() > 0) return null;
    var sid = state.personalSheetId;
    if (!sid || typeof _rrReadTabs !== 'function') return null;
    var got = await Promise.race([
      _rrReadTabs(sid, [PERSONAL_TAB + '!A3:' + personalColLetter(PERSONAL_SCHEMA[PERSONAL_SCHEMA.length - 1].field), 'My Sets!A3:O'], ['My Collection', 'My Sets']),
      new Promise(function (res) { setTimeout(function () { res(null); }, ms); })
    ]);
    if (!got || sid !== state.personalSheetId) return null;
    if (got.some(function (g) { return !g || g._failed || g.error || typeof g.range !== 'string'; })) return null;
    return {
      sid: sid,
      rows: (got[0].values || []).map(function (r, i) {
        if (!rrPersonalRowHasItem(r)) return null;
        var rec = rrPersonalRecordFromRow(r, i + 3);
        return rrRecordMovedOut(rec) ? null : rec;
      }).filter(Boolean),
      sets: (got[1].values || []).map(function (r) { return { num: String((r && r[0]) || '').trim(), gid: String((r && r[6]) || '') }; })
    };
  } catch (e) { return null; }
}
// The same piece, however its ending is written (2343P · 2343-P · 2343). A
// piece's own box, carton or sheet row is never the piece.
function _rrAddDraftSameNum(a, b) {
  var f = function (x) { return String(normalizeItemNum(x)).trim().toUpperCase(); };
  a = f(a); b = f(b);
  if (!a || !b) return false;
  if (a === b) return true;
  if (/-(BOX|MBOX|IS)$/.test(a) || /-(BOX|MBOX|IS)$/.test(b)) return false;
  var g = function (x) { x = x.replace(/-/g, ''); return /\d/.test(x) ? x.replace(/[PDTC]+$/, '') : x; };
  return g(a) === g(b);
}
// Brings a kept set walk level with the sheet. Rows of its group that were not
// there when it was last kept are pieces saved as the page closed: each is
// written down exactly as its save would have (count, Cancel's list, the
// engine's price) and the walk moves past it. Returns the numbers caught up.
function rrAddDraftSetCatchUp(d, rec, rows) {
  var gid = String(d._setGroupId || ''), items = d._setFinalItems || [], out = [];
  var here = rows.filter(function (r) { return String(r.groupId || '') === gid; });
  var known = (rec.setKnown || []).slice();
  // a row known then and still there is not new…
  here = here.filter(function (r) {
    var i = known.findIndex(function (k) { return k.inv && k.inv === String(r.inventoryId || ''); });
    if (i < 0) return true;
    known.splice(i, 1);
    return false;
  });
  // …nor one that only got a new inventory number since (the send queue does that)
  known.forEach(function (k) {
    var i = here.findIndex(function (r) { return String(r.itemNum || '') === k.num; });
    if (i >= 0) here.splice(i, 1);
  });
  d._setItemsSaved = d._setItemsSaved || [];
  d._setAddedKeys = Array.isArray(d._setAddedKeys) ? d._setAddedKeys : [];
  var idx = d._setItemIndex || 0, first = true;
  while (idx < items.length && here.length) {
    var want = [items[idx]];
    if (first && rec.tab === 'collection' && d.itemNum) want.unshift(d.itemNum);   // the number may have been changed on the way
    var at = here.findIndex(function (r) { return want.some(function (w) { return _rrAddDraftSameNum(r.itemNum, w); }); });
    if (at < 0) break;
    var r = here.splice(at, 1)[0];
    d._setItemsSaved.push(String(r.itemNum));
    out.push(String(r.itemNum));
    d._setAddedKeys.push({ key: String(r.inventoryId || ''), inv: String(r.inventoryId || ''), num: String(r.itemNum || ''), gid: gid });
    if (idx === 0) {
      d._setPrice = d.priceItem || d._setPrice || String(r.priceItem || '');
      d._setDate  = d.datePurchased || d._setDate || String(r.datePurchased || '');
      d._setWorth = d.userEstWorth || d._setWorth || String(r.userEstWorth || '');
      if (!d._setCondition && r.condition) d._setCondition = parseInt(r.condition, 10) || 7;
    }
    if (first) { d._setUploadsAll = (d._setUploadsAll || []).concat(d._rrAddUploads || []); d._rrAddUploads = []; }
    first = false;
    idx++;
  }
  if (out.length) {
    // box, carton and sheet rows those pieces wrote belong to the walk too (Cancel takes them back)
    here.forEach(function (r) {
      var m = String(r.itemNum || '').match(/^(.*)-(BOX|MBOX|IS)$/i);
      if (m && r.inventoryId && out.some(function (n) { return _rrAddDraftSameNum(n, m[1]); }))
        d._setAddedKeys.push({ key: String(r.inventoryId), inv: String(r.inventoryId), num: String(r.itemNum), gid: gid });
    });
    d._setItemIndex = idx;
    d._setEntryMode = 'full';   // an "add them all at once" cut short goes on piece by piece
  }
  return out;
}
// A kept add that is not opened now stays kept, and is asked about again.
function _rrAddDraftLater(msg) {
  _rrAddDraftBusy = false; _rrAddDraftAsked = false;
  if (msg && typeof showToast === 'function') showToast(msg, 8000, true);
  setTimeout(_rrAddDraftTick, 60000);
  return false;
}
function _rrAddDraftDone(msg) {
  _rrAddDraftBusy = false; _rrAddDraftAsked = true;
  rrAddDraftClear();
  if (msg && typeof showToast === 'function') showToast(msg, 7000);
  return false;
}
// Opens the Add window on the kept add: the same tab, every answer, the step
// where it stopped (found by the step's id — never a remembered position alone).
async function rrAddDraftResume(rec) {
  if (_rrAddDraftBusy) return false;
  rec = rec || rrAddDraftLoad();
  if (!rec) return false;
  var W = _rrAddDraftCfg().words;
  var d = rec.data || {};
  var lastPic = !!(d._rrPickerOpenAt || d._photoUploadsInFlight);
  delete d._rrPickerOpenAt;
  d._photoUploadsInFlight = 0;   // an upload cut off by the restart will never land
  // a save that was running when the page closed is not running now: its lock must not hold the next one
  delete d._wizSaveLock; delete d._setSaveLock; delete d._setOwnedLinked; delete d._setUnadopted;
  var isSet = !!d._setGroupId, caught = [];
  if (isSet || d._photoInventoryId) {
    _rrAddDraftBusy = true;
    if (isSet && typeof showToast === 'function') showToast(W.checking || 'Checking your collection\u2026', 2500);
    var sheet = await _rrAddDraftReadSheet(isSet ? 20000 : 6000);
    var open = document.getElementById('wizard-modal');
    if (open && open.classList.contains('open')) return _rrAddDraftLater('');   // another add was begun meanwhile: asked again after it
    if (isSet) {
      if (!sheet) return _rrAddDraftLater(W.cantCheck);
      var gid = String(d._setGroupId);
      if (rec.setUsed) d._setUsedOwned = rec.setUsed.map(function (u) {
        // by inventory ID; a copy that cannot be named for certain is refused — and said — when the set saves
        var all = state.personalData || {};
        var same = function (k) { var p = all[k]; return !!(u.inv && p && p.owned && String(p.inventoryId || '') === u.inv && String(p.itemNum || '') === u.num); };
        return same(u.key) ? u.key : (Object.keys(all).find(same) || '');
      });
      var setNum = String(d._ownSet ? (d._ownSetNum || d.set_num || '') : (d._resolvedSet ? d._resolvedSet.setNum : (d.set_num || ''))).trim();
      if (sheet.sets.some(function (x) { return x.gid === gid && (!d._addToGroupGid || x.num === setNum); })) {
        // the set itself was saved as the page closed; only the "use the one I have" copies may be left to join
        if ((d._setUsedOwned || []).length && typeof rrSetLinkUsedOwned === 'function') {
          try { await rrSetLinkUsedOwned(d, gid, _rrAddDraftSetLabel(rec)); } catch (eL) {}
        }
        return _rrAddDraftDone(String(W.setDone || '').replace('{set}', _rrAddDraftSetLabel(rec)));
      }
      caught = rrAddDraftSetCatchUp(d, rec, sheet.rows);
      // the app's own list must hold those rows (Cancel, the counts) before the walk goes on
      if (d._setAddedKeys && d._setAddedKeys.length && rrSetWalkAddedNow(d).length < d._setAddedKeys.length) {
        try { await _loadPersonalFromSheets(sheet.sid); } catch (eP) {}
        if (open && open.classList.contains('open')) return _rrAddDraftLater('');
      }
    } else if (sheet && sheet.rows.some(function (r) { return String(r.inventoryId || '') === String(d._photoInventoryId) && _rrAddDraftSameNum(r.itemNum, d.itemNum || d.manualItemNum); })) {
      return _rrAddDraftDone(String(W.itemDone || '').replace('{item}', rec.label || W.anItem || ''));   // it was saved as the page closed
    }
    _rrAddDraftBusy = false; _rrAddDraftAsked = true;
  }
  if (rec.tab === 'want' && typeof _currentEra !== 'undefined' && _currentEra !== 'all' && typeof loadAllErasMode === 'function') {
    try { await loadAllErasMode(); } catch (e) {}
  }
  _buildWizardModal();
  if (!d._returnPage) d._returnPage = window._rrLastPage || 'browse';
  wizard = { step: 0, tab: rec.tab, data: d, steps: [], matchedItem: rec.matched || null };
  wizard.steps = getSteps(rec.tab);
  var at = -1;
  if (rec.stepId) for (var i = 0; i < wizard.steps.length; i++) { if (wizard.steps[i] && wizard.steps[i].id === rec.stepId) { at = i; break; } }
  if (at < 0) at = Math.max(0, Math.min(Number(rec.step) || 0, wizard.steps.length - 1));
  wizard.step = at;
  document.getElementById('wizard-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
  if (window.BackStack) window.BackStack.push('wizard', _wizardBackHandler);
  if (caught.length) launchSetItemWizard();   // the next piece, or the set's own last steps
  else renderWizardStep();
  if (typeof showToast === 'function') {
    if (caught.length) showToast(String(W.caught || '').replace('{nums}', caught.join(', ')), 8000);
    else if (lastPic) showToast(W.lastPic || 'The last picture didn\u2019t come through \u2014 please take it again.', 6500);
  }
  return true;
}
function _rrAddDraftSetLabel(rec) {
  var d = (rec && rec.data) || {}, W = _rrAddDraftCfg().words;
  if (d._resolvedSet && d._resolvedSet.setNum) return String(W.setNamed || 'set {num}').replace('{num}', d._resolvedSet.setNum);
  return String(d._ownSetName || '').trim() || W.aSet || 'a set';
}
// The question's words: one item, a set just begun, a set part-way, a set with every piece in.
function _rrAddDraftAsk(rec) {
  var W = _rrAddDraftCfg().words, d = rec.data || {};
  if (rec.tab !== 'set' && !d._setMode) return { ask: String(W.ask || 'You were adding {item} when the app closed. Finish adding it?').replace('{item}', rec.label || W.anItem || 'an item'), no: W.cancel || 'Throw it away' };
  var total = (d._setFinalItems || []).length, idx = d._setItemIndex || 0, saved = (d._setItemsSaved || []).length;
  var t = !saved ? W.askSet : (idx >= total ? W.askSetLast : W.askSetPart);
  return {
    ask: String(t || W.ask || '').replace('{set}', _rrAddDraftSetLabel(rec)).replace('{n}', String(Math.min(idx + 1, total))).replace('{total}', String(total)),
    no: saved ? (W.stop || 'Stop here') : (W.cancel || 'Throw it away')
  };
}
// After the app starts: a kept add for this account → ask once. Finish it opens
// it; Throw it away lets it go.
async function rrAddDraftOffer() {
  if (_rrAddDraftAsked) return false;
  var rec = rrAddDraftLoad();
  if (!rec) return false;
  _rrAddDraftAsked = true;
  var W = _rrAddDraftCfg().words;
  var Q = _rrAddDraftAsk(rec);
  var ok = false;
  try { ok = await appConfirm(Q.ask, { title: W.title || 'Finish adding?', ok: W.ok || 'Finish it', cancel: Q.no }); } catch (e) { ok = false; }
  if (ok) return rrAddDraftResume(rec);
  // Throw it away (or the device Back on the question): the kept add goes. Its
  // pictures already in Drive are NOT deleted — a Back pressed by mistake must
  // never cost a picture; they stay where they are, as after any restart before.
  // A set's pieces already saved are the collector's: they stay in the collection.
  rrAddDraftClear();
  return false;
}
// When to ask: the app is signed in and showing, the catalog and the collection
// are loaded, and nothing else is open on top. Checked every 1.5 s for 15 minutes,
// and only while there is a kept add to ask about.
function _rrAddDraftReady() {
  try {
    var kept = rrAddDraftLoad();
    if (!kept) return false;
    // a set is opened only against the sheet: wait for a connection and for waiting saves to go out
    if (kept.data._setGroupId && (window._offlineMode || (typeof navigator !== 'undefined' && navigator.onLine === false)
        || (typeof window.rrOutboxCount === 'function' && window.rrOutboxCount() > 0))) return false;
    if (!state || !state.user || !state.personalSheetId) return false;
    if (window._readOnlyMode) return false;
    var app = document.getElementById('app');
    if (!app || !app.classList.contains('active')) return false;
    if (!state.masterData || !state.masterData.length) return false;
    var m = document.getElementById('wizard-modal');
    if (m && m.classList.contains('open')) return false;
    if (document.getElementById('rr-sheet-gone')) return false;
    if (document.getElementById('_ac-yes')) return false;   // another question (appConfirm) is open
    if (document.visibilityState && document.visibilityState !== 'visible') return false;
    return true;
  } catch (e) { return false; }
}
var _rrAddDraftTries = 0;
function _rrAddDraftTick() {
  _rrAddDraftTries++;
  if (_rrAddDraftAsked || _rrAddDraftMine || _rrAddDraftTries > 600) return;
  if (_rrAddDraftTries > 20 && !rrAddDraftLoad(true)) return;
  if (_rrAddDraftReady()) { rrAddDraftOffer(); return; }
  setTimeout(_rrAddDraftTick, 1500);
}
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  setTimeout(_rrAddDraftTick, 2500);
  // A picture chooser (camera or library) opening is the moment the phone may
  // close the page: note it with the add, so a resumed add can say the last
  // picture did not come through. A chosen file clears the note.
  document.addEventListener('click', function (e) {
    try {
      var t = e.target;
      if (!t || t.tagName !== 'INPUT' || t.type !== 'file') return;
      if (typeof wizard === 'undefined' || !wizard || !wizard.data) return;
      var m = document.getElementById('wizard-modal');
      if (!m || !m.classList.contains('open')) return;
      wizard.data._rrPickerOpenAt = Date.now();
      rrAddDraftSave();
    } catch (eC) {}
  }, true);
  // The chooser closed and the page is still here (nothing chosen, or chosen —
  // 'change' below): the note goes, so a later restart does not blame a picture.
  document.addEventListener('visibilitychange', function () {
    try {
      if (document.visibilityState !== 'visible') return;
      setTimeout(function () {
        try {
          if (typeof wizard === 'undefined' || !wizard || !wizard.data || !wizard.data._rrPickerOpenAt) return;
          delete wizard.data._rrPickerOpenAt;
          rrAddDraftSave();
        } catch (eV) {}
      }, 2500);
    } catch (eV) {}
  });
  document.addEventListener('change', function (e) {
    try {
      var t = e.target;
      if (!t || t.tagName !== 'INPUT' || t.type !== 'file') return;
      if (typeof wizard === 'undefined' || !wizard || !wizard.data || !wizard.data._rrPickerOpenAt) return;
      delete wizard.data._rrPickerOpenAt;
      rrAddDraftSave();
    } catch (eC) {}
  }, true);
})();
if (typeof window !== 'undefined') {
  window.rrAddDraftSave = rrAddDraftSave; window.rrAddDraftLoad = rrAddDraftLoad;
  window.rrAddDraftClear = rrAddDraftClear; window.rrAddDraftResume = rrAddDraftResume;
  window.rrAddDraftOffer = rrAddDraftOffer;
}

function closeWizard() {
  try { if (typeof _wizFieldFocusClose === 'function') _wizFieldFocusClose(); } catch (eF) {}
  // If in set mode with saved items, confirm before canceling
  const _savedItems = wizard && wizard.data && wizard.data._setItemsSaved;
  const _groupId = wizard && wizard.data && wizard.data._setGroupId;
  // 2026-11-08 (setfix): only the rows this walk ADDED count (_setAddedKeys,
  // rrSetWalkRecordAdded) — never a copy picked with "use the one I have", never
  // the item an "Add Another Item" walk was started from, or its group.
  const _addedNow = rrSetWalkAddedNow(wizard && wizard.data);
  if (_savedItems && _addedNow.length > 0 && _groupId) {
    _confirmSetCancel();
    return;
  }
  // Bugfix 2026-04-14: confirm before discarding entered data.
  // Was silently closing the wizard (losing item#, condition, prices, photos, etc.)
  // Only prompt if the user has actually committed to an item (has item#) or
  // entered meaningful values (condition, pricePaid, userEstWorth, notes, photos).
  // Followup 2026-04-14: skip the prompt when the wizard is closing AFTER a
  // successful save (d._saveComplete is set by save handlers) — prompt was
  // firing on save-close, making the user think the item was discarded
  // when it had actually been saved.
  var d = (wizard && wizard.data) || {};
  if (d._saveComplete) { _doCloseWizard(); return; }
  var _hasData = _wizHasData(d);   // 2026-12-21 (addresume): ONE answer, also asked by the kept add
  if (_hasData) {
    appConfirm('Cancel and discard the info you\'ve entered? This cannot be undone.',
      { danger: true, ok: 'Discard', cancel: 'Keep editing', title: 'Discard this item?' })
      .then(function (ok) { if (ok) { try { d._rrDiscardConfirmed = true; } catch (e) {} _doCloseWizard(); } });   // 2026-11-07: Discard was CHOSEN — the add's pictures go too
    return;
  }
  _doCloseWizard();
}

function _doCloseWizard() {
  // v0.9.1600: a pending photo-pairing that was not claimed by a save dies
  // with the wizard — otherwise a cancelled add would hand its photo to
  // whatever item the NEXT save happens to be.
  try { window._rrPendingStagePair = null; } catch (e) {}
  // v0.9.1942: likewise the Photo ID / Lens shot held for this add — a cancelled
  // add's picture showed in the NEXT add's header (Brad's booth recording).
  _rrClearHeldIdPhoto();
  // Review 2026-11-05 (A1): the "← Back to your listing / sale / adding" button
  // belongs to this window — it goes when the window goes.
  try { var _rp = document.getElementById('wiz-return-pill'); if (_rp) _rp.remove(); } catch (eRP) {}
  // v0.9.1929/1930: the "Add a picture first" side view and chooser live
  // beside the modal, so they are taken down with it.
  try { var _pfp = document.getElementById('wiz-picfirst-panel'); if (_pfp) _pfp.remove(); } catch (ePF) {}
  try { var _pfc = document.getElementById('wiz-picfirst-choose'); if (_pfc) _pfc.remove(); } catch (ePF) {}
  try { var _pfe = document.getElementById('wiz-picfirst-edit'); if (_pfe) _pfe.remove(); } catch (ePF) {}   // 2026-11-29 (phonepicedit): the phone's card too
  try { if (typeof _wizFieldFocusClose === 'function') _wizFieldFocusClose(); } catch (eF) {}
  // v0.9.1387 — a numberless inbox add that was CANCELLED leaves a staging
  // note keyed "__nonum__<time>", which can never match a real item and so
  // would sit in localStorage forever holding photos that stay in the inbox
  // looking untouched. A save re-keys it to the generated number first
  // (wizard-save.js) and sets _saveComplete, so this only fires on cancel.
  try {
    var _wd = (wizard && wizard.data) || {};
    if (!_wd._saveComplete && _wd._pinStagedNum && typeof window.rrPinDropStaged === 'function')
      window.rrPinDropStaged(_wd._pinStagedNum,   // v0.9.2050: a real number's note too — this add's photos only
        (_wd._addPhotoDriveIds && _wd._addPhotoDriveIds.length) ? _wd._addPhotoDriveIds : (_wd._addPhotoDriveId ? [_wd._addPhotoDriveId] : []));
    // v0.9.2053 (Mike's audit): a SET add from the inbox holds one note per
    // member; closing without finishing lets go of the ones still waiting
    // (this set's photos only — a member that saved is armed and untouched).
    if (!_wd._saveComplete && _wd._pinSetStagedFiles && _wd._pinSetStagedFiles.length && typeof window.rrPinReleaseSetHolds === 'function')
      window.rrPinReleaseSetHolds(_wd._pinSetStagedFiles, false);
  } catch (eNn) {}
  // v0.9.697: single-chokepoint cache snapshot (Brad's "says it saves but it
  // doesn't"): many save paths updated the sheet + in-memory state but never
  // refreshed the 2-hour personal-data cache, so the next app load REVERTED
  // to pre-save data. Every wizard flow closes through here.
  try { if (typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (eC) {}
  // 2026-11-07 (audit finding 10): a DISCARDED add takes its uploaded pictures with
  // it — they were in Drive from the moment they were picked (rrDiscardAddUploads).
  // Only when Discard was CHOSEN in the question above (or a set entry was
  // cancelled, _confirmSetCancel): a saved add keeps every one, and so does a
  // silent close (Back on the first step, the window's own ← Back) — the
  // picture stays where it was, as before (review 2026-11-07).
  try {
    var _wdU = (wizard && wizard.data) || {};
    var _disc = !!(_wdU._rrDiscardConfirmed && !_wdU._saveComplete);
    var _ups = (_disc && _wdU._rrAddUploads && _wdU._rrAddUploads.length) ? _wdU._rrAddUploads.slice() : [];
    if (_disc) { _wdU._rrAddUploads = []; _wdU._rrDiscarded = true; }   // an upload still landing goes straight to the trash (wizard-photos.js)
    if (_ups.length && typeof window.rrDiscardAddUploads === 'function') {
      if (window._offlineMode || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
        try { if (window.rrSyncLog) window.rrSyncLog('photo', 'discarded add offline: ' + _ups.length + ' picture(s) stay in Drive'); } catch (eL) {}
      } else {
        window.rrDiscardAddUploads(_ups).catch(function (eD) { console.warn('[wizard] discarded add: pictures not taken back', eD); });
      }
    }
  } catch (eU) {}
  // 2026-12-21 (addresume): every close of the Add window — a save, Cancel,
  // Discard, the window's own Back — lets go of the add kept on the device. Only
  // a page that dies mid-add (the phone closing it for the camera) leaves one.
  try { if (typeof rrAddDraftClear === 'function') rrAddDraftClear(); } catch (eAD) {}
  const returnTo = (wizard && wizard.data && wizard.data._returnPage) || window._rrLastPage;
  document.getElementById('wizard-modal').classList.remove('open');
  document.body.style.overflow = '';
  // Rewind the BackStack entry we pushed on openWizard. If BackStack itself
  // triggered this close (device back on step 1), the entry is already gone
  // and pop() is a no-op; safe either way.
  if (window.BackStack) window.BackStack.pop('wizard');
  // v0.9.1191 (Brad: "when you cancel and hit disreguard, it takes you to
  // dashboard, not back to the photo inbox"). v0.9.1062 already made the
  // inbox state its return page outright, and it does — traced live, this
  // showPage() lands on 'photo-inbox' every time. Then the history rewind
  // above delivers its popstate a beat LATER, app.js reads it as the user
  // pressing Back, walks the visit trail, and hauls the user off to the
  // Dashboard. Two correct behaviours, one stealing the other's result:
  //
  //   showPage('photo-inbox')  <- _doCloseWizard        (right)
  //   showPage('dashboard')    <- _rrGoBackTo, popstate (steals it)
  //
  // So the return is CLAIMED here: app.js honours this stamp for one
  // popstate and re-pushes instead of navigating. Timestamped, single-use,
  // so a real Back press a moment later still works normally.
  if (returnTo) {
    window._rrWizardReturn = { page: returnTo, at: Date.now() };
    showPage(returnTo);
  }
}

// ── v0.9.1122 (Brad's 1562W) ───────────────────────────────────────────────
// A set can legitimately contain the SAME item number twice. The catalog's
// own row for 1562W reads "Car 1 = 2442, Car 2 = 2442" with the note "Two
// 2442 Clifton Vista Domes" — two real cars, one number. The walkthrough list
// used to be built by running every number through a Map keyed on the
// normalized number, which silently collapsed that pair into ONE car: saving
// the first 2442 jumped straight to the next number, and the second car could
// never be entered.
//
// The CATALOG decides how many of each piece a set contains, so its list is
// taken verbatim, repeats and all. Alternates and hand-typed additions are
// appended only when that number isn't already accounted for — which is what
// the old dedupe was actually there to do.
function _rrBuildSetItems(rs, enteredNums) {
  var nums = enteredNums || [];
  if (!rs) return nums.slice();
  var sameNum = function (a, b) {
    return normalizeItemNum(a) === normalizeItemNum(b) || baseItemNum(a) === baseItemNum(b);
  };
  var out   = (rs.items || []).slice();                 // repeats are real — keep them
  var known = [].concat(rs.items || [], rs.alts || []);
  var extra = [];
  (rs.alts || []).forEach(function (a) {                // alts only if the user entered one
    if (nums.some(function (e) { return sameNum(e, a); })) extra.push(a);
  });
  nums.forEach(function (n) {                           // hand-typed add-ons the set doesn't list
    if (!known.some(function (k) { return sameNum(k, n); })) extra.push(n);
  });
  extra.forEach(function (x) {
    if (!out.some(function (o) { return normalizeItemNum(o) === normalizeItemNum(x); })) out.push(x);
  });
  return out;
}
if (typeof window !== 'undefined') window._rrBuildSetItems = _rrBuildSetItems;

// v0.9.1122: ONE place that removes the collection rows a set walk left —
// used by the mid-entry cancel dialog. Returns the count.
// 2026-11-08 (setfix): onlyKeys is REQUIRED — the walk's Cancel passes the
// rows the walk ADDED that still match what it recorded (rrSetWalkAddedNow),
// and nothing outside that list is touched, whatever its Group ID. Without a
// list nothing is deleted: no caller deletes "everything with this Group ID"
// any more (the "Unfinished set entry" notice now unlinks — browse.js).
async function rrRemoveSetGroup(groupId, onlyKeys, report) {
  if (!groupId || !Array.isArray(onlyKeys) || !onlyKeys.length) return 0;
  report = report || {};
  report.kept = report.kept || [];
  var keys = Object.keys(state.personalData).filter(function (k) {
    var pd = state.personalData[k];
    return !!pd && onlyKeys.indexOf(k) >= 0;
  });
  // Descending row order so earlier deletes don't shift later row numbers.
  keys.sort(function (a, b) { return (state.personalData[b].row || 0) - (state.personalData[a].row || 0); });
  var removed = 0;
  for (const key of keys) {
    try {
      const pd = state.personalData[key];
      if (pd && pd.row && Number(pd.row) !== 99999) {   // 99999 = not on the sheet yet (setfix)
        // v0.9.1267 (R3): name the record before removing it. A false return
        // means the row is not ours any more — it is still there, nothing below
        // it moved, and the user has been told to refresh. Leave state alone.
        const _setGone = await sheetsDeleteRow(state.personalSheetId, PERSONAL_TAB, pd.row,
                                               { itemNum: pd.itemNum, inventoryId: pd.inventoryId || '' });
        if (!_setGone) continue;
        // v0.9.1236 (identity audit): a sheet row number is a POSITION, and
        // deleting a row moves every row beneath it up by one. Every other
        // delete path in the app calls this; this one never did, so cancelling
        // a set left every later item's remembered row one too high. Nothing
        // looked wrong — until the next edit, which then wrote to the row
        // BELOW the item being edited and overwrote a different item.
        if (typeof _adjustRowsAfterDelete === 'function') {
          // v0.9.1251 (finding 7): only My Collection rows were deleted above,
          // so only My Collection rows moved. The line that also renumbered
          // state.forSaleData from this same number was plain wrong — a For
          // Sale row 13 is not a My Collection row 13 — and it corrupted every
          // listing below that number each time a set member was removed.
          _adjustRowsAfterDelete(state.personalData, _setGone, PERSONAL_TAB);   // FIND BY ID: the row really deleted
        }
      } else if (pd) {
        // 2026-11-08 (setfix, review 2 finding 1): no sheet row yet — the piece
        // was saved OFFLINE and its append is waiting in the outbox. Dropping it
        // from memory alone let the append land on reconnect (an orphan, or a
        // silent new member of an "Add Another Item" group). Take the queued
        // append back through the outbox's own door; if it cannot be taken back
        // (a send is in flight, or it is not there), KEEP the piece and say so.
        var _fi = (typeof PERSONAL_FIELD_INDEX !== 'undefined') ? PERSONAL_FIELD_INDEX : null;
        var _wd = (_fi && typeof window !== 'undefined' && typeof window.rrOutboxWithdrawAppend === 'function')
          ? window.rrOutboxWithdrawAppend(state.personalSheetId, function (row) {
              // a number cell is written with a leading ' (kept as text) — compare without it
              var _c = function (v) { return String(v == null ? '' : v).replace(/^'/, ''); };
              // the ids this row may wear — its own, and the fresh one a re-mint gave its queued add
              var _ids = [_c(pd.inventoryId)].concat(((report.ids && report.ids[key]) || []).map(_c));
              return _ids.indexOf(_c(row[_fi.inventoryId])) >= 0 && _c(row[_fi.itemNum]) === _c(pd.itemNum);
            }) : 0;
        if (!(_wd > 0)) { report.kept.push(String(pd.itemNum || '')); continue; }
      }
      delete state.personalData[key];
      removed++;
    } catch (e) { console.warn('[setGroup] delete failed:', e); }
  }
  try {
    localStorage.removeItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('') : 'lv_personal_cache'));
    localStorage.removeItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ts') : 'lv_personal_cache_ts'));
  } catch (e) {}
  return removed;
}
if (typeof window !== 'undefined') window.rrRemoveSetGroup = rrRemoveSetGroup;

// Called by BackStack when the user hits the device back button with the
// wizard open. Step > 0 → walk back one step (respects skipIf / set-mode
// filtering via wizardBack()). Step 0 → close silently.
//
// Step 0 deliberately skips the discard-confirm dialog in closeWizard()
// because on the first step the only "data" present is typically a raw
// search query (e.g. "nashville") the user typed into the item-lookup
// box — oninput sets wizard.data.itemNum while typing. That's not a
// commitment worth prompting over. Once the user has picked a specific
// item and stepped forward, closeWizard's guard still applies via the
// toolbar Cancel button.
// Audit findings 5, 6 and 11 (2026-11-04): List for Sale, Record Sale and Add
// Photos open this wizard PART-WAY in, from an item page (the steps before are
// already known). They skipped openWizard, so (a) the device Back button was
// never wired and did nothing, and (b) the wizard's own Back on their first
// screen walked into the skipped steps ("What is the item number?"). An opener
// that jumps ahead calls this once it has: the step it opened at is the floor —
// Back there closes the window, like Back on the first step of a normal add.
function rrWizardOpenedAt(wasOpen) {
  if (!wizard) return;
  // Review 2026-11-05 (A2): picked from "Or pick from your collection" INSIDE an
  // Add that was already open — Back must still walk back to that picker, and
  // openWizard already wired device Back. No floor, no second entry.
  if (wasOpen) return;
  wizard._floorStep = wizard.step;
  if (window.BackStack) window.BackStack.push('wizard', _wizardBackHandler);
}
if (typeof window !== 'undefined') window.rrWizardOpenedAt = rrWizardOpenedAt;

function _wizardBackHandler() {
  // BackStack has already popped our entry when it dispatched us.
  // Review 2026-11-05 (A1): the window is only HIDDEN behind "View Item Details"
  // (_wizPeekDetail / _rrOwnedOpen) — device Back means "back to my listing",
  // exactly the floating return button. It never closes (and so never throws
  // away) the listing or sale in progress.
  try {
    var _pk = document.getElementById('wizard-modal'), _pill = document.getElementById('wiz-return-pill');
    if (_pk && !_pk.classList.contains('open') && _pill) {
      _pill.click();
      if (window.BackStack) window.BackStack.push('wizard', _wizardBackHandler);
      return;
    }
  } catch (ePk) {}
  if (!wizard || wizard.step <= 0) {
    _doCloseWizard();
  } else {
    // wizardBack() now returns false when no earlier visible step exists
    // (e.g. user on step 1, step 0 was itemCategory and is now skipIf→true
    // because they've picked a category). In that case, "back" should
    // close the wizard cleanly — silently, matching the step-0 close
    // path above — not loop back onto the same step.
    var moved = wizardBack();
    if (!moved) { _doCloseWizard(); return; }
  }
  // If the wizard is still open (user stepped back), re-push so the next
  // device-back press still routes here.
  var wizModal = document.getElementById('wizard-modal');
  if (wizModal && wizModal.classList.contains('open')) {
    if (window.BackStack) window.BackStack.push('wizard', _wizardBackHandler);
  }
}

// 2026-11-08 (setfix): the rows this walk added that are still in the
// collection AS RECORDED — the same store key, inventory ID, item number and
// Group ID (review finding 1: a refresh can put another item under a key, an
// outbox remint can hand the id to a different real item). What the cancel
// counts, names and deletes. Nothing else.
// ids (optional): filled with {storeKey: [every id the row may wear]} — the
// record's id and any id it had before a re-mint — so the Cancel can also take
// back a queued add that carries either one (rrRemoveSetGroup).
function rrSetWalkAddedNow(d, ids) {
  var pdAll = (typeof state !== 'undefined' && state.personalData) || {};
  var out = [];
  var idsOf = function (r) { return [String(r.inv || '')].concat((r.prev || []).map(String)); };
  var same = function (p, r) {
    return !!p && p.owned && idsOf(r).indexOf(String(p.inventoryId || '')) >= 0 && String(p.itemNum || '') === String(r.num || '')
      && String(p.groupId || '') === String(r.gid || '');
  };
  ((d && d._setAddedKeys) || []).forEach(function (r) {
    if (!r || typeof r !== 'object') return;
    var key = r.key;
    // review 2 finding 4: a record whose store key changed (a temp_ key, or a
    // reload that re-keyed the row by its id) is found again by its inventory
    // ID — and still has to match on id, number and group.
    if (!same(pdAll[key], r)) {
      key = null;
      Object.keys(pdAll).some(function (k) { if (same(pdAll[k], r)) { key = k; return true; } return false; });
    }
    if (key && out.indexOf(key) < 0) out.push(key);
    if (key && ids) ids[key] = idsOf(r);
  });
  return out;
}
if (typeof window !== 'undefined') window.rrSetWalkAddedNow = rrSetWalkAddedNow;

async function _confirmSetCancel() {
  // 2026-11-08 (setfix): the pieces this walk ADDED (_setAddedKeys) — the copies
  // picked with "use the one I have" were never written to the set
  // (rrSetLinkUsedOwned runs only when the set saves), and the item an "Add
  // Another Item" walk started from was there before it, so neither is deleted.
  const _usedKeys = wizard.data._setUsedOwned || [];
  const _addedIds = {};
  const _addedKeys = rrSetWalkAddedNow(wizard.data, _addedIds);
  const _newCount = _addedKeys.length;
  const _addedNums = _addedKeys.map(function (k) { return String(state.personalData[k].itemNum || ''); }).filter(Boolean);
  const groupId = wizard.data._setGroupId || '';
  const _keptNums = _usedKeys.map(function (k) { return String(((state.personalData || {})[k] || {}).itemNum || ''); }).filter(Boolean);
  const _sf = (typeof RR_LINK_OWNED !== 'undefined' && RR_LINK_OWNED.setFlow) ? RR_LINK_OWNED.setFlow : {};
  const _keptLine = _keptNums.length ? String((_keptNums.length === 1 ? _sf.cancelKeepsOne : _sf.cancelKeepsMany) || '').replace('{nums}', _keptNums.join(', ')) : '';

  // Build confirm overlay
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:99999;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  const box = document.createElement('div');
  box.className = 'rr-card'; box.style.cssText += ';border-color:var(--accent);text-align:center';
  box.innerHTML = '<div style="font-family:var(--font-head);font-size:1.1rem;color:var(--t-accent);margin-bottom:0.75rem">Cancel Set Entry?</div>'
    + '<div style="font-size:0.85rem;color:var(--text-mid);line-height:1.5;margin-bottom:1.25rem">Are you sure? All ' + _newCount + ' item' + (_newCount !== 1 ? 's' : '') + ' you\'ve already entered for this set will be deleted'
    + (_addedNums.length ? ': <span id="set-cancel-list">' + rrEsc(_addedNums.join(', ')) + '</span>.' : '.')
    + (_keptLine ? '<div id="set-cancel-kept" style="margin-top:0.5rem;color:var(--text)">' + rrEsc(_keptLine) + '</div>' : '') + '</div>'
    + '<div style="display:flex;gap:0.5rem;justify-content:center">'
    + '<button id="set-cancel-back" style="padding:0.55rem 1.1rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text-mid);font-family:var(--font-body);font-size:0.85rem;cursor:pointer">Go Back</button>'
    + '<button id="set-cancel-confirm" style="padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #8b8e94;background:var(--bg-card);background:color-mix(in srgb, rgb(139,142,148) 12%, var(--bg-card));color:var(--t-red);font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">Yes, Delete All</button>'
    + '</div>';
  overlay.appendChild(box);
  bindOverlayClose(overlay, function() { overlay.remove(); });
  document.body.appendChild(overlay);

  document.getElementById('set-cancel-back').onclick = function() { overlay.remove(); };
  document.getElementById('set-cancel-confirm').onclick = async function() {
    const btn = document.getElementById('set-cancel-confirm');
    if (overlay._rrDeleting) return;   // 2026-11-08 (setfix): one delete, however it is pressed
    overlay._rrDeleting = true;
    btn.disabled = true;
    btn.textContent = 'Deleting\u2026';

    // v0.9.1122: shared with the abandoned-set notice in My Collection.
    // 2026-11-08 (setfix): ONLY the rows this walk added — never by Group ID alone.
    const _rmReport = { kept: [], ids: _addedIds };
    const _nRemoved = await rrRemoveSetGroup(groupId, _addedKeys, _rmReport);
    // review 2 finding 3: a piece you already had that this walk linked into its
    // group (a box, tender or sheet adopted on a piece's Confirm step) goes back
    // to how it was.
    try { if (typeof rrSetWalkUnadopt === 'function') await rrSetWalkUnadopt(wizard.data); } catch (eUa) { console.warn('[wizard] cancelled set: un-adopt', eUa); }
    // v0.9.2053: the saved members just went — their photos' armed notes have
    // no item to file into any more, so they are let go too (not yet moved
    // ones only); the photos stay in the inbox.
    try {
      if (wizard && wizard.data && wizard.data._pinSetStagedFiles && typeof window.rrPinReleaseSetHolds === 'function')
        window.rrPinReleaseSetHolds(wizard.data._pinSetStagedFiles, true);
    } catch (eRS) {}
    // 2026-11-07 (audit finding 10, review): the members' rows just went — the pictures
    // their adds uploaded (carried member to member in _setUploadsAll) and this
    // unfinished member's go to Drive's trash with them. A picture that went into a
    // copy the person ALREADY owned (`existing`) stays: that copy keeps its row.
    try {
      var _wdS = (wizard && wizard.data) || {};
      var _all = (_wdS._setUploadsAll || []).concat(_wdS._rrAddUploads || []).filter(function (u) { return u && !u.existing; });
      _wdS._setUploadsAll = []; _wdS._rrAddUploads = []; _wdS._rrDiscarded = true;
      if (_all.length && typeof window.rrDiscardAddUploads === 'function' && !(window._offlineMode || (typeof navigator !== 'undefined' && navigator.onLine === false)))
        window.rrDiscardAddUploads(_all).catch(function (eD) { console.warn('[wizard] cancelled set: pictures not taken back', eD); });
    } catch (eSU) {}
    overlay.remove();
    const _keptOff = (_rmReport.kept || []).filter(Boolean);
    const _sc = (typeof RR_SET_CANCEL !== 'undefined') ? RR_SET_CANCEL : {};
    if (_keptOff.length) showToast('Set entry canceled \u2014 ' + _nRemoved + ' item' + (_nRemoved !== 1 ? 's' : '') + ' removed. ' + String(_sc.keptOffline || '').replace('{nums}', _keptOff.join(', ')), 9000, true);
    else showToast('Set entry canceled \u2014 ' + _nRemoved + ' item' + (_nRemoved !== 1 ? 's' : '') + ' removed');
    _doCloseWizard();
    buildDashboard();
    renderBrowse();
  };
}

// ── Quick Entry flow (moved to wizard-quickentry.js — Session 110, Round 1 Chunk 7) ──

// v0.9.1791: closeWizardOnOverlay is GONE. It had been an empty function since
// the wizard stopped closing on a backdrop click, and its only caller — the
// overlay's own onclick — went with this release. An empty function that reads
// like a close handler is exactly the thing someone fills in later by mistake.
//
// Worth noting for the record: the wizard has been RIGHT about this all along,
// and was the model the rest of the app should have followed three releases ago.

// ── Wizard Consolidation Helpers ──

// ── Step interaction handlers (moved to wizard-handlers.js — Session 110, Round 1 Chunk 6) ──

// Session 115: Type + Road filter helpers. The itemNumGrouping renderer
// (collection tab) has inline code that builds these dropdowns — and
// now the want-tab itemNum step reuses the same UI via these helpers
// so users can narrow their search in both flows. Event wiring reads
// wizard.data._searchFilterType / _searchFilterRoad which
// updateItemSuggestions already honors; no search-side changes needed.
//
// Returns a DOM element (container) with the filter dropdowns, or null
// when filters shouldn't render (tab not in applyToTabs, insufficient
// distinct values, or getMasterDistinct unavailable).
// Sticky Add-screen filters: remember Manufacturer + Era across adds (Brad).
function _clearAddFilters() {
  if (typeof wizard !== 'undefined' && wizard.data) { wizard.data._searchFilterManufacturer = ''; wizard.data._searchFilterPeriod = ''; wizard.data._searchFilterType = ''; wizard.data._searchFilterScale = ''; }
  try { localStorage.removeItem('lv_add_mfr'); localStorage.removeItem('lv_add_era'); localStorage.removeItem('lv_add_scale'); } catch (e) {}
  ['wiz-search-mfr', 'wiz-search-era', 'wiz-search-type', 'wiz-search-scale'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
  // 2026-11-01: the typed number STAYS (Brad's "Clear filters?" line) — the
  // list and the banner answer it again at once, with no filter on.
  _wizFiltersChanged();
}
if (typeof window !== 'undefined') window._clearAddFilters = _clearAddFilters;
// 2026-11-01: a filter changed — the list AND the banner answer again, so the
// row the add holds (wizard.matchedItem) always fits what is on screen. Before
// this, only the list re-ran: a banner found under the old filters stayed.
function _wizFiltersChanged() {
  var i = document.getElementById('wiz-input');
  var v = i ? i.value : '';
  if (typeof updateItemSuggestions === 'function') updateItemSuggestions(v);
  if (String(v || '').trim() && typeof lookupItem === 'function' && document.getElementById('wiz-match')) {
    try { lookupItem(v); } catch (eL) {}
  }
}
if (typeof window !== 'undefined') window._wizFiltersChanged = _wizFiltersChanged;

// 2026-12-19 (addcollect; [stated] Brad 11:08 CT "If I say I collect o gauge why
// do I still have to see all the different manufacturers when I go to add
// something" → 11:15 CT "Yes"; PLAN_2026-12-19_ADD_FOLLOWS_WHAT_I_COLLECT.md).
// The Add screen's Manufacturer, Scale and Era lists. The full lists are built
// here once; on the Add (collection) and Want tabs they are then narrowed by
// rrAddPrefNarrow (browse.js — the Master Catalog pickers' own rule, never a
// copy here), unless "Show all…" was picked for this add
// (wizard.data._addShowAllMakers / _addShowAllScales; a fresh add starts over).
// The pick the screen remembered always stays on its list. The number search is
// NOT touched: "(any)" still means every maker, scale and era.
function _wizAddFilterLists() {
  var d = (typeof wizard !== 'undefined' && wizard && wizard.data) || {};
  // 2026-11-24 (dashmaker): every maker the catalog holds — the tabs' makers AND
  // each row's own Manufacturer / Also Sold As (Industrial Rail, KMT …). ONE list:
  // rrMakerChoices (app.js).
  var mfrs = (typeof rrMakerChoices === 'function') ? rrMakerChoices()
    : (function(){ var seen={}, out=[]; if (typeof ERAS!=='undefined') Object.keys(ERAS).forEach(function(k){ var m=ERAS[k]&&ERAS[k].manufacturer; if(m&&!seen[m]){seen[m]=1;out.push(m);} }); return out.sort(); })();
  // The maker already chosen (remembered from last time) is always a choice on
  // screen — never a filter the drop-down hides behind "(any)" while the full
  // catalog is still loading (review finding 4).
  var _mfrNow = d._searchFilterManufacturer || '';
  // A new array, in its A–Z place — rrMakerChoices hands back its remembered list.
  if (_mfrNow && mfrs.indexOf(_mfrNow) < 0) mfrs = mfrs.concat([_mfrNow]).sort(function (a, b) { return String(a).toLowerCase().localeCompare(String(b).toLowerCase()); });
  var scales = (function(){ var seen={}, out=[]; if (typeof ERA_SCALE!=='undefined') Object.keys(ERA_SCALE).forEach(function(k){ var v=ERA_SCALE[k]; if(v&&!seen[v]){seen[v]=1;out.push(v);} }); return out.sort(); })();
  // The Era list stays all three: "Show it" (the found-as line) may set any era,
  // and offers it only when the drop-down holds it (_wizFoundAsOption).
  var eras = ['prewar', 'postwar', 'modern'];
  var tabOk = (typeof wizard !== 'undefined' && wizard && (wizard.tab === 'collection' || wizard.tab === 'want'));
  var narrow = (tabOk && typeof rrAddPrefNarrow === 'function') ? rrAddPrefNarrow : null;
  var m = (narrow && !d._addShowAllMakers) ? narrow('manufacturer', mfrs, _mfrNow) : mfrs;
  var s = (narrow && !d._addShowAllScales) ? narrow('scale', scales, d._searchFilterScale || '') : scales;
  return { mfrs: m, scales: s, eras: eras, mfrsCut: m.length < mfrs.length, scalesCut: s.length < scales.length };
}
if (typeof window !== 'undefined') window._wizAddFilterLists = _wizAddFilterLists;
// The "Show all makers…" / "Show all scales…" line, last in a narrowed list.
// Its words and value live in config.js (RR_ADD_FILTERS).
function _wizShowAllValue() {
  var w = (typeof window !== 'undefined' && window.RR_ADD_FILTERS) || {};
  return w.showAllValue || '';   // no config value → no "Show all" line at all
}
function _wizAddShowAllOption(sel, wordKey) {
  var w = (typeof window !== 'undefined' && window.RR_ADD_FILTERS) || {};
  if (!sel || !_wizShowAllValue() || !w[wordKey]) return;   // words from config.js only
  var o = document.createElement('option');
  o.value = _wizShowAllValue();
  o.textContent = w[wordKey];
  sel.appendChild(o);
}
// "Show all…" picked: that list gets every value back, for this add only; the
// pick before it stays picked (nothing is filtered by the "Show all" line itself).
function _wizShowAllPicked(sel, which) {
  if (!sel || typeof wizard === 'undefined' || !wizard || !wizard.data) return;
  var d = wizard.data;
  if (which === 'mfr') d._addShowAllMakers = true; else d._addShowAllScales = true;
  var lists = _wizAddFilterLists();
  var values = (which === 'mfr') ? lists.mfrs : lists.scales;
  var cur = (which === 'mfr') ? (d._searchFilterManufacturer || '') : (d._searchFilterScale || '');
  var any = ((window.ITEM_SEARCH_FILTERS || {}).ui || {}).anyLabel || '(any)';
  while (sel.firstChild) sel.removeChild(sel.firstChild);
  var o0 = document.createElement('option'); o0.value = ''; o0.textContent = any; sel.appendChild(o0);
  values.forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = v; sel.appendChild(o); });
  sel.value = cur;
  if (sel.value !== cur) sel.value = '';
}
if (typeof window !== 'undefined') { window._wizAddShowAllOption = _wizAddShowAllOption; window._wizShowAllPicked = _wizShowAllPicked; }

function _buildItemSearchFiltersDOM() {
  var cfg = window.ITEM_SEARCH_FILTERS || {};
  var ui  = cfg.ui || {};
  var sz  = cfg.sizing || {};
  var applies = (cfg.applyToTabs || []).indexOf(wizard.tab) !== -1;
  if (!applies) return null;
  if (typeof getMasterDistinct !== 'function') return null;
  // Sticky filters: on a fresh add (wizard.data rebuilt), seed Manufacturer + Era
  // from the user's last choice so they persist until cleared.
  if (wizard.tab === 'collection' || wizard.tab === 'want') {   // v0.9.715: want too (Brad)
    if (wizard.data._searchFilterManufacturer === undefined) { try { wizard.data._searchFilterManufacturer = localStorage.getItem('lv_add_mfr') || ''; } catch (e) { wizard.data._searchFilterManufacturer = ''; } }
    if (wizard.data._searchFilterPeriod === undefined) { try { wizard.data._searchFilterPeriod = localStorage.getItem('lv_add_era') || ''; } catch (e) { wizard.data._searchFilterPeriod = ''; } }
    if (wizard.data._searchFilterScale === undefined) { try { wizard.data._searchFilterScale = localStorage.getItem('lv_add_scale') || ''; } catch (e) { wizard.data._searchFilterScale = ''; } }   // v0.9.1471: sticky like the others
  }

  // Session 119: 22 clean tier-1 buckets (Steam, Diesel, Boxcar...) instead of 40 raw itemType synonyms.
  var types = ((typeof _bucketsInCurrentEra === 'function') ? _bucketsInCurrentEra() : (window.TYPE_BUCKETS || []).map(function(b){ return b.label; }));
  var roads = getMasterDistinct('roadName');
  // Session 154: Manufacturer + Scale options from the era config. Shown only
  // in All-Collection mode (the want flow) where multiple makers/scales mix.
  var _allMode = (wizard.data && wizard.data._era === 'all');
  // 2026-11-24 (dashmaker): every maker the catalog holds — the tabs' makers AND
  // each row's own Manufacturer / Also Sold As (Industrial Rail, KMT …). ONE list:
  // rrMakerChoices (app.js).
  // 2026-12-19 (addcollect): the lists come from _wizAddFilterLists — on the Add
  // and Want tabs they follow What I Collect, with a "Show all…" line when cut.
  var _lists = _wizAddFilterLists();
  var mfrs = _lists.mfrs;
  var scales = _lists.scales;
  var minCount = cfg.showOnlyIfAtLeast || 2;
  var showType = types.length >= minCount;
  var showRoad = roads.length >= minCount;
  var _showAdvanced = _allMode || wizard.tab === 'collection';
  var showMfr = _showAdvanced && mfrs.length >= minCount;
  var showScale = _showAdvanced && scales.length >= minCount;
  // Session 176: the collection (add) tab always shows the filter bar because the
  // Era dropdown is a fixed list, so don't bail even if type/road/mfr/scale are thin.
  if (wizard.tab !== 'collection' && wizard.tab !== 'want' && !showType && !showRoad && !showMfr && !showScale) return null;   // v0.9.715: want always shows the bar too

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var container = document.createElement('div');
  var bar = document.createElement('div');
  // v0.9.1926 (Brad: "scale down the filters so we fit all the filters onto
  // 1 line"): on a computer Manufacturer / Era / Type / Scale / Clear share ONE
  // row — each drop-down takes an equal share and may shrink (min-width 0)
  // instead of holding 130px and wrapping. A phone is too narrow: it wraps.
  var _oneLine = !window.IS_MOBILE_UA && (wizard.tab === 'collection' || wizard.tab === 'want');
  var _dropMin = _oneLine ? 0 : 130;
  // v0.9.2043: the one-line row's box height — ONE number, item-search-filters-config.js
  var _dropH = _oneLine ? (sz.oneLineMinHeightPx || sz.minHeightPx || 44) : (sz.minHeightPx || 44);
  bar.style.cssText = 'display:flex;gap:' + (sz.gapPx || 8) + 'px;margin-bottom:0.5rem;flex-wrap:' + (_oneLine ? 'nowrap' : 'wrap');

  function mkDrop(fieldId, label, values, currentVal) {
    var wrap = document.createElement('div');
    wrap.style.cssText = 'flex:1 1 0;min-width:' + _dropMin + 'px';
    var opts = '<option value="">' + esc(ui.anyLabel || '(any)') + '</option>' +
      values.map(function(v) {
        var sel = v === currentVal ? ' selected' : '';
        return '<option value="' + esc(v) + '"' + sel + '>' + esc(v) + '</option>';
      }).join('');
    wrap.innerHTML =
      '<div style="font-size:0.7rem;color:var(--text-dim);margin-bottom:0.2rem;' +
        'letter-spacing:' + (_oneLine ? '0.03em' : '0.06em') + ';text-transform:uppercase;font-weight:600;' +
        'white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(label) + '</div>' +
      '<select id="' + fieldId + '" style="' +
        'width:100%;padding:' + (_oneLine ? '0.3rem 0.4rem' : '0.5rem 0.65rem') + ';font-size:' + (_oneLine ? (sz.oneLineFontPx || 15) : (sz.fontPx || 14)) + 'px;' +
        'background:var(--surface2);color:var(--text);border:1px solid var(--border);' +
        'border-radius:8px;min-height:' + _dropH + 'px' +
      '">' + opts + '</select>';
    return wrap;
  }

  // mkDrop variant for value/label pairs (used by the Era dropdown).
  function mkDropPairs(fieldId, label, pairs, currentVal) {
    var wrap = document.createElement('div');
    wrap.style.cssText = 'flex:1 1 0;min-width:' + _dropMin + 'px';
    var opts = '<option value="">' + esc(ui.anyLabel || 'All') + '</option>' +
      pairs.map(function(p) {
        var sel = p.value === currentVal ? ' selected' : '';
        return '<option value="' + esc(p.value) + '"' + sel + '>' + esc(p.label) + '</option>';
      }).join('');
    wrap.innerHTML =
      '<div style="font-size:0.7rem;color:var(--text-dim);margin-bottom:0.2rem;' +
        'letter-spacing:' + (_oneLine ? '0.03em' : '0.06em') + ';text-transform:uppercase;font-weight:600;' +
        'white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(label) + '</div>' +
      '<select id="' + fieldId + '" style="' +
        'width:100%;padding:' + (_oneLine ? '0.3rem 0.4rem' : '0.5rem 0.65rem') + ';font-size:' + (_oneLine ? (sz.oneLineFontPx || 15) : (sz.fontPx || 14)) + 'px;' +
        'background:var(--surface2);color:var(--text);border:1px solid var(--border);' +
        'border-radius:8px;min-height:' + _dropH + 'px' +
      '">' + opts + '</select>';
    return wrap;
  }
  // 2026-11-01: the Era names come from the one word list (RR_ADD_FILTERS) —
  // the "No 1511 found for Lionel · Postwar" line says them the same way.
  var _eraW = ((typeof window !== 'undefined' && window.RR_ADD_FILTERS) || {}).eraFilterWords || { prewar: 'Pre-War', postwar: 'Postwar', modern: 'Modern' };
  var _eraPairs = _lists.eras.map(function (k) { return { value: k, label: _eraW[k] }; });

  if (wizard.tab === 'collection' || wizard.tab === 'want') {
    // Session 176: the add screen shows exactly Manufacturer / Era / Type, each
    // defaulting to "All". Road/Scale are intentionally omitted to keep it simple.
    // v0.9.715 (Brad): the WANT flow gets the same bar + Scale — picking from
    // the master list needs manufacturer / era / type / scale narrowing.
    if (mfrs.length) { var _mfrW = mkDrop('wiz-search-mfr', 'Manufacturer', mfrs, wizard.data._searchFilterManufacturer || ''); if (_oneLine) _mfrW.style.flexGrow = '1.25'; if (_lists.mfrsCut) _wizAddShowAllOption(_mfrW.querySelector('select'), 'showAllMakers'); bar.appendChild(_mfrW); }
    var _eraW = mkDropPairs('wiz-search-era', 'Era', _eraPairs, wizard.data._searchFilterPeriod || ''); if (_oneLine) _eraW.style.flexGrow = '1.25'; bar.appendChild(_eraW);
    if (showType) bar.appendChild(mkDrop('wiz-search-type', ui.typeLabel || 'Type', types, wizard.data._searchFilterType || ''));
    // v0.9.1471 (Brad: "we need to add scale to the filter list. how did we
    // miss that?"): Session 176 omitted Scale "to keep it simple", v715 gave
    // it to the Want flow only — the collection flow's plumbing was already
    // wired (_searchFilterScale, the change listener, the suggestion filter)
    // with no dropdown writing it. Both flows get it now.
    // v0.9.1926: the one-line row gives the long words (maker, era) more room than the short ones (O, HO, S).
    if (scales.length) { var _scW = mkDrop('wiz-search-scale', 'Scale', scales, wizard.data._searchFilterScale || ''); if (_oneLine) _scW.style.flexGrow = '0.75'; if (_lists.scalesCut) _wizAddShowAllOption(_scW.querySelector('select'), 'showAllScales'); bar.appendChild(_scW); }
    // Clear-filters button (Manufacturer + Era are remembered between adds).
    var _clrWrap = document.createElement('div');
    _clrWrap.style.cssText = 'display:flex;align-items:flex-end;flex:0 0 auto';
    _clrWrap.innerHTML = '<button type="button" onclick="_clearAddFilters()" style="padding:' + (_oneLine ? '0.3rem 0.55rem' : '0.5rem 0.8rem') + ';font-size:' + (_oneLine ? '12px' : '13px') + ';background:var(--surface2);color:var(--text-mid);border:1px solid var(--border);border-radius:8px;min-height:' + _dropH + 'px;cursor:pointer;white-space:nowrap">Clear filters</button>';
    bar.appendChild(_clrWrap);
  } else {
    if (showType) bar.appendChild(mkDrop('wiz-search-type', ui.typeLabel || 'Type',       types, wizard.data._searchFilterType || ''));
    if (showRoad) bar.appendChild(mkDrop('wiz-search-road', ui.roadLabel || 'Road name',  roads, wizard.data._searchFilterRoad || ''));
    if (showMfr)   bar.appendChild(mkDrop('wiz-search-mfr',   'Manufacturer', mfrs,   wizard.data._searchFilterManufacturer || ''));
    if (showScale) bar.appendChild(mkDrop('wiz-search-scale', 'Scale',        scales, wizard.data._searchFilterScale || ''));
  }
  container.appendChild(bar);

  if (ui.hint) {
    var hint = document.createElement('div');
    hint.style.cssText = 'font-size:0.72rem;color:var(--text-dim);margin-bottom:0.55rem;font-style:italic';
    hint.className = 'wiz-filter-hint';
    hint.textContent = ui.hint;
    container.appendChild(hint);
  }
  return container;
}

// 2026-11-01: the one period every catalog of a maker sits in ('' when they
// span periods — Lionel, Marx — or the maker is unknown). The period of a
// catalog is the app's own (_ERA_KEY_TO_PERIOD, browse.js).
function _wizMakerOnlyPeriod(maker) {
  var n = function (v) { return String(v || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var want = n(maker);
  if (!want || typeof ERAS === 'undefined') return '';
  var map = (typeof _ERA_KEY_TO_PERIOD !== 'undefined') ? _ERA_KEY_TO_PERIOD : {};
  var seen = {}, any = false, unknown = false;
  Object.keys(ERAS).forEach(function (k) {
    var e = ERAS[k];
    if (!e || e._isAll || k === 'all' || n(e.manufacturer) !== want) return;
    any = true;
    if (map[k]) seen[map[k]] = 1; else unknown = true;
  });
  var ps = Object.keys(seen);
  return (any && !unknown && ps.length === 1) ? ps[0] : '';
}
if (typeof window !== 'undefined') window._wizMakerOnlyPeriod = _wizMakerOnlyPeriod;

// Wires change events on the #wiz-search-type / #wiz-search-road selects
// currently in the DOM. Cross-filters (picking Type narrows Road list and
// vice-versa), updates the suggestion list, and attaches RoadTypeahead so
// users can type instead of scroll through 1,300+ roads.
function _wireItemSearchFilters() {
  var cfg = window.ITEM_SEARCH_FILTERS || {};
  var ui  = cfg.ui || {};
  var anyLabel = ui.anyLabel || '(any)';
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function refreshDropdown(selId, fieldName, otherFieldName, otherValue, currentVal, stateKey) {
    var sel = document.getElementById(selId);
    if (!sel) return;
    // Session 119: bucket-aware. Type dropdown always shows 22 clean tier-1 buckets (no narrowing).
    // Road predicate uses bucket label when filtering by Type, so picking "Steam" matches both
    // Steam Engine and Steam Locomotive items in the master sheet.
    var values;
    if (fieldName === 'itemType') {
      values = ((typeof _bucketsInCurrentEra === 'function') ? _bucketsInCurrentEra() : (window.TYPE_BUCKETS || []).map(function(b){ return b.label; }));
    } else {
      var predicate = otherValue
        ? (otherFieldName === 'itemType'
            ? function(m) { return m && (typeof getTypeBucketLabel === 'function' ? getTypeBucketLabel(m) : String(m.itemType || '').trim()) === otherValue; }
            : function(m) { return (m && String(m[otherFieldName] || '').trim() === otherValue); })
        : null;
      values = (typeof getMasterDistinct === 'function') ? getMasterDistinct(fieldName, predicate) : [];
    }
    var opts = '<option value="">' + esc(anyLabel) + '</option>';
    var stillValid = false;
    values.forEach(function(v) {
      var selFlag = v === currentVal;
      if (selFlag) stillValid = true;
      opts += '<option value="' + esc(v) + '"' + (selFlag ? ' selected' : '') + '>' + esc(v) + '</option>';
    });
    sel.innerHTML = opts;
    if (currentVal && !stillValid) {
      sel.value = '';
      if (stateKey && wizard && wizard.data) wizard.data[stateKey] = '';
    }
    if (window.RoadTypeahead && typeof RoadTypeahead.refresh === 'function') {
      RoadTypeahead.refresh(sel);
    }
  }
  var typeSel = document.getElementById('wiz-search-type');
  if (typeSel) {
    typeSel.addEventListener('change', function() {
      wizard.data._searchFilterType = this.value || '';
      refreshDropdown('wiz-search-road', 'roadName', 'itemType', wizard.data._searchFilterType, wizard.data._searchFilterRoad || '', '_searchFilterRoad');
      _wizFiltersChanged();
    });
  }
  var roadSel = document.getElementById('wiz-search-road');
  if (roadSel) {
    roadSel.addEventListener('change', function() {
      wizard.data._searchFilterRoad = this.value || '';
      refreshDropdown('wiz-search-type', 'itemType', 'roadName', wizard.data._searchFilterRoad, wizard.data._searchFilterType || '', '_searchFilterType');
      _wizFiltersChanged();
    });
  }
  var mfrSel = document.getElementById('wiz-search-mfr');
  if (mfrSel) {
    mfrSel.addEventListener('change', function() {
      if (this.value === _wizShowAllValue()) { _wizShowAllPicked(this, 'mfr'); return; }   // addcollect: not a maker
      wizard.data._searchFilterManufacturer = this.value || '';
      try { localStorage.setItem('lv_add_mfr', this.value || ''); } catch (e) {}
      // Session 176: a maker whose catalogs all sit in ONE period sets the Era
      // filter to it (Atlas / MTH / Weaver / RMT … → Modern). 2026-11-01: asked
      // of the maker's own catalogs (_wizMakerOnlyPeriod) rather than "anything
      // but Lionel is Modern" — now that the filters really filter, that rule
      // would have hidden every A.C. Gilbert (Postwar) row; Lionel and Marx span
      // periods and leave the Era alone.
      var _onlyP = _wizMakerOnlyPeriod(this.value || '');
      var _eraSel2 = document.getElementById('wiz-search-era');
      if (_onlyP) {
        wizard.data._searchFilterPeriod = _onlyP;
        if (_eraSel2) _eraSel2.value = _onlyP;
        try { localStorage.setItem('lv_add_era', _onlyP); } catch (e) {}
      }
      _wizFiltersChanged();
    });
  }
  var eraSel = document.getElementById('wiz-search-era');
  if (eraSel) {
    eraSel.addEventListener('change', function() {
      wizard.data._searchFilterPeriod = this.value || '';
      try { localStorage.setItem('lv_add_era', this.value || ''); } catch (e) {}
      _wizFiltersChanged();
    });
  }
  var scaleSel = document.getElementById('wiz-search-scale');
  if (scaleSel) {
    scaleSel.addEventListener('change', function() {
      if (this.value === _wizShowAllValue()) { _wizShowAllPicked(this, 'scale'); return; }   // addcollect: not a scale
      wizard.data._searchFilterScale = this.value || '';
      try { localStorage.setItem('lv_add_scale', this.value || ''); } catch (e) {}   // v0.9.1471: sticky
      _wizFiltersChanged();
    });
  }
  if (window.RoadTypeahead && typeof RoadTypeahead.attach === 'function') {
    if (typeSel) RoadTypeahead.attach(typeSel);
    if (roadSel) RoadTypeahead.attach(roadSel);
  }
  // v0.9.1926: in the one-line row the Type box is narrow — "Type to filter…"
  // cut off mid-word. It says what the other three say when nothing is picked.
  try {
    if (!window.IS_MOBILE_UA && typeSel && typeSel.parentNode) {
      var _tyIn = typeSel.parentNode.querySelector('.road-ty-input');
      if (_tyIn) _tyIn.placeholder = anyLabel;
    }
  } catch (eTy) {}
}

// Session 115: grouping-choice helpers called by inline onchange on the
// Confirm-step checkboxes / radios. Kept on window so the inline
// handlers can find them regardless of load order.
window._grpToggleOne = function(invKey, checked) {
  if (typeof wizard === 'undefined' || !wizard || !wizard.data) return;
  if (!wizard.data._groupingLinkChoices) wizard.data._groupingLinkChoices = {};
  wizard.data._groupingLinkChoices[invKey] = !!checked;
};
window._grpPickRadio = function(type, selectedInvKey) {
  if (typeof wizard === 'undefined' || !wizard || !wizard.data) return;
  if (!wizard.data._groupingLinkChoices) wizard.data._groupingLinkChoices = {};
  // Turn off every candidate of this type, then turn on the one picked.
  // Works for the "None" case (selectedInvKey === '') which leaves all
  // of this type off.
  var cands = (typeof findGroupingCandidates === 'function')
    ? findGroupingCandidates(wizard.data) : [];
  cands.forEach(function(c) {
    if (c.type !== type) return;
    wizard.data._groupingLinkChoices[c.invKey] = (c.invKey === selectedInvKey);
  });
};

// Session 115: unified grouping-candidate detector. Given the current
// wizard data, returns owned personal-data rows that could naturally
// group with the thing being added. Sets are deliberately excluded —
// the Set Builder function handles outfit-set linking.
//
// Stage 1 (this commit): item ↔ box bidirectional.
// Later stages will extend this to engine↔tender, A↔B/powered↔dummy,
// and item↔instruction-sheet. Adding a stage is a matter of pushing
// more entries into `out`; downstream (Confirm step + save) already
// iterates `findGroupingCandidates()` generically.
//
// Each candidate:
//   { type:'box'|'item', itemNum, invKey, pd, label, flagKey }
// flagKey is the wizard.data field that toggles whether to link:
//   '_groupWithExistingBox' for the item→box direction (truthy = link)
//   'boxGroupSuggest'        for the box→item direction ('Yes' = link)
function findGroupingCandidates(d) {
  if (!d) return [];
  if (typeof state === 'undefined' || !state || !state.personalData) return [];
  var num = (d.itemNum || '').toString().trim();
  if (!num) return [];
  var isAddingBox = !!d.boxOnly;
  var out = [];

  // Build target sets — the item numbers we'd group with, keyed by type.
  // Box ↔ item uses suffix matching; tender / engine / partner use the
  // partner map (app.js — getMatchingTenders, getMatchingLocos,
  // getSetPartner). Gracefully no-op when those helpers aren't loaded.
  var boxTargets     = new Set();
  var itemTargets    = new Set();
  var tenderTargets  = new Set();
  var engineTargets  = new Set();
  var partnerTargets = new Set();

  if (isAddingBox) {
    itemTargets.add(num);
  } else {
    boxTargets.add(num + '-BOX');
    // Stage 2: Engine ↔ Tender
    if (typeof getMatchingTenders === 'function') {
      try { getMatchingTenders(num).forEach(function(t) { tenderTargets.add(String(t).trim()); }); } catch(e) {}
    }
    if (typeof getMatchingLocos === 'function') {
      try { getMatchingLocos(num).forEach(function(e) { engineTargets.add(String(e).trim()); }); } catch(e) {}
    }
    // Stage 3: A-unit ↔ B-unit
    if (typeof getSetPartner === 'function') {
      try {
        var partner = getSetPartner(num);
        if (partner) partnerTargets.add(String(partner).trim());
      } catch(e) {}
    }
  }

  var keys = Object.keys(state.personalData);
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    var pd = state.personalData[k];
    if (!pd || !pd.owned) continue;
    // Already in a shared group? Skip — we don't re-link what's linked.
    if (pd.groupId) continue;
    var pdNum = String(pd.itemNum || '').trim();
    if (!pdNum) continue;

    if (isAddingBox) {
      // Adding a box → look for the matching plain item
      if (itemTargets.has(pdNum) && pdNum.indexOf('-BOX') < 0) {
        out.push({
          type: 'item',
          itemNum: pdNum,
          invKey: k,
          pd: pd,
          label: 'Item No. ' + pdNum + (pd.condition ? ' (condition ' + pd.condition + ')' : ''),
          flagKey: 'boxGroupSuggest',
        });
      }
    } else {
      if (boxTargets.has(pdNum)) {
        out.push({
          type: 'box',
          itemNum: pdNum,
          invKey: k,
          pd: pd,
          label: 'Box for No. ' + num + (pd.boxCond ? ' (box condition ' + pd.boxCond + ')' : ''),
          flagKey: '_groupWithExistingBox',
        });
      } else if (tenderTargets.has(pdNum)) {
        out.push({
          type: 'tender',
          itemNum: pdNum,
          invKey: k,
          pd: pd,
          label: 'Tender No. ' + pdNum + (pd.condition ? ' (condition ' + pd.condition + ')' : ''),
          flagKey: '_groupWithExistingTender',
        });
      } else if (engineTargets.has(pdNum)) {
        out.push({
          type: 'engine',
          itemNum: pdNum,
          invKey: k,
          pd: pd,
          label: 'Engine No. ' + pdNum + (pd.condition ? ' (condition ' + pd.condition + ')' : ''),
          flagKey: '_groupWithExistingEngine',
        });
      } else if (partnerTargets.has(pdNum)) {
        // Label disambiguates which side is the partner: if the one
        // the user owns ends in "C", call it the B-unit; otherwise
        // "paired unit" covers the generic A-unit case.
        var partnerLabel = pdNum.toUpperCase().endsWith('C')
          ? 'B-unit No. '
          : 'Paired unit No. ';
        out.push({
          type: 'partner',
          itemNum: pdNum,
          invKey: k,
          pd: pd,
          label: partnerLabel + pdNum + (pd.condition ? ' (condition ' + pd.condition + ')' : ''),
          flagKey: '_groupWithExistingPartner',
        });
      }
    }
  }

  // Stage 4: Item ↔ Instruction Sheet. Only surfaces when adding a
  // regular item (not a box) — the reverse direction (adding an IS
  // while owning the item) is already handled inside the IS wizard
  // flow (is_groupChoice step) and lives on a separate Google Sheet
  // tab, so nothing to do here for that direction.
  if (!isAddingBox && state.isData && typeof state.isData === 'object') {
    var isKeys = Object.keys(state.isData);
    for (var j = 0; j < isKeys.length; j++) {
      var isKey = isKeys[j];
      var isEntry = state.isData[isKey];
      if (!isEntry) continue;
      if (isEntry.groupId) continue;
      var linked = String(isEntry.linkedItem || '').trim();
      if (linked !== num) continue;
      out.push({
        type: 'is',
        itemNum: isEntry.sheetNum || ('IS-' + isKey),
        invKey: 'is_' + isKey,
        pd: isEntry,
        label: 'Instruction sheet ' + (isEntry.sheetNum || '#' + isKey)
          + (isEntry.condition ? ' (condition ' + isEntry.condition + ')' : ''),
        flagKey: '_groupWithExistingIS',
      });
    }
  }

  return out;
}

// Session 115: persistent "Adding No. X — Description" banner shown at
// the top of every wizard step once we know what's being added. Nothing
// renders until the user has picked / typed an item number (or, for the
// Set flow, a set number). Colour + label adapt to box-only and to the
// want/for-sale/sold tabs so the user always sees the correct context.
// v0.9.1143 — the flow tag shown as the wizard's top line, so every step
// reminds the user which list they are feeding.
// v0.9.1144 (Brad): the first cut used full sentences ("Add Item to Your Sale
// List"), which stacked a second sentence on top of the question-style step
// titles — "now it seems redundant or too wordy". The step titles carry the
// friendly voice ("What is the item number?"); this line is a compact tag that
// answers only "which list?" and fits one phone line.
function _wizFlowTitle() {
  switch (wizard && wizard.tab) {
    case 'collection': return 'Collection';
    case 'want':       return 'Want List';
    case 'forsale':    return 'Sale List';
    case 'sold':       return 'Sold';
    case 'catalogs':   return 'Catalogs';
    case 'paper':      return 'Paper Items';
    case 'mockups':    return 'Mock-Ups';
    case 'other':      return 'Other Items';
    default:           return 'Add an Item';
  }
}

// v0.9.2029: while "Add Another Item" aims the Add steps at a group, a line
// across the top says where the item is going ("Adding to the 205 AA Set") —
// on every step, before a number is typed too. Words: RR_ADD_PIECE.banner.
function _renderAddingBanner() {
  _renderAddingBannerItem();
  var el = document.getElementById('wizard-adding-banner');
  // v0.9.2071 (TRR Pro release 5, safety rule 6): in a collection other than
  // home, the Add screen says WHERE the item is going ("Adding to 7 – Hale").
  try { if (el && typeof rrAddingToHtml === 'function') { var _atH = rrAddingToHtml(); if (_atH) el.insertAdjacentHTML('afterbegin', _atH); } } catch (eAt) {}
  var d = (typeof wizard !== 'undefined' && wizard && wizard.data) || null;
  if (!el || !d || !(d._addToGroupInv || d._addToGroupKey) || wizard.tab !== 'collection' || d.boxOnly) return;
  var copy = (typeof _rrAddToGroupCopy === 'function') ? _rrAddToGroupCopy(d) : null;
  var words = (copy && typeof rrAddToGroupBannerText === 'function') ? rrAddToGroupBannerText(copy) : '';
  if (!words) return;
  var e = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  el.insertAdjacentHTML('afterbegin', '<div id="wizard-group-banner" style="display:flex;align-items:center;gap:0.5rem;padding:0.45rem 0.7rem;margin-top:0.55rem;'
    + 'background:var(--surface2);border-radius:6px;border-left:3px solid var(--accent3);font-size:0.82rem;font-weight:600;color:var(--text)">'
    + '<span style="flex-shrink:0;font-size:0.95rem;line-height:1">\u{1F517}</span><span>' + e(words) + '</span></div>');
}
function _renderAddingBannerItem() {
  var el = document.getElementById('wizard-adding-banner');
  if (!el) return;
  if (typeof wizard === 'undefined' || !wizard) { el.innerHTML = ''; return; }
  var d = wizard.data || {};

  // Resolve the "what" being added. CRITICAL: in manual-entry mode we use
  // manualItemNum ONLY and skip master lookup — the wizard's regular
  // itemNum field might still hold a stale value typed earlier (e.g. a year
  // the user accidentally entered), and findMaster on that stale value
  // would surface an unrelated catalog row (this is how the banner ended
  // up reading "ADDING No. 2024 — Chesapeake & Ohio 'a' Unit" when the
  // user pasted a Lens response with year 2024).
  var _inManual = (d._manualEntry === true) || (d.itemCategory === 'manual');
  // 2026-11-08 setlayout (T-2026-11-01-09, T-2026-11-04-05 — Brad: the strip
  // "stays from an earlier step or item"). The strip names what is being added
  // NOW, or nothing:
  //  · the set's own steps (Set box, notes, the summary) name the SET — after a
  //    walk the item number still holds the last piece walked (2625), and the
  //    strip used to read "ADDING No. 2625" there;
  //  · while a number is still being chosen (the item-number step, the set
  //    number questions) there is nothing to name yet — unless the add holds a
  //    catalog row (a tapped engine waiting for Engine / Engine + Tender). Back
  //    from "Who made this item?" used to leave "ADDING No. 1511" on step 1.
  var _bnStep = (wizard.steps && wizard.steps[wizard.step]) || {};
  var _bnChoosing = _bnStep.type === 'itemNumGrouping' || _bnStep.id === 'itemNum'
    || _bnStep.id === 'set_knowsNum' || _bnStep.id === 'set_num' || _bnStep.id === 'set_loco';
  var _bnSetSteps = wizard.tab === 'set' && !d._setMode;
  var num;
  if (_bnSetSteps) {
    if (_bnChoosing) { el.innerHTML = ''; return; }
    var _bnRs = d._resolvedSet;
    num = String((_bnRs && _bnRs.setNum) || (d._ownSet ? d._ownSetNum : d.set_num) || '').trim();
  } else if (_inManual) {
    num = (d.manualItemNum || '').toString().trim();
  } else {
    num = (d.itemNum || d.manualItemNum || d.set_num || d.is_linkedItem || '').toString().trim();
    if (!num && d._resolvedSet && d._resolvedSet.setNum) num = d._resolvedSet.setNum;
  }
  // the set's own steps: an own set with a name but no number is named by its name
  var _bnSetName = _bnSetSteps ? String((d._resolvedSet && d._resolvedSet.setName) || (d._ownSet ? d._ownSetName : '') || '').trim() : '';
  if (!num && !_bnSetName) { el.innerHTML = ''; return; }

  // Resolve the description. In manual mode, prefer the user-typed manualDesc
  // and skip findMaster (which would surface unrelated catalog rows because
  // the manualItemNum isn't a master entry). In cataloged mode, master
  // lookup gives the rich description.
  var desc = '';
  var match = null;
  if (_bnSetSteps) {
    desc = _bnSetName;
  } else if (_inManual) {
    desc = d.manualDesc || '';
  } else {
    // 2026-11-01 — ONE row for the whole add: the banner shows the row the add
    // holds (wizard.matchedItem — the "Found" lookup's or a tapped
    // suggestion's), and never looks the number up again. A held row that no
    // longer fits the filters on screen is not shown (v0.9.1473); with no row,
    // the banner names the number alone and offers no link. The old re-lookup
    // here (findMaster, then a v0.9.1460 bucket scan) is how Lionel · Postwar ·
    // 1511 read "0-4-0 Locomotive" — the Pre-War 1511 — under a Postwar filter.
    var _heldNum = wizard.matchedItem ? String(wizard.matchedItem.itemNum || '').trim() : '';
    if (wizard.matchedItem && (_heldNum === num
        || (typeof baseItemNum === 'function' && baseItemNum(_heldNum) === baseItemNum(num))   // 2343-P held for a typed 2343
        || (typeof rrNumCarTwin === 'function' && rrNumCarTwin(wizard.matchedItem, num)))) {     // weavercr: a custom-run car held for the number on it
      match = wizard.matchedItem;
      // A held row that no longer fits the filters on screen is let go — the
      // add holds the row the one picker finds inside them, or none.
      try {
        if (match && typeof _wizRowFitsFilters === 'function' && !_wizRowFitsFilters(match)) {
          match = (typeof _wizResolveAddRow === 'function') ? _wizResolveAddRow(num) : null;
          wizard.matchedItem = match || null;
        }
      } catch (eH0) {}
    } else if (d._updatePdKey && typeof findMaster === 'function' && typeof state !== 'undefined' && state.personalData && state.personalData[d._updatePdKey]) {
      // v0.9.982: editing an existing copy — its own saved row names the catalog
      // row exactly (Row ID / key), not a search.
      match = findMaster(num, d.variation, state.personalData[d._updatePdKey]);
    } else if (!d._setMode && !d._resolvedSet && typeof _wizResolveAddRow === 'function') {
      // A typed number: THE one picker (wizard-suggestions.js) — inside the
      // filters or nothing — and the row it finds becomes the add's row, so
      // step 2 and the save show exactly what this banner shows.
      match = _wizResolveAddRow(num);
      wizard.matchedItem = match || null;
    }
    if (match) {
      desc = _composeRoadDesc(match);
    } else if (d.manualDesc) {
      desc = d.manualDesc;
    } else if (d._resolvedSet && d._resolvedSet.setName) {
      desc = d._resolvedSet.setName;
    }
  }
  // Fallback: when no master match yet (common for items found via Lens that
  // aren't in our master tabs), build a description from the Identify-modal
  // hints (scale + type + manufacturer list) so the banner still tells the
  // user what they're working on. Example: "O gauge engine (possibly Weaver
  // or Williams)".
  // Choosing a number and no catalog row held: nothing to name yet (see above).
  if (_bnChoosing && !_bnSetSteps && !_inManual && !match) { el.innerHTML = ''; return; }
  if (!desc && !_bnSetSteps) {
    var _hintScale = (d._identifyScaleHint || '').toString().trim();
    var _hintType  = (d._identifyTypeHint  || '').toString().trim();
    var _hintMfrs  = Array.isArray(d._identifyMfrHints) ? d._identifyMfrHints.slice() : [];
    var _hintParts = [];
    if (_hintScale) _hintParts.push(_hintScale);
    if (_hintType)  _hintParts.push(_hintType);
    var _hintHead = _hintParts.join(' ');
    if (_hintHead && _hintMfrs.length) {
      desc = _hintHead + ' (possibly ' + _hintMfrs.join(' or ') + ')';
    } else if (_hintHead) {
      desc = _hintHead;
    } else if (_hintMfrs.length) {
      desc = 'possibly ' + _hintMfrs.join(' or ');
    }
  }

  // Flow-aware prefix: box-only, paper/set/mock, tab context (want/forsale/sold)
  var isBox  = !!d.boxOnly;
  var isSet  = !!(d._setMode || (d.itemCategory === 'set') || _bnSetSteps);
  var tab    = wizard.tab || 'collection';
  var verb;
  if (tab === 'want')         verb = 'Adding to Want List';
  else if (tab === 'forsale') verb = 'Adding to For Sale';
  else if (tab === 'sold')    verb = 'Recording Sale of';
  else                        verb = 'Adding';
  var prefix = isBox ? (verb + ' a box for')
             : isSet ? (verb + ' a set:')
             : verb;
  var accentColor = isBox ? 'var(--accent2)' : 'var(--accent)';
  var icon        = isBox ? '\u{1F4E6}' : (isSet ? '\u{1F381}' : '\u{1F682}');

  // Escape user-visible strings — descriptions can contain ampersands etc.
  function _e(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Bug 10b (Session 154): external catalog link (MTH/Lionel/Atlas) shown
  // inline after the description. Reuses browse.js helper; only renders when
  // a master match exists (manual-entry items have no catalog page).
  var _bannerExt = '';
  if (match && typeof window._itemExternalLinkHTML === 'function') {
    _bannerExt = window._itemExternalLinkHTML(match) || '';
  }
  el.innerHTML =
    '<div style="display:flex;align-items:center;gap:0.5rem;padding:0.45rem 0.7rem;margin-top:0.55rem;'
      + 'background:var(--surface2);border-radius:6px;'
      + 'border-left:3px solid ' + accentColor + ';'
      + 'font-size:0.8rem;color:var(--text-mid);overflow:hidden">'
    +   '<span style="flex-shrink:0;font-size:0.95rem;line-height:1">' + icon + '</span>'
    +   '<span style="font-size:0.62rem;text-transform:uppercase;letter-spacing:0.08em;font-weight:700;color:var(--text-dim);flex-shrink:0;white-space:nowrap">' + _e(prefix) + '</span>'
    +   (num ? '<span style="font-family:var(--font-mono);font-weight:700;color:var(--accent2);font-size:0.88rem;flex-shrink:0;white-space:nowrap">No.&nbsp;' + _e(num) + '</span>' : '')
    // 2026-11-01: the maker · era tag of the add's row — the SAME helper the list uses
    +   ((match && typeof rrRowTagHtml === 'function') ? rrRowTagHtml(match, 'rr-row-tag-banner') : '')
    +   (desc
          ? '<span style="color:var(--text-mid);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1">' + (num ? '&mdash; ' : '') + _e(desc) + '</span>'
          : '<span style="flex:1"></span>')
    +   (_bannerExt ? '<span style="flex-shrink:0">' + _bannerExt + '</span>' : '')
    + '</div>';
}

// ── Bought from: adding someone who is not on the list yet (v0.9.1228) ──
// Brad: "the bought from dropdown box needs a add manual button as well. This
// would then open up the add contacts page."
//
// It is the other half of the standing rule that the app never suggests
// vendors: if we will not offer sellers, adding one by hand has to be easy at
// the moment we ask. The contact form is a pop-up at a higher layer than the
// wizard, so it opens ON TOP — nothing navigates away and half-typed purchase
// details are never at risk.
var PV_SELLER_NEW = '__rr_new_contact__';

// The list is drawn twice — once into the step's HTML string, once into the
// live DOM after a contact is added. So the ENTRIES and their order come from
// one place and the two renderers are thin. Otherwise "add someone new" ends
// up missing from whichever one somebody forgot.
window._pvSellerEntries = function (selectedId) {
  var out = [{ v: '', label: '— Not tracked —' }];
  (state.contactsData || []).slice().sort(function (a, b) {
    return (window._ctSortKey   // 2026-11-07: a store-only contact sorts by its store name
      ? window._ctSortKey(a).localeCompare(window._ctSortKey(b))
      : (a.name || a.business || '').localeCompare(b.name || b.business || ''));
  }).forEach(function (ct) {
    out.push({
      v: ct.id,
      label: window._ctLabel ? window._ctLabel(ct.id) : (ct.name || ct.business || ct.id) + (ct.business && ct.name ? ' — ' + ct.business : ''),   // v0.9.1920: one formula (contacts.js _ctLabel)
      on: ct.id === selectedId
    });
  });
  out.push({ v: PV_SELLER_NEW, label: '\uFF0B Add someone new…' });
  return out;
};
window._pvSellerFill = function (sel, selectedId) {
  if (!sel) return;
  sel.innerHTML = '';
  window._pvSellerEntries(selectedId).forEach(function (e) {
    var o = document.createElement('option');
    o.value = e.v; o.textContent = e.label;
    if (e.on) o.selected = true;
    sel.appendChild(o);
  });
  if (selectedId) sel.value = selectedId;
};

window._pvSellerPick = function (sel) {
  if (!sel) return;
  if (sel.value !== PV_SELLER_NEW) {
    wizard.data.purchasedFrom = sel.value;
    try { sessionStorage.setItem('lv_last_seller', sel.value); } catch (e) {}
    return;
  }
  // Put the box straight back to what it was, so abandoning the new contact
  // leaves the dropdown reading "Add someone new…" to nobody.
  sel.value = wizard.data.purchasedFrom || '';
  if (typeof window._ctOpenEdit !== 'function') {
    if (typeof showToast === 'function') showToast('Contacts are still loading — try again in a moment', 3000, true);
    return;
  }
  window._ctAfterSave = function (id) {
    var s2 = document.getElementById('pv-seller');
    if (!s2) return;
    window._pvSellerFill(s2, id);
    wizard.data.purchasedFrom = id;
    try { sessionStorage.setItem('lv_last_seller', id); } catch (e) {}
  };
  window._ctOpenEdit();
};

// ══ 2026-11-13 — ONE "Bought From" box, three places (boughtfrom) ═══════════
// Words + the list of places: config.js RR_BOUGHT_FROM. Before this the box was
// written out inside the catalog Purchase & Value step only; the manual step
// and Update Info had none.
//
// rrBoughtFromStepHtml(d, look) — the box on an Add step. look 'manual' wears
// the manual step's label and box style; anything else the catalog step's
// (unchanged, character for character). Remembers this session's last pick:
// ten items from one seller = ONE tap total (v0.9.782).
window.rrBoughtFromStepHtml = function (d, look) {
  var W = (typeof RR_BOUGHT_FROM !== 'undefined') ? RR_BOUGHT_FROM : { ask: 'Bought From (optional)' };
  var _pvSellEsc = function (t) { return String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var _pvLastSeller = '';
  try { _pvLastSeller = d.purchasedFrom || sessionStorage.getItem('lv_last_seller') || ''; } catch (e) {}
  var _pvCts = (state.contactsData || []);
  var L = (look === 'manual')
    ? { open: '<div><label style="font-size:0.82rem;color:var(--text-mid);display:block;margin-bottom:0.25rem">', close: '</label>',
        sel: 'width:100%;padding:0.55rem 0.7rem;border-radius:8px;background:var(--bg);border:1px solid var(--border);color:var(--text);font-family:var(--font-body);font-size:0.88rem;box-sizing:border-box' }
    : { open: '<div style="margin-bottom:0.75rem"><div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.3rem">', close: '</div>',
        sel: 'width:100%;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.75rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;box-sizing:border-box' };
  var html = L.open + _pvSellEsc(W.ask) + L.close
    + '<select id="pv-seller" onchange="window._pvSellerPick(this)" style="' + L.sel + '">'
    + window._pvSellerEntries(_pvLastSeller).map(function (e) {
        return '<option value="' + _pvSellEsc(e.v) + '"' + (e.on ? ' selected' : '') + '>'
          + _pvSellEsc(e.label) + '</option>';
      }).join('')
    + '</select></div>';
  if (_pvLastSeller && !d.purchasedFrom && _pvCts.some(function (ct) { return ct.id === _pvLastSeller; })) d.purchasedFrom = _pvLastSeller;
  // Contacts not loaded yet (user hasn't visited the page)? Fill in place.
  if (!_pvCts.length && typeof window._ctLoadContacts === 'function') {
    window._ctLoadContacts().then(function () {
      var sel = document.getElementById('pv-seller');
      if (!sel) return;
      window._pvSellerFill(sel, _pvLastSeller);
      if (_pvLastSeller && sel.value === _pvLastSeller && !wizard.data.purchasedFrom) wizard.data.purchasedFrom = _pvLastSeller;
    }).catch(function () {});
  }
  return html;
};

// rrBoughtFromChoices(curId) — the same list for a box that is not an Add step
// (Update Info): { v, t } pairs. A saved seller the contact list does not hold
// (not read yet, or since removed) keeps its own line, so opening the box and
// pressing the tick can never blank it.
window.rrBoughtFromChoices = function (curId) {
  var cur = String(curId || '');
  var list = window._pvSellerEntries(cur).map(function (e) { return { v: e.v, t: e.label }; });
  if (cur && !list.some(function (o) { return o.v === cur; })) {
    list.splice(1, 0, { v: cur, t: window.rrBoughtFromWords(cur) });
  }
  return list;
};
// rrBoughtFromWords(id) — a saved seller as words. A contact reads as the person
// (contacts.js _ctLabel). Review 2026-11-13: a seller brought in by Import a
// Spreadsheet is the words the collector's own list held ("eBay"), not a
// Contact ID — those words are shown as they are. Only a real ID the contact
// list does not hold reads "a saved contact".
window.rrBoughtFromWords = function (id) {
  var v = String(id || '');
  if (!v) return '';
  var known = (state.contactsData || []).some(function (c) { return c && c.id === v; });
  if (known && typeof window._ctLabel === 'function') return window._ctLabel(v);
  return /^C-\d/.test(v) ? 'a saved contact' : v;
};
// rrBoughtFromWire(sel, curId) — makes such a box behave like the Add step's:
// "Add someone new…" opens the contact form ON TOP and the new person comes
// back chosen; walking away leaves the box as it was; a contact list not read
// yet this session is read and filled in place.
window.rrBoughtFromWire = function (sel, curId) {
  if (!sel) return;
  var last = String(curId || '');
  var refill = function (id) {
    sel.innerHTML = '';
    window.rrBoughtFromChoices(id).forEach(function (o) {
      var el = document.createElement('option');
      el.value = o.v; el.textContent = o.t;
      sel.appendChild(el);
    });
    sel.value = id || '';
    last = sel.value;
  };
  sel.addEventListener('change', function () {
    if (sel.value !== PV_SELLER_NEW) { last = sel.value; return; }
    sel.value = last;
    if (typeof window._ctOpenEdit !== 'function') {
      if (typeof showToast === 'function') showToast('Contacts are still loading — try again in a moment', 3000, true);
      return;
    }
    window._ctAfterSave = function (id) { if (document.body.contains(sel)) refill(id); };
    window._ctOpenEdit();
    var m = document.getElementById('ct-modal');
    if (m) m.style.zIndex = '100070';   // above the Update Info box, as the sale box does (app-pages.js)
  });
  if (!(state.contactsData || []).length && typeof window._ctLoadContacts === 'function') {
    Promise.resolve(window._ctLoadContacts()).then(function () {
      if (document.body.contains(sel) && (state.contactsData || []).length) refill(last);
    }).catch(function () {});
  }
};

// ── The tender picker (hoisted, v0.9.1227) ──────────────────────────────
// Brad: "i had a different tender than the one suggested, i hit other tender,
// and got this error."
//
// These two lived INSIDE the `entryMode` branch of renderWizardStep(), so
// they only came into existence if that particular screen happened to render.
// The button that calls them is drawn on the Condition & Details step. Reach
// that step by any path that skipped entryMode -- which is what adding an
// engine with a tender does -- and the button pointed at a global that had
// never been created. The error banner was a ReferenceError.
//
// Same shape as every other bug this week: one thing defined somewhere that
// does not govern where it is used. The fix is to move it, not to guard the
// call site -- a guard would have made the button silently do nothing, which
// is worse than an error.
//
// They depend on nothing from that branch: only wizard, state,
// getMatchingTenders, isTender and renderWizardStep, all module-level.
// Tender picker popup
window._showTenderPicker = function() {
  var existing = document.getElementById('tender-picker-modal');
  if (existing) existing.remove();
  var overlay = document.createElement('div');
  overlay.id = 'tender-picker-modal';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:10010;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  overlay.innerHTML = '<div class="rr-card">'
    + '<div style="font-family:var(--font-head);font-size:1rem;font-weight:700;color:var(--text);margin-bottom:0.1rem">Select Your Tender</div>'
    + '<div style="font-size:0.75rem;color:var(--text-dim);margin-bottom:0.85rem">Type a tender number to search, or pick from the list below.</div>'
    + '<input id="tender-picker-input" type="search" autocomplete="off" placeholder="e.g. 2046W, 6026T…" style="width:100%;box-sizing:border-box;padding:0.65rem 0.85rem;border-radius:9px;border:1.5px solid var(--accent);background:var(--surface2);color:var(--text);font-family:var(--font-mono);font-size:0.92rem;outline:none;margin-bottom:0.5rem">'
    + '<div id="tender-picker-results" style="max-height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:0.25rem"></div>'
    + '<button onclick="document.getElementById(\'tender-picker-modal\').remove()" style="margin-top:0.85rem;width:100%;padding:0.55rem;border-radius:8px;border:1px solid var(--border);background:none;color:var(--text-dim);font-family:var(--font-body);font-size:0.85rem;cursor:pointer">Cancel</button>'
    + '</div>';
  document.body.appendChild(overlay);
  var inp = document.getElementById('tender-picker-input');
  var res = document.getElementById('tender-picker-results');
  function _renderResults(q) {
    var known = getMatchingTenders((wizard.data.itemNum||'').trim());
    var all = state.masterData
      .filter(function(m) { return isTender(m.itemNum); })
      .reduce(function(acc, m) {
        if (!acc.find(function(x){ return x.itemNum === m.itemNum; })) acc.push(m);
        return acc;
      }, []);
    var filtered = all.filter(function(m) {
      if (!q) return known.includes(m.itemNum);
      return m.itemNum.toLowerCase().includes(q) || (m.description||'').toLowerCase().includes(q);
    }).slice(0, 8);
    res.innerHTML = filtered.map(function(m) {
      var isKnown = known.includes(m.itemNum);
      return '<button onclick="_selectTender(\'' + m.itemNum + '\')" style="width:100%;text-align:left;padding:0.55rem 0.75rem;border-radius:8px;border:1px solid ' + (isKnown ? 'rgba(139,92,246,0.35)' : 'var(--border)') + ';background:' + (isKnown ? 'rgba(139,92,246,0.08)' : 'var(--surface2)') + ';cursor:pointer;font-family:var(--font-body)">'
        + '<span style="font-family:var(--font-mono);font-weight:700;color:' + (isKnown ? 'var(--t-purple)' : 'var(--accent2)') + ';font-size:0.88rem">' + m.itemNum + '</span>'
        + (isKnown ? '<span style="margin-left:0.4rem;font-size:0.65rem;color:var(--t-purple);font-family:var(--font-head);letter-spacing:0.06em;text-transform:uppercase">known match</span>' : '')
        + (m.description ? '<div style="font-size:0.75rem;color:var(--text-dim);margin-top:0.1rem">' + m.description + '</div>' : '')
        + '</button>';
    }).join('');
    if (!filtered.length) res.innerHTML = '<div style="text-align:center;padding:1rem;color:var(--text-dim);font-size:0.82rem">No tenders found</div>';
  }
  inp.addEventListener('input', function() { _renderResults(this.value.trim().toLowerCase()); });
  _renderResults('');
  setTimeout(function(){ inp.focus(); }, 80);
};
window._selectTender = function(tNum) {
  var known = getMatchingTenders((wizard.data.itemNum||'').trim());
  wizard.data.tenderMatch = tNum;
  wizard.data.tenderIsNonOriginal = !known.includes(tNum);
  wizard.data._qeMultiResolved = false;
  // Session 159: if invoked from Step 3 (no qe1 label), confirm + re-render
  var _step3Active = wizard.steps && wizard.steps[wizard.step] &&
                     wizard.steps[wizard.step].type === 'conditionDetails';
  if (_step3Active) wizard.data._tenderConfirmed = true;
  var modal = document.getElementById('tender-picker-modal');
  if (modal) modal.remove();
  // v0.9.1711: the Quick-Entry Step 1 tender label (#qe1-tender-label) went
  // with QE Step 1 in v0.9.1708; the branch that rewrote it is gone too.
  if (_step3Active) {
    // Session 159: re-render Step 3 to reflect the new tender choice
    renderWizardStep();
  }
};

// ── v0.9.1587 (Scott via Brad: "you type and hit tab to next. but you
// get stuck here and have to physically mouse click past it") ─────────
// Safari (Mac and iPad) EXCLUDES <select>, <button>, and date inputs
// from the Tab ring unless they carry an explicit tabindex — text boxes
// tab fine, then the keyboard strands at the Bought-From dropdown. Opt
// every wizard control in after each render, so Tab walks the whole
// step in DOM order and reaches Next. Elements that already manage
// their own tabindex are left alone.
// ── v0.9.1588 (Brad: "since he has custom columns, when he adds a new
// item, do we give him an opportunity to fill those out?") ────────────
// The v1514 parity block rendered ONLY in the MANUAL-entry flow; the
// catalog add flow's Purchase & Value step never offered the fields,
// so Scott's custom columns were unfillable on the path he actually
// uses. ONE renderer now serves both steps — same config, same labels,
// same location-scoped suggestions, skippable, never blocking a save.
function _wizUserFieldsHtml(d) {
  var _niCol = _wizNiPrepare(d);   // 2026-12-02 (nextinv): the numbered column, filled once
  // v0.9.2027: a field marked asked:false is answered elsewhere on the Add steps
  // (the master carton column = the "Master Carton / Outside Shipper?" question)
  return ((typeof rrEnabledUserFields === 'function' ? rrEnabledUserFields() : []).filter(function (f) { return f.asked !== false; }).map(function (f) {
    var _lbl = (typeof rrFieldLabel === 'function' ? rrFieldLabel(f) : f.label);
    var _dl2 = { attr: '', html: '' };
    if (f.scopedTo === 'location' && typeof rrDatalistFor === 'function' && typeof rrLocationDetails === 'function') {
      _dl2 = rrDatalistFor('wiz-' + f.key + '-list', rrLocationDetails(d.location || ''));
    }
    // v0.9.1863 (Brad: "set up like location where you can create different
    // types"): a field with a saved list (Sub Type) shows that list as
    // tap-chips above the box — tap one and it is the answer; type your own
    // and it is remembered for next time (the list is pruned in Preferences
    // → Sub Types). The box stays free text, like every other field here.
    var _chips = '';
    if (f.choices === 'subtypes' && typeof rrSavedSubTypes === 'function') {
      var _cur = String(d[f.key] || '').trim().toLowerCase();
      _chips = _wizChoiceChipsHtml(f.key, rrSavedSubTypes(), _cur);
      // 2026-12-01 (subtypelist): as he types, the box also offers every sub type
      // already in his collection, spelled as he used it (config.js rrSubTypeChoices
      // — THE list; Update Info asks the same one). The chips stay the saved list.
      if (typeof rrDatalistFor === 'function' && typeof rrSubTypeChoices === 'function') {
        _dl2 = rrDatalistFor('wiz-' + f.key + '-list', rrSubTypeChoices([d[f.key]]));
      }
    }
    // 2026-12-04 (bulkedittypes): one of HIS columns offers the values he has used in it (config.js
    // rrColumnChoices — Update Info asks the same). Not his "number it for me" column: that one is filled in.
    if (f.custom && !(_niCol && f.key === _niCol.key) && typeof rrDatalistFor === 'function' && typeof rrColumnChoices === 'function') {
      _dl2 = rrDatalistFor('wiz-' + f.key + '-list', rrColumnChoices(f.key, [d[f.key]]));
    }
    var _remember = (f.choices === 'subtypes') ? ' onchange="_wizChoiceTyped(\'' + f.key + '\', this.value)"' : '';
    // nextinv: the numbered column says it was filled in, and points out a number used elsewhere as he types
    var _niNote = '', _niInput = '';
    if (_niCol && f.key === _niCol.key && typeof RR_NEXT_INV !== 'undefined') {
      var _niSay = (d._nextInvAuto && String(d[f.key] || '') === d._nextInvAuto) ? (d._nextInvKind === 'group' ? RR_NEXT_INV.filledGroup : RR_NEXT_INV.filled) : '';
      _niNote = '<div id="wiz-ni-note" style="font-size:0.75rem;color:var(--text-dim);margin-top:0.25rem">' + _wizNiEsc(_niSay) + '</div>';
      _niInput = ';_wizNiTyped(this.value)';
    }
    return '<div style="margin-bottom:0.75rem">' +
      '<label style="font-size:0.82rem;color:var(--text-mid);display:block;margin-bottom:0.25rem">' + _lbl + '</label>' +
      _chips +
      '<input type="text" id="wiz-uf-' + f.key + '" value="' + String(d[f.key] || '').replace(/"/g, '&quot;') + '"' +
        ' oninput="wizard.data[\'' + f.key + '\']=this.value;_wizChoiceSync(\'' + f.key + '\', this.value)' + _niInput + '"' + _remember + ' placeholder="' + (f.hint || '') + '"' + _dl2.attr +
        ' style="width:100%;padding:0.55rem 0.7rem;border-radius:8px;background:var(--bg);border:1px solid var(--border);color:var(--text);font-family:var(--font-body);font-size:0.88rem;box-sizing:border-box">' +
      _dl2.html + _niNote +
    '</div>';
  }).join(''));
}
// 2026-12-02 (nextinv; config.js rrNextInvFill): the member's "number it for me"
// column is filled with the next number — once, never over what he typed, and
// only on the real Add steps (a preview's data is left alone). Returns the column.
function _wizNiPrepare(d) {
  var _ni = null, _niCol = (typeof rrNextInvColumn === 'function') ? rrNextInvColumn() : null;
  if (_niCol && typeof wizard !== 'undefined' && wizard && d === wizard.data && wizard.tab === 'collection') {
    _ni = rrNextInvFill(d);
    // the Deleted Rows tab is read once; if it holds a higher number, an untouched box follows
    if (_ni && _ni.kind === 'next' && typeof rrNextInvLoadTrash === 'function') {
      rrNextInvLoadTrash(_niCol.key).then(function () {
        try {
          // only this same add, still on screen and not being saved (review 2026-12-02)
          if (typeof wizard === 'undefined' || !wizard || wizard.data !== d || d._wizSaveLock || d._saveComplete) return;
          if (d[_niCol.key] !== d._nextInvAuto) return;
          var fr = rrNextInvNext(_niCol.key);
          if (!fr || fr === d._nextInvAuto) return;
          d[_niCol.key] = fr; d._nextInvAuto = fr;
          if (d._setGroupId && window._rrNextInvWalk) window._rrNextInvWalk[d._setGroupId] = fr;
          var bx = document.getElementById('wiz-uf-' + _niCol.key); if (bx) bx.value = fr;
        } catch (eT) {}
      });
    }
  }
  return _niCol;
}
function _wizNiEsc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
// nextinv (2026-12-02): the review screen's "How many?" line says the copies each get
// their own number in his column (the numbers themselves are settled at save time).
function _cfNiCopiesLine() {
  try {
    var col = (typeof rrNextInvColumn === 'function') ? rrNextInvColumn() : null;
    var v = col ? String(wizard.data[col.key] == null ? '' : wizard.data[col.key]).replace(/^'+/, '').trim() : '';
    if (!col || !/^\d+$/.test(v)) return '';
    return '<div id="cf-ni-copies" style="font-size:0.78rem;color:var(--text-mid);margin-top:0.2rem;line-height:1.4">' + _wizNiEsc(RR_NEXT_INV.copies(col.label, v)) + '</div>';
  } catch (e) { return ''; }
}
// nextinv: as he types in the numbered column — a number already used outside this
// group is pointed out (config.js rrNextInvClash); otherwise the note goes quiet.
function _wizNiTyped(val) {
  var el = document.getElementById('wiz-ni-note');
  if (!el || typeof RR_NEXT_INV === 'undefined') return;
  var d = (typeof wizard !== 'undefined' && wizard) ? wizard.data : null;
  var hit = (typeof rrNextInvClash === 'function') ? rrNextInvClash(val, d) : '';
  if (hit) { el.textContent = RR_NEXT_INV.clash(String(val).trim(), hit); el.style.color = 'var(--t-accent)'; return; }
  el.style.color = 'var(--text-dim)';
  el.textContent = (d && d._nextInvAuto && String(val) === d._nextInvAuto) ? (d._nextInvKind === 'group' ? RR_NEXT_INV.filledGroup : RR_NEXT_INV.filled) : '';
}
if (typeof window !== 'undefined') window._wizNiTyped = _wizNiTyped;
// The chip row for a user field with a saved list. One chip per saved
// value; the one matching the current answer is lit. Tapping writes the
// answer into wizard.data AND the box beneath, so the two never disagree.
function _wizChoiceChipsHtml(key, values, curLower) {
  if (!values || !values.length) return '';
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  return '<div id="wiz-chips-' + key + '" style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-bottom:0.4rem">' +
    values.map(function (v) {
      var on = String(v).toLowerCase() === curLower;
      return '<button type="button" class="loc-chip wiz-choice-chip" data-val="' + esc(v) + '"' +
        ' onclick="_wizChoicePick(\'' + key + '\', this)"' +
        ' style="padding:0.3rem 0.65rem;border-radius:999px;border:1px solid ' + (on ? 'var(--accent)' : 'var(--border)') + ';background:' + (on ? 'var(--accent)' : 'var(--surface2)') + ';color:' + (on ? 'var(--on-accent)' : 'var(--text)') + ';font-family:var(--font-body);font-size:0.8rem;cursor:pointer">' + esc(v) + '</button>';
    }).join('') + '</div>';
}
function _wizChoicePick(key, btn) {
  var v = btn ? (btn.getAttribute('data-val') || '') : '';
  if (typeof wizard !== 'undefined' && wizard && wizard.data) wizard.data[key] = v;
  var inp = document.getElementById('wiz-uf-' + key); if (inp) inp.value = v;
  _wizChoiceSync(key, v);
}
// Light the chip that matches what is in the box (typed or tapped).
function _wizChoiceSync(key, val) {
  var row = document.getElementById('wiz-chips-' + key); if (!row) return;
  var cur = String(val || '').trim().toLowerCase();
  Array.prototype.forEach.call(row.querySelectorAll('.wiz-choice-chip'), function (b) {
    var on = String(b.getAttribute('data-val') || '').toLowerCase() === cur;
    b.style.borderColor = on ? 'var(--accent)' : 'var(--border)';
    b.style.background = on ? 'var(--accent)' : 'var(--surface2)';
    b.style.color = on ? 'var(--on-accent)' : 'var(--text)';
  });
}
// A sub type typed in full (the box loses focus, or Enter) that the saved
// list does not have yet is remembered, and its chip appears at once.
function _wizChoiceTyped(key, val) {
  var v = String(val || '').trim();
  if (!v || typeof rrRememberSubType !== 'function') return;
  if (!rrRememberSubType(v)) return;
  var row = document.getElementById('wiz-chips-' + key);
  var fresh = _wizChoiceChipsHtml(key, rrSavedSubTypes(), v.toLowerCase());
  if (row) { row.outerHTML = fresh; }
  else { var inp = document.getElementById('wiz-uf-' + key); if (inp) inp.insertAdjacentHTML('beforebegin', fresh); }
  if (typeof showToast === 'function') showToast('“' + v + '” added to your sub types', 2500);
}

function _wizTabOrder() {
  try {
    document.querySelectorAll('#wizard-modal select, #wizard-modal button, #wizard-modal input, #wizard-modal textarea')
      .forEach(function (el) {
        if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
      });
  } catch (e) {}
}

// v0.9.1983 — THE REVIEW STEP'S PER-UNIT BOXES (Brad, 2026-10-18: on his 2378
// AB F3 the review read "B Unit 2378C" beside the 2378 and "B Unit All Original"
// under it, and the A unit's own lines had no unit name — "there is no a unit
// info to edit"). This is the ONE place that decides which unit a review line
// belongs to and the order inside a unit's box. A unit's keys are its prefix +
// the base name ('' → condition, 'tender' → tenderCondition, 'unit2' →
// unit2Condition). Everything not listed here goes in "For the whole set".
// Returns null for anything that is not a set of units (a single item keeps
// its one list). Never decide a line's unit anywhere else.
const RR_CF_UNIT_BASE = ['itemNum', 'variation', 'condition', 'allOriginal', 'notOriginalDesc',
  'hasBox', 'boxCond', 'isError', 'errorDesc'];
function _cfUnitBlocks(d, grouping) {
  d = d || {};
  var g = grouping || d._itemGrouping || 'single';
  var low = function (s) { return String(s || '').toLowerCase(); };
  var mainNum = String(d.itemNum || '');
  // the lead unit's power: what the data says; else the Lionel convention —
  // the bare number is the powered unit, a T on the end is the dummy
  var mainNote = d.unitPower ? low(d.unitPower) : (/-?T$/i.test(mainNum) ? 'dummy' : 'powered');
  var units;
  if (g === 'engine_tender') {
    units = [
      { id: 'engine', p: '', role: 'Engine', num: mainNum, numKey: 'itemNum' },
      { id: 'tender', p: 'tender', role: 'Tender', num: String(d.tenderMatch || ''), numKey: 'tenderMatch' },
    ];
  } else if (g === 'aa') {
    units = [
      { id: 'a', p: '', role: 'A unit', num: mainNum, numKey: 'itemNum', note: mainNote },
      { id: 'a2', p: 'unit2', role: 'A unit', num: String(d.unit2ItemNum || ''), numKey: 'unit2ItemNum', note: d.unit2Power ? low(d.unit2Power) : 'dummy' },
    ];
  } else if (g === 'ab') {
    units = [
      { id: 'a', p: '', role: 'A unit', num: mainNum, numKey: 'itemNum', note: mainNote },
      { id: 'b', p: 'unit2', role: 'B unit', num: String(d.unit2ItemNum || ''), numKey: 'unit2ItemNum' },
    ];
  } else if (g === 'aba') {
    // the two A units side by side, the B unit under them
    units = [
      { id: 'a', p: '', role: 'A unit', num: mainNum, numKey: 'itemNum', note: mainNote },
      { id: 'a2', p: 'unit3', role: 'A unit', num: String(d.unit3ItemNum || ''), numKey: 'unit3ItemNum', note: d.unit3Power ? low(d.unit3Power) : 'dummy' },
      { id: 'b', p: 'unit2', role: 'B unit', num: String(d.unit2ItemNum || ''), numKey: 'unit2ItemNum' },
    ];
  } else {
    return null;
  }
  units.forEach(function (u) {
    u.keys = RR_CF_UNIT_BASE.map(function (b) { return u.p ? u.p + b.charAt(0).toUpperCase() + b.slice(1) : b; });
  });
  return units;
}
if (typeof window !== 'undefined') { window._cfUnitBlocks = _cfUnitBlocks; }

function renderWizardStep() {
  // v0.9.1587: after this render settles (every branch of it), fix the ring.
  setTimeout(_wizTabOrder, 0);
  // v0.9.2071 (TRR Pro R5): a list switched off in this collection takes no
  // items — every add door ends here, so this is the one check (collections.js).
  if (wizard && wizard.tab && typeof rrAddAllowed === 'function' && !rrAddAllowed(wizard.tab)) {
    try { _doCloseWizard(); } catch (eOff) {}
    return;
  }
  // v0.9.1033: the step is about to be re-rendered, so hand back any field the
  // full-screen focus panel borrowed before its old home is thrown away.
  try { if (typeof _wizFieldFocusClose === 'function') _wizFieldFocusClose(); } catch (eF) {}
  // Always restore Next button (entryMode step hides it)
  const _nb = document.getElementById('wizard-next-btn');
  if (_nb) _nb.style.display = '';

  const steps = wizard.tab ? getSteps(wizard.tab) : getSteps(null);
  wizard.steps = steps;
  // Guided walkthrough: when the coach is on screen, let it explain this step.
  if (typeof document !== 'undefined' && document.getElementById('wiz-coach') && typeof _coachOnRender === 'function') setTimeout(_coachOnRender, 60);

  // Skip steps based on skipIf — and also auto-skip any drivePhotos step
  // when the user has pressed "Skip All Photos" (sets wizard.data._skipAllPhotos)
  let step = wizard.step;
  while (step < steps.length - 1 && (
    (steps[step].skipIf && steps[step].skipIf(wizard.data)) ||
    (wizard.data._skipAllPhotos && steps[step].type === 'drivePhotos')
  )) {
    step++;
    wizard.step = step;
  }

  const s = steps[step];
  // v0.9.1473: remember the path actually WALKED — by step id, which is
  // stable across step-list rebuilds (identify/manual flows regenerate the
  // list mid-add). wizardBack retraces this instead of index-guessing.
  try {
    var _vsArr = wizard.data._visitedSteps = wizard.data._visitedSteps || [];
    if (s && s.id && _vsArr[_vsArr.length - 1] !== s.id) _vsArr.push(s.id);
  } catch (eVS) {}
  // v0.9.993 (Brad): keep the ITEM TYPE selector in sync on every render.
  try { _syncWizKindBar(s); } catch (eKind) {}
  try { _wizSyncIdPhotoBtn(s); } catch (eIdp) {}   // v0.9.1038
  // Count only visible steps — skip both skipIf and set-mode fast-forwarded steps
  const _setSkipIds = wizard.data._setMode ? new Set(['itemCategory', 'itemNumGrouping', 'itemPicker', 'entryMode']) : null;
  const _isVisible = (st) => {
    if (st.skipIf && st.skipIf(wizard.data)) return false;
    if (_setSkipIds && _setSkipIds.has(st.id)) return false;
    return true;
  };
  const total = steps.filter(_isVisible).length;
  const current = steps.slice(0, step).filter(_isVisible).length + 1;
  // v0.9.1822 (release readiness S8, Brad: yes): the total is a live estimate —
  // Has box? Instruction sheet? Error item? engine + tender… each answer adds a
  // step, so "Step 2 of 8" after "Step 1 of 6" contradicted itself. The label
  // now says only "Step N", and the bar keeps a high-water mark PER STEP for
  // this run, so a grown total can never slide it backwards; Back still moves
  // it back, and the last step is always full.
  const _progAt = wizard.data._progAt = wizard.data._progAt || {};
  const pct = _progAt[step] = Math.max(_progAt[step] || 0, Math.round((current / total) * 100));

  // Declare nextBtn first — used in theme block below
  const nextBtn = document.getElementById('wizard-next-btn');

  // Apply color theme based on tab
  const wizModal = document.querySelector('#wizard-modal .modal');
  if (wizModal) {
    wizModal.classList.remove('wiz-collection','wiz-want','wiz-sold');
    if (wizard.tab === 'collection') wizModal.classList.add('wiz-collection');
    else if (wizard.tab === 'want')   wizModal.classList.add('wiz-want');
    else if (wizard.tab === 'forsale') wizModal.classList.add('wiz-forsale');
    else if (wizard.tab === 'sold')   wizModal.classList.add('wiz-sold');

    // Dynamic width: widen for multi-column conditionDetails, reset otherwise
    const _grp = wizard.data._itemGrouping || '';
    const _isMultiCol = s.type === 'conditionDetails' && ['engine_tender','aa','ab','aba'].includes(_grp);
    if (_wizOneWidth()) {
      // v0.9.1971 (Brad: "the screens really need to be more consistent as you
      // step through them"): on a computer EVERY step is the same box — one
      // width (WIZ_STEP_W), one height — so nothing jumps from step to step.
      // Each step lays itself out to fit that box (see _wizOneWidth's readers).
      wizModal.style.maxWidth = Math.min(window.innerWidth - 32, WIZ_STEP_W) + 'px';
      wizModal.style.height = _wizBoxHeight() + 'px';
    } else if (_isMultiCol) {
      const _numCols = _grp === 'aba' ? 3 : 2;
      const _wideW = Math.min(window.innerWidth - 32, 280 * _numCols + 40);
      wizModal.style.maxWidth = _wideW + 'px';
      wizModal.style.height = _wizBoxHeight() + 'px';
    } else if ((s.type === 'conditionDetails' || s.type === 'variation') && _wizWide()
               // v0.9.1970 (Brad: step 1 and the photo step scrolled on his laptop)
               || ((s.type === 'itemNumGrouping' || s.type === 'drivePhotos') && !window.IS_MOBILE_UA && _wizWide())) {
      // v0.9.1232 (Brad): a SINGLE item got the 520px box while an engine and
      // tender got a wide one — the widening was written for multi-unit adds
      // and single items were never given it. They have the longest stack of
      // fields of anything in the wizard, so they needed it most.
      wizModal.style.maxWidth = Math.min(window.innerWidth - 32, WIZ_WIDE_AT) + 'px';
      wizModal.style.height = _wizBoxHeight() + 'px';
    } else {
      wizModal.style.maxWidth = '520px';
      wizModal.style.height = _wizBoxHeight() + 'px';
    }
  }
  const progBar = document.getElementById('wizard-progress');
  if (progBar) {
    const _ephColors = {catalogs:'#e67e22',paper:'#3498db',mockups:'#9b59b6',other:'#2ecc71'};
    if (wizard.tab === 'collection') progBar.style.background = 'var(--accent)';
    else if (wizard.tab === 'want')  progBar.style.background = '#2980b9';
    else if (wizard.tab === 'forsale') progBar.style.background = '#e67e22';
    else if (wizard.tab === 'sold')  progBar.style.background = '#2ecc71';
    else if (_ephColors[wizard.tab]) progBar.style.background = _ephColors[wizard.tab];
    else                             progBar.style.background = 'var(--accent)';
  }
  if (nextBtn) {
    if (wizard.tab === 'want')       { nextBtn.style.background='#2980b9'; nextBtn.style.borderColor='#2980b9'; nextBtn.style.color='#fff'; }
    else if (wizard.tab === 'forsale') { nextBtn.style.background='#e67e22'; nextBtn.style.borderColor='#e67e22'; nextBtn.style.color='#fff'; }
    else if (wizard.tab === 'sold')  { nextBtn.style.background='#2ecc71'; nextBtn.style.borderColor='#2ecc71'; nextBtn.style.color='#081a0e'; }
    else                             { nextBtn.style.background=''; nextBtn.style.borderColor=''; nextBtn.style.color=''; }
  }

  // v0.9.1143 (Brad): "the top line should remind the user what they are
  // doing. So we need a title." The big title says WHERE you are (Item
  // Number, Condition…); this top line now says WHAT you're doing, in his
  // words — and unlike the step name it stays put through all six steps.
  document.getElementById('wizard-step-label').textContent =
    _wizFlowTitle() + ' · Step ' + current;   // v0.9.1822: no "of N" — see the pct note above
  _wizHeroPhotoSync();   // v0.9.1369 — the header thumbnail, on every step
  try { _wizPicFirstSync(); } catch (ePF) {}   // v0.9.1929 — the side view, on every step
  _renderAddingBanner();
  const _titleText = typeof s.title === 'function' ? s.title(wizard.data) : s.title;
  const _titleEl = document.getElementById('wizard-title');
  if (wizard.data._setMode && wizard.data._setFinalItems) {
    const _idx   = wizard.data._setItemIndex || 0;
    const _total = wizard.data._setFinalItems.length;
    const _cur   = wizard.data.itemNum || wizard.data._setFinalItems[_idx] || '';
    const _master = findMaster(_cur, '', (typeof _wizMasterPrefer === 'function') ? _wizMasterPrefer() : null);   // v0.9.1483: hints
    const _type  = _typeLabel(_master);
    _titleEl.innerHTML =
      `<div style="display:flex;align-items:baseline;flex-wrap:wrap;gap:0.5rem 0.75rem;margin-bottom:0.35rem">` +
        `<span style="font-size:0.68rem;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:var(--t-orange);white-space:nowrap">🎁 Set — Item ${_idx + 1} of ${_total}</span>` +
        `<span style="font-size:0.95rem;font-weight:800;color:var(--text);font-family:var(--font-mono)">${_cur}</span>` +
        (_type ? `<span style="font-size:0.72rem;font-weight:600;color:var(--text-mid);text-transform:uppercase;letter-spacing:0.06em">${_type}</span>` : '') +
        `<span style="font-size:0.88rem;color:var(--text-mid)">— ${_titleText}</span>` +
      `</div>`;
  } else {
    _titleEl.textContent = _titleText;
  }
  document.getElementById('wizard-progress').style.width = pct + '%';
  document.getElementById('wizard-back-btn').style.display = current > 1 ? 'inline-flex' : 'none';
  // Phase 1 streamline: Skip-All-Photos button visible only on drivePhotos steps
  const _skipPhotosBtn = document.getElementById('wizard-skip-photos-btn');
  if (_skipPhotosBtn) _skipPhotosBtn.style.display = (s.type === 'drivePhotos') ? 'inline-flex' : 'none';
  const autoAdvanceTypes = new Set(['choice','choice2','choice3','choiceSearch','pickRow','pickSoldItem','pickForSaleItem']); // 'variation' removed — Next needed when item has no variations
  // New consolidated types always use Next button
  // setMatch and setUnit2Num need Next button (user may interact multiple times)
  if (s.type === 'confirm') {
    nextBtn.textContent = '✓ Save';
    nextBtn.style.display = 'inline-flex';
  } else if (autoAdvanceTypes.has(s.type)) {
    nextBtn.style.display = 'none';
  } else {
    nextBtn.textContent = 'Next →';
    nextBtn.style.display = 'inline-flex';
  }

  const body = document.getElementById('wizard-body');

  if (s.type === 'manualManufacturer') {
    const _cfg = window.MANUAL_MANUFACTURERS || { common: ['Lionel'], all: ['Lionel'] };
    const _common = _cfg.common || [];
    const _all = _cfg.all || [];
    const cur = wizard.data.manualManufacturer || '';
    const _esc = function(v){ return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); };
    // ── v0.9.1448 (Brad, from his phone test): "we need a other and a add
    // manufacturer button." Two additions, one habit:
    //   • an Other / Unknown chip, for the item whose maker you cannot name —
    //     typing was possible before, but nothing SAID unknown was allowed;
    //   • Add & remember — a maker you type once becomes a chip from then on,
    //     saved to the ACCOUNT since 2026-11-28 (makerlist: rrCustomMakers /
    //     rrCustomMakerAdd, config.js — was this device only). A collector of, say,
    //     Dorfan should tap it the second time, not retype it.
    var _customMakers = [];
    try { _customMakers = rrCustomMakers(); } catch (eCM) {}   // makerlist: the account's list (config.js)
    window._wizAddMaker = function () {
      var inp = document.getElementById('manual-mfr-input');
      var name = String((inp && inp.value) || '').trim().slice(0, 40);
      if (!name) { if (typeof showToast === 'function') showToast('Type the maker\u2019s name first', 2500, true); return; }
      try {
        // If this maker is already known under any capitalization, snap to the
        // known spelling so the matching chip lights up as selected instead of
        // a case-variant sitting in the box with nothing highlighted.
        // makerlist (2026-11-28): ONE writer, rrCustomMakerAdd (config.js) —
        // the list is an account setting now, so it follows the member.
        var _had = rrCustomMakers().length;
        name = rrCustomMakerAdd(name, _common.concat(_all)) || name;
        if (rrCustomMakers().length > _had && typeof showToast === 'function') showToast('\u2713 ' + name + ' remembered \u2014 it\u2019s a button from now on', 3200);
        else if (window.rrCustomMakersWasFull && typeof showToast === 'function') showToast(name + ' is used for this item, but your list of remembered makers is full (' + RR_CUSTOM_MAKERS_MAX + ') so it was not added as a button', 5000, true);
      } catch (eSv) {}
      wizard.data.manualManufacturer = name;
      renderWizardStep();
    };
    var _chip = function (m, sel, dashed) {
      return '<button onclick="wizard.data.manualManufacturer=' + JSON.stringify(m).replace(/"/g,'&quot;') + ';renderWizardStep()" style="' +
        'padding:0.6rem 0.8rem;border-radius:9px;border:2px ' + (dashed ? 'dashed' : 'solid') + ' ' + (sel ? 'var(--accent)' : 'var(--border)') + ';' +
        'background:' + (sel ? 'var(--accent)22' : 'var(--surface2)') + ';color:' + (dashed && !sel ? 'var(--text-mid)' : 'var(--text)') + ';cursor:pointer;' +
        'font-family:var(--font-body);font-size:0.9rem;font-weight:600;text-align:left">' + _esc(m) + '</button>';
    };
    body.innerHTML =
      '<div style="font-size:0.78rem;color:var(--text-dim);margin-bottom:0.45rem">Tap a common maker, or search/type any other below.</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:0.4rem">' +
        _common.map(function(m){ return _chip(m, cur === m, false); }).join('') +
        _customMakers.map(function(m){ return _chip(m, cur === m, false); }).join('') +
        _chip('Other / Unknown', cur === 'Other / Unknown', true) +
      '</div>' +
      '<div style="margin-top:0.7rem">' +
        '<label style="font-size:0.82rem;color:var(--text-mid);display:block;margin-bottom:0.3rem">Search all makers or type your own</label>' +
        '<div style="display:flex;gap:0.45rem">' +
          '<input type="text" id="manual-mfr-input" list="manual-mfr-list" autocomplete="off" value="' + _esc(cur) + '" placeholder="Start typing — e.g. Dorfan, Sunset, Menards" oninput="wizard.data.manualManufacturer=this.value.trim()" style="flex:1;min-width:0;padding:0.6rem 0.75rem;border-radius:8px;background:var(--bg);border:1px solid var(--border);color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;box-sizing:border-box">' +
          '<button type="button" onclick="_wizAddMaker()" title="Use this maker and remember it as a button" style="flex-shrink:0;padding:0.6rem 0.8rem;border-radius:8px;border:1.5px solid #2980b9;background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 12%, var(--bg-card));color:var(--t-link);font-family:var(--font-body);font-weight:700;font-size:0.85rem;cursor:pointer;white-space:nowrap">\uFF0B Add &amp; remember</button>' +
        '</div>' +
        '<datalist id="manual-mfr-list">' + _all.map(function(m){ return '<option value="' + _esc(m) + '">'; }).join('') + '</datalist>' +
      '</div>';

  } else if (s.type === 'manualItemType') {
    const _cfg = window.MANUAL_ITEM_TYPES || { common: ['Steam Engine'], all: ['Steam Engine'] };
    const _common = _cfg.common || [];
    const _all = _cfg.all || [];
    const cur = wizard.data.manualItemType || '';
    // v0.9.1434 (Brad): "purge all the little icons" — the type buttons are
    // plain text now. The emoji row went with the rest of the train icons.
    const _esc = function(v){ return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); };
    // 2026-12-04 (bulkedittypes, [stated] Brad 22:09 CT "yes"): every type, under the Dashboard's
    // groups (config.js rrTypeChoiceGroups — the ONE grouping), instead of seven broad buttons.
    const _groups = (typeof rrTypeChoiceGroups === 'function') ? rrTypeChoiceGroups(cur) : [{ group: '', types: _common }];
    const _typeBtn = function(t){
      var sel = (cur === t);
      return '<button data-rr-type="' + _esc(t) + '" onclick="wizard.data.manualItemType=' + JSON.stringify(t).replace(/"/g,'&quot;') + ';renderWizardStep()" style="' +
        'display:flex;align-items:center;gap:0.5rem;padding:0.5rem 0.65rem;border-radius:8px;border:2px solid ' + (sel ? 'var(--accent)' : 'var(--border)') + ';' +
        'background:' + (sel ? 'var(--accent)22' : 'var(--surface2)') + ';color:var(--text);cursor:pointer;' +
        'font-family:var(--font-body);font-size:0.84rem;font-weight:600;text-align:left">' +
        _esc(t) + '</button>';
    };
    body.innerHTML =
      '<div style="font-size:0.78rem;color:var(--text-dim);margin-bottom:0.45rem">Tap the type, or search/type any other below.</div>' +
      _groups.map(function(g){
        return (g.group ? '<div data-rr-type-group="' + _esc(g.group) + '" style="font-size:0.7rem;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--text-dim);margin:0.55rem 0 0.3rem">' + _esc(g.group) + '</div>' : '') +
          '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(8.5rem,1fr));gap:0.4rem">' + g.types.map(_typeBtn).join('') + '</div>';
      }).join('') +
      '<div style="margin-top:0.7rem">' +
        '<label style="font-size:0.82rem;color:var(--text-mid);display:block;margin-bottom:0.3rem">Search all types or type your own</label>' +
        '<input type="text" id="manual-type-input" list="manual-type-list" autocomplete="off" value="' + _esc(cur) + '" placeholder="Start typing — e.g. Hopper, Crane, Stock Car" oninput="wizard.data.manualItemType=this.value.trim()" style="width:100%;padding:0.55rem 0.7rem;border-radius:8px;background:var(--bg);border:1px solid var(--border);color:var(--text);font-family:var(--font-body);font-size:0.85rem;outline:none;box-sizing:border-box">' +
        '<datalist id="manual-type-list">' + _all.map(function(t){ return '<option value="' + _esc(t) + '">'; }).join('') + '</datalist>' +
      '</div>';

  } else if (s.type === 'manualDescribe') {
    const d = wizard.data;
    const _esc = function(v){ return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); };
    const _inStyle = 'width:100%;padding:0.55rem 0.7rem;border-radius:8px;background:var(--bg);border:1px solid var(--border);color:var(--text);font-family:var(--font-body);font-size:0.9rem;box-sizing:border-box;outline:none';
    const _lblStyle = 'font-size:0.82rem;color:var(--text-mid);display:block;margin-bottom:0.25rem';
    // 2026-11-29 (roadnames, customer Paul Harris): the Road Name box suggests as
    // you type — his own road names first, then his maker's catalog spellings —
    // from THE list (app.js rrRoadNameChoices; Update Info's Road Name asks it too).
    // Still free text: a new road name is saved as typed and offered next time.
    const _roadDl = (typeof rrDatalistFor === 'function' && typeof rrRoadNameChoices === 'function')
      ? rrDatalistFor('manual-road-list', rrRoadNameChoices(d.manualManufacturer || '', [d.manualRoadName]))
      : { attr: '', html: '' };
    // 2026-11-29 (roadnames — Duplicate): the line that says where the filled-in values came from
    const _dupFrom = (d._dupFromNum && typeof RR_DUPLICATE !== 'undefined')
      ? '<div id="manual-dup-from" style="font-size:0.8rem;color:var(--t-accent);font-weight:600">' + _esc(RR_DUPLICATE.from.replace('{num}', d._dupFromNum)) + '</div>' : '';
    body.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:0.7rem;padding-top:0.25rem">' +
        _dupFrom +
        '<div><label style="' + _lblStyle + '">Road name (optional)</label>' +
          '<input type="text" id="manual-roadname" autocomplete="off"' + _roadDl.attr + ' value="' + _esc(d.manualRoadName) + '" placeholder="e.g. B&amp;O / Baltimore and Ohio" oninput="wizard.data.manualRoadName=this.value;_wizOwnedRefresh()" style="' + _inStyle + '">' + _roadDl.html + '</div>' +
        '<div><label style="' + _lblStyle + '">Road number / cab # (optional)</label>' +
          '<input type="text" id="manual-roadnum" value="' + _esc(d.manualRoadNumber) + '" placeholder="e.g. 606" oninput="wizard.data.manualRoadNumber=this.value;_wizOwnedRefresh()" style="' + _inStyle + '"></div>' +
          '<div><label style="font-size:0.82rem;color:var(--text-mid);display:block;margin:0.55rem 0 0.25rem">Scale / Gauge</label>' +
          '<select id="manual-gauge" onchange="wizard.data.manualGauge=this.value" style="' + _inStyle + '">' +
            [''].concat(RR_MANUAL_GAUGES).map(function(g){ return '<option value="' + g + '"' + ((d.manualGauge||'') === g ? ' selected' : '') + '>' + (g || '— not sure —') + '</option>'; }).join('') +   // v0.9.2034: ONE list (config.js) — Melissa's missing N
          '</select></div>' +
        '<div><label style="' + _lblStyle + '">Description (optional)</label>' +
          '<textarea id="manual-desc" rows="2" placeholder="e.g. black USRA switcher, illuminated cab" oninput="wizard.data.manualDesc=this.value" style="' + _inStyle + ';resize:vertical">' + rrEsc(d.manualDesc) + '</textarea></div>' +
        '<div><label style="' + _lblStyle + '">Give it your own name (optional)</label>' +
          '<input type="text" id="manual-customname" value="' + _esc(d.manualCustomName) + '" placeholder="Leave blank to auto-name it" oninput="wizard.data.manualCustomName=this.value" style="' + _inStyle + '"></div>' +
        '<div style="font-size:0.72rem;color:var(--text-dim);font-style:italic">Leave the name blank and we will build one from the maker, road, type and number.</div>' +
      '</div>';
    // Duplicate: the Road Number is the one thing that is different — the cursor starts there (once)
    if (d._dupFromNum && !d._dupFocused) {
      d._dupFocused = true;
      setTimeout(function () { var _rn = document.getElementById('manual-roadnum'); if (_rn) try { _rn.focus(); } catch (eF) {} }, 40);
    }

  } else if (s.type === 'manualPurchaseValue') {
    const d = wizard.data;
    body.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:0.75rem;padding-top:0.25rem">' +
        // v0.9.968 (Brad): Est. Worth is the first/top question, matching the
        // other Add steps, then Date Purchased and Price Paid below it.
        '<div>' +
          '<label style="font-size:0.82rem;color:var(--text-mid);display:block;margin-bottom:0.25rem">Est. Worth <a href="javascript:_wizEbaySold()" style="float:right;color:var(--t-link);font-weight:700;text-decoration:none;font-size:0.78rem;margin-left:0.65rem">eBay Sold Listings</a><a href="javascript:_wizResearchPrice()" style="float:right;color:var(--t-green);font-weight:700;text-decoration:none;font-size:0.78rem">\uD83D\uDD0D Research</a></label>' +
          '<input type="number" step="0.01" value="' + (d.userEstWorth || '') + '"' +
            ' oninput="wizard.data.userEstWorth=this.value" placeholder="$0.00"' +
            ' style="width:100%;padding:0.55rem 0.7rem;border-radius:8px;background:var(--bg);border:1px solid var(--border);color:var(--text);font-family:var(--font-mono);font-size:0.88rem;box-sizing:border-box">' +
        '</div>' +
        '<div>' +
          '<label style="font-size:0.82rem;color:var(--text-mid);display:block;margin-bottom:0.25rem">Date Purchased</label>' +
          '<div style="position:relative;display:flex;align-items:center">' +
          '<input type="date" id="manual-date" value="' + (d.datePurchased || '') + '"' +
            ' onchange="wizard.data.datePurchased=this.value"' +
            ' style="width:100%;padding:0.55rem 2.5rem 0.55rem 0.7rem;border-radius:8px;background:var(--bg);border:1px solid var(--border);color:var(--text);font-family:var(--font-body);font-size:0.88rem;box-sizing:border-box;color-scheme:dark">' +
          '<button aria-label="Open calendar" type="button" onclick="event.preventDefault();event.stopPropagation();rrOpenDatePicker(&quot;manual-date&quot;);" style="position:absolute;right:0.4rem;cursor:pointer;font-size:1rem;color:var(--accent2);background:none;border:none;padding:0.3rem;line-height:1;touch-action:manipulation">\uD83D\uDCC5</button>' +
          '</div>' +
        '</div>' +
        '<div>' +
          '<label style="font-size:0.82rem;color:var(--text-mid);display:block;margin-bottom:0.25rem">Price Paid</label>' +
          '<input type="number" step="0.01" value="' + (d.priceItem || '') + '"' +
            ' oninput="wizard.data.priceItem=this.value" placeholder="$0.00"' +
            ' style="width:100%;padding:0.55rem 0.7rem;border-radius:8px;background:var(--bg);border:1px solid var(--border);color:var(--text);font-family:var(--font-mono);font-size:0.88rem;box-sizing:border-box">' +
        '</div>' +
        // 2026-11-13 (boughtfrom): the same Bought From box the catalog step
        // has — it was missing here (a collector entering N scale by hand).
        window.rrBoughtFromStepHtml(d, 'manual') +
        ((typeof _prefLocEnabled !== 'undefined' && _prefLocEnabled) ?
        '<div>' +
          '<label style="font-size:0.82rem;color:var(--text-mid);display:block;margin-bottom:0.25rem">Storage Location</label>' +
          // v0.9.1531b (Brad): the places he set up in Preferences were never
          // offered here — this box was plain free text, so the saved list did
          // nothing at the one moment it was meant to help. A datalist keeps
          // typing free and adds his own places as suggestions.
          (function () {
            var _dl = (typeof rrDatalistFor === 'function' && typeof rrSavedLocations === 'function')
              ? rrDatalistFor('wiz-loc-list', rrSavedLocations().map(function (l) { return l.name; }))
              : { attr: '', html: '' };
            return '<input type="text" value="' + (d.location || '').replace(/"/g, '&quot;') + '"' +
              ' oninput="wizard.data.location=this.value;_wizRefreshLocDetails&&_wizRefreshLocDetails(this.value)"' +
              ' placeholder="e.g. Room 107, Storage Unit 206"' + _dl.attr +
              ' style="width:100%;padding:0.55rem 0.7rem;border-radius:8px;background:var(--bg);border:1px solid var(--border);color:var(--text);font-family:var(--font-body);font-size:0.88rem;box-sizing:border-box">' + _dl.html;
          })() +
          // 2026-12-08 (locationdefault): "Don't ask me this" — one tap turns it off
          ((typeof rrLocOffLinkHtml === 'function') ? rrLocOffLinkHtml() : '') +
        '</div>' : '') +
        // v0.9.1514 parity, via the v1588 SHARED renderer (also serves the
        // catalog Purchase & Value step — one source of truth).
        _wizUserFieldsHtml(d) +
        // 2026-10-31: the "＋ Add command ID" button — every Modern item (command-ids.js)
        ((typeof rrCmdIdWizHtml === 'function') ? rrCmdIdWizHtml(d) : '') +
      '</div>';

  } else if (s.type === 'choice') {
    // First step - choose tab
    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:0.75rem;padding-top:0.5rem">
        ${[['collection','✓ My Collection','Add a train you own','var(--green)'],
           ['sold','$ Sold','Record a sold item','#9b59b6'],
           ['want','★ Want List','Add to your wish list','var(--accent2)'],
           ['catalogs','📒 Catalogs','Catalogs & publications','#e67e22'],
           ['paper','📄 Paper Items','Ads, flyers, box inserts, articles','#3498db'],
           ['mockups','🔩 Mock-Ups','Pre-production prototypes','#9b59b6'],
           ['other','📦 Other Items','Accessories, displays & more','#2ecc71'],
          ].map(([val,label,desc,color]) => `
          <button onclick="wizardChooseTab('${val}')" style="
            display:flex;align-items:center;gap:1rem;padding:1rem 1.25rem;
            border-radius:10px;border:2px solid ${wizard.tab===val ? color : 'var(--border)'};
            background:${wizard.tab===val ? color+'22' : 'var(--surface2)'};
            color:var(--text);cursor:pointer;text-align:left;font-family:var(--font-body);
            transition:all 0.15s;width:100%
          ">
            <div style="font-size:1.5rem;width:36px;text-align:center">${label.split(' ')[0]}</div>
            <div>
              <div style="font-weight:600;font-size:0.95rem">${label.split(' ').slice(1).join(' ')}</div>
              <div style="font-size:0.82rem;color:var(--text-mid);margin-top:0.15rem">${desc}</div>
            </div>
          </button>`).join('')}

      </div>`;

  } else if (s.type === 'variation') {
    // Look up all variations for the entered item number, SCOPED to the
    // itemType (and roadName) the user picked on the search step.
    // Without this scope, item 773 mixes Accessory's fish-plate-set
    // variations into a list meant to show Steam Engine tender pairings.
    const itemNum = wizard.data.itemNum || '';
    const _varType = (wizard.matchedItem && wizard.matchedItem.itemType)
      || wizard.data._suggestedItemType
      || '';
    const _varRoad = (wizard.matchedItem && wizard.matchedItem.roadName)
      || wizard.data._suggestedRoadName
      || '';
    // v0.9.1463: row scan moved into _wizVariationRows — ONE filter shared
    // with the three skipIf checks in wizard-steps.js, now also scoped by
    // PERIOD (prewar 238 and postwar 238 no longer pool their variations).
    // _varType stays: the variation-picker helper below still reads it.
    const _allVars = (typeof _wizVariationRows === 'function')
      ? _wizVariationRows(itemNum)
      : [];
    // Deduplicate by variation number (safety net against doubled data)
    const _seenVars = new Set();
    const variations = _allVars.filter(v => {
      if (_seenVars.has(v.variation)) return false;
      _seenVars.add(v.variation);
      return true;
    });
    // 2026-12-10 (kwnumbers): a KW number typed in the Add search ("425 KW4",
    // Show KW numbers on) picks that variation's card the first time the step
    // is drawn for that number — only when exactly one card carries it and
    // nothing is picked yet. The person still presses Next (or picks another).
    if (!wizard.data.variation && wizard.data._typedKw && wizard.data._typedKwFor !== itemNum
        && typeof rrKwTag === 'function') {
      wizard.data._typedKwFor = itemNum;   // once per number: going back to "not sure" stays not sure
      const _kwHits = variations.filter((v) => (typeof rrKwOf === 'function' ? rrKwOf(v) : rrKwTag(v)) === wizard.data._typedKw);   // kwbook: a book-only card's variation IS its KW
      if (_kwHits.length === 1 && _kwHits[0].variation) {
        wizard.data.variation = _kwHits[0].variation;
        if (wizard.matchedItem && typeof rrRowForVariation === 'function') {
          wizard.matchedItem = rrRowForVariation(wizard.matchedItem, itemNum || wizard.matchedItem.itemNum, _kwHits[0].variation, true);
        }
      }
    }
    const val = wizard.data.variation || '';
    if (variations.length === 0) {
      // No variations in master - fall back to text input
      body.innerHTML = `
        <div style="padding-top:0.75rem">
          <input type="text" id="wiz-input" value="${val}" placeholder="Leave blank if no variation"
            style="width:100%;background:var(--bg);border:1px solid var(--border);border-radius:8px;
            padding:0.75rem 1rem;color:var(--text);font-family:var(--font-body);font-size:1rem;outline:none"
            oninput="wizard.data.variation=this.value"
            onkeydown="if(event.key==='Enter')wizardNext()">
          ${s.note && s.note(wizard.data) ? `<div style="font-size:0.8rem;color:var(--accent2);margin-top:0.6rem;padding:0.5rem 0.75rem;background:rgba(201,146,42,0.1);border-radius:6px">${s.note(wizard.data)}</div>` : ''}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:0.5rem">Optional — press Next to skip</div>
        ${(() => {
          const singleItem = _wizAddRow();   // 2026-11-01: the add's one row — no second lookup
          // v0.9.1873: a cancelled item says so here too (before the reference link)
          const _siStatus = (singleItem && typeof rrCatalogStatusChip === 'function') ? rrCatalogStatusChip(singleItem, { block: true }) : '';
          if (!singleItem || !singleItem.refLink) return _siStatus;
          // Verbose label (e.g. "View on Atlas ↗") resolves per URL from
          // item-search-filters-config.js — previously hardcoded to COTT.
          const _label = (typeof window.resolveRefLabel === 'function')
            ? window.resolveRefLabel(singleItem.refLink, { verbose: true })
            : 'View reference \u2197';
          return _siStatus + '<a href="' + ((typeof window.cottAnchorUrl==='function') ? window.cottAnchorUrl(singleItem.refLink, itemNum, window.cottRowWords ? window.cottRowWords(singleItem) : '', singleItem.variation || '') : singleItem.refLink) + '" target="_blank" rel="noopener" onmousedown="event.preventDefault()" style="display:inline-flex;align-items:center;gap:0.4rem;margin-top:0.75rem;font-size:0.82rem;color:var(--accent2);text-decoration:none;padding:0.4rem 0.75rem;border:1px solid rgba(201,146,42,0.3);border-radius:6px;background:var(--bg-card);background:color-mix(in srgb, rgb(201,146,42) 8%, var(--bg-card));min-height:34px;box-sizing:border-box">' + _label + '</a>';
        })()}

        </div>`;
      if (!window.IS_MOBILE_UA) setTimeout(() => { const i = document.getElementById('wiz-input'); if(i) i.focus(); }, 50);
    } else {
      // Show variation cards with COTT link per variation.
      // #1: highlight how each variation differs from the first one.
      const _vEsc = (x) => String(x == null ? '' : x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      const _vBaseNum = variations.length ? variations[0].variation : null;
    // v0.9.1734 — when the variations of one number span SEVERAL ROADS, say so
    // on each card. 6050 is five Libby's, three Lionel Savings Bank and one
    // Swift; without this the list is nine blocks of shell-and-lettering prose
    // with nothing to tell Brad which one is the car in his hand. The road name
    // is the only thing that does. Shown only when it distinguishes — a normal
    // single-road number looks exactly as it did.
    const _vRoads = new Set(variations.map((v) => String(v.roadName || '').trim()).filter(Boolean));
    const _vMultiRoad = _vRoads.size > 1;
      const _vBaseSet = new Set();
      if (variations.length) { String(variations[0].varDesc || variations[0].description || '').toLowerCase().split(/\s+/).forEach((w) => { const c = w.replace(/[^a-z0-9]/g,''); if (c) _vBaseSet.add(c); }); }
      const _vHl = (desc) => String(desc || '').split(/(\s+)/).map((tok) => { if (/^\s+$/.test(tok)) return tok; const c = tok.toLowerCase().replace(/[^a-z0-9]/g,''); const e = _vEsc(tok); return (c && !_vBaseSet.has(c)) ? '<span style="color:var(--t-accent);font-weight:700;background:rgba(232,64,28,0.14);border-radius:3px;padding:0 2px">' + e + '</span>' : e; }).join('');
      // v0.9.1233 (Brad): the description, laid out in the sections the
      // reference book wrote it in. One column as before on a narrow screen;
      // side by side when the modal has the room. The preamble (the lines
      // before the first heading) always spans the full width — it is what
      // identifies the variation, not part of either list.
      const _vSecHtml = (sc, hl) => {
        const txt = sc.lines.join('\n').replace(/^\n+|\n+$/g, '');
        return '<div class="var-sec' + (sc.head ? '' : ' var-lead') + '">'
          + (sc.head ? '<div class="var-sec-h">' + _vEsc(sc.head) + '</div>' : '')
          + '<div class="var-sec-b">' + (hl ? _vHl(txt) : _vEsc(txt)) + '</div>'
          + '</div>';
      };
      const _v2up = _wizWide();
      const _vDescHtml = (v) => {
        const raw = v.varDesc || v.description || 'No description available';
        const hl = !!(v.variation && v.variation !== _vBaseNum);
        const secs = (typeof _wizVarSections === 'function') ? _wizVarSections(raw) : [];
        // Only worth splitting when the book actually gave it headings.
        const headed = secs.filter(sc => sc.head).length;
        if (!_v2up || headed < 2) {
          return '<span class="var-desc-plain">' + (hl ? _vHl(raw) : _vEsc(raw)) + '</span>';
        }
        return '<div class="var-desc">' + secs.map(sc => _vSecHtml(sc, hl)).join('') + '</div>';
      };

      let _vpCanHelp=false;
      try { window._vpRows = variations; window._vpItemNum = itemNum; window._vpItemType = _varType || (variations[0]&&variations[0].itemType) || ''; _vpCanHelp = (typeof _vpGenerate==='function') && _vpGenerate(variations).length>0; } catch(e){}
      body.innerHTML = `
        <div style="padding-top:0.5rem">
          ${variations.length > 1 ? '<div style="font-size:0.74rem;color:var(--text-dim);margin-bottom:0.5rem;padding:0 0.1rem">Highlighted words show how each variation differs from the <strong>first</strong> one.</div>' : ''}
          <div id="wiz-var-shortcuts" style="display:flex;gap:0.5rem;margin-bottom:0.5rem">
            ${_vpCanHelp ? `<button type="button" id="wiz-var-help" onclick="openVariationPicker()" style="flex:1;min-width:0;padding:0.45rem 0.6rem;border-radius:9px;border:2px solid var(--accent);background:var(--bg-card);background:color-mix(in srgb, rgb(232,64,28) 10%, var(--bg-card));color:var(--text);font-family:var(--font-body);font-size:0.8rem;font-weight:600;line-height:1.15;cursor:pointer">Help me pick my variation</button>` : ''}
            <button type="button" id="wiz-var-nospec" onclick="wizardChooseVariation('')" style="flex:1;min-width:0;padding:0.45rem 0.6rem;border-radius:9px;border:2px solid ${val==='' ? 'var(--accent)' : 'var(--border)'};background:${val==='' ? 'rgba(232,64,28,0.12)' : 'var(--surface2)'};color:var(--text);font-family:var(--font-body);font-size:0.8rem;line-height:1.15;cursor:pointer">No specific variation / not sure</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:0.5rem" id="var-cards">
            ${variations.map(v => {
              const isSelected = val===v.variation;
              // Short label resolves per URL (Atlas ↗ / COTT ↗ / View ↗) —
              // previously hardcoded to "COTT ↗" for every row including
              // Atlas items. See item-search-filters-config.js.
              const _refShort = v.refLink
                ? ((typeof window.resolveRefLabel === 'function')
                    ? window.resolveRefLabel(v.refLink)
                    : 'View \u2197')
                : '';
              // v0.9.1189 (Brad: "the view button doesn't work here, it
              // advances to the next page"). This link used to live INSIDE the
              // card's <button> — interactive content nested in interactive
              // content, which the HTML spec disallows and every engine
              // resolves its own way. On Brad's Chrome the button claimed the
              // whole card's hit area, so a click on View never reached the
              // anchor: the stopPropagation guard never ran, nothing opened,
              // and the card did what a card does — picked the variation and
              // auto-advanced. Both halves of his report, one cause.
              //
              // Diagnosis note for whoever is here next: a PROGRAMMATIC
              // a.click() cannot see this bug. It dispatches straight at the
              // anchor and skips hit-testing — the very step that was failing.
              // It "passed" in two browsers while the real thing was broken.
              // Test this by COORDINATE (see §157).
              //
              // The card is a <div role="button"> now, so the anchor is a
              // normal, hit-testable link. Keyboard parity is explicit:
              // tabindex + Enter/Space, which <button> gave for free.
              //
              // v0.9.1335 — THE SAME BUTTON, A THIRD WAY (Brad's 3472, the
              // inbox ADD flow). Event log from the live app: mousedown hits
              // the anchor → the anchor takes FOCUS → Chrome scrolls
              // #wizard-body 79px to "reveal" the focused link (the inbox
              // flow's banner + photo panel create the geometry that
              // triggers it) → mouseup lands on the description that slid
              // under the cursor → the click retargets to the CARD → picks
              // the variation and auto-advances. stopPropagation never runs
              // because the click never belongs to the anchor. The guard is
              // onmousedown=preventDefault: no focus on press, no scroll
              // nudge, the click completes ON the link. Tab-key focus is
              // untouched. Do NOT remove either handler; they stop
              // DIFFERENT failure modes of the same button.
              const cottLink = v.refLink ? `<a href="${(typeof window.cottAnchorUrl==='function') ? window.cottAnchorUrl(v.refLink, itemNum, window.cottRowWords ? window.cottRowWords(v) : '', v.variation || '') : v.refLink}" target="_blank" rel="noopener" onclick="event.stopPropagation()" onmousedown="event.preventDefault()" style="display:inline-flex;align-items:center;gap:0.3rem;font-size:0.78rem;color:var(--accent2);text-decoration:none;padding:0.42rem 0.7rem;border:1px solid rgba(201,146,42,0.45);border-radius:6px;background:var(--bg-card);background:color-mix(in srgb, rgb(201,146,42) 12%, var(--bg-card));flex-shrink:0;white-space:nowrap;font-weight:600;position:relative;z-index:1;min-height:34px;box-sizing:border-box">${_refShort}</a>` : '';
              return `
              <div role="button" tabindex="0" onclick="wizardChooseVariation('${v.variation}')"
                onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();wizardChooseVariation('${v.variation}')}" style="
                display:flex;flex-direction:column;gap:0.4rem;padding:0.85rem 1rem;
                border-radius:10px;text-align:left;width:100%;cursor:pointer;
                font-family:var(--font-body);transition:all 0.15s;box-sizing:border-box;
                border:2px solid ${isSelected ? 'var(--accent)' : 'var(--border)'};
                background:${isSelected ? 'rgba(232,64,28,0.12)' : 'var(--surface2)'};
                color:var(--text);
              ">
                <div style="display:flex;align-items:center;gap:0.6rem;width:100%">
                  <span style="
                    font-family:var(--font-mono);font-size:1rem;font-weight:600;
                    color:${isSelected ? 'var(--t-accent)' : 'var(--accent2)'};
                    min-width:2rem;
                  ">${v.variation || '—'}</span>
                  ${(typeof rrKwChipHtml === 'function') ? rrKwChipHtml(rrKwTag(v)) : ''}
                  ${_vMultiRoad && String(v.roadName || '').trim() ? '<span style="font-size:0.74rem;font-weight:700;color:var(--text);background:var(--surface2);border:1px solid var(--border);border-radius:4px;padding:0.05rem 0.4rem;flex-shrink:0;max-width:14rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + _vEsc(String(v.roadName).trim()) + '</span>' : ''}
                  ${v.cottCode ? '<span title="COTT photo code" style="font-family:var(--font-mono);font-size:0.68rem;color:var(--text-dim);border:1px solid var(--border);border-radius:4px;padding:0.05rem 0.35rem;flex-shrink:0">' + _vEsc(v.cottCode) + '</span>' : ''}
                  <span style="flex:1;min-width:0"></span>
                  ${cottLink}
                </div>
                ${(typeof rrCatalogStatusChip === 'function') ? rrCatalogStatusChip(v, { block: true }) : ''}
                ${_vDescHtml(v)}
              </div>`;
            }).join('')}
          </div>
          <div style="font-size:0.75rem;color:var(--text-dim);margin-top:0.5rem">Selecting a variation will auto-advance</div>
          ${_wizKinNoteHtml(wizard.data.itemNum)}
        </div>`;
    }

    // v0.9.907 (Brad, item [1a]): preview the photo you're adding at the top
    // (right side on a wide desktop), tap to zoom.
    try { if (window._wizVarInsertPhoto) window._wizVarInsertPhoto(body); } catch (e) { console.warn('[variation photo]', e); }

  } else if (s.type === 'text') {
    let val = wizard.data[s.id] || '';
    // Bug 3 (Session 154): when Identify-by-Photo routed user to Manual Entry
    // and hedged the SKU (or the user picked Manual after extract), pre-fill
    // manualItemNum from the extracted SKU on the meta blob — user
    // shouldn't have to retype what we already parsed.
    if (s.id === 'manualItemNum' && !val && wizard.data._identifyMeta && wizard.data._identifyMeta.itemNum) {
      val = String(wizard.data._identifyMeta.itemNum);
      wizard.data.manualItemNum = val;
    }
    const showBoxOnly = s.id === 'itemNum' && wizard.tab === 'collection';
    const boxOnlyChecked = wizard.data.boxOnly || false;
    const _showCollPicker = s.id === 'itemNum' && (wizard.tab === 'forsale' || wizard.tab === 'sold');
    // 2026-11-08 setlayout (T-2026-11-04-03 / -05): the box is 100% wide PLUS its
    // padding unless it counts the padding in (the app has no global
    // box-sizing — app.css top note) — so the set-number box ran 34px past the
    // phone's edge and gave the computer a sideways scrollbar. Same for the
    // notes box below. tests/setlayout_tests.js measures both.
    body.innerHTML = `
      <div style="padding-top:0.75rem">
        <input type="text" id="wiz-input" value="${val}" placeholder="${_wizPlaceholder(s)}"
          style="width:100%;box-sizing:border-box;background:var(--bg);border:1px solid var(--border);border-radius:8px;
          padding:0.75rem 1rem;color:var(--text);font-family:var(--font-body);font-size:1rem;outline:none"
          autocomplete="off"
          oninput="wizard.data['${s.id}']=this.value; if(this.id==='wiz-input' && wizard.steps[wizard.step].id==='itemNum') { debouncedItemSuggestions(this.value); _wizOwnedRefresh(); } if(this.id==='wiz-input' && wizard.steps[wizard.step].id==='manualItemNum') _wizOwnedRefresh(); if(this.id==='wiz-input' && wizard.steps[wizard.step].id==='set_num') updateSetSuggestions(this.value); if(this.id==='wiz-input' && wizard.steps[wizard.step].id==='eph_itemNumRef') updateMockupRefSuggestions(this.value); ${_showCollPicker ? '_filterCollPicker(this.value)' : ''}"
          onkeydown="handleSuggestionKey(event)">
        <div id="wiz-suggestions" style="display:none;flex-direction:column;gap:1px;margin-top:4px;max-height:340px;overflow-y:auto;overflow-x:hidden;box-sizing:border-box;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:4px;-webkit-overflow-scrolling:touch"></div>
        ${s.optional ? '<div style="font-size:0.75rem;color:var(--text-dim);margin-top:0.5rem">Optional — press Next to skip</div>' : ''}
        <div id="wiz-match" style="margin-top:0.75rem"></div>
        ${s.id === 'itemNum' && wizard.tab !== 'sold' && !window.IS_MOBILE_UA ? `
        <button onclick="_wizScanBarcode()" style="
          width:100%;margin-top:0.6rem;padding:0.65rem 1rem;
          border-radius:8px;border:1.5px dashed #2980b9;
          background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 8%, var(--bg-card));color:var(--t-link);
          font-family:var(--font-head);font-size:0.78rem;font-weight:600;
          letter-spacing:0.08em;text-transform:uppercase;cursor:pointer;
          display:flex;align-items:center;justify-content:center;gap:0.5rem;
          transition:all 0.15s
        ">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 0 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
          Don't know the number? Photo ID
        </button>` : ''}
        ${showBoxOnly ? `
        <label onclick="toggleBoxOnly()"${typeof rrTermAttrs === 'function' ? rrTermAttrs('boxOnly') : ''} style="
          display:flex;align-items:center;gap:0.75rem;padding:0.85rem 1rem;margin-top:0.75rem;
          border-radius:10px;border:2px solid ${boxOnlyChecked ? 'var(--accent2)' : 'var(--border)'};
          background:${boxOnlyChecked ? 'rgba(201,146,42,0.1)' : 'var(--surface2)'};
          cursor:pointer;transition:all 0.15s;
        ">
          <div style="
            width:20px;height:20px;border-radius:5px;flex-shrink:0;
            border:2px solid ${boxOnlyChecked ? 'var(--accent2)' : 'var(--border)'};
            background:${boxOnlyChecked ? 'var(--accent2)' : 'transparent'};
            display:flex;align-items:center;justify-content:center;
            font-size:0.75rem;color:white;font-weight:700;transition:all 0.15s;
          ">${boxOnlyChecked ? '✓' : ''}</div>
          <div>
            <div style="font-weight:600;font-size:0.9rem;color:var(--text)">Adding box info only</div>
            <div style="font-size:0.8rem;color:var(--text-dim);margin-top:0.1rem">I bought a separate box for this item</div>
          </div>
        </label>` : ''}
        ${_showCollPicker ? `
        <div style="margin-top:0.85rem">
          <div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);font-weight:600;margin-bottom:0.4rem">${wizard.tab === 'sold' ? 'What did you sell?' : 'Or pick from your collection'}</div>
          ${wizard.tab === 'sold' ? (function () {
            const _src = wizard.data._soldPickSrc || (Object.keys(state.forSaleData || {}).length ? 'fs' : 'coll');
            const _chip = (id, lbl, on) => '<button type="button" onclick="_soldPickSrcSet(\'' + id + '\')" style="flex:1;padding:0.5rem;border-radius:8px;font-weight:700;font-size:0.8rem;cursor:pointer;font-family:var(--font-body);border:1.5px solid ' + (on ? '#2ecc71;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 15%, var(--bg-card));color:var(--t-green)' : 'var(--border);background:var(--surface2);color:var(--text-mid)') + '">' + lbl + '</button>';
            return '<div style="display:flex;gap:0.4rem;margin-bottom:0.45rem">' + _chip('fs', '\uD83C\uDFF7 From For Sale List', _src === 'fs') + _chip('coll', '\uD83D\uDCE6 From My Collection', _src === 'coll') + '</div>';
          })() : ''}
          ${typeof _wpSellFilterRow === 'function' ? _wpSellFilterRow() : ''}
          <div id="wiz-coll-picker" style="max-height:340px;overflow-y:auto;border:1px solid var(--border);border-radius:10px;background:var(--surface);-webkit-overflow-scrolling:touch"></div>
        </div>` : ''}
      </div>`;
    setTimeout(() => {
      const inp = document.getElementById('wiz-input');
      // Session 115: on the want-tab itemNum step, insert the Type +
      // Road filter bar above the input so users can narrow the
      // suggestion list the same way the collection tab already does.
      // Safe no-op on other tabs (helper returns null).
      if (s.id === 'itemNum' && (wizard.tab === 'want' || wizard.tab === 'collection') && inp && inp.parentElement) {
        try {
          var _filters = _buildItemSearchFiltersDOM();
          if (_filters) {
            // Parent is the <div style="flex:1">; insert filter bar
            // above the input so it reads top-to-bottom naturally.
            inp.parentElement.insertBefore(_filters, inp);
            _wireItemSearchFilters();
          }
        } catch(e) { console.warn('[want filters]', e); }
      }
      if (inp) {
        // v0.9.667 (Brad): on phones the auto-focused keyboard buried the
        // "Identify by Photo" button — only auto-focus on non-touch devices.
        if (!window.IS_MOBILE_UA) inp.focus();
        if (s.id === 'itemNum') {
          inp.addEventListener('input', debounceItemLookup);
          if (inp.value) updateItemSuggestions(inp.value);
          // v0.9.1033 (Brad): on phones this field hands the whole screen over
          // while you type, so the keyboard can't bury it. Not on the For Sale
          // / Sold tabs — those steps show a collection picker below the field
          // that would be left behind.
          if (window.IS_MOBILE_UA && !_showCollPicker) {
            inp.addEventListener('focus', function () {
              if (_wizFocusBusy) return;
              _wizFieldFocusOpen(inp);
            });
          }
        }
      }
      if (_showCollPicker) _filterCollPicker('');
    }, 50);


  } else if (s.type === 'ownSetInfo') {
    // ── OWN SET INFO — name / number / year / maker ──────────────────────────────
    body.innerHTML = '';
    const _od = wizard.data;
    // 2026-11-03: each box keeps what is typed in wizard.data as it is typed —
    // tapping a maker redraws this screen, and a name typed first was wiped.
    const _ownKey = { 'own-set-name': '_ownSetName', 'own-set-num': '_ownSetNum', 'own-set-year': '_ownSetYear' };
    function _ownField(id, lbl, ph, val) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'margin-bottom:0.75rem';
      const l = document.createElement('label');
      l.style.cssText = 'display:block;font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.3rem;font-weight:600';
      l.textContent = lbl;
      const inp = document.createElement('input');
      inp.type = 'text'; inp.id = id; inp.placeholder = ph; inp.value = val || '';
      inp.oninput = function () { if (_ownKey[id]) wizard.data[_ownKey[id]] = inp.value; };
      inp.style.cssText = 'width:100%;padding:0.65rem 0.9rem;border-radius:9px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.92rem;box-sizing:border-box';
      wrap.appendChild(l); wrap.appendChild(inp);
      return wrap;
    }
    body.appendChild(_ownField('own-set-name', 'Set Name *',              'e.g. Polar Express Freight Set', _od._ownSetName || ''));
    body.appendChild(_ownField('own-set-num',  'Set Number (optional)',   'e.g. 4-8-8004',                 _od._ownSetNum || _od.set_num || ''));
    body.appendChild(_ownField('own-set-year', 'Year (optional)',         'e.g. 2003',                     _od._ownSetYear || ''));
    // Maker buttons
    const _mkLbl = document.createElement('div');
    _mkLbl.style.cssText = 'font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.3rem;font-weight:600';
    _mkLbl.textContent = 'Who made it? *';
    body.appendChild(_mkLbl);
    const _mkRow = document.createElement('div');
    _mkRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.9rem';
    const _curMaker = _od._ownSetMaker || '';
    ['Lionel','MTH','American Flyer','Atlas','Marx','Williams','K-Line','Weaver','Other / Unknown'].forEach(m => {
      const mb = document.createElement('button');
      mb.type = 'button';
      const sel = (_curMaker === m);
      mb.style.cssText = 'padding:0.4rem 0.75rem;border-radius:20px;border:1.5px solid '+(sel?'#1e3a5f':'var(--border)')+';background:'+(sel?'#1e3a5f':'var(--surface2)')+';color:'+(sel?'#fff':'var(--text-mid)')+';font-family:var(--font-body);font-size:0.78rem;font-weight:600;cursor:pointer';
      mb.textContent = m;
      mb.onclick = () => { wizard.data._ownSetMaker = m; renderWizardStep(); };
      _mkRow.appendChild(mb);
    });
    body.appendChild(_mkRow);
    // Continue
    const _ownCont = document.createElement('button');
    _ownCont.style.cssText = 'width:100%;padding:0.85rem;border-radius:10px;border:none;background:#1e3a5f;color:#fff;font-family:var(--font-body);font-size:0.92rem;font-weight:600;cursor:pointer;margin-top:0.25rem';
    _ownCont.textContent = 'Continue →';
    _ownCont.onclick = () => {
      const nm = (document.getElementById('own-set-name')?.value || '').trim();
      const nu = (document.getElementById('own-set-num')?.value  || '').trim();
      const yr = (document.getElementById('own-set-year')?.value || '').trim();
      if (!nm) { if (typeof showToast==='function') showToast('⚠ Please enter a set name'); return; }
      if (!wizard.data._ownSetMaker) { if (typeof showToast==='function') showToast('⚠ Please select a maker'); return; }
      wizard.data._ownSetName = nm;
      wizard.data._ownSetNum  = nu;
      wizard.data._ownSetYear = yr;
      // Feed maker into _searchFilterManufacturer — _rrAddChosenMaker reads it for every item
      wizard.data._searchFilterManufacturer = wizard.data._ownSetMaker;
      wizardAdvance();
    };
    body.appendChild(_ownCont);

  } else if (s.type === 'setEntryMode') {
    // ── SET ENTRY MODE — condition slider + est worth + set box + QE/Full buttons ──
    const _seD = wizard.data;
    const _seSet = _seD._resolvedSet;
    const _seItems = _seD._setFinalItems || (_seSet ? _seSet.items : []);
    const _seCondVal = _seD._setCondition || 7;

    body.innerHTML = '';
    const wrap = document.createElement('div');
    // Session 115: tighter gap (0.65rem -> 0.45rem) so the whole set-
    // entry-mode screen fits without scrolling on a 580px-tall modal.
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:0.45rem;padding-top:0.15rem';

    // ── Set info banner (tightened) ──
    const banner = document.createElement('div');
    banner.style.cssText = 'background:var(--surface2);border:1px solid var(--accent2);border-radius:8px;padding:0.4rem 0.75rem';
    const setLabel = _seSet ? _seSet.setNum + (_seSet.setName ? ' — ' + _seSet.setName : '') : (_seD._ownSetName || 'Set');
    const setSubLabel = _seSet
      ? (_seItems.length + ' items' + (_seSet.year ? ' · ' + _seSet.year : '') + (_seSet.gauge ? ' · ' + _seSet.gauge : ''))
      : (_seD._ownSetYear ? _seD._ownSetYear + ' · Your set' : 'Your set — not in catalog');
    banner.innerHTML = '<div style="font-family:var(--font-mono);font-weight:700;color:var(--accent2);font-size:0.88rem;line-height:1.2">' + setLabel + '</div>'
      + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:2px">' + setSubLabel + '</div>';
    wrap.appendChild(banner);

    // ── Condition slider (tightened) ──
    const condWrap = document.createElement('div');
    condWrap.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:2px">'
      + '<span style="font-size:0.62rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim)">Overall Condition</span>'
      + '<span id="se-cond-val" style="font-family:var(--font-mono);font-size:1.05rem;color:var(--t-accent);font-weight:700">' + _seCondVal + '</span></div>'
      + '<input type="range" id="se-cond-slider" min="1" max="10" value="' + _seCondVal + '" style="width:100%;accent-color:var(--accent);margin:0">'
      + '<div style="display:flex;justify-content:space-between;font-size:0.6rem;color:var(--text-dim);margin-top:-2px"><span>Poor</span><span>Excellent' + _wizCondHelp() + '</span></div>';
    wrap.appendChild(condWrap);

    // ── Three-column row: Est Worth | Set Box checkbox | QE Photo ──
    const threeRow = document.createElement('div');
    threeRow.style.cssText = 'display:flex;gap:0.4rem;align-items:stretch';
    // Est Worth
    const worthCol = document.createElement('div');
    // 2026-11-08 setlayout (T-2026-11-04-03, Brad's phone: the Set Box field ran
    // past the right edge): a number box is ~150px wide by nature, and a flex
    // column will not shrink below what it holds unless told (min-width:0).
    worthCol.style.cssText = 'flex:1;min-width:0;display:flex;flex-direction:column;gap:3px';
    worthCol.innerHTML = '<div style="font-size:0.6rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim)">Est. Worth</div>'
      + '<div style="display:flex;align-items:center;gap:0.4rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.45rem 0.6rem;flex:1">'
      + '<span style="color:var(--text-dim);font-size:0.85rem">$</span>'
      + '<input type="number" id="se-worth" placeholder="0.00" min="0" step="0.01" value="' + (_seD._setWorth || '') + '"'
      + ' style="flex:1;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:0.9rem;min-width:0">'
      + '</div>';
    // Set Box checkbox
    const boxCol = document.createElement('div');
    boxCol.style.cssText = 'flex:0.8;min-width:0;display:flex;flex-direction:column;gap:3px';
    const _seBoxChecked = _seD._setHasBoxChecked || false;
    boxCol.innerHTML = '<div style="font-size:0.6rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim)">Set Box</div>'
      + '<label style="display:flex;align-items:center;justify-content:center;gap:0.4rem;background:var(--bg);border:1px solid ' + (_seBoxChecked ? 'var(--accent2)' : 'var(--border)') + ';border-radius:8px;padding:0.45rem 0.5rem;flex:1;cursor:pointer">'
      + '<input type="checkbox" id="se-setbox" ' + (_seBoxChecked ? 'checked' : '') + ' style="accent-color:var(--accent2);width:18px;height:18px;cursor:pointer">'
      + '<span style="font-size:0.82rem;color:' + (_seBoxChecked ? 'var(--accent2)' : 'var(--text-mid)') + '">📦</span></label>';
    threeRow.appendChild(worthCol);
    threeRow.appendChild(boxCol);
    // v0.9.1116 (Brad: "quick entry was deleted months ago. how is this
    // still a thing") — the QE Photo button left with the rest of Quick Entry.
    wrap.appendChild(threeRow);

    // Session 115: side-by-side [Full Entry] [Save Quick Entry] row —
    // replaces the vertically-stacked big-QE-button + divider + Full-
    // button layout that pushed Full Entry below the fold on most
    // screens. Now both options are visible without scrolling, and a
    // small helper line above the buttons tells the user what
    // Quick Entry does differently.
    // v0.9.1116: Quick Entry is gone from sets too — one path, walked
    // properly. The condition, worth and set-box above still prefill the walk.
    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:0.5rem;align-items:stretch;margin-top:0.25rem';
    const fullBtn = document.createElement('button');
    fullBtn.type = 'button';
    fullBtn.id = 'se-full-btn';
    fullBtn.style.cssText = 'flex:1;padding:0.75rem 0.5rem;border-radius:10px;border:none;background:var(--accent);color:white;font-family:var(--font-body);font-size:0.9rem;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:0.4rem';
    fullBtn.innerHTML = '\u{1F4CB} Add each item \u2192';
    btnRow.appendChild(fullBtn);
    wrap.appendChild(btnRow);

    body.appendChild(wrap);

    // Hide the wizard Next button — our buttons handle navigation
    if (nextBtn) nextBtn.style.display = 'none';

    // ── Wire up slider ──
    setTimeout(() => {
      const slider = document.getElementById('se-cond-slider');
      const valEl = document.getElementById('se-cond-val');
      if (slider) slider.oninput = () => { valEl.textContent = slider.value; wizard.data._setCondition = parseInt(slider.value); };

      const boxCB = document.getElementById('se-setbox');
      if (boxCB) boxCB.onchange = () => {
        wizard.data._setHasBoxChecked = boxCB.checked;
        wizard.data.set_hasBox = boxCB.checked ? 'Yes' : 'No';
        // Re-style the label
        const lbl = boxCB.closest('label');
        if (lbl) lbl.style.borderColor = boxCB.checked ? 'var(--accent2)' : 'var(--border)';
      };

      // (QE Photo and Quick Entry handlers removed in v0.9.1116 — the set
      // flow has one path now.)
      // Full Entry
      if (fullBtn) fullBtn.onclick = () => {
        const condSlider = document.getElementById('se-cond-slider');
        const worthInp = document.getElementById('se-worth');
        const worth = worthInp ? worthInp.value : '';

        // Require Est. Worth — unless Preferences says not to ask (rrWorthRequired, config.js)
        if (rrWorthRequired() && (!worth || parseFloat(worth) <= 0)) {
          if (worthInp) { worthInp.style.outline = '2px solid var(--accent)'; worthInp.focus(); }
          showToast('Please enter an Est. Worth before continuing', 3000);
          return;
        }
        if (worthInp) worthInp.style.outline = '';

        wizard.data._setCondition = condSlider ? parseInt(condSlider.value) : 7;
        wizard.data._setWorth = worth;
        wizard.data._setEntryMode = 'full';
        wizard.data.entryMode = 'full';

        // Lock in set box choice from checkbox
        const boxCB = document.getElementById('se-setbox');
        wizard.data._setHasBoxChecked = boxCB ? boxCB.checked : false;
        wizard.data.set_hasBox = (boxCB && boxCB.checked) ? 'Yes' : 'No';

        // Manually advance past this step
        wizard.step++;
        while (wizard.step < wizard.steps.length - 1 && wizard.steps[wizard.step].skipIf && wizard.steps[wizard.step].skipIf(wizard.data)) {
          wizard.step++;
        }
        renderWizardStep();
      };
    }, 50);

  } else if (s.type === 'setWalkItems') {
    // Immediately launch the per-item wizard — no separate UI for this step
    launchSetItemWizard();
    return;

    } else if (s.type === 'entryMode') {
    // Auto-select full entry (QE renderer needs rebuild — code was lost in a prior session)
    wizard.data.entryMode = 'full';
    wizard.step++;
    while (wizard.step < wizard.steps.length - 1 && wizard.steps[wizard.step].skipIf && wizard.steps[wizard.step].skipIf(wizard.data)) {
      wizard.step++;
    }
    renderWizardStep();
    return;
    // v0.9.1708 (silent-control audit B5): ~290 lines of Quick-Entry Step 1
    // renderers used to sit here, AFTER the return above — unreachable since the
    // day the step was auto-skipped ("QE renderer needs rebuild — code was lost").
    // Their three buttons could only ever look for panels that no code built.
    // (_selectTender still checks for #qe1-tender-label and falls through to
    // its Step-3 re-render when it is absent, which is now always.)

  } else if (s.type === 'boxCondDetails') {
    // ── BOX: Condition + group-with-item (combined) ──
    var _bcd = wizard.data;
    var _bcdNum = (_bcd.itemNum || '').trim();
    var _bcdMatch = _bcdNum ? Object.values(state.personalData).find(function(pd) { return pd.itemNum === _bcdNum && pd.owned; }) : null;
    var _bcdGrp = _bcd._itemGrouping || 'single';
    var _bcdDefCond = parseInt(_prefGet('lv_default_cond', '') || '7');   // v0.9.1825: through the one reader

    function _bcdSlider(slId, label, accent) {
      var cur = _bcd[slId] !== undefined ? _bcd[slId] : _bcdDefCond;
      return '<div style="margin-bottom:0.7rem">'
        + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">'
        + '<div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.07em;color:var(--text-dim)">' + label + '</div>'
        + '<span id="bcdv-' + slId + '" style="font-size:0.85rem;font-weight:700;color:' + accent + '">' + cur + '</span>'
        + '</div>'
        + '<input type="range" id="bcd-' + slId + '" min="1" max="10" value="' + cur + '" style="width:100%;accent-color:' + accent + '"'
        + ' oninput="wizard.data[\'' + slId + '\']=parseInt(this.value);var v=document.getElementById(\'bcdv-' + slId + '\');if(v)v.textContent=this.value">'
        + '</div>';
    }

    var _bcdHtml = '<div style="padding-top:0.35rem">';

    if (_bcdGrp === 'engine_tender') {
      _bcdHtml += _bcdSlider('boxCond', 'Engine Box Condition', '#d4a843');
      _bcdHtml += _bcdSlider('tenderBoxCond', 'Tender Box Condition', '#8b5cf6');
    } else if (_bcdGrp === 'aa') {
      _bcdHtml += _bcdSlider('boxCond', 'A Powered Box Condition', '#d4a843');
      _bcdHtml += _bcdSlider('unit2BoxCond', 'A Dummy Box Condition', 'var(--text-dim)');   // v1868: the dim voice, not its old brown
    } else if (_bcdGrp === 'ab') {
      _bcdHtml += _bcdSlider('boxCond', 'A Powered Box Condition', '#d4a843');
      _bcdHtml += _bcdSlider('unit2BoxCond', 'B Unit Box Condition', '#8b5cf6');
    } else if (_bcdGrp === 'aba') {
      _bcdHtml += _bcdSlider('boxCond', 'A Powered Box Condition', '#d4a843');
      _bcdHtml += _bcdSlider('unit2BoxCond', 'B Unit Box Condition', '#8b5cf6');
      _bcdHtml += _bcdSlider('unit3BoxCond', 'A Dummy Box Condition', 'var(--text-dim)');   // v1868: the dim voice, not its old brown
    } else {
      // v0.9.2025: a master carton (Add a Piece to Group) uses these screens too
      var _bcdMB = (_bcd._boxKind === 'mbox' && typeof RR_ADD_PIECE !== 'undefined') ? RR_ADD_PIECE.mbox : null;
      _bcdHtml += _bcdSlider('boxCond', _bcdMB ? _bcdMB.cond : 'Box Condition', '#d4a843');
    }
    _bcdHtml += '<div style="display:flex;justify-content:space-between;font-size:0.7rem;color:var(--text-dim);margin-top:-0.35rem;margin-bottom:0.75rem"><span>Poor</span><span>Excellent' + _wizCondHelp() + '</span></div>';

    if (_bcdMatch) {
      var _bcdGrouped = _bcd.boxGroupSuggest === 'Yes';
      _bcdHtml += '<div style="margin-bottom:0.75rem">'
        + '<div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.07em;color:var(--text-dim);margin-bottom:0.35rem">Group with item in collection?</div>'
        + '<div style="display:flex;gap:0.4rem">'
        + '<button type="button" id="bcd-grp-yes" onclick="_bcdSetGroup(&apos;Yes&apos;)" style="flex:1;padding:0.5rem;border-radius:8px;font-size:0.82rem;font-weight:600;cursor:pointer;font-family:var(--font-body);border:2px solid ' + (_bcdGrouped ? 'var(--accent2)' : 'var(--border)') + ';background:' + (_bcdGrouped ? 'rgba(201,146,42,0.12)' : 'var(--surface2)') + ';color:' + (_bcdGrouped ? 'var(--accent2)' : 'var(--text-mid)') + '">Yes \u2014 link it</button>'
        + '<button type="button" id="bcd-grp-no" onclick="_bcdSetGroup(&apos;No&apos;)" style="flex:1;padding:0.5rem;border-radius:8px;font-size:0.82rem;font-weight:600;cursor:pointer;font-family:var(--font-body);border:2px solid var(--border);background:var(--surface2);color:var(--text-mid)">No</button>'
        + '</div>'
        + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.3rem">' + ((_bcd._boxKind === 'mbox' && typeof RR_ADD_PIECE !== 'undefined') ? RR_ADD_PIECE.mbox.group.replace('{num}', _bcdNum) : 'Links this box to your ' + _bcdNum + ' with a shared Group ID.') + '</div>'
        + '</div>';
    }

    _bcdHtml += '<div style="margin-bottom:0.5rem">'
      + '<div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.07em;color:var(--text-dim);margin-bottom:0.35rem">' + ((_bcd._boxKind === 'mbox' && typeof RR_ADD_PIECE !== 'undefined') ? RR_ADD_PIECE.mbox.photo : 'Box photo (optional)') + '</div>'
      + '<button type="button" id="bcd-photo-btn" style="width:100%;padding:0.55rem;border-radius:9px;border:1.5px dashed var(--border);background:var(--surface2);color:var(--text-mid);font-family:var(--font-body);font-size:0.85rem;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:0.4rem">'
      + '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 0 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>'
      + '<span id="bcd-photo-label">' + (_bcd._boxPhotoFile ? '\u2713 ' + String(_bcd._boxPhotoFile.name || '').slice(0, 22) : ((_bcd._boxKind === 'mbox' && typeof RR_ADD_PIECE !== 'undefined') ? RR_ADD_PIECE.mbox.photoBtn : 'Add box photo')) + '</span>'
      + '</button>'
      + '<input type="file" id="bcd-photo-file" accept="image/*" capture="environment" style="display:none">'
      + '<div style="margin-top:0.35rem">' + rrPasteBtn('bcd-photo-file', 'width:100%;padding:0.45rem;border-radius:9px;border:1.5px dashed var(--border);background:none;color:var(--text-mid);font-family:var(--font-body);font-size:0.82rem;cursor:pointer') + '</div>'   // 2026-11-01
      + '</div>';

    _bcdHtml += '</div>';
    body.innerHTML = _bcdHtml;

    setTimeout(function() {
      var photoBtn = document.getElementById('bcd-photo-btn');
      var photoFile = document.getElementById('bcd-photo-file');
      if (photoBtn && photoFile) {
        photoBtn.addEventListener('click', function() { photoFile.click(); });
        photoFile.addEventListener('change', function() {
          if (photoFile.files && photoFile.files[0]) {
            // v0.9.825 (TODO-008): crop-first, same flow as every photo pick.
            var _bcdApply = function (f) {
              wizard.data._boxPhotoFile = f;
              var lbl = document.getElementById('bcd-photo-label');
              if (lbl) lbl.textContent = '\u2713 ' + String(f.name || '').slice(0, 22);
              if (photoBtn) { photoBtn.style.borderColor = '#2ecc71'; photoBtn.style.color = 'var(--t-green)'; }
            };
            if (window._cropFirst) window._cropFirst(photoFile.files[0], _bcdApply);
            else _bcdApply(photoFile.files[0]);
          }
        });
      }
    }, 50);

    window._bcdSetGroup = function(val) {
      wizard.data.boxGroupSuggest = val;
      var yesBtn = document.getElementById('bcd-grp-yes');
      var noBtn  = document.getElementById('bcd-grp-no');
      if (yesBtn) {
        yesBtn.style.borderColor = val === 'Yes' ? 'var(--accent2)' : 'var(--border)';
        yesBtn.style.background  = val === 'Yes' ? 'rgba(201,146,42,0.12)' : 'var(--surface2)';
        yesBtn.style.color       = val === 'Yes' ? 'var(--accent2)' : 'var(--text-mid)';
      }
      if (noBtn) {
        noBtn.style.borderColor = val === 'No' ? 'var(--accent)' : 'var(--border)';
        noBtn.style.background  = val === 'No' ? 'rgba(232,64,28,0.1)' : 'var(--surface2)';
        noBtn.style.color       = val === 'No' ? 'var(--t-accent)' : 'var(--text-mid)';
      }
    };

  } else if (s.type === 'boxPurchaseValue') {
    // ── BOX: Price + Worth + Date + Notes + Location (combined) ──
    var _bpv = wizard.data;
    var _bpvLocList = [];
    (typeof _getSavedLocations === 'function' ? _getSavedLocations() : []).forEach(function(l) {
      if (l && l.name && !_bpvLocList.includes(l.name)) _bpvLocList.push(l.name);
    });
    Object.values(state.personalData).forEach(function(pd) {
      if (pd.location && pd.location.trim() && !_bpvLocList.includes(pd.location.trim())) _bpvLocList.push(pd.location.trim());
    });

    var _bpvHtml = '<div style="padding-top:0.25rem;max-height:65vh;max-height:65dvh;overflow-y:auto;-webkit-overflow-scrolling:touch">';

    // v0.9.1242 (Brad): Est. Worth is asked BEFORE what you paid, on every
    // screen that asks both. What a thing is worth is the answer he wants
    // recorded; what he paid is history. Five screens asked these two
    // questions and three of them asked them the other way round.
    _bpvHtml += '<div style="margin-bottom:0.75rem">'
      + '<div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.3rem">Estimated Worth (for insurance) <a href="javascript:_wizEbaySold()" style="float:right;color:var(--t-link);font-weight:700;text-decoration:none;text-transform:none;letter-spacing:0;margin-left:0.65rem">eBay Sold Listings</a><a href="javascript:_wizResearchPrice()" style="float:right;color:var(--t-green);font-weight:700;text-decoration:none;text-transform:none;letter-spacing:0">\uD83D\uDD0D Research</a></div>'
      + '<div style="display:flex;align-items:center;gap:0.5rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.75rem">'
      + '<span style="color:var(--text-dim);font-size:1.1rem">$</span>'
      + '<input type="number" id="bpv-worth" value="' + (_bpv.userEstWorth || '') + '" placeholder="0.00" min="0" step="0.01" style="flex:1;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:1rem" oninput="wizard.data.userEstWorth=this.value">'
      + '</div></div>';

    _bpvHtml += '<div style="margin-bottom:0.75rem">'
      + '<div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.3rem">What did you pay? ($)</div>'
      + '<div style="display:flex;align-items:center;gap:0.5rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.75rem">'
      + '<span style="color:var(--text-dim);font-size:1.1rem">$</span>'
      + '<input type="number" id="bpv-price" value="' + (_bpv.priceBox || '') + '" placeholder="0.00" min="0" step="0.01" style="flex:1;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:1rem" oninput="wizard.data.priceBox=this.value">'
      + '</div></div>';

    _bpvHtml += '<div style="margin-bottom:0.75rem">'
      + '<div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.3rem">Date Purchased</div>'
      + '<div style="position:relative;display:flex;align-items:center">'
      + '<input type="date" id="bpvDate" value="' + (_bpv.purchaseDate || '') + '" style="width:100%;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.6rem 2.5rem 0.6rem 0.75rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;box-sizing:border-box;color-scheme:dark" oninput="wizard.data.purchaseDate=this.value">'
      + '<button aria-label="Open calendar" type="button" onclick="event.preventDefault();event.stopPropagation();rrOpenDatePicker(&quot;bpvDate&quot;);" style="position:absolute;right:0.4rem;cursor:pointer;font-size:1rem;color:var(--accent2);background:none;border:none;padding:0.3rem;line-height:1;touch-action:manipulation">\uD83D\uDCC5</button>'
      + '</div></div>';

    _bpvHtml += '<div style="margin-bottom:0.75rem">'
      + '<div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.3rem">Notes (optional)</div>'
      + '<textarea id="bpv-notes" placeholder="e.g. Missing one flap, faded graphics" style="width:100%;min-height:60px;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.75rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;resize:vertical;box-sizing:border-box" oninput="wizard.data.notes=this.value">' + rrEsc(_bpv.notes) + '</textarea></div>';

    if (_prefLocEnabled) {
      _bpvHtml += '<div style="margin-bottom:0.75rem">' + _wizLocationFieldHtml(_bpv.location || '') + '</div>';
    }

    _bpvHtml += '</div>';
    body.innerHTML = _bpvHtml;
    setTimeout(function() { var i = document.getElementById('bpv-price'); if (i) i.focus(); }, 50);

  } else if (s.type === 'slider') {
    const val = wizard.data[s.id] || parseInt(_prefGet('lv_default_cond', '') || '7');   // v0.9.1825: through the one reader
    body.innerHTML = `
      <div style="padding-top:1rem">
        <div style="display:flex;align-items:center;gap:1rem">
          <div style="font-family:var(--font-head);font-size:3rem;color:var(--accent2);width:3rem" id="wiz-slider-val">${val}</div>
          <input type="range" min="${s.min}" max="${s.max}" value="${val}" id="wiz-slider" style="flex:1;accent-color:var(--accent)"
            oninput="wizard.data['${s.id}']=parseInt(this.value);document.getElementById('wiz-slider-val').textContent=this.value">
        </div>
        <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text-dim);margin-top:0.25rem">
          <span>1–3<br>Fair/Poor</span><span style="text-align:center">4–5<br>Good</span><span style="text-align:center">6–7<br>Very Good</span><span style="text-align:right">8–10<br>Exc/Mint</span>
        </div>
        <div id="wiz-cond-desc" style="margin-top:0.6rem;padding:0.5rem 0.75rem;border-radius:8px;background:var(--surface2);font-size:0.82rem;color:var(--text-mid);text-align:center;min-height:2rem"></div>

      </div>`;
    setTimeout(initCondDesc, 60);

  } else if (s.type === 'boxVariationPicker') {
    // ── Box variation picker: shows known box types from master data ──
    var _bvItemNum = (wizard.data.itemNum || '').trim();
    var _bvVars = typeof getBoxVariations === 'function' ? getBoxVariations(_bvItemNum) : [];
    var _bvVal = wizard.data.boxVariation || '';
    var _bvCards = _bvVars.map(function(bv) {
      var isSelected = _bvVal === (bv.variation || bv.itemNum);
      var descText = bv.description || '';
      // Strip trailing year codes for display
      var dispDesc = descText.replace(/,\s*\d{1,3}\s*$/, '').trim();
      return '<button onclick="wizardChooseBoxVariation(\'' + (bv.variation || bv.itemNum).replace(/'/g, "\\'") + '\', \'' + dispDesc.replace(/'/g, "\\'") + '\')" style="'
        + 'display:flex;flex-direction:column;gap:0.3rem;padding:0.85rem 1rem;'
        + 'border-radius:10px;text-align:left;width:100%;cursor:pointer;'
        + 'font-family:var(--font-body);transition:all 0.15s;'
        + 'border:2px solid ' + (isSelected ? '#8B4513' : 'var(--border)') + ';'
        + 'background:' + (isSelected ? 'rgba(139,69,19,0.12)' : 'var(--surface2)') + ';'
        + 'color:var(--text);'
        + '">'
        + '<div style="display:flex;align-items:center;gap:0.6rem;width:100%">'
        + '<span style="font-family:var(--font-mono);font-size:1rem;font-weight:600;color:' + (isSelected ? '#8B4513' : 'var(--accent2)') + ';min-width:2rem">'
        + (bv.variation || '—') + '</span>'
        + '<span style="font-size:0.88rem;flex:1">' + dispDesc + '</span>'
        + '</div>'
        + '</button>';
    });
    // Add "Other / Not Listed" option
    var _bvOtherSel = _bvVal === '_other';
    _bvCards.push('<button onclick="wizardChooseBoxVariation(\'_other\', \'Not listed\')" style="'
      + 'display:flex;align-items:center;gap:0.6rem;padding:0.85rem 1rem;'
      + 'border-radius:10px;text-align:left;width:100%;cursor:pointer;'
      + 'font-family:var(--font-body);transition:all 0.15s;'
      + 'border:2px solid ' + (_bvOtherSel ? '#8B4513' : 'var(--border)') + ';'
      + 'background:' + (_bvOtherSel ? 'rgba(139,69,19,0.12)' : 'var(--surface2)') + ';'
      + 'color:var(--text);'
      + '">'
      + '<span style="font-family:var(--font-mono);font-size:1rem;font-weight:600;color:var(--text-dim);min-width:2rem">?</span>'
      + '<span style="font-size:0.88rem;color:var(--text-mid)">Other / Not Listed</span>'
      + '</button>');

    body.innerHTML = '<div style="padding-top:0.5rem">'
      + '<div style="font-size:0.78rem;color:var(--text-dim);margin-bottom:0.75rem">'
      + 'We found ' + _bvVars.length + ' known box type' + (_bvVars.length > 1 ? 's' : '') + ' for No. ' + _bvItemNum + ':</div>'
      + '<div style="display:flex;flex-direction:column;gap:0.5rem">' + _bvCards.join('') + '</div>'
      + '</div>';

  } else if (s.type === 'choice2' || s.type === 'choice3') {
    const val = wizard.data[s.id] || '';
    const _choices = typeof s.choices === 'function' ? s.choices(wizard.data) : (s.choices || []);
    const _manyChoices = _choices.length > 4;
    body.innerHTML = `
      <div style="${_manyChoices
        ? 'display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;padding-top:0.75rem'
        : 'display:flex;gap:0.75rem;flex-wrap:wrap;padding-top:0.75rem'}">
        ${_choices.map(c => `
          <button onclick="wizardChoose('${s.id}','${c}')" style="
            padding:${_manyChoices ? '0.7rem 0.5rem' : '0.85rem'};border-radius:10px;
            border:2px solid ${val===c ? 'var(--accent)' : 'var(--border)'};
            background:${val===c ? 'rgba(232,64,28,0.15)' : 'var(--surface2)'};
            color:${val===c ? 'var(--t-accent)' : 'var(--text-mid)'};
            font-family:var(--font-body);font-size:${_manyChoices ? '0.82rem' : '0.95rem'};font-weight:500;cursor:pointer;transition:all 0.15s;text-align:center;
            ${_manyChoices ? '' : 'flex:1;min-width:80px;'}
          ">${c}</button>`).join('')}
      </div>`;

  } else if (s.type === 'choiceSearch') {
    // Searchable choice list — type to filter, click to select
    const csVal     = wizard.data[s.id] || '';
    const csId      = 'cs-input-' + s.id;
    const csChoices = typeof s.choices === 'function' ? s.choices(wizard.data) : (s.choices || []);
    body.innerHTML = `
      <div style="padding-top:0.5rem">
        <div style="position:relative;margin-bottom:0.6rem">
          <input id="${csId}" type="text" placeholder="Type to search…"
            autocomplete="off" autocorrect="off" spellcheck="false"
            value="${csVal}"
            style="width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--border);
                   border-radius:8px;padding:0.55rem 0.75rem 0.55rem 2rem;color:var(--text);
                   font-family:var(--font-body);font-size:0.9rem;outline:none"
            oninput="wizardFilterChoices('${s.id}','${csId}')">
          <span style="position:absolute;left:0.6rem;top:50%;transform:translateY(-50%);
                       color:var(--text-dim);font-size:0.9rem;pointer-events:none">🔍</span>
        </div>
        <div id="cs-list-${s.id}" style="display:flex;flex-direction:column;gap:0.35rem;max-height:300px;overflow-y:auto">
          ${csChoices.map(c => `
            <button onclick="wizardChoose('${s.id}','${c}')" data-choice="${c.toLowerCase()}" style="
              padding:0.6rem 0.75rem;border-radius:8px;text-align:left;cursor:pointer;
              border:2px solid ${csVal===c ? 'var(--accent)' : 'var(--border)'};
              background:${csVal===c ? 'rgba(232,64,28,0.15)' : 'var(--surface2)'};
              color:${csVal===c ? 'var(--t-accent)' : 'var(--text-mid)'};
              font-family:var(--font-body);font-size:0.85rem;font-weight:500;
              transition:all 0.15s;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"
            >${c}</button>`).join('')}
        </div>
        ${s.optional ? '<div style="font-size:0.75rem;color:var(--text-dim);margin-top:0.5rem">Optional — press Next to skip</div>' : ''}
      </div>`;
    setTimeout(() => { const i = document.getElementById(csId); if(i) i.focus(); }, 80);

  } else if (s.type === 'catalogPicker') {
    const cpVal  = wizard.data[s.id] || null;
    const cpSub  = wizard.data.eph_paperSubType || '';
    const cpType = wizard.data.eph_paperType || '';
    // Sub-type filter map (for Catalog sub-types)
    const subTypeMap = {
      'Consumer Postwar':  ['Consumer'],
      'Consumer Pre-war':  ['Consumer (Pre-war)'],
      'Advance/Dealer':    ['Advance','Pre-Advance'],
      'Display':           ['Display Catalog'],
      'Accessory':         ['Consumer'],
      'HO':                ['Consumer'],
      'Science/Other':     ['Consumer'],
      // Magazine sub-types
      'Lionel Magazine':              ['Lionel Magazine'],
      'Model Builder / Model Engineer':['Model Builder Magazine'],
      // Dealer Paper sub-types
      'Price List':           ['Dealer Price List'],
      'Parts List':           ['Dealer Parts List'],
      'Service Paper':        ['Dealer Service Paper'],
      'Service Station Listing':['Service Station Listing'],
      'Dealer Flyer':         ['Dealer Flyer'],
    };
    // Top-level type filter (when no sub-type, or for non-Catalog types)
    const topTypeMap = {
      'Operating Manual':     ['Operating Manual'],
      'Dealer Promo Kit':     ['Dealer Promo Kit'],
      'Dealer Display Poster':['Dealer Display Poster'],
      'Reference Book':       ['Reference Book'],
      'Promotional Item':     ['Promotional'],
      'Magazine':             ['Lionel Magazine','Model Builder Magazine'],
      'Dealer Paper':         ['Dealer Price List','Dealer Parts List','Dealer Service Paper','Service Station Listing','Dealer Flyer'],
    };
    let allowedTypes = [];
    if (cpSub && subTypeMap[cpSub]) {
      allowedTypes = subTypeMap[cpSub];
    } else if (cpType && topTypeMap[cpType]) {
      allowedTypes = topTypeMap[cpType];
    }
    const allItems = (state.catalogRefData || []).filter(function(it) {
      if (!allowedTypes.length) return true;
      return allowedTypes.some(function(t) { return (it.type||'').includes(t); });
    });
    window._cpAllItems = allItems;
    const pickedTitle = cpVal ? cpVal.title : '';
    let listHTML = '';
    if (allItems.length === 0) {
      listHTML = '<div style="color:var(--text-dim);font-size:0.82rem;padding:0.5rem">Nothing in the catalog yet — hit Next to manually enter your item.</div>';
    } else {
      allItems.slice(0, 80).forEach(function(it, idx) {
        const picked = cpVal && cpVal.id === it.id;
        const label = it.title + (it.year && !it.title.includes(it.year) ? ' (' + it.year + ')' : '');
        const searchAttr = (it.title + ' ' + it.year + ' ' + it.type).toLowerCase().replace(/"/g, '');
        const descLine = it.description
          ? '<div style="font-size:0.72rem;color:var(--text-dim);font-weight:400;margin-top:0.15rem">'
              + String(it.description).replace(/</g, '&lt;') + '</div>'
          : '';
        listHTML += '<button onclick="wizardPickCatalog(' + idx + ')" data-search="' + searchAttr + '" style="'
          + 'padding:0.5rem 0.75rem;border-radius:8px;text-align:left;cursor:pointer;width:100%;'
          + 'border:2px solid ' + (picked ? 'var(--accent)' : 'var(--border)') + ';'
          + 'background:' + (picked ? 'rgba(232,64,28,0.15)' : 'var(--surface2)') + ';'
          + 'color:' + (picked ? 'var(--t-accent)' : 'var(--text-mid)') + ';'
          + 'font-family:var(--font-body);font-size:0.82rem;font-weight:500;transition:all 0.15s;margin-bottom:0.3rem">'
          + label + descLine + '</button>';
      });
    }
    body.innerHTML = '<div style="padding-top:0.5rem">'
      + '<div style="position:relative;margin-bottom:0.6rem">'
      + '<input id="cp-input" type="text" placeholder="Type year or keyword..." autocomplete="off" autocorrect="off" spellcheck="false" value="' + pickedTitle.replace(/"/g, '&quot;') + '" style="width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.55rem 0.75rem 0.55rem 2rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none" oninput="wizardFilterCatalog()">'
      + '<span style="position:absolute;left:0.6rem;top:50%;transform:translateY(-50%);color:var(--text-dim);font-size:0.9rem;pointer-events:none">&#128269;</span>'
      + '</div>'
      + '<div id="cp-list" style="display:flex;flex-direction:column;max-height:280px;overflow-y:auto">'
      + listHTML
      + '</div>'
      + '<div style="font-size:0.75rem;color:var(--text-dim);margin-top:0.5rem">If it is not listed, hit Next to manually enter your item.</div>'
      + '</div>';
    setTimeout(function() { var i = document.getElementById('cp-input'); if(i) i.focus(); }, 80);

  } else if (s.type === 'isPicker') {
    // Searchable IS picker — filters master IS list by linked item number
    const ipVal    = wizard.data[s.id] || null;
    const itemNum  = (wizard.data.is_linkedItem || '').trim();
    // Filter master IS data by item number (exact + suffix variants like 671a, 671b)
    const allIS = (state.isRefData || []).filter(function(it) {
      if (!itemNum) return true;
      const base = it.itemNumber || '';
      return base === itemNum || base.startsWith(itemNum);
    });
    window._ipAllItems = allIS;
    const pickedDesc = ipVal ? ipVal.description : '';
    let listHTML = '';
    if (allIS.length === 0) {
      listHTML = '<div style="color:var(--text-dim);font-size:0.82rem;padding:0.5rem">'
        + (itemNum ? 'No known sheets for No. ' + itemNum + ' — press Next to enter manually' : 'Enter item # first')
        + '</div>';
    } else {
      allIS.forEach(function(it, idx) {
        const picked = ipVal && ipVal.id === it.id;
        const label  = it.description + (it.variations ? ' (' + it.variations + ')' : '');
        const search = (it.description + ' ' + it.itemNumber + ' ' + (it.variations||'')).toLowerCase().replace(/"/g,'');
        listHTML += '<button onclick="wizardPickIS(' + idx + ')" data-search="' + search + '" style="'
          + 'padding:0.5rem 0.75rem;border-radius:8px;text-align:left;cursor:pointer;width:100%;'
          + 'border:2px solid ' + (picked ? 'var(--accent)' : 'var(--border)') + ';'
          + 'background:' + (picked ? 'rgba(232,64,28,0.15)' : 'var(--surface2)') + ';'
          + 'color:' + (picked ? 'var(--t-accent)' : 'var(--text-mid)') + ';'
          + 'font-family:var(--font-body);font-size:0.82rem;font-weight:500;transition:all 0.15s;margin-bottom:0.3rem">'
          + label + '</button>';
      });
    }
    body.innerHTML = '<div style="padding-top:0.5rem">'
      + '<div style="position:relative;margin-bottom:0.6rem">'
      + '<input id="ip-input" type="text" placeholder="Search by description..." autocomplete="off" spellcheck="false" value="' + pickedDesc.replace(/"/g,'&quot;') + '" style="width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.55rem 0.75rem 0.55rem 2rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none" oninput="wizardFilterIS()">'
      + '<span style="position:absolute;left:0.6rem;top:50%;transform:translateY(-50%);color:var(--text-dim);pointer-events:none">&#128269;</span>'
      + '</div>'
      + '<div id="ip-list" style="display:flex;flex-direction:column;max-height:280px;overflow-y:auto">' + listHTML + '</div>'
      + '<div style="font-size:0.75rem;color:var(--text-dim);margin-top:0.5rem">Optional — press Next to skip</div>'
      + '</div>';
    setTimeout(function() { var i = document.getElementById('ip-input'); if(i) i.focus(); }, 80);

  } else if (s.type === 'isDetails') {
    // Consolidated sheet # / form code / year / notes on one card
    const sn = wizard.data.is_sheetNum  || '';
    const fc = wizard.data.is_formCode  || '';
    const yr = wizard.data.is_year      || '';
    const nt = wizard.data.is_notes     || '';
    body.innerHTML = '<div style="padding-top:0.5rem;display:flex;flex-direction:column;gap:0.85rem">'
      + '<div>'
      +   '<div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.35rem">Sheet Number <span style="color:var(--text-dim);font-weight:400;font-style:italic">(optional)</span></div>'
      +   '<input type="text" id="isd-sn" value="' + sn.replace(/"/g,'&quot;') + '" placeholder="e.g. 924-6, 726-13" style="width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.55rem 0.75rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none" oninput="wizard.data.is_sheetNum=this.value">'
      + '</div>'
      + '<div>'
      +   '<div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.35rem">Form Code <span style="color:var(--text-dim);font-weight:400;font-style:italic">(optional)</span></div>'
      +   '<input type="text" id="isd-fc" value="' + fc.replace(/"/g,'&quot;') + '" placeholder="e.g. 671-58\u20148-55\u2014TT" style="width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.55rem 0.75rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none" oninput="wizard.data.is_formCode=this.value">'
      +   '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.25rem">Bottom of sheet next to "Printed in U.S.A."</div>'
      + '</div>'
      + '<div>'
      +   '<div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.35rem">Year Printed <span style="color:var(--text-dim);font-weight:400;font-style:italic">(optional)</span></div>'
      +   '<input type="text" id="isd-yr" value="' + yr.replace(/"/g,'&quot;') + '" placeholder="e.g. 1957, 1955-08" style="width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.55rem 0.75rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none" oninput="wizard.data.is_year=this.value">'
      + '</div>'
      + '<div>'
      +   '<div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.35rem">Notes <span style="color:var(--text-dim);font-weight:400;font-style:italic">(optional)</span></div>'
      +   '<textarea id="isd-nt" rows="2" placeholder="e.g. Early printing, double-sided, staple holes" style="width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.55rem 0.75rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;resize:none" oninput="wizard.data.is_notes=this.value">' + rrEsc(nt) + '</textarea>'
      + '</div>'
      + '<div style="font-size:0.75rem;color:var(--text-dim)">All fields optional — press Next to skip</div>'
      + '</div>';
    setTimeout(function() { var i = document.getElementById('isd-sn'); if(i) i.focus(); }, 50);

  } else if (s.type === 'paperExtras') {
    const pp  = wizard.data.eph_pricePaid  || '';
    const ev  = wizard.data.eph_estValue    || '';
    const da  = wizard.data.eph_dateAcquired|| '';
    const nt  = wizard.data.eph_notes       || '';
    // ── v0.9.1728 (Brad): "paper items should have manufacter as column to
    // fill out." The column has existed in the sheet since the tab was built,
    // the detail page shows it and the Edit form changes it — but the ADD flow
    // never asked, so wizard-save's `d.eph_manufacturer || 'Lionel'` fell to
    // Lionel every time and a Marx catalog had to be corrected afterwards.
    // It sits HERE rather than in a step of its own (his call): almost all
    // paper is Lionel, this step is already optional, and a screen you tap
    // past is worse than a field that is already right.
    // A text box with a datalist, not a dropdown — the makers the app knows
    // are offered, and anything else can still be typed. A closed list would
    // be a dead end for the one maker nobody listed.
    // 2026-11-03 (NO_QUIET_MAKER): the Lionel shown in the box is now also the
    // value saved — written into the data when the screen draws, so what the
    // collector sees is exactly what is stored (the save itself never fills a
    // maker). A box the collector cleared stays cleared.
    if (wizard.data.eph_manufacturer == null) wizard.data.eph_manufacturer = 'Lionel';
    const mf  = String(wizard.data.eph_manufacturer || '');
    let _mfOpts = '';
    try {
      const _M = (typeof WHAT_I_COLLECT !== 'undefined' && WHAT_I_COLLECT.MANUFACTURERS) || {};
      _mfOpts = Object.keys(_M).map(function (k) {
        return '<option value="' + rrEsc((_M[k] && _M[k].label) || k) + '">';
      }).join('');
    } catch (eMf) {}
    body.innerHTML = '<div style="padding-top:0.5rem;display:flex;flex-direction:column;gap:0.9rem">'
      + '<div>'
      +   '<div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.35rem">Manufacturer</div>'
      +   '<input type="text" id="pe-mfr" list="pe-mfr-list" value="' + rrEsc(mf) + '" placeholder="Lionel"'
      +   ' style="width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.75rem;color:var(--text);font-family:var(--font-body);font-size:1rem"'
      +   ' oninput="wizard.data.eph_manufacturer=this.value">'
      +   '<datalist id="pe-mfr-list">' + _mfOpts + '</datalist>'
      + '</div>'
      // v0.9.1242 (Brad): Est. Worth is asked BEFORE what you paid, on every
      // screen that asks both. What a thing is worth is the answer he wants
      // recorded; what he paid is history. Five screens asked these two
      // questions and three of them asked them the other way round.
      + '<div>'
      +   '<div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.35rem">Est. Worth ($)</div>'
      +   '<div style="display:flex;align-items:center;gap:0.5rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.9rem">'
      +     '<span style="color:var(--text-dim)">$</span>'
      +     '<input type="number" id="pe-val" value="' + ev + '" placeholder="0.00" min="0" step="0.01"'
      +     ' style="flex:1;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:1rem"'
      +     ' oninput="wizard.data.eph_estValue=this.value">'
      +   '</div>'
      + '</div>'
      + '<div>'
      +   '<div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.35rem">What Did You Pay? ($)</div>'
      +   '<div style="display:flex;align-items:center;gap:0.5rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.9rem">'
      +     '<span style="color:var(--text-dim)">$</span>'
      +     '<input type="number" id="pe-paid" value="' + pp + '" placeholder="0.00" min="0" step="0.01"'
      +     ' style="flex:1;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:1rem"'
      +     ' oninput="wizard.data.eph_pricePaid=this.value">'
      +   '</div>'
      + '</div>'
      + '<div>'
      +   '<div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.35rem">Date Acquired</div>'
      +   '<div style="position:relative;display:flex;align-items:center">'
      +   '<input type="date" id="pe-date" value="' + da + '"'
      +   ' style="width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.6rem 2.5rem 0.6rem 0.75rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;color-scheme:dark"'
      +   ' oninput="wizard.data.eph_dateAcquired=this.value">'
      +   '<button aria-label="Open calendar" type="button" onclick="event.preventDefault();event.stopPropagation();rrOpenDatePicker(&quot;pe-date&quot;);" style="position:absolute;right:0.4rem;cursor:pointer;font-size:1rem;color:var(--accent2);background:none;border:none;padding:0.3rem;line-height:1;touch-action:manipulation">\uD83D\uDCC5</button>'
      +   '</div>'
      + '</div>'
      + '<div>'
      +   '<div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.35rem">Notes</div>'
      +   '<textarea id="pe-notes" rows="3" placeholder="e.g. Still in original mailing envelope"'
      +   ' style="width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.75rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;resize:none"'
      +   ' oninput="wizard.data.eph_notes=this.value">' + rrEsc(nt) + '</textarea>'
      + '</div>'
      + '<div style="font-size:0.75rem;color:var(--text-dim)">All fields optional — press Next to skip</div>'
      + '</div>';
    setTimeout(function() { var i = document.getElementById('pe-val'); if(i) i.focus(); }, 50);

  } else if (s.type === 'pricePaid') {
    const itemVal = wizard.data.priceItem || '';
    body.innerHTML = `
      <div style="padding-top:0.75rem">
        <div style="font-size:0.72rem;letter-spacing:0.08em;text-transform:uppercase;color:var(--text-dim);margin-bottom:0.4rem">What did you pay for the item? ($)</div>
        <div style="display:flex;align-items:center;gap:0.5rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.75rem 1rem">
          <span style="color:var(--text-dim);font-size:1.2rem">$</span>
          <input type="number" id="wiz-price-item" value="${itemVal}" placeholder="0.00" min="0" step="0.01"
            style="flex:1;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:1.1rem"
            oninput="wizard.data.priceItem=this.value"
            onkeydown="if(event.key==='Enter')wizardNext()">
        </div>
        ${s.note && s.note(wizard.data) ? `<div style="font-size:0.8rem;color:var(--accent2);margin-top:0.6rem;padding:0.5rem 0.75rem;background:rgba(201,146,42,0.1);border-radius:6px">${s.note(wizard.data)}</div>` : ''}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:0.5rem">Optional — press Next to skip</div>
      </div>`;
    setTimeout(() => { const i = document.getElementById('wiz-price-item'); if(i) i.focus(); }, 50);

  } else if (s.type === 'money') {
    const val = wizard.data[s.id] || '';
    const moneyNote = s.note ? s.note(wizard.data) : '';
    const moneyNoteHtml = moneyNote ? '<div style="font-size:0.82rem;color:var(--accent2);margin-top:0.6rem;padding:0.5rem 0.75rem;background:rgba(201,146,42,0.12);border:1px solid rgba(201,146,42,0.4);border-radius:6px;line-height:1.4">' + moneyNote + '</div>' : '';

    // Build price context for askingPrice step (from collection data)
    let _priceCtxHtml = '';
    if ((s.id === 'askingPrice' && wizard.tab === 'forsale') || (s.id === 'salePrice' && wizard.tab === 'sold')) {
      const _pdKey = wizard.data._collectionPdKey || wizard.data.selectedForSaleKey || wizard.data.selectedSoldKey;
      const _pd = _pdKey && _pdKey !== '__new__' ? (state.personalData[_pdKey] || {}) : {};
      const _pricePaid = wizard.data.originalPrice || wizard.data.priceItem || _pd.priceItem || '';
      const _estWorth = wizard.data.estWorth || _pd.userEstWorth || '';
      // v0.9.746 (Brad): "add the detail page button above the est worth box" —
      // peek at the item (photos link, condition, LOCATION for the tote hunt)
      // without losing your place in the wizard.
      if (_pdKey && _pdKey !== '__new__' && state.personalData[_pdKey]) {
        _priceCtxHtml += '<button type="button" onclick="_wizPeekDetail()" style="width:100%;margin-bottom:0.6rem;padding:0.55rem;border-radius:8px;border:1.5px dashed var(--accent2,#c9922a);background:var(--bg-card);background:color-mix(in srgb, rgb(201,146,42) 8%, var(--bg-card));color:var(--accent2,#c9922a);font-weight:600;font-size:0.8rem;cursor:pointer;font-family:var(--font-body)">\uD83D\uDCC4 View Item Details</button>';
      }
      if (_pricePaid || _estWorth) {
        _priceCtxHtml += '<div style="display:flex;gap:0.75rem;margin-bottom:0.75rem;flex-wrap:wrap">';   // v0.9.747: += — the '=' here CLOBBERED the peek button
        if (_pricePaid) {
          _priceCtxHtml += '<div style="flex:1;min-width:120px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.8rem">'
            + '<div style="font-size:0.65rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.2rem">Price Paid</div>'
            + '<div style="font-family:var(--font-head);font-size:1.15rem;color:var(--t-accent)">$' + parseFloat(_pricePaid).toLocaleString() + '</div>'
            + '</div>';
        }
        if (_estWorth) {
          _priceCtxHtml += '<div style="flex:1;min-width:120px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.8rem">'
            + '<div style="font-size:0.65rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.2rem">Est. Worth</div>'
            + '<div style="font-family:var(--font-head);font-size:1.15rem;color:var(--accent2)">$' + parseFloat(_estWorth).toLocaleString() + '</div>'
            + '</div>';
        }
        _priceCtxHtml += '</div>';
      }
    }

    // v0.9.743 (Brad): "research price" at the far right of the expect-to-pay
    // box — full circle: check the market right where you commit to a number.
    // Also on the For-Sale asking price (same question, seller's side).
    const _rpShow = (s.id === 'expectedPrice' || s.id === 'askingPrice')
      && (wizard.data.itemNum || (wizard.matchedItem || {}).itemNum);
    const _rpBtn = _rpShow
      ? `<span class="wiz-money-btns" style="display:flex;gap:0.5rem;flex-wrap:wrap;flex:0 0 auto;max-width:100%"><button type="button" onclick="_wizResearchPrice()" style="flex-shrink:0;padding:0.5rem 0.8rem;border-radius:8px;border:1.5px solid #2ecc71;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 12%, var(--bg-card));color:var(--t-green);font-weight:700;font-size:0.82rem;cursor:pointer;font-family:var(--font-body)">🔍 Research</button><button type="button" onclick="_wizEbaySold()" style="flex-shrink:0;padding:0.5rem 0.8rem;border-radius:8px;border:1.5px solid #2980b9;background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 12%, var(--bg-card));color:var(--t-link);font-weight:700;font-size:0.82rem;cursor:pointer;font-family:var(--font-body)">eBay Sold Listings</button></span>`
      : '';
    // v0.9.1918 (Brad's screenshot: the Research / eBay Sold Listings buttons ran
    // past the right edge with a sideways scrollbar): the price field may
    // shrink (min-width:0 — an input never shrinks below its own text width by
    // default) and the row WRAPS, so the buttons drop under the field when
    // there is no room, at any text size.
    body.innerHTML = `
      <div style="padding-top:0.75rem">
        ${_priceCtxHtml}
        <div id="wiz-money-row" style="display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.75rem 1rem">
          <span style="color:var(--text-dim);font-size:1.2rem">$</span>
          <input type="number" id="wiz-input" value="${val}" placeholder="${s.placeholder || '0.00'}" min="0" step="0.01"
            style="flex:1 1 6rem;min-width:0;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:1.1rem"
            oninput="wizard.data['${s.id}']=this.value"
            onkeydown="if(event.key==='Enter')wizardNext()">
          ${_rpBtn}
        </div>
        ${moneyNoteHtml}
        ${(s.optional || (s.worth && !rrWorthRequired())) ? '<div style="font-size:0.75rem;color:var(--text-dim);margin-top:0.5rem">Optional — press Next to skip</div>' : ''}
      </div>`;
    setTimeout(() => { const i = document.getElementById('wiz-input'); if(i) i.focus(); }, 50);

  // S153: yearMade renderer — re-added (was removed S120 as dead code).
  // Fires only when master.yearProd is missing. Captures either a precise
  // year via text input, or an era pick (Pre-war / Postwar / Modern) which
  // saves a representative year so the chip-filter classifier works.
  } else if (s.type === 'yearMade') {
    var _ymVal = wizard.data[s.id] || '';
    var _ymYear = new Date().getFullYear();
    body.innerHTML = ''
      + '<div style="padding-top:0.5rem">'
      +   '<div style="font-size:0.85rem;color:var(--text-dim);margin-bottom:0.7rem;line-height:1.45">'
      +     'We don\'t have a year for this item in the catalog. Enter the year if you know it, or pick an era below.'
      +   '</div>'
      +   '<input type="number" id="wiz-input" value="' + _ymVal + '" placeholder="e.g. 1957" '
      +     'min="1900" max="' + _ymYear + '" '
      +     'style="width:100%;background:var(--bg);border:1px solid var(--border);border-radius:8px;'
      +     'padding:0.75rem 1rem;color:var(--text);font-family:var(--font-body);font-size:1rem;outline:none;box-sizing:border-box" '
      +     'oninput="wizard.data[\'' + s.id + '\']=this.value" '
      +     'onkeydown="if(event.key===\'Enter\')wizardNext()">'
      +   '<div style="margin-top:1.1rem;font-size:0.78rem;font-weight:700;letter-spacing:0.04em;'
      +     'text-transform:uppercase;color:var(--text-dim);margin-bottom:0.5rem">Or pick an era:</div>'
      +   '<div style="display:flex;flex-wrap:wrap;gap:0.5rem">'
      +     '<button type="button" onclick="wizard.data[\'' + s.id + '\']=\'1930\';wizardNext()" '
      +       'style="padding:0.55rem 0.9rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);cursor:pointer;font-family:var(--font-body);font-size:0.85rem;font-weight:600">'
      +     'Pre-war (before 1944)</button>'
      +     '<button type="button" onclick="wizard.data[\'' + s.id + '\']=\'1955\';wizardNext()" '
      +       'style="padding:0.55rem 0.9rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);cursor:pointer;font-family:var(--font-body);font-size:0.85rem;font-weight:600">'
      +     'Postwar (1945\u20131969)</button>'
      +     '<button type="button" onclick="wizard.data[\'' + s.id + '\']=\'1990\';wizardNext()" '
      +       'style="padding:0.55rem 0.9rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);cursor:pointer;font-family:var(--font-body);font-size:0.85rem;font-weight:600">'
      +     'Modern (1970\u2013today)</button>'
      +   '</div>'
      + '</div>';
    setTimeout(function() { var i = document.getElementById('wiz-input'); if (i) i.focus(); }, 50);
  } else if (s.type === 'postwarYear') {
    var _pwCurr = wizard.data[s.id] || '';
    var _pwWrap = document.createElement('div');
    _pwWrap.style.cssText = 'padding-top:0.5rem';
    var _pwHint = document.createElement('div');
    _pwHint.style.cssText = 'font-size:0.78rem;font-weight:600;color:var(--t-link);margin-bottom:0.6rem';
    _pwHint.textContent = 'Tap the year:';
    _pwWrap.appendChild(_pwHint);
    var _pwGrid = document.createElement('div');
    _pwGrid.id = 'postwar-year-grid';
    _pwGrid.style.cssText = 'display:flex;flex-wrap:wrap;gap:0.4rem';
    for (var _y = 1945; _y <= 1969; _y++) {
      (function(yr) {
        var _btn = document.createElement('button');
        var _sel = String(yr) === String(_pwCurr);
        _btn.style.cssText = 'padding:0.45rem 0.7rem;border-radius:8px;font-family:var(--font-mono);font-size:0.88rem;font-weight:600;cursor:pointer;transition:all 0.15s;'
          + (_sel ? 'border:2px solid var(--accent);background:rgba(232,64,28,0.15);color:var(--t-accent)'
                  : 'border:1.5px solid var(--border);background:var(--surface2);color:var(--text-mid)');
        _btn.textContent = yr;
        _btn.onclick = function() {
          wizard.data[s.id] = String(yr);
          document.querySelectorAll('#postwar-year-grid button').forEach(function(b) {
            var isSel = b.textContent === String(yr);
            b.style.border = isSel ? '2px solid var(--accent)' : '1.5px solid var(--border)';
            b.style.background = isSel ? 'rgba(232,64,28,0.15)' : 'var(--surface2)';
            b.style.color = isSel ? 'var(--t-accent)' : 'var(--text-mid)';
          });
          setTimeout(function() { wizardNext(); }, 120);
        };
        _pwGrid.appendChild(_btn);
      })(_y);
    }
    _pwWrap.appendChild(_pwGrid);
    body.innerHTML = '';
    body.appendChild(_pwWrap);
    // Hide Next — year buttons auto-advance
    var _pwNb = document.getElementById('wizard-next-btn');
    if (_pwNb) _pwNb.style.display = 'none';

  } else if (s.type === 'date') {
    // v0.9.749 (Brad): "Date listed" defaults to TODAY (user can change it) —
    // same for recording a sale date. Stamp wizard.data too so Next keeps it.
    if (!wizard.data[s.id] && (s.id === 'dateListed' || s.id === 'dateSold')) {
      wizard.data[s.id] = rrToday();   // v0.9.2044: the one today (config.js)
    }
    const val = wizard.data[s.id] || '';
    body.innerHTML = `
      <div style="padding-top:0.75rem">
        <div style="position:relative;display:flex;align-items:center">
          <input type="date" id="wiz-input" value="${val}"
            style="width:100%;background:var(--bg);border:1px solid var(--border);border-radius:8px;
            padding:0.75rem 3rem 0.75rem 1rem;color:var(--text);font-family:var(--font-body);font-size:1rem;outline:none;
            color-scheme:dark;"
            oninput="wizard.data['${s.id}']=this.value">
          <button type="button" onclick="event.preventDefault();event.stopPropagation();rrOpenDatePicker('wiz-input');" title="Open calendar"
            style="position:absolute;right:0.5rem;cursor:pointer;font-size:1.15rem;color:var(--accent2);background:none;border:none;padding:0.4rem;line-height:1;touch-action:manipulation">📅</button>
        </div>
        ${s.note && s.note(wizard.data) ? `<div style="font-size:0.8rem;color:var(--accent2);margin-top:0.6rem;padding:0.5rem 0.75rem;background:rgba(201,146,42,0.1);border-radius:6px">${s.note(wizard.data)}</div>` : ''}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:0.5rem">Optional — press Next to skip</div>
      </div>`;

  } else if (s.type === 'setMatch') {
    const itemNum = (wizard.data.itemNum || '').trim();
    const partner = getSetPartner(itemNum);
    const unitType = itemNum.endsWith('C') ? 'B unit' : 'A unit';
    const current = wizard.data.setMatch || '';

    // Check if user already owns a unit from this set
    const baseNum = itemNum.endsWith('C') ? itemNum.slice(0,-1) : itemNum;
    const ownedPartner = Object.values(state.personalData).find(pd =>
      pd.itemNum === baseNum || pd.itemNum === baseNum + 'C'
    );

    const smContainer = document.createElement('div');
    smContainer.style.cssText = 'padding-top:0.5rem';

    const intro = document.createElement('div');
    intro.style.cssText = 'font-size:0.85rem;color:var(--text-dim);margin-bottom:1rem';
    intro.textContent = 'This is a ' + unitType + ' that can be part of a multi-unit diesel set' + (partner ? ' (partner: ' + partner + ')' : '') + '.';
    smContainer.appendChild(intro);

    const opts = [
      { val: 'set-now',   icon: '', label: 'Adding as a set now',        desc: 'Walk through all units together' },   // v0.9.1434: train icons purged
      { val: 'link',      icon: '🔗',   label: 'Link to unit already owned', desc: ownedPartner ? 'Found: ' + ownedPartner.itemNum + ' in your collection' : 'Assign same Set ID as existing unit', disabled: !ownedPartner },
      { val: 'standalone',icon: '',   label: 'Standalone / no set',        desc: 'Save this unit by itself' },
    ];

    opts.forEach(function(opt) {
      const btn = document.createElement('button');
      const sel = current === opt.val;
      btn.style.cssText = 'text-align:left;padding:0.85rem 1rem;border-radius:10px;cursor:pointer;width:100%;margin-bottom:0.5rem;'
        + 'border:2px solid ' + (sel ? 'var(--accent)' : 'var(--border)') + ';'
        + 'background:' + (sel ? 'rgba(232,64,28,0.12)' : 'var(--surface2)') + ';'
        + 'color:' + (opt.disabled ? 'var(--text-dim)' : 'var(--text)') + ';font-family:var(--font-body)';
      btn.disabled = opt.disabled;
      btn.onclick = function() {
        wizard.data.setMatch = opt.val;
        if (opt.val === 'set-now') {
          wizard.data._setId = genSetId(baseNum);
          wizard.data.unit2ItemNum = partner || baseNum + 'C';
          wizard.data.unit3ItemNum = wizard.data.itemNum; // ABA: third unit = same A number
        }
        if (opt.val === 'link' && ownedPartner) {
          wizard.data._setId = ownedPartner.setId || genSetId(baseNum);
        }
        renderWizardStep();
      };
      const top = document.createElement('div');
      top.style.cssText = 'display:flex;align-items:center;gap:0.75rem';
      const iconEl = document.createElement('span');
      iconEl.style.cssText = 'font-size:1.3rem';
      iconEl.textContent = opt.icon;
      const labelEl = document.createElement('div');
      labelEl.innerHTML = '<div style="font-weight:600;color:' + (sel?'var(--t-accent)':'inherit') + '">' + opt.label + '</div>'
        + '<div style="font-size:0.78rem;color:var(--text-dim)">' + opt.desc + '</div>';
      top.appendChild(iconEl);
      top.appendChild(labelEl);
      btn.appendChild(top);
      smContainer.appendChild(btn);
    });

    // Set type selector (AA/AB/ABA) — only show when 'set-now' selected
    if (current === 'set-now') {
      const typeDiv = document.createElement('div');
      typeDiv.style.cssText = 'margin-top:0.75rem;padding:0.75rem;background:var(--bg);border-radius:8px;border:1px solid var(--border)';
      typeDiv.innerHTML = '<div style="font-size:0.78rem;color:var(--text-dim);margin-bottom:0.5rem">What type of set?</div>';
      const btnRow = document.createElement('div');
      btnRow.style.cssText = 'display:flex;gap:0.5rem';
      ['AA','AB','ABA'].forEach(function(t) {
        const tb = document.createElement('button');
        const tsel = wizard.data.setType === t;
        tb.style.cssText = 'flex:1;padding:0.5rem;border-radius:7px;font-weight:600;cursor:pointer;font-family:var(--font-head);'
          + 'border:2px solid ' + (tsel?'var(--accent2)':'var(--border)') + ';'
          + 'background:' + (tsel?'rgba(201,146,42,0.15)':'var(--surface2)') + ';'
          + 'color:' + (tsel?'var(--accent2)':'var(--text-mid)');
        tb.textContent = t;
        tb.onclick = function() { wizard.data.setType = t; renderWizardStep(); };
        btnRow.appendChild(tb);
      });
      typeDiv.appendChild(btnRow);
      smContainer.appendChild(typeDiv);
    }

    const hint = document.createElement('div');
    hint.style.cssText = 'font-size:0.75rem;color:var(--text-dim);margin-top:0.75rem';
    hint.textContent = 'Optional — press Next to skip';
    smContainer.appendChild(hint);

    body.innerHTML = '';
    body.appendChild(smContainer);

  } else if (s.type === 'setUnit2Num') {
    // Pre-filled unit number — let user confirm or change
    const isUnit3 = !!s.unit3;
    const field = isUnit3 ? 'unit3ItemNum' : 'unit2ItemNum';
    const curr = wizard.data[field] || '';
    const label = isUnit3
      ? 'Third unit item number (second A unit — edit if needed)'
      : 'Second unit item number (pre-filled from partner — edit if needed)';
    body.innerHTML = '<div style="padding-top:0.75rem">'
      + '<div style="font-size:0.82rem;color:var(--text-dim);margin-bottom:0.5rem">' + label + '</div>'
      + '<input type="text" id="wiz-unit-num" value="' + curr + '" autocomplete="off" '
      + 'style="width:100%;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.75rem 1rem;color:var(--text);font-family:var(--font-body);font-size:1rem;outline:none" '
      + 'oninput="wizard.data[\'' + field + '\']=this.value; updateUnitNumSuggestions(this.value,\'' + field + '\')" '
      + 'onkeydown="handleUnitNumKey(event)">'
      + '<div id="wiz-unit-suggestions" style="display:none;flex-direction:column;gap:2px;margin-top:4px;max-height:200px;overflow-y:auto;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:4px"></div>'
      + '</div>';
    setTimeout(function() {
      const i = document.getElementById('wiz-unit-num');
      if (i) { i.focus(); if (i.value) updateUnitNumSuggestions(i.value, field); }
    }, 50);

  } else if (s.type === 'divider') {
    const sub = s.subtitle ? s.subtitle(wizard.data) : '';
    body.innerHTML = '<div style="padding-top:1rem;text-align:center">'
      + '<div style="font-size:0.95rem;color:var(--text-dim);line-height:1.6;max-width:340px;margin:0 auto">' + sub + '</div>'
      + '</div>';

  } else if (s.type === 'tenderMatch') {
    const tmItemNum = (wizard.data.itemNum || '').trim();
    const tmTenders = getMatchingTenders(tmItemNum);
    const tmLocos   = getMatchingLocos(tmItemNum);
    const tmIsTend  = tmLocos.length > 0;
    const tmCandidates = tmIsTend ? tmLocos : tmTenders;
    const tmRole    = tmIsTend ? 'locomotive' : 'tender';
    const tmCurrent = wizard.data.tenderMatch || '';
    const tmIntro   = tmIsTend
      ? ('This tender (' + tmItemNum + ') pairs with the following locomotive(s):')
      : ('This steam engine (' + tmItemNum + ') pairs with the following tender(s):');

    const tmContainer = document.createElement('div');
    tmContainer.style.cssText = 'padding-top:0.5rem';

    const tmIntroEl = document.createElement('div');
    tmIntroEl.style.cssText = 'font-size:0.85rem;color:var(--text-dim);margin-bottom:1rem';
    tmIntroEl.textContent = tmIntro;
    tmContainer.appendChild(tmIntroEl);

    tmCandidates.forEach(function(num) {
      const masterItem = findMaster(num, '', (typeof _wizMasterPrefer === 'function') ? _wizMasterPrefer() : null);   // v0.9.1483: hints
      const desc = masterItem ? (masterItem.roadName || masterItem.description || _typeLabel(masterItem) || '') : '';
      const owned = Object.values(state.personalData).find(function(pd) { return pd.itemNum === num; });
      const sel = tmCurrent === num;

      const btn = document.createElement('button');
      btn.style.cssText = 'text-align:left;padding:0.85rem 1rem;border-radius:10px;cursor:pointer;width:100%;margin-bottom:0.5rem;'
        + 'border:2px solid ' + (sel ? 'var(--accent)' : 'var(--border)') + ';'
        + 'background:' + (sel ? 'rgba(232,64,28,0.12)' : 'var(--surface2)') + ';'
        + 'color:var(--text);font-family:var(--font-body)';
      btn.onclick = function() { wizard.data.tenderMatch = num; renderWizardStep(); };

      const topRow = document.createElement('div');
      topRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between';

      const numSpan = document.createElement('span');
      numSpan.style.cssText = 'font-family:var(--font-head);font-size:1.2rem;color:' + (sel ? 'var(--t-accent)' : 'var(--text)');
      numSpan.textContent = num;   // v0.9.1434: train icons purged
      topRow.appendChild(numSpan);

      if (owned) {
        const badge = document.createElement('span');
        badge.style.cssText = 'font-size:0.7rem;color:var(--accent2);border:1px solid var(--accent2);padding:0.15rem 0.5rem;border-radius:4px';
        badge.textContent = '✓ In Collection';
        topRow.appendChild(badge);
      }
      btn.appendChild(topRow);

      if (desc) {
        const descEl = document.createElement('div');
        descEl.style.cssText = 'font-size:0.8rem;color:var(--text-dim);margin-top:0.2rem';
        descEl.textContent = desc;
        btn.appendChild(descEl);
      }
      tmContainer.appendChild(btn);
    });

    const noneBtn = document.createElement('button');
    noneBtn.style.cssText = 'text-align:left;padding:0.75rem 1rem;border-radius:10px;cursor:pointer;width:100%;'
      + 'border:2px solid var(--border);background:' + (tmCurrent === 'none' ? 'var(--surface2)' : 'transparent') + ';'
      + 'color:var(--text-dim);font-family:var(--font-body);font-size:0.85rem';
    noneBtn.textContent = 'No matching ' + tmRole + ' / not applicable';
    noneBtn.onclick = function() { wizard.data.tenderMatch = 'none'; renderWizardStep(); };
    tmContainer.appendChild(noneBtn);

    const tmHint = document.createElement('div');
    tmHint.style.cssText = 'font-size:0.75rem;color:var(--text-dim);margin-top:0.75rem';
    tmHint.textContent = 'Optional — press Next to skip';
    tmContainer.appendChild(tmHint);

    body.innerHTML = '';
    body.appendChild(tmContainer);

  } else if (s.type === 'setComponents') {
    // ── Phase management ──────────────────────────────────────────
    // _setPhase: 'identify' | 'detail'
    // _setDetailIdx: index into the final item list for detail walkthrough
    if (!wizard.data._setPhase) wizard.data._setPhase = 'identify';
    const phase = wizard.data._setPhase;

    const _setLoco      = (wizard.data.set_loco || '').trim().toUpperCase();
    const _enteredNums  = wizard.data._enteredNums || (_setLoco ? [_setLoco] : []);
    if (!wizard.data._enteredNums) wizard.data._enteredNums = _enteredNums;

    const _resolvedSet  = wizard.data._resolvedSet || null;
    const _dismissed    = wizard.data._dismissedSets || [];
    const _compData     = wizard.data.set_componentData || {};
    if (!wizard.data.set_componentData) wizard.data.set_componentData = {};

    body.innerHTML = '';

    // ── PHASE 1: IDENTIFY ─────────────────────────────────────────
    if (phase === 'identify') {

      // Resolved set banner
      if (_resolvedSet) {
        const hdr = document.createElement('div');
        hdr.style.cssText = 'background:rgba(46,204,113,0.1);border:1.5px solid #2ecc71;border-radius:10px;padding:0.7rem 1rem;margin-bottom:0.75rem;display:flex;align-items:center;justify-content:space-between';
        hdr.innerHTML = `<div>
          <div style="font-size:0.68rem;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--t-green)">Set Identified ✓</div>
          <div style="font-size:0.92rem;color:var(--text);font-weight:600">${_resolvedSet.setNum}${_resolvedSet.setName ? ' — ' + _resolvedSet.setName : ''}</div>
          <div style="font-size:0.75rem;color:var(--text-dim)">${_resolvedSet.year||''} ${_resolvedSet.gauge||''} · ${_resolvedSet.items.length} components</div>
        </div>
        <button onclick="wizard.data._resolvedSet=null;wizard.data.set_num='';renderWizardStep()" style="border:none;background:none;color:var(--text-dim);cursor:pointer;font-size:1.1rem" title="Clear">✕</button>`;
        body.appendChild(hdr);
      }

      // Items entered so far
      if (_enteredNums.length) {
        const listHdr = document.createElement('div');
        listHdr.style.cssText = 'font-size:0.72rem;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--text-dim);margin-bottom:0.4rem';
        listHdr.textContent = 'Items entered:';
        body.appendChild(listHdr);
        const listWrap = document.createElement('div');
        listWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.75rem';
        _enteredNums.forEach(n => {
          const chip = document.createElement('div');
          chip.style.cssText = 'display:flex;align-items:center;gap:0.3rem;background:var(--surface2);border:1px solid var(--border);border-radius:20px;padding:0.25rem 0.6rem 0.25rem 0.75rem';
          chip.innerHTML = `<span style="font-family:var(--font-mono);font-size:0.82rem;color:var(--t-accent);font-weight:600">${n}</span>
            <button aria-label="Remove this number" onclick="window._setRemoveEntered('${n}')" style="border:none;background:none;color:var(--text-dim);cursor:pointer;font-size:0.9rem;line-height:1;padding:0">×</button>`;
          listWrap.appendChild(chip);
        });
        body.appendChild(listWrap);
      }

      // Add item input
      // 2026-11-08 setlayout: min-width:0 lets the box shrink — without it a
      // text box keeps its natural width and, on a 360-wide phone, pushed the
      // Add button 12px past the edge (tests/setlayout_tests.js F).
      const addRow = document.createElement('div');
      addRow.style.cssText = 'display:flex;gap:0.5rem;margin-bottom:0.75rem';
      addRow.innerHTML = `
        <input id="set-id-input" type="text" placeholder="Enter item # (e.g. 736, 6357, 1033)" autocomplete="off"
          style="flex:1;min-width:0;padding:0.65rem 0.9rem;border-radius:9px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-mono);font-size:0.92rem;text-transform:uppercase"
          onkeydown="if(event.key==='Enter'){event.preventDefault();window._setAddEntered();}">
        <button onclick="window._setAddEntered()" style="padding:0.65rem 1rem;border-radius:9px;border:none;background:#1e3a5f;color:white;font-family:var(--font-body);font-weight:600;cursor:pointer">Add</button>`;
      body.appendChild(addRow);

      // v0.9.1234 (Brad): "need a research button for the set add". Hidden
      // until there is something to search — a button that opens an empty
      // search is worse than no button.
      const _resLabel = (typeof window._wizResearchSetLabel === 'function')
        ? window._wizResearchSetLabel() : '';
      if (_resLabel) {
        const resRow = document.createElement('div');
        resRow.style.cssText = 'margin-bottom:0.75rem';
        resRow.innerHTML = '<button type="button" onclick="window._wizResearchSet()" '
          + 'style="width:100%;padding:0.55rem 0.9rem;border-radius:9px;border:1.5px solid var(--green);'
          + 'background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 12%, var(--bg-card));color:var(--green);font-family:var(--font-body);'
          + 'font-weight:700;font-size:0.85rem;cursor:pointer">' + _resLabel + '</button>';
        body.appendChild(resRow);
      }

      // Suggestions
      const _allEntered = _enteredNums;
      // 2026-11-03: "My Own Set" from the Add list — no Lionel set guesses.
      const _suggestions = (_allEntered.length >= 1 && !wizard.data._ownSet)
        ? suggestSets(_allEntered).filter(sg => !_dismissed.includes(sg.setNum))
        : [];
      wizard.data._suggestions_cache = _suggestions; // for inline button onclick refs

      if (!_resolvedSet && _suggestions.length) {
        const sugHdr = document.createElement('div');
        sugHdr.style.cssText = 'font-size:0.72rem;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--t-orange);margin-bottom:0.4rem';
        sugHdr.textContent = _suggestions.length === 1 ? '🎁 Possible set match:' : '🎁 Possible set matches:';
        body.appendChild(sugHdr);
        _suggestions.slice(0, 4).forEach((sg, i) => {
          const card = document.createElement('div');
          card.style.cssText = `background:${i===0?'rgba(230,126,34,0.1)':'var(--surface2)'};border:${i===0?'1.5px solid #e67e22':'1px solid var(--border)'};border-radius:10px;padding:0.65rem 0.85rem;margin-bottom:0.4rem;cursor:pointer`;
          // sg is the exact scored variant row — resolve it directly, no disambiguation needed
          card.onclick = () => {
            wizard.data._resolvedSet = sg;
            wizard.data.set_num = sg.setNum;
            window._resolveSetAndAdvance();
          };
          card.innerHTML = `
            <div style="display:flex;align-items:flex-start;gap:0.5rem">
              <div style="flex:1">
                <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap">
                  <span style="font-family:var(--font-mono);font-size:0.9rem;font-weight:700;color:${i===0?'var(--t-orange)':'var(--t-accent)'}">${sg.setNum}</span>
                  ${sg.setName ? `<span style="font-size:0.8rem;color:var(--text-mid)">${sg.setName}</span>` : ''}
                  ${sg.year ? `<span style="font-size:0.72rem;color:var(--text-dim)">${sg.year}</span>` : ''}
                </div>
                <div style="margin-top:0.35rem;display:flex;flex-wrap:wrap;gap:0.25rem">
                  ${sg.items.map(n => {
                    const isEntered = _enteredNums.some(e => normalizeItemNum(e) === normalizeItemNum(n) || baseItemNum(e) === baseItemNum(n));
                    return `<span style="font-family:var(--font-mono);font-size:0.72rem;padding:1px 6px;border-radius:4px;border:1px solid ${isEntered?'#2ecc71':'var(--border)'};background:${isEntered?'rgba(46,204,113,0.15)':'var(--surface)'};color:${isEntered?'var(--t-green)':'var(--text-dim)'};font-weight:${isEntered?'700':'400'}">${n}</span>`;
                  }).join('')}
                  ${sg.alts.length ? sg.alts.map(n => {
                    const isEntered = _enteredNums.some(e => normalizeItemNum(e) === normalizeItemNum(n) || baseItemNum(e) === baseItemNum(n));
                    return `<span style="font-family:var(--font-mono);font-size:0.72rem;padding:1px 6px;border-radius:4px;border:1px solid ${isEntered?'#e67e22':'var(--border)'};background:${isEntered?'rgba(230,126,34,0.12)':'var(--surface)'};color:${isEntered?'var(--t-orange)':'var(--text-dim)'};font-style:italic" title="Alternate">${n}</span>`;
                  }).join('') : ''}
                </div>
              </div>
              <button onclick="event.stopPropagation();wizard.data._resolvedSet=wizard.data._suggestions_cache?.[${i}];wizard.data.set_num='${sg.setNum}';renderWizardStep();" style="flex-shrink:0;padding:0.35rem 0.75rem;border-radius:8px;border:1.5px solid ${i===0?'#e67e22':'var(--border)'};background:${i===0?'#e67e2222':'var(--surface)'};color:${i===0?'var(--t-orange)':'var(--text-dim)'};font-size:0.78rem;font-weight:600;cursor:pointer;white-space:nowrap">This is mine</button>
            </div>`;
          body.appendChild(card);
        });
        // Dismiss link
        if (_suggestions.length) {
          const noMatch = document.createElement('div');
          noMatch.style.cssText = 'text-align:center;margin-top:0.25rem';
          noMatch.innerHTML = `<button onclick="window._dismissAllSugg()" style="border:none;background:none;color:var(--text-dim);font-size:0.78rem;cursor:pointer;text-decoration:underline">None of these match</button>`;
          body.appendChild(noMatch);
        }
      }

      // Auto-advance helper: build final items and advance when set is resolved
      window._resolveSetAndAdvance = () => {
        // v0.9.1122: repeats in the catalog's own list are real cars.
        const _finalItems = _rrBuildSetItems(wizard.data._resolvedSet, wizard.data._enteredNums || []);
        wizard.data._setFinalItems = _finalItems;
        wizard.data._setItemIndex = 0;
        wizard.data._setGroupId = 'SET-' + ((wizard.data._resolvedSet && wizard.data._resolvedSet.setNum) || 'UNK') + '-' + Date.now();
        wizard.data._setItemsSaved = [];
        wizard.data._setAddedKeys = [];   // 2026-11-08 (setfix): what this walk adds — Cancel deletes only these
        wizard.data._setAdopted = [];     // 2026-11-08 (setfix): pieces you had that this walk linked in — Cancel puts them back
        wizardAdvance();
      };

      // Continue button — shown once set identified OR user has ≥1 item and no suggestions
      // 2026-11-03 (GROUP_EXISTING item 7): a preset own set ("My Own Set" on the
      // Add list) continues with any number of pieces, even none — the own-set
      // step is next. Same button, same way on (_startOwnSet).
      const _ownPreset = !!wizard.data._ownSet && !_resolvedSet;
      const canContinue = _resolvedSet || (_enteredNums.length >= 1) || _ownPreset;
      if (canContinue) {
        const contBtn = document.createElement('button');
        if (!_resolvedSet) contBtn.id = 'set-own-continue';   // 2026-11-03: the own-set way on (tests find it by id)
        contBtn.style.cssText = 'width:100%;margin-top:0.75rem;padding:0.85rem;border-radius:10px;border:none;background:' + (_resolvedSet ? '#1e3a5f' : 'var(--surface2)') + ';color:' + (_resolvedSet ? 'white' : 'var(--text-mid)') + ';font-family:var(--font-body);font-size:0.92rem;font-weight:600;cursor:pointer';
        // 2026-11-03 (PLAN_2026-11-03_OWN_SETS): no catalog set picked = the
        // collector's own set — ONE way on, through the "tell us about it" form
        // (the old "Continue without set ID" saved a nameless set My Sets never showed).
        contBtn.textContent = _resolvedSet
          ? `Continue — add details for ${_resolvedSet.items.length} items →`
          : String(RR_OWN_SETS.continueBtn).replace('{n}', _enteredNums.length).replace('{s}', _enteredNums.length !== 1 ? 's' : '');
        contBtn.onclick = () => {
          if (!_resolvedSet) { window._startOwnSet(); return; }
          // Build final item list from resolved set + manually entered items.
          // v0.9.1122: same shared builder — a set that lists a number twice
          // (1562W's two 2442 Vista Domes) walks it twice.
          const _finalItems = _rrBuildSetItems(_resolvedSet, _enteredNums);
          wizard.data._setFinalItems = _finalItems;
          wizard.data._setItemIndex = 0;
          wizard.data._setGroupId = 'SET-' + ((_resolvedSet && _resolvedSet.setNum) || 'UNK') + '-' + Date.now();
          wizard.data._setItemsSaved = [];
          wizard.data._setAddedKeys = [];   // 2026-11-08 (setfix): what this walk adds — Cancel deletes only these
          wizard.data._setAdopted = [];     // 2026-11-08 (setfix): pieces you had that this walk linked in — Cancel puts them back
          // Advance past setComponents to set_entryMode
          wizardAdvance();
        };
        body.appendChild(contBtn);
      }

      // "My set isn't listed" — shown whenever no set is confirmed yet (2026-11-03:
      // and no items are entered — with items, the button above is that way on;
      // a preset own set from the Add list always has the button, so no link)
      if (!_resolvedSet && !canContinue) {
        const _ownRow = document.createElement('div');
        _ownRow.style.cssText = 'text-align:center;margin-top:0.5rem';
        _ownRow.innerHTML = '<button onclick="window._startOwnSet()" style="border:none;background:none;color:var(--text-dim);font-size:0.78rem;cursor:pointer;text-decoration:underline;font-family:var(--font-body)">My set isn’t listed</button>';
        body.appendChild(_ownRow);
      }

      // Wire up identify-phase callbacks
      window._setAddEntered = () => {
        const inp = document.getElementById('set-id-input');
        const val = (inp ? inp.value : '').trim().toUpperCase().replace(/\s+/g,'');
        if (!val) return;
        if (!wizard.data._enteredNums) wizard.data._enteredNums = [];
        if (!wizard.data._enteredNums.includes(val)) wizard.data._enteredNums.push(val);
        renderWizardStep();
      };
      window._setRemoveEntered = (n) => {
        wizard.data._enteredNums = (wizard.data._enteredNums||[]).filter(x => x !== n);
        renderWizardStep();
      };
      window._confirmSetMatch = (setNum, variantIdx, era) => {
        let allVariants = state.setData.filter(s => s.setNum === setNum);
        // 2026-11-15 (prewarsets): a set list is kept per era — when the caller
        // knows the era, only that era's versions of the number are offered.
        if (era && typeof rrSetEra === 'function') { const _ofEra = allVariants.filter(s => rrSetEra(s) === era); if (_ofEra.length) allVariants = _ofEra; }
        if (!allVariants.length) return;

        // If a specific variant was passed or only one exists, resolve directly
        if (variantIdx !== undefined) {
          const v = allVariants[variantIdx];
          wizard.data._resolvedSet = v;
          wizard.data.set_num = v.setNum;
          window._resolveSetAndAdvance();
          return;
        }
        if (allVariants.length === 1) {
          wizard.data._resolvedSet = allVariants[0];
          wizard.data.set_num = allVariants[0].setNum;
          window._resolveSetAndAdvance();
          return;
        }

        // Multiple variants — show disambiguation overlay
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:9999;display:flex;align-items:flex-end;justify-content:center;padding:0';
        const sheet = document.createElement('div');
        sheet.style.cssText = 'background:var(--surface);border-radius:16px 16px 0 0;padding:1.25rem;width:100%;max-width:520px;max-height:80vh;max-height:80dvh;overflow-y:auto';
        sheet.innerHTML = `<div style="font-family:var(--font-head);font-size:0.65rem;font-weight:700;letter-spacing:0.15em;text-transform:uppercase;color:var(--text-dim);text-align:center;margin-bottom:0.75rem">Set ${setNum} — Which version?</div>`;

        const _entered = wizard.data._enteredNums || [];
        allVariants.forEach((v, vi) => {
          const btn = document.createElement('button');
          btn.style.cssText = 'display:flex;flex-direction:column;align-items:flex-start;gap:0.3rem;width:100%;padding:0.75rem 0.9rem;border-radius:10px;border:1px solid var(--border);background:var(--surface2);margin-bottom:0.4rem;cursor:pointer;text-align:left;font-family:var(--font-body)';
          btn.onmouseenter = () => btn.style.border = '1px solid #e67e22';
          btn.onmouseleave = () => btn.style.border = '1px solid var(--border)';

          const chips = v.items.map(n => {
            const matched = _entered.some(e => normalizeItemNum(e) === normalizeItemNum(n));
            return `<span style="font-family:var(--font-mono);font-size:0.7rem;padding:1px 6px;border-radius:4px;border:1px solid ${matched?'#2ecc71':'var(--border)'};background:${matched?'rgba(46,204,113,0.15)':'var(--surface)'};color:${matched?'var(--t-green)':'var(--text-dim)'};font-weight:${matched?'700':'400'}">${n}</span>`;
          }).join('');
          const altChips = v.alts.length ? v.alts.map(n => {
            const matched = _entered.some(e => normalizeItemNum(e) === normalizeItemNum(n));
            return `<span style="font-family:var(--font-mono);font-size:0.7rem;padding:1px 6px;border-radius:4px;border:1px solid ${matched?'#e67e22':'rgba(230,126,34,0.3)'};background:${matched?'rgba(230,126,34,0.12)':'var(--surface)'};color:${matched?'var(--t-orange)':'var(--text-dim)'};font-style:italic">${n}</span>`;
          }).join('') : '';

          btn.innerHTML = `
            <div style="font-size:0.78rem;color:var(--text-dim)">${v.year || 'Year unknown'}${v.gauge ? ' · ' + v.gauge : ''}${v.price ? ' · ' + v.price : ''}</div>
            <div style="display:flex;flex-wrap:wrap;gap:0.2rem">${chips}${altChips}</div>`;
          btn.onclick = () => { overlay.remove(); window._confirmSetMatch(setNum, vi, era); };   // 2026-11-15: the same era, so the index means the same list
          sheet.appendChild(btn);
        });

        const cancel = document.createElement('button');
        cancel.style.cssText = 'width:100%;padding:0.65rem;border-radius:10px;border:none;background:none;color:var(--text-dim);font-family:var(--font-body);font-size:0.85rem;cursor:pointer;margin-top:0.25rem';
        cancel.textContent = 'Cancel';
        cancel.onclick = () => overlay.remove();
        sheet.appendChild(cancel);
        overlay.appendChild(sheet);
        bindOverlayClose(overlay, function() { overlay.remove(); });
        document.body.appendChild(overlay);
      };
      window._dismissAllSugg = () => {
        const sug = suggestSets(wizard.data._enteredNums||[]).filter(sg => !(wizard.data._dismissedSets||[]).includes(sg.setNum));
        if (!wizard.data._dismissedSets) wizard.data._dismissedSets = [];
        sug.forEach(sg => wizard.data._dismissedSets.push(sg.setNum));
        renderWizardStep();
      };
      window._startOwnSet = () => {
        wizard.data._ownSet = true;
        // Pre-fill set number from whatever the user typed (if anything)
        if (!wizard.data._ownSetNum && wizard.data.set_num) wizard.data._ownSetNum = wizard.data.set_num;
        // Carry any manually entered item numbers as the set's item list
        wizard.data._setFinalItems = [...(wizard.data._enteredNums || [])];
        wizard.data._setItemIndex  = 0;
        wizard.data._setGroupId    = 'OWN-' + Date.now();
        wizard.data._setItemsSaved = [];
        wizard.data._setAddedKeys = [];   // 2026-11-08 (setfix): what this walk adds — Cancel deletes only these
        wizard.data._setAdopted = [];     // 2026-11-08 (setfix): pieces you had that this walk linked in — Cancel puts them back
        wizardAdvance();
      };

    // ── PHASE 2: DETAIL ───────────────────────────────────────────
    } else {
      const _resolvedSet2 = wizard.data._resolvedSet;
      // Build final item list: set items (deduped) + manually entered not in set
      const _setItems = _resolvedSet2
        ? [...new Map(_resolvedSet2.items.map(x=>[normalizeItemNum(x),x])).values()]
        : [];
      const _setAlts  = _resolvedSet2 ? _resolvedSet2.alts : [];
      const _allKnown = [..._setItems, ..._setAlts];
      const _manuals  = (wizard.data._enteredNums||[]).filter(n => !_allKnown.some(k => normalizeItemNum(k)===normalizeItemNum(n)));
      const _allItems = [..._setItems, ..._setAlts.filter(a => {
        // Only include alt if user entered it or has it
        const n = normalizeItemNum(a);
        return (wizard.data._enteredNums||[]).some(e=>normalizeItemNum(e)===n) || (_compData[a]||{}).have === true;
      }), ..._manuals];

      const idx  = wizard.data._setDetailIdx || 0;
      const item = _allItems[idx];
      const total = _allItems.length;

      if (!item) {
        // All done — show summary
        const owned = _allItems.filter(n => (_compData[n]||{}).have === true);
        const sumDiv = document.createElement('div');
        sumDiv.style.cssText = 'text-align:center;padding:1rem 0';
        sumDiv.innerHTML = `<div style="font-size:2rem;margin-bottom:0.5rem">✅</div>
          <div style="font-size:1rem;font-weight:700;color:var(--text)">All ${total} items reviewed</div>
          <div style="font-size:0.85rem;color:var(--text-mid);margin-top:0.25rem">${owned.length} item${owned.length!==1?'s':''} will be saved to your collection</div>
          <button onclick="wizard.data._setDetailIdx=${total-1};renderWizardStep()" style="margin-top:0.75rem;padding:0.5rem 1rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text-dim);font-size:0.82rem;cursor:pointer">← Back</button>`;
        body.appendChild(sumDiv);
      } else {
        const comp   = _compData[item] || {};
        const master = state.masterData.find(m => normalizeItemNum(m.itemNum) === normalizeItemNum(item));
        const isAlt  = _setAlts.some(a => normalizeItemNum(a) === normalizeItemNum(item));
        const isManual = _manuals.some(n => normalizeItemNum(n) === normalizeItemNum(item));
        const preOwned = (wizard.data._enteredNums||[]).some(n => normalizeItemNum(n) === normalizeItemNum(item));

        // Progress
        const prog = document.createElement('div');
        prog.style.cssText = 'display:flex;align-items:center;gap:0.75rem;margin-bottom:0.75rem';
        prog.innerHTML = `<div style="flex:1;height:4px;background:var(--surface2);border-radius:2px">
          <div style="height:4px;background:var(--accent);border-radius:2px;width:${Math.round((idx/total)*100)}%;transition:width 0.3s"></div>
        </div>
        <span style="font-size:0.72rem;color:var(--text-dim);white-space:nowrap">${idx+1} of ${total}</span>`;
        body.appendChild(prog);

        // Item header
        const itemHdr = document.createElement('div');
        itemHdr.style.cssText = 'background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:0.75rem 1rem;margin-bottom:0.75rem';
        itemHdr.innerHTML = `
          <div style="display:flex;align-items:center;gap:0.6rem">
            <span style="font-family:var(--font-mono);font-size:1.05rem;font-weight:700;color:var(--t-accent)">${item}</span>
            ${isAlt ? '<span style="font-size:0.62rem;background:#e67e2222;color:var(--t-orange);border-radius:4px;padding:1px 6px;font-weight:700">ALTERNATE</span>' : ''}
            ${isManual ? '<span style="font-size:0.62rem;background:rgba(52,152,219,0.15);color:var(--t-info);border-radius:4px;padding:1px 6px;font-weight:700">ADDED BY YOU</span>' : ''}
          </div>
          ${master ? `<div style="font-size:0.82rem;color:var(--text-mid);margin-top:0.2rem">${[master.roadName, master.description].filter(Boolean).join(' · ')}</div>` : ''}
          ${master && master.itemType ? `<div style="font-size:0.7rem;color:var(--text-dim);margin-top:0.1rem">${_typeLabel(master)}${master.yearProd?' · '+master.yearProd:''}</div>` : ''}`;
        body.appendChild(itemHdr);

        // Have / No
        const haveRow = document.createElement('div');
        haveRow.style.cssText = 'display:flex;gap:0.6rem;margin-bottom:0.75rem';
        haveRow.innerHTML = `
          <button onclick="window._detailHave('${item}',true)" style="flex:1;padding:0.85rem;border-radius:10px;border:2px solid ${comp.have===true?'#2ecc71':'var(--border)'};background:${comp.have===true?'rgba(46,204,113,0.18)':'var(--surface2)'};color:${comp.have===true?'var(--t-green)':'var(--text-mid)'};font-family:var(--font-body);font-size:0.92rem;font-weight:600;cursor:pointer">✓ I have it</button>
          <button onclick="window._detailHave('${item}',false)" style="flex:1;padding:0.85rem;border-radius:10px;border:2px solid ${comp.have===false?'var(--accent)':'var(--border)'};background:${comp.have===false?'rgba(232,64,28,0.12)':'var(--surface2)'};color:${comp.have===false?'var(--t-accent)':'var(--text-mid)'};font-family:var(--font-body);font-size:0.92rem;font-weight:600;cursor:pointer">✗ Don't have it</button>`;
        body.appendChild(haveRow);

        // Detail fields (if have)
        if (comp.have === true) {
          // Condition
          const condDiv = document.createElement('div');
          condDiv.style.cssText = 'margin-bottom:0.65rem';
          condDiv.innerHTML = `<div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.08em;font-weight:700;margin-bottom:0.4rem">Condition</div>
            <div class="rr-cond-row" style="display:flex;gap:0.3rem;flex-wrap:wrap">
              ${[...Array(10)].map((_,i)=>`<button class="rr-cond-btn" onclick="window._detailCond('${item}',${i+1})" style="flex:1;min-width:28px;height:36px;border-radius:7px;border:1.5px solid ${(comp.condition||0)===i+1?'var(--accent)':'var(--border)'};background:${(comp.condition||0)===i+1?'rgba(232,64,28,0.2)':'var(--surface2)'};font-size:0.82rem;cursor:pointer;color:${(comp.condition||0)===i+1?'var(--accent)':'var(--text-mid)'};font-weight:${(comp.condition||0)===i+1?'700':'400'}">${i+1}</button>`).join('')}
            </div>`;
          body.appendChild(condDiv);

          // Has box
          const boxRow = document.createElement('div');
          boxRow.style.cssText = 'margin-bottom:0.65rem';
          boxRow.innerHTML = `<div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.08em;font-weight:700;margin-bottom:0.4rem">Original Box?</div>
            <div style="display:flex;gap:0.6rem">
              <button onclick="window._detailBox('${item}',true)" style="flex:1;padding:0.65rem;border-radius:10px;border:1.5px solid ${comp.hasBox===true?'#3498db':'var(--border)'};background:${comp.hasBox===true?'rgba(52,152,219,0.15)':'var(--surface2)'};color:${comp.hasBox===true?'var(--t-info)':'var(--text-mid)'};font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">📦 Yes</button>
              <button onclick="window._detailBox('${item}',false)" style="flex:1;padding:0.65rem;border-radius:10px;border:1.5px solid ${comp.hasBox===false?'var(--border)':'var(--border)'};background:${comp.hasBox===false?'rgba(232,64,28,0.08)':'var(--surface2)'};color:${comp.hasBox===false?'var(--t-accent)':'var(--text-mid)'};font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer">No box</button>
            </div>
            ${comp.hasBox===true ? `<div class="rr-cond-box-wrap" style="margin-top:0.5rem;display:flex;align-items:center;gap:0.5rem">
              <span style="font-size:0.75rem;color:var(--text-dim)">Box condition:</span>
              <div class="rr-cond-row" style="display:flex;gap:0.25rem">
                ${[...Array(10)].map((_,i)=>`<button class="rr-cond-btn" onclick="window._detailBoxCond('${item}',${i+1})" style="width:26px;height:26px;border-radius:5px;border:1.5px solid ${(comp.boxCond||0)===i+1?'#3498db':'var(--border)'};background:${(comp.boxCond||0)===i+1?'rgba(52,152,219,0.2)':'var(--surface2)'};font-size:0.7rem;cursor:pointer;color:${(comp.boxCond||0)===i+1?'#3498db':'var(--text-dim)'}">${i+1}</button>`).join('')}
              </div>
            </div>` : ''}`;
          body.appendChild(boxRow);
        }

        // Prev / Next
        const navRow = document.createElement('div');
        navRow.style.cssText = 'display:flex;gap:0.6rem;margin-top:0.5rem';
        if (idx > 0) {
          const prevBtn = document.createElement('button');
          prevBtn.style.cssText = 'padding:0.7rem 1.1rem;border-radius:9px;border:1px solid var(--border);background:var(--surface2);color:var(--text-dim);font-family:var(--font-body);font-size:0.85rem;cursor:pointer';
          prevBtn.textContent = '← Back';
          prevBtn.onclick = () => { wizard.data._setDetailIdx = idx - 1; renderWizardStep(); };
          navRow.appendChild(prevBtn);
        }
        if (comp.have !== undefined) {
          const nextBtn = document.createElement('button');
          nextBtn.style.cssText = 'flex:1;padding:0.7rem;border-radius:9px;border:none;background:#1e3a5f;color:white;font-family:var(--font-body);font-size:0.88rem;font-weight:600;cursor:pointer';
          nextBtn.textContent = idx < total - 1 ? 'Next →' : 'All done ✓';
          nextBtn.onclick = () => { wizard.data._setDetailIdx = idx + 1; renderWizardStep(); };
          navRow.appendChild(nextBtn);
        }
        body.appendChild(navRow);
      }

      // Detail callbacks
      window._detailHave = (item, val) => {
        if (!wizard.data.set_componentData) wizard.data.set_componentData = {};
        const ex = wizard.data.set_componentData[item] || {};
        wizard.data.set_componentData[item] = { ...ex, have: val };
        renderWizardStep();
      };
      window._detailCond = (item, val) => {
        if (!wizard.data.set_componentData) wizard.data.set_componentData = {};
        const ex = wizard.data.set_componentData[item] || {};
        wizard.data.set_componentData[item] = { ...ex, condition: val };
        renderWizardStep();
      };
      window._detailBox = (item, val) => {
        if (!wizard.data.set_componentData) wizard.data.set_componentData = {};
        const ex = wizard.data.set_componentData[item] || {};
        wizard.data.set_componentData[item] = { ...ex, hasBox: val };
        renderWizardStep();
      };
      window._detailBoxCond = (item, val) => {
        if (!wizard.data.set_componentData) wizard.data.set_componentData = {};
        const ex = wizard.data.set_componentData[item] || {};
        wizard.data.set_componentData[item] = { ...ex, boxCond: val };
      };
    }

  } else if (s.type === 'drivePhotos') {
    // Check item type for custom views (Science/Construction/Catalog/Paper/IS)
    let views = s.views;
    if (!views) {
      const _phMaster = _wizAddRow();   // 2026-11-01: the add's one row — no second lookup
      const _phType = (_phMaster && _phMaster.itemType) ? _phMaster.itemType : '';
      if (['Science Set','Construction Set'].includes(_phType) && s.label === 'Item') {
        views = [
          { key: 'CASE-FRONT', label: 'Front of Case', abbr: 'Front' },
          { key: 'CASE-BACK',  label: 'Back of Case',  abbr: 'Back'  },
          { key: 'CASE-INSIDE',label: 'Inside of Set',  abbr: 'Inside' },
        ];
      } else if (_phType === 'Catalog' && s.label === 'Item') {
        views = [
          { key: 'COVER',  label: 'Front Cover', abbr: 'Front' },
          { key: 'BACK',   label: 'Back Cover',  abbr: 'Back'  },
        ];
      } else if (_phType === 'Instruction Sheet' && s.label === 'Item') {
        views = [
          { key: 'IS-FRONT', label: 'Front of Sheet', abbr: 'Front' },
          { key: 'IS-BACK',  label: 'Back of Sheet',  abbr: 'Back'  },
        ];
      } else if ((_phType.toLowerCase().includes('paper')) && s.label === 'Item') {
        views = [
          { key: 'PAPER-FRONT', label: 'Front of Page', abbr: 'Front' },
          { key: 'PAPER-BACK',  label: 'Back of Page',  abbr: 'Back'  },
        ];
      } else {
        views = s.label === 'Box' ? BOX_VIEWS : s.label === 'Error' ? ERROR_VIEWS : ITEM_VIEWS;
      }
    }
    const stored = wizard.data[s.id] || {};

    // Color-coded photo banner (always clear body first for clean render)
    body.innerHTML = '';
    if (s.photoBanner) {
      const _bannerColor = s.photoBanner.color || '#2980b9';
      const _bannerLabel = typeof s.photoBanner.label === 'function' ? s.photoBanner.label(wizard.data) : (s.photoBanner.label || '');
      const _bannerDiv = document.createElement('div');
      _bannerDiv.style.cssText = 'background:' + _bannerColor + ';color:#fff;padding:0.7rem 1rem;border-radius:10px;margin-bottom:0.6rem;font-family:var(--font-head);font-size:0.9rem;font-weight:700;letter-spacing:0.04em;text-align:center;text-shadow:0 1px 2px rgba(0,0,0,0.3)';
      _bannerDiv.textContent = _bannerLabel;
      body.appendChild(_bannerDiv);
    }

    // ══ v0.9.1389 (Brad) — EVERY inbox photo, on EVERY photo step ═══════════
    //
    // "didn't upload the picture automatically, need to make sure if there are
    // multiple pictures in a group, that it uploads them all, since i took the
    // photo using photo inbox, these pictures are not in my phone, nor in my
    // google photo folder."
    //
    // Two separate failures behind one empty screen:
    //
    //   1. The slot preview below only ever fired for viewKey 'RSV' (the train
    //      flow) or 'PHOTO-1' on the manual flow. The PAPER flow's slots are
    //      called PAPER-FRONT / PAPER-BACK, so nothing matched and Brad got two
    //      empty "drag & drop to upload" boxes for a photo that exists NOWHERE
    //      but the inbox. There was nothing he could have dragged.
    //
    //   2. Even where it did fire it showed ONE photo — the hero — never the
    //      group. A two-shot group has always previewed as one.
    //
    // The photos did still attach on save (the staging note carries the whole
    // group and _flushPending moves every file). That is not good enough: an
    // app does not get to say "trust me, they'll turn up" about photos with no
    // other copy. Now you see them before you commit.
    //
    // The queue is rebuilt on every render and consumed in slot order, so a
    // re-render puts the same photo back in the same slot.
    var _inboxQueue = (function () {
      try {
        var _d = (wizard && wizard.data) || {};
        var l = Array.isArray(_d._addPhotoDriveIds) ? _d._addPhotoDriveIds.filter(Boolean) : [];
        if (!l.length && _d._addPhotoDriveId) l = [_d._addPhotoDriveId];
        return l.slice();
      } catch (e) { return []; }
    })();
    var _inboxTotal = _inboxQueue.length;
    // v0.9.1433 (Brad): photos stamped with a view at capture time (Quick
    // Capture's view buttons) file into THEIR slot instead of being dealt out
    // in shooting order — the root cause of five truck photos labelled
    // Top/Back/Right/Front/Left at random. The slot map lives on wizard.data
    // now (was per-render), so a drag-swap survives re-renders.
    var _inboxViews = (wizard.data && wizard.data._addPhotoViews) || {};
    // ══ v0.9.1440 (Brad's 2344 AA) — a photo's ROLE picks its STEP ══════════
    // "i tagged them powered, dummy, and both together" — and all three landed
    // on the powered unit. The roles and the wizard's per-unit photo steps line
    // up one-for-one; nothing carried the roles across the hand-off, so the
    // queue dealt them in shooting order into the first step it drew.
    // 'd' is the second A unit, which is unit 2 on an AA and unit 3 on an ABA.
    var _inboxRoles = (wizard.data && wizard.data._addPhotoRoles) || {};
    var _inboxKind = String((wizard.data && wizard.data._addPhotoKind) || '');
    // v0.9.1572 (S83: "per-unit steps preview the same photo"): the router
    // now speaks BOTH role vocabularies. The inbox's set kinds stamp
    // aunit_p / bunit / aunit_d and pair_* — the v1562 SAVE has translated
    // those all along (P ← aunit_p/p/engine, C ← bunit/b, T/D ← aunit_d/d),
    // but the preview treated them as unroled and dealt every photo into the
    // first unit's step in shooting order. Same synonyms, same destinations.
    function _stepForRole(role) {
      switch (String(role || '')) {
        case 'p': case 'engine': case 'item': case 'aunit_p': return 'photosItem';
        case 'tender': return 'photosTenderItem';
        case 'b': case 'bunit': return 'photosUnit2Item';
        case 'd': case 'aunit_d':
          return (_inboxKind === 'aba' || ((wizard.data && wizard.data._itemGrouping) === 'aba'))
            ? 'photosUnit3Item' : 'photosUnit2Item';
        case 'together':
        case 'pair_tender': case 'pair_aa': case 'pair_ab': case 'pair_aba':
          return 'photosTogether';
        case 'box': return 'photosBox';
        default: return '';
      }
    }
    // v0.9.1441: a role only reserves a photo if the step it names is ACTUALLY
    // GOING TO BE DRAWN. Tag a photo "tender" on an item that doesn't resolve
    // as engine+tender and that step is skipped — under v0.9.1440 the photo
    // then matched no step at all and showed in no slot for the whole wizard.
    // It still attached on save, but v0.9.1389 put these previews here
    // precisely so the app never says "trust me, they'll turn up" about photos
    // that exist nowhere else. A role pointing at a step that will not appear
    // is treated as no role, which restores the pre-1440 behaviour for exactly
    // those photos and nothing else.
    function _stepWillRender(stepId) {
      try {
        var list = (wizard && wizard.steps) || [];
        for (var i = 0; i < list.length; i++) {
          if (list[i] && list[i].id === stepId) {
            return !(list[i].skipIf && list[i].skipIf(wizard.data));
          }
        }
      } catch (e) {}
      return false;
    }
    // A photo whose role belongs to ANOTHER step must never be dealt here as
    // filler — that is precisely how the dummy's photo became the powered
    // unit's Back view. Unroled photos stay eligible everywhere, as before.
    function _roleFitsStep(fid, stepId) {
      var want = _stepForRole(_inboxRoles[fid]);
      if (want && !_stepWillRender(want)) want = '';   // stranded -> treat as unroled
      return !want || want === stepId;
    }
    var _inboxSeen = wizard.data._inboxSlotMap = wizard.data._inboxSlotMap || {};
    _inboxQueue = _inboxQueue.filter(function (fid) {
      for (var _k in _inboxSeen) { if (_inboxSeen[_k] === fid) return false; }
      return true;
    });

    // Build a photo slot element (used for both fixed and extra slots)
    function makePhotoSlot(viewKey, label, abbr, stepId) {
      const url = stored[viewKey] || '';
      const hasPic = !!url;
      // v0.9.935 (Brad): adding from the Photo Inbox auto-loads that photo into
      // the Right Side View slot (catalog flow), and — v0.9.968 — into the
      // manual flow's Item slot (PHOTO-1). It files into the item folder on save
      // via _flushPending regardless; this is the in-wizard preview. Click still
      // replaces it with a fresh upload if wanted.
      // v0.9.1389 — ANY empty slot, on any step, takes the next inbox photo.
      // _inboxSeen keeps a slot's photo stable if this runs twice for the same
      // slot; without it a re-render would deal the group out differently.
      var inboxFid = '';
      var _ik = stepId + '|' + viewKey;
      // v0.9.1433: an uploaded picture displaces the inbox photo that was
      // sitting here — release it back to the queue for the next empty slot.
      if (hasPic && _inboxSeen[_ik]) delete _inboxSeen[_ik];
      if (!hasPic) {
        if (_inboxSeen[_ik]) inboxFid = _inboxSeen[_ik];
        else {
          // v0.9.1440: only photos whose ROLE belongs to this step are even
          // considered — then, among those, the view stamp picks the slot.
          // A photo STAMPED with this very view claims the slot outright.
          var _vi = -1;
          for (var _q = 0; _q < _inboxQueue.length; _q++) {
            if (!_roleFitsStep(_inboxQueue[_q], stepId)) continue;
            if (_inboxViews[_inboxQueue[_q]] === viewKey) { _vi = _q; break; }
          }
          if (_vi < 0) {
            // No stamp for this slot: deal the first photo that carries no
            // view (or a Detail stamp meeting an EXTRA slot) in shooting
            // order. A stamped side photo never falls into the wrong slot.
            for (var _q2 = 0; _q2 < _inboxQueue.length; _q2++) {
              if (!_roleFitsStep(_inboxQueue[_q2], stepId)) continue;
              var _st = _inboxViews[_inboxQueue[_q2]];
              if (!_st || (_st === 'EXTRA' && String(viewKey).indexOf('EXTRA') === 0)) { _vi = _q2; break; }
            }
          }
          if (_vi >= 0) { inboxFid = _inboxQueue.splice(_vi, 1)[0]; _inboxSeen[_ik] = inboxFid; }
        }
      }
      // v0.9.1629: photo-only mode PRELOADS what is already filed — a
      // view-named photo previews in its slot ("on file"). Informational:
      // nothing re-uploads, the save path never sees these.
      var exFid = '';
      if (!hasPic && !inboxFid && wizard.data._photoOnly
          && wizard.data._wizExistingByView) {
        exFid = wizard.data._wizExistingByView[viewKey] || '';
      }

      const div = document.createElement('div');
      div.className = 'photo-drop-zone';
      div.dataset.view = viewKey;
      div.dataset.sid = stepId;
      div.style.cssText = 'border:2px dashed ' + ((hasPic || inboxFid || exFid) ? 'var(--accent2)' : 'var(--border)') + ';'
        + 'border-radius:8px;aspect-ratio:1;min-height:58px;'
        + 'display:flex;flex-direction:column;align-items:center;justify-content:center;'
        + 'cursor:pointer;transition:all 0.2s;position:relative;overflow:hidden;'
        + 'background:' + ((hasPic || inboxFid || exFid) ? 'rgba(201,146,42,0.08)' : 'var(--surface2)');
      div.ondragover = function(e) { e.preventDefault(); div.style.borderColor = 'var(--accent)'; };
      div.ondragleave = function() { div.style.borderColor = hasPic ? 'var(--accent2)' : 'var(--border)'; };
      // v0.9.1433 (Brad: "i should be able to drag them around"): a drop can
      // now be another SLOT, not just a file — drag one picture onto another
      // and they trade places. File drops behave exactly as before.
      div.ondrop = function(e) {
        var _sk = '';
        try { _sk = (e.dataTransfer && e.dataTransfer.getData('text/rr-slot')) || ''; } catch (eDT) {}
        if (_sk) { e.preventDefault(); e.stopPropagation(); _wizSlotSwap(_sk, stepId + '|' + viewKey, s.id); return; }
        // v0.9.1629: a chip from the photo TRAY lands in this view.
        var _tk = '';
        try { _tk = (e.dataTransfer && e.dataTransfer.getData('text/rr-tray')) || ''; } catch (eDT2) {}
        if (_tk) { e.preventDefault(); e.stopPropagation(); if (typeof _wizTrayDrop === 'function') _wizTrayDrop(_tk, stepId, viewKey); return; }
        handlePhotoDrop(e, stepId, viewKey);
      };
      div.onclick = function() { showPhotoSourcePicker(stepId, viewKey); };

      if (hasPic) {
        // v0.9.1939: the ONE painter (never the stored link — that is the Drive folder).
        _wizSlotPaint(div, stepId, viewKey, { label: label, abbr: abbr });
      } else if (inboxFid || exFid) {
        const img = document.createElement('img');
        img.style.cssText = 'width:100%;height:100%;object-fit:cover;position:absolute;inset:0;opacity:0.82';
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:absolute;inset:0;background:rgba(0,0,0,0.25)';
        const lbl = document.createElement('div');
        lbl.style.cssText = 'position:absolute;bottom:0;left:0;right:0;background:rgba(0,0,0,0.65);'
          + 'font-size:0.68rem;color:#fff;padding:2px 3px;text-align:center;'
          + 'font-family:var(--font-head);letter-spacing:0.04em;text-transform:uppercase';
        lbl.textContent = abbr + (exFid ? ' \u2713 on file' : ' \u2713 from inbox');
        div.appendChild(img);
        div.appendChild(overlay);
        div.appendChild(lbl);
        try { if (typeof loadDriveThumb === 'function') loadDriveThumb(inboxFid || exFid, img, div, null, 'hi'); } catch (e) {}
      } else {
        const inner = document.createElement('div');
        inner.style.cssText = 'font-size:0.72rem;color:var(--text-dim);text-align:center;padding:0.25rem;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%';
        // RSV gets the engine icon as a placeholder
        const isRSV = (viewKey === 'RSV' || viewKey === 'BOX-RSV');
        if (isRSV) {
          inner.innerHTML = '<img src="' + _RSV_PLACEHOLDER_PNG + '" style="width:72%;max-width:80px;height:auto;opacity:0.35;margin-bottom:2px">'
            + '<div style="font-weight:600;color:var(--text-mid);font-size:0.72rem;line-height:1.2">' + abbr + '</div>';
        } else {
          inner.innerHTML = '<div style="font-size:1rem;margin-bottom:0.1rem;opacity:0.4">&#128247;</div>'
            + '<div style="font-weight:600;color:var(--text-mid);font-size:0.72rem;line-height:1.2">' + abbr + '</div>';
        }
        div.appendChild(inner);
      }

      // v0.9.1433: a slot with a picture can be picked up and dropped on a
      // sibling slot to trade places (see ondrop above).
      // v0.9.1937: armed by the ONE helper the upload also calls.
      if (hasPic || inboxFid) _wizArmSlotDrag(div, stepId, viewKey, s.id);

      const prog = document.createElement('div');
      prog.id = 'prog-' + stepId + '-' + viewKey;
      prog.style.cssText = 'display:none;position:absolute;inset:0;background:rgba(0,0,0,0.72);'
        + 'align-items:center;justify-content:center';
      prog.innerHTML = '<div class="spinner" style="width:18px;height:18px;border-width:2px"></div>';
      div.appendChild(prog);

      const wrapper = document.createElement('div');
      wrapper.style.cssText = 'display:contents';
      wrapper.appendChild(div);
      return wrapper;
    }

    // Count existing extra slots stored in wizard data
    const _existingExtras = Object.keys(stored).filter(k => k.startsWith('EXTRA-'));
    const _extraCount = { val: _existingExtras.length };

    // Show orientation reminder for item/locomotive photo steps only
    const _isItemPhotoStep = (s.label === 'Item' || s.label === 'IS' === false) &&
      !['Box','Error','IS','Catalog'].includes(s.label);

    body.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.style.cssText = 'padding-top:0.25rem';

    // Friendly orientation note for item photos.
    // v0.9.1028 (Brad): tightened for phones — the labels sit UNDER the
    // picture instead of squeezing it between two columns — and it can be
    // dismissed for good once the habit sticks ("Got it — don't show again").
    var _orientHidden = false;
    try { _orientHidden = localStorage.getItem('rr_orient_tip_off') === '1'; } catch (eOT) {}
    if (_isItemPhotoStep && !_orientHidden) {
      const orientNote = document.createElement('div');
      orientNote.className = 'rr-orient-tip';
      orientNote.style.cssText = 'background:rgba(41,128,185,0.06);border:1px solid rgba(41,128,185,0.25);border-radius:10px;padding:0.6rem 0.7rem;margin-bottom:0.6rem;text-align:center';
      orientNote.innerHTML = `
        <div style="font-size:0.72rem;font-weight:600;color:var(--t-link);margin-bottom:0.45rem;letter-spacing:0.03em">📐 Orientation tip — photograph the <b>right side</b></div>
        <img loading="lazy" src="${_RSV_PLACEHOLDER_PNG}" style="width:150px;max-width:70%;height:auto;display:block;margin:0 auto 0.35rem;border-radius:6px;opacity:0.9">
        <div style="display:flex;align-items:center;justify-content:center;gap:0.5rem;font-family:var(--font-mono);font-size:0.68rem;color:var(--text-dim);flex-wrap:wrap">
          <span>← Rear</span><span style="color:var(--t-link);font-weight:700;font-family:var(--font-body)">Right Side View</span><span>Front →</span>
        </div>
        <label style="display:flex;align-items:center;justify-content:center;gap:0.4rem;margin-top:0.5rem;font-size:0.72rem;color:var(--text-mid);cursor:pointer;user-select:none">
          <input type="checkbox" style="width:16px;height:16px;cursor:pointer;accent-color:#2980b9"
                 onchange="try{localStorage.setItem('rr_orient_tip_off', this.checked?'1':'0');}catch(e){}; if(this.checked){var n=this.closest('.rr-orient-tip'); if(n) n.remove();}">
          Got it — don't show this again
        </label>`;
      wrap.appendChild(orientNote);
    }

    const introDiv = document.createElement('div');
    introDiv.style.cssText = 'font-size:0.78rem;color:var(--text-dim);margin-bottom:0.5rem';
    // v0.9.1389 — say what is already here. Brad's photos exist ONLY in the
    // inbox, so "click each slot to upload" read as "your photo is gone".
    if (_inboxTotal) {
      introDiv.innerHTML = '<span style="color:var(--accent2,#d4a843);font-weight:700">'
        + _inboxTotal + ' photo' + (_inboxTotal > 1 ? 's' : '') + ' from the Photo Inbox</span>'
        + ' \u2014 already here, and ' + (_inboxTotal > 1 ? 'they attach' : 'it attaches')
        + ' when you save. Click a slot to swap in a different picture, or drag one picture onto another to trade places.';
    } else {
      introDiv.textContent = 'Drag & drop or click each slot to upload. Photos save to Google Drive automatically.';
    }
    wrap.appendChild(introDiv);
    // v0.9.1973 (Brad: a picture on the screen should be easy to put in a
    // slot): on a computer a copied picture can be pasted (Ctrl+V) — into the
    // slot under the mouse, the slot just clicked, or Right Side / the next
    // empty slot (_wizPhotoPaste in wizard-photos.js). Worded for any picture.
    if (!window.IS_MOBILE_UA) {
      const pasteHint = document.createElement('div');
      pasteHint.className = 'wiz-paste-hint';
      pasteHint.style.cssText = 'font-size:0.8rem;color:var(--text-dim);margin:-0.2rem 0 0.5rem;line-height:1.4';
      pasteHint.textContent = 'You can also copy a picture and press Ctrl+V to paste it into a slot.';
      wrap.appendChild(pasteHint);
    }

    // Condition slider (when embedded in photo step, e.g. IS flow)
    if (s.conditionSlider) {
      const _csKey = s.conditionSlider.key;
      const _csLabel = s.conditionSlider.label || 'Condition';
      const _csVal = wizard.data[_csKey] || 7;
      const csDiv = document.createElement('div');
      csDiv.style.cssText = 'background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:0.75rem 0.85rem;margin-bottom:0.75rem';
      csDiv.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:3px">'
        + '<span style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-dim)">' + _csLabel + '</span>'
        + '<span id="cs-val" style="font-family:var(--font-mono);font-size:1.1rem;color:var(--t-accent);font-weight:700">' + _csVal + '</span></div>'
        + '<input type="range" min="1" max="10" value="' + _csVal + '" style="width:100%;accent-color:var(--accent)"'
        + ' oninput="wizard.data[\'' + _csKey + '\']=parseInt(this.value);document.getElementById(\'cs-val\').textContent=this.value">'
        + '<div style="display:flex;justify-content:space-between;font-size:0.6rem;color:var(--text-dim)"><span>Poor</span><span>Excellent' + _wizCondHelp() + '</span></div>';
      wrap.appendChild(csDiv);
    }

    // v0.9.1242 (Brad): Est. Worth is asked BEFORE what you paid, on every
    // screen that asks both. What a thing is worth is the answer he wants
    // recorded; what he paid is history. Five screens asked these two
    // questions and three of them asked them the other way round.
    // Money field (when embedded in photo step, e.g. IS flow)
    if (s.moneyField) {
      const _mfKey = s.moneyField.key;
      const _mfLabel = s.moneyField.label || 'Est. Worth ($)';
      const _mfVal = wizard.data[_mfKey] || '';
      const mfDiv = document.createElement('div');
      mfDiv.style.cssText = 'background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:0.65rem 0.85rem;margin-bottom:0.75rem';
      mfDiv.innerHTML = '<div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-dim);margin-bottom:0.35rem">' + _mfLabel + '</div>'
        + '<div style="display:flex;align-items:center;gap:0.5rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.5rem 0.75rem">'
        + '<span style="color:var(--text-dim)">$</span>'
        + '<input type="number" value="' + _mfVal + '" placeholder="0.00" min="0" step="0.01"'
        + ' style="flex:1;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:0.95rem"'
        + ' oninput="wizard.data[\'' + _mfKey + '\']=this.value"></div>';
      wrap.appendChild(mfDiv);
    }

    // Price paid field (when embedded in photo step, e.g. IS flow)
    if (s.pricePaidField) {
      const _ppKey = s.pricePaidField.key;
      const _ppLabel = s.pricePaidField.label || 'What Did You Pay? ($)';
      const _ppVal = wizard.data[_ppKey] || '';
      const ppDiv = document.createElement('div');
      ppDiv.style.cssText = 'background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:0.65rem 0.85rem;margin-bottom:0.75rem';
      ppDiv.innerHTML = '<div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-dim);margin-bottom:0.35rem">' + _ppLabel + '</div>'
        + '<div style="display:flex;align-items:center;gap:0.5rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.5rem 0.75rem">'
        + '<span style="color:var(--text-dim)">$</span>'
        + '<input type="number" value="' + _ppVal + '" placeholder="0.00" min="0" step="0.01"'
        + ' style="flex:1;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:0.95rem"'
        + ' oninput="wizard.data[\'' + _ppKey + '\']=this.value"></div>';
      wrap.appendChild(ppDiv);
    }

    if (s.note && s.note(wizard.data)) {
      const noteDiv = document.createElement('div');
      noteDiv.style.cssText = 'font-size:0.8rem;color:var(--accent2);margin-bottom:0.75rem;padding:0.5rem 0.75rem;background:rgba(201,146,42,0.1);border-radius:6px';
      noteDiv.textContent = s.note(wizard.data);
      wrap.appendChild(noteDiv);
    }

    const grid = document.createElement('div');
    grid.id = 'photo-grid';

    // v0.9.1572 (Brad's 2378 screenshots: "photo lands in TOP, not Right
    // Side"): slots render top-first, so an UNSTAMPED inbox photo was dealt
    // to whichever empty slot happened to draw first. The save side has made
    // each unit's own shot its Right Side View since v1562 — the preview now
    // matches that intent: the first role-eligible UNSTAMPED photo is
    // reserved for the empty RSV slot before any other slot may take it.
    // A view-stamped photo is untouched — its stamp still claims its slot —
    // and the reservation only happens when this step actually draws an RSV
    // slot, so nothing can be stranded against a slot that never renders.
    if (!stored['RSV'] && !_inboxSeen[s.id + '|RSV']
        && views.some(function (v) { return v.key === 'RSV'; })) {
      for (var _rp = 0; _rp < _inboxQueue.length; _rp++) {
        var _rpFid = _inboxQueue[_rp];
        if (!_roleFitsStep(_rpFid, s.id)) continue;
        if (_inboxViews[_rpFid]) continue;   // stamped: the stamp decides, not us
        _inboxSeen[s.id + '|RSV'] = _rpFid;  // reserved for Right Side
        _inboxQueue.splice(_rp, 1);
        break;
      }
    }

    // Check if views use orthographic layout (have ortho property)
    const isOrtho = views.length > 0 && views[0].ortho;

    if (isOrtho) {
      // Orthographic projection: 4-col grid
      // Row 1: _ TOP _ _
      // Row 2: LEFT FRONT RIGHT BACK
      // Row 3: _ BOTTOM _ _
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:0.4rem;align-items:center';

      const orthoMap = {};
      views.forEach(v => { orthoMap[v.ortho] = v; });

      // Row 1: empty, TOP, empty, empty
      const makeEmpty = () => {
        const d = document.createElement('div');
        d.style.cssText = 'min-height:64px';
        return d;
      };
      grid.appendChild(makeEmpty());
      if (orthoMap.top)    grid.appendChild(makePhotoSlot(orthoMap.top.key,    orthoMap.top.label,    orthoMap.top.abbr,    s.id));
      grid.appendChild(makeEmpty());
      grid.appendChild(makeEmpty());

      // Row 2: BACK, RIGHT, FRONT, LEFT (RSV in primary/front spot)
      ['back','right','front','left'].forEach(pos => {
        if (orthoMap[pos]) grid.appendChild(makePhotoSlot(orthoMap[pos].key, orthoMap[pos].label, orthoMap[pos].abbr, s.id));
        else grid.appendChild(makeEmpty());
      });

      // Row 3: empty, BOTTOM, empty, empty
      grid.appendChild(makeEmpty());
      if (orthoMap.bottom) grid.appendChild(makePhotoSlot(orthoMap.bottom.key, orthoMap.bottom.label, orthoMap.bottom.abbr, s.id));
      grid.appendChild(makeEmpty());
      grid.appendChild(makeEmpty());

    } else {
      // Non-orthographic views (error, IS, catalog) — simple 2-col grid
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:0.6rem';
      views.forEach(v => grid.appendChild(makePhotoSlot(v.key, v.label, v.abbr, s.id)));
    }

    // Re-render any previously added extra slots
    _existingExtras.sort().forEach(k => {
      const n = k.replace('EXTRA-','');
      grid.appendChild(makePhotoSlot(k, 'Extra Photo ' + n, 'EXTRA-' + n, s.id));
    });

    // v0.9.1389 — the paper step has two slots. A three-shot group would have
    // shown two and silently swallowed the third, which is the same failure
    // Brad reported one size smaller. Make room for the rest.
    // v0.9.1440: keep a slot ONLY if it actually took a photo. This used to
    // loop on _inboxQueue.length alone, which was fine when every leftover
    // photo could land anywhere — but a photo reserved for another unit's step
    // (role) or stamped for a side slot that is already filled (view) can never
    // be consumed here, so the queue never emptied and it drew its full 24
    // empty "Extra Photo" boxes. Asking "did that slot take one?" is true in
    // every case rather than only the ones we thought of.
    var _guard = 0;
    while (_inboxQueue.length && _guard++ < 24) {
      var _qBefore = _inboxQueue.length;
      _extraCount.val++;
      var _xSlot = makePhotoSlot('EXTRA-' + _extraCount.val,
        'Extra Photo ' + _extraCount.val, 'EXTRA-' + _extraCount.val, s.id);
      if (_inboxQueue.length === _qBefore) { _extraCount.val--; break; }
      grid.appendChild(_xSlot);
    }

    wrap.appendChild(grid);

    // v0.9.1629: photo-only mode gets the TRAY — existing unviewed photos
    // plus bulk adds (computer multi-select, Google Photos), each chip
    // dragged onto its view slot above.
    if (wizard.data._photoOnly && typeof _wizTrayMount === 'function') {
      try { _wizTrayMount(wrap, s.id); } catch (eTM) { console.warn('[tray]', eTM); }
    }

    // "Add another photo" button
    const addBtn = document.createElement('button');
    addBtn.style.cssText = 'margin-top:0.6rem;display:flex;align-items:center;gap:0.4rem;padding:0.45rem 0.9rem;border-radius:8px;border:1.5px dashed var(--border);background:none;color:var(--text-dim);cursor:pointer;font-family:var(--font-body);font-size:0.82rem;width:100%;justify-content:center;transition:all 0.15s';
    addBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg> Add another photo';
    addBtn.onmouseover = () => { addBtn.style.borderColor = 'var(--accent)'; addBtn.style.color = 'var(--t-accent)'; };
    addBtn.onmouseout  = () => { addBtn.style.borderColor = 'var(--border)'; addBtn.style.color = 'var(--text-dim)'; };
    addBtn.onclick = () => {
      // Ask for a label first so the photo is meaningfully named
      const _extraPrompt = document.createElement('div');
      _extraPrompt.style.cssText = 'margin-top:0.5rem;display:flex;gap:0.4rem;align-items:center';
      _extraPrompt.innerHTML = `
        <input id="extra-photo-title" type="text" maxlength="40"
          placeholder='e.g. "Torn page", "Scratch", "Detail"'
          style="flex:1;padding:0.4rem 0.65rem;border-radius:7px;border:1.5px solid var(--accent);
          background:var(--bg);color:var(--text);font-family:var(--font-body);font-size:0.82rem;outline:none">
        <button id="extra-photo-go" style="padding:0.4rem 0.8rem;border-radius:7px;border:none;
          background:#1e3a5f;color:white;font-family:var(--font-body);font-size:0.82rem;cursor:pointer;
          white-space:nowrap">Add Photo</button>
        <button aria-label="Cancel" id="extra-photo-cancel" style="padding:0.4rem 0.6rem;border-radius:7px;border:1px solid var(--border);
          background:none;color:var(--text-dim);font-family:var(--font-body);font-size:0.82rem;cursor:pointer">✕</button>`;

      // Replace button with inline form
      addBtn.style.display = 'none';
      addBtn.parentNode.insertBefore(_extraPrompt, addBtn.nextSibling);

      const titleInp = document.getElementById('extra-photo-title');
      const goBtn    = document.getElementById('extra-photo-go');
      const cancelBtn = document.getElementById('extra-photo-cancel');

      titleInp.focus();

      const doAdd = () => {
        const title = titleInp.value.trim() || ('Extra ' + (_extraCount.val + 1));
        _extraCount.val++;
        // Build file-safe key: EXTRA-N-title (spaces→underscore, strip special chars)
        const safeTitle = title.replace(/[^a-zA-Z0-9 _-]/g,'').replace(/ +/g,'_').substring(0, 30);
        const key = 'EXTRA-' + _extraCount.val + (safeTitle ? '-' + safeTitle : '');
        _extraPrompt.remove();
        addBtn.style.display = '';
        grid.appendChild(makePhotoSlot(key, title, title, s.id));
        // Immediately open the photo source picker (camera/upload) after adding the slot
        setTimeout(() => {
          showPhotoSourcePicker(s.id, key);
        }, 100);
      };

      goBtn.onclick = doAdd;
      cancelBtn.onclick = () => { _extraPrompt.remove(); addBtn.style.display = ''; };
      titleInp.onkeydown = e => { if (e.key === 'Enter') doAdd(); if (e.key === 'Escape') cancelBtn.onclick(); };
    };
    wrap.appendChild(addBtn);

    const hint = document.createElement('div');
    hint.style.cssText = 'font-size:0.75rem;color:var(--text-dim);margin-top:0.4rem';
    hint.textContent = 'Optional — press Next to skip any views';
    wrap.appendChild(hint);

    // v0.9.1970 (Brad: the photo step "scrolls on every screen size"): on a
    // computer the step is two columns — everything ABOUT the photos (the
    // orientation tip, what to do, any fields) on the left, the slots on the
    // right, shorter (.wiz-ph-wide in app.css), with "Add another photo" in the
    // cross's empty corner. Same slots, same order, same handlers — only moved.
    if (!window.IS_MOBILE_UA && typeof _wizWide === 'function' && _wizWide()) {
      try {
        var _phSide = document.createElement('div'); _phSide.className = 'wiz-ph-side';
        var _phMain = document.createElement('div'); _phMain.className = 'wiz-ph-main';
        var _phKids = Array.prototype.slice.call(wrap.childNodes);
        var _phGridAt = _phKids.indexOf(grid);
        _phKids.forEach(function (k, i) { (i < _phGridAt ? _phSide : _phMain).appendChild(k); });
        // the hint ("Optional — press Next…") reads with the instructions
        if (hint.parentNode === _phMain) _phSide.appendChild(hint);
        // v0.9.1973: the Ctrl+V line sits under the slot cross (the slots it is
        // about), where there is room — the left column is full on a laptop
        var _phPaste = _phSide.querySelector('.wiz-paste-hint');
        if (_phPaste) { _phPaste.style.margin = '0.6rem 0 0'; _phPaste.style.textAlign = 'center'; _phMain.appendChild(_phPaste); }
        // "Add another photo" takes the cross's last empty cell, when it has one
        var _phLast = grid.lastElementChild;
        if (isOrtho && _phLast && !_phLast.querySelector('.photo-drop-zone') && !_phLast.classList.contains('photo-drop-zone')) {
          _phLast.classList.add('wiz-ph-corner');
          _phLast.appendChild(addBtn);
        }
        wrap.innerHTML = '';
        wrap.classList.add('wiz-ph-wide');
        wrap.appendChild(_phSide); wrap.appendChild(_phMain);
      } catch (ePW) { console.warn('[photo step wide]', ePW); }
    }
    body.appendChild(wrap);

    // ── Photos this item ALREADY has (v0.9.1029, Brad) ──────────────────
    // Editing an item that already has a Right Side View used to show empty
    // slots, as if nothing had ever been photographed. The existing Drive
    // folder link rides on the step data (quick-entry edit sets it); load it,
    // match each photo to its slot by the VIEW tag in the filename (our
    // naming standard puts the view LAST), and show it in place. Tapping a
    // filled slot still opens the picker, so replacing a photo is one tap.
    (function () {
      var _exLink = stored && stored.existing;
      if (!_exLink || typeof driveGetFolderPhotos !== 'function') return;
      driveGetFolderPhotos(_exLink).then(function (photos) {
        if (!photos || !photos.length) return;
        photos.forEach(function (p) {
          var stem = String(p.name || '').replace(/\.[^.]+$/, '').trim().toUpperCase();
          if (!stem) return;
          var tag = stem.split(/\s+/).pop();               // view tag is last
          var zone = body.querySelector('.photo-drop-zone[data-view="' + tag + '"][data-sid="' + s.id + '"]');
          if (!zone || zone.dataset.hasShot === '1') return;
          zone.dataset.hasShot = '1';
          zone.style.borderColor = 'var(--accent2)';
          zone.style.background = 'rgba(201,146,42,0.08)';
          var img = document.createElement('img');
          img.loading = 'lazy';
          img.style.cssText = 'width:100%;height:100%;object-fit:cover;position:absolute;inset:0;opacity:0.85';
          zone.insertBefore(img, zone.firstChild);
          var tagEl = document.createElement('div');
          tagEl.textContent = 'On file — tap to replace';
          tagEl.style.cssText = 'position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,0.62);color:#fff;font-size:0.55rem;padding:2px 3px;text-align:center;line-height:1.15';
          zone.appendChild(tagEl);
          try { if (typeof loadDriveThumb === 'function') loadDriveThumb(p.id, img, zone, p.thumbnailLink || null, 'lo'); } catch (e) {}
        });
      }).catch(function (e) { console.warn('[wizard existing photos]', e); });
    })();

    // v0.9.811 (TODO-011): the identify flow captured a photo of the ITEM —
    // drop it into the Item slot automatically (manual flow PHOTO-1, or the
    // first view of the item photos step). Same pattern as the box shot below.
    if (wizard.data._idItemPhotoFile) {
      // v0.9.1937 (Brad, 3309-50: "the picture … went to the top view and not
      // the right side view"): it went to views[0], which is Top View on every
      // train. The picture goes where the tip above the slots says to shoot —
      // Right Side — through ONE chooser, _wizHandOffView (never into a slot
      // that already holds a picture).
      var _idTargetView = (s.id === 'manualPhotos') ? 'PHOTO-1' : ((s.id === 'photosItem' && views && views.length) ? _wizHandOffView(views, stored, wizard.data._inboxSlotMap, s.id) : null);
      if (s.id === 'photosItem' && views && views.length && !_idTargetView) {
        showToast && showToast(RR_PHOTO_HANDOFF.allFull, 4500, true);
      }
      if (_idTargetView && typeof uploadWizardPhoto === 'function') {
        var _idF = wizard.data._idItemPhotoFile;
        var _idPicFirst = !!wizard.data._picFirst;   // v0.9.1929: chosen with "Add a picture first"
        delete wizard.data._idItemPhotoFile;
        delete wizard.data._picFirst;
        try { if (typeof _wizPicFirstSync === 'function') _wizPicFirstSync(); } catch (ePF) {}
        setTimeout(function () {
          try {
            var _idUp = uploadWizardPhoto(_idF, s.id, _idTargetView);
            if (_idUp && _idUp.catch) _idUp.catch(function (eU2) { if (typeof rrPhotoFailed === 'function') rrPhotoFailed(eU2, 'Photo ID item photo'); showToast && showToast(rrSaveError(eU2, 'the item photo', { kept: false }) + ' Add it manually below.', 4500, true); });
            showToast && showToast(_idPicFirst ? RR_PIC_FIRST.toast : '\u{1F4F7} The photo you identified it from was added as the Item photo', 3200);
          } catch (eIP) { showToast && showToast('Photo attach failed — add it manually below', 4000, true); }
        }, 400);
      }
    }

    // v0.9.665: the identify flow captured a box/label photo — drop it into the
    // Box slot automatically (manual flow PHOTO-2, or the first Box view).
    if (wizard.data._biBoxPhotoFile) {
      var _biTargetView = (s.id === 'manualPhotos') ? 'PHOTO-2' : ((s.label === 'Box' && views && views.length) ? views[0].key : null);
      if (_biTargetView && typeof uploadWizardPhoto === 'function') {
        var _biF = wizard.data._biBoxPhotoFile;
        delete wizard.data._biBoxPhotoFile;
        setTimeout(function () {
          try {
            var _biUp = uploadWizardPhoto(_biF, s.id, _biTargetView);
            if (_biUp && _biUp.catch) _biUp.catch(function (eU) { if (typeof rrPhotoFailed === 'function') rrPhotoFailed(eU, 'Photo ID box photo'); showToast && showToast(rrSaveError(eU, 'the box photo', { kept: false }) + ' Add it manually below.', 4500, true); });
            showToast && showToast('📦 Your label shot was added as the Box photo', 3000);
          } catch (eBP) { showToast && showToast('Box photo attach failed — add it manually below', 4000, true); }
        }, 400);
      }
    }

  } else if (s.type === 'textarea') {
    const val = wizard.data[s.id] || '';
    // Use step-specific placeholder or fall back to a helpful default for notes
    const _notesPlaceholder = s.id === 'notes'
      ? 'e.g. Purchased at train show, minor rust on trucks, runs well'
      : (s.placeholder || '');
    body.innerHTML = `
      <div style="padding-top:0.75rem">
        <textarea id="wiz-input" placeholder="Optional notes…"
          style="width:100%;box-sizing:border-box;background:var(--bg);border:1px solid var(--border);border-radius:8px;
          padding:0.75rem 1rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;
          outline:none;resize:vertical;min-height:100px"
          oninput="wizard.data['${s.id}']=this.value">${rrEsc(val)}</textarea>
        ${s.note && s.note(wizard.data) ? `<div style="font-size:0.8rem;color:var(--accent2);margin-top:0.6rem;padding:0.5rem 0.75rem;background:rgba(201,146,42,0.1);border-radius:6px">${s.note(wizard.data)}</div>` : ''}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:0.5rem">Optional — press Next to skip</div>
      </div>`;
    setTimeout(() => { const i = document.getElementById('wiz-input'); if(i) i.focus(); }, 50);

  } else if (s.type === 'location') {
    const val = wizard.data[s.id] || '';
    // Gather unique locations from existing personal data for autocomplete
    const _allLocs = {};
    Object.values(state.personalData).forEach(pd => {
      if (pd.location && pd.location.trim()) {
        const loc = pd.location.trim();
        _allLocs[loc] = (_allLocs[loc] || 0) + 1;
      }
    });
    // Sort by frequency (most used first), then alphabetically
    const _locList = Object.entries(_allLocs)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(e => e[0]);
    const _savedLocs = (typeof _getSavedLocations === 'function') ? _getSavedLocations() : [];

    body.innerHTML = `
      <div style="padding-top:0.75rem">
        <div style="position:relative">
          <input type="text" id="wiz-loc-input" value="${val.replace(/"/g, '&quot;')}"
            placeholder="${s.placeholder || 'e.g. Shelf 3, Tote 12'}"
            autocomplete="off"
            style="width:100%;background:var(--bg);border:1px solid var(--border);border-radius:8px;
            padding:0.75rem 1rem;color:var(--text);font-family:var(--font-body);font-size:0.95rem;
            outline:none;box-sizing:border-box"
            oninput="wizard.data['${s.id}']=this.value; _filterLocSuggestions(this.value);">
          <div id="wiz-loc-suggestions" style="display:none;position:absolute;top:100%;left:0;right:0;
            background:var(--surface2);border:1px solid var(--border);border-top:none;border-radius:0 0 8px 8px;
            max-height:180px;overflow-y:auto;z-index:10"></div>
        </div>
        ${_savedLocs.length > 0 ? `
          <div style="margin-top:0.6rem">
            <div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.35rem">Your locations</div>
            <div style="display:flex;flex-wrap:wrap;gap:0.35rem">
              ${_savedLocs.map(loc => `
                <button type="button" class="loc-chip" onclick="document.getElementById('wiz-loc-input').value='${(loc.name||'').replace(/'/g, "\\'")}'; wizard.data['${s.id}']='${(loc.name||'').replace(/'/g, "\\'")}'; _highlightLocChip(this);"
                  style="padding:0.35rem 0.7rem;border-radius:16px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-size:0.82rem;cursor:pointer;font-family:var(--font-body)${val === loc.name ? ';background:var(--accent);color:var(--on-accent);border-color:var(--accent)' : ''}">${loc.name}${loc.type ? ` <span style="font-size:0.68rem;color:var(--text-dim)">${loc.type}</span>` : ''}</button>
              `).join('')}
            </div>
          </div>
        ` : ''}
        ${(_savedLocs.length === 0 && _locList.length > 0) ? `
          <div style="margin-top:0.6rem">
            <div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.35rem">Recent locations</div>
            <div id="wiz-loc-chips" style="display:flex;flex-wrap:wrap;gap:0.35rem">
              ${_locList.slice(0, 12).map(loc => `
                <button type="button" class="loc-chip" onclick="document.getElementById('wiz-loc-input').value='${loc.replace(/'/g, "\\'")}'; wizard.data['${s.id}']='${loc.replace(/'/g, "\\'")}'; _highlightLocChip(this);"
                  style="padding:0.35rem 0.7rem;border-radius:16px;border:1px solid var(--border);
                  background:var(--surface2);color:var(--text);font-size:0.82rem;cursor:pointer;
                  font-family:var(--font-body);transition:all 0.15s ease${val === loc ? ';background:var(--accent);color:var(--on-accent);border-color:var(--accent)' : ''}">${loc} <span style="font-size:0.7rem;color:var(--text-dim);margin-left:0.15rem">(${_allLocs[loc]})</span></button>
              `).join('')}
            </div>
          </div>
        ` : ''}
        <div style="font-size:0.75rem;color:var(--text-dim);margin-top:0.6rem">Optional — press Next to skip</div>
        <label style="display:flex;align-items:center;gap:0.5rem;margin-top:0.75rem;padding:0.6rem 0.75rem;
          background:var(--surface2);border-radius:8px;border:1px solid var(--border);cursor:pointer;font-size:0.82rem;color:var(--text-mid)">
          <input type="checkbox" id="wiz-loc-toggle" ${_prefLocEnabled ? 'checked' : ''}
            onchange="_prefSet('lv_location_enabled', this.checked ? 'true' : 'false'); if (typeof _onPrefChange === 'function') _onPrefChange('location', this.checked); else _prefLocEnabled = this.checked;"
            style="width:18px;height:18px;accent-color:var(--accent);cursor:pointer">
          Ask for storage location on future items
        </label>
      </div>`;
    setTimeout(() => { const i = document.getElementById('wiz-loc-input'); if(i) i.focus(); }, 50);

  } else if (s.type === 'pickSoldItem') {
    const itemNum = (wizard.data.itemNum || '').trim();
    // Bugfix 2026-04-14: dedupe — was showing same item twice when the
    // collection row AND a companion (box/for-sale) row both matched.
    // v0.9.920: dedupe by PHYSICAL COPY (inventoryId), not itemNum|variation —
    // the old rule also hid genuine second copies, so you couldn't pick which
    // copy to sell. Phantom companion rows share the parent's inventoryId (Bug
    // 14) so they still collapse; rows without an inventoryId keep the old
    // itemNum|variation behavior (no regression on legacy data).
    const _seenSold = new Set();
    const matchKeys = Object.keys(state.personalData).filter(k => {
      const pd = state.personalData[k];
      // v0.9.923: shared matcher — agrees with save-time findPD (normalized + -P/-D)
      if (!(pd.owned && pdItemNumMatches(pd, itemNum))) return false;
      // Skip box-only rows (their itemNum ends in -BOX) — they're not sellable as main item
      if (String(pd.itemNum || '').endsWith('-BOX')) return false;
      const dk = pd.inventoryId || (pd.itemNum + '|' + (pd.variation || ''));
      if (_seenSold.has(dk)) return false;
      _seenSold.add(dk);
      return true;
    });
      const selected = wizard.data.selectedSoldKey || '';
    body.innerHTML = `
      <div style="padding-top:0.5rem;display:flex;flex-direction:column;gap:0.5rem">
        ${matchKeys.length === 0 ? '<div style="color:var(--text-dim);font-size:0.85rem">No owned items found for this number.</div>' : ''}
        ${matchKeys.map(k => {
          const pd = state.personalData[k];
          const isSelected = selected === k;
          return `<button onclick="wizardPickSoldItem('${k}')" style="
            display:flex;align-items:flex-start;gap:0.75rem;padding:0.85rem 1rem;
            border-radius:10px;text-align:left;width:100%;cursor:pointer;
            font-family:var(--font-body);transition:all 0.15s;
            border:2px solid ${isSelected ? 'var(--accent)' : 'var(--border)'};
            background:${isSelected ? 'rgba(232,64,28,0.12)' : 'var(--surface2)'};
          ">
            <div style="flex:1">
              <div style="font-family:var(--font-mono);color:var(--accent2);font-size:0.9rem;font-weight:600">
                ${pd.itemNum}${pd.variation ? ' — Var ' + pd.variation : ''}
              </div>
              <div style="font-size:0.8rem;color:var(--text-mid);margin-top:0.3rem;display:flex;gap:1rem;flex-wrap:wrap">
                ${pd.inventoryId ? `<span style="font-family:var(--font-mono);color:var(--text-dim)">Inv #${pd.inventoryId}</span>` : ''}
                ${pd.condition ? `<span>Condition: <strong style="color:var(--text)">${pd.condition}</strong></span>` : ''}
                ${pd.hasBox === 'Yes' ? `<span style="color:var(--green)">✓ Has box</span>` : ''}
                ${pd.priceItem ? `<span>Paid: <strong style="color:var(--text)">$${parseFloat(pd.priceItem).toLocaleString()}</strong></span>` : ''}
                ${pd.allOriginal === 'Yes' ? `<span style="color:var(--accent2)">All original</span>` : ''}
              </div>
            </div>
            ${isSelected ? '<span style="color:var(--t-accent);font-size:1.1rem;align-self:center">✓</span>' : ''}
          </button>`;
        }).join('')}
        <button onclick="wizardPickSoldItem('__new__')" style="
          padding:0.75rem 1rem;border-radius:10px;text-align:left;width:100%;cursor:pointer;
          font-family:var(--font-body);font-size:0.85rem;transition:all 0.15s;
          border:2px solid ${selected==='__new__' ? 'var(--border)' : 'var(--border)'};
          background:var(--surface2);color:var(--text-dim);
        ">Not in my collection — enter details manually</button>
      </div>`;

  } else if (s.type === 'pickForSaleItem') {
    const itemNum = (wizard.data.itemNum || '').trim();
    // Bugfix 2026-04-14: dedupe — same fix as pickSoldItem.
    // v0.9.920: per-copy dedupe by inventoryId (see pickSoldItem note above).
    const _seenFs = new Set();
    const matchKeys = Object.keys(state.personalData).filter(k => {
      const pd = state.personalData[k];
      // v0.9.923: shared matcher — agrees with save-time findPD (normalized + -P/-D)
      if (!(pd.owned && pdItemNumMatches(pd, itemNum))) return false;
      if (String(pd.itemNum || '').endsWith('-BOX')) return false;
      const dk = pd.inventoryId || (pd.itemNum + '|' + (pd.variation || ''));
      if (_seenFs.has(dk)) return false;
      _seenFs.add(dk);
      return true;
    });
    const selected = wizard.data.selectedForSaleKey || '';
    body.innerHTML = `
      <div style="padding-top:0.5rem;display:flex;flex-direction:column;gap:0.5rem">
        ${matchKeys.length === 0 ? '<div style="color:var(--text-dim);font-size:0.85rem">No owned items found for this number.</div>' : ''}
        ${matchKeys.map(k => {
          const pd = state.personalData[k];
          const isSelected = selected === k;
          return `<button onclick="wizardPickForSaleItem('${k}')" style="
            display:flex;align-items:flex-start;gap:0.75rem;padding:0.85rem 1rem;
            border-radius:10px;text-align:left;width:100%;cursor:pointer;
            font-family:var(--font-body);transition:all 0.15s;
            border:2px solid ${isSelected ? '#e67e22' : 'var(--border)'};
            background:${isSelected ? 'rgba(230,126,34,0.12)' : 'var(--surface2)'};
          ">
            <div style="flex:1">
              <div style="font-family:var(--font-mono);color:var(--accent2);font-size:0.9rem;font-weight:600">
                ${pd.itemNum}${pd.variation ? ' — Var ' + pd.variation : ''}
              </div>
              <div style="font-size:0.8rem;color:var(--text-mid);margin-top:0.3rem;display:flex;gap:1rem;flex-wrap:wrap">
                ${pd.inventoryId ? `<span style="font-family:var(--font-mono);color:var(--text-dim)">Inv #${pd.inventoryId}</span>` : ''}
                ${pd.condition ? `<span>Condition: <strong style="color:var(--text)">${pd.condition}</strong></span>` : ''}
                ${pd.hasBox === 'Yes' ? `<span style="color:var(--green)">✓ Has box</span>` : ''}
                ${pd.priceItem ? `<span>Paid: <strong style="color:var(--text)">$${parseFloat(pd.priceItem).toLocaleString()}</strong></span>` : ''}
                ${pd.userEstWorth ? `<span>Est. Worth: <strong style="color:var(--text)">$${parseFloat(pd.userEstWorth).toLocaleString()}</strong></span>` : ''}
              </div>
            </div>
            ${isSelected ? '<span style="color:var(--t-orange);font-size:1.1rem;align-self:center">✓</span>' : ''}
          </button>`;
        }).join('')}
        <button onclick="wizardPickForSaleItem('__new__')" style="
          padding:0.75rem 1rem;border-radius:10px;text-align:left;width:100%;cursor:pointer;
          font-family:var(--font-body);font-size:0.85rem;transition:all 0.15s;
          border:2px solid var(--border);
          background:var(--surface2);color:var(--text-dim);
        ">Not in my collection — enter details manually</button>
      </div>`;

  } else if (s.type === 'pickRow') {
    const itemNum = (wizard.data.itemNum || '').trim();
    const matchKeys = Object.keys(state.personalData).filter(k => {
      const pd = state.personalData[k];
      // v0.9.924: shared matcher — consistent with the sold/for-sale pickers
      // (normalized + -P/-D bridging); raw === missed '210' vs stored '210-P'.
      return pdItemNumMatches(pd, itemNum);
    });
    const selected = wizard.data.selectedRowKey || '';
    body.innerHTML = `
      <div style="padding-top:0.5rem;display:flex;flex-direction:column;gap:0.5rem">
        ${matchKeys.map(k => {
          const pd = state.personalData[k];
          const hasBoxAlready = pd.hasBox === 'Yes';
          const isSelected = selected === k;
          return `<button onclick="wizardPickRow('${k}')" style="
            display:flex;align-items:center;gap:0.75rem;padding:0.85rem 1rem;
            border-radius:10px;text-align:left;width:100%;cursor:pointer;
            font-family:var(--font-body);transition:all 0.15s;
            border:2px solid ${isSelected ? 'var(--accent)' : 'var(--border)'};
            background:${isSelected ? 'rgba(232,64,28,0.12)' : 'var(--surface2)'};
          ">
            <div style="flex:1">
              <div style="font-family:var(--font-mono);color:var(--accent2);font-size:0.85rem">${pd.itemNum} ${pd.variation ? '— Var ' + pd.variation : ''}</div>
              <div style="font-size:0.8rem;color:var(--text-mid);margin-top:0.2rem">
                Condition: ${pd.condition || '—'} · 
                ${hasBoxAlready
                  ? '<span style="color:var(--accent2)">Already has a box — will add new row</span>'
                  : '<span style="color:var(--green)">No box yet — will update this row</span>'}
              </div>
            </div>
            ${isSelected ? '<span style="color:var(--t-accent);font-size:1rem">✓</span>' : ''}
          </button>`;
        }).join('')}
      </div>`;

  } else if (s.type === 'itemNumGrouping') {
    // ── SCREEN 1: Item Number + Grouping Buttons ──
    const _ingVal = wizard.data.itemNum || '';
    const _ingGrouping = wizard.data._itemGrouping || '';
    const _ingBoxOnly = wizard.data.boxOnly || false;
    const _ingPreFilled = !!wizard.data._fillItemMode && !!wizard.matchedItem && !!_ingVal;
    
    const _ingWrap = document.createElement('div');
    _ingWrap.style.cssText = 'padding-top:0.5rem';
    // v0.9.1970: on a computer the match list takes what is left of the box and
    // scrolls on its own; the step itself does not scroll (.wiz-ing-wide)
    if (!window.IS_MOBILE_UA && typeof _wizWide === 'function' && _wizWide()) _ingWrap.classList.add('wiz-ing-wide');
    
    if (_ingPreFilled) {
      // Item already known from Browse — show compact header + grouping buttons only
      const _mi = wizard.matchedItem;
      const _hdr = document.createElement('div');
      _hdr.style.cssText = 'background:var(--surface2);border:1.5px solid var(--border);border-radius:10px;padding:0.85rem 1rem;margin-bottom:0.75rem';
      _hdr.innerHTML = '<div style="font-family:var(--font-head);font-size:1.2rem;color:var(--t-accent);letter-spacing:0.03em;font-weight:700">No. ' + _ingVal + '</div>'
        + '<div style="font-size:0.82rem;color:var(--text-mid);margin-top:0.15rem">' + (_mi.roadName || _typeLabel(_mi) || '') + ((_mi.roadName || _typeLabel(_mi)) && _mi.description ? ' — ' : '') + (_mi.description || '') + '</div>';
      _ingWrap.appendChild(_hdr);
      
      const _prompt = document.createElement('div');
      _prompt.style.cssText = 'font-size:0.85rem;color:var(--text);font-weight:600;margin-bottom:0.5rem';
      _prompt.textContent = 'How are you adding this item?';
      _ingWrap.appendChild(_prompt);
    } else {
      // ── Type + Road filter dropdowns (above the search input) ──
      // All config-driven per item-search-filters-config.js. Only rendered
      // for tabs in applyToTabs (collection / want), only if distinct
      // values in current era master data meet showOnlyIfAtLeast threshold.
      const _isfCfg = window.ITEM_SEARCH_FILTERS || {};
      const _isfUi  = _isfCfg.ui || {};
      const _isfSz  = _isfCfg.sizing || {};
      // Phase 2b streamline: Type/Road filter dropdowns disabled — they
      // don't help when adding (user has item in hand, knows the number).
      // The setTimeout wiring below silently no-ops when dropdowns aren't rendered.
      const _isfApply = false;
      // Small local escape — wizard.js does not ship a global one.
      function _esc(s) {
        return String(s == null ? '' : s)
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
      }
      if (_isfApply && typeof getMasterDistinct === 'function') {
        // Session 119: 22 clean tier-1 buckets (matches browse Phase C).
        var _isfTypes = ((typeof _bucketsInCurrentEra === 'function') ? _bucketsInCurrentEra() : (window.TYPE_BUCKETS || []).map(function(b){ return b.label; }));
        var _isfRoads = getMasterDistinct('roadName');
        var _isfMin = _isfCfg.showOnlyIfAtLeast || 2;
        var _isfShowType = _isfTypes.length >= _isfMin;
        var _isfShowRoad = _isfRoads.length >= _isfMin;
        if (_isfShowType || _isfShowRoad) {
          var _isfFilterBar = document.createElement('div');
          _isfFilterBar.style.cssText =
            'display:flex;gap:' + (_isfSz.gapPx || 8) + 'px;margin-bottom:0.5rem;flex-wrap:wrap';
          var _mkDrop = function(fieldId, label, values, currentVal) {
            var wrap = document.createElement('div');
            wrap.style.cssText = 'flex:1;min-width:130px';
            var opts = '<option value="">' + _esc(_isfUi.anyLabel || '(any)') + '</option>' +
              values.map(function(v) {
                var sel = v === currentVal ? ' selected' : '';
                return '<option value="' + _esc(v) + '"' + sel + '>' + _esc(v) + '</option>';
              }).join('');
            wrap.innerHTML =
              '<div style="font-size:0.7rem;color:var(--text-dim);margin-bottom:0.2rem;' +
                'letter-spacing:0.06em;text-transform:uppercase;font-weight:600">' + _esc(label) + '</div>' +
              '<select id="' + fieldId + '" style="' +
                'width:100%;padding:0.5rem 0.65rem;font-size:' + (_isfSz.fontPx || 14) + 'px;' +
                'background:var(--surface2);color:var(--text);border:1px solid var(--border);' +
                'border-radius:8px;min-height:' + (_isfSz.minHeightPx || 44) + 'px' +
              '">' + opts + '</select>';
            return wrap;
          };
          if (_isfShowType) {
            _isfFilterBar.appendChild(_mkDrop(
              'wiz-search-type', _isfUi.typeLabel || 'Type',
              _isfTypes, wizard.data._searchFilterType || ''));
          }
          if (_isfShowRoad) {
            _isfFilterBar.appendChild(_mkDrop(
              'wiz-search-road', _isfUi.roadLabel || 'Road name',
              _isfRoads, wizard.data._searchFilterRoad || ''));
          }
          _ingWrap.appendChild(_isfFilterBar);
          if (_isfUi.hint) {
            var _isfHint = document.createElement('div');
            _isfHint.style.cssText = 'font-size:0.72rem;color:var(--text-dim);margin-bottom:0.55rem;font-style:italic';
            _isfHint.textContent = _isfUi.hint;
            _ingWrap.appendChild(_isfHint);
          }
        }
      }

      // Normal entry — show item number input + inline "Box Only" checkbox
      // (Session 115: checkbox moved here so it lives next to the input
      // instead of as a separate card below the Found banner. Checking it
      // BEFORE picking a suggestion routes to the box-only flow; leaving
      // it unchecked lets the suggestion tap auto-advance as before.)
      const _ingInputRow = document.createElement('div');
      _ingInputRow.style.cssText = 'display:flex;gap:0.5rem;align-items:flex-start';
      _ingInputRow.innerHTML = `
        <div style="flex:1;min-width:0">
          <input type="text" id="wiz-input" value="${_ingVal}" placeholder="e.g. 726, 2046, 6464-1"
            autocomplete="off"
            style="width:100%;background:var(--bg);border:1px solid var(--border);border-radius:8px;
            padding:0.75rem 1rem;color:var(--text);font-family:var(--font-body);font-size:1rem;outline:none;box-sizing:border-box"
            oninput="wizard.data.itemNum=this.value; debouncedItemSuggestions(this.value); _updateGroupingButtons(); _wizOwnedRefresh();"
            onkeydown="handleSuggestionKey(event)">
        </div>
        <label onclick="toggleBoxOnly()"${typeof rrTermAttrs === 'function' ? rrTermAttrs('boxOnly') : ''} data-box-only-checkbox="1" style="
          display:flex;align-items:center;gap:0.45rem;flex-shrink:0;
          padding:0.75rem 0.7rem;border-radius:8px;cursor:pointer;transition:all 0.15s;
          border:2px solid ${_ingBoxOnly ? 'var(--accent2)' : 'var(--border)'};
          background:${_ingBoxOnly ? 'rgba(201,146,42,0.1)' : 'var(--surface2)'};
        ">
          <div style="
            width:18px;height:18px;border-radius:4px;flex-shrink:0;
            border:2px solid ${_ingBoxOnly ? 'var(--accent2)' : 'var(--border)'};
            background:${_ingBoxOnly ? 'var(--accent2)' : 'transparent'};
            display:flex;align-items:center;justify-content:center;
            font-size:0.7rem;color:white;font-weight:700;
          ">${_ingBoxOnly ? '&#10003;' : ''}</div>
          <span style="font-size:0.82rem;font-weight:600;white-space:nowrap;color:${_ingBoxOnly ? 'var(--accent2)' : 'var(--text-mid)'}">Box Only</span>
        </label>`;
      // v0.9.1929 (Brad): "Add a picture first" — at the end of this row on a
      // computer, its own line under it on a phone. Collection adds only (the
      // flow that ends at a Photos step).
      if (wizard.tab === 'collection' && typeof _wizPicFirstBtn === 'function') {
        var _pfBtn = _wizPicFirstBtn();
        if (window.IS_MOBILE_UA) { _pfBtn.style.width = '100%'; _pfBtn.style.marginTop = '0.5rem'; }
        else if (typeof _wizOneWidth === 'function' && _wizOneWidth()) {
          // v0.9.1972 (Brad: "Add the picture first button to the left … and
          // the photo id to the right", under the number row): on a computer
          // the number row is just the number and Box Only, and under it a
          // row of two equal halves — Add a picture first | Photo ID.
          var _pidRow = document.createElement('div');
          _pidRow.className = 'wiz-pid-row';
          _pidRow.appendChild(_pfBtn);
          _ingInputRow.classList.add('wiz-num-row');
          _ingInputRow._pidRow = _pidRow;
        }
        else _ingInputRow.appendChild(_pfBtn);
        if (window.IS_MOBILE_UA) _ingInputRow._pfBtn = _pfBtn;
      }
      // Session 176: Manufacturer / Era / Type filter bar above the search box.
      // v0.9.716 (Brad): the WANT flow uses this same itemNumGrouping screen
      // (Session 161+) — v715 patched the old text-step path that want no
      // longer renders. Gate widened so want gets the bar (+Scale) here.
      if ((wizard.tab === 'collection' || wizard.tab === 'want') && typeof _buildItemSearchFiltersDOM === 'function') {
        try { var _ingFilters = _buildItemSearchFiltersDOM(); if (_ingFilters) _ingWrap.appendChild(_ingFilters); } catch(e) { console.warn('[add filters]', e); }
      }
      _ingWrap.appendChild(_ingInputRow);
      if (_ingInputRow._pfBtn) _ingWrap.appendChild(_ingInputRow._pfBtn);   // v0.9.1929: phone — its own line
      if (_ingInputRow._pidRow) _ingWrap.appendChild(_ingInputRow._pidRow);   // v0.9.1972: computer — picture first | Photo ID

      // v0.9.1037 (Brad: "the picker is cut off on the right side"). The
      // suggestion list used to live INSIDE the input's column, which shares
      // the row with the Box Only checkbox — so on a phone it only got about
      // 58% of the width and every row was clipped mid-word, taking the
      // "View on ..." link with it. It is a full-width row of its own now,
      // below the input, the same as on every other step.
      const _ingSug = document.createElement('div');
      _ingSug.id = 'wiz-suggestions';
      _ingSug.style.cssText = 'display:none;flex-direction:column;gap:1px;margin-top:4px;width:100%;max-height:340px;overflow-y:auto;overflow-x:hidden;box-sizing:border-box;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:4px;-webkit-overflow-scrolling:touch';
      _ingWrap.appendChild(_ingSug);

      // Match display
      const _ingMatchDiv = document.createElement('div');
      _ingMatchDiv.id = 'wiz-match';
      _ingMatchDiv.style.cssText = 'margin-top:0.5rem';
      _ingWrap.appendChild(_ingMatchDiv);
    }
    
    // Grouping buttons container (populated dynamically)
    const _ingGroupDiv = document.createElement('div');
    _ingGroupDiv.id = 'wiz-grouping-btns';
    _ingGroupDiv.style.cssText = 'margin-top:0.75rem;display:none';
    // v0.9.1476 (Brad: "need to see the engine or engine+tender buttons
    // without scrolling"): like the Photo ID block (v1474), these sit ABOVE
    // the suggestion list — the grouping choice is the user's NEXT action
    // when an engine number lands; the list must not bury it.
    var _ingSugRef2 = _ingWrap.querySelector('#wiz-suggestions');
    if (_ingSugRef2) _ingWrap.insertBefore(_ingGroupDiv, _ingSugRef2);
    else _ingWrap.appendChild(_ingGroupDiv);
    
    // Identify by photo button (only when entering manually).
    // v0.9.1038 (Brad): on phones it lives in the footer instead — see
    // #wizard-idphoto-btn — so this full-width block is desktop-only there.
    if (!_ingPreFilled && !window.IS_MOBILE_UA) {
      const _ingPhotoBtn = document.createElement('button');
      // v0.9.1360: given an id so the help guide (and any test) can point at
      // it. It had NO id and NO class — only a style attribute — so the only
      // way to find it was by its text, and a guide that finds its target by
      // reading words on screen breaks the moment the wording changes.
      _ingPhotoBtn.id = 'wiz-photoid-block';
      _ingPhotoBtn.onclick = function() { if (typeof _wizScanBarcode === 'function') _wizScanBarcode(); else openIdentify('wizard'); };
      _ingPhotoBtn.style.cssText = 'width:100%;margin-top:0.6rem;padding:0.65rem 1rem;border-radius:8px;border:1.5px dashed #2980b9;background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 8%, var(--bg-card));color:var(--t-link);font-family:var(--font-head);font-size:0.78rem;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:0.5rem;transition:all 0.15s';
      _ingPhotoBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 0 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg> <span class="wiz-pid-lead">Don\x27t know the number? </span>Photo ID';
      _ingPhotoBtn.title = 'Don\x27t know the number? Identify it from a photo';
      // v0.9.1474 (Brad: "dont want to have to scroll down to see photo id
      // button"): a long suggestion list pushed this below the fold. It sits
      // directly under the input row now, ABOVE the list — always visible.
      var _ingSugRef = _ingWrap.querySelector('#wiz-suggestions');
      // v0.9.1970 (Brad: step 1 "scrolls once the match list shows"): on a
      // computer's wide box it ends the number row instead of taking a row of
      // its own — number · Box Only · Add a picture first · Photo ID.
      var _ingRow = _ingWrap.querySelector('[data-box-only-checkbox]');
      _ingRow = _ingRow ? _ingRow.parentElement : null;
      var _ingPidRow = _ingWrap.querySelector('.wiz-pid-row');
      if (_ingPidRow) {
        // v0.9.1972: the right half of the row under the number, full wording
        _ingPhotoBtn.classList.add('wiz-photoid-half');
        _ingPidRow.appendChild(_ingPhotoBtn);
      } else if (_ingRow && typeof _wizWide === 'function' && _wizWide()) {
        _ingPhotoBtn.classList.add('wiz-photoid-inrow');
        _ingRow.appendChild(_ingPhotoBtn);
      } else if (_ingSugRef) _ingWrap.insertBefore(_ingPhotoBtn, _ingSugRef);
      else _ingWrap.appendChild(_ingPhotoBtn);

      // v0.9.674 (Brad): ONE identify button — the yellow wording with the blue
      // styling, pointing at the unified Identify-from-Photo flow (which offers
      // gallery pick on desktop and Lens/AI fallbacks). Old second button +
      // desktop note removed.
      // v0.9.993 (Brad): the "Adding something else?" chip row is retired —
      // the ITEM TYPE dropdown at the top of the modal (wizard-kind-bar,
      // synced in renderWizardStep) is now the one place to switch flows.
    }
    
    body.innerHTML = '';
    body.appendChild(_ingWrap);
    
    setTimeout(function() {
      if (!_ingPreFilled) {
        var inp = document.getElementById('wiz-input');
        if (inp) {
          // v0.9.669 (Brad): no auto-keyboard on phones — it buried the
          // Identify-by-Photo button. Wiring stays; only the focus is gated.
          // v0.9.1926: the cursor goes in WITHOUT scrolling, and the step
          // opens at the top — the filters above the box stay in view.
          if (!window.IS_MOBILE_UA) { try { inp.focus({ preventScroll: true }); } catch (eF) { inp.focus(); } }
          try { var _wb0 = document.getElementById('wizard-body'); if (_wb0) _wb0.scrollTop = 0; } catch (eS) {}
          inp.addEventListener('input', debounceItemLookup);
          if (inp.value) { updateItemSuggestions(inp.value); }
        }
        // Wire Type + Road filter dropdowns. Each change:
        //   1. Persists its choice on wizard.data
        //   2. Repopulates the OTHER dropdown so only values that exist in
        //      combination with the current selection appear (e.g. pick
        //      Type=Caboose → Road list narrows to roads that have cabooses).
        //   3. If the other dropdown's previously-selected value is no
        //      longer available, it's silently cleared (state too).
        //   4. Refreshes the suggestion list.
        //
        // Helper below is defined once and reused for both directions.
        // NOTE: _isfUi and the _esc helper from the render block live in
        // a DIFFERENT scope than this setTimeout callback. Read config
        // directly from window.ITEM_SEARCH_FILTERS and use a local _esc.
        // Session 176: wire the Manufacturer / Era / Type filter dropdowns via
        // the shared helper (handles Era + auto-Modern). Replaces the old
        // inline Type/Road-only wiring so the new dropdowns work + no double-bind.
        if (typeof _wireItemSearchFilters === 'function') _wireItemSearchFilters();
      } else {
        // Override title for pre-filled items
        var _tEl = document.getElementById('wizard-title');
        if (_tEl) _tEl.textContent = 'Add to Collection';
      }
      _updateGroupingButtons();
    }, 50);

  } else if (s.type === 'itemPicker') {
    // ── SCREEN 1b: Partial match picker ──
    const _matches = wizard.data._partialMatches || [];
    const _query = wizard.data._partialQuery || '';
    const _wrap = document.createElement('div');
    _wrap.style.cssText = 'display:flex;flex-direction:column;gap:0.4rem;padding-top:0.25rem';

    const _info = document.createElement('div');
    _info.style.cssText = 'font-size:0.82rem;color:var(--text-dim);margin-bottom:0.4rem';
    _info.textContent = _matches.length + ' item' + (_matches.length !== 1 ? 's' : '') + ' matching "' + _query + '" — tap to select';
    _wrap.appendChild(_info);

    const _list = document.createElement('div');
    _list.style.cssText = 'display:flex;flex-direction:column;gap:0.35rem;max-height:55vh;max-height:55dvh;overflow-y:auto;-webkit-overflow-scrolling:touch';

    // v0.9.2031: these rows only CONTAIN the typed number (wizardNext). The
    // first choice keeps the number as typed — the catalog lacks it — and each
    // row says its maker and why it is here. Words: RR_ADD_TYPED via rrTypedWords.
    const _typedNum = String(wizard.data._partialNum || _query.split(/\s+/)[0] || '').trim();
    if (_typedNum && typeof rrTypedWords === 'function') {
      const tBtn = document.createElement('button');
      tBtn.setAttribute('data-typed-num', _typedNum);
      tBtn.style.cssText = 'text-align:left;width:100%;padding:0.7rem 0.9rem;border:2px dashed var(--accent2);background:var(--surface2);border-radius:10px;cursor:pointer;color:var(--text);font-family:var(--font-body);display:flex;flex-direction:column;gap:0.15rem;transition:all 0.12s';
      const tL1 = document.createElement('div'); tL1.style.cssText = 'font-weight:600;font-size:0.92rem'; tL1.textContent = rrTypedWords('useTyped', _typedNum);
      const tL2 = document.createElement('div'); tL2.style.cssText = 'font-size:0.78rem;color:var(--text-dim);line-height:1.35'; tL2.textContent = rrTypedWords('useTypedSub', _typedNum);
      tBtn.appendChild(tL1); tBtn.appendChild(tL2);
      tBtn.onclick = function() {
        wizard.data.itemNum = _typedNum;
        wizard.data._typedAsIs = _typedNum.toLowerCase();
        wizard.data._partialMatches = [];
        wizard.matchedItem = null;
        delete wizard.data._suggestedRoadName;
        delete wizard.data._suggestedItemType;
        // Back to the number step with the typed number standing; its Next
        // now walks past the picker (no partials) to the details.
        wizard.step = wizard.step - 1;
        renderWizardStep();
      };
      _list.appendChild(tBtn);
    }

    _matches.forEach(function(m) {
      const desc = m.description || m.roadName || '';
      const road = m.roadName || '';
      const sub = (road && desc && road !== desc) ? road + ' — ' + desc : (desc || road);
      const btn = document.createElement('button');
      btn.style.cssText = 'text-align:left;width:100%;padding:0.7rem 0.9rem;border:2px solid var(--border);background:var(--surface2);border-radius:10px;cursor:pointer;color:var(--text);font-family:var(--font-body);display:flex;flex-direction:column;gap:0.15rem;transition:all 0.12s';
      btn.innerHTML = '<div style="font-family:var(--font-mono);font-weight:700;font-size:0.95rem;color:var(--accent2)">' + m.itemNum + '</div>'
        + (sub ? '<div style="font-size:0.78rem;color:var(--text-dim);line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + sub + '</div>' : '');
      if (_typedNum && typeof rrTypedWords === 'function' && typeof rrRowMakerWord === 'function') {
        const cChip = document.createElement('span');
        cChip.setAttribute('data-contains-num', _typedNum);
        cChip.style.cssText = 'font-size:0.7rem;font-weight:700;letter-spacing:0.04em;font-family:var(--font-body);color:var(--warn);background:transparent;border:1px solid currentColor;padding:0.1rem 0.4rem;border-radius:4px;margin-left:0.5rem;vertical-align:middle';
        cChip.textContent = rrTypedWords('contains', _typedNum, rrRowMakerWord(m));
        btn.firstChild.appendChild(cChip);
      }
      btn.onclick = function() {
        wizard.data.itemNum = m.itemNum;
        wizard.data._partialMatches = [];
        wizard.matchedItem = m;
        // Go back to itemNumGrouping with the selected number filled in
        wizard.step = wizard.step - 1;
        renderWizardStep();
      };
      _list.appendChild(btn);
    });
    _wrap.appendChild(_list);
    body.innerHTML = '';
    body.appendChild(_wrap);

  } else if (s.type === 'conditionDetails') {
    // ── SCREEN 3: Multi-column Condition & Details ──
    const _cdGrouping = wizard.data._itemGrouping || 'single';
    const _cdItemNum = (wizard.data.itemNum || '').trim();

    // Detect item type for field hiding
    // _cdIsSimplified = Science/Construction: hide IS, Master Box, Error (keep All Original, Has Box)
    // _cdIsPaperLike = Catalog/Paper/IS/Other/Service: hide ALL toggles (All Original, Has Box, IS, Master Box, Error)
    // v0.9.1034: preference-aware fallback — a bare findMaster() here took
    // the first row for the number, which is how the Atlas hopper turned up
    // on a Lionel item.
    // 2026-11-01: the add's ONE row (_wizAddRow) — step 2 never looks the
    // number up again. No row → no catalog description and no "View on" link.
    const _cdMaster = _wizAddRow();
    const _cdItemType = (_cdMaster && _cdMaster.itemType) ? _cdMaster.itemType : '';
    const _cdMasterTab = (_cdMaster && _cdMaster._tab) ? _cdMaster._tab : '';
    const _cdIsSimplified = ['Science Set','Construction Set'].includes(_cdItemType);
    const _cdIsPaperLike = ['Catalog','Instruction Sheet'].includes(_cdItemType)
      || [SHEET_TABS.paper, SHEET_TABS.other, SHEET_TABS.serviceTools].includes(_cdMasterTab)
      || _cdItemType.toLowerCase().includes('paper') || _cdItemType.toLowerCase().includes('catalog');
    const _cdHideToggles = _cdIsSimplified || _cdIsPaperLike;

    // Pre-populate defaults from preferences (only if not already set)
    // Skip defaults for fields that will be hidden to prevent them leaking to confirm screen
    const _defAllOrig  = _prefGet('lv_def_allOriginal', 'Yes');
    const _defHasBox   = _prefGet('lv_def_hasBox',      'No');
    const _defHasIS    = _prefGet('lv_def_hasIS',       'No');
    const _defIsError  = _prefGet('lv_def_isError',     'No');
    const _defMasterBox = _prefGet('lv_def_masterBox',  'No');
    // In set mode, only pre-populate main item (no tender/unit2/unit3)
    // For regular items, only pre-populate prefixes that match the grouping
    // Item subjects (prefixes) — single source of truth (Decision Map #3, getItemSubjects in app.js).
    let _allPrefixes = (typeof getItemSubjects === 'function')
      ? getItemSubjects(wizard.data).map(function (s) { return s.prefix; })
      : [''];
    if (!_cdIsPaperLike) {
      _allPrefixes.forEach(function(p) {
        const origKey  = p ? p + 'AllOriginal' : 'allOriginal';
        const boxKey   = p ? p + 'HasBox'      : 'hasBox';
        const errKey   = p ? p + 'IsError'     : 'isError';
        if (!_cdIsSimplified) {
          if (!wizard.data[origKey]) wizard.data[origKey] = _defAllOrig;
          if (!wizard.data[boxKey])  wizard.data[boxKey]  = _defHasBox;
        } else {
          // Simplified (Science/Construction): keep allOriginal + hasBox, skip error
          if (!wizard.data[origKey]) wizard.data[origKey] = _defAllOrig;
          if (!wizard.data[boxKey])  wizard.data[boxKey]  = _defHasBox;
        }
        if (!wizard.data._setMode && !_cdHideToggles && !wizard.data[errKey]) wizard.data[errKey] = _defIsError;
      });
      // ── v0.9.1585 (Brad: "you say yes and it doesn't show yes when
      // saved") — an EXISTING -IS row answers before any preference does.
      // Saving Yes creates a grouped {itemNum}-IS row (S154) but never
      // stored the answer on the item, so every revisit re-defaulted to
      // the lv_def_hasIS preference ('No') and the screen lied.
      // 2026-12-01 (isyesno, review): that lookup went by item NUMBER — any owned {num}-IS row —
      // so a second copy borrowed the first copy's sheet, and now that the answer is SAVED on the
      // item's row (Has Instruction Sheet) the borrowed Yes would stick for good. Only a copy being
      // finished (Quick Entry / photo fill) is revisited here, and it answers with ITS OWN answer —
      // THE answer (rrCopyHasIS: its plain Yes, or a sheet record of its own). A brand-new add starts
      // from the preference; the save still never makes a twin -IS piece (wizard-save.js _isAlready).
      if (!_cdHideToggles && !wizard.data.hasIS && wizard.data._existingInventoryId) {
        try {
          var _exPd = (state.personalData || {})[wizard.data._existingInventoryId];
          if (_exPd && typeof rrCopyHasIS === 'function' && rrCopyHasIS(_exPd)) {
            wizard.data.hasIS = 'Yes';
            if (typeof rrCopyISRecord === 'function' && rrCopyISRecord(_exPd)) wizard.data._hasISExisting = true;   // save-side: do not create a twin
          } else if (_exPd && String(_exPd.hasIS == null ? '' : _exPd.hasIS).trim().toLowerCase() === 'no') {
            wizard.data.hasIS = 'No';   // its own stored No wins over the preference too
          }
        } catch (eEx) {}
      }
      if (!_cdHideToggles && !wizard.data.hasIS) wizard.data.hasIS = _defHasIS;
      if (!_cdHideToggles && !wizard.data._setMode && !wizard.data.hasMasterBox) wizard.data.hasMasterBox = _defMasterBox;
    }

    // Determine columns
    // Bugfix 2026-04-14: include the master description on each column so users
    // can visually verify the item after a barcode scan (where they only see the #).
    const _cdMainDesc = _composeRoadDesc(_cdMaster);
    const _cdCols = [];
    if (_cdGrouping === 'engine_tender') {
      const _tenders = getMatchingTenders(_cdItemNum);
      const _tenderNum = wizard.data.tenderMatch || (_tenders.length > 0 ? _tenders[0] : '');
      _cdCols.push({ id: 'main', label: '\u{1F682} No. ' + _cdItemNum, prefix: '', isEngine: true, description: _cdMainDesc });
      // Session 159: tender column shows picker UI until user confirms.
      const _tConf = !!wizard.data._tenderConfirmed;
      const _tCandidates = window.getTenderCandidates ?
        window.getTenderCandidates(_cdItemNum, wizard.data.variation) : [];
      _cdCols.push({
        id: 'tender', prefix: 'tender', isTender: true,
        label: _tConf
          ? ('\u{1F4E6} Tender: ' + (wizard.data.tenderMatch === 'Unknown' ? 'Unknown' : _tenderNum))
          : '\u{1F4E6} Tender',
        pickerMode: !_tConf,
        candidates: _tCandidates,
      });
    } else if (_cdGrouping === 'aa') {
      _cdCols.push({ id: 'main', label: '\u{1F535} A Unit: ' + _cdItemNum + '-P', prefix: '', sublabel: 'Powered', description: _cdMainDesc });
      _cdCols.push({ id: 'unit2', label: '\u{1F535} A Unit: ' + _cdItemNum + '-D', prefix: 'unit2', sublabel: 'Dummy' });
    } else if (_cdGrouping === 'ab') {
      const _bUnit = getSetPartner(_cdItemNum) || (_cdItemNum + 'C');
      _cdCols.push({ id: 'main', label: '\u{1F535} A Unit: ' + _cdItemNum + '-P', prefix: '', sublabel: 'Powered', description: _cdMainDesc });
      _cdCols.push({ id: 'unit2', label: '\u{1F535} B Unit: ' + _bUnit, prefix: 'unit2' });
    } else if (_cdGrouping === 'aba') {
      const _bUnit2 = getSetPartner(_cdItemNum) || (_cdItemNum + 'C');
      _cdCols.push({ id: 'main', label: '\u{1F535} A Unit: ' + _cdItemNum + '-P', prefix: '', sublabel: 'Powered', description: _cdMainDesc });
      _cdCols.push({ id: 'unit2', label: '\u{1F535} B Unit: ' + _bUnit2, prefix: 'unit2' });
      _cdCols.push({ id: 'unit3', label: '\u{1F535} A Unit: ' + _cdItemNum + '-D', prefix: 'unit3', sublabel: 'Dummy' });
    } else {
      // Single item
      _cdCols.push({ id: 'main', label: 'No. ' + _cdItemNum, prefix: '', description: _cdMainDesc });
    }
    
    const _colCount = _cdCols.length;
    // v0.9.1232: one item, wide screen -> its fields run in two columns instead
    // of one tall stack. Multi-unit adds already use the width for their units
    // and must not also split each unit in half.
    const _cd2up = _colCount === 1 && _wizWide();
    const _isMobile = window.innerWidth < 600;
    
    function _buildCondCol(col) {
      const p = col.prefix;
      const condKey = p ? p + 'Condition' : 'condition';
      const origKey = p ? p + 'AllOriginal' : 'allOriginal';
      const modKey = p ? p + 'NotOriginalDesc' : 'notOriginalDesc';
      const boxKey = p ? p + 'HasBox' : 'hasBox';
      const boxCondKey = p ? p + 'BoxCond' : 'boxCond';
      
      const condVal = wizard.data[condKey] || 7;
      const origVal = wizard.data[origKey] || '';
      const modVal = wizard.data[modKey] || '';
      const boxVal = wizard.data[boxKey] || '';
      const boxCondVal = wizard.data[boxCondKey] || 7;

      // Compact button builder: tiny inline Yes/No or Yes/No/Unk
      const _smallBtn = (dataKey, val, choices, toggleFn) => {
        let h = '<div style="display:flex;gap:2px;flex-shrink:0">';
        choices.forEach(c => {
          const sel = val === c;
          const isErr = c === 'Yes' && dataKey.includes('Error');
          const selColor = isErr ? '#e74c3c' : 'var(--accent)';
          const selBg = isErr ? 'rgba(231,76,60,0.15)' : 'rgba(232,64,28,0.12)';
          const label = c === 'Unknown' ? 'Unk' : c;
          h += '<button onclick="' + toggleFn(c) + '" style="padding:0.2rem 0.35rem;border-radius:4px;font-size:0.65rem;cursor:pointer;border:1px solid ' + (sel ? selColor : 'var(--border)') + ';background:' + (sel ? selBg : 'var(--bg)') + ';color:' + (sel ? selColor : 'var(--text-mid)') + ';font-family:var(--font-body);line-height:1">' + label + '</button>';
        });
        h += '</div>';
        return h;
      };
      // Inline row: label left, buttons right, forced single line
      // v0.9.2027: termKey makes the question a defined word (RR_TERMS, config.js)
      const _inlineRow = (label, buttons, mb, termKey) => {
        return '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.3rem;margin-bottom:' + (mb || '0.35rem') + ';flex-wrap:nowrap">'
          + '<span' + (termKey && typeof rrTermAttrs === 'function' ? rrTermAttrs(termKey) : '') + ' style="font-size:0.65rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.03em;white-space:nowrap;flex-shrink:1;min-width:0;overflow:hidden;text-overflow:ellipsis">' + label + '</span>'
          + buttons + '</div>';
      };
      
      let html = '<div class="cd-col' + (_cd2up ? ' cd-2up' : '') + '" style="flex:1;min-width:' + (_isMobile ? '100%' : '200px') + ';background:var(--surface2);border-radius:10px;padding:0.75rem;border:1px solid var(--border)">';
      var _cdExtLink = '';
      if (col.id === 'main' && _cdMaster && typeof window._itemExternalLinkURL === 'function') {
        var _cdU = window._itemExternalLinkURL(_cdMaster);
        if (_cdU) {
          var _cdLbl = (typeof window._externalSiteLabel === 'function') ? window._externalSiteLabel(_cdU) : 'External';
          // v0.9.1190: measured live at 89x15 with zero padding \u2014 the whole
          // clickable box was the height of the lettering, so Brad's clicks
          // landed on dead space beside it and nothing opened. Same wording,
          // now a real target (~34px tall). Palette vars only: the colour
          // ratchet does not move.
          _cdExtLink = '<div style="margin-bottom:0.35rem"><a href="' + _cdU + '" target="_blank" rel="noopener" '
            + 'style="display:inline-flex;align-items:center;gap:0.3rem;font-size:0.78rem;color:var(--accent2);'
            + 'text-decoration:none;padding:0.45rem 0.7rem;border:1px solid var(--border);border-radius:6px;'
            + 'background:var(--bg);min-height:34px;box-sizing:border-box">View on ' + _cdLbl + ' \u2197</a></div>';
        }
      }
      // v0.9.1969 (Brad: "why do we have to scroll it"): on a computer the
      // item's name and its "View on …" button share ONE line (.cd-head, the
      // button on the right) — the button's own row was most of what ran the
      // step past a laptop window.
      html += '<div class="cd-head"><div class="cd-head-text">'
        + '<div style="font-weight:700;font-size:0.82rem;color:var(--accent2);padding-bottom:0.2rem">' + col.label + (col.sublabel ? ' <span style=\"font-weight:400;color:var(--text-dim);font-size:0.75rem\">(' + col.sublabel + ')</span>' : '')
        // 2026-11-01: the maker · era tag of the add's row — the same helper as the list and the banner
        + ((col.id === 'main' && _cdMaster && typeof rrRowTagHtml === 'function') ? ' ' + rrRowTagHtml(_cdMaster, 'rr-row-tag-cd') : '')
        + '</div>'
        + (col.description ? '<div style="font-size:0.78rem;color:var(--text-mid);font-style:italic;margin-bottom:0.35rem;line-height:1.35">' + String(col.description).replace(/</g,'&lt;') + '</div>' : '')
        // v0.9.1873: a cancelled item says so on the step that describes it
        + ((col.id === 'main' && _cdMaster && typeof rrCatalogStatusChip === 'function') ? rrCatalogStatusChip(_cdMaster, { block: true }) : '')
        // v0.9.1237: what used to be the Atlas "Track configuration" and MTH
        // "MTH product line" steps. Catalog facts, so they sit with the
        // description — above the questions, never among them.
        + (col.id === 'main' ? _cdEraFacts(_cdMaster, wizard.data._era).map(function (f) {
            return '<div style="display:flex;gap:0.4rem;align-items:baseline;margin-bottom:0.2rem">'
              + '<span style="font-size:0.62rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;white-space:nowrap">' + rrEsc(f.label) + '</span>'
              + '<span style="font-size:0.8rem;color:var(--accent2);font-weight:600">' + rrEsc(f.value) + '</span>'
              + '</div>';
          }).join('') : '')
        + '</div>' + _cdExtLink + '</div>'
        + '<div style="margin-bottom:0.5rem;padding-bottom:0.4rem;border-bottom:1px solid var(--border)"></div>'
        // v0.9.1232: everything below is a grid cell. One column as before;
        // two side by side when .cd-2up is on. Each block is wrapped so a
        // question can never be parted from the field it reveals.
        + '<div class="cd-fields">';

      // Session 159: tender picker mode. Show radio candidates instead of
      // condition fields until the user confirms which tender they have.
      if (col.pickerMode && col.isTender) {
        html += '<div style="font-size:0.78rem;color:var(--text-mid);margin-bottom:0.5rem;font-style:italic">Which tender came with it?</div>';
        var _selTender = wizard.data._tenderConfirmed ? (wizard.data.tenderMatch || '') : '';
        var _cands = col.candidates || [];
        if (_cands.length === 0) {
          // No documented pairings - fall back to known tenders for this engine
          var _kt = getMatchingTenders((wizard.data.itemNum||'').trim());
          _cands = _kt.map(function(n) { return { itemNum: n, year: '', varNum: 1, variationSpecific: false }; });
        }
        var _rad = function(val, label, sub) {
          var sel = _selTender === val;
          return '<button type="button" onclick="_pickTender(\''+ val + '\')" '
            + 'style="display:flex;align-items:center;gap:0.6rem;width:100%;padding:0.55rem 0.75rem;margin-bottom:0.35rem;'
            + 'border-radius:8px;border:1.5px solid ' + (sel ? 'var(--accent)' : 'var(--border)') + ';'
            + 'background:' + (sel ? 'rgba(232,64,28,0.12)' : 'var(--bg)') + ';'
            + 'color:var(--text);cursor:pointer;text-align:left;font-family:var(--font-body)">'
            + '<span style="width:14px;height:14px;border-radius:50%;border:2px solid ' + (sel ? 'var(--accent)' : 'var(--border)') + ';'
            + 'background:' + (sel ? 'var(--accent)' : 'transparent') + ';flex-shrink:0"></span>'
            + '<div style="flex:1;min-width:0">'
            + '<div style="font-weight:600;font-size:0.85rem">' + label + '</div>'
            + (sub ? '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.1rem">' + sub + '</div>' : '')
            + '</div></button>';
        };
        _cands.forEach(function(c) {
          var sub = c.variationSpecific
            ? 'Paired with this variation' + (c.year ? ' (' + c.year + ')' : '')
            : 'Also documented with this engine' + (c.year ? ' (' + c.year + ')' : '');
          html += _rad(c.itemNum, c.itemNum, sub);
        });
        // "Other tender" - opens the existing search modal
        html += '<button type="button" onclick="_showTenderPicker()" '
          + 'style="display:flex;align-items:center;gap:0.6rem;width:100%;padding:0.55rem 0.75rem;margin-bottom:0.35rem;'
          + 'border-radius:8px;border:1.5px dashed var(--border);background:var(--bg);color:var(--text-dim);'
          + 'cursor:pointer;text-align:left;font-family:var(--font-body);font-size:0.82rem">'
          + '<span style="font-size:1rem">\u{1F50D}</span>'
          + '<span>Other tender - search by number</span></button>';
        // "Don't know" - saves as Unknown
        html += _rad('Unknown', "Don't know", 'Save with tender unknown');
        // v0.9.1480 (Brad): "need help to id the tender you have? Check out
        // this line - (show the cott link) or use google lens/reader to
        // identify it." The engine's own listing documents its tender
        // pairings; Photo ID reads the tender itself and lands the answer
        // RIGHT HERE via _pickTender (see _wizTenderPhotoId).
        html += (function () {
          var _thRow = _cdMaster;   // 2026-11-01: the add's one row (this card's own _cdMaster) — no second lookup
          var _thUrl = (_thRow && _thRow.refLink) ? _thRow.refLink : '';
          try { if (_thUrl && typeof window.cottAnchorUrl === 'function') _thUrl = window.cottAnchorUrl(_thRow.refLink, _thRow.itemNum, window.cottRowWords ? window.cottRowWords(_thRow) : '', _thRow.variation || ''); } catch (eTH) {}
          var _thLbl = (typeof window.resolveRefLabel === 'function') ? window.resolveRefLabel(_thUrl, { verbose: true }) : 'View reference \u2197';
          return '<div style="margin-top:0.55rem;padding:0.55rem 0.7rem;border-radius:8px;border:1px dashed var(--border);background:var(--surface2);font-size:0.75rem;color:var(--text-mid);line-height:1.5">'
            + '<b>Need help identifying the tender you have?</b> '
            + (_thUrl ? ('Check this engine\u2019s listing \u2014 <a href="' + _thUrl + '" target="_blank" rel="noopener" style="color:var(--accent2);display:inline-flex;align-items:center;min-height:34px;padding:0.4rem 0.2rem;box-sizing:border-box">' + _thLbl + '</a> \u2014 or identify it from a photo:') : 'Identify it from a photo:')
            + '<button type="button" onclick="_wizTenderPhotoId()" style="display:block;width:100%;margin-top:0.45rem;padding:0.5rem;border-radius:8px;border:1.5px dashed #2980b9;background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 8%, var(--bg-card));color:var(--t-link);font-family:var(--font-head);font-size:0.72rem;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;cursor:pointer">Photo ID the tender</button>'
            + '</div>';
        })();
        html += '<div style="font-size:0.7rem;color:var(--text-dim);font-style:italic;margin-top:0.5rem;text-align:center">Need to remove the tender? Go Back and pick Engine only.</div>';
        html += '</div></div>';   // v0.9.1232: .cd-fields, then .cd-col
        return html;
      }

      // Condition — Session 176: ALWAYS render the slider so it stays adjustable.
      // (It used to collapse to a read-only badge once condition had any value,
      // which made it un-editable whenever a default/prior value was present.)
      html += '<div style="margin-bottom:0.5rem"><div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:2px">'
        + '<span' + (typeof rrTermAttrs === 'function' ? rrTermAttrs('condition') : '') + ' style="font-size:0.7rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.04em">Condition</span>'
        + '<span id="cd-cond-val-' + col.id + '" style="font-family:var(--font-mono);font-size:0.95rem;color:var(--t-accent);font-weight:700">' + condVal + '</span></div>'
        + '<input type="range" min="1" max="10" value="' + condVal + '" style="width:100%;accent-color:var(--accent)"'
        + ' oninput="wizard.data[\'' + condKey + '\']=parseInt(this.value);document.getElementById(\'cd-cond-val-' + col.id + '\').textContent=this.value">'
        + '<div style="display:flex;justify-content:space-between;font-size:0.55rem;color:var(--text-dim)"><span>Poor</span><span>Excellent' + _wizCondHelp() + '</span></div></div>';

      // All Original — inline row
      if (!_cdIsPaperLike) {
        html += '<div class="cd-blk">';
        html += _inlineRow('All Original?', _smallBtn(origKey, origVal, ['Yes','No','Unknown'],
          (c) => "wizard.data[\'" + origKey + "\']=\'" + c + "\';_cdToggleOrig(\'" + col.id + "\',\'" + origKey + "\',\'" + c + "\')"), undefined, 'allOriginal');
        // Modifications textarea (hidden unless allOriginal=No)
        html += '<div id="cd-mod-' + col.id + '" style="margin-bottom:0.4rem;display:' + (origVal === 'No' ? 'block' : 'none') + '">';
        html += '<textarea placeholder="What has been changed?" style="width:100%;min-height:40px;background:var(--bg);border:1px solid var(--border);border-radius:5px;padding:0.4rem;color:var(--text);font-family:var(--font-body);font-size:0.75rem;outline:none;resize:vertical;box-sizing:border-box" oninput="wizard.data[\'' + modKey + '\']=this.value">' + rrEsc(modVal) + '</textarea></div>';
        html += '</div>';

        // Has Box — inline row
        html += '<div class="cd-blk">';
        html += _inlineRow('Has Box?', _smallBtn(boxKey, boxVal, ['Yes','No'],
          (c) => "wizard.data[\'" + boxKey + "\']=\'" + c + "\';_cdToggleBox(\'" + col.id + "\',\'" + c + "\')"), undefined, 'hasBox');
        // Box condition slider (inline reveal)
        html += '<div id="cd-boxcond-' + col.id + '" style="margin-bottom:0.4rem;display:' + (boxVal === 'Yes' ? 'block' : 'none') + ';padding:0.4rem;background:var(--bg);border-radius:5px;border:1px solid var(--border)">';
        html += '<div style="display:flex;align-items:center;gap:0.4rem"><span' + (typeof rrTermAttrs === 'function' ? rrTermAttrs('boxCondition') : '') + ' style="font-size:0.65rem;color:var(--text-dim)">Box Cond:</span><span id="cd-boxcond-val-' + col.id + '" style="font-family:var(--font-head);font-size:0.95rem;color:var(--accent2);width:1.2rem;text-align:center">' + boxCondVal + '</span>';
        html += '<input type="range" min="1" max="10" value="' + boxCondVal + '" style="flex:1;accent-color:var(--accent)" oninput="wizard.data[\'' + boxCondKey + '\']=parseInt(this.value);document.getElementById(\'cd-boxcond-val-' + col.id + '\').textContent=this.value"></div>';
        html += '</div>';
        html += '</div>';
      } // end All Original + Has Box block
      
      // Instruction Sheet — only on main column, hidden for simplified types
      if (col.id === 'main' && !_cdHideToggles) {
        const isVal = wizard.data.hasIS || '';
        const isSheetVal = wizard.data.is_sheetNum || '';
        const isCondVal = wizard.data.is_condition || 7;
        html += '<div class="cd-blk">';
        html += _inlineRow('Instr. Sheet?', _smallBtn('hasIS', isVal, ['Yes','No'],
          (c) => "wizard.data.hasIS=\'" + c + "\';_cdToggleIS(\'" + c + "\')"), undefined, 'instructionSheet');
        // IS inline reveal
        html += '<div id="cd-is-reveal" style="margin-bottom:0.4rem;display:' + (isVal === 'Yes' ? 'block' : 'none') + ';padding:0.4rem;background:var(--bg);border-radius:5px;border:1px solid var(--border)">';
        html += '<input type="text" placeholder="Sheet # (e.g. 924-6)" value="' + isSheetVal.replace(/"/g, '&quot;') + '" style="width:100%;margin-bottom:0.3rem;background:var(--surface2);border:1px solid var(--border);border-radius:4px;padding:0.3rem 0.4rem;color:var(--text);font-family:var(--font-body);font-size:0.78rem;outline:none;box-sizing:border-box" oninput="wizard.data.is_sheetNum=this.value">';
        html += '<div style="display:flex;align-items:center;gap:0.3rem"><span style="font-size:0.65rem;color:var(--text-dim)">Cond:</span><span id="cd-is-cond-val" style="font-family:var(--font-head);font-size:0.9rem;color:var(--accent2)">' + isCondVal + '</span>';
        html += '<input type="range" min="1" max="10" value="' + isCondVal + '" style="flex:1;accent-color:var(--accent)" oninput="wizard.data.is_condition=parseInt(this.value);document.getElementById(\'cd-is-cond-val\').textContent=this.value"></div>';
        html += '</div>';
        html += '</div>';

        // Master Box — main column only, hidden in set mode
        if (!wizard.data._setMode) {
          const mbVal2 = wizard.data.hasMasterBox || '';
          html += _inlineRow(RR_MASTER_CARTON + '?', _smallBtn('hasMasterBox', mbVal2, ['Yes','No'],
            (c) => "wizard.data.hasMasterBox=\'" + c + "\';_pvToggleMasterBox(\'" + c + "\')"), undefined, 'masterCarton');
        }
      }
      
      // Error item toggle — hidden in set mode and for simplified types
      if (!wizard.data._setMode && !_cdHideToggles) {
        const errKey = p ? p + 'IsError' : 'isError';
        const errDescKey = p ? p + 'ErrorDesc' : 'errorDesc';
        const errVal = wizard.data[errKey] || '';
        const errDescVal = wizard.data[errDescKey] || '';
        html += '<div class="cd-blk">';
        html += _inlineRow('Error Item?', _smallBtn(errKey, errVal, ['Yes','No'],
          (c) => "wizard.data[\'" + errKey + "\']=\'" + c + "\';_cdToggleError(\'" + col.id + "\',\'" + c + "\')"), undefined, 'errorItem');
        html += '<div id="cd-error-reveal-' + col.id + '" style="margin-bottom:0.4rem;display:' + (errVal === 'Yes' ? 'block' : 'none') + '">';
        html += '<textarea placeholder="Describe the error…" style="width:100%;min-height:38px;background:var(--bg);border:1px solid #e74c3c44;border-radius:5px;padding:0.4rem;color:var(--text);font-family:var(--font-body);font-size:0.75rem;outline:none;resize:vertical;box-sizing:border-box" oninput="wizard.data[\'' + errDescKey + '\']=this.value">' + rrEsc(errDescVal) + '</textarea></div>';
        html += '</div>';
      }
      
      // Notes field — shown in set mode only
      if (wizard.data._setMode && col.id === 'main') {
        const _setNoteVal = wizard.data.notes || '';
        html += '<div style="margin-top:0.3rem"><div style="font-size:0.7rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.04em;margin-bottom:0.2rem">Notes</div>';
        html += '<textarea placeholder="e.g. minor rust, runs well" style="width:100%;min-height:45px;background:var(--bg);border:1px solid var(--border);border-radius:5px;padding:0.4rem;color:var(--text);font-family:var(--font-body);font-size:0.75rem;outline:none;resize:vertical;box-sizing:border-box" oninput="wizard.data.notes=this.value">' + rrEsc(_setNoteVal) + '</textarea></div>';
      }

      html += '</div>';   // v0.9.1232: .cd-fields
      html += '</div>';   // .cd-col
      return html;
    }
    
    // Build the multi-column layout
    const _cdWrap = document.createElement('div');
    _cdWrap.style.cssText = 'padding-top:0.25rem';
    
    let _cdHtml = '<div style="display:flex;gap:0.5rem;' + (_isMobile ? 'flex-direction:column' : '') + '">';
    _cdCols.forEach(function(col) {
      _cdHtml += _buildCondCol(col);
    });
    _cdHtml += '</div>';

    // For simplified types: embed value, date, notes fields (combines steps 4+5)
    if (_cdHideToggles) {
      const _scPaid = wizard.data.priceItem    || '';
      const _scVal  = wizard.data.userEstWorth || '';
      const _scDate = wizard.data.dateAcquired|| '';
      const _scNote = wizard.data.notes       || '';
      _cdHtml += '<div style="margin-top:0.75rem;display:flex;flex-direction:column;gap:0.7rem">';
      _cdHtml += '<div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.1rem">Purchase & Value</div>';
      // v0.9.1242 (Brad): Est. Worth is asked BEFORE what you paid, on every
      // screen that asks both. What a thing is worth is the answer he wants
      // recorded; what he paid is history. Five screens asked these two
      // questions and three of them asked them the other way round.
      _cdHtml += '<div><div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.25rem">Est. Worth ($) <a href="javascript:_wizEbaySold()" style="float:right;color:var(--t-link);font-weight:700;text-decoration:none;text-transform:none;letter-spacing:0;margin-left:0.65rem">eBay Sold Listings</a><a href="javascript:_wizResearchPrice()" style="float:right;color:var(--t-green);font-weight:700;text-decoration:none;text-transform:none;letter-spacing:0">\uD83D\uDD0D Research</a></div>'
        + '<div style="display:flex;align-items:center;gap:0.5rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.5rem 0.75rem">'
        + '<span style="color:var(--text-dim)">$</span>'
        + '<input type="number" value="' + _scVal + '" placeholder="0.00" min="0" step="0.01"'
        + ' style="flex:1;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:0.95rem"'
        + ' oninput="wizard.data.userEstWorth=this.value"></div></div>';
      _cdHtml += '<div><div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.25rem">What Did You Pay? ($)</div>'
        + '<div style="display:flex;align-items:center;gap:0.5rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.5rem 0.75rem">'
        + '<span style="color:var(--text-dim)">$</span>'
        + '<input type="number" value="' + _scPaid + '" placeholder="0.00" min="0" step="0.01"'
        + ' style="flex:1;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:0.95rem"'
        + ' oninput="wizard.data.priceItem=this.value"></div></div>';
      _cdHtml += '<div><div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.25rem">Date Acquired</div>'
        + '<div style="position:relative;display:flex;align-items:center">'
        + '<input type="date" id="cd-sc-date" value="' + _scDate + '"'
        + ' style="width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.5rem 2.5rem 0.5rem 0.65rem;color:var(--text);font-family:var(--font-body);font-size:0.85rem;outline:none;color-scheme:dark"'
        + ' oninput="wizard.data.dateAcquired=this.value">'
        + '<button aria-label="Open calendar" type="button" onclick="event.preventDefault();event.stopPropagation();rrOpenDatePicker(&quot;cd-sc-date&quot;);" style="position:absolute;right:0.4rem;cursor:pointer;font-size:1rem;color:var(--accent2);background:none;border:none;padding:0.3rem;line-height:1;touch-action:manipulation">\uD83D\uDCC5</button>'
        + '</div></div>';
      _cdHtml += '<div><div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.25rem">Notes</div>'
        + '<textarea rows="2" placeholder="e.g. Complete set, all pieces present"'
        + ' style="width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.5rem 0.65rem;color:var(--text);font-family:var(--font-body);font-size:0.85rem;outline:none;resize:none"'
        + ' oninput="wizard.data.notes=this.value">' + rrEsc(_scNote) + '</textarea></div>';
      _cdHtml += '</div>';
    }

    // ── Wishlist cleanup banner (Session 161+) ──
    // If the item being added matches a Want or Upgrade entry by itemNum+variation,
    // surface a checkbox so the user can opt to remove it from the wishlist on save.
    // Skipped when _fromWantList/_fromUpgradeList are set (those trigger auto-cleanup).
    (function _cdInjectWishlistBanner() {
      if (wizard.data._fromWantList || wizard.data._fromUpgradeList) {
        wizard.data._cleanupWishlistMatches = null;
        return;
      }
      var _itemNum = (wizard.data.itemNum || '').toString().trim();
      var _var = (wizard.data.variation || '').toString().trim();
      if (!_itemNum) {
        wizard.data._cleanupWishlistMatches = null;
        return;
      }
      var matches = [];
      Object.keys(state.wantData || {}).forEach(function(k) {
        var w = state.wantData[k];
        if (!w) return;
        if (String(w.itemNum||'').trim() === _itemNum
            && String(w.variation||'').trim() === _var) {
          matches.push({ key: k, row: w.row, listType: 'Want',
            label: w.itemNum + (w.variation ? ' var ' + w.variation : '') });
        }
      });
      Object.keys(state.upgradeData || {}).forEach(function(k) {
        var u = state.upgradeData[k];
        if (!u) return;
        if (String(u.itemNum||'').trim() === _itemNum
            && String(u.variation||'').trim() === _var) {
          matches.push({ key: k, row: u.row, listType: 'Upgrade',
            label: u.itemNum + (u.variation ? ' var ' + u.variation : '') });
        }
      });
      // Preserve any prior unchecked decisions from this wizard run.
      var prior = wizard.data._cleanupWishlistMatches || [];
      matches.forEach(function(m) {
        var prev = prior.find(function(p) { return p && p.row === m.row && p.listType === m.listType; });
        if (prev) m.unchecked = !!prev.unchecked;
      });
      wizard.data._cleanupWishlistMatches = matches;
      if (matches.length === 0) return;
      var typeColor = function(t) { return t === 'Want' ? '#3b82f6' : '#8b5cf6'; };
      var typeBg = function(t) { return t === 'Want' ? 'rgba(59,130,246,0.10)' : 'rgba(139,92,246,0.10)'; };
      // Render a slim banner above the conditionDetails body.
      var banner = '<div style="background:var(--surface2);border:1px solid var(--border);border-left:3px solid #f59e0b;border-radius:8px;padding:0.65rem 0.9rem;margin:0 0 0.85rem 0;font-family:var(--font-body)">'
        + '<div style="font-size:0.78rem;font-weight:700;color:#f59e0b;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.4rem">On your wishlist</div>'
        + matches.map(function(m, i) {
            return '<label style="display:flex;align-items:center;gap:0.6rem;padding:0.3rem 0;cursor:pointer">'
              + '<input type="checkbox" data-wlmatch="' + i + '" ' + (m.unchecked ? '' : 'checked') + ' '
              + 'onchange="if(wizard.data._cleanupWishlistMatches&&wizard.data._cleanupWishlistMatches[' + i + ']){wizard.data._cleanupWishlistMatches[' + i + '].unchecked=!this.checked;}" '
              + 'style="width:16px;height:16px;cursor:pointer">'
              + '<span style="flex:1;font-size:0.85rem;color:var(--text)">Remove from <span style="font-weight:700;color:' + typeColor(m.listType) + ';background:' + typeBg(m.listType) + ';padding:0.05rem 0.45rem;border-radius:4px;text-transform:uppercase;font-size:0.7rem;letter-spacing:0.04em">' + m.listType + '</span> list when saved</span>'
              + '</label>';
          }).join('')
        + '</div>';
      _cdHtml = banner + _cdHtml;
    })();

    _cdWrap.innerHTML = _cdHtml;
    body.innerHTML = '';
    body.appendChild(_cdWrap);
    // v0.9.1972 (Brad: "put both sliders under each other, go to two columns
    // with sliders on the left, questions on the right"): on a computer, one
    // item — the sliders stacked on the left, the questions on the right.
    if (_cd2up && typeof _wizOneWidth === 'function' && _wizOneWidth()) {
      _cdWrap.querySelectorAll('.cd-col.cd-2up').forEach(function (c) { _cdSplitSliders(c); });
    }

  } else if (s.type === 'purchaseValue') {
    // ── SCREEN 4: Purchase & Value (combined screen) ──
    const _pvD = wizard.data;
    const _pvIsPaired = _pvD.tenderMatch && _pvD.tenderMatch !== 'none';
    const _pvIsSet = _pvD.setMatch === 'set-now';
    const _pvItemNum = (_pvD.itemNum || '').trim();
    
    // Year made: parse known production years
    const _pvMatch = state.masterData.find(function(m) {
      return normalizeItemNum(m.itemNum) === normalizeItemNum(_pvItemNum);
    });
    const _pvYearRange = _pvMatch ? (_pvMatch.yearProd || '') : '';
    let _pvYears = [];
    if (_pvYearRange) {
      _pvYearRange.split(/[,;]/).forEach(function(part) {
        part = part.trim();
        var rm = part.match(/^(\d{4})\s*[\-\u2013]\s*(\d{2,4})$/);
        if (rm) {
          var st = parseInt(rm[1]), en = parseInt(rm[2]);
          if (en < 100) en = Math.floor(st/100)*100 + en;
          for (var y = st; y <= Math.min(en, st+25); y++) _pvYears.push(y);
        } else if (/^\d{4}$/.test(part)) _pvYears.push(parseInt(part));
      });
      _pvYears = [...new Set(_pvYears)].sort((a,b) => a-b);
    }
    
    // Location chips
    const _pvAllLocs = {};
    Object.values(state.personalData).forEach(function(pd) {
      if (pd.location && pd.location.trim()) {
        var loc = pd.location.trim();
        _pvAllLocs[loc] = (_pvAllLocs[loc] || 0) + 1;
      }
    });
    const _pvSavedLocs = (typeof _getSavedLocations === 'function') ? _getSavedLocations().map(function(l){ return l.name; }).filter(Boolean) : [];
    const _pvRecentLocs = Object.entries(_pvAllLocs).sort((a,b) => b[1]-a[1]).map(e => e[0]).filter(function(n){ return _pvSavedLocs.indexOf(n) < 0; });
    const _pvLocList = _pvSavedLocs.concat(_pvRecentLocs);
    const _pvLocEnabled = _prefLocEnabled;
    
    // v0.9.1971 (Brad: every Add step one width; this one scrolled on his
    // laptop): on a computer the fields sit in two columns (.wiz-pv-2up) —
    // worth beside paid, bought-from beside the date — and Notes and the set
    // banners span both. Same fields, same ids, same order.
    let _pvHtml = '<div class="wiz-pv' + ((typeof _wizOneWidth === 'function' && _wizOneWidth()) ? ' wiz-pv-2up' : '') + '" style="padding-top:0.25rem;max-height:65vh;max-height:65dvh;overflow-y:auto;-webkit-overflow-scrolling:touch">';

    const _pvIsSetLoco  = _pvD._setMode && (_pvD._setItemIndex || 0) === 0;
    const _pvIsSetOther = _pvD._setMode && (_pvD._setItemIndex || 0) > 0;
    const _pvSetNum     = _pvD._resolvedSet ? _pvD._resolvedSet.setNum : '';
    const _pvLocoNum    = _pvD._setLocoNum || (_pvD._setFinalItems && _pvD._setFinalItems[0]) || '';

    // ── Set loco banner ──
    if (_pvIsSetLoco) {
      _pvHtml += '<div class="wiz-pv-full" style="background:rgba(52,152,219,0.1);border:1.5px solid #3498db;border-radius:10px;padding:0.65rem 0.9rem;margin-bottom:0.85rem;font-size:0.82rem;color:var(--text-mid);line-height:1.45">'
        + '<div style="font-size:0.68rem;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:var(--t-info);margin-bottom:0.25rem">💰 Set Purchase Info</div>'
        + 'Enter what you paid and the <strong style="color:var(--text)">full set\'s estimated value</strong> below. Since you bought these together, price &amp; value are stored here on the locomotive'
        + (_pvSetNum ? ' and linked to set ' + _pvSetNum : '') + '.'
        + '</div>';
    }

    // ── Set non-loco info card (replaces price/date/worth) ──
    if (_pvIsSetOther) {
      _pvHtml += '<div class="wiz-pv-full" style="background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:0.65rem 0.9rem;margin-bottom:0.85rem;font-size:0.82rem;color:var(--text-dim);line-height:1.45">'
        + '<div style="font-size:0.68rem;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:var(--text-dim);margin-bottom:0.2rem">💰 Price &amp; Value</div>'
        + 'Stored on the locomotive'
        + (_pvLocoNum ? ' <span style="font-family:var(--font-mono);color:var(--t-accent);font-weight:600">' + _pvLocoNum + '</span>' : '')
        + (_pvSetNum ? ' · Set ' + _pvSetNum : '')
        + '</div>';
    }

    // v0.9.906 (Brad, item [1b]): field order is now Est. Worth → What did you
    // pay → Bought From → Date Purchased → (Location) → Notes.

    // 2026-11-22 (howmany): "How many?" — track and switches only, first on the screen
    const _pvHowMany = rrHowManyHtml(_pvD);
    _pvHtml += _pvHowMany;

    // Est. Worth — loco and normal items only
    if (!_pvIsSetOther) {
      _pvHtml += '<div style="margin-bottom:0.75rem"><div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.3rem">' + (_pvIsSetLoco ? 'Est. Worth of Whole Set ($)' : 'Est. Worth ($' + rrHowManyEachHtml(_pvD) + ')') + ' <a href="javascript:_wizEbaySold()" style="float:right;color:var(--t-link);font-weight:700;text-decoration:none;text-transform:none;letter-spacing:0;margin-left:0.65rem">eBay Sold Listings</a><a href="javascript:_wizResearchPrice()" style="float:right;color:var(--t-green);font-weight:700;text-decoration:none;text-transform:none;letter-spacing:0">\uD83D\uDD0D Research</a></div>';
      // 2026-11-22 (howmany): clear:both — on a narrow phone the two research links drop under the label; the box takes its own full line below them
      _pvHtml += '<div style="clear:both;display:flex;align-items:center;gap:0.5rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.75rem">';
      _pvHtml += '<span style="color:var(--text-dim);font-size:1.1rem">$</span>';
      _pvHtml += '<input type="number" id="pv-worth" value="' + (_pvD.userEstWorth || '') + '" placeholder="0.00" min="0" step="0.01" style="flex:1;min-width:0;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:1rem" oninput="wizard.data.userEstWorth=this.value"></div></div>';
    }

    // Price paid — loco and normal items only, not set non-loco
    if (!_pvIsSetOther) {
      _pvHtml += '<div style="margin-bottom:0.75rem"><div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.3rem">' + (_pvIsSetLoco ? 'What did you pay for the whole set? ($)' : 'What did you pay? ($' + rrHowManyEachHtml(_pvD) + ')') + '</div>';
      _pvHtml += '<div style="display:flex;align-items:center;gap:0.5rem;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.75rem">';
      _pvHtml += '<span style="color:var(--text-dim);font-size:1.1rem">$</span>';
      _pvHtml += '<input type="number" id="pv-price" value="' + (_pvD.priceItem || '') + '" placeholder="0.00" min="0" step="0.01" style="flex:1;min-width:0;background:none;border:none;outline:none;color:var(--text);font-family:var(--font-body);font-size:1rem" oninput="wizard.data.priceItem=this.value"></div>';
      if (_pvIsPaired || _pvIsSet) {
        _pvHtml += '<div style="font-size:0.75rem;color:var(--accent2);margin-top:0.2rem">Full price — other units will reference this.</div>';
      }
      _pvHtml += '</div>';
    }

    // Bought From — optional seller link (v0.9.782, Brad brainstorm #3).
    // 2026-11-13 (boughtfrom): the ONE box (rrBoughtFromStepHtml above) — the
    // manual step and Update Info draw the same one.
    if (!_pvIsSetOther) _pvHtml += window.rrBoughtFromStepHtml(_pvD, 'pv');

    // Date purchased — loco and normal only. v0.9.906 (Brad, item [1b]):
    // auto-fill today's date when none has been chosen; the user can still change it.
    if (!_pvIsSetOther) {
      var _pvToday = '';
      _pvToday = rrToday();   // v0.9.2044: the one today (config.js)
      var _pvDateVal = _pvD.datePurchased || _pvToday;
      if (!_pvD.datePurchased && _pvToday) { wizard.data.datePurchased = _pvToday; }   // default so a blank date saves as today
      _pvHtml += '<div style="margin-bottom:0.75rem"><div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.3rem">' + (_pvIsSetLoco ? 'Date Set Purchased' : 'Date Purchased') + '</div>';
      _pvHtml += '<div style="position:relative;display:flex;align-items:center"><input type="date" value="' + _pvDateVal + '" style="width:100%;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.6rem 2.5rem 0.6rem 0.75rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;box-sizing:border-box;color-scheme:dark" oninput="wizard.data.datePurchased=this.value" id="pvDate"><button aria-label="Open calendar" type="button" onclick="event.preventDefault();event.stopPropagation();rrOpenDatePicker(&quot;pvDate&quot;);" style="position:absolute;right:0.4rem;cursor:pointer;font-size:1rem;color:var(--accent2);background:none;border:none;padding:0.3rem;line-height:1;touch-action:manipulation">📅</button></div></div>';
    }

    // Location (if enabled)
    if (_pvLocEnabled) {
      _pvHtml += '<div style="margin-bottom:0.75rem">' + _wizLocationFieldHtml(_pvD.location || '') + '</div>';
    }

    // v0.9.1588: the user's own columns (custom + enabled optionals),
    // right where the manual flow offers them — before Notes.
    _pvHtml += _wizUserFieldsHtml(_pvD);

    // Notes
    // In two columns Notes takes the empty right-hand slot when the fields
    // before it are an odd count (Storage Location on, say), and runs across
    // both columns when they are even — so no row is left half empty.
    var _pvCells = (_pvIsSetOther ? 0 : 4) + (_pvLocEnabled ? 1 : 0) + (_pvHowMany ? 1 : 0)
      + ((typeof rrEnabledUserFields === 'function') ? rrEnabledUserFields().length : 0);
    _pvHtml += '<div class="wiz-pv-notes' + (_pvCells % 2 ? '' : ' wiz-pv-full') + '" style="margin-bottom:0.75rem"><div style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.3rem">Notes (optional)</div>';
    _pvHtml += '<textarea id="pv-notes" placeholder="e.g. Purchased at train show, minor rust on trucks, runs well" style="width:100%;min-height:60px;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.75rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;resize:vertical;box-sizing:border-box" oninput="wizard.data.notes=this.value">' + rrEsc(_pvD.notes) + '</textarea></div>';
    // 2026-10-31 (Command IDs, [stated] Brad 16:02 CT "i think the add
    // "command id" button be on all modern items"): the small button, every
    // Modern item, on a full-width row of its own after Notes (so the two-
    // column pairing above is untouched); ignored, it changes nothing.
    if (typeof rrCmdIdWizHtml === 'function') { var _cmdH = rrCmdIdWizHtml(_pvD); if (_cmdH) _pvHtml += '<div class="wiz-pv-full">' + _cmdH + '</div>'; }
    
    _pvHtml += '</div>';
    body.innerHTML = _pvHtml;
    setTimeout(function() { var i = document.getElementById('pv-worth') || document.getElementById('pv-price'); if(i) i.focus(); }, 50);

  } else if (s.type === 'confirm' && wizard.tab === 'set') {
    // ── SET CONFIRM / SUMMARY SCREEN ──
    const _scD = wizard.data;
    const _scSet = _scD._resolvedSet;
    const _scSaved = _scD._setItemsSaved || [];
    const _scGroupId = _scD._setGroupId || '';
    const _scSetNum = _scSet ? _scSet.setNum : (_scD._ownSetNum || _scD.set_num || '');   // 2026-11-03: an own set's own number
    const _scItems = _scD._setFinalItems || [];
    const _scMode = _scD._setEntryMode || 'full';
    const _scHasBox = _scD.set_hasBox === 'Yes';
    const _scBoxCond = _scD.set_boxCond || '';
    const _scNotes = _scD.set_notes || '';

    body.innerHTML = '';
    const scWrap = document.createElement('div');
    scWrap.style.cssText = 'display:flex;flex-direction:column;gap:0.6rem';

    // Header
    const scHdr = document.createElement('div');
    scHdr.style.cssText = 'background:rgba(46,204,113,0.1);border:1.5px solid #2ecc71;border-radius:10px;padding:0.65rem 0.9rem';
    scHdr.innerHTML = '<div style="font-size:0.65rem;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--t-green)">Set Complete \u2713</div>'
      + '<div style="font-family:var(--font-mono);font-size:1rem;font-weight:700;color:var(--accent2)">' + rrEsc(_scSetNum) + '</div>'
      // 2026-11-03 (PLAN_2026-11-03_OWN_SETS): the collector's own set says its name, year and maker
      + ((typeof rrIsOwnSetAdd === 'function' && rrIsOwnSetAdd(_scD))
          ? '<div style="font-weight:600;color:var(--text)">' + rrEsc(_scD._ownSetName || '') + '</div>'
            + '<div style="font-size:0.75rem;color:var(--text-dim)">' + rrEsc([RR_OWN_SETS.listTag, _scD._ownSetYear, _scD._ownSetMaker].filter(Boolean).join(' \u00b7 ')) + '</div>'
          : '')
      + '<div style="font-size:0.75rem;color:var(--text-dim)">' + _scSaved.length + ' item' + (_scSaved.length !== 1 ? 's' : '') + ' saved · Group: ' + _scGroupId + '</div>';
    scWrap.appendChild(scHdr);

    // Items list
    const scListHdr = document.createElement('div');
    scListHdr.style.cssText = 'font-size:0.65rem;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--text-dim);margin-top:0.2rem';
    scListHdr.textContent = 'Saved Items';
    scWrap.appendChild(scListHdr);

    const scList = document.createElement('div');
    scList.style.cssText = 'display:flex;flex-direction:column;gap:0.3rem';

    _scItems.forEach(function(itemNum, idx) {
      const isSaved = _scSaved.includes(itemNum);
      const master = state.masterData.find(function(m) { return normalizeItemNum(m.itemNum) === normalizeItemNum(itemNum); });
      const mType = master ? (master.itemType || '') : '';
      const mDesc = master ? (master.description || master.roadName || '') : '';
      const isEngine = (idx === 0);

      // Find the saved personal data for this item
      let pdCond = '';
      let pdWorth = '';
      let pdHasBox = 'No';
      Object.keys(state.personalData).forEach(function(k) {
        const pd = state.personalData[k];
        if (pd && pd.groupId === _scGroupId && normalizeItemNum(pd.itemNum) === normalizeItemNum(itemNum)) {
          pdCond = pd.condition || '';
          pdWorth = pd.userEstWorth || pd.priceItem || '';
          pdHasBox = pd.hasBox || 'No';
        }
      });

      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:0.5rem;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.45rem 0.7rem';
      row.innerHTML = '<div style="flex:1">'
        + '<div style="display:flex;align-items:baseline;gap:0.4rem;flex-wrap:wrap">'
        + '<span style="font-family:var(--font-mono);font-size:0.85rem;font-weight:700;color:' + (isSaved ? 'var(--t-accent)' : 'var(--text-dim)') + '">' + itemNum + '</span>'
        + (mType ? '<span style="font-size:0.7rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.04em">' + mType + '</span>' : '')
        + (isEngine ? '<span style="font-size:0.65rem;padding:1px 5px;border-radius:4px;background:rgba(212,168,67,0.2);color:var(--accent2)">Engine</span>' : '')
        + '</div>'
        + '<div style="display:flex;gap:0.6rem;font-size:0.72rem;color:var(--text-dim);margin-top:2px">'
        + (pdCond ? '<span>Cond: <strong style="color:var(--text-mid)">' + pdCond + '</strong></span>' : '')
        + (pdWorth ? '<span>Worth: <strong style="color:var(--gold)">$' + pdWorth + '</strong></span>' : '')
        + (pdHasBox === 'Yes' ? '<span>\ud83d\udce6 Box</span>' : '')
        + (isSaved ? '<span style="color:var(--t-green)">\u2713 Saved</span>' : '<span style="color:var(--t-accent)">\u2717 Not saved</span>')
        + '</div></div>'
        + '<button type="button" onclick="window._scEditItem(\'' + itemNum + '\')" style="background:none;border:none;font-size:1rem;cursor:pointer;padding:0.25rem" title="Edit">\u270f\ufe0f</button>';
      scList.appendChild(row);
    });
    scWrap.appendChild(scList);

    // Set box info
    if (_scHasBox) {
      const boxInfo = document.createElement('div');
      boxInfo.style.cssText = 'display:flex;align-items:center;gap:0.5rem;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.45rem 0.7rem';
      boxInfo.innerHTML = '<div style="flex:1"><div style="display:flex;align-items:center;gap:0.4rem"><span style="font-size:1.1rem">\ud83d\udce6</span><span style="font-size:0.8rem;color:var(--text)">Set Box</span></div>'
        + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:2px">Condition: <strong style="color:var(--text-mid)">' + (_scBoxCond || '\u2014') + '</strong>'
        + (_scNotes ? ' \u00b7 Notes: <em>' + _scNotes + '</em>' : '') + '</div></div>'
        + '<button type="button" onclick="window._scEditSetBox()" style="background:none;border:none;font-size:1rem;cursor:pointer;padding:0.25rem" title="Edit">\u270f\ufe0f</button>';
      scWrap.appendChild(boxInfo);
    }

    // Notes shown in Set Box row — no separate display needed

    body.appendChild(scWrap);

    // Edit set box — go back to set_boxCond step
    window._scEditSetBox = function() {
      wizard.step = wizard.steps.findIndex(function(s) { return s.id === 'set_boxCond'; });
      if (wizard.step < 0) wizard.step = wizard.steps.length - 2;
      renderWizardStep();
    };

    // Edit item handler — opens the item detail modal
    // ── v0.9.1764 ─────────────────────────────────────────────────────────
    // This button was broken, silently. It found the right personal-data KEY
    // and then handed it to openItem(), which wants a CATALOG INDEX — so
    // state.masterData[<a key>] came back undefined, and openItem read
    // .itemNum off it and threw, AFTER it had already put its pop-up on the
    // screen. Pressing Edit left a half-built empty box and no explanation.
    // The same family as v1760's dead parts-diagram button: a control that
    // fails in silence.
    //
    // It now opens the ordinary item detail page, pinned to this exact copy by
    // its Inventory ID — the screen that since v1761 always knows which copy it
    // is on, and whose every button acts on that copy. The pop-up it used to
    // open has been deleted (see the note where it lived in app-collection.js).
    window._scEditItem = function(itemNum) {
      var target = null;
      Object.keys(state.personalData).forEach(function (k) {
        var pd = state.personalData[k];
        if (pd && pd.groupId === _scGroupId && normalizeItemNum(pd.itemNum) === normalizeItemNum(itemNum)) {
          target = pd;
        }
      });
      if (target && target.inventoryId && typeof _openOwnedByInvId === 'function') {
        _openOwnedByInvId(target.inventoryId);
      } else if (target && typeof showItemDetailPage === 'function' && typeof findMaster === 'function') {
        // A row with no Inventory ID predates them; open it by its catalog row.
        var _m = findMaster(target.itemNum, target.variation, target);
        var _i = _m && typeof _masterIdxOf === 'function' ? _masterIdxOf(_m) : -1;
        if (_i >= 0) showItemDetailPage(_i, '');
        else showToast('That piece has no catalog entry to open — find it in My Collection');
      } else {
        showToast('Item not found — it may not have been saved');
      }
    };

    // Save button shows as "✓ Save" via the standard confirm logic
    if (nextBtn) {
      nextBtn.textContent = '\u2713 Done';
      nextBtn.style.display = 'inline-flex';
    }

  } else if (s.type === 'confirm') {
    let item = wizard.matchedItem;
    // Bugfix 2026-04-14: if the user picked a specific variation in the wizard,
    // re-fetch the master row for that exact variation so the header + details
    // reflect the picked variation (was showing Var 1 because matchedItem was
    // whichever master row .find() hit first).
    if (item && wizard.data.variation && String(item.variation || '') !== String(wizard.data.variation)) {
      const _specific = (state.masterData || []).find(m =>
        m.itemNum === item.itemNum && String(m.variation || '') === String(wizard.data.variation)
      );
      if (_specific) item = _specific;
    }
    const _isEph = ['catalogs','paper','mockups','other',...(state.userDefinedTabs||[]).map(t=>t.id)].includes(wizard.tab);
    const _keyLabels = {
      itemCategory:'Category', cat_type:'Type', cat_year:'Year',
      hasIS:'Has Instruction Sheet', is_sheetNum:'Sheet #', is_condition:'Sheet Condition', is_pricePaid:'Price Paid', is_estValue:'Est. Worth',
      hasMasterBox:'Has ' + RR_MASTER_CARTON, masterBoxCond:RR_MASTER_CARTON + ' Condition', masterBoxNotes:RR_MASTER_CARTON + ' Notes',
      notOriginalDesc:'Modifications', tenderNotOriginalDesc:'Tender Modifications',
      unit2NotOriginalDesc:'Unit 2 Modifications', unit3NotOriginalDesc:'Unit 3 Modifications',
      cat_hasMailer:'Has Envelope/Mailer', cat_condition:'Condition',
      cat_pricePaid:'Price Paid', cat_estValue:'Est. Worth', cat_dateAcquired:'Date Acquired', cat_notes:'Notes',
      eph_title:'Title', eph_description:'Description', eph_year:'Year',
      eph_condition:'Condition', eph_quantity:'Quantity', eph_pricePaid:'Price Paid', eph_estValue:'Est. Worth',
      eph_dateAcquired:'Date Acquired', eph_notes:'Notes',
      eph_itemNumRef:'Item # Ref', eph_productionStatus:'Production Status',
      eph_material:'Material', eph_dimensions:'Dimensions',
      eph_lionelVerified:'Lionel Verified',
      location:'Storage Location',
      locationDetail:'Location Detail', shipper:RR_MASTER_CARTON, subCollection:'Sub-collection',
      manualManufacturer:'Manufacturer', manualItemNum:'Item Number', manualItemType:'Item Type',
      manualRoadName:'Road Name', manualRoadNumber:'Road Number', manualCustomName:'Name',
      manualDesc:'Description', manualYear:'Year Made', manualCondition:'Condition',
      manualHasBox:'Has Box', manualBoxCond:'Box Condition', manualNotes:'Notes',
      manualHasIS:'Has Instruction Sheet', manualIsError:'Error Item',   // isyesno2: a hand-typed add shows both
      isError:'Error Item', errorDesc:'Error Description',
      tenderIsError:'Tender Error', tenderErrorDesc:'Tender Error Desc',
      unit2IsError:'Unit 2 Error', unit2ErrorDesc:'Unit 2 Error Desc',
      unit3IsError:'Unit 3 Error', unit3ErrorDesc:'Unit 3 Error Desc',
      condition:'Condition', tenderCondition:'Tender Condition',
      unit2Condition:'Unit 2 Condition', unit3Condition:'Unit 3 Condition',
      allOriginal:'All Original', tenderAllOriginal:'Tender All Original',
      unit2AllOriginal:'Unit 2 All Original', unit3AllOriginal:'Unit 3 All Original',
      hasBox:'Has Box', tenderHasBox:'Tender Has Box',
      unit2HasBox:'Unit 2 Has Box', unit3HasBox:'Unit 3 Has Box',
      boxCond:'Box Condition', tenderBoxCond:'Tender Box Cond',
      unit2BoxCond:'Unit 2 Box Cond', unit3BoxCond:'Unit 3 Box Cond',
      pricePaid:'Price Paid', priceItem:'Price Paid', userEstWorth:'Est. Worth (insurance)',
      datePurchased:'Date Purchased', yearMade:'Year Made',
      variation:'Variation', itemNum:'Item Number',
      entryMode:'Entry Mode', boxOnly:'Box Only',
      priority:'Priority', expectedPrice:'Expected Price',
      salePrice:'Sale Price', dateSold:'Date Sold',
      set_num:'Set Number',
      purchasedFrom:'Bought From',   // v0.9.1920: shown as the contact's name, not its code
    };
    // 2026-11-28 (customcols): one label per custom slot, made from RR_CUSTOM_SLOT_COUNT (config.js)
    rrCustomSlotKeys().forEach(function (k, i) { _keyLabels[k] = 'Custom ' + (i + 1); });
    // 2026-11-22 (howmany): with a count above 1 the price and the worth are each
    if (typeof rrHowManyCount === 'function' && rrHowManyCount(wizard.data) > 1) {
      _keyLabels.priceItem = 'Price Paid (' + RR_HOW_MANY.each + ')';
      _keyLabels.userEstWorth = 'Est. Worth (' + RR_HOW_MANY.each + ', insurance)';
    }
    // 2026-10-31: the Command IDs set with "＋ Add command ID" show under their own names
    (window.RR_USER_FIELDS || []).forEach(function (f) {
      if (f.ownCard && !_keyLabels[f.key]) _keyLabels[f.key] = (typeof rrFieldLabel === 'function') ? rrFieldLabel(f) : f.label;
    });
    // v0.9.1920 (Brad, booth camera list #10: "By role"): a diesel set's partner
    // units are named for what they ARE — the same mapping as the photo-step
    // titles (wizard-steps.js _unit2Role): on an AA the second unit is the dummy
    // A unit, on AB/ABA it is the B unit; the third (ABA) is the dummy A unit.
    // The rows that used to read "Unit2 item num" now read "B Unit"; the
    // Powered/Dummy rows are skipped below (the role already says it).
    (function () {
      var g = wizard.data._itemGrouping || '';
      if (g !== 'aa' && g !== 'ab' && g !== 'aba') return;
      var r2 = g === 'aa' ? 'Dummy A Unit' : 'B Unit', r3 = 'Dummy A Unit';
      _keyLabels.unit2ItemNum = r2; _keyLabels.unit3ItemNum = r3;
      Object.keys(_keyLabels).forEach(function (k) {
        if (/^unit2/.test(k)) _keyLabels[k] = _keyLabels[k].replace(/^Unit 2/, r2);
        else if (/^unit3/.test(k)) _keyLabels[k] = _keyLabels[k].replace(/^Unit 3/, r3);
      });
    })();
    // v0.9.1585 (Brad: "instruction sheets is not on the final review page
    // before you see an item"): a collection item whose flow never visited
    // the details step answers the IS question HERE. 2026-12-01 (isyesno):
    // the answer is now SAVED on the item's row (Has Instruction Sheet), so a
    // copy being finished shows its OWN answer (rrCopyHasIS), and the fallback
    // No is shown but never saved (_hasISDefaulted → wizard-save carries the
    // column) — it must not overwrite an answer the copy already holds.
    // isyesno2: a hand-typed add asks its OWN sheet question (manualHasIS) — this catalog fallback row
    // would show a second, contradicting "Has Instruction Sheet"; _saveManualEntry never reads it
    if (wizard.tab === 'collection' && !_isEph && !wizard.data.boxOnly && !wizard.data._manualEntry
        && !wizard.data._photoOnly && !wizard.data._setMode && !wizard.data.hasIS) {
      var _rvPd = wizard.data._existingInventoryId ? (state.personalData || {})[wizard.data._existingInventoryId] : null;
      if (_rvPd && typeof rrCopyHasIS === 'function' && rrCopyHasIS(_rvPd)) {
        wizard.data.hasIS = 'Yes';
        if (typeof rrCopyISRecord === 'function' && rrCopyISRecord(_rvPd)) wizard.data._hasISExisting = true;
      } else {
        wizard.data.hasIS = 'No';
        wizard.data._hasISDefaulted = true;
      }
    }
    const _skipKeys = new Set(['tab','itemCategory','_photoOnly','_tenderDone','_setDone','tenderMatch','setMatch','setType','unitPower','unit2Power','unit3Power','wantErrorPhotos','photosMasterBox','boxOnly','entryMode','_setId','_rawItemNum','matchedItem','_partialMatches','_partialQuery','_partialNum','_typedAsIs','_itemGrouping','_fromWantList','_fromWantKey','_fromWantMateKeys','_returnPage','_manualEntry','_drivePhotos','_setMode','_setGroupId','_setFinalItems','_setItemIndex','_setItemsSaved','_setEntryMode','_resolvedSet','_setLocoNum','_setPrice','_setDate','_setWorth','_setCondition','_setHasBoxChecked','_setWantPhotos','_setPhotoThenSave','_prefilledCondition','_setQEPhotos','_setMemberPhotos','set_hasBox','set_boxCond','set_boxPhotos','set_notes','_suggestions_cache','_biBoxPhotoFile','_idItemPhotoFile','_boxAutoKnown','_completingQuickEntry','_existingGroupId','_fillItemMode','_wizSaveLock','_photoInventoryId','_addPhotoDriveId','_addPhotoDriveIds','_saveComplete','_era','suggestedRoadName','_manualEra','_alsoListForSale','_fromUpgradeList','_fromUpgradeKey','_fromUpgradeMateKeys','_cleanupWishlistMatches','_suggestedPricePaid','forSale_salePrice','forSale_dateListed','selectedForSaleKey','selectedSoldKey',
      '_photoUploadsInFlight','_identifyMeta','_identifyMfrHints','_identifyScaleHint','_identifyTypeHint','_alreadyOwnedFyi',
      '_skipAllPhotos','soldTo','soldAt','_hasISExisting','_hasISDefaulted']);  // v0.9.906 + v1585: internal flags — never review rows
    // Skip set_num from summary if it's already shown in the header
    if (wizard.data._resolvedSet || wizard.data.set_num) _skipKeys.add('set_num');
    // Skip notes from summary for tabs that have inline notes on confirm step
    if (['want','forsale','sold'].includes(wizard.tab)) _skipKeys.add('notes');
    // isyesno2 (review r2): a hand-typed catalog / paper / science set saves No for both and is
    // never asked — so its save screen does not show the starting values either (_wizManualNoSheet)
    if (typeof _wizManualNoSheet === 'function' && _wizManualNoSheet(wizard.data)) { _skipKeys.add('manualHasIS'); _skipKeys.add('manualIsError'); }
    if (wizard.data._manualEntry) { _skipKeys.add('hasIS'); _skipKeys.add('isError'); }   // the manual answers are manualHasIS / manualIsError
    // In set mode, hide tender/unit/masterBox/error fields from confirm (each set item is standalone)
    if (wizard.data._setMode) {
      ['tenderAllOriginal','tenderHasBox','tenderCondition','tenderBoxCond','tenderIsError','tenderErrorDesc','tenderNotOriginalDesc',
       'unit2AllOriginal','unit2HasBox','unit2Condition','unit2BoxCond','unit2IsError','unit2ErrorDesc','unit2NotOriginalDesc',
       'unit3AllOriginal','unit3HasBox','unit3Condition','unit3BoxCond','unit3IsError','unit3ErrorDesc','unit3NotOriginalDesc',
       'hasMasterBox','masterBoxCond','masterBoxNotes','isError','errorDesc','notOriginalDesc',
       'priceItem','userEstWorth','datePurchased','pricePaid','location','yearMade',
       '_existingGroupId'].forEach(k => _skipKeys.add(k));
    }
    // Ephemera/catalog items: hide ALL regular collection fields — only show cat_* or eph_* keys
    if (_isEph) {
      ['allOriginal','tenderAllOriginal','unit2AllOriginal','unit3AllOriginal',
       'hasBox','tenderHasBox','unit2HasBox','unit3HasBox',
       'condition','tenderCondition','unit2Condition','unit3Condition',
       'boxCond','tenderBoxCond','unit2BoxCond','unit3BoxCond',
       'isError','tenderIsError','unit2IsError','unit3IsError',
       'errorDesc','tenderErrorDesc','unit2ErrorDesc','unit3ErrorDesc',
       'notOriginalDesc','tenderNotOriginalDesc','unit2NotOriginalDesc','unit3NotOriginalDesc',
       'hasIS','is_sheetNum','is_condition','is_pricePaid','is_estValue',
       'hasMasterBox','masterBoxCond','masterBoxNotes',
       'priceItem','userEstWorth','datePurchased','pricePaid','location','yearMade',
       'variation','itemNum','_existingGroupId'].forEach(k => _skipKeys.add(k));
    }
    // Hide tender/unit fields that don't apply based on actual grouping
    const _cfGrouping = wizard.data._itemGrouping || 'single';
    if (!_isEph && !wizard.data._setMode) {
      // Single items: hide all tender + unit fields
      if (_cfGrouping === 'single') {
        ['tenderAllOriginal','tenderHasBox','tenderCondition','tenderBoxCond','tenderIsError','tenderErrorDesc','tenderNotOriginalDesc',
         'unit2AllOriginal','unit2HasBox','unit2Condition','unit2BoxCond','unit2IsError','unit2ErrorDesc','unit2NotOriginalDesc',
         'unit3AllOriginal','unit3HasBox','unit3Condition','unit3BoxCond','unit3IsError','unit3ErrorDesc','unit3NotOriginalDesc'
        ].forEach(k => _skipKeys.add(k));
      }
      // Engine+tender: hide unit2/unit3 fields
      if (_cfGrouping === 'engine_tender') {
        ['unit2AllOriginal','unit2HasBox','unit2Condition','unit2BoxCond','unit2IsError','unit2ErrorDesc','unit2NotOriginalDesc',
         'unit3AllOriginal','unit3HasBox','unit3Condition','unit3BoxCond','unit3IsError','unit3ErrorDesc','unit3NotOriginalDesc'
        ].forEach(k => _skipKeys.add(k));
      }
      // AA/AB: hide unit3 and tender fields
      if (_cfGrouping === 'aa' || _cfGrouping === 'ab') {
        ['tenderAllOriginal','tenderHasBox','tenderCondition','tenderBoxCond','tenderIsError','tenderErrorDesc','tenderNotOriginalDesc',
         'unit3AllOriginal','unit3HasBox','unit3Condition','unit3BoxCond','unit3IsError','unit3ErrorDesc','unit3NotOriginalDesc'
        ].forEach(k => _skipKeys.add(k));
      }
      // ABA: hide tender fields only
      if (_cfGrouping === 'aba') {
        ['tenderAllOriginal','tenderHasBox','tenderCondition','tenderBoxCond','tenderIsError','tenderErrorDesc','tenderNotOriginalDesc'
        ].forEach(k => _skipKeys.add(k));
      }
    }
    // Collection wizard with special item types (Paper/Other/Service/Science/Construction from Browse):
    // hide tender/unit/error/IS/masterBox fields that don't apply
    if (!_isEph && wizard.tab === 'collection' && wizard.matchedItem) {
      const _miTab = wizard.matchedItem._tab || '';
      const _miType = wizard.matchedItem.itemType || '';
      const _miIsPaperLike = [SHEET_TABS.paper, SHEET_TABS.other, SHEET_TABS.serviceTools].includes(_miTab)
        || ['Catalog','Instruction Sheet'].includes(_miType) || _miType.toLowerCase().includes('paper');
      const _miIsSimplified = ['Science Set','Construction Set'].includes(_miType);
      if (_miIsPaperLike || _miIsSimplified) {
        ['tenderAllOriginal','tenderHasBox','tenderCondition','tenderBoxCond','tenderIsError','tenderErrorDesc','tenderNotOriginalDesc',
         'unit2AllOriginal','unit2HasBox','unit2Condition','unit2BoxCond','unit2IsError','unit2ErrorDesc','unit2NotOriginalDesc',
         'unit3AllOriginal','unit3HasBox','unit3Condition','unit3BoxCond','unit3IsError','unit3ErrorDesc','unit3NotOriginalDesc',
         'hasIS','is_sheetNum','is_condition','is_pricePaid','is_estValue',
         'hasMasterBox','masterBoxCond','masterBoxNotes',
         'isError','errorDesc','notOriginalDesc'].forEach(k => _skipKeys.add(k));
      }
      if (_miIsPaperLike) {
        // Paper-like: also hide allOriginal, hasBox, boxCond
        ['allOriginal','hasBox','boxCond'].forEach(k => _skipKeys.add(k));
      }
    }
    const _summaryEntries = Object.entries(wizard.data).filter(function(e) {
      // v0.9.1436 (Brad's screenshot): "from inbox — true" and "pin staged
      // num" were showing as editable rows. Underscore keys are internal
      // bookkeeping by convention everywhere in this codebase — none of them
      // belong on a user-facing summary, and editing _pinStagedNum by hand
      // could detach the staged photos.
      return !_skipKeys.has(e[0]) && !e[0].startsWith('_') && e[1] && e[1] !== '' && !e[0].startsWith('photos') && !Array.isArray(e[1]) && typeof e[1] !== 'object';
    });

    const _yesNoKeys = ['hasIS','hasMasterBox','hasBox','tenderHasBox','unit2HasBox','unit3HasBox','isError','tenderIsError','unit2IsError','unit3IsError','cat_hasMailer','manualHasBox','manualHasIS','manualIsError'];
    const _yesNoUnkKeys = ['allOriginal','tenderAllOriginal','unit2AllOriginal','unit3AllOriginal'];
    const _sliderKeys = ['condition','tenderCondition','unit2Condition','unit3Condition','boxCond','tenderBoxCond','unit2BoxCond','unit3BoxCond','is_condition','cat_condition','eph_condition','masterBoxCond','manualCondition','manualBoxCond'];
    const _moneyKeys = ['pricePaid','priceItem','userEstWorth','cat_pricePaid','cat_estValue','eph_pricePaid','eph_estValue','is_estValue','is_pricePaid','expectedPrice','salePrice'];
    const _dateKeys = ['datePurchased','cat_dateAcquired','eph_dateAcquired','dateSold'];

    // Store field type maps on window for edit functions
    window._cfYesNo = _yesNoKeys;
    window._cfYesNoUnk = _yesNoUnkKeys;
    window._cfSlider = _sliderKeys;
    window._cfMoney = _moneyKeys;
    window._cfDate = _dateKeys;

    let confirmHtml = '<div class="wiz-cf' + ((typeof _wizOneWidth === 'function' && _wizOneWidth()) ? ' wiz-cf-wide' : '') + '" style="padding-top:0.5rem">';
    const _resolvedSet = wizard.data._resolvedSet;
    if (!_isEph && _resolvedSet) {
      // Set with resolved details
      confirmHtml += '<div style="background:var(--surface2);border-radius:8px;padding:0.85rem;margin-bottom:1rem">'
        + '<div style="font-family:var(--font-mono);color:var(--accent2);font-size:0.8rem">Set ' + _resolvedSet.setNum + '</div>'
        + '<div style="font-weight:600;margin-top:0.2rem">' + (_resolvedSet.setName || '') + '</div>'
        + (_resolvedSet.year ? '<div style="font-size:0.8rem;color:var(--text-dim);margin-top:0.1rem">' + _resolvedSet.year + '</div>' : '') + '</div>';
    } else if (!_isEph && item) {
      // Bugfix 2026-04-14: second line now shows the item description (was showing
      // redundant roadName/itemType which duplicates the third line).
      var _cfDesc = item.description || item.roadName || _typeLabel(item) || '';
      var _cfMeta = [item.roadName, item.yearProd, _typeLabel(item)].filter(function(x) {
        return x && x !== item.description;
      }).join(' · ');
      confirmHtml += '<div class="wiz-cf-card" style="background:var(--surface2);border-radius:8px;padding:0.85rem;margin-bottom:1rem">'
        + '<div style="font-family:var(--font-mono);color:var(--accent2);font-size:0.8rem">No. ' + item.itemNum + (item.variation ? ' — Var ' + item.variation : '') + '</div>'
        + '<div style="font-weight:600;margin-top:0.2rem">' + _cfDesc + '</div>'
        + (_cfMeta ? '<div style="font-size:0.8rem;color:var(--text-dim);margin-top:0.1rem">' + _cfMeta + '</div>' : '')
        + ((typeof rrCatalogStatusChip === 'function') ? rrCatalogStatusChip(item, { block: true }) : '') + '</div>';   // v0.9.1873
    } else if (!_isEph) {
      confirmHtml += '<div style="background:var(--surface2);border-radius:8px;padding:0.85rem;margin-bottom:1rem">'
        + '<div style="font-family:var(--font-mono);color:var(--accent2)">' + (wizard.data.itemCategory === 'set' ? 'Set ' : 'Item ') + (wizard.data.itemNum || wizard.data.set_num || '?') + (wizard.data.variation ? ' Var ' + wizard.data.variation : '') + '</div>'
        + '<div style="font-size:0.8rem;color:var(--text-dim);margin-top:0.2rem">' + (wizard.data.itemCategory === 'set' ? 'Will be added to your Want List' : ((typeof _catalogReady === 'function' && !_catalogReady()) ? '⏳ Loading your catalog — one moment…' : 'Not found in master inventory — will save with entered data')) + '</div></div>';
    }
    // 2026-11-22 (howmany): a count above 1 is said in words before the save.
    var _cfHowMany = (typeof rrHowManyCount === 'function') ? rrHowManyCount(wizard.data) : 1;
    // 2026-11-26 (menardscars): the car numbers typed, in order ('—' for a blank line)
    var _cfCars = (typeof rrCarNumbersOffered === 'function' && rrCarNumbersOffered(wizard.data)) ? rrCarNumbers(wizard.data) : [];
    var _cfCarsLine = _cfCars.some(Boolean) ? String(RR_HOW_MANY.confirmCars).replace('{list}', _cfCars.map(function (v) { return v || '—'; }).join(', ')) : '';
    if (!_isEph && _cfHowMany > 1) {
      confirmHtml += '<div id="cf-howmany" style="background:var(--surface2);border:1.5px solid var(--accent2);border-radius:10px;padding:0.75rem 0.85rem;margin-bottom:1rem">'
        + '<div style="font-weight:700;color:var(--text);font-size:0.95rem">' + rrEsc(String(RR_HOW_MANY.confirm).replace(/\{n\}/g, _cfHowMany).replace('{num}', wizard.data.itemNum || '')) + '</div>'
        + (_cfCarsLine ? '<div id="cf-carnums" style="font-size:0.85rem;color:var(--text);margin-top:0.25rem">' + rrEsc(_cfCarsLine) + '</div>' : '')
        + '<div style="font-size:0.78rem;color:var(--text-mid);margin-top:0.25rem;line-height:1.4">' + rrEsc(RR_HOW_MANY.confirmNote) + '</div>'
        + _cfNiCopiesLine() + '</div>';
    } else if (!_isEph && _cfCarsLine) {
      confirmHtml += '<div id="cf-carnums" style="background:var(--surface2);border-radius:8px;padding:0.6rem 0.85rem;margin-bottom:1rem;font-size:0.85rem;color:var(--text)">' + rrEsc(String(RR_HOW_MANY.carLabel) + ': ' + _cfCars[0]) + '</div>';
    }
    // Session 115: grouping-candidate section. When the user already owns
    // something that naturally groups with this new item, surface it as
    // a checkbox / radio group on the Confirm step. Checkboxes bind to
    // the existing flags and wizard.data._groupingLinkChoices; the save
    // logic applies a shared Group ID to each picked candidate.
    //
    // Scope: only show on the collection add flow. Listing for sale,
    // recording a sale, and adding to the want list are metadata
    // changes on items that already exist (or aspirational in the
    // want-list case), not new collection adds — grouping doesn't
    // apply. Keep the grouping UI out of those flows entirely.
    var _grpCands = (wizard.tab === 'collection' && typeof findGroupingCandidates === 'function')
      ? findGroupingCandidates(wizard.data) : [];
    if (_grpCands.length > 0) {
      // Session 115 fix: group candidates by type so each physical
      // relationship is represented at-most-once. A box can only go
      // with ONE owned unit; an engine pairs with ONE tender; etc.
      // Within a type: single-select (checkbox if count=1, radios +
      // "None" if count>=2). Across types: independent choices.
      if (!wizard.data._groupingLinkChoices) wizard.data._groupingLinkChoices = {};
      var _byType = {};
      _grpCands.forEach(function(c) {
        if (!_byType[c.type]) _byType[c.type] = [];
        _byType[c.type].push(c);
      });
      // Default: first candidate of each type is selected, rest off.
      // Only initializes; existing user choices are preserved.
      Object.keys(_byType).forEach(function(t) {
        var list = _byType[t];
        var anyInit = list.some(function(c) { return c.invKey in wizard.data._groupingLinkChoices; });
        if (!anyInit) {
          list.forEach(function(c, i) {
            wizard.data._groupingLinkChoices[c.invKey] = (i === 0);
          });
        }
      });

      confirmHtml += '<div style="background:var(--surface2);border:1.5px solid var(--accent2);border-radius:10px;padding:0.85rem;margin-bottom:1rem">'
        + '<div style="display:flex;align-items:center;gap:0.4rem;margin-bottom:0.45rem">'
        +   '<span style="font-size:1rem;line-height:1">\u{1F517}</span>'
        +   '<div style="font-weight:700;color:var(--accent2);font-size:0.92rem">'
        +     'Link with existing ' + (_grpCands.length > 1 ? 'items' : 'item') + '?'
        +   '</div>'
        + '</div>'
        + '<div style="font-size:0.78rem;color:var(--text-mid);margin-bottom:0.6rem">'
        +   'You already own '
        +   (_grpCands.length === 1 ? 'this related item' : 'these related items')
        +   '. Linking keeps them grouped in photos and reports.'
        + '</div>';

      Object.keys(_byType).forEach(function(t) {
        var list = _byType[t];
        if (list.length === 1) {
          // Single candidate of this type → checkbox
          var c = list[0];
          var linked = wizard.data._groupingLinkChoices[c.invKey] !== false;
          var handler = '_grpToggleOne(\'' + c.invKey + '\', this.checked)';
          confirmHtml += '<label style="display:flex;align-items:center;gap:0.65rem;padding:0.55rem 0.7rem;margin-top:0.35rem;'
            + 'border-radius:8px;background:var(--bg);border:1px solid var(--border);cursor:pointer">'
            + '<input type="checkbox" ' + (linked ? 'checked' : '') + ' onchange="' + handler + '" '
            + 'style="width:16px;height:16px;cursor:pointer;accent-color:var(--accent2);flex-shrink:0">'
            + '<span style="font-size:0.85rem;color:var(--text)">' + c.label + '</span>'
            + '</label>';
        } else {
          // 2+ candidates of same type → radio group (pick one, or None)
          var radioName = 'grp-type-' + t;
          var noneSelected = !list.some(function(c) { return wizard.data._groupingLinkChoices[c.invKey]; });
          var typeLabel;
          switch (t) {
            case 'box':     typeLabel = 'Which box?'; break;
            case 'item':    typeLabel = 'Which item does this box go with?'; break;
            case 'tender':  typeLabel = 'Which tender?'; break;
            case 'engine':  typeLabel = 'Which engine?'; break;
            case 'partner': typeLabel = 'Which partner unit?'; break;
            case 'is':      typeLabel = 'Which instruction sheet?'; break;
            default:        typeLabel = 'Pick one'; break;
          }
          confirmHtml += '<div style="margin-top:0.55rem;padding:0.5rem 0.65rem;background:var(--bg);border:1px solid var(--border);border-radius:8px">'
            + '<div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-dim);margin-bottom:0.35rem;font-weight:600">'
            +   typeLabel + '</div>';
          list.forEach(function(c) {
            var sel = !!wizard.data._groupingLinkChoices[c.invKey];
            var handler = '_grpPickRadio(\'' + t + '\', \'' + c.invKey + '\')';
            confirmHtml += '<label style="display:flex;align-items:center;gap:0.55rem;padding:0.35rem 0.25rem;cursor:pointer">'
              + '<input type="radio" name="' + radioName + '" ' + (sel ? 'checked' : '') + ' onchange="' + handler + '" '
              + 'style="width:15px;height:15px;cursor:pointer;accent-color:var(--accent2);flex-shrink:0">'
              + '<span style="font-size:0.85rem;color:var(--text)">' + c.label + '</span>'
              + '</label>';
          });
          // "None" option so the user can opt out of linking this type entirely
          confirmHtml += '<label style="display:flex;align-items:center;gap:0.55rem;padding:0.35rem 0.25rem;cursor:pointer;border-top:1px dashed var(--border);margin-top:0.2rem;padding-top:0.4rem">'
            + '<input type="radio" name="' + radioName + '" ' + (noneSelected ? 'checked' : '') + ' onchange="_grpPickRadio(\'' + t + '\', \'\')" '
            + 'style="width:15px;height:15px;cursor:pointer;accent-color:var(--text-dim);flex-shrink:0">'
            + '<span style="font-size:0.82rem;color:var(--text-dim)">None \u2014 don\u2019t link</span>'
            + '</label>';
          confirmHtml += '</div>';
        }
      });
      confirmHtml += '</div>';
    }

    // v0.9.1971 (Brad: every Add step one width; this one scrolled on his
    // laptop): on a computer the review lines sit in two columns (.wiz-cf-2up),
    // read left to right. Same lines, same order, same edit buttons.
    var _cfWide = (typeof _wizOneWidth === 'function' && _wizOneWidth());
    // v0.9.2027: a review line about a defined word carries its definition;
    // a unit's line (tenderHasBox, unit2Condition…) uses its base word.
    var _cfTermAttrs = function (k) {
      if (typeof rrTermAttrs !== 'function' || typeof RR_TERM_FOR === 'undefined') return '';
      var base = String(k).replace(/^(tender|unit2|unit3)(?=[A-Z])/, '');
      base = base.charAt(0).toLowerCase() + base.slice(1);
      var key = RR_TERM_FOR.review[k] || RR_TERM_FOR.review[base];
      return key ? rrTermAttrs(key) : '';
    };
    var _cfRow = function (k, v, labelOverride) {
      var label = labelOverride || _keyLabels[k] || k.replace(/^(cat_|eph_)/,'').replace(/([A-Z])/g,' $1').replace(/_/g,' ').toLowerCase().replace(/^./,function(c){return c.toUpperCase();});
      var isMoney = _moneyKeys.indexOf(k) >= 0;
      var dispVal = isMoney && parseFloat(v) ? _currencySymbol() + parseFloat(v).toLocaleString() : v;
      // v0.9.1920 (camera list #2): the seller is a Contact ID — show the person.
      if (k === 'purchasedFrom' && typeof window._ctLabel === 'function') dispVal = window._ctLabel(v);
      return '<div style="display:flex;align-items:center;gap:0.4rem;padding:0.3rem 0.5rem;border-radius:6px;background:var(--surface2)">'
        + '<span' + _cfTermAttrs(k) + ' style="color:var(--text-dim);min-width:120px;flex-shrink:0;font-size:0.78rem">' + label + '</span>'
        + '<span id="confirm-val-' + k + '" style="flex:1;word-break:break-word">' + rrEsc(dispVal) + '</span>'
        + '<button onclick="_confirmEdit(\'' + k + '\')" id="confirm-edit-btn-' + k + '" title="Edit" style="flex-shrink:0;background:none;border:1px solid var(--border);border-radius:5px;padding:0.2rem 0.45rem;cursor:pointer;color:var(--text-dim);font-size:0.72rem;font-family:var(--font-body)">✏️</button>'
        + '</div>';
    };
    // v0.9.1983 (Brad, 2026-10-18, adding his 2378 AB F3 set: "under the 2378
    // which is the powered a unit, it says b unit … so there is no a unit info
    // to edit"): a set of units gets ONE labeled box per unit — "A unit — 2378
    // (powered)", "B unit — 2378C", "Engine", "Tender" — and one box for the
    // whole set. Which lines go in which box, and in what order, is decided
    // ONLY by _cfUnitBlocks (below this function). Single items keep one list.
    var _cfUnits = (!_isEph && !wizard.data._setMode) ? _cfUnitBlocks(wizard.data, _cfGrouping) : null;
    if (_cfUnits) {
      var _cfByKey = {};
      _summaryEntries.forEach(function (e) { _cfByKey[e[0]] = e[1]; });
      var _cfUsed = {};
      confirmHtml += '<div class="wiz-cf-unitwrap"><div class="wiz-cf-units' + (_cfWide ? ' wiz-cf-units-2up' : '') + '">';
      _cfUnits.forEach(function (u) {
        var rows = '';
        u.keys.forEach(function (k, i) {
          if (!(k in _cfByKey)) return;
          _cfUsed[k] = true;
          if (k === u.numKey) return;   // the unit's number is in its heading, with its own pencil
          rows += _cfRow(k, _cfByKey[k], _keyLabels[RR_CF_UNIT_BASE[i]]);
        });
        // the heading carries the unit's number — the same value span and pencil
        // the line had (confirm-val-<key> / _confirmEdit), so editing works as before
        var _numEditable = u.numKey in _cfByKey;
        confirmHtml += '<div class="wiz-cf-unit" data-cf-unit="' + u.id + '">'
          + '<div class="wiz-cf-unit-head"><span class="wiz-cf-unit-title">' + rrEsc(u.role)
          + (u.num ? ' — <span data-cf-num="' + u.numKey + '"' + (_numEditable ? ' id="confirm-val-' + u.numKey + '"' : '') + '>' + rrEsc(u.num) + '</span>' : '')
          + (u.note ? ' <span class="wiz-cf-unit-note">(' + rrEsc(u.note) + ')</span>' : '')
          + '</span>'
          + (_numEditable ? '<button onclick="_confirmEdit(\'' + u.numKey + '\')" id="confirm-edit-btn-' + u.numKey + '" title="Edit this unit’s number" class="wiz-cf-unit-edit">✏️</button>' : '')
          + '</div>'
          + '<div class="wiz-cf-rows">' + (rows || '<div class="wiz-cf-unit-empty">Nothing recorded for this unit yet.</div>') + '</div>'
          + '</div>';
      });
      confirmHtml += '</div>';
      var _cfRest = '';
      _summaryEntries.forEach(function (e) { if (!_cfUsed[e[0]]) _cfRest += _cfRow(e[0], e[1]); });
      if (_cfRest) {
        confirmHtml += '<div class="wiz-cf-unit wiz-cf-shared" data-cf-unit="set">'
          + '<div class="wiz-cf-unit-head">For the whole set</div>'
          + '<div class="wiz-cf-rows' + (_cfWide ? ' wiz-cf-2up' : '') + '" style="display:flex;flex-direction:column;gap:0.3rem;font-size:0.83rem">' + _cfRest + '</div>'
          + '</div>';
      }
      confirmHtml += '</div>';   // .wiz-cf-unitwrap
    } else {
    confirmHtml += '<div class="wiz-cf-rows' + (_cfWide ? ' wiz-cf-2up' : '') + '" style="display:flex;flex-direction:column;gap:0.3rem;font-size:0.83rem">';
    _summaryEntries.forEach(function(entry) {
      confirmHtml += _cfRow(entry[0], entry[1]);
    });
    confirmHtml += '</div>';
    }
    // v0.9.1944 (Brad: "sold to: ex Bob, sold at: ex York Trainshow"): the same
    // fields the Record sale box has (app-pages.js rrSaleFieldsHTML), so the
    // two ways of recording a sale ask the same questions.
    if (wizard.tab === 'sold' && typeof rrSaleFieldsHTML === 'function') {
      if (wizard.data.soldAt === undefined && typeof rrSaleShowName === 'function') wizard.data.soldAt = rrSaleShowName();
      confirmHtml += '<div id="wiz-sale-fields" style="margin-top:0.7rem">'
        + rrSaleFieldsHTML('wiz-sale', { soldTo: wizard.data.soldTo || '', soldAt: wizard.data.soldAt || '' }, {})
        + '</div>';
    }
    // Inline notes for want/forsale/sold confirm — no separate notes step needed
    if (['want','forsale','sold'].includes(wizard.tab)) {
      const _cfNotes = wizard.data.notes || '';
      confirmHtml += '<div style="margin-top:0.6rem"><div style="font-size:0.7rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.04em;margin-bottom:0.25rem">Notes (optional)</div>'
        + '<textarea placeholder="Any notes..." style="width:100%;min-height:50px;background:var(--bg);border:1px solid var(--border);border-radius:6px;padding:0.5rem;color:var(--text);font-family:var(--font-body);font-size:0.82rem;outline:none;resize:vertical;box-sizing:border-box" oninput="wizard.data.notes=this.value">' + rrEsc(_cfNotes) + '</textarea></div>';
    }
    confirmHtml += '</div>';
    body.innerHTML = confirmHtml;
    (function () {
      var sf = document.getElementById('wiz-sale-fields');
      if (!sf || typeof rrSaleFieldsWire !== 'function') return;
      rrSaleFieldsWire(sf, 'wiz-sale', function (id) { wizard.data.soldTo = id; });
      var at = sf.querySelector('#wiz-sale-at');
      if (at) at.addEventListener('input', function () { wizard.data.soldAt = at.value; });
    })();
  }

}

// ══ v0.9.1431 (Brad): "You have this item" — ONE panel on every add flow ════
// "as soon as we select an item #, if the number shows in our collection,
//  have a popup to the right of the add screen ... list below the item or
//  items, and also show its variation # ... click it to see its detail page.
//  go through all the ways to add something."
//
// Every add path in the app funnels into this wizard — browse adds, want
// "Got it", upgrade "Got It", sets, quick-add, barcode, photo inbox — so the
// panel mounts from ONE place: a wrapper around renderWizardStep (below).
// Patching the render sites individually is how features miss a path.
// The Photo Inbox review card shares the same list via _rrOwnedPanelHtml.

// 2026-11-30 (alreadyown): "which copies do you own?" is answered by THE one
// rule, rrOwnedMatches / rrOwnedCopies in wizard-pdlookup.js (loaded first).
// The number-only list that lived here listed an MTH 2338 under a Lionel 2338
// and never saw a hand-typed car. Nothing here decides a match any more.

// The list itself — shared by the wizard panel and the Photo Inbox card.
// src rides into each row's click so the opener knows which modal to hide.
window._rrOwnedPanelHtml = function (copies, src, others) {
  var esc = (typeof rrEsc === 'function') ? rrEsc
    : function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  var rows = copies.map(function (c) {
    var pd = c.pd;
    var inv = String(pd.inventoryId || '').replace(/['"\\]/g, '');
    // 2026-11-30 (alreadyown): a hand-typed car is known by its road name and
    // number — shown in place of a missing item number, or beside one.
    var _num = String(pd.itemNum || '').replace(/^'+/, '').trim();
    var _road = [String(pd.roadName || '').trim(), String(pd.roadNumber || '').replace(/^'+/, '').trim()].filter(Boolean).join(' ');
    var bits = [];
    if (_num && _road && c.why === 'road') bits.push(esc(_road));
    if (String(pd.variation || '').trim()) bits.push('Var ' + esc(String(pd.variation).trim() + (typeof rrKwSuffix === 'function' ? rrKwSuffix(rrKwForCopy(pd)) : '')));
    if (String(pd.condition || '').trim()) bits.push('Cond ' + esc(String(pd.condition).trim()));
    if (String(pd.location || '').trim()) bits.push(esc(String(pd.location).trim()));
    return '<button type="button" onclick="_rrOwnedOpen(\'' + inv + '\',\'' + src + '\')"'
      + ' style="display:flex;align-items:center;gap:0.5rem;width:100%;box-sizing:border-box;text-align:left;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0.45rem 0.6rem;margin-top:0.35rem;cursor:pointer;color:var(--text);font-family:var(--font-body)">'
      + '<span style="font-family:var(--font-mono);font-weight:700;font-size:0.85rem;color:var(--accent2,#c9922a);flex-shrink:0">' + esc(_num || _road) + '</span>'
      + '<span style="font-size:0.76rem;color:var(--text-dim);flex:1;min-width:0">' + (bits.join(' \u00b7 ') || 'no variation recorded') + '</span>'
      + '<span style="font-size:0.7rem;color:var(--text-dim);flex-shrink:0">view \u203a</span>'
      + '</button>';
  }).join('');
  return '<div style="padding:0.55rem 0.65rem;border:1px solid rgba(46,204,113,0.45);border-radius:10px;background:rgba(46,204,113,0.07)">'
    + '<div style="font-size:0.78rem;font-weight:700;color:var(--t-green)">\u2713 You have this item'
    + (copies.length > 1 ? ' \u2014 ' + copies.length + ' copies' : '') + '</div>'
    + rows
    + '<div style="font-size:0.68rem;color:var(--text-dim);margin-top:0.4rem">Adding another copy is fine \u2014 tap a copy to see its details.</div>'
    + _rrOwnedOthersHtml(others, src)
    + '</div>';
};
// 2026-11-30 (alreadyown): same number, but a known difference (another maker,
// another era, another car number) — told, never counted (v0.9.1045's rule).
window._rrOwnedOthersHtml = function (others, src) {
  if (!others || !others.length) return '';
  var esc = (typeof rrEsc === 'function') ? rrEsc : function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
  var D = (typeof RR_DUPLICATE !== 'undefined' && RR_DUPLICATE.own) || {};
  var shown = others.slice(0, 3).map(function (o) {
    var inv = String((o.pd && o.pd.inventoryId) || '').replace(/['"\\]/g, '');
    var lbl = esc((typeof rrOwnLabel === 'function') ? rrOwnLabel(o.pd) : String(o.pd.itemNum || ''));
    return inv ? '<a href="#" onclick="event.preventDefault();_rrOwnedOpen(\'' + inv + '\',\'' + src + '\')" style="color:var(--text-mid)">' + lbl + '</a>' : lbl;
  });
  if (others.length > 3) shown.push((D.othersMore || '+{n} more').replace('{n}', others.length - 3));
  return '<div class="rr-own-others" style="font-size:0.7rem;color:var(--text-dim);margin-top:0.45rem;line-height:1.45">'
    + esc(D.othersLead || 'Same number, different item:') + ' ' + shown.join(' \u00b7 ') + '</div>';
};
// The one description of the add on screen, for the rule — what the save
// would write: the number, the maker (_resolveSaveMfr / the hand-typed
// maker), the era only when the add really has one, the road name and number.
window._wizOwnedCand = function () {
  var d = (typeof wizard !== 'undefined' && wizard && wizard.data) || {};
  if (d._manualEntry) {
    return { itemNum: d.manualItemNum || '', maker: d.manualManufacturer || '', era: '',
             roadName: d.manualRoadName || '', roadNumber: d.manualRoadNumber || '' };
  }
  var row = (typeof _wizAddRow === 'function') ? _wizAddRow() : null;
  var era = '';
  // the picked catalog row knows its own era best (review 2026-11-30: d._era can
  // be a guess made before the row was picked)
  if (row && row._era && row._era !== 'all') era = row._era;
  else if (d._era && d._era !== 'all') era = d._era;
  var maker = '';
  try { maker = (typeof _resolveSaveMfr === 'function') ? (_resolveSaveMfr() || '') : ''; } catch (e) {}
  var rnum = '';
  try { if (typeof rrCarNumbers === 'function') rnum = rrCarNumbers(d)[0] || ''; } catch (e) {}
  return { itemNum: d.itemNum || '', maker: maker, era: era,
           roadName: (row && row.roadName) || '', roadNumber: rnum };
};

// Open a copy WITHOUT losing the add in progress — the _wizPeekDetail /
// _pinSeeOwned pattern: hide (never close) the modal, float a return pill,
// open the real detail page by inventoryId.
window._rrOwnedOpen = function (invId, src) {
  try {
    if (src === 'pin' && typeof _pinSeeOwned === 'function') { _pinSeeOwned(invId); return; }
    var modal = document.getElementById('wizard-modal');
    if (modal) modal.classList.remove('open');
    document.body.style.overflow = '';
    var old = document.getElementById('wiz-return-pill');
    if (old) old.remove();
    var pill = document.createElement('button');
    pill.id = 'wiz-return-pill';
    pill.innerHTML = '\u2190 Back to adding your item';
    pill.style.cssText = 'position:fixed;bottom:calc(1.1rem + var(--rr-safe-b, 0px));left:50%;transform:translateX(-50%);z-index:8000;padding:0.7rem 1.3rem;border-radius:999px;border:none;background:var(--accent,#e8401c);color:#fff;font-weight:700;font-size:0.9rem;cursor:pointer;box-shadow:0 4px 18px rgba(0,0,0,0.45);font-family:var(--font-body)';
    pill.onclick = function () {
      pill.remove();
      var m = document.getElementById('wizard-modal');
      if (m) { m.classList.add('open'); document.body.style.overflow = 'hidden'; }
    };
    document.body.appendChild(pill);
    if (invId && typeof _openOwnedByInvId === 'function') _openOwnedByInvId(invId);
    else if (typeof goToMyCollection === 'function') goToMyCollection();
  } catch (e) { console.warn('[owned-open]', e); }
};

// Mount/refresh. Desktop with room to the right of the modal box: a card
// beside it ("popup to the right of the add screen"), positioned within the
// overlay so it hides and dies with the wizard automatically. The modal box
// re-centers itself whenever its content grows (suggestions opening, steps
// changing), so a one-time measurement goes stale \u2014 and ResizeObserver
// proved unreliable on this page \u2014 so a 200ms glue check re-pins the card
// while it exists, and kills itself the moment the panel leaves the DOM.
// No room to the right (or mobile): a band under the item-number input.
window._wizOwnedMount = function () {
  try {
    var o1 = document.getElementById('wiz-owned-side'); if (o1) o1.remove();
    var o2 = document.getElementById('wiz-owned-band'); if (o2) o2.remove();
    if (window._wizOwnedGlue) { clearInterval(window._wizOwnedGlue); window._wizOwnedGlue = null; }
    if (typeof wizard === 'undefined' || !wizard || !wizard.data) return;
    // v0.9.1629 (Brad's Edit/Photos rework): editing photos on a copy he
    // already CHOSE — the owned-copies helper is noise there, and it sat
    // over the working area.
    if (wizard.data._photoOnly) return;
    if (['collection', 'want', 'set'].indexOf(wizard.tab) < 0) return;
    var modal = document.getElementById('wizard-modal');
    if (!modal || !modal.classList.contains('open')) return;
    var _own = rrOwnedMatches(_wizOwnedCand());   // 2026-11-30 (alreadyown): the one rule, the whole add
    var copies = _own.matches;
    if (!copies.length) return;
    var html = _rrOwnedPanelHtml(copies, 'wiz', _own.others);
    var box = modal.querySelector('.modal') || modal.firstElementChild;
    var r = box ? box.getBoundingClientRect() : null;
    var roomRight = r ? ((window.innerWidth || 0) - r.right) : 0;
    if (!window.IS_MOBILE_UA && box && roomRight >= 296) {
      var panel = document.createElement('div');
      panel.id = 'wiz-owned-side';
      panel.style.cssText = 'position:absolute;width:264px;overflow-y:auto;box-sizing:border-box;'
        + 'background:var(--surface);border:1px solid var(--border);border-radius:12px;'
        + 'padding:0.6rem 0.65rem;box-shadow:0 8px 30px rgba(0,0,0,0.35)';
      panel.innerHTML = html;
      modal.appendChild(panel);
      var lastKey = '';
      var place = function () {
        if (!panel.isConnected) { clearInterval(window._wizOwnedGlue); window._wizOwnedGlue = null; return; }
        var rr = box.getBoundingClientRect(), mr = modal.getBoundingClientRect();
        var key = Math.round(rr.right) + '|' + Math.round(rr.top) + '|' + Math.round(rr.height);
        if (key === lastKey) return;   // nothing moved \u2014 no style writes
        lastKey = key;
        panel.style.left = Math.round(rr.right - mr.left + 14) + 'px';
        panel.style.top = Math.round(rr.top - mr.top) + 'px';
        panel.style.maxHeight = Math.max(180, Math.round(rr.height)) + 'px';
      };
      place();
      window._wizOwnedGlue = setInterval(place, 200);
    } else {
      // Small screens: a band in the step itself. 2026-11-30 (alreadyown): not
      // only under the number box — also under a hand-typed car's road
      // number, and at the top of the Ready-to-save step, because a match by
      // road name + number is only known after the number step.
      var band = document.createElement('div');
      band.id = 'wiz-owned-band';
      band.style.cssText = 'margin-top:0.6rem';
      band.innerHTML = html;
      var inp = document.getElementById('wiz-input');
      var rn = document.getElementById('manual-roadnum');
      var _st = (wizard.steps && wizard.steps[wizard.step]) || {};
      if (inp) {
        var anchor = document.getElementById('wiz-match') || inp.parentElement;
        if (anchor && anchor.parentElement) anchor.parentElement.insertBefore(band, anchor.nextSibling);
      } else if (rn && rn.parentElement && rn.parentElement.parentElement) {
        rn.parentElement.parentElement.insertBefore(band, rn.parentElement.nextSibling);
      } else if (_st.type === 'confirm') {
        var wb = document.getElementById('wizard-body');
        if (wb) { band.style.cssText = 'margin:0 0 0.6rem'; wb.insertBefore(band, wb.firstChild); }
      }
    }
  } catch (e) {}
};

var _wizOwnedT = null;
window._wizOwnedRefresh = function () {
  if (_wizOwnedT) clearTimeout(_wizOwnedT);
  _wizOwnedT = setTimeout(function () { window._wizOwnedMount(); }, 180);
};
window.addEventListener('resize', function () {
  if (document.getElementById('wiz-owned-side') || document.getElementById('wiz-owned-band')) window._wizOwnedRefresh();
});

// The wrapper: EVERY path through the wizard re-renders via this one
// function — including branches that return early, which is why appending a
// call inside the body was not safe. Pre-filled flows (browse add, want "Got
// it", upgrade, sets, photo-inbox hand-off) get the panel with no per-site
// wiring, and typing is covered by the oninput hooks.
(function () {
  var _rws0 = renderWizardStep;
  renderWizardStep = function () {
    var r = _rws0.apply(this, arguments);
    try { window._wizOwnedMount(); } catch (e) {}
    try { rrAddDraftSave(); } catch (eAD) {}   // 2026-12-21 (addresume): every step drawn = the add kept on the device
    return r;
  };
})();

// ── v0.9.1937: WHICH slot a picture handed over from earlier lands in ───────
// The Photo ID picture and the "Add a picture first" picture arrive at the
// Photos step with no slot of their own. Right Side View first (the tip above
// the slots says "photograph the right side", and Brad's v1929 words: "we would
// put this picture in the right side view"); if Right Side already holds a
// picture, the first EMPTY slot in drawing order; if every slot is full, '' —
// the caller says so instead of writing over a picture the user chose.
// A slot is full when it has an uploaded picture (stored[view]) or a Photo
// Inbox picture dealt to it (inboxMap[stepId|view]).
function _wizHandOffView(views, stored, inboxMap, stepId) {
  views = views || []; stored = stored || {}; inboxMap = inboxMap || {};
  var empty = function (k) { return !stored[k] && !inboxMap[stepId + '|' + k]; };
  for (var i = 0; i < views.length; i++) {
    if (views[i] && views[i].key === RR_PHOTO_HANDOFF.firstView && empty(views[i].key)) return views[i].key;
  }
  for (var j = 0; j < views.length; j++) {
    if (views[j] && views[j].key && empty(views[j].key)) return views[j].key;
  }
  return '';
}
if (typeof window !== 'undefined') window._wizHandOffView = _wizHandOffView;

// ── v0.9.1937: a slot with a picture can be DRAGGED — one place arms it ─────
// Brad (3309-50): "i tried to drag the photo to the correct spot and i
// couldn't". The drag was switched on only when the step was DRAWN with the
// picture already in place; a picture that landed afterwards (any upload, the
// Photo ID hand-off) got a thumbnail but no drag until the step was redrawn.
// Both the drawing (makePhotoSlot) and the upload (uploadWizardPhoto,
// wizard-photos.js) call this now. Arming twice is harmless (flag).
function _wizArmSlotDrag(div, stepId, viewKey, stepDataId) {
  if (!div || div.dataset.rrDragArmed === '1') return;
  div.dataset.rrDragArmed = '1';
  div.draggable = true;
  div.addEventListener('dragstart', function (e) {
    try {
      e.dataTransfer.setData('text/rr-slot', stepId + '|' + viewKey);
      e.dataTransfer.effectAllowed = 'move';
    } catch (eDS) {}
  });
  // v0.9.1614: on a touch screen HTML5 drag never fires — press-and-hold
  // starts the pointer drag instead (a quick tap still opens the source
  // picker; an early move is read as a scroll and lets go).
  div.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse') return;
    if (typeof window._wizTouchDragStart === 'function') window._wizTouchDragStart(e, div, stepId + '|' + viewKey, stepDataId || stepId);
  });
}
if (typeof window !== 'undefined') window._wizArmSlotDrag = _wizArmSlotDrag;

// ── v0.9.1939: WHAT A PHOTO SLOT WITH A PICTURE LOOKS LIKE — one painter ─────
// Brad (3309-50): "when i moved the photo from right side to front, the picture
// turned black". A slot was painted two ways: the upload drew the picture from
// the file in hand (and gave it a ✂ crop button); a REDRAW (every move, every
// Next → Back) set the <img> to wizard.data[step][view] — which is the Drive
// FOLDER link (driveUploadItemPhoto returns the folder) — so the picture failed,
// hid itself, and left the dark overlay; and no ✂. Both now paint through here.
// The picture: o.src when the caller holds it (the upload's own copy), else the
// slot's photo by its file id through loadDriveThumb — which answers at once
// from the session copy the upload left in _blobCache (and, after a crop, the
// cropped copy rrPhotoBytesChanged put there), else from Drive. A folder link is
// never used as a picture.
function _wizSlotPaint(zone, stepId, viewKey, o) {
  if (!zone) return null;
  o = o || {};
  var wd = (typeof wizard !== 'undefined' && wizard && wizard.data) || {};
  var all = [].concat(typeof ITEM_VIEWS !== 'undefined' ? ITEM_VIEWS : [], typeof BOX_VIEWS !== 'undefined' ? BOX_VIEWS : [], typeof ERROR_VIEWS !== 'undefined' ? ERROR_VIEWS : []);
  var def = all.filter(function (v) { return v.key === viewKey; })[0] || null;
  var label = o.label || (def ? def.label : viewKey);
  var abbr = o.abbr || (def ? (def.abbr || def.label) : viewKey);
  zone.style.border = '2px dashed var(--accent2)';
  zone.style.background = 'rgba(201,146,42,0.08)';
  zone.innerHTML = '';
  var img = document.createElement('img');
  img.loading = 'lazy';
  img.style.cssText = 'width:100%;height:100%;object-fit:cover;position:absolute;inset:0;opacity:0.82';
  img.onerror = function () { this.style.display = 'none'; };
  var fid = (wd._photoFileIds || {})[stepId + '|' + viewKey] || '';
  if (o.src) img.src = o.src;
  else if (fid && typeof loadDriveThumb === 'function') { try { loadDriveThumb(fid, img, zone, null, 'hi'); } catch (eT) {} }
  else {
    var url = (wd[stepId] && wd[stepId][viewKey]) || '';
    if (url && !/drive\.google\.com\/drive\/folders\//.test(url)) img.src = url;
  }
  var overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute;inset:0;background:rgba(0,0,0,0.25)';
  var lbl = document.createElement('div');
  lbl.setAttribute('data-slot-label', '1');
  lbl.style.cssText = 'position:absolute;bottom:0;left:0;right:0;background:rgba(0,0,0,0.65);'
    + 'font-size:0.68rem;color:#fff;padding:2px 3px;text-align:center;'
    + 'font-family:var(--font-head);letter-spacing:0.04em;text-transform:uppercase';
  lbl.textContent = o.uploading ? label : (abbr + ' \u2713');
  zone.appendChild(img);
  zone.appendChild(overlay);
  zone.appendChild(lbl);
  // Optional crop affordance (Brad): tap the ✂ to crop, ignore it to keep the
  // full photo. Adds NO step for users who don't crop. On every painted slot,
  // not only a fresh upload (v0.9.1939).
  var cropBtn = document.createElement('button');
  cropBtn.type = 'button'; cropBtn.title = 'Crop photo'; cropBtn.textContent = '\u2702';
  cropBtn.className = 'rr-tap';   // v0.9.1021: 44px tap target on phones
  cropBtn.style.cssText = 'position:absolute;top:3px;right:3px;z-index:6;width:26px;height:26px;border-radius:7px;border:none;background:rgba(0,0,0,0.62);color:#fff;font-size:14px;line-height:1;padding:0;cursor:pointer';
  cropBtn.onclick = function (e) {
    e.stopPropagation();
    if (typeof _photoCropStart === 'function') _photoCropStart(o.file || null, stepId, viewKey, o.itemNum || wd.itemNum || '', img.src || '');
  };
  zone.appendChild(cropBtn);
  return img;
}
if (typeof window !== 'undefined') window._wizSlotPaint = _wizSlotPaint;

// ── v0.9.1433: trade two photo slots' contents ─────────────────────────────
// A slot can hold its picture two ways — an uploaded URL in
// wizard.data[stepId][viewKey], or an inbox Drive id pinned in
// wizard.data._inboxSlotMap. Swapping handles both, independently, so an
// uploaded photo and an inbox photo can trade places too. Re-render redraws.
// v0.9.1614 (Brad: "if i drag a picture from the top to the bottom view,
// and there is a picture already in the bottom view, just swap them"): two
// v1433 gaps closed. (a) _photoFileIds — the map the crop button targets —
// never traded, so cropping after a swap edited the WRONG photo. (b) An
// uploaded photo's Drive file is NAMED by its view ("… 2025 ID12 TOP.jpg"),
// and galleries label thumbnails from that last word — a swap without a
// rename left every label lying. Renames are fire-and-forget (offline or a
// blip: the picture is right on screen and at save; only the label lags).
function _wizSwapRename(fileId, newView) {
  try {
    if (!fileId || !newView || typeof driveRequest !== 'function') return;
    if (window._offlineMode || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    driveRequest('GET', '/files/' + fileId + '?fields=name').then(function (meta) {
      var nm = (meta && meta.name) || '';
      if (!nm) return;
      var next = nm.replace(/ [^ .]+(\.[^.]+)$/, ' ' + String(newView).replace('EXTRA2', 'EXTRA') + '$1');
      if (next === nm) return;
      return driveRequest('PATCH', '/files/' + fileId, { name: next });
    }).catch(function (e) { console.warn('[slot-swap] rename skipped:', e && e.message); });
  } catch (e) {}
}
window._wizSlotSwap = function (fromIk, toIk, stepDataId) {
  try {
    if (!fromIk || !toIk || fromIk === toIk) return;
    var fv = String(fromIk).split('|')[1], tv = String(toIk).split('|')[1];
    if (!fv || !tv) return;
    var stored = wizard.data[stepDataId] || (wizard.data[stepDataId] = {});
    var map = wizard.data._inboxSlotMap || (wizard.data._inboxSlotMap = {});
    var aUrl = stored[fv] || '', bUrl = stored[tv] || '';
    var aFid = map[fromIk] || '', bFid = map[toIk] || '';
    if (aUrl) stored[tv] = aUrl; else delete stored[tv];
    if (bUrl) stored[fv] = bUrl; else delete stored[fv];
    if (aFid) map[toIk] = aFid; else delete map[toIk];
    if (bFid) map[fromIk] = bFid; else delete map[fromIk];
    // v0.9.1614(a): the crop button's file map trades with the pictures.
    var ids = wizard.data._photoFileIds || (wizard.data._photoFileIds = {});
    var aId = ids[fromIk] || '', bId = ids[toIk] || '';
    if (aId) ids[toIk] = aId; else delete ids[toIk];
    if (bId) ids[fromIk] = bId; else delete ids[fromIk];
    // v0.9.1614(b): uploaded files re-wear their new view's name.
    if (aId) _wizSwapRename(aId, tv);
    if (bId) _wizSwapRename(bId, fv);
    renderWizardStep();
  } catch (e) { console.warn('[slot-swap]', e); }
};

// ── v0.9.1614: TOUCH drag — press-and-hold, then drag to the other slot ──
// HTML5 drag-and-drop never fires on touch screens, so on the phone the
// v1433 feature simply did not exist (Brad asked for it again today).
// Hold 300ms (a move >10px first means a scroll — cancelled), then a ghost
// chip follows the finger, the slot underneath highlights, and lifting on
// a slot trades places through the same _wizSlotSwap.
var _wtd = null;
window._wizTouchDragStart = function (e, div, ik, stepDataId) {
  if (_wtd) return;
  var sx = e.clientX, sy = e.clientY;
  var st = { div: div, ik: ik, sid: stepDataId, dragging: false, ghost: null, over: null };
  _wtd = st;
  function clean() {
    try { document.removeEventListener('pointermove', onMove); } catch (e2) {}
    try { document.removeEventListener('pointerup', onUp); } catch (e2) {}
    try { document.removeEventListener('pointercancel', onUp); } catch (e2) {}
    try { document.removeEventListener('touchmove', blockScroll, { passive: false }); } catch (e2) {}
    if (st.hold) clearTimeout(st.hold);
    if (st.ghost) try { st.ghost.remove(); } catch (e2) {}
    if (st.over) try { st.over.style.borderColor = ''; } catch (e2) {}
    try { div.style.opacity = ''; } catch (e2) {}
    _wtd = null;
  }
  function blockScroll(ev) { if (st.dragging) ev.preventDefault(); }
  function onMove(ev) {
    var dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (!st.dragging) {
      if ((dx * dx + dy * dy) > 100) clean();   // moved before the hold — a scroll
      return;
    }
    if (st.ghost) { st.ghost.style.left = (ev.clientX - 28) + 'px'; st.ghost.style.top = (ev.clientY - 60) + 'px'; }
    var el = document.elementFromPoint(ev.clientX, ev.clientY);
    var zone = el && el.closest ? el.closest('.photo-drop-zone') : null;
    if (st.over && st.over !== zone) { st.over.style.borderColor = ''; st.over = null; }
    if (zone && zone !== div && zone !== st.over) { st.over = zone; zone.style.borderColor = 'var(--accent)'; }
  }
  function onUp(ev) {
    if (st.dragging && st.over && st.over.dataset && st.over.dataset.view) {
      var toIk = st.over.dataset.sid + '|' + st.over.dataset.view;
      var fromIk = st.ik;
      clean();
      window._wizSlotSwap(fromIk, toIk, stepDataId);
      return;
    }
    clean();
  }
  st.hold = setTimeout(function () {
    st.dragging = true;
    try { div.style.opacity = '0.45'; } catch (e2) {}
    try {
      var g = document.createElement('div');
      g.id = 'wiz-drag-ghost';
      g.textContent = '\u21c6 drop on another box to swap';
      g.style.cssText = 'position:fixed;z-index:100090;left:' + (sx - 28) + 'px;top:' + (sy - 60) + 'px;'
        + 'background:var(--surface);color:var(--text);border:1.5px solid var(--accent);border-radius:999px;'
        + 'padding:0.35rem 0.8rem;font-family:var(--font-body);font-weight:700;font-size:0.75rem;'
        + 'pointer-events:none;box-shadow:0 4px 16px var(--scrim)';
      document.body.appendChild(g);
      st.ghost = g;
    } catch (e2) {}
    document.addEventListener('touchmove', blockScroll, { passive: false });
  }, 300);
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onUp);
};

// ── Category/Tab/Choice handlers (moved to wizard-handlers.js — Session 110, Round 1 Chunk 6) ──

// ── Picker UIs (moved to wizard-pickers.js — Session 110, Round 1 Chunk 5) ──

// ── Personal Data Lookup helpers (moved to wizard-pdlookup.js — Session 110, Round 1 Chunk 2) ──

// ── PHOTO UPLOAD HANDLERS ───────────────────────────────────────

// ── handlePhotoDrop + uploadWizardPhoto moved to wizard-photos.js (Session 110, Chunk 4) ──

// ── toggleBoxOnly (moved to wizard-handlers.js — Session 110, Round 1 Chunk 6) ──

// ── Collection/sold/forsale pickers (moved to wizard-pickers.js — Session 110, Round 1 Chunk 5) ──

// ── wizardChooseVariation/wizardChooseBoxVariation (moved to wizard-handlers.js — Session 110, Round 1 Chunk 6) ──


// ── Suggestion engines (moved to wizard-suggestions.js — Session 110, Round 1 Chunk 1) ──

// Returns:
//   true  — wizard.step moved to an earlier visible step (re-rendered)
//   false — no earlier visible step exists. Caller decides what to do
//           (close the wizard, show cancel prompt, etc.). This prevents
//           the silent loop that previously landed the user back on the
//           current step when all prior steps had skipIf → true.
function wizardBack() {
  // Session 159: on Step 3 with engine+tender after user confirmed a tender,
  // Back returns to the picker mode instead of jumping back to Step 2.
  // Second Back press (picker mode) goes to Step 2 normally.
  var _curS = wizard.steps[wizard.step];
  if (_curS && _curS.type === 'conditionDetails' &&
      wizard.data._itemGrouping === 'engine_tender' &&
      wizard.data._tenderConfirmed) {
    wizard.data._tenderConfirmed = false;
    renderWizardStep();
    return true;
  }

  if (wizard.step <= 0) return false;
  // Audit findings 5/6/11: a window opened part-way in never goes below where it opened.
  var _floor = (typeof wizard._floorStep === 'number') ? wizard._floorStep : 0;
  if (wizard.step <= _floor) return false;
  // Clear the save lock — the user is navigating back, not saving.
  // v0.9.1325: _qeSaving deleted along with the two dead guards that read it
  // (see saveWizardItem). It was only ever assigned false, here and nowhere
  // else, so it could never block anything. _wizSaveLock is a real lock now
  // and this reset stays — Back while a save is genuinely in flight is
  // vanishingly unlikely (the Next button is disabled), and if it happened,
  // clearing here is the same behaviour as before.
  if (wizard.data) wizard.data._wizSaveLock = false;
  // v0.9.1473 (Brad: "back doesn't always take you back — after Lens or an
  // Auto Read it lands on step 1"): identify flows can REBUILD the step
  // list mid-add (manual vs cataloged shapes differ), so index-walking back
  // through skipIf gates could cascade past every step the user actually
  // saw. Back now retraces the RECORDED path (stable step ids) first; the
  // skipIf walk below remains as the fallback.
  try {
    var _hist = (wizard.data && wizard.data._visitedSteps) || null;
    if (_hist && _hist.length) {
      var _curId = _curS && _curS.id;
      while (_hist.length && _hist[_hist.length - 1] === _curId) _hist.pop();
      while (_hist.length) {
        var _pid = _hist[_hist.length - 1];
        var _pidx = -1;
        for (var _hi = 0; _hi < wizard.steps.length; _hi++) { if (wizard.steps[_hi].id === _pid) { _pidx = _hi; break; } }
        if (_pidx >= _floor && _pidx < wizard.step) { wizard.step = _pidx; renderWizardStep(); return true; }
        _hist.pop();   // that step no longer exists in this flow — keep looking back
      }
    }
  } catch (eHB) {}
  const _setFwdSkip = wizard.data._setMode
    ? new Set(['itemCategory', 'itemNumGrouping', 'itemPicker', 'entryMode'])
    : null;

  // Walk backwards to find the previous visible step
  let target = wizard.step - 1;
  while (target >= 0) {
    const st = wizard.steps[target];
    const isSkipped = (st.skipIf && st.skipIf(wizard.data));
    const isSetBlocked = (_setFwdSkip && _setFwdSkip.has(st.id));
    // Mirror the forward render: when "Save & Skip to Review" was used,
    // all photo steps are auto-skipped — Back must skip them too, or it
    // lands on a photo step that immediately re-skips forward (no-op bug).
    const isPhotoSkipped = (wizard.data._skipAllPhotos && st.type === 'drivePhotos');
    if (!isSkipped && !isSetBlocked && !isPhotoSkipped) break;
    target--;
  }
  // Session 159: removed Session-115 itemCategory revive. The era-picker step
  // is gone; if Back can't find an earlier visible step, just refuse — Step 1
  // hides Back anyway via current > 1 check at render time.
  if (target < _floor) return false;
  wizard.step = target;
  renderWizardStep();
  return true;
}

// wizardNextWithYearCheck removed Session 120 (was never called)

function initCondDesc() {
  var _descs = {1:'Heavily worn, broken or missing parts',2:'Very rough, significant damage',3:'Worn, chipping or rust present',4:'Good — visible play wear',5:'Good plus — light wear throughout',6:'Very Good — minor wear only',7:'Very Good plus — light marks, sharp detail',8:'Excellent — near perfect, very light handling',9:'Excellent plus — virtually no flaws',10:'Mint — appears unrun, like new'};
  function _upd() { var v=document.getElementById('wiz-slider'); var d=document.getElementById('wiz-cond-desc'); if(v&&d) d.textContent=_descs[parseInt(v.value)]||''; }
  _upd();
  var sl = document.getElementById('wiz-slider');
  if (sl) sl.addEventListener('input', _upd);
}

// yearMadeReenter removed Session 120

// yearMadeNext removed Session 120

// Phase 1 streamline: skip every remaining drivePhotos step in this flow.
// Sets a flag the renderWizardStep skip-loop checks on each step transition.
async function wizardSkipAllPhotos() {
  if (!wizard || !wizard.data) return;
  // Bug 11 (Session 154): wait for any in-flight photo uploads so photos the
  // user just added persist into the save instead of being dropped by the
  // async race. Brief "Saving photos…" state while we wait.
  var _btn = document.getElementById('wizard-skip-photos-btn');
  var _origHtml = _btn ? _btn.innerHTML : '';
  if ((wizard.data._photoUploadsInFlight || 0) > 0 && typeof _awaitPhotoUploads === 'function') {
    if (_btn) { _btn.disabled = true; _btn.innerHTML = 'Saving photos\u2026'; }
    await _awaitPhotoUploads();
    if (_btn) { _btn.disabled = false; _btn.innerHTML = _origHtml; }
  }
  // Bug 12 (Session 154): in photo-only mode (adding a photo to an EXISTING
  // item), the skip button must write the photo to the existing row and close
  // — NOT advance into the full add flow, which appends a duplicate row.
  if (wizard.data._photoOnly && wizard.data._updatePdKey && typeof savePhotoOnlyUpdate === 'function') {
    await savePhotoOnlyUpdate();
    return;
  }
  if ((wizard.data._photosAdded || 0) > 0 && typeof showToast === 'function') {
    var _n = wizard.data._photosAdded;
    showToast('\u2713 Saved your ' + _n + ' photo' + (_n > 1 ? 's' : ''));
  }
  wizard.data._skipAllPhotos = true;
  wizard.step++;
  renderWizardStep();
}

// Advances wizard without triggering yearMade intercept — called by yearMadeNext
async function wizardAdvance() {
  const _nextBtn = document.getElementById('wizard-next-btn');
  if (_nextBtn && _nextBtn.disabled) return;
  await _wizardNextCore();
}

// v0.9.647 (Brad): FYI toast when the item being added is already in the
// collection. Non-blocking — owning multiple copies is legit; just a heads-up.
// Once per wizard session (flag on wizard.data). Boxes (-BOX rows) excluded.
function _fyiAlreadyOwned(itemNum) {
  // v0.9.1431: the one-shot toast grew into the persistent "You have this
  // item" panel (_wizOwnedMount), which lists every copy with its variation
  // and opens each one's detail page. Kept as a named hook — callers exist —
  // but all it does now is make sure the panel is up to date.
  try { if (typeof _wizOwnedMount === 'function') _wizOwnedMount(); } catch (e) {}
}
if (typeof window !== 'undefined') window._fyiAlreadyOwned = _fyiAlreadyOwned;

async function wizardNext() {
  // Prevent double-save from rapid clicks
  const _nextBtn = document.getElementById('wizard-next-btn');
  if (_nextBtn && _nextBtn.disabled) return;

  const steps = wizard.steps;
  const s = steps[wizard.step];

  // yearMade intercept removed Session 120

  await _wizardNextCore();
}

async function _wizardNextCore() {
  const _nextBtn = document.getElementById('wizard-next-btn');
  if (_nextBtn && _nextBtn.disabled) return;
  const steps = wizard.steps;
  const s = steps[wizard.step];
// Validate required fields
  // v0.9.722 (Brad): manual items MUST have a description — it becomes the
  // item's display name/description everywhere.
  if (s.id === 'manualDesc' && !String(wizard.data.manualDesc || '').trim()) {
    showToast('Please add a short description — it becomes this item\'s name in your lists.', 4000, true); return;
  }
  if (s.type === 'choice' && !wizard.tab) {
    showToast('Please select where to add the item.'); return;
  }
  // v0.9.1240: with more than one copy of this number owned, the app cannot
  // know which one is being sold and must not pick for you. One copy is not a
  // choice, so Next still walks straight past it.
  if (s.type === 'pickSoldItem' && !wizard.data.selectedSoldKey &&
      typeof soldCopyKeys === 'function' &&
      soldCopyKeys((wizard.data.itemNum || '').trim()).length > 1) {
    showToast('You own more than one of these — choose which one you sold.', 4000, true); return;
  }
  if ((s.type === 'choice2' || s.type === 'choice3' || s.type === 'choiceSearch') && !s.optional && !wizard.data[s.id]) {
    showToast('Please make a selection.'); return;
  }
  if (s.type === 'text' && !s.optional && !wizard.data[s.id]?.trim()) {
    showToast('This field is required.'); return;
  }
  if (s.type === 'manualManufacturer' && !(wizard.data.manualManufacturer || '').trim()) {
    showToast('Please select or type a manufacturer.'); return;
  }
  // 2026-11-03: the own-set form's name and maker are required on Next too (its
  // own Continue button checked them; the wizard's Next walked straight past)
  if (s.type === 'ownSetInfo' && !String(wizard.data._ownSetName || '').trim()) { showToast('\u26a0 Please enter a set name'); return; }
  if (s.type === 'ownSetInfo' && !String(wizard.data._ownSetMaker || '').trim()) { showToast('\u26a0 Please select a maker'); return; }
  if (s.type === 'manualItemType' && !(wizard.data.manualItemType || '').trim()) {
    showToast('Please select or type an item type.'); return;
  }
  if (s.type === 'itemNumGrouping' && !(wizard.data.itemNum || '').trim()) {
    showToast('Please enter an item number.'); return;
  }
  // Session 159: require user to confirm which tender came with the engine
  if (s.type === 'conditionDetails' &&
      wizard.data._itemGrouping === 'engine_tender' &&
      !wizard.data._tenderConfirmed) {
    showToast('Please pick which tender came with this engine.'); return;
  }
  if (s.type === 'itemNumGrouping') {
    const _rawInput = (wizard.data.itemNum || '').trim();
    const _inputParts = _rawInput.toLowerCase().split(/\s+/);
    // numspace (2026-12-29, review R2 #1): a number typed in parts is ONE number
    // here too ("10 004 627"), and none of its parts is a description word
    const _nsRun = (typeof _rrSpacedRun === 'function') ? _rrSpacedRun(_inputParts) : null;
    const _numPart = _nsRun ? String(_nsRun.num).toLowerCase() : _inputParts[0];
    const _nsTyped = _nsRun ? _nsRun.parts.join(' ') : _numPart;   // the number as typed
    const _keyParts = (_nsRun ? _inputParts.filter(p => _nsRun.parts.indexOf(p) < 0) : _inputParts.slice(1)).filter(p => p.length > 0);
    // 2026-11-11 (hand-test T-2026-11-01-08; [stated] Brad 06:42 CT "yes"): a
    // Lionel Postwar SET number typed and Next pressed without a tap — the set,
    // never its box row (2503WS was added as a paper box). Not when the number
    // was chosen "as typed", and not when another catalog row has the number.
    const _setTok = (typeof _extractSearchItemNum === 'function') ? String(_extractSearchItemNum(_rawInput) || '').toLowerCase() : _numPart;
    if (wizard.data._typedAsIs !== _setTok && wizard.data._typedAsIs !== _numPart && wizard.data._typedAsIs !== _nsTyped
        && typeof _wizTypedPostwarSet === 'function' && typeof _wizPickSetRow === 'function') {
      const _setG = _wizTypedPostwarSet(_setTok);
      if (_setG) { _wizPickSetRow(_setG.setNum, _setG.era); return; }
    }

    // Check for exact match first. Session 115: prefer the row matching
    // the user's picked itemType (+ roadName) from the suggestion click
    // so wizardNext doesn't clobber the right match with whichever row
    // happens to come first in iteration order (e.g. the Accessory
    // Fish Plate Set for item 773 when the user picked Steam Engine).
    let _exactMatch = null;
    const _rawLC = _rawInput.toLowerCase();
    // 2026-11-01: every row this step can take passes THE one filter test
    // (_wizRowFitsFilters) — no "first row with the number" escape. Nothing
    // inside the filters → no catalog row (the screen said so on step 1).
    const _nf = _wizAddFilters();
    const _nFits = function (i) { return _wizRowFitsFilters(i, _nf); };
    // THE one picker (wizard-suggestions.js _wizResolveAddRow) — the row the
    // add already holds for this number first (the banner's, or a tapped
    // suggestion), then the picked type, then the scorer; always inside the
    // filters — so screen and save can never disagree (v0.9.1462).
    _exactMatch = _wizResolveAddRow(_rawInput, { raw: true });
    // 2026-11-02: the row found under another form of the same number (typed
    // 6-31705, catalog 31705 — or the other way round) gives the add the
    // catalog's form, as the hyphen fallback below always has, so the save and
    // every later lookup align.
    // 2026-11-24 (dashmaker): …except a road-number ending the collector typed
    // (Atlas 6502-2 found as 6502) — rrNumSaveAs keeps "6502-2" (Brad: "should show the -2").
    if (_exactMatch && String(_exactMatch.itemNum || '').toLowerCase() !== _rawLC) wizard.data.itemNum = (typeof rrNumSaveAs === 'function') ? rrNumSaveAs(_exactMatch, _rawInput) : _exactMatch.itemNum;
    // Hyphen-variant fallback (2026-05-18). Some manufacturers store item
    // numbers with a hyphen before the letter suffix (Weaver "1076-L") while
    // Google Lens / casual text drops it ("1076L"). Try both forms before
    // declaring no exact match.
    if (!_exactMatch) {
      const _variants = [];
      const _mNoHyphen = _rawLC.match(/^(\d{2,5})([a-z]+)$/);     // 1076L -> 1076-L
      if (_mNoHyphen) _variants.push(_mNoHyphen[1] + '-' + _mNoHyphen[2]);
      const _mHyphen = _rawLC.match(/^(\d{2,5})-([a-z]+)$/);      // 1076-L -> 1076L
      if (_mHyphen) _variants.push(_mHyphen[1] + _mHyphen[2]);
      for (const _v of _variants) {
        const _hit = state.masterData.find(i => i.itemNum.toLowerCase() === _v && _nFits(i));
        if (_hit) {
          _exactMatch = _hit;
          // Canonicalize wizard.data.itemNum to the master form so the
          // personal-sheet save and subsequent lookups all align.
          wizard.data.itemNum = _hit.itemNum;
          break;
        }
      }
    }

    if (!_exactMatch) {
      // No exact match — look for partial matches (items whose number contains the input)
      const _seen = new Set();
      var _partials = state.masterData.filter(m => {
        if (!m.itemNum.toLowerCase().includes(_numPart)) return false;
        if (!_nFits(m)) return false;   // 2026-11-01: the one filter test, before the dedupe keeps a row
        if (_keyParts.length > 0) {
          const hay = (m.roadName + ' ' + m.description + ' ' + m.varDesc).toLowerCase();
          if (!_keyParts.every(kp => hay.includes(kp))) return false;
        }
        // Deduplicate by itemNum
        if (_seen.has(m.itemNum)) return false;
        _seen.add(m.itemNum);
        return true;
      });
      // ── v0.9.1462 / 2026-11-01: "Select an item" offers only rows that fit
      // the filters on screen — THE one test, and no "if narrowing would leave
      // nothing, the unfiltered list stands" escape any more: a number with
      // nothing inside the filters has no catalog row to offer.
      // (asked inside the scan above, before a number's first row is kept)

      // ── v0.9.2031 (Lars, York: typed RMT 66238, saved as MTH 20-66238): ONE
      // contains-match used to be taken as the answer, silently — a different
      // maker's number stood in for one the catalog lacks. A contains-match is
      // never the typed number; the collector decides. One or many, they go to
      // the picker, whose first row keeps the number as typed. And once the
      // typed row was chosen (_typedAsIs, selectSuggestion), the number stands.
      var _asTyped = !!(wizard.data._typedAsIs && (wizard.data._typedAsIs === _numPart || wizard.data._typedAsIs === _nsTyped));
      if (_asTyped) {
        wizard.data._partialMatches = [];
        wizard.matchedItem = null;
      } else if (_partials.length >= 1) {
        // Contains-matches only — store them for the itemPicker step
        wizard.data._partialMatches = _partials;
        wizard.data._partialQuery = _rawInput;
        wizard.data._partialNum = _nsTyped;   // numspace: the picker's "use it as typed" keeps the spaces
        wizard.matchedItem = null;   // 2026-11-01: the picker decides; no stale row rides on
      } else {
        // 2026-11-23 (foundas; customer Bob, MTH + Flatcar + 30-72264 = an MTH
        // Gondola): ONE filter is all that hides the number — the add stays
        // here and says where it is ("Show it"), instead of slipping into a
        // hand entry. "Add manually" is still one tap away on the same box.
        if (typeof _wizFoundAsStop === 'function' && _wizFoundAsStop(_setTok || _numPart)) return;
        // No matches at all — allow adding as custom item
        wizard.data._partialMatches = [];
        // 2026-11-01: nothing inside the filters — the add holds NO catalog
        // row (step 2: no card, no link), never a row left from earlier.
        wizard.matchedItem = null;
      }
    } else {
      // Exact match found
      wizard.data._partialMatches = [];
      wizard.data.itemNum = (typeof rrNumSaveAs === 'function') ? rrNumSaveAs(_exactMatch, _rawInput) : _exactMatch.itemNum;   // dashmaker: a typed road-number ending stays
      wizard.matchedItem = _exactMatch;
    }

    // If grouping buttons are visible, require a selection before advancing
    const _grpEl = document.getElementById('wiz-grouping-btns');
    const _hasButtons = _grpEl && _grpEl.style.display !== 'none' && _grpEl.innerHTML.indexOf('button') >= 0;
    if (_hasButtons && !wizard.data._itemGrouping) {
      showToast('Please select how you are entering this item.'); return;
    }
    // If no buttons shown, default to single
    if (!wizard.data._itemGrouping) wizard.data._itemGrouping = 'single';
    _fyiAlreadyOwned(wizard.data.itemNum);   // v0.9.647
  }
  // conditionDetails: commit slider defaults if user never moved them
  if (s.type === 'conditionDetails') {
    if (!wizard.data.condition) wizard.data.condition = 7;
    const g = wizard.data._itemGrouping || 'single';
    if (g === 'engine_tender') {
      if (!wizard.data.tenderCondition) wizard.data.tenderCondition = 7;
    }
    if (['aa','ab','aba'].includes(g)) {
      if (!wizard.data.unit2Condition) wizard.data.unit2Condition = 7;
    }
    if (g === 'aba') {
      if (!wizard.data.unit3Condition) wizard.data.unit3Condition = 7;
    }
    // v0.9.1920 (Brad, booth camera list #9): the BOX sliders and the
    // instruction-sheet slider show 7 too, but only moving one wrote it — so a
    // box left at the shown 7 saved with no condition at all. Same commit as the
    // item sliders above, for every piece the add covers (getItemSubjects, the
    // one list of pieces). A box answered "No" after its slider was moved keeps
    // no stray condition.
    (typeof getItemSubjects === 'function' ? getItemSubjects(wizard.data) : [{ prefix: '' }]).forEach(function (sub) {
      var p = sub.prefix, hk = p ? p + 'HasBox' : 'hasBox', ck = p ? p + 'BoxCond' : 'boxCond';
      if (wizard.data[hk] === 'Yes' && !wizard.data[ck]) wizard.data[ck] = 7;
      else if (wizard.data[hk] === 'No' && wizard.data[ck]) delete wizard.data[ck];
    });
    if (wizard.data.hasIS === 'Yes' && !wizard.data.is_condition) wizard.data.is_condition = 7;
    else if (wizard.data.hasIS === 'No' && wizard.data.is_condition) delete wizard.data.is_condition;
    // For simplified types (Catalog/Paper/IS/Science/Construction) est worth is embedded and required
    const _valMaster = _wizAddRow();   // 2026-11-01: the add's one row — no second lookup
    const _valType = (_valMaster && _valMaster.itemType) ? _valMaster.itemType : '';
    // 2026-12-01 (isyesno): an Instruction Sheet's worth is optional (blank = no value), as on its own steps
    const _valIsEmbedded = ['Science Set','Construction Set','Catalog'].includes(_valType)
      || _valType.toLowerCase().includes('paper') || _valType.toLowerCase().includes('catalog');
    // 2026-12-10 (worthoptional): every worth check asks rrWorthRequired() (config.js) — off = blank is fine
    if (_valIsEmbedded && rrWorthRequired() && !(wizard.data.userEstWorth || '').trim()) {
      showToast('Please enter an estimated worth.'); return;
    }
  }
  // purchaseValue: est worth is required (unless Preferences says not to ask — rrWorthRequired, config.js)
  if (s.type === 'purchaseValue' && rrWorthRequired()) {
    var _pvWorth = String(wizard.data.userEstWorth || '').trim();
    if (!_pvWorth || parseFloat(_pvWorth) <= 0) {
      // Bugfix 2026-04-14: was silently blocking — now highlight the field red + show inline message
      showToast('Please enter an estimated worth greater than 0.', 4000, true);
      var _pvInput = document.getElementById('pv-worth');
      if (_pvInput) {
        var _pvBox = _pvInput.closest('div');
        if (_pvBox) {
          _pvBox.style.border = '2px solid var(--accent)';
          _pvBox.style.boxShadow = '0 0 0 3px rgba(224,64,40,0.2)';
          _pvInput.focus();
          setTimeout(function() {
            _pvBox.style.border = ''; _pvBox.style.boxShadow = '';
          }, 3000);
        }
      }
      return;
    }
  }
  // boxCondDetails: commit slider defaults if user never moved them
  if (s.type === 'boxCondDetails') {
    if (!wizard.data.boxCond) wizard.data.boxCond = 7;
    var _bcg = wizard.data._itemGrouping || 'single';
    if (_bcg === 'engine_tender' && !wizard.data.tenderBoxCond) wizard.data.tenderBoxCond = 7;
    if ((_bcg === 'aa' || _bcg === 'ab') && !wizard.data.unit2BoxCond) wizard.data.unit2BoxCond = 7;
    if (_bcg === 'aba') { if (!wizard.data.unit2BoxCond) wizard.data.unit2BoxCond = 7; if (!wizard.data.unit3BoxCond) wizard.data.unit3BoxCond = 7; }
  }
  // boxVariationPicker: require a selection
  if (s.type === 'boxVariationPicker') {
    if (!wizard.data.boxVariation && wizard.data.boxVariation !== '') {
      showToast('Please select a box type.'); return;
    }
  }
  // boxPurchaseValue: all optional
  if (s.type === 'boxPurchaseValue') { /* all optional */ }
  // paperExtras: est worth required (unless Preferences says not to ask)
  if (s.type === 'paperExtras' && rrWorthRequired()) {
    if (!(wizard.data.eph_estValue || '').trim()) {
      showToast('Please enter an estimated worth.'); return;
    }
  }
  // drivePhotos with moneyField: est worth required — unless the field says it is optional
  // (2026-12-01 isyesno: the instruction-sheet steps; blank = no value)
  if (s.type === 'drivePhotos' && s.moneyField && !s.moneyField.optional && rrWorthRequired()) {
    if (!(wizard.data[s.moneyField.key] || '').trim()) {
      showToast('Please enter an estimated worth.'); return;
    }
  }
  // manualPurchaseValue: est worth required (unless Preferences says not to ask)
  if (s.type === 'manualPurchaseValue' && rrWorthRequired()) {
    if (!(wizard.data.userEstWorth || '').trim()) {
      showToast('Please enter an estimated worth.'); return;
    }
  }
  // 2026-12-10 (worthoptional): a money step marked `worth: true` (wizard-steps.js) is a worth — Preferences can make it optional
  if (s.type === 'money' && !s.optional && !(s.worth && !rrWorthRequired()) && !wizard.data[s.id]) {
    showToast('Please enter a value.'); return;
  }
  if ((s.type === 'choice2' || s.type === 'choice3') && !wizard.data[s.id]) {
    showToast('Please make a selection.'); return;
  }

  // Photo-only mode: after completing a drivePhotos step, save the link and close
  if (wizard.data._photoOnly && s.type === 'drivePhotos') {
    await savePhotoOnlyUpdate();
    return;
  }

  // Set entry mode — store choice and launch first item
  if (s.id === 'set_entryMode') {
    // setEntryMode type handles its own save/advance via button handlers
    // This path is reached if entryMode=full was set and Next was clicked
    wizard.data._setEntryMode = wizard.data._setEntryMode || 'full';
    wizardAdvance();
    return;
  }

  // set_photos — after photos step, if came from QE Photo button, save and close
  if (s.id === 'set_photos' && wizard.data._setPhotoThenSave) {
    if (_nextBtn) { _nextBtn.disabled = true; _nextBtn.textContent = 'Saving\u2026'; }
    try {
      // Convert drivePhotos data to file objects for upload
      const photoData = wizard.data.set_photos || {};
      const photoFiles = {};
      Object.keys(photoData).forEach(k => {
        if (photoData[k] && photoData[k].file) photoFiles[k] = photoData[k].file;
      });
      const cond = wizard.data._setCondition || 7;
      const worth = wizard.data._setWorth || '';
      await _quickEntrySaveSet(cond, worth, photoFiles);
    } catch(e) {
      if (_nextBtn) { _nextBtn.disabled = false; _nextBtn.textContent = 'Next \u2192'; }
      try { if (typeof rrSyncLog === 'function') rrSyncLog('saveFAILED', String((e && e.message) || e).slice(0, 80)); } catch (eL) {}
      showToast(rrSaveError(e, 'your change'), 5000);
    }
    return;
  }

  // set_walkItems — launch per-item wizard for Full Entry
  if (s.id === 'set_walkItems') {
    launchSetItemWizard();
    return;
  }

  // Set confirm
  if (s.id === 'set_confirm') {
    if (_nextBtn) { _nextBtn.disabled = true; _nextBtn.textContent = 'Saving…'; }
    try { await saveSet(); } catch(e) { showToast(rrSaveError(e, 'your change'), 5000, true); }
    if (_nextBtn) { _nextBtn.disabled = false; _nextBtn.textContent = 'Save →'; }
    return;
  }

  // Instruction Sheet confirm
  if (s.id === 'is_confirm') {
    if (_nextBtn) { _nextBtn.disabled = true; _nextBtn.textContent = 'Saving…'; }
    try { await saveInstructionSheet(); } catch(e) { showToast(rrSaveError(e, 'your change'), 5000, true); }
    if (_nextBtn) { _nextBtn.disabled = false; _nextBtn.textContent = 'Save →'; }
    return;
  }



  // Ephemera confirm — must be checked BEFORE generic confirm
  const _ephTabIds = ['paper','mockups','other',...(state.userDefinedTabs||[]).map(t=>t.id)];
  if (s.id === 'eph_confirm' || (s.type === 'confirm' && _ephTabIds.includes(wizard.tab))) {
    // If paper type is Instruction Sheet, route to IS save instead
    if (wizard.data.eph_paperType === 'Instruction Sheet') {
      if (_nextBtn) { _nextBtn.disabled = true; _nextBtn.textContent = 'Saving…'; }
      try { await saveInstructionSheet(); } catch(e) { showToast(rrSaveError(e, 'your change'), 5000, true); }
      if (_nextBtn) { _nextBtn.disabled = false; _nextBtn.textContent = 'Save →'; }
      return;
    }
    // If paper type is Catalog, route to Catalogs tab save
    if (wizard.data.eph_paperType === 'Catalog') {
      if (_nextBtn) { _nextBtn.disabled = true; _nextBtn.textContent = 'Saving…'; }
      try { await _saveCatalogFromPaper(); } catch(e) { showToast(rrSaveError(e, 'your change'), 5000, true); }
      if (_nextBtn) { _nextBtn.disabled = false; _nextBtn.textContent = 'Save →'; }
      return;
    }
    if (_nextBtn) { _nextBtn.disabled = true; _nextBtn.textContent = 'Saving…'; }
    try { await saveEphemeraItem(); } catch(e) { showToast(rrSaveError(e, 'your change'), 5000, true); }
    if (_nextBtn) { _nextBtn.disabled = false; _nextBtn.textContent = 'Save →'; }
    return;
  }

  // Manual entry confirm — separate save path, no catalog matching
  if (s.type === 'confirm' && wizard.data._manualEntry) {
    if (_nextBtn) { _nextBtn.disabled = true; _nextBtn.textContent = 'Saving…'; }
    // 2026-12-21 (wanthand): a hand-typed Want item goes to the Want list
    try { if (wizard.tab === 'want') await _saveWantOwnItem(); else await _saveManualEntry(); } catch(e) { showToast(rrSaveError(e, 'your change'), 5000, true); }
    if (_nextBtn) { _nextBtn.disabled = false; _nextBtn.textContent = 'Save →'; }
    return;
  }

  // Generic confirm — train/collection/sold/want items
  if (s.type === 'confirm') {
    // Check if this is a Science Set or Construction Set — save to dedicated tab
    const _scMaster = wizard.matchedItem || {};
    const _scType = _scMaster.itemType || '';
    const _scTab = _scMaster._tab || '';
    if (_scType === 'Science Set' || _scTab === SHEET_TABS.science) {
      if (_nextBtn) { _nextBtn.disabled = true; _nextBtn.textContent = 'Saving…'; }
      try { await _saveScienceConstructionItem('Science Sets', 'scienceData'); } catch(e) { showToast(rrSaveError(e, 'your change'), 5000, true); }
      if (_nextBtn) { _nextBtn.disabled = false; _nextBtn.textContent = 'Save →'; }
      return;
    }
    if (_scType === 'Construction Set' || _scTab === SHEET_TABS.construction) {
      if (_nextBtn) { _nextBtn.disabled = true; _nextBtn.textContent = 'Saving…'; }
      try { await _saveScienceConstructionItem('Construction Sets', 'constructionData'); } catch(e) { showToast(rrSaveError(e, 'your change'), 5000, true); }
      if (_nextBtn) { _nextBtn.disabled = false; _nextBtn.textContent = 'Save →'; }
      return;
    }
    if (_nextBtn) { _nextBtn.disabled = true; _nextBtn.textContent = 'Saving…'; }
    try { await saveWizardItem(); } catch(e) { showToast(rrSaveError(e, 'your change'), 5000, true); }
    if (_nextBtn) { _nextBtn.disabled = false; _nextBtn.textContent = 'Save →'; }
    return;
  }

  // Commit slider default if user never moved it
  if (s.type === 'slider' && (wizard.data[s.id] === undefined || wizard.data[s.id] === null)) {
    wizard.data[s.id] = 7;
  }

  // Advance
  wizard.step++;

  // Skip steps based on skipIf
  while (wizard.step < steps.length - 1 && steps[wizard.step].skipIf && steps[wizard.step].skipIf(wizard.data)) {
    wizard.step++;
  }

  // Brad request (Session 161+): if we're on the For Sale tab and the next
  // step is pickForSaleItem, auto-trigger the reroute to the full collection
  // flow. The user wants the same screens as a normal Add to Collection plus
  // a Sale Price step at the end — never the short For Sale flow.
  if (wizard.tab === 'forsale' && wizard.steps[wizard.step]
      && wizard.steps[wizard.step].id === 'pickForSaleItem'
      && typeof wizardPickForSaleItem === 'function') {
    wizardPickForSaleItem('__new__');
    return;
  }

  // 2026-11-11 (backtruth): no history step per wizard step any more. The
  // window has ONE step (back-stack.js 'wizard', pushed when it opens); the
  // device Back steps the window back through _wizardBackHandler, which takes
  // that same step back each time (re-arm). The per-step steps that used to
  // be added here were never rewound when the window closed — they stayed
  // behind as dead steps under the page.

  renderWizardStep();
}

// ── Save functions (moved to wizard-save.js — Session 110, Round 1 Chunk 9 / final) ──

// ── quickEntryAdd (moved to wizard-quickentry.js — Session 110, Round 1 Chunk 7) ──

// ── Multi-unit Quick Entry UI helpers (moved to wizard-quickentry.js — Session 110, Round 1 Chunk 7) ──

// ══════════════════════════════════════════════════════════════
// appConfirm — in-app replacement for native confirm().
// Returns a Promise<boolean>. Unlike window.confirm() (which is a
// blocking OS-level modal that hung Claude in Chrome + sometimes
// gets stuck on mobile), this is a non-blocking overlay that
// styles with the app theme.
//
// Usage: if (await appConfirm('Are you sure?')) { ... }
// ══════════════════════════════════════════════════════════════
// ── appConfirm + showToast (moved to wizard-utils.js — Session 110, Round 1 Chunk 3) ──


// ── Ident
// ══════════════════════════════════════════════════════════════
// v0.9.907 (Brad, item [1a]): variation-step photo preview.
// Shows the photo you're adding — from a barcode/Identify capture
// (a File in hand) or from the Photo Inbox (a Drive file id handed
// over by _pinAddNow) — at the top of the variation step, or to the
// right of the list on a wide desktop. Tap to zoom full-screen.
// ══════════════════════════════════════════════════════════════
// ══ v0.9.1372 — "there is no green variation listed" ══════════════════════
// Brad typed 3376 holding a GREEN giraffe car. The catalogue has a 3376, so
// the lookup succeeded and showed him its two variations — both blue. The
// green one is real, complete and correct in the master, catalogued as
// 3376-160, and nothing on the screen said so. Had he picked either card to
// get past it, he would have recorded a blue car and nothing would ever have
// flagged it. A quiet wrong answer, which is the worst kind.
//
// One line, under the variation cards, naming the relatives and what tells
// them apart — built from the master's own words (rrKinBlurb), never from
// anything hand-written that could drift.
//
// It OFFERS. It does not choose: tapping is the user's decision, and the
// finder deliberately cannot pick for them.
//
// 364 numbers in Postwar alone have relatives hiding behind them, so this has
// to be quiet — small, dim, capped at two named plus a count.
function _wizKinNoteHtml(num) {
  try {
    if (!num || typeof rrDashedKin !== 'function') return '';
    var kin = rrDashedKin(num);
    if (!kin.length) return '';
    // v0.9.1372 — with only two slots, WHICH two matters. Sorted plainly,
    // 3376-118 (a parts packet) came first and pushed 3376-160 — the green car
    // Brad was actually holding — into second place; with three relatives it
    // would have been hidden entirely. A row that is another ITEM ranks above
    // a packet, box or paperwork, because those are not what someone staring
    // at a variation list is trying to identify.
    // Rank on the row's own itemType, not on its description text: once the
    // blurb fell back to "For the Giraffe Cars" the word "Packet" was no
    // longer in it, and a rank read off prose would have silently stopped
    // working. The type is the fact; the prose is a rendering of it.
    var _side = { packet: 1, box: 1, 'instruction sheet': 1, paper: 1, 'paper item': 1, catalog: 1 };
    var _rank = function (k) {
      var row = (typeof rrKinRow === 'function') ? rrKinRow(k) : null;
      return (row && _side[String(row.itemType || '').trim().toLowerCase()]) ? 1 : 0;
    };
    kin = kin.slice().sort(function (a, b) { return _rank(a) - _rank(b); });
    var shown = kin.slice(0, 2).map(function (k) {
      var blurb = (typeof rrKinBlurb === 'function') ? rrKinBlurb(k, 80) : '';
      return '<div class="wiz-kin-row">'
           + '<button type="button" class="wiz-kin-btn" onclick="wizSwitchToKin(\'' + String(k).replace(/'/g, "\\'") + '\')">'
           + '<span class="wiz-kin-num">' + k + '</span>'
           + (blurb ? '<span class="wiz-kin-desc">' + blurb + '</span>' : '')
           + '</button>' + _wizKinRefLink(k) + '</div>';
    }).join('');
    var more = kin.length > 2 ? '<div class="wiz-kin-more">and ' + (kin.length - 2) + ' more under this number</div>' : '';
    return '<div class="wiz-kin-note" id="wiz-kin-note">'
         + '<div class="wiz-kin-head">Also catalogued separately — tap if one of these is yours</div>'
         + shown + more + '</div>';
  } catch (e) { return ''; }
}
if (typeof window !== 'undefined') window._wizKinNoteHtml = _wizKinNoteHtml;

// v0.9.1923 (Brad, 3309 → 3309-50: "it doesn't have the cott link here for me
// to see"): a relative is offered so he can CHECK it — and the check is the
// reference page. Each relative row gets the same link the variation cards
// carry: the row's own refLink, deep-linked by cottAnchorUrl, labelled by
// resolveRefLabel (the one site table). A sibling of the button, never inside
// it (a link inside a button is not a link), and only when the row has one.
function _wizKinRefLink(k) {
  try {
    // The row through findMaster with the add's own era hint — never a
    // number-only first find (Lionel, Flyer, MTH, Atlas and Marx reuse numbers).
    var row = null;
    try { if (typeof findMaster === 'function') row = findMaster(String(k), '', (typeof _wizMasterPrefer === 'function') ? _wizMasterPrefer() : null); } catch (eF) {}
    if (!row && typeof rrKinRow === 'function') row = rrKinRow(k);
    if (!row || !row.refLink) return '';
    var url = (typeof window.cottAnchorUrl === 'function')
      ? window.cottAnchorUrl(row.refLink, row.itemNum || k, window.cottRowWords ? window.cottRowWords(row) : '', row.variation || '')
      : row.refLink;
    var label = (typeof window.resolveRefLabel === 'function') ? window.resolveRefLabel(row.refLink) : 'View \u2197';
    var esc = function (v) { return String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    return '<a class="wiz-kin-ref" href="' + esc(url) + '" target="_blank" rel="noopener" onmousedown="event.preventDefault()">' + esc(label) + '</a>';
  } catch (e) { return ''; }
}
if (typeof window !== 'undefined') window._wizKinRefLink = _wizKinRefLink;

// Switching to a relative keeps everything already entered — the photo above
// all — and re-derives the catalogue side for the new number. It clears the
// variation on purpose: a variation number means nothing across two different
// catalogue numbers, and carrying "Var 2" over would silently mislabel the
// item. That is the whole bug this feature exists to prevent.
function wizSwitchToKin(num) {
  try {
    if (!num || typeof wizard === 'undefined' || !wizard || !wizard.data) return;
    wizard.data.itemNum = String(num);
    wizard.data.variation = '';
    wizard.matchedItem = null;
    // These carried the OLD number's identity; leaving them would let the
    // resolver prefer a row that no longer applies.
    delete wizard.data._suggestedItemType;
    delete wizard.data._suggestedRoadName;
    delete wizard.data._partialMatches;
    var inp = document.getElementById('wiz-input');
    if (inp) inp.value = String(num);
    if (typeof lookupItem === 'function') lookupItem(String(num));
    if (typeof renderWizardStep === 'function') renderWizardStep();
    if (typeof showToast === 'function') showToast('Now adding ' + num + ' — pick the variation you have', 3500);
  } catch (e) { console.warn('[kin switch]', e); }
}
if (typeof window !== 'undefined') window.wizSwitchToKin = wizSwitchToKin;

// ── v0.9.1369 — the viewer Brad actually asked for ────────────────────────
// Brad: "a large view of that picture that i can zoom in and move around to
// help me id things."
//
// What was here before called itself a zoom and was not one: a plain <img>
// stretched to the screen, click anywhere to close. Worse, it re-used the
// thumbnail already on screen as its source — and loadDriveThumb serves a
// 400-PIXEL image (`=s400`). Blowing that up to full screen is mush, which is
// exactly the opposite of what you need when you are trying to read a number
// stamped on a frame. The new viewer fetches the FULL-RESOLUTION original.
//
// ONE viewer, not two. Every caller — the header thumbnail and the variation
// step's side preview — comes through here. This project has been bitten six
// times by one fact answered in two places; a second photo viewer would have
// been the seventh.
//
// Accepts either form:
//   _wizVarZoom('blob:…')                      — a single source (legacy calls)
//   _wizVarZoom({ ids:[driveId,…], index:0, src:'' })  — flip through a group
window._wizVarZoom = function (arg) {
  var ids = [], start = 0, directSrc = '';
  if (typeof arg === 'string') { directSrc = arg; }
  else if (arg && typeof arg === 'object') {
    ids = (arg.ids || []).filter(Boolean);
    start = Math.max(0, Math.min(ids.length - 1, arg.index || 0));
    directSrc = arg.src || '';
  }
  if (!ids.length && !directSrc) return;

  var ov = document.createElement('div');
  ov.className = 'rrpv-back';
  var many = ids.length > 1;
  ov.innerHTML =
    '<div class="rrpv-bar">' +
      (many ? '<button type="button" class="rrpv-btn" id="rrpv-prev" aria-label="Previous photo">&larr;</button>' : '') +
      (many ? '<button type="button" class="rrpv-btn" id="rrpv-next" aria-label="Next photo">&rarr;</button>' : '') +
      '<span class="rrpv-label" id="rrpv-count"></span>' +
      '<span class="rrpv-spacer"></span>' +
      '<button type="button" class="rrpv-btn" id="rrpv-out" aria-label="Zoom out">&minus;</button>' +
      '<button type="button" class="rrpv-btn" id="rrpv-in" aria-label="Zoom in">+</button>' +
      '<button type="button" class="rrpv-btn" id="rrpv-fit">Fit</button>' +
      '<button type="button" class="rrpv-btn" id="rrpv-close" aria-label="Close">&times;</button>' +
    '</div>' +
    '<div class="rrpv-stage" id="rrpv-stage"><img class="rrpv-img" id="rrpv-img" alt="Item photo"></div>';

  var stage = ov.querySelector('#rrpv-stage');
  var img   = ov.querySelector('#rrpv-img');
  var idx   = start;
  // scale/tx/ty are the whole of the zoom state. scale 1 == fitted to the
  // stage (the CSS max-width/max-height do the fitting), so "Fit" is just
  // scale 1 with no offset — no measuring required.
  var scale = 1, tx = 0, ty = 0;
  var MIN = 1, MAX = 8;

  function apply() {
    // Keep the picture from being dragged off into nothing: the further you
    // zoom, the more slack there is, and at scale 1 there is none.
    var w = img.clientWidth || 1, h = img.clientHeight || 1;
    var slackX = Math.max(0, (w * scale - w) / 2), slackY = Math.max(0, (h * scale - h) / 2);
    tx = Math.max(-slackX, Math.min(slackX, tx));
    ty = Math.max(-slackY, Math.min(slackY, ty));
    img.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')';
    var o = ov.querySelector('#rrpv-out'), i2 = ov.querySelector('#rrpv-in');
    if (o) o.disabled = scale <= MIN + 0.001;
    if (i2) i2.disabled = scale >= MAX - 0.001;
  }
  function setScale(next, ax, ay) {
    next = Math.max(MIN, Math.min(MAX, next));
    if (next === scale) return;
    // Zoom about a point: hold whatever is under the cursor still.
    if (typeof ax === 'number') {
      var r = img.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var k = next / scale;
      tx = ax - cx - (ax - cx - tx) * k;
      ty = ay - cy - (ay - cy - ty) * k;
    }
    scale = next;
    if (scale === MIN) { tx = 0; ty = 0; }
    apply();
  }
  function fit() { scale = 1; tx = 0; ty = 0; apply(); }

  // ── loading ──
  // A drive id gets the fast 400px thumbnail first so something appears at
  // once, then the full original swapped in underneath the moment it lands.
  // _loadDriveThumbFull writes an error message into the container it is
  // given, so it gets a DETACHED div — an upload hiccup must not blank the
  // viewer's own markup.
  function show(i) {
    idx = i;
    fit();
    var c = ov.querySelector('#rrpv-count');
    if (c) c.textContent = ids.length ? (idx + 1) + ' of ' + ids.length : '';
    var p = ov.querySelector('#rrpv-prev'), n = ov.querySelector('#rrpv-next');
    if (p) p.disabled = idx <= 0;
    if (n) n.disabled = idx >= ids.length - 1;
    if (!ids.length) { img.src = directSrc; return; }
    var fid = ids[idx];
    img.removeAttribute('src');
    try {
      if (typeof loadDriveThumb === 'function') loadDriveThumb(fid, img, document.createElement('div'), null, 'hi');
    } catch (e) {}
    try {
      if (typeof _loadDriveThumbFull === 'function') {
        var probe = document.createElement('img');
        probe.onload = function () { if (idx === i) img.src = probe.src; };
        _loadDriveThumbFull(fid, probe, document.createElement('div'));
      }
    } catch (e) {}
  }

  // ── input ──
  stage.addEventListener('wheel', function (e) {
    e.preventDefault();
    // Zoom by HOW FAR you scrolled, not once per event. A mouse wheel sends one
    // event per notch, but a trackpad flick sends dozens — so a flat 1.18 every
    // time stacked up and rocketed straight to the 8x ceiling. Normalise the
    // delta to pixels (deltaMode 1 is lines, 2 is pages), cap what a single
    // event may contribute, then turn it into a smooth multiplier. One mouse
    // notch is about 100px, which still lands at the familiar ~1.18.
    var d = e.deltaY;
    if (e.deltaMode === 1) d *= 16;
    else if (e.deltaMode === 2) d *= 400;
    d = Math.max(-120, Math.min(120, d));
    setScale(scale * Math.exp(-d * 0.0017), e.clientX, e.clientY);
  }, { passive: false });

  var dragging = false, lastX = 0, lastY = 0, pointers = {}, pinchStart = 0, pinchScale = 1;
  // A click fires on the nearest COMMON ANCESTOR of where you pressed and where
  // you released. Pan the picture and let go over the letterboxing — which is
  // most of the window once you are zoomed in — and the click reports the STAGE
  // even though the gesture began on the picture. The backdrop-closes rule read
  // that as "he clicked the background" and shut the viewer mid-drag. Fix: the
  // background only closes when the press STARTED there and barely moved.
  // v0.9.1791: downOnBackdrop / downX / downY / movedPx / CLICK_SLOP all
  // existed ONLY to decide whether a background click was really a click. The
  // background closes nothing now, so every one of them is dead and gone —
  // kept "just in case" is how a helper gets called by mistake later.
  stage.addEventListener('pointerdown', function (e) {
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ks = Object.keys(pointers);
    if (ks.length === 1) {
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      stage.classList.add('rrpv-grabbing');
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    } else if (ks.length === 2) {
      dragging = false;
      stage.classList.remove('rrpv-grabbing');
      var a = pointers[ks[0]], b = pointers[ks[1]];
      pinchStart = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      pinchScale = scale;
    }
  });
  stage.addEventListener('pointermove', function (e) {
    if (!pointers[e.pointerId]) return;
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ks = Object.keys(pointers);
    if (ks.length >= 2) {
      var a = pointers[ks[0]], b = pointers[ks[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      setScale(pinchScale * (d / pinchStart), (a.x + b.x) / 2, (a.y + b.y) / 2);
      return;
    }
    if (!dragging) return;
    tx += e.clientX - lastX; ty += e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    apply();
  });
  function endPointer(e) {
    delete pointers[e.pointerId];
    if (!Object.keys(pointers).length) { dragging = false; stage.classList.remove('rrpv-grabbing'); }
  }
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);
  stage.addEventListener('dblclick', function (e) { setScale(scale > 1.05 ? 1 : 3, e.clientX, e.clientY); });

  ov.querySelector('#rrpv-in').onclick   = function () { setScale(scale * 1.4); };
  ov.querySelector('#rrpv-out').onclick  = function () { setScale(scale / 1.4); };
  ov.querySelector('#rrpv-fit').onclick  = fit;
  if (many) {
    ov.querySelector('#rrpv-prev').onclick = function () { if (idx > 0) show(idx - 1); };
    ov.querySelector('#rrpv-next').onclick = function () { if (idx < ids.length - 1) show(idx + 1); };
  }

  var onKey = function (e) {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft' && idx > 0) show(idx - 1);
    else if (e.key === 'ArrowRight' && idx < ids.length - 1) show(idx + 1);
    else if (e.key === '+' || e.key === '=') setScale(scale * 1.4);
    else if (e.key === '-') setScale(scale / 1.4);
    else if (e.key === '0') fit();
  };
  function close() {
    document.removeEventListener('keydown', onKey);
    try { ov.remove(); } catch (e) {}
    if (window.BackStack) window.BackStack.pop('_wiz-var-zoom');
  }
  ov.querySelector('#rrpv-close').onclick = close;
  // v0.9.1791: the stage background no longer closes the viewer at all.
  // [stated] Brad: "never close if you pick outside." ✕ and the device Back
  // button (pushed below as _wiz-var-zoom) are the ways out.
  //
  // What stood here was careful and is worth recording rather than just
  // deleting: e.target alone cannot tell a click on the background from a DRAG
  // that began on the picture and ended off it, so it required all three —
  // released on the background, pressed on the background, and moved less than
  // CLICK_SLOP. That care existed only because the background closed at all.
  // It does not now, so the test and all five variables are gone.
  document.addEventListener('keydown', onKey);

  document.body.appendChild(ov);
  show(idx);
  if (window.BackStack) window.BackStack.push('_wiz-var-zoom', function () {
    document.removeEventListener('keydown', onKey);
    try { ov.remove(); } catch (e) {}
  });
};

// ── v0.9.1942 — the held Photo ID shot belongs to ONE add ────────────────
// closeIdentify (wizard-photos.js) stashes the Photo ID / Lens picture in
// window._idLastPhotoFile so the add that asked for it can attach it — and the
// header thumbnail and the variation side view fall back to it until it is
// handed over. Nothing cleared it when an add was CANCELLED, so the next add
// showed a picture nobody had picked. Cleared when an add opens and when it
// closes; within one add the hand-over works exactly as before.
// tests/held_photo_tests.js.
function _rrClearHeldIdPhoto() {
  try { window._idLastPhotoFile = null; } catch (e) {}
}
window._rrClearHeldIdPhoto = _rrClearHeldIdPhoto;

// ── v0.9.1369 — ONE answer to "which photos is this entry carrying?" ──────
// Every caller asks here. The wizard can hold a photo three ways: a File just
// captured by Identify/barcode, one Drive id from the inbox, or the whole
// ordered list of a group's Drive ids. Answering that in two places is how
// this project has produced six near-identical bugs; it is answered here.
window._wizPhotoSet = function () {
  var out = { file: null, ids: [], index: 0 };
  if (typeof wizard === 'undefined' || !wizard || !wizard.data) return out;
  var d = wizard.data;
  out.file = d._idItemPhotoFile || window._idLastPhotoFile || d._biBoxPhotoFile || null;
  var list = Array.isArray(d._addPhotoDriveIds) ? d._addPhotoDriveIds.filter(Boolean) : [];
  var hero = d._addPhotoDriveId || '';
  if (!list.length && hero) list = [hero];
  out.ids = list;
  // The hero is the photo this entry is ABOUT — for a set member it is that
  // member's own shot, which need not be first in the group. Open on it.
  if (hero) { var at = list.indexOf(hero); if (at > -1) out.index = at; }
  return out;
};

// Draws (or hides) the header thumbnail. Called on every step render, so it
// picks up a photo that only arrives partway through the flow.
window._wizHeroPhotoSync = function () {
  var btn = document.getElementById('wiz-hero-photo');
  if (!btn) return;
  var set = window._wizPhotoSet();
  if (!set.file && !set.ids.length) { btn.style.display = 'none'; btn.innerHTML = ''; return; }
  // Re-rendering the same photo every step would restart the Drive fetch on
  // each one; the signature check makes the redraw a no-op when nothing moved.
  var sig = (set.file ? 'f' + (set.file.name || '') + set.file.size : '') + '|' + set.ids.join(',') + '|' + set.index;
  if (btn.getAttribute('data-sig') === sig) {
    btn.style.display = '';
    // v0.9.1568 (Brad's blank blue box): the signature made a redraw a no-op —
    // including when the LAST draw's image never actually arrived (one slow
    // token or network blip at the first step), so a single failed load stayed
    // blank for the whole wizard. Same photos + an img that really loaded =
    // still a no-op; same photos + an empty img = fall through and try again.
    var _im0 = btn.querySelector('img');
    if (_im0 && (_im0.naturalWidth > 0 || (_im0.complete && _im0.src && _im0.src.indexOf('blob:') === 0))) return;
  }
  btn.setAttribute('data-sig', sig);
  btn.style.display = '';
  btn.innerHTML = '<img alt="">' +
    (set.ids.length > 1 ? '<span class="wiz-hero-count">' + set.ids.length + '</span>' : '');
  var im = btn.querySelector('img');
  var objUrl = '';
  if (set.file) {
    try { objUrl = URL.createObjectURL(set.file); im.src = objUrl; } catch (e) {}
  } else if (set.ids.length && typeof loadDriveThumb === 'function') {
    try { loadDriveThumb(set.ids[set.index], im, document.createElement('div'), null, 'hi'); } catch (e) {}
  }
  btn.onclick = function () {
    if (set.ids.length) window._wizVarZoom({ ids: set.ids, index: set.index });
    // 2026-11-29 (phonepicedit): on a phone, the picture added first opens its
    // card (Change / Crop / Remove; a tap on the picture there shows it big)
    // (Photo ID never replaces a picture added first, and _wizPhotoSet shows that file first)
    else if (typeof _wizPicFirstFile === 'function' && _wizPicFirstFile() && !_wizPicFirstRoomy()) _wizPicFirstCard();
    else window._wizVarZoom((im && im.src) || objUrl);
  };
};

// ── v0.9.1929 — ADD A PICTURE FIRST ─────────────────────────────────────
// Brad: "sometime a person has pictures on the pc and they don't know the
// order to hit the item number, so i want to have a button that says add a
// picture first … it puts the picture in a view box to the right of the add
// screen. then i can carry on." And: "we would put this picture in the right
// side view when we get to pictures."
// The picture rides in the SAME slot Photo ID's picture uses
// (wizard.data._idItemPhotoFile), so the header thumbnail, the variation
// step's side preview and the Photos step's hand-off all work unchanged —
// nothing is uploaded until the Photos step puts it in as the first Item
// photo. _picFirst marks where it came from (the wording, and Remove).
function _wizPicFirstHas() {
  var d = (typeof wizard !== 'undefined' && wizard && wizard.data) || {};
  return !!(d._picFirst && d._idItemPhotoFile);
}
function _wizPicFirstBtn() {
  var b = document.createElement('button');
  b.type = 'button';
  b.id = 'wiz-picfirst-btn';
  b.className = 'wiz-picfirst-btn' + (_wizPicFirstHas() ? ' is-set' : '');
  b.textContent = _wizPicFirstHas() ? RR_PIC_FIRST.buttonSet : RR_PIC_FIRST.button;
  b.title = _wizPicFirstHas() ? (_wizPicFirstRoomy() ? 'Choose a different picture' : RR_PIC_FIRST.btnTitleCard) : 'Pick a picture of the item now; it goes in as its first photo';
  // 2026-11-29 (phonepicedit): with a picture already added and no Your picture
  // box beside the Add screen (a phone), the button opens the card that has the
  // box's Change / Crop / Remove — before, it could only pick a new picture.
  b.onclick = function () { if (_wizPicFirstHas() && !_wizPicFirstRoomy()) _wizPicFirstCard(); else _wizPicFirstChoose(); };
  return b;
}
// 2026-11-29 (phonepicedit): the ONE answer to "is the Your picture box drawn
// beside the Add screen?" — a computer with a wide enough window. Everywhere
// else (a phone) the same box opens as a card (_wizPicFirstCard).
function _wizPicFirstRoomy() {
  return !window.IS_MOBILE_UA && (window.innerWidth || 0) >= RR_PIC_FIRST.sideMinWidth;
}
// v0.9.1930 (Brad: "it doesn't give me the option for google photos, just my
// pc harddrive"). Ask where the picture is: this computer (this phone) or
// Google Photos — the SAME shared picker Photo ID and the Photo Inbox use
// (drive.js rrGPhotosPickSession / rrGPhotosFile / rrGPhotosEnd).
function _wizPicFirstChoose() {
  var old = document.getElementById('wiz-picfirst-choose');
  if (old) old.remove();
  var ov = document.createElement('div');
  ov.id = 'wiz-picfirst-choose';
  ov.className = 'wiz-picfirst-choose';
  var gpOk = typeof window.rrGPhotosPickFiles === 'function';
  ov.innerHTML =
    '<div class="wiz-picfirst-card">' +
      '<div class="wiz-picfirst-card-title">' + RR_PIC_FIRST.chooserTitle + '</div>' +
      // v0.9.1949: on a phone, the camera and the phone's pictures are two buttons
      (window.IS_MOBILE_UA ? '<button type="button" data-pfc="camera">' + RR_PIC_FIRST.takePhoto + '</button>' : '') +
      '<button type="button" data-pfc="local">' + (window.IS_MOBILE_UA ? RR_PIC_FIRST.fromPhone : RR_PIC_FIRST.fromComputer) + '</button>' +
      (gpOk ? '<button type="button" data-pfc="gphotos">' + RR_PIC_FIRST.fromGPhotos + '</button>' : '') +
      '<button type="button" data-pfc="paste" class="rr-paste-btn">' + RR_PASTE.icon + ' ' + RR_PASTE.label + '</button>' +   // 2026-11-01
      '<div class="wiz-picfirst-status" id="wiz-picfirst-status" style="display:none"></div>' +
      '<button type="button" data-pfc="cancel" class="wiz-picfirst-cancel">Cancel</button>' +
    '</div>';
  var aborted = false;
  var close = function () { aborted = true; try { ov.remove(); } catch (e) {} };
  ov._pfAborted = function () { return aborted || !document.body.contains(ov); };
  if (typeof window.rrDismissGuard === 'function') window.rrDismissGuard(ov, close);
  document.body.appendChild(ov);
  ov.querySelector('[data-pfc="local"]').onclick = function () { close(); _wizPicFirstPick(); };
  var cam = ov.querySelector('[data-pfc="camera"]');
  if (cam) cam.onclick = function () { close(); _wizPicFirstPick(true); };
  // 2026-11-01: a copied picture starts the add exactly like a picked one (config.js rrPasteInto)
  ov.querySelector('[data-pfc="paste"]').onclick = function () { close(); rrPasteInto(null, _wizPicFirstTake); };
  ov.querySelector('[data-pfc="cancel"]').onclick = close;
  var gp = ov.querySelector('[data-pfc="gphotos"]');
  if (gp) gp.onclick = function () { _wizPicFirstGPhotos(ov, close); };   // inside the click: the picker tab opens now
}
function _wizPicFirstGPhotos(ov, close) {
  // v0.9.1936 (Brad): the chooser steps aside and the shared waiting panel
  // (drive.js rrGPhotosPickFiles) holds the screen until the photo is in hand.
  close();
  window.rrGPhotosPickFiles({ max: 1, fallbackName: 'google-photo.jpg' }).then(function (res) {
    if (!res || res.error) { var m = window.rrGPhotosErrText(res); if (m) showToast(m, 3500, true); return; }
    if (res.picked > 1) showToast(RR_GPHOTOS_WAIT.usingFirst, 2500);
    _wizPicFirstTake(res.files[0]);
  });
}
// The one place a chosen picture is taken in, wherever it came from.
function _wizPicFirstTake(f) {
  if (!f) return;
  if (!/^image\//i.test(f.type || '') && !/\.(jpe?g|png|webp|heic|heif|gif)$/i.test(f.name || '')) {
    if (typeof showToast === 'function') showToast('That file is not a picture', 2600, true);
    return;
  }
  wizard.data._idItemPhotoFile = f;
  wizard.data._picFirst = true;
  _wizPicFirstRefresh();
  if (_wizPicAutoReadOn()) _wizPicFirstRead();   // v0.9.1955
}
function _wizPicFirstPick(camera) {
  var inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*';
  if (camera) inp.setAttribute('capture', 'environment');   // v0.9.1949: the phone opens its camera
  inp.style.display = 'none';
  inp.onchange = function () {
    var f = inp.files && inp.files[0];
    try { inp.remove(); } catch (e) {}
    _wizPicFirstTake(f);
  };
  document.body.appendChild(inp);
  inp.click();
}
function _wizPicFirstRemove() {
  if (wizard && wizard.data && wizard.data._picFirst) {
    delete wizard.data._idItemPhotoFile;
    delete wizard.data._picFirst;
  }
  _wizPicRead.tok++; _wizPicRead.file = null; _wizPicRead.res = null; _wizPicRead.busy = false;   // v0.9.1955: a read under way is dropped
  _wizPicFirstRefresh();
}
// Button label, header thumbnail and side view — all from wizard.data.
function _wizPicFirstRefresh() {
  try {
    var old = document.getElementById('wiz-picfirst-btn');
    if (old) { var nb = _wizPicFirstBtn(); nb.style.cssText = old.style.cssText; old.parentNode.replaceChild(nb, old); }
  } catch (e) {}
  try { _wizHeroPhotoSync(); } catch (e) {}
  _wizPicFirstSync();
  _wizPicFirstCardSync();   // 2026-11-29 (phonepicedit): an open card shows the new picture, or closes when it is gone
}
// The view box to the right of the Add screen. A computer with room for it
// only — on a phone (or a narrow window) the header thumbnail shows the same
// picture at the top, one tap from full size.
function _wizPicFirstSync() {
  var ov = document.getElementById('wizard-modal');
  var p = document.getElementById('wiz-picfirst-panel');
  var f = _wizPicFirstHas() ? wizard.data._idItemPhotoFile : null;
  var roomy = _wizPicFirstRoomy();
  // 2026-11-29 (phonepicedit): the card and the side box are never up together
  // (a window widened while the card was open). No picture → _wizPicFirstCardSync closes it.
  if (roomy) { var _ce = document.getElementById('wiz-picfirst-edit'); if (_ce) _ce.remove(); }
  if (!ov || !f || !roomy) { if (p) p.remove(); return; }
  var sig = (f.name || '') + '|' + f.size + '|' + (f.lastModified || 0);
  _wizPicFirstFit(p);
  if (p && p.getAttribute('data-sig') === sig) return;
  if (!p) {
    p = document.createElement('div');
    p.id = 'wiz-picfirst-panel';
    p.className = 'wiz-picfirst-panel';
    p.style.width = RR_PIC_FIRST.sideWidthPx + 'px';
    ov.appendChild(p);   // a flex sibling of the modal: the pair stays centred
  }
  p.setAttribute('data-sig', sig);
  _wizPicFirstFill(p, f);
  _wizPicFirstFit(p);
}
// 2026-11-29 (phonepicedit): the Your picture box's contents and buttons,
// written ONCE — the side box on a computer and the card on a phone are both
// filled here, so the two can never offer different things.
function _wizPicFirstFill(p, f) {
  var url = '';
  // the previous picture's link is let go (a phone photo can be several MB)
  try { if (p._pfUrl) URL.revokeObjectURL(p._pfUrl); } catch (eR) {}
  try { url = URL.createObjectURL(f); } catch (e) {}
  p._pfUrl = url;
  p.innerHTML =
    '<div class="wiz-picfirst-title">' + RR_PIC_FIRST.panelTitle + '</div>' +
    '<div class="wiz-picfirst-img" title="Click to see it full size"><img alt="Your picture"></div>' +
    '<div class="wiz-picfirst-note">' + RR_PIC_FIRST.panelNote + '</div>' +
    '<div class="wiz-picfirst-acts">' +
      '<button type="button" data-pf="change">Change</button>' +
      // v0.9.1955 (Brad: "need the crop option on the your picture box")
      '<button type="button" data-pf="crop">' + RR_PIC_FIRST.cropBtn + '</button>' +
      '<button type="button" data-pf="remove">Remove</button>' +
    '</div>' +
    // v0.9.1955: read every picture as it arrives — an account setting
    '<label class="wiz-picfirst-auto"><input type="checkbox" data-pf="auto"' + (_wizPicAutoReadOn() ? ' checked' : '') + '> ' + RR_PIC_FIRST.autoReadLabel + '</label>' +
    // v0.9.1950 (Brad: "have read picture button under the change/remove
    // buttons"): THIS picture, no second pick. v0.9.1955: the answer shows
    // in the box below, like the automatic read.
    '<button type="button" data-pf="read" class="wiz-picfirst-read">' + RR_PIC_FIRST.readBtn + '</button>' +
    // v0.9.1955 (Brad: "have the results pop up under the picture")
    '<div class="wiz-picfirst-result" id="wiz-picfirst-result" aria-live="polite"></div>';
  var im = p.querySelector('img');
  if (im && url) im.src = url;
  p.querySelector('.wiz-picfirst-img').onclick = function () {
    if (typeof window._wizVarZoom === 'function') window._wizVarZoom(url);
  };
  p.querySelector('[data-pf="change"]').onclick = function () { _wizPicFirstChoose(); };
  p.querySelector('[data-pf="crop"]').onclick = function () { _wizPicFirstCrop(); };
  p.querySelector('[data-pf="remove"]').onclick = function () { _wizPicFirstRemove(); };
  p.querySelector('[data-pf="read"]').onclick = function () { _wizPicFirstRead(); };
  p.querySelector('[data-pf="auto"]').onchange = function () {
    var on = !!this.checked;
    try { _prefSet(RR_PIC_FIRST.autoReadKey, on ? '1' : '0'); } catch (e) {}
    if (on && !_wizPicRead.res && !_wizPicRead.busy) _wizPicFirstRead();
  };
  if (_wizPicRead.file === f && _wizPicRead.res) _wizPicFirstShow(_wizPicRead.res);
}

// ── 2026-11-29 (phonepicedit) — the Your picture box as a card, on a phone ──
// Brad, on his own phone: "i added a picture and now i can't edit it". The
// box above is drawn only beside a wide Add screen; on a phone the header
// thumbnail just showed the picture big and ✓ Picture added could only pick
// another one — no Crop, no Remove (Bob added every car this way, then cropped
// on the item page afterwards). Now ✓ Picture added and the header thumbnail
// open this card: the SAME box (_wizPicFirstFill), the SAME buttons and
// functions, plus Close. A tap on the picture inside still shows it full size.
function _wizPicFirstCard() {
  var f = _wizPicFirstFile();
  if (!f) { _wizPicFirstChoose(); return; }
  var old = document.getElementById('wiz-picfirst-edit');
  if (old) old.remove();
  var ov = document.createElement('div');
  ov.id = 'wiz-picfirst-edit';
  ov.className = 'wiz-picfirst-choose';
  ov.innerHTML = '<div class="wiz-picfirst-edit" role="dialog" aria-modal="true" aria-label="' + RR_PIC_FIRST.panelTitle + '">' +
    '<div class="wiz-picfirst-edit-body"></div>' +
    '<div class="wiz-picfirst-note">' + RR_PIC_FIRST.cardHint + '</div>' +
    '<button type="button" class="wiz-picfirst-edit-close" data-pfe="close">Close</button></div>';
  var close = function () { try { ov.remove(); } catch (e) {} };
  if (typeof window.rrDismissGuard === 'function') window.rrDismissGuard(ov, close);
  document.body.appendChild(ov);
  ov.querySelector('[data-pfe="close"]').onclick = close;
  // An answer tapped in the read results moves the Add screen on (or opens
  // Google Lens / Photo ID), all of it UNDER this card — so the card steps
  // aside first. "None of these" only redraws the answers, so it stays.
  ov.querySelector('.wiz-picfirst-edit-body').addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('#wiz-picfirst-result [data-pfr]') : null;
    if (b && b.getAttribute('data-pfr') !== 'none') close();
  }, true);
  _wizPicFirstCardSync();
  // "Read it automatically" on: a picture taken on a phone has no box to be
  // read into until this card opens, so the read starts here (once per picture)
  if (_wizPicAutoReadOn() && (_wizPicRead.file !== f || (!_wizPicRead.res && !_wizPicRead.busy))) _wizPicFirstRead();
}
// Fill an open card for the picture held now (after a crop, a change or a
// remove — _wizPicFirstRefresh calls this); with no picture left it closes.
function _wizPicFirstCardSync() {
  var ov = document.getElementById('wiz-picfirst-edit');
  if (!ov) return;
  var f = _wizPicFirstFile();
  if (!f) { try { ov.remove(); } catch (e) {} return; }
  var body = ov.querySelector('.wiz-picfirst-edit-body');
  var sig = (f.name || '') + '|' + f.size + '|' + (f.lastModified || 0);
  if (!body || body.getAttribute('data-sig') === sig) return;
  body.setAttribute('data-sig', sig);
  _wizPicFirstFill(body, f);
  // Change opens the chooser over the card; the card steps aside for it
  var ch = body.querySelector('[data-pf="change"]');
  if (ch) ch.onclick = function () { try { ov.remove(); } catch (e) {} _wizPicFirstChoose(); };
}

// ── v0.9.1955 — the Your Picture box: tall as the Add screen, crop, read ───
// Brad: "move the your picture box up even with the top of the collection
// box". Both are centred in the same row, so the SAME HEIGHT puts their tops
// level — the box follows the Add screen's height (a watcher keeps it so as
// steps change size) and the answers get the room below the picture.
function _wizPicFirstFit(p) {
  p = p || document.getElementById('wiz-picfirst-panel');
  var m = document.querySelector('#wizard-modal .modal');
  if (!p || !m) return;
  // Measured on SCREEN (getBoundingClientRect): the Add screen is drawn
  // zoomed on a big window, so its offsetHeight is not the height you see.
  var h = m.getBoundingClientRect().height;
  var pz = (p.offsetHeight > 0) ? (p.getBoundingClientRect().height / p.offsetHeight) || 1 : 1;
  if (h > 0) p.style.height = Math.round(h / pz) + 'px';
  if (!m._pfFitWatch && typeof ResizeObserver === 'function') {
    m._pfFitWatch = new ResizeObserver(function () { _wizPicFirstFit(); });
    m._pfFitWatch.observe(m);
  }
}
function _wizPicAutoReadOn() {
  try { return String(_prefGet(RR_PIC_FIRST.autoReadKey, '0')) === '1'; } catch (e) { return false; }
}
// The one read in progress / last answer, tied to the picture it is about. A
// new picture, a crop or Remove makes an older read's answer stale — it is
// dropped when it arrives (stopped() tells the reader to quit early).
var _wizPicRead = { tok: 0, file: null, res: null, busy: false };
function _wizPicFirstRead() {
  var f = _wizPicFirstFile();
  var box = document.getElementById('wiz-picfirst-result');
  if (!f || !box || typeof window.rrReadPictureFile !== 'function') return;
  var tok = ++_wizPicRead.tok;
  _wizPicRead.file = f; _wizPicRead.res = null; _wizPicRead.busy = true;
  var live = function () { return tok === _wizPicRead.tok && _wizPicFirstFile() === f; };
  _wizPicFirstShow({ kind: 'reading' });
  window.rrReadPictureFile(f, {
    eraHint: (wizard && wizard.data && wizard.data._era) || '',
    addFilters: true,   // v0.9.1977: the same filters Photo ID beside it reads with
    stopped: function () { return !live(); },
    onStage: function (t) { if (live()) _wizPicFirstShow({ kind: 'reading', text: t }); },
  }).then(function (res) {
    if (!live()) return;
    _wizPicRead.busy = false; _wizPicRead.res = res;
    _wizPicFirstShow(res);
  }, function () {
    if (!live()) return;
    _wizPicRead.busy = false; _wizPicRead.res = { kind: 'error' };
    _wizPicFirstShow(_wizPicRead.res);
  });
}
function _wizPicFirstShow(res) {
  var box = document.getElementById('wiz-picfirst-result');
  if (!box || !res) return;
  var T = RR_PIC_FIRST;
  var esc = function (v) { return (typeof rrEsc === 'function') ? rrEsc(v) : String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var row = function (it, i) {
    var r = it.row || {};
    return '<button type="button" class="wiz-pf-item" data-pfr="' + i + '"><b>' + esc(r.itemNum || it.num) + '</b>' +
      '<span>' + esc(String(r.description || '').slice(0, 70)) + (r._tab ? ' · ' + esc(r._tab) : '') + '</span></button>';
  };
  var html = '';
  if (res.kind === 'reading') html = '<div class="wiz-pf-wait"><span class="wiz-pf-spin"></span>' + esc(res.text || T.resReading) + '</div>';
  else if (res.kind === 'sure') html = '<div class="wiz-pf-head">' + T.resFound + '</div>' + row(res.item, 0);
  else if (res.kind === 'choices') html = '<div class="wiz-pf-head">' + (res.outside ? T.resOutside : T.resChoose) + '</div>' + res.items.map(row).join('') +
    '<button type="button" class="wiz-pf-noneof" data-pfr="none">' + T.resNoneOf + '</button>';
  else if (res.kind === 'none' || res.kind === 'error') html = '<div class="wiz-pf-msg">' + (res.kind === 'error' ? T.resError : T.resNone) + '</div>' +
    (res.kind === 'none' ? '<div class="wiz-pf-alts"><button type="button" data-pfr="photoid">' + T.resPhotoId + '</button><button type="button" data-pfr="lens">' + T.resLens + '</button></div>' : '');
  box.innerHTML = html;
  box.onclick = function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-pfr]') : null;
    if (!b) return;
    var a = b.getAttribute('data-pfr');
    if (a === 'none') { _wizPicRead.res = { kind: 'none' }; _wizPicFirstShow(_wizPicRead.res); return; }
    if (a === 'photoid') { if (typeof _wizScanBarcode === 'function') _wizScanBarcode(); return; }
    if (a === 'lens') { var lf = _wizPicFirstFile(); if (lf && typeof window._identifyOpenWithPhoto === 'function') window._identifyOpenWithPhoto(lf, true); return; }
    var list = res.kind === 'sure' ? [res.item] : (res.items || []);
    var it = list[parseInt(a, 10)];
    if (!it || !it.row || typeof window._wizApplyIdResult !== 'function') return;
    var r = it.row;
    window._wizApplyIdResult({ itemNum: r.itemNum, variation: r.variation || '', masterItem: r,
      manufacturer: r.manufacturer || '', roadName: r.roadName || '', description: r.description || '',
      _boxPhoto: !!res.boxShot, _fromHeldPicture: true,
      statusMessage: 'Using ' + r.itemNum + ' — ' + String(r.description || '').substring(0, 40) });
  };
}
// The SAME crop tool as every other photo in the app (photo-crop.js). The
// cropped picture REPLACES the one added — that is the one that goes in as the
// first photo — and, with the box ticked, it is read again.
function _wizPicFirstCrop() {
  var f = _wizPicFirstFile();
  if (!f || typeof window._openCropper !== 'function') return;
  var u = '';
  try { u = URL.createObjectURL(f); } catch (e) { return; }
  window._openCropper(u, function (blob) {
    try { URL.revokeObjectURL(u); } catch (e) {}
    if (!blob || _wizPicFirstFile() !== f) return;
    var name = String(f.name || 'picture.jpg').replace(/\.[^.]+$/, '') + '-cropped.jpg';
    var nf;
    try { nf = new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() }); }
    catch (eF) { nf = blob; nf.name = name; }
    wizard.data._idItemPhotoFile = nf;
    _wizPicRead.tok++; _wizPicRead.res = null; _wizPicRead.busy = false;
    _wizPicFirstRefresh();
    if (_wizPicAutoReadOn()) _wizPicFirstRead();
  }, function () { try { URL.revokeObjectURL(u); } catch (e) {} }, { title: RR_PIC_FIRST.cropTitle });
}
// v0.9.1950 (Brad: "you hit photo id and then you have to select the photo
// again"): the picture this add already holds, for Photo ID to open on —
// or null, and Photo ID asks for one as it always has.
function _wizPicFirstFile() {
  return _wizPicFirstHas() ? wizard.data._idItemPhotoFile : null;
}
window._wizPicFirstFile = _wizPicFirstFile;
if (typeof window !== 'undefined') {
  window._wizPicFirstBtn = _wizPicFirstBtn;
  window._wizPicFirstPick = _wizPicFirstPick;
  window._wizPicFirstChoose = _wizPicFirstChoose;
  window._wizPicFirstRemove = _wizPicFirstRemove;
  window._wizPicFirstSync = _wizPicFirstSync;
}

window._wizVarInsertPhoto = function (container) {
  if (!container || typeof wizard === 'undefined' || !wizard || !wizard.data) return;
  var f = wizard.data._idItemPhotoFile || window._idLastPhotoFile || wizard.data._biBoxPhotoFile || null;
  var driveId = wizard.data._addPhotoDriveId || '';
  if (!f && !driveId) return;
  var wide = !window.IS_MOBILE_UA && (window.innerWidth || 0) >= 760;
  var box = document.createElement('div');
  box.style.cssText = wide ? 'flex:0 0 240px;align-self:flex-start' : 'width:100%;margin-bottom:0.7rem';
  box.innerHTML = '<div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-dim);margin-bottom:0.3rem">The photo you’re adding</div>' +
    '<div id="_wizVarPhotoWrap" title="Tap to zoom" style="position:relative;border-radius:10px;overflow:hidden;background:#0d0d0d;cursor:zoom-in;' + (wide ? '' : 'max-width:280px;') + '">' +
    '<img id="_wizVarPhotoImg" style="width:100%;display:block;object-fit:contain;max-height:' + (wide ? '340px' : '240px') + '" alt="Item photo">' +
    '<div style="position:absolute;right:6px;bottom:6px;background:rgba(0,0,0,0.55);color:#fff;font-size:0.62rem;padding:2px 7px;border-radius:9px;pointer-events:none">tap to zoom</div>' +
    '</div>';
  if (wide) {
    var content = document.createElement('div');
    content.style.cssText = 'flex:1;min-width:0';
    while (container.firstChild) content.appendChild(container.firstChild);
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:1rem;align-items:flex-start';
    row.appendChild(content);
    row.appendChild(box);
    container.appendChild(row);
  } else {
    container.insertBefore(box, container.firstChild);
  }
  var img = document.getElementById('_wizVarPhotoImg');
  var objUrl = '';
  if (f) {
    try { objUrl = URL.createObjectURL(f); if (img) img.src = objUrl; } catch (e) {}
  } else if (driveId && typeof loadDriveThumb === 'function' && img) {
    try { loadDriveThumb(driveId, img, img.parentElement); } catch (e) {}
  }
  // v0.9.1369 — the side preview opens the SAME viewer as the header
  // thumbnail, so it gains the zoom, the panning and the flip-through for free.
  var wrap = document.getElementById('_wizVarPhotoWrap');
  if (wrap) wrap.onclick = function () {
    var set = window._wizPhotoSet();
    if (set.ids.length) window._wizVarZoom({ ids: set.ids, index: set.index });
    else window._wizVarZoom((img && img.src) || objUrl);
  };
};

// ── v0.9.1531b: keep the Location Detail suggestions in step with the
// location typed above them. Without this the list is whatever it was when
// the step was drawn — pick "Room 106" after the panel opened on "Room 107"
// and you would be offered the wrong room's totes.
function _wizRefreshLocDetails(loc) {
  try {
    if (typeof rrLocationDetails !== 'function') return;
    var dl = document.getElementById('wiz-locationDetail-list');
    if (!dl) return;
    var vals = rrLocationDetails(loc || '');
    dl.innerHTML = vals.map(function (v) {
      return '<option value="' + String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"></option>';
    }).join('');
  } catch (e) {}
}
if (typeof window !== 'undefined') window._wizRefreshLocDetails = _wizRefreshLocDetails;


// ── v0.9.1551b (Brad: the "?" was not on his screen) ────────────────────
// The condition slider is drawn by FIVE renderers in this file — quick
// entry, the set-entry panel, the box-condition panel, the photo-step embed,
// and the plain slider step. v0.9.1550 patched three of them, which is how a
// control ends up present on some screens and missing on the one you happen
// to open. Every renderer ends with the same "Poor … Excellent" scale line,
// so the link lives THERE, written once, and appears wherever a condition is
// asked for.
// v0.9.1972 (Brad: "put both sliders under each other, go to two columns with
// sliders on the left, questions on the right"). Runs on the built step 2 of
// ONE item on a computer and only MOVES the elements it already has — same
// inputs, same ids, same handlers: Condition, Box Condition (shown when Has
// Box is Yes) and the instruction sheet's condition (shown when Instr. Sheet
// is Yes) stack in .cd-sliders; every question, with the box it reveals (what
// was changed, sheet #, the error), stays in order in .cd-questions.
function _cdSplitSliders(col) {
  var f = col && col.querySelector('.cd-fields');
  if (!f || f.classList.contains('cd-split')) return;
  var left = document.createElement('div'); left.className = 'cd-sliders';
  var right = document.createElement('div'); right.className = 'cd-questions';
  var condVal = f.querySelector('[id^="cd-cond-val-"]');
  var condBlk = condVal ? condVal.parentElement.parentElement : null;
  Array.prototype.slice.call(f.children).forEach(function (k) { (k === condBlk ? left : right).appendChild(k); });
  // one slider row, drawn like Condition: the label and number on top, the bar under
  function asRow(box, label) {
    var val = box.querySelector('span[id$="-val"], span[id*="-val-"]');
    var rng = box.querySelector('input[type="range"]');
    if (!val || !rng) return;
    var head = document.createElement('div'); head.className = 'cd-sl-head';
    var lab = document.createElement('span'); lab.className = 'cd-sl-label'; lab.textContent = label;
    head.appendChild(lab); head.appendChild(val);
    box.innerHTML = ''; box.appendChild(head); box.appendChild(rng);
    box.classList.add('cd-sl');
  }
  var boxCond = right.querySelector('[id^="cd-boxcond-"]:not([id^="cd-boxcond-val-"])');
  if (boxCond) {
    asRow(boxCond, 'Box Condition'); left.appendChild(boxCond);
    // v0.9.2027: the rebuilt label is still the defined word
    var _bcLab = boxCond.querySelector('.cd-sl-label');
    if (_bcLab && typeof rrTermDef === 'function' && rrTermDef('boxCondition')) { _bcLab.setAttribute('data-term', 'boxCondition'); _bcLab.setAttribute('data-ctip', rrTermDef('boxCondition')); }
  }
  var isCondVal = right.querySelector('#cd-is-cond-val');
  if (isCondVal) {
    var isRow = isCondVal.parentElement, isRev = document.getElementById('cd-is-reveal') || right.querySelector('#cd-is-reveal');
    var isBox = document.createElement('div'); isBox.id = 'cd-is-cond-reveal';
    isBox.style.display = (isRev && isRev.style.display === 'none') ? 'none' : 'block';
    isBox.appendChild(isRow); asRow(isBox, 'Instruction Sheet Condition');
    left.appendChild(isBox);
  }
  // each box a question reveals (what was changed, the sheet number, the
  // error) sits IN its question's row, between the words and the buttons —
  // the same box, still shown and hidden by its own toggle (by id)
  right.querySelectorAll('.cd-blk').forEach(function (blk) {
    var q = blk.children[0], rev = blk.children[1];
    if (!q || !rev || !/^cd-(mod-|is-reveal$|error-reveal-)/.test(rev.id || '')) return;
    var lbl = q.querySelector('span');
    rev.classList.add('cd-inrow');
    var ta = rev.querySelector('textarea');
    if (ta && /changed/i.test(ta.placeholder || '')) ta.placeholder = 'What changed?';
    if (lbl && lbl.nextSibling) q.insertBefore(rev, lbl.nextSibling); else q.appendChild(rev);
  });
  f.innerHTML = '';
  f.appendChild(left); f.appendChild(right);
  f.classList.add('cd-split');
  col.classList.add('cd-split-col');
}
if (typeof window !== 'undefined') window._cdSplitSliders = _cdSplitSliders;

function _wizCondHelp() {
  return ' <button type="button" title="What do the numbers mean?"'
    + ' onclick="event.preventDefault();event.stopPropagation();if(window.rrgOpen)rrgOpen(\'grading\')"'
    + ' style="border:1px solid var(--border);background:none;color:var(--text-dim);border-radius:50%;'
    + 'width:14px;height:14px;line-height:1;font-size:0.62rem;cursor:pointer;padding:0;vertical-align:1px">?</button>';
}
if (typeof window !== 'undefined') window._wizCondHelp = _wizCondHelp;
