// ════════════════════════════════════════════════════════════════
// bulk-tag.js — putting your own words on many items at once.
// v0.9.1555 (Session 82). Brad's design, in his words:
//
//   "if i get into mint cars like scott is… i would want to have an add
//    column button. i set the column up to say sub collection. so the next
//    question is what is the sub collection, i would say Mint Cars. when i
//    hit next it brings up my collection page where i can check items like
//    the share button. i can then filter or search things. i would probably
//    type mint in the search and it would bring up all my mint cars. i can
//    then hit select all or tick the ones i want to. then i hit apply, and
//    it puts Mint Cars in those sub collection column. then i can hit done
//    or i can add another sub collection, say Disney."
//
// Two rules he added, both about not losing anything:
//   • "apply writes immediately" — so each Apply is its own undoable step.
//   • "let the user see if an item has a pre existing sub collection text"
//     — the value already on a row is shown IN the row while ticking, not
//     reported as a count afterwards.
//
// SELF-CONTAINED & REMOVABLE (the photo-inbox.js rule): delete the script
// tag, the sw.js precache line, and bump versions. Everything else this
// touches is a public entry point that already existed.
// ════════════════════════════════════════════════════════════════

/* eslint-disable no-var */

var _rrTag = null;      // { field, label, value, sel: {invId: true}, replace }
var _RR_TAG_UNDO = 'rr_tag_undo_v1';

// The fields a person may set in bulk: their OWN words about their own
// items. Never item number, variation or condition — those are facts about
// one item, not labels you paint across forty.
function rrTagFields() {
  // v0.9.1555b (Brad): "now location is a different beast, cause it can be 2
  // columns that need to be seen together — location, and sub location. so
  // storage room 2, tote 1." A place is one fact written in two columns, so
  // Location asks for both and writes both. Location Detail is not offered
  // on its own: a tote with no room is not an address.
  var out = [
    { key: 'subCollection', label: 'Sub-collection' },
    { key: 'subType', label: 'Sub Type' },
    { key: 'location', label: 'Location', pair: 'locationDetail', pairLabel: 'Location Detail' },
    // v0.9.2027: no Shipper here — the master carton column shows the item's
    // master carton piece ([stated] Brad: "the shipper and master carton should
    // just be the same column"); it is added with Add a Piece to Group, not typed.
  ];
  try {
    (window.RR_USER_FIELDS || []).forEach(function (f) {
      if (!f.custom) return;
      if (typeof rrFieldEnabled === 'function' && !rrFieldEnabled(f)) return;
      out.push({ key: f.key, label: (typeof rrFieldLabel === 'function') ? rrFieldLabel(f) : f.label });
    });
  } catch (e) {}
  // 2026-12-04 (bulkedittypes — bulk edit; [stated] Brad 21:50 CT Condition and Box Condition allowed,
  // 22:06 CT for everyone): the FACTS the tool may set too, from their one list (config.js
  // RR_BULK_EDIT.facts — kind, choices, the catalog rule). fact: true marks them.
  try {
    ((typeof RR_BULK_EDIT !== 'undefined' && RR_BULK_EDIT.facts) || []).forEach(function (f) {
      out.push(Object.assign({ fact: true }, f));
    });
  } catch (e) {}
  return out;
}
// ── 2026-12-04 (bulkedittypes): a fact's choices, read when the box opens ──
// [{ v, t, g }] — v is what is written (exactly what Update Info writes), t what is shown,
// g the heading it sits under (types: the Dashboard's groups, config.js rrTypeChoiceGroups).
function _rrTagChoices(def) {
  var o = def && def.options, out = [];
  if (Array.isArray(o)) return o.map(function (v) { return { v: v, t: v }; });
  if (o === 'gauges') return ((typeof RR_MANUAL_GAUGES !== 'undefined') ? RR_MANUAL_GAUGES : []).map(function (g) { return { v: g, t: g }; });
  if (o === 'types') {
    if (typeof rrTypeChoiceGroups === 'function') {
      rrTypeChoiceGroups('').forEach(function (g) { g.types.forEach(function (t) { out.push({ v: t, t: t, g: g.group }); }); });
      return out;
    }
    return (((window.MANUAL_ITEM_TYPES || {}).all) || []).map(function (t) { return { v: t, t: t }; });
  }
  if (o === 'sellers' && typeof window.rrBoughtFromChoices === 'function') {
    // the contact list the Add steps and Update Info offer — never "Add someone new…" here
    return window.rrBoughtFromChoices('').filter(function (x) {
      return x && x.v && !(typeof PV_SELLER_NEW !== 'undefined' && x.v === PV_SELLER_NEW);
    });
  }
  return out;
}
// A value as the person reads it (a seller is a Contact ID on the sheet).
function _rrTagWords(def, v) {
  if (def && def.options === 'sellers' && v && typeof window.rrBoughtFromWords === 'function') return window.rrBoughtFromWords(v);
  return String(v == null ? '' : v);
}
// Does this fact apply to this copy? own: only items not tied to a catalog entry (Update Info's rule);
// boxOnly: only items whose Has Box is Yes (review r1).
function _rrTagApplies(def, pd) {
  if (!def) return true;
  if (def.boxOnly && String((pd && pd.hasBox) || '') !== 'Yes') return false;
  if (!def.own) return true;
  return (typeof rrCopyIsUnlinked === 'function') ? !!rrCopyIsUnlinked(pd) : String((pd && pd.era) || '') === 'Manual';
}
// The words for the items a fact does not apply to: { note, bar, only, done } (catalog items, or no box).
function _rrTagSkipWords(def) {
  var W = (typeof RR_BULK_EDIT !== 'undefined') ? RR_BULK_EDIT : {};
  if (def && def.boxOnly) return { note: W.boxNote || '', bar: W.boxBar || '', only: W.boxOnlyNote || '', done: W.boxDone || '' };
  return { note: W.ownNote || '', bar: W.ownBar || '', only: W.ownOnly || '', done: W.ownDone || '' };
}
// A typed value checked against its kind. Returns { v } or { err }.
function _rrTagCheck(def, raw) {
  var W = (typeof RR_BULK_EDIT !== 'undefined') ? RR_BULK_EDIT : {};
  var v = String(raw == null ? '' : raw).trim();
  if (!def || !def.fact) return { v: v };
  if (!v) return { err: W.needValue || 'Choose what goes in the column first' };
  if (def.kind === 'number') {
    var n = Number(v);
    var bad = !isFinite(n) || n < def.min || n > def.max || (def.whole && Math.floor(n) !== n);
    if (bad) return { err: String((def.whole ? W.badWhole : W.badNumber) || '').replace('{min}', def.min).replace('{max}', def.max) };
    return { v: String(n) };
  }
  if (def.kind === 'date') return /^\d{4}-\d{2}-\d{2}$/.test(v) ? { v: v } : { err: W.needValue || '' };
  if (def.kind === 'select') {
    var ok = _rrTagChoices(def).some(function (x) { return String(x.v) === v; });
    return ok ? { v: v } : { err: W.needValue || '' };
  }
  return { v: v };
}
// The value box for a field: a list, a number, a date, or free text (the tool's own columns).
function _rrTagValueBox(def, preValue) {
  var st = 'width:100%;box-sizing:border-box;background:var(--bg);border:1px solid var(--border);border-radius:8px;'
    + 'padding:0.55rem 0.7rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem';
  var W = (typeof RR_BULK_EDIT !== 'undefined') ? RR_BULK_EDIT : {};
  var pv = String(preValue == null ? '' : preValue);
  if (def && def.fact && def.kind === 'select') {
    var groups = {}, html = '<option value="">' + _rrTagEsc(W.pickOne || 'Choose\u2026') + '</option>', order = [];
    _rrTagChoices(def).forEach(function (x) {
      var opt = '<option value="' + _rrTagEsc(x.v).replace(/"/g, '&quot;') + '"' + (String(x.v) === pv ? ' selected' : '') + '>' + _rrTagEsc(x.t) + '</option>';
      if (x.g) { if (!groups[x.g]) { groups[x.g] = []; order.push(x.g); } groups[x.g].push(opt); } else html += opt;
    });
    order.forEach(function (g) { html += '<optgroup label="' + _rrTagEsc(g).replace(/"/g, '&quot;') + '">' + groups[g].join('') + '</optgroup>'; });
    return '<select id="rr-tag-value" class="pref-select" data-kind="select" style="' + st + '">' + html + '</select>';
  }
  if (def && def.fact && def.kind === 'number') {
    return '<input id="rr-tag-value" type="number" data-kind="number" min="' + def.min + '" max="' + def.max + '"' + (def.whole ? ' step="1"' : ' step="any"')
      + ' value="' + _rrTagEsc(pv).replace(/"/g, '&quot;') + '" placeholder="' + def.min + '\u2013' + def.max + '" style="' + st + '">';
  }
  if (def && def.fact && def.kind === 'date') {
    return '<input id="rr-tag-value" type="date" data-kind="date" value="' + _rrTagEsc(pv).replace(/"/g, '&quot;') + '" style="' + st + '">';
  }
  return '<input id="rr-tag-value" type="text" data-kind="text" list="rr-tag-dl" placeholder="e.g. Mint Cars" '
    + 'value="' + _rrTagEsc(pv).replace(/"/g, '&quot;') + '" style="' + st + '">';
}
function _rrTagDef(key) {
  return rrTagFields().filter(function (f) { return f.key === key; })[0] || null;
}
// Swap the value box when the column changes kind (and wire it).
function _rrTagSwapValueBox(def, keepValue) {
  var holder = document.getElementById('rr-tag-vbox');
  if (!holder) return;
  var cur = document.getElementById('rr-tag-value');
  var want = (def && def.fact) ? def.kind : 'text';
  if (cur && cur.getAttribute('data-kind') === want && !(def && def.fact && def.kind === 'select' && holder.getAttribute('data-for') !== def.key)) return;
  holder.innerHTML = _rrTagValueBox(def, keepValue ? (cur ? cur.value : '') : '');
  holder.setAttribute('data-for', def ? def.key : '');
  var inp = document.getElementById('rr-tag-value');
  if (inp) {
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') rrTagNext(); });
    inp.addEventListener('input', rrTagShowSeen);
    inp.addEventListener('change', rrTagShowSeen);
  }
}

// ── v0.9.1556 (Brad: "need to be able to name a column not just give them
// to me. however your suggested ones are okay to keep") ─────────────────
// The custom columns already exist on every sheet; what was missing is
// a way to NAME one at the moment you need it, instead of going to
// Preferences first and coming back. This finds the next unclaimed slot —
// unnamed AND unused by any row, so a column someone filled last year is
// never quietly repurposed.
// v0.9.1862: the "is this slot free?" rule is its own function, because My
// Collection's + Add menu asks the same question (it folds the free slots
// into one "Spare column — name it…" entry). One rule, two askers.
function rrTagCustomIsFree(key) {
  if (!rrIsCustomSlot(key)) return false;   // customcols: the one count (config.js)
  var named = '';
  try { named = (typeof rrPrefRead === 'function' ? rrPrefRead('lv_label_' + key) : localStorage.getItem('lv_label_' + key)) || ''; } catch (e) {}   // v1867: an account setting
  if (named.trim()) return false;
  var used = false;
  try {
    used = Object.values((typeof state !== 'undefined' && state.personalData) || {}).some(function (pd) {
      return pd && String(pd[key] || '').trim();
    });
  } catch (e) {}
  return !used;
}
function rrTagFreeCustomSlot() {
  var _slots = rrCustomSlotKeys();   // customcols: the one count (config.js)
  for (var i = 0; i < _slots.length; i++) {
    if (rrTagCustomIsFree(_slots[i])) return _slots[i];
  }
  return '';
}
// Name it, switch it on, and it behaves like every other column from then
// on — detail page, edit panel, import targets, the column picker.
function rrTagClaimCustom(key, label) {
  // v0.9.1867: ONE writer for "name it and switch it on" (rrFieldClaimCustom,
  // config.js — through the account door, so the name and the switch follow
  // you to the other devices, newest per setting). This module is removable;
  // the writer is not, so it lives there.
  return rrFieldClaimCustom(key, label);
}

function rrTagActive() { return !!_rrTag; }
function rrTagField() { return _rrTag ? _rrTag.field : ''; }

// ── Step 1 + 2: which column, and what goes in it ───────────────
function rrTagOpen(preField, preValue, prePair) {
  var fields = rrTagFields();
  var _BE = (typeof RR_BULK_EDIT !== 'undefined') ? RR_BULK_EDIT : {};
  var old = document.getElementById('rr-tag-setup'); if (old) old.remove();
  // 2026-12-10 (prefstidy): "Put items here" on the places / sub types screens now opens from
  // inside "What I track about each item" — close that window too, or it stays over My Collection.
  if (typeof _ufClose === 'function') _ufClose();
  var ov = document.createElement('div');
  ov.id = 'rr-tag-setup';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9750;display:flex;'
    + 'align-items:center;justify-content:center;padding:1rem';
  ov.innerHTML =
    '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:420px;width:100%;padding:1.1rem;font-family:var(--font-body)">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem">'
    +   '<strong style="font-size:1.02rem;color:var(--text)">' + _rrTagEsc(_BE.title || 'Fill in a column') + '</strong>'
    +   '<button aria-label="Close" onclick="document.getElementById(\'rr-tag-setup\').remove()" style="background:none;border:none;color:var(--text-dim);font-size:1.4rem;cursor:pointer;line-height:1">&times;</button>'
    + '</div>'
    + '<div style="font-size:0.8rem;color:var(--text-dim);line-height:1.5;margin-bottom:0.7rem">'
    +   _rrTagEsc(_BE.intro || 'Pick the column, say what goes in it, then tick the items it applies to.') + '</div>'
    + '<label style="display:block;font-size:0.75rem;color:var(--text-dim);margin-bottom:0.2rem">Column</label>'
    + '<select id="rr-tag-field" class="pref-select" style="width:100%;margin-bottom:0.6rem">'
    // 2026-12-04 (bulkedittypes): the facts under their own heading, the tool's own columns under theirs
    +   '<optgroup label="' + _rrTagEsc(_BE.columnsHeading || 'Your own words') + '">'
    +   fields.filter(function (f) { return !f.fact; }).map(function (f) {
          return '<option value="' + f.key + '"' + (preField === f.key ? ' selected' : '') + '>' + f.label + '</option>';
        }).join('')
    +   '<option value="__new"' + (preField === '__new' ? ' selected' : '') + '>\uff0b New column\u2026</option>'
    +   '</optgroup>'
    +   '<optgroup label="' + _rrTagEsc(_BE.factsHeading || 'Facts about the item') + '">'
    +   fields.filter(function (f) { return f.fact; }).map(function (f) {
          return '<option value="' + f.key + '"' + (preField === f.key ? ' selected' : '') + '>' + _rrTagEsc(f.label) + '</option>';
        }).join('')
    +   '</optgroup>'
    + '</select>'
    + '<div id="rr-tag-newwrap" style="display:none;margin-bottom:0.6rem">'
    +   '<label style="display:block;font-size:0.75rem;color:var(--text-dim);margin-bottom:0.2rem">Name the column</label>'
    +   '<input id="rr-tag-newname" type="text" placeholder="e.g. Shelf, Auction lot, Bought from" '
    +     'style="width:100%;box-sizing:border-box;background:var(--bg);border:1px solid var(--border);border-radius:8px;'
    +     'padding:0.55rem 0.7rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem">'
    +   '<div id="rr-tag-newnote" style="font-size:0.72rem;color:var(--text-dim);margin-top:0.25rem"></div>'
    + '</div>'
    + '<label id="rr-tag-vlabel" style="display:block;font-size:0.75rem;color:var(--text-dim);margin-bottom:0.2rem">What is it?</label>'
    + '<div id="rr-tag-vbox" data-for="' + _rrTagEsc(preField || '') + '">' + _rrTagValueBox(_rrTagDef(preField || (fields[0] && fields[0].key)), preValue || '') + '</div>'
    + '<div id="rr-tag-ownnote" style="display:none;font-size:0.72rem;color:var(--text-dim);margin-top:0.25rem"></div>'
    + '<datalist id="rr-tag-dl"></datalist>'
    // The second half of a paired field — the tote inside the room.
    + '<div id="rr-tag-pair-wrap" style="display:none;margin-top:0.55rem">'
    +   '<label id="rr-tag-plabel" style="display:block;font-size:0.75rem;color:var(--text-dim);margin-bottom:0.2rem">Location Detail</label>'
    +   '<input id="rr-tag-pair" type="text" list="rr-tag-dl2" placeholder="e.g. Tote 1" '
    +     'style="width:100%;box-sizing:border-box;background:var(--bg);border:1px solid var(--border);border-radius:8px;'
    +     'padding:0.55rem 0.7rem;color:var(--text);font-family:var(--font-body);font-size:0.9rem" '
    +     'value="' + _rrTagEsc(prePair || '') + '">'
    +   '<datalist id="rr-tag-dl2"></datalist>'
    +   '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.25rem">Both are written together. Leave this empty to set only the place.</div>'
    + '</div>'
    + '<div id="rr-tag-seen" style="font-size:0.75rem;color:var(--text-dim);margin-top:0.4rem"></div>'
    + '<div style="display:flex;gap:0.5rem;margin-top:0.9rem">'
    +   '<button onclick="document.getElementById(\'rr-tag-setup\').remove()" style="flex:1;padding:0.55rem;border-radius:9px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text-dim);font-family:var(--font-body);font-size:0.85rem;cursor:pointer">Cancel</button>'
    +   '<button onclick="rrTagNext()" style="flex:2;padding:0.55rem;border-radius:9px;border:none;background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-weight:700;font-size:0.9rem;cursor:pointer">Next →</button>'
    + '</div></div>';
  document.body.appendChild(ov);
  rrDismissGuard(ov);   // v0.9.1785
  var sel = document.getElementById('rr-tag-field');
  if (sel) sel.addEventListener('change', rrTagShowSeen);
  // v0.9.1558: arriving from "+ Custom column" — the name box is the point,
  // so open on it rather than making the user find the option first.
  if (preField === '__new' && sel) sel.value = '__new';
  var inp = document.getElementById('rr-tag-value');
  if (inp) {
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') rrTagNext(); });
    inp.addEventListener('input', rrTagShowSeen);   // v0.9.1555b: re-scope the detail list
    inp.addEventListener('change', rrTagShowSeen);   // 2026-12-04: a list or a date box says "change"
    setTimeout(function () {
      // Prefilled from Preferences → Storage Locations: the place is already
      // answered, so start where there is something to do.
      var pin2 = document.getElementById('rr-tag-pair');
      if (preValue && pin2 && document.getElementById('rr-tag-pair-wrap').style.display !== 'none') pin2.focus();
      else inp.focus();
    }, 40);
  }
  var pin = document.getElementById('rr-tag-pair');
  if (pin) pin.addEventListener('keydown', function (e) { if (e.key === 'Enter') rrTagNext(); });
  rrTagShowSeen();
}

// What is already in this column, so nobody invents "Mint cars" when they
// already have "Mint Cars" on forty items.
// v0.9.1556b: one way in for both the pills and the dropdown.
function rrTagUseValue(v) {
  if (!v) return;
  var inp = document.getElementById('rr-tag-value');
  if (!inp) return;
  inp.value = v;
  inp.focus();
  // Re-scope the paired detail list to the place just chosen.
  try { rrTagShowSeen(); } catch (e) {}
  var pick = document.getElementById('rr-tag-pick');
  if (pick) pick.value = '';
}

function rrTagShowSeen() {
  var el = document.getElementById('rr-tag-seen');
  var sel = document.getElementById('rr-tag-field');
  if (!el || !sel) return;
  var key = sel.value, seen = {};
  // v0.9.1555b: paired field → show the second box, and offer the places the
  // user has already set up (Preferences → Storage Locations, v0.9.1532).
  // v0.9.1556: naming a new column.
  try {
    var nw = document.getElementById('rr-tag-newwrap');
    var note = document.getElementById('rr-tag-newnote');
    if (nw) nw.style.display = (key === '__new') ? 'block' : 'none';
    if (key === '__new' && note) {
      var free = rrTagFreeCustomSlot();
      note.textContent = free
        ? 'Your columns are yours — this one appears on the item page, in the list, and can be imported into.'
        : 'All ' + RR_CUSTOM_SLOT_COUNT + ' spare columns are in use. ' + ((typeof RR_PREFS_TRACK !== 'undefined') ? RR_PREFS_TRACK.where : 'Preferences') + ' can rename or delete one.';   // 2026-12-10 prefstidy
      note.style.color = free ? 'var(--text-dim)' : 'var(--t-accent)';
      var nn = document.getElementById('rr-tag-newname');
      if (nn) setTimeout(function () { nn.focus(); }, 30);
    }
  } catch (eNew) {}
  try {
    var def = rrTagFields().filter(function (f) { return f.key === key; })[0] || {};
    // 2026-12-04 (bulkedittypes): a fact gets its own kind of box (a list, a number, a date)
    _rrTagSwapValueBox(def, !def.fact);
    var _on = document.getElementById('rr-tag-ownnote');
    if (_on) {
      var _BW = (typeof RR_BULK_EDIT !== 'undefined') ? RR_BULK_EDIT : {};
      var _sk = (def.own || def.boxOnly);
      _on.style.display = _sk ? 'block' : 'none';
      _on.textContent = _sk ? String(_rrTagSkipWords(def).only || '').replace('{label}', String(def.label || '').toLowerCase()) : '';
    }
    var wrap = document.getElementById('rr-tag-pair-wrap');
    var plab = document.getElementById('rr-tag-plabel');
    var vlab = document.getElementById('rr-tag-vlabel');
    if (wrap) wrap.style.display = def.pair ? 'block' : 'none';
    if (plab && def.pairLabel) plab.textContent = def.pairLabel;
    if (vlab) vlab.textContent = def.pair ? 'Which place?' : 'What is it?';
    var dl = document.getElementById('rr-tag-dl');
    if (dl) {
      var opts = [];
      if (def.key === 'location' && typeof rrSavedLocations === 'function') {
        opts = rrSavedLocations().map(function (l) { return l.name; });
      }
      dl.innerHTML = opts.map(function (v) { return '<option value="' + _rrTagEsc(v) + '"></option>'; }).join('');
    }
    var v1 = document.getElementById('rr-tag-value');
    var dl2 = document.getElementById('rr-tag-dl2');
    if (dl2 && def.pair && typeof rrLocationDetails === 'function') {
      var det = rrLocationDetails(v1 ? v1.value : '');
      dl2.innerHTML = det.map(function (v) { return '<option value="' + _rrTagEsc(v) + '"></option>'; }).join('');
    }
  } catch (ePair) {}
  var _sdef = null;
  try { _sdef = rrTagFields().filter(function (f) { return f.key === key; })[0] || null; } catch (eD) {}
  try {
    Object.values(state.personalData || {}).forEach(function (pd) {
      if (!pd || pd.owned === false) return;   // 2026-12-04: what is in use on the items he OWNS
      if (_sdef && _sdef.own && !_rrTagApplies(_sdef, pd)) return;   // a catalog item's scale / type is not his to set here
      var v = pd && pd[key] ? String(pd[key]).trim() : '';
      if (v) seen[v] = (seen[v] || 0) + 1;
    });
  } catch (e) {}
  var names = Object.keys(seen).sort(function (a, b) { return seen[b] - seen[a]; });
  if (!names.length) { el.textContent = 'Nothing uses this column yet.'; return; }
  // 2026-12-04 (bulkedittypes): a date is shown as a count — the sheet keeps dates as serial
  // numbers, which mean nothing as a pill; a seller pill shows the person, not the Contact ID.
  if (_sdef && _sdef.fact && _sdef.kind === 'date') {
    var _nd = names.reduce(function (t, n) { return t + seen[n]; }, 0);
    el.textContent = _nd.toLocaleString() + (_nd === 1 ? ' item already has a date.' : ' items already have a date.');
    return;
  }
  var _w = function (n) { return _rrTagWords(_sdef, n); };
  // v0.9.1556b (Brad: "i need to be able to see the +25 sub collections cause
  // i may want to add to these. have these in a drop down menu"). The top few
  // stay as one-tap pills; EVERY value is reachable in the dropdown beside
  // them, with its count, so adding to a group you already have never means
  // retyping its name and risking "Mint cars" beside "Mint Cars".
  var pills = names.slice(0, 5).map(function (n) {
    return '<button type="button" onclick="rrTagUseValue(' + JSON.stringify(n).replace(/"/g, '&quot;') + ')" ' +
      'style="border:1px solid var(--border);background:var(--surface2);' +
      'color:var(--text-mid);border-radius:999px;padding:0.05rem 0.5rem;font-size:0.72rem;cursor:pointer;margin:0.1rem 0.15rem 0 0">' +
      _rrTagEsc(_w(n)) + ' <span style="color:var(--text-dim)">' + seen[n] + '</span></button>';
  }).join('');
  var opts = '<option value="">' + (names.length === 1 ? 'The one already in use\u2026' :
              'All ' + names.length + ' already in use\u2026') + '</option>'
    + names.map(function (n) {
        return '<option value="' + _rrTagEsc(n) + '">' + _rrTagEsc(_w(n)) + '  (' + seen[n] + ')</option>';
      }).join('');
  el.innerHTML = '<div style="margin-bottom:0.3rem">Already in use: ' + pills + '</div>'
    + '<select id="rr-tag-pick" onchange="rrTagUseValue(this.value)" class="pref-select" '
    + 'style="width:100%;font-size:0.8rem">' + opts + '</select>';
}

// ── Step 3: into the collection, ticking ────────────────────────
function rrTagNext() {
  var sel = document.getElementById('rr-tag-field');
  var inp = document.getElementById('rr-tag-value');
  var key = sel ? sel.value : '';
  var val = inp ? String(inp.value || '').trim() : '';
  if (!key) return;
  // v0.9.1556: a brand-new column, named here rather than in Preferences.
  var newLabel = '';
  if (key === '__new') {
    var nn = document.getElementById('rr-tag-newname');
    newLabel = nn ? String(nn.value || '').trim() : '';
    if (!newLabel) {
      if (nn) { nn.style.borderColor = 'var(--accent)'; nn.focus(); }
      if (typeof showToast === 'function') showToast('Give the column a name first', 2500);
      return;
    }
    var slot = rrTagFreeCustomSlot();
    if (!slot) {
      if (typeof showToast === 'function') {
        showToast('All ' + RR_CUSTOM_SLOT_COUNT + ' spare columns are in use — rename or delete one in ' + ((typeof RR_PREFS_TRACK !== 'undefined') ? RR_PREFS_TRACK.where : 'Preferences'), 6000, true);   // 2026-12-10 prefstidy
      }
      return;
    }
    if (!rrTagClaimCustom(slot, newLabel)) {   // v0.9.2018: a name another column has is refused (the message says so)
      if (nn) { nn.style.borderColor = 'var(--accent)'; nn.focus(); }
      return;
    }
    key = slot;
  }
  var fields = rrTagFields();
  var def = fields.filter(function (f) { return f.key === key; })[0] || {};
  if (newLabel) def = { key: key, label: newLabel };
  // 2026-12-04 (bulkedittypes): a fact's value is checked against its kind (a number in range,
  // a date, one of the list) and written exactly as Update Info writes it.
  var _chk = _rrTagCheck(def, val);
  if (_chk.err || !_chk.v) {
    if (inp) { inp.style.borderColor = 'var(--accent)'; inp.focus(); }
    if (typeof showToast === 'function') showToast(_chk.err || 'Type what goes in the column first', 2800);
    return;
  }
  val = _chk.v;
  var pinp = document.getElementById('rr-tag-pair');
  var pval = (def.pair && pinp) ? String(pinp.value || '').trim() : '';
  _rrTag = { field: key, label: def.label || key, value: val, sel: {}, replace: false,
             pair: def.pair || '', pairLabel: def.pairLabel || '', pairValue: pval,
             fact: !!def.fact, own: !!(def.own || def.boxOnly), words: _rrTagWords(def, val), def: def };
  var ov = document.getElementById('rr-tag-setup'); if (ov) ov.remove();

  // Show the column being filled, so the value already on a row is visible
  // while ticking — Brad: "let the user see if an item has a pre existing
  // sub collection text."
  // v0.9.1988 (Brad: Sub-collection made here was "not on the detail page …
  // it did not add that column to the add item steps"): the column joins the
  // table through THE door every added column uses — rrTableAdd, whose onAdd
  // (_collSwitchOn, browse.js) turns the field's Preferences switch on, so the
  // detail page, Edit fields, Update Info and the Add steps all know it. This
  // used to write the table layout directly and skipped the switch.
  try {
    var want = [key];
    if (_rrTag.pair) want.push(_rrTag.pair);      // a place is two columns
    want.forEach(function (k) {
      // 2026-12-04 (bulkedittypes): the list column that SHOWS this field — Condition is the
      // 'cond' column, Type the 'type' column — or none (a fact the list has no column for is
      // never added as a column that shows nothing; the bar counts what is already there).
      var col = _rrTagListCol(k);
      if (col && typeof rrTableAdd === 'function') rrTableAdd('collection', col);
    });
  } catch (e) {}

  if (typeof showPage === 'function') showPage('browse');
  try { if (!state.filters.owned) { state.filters.owned = true; } } catch (e) {}
  try { window._rrBrowseSig = null; window._rrCollPageSig = null; } catch (e) {}
  if (typeof _renderCollectionHeader === 'function') _renderCollectionHeader();
  if (typeof renderBrowse === 'function') renderBrowse();
  rrTagBar();
}

// The My Collection column that shows a field: a column whose own id is the field (the tool's own
// columns — Location, Sub-collection, the custom columns), the extra column that reads it (pdKey),
// or a fixed column (Type). '' = the list has no column for it.
function _rrTagListCol(field) {
  try {
    var x = (typeof RR_ROW_EXTRA_COLS !== 'undefined' ? RR_ROW_EXTRA_COLS : []);
    for (var i = 0; i < x.length; i++) if (x[i].col === field) return field;
    for (var j = 0; j < x.length; j++) if (x[j].pdKey === field) return x[j].col;
    if (typeof _COLL_COLS !== 'undefined') {
      for (var k = 0; k < _COLL_COLS.length; k++) if (_COLL_COLS[k].field === field) return _COLL_COLS[k].col;
    }
  } catch (e) {}
  return '';
}

function rrTagToggle(key) {
  if (!_rrTag || !key) return;
  if (_rrTag.sel[key]) delete _rrTag.sel[key]; else _rrTag.sel[key] = true;
  rrTagBar();
}
function rrTagIsSelected(key) { return !!(_rrTag && _rrTag.sel[key]); }

// "Select all" means everything the CURRENT search and filters are showing —
// which is how Brad described using it: type mint, select all.
function rrTagSelectAllShown() {
  if (!_rrTag) return;
  var n = 0;
  try {
    document.querySelectorAll('#page-browse .item-table tbody tr[id^="share-card-"]').forEach(function (tr) {
      var k = tr.id.replace('share-card-', '');
      if (!k) return;
      _rrTag.sel[k] = true; n++;
    });
  } catch (e) {}
  if (typeof renderBrowse === 'function') renderBrowse();
  rrTagBar();
  if (typeof showToast === 'function') showToast(n.toLocaleString() + ' selected on this page', 2200);
}
function rrTagClearSel() {
  if (!_rrTag) return;
  _rrTag.sel = {};
  if (typeof renderBrowse === 'function') renderBrowse();
  rrTagBar();
}

// How many of the ticked rows already carry a value in this column.
function rrTagConflicts() {
  if (!_rrTag) return [];
  var out = [];
  try {
    Object.keys(_rrTag.sel).forEach(function (k) {
      var pd = _rrTagPdFor(k);
      if (!pd) return;
      if (!_rrTagApplies(_rrTag.def, pd)) return;   // 2026-12-04: a catalog item's scale / type is left alone
      var cur = pd[_rrTag.field] ? String(pd[_rrTag.field]).trim() : '';
      if (cur && cur !== _rrTag.value) out.push({ key: k, pd: pd, cur: cur });
    });
  } catch (e) {}
  return out;
}
// 2026-12-04 (bulkedittypes): how many ticked items the fact does NOT apply to (catalog items, for
// Scale and Type — Update Info's rule). Their own value is never touched.
function rrTagOwnSkips() {
  if (!_rrTag || !_rrTag.own) return 0;
  var n = 0;
  try { Object.keys(_rrTag.sel).forEach(function (k) { var pd = _rrTagPdFor(k); if (pd && !_rrTagApplies(_rrTag.def, pd)) n++; }); } catch (e) {}
  return n;
}
function _rrTagPdFor(key) {
  try {
    var all = Object.values(state.personalData || {});
    for (var i = 0; i < all.length; i++) {
      if (all[i] && String(all[i].inventoryId || '') === String(key)) return all[i];
    }
    // Composite fallback key: itemNum|variation|row (the share-key shape).
    var parts = String(key).split('|');
    if (parts.length === 3) {
      for (var j = 0; j < all.length; j++) {
        if (all[j] && String(all[j].itemNum) === parts[0] && String(all[j].row) === parts[2]) return all[j];
      }
    }
  } catch (e) {}
  return null;
}

function rrTagBar() {
  var bar = document.getElementById('rr-tag-bar');
  if (!_rrTag) { if (bar) bar.remove(); return; }
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'rr-tag-bar';
    document.body.appendChild(bar);
  }
  bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:9760;background:var(--surface);'
    + 'border-top:2px solid var(--accent);padding:0.6rem 0.9rem;padding-bottom:calc(0.6rem + var(--rr-safe-b, 0px));display:flex;flex-wrap:wrap;gap:0.5rem;'
    + 'align-items:center;font-family:var(--font-body);box-shadow:0 -4px 18px rgba(0,0,0,0.35)';
  var n = Object.keys(_rrTag.sel).length;
  var conf = rrTagConflicts().length;
  var _own = rrTagOwnSkips();   // 2026-12-04 (bulkedittypes)
  bar.innerHTML =
    '<div style="flex:1;min-width:200px;font-size:0.85rem;color:var(--text)">'
    + 'Filling <strong>' + _rrTagEsc(_rrTag.label) + '</strong> with <strong style="color:var(--accent2,#d4a843)">'
    + _rrTagEsc(_rrTag.words || _rrTag.value)
    + (_rrTag.pairValue ? ' \u00b7 ' + _rrTagEsc(_rrTag.pairValue) : '') + '</strong>'
    + '<div style="font-size:0.76rem;color:var(--text-dim)">' + n.toLocaleString() + ' selected'
    + (conf ? ' · <span style="color:var(--accent2,#d4a843)">' + conf + ' already have something here</span>' : '')
    + (_own ? ' · <span id="rr-tag-ownbar">' + _rrTagEsc(String(_rrTagSkipWords(_rrTag.def).bar || '').replace('{n}', _own.toLocaleString())) + '</span>' : '')
    + ' · search and filter as you go; ticks are kept</div></div>'
    + '<button onclick="rrTagSelectAllShown()" style="' + _rrTagBtn() + '">Select all shown</button>'
    + (n ? '<button onclick="rrTagClearSel()" style="' + _rrTagBtn() + '">Clear</button>' : '')
    + '<button onclick="rrTagApply()" ' + (n ? '' : 'disabled ')
    + 'style="' + _rrTagBtn(true) + (n ? '' : ';opacity:0.45;cursor:default') + '">Apply to ' + n.toLocaleString() + '</button>'
    + '<button onclick="rrTagDone()" style="' + _rrTagBtn() + '">Done</button>';
}
function _rrTagBtn(primary) {
  return 'padding:0.45rem 0.9rem;border-radius:9px;font-family:var(--font-body);font-size:0.85rem;font-weight:600;cursor:pointer;'
    + (primary ? 'border:none;background:var(--accent);color:var(--on-accent)'
               : 'border:1.5px solid var(--border);background:var(--surface2);color:var(--text-mid)');
}
function _rrTagEsc(v) {
  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ── Apply — writes immediately, and remembers how to undo it ────
async function rrTagApply() {
  if (!_rrTag) return;
  // v0.9.1569 (Brad's decision, 2026-08-23: "ticking a folded group row
  // tags ALL pieces"): before anything else, a ticked LEAD expands to every
  // piece of its group — but ONLY while the fold is active. With a search
  // open the members are their own rows, so a tick means exactly that row.
  // Expansion lands in _rrTag.sel itself, so the conflict check, the write
  // and the undo all see the same set.
  try {
    if (typeof _grpFoldActive === 'function' && _grpFoldActive()
        && typeof _grpFoldInfo === 'function') {
      Object.keys(_rrTag.sel).forEach(function (k) {
        var pd = _rrTagPdFor(k);
        var gi = pd ? _grpFoldInfo(pd) : null;
        if (!gi || gi.lead !== pd) return;
        gi.pieceKeys.forEach(function (pk) {
          var p = state.personalData[pk];
          if (!p || p === pd) return;
          var key = (p.inventoryId && String(p.inventoryId))
                 || (p.itemNum + '|' + (p.variation || '') + '|' + (p.row || 0));
          _rrTag.sel[key] = true;
        });
      });
    }
  } catch (e) { console.warn('[bulk tag] group expand:', e); }
  var keys = Object.keys(_rrTag.sel);
  if (!keys.length) return;
  var conflicts = rrTagConflicts();
  var replaceThem = false;
  if (conflicts.length) {
    // Brad's rule: nothing is lost by accident. Say what is there, and let
    // him choose. Cancel means neither — go back and untick them.
    var msg = conflicts.length.toLocaleString() + ' of the ' + keys.length.toLocaleString()
      + ' you picked already have something in ' + _rrTag.label + ' (for example "'
      + rrEsc(conflicts[0].cur) + '").\n\nReplace those too, or leave them alone and fill only the rest?';
    replaceThem = await appConfirm(msg, { title: 'Some already have a value', ok: 'Replace those too', cancel: 'Leave those alone' });
  }
  // 2026-12-04 (bulkedittypes): the facts follow Update Info's rule — Scale and Type only on
  // items not tied to a catalog entry; the others are counted and left exactly as they are.
  var ownSkipped = 0;
  var targets = [];
  keys.forEach(function (k) {
    var pd = _rrTagPdFor(k);
    if (!pd || !pd.row) return;
    if (!_rrTagApplies(_rrTag.def, pd)) { ownSkipped++; return; }
    var cur = pd[_rrTag.field] ? String(pd[_rrTag.field]).trim() : '';
    if (cur === _rrTag.value) return;                 // already says it
    if (cur && !replaceThem) return;                  // leave it alone
    targets.push({ key: k, pd: pd, prev: cur });
  });
  if (!targets.length) {
    if (typeof showToast === 'function') {
      showToast(ownSkipped
        ? String(_rrTagSkipWords(_rrTag.def).note || '').replace('{n}', ownSkipped.toLocaleString()).replace('{label}', String(_rrTag.label).toLowerCase())
        : 'Nothing to change — those already say ' + (_rrTag.words || _rrTag.value), 4500);
    }
    return;
  }
  var col = _rrTagColLetter(_rrTag.field);
  if (!col) { if (typeof showToast === 'function') showToast('That column is not on your sheet yet', 4000, true); return; }
  // v0.9.1555b: a place is two columns written together, or it is half an
  // address. "Storage Room 2" with no tote helps nobody find anything.
  var col2 = (_rrTag.pair && _rrTag.pairValue) ? _rrTagColLetter(_rrTag.pair) : '';

  // 2026-12-04 (bulkedittypes): WHERE each item is NOW, and what its cell says NOW. Another device
  // may have added or removed rows (every row below moves) or filled the cell since this one
  // loaded. ONE read of the Inventory ID column and the column(s) being written: each item is
  // written at the row that holds its Inventory ID today, and "leave the ones that have a value"
  // looks at the sheet, not at this device's copy. An item whose ID is not found once is left alone.
  var fresh = null;
  try { fresh = await _rrTagFreshRows([col, col2].filter(Boolean)); } catch (eF) { fresh = null; }
  if (!fresh) {
    if (typeof showToast === 'function') showToast('Could not reach your sheet \u2014 nothing was changed. Please try again.', 6000, true);
    return;
  }
  // review r1: each reason counted on its own and said plainly — never "changed elsewhere" for an item
  // that simply has no inventory number (the old tool wrote those by row; without an ID there is no safe address).
  var left = { noId: 0, twice: 0, gone: 0, changed: 0 };
  targets = targets.filter(function (t) {
    var id = String(t.pd.inventoryId || '').trim();
    if (!id) { left.noId++; return false; }
    var at = fresh.rowOf[id];
    if (at === 0) { left.twice++; return false; }       // on two rows: never guess which
    if (!at) { left.gone++; return false; }             // removed (here or on another device)
    var now = String(fresh.cell[col][at] == null ? '' : fresh.cell[col][at]).trim();
    if (now && now !== t.prev && !replaceThem) { left.changed++; return false; }   // filled on another device meanwhile
    t.row = at;
    t.prev = now;                                     // undo puts back what the SHEET said
    if (col2) t.prev2 = String(fresh.cell[col2][at] == null ? '' : fresh.cell[col2][at]).trim();
    return true;
  });
  var _BL = (typeof RR_BULK_EDIT !== 'undefined') ? RR_BULK_EDIT : {};
  var leftWords = [['noId', _BL.leftNoId], ['twice', _BL.leftTwice], ['gone', _BL.leftGone], ['changed', _BL.leftChanged]]
    .filter(function (x) { return left[x[0]] && x[1]; })
    .map(function (x) { return String(x[1]).replace('{n}', left[x[0]].toLocaleString()); });
  if (!targets.length) {
    if (typeof showToast === 'function') showToast('Nothing to change' + (leftWords.length ? ' \u2014 ' + leftWords.join(' · ') : '.'), 5000);
    return;
  }

  if (typeof showToast === 'function') showToast('Writing ' + targets.length.toLocaleString() + ' items…', 2000);
  var data = [];
  targets.forEach(function (t) {
    data.push({ range: PERSONAL_TAB + '!' + col + t.row, values: [[_rrTag.value]] });
    if (col2) data.push({ range: PERSONAL_TAB + '!' + col2 + t.row, values: [[_rrTag.pairValue]] });
  });
  try {
    // One request per 500 rows — the same shape the import uses, because a
    // request per row would take minutes on a collection this size.
    for (var i = 0; i < data.length; i += 500) {
      await _rrTagBatch(data.slice(i, i + 500));
    }
  } catch (e) {
    console.error('[bulk tag] write failed:', e);
    // v0.9.1813: plain words for the user; the detail is in the console line above.
    if (typeof showToast === 'function') showToast('Could not save your tags \u2014 nothing was changed. Please try again.', 6000, true);
    return;
  }
  // Local copy + undo record, then let the list repaint.
  targets.forEach(function (t) {
    t.pd[_rrTag.field] = _rrTag.value;
    if (col2) t.pd[_rrTag.pair] = _rrTag.pairValue;
    t.pd.row = t.row;   // 2026-12-04: where it really is now
  });
  _rrTagSaveUndo({
    when: new Date().toISOString(), field: _rrTag.field, label: _rrTag.label, value: _rrTag.value,
    words: _rrTag.words || '',
    kind: (_rrTag.def && _rrTag.def.fact) ? _rrTag.def.kind : 'text',
    pair: col2 ? _rrTag.pair : '', pairValue: col2 ? _rrTag.pairValue : '',
    rows: targets.map(function (t) {
      return { row: t.row, prev: t.prev, prev2: (t.prev2 || ''), invId: t.pd.inventoryId || '' };
    }),
  });
  _rrTag.sel = {};
  try { window._rrBrowseSig = null; window._rrCollPageSig = null; } catch (e) {}
  if (typeof renderBrowse === 'function') renderBrowse();
  rrTagBar();
  if (typeof showToast === 'function') {
    showToast('✓ ' + targets.length.toLocaleString() + ' items set to ' + (_rrTag.words || _rrTag.value)
      + (conflicts.length && !replaceThem ? ' · ' + conflicts.length + ' left as they were' : '')
      + (ownSkipped ? ' · ' + String(_rrTagSkipWords(_rrTag.def).done || '').replace('{n}', ownSkipped.toLocaleString()) : '')
      + (leftWords.length ? ' · ' + leftWords.join(' · ') : '')
      + ' — tap Undo in Preferences to reverse', 6000);
  }
}
// 2026-12-04 (bulkedittypes): does a cell read back from the sheet hold this value? The sheet
// gives numbers back as numbers and dates as day serials (USER_ENTERED turned "2026-03-14" into a
// date), so a date compares as the date and a number as the number.
function _rrTagSame(kind, cellVal, value) {
  var c = (cellVal == null) ? '' : cellVal, v = String(value == null ? '' : value).trim();
  if (kind === 'date') {
    var n = Number(c);
    if (c !== '' && isFinite(n) && n > 20000 && n < 80000) {
      c = new Date(Math.round((n - 25569) * 86400000)).toISOString().slice(0, 10);
    }
    return String(c).trim().slice(0, 10) === v;
  }
  if (kind === 'number') return c !== '' && Number(c) === Number(v);
  return String(c).trim() === v;
}
// 2026-12-04 (bulkedittypes): ONE read — the Inventory ID column and the columns about to be
// written. rowOf: inventory id → its row today (an id found on two rows maps to 0: never guess);
// cell[letter][row] → that cell's value today. null when the sheet cannot be read.
async function _rrTagFreshRows(letters) {
  var idCol = _rrTagColLetter('inventoryId');
  if (!idCol || typeof sheetsBatchGet !== 'function') return null;
  var ranges = [PERSONAL_TAB + '!' + idCol + ':' + idCol].concat((letters || []).map(function (L) { return PERSONAL_TAB + '!' + L + ':' + L; }));
  var res = await sheetsBatchGet(state.personalSheetId, ranges);
  var vr = (res && res.valueRanges) || [];
  if (vr.length !== ranges.length) return null;
  var rowOf = {}, cell = {};
  ((vr[0] && vr[0].values) || []).forEach(function (r, i) {
    var id = String((r && r[0]) == null ? '' : r[0]).trim();
    if (!id || i === 0) return;                      // row 1 is the header
    rowOf[id] = (rowOf[id] === undefined) ? (i + 1) : 0;
  });
  (letters || []).forEach(function (L, j) {
    var m = {};
    ((vr[j + 1] && vr[j + 1].values) || []).forEach(function (r, i) { m[i + 1] = (r && r[0] != null) ? r[0] : ''; });
    cell[L] = m;
  });
  return { rowOf: rowOf, cell: cell };
}
async function _rrTagBatch(data) {
  var res = await fetch('https://sheets.googleapis.com/v4/spreadsheets/' + state.personalSheetId + '/values:batchUpdate', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
    // v0.9.2044: the third USER_ENTERED writer — its cells go through the same one rule as sheetsUpdate / sheetsAppend
    body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data: (data || []).map(function (d) {
      return (d && Array.isArray(d.values) && typeof rrSheetCells === 'function') ? Object.assign({}, d, { values: rrSheetCells(d.values) }) : d;
    }) }),
  });
  if (!res.ok) throw new Error('Sheets said ' + res.status);
  return res.json();
}
function _rrTagColLetter(field) {
  try {
    var i = (typeof PERSONAL_FIELD_INDEX !== 'undefined') ? PERSONAL_FIELD_INDEX[field] : undefined;
    if (i === undefined) return '';
    return (typeof _impColLetter === 'function') ? _impColLetter(i + 1) : _rrTagLetter(i + 1);
  } catch (e) { return ''; }
}
function _rrTagLetter(n) {
  var s = '';
  while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
function _rrTagSaveUndo(batch) {
  try {
    var all = JSON.parse(localStorage.getItem(_RR_TAG_UNDO) || '[]');
    all.push(batch);
    localStorage.setItem(_RR_TAG_UNDO, JSON.stringify(all.slice(-10)));
  } catch (e) {}
}

// ── Done / another round ────────────────────────────────────────
function rrTagDone() {
  _rrTag = null;
  var bar = document.getElementById('rr-tag-bar'); if (bar) bar.remove();
  try { window._rrBrowseSig = null; window._rrCollPageSig = null; } catch (e) {}
  if (typeof renderBrowse === 'function') renderBrowse();
}

// ── Undo, from Preferences ──────────────────────────────────────
function rrTagUndoListHtml() {
  var all = [];
  try { all = JSON.parse(localStorage.getItem(_RR_TAG_UNDO) || '[]'); } catch (e) {}
  if (!all.length) return '';
  return all.slice().reverse().slice(0, 3).map(function (b, i) {
    var when = String(b.when || '').slice(0, 16).replace('T', ' ');
    var _v = _rrTagEsc(b.words || b.value) + (b.pairValue ? ' \u00b7 ' + _rrTagEsc(b.pairValue) : '');
    return '<div class="pref-row"><div class="pref-row-label"><strong>' + _rrTagEsc(b.label) + ' → ' + _v + '</strong>'
      + '<span>' + (b.rows || []).length.toLocaleString() + ' items · ' + when + '</span></div>'
      + '<button class="pref-btn danger" onclick="rrTagUndo(' + (all.length - 1 - i) + ',this)">Undo</button></div>';
  }).join('');
}
async function rrTagUndo(idx, btn) {
  var all = [];
  try { all = JSON.parse(localStorage.getItem(_RR_TAG_UNDO) || '[]'); } catch (e) {}
  var b = all[idx];
  if (!b) return;
  if (btn) { btn.disabled = true; btn.textContent = 'Undoing…'; }
  var col = _rrTagColLetter(b.field);
  if (!col) { if (btn) { btn.disabled = false; btn.textContent = 'Undo'; } return; }
  var col2 = b.pair ? _rrTagColLetter(b.pair) : '';
  // 2026-12-04 (bulkedittypes): each item is found by its Inventory ID where it is NOW, and its
  // old value goes back only where the cell still says what this Apply wrote — an item changed
  // since (here or on another device) keeps that change. An older undo record without IDs is
  // written by its row, as before.
  var fresh = null;
  try { fresh = await _rrTagFreshRows([col, col2].filter(Boolean)); } catch (eF) { fresh = null; }
  var data = [], back = [], kept = 0;
  (b.rows || []).forEach(function (r) {
    var at = r.row;
    if (r.invId && fresh) {
      at = fresh.rowOf[String(r.invId).trim()] || 0;
      if (!at) { kept++; return; }
      if (!_rrTagSame(b.kind, fresh.cell[col][at], b.value)) { kept++; return; }
    }
    data.push({ range: PERSONAL_TAB + '!' + col + at, values: [[r.prev || '']] });
    // Both halves go back, or undoing a place leaves a tote behind.
    if (col2) data.push({ range: PERSONAL_TAB + '!' + col2 + at, values: [[r.prev2 || '']] });
    back.push({ r: r, at: at });
  });
  try {
    for (var i = 0; i < data.length; i += 500) await _rrTagBatch(data.slice(i, i + 500));
  } catch (e) {
    console.error('[bulk tag] undo failed:', e);
    if (typeof showToast === 'function') showToast('Could not undo the tags \u2014 please try again.', 5000, true);
    if (btn) { btn.disabled = false; btn.textContent = 'Undo'; }
    return;
  }
  // Put the old values back in memory too — by Inventory ID (a row number alone could be another item now).
  try {
    back.forEach(function (x) {
      Object.values(state.personalData || {}).forEach(function (pd) {
        if (!pd) return;
        var same = x.r.invId ? String(pd.inventoryId || '') === String(x.r.invId) : String(pd.row) === String(x.r.row);
        if (!same) return;
        pd[b.field] = x.r.prev || '';
        if (b.pair) pd[b.pair] = x.r.prev2 || '';
        pd.row = x.at;
      });
    });
  } catch (e) {}
  all.splice(idx, 1);
  try { localStorage.setItem(_RR_TAG_UNDO, JSON.stringify(all)); } catch (e) {}
  try { window._rrBrowseSig = null; window._rrCollPageSig = null; } catch (e) {}
  if (typeof renderBrowse === 'function') renderBrowse();
  if (typeof buildPreferences === 'function') buildPreferences();
  if (typeof showToast === 'function') showToast('✓ Put ' + back.length.toLocaleString() + ' items back'
    + (kept ? ' · ' + kept.toLocaleString() + ' changed since and left as they are' : ''), 5000);
}

if (typeof window !== 'undefined') {
  window.rrTagOpen = rrTagOpen;
  window.rrTagNext = rrTagNext;
  window.rrTagShowSeen = rrTagShowSeen;
  window.rrTagUseValue = rrTagUseValue;
  window.rrTagToggle = rrTagToggle;
  window.rrTagIsSelected = rrTagIsSelected;
  window.rrTagSelectAllShown = rrTagSelectAllShown;
  window.rrTagClearSel = rrTagClearSel;
  window.rrTagApply = rrTagApply;
  window.rrTagDone = rrTagDone;
  window.rrTagActive = rrTagActive;
  window.rrTagField = rrTagField;
  window.rrTagUndo = rrTagUndo;
  window.rrTagUndoListHtml = rrTagUndoListHtml;
  window.rrTagFields = rrTagFields;
  window.rrTagFreeCustomSlot = rrTagFreeCustomSlot;
  window.rrTagCustomIsFree = rrTagCustomIsFree;   // v0.9.1862
  window.rrTagClaimCustom = rrTagClaimCustom;
}
