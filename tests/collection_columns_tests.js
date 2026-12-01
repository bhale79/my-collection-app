// ═══════════════════════════════════════════════════════════════
// collection_columns_tests.js — Session 82.
//
// Brad: "i check location and location detail, and neither column showed up."
// They did show up — underneath the Actions column. Every width in the
// collection table was written as nth-child(1..7), from when the table always
// had exactly seven columns. The column picker made that count variable, so
// the moment a column was added, "column 7" was no longer Actions: the real
// Actions cell lost its width and the text overlapped.
//
// Run:  node tests/collection_columns_tests.js
// ═══════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'app', 'app.css'), 'utf8');
const js = fs.readFileSync(path.join(__dirname, '..', 'app', 'browse.js'), 'utf8');
// v0.9.1864: the editor itself is table-columns.js (ONE column editor, My Collection + For Sale)
const eng = fs.readFileSync(path.join(__dirname, '..', 'app', 'table-columns.js'), 'utf8');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('PASS  ' + name + (detail !== undefined ? '  -> ' + detail : '')); }
  else { fail++; console.log('FAIL  ' + name + (detail !== undefined ? '  -> ' + detail : '')); }
}

// ── the bug itself ──────────────────────────────────────────────
ok('no width in the collection table is keyed to a column POSITION',
   !/item-table\.collection-view (th|td):nth-child/.test(css),
   'nth-child widths are what broke when the column count became variable');
ok('widths follow the column id instead', /collection-view th\[data-col="num"\]/.test(css));
ok('Actions keeps a real width of its own', /th\[data-col="actions"\][\s\S]{0,120}min-width: 250px/.test(css));
// v0.9.1993: the 90 px floor is for the columns a USER adds — it had been
// overriding the built-in columns' own widths too (Var. "1" took 108 px).
// collection_widths_1993_tests measures the result in real Chromium.
ok('an added column can never be squeezed to nothing (the 90 px floor, built-in columns excluded)',
   /th\[data-col\]:not\(\[data-col="mfr"\]\)[^{]*\{ min-width: 90px; \}/.test(css) && /:not\(\[data-col="actions"\]\)/.test(css));
ok('the table may be wider than the panel now', /collection-view \{ table-layout: auto/.test(css));
// (Other pages still use nth-child legitimately — they have fixed columns.
// This only asserts it for the collection table, which does not.)
ok('the phone rule also stopped counting columns',
   !/collection-view (th|td):nth-child\(7\)/.test(css) &&
   /@media \(max-width: 760px\)[\s\S]{0,220}collection-view th\[data-col="actions"\]/.test(css));

// ── every cell carries its id, or the widths hit nothing ───────
['mfr', 'num', 'var', 'type', 'photo', 'desc', 'worth', 'added', 'actions'].forEach(function (id) {
  ok('the ' + id + ' cell is tagged with its column', js.indexOf('data-col="' + id + '"') > 0);
});
ok('user-chosen columns are tagged too (the ONE cell builder, table-columns.js)',
   /_cells\[xc\.col\] = rrRowExtraCellHtml\(xc, pd/.test(js) && /'<td data-col="' \+ xc\.col \+ '"'/.test(eng));

// ── the scrollbar Brad asked to be able to see ─────────────────
// v0.9.1544 moved these onto the PINNED bar — the wrap's own bar is hidden,
// because it sits at the bottom of a 3,370-row table where nobody can reach it.
ok('the horizontal scrollbar is visible, not hairline',
   /#rr-hscroll::-webkit-scrollbar \{ height: 14px/.test(css));
ok('...and coloured so it can be found',
   /#rr-hscroll::-webkit-scrollbar-thumb \{ background: var\(--accent\)/.test(css));
ok('...including on Firefox', /#rr-hscroll \{[\s\S]{0,260}scrollbar-color: var\(--accent\)/.test(css));

// ── edit mode on the header itself ─────────────────────────────
ok('the header has an edit mode', /function _collColEdit/.test(js) && /function rrTableEdit\(id, on\)/.test(eng));
ok('a heading can be removed from the header', /function _collDropCol/.test(js) && /function rrTableDrop\(id, col\)/.test(eng));
ok('headings can be dragged to reorder', /function rrTableWireDrag\(id, thead\)/.test(eng));
ok('...and dropping one saves the new order', /rrTableSetOrder\(id, order\);/.test(eng));
ok('there is an Add menu for columns not on the table', /function _collAddColMenu/.test(js) && /function rrTableAddMenu\(id, ev\)/.test(eng));
ok('...listing only what is missing', /if \(vis\.indexOf\(c\.col\) >= 0 \|\| t\.locked\.indexOf\(c\.col\) >= 0\) return false;/.test(eng));   // v0.9.1864 spelling
// v0.9.1862 — the real-button proof of the menu, the switch rule and the
// words lives in column_switch_tests.js (real Chromium); here, the source
// rules that keep it honest.
ok('every standard column names the sheet field it shows, so it can be described',
   _COLL_COLS_FIELDS_OK(),
   'rrFieldHelp is keyed by the personal-sheet field');
function _COLL_COLS_FIELDS_OK() {
  var m = js.match(/var _COLL_COLS = \[([\s\S]*?)\];/);
  if (!m) return false;
  var rows = m[1].split('\n').filter(function (l) { return /\{ col:/.test(l); });
  return rows.length === 8 && rows.every(function (l) { return /field: '[A-Za-z]+'/.test(l); });
}
ok('the chosen columns are part of the list’s "did anything change?" check',
   /\(typeof _collVisibleCols === 'function' \? _collVisibleCols\(\)\.join\(','\) : ''\),?\s*\n[\s\S]{0,500}?\]\.join\('~'\)/.test(js),   // 2026-11-30: the theme/skin term may follow it
   'without this, + Add / × / drag / Done rewrote the headings and the rows kept their old cells (v1861 and before)');
ok('Maker and Item # cannot be dragged or removed',
   /th\.rr-th-edit:not\(\.locked\)/.test(eng) && /locked \? 'false' : 'true'/.test(eng) && /locked: _COLL_LOCKED,/.test(js));
// v0.9.1589 RE-PIN: the old top-right Columns button's code was a branch
// wired permanently shut (`if (false && …)`) since the v1543/1545 rework
// moved the way in onto the header bar itself. Session 87 deleted the dead
// block (no-drill-residue flagged it), so the pin flips: the residue must
// STAY gone. The live way into edit mode is _collColEdit via the header-bar
// Edit Headers button, which the checks above already cover.
ok('the old Columns button stays deleted, not parked behind if(false)',
   !/if \(false && _btnArea/.test(js) && !/'\u2637 Columns'/.test(js));

// ── v0.9.1544: one vertical scrollbar, and a reachable sideways one ─────
const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
ok('the inner panel no longer scrolls vertically',
   !/browse-table-wrap"[^>]*max-height:calc\(100vh - 175px\);overflow-y:auto/.test(html),
   'two vertical scrollbars is what hid the sideways one');
ok('...in the stylesheet either', /browse-table-wrap \{ overflow-x: auto; overflow-y: visible; \}/.test(css));
ok('the wrap\u2019s own sideways bar is hidden', /browse-table-wrap \{ scrollbar-width: none; \}/.test(css));
ok('a pinned sideways bar exists instead', /#rr-hscroll \{[\s\S]{0,200}position: fixed; bottom: var\(--rr-safe-b\)/.test(css));   // v0.9.2055 (A1): above the home bar
ok('...and it is visible, not hairline', /#rr-hscroll::-webkit-scrollbar \{ height: 14px; \}/.test(css));
ok('the bar is a REAL scrollbar over a spacer, not a drawing',
   /bar\.firstChild\.style\.width = wrap\.scrollWidth/.test(js));
ok('it scrolls the table when dragged', /w\.scrollLeft = bar\.scrollLeft/.test(js));
ok('...and follows the table when scrolled the other way', /bar\.scrollLeft = wrap\.scrollLeft/.test(js));
ok('the two-way sync cannot loop', /if \(lock\) return; lock = true;/.test(js));
ok('it hides when nothing needs scrolling', /var need = wrap\.scrollWidth > wrap\.clientWidth \+ 4;/.test(js));
ok('it hides when the table is off screen', /r\.bottom < 40 \|\| r\.top > window\.innerHeight - 20/.test(js));
ok('it re-measures when the columns change', /setTimeout\(rrStickyHScroll, 30\)/.test(js));
ok('...and after the list re-renders', /setTimeout\(rrStickyHScroll, 40\)/.test(js));

// ── v0.9.1545: the control moved to where it acts ───────────────────────
// v0.9.1558 (Brad): "get rid of the edit headers button, leave the pencil
// icon next to actions." One door, on the thing it edits.
ok('the Edit Headers chip is gone from the Show row',
   !/\\u270E Edit Headers/.test(js));
ok('the pencil on the Actions heading still opens edit mode',
   /title="Edit columns[\s\S]{0,160}rrTableEdit\(\\'' \+ id \+ '\\',true\)/.test(eng));
ok('...and is a real button, not a faint glyph',
   /rrTableEdit\(\\'' \+ id \+ '\\',true\)[\s\S]{0,200}border:1px solid var\(--border\)/.test(eng));
ok('edit mode still offers Done', /rrTableEdit\(\\'' \+ id \+ '\\',false\)[\s\S]{0,220}Done<\/button>/.test(eng));
// v0.9.1711: this used to pin the LINE that removed a stray old button —
// but nothing has built #cols-btn-collection since 1545, so that line was a
// guarded no-op and went in the sweep. What matters is that nothing BUILDS
// the old top-right button any more; pin that directly.
ok('the old top-right Columns button is gone (nothing builds or names #cols-btn-collection)',
   !/cols-btn-collection/.test(js.replace(/\/\/[^\n]*/g, '')));
ok('the row no longer vanishes when a collection has no catalogs or paper',
   /if \(!state\.filters\.owned \|\| isMobile\) \{ if \(bar\) bar\.style\.display = 'none'; return; \}/.test(js),
   'it carries Edit Headers now, which every collection needs');
ok('...and the Show chips simply sit it out', /var _showChips = sections\.length/.test(js));

// ── v0.9.1547: every header sorts (Brad) ───────────────────────────────
// (The old line survives inside a comment explaining why it went — match
// only real code: an assignment at the start of a line.)
ok('a column is no longer unsortable just for being addable',
   !/\n\s*c = \{[^}]*noSort: c\.noSort \|\| !!c\.pdKey/.test(js),
   'having a pdKey is what makes a column addable — it cannot also mean unsortable');
ok('only Photo has nothing to sort by', /noSort: function \(c\) \{ return c\.col === 'photo'; \}/.test(js));
ok('every extra column gets a sort key', /_COLL_EXTRA_COLS\.forEach\(function \(xc\) \{[\s\S]{0,300}_row\[xc\.col\] = raw;/.test(js));
ok('money columns sort by value, not by their text',
   /if \(xc\.col === l\.col && xc\.money\) num = true;/.test(js));   // 2026-11-30 (multisort): per sort level
ok('blank cells sort to the bottom in BOTH directions',
   /if \(ea !== eb\) return ea \? 1 : -1;/.test(js),
   'sorting by Location and getting 1,300 empty rows first answers nothing');

// The comparator itself, run.
(function () {
  function cmp(col, dir, money) {
    var numeric = money, blankLast = !numeric, d = dir === 'desc' ? -1 : 1;
    return function (a, b) {
      var r;
      if (blankLast) {
        var ea = !String(a[col] || '').trim(), eb = !String(b[col] || '').trim();
        if (ea !== eb) return ea ? 1 : -1;
      }
      if (numeric) r = a[col] - b[col];
      else r = String(a[col]).localeCompare(String(b[col]), undefined, { numeric: true, sensitivity: 'base' });
      if (r === 0) r = (a.it.itemNum || '').localeCompare(b.it.itemNum || '', undefined, { numeric: true });
      return r * d;
    };
  }
  var rows = [
    { it: { itemNum: '1' }, location: 'Rm 107 Rack 2' },
    { it: { itemNum: '2' }, location: '' },
    { it: { itemNum: '3' }, location: 'Rm 106 Tote 23' },
    { it: { itemNum: '4' }, location: 'Rm 107 Rack 10' },
  ];
  var asc = rows.slice().sort(cmp('location', 'asc', false)).map(function (r) { return r.location || '(blank)'; });
  var desc = rows.slice().sort(cmp('location', 'desc', false)).map(function (r) { return r.location || '(blank)'; });
  ok('sorted ascending, blanks are last', asc[asc.length - 1] === '(blank)', asc.join(' | '));
  ok('sorted descending, blanks are STILL last', desc[desc.length - 1] === '(blank)', desc.join(' | '));
  ok('Rack 2 comes before Rack 10, not after',
     asc.indexOf('Rm 107 Rack 2') < asc.indexOf('Rm 107 Rack 10'));
})();

console.log('');
console.log(fail === 0 ? 'ALL COLUMN TESTS GREEN (' + pass + ')' : fail + ' FAILING of ' + (pass + fail));
process.exit(fail === 0 ? 0 : 1);
