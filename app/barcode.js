// ══════════════════════════════════════════════════════════════
//  barcode.js — the ONE picture reader (v0.9.1977)
//
//  Brad: "all readers, i mean all, should read the same way, barcode first
//  because its fast, then switch to the other". Every screen that reads a
//  picture of an item goes through _biReadPicture, with that screen's filters:
//    1. the barcode (the browser's detector, then ZXing — the one iPhones have)
//    2. the quick label read (the box-label rules: _extractItemNumberCandidates)
//    3. the closer look (photo-inbox.js rrFreeReadBlob)
//  Doors in:
//    openBoxIdentify(onScanned, onCancel, eraHint, start) — Photo ID, the
//      tender Photo ID, Research. start = { file, addFilters, prefer, preferFrom }
//    rrReadPictureFile(file, ctl) — no screen of its own: the Your Picture box
//      and Identify from photo (via photo-inbox.js rrIdentifyFree)
//  The old live-camera scanners (openBarcodeScanner, openLabelScanner) are
//  gone; tests/one_reader_1977_tests.js fails if a screen reads another way.
// ══════════════════════════════════════════════════════════════

// ── Session 139 (Tier 3.18) ── Era gating for the barcode scanner UI ──
// Returns true if the given era key supports barcode lookup. UPCs weren't
// standardized until ~1973-74, so all pre-1970 Lionel eras hide the button.
// Modern Lionel HO/S, all MTH, Atlas, and future K-Line/Menards SHOW it.
function eraSupportsBarcode(era) {
  if (!era) return false;
  // Session 85: kline/williams/other_o were never added when those eras
  // arrived (pre-existing gap, Brad approved fixing here); the nine Phase C
  // eras join them. Marx stays out — it wound down (~1975) as UPCs arrived.
  var SHOW = ['mod','mpc','atlas',
              'mth_o','mth_ho','mth_s','mth_tinplate','mth_g',
              'mod_ho','mod_s','weaver','rmt','menards','menards_ho','thirdrail','usatrains','lgb',
              'am_s','shelper',   // v0.9.1686: modern S makers carry UPCs; Gilbert (1946-66) does not
              'marklin_h0','marklin_z','marklin_1','kato_n','kato_ho','kato_parts',   // v0.9.1693: both carry EAN/UPC barcodes
              'microtrains_n',   // v0.9.1719: the maker publishes UPCs; 1,194 of them shipped with the tab
              'kline','williams','other_o',
              'aristocraft','accucraft','bachmann_ho','bachmann_n','bachmann_g',
              'bachmann_o','bachmann_on30','bachmann_hon30','bachmann_all',
              'blma_n','blma_ho','blma_z'];   // blmaahm (2026-11-25): 599 of BLMA's 614 rows carry a barcode; AHM's carry none (the marx pattern)
  return SHOW.indexOf(String(era).toLowerCase()) >= 0;
}
window.eraSupportsBarcode = eraSupportsBarcode;

(function() {

  // Manufacturer prefix → handler
  // v0.9.1781: the status amber was thirteen copies of the same hex; a
  // fourteenth tripped the colour ratchet. One constant now, declared
  // HERE rather than beside its helpers — `var` hoists the name but not
  // the value, and the first use is over a thousand lines earlier.
  var _BC_AMBER = '#ffd27d';

  const UPC_PREFIXES = {
    '023922': { mfr: 'Lionel',  parse: parseLionelUPC },
    '040369': { mfr: 'K-Line',  parse: parseUnknown }, // Phase 2
    '658081': { mfr: 'MTH',     parse: parseUnknown }, // Phase 2 — needs lookup
    '783208': { mfr: 'Menards', parse: parseUnknown }, // Phase 2 — needs lookup
  };

  // ── Parse functions per manufacturer ──
  function parseLionelUPC(upc) {
    // 023922 XXXXX Y  →  item# last 5 digits = UPC positions 7..11 (0-indexed 6..10)
    const code5 = upc.substring(6, 11);
    // Lionel items can be stored as "6-XXXXX", "XXXXX", or 7-digit like "2XXXXXX"
    // Try common variants
    const candidates = [
      rrNumFull(code5),   // numspell: the ONE prefix rule (app.js)
      code5,
      // 7-digit modern items (rare): any 7-digit item# ending in code5
    ];
    return { itemNumCandidates: candidates, code5: code5 };
  }
  function parseUnknown(upc) {
    return { itemNumCandidates: [], code5: upc.substring(6, 11) };
  }

  // ── Look up item#(s) in master — returns ALL matches (Session 154) ──
  // A Lionel UPC only carries the last 5 digits, so reissues that share
  // those 5 digits (26200 / 1926200 / 2026200 …) all map to one scan.
  // Return every candidate so the caller can disambiguate with the user.
  // Session 167: cross-era lookup. First scan state.masterData (the era
  // currently loaded into memory). If no hit, scan every other era's IDB
  // cache filled by the Session 162 preloader. Each hit gets tagged with
  // its source era so the wizard can route the save correctly.
  // ── v0.9.1605 (Brad, scanning boxes at a train show) ─────────────────
  // Two defects, one scan. His Lionel box (UPC 023922-06743-2, item
  // 2542162) came back as three ATLAS suggestions:
  //
  //  (a) A Lionel UPC carries five digits that are the OLD-style item
  //      number (6-XXXXX). Modern seven-digit products (2542162) are not
  //      encoded in it at all, so the exact lookup finds nothing — and the
  //      last-5 fallback below then matched ANY maker's number ending in
  //      those digits. Atlas has tens of thousands (20004204, 40004204…),
  //      so Atlas won every time. The UPC prefix PROVED the maker is
  //      Lionel; a fuzzy guess must never cross that line. `mfr` is passed
  //      in from the prefix table, and fuzzy hits are filtered to it.
  //  (b) A fuzzy hit is now MARKED (_fuzzy) so the search above it can
  //      prefer an exact match found anywhere else — see findMasterItems.
  //
  // Exact matching is untouched: it never had either problem.
  function _bcMfrKey(x) { return String(x || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function _bcRowIsMfr(m, want) {
    if (!want) return true;
    var tab = _bcMfrKey(m && m._tab);
    if (tab && tab.indexOf(want) === 0) return true;
    var eraMfr = '';
    try { eraMfr = _bcMfrKey(typeof _manufacturerOfEra === 'function' && m && m._era ? _manufacturerOfEra(m._era) : ''); } catch (e) {}
    if (eraMfr && (eraMfr === want || want.indexOf(eraMfr) === 0)) return true;
    var rowMfr = _bcMfrKey(m && m.manufacturer);
    if (rowMfr && (rowMfr === want || want.indexOf(rowMfr) === 0 || rowMfr.indexOf(want) === 0)) return true;
    if (typeof rrRowAlsoSoldBy === 'function' && rrRowAlsoSoldBy(m, want)) return true;   // v0.9.1935: Also Sold As
    return false;
  }
  // v0.9.1780. Right-maker rows first, everything else after, each of the
  // others tagged so the picker can draw a line above them. Order within each
  // group is untouched — this is a stable partition, not a sort, the same
  // shape as the claimed-photos partition in the Photo Inbox.
  // v0.9.1780. The picker's section divider — a rule, a caption, a rule.
  // One place, so a third section costs no new colour literals.
  function _bcDivider(show, label) {
    if (!show) return '';
    return '<div style="display:flex;align-items:center;gap:0.5rem;margin:0.9rem 0 0.55rem">'
         + '<div style="flex:1;height:1px;background:#444"></div>'
         + '<div style="font-size:0.68rem;letter-spacing:0.06em;text-transform:uppercase;'
         +      'color:#8d7f5e;white-space:nowrap">' + _bcEsc(label) + '</div>'
         + '<div style="flex:1;height:1px;background:#444"></div>'
         + '</div>';
  }

  // ══ v0.9.1968 — NARROW BEFORE ASKING (Brad: "it read the bar code, so then
  // it should just give me the options … i already told you it was lionel o
  // so the answer should be the first one") ═════════════════════════════════
  // Photo ID's pick lists are narrowed, in order, by: the maker the barcode (or
  // the box's own words) proved; then — when Photo ID was opened from the Add
  // screen — the maker, era and scale set there (the Add screen's own
  // _wizRowFitsFilters, the ONE answer to "does this row fit the filters").
  // A step applies only if at least one row survives it: a filter can shorten
  // the list, never empty it. Returns the rows left; one row = the answer.
  // ══ v0.9.1977 — ONE READER (Brad: "all readers, i mean all, should read the
  // same way, barcode first because its fast, then switch to the other") ═════
  // Every screen that reads a picture of an item goes through _biReadPicture:
  // the barcode first, then the quick label read (the box-label rules), then the
  // Photo Inbox reader — always with the filters of the screen it came from.
  // These two say what those filters are and whether a catalog row fits them.
  //   opts.prefer     — a screen's own filters as a reader preference (Research)
  //   opts.addFilters — the Add screen's filters (_wizReaderPrefer)
  function _biPreferOf(opts) {
    if (opts && opts.prefer) return opts.prefer;
    if (opts && opts.addFilters && typeof window._wizReaderPrefer === 'function') { try { return window._wizReaderPrefer(); } catch (eP) {} }
    return null;
  }
  function _biFits(h, opts) {
    if (!h || !opts) return true;
    try {
      if (opts.prefer) {
        if (typeof window.rrRowFitsPrefer === 'function') return window.rrRowFitsPrefer(h, opts.prefer);
        var es = (opts.prefer.eras && opts.prefer.eras.length) ? opts.prefer.eras : (opts.prefer.era ? [opts.prefer.era] : []);
        return !es.length || !h._era || es.indexOf(h._era) >= 0;
      }
      if (opts.addFilters) {
        var _d = (typeof wizard !== 'undefined' && wizard && wizard.data) ? wizard.data : null;
        var _um = _d ? _bcMfrKey(_d._searchFilterManufacturer) : '';
        if (_um && !_bcRowIsMfr(h, _um)) return false;
        if (typeof window._wizRowFitsFilters === 'function' && !window._wizRowFitsFilters(h)) return false;
      }
    } catch (eF) {}
    return true;
  }
  window._biPreferOf = _biPreferOf; window._biFits = _biFits;
  // 2026-11-03 — THE one place Photo ID's later reads (the turned read, the
  // closer look) learn the maker: the screen's filters, narrowed to the maker
  // the barcode named when the barcode was found inside the crop. The barcode
  // is a fact about this box — once it has named MTH, a Lionel number in the
  // noise is never offered (Mike Caruso's 105 · 283 · 193). A maker FILTER on
  // the screen still rules: when it disagrees with the barcode, Photo ID has
  // already asked (_biFilterAsk — [stated] Brad: ask "The barcode says MTH but
  // your filter is Lionel — clear the filter?") and the collector kept it.
  // A maker the catalog has no line for narrows nothing. -> prefer or null
  function _biCloserPrefer(opts, out) {
    var p = _biPreferOf(opts);
    var mk = (out && out.bcMaker && !out.bcOutsideCrop) ? String(out.bcMaker) : '';
    if (!mk || typeof window.rrReaderPreferFrom !== 'function') return p;
    if (p && p.manufacturer) return p;
    var np = null;
    try {
      np = window.rrReaderPreferFrom({ manufacturer: mk, scale: p ? p.scale : '', period: p ? p.period : '', type: p ? p.type : '' });
      if (np && !(np.eras && np.eras.length) && p && (p.scale || p.period)) np = window.rrReaderPreferFrom({ manufacturer: mk });
    } catch (eC) { np = null; }
    if (!np || !(np.eras && np.eras.length)) return p;
    np._fromBarcode = mk;
    return np;
  }
  window._biCloserPrefer = _biCloserPrefer;   // tests reach it here
  // How many words the reader is SURE of (RR_PHOTO_ID_CLOSER.sureWordConf, 3+
  // letters) — the sign a picture is the right way up. A sideways label reads
  // as hundreds of fragments, none of them sure. -> a count
  function _biSureWords(o) {
    var w = (o && o.data && o.data.words) || [];
    var n = 0;
    for (var i = 0; i < w.length; i++) if (w[i] && w[i].confidence >= RR_PHOTO_ID_CLOSER.sureWordConf && /^[A-Za-z]{3,}$/.test(String(w[i].text || ''))) n++;
    return n;
  }
  window._biSureWords = _biSureWords;   // tests reach it here
  // The picture turned a quarter-turn (deg 90 or 270), no bigger than
  // RR_PHOTO_ID_CLOSER.turnMaxPx on its long side (a phone's canvas memory).
  function _biTurnCanvas(src, deg) {
    var w = src.width | 0, h = src.height | 0;
    var k = Math.min(1, RR_PHOTO_ID_CLOSER.turnMaxPx / Math.max(w, h, 1));
    var sw = Math.max(1, Math.round(w * k)), sh = Math.max(1, Math.round(h * k));
    var c = document.createElement('canvas');
    c.width = sh; c.height = sw;
    var x = c.getContext('2d');
    x.translate(sh / 2, sw / 2);
    x.rotate(deg * Math.PI / 180);
    x.drawImage(src, -sw / 2, -sh / 2, sw, sh);
    return c;
  }
  // A number read off the turned picture is kept only when the catalog has it
  // inside the barcode's maker and the screen's filters — the turn reads more
  // noise than the upright picture, so nothing unconfirmed gets through.
  async function _biTurnedKeep(cands, pref, out) {
    var nums = (cands || []).map(function (c) { return String((c && c.raw) || ''); }).filter(Boolean);
    if (!nums.length) return [];
    var rows = [];
    try { rows = await _findMasterItemsAllEras(nums.concat(nums.map(function (n) { return rrNumBare(n); }))); } catch (eR) { rows = []; }
    var mk = (out && out.bcMaker && !out.bcOutsideCrop) ? _bcMfrKey(out.bcMaker) : '';
    return cands.filter(function (c) {
      var n = String((c && c.raw) || '');
      return (rows || []).some(function (r) {
        var rn = String((r && r.itemNum) || '');
        if (!rn || !(rn === n || rrNumSame(rn, n))) return false;
        if (mk && !_bcRowIsMfr(r, mk)) return false;
        if (pref && typeof window.rrRowFitsPrefer === 'function' && !window.rrRowFitsPrefer(r, pref)) return false;
        return true;
      });
    });
  }
  // photoid666 (2026-11-12, Brad's Marx 666 under the Marx filter): the cab
  // window's edge beside "666" read as a 1 — "1666", also a real Marx engine.
  // A four-digit read "1" + a three-digit item number, where BOTH are items
  // inside the screen's filters (or the barcode's maker), is a question, never
  // an answer: the shorter one is offered beside it. With no filter and no
  // barcode nothing is asked (every catalog would answer). Parts never count
  // (rrRowKind). -> [{raw, mfr, from}] to ADD to the choices
  async function _biLeadOneTwins(cands, pref, out) {
    var nums = (cands || []).map(function (c) { return String((c && c.raw) || ''); });
    var twins = [];
    var mk0 = (out && out.bcMaker && !out.bcOutsideCrop) ? String(out.bcMaker) : '';
    // a filter that names no maker, period or scale (Type alone) narrows nothing — treated as none
    if (!mk0 && !(pref && (pref.manufacturer || pref.period || pref.scale))) return twins;
    for (var i = 0; i < nums.length; i++) {
      var m = /^1(\d{3})$/.exec(nums[i]);
      if (!m || nums.indexOf(m[1]) >= 0 || twins.some(function (t) { return t.raw === m[1]; })) continue;
      var rows = [];
      try { rows = await _findMasterItemsAllEras([nums[i], m[1]]); } catch (eR) { rows = []; }
      var mk = (out && out.bcMaker && !out.bcOutsideCrop) ? _bcMfrKey(out.bcMaker) : '';
      var fits = function (r) {
        if (!r || rrRowKind(r) !== 'item') return false;
        if (mk && !_bcRowIsMfr(r, mk)) return false;
        return !(pref && typeof window.rrRowFitsPrefer === 'function' && !window.rrRowFitsPrefer(r, pref));
      };
      var has = function (n) { return rows.some(function (r) { return fits(r) && (String(r.itemNum) === n || rrNumSame(r.itemNum, n)); }); };
      if (has(nums[i]) && has(m[1])) twins.push({ raw: m[1], mfr: '', from: nums[i] });
    }
    return twins;
  }
  window._biLeadOneTwins = _biLeadOneTwins;   // tests reach it here
  // ── THE Photo ID read record (2026-11-03) ──
  // One short record per read, the last RR_PHOTO_ID_CLOSER.recordKeep kept on
  // the device; Report a problem prints them (error-report.js), so the next
  // miss on someone's phone tells us whether the picture came in sideways,
  // cropped or shrunk. Sizes, the barcode, each pass's result and the first
  // recordTextMax characters read — never an email, a token, a cell value or
  // the picture. rrPhotoIdRecordText is the ONE cleaner of read text.
  function rrPhotoIdRecordText(t) {
    return String(t || '').replace(/\s+/g, ' ').replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email]').trim().slice(0, RR_PHOTO_ID_CLOSER.recordTextMax);
  }
  window.rrPhotoIdRecordText = rrPhotoIdRecordText;
  function _biDeviceWord() {
    var u = ''; try { u = navigator.userAgent || ''; } catch (e) {}
    var dev = /iPad/.test(u) || (/Macintosh/.test(u) && (navigator.maxTouchPoints || 0) > 1) ? 'iPad'
      : /iPhone/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Mac OS X|Macintosh/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : /CrOS/.test(u) ? 'Chromebook' : /Linux/.test(u) ? 'Linux' : 'other';
    var br = /EdgA?\//.test(u) ? 'Edge' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'other';
    var app = false; try { app = !!((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone); } catch (e) {}
    return dev + ' ' + br + (app ? ' (app)' : '');
  }
  function _biRecordSave(rec) {
    try {
      var k = RR_PHOTO_ID_CLOSER.recordKey;
      var list = JSON.parse(localStorage.getItem(k) || '[]');
      if (!Array.isArray(list)) list = [];
      list.push(rec);
      localStorage.setItem(k, JSON.stringify(list.slice(-RR_PHOTO_ID_CLOSER.recordKeep)));
    } catch (e) {}
  }
  function _biNarrow(hits, ctx) {
    var r = hits || [];
    if (r.length < 2) return r;
    ctx = ctx || {};
    var steps = [];
    if (ctx.mfr) { var _pm = _bcMfrKey(ctx.mfr); steps.push(function (h) { return _bcRowIsMfr(h, _pm); }); }
    if (ctx.prefer) steps.push(function (h) { return _biFits(h, { prefer: ctx.prefer }); });   // v0.9.1977: a screen's own filters
    if (ctx.addFilters) {
      var _d = null;
      try { _d = (typeof wizard !== 'undefined' && wizard && wizard.data) ? wizard.data : null; } catch (eW) {}
      var _um = _d ? _bcMfrKey(_d._searchFilterManufacturer) : '';
      if (_um) steps.push(function (h) { return _bcRowIsMfr(h, _um); });
      if (typeof window._wizRowFitsFilters === 'function') steps.push(function (h) { return window._wizRowFitsFilters(h); });
    }
    steps.forEach(function (f) {
      if (r.length < 2) return;
      var keep = r.filter(function (h) { try { return f(h); } catch (eF) { return true; } });
      if (keep.length) r = keep;
    });
    return r;
  }
  window._biNarrow = _biNarrow;   // v0.9.1968: the test drives it with the 36814 rows
  window._bcDecodeForTest = function (bc, era) { return decodeBarcode(bc, era); };   // v0.9.1968: tests reach the real decode here

  function _bcRankByMaker(hits, mfr) {
    var want = _bcMfrKey(mfr);
    if (!want || !hits || hits.length < 2) return hits || [];
    var mine = [], others = [];
    hits.forEach(function (h) {
      if (_bcRowIsMfr(h, want)) { h._otherMfr = false; mine.push(h); }
      else { h._otherMfr = true; others.push(h); }
    });
    // Nothing from the stated maker means the prefix and the catalog disagree.
    // Demoting every row would put a divider above the whole list and say
    // nothing; leave it exactly as it was.
    if (!mine.length) { others.forEach(function (h) { h._otherMfr = false; }); return hits; }
    return mine.concat(others);
  }

  function _matchInArray(arr, candidates, mfr) {
    if (!arr || !arr.length) return [];
    var out = [];
    var seen = {};
    var wantMfr = _bcMfrKey(mfr);
    function addAll(pred) {
      arr.forEach(function(m) {
        if (!pred(m)) return;
        var key = (m.itemNum || '') + '|' + (m.variation || '') + '|' + (m._tab || '');
        if (seen[key]) return;
        seen[key] = 1;
        out.push(m);
      });
    }
    candidates.forEach(function(cand) {
      addAll(function(m) {
        return m.itemNum === cand || rrNumSame(m.itemNum, cand);
      });
    });
    // v0.9.1968 (Brad: a Lionel barcode reading 36814 offered Lionel's Rio
    // Grande caboose AND a Märklin locomotive AND an LGB coach — "i already
    // told you it was lionel o"): the exact-number pass ignored the maker the
    // barcode proved; only the last-5 guess below honoured it. When ANY exact
    // hit is the proven maker's, the other makers' same-number rows go. When
    // none is (a Lionel-made item filed under another maker), all stay.
    if (wantMfr && out.length > 1) {
      var _mineX = out.filter(function (m) { return _bcRowIsMfr(m, wantMfr); });
      if (_mineX.length && _mineX.length < out.length) {
        out = _mineX; seen = {};
        out.forEach(function (m) { seen[(m.itemNum || '') + '|' + (m.variation || '') + '|' + (m._tab || '')] = 1; });
      }
    }
    var exactCount = out.length;
    if (candidates[0]) {
      var tail = rrNumBare(candidates[0]).slice(-5);
      addAll(function(m) {
        // v0.9.1605(a): never guess across the maker the barcode proved.
        if (wantMfr && !_bcRowIsMfr(m, wantMfr)) return false;
        var n = String(m.itemNum || '').replace(/\D+/g, '');
        return n.length >= 5 && n.slice(-5) === tail;
      });
      // v0.9.1605(b): everything added past the exact block is a
      // last-5-digits GUESS. Marked, so findMasterItems can prefer a real
      // match elsewhere and the picker can say which is which.
      for (var _fi = exactCount; _fi < out.length; _fi++) {
        try { out[_fi]._fuzzy = true; } catch (eF) {}
      }
    }
    return out;
  }
  function _bcAnyExact(rows) {
    return !!(rows && rows.some(function (r) { return !r._fuzzy; }));
  }
  // ── v0.9.1152: respect the user's era filter ──────────────────────
  // Brad: "when i select lionel o scale modern, the barcode scanner, and our ai
  // and google lens come back with atlas, mth, ho guage... make sure all only
  // offer what i filter."
  //
  // The cross-era lookup (Session 167) is deliberate and worth keeping — it
  // exists so scanning something outside your era isn't a dead "not found".
  // But it MIXED those rows in with in-era ones, so an Atlas row could be
  // offered, or silently auto-picked as hits[0], while filtered to Lionel.
  //
  // This orders in-era first, tags the rest (_offEra/_offEraLabel) so the UI can
  // offer them as an explicit labelled choice, and drops a different SCALE
  // outright — an HO row is never a useful answer for someone filtered to O,
  // not even as an offer. The array shape is unchanged, so every existing
  // caller keeps working, and any caller taking hits[0] now gets an in-era row
  // whenever one exists.
  function _rrFilterHits(rows) {
    // v0.9.1501 (task #27): scans judge fresh -- the GLOBAL filter no longer
    // re-ranks hits here (v0.9.1466's principle). Measured putting the Atlas
    // 6473 ahead of the three Lionel Horse Transport Car rows while the
    // master list sat filtered to Atlas: a filter no scan screen shows,
    // steering the Found-it card. Flows that honor VISIBLE filters do it in
    // their own predicates (_wizRowFitsFilters), not in this shared finder.
    return Array.isArray(rows) ? rows : (rows || []);
  }

  async function findMasterItems(candidates, mfr) {
    if (!candidates || candidates.length === 0) return [];
    // v0.9.1605(b) — THE NON-DETERMINISM Brad measured in the field: same
    // box, two scans, two answers. Pass A returned as soon as the era that
    // happened to be in memory yielded ANYTHING — including last-5 noise —
    // so a fuzzy Atlas row beat the real row sitting in another era's
    // cache, and which answer you got depended on what was loaded at that
    // moment. An EXACT match anywhere now outranks a GUESS everywhere:
    // fuzzy hits are held aside and only returned if no pass finds a real
    // one.
    var held = [];
    // Pass A — current era (in memory, fast)
    if (typeof state !== 'undefined' && state.masterData && state.masterData.length) {
      var current = _matchInArray(state.masterData, candidates, mfr);
      if (_bcAnyExact(current)) return _rrFilterHits(current);
      if (current.length) held = held.concat(current);
    }
    // Pass B (v0.9.971): the shared full-catalog rows built by app-data.js —
    // one dataset for every lookup. Falls through to the per-era IDB crawl
    // only while the index hasn't been built yet this session.
    if (typeof state !== 'undefined' && Array.isArray(state.masterAllRows) && state.masterAllRows.length) {
      var _all = _matchInArray(state.masterAllRows, candidates, mfr);
      // The full catalog is the best source there is: an exact hit wins
      // outright, and its own fuzzy hits outrank Pass A's.
      if (_bcAnyExact(_all) || _all.length) return _rrFilterHits(_all.length ? _all : held);
      return _rrFilterHits(held);
    }
    // Pass C — every other era's IDB cache (legacy fallback)
    if (typeof REAL_ERA_IDS === 'undefined' || !Array.isArray(REAL_ERA_IDS)) return _rrFilterHits(held);
    if (typeof idbGet !== 'function') return _rrFilterHits(held);
    var curEra = (typeof _currentEra !== 'undefined') ? _currentEra : null;
    for (var i = 0; i < REAL_ERA_IDS.length; i++) {
      var era = REAL_ERA_IDS[i];
      if (era === curEra) continue;
      try {
        var cached = await idbGet('lv_master_cache_' + era);
        if (!cached || !cached.length) continue;
        var hits = _matchInArray(cached, candidates, mfr);
        if (hits.length) {
          // Tag every hit with its source era so the wizard adopts it.
          hits.forEach(function(h) { if (!h._era) h._era = era; });
          // v0.9.1605(b): a real match here beats anything held; a guess
          // here just joins the pile and the crawl keeps looking.
          if (_bcAnyExact(hits)) return _rrFilterHits(hits);
          held = held.concat(hits);
        }
      } catch(e) {}
    }
    return _rrFilterHits(held);
  }
  // Back-compat single-result helper (first match or null). Async now.
  async function findMasterItem(candidates) {
    var all = await findMasterItems(candidates);
    return all.length ? all[0] : null;
  }

  // ── v0.9.1719: the catalog's own UPC column, as a FALLBACK only ──────
  // Brad approved this on 2026-09-12, and chose the careful version. The
  // history matters: v1112 let remembered pairings outrank real decoding,
  // one bad save (the 30-7099 poisoning) made every later scan of that
  // barcode wrong, and v1465 answered by never consulting the learned map
  // during a scan — "recording, not recalling". That rule STANDS. What is
  // new is that the master now carries manufacturer-published barcodes
  // (Micro-Trains shipped 1,194; Bachmann has its own), and those are
  // catalog data, not a guess the app made about a photo.
  //
  // So this is reached ONLY where a fresh decode has already come up empty:
  // the barcode's own digits could not name an item in the catalog. It can
  // never override a decode, which is the whole point — a wrong pairing
  // sitting in the column cannot beat what the camera actually read. Hits
  // are marked `_byCatalogUpc` so the picker can say where they came from.
  function _upcCandidates(upc12, raw) {
    var out = [];
    [upc12, raw, '0' + upc12, String(upc12).replace(/^0+/, '')].forEach(function (v) {
      var d = String(v || '').replace(/\D+/g, '');
      if (d && out.indexOf(d) < 0) out.push(d);
    });
    return out;
  }
  function _matchUpcInArray(arr, upcs) {
    if (!arr || !arr.length || !upcs.length) return [];
    var out = [], seen = {};
    arr.forEach(function (m) {
      var u = String(m.upc || '').replace(/\D+/g, '');
      if (!u || upcs.indexOf(u) < 0) return;
      var key = (m.itemNum || '') + '|' + (m.variation || '') + '|' + (m._tab || '');
      if (seen[key]) return;
      seen[key] = 1;
      try { m._byCatalogUpc = true; } catch (e) {}
      out.push(m);
    });
    return out;
  }
  async function findMasterByUpc(upc12, raw) {
    var upcs = _upcCandidates(upc12, raw);
    if (!upcs.length) return [];
    // Pass A — current era (in memory)
    if (typeof state !== 'undefined' && state.masterData && state.masterData.length) {
      var cur = _matchUpcInArray(state.masterData, upcs);
      if (cur.length) return cur;
    }
    // Pass B — the shared full-catalog rows, the best source there is
    if (typeof state !== 'undefined' && Array.isArray(state.masterAllRows) && state.masterAllRows.length) {
      return _matchUpcInArray(state.masterAllRows, upcs);
    }
    // Pass C — every other era's IDB cache (same fallback ladder as findMasterItems)
    if (typeof REAL_ERA_IDS === 'undefined' || !Array.isArray(REAL_ERA_IDS)) return [];
    if (typeof idbGet !== 'function') return [];
    for (var i = 0; i < REAL_ERA_IDS.length; i++) {
      var era = REAL_ERA_IDS[i];
      try {
        var cached = await idbGet('lv_master_cache_' + era);
        if (!cached || !cached.length) continue;
        var hits = _matchUpcInArray(cached, upcs);
        if (hits.length) {
          hits.forEach(function (h) { if (!h._era) h._era = era; });
          return hits;
        }
      } catch (e) {}
    }
    return [];
  }
  window._rrFindMasterByUpc = findMasterByUpc;
  // Session 169: exact-only variant for OCR scans — same as findMasterItems
  // but without the fuzzy last-5 fallback that masks bad OCR extractions.
  async function _findMasterItemsExact(candidates) {
    if (!candidates || candidates.length === 0) return [];
    function _exactMatch(arr, cands) {
      if (!arr || !arr.length) return [];
      var out = [];
      var seen = {};
      cands.forEach(function(cand) {
        arr.forEach(function(m) {
          var match = m.itemNum === cand || rrNumSame(m.itemNum, cand);
          if (!match) return;
          var key = (m.itemNum || '') + '|' + (m.variation || '') + '|' + (m._tab || '');
          if (seen[key]) return;
          seen[key] = 1;
          out.push(m);
        });
      });
      return out;
    }
    if (typeof state !== 'undefined' && state.masterData && state.masterData.length) {
      var current = _exactMatch(state.masterData, candidates);
      if (current.length) return _rrFilterHits(current);
    }
    // v0.9.971: shared full-catalog rows first; legacy IDB crawl as fallback.
    if (typeof state !== 'undefined' && Array.isArray(state.masterAllRows) && state.masterAllRows.length) {
      return _rrFilterHits(_exactMatch(state.masterAllRows, candidates));
    }
    if (typeof REAL_ERA_IDS === 'undefined' || !Array.isArray(REAL_ERA_IDS)) return [];
    if (typeof idbGet !== 'function') return [];
    var curEra = (typeof _currentEra !== 'undefined') ? _currentEra : null;
    for (var i = 0; i < REAL_ERA_IDS.length; i++) {
      var era = REAL_ERA_IDS[i];
      if (era === curEra) continue;
      try {
        var cached = await idbGet('lv_master_cache_' + era);
        if (!cached || !cached.length) continue;
        var hits = _exactMatch(cached, candidates);
        if (hits.length) {
          hits.forEach(function(h) { if (!h._era) h._era = era; });
          return hits;
        }
      } catch(e) {}
    }
    return [];
  }
  // v0.9.640: EXACT matches aggregated across EVERY era (current + IDB caches),
  // so a postwar 6468-25 and a modern reissue can appear side by side.
  // v0.9.1949 — bare 7-digit numbers read in the shot that the catalog knows.
  // At most four are looked up (a carton can print many); UPC-shaped runs are
  // stripped first, the same as every other number. -> [{ raw, mfr }]
  async function _bcSevenDigitInCatalog(text) {
    var clean = _stripUPCs(text || '');
    var nums = [], seen = {}, m, re = /\b\d{7}\b/g;
    while ((m = re.exec(clean)) !== null && nums.length < 4) { if (!seen[m[0]]) { seen[m[0]] = 1; nums.push(m[0]); } }
    var out = [];
    for (var i = 0; i < nums.length; i++) {
      var hits = await _findMasterItemsAllEras([nums[i]]);
      if (hits && hits.length) {
        var mk = rrMakerOf({ row: hits[0] || null });   // 2026-11-03: the row's own maker, never a default
        out.push({ raw: nums[i], mfr: mk });
      }
    }
    return out;
  }
  window._bcSevenDigitInCatalog = function (t) { return _bcSevenDigitInCatalog(t); };   // tests reach it here

  // v0.9.1951 — the closer look read numbers but confirmed none. The ones the
  // catalog knows (the reader already checked each: dbg.inEra / dbg.offEra,
  // "1927690:mpc") become choices, LONGEST first — a 7-digit modern number is
  // a far rarer accident than a 3-digit one — at most RR_PHOTO_ID_CLOSER
  // .maxChoices. -> ['1927690', '2026', …]
  // 2026-11-03 (Mike Caruso's MTH box offered Lionel 105 · 283 · 193 —
  // PLAN_2026-11-03_PHOTO_ID_IPHONE): narrowed = the reader was given a maker
  // (the barcode's) or the screen's filters; then only the numbers INSIDE them
  // are offered, never another maker's (dbg.offEra).
  function _bcCloserChoices(fr, narrowed) {
    var d = (fr && fr.dbg) || {}, seen = {}, out = [];
    [].concat(d.inEra || [], narrowed ? [] : (d.offEra || [])).forEach(function (v, i) {
      var n = String(v || '').split(':')[0].trim();
      if (n && !seen[n]) { seen[n] = 1; out.push({ n: n, i: i }); }
    });
    out.sort(function (a, b) { return (b.n.replace(/\D/g, '').length - a.n.replace(/\D/g, '').length) || (a.i - b.i); });
    return out.slice(0, RR_PHOTO_ID_CLOSER.maxChoices).map(function (o) { return o.n; });
  }
  window._bcCloserChoices = _bcCloserChoices;   // tests reach it here

  async function _findMasterItemsAllEras(candidates) {
    var out = [], seen = {};
    function addAll(arr, era) {
      if (!arr || !arr.length) return;
      candidates.forEach(function (cand) {
        arr.forEach(function (m) {
          var match = m.itemNum === cand || rrNumSame(m.itemNum, cand);
          if (!match) return;
          var e = m._era || era;
          // photoidfix: + the type — Pre-War No. 8's locomotive A and trolley A are two rows, never one
          var key = (m.itemNum || '') + '|' + (m.variation || '') + '|' + (m._tab || '') + '|' + e + '|' + (m.itemType || '');
          if (seen[key]) return;
          seen[key] = 1;
          if (!m._era) m._era = era;
          out.push(m);
        });
      });
    }
    var curEra = (typeof _currentEra !== 'undefined') ? _currentEra : '';
    // v0.9.971: shared full-catalog rows are a superset of masterData + every
    // era cache — one pass, no IDB re-reads. Legacy crawl only pre-index.
    if (typeof state !== 'undefined' && Array.isArray(state.masterAllRows) && state.masterAllRows.length) {
      addAll(state.masterAllRows, '');
      return _rrFilterHits(out);
    }
    if (typeof state !== 'undefined' && state.masterData) addAll(state.masterData, curEra);
    if (typeof REAL_ERA_IDS !== 'undefined' && Array.isArray(REAL_ERA_IDS) && typeof idbGet === 'function') {
      for (var i = 0; i < REAL_ERA_IDS.length; i++) {
        var era = REAL_ERA_IDS[i];
        if (era === curEra) continue;
        try { addAll(await idbGet('lv_master_cache_' + era), era); } catch (e) {}
      }
    }
    return _rrFilterHits(out);
  }
  window._findMasterItemsAllEras = _findMasterItemsAllEras;   // v0.9.738: research typed-lookup searches every era

  // v0.9.1015 (Brad's GM50 lesson): when the photo's answer NAMES the maker,
  // the catalog hit must come from that maker's tab — Lionel 6-8359 (GM50)
  // and Atlas 6-8359 (Western Maryland) are DIFFERENT items, and "first row
  // found" silently picked the wrong one. Re-rank hits so the stated maker
  // wins; falls back to the first hit when no maker is stated or none match.
  function _biPreferMfrHit(hits, mfrName) {
    if (!hits || !hits.length) return null;
    var want = String(mfrName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!want || hits.length < 2) return hits[0];
    for (var i = 0; i < hits.length; i++) {
      var tab = String(hits[i]._tab || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      var eraMfr = '';
      try { eraMfr = String((typeof _manufacturerOfEra === 'function' && _manufacturerOfEra(hits[i]._era)) || '').toLowerCase().replace(/[^a-z0-9]/g, ''); } catch (e) {}
      if ((tab && tab.indexOf(want) === 0) || (eraMfr && (eraMfr === want || want.indexOf(eraMfr) === 0))) return hits[i];
    }
    return hits[0];
  }

  // v0.9.742 (Brad): "i maybe wanting an atlas boxcar that has l&n on it" —
  // the research lookup accepts WORDS, not just numbers. Every-token-must-
  // match scan over itemNum+roadName+description+itemType, across all eras.
  // v0.9.1895 (Brad: "4 trolley" — the 4 was thrown away): a ONE-digit word
  // is kept now (a one-letter word still is not), and a row whose item number
  // IS one of the typed numbers comes first, so "4 trolley" opens on the No. 4
  // instead of whichever 40 trolleys happened to load first. With a typed
  // number the scan reads every row (only the extras stop at the limit) —
  // an early stop could end before the exact number was reached.
  async function _masterTextSearchAllEras(query, limit) {
    limit = limit || 40;
    var toks = String(query || '').toLowerCase().split(/\s+/).filter(function (t) { return t.length >= 2 || /^\d$/.test(t); });
    if (!toks.length) return [];
    var numToks = toks.filter(function (t) { return /^\d/.test(t); });
    var front = [], out = [], seen = {};
    function full() { return numToks.length ? front.length >= limit : out.length >= limit; }
    function scan(arr, era) {
      if (!arr) return;
      for (var i = 0; i < arr.length && !full(); i++) {
        var m = arr[i];
        var num = String(m.itemNum || '').toLowerCase();
        var exact = numToks.indexOf(num) >= 0;
        if (!exact && out.length >= limit) continue;
        var hay = (num + ' ' + (m.roadName || '') + ' ' + (m.description || '') + ' ' + (m.itemType || '')).toLowerCase();
        var ok = true;
        for (var t = 0; t < toks.length; t++) { if (hay.indexOf(toks[t]) < 0) { ok = false; break; } }
        if (!ok) continue;
        var e = m._era || era;
        var key = (m.itemNum || '') + '|' + (m.variation || '') + '|' + (m._tab || '') + '|' + e;
        if (seen[key]) continue;
        seen[key] = 1;
        if (!m._era) m._era = era;
        (exact ? front : out).push(m);
      }
    }
    var curEra = (typeof _currentEra !== 'undefined') ? _currentEra : '';
    // v0.9.971: shared full-catalog rows — one pass over everything.
    if (typeof state !== 'undefined' && Array.isArray(state.masterAllRows) && state.masterAllRows.length) {
      scan(state.masterAllRows, '');
      return front.concat(out).slice(0, limit);
    }
    if (typeof state !== 'undefined' && state.masterData) scan(state.masterData, curEra);
    if (typeof REAL_ERA_IDS !== 'undefined' && Array.isArray(REAL_ERA_IDS) && typeof idbGet === 'function') {
      for (var i = 0; i < REAL_ERA_IDS.length && !full(); i++) {
        var era = REAL_ERA_IDS[i];
        if (era === curEra) continue;
        try { scan(await idbGet('lv_master_cache_' + era), era); } catch (e) {}
      }
    }
    return front.concat(out).slice(0, limit);
  }
  window._masterTextSearchAllEras = _masterTextSearchAllEras;

  // Friendly era name for badges ('mpc' -> its ERAS label when available).
  function _eraLabel(e) {
    if (!e) return '';
    try { if (typeof ERAS !== 'undefined' && ERAS[e]) return ERAS[e].label || ERAS[e].name || String(e); } catch (err) {}
    return String(e);
  }
  // HTML-escape helper for picker rendering.
  function _bcEsc(s) {
    return String(s == null ? '' : s).replace(/[<>"'&]/g, function(c) {
      return {'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c];
    });
  }
  // Build a "view this item" URL — reuse the app's smart helper if present,
  // else fall back to a Lionel.com search.
  function _bcViewUrl(m) {
    try {
      if (typeof _itemExternalLinkURL === 'function') {
        var u = _itemExternalLinkURL(m);
        if (u) return u;
      }
    } catch (e) {}
    var num = rrNumBare((m && m.itemNum) || '');
    return 'https://www.lionel.com/search?query=' + encodeURIComponent(num);
  }

  // ── Robust decode engine (barcode robustness update) ──────────────
  // Native BarcodeDetector works on Android/Chromium but is ABSENT on all
  // iOS/iPadOS browsers (WebKit). ZXing-WASM runs the proven ZXing decoder
  // in the browser as a fallback so iPhones can scan too. Loaded lazily
  // from jsDelivr only when the native API is missing.
  var _zxingMod = null, _zxingLoading = null;
  var _ZXING_ESM = 'https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.0/dist/es/reader/index.js';
  var _ZXING_WASM_BASE = 'https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.0/dist/reader/';
  function _loadZXing() {
    if (_zxingMod) return Promise.resolve(_zxingMod);
    if (_zxingLoading) return _zxingLoading;
    _zxingLoading = import(_ZXING_ESM).then(function (mod) {
      try { mod.setZXingModuleOverrides({ locateFile: function (path) { return (/\.wasm$/.test(path)) ? _ZXING_WASM_BASE + path : path; } }); } catch (e) {}
      _zxingMod = mod; return mod;
    });
    return _zxingLoading;
  }
  // ZXing format names ("EAN13") -> BarcodeDetector-style ("ean_13") so the
  // rest of decodeBarcode() sees one consistent vocabulary.
  function _zxFmtToStd(f) {
    var t = String(f || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    var m = { ean13: 'ean_13', upca: 'upc_a', upce: 'upc_e', ean8: 'ean_8', code128: 'code_128', code39: 'code_39' };
    return m[t] || t;
  }
  // v0.9.783 (contacts hook): decode a QR code from a still canvas — the
  // Contacts card scanner checks for a QR (often a vCard) BEFORE any reading.
  window._decodeQrText = async function (canvas) {
    try {
      if ('BarcodeDetector' in window) {
        try {
          var qDet = new window.BarcodeDetector({ formats: ['qr_code'] });
          var qGot = await qDet.detect(canvas);
          if (qGot && qGot.length && qGot[0].rawValue) return String(qGot[0].rawValue);
        } catch (eN) {}
      }
      var qMod = await _loadZXing();
      var qCtx = canvas.getContext('2d');
      var qImg = qCtx.getImageData(0, 0, canvas.width, canvas.height);
      var qRes = await qMod.readBarcodesFromImageData(qImg, { tryHarder: true, formats: ['QRCode'], maxNumberOfSymbols: 1 });
      if (qRes && qRes.length && qRes[0].text) return String(qRes[0].text);
    } catch (eQ) {}
    return null;
  };


  // ── v0.9.1468 (Brad: "whats the point of me focusing on the end of my box
  // when my camera catches more than what it shows me") — WYSIWYG scanning.
  // The phone sensor is wider than the 4:3 viewfinder, and the old loop
  // scanned the WHOLE sensor — a box sitting invisibly off-screen could get
  // its barcode locked. This detector scans only the center 4:3 region the
  // viewfinder actually displays: the same cover-crop snapFrame() takes.
  var _bcViewCanvas = null, _bcViewCtx = null;
  async function _bcDetectView(video, nativeDetector) {
    var vw = video.videoWidth | 0, vh = video.videoHeight | 0;
    if (!vw || !vh) return [];
    var ar = 4 / 3, cw, ch;
    if (vw / vh > ar) { ch = vh; cw = Math.round(vh * ar); } else { cw = vw; ch = Math.round(vw / ar); }
    if (!_bcViewCanvas) { _bcViewCanvas = document.createElement('canvas'); _bcViewCtx = _bcViewCanvas.getContext('2d', { willReadFrequently: true }); }
    if (_bcViewCanvas.width !== cw) _bcViewCanvas.width = cw;
    if (_bcViewCanvas.height !== ch) _bcViewCanvas.height = ch;
    _bcViewCtx.drawImage(video, Math.round((vw - cw) / 2), Math.round((vh - ch) / 2), cw, ch, 0, 0, cw, ch);
    if (nativeDetector) { try { return await nativeDetector.detect(_bcViewCanvas); } catch (eN) { return []; } }
    var mod = _zxingMod;
    if (!mod) return [];
    var img2 = _bcViewCtx.getImageData(0, 0, cw, ch);
    var res2 = await mod.readBarcodesFromImageData(img2, { tryHarder: true, formats: ['EAN13', 'UPCA', 'EAN8', 'UPCE', 'Code128', 'Code39'], maxNumberOfSymbols: 1 });
    return (res2 || []).filter(function (r) { return r.text; }).map(function (r) { return { rawValue: r.text, format: _zxFmtToStd(r.format) }; });
  }

  // ── Double-verify: read the label on the SAME camera frame and cross-check ──
  // A Lionel UPC only carries 5 digits, so shared-barcode reissues (1931290 /
  // 2031290 …) are ambiguous. Reading the full number printed on the label lets
  // us confirm/auto-resolve. Captures the frame synchronously, then OCRs it.
  // Pre-process a captured frame for OCR: grayscale + contrast-stretch (+ upscale
  // small crops). Big help on low-contrast vintage/colored boxes — blue-on-orange
  // MPC boxes and postwar boxes — where raw Tesseract just sees mush.
  function _bcPreprocessForOCR(src) {
    try {
      var w = src.width | 0, h = src.height | 0;
      if (!w || !h) return src;
      var img = src.getContext('2d').getImageData(0, 0, w, h);
      var d = img.data, i, g, o, mn = 255, mx = 0, omn = 255, omx = 0;
      // v0.9.638: two candidate channels —
      //   gray = plain luminance (right for black-on-white modern labels)
      //   opp  = red-minus-blue opponent channel. Blue ink on an orange box has
      //          nearly the SAME luminance (gray turns it to mush), but red vs
      //          blue separates them hard. Keep whichever channel has more
      //          contrast, so normal boxes are unaffected.
      var gray = new Uint8ClampedArray(w * h);
      var opp  = new Uint8ClampedArray(w * h);
      for (i = 0; i < d.length; i += 4) {
        g = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0;
        o = 128 + ((d[i] - d[i + 2]) >> 1);
        if (o < 0) o = 0; else if (o > 255) o = 255;
        gray[i >> 2] = g;
        opp[i >> 2] = o;
        if (g < mn) mn = g;
        if (g > mx) mx = g;
        if (o < omn) omn = o;
        if (o > omx) omx = o;
      }
      if ((omx - omn) > (mx - mn)) { gray = opp; mn = omn; mx = omx; }
      var range = (mx - mn) || 1;
      var scale = (w < 1000) ? 2 : 1;   // upscale only small crops; keep hi-res OCR fast
      var out = document.createElement('canvas');
      out.width = w * scale; out.height = h * scale;
      var octx = out.getContext('2d');
      var oimg = octx.createImageData(out.width, out.height);
      var od = oimg.data, x, y, sxp, syp, val, p;
      for (y = 0; y < out.height; y++) {
        syp = (y / scale) | 0;
        for (x = 0; x < out.width; x++) {
          sxp = (x / scale) | 0;
          val = ((gray[syp * w + sxp] - mn) * 255 / range) | 0;
          p = (y * out.width + x) * 4;
          od[p] = od[p + 1] = od[p + 2] = val; od[p + 3] = 255;
        }
      }
      octx.putImageData(oimg, 0, 0);
      return out;
    } catch (e) { return src; }
  }
  // v0.9.655: Tier 3 — AI rescue. Sends the current frame/canvas to the AI
  // relay (ai-id.js → Apps Script v1.3 → Gemini) when barcode + local OCR
  // both dead-end. The relay answers in the same labeled format the Lens
  // paste flow uses, so extractIdentifyMetadata() (wizard-photos.js) does
  // ALL the parsing — no new parsing code here.
  // Returns a confirm-card result object, or null. reasonOut ({}) receives
  // the failure reason ('quota' | 'noconsent' | 'hedge' | 'nothing' | 'error').
  // v0.9.1927 (Brad): Auto Read — the paid close look — is a beta feature.
  // Every screen that would take one asks this first, so nobody else sees a
  // "closer look" step that was never going to happen.
  function _bcArOn() { return (typeof rrAutoReadOn === 'function') && !!rrAutoReadOn(); }
  async function _bcAiRescue(source, eraHint, reasonOut, mfrHint) {
    reasonOut = reasonOut || {};
    if (!_bcArOn()) { reasonOut.reason = 'notbeta'; return null; }
    if (typeof aiIdentifyImage !== 'function') { reasonOut.reason = 'error'; return null; }
    try {
      var hints = {};
      if (eraHint && typeof ERAS !== 'undefined' && ERAS[eraHint] && ERAS[eraHint].manufacturer) {
        hints.mfrs = [ERAS[eraHint].manufacturer];
      }
      // v0.9.661: the barcode often already knows the maker (UPC prefix map —
      // 658081=MTH etc.). Hint the AI AND seed the metadata so the maker-aware
      // SKU guard can fire even when the AI omits a manufacturer field.
      if (mfrHint && mfrHint !== 'Unknown' && (!hints.mfrs || !hints.mfrs.length)) hints.mfrs = [mfrHint];
      // v0.9.897: Identify v2 when available (falls back to v1 inside ai-id.js)
      var ai = await ((typeof aiIdentifyImage2 === 'function') ? aiIdentifyImage2(source, hints) : aiIdentifyImage(source, hints));
      if (!ai || !ai.ok) { reasonOut.reason = (ai && ai.reason) || 'error'; return null; }
      var text = (typeof _identifySanitize === 'function') ? _identifySanitize(ai.text) : String(ai.text || '');
      var meta = (typeof extractIdentifyMetadata === 'function') ? extractIdentifyMetadata(text, { mfrHint: (mfrHint && mfrHint !== 'Unknown') ? mfrHint : '' }) : {};
      if (!meta.itemNum) {
        // v0.9.655 (Brad, 2026-07-03): postwar rescue. On postwar boxes the
        // catalog number IS the number on the box/cab, so the honest AI says
        // "no specific catalog number found" but still reports the cab. If
        // that number exists in the master AND the AI's manufacturer agrees
        // with the hit's era (keeps the Weaver-3460 protection: a Weaver box
        // must never auto-match a Lionel master row), offer it — the confirm
        // card gives the user the final say.
        if (meta.cabNum && meta.manufacturer) {
          var cabRaw = String(meta.cabNum);
          var cabLookup = rrNumSpellings(cabRaw);
          var cabHits = await _findMasterItemsAllEras(cabLookup);
          var aiMfr = String(meta.manufacturer).toLowerCase();
          var cabOk = cabHits.filter(function (h) {
            var eraMfr = (typeof ERAS !== 'undefined' && h._era && ERAS[h._era]) ? String(ERAS[h._era].manufacturer || '').toLowerCase() : '';
            return eraMfr && eraMfr === aiMfr;
          });
          // If the AI also read a road name, prefer master rows that agree.
          if (cabOk.length && meta.roadName) {
            var mrn = String(meta.roadName).toLowerCase();
            var pref = cabOk.filter(function (h) {
              var rn = String(h.roadName || '').toLowerCase();
              return rn && (rn.indexOf(mrn) >= 0 || mrn.indexOf(rn) >= 0);
            });
            if (pref.length) cabOk = pref;
          }
          if (cabOk.length) {
            var cm = cabOk[0];
            return { handled: true, itemNum: cm.itemNum, variation: cm.variation || '', masterItem: cm, manufacturer: meta.manufacturer, roadName: (cm.roadName || ''), description: (cm.description || ''), eraTag: (typeof _eraLabel === 'function') ? _eraLabel(cm._era) : '', verifiedNote: '🔍 Box number ' + cabRaw + ' read from the photo', verifiedBy: 'ai', statusMessage: 'Found ' + cm.itemNum + ' — ' + (cm.description || '').substring(0, 40) };
          }
        }
        // v0.9.660: the AI read real details but no valid catalog number (e.g.
        // the MTH guard demoted a cab number). Offer a description-only manual
        // add instead of a dead end — confirm card + manual flow carry the rest.
        var _nmBits = [];
        if (meta.roadName) _nmBits.push(meta.roadName);
        if (meta.subType)  _nmBits.push(meta.subType);
        if (meta.cabNum)   _nmBits.push('#' + meta.cabNum);
        if (_nmBits.length) {
          return { handled: true, itemNum: '', noItemNum: true, variation: '', notInMaster: true, manufacturer: meta.manufacturer || '', labelDescription: _nmBits.join(' '), description: _nmBits.join(' '), aiMeta: meta, verifiedBy: 'ai', statusMessage: 'Read the box — no catalog number visible, adding manually…' };
        }
        reasonOut.reason = meta._hedge ? 'hedge' : 'nothing';
        return null;
      }
      var raw = meta.itemNum;
      var lookup = rrNumSpellings(raw);
      var hits = await _findMasterItemsAllEras(lookup);
      if (hits.length) {
        var m = _biPreferMfrHit(hits, meta.manufacturer) || hits[0];   // v0.9.1015: stated maker wins cross-catalog collisions (Brad's GM50)
        return { handled: true, itemNum: m.itemNum, variation: m.variation || '', masterItem: m, manufacturer: rrMakerOf({ row: m, chosen: meta.manufacturer }), roadName: (m.roadName || ''), description: (m.description || ''), eraTag: (typeof _eraLabel === 'function') ? _eraLabel(m._era) : '', verifiedNote: '🔍 Identified from the photo', verifiedBy: 'ai', statusMessage: 'Found ' + m.itemNum + ' — ' + (m.description || '').substring(0, 40) };
      }
      var descBits = [];
      if (meta.roadName) descBits.push(meta.roadName);
      if (meta.subType)  descBits.push(meta.subType);
      if (meta.cabNum)   descBits.push('#' + meta.cabNum);
      var desc = (meta.description || descBits.join(' ')).trim();
      return { handled: true, itemNum: raw, variation: '', notInMaster: true, manufacturer: meta.manufacturer || '', labelDescription: desc, description: desc, aiMeta: meta, verifiedBy: 'ai', aiGuess: true, statusMessage: 'Read ' + raw + ' — not in our catalog, adding manually…' };
    } catch (e) { reasonOut.reason = 'error'; return null; }
  }


  // ── Decode & route ──
  // Session 167: async because findMasterItems now reads cross-era IDB caches.
  // ══ v0.9.1112 — the self-learning barcode map ════════════════════════════
  // The one authoritative source pairing a physical UPC with an item number
  // is the box in the user's hand. Every confirmed scan that carried a locked
  // barcode saves its pairing; every decode consults the map first. Lives in
  // a 'Barcode Map' tab on the personal sheet (visible, durable, exportable
  // into the master later) with a local cache so lookups are instant.
  // v0.9.1861: the tab is registered as a feature tab where it is born (config.js RR_FEATURE_TABS)
  if (typeof rrFeatureTab === 'function') rrFeatureTab('Barcode Map');
  var _bcMapMem = null;
  function _bcMapNorm(raw) {
    var v = String(raw || '').trim();
    if (/^\d{13}$/.test(v) && v.charAt(0) === '0') v = v.substring(1);   // EAN-13 → UPC-A
    return v;
  }
  async function _bcMapEnsureLoaded() {
    if (_bcMapMem) return _bcMapMem;
    try { _bcMapMem = JSON.parse(localStorage.getItem('rr_bcmap') || '{}') || {}; }
    catch (e) { _bcMapMem = {}; }
    try {
      if (window.state && state.personalSheetId && typeof sheetsGet === 'function') {
        var r = await sheetsGet(state.personalSheetId, "'Barcode Map'!A2:C500");
        ((r && r.values) || []).forEach(function (row) {
          var u = _bcMapNorm(row[0]), n = String(row[1] || '').trim();
          if (!u) return;
          // v0.9.1464: an empty item number is a TOMBSTONE — that UPC's
          // pairing was forgotten on some device; rows apply in order.
          if (n) _bcMapMem[u] = { n: n, m: String(row[2] || '').trim() };
          else delete _bcMapMem[u];
        });
        try { localStorage.setItem('rr_bcmap', JSON.stringify(_bcMapMem)); } catch (e2) {}
      }
    } catch (e3) { /* no tab yet — that is fine, it is created on first learn */ }
    try { _bcPairDrain(); } catch (e4) {}   // v0.9.1113: queued community pairs go when they can
    return _bcMapMem;
  }
  async function _bcMapEnsureTab() {
    try {
      var resp = await fetch('https://sheets.googleapis.com/v4/spreadsheets/' + state.personalSheetId + ':batchUpdate', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests: [{ addSheet: { properties: { title: 'Barcode Map', tabColor: { red: 0.2, green: 0.55, blue: 0.35 } } } }] }),
      });
      if (resp.ok) {
        await sheetsUpdate(state.personalSheetId, "'Barcode Map'!A1:E1",
          [['UPC / Barcode', 'Item Number', 'Manufacturer', 'Learned On', 'How']]);
      }
      // not ok = tab already exists — exactly what we want
    } catch (e) { /* fail-quiet; the local cache still works */ }
  }
  async function rrBcMapLearn(rawBc, itemNum, mfr, how, inMaster) {
    try {
      var upc = _bcMapNorm(rawBc);
      itemNum = String(itemNum || '').trim();
      if (!upc || upc.length < 6 || !itemNum) return;
      var m = await _bcMapEnsureLoaded();
      // v0.9.1113: the community share happens whether or not this device
      // already knew the pairing locally — dedup lives in the queue.
      _bcPairShare(upc, itemNum, mfr, inMaster !== false, how);
      if (m[upc] && m[upc].n === itemNum) return;      // already known
      m[upc] = { n: itemNum, m: String(mfr || '') };
      try { localStorage.setItem('rr_bcmap', JSON.stringify(m)); } catch (e0) {}
      if (!(window.state && state.personalSheetId && typeof sheetsAppend === 'function')) return;
      await _bcMapEnsureTab();
      await sheetsAppend(state.personalSheetId, "'Barcode Map'!A1",
        [[upc, itemNum, String(mfr || ''), rrToday(), String(how || 'scan')]]);
      console.log('[bcmap] learned', upc, '\u2192', itemNum);
    } catch (e) { console.warn('[bcmap] could not save the pairing', e && e.message); }
  }
  window.rrBcMapLearn = rrBcMapLearn;

  // ── v0.9.1464 (Brad's Lionel/MTH cross-learn): a pairing is only worth
  // keeping when the item number could actually BELONG to that barcode.
  // His MTH 30-7099 got saved against a LIONEL UPC (023922…84631 = 6-84631)
  // because the camera's held lock outlived the box it came from; from then
  // on the Lionel box "matched" the MTH flat car, checkmark and all.
  // Rule: a known-prefix UPC that decodes to real candidates may only learn
  // a number matching one of them. Unknown prefixes (MTH & co., whose UPCs
  // encode nothing) still learn freely — that is the map's whole point.
  function _bcLearnAllowed(rawBc, itemNum) {
    try {
      var upc = _bcMapNorm(rawBc);
      if (!/^\d{12}$/.test(upc)) return true;      // not a plain UPC — nothing to cross-check
      var info = UPC_PREFIXES[upc.substring(0, 6)];
      if (!info || !info.parse) return true;
      var cands = (info.parse(upc) || {}).itemNumCandidates || [];
      if (!cands.length) return true;               // parser decodes nothing (MTH & co.)
      var want = rrNumBare(itemNum || '').toLowerCase();
      // v0.9.1914 (Brad's Lionel 2533502, box barcode 0 23922 06597 1): a
      // modern 7-digit Lionel number is never inside its UPC — the barcode
      // carries a Lionel stock code — so there is nothing to cross-check and
      // the pairing is exactly what the catalog is missing.
      if (info.mfr === 'Lionel' && /^\d{7}$/.test(want)) return true;
      return cands.some(function (c) {
        return rrNumBare(c || '').toLowerCase() === want;
      });
    } catch (e) { return true; }
  }

  // v0.9.1464: forget a bad pairing — local cache now, sheet by tombstone
  // (a row with an EMPTY item number; the loader treats it as a delete), so
  // the fix survives reinstalls and reaches other signed-in devices.
  async function rrBcMapForget(rawBc) {
    try {
      var upc = _bcMapNorm(rawBc);
      if (!upc) return;
      var m = await _bcMapEnsureLoaded();
      delete m[upc];
      try { localStorage.setItem('rr_bcmap', JSON.stringify(m)); } catch (e0) {}
      if (window.state && state.personalSheetId && typeof sheetsAppend === 'function') {
        await _bcMapEnsureTab();
        await sheetsAppend(state.personalSheetId, "'Barcode Map'!A1",
          [[upc, '', '', rrToday(), 'forgotten']]);
      }
      console.log('[bcmap] forgot', upc);
    } catch (e) { console.warn('[bcmap] could not forget the pairing', e && e.message); }
  }
  window.rrBcMapForget = rrBcMapForget;

  // ── v0.9.1113 — community sharing of pairings (Brad: "make sure when users
  // take a pic with a barcode and enter an item that we don't have in the
  // master it submits through our community share deal to our sheet").
  // Respects the Vault opt-in. Queued locally and drained through vaultPost,
  // so nothing is lost while the Vault backend learns the new message type —
  // and nothing is ever sent for users who have not opted in.
  function _bcPairQueue() {
    try { return JSON.parse(localStorage.getItem('rr_bcpair_q') || '[]') || []; }
    catch (e) { return []; }
  }
  function _bcPairQSave(q) {
    try { localStorage.setItem('rr_bcpair_q', JSON.stringify(q.slice(-200))); } catch (e) {}
  }
  function _bcPairShare(upc, itemNum, mfr, inMaster, how) {
    try {
      if (typeof vaultIsOptedIn !== 'function' || !vaultIsOptedIn()) return;
      var q = _bcPairQueue();
      if (!q.some(function (x) { return x.u === upc && x.n === itemNum; })) {
        q.push({ u: upc, n: itemNum, m: String(mfr || ''), im: inMaster ? 1 : 0,
                 h: String(how || 'scan'), d: rrToday() });
        _bcPairQSave(q);
      }
      _bcPairDrain();
    } catch (e) {}
  }
  async function _bcPairDrain() {
    try {
      if (typeof vaultIsOptedIn !== 'function' || !vaultIsOptedIn()) return;
      if (typeof vaultPost !== 'function') return;
      var q = _bcPairQueue();
      if (!q.length) return;
      var token = (typeof vaultGetToken === 'function') ? vaultGetToken() : '';
      var r = await vaultPost({ action: 'barcode_pair', token: token, pairs: q });
      if (r && (r.ok || r.success || r.status === 'ok')) {
        _bcPairQSave([]);
        console.log('[bcmap] shared ' + q.length + ' pairing(s) with the community sheet');
      }
      // any other answer: the backend does not know this action yet — the
      // queue holds and retries on the next scan or app load.
    } catch (e) {}
  }
  window._bcPairDrain = _bcPairDrain;

  async function decodeBarcode(bc, eraHint) {
    const raw = (bc.rawValue || '').trim();
    const fmt = bc.format;

    // ── v0.9.1465 (Brad: "we should scan the item, it find it, we take a
    // picture, we crop the picture and move on") — the learned map is NO
    // LONGER CONSULTED during a scan. v1112 let remembered pairings outrank
    // real decoding, and one bad save (the 30-7099 poisoning) made every
    // later scan of that barcode wrong, checkmark and all. Every scan is now
    // judged fresh on what is in front of the camera: barcode decode →
    // printed number → AI/manual. Confirmed pairings are still RECORDED
    // (rrBcMapLearn below, with the v1464 impossible-pairing guard) into the
    // Barcode Map tab + community queue — review data for the master
    // catalog. Recording, not recalling.

    // UPC-A: 12 digits
    if ((fmt === 'upc_a' || fmt === 'ean_13') && /^\d{12,13}$/.test(raw)) {
      // Normalize EAN-13 with leading 0 → UPC-A
      const upc12 = raw.length === 13 && raw.startsWith('0') ? raw.substring(1) : raw;
      if (upc12.length !== 12) {
        return { handled: true, error: 'bad_length', statusMessage: 'Non-standard barcode length.' };
      }
      const prefix = upc12.substring(0, 6);
      const info = UPC_PREFIXES[prefix];
      // v0.9.1719: the catalog's own barcode column. Called ONLY from the
      // points below where the fresh decode has already failed to name an
      // item — never ahead of one. Returns a result, or null to carry on to
      // the manual-entry answer that was there before.
      // v0.9.1954: `onlyMfr` keeps the hits to the maker the prefix proved
      // (a Lionel box can only be a Lionel row), so a stray pairing on
      // another maker's tab can never answer for it.
      const _catalogUpcHit = async function (onlyMfr) {
        let hits = await findMasterByUpc(upc12, raw);
        if (onlyMfr) {
          const _want = _bcMfrKey(onlyMfr);
          hits = hits.filter(function (m) { return _bcRowIsMfr(m, _want); });
        }
        if (!hits.length) return null;
        const mfrOf = function (m) {
          return String((m && (m.manufacturer || m.maker)) || (info && info.mfr) || '');
        };
        if (hits.length === 1) {
          const m = hits[0];
          return {
            handled: true, rawBarcode: raw, format: fmt, upc: upc12,
            manufacturer: mfrOf(m), itemNum: m.itemNum, variation: m.variation || '',
            masterItem: m, byCatalogUpc: true,
            isSet: String(m.itemType || '').toLowerCase() === 'set',
            statusMessage: 'Found ' + m.itemNum + ' — matched on the barcode in your catalog',
          };
        }
        return {
          handled: true, rawBarcode: raw, format: fmt, upc: upc12,
          manufacturer: mfrOf(hits[0]), multipleMatches: true, candidates: hits,
          byCatalogUpc: true,
          statusMessage: hits.length + ' catalog items carry this barcode — pick the right one',
        };
      };
      if (info && info.mfr === 'Lionel') {
        // v0.9.1954 (Brad, 2026-10-15: "yes" — an exact barcode match wins).
        // For a Lionel box the "decode" below is not a real reading: it takes
        // the five digits inside the barcode and GUESSES 6-XXXXX / XXXXX. A
        // modern 7-digit item's barcode does not carry its number at all
        // (2533502 is 0 23922 06597 1), so the guess can land on an older
        // 6-XXXXX item that merely shares five digits. Since Master Version
        // 2.47 the catalog's "UPC / Barcode" column carries the MAKER's own
        // barcode for 1,978 modern Lionel items (checked: Lionel prefix,
        // check digit, one item per listing). An exact match there is a
        // fact about this box, so it is asked FIRST — Lionel rows only.
        // Unchanged: the learned Barcode Map is still never consulted during
        // a scan (v1465, "recording, not recalling"), and every other maker
        // still reaches the column only after its own decode has failed.
        const _lionelExact = await _catalogUpcHit('Lionel');
        if (_lionelExact) return _lionelExact;
        const parsed = info.parse(upc12);
        // v0.9.1605(a): the prefix proved the maker — hand it to the lookup
        // so a last-5 guess can never wander into another maker's catalog.
        const matches = await findMasterItems(parsed.itemNumCandidates, info.mfr);
        if (matches.length === 1) {
          const master = matches[0];
          return {
            handled: true,
            rawBarcode: raw,
            format: fmt,
            upc: upc12,
            manufacturer: 'Lionel',
            itemNum: master.itemNum,
            variation: master.variation || '',
            masterItem: master,
            statusMessage: 'Found ' + master.itemNum + ' — ' + (master.description || '').substring(0, 40),
            isSet: String(master.itemType || '').toLowerCase() === 'set',
          };
        }
        if (matches.length > 1) {
          // Scanned 5 digits match several items — let the user pick.
          return {
            handled: true,
            rawBarcode: raw,
            format: fmt,
            upc: upc12,
            manufacturer: 'Lionel',
            multipleMatches: true,
            candidates: matches,
            code5: parsed.code5,
            statusMessage: matches.length + ' possible matches — pick the right one',
          };
        }
        // Lionel prefix but not in master — the catalog's barcode column was
        // already asked above (v0.9.1954), so straight to manual entry.
        // offer manual entry with item# pre-filled
        return {
          handled: true,
          rawBarcode: raw,
          format: fmt,
          upc: upc12,
          manufacturer: 'Lionel',
          itemNum: rrNumFull(parsed.code5),
          variation: '',
          notInMaster: true,
          statusMessage: 'Lionel item ' + rrNumFull(parsed.code5) + ' not in our catalog. Adding manually…',
        };
      }
      // v0.9.1719: no decode exists for these prefixes at all, so the
      // catalog's barcode column is the only thing that can name the item.
      const _otherByUpc = await _catalogUpcHit();
      if (_otherByUpc) return _otherByUpc;
      if (info) {
        // Non-Lionel known manufacturer — Phase 2
        return {
          handled: true,
          rawBarcode: raw,
          format: fmt,
          upc: upc12,
          manufacturer: info.mfr,
          phase2: true,
          statusMessage: info.mfr + ' barcodes come in Phase 2. Type the item# manually.',
        };
      }
      // Unknown prefix entirely
      return {
        handled: true,
        rawBarcode: raw,
        format: fmt,
        upc: upc12,
        manufacturer: 'Unknown',
        unknownPrefix: true,
        statusMessage: 'Unknown barcode prefix ' + prefix + '. Type the item# manually.',
      };
    }

    // Code 128 / Code 39 — likely MTH SKU like "10-1035", "30-1056", "40-1035"
    if ((fmt === 'code_128' || fmt === 'code_39') && /^\d{2}-\d{3,5}(-\d+)?$/.test(raw)) {
      const master = await findMasterItem([raw]);
      if (master) {
        return {
          handled: true,
          rawBarcode: raw,
          format: fmt,
          upc: '',
          manufacturer: 'MTH',
          itemNum: master.itemNum,
          variation: master.variation || '',
          masterItem: master,
          statusMessage: 'Found ' + master.itemNum,
          isSet: String(master.itemType || '').toLowerCase() === 'set',
        };
      }
      return {
        handled: true,
        rawBarcode: raw,
        format: fmt,
        upc: '',
        manufacturer: 'MTH',
        itemNum: raw,
        notInMaster: true,
        statusMessage: 'MTH ' + raw + ' not in catalog. Adding manually…',
      };
    }

    // Unrecognized format / content — keep scanning
    return { handled: false, statusMessage: 'Barcode seen but not recognized — hold steady…' };
  }

  // ── Candidate picker (Session 154) — shown when a scanned 5-digit code
  //    matches multiple master items. Resolves to the chosen master row,
  //    or null if the user cancels. ──
  window.showCandidatePicker = function (c, s, o) { return showCandidatePicker(c, s, o); };   // v0.9.742: research multi-match uses the same picker
  // photoidfix (2026-11-11): popts.thingsOnly = "Which item is it?" — one row per
  // genuinely different thing (maker / catalog / box vs item), no variations: the
  // variation is chosen ONCE, on the Add screen's variation step, where the
  // differences show.
  function showCandidatePicker(candidates, scanResult, popts) {
    var _things = !!(popts && popts.thingsOnly);
    return new Promise(function(resolve) {
      var overlay = document.createElement('div');
      overlay.id = 'barcode-candidate-overlay';
      overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.92);z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:1rem';
      var rowsHtml = candidates.map(function(m, idx) {
        var yr   = String(m.yearProd || m.yearMade || '');
        if (/^\d{4}-\d{2}-\d{2}/.test(yr)) yr = yr.slice(0, 4);   // Sheets datetime artifact
        var meta = [_eraLabel(m._era), yr, m.roadName || '', m.itemType || ''].filter(Boolean).map(_bcEsc).join(' &middot; ');
        var desc = _bcEsc(String(m.description || '').substring(0, 70));
        var url  = _bcViewUrl(m);
        // v0.9.1296 (request #19, Brad: variation + section tag). Five
        // identical choices meant the picker rendered NONE of the columns
        // that differ between same-number rows: the variation letter, the
        // variation description, and which catalog section the row lives in
        // (a box or paper sibling looked exactly like the item itself).
        // The section tag derives from the row's _tab ("Lionel PW - Boxes"
        // → BOX); the plain Items section wears no tag.
        var _variBits = [];
        if (m.variation) _variBits.push('Var. ' + m.variation + (typeof rrKwSuffix === 'function' ? rrKwSuffix(rrKwTag(m)) : ''));
        // photoidfix (2026-11-11, Brad's Marx 666: "no way of see the differences"):
        // catalog rows carry the variation's words as varDesc — the old varDetail
        // name was never filled, so every row read the same. Shown without the
        // description it repeats ("Die-cast … — (A) Smoke exhausts at cylinders").
        var _vd = String(m.varDesc || m.varDetail || '');
        var _dsc = String(m.description || '');
        if (_dsc && _vd.indexOf(_dsc) === 0) _vd = _vd.slice(_dsc.length).replace(/^\s*[\u2014\-:,]\s*/, '');
        if (_vd) _variBits.push(_vd.substring(0, 90));
        var vari = _variBits.join(' — ');
        var _secName = String(m._tab || '').split(' - ').pop().trim().toLowerCase();
        var _SEC_TAGS = { items: '', boxes: 'BOX', paper: 'PAPER', catalogs: 'CATALOG', sets: 'SET',
                          companions: 'COMPANION', 'instruction sheets': 'INSTR SHEET',
                          'service tools': 'SERVICE TOOL' };
        var _secTag = Object.prototype.hasOwnProperty.call(_SEC_TAGS, _secName)
          ? _SEC_TAGS[_secName] : (_secName ? _secName.toUpperCase() : '');
        // v0.9.1152: an off-filter row is never presented as a normal choice.
        // It sits below a divider, dimmed and dashed, and says which era it came
        // from and that picking it switches era — so nothing outside the filter
        // can be taken by accident (Brad: "only offer what i filter").
        var _off = !!m._offEra;
        var _firstOff = _off && (idx === 0 || !candidates[idx - 1]._offEra);
        // v0.9.1780: the same divider idiom for the maker the barcode proved.
        // Rows below it stay tappable — demoted, not deleted — but the list no
        // longer presents three makers as equal guesses.
        var _firstOther = !!m._otherMfr && (idx === 0 || !candidates[idx - 1]._otherMfr);
        // v0.9.1780: ONE divider builder, two callers. The second divider was
        // written as a copy of the first and pushed barcode.js three colour
        // literals over its ratchet — which is the ratchet doing its job.
        // Sharing it puts the file BELOW where it started.
        return _bcDivider(_firstOther, 'Other makers with this number')
          + _bcDivider(_firstOff, 'Outside your filter')
          + '<div class="bc-cand" data-idx="' + idx + '" '
          + 'style="display:flex;align-items:center;gap:0.6rem;padding:0.7rem 0.8rem;border-radius:10px;'
          + (_off ? 'background:#1a1a1a;border:1px dashed #555;opacity:0.82;' : 'background:#222;border:1px solid #444;')
          + 'cursor:pointer;margin-bottom:0.5rem">'
          + '<div style="flex:1;min-width:0">'
          +   '<div style="font-weight:700;color:' + (_off ? '#c8b88a' : '#fff') + ';font-size:0.95rem">' + _bcEsc(m.itemNum)
          +     (_secTag ? ' <span style="display:inline-block;font-size:0.66rem;font-weight:700;letter-spacing:0.04em;padding:0.1rem 0.45rem;border-radius:999px;border:1px solid #3a6ea5;color:#9ecbff;vertical-align:1px">' + _bcEsc(_secTag) + '</span>' : '')
          +   '</div>'
          +   (_off ? '<div style="font-size:0.72rem;color:#e8a020;margin-top:0.1rem">in ' + _bcEsc(m._offEraLabel || m._offEra) + ' &mdash; choosing this switches era</div>' : '')
          +   (meta ? '<div style="font-size:0.8rem;color:#aaa;margin-top:0.1rem">' + meta + '</div>' : '')
          +   ((vari && !_things) ? '<div style="font-size:0.78rem;color:#ffd27d;margin-top:0.15rem">' + _bcEsc(vari) + '</div>' : '')   // photoidfix: "Which item is it?" shows no variations
          +   ((typeof rrCatalogStatusChip === 'function') ? rrCatalogStatusChip(m, { block: true, onDark: true }) : '')   // v0.9.1873
          +   (desc ? '<div style="font-size:0.78rem;color:#888;margin-top:0.1rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + desc + '</div>' : '')
          +   (m._descMatch ? '<div style="font-size:0.72rem;color:#e8a020;margin-top:0.1rem">matched in the description — possible reissue</div>' : '')
          +   (m._labelRead ? '<div style="font-size:0.72rem;color:#a6e87e;margin-top:0.1rem">read from the printed label — most likely match</div>' : '')
          + '</div>'
          + '<a href="' + _bcEsc(url) + '" target="_blank" rel="noopener" class="bc-view" '
          +   'style="flex-shrink:0;padding:0.4rem 0.7rem;border-radius:8px;background:#333;border:1px solid #555;'
          +   'color:#9ecbff;font-size:0.78rem;text-decoration:none;white-space:nowrap">View &#8599;</a>'
          + '</div>';
      }).join('');
      // v0.9.638: "None of these" escape hatch. Older boxes (e.g. a 2012 6-30190)
      // share their 5 barcode digits with modern 7-digit reissues that ARE in the
      // master — while the older item itself may not be. Offer the classic-form
      // number so the user isn't forced into a wrong pick or a dead-end Cancel.
      var _noneNum = String((scanResult && scanResult.code5) || '');
      if (_noneNum && /^\d{4,6}$/.test(_noneNum)) _noneNum = rrNumFull(_noneNum);
      var noneHtml = _noneNum
        ? '<div id="bc-cand-none" style="display:flex;align-items:center;gap:0.6rem;padding:0.7rem 0.8rem;border-radius:10px;'
          + 'background:rgba(58,110,165,0.14);border:1px dashed #3a6ea5;cursor:pointer;margin-bottom:0.5rem">'
          + '<div style="flex:1;min-width:0">'
          +   '<div style="font-weight:700;color:#cfe3ff;font-size:0.92rem">None of these — my box is ' + _bcEsc(_noneNum) + '</div>'
          +   '<div style="font-size:0.78rem;color:#9ecbff;margin-top:0.1rem">Not in the catalog yet — you\'ll fill in the details manually.</div>'
          + '</div></div>'
        : '';
      // v0.9.894 (Brad): in RESEARCH the list can be all wrong-maker matches
      // (his 30-9043 read surfaced only MTH entries for a Lionel item) — give
      // an escape back to the search screen where the Maker/Era filters live.
      if (window._researchActive) {
        var _rsNum = _bcEsc(String((scanResult && scanResult.itemNum) || (scanResult && scanResult.code5) || ''));
        noneHtml += '<div id="bc-cand-refine" style="display:flex;align-items:center;gap:0.6rem;padding:0.7rem 0.8rem;border-radius:10px;'
          + 'background:rgba(139,142,148,0.12);border:1px dashed #8b8e94;cursor:pointer;margin-bottom:0.5rem">'
          + '<div style="flex:1;min-width:0">'
          +   '<div style="font-weight:700;color:#cfe3ff;font-size:0.92rem">None of these — search again with Maker &amp; Era filters</div>'
          +   '<div style="font-size:0.78rem;color:#9ecbff;margin-top:0.1rem">Wrong maker in this list? Refine the search instead of guessing.</div>'
          + '</div></div>';
      }
      overlay.innerHTML = ''
        + '<div style="width:100%;max-width:520px;display:flex;flex-direction:column;gap:0.6rem">'
        // v0.9.712 (Brad): this picker serves TWO sources — a scanned barcode
        // (code5 digits) and a PRINTED number read from lettering (itemNum).
        // The old text assumed barcode and rendered "The barcode ends in —".
        +   '<div style="color:#fff;font-family:var(--font-head,sans-serif);font-size:1.1rem;text-align:center">'
        +     (_things ? _bcEsc(RR_PHOTO_ID_CHOICE.thingsTitle) : ((scanResult && scanResult.code5) ? 'Which one did you scan?' : 'Which one is yours?')) + '</div>'
        +   '<div style="color:#aaa;font-size:0.8rem;text-align:center">'
        +     (_things ? (_bcEsc(RR_PHOTO_ID_CHOICE.thingsSub).replace('{num}', '<strong style="color:#ffd27d">' + _bcEsc((scanResult && (scanResult.itemNum || scanResult.code5)) || '') + '</strong>') + ' ')
          :   (scanResult && scanResult.code5)
              ? ('The barcode ends in <strong style="color:#ffd27d">' + _bcEsc(scanResult.code5) + '</strong> &mdash; these items all share those digits. ')
              : ('The number <strong style="color:#ffd27d">' + _bcEsc((scanResult && scanResult.itemNum) || '') + '</strong> '   // photoid666: the count is said, never "several" for one
                 + _bcEsc(((candidates || []).length === 1 ? RR_PHOTO_ID_CHOICE.oneEntry : RR_PHOTO_ID_CHOICE.manyEntries).replace('{n}', String((candidates || []).length))) + ' '))
        +     (_things ? '' : 'Tap the right one, or use View to check a photo.') + '</div>'
        +   ((scanResult && scanResult.cautionHtml) ? '<div style="color:#ffb27d;font-size:0.8rem;text-align:center">&#9888; ' + _bcEsc(scanResult.cautionHtml) + '</div>' : '')
        +   '<div style="overflow-y:auto;max-height:58vh;max-height:58dvh;margin-top:0.3rem">' + rowsHtml + noneHtml + '</div>'
        +   '<button id="bc-cand-cancel" style="padding:0.8rem;border-radius:10px;border:1px solid #444;background:#222;color:#eee;font-size:0.95rem;font-family:inherit;cursor:pointer">Cancel</button>'
        + '</div>';
      document.body.appendChild(overlay);
      if (window.BackStack && BackStack.wire) BackStack.wire(overlay); // v0.9.807 TODO-012: device Back closes this pop-up
      var _noneEl = overlay.querySelector('#bc-cand-none');
      if (_noneEl) _noneEl.addEventListener('click', function() {
        overlay.remove();
        resolve({ __notInList: true, itemNum: _noneNum });
      });
      var _refineEl = overlay.querySelector('#bc-cand-refine');
      if (_refineEl) _refineEl.addEventListener('click', function() {
        var _rq = String((scanResult && scanResult.itemNum) || '');
        overlay.remove();
        resolve(null);   // caller treats as cancel; we reopen the search screen
        setTimeout(function() {
          if (typeof window.openResearch === 'function') {
            window.openResearch();
            // Pre-fill the typed-lookup box with the number so only the
            // Maker/Era dropdowns need touching.
            var tries = 0;
            var t = setInterval(function() {
              tries++;
              var q = document.getElementById('bi-quick');
              if (q) { q.value = _rq; try { q.focus(); } catch (eF) {} clearInterval(t); }
              if (tries > 20) clearInterval(t);
            }, 200);
          }
        }, 120);
      });
      overlay.querySelectorAll('.bc-cand').forEach(function(el) {
        el.addEventListener('click', function() {
          var idx = parseInt(el.getAttribute('data-idx'), 10);
          overlay.remove();
          resolve(candidates[idx] || null);
        });
      });
      // View links open in a new tab without selecting the row.
      overlay.querySelectorAll('.bc-view').forEach(function(a) {
        a.addEventListener('click', function(ev) { ev.stopPropagation(); });
      });
      overlay.querySelector('#bc-cand-cancel').addEventListener('click', function() {
        overlay.remove();
        resolve(null);
      });
    });
  }



  // ══════════════════════════════════════════════════════════════════
  // The label reader (Tesseract.js, loaded on first use) and the item-number
  // patterns — stage 2 of the one reader. (Session 168's separate label
  // scanner screen was retired in v0.9.1977.)
  // ══════════════════════════════════════════════════════════════════
  var _tesseractLoadingPromise = null;
  window._ensureTesseract = function () { return _ensureTesseract(); };   // contacts hook: business-card OCR
  function _ensureTesseract() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (_tesseractLoadingPromise) return _tesseractLoadingPromise;
    _tesseractLoadingPromise = new Promise(function(resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';  // v0.9.1408: pinned exact (was @5 — a floating major that could swap the OCR engine under us on any load)
      s.async = true;
      s.onload = function() { resolve(window.Tesseract); };
      s.onerror = function() { reject(new Error('Failed to load Tesseract.js')); };
      document.head.appendChild(s);
    });
    return _tesseractLoadingPromise;
  }

  // Session 169: tightened item-number patterns to require KNOWN
  // manufacturer prefixes. The previous version matched any \d{2}-\d{3,5}
  // group which caught dates, prices, page numbers, and fragments of UPCs.
  // Each pattern now requires a real prefix that maps to a real catalog.
  var ITEM_PATTERNS = [
    // RMT — always starts with the RMT marker
    { re: /\bRMT[\s\-]\d{3,5}(?:[\s\-]\d{1,4})?\b/g,         mfr: 'RMT' },
    // K-Line — covers K90002, K643401, K-7502, K-26002, K617-1055, K70-7507,
    //   K4650- 40001 (dash+space), K6434A (trailing letter), K-3810-09135 (two-dash).
    //   Trailing (?!...\d{2}[A-Za-z]) rejects proof-of-purchase codes like K3400-98DC.
    { re: /\bK(?:[\s\-]?\d{2,6})(?:[\s\-]+\d{3,6})*[A-Z]{0,2}\b(?![\s\-]*\d{2}[A-Za-z])/gi, mfr: 'K-Line' },
    // Lionel — starts with "6-" or "6 ", followed by 4-6 digits
    { re: /\b6[\s\-]\d{4,6}\b/g,                                  mfr: 'Lionel' },
    // MTH — known scale-line prefixes 10/20/30/40/50/60/70/80/90, then 4-5 digits, optional -N or trailing letter
    { re: /\b(?:1[01]|[2-9]0)[\s\-]\d{4,5}(?:-\d{1,3}|[A-Za-z])?\b/g, mfr: ''       },
    // Menards Gold Line — 275-XXXX or 279-XXXX (per Brad's samples)
    { re: /\b(?:275|279)[\s\-]\d{4}\b/g,                          mfr: 'Menards'},
    // Postwar/vintage bare "No. ####" (v0.9.638) — postwar Lionel boxes print
    // "SCENIC SET No. 920", "NO. 6464-425", "No. 2343W" with no "Item" wording.
    // Requires the period after No so plain English "no 4" never matches.
    // 2-5 digits + optional -suffix + optional trailing letters (2046W, 6464-425).
    { re: /\b[Nn][Oo]\.\s{0,2}([0-9]{2,5}(?:-[0-9]{1,4})?(?:[A-Z]{1,3})?)\b/g, mfr: '', cap: 1 },
    // Generic item-label fallback (Session 180; broadened 2026-07-01) — any box that
    // prints an explicit item label: Atlas "Item #0526-1", Lionel dealer "ITEM:611437",
    // "Item No. 123". Requires a #/:/No separator (so it never grabs "Item UPC").
    // Listed LAST so a specific-maker match above wins the de-dupe.
    { re: /\b(?:Item|ID)\s*(?:No\.?|#|:)\s*([0-9][0-9A-Za-z]*(?:-[0-9A-Za-z]+)*)\b/gi, mfr: '', cap: 1 },
  ];
  // Session 169: strip UPC-shaped digit runs before extracting candidates.
  // UPCs are 12 or 13 digits, often printed with single-digit spacing
  // ("0 23922 36814 0"). Their middle 5 digits often look like a valid
  // item number to a loose regex, so we blank them out.
  function _stripUPCs(text) {
    if (!text) return '';
    // 12-digit (UPC-A) with optional spaces between digits
    text = text.replace(/\b\d[\s]?\d{5}[\s]?\d{5}[\s]?\d\b/g, ' ');
    // 13-digit (EAN-13)
    text = text.replace(/\b\d[\s]?\d{6}[\s]?\d{5}[\s]?\d\b/g, ' ');
    // Plain 10+ consecutive digits (continuous strings)
    text = text.replace(/\d{10,}/g, ' ');
    return text;
  }
  function _extractItemNumberCandidates(text) {
    var clean = _stripUPCs(text || '');
    var out = [];
    var seen = {};
    ITEM_PATTERNS.forEach(function(p) {
      var m;
      // Reset lastIndex because the regex objects are reused.
      p.re.lastIndex = 0;
      while ((m = p.re.exec(clean)) !== null) {
        var raw0 = (p.cap && m[p.cap]) ? m[p.cap] : m[0];
        var hit = raw0.replace(/[\s\-]+/g, '-').toUpperCase();
        if (seen[hit]) continue;
        seen[hit] = 1;
        out.push({ raw: hit, mfr: p.mfr });
      }
    });
    // Anchored modern-Lionel bare 7-digit catalog number (e.g. 2133031, 2133032).
    // Gated on Lionel context (incl. VisionLine sub-brand) so cluttered dealer cartons don't
    // spawn stray candidates. (Brad decision 2026-07-01: "Anchored" approach.)
    if (/\bLEGACY\b|\bLIONEL\b|4LIONEL|lionel\.com|\bVISIONLINE\b|\bVISION\b/i.test(clean)) {
      var _l7, _re7 = /\b\d{7}\b/g;
      while ((_l7 = _re7.exec(clean)) !== null) {
        if (!seen[_l7[0]]) { seen[_l7[0]] = 1; out.push({ raw: _l7[0], mfr: 'Lionel' }); }
      }
    }
    // Weaver / Quality Craft G-series (G1088-S) + U-series (U2956SD) catalog #s.
    // Gated on Weaver context. Boxes list several variants (2-rail/3-rail/with-sound)
    // -> each becomes a candidate so the user picks the checked one. (Brad 2026-07-01.)
    if (/\bweaver\b|quality\s+craft/i.test(clean)) {
      var _wre = /\b(?:G\d{3,4}(?:-[A-Z]{1,3})?|U\d{4}[A-Z]{2})\b/g, _wm;
      while ((_wm = _wre.exec(clean)) !== null) {
        var _wh = _wm[0].toUpperCase();
        if (!seen[_wh]) { seen[_wh] = 1; out.push({ raw: _wh, mfr: 'Weaver' }); }
      }
    }
    // RMT / Ready Made Trains / American Railroad Legends (ex-Aristo-Craft) catalog #s.
    // Gated on RMT/ARL context. Leading catalog number is the item number; the
    // #road-number (#12453) stays in the description. Master convention (Brad
    // 2026-07-01): store with an "RMT-" prefix, DROP a trailing letter (96422A ->
    // RMT-96422), KEEP a -numeric suffix (92433-3 -> RMT-92433-3). Matches the 397
    // existing RMT-O rows so the catalog lookup lines up. No regex lookbehind
    // (older mobile Safari lacks it) - check the prior char in JS.
    if (/\bRMT\b|ready\s+made\s+trains|american\s+railroad\s+legends|\bBOPPER\b|\bBEEP\b|aristo/i.test(clean)) {
      var _rre = /\b(9\d{4})([A-Z])?((?:-\d{1,3})?)\b/g, _rm;
      while ((_rm = _rre.exec(clean)) !== null) {
        if (_rm.index > 0 && clean.charAt(_rm.index - 1) === '#') continue;   // road number
        var _rh = ('RMT-' + _rm[1] + _rm[3]).toUpperCase();
        if (!seen[_rh]) { seen[_rh] = 1; out.push({ raw: _rh, mfr: 'RMT' }); }
      }
    }
    // Williams Electric Trains / Williams by Bachmann catalog + stock numbers.
    // Gated strictly on Williams tokens — never bare "Electric Trains", because
    // MTH's full company name is "M.T.H. Electric Trains". (Brad 2026-07-01: capture
    // ONLY the true catalog/stock number.)
    if (/\bWILLIAMS\b|by\s+bachmann|williamstrains|\bW\s+ELECTRIC\s+TRAINS\b/i.test(clean)) {
      // STOCK # CAB120 / STOCK NO. 83212 / STOCK # #3212  (letter-prefixed or plain)
      var _wsr = /\bSTOCK\s*(?:#|NO\.?|NUMBER)\s*#?\s*([A-Z]{0,4}\d{2,6})\b/gi, _wsm;
      while ((_wsm = _wsr.exec(clean)) !== null) {
        var _wsh = _wsm[1].toUpperCase();
        if (!seen[_wsh]) { seen[_wsh] = 1; out.push({ raw: _wsh, mfr: 'Williams' }); }
      }
      // "NO. 5601" / "# 2612-D" — 3-4 digit catalog, optional -letter suffix.
      // The leading (CAB) capture lets us SKIP road numbers like "CAB # 2368".
      // 2-digit series numbers (WAL #60 / CLASSIC FREIGHT CAR NO.60) fail \\d{3,4}
      // on purpose — those stay in the description.
      var _wnr = /(\bCAB\b\s*)?(?:NO\.?|#)\s*(\d{3,4}(?:-[A-Z]{1,2})?)\b/gi, _wnm;
      while ((_wnm = _wnr.exec(clean)) !== null) {
        if (_wnm[1]) continue;            // CAB # #### -> road number, keep in description
        var _wnh = _wnm[2].toUpperCase();
        if (!seen[_wnh]) { seen[_wnh] = 1; out.push({ raw: _wnh, mfr: 'Williams' }); }
      }
    }
    if (out.some(function (c) { return !c.mfr; })) {
      var g = _mfrFromKeywords(clean);
      if (g) out.forEach(function (c) { if (!c.mfr) c.mfr = g; });
    }
    return out;
  }

  // Session 180: guess the maker from words printed on the box, for candidates
  // that came from the generic "Item #" catch (which carries no maker).
  function _mfrFromKeywords(t) {
    t = String(t || '');
    if (/\bATLAS\b/i.test(t)) return 'Atlas';
    if (/\bLIONEL\b/i.test(t)) return 'Lionel';
    if (/\bMTH\b|M\.?T\.?H\./i.test(t)) return 'MTH';
    if (/\bMENARDS\b/i.test(t)) return 'Menards';
    if (/\bK-?LINE\b/i.test(t)) return 'K-Line';
    if (/\bWILLIAMS\b/i.test(t)) return 'Williams';
    if (/\bWEAVER\b|quality\s+craft|bev-?bel/i.test(t)) return 'Weaver';
    if (/\bRMT\b|READY\s*MADE/i.test(t)) return 'RMT';
    return '';
  }


  // ── Description guess from OCR label text (Session 180) ──
  // Pulls the meaningful words off the label (minus the item#, UPC digit-runs,
  // prices and noise) as an EDITABLE starting description for items not yet in
  // the catalog. Rough by design — always shown for confirmation, never trusted.
  // Boilerplate / brand / feature-list / legal lines — never the road-name or
  // car-type we want in a description. Whole line is skipped if it matches.
  var _BC_REJECT = /trademark|reproduced|under\s*licen|licensed|all\s*rights|patent|copyright|©|manufactured|made\s+(and|in)\b|litho|standards?\s+and\s+spec|gateway|corporation|model\s+railroad|accessories|\bfeatures?\b|for\s+ages|\bages?\s+\d|and\s+up\b|assembled|electric\s+trains|rail\s?king|www\.|https?:|\.com\b|set\s+contains|wheels?\s+and\s+axles|die-?cast|couplers?|\bcurves?\b|wheel\s+sets?|needlepoint|paint\s+schemes?|abs\s+bod|scale\s+dimension|(set|unit|car)\s+measures|fast-?angle|operates?\s+on|handrails|brake\s+wheels|proto-?sound|flywheel|transformers|electronic\s+(horn|reverse)|headlight|\bdcru\b|baked\s+enamel|stamped\s+steel|brass\s+trim|\bnickel\b|\bweighs\b|dimensions?:|each\s+car|sliding\s+car\s+door|mounting\s+pad|kadee|qty\s+per\s+case|proof\s+of\s+purchase|rolling\s+stock|master\s+(passenger|line|series|rolling)|premier\s+(locomotive|passenger|rolling)|founders?\s+series|motive\s+power|streamlighting|fully\s+furnished|furnished\s+interior|passenger\s+figures?|extruded\s+alum|legacy\s+(control|railsounds|and\s+bluetooth)|railsounds|electro-?\s?coupler|bluetooth|\blvc\b|minimum\s+curve|sprung\s+trucks|opening\s+doors|all\s+new\s+road|activate\s+sounds|lionel\s+vision\s+line|powerhouse|circuit\s+breaker|over-?current|throttle|whistle\s+steam|fan-?driven|watts?\s+of\s+ac|quality\s+craft|weaver\s+models|door\s+guides|boxcar\s+body|brake\s?wheel|1[\s\-]?800|metal\s+wheels|\baxles\b|layout\s+dimensions|track\s+requirements|pack\s+includes|\bincludes\s*:|\(\d+\s+sections?\)/i;

  // v0.9.1780. A line is a brand wordmark if it is a contiguous run of 4+
  // characters from a maker's name — "IONEL", "LIONE", "TLAS". Four is the
  // floor on purpose: shorter runs ("ION", "MTH" reversed out of another
  // word) start colliding with real description words.
  var _BC_BRANDS = ['lionel', 'atlas', 'mth', 'kline', 'williams', 'weaver',
                    'rmt', 'menards', 'marklin', 'bachmann', 'lgb', 'marx'];
  function _bcIsBrandFragment(tl) {
    var s = String(tl || '').replace(/[^a-z]/g, '');
    if (s.length < 4) return false;
    for (var i = 0; i < _BC_BRANDS.length; i++) {
      if (_BC_BRANDS[i].indexOf(s) >= 0) return true;
    }
    return false;
  }

  function _bcDescGood(l) {
    if (!l) return false;
    if (_BC_REJECT.test(l)) return false;
    var _tl = l.trim().toLowerCase().replace(/[^a-z0-9& ]/g,'').replace(/\s+/g,' ').trim();
    if (/^(atlas|lionel|mth|k-?line|williams|weaver|rmt|menards|locomotive|locomotives|aluminum|heavyweights?|streamlighting|premier|classic|o gauge|o scale|expansion pack|proof of purchase|visionline)$/.test(_tl)) return false;
    // v0.9.1780 (Brad): his CSX hopper came back described as "IONEL" — the
    // LIONEL wordmark off the box front with the L clipped by the crop. The
    // test above is an EXACT match, so one missing character defeated it.
    // A whole line that is a 4+ character run of a maker's name is that
    // maker's wordmark, however OCR mangled its ends. It is never the
    // description of the item inside the box.
    if (_bcIsBrandFragment(_tl)) return false;
    if (l.trim().length <= 22 && /^[\[(]?\s*\d\s*[- ]?\s*rail\b[\s\w\/]*[\])]?$/i.test(l.trim())) return false;
    if (/^#\s*\d{1,6}$/.test(l.trim())) return true;   // bare road-number line (e.g. "#357") kept for the description
    var letters = (l.match(/[a-z]/gi) || []).length;
    var digits = (l.match(/\d/g) || []).length;
    return letters >= 4 && letters >= digits && !/^\$/.test(l) && l.length <= 60;
  }

  // ══ ONE-DIGIT MISREAD RESCUE (v0.9.1780) ══════════════════════════════════
  // [stated] Brad's CSX hopper: the label reads 2542162, the reader said
  // 2642162 — a 5 taken as a 6 — and the card announced it with a green tick
  // and "not in your catalog". The catalog was never asked about anything
  // else, so a typo the app made became a fact it reported.
  //
  // MEASURED AGAINST THE LIVE CATALOG before this was written, because the
  // obvious rule does not survive contact with the data:
  //   Lionel MPC-Modern holds 22,355 item numbers. 2542162 IS there; 2642162
  //   is NOT — and there are **TEN** one-digit neighbours, not one. So "offer
  //   it when exactly one exists" would have stayed silent on the very box
  //   that prompted it.
  //
  // What separates them is the LABEL'S OWN WORDS, which this file already
  // reads. The label says "CSX ACF 4-Bay Centerflow #201582"; the row for
  // 2542162 says CSX · "CSX ACF CenterFlow 4-Bay Covered Hopper 201582".
  // None of the other nine mention CSX, ACF or CenterFlow — they are
  // Lackawanna hoppers, single-sheath boxcars and a malt reefer.
  //
  // So: digit distance proposes, the label's words decide, and when they do
  // not decide clearly we say "not in your catalog" exactly as before. An
  // honest failure beats a confident wrong answer — that is the whole
  // complaint being fixed.

  // Every same-length number one substitution away. 7 digits → 63 strings,
  // which are then looked up EXACTLY through the existing machinery rather
  // than by scanning the catalog: no new search path to keep correct.
  function _bcOneDigitVariants(num) {
    var s = String(num || '');
    if (!/^\d{4,9}$/.test(s)) return [];
    var out = [];
    for (var i = 0; i < s.length; i++) {
      for (var d = 0; d < 10; d++) {
        var c = String(d);
        if (c === s[i]) continue;
        out.push(s.substring(0, i) + c + s.substring(i + 1));
      }
    }
    return out;
  }

  var _BC_STOP = /^(the|and|for|with|from|new|car|cars|set|road|scale|gauge|series|line|rail|train|trains|inc|co|company|no|number)$/;
  function _bcWordKeys(s) {
    var out = {};
    String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').forEach(function (w) {
      if (!w) return;
      if (/^\d+$/.test(w)) { if (w.length >= 4) out[w] = 2; return; }   // a car number is a strong key
      if (w.length < 3 || _BC_STOP.test(w)) return;
      out[w] = 1;
    });
    return out;
  }
  // Shared-word score between the label text and one catalog row.
  function _bcLabelScore(labelText, row) {
    var a = _bcWordKeys(labelText);
    var b = _bcWordKeys((row && (row.roadName || '')) + ' ' + (row && (row.description || '')));
    var score = 0, best = 0;
    Object.keys(a).forEach(function (w) {
      if (!b[w]) return;
      score += a[w];
      if (w.length > best) best = w.length;
    });
    return { score: score, longest: best };
  }

  // v0.9.1781. THE clear-winner rule, in ONE place. Both rescues — the
  // one-digit misread and the words-only search — must answer the same
  // question the same way: at least two shared keys, one of them substantial,
  // and strictly ahead of the runner-up. Otherwise nothing.
  //
  // It lives here because writing it twice defeated its own planted offender:
  // the test removed one copy and the other kept the suite green. A rule
  // worth guarding is a rule worth having once.
  //
  // An honest "couldn't tell" beats a confident wrong answer. That is the
  // complaint this whole path exists to fix.
  function _bcClearWinner(scored) {
    if (!scored || !scored.length) return null;
    var top = scored[0], second = scored[1];
    if (top.score < 2) return null;
    if (top.longest < 4) return null;
    if (second && second.score >= top.score) return null;
    return top.row;
  }

  // ══ NO NUMBER AT ALL: ASK THE CATALOG ABOUT THE WORDS (v0.9.1781) ════════
  // [stated] Brad, same CSX hopper, a later shot: "Lettering: no item number
  // read" and "The free readers couldn't tell". That message is the one shown
  // when the label text WAS read and simply held no item number — "nothing
  // readable" is the other one. So the app had the words off his box, and the
  // maker from the barcode, and never asked the catalog about either.
  //
  // MEASURED AGAINST THE LIVE CATALOG, as with the near-miss rescue:
  //   "201582"      -> 1 row of 22,355   (2542162, his hopper)
  //   "CSX ACF"     -> 2 rows            (…161 and …162, differing ONLY by car number)
  //   "CenterFlow"  -> 8 rows
  // The QUOTED CAR NUMBER is the near-unique key; the words around it are not.
  // So the search is anchored on 4+ digit runs from the label and the words
  // only break the tie — the reverse would scan 22,000 rows to reach eight.
  //
  // CHEAP BY CONSTRUCTION: whole tabs whose maker is not the one the barcode
  // proved are skipped without touching their rows, and within the maker's
  // tabs the test is an indexOf on a short string. A key that matches more
  // than a handful of rows is not a key — the pool is abandoned at 40.
  function _bcLabelDigitKeys(text) {
    var out = [], seen = {};
    String(text || '').replace(/\d{4,}/g, function (m) {
      if (!seen[m]) { seen[m] = 1; out.push(m); }
      return m;
    });
    return out.slice(0, 6);
  }

  async function _bcFindByLabelWords(labelText, mfr) {
    try {
      if (!labelText) return null;
      // _stripUPCs first: the barcode's own digits are not a description key.
      var keys = _bcLabelDigitKeys(_stripUPCs(String(labelText)));
      if (!keys.length) return null;

      var want = _bcMfrKey(mfr);
      var pool = [], tooMany = false;
      function sift(arr, era) {
        if (tooMany || !arr || !arr.length) return;
        for (var i = 0; i < arr.length; i++) {
          var m = arr[i];
          if (!m) continue;
          if (want && !_bcRowIsMfr(m, want)) continue;
          var hay = String(m.description || '') + ' ' + String(m.roadName || '');
          for (var k = 0; k < keys.length; k++) {
            if (hay.indexOf(keys[k]) >= 0) {
              if (!m._era) m._era = era;
              pool.push(m);
              break;
            }
          }
          if (pool.length > 40) { tooMany = true; return; }
        }
      }

      var curEra = (typeof state !== 'undefined' && state.currentEra) || '';
      if (typeof state !== 'undefined' && state.masterAllRows && state.masterAllRows.length) {
        sift(state.masterAllRows, '');
      } else {
        if (typeof state !== 'undefined' && state.masterData) sift(state.masterData, curEra);
        if (typeof REAL_ERA_IDS !== 'undefined' && Array.isArray(REAL_ERA_IDS) && typeof idbGet === 'function') {
          for (var e = 0; e < REAL_ERA_IDS.length && !tooMany; e++) {
            var era = REAL_ERA_IDS[e];
            if (era === curEra) continue;
            try { sift(await idbGet('lv_master_cache_' + era), era); } catch (eIdb) {}
          }
        }
      }
      if (tooMany || !pool.length) return null;

      var scored = pool.map(function (m) {
        var s = _bcLabelScore(labelText, m);
        return { row: m, score: s.score, longest: s.longest };
      }).sort(function (x, y) { return y.score - x.score; });

      return _bcClearWinner(scored);
    } catch (e) { return null; }
  }

  // Returns a single rescued row, or null. Deliberately conservative.
  async function _bcNearMissRescue(printedNum, labelText, mfr) {
    try {
      var variants = _bcOneDigitVariants(printedNum);
      if (!variants.length) return null;
      var hits = await _findMasterItemsAllEras(variants);
      if (!hits || !hits.length) return null;
      // The barcode already proved the maker. A neighbour from another
      // catalog is not a near miss, it is a different product.
      var want = _bcMfrKey(mfr);
      if (want) hits = hits.filter(function (h) { return _bcRowIsMfr(h, want); });
      if (!hits.length) return null;

      var scored = hits.map(function (h) {
        var s = _bcLabelScore(labelText, h);
        return { row: h, score: s.score, longest: s.longest };
      }).sort(function (x, y) { return y.score - x.score; });

      return _bcClearWinner(scored);
    } catch (e) { return null; }
  }

  function _bcDescriptionGuess(text, itemNumRaw) {
    if (!text) return '';
    var t = _stripUPCs(String(text));
    var numRe = null;
    if (itemNumRaw) { try { numRe = new RegExp(String(itemNumRaw).replace(/[-\s]/g, '[-\\s]?'), 'gi'); } catch (e) {} }
    function clean(l) {
      if (numRe) { numRe.lastIndex = 0; l = l.replace(numRe, ' '); }
      return l.replace(/\bItem\s*(No\.?|#)?/gi, ' ')
              .replace(/for\s+ages\s+\d+\s+to\s+adult/gi, ' ')
              .replace(/for\s+ages\s+\d+\s*(and\s+up)?/gi, ' ')
              .replace(/for\s+\d+\s+years?\s+or\s+older/gi, ' ')
              .replace(/\bto\s+adult\b/gi, ' ')
              .replace(/\b[0-9]\s*-?\s*rail\b/gi, ' ')
              .replace(/qty\s+per\s+case.*$/gi, ' ')
              .replace(/www\.[^\s]+|https?:\/\/[^\s]+/gi, ' ')
              .replace(/\S*\/\S+/g, ' ')
              .replace(/\S+\.(webp|jpe?g|png|gif|html?|php|com|net|org)\b/gi, ' ')
              .replace(/1[\s\-]?800[\s\-][A-Z0-9\-]+/gi, ' ')
              .replace(/[™®]/g, '')
              .replace(/[|_~`^]+/g, ' ')
              .replace(/^[\s\-–—:]+/, '').replace(/\s+/g, ' ').trim();
    }
    var lines = t.split(/[\n\r]+/).map(function (l) { return l.replace(/\s+/g, ' ').trim(); });

    // Find the line carrying the item number (or an "Item No/#" label).
    var itemIdx = -1;
    for (var i = 0; i < lines.length; i++) {
      if ((itemNumRaw && lines[i].toUpperCase().indexOf(String(itemNumRaw).toUpperCase()) >= 0) ||
          /\bItem\s*(No\.?|#)/i.test(lines[i])) { itemIdx = i; break; }
    }

    var chosen = [];
    function tryAdd(idx) {
      if (idx < 0 || idx >= lines.length) return false;
      var cl = clean(lines[idx]);
      if (_bcDescGood(cl)) { chosen.push({ idx: idx, txt: cl }); return true; }
      return false;
    }
    if (itemIdx >= 0) {
      tryAdd(itemIdx);                       // same line (Atlas / Lionel: number + desc together)
      var up = itemIdx - 1, mu = 0;          // description usually sits just ABOVE the item line
      while (up >= 0 && chosen.length < 4) { if (tryAdd(up)) mu = 0; else { mu++; if (mu >= 2) break; } up--; }
      var dn = itemIdx + 1, md = 0;          // subtitle sometimes sits just BELOW
      while (dn < lines.length && chosen.length < 4) { if (tryAdd(dn)) md = 0; else { md++; if (md >= 2) break; } dn++; }
    }
    if (!chosen.length) {
      // Fallback: longest good lines anywhere on the label.
      lines.forEach(function (l, idx) { var cl = clean(l); if (_bcDescGood(cl)) chosen.push({ idx: idx, txt: cl }); });
      chosen.sort(function (a, b) { return b.txt.length - a.txt.length; });
      chosen = chosen.slice(0, 3);
    }
    chosen.sort(function (a, b) { return a.idx - b.idx; });   // reading order
    var seen = {}, out = [];
    chosen.forEach(function (o) { var k = o.txt.toLowerCase().replace(/[^a-z0-9]/g, ''); if (k && !seen[k]) { seen[k] = 1; out.push(o.txt); } });
    return out.join(' - ').replace(/\s+/g, ' ').trim().slice(0, 120);
  }


  // v0.9.1016 (Brad): FREE side-by-side compare from the confirm card. The
  // relay fetches the reference page's product photo (no reader, no reads);
  // the overlay shows it beside the collector's own photo and the HUMAN
  // decides. onSame = accept the match (same as pressing "Use this").
  async function _bcRunCompare(card, info, onSame) {
    var btn = card.querySelector('[data-a="verify"]');
    if (btn) { btn.disabled = true; btn.innerHTML = '🔎 Fetching the catalog photo…'; }
    var r = null;
    try { r = await window.rrFetchRefPhoto(info.refLink); } catch (e) { r = { ok: false, reason: 'error' }; }
    if (!card.isConnected) return;
    if (!r || !r.ok) {
      if (btn) {
        var why = r && r.reason;
        btn.disabled = false;
        if (why === 'noref') {
          btn.innerHTML = '🔎 No photo on the reference page — <u>open it instead ↗</u>';
          btn.onclick = function (ev) { ev.stopPropagation(); window.open(info.refLink, '_blank'); };
        } else if (why === 'norelay') {
          btn.innerHTML = '🔎 Compare needs the relay v2.8 update — <u>open the reference page ↗</u>';
          btn.onclick = function (ev) { ev.stopPropagation(); window.open(info.refLink, '_blank'); };
        } else {
          btn.innerHTML = '🔎 Couldn\'t fetch the catalog photo — tap to retry';
        }
      }
      return;
    }
    if (btn) { btn.disabled = false; btn.innerHTML = '🔎 Compare with the catalog photo'; }
    var mine = '';
    try { mine = info._verifySrc.toDataURL('image/jpeg', 0.9); } catch (e) { mine = ''; }
    var ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,0.88);display:flex;align-items:center;justify-content:center;padding:1rem';
    ov.innerHTML =
      '<div class="rr-card" style="max-width:760px;color:var(--text);font-family:var(--font-body)">'
      + '<div style="font-size:0.95rem;font-weight:700;margin-bottom:10px">Same item? <span style="font-family:var(--font-mono);color:var(--t-accent)">' + _bcEsc(info.itemNum || '') + '</span><span style="font-size:0.75rem;color:var(--text-dim,#999);font-weight:400"> — you decide</span></div>'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap">'
      +   '<div style="flex:1;min-width:240px"><div style="font-size:0.7rem;letter-spacing:0.06em;text-transform:uppercase;color:var(--text-dim,#999);margin-bottom:4px">Your photo</div>'
      +     '<div style="border-radius:10px;overflow:hidden;background:#000">' + (mine ? '<img src="' + mine + '" style="width:100%;max-height:300px;object-fit:contain;display:block">' : '<div style="padding:2rem;color:#777">photo unavailable</div>') + '</div></div>'
      +   '<div style="flex:1;min-width:240px"><div style="font-size:0.7rem;letter-spacing:0.06em;text-transform:uppercase;color:var(--text-dim,#999);margin-bottom:4px">Catalog photo <a href="' + _bcEsc(info.refLink) + '" target="_blank" rel="noopener" style="color:#9ecbff;text-transform:none;letter-spacing:0">page ↗</a></div>'
      +     '<div style="border-radius:10px;overflow:hidden;background:#000"><img src="' + r.dataUrl + '" style="width:100%;max-height:300px;object-fit:contain;display:block"></div></div>'
      + '</div>'
      + '<div style="display:flex;gap:8px;margin-top:14px">'
      +   '<button data-c="same" style="flex:2;padding:12px;border-radius:10px;border:2px solid #2ecc71;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 12%, var(--bg-card));color:#c9f5dc;font-weight:600;font-size:0.95rem;cursor:pointer">✓ Same item — use it</button>'
      +   '<button data-c="notit" style="flex:1;padding:12px;border-radius:10px;border:1px solid #e74c3c;background:var(--bg-card);background:color-mix(in srgb, rgb(231,76,60) 10%, var(--bg-card));color:#ffb3a7;font-size:0.9rem;cursor:pointer">✗ Not it</button>'
      +   '<button data-c="back" style="flex:1;padding:12px;border-radius:10px;border:1px solid var(--border,#444);background:none;color:var(--text-mid,#ccc);font-size:0.9rem;cursor:pointer">Back</button>'
      + '</div></div>';
    ov.addEventListener('click', function (e) {
      var el = (e.target && e.target.closest) ? e.target.closest('[data-c]') : null;
      var c = el && el.getAttribute('data-c');
      if (!c) return;
      ov.remove();
      if (c === 'same') { if (typeof onSame === 'function') onSame(); return; }
      if (c === 'notit') {
        // Back on the card — flag the mismatch so the user reaches for
        // Lens / Rescan / Type-it with the facts in view.
        var note = card.querySelector('#bc-dc-result');
        if (!note) {
          note = document.createElement('div');
          note.id = 'bc-dc-result';
          note.style.cssText = 'font-size:0.8rem;margin-top:8px;line-height:1.45';
          if (btn && btn.parentNode) btn.parentNode.insertBefore(note, btn.nextSibling);
        }
        note.style.color = '#ffb27d';
        // photoidfix: name only the ways out that are ON this card (Lens is
        // hidden unless the read was a guess — it told everyone to try it)
        var _ways = [];
        if (card.querySelector('[data-a="lens"]')) _ways.push('🔍 Google Lens');
        if (card.querySelector('[data-a="rescan"]')) _ways.push('Rescan');
        var _mb = card.querySelector('[data-a="manual"]');
        if (_mb) _ways.push(_mb.textContent.trim());
        var _wj = _ways.length > 1 ? _ways.slice(0, -1).join(', ') + ', or ' + _ways[_ways.length - 1] : (_ways[0] || 'Rescan');
        note.textContent = RR_PHOTO_ID_CHOICE.notItHint.replace('{ways}', _wj);
      }
    });
    document.body.appendChild(ov);
    if (window.BackStack && BackStack.wire) BackStack.wire(ov);
  }

  // photoidfix (2026-11-11, Mike Moore — "It might be helpful to add the
  // capability to override the image identification"): the "Wrong item?" panel,
  // drawn hidden on the card. A number (prefilled with what was read), a maker
  // (the ONE maker list, rrKnownMakers), and two ways on: look it up, or add it
  // as the collector's own item. The photo rides along either way (openBoxIdentify).
  function _bcWrongPanelHtml(info) {
    var W = RR_PHOTO_ID_CHOICE;
    var makers = (typeof rrKnownMakers === 'function') ? rrKnownMakers() : [];
    var opt = '<option value="">' + _bcEsc(W.anyMaker) + '</option>' + makers.map(function (m) { return '<option value="' + _bcEsc(m) + '">' + _bcEsc(m) + '</option>'; }).join('');
    var lab = 'display:block;font-size:0.72rem;color:var(--text-dim,#999);margin:8px 0 3px';
    var fld = 'width:100%;box-sizing:border-box;padding:9px 10px;border-radius:8px;border:1px solid var(--border,#444);background:var(--surface2,#1d2040);color:var(--text,#fff);font-size:0.92rem';
    return '<div id="bc-wrong" style="display:none;margin-top:12px;padding:10px 12px;border-radius:10px;border:1px solid var(--accent,#e8401c)">'
      + '<div style="font-size:0.84rem;color:var(--text,#fff);line-height:1.4">' + _bcEsc(W.wrongTitle) + '</div>'
      + '<label for="bc-wrong-num" style="' + lab + '">' + _bcEsc(W.numLabel) + '</label>'
      + '<input id="bc-wrong-num" type="text" autocomplete="off" value="' + _bcEsc(info.itemNum || '') + '" style="' + fld + ';font-family:var(--font-mono)">'
      + '<label for="bc-wrong-maker" style="' + lab + '">' + _bcEsc(W.makerLabel) + '</label>'
      + '<select id="bc-wrong-maker" style="' + fld + '">' + opt + '</select>'
      + '<div id="bc-wrong-msg" style="font-size:0.78rem;color:#ffb27d;min-height:1em;margin-top:6px"></div>'
      + '<button data-a="wrongfind" style="display:block;width:100%;margin-top:6px;padding:11px;border-radius:10px;border:2px solid var(--accent,#e8401c);background:none;color:var(--text,#fff);font-weight:600;font-size:0.9rem;cursor:pointer">' + _bcEsc(W.find) + '</button>'
      + (info.ownOffer === false ? '' : '<button data-a="wrongown" style="display:block;width:100%;margin-top:8px;padding:10px;border-radius:10px;border:1px solid var(--border,#444);background:none;color:var(--text-mid,#ccc);font-size:0.86rem;cursor:pointer">' + _bcEsc(W.own) + '</button>')
      + '<button data-a="wrongback" style="display:block;width:100%;margin-top:8px;padding:8px;border-radius:10px;border:none;background:none;color:var(--text-dim,#999);font-size:0.82rem;cursor:pointer">' + _bcEsc(W.back) + '</button>'
      + '</div>';
  }

  function _bcConfirmCard(info) {
    return new Promise(function (resolve) {
      var d = document.createElement('div');
      d.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,0.75);display:flex;align-items:center;justify-content:center;padding:1rem';
      var num = _bcEsc(info.itemNum || ''), mfr = _bcEsc(info.manufacturer || ''), desc = _bcEsc(info.description || '');
      d.innerHTML = '<div class="rr-card" style="color:var(--text);font-family:var(--font-body)">'
        + '<div style="font-size:0.78rem;color:var(--accent2,#c9922a);font-weight:600;margin-bottom:8px">' + (info.noItemNum ? 'No item number on the label \u2014 add with this description?' : (info.notInMaster ? 'Detected \u2014 not in your catalog' : 'Found it \u2014 use this?')) + '</div>'
        + '<div style="font-family:var(--font-mono);font-size:1.15rem;font-weight:700;color:var(--t-accent)">' + num + (mfr ? ' <span style="font-size:0.72rem;color:var(--text-dim,#999);font-weight:400">' + mfr + '</span>' : '') + (info.eraTag ? ' <span style="font-size:0.72rem;color:#9ecbff;font-weight:400">' + _bcEsc(info.eraTag) + '</span>' : '') + '</div>'
        + (info.roadName ? '<div style="font-size:0.95rem;color:var(--text,#fff);font-weight:600;margin-top:5px">' + _bcEsc(info.roadName) + '</div>' : '')
        + (desc ? '<div style="font-size:0.9rem;color:var(--text-mid,#ccc);margin-top:6px;line-height:1.4">' + desc + '</div>' : '<div style="font-size:0.8rem;color:var(--text-dim,#999);margin-top:6px">No description read from the label.</div>')
        + (info.notInMaster && info.description ? '<div style="font-size:0.7rem;color:var(--text-dim,#999);margin-top:5px">read from the label \u2014 you can edit it in the next steps.</div>' : '')
        + ((info.masterItem && typeof rrCatalogStatusChip === 'function') ? rrCatalogStatusChip(info.masterItem, { block: true }) : '')   // v0.9.1873: a cancelled item says so before "Use this"
        + (info.cautionNote ? '<div style="font-size:0.78rem;margin-top:8px;color:#ffb27d">&#9888; ' + _bcEsc(info.cautionNote) + '</div>' : '')
        // v0.9.1467 (Brad, on the 30-11012 "Set w/Sound" card): the reference
        // link was one screen too late — put it ON the confirm card, so what
        // the catalog THINKS this number is can be checked before "Use this".
        + (info.refLink ? '<a href="' + _bcEsc(info.refLink) + '" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:0.4rem;margin-top:8px;font-size:0.82rem;color:var(--accent2,#c9922a);text-decoration:none;padding:0.4rem 0.75rem;border:1px solid rgba(201,146,42,0.35);border-radius:8px">' + ((typeof window.resolveRefLabel === 'function') ? window.resolveRefLabel(info.refLink, { verbose: true }) : 'View reference \u2197') + '</a>' : '')
        // v0.9.1018 (Brad): HIS photo lives on the card — so even when the
        // reference page's photo can't be fetched and he opens the page in a
        // tab, the picture he's comparing against stays on screen.
        + (info._verifySrc ? '<div style="margin-top:10px"><div style="font-size:0.66rem;letter-spacing:0.06em;text-transform:uppercase;color:var(--text-dim,#999);margin-bottom:3px">Your photo</div><div style="border-radius:10px;overflow:hidden;background:#000"><img id="bc-my-photo" style="width:100%;max-height:170px;object-fit:contain;display:block"></div></div>' : '')
        + (info.verifiedNote ? '<div id="bc-verify-note" style="font-size:0.8rem;margin-top:8px;color:#a6e87e">' + _bcEsc(info.verifiedNote) + '</div>' : (info.verifyPromise ? '<div id="bc-verify-note" style="font-size:0.8rem;margin-top:8px;color:#9aa">🔎 Confirming with the label…</div>' : ''))
        // v0.9.1464: a learned pairing can be WRONG (the Lionel/MTH
        // cross-learn) — the card offers to forget it on the spot.
        + (info.learnedMap && info.rawBarcode ? '<button data-a="unlearn" style="display:block;width:100%;margin-top:8px;padding:9px;border-radius:10px;border:1px solid #ffb27d;background:none;color:#ffb27d;font-size:0.82rem;cursor:pointer">↺ Wrong item? Forget this saved pairing &amp; rescan</button>' : '')
        // v0.9.1016 (Brad): FREE side-by-side compare — "just bring up a photo
        // from the reference page next to the user's photo and let the USER
        // decide". The relay only fetches the catalog page's product photo
        // (v2.8 ref_photo — no reader, no reads spent, user's photo never
        // leaves the device); human eyes make the call.
        + ((info.refLink && info._verifySrc && typeof window.rrFetchRefPhoto === 'function' && !info.notInMaster)
          ? '<button data-a="verify" style="display:block;width:100%;margin-top:10px;padding:9px;border-radius:10px;border:1px solid var(--gold,#d4a843);background:var(--bg-card);background:color-mix(in srgb, rgb(212,168,67) 8%, var(--bg-card));color:var(--gold,#d4a843);font-size:0.84rem;cursor:pointer">🔎 Compare with the catalog photo</button>'
          : '')
        + '<button data-a="use" style="display:block;width:100%;margin-top:14px;padding:12px;border-radius:10px;border:2px solid var(--accent,#e8401c);background:var(--bg-card);background:color-mix(in srgb, rgb(232,64,28) 12%, var(--bg-card));color:var(--text,#fff);font-weight:600;font-size:0.95rem;cursor:pointer">Use this</button>'
        + '<div style="display:flex;gap:8px;margin-top:8px">'
        + (info.lensOffer ? '<button data-a="lens" style="flex:1;padding:10px 4px;border-radius:10px;border:1px solid #3a6ea5;background:var(--bg-card);background:color-mix(in srgb, rgb(58,110,165) 12%, var(--bg-card));color:#cfe3ff;font-size:0.82rem;cursor:pointer">🔍 Google Lens</button>' : '')
        + (info.aiOffer ? '<button data-a="aionly" style="flex:1;padding:10px 4px;border-radius:10px;border:1px solid #16a085;background:var(--bg-card);background:color-mix(in srgb, rgb(22,160,133) 12%, var(--bg-card));color:#7fe0cd;font-size:0.82rem;cursor:pointer">🔍 Not this item — identify from the photo</button>' : '')
        + '<button data-a="rescan" style="flex:1;padding:10px 4px;border-radius:10px;border:1px solid var(--border,#444);background:none;color:var(--text-mid,#ccc);font-size:0.82rem;cursor:pointer">Rescan</button>'
        + '<button data-a="manual" style="flex:1;padding:10px 4px;border-radius:10px;border:1px solid ' + (info.wrongOffer ? 'var(--accent,#e8401c)' : 'var(--border,#444)') + ';background:none;color:var(--text-mid,#ccc);font-size:0.82rem;cursor:pointer">' + (info.wrongOffer ? _bcEsc(RR_PHOTO_ID_CHOICE.wrongBtn) : 'Type it instead') + '</button>'
        + '<button data-a="cancel" style="flex:1;padding:10px 4px;border-radius:10px;border:1px solid var(--border,#444);background:none;color:var(--text-mid,#ccc);font-size:0.82rem;cursor:pointer">Cancel</button>'
        + '</div>'
        + (info.wrongOffer ? _bcWrongPanelHtml(info) : '')
        + '</div>';
      d.addEventListener('click', function (e) { var _wy = (e.target && e.target.closest) ? e.target.closest('[data-why]') : null; if (_wy) { if (typeof _bcWhyLionelPanel === 'function') _bcWhyLionelPanel(); return; } var el = (e.target && e.target.closest) ? e.target.closest('[data-a]') : null; var a = el && el.getAttribute('data-a'); if (a === 'verify') { _bcRunCompare(d, info, function () { d.remove(); resolve('use'); }); return; }
        // photoidfix (2026-11-11, Mike Moore): "Wrong item?" opens the panel ON the card — never a silent close
        if (info.wrongOffer && (a === 'manual' || a === 'wrongback')) { var _wp = d.querySelector('#bc-wrong'); if (_wp) { var _open = a === 'manual'; _wp.style.display = _open ? 'block' : 'none'; if (_open) { try { var _wn = d.querySelector('#bc-wrong-num'); _wn.focus(); _wn.select(); } catch (eW) {} } } return; }
        if (a === 'wrongfind' || a === 'wrongown') {
          var _num = String((d.querySelector('#bc-wrong-num') || {}).value || '').trim();
          var _mk = String((d.querySelector('#bc-wrong-maker') || {}).value || '').trim();
          if (a === 'wrongfind' && !_num) { var _nm = d.querySelector('#bc-wrong-msg'); if (_nm) _nm.textContent = RR_PHOTO_ID_CHOICE.needNum; return; }
          d.remove(); resolve({ a: a, num: _num, maker: _mk }); return;
        }
        if (a) { d.remove(); resolve(a); } });
      if (info.wrongOffer) { var _wi = d.querySelector('#bc-wrong-num'); if (_wi) _wi.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); var b = d.querySelector('[data-a="wrongfind"]'); if (b) b.click(); } }); }
      document.body.appendChild(d);
      try { var _mp = d.querySelector('#bc-my-photo'); if (_mp && info._verifySrc) _mp.src = info._verifySrc.toDataURL('image/jpeg', 0.85); } catch (e) {}   // v0.9.1018
      if (window.BackStack && BackStack.wire) BackStack.wire(d); // v0.9.807 TODO-012: device Back closes this pop-up
      if (info.verifyPromise) {
        Promise.resolve(info.verifyPromise).then(function (lv) {
          var note = d.querySelector('#bc-verify-note');
          if (!note) return;
          var nums = (lv && lv.nums) || [];
          var exp = String(info.expectNum || '').replace(/\D+/g, '');
          if (exp && nums.indexOf(exp) >= 0) { note.textContent = '✓ Confirmed by the label'; note.style.color = '#a6e87e'; return; }
          var diff = nums.filter(function (n) { return n && n.length >= 6 && n !== exp; });
          if (diff.length) {
            var _lblNum = diff[0];
            note.innerHTML = '⚠ Barcode and label disagree — pick the right one. <a data-why="1" style="color:#9ecbff;text-decoration:underline;cursor:pointer">Why?</a>';
            note.style.color = '#ffb27d';
            // Look the label number up in the catalog so we can describe it, then
            // offer BOTH the barcode match and the label match as choices.
            Promise.resolve((typeof _findMasterItemsExact === 'function') ? _findMasterItemsExact(rrNumSpellings(_lblNum)) : []).then(function (hits) {
              if (!d.isConnected) return;
              var _lm = (hits && hits.length) ? hits[0] : null;
              info._labelResult = _lm
                ? { handled: true, itemNum: _lm.itemNum, variation: _lm.variation || '', masterItem: _lm, manufacturer: (_lm.mfr || info.manufacturer || ''), description: _lm.description || '', verifiedBy: 'label' }
                : { handled: true, itemNum: _lblNum, variation: '', notInMaster: true, manufacturer: (info.manufacturer || ''), description: '' };
              var _useBtn = d.querySelector('[data-a="use"]');
              if (_useBtn) _useBtn.innerHTML = 'Use ' + _bcEsc(info.itemNum || '') + (info.description ? ' <span style="font-size:0.78rem;color:#ffe;font-weight:400">' + _bcEsc(info.description) + '</span>' : '') + ' <span style="font-size:0.72rem;opacity:0.75">(barcode)</span>';
              var _lblDesc = _lm ? (_lm.description || _lm.roadName || '') : 'not in your catalog — read from the label';
              var _lblBtn = document.createElement('button');
              _lblBtn.setAttribute('data-a', 'uselabel');
              _lblBtn.style.cssText = 'display:block;width:100%;margin-top:8px;padding:12px;border-radius:10px;border:2px solid #3a8ee6;background:rgba(58,142,230,0.14);color:var(--text,#fff);font-weight:600;font-size:0.95rem;cursor:pointer';
              _lblBtn.innerHTML = 'Use ' + _bcEsc(_lblNum) + (_lblDesc ? ' <span style="font-size:0.78rem;color:#cfe3ff;font-weight:400">' + _bcEsc(_lblDesc) + '</span>' : '') + ' <span style="font-size:0.72rem;opacity:0.75">(label)</span>';
              if (_useBtn && _useBtn.parentNode) _useBtn.parentNode.insertBefore(_lblBtn, _useBtn.nextSibling);
            }).catch(function () {});
          }
          else { note.innerHTML = '✓ Using the barcode match — couldn\'t double-check the label.'; note.style.color = '#a6e87e'; }
        }).catch(function () {});
      }
    });
  }

  // Why can a Lionel barcode point to the wrong item? (shown from the conflict card)
  function _bcWhyLionelPanel() {
    var d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:100002;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:1rem';
    d.innerHTML = '<div class="rr-card" style="color:var(--text-mid);font-size:0.9rem;line-height:1.55;font-family:var(--font-body)">'
      + '<div style="font-size:1.05rem;font-weight:600;color:var(--text,#fff);margin-bottom:10px">Why the barcode &amp; label can disagree</div>'
      + '<p>On many modern Lionel boxes the <strong>barcode does not contain the item&rsquo;s catalog number.</strong> Lionel puts a short, separate code in the barcode, so a scan can land on a <em>different</em> item that just happens to share those digits.</p>'
      + '<p>The number <strong>printed on the label</strong> (the large catalog number) is the real one. That&rsquo;s why, when they don&rsquo;t match, we show you both and let you choose.</p>'
      + '<p style="color:var(--accent2,#c9922a)"><strong>Rule of thumb:</strong> pick the option that matches the big printed number on the box.</p>'
      + '<button data-close="1" style="display:block;width:100%;margin-top:12px;padding:11px;border-radius:10px;border:2px solid var(--accent,#e8401c);background:var(--bg-card);background:color-mix(in srgb, rgb(232,64,28) 12%, var(--bg-card));color:var(--text,#fff);font-weight:600;cursor:pointer">Got it</button></div>';
    // v0.9.1791: the data-close BUTTON still closes it; the backdrop no longer does.
    d.addEventListener('click', function (e) { if (e.target.getAttribute && e.target.getAttribute('data-close')) d.remove(); });
    document.body.appendChild(d);
    if (window.BackStack && BackStack.wire) BackStack.wire(d); // v0.9.807 TODO-012: device Back closes this pop-up
  }




  // ════════════════════════════════════════════════════════════════
  //  v0.9.663 — UNIFIED "IDENTIFY FROM PHOTO" (Brad's redesign)
  //  One flow for boxes AND bare items: camera (with live barcode
  //  lock) → optional crop → staged pipeline (barcode → label OCR →
  //  master → AI) with visible per-stage status. Printed number wins
  //  conflicts. Google Lens stays as the manual fail-safe.
  //  Reuses: decodeBarcode, _bcDetect/_loadZXing, _bcPreprocessForOCR,
  //  _extractItemNumberCandidates, _bcDescriptionGuess, _mfrFromKeywords,
  //  _findMasterItemsExact/AllEras, showCandidatePicker, _bcConfirmCard,
  //  _bcAiRescue (incl. cab-number rescue for bare postwar items).
  // ════════════════════════════════════════════════════════════════

  var _biHasBD = (typeof window !== 'undefined' && 'BarcodeDetector' in window);

  function _biCanvasToFile(canvas, name) {
    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) {
        resolve(new File([blob], name || 'identify.jpg', { type: 'image/jpeg' }));
      }, 'image/jpeg', 0.9);
    });
  }

  async function _biDetectCanvas(canvas) {
    // Native BarcodeDetector accepts a canvas directly.
    if (_biHasBD) {
      try {
        var det = new window.BarcodeDetector({ formats: ['ean_13', 'upc_a', 'ean_8', 'upc_e', 'code_128', 'code_39'] });
        var got = await det.detect(canvas);
        if (got && got.length) return got;
        // empty ≠ definitive on still frames — let ZXing try too (v0.9.670)
      } catch (e) { /* fall through to zxing */ }
    }
    try {
      var mod = await _loadZXing();
      var ctx = canvas.getContext('2d', { willReadFrequently: true });
      var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      var res = await mod.readBarcodesFromImageData(img, { tryHarder: true, formats: ['EAN13', 'UPCA', 'EAN8', 'UPCE', 'Code128', 'Code39'], maxNumberOfSymbols: 1 });
      return (res || []).filter(function (r) { return r.text; }).map(function (r) { return { rawValue: r.text, format: _zxFmtToStd(r.format) }; });
    } catch (e) { return []; }
  }

  // v0.9.738 (Brad): "add some drop downs to help make a stronger search if a
  // user is just entering a number" — Maker + Era narrow the cross-era lookup
  // and brand the Google/eBay queries even when the number isn't in master.
  // v0.9.738 (Brad): "add some drop downs to help make a stronger search if a
  // user is just entering a number". v0.9.739: era collapsed to Prewar/Postwar/
  // Modern (collector language, not our 12 catalog tabs), + Scale, and all
  // three REMEMBER the last pick (localStorage) so a show-floor user sets
  // them once.
  function _biQuickFilters() {
    var sv = function (k) { try { return localStorage.getItem('lv_rsq_' + k) || ''; } catch (e) { return ''; } };
    var vM = sv('mfr'), vE = sv('era'), vS = sv('scale');
    var mfrs = [], seen = {};
    try {
      Object.keys(ERAS).forEach(function (k) {
        var mf = ERAS[k] && ERAS[k].manufacturer;
        if (mf && !seen[mf]) { seen[mf] = 1; mfrs.push(mf); }
      });
    } catch (e) {}
    var eras = [['prewar', 'Prewar'], ['pw', 'Postwar'], ['modern', 'Modern']];
    var scales = ['O', 'Standard', 'HO', 'S', 'G'];
    var types = (typeof TYPE_BUCKETS !== 'undefined' && Array.isArray(TYPE_BUCKETS))
      ? TYPE_BUCKETS.map(function (b) { return [b.id, b.label]; }) : [];
    var vT = sv('type');
    // v0.9.1910 (Brad: "the filters at the bottom on my mobile, the y on Any is
    // cut off"): the four boxes were flex:1 + min-width:0 — a starting width of
    // ZERO that could shrink below the words, so flex-wrap never wrapped and on
    // a phone (whose selects are forced to 16px so iPhones don't zoom) all four
    // squeezed onto one row at ~65px each. Now each box starts at the width its
    // own longest choice needs (flex-basis auto) and may not shrink below it:
    // they wrap onto a second / third row when the card is narrow and share a
    // row when it is wide. No widths are typed in — a longer maker name added
    // later sizes itself (tests/research_filters_timing_tests.js).
    var ss = 'flex:1 1 auto;max-width:100%;padding:0.45rem 0.5rem;border-radius:9px;border:1.5px solid var(--border,#444);background:var(--surface2,#1c2340);color:var(--text,#fff);font-size:0.85rem;font-family:var(--font-body,inherit)';
    function opt(v, label, cur) { return '<option value="' + v + '"' + (v === cur && v ? ' selected' : '') + '>' + label + '</option>'; }
    // v0.9.1913 (Brad: "you have to scroll on my large phone to see all the
    // filters, so maybe … 1 filter button that then pops up the 4 different
    // filters"): ONE button that says what is on ("Filters: Lionel ·
    // Postwar" — a forgotten filter is how "not found" happens), opening a
    // small pop-up with the four boxes, Clear all and Done. The boxes keep
    // their ids, so everything that reads them is unchanged.
    return '<button type="button" data-bi="filters" id="bi-filters-btn" style="display:block;width:100%;margin-top:0.55rem;padding:0.6rem 0.8rem;border-radius:10px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body,inherit);font-size:0.9rem;text-align:left;cursor:pointer">'
      + '\u2699 Filters: <span id="bi-filters-sum" style="font-weight:700;color:var(--gold)">' + _bcEsc(_biFilterSummary(vM, vE, vS, vT, eras, types)) + '</span></button>'
      + '<div id="bi-filters-panel" style="display:none;position:fixed;inset:0;z-index:100001;background:var(--scrim);align-items:center;justify-content:center;padding:1rem;box-sizing:border-box">'
      + '<div class="rr-card" style="width:100%;max-width:440px">'
      + '<div class="rr-card-title" style="margin-bottom:0.3rem">Filters</div>'
      + '<div style="font-size:0.8rem;color:var(--text-mid);line-height:1.45;margin-bottom:0.4rem">Narrow the Item # look-up. Google Lens gets them as words too (e.g. \u201cLionel postwar O gauge\u201d).</div>'
      + '<div style="display:flex;gap:0.4rem;margin-top:0.4rem;flex-wrap:wrap">'
      + '<select id="bi-quick-mfr" style="' + ss + '"><option value="">Any maker</option>'
      +   mfrs.map(function (m) { return opt(m, m, vM); }).join('') + '</select>'
      + '<select id="bi-quick-era" style="' + ss + '"><option value="">Any era</option>'
      +   eras.map(function (e) { return opt(e[0], e[1], vE); }).join('') + '</select>'
      + '<select id="bi-quick-scale" style="' + ss + '"><option value="">Any scale</option>'
      +   scales.map(function (s) { return opt(s, s, vS); }).join('') + '</select>'
      + '<select id="bi-quick-type" style="' + ss + '"><option value="">Any type</option>'
      +   types.map(function (t) { return opt(t[0], t[1], vT); }).join('') + '</select>'
      + '</div>'
      + '<div style="display:flex;gap:0.5rem;margin-top:0.8rem">'
      + _biBtn({ act: 'filters-clear', txt: 'Clear all' }, 'background:var(--surface2);border:1.5px solid var(--border);color:var(--text);flex:1')
      + _biBtn({ act: 'filters-done', txt: 'Done' }, 'background:var(--accent);border:1.5px solid var(--accent);color:var(--on-accent);flex:1')
      + '</div></div></div>';
  }
  // v0.9.1913: what the Filters button says — the picked choices' own words.
  function _biFilterSummary(vM, vE, vS, vT, eras, types) {
    var lab = function (list, v) { var hit = (list || []).filter(function (p) { return p[0] === v; })[0]; return hit ? hit[1] : v; };
    var parts = [vM || '', vE ? lab(eras, vE) : '', vS ? (vS + ' scale') : '', vT ? lab(types, vT) : ''].filter(Boolean);
    return parts.length ? parts.join(' \u00b7 ') : 'none';
  }
  function _biFilterSummaryLive(d) {
    var g = function (k) { return d.querySelector('#bi-quick-' + k); };
    var txt = function (el) { return (el && el.value) ? (el.options[el.selectedIndex] || {}).text || el.value : ''; };
    var s = g('scale');
    var parts = [txt(g('mfr')), txt(g('era')), (s && s.value) ? s.value + ' scale' : '', txt(g('type'))].filter(Boolean);
    var el = d.querySelector('#bi-filters-sum'); if (el) el.textContent = parts.length ? parts.join(' \u00b7 ') : 'none';
  }
  // v0.9.1913: the Research filters, for Google Lens's words (wizard-photos.js
  // asks). The one reader of lv_rsq_*: period 'pw' is named 'postwar' here.
  window.rrResearchFilters = function () {
    var sv = function (k) { try { return localStorage.getItem('lv_rsq_' + k) || ''; } catch (e) { return ''; } };
    var e = sv('era');
    return { mfr: sv('mfr'), period: e === 'pw' ? 'postwar' : e, scale: sv('scale'),
             type: String(sv('type') || '').replace(/\s*\/\s*/g, ' ').trim() };
  };

  function _biBtn(label, style) {
    return '<button data-bi="' + label.act + '" style="padding:0.7rem 1rem;border-radius:10px;font-family:var(--font-body,sans-serif);font-size:0.9rem;font-weight:600;cursor:pointer;' + (style || 'background:var(--surface2,#252848);border:1.5px solid var(--border,#444);color:var(--text,#fff)') + '">' + label.txt + '</button>';
  }

  // v0.9.1142 (Brad: "why is research a whole screen, it should just be like
  // the add to collection") — this shell was a full-bleed page because on
  // MOBILE it hosts the live camera viewfinder. On desktop, where v0.9.704
  // removed the camera UI, that left three buttons and a lookup box floating
  // on an empty dark screen. It is now a dim scrim holding the standard
  // .rr-card, exactly like the Add wizard — the accent top edge marks it as a
  // research screen, the same convention as #identify-panel. On a phone the
  // card fills the width anyway, so the viewfinder loses nothing.
  function _biOverlay(inner) {
    var d = document.getElementById('bi-overlay');
    if (!d) {
      d = document.createElement('div');
      d.id = 'bi-overlay';
      // 2026-11-01 (Brad's iPad: Research ran off the bottom): the card centres with
      // margin:auto (below), so a card taller than the window starts at the TOP and
      // scrolls — align-items:center cut its top off instead. The home strip is
      // left clear at the bottom (--rr-safe-b).
      d.style.cssText = 'position:fixed;inset:0;z-index:99997;background:rgba(0,0,0,0.7);display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:1rem;padding-bottom:calc(1rem + var(--rr-safe-b, 0px));box-sizing:border-box';
      document.body.appendChild(d);
    }
    d.innerHTML = '<div class="rr-card" style="margin:auto 0">' + inner + '</div>';
    return d;
  }
  // 2026-11-01 — THE SCANNER BOX FITS THE WINDOW (Brad's iPad, Research ran off
  // the bottom). Measured, never guessed: take the camera picture's height down
  // by exactly how far the card runs past the room inside the overlay, never
  // below RR_CAMERA.boxMin; a window too short even then scrolls the overlay.
  // Re-run on resize / rotate / the visible window changing, and after the
  // status line changes length. tests/apple_screens_tests.js.
  function _biFitBox() {
    try {
      var ov = document.getElementById('bi-overlay'), box = document.getElementById('bi-vbox');
      if (!ov || !box) return;
      var card = ov.querySelector('.rr-card'); if (!card) return;
      var inner = card.firstElementChild || card;
      var min = (typeof RR_CAMERA !== 'undefined' && RR_CAMERA.boxMin) || 150;
      box.style.maxHeight = '';
      // The card has its own height limit on a tablet (app.css, scrolls inside)
      // and is zoomed on wide screens, so measure on screen and convert:
      // k = screen pixels per pixel of the picture's own height.
      for (var i = 0; i < 3; i++) {
        card.scrollTop = 0;
        var cs = getComputedStyle(card), os = getComputedStyle(ov);
        var bh = parseFloat(getComputedStyle(box).height) || 0;
        var br = box.getBoundingClientRect();
        if (!bh || !br.height) return;
        var k = br.height / bh;
        var foot = ((parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.borderBottomWidth) || 0)) * k;
        var cardBottom = card.getBoundingClientRect().bottom - foot;
        var roomBottom = ov.getBoundingClientRect().bottom - (parseFloat(os.paddingBottom) || 0) - foot;
        var over = inner.getBoundingClientRect().bottom - Math.min(cardBottom, roomBottom);
        if (over <= 1) return;
        var next = Math.max(min, Math.floor(bh - over / k));
        if (next >= bh) return;
        box.style.maxHeight = next + 'px';
      }
    } catch (e) {}
  }
  window._biFitBox = _biFitBox;
  (function () {
    if (typeof window.addEventListener !== 'function') return;   // a stand-in window (Node tests) has no events
    var q = 0, later = function () { if (q) return; q = 1; (window.requestAnimationFrame || setTimeout)(function () { q = 0; _biFitBox(); }); };
    window.addEventListener('resize', later);
    window.addEventListener('orientationchange', later);
    try { if (window.visualViewport) window.visualViewport.addEventListener('resize', later); } catch (e) {}
  })();
  var _biStream = null, _biOnCancel = null, _biLastShot = null;
  function _biKill() {
    try { if (window.BackStack && BackStack.has('bi-filters')) BackStack.pop('bi-filters'); } catch (eF) {}   // v0.9.1913
    var d = document.getElementById('bi-overlay'); if (d) d.remove();
    try { if (_biStream) { _biStream.getTracks().forEach(function (t) { t.stop(); }); _biStream = null; } } catch (e) {}
    _biOnCancel = null;
    if (window.BackStack) window.BackStack.pop('box-identify');
  }

  // ══ v0.9.1914 — A BARCODE THE CATALOG DOES NOT KNOW (Brad: "if it captures
  // the barcode … send that directly to google lens"; and the catalog gap:
  // 6,279 modern 7-digit Lionel rows, none with its UPC) ═════════════════
  // Research reads the printed number on the same picture first (free, works
  // without signal once the reader has loaded); then Google Lens, with the
  // barcode's digits among the words. Whichever names the item, the pairing
  // barcode → item is SAVED for review (the Barcode Map tab + the community
  // queue) — recording, never recalled during a scan (v0.9.1465).
  var BC_PENDING_KEY = 'rr_bc_pending', BC_PENDING_MS = 15 * 60 * 1000;
  window.rrBarcodePending = {
    set: function (raw, mfr) { try { localStorage.setItem(BC_PENDING_KEY, JSON.stringify({ raw: String(raw || ''), mfr: String(mfr || ''), at: Date.now() })); } catch (e) {} },
    clear: function () { try { localStorage.removeItem(BC_PENDING_KEY); } catch (e) {} },
    // Lens named the item in Research: pair it with the barcode that sent it
    resolve: function (itemNum, mfr, inMaster) {
      try {
        var p = JSON.parse(localStorage.getItem(BC_PENDING_KEY) || 'null');
        localStorage.removeItem(BC_PENDING_KEY);
        if (!p || !p.raw || !itemNum || Date.now() - (p.at || 0) > BC_PENDING_MS) return false;
        if (!_bcLearnAllowed(p.raw, itemNum)) return false;
        rrBcMapLearn(p.raw, itemNum, mfr || p.mfr || '', 'scan-lens', inMaster !== false);
        return true;
      } catch (e) { return false; }
    },
  };
  // The item numbers printed on a label. A Lionel barcode proves the maker, so
  // any free-standing 7-digit number counts too (the modern catalog numbers).
  function _biLabelNums(text, bcMfr) {
    var nums = (_extractItemNumberCandidates(text || '') || []).map(function (c) { return String((c && (c.raw || c.num || c.itemNum)) || c || '').trim(); });
    if (_bcMfrKey(bcMfr) === 'lionel') {
      var m7, re7 = /\b\d{7}\b/g;
      while ((m7 = re7.exec(_stripUPCs(text || ''))) !== null) nums.push(m7[0]);
    }
    var seen = {};
    return nums.filter(function (n) { if (!n || seen[n]) return false; seen[n] = 1; return true; });
  }

  // v0.9.1913: when a barcode alone may answer a Research scan. Certain = one
  // EXACT catalog row (a Lionel last-5 guess is marked _fuzzy and does NOT
  // count), a hit in the catalog's own barcode column, or an MTH code; or a
  // short list of real rows for the member to pick from. Anything else — a
  // guess, not in the catalog, a maker we cannot decode — goes the usual way.
  function _biAutoOk(r) {
    if (!r || r.error) return false;
    if (r.multipleMatches) return !!(r.candidates && r.candidates.length);
    return !!(r.masterItem && r.itemNum && !r.notInMaster && !r.masterItem._fuzzy);
  }

  // ── Phase 1: camera (with live barcode lock) or gallery pick ──
  function _biCapture() {
    return new Promise(function (resolve) {
      var stream = null, stopLoop = false, lastRaw = '', confirmN = 0;
      // (module-level mirror set where getUserMedia resolves, so _biKill can stop it)
      function done(out) {
        stopLoop = true;
        try { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        // v0.9.687 (Brad): app captures never land in the phone's gallery
        // (browsers can't write the camera roll) — keep the last frame so a
        // cancelled run can be resumed with "Use last photo" instead of a
        // full reshoot.
        if (out && out.raw) _biLastShot = { raw: out.raw, view: out.view };
        resolve(out);
      }
      var d = _biOverlay(
        '<div style="width:100%;max-width:560px">'
        // v0.9.1143 (Brad): titles say what the user is DOING, in his words —
        // same convention as the wizard's new flow titles.
        // v0.9.1913 (Brad: "declutter the what item do you want to research
        // page"): Research gets a short title with ✕ in the corner (no Cancel
        // row), one line of tip, the boxed Item #, one Filters button. The
        // Add flow's screen is unchanged apart from the button order.
        + (window._researchActive
          ? ('<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.35rem">'
            + '<div class="rr-card-title" style="margin:0">📷 Research an Item</div>'
            + '<button type="button" data-bi="cancel" id="bi-close" aria-label="Close" style="flex-shrink:0;width:40px;height:40px;border-radius:50%;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-size:1.15rem;line-height:1;cursor:pointer">\u2715</button></div>')
          : '<div class="rr-card-title">📷 Identify Your Item from a Photo</div>')   // v0.9.1920 (Brad, camera list #7): this is the ADD flow's screen — the research question was left here when v0.9.1913 gave Research its own title
        // v0.9.704 (Brad): desktops get NO camera UI — upload only. The webcam
        // was never useful for photographing boxes on a shelf, and phantom-touch
        // PCs were showing the whole mobile capture rig.
        + (window.IS_MOBILE_UA
          ? ((window._researchActive
              ? '<div id="bi-guide" style="color:var(--t-gold);font-size:0.84rem;line-height:1.45;margin-bottom:0.5rem">Point at the <b>barcode</b> \u2014 it looks the item up by itself. No barcode? Take a picture for <b>Google Lens</b>.</div>'
              : '<div id="bi-guide" style="color:#ffd27d;font-size:0.82rem;line-height:1.45;margin-bottom:0.5rem">Get the <b>barcode AND the printed item number</b> in the shot. No barcode? A clear shot of the box end/side with the number — or of the <b>item itself</b> (road name &amp; number visible). Already have a photo? Use <b>🖼 gallery</b> below.</div>')
            // 2026-11-01 (Brad's iPad, 20:31 CT): a 4:3 picture the full width of the
            // card was taller than the room on an iPad, so Item # / Look up / Filters
            // ran off the bottom. The picture gives up height first — _biFitBox
            // measures the overflow and caps #bi-vbox by exactly that; the camera
            // fills whatever is left (object-fit:cover).
            + '<div id="bi-vbox" style="position:relative;width:100%;aspect-ratio:4/3;border-radius:12px;background:#000;overflow:hidden"><video id="bi-video" autoplay playsinline style="width:100%;height:100%;object-fit:cover"></video>'
            // v0.9.1153 (Brad: "when you scan a barcode and it locks in, we need
            // to have a note pop up that says 'bar code read, you can take
            // picture now'"). It sits ON the video, because that is where the
            // user is looking while framing the shot — a line of text under the
            // viewfinder is not where anyone's eyes are.
            + '<div id="bi-lockbanner" style="display:none;position:absolute;left:0;right:0;top:0;'
            +   'background:rgba(46,204,113,0.95);color:#08240f;font-family:var(--font-head,sans-serif);'
            +   'font-size:0.95rem;font-weight:700;text-align:center;padding:0.6rem 0.75rem;line-height:1.3;'
            +   'box-shadow:0 3px 14px rgba(0,0,0,0.45)">✓ Barcode read — you can take the picture now</div>'
            + '</div>'
            + '<div id="bi-camstatus" style="color:var(--text-dim,#999);font-size:0.8rem;min-height:1.2rem;margin:0.4rem 0">Starting camera…</div>'
            // v0.9.1913 (Brad: "use last photo button should be to the right of
            // the photo gallery button"): one row, Capture · Gallery · Last photo.
            + '<div style="display:flex;gap:0.5rem;flex-wrap:wrap">'
            + _biBtn({ act: 'snap', txt: '📸 Capture' }, 'background:var(--accent,#e8401c);border:1.5px solid var(--accent,#e8401c);color:#fff;flex:2')
            + _biBtn({ act: 'gallery', txt: '🖼 Gallery' }, 'background:var(--surface2);border:1.5px solid var(--border);color:var(--text);flex:1')
            + (_biLastShot ? _biBtn({ act: 'last', txt: '↩ Last photo' }, 'background:var(--surface2);border:1.5px solid var(--border);color:var(--text);flex:1') : '')
            + _biBtn({ act: 'paste', txt: RR_PASTE.icon + ' ' + RR_PASTE.short }, 'background:var(--surface2);border:1.5px solid var(--border);color:var(--text);flex:1')   // 2026-11-01 (after Last photo, which stays right of Gallery)
            + (window._researchActive ? '' : _biBtn({ act: 'cancel', txt: 'Cancel' }))
            + '</div>')
          : ((window._researchActive
              ? '<div id="bi-guide" style="color:var(--t-gold);font-size:0.84rem;line-height:1.45;margin-bottom:0.5rem">Pick a photo for <b>Google Lens</b> \u2014 or type the item number below.</div>'
              : '<div id="bi-guide" style="color:#ffd27d;font-size:0.82rem;line-height:1.45;margin-bottom:0.5rem">Pick a photo of the <b>box end/side with the printed number</b> — or of the <b>item itself</b> (road name &amp; number visible). Less background = better results.</div>')
            + '<div style="display:flex;gap:0.5rem;flex-wrap:wrap">'
            + _biBtn({ act: 'gallery', txt: '🖼 Choose a photo from this computer' }, 'background:var(--accent,#e8401c);border:1.5px solid var(--accent,#e8401c);color:#fff;flex:2')
            // v0.9.1014 (Brad): the Google Photos picker (same shared helper
            // the Photo Inbox uses) right beside the computer picker.
            + _biBtn({ act: 'gphotos', txt: '🖼️ From Google Photos' })
            + _biBtn({ act: 'paste', txt: RR_PASTE.icon + ' ' + RR_PASTE.label })   // 2026-11-01 (or Ctrl+V)
            + (window._researchActive ? '' : _biBtn({ act: 'cancel', txt: 'Cancel' }))
            + '</div>'))   // v0.9.1936: the Google Photos wait shows on the shared panel, not a line here
        + (window._researchActive
          // v0.9.1913 (Brad: "the know it button should say 'item #' and maybe
          // a box around it and the look up button so you know its together"):
          // one outlined box — label, entry, Look up, and the suggestions right
          // under the entry. The phone keyboard's Enter says Search; no
          // auto-correct or auto-capitals mangling 6-12345 / 2343P.
          ? ('<div id="bi-itembox" style="margin-top:0.7rem;padding:0.5rem 0.6rem 0.6rem;border:1.5px solid var(--gold);border-radius:11px">'
            + '<label for="bi-quick" style="display:block;font-size:0.82rem;font-weight:700;color:var(--gold);margin-bottom:0.3rem">Item #</label>'
            + '<div style="display:flex;gap:0.4rem;align-items:stretch">'
            + '<input id="bi-quick" type="text" enterkeyhint="search" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" placeholder="e.g. 6464-1" style="flex:1;padding:0.55rem 0.7rem;border-radius:9px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-mono,monospace);font-size:0.9rem;min-width:0">'
            + _biBtn({ act: 'quick', txt: 'Look up →' }, 'background:var(--surface2);border:1.5px solid var(--gold);color:var(--gold)')
            + '</div>'
            + '<div id="bi-quick-sug"></div>'
            + '</div>'
            + _biQuickFilters())
          : '')
        // v0.9.1473 (Brad: "the auto capture line should not be in the desktop
        // app, mobile only. its confusing"): desktop is upload-only — there is
        // no camera, no barcode lock, nothing for this switch to control.
        // v0.9.1913: not in Research — a barcode in the catalog looks itself
        // up there, so the switch only confused. The Add flow keeps it.
        + (window.IS_MOBILE_UA && !window._researchActive
          ? ('<label style="display:flex;align-items:center;gap:0.45rem;margin-top:0.5rem;cursor:pointer;user-select:none;color:var(--text-mid,#bbb);font-size:0.78rem">'
            + '<input id="bi-autosnap" class="rr-tap-box" type="checkbox" style="width:15px;height:15px;cursor:pointer;accent-color:var(--accent,#e8401c)"'
            + ((localStorage.getItem('rr_bi_autosnap') || '0') === '1' ? ' checked' : '') + '>'
            + ' Auto-capture when a barcode locks (otherwise you press \ud83d\udcf8 Capture when ready)'
            + '</label>')
          : '')
        + '<input type="file" id="bi-file" accept="image/*" style="display:none">'
        + '</div>');
      var video = d.querySelector('#bi-video');
      var stat = d.querySelector('#bi-camstatus');
      var lockBanner = d.querySelector('#bi-lockbanner');   // v0.9.1153
      // v0.9.1110 (Brad): auto-capture is a CHOICE now. Unchecked, the lock
      // loop still finds and HOLDS the barcode, but the shutter is yours —
      // press Capture when the label is framed the way you want.
      var heldBc = null;
      var autoTried = {};   // v0.9.1913: barcodes already looked up on this camera screen
      var heldSeenAt = 0;   // v0.9.1464: when the held barcode was last actually SEEN
      var _autoCk = d.querySelector('#bi-autosnap');
      if (_autoCk) _autoCk.addEventListener('change', function () {
        try { localStorage.setItem('rr_bi_autosnap', _autoCk.checked ? '1' : '0'); } catch (eS) {}
      });
      // v0.9.1111 (Brad, clarifying): "let the user hit the photo button after
      // it locks the barcode" — that IS the default now. The lock is held and
      // shown; the shutter is the user's. Auto-capture is the opt-in.
      function _autoSnapOn() { return !!(_autoCk && _autoCk.checked); }
      function snapFrame() {
        var raw = document.createElement('canvas');
        raw.width = video.videoWidth || 1280; raw.height = video.videoHeight || 720;
        raw.getContext('2d').drawImage(video, 0, 0, raw.width, raw.height);
        // v0.9.665 (Brad): the crop screen must show EXACTLY what the 4:3
        // viewfinder showed (WYSIWYG) — compute the same center cover-crop.
        var vw = raw.width, vh = raw.height, ar = 4 / 3;
        var cw, ch;
        if (vw / vh > ar) { ch = vh; cw = Math.round(vh * ar); } else { cw = vw; ch = Math.round(vw / ar); }
        var view = document.createElement('canvas');
        view.width = cw; view.height = ch;
        view.getContext('2d').drawImage(raw, Math.round((vw - cw) / 2), Math.round((vh - ch) / 2), cw, ch, 0, 0, cw, ch);
        return { raw: raw, view: view };
      }
      d.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-bi]');
        if (!b) return;
        var act = b.getAttribute('data-bi');
        if (act === 'snap') { if (video.videoWidth) { var fr = snapFrame(); done({ raw: fr.raw, view: fr.view, lockedBc: heldBc, src: 'camera' }); } }
        if (act === 'gallery') d.querySelector('#bi-file').click();
        // 2026-11-01: a copied picture goes into the same file box Gallery fills (config.js rrPasteInto)
        if (act === 'paste') rrPasteInto(d.querySelector('#bi-file'));
        // v0.9.1014 (Brad): pick the identify shot straight from Google
        // Photos — same shared picker helper the Photo Inbox uses.
        if (act === 'gphotos' && typeof window.rrGPhotosPickFiles === 'function') {
          // v0.9.1936 (Brad): the shared waiting panel covers this screen from
          // the moment Google Photos opens until the photo is in hand, then the
          // crop screen follows — never the capture screen looking untouched.
          (function () {
            var goneAway = function () { return !document.body.contains(d); };   // capture screen cancelled
            window.rrGPhotosPickFiles({ max: 1, fallbackName: 'gphotos.jpg', shouldAbort: goneAway }).then(function (res) {
              if (goneAway()) return;
              if (!res || res.error) { var m = window.rrGPhotosErrText(res); if (m) showToast(m, 3500, true); return; }
              if (res.picked > 1) showToast(RR_GPHOTOS_WAIT.usingFirst, 2500);
              _biIngestFile(res.files[0]);
            });
          })();
        }
        if (act === 'quick') {
          var _qv = (d.querySelector('#bi-quick') || {}).value || '';
          if (_qv.trim()) done({ typedQuery: _qv.trim(), typedEra: (d.querySelector('#bi-quick-era') || {}).value || '', typedMfr: (d.querySelector('#bi-quick-mfr') || {}).value || '', typedScale: (d.querySelector('#bi-quick-scale') || {}).value || '' });
          return;
        }
        if (act === 'last' && _biLastShot) done({ raw: _biLastShot.raw, view: _biLastShot.view, lockedBc: null, src: 'last shot' });
        if (act === 'cancel') done(null);
        // v0.9.1913: the Filters pop-up
        // (the house rule: the device Back button closes it; a stray tap on
        // the dimmed backdrop does nothing)
        var _fp = d.querySelector('#bi-filters-panel');
        if (act === 'filters' && _fp) {
          _fp.style.display = 'flex';
          try { if (window.BackStack && !BackStack.has('bi-filters')) BackStack.push('bi-filters', function () { _fp.style.display = 'none'; }); } catch (eB) {}
        }
        if (act === 'filters-done' && _fp) {
          _fp.style.display = 'none';
          try { if (window.BackStack && BackStack.has('bi-filters')) BackStack.pop('bi-filters'); } catch (eB2) {}
        }
        if (act === 'filters-clear') {
          ['mfr', 'era', 'scale', 'type'].forEach(function (k) {
            var el0 = d.querySelector('#bi-quick-' + k);
            if (el0 && el0.value) { el0.value = ''; el0.dispatchEvent(new Event('change')); }
          });
        }
      });
      ['mfr', 'era', 'scale', 'type'].forEach(function (k) {   // v0.9.739: filters remember last pick
        var el = d.querySelector('#bi-quick-' + k);
        if (el) el.addEventListener('change', function () {
          try { localStorage.setItem('lv_rsq_' + k, el.value); } catch (e) {}
          // v0.9.744 (Brad): "atlas … should auto select modern because atlas
          // is always that" — if the maker lives in exactly one era group,
          // set the Era dropdown for the user.
          if (k === 'mfr' && el.value) {
            try {
              var _grpOf = function (id) { return id === 'prewar' ? 'prewar' : (id === 'pw' ? 'pw' : 'modern'); };
              var _grps = {};
              Object.keys(ERAS).forEach(function (id) {
                if (ERAS[id] && ERAS[id].manufacturer === el.value && !ERAS[id]._isAll) _grps[_grpOf(id)] = 1;
              });
              var _gk = Object.keys(_grps);
              var _eraSel = d.querySelector('#bi-quick-era');
              if (_gk.length === 1 && _eraSel) { _eraSel.value = _gk[0]; localStorage.setItem('lv_rsq_era', _gk[0]); }
            } catch (e) {}
          }
          _biFilterSummaryLive(d);   // v0.9.1913: the button says what is on
          if (typeof _biQuickSuggest === 'function') _biQuickSuggest(d);   // re-run suggestions with new filters
        });
      });
      // v0.9.744 (Brad): live suggestions — "i type nashville, i start getting
      // suggestions for item numbers that i can select". Debounced word search
      // across every era's master, narrowed by the four filters.
      var _sugTimer = null;
      function _biQuickSuggest(dd) {
        var inp = dd.querySelector('#bi-quick'), box = dd.querySelector('#bi-quick-sug');
        if (!inp || !box) return;
        var q = inp.value.trim();
        // v0.9.1895: a one-digit number (4, 8) is a real item number — suggest for it.
        if (q.length < 2 && !/^\d$/.test(q)) { box.innerHTML = ''; return; }
        var o = {
          era: (dd.querySelector('#bi-quick-era') || {}).value || '',
          mfr: (dd.querySelector('#bi-quick-mfr') || {}).value || '',
          scale: (dd.querySelector('#bi-quick-scale') || {}).value || '',
          type: (dd.querySelector('#bi-quick-type') || {}).value || '',
        };
        Promise.all([
          _findMasterItemsAllEras([q]).catch(function () { return []; }),
          _masterTextSearchAllEras(q, 30).catch(function () { return []; }),
        ]).then(function (rr) {
          if (inp.value.trim() !== q) return;   // stale response
          var seen = {}, all = [];
          (rr[0] || []).concat(rr[1] || []).forEach(function (m) {
            var key = (m.itemNum || '') + '|' + (m.variation || '') + '|' + (m._era || '');
            if (seen[key]) return; seen[key] = 1; all.push(m);
          });
          var f = (typeof window._researchFilterHits === 'function') ? window._researchFilterHits(all, o) : all;
          box.innerHTML = f.slice(0, 8).map(function (m, i) {
            var sub = [m.roadName || '', (typeof getTypeBucketLabel === 'function' ? getTypeBucketLabel(m) : m.itemType) || '', _eraLabel(m._era)].filter(Boolean).join(' · ');
            return '<div class="bi-sug" data-sug="' + i + '" style="padding:0.5rem 0.7rem;border:1.5px solid var(--border,#444);border-radius:9px;margin-top:0.35rem;cursor:pointer;background:var(--surface2,#1c2340)">'
              + '<span style="font-family:var(--font-mono,monospace);font-weight:700;color:var(--gold,#d4a843)">' + _bcEsc(m.itemNum || '') + '</span>'
              + (sub ? ' <span style="font-size:0.78rem;color:var(--text-mid,#aaa)">' + _bcEsc(sub) + '</span>' : '')
              + '</div>';
          }).join('') || '<div style="font-size:0.78rem;color:var(--text-dim,#777);margin-top:0.35rem">No catalog matches — Look up still checks the web.</div>';
          box._sugList = f.slice(0, 8);
        });
      }
      var _bqi = d.querySelector('#bi-quick');
      if (_bqi) _bqi.addEventListener('input', function () {
        clearTimeout(_sugTimer);
        _sugTimer = setTimeout(function () { _biQuickSuggest(d); }, 250);
      });
      var _sugBox = d.querySelector('#bi-quick-sug');
      if (_sugBox) _sugBox.addEventListener('click', function (e) {
        var row = e.target.closest && e.target.closest('[data-sug]');
        if (!row || !_sugBox._sugList) return;
        var m = _sugBox._sugList[parseInt(row.getAttribute('data-sug'), 10)];
        if (m) done({ typedQuery: m.itemNum || '', typedPick: m });
      });
      var _bq = d.querySelector('#bi-quick');
      if (_bq) _bq.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { var v = _bq.value.trim(); if (v) done({ typedQuery: v, typedEra: (d.querySelector('#bi-quick-era') || {}).value || '', typedMfr: (d.querySelector('#bi-quick-mfr') || {}).value || '', typedScale: (d.querySelector('#bi-quick-scale') || {}).value || '' }); }
      });
      // v0.9.1014: ONE ingest path for a picked photo File — used by the
      // computer file picker AND the Google Photos picker. Crop-first
      // (v0.9.808): crop to the box/label before the photo is read; a tight
      // crop reads better. Cancel = full photo.
      function _biIngestFile(f) {
        var _useBlob = function (blobOrFile) {
          var img = new Image();
          img.onload = function () {
            var c = document.createElement('canvas');
            c.width = img.naturalWidth; c.height = img.naturalHeight;
            c.getContext('2d').drawImage(img, 0, 0);
            URL.revokeObjectURL(img.src);
            done({ raw: c, view: c, lockedBc: null, src: 'picture' });
          };
          img.src = URL.createObjectURL(blobOrFile);
        };
        if (typeof window._openCropper === 'function') {
          var _cu = URL.createObjectURL(f);
          window._openCropper(_cu,
            function (blob) { try { URL.revokeObjectURL(_cu); } catch (e2) {} _useBlob(blob); },
            function () { try { URL.revokeObjectURL(_cu); } catch (e2) {} _useBlob(f); });
        } else {
          _useBlob(f);
        }
      }
      d.querySelector('#bi-file').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        _biIngestFile(f);
      });
      _biFitBox();   // 2026-11-01: the picture gives up height so the buttons fit (measured)
      if (!window.IS_MOBILE_UA) return;   // v0.9.704: desktop = upload only, never touch the webcam
      // 2026-11-01: the ONE camera starter (config.js rrStartCamera) — when the
      // camera can't start, the words say WHY and how to fix it (Brad's iPad:
      // the site's camera permission was off), and the reason goes in the
      // Report a problem diary. Only a camera that never started reaches the
      // failure below; a fault after it started is not "camera unavailable".
      rrStartCamera({ video: { facingMode: 'environment', width: { ideal: 1920 } }, audio: false })
        .then(function (s) {
          stream = s; _biStream = s; video.srcObject = s;
          _rtMark('camera ready');   // v0.9.1910
          stat.textContent = window._researchActive ? 'Camera ready.' : 'Aim at the box end — barcode + item number. Auto-captures when a barcode locks.';   // v0.9.1913
          // a browser that HAS BarcodeDetector but refuses these formats falls back to the
          // other reader instead of throwing (that throw used to read as "Camera unavailable")
          var nativeDet = null;
          try { nativeDet = _biHasBD ? new window.BarcodeDetector({ formats: ['ean_13', 'upc_a', 'ean_8', 'upc_e', 'code_128', 'code_39'] }) : null; } catch (eBD) { nativeDet = null; }
          if (!nativeDet) _loadZXing().catch(function () {});
          (async function lockLoop() {
            while (!stopLoop) {
              try {
                if (video.videoWidth) {
                  var bcs = await _bcDetectView(video, nativeDet);   // v0.9.1468: scan only what the viewfinder shows
                  if (bcs && bcs.length) {
                    var bc = bcs[0];
                    if (bc.rawValue === lastRaw) confirmN++; else { lastRaw = bc.rawValue; confirmN = 1; }
                    if (confirmN >= 2) _rtMark('barcode locked');   // v0.9.1910
                    // ══ v0.9.1913 (Brad, 2026-10-09: "if i use it to scan a box and
                    // it finds a barcode, it should go ahead and research it") ══
                    // Research only (Add keeps its photo + crop + confirm — it
                    // SAVES; Research only looks). The moment the lock holds,
                    // the barcode is decoded right here (local, no photo sent
                    // anywhere — fast on a show floor with no signal). If it
                    // names the item for certain — an exact catalog row, the
                    // catalog's own barcode column, an MTH code — or several
                    // rows to pick from, the picture is taken and the flow goes
                    // straight to the result: no countdown, no crop, no confirm.
                    // A fuzzy guess or "not in the catalog" falls through to the
                    // usual lock below (take the picture, read the label).
                    // Each barcode is looked up once per camera screen.
                    if (confirmN >= 2 && window._researchActive && !autoTried[bc.rawValue]) {
                      autoTried[bc.rawValue] = 1;
                      stat.style.color = 'var(--t-green)';
                      stat.textContent = '\u2713 Barcode read \u2014 looking it up\u2026';
                      var _auto = null;
                      try { _auto = await _rtTime('barcode look-up', decodeBarcode(bc, null)); } catch (eA) {}
                      if (stopLoop) return;
                      if (_biAutoOk(_auto)) {
                        var aFrame = snapFrame();
                        done({ raw: aFrame.raw, view: aFrame.view, lockedBc: bc, autoResearch: _auto });
                        return;
                      }
                      // v0.9.1914 (Brad: Lionel 2533502 is in the catalog but its
                      // barcode did not find it): the barcode did not name the
                      // item for certain — take the picture now and read the
                      // printed number on the label (it sits beside the barcode
                      // on Lionel's labels); failing that, Google Lens. No taps.
                      var lFrame = snapFrame();
                      done({ raw: lFrame.raw, view: lFrame.view, lockedBc: bc, labelTry: _auto || { rawBarcode: bc.rawValue } });
                      return;
                    }
                    if (confirmN >= 2 && !_autoSnapOn()) {
                      // Manual mode: hold the lock, hand the shutter to Brad.
                      heldBc = bc;
                      heldSeenAt = Date.now();   // v0.9.1464: lock is fresh while its barcode is in frame
                      stat.style.color = 'var(--t-green)';
                      stat.textContent = '\u2713 Barcode locked \u2014 press \ud83d\udcf8 Capture when the label is framed';
                      // v0.9.1153: show the banner, and buzz once so the news
                      // reaches a user whose eyes are on the box, not the screen.
                      // v0.9.1464: the banner names the barcode's last digits,
                      // so a lock held from the WRONG box is visible on sight.
                      if (lockBanner) {
                        lockBanner.textContent = '\u2713 Barcode read (\u2026' + String(bc.rawValue || '').slice(-5) + ') \u2014 you can take the picture now';
                        if (lockBanner.style.display === 'none') {
                          lockBanner.style.display = 'block';
                          try { if (navigator.vibrate) navigator.vibrate(60); } catch (eV) {}
                        }
                      }
                    }
                    else if (confirmN >= 2) {
                      // v0.9.1109 (Brad: "i had my phone, focused on the image,
                      // and it took the picture not me. it read the barcode and
                      // took the pic.") The auto-capture fired the instant the
                      // barcode locked — which is precisely when the camera is
                      // zoomed in on the BARCODE, so the printed item number
                      // was half out of frame and the lettering read starved.
                      // The barcode is locked and KEPT from this moment either
                      // way; the camera now gives two seconds to pull back and
                      // fit the whole box end before it fires.
                      stat.style.color = 'var(--t-green)';
                      stat.textContent = '\u2713 Barcode locked \u2014 pull back to fit the whole label\u2026 capturing in 2';
                      await new Promise(function (rW) { setTimeout(rW, 1000); });
                      if (stopLoop) return;
                      stat.textContent = '\u2713 Barcode locked \u2014 capturing in 1\u2026';
                      await new Promise(function (rW2) { setTimeout(rW2, 1000); });
                      if (stopLoop) return;
                      stat.textContent = '\u2713 Barcode locked \u2014 captured';
                      var frame = snapFrame();
                      done({ raw: frame.raw, view: frame.view, lockedBc: bc, src: 'camera (auto)' });
                      return;
                    }
                    // v0.9.1153 (the reason Brad never saw a confirmation): this
                    // line ran UNCONDITIONALLY right after the manual-mode branch
                    // above set "✓ Barcode locked", overwriting it within the same
                    // pass — and again every 380ms. The barcode was locked and
                    // held correctly, but the screen only ever said "Reading
                    // barcode…", so there was no way to know it had worked.
                    if (!heldBc) stat.textContent = 'Reading barcode…';
                  }
                  // v0.9.1464 (Brad's 30-7099 poisoning): the lock used to
                  // live FOREVER — point at box A, lock, swing to box B whose
                  // barcode never reads, and the capture went out wearing box
                  // A's barcode. Now: ~4s with no barcode in frame drops the
                  // lock and the banner, and the scan starts clean.
                  else if (heldBc && heldSeenAt && Date.now() - heldSeenAt > 4000) {
                    heldBc = null; heldSeenAt = 0; lastRaw = null; confirmN = 0;
                    if (lockBanner) lockBanner.style.display = 'none';
                    stat.style.color = '';
                    stat.textContent = 'Aim at the box end \u2014 barcode + item number.';
                  }
                }
              } catch (e) {}
              await new Promise(function (r) { setTimeout(r, 380); });
            }
          })();
        })
        .catch(function (why) {
          // rrStartCamera rejects with { reason, words } — anything else is a fault after start
          if (why && why.words) { stat.textContent = why.words; _biFitBox(); return; }
          console.warn('[scanner] after the camera started:', why);
        });
    });
  }

  // ── Phase 2: optional crop ──
  function _biCrop(canvas, lockedBc) {
    return new Promise(function (resolve) {
      if (typeof window.Cropper !== 'function') {
        // v0.9.1464 (Brad: "cropping doesn't work"): the crop library failing
        // to load was SILENT — the flow just used the full photo. Say so.
        try { if (typeof showToast === 'function') showToast('Crop tool didn\u2019t load \u2014 using the whole photo.', 3000); } catch (eT) {}
        resolve({ work: canvas, action: window._researchActive ? 'lens' : 'go' }); return;   // v0.9.1913: Research = Lens
      }
      var _rsOnly = !!window._researchActive;   // v0.9.1913: Research → Google Lens only
      // v0.9.1927: Auto Read (the paid read) only for beta testers + owners —
      // everyone else gets two readers: Photo ID (free) and Google Lens.
      var _ar = (typeof rrAutoReadOn === 'function') && rrAutoReadOn();
      // v0.9.1968 (Brad, the crop screen on his laptop: "I get this huge picture
      // that i then have to scroll down to see that i can id it … do the picture
      // to the left side with the buttons to the right like we did the other"):
      // on a computer the photo fills the left and every control sits on the
      // right, the whole screen inside the window (sizes: .bi-crop-card in
      // app.css). The phone keeps the stacked layout. Same ids either way, so
      // the crop, the rotate slider and the buttons work exactly as before.
      var _wide = !window.IS_MOBILE_UA && (window.innerWidth || 0) >= 900;
      var _cTop = ''
        + '<div style="color:var(--text,#fff);font-family:var(--font-head,sans-serif);font-size:1.02rem;margin:0.2rem 0 0.35rem">✂ Crop (optional)'
        + (lockedBc ? ' <span style="font-size:0.72rem;background:rgba(46,204,113,0.15);border:1px solid #2ecc71;color:var(--t-green);border-radius:6px;padding:2px 7px;vertical-align:middle">Barcode ✓ locked</span>' : '')
        + '</div>'
        + (_rsOnly ? '<div style="color:var(--t-gold);font-size:0.8rem;margin-bottom:0.45rem">Crop to the item if you like \u2014 <b>less background helps Google Lens</b>. Leave it alone to send the whole photo.</div>'
           : '<div style="color:#ffd27d;font-size:0.8rem;margin-bottom:0.45rem">Adjust the crop frame if you like (<b>less background = better results</b>) — leave it alone to use the whole photo. The barcode is always read from the full shot.</div>')
      ;
      var _cStyle = ''
        // v0.9.1468 (Brad: "the crop buttons are hard to hit"): the eight
        // grab points grow to fingertip size, high-contrast. touch-action on
        // the wrapper keeps a drag from ever being read as a page gesture.
        + '<style>'
        + '#bi-overlay .cropper-point{width:22px!important;height:22px!important;opacity:.85!important;background-color:var(--accent,#e8401c)!important;border-radius:50%}'
        + '#bi-overlay .cropper-point.point-n{top:-11px;margin-left:-11px}'
        + '#bi-overlay .cropper-point.point-s{bottom:-11px;margin-left:-11px}'
        + '#bi-overlay .cropper-point.point-e{right:-11px;margin-top:-11px}'
        + '#bi-overlay .cropper-point.point-w{left:-11px;margin-top:-11px}'
        + '#bi-overlay .cropper-point.point-ne{top:-11px;right:-11px}'
        + '#bi-overlay .cropper-point.point-nw{top:-11px;left:-11px}'
        + '#bi-overlay .cropper-point.point-se{bottom:-11px;right:-11px}'
        + '#bi-overlay .cropper-point.point-sw{bottom:-11px;left:-11px}'
        + '#bi-overlay .cropper-point.point-se::before{display:none}'
        + '</style>'
      ;
      var _cWrap = ''
        + '<div id="bi-cropwrap" style="max-height:52vh;max-height:52dvh;overflow:hidden;border-radius:12px;background:#000;touch-action:none;overscroll-behavior:contain"><img id="bi-cropimg" style="display:block;max-width:100%"></div>'
      ;
      var _cRest = ''
        + '<div style="display:flex;align-items:center;gap:0.5rem;margin-top:0.5rem">'
        + '<span style="color:var(--text-mid,#ccc);font-size:0.78rem;white-space:nowrap">Rotate</span>'
        + '<input id="bi-rot" type="range" min="-180" max="180" step="1" value="0" style="flex:1;accent-color:var(--accent,#e8401c)">'
        + '<span id="bi-rotv" style="color:var(--text-mid,#ccc);font-size:0.78rem;min-width:3.2em;text-align:right">0&deg;</span>'
        + '</div>'
        + (_rsOnly
          ? ('<div class="bi-readers" style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.55rem">'
            + _biBtn({ act: 'lens', txt: '🔍 Search with Google Lens' }, 'background:var(--accent);border:1.5px solid var(--accent);color:var(--on-accent);flex:1;min-width:0')
            + '</div>'
            + '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.5rem">'
            + _biBtn({ act: 'retake', txt: 'Retake' })
            + _biBtn({ act: 'cancel', txt: 'Cancel' })
            + '</div></div>')
          : (''
        + '<div class="bi-readers" style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.55rem">'
        // v0.9.1474 (Brad: "no more little icons… the 19 of 20 reads left
        // should be on the button itself, don't need the rotate button, and
        // the three buttons should be the same size"). Row 1: the three
        // readers, equal width, plain words, count living ON Auto Read.
        // Rotation is the slider's job alone now.
        + _biBtn({ act: 'go', txt: 'Photo ID<br><span style="font-size:0.68rem;font-weight:400;opacity:0.9">' + (_ar ? 'always free' : 'reads the number') + '</span>' }, 'background:var(--accent,#e8401c);border:1.5px solid var(--accent,#e8401c);color:#fff;flex:1;min-width:0')
        + (!_ar ? '' : _biBtn({ act: 'auto', txt: 'Auto Read<br><span id="bi-ai-left" style="font-size:0.68rem;font-weight:400;opacity:0.95">' + ((typeof rrAiRemainingLabel === 'function' && rrAiRemainingLabel()) || 'checking reads left\u2026') + '</span>' }, 'background:var(--surface2,#252848);border:1.5px solid var(--gold,#d4a843);color:var(--gold,#d4a843);flex:1;min-width:0'))
        + _biBtn({ act: 'lens', txt: 'Google Lens<br><span style="font-size:0.68rem;font-weight:400;opacity:0.9">search Google with this photo</span>' }, 'background:var(--surface2,#252848);border:1.5px solid var(--border,#444);color:var(--text,#fff);flex:1;min-width:0')
        + '</div>'
        + '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.5rem">'
        + _biBtn({ act: 'retake', txt: 'Retake' })
        + _biBtn({ act: 'cancel', txt: 'Cancel' })
        + '</div>'
        // v0.9.713 (Brad): say which engine is best for what, right here.
        // v0.9.1013 (Brad): "Smart Search" renamed to "Photo ID" and the text
        // now says what actually happens — the old text read like a barcode
        // scanner, hiding that this button IS the metered photo ID service.
        + '<div style="margin-top:0.55rem;padding:0.5rem 0.65rem;border-radius:9px;background:rgba(255,255,255,0.04);border:1px solid var(--border,#333);font-size:0.74rem;line-height:1.5;color:var(--text-mid,#bbb)">'
        + (_ar
          ? '<b style="color:var(--t-accent)">&bull; Photo ID</b> — <b>always free</b>: reads the barcode and the printed number. If they can\'t tell, nothing is spent — you choose what happens next.<br>'
            + '<b style="color:var(--gold,#d4a843)">&bull; Auto Read</b> — the closer look. Free readers run first; <b>one of your daily photo ID reads</b> is spent only if they can\'t tell. Best for unlettered or tricky items.<br>'
          : '<b style="color:var(--t-accent)">&bull; Photo ID</b> — reads the barcode and the printed number. If it can\'t tell, you choose what happens next.<br>')
        + '<b style="color:#9ecbff">&bull; Google Lens</b> — a Google search by photo, better for <b>unmarked items</b>: buildings, promos, store brands, posters &amp; paper. Also the backup when Photo ID can\'t tell.'
        // v0.9.1474: the allowance count moved ONTO the Auto Read button
        // (span#bi-ai-left up there) — no separate row.
        + '</div></div>'));
      var d = _biOverlay(_wide
        ? '<div class="bi-crop-grid">' + _cStyle + _cWrap + '<div class="bi-crop-side">' + _cTop + _cRest + '</div>'
        : '<div style="width:100%;max-width:560px">' + _cTop + _cStyle + _cWrap + _cRest);
      if (_wide) { try { d.firstElementChild.classList.add('bi-crop-card'); } catch (eW) {} }
      // v0.9.1015: remember the spending-switch choice the moment it changes.
      // v0.9.1473: bi-ai-opt checkbox removed — see the comment on the count
      // line above. rrAiSetOptOut still lives in Preferences.
      // v0.9.1468 (Brad: "i am trying to pull down the crop and it pulls the
      // whole screen down" → app reload): while THIS screen is open, the
      // browser's pull-to-refresh is held off. v0.9.2070: that is now done for
      // EVERY pop-up in one place (back-stack.js, the window rule) — this
      // screen is a pop-up, so it is covered there; only its own box stays here.
      // v0.9.1472: ask the relay for today's true reads-left the moment the
      // crop screen opens — fills the "checking…" placeholder above.
      try { if (!_rsOnly && _ar && typeof rrAiQuotaRefresh === 'function') rrAiQuotaRefresh(); } catch (eQ) {}   // v0.9.1927: no count to fetch without Auto Read   // v0.9.1913: no reads-left call when Research offers only Lens
      d.style.overscrollBehavior = 'contain';
      var img = d.querySelector('#bi-cropimg');
      img.src = canvas.toDataURL('image/jpeg', 0.92);
      var cropper = null;
      // v0.9.691 (Brad): fine-tune rotation — a slider (any angle) + the ↻
      // button for quick 90° flips. viewMode 0 lets the rotated image extend
      // past the container instead of being clamped.
      var rotEl = d.querySelector('#bi-rot'), rotV = d.querySelector('#bi-rotv');
      function _setRot(v) {
        v = Math.max(-180, Math.min(180, Math.round(v)));
        if (rotEl) rotEl.value = v;
        if (rotV) rotV.textContent = v + '\u00b0';
        try { if (cropper) cropper.rotateTo(v); } catch (eR) {}
      }
      if (rotEl) rotEl.addEventListener('input', function () { _setRot(parseFloat(rotEl.value) || 0); });
      img.onload = function () {
        try { cropper = new window.Cropper(img, { viewMode: 0, autoCropArea: 1, background: false, movable: true, zoomable: true }); } catch (e) {}
      };
      d.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-bi]');
        if (!b) return;
        var act = b.getAttribute('data-bi');
        function fin(out) {
          try { if (cropper) cropper.destroy(); } catch (e2) {}
          // (v0.9.2070: the window's pull-down comes back by itself when this
          // pop-up goes — back-stack.js.)
          resolve(out);
        }
        // v0.9.678 (Brad): two routes, one crop box — whatever the crop frame
        // shows (untouched = the full photo) feeds the chosen search.
        if (act === 'go' || act === 'lens' || act === 'auto') {
          var wc = null;
          try { wc = cropper && cropper.getCroppedCanvas({ maxWidth: 2200, maxHeight: 2200 }); } catch (e3) {}
          // v0.9.1464: if the crop couldn't be applied, SAY so instead of
          // quietly feeding the full photo forward.
          if (!wc) { try { if (typeof showToast === 'function') showToast('Couldn\u2019t apply the crop \u2014 using the whole photo.', 3000); } catch (eT2) {} }
          fin({ work: wc || canvas, action: act === 'lens' ? 'lens' : act });   // v0.9.1473: 'auto' passes through
        }
        if (act === 'rot') { var _cv = parseFloat((rotEl && rotEl.value) || 0) || 0; var _nv = _cv + 90; if (_nv > 180) _nv -= 360; _setRot(_nv); return; }
        if (act === 'retake') fin({ action: 'retake' });
        if (act === 'cancel') fin({ action: 'cancel' });
      });
    });
  }

  // ══ v0.9.1910 — STEP TIMERS (Brad, 2026-10-09: "the speed of the research
  // needs to be as fast as possible") ═══════════════════════════════════════
  // Before anything is made faster, measure it on the real phone. Every run of
  // the identify flow (Research, and Add's box scan — same flow) records how
  // long each step took. Two kinds of time, kept apart on purpose:
  //   • APP time — the app working: barcode, label reader start-up (a download
  //     the first time), each label read, the photo reader, catalog checks.
  //   • YOUR time — the app waiting on a person: aiming the camera, the crop
  //     screen, a pick list, the confirm card. Steps named "you: …".
  // A run is one openBoxIdentify call (a Retake stays in the same run). The
  // last 25 runs are kept under rr_research_times_v1; for an owner they go
  // through _prefSet so they reach the account and can be read on any device.
  // Owners also see one small line on the research card. Nothing here changes
  // what the flow does — it only watches.
  var RT_KEY = 'rr_research_times_v1', RT_KEEP = 25;
  var _rt = null;
  function _rtNow() { try { return performance.now(); } catch (e) { return Date.now(); } }
  function _rtOwner() {
    try {
      if (typeof window.rrRecordingMode === 'function' && window.rrRecordingMode()) return false;
      return typeof rrIsRealOwner === 'function' && rrIsRealOwner();
    } catch (e) { return false; }
  }
  function _rtStart(mode) { _rt = { at: new Date().toISOString(), mode: mode, t0: _rtNow(), steps: [], marks: {}, you: 0, done: false }; }
  function _rtStep(name, ms) { if (_rt && !_rt.done && ms >= 0) _rt.steps.push([name, Math.round(ms)]); }
  function _rtMark(name) { if (_rt && !_rt.done && !(name in _rt.marks)) _rt.marks[name] = Math.round(_rtNow() - _rt.t0); }
  // v0.9.1913: app work timed WHILE the app waits on a person (the barcode
  // look-up runs inside the camera screen) is booked as app time and taken
  // out of that wait — nothing is counted twice.
  var _rtInner = 0;
  async function _rtTime(name, p) { var t = _rtNow(); try { return await p; } finally { var ms = _rtNow() - t; _rtInner += ms; _rtStep(name, ms); } }
  async function _rtWait(name, p) {
    var t = _rtNow(), in0 = _rtInner;
    try { return await p; }
    finally { var ms = (_rtNow() - t) - (_rtInner - in0); if (ms < 0) ms = 0; if (_rt && !_rt.done) _rt.you += ms; _rtStep('you: ' + name, ms); }
  }
  function _rtEnd(outcome) {
    if (!_rt || _rt.done) return null;
    _rt.done = true;
    var total = _rtNow() - _rt.t0;
    var rec = { at: _rt.at, mode: _rt.mode, outcome: outcome, total: Math.round(total),
                app: Math.round(total - _rt.you), you: Math.round(_rt.you),
                steps: _rt.steps, marks: _rt.marks, mobile: !!window.IS_MOBILE_UA,
                ver: (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '') };
    window._rrResearchLastTiming = rec;
    _rtSave(rec);
    return rec;
  }
  // v0.9.1911: the ONE writer of the timing list — the identify flow, the
  // Lens hand-off and the outside links all land in the same 25.
  function _rtSave(rec) {
    try {
      var list = JSON.parse(localStorage.getItem(RT_KEY) || '[]');
      if (!Array.isArray(list)) list = [];
      list.push(rec);
      var s = JSON.stringify(list.slice(-RT_KEEP));
      if (_rtOwner() && typeof _prefSet === 'function') _prefSet(RT_KEY, s);
      else localStorage.setItem(RT_KEY, s);
    } catch (e) {}
  }
  // total: the whole wait when known (the steps are its breakdown), else their sum
  window.rrTimingSave = function (mode, outcome, steps, total) {
    var tot = 0; (steps || []).forEach(function (s) { tot += s[1] || 0; });
    if (typeof total === 'number') tot = total;
    _rtSave({ at: new Date().toISOString(), mode: mode, outcome: outcome, total: Math.round(tot), app: Math.round(tot), you: 0,
              steps: steps || [], marks: {}, mobile: !!window.IS_MOBILE_UA, ver: (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '') });
  };
  // ══ v0.9.1911 — OUTSIDE PAGES OPEN ON THEIR OWN (Brad: Google Price Check
  // sat on a white screen ~30 s on his phone). Google / eBay / Lens open with
  // 'noopener': the new page gets no handle back to the app, so the browser
  // is free to run it as its own page instead of beside an 8 MB app — and an
  // outside site can never reach into the app. Also timed: how long until the
  // phone actually left the app (the part of the wait the app can see).
  window.rrOpenExternal = function (url, label) {
    var t0 = Date.now(), done = false;
    var fin = function (outcome) {
      if (done) return; done = true;
      document.removeEventListener('visibilitychange', onVis);
      window.rrTimingSave('link', outcome, [[(label || 'link') + ': until the app was left', Date.now() - t0]]);
    };
    var onVis = function () { if (document.hidden) fin(label || 'link'); };
    document.addEventListener('visibilitychange', onVis);
    setTimeout(function () { fin((label || 'link') + ' (app never left)'); }, 60000);
    try { window.open(url, '_blank', 'noopener'); } catch (e) { fin((label || 'link') + ' (blocked)'); }
  };
  // The research card's owner line — one place builds it (research.js asks).
  window.rrResearchTimingLine = function (rec) {
    try {
      rec = rec || window._rrResearchLastTiming;
      if (!rec || !_rtOwner()) return '';
      var sec = function (ms) { return (Math.round(ms / 100) / 10).toFixed(1) + ' s'; };
      var parts = (rec.steps || []).filter(function (s) { return s[0].indexOf('you: ') !== 0 && s[1] >= 50; })
        .map(function (s) { return s[0] + ' ' + sec(s[1]); });
      var mk = rec.marks || {};
      var lock = ('barcode locked' in mk) ? ' · barcode locked at ' + sec(mk['barcode locked']) : '';
      return '<div id="rs-timing" style="font-size:0.72rem;color:var(--text-dim,#888);line-height:1.45;margin:0.1rem 0 0.6rem">'
        + '⏱ App time ' + sec(rec.app) + (parts.length ? ' (' + parts.join(' · ') + ')' : '')
        + ' · waiting on you ' + sec(rec.you) + lock + '</div>';
    } catch (e) { return ''; }
  };

  // ── Phase 3: staged pipeline with visible status ──
  var _biStop = false;   // v0.9.897 (Brad): the Identifying screen had no way out
  // v0.9.1910: the wrapper books what the named steps inside did not — the
  // catalog look-ups and checks — so the steps always add up to the whole.
  async function _biPipeline(fullCanvas, workCanvas, lockedBc, eraHint, opts) {
    var t = _rtNow(), you0 = _rt ? _rt.you : 0, n0 = _rt ? _rt.steps.length : 0;
    try { return await _biPipelineCore(fullCanvas, workCanvas, lockedBc, eraHint, opts); }
    finally {
      if (_rt && !_rt.done) {
        var named = 0;
        for (var i = n0; i < _rt.steps.length; i++) if (_rt.steps[i][0].indexOf('you: ') !== 0) named += _rt.steps[i][1];
        _rtStep('catalog & checks', (_rtNow() - t) - named - (_rt.you - you0));
      }
    }
  }
  // v0.9.1949: a test runs Photo ID on a canvas it drew, with the real stages
  // (photo_fixes_1949_tests). Nothing in the app calls it.
  window._biPipelineOnCanvas = function (c, opts) { return _biPipeline(c, c, (opts && opts.lockedBc) || null, '', opts || {}); };
  // v0.9.1955 — ONE reading step for Photo ID and the Your Picture box
  // (Brad: "lets have a option check box that when you load a picture, it
  // automatically starts to read it in the background"). Stages 1 and 2 —
  // the barcode, the quick read of the lettering, the 7-digit rule, the closer
  // look — live HERE, so the box and Photo ID can never read the same picture
  // two different ways. st(key, icon, text, color) draws a stage line (the
  // box passes a no-op); stopped() says the reader was told to stop.
  // -> { cancel: true } or { out, bc, bcResult, ocrText, rawCands,
  //      numsFromFullFrame, closerUnsure }
  async function _biReadPicture(fullCanvas, workCanvas, lockedBc, eraHint, opts, st, stopped) {
    st = st || function () {};
    stopped = stopped || function () { return false; };
    var out = { bcMaker: '', ocrDesc: '', ocrNums: [], why: {} };
    var _cw = function (c) { return c ? ((c.width | 0) + 'x' + (c.height | 0)) : '-'; };
    var rec = { t: new Date().toISOString().slice(5, 19), v: (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '?'),
                dev: _biDeviceWord(), src: (opts && opts.source) || '', full: _cw(fullCanvas), work: _cw(workCanvas),
                crop: !!(fullCanvas && workCanvas && fullCanvas !== workCanvas && _cw(fullCanvas) !== _cw(workCanvas)),
                bc: '', filter: '', quick: '', turned: '', closer: '', got: '' };
    var _recDone = function (got) {
      rec.got = got;
      if (out.bcMaker) rec.bc = rec.bc + ' → ' + out.bcMaker + (out.bcOutsideCrop ? ' (outside crop)' : '');
      _biRecordSave(rec);
    };

    // Stage 1 — barcode (always from the FULL frame)
    st('bc', '<span class="bi-spin">⟳</span>', 'Barcode: looking…');
    var _rtBc = _rtNow();   // v0.9.1910
    var bc = lockedBc, bcResult = null;
    if (!bc) {
      // v0.9.1468 WYSIWYG: hunt the user's CROP first; the viewfinder frame
      // only as fallback, and flagged — a barcode found outside the crop may
      // belong to a neighboring box (how a Lionel barcode hijacked the MTH
      // flat car scan).
      var found = await _biDetectCanvas(workCanvas);
      if (!(found && found.length) && fullCanvas && fullCanvas !== workCanvas) {
        found = await _biDetectCanvas(fullCanvas);
        if (found && found.length) out.bcOutsideCrop = true;
      }
      bc = found && found.length ? found[0] : null;
    }
    if (bc) {
      rec.bc = String(bc.rawValue || '').slice(0, 20);
      try { bcResult = await decodeBarcode(bc, eraHint); } catch (e) {}
      if (bcResult) {
        out.bcMaker = (bcResult.manufacturer && bcResult.manufacturer !== 'Unknown') ? bcResult.manufacturer : '';
        var bcTxt = out.bcMaker ? ('✓ ' + bc.rawValue + ' → ' + out.bcMaker) : ('✓ ' + bc.rawValue);
        if (bcResult.masterItem) bcTxt += ' — matched ' + bcResult.itemNum + (bcResult.learnedMap ? ' (saved from an earlier scan)' : '');
        else if (bcResult.multipleMatches) bcTxt += ' — ' + bcResult.candidates.length + ' possible items';
        st('bc', '📊', 'Barcode: ' + bcTxt, '#2ecc71');
      } else st('bc', '📊', 'Barcode: ✓ ' + bc.rawValue, '#2ecc71');
    } else st('bc', '➖', 'Barcode: none found (fine for bare items)');
    _rtStep('barcode', _rtNow() - _rtBc);
    if (stopped()) return { cancel: true };

    // v0.9.1968: what the barcode already settled. An exact match in the
    // catalog's own barcode column is a fact about this box — the lettering is
    // not read at all. A barcode that named items some other way (Lionel's
    // five-digit decode is a guess: a modern 7-digit item's barcode does not
    // carry its number) still gets the QUICK lettering read, which catches a
    // label that disagrees — but never the slow closer look (Brad waited ~20 s
    // for it after the barcode had named his caboose). Not when the barcode
    // came from OUTSIDE the crop: that one may belong to a neighbouring box.
    var _bcNamed = !!(bcResult && !out.bcOutsideCrop && (bcResult.masterItem || (bcResult.multipleMatches && (bcResult.candidates || []).length)));
    if (_bcNamed && bcResult.byCatalogUpc && bcResult.masterItem && !(opts && opts.ignoreNums)) {
      st('ocr', '➖', 'Lettering: not needed — the barcode matched your catalog');
      _recDone('barcode ' + String(bcResult.itemNum || ''));
      return { out: out, bc: bc, bcResult: bcResult, ocrText: '', rawCands: [],
               numsFromFullFrame: false, closerUnsure: false, bcSettled: true };
    }

    // 2026-11-03 ([stated] Brad 11:51 CT): the Add screen is filtered to one
    // maker and the barcode names another → ask, never decide quietly:
    // "The barcode says MTH but your filter is Lionel — clear the filter?"
    // Clear = the Add screen's own Clear filters (_clearAddFilters); Keep = the
    // filter stays and rules every read below (strict filters, 2026-11-01).
    if (out.bcMaker && !out.bcOutsideCrop && opts && opts.addFilters && typeof opts.askFilter === 'function' && !opts.ignoreNums) {
      var _fp = _biPreferOf(opts);
      var _fm = (_fp && _fp.manufacturer) ? String(_fp.manufacturer) : '';
      if (_fm && _bcMfrKey(_fm) !== _bcMfrKey(out.bcMaker)) {
        st('ocr', '❓', rrEsc(RR_PHOTO_ID_CLOSER.filterStage.replace(/\{bc\}/g, out.bcMaker).replace(/\{filter\}/g, _fm)), _BC_AMBER);
        var _fa = await opts.askFilter(out.bcMaker, _fm);
        if (stopped() || _fa === 'cancel') { rec.filter = 'asked ' + out.bcMaker + ' vs ' + _fm + ' → stopped'; _recDone('stopped'); return { cancel: true }; }
        if (_fa === 'clear' && typeof window._clearAddFilters === 'function') { try { window._clearAddFilters(); } catch (eCF) {} }
        rec.filter = 'asked ' + out.bcMaker + ' vs ' + _fm + ' → ' + (_fa === 'clear' ? 'cleared' : 'kept');
      }
    }

    // Stage 2 — label / lettering OCR (from the WORK canvas = crop)
    st('ocr', '<span class="bi-spin">⟳</span>', 'Lettering: reading…');
    var ocrText = '';
    var _uprightWords = -1;           // 2026-11-03: sure words in the quick read (-1 = not read)
    var _numsFromFullFrame = false;   // v0.9.1464: numbers read outside the user's crop
    try {
      var T = await _rtTime('label reader start', _ensureTesseract());
      var o = await _rtTime('label read', T.recognize(_bcPreprocessForOCR(workCanvas), 'eng', {}));
      _uprightWords = _biSureWords(o);   // 2026-11-03: is this picture the right way up?
      ocrText = (o && o.data && o.data.text) || '';
      // v0.9.1108 (Brad's MTH lamp-set box, phone flow): he cropped tight to
      // the barcode, slicing the printed 11-90012 in half at the crop edge.
      // The barcode named the maker from the FULL shot, then the lettering
      // starved inside the crop and the flow dead-ended — while the desktop,
      // reading an uncropped shot of the same box, sailed through. When the
      // crop yields no item number and it is genuinely smaller than the full
      // frame, the full frame gets one free try before giving up. Same
      // reader, no reads spent.
      if (!(_extractItemNumberCandidates(ocrText || '') || []).length && fullCanvas && workCanvas
          && (fullCanvas.width > workCanvas.width * 1.15 || fullCanvas.height > workCanvas.height * 1.15)) {
        var o2 = await _rtTime('label read (whole photo)', T.recognize(_bcPreprocessForOCR(fullCanvas), 'eng', {}));
        var t2 = (o2 && o2.data && o2.data.text) || '';
        // v0.9.1464: these numbers came from OUTSIDE the user's crop — they
        // may belong to a neighboring box he deliberately cropped away.
        // Flag them so the catalog stage ASKS instead of silently matching.
        if ((_extractItemNumberCandidates(t2) || []).length) { ocrText = t2; _numsFromFullFrame = true; }
      }
    } catch (e) {}
    if (stopped()) return { cancel: true };
    var rawCands = ocrText ? _extractItemNumberCandidates(ocrText) : [];
    rec.quick = ((rawCands || []).length ? (rawCands.map(function (c) { return c && c.raw; }).slice(0, 4).join(',') + ' | ') : (ocrText ? 'no number | ' : 'nothing | '))
      + rrPhotoIdRecordText(ocrText) + (_numsFromFullFrame ? ' (whole photo)' : '') + (_uprightWords >= 0 ? ' [sure words ' + _uprightWords + ']' : '');
    // v0.9.1949 (Brad's Woodruff 2-pack box end, "1927690" printed big and
    // clear: "you should easily read this number"): a bare 7-digit number is
    // only taken as Lionel's when "Lionel" is also in the shot — the July rule
    // that keeps stray digits on crowded cartons out. This end of the box does
    // not say Lionel, so the number was thrown away. When nothing else was
    // read, a 7-digit number that IS in the catalog is kept: the catalog check
    // is the safety the word was standing in for.
    if (ocrText && !(rawCands || []).length && !(opts && opts.ignoreNums)) {
      try { rawCands = await _bcSevenDigitInCatalog(ocrText); } catch (e7) { rawCands = []; }
    }
    // v0.9.1950 (Brad, same box: "still can't read it"). The quick look above
    // reads the lettering ONE way; on his photo — black print on a red label,
    // screen stripes across it — it found nothing at all, so the 7-digit rule
    // never had a number to keep. The Photo Inbox's reader looks several ways
    // (close-up thirds, flipped colors, digits only, color by color, white
    // print) and stops when the catalog confirms one: it read 1927690 off the
    // same picture. So when the quick look finds no number, the same picture
    // goes to it before Photo ID gives up. Free; a number the catalog does not
    // confirm is not kept. tests/photo_closer_1950_tests.js.
    // 2026-11-03 (Mike Caruso's iPhone — PLAN_2026-11-03_PHOTO_ID_IPHONE): his
    // box label reads cleanly upright; turned sideways the quick look reads no
    // number and the closer look finds stray 3-digit numbers in the noise. So
    // before the closer look, the same quick reader gets the picture turned a
    // quarter-turn each way (RR_PHOTO_ID_CLOSER.turns). A number read that way
    // is kept only when the catalog has it, inside the barcode's maker and the
    // screen's filters (_biTurnedKeep). Free, and only on a miss.
    var _tPref = _biCloserPrefer(opts, out);
    var _turnT = (typeof T !== 'undefined') ? T : null;
    // Only when the upright read holds almost no sure words (measured on three
    // real pictures: text-rich upright ones 26, every sideways one 0 — see
    // RR_PHOTO_ID_CLOSER.turnBelowWords) — a readable picture the right way up
    // that simply has no number costs no extra time.
    if (_turnT && workCanvas && !_bcNamed && !(rawCands || []).length && !(opts && opts.ignoreNums)
        && _uprightWords >= 0 && _uprightWords < RR_PHOTO_ID_CLOSER.turnBelowWords) {   // (worded apart from the closer look's line: photo_id_narrow_1968 plants on that one)
      var _tLog = [];
      for (var _ti = 0; _ti < RR_PHOTO_ID_CLOSER.turns.length && !(rawCands || []).length; _ti++) {
        var _deg = RR_PHOTO_ID_CLOSER.turns[_ti];
        st('ocr', '<span class="bi-spin">⟳</span>', RR_PHOTO_ID_CLOSER.turning);
        try {
          var _ot = await _rtTime('label read (turned)', _turnT.recognize(_bcPreprocessForOCR(_biTurnCanvas(workCanvas, _deg)), 'eng', {}));
          var _tt = (_ot && _ot.data && _ot.data.text) || '';
          var _tc = _extractItemNumberCandidates(_tt);
          var _tk = _tc.length ? await _biTurnedKeep(_tc, _tPref, out) : [];
          _tLog.push(_deg + ': ' + (_tk.length ? 'kept ' + _tk.map(function (c) { return c.raw; }).join(',')
            : (_tc.length ? 'not in catalog ' + _tc.map(function (c) { return c.raw; }).slice(0, 3).join(',') : 'no number')));
          if (_tk.length) { rawCands = _tk; ocrText = _tt; out.why.turned = _deg; }
        } catch (eT) { _tLog.push(_deg + ': failed'); }
        if (stopped()) { rec.turned = _tLog.join('; '); _recDone('stopped'); return { cancel: true }; }
      }
      rec.turned = _tLog.join('; ');
    }
    var _closerUnsure = false;   // v0.9.1951: the closer look read numbers but confirmed none
    var _closerNone = '';         // 2026-11-03: the closer look, narrowed to a maker, kept nothing
    if (!(rawCands || []).length && !_bcNamed && !(opts && opts.ignoreNums) && typeof window.rrFreeReadBlob === 'function') {   // v0.9.1968: not once the barcode named items
      st('ocr', '<span class="bi-spin">⟳</span>', RR_PHOTO_ID_CLOSER.reading);
      try {
        var _frBlob = await new Promise(function (res) { workCanvas.toBlob(res, 'image/jpeg', 0.95); });
        // v0.9.1975: the reader gets the Add screen's filters (maker, scale,
        // era) — the same preference the Photo Inbox gives it — so a number
        // only another maker's catalog knows (a car's "LT WT 43725" = a
        // Marklin HO coach) never counts as confirmed while filtered to Lionel O.
        var _frPref = _tPref;   // v0.9.1977 the screen's filters; 2026-11-03 + the barcode's maker (_biCloserPrefer)
        var _frNarrow = !!(_frPref && _frPref.eras && _frPref.eras.length);
        // photoid666: each pass is shown as it starts (never a frozen-looking line)
        var _frOpt = { barcodeDone: true, onPass: function (n, of) {
          st('ocr', '<span class="bi-spin">⟳</span>', RR_PHOTO_ID_CLOSER.readingPass.replace('{n}', String(n)).replace('{of}', String(of)));
          rec.closerPass = n + '/' + of;
        } };
        var _frT0 = Date.now();
        var _fr = _frBlob ? await _rtTime('label read (closer)', window.rrFreeReadBlob(_frBlob, 2400, _frPref, _frOpt)) : null;
        rec.closerMs = Date.now() - _frT0;
        if (_fr && _fr.passMs) rec.passMs = _fr.passMs.join(',');
        rec.closer = _fr ? ((_fr.matched ? 'sure ' : 'unsure ') + String(_fr.num || '-') + ' | in ' + ((_fr.dbg && _fr.dbg.inEra) || []).slice(0, 4).join(',')
          + ' | out ' + ((_fr.dbg && _fr.dbg.offEra) || []).slice(0, 4).join(',') + (_frNarrow ? ' | maker ' + (_frPref.manufacturer || '') : '')) : 'no answer';
        if (_fr && _fr.matched && _fr.num) rawCands = [{ raw: String(_fr.num), mfr: '' }];
        else if (_fr) {
          // v0.9.1951 (Brad's screenshot of the whole screen: the browser's
          // "IPD Jobs Reports 2026" and "2026 Timesheets" read 2026 twice and
          // outvoted the box's 1927690, read once — nothing confirmed, so
          // "no item number read"). The numbers it read that the CATALOG knows
          // are offered as choices instead, longest first — the same "which
          // one is YOUR item?" Photo ID asks of a shelf photo. Nothing is
          // picked for him.
          var _frKnown = _bcCloserChoices(_fr, _frNarrow);
          if (_frKnown.length) { rawCands = _frKnown.map(function (n) { return { raw: n, mfr: '' }; }); _closerUnsure = true; }
          else if (_frNarrow && _frPref._fromBarcode) _closerNone = _frPref._fromBarcode;
        }
      } catch (eFR) {}
      if (stopped()) { rec.closer = (rec.closer || 'stopped at pass ' + (rec.closerPass || '?')); _recDone('stopped'); return { cancel: true }; }   // photoid666: a stopped read is recorded too
    }
    // v0.9.691: "Not this — identify the item by AI" re-run: printed numbers
    // in frame belong to NEIGHBORING items — ignore them all.
    if (opts && opts.ignoreNums) rawCands = [];
    var _leadOne = '';   // photoid666: "1666" read where "666" may be printed — asked, never chosen
    if ((rawCands || []).length && !(opts && opts.ignoreNums)) {
      try {
        var _lo = await _biLeadOneTwins(rawCands, _tPref, out);
        if (_lo.length) { rawCands = rawCands.concat(_lo.map(function (x) { return { raw: x.raw, mfr: x.mfr }; })); _closerUnsure = true; _leadOne = _lo[0].from + ' or ' + _lo[0].raw; rec.leadOne = _leadOne; }
      } catch (eLO) {}
    }
    out.ocrNums = (rawCands || []).map(function (c) { return String((c && (c.raw || c.num || c.itemNum)) || c || '').trim(); })
      .filter(function (v) { return v && v !== '[object Object]'; });
    // carry the extractor's maker tag too (e.g. MTH pattern hit)
    if (!out.bcMaker) { var _cm = (rawCands || []).map(function (c) { return c && c.mfr; }).filter(Boolean)[0]; if (_cm) out.bcMaker = _cm; }
    out.ocrDesc = ocrText ? _bcDescriptionGuess(ocrText, out.ocrNums[0] || null) : '';
    if (opts && opts.ignoreNums) out.ocrDesc = '';
    var kwMfr = ocrText ? _mfrFromKeywords(ocrText) : '';
    if (!out.bcMaker && kwMfr) out.bcMaker = kwMfr;
    if (_closerUnsure && out.ocrNums.length) st('ocr', '🔤', RR_PHOTO_ID_CLOSER.lettering, _BC_AMBER);   // v0.9.1951: no green tick on a guess
    else if (_closerNone && !out.ocrNums.length) st('ocr', '➖', RR_PHOTO_ID_CLOSER.noneOfMaker.replace('{maker}', _closerNone));   // 2026-11-03: honest, never another maker's numbers
    else
    st('ocr', out.ocrNums.length ? '🔤' : '➖',
       'Lettering: ' + (out.ocrNums.length ? ('✓ found ' + out.ocrNums.slice(0, 3).join(', ')) : (ocrText ? 'no item number read' : 'nothing readable')),
       out.ocrNums.length ? '#2ecc71' : null);

    _recDone(out.ocrNums.length ? ((_closerUnsure ? 'choices ' : 'read ') + out.ocrNums.slice(0, 4).join(',') + (out.why.turned ? ' (turned ' + out.why.turned + ')' : '')) : 'no number');
    return { out: out, bc: bc, bcResult: bcResult, ocrText: ocrText, rawCands: rawCands,
             numsFromFullFrame: _numsFromFullFrame, closerUnsure: _closerUnsure, leadOne: _leadOne };
  }

  async function _biPipelineCore(fullCanvas, workCanvas, lockedBc, eraHint, opts) {
    var d = _biOverlay(
      '<div style="width:100%;max-width:560px">'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin:0.2rem 0 0.6rem">'
      + '<div style="color:var(--text,#fff);font-family:var(--font-head,sans-serif);font-size:1.02rem">🔎 Identifying…</div>'
      + '<button id="bi-stop-btn" style="padding:0.35rem 0.85rem;border-radius:8px;border:1.5px solid #8b8e94;background:var(--bg-card);background:color-mix(in srgb, rgb(139,142,148) 12%, var(--bg-card));color:var(--t-red);font-family:var(--font-body,sans-serif);font-weight:700;font-size:0.8rem;cursor:pointer">Stop</button>'
      + '</div>'
      + '<style>@keyframes bispin{to{transform:rotate(360deg)}}.bi-spin{display:inline-block;animation:bispin 0.9s linear infinite}</style>'
      + '<div id="bi-stages" style="display:flex;flex-direction:column;gap:0.45rem;font-size:0.86rem;font-family:var(--font-body,sans-serif)"></div>'
      + '<div id="bi-actions" style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.8rem"></div>'
      + '</div>');
    var stagesEl = d.querySelector('#bi-stages');
    // Stop is checked between stages and around every slow await — pressing it
    // hands control straight back to the wizard (callers treat __biCancel like
    // a user cancel; nothing is filled, nothing is saved).
    _biStop = false;
    var _stopBtn = d.querySelector('#bi-stop-btn');
    if (_stopBtn) _stopBtn.onclick = function () { _biStop = true; _stopBtn.disabled = true; _stopBtn.textContent = 'Stopping…'; };
    var rows = {};
    function st(key, icon, text, color) {
      if (!rows[key]) {
        var r = document.createElement('div');
        r.style.cssText = 'padding:0.55rem 0.7rem;border-radius:9px;background:var(--surface2,#1d2040);border:1px solid var(--border,#333);color:var(--text-mid,#ccc)';
        stagesEl.appendChild(r); rows[key] = r;
      }
      rows[key].innerHTML = '<span style="margin-right:0.4rem">' + icon + '</span>' + text;
      if (color) rows[key].style.borderColor = color;
    }
    var _rpOpts = Object.assign({}, opts || {}, { askFilter: function (bcM, fM) { return _rtWait('filter question', _biFilterAsk(bcM, fM)); } });   // 2026-11-03
    var _rp = await _biReadPicture(fullCanvas, workCanvas, lockedBc, eraHint, _rpOpts, st, function () { return _biStop; });
    if (_rp.cancel) return { __biCancel: true };
    var out = _rp.out, bc = _rp.bc, bcResult = _rp.bcResult, ocrText = _rp.ocrText, rawCands = _rp.rawCands;
    var _numsFromFullFrame = _rp.numsFromFullFrame, _closerUnsure = _rp.closerUnsure;

    // Stage 3 — master lookup (printed number WINS over barcode)
    st('master', '<span class="bi-spin">⟳</span>', 'Catalog: checking…');
    // v0.9.690 (Brad's shelf photo): 2+ DIFFERENT numbers in one shot usually
    // means neighboring boxes crept into the frame (0209 barrels + 3424-100
    // signal set + 3656 …) — never bet on the first one. Ask which, or none.
    var _chose = false, _choseNum = '', _varLater = false, _oneType = '';   // photoidfix (2026-11-11): a choice he made / the variation is asked on the Add screen
    var _addFlow = !!(opts && opts.addFilters);   // the Add screen (its variation step asks); Research keeps its lists
    var _dnums = Array.from(new Set(out.ocrNums));
    var _dbases = Array.from(new Set(_dnums.map(function (n) { return String(n).replace(/-\d{1,3}$/, '').replace(/[A-Z]{1,2}$/i, ''); })));
    var _outsideCrop = _numsFromFullFrame && _dnums.length > 0 && _dbases.length < 2;   // v0.9.1464
    if (_dbases.length >= 2 || _outsideCrop || (_closerUnsure && _dnums.length)) {
      st('master', '❓', _closerUnsure ? RR_PHOTO_ID_CLOSER.stage
        : _outsideCrop
        ? 'Catalog: a number was read OUTSIDE your crop — is it your item?'
        : 'Catalog: ' + _dnums.length + ' different numbers in the shot — which one is YOUR item?', _BC_AMBER);
      var _pickN = await _rtWait('pick a number', _biNumPicker(_dnums, _rp.leadOne ? RR_PHOTO_ID_CLOSER.leadOne.replace('{nums}', _rp.leadOne)
        : _closerUnsure ? RR_PHOTO_ID_CLOSER.choose
        : _outsideCrop
        ? 'Your crop had no readable number, but ' + _dnums.slice(0, 3).join(', ') + ' was read from the FULL photo (outside your crop). Is that your item?'
        : null));
      if (_pickN === 'none' || _pickN === 'cancel') {
        out.ocrNums = []; rawCands = []; out.ocrDesc = '';
        st('master', '➖', 'Catalog: numbers skipped — identifying the item itself');
      } else {
        _chose = true; _choseNum = _pickN;   // photoidfix: he tapped the number — no "Found it" after this (review fix: for THAT number only)
        out.ocrNums = [_pickN];
        rawCands = (rawCands || []).filter(function (c) { return c && String(c.raw) === _pickN; });
        st('master', '🔤', 'Catalog: using ' + _pickN, '#2ecc71');
      }
    }
    // v0.9.1968: both pick lists below are narrowed first (_biNarrow) — by the
    // maker the barcode or the box proved, then the Add screen's filters.
    var _nctx = { mfr: out.bcMaker || '', addFilters: !!(opts && opts.addFilters), prefer: (opts && opts.prefer) || null };
    if (bcResult && bcResult.multipleMatches && (bcResult.candidates || []).length > 1) {
      var _bcLeft = _biNarrow(bcResult.candidates, _nctx);
      if (_bcLeft.length === 1) {
        bcResult = Object.assign({}, bcResult, { masterItem: _bcLeft[0], itemNum: _bcLeft[0].itemNum, variation: _bcLeft[0].variation || '',
          multipleMatches: false, candidates: _bcLeft, narrowed: true });
      } else bcResult = Object.assign({}, bcResult, { candidates: _bcLeft });
    }
    var pick = null, verified = '';
    // v0.9.1975 (Brad: Photo ID said "Found it" for a Marklin HO coach while
    // the Add screen said Lionel O): a number whose ONLY catalog rows sit
    // outside the Add screen's filters is never taken as the answer. The other
    // numbers read get their turn first; if none fits, those rows are offered
    // below the "Outside your filter" divider — his choice, never an auto-pick.
    var _outsideRows = [];
    var _fitsAdd = function (h) { return _biFits(h, opts); };   // v0.9.1977: one answer for every screen
    for (var i = 0; i < out.ocrNums.length && !pick; i++) {
      var n = out.ocrNums[i];
      var lk = rrNumSpellings(n);
      // v0.9.1468 (Brad's 30-7099D): labels often print a suffixed form of
      // the catalog number — try the suffix-stripped base too, same
      // convention baseItemNum() uses app-wide.
      var nb = n.replace(/[A-Za-z]{1,2}$/, '');
      if (nb && nb !== n && nb.length >= 2) rrNumSpellings(nb).forEach(function (x) { if (lk.indexOf(x) < 0) lk.push(x); });
      var hits = _biNarrow(await _findMasterItemsAllEras(lk), _nctx);   // v0.9.1968
      if (hits.length && !hits.some(_fitsAdd)) {   // v0.9.1975: nothing here fits the filters
        hits.forEach(function (h) { if (!h._offEra) h._offEra = (typeof _eraLabel === 'function' && _eraLabel(h._era)) || 'another catalog'; _outsideRows.push(h); });
        continue;
      }
      if (hits.length === 1) { pick = hits[0]; verified = 'label'; }
      else if (hits.length > 1) {
        // photoidfix: ONE item's variations go straight on (the variation step
        // asks, with the differences); several different things ask which first
        var th = await _biChooseThing(hits, { itemNum: n }, _addFlow);
        if (th.pick) { pick = th.pick; verified = 'label'; _varLater = th.varLater; _oneType = th.oneType || ''; if (th.chosen) { _chose = true; _choseNum = th.pick.itemNum; } }
        else if (th.notInList) { out.typedNum = th.notInList.itemNum; }
        break;   // backed out → the later stages / the could-not-tell card, as before
      }
    }
    if (pick && bcResult && (bcResult.masterItem || bcResult.multipleMatches)) {
      // v0.9.1468: agreement is judged on the suffix-stripped BASE number
      // (30-7099D and 30-7099 are the same product to a human).
      var _bcBase = function (v) { return rrNumBare(v || '').toLowerCase().replace(/[a-z]{1,2}$/, ''); };
      var agree = (bcResult.masterItem && _bcBase(bcResult.masterItem.itemNum) === _bcBase(pick.itemNum))
        || (bcResult.candidates || []).some(function (c) { return _bcBase(c.itemNum) === _bcBase(pick.itemNum); });
      if (agree) verified = 'barcode+label';
      else if (bcResult.masterItem) {
        // v0.9.1468: label and barcode point at DIFFERENT items — never
        // assume; the user picks. (Label stays the default on cancel: it was
        // read off the item itself.)
        var _lN = pick.itemNum, _bN = bcResult.masterItem.itemNum;
        st('master', '❓', 'Catalog: label reads ' + _lN + ', barcode decodes to ' + _bN + ' — which is YOUR item?', _BC_AMBER);
        var _sel = await _rtWait('pick a number', _biNumPicker([_lN + ' — from the label', _bN + ' — from the barcode'],
          'The printed label reads <b>' + _lN + '</b> but the barcode decodes to <b>' + _bN + '</b>. Which is YOUR item?'));
        if (_sel && _sel !== 'none') _chose = true;   // photoidfix: he picked label or barcode (review fix: "None of these" is not a pick)
        if (_sel && String(_sel).indexOf(_bN) === 0) { pick = bcResult.masterItem; verified = 'barcode'; }
        else st('master', '📖', 'Catalog: ✓ using the label — ' + _lN, '#2ecc71');
      }
    }
    if (!pick && bcResult) {
      // v0.9.1464: a learned-map hit is NOT the same confidence as a real
      // barcode decode — it is a memory, and memories can be wrong.
      if (bcResult.masterItem) { pick = bcResult.masterItem; verified = bcResult.learnedMap ? 'learned' : 'barcode'; }
      else if (bcResult.multipleMatches) {
        var th2 = await _biChooseThing(bcResult.candidates, bcResult, _addFlow);   // photoidfix: the same rule
        if (th2.pick) { pick = th2.pick; verified = 'barcode'; _varLater = th2.varLater; _oneType = th2.oneType || ''; if (th2.chosen) { _chose = true; _choseNum = th2.pick.itemNum; } }
        else if (th2.notInList) { out.typedNum = th2.notInList.itemNum; }
      }
    }
    if (!pick && !out.typedNum && _outsideRows.length) {   // v0.9.1975
      st('master', '❓', 'Catalog: ' + _outsideRows[0].itemNum + ' is not in your filters — is it yours?', _BC_AMBER);
      var chO = await _rtWait('pick the item', showCandidatePicker(_outsideRows, { itemNum: _outsideRows[0].itemNum }));
      if (chO && !chO.__notInList) { pick = chO; verified = 'label'; _chose = true; _choseNum = chO.itemNum; _varLater = false; }   // this list shows the variations — his pick stands
      else if (chO && chO.__notInList) { out.typedNum = chO.itemNum; }
    }
    out.isBoxShot = !!(bc || out.ocrNums.length);   // barcode or printed SKU = it's a box/label
    if (pick) {
      st('master', '📖', 'Catalog: ✓ ' + pick.itemNum + ' — ' + (pick.description || '').substring(0, 40), '#2ecc71');
      st('ai', '➖', 'Close look: not needed');
      // review fix: "chosen" only when the item IS the number he tapped / picked —
      // a barcode fallback to another number still gets the card
      var _choseIt = _chose && (!_choseNum || rrNumBare(String(_choseNum)).toLowerCase() === rrNumBare(String(pick.itemNum)).toLowerCase());
      return { handled: true, _boxPhoto: out.isBoxShot, itemNum: pick.itemNum, variation: _varLater ? '' : (pick.variation || ''), masterItem: pick,
               _chosen: _choseIt,   // photoidfix: a choice he just made is not confirmed a second time
               _oneThing: _varLater, _oneType: _oneType,   // the variation step lists every row of this thing (its tab + number [+ type when split])
               manufacturer: out.bcMaker || '', roadName: _varLater ? '' : (pick.roadName || ''), description: pick.description || '',   // review fix: no one variation's road name before it is chosen
               verifiedBy: verified, learnedMap: (verified === 'learned'), rawBarcode: (bc && bc.rawValue) || '',
               cautionNote: (out.bcOutsideCrop && verified === 'barcode') ? 'The barcode was read OUTSIDE your crop — make sure this is YOUR item.' : '',
               verifiedNote: (verified === 'barcode+label' ? '✓ Barcode + lettering agree' : (verified === 'label' ? '✓ Read from the printed number' : (verified === 'learned' ? '↺ Saved from an earlier scan of this barcode — double-check it' : '✓ Barcode match'))),
               eraTag: (typeof _eraLabel === 'function') ? _eraLabel(pick._era) : '',
               isSet: String(pick.itemType || '').toLowerCase() === 'set' };
    }
    if (out.typedNum) {
      st('master', '📖', 'Catalog: not there — adding ' + out.typedNum + ' manually');
      if (_biStop) return { __biCancel: true };
      var aiR0 = null;
      if (_bcArOn()) {   // v0.9.1927: the close look is Auto Read — beta feature
        st('ai', '<span class="bi-spin">⟳</span>', 'Close look: getting the details…');
        aiR0 = await _rtTime('photo reader', _bcAiRescue(workCanvas, eraHint, out.why, out.bcMaker));
        st('ai', '🔍', aiR0 ? 'Close look: ✓ details read' : 'Close look: no extra details', aiR0 ? '#2ecc71' : null);
      }
      return { handled: true, _boxPhoto: out.isBoxShot, itemNum: out.typedNum, variation: '', notInMaster: true,
               manufacturer: out.bcMaker || (aiR0 && aiR0.manufacturer) || '',
               labelDescription: (aiR0 && aiR0.labelDescription) || out.ocrDesc,
               description: (aiR0 && aiR0.description) || out.ocrDesc,
               aiMeta: (aiR0 && aiR0.aiMeta) || null,
               statusMessage: out.typedNum + ' — not in our catalog, adding manually…' };
    }
    // Printed-number-wins, not-in-catalog case (Brad rule): a clean maker-format
    // number read off the label IS the item number for the manual add — the AI
    // still runs for details (year/road/desc via aiMeta) but cannot override it.
    var _printed = null;
    if (out.ocrNums.length) {
      var _tagged = (rawCands || []).filter(function (c) { return c && c.mfr && c.raw; });
      _printed = (_tagged.length ? String(_tagged[0].raw) : out.ocrNums[0]);
    }
    if (_printed) {
      // v0.9.1780: before declaring it absent, ask whether ONE DIGIT of it was
      // misread. Only a clear winner on the label's own words is offered, and
      // it is offered as an AMBER caution, never a green tick — the green tick
      // on a wrong number is the complaint that produced this.
      var _near = await _bcNearMissRescue(_printed, ocrText, out.bcMaker);
      if (_near) {
        st('master', '📖', 'Catalog: ' + _printed + ' not there — ' + _near.itemNum + ' matches the label', _BC_AMBER);
        if (_biStop) return { __biCancel: true };
        return { handled: true, _boxPhoto: out.isBoxShot, itemNum: _near.itemNum,
                 variation: _near.variation || '', masterItem: _near,
                 manufacturer: out.bcMaker || '',
                 roadName: (_near.roadName || ''), description: (_near.description || ''),
                 eraTag: (typeof _eraLabel === 'function') ? _eraLabel(_near._era) : '',
                 cautionNote: 'The label read as ' + _printed + ', which is not in the catalog. '
                            + _near.itemNum + ' is one digit different and matches the wording on the label. '
                            + 'Check the number on your box before using this.',
                 statusMessage: 'Read ' + _printed + ' — offering ' + _near.itemNum };
      }
      st('master', '📖', 'Catalog: ' + _printed + ' not in the catalog — adding manually', _BC_AMBER);
      if (_biStop) return { __biCancel: true };
      var aiP = null;
      if (_bcArOn()) {   // v0.9.1927: the close look is Auto Read — beta feature
        st('ai', '<span class="bi-spin">⟳</span>', 'Close look: getting the details…');
        aiP = await _rtTime('photo reader', _bcAiRescue(workCanvas, eraHint, out.why, out.bcMaker));
        st('ai', '🔍', aiP ? 'Close look: ✓ details read' : 'Close look: no extra details', aiP ? '#2ecc71' : null);
      }
      return { handled: true, _boxPhoto: out.isBoxShot, itemNum: _printed, variation: '', notInMaster: true,
               manufacturer: out.bcMaker || (aiP && aiP.manufacturer) || '',
               labelDescription: (aiP && (aiP.labelDescription || aiP.description)) || out.ocrDesc,
               description: (aiP && (aiP.description || aiP.labelDescription)) || out.ocrDesc,
               aiMeta: (aiP && aiP.aiMeta) || null,
               verifiedNote: '✓ Read ' + _printed + ' off the label',
               statusMessage: _printed + ' — not in our catalog, adding manually…' };
    }
    // v0.9.1781: no number was read — but the LABEL'S WORDS were. Ask the
    // catalog about them before giving up and offering to spend a read.
    var _byWords = await _bcFindByLabelWords(ocrText, out.bcMaker);
    if (_byWords) {
      st('master', '📖', 'Catalog: no number, but the label matches ' + _byWords.itemNum, _BC_AMBER);
      if (_biStop) return { __biCancel: true };
      return { handled: true, _boxPhoto: out.isBoxShot, itemNum: _byWords.itemNum,
               variation: _byWords.variation || '', masterItem: _byWords,
               manufacturer: out.bcMaker || '',
               roadName: (_byWords.roadName || ''), description: (_byWords.description || ''),
               eraTag: (typeof _eraLabel === 'function') ? _eraLabel(_byWords._era) : '',
               cautionNote: 'No item number could be read from the label. '
                          + _byWords.itemNum + ' is the only catalog entry matching the wording on it. '
                          + 'Check the number on your box before using this.',
               statusMessage: 'No number read — offering ' + _byWords.itemNum };
    }
    st('master', '➖', 'Catalog: no direct match yet');

    // Stage 4 — AI (crop + everything we learned as hints)
    if (_biStop) return { __biCancel: true };
    // v0.9.1015 (Brad): the metered read is skipped when the user switched
    // photo ID reads off — the free stages above already ran.
    // v0.9.1473 (Brad): the paid read never runs as a silent tail of the
    // free Photo ID — only the 🤖 Auto Read button (or an explicit fail-card
    // choice) reaches it.
    // v0.9.1927: Auto Read is a beta feature. Without it there is no close
    // look to take — end here quietly, whatever the caller asked for.
    if (!_bcArOn()) {
      out.why.reason = 'notbeta';
      return { __biFail: true, out: out };
    }
    if (opts && opts.noAi && !opts.forceAi) {
      out.why.reason = 'freeonly';
      st('ai', '⏭', 'Close look: not run — Photo ID is the free pass. Auto Read takes the closer look.', 'var(--text-dim)');
      return { __biFail: true, out: out };
    }
    if (typeof rrAiOptedOut === 'function' && rrAiOptedOut() && !(opts && opts.forceAi)) {
      out.why.reason = 'optout';
      st('ai', '⏭', 'Close look: skipped — photo ID reads are turned off', 'var(--text-dim)');
      return { __biFail: true, out: out };
    }
    st('ai', '<span class="bi-spin">⟳</span>', 'Close look: reading the photo…');
    var aiR = await _rtTime('photo reader', _bcAiRescue(workCanvas, eraHint, out.why, out.bcMaker));
    if (_biStop) return { __biCancel: true };
    if (aiR) {
      st('ai', '🔍', 'Close look: ✓ ' + (aiR.itemNum || aiR.description || 'details read'), '#2ecc71');
      if (!aiR.labelDescription && out.ocrDesc) aiR.labelDescription = out.ocrDesc;
      if (!aiR.manufacturer && out.bcMaker) aiR.manufacturer = out.bcMaker;
      aiR._boxPhoto = out.isBoxShot;
      return aiR;
    }
    var aiWhy = out.why.reason === 'quota' ? 'daily limit reached' :
                out.why.reason === 'busy' ? "The photo reader is overloaded right now — worth retrying in a minute" :
                out.why.reason === 'hedge' ? "couldn't pin it down" :
                out.why.reason === 'noconsent' ? 'photo permission declined' :
                out.why.reason === 'offline' ? 'offline' : 'no confident answer';
    st('ai', '❌', 'Close look: ' + aiWhy, 'var(--accent)');
    return { __biFail: true, out: out };
  }

  // ── Phase 4 fail card ──
  // v0.9.690: chooser when a shot contains several different item numbers.
  // 2026-11-03 — "The barcode says MTH but your filter is Lionel — clear the
  // filter?" -> 'clear' | 'keep' | 'cancel' (Stop). Words: RR_PHOTO_ID_CLOSER.
  function _biFilterAsk(bcMaker, filterMaker) {
    return new Promise(function (resolve) {
      var d = document.getElementById('bi-overlay');
      var act = d && d.querySelector('#bi-actions');
      if (!act) { resolve('keep'); return; }
      var W = RR_PHOTO_ID_CLOSER;
      var say = function (t) { return rrEsc(String(t).replace(/\{bc\}/g, bcMaker).replace(/\{filter\}/g, filterMaker)); };
      act.innerHTML =
        '<div style="width:100%;color:#ffd27d;font-size:0.85rem;margin-bottom:0.3rem">' + say(W.filterAsk) + '</div>'
        + _biBtn({ act: 'fclear', txt: say(W.filterClear) }, 'border:1.5px solid var(--accent,#e8401c);color:var(--t-accent)')
        + _biBtn({ act: 'fkeep', txt: say(W.filterKeep) });
      var _poll = setInterval(function () { if (_biStop) { clearInterval(_poll); act.innerHTML = ''; act.onclick = null; resolve('cancel'); } }, 200);
      act.onclick = function (e) {
        var b = e.target.closest && e.target.closest('[data-bi]');
        if (!b) return;
        var a = b.getAttribute('data-bi');
        if (a !== 'fclear' && a !== 'fkeep') return;
        clearInterval(_poll);
        act.innerHTML = ''; act.onclick = null;
        resolve(a === 'fclear' ? 'clear' : 'keep');
      };
    });
  }
  window._biFilterAsk = _biFilterAsk;   // tests reach it here

  // ── photoidfix (2026-11-11) — THE ONE answer to "is this one item, or several
  // different things?" for every list Photo ID can reach (the printed number,
  // the closer-look chips, the barcode's several matches, "Wrong item?").
  // A thing = one catalog tab (maker + catalog + section: Marx O, Lionel PW -
  // Items, Lionel PW - Boxes …). Rows of ONE thing are its variations — chosen
  // ONCE on the Add screen's variation step. Rows of several things → a short
  // "Which item is it?" list (one row per thing, no variations) first.
  // Resolves { pick, varLater, chosen, notInList } — pick null = backed out.
  // review fix: + the exact number — a barcode's several matches can be
  // DIFFERENT numbers on one tab (6-30190 and its 7-digit reissues)
  function _biThingKey(m) { return String((m && (m._tab || m._era)) || '') + '|' + String((m && m.itemNum) || ''); }
  // review fix 2: on one tab + number, rows of DIFFERENT types that reuse the same
  // variation letters are different things (Pre-War No. 8: Electric Locomotive
  // A–D AND Trolley A, B) — the variation step shows one row per letter, so they
  // must be told apart first. Types that never share a letter stay ONE thing
  // (Marx 666: Var 3 is filed as a Set, its letter is its own).
  function _biSplitByType(rows) {
    var byVar = {}, split = false;
    (rows || []).forEach(function (m) {
      var v = String(m.variation || '').trim().toUpperCase(), t = String(m.itemType || '').trim();
      if (!v) return;
      if (byVar[v] !== undefined && byVar[v] !== t) split = true;
      byVar[v] = t;
    });
    return split;
  }
  function _biKeyer(rows) {
    var groups = {};
    (rows || []).forEach(function (m) { var k = _biThingKey(m); (groups[k] = groups[k] || []).push(m); });
    var splitK = {};
    Object.keys(groups).forEach(function (k) { if (_biSplitByType(groups[k])) splitK[k] = 1; });
    return function (m) { var k = _biThingKey(m); return splitK[k] ? k + '|' + String(m.itemType || '').trim() : k; };
  }
  function _biThings(rows) {
    var key = _biKeyer(rows), seen = {}, out = [];
    (rows || []).forEach(function (m) { var k = key(m); if (!seen[k]) { seen[k] = 1; out.push(m); } });
    return out;
  }
  function _biRowsOfThing(rows, m) { var key = _biKeyer(rows), k = key(m); return (rows || []).filter(function (r) { return key(r) === k; }); }
  // the type the variation step must hold to, when this thing was split by type ('' = none)
  function _biThingType(rows, m) { return _biSplitByType((rows || []).filter(function (r) { return _biThingKey(r) === _biThingKey(m); })) ? String(m.itemType || '').trim() : ''; }
  async function _biChooseThing(rows, scanResult, addFlow) {
    rows = rows || [];
    if (rows.length <= 1) return { pick: rows[0] || null, varLater: false, chosen: false };
    if (!addFlow) {   // Research (no Add screen, no variation step): the list it always had
      var chR = await _rtWait('pick the item', showCandidatePicker(rows, scanResult));
      if (!chR) return { pick: null };
      if (chR.__notInList) return { pick: null, notInList: chR };
      return { pick: chR, varLater: false, chosen: true };
    }
    var things = _biThings(rows);
    if (things.length === 1) return { pick: rows[0], varLater: true, chosen: false, oneType: _biThingType(rows, rows[0]) };
    var ch = await _rtWait('pick the item', showCandidatePicker(things, scanResult, { thingsOnly: true }));
    if (!ch) return { pick: null };
    if (ch.__notInList) return { pick: null, notInList: ch };
    return { pick: ch, varLater: _biRowsOfThing(rows, ch).length > 1, chosen: true, oneType: _biThingType(rows, ch) };
  }
  window._biChooseThing = _biChooseThing;   // tests reach it here

  function _biNumPicker(nums, msg) {
    return new Promise(function (resolve) {
      var d = document.getElementById('bi-overlay');
      var act = d && d.querySelector('#bi-actions');
      if (!act) { resolve(nums[0]); return; }
      act.innerHTML =
        '<div style="width:100%;color:#ffd27d;font-size:0.85rem;margin-bottom:0.3rem">' + (msg || 'I see more than one item number in this shot. Which one is the item you\'re adding?') + '</div>'
        + nums.slice(0, 6).map(function (n) { return _biBtn({ act: 'num:' + n, txt: n }); }).join('')
        + _biBtn({ act: 'none', txt: 'None of these — identify the item itself' }, 'border:1.5px solid var(--accent,#e8401c);color:var(--t-accent)');
      act.onclick = function (e) {
        var b = e.target.closest && e.target.closest('[data-bi]');
        if (!b) return;
        var a = b.getAttribute('data-bi');
        if (a !== 'none' && a.indexOf('num:') !== 0) return;
        act.innerHTML = ''; act.onclick = null;
        resolve(a === 'none' ? 'none' : a.slice(4));
      };
    });
  }

  function _biFailCard(out) {
    return new Promise(function (resolve) {
      var d = document.getElementById('bi-overlay');
      var act = d.querySelector('#bi-actions');
      // v0.9.1015: when the user has photo ID reads switched OFF, say so —
      // and don't offer "Take another look" (it would just skip again).
      var _optedOut = !!(out && out.why && out.why.reason === 'optout');
      var _freeOnly = !!(out && out.why && out.why.reason === 'freeonly');   // v0.9.1473
      var _noAr = !((typeof rrAutoReadOn === 'function') && rrAutoReadOn());   // v0.9.1927: beta feature
      act.innerHTML =
        '<div style="width:100%;color:var(--text-mid,#ccc);font-size:0.82rem;margin-bottom:0.3rem">'
        + (_noAr ? 'Photo ID couldn’t tell from this photo. You can:'
           : _optedOut ? 'The free readers couldn’t tell, and photo ID reads are turned off (see Preferences). You can:'
           : _freeOnly ? 'The free readers couldn’t tell — nothing was spent. You can:'
           : 'No confident ID. You can:')
        + '</div>'
        + _biBtn({ act: 'retake', txt: '↺ Retake photo' }, 'background:var(--accent,#e8401c);border:1.5px solid var(--accent,#e8401c);color:#fff')
        + ((_optedOut || _noAr) ? '' : _biBtn({ act: 'ai', txt: _freeOnly ? 'Auto Read — may use 1 of your daily reads' : 'Take another look' }, _freeOnly ? 'border:1.5px solid var(--gold,#d4a843);color:var(--gold,#d4a843)' : undefined))
        + _biBtn({ act: 'lens', txt: '🔍 Google Lens' })
        + _biBtn({ act: 'type', txt: '⌨ Type it in' })
        + _biBtn({ act: 'cancel', txt: 'Cancel' });
      act.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-bi]');
        if (b) resolve(b.getAttribute('data-bi'));
      });
    });
  }

  // ── Public entry ──
  // v0.9.1950 (Brad: "if you pick the add photo first, you can't use the free
  // reader, you hit photo id and then you have to select the photo again"):
  // start = { file }. With a file, the first pass skips the camera / picker
  // and opens on that picture — the crop screen, with Photo ID and Google
  // Lens. Retake still opens the camera as always. (v0.9.1955: the Read
  // picture button reads in the Your Picture box instead — rrReadPictureFile.)
  function _biFileToCanvas(f) {
    return new Promise(function (resolve) {
      var img = new Image(), u = '';
      img.onload = function () {
        var c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        try { URL.revokeObjectURL(u); } catch (e) {}
        resolve(c);
      };
      img.onerror = function () { try { URL.revokeObjectURL(u); } catch (e) {} resolve(null); };
      try { u = URL.createObjectURL(f); img.src = u; } catch (e) { resolve(null); }
    });
  }
  async function openBoxIdentify(onScanned, onCancel, eraHint, start) {
    var _startFile = (start && start.file) || null;
    var _addF = !!(start && start.addFilters);   // v0.9.1968: opened from the Add screen — its filters narrow the choices
    // v0.9.1977: a screen's own filters (Research) — asked at the moment of
    // reading, because its Filters panel can change them after it opens
    var _prefOf = function () { try { return (start && (start.prefer || (typeof start.preferFrom === 'function' && start.preferFrom()))) || null; } catch (eP) { return null; } };
    // v0.9.686 (Brad): device/browser BACK closes the identify overlay like
    // Cancel does, instead of navigating the app away underneath it.
    _biOnCancel = onCancel || null;
    // v0.9.1325: hoisted into a named function and re-armed at the top of the
    // loop below, because _biKill() POPS this entry and several paths call
    // _biKill() before showing the confirm/fail card and then `continue` — so
    // the SECOND pass through the flow had no BackStack entry at all. Symptom:
    // identify a box, press "Scan again" (or "Retake" on the fail card), and
    // the phone's Back button navigated the app out from under the still-open
    // camera overlay instead of closing it. The first pass handled Back
    // correctly, which is what made this easy to miss.
    var _biArmBack = function () {
      if (!window.BackStack) return;
      // Only arm if we do NOT already hold the entry. push() de-dupes the
      // stack but still calls history.pushState, so re-pushing while armed
      // would silently pile up history entries and Back would need several
      // presses to escape. has() is the honest check.
      if (typeof window.BackStack.has === 'function' && window.BackStack.has('box-identify')) return;
      window.BackStack.push('box-identify', function () {
        var f = _biOnCancel; _biOnCancel = null;
        _biKill();
        if (f) f();
      });
    };
    _biArmBack();
    _rtStart(window._researchActive ? 'research' : 'add');   // v0.9.1910: step timers
    if (window._researchActive) window.rrBarcodePending.clear();   // v0.9.1914: a new Research starts clean
    try {
      while (true) {
        // Re-arm each pass — a no-op unless a _biKill() popped it (which is
        // exactly the 'rescan'/'retake' case this fixes).
        _biArmBack();
        var cap = null, _fromStart = false;
        if (_startFile) {
          var _sc = await _rtTime('photo prep', _biFileToCanvas(_startFile));
          _startFile = null;   // one pass only: Retake opens the camera
          if (_sc) { cap = { raw: _sc, view: _sc, lockedBc: null, src: 'picture (added first)' }; _fromStart = true; }
          else if (typeof showToast === 'function') showToast('That picture could not be opened — pick it again', 3000, true);
        }
        if (!cap) cap = await _rtWait('camera screen', _biCapture());
        if (!cap) { _biKill(); if (onCancel) onCancel(); return; }
        // v0.9.1913: the barcode already named it (Research) — straight to
        // the result. Several rows → the same pick list the label path uses.
        if (cap.labelTry) {
          var lt = cap.labelTry, rawL = (cap.lockedBc && cap.lockedBc.rawValue) || lt.rawBarcode || '';
          var mfrL = (lt.manufacturer && lt.manufacturer !== 'Unknown') ? lt.manufacturer : '';
          _biOverlay('<div style="width:100%;max-width:560px;text-align:center;padding:1.2rem 0.5rem"><div style="font-size:2rem">\ud83d\udd0e</div>'
            + '<div class="rr-card-title" style="margin:0.4rem 0">Reading the label\u2026</div>'
            + '<div style="font-size:0.85rem;color:var(--text-mid)">The barcode (\u2026' + _bcEsc(String(rawL).slice(-5)) + ') is not in our catalog \u2014 reading the printed number.</div></div>');
          // v0.9.1977: the ONE reader — the same barcode → label → closer look
          // every screen uses, with Research's filters (it used to read the
          // label once, quickly, and go straight to Google Lens).
          var textL = '', rpL = null;
          try { rpL = await _biReadPicture(cap.view || cap.raw, cap.view || cap.raw, cap.lockedBc, eraHint, { prefer: _prefOf() }, function () {}, function () { return false; }); } catch (eL0) {}
          textL = (rpL && rpL.ocrText) || '';
          var numsL = _biLabelNums(textL, mfrL);
          ((rpL && rpL.out && rpL.out.ocrNums) || []).forEach(function (n) { if (numsL.indexOf(n) < 0) numsL.push(n); });
          var rowsL = [];
          if (numsL.length) {
            try { rowsL = await _rtTime('catalog & checks', _findMasterItemsExact(numsL)); } catch (eL1) {}
            if (mfrL) rowsL = (rowsL || []).filter(function (m) { return _bcRowIsMfr(m, _bcMfrKey(mfrL)); });
          }
          // v0.9.1977: Research's filters — rows that fit win; rows that sit
          // only outside them are offered, never taken as the answer
          var _prefL = _prefOf(), _outL = false;
          if (_prefL && rowsL && rowsL.length) {
            var _fitL = rowsL.filter(function (m) { return _biFits(m, { prefer: _prefL }); });
            if (_fitL.length) rowsL = _fitL;
            else { _outL = true; rowsL.forEach(function (m) { try { if (!m._offEra) m._offEra = (typeof _eraLabel === 'function' && _eraLabel(m._era)) || 'another catalog'; } catch (eO) {} }); }
          }
          if (rowsL && rowsL.length) {
            var pickL = rowsL[0];
            if (rowsL.length > 1 || _outL) {
              _biKill();
              pickL = await _rtWait('pick the item', showCandidatePicker(rowsL, { itemNum: rowsL[0].itemNum }));
              if (!pickL) { _biArmBack(); continue; }
              if (pickL.__notInList) { _rtEnd('typed'); if (typeof window._researchLookupTyped === 'function') window._researchLookupTyped(pickL.itemNum, {}); else if (onCancel) onCancel(); return; }
            }
            var resL = { handled: true, itemNum: pickL.itemNum, variation: pickL.variation || '', masterItem: pickL,
                         manufacturer: pickL.manufacturer || mfrL || '', roadName: pickL.roadName || '', description: pickL.description || '',
                         rawBarcode: rawL, fromLabel: true, _boxPhoto: true };
            try { resL._boxPhotoFile = await _rtTime('photo prep', _biCanvasToFile(cap.view || cap.raw, 'box-label.jpg')); } catch (eLP) {}
            // the pairing the catalog is missing — saved for review
            try { if (rawL && _bcLearnAllowed(rawL, pickL.itemNum)) rrBcMapLearn(rawL, pickL.itemNum, resL.manufacturer, 'scan-label', true); } catch (eLL) {}
            _biKill();
            _rtEnd('found');
            if (onScanned) onScanned(resL);
            return;
          }
          // nothing on the label either → Google Lens, the barcode digits among its words
          var fLens = null;
          try { fLens = await _rtTime('photo prep', _biCanvasToFile(cap.view || cap.raw, 'lens-barcode.jpg')); } catch (eLF) {}
          window.rrBarcodePending.set(rawL, mfrL);
          _biKill();
          _rtEnd('lens');
          if (fLens && typeof window._identifyOpenWithPhoto === 'function') window._identifyOpenWithPhoto(fLens, true, { extraWords: rawL });
          else if (onCancel) onCancel();
          return;
        }
        if (cap.autoResearch) {
          var ar = cap.autoResearch, pickA = null;
          if (ar.multipleMatches) {
            _biKill();
            pickA = await _rtWait('pick the item', showCandidatePicker(ar.candidates, ar));
            if (!pickA) { _biArmBack(); continue; }   // backed out of the list → the camera again
            if (pickA.__notInList) {   // "not in this list" + a number typed → the typed look-up, as the Research box does
              _rtEnd('typed');
              if (typeof window._researchLookupTyped === 'function') window._researchLookupTyped(pickA.itemNum, {});
              else if (onCancel) onCancel();
              return;
            }
          }
          var mA = pickA || ar.masterItem;
          var resA0 = { handled: true, itemNum: mA.itemNum, variation: mA.variation || '', masterItem: mA,
                        manufacturer: mA.manufacturer || ar.manufacturer || '', roadName: mA.roadName || '',
                        description: mA.description || '', rawBarcode: (cap.lockedBc && cap.lockedBc.rawValue) || ar.rawBarcode || '',
                        fromBarcode: true, _boxPhoto: true };
          try { resA0._boxPhotoFile = await _rtTime('photo prep', _biCanvasToFile(cap.view || cap.raw, 'box-label.jpg')); } catch (eAP) {}
          _biKill();
          _rtEnd('found');
          if (onScanned) onScanned(resA0);
          return;
        }
        // v0.9.711 (Brad): Research quick lookup — typed number, no photo.
        if (cap.typedQuery) {
          _rtEnd('typed');
          _biKill();
          if (typeof window._researchLookupTyped === 'function') window._researchLookupTyped(cap.typedQuery, { era: cap.typedEra || '', mfr: cap.typedMfr || '', scale: cap.typedScale || '', picked: cap.typedPick || null });
          else if (onCancel) onCancel();
          return;
        }
        var cr = await _rtWait('crop screen', _biCrop(cap.view, cap.lockedBc));
        if (cr.action === 'retake') continue;
        if (cr.action === 'cancel') { _biKill(); if (onCancel) onCancel(); return; }
        if (cr.action === 'lens') {
          var fL = await _rtTime('photo prep', _biCanvasToFile(cr.work, 'lens-choice.jpg'));
          _biKill();
          if (typeof window._identifyOpenWithPhoto === 'function') window._identifyOpenWithPhoto(fL, true);
          else if (onCancel) onCancel();
          return;
        }
        // v0.9.1473: Photo ID = free readers ONLY; 🤖 Auto Read = may spend.
        var res = await _biPipeline(cap.view || cap.raw, cr.work, cap.lockedBc, eraHint,
          { noAi: cr.action !== 'auto', forceAi: cr.action === 'auto', addFilters: _addF, prefer: _prefOf(), source: cap.src || '' });
        // v0.9.897: Stop pressed = plain cancel — back to the wizard, nothing filled.
        if (res && res.__biCancel) { _biKill(); if (onCancel) onCancel(); return; }
        if (res && res.__biFail) {
          var choice = await _rtWait('could not identify card', _biFailCard(res.out));
          if (choice === 'ai') {
            // same photo, one more shot at the AI (Gemini overload passes quickly)
            var res2 = await _biPipeline(cap.view || cap.raw, cr.work, cap.lockedBc, eraHint, { forceAi: true, addFilters: _addF, prefer: _prefOf() });   // v0.9.1473: explicit choice = consent to spend
            if (res2 && res2.__biCancel) { _biKill(); if (onCancel) onCancel(); return; }   // v0.9.897
            if (res2 && !res2.__biFail) { res = res2; }
            else { var c2 = await _rtWait('could not identify card', _biFailCard(res2 && res2.out || {})); if (c2 === 'retake') continue; if (c2 === 'lens') choice = 'lens'; else { _biKill(); if (onCancel) onCancel(); return; } }
          }
          if (res && res.__biFail && choice !== 'lens' && choice !== 'retake') { _biKill(); if (onCancel) onCancel(); return; }
          if (choice === 'retake') continue;
          if (choice === 'lens') {
            var f = await _rtTime('photo prep', _biCanvasToFile(cr.work, 'lens-failsafe.jpg'));
            _biKill();
            if (typeof window._identifyOpenWithPhoto === 'function') window._identifyOpenWithPhoto(f, true);
            else if (onCancel) onCancel();
            return;
          }
          _biKill(); if (onCancel) onCancel(); return;   // 'type' and 'cancel' → wizard, user types
        }
        // Box shot → carry the photo so the wizard can prefill has-box and
        // auto-attach it as the Box photo (Brad: "if I photographed the label,
        // I obviously have a box — and that photo IS the box detail picture").
        // v0.9.1950: a picture the add already holds ("Add a picture first")
        // is not handed back as a second copy — it already goes in as the
        // first photo. The box answer (has a box) is still carried.
        if (_fromStart) {
          if (res) res._fromHeldPicture = true;
        } else if (res && res._boxPhoto) {
          try { res._boxPhotoFile = await _rtTime('photo prep', _biCanvasToFile(cr.work, 'box-label.jpg')); } catch (eF) {}
        } else if (res) {
          // v0.9.811 (TODO-011): item shot (not a box) — carry it too, so the
          // wizard auto-attaches it as the ITEM photo instead of dropping it.
          try { res._itemPhotoFile = await _rtTime('photo prep', _biCanvasToFile(cr.work, 'identify-shot.jpg')); } catch (eF2) {}
        }
        // Confirm before anything fills (house rule)
        _biKill();
        function _biInfoFor(r, aiOffer) {
          return {
            itemNum: r.itemNum, manufacturer: r.manufacturer,
            roadName: r._oneThing ? '' : (r.roadName || (r.masterItem && r.masterItem.roadName) || ''),   // no one variation's road name before it is chosen
            description: r.description || r.labelDescription || '',
            notInMaster: r.notInMaster, noItemNum: r.noItemNum,
            learnedMap: !!r.learnedMap, rawBarcode: r.rawBarcode || '',   // v0.9.1464: for the unlearn button
            cautionNote: r.cautionNote || '',   // v0.9.1468: outside-crop barcode warning
            verifiedNote: r.aiGuess ? '⚠ Best guess from the photo alone — double-check, or try Google Lens' : r.verifiedNote,
            eraTag: r.eraTag, lensOffer: !!r.aiGuess, aiOffer: !!aiOffer,
            wrongOffer: _addF,   // photoidfix: "Wrong item?" on the Add screen's cards
            // the tender's Photo ID, the Want list and For Sale have no hand-made add (review fix)
            ownOffer: !(start && start.noOwn) && !(typeof wizard !== 'undefined' && wizard && wizard.tab && wizard.tab !== 'collection'),
            // v0.9.1016 (Brad): the on-demand double-check needs the photo
            // and the suggested item's reference page.
            // v0.9.1018: COTT links get the item's #anchor appended so the
            // relay grabs THIS item's photo off the multi-item page.
            refLink: (function () {
              var rl = (r.masterItem && r.masterItem.refLink) || '';
              try { if (rl && typeof window.cottAnchorUrl === 'function') rl = window.cottAnchorUrl(rl, r.masterItem.itemNum, window.cottRowWords ? window.cottRowWords(r.masterItem) : '', r.masterItem.variation || ''); } catch (e) {}
              return rl;
            })(),
            _verifySrc: (cr && cr.work) || null,
          };
        }
        // v0.9.691 (Brad's 0209-barrels case): a number read from LETTERING with
        // no barcode lock can belong to a NEIGHBORING box on a shelf — offer an
        // ignore-the-numbers AI re-run right on the confirm card.
        var _aiOffer = !cap.lockedBc && !!res.itemNum && !res.aiGuess
          && (typeof rrAutoReadOn === 'function') && rrAutoReadOn();   // v0.9.1927: a paid read — beta feature
        // photoidfix (2026-11-11, Brad: "i click one and then i get 'found it'
        // like the app did something"): a choice he just made is never confirmed
        // a second time — straight on, as "Use this" would.
        var cc = (res && res._chosen) ? 'use' : await _rtWait('confirm card', _bcConfirmCard(_biInfoFor(res, _aiOffer)));
        if (cc === 'aionly') {
          var resA = await _biPipeline(cap.view || cap.raw, cr.work, null, eraHint, { ignoreNums: true, forceAi: true });   // v0.9.1473: explicit choice = consent to spend
          if (resA && resA.__biCancel) { _biKill(); if (onCancel) onCancel(); return; }   // v0.9.897
          if (resA && !resA.__biFail) {
            if (_fromStart) resA._fromHeldPicture = true;   // v0.9.1950: no second copy
            else if (resA._boxPhoto) { try { resA._boxPhotoFile = await _rtTime('photo prep', _biCanvasToFile(cr.work, 'box-label.jpg')); } catch (eF3) {} }
            else { try { resA._itemPhotoFile = await _rtTime('photo prep', _biCanvasToFile(cr.work, 'identify-shot.jpg')); } catch (eF4) {} } // v0.9.811 TODO-011
            _biKill();
            res = resA;
            cc = await _rtWait('confirm card', _bcConfirmCard(_biInfoFor(res, false)));
          } else {
            var cf = await _rtWait('could not identify card', _biFailCard((resA && resA.out) || {}));
            if (cf === 'retake') continue;
            if (cf === 'lens') {
              var fA = await _rtTime('photo prep', _biCanvasToFile(cr.work, 'lens-failsafe.jpg'));
              _biKill();
              if (typeof window._identifyOpenWithPhoto === 'function') window._identifyOpenWithPhoto(fA, true);
              else if (onCancel) onCancel();
              return;
            }
            _biKill(); if (onCancel) onCancel(); return;
          }
        }
        // photoidfix (Mike Moore): "Wrong item?" — a number and/or maker, or his own item; the photo comes along
        while (cc && typeof cc === 'object') {
          var _carry = { _boxPhoto: res._boxPhoto, _boxPhotoFile: res._boxPhotoFile, _itemPhotoFile: res._itemPhotoFile, _fromHeldPicture: res._fromHeldPicture };
          var _wn = cc.num, _wm = cc.maker, _wRes = null;
          if (cc.a === 'wrongfind') {
            var _wRows = [];
            try { _wRows = await _findMasterItemsAllEras(rrNumSpellings(_wn)); } catch (eWF) { _wRows = []; }
            _wRows = _wm ? (_wRows || []).filter(function (m) { return _bcRowIsMfr(m, _bcMfrKey(_wm)); })
                         : _biNarrow(_wRows || [], { mfr: '', addFilters: _addF, prefer: _prefOf() });
            if (_wRows.length) {
              var _wTh = await _biChooseThing(_wRows, { itemNum: _wn }, true);
              if (!_wTh.pick && !_wTh.notInList) { cc = await _rtWait('confirm card', _bcConfirmCard(_biInfoFor(res, false))); continue; }   // backed out → the card again
              if (_wTh.pick) {
                var _wp = _wTh.pick;
                _wRes = { handled: true, itemNum: _wp.itemNum, variation: _wTh.varLater ? '' : (_wp.variation || ''), masterItem: _wp,
                          manufacturer: _wm || '', roadName: _wp.roadName || '', description: _wp.description || '',
                          eraTag: (typeof _eraLabel === 'function') ? _eraLabel(_wp._era) : '', _chosen: true, _wrongFixed: true, _oneThing: !!_wTh.varLater, _oneType: _wTh.oneType || '' };
              } else _wn = _wTh.notInList.itemNum || _wn;
            } else if (typeof showToast === 'function') {
              showToast(RR_PHOTO_ID_CHOICE.noneFound.replace('{maker}', _wm || '').replace('{num}', _wn).replace(/\s+/g, ' '), 4000);
            }
          }
          if (!_wRes) _wRes = { handled: true, itemNum: _wn, variation: '', notInMaster: true, manufacturer: _wm || '',
                                description: '', labelDescription: '', aiMeta: null, _wrongFixed: true,
                                statusMessage: (_wn ? _wn + ' \u2014 ' : '') + 'adding it as your own item' };
          res = Object.assign(_wRes, _carry);
          cc = 'use';
        }
        if (cc === 'use') {
          // v0.9.1112: a confirmed identity + a locked barcode = a pairing
          // worth keeping. Idempotent, fail-quiet, never blocks the flow.
          try {
            // v0.9.1113: not-in-master items are the whole point of the
            // community share — they go through flagged, so Brad's catalog
            // review sees the new item WITH its barcode attached.
            if (cap.lockedBc && res && res.itemNum && !res.learnedMap && !res._wrongFixed) {   // photoidfix: a hand correction is not a barcode pairing
              // v0.9.1464: refuse impossible pairings — a decodable UPC may
              // only learn an item number it actually decodes to. Stops a
              // stale camera lock from poisoning the map (the 30-7099 case).
              if (_bcLearnAllowed(cap.lockedBc.rawValue, res.itemNum)) {
                rrBcMapLearn(cap.lockedBc.rawValue, res.itemNum, res.manufacturer || '',
                  res.notInMaster ? 'scan-new-item' : 'scan', !res.notInMaster);
              } else {
                console.warn('[bcmap] NOT learning ' + cap.lockedBc.rawValue + ' \u2192 ' + res.itemNum
                  + ' \u2014 that barcode decodes to a different item (stale lock?)');
              }
            }
          } catch (eL) {}
          _rtEnd('found');   // v0.9.1910: before the card draws, so it can show the times
          if (onScanned) onScanned(res); return;
        }
        if (cc === 'lens') {
          var fC = await _rtTime('photo prep', _biCanvasToFile(cr.work, 'lens-confirm.jpg'));
          _biKill();
          if (typeof window._identifyOpenWithPhoto === 'function') window._identifyOpenWithPhoto(fC, true);
          else if (onCancel) onCancel();
          return;
        }
        if (cc === 'unlearn') {
          // v0.9.1464: wipe the bad pairing (local + sheet tombstone), then
          // straight back to the camera for a clean scan.
          try { await rrBcMapForget(res.rawBarcode); } catch (eU) {}
          try { if (typeof showToast === 'function') showToast('Pairing forgotten \u2014 scan it again.', 2500); } catch (eU2) {}
          continue;
        }
        if (cc === 'rescan') continue;
        if (onCancel) onCancel(); return;
      }
    } catch (err) {
      _rtEnd('error');
      _biKill();
      if (typeof showToast === 'function') showToast(rrSaveError(err, 'the read'), 4000, true);
      if (onCancel) onCancel();
    } finally {
      _rtEnd('stopped');   // v0.9.1910: every other way out (cancel, Lens, Stop) — a no-op after 'found'
    }
  }
  window.openBoxIdentify = openBoxIdentify;

  // ── v0.9.1955 — the Your Picture box reads in the background ─────────────
  // Brad: "lets have a option check box that when you load a picture, it
  // automatically starts to read it in the background and have the results
  // pop up under the picture". The SAME reading step as Photo ID
  // (_biReadPicture), with no screen of its own; then the catalog says what
  // each number is. Nothing is filled here — the box shows the answers and
  // the person taps one.
  //   ctl = { stopped: fn → true when the picture changed, onStage: fn(text) }
  //   -> { kind: 'sure', item: { num, row } }
  //    | { kind: 'choices', items: [{ num, row }, …] }   (longest number first)
  //    | { kind: 'none' } | { kind: 'cancel' } | { kind: 'error' }
  //   + boxShot: a barcode or a printed number was read (Photo ID's own rule)
  async function rrReadPictureFile(file, ctl) {
    ctl = ctl || {};
    var stopped = function () { return !!(ctl.stopped && ctl.stopped()); };
    var c = file ? await _biFileToCanvas(file) : null;
    if (!c) return { kind: 'error' };
    var say = function (key, icon, text) { if (ctl.onStage && /reading/i.test(String(text))) try { ctl.onStage(String(text).replace(/<[^>]*>/g, '')); } catch (e) {} };
    // v0.9.1977: the same filters Photo ID on the same screen reads with
    var _ro = { addFilters: !!ctl.addFilters, prefer: ctl.prefer || null, source: 'read picture' };
    var rp = await _biReadPicture(c, c, null, ctl.eraHint || '', _ro, say, stopped);
    if (rp.cancel || stopped()) return { kind: 'cancel' };
    var nums = Array.from(new Set(rp.out.ocrNums || []));
    var boxShot = !!(rp.bc || nums.length);
    var items = [], seen = {};
    var addRow = function (num, row) {
      if (!row) return;
      var k = String(row.itemNum) + '|' + String(row.variation || '') + '|' + String(row._tab || '');
      if (seen[k]) return; seen[k] = 1;
      items.push({ num: String(num), row: row });
    };
    // a barcode the catalog decoded comes first — it is read off the box itself
    var bcr = rp.bcResult;
    if (bcr && bcr.masterItem) addRow(bcr.itemNum || bcr.masterItem.itemNum, bcr.masterItem);
    else if (bcr && bcr.multipleMatches) (bcr.candidates || []).forEach(function (r) { addRow(r.itemNum, r); });
    for (var i = 0; i < nums.length && i < RR_PHOTO_ID_CLOSER.maxChoices; i++) {
      var n = nums[i], lk = rrNumSpellings(n);
      var nb = n.replace(/[A-Za-z]{1,2}$/, '');
      if (nb && nb !== n && nb.length >= 2) rrNumSpellings(nb).forEach(function (x) { if (lk.indexOf(x) < 0) lk.push(x); });
      var hits = [];
      try { hits = await _findMasterItemsAllEras(lk); } catch (eH) { hits = []; }
      hits.forEach(function (r) { addRow(n, r); });
      if (stopped()) return { kind: 'cancel' };
    }
    if (!items.length) return { kind: 'none', boxShot: boxShot };
    // v0.9.1977: rows outside the screen's filters go when any row fits; when
    // none fits they stay, tagged, and are never "sure"
    var _fitI = items.filter(function (x) { return _biFits(x.row, _ro); });
    var _outsideOnly = !_fitI.length && (_ro.addFilters || _ro.prefer);
    if (_fitI.length) items = _fitI;
    else if (_outsideOnly) items.forEach(function (x) { try { if (!x.row._offEra) x.row._offEra = (typeof _eraLabel === 'function' && _eraLabel(x.row._era)) || 'another catalog'; } catch (eO) {} x.outside = true; });
    var bases = Array.from(new Set(items.map(function (x) { return _bcBaseNum(x.num); })));
    var sure = items.length === 1 && !rp.closerUnsure && !rp.numsFromFullFrame && bases.length === 1 && !_outsideOnly;
    if (sure) return { kind: 'sure', item: items[0], boxShot: boxShot };
    return { kind: 'choices', items: items.slice(0, RR_PHOTO_ID_CLOSER.maxRows), boxShot: boxShot, outside: !!_outsideOnly };
  }
  // the same "is it the same number?" rule the pipeline's own picker uses
  function _bcBaseNum(n) { return rrNumBare(n || '').replace(/-\d{1,3}$/, '').replace(/[A-Z]{1,2}$/i, ''); }
  window.rrReadPictureFile = rrReadPictureFile;

  window._ensureTesseract = _ensureTesseract;   // v0.9.672: screenshot-read path
  window._biDetectCanvas = _biDetectCanvas;   // v0.9.1977: the Photo Inbox reader finds barcodes the same way
  window._extractItemNumberCandidates = _extractItemNumberCandidates;
  window._barcodeDebug = { decodeBarcode, findMasterItem, findMasterItems, showCandidatePicker, UPC_PREFIXES, _bcDescriptionGuess, _extractItemNumberCandidates, _biCrop };   // _biCrop: v0.9.1927 auto_read_beta_tests opens the real crop screen
})();
