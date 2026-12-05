// ═══════════════════════════════════════════════════════════════
// bulk_tag_tests.js — Session 82. Brad's design, built to his words.
//
//   "i would want to have an add column button. i set the column up to say
//    sub collection. so the next question is what is the sub collection, i
//    would say Mint Cars. when i hit next it brings up my collection page
//    where i can check items like the share button… i would probably type
//    mint in the search… i can then hit select all or tick the ones i want
//    to. then i hit apply, and it puts Mint Cars in those sub collection
//    column. then i can hit done or i can add another sub collection."
//
//   "apply writes immediately"
//   "let the user see if an item has a pre existing sub collection text"
//   "now location is a different beast, cause it can be 2 columns that need
//    to be seen together — location, and sub location. so storage room 2,
//    tote 1"
//   "we have a place in preferences to manage location so we need to modify
//    that as well"
//
// Run:  node tests/bulk_tag_tests.js
// ═══════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
const P = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
const tag = P('bulk-tag.js'), browse = P('browse.js'), prefs = P('prefs.js'),
      html = P('index.html'), sw = P('sw.js'), css = P('app.css');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('PASS  ' + name + (detail !== undefined ? '  -> ' + detail : '')); }
  else { fail++; console.log('FAIL  ' + name + (detail !== undefined ? '  -> ' + detail : '')); }
}

// ── the flow, in his order ─────────────────────────────────────
// v0.9.1558 (Brad): "move the fill column button to between add and done
// when edit is selected, change its text to +custom column."
// v0.9.1864: the header is drawn by the ONE column editor (table-columns.js);
// My Collection hands it the button as its editExtras, which the engine puts
// between + Add and Done.
ok('the way in sits between + Add and Done, in edit mode',
   /editExtras: _collEditExtras,/.test(browse) && /function _collEditExtras\(\)[\s\S]{0,400}\+ Custom column<\/button>'/.test(browse)
   && /\+ Add<\/button>' \+ extras \+[\s\S]{0,300}Done<\/button>'/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'table-columns.js'), 'utf8')));
ok('...and it opens straight on naming a new column', /rrTagOpen\(\\'__new\\'\)/.test(browse));
ok('the loose chip on the Show row is gone', !/Fill a column<\/button>/.test(browse));
ok('arriving that way preselects the new-column option',
   /preField === '__new' \? ' selected' : ''/.test(tag) && /if \(preField === '__new' && sel\)/.test(tag));
ok('step 1 picks the column', /id="rr-tag-field"/.test(tag));
ok('step 2 asks what goes in it', /What is it\?/.test(tag));
ok('...and shows values already in use, with counts', /Already in use/.test(tag));
ok('step 3 goes to the collection with ticking on',
   /function rrTagNext[\s\S]{0,5000}showPage\('browse'\)[\s\S]{0,600}rrTagBar\(\)/.test(tag));   // 2026-12-04 (bulkedittypes): the value check made rrTagNext longer
ok('ticking reuses the share gutter', /rrTagActive === 'function' && rrTagActive\(\)\) return true;/.test(browse));
ok('...without share mode’s ten-item cap', !/Maximum 10/.test(tag));
ok('a row click ticks it while tagging', /_inTagModeD\s*\?\s*"rrTagToggle/.test(browse));
ok('Select all takes what the search is showing', /function rrTagSelectAllShown/.test(tag));
ok('ticks survive a new search', /ticks are kept/.test(tag),
   'so a group can be built across several searches');
ok('Apply writes immediately', /async function rrTagApply/.test(tag) && /values:batchUpdate/.test(tag));
ok('...and you can go straight round again', /Add another|rrTagOpen/.test(tag) && /function rrTagDone/.test(tag));

// ── his two rules ──────────────────────────────────────────────
ok('an existing value is SHOWN on the row, not just counted',
   /data-tagcol="1"/.test(browse) && /td\[data-tagcol="1"\]/.test(css),
   'the column being filled is tinted while ticking');
ok('...and rows that already have one are left alone by default',
   /if \(cur && !replaceThem\) return;/.test(tag));
ok('...with the choice spelled out on the buttons (v0.9.1819: the app\'s own box, not the browser\'s)', /appConfirm\(msg, \{ title: 'Some already have a value', ok: 'Replace those too', cancel: 'Leave those alone' \}\)/.test(tag));
ok('every Apply is undoable', /function rrTagUndo\b/.test(tag) && /_rrTagSaveUndo/.test(tag));
ok('...reachable from Preferences', /rrTagUndoListHtml/.test(prefs));

// ── location is a pair ─────────────────────────────────────────
ok('Location carries its detail', /key: 'location', label: 'Location', pair: 'locationDetail'/.test(tag));
ok('Location Detail is not offered alone', !/\{ key: 'locationDetail', label: 'Location Detail' \}/.test(tag),
   'a tote with no room is not an address');
ok('both boxes appear for a paired field', /id="rr-tag-pair-wrap"/.test(tag));
// 2026-12-04 (bulkedittypes): the second column's old value is read from the SHEET with the first (_rrTagFreshRows)
ok('both columns are written together', /if \(col2\) t\.prev2 = String\(fresh\.cell\[col2\]/.test(tag) && /if \(col2\) data\.push\(\{ range: PERSONAL_TAB \+ '!' \+ col2 \+ t\.row/.test(tag));
ok('both columns are shown while ticking', /if \(_rrTag\.pair\) want\.push\(_rrTag\.pair\)/.test(tag));
ok('undo puts BOTH back', /if \(col2\) data\.push\([\s\S]{0,120}r\.prev2/.test(tag));
ok('the detail list is scoped to the place typed above', /rrLocationDetails\(v1 \? v1\.value : ''\)/.test(tag));

// ── preferences ────────────────────────────────────────────────
ok('a saved location can claim items', /data-loc-fill/.test(prefs));
ok('...and so can a tote inside it', /data-locdet-fill/.test(prefs));
ok('...handing both values straight over', /rrTagOpen\('location', l\.name, det\)/.test(prefs));

// ── the module is removable, like photo-inbox ──────────────────
ok('registered in index.html', /bulk-tag\.js\?v=/.test(html));
ok('...and precached', /'\.\/bulk-tag\.js'/.test(sw));
ok('...and says how to remove it', /Self-contained; delete this line/.test(html));

// ── what it must never touch ───────────────────────────────────
ok('only your own words can be bulk-set',
   !/key: 'itemNum'/.test(tag) && !/key: 'condition'/.test(tag) && !/key: 'variation'/.test(tag),
   'those are facts about one item, not labels to paint across forty');
ok('writes go in batches, not one request per row', /i \+= 500/.test(tag));

// ── v0.9.1556: name your own column (Brad) ─────────────────────────────
// "need to be able to name a column not just give them to me. however your
// suggested ones are okay to keep."
ok('a new column can be named here', /New column/.test(tag) && /id="rr-tag-newname"/.test(tag));
ok('...and the suggested ones stayed', /key: 'subCollection'/.test(tag) && /key: 'subType'/.test(tag));
ok('it claims a spare column slot', /function rrTagFreeCustomSlot/.test(tag));
// v0.9.1862: the rule is its own function (rrTagCustomIsFree) so My
// Collection's + Add menu can ask it too — one copy of "free".
ok('...only one that is unnamed AND unused',
   /function rrTagCustomIsFree[\s\S]{0,400}if \(named\.trim\(\)\) return false;[\s\S]{0,320}String\(pd\[key\] \|\| ''\)\.trim\(\)/.test(tag)
   // 2026-11-28 (customcols): the free-slot search walks the slots the ONE count
   // makes (rrCustomSlotKeys, config.js) — was a loop "i <= 5" over 'custom' + i.
   && /if \(rrTagCustomIsFree\(_slots\[i\]\)\) return _slots\[i\];/.test(tag),
   'a column someone filled last year must never be quietly repurposed');
// v0.9.1867: ONE writer for "name it and switch it on" lives in config.js
// (rrFieldClaimCustom — through the account door, so it follows you to the
// other devices); this module only calls it.
ok('naming it switches it on everywhere — through the ONE claim writer', /return rrFieldClaimCustom\(key, label\)/.test(tag)
   && /window\.rrFieldClaimCustom = function[\s\S]{0,1400}rrPrefWrite\(f\.pref, 'true'\)/.test(P('config.js')));
ok('a blank name is refused', /Give the column a name first/.test(tag));
// 2026-11-28 (customcols): the words say the real number — read from
// RR_CUSTOM_SLOT_COUNT (config.js), ten now; was the literal "All five".
ok('running out of slots is said plainly, with the way out',
   /All ' \+ RR_CUSTOM_SLOT_COUNT \+ ' spare columns are in use[\s\S]{0,80}Preferences/.test(tag));

// ── v0.9.1556b: every existing value reachable (Brad) ──────────────────
// "i need to be able to see the +25 sub collections cause i may want to add
// to these. have these in a drop down menu."
ok('every value in use is listed, not just the top few', /id="rr-tag-pick"/.test(tag));
ok('...with its count beside it', /seen\[n\] \+ '\)<\/option>'/.test(tag));
ok('...and the dropdown says how many there are', /'All ' \+ names\.length \+ ' already in use/.test(tag));
ok('the quick pills stayed', /names\.slice\(0, 5\)/.test(tag));
ok('pills and dropdown share one path', /function rrTagUseValue/.test(tag));
ok('the "+N more" dead end is gone', !/more<\/span>/.test(tag),
   'a value you cannot reach is a value you retype and misspell');

console.log('');
console.log(fail === 0 ? 'ALL BULK-TAG TESTS GREEN (' + pass + ')' : fail + ' FAILING of ' + (pass + fail));
process.exit(fail === 0 ? 0 : 1);
