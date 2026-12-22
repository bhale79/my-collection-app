// ═══════════════════════════════════════════════════════════════
// wizard-handlers.js — Wizard step interaction handlers
//
// Extracted from wizard.js in Session 110 (App Split Round 1, Chunk 6).
// Loaded after wizard.js in index.html. All functions are called
// only via inline HTML onclick handlers and other wizard functions,
// so load order is not strict.
//
// Includes:
//  Grouping (3): _updateGroupingButtons, _selectGrouping, _selectBoxOnly,
//                _showCustomTenderInput
//  Condition Details (4): _cdToggleOrig, _cdToggleBox, _cdToggleIS,
//                          _cdToggleError
//  Confirm step (3): _confirmEdit, _confirmPickOpt, _confirmDoneEdit
//  Purchase/Value (2): _pvRefreshYear, _pvToggleMasterBox
//  Category/Tab (4): wizardChooseCategory, ensureUserDefinedSheet,
//                     wizardChooseTab, wizardChoose
//  Box-only toggle (1): toggleBoxOnly
//  Variation pickers (2): wizardChooseVariation, wizardChooseBoxVariation
//
// Globals used (defined elsewhere):
//   - wizard, state, _currentEra, accessToken, EPHEMERA_HEADERS (app.js / wizard.js)
//   - getSteps, renderWizardStep, wizardNext (wizard.js)
//   - switchEra, saveUserDefinedTabs, sheetsUpdate (app.js / sheets.js)
//   - showToast (wizard-utils.js)
// ═══════════════════════════════════════════════════════════════

// ── Grouping + condition details + confirm + purchase value handlers ──

function _updateGroupingButtons() {
  // Ensure responsive styles are injected
  if (!document.getElementById('qe1-worth-style')) {
    var _ws2 = document.createElement('style');
    _ws2.id = 'qe1-worth-style';
    // 2026-11-25 (phonechecks): two width-only phone rules here aimed at nothing
    // (#qe1-worth-row and .wiz-grp-btn are on no page; the buttons' phone width
    // is set inline from rrIsPhone below) — removed, not converted.
    _ws2.textContent = '.wiz-grp-btns-row{display:flex;flex-wrap:wrap;gap:0.35rem}';
    document.head.appendChild(_ws2);
  }
  const container = document.getElementById('wiz-grouping-btns');
  if (!container) return;
  // v0.9.1407 — was the row on screen BEFORE this update? Read it here, used
  // at the bottom: the scroll must fire only on the hidden->shown transition,
  // because this function runs on every keystroke of the item number.
  const _grpWasHidden = container.style.display === 'none' || !container.querySelector('button');
  
  const itemNum = (wizard.data.itemNum || '').trim();
  if (!itemNum) { container.style.display = 'none'; return; }
  
  // Grouping options — SINGLE SOURCE OF TRUTH (Decision Map #1, getGroupingOptions in app.js).
  let buttons = (typeof getGroupingOptions === 'function') ? getGroupingOptions(itemNum, (wizard.matchedItem && wizard.matchedItem.itemType) || wizard.data._suggestedItemType || undefined) : [];

  const current = wizard.data._itemGrouping || '';
  const _boxSelected = wizard.data.boxOnly || false;

  // Session 115: box-only checkbox now lives next to the item input
  // (see wizard.js itemNumGrouping render). This container only holds
  // the grouping buttons (engine/tender/diesel configs) — which are
  // suppressed when box-only is active, since box-only implies a
  // single item with no grouping choice.
  if (buttons.length === 0 || _boxSelected) {
    if (buttons.length === 0 && !_boxSelected) {
      wizard.data._itemGrouping = 'single';
    }
    container.style.display = 'none';
    container.innerHTML = '';
    return;
  }

  container.style.display = 'block';
  const _isMobile = rrIsPhone();
  // v0.9.2043 (Brad: the match list had room for one row): on a computer the
  // question sits BESIDE its buttons (.wiz-grp-inline, app.css) — one row, not two.
  // A phone keeps it above them.
  let html = _isMobile ? '' : '<div class="wiz-grp-inline">';
  html += '<div class="wiz-grp-lbl" style="font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.4rem">How are you entering this item?</div>';
  html += '<div class="wiz-grp-btns-row" style="display:flex;flex-wrap:wrap;gap:0.35rem">';
  const _btnFlex = _isMobile ? '1 1 calc(50% - 0.35rem)' : '1';
  buttons.forEach(function(btn) {
    const sel = current === btn.id;
    // v0.9.1479 (Brad: "when i first put 238 and click engine+tender, it
    // scrolls up and i have to hit it again"): the row is rebuilt by the
    // debounced refreshes, so a click could START on a button that was
    // destroyed before mouse-UP — the click evaporated. Selection now fires
    // on POINTERDOWN (first contact, before any re-render can land);
    // onclick stays for keyboard users, double-fire guarded in
    // _selectGrouping.
    // v0.9.2027: a grouping that is a defined word shows its definition on hover
    var _gTerm = (typeof RR_TERM_FOR !== 'undefined' && typeof rrTermAttrs === 'function' && RR_TERM_FOR.grouping[btn.id]) ? rrTermAttrs(RR_TERM_FOR.grouping[btn.id]) : '';
    html += '<button' + _gTerm + ' onpointerdown="_selectGrouping(\'' + btn.id + '\')" onclick="_selectGrouping(\'' + btn.id + '\')" style="flex:' + _btnFlex + ';min-width:0;padding:0.5rem 0.6rem;border-radius:8px;font-size:0.78rem;font-weight:600;cursor:pointer;transition:all 0.15s;font-family:var(--font-body);white-space:normal;word-break:break-word;text-align:center;line-height:1.2;'
      + 'border:2px solid ' + (sel ? 'var(--accent)' : 'var(--border)') + ';'
      + 'background:' + (sel ? 'rgba(232,64,28,0.12)' : 'var(--surface2)') + ';'
      + 'color:' + (sel ? 'var(--t-accent)' : 'var(--text-mid)') + '">'
      + btn.label + '</button>';
  });
  html += '</div>';
  if (!_isMobile) html += '</div>';

  // v0.9.1479: this function runs on EVERY keystroke and refresh — rewriting
  // identical innerHTML each time is what yanked live buttons out from under
  // a press. Identical content = no touch.
  if (container.__rrLastGrpHtml === html && container.style.display === 'block' && container.querySelector('button')) return;
  container.__rrLastGrpHtml = html;

  container.innerHTML = html;
  // ── v0.9.1407 — BRING THE QUESTION TO THE USER (Brad's original bug) ─────
  // On a phone the box now uses all the height the bottom nav allows
  // (see _wizBoxHeight), but at 390x844 with 773 typed the grouping row can
  // still sit ~40px below the fold of the scrolling body — and a question the
  // user cannot see is a question they do not answer. The moment the row goes
  // from hidden to shown, scroll it into view. 'nearest' moves the body the
  // minimum amount, so nothing jumps when the row is already visible, and the
  // guard above keeps later keystrokes from re-scrolling under the user.
  // 2026-11-25 (phonechecks): "a phone" is the answer this function already
  // asked above (_isMobile = rrIsPhone()) — a phone on its side, where the
  // question sits lowest of all, now gets the nudge too.
  if (_grpWasHidden && _isMobile) {
    // Twice: once now, once after the debounced suggestion card has rendered —
    // that card grows the content ABOVE this row ~300ms later and pushed the
    // row back under the fold when this only fired once (measured at 390x844).
    // 'nearest' is a no-op when the row is already visible, so the second pass
    // costs nothing on the screens where the first was enough.
    var _grpNudge = function () {
      try {
        var c = document.getElementById('wiz-grouping-btns');
        if (c && c.style.display !== 'none') c.scrollIntoView({ block: 'nearest' });
      } catch (e) {}
    };
    try { requestAnimationFrame(_grpNudge); } catch (e) { _grpNudge(); }
    setTimeout(_grpNudge, 450);
  }
}

// ══ v0.9.1341 — ONE place that answers "the user chose this grouping" ══════
// Everything _selectGrouping did EXCEPT advancing the step. Split out because
// the Photo Inbox now answers this question too: a group tagged AA or
// Engine + tender in the inbox already knows its grouping, and re-asking is
// the annoyance Brad pointed at ("we need a engine and tender, and probably
// the aa, ab, aba, group type as options").
//
// The temptation was to set wizard.data fields from the inbox directly. That
// would have reproduced applyGrouping's fields and MISSED the engine-row lock
// below — the exact "one fact answered in two places" shape that has bitten
// this project six times, most recently v0.9.1337's Atlas 6469. So the inbox
// calls THIS, and there is still only one answer to what a grouping means.
function rrApplyGroupingChoice(groupId) {
  if (typeof wizard === 'undefined' || !wizard || !wizard.data) return false;
  wizard.data.boxOnly = false;
  wizard.data._itemGrouping = groupId;
  const itemNum = (wizard.data.itemNum || '').trim();

  // Session 115: picking an engine-related grouping button tells us
  // the user wants the locomotive row, not some other itemType with
  // the same item number (e.g. 773 Accessory Fish Plate Set). Find
  // the engine row and lock matchedItem + _suggestedItemType to it so
  // the variation picker (and every downstream step) stays scoped to
  // the right product.
  const _engineGroupings = ['engine','engine_tender','a_powered','a_dummy','aa','ab','aba'];
  if (_engineGroupings.indexOf(groupId) !== -1) {
    const _curType = String((wizard.matchedItem && wizard.matchedItem.itemType) || '');
    if (!/engine|loco/i.test(_curType)) {
      // 2026-11-01: only an engine row that fits the Add screen's filters (the
      // one test, _wizRowFitsFilters) — never another maker's or era's engine.
      const _engineRow = (state.masterData || []).find(function(m) {
        return m.itemNum === itemNum && /engine|loco/i.test(String(m.itemType || ''))
          && (typeof _wizRowFitsFilters !== 'function' || _wizRowFitsFilters(m));
      });
      if (_engineRow) {
        wizard.matchedItem = _engineRow;
        wizard.data._suggestedItemType = _engineRow.itemType || '';
        if (_engineRow.roadName) wizard.data._suggestedRoadName = _engineRow.roadName;
      }
    }
  }

  // Grouping -> data fields — SINGLE SOURCE OF TRUTH (Decision Map #2, applyGrouping in app.js).
  if (typeof applyGrouping === 'function') applyGrouping(wizard.data, groupId, itemNum);
  return true;
}
if (typeof window !== 'undefined') window.rrApplyGroupingChoice = rrApplyGroupingChoice;

var _selGrpBusy = false;   // v0.9.1479: pointerdown AND click fire on one press
function _selectGrouping(groupId) {
  if (_selGrpBusy) return;
  _selGrpBusy = true;
  setTimeout(function () { _selGrpBusy = false; }, 500);
  rrApplyGroupingChoice(groupId);
  _updateGroupingButtons();
  // Auto-advance to next step after grouping selection
  setTimeout(function() { wizardNext(); }, 150);
}

// ── v0.9.1480 (Brad): "then they upload a picture, we help to id it, and
// then come back to this screen with the tender id'd." Runs the SAME
// identify flow as Photo ID, but the answer lands on the TENDER via
// _pickTender (the one write-path: tenderMatch + non-original flag +
// _tenderConfirmed + re-render) — never on the item number.
function _wizTenderPhotoId() {
  if (typeof window.openBoxIdentify !== 'function') {   // v0.9.1977: the one reader — the old scanner is gone
    if (typeof showToast === 'function') showToast('Photo ID is still loading — try again in a second', 3000, true);
    return;
  }
  var eraHint = (wizard && wizard.data && wizard.data._era) || '';
  window.openBoxIdentify(function (res) {
    var tNum = String((res && res.itemNum) || '').trim();
    if (!tNum) {
      if (typeof showToast === 'function') showToast('Could not read a number from that photo — try "Other tender – search by number".', 4200, true);
      if (typeof renderWizardStep === 'function') renderWizardStep();
      return;
    }
    if (typeof showToast === 'function') showToast('Tender identified: ' + tNum, 3200);
    if (typeof window._pickTender === 'function') window._pickTender(tNum);
    else { wizard.data.tenderMatch = tNum; wizard.data._tenderConfirmed = true; if (typeof renderWizardStep === 'function') renderWizardStep(); }
  }, function () {
    if (typeof renderWizardStep === 'function') renderWizardStep();
  }, eraHint, { addFilters: true, noOwn: true });   // v0.9.1977: the Add screen's filters, like Photo ID; photoidfix: no "my own item" for a tender
}
if (typeof window !== 'undefined') window._wizTenderPhotoId = _wizTenderPhotoId;

function _selectBoxOnly() {
  wizard.data.boxOnly = true;
  wizard.data._itemGrouping = 'single';
  wizard.data.tenderMatch = '';
  wizard.data.setMatch = '';
  wizard.data.unitPower = '';
  wizard.steps = getSteps(wizard.tab);
  _updateGroupingButtons();
  setTimeout(function() { wizardNext(); }, 150);
}

function _showCustomTenderInput(engineNum) {
  var existing = document.getElementById('custom-tender-overlay');
  if (existing) existing.remove();
  var overlay = document.createElement('div');
  overlay.id = 'custom-tender-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:10010;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  overlay.innerHTML = '<div class="rr-card">'
    + '<div style="font-family:var(--font-head);font-size:1rem;font-weight:700;color:var(--text);margin-bottom:0.1rem">Pair with a Non-Standard Tender</div>'
    + '<div style="font-size:0.75rem;color:var(--text-dim);margin-bottom:0.85rem">Start typing to find a tender to pair with ' + engineNum + '.</div>'
    + '<div style="position:relative">'
    + '<input id="custom-tender-input" type="text" autocomplete="off" placeholder="e.g. 2046W, 6026T, 243W…" style="width:100%;box-sizing:border-box;padding:0.65rem 0.85rem;border-radius:9px;border:1.5px solid var(--accent);background:var(--surface2);color:var(--text);font-family:var(--font-mono);font-size:0.92rem;outline:none">'
    + '<div id="custom-tender-suggestions" style="display:none;position:absolute;left:0;right:0;top:100%;margin-top:4px;max-height:200px;overflow-y:auto;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:4px;z-index:10;-webkit-overflow-scrolling:touch"></div>'
    + '</div>'
    + '<div style="display:flex;gap:0.5rem;margin-top:0.75rem">'
    + '<button id="custom-tender-cancel" style="flex:1;padding:0.55rem;border-radius:8px;border:1px solid var(--border);background:none;color:var(--text-dim);font-family:var(--font-body);font-size:0.85rem;cursor:pointer">Cancel</button>'
    + '<button id="custom-tender-ok" style="flex:2;padding:0.55rem;border-radius:8px;border:none;background:var(--accent);color:white;font-family:var(--font-body);font-size:0.85rem;font-weight:700;cursor:pointer">Pair</button>'
    + '</div></div>';
  document.body.appendChild(overlay);
  setTimeout(function() { var inp = document.getElementById('custom-tender-input'); if (inp) inp.focus(); }, 100);

  // Build tender list from master data (items with type containing 'Tender')
  var _allTenders = [];
  var _seen = {};
  (state.masterData || []).forEach(function(m) {
    if (!m.itemNum || _seen[m.itemNum]) return;
    if ((m.itemType || '').toLowerCase().includes('tender')) {
      _seen[m.itemNum] = true;
      _allTenders.push({ num: m.itemNum, road: m.roadName || '', desc: m.description || '' });
    }
  });

  function _updateTenderSuggestions(val) {
    var box = document.getElementById('custom-tender-suggestions');
    if (!box) return;
    var q = (val || '').trim().toLowerCase();
    if (q.length < 1) { box.style.display = 'none'; return; }
    var matches = _allTenders.filter(function(t) {
      return t.num.toLowerCase().startsWith(q) || t.road.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q);
    }).slice(0, 12);
    if (!matches.length) { box.style.display = 'none'; return; }
    box.innerHTML = matches.map(function(t) {
      return '<div class="ct-sug" style="padding:0.5rem 0.65rem;border-radius:7px;cursor:pointer;font-size:0.82rem;transition:background 0.1s" onmouseenter="this.style.background=\'var(--surface2)\'" onmouseleave="this.style.background=\'none\'">'
        + '<span style="font-family:var(--font-mono);font-weight:700;color:var(--accent2)">' + t.num + '</span>'
        + (t.road ? '  <span style="color:var(--text-mid)">' + t.road + '</span>' : '')
        + (t.desc ? '  <span style="color:var(--text-dim);font-size:0.75rem"> — ' + t.desc + '</span>' : '')
        + '</div>';
    }).join('');
    box.style.display = 'flex';
    box.style.flexDirection = 'column';
    box.style.gap = '1px';
    // Click handler for suggestions
    box.querySelectorAll('.ct-sug').forEach(function(el, i) {
      el.onclick = function() {
        var inp = document.getElementById('custom-tender-input');
        if (inp) inp.value = matches[i].num;
        box.style.display = 'none';
      };
    });
  }

  document.getElementById('custom-tender-input').oninput = function() {
    _updateTenderSuggestions(this.value);
  };

  document.getElementById('custom-tender-cancel').onclick = function() {
    overlay.remove();
  };
  document.getElementById('custom-tender-ok').onclick = function() {
    var inp = document.getElementById('custom-tender-input');
    var val = inp ? inp.value.trim() : '';
    if (!val) { if (inp) { inp.style.borderColor = 'var(--accent)'; inp.focus(); } showToast('Please enter a tender number'); return; }
    overlay.remove();
    wizard.data.tenderMatch = val;
    wizard.data._itemGrouping = 'engine_tender';
    _updateGroupingButtons();
    setTimeout(function() { wizardNext(); }, 150);
  };
  // Allow Enter key to confirm
  document.getElementById('custom-tender-input').onkeydown = function(e) {
    if (e.key === 'Enter') { document.getElementById('custom-tender-suggestions').style.display = 'none'; document.getElementById('custom-tender-ok').click(); }
  };
}

// Condition Details inline toggle helpers
function _cdToggleOrig(colId, origKey, val) {
  wizard.data[origKey] = val;
  var modDiv = document.getElementById('cd-mod-' + colId);
  if (modDiv) modDiv.style.display = (val === 'No') ? 'block' : 'none';
  // Update button styles without full re-render (preserves text cursor)
  document.querySelectorAll('[onclick*="' + origKey + '"]').forEach(function(btn) {
    var sel = btn.textContent.trim() === val;
    btn.style.border = '1.5px solid ' + (sel ? 'var(--accent)' : 'var(--border)');
    btn.style.background = sel ? 'rgba(232,64,28,0.12)' : 'var(--bg)';
    btn.style.color = sel ? 'var(--t-accent)' : 'var(--text-mid)';
  });
}

function _cdToggleBox(colId, val) {
  var reveal = document.getElementById('cd-boxcond-' + colId);
  if (reveal) reveal.style.display = (val === 'Yes') ? 'block' : 'none';
  // Update the Has Box buttons. v0.9.1972: found by what they call, not by
  // sitting next to the slider — on a computer the slider lives in the left
  // column, away from its question.
  var _bxBtns = document.querySelectorAll('[onclick*="_cdToggleBox(\'' + colId + '\'"]');
  if (_bxBtns.length) {
    _bxBtns.forEach(function(btn) {
      var sel = btn.textContent.trim() === val;
      btn.style.border = '1.5px solid ' + (sel ? 'var(--accent)' : 'var(--border)');
      btn.style.background = sel ? 'rgba(232,64,28,0.12)' : 'var(--bg)';
      btn.style.color = sel ? 'var(--t-accent)' : 'var(--text-mid)';
    });
  } else if (reveal && reveal.previousElementSibling) {
    reveal.previousElementSibling.querySelectorAll('button').forEach(function(btn) {
      var sel = btn.textContent.trim() === val;
      btn.style.border = '1.5px solid ' + (sel ? 'var(--accent)' : 'var(--border)');
      btn.style.background = sel ? 'rgba(232,64,28,0.12)' : 'var(--bg)';
      btn.style.color = sel ? 'var(--t-accent)' : 'var(--text-mid)';
    });
  }
}

function _cdToggleIS(val) {
  wizard.data.hasIS = val;
  delete wizard.data._hasISDefaulted;   // 2026-12-01 (isyesno): a real answer, saved
  var reveal = document.getElementById('cd-is-reveal');
  if (reveal) reveal.style.display = (val === 'Yes') ? 'block' : 'none';
  // v0.9.1972: on a computer the sheet's condition slider is in the left column
  var isCond = document.getElementById('cd-is-cond-reveal');
  if (isCond) isCond.style.display = (val === 'Yes') ? 'block' : 'none';
  document.querySelectorAll('[onclick*="_cdToggleIS"]').forEach(function(btn) {
    var sel = btn.textContent.trim() === val;
    btn.style.border = '1.5px solid ' + (sel ? 'var(--accent)' : 'var(--border)');
    btn.style.background = sel ? 'rgba(232,64,28,0.12)' : 'var(--bg)';
    btn.style.color = sel ? 'var(--t-accent)' : 'var(--text-mid)';
  });
}

function _cdToggleError(colId, val) {
  var reveal = document.getElementById('cd-error-reveal-' + colId);
  if (reveal) reveal.style.display = (val === 'Yes') ? 'block' : 'none';
  // Style the Yes and No buttons for THIS column only
  // v0.9.1972: the buttons never carried those ids, so a click on Yes showed
  // the error box but left No looking chosen — find them by what they call.
  var _errBtns = {};
  document.querySelectorAll('[onclick*="_cdToggleError(\'' + colId + '\'"]').forEach(function (b) { _errBtns[b.textContent.trim()] = b; });
  ['Yes','No'].forEach(function(c) {
    var btn = document.getElementById('cd-err-btn-' + colId + '-' + c) || _errBtns[c];
    if (!btn) return;
    var sel = c === val;
    var isYes = c === 'Yes';
    btn.style.border = '1.5px solid ' + (sel ? (isYes ? '#e74c3c' : 'var(--accent)') : 'var(--border)');
    btn.style.background = sel ? (isYes ? 'rgba(231,76,60,0.12)' : 'rgba(232,64,28,0.12)') : 'var(--bg)';
    btn.style.color = sel ? (isYes ? 'var(--t-danger)' : 'var(--t-accent)') : 'var(--text-mid)';
  });
}

// v0.9.1920: the review screen's ✓ (done editing) button — ONE copy, used by
// every inline editor below (it was pasted five times).
function _cfOkBtn(key) {
  return '<button aria-label="Done" onclick="_confirmDoneEdit(\'' + key + '\')" style="padding:0.2rem 0.5rem;border-radius:5px;cursor:pointer;font-size:0.72rem;font-family:var(--font-body);border:1px solid #1e3a5f;background:#1e3a5f;color:#fff">✓</button>';
}
// Purchase & Value helpers
// ── Confirm screen inline edit helpers ──
function _confirmEdit(key) {
  var valEl = document.getElementById('confirm-val-' + key);
  var btnEl = document.getElementById('confirm-edit-btn-' + key);
  if (!valEl || !btnEl) return;
  var curVal = String(wizard.data[key] || '');
  var escaped = curVal.replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  // v0.9.1920 (Brad, booth camera list #2: "Pick from your contacts"): the
  // seller is a Contact ID. A free-text box here would overwrite the ID with
  // typed words and cut the link to the contact, so the pencil opens the SAME
  // list the Bought-from step uses (wizard.js _pvSellerEntries) — minus
  // "Add someone new…", which belongs to that step's own form.
  if (key === 'purchasedFrom' && typeof window._pvSellerEntries === 'function') {
    var hs = '<div style="display:flex;align-items:center;gap:0.3rem">'
      + '<select id="confirm-input-' + key + '" style="flex:1;background:var(--bg);border:1px solid var(--accent);border-radius:5px;padding:0.3rem 0.5rem;color:var(--text);font-family:var(--font-body);font-size:0.85rem;outline:none">';
    window._pvSellerEntries(curVal).forEach(function (e) {
      if (typeof PV_SELLER_NEW !== 'undefined' && e.v === PV_SELLER_NEW) return;
      hs += '<option value="' + rrEsc(e.v) + '"' + (e.v === curVal ? ' selected' : '') + '>' + rrEsc(e.label) + '</option>';
    });
    hs += '</select>'
      + _cfOkBtn(key) + '</div>';
    valEl.innerHTML = hs;
    btnEl.style.display = 'none';
    return;
  }
  // Yes/No fields
  if (window._cfYesNo && window._cfYesNo.indexOf(key) >= 0) {
    var opts = ['Yes','No'];
    var h = '';
    opts.forEach(function(o) {
      var sel = curVal === o;
      h += '<button onclick="_confirmPickOpt(\'' + key + '\',\'' + o + '\')" style="padding:0.25rem 0.6rem;border-radius:5px;cursor:pointer;font-size:0.8rem;font-family:var(--font-body);margin-right:0.3rem;border:1.5px solid ' + (sel ? 'var(--accent)' : 'var(--border)') + ';background:' + (sel ? 'rgba(232,64,28,0.12)' : 'var(--bg)') + ';color:' + (sel ? 'var(--t-accent)' : 'var(--text-mid)') + '">' + o + '</button>';
    });
    valEl.innerHTML = h;
    btnEl.style.display = 'none';
    return;
  }
  // Yes/No/Unknown fields
  if (window._cfYesNoUnk && window._cfYesNoUnk.indexOf(key) >= 0) {
    var opts2 = ['Yes','No','Unknown'];
    var h2 = '';
    opts2.forEach(function(o) {
      var sel2 = curVal === o;
      h2 += '<button onclick="_confirmPickOpt(\'' + key + '\',\'' + o + '\')" style="padding:0.25rem 0.5rem;border-radius:5px;cursor:pointer;font-size:0.78rem;font-family:var(--font-body);margin-right:0.2rem;border:1.5px solid ' + (sel2 ? 'var(--accent)' : 'var(--border)') + ';background:' + (sel2 ? 'rgba(232,64,28,0.12)' : 'var(--bg)') + ';color:' + (sel2 ? 'var(--t-accent)' : 'var(--text-mid)') + '">' + o + '</button>';
    });
    valEl.innerHTML = h2;
    btnEl.style.display = 'none';
    return;
  }
  // Slider (condition fields)
  if (window._cfSlider && window._cfSlider.indexOf(key) >= 0) {
    valEl.innerHTML = '<div style="display:flex;align-items:center;gap:0.4rem;width:100%">'
      + '<span id="confirm-slider-lbl-' + key + '" style="font-family:var(--font-head);font-size:1.1rem;color:var(--accent2);min-width:1.5rem;text-align:center">' + curVal + '</span>'
      + '<input type="range" min="1" max="10" value="' + curVal + '" style="flex:1;accent-color:var(--accent)" oninput="wizard.data[\'' + key + '\']=parseInt(this.value);document.getElementById(\'confirm-slider-lbl-' + key + '\').textContent=this.value">'
      + _cfOkBtn(key) + '</div>';
    btnEl.style.display = 'none';
    return;
  }
  // Money fields
  if (window._cfMoney && window._cfMoney.indexOf(key) >= 0) {
    valEl.innerHTML = '<div style="display:flex;align-items:center;gap:0.3rem">'
      + '<span style="color:var(--accent2)">$</span>'
      + '<input id="confirm-input-' + key + '" type="number" value="' + (curVal || '') + '" min="0" step="0.01" style="flex:1;background:var(--bg);border:1px solid var(--accent);border-radius:5px;padding:0.3rem 0.5rem;color:var(--text);font-family:var(--font-body);font-size:0.85rem;outline:none" onkeydown="if(event.key===\'Enter\')_confirmDoneEdit(\'' + key + '\')">'
      + _cfOkBtn(key) + '</div>';
    btnEl.style.display = 'none';
    setTimeout(function(){ var inp = document.getElementById('confirm-input-' + key); if(inp) inp.focus(); }, 50);
    return;
  }
  // Date fields
  if (window._cfDate && window._cfDate.indexOf(key) >= 0) {
    valEl.innerHTML = '<div style="display:flex;align-items:center;gap:0.3rem">'
      + '<div style="position:relative;display:flex;align-items:center;flex:1"><input id="confirm-input-' + key + '" type="date" value="' + (curVal || '') + '" style="width:100%;background:var(--bg);border:1px solid var(--accent);border-radius:5px;padding:0.3rem 2.2rem 0.3rem 0.5rem;color:var(--text);font-family:var(--font-body);font-size:0.85rem;outline:none;color-scheme:dark"><span role="button" aria-label="Open calendar" onclick="event.preventDefault();event.stopPropagation();rrOpenDatePicker(&quot;confirm-input-' + key + '&quot;)" style="position:absolute;right:0.4rem;cursor:pointer;font-size:0.95rem;color:var(--accent2);background:none;border:none;padding:0.3rem;line-height:1;touch-action:manipulation">📅</span></div>'
      + _cfOkBtn(key) + '</div>';
    btnEl.style.display = 'none';
    return;
  }
  // Default: text input
  valEl.innerHTML = '<div style="display:flex;align-items:center;gap:0.3rem">'
    + '<input id="confirm-input-' + key + '" type="text" value="' + escaped + '" style="flex:1;background:var(--bg);border:1px solid var(--accent);border-radius:5px;padding:0.3rem 0.5rem;color:var(--text);font-family:var(--font-body);font-size:0.85rem;outline:none" onkeydown="if(event.key===\'Enter\')_confirmDoneEdit(\'' + key + '\')">'
    + _cfOkBtn(key) + '</div>';
  btnEl.style.display = 'none';
  setTimeout(function(){ var inp = document.getElementById('confirm-input-' + key); if(inp) inp.focus(); }, 50);
}

function _confirmPickOpt(key, val) {
  wizard.data[key] = val;
  if (key === 'hasIS') delete wizard.data._hasISDefaulted;   // 2026-12-01 (isyesno): picked on the review page = a real answer, saved
  var valEl = document.getElementById('confirm-val-' + key);
  var btnEl = document.getElementById('confirm-edit-btn-' + key);
  if (valEl) valEl.textContent = val;
  if (btnEl) btnEl.style.display = '';
}

function _confirmDoneEdit(key) {
  var valEl = document.getElementById('confirm-val-' + key);
  var btnEl = document.getElementById('confirm-edit-btn-' + key);
  var inp = document.getElementById('confirm-input-' + key);
  if (inp) wizard.data[key] = inp.value;
  var slider = valEl ? valEl.querySelector('input[type=range]') : null;
  if (slider) wizard.data[key] = parseInt(slider.value);
  var v = wizard.data[key] || '';
  var isMoney = window._cfMoney && window._cfMoney.indexOf(key) >= 0;
  var dispVal = isMoney && parseFloat(v) ? _currencySymbol() + parseFloat(v).toLocaleString() : v;
  if (key === 'purchasedFrom' && typeof window._ctLabel === 'function') dispVal = v ? window._ctLabel(v) : '— Not tracked —';   // v0.9.1920
  if (valEl) valEl.textContent = dispVal;
  if (btnEl) btnEl.style.display = '';
  // v0.9.1983: a unit's number also sits in its box heading ("B unit — 2378C")
  try {
    document.querySelectorAll('[data-cf-num="' + key + '"]').forEach(function (el) { el.textContent = String(v); });
  } catch (e) {}
}

// _pvRefreshYear removed Session 120 — only called by .pv-yr-btn elements that were never rendered.


function _pvToggleMasterBox(val) {
  wizard.data.hasMasterBox = val;
  document.querySelectorAll('[onclick*="_pvToggleMasterBox"]').forEach(function(btn) {
    var sel = btn.textContent.trim() === val;
    btn.style.border = '1.5px solid ' + (sel ? 'var(--accent)' : 'var(--border)');
    btn.style.background = sel ? 'rgba(232,64,28,0.12)' : 'var(--bg)';
    btn.style.color = sel ? 'var(--t-accent)' : 'var(--text-mid)';
  });
}

// ── Category / tab / choice handlers ──

async function wizardChooseCategory(catId) {
  // Switch era if wizard era differs from current loaded era
  if (wizard.data._era && wizard.data._era !== _currentEra) {
    await switchEra(wizard.data._era);
  }
  if (catId === '__new__') {
    // Prompt for custom category name
    const name = await appPrompt('Enter a name for your custom category.', '', { title: 'New category', ok: 'Add' });
    if (!name || !name.trim()) return;
    const label = name.trim();
    const id = 'user_' + label.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
    // Check if already exists
    if (!state.userDefinedTabs.find(t => t.id === id)) {
      state.userDefinedTabs.push({ id, label });
      saveUserDefinedTabs();
      // Create the sheet tab
      ensureUserDefinedSheet(id, label);
    }
    wizard.data.itemCategory = id;
    wizard.tab = id;
    wizard.steps = getSteps(id);
    wizard.step = 0;
    renderWizardStep();
    return;
  }
  wizard.data.itemCategory = catId;
  if (catId === 'manual') {
    // Manual entry stays in collection tab but uses its own step list
    wizard.data._manualEntry = true;
    // Bug 2 (Session 154): clear stale cataloged-flow state when user
    // pivots to Manual. Without this, wizard.data.itemNum from a typed
    // entry or Identify-by-Photo parse persists and downstream code
    // (save, dedup, reports) reads the wrong number even though the
    // banner correctly prefers manualItemNum.
    delete wizard.data.itemNum;
    delete wizard.data._itemGrouping;
    delete wizard.data._partialMatches;
    delete wizard.data._partialQuery;
    delete wizard.data._partialNum;
    delete wizard.data._typedAsIs;   // v0.9.2031
    delete wizard.data._suggestedItemType;
    delete wizard.data._suggestedRoadName;
    wizard.matchedItem = null;
    // 2026-12-21 (wanthand): a Want add keeps the Want list's own hand-entry steps
    // (it used to get the collection's, and the hand-entry Save wrote My Collection)
    wizard.steps = getSteps(wizard.tab === 'want' ? 'want' : 'collection');
    wizard.step = 0;
    renderWizardStep();
    // 2026-12-01 (manualmaker, hand-test T-2026-12-01-01; [stated] Brad 08:41 CT "yes and
    // emergency ship it"): NO auto-advance here. This used to press Next 150 ms later "past the
    // itemCategory step" — but the manual step list has no such step any more; its step 0 IS
    // "Who made this item?". With a maker carried in from the first screen's Manufacturer filter
    // (remembered from the last add — often Lionel) the question was skipped unseen and a
    // hand-typed RMT car was saved as Lionel (so the "You have this item" check, which is
    // maker-aware, found nothing); with no maker it popped "Please select or type a manufacturer"
    // as the screen opened. The question always shows now, the carried maker pre-picked on it
    // (_wizSetKind, wizard.js) — one tap when right, visible when wrong.
    // Test: tests/manual_maker_tests.js.
  } else if (catId !== 'lionel' && wizard.tab !== 'want') {
    // Switch to ephemera/set tab — but NOT for want list (want list uses same simple flow for all types)
    wizard.tab = catId;
    wizard.steps = getSteps(catId);
    wizard.step = 0;
    renderWizardStep();
  } else {
    // 'lionel' or want-list non-lionel: rebuild steps (set vs item input may differ) then advance
    if (wizard.tab === 'want' && catId !== 'lionel') {
      wizard.steps = getSteps('want');
      wizard.step = 0;
    }
    setTimeout(() => wizardNext(), 150);
  }
}

async function ensureUserDefinedSheet(id, label) {
  if (!state.personalSheetId) return;
  try {
    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${state.personalSheetId}?fields=sheets.properties.title`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const meta = await metaRes.json();
    const existing = (meta.sheets || []).map(s => s.properties.title);
    if (!existing.includes(label)) {
      await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${state.personalSheetId}:batchUpdate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests: [{ addSheet: { properties: { title: label } } }] }),
      });
      await sheetsUpdate(state.personalSheetId, `${label}!A1:A1`, [[label]]);
      await sheetsUpdate(state.personalSheetId, `${label}!A2:J2`, [EPHEMERA_HEADERS]);
    }
    // Initialize in state
    if (!state.ephemeraData[id]) state.ephemeraData[id] = {};
    showToast('✓ Created "' + label + '" tab');
  } catch(e) { console.error('Create user tab error:', e); }
}

function wizardChooseTab(tab) {
  wizard.tab = tab;
  wizard.data.tab = tab;
  wizard.steps = getSteps(tab);
  renderWizardStep();
}

function wizardChoose(field, val) {
  wizard.data[field] = val;
  renderWizardStep();
  // Auto-advance for choice2/choice3 but not tenderMatch (user may want to review)
  const s = wizard.steps[wizard.step];
  if (s && s.type !== 'tenderMatch') {
    setTimeout(() => wizardNext(), 200);
  }
}

// ── Box-only toggle ──

function toggleBoxOnly() {
  wizard.data.boxOnly = !wizard.data.boxOnly;
  // v0.9.2025: "Add a Piece to Group" opened this as a box for ONE copy. Turning
  // Box Only off makes it an ordinary add, so that aim (and the copy's era and
  // maker it carried) must not ride along onto whatever is added instead.
  if (wizard.data._addPieceKey) {
    ['_addPieceKey', '_addPieceInv', '_addPieceNum', '_era', '_manufacturer', '_boxKind'].forEach(function (k) { delete wizard.data[k]; });
    wizard.data._groupingLinkChoices = {};
  }
  // Reset the step list so it picks up new boxOnly steps
  wizard.steps = getSteps(wizard.tab);
  renderWizardStep();
}

// ── Variation pickers ──

function wizardChooseVariation(variation) {
  wizard.data.variation = variation;
  // 2026-10-31 (Lars #26): the picked row follows the variation — the plain
  // 2613 picked on step 1, then "B", links 2613 B's own row (rrRowForVariation).
  if (wizard.matchedItem && typeof rrRowForVariation === 'function') {
    wizard.matchedItem = rrRowForVariation(wizard.matchedItem, wizard.data.itemNum || wizard.matchedItem.itemNum, variation, true);
  }
  setTimeout(() => wizardNext(), 150);
}

function wizardChooseBoxVariation(variation, desc) {
  wizard.data.boxVariation = variation === '_other' ? '' : variation;
  wizard.data.boxVariationDesc = variation === '_other' ? '' : (desc || '');
  setTimeout(() => wizardNext(), 150);
}
