// ══════════════════════════════════════════════════════════════
//  dashboard.js — Dashboard Cards, Panels, Stat Rendering
//  Extracted from app.js (Session 63)
//
//  Dependencies (globals from app.js, loaded before this file):
//    state, showPage, showToast, normalizeItemNum, findPD,
//    showItemDetailPage, openItem, _isAdmin, isTender
//
//  Cross-file callers:
//    buildDashboard() ← wizard.js, prefs.js
//    _getSlots() ← prefs.js
//    openDashEditor() ← prefs.js (old per-slot popups removed v0.9.875)
// ══════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════
// Session 118 Phase D: bucket-aware category mapping for dashboard counts.
// v0.9.2037 ([stated] Lars → Brad "go"): the lists live in config.js
// (RR_COLL_GROUPS) — My Collection filters by the SAME lists when a card is
// tapped, so a type is never on one list and off the other. These names are
// kept for the old call sites; they are read from the one list, never typed.
var _ENGINE_BUCKETS = rrCollGroupBuckets('Engines');
var _TENDER_BUCKETS = rrCollGroupBuckets('Tenders');
var _FREIGHT_BUCKETS = rrCollGroupBuckets('Freight');
var _PASSENGER_BUCKETS = rrCollGroupBuckets('Passenger');
var _CABOOSE_BUCKETS = rrCollGroupBuckets('Cabooses');
var _ACCESSORY_BUCKETS = rrCollGroupBuckets('Accessories');
var _SET_BUCKETS = rrCollGroupBuckets('Sets');
// The tap a Total card and a Collection by Type line carry: My Collection,
// filtered to this group (rrCollGroupOpen, browse.js). The card loop prefixes
// window._fromDash so the list gets its Back to Dashboard bar.
function _dashGroupTap(name) { return "rrCollGroupOpen('" + name + "')"; }

// ══ v0.9.1879 — WHAT KIND OF ITEM IS THIS, for every count on the dashboard ══
// [stated] Brad: "yes" — plan CATALOG_ROW_ID_PLAN_2026-10-04, Step 1.
//
// The counts used to ask "is ANY catalog row with this number an engine?" —
// every maker, every era, 164,777 rows — and count the owned item by that.
// Measured on Brad's collection: his 6119 and 6120 work cabooses, three
// flatcars, a station and a dwarf signal counted as engines (another maker's
// row with the same number is one); Total Freight Cars said 118 for 67 and
// Total Accessories 51 for 18, because each Total card checked every catalog
// on its own and an item could land on several. And it was slow: the walk
// cost ~0.5 s per Total card and 3.6 s for Collection by Type, on every
// dashboard redraw.
//
// Now each owned item counts ONCE, by ITS OWN catalog entry — the row
// findMaster gives for the owned row itself (its saved link first, then its
// era and maker): the same row My Collection shows for it. An item with no
// catalog entry (a manual one) counts by the Item Type on its own row.
// ONE decider (_ownedBucketOf), used by every count here AND by the
// Dashboard tab the app writes into the user's sheet (sheet-builder.js).
// Never count an owned item by matching its NUMBER against catalog rows —
// tests/dashboard_counts_tests.js scans for it and plants the old code.
// v0.9.2037: the groups are THE ONE LIST in config.js (RR_COLL_GROUPS) — the
// same list My Collection filters by when a card is tapped. Sets are a group
// of their own now (they used to land on the Other line). 2026-11-14 (onesets):
// the Total Sets CARD is the exception — it counts every set owned, My Sets
// rows included, and opens My Sets (see the card); the Collection by Type
// Sets LINE is still the items by type, as every other line.
var _DASH_GROUPS = RR_COLL_GROUPS;
function _ownedBucketOf(pd) {
  // 2026-11-07 (onerow): THE copy-type rule is app-data.js rrCopyBucket — the
  // catalog row's type wins; the copy's own column only for a manual entry.
  if (!pd || typeof rrCopyBucket !== 'function') return '';
  return rrCopyBucket(pd, _valueMasterOf(pd));      // findMaster(num, variation, the owned row) — a manual row gets null
}
// The group an owned item is counted under — THE answer the Total cards, the
// Collection by Type card, the sheet's Dashboard tab AND My Collection's group
// chip (browse.js _copyPasses) all use. One owner; never a second mapping.
// (The Total Sets card adds the My Sets rows to this group's items — browse.js
// rrOwnedSetItems asks this same question for the items, 2026-11-14 onesets.)
function _ownedGroupOf(pd) {
  return rrCollGroupOf(_ownedBucketOf(pd));
}
function _ownedTypeCount(state, buckets) {
  // Count OWNED items of a type, not master rows (one owned item = one count).
  return _ownedNonBox(state).filter(function (pd) { return buckets.indexOf(_ownedBucketOf(pd)) !== -1; }).length;
}
// The number on a Total card = the owned items whose group this is — the same
// question the list answers row by row under the group chip.
function _ownedGroupCount(state, name) {
  return _ownedNonBox(state).filter(function (pd) { return _ownedGroupOf(pd) === name; }).length;
}
// Collection by Type, as numbers — the card draws it, the sheet's Dashboard tab writes it.
function _ownedTypeBreakdown(state, ownedList) {
  var types = {};
  rrCollGroupNames().forEach(function (n) { types[n] = 0; });
  (ownedList || _ownedNonBox(state)).forEach(function (pd) { types[_ownedGroupOf(pd)]++; });
  return types;
}
function _ownedNonBox(state) {
  // Returns array of owned personalData entries, excluding pure box-only rows.
  // Bug 13 (Session 154): also exclude -BOX rows grouped with an owned item
  // so the nav badge matches the collection list (which hides grouped boxes).
  return Object.values(state.personalData).filter(function(pd) {
    if (!pd.owned) return false;
    // Session 176: a box / master-carton is an accessory, never counted as a
    // separate owned item (matches the collection list, which hides boxes).
    // Without this an orphaned -BOX row inflates Items-I-Own yet is invisible in
    // the list — looking like "item counted but missing".
    var _n176 = String(pd.itemNum || '').toUpperCase();
    if (_n176.endsWith('-BOX') || _n176.endsWith('-MBOX')) return false;
    // v0.9.2026 ([stated] Brad "yes", after two York customers each added ONE
    // MTH engine and saw 2 items, the second under Lionel Postwar): an
    // instruction sheet GROUPED with its item is a piece of that item, like
    // its box — the list already folds it away, so the count does too. A
    // sheet on its own (no group) is still counted.
    if (_n176.endsWith('-IS') && String(pd.groupId || '').trim()) return false;
    // v0.9.1567 (Brad, verbatim: "every item counts as one, if there are 3
    // items in a group, that counts as 3. not 1 or 4") — group companions
    // (tenders, dummies, B-units) are REAL ITEMS and count. The fold is a
    // DISPLAY behavior: one row on screen, every piece in the math. Boxes
    // stay excluded above — a box is an accessory, not an item.
    var c = (pd.condition||'').toString().trim();
    var p = (pd.priceItem||'').toString().trim();
    var noCond  = !c || c === 'N/A';
    var noPrice = !p || p === 'N/A';
    return !(pd.hasBox === 'Yes' && noCond && noPrice);
  });
}

// For Sale entries with grouped companions (box / instruction sheet) folded
// out, so a group counts as ONE — mirrors _ownedNonBox for the collection.
function _forSaleLeads(state) {
  var src = state.forSaleData || {};   // v0.9.1796: his own rows — never narrowed by What I Collect
  var out = {};
  Object.keys(src).forEach(function(k){
    var fs = src[k];
    if (typeof window !== 'undefined' && typeof window._fsIsGroupedCompanion === 'function' && window._fsIsGroupedCompanion(fs)) return;
    out[k] = fs;
  });
  return out;
}

// Push 2 (Session 154): count only standalone instruction sheets — an IS
// linked to an item the user owns is a companion (folds into that item) and
// should not add to the collection total.
function _standaloneISCount(state) {
  var n = 0;
  Object.values(state.isData || {}).forEach(function(is) {
    var linked = (is && is.linkedItem ? is.linkedItem : '').toString().trim();
    if (!linked) { n++; return; }
    var ownedParent = Object.values(state.personalData || {}).some(function(p) {
      if (!p || !p.owned) return false;
      var base = String(p.itemNum || '').replace(/-(BOX|MBOX)$/i, '');
      return p.itemNum === linked || base === linked;
    });
    if (!ownedParent) n++;
  });
  return n;
}

// ── 2026-12-10 (worthoptional) — THE walk of everything Collection Value adds up
// visit(kind, rec, key, tab): kind 'item' (an owned collection row, boxes
// included), 'paper' (paper / catalogs / mock-ups / other — tab = its section),
// 'is' (instruction sheets), 'science', 'construction'. In this order, always.
// The Collection Value card's total and rrNoWorthItems both walk it.
function _rrValueWalk(state, visit) {
  state = state || {};
  var pdm = state.personalData || {};
  Object.keys(pdm).forEach(function (k) { var p = pdm[k]; if (p && p.owned) visit('item', p, k); });
  Object.keys(state.ephemeraData || {}).forEach(function (tab) {
    var b = state.ephemeraData[tab] || {};
    Object.keys(b).forEach(function (k) { if (b[k]) visit('paper', b[k], k, tab); });
  });
  [['isData', 'is'], ['scienceData', 'science'], ['constructionData', 'construction']].forEach(function (pair) {
    var b = state[pair[0]] || {};
    Object.keys(b).forEach(function (k) { if (b[k]) visit(pair[1], b[k], k); });
  });
}

// ── 2026-12-10 (worthoptional) — the items with NO value entered ──────────
// [stated] Brad: "The blank items show as um, still in the collection, but
// this doesn't count toward the worth … We can't just not count them."
// Read from the SAME places the Collection Value card adds up (owned
// collection rows, paper / catalogs / mock-ups / other, instruction sheets,
// science sets, construction sets), so the note and the total can never be
// talking about two different collections.
// A GROUP (engine + tender, an ABA, a set) carries its worth on ONE piece by
// design — the tender, the dummy and the set's cars save a blank worth on
// purpose (wizard-save.js). So a group is "no value" only when NO piece of it
// (or its grouped instruction sheet) has one, and then it is ONE line, shown
// by its lead — the row My Collection shows for it.
// Boxes are accessories (_ownedNonBox), and an instruction sheet that belongs
// to an item you own is part of that item — neither is listed on its own.
// Returns [{ kind, key, num, name, open }] — `open()` opens that item's page.
// (A real function, never a string: the app's CSP allows no eval.)
// withNames: also look up each one's lead piece and catalog name — only the
// list needs those; the note under the card needs just the count, and runs on
// every dashboard draw, so it skips the lookups.
function rrNoWorthItems(state, withNames) {
  state = state || {};
  var W = (typeof rrWorthEntered === 'function') ? rrWorthEntered : function (v) { return String(v == null ? '' : v).trim() !== '' && isFinite(parseFloat(v)); };
  var pdm = state.personalData || {};
  var out = [];
  // pass 1: the groups that hold a worth anywhere (any owned piece, its box, its sheet)
  var valued = {};
  _rrValueWalk(state, function (kind, rec) {
    if (!rec.groupId) return;
    if ((kind === 'item' && W(rec.userEstWorth)) || (kind === 'is' && W(rec.estValue))) valued[rec.groupId] = true;
  });
  // the collection rows that count as items (boxes and an item's own sheet are pieces of it)
  var asItem = new Set(_ownedNonBox(state));
  var ownedNums = {};
  Object.keys(pdm).forEach(function (k) {
    var p = pdm[k]; if (!p || !p.owned) return;
    ownedNums[String(p.itemNum || '')] = true;
    ownedNums[String(p.itemNum || '').replace(/-(BOX|MBOX)$/i, '')] = true;
  });
  var seenGroup = {};
  // pass 2: the blanks, in the walk's order
  _rrValueWalk(state, function (kind, rec, key, tab) {
    if (kind === 'item') {
      if (!asItem.has(rec) || W(rec.userEstWorth)) return;
      var lead = rec, name = '';
      if (rec.groupId) {
        if (valued[rec.groupId] || seenGroup[rec.groupId]) return;
        seenGroup[rec.groupId] = true;
        var fi = (withNames && typeof _grpFoldInfo === 'function') ? _grpFoldInfo(rec) : null;
        if (fi && fi.lead) lead = fi.lead;
      }
      if (withNames) {
        var m = (typeof findMaster === 'function' && String(lead.era || '') !== 'Manual') ? rrOwnShown(findMaster(lead.itemNum, lead.variation, lead), lead) : null;
        name = m ? ([m.roadName, m.description].filter(Boolean).join(' — ') || m.itemType || '')
                 : (lead.masterDescription || lead.description || '');
      }
      var inv = lead.inventoryId || '';
      out.push({ kind: 'item', key: inv, num: lead.itemNum || '', name: name, open: function () { _openOwnedByInvId(inv); } });
      return;
    }
    if (W(rec.estValue)) return;
    if (kind === 'paper') {
      out.push({ kind: 'paper', key: key, num: rec.itemNum || '', name: rec.title || rec.description || '', open: function () { openEphemeraDetail(tab, key); } });
    } else if (kind === 'is') {
      // only a sheet that stands on its own (as _standaloneISCount): one that
      // belongs to an item you own is part of that item
      var linked = String(rec.linkedItem || '').trim();
      if (rec.groupId && (valued[rec.groupId] || seenGroup[rec.groupId])) return;
      if (linked && ownedNums[linked]) return;
      out.push({ kind: 'is', key: key, num: rec.sheetNum || linked || '', name: 'Instruction sheet', open: function () { showNonItemDetailPage('is', key); } });
    } else {
      out.push({ kind: kind, key: key, num: rec.itemNum || '', name: rec.description || '', open: function () { showNonItemDetailPage(kind, key); } });
    }
  });
  return out;
}
// The line under Collection Value — '' when nothing is blank.
function _noWorthNoteHtml(state) {
  var n = 0;
  try { n = rrNoWorthItems(state).length; } catch (e) { return ''; }
  if (!n) return '';
  var A = (typeof RR_WORTH_ASK !== 'undefined') ? RR_WORTH_ASK : { noteOne: '1 item has no value entered', noteMany: '{n} items have no value entered' };
  var words = n === 1 ? A.noteOne : String(A.noteMany).replace('{n}', n.toLocaleString());
  return '<button type="button" id="rr-noworth-note" onclick="event.stopPropagation();rrNoWorthOpen()"'
    + ' style="display:block;margin-top:4px;padding:0;background:none;border:none;color:var(--t-link);font-family:var(--font-body);font-size:0.72rem;text-align:left;cursor:pointer;text-decoration:underline">'
    + words + '</button>';
}
// The list, one row per item, each opening its own page.
function rrNoWorthOpen() {
  var list = rrNoWorthItems(state, true);
  var A = (typeof RR_WORTH_ASK !== 'undefined') ? RR_WORTH_ASK : { listTitle: 'Items with no value entered', listIntro: '' };
  var esc = function (v) { return (typeof rrEsc === 'function') ? rrEsc(v) : String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var old = document.getElementById('rr-noworth-pop');
  if (old) { if (typeof old._rrClose === 'function') old._rrClose(); else old.remove(); }
  var ov = document.createElement('div');
  ov.id = 'rr-noworth-pop';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-label', A.listTitle);
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:100070;display:flex;align-items:center;justify-content:center;padding:1rem';
  // Three ways out. ✕ / Escape → close (pop: the Back step is rewound).
  // Device Back → BackStack already took its step; just take the box away.
  // A row → the item's page opens ON TOP of this step, so the entry is
  // DROPPED, not popped (BackStack.drop — no rewind racing the new page).
  var shut = function () { try { document.removeEventListener('keydown', key); } catch (e) {} ov.remove(); };
  var close = function () { shut(); if (window.BackStack) BackStack.pop('rr-noworth'); };
  var key = function (e) { if (e.key === 'Escape') close(); };
  ov._rrClose = close;
  var rows = list.map(function (it, i) {
    return '<div class="dash-row-hover rr-noworth-row" role="button" tabindex="0" data-i="' + i + '" style="display:flex;align-items:center;gap:0.55rem;padding:0.55rem 0.2rem;border-bottom:1px solid var(--border);cursor:pointer">'
      + '<span class="item-num" style="font-size:0.85rem;flex-shrink:0">' + esc(it.num || '—') + '</span>'
      + '<span style="font-size:0.82rem;color:var(--text-mid);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0">' + esc(it.name) + '</span>'
      + '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--text-dim)" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>'
      + '</div>';
  }).join('');
  ov.innerHTML = '<div style="max-width:480px;width:100%;max-height:85vh;max-height:85dvh;display:flex;flex-direction:column;background:var(--surface,#1a1a2e);border:1px solid var(--border,#333);border-radius:14px;padding:1.1rem 1.15rem 0.9rem;color:var(--text,#eee);font-family:var(--font-body,sans-serif);box-shadow:0 10px 40px rgba(0,0,0,0.5)">'
    + '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.4rem">'
    +   '<div style="font-size:1rem;font-weight:600">' + esc(A.listTitle) + ' (' + list.length.toLocaleString() + ')</div>'
    +   '<button type="button" id="rr-noworth-x" aria-label="Close" style="background:none;border:none;color:var(--text-dim);font-size:1.3rem;cursor:pointer;line-height:1">×</button>'
    + '</div>'
    + (A.listIntro ? '<div style="font-size:0.82rem;line-height:1.4;color:var(--text-mid);margin-bottom:0.6rem">' + esc(A.listIntro) + '</div>' : '')
    + '<div style="overflow-y:auto;flex:1;min-height:0">' + (rows || '<div class="empty-state"><p>Every item has a value.</p></div>') + '</div>'
    + '</div>';
  // the project's one overlay rule: a stray tap outside does nothing (this box
  // pushes its own Back entry, so noBack)
  if (typeof window.rrDismissGuard === 'function') window.rrDismissGuard(ov, close, { noBack: true });
  document.body.appendChild(ov);
  var xBtn = ov.querySelector('#rr-noworth-x');
  xBtn.onclick = close;
  Array.prototype.forEach.call(ov.querySelectorAll('.rr-noworth-row'), function (row) {
    var go = function () {
      var it = list[parseInt(row.getAttribute('data-i'), 10)];
      shut();
      if (window.BackStack && typeof BackStack.drop === 'function') BackStack.drop('rr-noworth');
      if (!it) return;
      window._detailReturn = 'dashboard';
      try { it.open(); } catch (e) { console.warn('[noworth] could not open', it, e); }
    };
    row.onclick = go;
    row.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
  });
  if (window.BackStack) BackStack.push('rr-noworth', shut);
  document.addEventListener('keydown', key);
  try { xBtn.focus(); } catch (e) {}
}
if (typeof window !== 'undefined') {
  window.rrNoWorthItems = rrNoWorthItems;
  window.rrNoWorthOpen = rrNoWorthOpen;
}

// ── v0.9.1726 — which line of the Collection Value breakdown an item belongs on.
// Brad: "underneath the total, can we break it down by Manufacturer or by era."
//
// MAKER falls back twice on purpose. The saved manufacturer is the truth when a
// row has one, but plenty of older rows do not, and an item with no line to sit
// on would make the breakdown stop adding up to the total printed above it —
// the one thing this card must never do again (see the v0.9.1553 note on the
// card itself). So: the row's own manufacturer, then the catalog's brand for
// that number, then the maker its era implies. Only a genuine unknown lands in
// Other, and Other is still a line, so the sum still holds.
// ── v0.9.1794 — the other three cuts Brad asked for ──────────────────────
// [stated] "value by era should be pre war, postwar, modern. modern is all
// manufactures in the mpc era for example, atlas, lionel mpc, mth all added
// together. should also have a value by manufacturer, all lionel, all mth,
// should also have a value by scale, all o, all g, all ho.......etc. should
// also have value by type and scale. so select the scale, and then list all
// values by type, so all o scale boxcars, all o scale engines...etc"
//
// FOUR CUTS, ONE CARD, ONE SELECTOR — [stated] "its a card with a selector".
// The scale for the type cut IS part of the mode ('type:o'), so picking the
// scale and picking the cut are the same act and the card needs no second
// control.
//
// The era cut CHANGED MEANING here, and that was the ask: it used to list era
// TABS (Lionel Postwar, Atlas O, Lionel MPC-Modern, Williams O…). It now lists
// the three PERIODS, so every maker in the modern period adds together on one
// line, which is the thing he could not see before.
var _VALUE_PERIODS = { prewar: 'Pre-war', postwar: 'Postwar', modern: 'Modern' };

// The catalog row for a personal row, looked up THE SAFE WAY. A bare
// findMaster(itemNum) is this project's recurring bug — 165,000 rows where
// several makers reuse a number — so the personal row goes in as `prefer`,
// which also lets a stored masterKey answer outright.
function _valueMasterOf(pd) {
  try {
    if (typeof findMaster !== 'function' || !pd || !pd.itemNum) return null;
    return findMaster(pd.itemNum, pd.variation, pd);
  } catch (e) { return null; }
}
// Period wants a year; a personal row rarely has one and the catalog row does.
// Merge rather than pick, so a year the USER typed still wins where it exists.
function _valuePeriodLabel(pd, master) {
  var probe = pd;
  if (master) {
    probe = {};
    try { Object.keys(master).forEach(function (k) { probe[k] = master[k]; }); } catch (e) {}
    try { Object.keys(pd).forEach(function (k) { if (pd[k] !== '' && pd[k] != null) probe[k] = pd[k]; }); } catch (e2) {}
  }
  var per = '';
  try { per = (typeof _itemEraPeriod === 'function') ? (_itemEraPeriod(probe) || '') : ''; } catch (e3) {}
  return _VALUE_PERIODS[per] || 'Other';
}
function _valueScaleId(pd, master) {
  var sc = null;
  try { if (typeof _scaleOfItem === 'function') sc = _scaleOfItem(master || pd); } catch (e) {}
  if (!sc && master) { try { sc = _scaleOfItem(pd); } catch (e2) {} }
  return sc || null;
}
function _valueScaleLabel(id) {
  if (!id) return 'Other';
  try {
    if (typeof WHAT_I_COLLECT !== 'undefined' && WHAT_I_COLLECT.SCALES && WHAT_I_COLLECT.SCALES[id]) {
      return WHAT_I_COLLECT.SCALES[id].label;
    }
  } catch (e) {}
  return String(id).toUpperCase();
}
// The type cut is scoped to ONE scale, so on its own the lines could not add up
// to the total printed above them — and this card's hardest-won rule
// (v0.9.1553) is that they always must. Everything outside the chosen scale
// therefore lands on one honest "Other scales" line rather than vanishing.
function _valueTypeLabel(pd, master, wantScale) {
  if (_valueScaleId(pd, master) !== wantScale) return 'Other scales';
  var t = '';
  try { t = String((master && master.itemType) || pd.itemType || ''); } catch (e) {}
  // 2026-11-07 (onerow): getTypeBucketLabel takes a ROW, not a bucket name —
  // handed the name it answered "Other" for every line of Value by type.
  // The bucket is THE copy's bucket (rrCopyBucket: the catalog row wins).
  try {
    if (typeof getTypeBucketLabel === 'function' && (master || t)) return getTypeBucketLabel(master || { itemType: t }) || 'Other';
  } catch (e2) {}
  return t || 'Other';
}

function _valueBucketOf(pd, mode) {
  // v0.9.1794: 'era' now means the PERIOD, not the era tab — [stated] "value by
  // era should be pre war, postwar, modern". One catalog lookup serves all
  // three new cuts, done once here rather than per-cut.
  if (mode === 'era' || mode === 'scale' || mode.indexOf('type:') === 0) {
    var _m = _valueMasterOf(pd);
    if (mode === 'era') return _valuePeriodLabel(pd, _m);
    if (mode === 'scale') return _valueScaleLabel(_valueScaleId(pd, _m));
    return _valueTypeLabel(pd, _m, mode.slice(5));
  }
  // 2026-11-03 (PLAN_2026-11-03_NO_QUIET_MAKER): the one maker rule — the
  // copy's own catalog row, else the maker saved on it. A copy with neither
  // is "Maker not set", never quietly counted under the era's maker.
  var mk = '';
  try { mk = String(rrMakerOf({ copy: pd }) || '').trim(); } catch (e3) { mk = String(pd.manufacturer || '').trim(); }
  return mk || 'Maker not set';
}

// ── v0.9.1727 — the same question for paper, sheets and sets.
// Brad: "paper and instruction sheets should have a manufacturer."
//
// Paper and Other have a manufacturer column of their own (the sheet parser
// even defaults a blank one to Lionel, so that convention is inherited here
// rather than invented). Everything else names the ITEM it belongs to —
// linkedItem on an instruction sheet, itemNum on a catalog or a science set —
// and that number resolves through the catalog exactly like any other.
//
// Unresolved still lands in Other rather than being dropped, because the lines
// have to keep adding up to the total above them.
// v0.9.1728 — `fallbackEra` is for a tab whose contents are known, not a guess.
// Brad on instruction sheets: "now instruction sheets can be from other eras
// but the ones in our master list are postwar." Both halves matter. A sheet
// that names its item resolves through the catalog and always will, whatever
// era it is — so a pre-war sheet lands in pre-war on its own. This only ever
// catches a sheet with NO linkedItem, where the honest answer is what the
// master list actually holds. Nothing else passes a fallback, and the day the
// master carries pre-war sheets this line is the one to revisit.
function _extraBucketOf(row, mode, refKey, fallbackEra) {
  var ref = String((row && (row[refKey] || row.itemNum)) || '').trim();
  // v0.9.1794: period / scale / type for paper, sheets and sets too. These
  // rows name the ITEM they belong to, so a catalog row is the only place the
  // year and the gauge can come from — one lookup, shared by all three cuts.
  if (mode === 'era' || mode === 'scale' || mode.indexOf('type:') === 0) {
    var m = null;
    try { if (ref && typeof findMaster === 'function') m = findMaster(ref, '', row || null); } catch (e) {}   // v0.9.1821: the paper/sheet/set row's own era and maker steer the lookup
    // An unlinked instruction sheet has no item to resolve, so the tab's own
    // known era stands in — the v0.9.1728 rule, carried into the new cuts
    // rather than re-invented.
    if (!m && fallbackEra) { try { m = { _era: fallbackEra, itemType: (row && row.itemType) || '' }; } catch (eF) {} }
    var probe = m || { itemType: (row && row.itemType) || '' };
    if (mode === 'era') return _valuePeriodLabel(probe, m);
    if (mode === 'scale') return _valueScaleLabel(_valueScaleId(probe, m));
    return _valueTypeLabel(probe, m, mode.slice(5));
  }
  var mk = String((row && row.manufacturer) || '').trim();
  if (!mk && ref) { try { mk = String((typeof _brandOfItem === 'function' && _brandOfItem(ref, '', row || null)) || '').trim(); } catch (e3) {} }   // 2026-11-03: the row steers the lookup — never the number alone
  // The maker comes FROM the fallback era rather than being named twice, so the
  // two cuts can never disagree about what an unlinked sheet is.
  if (!mk && fallbackEra) {
    try { mk = String((typeof _manufacturerOfEra === 'function' && _manufacturerOfEra(fallbackEra)) || '').trim(); } catch (e4) {}
  }
  return mk || 'Other';
}

// The lines themselves — same shape as the Items I Own breakdown so the two
// cards read as siblings. Biggest first, because that is the question being
// asked. The card is small, so beyond six lines the tail is folded into Other
// rather than scrolling; folding keeps the sum intact, hiding would not.
function _valueBreakdownLines(buckets) {
  var rows = Object.keys(buckets)
    .filter(function (k) { return buckets[k] > 0; })
    .map(function (k) { return [k, buckets[k]]; })
    .sort(function (a, b) { return b[1] - a[1]; });
  if (rows.length > 6) {
    var tail = rows.slice(5).reduce(function (s, r) { return s + r[1]; }, 0);
    rows = rows.slice(0, 5);
    rows.push(['Other', tail]);
  }
  var sym = (typeof _currencySymbol === 'function') ? _currencySymbol() : '$';
  return rows.map(function (r) {
    return '<div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--text-mid);margin-top:2px">'
      + '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + rrEsc(r[0]) + '</span>'
      + '<span style="color:var(--text);font-weight:600;flex-shrink:0;padding-left:0.4rem">'
      + sym + Math.round(r[1]).toLocaleString() + '</span></div>';
  }).join('');
}

function _eraOf(pd) {
  // Returns era key for a personal data item. Handles various era formats.
  var e = (pd.era || '').toLowerCase().trim();
  // dashmakers (review): 'all' is the All view, never a line — Quick Entry saved the era on
  // screen, which is 'all' for a new member; such a copy falls through to its catalog row / maker
  if (e === 'all') e = '';
  if (e && ERAS[e]) return e;
  // noroundhouse (2026-11-16): a piece saved from a catalog that is now on hold
  // (RETIRED_ERA_IDS, config.js) keeps its own era. Without this line it fell through
  // to the last line below and was counted as a Postwar piece. Every caller buckets by
  // this key and then walks ERAS, so a key with no ERAS entry is simply on no card.
  if (e && typeof RETIRED_ERA_IDS !== 'undefined' && RETIRED_ERA_IDS.indexOf(e) >= 0) return e;
  // Map full names and variants to era keys
  if (e === 'postwar' || e === 'post-war') return 'pw';
  if (e === 'modern' || e === 'mod') return 'mpc';   // dashmakers (review): there is no 'mod' catalog — Lionel MPC/Modern is 'mpc'
  if (e === 'mpc') return 'mpc';
  // Check label matches (e.g. 'Postwar' from ERAS.pw.label)
  var keys = Object.keys(ERAS);
  for (var i = 0; i < keys.length; i++) {
    if (ERAS[keys[i]].label.toLowerCase() === e) return keys[i];
  }
  // dashmakers (2026-12-13; customer Jeffrey: his hand-typed Williams trains were
  // counted as Lionel Postwar; [stated] Brad 16:44 CT "Yes" to
  // PLAN_2026-12-13_DASHBOARD_MAKERS_ROADS.md). A copy with no era of its own:
  // first its own catalog row's era (found by Row ID / key — never the bare
  // number), else the maker it was saved with, looked up in ERAS' own maker
  // names (_rrEraOfMaker). A maker no catalog carries — or no maker at all —
  // is "Other makers", never Lionel Postwar (no quiet fill-ins, 2026-11-03).
  // (The old hand-kept list of a dozen makers ended `return 'pw'`.)
  try {
    var _row = (typeof rrCopyCatalogRow === 'function') ? rrCopyCatalogRow(pd) : null;
    if (_row && _row._era && ERAS[_row._era] && _row._era !== 'all') return _row._era;
  } catch (eRow) {}
  return _rrEraOfMaker(pd.manufacturer, pd.gauge);
}

// dashmakers: THE maker → line rule. ERAS names each catalog's maker; one maker
// with several catalogs is settled by the copy's own Scale/Gauge (ERA_SCALE /
// ERA_SCALES_MULTI — the app's own scale words), else RR_DASH_MAKERS.defaults
// (the answers the old list gave), else the maker's first catalog.
function _rrMakerKey(s) {
  var t = String(s == null ? '' : s).toLowerCase();
  try { t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {}
  return t.replace(/[^a-z0-9]/g, '');
}
var _rrMakerIndexMemo = null;
function _rrMakerIndex() {
  var n = Object.keys(ERAS).length;
  if (_rrMakerIndexMemo && _rrMakerIndexMemo.n === n) return _rrMakerIndexMemo.list;
  var cfg = (typeof RR_DASH_MAKERS !== 'undefined') ? RR_DASH_MAKERS : { notALine: [] };
  var skip = (cfg.notALine || []).concat(typeof RETIRED_ERA_IDS !== 'undefined' ? RETIRED_ERA_IDS : []);
  var by = {}, order = [];
  Object.keys(ERAS).forEach(function (ek) {
    if (skip.indexOf(ek) >= 0) return;
    var mk = _rrMakerKey(ERAS[ek] && ERAS[ek].manufacturer);
    if (!mk) return;
    if (!by[mk]) { by[mk] = []; order.push(mk); }
    by[mk].push(ek);
  });
  var list = order.map(function (mk) { return { key: mk, eras: by[mk] }; });
  _rrMakerIndexMemo = { n: n, list: list };
  return list;
}
function _rrEraScales(ek) {
  var multi = (typeof ERA_SCALES_MULTI !== 'undefined' && ERA_SCALES_MULTI[ek]) || null;
  if (Array.isArray(multi)) return multi.map(function (x) { return String(x).toLowerCase(); });
  var one = (typeof ERA_SCALE !== 'undefined') ? ERA_SCALE[ek] : '';
  return one ? [String(one).toLowerCase()] : [];
}
function _rrEraOfMaker(maker, gauge) {
  var cfg = (typeof RR_DASH_MAKERS !== 'undefined') ? RR_DASH_MAKERS : { defaults: {}, aliases: {}, otherKey: 'other_makers' };
  var other = cfg.otherKey || 'other_makers';
  var mk = _rrMakerKey(maker);
  // a typed name that STARTS with an alias ("Sunset 3rd Rail", "RailKing by MTH", "AF") → that
  // catalog maker's own name; the longest alias wins
  var al = cfg.aliases || {}, alHit = '';
  Object.keys(al).forEach(function (a) { if (mk.indexOf(a) === 0 && a.length > alHit.length) alHit = a; });
  if (alHit) mk = al[alHit];
  if (mk.length < 3) return other;
  var defs = cfg.defaults || {};
  // the catalog maker whose name the typed one starts with ("MTH Electric Trains" → MTH,
  // "K-Line by Lionel" → K-Line), or the other way round ("S-Helper" → S-Helper Service);
  // the longest catalog name wins
  var best = null;
  _rrMakerIndex().forEach(function (e) {
    if (mk.indexOf(e.key) === 0 || e.key.indexOf(mk) === 0) {
      if (!best || e.key.length > best.key.length) best = e;
    }
  });
  if (!best) return (defs[mk] && ERAS[defs[mk]]) ? defs[mk] : other;
  var cands = best.eras;
  if (cands.length === 1) return cands[0];
  var def = defs[best.key];
  var want = (typeof _scalesOfGauge === 'function') ? _scalesOfGauge(gauge) : [];
  if (want.length) {
    var fit = cands.filter(function (ek) { return _rrEraScales(ek).some(function (s) { return want.indexOf(s) >= 0; }); });
    if (fit.length === 1) return fit[0];
    if (fit.length > 1) return (def && fit.indexOf(def) >= 0) ? def : fit[0];
  }
  return (def && cands.indexOf(def) >= 0) ? def : cands[0];
}
if (typeof window !== 'undefined') { window._rrEraOfMaker = _rrEraOfMaker; window._rrMakerKey = _rrMakerKey; }

// dashmakers: the "Other makers" line of Items I Own (app card and sheet tab alike)
function _rrOtherMakersCount(byEra) {
  var k = (typeof RR_DASH_MAKERS !== 'undefined' && RR_DASH_MAKERS.otherKey) || 'other_makers';
  return byEra[k] || 0;
}
function _rrOtherMakersLabel() {
  return (typeof RR_DASH_MAKERS !== 'undefined' && RR_DASH_MAKERS.otherLabel) || 'Other makers';
}
if (typeof window !== 'undefined') { window._rrOtherMakersCount = _rrOtherMakersCount; window._rrOtherMakersLabel = _rrOtherMakersLabel; }

// dashmakers: THE Top Road Names count — the app card and the sheet's Dashboard
// tab both call it. Each owned copy counts the road it SHOWS (rrRoadNameShown,
// table-columns.js: what the collector typed first, else its own catalog row's),
// so a hand-typed Williams "Delaware & Hudson" counts. One road whatever the
// case or spacing; shown in the spelling most copies use. Ties by name.
function rrTopRoads(state, n) {
  var max = (n > 0) ? n : ((typeof RR_DASH_TOP_ROADS !== 'undefined' && RR_DASH_TOP_ROADS > 0) ? RR_DASH_TOP_ROADS : 5);
  var counts = {}, spell = {};
  _ownedNonBox(state).forEach(function (pd) {
    var road = (typeof rrRoadNameShown === 'function') ? rrRoadNameShown(pd) : '';
    road = String(road || '').replace(/\s+/g, ' ').trim();
    if (!road || road === '\u2014' || road === '-' || /^n\/?a$/i.test(road)) return;
    var k = road.toLowerCase();
    counts[k] = (counts[k] || 0) + 1;
    (spell[k] = spell[k] || {})[road] = (spell[k][road] || 0) + 1;
  });
  var out = Object.keys(counts).map(function (k) {
    var sp = spell[k], name = Object.keys(sp).sort(function (a, b) { return (sp[b] - sp[a]) || (a < b ? -1 : a > b ? 1 : 0); })[0];
    return [name, counts[k]];
  });
  out.sort(function (a, b) { return (b[1] - a[1]) || (a[0].toLowerCase() < b[0].toLowerCase() ? -1 : a[0].toLowerCase() > b[0].toLowerCase() ? 1 : 0); });
  return out.slice(0, max);
}
if (typeof window !== 'undefined') window.rrTopRoads = rrTopRoads;

// v0.9.1429 (Brad): "don't include boxes, just items and their variations".
// Postwar master data spans seven tabs — Items, Boxes, Science, Paper, Service
// Tools, Other, Construction — and the total counted every one, so Boxes alone
// padded the denominator by 1,366. Era Progress asks what share of the CATALOG
// you own, so Postwar counts the Items tab only. Variation rows still count
// individually: that is what "items and their variations" means.
var ERA_MASTER_TABS = { pw: ['Lionel PW - Items'] };

// The ONE way to count an era's master rows. Everything reads this, so the
// number on the card and the number in the cache can never drift apart.
// ── v0.9.1795: A PREFERENCE NARROWS THE SHELF, IT DOES NOT DISOWN A TRAIN ──
// Brad, 223 items, breakdown lines adding to 29, and no Lionel Postwar row on
// Era Progress at all: the period half of "What I Collect" was off, and both
// cards skipped every era that was not ticked — including the ones he OWNS
// 190 items in. v0.9.1553 set this rule for Collection Value's total and it
// was never carried here. ONE question, asked in ONE place, by the app cards
// and the sheet's Dashboard tab alike: an era shows when it is ticked OR when
// something is owned in it.
function _eraShownOnCards(ek, ownedCount) {
  if (ek === 'all') return false;
  if (ownedCount > 0) return true;
  return !(typeof _isEraEnabled === 'function' && !_isEraEnabled(ek));
}
if (typeof window !== 'undefined') window._eraShownOnCards = _eraShownOnCards;

// phonestart (2026-11-28, [stated] Brad 07:47 CT "yes" to PLAN_2026-11-28_PHONE_STARTUP.md):
// THE COUNT IS MADE ONCE PER CATALOG, NOT ONCE PER MAKER. The old body filtered the
// whole catalog for ONE era; Era Progress asks for ~58 eras and the Dashboard is built
// ~10 times per open — measured at ordinary-Android speed: ~29 s of work per open on
// the 170,571-row catalog, two builds before the screen shows (MEASURE_2026-11-28_
// PHONE_STARTUP.md). Now ONE pass counts every era, by the same rule (the row's _era,
// and ERA_MASTER_TABS where an era has a tab list), and the counts are kept until the
// list changes (kept in a WeakMap, so a replaced list is let go — independent review,
// 2026-11-28). "Changes" = a different array or a different length: every catalog
// load, refresh, tick and dedupe REPLACES state.masterData / state.masterAllRows
// (nothing pushes into them) — the length check is the belt and braces.
var _eraCountMemo = (typeof WeakMap === 'function') ? new WeakMap() : null;   // list → { len, n }; a replaced list is let go
function _eraCountAll(rows) {
  var out = Object.create(null);
  for (var i = 0; i < rows.length; i++) {
    var m = rows[i]; if (!m) continue;
    var ek = m._era, only = Object.prototype.hasOwnProperty.call(ERA_MASTER_TABS, ek) ? ERA_MASTER_TABS[ek] : null;
    if (only && only.indexOf(m._tab) < 0) continue;
    out[ek] = (out[ek] || 0) + 1;
  }
  return out;
}
function _eraCountOf(rows, which, ek) {   // `which` names the list for readers; the memo keys on the list itself
  var hit = _eraCountMemo ? _eraCountMemo.get(rows) : null;
  if (!hit || hit.len !== rows.length) {
    hit = { len: rows.length, n: _eraCountAll(rows) };
    if (_eraCountMemo) _eraCountMemo.set(rows, hit);
  }
  return hit.n[ek] || 0;
}
function _eraMasterRows(ek) {
  var md = state.masterData || [], only = ERA_MASTER_TABS[ek];
  function _count(rows, which) { return _eraCountOf(rows, which, ek); }
  var n = _count(md, 'md');
  // v0.9.1795: an era that is owned-but-unticked is not in masterData (the
  // preference keeps it off the browse shelf) but it IS in the full lookup
  // index — count it there so its progress bar has a denominator.
  if (!n && state.masterAllRows && state.masterAllRows.length) n = _count(state.masterAllRows, 'all');
  // Single-era mode may not stamp _era on every row; with no tab rule to
  // apply, whatever is loaded IS this era.
  if (!n && !only && typeof _currentEra !== 'undefined' && ek === _currentEra) n = md.length;
  return n;
}

function _cacheEraMasterTotal() {
  // v0.9.1429: THE BUG THIS FIXES — the old version stored
  // state.masterData.length under whatever era was current, without checking
  // that the loaded data was only that era. In "All Eras" mode masterData holds
  // every maker at once, so one write while the era read 'pw' stamped the whole
  // catalog (98,736 rows) into the Postwar slot, and the card preferred that
  // stored value forever after. Never cache from a mixed load, and cache the
  // same filtered count the card displays.
  if (typeof _currentEra === 'undefined' || _currentEra === 'all') return;
  if (!state.masterData || !state.masterData.length) return;
  var n = _eraMasterRows(_currentEra);
  if (!n) return;
  ERAS[_currentEra]._total = n;
  try { localStorage.setItem('lv_era_total_' + _currentEra, n); } catch(e) {}
}

function _getEraMasterTotal(eraKey) {
  try {
    var v = localStorage.getItem('lv_era_total_' + eraKey);
    if (v) { var n = parseInt(v); if (n > 0) return n; }
  } catch(e) {}
  return null;
}

// ══════════════════════════════════════════════════════════════════
// DASHBOARD CARD CATALOG
// Each slot: {id:'engines'} or null for empty
// ══════════════════════════════════════════════════════════════════
var CARD_CATALOG = [
  {
    id: 'photoReel', label: 'From My Collection', color: '#9b59b6',
    compute: function(state, i) {
      // v0.9.839 (TODO-014): offline — photos need Drive; say so plainly.
      if (window._offlineMode || navigator.onLine === false) {
        return { html: '<div class="reel-host" style="min-height:86px;color:var(--text-dim);font-size:0.72rem;text-align:center;padding:0 0.5rem">\ud83d\udce1 Photos will show when you\u2019re back online</div>' };
      }
      setTimeout(function() { if (typeof window._reelStart === 'function') window._reelStart(i); }, 0);
      // v0.9.877 (Brad): reel-host class + flex centering \u2014 photo sits
      // centered in the card instead of hugging the top (see app.css).
      // v0.9.1834 (N3): "Loading photos\u2026" only before the FIRST picture \u2014
      // on a rebuild _reelStart puts the picture that was showing straight back.
      var _had = !!(window._reelLast && window._reelLast[i]);
      return { html: '<div id="reel-' + i + '" class="reel-host" style="min-height:86px;color:var(--text-dim);font-size:0.72rem">' + (_had ? '' : 'Loading photos\u2026') + '</div>' };
    }
  },
  {
    id: 'owned', label: 'Items I Own', color: '#3aad70',
    compute: function(state) {
      var items = _ownedNonBox(state);
      // Count all owned items including ephemera/IS/science/construction
      var extraCount = 0;
      Object.values(state.ephemeraData||{}).forEach(function(b) { extraCount += Object.keys(b).length; });
      extraCount += _standaloneISCount(state);
      extraCount += Object.keys(state.scienceData||{}).length;
      extraCount += Object.keys(state.constructionData||{}).length;
      var grand = items.length + extraCount;
      // Bugfix 2026-04-14: per-era breakdown now counts ONLY collection items by their
      // era tag — does NOT lump ephemera/IS/science/construction into PW. That rollup
      // caused Items I Own's Postwar number to be +N higher than Era Progress's Postwar
      // number, since extras aren't all PW (catalogs/IS span all eras).
      var byEra = {};
      items.forEach(function(pd) { var e = _eraOf(pd); byEra[e] = (byEra[e]||0) + 1; });
      var lines = '';
      Object.keys(ERAS).forEach(function(ek) {
        if (!_eraShownOnCards(ek, byEra[ek] || 0)) return;   // v0.9.1795
        if (byEra[ek]) {
          lines += '<div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--text-mid);margin-top:2px">'
            + '<span>' + ERAS[ek].label + '</span><span style="color:var(--text);font-weight:600">' + byEra[ek].toLocaleString() + '</span></div>';
        }
      });
      // dashmakers: a maker no catalog carries has its own line — the lines still add up to the total
      var _oth = _rrOtherMakersCount(byEra);
      if (_oth > 0) {
        lines += '<div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--text-mid);margin-top:2px">'
          + '<span>' + _rrOtherMakersLabel() + '</span><span style="color:var(--text);font-weight:600">' + _oth.toLocaleString() + '</span></div>';
      }
      // Show extras (paper/IS/science/construction) on their own line so users still see them
      if (extraCount > 0) {
        lines += '<div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--text-mid);margin-top:2px">'
          + '<span>Paper / Sets</span><span style="color:var(--text);font-weight:600">' + extraCount.toLocaleString() + '</span></div>';
      }
      return { html: '<div class="stat-value">' + grand.toLocaleString() + '</div>'
        + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:1px">Total</div>'
        + lines };
    }
  },
  {
    id: 'value', label: 'Collection Value', color: '#c9922a',
    compute: function(state) {
      var total = 0;
      // ── v0.9.1553 (Brad, comparing the dashboard against Scott's sheet and
      // his own PDF) ────────────────────────────────────────────────────
      // MEASURED: sheet $377,658 · imported data $379,438 · his PDF report
      // $379,436 · this card $345,008. Three agreed and this one did not,
      // by $34,430.
      //
      // Cause: the line below used to end `.filter(_pdEraEnabled)`, which
      // applies Preferences → What I Collect. Any item whose MAKER was not
      // ticked there was dropped from the total — and his manufacturer
      // preferences were mostly unticked, so Micro-Trains, Plasticville, the
      // die-cast vehicles and more simply vanished from what he was told his
      // collection is worth. Items I Own applies no such filter, so the two
      // cards sat side by side answering different questions.
      //
      // Brad: "i agree" — the preference narrows the CATALOG you browse. It
      // does not disown items you actually have. A man with 3,370 items must
      // not be shown the value of 2,900 of them under the word Total.
      // ── v0.9.1726 (Brad): "underneath the total, can we break it down by
      // Manufacturer or by era. let the user choose in the edit card menu."
      // The mode lives on the SLOT, the same way Catalog Coverage pins its
      // maker/era (v0.9.874), so two copies of this card could show two
      // different cuts.
      //
      // THE RULE THIS CARD ALREADY LEARNED THE HARD WAY (v0.9.1553): the lines
      // must SUM TO THE TOTAL above them. That is why every bucket is filled
      // in the same pass that adds to `total`, from the same number — not by a
      // second walk that could filter differently. In particular the breakdown
      // does NOT apply Preferences → What I Collect, even though Items I Own's
      // breakdown does: that filter narrows the CATALOG you browse, and it
      // once hid $34,430 of Brad's own collection from his own total.
      var _slotIdx = arguments.length > 1 ? arguments[1] : -1;
      var _mode = '';
      try { var _vSl = _getSlots()[_slotIdx]; _mode = (_vSl && _vSl.breakdown) || ''; } catch (e) {}
      var _buckets = {};
      function _vAdd(label, v) { if (!v) return; _buckets[label] = (_buckets[label] || 0) + v; }

      // 2026-12-10 (worthoptional): the places this card adds up are walked
      // by ONE function, _rrValueWalk — the same walk the "no value entered"
      // note under the total uses, so the two can never read two collections.
      // v0.9.1727 (Brad): "paper and instruction sheets should have a
      // manufacturer." He is right, and v0.9.1726 was wrong to sweep them into
      // one 'Paper / Sets' line: a Lionel catalog is Lionel value, and a service
      // sheet for a 2046W belongs on the same line as the 2046W. The tabs carry
      // what is needed — Paper and Other have a manufacturer column of their
      // own, and the rest name the item they belong to (linkedItem for a sheet,
      // itemNum for a catalog or a science set), which resolves through the
      // catalog like any other number.
      // v0.9.1728 (Brad): a sheet that names its item resolves on its own, in
      // whatever era that item is. An UNLINKED one falls back to postwar —
      // "instruction sheets can be from other eras but the ones in our master
      // list are postwar." Only this tab gets a fallback.
      var _REF = { paper: 'itemNumRef', is: 'linkedItem', science: 'itemNum', construction: 'itemNum' };
      _rrValueWalk(state, function (kind, rec) {
        if (kind === 'item') {
          var v = rec.userEstWorth ? (parseFloat(rec.userEstWorth) || 0) : 0;
          total += v;
          if (_mode) _vAdd(_valueBucketOf(rec, _mode), v);
          return;
        }
        var w = (rec && rec.estValue) ? (parseFloat(rec.estValue) || 0) : 0;
        if (!w) return;
        total += w;
        if (_mode) _vAdd(_extraBucketOf(rec, _mode, _REF[kind], kind === 'is' ? 'pw' : undefined), w);
      });

      var _shown = total > 0 ? _currencySymbol() + Math.round(total).toLocaleString() : '—';
      // 2026-12-10 (worthoptional, [stated] Brad: "The blank items show as …
      // still in the collection, but this doesn't count toward the worth"):
      // the note under the total says how many were left blank, for everyone,
      // whichever way Preferences is set. Tapping it lists them (rrNoWorthOpen).
      var _nwNote = _noWorthNoteHtml(state);
      if (!_mode && !_nwNote) return { value: _shown, sub: 'estimated worth' };
      // value + sub ride along with the html: the Google Sheet's Dashboard tab
      // (sheet-builder.js _sheetCardModel, plainForSheet) copies the number,
      // and must not lose it because the app drew a note under it.
      if (!_mode) return { value: _shown, sub: 'estimated worth', plainForSheet: true,
        html: '<div class="stat-value">' + _shown + '</div>'
        + '<div class="stat-sub">estimated worth</div>' + _nwNote };
      // the note sits right under the total, above a breakdown — a long
      // breakdown scrolls inside the card and would hide it at the bottom
      return { html: '<div class="stat-value">' + _shown + '</div>'
        + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:1px">estimated worth · by '
        + _valueModeLabel(_mode) + '</div>'
        + _nwNote + _valueBreakdownLines(_buckets) };
    }
  },
  {
    id: 'catalog', label: 'Catalog Coverage', color: '#3498db',
    compute: function(state) {
      // Session 121: catalog coverage is per-era by nature. In 'all' mode prompt
      // the user to pick a specific era — the "X% of catalog" math can't roll
      // up cleanly when each era's catalog is a different size.
      // v0.9.874 (Brad): card can pin its own maker/era — click the card to pick.
      var _slotIdx = arguments.length > 1 ? arguments[1] : -1;
      var _pin = null;
      try { var _sl = _getSlots()[_slotIdx]; _pin = _sl && _sl.era ? _sl.era : null; } catch(e) {}
      if (_pin && ERAS[_pin] && (typeof _currentEra === 'undefined' || _currentEra !== _pin)) {
        var _tot = null;
        try { _tot = parseInt(localStorage.getItem('lv_era_total_' + _pin)); } catch(e) {}
        var _ownSet = new Set();
        Object.values(state.personalData).forEach(function(pd) {
          if (pd.owned && typeof _eraOf === 'function' && _eraOf(pd) === _pin) _ownSet.add(normalizeItemNum(pd.itemNum));
        });
        if (!_tot) {
          return { html: '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:4px">'
            + _ownSet.size.toLocaleString() + ' owned in ' + ERAS[_pin].label + '. Open that era once to load its catalog size.</div>' };
        }
        var _pct = _tot > 0 ? (_ownSet.size / _tot * 100).toFixed(1) : 0;
        return { value: _ownSet.size.toLocaleString(), sub: _pct + '% of ' + ERAS[_pin].label + ' catalog' };
      }
      if (typeof _currentEra !== 'undefined' && _currentEra === 'all') {
        return { html: '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:4px">'
          + 'Tap this card to pick a maker &amp; era for coverage.</div>' };
      }
      var catNums = new Set(state.masterData.map(function(m) { return normalizeItemNum(m.itemNum); }));
      var ownedNums = new Set(Object.values(state.personalData).filter(function(pd){return pd.owned;}).map(function(pd){return normalizeItemNum(pd.itemNum);}));
      var unique = 0;
      ownedNums.forEach(function(n) { if (catNums.has(n)) unique++; });
      var pct = catNums.size > 0 ? (unique/catNums.size*100).toFixed(1) : 0;
      return { value: unique.toLocaleString(), sub: pct + '% of ' + (ERAS[_currentEra]||{}).label + ' catalog' };
    }
  },
  {
    id: 'activity', label: 'Activity', color: '#e67e22',
    compute: function(state) {
      // Session 121: respect Preferences "What I Collect" in 'all' mode.
      var wantCount = (typeof foldWantEntries === 'function') ? foldWantEntries(Object.values(state.wantData||{})).length : Object.keys(state.wantData||{}).length;   // v0.9.722: pairs count once
      var fsCount = Object.keys(_forSaleLeads(state)).length;
      var soldCount = (typeof foldSoldEntries === 'function') ? foldSoldEntries(Object.values(state.soldData||{})).length : Object.keys(state.soldData||{}).length;   // v0.9.723
      // Phase 3 streamline: Quick Entry tile removed from Activity card.
      var html = '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:4px">';
      html += '<div style="text-align:center;flex:1;min-width:36px"><div style="font-size:1.15rem;font-weight:700;color:var(--text)">' + wantCount + '</div><div style="font-size:0.62rem;color:var(--text-dim)">want</div></div>';
      html += '<div style="text-align:center;flex:1;min-width:36px"><div style="font-size:1.15rem;font-weight:700;color:var(--text)">' + fsCount + '</div><div style="font-size:0.62rem;color:var(--text-dim)">for sale</div></div>';
      html += '<div style="text-align:center;flex:1;min-width:36px"><div style="font-size:1.15rem;font-weight:700;color:var(--text)">' + soldCount + '</div><div style="font-size:0.62rem;color:var(--text-dim)">sold</div></div>';
      html += '</div>';
      return { html: html };
    }
  },
  {
    id: 'eraProgress', label: 'Era Progress', color: '#8e44ad',
    compute: function(state) {
      _cacheEraMasterTotal();
      var items = _ownedNonBox(state);
      var byEra = {};
      items.forEach(function(pd) { var e = _eraOf(pd); byEra[e] = (byEra[e]||0) + 1; });
      var eraColors = { pw: '#3aad70', mpc: '#3498db', mod: '#8e44ad' };
      var html = '';
      Object.keys(ERAS).forEach(function(ek) {
        if (!_eraShownOnCards(ek, byEra[ek] || 0)) return;   // v0.9.1795
        var owned = byEra[ek] || 0;
        // Simple: current era = live count, other eras = localStorage.
        // In 'all' mode the live state.masterData has every era mixed,
        // so we still defer to the per-era localStorage cache.
        // v0.9.1429: count LIVE first, fall back to the stored value only for
        // eras that aren't loaded. The old order preferred storage, which is
        // why a single bad cache write could never correct itself. This way any
        // stale value is simply ignored the moment real data is present.
        var total = _eraMasterRows(ek);
        if (!total) total = _getEraMasterTotal(ek) || 0;
        var pct = total > 0 ? (owned/total*100) : 0;
        var pctStr = total > 0 ? pct.toFixed(1) + '%' : '—';
        var barWidth = total > 0 ? Math.max(pct, 0.5) : 0;
        var color = eraColors[ek] || '#888';
        html += '<div style="margin-top:' + (html ? '5px' : '2px') + '">'
          + '<div style="display:flex;justify-content:space-between;font-size:0.7rem;margin-bottom:2px">'
          + '<span style="color:var(--text-mid)">' + ERAS[ek].label + '</span>'
          + '<span style="color:' + color + ';font-weight:600">' + owned + (total > 0 ? ' / ' + total.toLocaleString() : '') + '</span>'
          + '</div>'
          + '<div style="height:4px;background:var(--border);border-radius:2px;overflow:hidden">'
          + '<div style="width:' + barWidth + '%;height:100%;background:' + color + ';border-radius:2px;min-width:' + (owned > 0 ? '3px' : '0') + '"></div>'
          + '</div>'
          + '</div>';
      });
      return { html: html };
    }
  },
  {
    id: 'topRoads', label: 'Top Road Names', color: '#d4a843',
    compute: function(state) {
      // dashmakers: THE count (rrTopRoads) — the road each copy shows, typed or from its catalog row
      var sorted = rrTopRoads(state);
      if (sorted.length === 0) return { html: '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:4px">No road names yet</div>' };
      var html = '';
      sorted.forEach(function(r) {
        html += '<div style="display:flex;justify-content:space-between;font-size:0.72rem;margin-top:3px">'
          + '<span style="color:var(--text-mid);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-right:6px">' + (typeof rrEsc === 'function' ? rrEsc(r[0]) : String(r[0]).replace(/[&<>"']/g, '')) + '</span>'   // dashmakers: a typed road is the collector's own words
          + '<span style="color:var(--text);font-weight:600;flex-shrink:0">' + r[1] + '</span></div>';
      });
      return { html: html };
    }
  },
  {
    id: 'collectionByType', label: 'Collection by Type', color: '#e74c3c',
    compute: function(state) {
      // Session 121: respect Preferences "What I Collect" in 'all' mode.
      var _ownedList = _ownedNonBox(state);
      // Catalog not loaded yet — can't classify; show loading rather than a wrong/empty breakdown.
      if ((!state.masterData || state.masterData.length === 0) && _ownedList.length > 0) {
        // v0.9.839 (TODO-014): offline the catalog never arrives — say so
        // instead of a forever "Loading catalog…".
        var _cbMsg = (window._offlineMode || navigator.onLine === false) ? '\ud83d\udce1 Will show when you\u2019re back online' : 'Loading catalog\u2026';
        return { html: '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:4px">' + _cbMsg + '</div>' };
      }
      var types = _ownedTypeBreakdown(state, _ownedList);   // v0.9.1879: each item by its own catalog entry
      var html = '';
      Object.entries(types).forEach(function(e) {
        if (e[1] > 0) {
          // v0.9.2037 (Lars): each line is a tap — My Collection, that group only.
          html += '<div class="dash-row-hover" onclick="event.stopPropagation();window._fromDash=true;' + _dashGroupTap(e[0]) + '" title="See your ' + e[0].toLowerCase() + ' in My Collection"'
            + ' style="display:flex;justify-content:space-between;font-size:0.72rem;margin-top:3px;cursor:pointer;min-height:1.6em;align-items:center">'
            + '<span style="color:var(--text-mid)">' + e[0] + '</span>'
            + '<span style="color:var(--text);font-weight:600">' + e[1] + '</span></div>';
        }
      });
      if (!html) html = '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:4px">No items yet</div>';
      return { html: html };
    }
  },
  {
    id: 'engines', label: 'Total Engines', color: '#e74c3c', onclick: _dashGroupTap('Engines'),   // v0.9.2037 (Lars): tap → My Collection, this group
    compute: function(state) {
      var count = _ownedGroupCount(state, 'Engines');   // v0.9.2037: the group's count, as the list under its chip
      return { value: count.toLocaleString(), sub: 'locomotives in collection' };
    }
  },
  {
    id: 'cabooses', label: 'Total Cabooses', color: '#c0392b', onclick: _dashGroupTap('Cabooses'),   // v0.9.2037 (Lars): tap → My Collection, this group
    compute: function(state) {
      var count = _ownedGroupCount(state, 'Cabooses');   // v0.9.2037: the group's count, as the list under its chip
      return { value: count.toLocaleString(), sub: 'cabooses in collection' };
    }
  },
  {
    id: 'freight', label: 'Total Freight Cars', color: '#8e44ad', onclick: _dashGroupTap('Freight'),   // v0.9.2037 (Lars): tap → My Collection, this group
    compute: function(state) {
      var count = _ownedGroupCount(state, 'Freight');   // v0.9.2037: the group's count, as the list under its chip
      return { value: count.toLocaleString(), sub: 'freight cars in collection' };
    }
  },
  {
    id: 'passenger', label: 'Total Passenger Cars', color: '#2980b9', onclick: _dashGroupTap('Passenger'),   // v0.9.2037 (Lars): tap → My Collection, this group
    compute: function(state) {
      var count = _ownedGroupCount(state, 'Passenger');   // v0.9.2037: the group's count, as the list under its chip
      return { value: count.toLocaleString(), sub: 'passenger cars in collection' };
    }
  },
  {
    id: 'accessories', label: 'Total Accessories', color: '#16a085', onclick: _dashGroupTap('Accessories'),   // v0.9.2037 (Lars): tap → My Collection, this group
    compute: function(state) {
      var count = _ownedGroupCount(state, 'Accessories');   // v0.9.2037: the group's count, as the list under its chip
      return { value: count.toLocaleString(), sub: 'accessories in collection' };
    }
  },
  {
    // 2026-11-14 (onesets — Lars: "I want all to show under the same Total
    // Sets"): EVERY set owned — entered as a set (a My Sets row) or as one item
    // whose catalog type is Set — counted once, and the tap opens My Sets, the
    // ONE list that shows them all (rrOwnedSetItems / rrMySetsCount /
    // rrOpenMySets, browse.js). It used to count the items alone and open them
    // under My Collection's Sets chip, while the My Sets button counted the
    // rows alone: two numbers, two lists. (Collection by Type's Sets line is
    // still the items by type — a My Sets row is a wrapper around pieces that
    // are already counted there, v0.9.1564.)
    id: 'sets', label: 'Total Sets', color: '#d35400', onclick: 'rrOpenMySets()',
    compute: function(state) {
      // v0.9.1879: owned items whose own catalog entry is a set — it used to
      // count CATALOG rows typed Set whose number the user owned (any maker).
      var count = (typeof rrMySetsCount === 'function') ? rrMySetsCount() : _ownedGroupCount(state, 'Sets');
      return { value: count.toLocaleString(), sub: 'sets in collection' };
    }
  },
  {
    id: 'photos', label: 'Items with Photos', color: '#f39c12',
    compute: function(state) {
      // 2026-12-02 (photocard, [stated] Brad 14:20 CT "yes"): an item counts only when its
      // folder really holds a picture — a folder LINK alone is not a photo (customer Tony's
      // empty folders). Folders not known yet are asked in the background, at most once a
      // day each (rrPhotoDayKnown, drive.js); the card says "checking…" meanwhile and fills in.
      var f = _dashPhotoFigures(state);
      if (f.ask.length) { _dashPhotoCheck(f.ask); f = _dashPhotoFigures(state); }
      return { html: _dashPhotoCardHtml(f) };
    }
  },
  {
    id: 'forsale', label: 'For Sale', color: '#e67e22',
    compute: function(state) {
      // Session 121: respect Preferences "What I Collect" in 'all' mode.
      var items = Object.values(_forSaleLeads(state));
      var count = items.length;
      var total = items.reduce(function(s,i) { return s + (parseFloat(i.askingPrice)||0); }, 0);
      return { value: count.toLocaleString() + (count===1?' item':' items'), sub: total > 0 ? _currencySymbol() + Math.round(total).toLocaleString() + ' total asking' : 'no asking prices set' };
    }
  },
  {
    // Atlas-specific: breakdown of the Atlas catalog by Category and Line.
    // Reads from state.masterData (Atlas era only). Fields used: itemType (Category) and notes (Line).
    id: 'atlasCatalog', label: 'Atlas Catalog', color: '#16a085',
    compute: function(state) {
      var rows = state.masterData || [];
      var byCat = {};
      var byLine = {};
      rows.forEach(function(m) {
        var c = (m.itemType || m.category || 'Unknown').trim();
        var l = (m.notes || 'Unknown').trim();
        byCat[c] = (byCat[c] || 0) + 1;
        byLine[l] = (byLine[l] || 0) + 1;
      });
      var total = rows.length;
      // If we're not actually on Atlas era, show a friendly hint
      if (typeof _currentEra !== 'undefined' && _currentEra !== 'atlas') {
        return { html: '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:4px">'
          + 'Switch to <strong>Atlas O</strong> era to see catalog breakdown.</div>' };
      }
      // Sort categories largest first
      var catEntries = Object.entries(byCat).sort(function(a,b){ return b[1]-a[1]; });
      var lineEntries = Object.entries(byLine).sort(function(a,b){ return b[1]-a[1]; });
      function _row(label, count) {
        var pct = total > 0 ? (count/total*100) : 0;
        return '<div style="display:flex;justify-content:space-between;font-size:0.7rem;margin-top:2px">'
          + '<span style="color:var(--text-mid)">' + label + '</span>'
          + '<span style="color:var(--text);font-weight:600">' + count.toLocaleString()
          + ' <span style="color:var(--text-dim);font-weight:400">(' + pct.toFixed(0) + '%)</span></span>'
          + '</div>';
      }
      var html = '<div class="stat-value">' + total.toLocaleString() + '</div>'
        + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:1px">total items</div>'
        + '<div style="font-size:0.68rem;font-weight:700;letter-spacing:0.09em;color:var(--text-dim);text-transform:uppercase;margin-top:6px">By Category</div>'
        + catEntries.map(function(e){ return _row(e[0], e[1]); }).join('')
        + '<div style="font-size:0.68rem;font-weight:700;letter-spacing:0.09em;color:var(--text-dim);text-transform:uppercase;margin-top:6px">By Line</div>'
        + lineEntries.map(function(e){ return _row(e[0], e[1]); }).join('');
      return { html: html };
    }
  },
  // ── the collector's own cards (v0.9.1211) ────────────────────────────
  // Brad: "the small card will just have the logo you select… The large card
  // we should be able to select a logo, and then have a text at the top and
  // or bottom, like the header line, be able to choose font and text color,
  // and card background color."
  //
  // The card's CONTENT lives in the library in logo-cards.js; the SLOT only
  // remembers which card it points at. That way editing a card updates every
  // spot that shows it, and the same card can sit in two places without
  // being copied — a copy would be a second answer to "what does my card
  // look like", which is how every drift bug in this app has started.
  {
    id: 'logoSmall', label: 'My logo', color: 'var(--accent3)', logoCard: true,
    compute: function(state, i) { return _logoCardBody(i); }
  },
  {
    id: 'logoLarge', label: 'My logo card', color: 'var(--accent3)', logoCard: true, wide: true,
    compute: function(state, i) { return _logoCardBody(i); }
  }
];

// What a logo-card slot shows. An unset slot is an invitation, not an error —
// the card was added from the editor before a picture was ever chosen.
function _logoCardBody(slotIdx) {
  var slots = _getSlots();
  var id = (slots[slotIdx] && slots[slotIdx].card) || '';
  var card = (typeof window.rrLogoCard === 'function') ? window.rrLogoCard(id) : null;
  if (!card) return { html: '<div class="rr-lc-empty">\uFF0B Choose a card</div>', noLabel: true };
  return {
    html: window.rrLogoCardHtml(card),
    noLabel: true,
    cardBg: (typeof window.rrLogoCardBg === 'function') ? window.rrLogoCardBg(card) : ''
  };
}

// Point a slot at a card. The slot's TYPE follows the card's own size, so
// choosing a large card never leaves it squeezed into a small spot.
window.rrDashSetSlotCard = function(slotIdx, cardId) {
  var slots = _getSlots();
  if (!slots[slotIdx]) return;
  var card = (typeof window.rrLogoCard === 'function') ? window.rrLogoCard(cardId) : null;
  slots[slotIdx].card = cardId;
  if (card) slots[slotIdx].id = (card.size === 'large') ? 'logoLarge' : 'logoSmall';
  _saveSlots(slots);
};

var MAX_CARDS = 6;   // v0.9.754 (Brad): "looks like we can fit a 6th small card" — the grid auto-fits, only this cap said no
var _DEFAULT_SLOTS = [{id:'owned'},{id:'value'},{id:'eraProgress'},{id:'activity'},null,null];

function _padSlots(arr) {   // v0.9.754: older saved layouts are length-5 — pad to MAX_CARDS (empty slots fill from Edit Dashboard)
  while (arr.length < MAX_CARDS) arr.push(null);
  return arr.slice(0, MAX_CARDS);
}
function _getSlots() {
  try {
    var saved = _prefGet('lv_dash_slots','');
    if (saved) return _padSlots(JSON.parse(saved));
  } catch(e) {}
  // Migrate from old flat array format if present
  try {
    var oldSaved = _prefGet('lv_dash_cards','');
    if (oldSaved) {
      var oldArr = JSON.parse(oldSaved);
      if (Array.isArray(oldArr)) {
        var migrated = _padSlots([]);
        oldArr.slice(0, MAX_CARDS).forEach(function(id,i) { migrated[i] = {id:id}; });
        return migrated;
      }
    }
  } catch(e) {}
  return _padSlots(_DEFAULT_SLOTS.map(function(s) { return s ? Object.assign({},s) : null; }));
}

function _saveSlots(slots) {
  _prefSet('lv_dash_slots', JSON.stringify(slots));
}

// ── Card edit popup ───────────────────────────────────────────────
// v0.9.650: per-card "what am I looking at" popups (Brad request after the
// Items-I-Own card hid his RMT item — saved-era + What-I-Collect gating).
var _CARD_HELP = {
  owned: 'Counts every item you own, broken down by catalog era/maker. Items are bucketed by the ERA AND MANUFACTURER saved on each row — a mis-saved item shows under the wrong maker. Only eras enabled under Preferences → What I Collect appear; boxes (-BOX rows) are not counted. Paper / Sets rolls up catalogs, paper, instruction sheets, science and construction sets.',
  // v0.9.1726: this text still claimed the total honours Preferences → What I
  // Collect. It has not since v0.9.1553, which removed that filter precisely
  // because it hid $34,430 of Brad's own collection from his own total. The
  // help had never caught up. Corrected, and the breakdown described.
  value: 'Adds up the Est. Worth you entered on each owned item, plus paper/instruction-sheet/science/construction values. Grouped pairs count once (the price lives on the lead item). EVERY item you own counts — Preferences → What I Collect narrows the catalog you browse, not what your collection is worth. Items without an Est. Worth add nothing. In Edit Dashboard you can break the total down by manufacturer or by era; the lines always add up to the total above them. Paper, instruction sheets, catalogs and science/construction sets land on their own maker \u2014 from the Paper tab\u2019s Manufacturer column, or from the item each one belongs to. An instruction sheet that names its item follows that item\u2019s era; an unlinked one counts as Lionel Postwar, which is what the master list holds. Anything else that cannot be resolved shows under Other rather than being left out.',
  catalog: 'How many DIFFERENT catalog numbers you own from the current era\'s master catalog, and what percent of that catalog it is. Works per-era — switch off the All view to see it. Multiple copies of the same number count once.',
  activity: 'Your want list, for-sale list, and sold counts at a glance. Respects Preferences → What I Collect.',
  eraProgress: 'Per-era ownership progress bars: unique catalog numbers you own vs the size of each era\'s catalog. Only enabled eras appear.',
  topRoads: 'Your most-collected road names — the road each item shows: the one you typed, else its catalog entry\'s.',
  collectionByType: 'Owned items grouped by their catalog item type (engines, freight, cabooses…). Items whose type is blank in the catalog land in Other.',
  engines: 'Count of owned items whose catalog type is a locomotive (steam, diesel, electric, motorized).',
  cabooses: 'Count of owned items whose catalog type is Caboose.',
  freight: 'Count of owned freight cars (boxcars, hoppers, tanks, gondolas, flatcars…).',
  passenger: 'Count of owned passenger cars.',
  accessories: 'Count of owned accessories.',
  sets: 'Every set you own, counted once: sets you entered as a set (with their pieces) and sets you entered as a single item. Tap to see them all under My Sets.',
  photos: 'How many of your owned items have at least one photo attached.',
  photoReel: 'A rotating slideshow of photos from your own collection — a new random item every few seconds. Tap the photo to open that item. Only items with photos appear; photo lookups are cached on this device so it loads fast.',
  forsale: 'Items on your For Sale list and their total asking price.',
  atlasCatalog: 'Catalog coverage for the Atlas O catalog specifically.'
};
function _showCardHelp(cardId) {
  var card = (typeof CARD_CATALOG !== 'undefined') ? CARD_CATALOG.find(function(c){ return c.id === cardId; }) : null;
  var txt = _CARD_HELP[cardId] || 'Shows a live statistic computed from your collection.';
  var d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,0.75);display:flex;align-items:center;justify-content:center;padding:1rem';
  d.innerHTML = '<div style="max-width:420px;background:var(--surface,#1a1d3a);border:1px solid var(--border,#333);border-radius:14px;padding:18px;color:var(--text-mid,#ddd);font-size:0.88rem;line-height:1.55;font-family:var(--font-body,sans-serif)">'
    + '<div style="font-size:1rem;font-weight:700;color:var(--text,#fff);margin-bottom:8px">' + ((card && card.label) || 'This card') + '</div>'
    + '<p style="margin:0 0 10px">' + txt + '</p>'
    + '<p style="margin:0 0 12px;font-size:0.78rem;color:var(--text-dim,#999)">Tip: cards only show eras/makers enabled under <strong>Preferences → What I Collect</strong>. Click anywhere on a card to swap it for a different one.</p>'
    + '<button data-close="1" style="display:block;width:100%;padding:10px;border-radius:9px;border:2px solid var(--accent,#e8401c);background:var(--bg-card);background:color-mix(in srgb, rgb(232,64,28) 12%, var(--bg-card));color:var(--text,#fff);font-weight:600;cursor:pointer">Got it</button></div>';
  d.addEventListener('click', function(e) { if (e.target.getAttribute && e.target.getAttribute('data-close')) d.remove(); });   // v1791: the button, not the backdrop
  rrDismissGuard(d);
  document.body.appendChild(d);
}
if (typeof window !== 'undefined') window._showCardHelp = _showCardHelp;


function buildDashboard() {
  // v0.9.1796: an item just added in an unticked era needs its catalog too.
  try { if (typeof _ensureOwnedErasLoaded === 'function') _ensureOwnedErasLoaded(); } catch (eOE) {}
  // v0.9.1703: same hold as renderBrowse. The dashboard is the other heavy
  // builder, it is rebuilt on the same data-load events, and it is just as
  // invisible behind a full-screen overlay.
  // NOTE for whoever changes this: photo-inbox.js WRAPS buildDashboard to
  // re-inject its nav item and flush pending photo links. The wrapper is
  // outside this guard on purpose — it is cheap, and the Photo Inbox badge
  // should keep working while a crop is open.
  if (typeof rrHoldRepaint === 'function' && rrHoldRepaint('dashboard', buildDashboard)) return;
  // v0.9.871: one Edit Dashboard entry next to the greeting
  (function() {
    var g = document.getElementById('dash-greeting');
    if (g && g.parentNode && !document.getElementById('dash-edit-btn')) {
      var b = document.createElement('button');
      b.id = 'dash-edit-btn';
      b.innerHTML = '\u270E Edit Dashboard';
      // v0.9.979 (Brad): button moved from beside the greeting to the far
      // right of the top row (margin-left:auto inside the flex row).
      b.style.cssText = 'margin-left:auto;padding:0.25rem 0.7rem;border-radius:7px;border:1.5px solid #8b8e94;background:rgba(139,142,148,0.12);color:var(--t-link);font-family:var(--font-body);font-size:0.72rem;font-weight:700;cursor:pointer;vertical-align:middle';
      b.onclick = function() { openDashEditor(); };
      var _row = g.parentNode.parentNode;
      var _acts = _row ? _row.querySelector('.dash-desktop-actions') : null;
      if (_row) _row.insertBefore(b, _acts);
      else g.parentNode.appendChild(b);
    }
  })();

  var total = state.masterData.length;

  // Cache current era's master total for era progress cards
  _cacheEraMasterTotal();

  // Count ALL owned entries including box-only rows
  var allOwned = _ownedNonBox(state);
  var owned = allOwned.length;
  var pct = total > 0 ? Math.round((owned / total) * 100) : 0;

  var totalValue = 0, condSum = 0, condCount = 0, boxedCount = 0, origCount = 0;
  // Count value across ALL owned rows (items + boxes)
  var allOwnedEntries = Object.values(state.personalData).filter(function(pd) { return pd.owned; });
  allOwnedEntries.forEach(function(pd) {
    if (pd.userEstWorth) totalValue += parseFloat(pd.userEstWorth) || 0;
  });
  // Add ephemera values
  var ephemeraCount = 0;
  Object.values(state.ephemeraData || {}).forEach(function(bucket) {
    Object.values(bucket).forEach(function(item) {
      ephemeraCount++;
      if (item.estValue) totalValue += parseFloat(item.estValue) || 0;
    });
  });
  // Add instruction sheet values
  var isCount = 0;
  Object.values(state.isData || {}).forEach(function(is) {
    isCount++;
    if (is.estValue) totalValue += parseFloat(is.estValue) || 0;
  });
  // Add science set values
  var sciCount = 0;
  Object.values(state.scienceData || {}).forEach(function(s) {
    sciCount++;
    if (s.estValue) totalValue += parseFloat(s.estValue) || 0;
  });
  // Add construction set values
  var conCount = 0;
  Object.values(state.constructionData || {}).forEach(function(s) {
    conCount++;
    if (s.estValue) totalValue += parseFloat(s.estValue) || 0;
  });

  allOwned.forEach(function(pd) {
    if (pd.condition && pd.condition !== 'N/A') { var c = parseInt(pd.condition); if (!isNaN(c)) { condSum += c; condCount++; } }
    if (pd.hasBox === 'Yes') boxedCount++;
    if (pd.allOriginal === 'Yes') origCount++;
  });

  var totalOwned = owned + ephemeraCount + isCount + sciCount + conCount;

  // ══ v0.9.1344 — the first thirty seconds ═══════════════════════════════
  // Brad asked what a beta tester sees on their first startup. The honest
  // answer was: $0, 0 items, an era bar at zero, an empty activity feed, an
  // empty Recent Additions and an empty Want List. Six containers and no
  // indication of what to do — on an app whose two best features (the
  // catalogue and the photo inbox) are both one click away and invisible
  // from that screen.
  //
  // So an empty collection gets a welcome instead of six zeroes, and the
  // normal dashboard returns the moment anything is owned.
  //
  // ⚠ THE GUARD MATTERS MORE THAN THE FEATURE. A returning collector must
  // never see "add your first item" — not even for a frame. Two conditions:
  // the master catalogue has loaded (so this is not a failed boot), and
  // buildDashboard only ever runs after buildApp, which runs after the
  // personal sheet is read. An empty count here is a real empty collection,
  // not a loading state.
  var _dashEmpty = (totalOwned === 0) && !!(state.masterData && state.masterData.length > 0);
  if (_dashEmpty) {
    var _wg = document.getElementById('stats-grid');
    if (_wg) {
      _wg.style.display = 'block';
      _wg.innerHTML =
        // v0.9.1400 — this panel had no id, so no guide could point at it, so
        // the tour's first two cards described stat cards and a Recent
        // Additions panel that a brand-new user does not have. Found by
        // running the guides against an EMPTY collection — the state every
        // beta tester opens the app in, and the one state no gate had ever
        // been run against.
        '<div id="dash-welcome-empty" style="padding:1.4rem 1.5rem;max-width:760px;background:var(--surface);border:1px solid var(--border);border-radius:14px">'
        // v0.9.1508 (Brad, testing live as a new user): these headings set NO
        // color, so they inherited the CREAM chrome text (#f8e8c0) while the
        // card sits on the LIGHT parchment surface (#fffdf6) — cream on cream.
        // var(--text) resolves per scope, so this reads correctly in both modes.
        + '<div style="font-family:var(--font-head);font-size:1.15rem;font-weight:700;margin-bottom:0.35rem;color:var(--text)">Welcome to The Rail Roster</div>'
        + '<div style="font-size:0.88rem;color:var(--text-mid);line-height:1.55;margin-bottom:1.1rem">'
        +   'Nothing in your collection yet \u2014 that is exactly where everyone starts. '
        +   'Three ways in, and you can mix them however you like.'
        + '</div>'
        + '<div style="display:flex;flex-wrap:wrap;gap:0.9rem">'
        +   '<div style="flex:1 1 300px;min-width:260px;border:1px solid var(--border);border-radius:10px;padding:0.9rem 1rem">'
        +     '<div style="font-weight:700;font-size:0.92rem;margin-bottom:0.3rem;color:var(--text)">Know the number?</div>'
        +     '<div style="font-size:0.82rem;color:var(--text-dim);line-height:1.5;margin-bottom:0.75rem">Type it in and the road name, year, variation and description fill themselves in from the catalogue. You add what only you know \u2014 condition, what you paid, whether you have the box.</div>'
        +     '<button class="btn-primary" onclick="startWizardFor(\'collection\')" style="padding:0.5rem 0.9rem;border-radius:8px;border:none;font-family:var(--font-body);font-weight:700;font-size:0.82rem;cursor:pointer">Add your first item</button>'
        +   '</div>'
        +   '<div style="flex:1 1 300px;min-width:260px;border:1px solid var(--border);border-radius:10px;padding:0.9rem 1rem">'
        +     '<div style="font-weight:700;font-size:0.92rem;margin-bottom:0.3rem;color:var(--text)">Got a shelf to get through?</div>'
        +     '<div style="font-size:0.82rem;color:var(--text-dim);line-height:1.5;margin-bottom:0.75rem">Photograph everything \u2014 boxes, side lettering, whatever is readable. The photos land in one place. When you\u2019re ready, press <b>Identify my items</b> and the numbers are read off them \u2014 then you confirm what it got right.</div>'
        +     '<button onclick="window._pinGo && window._pinGo(document.getElementById(\'nav-photo-inbox\'))" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #8b8e94;background:var(--bg-card);background:color-mix(in srgb, rgb(139,142,148) 12%, var(--bg-card));color:var(--t-link);font-family:var(--font-body);font-weight:700;font-size:0.82rem;cursor:pointer">Open the Photo Inbox</button>'
        +   '</div>'
        // v0.9.1508 (Brad): the third way in — people arriving with a list they
        // already keep. Names the Google Sheets export path explicitly, since
        // that is how most non-Excel users will get here.
        +   '<div style="flex:1 1 300px;min-width:260px;border:1px solid var(--border);border-radius:10px;padding:0.9rem 1rem">'
        // v0.9.2024 (Brad): "take the beta tag off" — no BETA badge on Import.
        +     '<div style="font-weight:700;font-size:0.92rem;margin-bottom:0.3rem;color:var(--text)">Already have a list?</div>'
        +     '<div style="font-size:0.82rem;color:var(--text-dim);line-height:1.5;margin-bottom:0.75rem">Bring in a collection you already track in a spreadsheet \u2014 an Excel file (.xlsx) keeps your row colors and every tab. Keep a Google Sheet? File \u2192 Download \u2192 Microsoft Excel first. CSV works too. We check every column with you before anything is saved.</div>'
        +     '<button onclick="if(typeof rrImportOpen===\'function\')rrImportOpen()" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #8b8e94;background:var(--bg-card);background:color-mix(in srgb, rgb(139,142,148) 12%, var(--bg-card));color:var(--t-link);font-family:var(--font-body);font-weight:700;font-size:0.82rem;cursor:pointer">Import a spreadsheet</button>'
        +   '</div>'
        + '</div>'
        + '<div style="font-size:0.78rem;color:var(--text-dim);line-height:1.5;margin-top:1.1rem;padding-top:0.9rem;border-top:1px solid var(--border)">'
        +   'Everything you enter is saved to a Google Sheet in your own Drive, under your own account. '
        +   'Your usual dashboard \u2014 totals, values, recent additions \u2014 appears here as soon as you own something.'
        + '</div>'
        + '</div>';
    }
    // A panel that says "no recent additions" under a card that says "add your
    // first item" is the same emptiness twice. Clear them while empty.
    var _ph = document.getElementById('dash-panels-host');
    if (_ph) _ph.innerHTML = '';
    var _th = document.getElementById('dash-ticker-host');
    if (_th) _th.innerHTML = '';
    // ── v0.9.1415 (Brad, found while testing as a new user) ──────────────
    // The sidebar badges are written near the END of this function. This
    // branch returns before ever reaching them, so emptying your collection
    // left the counts frozen at whatever they said a moment earlier — delete
    // two items and the badge sat on 1. The data was always correct; only the
    // number was stale, and a reload cleared it.
    //
    // Zeroing them here rather than moving the whole block: everything below
    // this point assumes there IS a collection to measure, and an empty
    // collection means every one of these counts is zero by definition. No
    // computation needed, and nothing below has to become empty-safe.
    //
    // NOTE for anyone adding a nav badge later: add it here as well, or it
    // will inherit exactly this bug.
    try {
      [['nav-owned', 0], ['nav-wishlist-count', 0],
       ['nav-forsale', 0], ['nav-parts', 0], ['nav-sold', 0]].forEach(function (pair) {
        var el = document.getElementById(pair[0]);
        if (el) el.textContent = String(pair[1]);
      });
    } catch (e) {}
    return;
  }
  var _sg0 = document.getElementById('stats-grid');
  if (_sg0) _sg0.style.display = '';

  // ── Render dashboard stat cards (slot-based) ─────────────────
  var _statsGrid = document.getElementById('stats-grid');
  // v0.9.650 (Brad): every stat card gets a small ⓘ that explains WHAT it
  // shows and HOW it counts — including the two things that surprise people:
  // (1) cards only include eras enabled under Preferences → What I Collect;
  // (2) items count by their SAVED era/manufacturer, so a mis-saved item
  // shows under the wrong bucket. (Carry this emphasis into the Help menu.)
  if (_statsGrid) {
    var slots = _getSlots();
    var activeSlots = slots.map(function(slot,i){return{slot:slot,i:i};}).filter(function(s){return s.slot!==null;});
    // v0.9.1931 (Brad): "we don't need the +add a stat card, we have the edit
    // dashboard button" — and "dont keep the one case, we always have the edit
    // dashboard". No add buttons anywhere: Edit Dashboard is the one way in.
    if (activeSlots.length === 0) {
      _statsGrid.innerHTML = '';
      _statsGrid.style.cssText = 'display:none';
    } else {
      _statsGrid.style.cssText = '';
      var html = activeSlots.map(function(s) {
        var slot = s.slot, i = s.i;
        var card = CARD_CATALOG.find(function(c){return c.id===slot.id;});
        if (!card) return '';
        // v0.9.1957 (Brad: "in the recording mode, do not show the logo cards"
        // — "recording mode should only show what a new user would be
        // seeing"): a new member has no logo cards, so a recording shows none.
        if (card.logoCard && typeof rrRecordingMode === 'function' && rrRecordingMode()) return '';
        var result = card.compute(state, i);
        var cardLabel = card.label;
        var inner;
        if (result.html) {
          inner = (result.noLabel ? '' : '<div class="stat-label">' + cardLabel + '</div>') + result.html;
        } else {
          inner = '<div class="stat-label">' + cardLabel + '</div>'
            + '<div class="stat-value">' + result.value + '</div>'
            + '<div class="stat-sub">' + result.sub + '</div>';
        }
        // v0.9.890: cards may declare their own onclick (Photo Inbox card
        // opens the inbox). Catalog keeps its picker; others stay inert.
        var _cardClick = (card.id === 'catalog') ? ' onclick="_catCovConfig(' + i + ')" title="Pick maker &amp; era"'
          : (card.logoCard ? ' onclick="window._rrlcOpen(' + i + ')" title="Choose or edit this card"'
          : (card.onclick ? ' onclick="window._fromDash=true;' + card.onclick + '" title="Open ' + card.label + '"' : ''));
        var _bg = result.cardBg ? ';background:' + result.cardBg : '';
        return '<div class="stat-card' + (card.wide ? ' rr-lc-wide' : '') + '" id="dash-card-' + i + '" style="--card-accent:' + card.color + _bg + ((card.id === 'catalog' || card.logoCard || card.onclick) ? ';cursor:pointer' : '') + ';position:relative"' + _cardClick + '>'
          + inner
          + '</div>';
      }).join('');
      _statsGrid.innerHTML = html;
    }
  }

  var soldCount = Object.values(state.soldData).filter(function (x) { return !(x && x._returnBusy); }).length;   // v0.9.1947: a sale being taken back is not counted
  var wantCount = total - owned - soldCount;
  // (v0.9.1711: #nav-total is born nowhere; the sidebar shows #nav-owned only.)
  // Session 115: nav-owned counts ALL owned items across every collection
  // type — Lionel items, owned sets, catalogs, paper, instruction sheets,
  // science/construction sets, mockups, and user-defined ephemera. Matches
  // the new unified My Collection page ("All" tab total).
  var _allOwnedCount = owned;
  // v0.9.1564 (Brad, verbatim: "having 3 items that makes a set doesn't
  // count as 4, its 3 items") — a My Sets record is a WRAPPER around pieces
  // that are already counted; adding it made the sidebar disagree with the
  // Items I Own card by one per boxed set. Wrappers never count.
  if (state.isData)           _allOwnedCount += _standaloneISCount(state);
  if (state.scienceData)      _allOwnedCount += Object.keys(state.scienceData).length;
  if (state.constructionData) _allOwnedCount += Object.keys(state.constructionData).length;
  if (state.ephemeraData) {
    Object.values(state.ephemeraData).forEach(function(bucket) {
      _allOwnedCount += Object.keys(bucket || {}).length;
    });
  }
  var _no = document.getElementById('nav-owned'); if (_no) _no.textContent = _allOwnedCount.toLocaleString();
  var wantListCount = Object.keys(state.wantData).length;
  // Single source of truth for the Want/Upgrade nav badge: combined want+upgrade count.
  // (Previously a second update overwrote with upgrade-only and set '—' when 0 — bug
  // from before the Want/Upgrade combine.)
  var _nw = document.getElementById('nav-wishlist-count');
  if (_nw) {
    var _wishTotal = (typeof wishlistFoldedCount === 'function') ? wishlistFoldedCount() : (wantListCount + Object.keys(state.upgradeData||{}).length);   // v0.9.722
    _nw.textContent = _wishTotal > 0 ? _wishTotal.toLocaleString() : '—';
  }
  if (document.getElementById('nav-sold')) document.getElementById('nav-sold').textContent = soldCount;
  var fsCount = Object.values(state.forSaleData).filter(function(fs){ return !(fs && fs._saleBusy) && !(typeof window !== 'undefined' && typeof window._fsIsGroupedCompanion === 'function' && window._fsIsGroupedCompanion(fs)); }).length;   // v0.9.1947: + a listing being sold
  if (document.getElementById('nav-forsale')) document.getElementById('nav-forsale').textContent = fsCount;



  // ── Dynamic large panels ──────────────────────────────────
  // v0.9.752 (Brad): 1-3 cards, flex widths, ✎ change button (the popup
  // existed since Session ~121 but NOTHING called it — dead feature revived).
  (function() {
    var panels = _getPanels();
    var host = document.getElementById('dash-panels-host');
    if (host) {
      host.innerHTML = panels.map(function(p, i) {
        return '<div class="panel" style="flex:1 1 0;min-width:0">'   // v0.9.753: always one row on desktop — cards shrink, never wrap
          + '<div class="section-title" id="dash-panel-header-' + i + '" style="display:flex;align-items:center;justify-content:space-between"></div>'
          + '<div id="dash-panel-body-' + i + '"><div class="loading"><div class="spinner"></div></div></div>'
          + '</div>';
      }).join('');
    }
    panels.forEach(function(_, i) {
      var panelDef = PANEL_CATALOG.find(function(p) { return p.id === (panels[i] ? panels[i].id : (i === 0 ? 'recent' : 'wants')); })
                  || PANEL_CATALOG[i] || PANEL_CATALOG[0];

      // Update header: title (clickable if panel has navFn) + ✎ change button
      var headerEl = document.getElementById('dash-panel-header-' + i);
      if (headerEl) {
        // v0.9.891 (Brad): panels may declare count(state) — a total shown
        // after the label ("Collection Showcase · 106 items").
        var _pCnt = '';
        try {
          if (panelDef.count) {
            var _pc = panelDef.count(state);
            if (_pc) _pCnt = ' <span style="font-size:0.72rem;font-weight:400;letter-spacing:0;text-transform:none;color:var(--text-dim)">· ' + _pc + '</span>';
          }
        } catch (ePc) {}
        var titleHtml = panelDef.navFn
          // v0.9.842 (Brad): no emblems on card headers — labels only. The
          // icon fields stay in PANEL_CATALOG (used nowhere else visible)
          // in case we ever want them back.
          ? '<span>' + panelDef.label + _pCnt + ' <span style="font-size:0.65rem;opacity:0.5">›</span></span>'
          : '<span>' + panelDef.label + _pCnt + '</span>';
        headerEl.innerHTML = titleHtml
          ;   // v0.9.872 (Brad): no per-panel edit pencil — Edit Dashboard button is the one entry
        // v0.9.1182 (Brad: "all the cards, the top white area and the titles
        // are not clickable"). The click lived on the title SPAN, and the title
        // is right-aligned — so the whole left half of the header strip looked
        // like part of a clickable card and did nothing. The strip is one flex
        // div spanning the card, so the honest target is the STRIP: everywhere
        // in the top band now goes where the title goes.
        //
        // Deliberately NOT the whole card body: every row inside already has
        // its own click, and a card-level handler underneath them would fire
        // both at once. Headers are rebuilt on every buildDashboard (the host's
        // innerHTML is replaced), so a stale handler cannot survive a re-render.
        if (panelDef.navFn) {
          headerEl.setAttribute('onclick', 'window._fromDash=true;' + panelDef.navFn);
          headerEl.setAttribute('title', 'Go to ' + panelDef.label);
          headerEl.style.cursor = 'pointer';
        } else {
          headerEl.removeAttribute('onclick');
          headerEl.removeAttribute('title');
          headerEl.style.cursor = '';
        }
      }

      // Render panel body
      var bodyEl = document.getElementById('dash-panel-body-' + i);
      if (bodyEl) {
        try {
          bodyEl.innerHTML = panelDef.render(state);
        } catch(e) {
          bodyEl.innerHTML = '<div class="empty-state"><p>Could not load panel</p></div>';
        }
      }
    });
    try { _dashFlushThumbs(); } catch (eT) {}   // v0.9.1046
    try { _dashReshowPhotos(); } catch (eR) {}   // v0.9.1834 (N3): the pictures that were on screen are back BEFORE the browser paints
    try { if (typeof window._dashFitPanelsNow === 'function') window._dashFitPanelsNow(); } catch (eF) {}   // v0.9.1808 / v1809: measure NOW so the photo cards can size to it
  })();

  // ── Photo ticker strip (v0.9.1017, Brad) ──────────────────────
  // Optional (Edit Dashboard checkbox), DESKTOP ONLY. A screen-wide,
  // one-thumbnail-tall strip above the large cards; thumbnails drift
  // left-to-right (tickerdir, 2026-12-20: the ⇄ button beside the speed arrows
  // reverses it, per account), hover pauses, click opens the item's detail page.
  // Off = this host stays empty and the dashboard looks exactly as before.
  (function() {
    var th = document.getElementById('dash-ticker-host');
    if (!th) return;
    var on = false;
    try { on = _prefGet('lv_dash_ticker', '') === '1'; } catch (e) {}
    var desktop = !window.IS_MOBILE_UA && (window.innerWidth || 0) >= 1000;
    if (!on || !desktop || window._offlineMode || navigator.onLine === false) {
      th.style.display = 'none'; th.innerHTML = ''; return;
    }
    th.style.display = '';
    // v0.9.1834 (N3): a strip that is already running is LEFT ALONE. Every
    // rebuild used to reset it to "Loading photos…" and start the parade
    // over — and the dashboard is rebuilt on every data event. The queue and
    // cursor are global, so the parade simply carries on.
    var _running = document.getElementById('rr-ticker-track');
    if (_running && _running.querySelector('[data-tk]')) return;
    // a fresh strip means a fresh track element, so the base duration is
    // measured again from whatever this build's first batch turns out to be
    window._tickerBaseSet = false;
    // v0.9.1720: the scroller keeps the hover-pause class; the speed arrows sit
    // OUTSIDE it, under the pictures, because the scroller clips its overflow
    // and anything inside it would be cut off.
    var _sBtn = 'width:26px;height:22px;border-radius:6px;border:1px solid var(--border);background:var(--surface2,var(--surface));color:var(--text-dim);font-family:var(--font-body);font-size:0.7rem;line-height:1;cursor:pointer;padding:0';
    // v0.9.1931 (Brad: "why is there a scroll bar again … get rid of the scoll
    // on my large screen"): the speed arrows moved from UNDER the pictures to
    // their RIGHT — the same three controls stacked ▲ / speed / ▼ — which gives
    // the row of controls' height back to the big cards below.
    var _dirW = (window.RR_TICKER_DIR || {})[_tickerDir()] || {};   // tickerdir: the button's words (config)
    th.innerHTML = '<div class="panel" style="padding:0.55rem 0.5rem 0.55rem 0;margin-bottom:1.25rem;display:flex;align-items:center;gap:0.5rem">'
      + '<div class="rr-ticker-wrap" style="overflow:hidden;flex:1 1 auto;min-width:0">'
      +   '<div id="rr-ticker-track" class="rr-ticker-track"><div style="padding:0.5rem 1rem;color:var(--text-dim);font-size:0.78rem">Loading photos…</div></div>'
      + '</div>'
      + '<div id="rr-ticker-speedbox" style="flex:0 0 auto;display:flex;flex-direction:column;align-items:center;gap:0.25rem">'
      +   '<button id="rr-ticker-faster" onclick="_tickerSpeedStep(1)" title="Faster" aria-label="Scroll the photos faster" style="' + _sBtn + '">▲</button>'
      +   '<span id="rr-ticker-speed" style="min-width:2.6rem;text-align:center;font-size:0.68rem;color:var(--text-dim);font-family:var(--font-mono,monospace)"></span>'
      +   '<button id="rr-ticker-slower" onclick="_tickerSpeedStep(-1)" title="Slower" aria-label="Scroll the photos slower" style="' + _sBtn + '">▼</button>'
      + '</div>'
      // 2026-12-20 (tickerdir): the direction button, its own column beside the
      // speed arrows (a fourth control in that column would make the strip taller).
      // Its arrow and words come from RR_TICKER_DIR via _tickerApplyDir.
      + '<div id="rr-ticker-dirbox" style="flex:0 0 auto;display:flex;align-items:center">'
      +   '<button id="rr-ticker-dir" onclick="_tickerDirToggle()" title="' + rrEsc(_dirW.title || '') + '" aria-label="' + rrEsc(_dirW.aria || '') + '" style="' + _sBtn + '">' + rrEsc(_dirW.icon || '') + '</button>'
      + '</div>'
      + '</div>';
    _tickerApplyDir(false);
    if (typeof window._tickerFill === 'function') setTimeout(window._tickerFill, 0);
  })();
}

// ── the ticker's photo QUEUE (v0.9.1720) ───────────────────────────────────
// Brad: "the pictures scrolling from right to left are the same 18 or so
// pictures. its should be going throught the complete collection."
//
// He was right, and the cause was plain: _tickerFill asked for 18 thumbnails
// ONCE when the dashboard built, drew them twice so the CSS loop joins up, and
// never asked again — so those same 18 circled for as long as the page was
// open. The fix is a queue: every photo in the collection, shuffled once, with
// a cursor that carries ACROSS refills. Each completed pass takes the next 18
// and the strip works through the whole collection before any picture repeats.
// Reshuffled at the end of each full cycle so the order is not the same twice.
//
// Still only 18 pictures in the DOM at a time — the queue holds items, not
// images, so a big collection costs nothing until its turn comes round.
window._tickerQueue = null;
window._tickerAt = 0;

async function _tickerBatch(n, resolveCap) {
  if (!Array.isArray(window._tickerQueue) || !window._tickerQueue.length) {
    var pds = _photoPds().slice();
    for (var i = pds.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = pds[i]; pds[i] = pds[j]; pds[j] = t; }
    window._tickerQueue = pds;
    window._tickerAt = 0;
  }
  var q = window._tickerQueue, out = [], resolves = 0, scanned = 0;
  // scanned is the guard: a collection where every remaining photo needs a
  // Drive resolve (and the cap is spent) must not spin here forever.
  while (out.length < n && scanned < q.length) {
    if (window._tickerAt >= q.length) {
      window._tickerAt = 0;
      // a full cycle finished — reshuffle so the next pass is not a rerun
      for (var a = q.length - 1; a > 0; a--) { var b = Math.floor(Math.random() * (a + 1)); var s = q[a]; q[a] = q[b]; q[b] = s; }
    }
    var pd = q[window._tickerAt++];
    scanned++;
    if (!pd) continue;
    var known = _thumbFids()[String(pd.inventoryId || pd.itemNum)];
    if (!known) { if (resolves >= resolveCap) continue; resolves++; }
    var fid = await _thumbFor(pd);
    if (fid) out.push({ pd: pd, fid: fid });
  }
  return out;
}

// ── the speed arrows (v0.9.1720) ───────────────────────────────────────────
// Brad: "would be nice to have below the scrolling pictures a speed up down
// arrows". Multipliers, not raw seconds: the base duration already scales with
// how many photos are on screen, so a multiplier means the same arrow press
// feels the same whatever is in the strip. Remembered per device, like the
// strip's own on/off switch.
var RR_TICKER_SPEEDS = [0.5, 0.75, 1, 1.5, 2, 3];
var RR_TICKER_SPEED_KEY = 'lv_dash_ticker_speed';
window._tickerBaseDur = 90;

function _tickerSpeedIdx() {
  var i = 2;
  try { i = parseInt(_prefGet(RR_TICKER_SPEED_KEY, '2'), 10); } catch (e) {}
  if (!(i >= 0 && i < RR_TICKER_SPEEDS.length)) i = 2;
  return i;
}

function _tickerApplySpeed(keepPosition) {
  var track = document.getElementById('rr-ticker-track');
  if (!track) return;
  var idx = _tickerSpeedIdx(), mult = RR_TICKER_SPEEDS[idx];
  var oldDur = parseFloat(track.style.getPropertyValue('--rr-ticker-dur')) || window._tickerBaseDur;
  var newDur = Math.max(6, window._tickerBaseDur / mult);
  // Changing the duration restarts a CSS animation, which would snap the strip
  // back to the start. A negative animation-delay of the same fraction resumes
  // it exactly where it was, so a speed change looks like a speed change.
  if (keepPosition && window._tickerStartedAt) {
    var frac = (((Date.now() - window._tickerStartedAt) / 1000) % oldDur) / oldDur;
    track.style.animationDelay = '-' + (frac * newDur).toFixed(2) + 's';
    window._tickerStartedAt = Date.now() - frac * newDur * 1000;
  }
  // Only write when it actually changes: re-setting an animation property on a
  // running animation restarts it, and a refill must not make the strip jump.
  if (Math.abs(newDur - oldDur) > 0.01 || !track.style.getPropertyValue('--rr-ticker-dur')) {
    track.style.setProperty('--rr-ticker-dur', newDur + 's');
  }
  var lbl = document.getElementById('rr-ticker-speed');
  if (lbl) lbl.textContent = (mult === 1 ? '1' : String(mult)) + '×';
  var slower = document.getElementById('rr-ticker-slower'), faster = document.getElementById('rr-ticker-faster');
  if (slower) slower.disabled = (idx === 0);
  if (faster) faster.disabled = (idx === RR_TICKER_SPEEDS.length - 1);
  [slower, faster].forEach(function (b) { if (b) b.style.opacity = b.disabled ? '0.35' : '1'; });
}
window._tickerApplySpeed = _tickerApplySpeed;

window._tickerSpeedStep = function (dir) {
  var i = _tickerSpeedIdx() + (dir > 0 ? 1 : -1);
  if (i < 0 || i >= RR_TICKER_SPEEDS.length) return;
  try { _prefSet(RR_TICKER_SPEED_KEY, String(i)); } catch (e) {}
  _tickerApplySpeed(true);
};

// ── the direction button (2026-12-20, tickerdir) ───────────────────────────
// Customer Paul Harris: with the right-side view as the main picture, a steam
// engine "was running backwards in the scrolling … it would make more sense to
// scroll from left to right". [stated] Brad 22:07 CT "Direction button".
// THE reader of the direction: the account setting, else RR_TICKER_DIR.start.
// Left to right is the same CSS loop played in reverse (class rr-ticker-ltr),
// so the join, the refill at each iteration and the speed arrows all work
// unchanged in both directions.
function _tickerDir() {
  var D = window.RR_TICKER_DIR || { key: 'lv_dash_ticker_dir', start: 'ltr' };
  var v = '';
  try { v = _prefGet(D.key, '') || ''; } catch (e) {}
  return (v === 'ltr' || v === 'rtl') ? v : (D.start === 'rtl' ? 'rtl' : 'ltr');
}
window._tickerDir = _tickerDir;

// Puts the direction on the track and the button. keepPosition: the strip
// stays exactly where it is on screen — read from where it really is (so a
// hover pause does not throw it off), then the clock is set to the matching
// point of the new direction.
function _tickerApplyDir(keepPosition) {
  var D = window.RR_TICKER_DIR || {};
  var dir = _tickerDir();
  var track = document.getElementById('rr-ticker-track');
  if (track) {
    var isLtr = track.classList.contains('rr-ticker-ltr');
    if (isLtr !== (dir === 'ltr')) {
      var pos = null;   // 0 = start of the normal loop, 1 = its end (-50%)
      if (keepPosition) {
        try {
          var m = new DOMMatrixReadOnly(getComputedStyle(track).transform);
          var half = track.scrollWidth / 2;
          if (half > 0) pos = Math.min(1, Math.max(0, -m.m41 / half));
        } catch (e) { pos = null; }
      }
      track.classList.toggle('rr-ticker-ltr', dir === 'ltr');
      if (pos != null) {
        var dur = parseFloat(track.style.getPropertyValue('--rr-ticker-dur')) || window._tickerBaseDur;
        var frac = (dir === 'ltr') ? (1 - pos) : pos;   // reversed: time fraction f shows position 1 − f
        // The running animation's own clock is moved (Web Animations): a new
        // animation-delay alone is added to the time already run, so it jumps.
        var an = null;
        try { an = (track.getAnimations ? track.getAnimations() : [])[0] || null; } catch (e) { an = null; }
        if (an && an.effect && an.effect.getTiming) {
          var delayMs = Number(an.effect.getTiming().delay) || 0;   // active time = currentTime − delay
          an.currentTime = frac * dur * 1000 + delayMs;
        } else {
          track.style.animationDelay = '-' + (frac * dur).toFixed(2) + 's';
        }
        window._tickerStartedAt = Date.now() - frac * dur * 1000;
      }
    }
  }
  var b = document.getElementById('rr-ticker-dir'), w = D[dir] || {};
  if (b) {
    b.textContent = w.icon || '';
    b.title = w.title || '';
    b.setAttribute('aria-label', w.aria || w.title || '');
  }
}
window._tickerApplyDir = _tickerApplyDir;

window._tickerDirToggle = function () {
  var D = window.RR_TICKER_DIR || { key: 'lv_dash_ticker_dir' };
  try { _prefSet(D.key, _tickerDir() === 'ltr' ? 'rtl' : 'ltr'); } catch (e) {}
  _tickerApplyDir(true);
};

// Fill the ticker with the next stretch of collection photos. The set is
// doubled so the CSS loop is seamless; the base speed scales with how many
// photos are on screen (~5s per photo — a slow drift, not a stock ticker).
window._tickerFill = async function () {
  var track = document.getElementById('rr-ticker-track');
  if (!track) return;
  var picks = await _tickerBatch(18, 8);
  track = document.getElementById('rr-ticker-track');
  if (!track) return;
  if (picks.length < 4) {
    track.innerHTML = '<div style="padding:0.5rem 1rem;color:var(--text-dim);font-size:0.78rem">Add more item photos and they’ll parade here</div>';
    return;
  }
  var cellHtml = function (t, i, copy) {
    return '<div data-tk="' + copy + '-' + i + '" style="width:110px;height:86px;flex-shrink:0;border-radius:8px;overflow:hidden;position:relative;cursor:pointer;background:var(--surface2,#26262e)">'
      + '<img class="rr-fit" style="width:100%;height:100%;opacity:0;transition:opacity 0.4s" alt="">'
      + '<div style="position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,0.55);color:#fff;font-size:0.6rem;padding:0.08rem 0.3rem;font-family:var(--font-mono,monospace);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + String(t.pd.itemNum).replace(/</g, '&lt;') + '</div></div>';
  };
  track.innerHTML = picks.map(function (t, i) { return cellHtml(t, i, 'a'); }).join('')
                  + picks.map(function (t, i) { return cellHtml(t, i, 'b'); }).join('');
  // The base duration is set ONCE per strip, not per refill. A later batch can
  // come back a picture or two short (a Drive resolve that did not land inside
  // the cap), and letting that change the duration would rewrite a running CSS
  // animation — which restarts it, and the strip visibly jumps at the join.
  if (!window._tickerBaseSet) {
    window._tickerBaseDur = Math.max(40, picks.length * 5);
    window._tickerBaseSet = true;
  }
  window._tickerStartedAt = Date.now();
  _tickerApplySpeed(false);
  _tickerApplyDir(false);   // tickerdir: a fresh fill carries the account's direction
  // v0.9.1720: refill at the JOIN. One iteration is a complete pass of the
  // doubled set, so swapping the pictures at that instant is invisible — the
  // parade simply keeps producing trains it has not shown yet. Bound once;
  // re-running _tickerFill replaces the track's children, not the track.
  if (!track._rrCycleBound) {
    track._rrCycleBound = true;
    track.addEventListener('animationiteration', function () {
      if (window._tickerFilling) return;
      window._tickerFilling = true;
      Promise.resolve(window._tickerFill()).catch(function () {})
        .then(function () { window._tickerFilling = false; });
    });
  }
  ['a', 'b'].forEach(function (copy) {
    picks.forEach(function (t, i) {
      var cell = track.querySelector('[data-tk="' + copy + '-' + i + '"]');
      if (!cell) return;
      var img = cell.querySelector('img');
      img.onload = function () { img.style.opacity = 1; };
      // v0.9.1834: a picture the app already knows shows at once — no fade
      if (loadDriveThumb(t.fid, img, cell)) _dashShowNow(img);
      cell.onclick = function () { window._detailReturn = 'dashboard'; _openOwnedByInvId(t.pd.inventoryId); };
    });
  });
};

// v0.9.1834 (N3): the fade-in is for a picture that has to be FETCHED. One
// the browser already holds (loadDriveThumb returned true) is shown in the
// same paint as the box it sits in — the transition is switched off first,
// or setting opacity would still animate it from blank.
function _dashShowNow(img) {
  try { img.style.transition = 'none'; img.style.opacity = 1; } catch (e) {}
}
if (typeof window !== 'undefined') window._dashShowNow = _dashShowNow;


// Open a collection item's detail by its INVENTORY ID (unique per copy) —
// resolves the exact owned copy, then finds its catalog row by item+variation.
function _openOwnedByInvId(invId) {
  if (!invId) { if (typeof goToMyCollection === 'function') goToMyCollection(); return; }
  var pd = (state.personalData || {})[invId]
    || Object.values(state.personalData || {}).find(function(p){ return p && String(p.inventoryId) === String(invId); });
  if (!pd) { if (typeof goToMyCollection === 'function') goToMyCollection(); return; }
  // v0.9.718 (Brad's 4C Nabisco card became a 1982 C&NW F3): MANUAL entries
  // are never catalog-matched by number — numeric collisions with real
  // catalog items must not hijack their identity.
  var _isManualPd = String(pd.era || '') === 'Manual';
  var idx = -1;
  if (!_isManualPd) {
    // v0.9.648: era/manufacturer-aware resolution (Lionel 8359 vs Atlas 8359).
    var _mm = (typeof findMaster === 'function') ? findMaster(pd.itemNum, pd.variation, pd) : null;
    idx = _mm ? _masterIdxOf(_mm) : -1;
    if (idx < 0) idx = state.masterData.findIndex(function(m){ return m.itemNum === pd.itemNum && (m.variation || '') === (pd.variation || ''); });
    if (idx < 0) idx = state.masterData.findIndex(function(m){ return m.itemNum === pd.itemNum; });
  }
  if (idx >= 0) { showItemDetailPage(idx, pd.inventoryId); return; }
  // personal-only (no catalog row) — negative index via _poKeys, like the collection list
  var key = Object.keys(state.personalData || {}).find(function(k){ return state.personalData[k] === pd; });
  if (key) {
    if (!window._poKeys) window._poKeys = [];
    var poIdx = window._poKeys.indexOf(key);
    if (poIdx < 0) poIdx = window._poKeys.push(key) - 1;
    showItemDetailPage(-(poIdx + 1000), pd.inventoryId);
  } else if (typeof goToMyCollection === 'function') { goToMyCollection(); }
}
if (typeof window !== 'undefined') window._openOwnedByInvId = _openOwnedByInvId;

// ── Dashboard Panel System ─────────────────────────────────────────────────
// v0.9.1809: the most rows a list card draws. The cards are one height now
// (v1808) and _dashFitPanels hides whatever does not fit whole, so this is only
// a ceiling for a very tall window — ONE number for every list card.
var DASH_LIST_MAX = 15;
var PANEL_CATALOG = [
  {
    id: 'showcase',
    label: 'Collection Showcase',
    icon: '\uD83D\uDDBC',
    navFn: "goToMyCollection();",
    // v0.9.891 (Brad): total in the header \u2014 same grand count as Items I Own.
    count: function(state) {
      try {
        var n = _ownedNonBox(state).length;
        Object.values(state.ephemeraData || {}).forEach(function(b) { n += Object.keys(b).length; });
        n += _standaloneISCount(state);
        n += Object.keys(state.scienceData || {}).length;
        n += Object.keys(state.constructionData || {}).length;
        return n.toLocaleString() + ' items';
      } catch (e) { return ''; }
    },
    render: function(state) {
      if (window._offlineMode || navigator.onLine === false) {
        return '<div style="min-height:120px;display:flex;align-items:center;justify-content:center;color:var(--text-dim);font-size:0.78rem;text-align:center">\ud83d\udce1 Photos will show when you\u2019re back online</div>';
      }
      setTimeout(function() { if (typeof window._showcaseFill === 'function') window._showcaseFill(); }, 0);
      // v0.9.1017 (Brad): \u2039 \u23f8 \u203a controls \u2014 the showcase now auto-shuffles to a
      // fresh set every 20s; \u2039 replays earlier sets, pause is remembered.
      var _scBtn = 'width:26px;height:26px;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--text-mid);font-size:0.82rem;cursor:pointer;line-height:1;padding:0';
      return '<div style="display:flex;justify-content:flex-end;gap:0.3rem;margin:-0.3rem 0 0.4rem">'
        +   '<button id="sc-prev" class="rr-tap" title="Previous photos" onclick="window._showcasePrev&&_showcasePrev()" style="' + _scBtn + '">\u2039</button>'
        +   '<button id="sc-pause" class="rr-tap" title="Pause / resume the shuffle" onclick="window._showcasePauseToggle&&_showcasePauseToggle()" style="' + _scBtn + '">\u23f8</button>'
        +   '<button id="sc-next" class="rr-tap" title="Next photos" onclick="window._showcaseNext&&_showcaseNext(true)" style="' + _scBtn + '">\u203a</button>'
        + '</div>'
        + '<div id="showcase-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:0.5rem;min-height:120px"><div class="empty-state"><p>Loading photos\u2026</p></div></div>';
    }
  },
  {
    id: 'recent',
    label: 'Recent Additions',
    icon: '🕐',
    navFn: "goToMyCollection();",   // v0.9.752 (Brad): arrow went to Master Catalog — these are HIS items
    render: function(state) {
      // Session 121: filter trains by Preferences "What I Collect" in 'all' mode.
      // Ephemera/IS/Science/Construction are cross-era by nature, so they're not filtered.
      var trains = Object.values(state.personalData).filter(function(pd) { return pd.owned; })
        .filter(function(pd) { return !(typeof _isCollectionCompanion === 'function' && _isCollectionCompanion(pd)); })
        .map(function(pd) { return Object.assign({}, pd, { _src: 'train' }); });
      var ephMap = { catalogs:'📒', paper:'📄', mockups:'🔩', other:'📦' };
      var ephs = [];
      Object.entries(state.ephemeraData || {}).forEach(function(entry) {
        var tabId = entry[0], bucket = entry[1];
        Object.values(bucket).forEach(function(it) {
          ephs.push(Object.assign({}, it, { _src:'eph', tabId:tabId, _ephEmoji: ephMap[tabId]||'⭐' }));
        });
      });
      // Instruction Sheets
      Object.values(state.isData || {}).forEach(function(is) {
        ephs.push(Object.assign({}, is, { _src:'eph', tabId:'is', _ephEmoji:'📋', title: 'IS ' + (is.sheetNum||''), estValue: is.estValue||'' }));
      });
      // Science Sets
      Object.values(state.scienceData || {}).forEach(function(s) {
        ephs.push(Object.assign({}, s, { _src:'eph', tabId:'science', _ephEmoji:'🔬', title: s.itemNum + ' ' + (s.description||''), estValue: s.estValue||'' }));
      });
      // Construction Sets
      Object.values(state.constructionData || {}).forEach(function(s) {
        ephs.push(Object.assign({}, s, { _src:'eph', tabId:'construction', _ephEmoji:'🔧', title: s.itemNum + ' ' + (s.description||''), estValue: s.estValue||'' }));
      });
      return trains.concat(ephs)
        .sort(function(a, b) {
          // Session 115 sort:
          //   1) _savedAt (set by save handlers on new additions this
          //      session) — covers cross-type recency since row numbers
          //      aren't comparable across tabs (catalog at Catalogs!A5
          //      isn't "older" than a train at My Collection!A800).
          //   2) User-entered purchase / acquisition date
          //   3) Row number as last-resort tiebreaker within a tab
          var sA = a._savedAt || 0, sB = b._savedAt || 0;
          if (sA !== sB) return sB - sA;
          // v0.9.1372 — this compared dates as TEXT, which happens to work
          // while every value is a five-digit serial and stops working the
          // moment one is an ISO string ("2026-08-06" sorts below "46240").
          // _dateForSort normalises serial, ISO and US forms to one number.
          // ── v0.9.1391 (Brad: "shows in the my collection, but not the
          // recent additions") ──────────────────────────────────────────────
          // This compared PURCHASE date only. dateAdded — the field the save
          // handlers actually stamp, and the one the list column is named
          // after — was never consulted. Anything with a purchase date sorted
          // above anything without, and paper items have no purchase date, so
          // his 1872 Boiler Blueprint (saved today, dateAdded sitting in the
          // sheet) could not reach this card at all. Measured in his browser:
          // ranked by dateAdded it is #1 of 188 items.
          //
          // rrAddedTs is the one precedence — dateAdded, then datePurchased,
          // then dateAcquired — shared with the owned list's sort key and
          // every date cell, so they cannot drift apart again.
          var ta = (typeof rrAddedTs === 'function') ? rrAddedTs(a) : 0;
          var tb = (typeof rrAddedTs === 'function') ? rrAddedTs(b) : 0;
          if (ta !== tb) return tb - ta;
          var rA = a.row || 0, rB = b.row || 0;
          return rB - rA;
        })
        .slice(0, DASH_LIST_MAX)
        .map(function(pd) {
          if (pd._src === 'eph') {
            var val = pd.estValue ? _currencySymbol() + parseFloat(pd.estValue).toLocaleString() : '';
            return _panelRow(
              pd._ephEmoji, pd.title || '—', '', val,
              'goToMyCollection()', null
            );
          }
          var master = (String(pd.era || '') === 'Manual') ? null : rrOwnShown(findMaster(pd.itemNum, pd.variation, pd), pd);   // v0.9.648 + v0.9.718 manual guard
          // v0.9.645 (Brad): show the DESCRIPTION, not just road/type — a row
          // reading "6-22993 · Accessory" told him nothing.
          var name = master
            ? ([master.roadName, master.description].filter(Boolean).join(' — ') || master.itemType || pd.itemNum)
            : ((String(pd.era||'') === 'Manual') ? (pd.description || pd.itemNum) : (pd.masterDescription || pd.description || pd.itemNum));   // v0.9.724: manual rows = their own words only
          var price = pd.priceItem ? _currencySymbol() + parseFloat(pd.priceItem).toLocaleString() : '';
          // v0.9.1372 (Brad's screenshot: every Recent Additions row reading
          // "46240") — that is a Google Sheets DATE SERIAL, not an id. 46240
          // is 2026-08-06. UNFORMATTED_VALUE returns real dates as serials and
          // _formatDate has converted them since the H8 audit; this row simply
          // never called it, while the Parts card below always has. Same miss
          // that produced "sheet v60 (46230)" in v0.9.1339.
          // v0.9.1391 — show the date this card SORTED by, or the row reads
          // as out of order. Same helper, same precedence.
          var _dsp = (typeof rrBestDate === 'function') ? rrBestDate(pd) : (pd.datePurchased || '');
          var date = (typeof _formatDate === 'function') ? _formatDate(_dsp) : _dsp;
          var meta = [date, price].filter(Boolean).join(' · ');
          var idx = master ? _masterIdxOf(master) : -1;
          var _co = (typeof _ownedCompanions === 'function') ? _ownedCompanions(pd) : [];
          var groupBadge = _co.length ? ' <span style="font-size:0.72rem;color:var(--accent3);font-weight:600" title="Grouped with ' + _co.join(', ') + '">🔗 ' + _co.join(' ') + '</span>' : (pd.groupId ? ' <span style="font-size:0.55rem;color:var(--accent3);vertical-align:super" title="Grouped">🔗</span>' : '');
          return _panelRow('', pd.itemNum + (pd.variation ? ' <span style="font-size:0.7rem;color:var(--text-dim)">' + pd.variation + '</span>' : '') + groupBadge, rrEsc(name), meta,
            (pd.inventoryId ? ("_openOwnedByInvId('" + pd.inventoryId + "')") : (idx >= 0 ? ("showItemDetailPage(" + idx + ", '" + rrJsArg(typeof rrCopyInvFor === 'function' ? rrCopyInvFor(pd.itemNum, pd.variation) : '') + "')") : 'goToMyCollection()')), pd
          );
        }).join('') || '<div class="empty-state"><p>No items yet</p></div>';
    }
  },
  {
    // v0.9.844 (Brad): Parts Wanted card — pick it via the ✎ on any card.
    id: 'parts',
    label: 'Parts Wanted',
    icon: '🔧',
    navFn: "showPage('parts', null); if (typeof buildPartsPage === 'function') buildPartsPage();",
    render: function(state) {
      // v0.9.2038 (C26): only parts still needed — an installed part is history
      var rows = (typeof _partsOpenList === 'function') ? _partsOpenList() : Object.values(state.partsData || {});
      var go = "showPage('parts', null); if (typeof buildPartsPage === 'function') buildPartsPage();";
      return rows.slice(0, DASH_LIST_MAX).map(function(pt) {
        var forTxt = pt.forItem ? 'For #' + pt.forItem : (pt.partNum ? 'Part #' + pt.partNum : '');
        var when = pt.dateAdded && typeof _formatDate === 'function' ? _formatDate(pt.dateAdded) : '';
        return _panelRow('🔧', (pt.description || 'Part'), forTxt, when, go, null, null);
      }).join('') || '<div class="empty-state"><p>No parts on the hunt list</p><p style="font-size:0.78rem;color:var(--text-dim)">Add what you\u2019re hunting from the Parts Needed page</p></div>';
    }
  },
  {
    id: 'wants',
    label: 'Top Want List Items',
    icon: '⭐',
    navFn: "goToWantList();",
    render: function(state) {
      var priOrder = { High: 0, Medium: 1, Low: 2 };
      var priColor = { High: 'var(--t-accent)', Medium: 'var(--accent2,#8b5cf6)', Low: 'var(--text-dim)' };
      // Session 121: respect Preferences "What I Collect" in 'all' mode.
      var _wRows = Object.values(state.wantData || {});
      if (typeof foldWantEntries === 'function') _wRows = foldWantEntries(_wRows);   // v0.9.714: pairs = one row
      return _wRows
        .sort(function(a, b) { return ((priOrder[a.priority] || 1) - (priOrder[b.priority] || 1)); })
        .slice(0, DASH_LIST_MAX)
        .map(function(w) {
          var _wOwn = (typeof rrWantIsOwn === 'function') && rrWantIsOwn(w);   // 2026-12-02 (addlink): an own item — its name, no number
          var master = _wOwn ? null : findMaster(w.itemNum, '', w);
          var name = _wOwn ? String(w.name) : (master ? (master.roadName || master.itemType || w.itemNum) : w.itemNum);
          if (w._wantMates) name = (name || '') + ' 🔗 ' + w._wantMates.join(' + ') + (w._groupCfg ? ' · ' + w._groupCfg : '');
          var _wPrice = w._pairPrice || w.expectedPrice;
          var price = _wPrice ? _currencySymbol() + parseFloat(_wPrice).toLocaleString() : '';
          var pc = priColor[w.priority] || 'var(--text-dim)';
          var badge = '<span style="font-size:0.72rem;font-weight:600;color:' + pc + ';border:1px solid ' + pc + ';border-radius:3px;padding:0.1rem 0.3rem;flex-shrink:0">' + (w.priority || 'Med') + '</span>';
          var idx = master ? _masterIdxOf(master) : -1;
          return _panelRow('⭐', _wOwn ? '' : (w.itemNum + (w.variation ? ' <span style="font-size:0.7rem;color:var(--text-dim)">' + w.variation + '</span>' : '')), _wOwn ? rrEsc(name) : name, price,
            // v0.9.715 (Brad): open the WANT detail (★ On Want List, Back to
            // Want List) — the plain page dressed wants up as owned items.
            "_wantViewDetail('" + String(w.itemNum).replace(/'/g, "\\'") + "','" + String(w.variation || '').replace(/'/g, "\\'") + "')", null, badge
          );
        }).join('') || '<div class="empty-state"><p>Want list is empty</p></div>';
    }
  },
  {
    id: 'forsale',
    label: 'For Sale',
    icon: '🏷️',
    navFn: "showPage('forsale', document.querySelector('.nav-item[onclick*=\\'buildForSalePage\\']')); buildForSalePage();",
    render: function(state) {
      // Session 121: respect Preferences "What I Collect" in 'all' mode.
      return Object.values(_forSaleLeads(state))
        .sort(function(a, b) { return (parseFloat(b.askingPrice) || 0) - (parseFloat(a.askingPrice) || 0); })
        .slice(0, DASH_LIST_MAX)
        .map(function(fs) {
          var master = rrOwnShown(findMaster(fs.itemNum, '', fs) || {}, fs);
          var name = master.roadName || master.itemType || '';
          var price = fs.askingPrice ? _currencySymbol() + parseFloat(fs.askingPrice).toLocaleString() : 'No price';
          var idx = master ? _masterIdxOf(master) : -1;
          // v0.9.919: personalData is keyed by inventoryId (Phase 3) — the old
          // itemNum|variation lookup silently returned {} so photos never showed.
          var pd = (fs.inventoryId && state.personalData[fs.inventoryId]) || {};
          return _panelRow('🏷️', fs.itemNum + (fs.variation ? ' <span style="font-size:0.7rem;color:var(--text-dim)">' + fs.variation + '</span>' : ''), rrEsc(name), price,
            (fs.inventoryId ? ("_openOwnedByInvId('" + fs.inventoryId + "')") : (idx >= 0 ? ("showItemDetailPage(" + idx + ", '" + rrJsArg(typeof rrCopyInvFor === 'function' ? rrCopyInvFor(fs.itemNum, fs.variation) : '') + "')") : 'showPage(\'forsale\', document.querySelector(\'.nav-item[onclick*=buildForSalePage]\'));buildForSalePage();')),
            pd
          );
        }).join('') || '<div class="empty-state" style="padding:1.5rem 0"><p>No items listed for sale</p></div>';
    }
  },
  {
    id: 'value',
    label: 'Highest Value Items',
    icon: '💰',
    navFn: "showPage('browse', document.querySelector('.nav-item[onclick*=\\'filterOwned\\']')); filterOwned();",
    render: function(state) {
      // Session 121: respect Preferences "What I Collect" in 'all' mode.
      return Object.values(state.personalData)
        .filter(function(pd) { return pd.owned && (pd.priceComplete || pd.priceItem); })
        .map(function(pd) { return Object.assign({}, pd, { _val: parseFloat(pd.priceComplete || pd.priceItem || 0) }); })
        .sort(function(a, b) { return b._val - a._val; })
        .slice(0, DASH_LIST_MAX)
        .map(function(pd) {
          var master = (String(pd.era || '') === 'Manual') ? null : rrOwnShown(findMaster(pd.itemNum, pd.variation, pd), pd);   // v0.9.648 + v0.9.718 manual guard
          // v0.9.645 (Brad): show the DESCRIPTION, not just road/type — a row
          // reading "6-22993 · Accessory" told him nothing.
          var name = master
            ? ([master.roadName, master.description].filter(Boolean).join(' — ') || master.itemType || pd.itemNum)
            : ((String(pd.era||'') === 'Manual') ? (pd.description || pd.itemNum) : (pd.masterDescription || pd.description || pd.itemNum));   // v0.9.724: manual rows = their own words only
          var price = _currencySymbol() + pd._val.toLocaleString();
          var idx = master ? _masterIdxOf(master) : -1;
          return _panelRow('💰', pd.itemNum + (pd.variation ? ' <span style="font-size:0.7rem;color:var(--text-dim)">' + pd.variation + '</span>' : ''), rrEsc(name), price,
            (pd.inventoryId ? ("_openOwnedByInvId('" + pd.inventoryId + "')") : (idx >= 0 ? ("showItemDetailPage(" + idx + ", '" + rrJsArg(typeof rrCopyInvFor === 'function' ? rrCopyInvFor(pd.itemNum, pd.variation) : '') + "')") : 'goToMyCollection()')), pd
          );
        }).join('') || '<div class="empty-state"><p>No valued items yet</p></div>';
    }
  },
  {
    id: 'upgrades',
    label: 'Upgrade Targets',
    icon: '↑',
    navFn: "showPage('upgrade', document.querySelector('.nav-item[onclick*=\\'buildUpgradePage\\']')); buildUpgradePage();",
    render: function(state) {
      var thresh = parseInt(_prefGet('lv_upgrade_thresh', '7'));
      // Session 121: respect Preferences "What I Collect" in 'all' mode.
      var entries = Object.values(state.upgradeData || {});
      var priorityOrder = { High: 0, Medium: 1, Low: 2 };
      var rows = entries
        .sort(function(a, b) {
          var pA = priorityOrder[a.priority] || 1;
          var pB = priorityOrder[b.priority] || 1;
          if (pA !== pB) return pA - pB;
          var pdA = Object.values(state.personalData).find(function(p) { return p.owned && p.itemNum === a.itemNum && (p.variation||'') === (a.variation||''); });
          var pdB = Object.values(state.personalData).find(function(p) { return p.owned && p.itemNum === b.itemNum && (p.variation||'') === (b.variation||''); });
          return (parseInt(pdA && pdA.condition || 99)) - (parseInt(pdB && pdB.condition || 99));
        })
        .slice(0, DASH_LIST_MAX)
        .map(function(u) {
          var pd = Object.values(state.personalData).find(function(p) { return p.owned && p.itemNum === u.itemNum && (p.variation||'') === (u.variation||''); });
          var master = rrOwnShown(findMaster(u.itemNum, '', u), pd || u);
          var name = master ? (master.roadName || master.itemType || u.itemNum) : u.itemNum;
          var cond = pd && pd.condition ? parseInt(pd.condition) : null;
          var meta = [cond ? 'Cond: ' + cond : '', u.targetCondition ? '→ ' + u.targetCondition : ''].filter(Boolean).join(' ');
          var idx = master ? _masterIdxOf(master) : -1;
          return _panelRow('↑', u.itemNum + (u.variation ? ' <span style="font-size:0.7rem;color:var(--text-dim);">' + u.variation + '</span>' : ''), rrEsc(name), meta,
            (u.inventoryId ? ("_openOwnedByInvId('" + u.inventoryId + "')") : (idx >= 0 ? ("showItemDetailPage(" + idx + ", '" + rrJsArg(typeof rrCopyInvFor === 'function' ? rrCopyInvFor(u.itemNum, u.variation) : '') + "')") : "showPage('upgrade',null);buildUpgradePage()")), pd
          );
        });
      // v0.9.1814 (release readiness S10): Preferences has said "Upgrade
      // Condition Threshold — flag items below this condition" since Session
      // 120, and `thresh` was read into a variable and never used. Nothing was
      // ever flagged. Now it does what the label says: after the items the
      // user put on the upgrade list themselves, the card flags every OWNED
      // item whose condition is at or below the threshold and is not already
      // on that list — worst first, up to the card's row limit. Opened by
      // inventoryId, never by number.
      var flagged = [];
      if (rows.length < DASH_LIST_MAX && !isNaN(thresh)) {
        var onList = function (p) {
          return entries.some(function (u) {
            if (u.inventoryId && p.inventoryId) return String(u.inventoryId) === String(p.inventoryId);
            return u.itemNum === p.itemNum && (u.variation || '') === (p.variation || '');
          });
        };
        flagged = Object.values(state.personalData || {})
          .filter(function (p) { return p && p.owned && p.condition && parseInt(p.condition) <= thresh && !onList(p); })
          .sort(function (a, b) { return parseInt(a.condition) - parseInt(b.condition); })
          .slice(0, DASH_LIST_MAX - rows.length)
          .map(function (p) {
            var master = rrOwnShown(findMaster(p.itemNum, p.variation || '', p), p);
            var name = master ? (master.roadName || master.itemType || p.itemNum) : p.itemNum;
            return _panelRow('\u2691', p.itemNum + (p.variation ? ' <span style="font-size:0.7rem;color:var(--text-dim);">' + p.variation + '</span>' : ''),
              rrEsc(name), 'Cond: ' + parseInt(p.condition) + ' \u2014 at or below your ' + thresh,
              p.inventoryId ? ("_openOwnedByInvId('" + rrJsArg(String(p.inventoryId)) + "')") : '', p);
          });
      }
      var html = rows.concat(flagged).join('');
      return html || '<div class="empty-state"><p>No upgrade targets yet \u2014 nothing you own is at condition ' + thresh + ' or below</p></div>';
    }
  }
];

// Shared row renderer for all panels
// v0.9.1046 (Brad): dashboard rows show the item's OWN photo, on the right of
// the row, matching the collection list. Two things were wrong before. The
// photo argument was handed pd.photoItem, which is a Drive FOLDER link and can
// never load as an image, so every row that HAD a photo showed nothing. And
// every row that had NO photo got _RSV_PLACEHOLDER_PNG — the little grey train
// drawing. Exactly backwards. Thumbnails now resolve the way the collection
// list does it (one Drive lookup per item, cached in localStorage forever), and
// a row with no photo simply has no picture.
var _dashThumbJobs = [];
var _dashThumbSeq = 0;
function _panelRow(icon, itemHtml, name, meta, onclick, thumbPd, extraBadge) {
  // v0.9.845 (Brad): anything opened from a dashboard card goes BACK to the
  // dashboard — mark the return address before the click handler runs.
  if (onclick) onclick = "window._detailReturn='dashboard';" + onclick;
  var thumb = '';
  if (thumbPd && typeof thumbPd === 'object' && thumbPd.photoItem) {
    var _tid = 'dthumb-' + (++_dashThumbSeq);
    _dashThumbJobs.push({ id: _tid, pd: thumbPd });
    thumb = '<div id="' + _tid + '" style="width:34px;height:34px;border-radius:5px;flex-shrink:0;overflow:hidden;background:var(--surface2);border:1px solid var(--border)"></div>';
  }
  return '<div onclick="' + onclick + '" class="dash-row-hover" style="display:flex;align-items:center;gap:0.55rem;padding:0.45rem 0;border-bottom:1px solid var(--border);cursor:pointer">'
    + '<div style="flex:1;min-width:0">'
    + '<div style="display:flex;align-items:center;gap:0.35rem;flex-wrap:wrap">'
    + '<span class="item-num" style="font-size:0.82rem">' + itemHtml + '</span>'
    + (name ? '<span style="font-size:0.78rem;color:var(--text-mid);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">' + name + '</span>' : '')
    + '</div>'
    + (meta ? '<div style="font-size:0.7rem;color:var(--text-dim);margin-top:1px">' + meta + '</div>' : '')
    + '</div>'
    + (extraBadge || '')
    + thumb
    + '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--text-dim)" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>'
    + '</div>';
}

// Fill the thumbnail hosts the cards just asked for. Same helper and same cache
// the collection list uses, so an item is only ever looked up on Drive once.
function _dashFlushThumbs() {
  if (!_dashThumbJobs.length || typeof _thumbFor !== 'function') { _dashThumbJobs = []; return; }
  var jobs = _dashThumbJobs.slice(0, 40);
  _dashThumbJobs = [];
  jobs.forEach(function (job) {
    Promise.resolve(_thumbFor(job.pd)).then(function (fid) {
      var host = document.getElementById(job.id);
      if (!host || !fid) return;
      var img = document.createElement('img');
      img.className = 'rr-fit';   // v0.9.1807: whole picture — fit lives in app.css (--rr-photo-fit)
      img.style.cssText = 'width:100%;height:100%;opacity:0;transition:opacity 0.3s';
      img.onload = function () { img.style.opacity = 1; };
      host.innerHTML = '';
      host.appendChild(img);
      // v0.9.1834: a picture the app already knows shows at once — no fade
      if (typeof loadDriveThumb === 'function' && loadDriveThumb(fid, img, host, null, 'lo')) _dashShowNow(img);
    }).catch(function () {});
  });
}

// ── v0.9.755 (Brad): photo cards — "thumbnails from my collection" ──
// First photo file-id per item, cached on-device (lv_thumb_fids) so Drive is
// asked ONCE per item ever; blob loading reuses drive.js loadDriveThumb.
//
// v0.9.1921 (Brad's screenshot from the booth demo: half the photo strip read
// "⚠ 404"): the list is keyed by inventory ID — and inventory IDs are only
// unique inside ONE collection sheet. His Chrome had held his own collection;
// signed back in as the demo account (same inventory numbers, copied from his)
// it kept showing HIS photos' file ids, which the demo account cannot open.
// The list now belongs to the collection sheet it was built from
// (lv_thumb_fids:<sheet id>); a different sheet starts its own. And a file id
// that answers "not found" is forgotten (rrThumbForgetFid, called from
// drive.js), so a dead tile heals on the next pass instead of staying dead.
function _thumbFidKey() {
  var sid = '';
  try { sid = String((typeof state !== 'undefined' && state && state.personalSheetId) || '').trim(); } catch (e) {}
  return 'lv_thumb_fids' + (sid ? ':' + sid : '');
}
function _thumbFids() {
  var key = _thumbFidKey();
  if (!window._thumbFidCache || window._thumbFidCacheKey !== key) {
    try { window._thumbFidCache = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { window._thumbFidCache = {}; }
    window._thumbFidCacheKey = key;
    // the old one-list-for-everyone copy can't be trusted for any sheet — drop it once
    if (key !== 'lv_thumb_fids') { try { localStorage.removeItem('lv_thumb_fids'); } catch (e) {} }
  }
  return window._thumbFidCache;
}
// v0.9.1921: a remembered file id that Drive says no longer exists (or this
// account cannot see) — forget every item pointing at it, so the next draw
// looks the item's photo up afresh.
function rrThumbForgetFid(fid) {
  try {
    if (!fid) return 0;
    var c = _thumbFids(), n = 0;
    Object.keys(c).forEach(function (k) { if (c[k] === fid) { delete c[k]; _thumbSeenDrop(k); n++; } });
    if (n) { try { localStorage.setItem(_thumbFidKey(), JSON.stringify(c)); } catch (e) {} }
    return n;
  } catch (e) { return 0; }
}
// 2026-11-02 (the main picture, [stated] Brad "yes"): WHEN this device last
// looked an item's list photo up — kept beside the list above (same per-sheet
// key + ":seen"), so the list itself keeps its old shape. A remembered photo
// older than RR_MAIN_PHOTO.recheckMs (a day) is looked up again, so a main
// picture chosen on the iPad reaches the computer by the next day; this device
// forgets at once (rrThumbForgetFid from the gallery's writers). A photo
// remembered before this release has no "seen" time and is looked up once.
function _thumbSeenKey() { return _thumbFidKey() + ':seen'; }
function _thumbSeen() {
  var key = _thumbSeenKey();
  if (!window._thumbSeenCache || window._thumbSeenCacheKey !== key) {
    try { window._thumbSeenCache = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { window._thumbSeenCache = {}; }
    window._thumbSeenCacheKey = key;
  }
  return window._thumbSeenCache;
}
function _thumbSeenSave() { try { localStorage.setItem(_thumbSeenKey(), JSON.stringify(_thumbSeen())); } catch (e) {} }
function _thumbSeenDrop(k) { var s = _thumbSeen(); if (s[k] !== undefined) { delete s[k]; _thumbSeenSave(); } }
function _thumbFresh(k) {
  var t = Number(_thumbSeen()[k] || 0);
  var max = Number((window.RR_MAIN_PHOTO && window.RR_MAIN_PHOTO.recheckMs) || 86400000);
  return t > 0 && (Date.now() - t) < max;
}
if (typeof window !== 'undefined') window.rrThumbForgetFid = rrThumbForgetFid;
// v0.9.1201 (structural audit #6): the cache above remembers each item's
// first-photo file id FOREVER — "asked ONCE per item ever" was the design,
// and nothing ever un-asked. Replace or add an item's photos and every list
// and reel kept showing the OLD picture indefinitely. This is the forget
// button: call it wherever an item's photo set changes (photo-inbox flush,
// wizard photo save, link refresh paths). Takes the pd or the raw cache key.
function rrThumbBust(pdOrKey) {
  // emptycam: a photo change on a COPY also forgets that copy's shared folder read. Only when given the
  // copy — _thumbFor's own "the folder answered empty" bust passes a key and must not throw reads away.
  try { if (pdOrKey && typeof pdOrKey === 'object' && typeof rrFolderReadForget === 'function' && typeof rrPhotoLinkOf === 'function') { var _fl = rrPhotoLinkOf(pdOrKey); if (_fl) { rrFolderReadForget(_fl); delete _dashPhotoFailed[_fl]; } } } catch (eF) {}   // photocard: a photo change also re-asks a folder whose read had failed
  try {
    var k = (pdOrKey && typeof pdOrKey === 'object') ? String(pdOrKey.inventoryId || pdOrKey.itemNum || '') : String(pdOrKey || '');
    if (!k) return;
    var c = _thumbFids();
    if (c[k] !== undefined) {
      delete c[k];
      try { localStorage.setItem(_thumbFidKey(), JSON.stringify(c)); } catch (e) {}
    }
    _thumbSeenDrop(k);
  } catch (e) {}
}
if (typeof window !== 'undefined') window.rrThumbBust = rrThumbBust;
// 2026-12-01 (emptycam): "is a picture of this item already known?" — the thumbnail's own
// remembered main photo, still fresh. The list camera asks this first, so a camera whose
// thumbnail is already known costs no Drive call (browse.js camera pass).
function rrThumbKnown(pd) {
  try {
    if (!pd) return false;
    var k = String(pd.inventoryId || pd.itemNum || '');
    return !!(k && _thumbFids()[k] && _thumbFresh(k));
  } catch (e) { return false; }
}
if (typeof window !== 'undefined') window.rrThumbKnown = rrThumbKnown;

// ── 2026-12-02 (photocard, [stated] Brad 14:20 CT "yes"): the "Items with Photos" card counts
// items whose folder REALLY holds a picture. What it knows, freshest first: this visit's folder
// reads (drive.js rrFolderHasPhotosKnown), the day memory (rrPhotoDayKnown — every folder read
// refreshes it, so a folder is asked at most once a day), the thumbnail's own remembered
// picture (rrThumbKnown). Folders known by none of those are asked in ONE background check,
// 4 at a time (rrFolderHasPhotosCheckAll), while the card says "checking N photo folders…" and
// fills in as they answer. A read that fails is asked again 10 minutes later at the earliest
// (the next dashboard draw after that); meanwhile the card says how many couldn't be checked,
// and never counts them as photos. Offline, or with no Google sign-in pass at that moment
// (renewing, or just back from sleep), nothing is asked: "N not checked yet" (review r1).
var RR_PHOTO_CARD = { paintMs: 800, rounds: 2, retryMs: 10 * 60 * 1000 };
var _dashPhotoRun = null;      // the one background check (a promise), or null
var _dashPhotoFailed = {};     // folder -> when its read failed (asked again after retryMs)
function _dashPhotoFailedNow(l) { var t = _dashPhotoFailed[l]; if (!t) return false; if (Date.now() - t < RR_PHOTO_CARD.retryMs) return true; delete _dashPhotoFailed[l]; return false; }
function _dashPhotoLink(pd) { return (typeof rrPhotoLinkOf === 'function') ? rrPhotoLinkOf(pd) : String((pd && pd.photoItem) || ''); }
// true / false = known; undefined = not known yet
function _dashPhotoHas(pd) {
  var l = _dashPhotoLink(pd);
  if (!l) return false;
  if (typeof rrFolderHasPhotosCheckAll !== 'function') return true;   // no folder checker loaded: the old link rule
  if (typeof rrFolderHasPhotosKnown === 'function') { var s = rrFolderHasPhotosKnown(l); if (s === true || s === false) return s; }
  if (typeof rrPhotoDayKnown === 'function') { var d = rrPhotoDayKnown(l); if (d === true || d === false) return d; }
  if (rrThumbKnown(pd)) return true;
  return undefined;
}
// The card's numbers. Never starts a check (ask = the folders a check would ask).
function _dashPhotoFigures(st) {
  var f = { count: 0, total: 0, checking: 0, failed: 0, offline: false, noPass: false, ask: [] }, seen = {};
  f.offline = !!((typeof window !== 'undefined' && window._offlineMode) || (typeof navigator !== 'undefined' && navigator.onLine === false));
  f.noPass = !f.offline && (typeof accessToken !== 'undefined') && !accessToken;
  Object.values((st && st.personalData) || {}).forEach(function (pd) {
    if (!pd || !pd.owned) return;
    f.total++;
    var h = _dashPhotoHas(pd);
    if (h === true) { f.count++; return; }
    if (h === false) return;
    var l = _dashPhotoLink(pd);
    if (_dashPhotoFailedNow(l) || f.offline || f.noPass) { f.failed++; return; }
    f.checking++;
    if (!_dashPhotoRun && !seen[l]) { seen[l] = 1; f.ask.push(l); }
  });
  return f;
}
function _dashPhotoCardHtml(f) {
  var of = 'of ' + f.total.toLocaleString() + ' items have photos';
  var sub = f.checking ? of + ' · checking ' + f.checking.toLocaleString() + ' photo folder' + (f.checking === 1 ? '' : 's') + '…'
    : f.failed ? of + ' · ' + f.failed.toLocaleString() + (f.offline ? ' not checked (offline)' : f.noPass ? ' not checked yet' : ' couldn’t be checked')
    : (f.count === 0 ? 'add photos in item detail' : of);
  return '<div class="stat-value" data-rr-photocard="value">' + f.count.toLocaleString() + '</div>'
    + '<div class="stat-sub" data-rr-photocard="sub">' + sub + '</div>';
}
// Repaint the card where it stands (no dashboard rebuild, no new check).
function _dashPhotoPaint() {
  try {
    var vs = document.querySelectorAll('[data-rr-photocard="value"]'), ss = document.querySelectorAll('[data-rr-photocard="sub"]');
    if (!vs.length && !ss.length) return;
    var tmp = document.createElement('div');
    tmp.innerHTML = _dashPhotoCardHtml(_dashPhotoFigures(state));
    var v = tmp.querySelector('[data-rr-photocard="value"]').textContent, s = tmp.querySelector('[data-rr-photocard="sub"]').textContent;
    Array.prototype.forEach.call(vs, function (el) { el.textContent = v; });
    Array.prototype.forEach.call(ss, function (el) { el.textContent = s; });
  } catch (e) {}
}
// ONE background check at a time. A folder whose answer was thrown away mid-check (Drive
// changed) is asked once more; after that it counts as couldn't-be-checked (no loop).
function _dashPhotoCheck(links, round) {
  round = round || 1;
  if (_dashPhotoRun || !links || !links.length || typeof rrFolderHasPhotosCheckAll !== 'function') return;
  var last = 0;
  var paint = function () { var t = Date.now(); if (t - last < RR_PHOTO_CARD.paintMs) return; last = t; _dashPhotoPaint(); };
  _dashPhotoRun = Promise.resolve().then(function () { return rrFolderHasPhotosCheckAll(links, paint); }).catch(function () { return 0; }).then(function () {
    var again = [];
    links.forEach(function (l) {
      var s = (typeof rrFolderHasPhotosKnown === 'function') ? rrFolderHasPhotosKnown(l) : null;
      if (s === true || s === false) return;
      if (typeof rrPhotoDayKnown === 'function' && rrPhotoDayKnown(l) !== undefined) return;
      if (s === undefined && round < RR_PHOTO_CARD.rounds) { again.push(l); return; }
      _dashPhotoFailed[l] = Date.now();
    });
    _dashPhotoRun = null;
    if (again.length) _dashPhotoCheck(again, round + 1);
    _dashPhotoPaint();
  });
}
if (typeof window !== 'undefined') { window._dashPhotoFigures = _dashPhotoFigures; window._dashPhotoCheck = _dashPhotoCheck; }
async function _thumbFor(pd) {
  var c = _thumbFids(), k = String(pd.inventoryId || pd.itemNum);
  if (c[k] && _thumbFresh(k)) return c[k];
  var _was = c[k] || null;   // 2026-11-02: an older remembered photo is checked again — and kept if the check fails
  if (typeof driveGetFolderPhotos !== 'function') return null;
  // v0.9.1123: the same fallback the item detail page has always had — photos
  // can sit in the item's Drive folder while the sheet's photo-link cell is
  // still blank, and a blank cell used to mean no thumbnail anywhere (phone
  // rows, dashboard reel) even though the detail page showed the picture.
  // Find-only: never creates a folder, so a photoless item costs one lookup.
  // v0.9.1197: the ONE photo resolver (drive.js rrPhotoFolderFor) — this pass
  // no longer keeps its own copy of the sheet-cell-else-Drive-search dance.
  var _link = (typeof rrPhotoFolderFor === 'function') ? await rrPhotoFolderFor(pd).catch(function () { return null; }) : pd.photoItem;
  if (!_link) return _was;
  // emptycam (2026-12-01): ONE read of the folder shared with the list's camera and thumbnail passes
  var files = await ((typeof rrFolderPhotosOnce === 'function') ? rrFolderPhotosOnce(_link) : driveGetFolderPhotos(_link)).catch(function () { return null; });
  // 2026-11-02: THE MAIN PICTURE — the ONE rule (rrMainPhotoOf, app-collection.js:
  // the gallery's own order, so the list shows what the item page shows first).
  // It used to be the first file by NAME, which let a box flap stand for an engine.
  // 2026-11-02 (the box in a group): a Box piece's list photo is its own box shot (rrPiecePhotos).
  var main = (typeof rrMainPhotoOf === 'function') ? rrMainPhotoOf(typeof rrPiecePhotos === 'function' ? rrPiecePhotos(pd, files) : files) : null;
  var fid = main && main.id;
  if (fid) {
    c[k] = fid; try { localStorage.setItem(_thumbFidKey(), JSON.stringify(c)); } catch (e) {}
    _thumbSeen()[k] = Date.now(); _thumbSeenSave();
    return fid;
  }
  if (Array.isArray(files) && !files.length) { rrThumbBust(k); return null; }   // the folder answered: no photos now
  return _was;   // a failed look is NOT cached — retried next time; a photo already shown stays
}
function _photoPds() {
  return Object.values(state.personalData || {}).filter(function (p) {
    return p && p.owned && p.photoItem && !(typeof _isCollectionCompanion === 'function' && _isCollectionCompanion(p));
  });
}
async function _pickThumbs(n, resolveCap) {
  var pds = _photoPds().slice(), out = [], resolves = 0;
  for (var i = pds.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = pds[i]; pds[i] = pds[j]; pds[j] = t; }
  for (var x = 0; x < pds.length && out.length < n; x++) {
    var pd = pds[x], known = _thumbFids()[String(pd.inventoryId || pd.itemNum)];
    if (!known) { if (resolves >= resolveCap) continue; resolves++; }
    var fid = await _thumbFor(pd);
    if (fid) out.push({ pd: pd, fid: fid });
  }
  return out;
}
window._reelTimers = window._reelTimers || {};
window._reelLast = window._reelLast || {};    // v0.9.1834: the picture each slot is showing
window._reelGen = window._reelGen || {};      // v0.9.1834: one live start per slot
// The reel's frame (one picture box + caption) drawn into a slot's host.
// v0.9.1428: flex:1 with 86px as a FLOOR, not a ceiling — the block fills
// whatever height the card has. object-fit:cover still crops to fill, but a
// taller box is closer to a camera's own shape, so the crop is gentler and
// more of each train shows than at 86px.
function _reelFrame(host, slot) {
  host.classList.add('reel-photo');
  host.innerHTML = '<div id="reel-img-' + slot + '" style="width:100%;flex:1;min-height:86px;margin:0 auto;border-radius:8px;overflow:hidden;position:relative;cursor:pointer;background:var(--surface2,#26262e)">'
    // v0.9.1430 (Brad): "every time the picture changes the card size changes".
    // height:100% inside a parent whose own height is auto cannot resolve, so
    // the browser falls back to the PICTURE's pixel height and the image pushes
    // the card open — a wide photo gave a 144px card, a tall one 951px, and the
    // dashboard jumped on every rotation. (v1428's flex:1 exposed this; before
    // that the box was a fixed 86px, which is definite, so it never showed.)
    // Absolute positioning takes the image out of the flow entirely: it still
    // fills the box, but it can no longer contribute anything to the height.
    + '<img class="rr-fit" style="position:absolute;top:0;left:0;width:100%;height:100%;object-position:center;transition:opacity 0.45s;opacity:0" alt="">'
    + '<div style="position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,0.55);color:#fff;font-size:0.68rem;padding:0.15rem 0.4rem;font-family:var(--font-mono,monospace)"></div></div>';
  var wrap = document.getElementById('reel-img-' + slot);
  return { wrap: wrap, img: wrap.querySelector('img'), cap: wrap.querySelector('div') };
}
function _reelPlace(f, t, slot) {
  f.cap.textContent = t.pd.itemNum;
  f.wrap.onclick = function (ev) { ev.stopPropagation(); window._detailReturn = 'dashboard'; _openOwnedByInvId(t.pd.inventoryId); };
  window._reelLast[slot] = t;
}
// v0.9.1834 (N3): the picture a slot was showing, drawn again at once
// (synchronous). Returns the frame, or null when the slot has no picture yet.
function _reelReshow(slot) {
  try {
    var host = document.getElementById('reel-' + slot), last = window._reelLast[slot];
    if (!host || !last || !last.fid || !last.pd) return null;
    var f = _reelFrame(host, slot);
    f.img.onload = function () { f.img.style.opacity = 1; };
    if (loadDriveThumb(last.fid, f.img, f.wrap)) _dashShowNow(f.img);
    _reelPlace(f, last, slot);
    return f;
  } catch (e) { return null; }
}
if (typeof window !== 'undefined') window._reelReshow = _reelReshow;
window._reelStart = async function (slot) {
  if (window._reelTimers[slot]) { clearInterval(window._reelTimers[slot]); delete window._reelTimers[slot]; }
  var host = document.getElementById('reel-' + slot);
  if (!host) return;
  // v0.9.1834 (N3): two starts for one slot used to leave two rotations
  // running — each start awaited its picks and then set its own interval;
  // only the LATEST one may finish.
  var gen = window._reelGen[slot] = (window._reelGen[slot] || 0) + 1;
  var frame = function () { return _reelFrame(host, slot); };
  var place = function (f, t) { _reelPlace(f, t, slot); };
  // v0.9.1834 (N3): the picture that was showing STAYS on through a rebuild —
  // drawn again at once (buildDashboard already did, via _reelReshow, before
  // the browser painted; if not, now), and the rotation carries on from it.
  // It used to vanish while the picks were fetched and come back as a
  // different random picture.
  var last = window._reelLast[slot], f = null;
  if (last && last.fid && last.pd) {
    var _wrap = document.getElementById('reel-img-' + slot);
    f = (_wrap && _wrap.querySelector('img') && _wrap.querySelector('img').src) ? { wrap: _wrap, img: _wrap.querySelector('img'), cap: _wrap.querySelector('div') } : _reelReshow(slot);
  }
  var picks = await _pickThumbs(8, 4);
  if (window._reelGen[slot] !== gen) return;   // a newer start owns this slot
  host = document.getElementById('reel-' + slot);
  if (!host) return;
  if (!picks.length) { host.classList.remove('reel-photo'); host.innerHTML = '<span style="font-size:0.72rem;color:var(--text-dim)">Add item photos to see them here</span>'; delete window._reelLast[slot]; return; }
  if (!f || !document.getElementById('reel-img-' + slot)) f = frame();
  var wrap = f.wrap, img = f.img;
  var idx = Math.floor(Math.random() * picks.length);
  function show() {
    var t = picks[idx % picks.length]; idx++;
    img.style.transition = 'opacity 0.45s';   // a kept picture was shown without one; the rotation fades as always
    img.style.opacity = 0;
    setTimeout(function () {
      if (window._reelGen[slot] !== gen) return;
      img.onload = function () { img.style.opacity = 1; };
      loadDriveThumb(t.fid, img, wrap);
      place(f, t);
    }, 250);
  }
  if (!last || !(f.img && f.img.src)) show();   // a first start shows a picture now; a rebuild keeps the one it has
  window._reelTimers[slot] = setInterval(function () {
    if (window._reelGen[slot] !== gen || !document.getElementById('reel-img-' + slot)) { clearInterval(window._reelTimers[slot]); delete window._reelTimers[slot]; return; }
    show();
  }, 5000);
};
// v0.9.893 (Brad): ONE column rule for every dashboard photo grid, so the
// Showcase and the Photo Inbox always share the same pattern. Scales with
// the accessibility text-size setting: regular text keeps a 3-column
// minimum; enlarged text (html font-size bumped) may drop to 2 columns.
// v0.9.1776 (Brad: the full Photo Inbox page showed ONE tile across on his
// phone while this card showed three). The rule is now shared by BOTH, which
// means this helper had to take a second caller with different numbers. It
// does that through an OPTIONS OBJECT with the old values as defaults, so
// `_dashPhotoCols(grid)` — the Showcase and the Dashboard card — behaves
// EXACTLY as it did before, at every width. `dashboard_photo_cols_tests.js`
// pins those numbers so a future change here cannot quietly move them.
//   target   px of width one tile wants        (default 104, as before)
//   min      fewest columns at regular text    (default 3,   as before)
//   minLarge fewest columns at enlarged text   (default 2,   as before)
// The full inbox page asks for 150/2/2: bigger tiles, and a HARD floor of two
// — one across is the bug being fixed, so enlarged text must not re-create it.
window._dashPhotoCols = function (grid, opts) {
  opts = opts || {};
  var target   = opts.target   || 104;
  var min      = (opts.min      == null) ? 3 : opts.min;
  var minLarge = (opts.minLarge == null) ? 2 : opts.minLarge;
  var fs = 1;
  try { fs = Math.max(1, (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16); } catch (e) {}
  var gw = (grid && grid.clientWidth) || 500;
  var cols = Math.floor(gw / (target * fs));
  return Math.max(fs > 1.15 ? minLarge : min, cols);
};

// ── v0.9.1809 (Brad: "the photo inbox, in this case should have another row
// of photos showing on the card") ─────────────────────────────────────────
// Since v1808 the large cards are one height (what is left of the window), so
// a fixed "3 rows" left an empty band on a tall window. ONE helper answers
// "how many whole rows of photo tiles fit in this card?" from the card's
// measured height and the tile shape (--rr-photo-tile-ratio). Both photo cards
// (Photo Inbox, Showcase) ask it. Phones / no fixed height: the old 3.
window._dashPhotoRowsFit = function (grid, cols) {
  var FALLBACK = 3;
  try {
    var host = document.getElementById('dash-panels-host');
    if (!grid || !host || !host.style.getPropertyValue('--dash-panel-h') || window.innerWidth <= 700) return FALLBACK;
    var body = grid.closest('[id^="dash-panel-body-"]');
    if (!body) return FALLBACK;
    var gs = getComputedStyle(grid);
    var gap = parseFloat(gs.rowGap) || parseFloat(gs.gap) || 8;
    var cgap = parseFloat(gs.columnGap) || gap;
    var tileW = (grid.clientWidth - cgap * (cols - 1)) / cols;
    var ratio = String(getComputedStyle(document.documentElement).getPropertyValue('--rr-photo-tile-ratio') || '4 / 3').split('/');
    var tileH = tileW * (parseFloat(ratio[1]) || 3) / (parseFloat(ratio[0]) || 4);
    var room = body.getBoundingClientRect().bottom - grid.getBoundingClientRect().top;
    if (!(tileH > 0) || !(room > 0)) return FALLBACK;
    return Math.max(1, Math.min(12, Math.floor((room + gap) / (tileH + gap))));
  } catch (e) { return FALLBACK; }
};

// v0.9.1017 (Brad): the showcase is a slideshow now — auto-shuffles to a
// fresh random set every 20s. ‹ walks back through sets you already saw,
// › advances (through history first, then fresh picks), ⏸ pauses and the
// choice is remembered. Clicking a photo still opens its detail page.
window._scShow = window._scShow || { hist: [], pos: -1, timer: null };

function _showcaseRender(picks) {
  var grid = document.getElementById('showcase-grid');
  if (!grid) return;
  var cols = window._dashPhotoCols(grid);
  if (!picks.length) { grid.innerHTML = '<div class="empty-state"><p>Add item photos and they\'ll show off here</p></div>'; return; }
  if (picks.length > cols) picks = picks.slice(0, Math.floor(picks.length / cols) * cols);
  grid.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)';
  grid.innerHTML = picks.map(function (t, i) {
    return '<div data-sc="' + i + '" style="aspect-ratio:var(--rr-photo-tile-ratio);border-radius:8px;overflow:hidden;position:relative;cursor:pointer;background:var(--surface2,#26262e)">'
      + '<img class="rr-fit" style="width:100%;height:100%;opacity:0;transition:opacity 0.4s" alt="">'
      + '<div style="position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,0.55);color:#fff;font-size:0.62rem;padding:0.1rem 0.3rem;font-family:var(--font-mono,monospace);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + String(t.pd.itemNum).replace(/</g, '&lt;') + '</div></div>';
  }).join('');
  picks.forEach(function (t, i) {
    var cell = grid.querySelector('[data-sc="' + i + '"]');
    if (!cell) return;
    var img = cell.querySelector('img');
    img.onload = function () { img.style.opacity = 1; };
    // v0.9.1834: a picture the app already knows shows at once — no fade
    if (loadDriveThumb(t.fid, img, cell)) _dashShowNow(img);
    cell.onclick = function () { window._detailReturn = 'dashboard'; _openOwnedByInvId(t.pd.inventoryId); };
  });
}

function _showcasePaused() {
  try { return _prefGet('lv_dash_sc_pause', '') === '1'; } catch (e) { return false; }
}

function _showcaseSyncPauseBtn() {
  var b = document.getElementById('sc-pause');
  if (b) { b.textContent = _showcasePaused() ? '▶' : '⏸'; b.title = _showcasePaused() ? 'Resume the shuffle' : 'Pause the shuffle'; }
}

function _showcaseArmTimer() {
  var st = window._scShow;
  if (st.timer) { clearInterval(st.timer); st.timer = null; }
  if (_showcasePaused()) return;
  st.timer = setInterval(function () {
    if (!document.getElementById('showcase-grid')) { clearInterval(st.timer); st.timer = null; return; }
    window._showcaseNext(false);
  }, 20000);
}

window._showcaseNext = async function (user) {
  var st = window._scShow;
  if (user) _showcaseArmTimer();   // a manual step restarts the 20s clock
  // Walk forward through history first (after using ‹), fresh picks at the end.
  if (st.pos < st.hist.length - 1) { st.pos++; _showcaseRender(st.hist[st.pos]); return; }
  var grid = document.getElementById('showcase-grid');
  if (!grid) return;
  var cols = window._dashPhotoCols(grid);
  var want = cols * window._dashPhotoRowsFit(grid, cols);   // v0.9.1809: as many whole rows as the card holds (was 3)
  var picks = await _pickThumbs(want, Math.max(6, Math.ceil(want / 2)));
  if (!document.getElementById('showcase-grid')) return;
  st.hist.push(picks);
  if (st.hist.length > 12) st.hist.shift();   // remember the last dozen sets
  st.pos = st.hist.length - 1;
  _showcaseRender(picks);
};

window._showcasePrev = function () {
  var st = window._scShow;
  if (st.pos <= 0) return;
  st.pos--;
  _showcaseRender(st.hist[st.pos]);
  _showcaseArmTimer();
};

window._showcasePauseToggle = function () {
  try { _prefSet('lv_dash_sc_pause', _showcasePaused() ? '0' : '1'); } catch (e) {}
  _showcaseSyncPauseBtn();
  _showcaseArmTimer();
};

window._showcaseFill = async function () {
  if (!document.getElementById('showcase-grid')) return;
  // ══ v0.9.1834 (N3) — A REBUILD SHOWS THE SET THAT WAS ON SCREEN ═════════
  // This used to throw the history away and pick a fresh random set every
  // time the dashboard was rebuilt — and it is rebuilt on every data event,
  // so the Showcase changed its pictures for no reason the user could see.
  // Now a new set comes only from the 20-second shuffle (or ‹ ›), and the
  // running clock is kept, not restarted. A picture of an item that is no
  // longer owned is dropped on the way; an emptied set falls through to a
  // fresh pick.
  var st = window._scShow;
  if (_showcaseReshow()) { if (!st.timer) _showcaseArmTimer(); return; }
  window._scShow = { hist: [], pos: -1, timer: st ? st.timer : null };
  _showcaseSyncPauseBtn();
  await window._showcaseNext(false);
  _showcaseArmTimer();
};
// The set on screen, drawn again at once (synchronous — buildDashboard calls
// it before the browser paints; the async fill above calls it too and finds
// the work done). Returns true when a kept set is showing.
function _showcaseKey(picks) { return (picks || []).map(function (t) { return t && t.fid; }).join(','); }
function _showcaseReshow() {
  try {
    var grid = document.getElementById('showcase-grid');
    var st = window._scShow;
    var cur = (grid && st && st.hist && st.pos >= 0) ? st.hist[st.pos] : null;
    if (!cur || !cur.length) return false;
    // owned copies by inventory id (never by object identity — a data
    // refresh replaces every record object)
    var ownedIds = {};
    Object.values(state.personalData || {}).forEach(function (p) { if (p && p.owned && p.inventoryId) ownedIds[String(p.inventoryId)] = 1; });
    var keep = cur.filter(function (t) { return !!(t && t.pd && ownedIds[String(t.pd.inventoryId || '')]); });
    if (!keep.length) return false;
    st.hist[st.pos] = keep;
    _showcaseSyncPauseBtn();
    if (grid.getAttribute('data-sc-key') !== _showcaseKey(keep) || !grid.querySelector('img')) {
      _showcaseRender(keep);
      grid.setAttribute('data-sc-key', _showcaseKey(keep));
    }
    return true;
  } catch (e) { return false; }
}
if (typeof window !== 'undefined') window._showcaseReshow = _showcaseReshow;

// v0.9.1834 (N3): every kept picture back on screen in the SAME task as the
// rebuild — the Showcase's current set and each reel's current picture. The
// panels' own fills run a task later (setTimeout 0) and find nothing to do.
function _dashReshowPhotos() {
  try { _showcaseReshow(); } catch (e) {}
  try {
    Object.keys(window._reelLast || {}).forEach(function (slot) {
      if (document.getElementById('reel-' + slot)) _reelReshow(slot);
    });
  } catch (e) {}
}
if (typeof window !== 'undefined') window._dashReshowPhotos = _dashReshowPhotos;

var _DEFAULT_PANELS = [{id:'recent'}, {id:'wants'}];

function _getPanels() {
  try {
    var saved = _prefGet('lv_dash_panels', '');
    if (saved) return JSON.parse(saved);
  } catch(e) {}
  return [{ id: 'recent' }, { id: 'wants' }];
}

function _savePanels(panels) {
  _prefSet('lv_dash_panels', JSON.stringify(panels));
}



// ═══════════════════════════════════════════════════════════════
// EDIT DASHBOARD (v0.9.871) — one screen to choose + arrange cards.
// Checkboxes pick which small cards / panels show; drag a tile onto
// another spot (or use the ◀ ▶ arrows — works on touch) to reorder.
// Nothing persists until Save: writes the same lv_dash_slots /
// lv_dash_panels prefs the dashboard already uses.
// ═══════════════════════════════════════════════════════════════
var _dEd = null;   // working state while the editor is open

function openDashEditor() {
  if (document.getElementById('dash-editor')) return;
  var wP = (_getPanels() || []).slice(0, 3);
  while (wP.length < 3) wP.push(null);
  var _tOn = false;
  try { _tOn = _prefGet('lv_dash_ticker', '') === '1'; } catch (e) {}
  _dEd = { s: _getSlots(), p: wP, drag: null, t: _tOn };

  var ov = document.createElement('div');
  ov.id = 'dash-editor';
  ov.style.cssText = 'position:fixed;inset:0;z-index:99950;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;padding:1rem;overflow-y:auto';
  ov.innerHTML = '<div id="dash-ed-box" style="background:var(--surface,#161c34);border:1px solid var(--border,#2a3a5c);border-radius:14px;max-width:820px;width:100%;max-height:92vh;max-height:92dvh;overflow-y:auto;padding:1.1rem 1.2rem;box-shadow:0 12px 44px rgba(0,0,0,0.55)"></div>';
  // v0.9.1791: the backdrop close is gone — Back is already wired for this one.
  document.body.appendChild(ov);
  if (window.BackStack && BackStack.wire) BackStack.wire('dash-editor');
  _dashEdRender();
}

function _dashEdClose() {
  var ov = document.getElementById('dash-editor');
  if (ov) ov.remove();
  _dEd = null;
}

function _dashEdSave() {
  if (!_dEd) return;
  _saveSlots(_dEd.s);
  var panels = _dEd.p.filter(Boolean);
  _savePanels(panels.length ? panels : [{ id: 'recent' }]);
  try { _prefSet('lv_dash_ticker', _dEd.t ? '1' : '0'); } catch (e) {}   // v0.9.1017
  _dashEdClose();
  try { buildDashboard(); } catch(e) {}
}

function _dashEdLabel(type, id) {
  var cat = (type === 's') ? CARD_CATALOG : PANEL_CATALOG;
  var def = cat.find(function(c) { return c.id === id; });
  return def ? def.label : id;
}

function _dashEdHas(type, id) {
  var arr = (type === 's') ? _dEd.s : _dEd.p;
  return arr.some(function(e) { return e && e.id === id; });
}

// checkbox: on -> first empty spot; off -> free the spot
function _dashEdToggle(type, id) {
  var arr = (type === 's') ? _dEd.s : _dEd.p;
  var at = arr.findIndex(function(e) { return e && e.id === id; });
  if (at >= 0) { arr[at] = null; _dashEdRender(); return; }
  var empty = arr.indexOf(null);
  if (empty < 0) {
    var w = document.getElementById('dash-ed-warn');
    if (w) { w.textContent = 'All ' + (type === 's' ? 'small-card' : 'panel') + ' spots are full — uncheck one first.'; w.style.display = 'block'; }
    _dashEdRenderSoon(); return;
  }
  arr[empty] = { id: id };
  _dashEdRender();
}

function _dashEdRenderSoon() { setTimeout(_dashEdRender, 900); }

// move a tile one spot left/right (swap) — the touch-friendly path
function _dashEdMove(type, i, dir) {
  var arr = (type === 's') ? _dEd.s : _dEd.p;
  var j = i + dir;
  if (j < 0 || j >= arr.length) return;
  var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  _dashEdRender();
}

function _dashEdDragStart(ev, type, i) { _dEd.drag = { t: type, i: i }; ev.dataTransfer.effectAllowed = 'move'; }
function _dashEdDrop(ev, type, i) {
  ev.preventDefault();
  if (!_dEd.drag || _dEd.drag.t !== type) return;   // small<->small, panel<->panel only
  var arr = (type === 's') ? _dEd.s : _dEd.p;
  var from = _dEd.drag.i;
  var t = arr[from]; arr[from] = arr[i]; arr[i] = t;
  _dEd.drag = null;
  _dashEdRender();
}

function _dashEdSpot(type, entry, i, total) {
  var base = 'position:relative;border-radius:9px;min-height:64px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0.25rem;padding:0.4rem 0.3rem;text-align:center;font-size:0.72rem;font-family:var(--font-body)';
  var dnd = ' ondragover="event.preventDefault()" ondrop="_dashEdDrop(event,\'' + type + '\',' + i + ')"';
  // v0.9.1957: recording mode shows what a new member sees — a logo card
  // already placed shows as the empty spot it is for them (it stays saved).
  if (entry && type === 's' && typeof rrRecordingMode === 'function' && rrRecordingMode()
      && (CARD_CATALOG.find(function (c) { return c.id === entry.id; }) || {}).logoCard) entry = null;
  if (!entry) {
    return '<div style="' + base + ';border:1.5px dashed var(--border,#2a3a5c);color:var(--text-dim,#888)"' + dnd + '>Empty<br>spot ' + (i + 1) + '</div>';
  }
  var arrows = '<div style="display:flex;gap:0.5rem">'
    + (i > 0 ? '<button aria-label="Move this card back one spot" onclick="_dashEdMove(\'' + type + '\',' + i + ',-1)" style="background:none;border:1px solid var(--border,#2a3a5c);border-radius:5px;color:var(--text-mid,#bbb);cursor:pointer;font-size:0.7rem;padding:0 0.35rem">◀</button>' : '')
    + (i < total - 1 ? '<button aria-label="Move this card forward one spot" onclick="_dashEdMove(\'' + type + '\',' + i + ',1)" style="background:none;border:1px solid var(--border,#2a3a5c);border-radius:5px;color:var(--text-mid,#bbb);cursor:pointer;font-size:0.7rem;padding:0 0.35rem">▶</button>' : '')
    + '</div>';
  return '<div draggable="true" ondragstart="_dashEdDragStart(event,\'' + type + '\',' + i + ')"' + dnd
    + ' style="' + base + ';border:1.5px solid #2980b9;background:rgba(41,128,185,0.10);color:var(--text,#eee);cursor:grab">'
    // v0.9.891 (Brad): × removes THIS tile directly — no hunting through the
    // library checkboxes. Same in-memory state; nothing persists until Save.
    + '<button onclick="event.stopPropagation();_dashEdRemove(\'' + type + '\',' + i + ')" title="Remove this card" '
    + 'style="position:absolute;top:3px;right:5px;background:none;border:none;color:var(--t-red);font-size:0.95rem;font-weight:700;line-height:1;cursor:pointer;padding:2px 4px">×</button>'
    + '<strong style="font-size:0.7rem;line-height:1.25;padding:0 0.9rem">' + _dashEdLabel(type, entry.id) + '</strong>'
    // v0.9.1726 (Brad): "let the user choose in the edit card menu." The
    // Collection Value tile carries its own breakdown picker here, rather than
    // a popup, because this IS the card menu he meant. draggable="false" and
    // the stopPropagation calls keep the tile's own drag-to-reorder from
    // swallowing the clicks that open the dropdown.
    + ((type === 's' && entry.id === 'value') ? _dashEdBreakdownSel(i, entry.breakdown || '') : '')
    + arrows + '</div>';
}

// ── v0.9.1794 — ONE selector, four cuts ─────────────────────────────────
// [stated] Brad: "its a card with a selector."
//
// The type cut needs a scale ("select the scale, and then list all values by
// type"). Rather than a second control appearing and disappearing, the scale
// IS the option: 'type:o', 'type:ho', … so choosing the cut and choosing the
// scale are one act, and the card keeps exactly one selector.
//
// Built from WHAT_I_COLLECT.SCALES rather than a typed list, so a scale added
// there (N and Z were, in v0.9.1160) appears here without anyone remembering
// to come back — the hand-kept-list mistake this project has paid for twice.
function _breakdownOpts() {
  var opts = [['', 'Total only'],
              ['era', 'By era \u2014 pre-war / postwar / modern'],
              ['maker', 'By manufacturer'],
              ['scale', 'By scale']];
  try {
    if (typeof WHAT_I_COLLECT !== 'undefined' && WHAT_I_COLLECT.SCALES) {
      Object.keys(WHAT_I_COLLECT.SCALES).forEach(function (id) {
        opts.push(['type:' + id, 'By type \u2014 ' + (WHAT_I_COLLECT.SCALES[id].label || id)]);
      });
    }
  } catch (e) {}
  return opts;
}
// What the line under the total says this cut is.
function _valueModeLabel(mode) {
  if (mode === 'era') return 'era';
  if (mode === 'maker') return 'manufacturer';
  if (mode === 'scale') return 'scale';
  if (mode && mode.indexOf('type:') === 0) return 'type \u2014 ' + _valueScaleLabel(mode.slice(5));
  return 'manufacturer';
}

function _dashEdBreakdownSel(i, cur) {
  return '<select draggable="false" onclick="event.stopPropagation()" ondragstart="event.stopPropagation()"'
    + ' onchange="event.stopPropagation();_dashEdBreakdown(' + i + ',this.value)"'
    + ' style="margin-top:0.25rem;max-width:100%;padding:0.15rem 0.25rem;border-radius:6px;'
    + 'border:1px solid var(--border);background:var(--surface2);color:var(--text-mid);'
    + 'font-family:var(--font-body);font-size:0.62rem;cursor:pointer">'
    + _breakdownOpts().map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('')
    + '</select>';
}

// Held in the editor's in-memory state like every other change here — nothing
// persists until Save, so a cancelled edit leaves the dashboard alone.
function _dashEdBreakdown(i, v) {
  if (!_dEd || !_dEd.s[i]) return;
  if (v) _dEd.s[i].breakdown = v; else delete _dEd.s[i].breakdown;
  _dashEdRender();
}

function _dashEdRemove(type, i) {
  if (!_dEd) return;
  if (type === 's') _dEd.s[i] = null;
  else _dEd.p[i] = null;
  _dashEdRender();
}

function _dashEdRender() {
  if (!_dEd) return;
  var box = document.getElementById('dash-ed-box');
  if (!box) return;

  function spots(type, arr) {
    var cols = (type === 's') ? 'repeat(auto-fit,minmax(105px,1fr))' : 'repeat(auto-fit,minmax(150px,1fr))';
    return '<div style="display:grid;grid-template-columns:' + cols + ';gap:0.45rem">'
      + arr.map(function(e, i) { return _dashEdSpot(type, e, i, arr.length); }).join('') + '</div>';
  }
  function lib(type, cat) {
    // v0.9.1344 (Brad): "i have logo cards that shouldn't show up till we turn
    // that feature on in the future." The Appearance editor is hidden for the
    // beta, so a tester who ticks "My logo" gets an empty card and no way to
    // put a logo in it. An earlier note called leaving these visible
    // deliberate — a dashboard feature you keep once Appearance is hidden —
    // but that reasoning does not survive a user with no logo and no uploader.
    // They come back with the editor, through the same one flag.
    return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:0.15rem 0.8rem">'
      + cat.filter(function(c) { return !c.logoCard || (typeof rrAppearanceOn === 'function' && rrAppearanceOn()); }).map(function(c) {
          var on = _dashEdHas(type, c.id);
          return '<label style="display:flex;align-items:center;gap:0.45rem;font-size:0.8rem;color:var(--text-mid,#bbb);cursor:pointer;padding:0.18rem 0">'
            + '<input type="checkbox" onchange="_dashEdToggle(\'' + type + '\',\'' + c.id + '\')"' + (on ? ' checked' : '') + ' style="accent-color:#2980b9">'
            + c.label + '</label>';
        }).join('') + '</div>';
  }
  var sec = 'font-size:0.72rem;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--t-link);margin:0.9rem 0 0.45rem';
  box.innerHTML =
    '<div style="display:flex;align-items:center;justify-content:space-between">'
    + '<strong style="font-size:1.05rem;color:var(--text,#eee);font-family:var(--font-head,sans-serif);letter-spacing:0.04em">✎ EDIT DASHBOARD</strong>'
    + '<button aria-label="Close" onclick="_dashEdClose()" style="background:none;border:none;color:var(--text-dim,#888);font-size:1.3rem;cursor:pointer;line-height:1">×</button></div>'
    + '<div style="font-size:0.78rem;color:var(--text-dim,#888);margin-top:0.2rem">Check a card to add it, uncheck to remove. Drag tiles between spots (or use ◀ ▶) to arrange. Nothing changes until you Save.</div>'
    + '<div id="dash-ed-warn" style="display:none;font-size:0.78rem;color:var(--t-red);font-weight:600;margin-top:0.4rem"></div>'
    + '<div style="' + sec + '">Small cards — top row (' + _dEd.s.filter(Boolean).length + ' of ' + _dEd.s.length + ')</div>' + spots('s', _dEd.s)
    + '<div style="' + sec + '">Large panels — bottom row (' + _dEd.p.filter(Boolean).length + ' of ' + _dEd.p.length + ')</div>' + spots('p', _dEd.p)
    + '<div style="' + sec + '">Card library</div>'
    + '<div style="font-size:0.7rem;color:var(--text-dim,#888);margin-bottom:0.25rem">Small cards</div>' + lib('s', CARD_CATALOG)
    + '<div style="font-size:0.7rem;color:var(--text-dim,#888);margin:0.6rem 0 0.25rem">Large panels</div>' + lib('p', PANEL_CATALOG)
    // v0.9.1017 (Brad): the scrolling photo strip is an on/off extra, not a
    // slotted card — off keeps the dashboard exactly as it always looked.
    + '<div style="' + sec + '">Extras</div>'
    + '<label style="display:flex;align-items:center;gap:0.45rem;font-size:0.8rem;color:var(--text-mid,#bbb);cursor:pointer;padding:0.18rem 0">'
    +   '<input type="checkbox" onchange="_dEd.t=this.checked"' + (_dEd.t ? ' checked' : '') + ' style="accent-color:#2980b9">'
    +   'Scrolling photo strip above the large cards <span style="color:var(--text-dim,#888)">(computer screens only)</span>'
    + '</label>'
    + '<div style="display:flex;justify-content:flex-end;gap:0.5rem;margin-top:1.1rem;padding-top:0.8rem;border-top:1px solid var(--border,#2a3a5c)">'
    + '<button onclick="_dashEdClose()" style="padding:0.45rem 1rem;border-radius:7px;border:1px solid var(--border,#2a3a5c);background:var(--surface2,#222);color:var(--text,#eee);font-family:var(--font-body);font-size:0.84rem;cursor:pointer">Cancel</button>'
    + '<button onclick="_dashEdSave()" style="padding:0.45rem 1.2rem;border-radius:7px;border:none;background:#2980b9;color:#fff;font-family:var(--font-body);font-size:0.84rem;font-weight:700;cursor:pointer">Save</button>'
    + '</div>';
}

window.openDashEditor = openDashEditor;
window._dashEdBreakdown = _dashEdBreakdown;   // v0.9.1726
window._dashEdToggle = _dashEdToggle;
window._dashEdRemove = _dashEdRemove;
window._dashEdMove = _dashEdMove;
window._dashEdDragStart = _dashEdDragStart;
window._dashEdDrop = _dashEdDrop;
window._dashEdClose = _dashEdClose;
window._dashEdSave = _dashEdSave;


// ═══ Catalog Coverage card: pick a pinned maker/era (v0.9.874) ═══
function _catCovConfig(slotIdx) {
  if (document.getElementById('catcov-pop')) { document.getElementById('catcov-pop').remove(); return; }
  var slots = _getSlots();
  var cur = (slots[slotIdx] && slots[slotIdx].era) || '';
  var opts = '<option value="">Follow the app era switch</option>' + Object.keys(ERAS).filter(function(k) { return !ERAS[k]._isAll; })
    .map(function(k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + ERAS[k].label + '</option>'; }).join('');
  var ov = document.createElement('div');
  ov.id = 'catcov-pop';
  ov.style.cssText = 'position:fixed;inset:0;z-index:99950;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;padding:1rem';
  ov.innerHTML = '<div style="background:var(--surface,#161c34);border:1px solid var(--border,#2a3a5c);border-radius:14px;padding:1.1rem 1.2rem;max-width:320px;width:100%">'
    + '<div style="font-size:0.72rem;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--t-link);margin-bottom:0.6rem">Catalog Coverage — maker &amp; era</div>'
    + '<select id="catcov-sel" style="width:100%;padding:0.5rem 0.6rem;border-radius:8px;border:1px solid var(--border,#2a3a5c);background:var(--surface2,#222);color:var(--text,#eee);font-family:var(--font-body);font-size:0.86rem">' + opts + '</select>'
    + '<div style="display:flex;justify-content:flex-end;gap:0.5rem;margin-top:0.9rem">'
    + '<button onclick="document.getElementById(\'catcov-pop\').remove()" style="padding:0.4rem 0.9rem;border-radius:7px;border:1px solid var(--border,#2a3a5c);background:var(--surface2,#222);color:var(--text,#eee);font-family:var(--font-body);font-size:0.82rem;cursor:pointer">Cancel</button>'
    + '<button onclick="_catCovSave(' + slotIdx + ')" style="padding:0.4rem 1.1rem;border-radius:7px;border:none;background:#2980b9;color:#fff;font-family:var(--font-body);font-size:0.82rem;font-weight:700;cursor:pointer">Save</button>'
    + '</div></div>';
  rrDismissGuard(ov);   // v0.9.1785
  document.body.appendChild(ov);
  if (window.BackStack && BackStack.wire) BackStack.wire('catcov-pop');
}
function _catCovSave(slotIdx) {
  var slots = _getSlots();
  if (slots[slotIdx]) {
    var v = document.getElementById('catcov-sel').value;
    if (v) slots[slotIdx].era = v; else delete slots[slotIdx].era;
    _saveSlots(slots);
  }
  var p = document.getElementById('catcov-pop'); if (p) p.remove();
  try { buildDashboard(); } catch(e) {}
}
window._catCovConfig = _catCovConfig;
window._catCovSave = _catCovSave;


// ── v0.9.1808 (Brad: "shouldn't have to scroll down to see the bottom here …
// All large cards should be the same size") ──────────────────────────────────
// On a computer the large cards (Recent Additions, Want List, Photo Inbox,
// Showcase, Parts…) are ONE height: whatever is left of the window below their
// top edge, never less than --dash-panel-min-h (app.css). A card shows only
// what fits WHOLE in that height — a list row or a row of photos that would be
// cut off is hidden, never half-shown. Phones (≤700 px) stack the cards and
// keep their natural height. The photo cards fill in later (Drive), so a
// watcher re-fits whenever a card's contents change or the window resizes.
(function () {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  var HIDE = 'rr-dash-overflow';
  var _busy = false, _t = null;
  function _items(body) {
    // what a card is made of: its own rows, plus the tiles of any grid in it
    var out = [];
    var _isGrid = function (el) { return getComputedStyle(el).display === 'grid'; };
    // a child that IS or HOLDS a photo grid is never hidden itself — its tiles are
    Array.prototype.forEach.call(body.children, function (c) {
      if (_isGrid(c) || Array.prototype.some.call(c.querySelectorAll('*'), _isGrid)) return;
      out.push(c);
    });
    Array.prototype.forEach.call(body.querySelectorAll('*'), function (el) {
      if (getComputedStyle(el).display === 'grid') Array.prototype.forEach.call(el.children, function (c) { out.push(c); });
    });
    return out;
  }
  function fit() {
    var host = document.getElementById('dash-panels-host');
    if (!host || _busy) return;
    // the photo cards fill in AFTER the dashboard draws — watch this one box
    // (not the whole page) and re-fit when a card's contents change
    if (!host._rrFitObs && typeof MutationObserver === 'function') {
      host._rrFitObs = new MutationObserver(function () { if (!_busy) soon(); });
      host._rrFitObs.observe(host, { childList: true, subtree: true });
    }
    // …and when something ABOVE the cards changes height (the photo strip
    // fills in late and pushes the cards down), measure again
    if (!host._rrFitRo && typeof ResizeObserver === 'function' && host.parentElement) {
      host._rrFitRo = new ResizeObserver(function () { if (!_busy) soon(); });
      Array.prototype.forEach.call(host.parentElement.children, function (sib) {
        if (sib !== host) host._rrFitRo.observe(sib);
      });
    }
    _busy = true;
    try {
      Array.prototype.forEach.call(host.querySelectorAll('.' + HIDE), function (el) { el.classList.remove(HIDE); });
      if (window.innerWidth <= 700 || !host.offsetParent) { host.style.removeProperty('--dash-panel-h'); return; }
      var minH = parseFloat(getComputedStyle(host).getPropertyValue('--dash-panel-min-h')) || 260;
      // top of the cards as if the page were scrolled to the top — the app
      // scrolls inside its main area, not the window, so add that back too
      var top = host.getBoundingClientRect().top + (window.scrollY || 0);
      for (var sc = host.parentElement; sc && sc !== document.body; sc = sc.parentElement) {
        if (sc.scrollTop) top += sc.scrollTop;
      }
      // v0.9.1931: leave exactly the scroll area's own bottom padding (24px on
      // the main area) — the old fixed 16 left the page 8px too tall, which on
      // its own put a scroll bar on a window where everything fitted.
      var _padB = 16;
      for (var _sp = host.parentElement; _sp && _sp !== document.body; _sp = _sp.parentElement) {
        var _cs = getComputedStyle(_sp);
        if (/(auto|scroll)/.test(_cs.overflowY)) { _padB = (parseFloat(_cs.paddingBottom) || 0) + 2; break; }
      }
      var h = Math.max(minH, Math.floor(window.innerHeight - top - _padB));
      host.style.setProperty('--dash-panel-h', h + 'px');
      Array.prototype.forEach.call(host.querySelectorAll('[id^="dash-panel-body-"]'), function (body) {
        var limit = body.getBoundingClientRect().bottom + 0.5;
        _items(body).forEach(function (el) {
          if (el.getBoundingClientRect().bottom > limit && el.getBoundingClientRect().height > 0) el.classList.add(HIDE);
        });
      });
    } finally { _busy = false; }
  }
  function soon() { clearTimeout(_t); _t = setTimeout(fit, 80); }
  window._dashFitPanels = soon;
  window._dashFitPanelsNow = fit;
  window.addEventListener('resize', soon);
})();
