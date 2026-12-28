// ═══════════════════════════════════════════════════════════════
//  stock-photos.js — STOCK PHOTOS (v0.9.1682, Session 90, 2026-09-05)
//
//  Brad: "if a user uploads a bunch of items in a box, how can we get the
//  manufacturer's stock picture to show up for them … hit this button and
//  it goes through their collection, finds items that don't have pictures
//  (or just a picture of the box), finds the stock photo on the
//  manufacturer site and pastes it to their item row. It should say
//  'stock photo from manufacturer.com' on the photo." Then: "user can
//  select row items to use stock photos." No AI.
//
//  Spec: TheRailRoster/STOCK_PHOTOS_SPEC_2026-09-05.md. The rules:
//    · LINK, NEVER COPY. The maker's own hosted picture is shown with a
//      permanent STOCK PHOTO banner; no file ever enters the user's Drive.
//      (Session 85 ruling: no copied catalog photos; a stock image must
//      carry a visible label; sellers must never pass one off as theirs.)
//    · The user picks the rows. Nothing attaches until a row is ticked.
//    · Stock photos are drawn ONLY where this file is asked to draw them:
//      the item page and the My Collection thumbnails. For Sale, share
//      cards, sale sheets and reports never see them — they read Drive,
//      and there is nothing in Drive.
//    · Its OWN switch since 2026-12-11 (toolboxgo, [stated] Brad "the stock photos button is
//      its own thing"): rrFeatureOn(RR_TOOLBOX.stockFeature) — the owners always, anyone else
//      only by a features-tab row. NOT the Toolbox's switch (which opened to everyone).
//    · No list to maintain: current Lionel photos follow a measured URL
//      rule; everything else comes from the catalog row's Image URL
//      column, which the crawls fill.
// ═══════════════════════════════════════════════════════════════
(function () {
  'use strict';

  var STOCK = {
    // THE Lionel rule (measured live 2026-09-05): the SKU with everything but
    // digits removed, -01.jpg, on lionelstore.com. 6-84631 → 684631-01.jpg,
    // 2333118 → 2333118-01.jpg, 0-27-6-65020 → 665020-01.jpg. The master
    // stores most 6- items WITHOUT the prefix (84631, 11000 — 8,480 rows) and
    // some with it (6-11155 — 5,115 rows); a bare 5-digit number is the 6-
    // family, so it gets its 6 back (84631-01.jpg was measured as a miss;
    // 684631-01.jpg loads). Retired products are not on the store at all —
    // those arrive through the Image URL column.
    lionelStore: function (sku) {
      var d = String(sku == null ? '' : sku).replace(/[^0-9]/g, '');
      if (d.length === 5) d = '6' + d;
      return d ? 'https://www.lionelstore.com/LionelStore-Product-Images/' + d + '-01.jpg' : '';
    },
    lionelEras: { mpc: 1, mod_ho: 1, mod_s: 1 },   // modern Lionel — where the rule applies
    // THE MTH rule (measured live 2026-09-14, 287 of 300 random items across
    // O / HO / G / S / Tinplate loaded): the item number exactly as MTH prints
    // it, .jpg, on their CloudFront image host. 30-1185-1 → 30-1185-1.jpg,
    // 80-2181-1 → 80-2181-1.jpg. The 13 misses had no product picture on
    // mthtrains.com either, so a miss here means MTH never posted one.
    mthStore: function (sku) {
      var n = String(sku == null ? '' : sku).trim();
      return n ? 'https://d2frr7198pxftr.cloudfront.net/production/public/product_images/' + encodeURIComponent(n) + '.jpg' : '';
    },
    mthEras: { mth_o: 1, mth_ho: 1, mth_s: 1, mth_tinplate: 1, mth_g: 1 },   // every MTH tab
    field: 'stockPhotoLink',                        // the personal-sheet column (PERSONAL_SCHEMA, at the END)
    banner: 'STOCK PHOTO',
    probeMs: 9000,
  };

  function _gate() {
    try {
      var f = (typeof RR_TOOLBOX !== 'undefined' && RR_TOOLBOX.stockFeature) || 'stockphotos';
      return typeof window.rrFeatureOn === 'function' && window.rrFeatureOn(f);   // refuses in recording mode too
    } catch (e) { return false; }
  }
  window.rrStockPhotosOn = _gate;   // tools.js draws the Collection Tools card on this
  function _esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function _domain(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function _era(pd) { try { return (typeof _itemEraKey === 'function') ? _itemEraKey(pd) : (pd._era || pd.era || null); } catch (e) { return null; } }
  function _master(pd) {
    try { return (typeof findMaster === 'function') ? findMaster(pd.itemNum, pd.variation || '', pd) : null; } catch (e) { return null; }
  }
  function _label(pd) {
    var m = rrOwnShown(_master(pd), pd);
    return String(pd.itemNum || '') + (m && m.roadName ? ' — ' + m.roadName : (pd.roadName ? ' — ' + pd.roadName : ''));
  }
  // every address worth trying for this copy, in order — rule first (free), catalog row second
  function _candidates(pd) {
    var out = [];
    var era = _era(pd);
    if (era && STOCK.lionelEras[era]) { var u = STOCK.lionelStore(pd.itemNum); if (u) out.push(u); }
    if (era && STOCK.mthEras[era]) { var u2 = STOCK.mthStore(pd.itemNum); if (u2) out.push(u2); }
    var m = _master(pd);
    if (m && m.imageUrl && /^https?:\/\//i.test(m.imageUrl) && out.indexOf(m.imageUrl) < 0) out.push(String(m.imageUrl).trim());
    return out;
  }
  // does the picture exist? An <img> load is allowed cross-origin; a miss costs nothing.
  function _probe(url) {
    return new Promise(function (res) {
      var im = new Image(), done = false;
      var t = setTimeout(function () { if (!done) { done = true; res(null); } }, STOCK.probeMs);
      im.onload = function () { if (!done) { done = true; clearTimeout(t); res(im.naturalWidth > 40 ? url : null); } };
      im.onerror = function () { if (!done) { done = true; clearTimeout(t); res(null); } };
      im.src = url;
    });
  }
  async function _firstLive(pd) {
    var c = _candidates(pd);
    for (var i = 0; i < c.length; i++) { var ok = await _probe(c[i]); if (ok) return ok; }
    return '';
  }
  // the view token of a photo file name: "Lionel 2025 ID116 SET RSV.jpg" → RSV; box views start with BOX
  function _viewOf(name) {
    var base = String(name || '').replace(/\.[A-Za-z0-9]+$/, '').trim();
    var parts = base.split(/\s+/);
    return (parts[parts.length - 1] || '').toUpperCase();
  }
  function _photoState(files) {
    if (!files || !files.length) return 'none';
    var allBox = files.every(function (f) { return /^BOX/.test(_viewOf(f.name)); });
    return allBox ? 'box-only' : 'has';
  }
  var _bannerCss = 'position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,0.72);color:#fff;font-family:var(--font-head);font-size:0.68rem;letter-spacing:0.12em;text-transform:uppercase;padding:0.3rem 0.5rem;text-align:center;pointer-events:none';

  // ── DISPLAY ─────────────────────────────────────────────────────
  function _linkOf(pd) { return (_gate() && pd && pd[STOCK.field]) ? String(pd[STOCK.field]).trim() : ''; }
  window._stockLinkOf = _linkOf;

  // My Collection thumbnail (.rr-row-thumb) — called only from the two "no photo" branches
  window._stockThumb = function (pd, hostId) {
    var url = _linkOf(pd); if (!url) return false;
    var host = document.getElementById(hostId); if (!host) return false;
    // v0.9.1806: the host is .rr-row-thumb — it owns the size and the fit
    // (whole picture, never trimmed). This wrapper only carries the STOCK tag.
    host.innerHTML = '<div title="Stock photo — ' + _esc(_domain(url)) + '" style="position:relative;width:100%;height:100%;overflow:hidden">'
      + '<img src="' + _esc(url) + '" alt="" onerror="this.parentNode.style.display=\'none\'">'
      + '<span style="position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,0.72);color:#fff;font-size:0.5rem;letter-spacing:0.08em;text-align:center;line-height:1.3;pointer-events:none">STOCK</span>'
      + '</div>';
    return true;
  };

  // Item page. mode 'empty' = no photos of any kind → the stock picture takes
  // the gallery's place. mode 'extra' = the user has photos → only when ALL of
  // them are box views does a stock card ride under the gallery.
  window._stockDetail = function (pd, it, mode, files) {
    var url = _linkOf(pd); if (!url) return;
    var el = document.getElementById('item-detail-photos'); if (!el) return;
    if (mode === 'extra' && _photoState(files) !== 'box-only') return;
    var old = document.getElementById('stock-photo-card'); if (old) old.remove();
    var inv = String(pd.inventoryId || '');
    var html = '<div id="stock-photo-card" style="grid-column:1/-1;position:relative;border-radius:10px;overflow:hidden;background:var(--surface2)">'
      + '<img src="' + _esc(url) + '" alt="Stock photo" style="width:100%;max-height:60vh;max-height:60dvh;object-fit:contain;display:block;background:#fff" onerror="this.parentNode.innerHTML=\'<div style=&quot;padding:1rem;color:var(--text-dim);font-size:0.82rem&quot;>The maker\\u2019s stock photo is no longer at its address.</div>\'">'
      + '<div style="' + _bannerCss + '">' + STOCK.banner + ' — ' + _esc(_domain(url)) + '</div>'
      + '</div>'
      + '<div id="stock-photo-note" style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;gap:0.5rem;font-size:0.74rem;color:var(--text-dim)">'
      + '<span>The maker’s picture, shown by link. Add your own photo and it moves behind it. Never used in sale listings.</span>'
      + '<button onclick="_stockRemove(\'' + rrJsArg(inv) + '\')" class="maint-btn" style="padding:0.3rem 0.65rem;font-size:0.72rem;background:var(--surface2);color:var(--text-mid);border:1px solid var(--border);border-radius:8px;font-family:var(--font-body);font-weight:600;cursor:pointer;flex-shrink:0">Remove stock photo</button>'
      + '</div>';
    if (mode === 'empty') el.innerHTML = html;
    else el.insertAdjacentHTML('beforeend', html);
  };

  // ── WRITES — the guarded writer, keyed on the copy's identity ───
  function _pdByInv(inv) {
    var pds = state.personalData || {};
    var k = Object.keys(pds).find(function (kk) { var p = pds[kk]; return p && String(p.inventoryId || '') === String(inv); });
    return k ? pds[k] : null;
  }
  async function _writeLink(pd, url) {
    if (!pd || !pd.row || pd.row === 99999) return false;
    var col = personalColLetter(STOCK.field);
    var ok = await rrVerifiedRowUpdate(state.personalSheetId, PERSONAL_TAB, pd.row,
      PERSONAL_TAB + '!' + col + pd.row, [[url || '']], { num: pd.itemNum || '', invId: pd.inventoryId || '' }, 'collection');
    if (ok) pd[STOCK.field] = url || '';
    return ok;
  }
  window._stockRemove = async function (inv) {
    var pd = _pdByInv(inv);
    if (!pd || !(await appConfirm('Remove the stock photo from this item? Nothing is deleted anywhere else.', { title: 'Remove stock photo', ok: 'Remove' }))) return;
    try {
      if (!(await _writeLink(pd, ''))) return;
      if (typeof showToast === 'function') showToast('✓ Stock photo removed');
      if (typeof rrDetailRepaint === 'function') rrDetailRepaint(0, inv);   // v0.9.1765: THIS copy, position resolved fresh
    } catch (e) { if (typeof showToast === 'function') showToast(rrSaveError(e, 'your change'), 4000, true); }
  };

  // ── THE WANTED QUEUE (v0.9.1684) ─────────────────────────────────
  // A miss — an item with a maker source but no picture at it — is worth
  // one crawl read of the product page. The SKU + era (nothing about the
  // user) is queued on the device and posted to the relay as
  // action:'image_wanted'; the relay files it in the Vault's image_wanted
  // tab and Monday's crawl works that tab. Same shape as the barcode
  // pairings (v0.9.1113): if the relay does not know the action yet the
  // queue simply holds and retries on the next run or app load.
  var WANT_Q = 'rr_imgwanted_q';
  function _wantQ() { try { return JSON.parse(localStorage.getItem(WANT_Q) || '[]') || []; } catch (e) { return []; } }
  function _wantSave(q) { try { localStorage.setItem(WANT_Q, JSON.stringify(q.slice(-300))); } catch (e) {} }
  function _wantAdd(pd) {
    var n = String(pd.itemNum || '').trim(), e = _era(pd) || '';
    if (!n) return;
    var q = _wantQ();
    if (!q.some(function (x) { return x.n === n && x.e === e; })) { q.push({ n: n, e: e, d: rrToday() }); _wantSave(q); }
  }
  async function _wantDrain() {
    try {
      if (typeof vaultPost !== 'function') return false;
      var q = _wantQ(); if (!q.length) return true;
      var r = await vaultPost({ action: 'image_wanted', items: q });
      if (r && (r.ok || r.success || r.status === 'ok')) { _wantSave([]); return true; }
      return false;   // the relay does not know this action yet — hold and retry later
    } catch (e) { return false; }
  }
  window._stockWantDrain = _wantDrain;
  (function _wantBoot() {
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      if (tries > 150) { clearInterval(t); return; }
      var appEl = document.getElementById('app');
      if (appEl && appEl.classList.contains('active')) { clearInterval(t); if (_wantQ().length) _wantDrain(); }
    }, 2000);
  })();

  // ── THE TOOL (Collection Tools card) ────────────────────────────
  var _found = [];   // [{pd, url, state}]
  function _host() { return document.getElementById('stock-photos-results'); }
  function _say(html) { var h = _host(); if (h) h.innerHTML = html; }

  window.runStockPhotoFinder = async function () {
    if (!_gate()) return;
    var h = _host(); if (!h) return;
    var pds = Object.values(state.personalData || {}).filter(function (p) {
      if (!p || !p.owned) return false;
      if (typeof _isCollectionCompanion === 'function' && _isCollectionCompanion(p)) return false;
      if (/^box$/i.test(String(p.itemType || ''))) return false;
      if (p[STOCK.field]) return false;                       // already has one
      return true;
    });
    var withSource = pds.filter(function (p) { return _candidates(p).length > 0; });
    var noSource = pds.length - withSource.length;
    if (!withSource.length) {
      _say('<div style="font-size:0.85rem;color:var(--text-dim)">None of your ' + pds.length + ' items has a maker photo source yet. Postwar and prewar have none; other makers arrive as their catalogs are crawled.</div>');
      return;
    }
    _found = [];
    var checked = 0, hits = 0, misses = [];
    var prog = function (done) {
      _say('<div style="font-size:0.85rem;color:var(--text-mid)"><div class="spinner" style="display:inline-block;width:14px;height:14px;border-width:2px;vertical-align:middle;margin-right:0.4rem"></div>'
        + 'Checking ' + checked + ' of ' + withSource.length + ' items with a photo source… ' + hits + ' stock photo' + (hits === 1 ? '' : 's') + ' found so far' + (done ? '' : '') + '</div>');
    };
    prog();
    for (var i = 0; i < withSource.length; i++) {
      var pd = withSource[i];
      var st = 'none';
      try {
        var link = (typeof rrPhotoFolderFor === 'function') ? await rrPhotoFolderFor(pd) : (pd.photoItem || '');
        if (link && typeof driveGetFolderPhotos === 'function') {
          var files = await driveGetFolderPhotos(link).catch(function () { return null; });
          st = _photoState(files);
        }
      } catch (e) { st = 'none'; }
      checked++;
      if (st === 'has') { prog(); continue; }
      var url = await _firstLive(pd);
      if (url) { hits++; _found.push({ pd: pd, url: url, state: st }); }
      else { misses.push(pd); _wantAdd(pd); }
      prog();
    }
    var sent = misses.length ? await _wantDrain() : true;
    _renderGrid(misses, noSource, pds.length, sent);
  };

  function _renderGrid(misses, noSource, total, sent) {
    var missNote = misses.length
      ? ' ' + misses.length + ' item' + (misses.length === 1 ? '' : 's') + ' without a photo had no stock photo at the maker — ' + (sent ? 'noted for the next catalog crawl.' : 'noted; it goes to the next catalog crawl when the app can reach the Vault.')
      : '';
    if (!_found.length) {
      _say('<div style="font-size:0.85rem;color:var(--text-dim)">Nothing to add — of ' + total + ' items, the ones without photos have no stock photo at their maker yet.'
        + missNote + (noSource ? ' ' + noSource + ' have no maker source (postwar, prewar, makers not yet crawled).' : '') + '</div>');
      return;
    }
    var rows = _found.map(function (f, i) {
      return '<tr>'
        + '<td style="padding:0.4rem 0.5rem;text-align:center"><input type="checkbox" id="stk-' + i + '" data-i="' + i + '" onchange="_stockCount()"></td>'
        + '<td style="padding:0.3rem 0.5rem"><div style="position:relative;width:96px;height:64px;border-radius:6px;overflow:hidden;background:#fff"><img src="' + _esc(f.url) + '" alt="" style="width:96px;height:64px;object-fit:contain;display:block"><span style="' + _bannerCss + ';font-size:0.5rem;padding:0.15rem 0.3rem">STOCK</span></div></td>'
        + '<td style="padding:0.4rem 0.5rem;font-size:0.85rem;color:var(--text)"><b>' + _esc(f.pd.itemNum) + '</b>' + (function () { var m = rrOwnShown(_master(f.pd), f.pd); var d = m ? [m.roadName, m.description].filter(Boolean).join(' — ') : (f.pd.roadName || ''); return d ? '<div style="font-size:0.76rem;color:var(--text-dim)">' + _esc(d).slice(0, 90) + '</div>' : ''; })() + '</td>'
        + '<td style="padding:0.4rem 0.5rem;font-size:0.76rem;color:var(--text-dim);white-space:nowrap">' + (f.state === 'box-only' ? 'box photo only' : 'no photo') + '</td>'
        + '<td style="padding:0.4rem 0.5rem;font-size:0.76rem;color:var(--text-dim);white-space:nowrap">' + _esc(_domain(f.url)) + '</td>'
        + '</tr>';
    }).join('');
    var th = 'text-align:left;font-size:0.68rem;letter-spacing:0.1em;text-transform:uppercase;color:var(--text-dim);padding:0.4rem 0.5rem;border-bottom:1px solid var(--border)';
    _say('<div style="font-size:0.85rem;color:var(--text-mid);margin-bottom:0.5rem">' + _found.length + ' stock photo' + (_found.length === 1 ? '' : 's') + ' found. Tick the ones you want — nothing is added until you say so.'
        + (missNote ? ' <span style="color:var(--text-dim)">' + missNote.trim() + '</span>' : '')
        + (noSource ? ' <span style="color:var(--text-dim)">' + noSource + ' have no maker source (postwar, prewar, makers not yet crawled).</span>' : '') + '</div>'
      + '<div style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;margin-bottom:0.5rem">'
      +   '<button onclick="_stockSelectAll(true)" class="maint-btn" style="padding:0.35rem 0.65rem;font-size:0.76rem;background:var(--surface2);color:var(--text-mid);border:1px solid var(--border);border-radius:8px;font-family:var(--font-body);font-weight:600;cursor:pointer">Select all</button>'
      +   '<button onclick="_stockSelectAll(false)" class="maint-btn" style="padding:0.35rem 0.65rem;font-size:0.76rem;background:var(--surface2);color:var(--text-mid);border:1px solid var(--border);border-radius:8px;font-family:var(--font-body);font-weight:600;cursor:pointer">Clear</button>'
      +   '<span id="stk-count" style="font-size:0.78rem;color:var(--text-dim)">0 selected</span>'
      +   '<button id="stk-use" onclick="_stockUseSelected()" class="btn btn-primary" style="margin-left:auto;padding:0.5rem 0.9rem;font-size:0.78rem" disabled>Use selected</button>'
      + '</div>'
      + '<div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;overflow:auto;max-height:60vh;max-height:60dvh">'
      + '<table style="width:100%;border-collapse:collapse"><thead><tr><th style="' + th + '"></th><th style="' + th + '">Stock photo</th><th style="' + th + '">Item</th><th style="' + th + '">Today</th><th style="' + th + '">From</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.5rem">Shown by link from the maker’s site with a STOCK PHOTO banner; nothing is copied to your Drive. Your own photo always takes over when you add one. Stock photos never go into sale listings, share cards or reports.</div>');
  }
  window._stockCount = function () {
    var n = document.querySelectorAll('#stock-photos-results input[type=checkbox]:checked').length;
    var c = document.getElementById('stk-count'); if (c) c.textContent = n + ' selected';
    var b = document.getElementById('stk-use'); if (b) b.disabled = !n;
  };
  window._stockSelectAll = function (on) {
    document.querySelectorAll('#stock-photos-results input[type=checkbox]').forEach(function (cb) { cb.checked = !!on; });
    window._stockCount();
  };
  window._stockUseSelected = async function () {
    if (!_gate()) return;
    var picks = [].slice.call(document.querySelectorAll('#stock-photos-results input[type=checkbox]:checked')).map(function (cb) { return _found[parseInt(cb.getAttribute('data-i'), 10)]; }).filter(Boolean);
    if (!picks.length) return;
    var b = document.getElementById('stk-use'); if (b) { b.disabled = true; b.textContent = 'Saving…'; }
    var done = 0, failed = 0;
    for (var i = 0; i < picks.length; i++) {
      try { if (await _writeLink(picks[i].pd, picks[i].url)) done++; else failed++; }
      catch (e) { failed++; }
    }
    if (typeof showToast === 'function') showToast('✓ ' + done + ' stock photo' + (done === 1 ? '' : 's') + ' added' + (failed ? ' — ' + failed + ' could not be saved' : ''), 4000, !!failed);
    _found = _found.filter(function (f) { return !f.pd[STOCK.field]; });
    var misses = [];
    _renderGrid(misses, 0, 0, true);
    if (!_found.length) _say('<div style="font-size:0.85rem;color:var(--text-mid)">✓ Done — ' + done + ' added. They show on the item pages and in My Collection with the STOCK PHOTO banner.</div>');
  };
})();
