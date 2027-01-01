// The Rail Roster — app-collection.js
// Extracted from app.js in Session 111 (Round 2 Chunk 15 — FINAL chunk).
//
// Contents:
//   • Item detail page family: showItemDetailPage, showItemDetailPage_edit,
//     _photos, _sell, _forsale
//   • Browse photo flow: openPhotoWizard, addPhotosFromCollection, openPhotoFolder
//   • Owned-item menu: showOwnedItemMenu, _showSpecialOwnedMenu
//   • Collection actions: collectionActionForSale, _checkGroupBeforeForSale,
//     collectionActionSold, _checkSetBeforeAction
//   • Removal + row adjust: removeCollectionItem, _adjustRowsAfterDelete
//   • Sell/list flows: sellFromCollection, listForSaleFromCollection,
//     showPickFromCollectionForSale, _renderPickFsList, _filterPickFs,
//     _pickFsSelect, updateCollectionItem
//   • showItemPanel (the 386-line item panel builder)
//   • Browse-row click family: openISDetail, browseRowClick, showRefItemPopup,
//     addFromBrowse
//   • (v0.9.1764: the item pop-up — _buildItemModal / openItem /
//     fillItemFromBoxRow / closeModal / closeModalOnOverlay / setStatus /
//     _saveItemWrites / saveItem — was DELETED. It could overwrite the wrong
//     copy's whole row, and it could not be opened. The item detail page is
//     now the one editing screen. See the note where it lived.)
//   • _checkWantPartners — partner prompt after want-list save
//
// Depends on globals defined in app.js / other helper files: state,
// _cachePersonalData, buildDashboard, renderBrowse, buildWantPage,
// buildForSalePage, buildSoldPage, buildUpgradePage, sheetsGet/sheetsAppend/
// sheetsUpdate/sheetsDeleteRow, findMaster, findPDKey, vault helpers,
// partner-map helpers, photo/drive helpers, showToast, and many more.

// ── My Collection Detail Popup ──
// Session 115: shared "back from item detail" handler. Restores the
// Browse page to the exact tab + ownership filter the user was on
// before they entered the detail view. Falls back to a clean
// filterOwned() if no captured state exists (first-time visit).
// v0.9.1231 (Brad): "if you are on page 3, click on a item to look at it, then
// hit the back to collection button, it takes you back to page 1."
//
// The page was never LOST — it was never written down. Every route back
// rebuilds the list (filterOwned -> resetFilters -> applyFilters), and each of
// those quite correctly starts the reader at page one. So the page number now
// travels in _lastBrowseState alongside the tab and the filters, and is put
// back LAST, after every rebuild has had its say.
//
// One refinement Brad chose: if he stepped through items with the arrows on
// the detail page, Back lands on the page holding the item he ENDED on, not the
// one he clicked from - arrowing forward into item 60 and being returned to
// page 3, where item 60 is not, would be its own small betrayal. The row
// objects in state.filteredData are the very same objects as in
// state.masterData, so finding it is an identity lookup, not a search.
function _restoreBrowsePage(ls, fromItemPage) {
  if (!ls) return;
  var want = parseInt(ls.page, 10) || 1;
  try {
    // keepplace (2026-11-29): the item-number page pick is only for leaving an ITEM page —
    // _lastDetailIdx is the last item page EVER drawn, so leaving a set / catalog / paper
    // page used to jump to the page of an older item (found by keep_place_tests K11b).
    var i = fromItemPage === false ? -1 : window._lastDetailIdx;
    var rec = (typeof i === 'number' && i >= 0 && state.masterData) ? state.masterData[i] : null;
    if (rec && Array.isArray(state.filteredData)) {
      var pos = state.filteredData.indexOf(rec);
      // Not found is normal and fine - a set row, a catalog, a folded member.
      // Fall back to the page he clicked from rather than guessing.
      if (pos >= 0) want = Math.floor(pos / (state.pageSize || 50)) + 1;
    }
  } catch (e) { /* the saved page is always a safe answer */ }
  if (want > 1 && state.currentPage !== want) {
    state.currentPage = want;
    // renderBrowse pulls this back into range if the list shrank while he was away.
    if (typeof renderBrowse === 'function') renderBrowse();
  }
}

// ── keepplace (2026-11-29, PLAN_2026-11-29_KEEP_MY_PLACE.md) ─────────────────
// Customer Tony (Cyg Van): coming back from an item, the list should keep his
// place and show which item he came from. Every page change scrolls to the top
// (showPage), so the page number alone was kept. THE one owner: rrReturnToRow.
// It runs when My Collection is shown straight after an item page, by EITHER
// road — the "Back to Collection" button (_detailBackToBrowse, below) or the
// device / browser Back (app.js showPage, while a Back press is answered).
//   • the copy = the one the item page being left shows, from THAT page's own
//     history record (app.js rrNavCurCopyInv — the one he ended on if he used
//     the arrows; '' for a set / catalog / sold page, so nothing older is ever
//     brought back — review 2026-11-29, 1), found by INVENTORY ID, never by a
//     position (the row's id is "share-card-<inventory id>", one per copy);
//   • only on the Items tab (another tab's rows are hidden: nothing is paged);
//   • on another page of the list → that page first (browse.js
//     _rrCollPosOfInv, the record each row is drawn from);
//   • scrolled to the middle of the screen, then a short glow (RR_RETURN_ROW
//     in the config file: colour and length; less-motion = a plain tint);
//   • runs ONCE, after the list has finished drawing, trying again for up to
//     about a second; a copy not in the list any more → nothing moves.
var _rrReturnTimer = null;
function _rrReturnRowEl(inv) {
  var els = document.querySelectorAll('#page-browse [id="share-card-' + String(inv).replace(/["\\]/g, '') + '"]');
  for (var i = 0; i < els.length; i++) if (els[i].offsetParent !== null) return els[i];   // the drawn one (table or cards)
  return null;
}
function rrReturnToRow(inv) {
  if (_rrReturnTimer) { clearTimeout(_rrReturnTimer); _rrReturnTimer = null; }
  var C = (typeof RR_RETURN_ROW !== 'undefined') ? RR_RETURN_ROW : null;   // the config file: the one place its values live
  inv = String(inv || '').trim();
  if (!C || !inv) return;
  var tries = 0, paged = false;
  var attempt = function () {
    _rrReturnTimer = null;
    var pg = document.getElementById('page-browse');
    if (!pg || !pg.classList.contains('active') || !(state.filters && state.filters.owned)) return;   // left the list, or not My Collection
    if ((state._browseTab || 'items') !== 'items') return;   // review 2026-11-29 (3): My Sets etc. — the Items rows are hidden; never page them
    var el = _rrReturnRowEl(inv);
    if (!el && !paged && typeof window._rrCollPosOfInv === 'function') {
      paged = true;
      var pos = window._rrCollPosOfInv(inv);
      if (pos >= 0) {
        var want = Math.floor(pos / (state.pageSize || 50)) + 1;
        if (want !== state.currentPage && typeof renderBrowse === 'function') { state.currentPage = want; renderBrowse(); }
        el = _rrReturnRowEl(inv);
      } else {
        return;   // not in this list (sold, removed, filtered out): nothing moves
      }
    }
    if (!el) {
      if (++tries < C.tries) _rrReturnTimer = setTimeout(attempt, C.everyMs);
      return;
    }
    try { el.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) {} }
    el.style.setProperty('--rr-return-color', C.color);
    el.style.setProperty('--rr-return-ms', C.flashMs + 'ms');
    el.classList.remove('rr-return-flash');
    void el.offsetWidth;   // restart the glow if it was still on
    el.classList.add('rr-return-flash');
    setTimeout(function () { el.classList.remove('rr-return-flash'); }, C.flashMs);
  };
  _rrReturnTimer = setTimeout(attempt, 0);   // after every rebuild the return does (filters, tab, page) has run
}
window.rrReturnToRow = rrReturnToRow;

function _detailBackToBrowse() {
  // keepplace: asked FIRST, while this item page's own record is still current — it
  // waits (setTimeout 0) until the rebuilds below have run
  rrReturnToRow(typeof rrNavCurCopyInv === 'function' ? rrNavCurCopyInv() : '');
  var _leftItemPage = (typeof rrNavCurKind !== 'function') || rrNavCurKind() === 'item';   // read before showPage clears the record
  showPage('browse');
  var ls = window._lastBrowseState;
  if (ls) {
    delete window._lastBrowseState;
    if (ls.owned) {
      // Reapply collection view, then jump to the saved tab
      if (typeof filterOwned === 'function') filterOwned();
      // v0.9.801: the chip bar's source of truth is the hidden #filter-type
      // SELECT (v0.9.1711: #filter-road no longer exists) — v0.9.798 restored state only, so the list was
      // filtered while the chips said "All Types" (ghost filter). Restore the
      // SELECTS, then let applyFilters recompute state from them.
      if (ls.filters && state.filters) {
        var _ft = document.getElementById('filter-type');
        if (_ft) _ft.value = ls.filters.type || '';
        Object.assign(state.filters, ls.filters, { owned: true });
        if (typeof applyFilters === 'function') applyFilters();
        else if (typeof renderBrowse === 'function') renderBrowse();
      }
      if (ls.tab && ls.tab !== 'items' && typeof renderBrowseTab === 'function') {
        state._browseTab = ls.tab;
        renderBrowseTab(ls.tab);
      }
    } else {
      // Master browse — restore type / road / search filters too
      if (state.filters) {
        state.filters.owned = false;
        state.filters.type   = ls.filterType || '';
        state.filters.road   = ls.filterRoad || '';
        state.filters.search = ls.search     || '';
      }
      if (typeof renderBrowse === 'function') renderBrowse();
      if (ls.tab && typeof renderBrowseTab === 'function') {
        state._browseTab = ls.tab;
        renderBrowseTab(ls.tab);
      }
    }
    // LAST, on purpose: everything above rebuilds the list, and every rebuild
    // resets the reader to page one.
    _restoreBrowsePage(ls, _leftItemPage);
  } else if (typeof filterOwned === 'function') {
    filterOwned();
  }
}
window._detailBackToBrowse = _detailBackToBrowse;

// ── Generic Non-Item Detail Page (Session 116) ─────────────────────
// Renders the same layout as showItemDetailPage, but config-driven so
// every non-Items tab (Sets, Catalogs, Mockups, Paper, Other, Science,
// Construction, IS, Service Tools) gets a consistent detail view.
//
// Inputs:
//   type — one of the keys in NON_ITEM_DETAIL_CONFIG
//   key  — the bucket key for that record (e.g. mySetsData[key])
//
// What it renders:
//   • Header: Back button + title + subtitle + type badge + ✓ IN COLLECTION
//   • Action toolbar: Update Info, Record Sale, List for Sale,
//                     Add to Upgrade, Remove
//   • Details card: fields() from config + Notes block
//   • Photos card: reads photoFolder() and shows Drive thumbnails
//
// Update Info, photo upload, and edit are handled by:
//   _nonItemDetailEdit(type, key)   — opens edit modal (Phase 2)
//   _nonItemDetailPhotos(type, key) — opens photo upload (uses Drive folder)
function showNonItemDetailPage(type, key) {
  var cfg = (window.NON_ITEM_DETAIL_CONFIG || {})[type];
  if (!cfg) {
    if (typeof showToast === 'function') showToast('Detail view not configured for ' + type, 3000, true);
    return;
  }
  // Resolve entry from bucketPath like 'ephemeraData.catalogs'
  var bucket = state;
  var bucketKey = '';
  cfg.bucketPath.split('.').forEach(function(seg) {
    bucket = bucket && bucket[seg];
    bucketKey = seg;
  });
  if (!bucket || !bucket[key]) {
    if (typeof showToast === 'function') showToast('Record not found', 3000, true);
    return;
  }
  var entry = bucket[key];

  // Capture browse state so Back returns to the right tab + filters
  if (window._detailReturn !== 'tools') {
    window._lastBrowseState = {
      tab:        state._browseTab || 'items',
      owned:      !!state.filters.owned,
      filterType: state.filters.type || '',
      filterRoad: state.filters.road || '',
      search:     state.filters.search || '',
      page:       state.currentPage || 1,             // v0.9.1231 (Brad): come back to the page you left
      filters:    Object.assign({}, state.filters),   // v0.9.798: FULL snapshot (mfr/scale/era chips too)
    };
  }

  if (typeof rrNavItem === 'function') rrNavItem({ k: 'non', type: type, key: key });   // 2026-11-11 (backtruth): this page's history step says WHICH record
  showPage('itemdetail');
  var container = document.getElementById('item-detail-content');
  if (!container) return;

  // Pull data via config
  var pageTitle = cfg.pageTitle(entry) || '—';
  var subtitle  = cfg.subtitle(entry)  || '';
  var typeBadge = cfg.typeBadge(entry) || '';
  var year      = cfg.year(entry)      || '';
  var fields    = (cfg.fields(entry) || []).filter(function(f) { return f.val != null && f.val !== ''; });
  var notes     = cfg.notes(entry) || '';
  var photoLink = cfg.photoFolder(entry) || '';

  // Phase 3: For Sale state lookup is by THIS copy's inventoryId.
  // state.forSaleData is keyed by inventoryId, so a direct lookup works.
  var _ndInvId    = entry && entry.inventoryId ? entry.inventoryId : '';
  var fsEntry     = _ndInvId ? state.forSaleData[_ndInvId] : null;
  var isForSale   = !!fsEntry;
  var fsPrice     = fsEntry ? _currencySymbol() + parseFloat(fsEntry.askingPrice || 0).toLocaleString() : '';

  // Condition pip
  var cond      = entry.condition ? parseInt(entry.condition) : null;
  var condClass = cond >= 9 ? 'cond-9' : cond >= 7 ? 'cond-7' : cond >= 5 ? 'cond-5' : cond ? 'cond-low' : '';

  var typeArg = "'" + String(type).replace(/'/g, "\\'") + "'";
  var keyArg  = "'" + String(key).replace(/'/g, "\\'") + "'";

  // Back button (mirror Items' tools-flow handling)
  var fromTools = window._detailReturn === 'tools';
  var fromDash  = window._detailReturn === 'dashboard';   // v0.9.845 (Brad)
  // 2026-11-08 (mysets, review): opened from My Sets, Back returns to My Sets
  // (_detailBackToBrowse restores the tab) — so the button says so.
  var fromMySets = !fromTools && !fromDash && !!(window._lastBrowseState && window._lastBrowseState.owned && window._lastBrowseState.tab === 'sets');
  var backLabel = fromTools ? 'Back to Collection Tools' : fromDash ? 'Back to Dashboard'
                : (fromMySets && typeof RR_OWN_SETS !== 'undefined') ? RR_OWN_SETS.pageBack : 'Back to Collection';
  var backFn    = fromTools ? 'delete window._detailReturn;showPage(&apos;tools&apos;);buildToolsPage()'
                : fromDash  ? 'delete window._detailReturn;showPage(&apos;dashboard&apos;);if(typeof buildDashboard===&apos;function&apos;)buildDashboard()'
                : '_detailBackToBrowse()';

  // ── HEADER ──
  var html = ''
    + '<div style="margin-bottom:1.5rem">'
    // v0.9.1155: same prev/next row as the item detail page — sets, catalogs,
    // paper items and the rest step through their list too.
    +   '<div id="rr-detail-nav" style="display:flex;align-items:center;gap:0.75rem;margin-bottom:0.75rem;flex-wrap:wrap">'
    +   '<button onclick="' + backFn + '" style="background:none;border:none;color:var(--t-link);font-family:var(--font-body);font-size:1.1rem;font-weight:700;cursor:pointer;padding:0;display:flex;align-items:center;gap:0.4rem">'
    +     '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>'
    +     backLabel
    +   '</button>'
    +   (typeof rrDetailNavHtml === 'function' ? rrDetailNavHtml() : '')
    +   '</div>'
    +   '<div style="display:flex;align-items:flex-start;gap:1rem;flex-wrap:wrap">'
    +     '<div style="flex:1;min-width:0">'
    +       '<div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.25rem">'
    +         '<span style="font-family:var(--font-head);font-size:1.6rem;color:var(--t-accent);letter-spacing:0.03em">' + rrEsc(pageTitle) + '</span>'
    +         (isForSale ? '<span style="font-size:1rem;color:var(--gold);font-family:var(--font-head);letter-spacing:0.02em">— on the sale list for ' + fsPrice + '</span>' : '')
    +         (typeBadge ? '<span class="tag">' + rrEsc(typeBadge) + '</span>' : '')
    +         (year ? '<span style="font-size:0.82rem;color:var(--text-dim)">' + rrEsc(year) + '</span>' : '')
    +       '</div>'
    +       (subtitle ? '<div style="font-size:1.05rem;color:var(--text);margin-bottom:0.2rem">' + rrEsc(subtitle) + '</div>' : '')
    +     '</div>'
    +     '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:0.4rem;flex-shrink:0">'
    +       '<span class="owned-badge ' + (isForSale ? 'forsale' : 'yes') + '" style="font-size:0.85rem">' + (isForSale ? '🏷️ For Sale' : '✓ In Collection') + '</span>'
    +       (cond ? '<span style="font-size:0.85rem"><span class="condition-pip ' + condClass + '"></span> ' + cond + '/10</span>' : '')
    +     '</div>'
    +   '</div>'
    + '</div>';

  // ── ACTION TOOLBAR ──
  // 2026-12-08 (itempagetidy): the same layout as the item page — Update Info/Pictures,
  // then the two drop-downs (RR_ITEM_MENUS, config.js); every button kept, in its menu.
  html += '<div class="rr-detail-actions rr-act-v2">';
  html +=   '<button onclick="_nonItemDetailEdit(' + typeArg + ',' + keyArg + ')" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #2980b9;background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 10%, var(--bg-card));color:var(--t-link);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">'
       +     '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>'
       +     'Update Info/Pictures'
       +   '</button>';
  html += rrItemMenuTogglesHtml();
  html += '<div class="rr-act-pool" data-rr-pool="sell" hidden>';
  html +=   '<button id="detail-record-sale" onclick="_collectionSold(' + typeArg + ',' + keyArg + ')" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #2ecc71;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 10%, var(--bg-card));color:var(--t-green);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">'
       +     '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>'
       +     'Record Sale'
       +   '</button>';
  if (!isForSale) {
    html += '<button id="detail-list-sale" onclick="_collectionForSale(' + typeArg + ',' + keyArg + ')" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #e67e22;background:var(--bg-card);background:color-mix(in srgb, rgb(230,126,34) 10%, var(--bg-card));color:var(--t-orange);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">'
         +   '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>'
         +   'List for Sale'
         + '</button>';
  }
  html +=   '<button id="detail-upgrade" onclick="_collectionUpgrade(' + typeArg + ',' + keyArg + ')" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #8b5cf6;background:var(--bg-card);background:color-mix(in srgb, rgb(139,92,246) 10%, var(--bg-card));color:var(--t-purple);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">'
       +     '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 19V5M5 12l7-7 7 7"/></svg>'
       +     'Add to Upgrade List'
       +   '</button>';
  html += '</div>';
  html += '<div class="rr-act-pool" data-rr-pool="manage" hidden>';
  if (typeof rrMoveBtnHtml === 'function') html += rrMoveBtnHtml(entry);   // v0.9.2077: '' unless this copy is a My Collection row and moving is on
  html +=   '<button id="detail-remove-item" onclick="_collectionRemove(' + typeArg + ',' + keyArg + ',&apos;page&apos;)" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text-dim);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">'
       +     '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/></svg>'
       +     'Remove from Collection'
       +   '</button>';
  html += '</div>';
  html += '</div>';

  // ── DETAILS CARD ──
  html += '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:1.25rem;margin-bottom:1.5rem">'
       +    '<div style="font-family:var(--font-head);font-size:0.72rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--accent2);margin-bottom:0.75rem">Details</div>';
  if (fields.length) {
    html += '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:0.6rem 1.5rem">'
         + fields.map(function(d) {
             return '<div style="display:flex;justify-content:space-between;padding:0.35rem 0;border-bottom:1px solid var(--border)">'
                  +   '<span style="font-size:0.78rem;color:var(--text-dim);font-weight:600">' + rrEsc(d.label) + '</span>'
                  +   '<span style="font-size:0.85rem;color:var(--text);text-align:right">' + rrEsc(d.val) + '</span>'
                  + '</div>';
           }).join('')
         + '</div>';
  } else {
    html += '<div style="color:var(--text-dim);font-size:0.85rem">No details recorded yet — use Update Info to fill them in.</div>';
  }
  if (notes) {
    html += '<div style="margin-top:0.75rem;padding-top:0.75rem;border-top:1px solid var(--border)">'
         +   '<div style="font-size:0.78rem;color:var(--text-dim);font-weight:600;margin-bottom:0.3rem">Notes</div>'
         +   '<div style="font-size:0.85rem;color:var(--text);line-height:1.6;white-space:pre-wrap;word-break:break-word">' + rrEsc(notes) + '</div>'
         + '</div>';
  }
  html += '</div>';

  // ── PIECES CARD (sets only) — 2026-11-03, PLAN_2026-11-03_GROUP_EXISTING.md ──
  // The items carrying this set's Group ID, each tappable, and the button that
  // puts an item already owned into the set. (The set page never listed its
  // pieces before — they were only visible from each piece's own page.)
  if (type === 'sets' && typeof rrSetPiecesCardHtml === 'function') html += rrSetPiecesCardHtml(entry, key);

  // ── PHOTOS CARD ──
  html += '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:1.25rem">'
       +    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem">'
       +      '<div style="font-family:var(--font-head);font-size:0.72rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--accent2)">Photos</div>'
       +      (photoLink ? '<a class="rr-photo-folder-link" href="' + photoLink + '" target="_blank" rel="noopener" style="font-size:0.75rem;color:var(--accent2);text-decoration:none">Open Drive Folder ↗</a>' : '')
       +    '</div>'
       +    '<div id="ni-detail-photos" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:0.75rem;min-height:80px">'
       +      (photoLink
              ? '<div style="grid-column:1/-1;text-align:center;padding:1rem;color:var(--text-dim);font-size:0.82rem"><div class="spinner" style="margin:0 auto 0.5rem;width:20px;height:20px;border-width:2px"></div>Loading photos...</div>'
              : '<div style="grid-column:1/-1;text-align:center;padding:2rem 1rem;color:var(--text-dim)">'
                + '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" opacity="0.3" style="margin:0 auto 0.5rem;display:block"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>'
                + '<div style="font-size:0.85rem;margin-bottom:0.5rem">No photos uploaded yet</div>'
                + '<button onclick="_nonItemDetailPhotos(' + typeArg + ',' + keyArg + ')" style="padding:0.4rem 0.8rem;border-radius:7px;border:1.5px solid var(--gold);background:var(--bg-card);background:color-mix(in srgb, rgb(212,168,67) 8%, var(--bg-card));color:var(--gold);font-family:var(--font-body);font-size:0.78rem;cursor:pointer;font-weight:600">Add Photos</button>'
                + '</div>')
       +    '</div>'
       + '</div>';

  container.innerHTML = html;

  // Async-load Drive thumbnails when a photo folder URL is set
  if (photoLink && typeof driveGetFolderPhotos === 'function') {
    driveGetFolderPhotos(photoLink).then(function(photos) {
      var el = document.getElementById('ni-detail-photos');
      if (!el) return;
      if (!photos || photos.length === 0) {
        el.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:2rem 1rem;color:var(--text-dim)">'
          + '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" opacity="0.3" style="margin:0 auto 0.5rem;display:block"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>'
          + '<div style="font-size:0.85rem;margin-bottom:0.5rem">No photos in folder</div>'
          + '<button onclick="_nonItemDetailPhotos(' + typeArg + ',' + keyArg + ')" style="padding:0.4rem 0.8rem;border-radius:7px;border:1.5px solid var(--gold);background:var(--bg-card);background:color-mix(in srgb, rgb(212,168,67) 8%, var(--bg-card));color:var(--gold);font-family:var(--font-body);font-size:0.78rem;cursor:pointer;font-weight:600">Add Photos</button>'
          + '</div>';
        return;
      }
      var _nflEsc = String(photoLink || '').replace(/'/g, "\\'");
      el.innerHTML = photos.map(function(p) {
        var _npn = (p.name||'').replace(/'/g,"\\'");
        return '<div style="position:relative">'
          + '<a ' + rrPhotoLinkAttrs(p.id, p.name) + ' style="display:block;border-radius:8px;overflow:hidden;background:var(--surface2);aspect-ratio:1;position:relative">'   // photoview: opens in the app, not in Google Drive
          + '<img id="nip-' + p.id + '" style="width:100%;height:100%;object-fit:cover;border-radius:8px;transition:opacity 0.3s" alt="' + (p.name||'Photo') + '">'
          + '<div style="position:absolute;bottom:0;left:0;right:0;background:linear-gradient(transparent,rgba(0,0,0,0.6));padding:0.3rem 0.5rem">'
          + '<div style="font-size:0.65rem;color:#fff;font-family:var(--font-head);letter-spacing:0.05em;text-transform:uppercase">' + (p.name||'').replace(/\.[^.]+$/,'') + '</div>'
          + '</div></a>'
          // v0.9.838 (Brad): rotate/crop on paper/catalog photos too — same
          // shared editor as train-item photos.
          + '<button class="rr-tap" onclick="event.preventDefault();event.stopPropagation();_detailPhotoEdit(\'' + p.id + '\',\'' + _npn + '\',\'' + _nflEsc + '\')" title="Rotate / crop this photo" style="position:absolute;top:4px;right:4px;z-index:2;width:26px;height:26px;border-radius:6px;border:none;background:rgba(0,0,0,0.55);color:#fff;font-size:0.8rem;cursor:pointer;line-height:1">\u2702</button>'
          + '</div>';
      }).join('');
      photos.forEach(function(p) {
        var imgEl = document.getElementById('nip-' + p.id);
        if (imgEl && typeof loadDriveThumb === 'function') loadDriveThumb(p.id, imgEl, imgEl.parentElement);
      });
    }).catch(function(e) {
      console.warn('Non-item photo gallery load:', e);
      var el = document.getElementById('ni-detail-photos');
      if (el) el.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:1rem;color:var(--text-dim);font-size:0.82rem">Could not load photos</div>';
    });
  }
}
window.showNonItemDetailPage = showNonItemDetailPage;

// ── Generic Update Info Modal (Session 116) ────────────────────────
// Renders an edit form driven by cfg.editFields, gathers new values,
// rebuilds the full row from cfg.rowSchema (so non-editable columns
// like photoLink are preserved untouched), writes the row to the
// user's Google Sheet, updates state, and re-renders the detail page.
//
// Locked fields render as a styled-disabled input — Brad's preference
// is to lock the item number / catalog ID so changes don't orphan
// existing Sheet rows.
function _nonItemDetailEdit(type, key) {
  // Service Tools share the regular Items code path, so delegate to
  // the existing showItemPanel / updateCollectionItem flow rather
  // than the generic non-item modal. That keeps box/item photos,
  // partner item handling, and inventory ID logic working correctly.
  if (type === 'service') {
    var pd = state.personalData ? state.personalData[key] : null;
    if (!pd) { if (typeof showToast === 'function') showToast('Service tool not found', 3000, true); return; }
    var master = typeof findMaster === 'function' ? findMaster(pd.itemNum, null, pd) : null;
    var masterIdx = master && state.masterData ? _masterIdxOf(master) : -1;
    // Audit fix #1 (Session 116): if the master row isn't loaded
    // (e.g. a different era is selected), updateCollectionItem(-1, ...)
    // would silently misbehave. Toast and bail instead.
    if (!master || masterIdx < 0) {
      if (typeof showToast === 'function') showToast('Switch to the Postwar era to edit this Service Tool — its catalog row isn\'t loaded.', 4500, true);
      return;
    }
    if (typeof updateCollectionItem === 'function') {
      updateCollectionItem(masterIdx, key);
      return;
    }
  }

  var cfg = (window.NON_ITEM_DETAIL_CONFIG || {})[type];
  if (!cfg || !cfg.editFields) {
    if (typeof showToast === 'function') showToast('Edit not configured for this type yet.', 3500);
    return;
  }
  // Resolve entry from bucketPath
  var bucket = state;
  cfg.bucketPath.split('.').forEach(function(seg) { bucket = bucket && bucket[seg]; });
  var entry = bucket ? bucket[key] : null;
  if (!entry) {
    if (typeof showToast === 'function') showToast('Record not found.', 3000, true);
    return;
  }
  var _editFields = typeof cfg.editFields === 'function' ? cfg.editFields(entry) : (cfg.editFields || []);
  if (!_editFields.length) { showToast('Edit not configured for this type yet.', 3500); return; }

  // Build the modal
  var ov = document.createElement('div');
  ov.id = '_ni-edit-modal';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:10010;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  bindOverlayClose(ov, function() { ov.remove(); });

  var box = document.createElement('div');
  box.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:520px;width:100%;max-height:85vh;max-height:85dvh;overflow-y:auto;padding:1.5rem;position:relative';

  var hdr = document.createElement('div');
  hdr.style.cssText = 'font-family:var(--font-head);font-size:1.05rem;color:var(--t-accent);margin-bottom:0.25rem';
  hdr.textContent = 'Update ' + (cfg.label || 'Item') + ' Info';
  box.appendChild(hdr);

  var sub = document.createElement('div');
  sub.style.cssText = 'font-size:0.85rem;color:var(--text-mid);margin-bottom:1.25rem';
  sub.textContent = (cfg.itemNumDisplay(entry) || '') + (entry.title ? (' — ' + entry.title) : '');
  box.appendChild(sub);

  // Render an input for each editField
  var inputsByKey = {};
  _editFields.forEach(function(f) {
    var wrap = document.createElement('div');
    wrap.style.cssText = 'margin-bottom:0.85rem';

    var lbl = document.createElement('label');
    lbl.style.cssText = 'display:block;font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.25rem;font-weight:600';
    lbl.textContent = f.label + (f.locked ? '  (locked)' : '');
    wrap.appendChild(lbl);

    var current = entry[f.key];
    if (current == null) current = '';
    var inp;

    if (f.type === 'textarea') {
      inp = document.createElement('textarea');
      inp.rows = 3;
      inp.value = String(current);
      inp.style.cssText = 'width:100%;padding:0.55rem 0.7rem;border-radius:7px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;box-sizing:border-box;resize:vertical';
    } else if (f.type === 'select') {
      inp = document.createElement('select');
      inp.style.cssText = 'width:100%;padding:0.55rem 0.7rem;border-radius:7px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;box-sizing:border-box';
      // Allow blank option
      var opt0 = document.createElement('option');
      opt0.value = ''; opt0.textContent = '— select —';
      inp.appendChild(opt0);
      (f.options || []).forEach(function(o) {
        var opt = document.createElement('option');
        opt.value = o; opt.textContent = o;
        if (String(current) === o) opt.selected = true;
        inp.appendChild(opt);
      });
    } else if (f.type === 'yesno') {
      inp = document.createElement('select');
      inp.style.cssText = 'width:100%;padding:0.55rem 0.7rem;border-radius:7px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;box-sizing:border-box';
      ['','Yes','No'].forEach(function(v) {
        var opt = document.createElement('option');
        opt.value = v; opt.textContent = v || '— select —';
        if (String(current) === v) opt.selected = true;
        inp.appendChild(opt);
      });
    } else {
      inp = document.createElement('input');
      inp.value = String(current);
      if (f.type === 'number') {
        inp.type = 'number';
        if (f.min != null) inp.min = f.min;
        if (f.max != null) inp.max = f.max;
        if (f.step != null) inp.step = f.step;
      } else if (f.type === 'money') {
        inp.type = 'number'; inp.step = '0.01'; inp.min = '0';
      } else if (f.type === 'date') {
        inp.type = 'date';
      } else {
        inp.type = 'text';
      }
      inp.style.cssText = 'width:100%;padding:0.55rem 0.7rem;border-radius:7px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;box-sizing:border-box';
    }

    if (f.locked) {
      inp.disabled = true;
      inp.style.opacity = '0.55';
      inp.style.cursor = 'not-allowed';
      inp.style.background = 'var(--surface2)';
    }

    inputsByKey[f.key] = inp;
    wrap.appendChild(inp);
    box.appendChild(wrap);
  });

  // Buttons
  var btnRow = document.createElement('div');
  btnRow.style.cssText = 'display:flex;gap:0.5rem;justify-content:flex-end;margin-top:1.25rem;border-top:1px solid var(--border);padding-top:1rem';

  var cancelBtn = document.createElement('button');
  cancelBtn.textContent = 'Cancel';
  cancelBtn.style.cssText = 'padding:0.55rem 1rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text-mid);font-family:var(--font-body);font-size:0.85rem;cursor:pointer;font-weight:600';
  cancelBtn.onclick = function() { ov.remove(); };

  var saveBtn = document.createElement('button');
  saveBtn.textContent = 'Save Changes';
  saveBtn.style.cssText = 'padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid #2980b9;background:#2980b9;color:#fff;font-family:var(--font-body);font-size:0.88rem;cursor:pointer;font-weight:700';
  saveBtn.onclick = function() {
    if (saveBtn._busy) return;
    saveBtn._busy = true;
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving…';
    _saveNonItemEdit(type, key, entry, cfg, inputsByKey)
      .then(function() {
        ov.remove();
        if (typeof showToast === 'function') showToast('✓ Changes saved');
        // Re-render the detail page so the user sees their edits
        if (typeof showNonItemDetailPage === 'function') showNonItemDetailPage(type, key);
      })
      .catch(function(err) {
        console.error('non-item edit save failed:', err);
        saveBtn._busy = false;
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Changes';
        // v0.9.1979 (Brad, "issue 6"): a lapsed sign-in never puts the sign-in
        // screen over the app — one wording (rrSaveError), the write kept by the
        // outbox, the renewal keeps going.
        if (typeof showToast === 'function') showToast(rrSaveError(err, 'your change'), 4500, true);
        try { if (rrIsSignInError(err) && typeof rrEnsureFreshToken === 'function') rrEnsureFreshToken('save'); } catch (_se) {}
      });
  };

  btnRow.appendChild(cancelBtn);
  btnRow.appendChild(saveBtn);
  box.appendChild(btnRow);

  ov.appendChild(box);
  document.body.appendChild(ov);
  if (window.BackStack && BackStack.wire) BackStack.wire(ov); // v0.9.806 TODO-012: device Back closes this pop-up
}
window._nonItemDetailEdit = _nonItemDetailEdit;

// Internal helper: gather form values, update entry in state, rebuild
// the full Sheet row using cfg.rowSchema, write it via sheetsUpdate.
async function _saveNonItemEdit(type, key, entry, cfg, inputsByKey) {
  if (!cfg.rowSchema || !cfg.sheetTab) {
    throw new Error('Sheet row schema missing for ' + type);
  }
  // Apply input values onto entry (skip locked fields — they retain
  // their existing value since the input is disabled).
  var _ef = typeof cfg.editFields === 'function' ? cfg.editFields(entry) : (cfg.editFields || []);
  _ef.forEach(function(f) {
    if (f.locked) return;
    var inp = inputsByKey[f.key];
    if (!inp) return;
    var val = inp.value == null ? '' : String(inp.value).trim();
    entry[f.key] = val;
  });
  // Recompute derived fields where the renderer expects them
  if (type === 'catalogs') {
    entry.title = [entry.year, entry.catType, 'Catalog'].filter(Boolean).join(' ');
  }

  // Rebuild the full row from rowSchema (preserves non-editable cols).
  // Some keys (e.g. Sets' quickEntry) are stored as booleans in state
  // but written as Yes/No strings in the sheet — boolToYesNo flag.
  var rowVals = cfg.rowSchema.map(function(c) {
    var v = entry[c.key];
    if (c.boolToYesNo) {
      v = v ? 'Yes' : (v === false || v === '' ? 'No' : (v || ''));
    }
    return v == null ? '' : v;
  });

  // Compute range. cfg.rowSchema[0].col → first column,
  // cfg.rowSchema[last].col → last.
  var firstCol = cfg.rowSchema[0].col;
  var lastCol  = cfg.rowSchema[cfg.rowSchema.length - 1].col;
  var rowNum   = entry.row;
  if (!rowNum || typeof rowNum !== 'number') {
    throw new Error('Row number missing on entry — cannot save');
  }
  var range = cfg.sheetTab + '!' + firstCol + rowNum + ':' + lastCol + rowNum;

  if (typeof sheetsUpdate !== 'function') throw new Error('sheetsUpdate unavailable');
  await sheetsUpdate(state.personalSheetId, range, [rowVals]);

  // Refresh local cache so other views pick up the change
  if (typeof _cachePersonalData === 'function') _cachePersonalData();
}
window._saveNonItemEdit = _saveNonItemEdit;

// ── Generic Photo Upload Modal (Session 116, Commit 7) ─────────────
// Renders a slot per cfg.photoViews(entry). Each slot lets the user
// pick a single image. On Save the modal:
//   1. Ensures the type's root folder exists under the user's vault
//      (e.g. "Catalog Photos") — creates it on first use.
//   2. Ensures the per-record subfolder exists (e.g.
//      "Catalog Photos/8055-CON/") — creates on first use.
//   3. Uploads each chosen file with a deterministic name like
//      "8055-CON FRONT.jpg" so the gallery can label it later.
//   4. Saves the folder URL into entry.photoLink (and writes it to
//      the user's Sheet so it persists across reloads).
//   5. Re-renders the detail page so the new photos appear.
function _nonItemDetailPhotos(type, key) {
  // Service Tools delegate to the existing item photo flow.
  if (type === 'service') {
    var pdSvc = state.personalData ? state.personalData[key] : null;
    if (!pdSvc) { if (typeof showToast === 'function') showToast('Service tool not found', 3000, true); return; }
    var masterSvc = typeof findMaster === 'function' ? findMaster(pdSvc.itemNum, null, pdSvc) : null;
    var masterIdxSvc = masterSvc && state.masterData ? _masterIdxOf(masterSvc) : -1;
    // Audit fix #1: bail with a helpful toast if the master row isn't
    // loaded (era not selected) instead of falling through with -1.
    if (!masterSvc || masterIdxSvc < 0) {
      if (typeof showToast === 'function') showToast('Switch to the Postwar era to add photos for this Service Tool — its catalog row isn\'t loaded.', 4500, true);
      return;
    }
    if (typeof showItemPanel === 'function') {
      showItemPanel(masterIdxSvc, key, 'edit');
      return;
    }
  }

  var cfg = (window.NON_ITEM_DETAIL_CONFIG || {})[type];
  if (!cfg || typeof cfg.photoViews !== 'function') {
    if (typeof showToast === 'function') showToast('Photo upload not configured for this type yet.', 3500);
    return;
  }
  var bucket = state;
  cfg.bucketPath.split('.').forEach(function(seg) { bucket = bucket && bucket[seg]; });
  var entry = bucket ? bucket[key] : null;
  if (!entry) { if (typeof showToast === 'function') showToast('Record not found.', 3000, true); return; }

  var views = cfg.photoViews(entry) || [];
  if (!views.length) {
    if (typeof showToast === 'function') showToast('No photo slots configured for this type.', 3500);
    return;
  }

  // Build modal
  var ov = document.createElement('div');
  ov.id = '_ni-photos-modal';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:10010;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  bindOverlayClose(ov, function() { if (!ov._uploading) ov.remove(); });

  var box = document.createElement('div');
  box.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:560px;width:100%;max-height:85vh;max-height:85dvh;overflow-y:auto;padding:1.5rem;position:relative';

  var hdr = document.createElement('div');
  hdr.style.cssText = 'font-family:var(--font-head);font-size:1.05rem;color:var(--t-accent);margin-bottom:0.25rem';
  hdr.textContent = 'Add Photos — ' + (cfg.label || 'Item');
  box.appendChild(hdr);

  var sub = document.createElement('div');
  sub.style.cssText = 'font-size:0.85rem;color:var(--text-mid);margin-bottom:1rem';
  sub.textContent = (cfg.itemNumDisplay(entry) || '') + (entry.title ? (' — ' + entry.title) : '');
  box.appendChild(sub);

  var hint = document.createElement('div');
  hint.style.cssText = 'font-size:0.78rem;color:var(--text-dim);margin-bottom:1rem;line-height:1.5';
  hint.innerHTML = 'Pick a file for each slot you want to upload. You can leave slots empty and come back to add more later. Photos save to <strong>' + cfg.photoRootName + '/' + (cfg.photoFolderName(entry) || '') + '/</strong> in your Drive.';
  box.appendChild(hint);

  // Audit fix #2 (Session 116): when a user opens Add Photos on a Set
  // and the master setData hasn't been loaded for the relevant era,
  // photoViews falls back to just the Set Box slot. Without a banner,
  // the user thinks that's all they can upload. Surface a warning so
  // they can switch eras first if they want item-level slots too.
  if (type === 'sets' && window.state && Array.isArray(state.setData)) {
    var masterFound = state.setData.some(function(s) {
      return s.setNum === entry.setNum && (!entry.year || !s.year || s.year === entry.year);
    });
    if (!masterFound) {
      var warn = document.createElement('div');
      warn.style.cssText = 'font-size:0.8rem;background:rgba(230,126,34,0.1);border:1px solid #e67e22;color:var(--t-orange);border-radius:8px;padding:0.6rem 0.8rem;margin-bottom:1rem;line-height:1.5';
      warn.innerHTML = '⚠️ Only the Set Box slot is available. Switch to the era this set belongs to (likely Postwar) and re-open Add Photos to see item slots for each piece.';
      box.appendChild(warn);
    }
  }

  // Build a row per view slot
  var fileInputsByView = {};
  views.forEach(function(v) {
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:0.75rem;padding:0.6rem 0;border-bottom:1px solid var(--border)';

    var lblWrap = document.createElement('div');
    lblWrap.style.cssText = 'flex:0 0 140px;font-size:0.82rem;color:var(--text);font-weight:600';
    lblWrap.textContent = v.label;
    row.appendChild(lblWrap);

    var fi = document.createElement('input');
    fi.type = 'file';
    fi.accept = 'image/*';
    fi.style.cssText = 'flex:1;font-size:0.82rem;color:var(--text-mid)';
    row.appendChild(fi);

    // v0.9.808 (TODO-008/012): crop-first — picking a photo opens the cropper
    // right away; Apply swaps the cropped file into the slot, Cancel keeps the
    // full photo. Same flow as the wizard and contact cards.
    fi.addEventListener('change', function () {
      if (!fi.files || !fi.files.length) return;
      if (typeof window._cropFirst !== 'function' || typeof DataTransfer === 'undefined') return;
      var orig = fi.files[0];
      // v0.9.1872: through the ONE crop-first helper, like every other photo
      // pick — so the cropped File carries its original and the upload keeps
      // it (drive.js). Cancel hands the full photo back, as picked.
      window._cropFirst(orig, function (f) {
        if (!f || f === orig) return;
        try {
          var dt = new DataTransfer(); dt.items.add(f);
          fi.files = dt.files;   // programmatic set — does NOT re-fire change
          // DataTransfer re-wraps the File: carry the original across by hand.
          try { if (f._rrOriginal && fi.files[0]) { fi.files[0]._rrOriginal = f._rrOriginal; fi.files[0]._rrCropBox = f._rrCropBox || null; } } catch (eK) {}
        } catch (e) { console.warn('[ni-photos crop]', e); }
      });
    });

    // 2026-11-01: 📋 Paste beside each slot's file box (config.js rrPasteInto → this box's own change)
    var pb = document.createElement('button');
    pb.type = 'button'; pb.className = 'rr-paste-btn';
    pb.style.cssText = 'flex:0 0 auto;padding:0.3rem 0.7rem;border-radius:7px;border:1.5px dashed var(--border);background:var(--surface);color:var(--text-mid);font-family:var(--font-body);font-size:0.8rem;cursor:pointer';
    pb.textContent = RR_PASTE.icon + ' ' + RR_PASTE.short;
    pb.onclick = function () { rrPasteInto(fi); };
    row.appendChild(pb);
    fileInputsByView[v.key] = fi;
    box.appendChild(row);
  });

  var status = document.createElement('div');
  status.id = '_ni-photos-status';
  status.style.cssText = 'font-size:0.82rem;color:var(--text-dim);margin-top:1rem;min-height:1.2em';
  box.appendChild(status);

  var btnRow = document.createElement('div');
  btnRow.style.cssText = 'display:flex;gap:0.5rem;justify-content:flex-end;margin-top:1rem;border-top:1px solid var(--border);padding-top:1rem';

  var cancelBtn = document.createElement('button');
  cancelBtn.textContent = 'Cancel';
  cancelBtn.style.cssText = 'padding:0.55rem 1rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text-mid);font-family:var(--font-body);font-size:0.85rem;cursor:pointer;font-weight:600';
  cancelBtn.onclick = function() { if (!ov._uploading) ov.remove(); };

  var saveBtn = document.createElement('button');
  saveBtn.textContent = 'Upload Photos';
  saveBtn.style.cssText = 'padding:0.55rem 1.1rem;border-radius:8px;border:1.5px solid var(--gold);background:var(--gold);color:#000;font-family:var(--font-body);font-size:0.88rem;cursor:pointer;font-weight:700';
  saveBtn.onclick = function() {
    // Collect chosen files
    var picks = [];
    views.forEach(function(v) {
      var inp = fileInputsByView[v.key];
      if (inp && inp.files && inp.files.length > 0) {
        picks.push({ view: v, file: inp.files[0] });
      }
    });
    if (!picks.length) {
      if (typeof showToast === 'function') showToast('Pick at least one photo first.', 3000);
      return;
    }
    if (saveBtn._busy) return;
    saveBtn._busy = true;
    ov._uploading = true;
    saveBtn.disabled = true;
    cancelBtn.disabled = true;
    saveBtn.textContent = 'Uploading…';

    _uploadNonItemPhotos(type, key, entry, cfg, picks, function(msg) {
      status.textContent = msg;
    })
      .then(function() {
        ov.remove();
        if (typeof showToast === 'function') showToast('✓ Photos uploaded');
        // Re-render the detail page so photos card shows fresh thumbs
        if (typeof showNonItemDetailPage === 'function') showNonItemDetailPage(type, key);
      })
      .catch(function(err) {
        console.error('[non-item photo upload]', err);
        ov._uploading = false;
        saveBtn._busy = false;
        saveBtn.disabled = false;
        cancelBtn.disabled = false;
        saveBtn.textContent = 'Upload Photos';
        status.style.color = 'var(--t-accent)';
        status.textContent = 'Upload failed: ' + (err && err.message ? err.message : 'try again');
      });
  };

  btnRow.appendChild(cancelBtn);
  btnRow.appendChild(saveBtn);
  box.appendChild(btnRow);
  ov.appendChild(box);
  document.body.appendChild(ov);
  if (window.BackStack && BackStack.wire) BackStack.wire(ov); // v0.9.806 TODO-012: device Back closes this pop-up
}
window._nonItemDetailPhotos = _nonItemDetailPhotos;

// Internal: ensure the type's photo root folder exists under the
// user's vault, returning the folder ID. Caches via driveCache so
// we don't hit Drive on every upload.
async function _ensureNonItemPhotoRoot(rootName) {
  if (typeof driveEnsureSetup === 'function') await driveEnsureSetup();
  if (!driveCache || !driveCache.vaultId) throw new Error('Drive vault not ready — try signing in again');
  driveCache._niRoots = driveCache._niRoots || {};
  if (driveCache._niRoots[rootName]) return driveCache._niRoots[rootName];
  var id = await driveFindOrCreateFolder(rootName, driveCache.vaultId);
  driveCache._niRoots[rootName] = id;
  return id;
}

// Internal helpers for audit fix #3 — replace-on-reupload behavior.
// Drive lets a folder hold multiple files with the same name, so we
// have to look one up by name + parent and trash it before uploading
// the new version. Both helpers fail soft (return null / swallow
// errors) so the upload itself can proceed even if Drive's index is
// briefly inconsistent.
async function _findDriveFileByName(folderId, fileName) {
  if (!folderId || !fileName || typeof driveRequest !== 'function') return null;
  try {
    var safe = rrDriveQ(fileName);   // 2026-11-02: the ONE Drive-search escape (drive.js) — the backslash too
    var q = encodeURIComponent("name='" + safe + "' and '" + folderId + "' in parents and trashed=false");
    var res = await driveRequest('GET', '/files?q=' + q + '&fields=files(id,name)');
    if (res && res.files && res.files.length) return res.files[0].id;
  } catch (e) {
    console.warn('[non-item photo] _findDriveFileByName error:', e);
  }
  return null;
}
async function _trashDriveFile(fileId) {
  if (!fileId || typeof driveRequest !== 'function') return;
  // PATCH with trashed=true — moves to Drive trash (recoverable),
  // does NOT permanently delete. Honors the "no permanent delete"
  // safety convention.
  await driveRequest('PATCH', '/files/' + fileId, { trashed: true });
}

// Internal: do the actual uploads + persist the folder URL.
// picks = [{ view: {key, label}, file: File }, ...]
// progressCb = function(msg) — called with status updates
async function _uploadNonItemPhotos(type, key, entry, cfg, picks, progressCb) {
  if (typeof driveEnsureSetup !== 'function' || typeof driveFindOrCreateFolder !== 'function' || typeof driveUploadFile !== 'function') {
    throw new Error('Drive helpers unavailable');
  }
  progressCb && progressCb('Preparing Drive folder…');
  var rootId = await _ensureNonItemPhotoRoot(cfg.photoRootName);
  var subName = (cfg.photoFolderName(entry) || 'untitled').toString();
  var folderId = await driveFindOrCreateFolder(subName, rootId);
  var folderUrl = (typeof driveFolderLink === 'function')
    ? driveFolderLink(folderId)
    : ('https://drive.google.com/drive/folders/' + folderId);

  // Upload each file in turn (sequential keeps order + bandwidth sane).
  // Audit fix #3 (Session 116): if a file with the same name already
  // exists in the folder, move it to Drive trash so re-uploading the
  // Front Cover slot does not leave a second '8055-CON FRONT.jpg' with
  // both showing in the gallery. Trash (not permanent delete) means
  // Brad can recover from Drive's trash if he ever needs the previous
  // version back.
  //
  // v0.9.1275 (R16): UPLOAD FIRST, THEN trash. The old order was
  // trash-then-upload, which has a window where the photo exists
  // nowhere but Drive's trash — a failed or interrupted upload (bad
  // signal at a train show, a 403, a closed lid) left the slot EMPTY
  // and the only copy in the trash, silently. Drive allows two files
  // with the same name, so uploading beside the old one first is safe:
  // the worst a failure can do now is leave a brief duplicate, which
  // the next successful replace cleans up.
  var replacedCount = 0;
  for (var i = 0; i < picks.length; i++) {
    var p = picks[i];
    progressCb && progressCb('Uploading ' + (i + 1) + ' of ' + picks.length + '…');
    var ext = '.jpg';
    var origName = p.file.name || '';
    var dot = origName.lastIndexOf('.');
    if (dot > 0 && dot < origName.length - 1) ext = origName.substring(dot);
    var fileName = subName + ' ' + p.view.key + ext;
    // Capture the old file's id BEFORE uploading its replacement, so the
    // name search cannot land on the new copy.
    var existingId = await _findDriveFileByName(folderId, fileName);
    if (existingId) progressCb && progressCb('Replacing existing photo (' + (i + 1) + ' of ' + picks.length + ')…');
    await driveUploadFile(p.file, fileName, folderId);
    // Only after the new copy is safely up does the old one go to trash.
    if (existingId) {
      try {
        await _trashDriveFile(existingId);
        replacedCount++;
      } catch (e) {
        // Non-fatal — the new photo is up; worst case the gallery briefly
        // shows the old duplicate beside it.
        console.warn('[non-item photo] could not trash old version:', e);
      }
    }
  }
  if (replacedCount > 0 && typeof showToast === 'function') {
    // Quick informational toast after success — user knows the prior
    // file was moved to Drive trash, not silently overwritten.
    setTimeout(function() {
      showToast('Replaced ' + replacedCount + ' existing photo' + (replacedCount === 1 ? '' : 's') + ' (old version' + (replacedCount === 1 ? '' : 's') + ' in Drive trash).', 4000);
    }, 700);
  }

  // Save the folder URL onto the entry + write it to the sheet so
  // it persists across reloads. If the entry already had a URL we
  // still re-save (harmless) so the row stays in sync.
  var linkKey = cfg.photoLinkKey || 'photoLink';
  if (entry[linkKey] !== folderUrl) {
    entry[linkKey] = folderUrl;
    if (cfg.rowSchema && cfg.sheetTab && entry.row && typeof sheetsUpdate === 'function') {
      var rowVals = cfg.rowSchema.map(function(c) {
        var v = entry[c.key];
        if (c.boolToYesNo) v = v ? 'Yes' : (v === false || v === '' ? 'No' : (v || ''));
        return v == null ? '' : v;
      });
      var firstCol = cfg.rowSchema[0].col;
      var lastCol  = cfg.rowSchema[cfg.rowSchema.length - 1].col;
      var range = cfg.sheetTab + '!' + firstCol + entry.row + ':' + lastCol + entry.row;
      progressCb && progressCb('Saving photo link to your sheet…');
      await sheetsUpdate(state.personalSheetId, range, [rowVals]);
    }
  }
  if (typeof _cachePersonalData === 'function') _cachePersonalData();
}
window._uploadNonItemPhotos = _uploadNonItemPhotos;

// ── v0.9.1765: the ONE way the item detail page repaints itself ─────────
//
// THE BUG THIS FIXES, because it must never come back:
//
//   showItemDetailPage(window._lastDetailIdx, window._lastDetailCopyInv)
//
// _lastDetailIdx is a POSITION in state.masterData — "row 58,303 of 165,088".
// The app refreshes one maker's catalog at a time in the background, and that
// refresh (app.js _applyPendingEras) drops that maker's rows and concats the
// fresh ones onto the END, so every row at or after them changes position.
// v0.9.1236 found exactly this for the BROWSE list and fixed it there. The
// nine places that repainted the DETAIL page from a REMEMBERED position never
// got the same protection.
//
// What that cost (Brad, 2026-09-18): he cropped a photo on an item he owns,
// and 250ms later the repaint drew whatever now sat at that position — 84511,
// an item he does not own — so the page came back with no photo, a blank
// Inventory ID and a blank condition. It looked exactly like his data had been
// destroyed. Nothing was lost; the page had been pointed at a stranger.
//
// THE RULE: the inventory id says WHICH COPY, the catalog row object says
// WHICH ITEM, and the POSITION is worked out again at the moment of repaint.
// _openOwnedByInvId (dashboard.js) already resolves a copy that way — era
// aware, Manual-safe, personal-only-safe — so this does not invent a second
// resolver; it routes to the one that exists.
//
// And when it cannot be sure, it does NOTHING and leaves the page alone. It
// never draws whatever happens to sit at the old position. Same rule the crop
// code states for itself: losing a repaint is an annoyance; drawing the wrong
// item is how an afternoon goes into a photo that was never gone.
function rrDetailRepaint(delayMs, invIdOverride) {
  var go = function () {
    try {
      var inv = String(invIdOverride || window._lastDetailCopyInv || '');
      var row = window._lastDetailRow || null;
      if (inv) {
        var pd = (state.personalData || {})[inv]
          || Object.values(state.personalData || {}).find(function (p) { return p && String(p.inventoryId) === inv; });
        // The copy is gone (removed, sold, or rebuilt away in another tab). Refuse.
        if (!pd) return;
        // Fast path: the row this page actually drew is still in the catalog —
        // repaint THAT row, at whatever position it now occupies.
        var ri = (row && typeof _masterIdxOf === 'function') ? _masterIdxOf(row) : -1;
        if (ri >= 0) { showItemDetailPage(ri, inv); return; }
        // The refresh replaced the row objects themselves. Re-resolve from the
        // copy's own identity.
        if (typeof _openOwnedByInvId === 'function') _openOwnedByInvId(inv);
        return;
      }
      // No owned copy: a catalog-only page. The remembered ROW says which item.
      if (!row) return;
      var i = (typeof _masterIdxOf === 'function') ? _masterIdxOf(row) : -1;
      if (i < 0 && typeof findMaster === 'function') {
        var m = findMaster(row.itemNum, row.variation, null);
        i = (m && typeof _masterIdxOf === 'function') ? _masterIdxOf(m) : -1;
      }
      if (i >= 0) showItemDetailPage(i, '');
    } catch (e) { console.warn('[detail repaint]', e); }
  };
  if (delayMs > 0) setTimeout(go, delayMs); else go();
}
if (typeof window !== 'undefined') window.rrDetailRepaint = rrDetailRepaint;

// ── v0.9.1767: the handler string for a link that opens an OWNED item ───
//
// A position baked into an onclick is a promise about where a row sits, kept
// until someone clicks — which may be minutes later. _applyPendingEras (app.js)
// moves a maker's whole block mid-session, so that promise expires silently.
// The browse list and My Collection survive it because the era swap reindexes
// and repaints them in one step (v0.9.1251); a detail page sitting open is NOT
// repainted, so ITS links must not depend on a position at all.
//
// The inventory id answers first when there is one — through _openOwnedByInvId
// (dashboard.js), which resolves the copy and works the position out fresh.
// The position is only for a row with no id (pre-v1761). This is the pattern
// the dashboard cards already use; it lives here so there is ONE place that
// decides, and the links below cannot drift apart from it.
function _rrOpenJs(idx, inv) {
  var i = String(inv == null ? '' : inv).trim();
  if (i) return "_openOwnedByInvId('" + rrJsArg(i) + "')";
  return 'showItemDetailPage(' + idx + ", '')";
}
if (typeof window !== 'undefined') window._rrOpenJs = _rrOpenJs;

// 2026-12-03 (detailmaker): the item page's maker line — the item's own catalog row's maker, else
// the maker saved on the copy (rrMakerOf, app.js: never the bare number, never the era on screen).
// '' when nobody knows.
function rrDetailMakerLine(row, pd) {
  var m = '';
  try { m = (typeof rrMakerOf === 'function') ? String(rrMakerOf({ row: row || null, copy: pd || null }) || '').trim() : ''; } catch (e) { m = ''; }
  if (!m) return '';
  return '<div class="rr-detail-maker" style="font-family:var(--font-head);font-size:1.6rem;color:var(--t-accent);letter-spacing:0.03em;line-height:1.1">' + rrEsc(m) + '</div>';
}
// …and the road line: "Grand Trunk Western - 630320" — the copy's own Road Number after the Road
// Name; a number with no name stands alone; no number → the name as before.
function rrDetailRoadLine(roadName, roadNumber, markHtml) {   // markHtml (ownwords): the * button after a changed road name
  var nm = String(roadName == null ? '' : roadName).trim();
  var no = String(roadNumber == null ? '' : roadNumber).trim().replace(/^#\s*/, '');
  if (!no) return rrEsc(nm) + (markHtml || '');
  var numHtml = '<span class="rr-detail-roadnum" style="font-weight:700">' + rrEsc(no) + '</span>';
  // 2026-12-04 (roadwrap): the dash and the number stay together — a long name may wrap, but the
  // number never sits alone on the next line ("Grand Trunk Western -" / "630320").
  return nm ? rrEsc(nm) + (markHtml || '') + ' <span class="rr-detail-roadtail" style="white-space:nowrap">- ' + numHtml + '</span>' : numHtml;
}
if (typeof window !== 'undefined') { window.rrDetailMakerLine = rrDetailMakerLine; window.rrDetailRoadLine = rrDetailRoadLine; }

// ── 2026-12-28 (ownwords) — A CHANGED LINE ON THE ITEM PAGE, AND ITS WAY BACK ──
// rrOwnMarkHtml: the * after a road name / description the collector changed ('' when he
// didn't). Tapping it (rrOwnOpen) says what the catalog says and offers to put it back.
function _rrOwnCatWords(row, key) { var r = row ? (row._ownOf || row) : null; return String((r && r[key]) || '').trim(); }
function rrOwnMarkHtml(pd, key) {
  if (!pd || !rrOwnMarks(pd)[key]) return '';
  var inv = String(pd.inventoryId || '').trim();
  if (!inv) return '*';
  return '<button type="button" class="rr-own-star" data-rr-own="' + key + '" aria-label="' + rrEsc(RR_OWN_WORDS.changed.replace('* ', '')) + '" onclick="event.stopPropagation();rrOwnOpen(\'' + rrJsArg(inv) + '\',\'' + key + '\')">*</button>';
}
async function rrOwnOpen(inv, key) {
  var pd = (state.personalData || {})[inv];
  if (!pd || !rrOwnMarks(pd)[key]) return;
  var W = RR_OWN_WORDS, was = _rrOwnCatWords(rrCopyRowView(rrCopyRow(pd), pd), key);
  var ok = await appConfirm(was ? W.says.replace('{was}', function () { return rrEsc(was); }) : W.saysNone, { title: W.changed, ok: W.back, cancel: 'Close' });
  if (ok) await rrOwnPutBack(inv, key);
}
var _rrOwnBusy = false;   // stability rule 4: one save at a time
async function rrOwnPutBack(inv, key) {
  if (_rrOwnBusy) return false;
  var live = (state.personalData || {})[inv];
  if (!live || !rrOwnMarks(live)[key]) return false;
  _rrOwnBusy = true;
  var base = null, p = null;
  try {
    base = Object.assign({}, live); p = Object.assign({}, live); var marks = rrOwnMarks(live);
    delete marks[key];
    p[key] = key === 'roadName' ? _rrOwnCatWords(rrCopyRowView(rrCopyRow(live), live), key) : '';
    p.changedFields = rrOwnMarksCell(marks);
    if (!(await _rrOwnSave(live, p, base, key))) { showToast(RR_OWN_WORDS.backFail, 4000, true); return false; }
    try { await rrOwnFollow(live, base); } catch (eF) { console.warn('[own words] partners:', eF && eF.message); }
    showToast(RR_OWN_WORDS.backDone);
    if (typeof _cachePersonalData === 'function') _cachePersonalData();
    buildDashboard(); rrDetailRepaint(0);
    return true;
  } catch (e) {
    if (p && (typeof _rrOfflineNow === 'function') && _rrOfflineNow()) { try { await rrOwnFollow(p, base); } catch (eF2) {} }   // queued offline: its partners behind it
    showToast(rrSaveError(e, 'your change'), 5000, true); return false;
  }
  finally { _rrOwnBusy = false; }
}
async function _rrOwnSave(live, p, base, key, quiet) {
  var f = { itemNum: p.itemNum, variation: p.variation || '', dateAdded: p.dateAdded || '', inventoryId: p.inventoryId || '', changedFields: p.changedFields };
  f[key] = p[key];
  var row = rrPersonalUpdateRow(p, f), out = {};
  if (!(await rrPersonalSafeWrite(p, row, base, { out: out, user: true, quiet: !!quiet }))) return false;
  live[key] = p[key]; live.changedFields = p.changedFields;
  if (out.row && typeof rrSavedRecord === 'function') Object.assign(live, rrSavedRecord(out.row, live.row, {}));
  return true;
}
// A tender / B-unit is saved wearing its engine's road name (wizard-save.js). When the
// ENGINE's is changed (or put back), the tenders and units of its group that wear the SAME
// name follow it: the ones matched to it, and the ones matched to those (an ABA's third
// unit is matched to the second). Never the other way — changing a tender changes only the
// tender — and one with a road name of its own is left alone.
function _rrOwnIsUnit(rec) {
  var n = String((rec && rec.itemNum) || '').trim(), r = rrCopyRow(rec);
  return /tender/i.test(String((r && r.itemType) || (rec && rec.itemType) || '')) || /\d[-\s]?[TCD]$/i.test(n);
}
async function rrOwnFollow(lead, was) {
  var bare = function (v) { return String(v == null ? '' : v).trim().replace(/^'/, '').toUpperCase(); };
  if (!lead || !was || (!rrOwnMarks(lead).roadName && !rrOwnMarks(was).roadName)) return 0;   // nothing of his changed: nothing follows
  var gid = String(lead.groupId || '').trim(), num = bare(lead.itemNum);
  if (!gid || !num || _rrOwnIsUnit(lead)) return 0;
  var shown = function (rec) { return rrOwnMarks(rec).roadName ? String(rec.roadName).trim() : _rrOwnCatWords(rrCopyRowView(rrCopyRow(rec), rec), 'roadName') || String(rec.roadName || '').trim(); };
  var from = shown(was), to = shown(lead), marked = !!rrOwnMarks(lead).roadName;
  if (from === to) return 0;
  var piece = (typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.pieceRe) || /-(BOX|MBOX|IS)$/i;
  var left = Object.values(state.personalData || {}).filter(function (o) {
    return o && o.owned && String(o.inventoryId || '') !== String(lead.inventoryId || '') && String(o.groupId || '').trim() === gid
      && String(o.era || '') !== 'Manual' && !piece.test(String(o.itemNum || '').trim()) && _rrOwnIsUnit(o);
  });
  var chain = {}, mine = [], more = true; chain[num] = 1;
  while (more) {
    more = false;
    left = left.filter(function (o) { if (!chain[bare(o.matchedTo)]) return true; mine.push(o); chain[bare(o.itemNum)] = 1; more = true; return false; });
  }
  var n = 0;
  for (var o of mine) {
    if (rrOwnRoadKey(shown(o) || from) !== rrOwnRoadKey(from)) continue;
    var b = Object.assign({}, o), p = Object.assign({}, o), m = rrOwnMarks(o), cat = _rrOwnCatWords(rrCopyRowView(rrCopyRow(o), o), 'roadName');
    if (marked && to !== cat) { m.roadName = 1; p.roadName = to; } else { delete m.roadName; p.roadName = cat || to; }
    p.changedFields = rrOwnMarksCell(m);
    try { if (await _rrOwnSave(o, p, b, 'roadName', true)) n++; }
    catch (e) { console.warn('[own words] partner', o.itemNum, e && e.message); }   // offline: queued behind the engine's own write; the next one still goes
  }
  return n;
}
// "Did you mean one of these?" → the entry he picks · false = keep my wording · null = closed
function rrOwnAsk(road, cur, hits) {
  var W = RR_OWN_WORDS;
  var card = function (r, i) {
    var num = ((typeof rrCustomRunNumber === 'function') && rrCustomRunNumber(r)) || r.itemNum || '';
    return '<div class="rr-own-card' + (i < 0 ? ' is-now' : '') + '">'
      + (i < 0 ? '<div class="rr-own-now">' + rrEsc(W.yours) + '</div>' : '')
      + '<div class="rr-own-num">' + rrEsc((typeof rrNumLabel === 'function') ? rrNumLabel(num, r) : 'No. ' + num) + (r.variation ? ' · Var ' + rrEsc(r.variation) : '') + '</div>'
      + '<div class="rr-own-road">' + rrEsc(r.roadName || '—') + '</div>'
      + '<div class="rr-own-sub">' + rrEsc([r.itemType, r.yearProd].filter(Boolean).join(' · ')) + '</div>'
      + (r.description && r.description !== r.roadName ? '<div class="rr-own-sub">' + rrEsc(String(r.description).slice(0, 160)) + '</div>' : '')
      + (i < 0 ? '' : '<button type="button" class="rr-own-yes" data-i="' + i + '">' + rrEsc(W.pick) + '</button>')
      + '</div>';
  };
  return new Promise(function (resolve) {
    var ov = document.createElement('div');
    ov.id = 'rr-own-ask'; ov.className = 'rr-own-ov';
    ov.innerHTML = '<div class="rr-own-box" role="dialog" aria-modal="true" aria-label="' + rrEsc(W.askTitle) + '">'
      + '<div class="rr-own-title">' + rrEsc(W.askTitle) + '</div><div class="rr-own-ask">' + rrEsc(W.ask.replace('{road}', function () { return road; })) + '</div>'
      + '<div class="rr-own-list">' + card(cur, -1) + hits.map(card).join('') + '</div>'
      + '<button type="button" class="rr-own-no">' + rrEsc(W.none) + '</button></div>';
    var over = false, onKey = function (e) { if (e.key === 'Escape') { e.stopPropagation(); done(null, true); } };
    function done(v, pop) {
      if (over) return; over = true;
      document.removeEventListener('keydown', onKey, true); ov.remove();
      if (pop && window.BackStack) BackStack.pop('rr-own-ask');
      resolve(v);
    }
    document.body.appendChild(ov);
    if (window.BackStack) BackStack.push('rr-own-ask', function () { done(null, false); });
    document.addEventListener('keydown', onKey, true);
    ov.querySelectorAll('.rr-own-yes').forEach(function (b) { b.onclick = function () { done(hits[Number(b.getAttribute('data-i'))], true); }; });
    ov.querySelector('.rr-own-no').onclick = function () { done(false, true); };
  });
}
if (typeof window !== 'undefined') { window.rrOwnMarkHtml = rrOwnMarkHtml; window.rrOwnOpen = rrOwnOpen; window.rrOwnPutBack = rrOwnPutBack; window.rrOwnFollow = rrOwnFollow; window.rrOwnAsk = rrOwnAsk; }

function showItemDetailPage(idx, copyInvId, opts) {
  // TRR Pro — Capture: a copy NOT IDENTIFIED YET has no catalog page — its own card opens instead.
  if (copyInvId && typeof rrCaptureCardOpen === 'function' && typeof rrToIdentify === 'function' && state && state.personalData) {
    var _capPd = state.personalData[copyInvId];
    if (_capPd && rrToIdentify(_capPd) && rrCaptureCardOpen(copyInvId)) return;
  }
  var _wantMode = !!(opts && opts.wantMode);
  var _wantEntry = opts && opts.wantEntry;
  var _wantPartner = (opts && opts.wantPartner) || '';
  var _wantHeading = (opts && opts.wantHeading) || '';
  // Bug 12 (Session 154): remember which item the detail page is showing so
  // savePhotoOnlyUpdate can re-render it after a photo is added.
  window._lastDetailIdx = idx;
  // v0.9.1761: _lastDetailCopyInv used to be set HERE, from what the caller
  // said — which was nothing at nine of the call sites. It is now set ONCE,
  // below, from the copy the page actually resolves and draws. One writer,
  // one place; nothing between here and there reads it.
  // Session 115: capture which Browse tab + filter state the user
  // came from so the Back button restores the same tab on return.
  // Was: Back always called filterOwned() which forced _browseTab to
  // 'items', so clicking into a Set / Catalog / etc. and hitting back
  // dropped you onto the Items tab regardless of where you started.
  if (window._detailReturn !== 'tools') {
    window._lastBrowseState = {
      tab:        state._browseTab || 'items',
      owned:      !!state.filters.owned,
      filterType: state.filters.type || '',
      filterRoad: state.filters.road || '',
      search:     state.filters.search || '',
      page:       state.currentPage || 1,             // v0.9.1231 (Brad): come back to the page you left
      filters:    Object.assign({}, state.filters),   // v0.9.798: FULL snapshot (mfr/scale/era chips too)
    };
  }
  const item = idx >= 0 ? state.masterData[idx] : null;
  // 2026-12-18 (kwbook): the first 6464 a member opens asks "Do you use the KW numbering system?" (once; kw-book.js decides)
  if (item && typeof rrKwOffer === 'function') rrKwOffer(item.itemNum, item);
  let pd = null, pdKey = null;
  if (item) {
    pdKey = findPDKey(item.itemNum, item.variation);
    pd = pdKey ? state.personalData[pdKey] : null;
    // Bug 15 (Session 154): when a specific copy was clicked (item owned in
    // multiple copies), select THAT copy by inventory ID so its box/IS/
    // condition/photos show — not just the first matching copy.
    //
    // 2026-12-08 (secondcopy, HOLD gotitp — PLAN_2026-12-08_SECOND_COPY_OPENS_
    // ITSELF.md): the clicked copy is found by its Inventory ID ALONE. It used
    // to be accepted only when its number was spelled exactly like the catalog
    // row's — and the app saves a powered unit as "2343-P" where the catalog
    // writes 2343P, so a second 2343-P never matched and the page quietly drew
    // the FIRST 2343 (Brad's copy 281); Remove on that page would have removed
    // 281. A known id now never falls back to another copy: if it is gone the
    // page says so and draws no copy; if it belongs to a different catalog row
    // that row's page is drawn for it.
    if (copyInvId) {
      var _ckey = rrDetailCopyKey(copyInvId, item);
      var _cpd = _ckey ? state.personalData[_ckey] : null;
      if (_cpd && !_wantMode && !rrCopyFitsRow(_cpd, item) && !(opts && opts._ownRow)) {
        var _own = (typeof rrCopyCatalogRow === 'function') ? rrCopyCatalogRow(_cpd) : null;
        var _ownIdx = _own ? ((typeof _masterIdxOf === 'function') ? _masterIdxOf(_own) : state.masterData.indexOf(_own)) : -1;
        if (_ownIdx >= 0 && _ownIdx !== idx) {
          return showItemDetailPage(_ownIdx, copyInvId, Object.assign({}, opts || {}, { _ownRow: true }));
        }
      }
      if (_cpd) { pdKey = _ckey; pd = _cpd; }
      else {
        pdKey = null; pd = null;
        console.warn('[detail] copy ' + copyInvId + ' is not in the collection — drawing no copy rather than another one');
        if (!_wantMode && typeof showToast === 'function') {
          showToast('That copy is not in your collection any more.', 4000, true);
        }
      }
    }
  } else {
    // v0.9.1254 (finding L): the index is cleared whenever personalData is
    // rebuilt, so a stale entry resolves to nothing rather than to somebody
    // else. Say so instead of silently showing an empty page.
    const poKey = window._poKeys ? window._poKeys[-(idx+1000)] : null;
    pd = poKey ? state.personalData[poKey] : null;
    pdKey = pd ? poKey : null;
    if (poKey && !pd) {
      console.warn('[detail] item ' + poKey + ' is no longer in the collection');
      if (typeof showToast === 'function') {
        showToast('That item is not in your collection any more — your list has been refreshed.', 4000, true);
      }
    }
  }
  if (_wantMode) { pd = null; pdKey = null; }
  // Bug 17 (Session 154): remember the exact copy the detail page is showing
  // so toolbar actions (edit/sell/forsale/remove/upgrade) target THIS copy,
  // not the first matching one.
  window._lastDetailPdKey = pdKey || null;
  // ── v0.9.1761: the page PINS the copy it is showing ────────────────────
  // Every button on this page (Update Info/Pictures, Record Sale, Add to For
  // Sale, Remove) asks _detailPdKey which copy it is on, and that helper is
  // only right while _lastDetailCopyInv holds one. Nine callers opened this
  // page without one — including My Collection itself, which had the key in
  // hand and dropped it — and with the id missing every one of those buttons
  // fell back to "first copy with this number wins". That is what deleted
  // Brad's original 6-24177.
  //
  // So the page no longer runs without an answer: whatever the caller said,
  // the copy actually being drawn is pinned here, on EVERY path through the
  // lookup above. The user is told which copy it is (the "Copy 1 of 2" chip
  // in the header) and can switch. An id is always set from this line on, so
  // nothing downstream can guess. In want mode there is no owned copy and the
  // pin is cleared, so a stale id cannot leak into the next page.
  window._lastDetailCopyInv = (pd && pd.inventoryId) ? String(pd.inventoryId) : null;
  // 2026-12-08 (secondcopy): a copy was named and is not there — the page
  // draws no copy, and its buttons must not fall back to another one.
  window._lastDetailNoCopy = !!(copyInvId && !pd && !_wantMode);
  // v0.9.1765: the page also pins the catalog ROW OBJECT it drew. The copy
  // id above says WHICH COPY; this says WHICH ITEM. _lastDetailIdx is only a
  // position, and a background era refresh moves every row after the
  // refreshed maker — see rrDetailRepaint above for what that cost.
  window._lastDetailRow = item || null;
  if (!pd && !item) return;
  // Infer type from suffix for personal-only items
  let _detailType = pd && pd.itemType ? pd.itemType : '';
  let _baseItem = null; // master data for the base item (e.g. 2032 for 2032-P)
  if (!item && pd) {
    const _dn = (pd.itemNum || '').toUpperCase();
    if (_dn.endsWith('-MBOX'))      _detailType = _detailType || 'Master Carton';
    else if (_dn.endsWith('-BOX'))  _detailType = _detailType || 'Box';
    else if (_dn.endsWith('-P'))    _detailType = _detailType || 'Powered Unit';
    else if (_dn.endsWith('-T'))    _detailType = _detailType || 'Dummy Unit';
    // Strip suffix to find the base item in master data for description/roadName/varDesc
    const _baseNum = pd.itemNum.replace(/-(P|T|BOX|MBOX)$/i, '');
    if (_baseNum !== pd.itemNum) {
      _baseItem = state.masterData.find(m => m.itemNum === _baseNum && (!pd.variation || m.variation === pd.variation))
               || findMaster(_baseNum, pd.variation || '', pd);   // v0.9.1821: the owned row names its catalog
    }
  }
  // 2026-11-08 (notsure): the page shows the catalog row AS THIS COPY SHOWS IT (rrCopyRowView,
  // app-data.js) — a copy saved "not sure" of its variation sits on its item's Var 1 row; the
  // header, the Variation Description and every button (Remove, Record Sale…) take the COPY's
  // variation, so no "Var. 1" and no variation 1 description. Want mode has no copy.
  const it = item ? ((!_wantMode && pd && typeof rrCopyRowView === 'function') ? rrCopyRowView(item, pd) : item) : {
    itemNum: pd.itemNum, variation: pd.variation || '',
    itemType: _detailType || (_baseItem ? _baseItem.itemType : ''),
    roadName: pd.roadName || (_baseItem ? _baseItem.roadName : ''),
    description: (_baseItem && !rrOwnMarks(pd).description) ? _baseItem.description : ((pd && pd.description) || ''),   // v0.9.694: manual items carry their own description
    yearProd: pd.yearMade || (_baseItem ? _baseItem.yearProd : ''),
    gauge: pd.gauge || (_baseItem ? _baseItem.gauge : ''),
    marketVal: _baseItem ? _baseItem.marketVal : '',
    varDesc: _baseItem ? ((typeof rrCopyRowView === 'function') ? rrCopyRowView(_baseItem, pd).varDesc : _baseItem.varDesc) : '',   // 2026-11-08 (notsure): only the copy's own variation's words
    refLink: _baseItem ? _baseItem.refLink : '',
    // 2026-12-03 (linkmaker): a copy with no catalog row carries its OWN maker, so the
    // "View on …" link (browse.js _itemExternalLinkURL) never borrows another maker's page
    // for the same number (Paul's Kadee 40814 opened Atlas N 40814) and its search says who made it.
    manufacturer: _baseItem ? '' : String((pd && pd.manufacturer) || '').trim(),
    // v0.9.1873: what rrCatalogStatus reads — the catalog row's status rides along
    deliveryStatus: _baseItem ? (_baseItem.deliveryStatus || '') : '',
    alsoSoldAs: _baseItem ? (_baseItem.alsoSoldAs || '') : '',   // v0.9.1935: the "as Lionel" chip
    _era: _baseItem ? (_baseItem._era || '') : '',
    _tab: _baseItem ? (_baseItem._tab || '') : '',
  };

  // Show page
  // 2026-11-11 (backtruth): this page's history step says WHICH item — the
  // copy's Inventory ID first, else the catalog row itself. Never a position.
  if (typeof rrNavItem === 'function') rrNavItem({ k: 'item', inv: window._lastDetailCopyInv || '', row: item || null, opts: opts || null });
  showPage('itemdetail');
  const container = document.getElementById('item-detail-content');
  if (!container) return;

  const cond = pd && pd.condition ? parseInt(pd.condition) : null;
  const condClass = cond >= 9 ? 'cond-9' : cond >= 7 ? 'cond-7' : cond >= 5 ? 'cond-5' : cond ? 'cond-low' : '';
  // Phase 3: detail page For Sale badge by THIS copy's inventoryId.
  const _detailInvId = pd && pd.inventoryId ? pd.inventoryId : '';
  const _fsEntry = _detailInvId ? state.forSaleData[_detailInvId] : null;
  const isForSale = !!_fsEntry;
  const _fsPrice = _fsEntry ? _currencySymbol() + parseFloat(_fsEntry.askingPrice || 0).toLocaleString() : '';
  window._fsEditCur = _fsEntry || null;   // v0.9.1492: the price-edit overlay reads this
  const groupMembers = pd && pd.groupId ? Object.values(state.personalData).filter(p => p.groupId === pd.groupId && p.itemNum !== it.itemNum) : [];
  // v0.9.728 (Brad, Phase 1 group sheet): FULL roster incl. this copy, with
  // state keys so member cards can open the edit panel / photos per piece.
  // v0.9.2029: the role words and their order live at the top level now
  // (rrGroupRole / RR_GROUP_RANK, below) so the Add steps' "Adding to the …"
  // line names a group exactly as this page does.
  function _grpRole(p) { return rrGroupRole(p); }
  var _grpFull = [], _grpKeys = [];
  if (pd && pd.groupId && !_wantMode) {
    Object.keys(state.personalData).forEach(function (k) {
      var p = state.personalData[k];
      if (p && p.owned && p.groupId === pd.groupId) { _grpFull.push(p); _grpKeys.push(k); }
    });
    var _zip = _grpFull.map(function (p, i) { return { p: p, k: _grpKeys[i] }; });
    _zip.sort(function (a, b) {
      return rrGroupRank(_grpRole(a.p)) - rrGroupRank(_grpRole(b.p));   // v0.9.2036: one rank helper (v0.9.729: 0 is a real rank)
    });
    _grpFull = _zip.map(function (z) { return z.p; });
    _grpKeys = _zip.map(function (z) { return z.k; });
    window._grpMemberKeys = _grpKeys;
  }
  var _isGroupSheet = _grpFull.length > 1;
  var _grpUnits = _grpFull.filter(function (p) { return !/-(BOX|MBOX|IS)$/i.test(String(p.itemNum || '')); });
  // (the group's kind — AA Set, Engine + Tender — is worked out by rrGroupHeading, v0.9.2029)
  // Bug 15 (Session 154): include grouped instruction sheets (separate isData
  // store) so the detail page lists the IS as part of this item.
  if (pd && pd.groupId && state.isData) {
    Object.values(state.isData).forEach(function(_is){
      if (_is && _is.groupId === pd.groupId) groupMembers.push({ itemNum: _is.sheetNum || ((_is.linkedItem||'') + '-IS'), variation: '', _isIS: true });
    });
  }

  // ── 2026-12-03 (detailmaker — PLAN_2026-12-03_PAUL_ITEM_PAGE_AND_PHONE_SORT.md; customer Paul
  // Harris: "having the Item # WITHOUT the Manufacturer is mostly meaningless"; [stated] Brad 11:42
  // CT "build it"). Above the number: WHO MADE IT, from the one maker rule (rrMakerOf — the item's
  // own catalog row, else the maker saved on the copy); nobody knows → no line, never a guess. Shown
  // for every maker, Lionel included, so every item page reads the same. And the copy's own Road
  // Number after the Road Name ("Grand Trunk Western - 630320"). Built by rrDetailMakerLine /
  // rrDetailRoadLine (above showItemDetailPage) — tests/detail_maker_tests.js.
  var _hdrMakerHtml = rrDetailMakerLine(item, (!_wantMode && pd) ? pd : null);
  const _ownPd = (!_wantMode && pd) ? pd : null;   // ownwords: only an owned copy can carry changed words
  var _hdrRoadHtml = rrDetailRoadLine(it.roadName, _ownPd ? pd.roadNumber : '', rrOwnMarkHtml(_ownPd, 'roadName'));
  // 2026-12-04 (roadwrap; [stated] Brad 08:23 CT "yes", from Paul Harris's Dec 3 note): on a narrow
  // screen the road line sits under the header at full width — beside the In Collection badge it
  // had half the phone and wrapped. On a wide screen it stays where it was.
  var _hdrRoadDiv = '<div class="rr-detail-road" style="font-size:1.05rem;color:var(--text);margin-bottom:0.2rem">' + _hdrRoadHtml + '</div>';
  // ── HEADER ──
  const _detRet = window._detailReturn;
  let _backLabel = 'Back to Collection';
  let _backFn    = '_detailBackToBrowse()';
  if (_detRet === 'dashboard') {
    // v0.9.872 (Brad): dashboard origin wins, even for want-mode details.
    _backLabel = 'Back to Dashboard';
    _backFn    = 'delete window._detailReturn;showPage(&apos;dashboard&apos;);if(typeof buildDashboard===&apos;function&apos;)buildDashboard()';
  } else if (_wantMode || _detRet === 'want') {
    _backLabel = 'Back to Want List';
    _backFn    = 'delete window._detailReturn;showPage(&apos;upgrade&apos;)';
  } else if (_detRet === 'forsale') {
    _backLabel = 'Back to Sale List';
    _backFn    = 'delete window._detailReturn;showPage(&apos;forsale&apos;)';
  } else if (_detRet === 'tools') {
    _backLabel = 'Back to Collection Tools';
    _backFn    = 'delete window._detailReturn;showPage(&apos;tools&apos;);buildToolsPage()';
  } else if (_detRet === 'dashboard') {
    // v0.9.845 (Brad): opened from a dashboard card — go back to the dashboard.
    _backLabel = 'Back to Dashboard';
    _backFn    = 'delete window._detailReturn;showPage(&apos;dashboard&apos;);if(typeof buildDashboard===&apos;function&apos;)buildDashboard()';
  } else if (window._lastBrowseState && window._lastBrowseState.owned && window._lastBrowseState.tab === 'sets' && typeof RR_OWN_SETS !== 'undefined') {
    // 2026-11-14 (onesets, review): a set entered as one item, opened from the
    // My Sets list — Back returns there (_detailBackToBrowse restores the Sets
    // tab), so the button says so, as a set's own page does (showNonItemDetailPage).
    _backLabel = RR_OWN_SETS.pageBack;
  }
  // v0.9.1010 (Brad): the header block (title + description) is held in its
  // own variable so the photo card can sit BESIDE it in a two-column grid on
  // desktop — the photo fills the space to the right of the text instead of
  // a fixed 340px strip. Everything after the header (toolbar, details,
  // galleries) stays full width below the pair.
  //
  // v0.9.1020 (Brad, phones): the long Description / Variation Description
  // block is split out so PHONES can show the PHOTO first and the wall of
  // variation text after it — on a phone the photo used to be dead last,
  // below every line of text plus the buttons and the details card.
  var _isPhoneDetail = (window.innerWidth || 0) < 1000;
  // v0.9.1320 (Brad: "need to put the description text in a box with a white
  // background so the logo doesn't make it hard to read"): the description
  // block sits in an OPAQUE card — var(--surface), the theme's card colour
  // (white/cream in the light theme), so the conductor watermark can't bleed
  // through the text. The box only renders when there is text to protect.
  var _descInner = `
        ${it.description ? `<div style="font-size:0.85rem;color:var(--text-mid);line-height:1.5"><strong style="color:var(--text)">Description:</strong> ${rrEsc(it.description)}${rrOwnMarkHtml(_ownPd, 'description')}</div>` : ''}
        ${it.varDesc ? `<div style="font-size:0.85rem;color:var(--text-mid);line-height:1.5;margin-top:0.3rem;white-space:pre-line"><strong style="color:var(--text)">Variation Description:</strong> ${rrEsc(it.varDesc)}</div>` : ''}
        ${(function(){ var _u = (typeof _itemExternalLinkURL==='function')?_itemExternalLinkURL(it):(it.refLink||''); return _u ? `<a href="${_u}" target="_blank" rel="noopener" style="font-size:0.78rem;color:var(--accent2);text-decoration:none;display:inline-flex;align-items:center;gap:0.3rem;margin-top:0.4rem">View on ${(typeof _externalSiteLabel === "function" ? _externalSiteLabel(_u) : "External")} <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15,3 21,3 21,9"/><line x1="10" y1="14" x2="21" y2="3"/></svg></a>` : ''; })()}`;
  var _descBlock = _descInner.trim()
    ? `<div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:0.75rem 0.9rem;margin-top:0.5rem">${_descInner}</div>`
    : '';
  // v0.9.1673 (Brad): the Maintenance card PREVIEW slot rides right under
  // the description (both layouts). maintenance.js fills it for owners/
  // testers with an owned copy; for everyone else it stays an empty div
  // that takes no space. Kept apart from _descBlock so "no description →
  // no box" (§265) holds unchanged.
  var _maintSlot = `<div id="maint-preview"></div>`;
  // 2026-10-31 (Command IDs, [stated] Brad 15:51 CT — the red box under the
  // Description / Maintenance cards): the Command ID card's slot.
  // command-ids.js fills it after the page is drawn — a small "＋ Add command
  // ID" button on a Modern copy, the big numbers once set, nothing at all on
  // a Pre-war / Postwar copy with no ID. A computer shows it under the
  // Maintenance card; a phone right under the Description card.
  var _cmdSlot = `<div id="cmdid-card"></div>`;
  // v0.9.1761 (Brad, on owning two of the same item): two identical rows used
  // to look identical here — nothing on the page said which one was open, so
  // "remove the one I just added" was a guess the user could not check. Now
  // the header says so, and the chip opens a picker to switch.
  var _allCopyKeys = (!_wantMode && pd && typeof rrOwnedCopyKeys === 'function')
    ? rrOwnedCopyKeys(it.itemNum, it.variation) : [];
  var _copyPos = (pdKey && _allCopyKeys.length) ? (_allCopyKeys.indexOf(pdKey) + 1) : 0;
  var _copyChip = (_allCopyKeys.length > 1 && _copyPos > 0)
    ? `<span onclick="rrShowCopyPicker(${idx})"${typeof rrTermAttrs === 'function' ? rrTermAttrs('copyOf') : ''} style="font-size:0.8rem;color:var(--accent2);background:var(--surface2);border:1px solid var(--accent2);border-radius:6px;padding:0.12rem 0.5rem;cursor:pointer;white-space:nowrap">Copy ${_copyPos} of ${_allCopyKeys.length} \u25be</span>`
    : '';
  let _headHtml = `
  <div style="margin-bottom:1.5rem">
    <!-- v0.9.1155 (Brad): "we need a next item, previous item with arrows on
         the detail pages to advance to the next item in the list it just came
         from". Back stays left, the arrows sit right. rrDetailNavHtml()
         returns '' when there is no list to step through (a deep link, a lone
         search hit), so the header then looks exactly as it always did. -->
    <div id="rr-detail-nav" style="display:flex;align-items:center;gap:0.75rem;margin-bottom:0.75rem;flex-wrap:wrap">
    <button class="rr-detail-back" onclick="${_backFn}" style="background:none;border:none;color:var(--t-link);font-family:var(--font-body);font-size:1.1rem;font-weight:700;cursor:pointer;padding:0;display:flex;align-items:center;gap:0.4rem">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>
      ${_backLabel}
    </button>
    ${typeof rrDetailNavHtml === 'function' ? rrDetailNavHtml() : ''}
    </div>
    <div style="display:flex;align-items:flex-start;gap:1rem;flex-wrap:wrap">
      <div style="flex:1;min-width:0">
        ${_hdrMakerHtml}
        <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.25rem">
          <span style="font-family:var(--font-head);font-size:1.6rem;color:var(--t-accent);letter-spacing:0.03em">${rrEsc(_wantMode ? ('Wanted: ' + (_wantHeading || (it.itemNum + (_wantPartner ? ' with a ' + _wantPartner : '')))) : (!String(it.itemNum||'').trim() ? String((pd && (pd.yourDescription || pd.description)) || it.description || 'No item number').split(' ').slice(0, 8).join(' ') : (!((typeof rrNoNumberName === 'function') ? rrNoNumberName(it.itemNum, pd) : String(it.itemNum||'').indexOf(' ')!==-1) ? 'No. ' + it.itemNum + (it.poweredDummy === 'P' ? '-P' : it.poweredDummy === 'D' ? '-D' : '') : it.itemNum)))}</span>${typeof window._noNumTag==='function' ? window._noNumTag(it.itemNum, pd) : ''}
          ${isForSale ? `<span style="font-size:1rem;color:var(--gold);font-family:var(--font-head);letter-spacing:0.02em">— on the sale list for <span id="fs-price-span">${_fsPrice}</span></span> <a href="javascript:_fsEditPrice()" style="font-size:0.78rem;color:var(--accent2);text-decoration:none;font-weight:700">edit</a>` : ''}
          ${it.variation ? `<span${typeof rrTermAttrs === 'function' ? rrTermAttrs('variation') : ''} style="font-size:0.9rem;color:var(--text-dim);background:var(--surface2);border-radius:6px;padding:0.15rem 0.6rem">Var. ${rrEsc(it.variation)}${typeof rrKwSuffix === 'function' ? rrKwSuffix(rrKwTag(it)) : ''}</span>` : ''}
          ${it.itemType ? `<span class="tag">${rrEsc(rrTypeWord(it.itemType))}</span>` : ''}
          ${it.yearProd ? `<span style="font-size:0.82rem;color:var(--text-dim)">${rrEsc(it.yearProd)}</span>` : ''}
          ${(typeof rrCatalogStatusChip === 'function') ? rrCatalogStatusChip(it) : ''}
          ${(typeof alsoSoldAsChipHTML === 'function') ? alsoSoldAsChipHTML(it, { size: 'lg' }) : ''}
        </div>
        ${_isPhoneDetail ? '' : _hdrRoadDiv}
        ${_isPhoneDetail ? '' : _descBlock + _maintSlot + _cmdSlot}
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:0.4rem;flex-shrink:0">
        ${_wantMode
          ? `<span class="owned-badge" style="font-size:0.85rem;background:rgba(59,130,246,0.12);color:#3b82f6;border:1px solid #3b82f6">\u2605 On Want List</span>`
          : `<span class="owned-badge ${isForSale ? 'forsale' : 'yes'}" style="font-size:0.85rem">${isForSale ? '\ud83c\udff7\ufe0f For Sale' : '\u2713 In Collection'}</span>
        ${cond ? `<span style="font-size:0.85rem"><span class="condition-pip ${condClass}"></span> ${cond}/10</span>` : ''}
        ${_copyChip}`}
      </div>
    </div>
    ${_isPhoneDetail ? _hdrRoadDiv : ''}
  </div>`;
  let html = '';

  // ── ACTION TOOLBAR ──
  if (_wantMode) {
    html += `
  <div class="rr-detail-actions" style="display:flex;gap:0.5rem;margin-bottom:1.5rem;flex-wrap:wrap">
    <button onclick="wantFindOnEbay('${rrJsArg(it.itemNum)}','${rrJsArg(it.roadName||'')}','${rrJsArg(it.variation||'')}')" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #e67e22;background:var(--bg-card);background:color-mix(in srgb, rgb(230,126,34) 10%, var(--bg-card));color:var(--t-orange);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600">Find on eBay</button>
    <button onclick="wantSearchOtherSites('${rrJsArg(it.itemNum)}','${rrJsArg(it.roadName||'')}','${rrJsArg(it.variation||'')}')" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #2980b9;background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 10%, var(--bg-card));color:var(--t-link);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600">Search Other Sites</button>
    <button id="detail-add-collection" onclick="moveWantToCollection('${rrJsArg(it.itemNum)}','${rrJsArg(it.variation||'')}')" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #2ecc71;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 10%, var(--bg-card));color:var(--t-green);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600">+ Add to Collection</button>
  </div>`;
  } else {
  html += `
  <div class="rr-detail-actions rr-act-v2">
    <!-- 2026-12-08 (itempagetidy, PLAN_2026-12-08_ITEM_PAGE_TIDY.md; [stated] Brad 15:43 CT): Update Info/Pictures as it was; Maintenance + Share side by side; then the two drop-downs (RR_ITEM_MENUS, config.js) -->
    <button onclick="showItemDetailPage_edit(${idx})" data-ctip="Edit this item's details and add photos all in one place." style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #2980b9;background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 10%, var(--bg-card));color:var(--t-link);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
      Update Info/Pictures
    </button>
    <div class="rr-act-row">
    ${(typeof _maintIsOwner==='function' && _maintIsOwner()) ? `<button id="detail-maintenance" onclick="_maintOpenPanel(${idx},'${rrJsArg(it.itemNum)}','${rrJsArg(it.variation||'')}','${rrJsArg(pd && pd.inventoryId ? pd.inventoryId : '')}')" data-ctip="${typeof RR_TOOLBOX !== 'undefined' ? rrEsc(RR_TOOLBOX.maintTip) : ''}" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #2980b9;background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 10%, var(--bg-card));color:var(--t-link);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
      Maintenance
    </button>` : ''}
    <button id="detail-share-item" onclick="shareSingleItem(${idx},'${pd && pd.inventoryId ? pd.inventoryId : ''}')" data-ctip="Share this item as a PDF — photos, condition and details — by email or text." style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #2ecc71;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 10%, var(--bg-card));color:var(--t-green);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
      Share
    </button>
    </div>
    ${rrItemMenuTogglesHtml()}
    <div class="rr-act-pool" data-rr-pool="sell" hidden>
    <button id="detail-record-sale" onclick="collectionActionSold(${idx},'${rrJsArg(it.itemNum)}','${rrJsArg(it.variation||'')}',${pd && pd.row ? pd.row : 0},'${rrJsArg(pd && pd.inventoryId ? pd.inventoryId : '')}')" data-ctip="Did you sell something? Record that here." style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #2ecc71;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 10%, var(--bg-card));color:var(--t-green);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
      Record Sale
    </button>
    ${isForSale
      ? `<button id="detail-remove-forsale" onclick="_removeForSaleFromDetail(${idx},'${_detailInvId}')" data-ctip="Remove this item from your For Sale list and keep it in your collection." style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #e67e22;background:var(--bg-card);background:color-mix(in srgb, rgb(230,126,34) 25%, var(--bg-card));color:var(--t-orange);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
      Remove from For Sale
    </button>`
      : `<button id="detail-list-sale" onclick="collectionActionForSale(${idx},'${rrJsArg(it.itemNum)}','${rrJsArg(it.variation||'')}',${pd && pd.row ? pd.row : 0},'${rrJsArg(pd && pd.inventoryId ? pd.inventoryId : '')}')" data-ctip="If you want to sell an item from your collection, you can list it for sale here." style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #e67e22;background:var(--bg-card);background:color-mix(in srgb, rgb(230,126,34) 10%, var(--bg-card));color:var(--t-orange);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
      List for Sale
    </button>`}
    <button id="detail-upgrade" onclick="showAddToUpgradeModal('${rrJsArg(it.itemNum)}','${rrJsArg(it.variation||'')}',${pd && pd.row ? pd.row : 0},'${rrJsArg(pd && pd.inventoryId ? pd.inventoryId : '')}')" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #8b5cf6;background:var(--bg-card);background:color-mix(in srgb, rgb(139,92,246) 10%, var(--bg-card));color:var(--t-purple);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 19V5M5 12l7-7 7 7"/></svg>
      Add to Upgrade List
    </button>
    </div>
    <div class="rr-act-pool" data-rr-pool="manage" hidden>
    ${typeof rrAddPieceBtnHtml === 'function' ? rrAddPieceBtnHtml(pd) : ''}
    ${typeof rrDuplicateBtnHtml === 'function' ? rrDuplicateBtnHtml(pd) : ''}
    ${typeof rrMoveToWantBtnHtml === 'function' ? rrMoveToWantBtnHtml(pd) : ''}
    ${(pd && pd.groupId) ? `<button id="detail-breakup" onclick="_breakUpGroupFromDetail(${idx},'${rrJsArg(it.itemNum)}','${rrJsArg(it.variation||'')}')" data-ctip="Unlink the pieces in this group — they all stay in your collection." style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid var(--accent2);background:var(--bg-card);background:color-mix(in srgb, rgb(201,146,42) 10%, var(--bg-card));color:var(--accent2);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      Break Up Group
    </button>` : ''}
    ${typeof rrMoveBtnHtml === 'function' ? rrMoveBtnHtml(pd) : ''}
    <button id="detail-remove-item" onclick="_removeFromCollectionDetail(${idx},'${rrJsArg(it.itemNum)}','${rrJsArg(it.variation||'')}')" data-ctip="Remove this item from your collection." style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid #e74c3c;background:var(--bg-card);background:color-mix(in srgb, rgb(231,76,60) 10%, var(--bg-card));color:var(--t-danger);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
      Remove from Collection
    </button>

    </div>
  </div>`;
  }

  // ── GROUP MEMBERS STRIP (v0.9.728 — Brad's one-sheet-per-group) ──
  if (_isGroupSheet) {
    html += '<div style="background:var(--surface);border:1.5px solid var(--accent3,#2ecc71);border-radius:14px;padding:1rem 1.25rem;margin-bottom:1.5rem">'
      + '<div style="font-family:var(--font-head);font-size:0.72rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--accent3,#2ecc71);margin-bottom:0.7rem">🔗 '
      + rrGroupHeading(_grpUnits, true)   // v0.9.2029: one heading, shared with the Add steps' banner
      + ' · ' + _grpFull.length + ' pieces</div>'
      + '<div style="display:flex;gap:0.6rem;flex-wrap:wrap">'
      + _grpFull.map(function (p, i) {
          var role = _grpRole(p);
          var me = pd && p === pd;
          var cond = p.condition ? p.condition + '/10' : '—';
          var box = /-(BOX|MBOX)$/i.test(String(p.itemNum||'')) ? '' : (p.hasBox === 'Yes' ? ('Box ✓' + (p.boxCond ? ' (' + p.boxCond + ')' : '')) : 'No box');
          var worth = p.userEstWorth ? _currencySymbol() + parseFloat(p.userEstWorth).toLocaleString() : '';
          return '<div onclick="if(typeof _grpHeroSwap===\'function\')_grpHeroSwap(' + i + ')" title="' + ((window.innerWidth || 0) >= 1000 ? 'Show this unit\'s photo above' : 'Jump to this unit\'s photos') + '" style="cursor:pointer;flex:1;min-width:150px;max-width:230px;background:var(--surface2);border:1px solid ' + (me ? 'var(--accent3,#2ecc71)' : 'var(--border)') + ';border-radius:10px;padding:0.6rem 0.75rem">'
            + '<div style="font-size:0.64rem;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--accent3,#2ecc71)">' + ((typeof RR_TERM_FOR !== 'undefined' && RR_TERM_FOR.role[role]) ? rrTermWrap(RR_TERM_FOR.role[role], rrTypeWord(role)) : rrTypeWord(role)) + (me ? ' · this page' : '') + '</div>'
            + '<div style="font-family:var(--font-mono);font-weight:700;color:var(--t-accent);font-size:0.95rem;margin:0.15rem 0">' + String(p.itemNum || '').replace(/</g, '&lt;') + '<span data-rr-cam="' + rrEsc(_rrGrpCamKey(p)) + '">' + _rrGrpCamHtml(rrPieceHasPicture(p)) + '</span></div>'   // T-2026-11-02-02: a picture, not a folder link
            + '<div style="font-size:0.74rem;color:var(--text-mid);line-height:1.5">Cond ' + cond + (box ? ' · ' + box : '') + (worth ? '<br>Worth ' + worth : '') + '</div>'
            // v0.9.1569 (audit step 5): Remove sits beside Edit/Photos — the
            // ONLY place a single piece leaves the group. Confirms per piece.
            + '<div style="display:flex;gap:0.35rem;margin-top:0.45rem">'
            + '<button onclick="event.stopPropagation();_grpEditMember(' + i + ')" style="flex:1;padding:0.3rem;border-radius:7px;border:1px solid #2980b9;background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 8%, var(--bg-card));color:var(--t-link);font-size:0.7rem;cursor:pointer;font-family:var(--font-body);font-weight:600">Edit / Photos</button>'
            + '<button onclick="event.stopPropagation();_grpRemoveMember(' + idx + ',' + i + ')" title="Remove this piece only — the rest of the group stays" style="padding:0.3rem 0.5rem;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--t-red);font-size:0.7rem;cursor:pointer;font-family:var(--font-body)">Remove</button>'
            + '</div>'
            + '</div>';
        }).join('')
      + '</div></div>';
  }

  // ── DETAILS GRID ──
  // v0.9.1571 (Brad: "need to be able to edit the detail sheet and be able
  // to add the different columns or take them away"): every field now
  // carries a STABLE id (rule 4 \u2014 never a label, labels get reworded and
  // custom columns get renamed), so the picker's saved choice survives.
  let details = [
    // 2026-12-04 (bulkedittypes; customer Tony's Main Type): the item's Category — Freight,
    // Passenger, Engines … — THE answer the Dashboard counts by (dashboard.js _ownedGroupOf).
    { id: 'category', label: 'Category', val: (pd && pd.owned && typeof _ownedGroupOf === 'function') ? (function () { try { return rrEsc(String(_ownedGroupOf(pd) || '')) || null; } catch (e) { return null; } })() : null },
    // 2026-11-26 (menardscars): THIS copy's own number on the car (Road Number) —
    // two Menards cars under one item number differ only here. Shown when filled.
    { id: 'roadNumber', label: (typeof rrTermOf === 'function' && rrTermOf('roadNumber')) ? rrTermOf('roadNumber').word : 'Road Number', val: pd && pd.roadNumber ? rrEsc(String(pd.roadNumber)) : null },
    { id: 'condition', label: 'Condition', val: cond ? `<span class="condition-pip ${condClass}"></span> ${cond}/10` : null },
    { id: 'allOriginal', label: 'All Original', val: pd && pd.allOriginal && pd.allOriginal !== 'Unknown' ? pd.allOriginal : null },
    { id: 'notOriginal', label: 'Not Original', val: pd && pd.notOriginalDesc ? rrEsc(pd.notOriginalDesc) : null },
    { id: 'hasBox', label: 'Has Box', val: pd ? (pd.hasBox === 'Yes' ? '\u2705 Yes' + (pd.boxCond ? ` (${pd.boxCond}/10)` : '') : pd.hasBox === 'No' ? 'No' : null) : null },
    { id: 'pricePaidItem', label: 'Price Paid (Item)', val: pd && pd.priceItem ? _currencySymbol() + parseFloat(pd.priceItem).toLocaleString() : null },
    { id: 'pricePaidBox', label: 'Price Paid (Box)', val: pd && pd.priceBox ? _currencySymbol() + parseFloat(pd.priceBox).toLocaleString() : null },
    { id: 'pricePaidComplete', label: 'Price Paid (Complete)', val: (pd && pd.priceComplete && (parseFloat(pd.priceComplete) || 0) !== (parseFloat(pd.priceItem) || 0)) ? _currencySymbol() + parseFloat(pd.priceComplete).toLocaleString() : null },
    { id: 'estWorth', label: 'Est. Worth', val: (function(){ var _v = pd && pd.userEstWorth ? parseFloat(pd.userEstWorth) : NaN; return isFinite(_v) ? _currencySymbol() + _v.toLocaleString() : null; })() },
    { id: 'marketVal', label: 'Market Value', val: it.marketVal && !isNaN(parseFloat(it.marketVal)) ? _currencySymbol() + parseFloat(it.marketVal).toLocaleString() : null },
    { id: 'datePurchased', label: 'Date Purchased', val: pd && pd.datePurchased ? _formatDate(pd.datePurchased) : null },
    // v0.9.782: seller link — resolves the Contact ID to a name (kicks a lazy
    // contacts load the first time so the NEXT open shows the name).
    { id: 'boughtFrom', label: 'Bought From', val: (function () {
        if (!pd || !pd.purchasedFrom) return null;
        var _ct = (state.contactsData || []).find(function (x) { return x.id === pd.purchasedFrom; });
        if (!_ct && typeof window._ctLoadContacts === 'function' && !(state.contactsData || []).length) { try { window._ctLoadContacts(); } catch (e) {} }
        return _ct ? rrEsc((typeof window._ctLabel === 'function') ? window._ctLabel(_ct.id) : (_ct.name || _ct.business)) : 'a saved contact';   // 2026-11-07: THE label (contacts.js _ctLabel) — a store-only contact has no person name
      })() },
    // v0.9.1506 (Session 81, Task #25): the import's testimony fields. Blank
    // for anything not imported, so non-importers see zero change (the
    // .filter(d => d.val) below drops empty rows).
    { id: 'yourGrade', label: 'Your Grade', val: pd && pd.yourGrade ? rrEsc(pd.yourGrade) : null },
    { id: 'yourDescription', label: 'Your Description', val: pd && pd.yourDescription ? String(pd.yourDescription).replace(/</g,'&lt;') : null },
    { id: 'imported', label: 'Imported', val: pd && pd.importBatch ? '\u2705 Yes' : null },
    { id: 'yearMade', label: 'Year Made', val: pd && pd.yearMade ? rrEsc(pd.yearMade) : null },
    { id: 'location', label: 'Location', val: pd && pd.location ? rrEsc(pd.location) : null },
    // v0.9.1514 (Phase 2): every enabled user field, in one loop, from the
    // single RR_USER_FIELDS definition. Blank values are dropped by the
    // .filter(d => d.val) below, so a user who enables nothing sees nothing.
    // v0.9.1988: + any field holding a value on THIS item, switch or no switch.
    ...((typeof rrUserFieldsForItem === 'function' ? rrUserFieldsForItem(pd) : (typeof rrEnabledUserFields === 'function' ? rrEnabledUserFields() : [])).map(function (f) {
      return { id: 'uf_' + f.key,   // v0.9.1571: the KEY is stable; the label is Brad's to rename
               label: (typeof rrFieldLabel === 'function' ? rrFieldLabel(f) : f.label),
               // v0.9.2027: a field that SHOWS a worked-out value (the master carton column) reads it
               val: f.show ? (String(f.show(pd) || '').replace(/</g, '&lt;') || null)
                           : ((pd && pd[f.key]) ? String(pd[f.key]).replace(/</g, '&lt;') : null) };
    })),
    { id: 'inventoryId', label: 'Inventory ID', val: pd && pd.inventoryId ? rrEsc(pd.inventoryId) : null },
    // 2026-11-29 (updateinfofields): THE answer (rrCopyHasIS) \u2014 by this copy's group, never by
    // item number alone (a second copy of the same number borrowed the first copy's sheet)
    { id: 'instructionSheet', label: (typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.panel) ? RR_ADD_PIECE.panel.label : 'Instruction Sheet', val: pd ? (rrCopyHasIS(pd) ? '\u2705 Yes' : 'No') : null },
    { id: 'errorItem', label: (typeof RR_ERROR_ITEM !== 'undefined' ? RR_ERROR_ITEM.label : 'Error Item'), val: pd ? ((pd.isError === 'Yes') ? '\u26a0\ufe0f Yes' + (pd.errorDesc ? ' \u2014 ' + String(pd.errorDesc).replace(/</g,'&lt;') : '') : 'No') : null },
  ];
  // v0.9.1571: the picker reads the field list THIS page just built \u2014 one
  // source, so custom columns appear under the names Brad gave them. The
  // reopen hook lets the picker redraw this exact page after a save.
  window._rrDetailFieldDefs = details.map(function (d) { return { id: d.id, label: d.label }; });
  // 2026-11-29 (notesondetails, Tony): Notes is a line on Edit fields too. Its box stays
  // its own full-width block under the card (long text) — rrNotesMode decides it.
  if (!_wantMode) window._rrDetailFieldDefs.push({ id: _rrNotesCfg().id, label: _rrNotesCfg().label });
  window._rrDetailReopen = function () { showItemDetailPage(idx, copyInvId); };
  var _dfCfg = (typeof _rrDetailFieldCfg === 'function') ? _rrDetailFieldCfg() : null;
  if (_dfCfg && !_wantMode) {
    // His saved choice wins: chosen fields, his order \u2014 and a chosen field
    // with nothing in it shows a dash (Brad's call, S84: gaps stay VISIBLE).
    var _dfById = {};
    details.forEach(function (d) { _dfById[d.id] = d; });
    details = _dfCfg.filter(function (fid) { return _dfById[fid]; }).map(function (fid) {
      var d = _dfById[fid];
      return { id: d.id, label: d.label, val: d.val || '<span style="color:var(--text-dim)">\u2014</span>' };
    });
  } else {
    // No saved choice = exactly the old card: blanks hidden — except a column
    // the person NAMED (v0.9.2018, [stated] Brad: "if i add a custom column,
    // have it automatically show in the item detail page"): it shows with a
    // dash until it is filled in, the same as a ticked field on a saved card.
    details = details.filter(function (d) { return d.val || _rrDetailNamedCustom(d.id); }).map(function (d) {
      return d.val ? d : { id: d.id, label: d.label, val: '<span style="color:var(--text-dim)">\u2014</span>' };
    });
  }
  if (_wantMode) {
    var _wmPrice = _wantEntry ? (_wantEntry.expectedPrice || _wantEntry.maxPrice) : '';
    window._wantEditCur = _wantEntry || null;   // v0.9.1492: the edit overlay reads this
    details = [
      { label: 'Condition Target', val: _wantEntry && _wantEntry.targetCondition ? _wantEntry.targetCondition : null },
      { label: 'Priority', val: _wantEntry && _wantEntry.priority ? _wantEntry.priority : null },
      { label: 'Max Price', val: _wmPrice ? _currencySymbol() + parseFloat(_wmPrice).toLocaleString() : null },
    ].filter(function(d){ return d.val; });
  }

  const matchedTo = pd && pd.matchedTo ? pd.matchedTo : '';
  const setId = pd && pd.setId ? pd.setId : '';

  html += `<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:1.25rem;margin-bottom:1.5rem">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem">
      <div style="font-family:var(--font-head);font-size:0.72rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--accent2)">Details</div>
      ${_wantMode ? '' : '<a href="javascript:_rrDetailFieldsPicker()" style="font-size:0.75rem;color:var(--accent2);text-decoration:none">Edit fields</a>'}
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:0.6rem 1.5rem">
      ${details.map(d => `<div style="display:flex;justify-content:space-between;padding:0.35rem 0;border-bottom:1px solid var(--border)">
        <span${(typeof RR_TERM_FOR !== 'undefined' && RR_TERM_FOR.detail[d.id]) ? rrTermAttrs(RR_TERM_FOR.detail[d.id]) : ''} style="font-size:0.78rem;color:var(--text-dim);font-weight:600">${d.label}</span>
        <span style="font-size:0.85rem;color:var(--text);text-align:right">${d.val}</span>
      </div>`).join('')}
    </div>
    ${(!_wantMode && pd && typeof rrShelveItemLineHtml === 'function') ? rrShelveItemLineHtml(pd, Object.keys(state.personalData || {}).filter(function (_k) { return state.personalData[_k] === pd; })[0] || '') : ''}
    ${_wantMode && _wantEntry ? `<div style="margin-top:0.6rem;text-align:right"><button onclick="_wantEditOpen()" style="padding:0.45rem 0.9rem;border-radius:8px;border:1.5px solid var(--accent2);background:none;color:var(--accent2);font-family:var(--font-body);font-size:0.8rem;font-weight:600;cursor:pointer">Edit want details</button></div>` : ''}`;

  // Matched / Set info
  if (matchedTo || setId || groupMembers.length) {
    html += `<div style="margin-top:0.75rem;padding-top:0.75rem;border-top:1px solid var(--border)">`;
    if (matchedTo) {
      const _mIcon = '';   // v0.9.1434 (Brad): train icons purged
      // Matched items are always in the collection
      const _mtPdKey = findPDKey(matchedTo, '');
      let _mtIdx = state.masterData.findIndex(md => md.itemNum === matchedTo);
      if (_mtIdx < 0 && _mtPdKey) {
        if (!window._poKeys) window._poKeys = [];
        let _mtPoIdx = window._poKeys.indexOf(_mtPdKey);
        if (_mtPoIdx < 0) _mtPoIdx = window._poKeys.push(_mtPdKey) - 1;
        _mtIdx = -(_mtPoIdx + 1000);
      }
      const _mtClickable = _mtPdKey && _mtIdx !== -1;
      var _mtInv = (state.personalData[_mtPdKey] && state.personalData[_mtPdKey].inventoryId) || '';
      html += `<div style="font-size:0.85rem;color:var(--text-mid);margin-bottom:0.3rem">${_mIcon} Matched to: ${_mtClickable
        ? '<a href="javascript:void(0)" onclick="' + _rrOpenJs(_mtIdx, _mtInv) + '" style="color:var(--t-accent);font-weight:700;text-decoration:underline;text-decoration-style:dotted;text-underline-offset:3px;cursor:pointer">' + matchedTo + '</a>'
        : '<strong style="color:var(--t-accent)">' + matchedTo + '</strong>'}</div>`;
    }
    if (setId) {
      html += `<div style="font-size:0.85rem;color:var(--text-mid);margin-bottom:0.3rem">\ud83d\udd17 Set: <strong style="color:var(--t-purple)">${setId}</strong></div>`;
    }
    if (groupMembers.length) {
      html += `<div style="font-size:0.78rem;color:var(--text-dim);margin-top:0.3rem">Grouped with: ${groupMembers.map(m => {
        // Grouped items are always in the collection — look up via personalData
        const _gPdKey = findPDKey(m.itemNum, m.variation);
        var _gInv = (state.personalData[_gPdKey] && state.personalData[_gPdKey].inventoryId) || '';
        if (_gPdKey) {
          // Check if also in masterData (positive index), otherwise use personal-only negative index
          let _gIdx = state.masterData.findIndex(md => md.itemNum === m.itemNum && (!m.variation || md.variation === m.variation));
          if (_gIdx < 0) {
            if (!window._poKeys) window._poKeys = [];
            let _poIdx = window._poKeys.indexOf(_gPdKey);
            if (_poIdx < 0) _poIdx = window._poKeys.push(_gPdKey) - 1;
            _gIdx = -(_poIdx + 1000);
          }
          return '<a href="javascript:void(0)" onclick="' + _rrOpenJs(_gIdx, _gInv) + '" style="color:var(--t-accent);font-family:var(--font-mono);text-decoration:underline;text-decoration-style:dotted;text-underline-offset:3px;cursor:pointer">' + m.itemNum + '</a>';
        }
        return '<span style="color:var(--t-accent);font-family:var(--font-mono)">' + m.itemNum + '</span>';
      }).join(', ')}</div>`;
    }
    html += `</div>`;
  }

  // Notes
  // 2026-11-29 (notesondetails, Tony: "the notes field disappeared"): the Edit fields
  // choice decides this box (rrNotesMode) — 'filled': only when the copy has a note (no
  // choice saved, or one saved before Notes was on the list — the old card); 'always':
  // ticked — a dash and "Add a note" (the Update Info box, where Notes always is) while
  // empty; 'hidden': unticked — not drawn, the note stays on the copy. Want pages keep
  // their own rule (the choice is not read there).
  var _wmNotes = (_wantMode && _wantEntry && _wantEntry.notes) ? (typeof _wlStripGrp === 'function' ? _wlStripGrp(_wantEntry.notes) : _wantEntry.notes) : '';
  var _ntMode = _wantMode ? 'filled' : rrNotesMode(_dfCfg);
  var _ntHas = !!((pd && pd.notes) || _wmNotes);
  if (_ntMode !== 'hidden' && (_ntHas || (_ntMode === 'always' && pd))) {
    var _NT = _rrNotesCfg();
    var _ntBody = _ntHas
      ? `<div style="font-size:0.85rem;color:var(--text);line-height:1.6;white-space:pre-wrap;word-break:break-word">${rrEsc(pd && pd.notes ? pd.notes : _wmNotes)}</div>`
      : `<div style="font-size:0.85rem;color:var(--text-dim)">— <a href="javascript:void(0)" onclick="showItemDetailPage_edit(${idx})" style="margin-left:0.4rem;color:var(--accent2);font-weight:600;text-decoration:none">${rrEsc(_NT.add)}</a></div>`;
    html += `<div style="margin-top:0.75rem;padding-top:0.75rem;border-top:1px solid var(--border)">
      <div style="font-size:0.78rem;color:var(--text-dim);font-weight:600;margin-bottom:0.3rem">${rrEsc(_NT.label)}</div>
      ${_ntBody}
    </div>`;
  }

  html += `</div>`;

  // ── PHOTO GALLERY ──
  // v0.9.728: group sheets show EVERY member's photos, labeled by piece.
  const _grpPhotoMembers = _isGroupSheet ? _grpFull.filter(function (p) { return rrPhotoLinkOf(p); }) : [];   // 2026-11-02: a box's Box Photo folder counts
  const _photoLink = rrPhotoLinkOf(pd);   // 2026-11-02: a box piece's Box Photo folder counts
  // v0.9.1009 (Brad): held in its own variable so it can be placed in the
  // desktop side column instead of appended to the bottom of the page.
  var _photoCard = '';
  if (!_wantMode) _photoCard = `<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:1.25rem">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem">
      <div style="font-family:var(--font-head);font-size:0.72rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--accent2)">Photos</div>
      ${_photoLink ? `<a class="rr-photo-folder-link" href="${_photoLink}" target="_blank" rel="noopener" style="font-size:0.75rem;color:var(--accent2);text-decoration:none">Open Drive Folder \u2197</a>` : ''}
    </div>
    ${_grpPhotoMembers.length
      ? '<div style="margin-bottom:0.9rem;border:1px solid var(--border);border-radius:10px;padding:0.7rem 0.85rem;background:var(--surface2)">'
        + '<div style="display:flex;align-items:center;gap:0.7rem;flex-wrap:wrap;margin-bottom:0.45rem">'
        + '<div style="font-size:0.7rem;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--accent3,#2ecc71)">\ud83d\udd17 Group Photos — the pieces together</div>'
        + '<button onclick="_grpAddGroupPhoto()" style="margin-left:auto;padding:0.3rem 0.75rem;border-radius:7px;border:1.5px solid var(--accent2);background:var(--surface);color:var(--accent2);font-family:var(--font-body);font-size:0.75rem;font-weight:600;cursor:pointer">\u2795 Add group photo</button>'
        + '<button class="rr-paste-btn" onclick="_grpAddGroupPhoto(true)" style="padding:0.3rem 0.75rem;border-radius:7px;border:1.5px dashed var(--border);background:var(--surface);color:var(--text-mid);font-family:var(--font-body);font-size:0.75rem;cursor:pointer">' + RR_PASTE.icon + ' ' + RR_PASTE.short + '</button>'   // 2026-11-01
        + '</div>'
        + '<div id="grp-photos-set" style="min-height:40px"><div style="color:var(--text-dim);font-size:0.78rem">Loading\u2026</div></div>'
        + '</div>'
        + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:0 1.25rem;align-items:start">'
        + _grpPhotoMembers.map(function (p, gi) {
          // v0.9.936 (Brad): each unit is its own column so paired units sit
          // BESIDE each other on wide screens instead of stacking.
          return '<div>'
            + '<div style="font-size:0.7rem;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--accent3,#2ecc71);margin:0.6rem 0 0.4rem">' + _grpRole(p) + ' — ' + String(p.itemNum||'').replace(/</g,'&lt;') + ' <a href="' + rrPhotoLinkOf(p) + '" target="_blank" rel="noopener" style="font-weight:400;text-transform:none;color:var(--accent2);text-decoration:none;letter-spacing:0">folder \u2197</a></div>'
            + '<div id="grp-photos-' + gi + '" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:0.75rem;min-height:40px"><div style="grid-column:1/-1;color:var(--text-dim);font-size:0.78rem">Loading…</div></div>'
            + '</div>';
        }).join('')
        + '</div>'
      : `<div id="item-detail-photos" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:0.75rem;min-height:80px">
      ${_photoLink ? '<div style="grid-column:1/-1;text-align:center;padding:1rem;color:var(--text-dim);font-size:0.82rem"><div class="spinner" style="margin:0 auto 0.5rem;width:20px;height:20px;border-width:2px"></div>Loading photos...</div>' : '<div style="grid-column:1/-1;text-align:center;padding:2rem 1rem;color:var(--text-dim)"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" opacity="0.3" style="margin:0 auto 0.5rem;display:block"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg><div style="font-size:0.85rem;margin-bottom:0.5rem">No photos uploaded yet</div><button class="rr-detail-photos-btn" onclick="showItemDetailPage_photos(' + idx + ')" style="padding:0.4rem 0.8rem;border-radius:7px;border:1.5px solid var(--gold);background:var(--bg-card);background:color-mix(in srgb, rgb(212,168,67) 8%, var(--bg-card));color:var(--gold);font-family:var(--font-body);font-size:0.78rem;cursor:pointer;font-weight:600">Add Photos</button></div>'}
    </div>`}
  </div>`;

  // ── Desktop: photos beside the DESCRIPTION only (v0.9.1010, Brad) ──
  // From 1000px up, the header/description and the photo card share a
  // two-column grid; the toolbar, details card and galleries run full width
  // BELOW the pair. The photo column takes all the space the text doesn't
  // use, so the picture finally fills the screen (Brad's red-outline ask).
  // Below 1000px nothing changes — the photo card sits at the bottom.
  //
  // Group sheets keep their per-member galleries at the bottom untouched;
  // they get a single side photo up top instead: the together/SET shot when
  // one can be found, else this unit's own RSV (loaded async below).
  var _wide = (window.innerWidth || 0) >= 1000;
  var _sideOK = !!_photoCard && !_grpPhotoMembers.length && _wide;
  var _grpSideOK = _wide && _grpPhotoMembers.length > 0 && !_wantMode;
  if (_sideOK) {
    container.innerHTML = '<div class="rr-detail-wrap"><div class="rr-detail-main">' + _headHtml + '</div>'
      + '<aside class="rr-detail-side">' + _photoCard + '</aside></div>' + html;
  } else if (_grpSideOK) {
    var _grpSideCard = '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:1.25rem">'
      + '<div style="font-family:var(--font-head);font-size:0.72rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--accent2);margin-bottom:0.75rem">Photo</div>'
      + '<div id="grp-side-photo" style="min-height:60px"><div style="text-align:center;padding:1rem;color:var(--text-dim);font-size:0.82rem"><div class="spinner" style="margin:0 auto 0.5rem;width:20px;height:20px;border-width:2px"></div>Loading photo...</div></div>'
      + '</div>';
    container.innerHTML = '<div class="rr-detail-wrap"><div class="rr-detail-main">' + _headHtml + '</div>'
      + '<aside class="rr-detail-side">' + _grpSideCard + '</aside></div>' + html + _photoCard;
  } else if (_isPhoneDetail && _photoCard) {
    // v0.9.1020 (Brad): phones see the PHOTO right under the title, then the
    // description/variation text, then buttons + details. (Group sheets keep
    // their per-member galleries at the bottom — _photoCard holds them, so
    // this places the galleries up top for groups too, which is what a phone
    // user wants: pictures first.)
    container.innerHTML = _headHtml + _photoCard
      + '<div style="margin:0.9rem 0 1.25rem">' + _descBlock + _cmdSlot + _maintSlot + '</div>' + html;
  } else {
    container.innerHTML = _headHtml + html + _photoCard;
  }

  // v0.9.1673 (Brad: "add the maintenance card preview here, be able to
  // click on it to view it"): maintenance.js fills #maint-preview with a
  // compact read-only summary of this copy's Maintenance card — open tasks
  // and their parts, last service, saved manuals — and the whole card
  // opens the real one. Owners/testers with an OWNED copy only; for
  // everyone else the placeholder stays empty and takes no space. Want-
  // list views (no copy to service) never get one.
  // 2026-10-31: the Command ID card (command-ids.js) — owned copies only.
  if (!_wantMode && pd && pd.owned && typeof window.rrCmdIdRenderCard === 'function') {
    try { window.rrCmdIdRenderCard(pd, it); }
    catch (eCmd) { console.warn('[cmdid] card failed', eCmd && eCmd.message); }
  }
  if (!_wantMode && pd && pd.owned && typeof window._maintRenderPreview === 'function') {
    try { window._maintRenderPreview(idx, it, pd); }
    catch (ePrev) { console.warn('[maint] preview failed', ePrev && ePrev.message); }
  }

  // v0.9.1566 (Brad: "these three boxes should be clickable and just change
  // the photo at the top") — clicking a member card swaps the hero to that
  // unit's Right Side View. No navigation, no edit; the Edit/Photos button
  // stops the bubble and keeps its old job.
  //
  // v0.9.1708 (silent-control audit, finding A1): below 1000px there is no
  // side hero, and this used to return without a word — a tappable box that
  // did nothing, the same class as the review card's › arrow (v1705). The
  // unit's own gallery IS on this page, further down, so on a narrow screen
  // a tap goes THERE — the box means "show me this unit's photos" on every
  // screen. A unit with no photos still says so.
  window._grpHeroSwap = async function (gi) {
    try {
      var p = _grpFull && _grpFull[gi];
      var _plink = rrPhotoLinkOf(p);   // 2026-11-02: a box piece's pictures are in its Box Photo folder
      if (!p || !_plink) { if (typeof showToast === 'function') showToast('No photos for that unit yet'); return; }
      var target = document.getElementById('grp-side-photo');
      if (!target) {
        var _mi = _grpPhotoMembers.indexOf(p);
        var _gal = _mi >= 0 ? document.getElementById('grp-photos-' + _mi) : null;
        if (!_gal) { if (typeof showToast === 'function') showToast('No photos for that unit yet'); return; }
        var _sec = _gal.parentElement || _gal;        // the unit's heading + gallery
        try { _sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (eS) { _sec.scrollIntoView(); }
        try {
          _sec.style.transition = 'box-shadow 0.4s';
          _sec.style.boxShadow = '0 0 0 3px var(--accent3)';   // the card's own accent; --accent3 exists in every theme
          setTimeout(function () { _sec.style.boxShadow = ''; }, 1400);
        } catch (eH) {}
        return;
      }
      var photos = rrPiecePhotos(p, await driveGetFolderPhotos(_plink));
      if (!photos || !photos.length) { if (typeof showToast === 'function') showToast('No photos for that unit yet'); return; }
      var pick = rrMainPhotoOf(photos);   // 2026-11-02: THE main-picture rule (a box: its first box shot)
      _buildPhotoGallery(target, [pick], { folderLink: _plink, canRename: true, stack: true });
    } catch (e) { console.warn('hero swap:', e); }
  };

  // Async: group side photo — prefer the together/SET shot (filed in the
  // lead unit's folder), fall back to THIS unit's RSV, then its first photo.
  if (_grpSideOK) {
    (async function () {
      var el = function () { return document.getElementById('grp-side-photo'); };
      function isSet(p) { return rrIsSetShot(p); }   // the ONE together-shot rule
      var pick = null, pickFolder = '';
      try {
        var lead = _grpPhotoMembers[0];
        var leadPhotos = lead && lead.photoItem ? await driveGetFolderPhotos(lead.photoItem) : null;
        if (leadPhotos && leadPhotos.length) {
          pick = leadPhotos.find(isSet) || null;
          if (pick) pickFolder = lead.photoItem;
        }
        var _ownLink = rrPhotoLinkOf(pd);   // 2026-11-02: on a box's page, the box's own pictures
        if (!pick && pd && _ownLink) {
          var ownPhotos = rrPiecePhotos(pd, (lead && _ownLink === lead.photoItem) ? leadPhotos : await driveGetFolderPhotos(_ownLink));
          if (ownPhotos && ownPhotos.length) {
            pick = rrMainPhotoOf(ownPhotos);
            pickFolder = _ownLink;
          }
        }
        if (!pick && leadPhotos && leadPhotos.length) {
          pick = rrMainPhotoOf(leadPhotos.filter(function (x) { return !isSet(x); })) || rrMainPhotoOf(leadPhotos);   // 2026-11-02: THE main-picture rule
          pickFolder = lead.photoItem;
        }
      } catch (e) { console.warn('Group side photo load:', e); }
      var target = el();
      if (!target) return;
      if (pick) {
        _buildPhotoGallery(target, [pick], { folderLink: pickFolder, canRename: true, stack: true });
      } else {
        target.innerHTML = '<div style="text-align:center;padding:1rem;color:var(--text-dim);font-size:0.82rem">No photos yet — see the galleries below</div>';
      }
    })();
  }

  // Async: group-sheet photos — one loader per member (v0.9.728)
  if (_grpPhotoMembers.length) {
    _grpPhotoMembers.forEach(function (p, gi) {
      driveGetFolderPhotos(rrPhotoLinkOf(p)).then(function (photos) {
        _rrGrpCamSet(p, photos);   // T-2026-11-02-02: the card's 📷 follows what this read found
        var el = document.getElementById('grp-photos-' + gi);
        if (!el) return;
        // v0.9.1632 (Brad's design): set/together shots live in the GROUP
        // PHOTOS section above — a member's gallery shows only its own views.
        photos = (photos || []).filter(function (p) { return !rrIsSetShot(p); });   // the ONE together-shot rule
        photos = rrPiecePhotos(p, photos);   // 2026-11-02: a box shows its box shots, even from the engine's folder
        if (!photos || !photos.length) { el.innerHTML = '<div style="grid-column:1/-1;color:var(--text-dim);font-size:0.78rem">No photos in this folder</div>'; return; }
        // v0.9.937 (Brad): hero + thumbnail-rail gallery per unit (rename via
        // the hero label, ✂ crops the photo shown large).
        // v0.9.1570 (Brad, S83: the wide set shot rendered as a "weird and
        // compacted" strip): stack the rail BELOW the hero — the 74px side
        // rail was stealing a third of an already-narrow member column, and
        // the member grid now shares the row's full width (auto-fit above).
        var _shared = _rrPieceSharesFolder(p);   // 2026-11-02: re-ordering a part of the engine's folder would move the engine's main picture
        _buildPhotoGallery(el, photos, { folderLink: rrPhotoLinkOf(p), canRename: true, arrange: !_shared, stack: true, mainPick: !_shared });
      }).catch(function () {
        var el = document.getElementById('grp-photos-' + gi);
        if (el) el.innerHTML = '<div style="grid-column:1/-1;color:var(--text-dim);font-size:0.78rem">Could not load photos</div>';
      });
    });
  }

  // ── v0.9.1632: the GROUP PHOTOS section (Brad's design, S88) ──
  // The SET-token photos from the LEAD's folder, shown on EVERY member's
  // page — the tender finally sees the together shots. Display-layer only:
  // no file moves, nothing re-keyed. The Add door uploads into the exact
  // folder this section reads, named by the ONE namer with the SET label
  // (v1630: no view token).
  if (_grpPhotoMembers.length) {
    (function () {
      var lead = _grpPhotoMembers[0];
      function isSet(p) { return rrIsSetShot(p); }   // the ONE together-shot rule
      driveGetFolderPhotos(lead.photoItem).then(function (leadPhotos) {
        var el = document.getElementById('grp-photos-set');
        if (!el) return;
        var setPhotos = (leadPhotos || []).filter(isSet);
        if (!setPhotos.length) { el.innerHTML = '<div style="color:var(--text-dim);font-size:0.78rem">No group photos yet \u2014 the together shot from the wizard lands here, or add one above.</div>'; return; }
        _buildPhotoGallery(el, setPhotos, { folderLink: lead.photoItem, canRename: true, arrange: true, stack: true });
      }).catch(function () {
        var el = document.getElementById('grp-photos-set');
        if (el) el.innerHTML = '<div style="color:var(--text-dim);font-size:0.78rem">Could not load the group photos</div>';
      });
      window._grpAddGroupPhoto = function (paste) {
        var inp = document.createElement('input');
        inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
        inp.onchange = async function () {
          var files = Array.prototype.filter.call(inp.files || [], function (f) { return /^image\//.test(f.type); });
          if (!files.length) return;
          var fid = (String(lead.photoItem || '').match(/folders\/([a-zA-Z0-9_-]+)/) || [])[1] || '';
          if (!fid) { if (typeof showToast === 'function') showToast('This group has no photo folder yet \u2014 add a regular photo first.', 4000, true); return; }
          var okCount = 0, _gMiss = 0;
          for (var i = 0; i < files.length; i++) {
            try {
              var ext = (String(files[i].name || '').split('.').pop() || 'jpg').toLowerCase().slice(0, 5);
              var name = ((typeof window._photoFileName === 'function')
                ? window._photoFileName(lead.itemNum, '', lead.inventoryId, String(lead.itemNum || '') + ' SET')
                : (String(lead.itemNum || 'group') + ' SET ' + Date.now())) + '.' + ext;
              await driveUploadPhoto(files[i], name, fid);
              okCount++;
            } catch (eU) { _gMiss++; console.warn('[group photo]', eU); }
          }
          // v0.9.2048 (C17): some-but-not-all says how many did NOT go up (it used to say only the good news)
          if (typeof showToast === 'function') showToast(okCount ? ('\u2713 ' + okCount + (okCount === 1 ? ' group photo added' : ' group photos added') + (_gMiss ? ' \u2014 ' + _gMiss + ' did not upload, add ' + (_gMiss === 1 ? 'it' : 'them') + ' again' : '')) : 'Upload failed \u2014 try again', _gMiss ? 6000 : 3500, !!_gMiss);
          if (okCount) rrDetailRepaint(300);   // v0.9.1765: by identity, not by remembered position
        };
        if (paste) rrPasteInto(inp); else inp.click();   // 2026-11-01: 📋 Paste takes the same road
      };
    })();
  }

  // Async: load photos
  // v0.9.1192 (Brad: "none of the detail pages show the pics") — a blank
  // photo-link cell does NOT mean "no photos". The Photo Inbox files pictures
  // into the item's Drive folder and writes the link afterwards; when that
  // write failed the pictures were still there, and this page was the one
  // surface that could not reach them (PHOTO_LINK_REGRESSION.md).
  // The LIST has had this fallback since v0.9.1123 — whose comments asserted,
  // in two separate files, that THIS page "already" had it. It never did.
  // Find-only: never creates a folder, so a genuinely photoless item costs one
  // lookup and its empty state stays exactly as it was.
  if (!_grpPhotoMembers.length) {
    // v0.9.1197: the ONE photo resolver (drive.js rrPhotoFolderFor).
    var _detailLinkP = (typeof rrPhotoFolderFor === 'function')
      ? rrPhotoFolderFor(pd)
      : Promise.resolve(_photoLink || '');
    _detailLinkP.then(function (_lnk) {
    // v0.9.1682: no folder at all → the maker's stock photo (by link, banner
    // on it) takes the gallery's place when the user chose one. Same below
    // for an empty folder; a box-only folder gets the stock card underneath.
    if (!_lnk) { if (typeof window._stockDetail === 'function') window._stockDetail(pd, it, 'empty'); return; }
    return driveGetFolderPhotos(_lnk).then(function(photos) {
      photos = rrPiecePhotos(pd, photos || []);   // 2026-11-02: a box shows its box shots
      const el = document.getElementById('item-detail-photos');
      if (!el) return;
      if (!photos || photos.length === 0) {
        if (typeof window._stockDetail === 'function' && window._stockLinkOf && window._stockLinkOf(pd)) { window._stockDetail(pd, it, 'empty'); return; }
        el.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:2rem 1rem;color:var(--text-dim)"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" opacity="0.3" style="margin:0 auto 0.5rem;display:block"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg><div style="font-size:0.85rem;margin-bottom:0.5rem">No photos in folder</div><button class="rr-detail-photos-btn" onclick="showItemDetailPage_photos(' + idx + ')" style="padding:0.4rem 0.8rem;border-radius:7px;border:1.5px solid var(--gold);background:var(--bg-card);background:color-mix(in srgb, rgb(212,168,67) 8%, var(--bg-card));color:var(--gold);font-family:var(--font-body);font-size:0.78rem;cursor:pointer;font-weight:600">Add Photos</button></div>';
        return;
      }
      // v0.9.937 (Brad): hero + thumbnail-rail gallery (RSV big, other views
      // as clickable thumbnails beside it; ✂ acts on the photo shown large).
      _buildPhotoGallery(el, photos, { folderLink: _lnk, canRename: false, arrange: !_rrPieceSharesFolder(pd), mainPick: !_rrPieceSharesFolder(pd),   // 2026-11-02: "Make this the main picture" (never on a box that borrows the engine's folder)
        stack: !!document.querySelector('.rr-detail-side') });   // v0.9.1009
      if (typeof window._stockDetail === 'function') window._stockDetail(pd, it, 'extra', photos);   // v0.9.1682: box-only folders
    });
    }).catch(function(e) {
      console.warn('Photo gallery load:', e);
      const el = document.getElementById('item-detail-photos');
      if (el) el.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:1rem;color:var(--text-dim);font-size:0.82rem">Could not load photos</div>';
    });
  }
}

// ── v0.9.1761: "which copy?", asked out loud ───────────────────────────────
// One overlay, two jobs: the header chip uses it to SWITCH copies, and any
// code that cannot name a copy on its own uses it to ASK instead of guessing.
// Every row is labelled with what actually tells two copies apart — condition,
// box, what you paid, when it was added, whether it has photos — and carries
// its own Inventory ID, which is the thing the app acts on.
function rrShowCopyPicker(idx) {
  var item = (idx >= 0 && state.masterData) ? state.masterData[idx] : null;
  // 2026-11-08 (notsure): the row AS THE PAGE'S COPY SHOWS IT (rrCopyRowView) — the same list the
  // page's "Copy n of m" chip counted; a copy saved "not sure" sits on its item's Var 1 row
  var _pinned = window._lastDetailPdKey ? state.personalData[window._lastDetailPdKey] : null;
  if (item && _pinned && typeof rrCopyRowView === 'function') item = rrCopyRowView(item, _pinned);
  if (!item || typeof rrOwnedCopyKeys !== 'function') return;
  var keys = rrOwnedCopyKeys(item.itemNum, item.variation);
  if (keys.length < 2) return;
  var cur = String(window._lastDetailCopyInv || '');
  var existing = document.getElementById('rr-copy-picker');
  if (existing) existing.remove();
  var overlay = document.createElement('div');
  overlay.id = 'rr-copy-picker';
  overlay.style.cssText = 'position:fixed;inset:0;background:var(--scrim);z-index:9600;display:flex;align-items:center;justify-content:center;padding:1rem';
  var rows = keys.map(function (k, i) {
    var p = state.personalData[k] || {};
    var inv = String(p.inventoryId || '');
    var bits = [];
    if (p.condition) bits.push('Condition ' + p.condition + '/10');
    if (p.hasBox) bits.push('Box' + (p.boxCondition ? ' ' + p.boxCondition + '/10' : ''));
    if (p.pricePaid) bits.push('Paid ' + ((typeof _currencySymbol === 'function' ? _currencySymbol() : '$') + p.pricePaid));
    var _d = (typeof rrBestDate === 'function') ? rrBestDate(p) : (p.dateAdded || p.datePurchased || '');
    if (_d) bits.push('Added ' + ((typeof _formatDate === 'function') ? _formatDate(_d) : _d));
    // 2026-12-02 (hasphotowords): "Has photos" only when the copy's folder HOLDS a picture —
    // the camera's one check (drive.js rrPhotoWordsFill), never the link alone
    var _pl = rrPhotoLinkOf(p);
    var _pw = (typeof rrPhotoWordAttrs === 'function')
      ? '<span' + rrPhotoWordAttrs(_pl, 'Has photos', 'No photos') + '>' + rrEsc(rrPhotoWordStart(_pl, 'No photos')) + '</span>'
      : rrEsc(_pl ? 'Has photos' : 'No photos');
    var isCur = inv && inv === cur;
    return '<button onclick="rrPickCopy(' + idx + ',\'' + rrJsArg(inv) + '\')" style="display:block;width:100%;text-align:left;padding:0.6rem 0.75rem;margin-bottom:0.45rem;border-radius:9px;cursor:pointer;font-family:var(--font-body);'
      + (isCur ? 'border:2px solid var(--accent);background:color-mix(in srgb, var(--accent) 12%, var(--bg-card));' : 'border:1.5px solid var(--border);background:var(--bg-card);') + '">'
      + '<div style="font-size:0.88rem;font-weight:700;color:var(--text)">Copy ' + (i + 1) + (isCur ? ' \u2014 the one you are looking at' : '') + '</div>'
      + '<div style="font-size:0.78rem;color:var(--text-mid);margin-top:0.15rem;line-height:1.5">' + rrEsc(bits.join(' \u00b7 ')) + (bits.length ? ' \u00b7 ' : '') + _pw + '</div>'
      + '<div style="font-size:0.7rem;color:var(--text-dim);font-family:var(--font-mono);margin-top:0.15rem">Inventory ID ' + rrEsc(inv || '(none yet)') + '</div>'
      + '</button>';
  }).join('');
  overlay.innerHTML = '<div style="background:var(--surface);border:1.5px solid var(--border);border-radius:14px;padding:1.4rem;max-width:420px;width:100%;max-height:80vh;max-height:80dvh;overflow:auto">'
    + '<div style="font-size:0.72rem;font-weight:700;letter-spacing:0.1em;color:var(--t-accent);text-transform:uppercase;margin-bottom:0.5rem">Which copy?</div>'
    + '<div style="font-size:0.88rem;color:var(--text);margin-bottom:0.2rem">You own <strong>' + keys.length + '</strong> of No. ' + rrEsc(item.itemNum || '') + '.</div>'
    + '<div style="font-size:0.8rem;color:var(--text-mid);margin-bottom:0.9rem;line-height:1.5">Everything on the page \u2014 editing, photos, selling, removing \u2014 acts on the copy you pick here.</div>'
    + rows
    + '<button id="rr-copy-cancel" style="width:100%;padding:0.5rem 1rem;margin-top:0.3rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text-mid);font-family:var(--font-body);font-size:0.85rem;cursor:pointer">Cancel</button>'
    + '</div>';
  document.body.appendChild(overlay);
  if (typeof rrPhotoWordsFill === 'function') rrPhotoWordsFill(overlay);
  if (window.BackStack && BackStack.wire) BackStack.wire(overlay);
  if (typeof bindOverlayClose === 'function') bindOverlayClose(overlay, function () { overlay.remove(); });
  var _c = overlay.querySelector('#rr-copy-cancel');
  if (_c) _c.onclick = function () { overlay.remove(); };
}
function rrPickCopy(idx, inv) {
  var o = document.getElementById('rr-copy-picker');
  if (o) o.remove();
  if (!inv) return;
  if (typeof showItemDetailPage === 'function') showItemDetailPage(idx, inv);
}
if (typeof window !== 'undefined') { window.rrShowCopyPicker = rrShowCopyPicker; window.rrPickCopy = rrPickCopy; }

// Helper functions for item detail page action buttons
// Detail-page Remove: delegate to the shared removeCollectionItem (which
// handles the confirm prompt, grouped-item modal, sheet deletion, and
// For-Sale/Upgrade cleanup), then navigate back to the list if the item is
// actually gone (i.e. the user didn't cancel the confirm).
async function _removeFromCollectionDetail(idx, itemNum, variation) {
  variation = (variation === '&apos;' || variation == null) ? '' : variation;
  var pdKey = (typeof _detailPdKey === 'function') ? _detailPdKey({itemNum: itemNum, variation: variation}) : ((typeof findPDKey === 'function') ? findPDKey(itemNum, variation) : null);
  var pd = pdKey ? state.personalData[pdKey] : null;
  // 2026-12-08 (secondcopy): the page named a copy and it is not there — never
  // hand removeCollectionItem a bare number (it would find the first copy).
  if (!pd && (window._lastDetailCopyInv || window._lastDetailNoCopy)) {
    if (typeof showToast === 'function') showToast('That copy is not in your collection any more — nothing was removed.', 4000, true);
    return;
  }
  var row = pd ? pd.row : null;
  if (typeof removeCollectionItem === 'function') {
    await removeCollectionItem(itemNum, variation, row, pd ? pd.inventoryId : '', rrRemoveLeaveNow());
  }
}

// v0.9.2016 ([stated] Brad: "when in a item detail page and you hit remove
// from collection, it goes back to the same page and it looks like nothing is
// happening ... we need for it to go back to the collection page as soon as
// you hit delete and not stay on the items page"). The page used to wait for
// the sheet, then asked "is ANY copy of this number still owned?" — with two
// copies the answer stayed yes, so it never left. Now, the moment the person
// confirms: the copy (or set) leaves the screen's memory and the app goes to
// My Collection; the sheet finishes in the background; anything the sheet
// refused comes back, with a message. ONE helper for every detail-page remove.
function rrRemoveLeaveNow() {
  var held = {};
  var goneSince = (typeof rrGoneSeq === 'function') ? rrGoneSeq() : 0;   // STALEPAGE: "gone" learned during THIS remove only
  return {
    onConfirmed: function (keys) {
      goneSince = (typeof rrGoneSeq === 'function') ? rrGoneSeq() : 0;
      keys.forEach(function (k) { if (state.personalData[k]) { held[k] = state.personalData[k]; delete state.personalData[k]; } });
      rrGoToCollectionAfterRemove();
      if (typeof showToast === 'function') showToast('Removing from your collection…', 2500);
    },
    onFailed: function (keys) {
      var back = 0;
      // STALEPAGE: a copy the sheet said was removed on another device is NOT
      // put back — it is gone, and "No. … was removed on another device" said so.
      keys.forEach(function (k) {
        if (!held[k] || state.personalData[k]) return;
        if (typeof rrCopyKnownGone === 'function' && rrCopyKnownGone(held[k].inventoryId || k, goneSince)) return;
        state.personalData[k] = held[k]; back++;
      });
      if (!back) return;
      try { if (typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (e) {}
      try { if (typeof renderBrowse === 'function') renderBrowse(); } catch (e) {}
      try { if (typeof buildDashboard === 'function') buildDashboard(); } catch (e) {}
      if (typeof showToast === 'function') showToast('Could not remove it from your sheet — it is still in your collection. Please try again.', 6000, true);
    },
  };
}
window.rrRemoveLeaveNow = rrRemoveLeaveNow;
// Back to the collection list the person came from (its filters kept), or
// to My Collection.
function rrGoToCollectionAfterRemove() {
  // STALEPAGE → 2026-11-11 (backtruth): nothing to take off a list here any
  // more. The item page's history step names the copy by Inventory ID, and the
  // device Back passes over a step whose copy has left the collection
  // (app.js _rrNavShowItem) — every such step, not only the newest
  // (T-2026-11-08-06: an OLDER visit to an item page brought the sold car back).
  var ls = window._lastBrowseState;
  if (ls && ls.owned && typeof _detailBackToBrowse === 'function') { _detailBackToBrowse(); return; }
  delete window._lastBrowseState;
  if (typeof goToMyCollection === 'function') goToMyCollection();
  else { showPage('browse'); if (typeof filterOwned === 'function') filterOwned(); }
  try { if (typeof buildDashboard === 'function') buildDashboard(); } catch (e) {}
}
window.rrGoToCollectionAfterRemove = rrGoToCollectionAfterRemove;

// STALEPAGE (2026-11-08, T-2026-11-05-01) — THE rule for a copy that has left
// the collection while something on screen still shows it. Two callers:
//   • Record Sale finished (wizard-save.js, the sold path) — the phone kept
//     saying "In Collection · 3 of 4" until it reloaded;
//   • a save, sale or remove learned the copy was removed on another device
//     (sheets.js _rrForgetGoneCopy) — the Update Info box stayed open on the
//     removed car after "No. … was removed on another device — nothing was
//     changed."
// What happens, by the copy's Inventory ID (or its store key), never a position:
//   1. a box open on that copy closes: the Update Info box (#item-panel-overlay
//      names its copy in data-rr-inv / data-rr-key) and the Add / Sell / List
//      window when it is working on that copy;
//   2. its item page is left for the same place Remove goes — the list it was
//      opened from, else My Collection (rrGoToCollectionAfterRemove; Brad,
//      v0.9.2016: "go back to the collection page … and not stay on the items
//      page"). A sale from the For Sale list already goes back to that list;
//   3. otherwise (the page shows another copy) opts.repaint redraws it by
//      identity, and the lists are redrawn when a copy was forgotten.
// Returns true when the page was left.
function rrCopyLeftCollection(ids, opts) {
  opts = opts || {};
  var want = (ids || []).map(function (x) { return String(x == null ? '' : x).trim(); }).filter(Boolean);
  if (!want.length) return false;
  var mine = function (v) { v = String(v == null ? '' : v).trim(); return !!v && want.indexOf(v) >= 0; };
  try {
    var ov = document.getElementById('item-panel-overlay');
    if (ov && (mine(ov.getAttribute('data-rr-inv')) || mine(ov.getAttribute('data-rr-key')))) ov.remove();
  } catch (eOv) {}
  try {
    var wm = document.getElementById('wizard-modal');
    var wd = (typeof wizard !== 'undefined' && wizard && wizard.data) || null;
    if (wm && wm.classList.contains('open') && wd
        && ['_collectionPdKey', 'selectedSoldKey', 'selectedForSaleKey', '_updatePdKey', '_fillTargetKey'].some(function (k) { return mine(wd[k]); })
        && typeof _doCloseWizard === 'function') _doCloseWizard();   // no "discard?" question: the copy is not there to save to
  } catch (eWz) {}
  var dp = document.getElementById('page-itemdetail');
  var onPage = !!(dp && dp.classList.contains('active'));
  if (onPage && (mine(window._lastDetailCopyInv) || mine(window._lastDetailPdKey))) { rrGoToCollectionAfterRemove(); return true; }   // by id, or the store key of a copy with no id
  if (onPage && opts.repaint && typeof rrDetailRepaint === 'function') rrDetailRepaint(0);
  if (opts.forgot) {
    try { if (typeof renderBrowse === 'function') renderBrowse(); } catch (e) {}
    try { if (typeof buildDashboard === 'function') buildDashboard(); } catch (e) {}
  }
  return false;
}
window.rrCopyLeftCollection = rrCopyLeftCollection;

// v0.9.837 (Brad): rotate/crop a photo from the item detail page. Fetches
// the full-size image as an authorized blob (avoids canvas tainting), opens
// the shared cropper (which now has Rotate), and on Apply REPLACES the Drive
// file in place via the ONE writer in photo-crop.js — no duplicates, thumbnail updates.
// ── v0.9.937 (Brad): hero + thumbnail-rail photo gallery ─────────────────
// RSV (first photo) shows natural-size as the hero; the other views are
// clickable thumbnails in a rail beside it (below it on phones). Clicking a
// thumbnail swaps it into the hero; ✂ crop and ✎ rename always act on the
// photo currently shown large. Swipe left/right on the hero (or focus it and
// use arrow keys) to flip through views. Used by BOTH the single-item detail
// page and each unit of a grouped item.
var _galSeq = 0;
function _buildPhotoGallery(el, photos, opts) {
  opts = opts || {};
  var galId = 'gal' + (++_galSeq);
  // v0.9.1009 (Brad): opts.stack forces hero-over-rail — the arrangement the
  // phone already uses — so the same gallery works in the narrow desktop
  // side column without a second code path.
  var narrow = !!opts.stack || (window.innerWidth || 0) < 700;
  var cur = 0;

  // v0.9.1293 (Brad, request #29): the detail page is THE surface for
  // arranging photos. Same shared logic as the edit panel's strip
  // (_rrSortGalleryPhotos / _rrGalCommitOrder / _rrGalCommitView) — drag a
  // thumbnail onto another to reorder, onto a view chip to assign the view.
  // Desktop only, like v0.9.1280; phones keep the tap gallery. And every
  // gallery now actually sorts Right-Side-first (or by the "NN· " order
  // stamps), instead of trusting Drive's alphabetical order to do it.
  _rrSortGalleryPhotos(photos);
  var arrange = !!opts.arrange && !window.IS_MOBILE_UA && photos.length > 1;
  var redraw = function () {
    if (!opts.folderLink) return;
    driveGetFolderPhotos(opts.folderLink).then(function (ph) {
      if (ph && ph.length) _buildPhotoGallery(el, ph, opts);
    });
  };

  el.innerHTML = '';
  el.style.cssText = 'display:flex;flex-direction:column;gap:0.5rem;min-height:40px';
  if (arrange) {
    el.appendChild(_rrViewChipRow(function (fid, key) { _rrGalCommitView(photos, fid, key, redraw); }));
  }
  // The hero + rail live in their own row so the chip row can sit above
  // them at full width.
  var galBody = document.createElement('div');
  galBody.style.cssText = 'display:flex;gap:0.6rem;align-items:flex-start;width:100%;'
    + (narrow ? 'flex-direction:column;' : '');
  el.appendChild(galBody);

  // Hero
  var heroWrap = document.createElement('div');
  heroWrap.style.cssText = 'flex:1;min-width:0;position:relative;' + (narrow ? 'width:100%;' : '');
  var heroLink = document.createElement('a');
  heroLink.tabIndex = 0;   // photoview (2026-11-11): the big picture opens in the app's own viewer (select() names the photo)
  heroLink.style.cssText = 'display:block;border-radius:10px;overflow:hidden;background:var(--surface2);position:relative;outline-offset:2px';
  var heroImg = document.createElement('img');
  heroImg.id = galId + '-hero';
  heroImg.alt = 'Item photo';
  // v0.9.1293: never a drag source — a dragged <img> ghosts its URL, and a
  // URL dropped on a view chip is not a photo id.
  heroImg.draggable = false;
  heroImg.style.cssText = 'width:100%;height:auto;max-height:70vh;max-height:70dvh;object-fit:contain;display:block';
  var heroLbl = document.createElement('div');
  heroLbl.style.cssText = 'position:absolute;bottom:0;left:0;right:0;background:linear-gradient(transparent,rgba(0,0,0,0.6));padding:0.35rem 0.55rem;'
    + (opts.canRename ? 'cursor:text;' : '');
  var heroLblTxt = document.createElement('div');
  heroLblTxt.style.cssText = 'font-size:0.68rem;color:#fff;font-family:var(--font-head);letter-spacing:0.05em;text-transform:uppercase';
  heroLbl.appendChild(heroLblTxt);
  heroLink.appendChild(heroImg); heroLink.appendChild(heroLbl);
  // v0.9.2043 (Brad): "Updating…" with a spinning arrow on the photo's top-right
  // corner while a crop or Restore original saves to Drive. v0.9.2049: drawn by
  // the ONE painter in photo-crop.js (_rrBusyPaint) — the big picture only names
  // its Drive photo (data-rrfid, set in select() below) and a redraw mid-save
  // gets the badge back on its own.
  // v0.9.1976 (Brad: "the crop, trash and undo buttons take up most of the
  // screen, we need to have this above the picture not on the picture" →
  // "yes"): the three photo buttons sit in a slim row ABOVE the picture,
  // right-aligned, each with its word — never on the photo. (They were 26 px
  // squares placed by hand on the photo's corner; on a phone .rr-tap made
  // them 44 px and they piled up over the picture.) Worded labels, so
  // .rr-tap-wide (the phone tap floor that lets the button grow to its words).
  // All three still act on the photo shown large (select() wires them).
  //
  // 2026-12-08 (itempagetidy, PLAN_2026-12-08_ITEM_PAGE_TIDY.md; [stated] Brad 15:39 CT
  // "the crop delete and to inbox button are too big. the crop should be small and to
  // the top right of the picture" \u2192 15:47 CT "yes" to the picture he was shown): a small
  // \u2702 and \u22EF on the picture's top-right corner (supersedes v0.9.1976's row above it \u2014
  // three worded buttons were the problem then; two small round icons now). \u22EF opens
  // the photo's menu: Move to Photo Inbox, Open Drive folder, then Delete photo in red
  // and last. Words: RR_ITEM_MENUS.photo (config.js). All still act on the photo shown
  // large (select() below wires them).
  var _PW = RR_ITEM_MENUS.photo;   // the words, in one place (config.js)
  var photoTools = document.createElement('div');
  photoTools.className = 'rr-photo-tools';
  var _icon = function (glyph, title, cls) {
    var b = document.createElement('button');
    b.type = 'button';
    b.title = title; b.setAttribute('aria-label', title);
    b.className = 'rr-photo-ico ' + cls;
    b.textContent = glyph;
    return b;
  };
  var _line = function (glyph, word, title) {
    var b = document.createElement('button');
    b.type = 'button';
    b.title = title;
    b.innerHTML = '<span aria-hidden="true">' + glyph + '</span> <span>' + rrEsc(word) + '</span>';
    return b;
  };
  // v0.9.1499 (Brad): Delete and Send-back-to-Inbox on the big gallery --
  // the page he actually looks at had no delete, and a misfiled photo had
  // no road back to the inbox at all. Both act on the photo shown large.
  var inboxBtn = _line('\u21A9', _PW.inbox, 'Send this photo back to the Photo Inbox to re-file it');
  var delBtn = _line('\uD83D\uDDD1', _PW.del, 'Delete this photo (moves to Drive trash \u2014 recoverable)');
  var editBtn = _icon('\u2702', _PW.crop, 'rr-photo-crop');
  var moreBtn = _icon('\u22EF', _PW.more, 'rr-photo-more');
  var folderA = null;
  if (opts.folderLink) {
    folderA = document.createElement('a');
    folderA.href = opts.folderLink; folderA.target = '_blank'; folderA.rel = 'noopener';
    folderA.innerHTML = '<span aria-hidden="true">\uD83D\uDCC1</span> <span>' + rrEsc(_PW.folder) + ' \u2197</span>';
  }
  var photoPool = document.createElement('div');
  photoPool.className = 'rr-act-pool'; photoPool.hidden = true;
  photoPool.appendChild(inboxBtn); if (folderA) photoPool.appendChild(folderA); photoPool.appendChild(delBtn);
  moreBtn.onclick = function (ev) {
    ev.preventDefault(); ev.stopPropagation();
    rrActMenuShow(moreBtn, _PW.title,
      [{ el: inboxBtn }, { el: folderA }, { el: delBtn, danger: true }].filter(function (x) { return !!x.el; }), photoPool);
  };
  photoTools.appendChild(editBtn); photoTools.appendChild(moreBtn);
  heroWrap.appendChild(heroLink);
  heroWrap.appendChild(photoTools);
  heroWrap.appendChild(photoPool);
  galBody.appendChild(heroWrap);
  // The card's own "Open Drive Folder \u2197" link above the photos is in the \u22EF menu now —
  // only for the page's OWN photo card (a group page's member and set galleries open
  // other folders). The card is marked; app.css hides its link only while a gallery
  // with a \u22EF is in it, so the link comes back the moment the last photo is gone.
  if (folderA && (el.id === 'item-detail-photos' || el.id === 'ni-detail-photos')) {
    try {
      var _cardUp = el.parentElement;
      for (var _u = 0; _u < 4 && _cardUp; _u++) {
        if (_cardUp.querySelector && _cardUp.querySelector('.rr-photo-folder-link')) { _cardUp.classList.add('rr-photo-card'); break; }
        _cardUp = _cardUp.parentElement;
      }
    } catch (eFl) {}
  }

  // Rail (only when there is more than one photo)
  var rail = null, thumbs = [], mainBtn = null;
  if (photos.length > 1) {
    rail = document.createElement('div');
    rail.style.cssText = narrow
      ? 'display:flex;flex-direction:row;gap:0.5rem;width:100%;overflow-x:auto;padding-bottom:2px'
      : 'display:flex;flex-direction:column;gap:0.5rem;width:74px;flex-shrink:0;max-height:70vh;max-height:70dvh;overflow-y:auto';
    photos.forEach(function (p, i) {
      var t = document.createElement('div');
      t.title = (p.name || '').replace(/\.[^.]+$/, '')
        + (arrange ? ' — drag onto another photo to reorder, or drag it up to the labels to set its view' : '');
      t.style.cssText = 'position:relative;border-radius:7px;overflow:hidden;cursor:pointer;flex-shrink:0;'
        + 'width:74px;height:56px;background:var(--surface2);border:2px solid var(--border)';
      var ti = document.createElement('img');
      ti.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block';
      var tl = document.createElement('div');
      tl.style.cssText = 'position:absolute;bottom:0;left:0;right:0;background:rgba(0,0,0,0.6);font-size:0.55rem;color:#fff;text-align:center;padding:1px 2px;font-family:var(--font-head);letter-spacing:0.04em;text-transform:uppercase;white-space:nowrap;overflow:hidden';
      // A photo with a view token wears the view's short name; anything else
      // keeps its last word (minus any "NN· " order stamp) as before.
      var _vKey = _rrViewOfName(p.name);
      var _vDef = _vKey && (typeof ITEM_VIEWS !== 'undefined' ? ITEM_VIEWS : []).find(function (v) { return v.key === _vKey; });
      tl.textContent = (_vDef && _vDef.abbr)
        || (rrIsSetShot(p) ? 'Set shot' : '')   // v0.9.1630; the ONE together-shot rule
        || ((p.name || '').replace(/\.[^.]+$/, '').replace(/^\d{2}· /, '').split(' ').pop())
        || ('#' + (i + 1));
      t.appendChild(ti); t.appendChild(tl);
      t.onclick = function () { select(i); };
      if (arrange) {
        t.draggable = true;
        ti.draggable = false;   // the tile drags; a dragged <img> ghosts a URL instead
        t.ondragstart = function (e) {
          e.dataTransfer.setData('text/plain', p.id);
          e.dataTransfer.effectAllowed = 'move';
          t.style.opacity = '0.45';
        };
        t.ondragend = function () { t.style.opacity = ''; };
        t.ondragover = function (e) { e.preventDefault(); t.style.borderColor = _RR_GAL_BLUE; };
        t.ondragleave = function () { t.style.borderColor = (thumbs.indexOf(t) === cur) ? 'var(--accent)' : 'var(--border)'; };
        t.ondrop = function (e) {
          e.preventDefault(); e.stopPropagation();
          var fid = e.dataTransfer.getData('text/plain');
          if (!fid || fid === p.id) { select(i); return; }
          var ids = photos.map(function (x) { return x.id; });
          var from = ids.indexOf(fid), to = ids.indexOf(p.id);
          if (from < 0 || to < 0) return;
          ids.splice(to, 0, ids.splice(from, 1)[0]);
          _rrGalCommitOrder(photos, ids, redraw);
        };
      }
      rail.appendChild(t);
      thumbs.push(t);
      try { loadDriveThumb(p.id, ti, t, p.thumbnailLink || null, 'lo'); } catch (e) {}
    });
    galBody.appendChild(rail);
    // 2026-11-02 ([stated] Brad: "i need a button on the strip at the bottom
    // that says, make this the main picture" → "yes"): under the strip, on
    // EVERY screen — iPad and phone too (dragging is computer-only). It acts on
    // the photo shown large; the first photo wears a ★ and the button says so.
    if (opts.mainPick && opts.folderLink) {
      var _MP = window.RR_MAIN_PHOTO || {};
      mainBtn = document.createElement('button');
      mainBtn.type = 'button';
      mainBtn.className = 'rr-tap-wide rr-main-photo-btn';
      mainBtn.style.cssText = 'display:inline-flex;align-items:center;gap:0.35rem;padding:0.4rem 0.8rem;border-radius:8px;'
        + 'border:1.5px solid var(--accent2);background:var(--surface2);color:var(--text);font-family:var(--font-body);'
        + 'font-size:0.82rem;font-weight:600;cursor:pointer;line-height:1.15';
      mainBtn.onclick = async function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        if (cur === 0 || mainBtn.disabled) return;
        var pick = photos[cur];
        mainBtn.disabled = true;
        mainBtn.textContent = _MP.busy || 'Saving\u2026';
        var done = false;
        try { done = await rrGalMakeMain(photos, pick.id, redraw); }
        catch (eM) { console.warn('[main picture]', eM); if (typeof showToast === 'function') showToast(_MP.failed || 'Try again.', 4000, true); }
        if (!done) { mainBtn.disabled = false; select(cur); }
      };
      var mainRow = document.createElement('div');
      mainRow.className = 'rr-main-photo-row';
      mainRow.style.cssText = 'display:flex;justify-content:flex-start;width:100%';
      mainRow.appendChild(mainBtn);
      el.appendChild(mainRow);
      var star = document.createElement('div');
      star.className = 'rr-main-star';
      star.title = _MP.is || '';
      star.textContent = '\u2605';
      star.style.cssText = 'position:absolute;top:1px;left:3px;font-size:0.85rem;line-height:1;color:var(--gold,#d4a843);text-shadow:0 0 3px rgba(0,0,0,0.85)';
      thumbs[0].appendChild(star);
    }
  }

  function heroSrcFor(p) {
    if (p.thumbnailLink) return p.thumbnailLink.replace(/=s\d+(-c)?$/, '=s1200');
    return '';
  }
  function select(i) {
    if (i < 0) i = photos.length - 1;
    if (i >= photos.length) i = 0;
    cur = i;
    var p = photos[cur];
    rrPhotoLinkWire(heroLink, p.id, p.name || '');
    heroLblTxt.innerHTML = ((p.name || '').replace(/\.[^.]+$/, '').replace(/^\d{2}· /, '').replace(/</g, '&lt;')).toUpperCase()
      + (opts.canRename ? ' <span style="opacity:0.6">\u270e</span>' : '');
    heroImg.onerror = function () {
      heroImg.onerror = null;
      try { loadDriveThumb(p.id, heroImg, heroLink, null, 'hi'); } catch (e) {}
    };
    var src = heroSrcFor(p);
    if (src) heroImg.src = src;
    else { try { loadDriveThumb(p.id, heroImg, heroLink, null, 'hi'); } catch (e) {} }
    heroImg.setAttribute('data-rrfid', p.id || '');   // v0.9.2043/2049: names the photo for the "Updating…" painter
    try { if (typeof window._rrBusyPaint === 'function') window._rrBusyPaint(); } catch (eBP) {}
    editBtn.onclick = function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      _detailPhotoEdit(p.id, p.name || '', opts.folderLink || '', heroImg.id);
    };
    delBtn.onclick = function (ev) {   // v0.9.1499
      ev.preventDefault(); ev.stopPropagation();
      if (typeof _deleteCollectionPhoto === 'function') _deleteCollectionPhoto(p.id, p.name || '', null);
    };
    inboxBtn.onclick = function (ev) {   // v0.9.1499
      ev.preventDefault(); ev.stopPropagation();
      _rrPhotoBackToInbox(p.id, p.name || '', opts.folderLink || '');
    };
    if (opts.canRename) {
      heroLbl.onclick = function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        window._grpRenamePhoto(p.id, heroLblTxt);
      };
    }
    thumbs.forEach(function (t, ti2) {
      t.style.borderColor = (ti2 === cur) ? 'var(--accent)' : 'var(--border)';
      t.style.opacity = (ti2 === cur) ? '1' : '0.85';
    });
    if (mainBtn) {   // 2026-11-02: the main-picture button follows the photo shown large
      var _MPw = window.RR_MAIN_PHOTO || {};
      var _isMain = (cur === 0);
      mainBtn.disabled = _isMain;
      mainBtn.style.opacity = _isMain ? '0.75' : '1';
      mainBtn.style.cursor = _isMain ? 'default' : 'pointer';
      mainBtn.setAttribute('aria-pressed', _isMain ? 'true' : 'false');
      mainBtn.innerHTML = '<span aria-hidden="true">' + (_isMain ? '\u2605' : '\u2606') + '</span><span>'
        + rrEsc(_isMain ? (_MPw.is || '') : (_MPw.make || '')) + '</span>';
    }
  }

  // Swipe on the hero (phones) + arrow keys when the hero is focused
  if (photos.length > 1) {
    var _tx = null;
    heroLink.addEventListener('touchstart', function (e) { _tx = e.touches && e.touches[0] ? e.touches[0].clientX : null; }, { passive: true });
    heroLink.addEventListener('touchend', function (e) {
      if (_tx === null) return;
      var dx = (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientX : _tx) - _tx;
      _tx = null;
      if (Math.abs(dx) > 40) { select(cur + (dx < 0 ? 1 : -1)); e.preventDefault(); }
    });
    heroLink.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); select(cur + 1); }
      if (e.key === 'ArrowLeft')  { e.preventDefault(); select(cur - 1); }
    });
  }

  select(0);
}
if (typeof window !== 'undefined') window._buildPhotoGallery = _buildPhotoGallery;

async function _detailPhotoEdit(fileId, fileName, folderLink, imgId) {
  if (typeof _openCropper !== 'function' || typeof _cropOpenDriveFile !== 'function') return;
  if (window._offlineMode) { if (typeof showToast === 'function') showToast("You're offline — editing photos needs a connection", 3500, true); return; }
  // v0.9.1238: this function is HANDED the file id and used to discard it,
  // passing a folder and a name to be searched instead. The id is the answer.
  // v0.9.1872: and it is resolved FIRST — the name only when there is no id —
  // because the screen that opens is the Drive-aware one: it shows the
  // ORIGINAL with the current crop drawn on it when the photo was cropped
  // before, and offers Restore original. (photo-crop.js _cropOpenDriveFile)
  var id = fileId || await _cropResolveId(folderLink, fileName);
  if (!id) { if (typeof showToast === 'function') showToast('Could not find this photo in Drive — try again', 3500, true); return; }
  await _cropOpenDriveFile(id, {
    onDone: function (ok, blob) {
      if (ok) {
        if (typeof showToast === 'function') showToast('\u2713 Photo updated');
        var img = (imgId && document.getElementById(imgId)) || document.getElementById('idp-' + id) || document.getElementById('nip-' + id);
        if (img && blob) img.src = URL.createObjectURL(blob);
        // v0.9.1631 (Brad's hero): the id lookup above misses some galleries —
        // re-render the page so EVERY rendering of this photo shows the crop
        // (the healed caches serve the fresh bytes).
        try {
          var _dpg = document.getElementById('page-itemdetail');
          // v0.9.1765: THIS is the line that drew 84511 over Brad's item after a
          // crop. Repaint by identity; the position is worked out fresh.
          if (_dpg && _dpg.classList.contains('active')) rrDetailRepaint(250);
        } catch (eRR) {}
      } else if (typeof showToast === 'function') {
        showToast('Could not save the edited photo — the photo in Drive is unchanged. Try again.', 3500, true);
      }
    },
  });
}
if (typeof window !== 'undefined') window._detailPhotoEdit = _detailPhotoEdit;

// v0.9.1499 (Brad): a misfiled photo goes BACK to the Photo Inbox, where the
// fixed attach flow can re-file it onto the right copy. Just a Drive move --
// nothing deleted, nothing renamed, and the inbox picks it up as a fresh
// untagged photo on its next open.
async function _rrPhotoBackToInbox(fileId, fileName, folderLink) {
  if (!fileId) return;
  var label = String(fileName || 'photo').replace(/\.[^.]+$/, '');
  var ok = await appConfirm('Send "' + rrEsc(label) + '" back to the Photo Inbox?\n\nIt leaves this item and shows up in the inbox, where you can re-file it onto the right copy.', { title: 'Send back to the inbox', ok: 'Send back' });
  if (!ok) return;
  try {
    if (typeof window._pinInboxFolderId !== 'function') throw new Error('Inbox folder not available');
    var inboxFid = await window._pinInboxFolderId();
    var fromFid = (String(folderLink || '').match(/folders\/([a-zA-Z0-9_-]+)/) || [])[1] || '';
    if (!inboxFid || !fromFid) throw new Error('Missing folder');
    await driveMoveFileToFolder(fileId, fromFid, inboxFid);
    if (typeof showToast === 'function') showToast('\u2713 Photo sent back to the Photo Inbox');
    rrDetailRepaint(200);   // v0.9.1765: by identity, not by remembered position
  } catch (e) {
    console.warn('[back-to-inbox]', e);
    if (typeof showToast === 'function') showToast('Could not send the photo back \u2014 try again', 4000, true);
  }
}
if (typeof window !== 'undefined') window._rrPhotoBackToInbox = _rrPhotoBackToInbox;

// v0.9.695: repair a personalData row number that is missing or the fake
// 99999 placeholder (older manual/IS saves stamped it) by locating the row's
// inventoryId in the sheet. Without this, EVERY update on such an item fails
// with a Sheets "exceeds grid limits" 400 (Brad's abacus).
async function _healPdRow(pd) {
  if (!pd || (pd.row && pd.row !== 99999)) return pd;
  if (!pd.inventoryId || typeof sheetsGet !== 'function') return pd;
  var col = (typeof personalColLetter === 'function') ? personalColLetter('inventoryId') : null;
  if (!col) return pd;
  var res = await sheetsGet(state.personalSheetId, PERSONAL_TAB + '!' + col + '3:' + col);
  var vals = (res && res.values) || [];
  for (var i = 0; i < vals.length; i++) {
    if (String((vals[i] || [])[0] || '').trim() === String(pd.inventoryId).trim()) {
      pd.row = i + 3;   // data starts at row 3
      return pd;
    }
  }
  throw new Error('Could not locate this item\'s row in the sheet — reload the app and try again');
}
window._healPdRow = _healPdRow;

// v0.9.730 (Brad): rename a photo right from the group gallery so shared-
// folder pair shots can be marked "205-P RSV" vs "205-D RSV".
window._grpRenamePhoto = async function (fileId, labelEl) {
  try {
    var cur = (labelEl.textContent || '').replace(/\s*✎\s*$/, '').trim();
    var next = await appPrompt('Give this photo a new name (e.g. "205-P RSV" or "205-D RSV").', cur, { title: 'Rename photo', ok: 'Rename' });
    if (!next || next.trim() === '' || next.trim() === cur) return;
    if (typeof driveRequest !== 'function') { showToast('Drive not available', 3000, true); return; }
    await driveRequest('PATCH', '/files/' + fileId, { name: next.trim() + '.jpg' });
    var inner = labelEl.querySelector('div') || labelEl;
    inner.innerHTML = next.trim().replace(/</g, '&lt;').toUpperCase() + ' <span style="opacity:0.6">✎</span>';
    showToast('✓ Photo renamed');
  } catch (e) { showToast(rrSaveError(e, 'the new photo name', { kept: false }), 3500, true); }
};

// v0.9.728: open a group member's edit/photos panel from the group sheet.
window._grpEditMember = function (i) {
  var k = (window._grpMemberKeys || [])[i];
  if (!k || !state.personalData[k]) return;
  var p = state.personalData[k];
  var idx = -1;
  if (String(p.era || '') !== 'Manual' && typeof findMaster === 'function') {
    var m = findMaster(p.itemNum, p.variation, p);
    idx = m ? _masterIdxOf(m) : -1;
  }
  window._lastDetailPdKey = k;
  showItemPanel(idx, k, 'edit');
};

// v0.9.1569 (audit step 5): per-piece removal lives HERE, on the member
// cards — the list-level dialog removes or breaks up the WHOLE set. Calls
// the shared remover with scope 'piece', which confirms just that piece.
// Afterwards: if the removed piece was the page being shown, go back to the
// list; otherwise redraw this detail page without the removed card.
window._grpRemoveMember = async function (idx, i) {
  var k = (window._grpMemberKeys || [])[i];
  var p = k ? state.personalData[k] : null;
  if (!p) return;
  var wasSelf = String(p.inventoryId || '') !== '' && String(p.inventoryId) === String(window._lastDetailCopyInv || '');
  // v0.9.2016: the piece whose page is open → leave the moment it is confirmed
  var _rmOpts = wasSelf ? Object.assign(rrRemoveLeaveNow(), { scope: 'piece' }) : { scope: 'piece' };
  await removeCollectionItem(p.itemNum, p.variation || '', p.row || 0, p.inventoryId || '', _rmOpts);
  if (wasSelf) return;                 // already back on the list (or put back, with a message)
  if (state.personalData[k]) return;   // cancelled or refused — nothing changed
  if (typeof showItemDetailPage === 'function') showItemDetailPage(idx, window._lastDetailCopyInv);
};

// ══ v0.9.2025 — ADD A PIECE TO GROUP ════════════════════════════════════
// Brad, 2026-10-25: a customer deleted his engine's box out of its group and
// could not find any way to put it back — the group strip had Remove but no
// Add. The item page now has "Add a Piece to Group" (words: RR_ADD_PIECE,
// config.js). It offers only the pieces this copy's group does not have and
// opens the app's own Add flows for them, aimed at THIS copy:
//   Box, Master Carton → the Box Only flow (wizard.data._boxKind 'box'/'mbox')
//   Instruction Sheet  → the Instruction Sheet flow
// The copy is carried by its inventory ID (never a list position or the item
// number alone — two copies of one engine must not be confused), and its era
// and maker ride along so an MTH engine's box is saved as MTH.
// Saves: wizard-save.js (box block, saveInstructionSheet); the group they join
// comes from rrGroupIdForCopy there. Test: tests/add_piece_2025_tests.js.
// ── v0.9.2029: THE group heading and role words (were local to the item page) ──
function rrGroupRole(p) {
  var n = String((p && p.itemNum) || '').toUpperCase();
  if (p && p._isIS || /-IS$/.test(n)) return 'Instruction Sheet';
  if (/-MBOX$/.test(n)) return 'Master Carton';
  if (/-BOX$/.test(n)) return 'Box';
  if (typeof isTender === 'function' && isTender(n)) return 'Tender';
  if (/C$/.test(n.replace(/-(P|D)$/, ''))) return 'B Unit';
  if (/-D$/.test(n)) return 'Dummy A Unit';
  if (/-P$/.test(n)) return 'Powered A Unit';
  // v0.9.2036 (Lars: "ENGINE — 6-21787 Blue Comet set"): the lead piece is named
  // by what it IS — its type bucket (the catalog row's, or a manual item's own
  // type: _ownedBucketOf, dashboard.js). Locomotive buckets say "Engine"
  // (RR_GROUP_ENGINE_BUCKETS, config.js); a set says "Set"; a car says its kind.
  var b = (typeof _ownedBucketOf === 'function') ? String(_ownedBucketOf(p) || '') : '';
  if (b && typeof RR_GROUP_ENGINE_BUCKETS !== 'undefined' && RR_GROUP_ENGINE_BUCKETS[b]) return 'Engine';
  return b || 'Item';
}
var RR_GROUP_RANK = { 'Engine': 0, 'Powered A Unit': 0, 'Dummy A Unit': 1, 'B Unit': 2, 'Tender': 3, 'Instruction Sheet': 4, 'Box': 5, 'Master Carton': 6 };
// v0.9.2036: THE group order. A lead piece of any kind (Engine, Set, Boxcar …)
// sorts first; the pieces that go with it follow in RR_GROUP_RANK order.
function rrGroupRank(role) { var r = RR_GROUP_RANK[role]; return r === undefined ? 0 : r; }
// The group strip's heading ("205 AA Set", "2046 Engine + Tender", "Grouped
// Set") from the group's units (no boxes / sheets), lead first. wrap = true
// draws the kind of group as a defined word (v0.9.2027 terms).
function rrGroupHeading(units, wrap) {
  units = units || [];
  var cfg = (units.length > 1 && typeof groupConfigLabel === 'function')
    ? groupConfigLabel(units[0].itemNum, units.slice(1).map(function (p) { return p.itemNum; })) : '';
  var _lead = units[0] ? String(units[0].itemNum || '') : '';
  var _base = _lead.replace(/-(P|D)$/i, '');
  var _tw = function (k, h) { return (wrap && typeof rrTermWrap === 'function') ? rrTermWrap(k, h) : h; };
  if (cfg === 'Engine + Tender') return _base + ' ' + _tw('engineTender', 'Engine + Tender');
  if (cfg && cfg !== 'Set') return _base + ' ' + (/^A{1,2}B?A?$/.test(cfg) ? _tw('dieselSets', cfg + ' Set') : cfg + ' Set');
  return _tw('groupedSet', 'Grouped Set');
}
// The words for the Add steps' line when "Add Another Item" aimed them at a
// copy: "Adding to the 205 AA Set", or — a copy with no other item in its
// group yet — "Joins the group with No. 2343".
function rrAddToGroupBannerText(pd) {
  var C = (typeof RR_ADD_PIECE !== 'undefined') ? RR_ADD_PIECE : null;
  if (!C || !C.banner || !pd) return '';
  var units = [];
  if (pd.groupId) {
    Object.keys(state.personalData || {}).forEach(function (k) {
      var p = state.personalData[k];
      if (p && p.owned && p.groupId === pd.groupId && !C.pieceRe.test(String(p.itemNum || ''))) units.push(p);
    });
    units.sort(function (a, b) {
      return rrGroupRank(rrGroupRole(a)) - rrGroupRank(rrGroupRole(b));   // v0.9.2036: one rank helper
    });
  }
  if (units.length > 1) return C.banner.group.replace('{group}', rrGroupHeading(units, false));
  return C.banner.single.replace('{num}', String(pd.itemNum || ''));
}

function _rrAddPieceKeyOf(inv) {
  inv = String(inv || '');
  var pd = state.personalData || {};
  if (inv) {
    var ks = Object.keys(pd);
    for (var i = 0; i < ks.length; i++) {
      var p = pd[ks[i]];
      if (p && p.owned && String(p.inventoryId || '') === inv) return ks[i];
    }
    return null;
  }
  // A row older than inventory IDs: the copy this page was opened on.
  var k = window._lastDetailPdKey;
  return (k && pd[k] && pd[k].owned) ? k : null;
}
// 2026-11-29 (updateinfofields, PLAN_2026-11-29_UPDATE_INFO_FIELDS.md) — THE
// answer to "which instruction sheets go with this copy?" and "does it have
// one?". The item page, the Update Info box and Add a Piece all ask here.
// Before, the item page and the Update Info box matched a sheet by item NUMBER
// alone, so a second copy of the same number borrowed the first copy's sheet
// (Instruction Sheet: Yes) while Add a Piece, which asked by group, still
// offered to add one. The rule now:
//   • a sheet that belongs to a group counts only for a copy in THAT group;
//   • a sheet saved with no group (before groups) names only an item NUMBER, so
//     it counts for a copy only when that copy is the ONLY one of that number
//     in the collection — then there is no other copy it could belong to. With
//     two copies of the number it counts for neither (it is not this copy's
//     more than the other's), so both can still be given a sheet. (Review
//     2026-11-29 finding 1: counting it for every copy hid Add a Piece's sheet
//     choice on the second copy — the borrowing bug again.)
//   • a sheet entered as its own row in the group (No. 2343-IS) counts too.
function _rrSheetNum(n) { return String(n || '').trim().replace(/^\x27/, '').toUpperCase(); }   // the sheet's text guard (an apostrophe) is not part of the number
function rrCopySheets(pd) {
  if (!pd || !pd.owned || !state.isData) return [];   // review round 2 (a): only a copy in the collection has sheets
  var gid = String(pd.groupId || '').trim();
  var num = _rrSheetNum(pd.itemNum);
  var base = num.replace(/-[PD]$/, '');
  var pieceRe = (typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.pieceRe) || /-(BOX|MBOX|IS)$/i;
  var onlyCopy = null;   // worked out once, only if a group-less sheet asks
  var isOnlyCopy = function () {
    if (onlyCopy !== null) return onlyCopy;
    var n = 0;
    Object.keys(state.personalData || {}).forEach(function (k) {
      var p = state.personalData[k];
      if (!p || !p.owned) return;
      var pn = _rrSheetNum(p.itemNum);
      if (!pn || pieceRe.test(pn)) return;
      if (pn === num || pn.replace(/-[PD]$/, '') === base) n++;
    });
    onlyCopy = (n <= 1);
    return onlyCopy;
  };
  return Object.keys(state.isData).map(function (k) { return state.isData[k]; }).filter(function (s) {
    if (!s) return false;
    var sg = String(s.groupId || '').trim();
    if (sg) return !!gid && sg === gid;
    var li = _rrSheetNum(s.linkedItem);
    return !!li && !!num && (li === num || li === base) && isOnlyCopy();
  });
}
// 2026-12-01 (isyesno, customer Tony, [stated] Brad 09:20 CT "Yes"; PLAN_2026-12-01_TONY_THREE_FIXES.md).
// Two questions, kept apart:
//   rrCopyISRecord(pd) — is a sheet ENTERED for this copy as its own record? (a -IS piece in its
//     group, an Instruction Sheets row — rrCopySheets). Add a Piece / "Add instruction sheet" ask
//     this: a plain Yes still lets the member add the sheet's details and pictures.
//   rrCopyHasIS(pd) — THE answer the item page, the Update Info box and the Add screen show:
//     the member's own plain Yes (the copy's Has Instruction Sheet column), or a record.
// Tony's "Yes ends up No": the Add screen saved its Yes as a {num}-IS piece with NO group (a group
// was minted only for a box), and since 2026-11-29 a piece counted only inside a group. The save
// now mints the group (wizard-save.js); an ungrouped {num}-IS piece already saved counts for the
// copy when it is the ONLY owned copy of that number (the group-less sheet rule above — it cannot
// belong to another copy).
function rrCopyISRecord(pd) {
  if (!pd) return false;
  var gid = String(pd.groupId || '').trim();
  var num = _rrSheetNum(pd.itemNum);
  var P = state.personalData || {};
  if (gid && Object.keys(P).some(function (k) {
    var p = P[k];
    return p && p.owned && String(p.groupId || '').trim() === gid && /-IS$/i.test(String(p.itemNum || '').trim());
  })) return true;
  if (num && pd.owned && !/-IS$/i.test(num)) {
    var want = num + '-IS', loose = false, copies = 0;
    Object.keys(P).forEach(function (k) {
      var p = P[k];
      if (!p || !p.owned) return;
      var pn = _rrSheetNum(p.itemNum);
      if (pn === num) copies++;
      else if (pn === want && !String(p.groupId || '').trim()) loose = true;
    });
    if (loose && copies === 1) return true;
  }
  return rrCopySheets(pd).length > 0;
}
function rrCopyHasIS(pd) {
  if (!pd) return false;
  if (String(pd.hasIS == null ? '' : pd.hasIS).trim().toLowerCase() === 'yes') return true;
  return rrCopyISRecord(pd);
}
if (typeof window !== 'undefined') { window.rrCopySheets = rrCopySheets; window.rrCopyHasIS = rrCopyHasIS; window.rrCopyISRecord = rrCopyISRecord; }

// The pieces this copy's group is missing, in RR_ADD_PIECE order.
function rrAddPieceMissing(pdOrKey) {
  var C = (typeof RR_ADD_PIECE !== 'undefined') ? RR_ADD_PIECE : null;
  var pd = (typeof pdOrKey === 'string') ? (state.personalData || {})[pdOrKey] : pdOrKey;
  if (!C || !pd || !pd.owned) return [];
  var num = String(pd.itemNum || '').trim();
  if (!num || C.pieceRe.test(num)) return [];
  var nums = [];
  if (pd.groupId) {
    Object.keys(state.personalData || {}).forEach(function (k) {
      var p = state.personalData[k];
      if (p && p.owned && p.groupId === pd.groupId) nums.push(String(p.itemNum || '').trim().toUpperCase());
    });
  }
  var hasIS = rrCopyISRecord(pd);   // 2026-12-01 (isyesno): a sheet RECORD — a plain Yes still offers the sheet's details
  var up = num.toUpperCase();
  return C.pieces.filter(function (pc) {
    if (pc.kind === 'box')  return nums.indexOf(up + '-BOX') < 0;
    if (pc.kind === 'is')   return !hasIS;
    if (pc.kind === 'mbox') return !nums.some(function (n) { return /-MBOX$/.test(n); });
    return false;
  });
}
// ── 2026-12-08 (itempagetidy): the item page's drop-down menus ────────────────
// PLAN_2026-12-08_ITEM_PAGE_TIDY.md. [stated] Brad 15:43 CT: "update should stay the
// same, maintenance and share buttons should be underneath and side by side, then ...
// two drop downs" → the names "Sell or Upgrade ▾" and "Manage Item ▾" → 15:55 CT "yes".
// Every button the page had is still built exactly as before — same id, same onclick —
// in a hidden pool under the drop-downs (.rr-act-pool). Opening a menu MOVES those
// very buttons into it and puts them back when it closes, so there is ONE copy of each
// button and its click is the one it always had. The words and the order live in
// RR_ITEM_MENUS (config.js). The photo's ⋯ menu (_buildPhotoGallery) uses the same box.
// Like every pop-up: a tap outside does nothing, Back closes, and "✕ Close" is on it.
var _rrActOpen = null;
function rrItemMenuTogglesHtml() {
  var M = RR_ITEM_MENUS;
  var one = function (k) {
    var c = M[k];
    return '<button type="button" class="rr-act-toggle" data-rr-menu="' + k + '" aria-haspopup="menu" aria-expanded="false"'
      + ' onclick="rrItemMenuOpen(\'' + k + '\', this)">'
      + '<span class="rr-act-glyph" aria-hidden="true">' + rrEsc(c.glyph) + '</span> <span>' + rrEsc(c.label) + '</span>'
      + ' <span class="rr-act-caret" aria-hidden="true">▾</span></button>';
  };
  return '<div class="rr-act-row rr-act-menus">' + one('sell') + one('manage') + '</div>';
}
function rrItemMenuOpen(which, btn) {
  var c = RR_ITEM_MENUS[which];
  if (!c || !btn) return;
  var wrap = btn.closest ? btn.closest('.rr-detail-actions') : null;
  var home = wrap ? wrap.querySelector('.rr-act-pool[data-rr-pool="' + which + '"]') : null;
  if (!home) return;
  var order = c.lines || [], danger = c.danger || [];
  var rank = function (el) { var i = order.indexOf(el.id); return i < 0 ? order.length : i; };
  var kids = Array.prototype.slice.call(home.children)
    .map(function (el, i) { return { el: el, i: i }; })
    .sort(function (a, b) { return (rank(a.el) - rank(b.el)) || (a.i - b.i); });   // a button RR_ITEM_MENUS doesn't name goes last, never lost
  rrActMenuShow(btn, c.label, kids.map(function (k) { return { el: k.el, danger: danger.indexOf(k.el.id) >= 0 }; }), home);
}
function rrItemMenuClose() {
  if (_rrActOpen) _rrActOpen.close(false);
}
// anchor = the button that opened it; lines = [{el, danger}]; home = the hidden pool the
// elements live in and go back to.
function rrActMenuShow(anchor, title, lines, home) {
  rrItemMenuClose();
  lines = (lines || []).filter(function (x) { return x && x.el; });
  if (!anchor || !home || !lines.length) return;
  var ov = document.createElement('div');
  ov.id = 'rr-act-menu';
  ov.className = 'rr-act-overlay';
  var box = document.createElement('div');
  box.className = 'rr-act-menu';
  box.setAttribute('role', 'menu');
  box.setAttribute('aria-label', title);
  var head = document.createElement('div');
  head.className = 'rr-act-head';
  var tt = document.createElement('span');
  tt.className = 'rr-act-title';
  tt.textContent = title;
  var x = document.createElement('button');
  x.type = 'button';
  x.className = 'rr-act-close';
  x.innerHTML = '<span aria-hidden="true">✕</span> ' + rrEsc(RR_ITEM_MENUS.close);
  head.appendChild(tt); head.appendChild(x);
  box.appendChild(head);
  var moved = [], sep = false;
  lines.forEach(function (ln) {
    var el = ln.el;
    if (ln.danger && !sep && moved.length) {
      var hr = document.createElement('div'); hr.className = 'rr-act-sep'; box.appendChild(hr); sep = true;
    }
    moved.push({ el: el, style: el.getAttribute('style'), cls: el.getAttribute('class'), role: el.getAttribute('role') });
    el.removeAttribute('style');   // the page-button look comes off; the menu-line look goes on
    el.classList.add('rr-act-line');
    if (ln.danger) el.classList.add('rr-act-danger');
    el.setAttribute('role', 'menuitem');
    box.appendChild(el);
  });
  // The menu lives on <body> (BackStack watches body), but it takes the colours of the page it
  // opened on — the item page is drawn in the cream palette (.main), the chrome around it is not.
  try {
    var cs = getComputedStyle(anchor);
    ['--surface', '--surface2', '--bg-card', '--text', '--text-mid', '--text-dim', '--border', '--border-hi', '--t-danger', '--navy']
      .forEach(function (v) { var val = cs.getPropertyValue(v); if (val && val.trim()) box.style.setProperty(v, val.trim()); });
  } catch (eCs) {}
  ov.appendChild(box);
  document.body.appendChild(ov);
  var shut = false;
  var place = function () {
    if (shut || !anchor.isConnected) return;   // the page was redrawn under the menu: it stays where it is
    var r = anchor.getBoundingClientRect();
    var vw = window.innerWidth || document.documentElement.clientWidth;
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var w = Math.min(Math.max(r.width, 260), vw - 16);
    box.style.width = w + 'px';
    box.style.maxHeight = (vh - 16) + 'px';
    var bh = box.offsetHeight;
    var left = Math.min(Math.max(8, r.right - w), vw - w - 8);
    if (r.left + w <= vw - 8 && r.left >= 8 && !anchor.classList.contains('rr-photo-ico')) left = r.left;
    var top;
    var lowHalf = (r.top + r.bottom) / 2 > vh / 2;
    if (lowHalf && r.top - 6 - bh >= 8) top = r.top - 6 - bh;               // the drop-downs low on the page open upward
    else if (r.bottom + 6 + bh <= vh - 8) top = r.bottom + 6;
    else if (r.top - 6 - bh >= 8) top = r.top - 6 - bh;
    else top = Math.max(8, vh - bh - 8);
    box.style.left = Math.round(left) + 'px';
    box.style.top = Math.round(top) + 'px';
  };
  var onKey = function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(true); } };
  var onMove = function () { place(); };
  var close = function (refocus) {
    if (shut) return;
    shut = true;
    moved.forEach(function (m) {
      var el = m.el;
      if (m.style == null) el.removeAttribute('style'); else el.setAttribute('style', m.style);
      if (m.cls == null) el.removeAttribute('class'); else el.setAttribute('class', m.cls);
      if (m.role == null) el.removeAttribute('role'); else el.setAttribute('role', m.role);
      if (home.isConnected) home.appendChild(el);
      else if (el.parentNode) el.parentNode.removeChild(el);   // the page was redrawn under the menu: these were its old buttons
    });
    try { document.removeEventListener('keydown', onKey, true); } catch (e) {}
    try { window.removeEventListener('resize', onMove); window.removeEventListener('scroll', onMove, true); } catch (e) {}
    if (ov.parentNode) ov.parentNode.removeChild(ov);
    if (_rrActOpen && _rrActOpen.ov === ov) _rrActOpen = null;
    try { anchor.setAttribute('aria-expanded', 'false'); anchor.classList.remove('rr-act-on'); } catch (e) {}
    if (refocus && anchor.isConnected) { try { anchor.focus({ preventScroll: true }); } catch (e) {} }
  };
  // A line picked: the menu is put away FIRST (in the capture phase), then the line's
  // own click runs as it always did — so a pop-up it opens is the only one on screen
  // and the device Back button closes that one. If the page was redrawn while the
  // menu was open, its old buttons do nothing; the menu just closes.
  box.addEventListener('click', function (ev) {
    var hit = null;
    for (var i = 0; i < moved.length; i++) { if (moved[i].el === ev.target || moved[i].el.contains(ev.target)) { hit = moved[i].el; break; } }
    if (!hit) return;
    if (!home.isConnected) {
      ev.stopPropagation(); ev.preventDefault(); close(false);
      if (typeof showToast === 'function') showToast(RR_ITEM_MENUS.redrawn, 3500);
      return;
    }
    close(false);
  }, true);
  x.onclick = function () { close(true); };
  rrDismissGuard(ov, function () { close(true); });   // a tap outside does nothing; Back closes
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', onMove);
  window.addEventListener('scroll', onMove, true);
  anchor.setAttribute('aria-expanded', 'true');
  anchor.classList.add('rr-act-on');
  _rrActOpen = { ov: ov, close: close, anchor: anchor };
  place();
  try { (moved[0].el).focus({ preventScroll: true }); } catch (e) {}
}
if (typeof window !== 'undefined') {
  window.rrItemMenuTogglesHtml = rrItemMenuTogglesHtml;
  window.rrItemMenuOpen = rrItemMenuOpen;
  window.rrItemMenuClose = rrItemMenuClose;
  window.rrActMenuShow = rrActMenuShow;
}

function rrAddPieceBtnHtml(pd) {
  var C = (typeof RR_ADD_PIECE !== 'undefined') ? RR_ADD_PIECE : null;
  // v0.9.2029: every item (not a box / sheet / carton row) can take another
  // item into its group, so the button shows even when no piece is missing.
  if (!C || !pd || !(rrAddPieceMissing(pd).length || rrAddAnotherOk(pd))) return '';
  var inv = String(pd.inventoryId || '').replace(/[^A-Za-z0-9_-]/g, '');
  return '<button id="detail-add-piece" onclick="rrAddPieceOpen(\'' + inv + '\')" data-ctip="' + C.tip.replace(/"/g, '&quot;') + '" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid var(--accent2);background:var(--bg-card);background:color-mix(in srgb, rgb(201,146,42) 22%, var(--bg-card));color:var(--accent2);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">'
    + '<svg style="flex-shrink:0" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>'
    + C.button + '</button>';
}
// v0.9.2029: "Add Another Item" — any owned item that is not itself a piece row.
function rrAddAnotherOk(pd) {
  var C = (typeof RR_ADD_PIECE !== 'undefined') ? RR_ADD_PIECE : null;
  var num = String((pd && pd.itemNum) || '').trim();
  return !!(C && C.another && pd && pd.owned && num && !C.pieceRe.test(num));
}
function rrAddPieceOpen(inv) {
  var C = RR_ADD_PIECE;
  var key = _rrAddPieceKeyOf(inv);
  var pd = key ? state.personalData[key] : null;
  if (!pd) { if (typeof showToast === 'function') showToast(C.gone, 4000, true); return; }
  var missing = rrAddPieceMissing(pd);
  if (rrAddAnotherOk(pd)) missing = missing.concat([C.another]);   // v0.9.2029: always last
  if (rrAddAnotherOk(pd) && C.owned) missing = missing.concat([C.owned]);   // 2026-11-03: a piece already owned, after it
  var old = document.getElementById('rr-add-piece');
  if (old) old.remove();
  var ov = document.createElement('div');
  ov.id = 'rr-add-piece';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem';
  var close = function () { ov.remove(); };
  rrDismissGuard(ov, close);   // a backdrop click does nothing (Brad: "never close if you pick outside"); Back closes
  var esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var invArg = String(pd.inventoryId || '').replace(/[^A-Za-z0-9_-]/g, '');
  ov.innerHTML = '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:420px;width:100%;padding:1.3rem 1.4rem;font-family:var(--font-body)">'
    + '<div style="font-family:var(--font-head);font-size:1.15rem;color:var(--t-accent);letter-spacing:0.03em">' + esc(C.title.replace('{num}', pd.itemNum)) + '</div>'
    + '<div style="font-size:0.8rem;color:var(--text-dim);margin:0.2rem 0 1rem">' + esc(C.sub) + '</div>'
    + missing.map(function (pc) {
        return '<button type="button" data-piece="' + pc.kind + '" onclick="rrAddPieceStart(\'' + invArg + '\',\'' + pc.kind + '\')" style="display:flex;align-items:center;gap:0.8rem;width:100%;text-align:left;padding:0.8rem 0.9rem;border-radius:10px;border:1.5px solid var(--border);background:var(--surface2);margin-bottom:0.55rem;cursor:pointer;font-family:var(--font-body)">'
          + '<span style="font-size:1.4rem;width:2rem;text-align:center;flex-shrink:0">' + pc.icon + '</span>'
          + '<span><b style="display:block;font-size:0.92rem;color:var(--text)">' + esc(pc.label) + '</b>'
          + '<span style="font-size:0.76rem;color:var(--text-dim)">' + esc(pc.desc) + '</span></span></button>';
      }).join('')
    + '<div style="text-align:right;margin-top:0.6rem"><button type="button" data-close="1" style="padding:0.5rem 1.1rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text-mid);font-family:var(--font-body);cursor:pointer">' + esc(C.cancel) + '</button></div>'
    + '</div>';
  ov.querySelector('[data-close]').onclick = close;
  document.body.appendChild(ov);
}
async function rrAddPieceStart(inv, kind) {
  var C = RR_ADD_PIECE;
  var ov = document.getElementById('rr-add-piece');
  if (ov) ov.remove();
  var key = _rrAddPieceKeyOf(inv);
  var pd = key ? state.personalData[key] : null;
  if (!pd) { if (typeof showToast === 'function') showToast(C.gone, 4000, true); return; }
  var num = String(pd.itemNum || '').trim();
  // 2026-11-03: "A Piece I Already Own" — no Add steps at all. The owned-item
  // picker opens; the pick joins THIS copy's group (minted onto the copy by
  // rrGroupIdForCopy only once something is picked), through the one stamp
  // (wizard-save.js rrLinkOwnedToGroup). The page repaints by inventory ID.
  if (kind === 'owned') {
    var _ownTarget = (typeof RR_LINK_OWNED !== 'undefined' && RR_LINK_OWNED.stamp && RR_LINK_OWNED.stamp.target) || 'this group';
    rrOwnedPickerOpen({
      target: _ownTarget,
      excludeKey: key,
      excludeGroup: pd.groupId || '',
      onPick: async function (pickKey) {
        var copy = state.personalData[key];
        if (!copy) { if (typeof showToast === 'function') showToast(C.gone, 4000, true); return; }
        var gid = (typeof rrGroupIdForCopy === 'function') ? rrGroupIdForCopy(copy, copy.itemNum) : copy.groupId;
        var r = await rrLinkOwnedToGroup(pickKey, gid, { target: _ownTarget });
        if (r && r.ok && typeof rrDetailRepaint === 'function') rrDetailRepaint(0, String(copy.inventoryId || ''));
      },
    });
    return;
  }
  // v0.9.2029: "Add Another Item" — the normal Add steps from the start, any
  // number; only the GROUP is aimed (by inventory ID). The copy's era / maker
  // do NOT ride along: a B unit or a set car is searched like any add.
  if (kind === 'item') {
    await openWizard('collection');
    Object.assign(wizard.data, { _addToGroupKey: key, _addToGroupInv: String(pd.inventoryId || ''), _addToGroupNum: num });
    if (typeof renderWizardStep === 'function') renderWizardStep();
    return;
  }
  var target = { _addPieceKey: key, _addPieceInv: String(pd.inventoryId || ''), _addPieceNum: num,
                 _era: pd.era || '', _manufacturer: pd.manufacturer || '' };
  if (kind === 'is') {
    await openWizard('instrsheet');
    Object.assign(wizard.data, target, { is_linkedItem: num, is_groupChoice: 'Yes' });
    wizard.steps = getSteps('instrsheet');
    var si = wizard.steps.findIndex(function (s) { return s.id === 'is_pick'; });
    wizard.step = si < 0 ? 0 : si;
    renderWizardStep();
    return;
  }
  await openWizard('collection');
  var d = wizard.data;
  Object.assign(d, target, {
    itemNum: num, variation: pd.variation || '',
    boxOnly: true, _boxKind: kind === 'mbox' ? 'mbox' : 'box',
    _itemGrouping: 'single', tenderMatch: '', setMatch: '', unitPower: '',
    boxGroupSuggest: 'Yes',
  });
  d._groupingLinkChoices = {}; d._groupingLinkChoices[key] = true;
  // The catalog row of THIS copy (its era / maker break number ties).
  wizard.matchedItem = (String(pd.era || '') !== 'Manual' && typeof findMaster === 'function')
    ? (findMaster(num, pd.variation || '', pd) || null) : null;
  wizard.steps = getSteps('collection');
  var bi = wizard.steps.findIndex(function (s) { return s.id === 'boxCondDetails'; });
  wizard.step = bi < 0 ? 0 : bi;
  renderWizardStep();
}
if (typeof window !== 'undefined') {
  window.rrAddPieceMissing = rrAddPieceMissing; window.rrAddPieceBtnHtml = rrAddPieceBtnHtml;
  window.rrAddPieceOpen = rrAddPieceOpen; window.rrAddPieceStart = rrAddPieceStart;
  window.rrAddAnotherOk = rrAddAnotherOk; window.rrAddToGroupBannerText = rrAddToGroupBannerText;
  window.rrGroupRole = rrGroupRole; window.rrGroupHeading = rrGroupHeading;
}

// ══ 2026-11-03 — THE OWNED-ITEM PICKER ════════════════════════════════════
// PLAN_2026-11-03_GROUP_EXISTING.md. One list of the collector's own items to
// choose ONE from, used by "A Piece I Already Own" (item page) and the set
// page's button. Words: RR_LINK_OWNED.picker (config.js).
//   rrOwnedPickerRows({ excludeKey, excludeGroup }) -> [{ key, pd, label, sub, note, disabled }]
//   rrOwnedPickerOpen({ target, excludeKey, excludeGroup, onPick })
// Every copy is its own row (two 2343s show twice, each with its condition
// and inventory ID) — never a number alone. Not offered: the copy the page is
// on, anything already in the target group, and piece rows (a box, carton or
// sheet rides with its item). An item in ANOTHER set is shown greyed with the
// reason, never silently skipped — so the collector learns where it is.
// A search box narrows by number or word. The popup is guarded (rrDismissGuard):
// a backdrop click does nothing, Back closes it.
function rrOwnedPickerRows(o) {
  var P = (typeof RR_LINK_OWNED !== 'undefined') ? RR_LINK_OWNED.picker : null;
  if (!P) return [];
  var all = state.personalData || {};
  var exKey = (o && o.excludeKey) || '';
  var exGid = String((o && o.excludeGroup) || '');
  var out = [];
  Object.keys(all).forEach(function (k) {
    var pd = all[k];
    if (!pd || !pd.owned) return;
    if (k === exKey) return;
    var num = String(pd.itemNum || '').trim();
    if (!num || P.pieceRe.test(num)) return;
    var gid = String(pd.groupId || '');
    if (exGid && gid === exGid) return;
    var master = null;
    try { master = (String(pd.era || '') !== 'Manual' && typeof findMaster === 'function') ? findMaster(num, pd.variation || '', pd) : null; } catch (e) {}
    master = rrOwnShown(master, pd);   // ownwords
    var sub = [(rrOwnStar(pd, 'roadName') && master && master.roadName) || pd.roadName || (master && master.roadName) || '', (master && (master.description || master.itemType)) || pd.description || pd.itemType || ''].filter(Boolean).join(' · ');
    var mates = 0;
    if (gid) Object.keys(all).forEach(function (k2) { var q = all[k2]; if (q && q.owned && String(q.groupId || '') === gid) mates++; });
    var inSet = !!(gid && /^(SET|OWN)-/i.test(gid));
    var note = '';
    if (inSet) note = P.inSet.replace('{set}', (typeof rrSetLabelOfGroup === 'function') ? rrSetLabelOfGroup(gid) : 'another set');
    else if (mates > 1) note = P.inGroup.replace('{n}', String(mates));
    out.push({
      key: k, pd: pd, num: num,
      label: num + (pd.variation ? ' ' + pd.variation : ''),
      sub: sub,
      cond: pd.condition ? P.cond.replace('{n}', String(pd.condition)) : '',
      inv: String(pd.inventoryId || ''),
      note: note,
      disabled: inSet,
      maker: String(pd.manufacturer || ''),
    });
  });
  // By number, then by sheet row — "copy 1 of 2" is the same copy every time.
  out.sort(function (a, b) {
    var an = a.num.toUpperCase(), bn = b.num.toUpperCase();
    if (an !== bn) return an < bn ? -1 : 1;
    return (Number(a.pd.row) || 999999) - (Number(b.pd.row) || 999999);
  });
  return out;
}
function rrOwnedPickerOpen(o) {
  var P = (typeof RR_LINK_OWNED !== 'undefined') ? RR_LINK_OWNED.picker : null;
  if (!P) return;
  var rows = rrOwnedPickerRows(o);
  var old = document.getElementById('rr-owned-picker');
  if (old) old.remove();
  var ov = document.createElement('div');
  ov.id = 'rr-owned-picker';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem';
  var close = function () { ov.remove(); };
  rrDismissGuard(ov, close);
  var esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var target = (o && o.target) || '';
  var listHtml = function (q) {
    q = String(q || '').trim().toLowerCase();
    var shown = rows.filter(function (r) {
      if (!q) return true;
      return (r.label + ' ' + r.sub + ' ' + r.maker).split('*').join('').toLowerCase().indexOf(q) >= 0;
    });
    if (!rows.length) return '<div style="padding:1rem 0.2rem;color:var(--text-dim);font-size:0.85rem">' + esc(P.none) + '</div>';
    if (!shown.length) return '<div style="padding:1rem 0.2rem;color:var(--text-dim);font-size:0.85rem">' + esc(P.noMatch) + '</div>';
    return shown.map(function (r) {
      var dis = r.disabled;
      return '<button type="button" data-pick="' + esc(r.key) + '"' + (dis ? ' disabled' : '') + ' style="display:flex;align-items:center;gap:0.8rem;width:100%;text-align:left;padding:0.65rem 0.8rem;border-radius:10px;border:1.5px solid var(--border);background:var(--surface2);margin-bottom:0.45rem;cursor:' + (dis ? 'not-allowed' : 'pointer') + ';opacity:' + (dis ? '0.55' : '1') + ';font-family:var(--font-body)">'
        + '<span style="flex:1;min-width:0"><b style="display:block;font-family:var(--font-mono);font-size:0.95rem;color:var(--t-accent)">' + esc(r.label) + '</b>'
        + (r.sub ? '<span style="display:block;font-size:0.78rem;color:var(--text-mid);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(r.sub) + '</span>' : '')
        + '<span style="display:block;font-size:0.72rem;color:var(--text-dim)">' + esc([r.cond, r.note].filter(Boolean).join(' · ')) + '</span></span>'
        + '</button>';
    }).join('');
  };
  ov.innerHTML = '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:460px;width:100%;max-height:85vh;max-height:85dvh;display:flex;flex-direction:column;padding:1.3rem 1.4rem;font-family:var(--font-body)">'
    + '<div style="font-family:var(--font-head);font-size:1.15rem;color:var(--t-accent);letter-spacing:0.03em">' + esc(P.title) + '</div>'
    + '<div style="font-size:0.8rem;color:var(--text-dim);margin:0.2rem 0 0.8rem">' + esc(P.sub.replace('{target}', target)) + '</div>'
    + '<input id="rr-owned-picker-q" type="text" autocomplete="off" placeholder="' + esc(P.search) + '" style="width:100%;box-sizing:border-box;padding:0.6rem 0.8rem;border-radius:9px;border:1.5px solid var(--border);background:var(--bg);color:var(--text);font-family:var(--font-body);font-size:0.9rem;margin-bottom:0.7rem">'
    + '<div id="rr-owned-picker-list" style="flex:1;overflow:auto;min-height:0">' + listHtml('') + '</div>'
    + '<div style="text-align:right;margin-top:0.6rem"><button type="button" data-close="1" style="padding:0.5rem 1.1rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text-mid);font-family:var(--font-body);cursor:pointer">' + esc(P.cancel) + '</button></div>'
    + '</div>';
  ov.querySelector('[data-close]').onclick = close;
  var q = ov.querySelector('#rr-owned-picker-q');
  var list = ov.querySelector('#rr-owned-picker-list');
  q.oninput = function () { list.innerHTML = listHtml(q.value); };
  list.onclick = function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('button[data-pick]') : null;
    if (!b || b.disabled) return;
    var k = b.getAttribute('data-pick');
    close();
    if (o && typeof o.onPick === 'function') o.onPick(k);
  };
  document.body.appendChild(ov);
  try { q.focus(); } catch (e) {}
}
if (typeof window !== 'undefined') { window.rrOwnedPickerRows = rrOwnedPickerRows; window.rrOwnedPickerOpen = rrOwnedPickerOpen; }

// ══ 2026-11-03 — A SET'S PIECES, ON THE SET'S PAGE ════════════════════════
// rrSetPieces(setEntry)  -> the owned rows carrying the set's Group ID (sorted)
// rrSetPiecesCardHtml    -> the Pieces card: each piece tappable (by inventory
//                           ID / state key, never a position) + the button
// rrSetAddOwnedOpen(key) -> the picker aimed at THIS set. A set row older
//                           than Group IDs gets one minted and written to its
//                           own row first (identity-checked), so the pieces
//                           have something to carry.
function rrSetPieces(s) {
  var gid = String((s && s.groupId) || '');
  var all = state.personalData || {};
  var out = [];
  if (!gid) return out;
  Object.keys(all).forEach(function (k) {
    var pd = all[k];
    if (pd && pd.owned && String(pd.groupId || '') === gid) out.push({ key: k, pd: pd });
  });
  out.sort(function (a, b) {
    var an = String(a.pd.itemNum || '').toUpperCase(), bn = String(b.pd.itemNum || '').toUpperCase();
    if (an !== bn) return an < bn ? -1 : 1;
    return (Number(a.pd.row) || 999999) - (Number(b.pd.row) || 999999);
  });
  return out;
}
function rrSetPiecesCardHtml(s, key) {
  var W = (typeof RR_LINK_OWNED !== 'undefined') ? RR_LINK_OWNED.setPage : null;
  if (!W || !s) return '';
  var esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var pieces = rrSetPieces(s);
  var keyArg = "'" + String(key || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  var html = '<div id="set-pieces-card" style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:1.25rem;margin-bottom:1.5rem">'
    + '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.6rem;flex-wrap:wrap;margin-bottom:0.75rem">'
    + '<div style="font-family:var(--font-head);font-size:0.72rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--accent2)">' + esc(W.head) + (pieces.length ? ' · ' + pieces.length : '') + '</div>'
    + '<button id="set-add-owned" onclick="rrSetAddOwnedOpen(' + keyArg + ')" data-ctip="' + esc(W.tip) + '" style="padding:0.45rem 0.85rem;border-radius:8px;border:1.5px solid var(--accent2);background:var(--bg-card);background:color-mix(in srgb, rgb(41,128,185) 12%, var(--bg-card));color:var(--t-link);font-family:var(--font-body);font-size:0.82rem;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:0.4rem">'
    + '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>' + esc(W.button) + '</button>'
    + '</div>';
  if (!pieces.length) {
    html += '<div style="color:var(--text-dim);font-size:0.85rem">' + esc(W.empty) + '</div>';
  } else {
    html += '<div style="display:flex;gap:0.6rem;flex-wrap:wrap">' + pieces.map(function (p) {
      var pd = p.pd;
      var master = null;
      try { master = (String(pd.era || '') !== 'Manual' && typeof findMaster === 'function') ? findMaster(pd.itemNum, pd.variation || '', pd) : null; } catch (e) {}
      master = rrOwnShown(master, pd);   // ownwords
      var sub = [(rrOwnStar(pd, 'roadName') && master && master.roadName) || pd.roadName || (master && master.roadName) || '', (master && (master.description || master.itemType)) || pd.description || pd.itemType || ''].filter(Boolean).join(' · ');
      var inv = String(pd.inventoryId || p.key);
      var invArg = "'" + inv.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
      return '<button type="button" data-piece-inv="' + esc(inv) + '" onclick="if(typeof _openOwnedByInvId===\'function\')_openOwnedByInvId(' + invArg + ')" style="flex:1 1 150px;min-width:140px;max-width:220px;text-align:left;padding:0.6rem 0.75rem;border-radius:10px;border:1.5px solid var(--border);background:var(--surface2);cursor:pointer;font-family:var(--font-body)">'
        + '<div style="font-family:var(--font-mono);font-weight:700;color:var(--t-accent);font-size:0.95rem">' + esc(pd.itemNum) + (pd.variation ? ' <span style="font-weight:400;font-size:0.8rem">' + esc(pd.variation) + '</span>' : '') + '</div>'
        + (sub ? '<div style="font-size:0.74rem;color:var(--text-mid);line-height:1.4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(sub) + '</div>' : '')
        + '<div style="font-size:0.72rem;color:var(--text-dim)">' + (pd.condition ? 'Cond ' + esc(pd.condition) + '/10' : '') + (pd.hasBox === 'Yes' ? ' · Box ✓' : '') + '</div>'
        + '</button>';
    }).join('') + '</div>';
  }
  html += '</div>';
  return html;
}
async function rrSetAddOwnedOpen(key) {
  var W = (typeof RR_LINK_OWNED !== 'undefined') ? RR_LINK_OWNED.setPage : null;
  var s = (state.mySetsData || {})[key];
  if (!W || !s) { if (typeof showToast === 'function') showToast(RR_LINK_OWNED.stamp.gone, 4000, true); return; }
  rrOwnedPickerOpen({
    target: W.target,
    excludeKey: '',
    excludeGroup: s.groupId || '',
    onPick: async function (pickKey) {
      var set = (state.mySetsData || {})[key];
      if (!set) { if (typeof showToast === 'function') showToast(RR_LINK_OWNED.stamp.gone, 4000, true); return; }
      var gid = String(set.groupId || '');
      if (!gid) {
        // A set saved before Group IDs: mint one and write it to the set's own
        // row first — the same shape its pieces carry (SET-<num>-<time>, or
        // OWN-… for the collector's own set), identity-checked by set number
        // and inventory ID. No row on the sheet → nothing is minted.
        var own = (typeof rrMySetIsOwn === 'function') ? rrMySetIsOwn(set) : String(set.setId || '') === 'OWN-SET';   // the one reader of the own-set mark (config.js)
        gid = (own ? 'OWN-' : 'SET-') + String(set.setNum || 'UNK').replace(/[^A-Za-z0-9-]/g, '-') + '-' + Date.now();
        var cfg = (window.NON_ITEM_DETAIL_CONFIG || {}).sets;
        var gcol = cfg && cfg.rowSchema ? (cfg.rowSchema.find(function (r) { return r.key === 'groupId'; }) || {}).col : '';
        if (!cfg || !gcol || !set.row || Number(set.row) === 99999 || !state.personalSheetId) {
          if (typeof showToast === 'function') showToast(RR_LINK_OWNED.stamp.noRow.replace('{num}', 'This set'), 4500, true);
          return;
        }
        var okG = await rrVerifiedRowUpdate(state.personalSheetId, cfg.sheetTab, set.row,
          cfg.sheetTab + '!' + gcol + set.row + ':' + gcol + set.row, [[gid]],
          { num: set.setNum || '', invId: set.inventoryId || '' }, 'sets list');
        if (!okG) return;
        set.groupId = gid;
        try { if (typeof _cachePersonalData === 'function') _cachePersonalData(); } catch (eC) {}
      }
      var r = await rrLinkOwnedToGroup(pickKey, gid, { target: W.target });
      if (r && r.ok) {
        try { showNonItemDetailPage('sets', key); } catch (eR) {}
      }
    },
  });
}
if (typeof window !== 'undefined') { window.rrSetPieces = rrSetPieces; window.rrSetPiecesCardHtml = rrSetPiecesCardHtml; window.rrSetAddOwnedOpen = rrSetAddOwnedOpen; }

// ══ 2026-11-03 — THE SET WALK MEETS A PIECE ALREADY OWNED ═════════════════
// rrSetOwnedCandidates(itemNum, d) -> state keys of owned copies of that
//   number (every variation; -P / -D too, through rrOwnedCopyKeys) that are
//   not in a set already, not in THIS set's group, and not used by this walk.
// rrSetOwnedPieceAsk(itemNum, cands, { onUse(key), onAdd() }) -> the question,
//   over the Add screens. One copy: two buttons. Several: each copy is its own
//   "use" button (condition, inventory ID), then "add another copy".
// Words: RR_LINK_OWNED.setFlow. Guarded like every overlay (rrDismissGuard);
// Back = "add another copy", so the walk never stalls.
function rrSetOwnedCandidates(itemNum, d) {
  if (typeof rrOwnedCopyKeys !== 'function') return [];
  var all = state.personalData || {};
  var used = (d && d._setUsedOwned) || [];
  var gid = String((d && (d._setGroupId || d._addToGroupGid)) || '');
  var keys = rrOwnedCopyKeys(itemNum, '', true);
  return keys.filter(function (k) {
    var pd = all[k];
    if (!pd || !pd.owned) return false;
    if (used.indexOf(k) >= 0) return false;
    var g = String(pd.groupId || '');
    if (gid && g === gid) return false;
    if (g && /^(SET|OWN)-/i.test(g)) return false;
    return true;
  });
}
function rrSetOwnedPieceAsk(itemNum, cands, h) {
  var W = (typeof RR_LINK_OWNED !== 'undefined') ? RR_LINK_OWNED.setFlow : null;
  var all = state.personalData || {};
  if (!W || !cands || !cands.length) { if (h && h.onAdd) h.onAdd(); return; }
  var old = document.getElementById('rr-set-owned-ask');
  if (old) old.remove();
  var ov = document.createElement('div');
  ov.id = 'rr-set-owned-ask';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem';
  var done = false;
  var finish = function (fn) { if (done) return; done = true; ov.remove(); if (typeof fn === 'function') fn(); };
  rrDismissGuard(ov, function () { finish(h && h.onAdd); });
  var esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var btn = function (attr, title, desc, main) {
    return '<button type="button" ' + attr + ' style="display:flex;align-items:center;gap:0.8rem;width:100%;text-align:left;padding:0.8rem 0.9rem;border-radius:10px;border:1.5px solid ' + (main ? 'var(--accent2)' : 'var(--border)') + ';background:var(--surface2);margin-bottom:0.55rem;cursor:pointer;font-family:var(--font-body)">'
      + '<span style="min-width:0"><b style="display:block;font-size:0.92rem;color:var(--text)">' + esc(title) + '</b>'
      + (desc ? '<span style="display:block;font-size:0.76rem;color:var(--text-dim)">' + esc(desc) + '</span>' : '') + '</span></button>';
  };
  var useBtns = '';
  if (cands.length === 1) {
    var p1 = all[cands[0]] || {};
    useBtns = btn('data-use="' + esc(cands[0]) + '"', W.use, [String(p1.itemNum || ''), p1.condition ? 'Condition ' + p1.condition + '/10' : '', W.useDesc].filter(Boolean).join(' · '), true);
  } else {
    useBtns = '<div style="font-size:0.72rem;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--text-dim);margin-bottom:0.4rem">' + esc(W.which) + '</div>'
      + cands.map(function (k, i) {
          var p = all[k] || {};
          return btn('data-use="' + esc(k) + '"', W.use + ' — ' + String(p.itemNum || '') + (p.variation ? ' ' + p.variation : '') + ' (' + (i + 1) + ' of ' + cands.length + ')',
            [p.condition ? 'Condition ' + p.condition + '/10' : '', p.inventoryId ? 'ID ' + p.inventoryId : '', W.useDesc].filter(Boolean).join(' · '), true);
        }).join('');
  }
  // The ✕ and the device Back button both mean "add it as usual" — the walk
  // goes on exactly as it did before this question existed; nothing is lost.
  ov.innerHTML = '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:440px;width:100%;max-height:85vh;max-height:85dvh;overflow:auto;padding:1.3rem 1.4rem;font-family:var(--font-body);position:relative">'
    + '<button type="button" data-add="1" aria-label="' + esc(W.add) + '" title="' + esc(W.add) + '" style="position:absolute;top:0.6rem;right:0.7rem;border:none;background:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer;line-height:1">✕</button>'
    + '<div style="font-family:var(--font-head);font-size:1.15rem;color:var(--t-accent);letter-spacing:0.03em;padding-right:1.6rem">' + esc(W.title.replace('{num}', itemNum)) + '</div>'
    + '<div style="font-size:0.8rem;color:var(--text-dim);margin:0.2rem 0 1rem">' + esc(W.sub) + '</div>'
    + useBtns
    + btn('data-add="1"', W.add, W.addDesc.replace('{num}', itemNum), false)
    + '</div>';
  ov.onclick = function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('button[data-use],button[data-add]') : null;
    if (!b) return;
    if (b.hasAttribute('data-add')) { finish(h && h.onAdd); return; }
    var k = b.getAttribute('data-use');
    finish(function () { if (h && h.onUse) h.onUse(k); });
  };
  document.body.appendChild(ov);
}
if (typeof window !== 'undefined') { window.rrSetOwnedCandidates = rrSetOwnedCandidates; window.rrSetOwnedPieceAsk = rrSetOwnedPieceAsk; }

// ══ v0.9.1571 — EDIT THE DETAILS CARD (Brad: "need to be able to edit the
// detail sheet and be able to add the different columns or take them away,
// since now we have custom columns") ════════════════════════════════════
// Same pattern as the v1517 list column picker: tick to show, drag ☰ to
// reorder, Reset brings back the old card, choice saved per user. The field
// list comes from window._rrDetailFieldDefs — the list the page itself just
// built — so custom columns appear under the names Brad gave them, from ONE
// source. His decision (S84): a ticked field with nothing in it shows a
// dash, so gaps stay visible instead of vanishing.
var _RR_DETAIL_FIELDS_PREF = 'lv_detail_fields_v1';
// v0.9.1989 (Brad "yes" to: "the Edit fields list is saved separately in each
// browser — your phone and computer can show different detail cards"): the
// choice is an ACCOUNT setting now — read ONLY here (rrPrefRead → _prefGet,
// whose first read of an old unstamped value stamps it and sends it to the
// account) and written ONLY by _rrDetailFieldsWrite (rrPrefWrite → _prefSet).
// "Back to the default card" is written as '' — a removal cannot travel to the
// other devices, an empty value can, and this reader treats '' as no choice.
function _rrDetailFieldsWrite(list) {
  var v = (Array.isArray(list) && list.length) ? JSON.stringify(list) : '';
  if (typeof rrPrefWrite === 'function') rrPrefWrite(_RR_DETAIL_FIELDS_PREF, v);
  else { try { localStorage.setItem(_RR_DETAIL_FIELDS_PREF, v); } catch (e) {} }
}
function _rrDetailFieldCfg() {
  try {
    var raw = (typeof rrPrefRead === 'function') ? rrPrefRead(_RR_DETAIL_FIELDS_PREF) : localStorage.getItem(_RR_DETAIL_FIELDS_PREF);
    if (!raw) return null;
    var arr = JSON.parse(raw);
    return (Array.isArray(arr) && arr.length) ? arr : null;
  } catch (e) { return null; }
}
// 2026-11-29 (notesondetails, Tony): how the item page's Notes box follows the saved Edit
// fields choice. THE one reader — the page and the picker both ask it.
//   'filled' — no choice saved, or one saved before Notes was on the list (it holds neither
//              the id nor the "off" mark): the old card, the box shows only with a note
//   'always' — ticked: the box always shows (a dash + "Add a note" while empty)
//   'hidden' — unticked: not drawn; the note stays on the copy
function _rrNotesCfg() {
  return (typeof RR_NOTES_FIELD !== 'undefined') ? RR_NOTES_FIELD : { id: 'notes', off: '-notes', label: 'Notes', add: 'Add a note' };
}
function rrNotesMode(cfg) {
  var N = _rrNotesCfg();
  if (!Array.isArray(cfg) || !cfg.length) return 'filled';
  if (cfg.indexOf(N.off) >= 0) return 'hidden';
  if (cfg.indexOf(N.id) >= 0) return 'always';
  return 'filled';
}
if (typeof window !== 'undefined') window.rrNotesMode = rrNotesMode;
// The picker's ticks: a choice saved before Notes was on the list still SHOWS notes
// ('filled'), so its Notes line starts ticked — Done without a change never hides notes.
function _rrNotesChosen(cfg, defs) {
  if (!cfg) return defs.map(function (d) { return d.id; });
  var chosen = cfg.slice();
  if (rrNotesMode(cfg) === 'filled') chosen.push(_rrNotesCfg().id);
  return chosen;
}
// Done: an UNTICKED Notes line is written as its "off" mark, so a choice saved before
// Notes was on the list (no id, no mark) is never read as "unticked". Nothing else
// ticked = the default card ('' — nothing to mark).
function _rrNotesOffMark(list, out) {
  var N = _rrNotesCfg();
  if (out.length && list.querySelector('.df-row[data-field="' + N.id + '"]') && out.indexOf(N.id) < 0) out.push(N.off);
  return out;
}
// v0.9.1988: a field switched ON joins a saved Details choice — at the moment
// it is switched on, once (prefs.js _ufToggle calls this). Without it, a
// person who had ever saved "Edit fields" never saw a newly turned-on column
// on the card until he went and ticked it. No saved choice = every filled
// field shows already, so there is nothing to add.
// v0.9.2018: is this detail-card id a custom column the person has named?
function _rrDetailNamedCustom(id) {
  var m = /^uf_(custom\d+)$/.exec(String(id || ''));
  if (!m || !rrIsCustomSlot(m[1])) return false;   // customcols: the one count (config.js)
  try { return !!String((typeof rrPrefRead === 'function' ? rrPrefRead('lv_label_' + m[1]) : localStorage.getItem('lv_label_' + m[1])) || '').trim(); } catch (e) { return false; }
}
function rrDetailFieldsJoin(id) {
  try {
    var cfg = _rrDetailFieldCfg();
    if (!cfg || cfg.indexOf(id) >= 0) return false;
    cfg.push(id);
    _rrDetailFieldsWrite(cfg);
    return true;
  } catch (e) { return false; }
}
// 2026-12-31 (columndelete): …and a deleted custom column leaves it.
function rrDetailFieldsLeave(id) {
  try {
    var cfg = _rrDetailFieldCfg();
    if (!cfg || cfg.indexOf(id) < 0) return false;
    _rrDetailFieldsWrite(cfg.filter(function (x) { return x !== id; }));
    return true;
  } catch (e) { return false; }
}
if (typeof window !== 'undefined') { window.rrDetailFieldsJoin = rrDetailFieldsJoin; window.rrDetailFieldsLeave = rrDetailFieldsLeave; }
function _rrDetailFieldsPicker() {
  var defs = window._rrDetailFieldDefs || [];
  if (!defs.length) return;
  var existing = document.getElementById('df-overlay');
  if (existing) existing.remove();
  var cfg = _rrDetailFieldCfg();
  var chosen = _rrNotesChosen(cfg, defs);   // notesondetails
  var known = {};
  defs.forEach(function (d) { known[d.id] = d; });
  var order = chosen.filter(function (id) { return known[id]; });
  defs.forEach(function (d) { if (order.indexOf(d.id) < 0) order.push(d.id); });

  var ov = document.createElement('div');
  ov.id = 'df-overlay';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9600;display:flex;align-items:center;justify-content:center;padding:1rem';
  var box = document.createElement('div');
  box.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:460px;width:100%;max-height:88vh;max-height:88dvh;overflow:auto;padding:1.1rem';
  box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem">' +
    '<strong style="font-size:1.05rem;color:var(--text)">Choose your detail fields</strong>' +
    '<button aria-label="Close" onclick="document.getElementById(\'df-overlay\').remove()" style="background:none;border:none;color:var(--text-dim);font-size:1.4rem;cursor:pointer;line-height:1">&times;</button></div>' +
    '<div style="font-size:0.8rem;color:var(--text-dim);line-height:1.5;margin-bottom:0.7rem">' +
    'Tick what you want on the Details card. Drag the ☰ handle to reorder. A ticked field with nothing entered shows a dash, so you can see what’s missing.</div>' +
    '<div id="df-list"></div>' +
    '<div style="display:flex;gap:0.5rem;margin-top:0.9rem">' +
    '<button onclick="_rrDetailFieldsReset()" style="flex:1;padding:0.55rem;border-radius:9px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text-dim);font-family:var(--font-body);font-size:0.85rem;cursor:pointer">Reset to default</button>' +
    '<button onclick="_rrDetailFieldsApply()" style="flex:2;padding:0.55rem;border-radius:9px;border:none;background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-weight:700;font-size:0.9rem;cursor:pointer">Done</button></div>';
  ov.appendChild(box);
  rrDismissGuard(ov);   // v0.9.1785
  document.body.appendChild(ov);

  var list = box.querySelector('#df-list');
  order.forEach(function (id) {
    var row = document.createElement('div');
    row.className = 'df-row';
    row.draggable = true;
    row.dataset.field = id;
    row.style.cssText = 'display:flex;align-items:center;gap:0.55rem;padding:0.5rem 0.2rem;border-bottom:1px solid var(--border);cursor:grab;background:var(--surface)';
    row.innerHTML = '<span style="color:var(--text-dim);font-size:0.95rem;cursor:grab">☰</span>' +
      '<input type="checkbox" ' + (chosen.indexOf(id) >= 0 ? 'checked' : '') +
      ' style="width:1.05rem;height:1.05rem;accent-color:var(--accent);cursor:pointer">' +
      '<span style="flex:1;font-size:0.88rem;color:var(--text)">' + String(known[id].label).replace(/</g, '&lt;') + '</span>';
    row.addEventListener('dragstart', function (e) {
      row.style.opacity = '0.45';
      try { e.dataTransfer.setData('text/plain', id); } catch (err) {}
      window._dfDrag = row;
    });
    row.addEventListener('dragend', function () { row.style.opacity = ''; window._dfDrag = null; });
    row.addEventListener('dragover', function (e) {
      e.preventDefault();
      var src = window._dfDrag;
      if (!src || src === row) return;
      var r = row.getBoundingClientRect();
      var before = (e.clientY - r.top) < r.height / 2;
      list.insertBefore(src, before ? row : row.nextSibling);
    });
    list.appendChild(row);
  });
}
function _rrDetailFieldsApply() {
  var list = document.getElementById('df-list');
  if (!list) return;
  var out = [];
  Array.prototype.forEach.call(list.querySelectorAll('.df-row'), function (r) {
    var cb = r.querySelector('input[type=checkbox]');
    if (cb && cb.checked) out.push(r.dataset.field);
  });
  _rrNotesOffMark(list, out);   // notesondetails
  _rrDetailFieldsWrite(out);   // nothing ticked = back to the default card ('')
  var ov = document.getElementById('df-overlay');
  if (ov) ov.remove();
  if (typeof window._rrDetailReopen === 'function') window._rrDetailReopen();
  if (typeof showToast === 'function') showToast('Details card updated', 2000);
}
function _rrDetailFieldsReset() {
  _rrDetailFieldsWrite([]);   // v0.9.1989: '' through the account door, so every device resets
  var ov = document.getElementById('df-overlay');
  if (ov) ov.remove();
  if (typeof window._rrDetailReopen === 'function') window._rrDetailReopen();
  if (typeof showToast === 'function') showToast('Details card reset', 2000);
}
if (typeof window !== 'undefined') {
  window._rrDetailFieldCfg = _rrDetailFieldCfg;
  window._rrDetailFieldsPicker = _rrDetailFieldsPicker;
  window._rrDetailFieldsApply = _rrDetailFieldsApply;
  window._rrDetailFieldsReset = _rrDetailFieldsReset;
}

// Resolve the personalData key for the copy the detail page is currently
// showing. Falls back to first match if the remembered key is stale.
// ── 2026-12-08 (secondcopy, HOLD gotitp) ─────────────────────────────────
// rrDetailCopyKey: the store key of the OWNED copy with this Inventory ID —
// the id is unique, so nothing else is compared. A key handed in instead of
// an id (a copy saved without one) is accepted as itself. '' / null when the
// copy is not in the collection: the caller says so, it never picks another.
function rrDetailCopyKey(inv, item) {
  if (inv == null || inv === '') return null;
  var s = String(inv), pdAll = (state && state.personalData) || {}, hits = [];
  for (var k in pdAll) {
    var p = pdAll[k];
    if (p && p.owned && String(p.inventoryId) === s) hits.push(k);
  }
  // An old -BOX row can carry its item's Inventory ID (app-data.js "Bug 14"
  // keeps it under id|ITEMNUM). Then the id names TWO records — the one that
  // belongs on this page's row wins; the plain id key comes next.
  if (hits.length > 1 && item) {
    var fit = hits.filter(function (h) { return rrCopyFitsRow(pdAll[h], item); });
    if (fit.length) hits = fit;
  }
  if (hits.length > 1 && hits.indexOf(s) >= 0) return s;
  if (hits.length) return hits[0];
  var own = pdAll[s];
  return (own && own.owned && !own.inventoryId) ? s : null;
}
// rrCopyFitsRow: does this copy belong on this catalog row's page? The app
// and the catalog spell a unit two ways — the app 2343-P / 2343T-D / 2343-C,
// the catalog 2343P / 2343T / 2343C (Lionel: P powered, T dummy, C B-unit) — so the
// copy's own -P/-D/-T/-C is set aside, and the catalog's undashed P/D/C is
// set aside, before comparing. Its own catalog row (rrCopyCatalogRow — the
// lookup that passes what is known about the copy) also counts. Only used as
// a check on a copy ALREADY found by its id, never to choose one.
function rrCopyFitsRow(p, item) {
  if (!p || !item) return true;
  var up = function (n) { return String(n == null ? '' : n).trim().toUpperCase().replace(/^(\d+)\.0$/, '$1'); };
  var c = up(p.itemNum), r = up(item.itemNum);
  if (!c || !r) return true;
  if (c === r) return true;
  if (typeof rrNumBare === 'function') { c = up(rrNumBare(c)); r = up(rrNumBare(r)); if (c === r) return true; }
  var cBare = c.replace(/-[PDTC]$/, '');
  var rBare = r.replace(/(\d)[PDC]$/, '$1');
  if (cBare === r || cBare === rBare) return true;
  if (cBare.replace(/-/g, '') === r.replace(/-/g, '')) return true;
  try {
    if (typeof rrCopyCatalogRow === 'function' && rrCopyCatalogRow(p) === item) return true;
  } catch (e) {}
  return false;
}
if (typeof window !== 'undefined') { window.rrDetailCopyKey = rrDetailCopyKey; window.rrCopyFitsRow = rrCopyFitsRow; }
function _detailPdKey(item) {
  // v0.9.983 (Stage B — wrong-copy guard): the detail page opened ONE specific
  // copy; resolve by its stable inventoryId first so edit / add-photos / sell /
  // remove can never target a DIFFERENT owned copy (duplicates, or a colliding
  // cross-era item number). _lastDetailCopyInv is reset on every detail open
  // (showItemDetailPage), so it's either the current copy's id or null — safe
  // to trust. Falls through to the old behavior when no copy id is known.
  var _inv = window._lastDetailCopyInv;
  if (_inv) {
    // 2026-12-08 (secondcopy): a page that knows its copy acts on THAT copy or
    // on none. It used to fall through to "first copy with this number" when
    // the id was gone — Remove would then have removed a different copy. The
    // exact record the page drew (its store key) is asked first: an old box
    // row can share its item's id.
    var _dk = window._lastDetailPdKey, _dp = _dk ? state.personalData[_dk] : null;
    if (_dp && _dp.owned && String(_dp.inventoryId) === String(_inv)) return _dk;
    return rrDetailCopyKey(_inv, item);
  }
  if (window._lastDetailNoCopy) return null;
  var k = window._lastDetailPdKey;
  if (k && state.personalData[k] && item && state.personalData[k].itemNum === item.itemNum) return k;
  return findPDKey(item.itemNum, item.variation);
}
// v0.9.694 (Brad's abacus): personal-only items (manual entries, incl.
// no-number promo pieces) have NO master row — idx is negative and the old
// `if (!item) return;` silently killed EVERY toolbar button for them. The
// remembered _lastDetailPdKey identifies the copy; downstream functions
// already build pseudo-items from personalData when masterData[idx] misses.
function _detailPdKeyAny(idx) {
  const item = idx >= 0 ? state.masterData[idx] : null;
  if (item) return _detailPdKey(item);
  const k = window._lastDetailPdKey;
  if (k && state.personalData[k]) return k;
  // v0.9.847 (Brad's "Lenny the Lion" dead Add Photos): manual items opened
  // by inventory id (dashboard cards, seller links) can miss the _poKeys
  // registry, leaving _lastDetailPdKey null and every toolbar button dead.
  // The page ALWAYS knows which copy it shows — resolve by inventoryId,
  // the canonical reference for owned items.
  const inv = window._lastDetailCopyInv;
  if (inv) {
    const hit = Object.keys(state.personalData || {}).find(function (kk) {
      const p = state.personalData[kk];
      return p && p.owned && String(p.inventoryId) === String(inv);
    });
    if (hit) return hit;
  }
  return null;
}
function showItemDetailPage_edit(idx) {
  const pdKey = _detailPdKeyAny(idx);
  if (pdKey) updateCollectionItem(idx, pdKey);
  else showToast('Item not found in your collection', 3000, true);
}
function showItemDetailPage_photos(idx) {
  // v0.9.849 (Brad): button says "Add Photos" - go STRAIGHT to the photo
  // wizard (same path as the panel's own 📷 button), not the edit panel.
  const pdKey = _detailPdKeyAny(idx);
  if (!pdKey) { showToast('Item not found in your collection', 3000, true); return; }
  const pd = state.personalData[pdKey] || {};
  const item = idx >= 0 ? state.masterData[idx] : null;
  openPhotoWizard(pd.itemNum || (item && item.itemNum) || '',
                  pd.variation || (item && item.variation) || '', pdKey);
}
function showItemDetailPage_sell(idx) {
  const pdKey = _detailPdKeyAny(idx);
  if (pdKey) sellFromCollection(idx, pdKey);
}
function showItemDetailPage_forsale(idx) {
  const pdKey = _detailPdKeyAny(idx);
  if (pdKey) listForSaleFromCollection(idx, pdKey);
}




// ── BROWSE ROW CLICK — offer to add or view ─────────────────────
function openPhotoWizard(itemNum, variation, pdKey) {
  var _rrWasOpen = !!(document.getElementById('wizard-modal') && document.getElementById('wizard-modal').classList.contains('open'));   // review A2: continuing an open Add?
  // Open wizard on the photo step for an existing item
  const pd = state.personalData[pdKey] || {};
  // v0.9.982 (colliding item numbers): resolve the catalog row from THIS owned
  // copy. findMaster's 3rd arg (the owned row, keyed by inventoryId) carries the
  // era/manufacturer that breaks ties like No. 115 (postwar Passenger Station vs
  // standard-gauge Ballast Car). Without it the "Adding No. X" banner and any
  // downstream catalog lookup grab whichever same-numbered row loaded first.
  var _matched = (pd && String(pd.era || '') !== 'Manual' && typeof findMaster === 'function')
    ? findMaster(itemNum, variation, pd) : null;
  wizard = {
    step: 0, tab: 'collection',
    data: { tab: 'collection', itemNum: itemNum, variation: variation,
            condition: pd.condition || '', allOriginal: pd.allOriginal || '',
            hasBox: pd.hasBox || '', _updatePdKey: pdKey, _photoOnly: true,
            _existingInventoryId: pd.inventoryId || '',   // v0.9.696: photos land in THIS copy's subfolder
            _era: pd.era || '' },                          // v0.9.982: item's real era, for catalog-match disambiguation
    steps: getSteps('collection'), matchedItem: _matched
  };
  // Bugfix 2026-04-14: wizard modal may not be built yet (only built by openWizard).
  // Without this call, getElementById('wizard-modal') returns null and throws.
  if (typeof _buildWizardModal === 'function') _buildWizardModal();
  document.getElementById('wizard-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
  // Skip to the photosItem step
  // NOTE: step IDs must match the current collection-tab step list in wizard.js.
  // Added 2026-04-14: itemCategory, itemNumGrouping, conditionDetails, purchaseValue, boxVariation
  // (these are the current step IDs that used to be 'tab'/'itemNum'/'condition'/etc.)
  const autoSkip = new Set(['tab','itemCategory','itemNum','itemNumGrouping','variation','itemPicker','entryMode',
    'conditionDetails','condition','allOriginal','notOriginalDesc',
    'hasBox','boxCond','hasIS','is_sheetNum','is_condition',
    'purchaseValue','pricePaid','datePurchased','userEstWorth','yearMade',
    'tenderAllOriginal','tenderNotOriginalDesc','unit2AllOriginal','unit2NotOriginalDesc',
    'unit3AllOriginal','unit3NotOriginalDesc','wantTenderPhotos','tenderMatch','dieselSetQ','setMatch','setType',
    'unit2ItemNum','unit3ItemNum','setUnit2Num','setUnit3Num',
    'wantTogetherPhotos','photosTogether','boxOnly','wantBoxPhotos','boxVariation',
    'hasMasterBox','masterBoxCond','masterBoxNotes','photosMasterBox',
    'purchaseDate','photosBox']);
  while (wizard.step < wizard.steps.length - 1) {
    const s = wizard.steps[wizard.step];
    if (autoSkip.has(s.id) || (s.skipIf && s.skipIf(wizard.data))) wizard.step++;
    else break;
  }
  if (typeof rrWizardOpenedAt === 'function') rrWizardOpenedAt(_rrWasOpen);   // audit findings 5/6/11: Back closes here, device Back too
  renderWizardStep();
}

// v0.9.1761: addPhotosFromCollection lived here — a first-find-by-number photo
// path with NO callers anywhere in the app. Deleted rather than left loaded:
// v1760's store seeding was dead since v1662 and still shipped a bug the day
// someone wired a dropdown back to it.

async function openPhotoFolder(itemNum, storedLink, invId) {
  // v0.9.2047 (known-problems sweep): the tab is opened INSIDE the tap and
  // pointed once Drive has answered — iPhone Safari refuses a window opened
  // after the wait (rrOpenLater, wizard-utils.js).
  var _pfTab = rrOpenLater();
  if (storedLink) {
    var _pfMatch = (storedLink || '').match(/folders\/([a-zA-Z0-9_-]+)/);
    if (_pfMatch && _pfMatch[1] && _pfMatch[1] !== 'undefined') {
      try {
        var _pfCheck = await driveRequest('GET', '/files/' + _pfMatch[1] + '?fields=id,trashed');
        if (_pfCheck && _pfCheck.id && !_pfCheck.trashed) {
          _pfTab.go(storedLink);
          return;
        }
      } catch(e) { /* stale link, fall through */ }
    }
    console.warn('[Photos] Stored link invalid for', itemNum);
  }
  try {
    var folderId = await driveEnsureItemFolder(itemNum);
    var freshLink = driveFolderLink(folderId);
    _pfTab.go(freshLink);
    // Auto-repair the broken link in the sheet
    // ── v0.9.1761: this repair used to pick the copy by ITEM NUMBER ALONE ──
    // — not even the variation — and then WRITE the folder link onto that
    // row. Two faults in one line: the user asked to OPEN a folder and got a
    // write to their sheet, and with two copies of a number the write could
    // land on the other one. The repair stays (a stale link is worth fixing)
    // but it only runs when the copy is NAMED: the id the caller passed, or
    // the single owned copy when there is only one. Two copies and no id
    // means the folder still opens and nothing is written.
    var _pfKey = (invId && state.personalData[invId]) ? invId : '';
    if (!_pfKey && typeof rrCopyInvFor === 'function') {
      var _pfInv = rrCopyInvFor(itemNum, '', true);
      if (_pfInv && state.personalData[_pfInv]) _pfKey = _pfInv;
    }
    if (!_pfKey) console.warn('[photos] folder link for ' + itemNum + ' not repaired — could not tell which copy it belongs to.');
    if (_pfKey && state.personalData[_pfKey] && state.personalData[_pfKey].row) {
      state.personalData[_pfKey].photoItem = freshLink;
      try { if (typeof rrThumbBust === 'function') rrThumbBust(state.personalData[_pfKey]); } catch (eTB) {}   // v0.9.1201
      rrVerifiedRowUpdate(state.personalSheetId, PERSONAL_TAB, state.personalData[_pfKey].row, PERSONAL_TAB + '!' + personalColLetter('photoItem') + state.personalData[_pfKey].row, [[freshLink]], { num: state.personalData[_pfKey].itemNum || '', invId: state.personalData[_pfKey].inventoryId || '' }, 'collection').catch(function(e) { console.warn('Photo link update:', e); });
    }
  } catch(e) { _pfTab.drop(); showToast(rrSaveError(e, 'the folder'), 5000, true); }
}

function showOwnedItemMenu(idx, pdKey) {
  const pd = state.personalData[pdKey] || {};
  // For personalOnly items, build a minimal item object from pd
  const item = (typeof rrCopyRowView === 'function' ? rrCopyRowView(state.masterData[idx], pd) : state.masterData[idx]) || {   // 2026-11-08 (notsure): the copy's own variation, never the drawn row's
    itemNum: pd.itemNum, variation: pd.variation || '',
    roadName: pd.roadName || '', itemType: pd.itemType || '',
    yearProd: pd.yearMade || '', marketVal: '', // market value comes from master sheet only
  };
  const existing = document.getElementById('owned-action-menu');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'owned-action-menu';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  bindOverlayClose(overlay, function() { overlay.remove(); });
  const box = document.createElement('div');
  box.style.cssText = 'background:var(--surface);border:1px solid rgba(46,204,113,0.35);border-radius:16px;max-width:420px;width:100%;padding:1.75rem;position:relative';

  const closeBtn = document.createElement('button');
  closeBtn.setAttribute('aria-label', 'Close');   // v0.9.2063: a symbol-only button says what it does (a11y.js)
  closeBtn.textContent = '✕';
  closeBtn.style.cssText = 'position:absolute;top:0.75rem;right:0.75rem;background:none;border:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer';
  closeBtn.onclick = function() { overlay.remove(); };
  box.appendChild(closeBtn);

  const hdr = document.createElement('div');
  hdr.style.cssText = 'font-family:var(--font-head);font-size:1rem;color:var(--green);margin-bottom:0.15rem';
  hdr.textContent = '✓ In Your Collection';
  box.appendChild(hdr);
  const itemLbl = document.createElement('div');
  itemLbl.style.cssText = 'font-size:0.85rem;color:var(--text-mid);margin-bottom:0.1rem';
  itemLbl.textContent = (typeof rrNumLabel === 'function' ? rrNumLabel(item.itemNum, item) : 'No. ' + (item.itemNum)) + (item.variation ? ' — Var. ' + item.variation + (typeof rrKwSuffix === 'function' ? rrKwSuffix(rrKwTag(item)) : '') : '') + (item.roadName ? ' · ' + item.roadName : '');
  box.appendChild(itemLbl);
  const condLbl = document.createElement('div');
  condLbl.style.cssText = 'font-size:0.75rem;color:var(--text-dim);margin-bottom:1.25rem';
  const parts = [];
  if (pd.condition) parts.push('Condition: ' + pd.condition + '/10');
  if (pd.priceItem || pd.priceComplete) parts.push('Paid: $' + (pd.priceComplete || pd.priceItem));
  if (pd.yearMade) parts.push('Year: ' + pd.yearMade);
  condLbl.textContent = parts.join(' · ') || item.yearProd || '';
  box.appendChild(condLbl);

  // Action buttons stacked
  const mkBtn = function(label, color, bg, handler) {
    const b = document.createElement('button');
    b.style.cssText = 'width:100%;padding:0.7rem 1rem;border-radius:9px;border:1.5px solid ' + color + ';color:' + color + ';background:' + bg + ';font-family:var(--font-body);font-size:0.9rem;font-weight:600;cursor:pointer;margin-bottom:0.5rem;text-align:left;display:flex;align-items:center;gap:0.5rem';
    b.innerHTML = label;
    b.onclick = handler;
    return b;
  };

  box.appendChild(mkBtn(
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg> Record a Sale',
    '#2ecc71', 'rgba(46,204,113,0.1)',
    function() { overlay.remove(); sellFromCollection(idx, pdKey); }
  ));
  // Phase 3: check if already listed for sale by THIS copy's inventoryId.
  const _alreadyForSale = !!(pd.inventoryId && state.forSaleData[pd.inventoryId]);
  box.appendChild(mkBtn(
    _alreadyForSale
      ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg> Update For Sale Listing'
      : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg> List for Sale',
    '#e67e22', 'rgba(230,126,34,0.1)',
    function() { overlay.remove(); listForSaleFromCollection(idx, pdKey); }
  ));
  box.appendChild(mkBtn(
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> Update Info',
    '#2980b9', 'rgba(224,64,40,0.08)',
    function() { overlay.remove(); updateCollectionItem(idx, pdKey); }
  ));
  box.appendChild(mkBtn(
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg> View Item Details',
    'var(--text-dim)', 'var(--surface2)',
    function() { overlay.remove(); showItemPanel(idx, pdKey, 'view'); }
  ));
  // Add Another Copy — re-opens the wizard for the same item
  if (idx >= 0) {
    box.appendChild(mkBtn(
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg> Add Another Copy',
      'var(--text-mid)', 'transparent',
      function() { overlay.remove(); addFromBrowse(idx); }
    ));
  }
  // 2026-11-29 (roadnames): Duplicate THIS copy — hand-entered or catalog (rrDuplicateStart)
  if (typeof rrDuplicateOk === 'function' && rrDuplicateOk(pd)) {
    box.appendChild(mkBtn(
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> ' + rrEsc(RR_DUPLICATE.button),
      'var(--text-mid)', 'transparent',
      function() { overlay.remove(); rrDuplicateStart(String(pd.inventoryId || '')); }
    ));
  }
  // 2026-12-21 (wanthand): Move to Want List — THIS copy (rrMoveToWant)
  if (typeof rrMoveToWantOk === 'function' && rrMoveToWantOk(pd)) {
    box.appendChild(mkBtn(
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg> ' + rrEsc(RR_WANT_HAND.moveButton),
      'var(--text-mid)', 'transparent',
      function() { overlay.remove(); rrMoveToWant(String(pd.inventoryId || '')); }
    ));
  }

  overlay.appendChild(box);
  document.body.appendChild(overlay);
  if (window.BackStack && BackStack.wire) BackStack.wire(overlay); // v0.9.806 TODO-012: device Back closes this pop-up
}

// ── Collection list action helpers (resolve pdKey from itemNum/variation, then delegate) ──
// Owned menu for Science/Construction items (stored in dedicated tabs, not personalData)
function _showSpecialOwnedMenu(idx, item, ownedItems) {
  const existing = document.getElementById('owned-action-menu');
  if (existing) existing.remove();
  const overlay = document.createElement('div');
  overlay.id = 'owned-action-menu';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  bindOverlayClose(overlay, function() { overlay.remove(); });
  const box = document.createElement('div');
  box.style.cssText = 'background:var(--surface);border:1px solid rgba(46,204,113,0.35);border-radius:16px;max-width:420px;width:100%;padding:1.75rem;position:relative';
  const closeBtn = document.createElement('button');
  closeBtn.setAttribute('aria-label', 'Close');   // v0.9.2063: a symbol-only button says what it does (a11y.js)
  closeBtn.textContent = '✕';
  closeBtn.style.cssText = 'position:absolute;top:0.75rem;right:0.75rem;background:none;border:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer';
  closeBtn.onclick = function() { overlay.remove(); };
  box.appendChild(closeBtn);
  const hdr = document.createElement('div');
  hdr.style.cssText = 'font-family:var(--font-head);font-size:1rem;color:var(--green);margin-bottom:0.15rem';
  hdr.textContent = '✓ In Your Collection' + (ownedItems.length > 1 ? ' (' + ownedItems.length + ' copies)' : '');
  box.appendChild(hdr);
  const itemLbl = document.createElement('div');
  itemLbl.style.cssText = 'font-size:0.85rem;color:var(--text-mid);margin-bottom:0.15rem';
  itemLbl.textContent = (typeof rrNumLabel === 'function' ? rrNumLabel(item.itemNum, item) : 'No. ' + (item.itemNum)) + (item.variation ? ' — Var. ' + item.variation + (typeof rrKwSuffix === 'function' ? rrKwSuffix(rrKwTag(item)) : '') : '');
  box.appendChild(itemLbl);
  const descLbl = document.createElement('div');
  descLbl.style.cssText = 'font-size:0.78rem;color:var(--text-dim);margin-bottom:1rem';
  const parts = [];
  if (ownedItems[0] && ownedItems[0].condition) parts.push('Condition: ' + ownedItems[0].condition + '/10');
  if (ownedItems[0] && ownedItems[0].estValue) parts.push('Worth: $' + parseFloat(ownedItems[0].estValue).toLocaleString());
  descLbl.textContent = parts.join(' · ') || item.description || '';
  box.appendChild(descLbl);
  // Action buttons
  const mkBtn = function(label, color, bg, handler) {
    const b = document.createElement('button');
    b.style.cssText = 'width:100%;padding:0.7rem 1rem;border-radius:9px;border:1.5px solid ' + color + ';color:' + color + ';background:' + bg + ';font-family:var(--font-body);font-size:0.9rem;font-weight:600;cursor:pointer;margin-bottom:0.5rem;text-align:left;display:flex;align-items:center;gap:0.5rem';
    b.innerHTML = label;
    b.onclick = handler;
    return b;
  };
  // Record a Sale
  box.appendChild(mkBtn(
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg> Record a Sale',
    '#2ecc71', 'rgba(46,204,113,0.1)',
    function() { overlay.remove(); openWizard('sold'); }
  ));
  // List for Sale
  box.appendChild(mkBtn(
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg> List for Sale',
    '#e67e22', 'rgba(230,126,34,0.1)',
    function() { overlay.remove(); openWizard('forsale'); }
  ));
  // View Details
  box.appendChild(mkBtn(
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg> View Item Details',
    'var(--text-dim)', 'var(--surface2)',
    function() { overlay.remove(); showItemDetailPage(idx, (ownedItems[0] && ownedItems[0].inventoryId) || ''); }   // v0.9.1761: this menu counts the copies, so it can name the one it opens
  ));
  // Add Another Copy
  box.appendChild(mkBtn(
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg> Add Another Copy',
    'var(--text-mid)', 'transparent',
    function() { overlay.remove(); addFromBrowse(idx); }
  ));
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  if (window.BackStack && BackStack.wire) BackStack.wire(overlay); // v0.9.806 TODO-012: device Back closes this pop-up
}

function collectionActionForSale(globalIdx, itemNum, variation, pdRow, invId) {
  var pdKey = (invId && state.personalData[invId]) ? invId
    : (pdRow ? findPDKeyByRow(itemNum, variation, pdRow) : findPDKey(itemNum, variation));
  if (!pdKey) { showToast('Item not found in collection', 3000, true); return; }
  _checkGroupBeforeForSale(globalIdx, pdKey);
}

function _checkGroupBeforeForSale(globalIdx, pdKey) {
  const pd = state.personalData[pdKey] || {};
  // No group? Proceed normally
  if (!pd.groupId) { listForSaleFromCollection(globalIdx, pdKey); return; }
  // Find siblings in same group
  const siblings = Object.entries(state.personalData)
    .filter(([k, p]) => k !== pdKey && p.groupId === pd.groupId && p.owned);
  // Bug 15 (Session 154): include grouped instruction sheets so "sell as a
  // set" lists the IS too (it lives in the separate isData store).
  Object.entries(state.isData || {}).forEach(([k, _is]) => {
    if (_is && _is.groupId === pd.groupId) {
      siblings.push([k, { itemNum: _is.sheetNum || ((_is.linkedItem||'') + '-IS'), userEstWorth: _is.estValue || '', _isIS: true }]);
    }
  });
  // No siblings? Proceed normally
  if (!siblings.length) { listForSaleFromCollection(globalIdx, pdKey); return; }

  // Build item list for display
  const allItems = [[pdKey, pd], ...siblings];
  const itemList = allItems.map(([, p]) => p.itemNum).join(', ');

  // Build item list with pricing details
  let _totalPaid = 0, _totalWorth = 0, _hasPaid = false, _hasWorth = false;
  const _itemRows = allItems.map(([, p]) => {
    const paid = parseFloat(p.itemBoxPrice) || parseFloat(p.itemOnlyPrice) || 0;
    const worth = parseFloat(p.userEstWorth) || 0;
    if (paid > 0) _hasPaid = true;
    if (worth > 0) _hasWorth = true;
    _totalPaid += paid;
    _totalWorth += worth;
    return { num: p.itemNum, paid, worth };
  });
  const _itemTableHtml = '<div style="margin:0.6rem 0 0.75rem;border:1px solid var(--border);border-radius:10px;overflow:hidden">'
    + '<table style="width:100%;border-collapse:collapse;font-size:0.8rem">'
    + '<tr style="background:var(--surface2)">'
    + '<th style="text-align:left;padding:0.4rem 0.6rem;font-family:var(--font-head);font-size:0.68rem;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:var(--text-dim)">Item</th>'
    + (_hasPaid ? '<th style="text-align:right;padding:0.4rem 0.6rem;font-family:var(--font-head);font-size:0.68rem;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:var(--text-dim)">Paid</th>' : '')
    + (_hasWorth ? '<th style="text-align:right;padding:0.4rem 0.6rem;font-family:var(--font-head);font-size:0.68rem;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:var(--text-dim)">Est. Worth</th>' : '')
    + '</tr>'
    + _itemRows.map(r => '<tr style="border-top:1px solid var(--border)">'
      + '<td style="padding:0.4rem 0.6rem;font-family:var(--font-mono);font-weight:600;color:var(--t-accent)">' + r.num + '</td>'
      + (_hasPaid ? '<td style="text-align:right;padding:0.4rem 0.6rem;color:var(--text-mid)">' + (r.paid > 0 ? _currencySymbol() + r.paid.toLocaleString(undefined,{minimumFractionDigits:0,maximumFractionDigits:2}) : '—') + '</td>' : '')
      + (_hasWorth ? '<td style="text-align:right;padding:0.4rem 0.6rem;color:var(--worth)">' + (r.worth > 0 ? _currencySymbol() + r.worth.toLocaleString(undefined,{minimumFractionDigits:0,maximumFractionDigits:2}) : '—') + '</td>' : '')
      + '</tr>').join('')
    + ((_hasPaid || _hasWorth) ? '<tr style="border-top:2px solid var(--border);background:var(--surface2)">'
      + '<td style="padding:0.4rem 0.6rem;font-weight:700;font-size:0.75rem;color:var(--text)">Total</td>'
      + (_hasPaid ? '<td style="text-align:right;padding:0.4rem 0.6rem;font-weight:700;color:var(--text-mid)">$' + _totalPaid.toLocaleString(undefined,{minimumFractionDigits:0,maximumFractionDigits:2}) + '</td>' : '')
      + (_hasWorth ? '<td style="text-align:right;padding:0.4rem 0.6rem;font-weight:700;color:var(--gold)">$' + _totalWorth.toLocaleString(undefined,{minimumFractionDigits:0,maximumFractionDigits:2}) + '</td>' : '')
      + '</tr>' : '')
    + '</table></div>';

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  overlay.innerHTML = `
    <div style="background:var(--surface);border-radius:16px;padding:1.5rem;max-width:420px;width:100%;border:1px solid var(--border)">
      <div style="font-family:var(--font-head);font-size:1rem;font-weight:700;margin-bottom:0.4rem">This is a grouped item</div>
      <div style="font-size:0.84rem;color:var(--text-mid);margin-bottom:0.15rem">
        <strong style="color:var(--text)">${allItems.length} items</strong> in this group:
      </div>
      ${_itemTableHtml}
      <div style="font-size:0.84rem;color:var(--text-mid);margin-bottom:1rem">
        Are you selling this as a set or individually?
      </div>
      <div id="_grpfs-set-section" style="display:flex;flex-direction:column;gap:0.5rem">
        <button id="_grpfs-set" style="padding:0.8rem 1rem;border-radius:10px;border:2px solid #e67e22;background:#e67e22;color:#fff;font-family:var(--font-body);font-size:0.88rem;font-weight:600;cursor:pointer;text-align:left">
          Sell as a set<br>
          <span style="font-weight:400;font-size:0.78rem;color:var(--text-dim)">List all ${allItems.length} items together for one price</span>
        </button>
        <button id="_grpfs-indiv" style="padding:0.8rem 1rem;border-radius:10px;border:2px solid var(--accent);background:var(--bg-card);background:color-mix(in srgb, rgb(232,64,28) 8%, var(--bg-card));color:var(--t-accent);font-family:var(--font-body);font-size:0.88rem;font-weight:600;cursor:pointer;text-align:left">
          Sell individually<br>
          <span style="font-weight:400;font-size:0.78rem;color:var(--text-dim)">List only ${rrEsc((typeof rrNumLabel === 'function' ? rrNumLabel(pd.itemNum, pd) : 'No. ' + (pd.itemNum)))} and break up the group</span>
        </button>
        <button id="_grpfs-cancel" style="padding:0.75rem;border-radius:10px;border:1px solid var(--border);background:none;color:var(--text-dim);font-family:var(--font-body);font-size:0.85rem;cursor:pointer">Cancel</button>
      </div>
      <div id="_grpfs-price-section" style="display:none;flex-direction:column;gap:0.6rem">
        <div style="font-size:0.84rem;color:var(--text-mid)">Enter the asking price for the entire set:</div>
        ${(_hasPaid || _hasWorth) ? '<div style="display:flex;gap:1rem;font-size:0.78rem;color:var(--text-dim);margin-bottom:0.15rem">' + (_hasPaid ? '<span>Total Paid: <strong style="color:var(--text-mid)">$' + _totalPaid.toLocaleString(undefined,{minimumFractionDigits:0,maximumFractionDigits:2}) + '</strong></span>' : '') + (_hasWorth ? '<span>Est. Worth: <strong style="color:var(--gold)">$' + _totalWorth.toLocaleString(undefined,{minimumFractionDigits:0,maximumFractionDigits:2}) + '</strong></span>' : '') + '</div>' : ''}
        <div style="display:flex;align-items:center;gap:0.5rem">
          <span style="font-size:1.1rem;color:var(--text-dim)">$</span>
          <input id="_grpfs-price-input" type="number" min="0" step="0.01" placeholder="0.00" style="flex:1;padding:0.6rem 0.8rem;border-radius:8px;border:1.5px solid var(--accent2);background:var(--surface2);color:var(--text);font-family:var(--font-mono);font-size:1rem;outline:none">
        </div>
        <button id="_grpfs-price-save" style="padding:0.75rem 1rem;border-radius:10px;border:none;background:var(--accent);color:white;font-family:var(--font-body);font-size:0.88rem;font-weight:700;cursor:pointer">List all ${allItems.length} items for sale</button>
        <button id="_grpfs-price-back" style="padding:0.65rem;border-radius:10px;border:1px solid var(--border);background:none;color:var(--text-dim);font-family:var(--font-body);font-size:0.85rem;cursor:pointer">Back</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  if (window.BackStack && BackStack.wire) BackStack.wire(overlay); // v0.9.806 TODO-012: device Back closes this pop-up

  // Cancel
  document.getElementById('_grpfs-cancel').onclick = () => overlay.remove();

  // ── SELL AS A SET ──
  document.getElementById('_grpfs-set').onclick = () => {
    document.getElementById('_grpfs-set-section').style.display = 'none';
    const priceSection = document.getElementById('_grpfs-price-section');
    priceSection.style.display = 'flex';
    setTimeout(() => document.getElementById('_grpfs-price-input').focus(), 100);
  };

  // Back from price input
  document.getElementById('_grpfs-price-back').onclick = () => {
    document.getElementById('_grpfs-price-section').style.display = 'none';
    document.getElementById('_grpfs-set-section').style.display = 'flex';
  };

  // Save set listing
  document.getElementById('_grpfs-price-save').onclick = async () => {
    const priceInput = document.getElementById('_grpfs-price-input');
    const askingPrice = priceInput ? priceInput.value : '';
    if (!askingPrice || parseFloat(askingPrice) <= 0) {
      if (priceInput) { priceInput.style.borderColor = 'var(--accent)'; priceInput.focus(); }
      showToast('Please enter an asking price', 3000);
      return;
    }
    const saveBtn = document.getElementById('_grpfs-price-save');
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Saving…'; }
    try {
      const today = rrToday();
      const sheetId = state.personalSheetId;
      // Session 154: list ONLY the lead row for the whole set (one price). The
      // box / instruction sheet stay in the collection, grouped — they do NOT
      // get their own For Sale rows. The For Sale list resolves the group via
      // the lead's Inventory ID and its actions cascade across every piece.
      // Phase 3: key for the For Sale entry is the lead pd's inventoryId.
      const _grpFsKey = pd.inventoryId || ('legacy-row-' + (pd.row || 0));   // v0.9.1196
      const fsRow = [
        pd.itemNum, pd.variation || '',
        pd.condition || '',
        askingPrice,
        today,
        'Set sale: ' + itemList,
        pd.priceItem || '',
        pd.userEstWorth || '',
        pd.inventoryId || '',
        rrMakerOf({ copy: pd }),   // 2026-11-03: the copy's own row, else its saved maker, else blank
      ];
      const existingFs = state.forSaleData[_grpFsKey];
      let _grpFsApRow = 0;   // v0.9.1196: real row from update target or append return
      if (existingFs && existingFs.row) {
        await rrVerifiedRowUpdate(sheetId, 'For Sale', existingFs.row, 'For Sale!A' + existingFs.row + ':J' + existingFs.row, [fsRow], { num: existingFs.itemNum || '', invId: existingFs.inventoryId || '' }, 'For Sale list');
        _grpFsApRow = existingFs.row;
      } else {
        _grpFsApRow = (await sheetsAppend(sheetId, 'For Sale!A:J', [fsRow])) || 0;
      }
      const _grpFsEntry = {
        row: _grpFsApRow,
        itemNum: pd.itemNum, variation: pd.variation || '',
        condition: pd.condition || '', askingPrice: askingPrice,
        dateListed: today,
        notes: fsRow[5], originalPrice: pd.priceItem || '',
        estWorth: pd.userEstWorth || '',
        inventoryId: pd.inventoryId || '',
      };
      state.forSaleData[_grpFsKey] = _grpFsEntry;
      overlay.remove();
      _cachePersonalData();
      buildForSalePage();
      if (typeof buildDashboard === 'function') buildDashboard();
      renderBrowse();
      showToast('✓ Set listed for sale for ' + _currencySymbol() + parseFloat(askingPrice).toLocaleString());
    } catch(e) {
      console.error('Group for sale error:', e);
      showToast(rrSaveError(e, 'this item'), 5000, true);
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'List all ' + allItems.length + ' items for sale'; }
    }
  };

  // ── SELL INDIVIDUALLY ──
  document.getElementById('_grpfs-indiv').onclick = () => {
    // Session 154: DON'T break the group now — that left a half-dismantled
    // group if the user cancelled at the price step. List the lead and defer
    // the ungroup until the For Sale row actually saves (cancel-safe).
    overlay.remove();
    listForSaleFromCollection(globalIdx, pdKey);
    if (typeof wizard !== 'undefined' && wizard.data) wizard.data._ungroupOnForSaleSave = pd.groupId;
  };
}

function collectionActionSold(globalIdx, itemNum, variation, pdRow, invId) {
  var pdKey = (invId && state.personalData[invId]) ? invId
    : (pdRow ? findPDKeyByRow(itemNum, variation, pdRow) : findPDKey(itemNum, variation));
  if (!pdKey) { showToast('Item not found in collection', 3000, true); return; }
  // Phase 3d: if the item is already on the For Sale list, route to the
  // simple "Record sale" price prompt (markForSaleAsSold) instead of the
  // full sell-from-collection wizard. The wizard is meant for items being
  // sold OUTSIDE the For Sale flow; once the user has listed it for sale,
  // the price + condition are already set and we just need the final price.
  var pd = state.personalData[pdKey] || {};
  var fsEntry = pd.inventoryId ? state.forSaleData[pd.inventoryId] : null;
  if (fsEntry && typeof markForSaleAsSold === 'function') {
    markForSaleAsSold(pd.inventoryId, fsEntry.askingPrice || '');
    return;
  }
  _checkSetBeforeAction(pdKey, globalIdx, function(saleIdx, saleKey){ sellFromCollection(saleIdx, saleKey); });
}

// Returns a friendly label for a group member based on its item-number suffix.
function _grpKind(num) {
  var u = String(num || '').toUpperCase();
  if (u.endsWith('-MBOX')) return RR_MASTER_CARTON.toLowerCase();   // v0.9.2026: the name
  if (u.endsWith('-BOX'))  return 'box';
  if (u.endsWith('-IS'))   return 'instruction sheet';
  return 'item';
}

// Session 154 v2 redesign (Brad): when selling a grouped item, show EVERY piece
// as a toggleable checkbox (including the lead item itself) so the user can sell
// any subset — e.g. just the box. Unchecked pieces are unlinked from the group
// and stay in the collection. The whole sale is recorded for ONE price.
// "Break up group" without selling now lives on the item detail page instead.
//   proceed(saleIdx, saleKey) opens the sell wizard anchored on the first checked
//   piece (which may be a companion box, not the lead).
function _checkSetBeforeAction(pdKey, leadIdx, proceed) {
  const pd = state.personalData[pdKey] || {};
  // Unified piece list: lead first, then companions (pd siblings + instruction sheets).
  var pieces = [{ key: pdKey, source: 'pd', num: pd.itemNum, kind: _grpKind(pd.itemNum), idx: leadIdx }];
  if (pd.groupId) {
    Object.entries(state.personalData).forEach(function(e){
      if (e[0] !== pdKey && e[1].groupId === pd.groupId && e[1].owned) {
        pieces.push({ key: e[0], source: 'pd', num: e[1].itemNum, kind: _grpKind(e[1].itemNum), idx: -1 });
      }
    });
    Object.entries(state.isData || {}).forEach(function(e){
      if (e[1] && e[1].groupId === pd.groupId) {
        pieces.push({ key: e[0], source: 'is', num: (e[1].sheetNum || ((e[1].linkedItem||'') + '-IS')), kind: 'instruction sheet', idx: -1 });
      }
    });
  }
  // Not a group (or only the lead) — go straight to the sell wizard.
  if (pieces.length <= 1) { proceed(leadIdx, pdKey); return; }

  var overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  var rowsHtml = pieces.map(function(c, i){
    return '<label style="display:flex;align-items:center;gap:0.6rem;padding:0.55rem 0.6rem;border-radius:8px;background:var(--surface2);margin-bottom:0.4rem;cursor:pointer">'
      + '<input type="checkbox" id="_gsel_' + i + '" checked style="width:18px;height:18px;cursor:pointer">'
      + '<span style="font-family:var(--font-mono);font-weight:700;color:var(--t-accent)">' + c.num + '</span>'
      + '<span style="font-size:0.78rem;color:var(--text-dim)">' + c.kind + '</span></label>';
  }).join('');

  overlay.innerHTML = '<div style="background:var(--surface);border-radius:16px;padding:1.5rem;max-width:400px;width:100%;border:1px solid var(--border)">'
    + '<div style="font-family:var(--font-head);font-size:1rem;font-weight:700;margin-bottom:0.3rem">Sell from this group</div>'
    + '<div style="font-size:0.82rem;color:var(--text-mid);margin-bottom:0.9rem">Check the pieces you’re selling. They’re sold together for one price.</div>'
    + rowsHtml
    + '<div style="font-size:0.76rem;color:var(--accent2);background:rgba(201,146,42,0.1);border-radius:6px;padding:0.5rem 0.7rem;margin-top:0.2rem">Unchecked pieces are unlinked and stay in your collection.</div>'
    + '<div style="display:flex;flex-direction:column;gap:0.5rem;margin-top:0.9rem">'
    + '<button id="_gs-sell" style="padding:0.8rem 1rem;border-radius:10px;border:2px solid #2ecc71;background:var(--bg-card);background:color-mix(in srgb, rgb(46,204,113) 10%, var(--bg-card));color:var(--t-green);font-family:var(--font-body);font-size:0.9rem;font-weight:700;cursor:pointer;text-align:left">Continue to Sale →<br><span style="font-weight:400;font-size:0.76rem;color:var(--text-dim)">Sell the checked piece(s) for one price</span></button>'
    + '<button id="_gs-cancel" style="padding:0.6rem;border-radius:10px;border:1px solid var(--border);background:none;color:var(--text-dim);font-family:var(--font-body);font-size:0.85rem;cursor:pointer">Cancel</button>'
    + '</div></div>';
  document.body.appendChild(overlay);
  if (window.BackStack && BackStack.wire) BackStack.wire(overlay); // v0.9.806 TODO-012: device Back closes this pop-up

  function _updateSellBtn(){
    var any = false;
    for (var i = 0; i < pieces.length; i++){ var cb = document.getElementById('_gsel_' + i); if (cb && cb.checked) { any = true; break; } }
    var btn = document.getElementById('_gs-sell');
    btn.disabled = !any;
    btn.style.opacity = any ? '1' : '0.45';
    btn.style.cursor = any ? 'pointer' : 'not-allowed';
  }
  for (var i = 0; i < pieces.length; i++){ var cb = document.getElementById('_gsel_' + i); if (cb) cb.onchange = _updateSellBtn; }
  _updateSellBtn();

  document.getElementById('_gs-cancel').onclick = function(){ overlay.remove(); };

  document.getElementById('_gs-sell').onclick = function(){
    var checked = [], unchecked = [];
    pieces.forEach(function(c, i){
      var cb = document.getElementById('_gsel_' + i);
      (cb && cb.checked ? checked : unchecked).push(c);
    });
    if (!checked.length) return;
    // The sale must anchor on a real My Collection row (a 'pd' piece) since that
    // row is written to Sold and then removed. Selling only an instruction sheet
    // isn't supported.
    var primary = checked.find(function(c){ return c.source === 'pd'; });
    if (!primary) { showToast('Include the item or its box in the sale.', 3500, true); return; }
    var sellPd = [], sellIs = [], ungroupPd = [], ungroupIs = [];
    checked.forEach(function(c){
      if (c.key === primary.key) return;
      if (c.source === 'pd') sellPd.push(c.key); else sellIs.push(c.key);
    });
    unchecked.forEach(function(c){
      if (c.source === 'pd') ungroupPd.push(c.key); else ungroupIs.push(c.key);
    });
    window._pendingGroupSell = { sellPd: sellPd, sellIs: sellIs, ungroupPd: ungroupPd, ungroupIs: ungroupIs };
    overlay.remove();
    proceed(primary.idx >= 0 ? primary.idx : -1, primary.key);
  };
}

// Standalone "Break Up Group" — unlink every piece sharing this group and keep
// them ALL in the collection. For cases where the user is NOT selling (e.g.
// trashing a bad box, or noting a lost piece). Lives on the item detail page.
async function _breakUpGroup(pdKey) {
  var pd = state.personalData[pdKey];
  if (!pd || !pd.groupId) return;
  var gid = pd.groupId;
  var pdKeys = [pdKey];
  Object.entries(state.personalData).forEach(function(e){
    if (e[0] !== pdKey && e[1].groupId === gid) pdKeys.push(e[0]);
  });
  for (var i = 0; i < pdKeys.length; i++){
    var p = state.personalData[pdKeys[i]];
    // Session 85 (v0.9.1577, §238): the write's answer GATES the in-memory
    // clear. A refused write (row moved elsewhere) used to leave memory
    // saying "ungrouped" while the sheet still said grouped — divergence
    // until the next full sync. Placeholder rows (99999) keep the old
    // memory-only clear; their sheet row does not exist yet.
    if (p) {
      if (p.row && p.row !== 99999) {
        var _ok85 = false;
        try { _ok85 = await rrVerifiedRowUpdate(state.personalSheetId, PERSONAL_TAB, p.row, PERSONAL_TAB + '!' + personalColLetter('groupId') + p.row, [['']], { num: p.itemNum || '', invId: p.inventoryId || '' }, 'collection'); } catch(e){}
        if (_ok85) p.groupId = '';
      } else { p.groupId = ''; }
    }
  }
  var isKeys = [];
  Object.entries(state.isData || {}).forEach(function(e){ if (e[1] && e[1].groupId === gid) isKeys.push(e[0]); });
  for (var j = 0; j < isKeys.length; j++){
    var ip = state.isData[isKeys[j]];
    if (ip) {
      if (ip.row && ip.row !== 99999) {
        var _okIs85 = false;
        try { _okIs85 = await rrVerifiedRowUpdate(state.personalSheetId, 'Instruction Sheets', ip.row, 'Instruction Sheets!H' + ip.row, [['']], { num: ip.itemNum || '' }, 'Instruction Sheets list'); } catch(e){}
        if (_okIs85) ip.groupId = '';
      } else { ip.groupId = ''; }
    }
  }
  if (typeof _cachePersonalData === 'function') _cachePersonalData();
  // 2026-11-08 (setfix, review finding 5): a kept removed-set group that is
  // broken up is no longer kept (browse.js rrSetKeptPrune).
  try { if (typeof rrSetKeptPrune === 'function') rrSetKeptPrune(gid); } catch (eKp) {}
}

async function _breakUpGroupFromDetail(idx, itemNum, variation) {
  var pdKey = (typeof _detailPdKey === 'function') ? _detailPdKey({ itemNum: itemNum, variation: variation }) : ((typeof findPDKey === 'function') ? findPDKey(itemNum, variation) : null);
  if (!pdKey) { showToast('Item not found in collection', 3000, true); return; }
  var pd = state.personalData[pdKey] || {};
  if (!pd.groupId) { showToast('This item isn’t part of a group.', 3000); return; }
  var ok = await appConfirm('Break up this group? All pieces stay in your collection but will no longer be linked together.', { title: 'Break up this group', ok: 'Break Up' });
  if (!ok) return;
  await _breakUpGroup(pdKey);
  if (typeof renderBrowse === 'function') renderBrowse();
  if (typeof buildDashboard === 'function') buildDashboard();
  showToast('✓ Group broken up — all pieces kept in your collection');
  if (typeof showItemDetailPage === 'function') showItemDetailPage(idx, window._lastDetailCopyInv);
}

// Restored Session 154: shared collection-item removal used by the list
// Remove buttons and the detail-page Remove.
// v0.9.1569 (SETS AUDIT step 5, Brad's spec): a grouped item gets ONE honest
// confirm naming EVERY row that will go — no more "remove only this piece"
// at list level (that choice pair is how one click took his 2356 set).
// Per-piece removal lives on the detail page's member cards, which call this
// with opts.scope === 'piece'. The secondary choice is Break Up Group
// (Brad, S84: confirmed) — every piece stays, only the link goes.
async function removeCollectionItem(itemNum, variation, row, invId, opts) {
  if (typeof rrStaffGate === 'function' && !rrStaffGate('delete')) return;   // TRR Pro staff PINs: the roles door (staff.js)
  // v0.9.2016 ([stated] Brad: "we need for it to go back to the collection
  // page as soon as you hit delete"): two optional hooks. opts.onConfirmed(keys)
  // runs the moment the person confirms — BEFORE the sheet is touched — with
  // the store keys about to go, so a caller can leave the page and hide them
  // at once. opts.onFailed(keys) runs for any of those the sheet refused, so
  // the caller can put them back. Returns true when the copy (or set) went.
  var _rmHooks = opts || {};
  var _rmKeyOf = function (obj) {
    for (var _k in state.personalData) if (state.personalData[_k] === obj) return _k;
    return null;
  };
  var _rmConfirmed = function (keys) { try { if (typeof _rmHooks.onConfirmed === 'function') _rmHooks.onConfirmed(keys.filter(Boolean)); } catch (eH) { console.warn('[remove] onConfirmed', eH); } };
  var _rmFailed = function (keys) { try { if (typeof _rmHooks.onFailed === 'function') _rmHooks.onFailed(keys.filter(Boolean)); } catch (eH) { console.warn('[remove] onFailed', eH); } };
  // Check if this item is part of a group with other members
  // Use inventory id (preferred) or row to disambiguate if multiple copies exist
  var pdKey = (invId && state.personalData[invId]) ? invId : findPDKeyByRow(itemNum, variation, row);
  // ── v0.9.1761: the backstop. Nothing is deleted on a guess. ─────────────
  // The delete guard below (sheetsDeleteRow) re-reads the row before removing
  // it, but it can only settle the question on the Inventory ID when it is
  // GIVEN one; with a blank id it falls back to the item number, and the item
  // number is the very thing that is not unique. It confirms "yes, that's a
  // 24177" on either row. So the guard could never have caught this, and the
  // check has to happen here, before anything is chosen.
  //
  // If we still cannot name the copy and the user owns more than one, stop and
  // say so rather than take the first. (With the detail page now pinning its
  // copy on open, this should never fire — it is the seatbelt, not the brake.)
  if (!pdKey && typeof rrOwnedCopyKeys === 'function') {
    var _rmCands = rrOwnedCopyKeys(itemNum, variation);
    if (_rmCands.length > 1) {
      console.warn('[remove] ' + itemNum + ' names ' + _rmCands.length + ' owned copies and no Inventory ID was given — refusing to guess which one.');
      if (typeof showToast === 'function') showToast('You own ' + _rmCands.length + ' of ' + (typeof rrNumLabel === 'function' ? rrNumLabel(itemNum) : 'No. ' + (itemNum)) + ' — open the one you mean and remove it from its own page.', 6000, true);
      return;
    }
  }
  var thisPd = pdKey ? state.personalData[pdKey] : null;
  // 2026-11-08 (notsure): the question names the COPY's own variation — the caller's comes off
  // the catalog row the page or list drew ("Remove No. 2625 (Var. 1)" for a copy saved "not sure")
  var _rmVar = thisPd ? String(thisPd.variation == null ? '' : thisPd.variation).trim() : String(variation == null ? '' : variation);
  var _rmKw = (_rmVar && typeof rrKwForCopy === 'function') ? rrKwSuffix(rrKwForCopy(thisPd || { itemNum: itemNum, variation: _rmVar })) : '';   // kwnumbers
  var groupId = thisPd && thisPd.groupId;
  var groupSiblings = groupId
    ? Object.values(state.personalData).filter(p => p.groupId === groupId && p.owned)
    : [];
  var isGrouped = groupSiblings.length > 1;

  if (isGrouped && opts && opts.scope === 'piece') {
    // Member-card removal: exactly one piece, said plainly.
    // 2026-12-21 (wanthand): Move to Want List asked its own question already (preConfirmed)
    if (!_rmHooks.preConfirmed && !(await appConfirm('Remove ' + (typeof rrNumLabel === 'function' ? rrNumLabel(itemNum, pdKey && state.personalData[pdKey]) : 'No. ' + (itemNum)) + (_rmVar ? ' (Var. ' + _rmVar + _rmKw + ')' : '')
        + ' — one piece of this group?\n\nThe other ' + (groupSiblings.length - 1) + ' piece'
        + (groupSiblings.length - 1 === 1 ? ' stays' : 's stay') + ' in your collection, still grouped.'
        + '\n\nA copy of the row is kept in your sheet\u2019s "Deleted Rows" tab, so this can be undone.',
        { danger: true, ok: 'Remove this piece' }))) return;
    // falls through to the single-item removal below
  } else if (isGrouped) {
    var groupLabels = groupSiblings.map(p => p.itemNum).join(' + ');
    var _gi = (typeof _grpFoldInfo === 'function') ? _grpFoldInfo(thisPd) : null;
    var _setName = _gi ? _gi.label : (groupSiblings.length + ' grouped items');
    var choice = await new Promise(function(resolve) {
      var overlay = document.createElement('div');
      overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:9500;display:flex;align-items:center;justify-content:center;padding:1rem';
      overlay.innerHTML = `
        <div style="background:var(--surface);border:1.5px solid var(--border);border-radius:14px;padding:1.5rem;max-width:380px;width:100%;box-shadow:0 8px 32px rgba(0,0,0,0.5)">
          <div style="font-size:0.72rem;font-weight:700;letter-spacing:0.1em;color:var(--t-accent);text-transform:uppercase;margin-bottom:0.5rem">Remove Set</div>
          <div style="font-size:0.9rem;color:var(--text);margin-bottom:0.2rem;line-height:1.5">
            This is one set — <strong>${_setName}</strong>:
          </div>
          <div style="font-family:var(--font-mono);font-size:0.85rem;color:var(--text);background:var(--surface2);border-radius:8px;padding:0.5rem 0.7rem;margin:0.4rem 0 0.6rem;line-height:1.6">${groupSiblings.map(p => '· ' + p.itemNum).join('<br>')}</div>
          <div style="font-size:0.85rem;color:var(--text-mid);margin-bottom:1.1rem;line-height:1.5">Removing it removes <strong>all ${groupSiblings.length} rows</strong> from your sheet. To remove a single piece, open the item and use its member card.<br><br>A copy of every row is kept in your sheet&rsquo;s &ldquo;Deleted Rows&rdquo; tab, so this can be undone.</div>
          <div style="display:flex;flex-direction:column;gap:0.5rem">
            <!-- v0.9.1564's lesson, kept: the SAFE choice leads and looks
                 primary. v0.9.1569: the list level offers the whole set or
                 nothing — one honest confirm, no per-piece trap. -->
            <button id="rm-cancel" style="padding:0.55rem 1rem;border-radius:8px;border:2px solid var(--accent);background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-size:0.85rem;cursor:pointer;text-align:left;font-weight:700;line-height:1.4">
              Cancel — keep the set
            </button>
            <button id="rm-breakup" style="padding:0.55rem 1rem;border-radius:8px;border:1.5px solid var(--accent2);background:var(--bg-card);background:color-mix(in srgb, rgb(201,146,42) 10%, var(--bg-card));color:var(--accent2);font-family:var(--font-body);font-size:0.85rem;cursor:pointer;text-align:left;font-weight:600;line-height:1.4">
              Break Up Group — keep every piece, just unlink them
            </button>
            <button id="rm-all-group" style="padding:0.55rem 1rem;border-radius:8px;border:1.5px solid #e74c3c;background:var(--bg-card);background:color-mix(in srgb, rgb(231,76,60) 10%, var(--bg-card));color:var(--t-danger);font-family:var(--font-body);font-size:0.85rem;cursor:pointer;text-align:left;font-weight:600;line-height:1.4">
              ⚠ Remove ALL ${groupSiblings.length} pieces (${groupLabels})
            </button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
      if (window.BackStack && BackStack.wire) BackStack.wire(overlay); // v0.9.806 TODO-012: device Back closes this pop-up
      overlay.querySelector('#rm-cancel').onclick    = function() { document.body.removeChild(overlay); resolve('cancel'); };
      overlay.querySelector('#rm-breakup').onclick   = function() { document.body.removeChild(overlay); resolve('breakup'); };
      overlay.querySelector('#rm-all-group').onclick = function() { document.body.removeChild(overlay); resolve('all'); };
    });
    if (choice === 'cancel') return;

    if (choice === 'breakup') {
      // Brad, S84: the safe alternative — the pieces all stay, the link goes.
      await _breakUpGroup(pdKey);
      if (typeof renderBrowse === 'function') renderBrowse();
      if (typeof buildDashboard === 'function') buildDashboard();
      showToast('✓ Group broken up — all ' + groupSiblings.length + ' pieces kept in your collection');
      return;
    }

    if (choice === 'all') {
      // Remove every item in the group — delete from bottom to top to avoid row shift issues
      var sortedSibs = groupSiblings.slice().sort(function(a, b) { return (b.row || 0) - (a.row || 0); });
      var _sibKeys = new Map();   // v0.9.2016: each piece's store key, found BEFORE anything leaves memory
      sortedSibs.forEach(function (sb) { _sibKeys.set(sb, _rmKeyOf(sb)); });
      var _sibFailed = [];
      _rmConfirmed(sortedSibs.map(function (sb) { return _sibKeys.get(sb); }));
      var fsRowsToDelete = [];
      var _sibsRemoved = 0;   // v0.9.1267 (R3): count what actually went, not what we tried
      var _ugStuck = 0;       // v0.9.1288 (R3-3): Want-Upgrade rows that refused to clear
      for (var sib of sortedSibs) {
        var sibKey = _sibKeys.get(sib) || sib.inventoryId || findPDKeyByRow(sib.itemNum, sib.variation, sib.row);
        if (sib.row && sib.row !== 99999) {
          try {
            // v0.9.1267 (R3): name the record we believe is on that row before
            // deleting it. If the sheet moved underneath us the delete is
            // refused and returns false — and then the row is STILL THERE, so
            // nothing below it moved and we must not renumber remembered rows,
            // must not drop this sibling from memory, and must not strip its
            // For Sale / Upgrade listings. Skip the rest of this sibling.
            var _sibGone = await sheetsDeleteRow(state.personalSheetId, PERSONAL_TAB, sib.row,
              { itemNum: sib.itemNum, inventoryId: sib.inventoryId || '', user: true });
            if (!_sibGone) { _sibFailed.push(sibKey); continue; }
            _adjustRowsAfterDelete(state.personalData, _sibGone, PERSONAL_TAB);   // FIND BY ID: the row really deleted
          } catch(e) { console.warn('Remove group row error:', sib.itemNum, e); _sibFailed.push(sibKey); continue; }
        }
        // Phase 3: prefer sibling's inventoryId for For Sale + Upgrade cleanup.
        var sibInv = sib.inventoryId || '';
        var sibFsKey = sibInv && state.forSaleData[sibInv] ? sibInv : null;
        if (!sibFsKey && sibInv) {
          var _sf = Object.entries(state.forSaleData || {}).find(function(e){ return e[1] && e[1].inventoryId === sibInv; });
          if (_sf) sibFsKey = _sf[0];
        }
        var sibFs = sibFsKey ? state.forSaleData[sibFsKey] : null;
        if (sibFs && sibFs.row) {
          // v0.9.1267 (R3): carry the identity along with the row number. A row
          // number on its own is a position, and by the time this list is
          // drained the earlier deletes have moved things.
          fsRowsToDelete.push({ row: sibFs.row,
                                itemNum: sibFs.itemNum || sib.itemNum,
                                inventoryId: sibFs.inventoryId || sibInv || '' });
          delete state.forSaleData[sibFsKey];
        }
        // 2026-05-18: also clear Upgrade row for each sibling when removing the group.
        var sibUgKey = sibInv && state.upgradeData && state.upgradeData[sibInv] ? sibInv : null;
        if (!sibUgKey && sibInv) {
          var _su = Object.entries(state.upgradeData || {}).find(function(e){ return e[1] && e[1].inventoryId === sibInv; });
          if (_su) sibUgKey = _su[0];
        }
        var sibUg = sibUgKey ? state.upgradeData[sibUgKey] : null;
        if (sibUg && sibUg.row) {
          // v0.9.1288 (R3-3): this used to swallow the answer AND the exception,
          // then drop the entry locally regardless — so a Want-Upgrade row that
          // refused to clear stayed in the sheet while vanishing off the screen.
          // The collection removal itself is already done and stands; only this
          // secondary cleanup can still fail, so keep the entry when it does and
          // count it for the message below.
          var _ugGoneS = await rrRemoveRowConfirmed(state.personalSheetId, 'Want-Upgrade List', sibUg.row, rrWuRowRange(sibUg.row), [rrWuBlankRow()], { num: sibUg.itemNum || '', invId: sibUg.inventoryId || '' }, 'Want list');
          if (_ugGoneS) delete state.upgradeData[sibUgKey];
          else _ugStuck++;
        }
        if (sibKey) delete state.personalData[sibKey];
        _sibsRemoved++;
      }
      // Delete For Sale rows bottom-to-top
      fsRowsToDelete.sort(function(a, b) { return b.row - a.row; });
      for (var fsRow of fsRowsToDelete) {
        try {
          var _fsGone = await sheetsDeleteRow(state.personalSheetId, 'For Sale', fsRow.row,
                                              { itemNum: fsRow.itemNum, inventoryId: fsRow.inventoryId });
          if (_fsGone) _adjustRowsAfterDelete(state.forSaleData, _fsGone, 'For Sale');   // FIND BY ID: the row really deleted
        } catch(e) { console.warn('FS cleanup:', e); }
      }
      // v0.9.1569 (audit step 5): a boxed SET's remove-all used to orphan its
      // My Sets wrapper record — the set was gone but still listed under My
      // Sets. Clean it up here, SET- groups only (GRP- engine groups have no
      // wrapper), through the confirmed-write helper — same shape
      // _removeOwnedSet uses, never a blind delete.
      if (/^SET-/i.test(String(groupId))) {
        try {
          var _msEnt = Object.entries(state.mySetsData || {}).find(function (e) { return e[1] && e[1].groupId === groupId; });
          if (_msEnt) {
            var _msKey = _msEnt[0], _msRec = _msEnt[1];
            var _msOk = true;
            if (_msRec.row && typeof _msRec.row === 'number' && _msRec.row >= 3 && _msRec.row < 1000000) {
              var _msBlanks = [Array(15).fill('')];   // A–O (2026-11-07: + O Manufacturer)
              _msOk = await rrRemoveRowConfirmed(state.personalSheetId, 'My Sets', _msRec.row,
                'My Sets!A' + _msRec.row + ':O' + _msRec.row, _msBlanks,
                { num: _msRec.setNum || _msRec.itemNum || '' }, 'sets list');
            }
            if (_msOk) delete state.mySetsData[_msKey];
          }
        } catch (eMs) { console.warn('My Sets wrapper cleanup:', eMs); }
      }
      _cachePersonalData();
      renderBrowse();
      buildDashboard();
      // v0.9.1267 (R3): report what was actually removed. If a row had moved,
      // sheetsDeleteRow already told the user to refresh — don't follow that
      // with a checkmark claiming everything went.
      if (_sibFailed.length) _rmFailed(_sibFailed);
      if (_sibsRemoved > 0) showToast('✓ Removed ' + _sibsRemoved + ' grouped item' + (_sibsRemoved === 1 ? '' : 's')
        + (_ugStuck > 0 ? ' — but ' + _ugStuck + ' is still on your Want-Upgrade list. Refresh and try again.' : ''));
      return _sibsRemoved > 0;
    }
    // else fall through to remove just this one item
  } else {
    // Standalone item — simple confirm (2026-12-21 wanthand: not when the caller already asked)
    if (!_rmHooks.preConfirmed && !(await appConfirm('Remove ' + (typeof rrNumLabel === 'function' ? rrNumLabel(itemNum, pdKey && state.personalData[pdKey]) : 'No. ' + (itemNum)) + (_rmVar ? ' (Var. ' + _rmVar + _rmKw + ')' : '') + ' from your collection?\n\nA copy of the row is kept in your sheet\u2019s "Deleted Rows" tab, so this can be undone.', { danger: true, ok: 'Remove' }))) return;
  }

  // ── Remove single item ──
  _rmConfirmed([pdKey]);
  var _delRow = thisPd ? thisPd.row : row;
  if (_delRow && _delRow !== 99999) {
    try {
      // v0.9.1267 (R3): the identity of the copy we mean. inventoryId names ONE
      // copy — item number alone does not, and you can own three 2343s.
      var _delGone = await sheetsDeleteRow(state.personalSheetId, PERSONAL_TAB, _delRow,
                                           { itemNum: (thisPd && thisPd.itemNum) || itemNum,
                                             inventoryId: (thisPd && thisPd.inventoryId) || '', user: true });   // STALEPAGE: the person's Remove
      // Refused: the row is not the record we meant, so it is still there and
      // nothing below it moved. The user has already been told to refresh.
      // Stop here rather than stripping the listings of an item we did not remove.
      if (!_delGone) { _rmFailed([pdKey]); return false; }
    } catch(e) { console.error('Remove row error:', e); _rmFailed([pdKey]); showToast('Error removing item — please try again', 3000, true); return false; }
  }
  // Phase 3: also remove from For Sale + Upgrade if listed — look up by THIS
  // copy's inventoryId so we don't strip another copy's listing.
  var _thisInv = thisPd ? thisPd.inventoryId : '';
  var fsKey = _thisInv && state.forSaleData[_thisInv] ? _thisInv : null;
  if (!fsKey && _thisInv) {
    var _fsEnt = Object.entries(state.forSaleData || {}).find(function(e){ return e[1] && e[1].inventoryId === _thisInv; });
    if (_fsEnt) fsKey = _fsEnt[0];
  }
  var fsEntry = fsKey ? state.forSaleData[fsKey] : null;
  if (fsEntry && fsEntry.row) {
    try {
      var _fsEntGone = await sheetsDeleteRow(state.personalSheetId, 'For Sale', fsEntry.row,
                                             { itemNum: fsEntry.itemNum || itemNum,
                                               inventoryId: fsEntry.inventoryId || _thisInv || '' });
      if (_fsEntGone) _adjustRowsAfterDelete(state.forSaleData, _fsEntGone, 'For Sale');   // FIND BY ID: the row really deleted
    } catch(e) { console.warn('For Sale cleanup:', e); }
    delete state.forSaleData[fsKey];
  }
  // 2026-05-18: also remove from Upgrade list if listed.
  var ugKey = _thisInv && state.upgradeData && state.upgradeData[_thisInv] ? _thisInv : null;
  if (!ugKey && _thisInv) {
    var _ugEnt = Object.entries(state.upgradeData || {}).find(function(e){ return e[1] && e[1].inventoryId === _thisInv; });
    if (_ugEnt) ugKey = _ugEnt[0];
  }
  var ugEntry = ugKey ? state.upgradeData[ugKey] : null;
  var _ugStuck1 = false;
  if (ugEntry && ugEntry.row) {
    // v0.9.1288 (R3-3): same as the group path above — wait for the answer and
    // keep the entry when the write is refused, so the screen keeps matching
    // the sheet instead of quietly disagreeing with it until the next reload.
    var _ugGone = await rrRemoveRowConfirmed(state.personalSheetId, 'Want-Upgrade List', ugEntry.row, rrWuRowRange(ugEntry.row), [rrWuBlankRow()], { num: ugEntry.itemNum || '', invId: ugEntry.inventoryId || '' }, 'Want list');
    if (_ugGone) delete state.upgradeData[ugKey];
    else _ugStuck1 = true;
  }
  if (pdKey) delete state.personalData[pdKey];
  if (typeof _delGone === 'number' && _delGone !== 99999) _adjustRowsAfterDelete(state.personalData, _delGone, PERSONAL_TAB);   // FIND BY ID: the row really deleted
  _cachePersonalData();
  renderBrowse();
  buildDashboard();
  if (!_rmHooks.quiet || _ugStuck1) showToast('✓ Removed from collection'   // 2026-12-21 (wanthand): Move says its own words
    + (_ugStuck1 ? ' — but it is still on your Want-Upgrade list. Refresh and try again.' : ''));
  return true;
}

// v0.9.1251 (row-identity audit, finding 7): a row number is only meaningful
// against ITS OWN TAB. Deleting My Collection row 13 does not move For Sale
// row 13 — but this function used to take any table and any number, so a
// caller could hand it a My Collection row and silently renumber every For
// Sale listing below it. rrRemoveSetGroup did exactly that, and cancelling a
// four-piece set entry was enough to corrupt the whole For Sale list.
//
// ONE READER for "which tab does this table's .row refer to". The tab is now
// required, and a mismatch is refused rather than applied — a wrong call
// becomes a console warning instead of silent corruption.
function _rowTabOf(dataObj) {
  if (!dataObj || typeof state === 'undefined') return '';
  if (dataObj === state.personalData) return (typeof PERSONAL_TAB !== 'undefined') ? PERSONAL_TAB : 'My Collection';
  if (dataObj === state.forSaleData)  return 'For Sale';
  if (dataObj === state.soldData)     return 'Sold';
  if (dataObj === state.wantData || dataObj === state.upgradeData) return 'Want-Upgrade List';
  return '';
}

function _adjustRowsAfterDelete(dataObj, deletedRow, fromTab) {
  if (!deletedRow || deletedRow === 99999) return;
  if (!dataObj) return;
  const owns = _rowTabOf(dataObj);
  if (fromTab && owns && fromTab !== owns) {
    console.warn('[rows] refusing to renumber "' + owns + '" from a "' + fromTab +
      '" deletion (row ' + deletedRow + '). A row number only means something ' +
      'against its own tab.');
    return;
  }
  if (!fromTab) {
    // Not fatal — every in-tree caller passes one — but say so, because an
    // un-named call is how the cross-tab bug got in.
    console.debug('[rows] _adjustRowsAfterDelete called without a tab for "' + (owns || 'unknown') + '"');
  }
  Object.values(dataObj).forEach(rec => {
    if (rec.row && rec.row > deletedRow && rec.row !== 99999) rec.row--;
  });
}

function sellFromCollection(idx, pdKey) {
  var _rrWasOpen = !!(document.getElementById('wizard-modal') && document.getElementById('wizard-modal').classList.contains('open'));   // review A2: continuing an open Add?
  const pd = state.personalData[pdKey] || {};
  const item = (typeof rrCopyRowView === 'function' ? rrCopyRowView(state.masterData[idx], pd) : state.masterData[idx]) || {   // 2026-11-08 (notsure): the copy's own variation, never the drawn row's
    itemNum: pd.itemNum, variation: pd.variation || '',
    roadName: pd.roadName || '', itemType: pd.itemType || '',
    yearProd: pd.yearMade || '', marketVal: '',
  };
  if (!item.itemNum) return;
  // Open sell wizard pre-filled with item info
  wizard = { step: 0, tab: 'sold', data: {
    tab: 'sold',
    selectedSoldKey: pdKey,
    itemNum: item.itemNum,
    variation: item.variation || '',
    condition: pd.condition || '',
    priceItem: pd.priceItem || '',
    estWorth: pd.userEstWorth || '',
    _collectionPdKey: pdKey,
    _collectionRow: pd.row
  }, steps: getSteps('sold'), matchedItem: item };
  // v0.9.1920 (Brad, booth camera list #3): the wizard window is built on first
  // use. Right after a reload nothing had built it yet, so getElementById came
  // back null and this button silently did nothing. Build it first, like
  // listForSaleFromCollection and every other opener (tests/wizard_open_build_tests.js).
  if (typeof _buildWizardModal === 'function') _buildWizardModal();
  document.getElementById('wizard-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
  // Skip tab, itemNum, variation steps
  const autoSkip = new Set(['tab', 'itemNum', 'variation', 'itemPicker', 'itemCategory']);
  while (wizard.step < wizard.steps.length - 1) {
    const s = wizard.steps[wizard.step];
    if (autoSkip.has(s.id) || (s.skipIf && s.skipIf(wizard.data))) wizard.step++;
    else break;
  }
  if (typeof rrWizardOpenedAt === 'function') rrWizardOpenedAt(_rrWasOpen);   // audit findings 5/6/11: Back closes here, device Back too
  renderWizardStep();
}

function listForSaleFromCollection(idx, pdKey) {
  var _rrWasOpen = !!(document.getElementById('wizard-modal') && document.getElementById('wizard-modal').classList.contains('open'));   // review A2: continuing an open Add?
  const pd = state.personalData[pdKey] || {};
  const item = (typeof rrCopyRowView === 'function' ? rrCopyRowView(state.masterData[idx], pd) : state.masterData[idx]) || {   // 2026-11-08 (notsure): the copy's own variation, never the drawn row's
    itemNum: pd.itemNum, variation: pd.variation || '',
    roadName: pd.roadName || '', itemType: pd.itemType || '',
    yearProd: pd.yearMade || '', marketVal: '',
  };
  // Pre-fill from collection data and existing for-sale listing (Phase 3: by inventoryId)
  const existingFs = (pd.inventoryId && state.forSaleData[pd.inventoryId]) || {};
  wizard = { step: 0, tab: 'forsale', data: {
    tab: 'forsale',
    itemNum: item.itemNum,
    variation: item.variation || '',
    condition: existingFs.condition || pd.condition || '',
    selectedForSaleKey: pdKey,
    askingPrice: existingFs.askingPrice || '',
    dateListed: existingFs.dateListed || '',
    notes: existingFs.notes || '',
    originalPrice: pd.priceItem || '',
    estWorth: pd.userEstWorth || '',
    _collectionPdKey: pdKey,
  }, steps: getSteps('forsale'), matchedItem: item };
  _buildWizardModal();
  document.getElementById('wizard-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
  // Skip tab, itemNum, pickForSaleItem, condition steps (all pre-filled from collection)
  const autoSkip = new Set(['tab', 'itemNum', 'variation', 'itemPicker', 'itemCategory', 'pickForSaleItem', 'condition']);
  while (wizard.step < wizard.steps.length - 1) {
    const s = wizard.steps[wizard.step];
    if (autoSkip.has(s.id) || (s.skipIf && s.skipIf(wizard.data))) wizard.step++;
    else break;
  }
  if (typeof rrWizardOpenedAt === 'function') rrWizardOpenedAt(_rrWasOpen);   // audit findings 5/6/11: Back closes here, device Back too
  renderWizardStep();
}

function showPickFromCollectionForSale() {
  const owned = Object.entries(state.personalData).filter(function(e) { return e[1].owned; });
  if (owned.length === 0) {
    showToast('No items in your collection yet');
    return;
  }
  const existing = document.getElementById('pick-fs-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'pick-fs-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem';
  bindOverlayClose(overlay, function() { overlay.remove(); });

  const box = document.createElement('div');
  box.className = 'rr-card rr-card-flex'; box.style.borderColor = 'rgba(230,126,34,0.4)';

  // Header
  const hdr = document.createElement('div');
  hdr.style.cssText = 'padding:1rem 1.25rem;border-bottom:1px solid var(--border);flex-shrink:0;display:flex;align-items:center;justify-content:space-between';
  hdr.innerHTML = '<div style="font-family:var(--font-head);font-size:1rem;color:var(--t-orange)">List from Collection</div>'
    + '<button aria-label="Close" onclick="document.getElementById(\'pick-fs-overlay\').remove()" style="background:none;border:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer">✕</button>';
  box.appendChild(hdr);

  // Search
  const searchWrap = document.createElement('div');
  searchWrap.style.cssText = 'padding:0.6rem 1.25rem;border-bottom:1px solid var(--border);flex-shrink:0';
  searchWrap.innerHTML = '<input id="pick-fs-search" type="text" placeholder="Search item #, road name…" style="width:100%;border:1px solid var(--border);border-radius:7px;padding:0.45rem 0.7rem;background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.85rem;outline:none;box-sizing:border-box" oninput="_filterPickFs(this.value)">';
  box.appendChild(searchWrap);

  // Scrollable item list
  const listWrap = document.createElement('div');
  listWrap.id = 'pick-fs-list';
  listWrap.style.cssText = 'flex:1;overflow-y:auto;padding:0.5rem 1rem';
  box.appendChild(listWrap);

  overlay.appendChild(box);
  document.body.appendChild(overlay);
  if (window.BackStack && BackStack.wire) BackStack.wire(overlay); // v0.9.806 TODO-012: device Back closes this pop-up

  // Render the list
  _renderPickFsList('');
}

function _renderPickFsList(q) {
  const listEl = document.getElementById('pick-fs-list');
  if (!listEl) return;
  q = (q || '').toLowerCase();

  const owned = Object.entries(state.personalData).filter(function(e) {
    if (!e[1].owned) return false;
    if (!q) return true;
    var pd = e[1];
    var master = rrOwnWords(findMaster(pd.itemNum, (pd.variation||''), pd) || {}, pd);
    return (pd.itemNum||'').toLowerCase().includes(q)
      || (master.roadName||'').toLowerCase().includes(q)
      || (master.itemType||'').toLowerCase().includes(q)
      || (pd.variation||'').toLowerCase().includes(q);
  });

  // Sort by item number
  owned.sort(function(a,b) { return (a[1].itemNum||'').localeCompare(b[1].itemNum||'', undefined, {numeric:true}); });

  if (owned.length === 0) {
    listEl.innerHTML = '<div class="ui-empty">No matching items</div>';
    return;
  }

  var html = '';
  owned.forEach(function(entry) {
    var pdKey = entry[0], pd = entry[1];
    var master = rrOwnShown(findMaster(pd.itemNum, (pd.variation||''), pd) || {}, pd);
    // Phase 3: check by inventoryId of the specific copy
    var alreadyListed = !!(pd.inventoryId && state.forSaleData[pd.inventoryId]);
    var idx = _masterIdxOf(master);
    if (idx < 0) idx = -1;

    html += '<button onclick="_pickFsSelect(' + idx + ',\'' + pdKey.replace(/'/g,"\\'") + '\')" style="'
      + 'display:flex;align-items:center;gap:0.7rem;padding:0.7rem 0.85rem;'
      + 'border-radius:9px;text-align:left;width:100%;cursor:pointer;'
      + 'font-family:var(--font-body);margin-bottom:0.35rem;transition:all 0.15s;'
      + 'border:1.5px solid ' + (alreadyListed ? 'rgba(230,126,34,0.4)' : 'var(--border)') + ';'
      + 'background:' + (alreadyListed ? 'rgba(230,126,34,0.06)' : 'var(--surface2)') + '">'
      + '<div style="flex:1">'
      + '<div style="font-family:var(--font-mono);font-size:0.88rem;color:var(--accent2);font-weight:600">'
      + pd.itemNum + (pd.variation ? ' <span style="color:var(--text-dim);font-size:0.72rem">Var ' + pd.variation + '</span>' : '')
      + '</div>'
      + '<div style="font-size:0.78rem;color:var(--text-mid);margin-top:0.15rem">'
      + rrEsc(master.roadName || master.itemType || '')
      + (pd.condition ? ' · Cond: ' + pd.condition + '/10' : '')
      + (pd.priceItem ? ' · Paid: $' + parseFloat(pd.priceItem).toLocaleString() : '')
      + '</div>'
      + '</div>'
      + (alreadyListed ? '<span style="font-size:0.68rem;color:var(--t-orange);font-weight:600;white-space:nowrap">LISTED</span>' : '')
      + '</button>';
  });
  listEl.innerHTML = html;
}

function _filterPickFs(q) { _renderPickFsList(q); }

function _pickFsSelect(idx, pdKey) {
  document.getElementById('pick-fs-overlay').remove();
  listForSaleFromCollection(idx, pdKey);
}

function updateCollectionItem(idx, pdKey) {
  showItemPanel(idx, pdKey, 'edit');
}

// ══ 2026-11-12 — "CHANGE ITEM NUMBER": the rows that follow a moved copy ═════
// PLAN_2026-11-12_CHANGE_ITEM_NUMBER.md ([stated] Brad 10:52 CT "yes", 10:56 CT
// "yes and we need to emergency ship it"; Mike Caruso's Burlington SD80MAC saved
// as Lionel 38586). Called by the Update Info Save ONLY after the copy's own row
// landed on the new number. plan = rrNumberMovePlan (app-data.js, the one place
// that decides what follows); copy = the live record (already moved); base =
// the copy as this device opened it. Every write is identity-checked (by
// inventory id where the tab has one, else by the row's own number) and only
// changes what follows the number. Returns the words for anything that could
// NOT be changed — the copy itself is already right either way.
// 2026-11-27 (scaleunlink — [stated] Brad 18:48 CT "yes" to the box following): when a
// copy is turned "my own item", the pieces of its group named after it (9001-BOX,
// 9001-IS, 9001-MBOX) follow it the way a number change carries them: hand-entered,
// the catalog link + its two descriptions + stock picture emptied, the item's maker,
// one identity-checked write each. A group holding ANOTHER copy of the same number
// leaves its pieces alone (they cannot be told apart) — the same rule as a number move.
// Returns { left: [words of pieces not updated], shared: true|false }.
function rrOwnPiecesPlan(copy) {
  const out = { pieces: [], shared: false };
  if (!copy) return out;
  const bare = function (v) { return String(v == null ? '' : v).trim().replace(/^'/, ''); };
  const up = function (v) { return bare(v).toUpperCase(); };
  const pieceRe = (typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.pieceRe) || /-(BOX|MBOX|IS)$/i;
  const gid = bare(copy.groupId), num = up(copy.itemNum), inv = bare(copy.inventoryId);
  if (!gid || !num || pieceRe.test(num)) return out;
  // Review 2026-11-27: ONLY a copy that really is hand-entered carries its pieces off the catalog —
  // never a catalog copy that merely LOOKS unlinked (outside the collector's filters, catalog not loaded yet)
  if (String(copy.era || '') !== 'Manual' || bare(copy.masterKey) || bare(copy.masterRowId)) return out;
  const pd = state.personalData || {};
  Object.keys(pd).forEach(function (k) {
    const p = pd[k];
    if (!p || !p.owned || bare(p.groupId) !== gid || (inv && bare(p.inventoryId) === inv)) return;
    if (!pieceRe.test(bare(p.itemNum)) && up(p.itemNum) === num) out.shared = true;
  });
  if (out.shared) return out;
  Object.keys(pd).forEach(function (k) {
    const p = pd[k];
    if (!p || !p.owned || bare(p.groupId) !== gid || (inv && bare(p.inventoryId) === inv)) return;
    const n = bare(p.itemNum);
    if (!pieceRe.test(n) || up(n.replace(pieceRe, '')) !== num) return;
    if (String(p.era || '') === 'Manual' && !bare(p.masterKey) && !bare(p.masterRowId)) return;   // already off the catalog
    out.pieces.push(k);
  });
  return out;
}
async function rrApplyOwnPieces(copy, base) {
  const left = [];
  const plan = rrOwnPiecesPlan(copy);
  const W = (typeof RR_CHANGE_NUMBER !== 'undefined') ? RR_CHANGE_NUMBER : {};
  for (const k of plan.pieces) {
    const live = (state.personalData || {})[k];
    const end = String((live && live.itemNum) || '').replace(/^.*(-[A-Z]+)$/i, '$1').toUpperCase();
    const kind = ((typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.pieces) || []).find(function (x) { return String(x.ending).toUpperCase() === end; });
    const kindWord = String(W.pieceWord || '{kind}').replace('{kind}', kind ? String(kind.label).toLowerCase() : end.slice(1).toLowerCase());
    if (!live) { left.push(kindWord); continue; }
    try {
      const pBase = Object.assign({}, live);
      const p = Object.assign({}, live);
      if (String(p.variation || '') === String((base && base.variation) || '')) p.variation = '';   // it carried its item's catalog variation
      p.era = 'Manual'; p.masterKey = ''; p.masterRowId = ''; p.masterDescription = ''; p.variationDescription = ''; p.stockPhotoLink = '';
      p.manufacturer = copy.manufacturer || p.manufacturer || '';
      const keep = {};
      ['itemType', 'subType', 'roadName', 'roadNumber'].forEach(function (f) { keep[f] = String(p[f] == null ? '' : p[f]); });
      const row = rrPersonalUpdateRow(p, Object.assign(keep, {
        variation: p.variation || '', era: 'Manual', manufacturer: p.manufacturer, masterKey: '', masterRowId: '',
        masterDescription: '', variationDescription: '', stockPhotoLink: '', inventoryId: p.inventoryId || '', groupId: p.groupId || '',
        _noCatalogRow: true,
      }));
      const out = {};
      if (!(await rrPersonalSafeWrite(p, row, pBase, { out: out, user: true, quiet: true }))) { left.push(kindWord); continue; }
      const now = out.row && typeof rrSavedRecord === 'function' ? rrSavedRecord(out.row, p.row, {}) : {};
      Object.assign(live, p, now);
    } catch (e) { console.warn('[keep own] piece', live && live.itemNum, e && e.message); left.push(kindWord); }
  }
  return { left: left, shared: plan.shared };
}

async function rrApplyNumberMove(plan, copy, base) {
  const left = [];
  if (!plan || !plan.change || !copy) return left;
  const W = (typeof RR_CHANGE_NUMBER !== 'undefined') ? RR_CHANGE_NUMBER : {};
  const sid = state.personalSheetId;
  const to = String(plan.to), from = String(plan.from);
  const q = function (v) { v = String(v == null ? '' : v); return v && v.charAt(0) !== "'" ? "'" + v : v; };   // number cells stay text (01511, 38725-BOX)
  const eraHint = copy.era || '';
  // 1. the pieces of its group: 38586-BOX → 38725-BOX (era + maker follow the item, v0.9.2026)
  for (const pc of (plan.pieces || [])) {
    const live = (state.personalData || {})[pc.key];
    const kindWord = (function () {
      const end = String(pc.to).replace(/^.*(-[A-Z]+)$/i, '$1').toUpperCase();
      const k = ((typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.pieces) || []).find(function (x) { return String(x.ending).toUpperCase() === end; });
      return String(W.pieceWord || '{kind}').replace('{kind}', k ? String(k.label).toLowerCase() : end.slice(1).toLowerCase());
    })();
    if (!live) { left.push(kindWord); continue; }
    try {
      const pBase = Object.assign({}, live);
      const p = Object.assign({}, live);
      const isBox = (typeof _isBoxItemNum === 'function') && _isBoxItemNum(pc.from);
      let link = (typeof rrPhotoLinkOf === 'function') ? rrPhotoLinkOf(p) : (p.photoItem || '');
      if (!link && typeof rrCopyFolderLink === 'function') {
        link = await rrCopyFolderLink(pc.from, p.inventoryId || '', { numberFolderOk: !pc.shared });
        if (link) { if (isBox) p.photoBox = link; else p.photoItem = link; }
      }
      p.itemNum = pc.to;
      if (String(p.matchedTo || '').trim().replace(/^'/, '').toUpperCase() === from.toUpperCase()) p.matchedTo = to;   // review finding 5: a box names its item
      if (String(p.variation || '') === String((base && base.variation) || '')) p.variation = copy.variation || '';
      p.era = copy.era || p.era || '';
      p.manufacturer = copy.manufacturer || p.manufacturer || '';
      const keep = {};
      ['itemType', 'subType', 'roadName', 'roadNumber', 'masterKey', 'masterRowId', 'masterDescription', 'variationDescription', 'stockPhotoLink']
        .forEach(function (k) { keep[k] = String(p[k] == null ? '' : p[k]); });
      const row = rrPersonalUpdateRow(p, Object.assign(keep, {
        itemNum: p.itemNum, variation: p.variation || '', era: p.era, manufacturer: p.manufacturer, matchedTo: p.matchedTo || '',
        photoItem: p.photoItem || '', photoBox: p.photoBox || '', inventoryId: p.inventoryId || '', groupId: p.groupId || '',
      }));
      const out = {};
      if (!(await rrPersonalSafeWrite(p, row, pBase, { out: out, user: true, quiet: true }))) { left.push(kindWord); continue; }
      const now = out.row && typeof rrSavedRecord === 'function' ? rrSavedRecord(out.row, p.row, {}) : {};
      Object.assign(live, p, now);
      if (link && typeof rrRefileCopyFolder === 'function') {
        try { await rrRefileCopyFolder(link, pc.from, pc.to, live.inventoryId || '', eraHint); } catch (eF) { console.warn('[number move] piece folder kept:', eF && eF.message); }
      }
    } catch (e) { console.warn('[number move] piece', pc.from, e && e.message); left.push(kindWord); }
  }
  // 1b. a tender / partner in its group whose Matched To names the old number (review finding 5)
  for (const k of (plan.partners || [])) {
    const live = (state.personalData || {})[k];
    if (!live) continue;
    try {
      const pBase = Object.assign({}, live), p = Object.assign({}, live, { matchedTo: to });
      const row = rrPersonalUpdateRow(p, { matchedTo: to });
      const out = {};
      if (await rrPersonalSafeWrite(p, row, pBase, { out: out, user: true, quiet: true })) live.matchedTo = to;
      else left.push(String(W.partnerWord || 'its partner').replace('{num}', String(live.itemNum || '')));
    } catch (e) { left.push(String(W.partnerWord || 'its partner').replace('{num}', String(live.itemNum || ''))); }
  }
  // 2. its For Sale listing (by inventory id) — the same A:J row the variation sync writes
  if (plan.forSale && state.forSaleData && state.forSaleData[plan.forSale]) {
    const fs = state.forSaleData[plan.forSale];
    try {
      const fsRow = [q(to), copy.variation || '', fs.condition || '', fs.askingPrice || '',
        fs.dateListed || '', fs.notes || '', fs.originalPrice || '', fs.estWorth || '',
        fs.inventoryId || '', copy.manufacturer || fs.manufacturer || ''];
      if (fs.row && await rrVerifiedRowUpdate(sid, 'For Sale', fs.row, 'For Sale!A' + fs.row + ':J' + fs.row, [fsRow],
            { num: fs.itemNum || '', invId: fs.inventoryId || '' }, 'For Sale list')) {
        fs.itemNum = to; fs.variation = copy.variation || ''; if (copy.manufacturer) fs.manufacturer = copy.manufacturer;
      } else left.push(W.saleWord || 'its For Sale listing');
    } catch (e) { left.push(W.saleWord || 'its For Sale listing'); }
  }
  // 3. its Upgrade-list entry (by inventory id) — A Item, B Var, C List Type, D Priority,
  //    E Target Price, F Target Condition, G Upgrading Inv ID, H Notes, I Manufacturer
  if (plan.upgrade && state.upgradeData && state.upgradeData[plan.upgrade]) {
    const u = state.upgradeData[plan.upgrade];
    try {
      const uRow = [q(to), copy.variation || '', u.listType || 'Upgrade', u.priority || '',
        u.maxPrice || u.expectedPrice || '', u.targetCondition || '', u.inventoryId || '', u.notes || '',
        String(copy.manufacturer || u.manufacturer || '')];
      if (u.row && await rrVerifiedRowUpdate(sid, 'Want-Upgrade List', u.row, rrWuRowRange(u.row), [uRow],
            { num: u.itemNum || '', invId: u.inventoryId || '' }, 'Want list')) {
        u.itemNum = to; u.variation = copy.variation || ''; if (copy.manufacturer) u.manufacturer = copy.manufacturer;
      } else left.push(W.upgradeWord || 'its Upgrade list entry');
    } catch (e) { left.push(W.upgradeWord || 'its Upgrade list entry'); }
  }
  // 4. the instruction sheets of its group linked to the old number (A Sheet #, B Linked Item)
  for (const sh of (plan.sheets || [])) {
    const s = state.isData && state.isData[sh.key];
    if (!s) continue;
    try {
      if (s.row && await rrVerifiedRowUpdate(sid, 'Instruction Sheets', s.row, 'Instruction Sheets!A' + s.row + ':B' + s.row,
            [[q(sh.newSheetNum), q(to)]], { num: sh.sheetNum || '' }, 'Instruction Sheets list')) {
        s.sheetNum = sh.newSheetNum; s.linkedItem = to;
      } else left.push(W.sheetWord || 'its instruction sheet');
    } catch (e) { left.push(W.sheetWord || 'its instruction sheet'); }
  }
  // 5. its parts (Parts Needed rows FOR this copy, D = For Item) — through THE part
  //    writer (app-pages.js rrPartsRowWrite: found by its Part ID, memory + device copy)
  let partsLeft = false;
  for (const k of (plan.parts || [])) {
    const p = state.partsData && state.partsData[k];
    if (!p) continue;
    try {
      if (!(p.row && typeof rrPartsRowWrite === 'function'
            && await rrPartsRowWrite(p, 'Parts Needed!D' + p.row + ':D' + p.row, [[q(to)]], function () { p.forItem = to; }, { quiet: true }))) partsLeft = true;
    } catch (e) { partsLeft = true; }
  }
  if (partsLeft) left.push(W.partWord || 'its parts');
  // 6. its pictures' folder moves into the new number's folder (same folder, same ID)
  const link = (typeof rrPhotoLinkOf === 'function') ? rrPhotoLinkOf(copy) : (copy.photoItem || '');
  if (link && typeof rrRefileCopyFolder === 'function') {
    try { await rrRefileCopyFolder(link, from, to, copy.inventoryId || '', eraHint); }
    catch (eF) { console.warn('[number move] folder kept where it is (its link still works):', eF && eF.message); }
  }
  return left;
}
if (typeof window !== 'undefined') window.rrApplyNumberMove = rrApplyNumberMove;

// Delete a single collection photo. Moves the Drive file to TRASH (recoverable
// from Google Drive) rather than permanently deleting it, after a confirmation.
// ══ v0.9.1280 (Brad): "we should be able to reorder the pictures left to
// right by dragging them. if its an item, need to show the picture right
// left......etc views and be able to drag them into the right spot." ══════
//
// Two facts made this cheap: galleries list Drive files orderBy=name, and
// the wizard already writes view tags (RSV/LSV/FV/BKV/TV/BV) into names.
// So both gestures persist by RENAMING — no new storage, every device sees
// the same result, and the existing RSV-leads star rule keeps working.
//
//   ORDER: a drag stamps EVERY photo with an "NN· " prefix in its new
//   position. All-or-none by design — a folder where only some names carry
//   prefixes has no defined order, so the first drag defines it for all.
//   VIEW:  dropping a photo on a view chip strips that view's token from
//   whichever photo held it (one view, one photo) and writes it onto the
//   dropped one. BOX shots are exempt in both directions.
//
// Nothing here is destructive: the only Drive call is PATCH {name}.
var _RR_GAL_BLUE = '#2980b9';   // the want-list blue every gallery accent shares
function _rrViewOfName(name) {
  var n = ' ' + String(name || '').toUpperCase().replace(/\.[^.]+$/, '') + ' ';
  if (n.indexOf('BOX') >= 0) return '';          // a box shot is never an item view
  if (n.indexOf(' SET ') >= 0) return '';        // v0.9.1630 (Brad's 238 audit): nor is a set/together shot — "SET RSV" names masqueraded as a second Right Side
  var keys = ['RSV', 'LSV', 'FV', 'BKV', 'TV', 'BV'];
  for (var i = 0; i < keys.length; i++) {
    if (n.indexOf(' ' + keys[i] + ' ') >= 0) return keys[i];
  }
  return '';
}
function _rrOrderOfName(name) {
  var m = String(name || '').match(/^(\d{2})· /);
  return m ? parseInt(m[1], 10) : null;
}
function _rrNameWithOrder(name, nn) {
  var rest = String(name || '').replace(/^\d{2}· /, '');
  if (nn === null || nn === undefined) return rest;
  var t = String(nn);
  return (t.length < 2 ? '0' + t : t) + '· ' + rest;
}
function _rrNameWithView(name, viewKey) {
  var extM = String(name || '').match(/\.[^.]+$/);
  var ext = extM ? extM[0] : '';
  var base = String(name || '').replace(/\.[^.]+$/, '');
  base = base.replace(/(^|\s)(RSV|LSV|FV|BKV|TV|BV)(?=\s|$)/g, ' ').replace(/\s{2,}/g, ' ').trim();
  return (viewKey ? (base + ' ' + viewKey) : base) + ext;
}

// ── v0.9.1293 (Brad, request #29): the SHARED gallery arranging logic. ────
// v0.9.1280 built drag-to-order and drag-onto-a-view for the edit panel's
// photo strip; Brad chose the item DETAIL PAGE as the surface it belongs on.
// Rather than a second copy, the sort, the two commit writers and the view
// chip row now live here, used by BOTH galleries — one implementation, so
// the two screens can never drift apart on how a rename is spelled.
//
// One sort for every gallery: an explicit "NN· " stamp wins; a folder
// nobody has dragged keeps the old Right-Side-leads priority. (The detail
// page's hero gallery used to claim RSV-first in a comment while actually
// showing whatever sorted first alphabetically — often the Back view.)
function _rrSortGalleryPhotos(photos) {
  var priority = function (name) {
    var n = (name || '').toUpperCase();
    // 2026-11-02 (Mike Caruso's box flap as his engine's list photo): a BOX
    // shot never leads while the item has a photo of itself — "BOX-FV" used to
    // rank as a Front View. A folder of box shots only still shows one.
    if (n.includes('BOX')) return 10;
    if (n.includes('RSV')) return 0;
    if (n.includes('FV'))  return 1;
    if (n.includes('TV'))  return 2;
    if (n.includes('BV'))  return 3;
    return 9;
  };
  photos.sort(function (a, b) {
    var ao = _rrOrderOfName(a.name), bo = _rrOrderOfName(b.name);
    if (ao !== null || bo !== null) {
      if (ao === null) return 1;
      if (bo === null) return -1;
      return ao - bo;
    }
    return priority(a.name) - priority(b.name);
  });
  return photos;
}
// THE MAIN PICTURE — the ONE rule (2026-11-02, [stated] Brad "make this the
// main picture" → "yes"): the first photo in the gallery's own order above.
// The Collection list rows, phone rows, the dashboard reel and the Workbench
// (dashboard.js _thumbFor) ask THIS; the item page's gallery draws in the same
// order, so the big picture and the list can never disagree. Never a second
// chooser (list_photo_tests scans for one, planted).
function rrMainPhotoOf(files) {
  if (!files || !files.length) return null;
  return _rrSortGalleryPhotos(files.slice())[0] || null;
}
if (typeof window !== 'undefined') window.rrMainPhotoOf = rrMainPhotoOf;
// 2026-11-02 (the box in a group, [stated] Brad "yes"): WHICH of a folder's
// photos belong to THIS piece. A Box / Master Carton piece shows its BOX shots
// (they often sit in the engine's folder — rrPhotoLinkOf, drive.js); a box with
// a folder of its own and no BOX-named shot shows that folder. Every other
// piece: the whole folder. The list photo (dashboard.js _thumbFor), the group
// strip and the group's photo sections all ask this — one answer.
function rrPiecePhotos(pd, files) {
  files = files || [];
  if (!pd || !(typeof _isBoxItemNum === 'function' && _isBoxItemNum(pd.itemNum))) return files;
  var shots = files.filter(function (f) { return /BOX/i.test(String((f && f.name) || '')); });
  if (shots.length) return shots;
  return pd.photoItem ? files : [];   // the engine's folder with no box shot in it: nothing of the box's
}
if (typeof window !== 'undefined') window.rrPiecePhotos = rrPiecePhotos;
// THE together-shot rule (v0.9.1630's SET label): a picture of the group's pieces
// together. They live in the Group Photos section, never in a piece's own
// gallery. Every place that tells a SET shot apart asks this (hintbox review).
function rrIsSetShot(f) { return /\bSET\b/i.test(String((f && f.name) || '')); }
if (typeof window !== 'undefined') window.rrIsSetShot = rrIsSetShot;
// T-2026-11-02-02 (the testing chat, 2026-11-07: "engine 84631's Box card shows
// a 📷 but that box folder is empty, so tapping it changes nothing"): THE ONE
// answer to "does this piece have a picture?" for the 📷 on a group card. It
// used to be only "has a folder link" (rrPhotoLinkOf) — a folder is not a picture.
// The rule:
//   · no folder link → no;
//   · before the page has read the folder → yes, as before (a folder link is
//     the best guess there is, and a slow or failed read, or another device,
//     must never hide real pictures);
//   · a read of the folder in hand (photos = its pictures, an array — the read
//     the group page already makes for each piece's gallery) → yes only when at
//     least one is this piece's OWN (rrPiecePhotos; the together shots have
//     their own Group Photos section, exactly as the piece's gallery). An
//     empty folder, or one holding only together shots, takes the 📷 away.
// It never asks Drive anything itself: no new call per card, per render.
function rrPieceHasPicture(pd, photos) {
  if (!pd || !rrPhotoLinkOf(pd)) return false;
  if (!Array.isArray(photos)) return true;
  var own = photos.filter(function (f) { return !rrIsSetShot(f); });
  return rrPiecePhotos(pd, own).length > 0;
}
if (typeof window !== 'undefined') window.rrPieceHasPicture = rrPieceHasPicture;
// The 📷 itself, drawn in one place: the card paints it, the page's folder read
// corrects it. Found by the piece's inventory id, never by its place in the strip.
function _rrGrpCamKey(pd) { return String((pd && (pd.inventoryId || pd.itemNum)) || ''); }
function _rrGrpCamHtml(on) { return on ? ' <span title="Has photos" style="font-size:0.78rem">📷</span>' : ''; }
function _rrGrpCamSet(pd, photos) {
  if (!Array.isArray(photos)) return;   // the read failed: what is shown stays
  var key = _rrGrpCamKey(pd);
  var on = rrPieceHasPicture(pd, photos);
  document.querySelectorAll('[data-rr-cam]').forEach(function (s) {
    if (s.getAttribute('data-rr-cam') === key) s.innerHTML = _rrGrpCamHtml(on);
  });
}
// A box whose shots live in ANOTHER piece's folder: its gallery shows a part of
// that folder, so it must not re-order it (that would change the engine's main
// picture) — no dragging, no "Make this the main picture" there.
function _rrPieceSharesFolder(pd) {
  return !!(pd && !pd.photoItem && typeof _isBoxItemNum === 'function' && _isBoxItemNum(pd.itemNum) && pd.photoBox);
}
// A device remembers each item's list photo (dashboard.js); after a rename it
// must look again — forget every remembered photo of this folder's files.
function _rrGalForget(photos) {
  try { if (typeof rrThumbForgetFid === 'function') (photos || []).forEach(function (x) { if (x && x.id) rrThumbForgetFid(x.id); }); } catch (e) {}
}
// "Make this the main picture": that photo moves to first place, the rest keep
// their order — the reorder writer below (a rename on the collector's own
// Drive, never a delete). One save at a time.
var _rrMainBusy = false;
async function rrGalMakeMain(photos, fileId, redraw) {
  if (_rrMainBusy) return false;
  var ids = (photos || []).map(function (x) { return x.id; });
  var at = ids.indexOf(fileId);
  if (at < 0) return false;
  if (at === 0) return true;
  _rrMainBusy = true;
  try {
    ids.splice(0, 0, ids.splice(at, 1)[0]);
    var r = await _rrGalCommitOrder(photos, ids, redraw, (window.RR_MAIN_PHOTO || {}).saved);
    return r !== false;
  } finally { _rrMainBusy = false; }
}
if (typeof window !== 'undefined') window.rrGalMakeMain = rrGalMakeMain;

// The two writers. Nothing here is destructive: the only Drive call either
// one makes is PATCH {name}. `redraw` re-fetches from Drive afterwards so
// the screen always shows what the renames actually produced.
async function _rrGalCommitOrder(photos, orderedIds, redraw, okWords) {
  var ok = 0, fail = 0;
  for (var i = 0; i < orderedIds.length; i++) {
    var p = photos.find(function (x) { return x.id === orderedIds[i]; });
    if (!p) continue;
    var want = _rrNameWithOrder(p.name, i + 1);
    if (want === p.name) { ok++; continue; }
    try {
      await driveRequest('PATCH', '/files/' + p.id + '?fields=id', { name: want });
      ok++;
    } catch (e) { fail++; console.warn('[gallery] reorder rename failed — continuing:', p.id, e); }
  }
  _rrGalForget(photos);   // 2026-11-02: the list photo follows the new order on this device at once
  if (fail) showToast('Reordered ' + ok + ' of ' + orderedIds.length + ' photos — ' + fail + ' would not rename. Try again.', 4500, true);
  else showToast(okWords || '✓ Photo order saved', okWords ? 3000 : 2000);
  redraw();
  return !fail;
}
async function _rrGalCommitView(photos, fileId, viewKey, redraw) {
  var p = photos.find(function (x) { return x.id === fileId; });
  if (!p) return;
  if (/BOX/i.test(p.name)) { showToast('Box photos keep their BOX tag — views are for the item itself', 3500, true); return; }
  var renames = [];
  if (viewKey) {
    photos.forEach(function (q) {
      if (q.id !== fileId && _rrViewOfName(q.name) === viewKey) {
        renames.push({ id: q.id, name: _rrNameWithView(q.name, '') });   // the view moves over
      }
    });
  }
  var mine = _rrNameWithView(p.name, viewKey);
  if (mine !== p.name) renames.push({ id: p.id, name: mine });
  var ok = 0, fail = 0;
  for (var i = 0; i < renames.length; i++) {
    try {
      await driveRequest('PATCH', '/files/' + renames[i].id + '?fields=id', { name: renames[i].name });
      ok++;
    } catch (e) { fail++; console.warn('[gallery] view rename failed — continuing:', renames[i].id, e); }
  }
  _rrGalForget(photos);   // 2026-11-02: a view change can change the main picture too
  if (fail) showToast('That view change only partly saved — check the labels and try again.', 4500, true);
  else if (viewKey) {
    var vDef = (typeof ITEM_VIEWS !== 'undefined' ? ITEM_VIEWS : []).find(function (v) { return v.key === viewKey; });
    showToast('✓ ' + ((vDef && vDef.label) || viewKey) + ' → this photo', 2500);
  } else showToast('✓ View tag removed', 2000);
  redraw();
}

// The view row — six drop targets plus one for "no view". onDrop receives
// (fileId, viewKey) and is expected to call _rrGalCommitView.
function _rrViewChipRow(onDrop) {
  var chipRow = document.createElement('div');
  chipRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:0.35rem;width:100%;margin-bottom:0.4rem';
  // v0.9.1570 (Brad, S83, on the chips: "what is going on here"): the row
  // only appears WHILE a photo is being dragged — the one moment it can do
  // anything — and leads with plain English saying what dropping does.
  // Hidden the rest of the time, so a page of stacked galleries (a group's
  // three units) no longer opens on three rows of unexplained pills.
  chipRow.style.display = 'none';
  var _chipLbl = document.createElement('span');
  _chipLbl.textContent = 'Drop the photo on a label to set its view:';
  _chipLbl.style.cssText = 'font-size:0.68rem;color:var(--text-mid);font-weight:600;align-self:center;margin-right:0.15rem';
  chipRow.appendChild(_chipLbl);
  // Drag events BUBBLE, so listening on the gallery container catches every
  // tile's dragstart/dragend — both consumers (the detail gallery and the
  // edit panel's strip) get the show/hide for free from this one function.
  setTimeout(function () {
    var host = chipRow.parentElement;
    if (!host) return;
    host.addEventListener('dragstart', function () { chipRow.style.display = 'flex'; });
    host.addEventListener('dragend', function () { chipRow.style.display = 'none'; });
  }, 0);
  var mkChip = function (key, label) {
    var c = document.createElement('div');
    c.textContent = label;
    c.title = 'Drag a photo here to make it the ' + label;
    c.style.cssText = 'font-size:0.66rem;font-weight:700;letter-spacing:0.04em;padding:0.28rem 0.55rem;'
      + 'border:1.5px dashed var(--border);border-radius:999px;color:var(--text-dim);background:var(--surface2);user-select:none';
    c.ondragover = function (e) { e.preventDefault(); c.style.borderColor = _RR_GAL_BLUE; c.style.color = _RR_GAL_BLUE; };
    c.ondragleave = function () { c.style.borderColor = ''; c.style.color = ''; };
    c.ondrop = function (e) {
      e.preventDefault();
      var fid = e.dataTransfer.getData('text/plain');
      if (fid) onDrop(fid, key);
    };
    return c;
  };
  (typeof ITEM_VIEWS !== 'undefined' ? ITEM_VIEWS : []).forEach(function (v) {
    chipRow.appendChild(mkChip(v.key, v.label));
  });
  chipRow.appendChild(mkChip('', 'plain photo'));
  return chipRow;
}

// The gallery, reloadable — a successful drag redraws from Drive so what is
// on screen is always what the renames actually produced.
window._rrDetailGallery = async function (tr2, folderLink) {
  const photos = await driveGetFolderPhotos(folderLink);
  if (photos === null) {
    tr2.innerHTML = '<span style="font-size:0.75rem;color:var(--text-dim)">Could not load photos — check Drive access</span>';
    return;
  }
  if (photos.length === 0) {
    tr2.innerHTML = '<span style="font-size:0.75rem;color:var(--text-dim);font-style:italic">No photos yet — tap Add Photos</span>';
    return;
  }

  _rrSortGalleryPhotos(photos);

  const redraw = function () { window._rrDetailGallery(tr2, folderLink); };
  const commitOrder = function (orderedIds) { return _rrGalCommitOrder(photos, orderedIds, redraw); };

  tr2.innerHTML = '';
  if (photos.length > 0 && !window.IS_MOBILE_UA) {
    tr2.appendChild(_rrViewChipRow(function (fid, key) { _rrGalCommitView(photos, fid, key, redraw); }));
  }

  photos.forEach(function (p) {
    const vKey = _rrViewOfName(p.name);
    const isRSV = vKey === 'RSV';
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;display:inline-block;flex-shrink:0';
    wrap.setAttribute('data-galfid', p.id);
    // Drag to reorder (desktop; phones keep the plain gallery).
    if (!window.IS_MOBILE_UA) {
      wrap.draggable = true;
      wrap.style.cursor = 'grab';
      wrap.ondragstart = function (e) {
        e.dataTransfer.setData('text/plain', p.id);
        e.dataTransfer.effectAllowed = 'move';
        wrap.style.opacity = '0.45';
      };
      wrap.ondragend = function () { wrap.style.opacity = ''; };
      wrap.ondragover = function (e) { e.preventDefault(); wrap.style.outline = '2px solid ' + _RR_GAL_BLUE; };
      wrap.ondragleave = function () { wrap.style.outline = ''; };
      wrap.ondrop = function (e) {
        e.preventDefault(); e.stopPropagation(); wrap.style.outline = '';
        var fid = e.dataTransfer.getData('text/plain');
        if (!fid || fid === p.id) return;
        var ids = photos.map(function (x) { return x.id; });
        var from = ids.indexOf(fid), to = ids.indexOf(p.id);
        if (from < 0 || to < 0) return;
        ids.splice(to, 0, ids.splice(from, 1)[0]);
        commitOrder(ids);
      };
    }
    const a = document.createElement('a');
    rrPhotoLinkWire(a, p.id, p.name || '');   // photoview: in the app, not in Google Drive
    a.title = p.name.replace(/\.[^.]+$/, '') + (window.IS_MOBILE_UA ? '' : ' — drag to reorder, or onto a view above');
    a.style.cssText = 'display:inline-block;border-radius:8px;overflow:hidden;border:2px solid '
      + (isRSV ? _RR_GAL_BLUE : 'var(--border)') + ';';
    const img = document.createElement('img');
    img.style.cssText = 'width:80px;height:80px;object-fit:cover;display:block;background:var(--surface2)';
    img.alt = p.name.replace(/\.[^.]+$/, '').split(' ').pop();
    img.draggable = false;   // the WRAP drags; a dragged <img> ghosts a URL instead
    loadDriveThumb(p.id, img, a);
    const lbl = document.createElement('div');
    lbl.style.cssText = 'font-size:0.68rem;text-align:center;padding:2px 0;background:var(--surface2);color:'
      + (vKey ? _RR_GAL_BLUE : 'var(--text-dim)') + ';letter-spacing:0.03em'
      + (vKey ? ';font-weight:700' : '');
    const vDef = vKey && (typeof ITEM_VIEWS !== 'undefined' ? ITEM_VIEWS : []).find(function (v) { return v.key === vKey; });
    lbl.textContent = vDef ? vDef.abbr
      : (rrIsSetShot(p) ? 'Set shot'   // v0.9.1630; the ONE together-shot rule
      : p.name.replace(/\.[^.]+$/, '').replace(/^\d{2}· /, '').split(' ').pop());
    a.appendChild(img);
    a.appendChild(lbl);
    wrap.appendChild(a);
    const del = document.createElement('button');
    del.title = 'Delete this photo';
    del.setAttribute('aria-label', 'Delete this photo');
    del.innerHTML = '×';
    del.style.cssText = 'position:absolute;top:3px;right:3px;width:20px;height:20px;border-radius:50%;'
      + 'border:1.5px solid #fff;background:rgba(231,76,60,0.95);color:#fff;font-size:14px;line-height:1;'
      + 'cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;z-index:2;'
      + 'box-shadow:0 1px 3px rgba(0,0,0,0.4)';
    del.onclick = function (e) {
      e.preventDefault(); e.stopPropagation();
      _deleteCollectionPhoto(p.id, p.name, wrap);
    };
    wrap.appendChild(del);
    tr2.appendChild(wrap);
  });
};

async function _deleteCollectionPhoto(fileId, fileName, wrapEl) {
  if (!fileId) return;
  var label = String(fileName || 'photo').replace(/\.[^.]+$/, '');
  var ok = await appConfirm('Delete photo "' + rrEsc(label) + '"?\n\nIt will be moved to your Google Drive trash, where you can still recover it.', { title: 'Delete photo', danger: true, ok: 'Delete' });
  if (!ok) return;
  try {
    if (typeof driveRequest !== 'function') throw new Error('Drive not available');
    await driveRequest('PATCH', '/files/' + fileId, { trashed: true });
    try { if (typeof rrThumbForgetFid === 'function') rrThumbForgetFid(fileId); } catch (eF) {}   // 2026-11-02: a deleted main picture is not shown in the lists
    if (wrapEl && wrapEl.parentNode) wrapEl.parentNode.removeChild(wrapEl);
    if (typeof showToast === 'function') showToast('\u2713 Photo deleted (moved to Drive trash)');
    // Refresh the detail page PHOTOS card behind the modal so it reflects the
    // deletion without a manual refresh. Small delay lets Drive's trash settle
    // before the card re-fetches the folder listing.
    rrDetailRepaint(200);   // v0.9.1765: by identity, not by remembered position
  } catch(e) {
    console.error('Delete photo error:', e);
    if (typeof showToast === 'function') showToast('Could not delete photo \u2014 please try again', 4000, true);
  }
}

// v0.9.1863: is Sub Type being drawn by the user-field loop (Track Sub Types
// on)? The one question both the edit panel's manual-only Sub Type box and
// its user-field loop ask, so the field is never shown twice.
function _rrSubTypeIsUserField() {
  try {
    return (typeof rrEnabledUserFields === 'function') && rrEnabledUserFields().some(function (f) { return f.key === 'subType'; });
  } catch (e) { return false; }
}

// 2026-11-13 (boughtfrom): a saved seller (a Contact ID) as words for the
// Update Info line — THE label (contacts.js _ctLabel), or the "nobody" mark.
function _panelSellerWords(id) {
  const none = (typeof RR_BOUGHT_FROM !== 'undefined' && RR_BOUGHT_FROM.none) || '—';
  if (!id) return none;
  return (typeof window.rrBoughtFromWords === 'function') ? window.rrBoughtFromWords(id)
    : ((typeof window._ctLabel === 'function' && window._ctLabel(id)) || 'a saved contact');
}
function showItemPanel(idx, pdKey, mode) {
  // v0.9.1883 ([stated] Brad: "yes"): the panel edits a COPY of the record. It
  // used to edit the live record in place as you typed, so a change followed
  // by Cancel (or ✕, or the device Back key) stayed in memory and rode along
  // on the next save of that item — the shape v0.9.1882 fixed for the entry
  // pick alone. Save copies the edited values back INTO the live record (not a
  // new object: the owned-by-inventory maps and drawn rows hold the live one).
  const _live = state.personalData[pdKey] || {};
  const pd = Object.assign({}, _live);
  // v0.9.2039: the item AS THIS DEVICE OPENED IT — the baseline the save compares
  // with, so a column another device changed meanwhile is kept, never overwritten.
  const _base = Object.assign({}, _live);
  const item = (typeof rrCopyRowView === 'function' ? rrCopyRowView(state.masterData[idx], pd) : state.masterData[idx]) || {   // 2026-11-08 (notsure): the copy's own variation, never the drawn row's
    itemNum: pd.itemNum, variation: pd.variation || '',
    roadName: pd.roadName || '', itemType: pd.itemType || '',
    yearProd: pd.yearMade || '', gauge: pd.gauge || '', marketVal: '', // market value comes from master sheet only
    varDesc: '', description: '',
  };

  const existing = document.getElementById('item-panel-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'item-panel-overlay';
  // STALEPAGE: the box names the copy it is open on, so it can close when that
  // copy leaves the collection (rrCopyLeftCollection).
  overlay.setAttribute('data-rr-inv', String(_live.inventoryId || ''));
  overlay.setAttribute('data-rr-key', String(pdKey || ''));
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem';
  // v0.9.988 (Brad): a stray click on the dark backdrop used to close this
  // panel and silently discard unsaved edits. Backdrop clicks now do nothing;
  // closing takes a deliberate action (✕, Cancel, Save, or the Back button).
  overlay.addEventListener('click', function(e) {
    if (e.target !== overlay) return;
    if (typeof showToast === 'function') showToast('Use Save All Changes, Cancel, or ✕ to close', 2500);
  });

  const box = document.createElement('div');
  box.style.cssText = 'background:var(--surface);border:1px solid rgba(41,128,185,0.35);border-radius:16px;max-width:500px;width:100%;position:relative;max-height:92vh;max-height:92dvh;display:flex;flex-direction:column;overflow:hidden';

  // Header
  const header = document.createElement('div');
  header.style.cssText = 'padding:1.25rem 1.5rem;border-bottom:1px solid var(--border);flex-shrink:0';
  header.innerHTML = '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.5rem">'
    + '<div>'
    + '<div style="font-family:var(--font-head);font-size:1rem;color:var(--t-link)">' + (typeof rrNumLabel === 'function' ? rrNumLabel(item.itemNum, item) : 'No. ' + (item.itemNum)) + (item.variation ? ' <span style="color:var(--text-dim);font-size:0.75rem">Var. ' + item.variation + (typeof rrKwSuffix === 'function' ? rrKwSuffix(rrKwTag(item)) : '') + '</span>' : '') + '</div>'
    + '<div style="font-size:0.82rem;color:var(--text-mid);margin-top:2px">' + rrEsc((item.roadName ? item.roadName + (idx >= 0 ? rrOwnStar(_live, 'roadName') : '') : '') || item.itemType || '') + (item.yearProd ? ' · ' + item.yearProd : '') + '</div>'
    + ((typeof rrCatalogStatusChip === 'function') ? rrCatalogStatusChip(item, { block: true }) : '')   // v0.9.1873
    + '</div>'
    + '<button aria-label="Close" id="item-panel-close-btn" style="background:none;border:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer;flex-shrink:0">✕</button>'
    + '</div>';
  box.appendChild(header);
  // Wire close btn now that header is in memory
  const _hdrClose = header.querySelector('#item-panel-close-btn');
  if (_hdrClose) _hdrClose.onclick = function() { overlay.remove(); };   // v0.9.1883: every staged edit dies with the panel (pd is a copy)

  // Scrollable content — split into photos (permanent) + fields (re-rendered)
  const body = document.createElement('div');
  body.style.cssText = 'flex:1;overflow-y:auto;padding:0.75rem 1.5rem';
  const photoContainer = document.createElement('div');
  photoContainer.id = 'item-panel-photo-container';
  body.appendChild(photoContainer);
  const fieldsContainer = document.createElement('div');
  fieldsContainer.id = 'item-panel-fields-container';
  body.appendChild(fieldsContainer);

  // v0.9.1315 (Brad's mis-filed 3419: "we need to brainstorm how to change an
  // item's variation number after it has already been entered… No way to
  // change it"): the original variation, captured ONCE — Save compares
  // against this to know a change happened and re-derive the identity.
  const _origVariation = String(pd.variation || item.variation || '');

  // v0.9.1318 (Brad: "we need a way to look at the different variations on
  // cott"): the reference URL for ONE variation of this item — the selected
  // row's own refLink through the deep-link machinery (v0.9.1304), so the
  // link lands on THAT variation's spot on the page, not the page top.
  function _panelVarRefUrl(vSel) {
    var _vn = String(pd.itemNum || item.itemNum || '').trim().toUpperCase();
    var mRow = (state.masterData || []).find(function (mm) {
      return String(mm.itemNum || '').trim().toUpperCase() === _vn
        && String(mm.variation || '') === String(vSel || '')
        && (!item._era || !mm._era || mm._era === item._era);
    });
    var rl = (mRow && mRow.refLink) || '';
    if (!rl) return null;
    if (typeof window.cottAnchorUrl === 'function') {
      return window.cottAnchorUrl(rl, _vn, (typeof window.cottRowWords === 'function' && mRow) ? window.cottRowWords(mRow) : '', String(vSel == null ? '' : vSel));
    }
    return rl;
  }
  if (pd.variation === undefined || pd.variation === '') pd.variation = _origVariation;

  // v0.9.1882 (CATALOG_ROW_ID_PLAN Step 4 — [stated] Brad: "yes"): WHICH catalog
  // entry this item is, shown on every catalog item and CHANGEABLE in Edit.
  // Before this the only way to re-point an item linked to the wrong product
  // (two products share a number — Pre-War 800) was to delete it and add it
  // again. The list is rrCatalogCandidates (app-data.js): every row under the
  // item's number and base number, every maker. A pick is STAGED (pd._newEntry)
  // like every other edit; Save adopts the row — Row ID, Master Key, era,
  // variation, maker, type, road, both descriptions — the identity a fresh save
  // of that row would have written.
  function _panelCurrentRow() {
    if (pd._newEntry) return pd._newEntry;
    return (typeof findMaster === 'function') ? findMaster(pd.itemNum || item.itemNum, pd.variation || '', pd) : null;
  }
  // 2026-11-08 (notsure): the entry as THIS copy shows it — a copy saved "not sure" of its
  // variation is tied to the item, not to Var 1 (rrCopyRowView), so its label names no variation
  function _panelCurrentShown() {
    var r = _panelCurrentRow();
    return (r && !pd._newEntry && typeof rrCopyRowView === 'function') ? rrCopyRowView(r, pd) : r;
  }
  function _panelEntryLabel(r) {
    if (!r) return 'No catalog entry';
    var era = (typeof ERAS !== 'undefined' && r._era && ERAS[r._era]) ? ERAS[r._era].label : String(r._era || r._tab || '');
    return [era, r.variation ? 'Var ' + r.variation + (typeof rrKwSuffix === 'function' ? rrKwSuffix(rrKwTag(r)) : '') : '', [r.itemType, r.roadName].filter(Boolean).join(' · '), r.yearProd]
      .filter(Boolean).join(' · ');
  }
  // 2026-11-12 (itemnumfix, PLAN_2026-11-12_CHANGE_ITEM_NUMBER): a picked entry
  // under ANOTHER number moves the copy. What follows it is decided in ONE place
  // (app-data.js rrNumberMovePlan); the field says the change in words before Save.
  let _numDoorTyped = '';
  let _stagedTyped = '';   // the number typed for the STAGED pick ('' = picked from the copy's own list)
  // weavercr: a Weaver custom run's number is the one on its car (rrCustomRunNumber, app.js) — never "CUSTOM RUN"
  function _entryNum(r) { return String((r && ((typeof rrCustomRunNumber === 'function' && rrCustomRunNumber(r)) || r.itemNum)) || '').trim(); }
  function _otherNum(r) {
    var a = _entryNum(r).toUpperCase(), b = String(_base.itemNum || '').trim().replace(/^'/, '').toUpperCase();
    return !!a && a !== b;
  }
  function _panelMove() {
    return (pd._newEntry && typeof rrNumberMovePlan === 'function') ? rrNumberMovePlan(_base, pd._newEntry, null, _stagedTyped) : null;
  }
  // 2026-11-27 (scaleunlink): stage "keep it as my own item". The hand-entry fields
  // start from the entry the copy is tied to NOW — on screen, every value the
  // collector's to change before Save (never a quiet fill-in: a blank stays blank
  // when the entry has nothing). Picking a real entry again puts them back.
  let _ownSnap = null;
  const _OWN_KEYS = ['manufacturer', 'itemType', 'roadName', 'description', 'gauge'];   // review 2026-11-27 (2): + Road Name
  function _panelOwnRefresh() {
    fields.forEach(function (f) {
      if (_OWN_KEYS.indexOf(f.key) >= 0) f.val = pd[f.key] || '—';
      if (f.type === 'catalog') f.val = _panelEntryVal();
    });
  }
  function _panelStageOwn() {
    if (pd._toOwn) return;
    var was = (typeof findMaster === 'function') ? findMaster(pd.itemNum || item.itemNum, pd.variation || '', pd) : null;
    _ownSnap = {};
    _OWN_KEYS.forEach(function (k) { _ownSnap[k] = pd[k]; });
    delete pd._newEntry; _stagedTyped = '';
    pd._toOwn = true;
    var from = (was && typeof rrCopyFieldsFromEntry === 'function') ? rrCopyFieldsFromEntry(was, pd) : {};
    if (!String(pd.manufacturer || '').trim() && from.manufacturer) pd.manufacturer = from.manufacturer;
    if (!String(pd.itemType || '').trim() && from.itemType) pd.itemType = from.itemType;
    if (!String(pd.description || '').trim()) {
      var _d = [pd.masterDescription || from.masterDescription || '', pd.variationDescription || from.variationDescription || '']
        .map(function (x) { return String(x || '').trim(); }).filter(Boolean).join(' \u2014 ');
      if (_d) pd.description = _d;
    }
    if (!String(pd.gauge || '').trim() && was && typeof rrGaugeFromWords === 'function') {
      var _g = rrGaugeFromWords(was.gauge);
      if (_g) pd.gauge = _g;
    }
    _panelOwnRefresh();
  }
  function _panelUnstageOwn() {
    if (!pd._toOwn) return;
    delete pd._toOwn;
    if (_ownSnap) _OWN_KEYS.forEach(function (k) { if (_ownSnap[k] === undefined) delete pd[k]; else pd[k] = _ownSnap[k]; });
    _ownSnap = null;
    _panelOwnRefresh();
  }
  function _panelEntryVal() {
    if (pd._toOwn && _KO) return _KO.staged;   // scaleunlink
    var mv = _panelMove();
    var C = (typeof RR_CHANGE_NUMBER !== 'undefined') ? RR_CHANGE_NUMBER : null;
    if (!mv || !mv.change || !C) return _panelEntryLabel(_panelCurrentShown());
    var oldRow = (typeof findMaster === 'function') ? findMaster(_base.itemNum, _base.variation || '', _base) : null;
    var oldWords = oldRow ? [oldRow.roadName, oldRow.itemType].filter(Boolean).join(' ') : '';
    var e = pd._newEntry;
    var s = C.summary.replace('{from}', 'No. ' + mv.from + (oldWords ? ' (' + oldWords + ')' : ''))
                     .replace('{to}', 'No. ' + mv.to + ' (' + _panelEntryLabel(e) + ')') + '. ' + C.follow;
    if (mv.others > 0) s += ' ' + C.already.replace('{n}', String(mv.others)).replace('{num}', mv.to);
    if (mv.sharedGroup > 0) s += ' ' + C.sharedGroup.replace('{num}', mv.from);
    return s;
  }
  function _panelEntryRefUrl(r) {
    var rl = (r && r.refLink) || '';
    if (!rl) return null;
    if (typeof window.cottAnchorUrl === 'function') {
      return window.cottAnchorUrl(rl, String(r.itemNum || '').trim().toUpperCase(), (typeof window.cottRowWords === 'function') ? window.cottRowWords(r) : '', String(r.variation == null ? '' : r.variation));
    }
    return rl;
  }

  // 2026-11-03: decided once, as the item was opened (rrCopyIsUnlinked, app.js).
  const _panelUnlinked = (typeof rrCopyIsUnlinked === 'function') ? rrCopyIsUnlinked(_live) : (pd.era === 'Manual');
  // 2026-11-27 (scaleunlink, PLAN_2026-11-27_SCALE_AND_UNLINK — customer Paul Harris):
  // "None of these — keep it as my own item" in Change catalog entry is STAGED on
  // pd._toOwn. From then on the panel shows the hand-entry fields (maker, type,
  // description, scale), exactly as for an item that was never tied to the catalog;
  // Save turns the copy into a hand-entered item. Words: config.js RR_KEEP_OWN.
  const _KO = (typeof RR_KEEP_OWN !== 'undefined') ? RR_KEEP_OWN : null;
  const _ownNow = function () { return _panelUnlinked || !!pd._toOwn; };
  const _handNow = function () { return idx < 0 || pd.era === 'Manual' || !!pd._toOwn; };
  // 2026-12-28 (ownwords, customer Jeff Fiarman; PLAN_2026-12-28_EDIT_CATALOG_ITEMS): Road
  // Name and Description can be changed on a catalog item too. His words stay on his copy
  // and are marked (Changed Fields); the rule for what shows is app-data.js rrOwnMarks.
  // Not on a box / sheet piece, and not while another catalog entry is staged (its own
  // words come with it — save first, then change them).
  const _isPieceNow = function () { var _pr = (typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.pieceRe) || /-(BOX|MBOX|IS)$/i; return _pr.test(String(pd.itemNum || item.itemNum || '').trim()); };
  const _ownCatRow = function () { const r = _panelCurrentShown(); return r ? (r._ownOf || r) : null; };
  const _ownCan = function () { return !_panelUnlinked && pd.era !== 'Manual' && !pd._toOwn && !pd._newEntry && !_isPieceNow() && !!_ownCatRow(); };
  const _ownCatVal = function (key) {   // what shows when nothing is changed: the catalog's, else what this copy already held
    const r = _ownCatRow(), c = String((r && r[key]) || '').trim();
    return c || (rrOwnMarks(_base)[key] ? '' : String(_base[key] || '').trim());
  };
  const _ownPlain = function (key) { return rrOwnMarks(pd)[key] ? String(pd[key]).trim() : _ownCatVal(key); };
  const _panelInputVal = function (key) {   // what an edit box opens with
    const f = fields.find(function (x) { return x.key === key; });
    return (f && f.own && _ownCan()) ? _ownPlain(key) : (pd[key] || '');
  };
  const _panelCommit = function (key, typed) {   // THE way an edit box's words land on the working copy
    const f = fields.find(function (x) { return x.key === key; });
    if (!(f && f.own && _ownCan())) { pd[key] = typed; return; }
    const v = String(typed == null ? '' : typed).replace(/\s*\*+\s*$/, '').trim();   // the * is drawn, never saved
    const cat = _ownCatVal(key), marks = rrOwnMarks(pd);
    if (!v || v === cat) {
      delete marks[key];
      pd[key] = rrOwnMarks(_base)[key] ? (key === 'roadName' ? cat : '') : (_base[key] || '');
    } else { pd[key] = v; marks[key] = 1; }
    pd.changedFields = rrOwnMarksCell(marks);
  };
  const fields = [
    // v0.9.701 (Brad): a no-number item's TITLE is its identity — editable.
    ...((idx < 0 || pd.era === 'Manual') ? [{ label: 'Title / Name', key: 'itemNum', val: pd.itemNum || '—', type: 'textarea' }] : []),
    // v0.9.1315: the variation is CHANGEABLE on catalog items with 2+
    // variations — picked from the catalog's own list (value + description),
    // never typed. Staged like any other edit; Save re-points the catalog
    // match, refreshes both auto-descriptions and any For Sale listing.
    ...((idx >= 0 && pd.era !== 'Manual') ? (function () {
      var _vNum = String(pd.itemNum || item.itemNum || '').trim().toUpperCase();
      var _seenV = {};
      var _vOpts = [];
      (state.masterData || []).forEach(function (m) {
        if (String(m.itemNum || '').trim().toUpperCase() !== _vNum) return;
        if (item._era && m._era && m._era !== item._era) return;   // same era only
        var v = String(m.variation || '');
        if (!v || _seenV[v]) return;
        _seenV[v] = 1;
        // v0.9.1318b (Brad: "can not see the complete description"): carry the
        // FULL text too — the picker renders wrapping cards, not a <select>,
        // because native dropdown options clip and cannot wrap.
        _vOpts.push({ v: v, t: 'Var ' + v + (typeof rrKwSuffix === 'function' ? rrKwSuffix(rrKwTag(m)) : '') + ' — ' + String(m.varDesc || m.description || '').slice(0, 70), full: String(m.varDesc || m.description || '') });
      });
      if (_vOpts.length < 2) return [];   // one variation = nothing to change
      return [{ label: 'Variation', key: 'variation', val: 'Var ' + (pd.variation || '—'), type: 'select', options: _vOpts,
                when: function () { return !pd._toOwn; } }];   // scaleunlink: not a catalog variation once it is your own item
    })() : []),
    // v0.9.1882: the catalog entry — every catalog item, changeable in Edit (cards)
    ...((pd.era !== 'Manual' && (pd.itemNum || item.itemNum) && typeof rrCatalogCandidates === 'function')
      ? [{ label: 'Catalog entry', key: 'catalogEntry', val: _panelEntryVal(), type: 'catalog' }] : []),
    // 2026-11-03 (PLAN_2026-11-03_NO_QUIET_MAKER, change 3): an item NOT tied to
    // a catalog entry (hand-added, or a number the catalog lacks) has its maker
    // changed here — the makers the app knows are offered and any other can be
    // typed. A catalog item keeps its row's maker (change it by changing the
    // Catalog entry above).
    { label: 'Manufacturer', key: 'manufacturer', val: pd.manufacturer || '—', type: 'text', suggest: 'makers', when: _ownNow },
    // v0.9.987 (Brad): TYPE is editable on manual/off-catalog items — it
    // decides which Show chip the item appears under (Trains/Catalogs/
    // Paper Items). Catalog-matched items keep the catalog's type
    // (v0.9.798 rule), so no Type field for them.
    ...([{ label: 'Type', key: 'itemType', val: pd.itemType || '—', type: 'select', when: _handNow,
      options: function() {   // review 2026-11-27 (7): read when the box opens, so a staged type is on it
        var cur = String(pd.itemType || '');
        // 2026-12-04 (bulkedittypes, [stated] Brad 22:09 CT): the specific types under the Dashboard's
        // groups (config.js rrTypeChoiceGroups); the item's own word (a custom or older one) stays on it
        if (typeof rrTypeChoiceGroups === 'function') {
          var go = [], seen = {};
          rrTypeChoiceGroups(cur).forEach(function (g) { g.types.forEach(function (t) { seen[t] = 1; go.push({ v: t, t: t, g: g.group }); }); });
          if (!seen['Catalog']) go.push({ v: 'Catalog', t: 'Catalog', g: 'Other' });
          return go;
        }
        var o = (((window.MANUAL_ITEM_TYPES || {}).all) || []).slice();
        ['Paper', 'Catalog'].forEach(function(t) { if (o.indexOf(t) < 0) o.push(t); });
        if (cur && o.indexOf(cur) < 0) o.unshift(cur);   // keep a custom typed-in value selectable
        return o;
      } }]),
    // v0.9.989 (unified inventory Phase 1): optional detail under Type —
    // e.g. 'Drawing' under Paper, 'Advance' under Catalog.
    // (v0.9.1863 had the user-field loop draw it while Track Sub Types was on;
    // since pauldisplay this one box draws it in every case — see below.)
    // 2026-11-28 (pauldisplay, customer Paul Harris: "would it be desirable
    // and/or possible to place the fields one after the other"): Sub Type is
    // ONE box, always right under Type — on a catalog item (no Type box) right
    // after the Catalog entry line. It is shown for a hand-entered item, and for
    // any item the user-field list carries it for (Track Sub Types on, or a value
    // already saved on this item); the user-field loop below skips it, so it is
    // never drawn twice (before this, Track Sub Types moved it down after
    // Location, and a saved value on a hand item with the switch off drew it twice).
    ...(function () {
      var _stDef = ((window.RR_USER_FIELDS || []).filter(function (f) { return f && f.key === 'subType'; })[0]) || null;
      var _stUser = !!_stDef && (typeof rrUserFieldsForItem === 'function'
        ? rrUserFieldsForItem(pd).some(function (f) { return f.key === 'subType'; })
        : _rrSubTypeIsUserField());
      return [{ label: (_stDef && typeof rrFieldLabel === 'function') ? rrFieldLabel(_stDef) : 'Sub Type',
                key: 'subType', val: pd.subType || '—', type: 'text',
                hint: (_stDef && _stDef.hint) || '',   // 2026-12-04 (bulkedittypes): "Class or model — e.g. …" (config.js, one copy)
                suggest: 'subtypes',   // 2026-12-01 (subtypelist): the box always offers his own sub types — also on a hand-entered item with Track Sub Types off
                when: function () { return _stUser || _handNow(); } }];
    })(),
    // 2026-11-27 (scaleunlink): an item NOT tied to the catalog keeps its own Scale/Gauge —
    // asked on the Add screen, and until now never changeable afterwards (Paul Harris).
    // The SAME list the Add screen offers (config.js RR_MANUAL_GAUGES); an older value
    // that is not on it stays selectable. A catalog item's scale is its catalog entry's.
    ...(_KO ? [{ label: _KO.scaleLabel, key: 'gauge', val: pd.gauge || '—', type: 'select', when: _ownNow,
      options: function () {
        var o = [{ v: '', t: _KO.notSure }].concat(((typeof RR_MANUAL_GAUGES !== 'undefined') ? RR_MANUAL_GAUGES : []).map(function (g) { return { v: g, t: g }; }));
        var cur = String(pd.gauge || '');
        if (cur && !o.some(function (x) { return x.v === cur; })) o.splice(1, 0, { v: cur, t: cur });
        return o;
      } }] : []),
    // 2026-11-26 (menardscars): THIS copy's own number on the car — changeable on
    // every piece (a Menards car with the wrong number typed, an engine's cab number)
    ...((typeof _isBoxItemNum === 'function' && _isBoxItemNum(pd.itemNum || item.itemNum || '')) ? [] : [{ label: 'Road Number', key: 'roadNumber', val: pd.roadNumber || '—', type: 'text' }]),
    { label: 'Condition',     key: 'condition',     val: pd.condition || '—',     type: 'number', min:1, max:10 },
    { label: 'All Original',  key: 'allOriginal',   val: pd.allOriginal || '—',   type: 'select', options: ['Yes','No','Unknown'] },
    { label: 'Has Box',       key: 'hasBox',        val: pd.hasBox || '—',        type: 'select', options: ['Yes','No'] },
    { label: 'Box Condition', key: 'boxCond',       val: pd.boxCond || '—',       type: 'number', min:1, max:10 },
    { label: 'Price Paid ($)',key: 'priceItem',     val: pd.priceItem || '—',     type: 'number' },
    { label: 'Est. Worth (insurance)',key: 'userEstWorth',  val: pd.userEstWorth || '—',  type: 'number' },
    { label: 'Year Made',     key: 'yearMade',      val: pd.yearMade || '—',      type: 'number', min:1900, max:2100 },
    // v0.9.1372 — THE TWIN of the dashboard's "46240". This field printed the
    // raw sheet value too, so opening one of those items showed the serial
    // here as well. When a fix lands on one surface, look for the twin.
    { label: 'Date Purchased',key: 'datePurchased', val: (typeof _formatDate === 'function' ? _formatDate(pd.datePurchased || '') : (pd.datePurchased || '')) || '—', type: 'date' },
    // 2026-11-13 (boughtfrom): Bought From could be chosen only while ADDING a
    // catalog item — never afterwards, and never on a manual entry. The same
    // ONE box the Add steps draw (wizard.js rrBoughtFromChoices / rrBoughtFromWire;
    // words config.js RR_BOUGHT_FROM). The value is a Contact ID; `words` turns
    // it into the person for the line, `options` is read when the box opens (the
    // contact list may have arrived since), `wire` gives it "Add someone new…".
    ...((typeof window.rrBoughtFromChoices === 'function' && typeof RR_BOUGHT_FROM !== 'undefined') ? [{
      label: RR_BOUGHT_FROM.label, key: 'purchasedFrom', type: 'select',
      val: _panelSellerWords(pd.purchasedFrom),
      options: function () { return window.rrBoughtFromChoices(pd.purchasedFrom); },
      wire: function (sel) { window.rrBoughtFromWire(sel, pd.purchasedFrom); },
      words: _panelSellerWords, wide: true }] : []),
    // v0.9.696 (Brad): manual entries carry their own description — editable
    // here (catalog items keep the master description, not shown as a field).
    // review 2026-11-27 (2): the old entry's road name rides along when the copy goes
    // off the catalog — shown while that is staged, so the collector can check it.
    // 2026-11-29 (roadnames, customer Paul Harris: Road Name "should be accessible for
    // editing, which it presently does not seem to be"): shown on every item not tied
    // to the catalog (_handNow — the same test Description uses), not only while one is
    // being taken off it; suggests from THE road-name list (app.js rrRoadNameChoices).
    // 2026-12-28 (ownwords): and on a catalog item, where a change is his copy's own and marked with a *.
    // review 2026-11-29: never on a box / instruction sheet / carton row (RR_ADD_PIECE.pieceRe —
    // the piece test Add a Piece and Duplicate use; _isBoxItemNum misses -IS)
    { label: 'Road Name', key: 'roadName', val: pd.roadName || '—', type: 'text', suggest: 'roads', own: true, wide: true,   // wide: the whole name shows while it is typed on a phone
      when: function () { return (_handNow() && !_isPieceNow()) || _ownCan(); } },
    { label: 'Description', key: 'description', val: pd.description || '—', type: 'textarea', own: true, when: function () { return _handNow() || _ownCan(); } },
    { label: 'Notes',         key: 'notes',         val: pd.notes || '—',         type: 'textarea' },
    // v0.9.1531b: suggests the places saved in Preferences (still free text).
    { label: 'Location',      key: 'location',      val: pd.location || '—',      type: 'text', suggest: 'locations' },
    // 2026-11-29 (updateinfofields, Tony: "some data fields do not appear in the popup
    // window … 'instruction sheet' and 'error item'"). Brad's parity rule: what the item
    // page shows can be changed here. Error Item is the copy's own two columns (the
    // save below already writes both); its description shows only while it is Yes,
    // as in the Add steps. Turning it to No keeps the words on the row (nothing typed is lost).
    // The Instruction Sheet line says Yes / No (rrCopyHasIS). 2026-12-01 (isyesno): with no sheet
    // record it is the copy's own Has Instruction Sheet column, a plain Yes / No; the Add a Piece
    // sheet step stays beside it for the sheet's details.
    ...((function () {
      var _EI = (typeof RR_ERROR_ITEM !== 'undefined') ? RR_ERROR_ITEM : { label: 'Error Item', desc: 'Error Description', yes: 'Yes', no: 'No' };
      var _P = (typeof RR_ADD_PIECE !== 'undefined') ? RR_ADD_PIECE : null;
      var _pieceIS = (_P && _P.pieceRe) || /-(BOX|MBOX|IS)$/i;
      var out = [];
      if (_P && _P.panel) out.push({ label: _P.panel.label, key: null, type: 'sheet',
        when: function () { return !!_live.owned && !_pieceIS.test(String(_base.itemNum || '').trim()); } });
      out.push({ label: _EI.label, key: 'isError', val: pd.isError === 'Yes' ? _EI.yes : _EI.no, type: 'select',
        options: [{ v: 'No', t: _EI.no }, { v: 'Yes', t: _EI.yes }],
        words: function (v) { return v === 'Yes' ? _EI.yes : _EI.no; } });
      out.push({ label: _EI.desc, key: 'errorDesc', val: pd.errorDesc || '—', type: 'textarea',
        when: function () { return pd.isError === 'Yes'; } });
      return out;
    })()),
    // v0.9.1514 (Phase 2, Brad's parity rule): the SAME fields the detail
    // page shows are editable here — driven by the same config, so the two
    // can never drift apart.
    // v0.9.1988: the same list the detail page shows (rrUserFieldsForItem) —
    // a value on this item can always be changed or cleared here.
    // v0.9.2027: a field whose value is worked out (show) is edited here only
    // while it still holds text typed before (so that text can be changed or
    // cleared) — a master carton is added as a piece of the group.
    ...((typeof rrUserFieldsForItem === 'function' ? rrUserFieldsForItem(pd) : (typeof rrEnabledUserFields === 'function' ? rrEnabledUserFields() : [])).filter(function (f) {
      if (f.key === 'subType') return false;   // 2026-11-28 pauldisplay: drawn once, under Type (above)
      return !f.show || String(pd[f.key] || '').trim() !== '';
    }).map(function (f) {
      return { label: (typeof rrFieldLabel === 'function' ? rrFieldLabel(f) : f.label),
               key: f.key, val: pd[f.key] || '—', type: 'text',
               // v0.9.1531b: Location Detail offers what is inside THIS item's
               // location — the same list the wizard shows, from one config.
               // v0.9.1863: a field with a saved list (Sub Type) offers that list.
               suggest: (f.scopedTo === 'location') ? 'locationDetails' : (f.choices === 'subtypes' ? 'subtypes' : (f.custom ? 'own' : '')) };   // 2026-12-04 (bulkedittypes): his own column offers its own values
    })),
    // v0.9.1425 (Brad): "it doesn't give me a way to say what era its in".
    // Normally the year decides and this stays blank — set it only when the
    // year can't settle it (undated ephemera) or is a guess. Shown for every
    // item so the answer is always reachable, but deliberately last: filling
    // in Year Made is the better fix and this is the escape hatch.
    { label: 'Era (overrides year)', key: 'eraPeriod',
      val: ({ prewar: 'Pre-war (before 1944)', postwar: 'Postwar (1945–1969)', modern: 'Modern (1970–today)' })[String(pd.eraPeriod || '').toLowerCase()] || '—',
      type: 'select',
      // {v,t} pairs — the shape this panel's select renderer expects (v0.9.1315).
      options: [{ v: '', t: 'From year (default)' }, { v: 'prewar', t: 'Pre-war (before 1944)' },
                { v: 'postwar', t: 'Postwar (1945–1969)' }, { v: 'modern', t: 'Modern (1970–today)' }] },
    ...(((typeof _itemExternalLinkURL === 'function') ? _itemExternalLinkURL(item) : item.refLink)
      ? [{ label: 'Reference', key: null, val: ((typeof _itemExternalLinkURL === 'function') ? _itemExternalLinkURL(item) : item.refLink), type: 'readonly' }] : []),
    // (2026-11-29 updateinfofields: the read-only "Error" line is gone — Error Item and
    // Error Description are editable above and show the same words. Its other trigger,
    // item.errorDesc, was never set: catalog rows carry no error-text field.)
  ];

  // ── Photos section ──
  const photoSection = document.createElement('div');
  photoSection.id = 'item-panel-photos';
  photoSection.style.cssText = 'padding:0.75rem 0;border-bottom:1px solid var(--border);margin-bottom:0.25rem';

  // Header row with label + "Add Photos" button
  const photoHdr = document.createElement('div');
  photoHdr.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:0.5rem';
  photoHdr.innerHTML = '<span style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.08em">Photos</span>';
  const addPhotoBtn = document.createElement('button');
  addPhotoBtn.style.cssText = 'font-size:0.72rem;padding:0.2rem 0.55rem;border-radius:5px;border:1px solid #2980b9;color:var(--t-link);background:rgba(224,64,40,0.08);cursor:pointer;display:flex;align-items:center;gap:0.25rem';
  addPhotoBtn.innerHTML = '📷 Add Photos';
  addPhotoBtn.onclick = function() {
    // Close this panel and open photo wizard for this item
    document.getElementById('item-panel-overlay').remove();
    openPhotoWizard(item.itemNum, _live.variation || item.variation || '', pdKey);   // v0.9.1883: the SAVED variation, not a staged edit
  };
  photoHdr.appendChild(addPhotoBtn);
  photoSection.appendChild(photoHdr);

  // Thumbnail row
  const thumbRow = document.createElement('div');
  thumbRow.id = 'item-panel-thumb-row';
  thumbRow.style.cssText = 'display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center';
  thumbRow.innerHTML = '<span style="font-size:0.75rem;color:var(--text-dim)">Loading…</span>';
  photoSection.appendChild(thumbRow);

  // Folder link
  const folderLinkEl = document.createElement('div');
  folderLinkEl.id = 'item-panel-folder-link';
  folderLinkEl.style.cssText = 'margin-top:0.4rem;min-height:1.2rem';
  photoSection.appendChild(folderLinkEl);

  photoContainer.appendChild(photoSection);

  // Async load photos — use direct references (element not in DOM yet when IIFE fires)
  const _thumbRowRef = thumbRow;
  const _folderLinkRef = folderLinkEl;
  (async function() {
    const tr2 = _thumbRowRef;
    const fl2 = _folderLinkRef;
    try {
      // Wait for accessToken to be available (max 5s)
      let waited = 0;
      while (!accessToken && waited < 5000) {
        await new Promise(r => setTimeout(r, 200));
        waited += 200;
      }
      if (!accessToken) {
        if (tr2) tr2.innerHTML = '<span style="font-size:0.75rem;color:var(--text-dim)">Not signed in to Drive</span>';
        return;
      }

      let folderLink = pd.photoItem || '';
      if (!folderLink) {
        try { await driveEnsureSetup(); } catch(e) {}
        try {
          const folderId = await driveEnsureItemFolder(item.itemNum);
          folderLink = driveFolderLink(folderId);
        } catch(e) {}
      }

      // Show folder link
      if (fl2 && folderLink) {
        const a = document.createElement('a');
        a.href = folderLink; a.target = '_blank';
        a.style.cssText = 'font-size:0.72rem;color:var(--t-link)';
        a.textContent = '📁 Open Drive Folder ↗';
        fl2.innerHTML = '';
        fl2.appendChild(a);
      }

      if (!tr2) return;

      // v0.9.1280: the gallery is a shared, reloadable function now — a drag
      // (reorder or view assignment) renames in Drive and redraws from Drive,
      // so the screen always shows what the renames actually produced.
      await window._rrDetailGallery(tr2, folderLink);

    } catch(e) {
      console.error('Photo load error:', e);
      if (tr2) tr2.innerHTML = '<span style="font-size:0.75rem;color:var(--text-dim)">Could not load photos</span>';
    }
  })();

  // Track which field is being edited
  let editingKey = null;

  // 2026-11-29 (updateinfofields): the box as it stood when it finished opening (opening
  // itself fills a blank variation) — what "changed in this box" is measured against —
  // and the Save button, so "Add instruction sheet" can save first through the ONE save.
  const _openSnap = Object.assign({}, pd);
  let _panelSaveBtn = null;
  let _panelSaveLanded = false;   // set by the save itself, just before it closes the box (review 2026-11-29 finding 2)
  function _panelHasChanges() {
    if (pd._newEntry || pd._toOwn) return true;
    if (editingKey) {
      const _oi = document.getElementById('panel-inp-' + editingKey);
      if (_oi && String(_oi.value) !== String(_panelInputVal(editingKey))) return true;
    }
    const _keys = {};
    Object.keys(pd).concat(Object.keys(_openSnap)).forEach(function (k) { _keys[k] = 1; });
    return Object.keys(_keys).some(function (k) {
      if (k.charAt(0) === '_') return false;
      const a = pd[k], b = _openSnap[k];
      if ((a && typeof a === 'object') || (b && typeof b === 'object')) return false;
      return String(a == null ? '' : a) !== String(b == null ? '' : b);
    });
  }
  // Nothing changed → the box closes and the sheet step opens. Something changed →
  // ask first; "Save and continue" runs Save All Changes and opens the step only once
  // the save has LANDED (_panelSaveLanded, set by the save itself — closing the box
  // with ✕ / Cancel / Back during "Saving…" is not a landed save). A refused save
  // leaves the box open with the typed work in it. Cancel = stay. The button is
  // locked while it works. The step is aimed by the copy's inventory ID — the button
  // is never drawn for a copy without one (it would fall back to another copy).
  async function _panelAddSheet(btn) {
    if (!btn || btn.disabled) return;
    const _inv = String(_live.inventoryId || '').trim();
    if (!_inv) return;
    btn.disabled = true;
    const _SW = RR_ADD_PIECE.panel;
    let _boxGone = false;
    try {
      if (_panelHasChanges()) {
        const _ok = await appConfirm(_SW.ask, { title: _SW.askTitle, ok: _SW.askOk, cancel: _SW.askCancel });   // THE question box (wizard-utils.js), on every start
        if (!_ok || !_panelSaveBtn || _panelSaveBtn.disabled || typeof _panelSaveBtn.onclick !== 'function') { btn.disabled = false; return; }   // a save already running is never started twice
        _panelSaveLanded = false;
        await _panelSaveBtn.onclick();
        if (!_panelSaveLanded) { btn.disabled = false; return; }
      } else {
        overlay.remove();
      }
      _boxGone = true;
      if (typeof rrAddPieceStart === 'function') await rrAddPieceStart(_inv, 'is');
    } catch (eAS) {
      console.warn('[update info] add sheet:', eAS && eAS.message);
      btn.disabled = false;
      // review 2026-11-29 (13): the box is already closed — say so rather than vanish
      if (_boxGone && typeof showToast === 'function') showToast(_SW.failed, 5000, true);
    }
  }

  // 2026-11-13 (boughtfrom): the seller's name needs the contact list. Not read
  // yet this session → read it, then the line says who (not "a saved contact").
  if (pd.purchasedFrom && !(state.contactsData || []).length && typeof window._ctLoadContacts === 'function') {
    Promise.resolve(window._ctLoadContacts()).then(function () {
      const f = fields.find(function (x) { return x.key === 'purchasedFrom'; });
      if (!f || !document.body.contains(fieldsContainer)) return;
      f.val = _panelSellerWords(pd.purchasedFrom);
      if (editingKey === null) renderFields(null);
    }).catch(function () {});
  }

  function renderFields(activeKey) {
    fieldsContainer.innerHTML = '';
    fields.forEach(function(f) {
      if (typeof f.when === 'function' && !f.when()) return;   // 2026-11-27 (scaleunlink): shown only while it applies
      if (f.own) f.val = (_ownCan() ? _ownPlain(f.key) + rrOwnStar(pd, f.key) : (pd[f.key] || '')) || '—';   // ownwords
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:0.75rem;padding:0.65rem 0;border-bottom:1px solid var(--border);min-height:44px';

      const lbl = document.createElement('div');
      lbl.style.cssText = 'font-size:0.75rem;color:var(--text-dim);width:120px;flex-shrink:0';
      lbl.textContent = f.label;

      const valWrap = document.createElement('div');
      valWrap.style.cssText = 'flex:1';

      // Bugfix 2026-04-14: skip edit branch for null-keyed fields (COTT Reference, Error)
      // and for readonly/link types — otherwise activeKey===null matches f.key===null on
      // initial render and renders an editable input for read-only fields.
      // v0.9.1319 (Brad: "can not see the complete description"): the
      // variation picker is CARDS, not a <select> — native dropdown options
      // clip and cannot wrap, so long variation descriptions were unreadable
      // right at the moment of choosing. Each card carries the FULL wrapped
      // text and its own see-on-COTT link (the v0.9.1318 re-aim, one per
      // card now); tapping a card stages the pick like the ✓ did.
      // v0.9.1882: the catalog-entry picker — cards, one per candidate row, every
      // maker; the current entry marked; a pick is staged on pd._newEntry.
      if (f.type === 'catalog' && mode === 'edit' && activeKey === f.key) {
        row.style.flexDirection = 'column';
        row.style.alignItems = 'stretch';
        lbl.style.width = 'auto';
        const cur = _panelCurrentRow();
        const curId = cur && cur.rowId ? String(cur.rowId).trim() : '';
        const cands = rrCatalogCandidates(pd.itemNum || item.itemNum);
        // weavercr (review finding 4): the copy's CURRENT entry is always one of its
        // choices — a Weaver 1914 custom run is not under Lionel's 1914, which fills the list
        // (the SAVED entry — not a pick staged in this panel; second review, finding 4)
        const _savedRow = (typeof findMaster === 'function') ? findMaster(pd.itemNum || item.itemNum, pd.variation || '', pd) : null;
        const _savedId = _savedRow && _savedRow.rowId ? String(_savedRow.rowId).trim() : '';
        if (_savedRow && cands.indexOf(_savedRow) < 0 && !(_savedId && cands.some(function (r) { return r && String(r.rowId || '').trim() === _savedId; }))) cands.unshift(_savedRow);
        const cList = document.createElement('div');
        cList.style.cssText = 'display:flex;flex-direction:column;gap:0.45rem;width:100%;max-height:45vh;max-height:45dvh;overflow-y:auto;padding-right:0.2rem';
        if (!cands.length) {
          const none = document.createElement('div');
          none.style.cssText = 'font-size:0.8rem;color:var(--text-dim);padding:0.4rem 0';
          none.textContent = 'No catalog entry carries this number.';
          cList.appendChild(none);
        }
        // 2026-11-12 (itemnumfix): ONE card builder for both lists — the entries
        // under this copy's number and the ones under a number the collector types.
        const _entryCard = function (r, fromDoor) {
          // 2026-11-08 (notsure): a copy with no variation is not "current" on a variation's card
          const isSaved = cur && (r === cur || (curId && String(r.rowId || '').trim() === curId)) && (typeof rrCopyRowView !== 'function' || !!pd._newEntry || (function (_v) { _v = (_v && _v._ownOf) || _v; return _v === r || !!(_v && _v._kwOver === r); })(rrCopyRowView(r, pd)));   // kwbook: the book's words laid over the copy's OWN row still count as that row
          const isCur = isSaved && !pd._toOwn;   // scaleunlink: not marked "current" while "keep it as my own" is staged
          const card = document.createElement('div');
          card.setAttribute('data-rr-entry', String(r.rowId || ''));
          card.style.cssText = 'border:1.5px solid ' + (isCur ? 'var(--accent)' : 'var(--border)') + ';border-radius:9px;padding:0.55rem 0.7rem;cursor:pointer;background:var(--surface2)';
          const era = (typeof ERAS !== 'undefined' && r._era && ERAS[r._era]) ? ERAS[r._era].label : String(r._era || r._tab || '');
          card.innerHTML =
            '<div style="font-size:0.8rem;font-weight:700;color:' + (isCur ? 'var(--t-accent)' : 'var(--text)') + ';margin-bottom:0.2rem">' + (_otherNum(r) ? 'No. ' + rrEsc(_entryNum(r)) + ' · ' : '') + rrEsc(era) + (r.variation ? ' · Var ' + rrEsc(String(r.variation)) : '') + (isCur ? ' — current' : '') + '</div>' +
            '<div style="font-size:0.78rem;color:var(--text-mid);line-height:1.5;white-space:normal">' + rrEsc([r.itemType, r.roadName, r.yearProd].filter(Boolean).join(' · ')) + '</div>' +
            '<div style="font-size:0.78rem;color:var(--text-mid);line-height:1.5;white-space:normal">' + rrEsc(String(r.description || '')) + (r.varDesc ? ' — ' + rrEsc(String(r.varDesc)) : '') + '</div>';
          const u = _panelEntryRefUrl(r);
          if (u) {
            card.innerHTML += '<a href="' + u + '" target="_blank" rel="noopener" onclick="event.stopPropagation()" onmousedown="event.preventDefault()" style="display:inline-flex;margin-top:0.35rem;font-size:0.75rem;color:var(--accent2);text-decoration:none">' +
              (/cornucopiaoftoytrains/i.test(u) ? 'See this entry on COTT ↗' : 'See this entry ↗') + '</a>';
          }
          card.onclick = function () {
            _panelUnstageOwn();   // scaleunlink: a real entry picked — not "my own item" any more
            if (isSaved) { delete pd._newEntry; _stagedTyped = ''; } else { pd._newEntry = r; _stagedTyped = fromDoor ? _numDoorTyped : ''; }   // review 2026-11-27 (1): the SAVED entry = back to it, nothing staged
            f.val = _panelEntryVal();
            editingKey = null;
            renderFields(null);
          };
          return card;
        };
        cands.forEach(function (r) { cList.appendChild(_entryCard(r)); });
        // 2026-11-27 (scaleunlink): the way OFF the catalog — "None of these — keep it as
        // my own item" (Paul Harris: a catalog entry attached by mistake had no way off).
        const _pieceKO = (typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.pieceRe) || /-(BOX|MBOX|IS)$/i;
        if (_KO && !_pieceKO.test(String(_base.itemNum || '').trim())) {   // review 2026-11-27 (3): a piece follows its item
          const ownCur = !!pd._toOwn;
          const own = document.createElement('div');
          own.setAttribute('data-rr-keepown', '1');
          own.style.cssText = 'border:1.5px dashed ' + (ownCur ? 'var(--accent)' : 'var(--border)') + ';border-radius:9px;padding:0.55rem 0.7rem;cursor:pointer;background:var(--surface2)';
          own.innerHTML = '<div style="font-size:0.8rem;font-weight:700;color:' + (ownCur ? 'var(--t-accent)' : 'var(--text)') + ';margin-bottom:0.2rem">' + rrEsc(_KO.choice) + '</div>'
            + '<div style="font-size:0.78rem;color:var(--text-mid);line-height:1.5;white-space:normal">' + rrEsc(_KO.choiceHelp) + '</div>';
          own.onclick = function () { _panelStageOwn(); editingKey = null; renderFields(null); };
          cList.appendChild(own);
        }
        // 2026-11-12 (itemnumfix, PLAN_2026-11-12_CHANGE_ITEM_NUMBER): the second
        // door — the collector types the RIGHT number and picks its entry. Only
        // real catalog rows (rrCatalogCandidates, the one place). A piece (box,
        // sheet, carton) has no door: it follows its item.
        const _NC = (typeof RR_CHANGE_NUMBER !== 'undefined') ? RR_CHANGE_NUMBER : null;
        const _pieceRe = (typeof RR_ADD_PIECE !== 'undefined' && RR_ADD_PIECE.pieceRe) || /-(BOX|MBOX|IS)$/i;
        if (_NC && !_pieceRe.test(String(_base.itemNum || '').trim())) {
          const door = document.createElement('div');
          door.setAttribute('data-rr-numdoor', '1');
          door.style.cssText = 'margin-top:0.6rem;padding-top:0.6rem;border-top:1px dashed var(--border);display:flex;flex-direction:column;gap:0.45rem';
          const ask = document.createElement('div');
          ask.style.cssText = 'font-size:0.8rem;font-weight:700;color:var(--text)';
          ask.textContent = _NC.ask;
          const line = document.createElement('div');
          line.style.cssText = 'display:flex;gap:0.45rem';
          const inp = document.createElement('input');
          inp.type = 'text'; inp.id = 'panel-numdoor-inp'; inp.autocomplete = 'off';
          inp.setAttribute('autocapitalize', 'characters'); inp.setAttribute('aria-label', _NC.ask);
          inp.placeholder = _NC.placeholder; inp.value = _numDoorTyped;
          inp.style.cssText = 'flex:1;min-width:0;padding:0.45rem 0.6rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-size:16px;font-family:var(--font-body)';
          const go = document.createElement('button');
          go.type = 'button'; go.id = 'panel-numdoor-find'; go.textContent = _NC.find;
          go.style.cssText = 'padding:0.45rem 0.9rem;border-radius:8px;border:1.5px solid #2980b9;background:rgba(41,128,185,0.1);color:var(--t-link);font-weight:600;cursor:pointer;font-family:var(--font-body)';
          const found = document.createElement('div');
          found.id = 'panel-numdoor-found';
          found.style.cssText = 'display:flex;flex-direction:column;gap:0.45rem';
          const run = function () {
            _numDoorTyped = String(inp.value || '').trim();
            found.innerHTML = '';
            if (!_numDoorTyped) return;
            const list = (typeof rrCatalogCandidates === 'function') ? rrCatalogCandidates(_numDoorTyped) : [];
            const note = document.createElement('div');
            note.style.cssText = 'font-size:0.8rem;color:var(--text-dim)';
            note.textContent = list.length ? _NC.pick : _NC.none.replace('{num}', _numDoorTyped);
            found.appendChild(note);
            list.forEach(function (r) { found.appendChild(_entryCard(r, true)); });
          };
          go.onclick = run;
          inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); run(); } });
          line.appendChild(inp); line.appendChild(go);
          door.appendChild(ask); door.appendChild(line); door.appendChild(found);
          cList.appendChild(door);
          if (_numDoorTyped) run();
        }
        const closeRow = document.createElement('button');
        closeRow.textContent = '✕ Keep current entry';
        closeRow.style.cssText = 'margin-top:0.45rem;padding:0.45rem;border-radius:8px;border:1px solid var(--border);background:none;color:var(--text-dim);cursor:pointer;font-size:0.8rem;font-family:var(--font-body)';
        closeRow.onclick = function () { editingKey = null; renderFields(null); };
        valWrap.appendChild(cList);
        valWrap.appendChild(closeRow);
        row.appendChild(lbl);
        row.appendChild(valWrap);
        fieldsContainer.appendChild(row);
        return;
      }

      if (mode === 'edit' && f.key === 'variation' && activeKey === f.key) {
        row.style.flexDirection = 'column';
        row.style.alignItems = 'stretch';
        lbl.style.width = 'auto';
        const vList = document.createElement('div');
        vList.style.cssText = 'display:flex;flex-direction:column;gap:0.45rem;width:100%;max-height:45vh;max-height:45dvh;overflow-y:auto;padding-right:0.2rem';
        f.options.forEach(function (o) {
          const cur = String(o.v) === String(pd.variation || '');
          const card = document.createElement('div');
          card.style.cssText = 'border:1.5px solid ' + (cur ? 'var(--accent)' : 'var(--border)') + ';border-radius:9px;padding:0.55rem 0.7rem;cursor:pointer;background:var(--surface2)';
          card.innerHTML =
            '<div style="font-size:0.8rem;font-weight:700;color:' + (cur ? 'var(--t-accent)' : 'var(--text)') + ';margin-bottom:0.25rem">Var ' + rrEsc(String(o.v)) + (cur ? ' — current' : '') + '</div>' +
            '<div style="font-size:0.78rem;color:var(--text-mid);line-height:1.5;white-space:normal">' + rrEsc(o.full || o.t) + '</div>';
          const u = _panelVarRefUrl(o.v);
          if (u) {
            card.innerHTML += '<a href="' + u + '" target="_blank" rel="noopener" onclick="event.stopPropagation()" onmousedown="event.preventDefault()" style="display:inline-flex;margin-top:0.35rem;font-size:0.75rem;color:var(--accent2);text-decoration:none">' +
              (/cornucopiaoftoytrains/i.test(u) ? 'See this variation on COTT ↗' : 'See this variation ↗') + '</a>';
          }
          card.onclick = function () {
            pd.variation = String(o.v);
            f.val = 'Var ' + o.v;
            editingKey = null;
            renderFields(null);
          };
          vList.appendChild(card);
        });
        const closeRow = document.createElement('button');
        closeRow.textContent = '✕ Keep current variation';
        closeRow.style.cssText = 'margin-top:0.45rem;padding:0.45rem;border-radius:8px;border:1px solid var(--border);background:none;color:var(--text-dim);cursor:pointer;font-size:0.8rem;font-family:var(--font-body)';
        closeRow.onclick = function () { editingKey = null; renderFields(null); };
        valWrap.appendChild(vList);
        valWrap.appendChild(closeRow);
        row.appendChild(lbl);
        row.appendChild(valWrap);
        fieldsContainer.appendChild(row);
        return;
      }

      if (mode === 'edit' && f.key != null && f.type !== 'readonly' && f.type !== 'link' && activeKey === f.key) {
        // Show input
        let inp;
        if (f.type === 'select') {
          inp = document.createElement('select');
          inp.style.cssText = 'width:100%;background:var(--bg);border:1px solid #2980b9;border-radius:6px;padding:0.4rem 0.6rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem';
          const _optGroups = {};   // 2026-12-04 (bulkedittypes): an option with a group (g) sits under that heading
          (typeof f.options === 'function' ? f.options() : f.options).forEach(function(o) {   // 2026-11-13: a list read when the box opens (Bought From)
            const opt = document.createElement('option');
            // v0.9.1315: options may be {v, t} pairs — the variation picker
            // stores the bare number but shows the description beside it.
            const _ov = (o && typeof o === 'object') ? o.v : o;
            opt.value = _ov; opt.textContent = (o && typeof o === 'object') ? o.t : o;
            if (String(_ov) === String(pd[f.key] || '')) opt.selected = true;
            const _og = (o && typeof o === 'object' && o.g) ? String(o.g) : '';
            if (_og) {
              if (!_optGroups[_og]) { _optGroups[_og] = document.createElement('optgroup'); _optGroups[_og].label = _og; inp.appendChild(_optGroups[_og]); }
              _optGroups[_og].appendChild(opt);
            } else inp.appendChild(opt);
          });
        } else if (f.type === 'textarea') {
          // v0.9.696 (Brad): long text needs a BIG box — full width, tall,
          // grows with the phone screen (45% of viewport height).
          inp = document.createElement('textarea');
          inp.value = _panelInputVal(f.key);
          inp.rows = 6;
          inp.style.cssText = 'width:100%;background:var(--bg);border:1px solid #2980b9;border-radius:6px;padding:0.6rem 0.7rem;color:var(--text);font-family:var(--font-body);font-size:0.95rem;box-sizing:border-box;resize:vertical;min-height:min(45vh, 320px);line-height:1.45';
        } else {
          inp = document.createElement('input');
          inp.type = f.type === 'text' ? 'text' : f.type;
          inp.value = _panelInputVal(f.key);
          if (f.min !== undefined) inp.min = f.min;
          if (f.max !== undefined) inp.max = f.max;
          if (f.hint) inp.placeholder = f.hint;   // 2026-12-04 (bulkedittypes): a field's hint, as on the Add steps
          inp.style.cssText = 'width:100%;background:var(--bg);border:1px solid #2980b9;border-radius:6px;padding:0.4rem 0.6rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem;box-sizing:border-box';
          // v0.9.1531b (Brad): the edit panel gets the same suggestions the
          // wizard does — his rule that a field behaves the same everywhere.
          try {
            var _sVals = null;
            if (f.suggest === 'locations' && typeof rrSavedLocations === 'function') {
              _sVals = rrSavedLocations().map(function (l) { return l.name; });
            } else if (f.suggest === 'locationDetails' && typeof rrLocationDetails === 'function') {
              _sVals = rrLocationDetails(pd.location || '');
            } else if (f.suggest === 'subtypes' && typeof rrSubTypeChoices === 'function') {
              _sVals = rrSubTypeChoices([pd.subType]);   // 2026-12-01 (subtypelist): THE list — his saved ones + every sub type in his collection, as spelled (the Add steps' box asks the same)
            } else if (f.suggest === 'makers' && typeof rrKnownMakers === 'function') {
              _sVals = rrKnownMakers([pd.manufacturer]);   // 2026-11-03: the makers the app knows, plus this item's own
            } else if (f.suggest === 'own' && typeof rrColumnChoices === 'function') {
              _sVals = rrColumnChoices(f.key, [pd[f.key]]);   // 2026-12-04 (bulkedittypes): the values he has used in THIS column of his (config.js — the Add steps ask the same)
            } else if (f.suggest === 'roads' && typeof rrRoadNameChoices === 'function') {
              _sVals = rrRoadNameChoices(pd.manufacturer || '', [pd.roadName]);   // 2026-11-29 (roadnames): the same list the Add steps' box offers
            }
            if (_sVals && _sVals.length) {
              var _dlId = 'panel-dl-' + f.key;
              var _old = document.getElementById(_dlId);
              if (_old) _old.remove();
              var _dl = document.createElement('datalist');
              _dl.id = _dlId;
              _sVals.forEach(function (v) {
                var o = document.createElement('option'); o.value = v; _dl.appendChild(o);
              });
              document.body.appendChild(_dl);
              inp.setAttribute('list', _dlId);
            }
          } catch (eDL) {}
        }
        inp.id = 'panel-inp-' + f.key;
        if (typeof f.wire === 'function') f.wire(inp);   // 2026-11-13 (boughtfrom): "Add someone new…" + a late contact list
        setTimeout(function() { if (inp) inp.focus(); }, 30);

        const doneBtn = document.createElement('button');
        doneBtn.setAttribute('aria-label', 'Done');   // v0.9.2063: a symbol-only button says what it does (a11y.js)
        doneBtn.textContent = '✓';
        doneBtn.style.cssText = 'margin-left:0.4rem;padding:0.3rem 0.6rem;border-radius:6px;border:1px solid #2980b9;background:#2980b9;color:#fff;cursor:pointer;font-size:0.85rem;flex-shrink:0';
        doneBtn.onclick = function() {
          // review 2026-11-13: "Add someone new…" is a door, never a seller — it is put
          // back by the box itself (rrBoughtFromWire); this is the second lock.
          if (typeof PV_SELLER_NEW !== 'undefined' && inp.value === PV_SELLER_NEW) { editingKey = null; renderFields(null); return; }
          _panelCommit(f.key, inp.value);
          f.val = (typeof f.words === 'function') ? f.words(inp.value)   // 2026-11-13 (boughtfrom): a Contact ID reads as the person
            : ((f.key === 'variation' ? 'Var ' + inp.value : inp.value) || '—');   // v0.9.1315
          editingKey = null;
          renderFields(null);
        };

        const cancelInp = document.createElement('button');
        cancelInp.setAttribute('aria-label', 'Cancel');   // v0.9.2063: a symbol-only button says what it does (a11y.js)
        cancelInp.textContent = '✕';
        cancelInp.style.cssText = 'margin-left:0.25rem;padding:0.3rem 0.5rem;border-radius:6px;border:1px solid var(--border);background:none;color:var(--text-dim);cursor:pointer;font-size:0.85rem;flex-shrink:0';
        cancelInp.onclick = function() { editingKey = null; renderFields(null); };

        const inpRow = document.createElement('div');
        if (f.type === 'textarea' || f.wide) {   // 2026-11-13 (boughtfrom): a list of names needs the full width too
          // Stack: big box on top, buttons below (v0.9.696)
          row.style.flexDirection = 'column';
          row.style.alignItems = 'stretch';
          lbl.style.width = 'auto';
          inpRow.style.cssText = 'display:flex;flex-direction:column;gap:0.4rem;width:100%';
          var btnRow = document.createElement('div');
          btnRow.style.cssText = 'display:flex;justify-content:flex-end;gap:0.4rem';
          inpRow.appendChild(inp);
          btnRow.appendChild(doneBtn);
          btnRow.appendChild(cancelInp);
          inpRow.appendChild(btnRow);
        } else {
          inpRow.style.cssText = 'display:flex;align-items:center;gap:0;width:100%';
          inpRow.appendChild(inp);
          inpRow.appendChild(doneBtn);
          inpRow.appendChild(cancelInp);
        }
        valWrap.appendChild(inpRow);
        if (f.own && _ownCan()) {   // ownwords: what a change here does, in one line
          const _oh = document.createElement('div');
          _oh.className = 'rr-own-hint';
          _oh.style.cssText = 'font-size:0.75rem;color:var(--text-mid);margin-top:0.35rem;line-height:1.4';
          _oh.textContent = RR_OWN_WORDS.hint;
          valWrap.appendChild(_oh);
        }
        // (v0.9.1318's select-side COTT link moved INTO the variation cards
        // above in v0.9.1319 — one link per card, full text visible.)

      } else if (f.type === 'sheet') {
        // 2026-11-29 (updateinfofields): Yes / No from THE answer (rrCopyHasIS, on the
        // live copy); on No, a button into the Add a Piece sheet step for THIS copy.
        // 2026-12-01 (isyesno, Tony: "I can no longer just say Yes"): with no sheet RECORD the
        // line is the member's own plain Yes / No (the copy's Has Instruction Sheet column, saved
        // by Save All Changes like any field); a record makes it Yes, as before. "Add instruction
        // sheet" stays beside it — the optional extra for the sheet's details and pictures.
        const _SW = RR_ADD_PIECE.panel;
        const _rec = (typeof rrCopyISRecord === 'function') ? rrCopyISRecord(_live) : ((typeof rrCopyHasIS === 'function') && rrCopyHasIS(_live));
        const _ans = String(pd.hasIS == null ? '' : pd.hasIS).trim().toLowerCase() === 'yes';
        const _has = _rec || _ans;
        row.setAttribute('data-rr-panel-sheet', _has ? 'yes' : 'no');
        if (!_rec && mode === 'edit') {
          const sel = document.createElement('select');
          sel.id = 'panel-inp-hasIS';
          sel.setAttribute('aria-label', _SW.label);
          sel.style.cssText = 'background:var(--bg);border:1px solid #2980b9;border-radius:6px;padding:0.3rem 0.5rem;color:var(--text);font-family:var(--font-body);font-size:0.88rem';
          [['No', _SW.no], ['Yes', _SW.yes]].forEach(function (o) {
            const opt = document.createElement('option');
            opt.value = o[0]; opt.textContent = o[1];
            if ((o[0] === 'Yes') === _ans) opt.selected = true;
            sel.appendChild(opt);
          });
          sel.onchange = function () {
            pd.hasIS = sel.value;   // the working copy — Save All Changes writes it (rrPersonalUpdateRow carries it)
            row.setAttribute('data-rr-panel-sheet', sel.value === 'Yes' ? 'yes' : 'no');
          };
          valWrap.appendChild(sel);
        } else {
          const valEl = document.createElement('span');
          valEl.style.cssText = 'font-size:0.88rem;color:var(--text)';
          valEl.textContent = _has ? _SW.yes : _SW.no;
          valWrap.appendChild(valEl);
        }
        if (_rec) {
          const help = document.createElement('div');
          help.style.cssText = 'font-size:0.72rem;color:var(--text-dim);margin-top:0.2rem;line-height:1.4';
          help.textContent = _SW.help;
          valWrap.appendChild(help);
        } else if (mode === 'edit' && String(_live.inventoryId || '').trim()   // review 2026-11-29 (3): aimed by inventory ID or not at all
            && (typeof rrAddPieceMissing !== 'function' || rrAddPieceMissing(_live).some(function (pc) { return pc.kind === 'is'; }))) {
          const addBtn = document.createElement('button');
          addBtn.type = 'button';
          addBtn.id = 'panel-add-sheet';
          addBtn.textContent = '📄 ' + _SW.add;
          addBtn.setAttribute('aria-label', _SW.add);   // the words, for a screen reader and a11y.js (symbol_words_2063)
          addBtn.style.cssText = 'margin-left:0.6rem;padding:0.25rem 0.6rem;border-radius:6px;border:1px solid #2980b9;background:rgba(41,128,185,0.08);color:var(--t-link);cursor:pointer;font-size:0.78rem;font-family:var(--font-body)';
          addBtn.onclick = function () { _panelAddSheet(addBtn); };
          valWrap.appendChild(addBtn);
        }
        row.appendChild(lbl);
        row.appendChild(valWrap);
        fieldsContainer.appendChild(row);
        return;
      } else if (f.type === 'link') {
        // External link — render as clickable anchor, no edit
        const a = document.createElement('a');
        a.href = f.val;
        a.target = '_blank';
        a.rel = 'noopener';
        a.style.cssText = 'font-size:0.85rem;color:var(--t-link);text-decoration:none;display:inline-flex;align-items:center;gap:0.3rem';
        a.innerHTML = 'View on ' + (typeof _externalSiteLabel === 'function' ? _externalSiteLabel(f.val) : 'Atlas') + ' <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15,3 21,3 21,9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>';
        valWrap.appendChild(a);
        row.appendChild(lbl);
        row.appendChild(valWrap);
        fieldsContainer.appendChild(row);
        return;
      } else if (f.type === 'readonly') {
        // Read-only value with accent color, no edit
        const valEl = document.createElement('span');
        valEl.style.cssText = 'font-size:0.85rem;color:var(--t-accent);font-style:italic';
        valEl.textContent = f.val && f.val !== '—' ? f.val : '—';
        valWrap.appendChild(valEl);
        row.appendChild(lbl);
        row.appendChild(valWrap);
        fieldsContainer.appendChild(row);
        return;
      } else {
        // Show value
        const valEl = document.createElement('span');
        valEl.style.cssText = 'font-size:0.88rem;color:' + (f.val && f.val !== '—' ? 'var(--text)' : 'var(--text-dim)');
        valEl.textContent = f.val && f.val !== '—' ? f.val : '—';
        valWrap.appendChild(valEl);

        if (mode === 'edit') {
          const editBtn = document.createElement('button');
          editBtn.textContent = (f.type === 'catalog') ? 'Change catalog entry' : '✏️';   // v0.9.1882
          editBtn.title = (f.type === 'catalog') ? 'Pick the catalog entry this item is' : 'Edit';
          editBtn.style.cssText = 'margin-left:0.5rem;padding:0.15rem 0.4rem;border-radius:5px;border:1px solid var(--border);background:none;cursor:pointer;font-size:0.75rem;color:var(--text-dim)';
          editBtn.onclick = function() { editingKey = f.key; renderFields(f.key); };
          valWrap.appendChild(editBtn);
        }
      }

      row.appendChild(lbl);
      row.appendChild(valWrap);
      fieldsContainer.appendChild(row);
    });
  }

  renderFields(null);

  // Instruction Sheets linked to this item
  // 2026-11-29 (updateinfofields): THE list (rrCopySheets) — by this copy's group, not by
  // item number alone (another copy's sheet of the same number was listed here too).
  const _linkedIS = (typeof rrCopySheets === 'function') ? rrCopySheets(_live) : [];
  if (_linkedIS.length) {
    const isSection = document.createElement('div');
    isSection.style.cssText = 'margin-top:0.75rem;padding-top:0.75rem;border-top:2px solid rgba(22,160,133,0.3)';
    isSection.innerHTML = '<div style="font-size:0.72rem;font-weight:600;letter-spacing:0.1em;color:var(--t-sea);text-transform:uppercase;margin-bottom:0.5rem">📋 Instruction Sheets</div>'
      + _linkedIS.map(s => `<div onclick="openISDetail('${String(s._key || s.row).replace(/'/g, "\\'")}')" style="display:flex;align-items:center;gap:0.6rem;padding:0.45rem 0.5rem;border-radius:8px;cursor:pointer;transition:background 0.1s" class="dash-row-hover">
        <span style="font-family:var(--font-mono);font-size:0.85rem;color:var(--t-sea);font-weight:600;min-width:80px">${s.sheetNum}</span>
        <span style="font-size:0.8rem;color:var(--text-mid)">${s.year||''}</span>
        ${s.condition?`<span style="font-size:0.78rem;color:var(--text-dim);margin-left:auto">Cond: ${s.condition}/10</span>`:''}
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--text-dim)" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </div>`).join('');
    body.appendChild(isSection);
  }

  box.appendChild(body);

  // Footer buttons
  const footer = document.createElement('div');
  footer.style.cssText = 'padding:1rem 1.5rem;border-top:1px solid var(--border);display:flex;gap:0.6rem;flex-shrink:0';

  if (mode === 'view') {
    const editModeBtn = document.createElement('button');
    editModeBtn.className = 'btn';
    editModeBtn.style.cssText = 'flex:1;border:1.5px solid #2980b9;color:var(--t-link);background:rgba(224,64,40,0.08);font-weight:600';
    editModeBtn.innerHTML = '✏️ Edit This Item';
    editModeBtn.onclick = function() { mode = 'edit'; renderFields(null); footer.innerHTML = ''; buildFooter(); };
    footer.appendChild(editModeBtn);
  } else {
    buildFooter();
  }

  function buildFooter() {
    const saveBtn = document.createElement('button');
    saveBtn.className = 'btn btn-primary';
    saveBtn.style.cssText = 'flex:1;background:#2980b9;border-color:#2980b9;font-weight:600';
    saveBtn.textContent = '💾 Save All Changes';
    _panelSaveBtn = saveBtn;   // 2026-11-29 (updateinfofields): "Add instruction sheet" saves through this one
    saveBtn.onclick = async function() {
      // v0.9.705 (Brad): a field still OPEN in its edit box hasn't been
      // committed to pd yet (that's what the ✓ did) — hitting Save All
      // without tapping ✓ silently discarded the typed value. Commit any
      // open editor first, so Save All means ALL, no ✓ required.
      if (editingKey) {
        var _openInp = document.getElementById('panel-inp-' + editingKey);
        if (_openInp && !(typeof PV_SELLER_NEW !== 'undefined' && _openInp.value === PV_SELLER_NEW)) _panelCommit(editingKey, _openInp.value);   // review 2026-11-13: "Add someone new…" is never a seller
        editingKey = null;
      }
      saveBtn.textContent = 'Saving…'; saveBtn.disabled = true;
      // 2026-12-28 (ownwords; [stated] Brad: "it maybe the customer picked the wrong number
      // or missed a -1"): a NEW road name that a close entry of the same maker carries →
      // ask first. Yes = the ordinary move to that entry (no *); No = his wording, marked.
      if (_ownCan() && rrOwnMarks(pd).roadName) {
        const _rk = rrOwnRoadKey(pd.roadName), _cr = _ownCatRow();
        const _was = rrOwnMarks(_base).roadName ? rrOwnRoadKey(_base.roadName) : null;
        const _hits = (_rk && _rk !== _was && _rk !== rrOwnRoadKey(_cr.roadName))
          ? rrOwnRoadHits(pd.itemNum || item.itemNum, rrMakerOf({ row: _cr, copy: _base }), pd.roadName, _cr) : [];
        if (_hits.length) {
          const _ans = await rrOwnAsk(pd.roadName, _cr, _hits);
          if (_ans === null || !document.body.contains(overlay)) {   // Back / Escape: nothing is saved, the box stays as it was
            saveBtn.textContent = '💾 Save All Changes'; saveBtn.disabled = false; renderFields(null);
            return;
          }
          if (_ans) {
            pd._newEntry = _ans; _stagedTyped = _otherNum(_ans) ? _entryNum(_ans) : '';
            const _cf = fields.find(function (x) { return x.type === 'catalog'; }); if (_cf) _cf.val = _panelEntryVal();
          }
        }
      }
      // Collect all current pd values (updated in-place during edits)
      const priceItem = pd.priceItem || '';
      const priceBox = pd.priceBox || '';
      const calc = (parseFloat(priceItem)||0) + (parseFloat(priceBox)||0);
      // H1 fix (Session 159): use schema-driven buildPersonalRow + full row range.
      // The old 25-cell array was in pre-Session-156 column order; every column
      // from B onward landed in the wrong cell on a 32-col schema sheet.
      // v0.9.1315: the variation the USER picked wins over the master row the
      // page happened to open on. When it changed, the copy's stored identity
      // re-derives — masterKey re-points and both auto-descriptions refresh
      // (buildPersonalRow does the sheet side; state is updated below).
      // v0.9.1882: a picked catalog entry IS the identity — everything the entry
      // decides follows it, the way a fresh save of that row would write it.
      // The variation re-derivation below is skipped then: the entry answers.
      const _entry = pd._newEntry || null;
      // 2026-11-27 (scaleunlink): "keep it as my own item" staged — the copy becomes hand-entered
      const _toOwn = !_entry && !!pd._toOwn;
      // 2026-11-12 (itemnumfix): an entry under ANOTHER number moves the copy —
      // what follows it is ONE plan (app-data.js rrNumberMovePlan), made from the
      // copy as this device opened it (by inventory id and group, never by number).
      const _move = (_entry && typeof rrNumberMovePlan === 'function') ? rrNumberMovePlan(_base, _entry, null, _stagedTyped) : null;
      // Review 2026-11-12 (finding 2): a number move needs the sheet NOW — offline it
      // would queue the copy on the new number with nothing following it.
      if (_move && _move.change && typeof _rrOfflineNow === 'function' && _rrOfflineNow()) {
        const _NCo = (typeof RR_CHANGE_NUMBER !== 'undefined') ? RR_CHANGE_NUMBER : {};
        showToast(_NCo.offline || 'Connect to the internet to change the item number.', 5000, true);
        saveBtn.textContent = '💾 Save All Changes'; saveBtn.disabled = false;
        return;
      }
      if (_entry) {
        // 2026-11-08: THE rule lives in app-data.js (rrCopyFieldsFromEntry) — the
        // Nabisco → Paper pass writes a moved copy the same way
        Object.assign(pd, rrCopyFieldsFromEntry(_entry, pd));
        if (_move && _move.change) {
          // the pictures stay: a copy whose photo cell is blank remembers the folder
          // the OLD number finds, BEFORE the number changes (drive.js rrCopyFolderLink)
          if (!pd.photoItem && typeof rrCopyFolderLink === 'function') {
            try { const _lk = await rrCopyFolderLink(_move.from, pd.inventoryId || '', { numberFolderOk: !_move.oldShared }); if (_lk) pd.photoItem = _lk; } catch (eLk) {}
          }
          pd.itemNum = _move.to;
        }
        // Review 2026-11-12 (finding 2): the pick stays STAGED until the save lands, so a
        // refused save tapped again moves the copy — and everything that follows it — again.
      }
      const _newVariation = _toOwn ? '' : String(pd.variation || item.variation || '');   // review 2026-11-27 (2): a hand-entered copy has no catalog variation
      const _varChanged = _newVariation !== _origVariation;
      if (_varChanged && !_entry && !_toOwn) {
        const _nm = (typeof findMaster === 'function')
          ? findMaster(pd.itemNum || item.itemNum, _newVariation, { era: pd.era || '', manufacturer: pd.manufacturer || '' })
          : null;
        pd.masterKey = (_nm && typeof rrMasterKeyOf === 'function') ? rrMasterKeyOf(_nm) : '';
        pd.masterRowId = (_nm && typeof rrMasterRowIdOf === 'function') ? rrMasterRowIdOf(_nm) : '';   // v0.9.1880
        pd.masterDescription = (_nm && _nm.description) ? String(_nm.description) : '';
        pd.variationDescription = (_nm && _nm.varDesc) ? String(_nm.varDesc) : '';
      }
      // 2026-11-27 (scaleunlink): off the catalog — Era Manual, and the catalog link and
      // its two auto-descriptions emptied (also NAMED below, so the save says so outright).
      const _ownWas = _toOwn ? { era: pd.era, masterKey: pd.masterKey, masterRowId: pd.masterRowId, masterDescription: pd.masterDescription,
        variationDescription: pd.variationDescription, variation: pd.variation, stockPhotoLink: pd.stockPhotoLink, changedFields: pd.changedFields } : null;
      const _ownPutBack = function () { if (_ownWas) Object.keys(_ownWas).forEach(function (k) { if (_ownWas[k] === undefined) delete pd[k]; else pd[k] = _ownWas[k]; }); };   // review 2026-11-27 (5)
      if (_toOwn) { pd.era = 'Manual'; pd.masterKey = ''; pd.masterRowId = ''; pd.masterDescription = ''; pd.variationDescription = ''; pd.variation = ''; pd.stockPhotoLink = ''; pd.changedFields = ''; }
      // v0.9.1919: through rrPersonalUpdateRow — every column this list does not
      // name is CARRIED from the record. Before, the 17 columns missing here
      // (Purchased From, Your Grade, Custom 1–5, Era override …) were blanked on
      // every Save All Changes. Add nothing to this list just to keep it safe.
      const newRow = rrPersonalUpdateRow(pd, {
        dateAdded: pd.dateAdded || '',   // v0.9.720: panel saves keep the original date
        itemNum: pd.itemNum || item.itemNum,   // v0.9.701: title is editable on manual items
        variation: _newVariation,
        condition: pd.condition || '',
        allOriginal: pd.allOriginal || '',
        priceItem: priceItem,
        priceBox: priceBox,
        priceComplete: calc > 0 ? calc.toFixed(2) : '',
        hasBox: pd.hasBox || '',
        boxCond: pd.boxCond || '',
        photoItem: pd.photoItem || '',
        photoBox: pd.photoBox || '',
        notes: pd.notes || '',
        datePurchased: pd.datePurchased || '',
        userEstWorth: pd.userEstWorth || '',
        matchedTo: pd.matchedTo || '',
        setId: pd.setId || '',
        yearMade: pd.yearMade || '',
        isError: pd.isError || '',
        errorDesc: pd.errorDesc || '',
        quickEntry: pd.quickEntry ? 'Yes' : '',
        inventoryId: pd.inventoryId || '',
        groupId: pd.groupId || '',
        location: pd.location || '',
        era: pd.era || '',
        manufacturer: pd.manufacturer || '',
        itemType: pd.itemType || '',
        subType: pd.subType || '',   // v0.9.989: full-row update must carry it or it's wiped
        roadName: pd.roadName || '',
        roadNumber: pd.roadNumber || '',
        description: pd.description || '',
        changedFields: pd.changedFields || '',   // ownwords
        customName: pd.customName || '',
        // v0.9.1880: a full-row update must CARRY the saved Row ID or it is wiped
        // (the v0.9.989 subType lesson) — re-guessing it here could re-point the
        // item at a different product that shares its number and variation.
        masterRowId: pd.masterRowId || '',
        masterKey: pd.masterKey || '',   // v0.9.1882: the stored key rides along too — never re-guessed on a panel save
        // 2026-11-27 (scaleunlink): NAMED only when they change (undefined = carried)
        masterDescription: _toOwn ? '' : undefined,
        variationDescription: _toOwn ? '' : undefined,
        stockPhotoLink: _toOwn ? '' : undefined,   // review 2026-11-27 (2): the old entry's stock picture goes with it
        gauge: _ownNow() ? (pd.gauge || '') : undefined,   // the Scale field (items not tied to the catalog)
        // 2026-11-03: an item not tied to a catalog entry keeps the maker the
        // collector set (no catalog lookup by its number re-picks one) — the
        // same flag an Add-screen save with no catalog row passes.
        _noCatalogRow: ((_panelUnlinked || _toOwn) && !_entry) ? true : undefined,
      });
      try {
        if (typeof _healPdRow === 'function') await _healPdRow(pd);
        // v0.9.1267 (R3): identity-checked. This is the edit-save — the values
        // being written describe THIS item, so landing a row off would stamp
        // this item's details over a different one. If the row moved, stop:
        // the user has been told to refresh, and the overlay stays open with
        // their edits intact rather than closing on a save that did not happen.
        // v0.9.2039: rrPersonalSafeWrite — only the columns this save changed are
        // written; a column another device changed since the panel opened is kept;
        // both changed the same column -> the person chooses (app.js).
        const _out = {};
        // STALEPAGE: user — the person's own save; a copy removed elsewhere closes this box (sheets.js)
        if (!(await rrPersonalSafeWrite(pd, newRow, _base, { out: _out, user: true }))) {
          _ownPutBack();   // scaleunlink: the panel stays as it was, the choice still staged
          saveBtn.textContent = '💾 Save All Changes'; saveBtn.disabled = false;
          return;
        }
        // v0.9.1883: the edits land on the live record only now, on a save that landed
        // v0.9.2039: …as the row now STANDS (this save's columns + what another device changed)
        const _now = (_out.row && typeof rrSavedRecord === 'function')
          ? rrSavedRecord(_out.row, pd.row, {})
          : { priceComplete: calc > 0 ? calc.toFixed(2) : '' };
        delete pd._newEntry;   // landed: the pick has done its job (never onto the live record)
        delete pd._toOwn;      // scaleunlink: the same
        state.personalData[pdKey] = Object.assign(_live, pd, _now);
        // v0.9.1315: a For Sale listing of THIS copy carries the variation
        // too — update it in the same save so the two can never disagree.
        if (_varChanged && !(_move && _move.change) && pd.inventoryId && state.forSaleData && state.forSaleData[pd.inventoryId]) {   // a number move carries the listing itself (rrApplyNumberMove)
          try {
            const _fs = state.forSaleData[pd.inventoryId];
            if (_fs.row && String(_fs.variation || '') !== _newVariation) {
              const _fsRow = [_fs.itemNum, _newVariation, _fs.condition || '', _fs.askingPrice || '',
                _fs.dateListed || '', _fs.notes || '', _fs.originalPrice || '', _fs.estWorth || '',
                _fs.inventoryId || '', _fs.manufacturer || ''];
              if (await rrVerifiedRowUpdate(state.personalSheetId, 'For Sale', _fs.row,
                    `For Sale!A${_fs.row}:J${_fs.row}`, [_fsRow],
                    { num: _fs.itemNum || '', invId: _fs.inventoryId || '' }, 'For Sale list')) {
                _fs.variation = _newVariation;
              }
            }
          } catch (eFs) { console.warn('For Sale variation sync failed:', eFs); }
        }
        // 2026-11-12 (itemnumfix): everything that follows the copy follows it now —
        // its box / sheet / carton, its For Sale and Upgrade entries, its group's
        // instruction sheets, its parts, and its pictures' folder.
        let _moveLeft = [];
        if (_move && _move.change && typeof rrApplyNumberMove === 'function') {
          _moveLeft = await rrApplyNumberMove(_move, state.personalData[pdKey], _base);
        }
        // ownwords: a tender / B-unit wearing this engine's road name follows the change
        if (!_toOwn) { try { await rrOwnFollow(state.personalData[pdKey], _base); } catch (eFo) { console.warn('[own words] partners:', eFo && eFo.message); } }
        let _ownLeft = null;   // scaleunlink: its box / sheet / carton follow it off the catalog
        // Review 2026-11-27: ANY save of a hand-entered item brings along a piece still tied to the
        // catalog — so a piece left behind (a refused write) is fixed by saving the item again.
        if ((_toOwn || pd.era === 'Manual') && typeof rrApplyOwnPieces === 'function') {
          try { _ownLeft = await rrApplyOwnPieces(state.personalData[pdKey], _base); } catch (eOw) { console.warn('[keep own] pieces:', eOw && eOw.message); }
        }
        if ((_entry || _toOwn) && typeof _rebuildPdIndex === 'function') { try { _rebuildPdIndex(); } catch (eIx) {} }   // the number / variation lookup index sees the change NOW
        // v0.9.697: keep the offline snapshot in sync — edits were reverting
        // to pre-edit values on the next app load (cache had the old row).
        if (typeof _cachePersonalData === 'function') _cachePersonalData();
        // 2026-11-29 (updateinfofields, review 2): THE sign the save landed — the box can close other ways.
        // Landed while the box was still OPEN: a collector who closed it (✕ / Cancel / Back) during
        // "Saving…" chose to leave, so the sheet step does not open over the page (review round 2, b).
        _panelSaveLanded = document.body.contains(overlay);
        overlay.remove();
        const _NCw = (typeof RR_CHANGE_NUMBER !== 'undefined') ? RR_CHANGE_NUMBER : null;
        if (_move && _move.change && _NCw && _moveLeft.length) {
          showToast(_NCw.partial.replace('{num}', _move.to).replace('{what}', _moveLeft.join(', ')).replace('{old}', _move.from), 9000, true);
        } else if (_move && _move.change && _NCw) {
          showToast(_NCw.done.replace('{num}', _move.to));
        } else if (_KO && _ownLeft && _ownLeft.left.length) {
          showToast(_KO.partial.replace('{what}', _ownLeft.left.join(', ')), 9000, true);
        } else if (_toOwn && _KO && _ownLeft && _ownLeft.shared) {
          const _numShown = String(pd.itemNum || '').trim().replace(/^\x27/, '');   // the sheet's text guard (an apostrophe) never shows
          showToast(_KO.sharedGroup.replace('{num}', _numShown), 7000);
        } else {
        showToast((_toOwn && _KO) ? _KO.done : (_entry ? '✓ Updated — now ' + _panelEntryLabel(_entry) : (_varChanged ? ('✓ Updated — now Var ' + _newVariation) : '✓ Item updated!')));
        }
        buildDashboard();
        // Re-render the detail page so edited fields + photos show immediately.
        // v0.9.1315: after a variation change the page must re-resolve to the
        // NEW variation's catalog row — the stored index points at the old one.
        if ((_varChanged || _entry || _toOwn) && pd.inventoryId && typeof _openOwnedByInvId === 'function') {   // v0.9.1882: an entry change re-resolves the page too
          _openOwnedByInvId(pd.inventoryId);
        } else {
          rrDetailRepaint(0);   // v0.9.1765: by identity, not by remembered position
        }
      } catch(e) {
        // Review 2026-11-12: the connection dropped DURING a number move — the copy's
        // row went into the offline queue, so everything that follows it is queued
        // behind it (identity-checked again when it is sent) and the two land together.
        if (_move && _move.change && typeof rrApplyNumberMove === 'function') {
          try { await rrApplyNumberMove(_move, Object.assign({}, _live, pd), _base); } catch (eMv) { console.warn('[number move] followers after a dropped save:', eMv && eMv.message); }
        }
        // scaleunlink: the same for its pieces — only when the copy's row really went into the
        // offline queue (pd still says Manual), never after a refusal
        if (_toOwn && pd.era === 'Manual' && typeof rrApplyOwnPieces === 'function'
            && ((typeof _rrOfflineNow === 'function') ? _rrOfflineNow() : (typeof navigator !== 'undefined' && navigator.onLine === false))) {
          try { await rrApplyOwnPieces(Object.assign({}, _live, pd), _base); } catch (eOw) { console.warn('[keep own] pieces after a dropped save:', eOw && eOw.message); }
        }
        // ownwords: a change made offline is queued — its tender / units queue behind it
        if (!_toOwn && !(_move && _move.change) && (typeof _rrOfflineNow === 'function') && _rrOfflineNow()) {
          try { await rrOwnFollow(Object.assign({}, _live, pd), _base); } catch (eFo) { console.warn('[own words] partners after a dropped save:', eFo && eFo.message); }
        }
        _ownPutBack();   // scaleunlink
        saveBtn.textContent = '💾 Save All Changes'; saveBtn.disabled = false;
        showToast(rrSaveError(e, 'your change'), 5000, true);
      }
    };

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn btn-secondary';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.onclick = function() { overlay.remove(); };   // v0.9.1883: pd is a copy — nothing to undo

    footer.innerHTML = '';
    footer.appendChild(saveBtn);
    footer.appendChild(cancelBtn);
  }

  box.appendChild(footer);
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  if (window.BackStack && BackStack.wire) BackStack.wire(overlay); // v0.9.806 TODO-012: device Back closes this pop-up
}


function openISDetail(rowKey) {
  const it = state.isData[rowKey];
  if (!it) return;
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem';
  // v0.9.1791: the backdrop close is gone — Back is already wired for this one.
  const box = document.createElement('div');
  box.style.cssText = 'background:var(--surface);border:1px solid rgba(22,160,133,0.4);border-radius:16px;max-width:460px;width:100%;padding:1.75rem;position:relative;max-height:88vh;max-height:88dvh;overflow-y:auto';
  const closeBtn = document.createElement('button');
  closeBtn.setAttribute('aria-label', 'Close');   // v0.9.2063: a symbol-only button says what it does (a11y.js)
  closeBtn.innerHTML='✕'; closeBtn.style.cssText='position:absolute;top:0.75rem;right:0.75rem;background:none;border:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer';
  closeBtn.onclick=()=>overlay.remove();
  box.appendChild(closeBtn);
  box.innerHTML += `
    <div style="font-family:var(--font-head);font-size:1rem;color:var(--t-sea);margin-bottom:0.15rem">📋 Sheet # ${rrEsc(it.sheetNum)}</div>
    <div style="font-size:0.82rem;color:var(--text-mid);margin-bottom:1.25rem">Instruction Sheet${it.linkedItem?' for Item No. '+rrEsc(it.linkedItem):''}</div>
    <div style="display:flex;flex-direction:column;gap:0.5rem;font-size:0.85rem">
      ${[
        ['Sheet #',       it.sheetNum||'—'],
        ['Linked Item #', it.linkedItem||'—'],
        ['Year / Date',   it.year||'—'],
        ['Condition',     it.condition ? it.condition+'/10' : '—'],
        ['Notes',         it.notes||'—'],
      ].map(([l,v])=>`<div style="display:flex;gap:0.75rem;padding:0.45rem 0;border-bottom:1px solid var(--border)">
        <span style="color:var(--text-dim);min-width:110px;flex-shrink:0">${l}</span>
        <span>${rrEsc(v)}</span>
      </div>`).join('')}
      ${it.photoLink?`<div data-rr-hascam="is-${String(rowKey).replace(/[^A-Za-z0-9_-]/g, '_')}" style="margin-top:0.75rem;display:none"><a href="${rrEsc(it.photoLink)}" target="_blank" rel="noopener" style="font-size:0.82rem;color:var(--t-sea);text-decoration:none">📷 View Photos ↗</a></div>`:''}
    </div>`;
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  // emptycam (2026-12-01): "View Photos" shows only when the sheet's folder holds a picture (drive.js rrCamReveal)
  if (it.photoLink && typeof rrCamReveal === 'function') rrCamReveal('is-' + String(rowKey).replace(/[^A-Za-z0-9_-]/g, '_'), it.photoLink);   // the key is reduced to [A-Za-z0-9_-] on both sides
  if (window.BackStack && BackStack.wire) BackStack.wire(overlay); // v0.9.806 TODO-012: device Back closes this pop-up
}

// ── 2026-11-08 phonetap: THE answer to "do I own this catalog row?" for a tap ──
// [stated] Brad 20:33 CT "yes" (PLAN_2026-11-07_PHONE_CATALOG_TAP.md). The
// testing chat found, on Brad's Android phone, that tapping a Master Catalog
// card for an item he does NOT own (GarGraves 401SW) opened the owned-item page
// — "✓ In Collection", Record Sale, List for Sale, Remove — while the same row
// on the computer opened the catalog details screen.
// This is the desktop row's own test (browseRowClick, unchanged in behaviour),
// lifted out of it; the phone card's tap (rrCatalogCardTap, below) uses its
// Science / Construction answer — for an ordinary item the card's own,
// Row-ID-aware answer decides (see there).
//   pdKey    the owned copy's key (findPDKey: number + variation, -P / -D units)
//   special  owned Science / Construction set records (their own tabs)
// null when the row is gone.
function rrCatalogRowOwnership(idx) {
  const item = state.masterData[idx];
  if (!item) return null;
  // Use findPDKey which handles P/D suffix fallback for AA/AB units
  const pdKey = findPDKey(item.itemNum, item.variation) || null;
  // Also check Science/Construction dedicated tabs
  const _sciOwned = (item._tab === SHEET_TABS.science || item.itemType === 'Science Set')
    ? Object.values(state.scienceData || {}).filter(s => String(s.itemNum) === String(item.itemNum) && String(s.variation || '') === String(item.variation || ''))
    : [];
  const _conOwned = (item._tab === SHEET_TABS.construction || item.itemType === 'Construction Set')
    ? Object.values(state.constructionData || {}).filter(s => String(s.itemNum) === String(item.itemNum) && String(s.variation || '') === String(item.variation || ''))
    : [];
  return { item: item, pdKey: pdKey, special: _sciOwned.length > 0 ? _sciOwned : _conOwned };
}
if (typeof window !== 'undefined') window.rrCatalogRowOwnership = rrCatalogRowOwnership;

// The phone's Master Catalog card tap (browse.js, phone layout, catalog view —
// My Collection cards keep opening their own page). The CARD has already
// worked out whether you own this row: _rrPdForRow (browse.js) is Row ID and
// era aware and refuses the -P / -D and Manual-era look-alikes, and it is the
// same answer the catalog's "✓ Owned" badge shows on the computer
// (_browseBadgeOf). The tap trusts that answer — a number-only lookup
// (findPDKey) would open the owned page for a Manual-era copy or a 2343-P
// when you tapped a bare 2343 (fresh review, 2026-11-08).
//   idx      the row's catalog position; <= -1000 = a row that exists only in
//            your collection (no catalog row) — an owned copy by definition
//   copyInv  the copy the card resolved ('' for none, or a pre-ID legacy copy)
//   owned    the card's own answer: true / false
// Owned → its page (the phone's page, not the desktop's small menu); an owned
// Science / Construction set (their own tabs) → its menu; anything else → the
// catalog details screen (Add to Collection, Want List, research links).
// The arrows of the LAST list opened are cleared first: detail-nav.js only
// re-captures lists whose rows call showItemDetailPage directly, so without
// this a catalog page would show "1 of 4" from My Collection.
function rrCatalogCardTap(idx, copyInv, owned) {
  window._rrNav = null;
  const inv = String(copyInv == null ? '' : copyInv).trim();
  if (idx <= -1000 || owned === true || owned === 'true') { showItemDetailPage(idx, inv); return; }
  const own = rrCatalogRowOwnership(idx);
  if (!own) return;
  if (own.special.length > 0) { _showSpecialOwnedMenu(idx, own.item, own.special); return; }
  rrCatalogDetailsPopup(idx);   // not owned: the catalog details screen, as on the computer
}
if (typeof window !== 'undefined') window.rrCatalogCardTap = rrCatalogCardTap;

function browseRowClick(event, idx) {
  // If click was on the varDesc popup span, don't intercept
  if (event.target.closest && event.target.closest('[onclick*="showVarDescPopup"]')) return;
  // Handle _personalOnly items encoded as negative sentinel
  if (idx <= -1000) {
    const poIdx = Math.abs(idx) - 1000;
    const pdKey = (window._poKeys || [])[poIdx];
    if (pdKey) { showOwnedItemMenu(-1, pdKey); }
    return;
  }
  const own = rrCatalogRowOwnership(idx);
  if (!own) return;
  if (own.pdKey) {
    showOwnedItemMenu(idx, own.pdKey);
    return;
  }
  if (own.special.length > 0) {
    // Show a simple owned menu for Science/Construction items
    _showSpecialOwnedMenu(idx, own.item, own.special);
    return;
  }
  // Not owned — straight to its details.
  // v0.9.1948 (Brad: "we dont need this page any more as the detail page has
  // all of that"): the "Do you own this item?" box is gone. Its Add to
  // Collection, + Want List and Research / eBay buttons all live on the
  // details screen now (rrCatalogDetailsPopup, below).
  rrCatalogDetailsPopup(idx);
}

// ── v0.9.1948 — THE Master Catalog details screen ───────────────────────────
// Opened by clicking a catalog row you do not own, and by the Details button in
// the Owned column (browse.js _browseOwnedCell). Brad, 2026-10-14: "add to the
// right of the view on mth link, the research links that include google price
// check, on ebay now, ebay sold. then below that add the add to my want list
// and close". Words: CATALOG_DETAILS_TEXT (config.js). The three research links
// come from the Research card's own builders (research.js rrResearchUrlsForRow),
// so they open exactly what its buttons open.
function rrCatalogDetailsPopup(idx) {
  const item = state.masterData[idx];
  if (!item) return;
  const T = (typeof CATALOG_DETAILS_TEXT !== 'undefined' && CATALOG_DETAILS_TEXT) || {};
  const old = document.getElementById('rr-cat-details');
  if (old) old.remove();
  const overlay = document.createElement('div');
  overlay.id = 'rr-cat-details';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  const close = function () { overlay.remove(); };
  rrDismissGuard(overlay, close);   // a backdrop click does nothing (Brad: "never close if you pick outside"); Back closes
  const box = document.createElement('div');
  box.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:520px;width:100%;padding:1.75rem;position:relative;max-height:80vh;max-height:80dvh;overflow-y:auto';
  const closeX = document.createElement('button');
  closeX.type = 'button';
  closeX.setAttribute('data-close', '1');
  closeX.title = T.close || 'Close';
  closeX.textContent = '\u2715';
  closeX.style.cssText = 'position:absolute;top:0.75rem;right:0.75rem;background:none;border:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer';
  closeX.onclick = close;
  box.appendChild(closeX);
  // v0.9.1873: the tag leads the details; the Delivery Status row below says MTH's own word
  if (typeof rrCatalogStatusChip === 'function') {
    const _vst = rrCatalogStatusChip(item);
    if (_vst) { const vstEl = document.createElement('div'); vstEl.style.cssText = 'margin:0 1.5rem 0.75rem 0'; vstEl.innerHTML = _vst; box.appendChild(vstEl); }
  }
  const rows = [
    ['Item #', item.itemNum + (item.variation ? ' — Var. ' + item.variation + (typeof rrKwSuffix === 'function' ? rrKwSuffix(rrKwTag(item)) : '') : '')],
    ['Type', item.itemType || '—'],
    ['Road / Name', item.roadName || '—'],
    ['Year', item.yearProd || '—'],
  ];
  if (item.control) rows.push(['Control', item.control]);
  if (item.gauge) rows.push(['Gauge', item.gauge]);
  rows.push(['Market Value', item.marketVal ? _currencySymbol() + parseFloat(item.marketVal).toLocaleString() : '—']);
  // Session 112: surface manufacturer-specific extra fields (Atlas category,
  // rail power, MSRP, etc.) driven by CATALOG_DISPLAY.extraFields config.
  // Row appears only when the field is populated on the master row.
  if (typeof CATALOG_DISPLAY !== 'undefined' && Array.isArray(CATALOG_DISPLAY.extraFields)) {
    CATALOG_DISPLAY.extraFields.forEach(function(fld) {
      var v = item[fld.key];
      if (v === undefined || v === null || v === '') return;
      var display = String(v);
      if (fld.format === 'money') {
        var num = parseFloat(v);
        if (!isNaN(num)) display = _currencySymbol() + num.toLocaleString();
      }
      rows.push([fld.label, display]);
    });
  }
  rows.forEach(function(r) {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:0.75rem;margin-bottom:0.4rem;font-size:0.85rem';
    const lbl = document.createElement('span');
    lbl.style.cssText = 'color:var(--text-dim);min-width:90px;flex-shrink:0';
    lbl.textContent = r[0];
    const val = document.createElement('span');
    val.style.cssText = 'color:var(--text)';
    val.textContent = r[1];
    row.appendChild(lbl);
    row.appendChild(val);
    box.appendChild(row);
  });
  if (item.varDesc) {
    const vdSec = document.createElement('div');
    vdSec.style.cssText = 'margin-top:0.75rem;padding-top:0.75rem;border-top:1px solid var(--border);font-size:0.82rem;color:var(--text-mid);line-height:1.6;white-space:pre-line';
    vdSec.innerHTML = '<span style="color:var(--accent2);font-weight:600">Variation: </span>' + item.varDesc;
    box.appendChild(vdSec);
  }
  if (item.description) {
    const descSec = document.createElement('div');
    descSec.style.cssText = 'margin-top:0.75rem;padding-top:0.75rem;border-top:1px solid var(--border);font-size:0.82rem;color:var(--text-mid);line-height:1.6';
    descSec.textContent = item.description;
    box.appendChild(descSec);
  }
  // The links line: View on <maker site>, then the three research links.
  const linkIcon = ' <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15,3 21,3 21,9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>';
  const linkCss = 'font-size:0.82rem;color:var(--t-link);text-decoration:none;display:inline-flex;align-items:center;gap:0.35rem;white-space:nowrap';
  const links = document.createElement('div');
  links.id = 'rr-cat-details-links';
  links.style.cssText = 'margin-top:0.75rem;padding-top:0.75rem;border-top:1px solid var(--border);display:flex;flex-wrap:wrap;gap:0.5rem 1.1rem;align-items:center';
  const detailUrl = (typeof _itemExternalLinkURL === 'function') ? _itemExternalLinkURL(item) : (item.refLink || '');
  if (detailUrl) {
    const a = document.createElement('a');
    a.href = detailUrl; a.target = '_blank'; a.rel = 'noopener';
    a.setAttribute('data-link', 'site');
    a.style.cssText = linkCss;
    a.innerHTML = 'View on ' + (typeof _externalSiteLabel === 'function' ? _externalSiteLabel(detailUrl) : 'External') + linkIcon;
    links.appendChild(a);
  }
  const urls = (typeof window.rrResearchUrlsForRow === 'function') ? window.rrResearchUrlsForRow(item) : null;
  if (urls) {
    [['google', T.google, 'Google price'], ['ebayNow', T.ebayNow, 'eBay now'], ['ebaySold', T.ebaySold, 'eBay sold']].forEach(function (L) {
      const a = document.createElement('a');
      a.href = urls[L[0]]; a.target = '_blank'; a.rel = 'noopener';
      a.setAttribute('data-link', L[0]);
      a.style.cssText = linkCss;
      a.innerHTML = rrEsc(L[1] || L[2]) + linkIcon;
      // opened the way the Research card opens them (timed, on its own — v0.9.1911)
      a.onclick = function (e) {
        if (typeof window.rrOpenExternal === 'function') { e.preventDefault(); window.rrOpenExternal(urls[L[0]], L[2]); }
      };
      links.appendChild(a);
    });
  }
  if (links.children.length) box.appendChild(links);
  // Add to Collection
  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'btn btn-primary';
  addBtn.setAttribute('data-act', 'add');
  addBtn.style.cssText = 'margin-top:1.25rem;width:100%;background:var(--accent);border-color:var(--accent);line-height:1.25';
  addBtn.innerHTML = '<span style="display:block;font-size:0.75em;opacity:0.85;font-weight:400;letter-spacing:0.03em">Add to</span><span style="display:block">Collection</span>';
  addBtn.onclick = function () { close(); addFromBrowse(idx); };
  box.appendChild(addBtn);
  // …then Add to My Want List and Close. Already wanted says so instead, so
  // the same item can't be wished for twice by accident (v0.9.1449's rule).
  const row2 = document.createElement('div');
  row2.style.cssText = 'display:flex;gap:0.75rem;flex-wrap:wrap;margin-top:0.75rem';
  const wanted = !!(state.wantData && state.wantData[String(item.itemNum) + '|' + String(item.variation || '')]);
  if (wanted) {
    const lbl = document.createElement('span');
    lbl.setAttribute('data-act', 'wanted');
    lbl.style.cssText = 'flex:1 1 10rem;font-size:0.9rem;color:var(--t-green);align-self:center;text-align:center;font-weight:600';
    lbl.textContent = T.onWant || '\u2713 On Want List';
    row2.appendChild(lbl);
  } else {
    const wantBtn = document.createElement('button');
    wantBtn.type = 'button';
    wantBtn.className = 'btn btn-secondary';
    wantBtn.setAttribute('data-act', 'want');
    wantBtn.style.cssText = 'flex:1 1 10rem;border:1.5px solid #2ecc71;background:rgba(46,204,113,0.12);color:var(--t-green);font-weight:600';
    wantBtn.textContent = T.want || '+ Add to My Want List';
    wantBtn.onclick = function () { close(); addItemToWantList(idx); };
    row2.appendChild(wantBtn);
  }
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn-secondary';
  closeBtn.setAttribute('data-act', 'close');
  closeBtn.setAttribute('data-close', '1');
  closeBtn.style.cssText = 'flex:1 1 10rem';
  closeBtn.textContent = T.close || 'Close';
  closeBtn.onclick = close;
  row2.appendChild(closeBtn);
  box.appendChild(row2);
  overlay.appendChild(box);
  document.body.appendChild(overlay);
}
if (typeof window !== 'undefined') window.rrCatalogDetailsPopup = rrCatalogDetailsPopup;

// ── Detail popup for Sets, Catalogs, and Instruction Sheets ──
function showRefItemPopup(type, idx) {
  var title = '', subtitle = '', details = [];
  if (type === 'set') {
    var s = (window._browseFilteredSets || [])[idx];
    if (!s) return;
    title = 'Set ' + s.setNum;
    subtitle = s.setName || '';
    // Check ownership from My Sets data — capture the bucket key too
    // so we can deep-link "View Full Details" into showNonItemDetailPage.
    var _mySetEntry = Object.entries(state.mySetsData || {}).find(function(ent) {
      var ms = ent[1];
      if (typeof rrMySetIsOwn === 'function' && rrMySetIsOwn(ms)) return false;   // 2026-11-03: an own set is never this catalog set
      return ms.setNum === s.setNum && (!ms.year || ms.year === s.year);
    });
    var _mySetKey = _mySetEntry ? _mySetEntry[0] : null;
    var _mySet    = _mySetEntry ? _mySetEntry[1] : null;
    details = [
      ['Year', s.year || '—'],
      ['Gauge', s.gauge || '—'],
      ['Price', s.price || '—'],
      ['Items', s.items.join(', ') || '—'],
    ];
    if (_mySet) {
      if (_mySet.condition) details.push(['Condition', _mySet.condition + '/10']);
      if (_mySet.estWorth) details.push(['Est. Worth', _currencySymbol() + parseFloat(_mySet.estWorth).toLocaleString()]);
      if (_mySet.hasSetBox === 'Yes') details.push(['Set Box', '✓ Yes' + (_mySet.boxCondition ? ' (' + _mySet.boxCondition + '/10)' : '')]);
      if (_mySet.notes) details.push(['Notes', _mySet.notes]);
    }
  } else if (type === 'catalog') {
    var c = (window._browseFilteredCats || [])[idx];
    if (!c) return;
    title = c.id;
    subtitle = c.title || '';
    details = [
      ['Year', c.year || '—'],
      ['Type', c.type || '—'],
      ['Has Mailer', c.hasMailer || '—'],
    ];
  } else if (type === 'is') {
    var s2 = (window._browseFilteredIS || [])[idx];
    if (!s2) return;
    title = s2.id;
    subtitle = s2.description || '';
    details = [
      ['Item #', s2.itemNumber || '—'],
      ['Category', s2.category || '—'],
      ['Variations', s2.variations || '—'],
    ];
  } else return;

  var existing = document.getElementById('browse-add-prompt');
  if (existing) existing.remove();
  var overlay = document.createElement('div');
  overlay.id = 'browse-add-prompt';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  bindOverlayClose(overlay, function() { overlay.remove(); });
  var box = document.createElement('div');
  box.className = 'rr-card'; box.style.borderColor = 'rgba(232,64,28,0.4)';
  // Header
  var hdr = document.createElement('div');
  hdr.style.cssText = 'font-family:var(--font-head);font-size:1.05rem;color:var(--t-accent);margin-bottom:0.25rem';
  hdr.textContent = title;
  box.appendChild(hdr);
  if (subtitle) {
    var sub = document.createElement('div');
    sub.style.cssText = 'font-size:0.88rem;color:var(--text-mid);margin-bottom:1rem';
    sub.textContent = subtitle;
    box.appendChild(sub);
  }
  // Detail rows
  details.forEach(function(r) {
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;padding:0.35rem 0;border-bottom:1px solid var(--border)';
    var lbl = document.createElement('div');
    lbl.style.cssText = 'width:100px;font-size:0.78rem;color:var(--text-dim);font-weight:600;flex-shrink:0';
    lbl.textContent = r[0];
    var val = document.createElement('div');
    val.style.cssText = 'font-size:0.82rem;color:var(--text);word-break:break-word';
    val.textContent = r[1];
    row.appendChild(lbl);
    row.appendChild(val);
    box.appendChild(row);
  });
  // Close button
  var closeBtn = document.createElement('button');
  closeBtn.setAttribute('aria-label', 'Close');   // v0.9.2063: a symbol-only button says what it does (a11y.js)
  closeBtn.style.cssText = 'position:absolute;top:0.75rem;right:0.75rem;background:none;border:none;color:var(--text-dim);font-size:1.1rem;cursor:pointer';
  closeBtn.textContent = '✕';
  closeBtn.onclick = function() { overlay.remove(); };
  box.appendChild(closeBtn);
  // Add to Collection button
  var addBtn = document.createElement('button');
  addBtn.className = 'btn btn-primary';
  addBtn.style.cssText = 'margin-top:1.25rem;width:100%;background:var(--accent);border-color:var(--accent);line-height:1.25';
  addBtn.innerHTML = '<span style="display:block;font-size:0.75em;opacity:0.85;font-weight:400;letter-spacing:0.03em">Add to</span><span style="display:block">Collection</span>';
  var _itemNum = '', _itemType = '', _description = '', _year = '', _setOwned = false;
  if (type === 'set') {
    var _s = (window._browseFilteredSets || [])[idx];
    if (_s) { _itemNum = _s.setNum; _itemType = 'Set'; _description = _s.setName || ''; _year = _s.year || ''; }
    // Reuse the entry we already looked up above so we have the key.
    _setOwned = !!_mySetKey;
    if (_setOwned) {
      // Session 116: instead of a non-clickable "✓ In Your Collection"
      // badge, surface a real "View Full Details" button that opens
      // the new generic detail page for this set. Brad wanted the
      // modal preserved (quick-look) AND a path to the full page.
      addBtn.style.cssText = 'margin-top:1.25rem;width:100%;background:rgba(41,128,185,0.1);border:1.5px solid #2980b9;border-radius:10px;padding:0.75rem;line-height:1.25;color:var(--t-link);font-family:var(--font-body);font-size:0.92rem;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:0.5rem';
      addBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>'
        + '<span>View Full Details</span>';
      addBtn._mySetKeyForDetail = _mySetKey;
    }
  } else if (type === 'catalog') {
    var _c = (window._browseFilteredCats || [])[idx];
    if (_c) { _itemNum = _c.id; _itemType = 'Catalog'; _description = _c.title || ''; _year = _c.year || ''; }
  } else if (type === 'is') {
    var _is = (window._browseFilteredIS || [])[idx];
    if (_is) { _itemNum = _is.itemNumber || _is.id; _itemType = 'Instruction Sheet'; _description = _is.description || ''; }
  }
  addBtn.onclick = function() {
    overlay.remove();
    // Sets get their own wizard flow
    if (type === 'set') {
      // Session 116: owned sets — open the new detail page instead
      // of being a dead-end badge.
      if (_setOwned) {
        if (addBtn._mySetKeyForDetail && typeof showNonItemDetailPage === 'function') {
          showNonItemDetailPage('sets', addBtn._mySetKeyForDetail);
        }
        return;
      }
      addSetToCollection(_itemNum, _description);
      return;
    }
    // Catalogs → catalog wizard flow
    if (type === 'catalog') {
      _buildWizardModal();
      var _c2 = (window._browseFilteredCats || [])[idx];
      wizard = {
        step: 0, tab: 'catalogs',
        data: { tab: 'catalogs', itemCategory: 'catalogs',
          cat_type: _c2 ? (_c2.type || '') : '',
          cat_year: _c2 ? (_c2.year || '') : '',
          cat_hasMailer: _c2 ? (_c2.hasMailer || 'No') : 'No',
        },
        steps: getSteps('catalogs'),
        matchedItem: null
      };
      document.getElementById('wizard-modal').classList.add('open');
      document.body.style.overflow = 'hidden';
      // Skip past already-filled steps (type, year, hasMailer)
      var _catAutoSkip = new Set(['cat_type','cat_year','cat_hasMailer']);
      while (wizard.step < wizard.steps.length - 1) {
        var _cs = wizard.steps[wizard.step];
        if (_catAutoSkip.has(_cs.id) && wizard.data[_cs.id]) {
          wizard.step++;
        } else break;
      }
      renderWizardStep();
      return;
    }
    // Instruction Sheets → IS wizard flow
    if (type === 'is') {
      _buildWizardModal();
      var _is2 = (window._browseFilteredIS || [])[idx];
      wizard = {
        step: 0, tab: 'instrsheet',
        data: { tab: 'instrsheet',
          is_sheetNum: _is2 ? (_is2.id || '') : '',
          is_linkedItem: _is2 ? (_is2.itemNumber || '') : '',
        },
        steps: getSteps('instrsheet'),
        matchedItem: null
      };
      document.getElementById('wizard-modal').classList.add('open');
      document.body.style.overflow = 'hidden';
      // Skip past already-filled steps
      var _isAutoSkip = new Set(['is_sheetNum','is_linkedItem']);
      while (wizard.step < wizard.steps.length - 1) {
        var _iss = wizard.steps[wizard.step];
        if (_isAutoSkip.has(_iss.id) && wizard.data[_iss.id]) {
          wizard.step++;
        } else break;
      }
      renderWizardStep();
      return;
    }
    // Try to find in masterData first (regular items)
    var masterIdx = state.masterData.findIndex(function(m) { return m.itemNum === _itemNum; });
    if (masterIdx >= 0) {
      addFromBrowse(masterIdx);
    } else {
      // Pre-fill the wizard with what we know
      _buildWizardModal();
      wizard = {
        step: 0, tab: 'collection',
        data: { tab: 'collection', itemNum: _itemNum, variation: '', itemCategory: 'lionel' },
        steps: getSteps('collection'),
        matchedItem: { itemNum: _itemNum, itemType: _itemType, description: _description, yearProd: _year, roadName: '', variation: '' }
      };
      document.getElementById('wizard-modal').classList.add('open');
      document.body.style.overflow = 'hidden';
      var _hasGrouping2 = (typeof getGroupingOptions === 'function') && getGroupingOptions(_itemNum).length > 0;
      var autoSkip = new Set(['tab', 'itemNum', 'variation', 'itemPicker', 'itemCategory', 'entryMode']);
      if (!_hasGrouping2) autoSkip.add('itemNumGrouping');
      while (wizard.step < wizard.steps.length - 1) {
        var ws = wizard.steps[wizard.step];
        if (autoSkip.has(ws.id) || (ws.skipIf && ws.skipIf(wizard.data))) {
          wizard.step++;
        } else break;
      }
      renderWizardStep();
    }
  };
  box.appendChild(addBtn);
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  if (window.BackStack && BackStack.wire) BackStack.wire(overlay); // v0.9.806 TODO-012: device Back closes this pop-up
}

function addFromBrowse(idx) {
  const item = state.masterData[idx];
  if (!item) return;
  _buildWizardModal();
  // Open the collection wizard with itemNum + variation pre-filled
  // weavercr (review finding 3): a Weaver custom run is saved under the number on
  // its car (rrCustomRunNumber, app.js) — the same number the Add list saves it under
  const _addNum = ((typeof rrCustomRunNumber === 'function') && rrCustomRunNumber(item)) || item.itemNum;
  wizard = { step: 0, tab: 'collection', data: { tab: 'collection', itemNum: _addNum, variation: item.variation || '', itemCategory: 'lionel' }, steps: getSteps('collection'), matchedItem: item };
  document.getElementById('wizard-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
  _rrAddSkipKnown(item);
  renderWizardStep();
}
// Skip all steps before condition — item number, variation, and entry mode are already known.
// But DON'T skip itemNumGrouping if item has grouping options (engine+tender, diesel AA/AB).
// 2026-11-29 (roadnames): one helper — "Add Another Copy" and Duplicate skip the same steps.
function _rrAddSkipKnown(item) {
  const _hasGrouping = (typeof getGroupingOptions === 'function') && getGroupingOptions(item.itemNum).length > 0;
  const autoSkip = new Set(['tab', 'itemNum', 'variation', 'itemPicker', 'itemCategory', 'entryMode']);
  if (!_hasGrouping) autoSkip.add('itemNumGrouping');
  while (wizard.step < wizard.steps.length - 1) {
    const s = wizard.steps[wizard.step];
    if (autoSkip.has(s.id) || (s.skipIf && s.skipIf(wizard.data))) {
      wizard.step++;
    } else {
      break;
    }
  }
}

// ── 2026-11-29 (roadnames — DUPLICATE; PLAN_2026-11-29_ROAD_NAMES_AND_DUPLICATE.md) ──
// Customer Paul Harris: "Please consider the ability to intentionally ADD a
// DUPLICATE entry … then editing the Road Number would be tremendously
// convenient." Duplicate opens the NORMAL Add steps already filled in from one
// copy, so the new copy goes through the ONE existing save (new inventory number,
// its own sheet row, group rules unchanged) — there is no second way to save an item.
//   • a hand-entered copy → the hand-entry steps, landing on Describe with the
//     Road Number empty and the cursor in it ("Copied from No. 40813 …");
//   • a catalog copy → the catalog steps on the copy's OWN row (rrCopyCatalogRow:
//     its saved Row ID first — never looked up by number alone).
// What describes the item comes along, and the purchase details too ([stated]
// Brad 2026-11-29 13:16 CT "yes, he can edit them later if he desires"). What
// belongs to the one physical piece never does: inventory number, photos, Road
// Number, sticker code, error, sale status, group / set, custom columns, command
// IDs. rrDuplicateData is the ONE list (tests read it).
var _rrDupBusy = false;
function rrDuplicateOk(pd) {
  var C = (typeof RR_ADD_PIECE !== 'undefined') ? RR_ADD_PIECE : null;
  var num = String((pd && pd.itemNum) || '').trim();
  return !!(typeof RR_DUPLICATE !== 'undefined' && pd && pd.owned && num && String(pd.inventoryId || '').trim()
    && !(C && C.pieceRe && C.pieceRe.test(num)));
}
function rrDuplicateData(pd, hand) {
  var s = function (v) { return v == null ? '' : String(v); };
  var common = {
    datePurchased: s(pd.datePurchased), purchasedFrom: s(pd.purchasedFrom), priceItem: s(pd.priceItem),
    userEstWorth: s(pd.userEstWorth), location: s(pd.location),
  };
  // review 2026-11-29: Sub Type and Location Detail come along even when their
  // switch in Preferences is off — the save writes only switched-on fields, so the
  // values to keep are NAMED (_dupKeep, read by wizard-save.js _rrUserFieldValues)
  var keep = [];
  if (s(pd.subType).trim()) { common.subType = s(pd.subType); keep.push('subType'); }
  if (s(pd.locationDetail).trim()) { common.locationDetail = s(pd.locationDetail); keep.push('locationDetail'); }
  if (keep.length) common._dupKeep = keep;
  var cleaned = _rrDupTypedNotes(pd.notes, !hand && s(pd.allOriginal) === 'No');
  if (hand) {
    var noNum = (typeof rrNoNumberName === 'function') && rrNoNumberName(s(pd.itemNum), pd);
    return Object.assign(common, {
      itemCategory: 'manual',
      manualManufacturer: s(pd.manufacturer), manualItemNum: noNum ? '' : s(pd.itemNum),
      manualItemType: s(pd.itemType), manualDesc: s(pd.description), manualRoadName: s(pd.roadName),
      manualRoadNumber: '', manualGauge: s(pd.gauge), manualYear: s(pd.yearMade),
      manualCustomName: s(pd.customName),   // review 2026-11-29: his own name comes along (shown on Describe, changeable)
      manualCondition: s(pd.condition), manualHasBox: s(pd.hasBox) === 'Yes' ? 'Yes' : 'No',
      manualBoxCond: s(pd.hasBox) === 'Yes' ? s(pd.boxCond) : '', manualNotes: cleaned.notes,
    });
  }
  // ownwords: words he changed come along WITH their mark (wizard-save.js rrDupOwnFields)
  var own = rrOwnMarks(pd), dupOwn = null;
  if (Object.keys(own).length) {
    dupOwn = { changedFields: rrOwnMarksCell(own) };
    Object.keys(own).forEach(function (k) { dupOwn[k] = s(pd[k]); });
  }
  return Object.assign(common, dupOwn ? { _dupOwn: dupOwn } : {}, {
    condition: s(pd.condition), allOriginal: s(pd.allOriginal), hasBox: s(pd.hasBox), boxCond: s(pd.boxCond),
    priceBox: s(pd.priceBox), notes: cleaned.notes, notOriginalDesc: cleaned.mods, yearMade: s(pd.yearMade),
  });
}
// review 2026-11-29 (rounds 1 + 2): a copy's Notes can hold lines the SAVE wrote
// there — "Part of set … — price on …" (a set piece), "…; Set price on item N" and
// "; non-original tender" (a B unit / tender), "Modifications: …" (a catalog item
// that is not all original, rebuilt from its own box on save). Copied as they are
// they would name a set or a lead item the copy is not part of, or be written twice.
// So only what the collector typed becomes the copy's Notes; on a catalog copy that
// is NOT all original the modifications go back in their own box (`splitMods`) —
// otherwise a "Modifications:" line is kept as the typed text it now is.
function _rrDupTypedNotes(notes, splitMods) {
  var mods = '', typed = [];
  String(notes == null ? '' : notes).split(' | ').forEach(function (seg) {
    var t = String(seg || '').trim();
    if (!t) return;
    if (splitMods) {
      var m = /^Modifications:\s*(.*)$/.exec(t);
      if (m) { if (!mods) mods = m[1].trim(); return; }
    }
    if (/^Part of set\b/.test(t)) return;
    t = t.replace(/(^|;\s*)Set price on item\b.*$/, '').trim();
    if (t) typed.push(t);
  });
  return { notes: typed.join(' | '), mods: mods };
}
function rrDuplicateBtnHtml(pd) {
  if (!rrDuplicateOk(pd)) return '';
  var D = RR_DUPLICATE;
  // review 2026-11-29: the inventory number as it is (escaped for the page) — the tap menu passes it unchanged too
  var inv = (typeof rrJsArg === 'function') ? rrJsArg(String(pd.inventoryId || '')) : String(pd.inventoryId || '').replace(/[^A-Za-z0-9_-]/g, '');
  return '<button id="detail-duplicate" onclick="rrDuplicateStart(\'' + inv + '\')" data-ctip="' + rrEsc(D.tip) + '" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.82rem;cursor:pointer;font-weight:600;display:flex;align-items:center;gap:0.4rem">'
    + '<svg style="flex-shrink:0" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>'
    + rrEsc(D.button) + '</button>';
}
async function rrDuplicateStart(inv) {
  if (_rrDupBusy) return;   // one Duplicate at a time (stability rule 4)
  var D = RR_DUPLICATE;
  _rrDupBusy = true;
  try {
    var key = (typeof _rrAddPieceKeyOf === 'function') ? _rrAddPieceKeyOf(inv) : null;
    var pd = key ? state.personalData[key] : null;
    if (!pd || !rrDuplicateOk(pd)) { if (typeof showToast === 'function') showToast(D.gone, 4000, true); return; }
    var hand = (typeof rrCopyIsUnlinked === 'function') ? rrCopyIsUnlinked(pd) : String(pd.era || '') === 'Manual';
    var row = hand ? null : rrCopyCatalogRow(pd);
    if (!hand && !row) { if (typeof showToast === 'function') showToast(D.noRow, 5000, true); return; }
    var fromNum = (typeof rrNumLabel === 'function') ? rrNumLabel(pd.itemNum, pd) : 'No. ' + pd.itemNum;
    var data = rrDuplicateData(pd, hand);
    await openWizard('collection');
    if (typeof wizard === 'undefined' || !wizard || !document.getElementById('wizard-modal') || !document.getElementById('wizard-modal').classList.contains('open')) return;   // read-only / list off: openWizard said why
    if (hand) {
      Object.assign(wizard.data, data, { _dupFromNum: fromNum, _dupFromInv: String(pd.inventoryId || '') });
      wizard.matchedItem = null;
      wizard.steps = getSteps('collection');
      var at = wizard.steps.findIndex(function (st) { return st.id === 'manualDesc'; });
      wizard.step = at < 0 ? 0 : at;
    } else {
      var addNum = ((typeof rrCustomRunNumber === 'function') && rrCustomRunNumber(row)) || row.itemNum;
      Object.assign(wizard.data, { itemNum: addNum, variation: row.variation || '', itemCategory: 'lionel' }, data,
        { _dupFromNum: fromNum, _dupFromInv: String(pd.inventoryId || '') });
      if (wizard.data._dupOwn) wizard.data._dupOwn._key = rrMasterKeyOf(row);   // ownwords: his words belong to THIS entry only
      wizard.matchedItem = row;
      wizard.steps = getSteps('collection');
      wizard.step = 0;
      _rrAddSkipKnown(row);
      if (typeof showToast === 'function') showToast(D.from.replace('{num}', fromNum), 4500);
    }
    renderWizardStep();
  } finally { _rrDupBusy = false; }
}
if (typeof window !== 'undefined') {
  window.rrDuplicateOk = rrDuplicateOk; window.rrDuplicateData = rrDuplicateData;
  window.rrDuplicateBtnHtml = rrDuplicateBtnHtml; window.rrDuplicateStart = rrDuplicateStart;
}

// ── 2026-12-21 (wanthand, PLAN_2026-12-21_WANT_HAND_ENTRY.md) — MOVE TO WANT LIST ──
// Customer Paul Harris: two Want-list adds landed in My Collection, "Once there, I
// don't see any way of moving it to the Want List." [stated] Brad 18:35 ET "Yes and
// emergency ship it". ONE copy, found by its Inventory ID. Safe order: the Want row
// is written FIRST (rrWantAddRow, wizard-save.js) — then the copy comes off My
// Collection through the ONE remover (one piece, already asked). A removal the sheet
// refuses is SAID: the item is then on both lists, never on neither.
var _rrMoveWantBusy = false;
function rrMoveToWantOk(pd) {
  var num = String((pd && pd.itemNum) || '').trim();
  if (!pd || !pd.owned || !num || !String(pd.inventoryId || '').trim()) return false;
  if (typeof rrIsAppMadeNumber === 'function' && rrIsAppMadeNumber(num)) return false;   // a box / sheet piece, paper codes
  var C = (typeof RR_ADD_PIECE !== 'undefined') ? RR_ADD_PIECE : null;
  if (C && C.pieceRe && C.pieceRe.test(num)) return false;
  // review: a copy in a group (an engine with its tender, an item with its box row)
  // is not offered — moving one piece alone would quietly split the group
  var gid = String(pd.groupId || '').trim();
  if (gid && Object.keys(state.personalData || {}).some(function (k) { var o = state.personalData[k]; return o && o !== pd && o.owned && String(o.groupId || '').trim() === gid; })) return false;
  // review: the QUIET question here (this runs as a page draws); the toasting door is asked on the click
  return typeof RR_WANT_HAND !== 'undefined' && (typeof rrPageAllowed !== 'function' || rrPageAllowed('want'));
}
function rrMoveToWantBtnHtml(pd) {
  if (!rrMoveToWantOk(pd)) return '';
  var W = RR_WANT_HAND;
  var inv = (typeof rrJsArg === 'function') ? rrJsArg(String(pd.inventoryId || '')) : String(pd.inventoryId || '').replace(/[^A-Za-z0-9_-]/g, '');
  return '<button id="detail-move-want" onclick="rrMoveToWant(\'' + inv + '\')" data-ctip="' + rrEsc(W.moveTip) + '" style="padding:0.5rem 0.9rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.82rem;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:0.35rem">'
    + '<svg style="flex-shrink:0" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>'
    + rrEsc(W.moveButton) + '</button>';
}
// The Want entry a copy becomes: a catalog copy → that catalog item (its number,
// variation, maker); a hand-typed copy → an own item, named as the collection names it.
function rrMoveToWantEntry(pd) {
  var hand = (typeof rrCopyIsUnlinked === 'function') ? rrCopyIsUnlinked(pd) : false;
  var mk = String(pd.manufacturer || '').trim();
  if (!hand) {
    if (!mk && typeof rrMakerOf === 'function') { try { mk = rrMakerOf({ row: (typeof rrCopyCatalogRow === 'function') ? rrCopyCatalogRow(pd) : null }) || ''; } catch (e) { mk = ''; } }
    return { own: false, itemNum: String(pd.itemNum || '').trim(), variation: String(pd.variation || '').trim(), manufacturer: mk };
  }
  var num = String(pd.itemNum || '').trim();
  var composed = (typeof _composeItemName === 'function')
    ? _composeItemName({ manufacturer: pd.manufacturer, roadName: pd.roadName, itemType: pd.itemType, roadNumber: pd.roadNumber, description: pd.description, customName: pd.customName })
    : '';
  var storeNum = (num && num !== composed && num.indexOf('\u00B7') < 0) ? num : '';   // a no-number item's "number" is its made-up name
  var name = (typeof rrWantOwnName === 'function')
    ? rrWantOwnName({ customName: pd.customName, roadName: pd.roadName, itemType: pd.itemType, roadNumber: pd.roadNumber, description: pd.description, storeNum: storeNum })
    : (String(pd.description || '').trim() || num);
  if (!name || name === ((RR_WANT_HAND && RR_WANT_HAND.unnamed) || 'Unnamed item')) name = num || name;
  var type = String(pd.itemType || '').trim();
  // review: what the name leaves out (the description, the scale) rides in the Notes
  var notes = (typeof rrWantOwnNotes === 'function') ? rrWantOwnNotes(name, pd.description, pd.gauge, pd.notes) : '';
  return { own: true, itemNum: _rrWantOwnCode(),
           variation: '', manufacturer: mk, name: String(name).slice(0, 200), storeNum: storeNum.slice(0, 30),
           itemType: (typeof _alTypeOk === 'function') ? _alTypeOk(type) : type, notes: notes };
}
async function rrMoveToWant(inv) {
  if (_rrMoveWantBusy) return;   // one move at a time (stability rule 4)
  var W = RR_WANT_HAND;
  var key = (typeof _rrAddPieceKeyOf === 'function') ? _rrAddPieceKeyOf(inv) : (state.personalData[inv] ? inv : null);
  var pd = key ? state.personalData[key] : null;
  if (!pd || !rrMoveToWantOk(pd)) { showToast(W.moveGone, 4000, true); return; }
  if (typeof rrAddAllowed === 'function' && !rrAddAllowed('want')) return;   // the Want list switched off / an archived collection (it says why)
  if (typeof rrStaffGate === 'function' && !rrStaffGate('delete')) return;   // the same door as Remove (TRR Pro staff PINs)
  _rrMoveWantBusy = true;
  try {
    var label = (typeof rrNumLabel === 'function') ? rrNumLabel(pd.itemNum, pd) : ('No. ' + pd.itemNum);
    var ok = false;
    try { ok = await appConfirm(String(W.moveAsk).replace('{item}', label), { ok: W.moveOk }); } catch (eA) { ok = false; }
    if (!ok) return;
    // the copy may have changed while the question was open — found again by its id
    key = (typeof _rrAddPieceKeyOf === 'function') ? _rrAddPieceKeyOf(inv) : (state.personalData[inv] ? inv : null);
    pd = key ? state.personalData[key] : null;
    if (!pd || String(pd.inventoryId || '') !== String(inv) || !rrMoveToWantOk(pd)) { showToast(W.moveGone, 4000, true); return; }
    var ent = rrMoveToWantEntry(pd);
    var have = ent.own ? null : (state.wantData || {})[ent.itemNum + '|' + (ent.variation || '')];
    // review (as addlink): the Want list holds ONE entry per number — another maker's
    // item under this number is said so, never taken for this one (nothing moves)
    if (have && String(have.manufacturer || '').trim() && ent.manufacturer && typeof rrMakerSame === 'function' && !rrMakerSame(have.manufacturer, ent.manufacturer)) {
      showToast(String(W.moveOtherMaker).replace('{maker}', have.manufacturer).replace('{num}', ent.itemNum), 7000, true);
      return;
    }
    var already = !!have;
    if (!already) {
      try {
        await rrWantAddRow({ itemNum: ent.itemNum, variation: ent.variation, manufacturer: ent.manufacturer,
          name: ent.own ? ent.name : '', storeNum: ent.own ? ent.storeNum : '', itemType: ent.own ? ent.itemType : '', notes: ent.notes || '', priority: 'Medium',
          era: (!ent.own && typeof rrWantEraOf === 'function') ? rrWantEraOf(pd) : '' });   // wantline: the copy's catalog line
      } catch (eW) {
        showToast(W.moveFailed, 6000, true);
        return;   // nothing moved: the Want row is not there, so the copy stays
      }
    }
    // Then off My Collection — one piece, already asked. The copy's page leaves
    // the moment it goes (the same hooks as the page's Remove).
    var onPage = (function () { try { var p = document.getElementById('page-itemdetail'); return !!(p && p.classList.contains('active')) && String(window._lastDetailCopyInv || '') === String(inv); } catch (e) { return false; } })();
    var opts = Object.assign(onPage && typeof rrRemoveLeaveNow === 'function' ? rrRemoveLeaveNow() : {}, { scope: 'piece', preConfirmed: true, quiet: true });
    var gone = false;
    try { gone = await removeCollectionItem(pd.itemNum, pd.variation || '', pd.row || 0, pd.inventoryId || '', opts); } catch (eR) { gone = false; }
    try { if (typeof buildUpgradePage === 'function') buildUpgradePage(); } catch (eU) {}
    try { if (typeof buildDashboard === 'function') buildDashboard(); } catch (eD) {}
    if (gone) showToast(String(already ? W.movedAlready : W.moved).replace('{item}', label), 4000);
    else showToast(String(W.moveKept).replace('{item}', label), 8000, true);
  } finally {
    _rrMoveWantBusy = false;
  }
}
if (typeof window !== 'undefined') {
  window.rrMoveToWantOk = rrMoveToWantOk; window.rrMoveToWantBtnHtml = rrMoveToWantBtnHtml;
  window.rrMoveToWantEntry = rrMoveToWantEntry; window.rrMoveToWant = rrMoveToWant;
}

// ── v0.9.1764: THE ITEM POP-UP IS GONE (about 540 lines) ─────────────
// Brad, after the copy-identity audit: "Delete it, send Edit to the detail
// page."
//
// What lived here: _buildItemModal, openItem, fillItemFromBoxRow, closeModal,
// closeModalOnOverlay, setStatus, _saveItemWrites and saveItem — a second,
// older editing screen for a catalog row.
//
// TWO reasons it went, and they were both accidents.
//
// 1. Its SAVE was the 6-24177 bug in a screen the v1761 sweep never looked at.
//    It found the owned copy with findPDKey — number and variation only — and
//    then REPLACED THAT WHOLE ROW. With two copies of an item that overwrites
//    the first one's condition, price paid, notes and photo link with whatever
//    the pop-up held. personalWriteRow's identity check could not have helped:
//    it confirms the row still IS that copy, and it was; the wrong copy had
//    been chosen upstream. Exactly the shape that cost Brad his 6-24177.
//
// 2. It could not actually be opened. Its only door was wizard.js's
//    _scEditItem, which passed a personal-data KEY where openItem wanted a
//    CATALOG INDEX; openItem had no guard, so it built its pop-up, put it on
//    screen, then threw on .itemNum of an undefined item. So the bug above was
//    unreachable only by luck, and the button was dead.
//
// Deleting beat repairing: the detail page already does this job and, since
// v1761, always knows which copy it is on. Keeping a second editing screen
// alive meant keeping a second place for "which copy?" to be answered wrongly.
// Same call as addPhotosFromCollection in v1761 — remove the gun, don't
// disarm it.
//
// Verified self-contained before cutting: state.currentItem, _saveItemBusy and
// _pendingWantPartner were read nowhere else; the DOM ids were referenced only
// here (index.html's mention was a comment); and modal-item-num / modal-title
// are CSS CLASS names shared by wizard.js and maintenance.js, so app.css keeps
// them. addFromBrowse (above) and addItemToWantList (below) are not part of
// this and stay.

// ── v0.9.1449 (Brad): "we need a button to add it to our want list." The
// catalog's Do-you-own-it prompt could file an item into the collection but
// not onto the Want List — the want wizard existed, this prompt just had no
// door into it. Opens it pre-filled with this exact row (number, variation,
// matched item) and lands straight on the priority question — the same
// shape addSetToWantList has used for sets all along.
function addItemToWantList(idx) {
  const item = state.masterData[idx];
  if (!item) return;
  // v0.9.1451 (Brad: "want list button is there, but doesn't fire"): the
  // wizard's modal is built lazily by _buildWizardModal() — openWizard always
  // calls it, this door didn't, so with no wizard opened earlier in the
  // session there was nothing to open. Same offline/read-only guards as
  // openWizard, for the same reasons.
  // v0.9.1599: want-list adds work offline — the write records to the outbox.
  if (window._readOnlyMode) { if (typeof rrReadOnlyToast === 'function') rrReadOnlyToast(); return; }   // v0.9.1900: one wording
  if (typeof _buildWizardModal === 'function') _buildWizardModal();
  const _activePg = document.querySelector('.page.active');
  const _returnPage = window._rrLastPage || (_activePg ? _activePg.id.replace('page-', '') : 'browse');
  wizard = {
    step: 0, tab: 'want',
    data: {
      tab: 'want',
      itemNum: item.itemNum,
      variation: item.variation || '',
      _itemGrouping: 'single',
      _returnPage: _returnPage
    },
    steps: [],
    matchedItem: item
  };
  wizard.steps = getSteps('want');
  // The row IS the identification — skip the steps that would re-ask it.
  const autoSkip = new Set(['itemNumGrouping', 'itemPicker', 'variation', 'tenderMatch']);
  while (wizard.step < wizard.steps.length) {
    const curStep = wizard.steps[wizard.step];
    if (!autoSkip.has(curStep.id)) break;
    wizard.step++;
  }
  document.getElementById('wizard-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
  renderWizardStep();
}

function _checkWantPartners(itemNum, variation, priority, maxPrice, notes, mfr) {
  const num = normalizeItemNum(itemNum);
  const isLoco   = isLocomotive(num);
  const isTnd    = isTender(num);
  const bUnit    = getBUnit(num);          // diesel A-unit: returns "XXXC" or null
  const aUnit    = getAUnit(num);          // diesel B-unit / dummy A: the powered A, or null
  // v0.9.1840 (roadmap 4.26 — "engine A → engine B → engine A"): the engine's
  // SECOND A unit comes along with its B unit (Lionel's 2343T beside 2343C; MTH's
  // "A Unit (Non-Powered)" beside the "B-Unit"), and a B unit or dummy A offers
  // EVERY powered A it pairs with — MTH sells one AA set under -0 / -1 / -2
  // (rail and control variants) and the B unit fits all three. Both come from
  // the partner map, which learned MTH families in this release.
  const dummyA   = (typeof getADummyPartner === 'function') ? getADummyPartner(num) : null;
  const aUnits   = (typeof getAUnits === 'function') ? getAUnits(num) : (aUnit ? [aUnit] : []);
  // the maker the want was saved with is the lookup hint for its partners'
  // catalog rows (their words on the pop-up, their brand on the sheet) — never
  // a number-only lookup, which is how a 20-2050-3 could land on another maker
  // wantline (2026-12-29): and the lead Want's catalog line, when it names one —
  // its partners are looked up in that line and recorded in it
  const _wpLead = (state.wantData || {})[String(itemNum || '') + '|' + String(variation || '')] || null;
  const _wpLeadEra = String((_wpLead && _wpLead.era) || '');
  const _hint = (mfr || _wpLeadEra) ? Object.assign(mfr ? { manufacturer: mfr } : {}, _wpLeadEra ? { era: _wpLeadEra } : {}) : null;
  const _rowOf = (n) => { try { return (typeof findMaster === 'function') ? findMaster(n, '', _hint) : null; } catch (e) { return null; } };
  const _words = (n) => {
    const r = _rowOf(n);
    // v0.9.1841: the MTH tabs spell the road name with entities ("Baltimore
    // &amp; Ohio") while the description has the plain "&", so the road never
    // matched and the line prefix behind it stayed — the variant words that tell
    // 20-2050-0 / -1 / -2 apart were the part cut off. Decode, then strip.
    const _plain = (x) => String(x || '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
    let d = _plain(r && r.description);
    const road = _plain(r && r.roadName);
    if (road && d.toLowerCase().indexOf(road.toLowerCase()) === 0) d = d.slice(road.length).replace(/^[\s,\-–]+/, '');
    d = d.replace(/^(?:O|HO|S|G|N)\s+(?:Scale|Gauge)\s+(?:Premier|RailKing|Rail King|Imperial|Tinplate)?\s*/i, '');   // MTH's line prefix ("O Scale Premier") says nothing about the piece
    return d.length > 72 ? d.slice(0, 69).replace(/\s+\S*$/, '') + '…' : d;
  };

  // ── v0.9.1740 (Brad, 2026-09-13): "so i added an engine from the companion
  // checker. it said this engine matches the tender you have in your
  // collection. i added the engine and got this screen. We need this screen
  // if we add an engine with no tender by itself, but if we add the engine
  // to match a tender we already have, we don't need this screen."
  // This prompt only ever asked the WANT LIST whether a partner was spoken
  // for — never the collection — so the tender he already owns was offered
  // back to him as something to go looking for. If ANY partner is already
  // in the collection, the pair is complete and there is nothing to ask.
  // Spelling rules are the Companion Suggester's (_ccCanon): the dash before
  // a unit letter is optional (2343C = 2343-C) and the catalog's trailing T
  // is the app's D; a bare anchor (2343) is owned as 2343 OR 2343-P — but a
  // bare 2466 engine is NOT a 2466T tender.
  const _wpCanon = (n) => {
    // v0.9.1842: an owned dummy A is filed as the catalog's T number PLUS the
    // app's -D ("2343T-D" — seen in Brad's own collection); a B unit can arrive
    // as "2343C-P" the same way. Fold that second suffix away first, or the
    // owned 2343T-D never matches the 2343T the pop-up is about to offer.
    const s = normalizeItemNum(n).toUpperCase().replace(/([TC])-?[DP]$/, '$1');
    const m = s.match(/^(.+?\d)-?([PDTC])$/);
    return m ? { key: m[1] + (m[2] === 'T' ? 'D' : m[2]), base: m[1], unit: m[2] === 'T' ? 'D' : m[2] } : { key: s, base: s, unit: '' };
  };
  const _wpOwnedKeys = new Set(), _wpOwnedPoweredBases = new Set();
  Object.values(state.personalData || {}).forEach(pd => {
    if (!pd || !pd.owned || !pd.itemNum) return;
    const c = _wpCanon(pd.itemNum);
    _wpOwnedKeys.add(c.key);
    if (c.unit === '' || c.unit === 'P') _wpOwnedPoweredBases.add(c.base);
  });
  const _wpOwned = (n) => {
    const c = _wpCanon(n);
    if (c.unit === 'P') return _wpOwnedKeys.has(c.key) || _wpOwnedKeys.has(c.base);
    if (c.unit) return _wpOwnedKeys.has(c.key);
    return _wpOwnedKeys.has(c.key) || _wpOwnedPoweredBases.has(c.key);
  };

  // Build list of candidates (skip any already on Want List)
  let candidates = []; // [{ itemNum, label }]
  let partners = [];   // every partner this number has, owned or not

  if (isLoco) {
    partners = getMatchingTenders(num);
    partners.forEach(t => {
      if (!state.wantData[t + '|']) candidates.push({ itemNum: t, label: t + ' (tender)' });
    });
  } else if (isTnd) {
    partners = getMatchingLocos(num);
    partners.forEach(l => {
      if (!state.wantData[l + '|']) candidates.push({ itemNum: l, label: l + ' (locomotive)' });
    });
  } else if (bUnit || dummyA) {
    // an A unit (or an MTH AA / AB set): its B unit and its second A, whichever exist
    partners = [bUnit, dummyA].filter(Boolean);
    const _w = (n) => { const w = _words(n); return w ? ' — ' + w : ''; };
    if (bUnit && !state.wantData[bUnit + '|']) candidates.push({ itemNum: bUnit, label: bUnit + ' (B unit' + _w(bUnit) + ')' });
    if (dummyA && !state.wantData[dummyA + '|']) candidates.push({ itemNum: dummyA, label: dummyA + ' (second A unit, non-powered' + _w(dummyA) + ')' });
  } else if (aUnits.length) {
    // a B unit or a dummy A: every powered A it pairs with (one for Lionel; MTH may sell the AA set in three variants)
    partners = aUnits.slice();
    const _w = (n) => { const w = _words(n); return w ? ' — ' + w : ''; };
    partners.forEach(a => {
      if (!state.wantData[a + '|']) candidates.push({ itemNum: a, label: a + ' (A unit' + (partners.length > 1 ? _w(a) : '') + ')' });
    });
  }

  if (partners.some(_wpOwned)) return;   // v0.9.1740: a partner is already in the collection — the pair is complete
  if (!candidates.length) return; // Nothing to offer

  // Build modal
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:9200;display:flex;align-items:center;justify-content:center;padding:1rem';

  const isLocoOrTender = isLoco || isTnd;
  const promptText = isLoco
    ? 'This locomotive has matching tenders. Add any to your Want List?'
    : isTnd
      ? 'This tender fits these locomotives. Add any to your Want List?'
      : (bUnit && dummyA)
        ? 'This is an A unit — do you also want the B unit and the second A unit?'
        : bUnit
          ? 'This is an A unit — do you also want the B unit?'
          : dummyA
            ? 'This is an A unit — do you also want the second A unit?'
            : (aUnits.length > 1)
              ? 'This unit pairs with an A unit MTH sold in more than one version — pick the one you want:'
              : 'This is a B unit — do you also want the A unit?';

  const checkboxRows = candidates.map((c, i) => `
    <label style="display:flex;align-items:center;gap:0.6rem;padding:0.5rem 0.6rem;border-radius:7px;background:var(--surface2);cursor:pointer;margin-bottom:0.4rem">
      <input type="checkbox" id="wpc-${i}" checked style="width:16px;height:16px;accent-color:var(--accent);cursor:pointer">
      <span style="font-family:var(--font-mono);font-weight:600;color:var(--t-accent)">${c.itemNum}</span>
      <span style="font-size:0.78rem;color:var(--text-dim)">${c.label.replace(c.itemNum + ' ', '')}</span>
    </label>`).join('');

  overlay.innerHTML = `
    <div class="rr-card" style="border-color:var(--accent3)">
      <div style="font-size:0.72rem;font-weight:700;letter-spacing:0.1em;color:var(--accent3);text-transform:uppercase;margin-bottom:0.5rem">Add Partner(s) to Want List?</div>
      <div style="font-size:0.9rem;color:var(--text-mid);margin-bottom:1rem;line-height:1.4">${promptText}</div>
      <div style="margin-bottom:1rem">${checkboxRows}</div>
      <div style="display:flex;gap:0.5rem;justify-content:flex-end">
        <button id="wpc-skip" style="padding:0.45rem 1rem;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--text-dim);font-family:var(--font-body);font-size:0.82rem;cursor:pointer">Skip</button>
        <button id="wpc-add" style="padding:0.45rem 1.1rem;border-radius:7px;border:none;background:var(--accent3);color:#fff;font-family:var(--font-body);font-size:0.82rem;font-weight:600;cursor:pointer">Add Selected</button>
      </div>
    </div>`;

  document.body.appendChild(overlay);
  if (window.BackStack && BackStack.wire) BackStack.wire(overlay); // v0.9.806 TODO-012: device Back closes this pop-up

  overlay.querySelector('#wpc-skip').onclick = () => overlay.remove();
  overlay.querySelector('#wpc-add').onclick = async () => {
    const selected = candidates.filter((c, i) => {
      const cb = overlay.querySelector('#wpc-' + i);
      return cb && cb.checked;
    });
    overlay.remove();
    if (!selected.length) return;
    let added = 0;
    const _wpFailed = []; let _wpErr = null;   // v0.9.2048 (C17)
    for (const c of selected) {
      try {
        // v0.9.1840: the partner's own catalog row (found with the want's maker as
        // the hint) names its brand; the number-only lookup is only the fallback
        const _pRow = _rowOf(c.itemNum);
        const row = [c.itemNum, '', priority || 'Medium', maxPrice || '', notes || '', rrMakerOf({ row: _pRow, chosen: mfr })];
        // Want-Upgrade combined: append partner 9-col row with List Type='Want'.
        // wantline: the partner's own catalog line, else the lead's
        // review #4: the partner's row counts only when it is this number in the lead's
        // line or by the want's maker — a fallback to another maker's row records nothing of it
        const _wpRowEra = (typeof rrWantEraOf === 'function') ? rrWantEraOf(_pRow) : '';
        const _wpRowOk = !!(_pRow && _wpRowEra && (_wpRowEra === _wpLeadEra
          || (mfr && typeof rrMakerSame === 'function' && typeof rrMakerOf === 'function'
              && String(rrMakerOf({ row: _pRow }) || '').trim() && rrMakerSame(rrMakerOf({ row: _pRow }), mfr))));   // review R2: a blank maker never counts as a match
        const _wpEra = (_wpRowOk ? _wpRowEra : '') || _wpLeadEra;
        const _wuPartnerRow = (typeof rrWuFullRow === 'function')
          ? rrWuFullRow([row[0], row[1], 'Want', row[2], row[3], '', '', row[4], row[5]], _wpEra)
          : [row[0], row[1], 'Want', row[2], row[3], '', '', row[4], row[5]];
        const _wuPartnerApRow = (await sheetsAppend(state.personalSheetId, rrWuAppendRange(), [_wuPartnerRow])) || 0;   // v0.9.1196
        // Bugfix 2026-04-14: optimistically add partner to state.wantData so the
        // Want List table shows the new partners immediately instead of waiting
        // for the 1.2s refresh. Session 102 observed partners not appearing.
        const pKey = `${c.itemNum}|`;
        if (!state.wantData[pKey]) {
          state.wantData[pKey] = {
            row: _wuPartnerApRow,   // v0.9.1196: the REAL row from the append
            itemNum: c.itemNum,
            variation: '',
            priority: priority || 'Medium',
            expectedPrice: maxPrice || '',
            notes: notes || '',
            era: _wpEra,   // wantline
          };
        }
        added++;
      } catch(e) { _wpFailed.push(c.itemNum); _wpErr = e; console.warn('[WantPartner] Failed to add', c.itemNum, e); }
    }
    // v0.9.2048 (C17): a partner that did not save is SAID (it was console-only; if every one
    // failed, nothing showed at all). Told first, so the "Added" message below carries it too.
    if (_wpFailed.length) rrSaveMissed(_wpErr, 'the Want List entry for ' + _wpFailed.join(', '));
    if (added) {
      _cachePersonalData();
      showToast('✓ Added ' + added + ' partner' + (added > 1 ? 's' : '') + ' to Want List');
      // Render immediately with the optimistic state, then refresh from server
      try { buildWantPage(); } catch(e) {}
      try { buildDashboard(); } catch(e) {}
      setTimeout(async () => {
        await loadPersonalData();
        buildWantPage();
        buildDashboard();
      }, 1200);
    }
  };
}





// ══ v0.9.1492 (Brad: "need a way to edit the want list items, and the for
// sale price") ═══════════════════════════════════════════════════════════
// One tiny overlay, two savers. Both write through rrVerifiedRowUpdate —
// the same moved-row guard every other sheet write uses (v1292 lesson:
// nine columns at a remembered row number, unguarded, is how entries get
// silently overwritten).
function _rrMiniEdit(title, fields, onSave) {
  var old = document.getElementById('rr-mini-edit'); if (old) old.remove();
  var d = document.createElement('div');
  d.id = 'rr-mini-edit';
  d.style.cssText = 'position:fixed;inset:0;z-index:100010;background:rgba(0,0,0,0.65);display:flex;align-items:center;justify-content:center;padding:1rem';
  var inner = '<div class="rr-card" style="min-width:280px;max-width:360px;color:var(--text);font-family:var(--font-body)">'
    + '<div style="font-family:var(--font-head);font-size:1rem;font-weight:700;margin-bottom:0.7rem">' + String(title).replace(/</g, '&lt;') + '</div>';
  fields.forEach(function (f) {
    inner += '<label style="display:block;font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:0.2rem">' + f.label + '</label>';
    if (f.type === 'select') {
      inner += '<select id="rrme-' + f.key + '" style="width:100%;padding:0.55rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);margin-bottom:0.6rem">'
        + f.options.map(function (o) { return '<option value="' + o + '"' + (String(f.value) === o ? ' selected' : '') + '>' + o + '</option>'; }).join('')
        + '</select>';
    } else {
      inner += '<input id="rrme-' + f.key + '" type="number" ' + (f.min != null ? 'min="' + f.min + '" max="' + f.max + '"' : 'min="0" step="0.01"') + ' value="' + String(f.value == null ? '' : f.value).replace(/"/g, '') + '" style="width:100%;box-sizing:border-box;padding:0.55rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);margin-bottom:0.6rem">';
    }
  });
  inner += '<div style="display:flex;gap:0.5rem;margin-top:0.3rem">'
    + '<button id="rrme-cancel" style="flex:1;padding:0.6rem;border-radius:8px;border:1.5px solid var(--border);background:none;color:var(--text-mid);cursor:pointer;font-family:var(--font-body)">Cancel</button>'
    + '<button id="rrme-save" style="flex:2;padding:0.6rem;border-radius:8px;border:none;background:var(--accent);color:#fff;font-weight:700;cursor:pointer;font-family:var(--font-body)">Save</button>'
    + '</div></div>';
  d.innerHTML = inner;
  document.body.appendChild(d);
  rrDismissGuard(d);   // v0.9.1785: a stray backdrop click must not discard typed work
  document.getElementById('rrme-cancel').onclick = function () { d.remove(); };
  document.getElementById('rrme-save').onclick = function () {
    var vals = {};
    fields.forEach(function (f) { var el = document.getElementById('rrme-' + f.key); vals[f.key] = el ? el.value : ''; });
    var btn = document.getElementById('rrme-save');
    btn.disabled = true; btn.textContent = 'Saving\u2026';
    Promise.resolve(onSave(vals)).then(function (ok) {
      if (ok !== false) d.remove();
      else { btn.disabled = false; btn.textContent = 'Save'; }
    }).catch(function () { btn.disabled = false; btn.textContent = 'Save'; });
  };
}

window._wantEditOpen = function () {
  var u = window._wantEditCur;
  if (!u || !u.row) { showToast('Could not find this want entry \u2014 refresh and try again', 3000, true); return; }
  _rrMiniEdit('Edit want details \u2014 ' + (u.itemNum || ''), [
    { key: 'cond', label: 'Condition target (1-10)', value: u.targetCondition || '', min: 1, max: 10 },
    { key: 'pri', label: 'Priority', type: 'select', options: ['High', 'Medium', 'Low'], value: u.priority || 'Medium' },
    { key: 'price', label: 'Max price ($)', value: (u.expectedPrice || u.maxPrice || '') },
  ], async function (v) {
    // Cols (comment at the transfer writer): A Item, B Var, C List Type,
    // D Priority, E Target Price, F Target Condition, G Upgrading Inv ID
    // (PRESERVED), H Notes, I Manufacturer.
    var row = [u.itemNum || '', u.variation || '', u.listType || 'Want',
      v.pri || 'Medium', v.price || '', v.cond || '',
      u.inventoryId || u.upgradingInventoryId || '', u.notes || '', String(u.manufacturer || '')];   // blank stays blank (2026-11-03)
    var okW = await rrVerifiedRowUpdate(state.personalSheetId, 'Want-Upgrade List', u.row,
      rrWuRowRange(u.row), [row],
      { num: u.itemNum || '', invId: u.inventoryId || '' }, 'Want list');
    if (!okW) return false;
    u.priority = v.pri; u.targetCondition = v.cond;
    u.expectedPrice = v.price; u.maxPrice = v.price;
    showToast('\u2713 Want details saved', 2200);
    try { if (typeof _wantViewDetail === 'function') _wantViewDetail(u.itemNum, u.variation || ''); } catch (e) {}
    return true;
  });
};

window._fsEditPrice = function () {
  var fs = window._fsEditCur;
  if (!fs || !fs.row) { showToast('Could not find this sale listing \u2014 refresh and try again', 3000, true); return; }
  _rrMiniEdit('Edit asking price \u2014 ' + (fs.itemNum || ''), [
    { key: 'price', label: 'Asking price ($)', value: fs.askingPrice || '' },
  ], async function (v) {
    var p = parseFloat(v.price);
    if (!p || p <= 0) { showToast('Enter a price above 0', 2500, true); return false; }
    // Cols A:J — same shape the variation-sync writer uses.
    var row = [fs.itemNum || '', fs.variation || '', fs.condition || '', String(p),
      fs.dateListed || '', fs.notes || '', fs.originalPrice || '', fs.estWorth || '',
      fs.inventoryId || '', fs.manufacturer || ''];
    var okF = await rrVerifiedRowUpdate(state.personalSheetId, 'For Sale', fs.row,
      'For Sale!A' + fs.row + ':J' + fs.row, [row],
      { num: fs.itemNum || '', invId: fs.inventoryId || '' }, 'For Sale list');
    if (!okF) return false;
    fs.askingPrice = String(p);
    var sp = document.getElementById('fs-price-span');
    if (sp) sp.textContent = _currencySymbol() + p.toLocaleString();
    showToast('\u2713 Asking price updated', 2200);
    return true;
  });
};


// ═══════════════════════════════════════════════════════════════
// THE ONE WAY A PHOTO OPENS (photoview, 2026-11-11) — words in config.js
// RR_PHOTO_VIEW, the why there too. No photo on screen is a link to
// drive.google.com any more: on Android that link leaves the app for the
// Google Drive app and its "Select an account" box.
//   rrPhotoLinkAttrs(id, name) — the attributes for a photo's <a> built as text
//   rrPhotoLinkWire(a, id, name) — the same for an <a> built as an element
//   rrPhotoTap(ev, a)          — the tap
//   rrPhotoView(id, name, fromImg) — the viewer: the picture, its name, Close,
//                                and "Open in Google Drive" as its own button.
// The viewer is a pop-up like any other: rrDismissGuard registers it with the
// back stack, so the phone's Back closes it and a tap beside the picture does
// nothing.
// ═══════════════════════════════════════════════════════════════
function rrPhotoLinkAttrs(id, name) {
  var e = (typeof rrEsc === 'function') ? rrEsc : function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  return 'href="#" role="button" data-rrphoto="' + e(id || '') + '" data-rrphoto-name="' + e(name || '') + '" onclick="return rrPhotoTap(event,this)"';
}
function rrPhotoLinkWire(a, id, name) {
  if (!a) return;
  a.removeAttribute('target'); a.removeAttribute('rel');
  a.setAttribute('href', '#'); a.setAttribute('role', 'button');
  a.setAttribute('data-rrphoto', id || ''); a.setAttribute('data-rrphoto-name', name || '');
  a.onclick = function (ev) { return rrPhotoTap(ev, a); };
}
function rrPhotoTap(ev, a) {
  try { if (ev) { ev.preventDefault(); ev.stopPropagation(); } } catch (e) {}
  try {
    var id = a && a.getAttribute('data-rrphoto');
    if (id) rrPhotoView(id, a.getAttribute('data-rrphoto-name') || '', a.querySelector ? a.querySelector('img') : null);
  } catch (e2) { console.warn('[photo view]', e2); }
  return false;
}
function rrPhotoView(fileId, name, fromImg) {
  if (!fileId) return;
  var C = (typeof RR_PHOTO_VIEW !== 'undefined') ? RR_PHOTO_VIEW : {};
  var old = document.getElementById('rr-photo-view'); if (old) old.remove();
  var ov = document.createElement('div');
  ov.id = 'rr-photo-view';
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  ov.style.cssText = 'position:fixed;inset:0;z-index:' + (C.z || 9999) + ';background:#0a0c10;display:flex;flex-direction:column;'
    + 'padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) var(--rr-safe-b,0px) env(safe-area-inset-left,0)';   // the home bar's room is ONE setting (app.css --rr-safe-b)
  var bar = document.createElement('div');
  bar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:0.6rem;padding:0.55rem 0.7rem 0.3rem;flex:0 0 auto';
  var title = document.createElement('div');
  title.className = 'rr-photo-view-name';
  title.style.cssText = 'flex:0 0 auto;padding:0 0.8rem 0.5rem;color:#fff;font-family:var(--font-head);font-size:0.8rem;letter-spacing:0.05em;text-transform:uppercase;text-align:center;overflow-wrap:anywhere';
  title.textContent = String(name || '').replace(/\.[^.]+$/, '').replace(/^\d{2}· /, '');
  var drive = document.createElement('a');
  drive.className = 'rr-photo-view-drive';
  drive.href = 'https://drive.google.com/file/d/' + encodeURIComponent(fileId) + '/view';
  drive.target = '_blank'; drive.rel = 'noopener';
  drive.textContent = (C.drive || 'Open in Google Drive') + ' ↗';
  drive.style.cssText = 'flex:0 0 auto;color:#cfd6e0;font-family:var(--font-body);font-size:0.82rem;text-decoration:underline;padding:0.7rem 0.3rem;white-space:nowrap';
  var close = function () { try { ov.remove(); } catch (e) {} };
  var x = document.createElement('button');
  x.className = 'rr-photo-view-close rr-tap-wide';
  x.type = 'button';
  x.textContent = '✕ ' + (C.close || 'Close');
  x.setAttribute('aria-label', C.close || 'Close');
  x.style.cssText = 'flex:0 0 auto;min-height:44px;padding:0 0.9rem;border-radius:10px;border:1.5px solid rgba(255,255,255,0.55);background:rgba(255,255,255,0.08);color:#fff;font-family:var(--font-body);font-size:0.9rem;font-weight:600;cursor:pointer;white-space:nowrap';
  x.onclick = function (ev) { ev.preventDefault(); ev.stopPropagation(); close(); };
  bar.appendChild(drive); bar.appendChild(x);
  var stage = document.createElement('div');
  stage.style.cssText = 'flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;padding:0 0.4rem 0.4rem;position:relative';
  var img = document.createElement('img');
  img.className = 'rr-photo-view-img';
  img.alt = title.textContent || C.alt || 'Photo';
  img.draggable = false;
  img.style.cssText = 'max-width:100%;max-height:100%;object-fit:contain;display:block;border-radius:6px';
  var note = document.createElement('div');
  note.className = 'rr-photo-view-note';
  note.style.cssText = 'position:absolute;left:0;right:0;bottom:0.7rem;text-align:center;color:#cfd6e0;font-family:var(--font-body);font-size:0.75rem;pointer-events:none';
  note.textContent = C.loading || '';
  stage.appendChild(img); stage.appendChild(note);
  ov.appendChild(bar); ov.appendChild(title); ov.appendChild(stage);
  // What is already on screen shows at once; the full picture replaces it when
  // it arrives (the same signed-in fetch the thumbnails fall back to; offline,
  // the copy saved on this device).
  try { if (fromImg && fromImg.src) img.src = fromImg.src; } catch (e0) {}
  try {
    var big = new Image();
    big.onload = function () { if (ov.isConnected) { img.src = big.src; note.textContent = ''; } };
    big.onerror = function () { note.textContent = ''; };
    if (typeof _loadDriveThumbFull === 'function') {
      Promise.resolve(_loadDriveThumbFull(fileId, big, null)).then(function () { if (!big.src) note.textContent = ''; }, function () { note.textContent = ''; });
    } else note.textContent = '';
  } catch (e1) { note.textContent = ''; }
  document.body.appendChild(ov);
  if (typeof window.rrDismissGuard === 'function') window.rrDismissGuard(ov, close);
  try { x.focus({ preventScroll: true }); } catch (e2) {}
}
if (typeof window !== 'undefined') {
  window.rrPhotoLinkAttrs = rrPhotoLinkAttrs; window.rrPhotoLinkWire = rrPhotoLinkWire;
  window.rrPhotoTap = rrPhotoTap; window.rrPhotoView = rrPhotoView;
}
