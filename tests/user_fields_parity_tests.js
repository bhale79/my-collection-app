// ═══════════════════════════════════════════════════════════════
// user_fields_parity_tests.js — Session 86 late. Three of Brad's live
// reports, one release (v0.9.1585):
//  A "you have to hit edit on the my collection page before you can
//     see them. these should automatically show"
//  B custom columns from an import were invisible on every OTHER
//     device — their names/enables lived in one browser's storage
//  C "you say yes [instruction sheet] and it doesn't show yes when
//     saved… instruction sheets is not on the final review page"
//
// Run:  node tests/user_fields_parity_tests.js
// Proven to FAIL on v0.9.1584 before the build.
// ═══════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path');
function src(f) { return fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8'); }
const browse = src('browse.js'), look = src('look-sync.js'), wiz = src('wizard.js'),
      wsave = src('wizard-save.js'), impui = src('import-ui.js'), prefs = src('prefs.js');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('PASS  ' + name + (detail !== undefined ? '  -> ' + detail : '')); }
  else { fail++; console.log('FAIL  ' + name + (detail !== undefined ? '  -> ' + detail : '')); }
}

// ── A: new columns show WITHOUT opening the picker ───────────────
ok('A: an enabled user field auto-joins the visible columns (roster pattern)',
   /_collAutoNewCols/.test(browse) && /lv_coll_columns_seen_v1/.test(browse)
   && /rrEnabledUserFields === 'function' \? rrEnabledUserFields\(\) : \[\]/.test(browse.slice(browse.indexOf('_collAutoNewCols'))));
ok('A: …the offer is made ONCE — hiding it afterwards is remembered',
   /seen\.indexOf\(col\.col\) >= 0\) return/.test(browse));
// v0.9.1864: both paths (default layout AND a saved layout) run through the
// ONE column editor's visibleHook, registered once.
ok('A: …both paths route through it (default layout AND a saved layout)',
   /visibleHook: _collAutoNewCols,/.test(browse)
   && /if \(typeof t\.visibleHook === 'function'\) \{ var h = t\.visibleHook\(out, hasSaved\);/.test(src('table-columns.js')));

// ── B: the setup travels between devices ─────────────────────────
// v0.9.1867: the setup travels by the ACCOUNT prefs file (newest per setting),
// not by look-sync's all-or-nothing file — which, it turned out, had never
// synced at all. look-sync.js names the keys that left it; look_sync_tests
// proves every writer stamps them.
ok('B: the custom labels, enables, layouts and roster LEFT the look file for the account (named in look-sync.js, not in LOOK_KEYS)',
   /lv_label_custom1/.test(look) && /lv_custom5_enabled/.test(look)
   && /lv_coll_columns_v1/.test(look) && /lv_coll_columns_seen_v1/.test(look)
   && /lv_shipper_enabled/.test(look) && /lv_subcoll_enabled/.test(look)
   && !/'lv_label_custom1'/.test(look.slice(look.indexOf('var LOOK_KEYS'), look.indexOf('var MOVED_TO_PREFS'))));
// v0.9.1865: a field whose switch is a Preferences row of its own (prefToggle)
// follows the ACCOUNT through _prefSet — one route per key, so it is NOT in
// the look file as well. Location Detail joined Sub Type there.
ok('B: …but not a prefToggle field\'s switch — those follow the account, not the look (Location Detail, Sub Type)',
   !/lv_locdetail_enabled/.test(look.replace(/^\s*\/\/.*$/gm, '')) && !/lv_subtype_enabled/.test(look.replace(/^\s*\/\/.*$/gm, ''))
   && /key: 'locationDetail'[\s\S]{0,200}prefToggle: 'locdetail'/.test(src('config.js')));
ok('B: every importer write of a label goes through the ONE claim writer (config.js, account door)',
   (impui.match(/rrFieldClaimCustom\(/g) || []).length === 4 && !/rrLookTouch/.test(impui.replace(/^\s*\/\/.*$/gm, '')));
ok('B: the prefs label editor goes through it too',
   /rrFieldClaimCustom\(key, v\)/.test(prefs) && !/rrLookTouch/.test(prefs.replace(/^\s*\/\/.*$/gm, '')));
ok('B: saving a column layout writes through the account door',
   /_rrTableWrite\(t\.storageKey, JSON\.stringify\(clean\)\)/.test(src('table-columns.js'))
   && /function _rrTableWrite\(k, v\) \{\s*\n\s*if \(typeof rrPrefWrite === 'function'\) rrPrefWrite\(k, v\)/.test(src('table-columns.js')));

// ── C: instruction sheets tell the truth ─────────────────────────
// 2026-12-01 (isyesno, review): the v0.9.1585 lookup went by item NUMBER (any owned {num}-IS row),
// so a second copy borrowed the first copy's sheet — and since the answer is now SAVED on the
// item's row, a borrowed Yes would stick. A copy being finished answers with ITS OWN answer
// (rrCopyHasIS); a brand-new add starts from the preference. tests/is_yes_no_tests.js Y4/F1.
ok('C: a copy being finished answers hasIS with ITS OWN answer (rrCopyHasIS) before any preference default — never by number',
   /wizard\.data\._existingInventoryId\) \{[\s\S]{0,300}rrCopyHasIS\(_exPd\)\) \{\s*\n\s*wizard\.data\.hasIS = 'Yes'/.test(wiz)
   && !/_wantIS = String\(wizard\.data\.itemNum/.test(wiz));
ok('C: …the copy\'s own answer runs BEFORE the lv_def_hasIS fallback',
   wiz.indexOf('rrCopyHasIS(_exPd)') > 0 && wiz.indexOf('rrCopyHasIS(_exPd)') < wiz.indexOf('wizard.data.hasIS = _defHasIS'));
ok('C: the -IS save is IDEMPOTENT — an item that owns its -IS row never mints a twin',
   /_isAlready = Object\.values\(state\.personalData[\s\S]{0,700}d\.hasIS === 'Yes' && tab === 'collection' && !_isAlready && !d\._hasISExisting/.test(wsave));
ok('C: the final check always answers the IS question for a plain collection item',
   /final review page[\s\S]{0,1400}wizard\.data\.hasIS = 'No';\s*\n\s*wizard\.data\._hasISDefaulted = true/.test(wiz));
ok('C: the internal derived flag never becomes a review row',
   /'_hasISExisting','_hasISDefaulted'\]\)/.test(wiz));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
// v0.9.1864: the exit used to sit HERE, so every check added below it (v1588)
// could fail without failing the suite — one did, for months. It is at the end now.

// ── v0.9.1587: Safari keyboard flow through the wizard ──────────
// Scott (Safari/iPad): "you type and hit tab to next. but you get stuck
// [at Bought From] and have to physically mouse click past it." Safari
// keeps selects/buttons/date inputs OUT of the Tab ring without an
// explicit tabindex.
ok('every wizard control is opted into the Tab ring after each render',
   /function _wizTabOrder/.test(wiz)
   && /#wizard-modal select, #wizard-modal button, #wizard-modal input, #wizard-modal textarea/.test(wiz)
   && /setAttribute\('tabindex', '0'\)/.test(wiz));
ok('…on EVERY branch of the renderer (hooked at the top, deferred), not one exit path',
   /function renderWizardStep\(\) \{\s*\n\s*\/\/ v0\.9\.1587[\s\S]{0,120}setTimeout\(_wizTabOrder, 0\)/.test(wiz));
ok('…without stomping controls that manage their own tabindex',
   /hasAttribute\('tabindex'\)/.test(wiz));


// ── v0.9.1588: custom fields on the CATALOG add path too ─────────
// Brad: "since he has custom columns, when he adds a new item, do we
// give him an opportunity to fill those out?" The v1514 block lived
// only in the MANUAL flow; the catalog Purchase & Value step (the path
// Scott actually uses) never offered the fields.
ok('ONE shared renderer serves the user fields (no second copy to drift)',
   /function _wizUserFieldsHtml\(d\)/.test(wiz)
   && (wiz.match(/_wizUserFieldsHtml\(/g) || []).length >= 3);
// v0.9.1864: compare against THAT step's own Notes label (the box-purchase
// view's "Notes (optional)" sits earlier in the file and is not this step).
ok('…the catalog Purchase & Value step renders them (before Notes)',
   /_pvHtml \+= _wizUserFieldsHtml\(_pvD\);/.test(wiz)
   // v0.9.1971: the Notes block carries class wiz-pv-notes (two columns on a computer)
   && wiz.indexOf("_pvHtml += '<div class=\"wiz-pv-notes") > 0
   && wiz.indexOf('_pvHtml += _wizUserFieldsHtml(_pvD);') < wiz.indexOf("_pvHtml += '<div class=\"wiz-pv-notes"));
ok('…the manual flow now calls the same shared renderer',
   /v1588 SHARED renderer/.test(wiz) && /_wizUserFieldsHtml\(d\) \+/.test(wiz));
ok('…location-scoped suggestions still ride along',
   /function _wizUserFieldsHtml[\s\S]{0,600}scopedTo === 'location'/.test(wiz));

if (fail) { console.log('USER-FIELDS PARITY TESTS FAILING (' + fail + ' of ' + (pass + fail) + ')'); process.exit(1); }
console.log('ALL USER-FIELDS PARITY TESTS GREEN (' + pass + ')');
