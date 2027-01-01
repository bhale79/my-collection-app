// The Rail Roster — app-pages.js
// Extracted from app.js in Session 111 (Round 2 Chunk 14).
//
// Contents:
//   • Ephemera detail: openEphemeraDetail, ephemeraDelete, ephemeraForSale,
//     ephemeraSold (+ _ephTabNames/_ephTabCols). The old Ephemera PAGE
//     (buildEphemeraPage/switchEphTab) went in v0.9.1708 — nothing had opened
//     it since the catalog's paper/catalog tabs took over (silent-control audit B1).
//   • Want page: buildWantPage, showVarDescPopup, showWantDesc, removeWantItem,
//     moveWantToCollection
//   • eBay search modal: wantFindOnEbay, _ebaySetType, _ebayDoSearch,
//     wantSearchOtherSites (+ _EPN_CAMPAIGN_ID/_EPN_PARAMS)
//   • Sold page: toggleSoldSummary, soldSortBy, buildSoldPage, clearPageSearch
//   • For Sale page: buildForSalePage, markForSaleAsSold,
//     _removeForSaleFromCollection, _removeUpgradeFromCollection,
//     removeForSaleItem, _removeForSaleFromDetail, removeForSaleAndCollection
//   • Sets page: buildSetsPage, addSetToCollection, addSetToWantList, showSetDetail
//   • Disclaimer banner: _dismissDisclaimer, _applyDisclaimerPref
//   • Contact modal: _buildContactModal, showContactModal
//   • Upgrade page: buildUpgradePage, _upgradeViewMine,
//     showAddToUpgradeModal, saveUpgradeItem, removeUpgradeItem, upgradeGotIt,
//     _upgradeGotItFinish
//
// Page router (showPage) stays in app.js — core navigation infrastructure.
//
// Depends on globals defined in app.js / other helper files: state, SHEET_TABS,
// _prefGet/_prefSet, ADMIN_EMAIL, _cachePersonalData, buildDashboard,
// renderBrowse, sheetsGet/sheetsAppend/sheetsUpdate/sheetsDeleteRow,
// findMaster, partner-map helpers, and many more.

// ═══════════════════════════════════════════════════════════════════
// Session 115: Unified My Collection page
//
// Replaces the old "Browse page with owned=true filter" hack. Single
// page, single sidebar entry, one tabbed view that covers every kind
// of thing you own: Lionel items, outfit sets, catalogs, paper items,
// instruction sheets, science sets, construction sets, plus anything
// user-added via custom ephemera tabs or mock-ups.
//
// Default tab: "All" (everything, sorted by most-recent add).
// Per-type tabs render only that slice; counts on tab labels.
// Actions per row are intentionally scoped down for this pass — click
// a Lionel item opens its detail page (existing UX), other types show
// a compact summary only. List-for-sale / record-sale / upgrade flows
// remain exactly as they are; only the view is unified here.
//
// Page: index.html <div id="page-collection">
// Entry: showPage('collection') — wired in app.js
// ═══════════════════════════════════════════════════════════════════

// Tab registry — id must match the normalized `type` set by
// _collectAllOwnedItems() so per-tab filtering is a one-liner.
const _COLLECTION_TABS = [
  { id: 'all',          label: 'All',           emoji: '📋' },
  { id: 'items',        label: 'Items',         emoji: '' },   // v0.9.1434 (Brad): train icons purged
  { id: 'sets',         label: 'Sets',          emoji: '🎁' },
  { id: 'catalogs',     label: 'Catalogs',      emoji: '📒' },
  { id: 'paper',        label: 'Paper',         emoji: '📄' },
  { id: 'is',           label: 'IS',            emoji: '📘' },
  { id: 'science',      label: 'Science',       emoji: '🔬' },
  { id: 'construction', label: 'Construction',  emoji: '🔧' },
  { id: 'other',        label: 'Other',         emoji: '📦' },
];

// Walk every data bucket and produce a flat, normalized list of owned
// items. Each record: { type, key, title, subtitle, extras, date,
// _savedAt, source, openFn }. The Collection page renders these
// directly; the tab filter + search operate on them.

// Phase 3: forSale + upgrade caches are keyed by inventoryId only.
// These helpers stay so any straggling callers compile, but they're just
// a direct delete now.
// Audit NEW #6: convert any date-shaped value to a sortable numeric. Handles
// Excel serial numbers (returned raw by Phase 3i UNFORMATTED_VALUE), ISO date
// strings, and US date strings.
function _dateForSort(v) {
  if (v === null || v === undefined || v === '') return 0;
  var s = String(v).trim();
  if (/^\d{4,5}(\.\d+)?$/.test(s)) {
    var n = parseFloat(s);
    if (n > 25000 && n < 80000) return n;
  }
  var d = new Date(s);
  return isNaN(d.getTime()) ? 0 : d.getTime() / 86400000;
}

function _fsCacheRemove(fsKey) { delete state.forSaleData[fsKey]; }
function _ugCacheRemove(ugKey) { delete state.upgradeData[ugKey]; }
// Phase 3: helper for the For Sale list — derive a stable storage key from
// the entry itself, NOT the (itemNum|variation) composite that collides on
// duplicate-owned items. Used inside list renderers + delete handlers.
// v0.9.1251 (finding 8): prefer the key the entry was STORED under. Deriving
// it again from .row was the bug — that number is mutated in place after a
// deletion, so the derived key drifted away from the real one and Remove hit
// a different listing. The derivation is kept only for entries built in-session
// (those always have an inventoryId, so it never actually runs on a row).
function _fsEntryKey(fs) {
  if (fs && fs._key) return fs._key;
  return (fs && fs.inventoryId) ? fs.inventoryId : ('legacy-row-' + (fs && fs.row ? fs.row : 0));
}
function _ugEntryKey(ug) {
  if (ug && ug._key) return ug._key;
  return (ug && ug.inventoryId) ? ug.inventoryId : ('legacy-row-' + (ug && ug.row ? ug.row : 0));
}

function _collectAllOwnedItems() {
  const out = [];

  // ── Items (Lionel trains) ────────────────────────────────────────
  Object.entries(state.personalData || {}).forEach(function(entry) {
    const key = entry[0], pd = entry[1];
    if (!pd || !pd.owned) return;
    // Era filter: skip items not in the currently selected era
    if (typeof _isInCurrentEra === 'function' && !_isInCurrentEra(pd.itemNum)) return;
    // Skip -BOX standalone rows — they show under "Items" already
    // as part of their parent row via group ID; duplicating them in
    // the list would just clutter it.
    if (String(pd.itemNum || '').toUpperCase().endsWith('-BOX')) return;
    const master = typeof findMaster === 'function' ? rrOwnShown(findMaster(pd.itemNum, '', pd), pd) : null;   // ownwords
    const road = rrOwnStar(pd, 'roadName') ? (master && master.roadName) || pd.roadName : pd.roadName || (master && master.roadName) || '';
    // v0.9.991 (Phase 4): free-form rows carry their own description
    const desc = (master && (master.description || master.itemType)) || pd.description || '';
    const extras = [];
    if (pd.condition) extras.push('Condition ' + pd.condition);
    if (pd.hasBox === 'Yes') extras.push('✓ Has box');
    if (pd.userEstWorth) extras.push(_currencySymbol() + parseFloat(pd.userEstWorth).toLocaleString());
    const idx = master && state.masterData ? _masterIdxOf(master) : -1;
    // v0.9.991 (unified inventory Phase 4): classify by TYPE — paper/catalog/
    // mock-up rows live in the one inventory now, but they belong under their
    // own tabs on this page, not under "Items".
    // v0.9.1843: the section a Type names is decided ONCE, in config.js
    // (ephSectionOfType — every accepted spelling, old and new). This page
    // has no Mock-Ups tab of its own, so mock-ups sit under "Other" with
    // the memorabilia, as they always have.
    let _cTab = 'items';
    const _cSec = (typeof ephSectionOfType === 'function') ? ephSectionOfType(pd.itemType) : '';
    if (_cSec === 'paper') _cTab = 'paper';
    else if (_cSec === 'catalogs') _cTab = 'catalogs';
    else if (_cSec) _cTab = 'other';   // mockups + other (Memorabilia)
    out.push({
      type:    _cTab,
      key:     'pd|' + key,
      title:   _composeItemNumHTML(pd.itemNum, pd.variation),
      subtitle: road || desc,
      extras:  extras.join(' · '),
      date:    pd.datePurchased || '',
      _savedAt: pd._savedAt || 0,
      // v0.9.1761: this is the My Collection list, and it is holding the exact
      // copy's key while it builds the row — it used to open the detail page
      // without it, so the page landed on whichever copy of that number came
      // first and every button there acted on THAT one. Pass the id.
      openFn:  idx >= 0 ? ("showItemDetailPage(" + idx + ", '" + rrJsArg(pd.inventoryId || '') + "')") : "goToMyCollection()",
    });
  });

  // ── Owned sets (My Sets tab) ─────────────────────────────────────
  Object.entries(state.mySetsData || {}).forEach(function(entry) {
    const key = entry[0], s = entry[1];
    if (!s) return;
    const extras = [];
    const _isOwnSet = s.setId === 'OWN-SET';
    if (_isOwnSet) extras.unshift('Your set');
    if (s.condition) extras.push('Condition ' + s.condition);
    if (s.hasSetBox === 'Yes') extras.push('✓ Has set box');
    if (s.estValue) extras.push(_currencySymbol() + parseFloat(s.estValue).toLocaleString());
    out.push({
      type:    'sets',
      key:     'set|' + key,
      title:   String(s.setNum || s.setName || '(unnamed set)'),
      subtitle: (s.setNum && s.setName) ? s.setName : (s.description || ''),
      extras:  extras.join(' · '),
      date:    s.dateAcquired || s.datePurchased || '',
      _savedAt: s._savedAt || 0,
      openFn:  "showNonItemDetailPage('sets', '" + (key + '').replace(/'/g, "\\'") + "')",
    });
  });

  // ── Catalogs / Paper / Mockups / Other / user-defined ────────────
  // 'catalogs' and 'paper' map 1:1 to their own tabs.
  // 'mockups' + 'other' + any user-defined buckets fold into "Other".
  Object.entries(state.ephemeraData || {}).forEach(function(entry) {
    const tabId = entry[0], bucket = entry[1];
    Object.entries(bucket || {}).forEach(function(bEntry) {
      const key = bEntry[0], it = bEntry[1];
      if (!it) return;
      let type;
      if (tabId === 'catalogs') type = 'catalogs';
      else if (tabId === 'paper') type = 'paper';
      else type = 'other';  // mockups / other / user-defined
      const extras = [];
      if (it.year) extras.push(it.year);
      if (it.condition) extras.push('Cond ' + it.condition);
      if (it.estValue) extras.push(_currencySymbol() + parseFloat(it.estValue).toLocaleString());
      const subtitleParts = [];
      if (it.catType) subtitleParts.push(it.catType);
      else if (it.paperType) subtitleParts.push(it.paperType);
      if (it.description) subtitleParts.push(it.description);
      out.push({
        type:    type,
        key:     'eph|' + tabId + '|' + key,
        title:   it.title || it.itemNum || '(untitled)',
        subtitle: subtitleParts.join(' · '),
        extras:  extras.join(' · '),
        date:    it.dateAcquired || '',
        _savedAt: it._savedAt || 0,
        openFn:  '',
      });
    });
  });

  // ── Instruction Sheets ──────────────────────────────────────────
  Object.entries(state.isData || {}).forEach(function(entry) {
    const key = entry[0], is = entry[1];
    if (!is) return;
    const extras = [];
    if (is.year) extras.push(is.year);
    if (is.condition) extras.push('Cond ' + is.condition);
    if (is.estValue) extras.push(_currencySymbol() + parseFloat(is.estValue).toLocaleString());
    out.push({
      type:    'is',
      key:     'is|' + key,
      title:   'IS ' + (is.sheetNum || key),
      subtitle: is.linkedItem ? 'For item ' + is.linkedItem : '',
      extras:  extras.join(' · '),
      date:    is.dateAcquired || '',
      _savedAt: is._savedAt || 0,
      openFn:  '',
    });
  });

  // ── Science Sets ─────────────────────────────────────────────────
  Object.entries(state.scienceData || {}).forEach(function(entry) {
    const key = entry[0], s = entry[1];
    if (!s) return;
    const extras = [];
    if (s.condition) extras.push('Cond ' + s.condition);
    if (s.estValue) extras.push(_currencySymbol() + parseFloat(s.estValue).toLocaleString());
    out.push({
      type:    'science',
      key:     'sci|' + key,
      title:   String(s.itemNum || ''),
      subtitle: s.description || '',
      extras:  extras.join(' · '),
      date:    s.dateAcquired || '',
      _savedAt: s._savedAt || 0,
      openFn:  '',
    });
  });

  // ── Construction Sets ────────────────────────────────────────────
  Object.entries(state.constructionData || {}).forEach(function(entry) {
    const key = entry[0], s = entry[1];
    if (!s) return;
    const extras = [];
    if (s.condition) extras.push('Cond ' + s.condition);
    if (s.estValue) extras.push(_currencySymbol() + parseFloat(s.estValue).toLocaleString());
    out.push({
      type:    'construction',
      key:     'con|' + key,
      title:   String(s.itemNum || ''),
      subtitle: s.description || '',
      extras:  extras.join(' · '),
      date:    s.dateAcquired || '',
      _savedAt: s._savedAt || 0,
      openFn:  '',
    });
  });

  return out;
}

// Session 159: composite item-number display for the 5 list views.
// Renders "773 🔗 2426W" for engine+tender pairs (or any matched partner);
// just "773" for solo items. The variation number is dropped from list
// views — it lives in the detail page where there's room to show it
// labeled properly ("Variation 1 of 12").
function _composeItemNumHTML(itemNum, variation) {
  var num = String(itemNum || '');
  if (!num) return '';
  // Session 159 fix: use findPD (indexed lookup) not direct state.personalData[key].
  // Real storage keys differ from "itemNum|variation" — findPD maps via _pdIndex.
  var pd = (typeof findPD === 'function') ? findPD(num, variation) : null;
  var partner = pd && pd.matchedTo ? String(pd.matchedTo).trim() : '';
  // Fallback: if no explicit matchedTo but row has a groupId, find other group members
  if ((!partner || partner.toLowerCase() === 'none') && pd && pd.groupId) {
    var gid = pd.groupId;
    var partners = [];
    Object.values(state.personalData || {}).forEach(function(p) {
      if (p && p.groupId === gid && p.itemNum !== num) {
        partners.push(p.itemNum);
      }
    });
    if (partners.length > 0) partner = partners.join(' / ');
  }
  if (partner && partner.toLowerCase() !== 'none') {
    return num
      + ' <span style="opacity:0.55;font-size:0.82em;vertical-align:1px" title="Linked with ' + partner + '">🔗</span> '
      + partner;
  }
  return num;
}

// Partner item for a Want/Upgrade entry, for the want detail heading
// ("Wanted: 726 with a 2426W"). Checks the entry's [grp:] note marker
// first, then falls back to the owned copy's matchedTo / groupId.
function _wantPartner(itemNum, variation, entry) {
  // 1) Group marker: [grp:ID] is an internal group ID, NOT an item number.
  //    Resolve it to the OTHER want/upgrade entries sharing the same ID.
  if (entry && entry.notes) {
    var m = String(entry.notes).match(/^\[grp:([^\]]+)\]/);
    if (m && m[1]) {
      var gid = '[grp:' + m[1] + ']';
      var partners = [];
      [state.wantData, state.upgradeData].forEach(function(pool){
        Object.values(pool || {}).forEach(function(e){
          if (e && e.itemNum !== itemNum && e.notes && String(e.notes).indexOf(gid) === 0) {
            if (partners.indexOf(e.itemNum) === -1) partners.push(e.itemNum);
          }
        });
      });
      if (partners.length) return partners.join(' / ');
    }
  }
  // 2) Fall back to the owned copy's matchedTo / groupId (same as the list link).
  if (typeof findPD === 'function') {
    var pd = findPD(itemNum, variation);
    if (pd && pd.matchedTo && String(pd.matchedTo).toLowerCase() !== 'none') return String(pd.matchedTo).trim();
    if (pd && pd.groupId) {
      var ps = [];
      Object.values(state.personalData || {}).forEach(function(p){
        if (p && p.groupId === pd.groupId && p.itemNum !== itemNum) ps.push(p.itemNum);
      });
      if (ps.length) return ps.join(' / ');
    }
  }
  return '';
}

// Find the master row index for showItemDetailPage. Tolerant of trailing
// -P/-C/-T suffixes (set members) that don't have their own master row.
function _itemMasterIdx(itemNum, variation, preferMfr) {
  if (!state.masterData) return -1;
  var num = String(itemNum || '');
  var v = variation === undefined ? '' : String(variation || '');
  // ── v0.9.1729 (Brad's 736) ────────────────────────────────────────────────
  // "it suggested an engine 736… then when i went to the want list" — and the
  // page said Missouri Pacific Stock Car.
  // Number plus variation is NOT an identity in a 165,000-row multi-maker
  // catalog. There are FIFTEEN rows numbered 736; the first is American
  // Flyer's Missouri Pacific stock car, which also carries variation 1, so it
  // won a match meant for the Lionel postwar Berkshire sitting four rows down.
  // A want row records the maker it was saved with, so when the caller knows
  // it, a row from that maker is preferred before anything else is considered.
  // Without it nothing changes — every existing caller behaves exactly as it
  // did.
  var _want = String(preferMfr || '').toLowerCase().trim();
  function _mfrOf(m) {
    var got = '';
    try { if (typeof _manufacturerOfEra === 'function') got = String(_manufacturerOfEra(m && m._era) || ''); } catch (e) {}
    if (!got && m && m._tab) got = String(m._tab).split(' ')[0];
    return got.toLowerCase().trim();
  }
  function _makerOk(m) {
    if (!_want) return true;
    var got = _mfrOf(m);
    if (!got) return false;                       // unknown maker cannot claim a preference
    return got === _want || got.indexOf(_want) === 0 || _want.indexOf(got) === 0;
  }
  if (_want) {
    var mIdx = state.masterData.findIndex(function (m) {
      return m.itemNum === num && (m.variation === v || (!v && !m.variation)) && _makerOk(m);
    });
    if (mIdx >= 0) return mIdx;
    mIdx = state.masterData.findIndex(function (m) { return m.itemNum === num && _makerOk(m); });
    if (mIdx >= 0) return mIdx;
    // No row from that maker at all — fall through rather than show nothing.
  }
  var idx = state.masterData.findIndex(function(m) {
    return m.itemNum === num && (m.variation === v || (!v && !m.variation));
  });
  if (idx >= 0) return idx;
  idx = state.masterData.findIndex(function(m) { return m.itemNum === num; });
  if (idx >= 0) return idx;
  var stripped = num.replace(/-[PCT]$/, '');
  if (stripped !== num) {
    idx = state.masterData.findIndex(function(m) { return m.itemNum === stripped; });
  }
  return idx;
}

// Open the catalog item-detail page for a Want/Upgrade row (Session 162+).
// Reuses showItemDetailPage; _itemMasterIdx tolerates -P/-C/-T set suffixes.
function _wantViewDetail(itemNum, variation) {
  // v0.9.1729: the entry is found FIRST now, because the maker recorded on it
  // is what tells _itemMasterIdx which of the fifteen 736s he meant.
  var _v = variation || '';
  var entry = null;
  var pools = [state.wantData, state.upgradeData];
  for (var pi = 0; pi < pools.length && !entry; pi++) {
    var pool = pools[pi] || {};
    var keys = Object.keys(pool);
    for (var ki = 0; ki < keys.length; ki++) {
      var e = pool[keys[ki]];
      if (e && e.itemNum === itemNum && (e.variation || '') === _v) { entry = e; break; }
    }
  }
  // 2026-12-02 (addlink): an own item has no catalog page — a tap opens the
  // store page it was added from (its number is a code the app made).
  if (entry && typeof rrWantIsOwn === 'function' && rrWantIsOwn(entry)) {
    if (entry.link && /^https?:\/\//i.test(entry.link)) { try { window.open(entry.link, '_blank', 'noopener'); } catch (eO) {} }
    return;
  }
  var idx = _itemMasterIdx(itemNum, variation, entry && entry.manufacturer);
  if (idx >= 0 && typeof showItemDetailPage === 'function') {
    var partner = (typeof _wantPartner === 'function') ? _wantPartner(itemNum, variation, entry) : '';
    // Order engine-first: if the clicked item is a tender and the single
    // partner is not, lead with the partner (e.g. '726 with a 2426W').
    var _lead = itemNum, _second = partner;
    if (partner && partner.indexOf(' / ') === -1 && typeof isTender === 'function' && isTender(itemNum) && !isTender(partner)) {
      _lead = partner; _second = itemNum;
    }
    var heading = _lead + (_second ? ' with a ' + _second : '');
    if (window._detailReturn !== 'dashboard') window._detailReturn = 'want';   // v0.9.872: opened from a dashboard card -> Back to Dashboard
    // v0.9.1761: name the owned copy when the number names exactly one, so the
    // page's buttons act on it rather than on the first match.
    showItemDetailPage(idx, (typeof rrCopyInvFor === 'function' ? rrCopyInvFor(itemNum, variation) : ''),
                       { wantMode: true, wantEntry: entry, wantPartner: partner, wantHeading: heading });
  } else if (typeof showToast === 'function') {
    showToast('Item details not found in catalog');
  }
}

function _collectionRowHTML(it, emoji) {
  const extras = it.extras || '';
  const date = it.date ? '<span style="color:var(--text-dim);font-size:0.72rem;white-space:nowrap">' + _formatDate(it.date) + '</span>' : '';
  const onclick = it.openFn ? ('onclick="' + it.openFn.replace(/"/g, '&quot;') + '" style="cursor:pointer"') : '';
  return '<div ' + onclick + ' style="display:flex;align-items:center;gap:0.75rem;padding:0.7rem 0.9rem;border-bottom:1px solid var(--border);transition:background 0.12s" onmouseover="this.style.background=\'var(--surface2)\'" onmouseout="this.style.background=\'\'">'
    + '<span style="font-size:1.1rem;flex-shrink:0">' + emoji + '</span>'
    + '<div style="flex:1;min-width:0">'
    +   '<div style="display:flex;align-items:baseline;gap:0.6rem;min-width:0">'
    +     '<span style="font-family:var(--font-mono);font-weight:600;color:var(--t-accent);font-size:0.95rem">' + (it.title || '—') + '</span>'
    +     (it.subtitle ? '<span style="color:var(--text);font-size:0.82rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0">' + rrEsc(it.subtitle) + '</span>' : '')
    +   '</div>'
    +   (extras ? '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.15rem">' + extras + '</div>' : '')
    + '</div>'
    + date
    + '</div>';
}

function buildCollectionPage() {
  const container = document.getElementById('page-collection');
  if (!container) return;

  // v0.9.985 (perf): if nothing this page is built from changed since the
  // last render (same tab, search, era — and no data write since), keep the
  // DOM we already built instead of re-collecting every owned item.
  try {
    var _cSig = [
      state._collectionTab || 'all', state._collectionSearch || '',
      (typeof _currentEra !== 'undefined' ? _currentEra : ''),
      (window._rrDataRev || 0),
      (typeof _rrDataFingerprint === 'function' ? _rrDataFingerprint() : ''),
      (typeof shareSigToken === 'function' ? shareSigToken() : ''),   // v0.9.1006
      Math.floor(window.innerWidth / 320)
    ].join('~');
    if (_cSig === window._rrCollPageSig && container.firstElementChild) return;
    window._rrCollPageSig = null;             // mark stale until render finishes
    window._rrCollPageSigPending = _cSig;
  } catch (eSig) { window._rrCollPageSigPending = null; }

  const activeTab = state._collectionTab || 'all';
  const search = (state._collectionSearch || '').trim().toLowerCase();

  // Gather + filter + sort
  const all = _collectAllOwnedItems();
  const counts = { all: all.length };
  _COLLECTION_TABS.forEach(function(t) { if (t.id !== 'all') counts[t.id] = 0; });
  all.forEach(function(it) { counts[it.type] = (counts[it.type] || 0) + 1; });

  let filtered = all.filter(function(it) {
    if (activeTab !== 'all' && it.type !== activeTab) return false;
    if (search) {
      const hay = ((it.title || '') + ' ' + (it.subtitle || '') + ' ' + (it.extras || '')).toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  filtered.sort(function(a, b) {
    const sA = a._savedAt || 0, sB = b._savedAt || 0;
    if (sA !== sB) return sB - sA;
    // v0.9.1372 — same text-comparison weakness as the dashboard's card; the
    // display here already went through _formatDate, only the sort did not.
    if (a.date && b.date && a.date !== b.date) {
      if (typeof _dateForSort === 'function') return _dateForSort(b.date) - _dateForSort(a.date);
      return b.date.localeCompare(a.date);
    }
    return (a.title || '').localeCompare(b.title || '');
  });

  // Render
  const emojiByType = {};
  _COLLECTION_TABS.forEach(function(t) { emojiByType[t.id] = t.emoji; });

  const tabBarHTML = '<div style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-bottom:1rem">'
    + _COLLECTION_TABS.map(function(t) {
        const isActive = t.id === activeTab;
        const n = counts[t.id] || 0;
        return '<button onclick="_collectionSetTab(\'' + t.id + '\')" style="'
          + 'padding:0.4rem 0.85rem;border-radius:7px;cursor:pointer;'
          + 'font-family:var(--font-body);font-size:0.82rem;font-weight:600;'
          + 'display:inline-flex;align-items:center;gap:0.4rem;'
          + 'border:1.5px solid ' + (isActive ? 'var(--accent)' : 'var(--border)') + ';'
          + 'background:' + (isActive ? 'rgba(232,64,28,0.15)' : 'var(--surface2)') + ';'
          + 'color:' + (isActive ? 'var(--t-accent)' : 'var(--text-mid)') + '">'
          + '<span>' + t.emoji + '</span>'
          + '<span>' + t.label + '</span>'
          + '<span style="font-size:0.72rem;color:var(--text-dim);font-weight:500">' + n + '</span>'
          + '</button>';
      }).join('')
    + '</div>';

  // Session 115 fix: the original list wrapper had `overflow:hidden`
  // (for rounded corners) which, combined with .page.active's
  // display:contents, swallowed mousewheel scroll events before they
  // could bubble to the scrollable .main container. Dropped the
  // hidden overflow; the rounded-corner artifact (the first row's
  // top border joining the wrapper's rounded corner) is cosmetic and
  // fine vs. a broken scroll.
  const listHTML = filtered.length > 0
    ? '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px">'
      + filtered.map(function(it) { return _collectionRowHTML(it, emojiByType[it.type] || '•'); }).join('')
      + '</div>'
    : '<div style="padding:2rem;text-align:center;color:var(--text-dim);font-size:0.9rem">'
      + (search ? 'No matches for "' + search.replace(/</g,'&lt;') + '"' : 'Nothing here yet. Add items from the Dashboard.')
      + '</div>';

  container.innerHTML =
      '<div class="page-title" style="display:flex;align-items:baseline;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.5rem">'
    +   '<span>My Collection</span>'
    +   '<span style="font-family:var(--font-body);font-size:0.82rem;color:var(--text-dim);font-weight:400;text-transform:none;letter-spacing:0">'
    +     filtered.length.toLocaleString() + ' of ' + all.length.toLocaleString() + ' ' + (activeTab === 'all' ? 'items' : _COLLECTION_TABS.find(function(t){return t.id===activeTab;}).label.toLowerCase())
    +   '</span>'
    + '</div>'
    + '<div style="margin-bottom:0.75rem">'
    +   '<input type="search" placeholder="Search by title, item #, road name…" value="' + (state._collectionSearch || '').replace(/"/g,'&quot;') + '" '
    +     'oninput="_collectionSetSearch(this.value)" '
    +     'style="width:100%;box-sizing:border-box;background:var(--surface2);border:1px solid var(--border);border-radius:8px;'
    +     'padding:0.55rem 0.85rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none">'
    + '</div>'
    + tabBarHTML
    + listHTML;
  // v0.9.985 (perf): render finished — remember what it was built from.
  try { window._rrCollPageSig = window._rrCollPageSigPending || null; } catch (eSig2) {}
}

function _collectionSetTab(tabId) {
  state._collectionTab = tabId;
  buildCollectionPage();
}

function _collectionSetSearch(val) {
  state._collectionSearch = val;
  // Debounce the rebuild a touch so typing doesn't restart the render on every keystroke
  clearTimeout(state._collectionSearchTimer);
  state._collectionSearchTimer = setTimeout(buildCollectionPage, 120);
}

window.buildCollectionPage  = buildCollectionPage;
window._collectionSetTab    = _collectionSetTab;
window._collectionSetSearch = _collectionSetSearch;

// v0.9.796 (Brad's GM50 dwg): the detail modal's Edit button called
// openEphemeraEdit — which NEVER EXISTED (ReferenceError → crash banner).
// This is that missing editor: field list per tab layout, full-row rewrite
// that preserves untouched columns (photo link included).
function openEphemeraEdit(tabId, rowKey) {
  const entry = (state.ephemeraData[tabId] || {})[rowKey];
  if (!entry) return;
  const rowNum = parseInt(entry.row || rowKey, 10);
  if (!rowNum || rowNum > 100000) { showToast('Just-added item — reload the app once, then Edit works.', 4000, true); return; }
  // v0.9.1289: this was one of the two places that already got the id-vs-label
  // distinction right, with its own private copy of the tab-name map. Now it
  // calls the one reader, so there is a single place to fix if it is ever wrong.
  const sheetName = _ephSheetName(tabId);
  if (!sheetName) return;
  const isCat = tabId === 'catalogs', isMock = tabId === 'mockups';
  if (!isCat && !entry.itemNum) { showToast('This is an older-format row — edit it in the Google Sheet for now.', 4500, true); return; }

  // [label, entryKey, type]
  const fields = isCat ? [
    ['Type', 'catType', 'text'], ['Year', 'year', 'text'], ['Has Envelope/Mailer', 'hasMailer', 'yesno'],
    ['Condition (1-10)', 'condition', 'number'], ['Price Paid ($)', 'pricePaid', 'number'],
    ['Est. Value ($)', 'estValue', 'number'], ['Date Acquired', 'dateAcquired', 'date'], ['Notes', 'notes', 'textarea'],
  ] : isMock ? [
    ['Title', 'title', 'text'], ['For Item #', 'itemNumRef', 'text'], ['Description', 'description', 'textarea'],
    ['Year', 'year', 'text'], ['Manufacturer', 'manufacturer', 'text'], ['Condition (1-10)', 'condition', 'number'],
    ['Production Status', 'productionStatus', 'text'], ['Material', 'material', 'text'], ['Dimensions', 'dimensions', 'text'],
    ['Provenance', 'provenance', 'textarea'], ['Price Paid ($)', 'pricePaid', 'number'], ['Est. Value ($)', 'estValue', 'number'],
    ['Notes', 'notes', 'textarea'], ['Date Acquired', 'dateAcquired', 'date'],
  ] : [
    ['Title', 'title', 'text'], ['Description', 'description', 'textarea'], ['Year', 'year', 'text'],
    ['Manufacturer', 'manufacturer', 'text'], ['Condition (1-10)', 'condition', 'number'], ['Quantity', 'quantity', 'number'],
    ['Price Paid ($)', 'pricePaid', 'number'], ['Est. Value ($)', 'estValue', 'number'], ['Type', 'paperType', 'text'],
    ['For Item #', 'itemNumRef', 'text'], ['Notes', 'notes', 'textarea'], ['Date Acquired', 'dateAcquired', 'date'],
  ];

  const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const inp = 'width:100%;box-sizing:border-box;padding:0.45rem 0.6rem;border-radius:7px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.85rem';
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay open';
  overlay.id = 'eph-edit-modal';
  rrDismissGuard(overlay);   // v0.9.1785
  overlay.innerHTML = '<div class="modal" style="max-width:480px;max-height:90vh;max-height:90dvh;overflow-y:auto;padding:1rem">'
    + '<div style="font-family:var(--font-head);font-size:1.05rem;color:var(--text);margin-bottom:0.6rem">Edit — ' + esc(entry.title || entry.itemNum || '') + '</div>'
    + fields.map(function (f, i) {
        const v = entry[f[1]] == null ? '' : String(entry[f[1]]);
        const lbl = '<div style="font-size:0.66rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-dim);margin:0.4rem 0 0.1rem">' + f[0] + '</div>';
        if (f[2] === 'textarea') return lbl + '<textarea id="ephe-f' + i + '" rows="2" style="' + inp + ';resize:vertical">' + esc(v) + '</textarea>';
        if (f[2] === 'yesno') return lbl + '<select id="ephe-f' + i + '" style="' + inp + '"><option' + (v !== 'Yes' ? ' selected' : '') + '>No</option><option' + (v === 'Yes' ? ' selected' : '') + '>Yes</option></select>';
        return lbl + '<input id="ephe-f' + i + '" type="' + (f[2] === 'number' ? 'number' : f[2] === 'date' ? 'date' : 'text') + '" value="' + esc(v) + '" style="' + inp + '">';
      }).join('')
    + '<div style="display:flex;gap:0.5rem;margin-top:0.8rem">'
    + '<button id="ephe-save" style="flex:2;padding:0.7rem;border-radius:9px;border:none;background:var(--accent);color:var(--on-accent);font-weight:800;cursor:pointer;font-family:var(--font-body)">✓ Save</button>'
    + '<button onclick="document.getElementById(\'eph-edit-modal\').remove()" style="flex:1;padding:0.7rem;border-radius:9px;border:1px solid var(--border);background:var(--surface2);color:var(--text-mid);cursor:pointer;font-family:var(--font-body)">Cancel</button>'
    + '</div></div>';
  document.body.appendChild(overlay);
  // v0.9.1786: BackStack is wired by rrDismissGuard above — one place, not two.

  overlay.querySelector('#ephe-save').onclick = async function () {
    this.textContent = 'Saving…'; this.disabled = true;
    fields.forEach(function (f, i) {
      const el = overlay.querySelector('#ephe-f' + i);
      if (el) entry[f[1]] = el.value.trim();
    });
    // Rebuild the FULL row in this tab's layout — untouched columns (photo
    // link, item id) come straight from the entry, so nothing is lost.
    const _s2 = v => (v == null ? '' : String(v));
    let row, endCol;
    if (isCat) {
      row = [_s2(entry.itemNum), _s2(entry.catType), _s2(entry.year), _s2(entry.hasMailer), _s2(entry.condition), _s2(entry.pricePaid), _s2(entry.estValue), _s2(entry.dateAcquired), _s2(entry.notes), _s2(entry.photoLink)];
      endCol = 'J';
    } else if (isMock) {
      row = [_s2(entry.itemNum), _s2(entry.title), _s2(entry.itemNumRef), _s2(entry.description), _s2(entry.year), _s2(entry.manufacturer), _s2(entry.condition), _s2(entry.productionStatus), _s2(entry.material), _s2(entry.dimensions), _s2(entry.provenance), _s2(entry.lionelVerified), _s2(entry.pricePaid), _s2(entry.estValue), _s2(entry.photoLink), _s2(entry.notes), _s2(entry.dateAcquired)];
      endCol = 'Q';
    } else {
      row = [_s2(entry.itemNum), _s2(entry.title), _s2(entry.description), _s2(entry.year), _s2(entry.manufacturer), _s2(entry.condition), _s2(entry.quantity || '1'), _s2(entry.pricePaid), _s2(entry.estValue), _s2(entry.photoLink), _s2(entry.notes), _s2(entry.dateAcquired), _s2(entry.paperType), _s2(entry.itemNumRef)];
      endCol = 'N';
    }
    try {
      // v0.9.1253 (finding 3): a blind full-row rewrite. The app even tells the
      // user to edit these in the Google Sheet ("This is an older-format row"),
      // which is exactly the habit that shifts rows under a cached page.
      const _ok = (typeof rrRowStillIs === 'function')
        ? await rrRowStillIs(state.personalSheetId, sheetName, rowNum, entry.itemNum)
        : true;
      if (!_ok) {
        if (typeof showToast === 'function') {
          showToast('That row changed in your sheet — nothing was saved. Refresh and try again.', 5000, true);
        }
        return;
      }
      await sheetsUpdate(state.personalSheetId, sheetName + '!A' + rowNum + ':' + endCol + rowNum, [row]);
      overlay.remove();
      // Refresh the reopened detail + list
      document.querySelectorAll('.modal-overlay').forEach(function (m) { if (m.id !== 'eph-edit-modal') m.remove(); });
      showToast('✓ Saved');
      if (typeof renderBrowse === 'function') renderBrowse();
    } catch (e) {
      console.warn('[ephemera edit]', e);
      showToast(rrSaveError(e, 'your change'), 4500, true);
      this.textContent = '✓ Save'; this.disabled = false;
    }
  };
}
if (typeof window !== 'undefined') window.openEphemeraEdit = openEphemeraEdit;

// v0.9.797 (Brad): "no place to add a picture to this existing item" —
// paper/catalog/mock-up rows never had a photo button. Uploads to the same
// 'Ephemera Photos/<title>' folder the wizard uses, then writes the folder
// link into the row's photo column.
window.ephemeraAddPhotos = function (tabId, rowKey, paste) {
  const entry = (state.ephemeraData[tabId] || {})[rowKey];
  if (!entry) return;
  const rowNum = parseInt(entry.row || rowKey, 10);
  if (!rowNum || rowNum > 100000) { showToast('Just-added item — reload the app once, then add photos.', 4000, true); return; }
  // v0.9.1289: second of the two already-correct sites, likewise collapsed onto
  // the one reader instead of keeping its own copy of the tab-name map.
  const sheetName = _ephSheetName(tabId);
  if (!sheetName) return;
  const photoCol = tabId === 'mockups' ? 'O' : 'J';
  let inp = document.getElementById('eph-photo-inp');
  if (inp) inp.remove();
  inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
  inp.id = 'eph-photo-inp'; inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.onchange = async function () {
    let files = [].slice.call(inp.files || []);
    if (!files.length) return;
    // v0.9.825 (TODO-008): a single photo gets the crop-first flow; multi-
    // photo batches upload as picked.
    if (files.length === 1 && typeof window._cropFirst === 'function') {
      files = await new Promise(function (res) { window._cropFirst(files[0], function (f) { res([f]); }); });
    }
    showToast('Uploading ' + files.length + ' photo' + (files.length > 1 ? 's' : '') + '…', 3000);
    try {
      await driveEnsureSetup();
      if (!driveCache.ephPhotosId) driveCache.ephPhotosId = await driveFindOrCreateFolder('Ephemera Photos', driveCache.vaultId);
      const folderTitle = String(entry.title || entry.itemNum || 'untitled').substring(0, 60);
      const folderId = await driveFindOrCreateFolder(folderTitle, driveCache.ephPhotosId);
      for (let i = 0; i < files.length; i++) {
        const ext = (files[i].name.split('.').pop() || 'jpg');
        await driveUploadPhoto(files[i], folderTitle + ' photo-' + Date.now() + '-' + (i + 1) + '.' + ext, folderId);
      }
      const link = 'https://drive.google.com/drive/folders/' + folderId;
      await rrVerifiedRowUpdate(state.personalSheetId, sheetName, rowNum, sheetName + '!' + photoCol + rowNum, [[link]], { num: entry.itemNum || '' }, 'collection');
      entry.photoLink = link;
      showToast('✓ Photo' + (files.length > 1 ? 's' : '') + ' added');
      document.querySelectorAll('.modal-overlay').forEach(function (m) { m.remove(); });
      if (typeof renderBrowse === 'function') renderBrowse();
    } catch (e) {
      console.warn('[ephemera photos]', e);
      if (typeof rrPhotoFailed === 'function') rrPhotoFailed(e, 'paper photo');   // 2026-11-02
      showToast(rrSaveError(e, 'the photo', { kept: false }), 4500, true);
    }
  };
  if (paste) rrPasteInto(inp); else inp.click();   // 2026-11-01: 📋 Paste takes the same road
};

function openEphemeraDetail(tabId, rowKey) {
  // v0.9.802 (Brad): paper/catalog/mock-up/other details open the SAME
  // full-page detail as train items (showNonItemDetailPage — header, action
  // toolbar, details card, photo grid). The quick modal below survives only
  // for custom user tabs that have no page config.
  if (typeof showNonItemDetailPage === 'function' && (window.NON_ITEM_DETAIL_CONFIG || {})[tabId]) {
    return showNonItemDetailPage(tabId, rowKey);
  }
  const item = (state.ephemeraData[tabId] || {})[rowKey];
  if (!item) return;
  const isMockup = tabId === 'mockups';
  // v0.9.1843: the section's one-item name from the ONE definition (config.js).
  const labels = {};
  EPHEMERA_TABS.forEach(t => { labels[t.id] = t.single; });

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay open';
  rrDismissGuard(overlay);   // v0.9.1790: a backdrop click does nothing (Brad: "never close if you pick outside")

  const isCatalog3 = tabId === 'catalogs';
  const fields = isCatalog3 ? [
    ['Item ID',           item.itemNum || '—'],
    ['Type',              item.catType || '—'],
    ['Year',              item.year || '—'],
    ['Has Envelope/Mailer', item.hasMailer || 'No'],
    ['Condition',         item.condition ? item.condition + '/10' : '—'],
    ['Est. Value',        item.estValue ? _currencySymbol() + parseFloat(item.estValue).toLocaleString() : '—'],
    ['Date Acquired',     _formatDate(item.dateAcquired) || '—'],
    ['Notes',             item.notes || '—'],
  ] : isMockup ? [
    ['Title', item.title],
    ['Item # Reference', item.itemNumRef],
    ['Description', item.description],
    ['Year', item.year],
    ['Manufacturer', item.manufacturer || '—'],   // 2026-11-03: a blank maker shows as not set, never as Lionel
    ['Condition', item.condition ? item.condition + '/10' : '—'],
    ['Production Status', item.productionStatus || '—'],
    ['Material', item.material || '—'],
    ['Dimensions', item.dimensions || '—'],
    ['Provenance', item.provenance || '—'],
    ['Lionel Verified', item.lionelVerified || '—'],
    ['Est. Value', item.estValue ? _currencySymbol() + parseFloat(item.estValue).toLocaleString() : '—'],
    ['Date Acquired', _formatDate(item.dateAcquired) || '—'],
    ['Notes', item.notes || '—'],
  ] : [
    ['Title', item.title],
    ['Description', item.description || '—'],
    ['Year', item.year || '—'],
    ['Manufacturer', item.manufacturer || '—'],   // 2026-11-03: a blank maker shows as not set, never as Lionel
    ['Condition', item.condition ? item.condition + '/10' : '—'],
    ['Quantity', item.quantity || '1'],
    ['Est. Value', item.estValue ? _currencySymbol() + parseFloat(item.estValue).toLocaleString() : '—'],
    ['Date Acquired', _formatDate(item.dateAcquired) || '—'],
    ['Notes', item.notes || '—'],
  ];

  overlay.innerHTML = `
    <div class="modal" style="max-width:480px;max-height:85vh;max-height:85dvh;overflow-y:auto">
      <div class="modal-header" style="background:var(--surface2);border-bottom:1px solid var(--border);padding:1rem 1.25rem;display:flex;align-items:center;justify-content:space-between">
        <div>
          <div style="font-size:0.65rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--text-dim);margin-bottom:0.2rem">${labels[tabId]}</div>
          <div style="font-weight:600;font-size:1rem">${item.title}</div>
        </div>
        <button aria-label="Close" onclick="this.closest('.modal-overlay').remove()" style="background:none;border:none;color:var(--text-dim);cursor:pointer;font-size:1.4rem;line-height:1">✕</button>
      </div>
      <div style="padding:1rem 1.25rem">
        ${fields.map(([label, val]) => val && val !== '—' ? `
          <div style="display:flex;justify-content:space-between;align-items:flex-start;padding:0.45rem 0;border-bottom:1px solid var(--border)">
            <span style="font-size:0.78rem;color:var(--text-dim);flex-shrink:0;padding-right:1rem">${label}</span>
            <span style="font-size:0.85rem;color:var(--text);text-align:right">${val}</span>
          </div>` : '').join('')}
        ${item.photoLink ? `<div style="margin-top:1rem"><a href="${item.photoLink}" target="_blank" style="color:var(--t-link);font-size:0.82rem">📁 View Photos ↗</a></div>` : ''}
      </div>
      <div style="padding:0.75rem 1.25rem;border-top:1px solid var(--border);display:flex;gap:0.5rem">
        <button onclick="openEphemeraEdit('${tabId}',${rowKey})" style="flex:1;padding:0.6rem;border-radius:8px;border:1.5px solid #e67e22;color:var(--t-orange);background:var(--bg-card);background:color-mix(in srgb, rgb(230,126,34) 10%, var(--bg-card));cursor:pointer;font-family:var(--font-body);font-weight:600">Edit</button>
        <button onclick="ephemeraAddPhotos('${tabId}',${rowKey})" style="flex:1;padding:0.6rem;border-radius:8px;border:1.5px solid #3498db;color:var(--t-info);background:var(--bg-card);background:color-mix(in srgb, rgb(52,152,219) 8%, var(--bg-card));cursor:pointer;font-family:var(--font-body);font-weight:600">📷 Add Photos</button>
        <button class="rr-paste-btn" onclick="ephemeraAddPhotos('${tabId}',${rowKey},true)" style="flex:0 0 auto;padding:0.6rem 0.8rem;border-radius:8px;border:1.5px dashed var(--border);color:var(--text-mid);background:none;cursor:pointer;font-family:var(--font-body)">${RR_PASTE.icon} ${RR_PASTE.short}</button>
        <button onclick="ephemeraForSale('${tabId}',${rowKey});this.closest('.modal-overlay').remove()" style="flex:1;padding:0.6rem;border-radius:8px;border:1.5px solid #e67e22;color:var(--t-orange);background:var(--bg-card);background:color-mix(in srgb, rgb(230,126,34) 10%, var(--bg-card));cursor:pointer;font-family:var(--font-body);font-weight:600">🏷️ For Sale</button>
        <button onclick="ephemeraSold('${tabId}',${rowKey});this.closest('.modal-overlay').remove()" style="flex:1;padding:0.6rem;border-radius:8px;border:1.5px solid #2ecc71;color:var(--t-green);background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 10%, var(--bg-card));cursor:pointer;font-family:var(--font-body);font-weight:600">💰 Sold</button>
        <button onclick="ephemeraDelete('${tabId}',${rowKey});this.closest('.modal-overlay').remove()" style="padding:0.6rem 0.8rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text-dim);cursor:pointer;font-family:var(--font-body)" title="Delete">🗑</button>
        <button onclick="this.closest('.modal-overlay').remove()" style="padding:0.6rem 0.8rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);cursor:pointer;font-family:var(--font-body)">Close</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  // v0.9.1790: BackStack is wired by rrDismissGuard above — one place, not two.
}

// ── Ephemera Actions ─────────────────────────────────────────────

// v0.9.1843: the legacy tab of each section, from the ONE definition (config.js).
const _ephTabNames  = {};
EPHEMERA_TABS.forEach(t => { _ephTabNames[t.id] = t.sheetTab; });
const _ephTabCols   = { catalogs:'J', paper:'N', mockups:'Q', other:'N' }; // Audit M3: previous widths left trailing cols alive on delete

// ══ v0.9.1289 — one reader for "which sheet tab is this?" ══════════════════
// A tab the user made themselves is identified two different ways: the app
// keys it by `ut.id`, and the Google Sheet names it `ut.label`. Those are not
// the same string, and the id is not a tab name at all.
//
// Half the call sites knew that (openEphemeraEdit, the photo-add) and looked
// the label up. The other half fell back to `_ephTabNames[tabId] || tabId` —
// which for a built-in tab is right, and for one of Brad's own tabs hands the
// internal id to the Sheets API as if it were a tab name. That either errors
// or, worse, hits a real tab that happens to share the name.
//
// So it lives in one function now. Returns null when there is no tab it can
// name, because guessing is what the bug was: a caller with no answer must
// stop, not invent a range and write to it.
function _ephSheetName(tabId) {
  if (_ephTabNames[tabId]) return _ephTabNames[tabId];
  const _ut = (state.userDefinedTabs || []).find(t => t && t.id === tabId);
  return (_ut && _ut.label) || null;
}
if (typeof window !== 'undefined') window._ephSheetName = _ephSheetName;

async function ephemeraDelete(tabId, rowKey) {
  const item = (state.ephemeraData[tabId] || {})[rowKey];
  if (!item) return;
  // v0.9.1289: was `_ephTabNames[tabId] || tabId`, which on one of Brad's own
  // tabs aimed the delete at the tab's internal id instead of its name.
  const _tabName = _ephSheetName(tabId);
  const label = _tabName || tabId;
  if (!(await appConfirm('Remove "' + (item.title || item.itemNum || label) + '" from your collection?', { danger: true, ok: 'Remove' }))) return;
  // Blank sheet row if we have an actual row number
  if (item.row && typeof item.row === 'number' && item.row >= 3 && item.row < 1000000) {
    if (!_tabName) { showToast('That tab is not in your spreadsheet anymore — reload the app once and try again.', 5000, true); return; }
    const lastCol = _ephTabCols[tabId] || 'J';
    const sheetName = _tabName + '!A' + item.row + ':' + lastCol + item.row;
    const blanks = [Array(lastCol.charCodeAt(0) - 64).fill('')];
    // v0.9.1288 (R3-3): was a bare sheetsUpdate with the failure logged to the
    // console and "✓ Removed from collection" on the very next line. Now it
    // waits, and goes through the same guarded writer as every other removal.
    // Catalogs and Mock-Ups carry an Item ID in column A so they gain the
    // moved-row check for free; Paper and Other have nothing in column A to
    // compare, and rrRowStillIs allows those through exactly as before.
    if (!(await rrRemoveRowConfirmed(state.personalSheetId, _tabName, item.row, sheetName, blanks, { num: item.itemNum || '' }, 'collection'))) return;
  }
  delete state.ephemeraData[tabId][rowKey];
  _cachePersonalData();
  showToast('✓ Removed from collection');
  renderBrowse();
  buildDashboard();
}

function ephemeraForSale(tabId, rowKey) {
  const item = (state.ephemeraData[tabId] || {})[rowKey];
  if (!item) return;
  // v0.9.1289: display only, but on one of Brad's own tabs the old fallback
  // showed the internal id ("ut_1712…") where the tab's name belongs.
  const label = _ephSheetName(tabId) || tabId;
  const title = item.title || item.itemNum || label;

  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  ov.innerHTML = `
    <div class="rr-card">
      <div class="rr-card-title" style="margin-bottom:0.2rem">List For Sale</div>
      <div style="font-size:0.82rem;color:var(--text-dim);margin-bottom:1.1rem">${title}</div>
      <div style="margin-bottom:0.75rem">
        <div class="field-label">Asking Price ($)</div>
        <input type="number" id="eph-fs-price" min="0" step="0.01" placeholder="0.00"
          value="${item.estValue||''}"
          style="width:100%;padding:0.5rem 0.7rem;border-radius:7px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-family:var(--font-mono);font-size:0.95rem;outline:none;box-sizing:border-box">
      </div>
      <div style="margin-bottom:1.1rem">
        <div class="field-label">Date Listed</div>
        <input type="date" id="eph-fs-date" value="${rrToday()}"
          style="width:100%;padding:0.5rem 0.7rem;border-radius:7px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;box-sizing:border-box">
      </div>
      <div style="display:flex;gap:0.6rem">
        <button onclick="this.closest('div[style*=fixed]').remove()"
          style="flex:1;padding:0.65rem;border-radius:8px;border:1px solid var(--border);background:none;color:var(--text-dim);font-family:var(--font-body);cursor:pointer">Cancel</button>
        <button id="eph-fs-save"
          style="flex:2;padding:0.65rem;border-radius:8px;border:none;background:#e67e22;color:white;font-family:var(--font-body);font-weight:600;cursor:pointer">🏷️ List For Sale</button>
      </div>
    </div>`;
  document.body.appendChild(ov);
  if (window.BackStack && BackStack.wire) BackStack.wire(ov); // v0.9.805 TODO-012: device Back closes this pop-up

  document.getElementById('eph-fs-save').onclick = async () => {
    const price    = document.getElementById('eph-fs-price').value;
    const dateListed = document.getElementById('eph-fs-date').value;
    ov.remove();
    // Write to For Sale sheet: Item#, Variation, Condition, AskingPrice, DateListed, Notes, OrigPrice, EstWorth
    const row = [
      item.itemNum || label,
      '',                          // variation
      item.condition || '',
      price,
      dateListed,
      title,                       // notes = title as description
      '',                          // original price paid
      item.estValue || '',
      '',                          // inventory ID (not applicable for ephemera)
      rrMakerOf({ copy: item }),   // manufacturer — 2026-11-03: the paper item's own maker, blank if it has none
    ];
    try {
      await sheetsAppend(state.personalSheetId, 'For Sale!A:J', [row]);
      showToast('✓ Listed for sale');
    } catch(e) { showToast(rrSaveError(e, 'this listing'), 3000, true); }
  };
}

function ephemeraSold(tabId, rowKey) {
  const item = (state.ephemeraData[tabId] || {})[rowKey];
  if (!item) return;
  // v0.9.1289: same display fix as ephemeraForSale. This one also feeds
  // `itemNum` on the Sold row below when the item has no number of its own,
  // so an internal id could end up written into the sale record.
  const label = _ephSheetName(tabId) || tabId;
  const title = item.title || item.itemNum || label;

  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  ov.innerHTML = `
    <div class="rr-card">
      <div class="rr-card-title" style="margin-bottom:0.2rem">Mark as Sold</div>
      <div style="font-size:0.82rem;color:var(--text-dim);margin-bottom:1.1rem">${title}</div>
      <div style="margin-bottom:0.75rem">
        <div class="field-label">Sale Price ($)</div>
        <input type="number" id="eph-sold-price" min="0" step="0.01" placeholder="0.00"
          value="${item.estValue||''}"
          style="width:100%;padding:0.5rem 0.7rem;border-radius:7px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-family:var(--font-mono);font-size:0.95rem;outline:none;box-sizing:border-box">
      </div>
      <div style="margin-bottom:1.1rem">
        <div class="field-label">Date Sold</div>
        <input type="date" id="eph-sold-date" value="${rrToday()}"
          style="width:100%;padding:0.5rem 0.7rem;border-radius:7px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;box-sizing:border-box">
      </div>
      <div id="eph-sale-fields">${typeof rrSaleFieldsHTML === 'function' ? rrSaleFieldsHTML('eph-sale', { soldAt: rrSaleShowName(), notes: title }, { notes: true }) : ''}</div>
      <div style="margin-bottom:1.1rem">
        <div class="field-label">Also remove from collection?</div>
        <div style="display:flex;gap:0.5rem">
          <label style="display:flex;align-items:center;gap:0.4rem;font-size:0.85rem;cursor:pointer"><input type="radio" name="eph-rm" id="eph-rm-yes" checked> Yes, remove it</label>
          <label style="display:flex;align-items:center;gap:0.4rem;font-size:0.85rem;cursor:pointer"><input type="radio" name="eph-rm" id="eph-rm-no"> Keep in collection</label>
        </div>
      </div>
      <div style="display:flex;gap:0.6rem">
        <button onclick="this.closest('div[style*=fixed]').remove()"
          style="flex:1;padding:0.65rem;border-radius:8px;border:1px solid var(--border);background:none;color:var(--text-dim);font-family:var(--font-body);cursor:pointer">Cancel</button>
        <button id="eph-sold-save"
          style="flex:2;padding:0.65rem;border-radius:8px;border:none;background:#2ecc71;color:white;font-family:var(--font-body);font-weight:600;cursor:pointer">💰 Mark as Sold</button>
      </div>
    </div>`;
  document.body.appendChild(ov);
  if (window.BackStack && BackStack.wire) BackStack.wire(ov); // v0.9.805 TODO-012: device Back closes this pop-up
  if (typeof rrSaleFieldsWire === 'function') rrSaleFieldsWire(ov, 'eph-sale');   // v0.9.1944

  document.getElementById('eph-sold-save').onclick = async () => {
    const salePrice = document.getElementById('eph-sold-price').value;
    const dateSold  = document.getElementById('eph-sold-date').value;
    const removeIt  = document.getElementById('eph-rm-yes').checked;
    const _det = (typeof rrSaleFieldsRead === 'function') ? rrSaleFieldsRead(ov, 'eph-sale') : { notes: title };
    const _saleTag = rrSaleTag(item.itemNum || label, dateSold);
    ov.remove();
    // Audit H4 fix: use _buildSoldRow helper for full 20-col schema.
    // The old 10-col write left cols K-T (allOriginal, hasBox, boxCond,
    // photoItem, photoBox, roadName, description, userEstWorth,
    // datePurchased, year) blank or zombie-filled from prior rows.
    const row = _buildSoldRow({
      itemNum: item.itemNum || label,
      variation: '',
      copy: '1',
      condition: item.condition || '',
      pricePaid: item.estValue || '',
      salePrice: salePrice,
      dateSold: dateSold,
      notes: _det.notes || '',
      inventoryId: '',
      manufacturer: rrMakerOf({ copy: item }),   // 2026-11-03: the paper item's own maker, blank if it has none
      soldTo: _det.soldTo || '', soldAt: _det.soldAt || '',
    });
    try {
      await sheetsAppend(state.personalSheetId, 'Sold!A:' + soldEndCol(), [row]);
      // v0.9.1289: the fourteenth unguarded removal, and the one that hid the
      // longest — the R3-3 census looks for functions named remove/delete that
      // toast "Removed", and this one is called `ephemeraSold` and says
      // "Marked as sold". Two separate things happen here: the sale is
      // recorded (already done, above, and it stands), and the item is taken
      // out of the collection. The second used to be fired off without waiting,
      // with any failure going to console.warn while the item vanished off the
      // screen and the toast claimed both halves worked. Now they are reported
      // as the two different things they are.
      let _rmOk = true, _rmWhy = '';
      if (removeIt) {
        if (item.row && typeof item.row === 'number' && item.row >= 3 && item.row < 1000000) {
          const _tabName = _ephSheetName(tabId);
          if (!_tabName) {
            // No tab name to write to, and guessing one is exactly the bug
            // above. Say so rather than aiming a blanking write at an id.
            _rmOk = false;
            _rmWhy = ' — but that tab is not in your spreadsheet anymore, so it is still in your collection. Reload the app once and remove it.';
          } else {
            const lastCol = _ephTabCols[tabId] || 'J';
            const blanks = [Array(lastCol.charCodeAt(0) - 64).fill('')];
            _rmOk = await rrRemoveRowConfirmed(state.personalSheetId, _tabName, item.row,
              _tabName + '!A' + item.row + ':' + lastCol + item.row, blanks,
              { num: item.itemNum || '', why: _saleTag }, _tabName);
            if (!_rmOk) _rmWhy = ' — but it is still in your collection. Refresh and try removing it.';
          }
        }
        if (_rmOk) {
          delete state.ephemeraData[tabId][rowKey];
          _cachePersonalData();
          renderBrowse();
          buildDashboard();
        }
      }
      showToast('✓ Marked as sold' + _rmWhy, _rmWhy ? 5500 : undefined);
    } catch(e) { showToast(rrSaveError(e, 'your change'), 3000, true); }
  };
}

// ── v0.9.1348 — buildWantPage is now an alias for the merged page ─────────
// The separate Want List page is retired (see the redirect at the top of
// showPage). This name is NOT dead: it is listed as a required global in
// health-check.js and prefs.js, and called from share.js, wizard-save.js,
// app-collection.js and four places in app.js. Keeping it as a one-line
// forward retires the page without chasing every call site — and without
// the runtime-only failures that chasing them would risk.
function buildWantPage() {
  if (typeof buildUpgradePage === 'function') buildUpgradePage();
}
if (typeof window !== 'undefined') window.buildWantPage = buildWantPage;

// v0.9.1711: _buildWantPageLegacy (the pre-1348 Want page renderer, ~195
// lines kept "for reference") lived here. Unreachable since v0.9.1348, and every
// element it wrote to (#want-cards, #want-table, the three want-* filters,
// #want-sort) is born nowhere. Removed (finding D, sweep 2).

function showVarDescPopup(idx) {
  const item = state.masterData[idx];
  if (!item || !item.varDesc) return;
  const existing = document.getElementById('vardesc-popup');
  if (existing) existing.remove();
  const overlay = document.createElement('div');
  overlay.id = 'vardesc-popup';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  rrDismissGuard(overlay);   // v0.9.1790: a backdrop click does nothing (Brad: "never close if you pick outside")
  const box = document.createElement('div');
  box.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:520px;width:100%;padding:1.5rem;position:relative';
  const closeBtn = document.createElement('button');
  closeBtn.setAttribute('aria-label', 'Close');   // v0.9.2063: a symbol-only button says what it does (a11y.js)
  closeBtn.textContent = '✕';
  closeBtn.style.cssText = 'position:absolute;top:0.75rem;right:0.75rem;background:none;border:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer';
  closeBtn.onclick = function() { overlay.remove(); };
  box.appendChild(closeBtn);
  const hdr = document.createElement('div');
  hdr.style.cssText = 'font-family:var(--font-head);color:var(--accent2);margin-bottom:0.5rem;margin-right:2rem';
  hdr.textContent = item.itemNum + (item.variation ? ' — Variation ' + item.variation : '') + (item.roadName ? ' · ' + item.roadName : '');
  box.appendChild(hdr);
  const varEl = document.createElement('div');
  varEl.style.cssText = 'font-size:0.9rem;color:var(--text);line-height:1.7';
  varEl.textContent = item.varDesc;
  box.appendChild(varEl);
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  // v0.9.1790: BackStack is wired by rrDismissGuard above — one place, not two.
}

function showWantDesc(idx) {
  const d = (window._wantDescs || {})[idx];
  if (!d) return;
  const existing = document.getElementById('want-desc-modal');
  if (existing) existing.remove();
  const overlay = document.createElement('div');
  overlay.id = 'want-desc-modal';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  rrDismissGuard(overlay);   // v0.9.1790: a backdrop click does nothing (Brad: "never close if you pick outside")
  const box = document.createElement('div');
  box.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:520px;width:100%;padding:1.5rem;position:relative';
  const closeBtn = document.createElement('button');
  closeBtn.setAttribute('aria-label', 'Close');   // v0.9.2063: a symbol-only button says what it does (a11y.js)
  closeBtn.textContent = '✕';
  closeBtn.style.cssText = 'position:absolute;top:0.75rem;right:0.75rem;background:none;border:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer';
  closeBtn.onclick = function() { overlay.remove(); };
  box.appendChild(closeBtn);
  const titleEl = document.createElement('div');
  titleEl.style.cssText = 'font-family:var(--font-head);font-size:1rem;color:var(--accent2);margin-bottom:0.75rem;margin-right:2rem';
  titleEl.textContent = d.title;
  box.appendChild(titleEl);
  if (d.varDesc) {
    const varEl = document.createElement('div');
    varEl.style.cssText = 'font-size:0.85rem;color:var(--t-accent);font-weight:600;margin-bottom:0.5rem';
    varEl.textContent = 'Variation: ' + d.varDesc;
    box.appendChild(varEl);
  }
  const descEl = document.createElement('div');
  descEl.style.cssText = 'font-size:0.85rem;color:var(--text-mid);line-height:1.7';
  descEl.textContent = d.fullDesc || d.title;
  box.appendChild(descEl);
  if (d.refLink) {
    const cottRow = document.createElement('div');
    cottRow.style.cssText = 'margin-top:1rem;padding-top:0.75rem;border-top:1px solid var(--border);display:flex;justify-content:flex-end';
    const cottA = document.createElement('a');
    cottA.href = d.refLink;
    cottA.target = '_blank';
    cottA.rel = 'noopener';
    cottA.style.cssText = 'font-size:0.78rem;color:var(--accent2);text-decoration:none;display:inline-flex;align-items:center;gap:0.3rem;padding:0.25rem 0.55rem;border:1px solid rgba(201,146,42,0.3);border-radius:6px;background:rgba(201,146,42,0.08)';
    cottA.innerHTML = 'COTT &#8599;';
    cottRow.appendChild(cottA);
    box.appendChild(cottRow);
  }
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  // v0.9.1790: BackStack is wired by rrDismissGuard above — one place, not two.
}

// ── Want List Actions ──────────────────────────────────────────
// 2026-11-25 (wantsets): a set row (app.js foldWantEntries) hands in its other
// pieces as `mates` — asked ONCE, and every piece's row is cleared, so no piece
// is left behind on its own (it used to clear only the lead's row).
// 2026-11-25 (upgradesets, [stated] Brad 15:40 CT "Fix now" — Got It / Remove on
// an Upgrade SET): the set-partner finder and the grouping seed, lifted out of
// moveWantToCollection unchanged so the Want list's Got It and the Upgrade
// list's Got It add a set the SAME way (one owner, no drift).
function _wcNorm(x) { return (typeof normalizeItemNum === 'function') ? normalizeItemNum(x) : (x||'').toString().trim().toUpperCase(); }
// The lead's possible partners, found the SAME way the wizard does: role tags
// (+T dummy, +C B-unit) plus the companion table (Tender / B Unit / A Dummy).
function _wcPartnersOf(itemNum) {
  var _wcBase = (typeof baseItemNum === 'function') ? baseItemNum(itemNum) : itemNum;
  var _wcNN = _wcNorm(itemNum), _wcNB = _wcNorm(_wcBase);
  var _pTender = '', _pBunit = '', _pDummy = '';
  (state.masterData || []).forEach(function(m){
    if (!m.itemNum) return; var mi = _wcNorm(m.itemNum);
    if (m.unit === 'A' && m.poweredDummy === 'D' && !_pDummy && mi === _wcNorm(_wcBase + 'T')) _pDummy = m.itemNum;
    if (m.unit === 'B' && m.poweredDummy === 'C' && !_pBunit && mi === _wcNorm(_wcBase + 'C')) _pBunit = m.itemNum;
  });
  (state.companionData || []).forEach(function(c){
    var _en = _wcNorm(c.engineNum); if (_en !== _wcNN && _en !== _wcNB) return;
    var _cn = String(c.companionNum || ''); if (_wcNorm(_cn) === _wcNN) return;   // skip same-number self-pairs
    var _t = (c.companionType || '').toLowerCase();
    if (/tender/.test(_t)) { if (!_pTender) _pTender = _cn; }
    else if (/b\s*-?\s*unit/.test(_t)) { if (!_pBunit) _pBunit = _cn; }
    else if (/a\s*dummy/.test(_t)) { if (!_pDummy) _pDummy = _cn; }
  });
  return { tender: _pTender, bunit: _pBunit, dummy: _pDummy };
}
// Seed the wizard's grouping for the partners that come along (blank = not in
// the set): engine + tender, ABA, AB, AA — else a single piece.
function _wcSeedGrouping(data, itemNum, _wcTender, _wcBunit, _wcDummy) {
  // 2026-11-27 (gotitp, PLAN_2026-11-26_GOT_IT_DOUBLE_P.md): a Want / Upgrade row
  // keeps the lead's power mark (2343-P). The Add screen and the save put that
  // mark on a set's lead themselves, so a SET starts from the bare number (2343)
  // — exactly where a normal add starts. Only a P right after a digit is a
  // power mark (RK-2005LP is an MTH number, not 2005L + P).
  if (!_wcTender && (_wcBunit || _wcDummy)) {   // a set (AA / AB / ABA): the lead starts bare
    itemNum = String(itemNum == null ? '' : itemNum).trim().replace(/(\d)-?P$/i, '$1');
    data.itemNum = itemNum;
    data._rawItemNum = itemNum;
  }
  var _wcNewSetId = function(){ return (typeof genSetId === 'function') ? genSetId(itemNum) : ('set-' + Date.now()); };
  if (_wcTender) {
    // Engine + Tender pair
    data._itemGrouping = 'engine_tender';
    data.tenderMatch   = _wcTender;
  } else if (_wcBunit && _wcDummy) {
    // A powered + B unit + A dummy (ABA set)
    data._itemGrouping = 'aba';
    data.unitPower     = 'Powered';
    data.setMatch      = 'set-now';
    data.setType       = 'ABA';
    data._setId        = _wcNewSetId();
    data.unit2ItemNum  = _wcBunit;
    data.unit3ItemNum  = _wcDummy;
    data.unit3Power    = 'Dummy';
    data.tenderMatch   = '';
  } else if (_wcBunit) {
    // A powered + B unit (AB set)
    data._itemGrouping = 'ab';
    data.unitPower     = 'Powered';
    data.setMatch      = 'set-now';
    data.setType       = 'AB';
    data._setId        = _wcNewSetId();
    data.unit2ItemNum  = _wcBunit;
    data.tenderMatch   = '';
  } else if (_wcDummy) {
    // A powered + A dummy (AA set)
    data._itemGrouping = 'aa';
    data.unitPower     = 'Powered';
    data.setMatch      = 'set-now';
    data.setType       = 'AA';
    data._setId        = _wcNewSetId();
    data.unit2ItemNum  = _wcDummy;
    data.unit2Power    = 'Dummy';
    data.tenderMatch   = '';
  } else {
    data._itemGrouping = data._itemGrouping || 'single'; // default; user can change later via Edit Group
  }
}

async function removeWantItem(itemNum, variation, row, mates) {
  const _set = (Array.isArray(mates) ? mates : []).filter(function (m) { return m && m.itemNum; });
  const _q = _set.length ? ('Remove this set (' + (_set.length + 1) + ' pieces) from your Want List?') : 'Remove this item from your Want List?';
  if (!(await appConfirm(_q, { danger: true, ok: 'Remove' }))) return;
  const _all = [{ itemNum: itemNum, variation: variation, row: row }].concat(_set.map(function (m) { return { itemNum: m.itemNum, variation: m.variation || '', row: m.row }; }));
  for (const _p of _all) {
    const _k = `${_p.itemNum}|${_p.variation || ''}`;
    if (_p.row) {
      if (!(await rrVerifiedRowUpdate(state.personalSheetId, 'Want-Upgrade List', _p.row, rrWuRowRange(_p.row), [rrWuBlankRow()], { num: _p.itemNum || '' }, 'Want list'))) {
        if (_p === _all[0]) return;   // the lead could not be cleared: nothing changes
        continue;                     // a piece the sheet refused stays listed (its own row)
      }
    }
    delete state.wantData[_k];
  }
  _cachePersonalData();
  buildWantPage();
  if (typeof buildUpgradePage === 'function') buildUpgradePage();
  buildDashboard();
  showToast('✓ Removed from Want List');
}

function moveWantToCollection(itemNum, variation) {
  // 2026-12-02 (addlink): Got It on an own item (added from a store link the
  // catalog has no row for) opens Add as a hand-entered item, filled in.
  var _ownW = (state.wantData || {})[itemNum + '|' + (variation || '')];
  if (typeof rrWantIsOwn === 'function' && rrWantIsOwn(_ownW)) { _rrGotItOwn(_ownW); return; }
  // Bugfix 2026-04-14: was opening the full wizard at the era/category picker.
  // The want-list entry already tells us everything the lookup steps would ask, so
  // pre-fill all of that (era, item#, variation, grouping, entry mode, category)
  // and land on Condition & Details — the user only needs to fill what's new:
  // condition, price paid, est worth, optional photos.
  openWizard('collection');
  setTimeout(function() {
    // Session 115 fix: `wizard` is declared `let` at the top of
    // wizard.js — a lexical global, NOT a property of window. The
    // previous `!window.wizard` guard always returned truthy, so this
    // callback exited early and the pre-fill / step-skip never ran,
    // leaving the user stuck on the itemCategory picker.
    if (typeof wizard === 'undefined' || !wizard) return;

    // Look up master row (prefer variation match; fall back to any variation)
    // v0.9.1821: the want-list entry names its catalog (era / maker) — pass it.
    const master = findMaster(itemNum, variation, (state.wantData || {})[itemNum + '|' + (variation || '')] || null);

    // Seed everything we know
    wizard.data._fromWantList = true;
    wizard.data._fromWantKey = `${itemNum}|${variation}`;
    wizard.data._rawItemNum = itemNum;
    wizard.data.itemNum = itemNum;
    if (variation) wizard.data.variation = variation;
    wizard.data.itemCategory = 'lionel';      // skips era picker
    // If this want item's companions are ALSO on the want list, set up the matching
    // grouping so the wizard adds the WHOLE group (its proven paired/set save).
    // Covers engine+tender, A+B-unit (AB), A+dummy (AA) and A+B+dummy (ABA).
    // Partners must be DISTINCT numbers also on the want list (so a single same-number
    // AA want entry isn't silently expanded — user can still pick AA in the wizard).
    var _wcN = _wcNorm;   // 2026-11-25 (upgradesets): the shared normalizer
    var _wcWantSet = {};
    Object.keys(state.wantData || {}).forEach(function(k){ _wcWantSet[_wcN(k.split('|')[0])] = true; });
    // Candidate partners — 2026-11-25 (upgradesets): found by _wcPartnersOf, the ONE
    // finder the Upgrade list's Got It uses too.
    var _wcP = _wcPartnersOf(itemNum), _pTender = _wcP.tender, _pBunit = _wcP.bunit, _pDummy = _wcP.dummy;
    // Only pair partners that are ALSO on the want list, so we add the whole wanted group.
    var _wcTender = _wcWantSet[_wcN(_pTender)] ? _pTender : '';
    var _wcBunit  = _wcWantSet[_wcN(_pBunit)]  ? _pBunit  : '';
    var _wcDummy  = _wcWantSet[_wcN(_pDummy)]  ? _pDummy  : '';
    // 2026-11-25 (wantsets): the want rows of the partners this Got It adds with
    // the lead — the save takes them off the Want list too (wizard-save.js),
    // but only the ones still in the set when it saves.
    var _wcKeyOf = function (num) { var hit = ''; Object.keys(state.wantData || {}).forEach(function (k) { if (!hit && _wcN(k.split('|')[0]) === _wcN(num)) hit = k; }); return hit; };
    wizard.data._fromWantMateKeys = [_wcTender, _wcBunit, _wcDummy].filter(Boolean)
      .map(function (n) { return { num: String(n), key: _wcKeyOf(n) }; }).filter(function (x) { return x.key; });
    _wcSeedGrouping(wizard.data, itemNum, _wcTender, _wcBunit, _wcDummy);   // 2026-11-25 (upgradesets): the ONE seeding
    wizard.data.entryMode = wizard.data.entryMode || 'full'; // skips entryMode picker
    // v0.9.1920 (Brad, booth camera list #8): the want's target condition and
    // target price are NOT carried into the item — "that is what you wanted;
    // you may have settled or got something better". The two lines that sat
    // here wrote fields no screen or save ever read, so they are gone.

    if (master) {
      wizard.matchedItem = master;
      // Session 132: era inference now uses eraForTab() (era-badges.js), which
      // auto-resolves via ERA_TABS — handles Atlas + all 5 MTH eras correctly.
      // Old code only matched 'mpc'/'modern'/'pre-war'/'prewar' substrings and
      // defaulted everything else to 'pw' (wrong for Atlas/MTH items).
      if (!wizard.data._era) {
        var _inferredEra = (typeof eraForTab === 'function') ? eraForTab(master._tab) : null;
        if (_inferredEra) {
          wizard.data._era = _inferredEra;
        } else {
          // Fallback to old substring matching if eraForTab unavailable
          var _tab = String(master._tab || '').toLowerCase();
          if (_tab.includes('mpc') || _tab.includes('modern')) wizard.data._era = 'mpc';
          else if (_tab.includes('pre-war') || _tab.includes('prewar')) wizard.data._era = 'prewar';
          else wizard.data._era = 'pw';
        }
      }
    }

    // Rebuild step list and advance to Condition & Details
    wizard.steps = getSteps('collection');
    var targetIdx = wizard.steps.findIndex(function(s) { return s.id === 'conditionDetails'; });
    // Fallback if the step id changes in a future refactor
    if (targetIdx < 0) targetIdx = wizard.steps.findIndex(function(s) { return s.id === 'itemNumGrouping'; });
    wizard.step = targetIdx >= 0 ? targetIdx : 0;
    renderWizardStep();

    if (typeof showToast === 'function') {
      showToast('Moving ' + itemNum + ' to Collection — just fill in Condition + Price', 3000);
    }
  }, 150);
}

// ── EBAY SEARCH MODAL ────────────────────────────────────────────
// Affiliate Campaign ID — replace CAMPAIGN_ID with real ID from eBay Partner Network
const _EPN_CAMPAIGN_ID = '5339145351';
const _EPN_PARAMS = _EPN_CAMPAIGN_ID !== 'CAMPAIGN_ID'
  ? `&mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=${_EPN_CAMPAIGN_ID}&toolid=10001&mkevt=1`
  : '';

function wantFindOnEbay(itemNum, roadName, variation) {   // v0.9.1838: the variation rides along so the search can find the want row
  // Remove any existing eBay modal
  const _old = document.getElementById('ebay-search-modal');
  if (_old) _old.remove();

  const _overlay = document.createElement('div');
  _overlay.id = 'ebay-search-modal';
  _overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem';
  rrDismissGuard(_overlay);   // v0.9.1785

  // 2026-12-02 (addlink, review finding 1): an own item shows its name only (its
  // number is a code the app made); every word is escaped — a store page's title
  // (40" O gauge, <…>) is text, never markup — and every onclick argument goes
  // through rrJsArg.
  const _ebOwn = !!_wantRowFor(itemNum, variation).own;
  const _ebHead = _ebOwn ? rrEsc(roadName || '')
    : (rrEsc(typeof rrNumLabel === 'function' ? rrNumLabel(itemNum) : 'No. ' + (itemNum)) + (roadName ? ' · ' + rrEsc(roadName) : ''));
  _overlay.innerHTML = `
    <div class="rr-card">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1rem">
        <div style="display:flex;align-items:center;gap:0.5rem">
          <span style="font-size:1.3rem">🛒</span>
          <span class="rr-card-title" style="margin-bottom:0;padding-right:0">Search eBay</span>
        </div>
        <button aria-label="Close" onclick="document.getElementById('ebay-search-modal').remove()" style="background:none;border:none;color:var(--text-dim);font-size:1.3rem;cursor:pointer;line-height:1">✕</button>
      </div>

      <div style="background:var(--surface2);border-radius:8px;padding:0.6rem 0.8rem;margin-bottom:1rem;font-family:var(--font-mono);font-size:0.85rem;color:var(--gold)">
        ${_ebHead}
      </div>

      <div style="margin-bottom:0.85rem">
        <label style="font-size:0.75rem;color:var(--text-mid);display:block;margin-bottom:0.3rem">LISTING TYPE</label>
        <div style="display:flex;gap:0.5rem">
          <button id="ebay-type-active" onclick="_ebaySetType('active')" style="flex:1;padding:0.45rem;border-radius:7px;font-size:0.8rem;cursor:pointer;border:1.5px solid var(--accent);background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-weight:600">Active Listings</button>
          <button id="ebay-type-sold" onclick="_ebaySetType('sold')" style="flex:1;padding:0.45rem;border-radius:7px;font-size:0.8rem;cursor:pointer;border:1.5px solid var(--border);background:transparent;color:var(--text-mid);font-family:var(--font-body);font-weight:600">Sold Listings</button>
        </div>
        <div style="font-size:0.7rem;color:var(--text-dim);margin-top:0.3rem" id="ebay-type-hint">See what&apos;s available to buy right now</div>
      </div>

      <div style="margin-bottom:0.85rem">
        <label style="font-size:0.75rem;color:var(--text-mid);display:block;margin-bottom:0.3rem">CONDITION</label>
        <select id="ebay-condition" style="width:100%;padding:0.4rem 0.5rem;border-radius:7px;background:var(--surface2);border:1.5px solid var(--border);color:var(--text);font-family:var(--font-body);font-size:0.82rem">
          <option value="">Any Condition</option>
          <option value="3000">Used</option>
          <option value="1000">New</option>
          <option value="2500">For parts / not working</option>
        </select>
      </div>

      <div style="margin-bottom:1.1rem">
        <label style="font-size:0.75rem;color:var(--text-mid);display:block;margin-bottom:0.3rem">PRICE RANGE (optional)</label>
        <div style="display:flex;align-items:center;gap:0.5rem">
          <input id="ebay-price-min" type="number" placeholder="Min $" min="0" style="flex:1;padding:0.4rem 0.5rem;border-radius:7px;background:var(--surface2);border:1.5px solid var(--border);color:var(--text);font-family:var(--font-body);font-size:0.82rem">
          <span style="color:var(--text-dim);font-size:0.8rem">to</span>
          <input id="ebay-price-max" type="number" placeholder="Max $" min="0" style="flex:1;padding:0.4rem 0.5rem;border-radius:7px;background:var(--surface2);border:1.5px solid var(--border);color:var(--text);font-family:var(--font-body);font-size:0.82rem">
        </div>
      </div>

      <button onclick="_ebayDoSearch('${rrJsArg(itemNum)}','${rrJsArg(roadName || '')}','${rrJsArg(variation || '')}')" style="width:100%;padding:0.65rem;border-radius:9px;background:#e67e22;border:none;color:#fff;font-family:var(--font-head);font-size:1rem;letter-spacing:0.05em;cursor:pointer;font-weight:600">
        SEARCH EBAY ↗
      </button>
      <div style="text-align:center;margin-top:0.5rem;font-size:0.68rem;color:var(--text-dim)">Opens in a new tab</div>
    </div>
  `;

  document.body.appendChild(_overlay);
  // v0.9.1786: BackStack is wired by rrDismissGuard above — one place, not two.
  window._ebayListingType = 'active';
}

function _ebaySetType(type) {
  window._ebayListingType = type;
  const btnActive = document.getElementById('ebay-type-active');
  const btnSold   = document.getElementById('ebay-type-sold');
  const hint      = document.getElementById('ebay-type-hint');
  if (type === 'active') {
    btnActive.style.cssText += ';border-color:var(--accent);background:var(--accent);color:var(--on-accent)';
    btnSold.style.cssText   += ';border-color:var(--border);background:transparent;color:var(--text-mid)';
    hint.textContent = 'See what\'s available to buy right now';
  } else {
    btnSold.style.cssText   += ';border-color:#e67e22;background:#e67e22;color:#fff';
    btnActive.style.cssText += ';border-color:var(--border);background:transparent;color:var(--text-mid)';
    hint.textContent = 'See what items have actually sold for — great for pricing';
  }
}

// v0.9.1838 (N5): the want entry and its catalog row, found the way the list
// itself finds them — the want row is the lookup hint (era + maker), so a
// number shared across makers lands on the right row. Both want-list searches
// ask this; neither names a brand of its own any more.
function _wantRowFor(itemNum, variation) {
  var want = null, m = null;
  try { want = (typeof state !== 'undefined' && state.wantData) ? (state.wantData[String(itemNum || '') + '|' + String(variation || '')] || null) : null; } catch (e) {}
  // 2026-12-02 (addlink): an own item is never looked up (its number is a code the app made)
  if (want && typeof rrWantIsOwn === 'function' && rrWantIsOwn(want)) return { want: want, master: null, own: true };
  try { m = (typeof findMaster === 'function' && itemNum) ? findMaster(itemNum, variation || '', want || null) : null; } catch (e) {}
  return { want: want, master: m };
}
// The brand word for a want-list search: the catalog row's (rrSearchBrand —
// the gauge rule, so an American Flyer piece says American Flyer), else what
// the want entry itself recorded, else the app's default maker for an entry
// that names none (the pre-1838 wording, and only for that case).
function _wantSearchBrand(r) {
  try { if (r.master && typeof rrSearchBrand === 'function') { var b = rrSearchBrand(r.master); if (b) return b; } } catch (e) {}
  if (r.own) return String((r.want && r.want.manufacturer) || '').trim();   // addlink: an own item — its maker or nothing, never a guess
  return String((r.want && r.want.manufacturer) || '').trim() || 'lionel';
}
if (typeof window !== 'undefined') { window._wantRowFor = _wantRowFor; window._wantSearchBrand = _wantSearchBrand; }

function _ebayDoSearch(itemNum, roadName, variation) {
  // v0.9.1838: WAS 'lionel' for every item — an MTH, Atlas or American Flyer
  // want searched eBay as Lionel, and eBay ANDs every word, so the wrong brand
  // HID the right listings. The rest of the wording is untouched (v0.9.740:
  // nothing is ever added to an eBay query).
  // v0.9.1839 ([stated] Brad: yes): the number the way sellers type it —
  // rrEbayNumber (app.js), the v741 rule the research card's eBay buttons
  // already followed: "2245-P" searches as "2245". Dashed variations stay.
  const _ebRow    = _wantRowFor(itemNum, variation);
  // 2026-12-02 (addlink): an own item is searched by its maker and name — never its made-up number
  const _ebNum    = _ebRow.own ? '' : ((typeof rrEbayNumber === 'function') ? rrEbayNumber(itemNum) : String(itemNum || '').trim());
  const query     = [_wantSearchBrand(_ebRow), _ebNum, roadName || ''].filter(Boolean).join(' ').trim();
  const type      = window._ebayListingType || 'active';
  const condition = document.getElementById('ebay-condition')?.value || '';
  const priceMin  = document.getElementById('ebay-price-min')?.value || '';
  const priceMax  = document.getElementById('ebay-price-max')?.value || '';

  let url;
  if (type === 'sold') {
    // Sold listings search
    url = 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent(query)
      + '&_sacat=180250&LH_Sold=1&LH_Complete=1';
  } else {
    url = 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent(query)
      + '&_sacat=180250&LH_ItemCondition=' + condition;
  }
  if (priceMin) url += '&_udlo=' + encodeURIComponent(priceMin);
  if (priceMax) url += '&_udhi=' + encodeURIComponent(priceMax);
  url += _EPN_PARAMS;

  window.open(url, '_blank');
  const modal = document.getElementById('ebay-search-modal');
  if (modal) modal.remove();
}

function wantSearchOtherSites(itemNum, roadName, variation) {
  // v0.9.1768: this hardcoded lowercase 'lionel' for EVERY item, so an American
  // Flyer S-gauge piece went looking for a Lionel one — the same fault Brad hit
  // on the catalog link for item 2300. rrSearchTerms (app.js) decides the brand
  // from the item's gauge.
  // v0.9.1838 (N5): the row used to be looked up by NUMBER ALONE (a null hint),
  // which is the number-only first-find that keeps biting — a number shared
  // across makers could answer with the wrong maker's row. The callers now pass
  // the variation, and the want entry itself is the hint (_wantRowFor). A want
  // that is not in the catalog (manual rows) searches with the brand the entry
  // recorded, and only an entry that names none falls back to the old wording.
  let query = '';
  const _r = _wantRowFor(itemNum, variation);
  try { if (_r.master && typeof rrSearchTerms === 'function') query = rrSearchTerms(_r.master); } catch (e) {}
  if (!query) query = [_wantSearchBrand(_r), _r.own ? '' : itemNum, roadName || ''].filter(Boolean).join(' ').trim();   // addlink: an own item — its name, never its code
  query = (query + ' for sale').trim();
  const url = 'https://www.google.com/search?q=' + encodeURIComponent(query);
  window.open(url, '_blank');
}

function toggleSoldSummary() {
  const box = document.getElementById('sold-summary-box');
  const btn = document.getElementById('sold-summary-toggle');
  if (!box || !btn) return;
  const hidden = box.style.display === 'none';
  box.style.display = hidden ? 'flex' : 'none';
  btn.textContent = hidden ? 'Hide Summary' : 'Show Summary';
  try { localStorage.setItem('soldSummaryHidden', hidden ? '0' : '1'); } catch(e) {}
}

function soldSortBy(field) {
  if (state._soldSortField === field) {
    state._soldSortDir = state._soldSortDir === 'asc' ? 'desc' : 'asc';
  } else {
    state._soldSortField = field;
    state._soldSortDir = field === 'salePrice' || field === 'dateSold' || field === 'condition' ? 'desc' : 'asc';
  }
  // Sync the dropdown
  var sel = document.getElementById('sold-sort-field');
  if (sel) sel.value = field;
  buildSoldPage();
}

function buildSoldPage() {
  // v0.9.1711: an empty-page hint was gated here on #sold-page / .page-sold —
  // neither exists (the page is #page-sold), so it never showed. Removed with the
  // guarded-no-op sweep (finding D); the hint helper itself is untouched.
  // Initialize sort/filter state if needed
  if (!state._soldSortField) state._soldSortField = 'dateSold';
  if (!state._soldSortDir) state._soldSortDir = 'desc';
  if (!state._soldFilterType) state._soldFilterType = '';

  const _sq = (state._soldSearch || '').toLowerCase();
  const _typeFilter = (state._soldFilterType || '').toLowerCase();

  // Enrich with master data (with era filter)
  let soldEntries = Object.values(state.soldData)
    .filter(sd => !(sd && sd._returnBusy))   // v0.9.1947: being taken back right now — off the list the moment Returned is pressed
    // v0.9.1691: a sold PART is not a catalog item — the era filter would hide
    // it everywhere but "All eras". Its Sold row says what it is; let it through.
    .filter(sd => /^Part from Parts Bin/.test(String(sd.notes || '')) || typeof _isInCurrentEra !== 'function' || _isInCurrentEra(sd.itemNum))
    .map(sd => {
      const master = findMaster(sd.itemNum, sd.variation, sd) || {};
      return { ...sd, _type: master.itemType || '', _roadName: sd.roadName || master.roadName || '', _master: master, _mfr: rrMakerOf({ copy: sd }) };
    });

  // Populate type filter dropdown (before filtering)
  const allTypes = [...new Set(soldEntries.map(e => e._type).filter(Boolean))].sort();
  const typeSel = document.getElementById('sold-filter-type');
  if (typeSel) {
    const curVal = state._soldFilterType || '';
    typeSel.innerHTML = '<option value="">All Types</option>' + allTypes.map(t =>
      '<option value="' + t + '"' + (t === curVal ? ' selected' : '') + '>' + t + '</option>'
    ).join('');
  }

  // Apply type filter
  if (_typeFilter) {
    soldEntries = soldEntries.filter(e => (e._type || '').toLowerCase() === _typeFilter);
  }

  // Apply search filter
  if (_sq) {
    soldEntries = soldEntries.filter(e =>
      (e.itemNum||'').toLowerCase().includes(_sq)
      || (e._roadName||'').toLowerCase().includes(_sq)
      || (e._type||'').toLowerCase().includes(_sq)
      || (e.variation||'').toLowerCase().includes(_sq)
      || (e.notes||'').toLowerCase().includes(_sq)
      || (e.soldAt||'').toLowerCase().includes(_sq)                       // v0.9.1944
      || (e.soldTo ? rrSoldToLabel(e.soldTo).toLowerCase().includes(_sq) : false)
    );
  }

  // Sort
  const sf = state._soldSortField;
  const dir = state._soldSortDir === 'asc' ? 1 : -1;
  soldEntries.sort(function(a, b) {
    let va, vb;
    if (sf === 'salePrice') {
      va = parseFloat(a.salePrice) || 0; vb = parseFloat(b.salePrice) || 0;
    } else if (sf === 'condition') {
      va = parseFloat(a.condition) || 0; vb = parseFloat(b.condition) || 0;
    } else if (sf === 'dateSold') {
      // Audit NEW #6 fix: after Phase 3i, dates may be Excel serial numbers
      // coerced to strings like "45123". Lexicographic compare ("45123" < "2025")
      // sorts wrong. Coerce to numeric serial via _parseDateValue helper.
      va = _dateForSort(a.dateSold); vb = _dateForSort(b.dateSold);
    } else if (sf === 'mfr') {
      va = (a._mfr || '').toLowerCase(); vb = (b._mfr || '').toLowerCase();
    } else if (sf === 'type') {
      va = (a._type || '').toLowerCase(); vb = (b._type || '').toLowerCase();
    } else if (sf === 'roadName') {
      va = (a._roadName || '').toLowerCase(); vb = (b._roadName || '').toLowerCase();
    } else {
      va = (a.itemNum || '').toLowerCase(); vb = (b.itemNum || '').toLowerCase();
    }
    return va < vb ? -dir : va > vb ? dir : 0;
  });

  // Update sort direction button label
  const dirBtn = document.getElementById('sold-sort-dir-btn');
  if (dirBtn) {
    const labels = { dateSold:'Date', itemNum:'Item #', salePrice:'Price', condition:'Cond', type:'Type', roadName:'Name' };
    dirBtn.textContent = (state._soldSortDir === 'asc' ? '↑ ' : '↓ ') + (labels[sf] || sf);
  }

  // Update column header sort indicators
  ['mfr','itemNum','type','roadName','condition','salePrice','dateSold'].forEach(function(col) {
    var el = document.getElementById('sold-sort-i-' + col);
    if (el) el.textContent = sf === col ? (state._soldSortDir === 'asc' ? '▲' : '▼') : '';
  });

  // Sync dropdown
  var sortSel = document.getElementById('sold-sort-field');
  if (sortSel) sortSel.value = sf;

  // v0.9.723 (Brad): grouped pairs sold together = ONE row, ONE price.
  if (typeof foldSoldEntries === 'function') soldEntries = foldSoldEntries(soldEntries);
  // Summary stats
  const totalRevenue = soldEntries.reduce((sum, sd) => sum + (parseFloat(sd._pairPrice || sd.salePrice) || 0), 0);
  const countEl = document.getElementById('sold-stat-count');
  const totalEl = document.getElementById('sold-stat-total');
  if (countEl) countEl.textContent = soldEntries.length.toLocaleString();
  if (totalEl) totalEl.textContent = totalRevenue > 0 ? _currencySymbol() + Math.round(totalRevenue).toLocaleString() : '$0';
  // Brad (Session 161+): write the inline title-row stats too.
  var _stEl = document.getElementById('sold-title-stats');
  if (_stEl) {
    var _stRev = totalRevenue > 0 ? _currencySymbol() + Math.round(totalRevenue).toLocaleString() : (_currencySymbol() + '0');
    _stEl.textContent = '· ' + soldEntries.length.toLocaleString() + ' sold · ' + _stRev + ' revenue';
  }

  // Result count
  const rcEl = document.getElementById('sold-result-count');
  if (rcEl) rcEl.textContent = soldEntries.length + ' item' + (soldEntries.length !== 1 ? 's' : '');

  // Restore hidden state from localStorage
  try {
    const box = document.getElementById('sold-summary-box');
    const btn = document.getElementById('sold-summary-toggle');
    if (box && btn && localStorage.getItem('soldSummaryHidden') === '1') {
      box.style.display = 'none';
      btn.textContent = 'Show Summary';
    }
  } catch(e) {}

  // v0.9.1871 — the tour's sample rows (config.js rrSampleRows): only on an empty
  // list, only from here on — every count above is the collector's own — drawn by
  // the row code below, tagged and inert.
  if (!Object.keys(state.soldData || {}).length && typeof rrSampleRows === 'function') { const _sdSmp = rrSampleRows('sold', 0); if (_sdSmp.length) soldEntries = _sdSmp; }
  const isMobileSold = rrIsPhone();
  const soldCardsEl = document.getElementById('sold-cards');
  const soldTableWrap = document.getElementById('sold-table-wrap');
  const tbody = document.getElementById('sold-tbody');

  if (isMobileSold) {
    if (soldCardsEl) soldCardsEl.style.display = 'flex';
    if (soldTableWrap) soldTableWrap.style.display = 'none';
    if (soldCardsEl) soldCardsEl.innerHTML = soldEntries.length ? soldEntries.map(sd => {
      return `<div${rrSampleAttrs(sd)} onclick="showSoldDetailPage('${sd.key}')" style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:0.85rem 1rem;cursor:pointer">
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div>
            <span style="font-family:var(--font-head);font-size:1.1rem;color:var(--t-accent)">${sd.itemNum || '—'}</span>${rrSampleTag(sd)}
            ${sd._wantMates ? `<span style="font-size:0.72rem;color:#9ecbff">🔗 ${sd._wantMates.join(' + ')}</span> <span style="font-size:0.6rem;font-weight:700;color:var(--accent3,#2ecc71);border:1px solid var(--accent3,#2ecc71);border-radius:4px;padding:0.05rem 0.3rem;vertical-align:middle">${sd._groupCfg || 'Set'}</span>` : ''}
            ${sd.variation ? `<span style="font-size:0.72rem;color:var(--text-dim);margin-left:0.4rem">${sd.variation}</span>` : ''}
            ${sd._roadName ? `<div style="font-size:0.82rem;color:var(--text);margin-top:0.1rem">${rrEsc(sd._roadName)}</div>` : ''}
            <div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.15rem">${[sd._type, sd.condition ? 'Cond: '+sd.condition : '', _formatDate(sd.dateSold)].filter(Boolean).join(' · ')}</div>
            ${_soldWhoWhere(sd) ? `<div style="font-size:0.74rem;color:var(--text-mid);margin-top:0.1rem">${_soldWhoWhere(sd)}</div>` : ''}
          </div>
          <div style="text-align:right;flex-shrink:0">
            ${sd.salePrice ? `<div style="font-family:var(--font-mono);color:var(--t-green);font-size:1.1rem;font-weight:600">$${parseFloat(sd.salePrice).toLocaleString()}</div>` : '<div style="color:var(--text-dim);font-size:0.8rem">No price</div>'}
          </div>
        </div>
      </div>`;
    }).join('') : '<div style="text-align:center;padding:3rem 1rem;color:var(--text-dim)"><div style="font-size:2.5rem;margin-bottom:0.5rem">💰</div><p>No sold items yet</p></div>';
  } else {
    if (soldCardsEl) soldCardsEl.style.display = 'none';
    if (soldTableWrap) soldTableWrap.style.display = '';
    tbody.innerHTML = soldEntries.length ? soldEntries.map(sd => {
      return `<tr${rrSampleAttrs(sd)} onclick="showSoldDetailPage('${sd.key}')" style="cursor:pointer">
        ${typeof _mfrBadge==='function' ? _mfrBadge({ manufacturer: sd.manufacturer || '' }) : '<td>—</td>'}
        <td><span class="item-num">${sd.itemNum || '—'}</span>${rrSampleTag(sd)}${sd._wantMates ? ' <span style="font-size:0.7rem;color:#9ecbff">🔗 ' + sd._wantMates.join(' + ') + '</span> <span style="font-size:0.6rem;font-weight:700;color:var(--accent3,#2ecc71);border:1px solid var(--accent3,#2ecc71);border-radius:4px;padding:0.05rem 0.3rem">' + (sd._groupCfg || 'Set') + '</span>' : ''}</td>
        <td><span class="tag">${sd._type || '—'}</span></td>
        <td>${rrEsc(sd._roadName || '—')}</td>
        <td>${sd.variation || '—'}</td>
        <td>${sd.condition || '—'}</td>
        <td class="market-val">${(sd._pairPrice || sd.salePrice) ? _currencySymbol() + parseFloat(sd._pairPrice || sd.salePrice).toLocaleString() : '—'}</td>
        <td class="text-dim">${_formatDate(sd.dateSold) || '—'}${_soldWhoWhere(sd) ? `<div style="font-size:0.72rem;color:var(--text-mid);margin-top:0.1rem">${_soldWhoWhere(sd)}</div>` : ''}</td>
      </tr>`;
    }).join('') : '<tr><td colspan="8"><div class="empty-state"><div class="empty-icon">💰</div><p>No sold items yet</p></div></td></tr>';
  }

  var _ns = document.getElementById('nav-sold'); if (_ns) _ns.textContent = Object.values(state.soldData).filter(function (x) { return !(x && x._returnBusy); }).length;
}

// v0.9.1944: "to Bob · York Train Show" under a sale on the Sold list — escaped.
function _soldWhoWhere(sd) {
  if (!sd) return '';
  var bits = [];
  if (sd.soldTo) bits.push('to ' + rrSoldToLabel(sd.soldTo));
  if (sd.soldAt) bits.push(String(sd.soldAt));
  return bits.length ? rrEsc(bits.join(' \u00b7 ')) : '';
}

// ── Sold-record detail view (Session 176) ──────────────────────────
// Each sale is its own self-contained record. Tap a row on the Sold list to
// see its snapshot details + photos here. Reuses the Drive photo loader.
function showSoldDetailPage(key) {
  var sd = (state.soldData || {})[key];
  if (!sd) { if (typeof showToast === 'function') showToast('Sale record not found', 3000, true); return; }
  var master = (state.masterData || []).find(function(i){ return i.itemNum === sd.itemNum && i.variation === (sd.variation || ''); }) || {};
  var roadName = sd.roadName || master.roadName || '';
  var desc = sd.description || master.description || '';
  var photoLink = sd.photoItem || sd.photoBox || '';
  var cur = (typeof _currencySymbol === 'function') ? _currencySymbol() : '$';
  var money = function(v){ if (v === '' || v == null) return null; var n = parseFloat(v); return isNaN(n) ? null : (cur + n.toLocaleString()); };
  var fmtDate = (typeof _formatDate === 'function') ? _formatDate : function(x){ return x; };
  if (typeof rrNavItem === 'function') rrNavItem({ k: 'sold', key: key });   // 2026-11-11 (backtruth)
  if (typeof showPage === 'function') showPage('itemdetail');
  var container = document.getElementById('item-detail-content');
  if (!container) return;
  var titleNum = sd.itemNum ? (typeof rrNumLabel === 'function' ? rrNumLabel(sd.itemNum, sd) : 'No. ' + (sd.itemNum)) : rrEsc(desc || 'Sold item');
  var keyArg = "'" + String(key).replace(/'/g, "\\'") + "'";

  var fields = [
    { label: 'Sale Price',     val: money(sd.salePrice) },
    { label: 'Date Sold',      val: sd.dateSold ? fmtDate(sd.dateSold) : null },
    // v0.9.1944 — who and where (rrSoldToLabel turns a Contact ID into the person)
    { label: 'Sold To',        val: sd.soldTo ? '<span data-sold-to>' + rrEsc(rrSoldToLabel(sd.soldTo)) + '</span>' : null },
    { label: 'Sold At',        val: sd.soldAt ? rrEsc(sd.soldAt) : null },
    { label: 'Price Paid',     val: money(sd.priceItem) },
    { label: 'Condition',      val: sd.condition ? (sd.condition + '/10') : null },
    { label: 'All Original',   val: (sd.allOriginal && sd.allOriginal !== 'Unknown') ? sd.allOriginal : null },
    { label: 'Had Box',        val: sd.hasBox === 'Yes' ? 'Yes' : (sd.hasBox === 'No' ? 'No' : null) },
    { label: 'Box Condition',  val: sd.boxCond ? (sd.boxCond + '/10') : null },
    { label: 'Road Name',      val: roadName ? rrEsc(roadName) : null },
    { label: 'Est. Worth',     val: money(sd.userEstWorth) },
    { label: 'Date Purchased', val: sd.datePurchased ? fmtDate(sd.datePurchased) : null },
    { label: 'Manufacturer',   val: sd.manufacturer || null },
    { label: 'Variation',      val: sd.variation || null },
  ].filter(function(f){ return f.val != null && f.val !== ''; });

  var html = ''
    + '<div style="margin-bottom:1.5rem">'
    // v0.9.1327: Back honours where you CAME FROM, like the two other detail
    // pages already do. This one was hardcoded to the Sold page, so opening a
    // sold item from a dashboard card and pressing Back dumped you on Sold —
    // the same lost-your-place bug v0.9.1022 fixed for the item detail page.
    // Same _detailReturn contract; only the two origins that actually set it
    // before reaching here are branched, and Sold stays the fallback.
    +   (function () {
          var _sRet = window._detailReturn || '';
          var _sLabel = 'Back to Sold';
          var _sFn = 'showPage(&apos;sold&apos;);buildSoldPage()';
          if (_sRet === 'dashboard') {
            _sLabel = 'Back to Dashboard';
            _sFn = 'delete window._detailReturn;showPage(&apos;dashboard&apos;);if(typeof buildDashboard===&apos;function&apos;)buildDashboard()';
          } else if (_sRet === 'tools') {
            _sLabel = 'Back to Collection Tools';
            _sFn = 'delete window._detailReturn;showPage(&apos;tools&apos;);buildToolsPage()';
          }
          return '<button onclick="' + _sFn + '" style="background:none;border:none;color:var(--t-link);font-family:var(--font-body);font-size:1.1rem;font-weight:700;cursor:pointer;padding:0;margin-bottom:0.75rem;display:flex;align-items:center;gap:0.4rem">'
            + '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg> ' + _sLabel
            + '</button>';
        })()
    +   '<div style="display:flex;align-items:flex-start;gap:1rem;flex-wrap:wrap">'
    +     '<div style="flex:1;min-width:0">'
    +       '<div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.25rem">'
    +         '<span style="font-family:var(--font-head);font-size:1.6rem;color:var(--t-accent);letter-spacing:0.03em">' + titleNum + '</span>'
    +         '<span class="tag">Sold</span>'
    +         (sd.dateSold ? '<span style="font-size:0.82rem;color:var(--text-dim)">' + fmtDate(sd.dateSold) + '</span>' : '')
    +       '</div>'
    +       ((roadName || desc) ? '<div style="font-size:1.05rem;color:var(--text);margin-bottom:0.2rem">' + rrEsc(roadName || desc) + '</div>' : '')
    +     '</div>'
    +     '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:0.2rem;flex-shrink:0">'
    +       (sd.salePrice ? '<span style="font-family:var(--font-mono);color:var(--t-green);font-size:1.3rem;font-weight:700">' + cur + parseFloat(sd.salePrice).toLocaleString() + '</span>' : '')
    +       '<span style="font-size:0.72rem;color:var(--text-dim)">sold for</span>'
    +     '</div>'
    +   '</div>'
    + '</div>';

  // v0.9.1944 (Brad: "we also need a returned button that puts it back into
  // the sale list"). Parts go back through the Parts Bin, so not for them.
  var _isPartSale = /^Part from Parts Bin/.test(String(sd.notes || ''));
  html += '<div style="display:flex;gap:0.5rem;margin-bottom:1.5rem;flex-wrap:wrap">'
    +   (_isPartSale ? '' : '<button onclick="rrSaleReturned(' + keyArg + ')" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid var(--accent2);background:var(--surface2);color:var(--accent2);font-family:var(--font-body);font-size:0.9rem;cursor:pointer;font-weight:700">' + rrEsc((_rrSaleT().returned) || 'Returned') + '</button>')
    +   '<button onclick="_removeSoldRecord(' + keyArg + ')" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text-dim);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">'
    +     '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/></svg> Remove this sale record'
    +   '</button>'
    + '</div>';

  html += '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:1.25rem;margin-bottom:1.5rem">'
    +   '<div style="font-family:var(--font-head);font-size:0.72rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--accent2);margin-bottom:0.75rem">Sale Details</div>';
  if (fields.length) {
    html += '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:0.6rem 1.5rem">'
      + fields.map(function(d){
          return '<div style="display:flex;justify-content:space-between;padding:0.35rem 0;border-bottom:1px solid var(--border)">'
            + '<span style="font-size:0.78rem;color:var(--text-dim);font-weight:600">' + d.label + '</span>'
            + '<span style="font-size:0.85rem;color:var(--text);text-align:right">' + d.val + '</span></div>';
        }).join('')
      + '</div>';
  } else {
    html += '<div style="color:var(--text-dim);font-size:0.85rem">No details recorded.</div>';
  }
  if (sd.notes) {
    html += '<div style="margin-top:0.75rem;padding-top:0.75rem;border-top:1px solid var(--border)">'
      + '<div style="font-size:0.78rem;color:var(--text-dim);font-weight:600;margin-bottom:0.3rem">Notes</div>'
      + '<div style="font-size:0.85rem;color:var(--text);line-height:1.6">' + rrEsc(sd.notes) + '</div></div>';
  }
  html += '</div>';

  html += '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:1.25rem">'
    +   '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem">'
    +     '<div style="font-family:var(--font-head);font-size:0.72rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--accent2)">Photos</div>'
    +     (photoLink ? '<a href="' + photoLink + '" target="_blank" rel="noopener" style="font-size:0.75rem;color:var(--accent2);text-decoration:none">Open Drive Folder &#8599;</a>' : '')
    +   '</div>'
    +   '<div id="sold-detail-photos" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:0.75rem;min-height:80px">'
    +     (photoLink
            ? '<div style="grid-column:1/-1;text-align:center;padding:1rem;color:var(--text-dim);font-size:0.82rem"><div class="spinner" style="margin:0 auto 0.5rem;width:20px;height:20px;border-width:2px"></div>Loading photos...</div>'
            : '<div style="grid-column:1/-1;text-align:center;padding:2rem 1rem;color:var(--text-dim)"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" opacity="0.3" style="margin:0 auto 0.5rem;display:block"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg><div style="font-size:0.85rem">No photos saved with this sale</div></div>')
    +   '</div>'
    + '</div>';

  container.innerHTML = html;
  // Contacts not read yet this session: Sold To shows the person once they are.
  if (sd.soldTo && !(state.contactsData || []).length && typeof window._ctLoadContacts === 'function') {
    Promise.resolve(window._ctLoadContacts()).then(function () {
      var el = container.querySelector('[data-sold-to]');
      if (el) el.textContent = rrSoldToLabel(sd.soldTo);
    }).catch(function () {});
  }

  if (photoLink && typeof driveGetFolderPhotos === 'function') {
    driveGetFolderPhotos(photoLink).then(function(photos){
      var el = document.getElementById('sold-detail-photos');
      if (!el) return;
      if (!photos || !photos.length) { el.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:1.5rem;color:var(--text-dim);font-size:0.82rem">No photos in folder</div>'; return; }
      el.innerHTML = photos.map(function(p){
        return '<a ' + rrPhotoLinkAttrs(p.id, p.name) + ' style="display:block;border-radius:8px;overflow:hidden;background:var(--surface2);aspect-ratio:1;position:relative">'   // photoview
          + '<img id="sdp-' + p.id + '" style="width:100%;height:100%;object-fit:cover;border-radius:8px" alt="' + (p.name || 'Photo') + '"></a>';
      }).join('');
      photos.forEach(function(p){ var img = document.getElementById('sdp-' + p.id); if (img && typeof loadDriveThumb === 'function') loadDriveThumb(p.id, img, img.parentElement); });
    }).catch(function(e){ console.warn('Sold photo load:', e); var el = document.getElementById('sold-detail-photos'); if (el) el.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:1rem;color:var(--text-dim);font-size:0.82rem">Could not load photos</div>'; });
  }
}
window.showSoldDetailPage = showSoldDetailPage;

async function _removeSoldRecord(key) {
  var sd = (state.soldData || {})[key];
  if (!sd) { if (typeof showToast === 'function') showToast('Sale record not found', 3000, true); return; }
  var ok = await appConfirm('Remove this sale record? This deletes the saved sale (price, date, and photo snapshot) from your Sold history. It cannot be undone.', { danger: true, ok: 'Remove', title: 'Remove sale record' });
  if (!ok) return;
  // v0.9.1253 (finding 12): a sale is a snapshot the user is warned cannot be
  // undone. Confirm the row still holds this sale before blanking it.
  // v0.9.1288 (R3-3): that check was right, but the write beneath it was a bare
  // sheetsUpdate whose failure went to console.warn — and then the record was
  // dropped from the screen and "✓ Sale record removed" shown regardless. The
  // one thing the user was told could not be undone was the one place a failed
  // write looked identical to a successful one. Check and write are now the
  // same guarded call, which says why when either half refuses.
  if (sd.row && sd.row !== 99999) {
    if (!(await rrRemoveRowConfirmed(state.personalSheetId, 'Sold', sd.row, soldRowRange(sd.row), [Array(SOLD_HEADERS.length).fill('')], { num: sd.itemNum || '', invId: sd.inventoryId || '' }, 'Sold list'))) return;
  }
  delete state.soldData[key];
  if (typeof _cachePersonalData === 'function') _cachePersonalData();
  if (typeof showToast === 'function') showToast('✓ Sale record removed');
  if (typeof showPage === 'function') showPage('sold');
  buildSoldPage();
  if (typeof buildDashboard === 'function') buildDashboard();
}
window._removeSoldRecord = _removeSoldRecord;

function clearPageSearch(name) {
  const map = { browse: 'browse-search', sold: 'sold-search', want: 'want-search' };
  const el = document.getElementById(map[name]);
  // Don't clear — keep search term when returning to same page
}

// ── For Sale list: sortable headers + catalog pairing (Session 162+) ──
// v0.9.1864: `field` names the sheet field each column shows, for the hover
// help (rrFieldHelp); the For Sale table runs on the ONE column editor now
// (table-columns.js) — ✎ / + Add / drag / × exactly like My Collection.
var _FS_COLS = [
  { col: 'mfr', label: 'Mfr.', field: 'manufacturer' }, { col: 'num', label: 'Item #', field: 'itemNum' },
  { col: 'type', label: 'Type', field: 'itemType' }, { col: 'road', label: 'Road Name', field: 'roadName' },
  // v0.9.1177 (Brad): "need thumbnails for the list to the left of description
  // column." Same position the Collection table has used since v0.9.909.
  { col: 'photo', label: 'Photo', field: 'photoItem', noSort: true },
  { col: 'desc', label: 'Description', field: 'description' },
  { col: 'cond', label: 'Cond', field: 'condition' }, { col: 'price', label: 'Asking Price', field: 'askingPrice' },
  { col: 'worth', label: 'Est. Worth', field: 'userEstWorth' }, { col: 'listed', label: 'Listed', field: 'dateListed' }
];
var _FS_LOCKED = ['mfr', 'num'];           // how a row is recognised — always first
var _FS_COLS_PREF = 'lv_fs_columns_v1';    // the saved layout (travels — look-sync)
// The For Sale table's extra columns are the personal row's (RR_ROW_EXTRA_COLS):
// a sale row is a copy you own, so what it shows comes off that copy — except
// Condition and Road Name, which this table already has columns for.
var _FS_EXTRA_COLS = RR_ROW_EXTRA_COLS.filter(function (c) { return c.col !== 'cond' && c.col !== 'roadName'; });
// The personal row a sale entry is linked to (by inventoryId), or {}.
function _fsPd(fs) {
  return (fs && fs.inventoryId && typeof state !== 'undefined' && state.personalData && state.personalData[fs.inventoryId]) || {};
}
function _fsMaster(fs) {
  // v0.9.1509: the For Sale row itself has no masterKey/era, so passing it
  // as `prefer` let the first catalog row sharing the number answer (Atlas
  // 8552 for Lionel's 8552 — Brad found it live). The linked personal row
  // carries the identity stored at save time; it must decide.
  var pd = (fs && fs.inventoryId && typeof state !== 'undefined' && state.personalData)
    ? state.personalData[fs.inventoryId] : null;
  return rrOwnWords(findMaster(fs.itemNum, fs.variation, pd || fs) || {}, pd || fs);   // ownwords: the copy's own words (sort, report)
}
// 2026-11-07 (fsreport — the For Sale List report): TWO answers the Reports
// page asks, kept beside the For Sale page that owns the list.
//   rrForSaleListed()  THE list of what is listed for sale, as this page counts
//                      it ("N listed"): a sale being recorded right now is off,
//                      and a grouped companion (box / sheet / other piece of a
//                      group) folds into its lead. buildForSalePage starts here.
//   rrForSaleOf(pd)    one copy's For Sale entry — by its inventory ID, never
//                      its number — or null.
function rrForSaleListed() {
  return Object.values((typeof state !== 'undefined' && state.forSaleData) || {}).filter(function (fs) {
    if (!fs || fs._saleBusy) return false;   // v0.9.1947: being sold right now — off the list the moment Mark sold is pressed
    // Grouped companions (box / instruction sheet) fold into their lead —
    // show and count the group as ONE item, like the collection list.
    if (typeof window !== 'undefined' && typeof window._fsIsGroupedCompanion === 'function' && window._fsIsGroupedCompanion(fs)) return false;
    return true;
  });
}
function rrForSaleOf(pd) {
  var inv = pd ? String(pd.inventoryId || '').trim() : '';
  if (!inv || typeof state === 'undefined' || !state.forSaleData) return null;
  var e = state.forSaleData[inv];
  if (e && String(e.inventoryId || '').trim() === inv) return e;
  return Object.values(state.forSaleData).find(function (x) { return x && String(x.inventoryId || '').trim() === inv; }) || null;
}
if (typeof window !== 'undefined') { window.rrForSaleListed = rrForSaleListed; window.rrForSaleOf = rrForSaleOf; window._fsMaster = _fsMaster; window._fsPd = _fsPd; }
function _fsSortVal(fs, col) {
  var m = _fsMaster(fs);
  if (col==='mfr') return String(rrMakerOf({ copy: fs }) || '').toLowerCase();   // 2026-11-03: the listing's own maker
  if (col==='num') return parseInt(String(fs.itemNum||'').replace(/[^0-9]/g,''))||0;
  if (col==='type') return (m.itemType||'').toLowerCase();
  if (col==='road') return (m.roadName||'').toLowerCase();
  if (col==='desc') return (m.description||'').toLowerCase();
  if (col==='cond') return parseFloat(fs.condition)||0;
  if (col==='price') return parseFloat(fs.askingPrice)||0;
  if (col==='worth') { var c=(fs.inventoryId && state.personalData[fs.inventoryId])||{}; return parseFloat(fs.estWorth||c.userEstWorth)||0; }
  if (col==='listed') return fs.dateListed||'';
  // v0.9.1864: an added column sorts by what its cell shows (the linked row's value)
  var xc = _FS_EXTRA_COLS.filter(function (c) { return c.col === col; })[0];
  if (xc) { var v = rrRowExtraValue(xc, _fsPd(fs)); return xc.money ? (parseFloat(String(v).replace(/[^0-9.\-]/g, '')) || 0) : String(v).toLowerCase(); }
  return '';
}
function _renderFsHeader() { rrTableRenderHeader('forsale'); }   // v0.9.1864: the ONE column editor
function _fsSortBy(col) {
  var cs = state._fsSort;
  if (cs && cs.col===col) { cs.dir = (cs.dir==='asc')?'desc':'asc'; }
  else { state._fsSort = { col: col, dir: 'asc' }; }
  buildForSalePage();
}
// R7 (2026-11-08): the For Sale buttons, ONE copy for the card and the table
// row (THE list layout draws them): "Mark as Sold" + ⋯ (Share, Take off the
// list, Remove from collection — last, in red).
function _fsActions(fs, shareKey, master, row) {
  var key = _fsEntryKey(fs);
  return rrListActions({
    key: 'fs|' + key + '|' + String(fs.itemNum || '') + '|' + String(fs.variation || ''), row: !!row,
    title: String(_fsEff(fs).itemNum || '') + (master && master.roadName ? ' \u00b7 ' + rrOwnShown(master, fs).roadName : ''),
    main: { label: RR_LIST_LAYOUT.markSold, tone: 'green', cls: 'row-mark-sold',
            call: "markForSaleAsSold('" + rrJsArg(key) + "','" + rrJsArg(fs.askingPrice || '') + "')" },
    menu: [
      { label: RR_LIST_LAYOUT.share, run: function () { _fsShareOne(shareKey); } },
      { label: RR_LIST_LAYOUT.unlist, run: function () { removeForSaleItem(key); } },
      { label: RR_LIST_LAYOUT.removeColl, danger: true, run: function () { removeForSaleAndCollection(key); } }
    ]
  });
}
function _fsEff(fs) {
  var pd = (fs && fs.inventoryId && typeof state!=='undefined' && state.personalData) ? state.personalData[fs.inventoryId] : null;
  if (pd && pd.itemNum) return { itemNum: pd.itemNum, variation: pd.variation || '' };
  return { itemNum: (fs ? fs.itemNum : '') || '', variation: (fs ? fs.variation : '') || '' };
}
function _fsItemNumHTML(fs) {
  var num = String(_fsEff(fs).itemNum||'');
  if (fs._mergedTender) return num + ' <span style="opacity:0.6;font-size:0.8em" title="Engine + tender (paired)">\uD83D\uDD17</span> <span style="font-size:0.85em;color:var(--text-mid)">' + fs._mergedTender + '</span>';
  return num;
}
if (typeof window!=='undefined'){ window._fsSortBy=_fsSortBy; window._renderFsHeader=_renderFsHeader; }
// ── v0.9.1864: For Sale on the ONE column editor (table-columns.js) ─────────
// Brad: "probably need the edit column function on the for sale page as well."
// What is this table's own: Description soaks up the spare width (v0.9.938);
// a named custom column shows under its name; adding a column flips its
// Preferences switch exactly as on My Collection (v1862 — the one rule); a
// spare custom slot is named from My Collection (its + Custom column), so
// the unnamed ones are not offered here.
rrTableDefine({
  id: 'forsale',
  cols: _FS_COLS,
  extras: _FS_EXTRA_COLS,
  locked: _FS_LOCKED,
  // v0.9.2018: a named custom column's heading renames in column edit, as on My Collection
  renamable: function (col) {
    var c = _FS_EXTRA_COLS.filter(function (x) { return x.col === col; })[0];
    return (c && c.userField && rrIsCustomSlot(c.pdKey)) ? c.pdKey : '';
  },
  defaults: _FS_COLS.map(function (c) { return c.col; }),
  storageKey: _FS_COLS_PREF,
  theadSel: '#page-forsale .item-table thead tr',
  editKey: '_fsColEdit',
  sortState: function () { return (typeof state !== 'undefined' && state) ? state._fsSort : null; },
  sortCall: '_fsSortBy',
  repaint: function () { buildForSalePage(); },
  label: function (col) {
    var xc = _FS_EXTRA_COLS.filter(function (c) { return c.col === col; })[0];
    return (xc && typeof _collColLabel === 'function') ? _collColLabel(col) : null;
  },
  // R7 (2026-11-08): a two-word heading may wrap to two lines — never cut — so the table fits a laptop
  thStyle: function (c) { return c.col === 'desc' ? 'white-space:normal;width:99%;' : (_FS_LOCKED.indexOf(c.col) < 0 ? 'white-space:normal;' : ''); },
  onAdd: function (col) { if (typeof _collSwitchOn === 'function') _collSwitchOn(col); },
  onForget: function (col) { if (state._fsSort && state._fsSort.col === col) state._fsSort = null; },   // columndelete
  menuFilter: function (c) { return !(c.userField && rrFieldDeleted(c.pdKey)) && !(c.userField && typeof rrTagCustomIsFree === 'function' && rrTagCustomIsFree(c.pdKey)); },
});

// ── v0.9.1541: prices, all in one pass ──────────────────────────────────
// The import flags for-sale items without prices on purpose — Brad's call:
// "if there is a sale item, then we flag them, ask the user if they want to
// add asking price now or later." This is LATER: the whole list on one
// screen, tab down it, save once. Opening 160 items one at a time is not a
// workflow, it is a punishment.
function _rrEsc(v) {
  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function rrFsToggleNeedsPrice() {
  state._fsNeedsPrice = !state._fsNeedsPrice;
  buildForSalePage();
}
function _rrFsPriceless() {
  var out = [];
  try {
    Object.keys(state.forSaleData || {}).forEach(function (k) {
      var fs = state.forSaleData[k];
      if (!fs) return;
      if (typeof window._fsIsGroupedCompanion === 'function' && window._fsIsGroupedCompanion(fs)) return;
      if (parseFloat(fs.askingPrice) > 0) return;
      out.push({ key: k, fs: fs });
    });
  } catch (e) {}
  out.sort(function (a, b) {
    return String(a.fs.itemNum || '').localeCompare(String(b.fs.itemNum || ''), undefined, { numeric: true });
  });
  return out;
}
function rrFsPriceFill() {
  var list = _rrFsPriceless();
  if (!list.length) { if (typeof showToast === 'function') showToast('Every listing already has a price'); return; }
  var old = document.getElementById('rr-fsfill'); if (old) old.remove();
  var ov = document.createElement('div');
  ov.id = 'rr-fsfill';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.72);z-index:10050;display:flex;' +
    'align-items:center;justify-content:center;padding:1rem';
  var rows = list.map(function (e, i) {
    var fs = e.fs;
    var m = (typeof findMaster === 'function') ? (findMaster(fs.itemNum, fs.variation, fs) || {}) : {};   // v0.9.1821: the sale record names its catalog
    var pd = null;
    try { pd = fs.inventoryId ? _rrPdByInv(fs.inventoryId) : null; } catch (eP) {}
    if (pd) m = rrOwnShown(m, pd);   // ownwords
    var desc = (pd && (pd.yourDescription || (pd.description && pd.description + rrOwnStar(pd, 'description')))) || m.description || m.roadName || '';
    // What they paid and what they think it is worth, because that is what a
    // person actually prices from.
    var paid = (pd && pd.priceItem) || fs.priceItem || '';
    var worth = (pd && pd.userEstWorth) || fs.userEstWorth || '';
    var hint = [];
    if (paid) hint.push('paid ' + _currencySymbol() + paid);
    if (worth) hint.push('worth ' + _currencySymbol() + worth);
    return '<div style="display:flex;align-items:center;gap:0.6rem;padding:0.4rem 0.2rem;border-bottom:1px solid var(--border)">' +
      '<div style="flex:1;min-width:0">' +
        '<div style="font-size:0.85rem;color:var(--text)"><strong>' + _rrEsc(fs.itemNum || '(no number)') + '</strong> ' +
        '<span style="color:var(--text-dim)">' + _rrEsc(String(desc).slice(0, 60)) + '</span></div>' +
        (hint.length ? '<div style="font-size:0.72rem;color:var(--text-dim)">' + _rrEsc(hint.join(' · ')) + '</div>' : '') +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:0.2rem;flex-shrink:0">' +
        '<span style="color:var(--text-dim);font-size:0.85rem">' + _currencySymbol() + '</span>' +
        '<input type="number" step="0.01" min="0" inputmode="decimal" data-fsfill="' + _rrEsc(e.key) + '" ' +
        'style="width:6.5rem;background:var(--bg);border:1px solid var(--border);border-radius:7px;' +
        'padding:0.35rem 0.5rem;color:var(--text);font-family:var(--font-mono);font-size:0.88rem">' +
      '</div></div>';
  }).join('');
  ov.innerHTML =
    '<div style="background:var(--surface);border-radius:14px;max-width:640px;width:100%;max-height:86vh;max-height:86dvh;' +
    'display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,0.45);font-family:var(--font-body)">' +
      '<div style="padding:0.9rem 1.1rem;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between">' +
        '<strong style="font-size:1.02rem;color:var(--text)">Asking prices \u2014 ' + list.length.toLocaleString() + ' to fill in</strong>' +
        '<button aria-label="Close" onclick="document.getElementById(\'rr-fsfill\').remove()" style="background:none;border:none;color:var(--text);font-size:1.5rem;cursor:pointer;line-height:1">\u00d7</button>' +
      '</div>' +
      '<div style="padding:0.6rem 1.1rem;font-size:0.8rem;color:var(--text-dim);border-bottom:1px solid var(--border)">' +
        'Type a price and press Tab to move down. Leave anything blank and it simply stays on the list \u2014 ' +
        'nothing is removed and nothing is guessed for you.</div>' +
      '<div style="padding:0.4rem 1.1rem;overflow:auto;flex:1">' + rows + '</div>' +
      '<div style="padding:0.8rem 1.1rem;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:0.6rem">' +
        '<span id="rr-fsfill-status" style="font-size:0.8rem;color:var(--text-dim)"></span>' +
        '<div style="display:flex;gap:0.5rem">' +
          '<button onclick="document.getElementById(\'rr-fsfill\').remove()" style="border:1px solid var(--border);background:none;color:var(--text);border-radius:8px;padding:0.45rem 0.9rem;font-family:var(--font-body);font-size:0.85rem;cursor:pointer">Cancel</button>' +
          '<button id="rr-fsfill-save" onclick="rrFsPriceFillSave()" style="border:none;background:var(--accent);color:var(--on-accent);border-radius:8px;padding:0.45rem 1.1rem;font-family:var(--font-body);font-size:0.85rem;font-weight:700;cursor:pointer">Save prices</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(ov);
  // v0.9.2042: a stray click outside used to close this and lose every price
  // typed (`ev.target` — the dismiss_guard scan only knew `e.target`). Now the
  // one rule: an outside click does nothing; Cancel, × and device Back close.
  try { if (window.rrDismissGuard) window.rrDismissGuard(ov); } catch (eG) {}
  var first = ov.querySelector('input[data-fsfill]');
  if (first) setTimeout(function () { first.focus(); }, 40);
}
// Look up a personal row by inventory id without assuming how personalData is keyed.
function _rrPdByInv(invId) {
  var want = String(invId || '');
  if (!want) return null;
  var all = Object.values(state.personalData || {});
  for (var i = 0; i < all.length; i++) {
    if (all[i] && String(all[i].inventoryId || '') === want) return all[i];
  }
  return null;
}
async function rrFsPriceFillSave() {
  var ov = document.getElementById('rr-fsfill'); if (!ov) return;
  var btn = document.getElementById('rr-fsfill-save');
  var status = document.getElementById('rr-fsfill-status');
  var inputs = Array.prototype.slice.call(ov.querySelectorAll('input[data-fsfill]'));
  var todo = inputs.map(function (inp) {
    return { key: inp.getAttribute('data-fsfill'), val: parseFloat(inp.value) };
  }).filter(function (t) { return t.val > 0; });
  if (!todo.length) { if (typeof showToast === 'function') showToast('Nothing typed in yet'); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Saving\u2026'; }
  var done = 0, failed = 0;
  for (var i = 0; i < todo.length; i++) {
    var t = todo[i];
    var fs = state.forSaleData[t.key];
    if (!fs || !fs.row) { failed++; continue; }
    try {
      // Column D is Asking Price on the For Sale tab (A itemNum, B variation,
      // C condition, D asking). One cell each — nothing else on the row is
      // touched, so an edit made elsewhere cannot be clobbered by this.
      // Session 85 (v0.9.1577): through the guarded writer. This was the one
      // bare row-addressed write left in the app (shipped v1547, while the
      // §234 census was down with the crashed suite) — a For Sale row moved
      // by a sale or removal meant this price landed on a STRANGER'S row.
      if (await rrVerifiedRowUpdate(state.personalSheetId, 'For Sale', fs.row,
            'For Sale!D' + fs.row, [[t.val]],
            { num: fs.itemNum || '', invId: fs.inventoryId || '' }, 'For Sale list')) {
        fs.askingPrice = String(t.val);
        done++;
      } else {
        failed++;
      }
    } catch (e) {
      failed++;
      console.warn('[For Sale] price save failed for row ' + fs.row + ':', e && e.message);
    }
    if (status) status.textContent = done + ' of ' + todo.length + ' saved';
  }
  ov.remove();
  if (typeof buildForSalePage === 'function') buildForSalePage();
  if (typeof showToast === 'function') {
    showToast(failed ? ('Saved ' + done + ', ' + failed + ' could not be saved — try those again')
                     : ('\u2713 Saved ' + done.toLocaleString() + ' asking price' + (done === 1 ? '' : 's')),
              failed ? 6000 : 3500, !!failed);
  }
}
if (typeof window !== 'undefined') {
  window.rrFsToggleNeedsPrice = rrFsToggleNeedsPrice;
  window.rrFsPriceFill = rrFsPriceFill;
  window.rrFsPriceFillSave = rrFsPriceFillSave;
}

// ═════════════════════════════════════════════════════════════════════════
// THE LIST LAYOUT — Want/Upgrade, For Sale, Parts Needed (2026-11-08, R7
// listlayout; Brad's iPad want list: the desktop table squeezed beside the
// menu, Item # off the left edge, 4–6 small buttons stacked per row with
// "Got / It" wrapping). ONE owner for the three lists:
//   rrListAsCards(page)   table or cards — a phone or a tablet (config.js
//                         rrIsTablet) always gets cards; a computer gets cards
//                         only when the window is too narrow for the full
//                         table, MEASURED (rrListTableFits), never a guessed width.
//   rrListActions(spec)   the card's buttons: ONE big main button + ⋯. Every
//                         other choice lives in the ⋯ sheet, Remove last, in red.
//   rrListMenu(id)        the ⋯ sheet (a pop-up: rrDismissGuard — a tap outside
//                         does nothing, Cancel / device Back close it).
// Words and the finger size: config.js RR_LIST_LAYOUT. Guard: tests/listlayout_tests.js.
// ═════════════════════════════════════════════════════════════════════════
var _rrListNeed = {};   // page → the page width the full table needed when it last did NOT fit
function rrListAsCards(page) {
  if (typeof rrIsPhone === 'function' && rrIsPhone()) return true;
  if (typeof rrIsTablet === 'function' && rrIsTablet()) return true;
  // For Sale's columns are the collector's own: while they are being edited the table
  // stays (it may scroll sideways) — the editor lives on its headings.
  if (page === 'forsale' && typeof state !== 'undefined' && state && state._fsColEdit) return false;
  var need = _rrListNeed[page];
  if (!need) return false;
  var w = _rrListRoom();
  return !!(w && w < need);
}
// A computer (not a phone, not a tablet) — the only place a list can be either.
function rrListOnComputer() {
  return !(typeof rrIsPhone === 'function' && rrIsPhone()) && !(typeof rrIsTablet === 'function' && rrIsTablet());
}
// Called right after a page drew its TABLE. Too narrow → remember how wide the
// page must be for it (so a wider window brings the table back) and answer
// false: the caller draws the cards instead. A page with no layout (jsdom) fits.
// The room a list has: the content area's width (the menu, when shown, is beside it).
function _rrListRoom() {
  var m = document.getElementById('main-content');
  return m ? m.clientWidth : 0;
}
function rrListTableFits(page, tableEl) {
  try {
    var room = _rrListRoom();
    if (!tableEl || !room) return true;
    if (page === 'forsale' && typeof state !== 'undefined' && state && state._fsColEdit) return true;
    var wrap = tableEl.parentElement;
    var have = wrap ? wrap.clientWidth : 0, used = tableEl.scrollWidth;
    if (!have || !used || used <= have + 1) { delete _rrListNeed[page]; return true; }
    _rrListNeed[page] = room + (used - have) + 2;
    // Answer "does not fit" only when a second draw WILL come out as cards — never a loop.
    return !rrListAsCards(page);
  } catch (e) { return true; }
}
// The ⋯ sheets of the cards on screen, by a key that names the ENTRY (never a position).
var _rrListMenus = {};
function rrListActions(spec) {
  // spec: { key, title, row (a table row: shorter, for a mouse), main: { label, call, tone, cls }, menu: [{ label, run, danger }] }
  var L = RR_LIST_LAYOUT;
  var key = String(spec.key || '');
  var menu = (spec.menu || []).filter(Boolean);
  // Remove (danger) always last.
  menu = menu.filter(function (m) { return !m.danger; }).concat(menu.filter(function (m) { return m.danger; }));
  _rrListMenus[key] = { title: spec.title || '', menu: menu };
  var main = spec.main;
  var tone = (main && main.tone) || 'green';
  return '<div class="rr-lc-acts' + (spec.row ? ' rr-lc-row' : '') + '">'
    // main.call's arguments are made with rrJsArg, which is already safe inside an attribute — never rrEsc it twice
    + (main ? '<button type="button" class="rr-lc-main rr-lc-' + tone + (main.cls ? ' ' + main.cls : '') + '" onclick="event.stopPropagation();' + main.call + '">' + rrEsc(main.label) + '</button>' : '')
    + (menu.length ? '<button type="button" class="rr-lc-more" aria-label="' + rrEsc(L.moreWords) + '" title="' + rrEsc(L.moreWords) + '" onclick="event.stopPropagation();rrListMenu(\'' + rrJsArg(key) + '\')">' + L.more + '</button>' : '')
    + '</div>';
}
function rrListMenu(key) {
  var spec = _rrListMenus[key];
  if (!spec || !spec.menu.length) return;
  var L = RR_LIST_LAYOUT;
  var old = document.getElementById('rr-list-menu'); if (old) old.remove();
  var ov = document.createElement('div');
  ov.id = 'rr-list-menu';
  ov.className = 'rr-lc-sheet-ov';
  rrDismissGuard(ov);   // a tap outside does nothing; Cancel and the device Back close it
  ov.innerHTML = '<div class="rr-lc-sheet" role="dialog" aria-label="' + rrEsc(spec.title || L.menuWords) + '">'
    + (spec.title ? '<div class="rr-lc-sheet-title">' + rrEsc(spec.title) + '</div>' : '')
    + spec.menu.map(function (m, i) {
        return '<button type="button" data-i="' + i + '" class="rr-lc-sheet-btn' + (m.danger ? ' rr-lc-danger' : '') + '">' + rrEsc(m.label) + '</button>';
      }).join('')
    + '<button type="button" data-i="-1" data-close="1" class="rr-lc-sheet-btn rr-lc-cancel">' + rrEsc(L.cancel) + '</button>'
    + '</div>';
  ov.querySelectorAll('button[data-i]').forEach(function (b) {
    b.onclick = function (e) {
      if (e) e.stopPropagation();
      var i = +b.getAttribute('data-i');
      ov.remove();
      var m = spec.menu[i];
      if (i >= 0 && m && typeof m.run === 'function') m.run();
    };
  });
  document.body.appendChild(ov);
}
// A window resized (a computer window dragged narrower or wider, an iPad turned)
// redraws the list on screen when it should change between table and cards.
var _rrListResizeT = null;
function _rrListOnResize() {
  clearTimeout(_rrListResizeT);
  _rrListResizeT = setTimeout(function () {
    try {
      var on = document.querySelector('.page.active');
      var id = on ? String(on.id || '').replace(/^page-/, '') : '';
      if (id !== 'upgrade' && id !== 'forsale') return;
      // Only when table-or-cards should change: a phone's toolbar or keyboard fires resize
      // all the time, and a redraw then would flicker the list for nothing.
      var tbl = id === 'upgrade' ? document.getElementById('upgrade-table') : document.querySelector('#forsale-table-wrap table');
      var wrap = tbl ? (tbl.closest('.table-wrap') || tbl.parentElement) : null;
      var showingTable = !!(wrap && getComputedStyle(wrap).display !== 'none' && getComputedStyle(tbl).display !== 'none');
      var redraw = showingTable ? (rrListAsCards(id) || !rrListTableFits(id, tbl)) : !rrListAsCards(id);
      if (!redraw) return;
      if (id === 'upgrade' && typeof buildUpgradePage === 'function') buildUpgradePage();
      else if (id === 'forsale' && typeof buildForSalePage === 'function') buildForSalePage();
    } catch (e) {}
  }, 180);
}
if (typeof window !== 'undefined') {
  window.rrListAsCards = rrListAsCards; window.rrListTableFits = rrListTableFits;
  window.rrListActions = rrListActions; window.rrListMenu = rrListMenu;
  if (typeof window.addEventListener === 'function') window.addEventListener('resize', _rrListOnResize);
}

function buildForSalePage() {
  // v0.9.1711: an empty-page hint was gated here on #forsale-page / .page-forsale —
  // neither exists (the page is #page-forsale), so it never showed. Removed with the
  // guarded-no-op sweep (finding D); the hint helper itself is untouched.
  const _fq = (state._forsaleSearch || '').toLowerCase();
  // v0.9.1541 (Brad): the import has been telling people "you can filter to
  // 'no asking price' and fill them in anytime" — and no such filter existed.
  // His own import flagged 160 items for sale with no price and left him no
  // way to work through them. A promise on screen has to be true.
  // 2026-11-07: THE listed set (rrForSaleListed — busy sales off, companions
  // folded into their lead), then this page's own view filters.
  let fsEntries = rrForSaleListed().filter(fs => {
    if (state._fsNeedsPrice && parseFloat(fs.askingPrice) > 0) return false;
    // Era filter
    if (typeof _isInCurrentEra === 'function' && !_isInCurrentEra(fs.itemNum)) return false;
    if (!_fq) return true;
    const _fsx = _fsEff(fs); const master = rrOwnWords(findMaster(_fsx.itemNum, _fsx.variation, _fsx) || {}, fs);   // v0.9.1821: the sale record names its catalog; ownwords
    return (fs.itemNum||'').toLowerCase().includes(_fq)
      || (master.roadName||'').toLowerCase().includes(_fq)
      || (master.itemType||'').toLowerCase().includes(_fq)
      || (fs.variation||'').toLowerCase().includes(_fq);
  });

  // Summary stats
  const totalAsking = fsEntries.reduce((sum, fs) => sum + (parseFloat(fs.askingPrice) || 0), 0);
  const countEl = document.getElementById('forsale-stat-count');
  const totalEl = document.getElementById('forsale-stat-total');
  if (countEl) countEl.textContent = fsEntries.length.toLocaleString();
  if (totalEl) totalEl.textContent = totalAsking > 0 ? _currencySymbol() + Math.round(totalAsking).toLocaleString() : '$0';
  // Brad (Session 161+): write the inline title-row stats too.
  var _fsStEl = document.getElementById('forsale-title-stats');
  if (_fsStEl) {
    var _fsAsk = totalAsking > 0 ? _currencySymbol() + Math.round(totalAsking).toLocaleString() : (_currencySymbol() + '0');
    // v0.9.1541: how many are still waiting for a price — counted across the
    // WHOLE list, not the filtered view, or the chip would zero itself out
    // the moment you used it.
    var _noPrice = 0;
    try {
      Object.values(state.forSaleData || {}).forEach(function (fs) {
        if (!fs) return;
        if (typeof window._fsIsGroupedCompanion === 'function' && window._fsIsGroupedCompanion(fs)) return;
        if (!(parseFloat(fs.askingPrice) > 0)) _noPrice++;
      });
    } catch (eNP) {}
    var _txt = '· ' + fsEntries.length.toLocaleString() + ' listed · ' + _fsAsk + ' asking';
    _fsStEl.innerHTML = _rrEsc(_txt) + (_noPrice ? (
      ' <button type="button" onclick="rrFsToggleNeedsPrice()" title="Show only the ones with no asking price" ' +
      'style="margin-left:0.5rem;border:1px solid ' + (state._fsNeedsPrice ? 'var(--accent)' : 'var(--border)') + ';' +
      'background:' + (state._fsNeedsPrice ? 'color-mix(in srgb, var(--accent) 16%, transparent)' : 'transparent') + ';' +
      'color:' + (state._fsNeedsPrice ? 'var(--t-accent)' : 'var(--text-mid)') + ';border-radius:999px;' +
      'padding:0.15rem 0.6rem;font-size:0.75rem;font-family:var(--font-body);font-weight:600;cursor:pointer">' +
      _noPrice.toLocaleString() + ' need a price</button>' +
      ' <button type="button" onclick="rrFsPriceFill()" ' +
      'style="margin-left:0.3rem;border:none;background:var(--accent);color:var(--on-accent);border-radius:999px;' +
      'padding:0.15rem 0.6rem;font-size:0.75rem;font-family:var(--font-body);font-weight:700;cursor:pointer">Fill them in</button>'
    ) : '');
  }

  // Sort by header selection
  if (state._fsSort && state._fsSort.col) {
    var _fc = state._fsSort.col, _fd = (state._fsSort.dir==='desc')?-1:1;
    var _fnum = (_fc==='num'||_fc==='cond'||_fc==='price'||_fc==='worth'||_fc==='paid');
    fsEntries.sort(function(a,b){
      var va=_fsSortVal(a,_fc), vb=_fsSortVal(b,_fc), r;
      if (_fnum) r=va-vb; else r=String(va).localeCompare(String(vb),undefined,{numeric:true});
      if (r===0) r=(a.itemNum||'').localeCompare(b.itemNum||'',undefined,{numeric:true});
      return r*_fd;
    });
  }
  // Group engine + tender into one row (catalog pairing); stats above stay pre-merge.
  (function _fsGroupPairs(){
    var byNum={}; fsEntries.forEach(function(e){ if(!byNum[e.itemNum]) byNum[e.itemNum]=e; });
    var absorbed={};
    fsEntries.forEach(function(e){
      if (absorbed[e.itemNum]) return;
      if (typeof isLocomotive==='function' && isLocomotive(e.itemNum)) {
        var t=(typeof getMatchingTenders==='function')?(getMatchingTenders(e.itemNum)||[]):[];
        for (var i=0;i<t.length;i++){ var tn=t[i];
          if (tn&&tn!==e.itemNum&&byNum[tn]&&!absorbed[tn]){ e._mergedTender=tn; absorbed[tn]=true; break; } }
      }
    });
    if (Object.keys(absorbed).length) fsEntries=fsEntries.filter(function(e){ return !absorbed[e.itemNum]; });
  })();
  if (typeof _renderFsHeader==='function') _renderFsHeader();
  // v0.9.1871 — the tour's sample rows (config.js rrSampleRows): only on an empty
  // list, only from here on — the stats above and the menu badge below are the
  // collector's own — drawn by the row code below, tagged and inert.
  const _fsOwnN = fsEntries.length;
  if (!Object.keys(state.forSaleData || {}).length && typeof rrSampleRows === 'function') { const _fsSmp = rrSampleRows('forsale', 0); if (_fsSmp.length) fsEntries = _fsSmp; }
  const isMobileFs = rrListAsCards('forsale');   // 2026-11-08 (R7): THE list layout decides — phone, tablet, or a window too narrow for the table
  const fsCardsEl = document.getElementById('forsale-cards');
  const fsTableWrap = document.getElementById('forsale-table-wrap');
  const tbody = document.getElementById('forsale-tbody');

  if (isMobileFs) {
    if (fsCardsEl) fsCardsEl.style.display = 'flex';
    if (fsTableWrap) fsTableWrap.style.display = 'none';
    var _fsThumbJobs = [];   // v0.9.1022: card thumbnails, filled during render
    // R7: a COMPUTER window too narrow for the collector's chosen columns gets cards — and
    // a way back to the columns (the editor lives on the table's headings; it keeps the table).
    const _fsNarrowNote = rrListOnComputer()
      ? '<div class="rr-lc-narrow">' + rrEsc(RR_LIST_LAYOUT.narrowNote) + ' <button type="button" onclick="rrTableEdit(\'forsale\', true)">' + rrEsc(RR_LIST_LAYOUT.editCols) + '</button></div>' : '';
    if (fsCardsEl) fsCardsEl.innerHTML = _fsNarrowNote + (fsEntries.length ? fsEntries.map(fs => {
      const _fsx = _fsEff(fs); const master = fs._master || findMaster(_fsx.itemNum, _fsx.variation, _fsx) || {};   // v0.9.1821: the sale record names its catalog; v0.9.1871: a tour sample carries its row
      const collPd = (fs.inventoryId && state.personalData[fs.inventoryId]) || {};
      const estWorth = fs.estWorth || collPd.userEstWorth || '';
      // v0.9.921 (chunk 2): for-sale entries carry inventoryId (per-copy stable).
      const _fsShareKey = fs.inventoryId || (fs.itemNum + '|' + (fs.variation||'') + '|' + (fs.row||0));
      const _fsInShare = typeof isShareMode === 'function' && isShareMode('forsale');
      const _fsSelected = _fsInShare && window._shareItems && window._shareItems[_fsShareKey];
      const _fsMasterIdx = (typeof _itemMasterIdx === 'function') ? _itemMasterIdx(fs.itemNum, fs.variation) : -1;
      if (_fsInShare) { if (!window._shareDataMap) window._shareDataMap = {}; window._shareDataMap[_fsShareKey] = { itemNum: fs.itemNum, variation: fs.variation||'', fs: fs, master: master }; }
      const _fsOpen = fs.inventoryId
        ? ('window._detailReturn=\'forsale\';_openOwnedByInvId(\'' + fs.inventoryId + '\')')
        : (_fsMasterIdx >= 0 ? ('window._detailReturn=\'forsale\';showItemDetailPage(' + _fsMasterIdx + ', \'' + rrJsArg(typeof rrCopyInvFor === 'function' ? rrCopyInvFor(fs.itemNum, fs.variation) : '') + '\')') : '');   // v0.9.1761: an entry with no id still names its copy when only one matches
      const _fsCardClick = _fsInShare ? ('onclick="toggleShareItem(\'' + _fsShareKey + '\')"') : (_fsOpen ? ('onclick="' + _fsOpen + '"') : '');
      const _fsCardCursor = (_fsInShare || _fsOpen) ? 'pointer' : 'default';
      // v0.9.1022 (Brad, phone For Sale): road name sits BESIDE the item
      // number; the price reads "Asking $x"; a thumbnail sits under the price
      // on the right; buttons are Mark as Sold / Share / Remove.
      const _fsThumbId = 'fs-thumb-' + String(_fsShareKey).replace(/[^A-Za-z0-9_-]/g, '');
      if (collPd && collPd.photoItem) _fsThumbJobs.push({ id: _fsThumbId, pd: collPd });
      return `<div id="share-card-${_fsShareKey}"${rrSampleAttrs(fs)} style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:0.85rem 1rem;cursor:${_fsCardCursor}${_fsSelected ? ';outline:2px solid #2ecc71' : ''}" ${_fsCardClick}>
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.6rem">
          <div style="display:flex;align-items:flex-start;gap:0.5rem;min-width:0">
            ${_fsInShare ? '<input type="checkbox" id="share-cb-' + _fsShareKey + '" ' + (_fsSelected ? 'checked' : '') + ' onclick="event.stopPropagation();toggleShareItem(\'' + _fsShareKey + '\')" style="width:1.1rem;height:1.1rem;accent-color:#2ecc71;flex-shrink:0;margin-top:0.2rem">' : ''}
            <div style="min-width:0">
              <div style="display:flex;align-items:baseline;gap:0.5rem;flex-wrap:wrap">
                <span style="font-family:var(--font-head);font-size:1.1rem;color:var(--t-accent)">${_fsItemNumHTML(fs)}</span>${rrSampleTag(fs)}
                ${master.roadName ? `<span style="font-size:0.9rem;color:var(--text)">${rrEsc(rrOwnShown(master, fs).roadName)}</span>` : ''}
              </div>
              <div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.15rem">${[master.itemType, fs.condition ? 'Cond: '+fs.condition : '', fs.dateListed ? 'Listed: '+_formatDate(fs.dateListed) : ''].filter(Boolean).join(' · ')}</div>
              ${estWorth ? `<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.1rem">Est. Worth: $${parseFloat(estWorth).toLocaleString()}</div>` : ''}
              ${fs.notes ? `<div style="font-size:0.72rem;color:var(--text-mid);margin-top:0.15rem;font-style:italic">${rrEsc(fs.notes.length > 60 ? fs.notes.substring(0,57)+'…' : fs.notes)}</div>` : ''}
            </div>
          </div>
          <div style="text-align:right;flex-shrink:0;display:flex;flex-direction:column;align-items:flex-end;gap:0.4rem">
            ${fs.askingPrice ? `<div style="font-family:var(--font-mono);color:var(--t-orange);font-size:1.1rem;font-weight:600;white-space:nowrap"><span style="font-family:var(--font-body);font-size:0.72rem;color:var(--text-dim);font-weight:400">Asking </span>$${parseFloat(fs.askingPrice).toLocaleString()}</div>` : '<div style="color:var(--text-dim);font-size:0.8rem">No price</div>'}
            ${(collPd && collPd.photoItem) ? `<div id="${_fsThumbId}" style="width:74px;height:56px;border-radius:8px;overflow:hidden;background:var(--surface2);flex-shrink:0"></div>` : ''}
          </div>
        </div>
        ${!_fsInShare ? _fsActions(fs, _fsShareKey, master, false) : ''}
      </div>`;
    }).join('') : '<div style="text-align:center;padding:3rem 1rem;color:var(--text-dim)"><div style="font-size:2.5rem;margin-bottom:0.5rem">🏷️</div><p>No items listed for sale</p></div>');
    // v0.9.1022: fill the card thumbnails. _thumbFor caches the first photo's
    // file id per item on-device, so Drive is asked once per item ever.
    if (_fsThumbJobs.length && typeof _thumbFor === 'function') {
      _fsThumbJobs.slice(0, 40).forEach(function (job) {
        Promise.resolve(_thumbFor(job.pd)).then(function (fid) {
          var host = document.getElementById(job.id);
          if (!host || !fid) return;
          var img = document.createElement('img');
          img.style.cssText = 'width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 0.3s';
          img.onload = function () { img.style.opacity = 1; };
          host.innerHTML = '';
          host.appendChild(img);
          if (typeof loadDriveThumb === 'function') loadDriveThumb(fid, img, host, null, 'lo');
        }).catch(function () {});
      });
    }
  } else {
    if (fsCardsEl) fsCardsEl.style.display = 'none';
    if (fsTableWrap) fsTableWrap.style.display = '';
    // v0.9.1177: photo cells are filled after the rows are in the DOM. Collected
    // here so the fill pass never re-derives which row wanted which folder.
    const _fsThumbJobs = [];
    if (tbody) tbody.innerHTML = fsEntries.length ? fsEntries.map((fs, _fsI) => {
      const _fsx = _fsEff(fs); const master = fs._master || findMaster(_fsx.itemNum, _fsx.variation, _fsx) || {};   // v0.9.1821: the sale record names its catalog; v0.9.1871: a tour sample carries its row
      const collPd = (fs.inventoryId && state.personalData[fs.inventoryId]) || {};
      const estWorth = fs.estWorth || collPd.userEstWorth || '';
      // v0.9.921 (chunk 2): inventoryId when present, composite fallback.
      const _fsDShareKey = fs.inventoryId || (fs.itemNum + '|' + (fs.variation||'') + '|' + (fs.row||0));
      const _fsDInShare = typeof isShareMode === 'function' && isShareMode('forsale');
      const _fsDSelected = _fsDInShare && window._shareItems && window._shareItems[_fsDShareKey];
      if (_fsDInShare) { if (!window._shareDataMap) window._shareDataMap = {}; window._shareDataMap[_fsDShareKey] = { itemNum: fs.itemNum, variation: fs.variation||'', fs: fs, master: master }; }
      const _fsDMasterIdx = _itemMasterIdx(fs.itemNum, fs.variation);
      const _fsDOpen = fs.inventoryId
        ? `window._detailReturn='forsale';_openOwnedByInvId('${fs.inventoryId}')`
        : (_fsDMasterIdx >= 0 ? `window._detailReturn='forsale';showItemDetailPage(${_fsDMasterIdx}, '${rrJsArg(typeof rrCopyInvFor === 'function' ? rrCopyInvFor(fs.itemNum, fs.variation) : '')}')` : '');   // v0.9.1761
      const _fsDClickAttr = _fsDInShare
        ? `onclick="toggleShareItem('${_fsDShareKey}')"`
        : (_fsDOpen ? `onclick="${_fsDOpen}"` : '');
      // v0.9.1864: every cell is built into a MAP and emitted in the user's
      // chosen order (rrTableVisible), exactly as My Collection does — the
      // header and the rows read the same list, so they cannot disagree.
      const _c = {};
      _c.mfr = (typeof _mfrBadge==='function' ? _mfrBadge({ manufacturer: fs.manufacturer || collPd.manufacturer || '' }) : '<td>—</td>').replace('<td', '<td data-col="mfr"');
      _c.num = `<td data-col="num"><span class="item-num">${_fsDInShare ? '<input type="checkbox" id="share-cb-' + _fsDShareKey + '" ' + (_fsDSelected ? 'checked' : '') + ' onclick="event.stopPropagation();toggleShareItem(\'' + _fsDShareKey + '\')" style="width:1rem;height:1rem;accent-color:#2ecc71;margin-right:5px;vertical-align:middle">' : ''}${_fsItemNumHTML(fs)}</span>${rrSampleTag(fs)}</td>`;
      _c.type = `<td data-col="type"><span class="tag">${master.itemType || collPd.itemType || '—'}</span></td>`;
      _c.road = `<td data-col="road">${rrEsc(rrOwnShown(master, fs).roadName || collPd.roadName || '—')}</td>`;
      _c.photo = (function(){
          const _hostId = 'fs-thumb-' + _fsI;
          if (!rrIsSample(fs)) _fsThumbJobs.push({ host: _hostId, link: collPd.photoItem || '', num: _fsx.itemNum || '' });   // v0.9.1871: a sample never looks for a photo folder by its number
          return (typeof rrThumbCellHTML === 'function' ? rrThumbCellHTML(_hostId) : '<td></td>').replace('<td', '<td data-col="photo"');
        })();
      _c.desc = `<td data-col="desc">${(function(){
          // v0.9.1509: manual/imported items have no catalog description —
          // fall back to the owner's own words instead of a dash.
          var d = rrOwnShown(master, fs).description || collPd.yourDescription || collPd.description || fs.notes || '—';
          return rrEsc(d.length > 110 ? d.substring(0, 108) + '…' : d); })()}</td>`;
      _c.cond = `<td data-col="cond">${fs.condition || '—'}</td>`;
      _c.price = `<td data-col="price" class="market-val" style="color:var(--t-orange)">${fs.askingPrice ? _currencySymbol() + parseFloat(fs.askingPrice).toLocaleString() : '—'}</td>`;
      _c.worth = `<td data-col="worth" class="text-dim">${estWorth ? _currencySymbol() + parseFloat(estWorth).toLocaleString() : '—'}</td>`;
      _c.listed = `<td data-col="listed" class="text-dim">${_formatDate(fs.dateListed) || '—'}</td>`;
      _FS_EXTRA_COLS.forEach(function (xc) { _c[xc.col] = rrRowExtraCellHtml(xc, collPd); });   // the linked row's own values
      return `<tr id="share-card-${_fsDShareKey}"${rrSampleAttrs(fs)} ${_fsDClickAttr} style="cursor:${_fsDInShare || _fsDOpen ? 'pointer' : 'default'}${_fsDSelected ? ';outline:2px solid #2ecc71;background:rgba(46,204,113,0.06)' : ''}">
        ${rrTableVisible('forsale').map(function (id) { return _c[id] || '<td data-col="' + id + '"><span style="color:var(--text-dim)">—</span></td>'; }).join('')}
        <td data-col="actions">${!_fsDInShare ? _fsActions(fs, _fsDShareKey, master, true) : ''}</td>
      </tr>`;
    // v0.9.1177: the empty row must span whatever the chosen columns are, plus Actions.
    // A typed number here is how a new column leaves a ragged empty state behind.
    }).join('') : '<tr><td colspan="' + rrTableColSpan('forsale') + '"><div class="empty-state"><div class="empty-icon">🏷️</div><p>No items listed for sale</p></div></td></tr>';
    if (tbody && _fsThumbJobs.length && typeof rrThumbFill === 'function') {
      _fsThumbJobs.forEach(function (j) { rrThumbFill(j.host, j.link, j.num); });
    }
    // R7: the full table does not fit this window → drawn again as cards
    if (fsTableWrap && !rrListTableFits('forsale', fsTableWrap.querySelector('table'))) { buildForSalePage(); return; }
  }

  const navBadge = document.getElementById('nav-forsale');
  if (navBadge) navBadge.textContent = _fsOwnN;   // v0.9.1871: the collector's own entries — never a sample
  // v0.9.1691: the Parts Bin's for-sale parts, as their own section (maintenance.js)
  if (typeof window._maintRenderFsParts === 'function') window._maintRenderFsParts();
}

// Phase 3: signature is now (fsKey, askingPrice). fsKey is the entry's
// inventoryId (or 'legacy-row-N' fallback) — the same key used to store the
// entry in state.forSaleData. itemNum / variation are derived from the entry.

// ── Convert linked Upgrade entry to Want when its owned copy is sold ──
// When a user sells the copy that an Upgrade entry is targeting (linked by
// inventoryId), the upgrade should become a Want — user no longer owns it
// but still wants one in the desired condition. Updates the sheet row in
// place (changes List Type, clears Target Condition + Upgrading Inventory ID)
// and shuffles state.upgradeData -> state.wantData.
async function _convertUpgradeToWantOnSell(soldInventoryId) {
  if (!soldInventoryId) return;
  // Find any upgrade entry that pointed at this inventoryId
  var ugEntry = null;
  var ugKey = null;
  Object.keys(state.upgradeData || {}).forEach(function(k) {
    var e = state.upgradeData[k];
    if (e && String(e.inventoryId) === String(soldInventoryId)) {
      ugEntry = e; ugKey = k;
    }
  });
  if (!ugEntry || !ugEntry.row) return;
  // Build a Want-flavored 9-col row at the same row. List Type='Want', clear
  // Target Condition + Upgrading Inventory ID. Keep priority, target price
  // (becomes the want's expected price), notes, manufacturer.
  // Cols: A=Item, B=Var, C=List Type, D=Priority, E=Target Price,
  //       F=Target Condition, G=Upgrading Inventory ID, H=Notes, I=Manufacturer
  // Brad's preference: keep Target Condition when an Upgrade becomes a Want.
  // Only clear the Upgrading Inventory ID (since the user no longer owns the copy).
  var wuRow = [
    ugEntry.itemNum || '',
    ugEntry.variation || '',
    'Want',
    ugEntry.priority || 'Medium',
    ugEntry.maxPrice || '',  // expected price for Want
    ugEntry.targetCondition || '',  // PRESERVED — target condition stays
    '',                       // upgrading inventory id cleared
    ugEntry.notes || '',
    rrMakerOf({ copy: ugEntry }),   // 2026-11-03: the entry's own maker (its catalog row, else what it carries) — never a default
  ];
  // v0.9.1292 (audit R3-3): this was the worst of the family and the last one
  // found, because the rebuilt census had to see into a helper to find it.
  //
  // Every other bug in this batch FAILS TO DELETE something — annoying, self-
  // healing on the next load. This one OVERWRITES. It wrote nine columns at a
  // remembered row number without checking that row was still this upgrade
  // entry. Add or remove a wishlist item on another device and every row below
  // it shifts; sell something here and this lands on top of a DIFFERENT
  // want/upgrade entry, which is then gone with nothing to recover it from —
  // and then says "Upgrade entry moved to Want list", so there is not even a
  // reason to go and look.
  //
  // The Want-Upgrade List carries 'Upgrading Inventory ID' in column G, and
  // that is the value we matched on to find this entry in the first place, so
  // the guard costs nothing to supply: it identifies the one copy, not the
  // model. rrVerifiedRowUpdate refuses and warns if the row moved.
  try {
    // wantline (2026-12-29): the Want keeps the sold copy's catalog line (Era
    // column) — once the copy is gone, nothing else he owns may load that line
    var _ugCopy = (typeof _rrPdByInv === 'function') ? _rrPdByInv(soldInventoryId) : null;
    var _ugEra = '';
    try {
      if (_ugCopy && typeof rrWantEraOf === 'function') {
        _ugEra = rrWantEraOf(_ugCopy)
          || rrWantEraOf((typeof findMaster === 'function') ? findMaster(ugEntry.itemNum || '', ugEntry.variation || '', _ugCopy) : null);
      }
    } catch (eUE) { _ugEra = ''; }
    var _ugExp = { num: ugEntry.itemNum, invId: soldInventoryId };
    if (!(await rrVerifiedRowUpdate(state.personalSheetId, 'Want-Upgrade List',
          ugEntry.row, rrWuRowRange(ugEntry.row),
          [wuRow], _ugExp,
          'upgrade list'))) {
      // Refused: the row is somebody else's now, nothing was written, and the
      // user has already been told. Leave state alone — the entry stays an
      // Upgrade here because it is still an Upgrade in the sheet, and the next
      // load will bring the truth back either way.
      return;
    }
    // Update state: remove from upgradeData, add to wantData
    delete state.upgradeData[ugKey];
    if (!state.wantData) state.wantData = {};
    var wantKey = (ugEntry.itemNum || '') + '|' + (ugEntry.variation || '');
    state.wantData[wantKey] = {
      row: _ugExp.foundRow || ugEntry.row,   // review R2: where the guarded write found it
      itemNum: ugEntry.itemNum || '',
      variation: ugEntry.variation || '',
      priority: ugEntry.priority || 'Medium',
      expectedPrice: ugEntry.maxPrice || '',
      targetCondition: ugEntry.targetCondition || '',  // PRESERVED
      notes: ugEntry.notes || '',
      manufacturer: rrMakerOf({ copy: ugEntry }),
      listType: 'Want',
      era: '',
    };
    if (_ugEra && typeof rrWuSaveEra === 'function') {   // wantline
      await rrWuSaveEra(_ugExp.foundRow || ugEntry.row, _ugEra, ugEntry.itemNum || '', '');
      var _ugNow = (state.wantData || {})[wantKey];   // review #6: the list may have been reloaded meanwhile
      if (_ugNow) _ugNow.era = _ugEra;   // in memory either way (review R2): a queued write still goes up
    }
    if (typeof showToast === 'function') {
      showToast('Upgrade entry moved to Want list', 2500);
    }
    if (typeof _cachePersonalData === 'function') _cachePersonalData();
  } catch (e) {
    // v0.9.1292: this used to go to the console and nowhere else, so a failed
    // conversion was completely silent — the item was sold, the wishlist entry
    // still said "Upgrading" the copy you no longer own, and nothing on screen
    // had suggested anything went wrong.
    //
    // The sale landed. That is the headline and it stays the headline; this is
    // named as leftover work, not dressed up as a failure of the sale.
    console.warn('[Upgrade->Want convert] failed:', e && e.message);
    if (typeof showToast === 'function') {
      showToast('Sold. Your upgrade entry for ' + (ugEntry.itemNum || 'this item') +
                ' is still on the Want-Upgrade list — open it and switch it to Want.',
                6000, true);
    }
  }
}
if (typeof window !== 'undefined') window._convertUpgradeToWantOnSell = _convertUpgradeToWantOnSell;

// ══ v0.9.1944 — SALE DETAILS, AND TAKING A SALE BACK ═══════════════════════
// [stated] Brad, 2026-10-14, on the Record sale box: "we track sold price, but
// we need to be able to track sold to: ex Bob, sold at: ex York Trainshow, sold
// date:, and notes ex combined with the 6464-150" — and on the sold item's
// page: "we also need a returned button that puts it back into the sale list".
//
// ONE set of fields for every way a sale is recorded — the For Sale list's
// Mark sold, the sell wizard's last screen, the Parts Bin, and the two older
// pop-ups for pieces that are not catalog items — so "Sold to" cannot be on
// one of them and missing from the next. Words: RR_SALE_TEXT (config.js).
//   rrSaleFieldsHTML(pfx, values, show)  the fields, as HTML
//   rrSaleFieldsWire(root, pfx, onTo)    "Add someone new…" opens the contact form
//   rrSaleFieldsRead(root, pfx)          -> { price, soldTo, soldAt, dateSold, notes }
//   rrSaleDetailsDialog(opts)            the whole Record sale box -> values | null
//
// Sold To is saved as a Contact ID, like Bought From. Sold At is typed; the
// places used before are offered, and a running Show Mode session fills it in.
function _rrSaleT() { return (typeof RR_SALE_TEXT !== 'undefined' && RR_SALE_TEXT) || {}; }
function _rrSaleE(v) {
  return (typeof rrEsc === 'function') ? rrEsc(v)
    : String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function _rrSaleToday() { return rrToday(); }   // v0.9.2044: the one today (config.js)

// The running Show Mode session's name (show-mode.js keeps it), or ''.
function rrSaleShowName() {
  try {
    var s = JSON.parse(localStorage.getItem('lv_show_session') || 'null');
    return (s && s.name) ? String(s.name).trim() : '';
  } catch (e) { return ''; }
}
// The places offered under Sold At, in order:
//   1. the running Show Mode session, when there is one
//   2. places this collector has sold at — the most-used first, then the most
//      recent (read from the Sold sheet, so his phone and PC agree)
//   3. the starting places (RR_SALE_TEXT.soldAtStart) not already listed
// Each place once, whatever its capitals ("ebay" and "eBay" are one place,
// spelled the way he used it most).
function rrSaleSoldAtPlaces() {
  var T = _rrSaleT();
  var tally = {};   // lower-case -> { name, n, last, spell: {spelling: n} }
  Object.values((typeof state !== 'undefined' && state && state.soldData) || {}).forEach(function (x) {
    var p = String((x && x.soldAt) || '').trim();
    if (!p) return;
    var k = p.toLowerCase();
    var t = tally[k] = tally[k] || { n: 0, last: '', spell: {} };
    t.n++; t.spell[p] = (t.spell[p] || 0) + 1;
    var d = String(x.dateSold || '');
    if (d > t.last) t.last = d;
  });
  var used = Object.keys(tally).map(function (k) {
    var t = tally[k];
    var name = Object.keys(t.spell).sort(function (a, b) { return t.spell[b] - t.spell[a]; })[0];
    return { name: name, n: t.n, last: t.last };
  }).sort(function (a, b) { return (b.n - a.n) || b.last.localeCompare(a.last) || a.name.localeCompare(b.name); });
  var seen = {}, out = [];
  var add = function (p) {
    p = String(p == null ? '' : p).trim();
    if (!p || seen[p.toLowerCase()]) return;
    seen[p.toLowerCase()] = 1; out.push(p);
  };
  add(rrSaleShowName());
  used.forEach(function (u) { add(u.name); });
  (T.soldAtStart || []).forEach(add);
  return out.slice(0, 60);
}
// Sold To in words. A Contact ID becomes the person; anything typed into the
// cell by hand is shown as it was typed.
function rrSoldToLabel(v) {
  v = String(v == null ? '' : v).trim();
  if (!v) return '';
  var known = ((typeof state !== 'undefined' && state && state.contactsData) || []).some(function (c) { return c && c.id === v; });
  if (known || /^C-\d+$/.test(v)) return (typeof window._ctLabel === 'function') ? window._ctLabel(v) : v;
  return v;
}

function _rrSaleToEntries(selectedId) {
  var T = _rrSaleT();
  var list = (typeof window._pvSellerEntries === 'function') ? window._pvSellerEntries(selectedId || '') : [{ v: '', label: '' }];
  return list.map(function (e) { return { v: e.v, label: e.v === '' ? (T.soldToNone || '') : e.label }; });
}

function _rrSaleChip(on) {
  return 'padding:0.4rem 0.75rem;border-radius:999px;font-family:var(--font-body);font-size:0.88rem;cursor:pointer;'
    + (on ? 'border:1.5px solid var(--accent);background:var(--accent);color:var(--on-accent);font-weight:700'
          : 'border:1.5px solid var(--border);background:var(--surface2);color:var(--text)');
}
function rrSaleFieldsHTML(pfx, v, show) {
  v = v || {}; show = show || {};
  var T = _rrSaleT(), E = _rrSaleE;
  var lab = function (t, forId) {
    return '<label for="' + forId + '" style="display:block;font-size:0.72rem;color:var(--text-dim);margin-bottom:0.2rem;text-transform:uppercase;letter-spacing:0.06em;font-weight:600">' + E(t) + '</label>';
  };
  var box = 'width:100%;box-sizing:border-box;padding:0.6rem 0.7rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:1rem';
  var h = '';
  if (show.price) {
    h += '<div style="margin-bottom:0.75rem">' + lab(T.price, pfx + '-price')
      + '<div style="display:flex;align-items:center;gap:0.4rem">'
      + (show.prefix ? '<span style="font-size:1rem;color:var(--text-dim)">' + E(show.prefix) + '</span>' : '')
      + '<input id="' + pfx + '-price" type="number" inputmode="decimal" step="any" min="0" value="' + E(v.price || '') + '" style="' + box + ';flex:1;font-family:var(--font-mono)">'
      + '</div>'
      + (show.priceHint ? '<div style="font-size:0.78rem;color:var(--text-dim);margin-top:0.25rem">' + E(T.priceHint) + '</div>' : '')
      + '</div>';
  }
  var to = String(v.soldTo || '');
  var _places = rrSaleSoldAtPlaces();
  h += '<div style="margin-bottom:0.75rem">' + lab(T.soldTo, pfx + '-to')
    + '<select id="' + pfx + '-to" style="' + box + '">'
    + _rrSaleToEntries(to).map(function (e) {
        return '<option value="' + E(e.v) + '"' + (e.v === to ? ' selected' : '') + '>' + E(e.label) + '</option>';
      }).join('')
    + '</select></div>';
  h += '<div style="margin-bottom:0.75rem">' + lab(T.soldAt, pfx + '-at')
    + '<input id="' + pfx + '-at" list="' + pfx + '-at-list" type="text" autocomplete="off" value="' + E(v.soldAt || '') + '" placeholder="' + E(T.soldAtPh) + '" style="' + box + '">'
    + '<datalist id="' + pfx + '-at-list">'
    + _places.map(function (p) { return '<option value="' + E(p) + '"></option>'; }).join('')
    + '</datalist>'
    // One tap fills it in — older collectors may never notice the type-ahead.
    + '<div data-sale-places style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-top:0.45rem">'
    + _places.slice(0, T.soldAtButtons || 8).map(function (p) {
        var on = String(v.soldAt || '').trim().toLowerCase() === p.toLowerCase();
        return '<button type="button" data-sale-place="' + E(p) + '" aria-pressed="' + on + '" style="' + _rrSaleChip(on) + '">' + E(p) + '</button>';
      }).join('')
    + '</div></div>';
  if (show.date) {
    h += '<div style="margin-bottom:0.75rem">' + lab(T.date, pfx + '-date')
      + '<input id="' + pfx + '-date" type="date" value="' + E(v.dateSold || _rrSaleToday()) + '" style="' + box + '">'
      + '</div>';
  }
  if (show.notes) {
    h += '<div style="margin-bottom:0.75rem">' + lab(T.notes, pfx + '-notes')
      + '<textarea id="' + pfx + '-notes" rows="2" placeholder="' + E(T.notesPh) + '" style="' + box + ';resize:vertical;min-height:60px;font-size:0.92rem">' + E(v.notes || '') + '</textarea>'
      + '</div>';
  }
  return h;
}

function rrSaleFieldsWire(root, pfx, onTo) {
  // The place buttons: a tap fills Sold At (and tells anyone listening, like
  // the wizard, through the box's own input event); typing lights the match.
  var at = root && root.querySelector('#' + pfx + '-at');
  var chips = root ? Array.prototype.slice.call(root.querySelectorAll('[data-sale-place]')) : [];
  var light = function () {
    var cur = at ? String(at.value || '').trim().toLowerCase() : '';
    chips.forEach(function (b) {
      var on = cur && String(b.getAttribute('data-sale-place')).toLowerCase() === cur;
      b.style.cssText = _rrSaleChip(on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  };
  chips.forEach(function (b) {
    b.addEventListener('click', function () {
      if (!at) return;
      at.value = b.getAttribute('data-sale-place');
      try { at.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
      light();
    });
  });
  if (at) at.addEventListener('input', light);
  var sel = root && root.querySelector('#' + pfx + '-to');
  if (!sel) return;
  var last = sel.value;
  var refill = function (id) {
    sel.innerHTML = '';
    _rrSaleToEntries(id).forEach(function (e) {
      var o = document.createElement('option');
      o.value = e.v; o.textContent = e.label;
      sel.appendChild(o);
    });
    sel.value = id || '';
    last = sel.value;
    if (onTo) onTo(sel.value);
  };
  sel.addEventListener('change', function () {
    var NEW = (typeof PV_SELLER_NEW !== 'undefined') ? PV_SELLER_NEW : '__rr_new_contact__';
    if (sel.value !== NEW) { last = sel.value; if (onTo) onTo(sel.value); return; }
    // Put the box straight back, so walking away from the new contact leaves
    // it reading what it read before.
    sel.value = last;
    if (typeof window._ctOpenEdit !== 'function') {
      if (typeof showToast === 'function') showToast(_rrSaleT().contactsLoading || '', 3000, true);
      return;
    }
    window._ctAfterSave = function (id) { if (document.body.contains(sel)) refill(id); };
    window._ctOpenEdit();
    // The contact form opens ON TOP of the sale box — nothing typed is lost.
    var m = document.getElementById('ct-modal');
    if (m) m.style.zIndex = '100070';
  });
  // Contacts not read yet this session: read them, then fill the list.
  if (!((typeof state !== 'undefined' && state && state.contactsData) || []).length && typeof window._ctLoadContacts === 'function') {
    Promise.resolve(window._ctLoadContacts()).then(function () {
      if (document.body.contains(sel) && (state.contactsData || []).length) refill(sel.value);
    }).catch(function () {});
  }
}

function rrSaleFieldsRead(root, pfx) {
  var g = function (k) { return root ? root.querySelector('#' + pfx + '-' + k) : null; };
  var val = function (el) { return el ? String(el.value == null ? '' : el.value).trim() : ''; };
  var to = val(g('to'));
  if (to === ((typeof PV_SELLER_NEW !== 'undefined') ? PV_SELLER_NEW : '__rr_new_contact__')) to = '';
  return { price: val(g('price')), soldTo: to, soldAt: val(g('at')), dateSold: val(g('date')), notes: val(g('notes')) };
}

// The Record sale box. opts: { subtitle, price, priceHint, notes, soldAt, title, ok }
//   -> { price, soldTo, soldAt, dateSold, notes }   or null (Cancel / Back)
function rrSaleDetailsDialog(opts) {
  opts = opts || {};
  var T = _rrSaleT(), E = _rrSaleE;
  return new Promise(function (resolve) {
    var old = document.getElementById('rr-sale-dlg');
    if (old) { try { old.remove(); } catch (e) {} }
    var ov = document.createElement('div');
    ov.id = 'rr-sale-dlg';
    ov.setAttribute('role', 'dialog');
    ov.style.cssText = 'position:fixed;inset:0;z-index:100060;background:var(--scrim);display:flex;align-items:flex-start;justify-content:center;padding:1rem;overflow-y:auto';
    var cur = (typeof _currencySymbol === 'function') ? _currencySymbol() : '$';
    ov.innerHTML = '<div style="background:var(--surface);color:var(--text);border:1.5px solid var(--border);border-radius:14px;max-width:440px;width:100%;padding:1.2rem 1.2rem 1rem;margin:auto;font-family:var(--font-body)">'
      + '<div style="font-family:var(--font-head);font-size:1.2rem;margin-bottom:0.2rem">' + E(opts.title || T.title) + '</div>'
      + (opts.subtitle ? '<div style="font-size:0.92rem;color:var(--text-mid);margin-bottom:0.9rem">' + E(opts.subtitle) + '</div>' : '<div style="height:0.5rem"></div>')
      + rrSaleFieldsHTML('rr-sale',
          { price: opts.price, soldAt: (opts.soldAt != null ? opts.soldAt : rrSaleShowName()), notes: opts.notes, dateSold: opts.dateSold },
          { price: true, prefix: cur, priceHint: !!opts.priceHint, date: true, notes: true })
      + '<div style="display:flex;gap:0.6rem;margin-top:0.4rem">'
      +   '<button type="button" data-close="1" data-sale="cancel" style="flex:1;padding:0.7rem;border-radius:9px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:1rem;cursor:pointer">' + E(T.cancel || 'Cancel') + '</button>'
      +   '<button type="button" data-sale="ok" style="flex:2;padding:0.7rem;border-radius:9px;border:none;background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-size:1rem;font-weight:700;cursor:pointer">' + E(opts.ok || T.ok) + '</button>'
      + '</div></div>';
    document.body.appendChild(ov);
    var finished = false;
    var done = function (val) {
      if (finished) return;
      finished = true;
      try { ov.remove(); } catch (e) {}
      resolve(val);
    };
    ov.querySelector('[data-sale="cancel"]').onclick = function () { done(null); };
    ov.querySelector('[data-sale="ok"]').onclick = function () { done(rrSaleFieldsRead(ov, 'rr-sale')); };
    rrSaleFieldsWire(ov, 'rr-sale');
    if (typeof window.rrDismissGuard === 'function') window.rrDismissGuard(ov, function () { done(null); });   // Back = Cancel; a stray tap outside does nothing
    setTimeout(function () { var p = ov.querySelector('#rr-sale-price'); if (p) { try { p.focus(); p.select(); } catch (e) {} } }, 40);
  });
}

// The tag a sale writes on every row it takes off the sheet, in Deleted Rows'
// "What happened" column. Returned looks for it to put exactly those rows back.
// Named by the copy's Inventory ID (its item number when it has none) and the
// date sold, so a copy sold, returned and sold again gets a new set.
function rrSaleTag(idOrNum, dateSold) {
  return 'sold [sale ' + String(idOrNum == null ? '' : idOrNum).trim() + ' ' + String(dateSold || '').trim() + ']';
}

if (typeof window !== 'undefined') {
  window.rrSaleShowName = rrSaleShowName;
  window.rrSaleSoldAtPlaces = rrSaleSoldAtPlaces;
  window.rrSoldToLabel = rrSoldToLabel;
  window.rrSaleFieldsHTML = rrSaleFieldsHTML;
  window.rrSaleFieldsWire = rrSaleFieldsWire;
  window.rrSaleFieldsRead = rrSaleFieldsRead;
  window.rrSaleDetailsDialog = rrSaleDetailsDialog;
  window.rrSaleTag = rrSaleTag;
}

// A sale's date as YYYY-MM-DD, however it arrived: Sheets' day number (the
// sheet is read UNFORMATTED, so a date comes back as 46309), an ISO string, or
// an ISO date-time. '' when there is none.
function _rrSaleISODate(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  if (/^\d{4,6}(\.\d+)?$/.test(s)) {
    var d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86400000);
    return isNaN(d) ? s : d.toISOString().slice(0, 10);
  }
  var m = /^(\d{4}-\d{2}-\d{2})/.exec(s);
  return m ? m[1] : s;
}

// Where is this sale on the Sold sheet RIGHT NOW? Read fresh, never the row it
// was remembered at — a position is only true for the snapshot it came from.
// Matched on what the sale IS: item number and Inventory ID, then the date
// sold and the sale price to tell repeat sales of one copy apart.
//   -> { row, num, invId }   the one row that is this sale
//      { gone: true }        it is not on the sheet (already off — count it done)
//      { why }               could not read the sheet, or could not tell which
async function rrSaleFindSoldRow(sd) {
  var num = String((sd && sd.itemNum) || '').trim();
  var invId = String((sd && sd.inventoryId) || '').trim();
  var date = _rrSaleISODate(sd && sd.dateSold);
  var price = parseFloat(sd && sd.salePrice);
  var got;
  try { got = await sheetsGet(state.personalSheetId, 'Sold!A3:' + soldEndCol()); }
  catch (e) { return { why: 'the Sold sheet could not be read' }; }
  if (!got || got.error) return { why: 'the Sold sheet could not be read' };
  var H = SOLD_HEADERS, iId = H.indexOf('Inventory ID'), iDate = H.indexOf('Date Sold'), iPrice = H.indexOf('Sale Price');
  var cell = function (r, i) { return String(r[i] == null ? '' : r[i]).trim(); };
  var hits = [];
  ((got && got.values) || []).forEach(function (r, i) {
    // \x27 is the leading apostrophe that keeps Sheets from reading "800" as a
    // number — written as a code so no quote mark sits inside the pattern
    // (photo-inbox section 238 reads this file and takes one for a string).
    if (!r || cell(r, 0).replace(/^\x27/, '') !== num) return;
    if (cell(r, iId) !== invId) return;
    hits.push({ row: i + 3, date: _rrSaleISODate(r[iDate]), price: parseFloat(r[iPrice]), cells: r });
  });
  if (!hits.length) return { gone: true };
  var exactHits = hits.filter(function (h) {
    return (!date || h.date === date) && (isNaN(price) || h.price === price);
  });
  var atRow = function (list) { return list.filter(function (h) { return h.row === Number(sd && sd.row); }); };
  // Nothing matches on date and price as well: only the row it was remembered
  // at, still holding this copy, is trusted — another sale of the same copy
  // (sold, returned, sold again) must never be taken back in its place.
  var pool = exactHits.length ? exactHits : atRow(hits);
  if (pool.length === 1) return { row: pool[0].row, num: num, invId: invId };
  var same = atRow(pool);
  if (same.length === 1) return { row: same[0].row, num: num, invId: invId };
  if (pool.length > 1) {
    // Two identical sales of the same copy: they are the same record twice, so
    // either one is the one to take back.
    return { row: pool[0].row, num: num, invId: invId };
  }
  return { why: 'the sale on the Sold sheet no longer matches this one' };
}
if (typeof window !== 'undefined') { window.rrSaleFindSoldRow = rrSaleFindSoldRow; window._rrSaleISODate = _rrSaleISODate; }

// v0.9.1947 (Brad: "both screens should quickly change back to the sale or
// sold list and not wait on anything to change"). A listing being sold, or a
// sale being taken back, is hidden from its list the moment the button is
// pressed — and comes back on its own if the sheet refuses. The mark is
// NON-ENUMERABLE on purpose: the device copy of the lists (_cachePersonalData,
// JSON) never saves it, so a mark can never outlive the moment and hide an
// item for good.
function _rrBusyMark(obj, flag, on) {
  if (!obj) return;
  if (on) Object.defineProperty(obj, flag, { value: true, configurable: true, enumerable: false, writable: true });
  else if (Object.prototype.hasOwnProperty.call(obj, flag)) delete obj[flag];
}
// The lists, read FRESH from the sheet in the background and redrawn. Not
// loadPersonalData — that puts the device's saved copy back first (taken before
// the change, so the sale just taken back reappeared) and then waits up to
// five minutes before asking the sheet.
function _rrSaleRefreshLists() {
  if (typeof _loadPersonalFromSheets !== 'function' || !state || !state.personalSheetId) return Promise.resolve(false);
  // kept on window so a caller (or a test) can wait for it to land
  return (window._rrSaleRefreshing = _loadPersonalFromSheets(state.personalSheetId, true).then(function () {
    try { if (typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (e) {}
    try { buildSoldPage(); } catch (e) {}
    try { buildForSalePage(); } catch (e) {}
    try { if (typeof buildDashboard === 'function') buildDashboard(); } catch (e) {}
    return true;
  }).catch(function (e) { console.warn('[sale] background refresh:', e && e.message); return false; }));
}
if (typeof window !== 'undefined') { window._rrBusyMark = _rrBusyMark; window._rrSaleRefreshLists = _rrSaleRefreshLists; }

// ── Returned ────────────────────────────────────────────────────────────────
// Puts the sold copy back in My Collection and back on the For Sale list, then
// takes the sale off Sold Items (a copy of it goes to Deleted Rows, like every
// removal). Order matters and is chosen so a failure part-way loses nothing:
//   1. read Deleted Rows and work out what will come back
//   2. a sale recorded before v0.9.1944 kept no copy of its listing — ask the
//      asking price NOW, before anything is written (Cancel changes nothing)
//   3. put the rows back (rrTrashRestore refuses a second copy of anything)
//   4. only when everything is back, take the sale off Sold
// A sale that was only half put back stays on Sold Items, and pressing Returned
// again finishes the job: rows already back are marked in Deleted Rows and are
// counted as done, never restored twice.
var _rrReturnBusy = false;   // stability rule 4: one Returned at a time
async function rrSaleReturned(key) {
  var T = _rrSaleT();
  var sd = (state.soldData || {})[key];
  if (!sd) { if (typeof showToast === 'function') showToast('Sale record not found', 3000, true); return; }
  if (/^Part from Parts Bin/.test(String(sd.notes || ''))) { if (typeof showToast === 'function') showToast(T.returnedPart || '', 4500, true); return; }
  if (_rrReturnBusy) return;
  // v0.9.2047 (known-problems sweep): the flag is taken BEFORE the question.
  // It used to be set after — two quick taps on Returned opened two questions
  // and, answered one after the other, both went on. Cancel gives it back.
  _rrReturnBusy = true;
  var num = sd.itemNum || '';
  var fill = function (s, extra) { return String(s || '').replace('{num}', num).replace('{what}', extra || ''); };
  if (!(await appConfirm(fill(T.returnedAsk), { ok: T.returnedOk, title: T.returnedTitle }))) { _rrReturnBusy = false; return; }
  try {
    var invId = String(sd.inventoryId || '').trim();
    var id = invId || String(num).trim();
    var FS_TAB = 'For Sale';

    // 1 — what comes back
    var lines = (typeof rrTrashList === 'function') ? await rrTrashList(1000000) : [];
    // A sale read from the sheet carries its date as Sheets' day number
    // (46309); the tag was written with the ISO date — compare like with like.
    var exact = '[sale ' + id + ' ' + _rrSaleISODate(sd.dateSold) + ']';
    var mine = lines.filter(function (l) { return l.why.indexOf(exact) >= 0; });
    // The date in the tag is the date the sale was RECORDED with; if it was
    // changed in the sheet since, fall back to this copy's unrestored tags.
    if (!mine.length && id) mine = lines.filter(function (l) { return !l.restored && l.why.indexOf('[sale ' + id + ' ') >= 0; });
    // invreuse (audit finding 20, 2026-11-27): when the tag finds nothing and a
    // line is looked up by the copy's NUMBER alone (below), the line must also
    // be the same ITEM — an inventory number handed out again after a removal
    // (older sheets have them) must not pull another copy's rows back. Compared
    // through baseItemNum, so a Sold "2343" still meets its archived "2343-P".
    // The tag matches above are left alone on purpose: a grouped sale files the
    // tender / box / B-unit under the SAME tag with THEIR OWN numbers.
    var _numKey = function (s) { s = String(s || '').trim(); try { if (typeof baseItemNum === 'function') s = String(baseItemNum(s) || s); } catch (e) {} return s.toUpperCase(); };
    var sameNum = function (l) { var a = _numKey(l.itemNum), b = _numKey(num); return !a || !b || a === b; };
    var collLines = mine.filter(function (l) { return l.tab !== FS_TAB; });
    var fsLines = mine.filter(function (l) { return l.tab === FS_TAB; });
    // A sale from before v0.9.1944 has no tags. The collection row and the
    // listing may still be in Deleted Rows under this copy's Inventory ID
    // (since v0.9.1762 every delete keeps a copy) — newest first.
    if (!mine.length && invId) {
      var lc = lines.filter(function (l) { return l.tab === PERSONAL_TAB && l.invId === invId && sameNum(l); })[0];
      var lf = lines.filter(function (l) { return l.tab === FS_TAB && l.invId === invId && sameNum(l); })[0];
      if (lc) collLines = [lc];
      if (lf) fsLines = [lf];
    }

    // 2 — ask before writing anything
    var asking = null;
    var fsListed = invId && Object.values(state.forSaleData || {}).some(function (f) { return f && String(f.inventoryId || '') === invId; });
    if (!fsLines.length && !fsListed) {
      asking = await appPrompt(T.askPrice, sd.salePrice || '', { title: T.askPriceTitle, type: 'number',
        prefix: (typeof _currencySymbol === 'function' ? _currencySymbol() : '$'), ok: T.returnedOk });
      if (asking === null) return;   // nothing has been written
    }
    // v0.9.1947: back to the Sold list NOW, the sale already off it. The
    // writes below run behind it; a refusal puts the sale back on the list.
    _rrBusyMark(sd, '_returnBusy', true);
    try { if (typeof showPage === 'function') showPage('sold'); buildSoldPage(); } catch (e) {}
    if (typeof showToast === 'function') showToast(T.returnedBusy || '', 2500);

    // 3 — put it back
    var fails = [], collOk = false, fsOk = !!fsListed;
    var fsBack = [];   // the listing rows put back, to show on For Sale at once
    // The row that IS the copy: by Inventory ID when it has one. Without one
    // (an older non-catalog piece), whichever list it was taken off.
    var leadLine = function (l) {
      return invId ? (l.tab === PERSONAL_TAB && l.invId === invId)
                   : (l.tab !== FS_TAB && l.tab !== 'Instruction Sheets');
    };
    for (var i = 0; i < collLines.length; i++) {
      var l = collLines[i];
      var r = l.restored ? { ok: true } : await rrTrashRestore(l.archiveRow);
      var good = r && (r.ok || r.reason === 'present' || r.reason === 'already');
      if (good && leadLine(l)) collOk = true;
      if (!good) fails.push(l.tab);
    }
    if (!collOk && !fails.length) {
      // Nothing of it in Deleted Rows: rebuild the row from the sale's own
      // snapshot (Session 176 made every Sold row carry the item's details and
      // photos for exactly this kind of day). Never a second copy: if this
      // Inventory ID is already in My Collection, it is already back.
      var present = false;
      if (invId) {
        try {
          var col = await sheetsGet(state.personalSheetId, PERSONAL_TAB + '!' + personalColLetter('inventoryId') + ':' + personalColLetter('inventoryId'));
          present = ((col && col.values) || []).some(function (x) { return String((x && x[0]) || '').trim() === invId; });
        } catch (eP) { fails.push('My Collection'); }
      }
      if (!present && !fails.length) {
        try {
          var row = buildPersonalRow({
            itemNum: num, variation: sd.variation || '', condition: sd.condition || '',
            priceItem: sd.priceItem || '', inventoryId: invId || nextInventoryId(),
            manufacturer: sd.manufacturer || '', allOriginal: sd.allOriginal || '',
            hasBox: sd.hasBox || '', boxCond: sd.boxCond || '',
            photoItem: sd.photoItem || '', photoBox: sd.photoBox || '',
            userEstWorth: sd.userEstWorth || '', datePurchased: sd.datePurchased || '',
            yearMade: sd.year || '',
          });
          await sheetsAppend(state.personalSheetId, PERSONAL_TAB + '!A:A', [row]);
          collOk = true;
        } catch (eR) { fails.push('My Collection'); }
      } else if (present) collOk = true;
    }
    for (var j = 0; j < fsLines.length; j++) {
      var f = fsLines[j];
      var rf = f.restored ? { ok: true } : await rrTrashRestore(f.archiveRow);
      if (rf && (rf.ok || rf.reason === 'present' || rf.reason === 'already')) fsOk = true;
      if (rf && rf.ok && rf.row) fsBack.push({ cells: f.cells, row: rf.row });
      else fails.push(FS_TAB);
    }
    if (asking !== null && !fsOk) {
      try {
        var fsRow = new Array(FOR_SALE_HEADERS.length).fill('');
        fsRow[0] = num; fsRow[1] = sd.variation || ''; fsRow[2] = sd.condition || '';
        fsRow[3] = String(asking).trim() || sd.salePrice || ''; fsRow[4] = _rrSaleToday();
        fsRow[5] = ''; fsRow[6] = sd.priceItem || ''; fsRow[7] = sd.userEstWorth || '';
        fsRow[8] = invId; fsRow[9] = sd.manufacturer || '';
        var fsAt = await sheetsAppend(state.personalSheetId, FS_TAB + '!A:' + colLetter(FOR_SALE_HEADERS.length - 1), [fsRow]);
        fsOk = true;
        if (fsAt) fsBack.push({ cells: fsRow, row: fsAt });
      } catch (eF) { fails.push(FS_TAB); }
    }

    // 4 — only a sale that is fully back comes off Sold.
    // v0.9.1945 (Brad's 115, 2026-10-14: "No. 115 is back, but the sale could
    // not be taken off Sold Items"): this used the row number the sale was
    // REMEMBERED at. The guarded writer refuses a row it cannot confirm — right
    // for safety, and it left the sale stuck. Now the Sold sheet is read at
    // this moment and the sale is found by what it IS (rrSaleFindSoldRow); one
    // already gone from the sheet counts as done. And when the writer still
    // refuses, its own reason is kept and said, instead of being covered by a
    // general message (the first version threw that reason away).
    var soldGone = false, soldWhy = '';
    if (!fails.length && collOk && fsOk) {
      var found = await rrSaleFindSoldRow(sd);
      if (found.gone) soldGone = true;
      else if (found.row) {
        var said = [];
        var _toast = window.showToast;
        window.showToast = function (m) { said.push(String(m == null ? '' : m)); };   // hold the writer's own words for the message below
        try {
          soldGone = await rrRemoveRowConfirmed(state.personalSheetId, 'Sold', found.row, soldRowRange(found.row),
             [Array(SOLD_HEADERS.length).fill('')],
             { num: found.num, invId: found.invId, why: 'returned \u2014 sale of ' + exact.slice(1, -1) + ' taken back' }, 'Sold list');
        } finally { window.showToast = _toast; }
        if (!soldGone) soldWhy = said.length ? said[said.length - 1] : '';
      } else soldWhy = found.why || '';
      if (soldGone) delete state.soldData[key];
    }
    // v0.9.1947: the lists change NOW from what was just written — the listing
    // that came back goes on For Sale, the sale is already off Sold — and the
    // sheet is read fresh behind it (_rrSaleRefreshLists) to settle row numbers
    // and the collection.
    if (soldGone) {
      fsBack.forEach(function (x) {
        var e = rrForSaleEntryFromRow(x.cells, x.row);
        if (e && e.itemNum) state.forSaleData[e._key] = e;
      });
    }
    _rrBusyMark(sd, '_returnBusy', false);
    try { if (typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (e) {}
    try { buildSoldPage(); } catch (e) {}
    try { buildForSalePage(); } catch (e) {}
    if (soldGone) {
      if (typeof showToast === 'function') showToast(fill(T.returnedDone), 5000);
    } else {
      var what = [];
      if (!collOk || fails.some(function (t) { return t !== FS_TAB; })) what.push('not everything is back in My Collection');
      if (!fsOk || fails.indexOf(FS_TAB) >= 0) what.push('it is not back on the For Sale list');
      if (!what.length) what.push('the sale could not be taken off Sold Items' + (soldWhy ? ' (' + soldWhy.replace(/[.\s]+$/, '') + ')' : ''));
      if (typeof showToast === 'function') showToast(fill(T.returnedPartial, what.join(' and ')), 12000, true);
    }
    try { if (typeof buildDashboard === 'function') buildDashboard(); } catch (e) {}
  } catch (e) {
    console.warn('[returned]', e);
    if (typeof showToast === 'function') showToast((typeof rrSaveError === 'function') ? rrSaveError(e, 'putting it back') : 'Could not put it back — try again.', 6000, true);
  } finally {
    _rrReturnBusy = false;
    // Whatever happened, the sale is never left hidden.
    if (sd && sd._returnBusy) { _rrBusyMark(sd, '_returnBusy', false); try { buildSoldPage(); } catch (e) {} }
  }
  _rrSaleRefreshLists();   // fresh from the sheet, behind the screen
}
if (typeof window !== 'undefined') window.rrSaleReturned = rrSaleReturned;

var _rrSellBusy = false;   // v0.9.1944: Mark sold could be pressed twice while the first sale was still writing
async function markForSaleAsSold(fsKey, askingPrice) {
  // v0.9.1252 (row-identity audit, finding 1): this used to fall back to {} on
  // a miss and carry on — appending a Sold row with a BLANK item number and a
  // real sale price, which is unrecoverable without hand-editing the sheet.
  // A missing listing is not a sale; say so and stop.
  const fs = state.forSaleData[fsKey];
  if (!fs || !fs.itemNum) {
    console.warn('[markForSaleAsSold] no listing stored under key', fsKey);
    if (typeof showToast === 'function') {
      showToast('That listing is no longer on your For Sale list — refresh and try again.', 4500, true);
    }
    return;
  }
  const itemNum = fs.itemNum || '';
  const variation = fs.variation || '';
  if (_rrSellBusy) return;   // stability rule 4: one sale at a time
  _rrSellBusy = true;   // v0.9.2047: taken BEFORE the box — two quick taps used to open two boxes, and both sales went through
  // v0.9.1944: price, who, where, when and notes — one box (rrSaleDetailsDialog).
  const _fsMaster = (typeof findMaster === 'function') ? rrOwnShown(findMaster(itemNum, variation, fs) || {}, fs) : {};
  const _det = await rrSaleDetailsDialog({
    subtitle: (typeof rrNumLabel === 'function' ? rrNumLabel(itemNum, fs) : 'No. ' + (itemNum)) + ((_fsMaster.roadName || _fsMaster.description) ? ' \u2014 ' + (_fsMaster.roadName || _fsMaster.description) : ''),
    price: askingPrice || '', priceHint: true, notes: fs.notes || '',
  });
  if (!_det) { _rrSellBusy = false; return; } // cancelled — the flag goes back
  // v0.9.1947 (Brad: "when i hit save on the item that i sold, it needs to go
  // back to the sale list. right now it looks like the item didn't move"):
  // the listing leaves the For Sale list NOW and the list is what you see; the
  // sale is written behind it. A listing the sheet will not let go of comes
  // back on the list by itself (the finally below), with the reason.
  _rrBusyMark(fs, '_saleBusy', true);
  try { if (typeof showPage === 'function') showPage('forsale'); buildForSalePage(); } catch (eNav) { console.warn('[Mark sold] list redraw:', eNav && eNav.message); }
  if (typeof showToast === 'function') showToast(_rrSaleT().recording || '', 2500);
  try {
  const salePrice = _det.price;
  const dateSold = _det.dateSold || _rrSaleToday();
  const _saleTag = rrSaleTag(fs.inventoryId || itemNum, dateSold);
  // Capture group members BEFORE the lead is deleted (we need its groupId link).
  const _grpMembers = (typeof window !== 'undefined' && typeof window._fsGroupMembers === 'function') ? window._fsGroupMembers(fs) : null;

  // Session 176: resolve the owned collection entry FIRST so the sale can
  // snapshot its details + photos; then each sale appends its own 20-col Sold row.
  let collKey = null;
  if (fs.inventoryId && state.personalData[fs.inventoryId]) {
    collKey = fs.inventoryId;
  }
  if (!collKey && typeof findPDKey === 'function') {
    collKey = findPDKey(itemNum, variation);
  }
  const collEntry = collKey ? state.personalData[collKey] : null;

  // Write to Sold tab — ALWAYS append (each sale its own row), full snapshot.
  const soldRow = _buildSoldRow({
    itemNum: itemNum, variation: variation, copy: '1',
    condition: fs.condition || (collEntry && collEntry.condition) || '',
    pricePaid: fs.originalPrice || (collEntry && collEntry.priceItem) || '',
    salePrice: salePrice || askingPrice || '',
    dateSold: dateSold,
    notes: _det.notes,
    inventoryId: fs.inventoryId || (collEntry && collEntry.inventoryId) || '',
    manufacturer: fs.manufacturer || (collEntry && collEntry.manufacturer) || '',
    soldTo: _det.soldTo, soldAt: _det.soldAt,
    src: collEntry || {},
  });
  // FIND BY ID (2026-11-04, audit F7): find the copy in My Collection BEFORE the
  // sale is written — gone / on two rows / Google could not be asked → nothing
  // is written and the person is told why (the catch below says the words).
  if (collEntry && collEntry.row && collEntry.row !== 99999 && typeof rrWhereIsRow === 'function') {
    const _sw = await rrWhereIsRow(state.personalSheetId, PERSONAL_TAB, collEntry.row, collEntry.itemNum || itemNum, collEntry.inventoryId || '', { user: true });   // STALEPAGE: the person's own sale
    if (!_sw.ok) {
      const _swErr = new Error('SALE_STOPPED');
      _swErr.rrWords = (_sw.why === 'busy' && typeof rrRowRefusedWords === 'function')
        ? rrRowRefusedWords(_sw, itemNum)
        : String(((typeof RR_FIND_BY_ID !== 'undefined' && RR_FIND_BY_ID.saleStopped) || '')).replace('{num}', collEntry.itemNum || itemNum);
      throw _swErr;
    }
    if (!_sw.offline) collEntry.row = _sw.row;
  }
  const _soldApRow = (await sheetsAppend(state.personalSheetId, 'Sold!A:' + soldEndCol(), [soldRow])) || 0;   // v0.9.1196

  // If this sold copy had an Upgrade entry linked to it, convert to Want.
  await _convertUpgradeToWantOnSell(fs.inventoryId || (collEntry && collEntry.inventoryId));

  // v0.9.1289 (R3-3, fourth pass): everything below this line is CLEANUP. The
  // sale itself is already appended above and stands no matter what happens
  // next — that is the part the user cannot afford to lose, and it is safe.
  // What follows removes the item from the lists it used to be on, and every
  // one of those removals used to swallow its failure into console.warn or an
  // empty catch and then forget the entry locally regardless. The toast at the
  // bottom said "✓ Marked as sold!" either way. Now each leftover is counted
  // and named, so a listing that would not clear stays visible instead of
  // disappearing off the screen while it is still in the spreadsheet.
  let _fsStuck = 0, _pdStuck = 0, _isStuck = 0, _leadFsOk = true;

  // Remove from For Sale tab — Phase 3e: guard against synthetic row=99999
  // from optimistic local writes that never got the real sheet row written back.
  if (fs.row && fs.row > 0 && fs.row < 1000) {
    _leadFsOk = await rrRemoveRowConfirmed(state.personalSheetId, 'For Sale', fs.row, `For Sale!A${fs.row}:J${fs.row}`, [['','','','','','','','','','']], { num: fs.itemNum || '', invId: fs.inventoryId || '', why: _saleTag }, 'For Sale list');
    if (!_leadFsOk) _fsStuck++;
  } else if (fs.inventoryId) {
    // Synthetic / unknown row — fetch the For Sale tab and find the real row by inventoryId
    try {
      const fsAll = await sheetsGet(state.personalSheetId, 'For Sale!A3:J');
      const targetInv = String(fs.inventoryId);
      let realRow = -1;
      (fsAll.values || []).forEach((r, idx) => {
        if (String(r[8] || '') === targetInv) realRow = idx + 3;
      });
      if (realRow > 0 && realRow < 1000) {
        // realRow was FOUND by inventoryId a moment ago, but the guard is kept
        // anyway — a delete can land between the lookup and this write.
        _leadFsOk = await rrRemoveRowConfirmed(state.personalSheetId, 'For Sale', realRow, `For Sale!A${realRow}:J${realRow}`, [['','','','','','','','','','']], { num: fs.itemNum || '', invId: fs.inventoryId || '', why: _saleTag }, 'For Sale list');
        if (!_leadFsOk) _fsStuck++;
      } else {
        // v0.9.1289: the row was not found at all. For the user that is the
        // same outcome as a refused write — it is still on the For Sale list.
        // The old code logged it and dropped the listing off the screen anyway.
        console.warn('[Phase 3e] For Sale row for inventoryId ' + targetInv + ' not found on sheet');
        _leadFsOk = false; _fsStuck++;
      }
    } catch (e) {
      // Only the LOOKUP can throw now; the write above reports for itself.
      console.warn('[Phase 3e] For Sale row lookup failed:', e && e.message);
      _leadFsOk = false; _fsStuck++;
    }
  }

  // Remove from My Collection
  if (collEntry?.row) {
    // v0.9.1267 (R3): identity-checked. Only forget the item if the sheet
    // actually let go of it.
    // v0.9.1289: …but a THROWN write escaped this whole function, which meant
    // no toast at all and a For Sale row already blanked above with nothing on
    // screen to say so. Caught and counted now.
    let _ceOk = false;
    try { _ceOk = await rrPersonalRemoveRow(collEntry, _saleTag); }   // v0.9.1944: a copy is kept, so Returned can put it back
    catch (e) { if (typeof showToast === 'function') showToast(rrSaveError(e, 'the removal'), 4500, true); }
    if (_ceOk) delete state.personalData[collKey]; else _pdStuck++;
  }

  // ── Cascade: this Sold row covers the WHOLE group (one price). Remove
  // every other grouped piece from My Collection, Instruction Sheets, For Sale.
  if (_grpMembers) {
    for (const _m of _grpMembers.pd) {
      if (_m.key === collKey) continue;
      // v0.9.1267 (R3): identity-checked; keep the member in memory if its row moved.
      // v0.9.1289: the empty catch left _mBlanked at its optimistic default, so
      // a write that THREW looked exactly like one that landed.
      var _mBlanked = true;
      if (_m.rec && _m.rec.row) {
        try { _mBlanked = await rrPersonalRemoveRow(_m.rec, _saleTag); }
        catch(e){ _mBlanked = false; if (typeof showToast === 'function') showToast(rrSaveError(e, 'the removal'), 4500, true); }
      }
      if (_mBlanked) delete state.personalData[_m.key]; else _pdStuck++;
    }
    for (const _m of _grpMembers.is) {
      // v0.9.1289: this one threw the answer away AND deleted the entry
      // unconditionally — the worst of the three shapes.
      let _isOk = true;
      if (_m.rec && _m.rec.row) _isOk = await rrRemoveRowConfirmed(state.personalSheetId, 'Instruction Sheets', _m.rec.row, `Instruction Sheets!A${_m.rec.row}:K${_m.rec.row}`, [['','','','','','','','','','','']], { num: _m.rec.itemNum || '', why: _saleTag }, 'Instruction Sheets list');
      if (_isOk) { if (state.isData) delete state.isData[_m.key]; }
      else _isStuck++;
    }
    for (const _f of _grpMembers.fs) {
      const _mk = _fsEntryKey(_f);
      if (_mk === fsKey) continue;
      // v0.9.1289: same again — answer discarded, entry dropped regardless.
      let _fOk = true;
      if (_f.row) _fOk = await rrRemoveRowConfirmed(state.personalSheetId, 'For Sale', _f.row, `For Sale!A${_f.row}:J${_f.row}`, [['','','','','','','','','','']], { num: _f.itemNum || '', invId: _f.inventoryId || '', why: _saleTag }, 'For Sale list');
      if (_fOk) delete state.forSaleData[_mk]; else _fsStuck++;
    }
  }

  // Session 176: belt-and-suspenders — make sure any -BOX / -MBOX companion is
  // gone too (shared with the wizard sold path), so no orphan box is left behind.
  if (typeof _cleanupSoldItemBoxes === 'function') {
    // v0.9.1289: the empty catch that used to be here was dead weight —
    // _cleanupSoldItemBoxes wraps its whole body in a try/catch and returns 0
    // rather than throwing. Keeping it only made a real swallow look normal
    // sitting next to the ones that were fixed. It reports its own leftovers
    // now by keeping the box in state, which puts it back on the screen.
    await _cleanupSoldItemBoxes(itemNum, (collEntry && collEntry.groupId) || fs.groupId, _saleTag);
  }
  // Optimistic state update — unique key so each sale is its own row.
  var _osk = (typeof _newSoldKey === 'function') ? _newSoldKey() : ('sold-opt-' + Date.now());
  state.soldData[_osk] = {
    row: _soldApRow, key: _osk, itemNum, variation,   // v0.9.1196
    condition: fs.condition || (collEntry && collEntry.condition) || '',
    priceItem: fs.originalPrice || (collEntry && collEntry.priceItem) || '',
    salePrice: salePrice || askingPrice, dateSold, notes: _det.notes,
    soldTo: _det.soldTo, soldAt: _det.soldAt,
    photoItem: (collEntry && collEntry.photoItem) || '', photoBox: (collEntry && collEntry.photoBox) || '',
    roadName: (collEntry && collEntry.roadName) || '', description: (collEntry && collEntry.description) || '',
    userEstWorth: (collEntry && collEntry.userEstWorth) || '', hasBox: (collEntry && collEntry.hasBox) || '',
    boxCond: (collEntry && collEntry.boxCond) || '', allOriginal: (collEntry && collEntry.allOriginal) || '',
    datePurchased: (collEntry && collEntry.datePurchased) || '',
    inventoryId: fs.inventoryId || (collEntry && collEntry.inventoryId) || '',
    manufacturer: fs.manufacturer || (collEntry && collEntry.manufacturer) || '',
  };
  // v0.9.1289: only forget the listing if the sheet actually let go of it.
  // The sale is recorded either way; a listing that would not clear stays on
  // the For Sale page, where it still truthfully is.
  if (_leadFsOk) delete state.forSaleData[fsKey];
  _rrBusyMark(fs, '_saleBusy', false);   // still listed (it would not clear) = shown again

  _cachePersonalData();

  buildForSalePage();
  buildSoldPage();
  buildDashboard();
  // The sale is the headline and it landed. Anything that would not clear is
  // named rather than covered over with one checkmark.
  const _left = [];
  if (_fsStuck > 0) _left.push(_fsStuck + ' still on your For Sale list');
  if (_pdStuck > 0) _left.push(_pdStuck + ' still in your collection');
  if (_isStuck > 0) _left.push(_isStuck + ' instruction sheet' + (_isStuck === 1 ? '' : 's') + ' still listed');
  showToast('✓ Marked as sold!'
    + (_left.length ? ' The sale is recorded, but ' + _left.join(', ') + '. Refresh and try again.' : ''),
    _left.length ? 5500 : undefined);
  } catch (eSale) {
    // Nothing thrown here used to be caught: a failed sale write escaped the
    // function with no word on screen. Say it, and put the listing back.
    console.warn('[Mark sold]', eSale);
    if (typeof showToast === 'function') showToast((typeof rrSaveError === 'function') ? rrSaveError(eSale, 'the sale') : 'The sale was not saved \u2014 try again.', 6000, true);
  } finally {
    _rrSellBusy = false;
    if (fs && fs._saleBusy) { _rrBusyMark(fs, '_saleBusy', false); try { buildForSalePage(); } catch (eNav) { console.warn('[Mark sold] list redraw:', eNav && eNav.message); } }
  }
}

// Phase 3: signature is now (inventoryId). Called from My Collection row button.
async function _removeForSaleFromCollection(inventoryId) {
  let fs = inventoryId ? state.forSaleData[inventoryId] : null;
  let fsKey = inventoryId;
  if (!fs && inventoryId) {
    // legacy fallback — scan entries for one whose inventoryId matches
    const _ent = Object.entries(state.forSaleData || {}).find(function(e) {
      return e[1] && e[1].inventoryId === inventoryId;
    });
    if (_ent) { fsKey = _ent[0]; fs = _ent[1]; }
  }
  if (!fs) { showToast('Item not found on For Sale list'); return; }
  if (fs.row) {
    // v0.9.1288 (R3-3): this already waited — it just threw the answer away.
    // A refused write returns false and says so; carrying on regardless meant
    // "✓ Removed from For Sale" landed on top of that message.
    if (!(await rrRemoveRowConfirmed(state.personalSheetId, 'For Sale', fs.row, `For Sale!A${fs.row}:J${fs.row}`, [['','','','','','','','','','']], { num: fs.itemNum || '', invId: fs.inventoryId || '' }, 'For Sale list'))) return;
  }
  delete state.forSaleData[fsKey];
  _cachePersonalData();
  showToast('✓ Removed from For Sale');
  renderBrowse();
  buildDashboard();
}

// Phase 3: signature is now (inventoryId). Called from My Collection row button.
async function _removeUpgradeFromCollection(inventoryId) {
  let ug = inventoryId ? state.upgradeData[inventoryId] : null;
  let key = inventoryId;
  if (!ug && inventoryId) {
    const _ent = Object.entries(state.upgradeData || {}).find(function(e) {
      return e[1] && e[1].inventoryId === inventoryId;
    });
    if (_ent) { key = _ent[0]; ug = _ent[1]; }
  }
  if (!ug) { showToast('Item not found on Upgrade list'); return; }
  if (ug.row) {
    if (!(await rrVerifiedRowUpdate(state.personalSheetId, 'Want-Upgrade List', ug.row, rrWuRowRange(ug.row), [rrWuBlankRow()], { num: ug.itemNum || '', invId: ug.inventoryId || '' }, 'Want list'))) return;
  }
  delete state.upgradeData[key];
  _cachePersonalData();
  showToast('✓ Removed from Upgrade List');
  renderBrowse();
  buildDashboard();
  const badge = document.getElementById('nav-wishlist-count');
  if (badge) { const c = (typeof wishlistFoldedCount === 'function') ? wishlistFoldedCount() : Object.values(state.upgradeData).length; badge.textContent = c > 0 ? c : '—'; }   // v0.9.722
}

// Phase 3: signature is now (fsKey). fsKey is the inventoryId (or
// 'legacy-row-N' fallback) of the For Sale entry to remove.
async function removeForSaleItem(fsKey) {
  const _lead = state.forSaleData[fsKey] || {};
  if (!_lead.itemNum) { showToast('Item not found on For Sale list'); return; }
  const _grp = (typeof window !== 'undefined' && typeof window._fsGroupMembers === 'function') ? window._fsGroupMembers(_lead) : null;
  const _isGroup = !!(_grp && _grp.fs.length > 1);
  if (!(await appConfirm(_isGroup
        ? 'Take this whole group off your For Sale list? All ' + _grp.fs.length + ' pieces stay in your collection.'
        : 'Remove this item from your For Sale list?', { danger: true, ok: 'Remove' }))) return;
  const _members = _isGroup ? _grp.fs : [_lead];
  // v0.9.1288 (R3-3): the empty catch here was the worst of the seven — a
  // failed write was not merely unreported, it was actively swallowed, and
  // the piece was deleted from the screen anyway. Now a member that will not
  // write STOPS the run: the ones already off really are off, the rest stay
  // where they are, and the reason is on screen. Ploughing on would leave the
  // list half-true with a green checkmark over it.
  let _removed = 0, _stopped = false;
  for (const _f of _members) {
    const _mk = _fsEntryKey(_f);
    if (_f.row) {
      if (!(await rrRemoveRowConfirmed(state.personalSheetId, 'For Sale', _f.row, `For Sale!A${_f.row}:J${_f.row}`, [['','','','','','','','','','']], { num: _f.itemNum || '', invId: _f.inventoryId || '' }, 'For Sale list'))) { _stopped = true; break; }
    }
    delete state.forSaleData[_mk];
    _removed++;
  }
  _cachePersonalData();
  buildForSalePage();
  buildDashboard();
  // The helper has already explained the stop. Only add a line when part of a
  // group did come off, so the count on screen is not a surprise.
  if (_stopped) {
    if (_removed > 0) showToast(_removed + ' of ' + _members.length + ' came off the For Sale list — the rest are still there.', 5000, true);
    return;
  }
  showToast(_isGroup ? '✓ Group removed from For Sale' : '✓ Removed from For Sale');
}

// Phase 3: signature is now (idx, inventoryId). Look up the For Sale entry
// by inventoryId; fall back to a scan for legacy rows without an inventoryId.
async function _removeForSaleFromDetail(idx, inventoryId) {
  let fsEntry = inventoryId ? state.forSaleData[inventoryId] : null;
  let fsKey = inventoryId;
  if (!fsEntry && inventoryId) {
    const _ent = Object.entries(state.forSaleData || {}).find(function(e) {
      return e[1] && e[1].inventoryId === inventoryId;
    });
    if (_ent) { fsKey = _ent[0]; fsEntry = _ent[1]; }
  }
  if (!fsEntry) { showToast('Item is not on For Sale list'); return; }
  if (!(await appConfirm('Remove ' + (typeof rrNumLabel === 'function' ? rrNumLabel(fsEntry.itemNum, fsEntry) : 'No. ' + (fsEntry.itemNum)) + ' from your For Sale list?', { danger: true, ok: 'Remove' }))) return;
  if (fsEntry.row) {
    // v0.9.1288 (R3-3): waited, ignored the answer. See _removeForSaleFromCollection.
    if (!(await rrRemoveRowConfirmed(state.personalSheetId, 'For Sale', fsEntry.row, `For Sale!A${fsEntry.row}:J${fsEntry.row}`, [['','','','','','','','','','']], { num: fsEntry.itemNum || '', invId: fsEntry.inventoryId || '' }, 'For Sale list'))) return;
  }
  delete state.forSaleData[fsKey];
  _cachePersonalData();
  buildForSalePage();
  renderBrowse();
  showToast('✓ Removed from For Sale');
  showItemDetailPage(idx, inventoryId || '');   // v0.9.1761: come back to the SAME copy
}

// Phase 3: signature is now (fsKey). fsKey is the inventoryId (or
// 'legacy-row-N' fallback) of the For Sale entry to remove.
async function removeForSaleAndCollection(fsKey) {
  const _lead = state.forSaleData[fsKey] || {};
  if (!_lead.itemNum) { showToast('Item not found on For Sale list'); return; }
  const itemNum = _lead.itemNum;
  const variation = _lead.variation || '';
  const _grp = (typeof window !== 'undefined' && typeof window._fsGroupMembers === 'function') ? window._fsGroupMembers(_lead) : null;
  const _isGroup = !!(_grp && (_grp.fs.length > 1 || _grp.pd.length > 1 || _grp.is.length > 0));
  if (!(await appConfirm(_isGroup
        ? 'Remove this whole group from For Sale AND your collection? This cannot be undone.'
        : 'Remove this item from For Sale AND your collection? This cannot be undone.', { danger: true, ok: 'Remove Both' }))) return;
  // For Sale rows (all members)
  const _fsMembers = (_grp && _grp.fs.length) ? _grp.fs : [_lead];
  // v0.9.1288 (R3-3): the empty catch here swallowed the failure outright and
  // the entry was dropped from the screen either way. This button removes from
  // two places at once, so a refusal now stops the run BEFORE the collection
  // half is touched — removing nothing is recoverable, removing half of a pair
  // and saying "✓ Item removed" is not.
  let _fsStopped = false, _pdStuck = 0;
  for (const _f of _fsMembers) {
    const _mk = _fsEntryKey(_f);
    if (_f.row && !(await rrRemoveRowConfirmed(state.personalSheetId, 'For Sale', _f.row, `For Sale!A${_f.row}:J${_f.row}`, [['','','','','','','','','','']], { num: _f.itemNum || '', invId: _f.inventoryId || '' }, 'For Sale list'))) { _fsStopped = true; break; }
    delete state.forSaleData[_mk];
  }
  if (_fsStopped) {
    // The helper has already said why. Redraw so the screen matches what did
    // and did not happen, and leave the collection alone.
    _cachePersonalData(); buildForSalePage(); buildDashboard(); renderBrowse();
    return;
  }
  // My Collection rows (all members) — prefer the lead's inventoryId for single-item case
  if (_grp && _grp.pd.length) {
    for (const _m of _grp.pd) {
      // v0.9.1267 (R3): identity-checked; keep the member in memory if its row moved.
      // v0.9.1288 (R3-3): the empty catch left _mBlanked2 sitting at its
      // optimistic default, so a write that THREW was indistinguishable from
      // one that landed and the member was forgotten locally either way.
      let _mBlanked2 = true;
      if (_m.rec && _m.rec.row) {
        try { _mBlanked2 = await rrPersonalRemoveRow(_m.rec, 'removed from For Sale and the collection'); }   // v0.9.1944: a copy is kept first
        catch (e) { _mBlanked2 = false; if (typeof showToast === 'function') showToast(rrSaveError(e, 'the removal'), 4500, true); }
      }
      if (_mBlanked2) delete state.personalData[_m.key]; else _pdStuck++;
    }
  } else {
    // Phase 3: prefer the lead's inventoryId for the collection lookup so duplicate copies don't collide.
    let collKey = _lead.inventoryId && state.personalData[_lead.inventoryId] ? _lead.inventoryId : null;
    if (!collKey && typeof findPDKey === 'function') collKey = findPDKey(itemNum, variation);
    const collEntry = collKey ? state.personalData[collKey] : null;
    // v0.9.1267 (R3): identity-checked. A row with no stored row number was
    // never on the sheet, so forgetting it is still correct.
    // v0.9.1288 (R3-3): this one had no catch at all, so a thrown write escaped
    // the function entirely — no message, no redraw, and the For Sale rows
    // already blanked above with nothing on screen to say so.
    let _ceBlanked = true;
    if (collEntry && collEntry.row) {
      try { _ceBlanked = await rrPersonalRemoveRow(collEntry, 'removed from For Sale and the collection'); }   // v0.9.1944: a copy is kept first
      catch (e) { _ceBlanked = false; if (typeof showToast === 'function') showToast(rrSaveError(e, 'the removal'), 4500, true); }
    }
    if (collKey && _ceBlanked) delete state.personalData[collKey]; else if (collEntry && collEntry.row && !_ceBlanked) _pdStuck++;
  }
  // Instruction sheets (all members)
  // v0.9.1288 (R3-3): same empty catch as the For Sale loop above. This one
  // runs last, after the collection rows are already blanked, so stopping here
  // would not put anything back — instead the sheet that would not clear stays
  // on screen where it still is, and the count is named in the toast.
  let _isStuck = 0;
  if (_grp && _grp.is.length) {
    for (const _m of _grp.is) {
      let _isGone = true;
      if (_m.rec && _m.rec.row) _isGone = await rrRemoveRowConfirmed(state.personalSheetId, 'Instruction Sheets', _m.rec.row, `Instruction Sheets!A${_m.rec.row}:K${_m.rec.row}`, [['','','','','','','','','','','']], { num: _m.rec.itemNum || '' }, 'Instruction Sheets list');
      if (_isGone) { if (state.isData) delete state.isData[_m.key]; }
      else _isStuck++;
    }
  }
  _cachePersonalData();
  buildForSalePage();
  buildDashboard();
  renderBrowse();
  // Name anything that would not clear, rather than covering all of it with
  // one checkmark. Collection rows first — those are what the user cares about.
  const _left = [];
  if (_pdStuck > 0) _left.push(_pdStuck + ' still in your collection');
  if (_isStuck > 0) _left.push(_isStuck + ' instruction sheet' + (_isStuck === 1 ? '' : 's') + ' still listed');
  showToast((_isGroup ? '✓ Group removed' : '✓ Item removed')
    + (_left.length ? ' — but ' + _left.join(', ') + '. Refresh and try again.' : ''),
    _left.length ? 5500 : undefined);
}


// ══════════════════════════════════════════════════════════════════════
// SETS PAGE  /  DISCLAIMER  /  CONTACT MODAL  /  UPGRADE PAGE
// (showPage router stays in app.js — page navigation infra)
// ══════════════════════════════════════════════════════════════════════

function buildSetsPage() {
  const isMobile = rrIsPhone();
  const sq = (state._setsSearch || '').toLowerCase();
  const yearFilter  = (document.getElementById('sets-filter-year')?.value  || '').trim();
  const gaugeFilter = (document.getElementById('sets-filter-gauge')?.value || '').trim();

  // Populate year + gauge dropdowns on first call
  const yearEl  = document.getElementById('sets-filter-year');
  const gaugeEl = document.getElementById('sets-filter-gauge');
  if (yearEl && yearEl.options.length <= 1) {
    const years = [...new Set(state.setData.map(s => s.year).filter(Boolean))].sort();
    years.forEach(y => {
      const o = document.createElement('option'); o.value = y; o.textContent = y; yearEl.appendChild(o);
    });
  }
  if (gaugeEl && gaugeEl.options.length <= 1) {
    const gauges = [...new Set(state.setData.map(s => s.gauge).filter(Boolean))].sort();
    gauges.forEach(g => {
      const o = document.createElement('option'); o.value = g; o.textContent = g; gaugeEl.appendChild(o);
    });
  }

  // Restore saved filter values
  if (yearEl  && yearFilter)  yearEl.value  = yearFilter;
  if (gaugeEl && gaugeFilter) gaugeEl.value = gaugeFilter;

  // Filter
  const _viewSets = (typeof rrSetsOnView === 'function') ? rrSetsOnView() : state.setData;   // 2026-11-15 (prewarsets)
  const entries = _viewSets.filter(s => {
    if (yearFilter  && s.year  !== yearFilter)  return false;
    if (gaugeFilter && s.gauge !== gaugeFilter) return false;
    if (sq) {
      const hay = (s.setNum + ' ' + s.setName + ' ' + s.year + ' ' + s.items.join(' ') + ' ' + s.alts.join(' ') + ' ' + s.notes).toLowerCase();
      if (!hay.includes(sq)) return false;
    }
    return true;
  });

  // Update count label (v0.9.1711: the #nav-sets-count badge is born nowhere)
  const countLbl = document.getElementById('sets-count-label');
  if (countLbl) countLbl.textContent = entries.length + ' of ' + _viewSets.length + ' sets';

  const cardsEl    = document.getElementById('sets-cards');
  const tableWrap  = document.getElementById('sets-table-wrap');
  const tbody      = document.getElementById('sets-tbody');

  // ── Helper: build component chips HTML ──────────────────────────
  function _chips(items, alts, sq) {
    const allItems = items.slice(0, 8);
    const more = items.length > 8 ? items.length - 8 : 0;
    return allItems.map(n => {
      const isMatch = sq && n.toLowerCase().includes(sq);
      return '<span style="font-family:var(--font-mono);font-size:0.68rem;padding:1px 5px;border-radius:3px;border:1px solid '
        + (isMatch ? '#2980b9' : 'var(--border)')
        + ';background:' + (isMatch ? 'rgba(41,128,185,0.12)' : 'var(--surface)')
        + ';color:' + (isMatch ? 'var(--t-link)' : 'var(--text-dim)') + ';font-weight:' + (isMatch ? '700' : '400') + '">' + n + '</span>';
    }).join('') + (more ? '<span style="font-size:0.68rem;color:var(--text-dim)">+' + more + ' more</span>' : '');
  }

  // ── Helper: action buttons ───────────────────────────────────────
  function _actions(s, small) {
    // v0.9.1408 — this was replace(/'/g,"\'") which is a NO-OP: in a double-
    // quoted JS string "\'" is just "'", so an apostrophe was replaced with an
    // apostrophe. These strings get dropped into inline onclick="…('…')"
    // handlers below, where a raw ' closes the argument early and breaks the
    // button (a set called "Grandpa's" would have). The fix escapes it to a
    // backslash-apostrophe for the JS string context: replace(/'/g, "\\'").
    const esc = s.setNum.replace(/'/g, "\\'");
    const escName = (s.setName||'').replace(/'/g, "\\'");
    const p = small ? '0.28rem 0.45rem' : '0.3rem 0.55rem';
    const fs = small ? '0.7rem' : '0.72rem';
    const alreadyWanted = !!state.wantData[s.setNum + '|'];
    const wantBtn = alreadyWanted
      ? '<span style="font-size:' + fs + ';color:var(--text-dim);padding:' + p + '">✓ On Want List</span>'
      : '<button onclick="addSetToWantList(\'' + esc + '\',\'' + escName + '\')" style="padding:' + p + ';border-radius:5px;font-size:' + fs + ';cursor:pointer;border:1px solid #2ecc71;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 12%, var(--bg-card));color:var(--t-green);font-family:var(--font-body);font-weight:600;margin-right:0.25rem">+ Want List</button>';
    const browseBtn = '<button onclick="showSetDetail(\'' + esc + '\')" style="padding:' + p + ';border-radius:5px;font-size:' + fs + ';cursor:pointer;border:1px solid #2980b9;background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 12%, var(--bg-card));color:var(--t-link);font-family:var(--font-body);margin-right:0.25rem">View Full Set</button>';
    return wantBtn + browseBtn;
  }

  if (entries.length === 0) {
    const empty = '<div style="text-align:center;padding:3rem 1rem;color:var(--text-dim)"><div style="font-size:2.5rem;margin-bottom:0.5rem">🎁</div><p>No sets found</p></div>';
    if (cardsEl) cardsEl.innerHTML = empty;
    if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="ui-empty">No sets found</td></tr>';
    return;
  }

  if (isMobile) {
    if (tableWrap) tableWrap.style.display = 'none';
    if (cardsEl)   { cardsEl.style.display = 'flex'; }
    cardsEl.innerHTML = entries.map(s => {
      const label = [s.setName, s.gauge].filter(Boolean).join(' · ');
      return '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:0.85rem 1rem">'
        + '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.5rem;margin-bottom:0.4rem">'
        + '<div>'
        + '<span style="font-family:var(--font-head);font-size:1.1rem;color:var(--t-orange)">' + s.setNum + '</span>'
        + (s.year ? ' <span style="font-size:0.72rem;color:var(--text-dim)">' + s.year + '</span>' : '')
        + (label ? '<div style="font-size:0.82rem;color:var(--text);margin-top:0.1rem">' + label + '</div>' : '')
        + '</div></div>'
        + '<div style="display:flex;flex-wrap:wrap;gap:0.2rem;margin-bottom:0.55rem">' + _chips(s.items, s.alts, sq) + '</div>'
        + (s.notes ? '<div style="font-size:0.72rem;color:var(--text-dim);margin-bottom:0.45rem;font-style:italic">' + rrEsc(s.notes) + '</div>' : '')
        + '<div style="display:flex;gap:0.35rem;flex-wrap:wrap">' + _actions(s, true) + '</div>'
        + '</div>';
    }).join('');
  } else {
    if (tableWrap) tableWrap.style.display = '';
    if (cardsEl)   cardsEl.style.display = 'none';
    tbody.innerHTML = entries.map(s => {
      return '<tr>'
        + '<td><span style="font-family:var(--font-mono);font-weight:700;color:var(--t-orange);font-size:0.92rem">' + s.setNum + '</span></td>'
        + '<td>' + (s.setName || '<span class="text-dim">—</span>') + '</td>'
        + '<td>' + (s.year    || '<span class="text-dim">—</span>') + '</td>'
        + '<td>' + (s.gauge   || '<span class="text-dim">—</span>') + '</td>'
        + '<td><div style="display:flex;flex-wrap:wrap;gap:0.2rem;align-items:center">' + _chips(s.items, s.alts, sq) + '</div></td>'
        + '<td style="white-space:nowrap">' + _actions(s, false) + '</td>'
        + '</tr>';
    }).join('') || '<tr><td colspan="6" class="ui-empty">No sets found</td></tr>';
  }
}

function addSetToCollection(setNum, setName) {
  _buildWizardModal();
  const _activePg = document.querySelector('.page.active');
  const _returnPage = window._rrLastPage || (_activePg ? _activePg.id.replace('page-', '') : 'sets');
  // Set wizard.data FIRST so getSteps('set') can branch correctly
  wizard = {
    step: 0, tab: 'set',
    data: {
      tab: 'set',
      set_knowsNum: 'Yes',
      set_num: setNum,
      _resolvedSet: rrSetFind(setNum) || null,   // 2026-11-15 (prewarsets): the era on screen first — a number can be on two set lists
      _returnPage: _returnPage
    },
    steps: [],
    matchedItem: null
  };
  // Pre-populate set item list and group ID (normally done in set_components step)
  const _resolvedSet = wizard.data._resolvedSet;
  if (_resolvedSet && _resolvedSet.items) {
    wizard.data._setFinalItems = [..._resolvedSet.items];
    wizard.data._setItemIndex = 0;
    wizard.data._setGroupId = 'SET-' + setNum + '-' + Date.now();
    wizard.data._setItemsSaved = [];
    wizard.data._setAddedKeys = [];   // 2026-11-08 (setfix): what this walk adds — Cancel deletes only these
    wizard.data._setAdopted = [];     // 2026-11-08 (setfix): pieces you had that this walk linked in — Cancel puts them back
  }
  wizard.steps = getSteps('set'); // called after data is set
  // Skip set_knowsNum, set_num, set_loco, and set_components — already resolved
  const autoSkip = new Set(['set_knowsNum', 'set_num', 'set_loco', 'set_components']);
  while (wizard.step < wizard.steps.length) {
    const cur = wizard.steps[wizard.step];
    if (!autoSkip.has(cur.id)) break;
    wizard.step++;
  }
  document.getElementById('wizard-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
  renderWizardStep();
}


function addSetToWantList(setNum, setName) {
  // Open the want wizard pre-filled as a set
  // v0.9.1451 (Brad: "want list button is there, but doesn't fire"): the
  // wizard's modal is built lazily by _buildWizardModal() — openWizard always
  // calls it, this door didn't, so with no wizard opened earlier in the
  // session there was nothing to open. Same offline/read-only guards as
  // openWizard, for the same reasons.
  // v0.9.1599: want-list adds work offline — the write records to the outbox.
  if (window._readOnlyMode) { if (typeof rrReadOnlyToast === 'function') rrReadOnlyToast(); return; }   // v0.9.1900: one wording
  if (typeof _buildWizardModal === 'function') _buildWizardModal();
  const _activePg = document.querySelector('.page.active');
  const _returnPage = window._rrLastPage || (_activePg ? _activePg.id.replace('page-', '') : 'sets');
  // Set data FIRST so getSteps('want') sees itemCategory:'set' when it branches
  wizard = {
    step: 0, tab: 'want',
    data: {
      tab: 'want',
      itemCategory: 'set',
      want_set_num: setNum,
      itemNum: setNum,
      _resolvedSet: rrSetFind(setNum) || null,
      _returnPage: _returnPage
    },
    steps: [],
    matchedItem: null
  };
  wizard.steps = getSteps('want'); // called AFTER wizard.data is set so branching works
  // Skip past itemCategory + want_set_knowsNum + want_set_num steps (already filled)
  const autoSkip = new Set(['itemCategory','want_set_knowsNum','want_set_num','want_set_identify']);
  while (wizard.step < wizard.steps.length) {
    const curStep = wizard.steps[wizard.step];
    if (!autoSkip.has(curStep.id)) break;
    wizard.step++;
  }
  document.getElementById('wizard-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
  renderWizardStep();
}

function showSetDetail(setNum) {
  const s = rrSetFind(setNum);
  if (!s) return;

  const existing = document.getElementById('set-detail-popup');
  if (existing) existing.remove();

  // ── Overlay ──
  const overlay = document.createElement('div');
  overlay.id = 'set-detail-popup';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1.25rem';
  rrDismissGuard(overlay);   // v0.9.1790: a backdrop click does nothing (Brad: "never close if you pick outside")

  // ── Box ──
  const box = document.createElement('div');
  box.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:560px;width:100%;padding:1.5rem;position:relative;max-height:85vh;max-height:85dvh;overflow-y:auto';

  // Close button
  const closeBtn = document.createElement('button');
  closeBtn.setAttribute('aria-label', 'Close');   // v0.9.2063: a symbol-only button says what it does (a11y.js)
  closeBtn.textContent = '✕';
  closeBtn.style.cssText = 'position:absolute;top:0.75rem;right:0.75rem;background:none;border:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer;z-index:1';
  closeBtn.onclick = () => overlay.remove();
  box.appendChild(closeBtn);

  // ── Header ──
  const hdr = document.createElement('div');
  hdr.style.cssText = 'margin-bottom:1rem;padding-right:2rem';
  hdr.innerHTML =
    '<div style="display:flex;align-items:baseline;gap:0.6rem;flex-wrap:wrap;margin-bottom:0.25rem">'
    + '<span style="font-family:var(--font-head);font-size:1.4rem;color:var(--t-orange)">' + s.setNum + '</span>'
    + (s.setName ? '<span style="font-size:1rem;color:var(--text);font-weight:600">' + s.setName + '</span>' : '')
    + '</div>'
    + '<div style="display:flex;gap:0.75rem;flex-wrap:wrap;font-size:0.78rem;color:var(--text-dim)">'
    + (s.year  ? '<span>📅 ' + s.year  + '</span>' : '')
    + (s.gauge ? '<span>🔧 ' + s.gauge + '</span>' : '')
    + (s.price ? '<span>💰 Original price: ' + s.price + '</span>' : '')
    + '</div>';
  box.appendChild(hdr);

  // ── Divider ──
  const div1 = document.createElement('hr');
  div1.style.cssText = 'border:none;border-top:1px solid var(--border);margin:0 0 1rem 0';
  box.appendChild(div1);

  // ── Components ──
  const compHdr = document.createElement('div');
  compHdr.style.cssText = 'font-size:0.68rem;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:var(--text-dim);margin-bottom:0.5rem';
  compHdr.textContent = 'Components (' + s.items.length + ' items)';
  box.appendChild(compHdr);

  const chipsWrap = document.createElement('div');
  chipsWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:0.3rem;margin-bottom:' + (s.alts.length ? '0.9rem' : (s.notes ? '0.9rem' : '0')) + ';';
  // v0.9.1821: the sets tab belongs to the era being browsed — say so, or a
  // component number shared with another maker draws the other maker's name.
  const _setPrefer = (typeof _currentEra !== 'undefined' && _currentEra && _currentEra !== 'all') ? { era: _currentEra } : null;
  s.items.forEach(n => {
    // Look up the item name from master data for a richer chip
    const master = findMaster(n, '', _setPrefer);
    const label = master ? (master.roadName || master.description || master.itemType || '') : '';
    const chip = document.createElement('div');
    chip.style.cssText = 'display:flex;flex-direction:column;background:var(--surface2);border:1px solid var(--border);border-radius:7px;padding:0.3rem 0.55rem;cursor:default';
    chip.innerHTML =
      '<span style="font-family:var(--font-mono);font-size:0.78rem;font-weight:700;color:var(--t-orange)">' + n + '</span>'
      + (label ? '<span style="font-size:0.65rem;color:var(--text-dim);margin-top:1px">' + label + '</span>' : '');
    chipsWrap.appendChild(chip);
  });
  box.appendChild(chipsWrap);

  // ── Alternate items (if any) ──
  if (s.alts && s.alts.length) {
    const altHdr = document.createElement('div');
    altHdr.style.cssText = 'font-size:0.68rem;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:var(--text-dim);margin:0.9rem 0 0.4rem';
    altHdr.textContent = 'Alternate / Optional Items';
    box.appendChild(altHdr);
    const altWrap = document.createElement('div');
    altWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:0.3rem;margin-bottom:' + (s.notes ? '0.9rem' : '0') + ';';
    s.alts.forEach(n => {
      const chip = document.createElement('span');
      chip.style.cssText = 'font-family:var(--font-mono);font-size:0.75rem;padding:2px 7px;border-radius:5px;border:1px dashed var(--border);color:var(--text-dim)';
      chip.textContent = n;
      altWrap.appendChild(chip);
    });
    box.appendChild(altWrap);
  }

  // ── Notes ──
  if (s.notes) {
    const notesHdr = document.createElement('div');
    notesHdr.style.cssText = 'font-size:0.68rem;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:var(--text-dim);margin:0.9rem 0 0.35rem';
    notesHdr.textContent = 'Notes';
    box.appendChild(notesHdr);
    const notesEl = document.createElement('div');
    notesEl.style.cssText = 'font-size:0.85rem;color:var(--text);line-height:1.6;font-style:italic';
    notesEl.textContent = s.notes;
    box.appendChild(notesEl);
  }

  // ── Footer action ──
  const footer = document.createElement('div');
  footer.style.cssText = 'margin-top:1.25rem;padding-top:0.9rem;border-top:1px solid var(--border);display:flex;gap:0.5rem;justify-content:flex-end';

  // Add to Collection button (always shown)
  const collBtn = document.createElement('button');
  collBtn.textContent = '+ Add to Collection';
  collBtn.style.cssText = 'padding:0.45rem 0.9rem;border-radius:7px;border:1.5px solid var(--accent);background:rgba(240,80,8,0.1);color:var(--t-accent);font-family:var(--font-body);font-size:0.82rem;font-weight:600;cursor:pointer';
  collBtn.onclick = () => { overlay.remove(); addSetToCollection(s.setNum, s.setName || ''); };
  footer.appendChild(collBtn);

  // Add to Want List button
  const alreadyWanted = !!state.wantData[s.setNum + '|'];
  if (!alreadyWanted) {
    const wantBtn = document.createElement('button');
    wantBtn.textContent = '+ Want List';
    wantBtn.style.cssText = 'padding:0.45rem 0.9rem;border-radius:7px;border:1.5px solid #2ecc71;background:rgba(46,204,113,0.12);color:var(--t-green);font-family:var(--font-body);font-size:0.82rem;font-weight:600;cursor:pointer';
    wantBtn.onclick = () => { overlay.remove(); addSetToWantList(s.setNum, s.setName || ''); };
    footer.appendChild(wantBtn);
  } else {
    const wantedLbl = document.createElement('span');
    wantedLbl.style.cssText = 'font-size:0.8rem;color:var(--text-dim);align-self:center';
    wantedLbl.textContent = '✓ On Want List';
    footer.appendChild(wantedLbl);
  }
  const doneBtn = document.createElement('button');
  doneBtn.textContent = 'Close';
  doneBtn.style.cssText = 'padding:0.45rem 0.9rem;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--text-mid);font-family:var(--font-body);font-size:0.82rem;cursor:pointer';
  doneBtn.onclick = () => overlay.remove();
  footer.appendChild(doneBtn);
  box.appendChild(footer);

  overlay.appendChild(box);
  document.body.appendChild(overlay);
  // v0.9.1790: BackStack is wired by rrDismissGuard above — one place, not two.
}


function _dismissDisclaimer() {
  _prefSet('lv_show_disclaimer', 'false');
  _applyDisclaimerPref();
  // Keep prefs toggle in sync if prefs page is open
  const tog = document.getElementById('ptog-disclaimer');
  if (tog) tog.checked = false;
}

function _applyDisclaimerPref() {
  const show = _prefGet('lv_show_disclaimer', 'true') === 'true';
  const d1 = document.getElementById('disclaimer-browse');
  const d2 = document.getElementById('disclaimer-sets');
  if (d1) d1.style.display = show ? 'flex' : 'none';
  if (d2) d2.style.display = show ? 'flex' : 'none';
}

function _buildContactModal() {
  if (document.getElementById('contact-modal')) return;
  var d = document.createElement('div');
  d.id = 'contact-modal';
  d.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:10000;align-items:center;justify-content:center;padding:1.25rem';
  d.innerHTML =
    '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:420px;width:100%;padding:1.75rem;position:relative">' +
      '<button aria-label="Close" onclick="document.getElementById(\'contact-modal\').style.display=\'none\';if(window.BackStack)BackStack.pop(\'contact-modal\')" style="position:absolute;top:0.75rem;right:0.75rem;background:none;border:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer">&#x2715;</button>' +
      '<div style="font-family:var(--font-head);font-size:1.2rem;color:var(--t-accent);margin-bottom:0.4rem">&#x1F4EC; Contact Us</div>' +
      '<p style="font-size:0.88rem;color:var(--text);line-height:1.65;margin-bottom:1rem">' +
        'Found an error in the catalog or set list? Have a suggestion? We\'d love to hear from you.' +
      '</p>' +
      '<a href="mailto:' + ADMIN_EMAIL + '" data-contact-email="1" onclick="return rrContactEmail()" style="display:inline-flex;align-items:center;gap:0.5rem;padding:0.6rem 1.1rem;border-radius:8px;background:var(--accent);color:white;font-family:var(--font-body);font-size:0.88rem;font-weight:600;text-decoration:none">' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>' +
        'Send an Email' +
      '</a>' +
      // 2026-12-05 (giftbob): the address itself, with Copy — works on any computer, whatever its mail
      '<div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-top:0.7rem;font-size:0.85rem;color:var(--text)">' +
        '<span>' + _contactW('addressLabel') + ' <span data-contact-address="1" style="font-weight:600">' + ADMIN_EMAIL + '</span></span>' +
        '<button class="rr-btn rr-btn--quiet" data-contact-copy="1" onclick="rrContactCopy()" style="padding:0.2rem 0.6rem;min-height:32px">' + _contactW('copy') + '</button>' +
      '</div>' +
      // a computer that DOES have a mail program set up (Apple Mail, Outlook) keeps that door too
      '<div style="font-size:0.8rem;margin-top:0.45rem"><a href="mailto:' + ADMIN_EMAIL + '" data-contact-mailapp="1" style="color:var(--t-link)">' + _contactW('mailApp') + '</a></div>' +
      '<p style="font-size:0.75rem;color:var(--text-dim);margin-top:1rem;line-height:1.5">' +
        'This is a community resource for all Lionel and toy-train collectors. We appreciate every correction and suggestion.' +
      '</p>' +
    '</div>';
  // v0.9.1791: the backdrop close is gone — Back is already wired for this one.
  document.body.appendChild(d);
}

// ── 2026-12-05 (giftbob, customer Bob on Windows: "I clicked on contact, then
// send an email. Nothing happened.") ── "Send an Email" was only a mailto:
// link, which does nothing on a computer with no mail program set up (Bob
// reads his mail in the browser). On a computer it now opens THE web email
// page (rrWebMailUrl, gift-list.js — the same page the gift list's Email
// opens, which worked for him), addressed to us. A phone or tablet keeps the
// mailto: link — its own mail app opens. The words: RR_CONTACT (config.js).
function _contactW(k) { try { return String((RR_CONTACT && RR_CONTACT[k]) || ''); } catch (e) { return ''; } }
function rrContactEmail() {
  var handheld = false;
  try { handheld = typeof rrIsHandheld === 'function' && !!rrIsHandheld(); } catch (e) {}   // the DEVICE (config.js), never the window's width
  if (handheld || typeof window.rrWebMailUrl !== 'function') return true;   // let the mailto: link do its job
  try { window.open(window.rrWebMailUrl({ to: ADMIN_EMAIL, subject: _contactW('subject') }), '_blank', 'noopener'); } catch (e) {}
  return false;
}
function rrContactCopy() {
  var said = function (ok) { if (typeof showToast === 'function') showToast(ok ? _contactW('copied') : ADMIN_EMAIL, ok ? 3000 : 8000); };
  try { navigator.clipboard.writeText(ADMIN_EMAIL).then(function () { said(true); }, function () { said(false); }); } catch (e) { said(false); }
}
if (typeof window !== 'undefined') { window.rrContactEmail = rrContactEmail; window.rrContactCopy = rrContactCopy; }

function showContactModal() {
  _buildContactModal();
  const m = document.getElementById('contact-modal');
  if (m) {
    m.style.display = 'flex';
    // v0.9.805 TODO-012: device Back hides this pop-up (it toggles display
    // instead of removing itself, so it can't use BackStack.wire()).
    if (window.BackStack) BackStack.push('contact-modal', function () { m.style.display = 'none'; });
  }
}


// ══════════════════════════════════════════════════════════════════
// UPGRADE LIST
// ══════════════════════════════════════════════════════════════════

// Strip the internal [grp:xxx] marker from a notes string before display.
// Loader normally parses it out and stores it as entry.groupId, but cached
// state from before that fix can still carry the marker. Defensive cleanup.
function _wlStripGrp(notes) {
  if (!notes) return '';
  return String(notes).replace(/^\[grp:[^\]]+\]\s*/, '');
}
if (typeof window !== 'undefined') window._wlStripGrp = _wlStripGrp;

// ── Want/Upgrade list: sortable headers (Session 162+) ──
// ── THE HEADER LIVES HERE, not in index.html ──────────────────────────────
// _renderWuHeader() overwrites #upgrade-table thead from this array on every
// render, so the <th> markup in index.html is only the pre-render fallback.
// v0.9.1348 learned this the hard way: the two new columns were added to the
// HTML, every file-reading test passed, and the LIVE page still drew an
// 8-column header over 10-column rows. If you add a column, add it HERE, add
// its <td> to BOTH branches of buildUpgradePage, and widen the colspans.
var _WU_COLS = [
  { col: 'num',      label: 'Item #' },
  { col: 'road',     label: 'Road Name' },
  { col: 'variation', label: 'Var.' },
  // v0.9.1350: without a width this column was allotted 80px by the table's
  // auto layout — NARROWER than "Var." beside it — so the description wrapped
  // to six lines and rows stood 115px tall. Fixed width on the header plus
  // one-line ellipsis on the cell; the full text is one tap away in the popup.
  { col: 'vardesc',  label: 'Var. Desc.', title: 'Variation description', noSort: true },   // R7: widths live in app.css by data-col
  { col: 'mfr',      label: 'Mfr.', title: 'Manufacturer' },   // R7: short enough never to be cut (was "MANUFACTU")
  { col: 'type',     label: 'Type' },   // 2026-12-04 (wanttype): THE row Type (_wuTypeText) — the Type filter matches the same
  { col: 'cond',    label: 'Target', title: 'Condition target' },   // R7: was cut to "CONDITION T/"
  { col: 'priority', label: 'Priority' },
  { col: 'price',    label: 'Max Price' },
  { col: 'notes',    label: 'Notes', noSort: true }
];
// 2026-12-03 (linknumtype): THE number a Want/Upgrade row shows and sorts by — a
// catalog item's number; an own item's store number (blank when it has none: its
// code is never shown).
function _wuNumText(u) {
  if (typeof rrWantIsOwn === 'function' && rrWantIsOwn(u)) return String((u && u.storeNum) || '').trim();
  return String((u && u.itemNum) || '');
}
// 2026-12-04 (wanttype, [stated] Brad 09:42 CT "we dont show type here on the
// columns" → 10:05 CT "yes" → 10:22 CT "yes" to ONE list of types): THE type
// group a Want/Upgrade row is in — the Type column shows it, the Type heading
// sorts by it, and the Type filter matches it, so the three can never disagree.
// The groups are My Collection's (type-groups.js TYPE_BUCKETS). An own item: the
// Type he picked (_alTypeOk). A catalog item: its catalog row's group
// (getTypeBucket — the row found WITH the entry, findMaster, never a number
// alone); a set number with no catalog row: Set.
// (review 2026-12-04) worked out ONCE per row per draw: buildUpgradePage starts a
// fresh memo, so the choices, the filter, the cell and the sort all read one answer.
var _wuTypeMemo = null;
function _wuTypeGroup(u) {
  if (!u) return '';
  if (_wuTypeMemo && _wuTypeMemo.has(u)) return _wuTypeMemo.get(u);
  var g = '';
  if (typeof rrWantIsOwn === 'function' && rrWantIsOwn(u)) g = _alTypeOk(u.itemType);
  else {
    var m = u._master || ((typeof findMaster === 'function') ? findMaster(u.itemNum, '', u) : null);
    try { g = (m && typeof getTypeBucket === 'function') ? String(getTypeBucket(m) || '') : ''; } catch (e) { g = ''; }
    if (!g && !m && _wuIsSetNum(u)) g = 'Set';
  }
  if (_wuTypeMemo) _wuTypeMemo.set(u, g);
  return g;
}
function _wuIsSetNum(u) {
  return !!(u && typeof state !== 'undefined' && state && Array.isArray(state.setData) && state.setData.some(function (s) { return s && s.setNum === u.itemNum; }));
}
function _wuTypeText(u) { var g = _wuTypeGroup(u); return g ? rrTypeGroupLabel(g) : ''; }
if (typeof window !== 'undefined') { window._wuTypeText = _wuTypeText; window._wuTypeGroup = _wuTypeGroup; }
// The Type filter's choices: the groups the list has (My Collection's order; a
// catalog word that is no group, e.g. "MOW Car", after them A–Z — the column shows
// it, so the filter offers it), plus the one picked even when nothing is left in
// it — drawn only when they change.
function _wuPaintTypeChoices(sel, rows, cur) {
  if (!sel) return;
  var have = {};
  (rows || []).forEach(function (u) { var g = _wuTypeGroup(u); if (g) have[g] = 1; });
  if (cur) have[cur] = 1;
  var B = _rrTypeGroups(), known = {};
  B.forEach(function (b) { if (b) known[b.id] = 1; });
  var extra = Object.keys(have).filter(function (g) { return !known[g]; }).sort(function (a, b) { return a.localeCompare(b); });
  var opts = [['', 'All Types']].concat(B.filter(function (b) { return b && have[b.id]; }).map(function (b) { return [b.id, rrTypeGroupLabel(b.id)]; }))
    .concat(extra.map(function (g) { return [g, g]; }));
  var sig = opts.map(function (o) { return o[0]; }).join('|');
  if (sel.getAttribute('data-wu-types') !== sig) {
    sel.innerHTML = opts.map(function (o) { return '<option value="' + rrEsc(o[0]) + '">' + rrEsc(o[1]) + '</option>'; }).join('');
    sel.setAttribute('data-wu-types', sig);
  }
  if (sel.value !== cur) sel.value = cur;
}
function _wuSortVal(u, col) {
  if (col === 'type') { var _t = _wuTypeText(u).toLowerCase(); return _t || '\uffff'; }   // wanttype: a row with no Type sorts last
  if (col === 'num') { var _n = _wuNumText(u); if (!_n) return Number.MAX_SAFE_INTEGER; return parseInt(String(_n).replace(/[^0-9]/g, '')) || 0; }   // addlink: an own item with no number sorts last; linknumtype: with its store number, among the rest
  if (col === 'road') { if (typeof rrWantIsOwn === 'function' && rrWantIsOwn(u)) return String(u.name).toLowerCase(); var m = rrOwnWords((typeof findMaster === 'function' ? findMaster(u.itemNum, '', u) : null) || {}, u); return (m.roadName || '').toLowerCase(); }   // addlink: an own item sorts by its name
  // v0.9.1348: Var. is sortable and sorts NUMERICALLY where it can — variation
  // numbers are 1, 2, 10, and a string sort would put 10 between 1 and 2.
  if (col === 'variation') return parseFloat(String(u.variation || '').replace(/[^0-9.]/g, '')) || 0;
  if (col === 'mfr') return (u.manufacturer || '').toLowerCase();
  if (col === 'cond') return parseFloat(u.targetCondition) || 0;
  if (col === 'priority') { var o = { High: 0, Medium: 1, Low: 2 }; return (o[u.priority] != null ? o[u.priority] : 1); }
  if (col === 'price') return parseFloat(u._pairPrice || u.expectedPrice || u.maxPrice) || 0;   // 2026-11-27 (upgradesets3): a set sorts by the price it shows
  return '';
}
// 2026-11-25 (wantsets): a set row reads like My Collection's — the lead's
// number, then "🔗 AA SET · 2 pieces" (browse.js, the collection row's tag,
// same size and colour), the pieces named in its tooltip.
function _wuItemNumHTML(u) {
  // 2026-12-02 (addlink): an own item's number is a code the app made — never shown
  if (typeof rrWantIsOwn === 'function' && rrWantIsOwn(u)) {
    var _ownTag = '<span class="wu-own-tag" style="font-size:0.72rem;color:var(--text-dim);font-family:var(--font-body)">' + rrEsc(_alW('ownTag')) + '</span>';
    // 2026-12-03 (linknumtype): its store number when it has one, the tag under it
    return _wuNumText(u) ? rrEsc(_wuNumText(u)) + '<br>' + _ownTag : _ownTag;
  }
  var num = String(u.itemNum || '');
  if (u._wantMates && u._wantMates.length) {
    var _lbl = (typeof wantSetLabel === 'function') ? wantSetLabel(u) : 'SET';
    return rrEsc(num) + '<br><span class="wu-set-tag" style="font-size:0.7rem;color:var(--accent3);font-weight:600;font-family:var(--font-body)" title="' + rrEsc('Grouped: ' + [num].concat(u._wantMates).join(' + ')) + '">🔗 ' + rrEsc(_lbl) + '</span>';
  }
  return num;
}
// The price a Want / Upgrade row shows: a set's ONE price (its group price,
// or its separately-added pieces added up) — app.js foldWantEntries works it out.
function _wuPriceOf(u, isWant) {
  // 2026-11-27 (upgradesets3): an Upgrade set's price is worked out in ONE
  // place too — foldWantEntries (a set saved whole: its one price; pieces
  // priced one by one: added up). This used to add the pieces up here, which
  // showed a whole set's $300 as $600.
  if (u && u._wantMates && u._pairPrice) return u._pairPrice;
  return isWant ? u.expectedPrice : u.maxPrice;
}
function _renderWuHeader() {
  var thead = document.querySelector('#upgrade-table thead tr');
  if (!thead) return;
  var cs = state._wuSort || {};
  var html = _WU_COLS.map(function(c) {
    var extra = c.th ? (';' + c.th) : '';
    if (c.noSort) return '<th data-col="' + c.col + '" style="' + extra.replace(/^;/, '') + '"' + (c.title ? ' title="' + c.title + '"' : '') + '>' + c.label + '</th>';
    var arrow = (cs.col === c.col) ? (cs.dir === 'desc' ? ' \u25BC' : ' \u25B2') : '';
    return '<th data-col="' + c.col + '" onclick="_wuSortBy(\'' + c.col + '\')" style="cursor:pointer' + extra + '" title="Sort by ' + (c.title || c.label) + '">' + c.label + arrow + '</th>';
  }).join('');
  html += '<th data-col="actions" style="white-space:nowrap">Actions</th>';
  thead.innerHTML = html;
}
// R7 (2026-11-08): the Want/Upgrade buttons, ONE copy for the card and the
// table row (THE list layout draws them). "✓ Got It" is the one name for "I
// bought it" — a want and an upgrade alike; 📷 and View Mine were two buttons
// for one wish (see your own copy) — View Mine opens its page, photos and all.
// The ⋯ sheet's key: the ENTRY — its copy for an upgrade, its number + variation +
// row for a want (two wants added before a reload both have row 0).
function _wuSheetKey(u) {
  return 'wu|' + (u.listType || '') + '|' + (u.inventoryId || ((u.itemNum || '') + '|' + (u.variation || '') + '|' + (u.row || 0)));
}
// 2026-11-25 (upgradesets): the store keys of the pieces folded into an Upgrade
// row (a set), joined for an onclick string. Blank for a single piece.
function _wuMateKeys(u) {
  return ((u && u._mateRows) || []).map(function (m) { return _ugEntryKey(m); }).filter(Boolean).join('|');
}
function _wuMain(u, isWant) {
  return { label: RR_LIST_LAYOUT.gotIt, tone: 'green', cls: isWant ? 'row-add-collection' : '',
           call: isWant ? "moveWantToCollection('" + rrJsArg(u.itemNum) + "','" + rrJsArg(u.variation || '') + "')"
                        : "upgradeGotIt('" + rrJsArg(_ugEntryKey(u)) + "','" + rrJsArg(_wuMateKeys(u)) + "')" };   // 2026-11-25 (upgradesets): a set — every piece
}
function _wuMenu(u, isWant, name) {
  return [
    !isWant ? { label: RR_LIST_LAYOUT.viewMine, run: function () { _upgradeViewMine(_ugEntryKey(u)); } } : null,
    // 2026-12-02 (addlink): the store page an item was added from
    (u && u.link && /^https?:\/\//i.test(u.link)) ? { label: _alW('storePage'), run: function () { try { window.open(u.link, '_blank', 'noopener'); } catch (e) {} } } : null,
    // (review finding 7) an own item opens its store page on a tap, so its edit lives here
    (isWant && typeof rrWantIsOwn === 'function' && rrWantIsOwn(u)) ? { label: _alW('edit'), run: function () { rrAddLinkEdit(u.itemNum + '|' + (u.variation || '')); } } : null,
    { label: RR_LIST_LAYOUT.ebay, run: function () { wantFindOnEbay(u.itemNum, name || '', u.variation || ''); } },
    { label: RR_LIST_LAYOUT.search, run: function () { wantSearchOtherSites(u.itemNum, name || '', u.variation || ''); } },
    { label: RR_LIST_LAYOUT.remove, danger: true, run: isWant
        ? function () { removeWantItem(u.itemNum, u.variation || '', u.row, u._mateRows); }   // 2026-11-25 (wantsets): a set — every piece
        : function () { removeUpgradeItemAsk(_ugEntryKey(u), _wuMateKeys(u)); } }   // 2026-11-25 (upgradesets): a set — every piece
  ];
}
function _wuSortBy(col) {
  var cs = state._wuSort;
  if (cs && cs.col === col) { cs.dir = (cs.dir === 'asc') ? 'desc' : 'asc'; }
  else { state._wuSort = { col: col, dir: 'asc' }; }
  buildUpgradePage();
}
if (typeof window !== 'undefined') { window._wuSortBy = _wuSortBy; window._renderWuHeader = _renderWuHeader; window._wuNumText = _wuNumText; }

// ── v0.9.1348 — ONE resolver per fact, for the Want/Upgrade variation cell ──
// The Want List page and the Want/Upgrade page each used to derive "which
// catalog row is this variation" their own way; that divergence is how the
// duplicate-2321 bugs happened. The phone branch and the desktop branch of
// buildUpgradePage now share these four, so they cannot drift apart.
function _wuVarMaster(u) {
  if (typeof rrWantIsOwn === 'function' && rrWantIsOwn(u)) return null;   // 2026-12-02 (addlink): an own item has no catalog row
  // Variation-AWARE, unlike the Road Name lookup. A bare number lookup here
  // would return the first row that happens to share the number — the exact
  // class behind "research opened Atlas instead of Lionel". Pass the
  // variation AND the entry so findMaster can disambiguate era/maker.
  if (u && u._master) return u._master;   // v0.9.1871: an entry that carries its catalog row (a tour sample) is drawn from it — never looked up by number
  return (typeof findMaster === 'function') ? findMaster(u.itemNum, u.variation || '', u) : null;
}
function _wuVarDesc(u, m) {
  // v0.9.1920 (Brad, booth camera list): with NO variation picked, findMaster
  // still hands back some row for the number, and that row's variation text was
  // shown as if that variation had been chosen (6464-100 read "clear shell
  // painted orange"). No variation → no variation description — the same rule
  // app.js _lookupMasterVarDesc uses for collection rows. Desktop + phone share this.
  if (!u || String(u.variation || '').trim() === '') return '';
  var vm = (m === undefined) ? _wuVarMaster(u) : m;
  return vm ? (vm.varDesc || vm.variationDesc || '') : '';
}
// 2026-12-04 (wanttype, [stated] Brad 10:22 CT "please check the other filters
// too" → 11:04 CT "yes"): the Want list's Search also reads what the row SHOWS
// beyond its number and road name — the maker (Mfr.), the Type column's words
// (the group's label and its full name: "steam" and "locomotive" both find a
// Steam row) and the variation description. Lower case, one string.
function _wuSearchMore(u) {
  if (!u) return '';
  var g = _wuTypeGroup(u);
  return [u.manufacturer || '', g, g ? rrTypeGroupLabel(g) : '', _wuVarDesc(u)].join(' \u0001 ').toLowerCase();
}
function _wuDescKeyFor(u) {
  // Identity, never position. inventoryId when the entry has one (upgrade
  // entries do), composite otherwise (want wishes do not).
  return 'wu|' + (u.inventoryId || ((u.itemNum || '') + '|' + (u.variation || ''))) + '|' + (u.listType || '');
}
function _wuRegisterDesc(u, m, varDesc, title) {
  var vm = (m === undefined) ? _wuVarMaster(u) : m;
  if (!vm && !varDesc) return;
  window._wantDescs = window._wantDescs || {};
  window._wantDescs[_wuDescKeyFor(u)] = {
    title: title || u.itemNum,
    varDesc: varDesc || '',
    fullDesc: vm ? (vm.description || '') : '',
    refLink: vm ? ((typeof window.cottAnchorUrl === 'function')
      ? window.cottAnchorUrl(vm.refLink || '', u.itemNum, window.cottRowWords ? window.cottRowWords(vm) : '', u.variation || '')
      : (vm.refLink || '')) : ''
  };
}
if (typeof window !== 'undefined') {
  window._wuVarMaster = _wuVarMaster;
  window._wuVarDesc = _wuVarDesc;
  window._wuDescKeyFor = _wuDescKeyFor;
  window._wuRegisterDesc = _wuRegisterDesc;
}

function buildUpgradePage() {
  // Combined Want/Upgrade page (Session 161+). state._wishlistFilter controls
  // which slice is shown: 'all' (default) | 'want' | 'upgrade'. Pull entries
  // from BOTH state.wantData and state.upgradeData, tag with listType.
  // 2026-11-08 (R7 listlayout): cards on a phone, a tablet, or a window too narrow for the table — THE list layout below decides
  const isMobile = rrListAsCards('upgrade');
  const _uq = (state._upgradeSearch || '').toLowerCase();
  const _sort = state._upgradeSort || 'priority';
  const _up = state._upgradePriority || '';
  const _wf = state._wishlistFilter || 'all';
  // v0.9.1348 (Brad): era + type filters, carried over from the retired Want
  // List page along with the rule that made them safe. See the era block in
  // the filter below — this is NOT a plain equality test, and it must not
  // become one.
  const _ue = state._upgradeEra || '';
  // 2026-12-04 (wanttype): the Type filter's pick
  _wuTypeMemo = (typeof WeakMap === 'function') ? new WeakMap() : null;   // review: one Type per row per draw
  const _ut = String(state._upgradeType || '');   // a choice from the filter below: a group id, or a catalog word that is no group (kept for this session only)
  // Sync dropdowns with state
  const _upEl = document.getElementById('upgrade-priority-filter');
  if (_upEl && _upEl.value !== _up) _upEl.value = _up;
  const _ueEl = document.getElementById('upgrade-era-filter');
  if (_ueEl && _ueEl.value !== _ue) _ueEl.value = _ue;
  const _utEl = document.getElementById('upgrade-type-filter');   // wanttype: its choices are drawn below, from the list
  // Sync filter dropdown with state
  var _wfDrop = document.getElementById('wishlist-filter-dropdown');
  if (_wfDrop && _wfDrop.value !== _wf) _wfDrop.value = _wf;
  // The Gift list button (gift-list.js) — owner-only beta; draws nothing for anyone else.
  if (typeof rrGiftPaintButton === 'function') rrGiftPaintButton();
  // 2026-12-02 (addlink): the "Add from a link" button's words come from RR_ADD_LINK (index.html holds a fallback)
  try { var _alBtn = document.getElementById('add-link-btn'); if (_alBtn && _alW('button')) _alBtn.textContent = _alW('button'); } catch (eAL) {}

  const wantTotal = Object.keys(state.wantData || {}).length;
  const upgradeTotal = Object.keys(state.upgradeData || {}).length;
  const totalCount = wantTotal + upgradeTotal;

  // Share-mode setup (Session 161+): use window._shareMode/_shareSource
  // explicitly so the closure can't shadow either reference.
  const _wuInShare = !!(window._shareMode && window._shareSource === 'upgrade');
  if (typeof console !== 'undefined' && console.log) {
    console.log('[buildUpgradePage] _wuInShare =', _wuInShare,
      'window._shareMode =', window._shareMode,
      'window._shareSource =', window._shareSource);
  }
  if (_wuInShare) {
    window._shareDataMap = window._shareDataMap || {};
  }

  // Build merged entries list. Each entry carries listType for downstream rendering.
  const _collect = [];
  if (_wf === 'all' || _wf === 'upgrade') {
    Object.values(state.upgradeData || {}).forEach(u => _collect.push(Object.assign({}, u, { listType: 'Upgrade' })));
  }
  if (_wf === 'all' || _wf === 'want') {
    Object.values(state.wantData || {}).forEach(w => _collect.push(Object.assign({}, w, { listType: 'Want' })));
  }
  // 2026-12-04 (wanttype): the Type filter offers the groups on the whole list (Want and Upgrade)
  _wuPaintTypeChoices(_utEl, Object.values(state.wantData || {}).concat(Object.values(state.upgradeData || {})), _ut);

  let entries = _collect.filter(u => {
    // Era filter — v0.9.839 (TODO-014, Brad's airplane test): with the catalog
    // not loaded (offline) this filter rejected EVERYTHING and the want list
    // showed empty despite the data sitting right there in the snapshot.
    // No catalog = no era filtering; show the list.
    // 2026-12-02 (addlink): an own item has no catalog era — like the period rule below, unknown stays visible
    if (!(typeof rrWantIsOwn === 'function' && rrWantIsOwn(u)) && typeof _isInCurrentEra === 'function' && state.masterData && state.masterData.length > 0 && !_isInCurrentEra(u.itemNum)) return false;
    // Priority filter
    if (_up && (u.priority || 'Medium') !== _up) return false;
    // v0.9.1348 — period filter, moved here from the Want List page WITH the
    // rule that makes it safe: hide only on a KNOWN mismatch. Two kinds of
    // row have no period at all — a maker that spans periods with no printed
    // year (Marx, Other O), and anything hand-typed that never matched the
    // catalog. Testing `_wPeriod !== _ue` directly would drop both from every
    // period, and for a want the user typed in themselves that is the worst
    // case: they put it on the list and then cannot find it. Unknown stays
    // visible, on purpose. Do not "tidy" this into an equality check.
    const _uOwn = (typeof rrWantIsOwn === 'function') && rrWantIsOwn(u);   // addlink: an own item is never looked up
    if (_ue && !_uOwn && typeof _itemEraPeriod === 'function') {
      const _uMaster = (typeof findMaster === 'function') ? findMaster(u.itemNum, '', u) : null;
      const _uPeriod = _uMaster ? _itemEraPeriod(_uMaster) : null;
      if (_uPeriod && _uPeriod !== _ue) return false;
    }
    // Type filter — 2026-12-04 (wanttype): THE row's type group (_wuTypeGroup), the
    // one the Type column shows (a set number with no catalog row is a Set there —
    // review 2026-12-04: never a set by its number alone when a catalog row says otherwise).
    if (_ut && _wuTypeGroup(u) !== _ut) return false;
    if (_uq) {
      const master = _uOwn ? {} : rrOwnWords(findMaster(u.itemNum, '', u) || {}, u);
      if (!(!_uOwn && (u.itemNum||'').toLowerCase().includes(_uq))
        && !(master.roadName||'').toLowerCase().includes(_uq)
        && !_wlStripGrp(u.notes||'').toLowerCase().includes(_uq)
        && !String(u.name || '').toLowerCase().includes(_uq)
        && !(_uOwn && String(u.storeNum || '').toLowerCase().includes(_uq))   // addlink: an own item's name; linknumtype: its store number
        && !_wuSearchMore(u).includes(_uq)) return false;   // wanttype: the maker, the Type, the variation description
    }
    return true;
  });

  const priorityOrder = { High: 0, Medium: 1, Low: 2 };
  if (state._wuSort && state._wuSort.col) {
    var _wc = state._wuSort.col, _wd = (state._wuSort.dir === 'desc') ? -1 : 1;
    // v0.9.1348: 'variation' returns a NUMBER from _wuSortVal, so it must be
    // listed here too — otherwise it is compared with localeCompare and 10
    // sorts between 1 and 2. A column added to _wuSortVal's numeric side and
    // not to this line is silently sorted as text.
    var _wnum = (_wc === 'num' || _wc === 'cond' || _wc === 'priority' || _wc === 'price' || _wc === 'variation');
    entries.sort(function(a, b) {
      var va = _wuSortVal(a, _wc), vb = _wuSortVal(b, _wc), r;
      if (_wnum) r = va - vb; else r = String(va).localeCompare(String(vb), undefined, { numeric: true });
      if (r === 0) r = (a.itemNum || '').localeCompare(b.itemNum || '', undefined, { numeric: true });
      return r * _wd;
    });
  } else if (_sort === 'priority') {
    entries.sort((a, b) => (priorityOrder[a.priority]??1) - (priorityOrder[b.priority]??1));
  } else if (_sort === 'condition') {
    entries.sort((a, b) => {
      const getC = u => { const pd = Object.values(state.personalData).find(p => p.owned && rrSameNum(p.itemNum, u.itemNum) && rrSameVar(p.variation, u.variation)); return pd && pd.condition ? parseInt(pd.condition) : 99; };
      return getC(a) - getC(b);
    });
  } else if (_sort === 'mfr') {
    // 2026-12-03 (linknumtype): Sort: Mfr. — the maker the Mfr. column shows, then the number
    entries.sort((a, b) => String(a.manufacturer || '').toLowerCase().localeCompare(String(b.manufacturer || '').toLowerCase())
      || _wuNumText(a).localeCompare(_wuNumText(b), undefined, { numeric: true }));
  } else {
    // linknumtype: THE number each row shows (an own item's store number); a row with none goes last
    entries.sort((a, b) => { const na = _wuNumText(a), nb = _wuNumText(b); if (!na || !nb) return (!na) - (!nb); return na.localeCompare(nb, undefined, { numeric: true }); });
  }

  // Group engine + its tender into ONE row using the catalog partner map.
  // The tender entry is absorbed into the locomotive entry (same list type).
  // 2026-11-08 (R7, Brad's "Showing 4 of 5" with every filter on All): the count
  // beside the filters compared the FOLDED rows with the UNFOLDED total, so a
  // paired 2245-P + 2245C read as one hidden item. The total is now folded by
  // this SAME function (on copies), so the two sides count the same way.
  // 2026-11-25 (wantsets, [stated] Brad 11:39 CT "it should just be one row
  // like the my collection"): the page's own fold is retired — it never folded
  // the second A unit, so an AA set drew two rows with the pair's price on
  // each, and the "items" count disagreed with the menu count. THE fold is
  // app.js foldWantEntries (sets saved together by their group, pieces added
  // separately by the catalog), run on the Want rows and the Upgrade rows each
  // on their own — a want never folds into an upgrade. The sorted order stays.
  function _wuFoldPairs(entries) {
    if (typeof foldWantEntries !== 'function') return entries;
    entries.forEach(function (e, i) { e._wuAt = i; });
    var folded = foldWantEntries(entries.filter(function (e) { return e.listType === 'Want'; }))
      .concat(foldWantEntries(entries.filter(function (e) { return e.listType !== 'Want'; })));
    return folded.sort(function (a, b) { return a._wuAt - b._wuAt; });
  }
  const _wuShownRaw = entries.length;   // R7: before folding — did any filter hide something?
  entries = _wuFoldPairs(entries);

  // Update combined wishlist badge (Want + Upgrade total).
  const badge = document.getElementById('nav-wishlist-count');
  if (badge) { const _fc = (typeof wishlistFoldedCount === 'function') ? wishlistFoldedCount() : totalCount; badge.textContent = _fc > 0 ? _fc : '\u2014'; }   // v0.9.722
  // Count display
  const upgradeCountEl = document.getElementById('upgrade-count');
  if (upgradeCountEl) {
    const labelTotal = _wuFoldPairs(_collect.map(function (e) { return Object.assign({}, e); })).length;   // R7: folded the same way as the rows
    upgradeCountEl.textContent = (_wuShownRaw === _collect.length && entries.length === labelTotal)
      ? labelTotal + ' item' + (labelTotal !== 1 ? 's' : '')
      : 'Showing ' + entries.length + ' of ' + labelTotal;
    // v0.9.1024 (Brad, phones): the count also rides in the page title, where
    // the compact phone filter grid hides the in-bar copy — one less row.
    var _wuTitleStats = document.getElementById('upgrade-title-stats');
    if (_wuTitleStats) _wuTitleStats.textContent = '\u00b7 ' + upgradeCountEl.textContent;
  }

  const cardsEl = document.getElementById('upgrade-cards');
  const tableEl = document.getElementById('upgrade-table');
  if (typeof _renderWuHeader === 'function') _renderWuHeader();
  const tbody   = document.getElementById('upgrade-tbody');

  const priorityColor = { High: 'var(--t-accent)', Medium: 'var(--accent2)', Low: 'var(--text-dim)' };

  // v0.9.1871 — the tour's sample rows (config.js rrSampleRows): only on an empty
  // list, only from here on — the badge and the count above are the collector's own —
  // and drawn by the row code below, tagged and inert.
  if (!totalCount && typeof rrSampleRows === 'function') { const _wuSmp = rrSampleRows('want', 0); if (_wuSmp.length) entries = _wuSmp; }

  if (entries.length === 0) {
    // v0.9.1348 — _ue and _ut belong in this test. Without them, filtering by
    // era or type down to nothing told the user "Your want/upgrade list is
    // empty · Add items you're hunting for" — i.e. that their data was GONE,
    // when a dropdown two inches above was simply set. Any new filter added
    // here must be added to this line in the same edit.
    const hasFilters = _uq || _up || _ue || _ut || _wf !== 'all';
    const emptyIcon = hasFilters ? '🔍' : '★';
    const emptyMsg = hasFilters
      ? 'No items match your filters'
      : 'Your want/upgrade list is empty';
    const emptyTip = hasFilters
      ? 'Try adjusting your search or filters'
      : 'Add items you\'re hunting for from My Collection or the catalog';
    const empty = `<div style="text-align:center;padding:3rem 1rem;color:var(--text-dim)"><div style="font-size:2.5rem;margin-bottom:0.5rem">${emptyIcon}</div><p>${emptyMsg}</p><p style="font-size:0.8rem;margin-top:0.5rem">${emptyTip}</p></div>`;
    if (cardsEl) cardsEl.innerHTML = empty;
    // v0.9.1376 — was a typed colspan number standing in for a count.
    // _WU_COLS has nine entries today so it happened to be right; the header
    // is BUILT from _WU_COLS, so adding a column would have drawn a wider
    // header over narrower rows and nothing would have said so. This table has
    // already produced that exact bug once.
    if (tbody) tbody.innerHTML = '<tr><td colspan="' + (_WU_COLS.length + 1) + '" class="ui-empty">' + emptyMsg + '</td></tr>';
    return;
  }

  // R7: the table's frame goes with it — an empty bordered box under the cards otherwise
  const tableWrap = tableEl ? tableEl.closest('.table-wrap') : null;
  if (isMobile) {
    if (tableEl) tableEl.style.display = 'none';
    if (tableWrap) tableWrap.style.display = 'none';
    if (cardsEl) cardsEl.style.display = 'flex';
    cardsEl.innerHTML = entries.map(u => {
      const pd = _wuOwnedCopy(u);   // v0.9.2076: the copy this entry points at (its inventoryId), not the first of the number
      const _wOwn = (typeof rrWantIsOwn === 'function') && rrWantIsOwn(u);   // 2026-12-02 (addlink): an own item — its name, never a lookup
      const master = _wOwn ? null : (u._master || findMaster(u.itemNum, '', u));   // v0.9.1871: a tour sample carries its catalog row
      const name = _wOwn ? String(u.name) : (master ? (rrOwnWords(master, pd).roadName || '') : '');  // Road Name column shows ONLY roadName — itemType fallback removed (was lying about road name)
      // v0.9.1348 — the variation description on phones too. Same four
      // resolvers as the table branch, so the two cannot drift apart; the
      // phone branch missing what the table branch had is exactly how the
      // share-mode hole (v0.9.1151, audit finding 5) happened.
      const _vMasterM = _wuVarMaster(u);
      const _varDescM = _wuVarDesc(u, _vMasterM);
      const _wuDescKeyM = _wuDescKeyFor(u);
      _wuRegisterDesc(u, _vMasterM, _varDescM, name);
      const cond = pd && pd.condition ? parseInt(pd.condition) : null;
      const condClass = cond >= 9 ? 'cond-9' : cond >= 7 ? 'cond-7' : cond >= 5 ? 'cond-5' : cond ? 'cond-low' : '';
      const pColor = priorityColor[u.priority] || 'var(--text-dim)';
      const escVar = (u.variation||'').replace(/'/g,"\\'");
      // R7 (2026-11-08): the card's 📷 box is gone — 📷 View Mine in the ⋯ sheet opens your copy's page, photos and all
      // List Type chip — Want gets sky-blue, Upgrade gets purple.
      const _isWant = u.listType === 'Want';
      const _ltColor = _isWant ? '#3b82f6' : '#8b5cf6';
      const _ltBg    = _isWant ? 'rgba(59,130,246,0.12)' : 'rgba(139,92,246,0.12)';
      const _priceLabel = _isWant ? 'Want: ' : 'Max: ';
      const _priceVal = _wuPriceOf(u, _isWant);   // 2026-11-25 (wantsets): a set shows its ONE price
      // v0.9.1151 (pre-beta audit, finding 5 — a hole in yesterday's 5.3 fix):
      // share mode was wired ONLY into the desktop table branch below, so on a
      // phone the Want/Upgrade cards rendered no checkbox, registered nothing in
      // _shareDataMap, and toggleShareItem returned early — tapping items
      // selected nothing and the bar sat at "0 items selected". The Want page
      // has always done this in BOTH branches; this mirrors it. Same key shape
      // and same nested payload as the table branch, so a selection made on a
      // phone and one made on a desktop are indistinguishable downstream.
      const _wuMKey = _wuInShare ? ('wu-' + (u.inventoryId || ((u.itemNum||'') + '-' + (u.variation||''))) + '-' + (u.listType||'')) : '';
      const _wuMSel = _wuInShare && typeof _shareItems !== 'undefined' && _shareItems[_wuMKey];
      if (_wuInShare) {
        window._shareDataMap = window._shareDataMap || {};
        window._shareDataMap[_wuMKey] = {
          itemNum: _wOwn ? '' : u.itemNum,   // addlink: an own item's made-up number never goes out
          variation: u.variation || '',
          want: Object.assign({}, u, { notes: _wlStripGrp(u.notes || '') }),
          master: _wOwn ? { roadName: String(u.name) } : (master || {}),
          pd: pd || {},
        };
      }
      return `<div${rrSampleAttrs(u)} ${_wuInShare ? `id="share-card-${_wuMKey}" onclick="toggleShareItem('${_wuMKey}')"` : `onclick="_wantViewDetail('${u.itemNum}','${escVar}')"`} style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:0.85rem 1rem;cursor:pointer${_wuMSel ? ';outline:2px solid #2ecc71;background:rgba(46,204,113,0.08)' : ''}">
        <div style="display:flex;align-items:flex-start;gap:0.5rem">
          ${_wuInShare ? `<input type="checkbox" id="share-cb-${_wuMKey}" ${_wuMSel ? 'checked' : ''} onclick="event.stopPropagation();toggleShareItem('${_wuMKey}')" style="width:1.1rem;height:1.1rem;accent-color:#2ecc71;flex-shrink:0;margin-top:0.2rem">` : ''}
          <div style="flex:1;min-width:0">
            <div style="display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap">
              <span style="font-family:var(--font-head);font-size:1.1rem;color:var(--t-accent)">${_wuItemNumHTML(u)}</span>${rrSampleTag(u)}
              ${u.variation ? `<span style="font-size:0.72rem;color:var(--text-dim)">${u.variation}</span>` : ''}
              ${!_isWant ? `<span style="font-size:0.6rem;font-weight:700;color:${_ltColor};background:${_ltBg};border-radius:4px;padding:0.1rem 0.4rem;text-transform:uppercase;letter-spacing:0.05em">${u.listType||'Want'}</span>` : ''}
              <span style="font-size:0.65rem;font-weight:600;color:${pColor};border:1px solid ${pColor};border-radius:4px;padding:0.1rem 0.4rem">${u.priority||'Medium'}</span>
            </div>
            ${name ? `<div style="font-size:0.82rem;color:var(--text);margin-top:0.1rem">${rrEsc(name)}${_wOwn ? '' : rrOwnStar(pd, 'roadName')}</div>` : ''}
            ${(typeof rrCatalogStatusChip === 'function') ? rrCatalogStatusChip(_vMasterM || master, { block: true }) : ''}
            ${_varDescM ? `<div onclick="event.stopPropagation();showWantDesc('${_wuDescKeyM.replace(/'/g, "\\'")}')" style="font-size:0.74rem;color:var(--text-mid);margin-top:0.15rem;border-bottom:1px dashed var(--border);display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${_varDescM.length > 46 ? _varDescM.substring(0, 46) + '…' : _varDescM}</div>` : ''}
            <div style="display:flex;align-items:center;gap:0.5rem;margin-top:0.25rem;flex-wrap:wrap">
              ${!_isWant && cond !== null ? `<span style="font-size:0.75rem"><span class="condition-pip ${condClass}"></span>Mine: ${cond}</span>` : ''}
              ${u.targetCondition ? `<span style="font-size:0.75rem;color:var(--t-purple)">→ Target: ${u.targetCondition}</span>` : ''}
              ${_priceVal ? `<span style="font-size:0.75rem;color:var(--accent2);font-family:var(--font-mono)">${_priceLabel}$${parseFloat(_priceVal).toLocaleString()}</span>` : ''}
            </div>
            ${_wlStripGrp(u.notes) ? `<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.15rem">${rrEsc(_wlStripGrp(u.notes))}</div>` : ''}
          </div>
        </div>
        ${rrListActions({
          key: _wuSheetKey(u),
          title: _wOwn ? name : ((u.itemNum || '') + (name ? ' \u00b7 ' + name : '')),   // addlink: an own item's code is never shown
          main: _wuMain(u, _isWant),
          menu: _wuMenu(u, _isWant, name)
        })}
      </div>`;
    }).join('');
  } else {
    if (tableEl) tableEl.style.display = '';
    if (tableWrap) tableWrap.style.display = '';
    if (cardsEl) cardsEl.style.display = 'none';
    tbody.innerHTML = entries.map((u, idx) => {
      const _isWant = u.listType === 'Want';
      const pd = _isWant ? null : _wuOwnedCopy(u);   // v0.9.2076: the copy this entry points at
      const _wOwn = (typeof rrWantIsOwn === 'function') && rrWantIsOwn(u);   // 2026-12-02 (addlink): an own item — its name, never a lookup
      const master = _wOwn ? null : (u._master || findMaster(u.itemNum, '', u));   // v0.9.1871: a tour sample carries its catalog row
      const name = _wOwn ? String(u.name) : (master ? (rrOwnWords(master, pd).roadName || '') : '');  // Road Name column shows ONLY roadName — itemType fallback removed (was lying about road name)
      // v0.9.1348 — Variation + Variation Description, carried over from the
      // retired Want List page. NOTE the second lookup: `master` above is
      // deliberately variation-blind (it feeds the Road Name column), but a
      // variation DESCRIPTION must come from the row for THIS variation or it
      // describes the wrong item — the number-only first-find class, killed
      // six times already. Pass the variation and the owned row.
      const _vMaster = _wuVarMaster(u);
      const _varDesc = _wuVarDesc(u, _vMaster);
      // Key the description popup by IDENTITY, never by array position. This
      // list is want + upgrade MERGED, so an index here means something
      // different than it did on the Want List page — the same array-index
      // identity bug already logged against sell.js.
      const _wuDescKey = _wuDescKeyFor(u);
      _wuRegisterDesc(u, _vMaster, _varDesc, name);
      const _shortVar = _varDesc.length > 30 ? _varDesc.substring(0, 30) + '…' : _varDesc;
      const _wuVarCell = _varDesc
        ? `<span style="cursor:pointer;border-bottom:1px dashed var(--border);color:var(--text-mid)" onclick="event.stopPropagation();showWantDesc('${_wuDescKey.replace(/'/g, "\\'")}')">${_shortVar}</span>`
        : '<span class="text-dim">—</span>';
      const cond = pd && pd.condition ? parseInt(pd.condition) : null;
      const condClass = cond >= 9 ? 'cond-9' : cond >= 7 ? 'cond-7' : cond >= 5 ? 'cond-5' : cond ? 'cond-low' : '';
      const pColor = priorityColor[u.priority] || 'var(--text-dim)';
      const _ltColor = _isWant ? '#3b82f6' : '#8b5cf6';
      const _ltBg    = _isWant ? 'rgba(59,130,246,0.12)' : 'rgba(139,92,246,0.12)';
      const _priceVal = _wuPriceOf(u, _isWant);   // 2026-11-25 (wantsets): a set shows its ONE price
      // Share-mode: unique key + register in _shareDataMap.
      // v0.9.924: per-copy share key — upgrade entries carry inventoryId, so
      // two copies of the same item on the upgrade list select independently.
      // Want wishes (no inventoryId) keep the composite fallback.
      const _wuShareKey = _wuInShare ? ('wu-' + (u.inventoryId || ((u.itemNum||'') + '-' + (u.variation||''))) + '-' + (u.listType||'')) : '';
      const _wuSelected = _wuInShare && typeof _shareItems !== 'undefined' && _shareItems[_wuShareKey];
      if (_wuInShare) {
        // v0.9.1150 (beta punch list 5.3): this registered a FLAT object —
        // listType/priority/notes/price at the top level — while every consumer
        // in share.js reads a NESTED shape (it.master / it.pd / it.want / it.fs,
        // share.js:334-337). Nothing matched, so a shared Want or Upgrade item
        // arrived as an item number and an otherwise empty card. Register the
        // same nested shape the Want page already uses (app-pages.js:1068).
        // Notes keep their group marker stripped — that marker is bookkeeping,
        // not something a recipient should ever see.
        window._shareDataMap[_wuShareKey] = {
          itemNum: _wOwn ? '' : u.itemNum,   // addlink: an own item's made-up number never goes out
          variation: u.variation || '',
          want: Object.assign({}, u, { notes: _wlStripGrp(u.notes || '') }),
          master: _wOwn ? { roadName: String(u.name) } : (master || {}),
          pd: pd || {},
        };
      }
      var _wuTrAttrs = '';
      var _wuCheckbox = '';
      if (_wuInShare) {
        _wuTrAttrs = ' id="share-card-' + _wuShareKey + '" onclick="toggleShareItem(\'' + _wuShareKey + '\')" style="cursor:pointer;' + (_wuSelected ? 'outline:2px solid #2ecc71;background:rgba(46,204,113,0.06);' : '') + '"';
        _wuCheckbox = '<input type="checkbox" id="share-cb-' + _wuShareKey + '" ' + (_wuSelected ? 'checked' : '') + ' onclick="event.stopPropagation();toggleShareItem(\'' + _wuShareKey + '\')" style="width:1rem;height:1rem;accent-color:#2ecc71;margin-right:5px;vertical-align:middle">';
      } else {
        // Non-share mode: clicking the row opens the catalog item detail page.
        var _escVarAttr = (u.variation||'').replace(/'/g,"\\'");
        _wuTrAttrs = ' onclick="_wantViewDetail(\'' + u.itemNum + '\',\'' + _escVarAttr + '\')" style="cursor:pointer" onmouseover="this.style.background=\'var(--surface2)\'" onmouseout="this.style.background=\'\'"';
      }
      return `<tr${_wuTrAttrs}${rrSampleAttrs(u)}>
        <td data-col="num">
          ${_wuCheckbox}<span class="item-num">${_wuItemNumHTML(u)}</span>${rrSampleTag(u)}
          ${!_isWant ? `<span style="display:inline-block;margin-left:0.4rem;font-size:0.6rem;font-weight:700;color:${_ltColor};background:${_ltBg};border-radius:4px;padding:0.1rem 0.4rem;text-transform:uppercase;letter-spacing:0.05em;vertical-align:middle">${u.listType||'Want'}</span>` : ''}
        </td>
        <td data-col="road" style="color:var(--text-mid)"><span class="rr-clip">${name ? rrEsc(name) + (_wOwn ? '' : rrOwnStar(pd, 'roadName')) : '<span class="text-dim">—</span>'}</span>${(typeof rrCatalogStatusChip === 'function') ? rrCatalogStatusChip(_vMaster || master, { block: true }) : ''}</td>
        <td data-col="variation" style="white-space:nowrap">${u.variation ? rrEsc(u.variation) + (typeof rrKwChipHtml === 'function' ? ' ' + rrKwChipHtml(rrKwForCopy(u)) : '') : '<span class="text-dim">—</span>'}</td>
        <td data-col="vardesc" title="${(_varDesc||'').replace(/"/g,'&quot;')}"><span class="rr-clip">${_wuVarCell}</span></td>
        <td data-col="mfr" style="font-size:0.82rem;color:var(--text-mid)">${u.manufacturer ? rrEsc(u.manufacturer) : '<span class="text-dim">—</span>'}</td>
        <td data-col="type" style="font-size:0.82rem;color:var(--text-mid)">${_wuTypeText(u) ? rrEsc(_wuTypeText(u)) : '<span class="text-dim">—</span>'}</td>
        <td data-col="cond" style="color:var(--t-purple);font-weight:600">${u.targetCondition || '<span class="text-dim">—</span>'}</td>
        <td data-col="priority"><span style="color:${pColor};font-weight:500">${u.priority||'Medium'}</span></td>
        <td data-col="price" class="market-val">${_priceVal ? _currencySymbol() + parseFloat(_priceVal).toLocaleString() : '<span class="text-dim">—</span>'}</td>
        <td data-col="notes" style="font-size:0.8rem;color:var(--text-dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${rrEsc(_wlStripGrp(u.notes||''))}"><span class="rr-clip">${_wlStripGrp(u.notes) ? rrEsc(_wlStripGrp(u.notes)) : '<span class="text-dim">—</span>'}</span></td>
        <td data-col="actions">${rrListActions({
          key: _wuSheetKey(u), row: true,
          title: _wOwn ? name : ((u.itemNum || '') + (name ? ' \u00b7 ' + name : '')),   // addlink: an own item's code is never shown
          main: _wuMain(u, _isWant),
          menu: _wuMenu(u, _isWant, name)
        })}</td>
      </tr>`;
    }).join('') || '<tr><td colspan="' + (_WU_COLS.length + 1) + '" class="ui-empty">No items on want/upgrade list</td></tr>';
    // R7: the full table does not fit this window → THE list layout remembers how
    // wide it must be and the list is drawn again as cards
    // R7: an all-empty Notes column is only as wide as its heading
    if (tableEl) tableEl.classList.toggle('rr-wu-nonotes', !entries.some(function (e) { return !!_wlStripGrp(e.notes || ''); }));
    if (!rrListTableFits('upgrade', tableEl)) { buildUpgradePage(); return; }
  }
}

// ══ 2026-12-02 (addlink) — "ADD FROM A LINK" ═══════════════════════════════
// PLAN_2026-12-02_ADD_FROM_A_LINK.md — [stated] Brad 11:28 CT "if i go to a
// hobbystore and find something, i should just copy the link and put it on my
// wish and want list. if its a catalog number, we should be able to add it to
// both … think how to add non catalog stuff to the want list too", 11:29 CT "we
// need to keep this simple", 11:37 CT "just links from hobby stores", 11:44 CT
// "yes" to the plan.
//
// ONE button on the Want / Upgrade page and on the gift list. He pastes a store's
// product page; THE store reader (rrStoreProduct, store-links.js) gives its name,
// price, photo, maker ("vendor") and part number ("sku").
//   • The catalog item is found WITH THE MAKER, never by a number alone (the
//     number-only first-find that keeps biting): no maker the app knows → no
//     catalog guess at all; a row of another maker → refused. He answers "Is this
//     it?" (or "Which one is it?") — nothing is picked for him.
//   • Yes → a normal catalog Want row (number, maker, his price) with the link.
//   • None of these, or no catalog match → his OWN item: a code for its number
//     (RR_ADD_LINK.ownCode, never shown), the page's name (he can change it), the
//     maker, his price and the link (WISHLIST_HEADERS Name + Link, app.js).
//   • A page the store can't be read from: he types the name and price; the link
//     is kept. A page the store took down: nothing can be added from it.
//   • "Also put it on my gift list" (only where the gift list is on): the item
//     is ticked there with this link (rrGiftAddFromLink, gift-list.js).
// Words: RR_ADD_LINK (config.js). tests/addlink_tests.js runs this real code.
function _alCfg() { return (typeof RR_ADD_LINK !== 'undefined' && RR_ADD_LINK) || (typeof window !== 'undefined' && window.RR_ADD_LINK) || { words: {} }; }
function _alW(k) { return ((_alCfg().words || {})[k]) || ''; }
function _alEsc(v) { return (typeof rrEsc === 'function') ? rrEsc(v) : String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function _alLooksLikePage(u) { return /^https?:\/\/[^\s\/?#]+\.[^\s\/?#]+/i.test(String(u || '')); }
function _alClean(u) { var s = String(u == null ? '' : u).trim(); return (typeof rrStripTrackers === 'function') ? rrStripTrackers(s) : s; }
// Two addresses of one page: the same once tracking codes, the www., the case
// of the letters and a closing "/" are set aside.
function _alSameLink(a, b) {
  var n = function (u) { return _alClean(u).replace(/#.*$/, '').replace(/\/+(\?|$)/, '$1').replace(/^https?:\/\/(www\.)?/i, '').toLowerCase(); };
  return !!a && !!b && n(a) === n(b);
}
// Words that came from a store's page (its title, its "vendor"): kept as plain
// words — no < > and no control characters, the spaces tidied, the length cut.
// (Every screen escapes them too; this keeps them clean in his sheet as well.)
function _alText(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 200);
}
function _alHost(u) { try { return new URL(String(u)).hostname.replace(/^www\./i, ''); } catch (e) { return ''; } }

// The numbers a store page names — its part number first, then the words of
// its name that hold two or more digits. Only CANDIDATES: each one is looked up
// with the maker and kept only when that maker's catalog has it.
function rrAddLinkNumbers(r) {
  var out = [], seen = {};
  var add = function (t) {
    t = String(t == null ? '' : t).trim().replace(/^[#(\[]+/, '').replace(/[)\],.;:!?]+$/, '');
    if (!t || t.length > 16 || (t.match(/\d/g) || []).length < 2) return;
    var k = t.toUpperCase();
    if (seen[k]) return;
    seen[k] = 1; out.push(t);
  };
  var sku = String((r && r.sku) || '').trim();
  if (sku) {
    add(sku);
    var m = /^[A-Za-z]{2,5}[-_ ]?(\d[\w\-]*)$/.exec(sku);   // a store's own prefix on the maker's number (LNL-2343)
    if (m) add(m[1]);
  }
  String((r && r.name) || '').split(/[\s\/,|]+/).forEach(add);
  return out.slice(0, _alCfg().maxNumbers || 8);
}
// 2026-12-03 (linknumtype, [stated] Brad 16:27 CT "yes"): an own item's starting
// Item # and Type, read from the store page. ONLY a starting answer — both are
// shown in the window, and he can change or clear them before Add.
//   Item #: the first word of the page's name with two or more digits ("3rd Rail
//   4024 Brass …" → 4024; "… Loco #3902/Box" → 3902), never a wheel arrangement
//   (4-6-6-2) or a scale (1:48); the page's part number only when the name has none.
//   Type: the first RR_ADD_LINK.typeWords rule whose words are in the name.
function rrAddLinkGuessNum(r) {
  // a scale (1:48, 1/48) is taken out of the name first; a wheel arrangement is
  // single digits (4-6-6-2) — an MTH number (20-3301-1) is kept
  var nm = String((r && r.name) || '').replace(/\b1\s*[:\/]\s*\d+\b/g, ' ');
  var fromName = rrAddLinkNumbers({ name: nm }).filter(function (t) {
    return !/^\d(-\d{1,2}){2,4}[a-z]?$/i.test(t) && !/^\d+:\d+$/.test(t);   // wanttype review: 2-10-4 and 4-6-4T are wheel arrangements too
  });
  // a number that starts with a digit and is not a year comes first; a model
  // name (SD70ACe, GP9) or a year (2024) only when there is nothing else
  var good = fromName.filter(function (t) { return /^\d/.test(t) && !/^(19|20)\d\d$/.test(t); });
  if (good.length) return good[0];
  if (fromName.length) return fromName[0];
  var fromSku = rrAddLinkNumbers({ sku: (r && r.sku) || '' });
  return fromSku.length ? fromSku[fromSku.length - 1] : '';
}
function rrAddLinkGuessType(name) {
  var t = String(name == null ? '' : name), rules = _alCfg().typeWords || [];
  for (var i = 0; i < rules.length; i++) {
    try { if (rules[i] && new RegExp(rules[i].re, 'i').test(t)) return String(rules[i].type || ''); } catch (e) {}
  }
  return '';
}
// 2026-12-04 (wanttype, [stated] Brad 10:05 CT "yes" → 10:22 CT "yes, please
// check the other filters too"): THE type list is type-groups.js TYPE_BUCKETS —
// the groups My Collection uses. An own item saves a group id ("Steam
// Locomotive"); a word saved by v0.9.2205 ("Steam Engine", "Transformer") is
// read as the group My Collection would file it under (getTypeBucket).
function _rrTypeGroups() {
  var B = (typeof TYPE_BUCKETS !== 'undefined' && TYPE_BUCKETS) || (typeof window !== 'undefined' && window.TYPE_BUCKETS) || [];
  return Array.isArray(B) ? B : [];
}
// A group's words on screen: its short label, as My Collection shows it
// ("Paper / Box / Misc" in full, as My Collection's Type filter does).
function rrTypeGroupLabel(id) {
  var B = _rrTypeGroups();
  for (var i = 0; i < B.length; i++) if (B[i] && B[i].id === id) return id === 'Paper / Box / Misc' ? id : String(B[i].label || id);
  return String(id || '');
}
// A Type the window may save: a group id, or blank.
function _alTypeOk(v) {
  var t = String(v == null ? '' : v).trim(), B = _rrTypeGroups();
  if (!t) return '';
  // (review 2026-12-04) "Freight Car" / "Rolling Stock" name no one group — getTypeBucket's
  // last resort would call any of them a Boxcar, so they are left blank for him to pick
  if (/^(freight car|rolling stock)$/i.test(t)) return '';
  for (var i = 0; i < B.length; i++) if (B[i] && B[i].id === t) return t;
  var g = '';
  try { g = (typeof getTypeBucket === 'function') ? String(getTypeBucket({ itemType: t, _personalOnly: true }) || '') : ''; } catch (e) { g = ''; }
  for (var j = 0; j < B.length; j++) if (B[j] && B[j].id === g) return g;
  return '';
}
function _alTypeSelect(cur, attr, onch, style) {
  var opts = ['<option value="">' + _alEsc(_alW('typeNone')) + '</option>'].concat(_rrTypeGroups().map(function (b) {
    return '<option value="' + _alEsc(b.id) + '"' + (b.id === cur ? ' selected' : '') + '>' + _alEsc(rrTypeGroupLabel(b.id)) + '</option>';
  }));
  return '<select ' + attr + (onch ? ' onchange="' + onch + '"' : '') + ' style="' + style + '">' + opts.join('') + '</select>';
}
function _alRowMakerKey(row) {
  var mk = (typeof rrMakerOf === 'function') ? rrMakerOf({ row: row }) : '';
  return (mk && typeof rrMakerKey === 'function') ? rrMakerKey(mk) : '';
}
// The rows filed under exactly this number in the loaded catalogs AND the whole
// catalog, from THIS maker only, one per catalog (a Lionel Postwar 2343 and a
// modern Lionel 2343 are two different items). `first` (a row already found)
// leads the list. Another maker's row of the number is never in it.
function _alRowsOf(num, key, first) {
  var out = [], eras = {};
  if (first) { out.push(first); eras[String(first._era || '')] = 1; }
  var k = String(num == null ? '' : num).trim();
  [state && state.masterByItem, state && state.masterByItemAll].forEach(function (idx) {
    var list = (idx && typeof idx.get === 'function') ? (idx.get(k) || []) : [];
    list.forEach(function (m) {
      var e = String((m && m._era) || '');
      if (!m || eras[e] || _alRowMakerKey(m) !== key) return;
      if (typeof _rrLookupDemoted === 'function' && _rrLookupDemoted(m)) return;   // its box or paper is not the item
      eras[e] = 1; out.push(m);
    });
  });
  return out;
}
// r (what the store said) → { maker, makerKey, choices: [{ row, num }] }.
function rrAddLinkMatch(r) {
  var res = { maker: '', makerKey: '', choices: [] };
  if (!r || r.state !== 'ok') return res;
  var vendor = String(r.vendor || '').trim(), title = String(r.name || '');
  var key = (typeof rrMakerKey === 'function') ? (rrMakerKey(vendor) || rrMakerKey(title)) : '';
  res.makerKey = key;
  res.maker = (key && typeof rrMakerName === 'function') ? (rrMakerName(vendor) || rrMakerName(title)) : vendor;
  if (!key || typeof findMaster !== 'function') return res;   // no maker the app knows: never a number-only guess
  var seen = {}, max = _alCfg().maxChoices || 6;
  rrAddLinkNumbers(r).forEach(function (num) {
    if (res.choices.length >= max) return;
    // 1. the number exactly as written, this maker's rows only
    var rows = _alRowsOf(num, key, null);
    // 2. otherwise THE lookup, told the maker — it knows the number's other
    //    spellings (6-82987 / 82987, 2343P / 2343-P); its answer counts only
    //    when it is this maker's row (another maker's is never offered)
    if (!rows.length) {
      var row = null;
      try { row = findMaster(num, '', { manufacturer: res.maker }); } catch (e) { row = null; }
      if (row && _alRowMakerKey(row) === key) rows = _alRowsOf(row.itemNum, key, row);
    }
    rows.forEach(function (sib) {
      if (res.choices.length >= max) return;
      var sig = String(sib._era || '') + '|' + String(sib.itemNum || '').trim().toUpperCase();
      if (seen[sig]) return;
      seen[sig] = 1;
      res.choices.push({ row: sib, num: (typeof rrNumSaveAs === 'function') ? rrNumSaveAs(sib, num) : String(sib.itemNum) });
    });
  });
  return res;
}
function _alChoiceLabel(c) {
  var m = (c && c.row) || {}, who = '';
  try { who = (typeof ERAS !== 'undefined' && ERAS[m._era] && ERAS[m._era].label) || ''; } catch (e) {}
  if (!who && typeof rrMakerOf === 'function') who = rrMakerOf({ row: m }) || '';
  var what = [m.roadName, m.description || m.itemType].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  if (what.length > 90) what = what.slice(0, 87).replace(/\s+\S*$/, '') + '…';
  return (who ? who + ' ' : '') + c.num + (what ? ' — ' + what : '');
}
// A catalog item with set partners (an F3's dummy A, its B unit): what the page
// sells — the one piece or the set. THE partner finder (_wcPartnersOf, the one
// Got It uses). The page's own words pick the starting answer (an "AA set" page
// starts on the AA set) — shown, and he can change it; never chosen unseen.
function _alSetOptions(c) {
  if (!c || typeof _wcPartnersOf !== 'function') return [];
  var p = {};
  try { p = _wcPartnersOf(c.num) || {}; } catch (e) { p = {}; }
  // (review finding 5) a partner counts only when it is a row of THIS maker in
  // THIS catalog (the picked row's era) — never another catalog's "T" or "C"
  var key = _alRowMakerKey(c.row), era = String((c.row && c.row._era) || '');
  var mine = function (n) { return !!n && !!key && _alRowsOf(n, key, null).some(function (m) { return String(m._era || '') === era; }); };
  if (!mine(p.dummy)) p.dummy = '';
  if (!mine(p.bunit)) p.bunit = '';
  var out = [{ kind: 'one', nums: [c.num] }];
  if (p.dummy) out.push({ kind: 'AA', nums: [c.num, String(p.dummy)] });
  if (p.bunit) out.push({ kind: 'AB', nums: [c.num, String(p.bunit)] });
  if (p.bunit && p.dummy) out.push({ kind: 'ABA', nums: [c.num, String(p.bunit), String(p.dummy)] });
  return out.length > 1 ? out : [];
}
function _alSetFromWords(opts, words) {
  var t = String(words || ''), want = /\bA-?B-?A\b/.test(t) ? 'ABA' : /\bA-?A\b/.test(t) ? 'AA' : /\bA-?B\b/.test(t) ? 'AB' : 'one';
  for (var i = 0; i < opts.length; i++) if (opts[i].kind === want) return i;
  return 0;
}
function _alSetLabel(o) {
  if (o.kind === 'one') return _alW('setOne').replace('{num}', o.nums[0]);
  return _alW('setMany').replace('{kind}', o.kind).replace('{nums}', o.nums.join(' + '));
}
// A code for an own item's number: never shown, unique on every device.
function _alNewCode() {
  var pre = _alCfg().ownCode || 'LINK-';
  for (var i = 0; i < 50; i++) {
    var c = pre + (Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).toUpperCase();
    if (!(state.wantData || {})[c + '|']) return c;
  }
  return pre + Date.now().toString(36).toUpperCase() + String(Math.random()).slice(2, 8);
}

// ── the screen ──────────────────────────────────────────────────────────
var _al = null, _alTimer = null;
function _alClose() {
  clearTimeout(_alTimer);
  var ov = document.getElementById('addlink-ov');
  if (ov) ov.remove();
  _al = null;
}
function rrAddLinkOpen(from) {
  _alClose();
  var giftOn = typeof window.rrGiftIsOn === 'function' && window.rrGiftIsOn();
  _al = { from: from === 'gift' ? 'gift' : 'want', url: '', r: null, reading: false, match: null, pick: null,
          name: '', maker: '', price: '', storeNum: '', itemType: '', gift: from === 'gift' && giftOn, turn: 0, sets: [], set: 0 };
  var ov = document.createElement('div');
  ov.id = 'addlink-ov';
  ov.style.cssText = 'position:fixed;inset:0;z-index:10040;background:var(--scrim);display:flex;align-items:center;justify-content:center;padding:0.75rem';
  ov.innerHTML = '<div role="dialog" aria-label="' + _alEsc(_alW('title')) + '" style="background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:14px;width:100%;max-width:560px;max-height:94vh;max-height:94dvh;display:flex;flex-direction:column;font-family:var(--font-body)">'
    + '<div style="display:flex;align-items:center;justify-content:space-between;padding:0.8rem 1rem;border-bottom:1px solid var(--border)">'
    +   '<div style="font-family:var(--font-head);font-size:1.15rem">' + _alEsc(_alW('title')) + '</div>'
    +   '<button class="rr-btn rr-btn--quiet" onclick="rrAddLinkClose()" aria-label="Close" title="Close">✕</button>'
    + '</div>'
    + '<div style="padding:0.9rem 1rem;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch">'
    +   '<div style="font-size:0.85rem;color:var(--text-dim);margin-bottom:0.45rem">' + _alEsc(_alW('help')) + '</div>'
    +   '<input id="addlink-url" data-addlink-url="1" type="url" inputmode="url" autocomplete="off" placeholder="' + _alEsc(_alW('placeholder')) + '" oninput="rrAddLinkUrl(this.value)" style="width:100%;box-sizing:border-box;padding:0.55rem 0.65rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-size:1rem">'
    +   '<div id="addlink-result" style="margin-top:0.7rem"></div>'
    + '</div></div>';
  document.body.appendChild(ov);
  if (typeof window.rrDismissGuard === 'function') window.rrDismissGuard(ov, _alClose);
  _alPaint();
  setTimeout(function () { var i = document.getElementById('addlink-url'); if (i) { try { i.focus(); } catch (e) {} } }, 50);
}
function rrAddLinkUrl(v) {
  if (!_al) return;
  var raw = String(v == null ? '' : v).trim(), clean = _alClean(raw);
  var inp = document.getElementById('addlink-url');
  if (inp && clean !== raw) inp.value = clean;   // the box shows the address without tracking codes
  if (clean === _al.url) return;
  _al.url = clean; _al.r = null; _al.match = null; _al.pick = null; _al.name = ''; _al.maker = ''; _al.price = ''; _al.storeNum = ''; _al.itemType = ''; _al.sets = []; _al.set = 0;
  clearTimeout(_alTimer);
  var turn = ++_al.turn;
  if (!_alLooksLikePage(clean)) { _al.reading = false; _alPaint(); return; }
  _al.reading = true; _alPaint();
  var asked = clean;
  _alTimer = setTimeout(function () {
    var ask = (typeof rrStoreProduct === 'function') ? Promise.resolve().then(function () { return rrStoreProduct(asked); }) : Promise.resolve(null);
    ask.then(function (r) { return r; }, function () { return null; }).then(function (r) {
      if (!_al || _al.turn !== turn || _al.url !== asked) return;   // he pasted another address meanwhile
      _alTake(r || { state: 'unreadable' });
    });
  }, 500);
}
// What the store said → the screen's starting answers. Nothing is picked for him.
function _alTake(r) {
  _al.reading = false;
  _al.r = r;
  if (r.state === 'ok') {
    _al.match = rrAddLinkMatch(r);
    _al.name = _alText(r.name, 200);
    _al.maker = _alText(_al.match.maker || r.vendor, 80);
    _al.price = (typeof r.price === 'number' && r.price > 0) ? String(r.price) : '';
    _al.storeNum = _alText(rrAddLinkGuessNum(r), 30);   // linknumtype: starting answers, his to change
    _al.itemType = _alTypeOk(rrAddLinkGuessType(r.name));
    _al.pick = _al.match.choices.length ? null : -1;
  } else {
    _al.match = { maker: '', makerKey: '', choices: [] };
    _al.pick = -1;
  }
  _alPaint();
}
function rrAddLinkPick(i) {
  if (!_al || !_al.match) return;
  i = Number(i);
  _al.pick = (i >= 0 && i < _al.match.choices.length) ? i : -1;
  var c = _al.pick >= 0 ? _al.match.choices[_al.pick] : null;
  _al.sets = c ? _alSetOptions(c) : [];
  _al.set = _al.sets.length ? _alSetFromWords(_al.sets, _al.r && _al.r.name) : 0;
  _alPaint();
}
function rrAddLinkSet(i) {
  if (!_al || !_al.sets || !_al.sets.length) return;
  i = Number(i);
  if (i >= 0 && i < _al.sets.length) _al.set = i;
  _alPaint();
}
function rrAddLinkField(k, v) {
  if (!_al || ['name', 'maker', 'price', 'storeNum', 'itemType'].indexOf(k) < 0) return;
  _al[k] = String(v == null ? '' : v);
}
function rrAddLinkGift(on) { if (_al) _al.gift = !!on; }
function _alPaint() {
  var box = document.getElementById('addlink-result');
  if (!box || !_al) return;
  var a = _al, h = '', W = _alW;
  if (!a.url) { box.innerHTML = ''; return; }
  if (!_alLooksLikePage(a.url)) { box.innerHTML = '<div data-addlink-state="notlink" style="font-size:0.85rem;color:var(--t-red)">' + _alEsc(W('notLink')) + '</div>'; return; }
  if (a.reading || !a.r) { box.innerHTML = '<div data-addlink-state="reading" style="font-size:0.85rem;color:var(--text-dim)">' + _alEsc(W('reading')) + '</div>'; return; }
  var r = a.r;
  if (r.state === 'gone') { box.innerHTML = '<div data-addlink-state="gone" style="font-size:0.88rem;color:var(--t-red);font-weight:600">' + _alEsc(W('gone')) + '</div>'; return; }
  var choices = (a.match && a.match.choices) || [];
  if (r.state === 'ok') {
    var img = /^https:\/\//i.test(String(r.image || '')) ? '<img src="' + _alEsc(r.image) + '" alt="" loading="lazy" style="width:64px;height:64px;object-fit:contain;border-radius:6px;background:white;flex:none">' : '';
    var pr = (typeof r.price === 'number' && r.price > 0) ? W('storePrice').replace('{price}', (typeof _formatPrice === 'function') ? _formatPrice(r.price) : ('$' + r.price)) : '';
    h += '<div data-addlink-state="ok" style="display:flex;gap:0.6rem;align-items:center;margin-bottom:0.7rem">' + img
      + '<div style="min-width:0"><div style="font-weight:600;color:var(--text)">' + _alEsc(r.name || '') + '</div>'
      + '<div style="font-size:0.82rem;color:var(--text-dim)">' + _alEsc([_alHost(a.url), pr].filter(Boolean).join(' · ')) + '</div></div></div>';
  } else {
    h += '<div data-addlink-state="unreadable" style="font-size:0.85rem;color:var(--text-dim);margin-bottom:0.6rem">' + _alEsc(W('unreadable')) + '</div>';
  }
  // the catalog's answer — he picks; nothing is picked for him
  if (choices.length) {
    h += '<div style="font-size:0.72rem;letter-spacing:0.08em;text-transform:uppercase;color:var(--text-dim);margin-bottom:0.35rem">' + _alEsc(choices.length === 1 ? W('isThis') : W('several')) + '</div>';
    var opt = function (i, label) {
      var on = a.pick === i;
      return '<button type="button" data-addlink-pick="' + i + '" aria-pressed="' + (on ? 'true' : 'false') + '" onclick="rrAddLinkPick(' + i + ')" style="display:block;width:100%;text-align:left;margin:0 0 0.35rem;padding:0.55rem 0.7rem;border-radius:9px;cursor:pointer;font-size:0.92rem;font-family:var(--font-body);border:1.5px solid ' + (on ? 'var(--accent)' : 'var(--border)') + ';background:' + (on ? 'var(--surface2)' : 'var(--bg-card)') + ';color:var(--text)">' + (on ? '◉ ' : '○ ') + _alEsc(label) + '</button>';
    };
    choices.forEach(function (c, i) { h += opt(i, _alChoiceLabel(c)); });
    h += opt(-1, W('none'));
  }
  var c = (a.pick != null && a.pick >= 0) ? choices[a.pick] : null;
  if (c) {
    var have = (typeof rrFindOwnedCopy === 'function') ? rrFindOwnedCopy(c.num, c.row) : null;
    if (have && have.agrees) h += '<div data-addlink-owned="1" style="font-size:0.84rem;color:var(--t-green);margin:0.3rem 0 0.5rem">' + _alEsc(W('ownedNote').replace('{label}', have.label || c.num)) + '</div>';
    if (a.sets && a.sets.length) {
      h += '<div style="font-size:0.72rem;letter-spacing:0.08em;text-transform:uppercase;color:var(--text-dim);margin:0.55rem 0 0.35rem">' + _alEsc(W('setAsk')) + '</div>';
      a.sets.forEach(function (o, i) {
        var on = a.set === i;
        h += '<button type="button" data-addlink-set="' + i + '" aria-pressed="' + (on ? 'true' : 'false') + '" onclick="rrAddLinkSet(' + i + ')" style="display:block;width:100%;text-align:left;margin:0 0 0.35rem;padding:0.5rem 0.7rem;border-radius:9px;cursor:pointer;font-size:0.9rem;font-family:var(--font-body);border:1.5px solid ' + (on ? 'var(--accent)' : 'var(--border)') + ';background:' + (on ? 'var(--surface2)' : 'var(--bg-card)') + ';color:var(--text)">' + (on ? '◉ ' : '○ ') + _alEsc(_alSetLabel(o)) + '</button>';
      });
    }
  }
  var inBox = 'width:100%;box-sizing:border-box;padding:0.5rem 0.6rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-size:1rem';
  var lbl = function (t) { return '<div style="font-size:0.78rem;color:var(--text-dim);margin:0.45rem 0 0.2rem">' + _alEsc(t) + '</div>'; };
  if (a.pick === -1) {
    if (r.state === 'ok') h += '<div data-addlink-own="1" style="font-size:0.84rem;color:var(--text-dim);margin:0.2rem 0 0.2rem">' + _alEsc(W('ownNote')) + '</div>';
    h += lbl(W('nameLabel')) + '<input data-addlink-name="1" value="' + _alEsc(a.name) + '" oninput="rrAddLinkField(\'name\',this.value)" style="' + inBox + '">';
    h += lbl(W('makerLabel')) + '<input data-addlink-maker="1" value="' + _alEsc(a.maker) + '" oninput="rrAddLinkField(\'maker\',this.value)" style="' + inBox + '">';
    // 2026-12-03 (linknumtype): its Item # and Type — read from the page, his to change
    h += '<div style="display:flex;gap:0.6rem;flex-wrap:wrap">'
      +   '<div style="flex:1 1 8rem;min-width:0">' + lbl(W('numLabel')) + '<input data-addlink-num="1" value="' + _alEsc(a.storeNum) + '" oninput="rrAddLinkField(\'storeNum\',this.value)" style="' + inBox + '"></div>'
      +   '<div style="flex:2 1 12rem;min-width:0">' + lbl(W('typeLabel')) + _alTypeSelect(a.itemType, 'data-addlink-type="1"', "rrAddLinkField('itemType',this.value)", inBox) + '</div>'
      + '</div>';
  }
  if (a.pick !== null) {
    h += lbl(W('priceLabel')) + '<input data-addlink-price="1" inputmode="decimal" value="' + _alEsc(a.price) + '" placeholder="0.00" oninput="rrAddLinkField(\'price\',this.value)" style="' + inBox + ';max-width:10rem">';
    if (typeof window.rrGiftIsOn === 'function' && window.rrGiftIsOn()) {
      h += '<label style="display:flex;align-items:center;gap:0.5rem;margin-top:0.7rem;cursor:pointer;font-size:0.95rem"><input type="checkbox" data-addlink-gift="1"' + (a.gift ? ' checked' : '') + ' onchange="rrAddLinkGift(this.checked)" style="width:20px;height:20px">' + _alEsc(W('alsoGift')) + '</label>';
    }
  }
  h += '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.9rem">'
    +   '<button class="rr-btn fill rr-btn--green" data-addlink-add="1" onclick="rrAddLinkSave(this)"' + (a.pick === null ? ' disabled' : '') + '>' + _alEsc(W('add')) + '</button>'
    +   '<button class="rr-btn rr-btn--quiet" onclick="rrAddLinkClose()">' + _alEsc(W('cancel')) + '</button>'
    + '</div>';
  box.innerHTML = h;
}
// A quick second tap does nothing (rrOnce) — one tap, one Want row.
function rrAddLinkSave(btn) {
  if (typeof rrOnce === 'function') return rrOnce('addlink-save', _alSaveNow, btn);
  return _alSaveNow();
}
function _alRefresh() {
  try { if (typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (e) {}
  try { if (typeof buildUpgradePage === 'function') buildUpgradePage(); } catch (e) {}
  try { if (typeof buildDashboard === 'function') buildDashboard(); } catch (e) {}
}
// Already on the Want list: with the gift box ticked it goes on the gift list
// (that is what he asked for); otherwise he is told and the screen stays open.
async function _alAlready(have, gift, url, price, why) {
  if (gift && typeof window.rrGiftAddFromLink === 'function') {
    var ok = await window.rrGiftAddFromLink(have, { url: url, price: price });
    if (ok) { _alClose(); showToast(_alW('giftOnly'), 4000); return true; }
    return false;
  }
  showToast(_alW(why), 4500, true);
  return false;
}
async function _alSaveNow() {
  var a = _al;
  if (!a) return false;
  var url = a.url;
  if (!_alLooksLikePage(url)) { showToast(_alW('needLink'), 3500, true); return false; }
  if (a.reading || !a.r) return false;                                   // still reading the page
  if (a.r.state === 'gone') { showToast(_alW('gone'), 5000, true); return false; }
  var choices = (a.match && a.match.choices) || [];
  if (a.pick === null) { showToast(_alW('needPick'), 3500, true); return false; }
  var c = (a.pick >= 0) ? choices[a.pick] : null;
  var name = _alText(a.name, 200);   // a name that starts like a formula is kept as words by the writer (rrSheetCell, sheets.js)
  if (!c && !name) { showToast(_alW('needName'), 3500, true); return false; }
  var sid = (typeof state !== 'undefined' && state) ? state.personalSheetId : null;
  if (!sid) { showToast(_alW('needSignIn'), 3500, true); return false; }
  var p = (typeof _money === 'function') ? _money(a.price) : parseFloat(a.price);
  var price = (isFinite(p) && p > 0) ? String(p) : '';
  var gift = !!(a.gift && typeof window.rrGiftIsOn === 'function' && window.rrGiftIsOn());
  state.wantData = state.wantData || {};
  var entry, key;
  // the same store page already on the Want list (as an own item or a catalog one)
  var dup = Object.keys(state.wantData).map(function (k) { return state.wantData[k]; }).filter(function (w) { return w && w.link && _alSameLink(w.link, url); })[0];
  if (dup) return _alAlready(dup, gift, url, price, 'alreadyLink');
  if (c) {
    key = c.num + '|';
    var mk = (typeof rrMakerOf === 'function' ? rrMakerOf({ row: c.row }) : '') || _alText(a.maker, 80);
    var have = state.wantData[key];
    if (have) {
      // (review) the Want list holds ONE entry per number: another maker's item
      // under that number is said so — never taken for this one, never put on
      // the gift list in its place
      if (typeof rrMakerSame === 'function' && !rrMakerSame(have.manufacturer, mk)) {
        showToast(_alW('alreadyNum').replace('{maker}', have.manufacturer || '').replace('{num}', c.num).replace(/\s+/g, ' '), 6000, true);
        return false;
      }
      return _alAlready(have, gift, url, price, 'alreadyWant');
    }
    entry = { itemNum: c.num, variation: '', manufacturer: mk, name: '', storeNum: '', itemType: '',
              era: (typeof rrWantEraOf === 'function') ? rrWantEraOf(c.row) : '' };   // wantline: its catalog line
  } else {
    var code = _alNewCode();
    key = code + '|';
    entry = { itemNum: code, variation: '', manufacturer: _alText(a.maker, 80), name: name,
              storeNum: _alText(a.storeNum, 30), itemType: _alTypeOk(a.itemType) };   // linknumtype
  }
  Object.assign(entry, { priority: 'Medium', expectedPrice: price, targetCondition: '', notes: '', listType: 'Want', link: url });
  // A SET (he picked "The AA set" …): every piece gets its own Want row with ONE
  // group, the way the Want add saves a set (wizard-save.js: "[grp:<id>]" at the
  // front of each row's notes, the set's ONE price on each — the fold shows one
  // row, one price). The link rides on the lead. A piece already on the Want
  // list is left as it is.
  var setOpt = (c && a.sets && a.sets.length) ? a.sets[a.set || 0] : null;
  var nums = (setOpt && setOpt.nums.length > 1) ? setOpt.nums : [entry.itemNum];
  var grp = '';
  if (nums.length > 1) grp = (typeof genGroupId === 'function') ? genGroupId() : ('grp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7));
  var pieces = nums.map(function (n, ix) {
    return ix === 0 ? entry : { itemNum: n, variation: '', manufacturer: entry.manufacturer, name: '', storeNum: '', itemType: '', priority: 'Medium', expectedPrice: price, targetCondition: '', notes: '', listType: 'Want', link: '' };
  }).filter(function (p, ix) { return ix === 0 || !state.wantData[p.itemNum + '|']; });
  var missed = 0;
  for (var pi = 0; pi < pieces.length; pi++) {
    var pc = pieces[pi];
    if (grp) pc.groupId = grp;
    // THE row, built from WISHLIST_HEADERS (app.js) — never typed positions
    var row = rrWuBlankRow(), put = function (h, v) { var i = rrWuCol(h); if (i >= 0) row[i] = v; };
    put('Item Number', pc.itemNum); put('Variation', ''); put('List Type', 'Want'); put('Priority', 'Medium');
    put('Target Price', price); put('Notes', grp ? '[grp:' + grp + ']' : ''); put('Manufacturer', pc.manufacturer);
    put('Name', pc.name); put('Link', pc.link);
    put('Store Item #', pc.storeNum || ''); put('Item Type', pc.itemType || '');   // linknumtype
    // wantline: a set's pieces are filed in the lead's catalog line; an own item has none
    if (!pc.name) pc.era = String(entry.era || ''); else pc.era = '';
    put('Era', pc.era);
    try {
      var ap = await sheetsAppend(sid, rrWuAppendRange(), [row]);
      pc.row = ap || 0;
    } catch (e) {
      showToast((typeof rrSaveError === 'function') ? rrSaveError(e, 'your Want list') : 'Your Want list could not be saved — try again.', 5000, true);
      if (pi === 0) return false;   // nothing saved — the screen stays
      missed = pieces.length - pi;  // the lead is saved; the pieces after it are not — said below, never covered up
      break;
    }
    state.wantData[pc.itemNum + '|'] = pc;
  }
  _alRefresh();
  var gok = false;
  if (gift && typeof window.rrGiftAddFromLink === 'function') { try { gok = await window.rrGiftAddFromLink(entry, { url: url, price: price }); } catch (e) { gok = false; } }
  _alClose();
  if (missed) showToast(_alW('partly').replace('{n}', String(missed)), 7000, true);
  else showToast(gok ? _alW('addedGift') : _alW('added'), 3500);
  return true;
}
// ── Edit an own item (its name, maker, price, priority) ─────────────────
// A tap on an own item opens its store page, so its edit is in the ⋯ sheet.
// The WHOLE row is written back (built from WISHLIST_HEADERS, never typed
// positions) through the guarded row writer, found by its own number.
var _alEditKey = '';
function rrAddLinkEdit(key) {
  var e = (state.wantData || {})[key];
  if (!e || !(typeof rrWantIsOwn === 'function' && rrWantIsOwn(e))) return;
  _alEditKey = key;
  var old = document.getElementById('addlink-edit-ov'); if (old) old.remove();
  var inBox = 'width:100%;box-sizing:border-box;padding:0.5rem 0.6rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-size:1rem';
  var lbl = function (t) { return '<div style="font-size:0.78rem;color:var(--text-dim);margin:0.45rem 0 0.2rem">' + _alEsc(t) + '</div>'; };
  var pr = ['High', 'Medium', 'Low'].map(function (p) { return '<option value="' + p + '"' + ((e.priority || 'Medium') === p ? ' selected' : '') + '>' + p + '</option>'; }).join('');
  var ov = document.createElement('div');
  ov.id = 'addlink-edit-ov';
  ov.style.cssText = 'position:fixed;inset:0;z-index:10041;background:var(--scrim);display:flex;align-items:center;justify-content:center;padding:0.75rem';
  ov.innerHTML = '<div role="dialog" aria-label="' + _alEsc(_alW('editTitle')) + '" style="background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:14px;width:100%;max-width:480px;padding:0.9rem 1rem;font-family:var(--font-body)">'
    + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.3rem"><div style="font-family:var(--font-head);font-size:1.1rem">' + _alEsc(_alW('editTitle')) + '</div>'
    +   '<button class="rr-btn rr-btn--quiet" onclick="rrAddLinkEditClose()" aria-label="Close" title="Close">\u2715</button></div>'
    + lbl(_alW('nameLabel')) + '<input data-addlink-edit="name" value="' + _alEsc(e.name) + '" style="' + inBox + '">'
    + lbl(_alW('makerLabel')) + '<input data-addlink-edit="maker" value="' + _alEsc(e.manufacturer || '') + '" style="' + inBox + '">'
    // 2026-12-03 (linknumtype): its Item # and Type
    + lbl(_alW('numLabel')) + '<input data-addlink-edit="num" value="' + _alEsc(e.storeNum || '') + '" style="' + inBox + ';max-width:12rem">'
    + lbl(_alW('typeLabel')) + _alTypeSelect(_alTypeOk(e.itemType), 'data-addlink-edit="type"', '', inBox + ';max-width:16rem')
    + lbl(_alW('priceLabel')) + '<input data-addlink-edit="price" inputmode="decimal" value="' + _alEsc(e.expectedPrice || '') + '" placeholder="0.00" style="' + inBox + ';max-width:10rem">'
    + lbl(_alW('priorityLabel')) + '<select data-addlink-edit="priority" style="' + inBox + ';max-width:10rem">' + pr + '</select>'
    + '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.9rem">'
    +   '<button class="rr-btn fill rr-btn--green" data-addlink-edit-save="1" onclick="rrAddLinkEditSave(this)">' + _alEsc(_alW('save')) + '</button>'
    +   '<button class="rr-btn rr-btn--quiet" onclick="rrAddLinkEditClose()">' + _alEsc(_alW('cancel')) + '</button>'
    + '</div></div>';
  document.body.appendChild(ov);
  if (typeof window.rrDismissGuard === 'function') window.rrDismissGuard(ov, rrAddLinkEditClose);
}
function rrAddLinkEditClose() { var ov = document.getElementById('addlink-edit-ov'); if (ov) ov.remove(); _alEditKey = ''; }
function rrAddLinkEditSave(btn) {
  if (typeof rrOnce === 'function') return rrOnce('addlink-edit', _alEditSaveNow, btn);
  return _alEditSaveNow();
}
async function _alEditSaveNow() {
  var key = _alEditKey, e = (state.wantData || {})[key];
  var ov = document.getElementById('addlink-edit-ov');
  if (!e || !ov) return false;
  var val = function (k) { var el = ov.querySelector('[data-addlink-edit="' + k + '"]'); return el ? el.value : ''; };
  var name = _alText(val('name'), 200);
  if (!name) { showToast(_alW('needName'), 3500, true); return false; }
  if (!e.row) { showToast(_alW('editNotYet'), 4500, true); return false; }
  var sid = state.personalSheetId;
  if (!sid) { showToast(_alW('needSignIn'), 3500, true); return false; }
  var p = (typeof _money === 'function') ? _money(val('price')) : parseFloat(val('price'));
  var price = (isFinite(p) && p > 0) ? String(p) : '';
  var pri = ['High', 'Medium', 'Low'].indexOf(val('priority')) >= 0 ? val('priority') : 'Medium';
  var maker = _alText(val('maker'), 80);
  var storeNum = _alText(val('num'), 30), itemType = _alTypeOk(val('type'));   // linknumtype
  // wanttype review: an older word no group can name ("Freight Car") shows as no type — left blank, it is kept, never wiped
  if (!itemType && !String(val('type') || '').trim() && e && e.itemType && !_alTypeOk(e.itemType)) itemType = String(e.itemType);
  var notes = String(e.notes || '');
  if (e.groupId) notes = ('[grp:' + e.groupId + '] ' + notes).trim();
  var row = rrWuBlankRow(), put = function (h, v) { var i = rrWuCol(h); if (i >= 0) row[i] = v; };
  put('Item Number', e.itemNum); put('Variation', e.variation || ''); put('List Type', 'Want'); put('Priority', pri);
  put('Target Price', price); put('Target Condition', e.targetCondition || ''); put('Notes', notes);
  put('Manufacturer', maker); put('Name', name); put('Link', e.link || '');
  put('Store Item #', storeNum); put('Item Type', itemType);   // linknumtype
  put('Era', e.era || '');   // wantline: the whole row is written — its Era kept as it is
  var ok = false;
  try {
    ok = await rrVerifiedRowUpdate(sid, 'Want-Upgrade List', e.row, rrWuRowRange(e.row), [row], { num: e.itemNum || '' }, 'Want list');
  } catch (err) {
    showToast((typeof rrSaveError === 'function') ? rrSaveError(err, 'your Want list') : 'Your Want list could not be saved — try again.', 5000, true);
    return false;
  }
  if (!ok) return false;   // the row writer already said why
  Object.assign(e, { name: name, manufacturer: maker, expectedPrice: price, priority: pri, storeNum: storeNum, itemType: itemType });
  _alRefresh();
  rrAddLinkEditClose();
  showToast(_alW('saved'), 2500);
  return true;
}
// Got It on an own item: Add opens as a hand-entered item, its maker and name
// filled in. The save takes it off the Want
// list like any Got It (wizard-save.js, _fromWantList).
function _rrGotItOwn(e) {
  openWizard('collection');
  setTimeout(function () {
    if (typeof wizard === 'undefined' || !wizard) return;
    wizard.data._fromWantList = true;
    wizard.data._fromWantKey = e.itemNum + '|' + (e.variation || '');
    wizard.data._manualEntry = true;
    wizard.data.itemCategory = 'manual';
    delete wizard.data.itemNum;
    delete wizard.data._itemGrouping;
    wizard.matchedItem = null;
    if (e.manufacturer) wizard.data.manualManufacturer = e.manufacturer;
    // 2026-12-21 (wanthand, review): a hand-typed Want item's number and type come along too
    if (e.storeNum) wizard.data.manualItemNum = String(e.storeNum);
    if (e.itemType) wizard.data.manualItemType = String(e.itemType);
    // (review) no number is guessed from the name — a year, a scale or a length
    // in a store's title is not an item number; he types it if he knows it
    wizard.data.manualDesc = String(e.name || '');
    wizard.steps = getSteps('collection');
    wizard.step = 0;
    renderWizardStep();
    if (typeof showToast === 'function') showToast(_alW('gotItOwn').replace('{name}', String(e.name || '')), 3500);
  }, 150);
}
if (typeof window !== 'undefined') {
  window.rrAddLinkOpen = rrAddLinkOpen; window.rrAddLinkClose = _alClose; window.rrAddLinkUrl = rrAddLinkUrl;
  window.rrAddLinkPick = rrAddLinkPick; window.rrAddLinkField = rrAddLinkField; window.rrAddLinkGift = rrAddLinkGift;
  window.rrAddLinkSave = rrAddLinkSave; window.rrAddLinkMatch = rrAddLinkMatch; window.rrAddLinkNumbers = rrAddLinkNumbers;
  window.rrAddLinkGuessNum = rrAddLinkGuessNum; window.rrAddLinkGuessType = rrAddLinkGuessType;   // linknumtype
  window.rrAddLinkSet = rrAddLinkSet;
  window.rrAddLinkEdit = rrAddLinkEdit; window.rrAddLinkEditClose = rrAddLinkEditClose; window.rrAddLinkEditSave = rrAddLinkEditSave;
}

// ── v0.9.2076 — THE 📷 SHOWS YOUR COPY'S PHOTO ─────────────────────────────
// The 📷 on an Upgrade entry put pd.photoItem — the item's Drive photo FOLDER
// link — into an <img src>. A folder link is never a picture, so the 📷 opened
// an empty box on every device; on an iPhone the box's own onerror then threw
// ("null is not an object") once the list had redrawn under it.
// Now the box is filled the way the collection list and the dashboard fill
// theirs: _thumbFor (dashboard.js) finds the folder's first photo once per copy
// and remembers it on the device; loadDriveThumb (drive.js) paints it. The copy
// is the one the entry points at — its inventoryId — not whichever copy of the
// number came first (the number-only first-find class).
function _wuOwnedCopy(u) {
  if (!u || !state || !state.personalData) return null;
  var all = Object.values(state.personalData);
  if (u.inventoryId) {
    var mine = all.find(function (p) { return p && p.owned && String(p.inventoryId || '') === String(u.inventoryId); });
    if (mine) return mine;
  }
  return all.find(function (p) { return p && p.owned && rrSameNum(p.itemNum, u.itemNum) && rrSameVar(p.variation, u.variation); }) || null;
}
// (R7 2026-11-08: the inline 📷 box is gone from the card and the row — 📷 View Mine in the ⋯
// sheet opens your copy's page, photos and all. _wuOwnedCopy above still names the copy.)

// Phase 3: signature is now (ugKey). The entry has the itemNum + inventoryId
// pointing at the user's actual owned copy.
function _upgradeViewMine(ugKey) {
  const ug = state.upgradeData[ugKey];
  if (!ug) { showToast('Upgrade entry not found'); return; }
  const master = findMaster(ug.itemNum, ug.variation || '', _partsOwnedRow(ug.inventoryId) || ug);   // v0.9.1821: the owned copy names its catalog
  if (master) {
    // v0.9.1761: the upgrade entry points at the user's actual owned copy —
    // use it, instead of opening whichever copy of the number came first.
    showItemDetailPage(_masterIdxOf(master),
      ug.inventoryId || (typeof rrCopyInvFor === 'function' ? rrCopyInvFor(ug.itemNum, ug.variation) : ''));
  } else {
    showToast('Item not found in master catalog');
  }
}

// ── Pick item for Upgrade entry (Session 161+) ──
// Opens a picker modal listing the user's owned items so they can choose
// which one to target with a new Upgrade entry. After selecting, opens the
// existing showAddToUpgradeModal flow with the picked item's details.
// v0.9.750 (Brad): "item picker should match the add to sales list picker" —
// same shared components as the sell flow: _wpFoldGroups (groups collapse to
// the powered lead + 🔗 chip), _wpSellFilterRow (Maker / Prewar-Postwar-Modern
// / Type / Scale, options from OWNED rows), _wpSellFilterPass, _wpMatchesQ
// (search matches folded mates too).
window._upgPickApply = function () {
  var el = document.getElementById('upg-pick-list');
  if (!el) return;
  var q = ((document.getElementById('upg-pick-q') || {}).value || '').toLowerCase();
  var entries = Object.entries(state.personalData || {}).filter(function (e) {
    var p = e[1];
    return p && p.owned && p.itemNum && !/-(BOX|MBOX)$/i.test(String(p.itemNum || ''));
  });
  var folded = (typeof _wpFoldGroups === 'function') ? _wpFoldGroups(entries) : entries;
  folded = folded.filter(function (e) {
    var okQ = (typeof _wpMatchesQ === 'function') ? _wpMatchesQ(e, q) : true;
    var okF = (typeof _wpSellFilterPass === 'function') ? _wpSellFilterPass(e) : true;
    return okQ && okF;
  });
  folded.sort(function (a, b) { return String(a[1].itemNum || '').localeCompare(String(b[1].itemNum || ''), undefined, { numeric: true }); });
  if (!folded.length) {
    el.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--text-dim);font-size:0.82rem">No matches</div>';
    return;
  }
  el.innerHTML = folded.map(function (entry) {
    var p = entry[1];
    var master = (String(p.era || '') === 'Manual') ? {} : (findMaster(p.itemNum, p.variation || '', p) || {});
    var name = (p.roadName ? p.roadName + rrOwnStar(p, 'roadName') : '') || master.roadName || p.description || master.itemType || p.itemType || '';
    var chip = (typeof _wpGroupChip === 'function') ? _wpGroupChip(p, entry._mates) : '';
    var cond = p.condition ? parseInt(p.condition) : null;
    var condClass = cond >= 9 ? 'cond-9' : cond >= 7 ? 'cond-7' : cond >= 5 ? 'cond-5' : cond ? 'cond-low' : '';
    var escVar = (p.variation || '').replace(/'/g, "\\'");
    return '<button onclick="document.getElementById(\'upgrade-pick-modal\').remove();'
      + 'showAddToUpgradeModal(\'' + p.itemNum + '\',\'' + escVar + '\',' + (p.row || 0) + ',\'' + (p.inventoryId || '') + '\')" '
      + 'style="display:flex;align-items:center;gap:0.6rem;padding:0.65rem 0.85rem;border-radius:8px;'
      + 'background:var(--surface2);border:1px solid var(--border);width:100%;cursor:pointer;'
      + 'font-family:var(--font-body);text-align:left;margin-bottom:0.35rem">'
      + '<div style="flex:1;min-width:0">'
      +   '<div style="font-family:var(--font-mono);color:var(--t-accent);font-size:0.92rem;font-weight:600;display:flex;align-items:center;gap:0.4rem">'
      +     p.itemNum + (p.variation ? ' <span style="color:var(--text-dim);font-size:0.78rem">var ' + p.variation + '</span>' : '') + chip
      +   '</div>'
      +   (name ? '<div style="font-size:0.78rem;color:var(--text-mid);margin-top:0.15rem">' + rrEsc(name) + '</div>' : '')
      + '</div>'
      + (cond !== null ? '<span style="font-size:0.78rem;display:flex;align-items:center;gap:0.3rem"><span class="condition-pip ' + condClass + '"></span>' + cond + '</span>' : '')
      + '</button>';
  }).join('');
};
window._upgPickFilter = window._upgPickApply;   // legacy alias

function pickItemForUpgrade() {
  if (typeof rrAddAllowed === 'function' && !rrAddAllowed('want')) return;   // v0.9.2071: Want/Upgrade off here
  var owned = Object.values(state.personalData || {}).filter(function (p) { return p && p.owned && p.itemNum; });
  if (owned.length === 0) {
    showToast('Your collection is empty — add items first', 3000, true);
    return;
  }
  var _old = document.getElementById('upgrade-pick-modal');
  if (_old) _old.remove();
  var overlay = document.createElement('div');
  overlay.id = 'upgrade-pick-modal';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:10001;display:flex;align-items:center;justify-content:center;padding:1.25rem';
  rrDismissGuard(overlay);   // v0.9.1785
  overlay.innerHTML =
    '<div class="rr-card rr-card-flex" style="max-height:80dvh">'
    + '<button aria-label="Close" onclick="document.getElementById(\'upgrade-pick-modal\').remove()" style="position:absolute;top:0.75rem;right:0.75rem;background:none;border:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer">\u2715</button>'
    // v0.9.1139 (Brad): the purple "Add to Upgrade List" row said the same thing
    // as the line beneath it, in a colour no other modal heading uses. Dropped \u2014
    // the instruction IS the heading now, at heading size and weight, in cream
    // like every other modal. Purple stays everywhere it carries meaning (the
    // Upgrade buttons, target-condition values, the list accent); it simply is
    // not a title colour any more.
    + '<div class="rr-card-title">Pick the item you\'d like to upgrade</div>'
    + '<div style="display:flex;gap:0.4rem;margin-bottom:0.45rem">'
    +   '<input id="upg-pick-q" type="text" placeholder="Search # or name\u2026" oninput="_upgPickApply()" style="flex:1;min-width:0;padding:0.5rem 0.65rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:17px;min-height:46px">'
    + '</div>'
    + ((typeof _wpSellFilterRow === 'function') ? _wpSellFilterRow('_upgPickApply()') : '')
    + '<div id="upg-pick-list" style="overflow-y:auto;flex:1"></div>'
    + '</div>';
  document.body.appendChild(overlay);
  // v0.9.1786: BackStack is wired by rrDismissGuard above — one place, not two.
  _upgPickApply();
}
if (typeof window !== 'undefined') window.pickItemForUpgrade = pickItemForUpgrade;

function showAddToUpgradeModal(itemNum, variation, pdRow, invId, groupMode) {
  // Session 159 Phase 2: look up the EXACT copy the user clicked on,
  // not just any matching itemNum/variation. The previous lookup
  // (state.personalData[`${itemNum}|${variation}|${pdRow}`]) was wrong
  // — state.personalData is keyed by inventoryId, not by that composite.
  // So the lookup always returned undefined, fell through to first-match,
  // and grabbed copy #1 even when the user clicked copy #2.
  let pd;
  if (invId && state.personalData[invId]) pd = state.personalData[invId];
  if (!pd && pdRow && typeof findPDKeyByRow === 'function') {
    const _pdKey = findPDKeyByRow(itemNum, variation, pdRow);
    if (_pdKey) pd = state.personalData[_pdKey];
  }
  // v0.9.1252 (row-identity audit, finding 6): this last-resort .find() is
  // first-one-wins, which is the very thing the comment above says was wrong.
  // With one copy there is nothing to get wrong; with several, picking the
  // first silently files the Upgrade against a copy the user was not looking
  // at. Be sure or do nothing — the same rule as the photo crop (v0.9.1238).
  if (!pd) {
    const _cands = Object.values(state.personalData).filter(p =>
      p.owned && rrSameNum(p.itemNum, itemNum) && rrSameVar(p.variation, variation));
    if (_cands.length === 1) pd = _cands[0];
    else if (_cands.length > 1) {
      console.warn('[showAddToUpgradeModal] ' + _cands.length + ' copies of ' + itemNum +
        ' and nothing to tell them apart — not guessing.');
      if (typeof showToast === 'function') {
        showToast('You own more than one of these — open the copy you mean from your collection and add the upgrade from there.', 5000, true);
      }
      return;
    }
  }

  // Session 162: grouped-row Upgrade chooser. If this copy is part of a group
  // with more than one real piece (engine + tender, AA/AB/ABA — boxes and
  // instruction sheets excluded), ask whole-set vs just-this (default: set).
  // groupMode 'all'/'one' means the user already chose, so don't re-ask.
  var _grpReal = (pd && pd.groupId)
    ? Object.values(state.personalData).filter(function(p){
        return p && p.groupId === pd.groupId && p.owned
          && (typeof _grpKind !== 'function' || _grpKind(p.itemNum) === 'item');
      })
    : [];
  if (!groupMode && _grpReal.length > 1) { _chooseUpgradeScope(itemNum, variation, pdRow, invId, pd); return; }
  var _isAllUpg = (groupMode === 'all') && _grpReal.length > 1;
  window._upgGroupPieces = _isAllUpg
    ? _grpReal.map(function(p){ return { itemNum: p.itemNum, variation: p.variation || '', invId: p.inventoryId || '' }; })
    : null;
  // Phase 3: state.upgradeData is keyed by inventoryId. Look up by THIS copy's
  // inventoryId; fall back to a one-time scan for legacy rows whose entry has
  // a blank Inventory ID column (they'd be stored under legacy-row-N keys).
  const _invId = pd && pd.inventoryId ? pd.inventoryId : '';
  let existing = (_invId && state.upgradeData[_invId]) || null;
  if (!existing && _invId) {
    existing = Object.values(state.upgradeData || {}).find(function(e) {
      return e && e.inventoryId === _invId;
    }) || null;
  }
  existing = existing || {};
  const master = rrOwnShown(findMaster(itemNum, (pd && pd.variation) || '', pd || null), pd);   // v0.9.1821; ownwords
  const name = master ? (master.roadName || master.itemType || itemNum) : itemNum;
  const myCond = pd && pd.condition ? pd.condition : '';

  var _escVarU = (variation||'').replace(/'/g, "\\'");
  var _invU = pd && pd.inventoryId ? pd.inventoryId : '';
  var _hdrNumHtml = _isAllUpg
    ? '<div style="font-family:var(--font-mono);font-size:0.9rem;color:var(--t-accent);margin-bottom:0.1rem">Set: ' + _grpReal.map(function(p){ return p.itemNum; }).join(' + ') + '</div>'
    : '<div style="font-family:var(--font-mono);font-size:0.9rem;color:var(--t-accent);margin-bottom:0.1rem">' + itemNum + (variation ? ' <span style="color:var(--text-dim);font-size:0.8rem">' + variation + '</span>' : '') + '</div>';
  var _saveBtnHtml = _isAllUpg
    ? '<button onclick="saveUpgradeGroup(this)" style="padding:0.6rem;border-radius:8px;background:#8b5cf6;color:#fff;border:none;font-family:var(--font-body);font-size:0.9rem;font-weight:600;cursor:pointer;margin-top:0.25rem">+ Add set (' + _grpReal.length + ' items) to Upgrade List</button>'
    : '<button onclick="saveUpgradeItem(\'' + itemNum + '\',\'' + _escVarU + '\',' + (existing.row||0) + ',\'' + _invU + '\',this)" style="padding:0.6rem;border-radius:8px;background:#8b5cf6;color:#fff;border:none;font-family:var(--font-body);font-size:0.9rem;font-weight:600;cursor:pointer;margin-top:0.25rem">' + (existing.row ? 'Update Upgrade Entry' : '+ Add to Upgrade List') + '</button>';
  const old = document.getElementById('upgrade-add-modal');
  if (old) old.remove();
  const overlay = document.createElement('div');
  overlay.id = 'upgrade-add-modal';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:10001;display:flex;align-items:center;justify-content:center;padding:1.25rem';
  rrDismissGuard(overlay);   // v0.9.1785

  overlay.innerHTML = `
    <div class="rr-card">
      <button aria-label="Close" onclick="document.getElementById('upgrade-add-modal').remove()" style="position:absolute;top:0.75rem;right:0.75rem;background:none;border:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer">✕</button>
      <!-- v0.9.1139: matched to the picker — cream, not purple. This one KEEPS
           its title text, because unlike the picker there is no instruction line
           to promote, and the item number below it does not say what you are
           about to do with the item. The ↑ carries the Upgrade identity now. -->
      <div class="rr-card-title">↑ Add to Upgrade List</div>
      ${_hdrNumHtml}
      <div style="font-size:0.82rem;color:var(--text-mid);margin-bottom:1rem">${rrEsc(name)}${myCond ? ' · Current condition: ' + myCond : ''}</div>
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div>
          <label style="font-size:0.78rem;color:var(--text-dim);display:block;margin-bottom:0.25rem">Priority</label>
          <select id="upg-priority" style="width:100%;padding:0.4rem 0.5rem;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.85rem">
            <option value="High" ${(existing.priority||'Medium')==='High'?'selected':''}>High</option>
            <option value="Medium" ${(existing.priority||'Medium')==='Medium'?'selected':''}>Medium</option>
            <option value="Low" ${(existing.priority||'Medium')==='Low'?'selected':''}>Low</option>
          </select>
        </div>
        <div>
          <label style="font-size:0.78rem;color:var(--text-dim);display:block;margin-bottom:0.25rem">Target Condition (1–10)</label>
          <select id="upg-target-cond" style="width:100%;padding:0.4rem 0.5rem;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.85rem">
            <option value="">Not specified</option>
            ${[...Array(10)].map((_,i)=>{const v=10-i; return `<option value="${v}" ${(existing.targetCondition||'')==String(v)?'selected':''}>${v}</option>`;}).join('')}
          </select>
        </div>
        <div>
          <label style="font-size:0.78rem;color:var(--text-dim);display:block;margin-bottom:0.25rem">Max Price I'd Pay</label>
          <input id="upg-max-price" type="number" min="0" placeholder="e.g. 150" value="${existing.maxPrice||''}" style="width:100%;box-sizing:border-box;padding:0.4rem 0.5rem;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-mono);font-size:0.85rem">
        </div>
        <div>
          <label style="font-size:0.78rem;color:var(--text-dim);display:block;margin-bottom:0.25rem">Notes</label>
          <textarea id="upg-notes" rows="2" placeholder="e.g. needs to have original box" style="width:100%;box-sizing:border-box;padding:0.4rem 0.5rem;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.85rem;resize:vertical">${existing.notes||''}</textarea>
        </div>
        ${_saveBtnHtml}
      </div>
    </div>`;
  document.body.appendChild(overlay);
  // v0.9.1786: BackStack is wired by rrDismissGuard above — one place, not two.
}

// Phase 3: signature unchanged (modal already passes invId). Reload after
// save keys by inventoryId directly.
// Session 162: chooser shown when Upgrade is tapped on a grouped row.
// Whole-set is the emphasized default; "just this piece" is the secondary.
function _chooseUpgradeScope(itemNum, variation, pdRow, invId, pd) {
  var pieces = Object.values(state.personalData).filter(function(p){
    return p && p.groupId === pd.groupId && p.owned
      && (typeof _grpKind !== 'function' || _grpKind(p.itemNum) === 'item');
  });
  var listTxt = pieces.map(function(p){ return p.itemNum; }).join(' + ');
  var _old = document.getElementById('upgrade-scope-modal');
  if (_old) _old.remove();
  var overlay = document.createElement('div');
  overlay.id = 'upgrade-scope-modal';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:10002;display:flex;align-items:center;justify-content:center;padding:1.25rem';
  rrDismissGuard(overlay);   // v0.9.1790: a backdrop click does nothing (Brad: "never close if you pick outside")
  overlay.innerHTML =
    '<div class="rr-card">'
    // v0.9.1139: third of the three purple headings, matched to the other two.
    + '<div class="rr-card-title">↑ Add to Upgrade List</div>'
    + '<div style="font-size:0.84rem;color:var(--text-mid);margin-bottom:1rem">This is a grouped item (<strong style="color:var(--text)">' + listTxt + '</strong>). Add the whole set, or just this piece?</div>'
    + '<div style="display:flex;flex-direction:column;gap:0.5rem">'
    + '<button id="_ugs-all" style="padding:0.8rem 1rem;border-radius:10px;border:2px solid #8b5cf6;background:#8b5cf6;color:#fff;font-family:var(--font-body);font-size:0.9rem;font-weight:700;cursor:pointer;text-align:left">Upgrade the whole set<br><span style="font-weight:400;font-size:0.78rem;opacity:0.85">Add all ' + pieces.length + ' pieces to your Upgrade list</span></button>'
    + '<button id="_ugs-one" style="padding:0.8rem 1rem;border-radius:10px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.9rem;font-weight:600;cursor:pointer;text-align:left">Just ' + itemNum + '<br><span style="font-weight:400;font-size:0.78rem;color:var(--text-dim)">Add only this piece</span></button>'
    + '<button id="_ugs-cancel" style="padding:0.6rem;border-radius:10px;border:1px solid var(--border);background:none;color:var(--text-dim);font-family:var(--font-body);font-size:0.85rem;cursor:pointer">Cancel</button>'
    + '</div></div>';
  document.body.appendChild(overlay);
  // v0.9.1790: BackStack is wired by rrDismissGuard above — one place, not two.
  document.getElementById('_ugs-all').onclick = function(){ overlay.remove(); showAddToUpgradeModal(itemNum, variation, pdRow, invId, 'all'); };
  document.getElementById('_ugs-one').onclick = function(){ overlay.remove(); showAddToUpgradeModal(itemNum, variation, pdRow, invId, 'one'); };
  document.getElementById('_ugs-cancel').onclick = function(){ overlay.remove(); };
}

// Session 162: save one Upgrade entry per piece of a grouped set, using the
// single set of details entered once. Mirrors saveUpgradeItem's reload.
// v0.9.2047 (known-problems sweep): the pop-up stays open while it saves and
// its button stayed live — a quick second tap added every piece TWICE. Both
// Upgrade saves now run through rrOnce (wizard-utils.js): the second tap does
// nothing, the button reads "Saving…" until the first finishes.
function saveUpgradeGroup(btn) {
  return rrOnce('upgrade-save', function () { return _saveUpgradeGroupNow(); }, btn);
}
async function _saveUpgradeGroupNow() {
  const priority = document.getElementById('upg-priority')?.value || 'Medium';
  const targetCond = document.getElementById('upg-target-cond')?.value || '';
  const maxPrice = document.getElementById('upg-max-price')?.value || '';
  const notes = document.getElementById('upg-notes')?.value || '';
  const pieces = window._upgGroupPieces || [];
  const sheetId = state.personalSheetId;
  if (!sheetId) { showToast('Not connected to a sheet'); return; }
  if (!pieces.length) { showToast('No items to add'); return; }
  try {
    for (const pc of pieces) {
      const mfr = rrMakerOf({ copy: (pc.invId && typeof _rrPdByInv === 'function' && _rrPdByInv(pc.invId)) || pc });   // 2026-11-03: the owned copy's maker
      const _wuRow = [pc.itemNum, pc.variation || '', 'Upgrade', priority, maxPrice, targetCond, pc.invId || '', notes, mfr];
      const existing = pc.invId ? state.upgradeData[pc.invId] : null;
      if (existing && existing.row > 0) {
        await rrVerifiedRowUpdate(sheetId, 'Want-Upgrade List', existing.row, rrWuRowRange(existing.row), [_wuRow], { num: existing.itemNum || '', invId: existing.inventoryId || '' }, 'Want list');
      } else {
        await sheetsAppend(sheetId, rrWuAppendRange(), [_wuRow]);
      }
    }
    const res = await sheetsGet(sheetId, rrWuDataRange());
    state.upgradeData = {};
    (res.values || []).forEach((r, idx) => {
      if (!r[0] || r[0] === 'Item Number') return;
      const _row = idx + 3;
      const _s = (v) => (v !== null && v !== undefined && v !== '') ? String(v) : '';
      if (_s(r[2]).toLowerCase() !== 'upgrade') return;
      const _ugEntry = { row: _row, itemNum: _s(r[0]), variation: _s(r[1]), priority: _s(r[3]) || 'Medium', targetCondition: _s(r[5]), maxPrice: _s(r[4]), notes: _s(r[7]), inventoryId: _s(r[6]), manufacturer: _s(r[8]), listType: 'Upgrade' };   // 2026-11-03: blank stays blank
      const _k = _ugEntry.inventoryId || ('legacy-row-' + _row);
      state.upgradeData[_k] = _ugEntry;
    });
    window._upgGroupPieces = null;
    const modal = document.getElementById('upgrade-add-modal');
    if (modal) modal.remove();
    showToast('✓ Added ' + pieces.length + ' items to Upgrade List');
    buildDashboard();
    if (typeof renderBrowse === 'function') renderBrowse();
    if (typeof _cachePersonalData === 'function') _cachePersonalData();
    const badge = document.getElementById('nav-wishlist-count');
    if (badge) badge.textContent = ((typeof wishlistFoldedCount === 'function') ? wishlistFoldedCount() : Object.values(state.upgradeData).length).toLocaleString();   // v0.9.722
  } catch(e) {
    showToast('Error saving — check connection');
    console.error(e);
  }
}

function saveUpgradeItem(itemNum, variation, existingRow, invId, btn) {
  return rrOnce('upgrade-save', function () { return _saveUpgradeItemNow(itemNum, variation, existingRow, invId); }, btn);
}
async function _saveUpgradeItemNow(itemNum, variation, existingRow, invId) {
  const priority = document.getElementById('upg-priority')?.value || 'Medium';
  const targetCond = document.getElementById('upg-target-cond')?.value || '';
  const maxPrice = document.getElementById('upg-max-price')?.value || '';
  const notes = document.getElementById('upg-notes')?.value || '';
  const row = [itemNum, variation||'', priority, targetCond, maxPrice, notes, invId || '', rrMakerOf({ copy: (invId && typeof _rrPdByInv === 'function' && _rrPdByInv(invId)) || { itemNum: itemNum, variation: variation || '' } })];   // 2026-11-03: the owned copy's maker
  const sheetId = state.personalSheetId;
  if (!sheetId) { showToast('Not connected to a sheet'); return; }
  try {
    if (existingRow > 0) {
      // Want-Upgrade combined: write 9-col row with List Type='Upgrade'.
      // Old 8-col [itemNum,var,priority,targetCond,maxPrice,notes,invId,mfr]
      // -> 9-col [itemNum,var,'Upgrade',priority,targetPrice,targetCond,invId,notes,mfr]
      const _wuRow = [row[0], row[1], 'Upgrade', row[2], row[4], row[3], row[6], row[5], row[7]];
      await rrVerifiedRowUpdate(sheetId, 'Want-Upgrade List', existingRow, rrWuRowRange(existingRow), [_wuRow], { num: itemNum || '', invId: invId || '' }, 'Want list');
    } else {
      // Want-Upgrade combined: append 9-col row with List Type='Upgrade'.
      const _wuAppendRow = [row[0], row[1], 'Upgrade', row[2], row[4], row[3], row[6], row[5], row[7]];
      await sheetsAppend(sheetId, rrWuAppendRange(), [_wuAppendRow]);
    }
    // Reload data — key by inventoryId
    const res = await sheetsGet(sheetId, rrWuDataRange());
    state.upgradeData = {};
    (res.values || []).forEach((r, idx) => {
      if (!r[0] || r[0] === 'Item Number') return;
      const _row = idx + 3;
      // Row-builder String coercion (memory rule): UNFORMATTED_VALUE returns numbers.
      const _s = (v) => (v !== null && v !== undefined && v !== '') ? String(v) : '';
      // Want-Upgrade 9-col schema (Session 161+):
      // A=Item#, B=Var, C=ListType, D=Priority, E=Target Price,
      // F=Target Condition, G=Upgrading Inventory ID, H=Notes, I=Manufacturer.
      // Skip Want rows in this post-save Upgrade refresh.
      if (_s(r[2]).toLowerCase() !== 'upgrade') return;
      const _ugEntry = {
        row: _row, itemNum: _s(r[0]), variation: _s(r[1]),
        priority: _s(r[3]) || 'Medium',
        targetCondition: _s(r[5]),
        maxPrice: _s(r[4]),  // Target Price column
        notes: _s(r[7]),
        inventoryId: _s(r[6]),  // Upgrading Inventory ID column
        manufacturer: _s(r[8]),   // 2026-11-03: blank stays blank
        listType: 'Upgrade',
      };
      const _k = _ugEntry.inventoryId || ('legacy-row-' + _row);
      state.upgradeData[_k] = _ugEntry;
    });
    const modal = document.getElementById('upgrade-add-modal');
    if (modal) modal.remove();
    showToast('✓ Added to Upgrade List');
    buildDashboard();
    if (typeof renderBrowse === 'function') renderBrowse();  // Phase 3c: refresh badges
    if (typeof _cachePersonalData === 'function') _cachePersonalData();
    const badge = document.getElementById('nav-wishlist-count');
    if (badge) badge.textContent = ((typeof wishlistFoldedCount === 'function') ? wishlistFoldedCount() : Object.values(state.upgradeData).length).toLocaleString();   // v0.9.722
  } catch(e) {
    showToast('Error saving — check connection');
    console.error(e);
  }
}

// Audit finding 9 (2026-11-04): the Upgrade row's Remove BUTTON asks first,
// the same way the Want row's does (removeWantItem). The question lives here,
// at the button, because removeUpgradeItem is also the quiet last step of
// "Got It" (_upgradeGotItFinish), where the person has already decided.
// 2026-11-25 (upgradesets): on a SET (mateKeys = the other pieces' keys, "a|b")
// it asks once and clears every piece; if the lead's row is refused, nothing
// else changes; a piece the sheet refuses stays listed (its own row).
async function removeUpgradeItemAsk(ugKey, mateKeys) {
  var _mates = String(mateKeys || '').split('|').filter(function (k) { return k && k !== ugKey && state.upgradeData && state.upgradeData[k]; });
  var _q = _mates.length ? ('Remove this set (' + (_mates.length + 1) + ' pieces) from your Upgrade List?') : 'Remove this item from your Upgrade List?';
  if (!(await appConfirm(_q, { danger: true, ok: 'Remove' }))) return;
  if (!_mates.length) return removeUpgradeItem(ugKey);
  await removeUpgradeItem(ugKey, { quiet: true });
  if (state.upgradeData[ugKey]) return;   // the lead could not be cleared: nothing changes
  for (var _i = 0; _i < _mates.length; _i++) await removeUpgradeItem(_mates[_i], { quiet: true });
  showToast('Removed from Upgrade List');
}
if (typeof window !== 'undefined') window.removeUpgradeItemAsk = removeUpgradeItemAsk;

// Phase 3: signature is now (ugKey). ugKey is the inventoryId (or
// 'legacy-row-N' fallback) of the Upgrade entry to remove.
async function removeUpgradeItem(ugKey, opts) {   // opts.quiet (2026-11-25 upgradesets): no toast — a set says it once
  if (!state.personalSheetId) return;
  const ug = state.upgradeData[ugKey];
  if (!ug || !ug.row) { showToast('Upgrade entry not found'); return; }
  try {
    if (!(await rrVerifiedRowUpdate(state.personalSheetId, 'Want-Upgrade List', ug.row, rrWuRowRange(ug.row), [rrWuBlankRow()], { num: ug.itemNum || '', invId: ug.inventoryId || '' }, 'Want list'))) return;
    delete state.upgradeData[ugKey];
    if (!(opts && opts.quiet)) showToast('Removed from Upgrade List');
    buildUpgradePage();
    buildDashboard();
    const badge = document.getElementById('nav-wishlist-count');
    if (badge) { const c = (typeof wishlistFoldedCount === 'function') ? wishlistFoldedCount() : Object.values(state.upgradeData).length; badge.textContent = c > 0 ? c : '—'; }   // v0.9.722
  } catch(e) {
    showToast('Error removing item');
  }
}

// Phase 3: signature is now (ugKey). Look up the entry to render its display name.
function upgradeGotIt(ugKey, mateKeys) {   // mateKeys (2026-11-25 upgradesets): the set's other pieces, "a|b"
  // Brad's preference (Session 161+): "Got It" should open the Add wizard
  // pre-filled with the item info + target condition/price as suggestions so
  // the user can capture condition / price-paid / photos in one flow.
  // Wishlist cleanup is handled via the wizard's banner + save hook.
  // (v0.9.1821: the old #upgrade-gotit-modal and its builder are gone — nothing to clear.)
  const ug = state.upgradeData[ugKey];
  if (!ug) { showToast('Upgrade entry not found'); return; }
  const itemNum = ug.itemNum;
  const variation = ug.variation || '';
  openWizard('collection');
  setTimeout(function() {
    if (typeof wizard === 'undefined' || !wizard) return;
    // Look up master row (prefer variation match; fall back to any)
    const master = findMaster(itemNum, variation, _partsOwnedRow(ug.inventoryId) || ug);   // v0.9.1821
    // Seed
    wizard.data._fromUpgradeList = true;
    wizard.data._fromUpgradeKey = ugKey;
    wizard.data._rawItemNum = itemNum;
    wizard.data.itemNum = itemNum;
    if (variation) wizard.data.variation = variation;
    wizard.data.itemCategory = 'lionel';
    // 2026-11-25 (upgradesets, [stated] Brad 15:40 CT "Fix now"): Got It on an
    // Upgrade SET adds the whole set, the SAME way the Want list's Got It does
    // (_wcPartnersOf + _wcSeedGrouping) — only partners that are pieces of THIS
    // row — and the save takes every piece it added off the Upgrade list.
    var _ugMates = String(mateKeys || '').split('|').filter(function (k) { return k && k !== ugKey && state.upgradeData[k]; })
      .map(function (k) { return { num: String(state.upgradeData[k].itemNum || ''), key: k }; });
    if (_ugMates.length) {
      // 2026-11-27 (upgradesets3): the catalog's "2343T" is the set's "2343T-D" (one rule, app.js _wantPieceKey)
      var _ugPk = (typeof _wantPieceKey === 'function') ? _wantPieceKey : _wcNorm;
      var _ugIn = function (n) { return n && _ugMates.some(function (m) { return _ugPk(m.num) === _ugPk(n); }) ? n : ''; };
      var _ugP = _wcPartnersOf(itemNum);
      _wcSeedGrouping(wizard.data, itemNum, _ugIn(_ugP.tender), _ugIn(_ugP.bunit), _ugIn(_ugP.dummy));
      wizard.data._fromUpgradeMateKeys = _ugMates;
    }
    wizard.data._itemGrouping = wizard.data._itemGrouping || 'single';
    wizard.data.entryMode = wizard.data.entryMode || 'full';
    // v0.9.1920 (Brad): the upgrade's target condition / max price stay on the
    // list — what you hoped for is not what you got (same rule as the want list).
    if (master) {
      wizard.matchedItem = master;
      if (!wizard.data._era) {
        var _inferredEra = (typeof eraForTab === 'function') ? eraForTab(master._tab) : null;
        if (_inferredEra) {
          wizard.data._era = _inferredEra;
        } else {
          var _tab = String(master._tab || '').toLowerCase();
          if (_tab.includes('mpc') || _tab.includes('modern')) wizard.data._era = 'mpc';
          else if (_tab.includes('pre-war') || _tab.includes('prewar')) wizard.data._era = 'prewar';
          else wizard.data._era = 'pw';
        }
      }
    }
    // Advance through the lookup steps to land on Condition & Details
    if (_ugMates.length) {
      // 2026-11-25 (upgradesets): a set lands where the Want list's Got It lands —
      // the step list rebuilt for the set, then Condition & Details.
      wizard.steps = getSteps('collection');
      var _ugT = wizard.steps.findIndex(function (s) { return s.id === 'conditionDetails'; });
      if (_ugT < 0) _ugT = wizard.steps.findIndex(function (s) { return s.id === 'itemNumGrouping'; });
      wizard.step = _ugT >= 0 ? _ugT : 0;
      if (typeof renderWizardStep === 'function') renderWizardStep();
      return;
    }
    var skipIds = new Set(['itemNumGrouping','itemPicker','variation','entryMode','itemCategory']);
    while (wizard.step < wizard.steps.length - 1) {
      var s = wizard.steps[wizard.step];
      if (skipIds.has(s.id) || (s.skipIf && s.skipIf(wizard.data))) wizard.step++;
      else break;
    }
    if (typeof renderWizardStep === 'function') renderWizardStep();
  }, 0);
}

// Legacy stub kept so old onclick handlers from any cached HTML don't 500.
function _upgradeGotItModalLegacy(ugKey) { upgradeGotIt(ugKey); }
// v0.9.1821: _upgradeGotItOldStart deleted — no caller anywhere, and it looked the
// number up with no maker (the loaded-gun kind of dead code).

// Phase 3: signature is now (ugKey, action).
async function _upgradeGotItFinish(ugKey, action) {
  const upgradeEntry = state.upgradeData[ugKey];
  const itemNum = upgradeEntry ? upgradeEntry.itemNum : '';
  const variation = upgradeEntry ? (upgradeEntry.variation || '') : '';
  // Remove from upgrade list
  if (upgradeEntry) await removeUpgradeItem(ugKey);
  if (action === 'forsale') {
    // Navigate to for sale flow for this item
    const master = findMaster(itemNum, variation, (upgradeEntry && _partsOwnedRow(upgradeEntry.inventoryId)) || upgradeEntry || null);   // v0.9.1821
    const idx = master ? _masterIdxOf(master) : -1;
    if (idx >= 0) collectionActionForSale(idx, itemNum, variation, null, upgradeEntry ? upgradeEntry.inventoryId : '');
    else showToast('Navigate to My Collection to list for sale');
  } else if (action === 'remove') {
    // Phase 3: prefer the upgrade entry's inventoryId so we remove the exact copy.
    let pd = null;
    if (upgradeEntry && upgradeEntry.inventoryId && state.personalData[upgradeEntry.inventoryId]) {
      pd = state.personalData[upgradeEntry.inventoryId];
    } else {
      // v0.9.1761: no id on the upgrade entry. One owned copy is knowledge;
      // several is a question, and a Remove must never answer it itself.
      const _ugCands = (typeof rrOwnedCopyKeys === 'function') ? rrOwnedCopyKeys(itemNum, variation) : [];
      if (_ugCands.length > 1) {
        showToast('You own ' + _ugCands.length + ' of ' + (typeof rrNumLabel === 'function' ? rrNumLabel(itemNum) : 'No. ' + (itemNum)) + ' — open the one you mean and remove it from its own page.', 6000, true);
        return;
      }
      pd = _ugCands.length === 1 ? state.personalData[_ugCands[0]] : null;
    }
    if (pd) await removeCollectionItem(itemNum, variation, pd.row, pd.inventoryId);
    else showToast('Item not found in collection');
  } else {
    showToast('✓ Upgrade complete — entry removed from list');
  }
}



// ════════════════════════════════════════════════════════════════════
// PARTS NEEDED LIST (Session 162+) — standalone list of parts you're
// hunting for. Free-form (description + optional part#), can link to an
// owned item, has a Google search. Loaded on-demand (own sheet tab).
// Columns A-H: Part ID, Description, Part Number, For Item, For Inventory ID,
// Photo Link, Notes, Date Added.
// ════════════════════════════════════════════════════════════════════
// v0.9.1861: the tab is registered as a feature tab where it is born (config.js RR_FEATURE_TABS)
if (typeof rrFeatureTab === 'function') rrFeatureTab('Parts Needed');
async function _ensurePartsTab() {
  if (!state.personalSheetId || typeof accessToken === 'undefined' || !accessToken) return false;
  try {
    // v0.9.2038 (A10): both calls go through _withTokenRetry — a lapsed sign-in
    // is renewed and tried again instead of reading as "could not reach".
    var meta = await (await _withTokenRetry(function () { return fetch('https://sheets.googleapis.com/v4/spreadsheets/' + state.personalSheetId + '?fields=sheets.properties',
      { headers: { Authorization: 'Bearer ' + accessToken } }); })).json();
    // v0.9.1675: a failed metadata read (expired token → {error}) is not a
    // missing tab — bail rather than create-on-a-guess and queue a phantom
    // header write in the outbox.
    if (!meta || !Array.isArray(meta.sheets)) return false;
    var exists = meta.sheets.some(function (s) { return s.properties && s.properties.title === 'Parts Needed'; });
    if (exists) return true;
    await _withTokenRetry(function () { return fetch('https://sheets.googleapis.com/v4/spreadsheets/' + state.personalSheetId + ':batchUpdate', {
      method: 'POST', headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests: [{ addSheet: { properties: { title: 'Parts Needed', tabColor: { red: 0.62, green: 0.42, blue: 0.20 } } } }] })
    }); });
    await sheetsUpdate(state.personalSheetId, 'Parts Needed!A1', [['🔧 Parts Needed']]);
    // v0.9.2038: A2:M2 — thirteen headings need thirteen columns. The range said
    // A2:L2 (twelve) and Google refuses a write wider than its range, so a new
    // sheet's Parts Needed tab was made with no heading row at all.
    await sheetsUpdate(state.personalSheetId, 'Parts Needed!A2:M2',
      [['Part ID', 'Description', 'Part Number', 'For Item', 'For Inventory ID', 'Photo Link', 'Notes', 'Date Added', 'Status', 'Date Bought', 'Date Installed', 'Price Paid', 'Task ID']]);
    return true;
  } catch (e) { console.warn('[Parts] ensure tab failed', e && e.message); return false; }
}
// v0.9.1647 (phase 2): lifecycle columns I-L appended to EXISTING tabs
// (columns at the END — stability rule; blank Status means 'wanted', so
// old rows migrate by meaning alone, no rewrite).
async function _ensurePartsLifecycleCols() {
  try {
    var r = await sheetsGet(state.personalSheetId, 'Parts Needed!I2:M2').catch(function () { return { values: [] }; });
    var have = (r.values && r.values[0]) || [];
    if (String(have[0] || '') === 'Status' && String(have[4] || '') === 'Task ID') return true;
    await sheetsUpdate(state.personalSheetId, 'Parts Needed!I2:M2', [['Status', 'Date Bought', 'Date Installed', 'Price Paid', 'Task ID']]);   // v0.9.1666: Task ID (M) links a part to a Workbench task
    return true;
  } catch (e) { console.warn('[Parts] lifecycle cols failed', e && e.message); return false; }
}
if (typeof window !== 'undefined') { window._ensurePartsTab = _ensurePartsTab; window._ensurePartsLifecycleCols = _ensurePartsLifecycleCols; }

// v0.9.827: THE parts-row parser — used by the page below AND the offline
// snapshot loader in app-data.js (single source of truth).
function _parsePartsRows(values) {
  var parts = {};
  (values || []).forEach(function (r, idx) {
    if (!r[0] || r[0] === 'Part ID') return;
    var _s = function (v) { return (v !== null && v !== undefined && v !== '') ? String(v) : ''; };
    parts['p' + (idx + 3)] = {
      row: idx + 3, id: _s(r[0]), description: _s(r[1]), partNum: _s(r[2]),
      forItem: _s(r[3]), forInv: _s(r[4]), photo: _s(r[5]), notes: _s(r[6]), dateAdded: (typeof window._maintIsoDate === 'function' ? window._maintIsoDate(_s(r[7])) : _s(r[7])),   // v0.9.1669: serial dates back to ISO
      // v0.9.1647 lifecycle (I-L): blank status MEANS 'wanted' — zero-touch migration.
      status: _s(r[8]).toLowerCase() || 'wanted', dateBought: (typeof window._maintIsoDate === 'function' ? window._maintIsoDate(_s(r[9])) : _s(r[9])), dateInstalled: (typeof window._maintIsoDate === 'function' ? window._maintIsoDate(_s(r[10])) : _s(r[10])), pricePaid: _s(r[11]),
      taskId: _s(r[12])   // v0.9.1666: which Workbench task wants this part
    };
  });
  return parts;
}
if (typeof window !== 'undefined') window._parsePartsRows = _parsePartsRows;

// ════════════════════════════════════════════════════════════════════
// v0.9.1753 (Brad, 2026-09-15: "the parts needed, the maintenance button,
// the work bench and the parts bin all talk to each other, no duplicates or
// issues"). ONE row builder, ONE appender and ONE duplicate check behind
// every way a part reaches the Parts Needed tab — this page's Add form, the
// Maintenance card's Need-a-part popup, the bin's "Use one" — plus the words
// every surface shares. Change a label HERE and it changes everywhere.
// ════════════════════════════════════════════════════════════════════
var PARTS_COPY = {
  onTask: 'on task: ',                 // Parts Needed page: the part sits on an OPEN job
  taskDone: 'task done: ',             // … on a job already in the history
  taskGone: 'its task was removed',    // … the job it was on no longer exists
  boilerplate: ['for Workbench task', 'from the Workbench'],   // legacy notes the live task label replaces
  dupTitle: 'Already on your list',
  dupOpen: 'Open that one',
  dupAttach: 'Attach it to this job',
  dupAddAnyway: 'Add it anyway',
  dupOnJob: 'That part is already on this job.',
  whichJobTitle: 'Installed as part of which job?',
  whichJobNone: 'No job — just record it on the engine',
  whichEngine: 'Tell me which engine it went on first — pick it under “For item”, save, then press Installed again.',
  markDone: 'Mark “%s” complete too? It moves to the service history.',
  markDoneTitle: 'Is the job done too?',       // v0.9.1819: the app's own box, its two buttons
  markDoneYes: 'Mark it done',
  markDoneNo: 'Not yet',
  removeCard: 'Take “%s” off your Parts Needed list?',
  // 2026-11-02 ([stated] Brad's 84631 smoke funnels): a part write refused because the list on screen
  // was older than the sheet — the list is re-read and redrawn at once, and this says so.
  staleFixed: 'That part had already changed on your sheet \u2014 nothing was written. Your Parts list is up to date now.',
  cancel: 'Cancel'
};
function _partsEsc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
function _partsNorm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function _partsOwnedRow(inv) {
  if (!inv || !state.personalData) return null;
  return state.personalData[inv] || Object.values(state.personalData).find(function (x) { return x && String(x.inventoryId || '') === String(inv); }) || null;
}
// The row in tab order A–M. Identifier-ish cells get the apostrophe guard so
// Sheets never turns a part number, an id or a date into something else.
// v0.9.2038 (A5): the description and notes are what a person typed — written
// through rrSheetText (sheets.js) so "-" "+" "=" at the front stay words.
function _partsRowBuild(f) {
  f = f || {};
  var _t = function (v) { v = String(v || ''); return v && v.charAt(0) !== "'" ? "'" + v : v; };
  return [_t(f.id || ('part-' + Date.now())), rrSheetText(f.description || ''), _t(f.partNum), _t(f.forItem), _t(f.forInv),
          String(f.photo || ''), rrSheetText(f.notes || ''), _t(f.dateAdded || rrToday()),
          String(f.status || 'wanted'), _t(f.dateBought), _t(f.dateInstalled), String(f.price || ''), _t(f.taskId)];
}
// THE appender — the only sheetsAppend for the Parts Needed tab in the app.
async function _partsAppendRow(f) {
  await _ensurePartsTab();
  await _ensurePartsLifecycleCols();
  var row = _partsRowBuild(f);
  await sheetsAppend(state.personalSheetId, 'Parts Needed!A:M', [row]);
  if (typeof window !== 'undefined') window._rrPartsGen = rrPartsGen() + 1;   // 2026-11-02: a read already in flight is now older than the list
  return row;
}
// v0.9.1856 ([stated] Brad: "it should be part # installed, and part
// description"): the ONE rule that reads a part NUMBER out of what a person
// TYPED. "Lionel 259E-1 Light Blue E-Unit Drum" was saved with the whole
// line as the description and nothing in the number column — so the install
// form showed a blank number. A part number is the first or second word
// (the first may be a maker: Lionel, MTH…) that looks like one: digits with
// at most two letters and the dashes/slashes Lionel uses (259E-1, 100-4,
// 2343-117, 6304776029, WS-85); at least three digits, or two with a dash.
// "#24" (a wire gauge), "3" (a count), "6-Wheel", "E-Unit" are words, not
// numbers. The number comes OUT of the description. Typed as a bare number →
// number only (the v0.9.1752 rule, kept).
var _PARTS_NUM_RX = /^#?[A-Za-z]{0,2}-?\d[A-Za-z0-9\-\/\.]*$/;   // MTH's AA-0000012 and WS-85 too
function _partsLooksLikeNum(tok) {
  var t = String(tok || '').replace(/[,;:]+$/, '');
  if (!_PARTS_NUM_RX.test(t)) return false;
  var a = t.replace(/[^A-Za-z0-9]/g, '');
  var digits = (a.match(/\d/g) || []).length, letters = (a.match(/[A-Za-z]/g) || []).length;
  return letters <= 2 && (digits >= 3 || (digits >= 2 && /-/.test(t)));
}
function _partsSplitTyped(text) {
  var t = String(text || '').trim().replace(/\s+/g, ' ');
  if (!t) return { partNum: '', description: '' };
  var toks = t.split(' ');
  var clean = function (s) { return s.replace(/^#/, '').replace(/[,;:]+$/, ''); };
  if (toks.length === 1 && _partsLooksLikeNum(toks[0])) return { partNum: clean(toks[0]), description: '' };
  var at = -1;
  if (_partsLooksLikeNum(toks[0])) at = 0;
  else if (toks.length > 1 && /^[A-Za-z][A-Za-z.&'-]*$/.test(toks[0]) && _partsLooksLikeNum(toks[1])) at = 1;
  if (at < 0) return { partNum: '', description: t };
  var rest = toks.slice(0, at).concat(toks.slice(at + 1)).join(' ').trim();
  return { partNum: clean(toks[at]), description: rest };
}
// v0.9.2038 (Workbench check 2026-10-28, A4): THE way a button names a part —
// by its own Part ID (column A), never by its sheet row. A row is a position:
// a background reload with rows that moved left every button holding a row
// number pointing at whatever part now sat there, and the row guard then
// compared against THAT part's id and let the write through. A button carries
// the id; the row is looked up at the moment of the write. Null when the part
// is no longer on the list (removed on another device).
// v0.9.2038 (Workbench check 2026-10-28, C26): ONE answer to "is this part
// still needed?" — an INSTALLED part is history, not a want. The nav badge,
// the dashboard's Parts Wanted card, the Want/Upgrade report and the Parts
// page each counted every row, installed ones too, and with recording mode on
// the Parts page listed installed history as parts still needed.
function _partsIsOpen(p) { return !!p && (p.status || 'wanted') !== 'installed'; }
function _partsOpenList() { return Object.values(state.partsData || {}).filter(_partsIsOpen); }
function _partsFind(partId) {
  if (partId == null || partId === '') return null;
  var id = String(partId);
  return Object.values(state.partsData || {}).find(function (p) { return p && p.id === id; }) || null;
}

// ════════════════════════════════════════════════════════════════════
// 2026-11-02 ([stated] Brad: removed three smoke funnels on 84631's card, they
// came back, and tapping one said "Your Parts list changed somewhere else").
// WHY: the device copy of the lists (_cachePersonalData — what the app opens
// with) was never saved after a part changed, so the next open restored the
// removed parts; a background read that landed later was never drawn on an
// open card; and a read that started BEFORE a change could land AFTER it and
// put the old list back. THREE helpers, the only ways the parts list changes:
//   _partsSaved()          after THIS device changed a part (memory already
//                          changed): count the change, save the device copy,
//                          the badge.
//   rrPartsTake(values, o) a fresh READ of the tab replaces the list — unless a
//                          part changed on this device while it was reading
//                          (o.gen); then the device copy and every open
//                          surface that shows parts redraw (when it differs).
//   rrPartsRowWrite(...)   THE guarded row writer for a part: verify, write,
//                          change memory, _partsSaved(); refused → re-read and
//                          redraw (_partsRecheck), and say the list is current.
// ════════════════════════════════════════════════════════════════════
function rrPartsGen() { return (typeof window !== 'undefined' && window._rrPartsGen) || 0; }
function _partsSaved() {
  if (typeof window !== 'undefined') window._rrPartsGen = rrPartsGen() + 1;
  try { if (typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (e) {}
  try { if (typeof _updatePartsBadge === 'function') _updatePartsBadge(); } catch (e) {}
}
// every surface that shows parts, redrawn from memory (the Maintenance card,
// the Workbench, the bin, the card preview — maintenance.js owns those — and
// the Parts Needed page)
function _partsRedrawOpen() {
  try { if (typeof window._maintPartsRedraw === 'function') window._maintPartsRedraw(); } catch (e) {}
  try { if (document.getElementById('parts-list') && typeof _renderPartsList === 'function') _renderPartsList(); } catch (e) {}
}
// o: { gen: rrPartsGen() taken BEFORE the read started, save: false when the
// caller saves the device copy itself, redraw: false when it draws itself }.
// Returns false when the read was older than the list (nothing replaced).
function rrPartsTake(values, o) {
  o = o || {};
  if (o.gen !== undefined && o.gen !== null && rrPartsGen() !== o.gen) {
    console.warn('[Parts] a part changed on this device while the list was being read — keeping the list in hand');
    return false;
  }
  var before = '';
  try { before = JSON.stringify(state.partsData || {}); } catch (e) {}
  state.partsData = _parsePartsRows(values);
  var changed = true;
  try { changed = JSON.stringify(state.partsData) !== before; } catch (e) {}
  if (o.save !== false) { try { if (typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (e) {} }
  try { if (typeof _updatePartsBadge === 'function') _updatePartsBadge(); } catch (e) {}
  if (changed && o.redraw !== false) _partsRedrawOpen();
  return true;
}
// A part write was refused or did not land: read the list again and redraw.
// Returns true when the list on screen WAS out of date (the part is gone or
// sits on another row now) — then, unless quiet, it says the list is current.
async function _partsRecheck(partId, quiet) {
  try {
    var was = _partsFind(partId);
    var wasRow = was ? was.row : 0;
    var gen0 = rrPartsGen();
    var res = await sheetsGet(state.personalSheetId, 'Parts Needed!A3:M');
    if (!rrPartsTake(res && res.values, { gen: gen0 })) return false;
    var now = _partsFind(partId);
    var stale = !now || now.row !== wasRow;
    if (stale && !quiet && typeof showToast === 'function') showToast(PARTS_COPY.staleFixed, 6000, true);
    return stale;
  } catch (e) {
    // offline / signed out: the writer's own message stands — a re-check never turns a refusal into an error
    console.warn('[Parts] could not re-read the list after a refused write:', e && e.message);
    return false;
  }
}
// THE guarded writer for one part's row. apply() changes the part in memory
// after the write lands. Returns true when it landed; false when refused (the
// list has been re-read and redrawn). A failed write still throws, as before.
async function rrPartsRowWrite(p, range, values, apply, opts) {
  opts = opts || {};
  if (!(await rrVerifiedRowUpdate(state.personalSheetId, 'Parts Needed', p.row, range, values, { num: p.id }, opts.what || 'Parts list'))) {
    await _partsRecheck(p.id, !!opts.quiet);
    return false;
  }
  if (typeof apply === 'function') apply();
  _partsSaved();
  return true;
}
// "Is this part already on the list for this unit?" — same unit (inventory
// id when there is one, else item number with no inventory id), same part
// number or same description (case, spaces and punctuation ignored), and not
// installed yet. Returns the existing part or null.
function _partsFindDup(f, exceptId) {
  f = f || {};
  var inv = String(f.forInv || ''), num = String(f.forItem || '').trim();
  var pn = _partsNorm(f.partNum), ds = _partsNorm(f.description);
  if (!pn && !ds) return null;
  return Object.values(state.partsData || {}).find(function (p) {
    if (exceptId && p.id === exceptId) return false;
    if ((p.status || 'wanted') === 'installed') return false;
    var sameUnit = inv ? String(p.forInv || '') === inv : (String(p.forItem || '').trim() === num && !p.forInv);
    if (!sameUnit) return false;
    return (pn && _partsNorm(p.partNum) === pn) || (ds && _partsNorm(p.description) === ds);
  }) || null;
}
// What the LIVE task link says for a part — read from the Maintenance Log,
// never from a note typed in when the part was added.
function _partsTaskLabel(p) {
  if (!p || !p.taskId) return '';
  var t = (state.maintLog || []).find(function (l) { return l.id === p.taskId; });
  if (!t) return PARTS_COPY.taskGone;
  return (t.status === 'open' ? PARTS_COPY.onTask : PARTS_COPY.taskDone) + (t.text || '');
}
// A small in-app chooser (no browser dialog): a title, a line, buttons.
// Device Back closes it (BackStack), a tap outside closes it.
function _partsChooser(title, sub, options) {
  var old = document.getElementById('_parts-chooser'); if (old) old.remove();
  var ov = document.createElement('div');
  ov.id = '_parts-chooser';
  // v0.9.1855: 100035 — above the task card (100020) and the Need-a-part popup
  // (100030) that open it; below appConfirm/appPrompt (100080). tests/maint_layers_tests.js.
  ov.style.cssText = 'position:fixed;inset:0;background:var(--scrim);z-index:100035;display:flex;align-items:center;justify-content:center;padding:1.25rem';
  rrDismissGuard(ov);   // v0.9.1790: a backdrop click does nothing (Brad: "never close if you pick outside")
  var BT = 'display:block;width:100%;text-align:left;padding:0.6rem 0.75rem;margin-bottom:0.45rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.9rem;cursor:pointer';
  ov.innerHTML = '<div class="rr-card"><div class="rr-card-title">' + title + '</div>'
    + (sub ? '<div style="font-size:0.82rem;color:var(--text-mid);margin-bottom:0.9rem">' + sub + '</div>' : '')
    + options.map(function (o, i) { return '<button data-i="' + i + '" style="' + BT + (o.primary ? ';border-color:var(--accent);font-weight:600' : '') + '">' + o.label + '</button>'; }).join('')
    + '<button data-i="-1" style="' + BT + ';color:var(--text-dim);text-align:center">' + PARTS_COPY.cancel + '</button></div>';
  ov.querySelectorAll('button[data-i]').forEach(function (b) {
    b.onclick = function () { var i = +b.getAttribute('data-i'); ov.remove(); if (i >= 0 && options[i] && options[i].run) options[i].run(); };
  });
  document.body.appendChild(ov);
  // v0.9.1790: BackStack is wired by rrDismissGuard above — one place, not two.
  return ov;
}
// "For 2338" on the Parts Needed page opens that engine's Maintenance card — on the part's task when it has one
function _partsOpenCard(inv, num, taskId) { if (typeof window._wbOpen === 'function') window._wbOpen(inv, num, taskId || ''); }
if (typeof window !== 'undefined') {
  window.PARTS_COPY = PARTS_COPY; window._partsEsc = _partsEsc; window._partsNorm = _partsNorm; window._partsOwnedRow = _partsOwnedRow;
  window._partsRowBuild = _partsRowBuild; window._partsAppendRow = _partsAppendRow; window._partsFindDup = _partsFindDup; window._partsFind = _partsFind;
  window._partsIsOpen = _partsIsOpen; window._partsOpenList = _partsOpenList;
  window._partsSplitTyped = _partsSplitTyped; window._partsLooksLikeNum = _partsLooksLikeNum;
  window._partsTaskLabel = _partsTaskLabel; window._partsChooser = _partsChooser; window._partsOpenCard = _partsOpenCard;
  window.rrPartsGen = rrPartsGen; window._partsSaved = _partsSaved; window._partsRedrawOpen = _partsRedrawOpen;
  window.rrPartsTake = rrPartsTake; window._partsRecheck = _partsRecheck; window.rrPartsRowWrite = rrPartsRowWrite;
}

async function buildPartsPage() {
  var listEl = document.getElementById('parts-list');
  if (!listEl) return;
  // v0.9.827 (TODO-003): offline — render straight from the phone snapshot.
  // v0.9.1871: and while a help guide is on screen — the parts loaded at sign-in
  // are what it shows. The fetch below creates the "Parts Needed" tab on a new
  // account's sheet, and the tour promises that nothing it shows changes anything.
  // (Adding a part still creates the tab when it is needed: _partsAppendRow.)
  if (window._offlineMode || (typeof rrGuideOnScreen === 'function' && rrGuideOnScreen())) { _renderPartsList(); return; }
  listEl.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--text-dim)">Loading parts…</div>';
  // v0.9.2038 (A10): a FAILED read is not an empty list. It used to become
  // { values: [] } and replace the parts in memory with nothing — the page said
  // "No parts on your list yet", the badge read —, and every Workbench card lost
  // its parts until the next good read. Now the parts already in hand stay and
  // the page says the refresh did not happen.
  var _readFailed = false;
  try {
    await _ensurePartsTab();
    var _gen0 = rrPartsGen();
    var res = await sheetsGet(state.personalSheetId, 'Parts Needed!A3:M');
    rrPartsTake(res.values, { gen: _gen0 });   // 2026-11-02: the ONE taker — saves the device copy, redraws the card when it changed
  } catch (e) {
    _readFailed = true;
    console.warn('[Parts] read failed — keeping the list already loaded:', e && e.message);
    state.partsData = state.partsData || {};
  }
  _renderPartsList();
  if (_readFailed && typeof showToast === 'function') showToast('Could not refresh your Parts list from your sheet \u2014 showing what was loaded before. Check the connection and try again.', 4500, true);
}
if (typeof window !== 'undefined') window.buildPartsPage = buildPartsPage;

// v0.9.843 (Brad): the Parts badge only updated when you VISITED the page,
// though the data has loaded with everything else since v827. One updater,
// called from every place parts data lands.
function _updatePartsBadge() {
  var badge = document.getElementById('nav-parts');
  if (!badge) return;
  var n = _partsOpenList().length;   // v0.9.2038 (C26): installed parts are not needed
  badge.textContent = n || '\u2014';
}
if (typeof window !== 'undefined') window._updatePartsBadge = _updatePartsBadge;

function _renderPartsList() {
  var listEl = document.getElementById('parts-list');
  if (!listEl) return;
  var parts = Object.values(state.partsData || {});
  _updatePartsBadge();
  // v0.9.1647 (phase 2, owner preview): lifecycle view — open parts
  // (wanted/bought) by default, a toggle reveals installed history.
  var _lc = (typeof _maintIsOwner === 'function' && _maintIsOwner());
  // v0.9.2038 (C26): installed history is hidden for EVERYONE unless the owner
  // asks for it — recording mode (_lc false) used to show it as still needed.
  if (!(_lc && window._partsShowInstalled)) parts = parts.filter(_partsIsOpen);
  var cnt = document.getElementById('parts-count');
  if (cnt) cnt.textContent = parts.length ? (' ' + parts.length + ' part' + (parts.length !== 1 ? 's' : '')) : '';
  var _instCount = _lc ? Object.values(state.partsData || {}).filter(function (p) { return (p.status || 'wanted') === 'installed'; }).length : 0;
  // v0.9.1871 — the tour's sample rows (config.js rrSampleRows): only on an empty
  // list, after the count above and the badge — drawn by the row code below,
  // tagged and inert.
  if (!Object.keys(state.partsData || {}).length && typeof rrSampleRows === 'function') { var _ptSmp = rrSampleRows('parts', 0); if (_ptSmp.length) parts = _ptSmp; }
  if (!parts.length) {
    listEl.innerHTML = '<div style="text-align:center;padding:3rem 1rem;color:var(--text-dim)">'
      + '<div style="font-size:2.5rem;margin-bottom:0.5rem">🔧</div>'
      + '<p>' + ((_lc && _instCount) ? 'Nothing still needed \u2014 every part on your list is installed' : 'No parts on your list yet') + '</p>'
      + '<p style="font-size:0.8rem;margin-top:0.4rem">Add a part you need to track down at a show — a description, a part number, and which item it\'s for.</p>'
      + '</div>'
      // v0.9.2038: every part installed → the list is empty, but the history is still one tap away
      + ((_lc && _instCount) ? '<div style="text-align:center;margin-top:0.8rem"><button onclick="window._partsShowInstalled=true;_renderPartsList()" style="padding:0.45rem 0.9rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text-dim);font-family:var(--font-body);font-size:0.78rem;cursor:pointer">Show installed history (' + _instCount + ')</button></div>' : '');
    return;
  }
  parts.sort(function (a, b) { return (b.dateAdded || '').localeCompare(a.dateAdded || ''); });
  var _thumbs = [];
  listEl.innerHTML = parts.map(function (p) {
    var _pst = rrPartStatus(p);   // 2026-10-31: the part's state, read once (config.js)
    var forLabel = '';
    var _pdFor = _partsOwnedRow(p.forInv);   // v0.9.1753: the owned copy, when there is one
    if (p.forItem) {
      // v0.9.1753: resolve through the owned row when there is one (era-aware — the number-only first-find trap), else by number
      var m = p._master || ((typeof findMaster === 'function') ? (_pdFor ? findMaster(_pdFor.itemNum, _pdFor.variation, _pdFor) : findMaster(p.forItem)) : null);   // v0.9.1871: a tour sample carries its catalog row
      if (_pdFor) m = rrOwnShown(m, _pdFor);   // ownwords
      forLabel = 'For ' + p.forItem + (m && m.roadName ? ' (' + m.roadName + ')' : '');
    }
    var taskLabel = _partsTaskLabel(p);   // v0.9.1753: the LIVE task link (column M), not the note
    var noteShown = (p.notes && PARTS_COPY.boilerplate.indexOf(String(p.notes).trim()) < 0) ? p.notes : '';
    var esc = rrJsArg;   // v0.9.2048: the one JS-string escape (backslashes too) — the local copy let a backslash undo its quote
    var thumb = '';
    if (p.photo) {
      var _fid = (p.photo.match(/\/d\/([a-zA-Z0-9_-]+)/) || [])[1];
      if (_fid) { var _imgId = 'partthumb-' + p.row; _thumbs.push({ fid: _fid, id: _imgId });
        thumb = '<a ' + rrPhotoLinkAttrs(_fid, '') + ' onmousedown="event.preventDefault()" style="flex-shrink:0"><div style="width:48px;height:48px;border-radius:8px;overflow:hidden;background:var(--surface2)"><img id="' + _imgId + '" style="width:100%;height:100%;object-fit:cover"></div></a>'; }
    }
    return '<div' + rrSampleAttrs(p) + ' style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:0.85rem 1rem;margin-bottom:0.6rem">'
      + '<div style="display:flex;align-items:flex-start;gap:0.6rem;flex-wrap:wrap">'
      + thumb
      + '<div style="flex:1;min-width:0">'
      + '<div style="font-weight:600;font-size:0.95rem;color:var(--text)">' + rrEsc(p.description || '—') + rrSampleTag(p) + '</div>'
      + '<div style="font-size:0.8rem;color:var(--text-dim);margin-top:0.2rem">'
      + (p.partNum ? '<span style="font-family:var(--font-mono);color:var(--accent2)">Part #' + rrEsc(p.partNum) + '</span>' : '')
      + (p.partNum && forLabel ? ' · ' : '')
      + (forLabel ? ('<' + (_pdFor ? 'a href="#" onclick="event.preventDefault();_partsOpenCard(\'' + esc(p.forInv) + '\',\'' + esc(p.forItem) + '\',\'' + esc(p.taskId) + '\')" title="Open this engine\'s Maintenance card"' : 'span')
          + ' style="color:var(--t-purple);text-decoration:none">🔗 ' + rrEsc(forLabel) + '</' + (_pdFor ? 'a' : 'span') + '>') : '')
      + (taskLabel ? ' · <span style="color:var(--text-dim)">' + _partsEsc(taskLabel) + '</span>' : '')
      + '</div>'
      + (noteShown ? '<div style="font-size:0.78rem;color:var(--text-dim);margin-top:0.2rem">' + rrEsc(noteShown) + '</div>' : '')
      + '</div>'
      + '<div style="display:flex;gap:0.35rem;flex-wrap:wrap;align-items:center">'
      // 2026-10-31: the chip says the part's state in the ONE word list (RR_PART_STATUS,
      // config.js) — Need part / Part ordered / Part on hand / Installed
      + (_lc ? ('<span style="padding:0.2rem 0.55rem;border-radius:99px;font-size:0.68rem;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;'
          + (_pst === 'installed' ? 'background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 18%, var(--bg-card));color:var(--t-green)'
            : _pst === 'bought' ? 'background:var(--bg-card);background:color-mix(in srgb, rgb(230,126,34) 18%, var(--bg-card));color:var(--t-orange)'
            : _pst === 'ordered' ? 'background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 14%, var(--bg-card));color:var(--t-link)'
            : 'background:var(--surface2);color:var(--text-dim)')
          + '">' + (_pst === 'installed' ? '\u2713 ' : '') + rrEsc(rrPartWord(p))
          + (_pst === 'installed' && p.dateInstalled ? ' ' + rrEsc(p.dateInstalled) : _pst === 'bought' && p.dateBought ? ' ' + rrEsc(p.dateBought) : '') + '</span>') : '')
      + '</div></div>'
      // 2026-11-08 (R7 listlayout): THE card buttons — one big button for the part's
      // NEXT step (Ordered it → ✓ Got It → ✓ Installed), everything else behind ⋯,
      // Remove last. "✓ Got It" is the one name for "I bought it" (was "Bought it").
      + (function () {
          var steps = [];
          if (_lc && _pst === 'wanted') steps.push({ label: RR_PART_STATUS.orderedBtn, tone: 'blue', call: "markPartOrdered('" + rrJsArg(p.id) + "', this)", run: function () { markPartOrdered(p.id, null); } });
          if (_lc && rrPartStillNeeded(p)) steps.push({ label: RR_LIST_LAYOUT.gotIt, tone: 'orange', call: "markPartBought('" + rrJsArg(p.id) + "')", run: function () { markPartBought(p.id); } });
          if (p.forInv && state.personalData && state.personalData[p.forInv] && (p.status || 'wanted') !== 'installed') steps.push({ label: '\u2713 Installed', tone: 'green', call: "markPartInstalled('" + rrJsArg(p.id) + "')", run: function () { markPartInstalled(p.id); } });
          var search = { label: RR_LIST_LAYOUT.search, tone: 'blue', call: "googlePart('" + esc(p.partNum) + "','" + esc(p.forItem) + "','" + esc(p.description) + "','" + esc(p.forInv || '') + "')", run: function () { googlePart(p.partNum || '', p.forItem || '', p.description || '', p.forInv || ''); } };
          var main = steps.length ? steps[0] : search;
          var menu = steps.slice(1).map(function (st) { return { label: st.label, run: st.run }; });
          if (steps.length) menu.push({ label: search.label, run: search.run });
          menu.push({ label: RR_LIST_LAYOUT.edit, run: function () { showAddPartModal(p.id); } });
          menu.push({ label: RR_LIST_LAYOUT.remove, danger: true, run: function () { removePartAsk(p.id); } });
          return rrListActions({ key: 'pt|' + p.id, title: p.description || p.partNum || '', main: { label: main.label, tone: main.tone, call: main.call }, menu: menu });
        })()
      + '</div>';
  }).join('');
  if (_lc && (_instCount || window._partsShowInstalled)) {
    listEl.innerHTML += '<div style="text-align:center;margin-top:0.8rem"><button onclick="window._partsShowInstalled=!window._partsShowInstalled;_renderPartsList()" style="padding:0.45rem 0.9rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text-dim);font-family:var(--font-body);font-size:0.78rem;cursor:pointer">'
      + (window._partsShowInstalled ? 'Hide installed history' : 'Show installed history (' + _instCount + ')') + '</button></div>';
  }
  _thumbs.forEach(function (t) { var el = document.getElementById(t.id); if (el && typeof loadDriveThumb === 'function') loadDriveThumb(t.fid, el, el.parentElement); });
}

// v0.9.1647: wanted -> bought. Stamps I:J on the row (verified first).
// v0.9.2038 (A4): named by the part's id; the row is read off the part as it is
// NOW. Returns true when it landed, false when it did not (the user has been
// told either way) — the bin's "Use one" takes a part out only after a true.
async function markPartBought(partId) {
  var p = _partsFind(partId);
  if (!p) { if (typeof showToast === 'function') showToast('That part is no longer on your list \u2014 refresh and try again.', 4000, true); return false; }
  var rowNum = p.row;
  var today = rrToday();
  try {
    if (typeof _ensurePartsLifecycleCols === 'function') await _ensurePartsLifecycleCols();
    if (!(await rrPartsRowWrite(p, 'Parts Needed!I' + rowNum + ':J' + rowNum, [['bought', today]],
        function () { p.status = 'bought'; p.dateBought = today; }))) return false;
    _renderPartsList();
    if (typeof _binVisible === 'function' && _binVisible()) _binBuild();   // v0.9.1748: the drawer page shows it as spoken for
    if (typeof showToast === 'function') showToast('\u2713 Marked bought \u2014 it\u2019s in the drawer');
    return true;
  } catch (e) { if (typeof showToast === 'function') showToast(rrSaveError(e, 'the part'), 4000, true); return false; }
}
if (typeof window !== 'undefined') window.markPartBought = markPartBought;

// 2026-10-31 ([stated] Brad: "part ordered" — a part paid for that has not
// arrived): wanted -> ordered. Writes ONLY the Status cell (I) of the part's
// own row, verified by its id first (rrVerifiedRowUpdate), so a part bought or
// installed meanwhile is never pushed back. The part stays on the list and the
// job stays "Waiting on parts" (rrPartStillNeeded) until "Bought it". One run
// per part at a time (rrOnce). Returns true when it landed.
function markPartOrdered(partId, btn) {
  var run = async function () {
    var p = _partsFind(partId);
    if (!p) { if (typeof showToast === 'function') showToast('That part is no longer on your list — refresh and try again.', 4000, true); return false; }
    if (rrPartStatus(p) !== 'wanted') return false;   // already ordered, in hand or installed: nothing to do
    var rowNum = p.row;
    try {
      if (typeof _ensurePartsLifecycleCols === 'function') await _ensurePartsLifecycleCols();
      if (!(await rrPartsRowWrite(p, 'Parts Needed!I' + rowNum + ':I' + rowNum, [['ordered']],
          function () { p.status = 'ordered'; }))) return false;
      _renderPartsList();
      if (typeof showToast === 'function') showToast(RR_PART_STATUS.toast);
      return true;
    } catch (e) { if (typeof showToast === 'function') showToast(rrSaveError(e, 'the part'), 4000, true); return false; }
  };
  return (typeof rrOnce === 'function') ? rrOnce('part-ordered:' + partId, run, btn || null) : run();
}
if (typeof window !== 'undefined') window.markPartOrdered = markPartOrdered;

function googlePart(partNum, forItem, desc, forInv) {
  // v0.9.1838 (N5): when the part names an OWNED engine (forInv), that copy is
  // the lookup hint and the catalog row decides the brand (rrSearchBrand — an
  // American Flyer engine says American Flyer) and how the item number is
  // spelled (rrSearchNumber — a modern Lionel 84631 is sold as 6-84631). A part
  // with no owned copy names no brand (2026-11-03 — the number alone is not
  // a maker).
  var _row = null;
  try {
    var _pd = (forInv && typeof state !== 'undefined' && state.personalData) ? state.personalData[forInv] : null;
    if (_pd && typeof findMaster === 'function') _row = findMaster(_pd.itemNum, _pd.variation, _pd);
  } catch (e) { _row = null; }
  var mfr = '';
  if (_row && typeof rrSearchBrand === 'function') { try { mfr = rrSearchBrand(_row) || ''; } catch (e) { mfr = ''; } }
  // 2026-11-03 (NO_QUIET_MAKER): a part with no owned copy names no brand —
  // the number alone can belong to several makers, so the search says the
  // number and the description only.
  var _itemWord = forItem || '';
  if (_row && typeof rrSearchNumber === 'function') { try { _itemWord = rrSearchNumber(_row) || _itemWord; } catch (e) {} }
  var idPart = partNum || _itemWord || '';
  var q = ['part for', mfr, idPart, desc].filter(Boolean).join(' ').trim();
  if (!q) return;
  // v0.9.1184 (Brad): THIS is the button the where-from picker was asked for —
  // "with the google search, we need a pop up to add 'where from'". Any site
  // keeps the shopping search exactly as it was; eBay or one of his own
  // vendors narrows the same query with site:. The picker itself (and the
  // never-suggest-vendors rule it enforces) lives in photo-inbox.js and is
  // shared — if that file is somehow absent, the button quietly behaves as it
  // always did rather than dying.
  var _go = function (site) {
    var url = site
      ? 'https://www.google.com/search?q=' + encodeURIComponent('site:' + site + ' ' + q)
      : 'https://www.google.com/search?tbm=shop&q=' + encodeURIComponent(q);
    window.open(url, '_blank', 'noopener');
  };
  if (typeof window._pinWhereFrom === 'function') {
    window._pinWhereFrom(function (choice) { _go(choice && choice.site ? choice.site : ''); });
  } else {
    _go('');
  }
}
if (typeof window !== 'undefined') window.googlePart = googlePart;

function showAddPartModal(existingId) {
  var existing = null;
  if (existingId) existing = Object.values(state.partsData || {}).find(function (p) { return p.id === existingId; });
  existing = existing || {};
  // Owned items for the "for item" link
  var ownedOpts = '<option value="">— none —</option>';
  var seen = {};
  Object.values(state.personalData || {}).forEach(function (pd) {
    if (!pd || !pd.owned) return;
    var n = String(pd.itemNum || '');
    if (!n || /-(BOX|MBOX|IS)$/i.test(n) || seen[pd.inventoryId || n]) return;
    seen[pd.inventoryId || n] = true;
    var m = (typeof findMaster === 'function') ? rrOwnShown(findMaster(n, pd.variation, pd), pd) : null;   // v0.9.1821: the owned row; the bare retry could only answer with another maker
    var _bits = m ? [m.roadName, m.description].filter(Boolean).join(' · ') : '';
    var label = n + (_bits ? ' — ' + _bits : '');
    var val = (pd.inventoryId || n);
    var sel = (existing.forInv && existing.forInv === pd.inventoryId) || (!existing.forInv && existing.forItem === n) ? ' selected' : '';
    ownedOpts += '<option value="' + val + '" data-item="' + n + '"' + sel + '>' + rrEsc(label) + '</option>';
  });
  var ov = document.createElement('div');
  ov.id = '_part-modal';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:10050;display:flex;align-items:center;justify-content:center;padding:1.25rem';
  ov.innerHTML = '<div class="rr-card">'
    + '<div class="rr-card-title">🔧 ' + (existingId ? 'Edit Part' : 'Add a Part') + '</div>'
    // v0.9.1856 ([stated] Brad): the part NUMBER first, then its description — same order as the install form
    + '<label style="font-size:0.74rem;color:var(--text-dim);display:block;margin-bottom:0.2rem;text-transform:uppercase;letter-spacing:0.05em">Part Number (optional)</label>'
    + '<input id="_part-num" type="text" value="' + String(existing.partNum || '').replace(/"/g, '&quot;') + '" placeholder="if you know it" style="width:100%;box-sizing:border-box;padding:0.5rem 0.65rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-mono);font-size:0.9rem;margin-bottom:0.7rem">'
    + '<label style="font-size:0.74rem;color:var(--text-dim);display:block;margin-bottom:0.2rem;text-transform:uppercase;letter-spacing:0.05em">Description *</label>'
    + '<input id="_part-desc" type="text" value="' + String(existing.description || '').replace(/"/g, '&quot;') + '" placeholder="e.g. pickup roller assembly" style="width:100%;box-sizing:border-box;padding:0.5rem 0.65rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.9rem;margin-bottom:0.7rem">'
    + '<label style="font-size:0.74rem;color:var(--text-dim);display:block;margin-bottom:0.2rem;text-transform:uppercase;letter-spacing:0.05em">For which item? (optional)</label>'
    + '<select id="_part-for" style="width:100%;box-sizing:border-box;padding:0.5rem 0.65rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.9rem;margin-bottom:0.7rem">' + ownedOpts + '</select>'
    + '<label style="font-size:0.74rem;color:var(--text-dim);display:block;margin-bottom:0.2rem;text-transform:uppercase;letter-spacing:0.05em">Reference Photo (optional)</label>'
    + '<div style="margin-bottom:0.7rem">'
    +   '<img id="_part-photo-preview" style="display:none;max-width:100%;max-height:170px;border-radius:8px;object-fit:contain;margin-bottom:0.4rem">'
    +   '<input id="_part-photo-input" type="file" accept="image/*" capture="environment" onchange="_partPhotoPicked(event)" style="width:100%;font-size:0.82rem;color:var(--text)">'
    +   '<div style="margin-top:0.35rem">' + rrPasteBtn('_part-photo-input') + '</div>'   // 2026-11-01
    +   '<div style="font-size:0.68rem;color:var(--text-dim);margin-top:0.2rem">Snap a picture of the part to show a vendor at a show.</div>'
    + '</div>'
    + '<label style="font-size:0.74rem;color:var(--text-dim);display:block;margin-bottom:0.2rem;text-transform:uppercase;letter-spacing:0.05em">Notes (optional)</label>'
    + '<textarea id="_part-notes" rows="2" placeholder="anything else to remember" style="width:100%;box-sizing:border-box;padding:0.5rem 0.65rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.9rem;resize:vertical;margin-bottom:1rem">' + String(existing.notes || '') + '</textarea>'
    + '<div style="display:flex;gap:0.6rem">'
    + '<button onclick="document.getElementById(\'_part-modal\').remove()" style="flex:1;padding:0.6rem;border-radius:8px;border:1px solid var(--border);background:none;color:var(--text-dim);font-family:var(--font-body);cursor:pointer">Cancel</button>'
    + '<button onclick="savePart(\'' + rrJsArg(existingId || '') + '\')" style="flex:2;padding:0.6rem;border-radius:8px;border:none;background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-weight:600;cursor:pointer">' + (existingId ? 'Save' : '+ Add Part') + '</button>'
    + '</div></div>';
  rrDismissGuard(ov);   // v0.9.1785
  window._partPhotoFile = null;
  document.body.appendChild(ov);
  // v0.9.1786: BackStack is wired by rrDismissGuard above — one place, not two.
  // Make the "For which item?" dropdown searchable (type an item # or road name).
  if (window.RoadTypeahead && typeof RoadTypeahead.attach === 'function') {
    var _pfSel = document.getElementById('_part-for');
    if (_pfSel) {
      RoadTypeahead.attach(_pfSel);
      var _pfInp = _pfSel.parentNode && _pfSel.parentNode.querySelector('.road-ty-input');
      if (_pfInp) _pfInp.placeholder = 'Type an item # or road name\u2026';
    }
  }
  var di = document.getElementById('_part-desc'); if (di) di.focus();
  if (existing.photo) {
    var _fid = (existing.photo.match(/\/d\/([a-zA-Z0-9_-]+)/) || [])[1];
    var _pp = document.getElementById('_part-photo-preview');
    if (_fid && _pp && typeof loadDriveThumb === 'function') { _pp.style.display = 'block'; loadDriveThumb(_fid, _pp, _pp.parentElement); }
  }
}
if (typeof window !== 'undefined') window.showAddPartModal = showAddPartModal;

function _partPhotoPicked(ev) {
  var file = ev && ev.target && ev.target.files && ev.target.files[0];
  if (!file) return;
  var _apply = function (f) {
    window._partPhotoFile = f;
    var pp = document.getElementById('_part-photo-preview');
    if (pp) { pp.src = URL.createObjectURL(f); pp.style.display = 'block'; }
  };
  // v0.9.825 (TODO-008): crop-first, same flow as every other photo pick.
  if (typeof window._cropFirst === 'function') window._cropFirst(file, _apply);
  else _apply(file);
}
if (typeof window !== 'undefined') window._partPhotoPicked = _partPhotoPicked;

// v0.9.2038: savePart(existingId) — the Edit form names the part by its id (A4);
// a new part is savePart(''). Editing keeps the part's own Date Added (A7 — it
// used to be reset to today on every edit) and the typed words go up as text (A5).
async function savePart(existingId) {
  var desc = (document.getElementById('_part-desc') || {}).value || '';
  if (!desc.trim()) { if (typeof showToast === 'function') showToast('Please enter a description'); return; }
  var partNum = (document.getElementById('_part-num') || {}).value || '';
  // v0.9.1856: a number typed at the front of the description belongs in the number box
  if (!partNum.trim()) { var _sp = _partsSplitTyped(desc); if (_sp.partNum && _sp.description) { partNum = _sp.partNum; desc = _sp.description; } }
  var notes = (document.getElementById('_part-notes') || {}).value || '';
  var sel = document.getElementById('_part-for');
  var forInv = sel ? sel.value : '';
  var forItem = '';
  if (sel && sel.selectedIndex >= 0 && sel.options[sel.selectedIndex]) forItem = sel.options[sel.selectedIndex].getAttribute('data-item') || '';
  var isEdit = !!existingId;
  var ex = isEdit ? _partsFind(existingId) : null;
  if (isEdit && !ex) { if (typeof showToast === 'function') showToast('That part is no longer on your list \u2014 nothing was saved. Refresh and try again.', 5000, true); return; }
  // v0.9.1753 (Brad: no duplicates): the same part for the same unit is OFFERED, not added twice
  if (!isEdit && !window._partsAddAnyway) {
    var _dup = _partsFindDup({ forInv: forInv, forItem: forItem, partNum: partNum, description: desc });
    if (_dup) {
      _partsChooser(PARTS_COPY.dupTitle,
        _partsEsc(_dup.description || _dup.partNum) + ' \u2014 ' + _partsEsc(rrPartWord(_dup)) + (_partsTaskLabel(_dup) ? ', ' + _partsEsc(_partsTaskLabel(_dup)) : ''),
        [{ label: PARTS_COPY.dupOpen, primary: true, run: function () { var mo = document.getElementById('_part-modal'); if (mo) mo.remove(); showAddPartModal(_dup.id); } },
         { label: PARTS_COPY.dupAddAnyway, run: function () { window._partsAddAnyway = true; savePart(existingId); } }]);
      return;
    }
  }
  window._partsAddAnyway = false;
  // Force identifier columns to text (avoid USER_ENTERED date-parsing part numbers)
  var _t = function (v) { v = String(v || ''); return v && v.charAt(0) !== "'" ? "'" + v : v; };
  var modal = document.getElementById('_part-modal'); if (modal) modal.remove();
  if (typeof showToast === 'function') showToast('Saving…', 1500);
  try {
    await _ensurePartsTab();
    var id = isEdit ? ex.id : ('part-' + Date.now());
    var photoLink = isEdit ? (ex.photo || '') : '';
    if (window._partPhotoFile) {
      try {
        await driveEnsureSetup();
        var _pf = await driveFindOrCreateFolder('Parts', (typeof _rrPhotoRoot === 'function') ? _rrPhotoRoot() : driveCache.photosId);   // v0.9.2058: the open collection's photo folder (Parts Needed is a list of the collection)
        var _up = await driveUploadPhoto(window._partPhotoFile, 'part-' + Date.now() + '.jpg', _pf);
        if (_up && _up.id) photoLink = 'https://drive.google.com/file/d/' + _up.id + '/view';
        else rrPhotoMissed(new Error('no file id came back'), 'part photo');
      } catch (pe) { rrPhotoMissed(pe, 'part photo'); }   // v0.9.2048 (C17): was console-only — the part saved without it, unsaid
      window._partPhotoFile = null;
    }
    if (isEdit) {
      // v0.9.1253 (finding 4): this overwrites eight columns of an existing
      // part. Confirm the row still holds that part first — the row as it is
      // NOW (v0.9.2038: read off the part found by its id).
      var existingRow = ex.row;
      var row = [_t(id), rrSheetText(desc), _t(partNum), _t(forItem), _t(forInv), photoLink, rrSheetText(notes), _t(ex.dateAdded || rrToday())];
      if (!(await rrPartsRowWrite(ex, 'Parts Needed!A' + existingRow + ':H' + existingRow, [row], null))) return;
    } else {
      await _partsAppendRow({ id: id, description: desc, partNum: partNum, forItem: forItem, forInv: forInv, photo: photoLink, notes: notes });   // v0.9.1753: the one appender (A–M)
    }
    if (typeof showToast === 'function') showToast('✓ Part saved');
    buildPartsPage();
  } catch (e) { if (typeof showToast === 'function') showToast(rrSaveError(e, 'the part'), 4000, true); }
}
if (typeof window !== 'undefined') window.savePart = savePart;

// Audit finding 15 (2026-11-04): the Parts Needed page's Remove BUTTON asks
// first — the question the Workbench card already asked, now in ONE place
// (the Workbench calls this too). removePart itself stays quiet: it is also the
// last step of "Installed", where the person has already decided.
async function removePartAsk(partId) {
  var p = (typeof _partsFind === 'function') ? _partsFind(partId) : null;
  if (!p) return removePart(partId);   // removePart says it is gone
  var copy = (typeof PARTS_COPY !== 'undefined' && PARTS_COPY) || {};
  if (!(await appConfirm(String(copy.removeCard || 'Take \u201c%s\u201d off your Parts Needed list?').replace('%s', rrEsc(p.description || p.partNum || 'part')), { title: 'Take it off the list', ok: 'Take it off', danger: true }))) return false;
  return removePart(p.id);
}
if (typeof window !== 'undefined') window.removePartAsk = removePartAsk;

// v0.9.2038 (A4): removePart(partId) — by the part's id, never a remembered row.
async function removePart(partId) {
  var _p = _partsFind(partId);
  if (!_p) { if (typeof showToast === 'function') showToast('That part is no longer on your list \u2014 refresh to see it as it is now.', 4000, true); return false; }
  var rowNum = _p.row;
  if (!rowNum) return false;
  // v0.9.1253 (finding 4): confirm the row is still this part before blanking.
  // v0.9.1288 (R3-3): this one was already honest — the success toast sat after
  // the write inside the try, so a throw skipped it. Converted anyway so every
  // removal in the app goes through the one guarded writer rather than each
  // repeating the check its own way, and so the failure message is the specific
  // one ("kept on this device and will go up on its own", where that is true)
  // instead of a flat "Remove failed".
  const _expId = _p.id;
  // v0.9.1753: blank the WHOLE row (A–M) where the lifecycle columns exist, so a
  // removed part leaves no status or task id behind; A–H on a tab without them.
  var _wide = (typeof _maintIsOwner === 'function' && _maintIsOwner() && typeof _ensurePartsLifecycleCols === 'function') ? await _ensurePartsLifecycleCols() : false;
  var _range = 'Parts Needed!A' + rowNum + ':' + (_wide ? 'M' : 'H') + rowNum;
  var _blank = [_wide ? ['', '', '', '', '', '', '', '', '', '', '', '', ''] : ['', '', '', '', '', '', '', '']];
  if (!(await rrRemoveRowConfirmed(state.personalSheetId, 'Parts Needed', rowNum, _range, _blank, { num: _expId || '' }, 'Parts list'))) {
    await _partsRecheck(_expId);   // 2026-11-02: refused because the list was old → re-read, redraw, say so; offline → its own message stands
    return false;
  }
  // the in-memory list drops it at once, so the card, bench, preview and badge all redraw right
  Object.keys(state.partsData || {}).forEach(function (k) { if (state.partsData[k] && state.partsData[k].id === _expId) delete state.partsData[k]; });
  _partsSaved();   // 2026-11-02: and the device copy forgets it too — the next open must not bring it back
  if (typeof showToast === 'function') showToast('Part removed');
  buildPartsPage();
  return true;
}
if (typeof window !== 'undefined') window.removePart = removePart;

// ════════════════════════════════════════════════════════════════════
// Session 162: "Mark as installed" — push a found part onto its linked
// collection item. Appends a timestamped line to the item's Notes, lets
// the user flip All Original, then removes the part from the list.
// ════════════════════════════════════════════════════════════════════
// v0.9.2038 (A4): markPartInstalled(partId, opts) — the part by its id.
function markPartInstalled(partId, opts) {
  opts = opts || {};
  var p = _partsFind(partId);
  if (!p) { if (typeof showToast === 'function') showToast('That part is no longer on your list \u2014 refresh and try again.', 4000, true); return; }
  var pd = _partsOwnedRow(p.forInv);
  if (!pd) {
    // v0.9.1753 (Brad: "ask me installed on what"): no engine on the part yet → the Edit form asks which one
    if (typeof showToast === 'function') showToast(PARTS_COPY.whichEngine, 5000);
    if (typeof showAddPartModal === 'function') showAddPartModal(p.id);
    return;
  }
  // v0.9.1753 (Brad: "if i hit installed here, it should either take me to the
  // task or ask me"): on an open task → the card opens ON that task and the
  // form names it; on the engine but no task → "installed as part of which
  // job?" (its open tasks, or none); the form itself is unchanged.
  var _log = state.maintLog || [];
  var _task = p.taskId ? _log.find(function (l) { return l.id === p.taskId && l.type === 'chore' && l.status === 'open'; }) : null;
  if (_task) {
    if (!opts.onCard && typeof window._wbOpen === 'function') window._wbOpen(p.forInv, p.forItem, _task.id);
    _partInstallForm(p, pd, _task);
    return;
  }
  if (!opts.jobPicked) {
    var _open = _log.filter(function (l) { return l.type === 'chore' && l.status === 'open' && String(l.invId || '') === String(p.forInv); });
    if (_open.length) {
      _partsChooser(PARTS_COPY.whichJobTitle, _partsEsc(p.description || p.partNum || 'part') + ' \u2014 ' + _partsEsc((typeof rrNumLabel === 'function' ? rrNumLabel(pd.itemNum, pd) : 'No. ' + (pd.itemNum))),
        _open.map(function (t) {
          return { label: _partsEsc(t.text) + ' <span style="color:var(--text-dim);font-size:0.78rem">since ' + _partsEsc(t.dateAdded || '') + '</span>', run: function () {
            var w = (typeof window._maintPartSetTask === 'function') ? window._maintPartSetTask(p.id, t.id) : Promise.resolve(true);
            Promise.resolve(w).then(function (ok) { if (ok !== false) markPartInstalled(p.id, { onCard: opts.onCard, jobPicked: true }); });
          } };
        }).concat([{ label: PARTS_COPY.whichJobNone, run: function () { markPartInstalled(p.id, { onCard: opts.onCard, jobPicked: true }); } }]));
      return;
    }
  }
  _partInstallForm(p, pd, null);
}
if (typeof window !== 'undefined') window.markPartInstalled = markPartInstalled;
// the install form — one form, whether it was reached from the Parts Needed page or the card
function _partInstallForm(p, pd, task) {
  var m = (typeof findMaster === 'function') ? rrOwnShown(findMaster(pd.itemNum, '', pd), pd) : null;
  var itemLabel = pd.itemNum + (m && m.roadName ? ' \u2014 ' + m.roadName : '');
  var today = rrToday();
  var _esc = function (str) { return String(str || '').replace(/"/g, '&quot;'); };
  var _instNum = String(p.partNum || ''), _instDesc = String(p.description || '');
  if (!_instNum.trim()) { var _sp = _partsSplitTyped(_instDesc); if (_sp.partNum && _sp.description) { _instNum = _sp.partNum; _instDesc = _sp.description; } }
  var IN = "width:100%;box-sizing:border-box;padding:0.5rem 0.65rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.9rem;margin-bottom:0.7rem";
  var LB = "font-size:0.74rem;color:var(--text-dim);display:block;margin-bottom:0.2rem;text-transform:uppercase;letter-spacing:0.05em";
  var ov = document.createElement('div');
  ov.id = '_part-install-modal';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:10060;display:flex;align-items:center;justify-content:center;padding:1.25rem';
  rrDismissGuard(ov);   // v0.9.1785
  ov.innerHTML = '<div class="rr-card">'
    + '<div class="rr-card-title">\u2713 Mark Part Installed</div>'
    + '<div style="font-size:0.82rem;color:var(--text-mid);margin-bottom:0.9rem">Recording this on <strong style="color:var(--text)">' + rrEsc(itemLabel) + '</strong>' + (task ? ', task <strong style="color:var(--text)">' + _partsEsc(task.text) + '</strong>' : '') + '. The details below get added to that item\'s notes.</div>'
    // v0.9.1856 ([stated] Brad: "it should be part # installed, and part description"):
    // the NUMBER first. A row saved with no number but one at the front of its
    // description (the typed 259E-1 drum) shows the number in its own box.
    + '<label style="' + LB + '">Part # installed</label>'
    + '<input id="_inst-part" type="text" value="' + _esc(_instNum) + '" placeholder="if you know it" style="' + IN + 'font-family:var(--font-mono)">'
    + '<label style="' + LB + '">Part description *</label>'
    + '<input id="_inst-desc" type="text" value="' + _esc(_instDesc) + '" style="' + IN + '">'
    + '<label style="' + LB + '">Price Paid</label>'
    + '<input id="_inst-price" type="number" min="0" step="0.01" placeholder="e.g. 12.50" style="' + IN + 'font-family:var(--font-mono)">'
    + '<label style="' + LB + '">Vendor</label>'
    + '<input id="_inst-vendor" type="text" placeholder="e.g. eBay seller, train show" style="' + IN + '">'
    + '<label style="' + LB + '">Date Installed</label>'
    + '<input id="_inst-date" type="date" value="' + today + '" style="' + IN + '">'
    + '<label style="' + LB + '">Still all original?</label>'
    + '<select id="_inst-orig" style="' + IN + '">'
    +   '<option value="No" selected>No \u2014 a part was replaced</option>'
    +   '<option value="Yes">Yes \u2014 this is a correct original part</option>'
    +   '<option value="Unknown">Unknown</option>'
    + '</select>'
    + '<div style="font-size:0.68rem;color:var(--text-dim);margin:-0.3rem 0 0.9rem">Adding a replacement part usually means it is no longer all original \u2014 change to Yes if this was a correct original part.</div>'
    + '<div style="display:flex;gap:0.6rem">'
    + '<button onclick="document.getElementById(\'_part-install-modal\').remove()" style="flex:1;padding:0.6rem;border-radius:8px;border:1px solid var(--border);background:none;color:var(--text-dim);font-family:var(--font-body);cursor:pointer">Cancel</button>'
    + '<button onclick="_savePartInstalled(\'' + rrJsArg(p.id) + '\')" style="flex:2;padding:0.6rem;border-radius:8px;border:none;background:#2ecc71;color:#fff;font-family:var(--font-body);font-weight:600;cursor:pointer">\u2713 Save to item</button>'
    + '</div></div>';
  document.body.appendChild(ov);
  // v0.9.1786: BackStack is wired by rrDismissGuard above — one place, not two.
  var di = document.getElementById('_inst-desc'); if (di) di.focus();
}

// v0.9.2038 (Workbench check 2026-10-28, A2): every write here is checked.
// The old version ignored a REFUSED write (rrVerifiedRowUpdate answering false
// — the item's row moved): it carried on, showed "✓ Installed", and for anyone
// but the owner then took the part off the list — the part gone, and its line
// never written to the item. Now:
//   • the item's notes line is the record. Refused (or the item not on the
//     sheet yet) → stop: nothing else happens, the part stays on the list.
//   • the same line already in the notes (a retry) is not written twice.
//   • All Original refused → the install still stands; the toast says so.
//   • the owner's Parts Needed stamp refused → the item keeps its line, the
//     part stays "bought", no history line, and the toast says what to check.
//   • the history line failing is said, not swallowed (A11).
async function _savePartInstalled(partId) {
  var p = _partsFind(partId);
  if (!p) { if (typeof showToast === 'function') showToast('That part is no longer on your list \u2014 refresh and try again.', 4000, true); return; }
  var rowNum = p.row;
  var pd = p.forInv ? (state.personalData || {})[p.forInv] : null;
  if (!pd) { if (typeof showToast === 'function') showToast('Linked item not found', 3500, true); return; }
  var g = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
  var desc = g('_inst-desc') || p.description || 'part';
  var partNum = g('_inst-part');
  var price = g('_inst-price');
  var vendor = g('_inst-vendor');
  var date = g('_inst-date') || rrToday();
  var orig = g('_inst-orig') || pd.allOriginal || '';
  var line = date + ' \u2014 Installed ' + desc
    + (partNum ? ' (part# ' + partNum + ')' : '')
    + (price ? ', ' + (typeof _currencySymbol === 'function' ? _currencySymbol() : '$') + price : '')
    + (vendor ? ' from ' + vendor : '');
  var _hadLine = !!(pd.notes && String(pd.notes).split('\n').indexOf(line) >= 0);
  var newNotes = _hadLine ? String(pd.notes) : (pd.notes ? (pd.notes + '\n' + line) : line);
  if (!(pd.row && pd.row !== 99999)) {
    if (typeof showToast === 'function') showToast('That item is not on your sheet yet \u2014 nothing was saved. Try again in a moment.', 4500, true);
    return;
  }
  var modal = document.getElementById('_part-install-modal'); if (modal) modal.remove();
  if (typeof showToast === 'function') showToast('Saving\u2026', 1500);
  try {
    var sheetId = state.personalSheetId;
    var _who = { num: pd.itemNum || '', invId: pd.inventoryId || '' };
    if (!_hadLine) {
      if (!(await rrVerifiedRowUpdate(sheetId, PERSONAL_TAB, pd.row, PERSONAL_TAB + '!' + personalColLetter('notes') + pd.row, [[rrSheetText(newNotes)]], _who, 'collection'))) return;   // told already; nothing else changes
    }
    pd.notes = newNotes;
    var _origNote = '';
    if (orig && orig !== pd.allOriginal) {
      if (await rrVerifiedRowUpdate(sheetId, PERSONAL_TAB, pd.row, PERSONAL_TAB + '!' + personalColLetter('allOriginal') + pd.row, [[orig]], _who, 'collection')) pd.allOriginal = orig;
      else _origNote = ' (All Original was not changed \u2014 set it on the item)';
    }
    // v0.9.1647 (phase 2): the OWNER keeps the row as installed history
    // (status/date/price in I-L); everyone else keeps the original
    // delete-on-install behavior — their app is unchanged.
    if (typeof _maintIsOwner === 'function' && _maintIsOwner()) {
      if (typeof _ensurePartsLifecycleCols === 'function') await _ensurePartsLifecycleCols();
      if (!(await rrPartsRowWrite(p, 'Parts Needed!I' + rowNum + ':L' + rowNum, [['installed', p.dateBought || '', date, price || '']],
          function () { p.status = 'installed'; p.dateInstalled = date; if (price) p.pricePaid = price; }, { quiet: true }))) {
        if (typeof showToast === 'function') showToast('The line was added to ' + pd.itemNum + '\u2019s notes, but your Parts list did not update \u2014 refresh and press Installed again (the line is not added twice).', 6000, true);
        return;
      }
      if (typeof _binVisible === 'function' && _binVisible()) _binBuild();   // v0.9.1748: it leaves the drawer
      var _logged = (typeof window._maintLogPartInstalled === 'function') ? await window._maintLogPartInstalled(pd.inventoryId, pd.itemNum, desc, partNum, vendor ? ('self — from ' + vendor) : 'self') : true;   // v0.9.1654: the Workbench auto-trail
      if (_logged === false) _origNote += ' \u2014 but the service-history line did not save; add it from the item\u2019s Service history';
      _renderPartsList();
    } else {
      if (!(await removePart(p.id))) {
        if (typeof showToast === 'function') showToast('The line was added to ' + pd.itemNum + '\u2019s notes, but the part is still on your Parts list \u2014 take it off there.', 6000, true);
        return;
      }
    }
    if (typeof renderBrowse === 'function') renderBrowse();
    if (typeof buildDashboard === 'function') buildDashboard();
    if (typeof _cachePersonalData === 'function') _cachePersonalData();
    if (typeof showToast === 'function') showToast('\u2713 Installed on ' + pd.itemNum + ' \u2014 added to its notes' + _origNote, _origNote ? 6000 : undefined, !!_origNote);
    // v0.9.1753 (Brad): the part is in — is the job done too? Ask once, in place.
    var _t2 = p.taskId ? (state.maintLog || []).find(function (l) { return l.id === p.taskId && l.type === 'chore' && l.status === 'open'; }) : null;
    if (_t2 && typeof window._maintChoreDone === 'function' && (await appConfirm(PARTS_COPY.markDone.replace('%s', rrEsc(_t2.text)), { title: PARTS_COPY.markDoneTitle, ok: PARTS_COPY.markDoneYes, cancel: PARTS_COPY.markDoneNo }))) await window._maintChoreDone(_t2.row, _t2.id);
  } catch (e) {
    if (typeof showToast === 'function') showToast(rrSaveError(e, 'the installed part'), 4000, true);
  }
}
if (typeof window !== 'undefined') window._savePartInstalled = _savePartInstalled;

