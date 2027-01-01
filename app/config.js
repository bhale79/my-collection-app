// ═══════════════════════════════════════════════════════════════
// config.js — Shared constants (loaded before all other scripts)
// If more than one file needs a constant, it goes HERE.
// ═══════════════════════════════════════════════════════════════

// APP_VERSION lives in app/version.js since appfiles (2026-12-12), loaded
// just before this file. It sat on this line until then, so this 580 KB file
// changed in every release and every phone downloaded all of it again.

// v0.9.1148 (Session 185): Appearance editor visibility. TRUE = the
// "Appearance" row shows in Preferences (Brad's skin-building tool).
// v0.9.1331 (Brad, at beta): FLIPPED TO FALSE. He asked to be told when the
// beta came up rather than have a date put on it — told, and approved.
//
// What this does and does not do, because the difference matters: it hides the
// "Appearance" row in Preferences and makes the editor return early. It does
// NOT strip a look already applied — applyBranding() runs outside the gate on
// every boot on purpose, so Brad's own skin survives (see appearance.js). Logo
// cards are deliberately outside the gate too; they are a user feature, not an
// editor feature.
//
// v0.9.2008: leave this FALSE. Who gets the editor is decided by the Vault
// `features` tab now (row "appearance"), not here — see rrAppearanceOn below.
// True would force it on for everyone and override the sheet.
const APPEARANCE_ENABLED = false;
// ── v0.9.2008 (Brad, 2026-10-20: "do the appearance in the features tab") ──
// The Appearance editor AND logo cards are a FEATURE RING like Maintenance:
// the Vault sheet's `features` tab, row  appearance | B  (B = every beta
// tester, exactly who had it before). Moving it to everyone, or off, is one
// cell in that tab — no release. Owners always see it (rrFeatureOn). This
// replaced the v0.9.1441 built-in beta-only check (APPEARANCE_BETA_ONLY +
// this browser's beta code), so the question has ONE answer in ONE place.
const RR_APPEARANCE_FEATURE = 'appearance';
// v0.9.1344: ONE reader, same shape as rrDiagnostics() below. Two places
// ask this question — the Appearance page itself, and the dashboard's card
// library, which must not offer logo cards a user cannot fill in while the
// editor is hidden. Never test Appearance any other way.
function rrAppearanceOn() {
  // v0.9.1957 (Brad: "recording mode should only show what a new user would
  // be seeing"): a new member has no Appearance — so recording mode has none.
  if (typeof rrRecordingMode === 'function' && rrRecordingMode()) return false;
  if (typeof APPEARANCE_ENABLED !== 'undefined' && APPEARANCE_ENABLED) return true;
  // Read at CALL time — rrFeatureOn is defined further down this file.
  // Fails closed: no answer, no editor.
  try { return typeof rrFeatureOn === 'function' && rrFeatureOn(RR_APPEARANCE_FEATURE); } catch (e) { return false; }
}
if (typeof window !== 'undefined') {
  window.APPEARANCE_ENABLED = APPEARANCE_ENABLED;
  window.RR_APPEARANCE_FEATURE = RR_APPEARANCE_FEATURE;
  window.rrAppearanceOn = rrAppearanceOn;
}
// ── FEATURE RINGS (v0.9.1891, launch build) ────────────────────────────────
// Brad, 2026-10-06: beta levels are TEST RINGS, not perks — a new feature goes
// to Beta A first, then Beta B, then everyone. WHO gets WHAT lives in ONE
// place: the `features` tab of the Vault sheet (feature | ring | note, ring =
// A, B, everyone or off), read by the backend (relay v4.1), which hands each
// signed-in person the list switched on for them in the sub_check answer.
// Moving a feature to the next ring = edit one cell in that tab. No release.
//
// rrFeatureOn('name') is the ONE reader. Never test a feature any other way.
//   • recording mode hides it (same veto as every owner-only tool);
//   • the two owner addresses always see everything;
//   • otherwise the backend's list — or, before that answer arrives (or when
//     the backend cannot be reached), THIS account's last answer on this
//     device, so a Beta A tester's button does not blink in and out on every
//     load. The remembered list is a cache only; the backend's answer always
//     replaces it. It is tied to the email, so a different person signing in
//     on this browser never inherits it.
const RR_FEATURES_CACHE_KEY = 'rr_features_v1';
// v0.9.1927 (Brad, 2026-10-11: "move the autoread button to beta testers only
// … i just don't think its worth it with the release coming out"): the PAID
// photo reader (Auto Read — the daily photo ID reads) is a beta feature. Ring it
// in the Vault `features` tab (auto_read | B = every beta tester). Read ONLY
// through rrAutoReadOn() (ai-id.js). The barcode scanner and the free readers
// are not affected.
const RR_AUTO_READ_FEATURE = 'auto_read';
// v0.9.1949 (Brad, 2026-10-14: "the auto reader is supposed to be gone"): it
// still showed on his two owner accounts — owners see every beta feature, and
// support@ is the demo account people watch. OFF for everyone now, owners and
// beta testers alike. Kept in the code: set this to true and the ring above
// decides again (rrAutoReadOn, ai-id.js — the ONE reader). A `var` on purpose:
// the suites that test Auto Read itself switch it on in their page.
var RR_AUTO_READ_ON = false;
function rrFeatureList() {
  try {
    var s = (typeof window !== 'undefined') && window._subState;
    if (s && Array.isArray(s.features)) return s.features;
    var em = String((window.state && window.state.user && window.state.user.email) || '').toLowerCase();
    var c = JSON.parse(localStorage.getItem(RR_FEATURES_CACHE_KEY) || 'null');
    if (c && em && c.email === em && Array.isArray(c.features)) return c.features;
  } catch (e) {}
  return [];
}
function rrFeatureOn(name) {
  try {
    if (typeof rrRecordingMode === 'function' && rrRecordingMode()) return false;
    if (rrIsRealOwner()) return true;
    return rrFeatureList().indexOf(String(name)) >= 0;
  } catch (e) { return false; }
}
// Called by subCheck (vault.js) with each fresh backend answer.
function rrFeaturesRemember(r) {
  try {
    if (!r || !Array.isArray(r.features)) return;
    var em = String((window.state && window.state.user && window.state.user.email) || '').toLowerCase();
    if (!em) return;
    localStorage.setItem(RR_FEATURES_CACHE_KEY, JSON.stringify({ email: em, features: r.features,
      plan: rrPlanKnown(r.plan), at: Date.now() }));   // v0.9.2040: the plan too (Pro Lite: 'lite' kept as well)
  } catch (e) {}
}
// ── WHICH PLAN — Regular or Pro (v0.9.2040, TRR Pro release 2) ─────────────
// Brad, 2026-10-28: Pro is the SAME app with business features switched on
// ("lets do those four changes"). The backend (relay v4.9) answers plan
// 'pro' or 'regular' beside the subscription, and it ALREADY leaves the Pro
// features out of a regular person's list — so a Pro feature is checked
// exactly like every other one: rrFeatureOn('name'). NEVER test "is this Pro?"
// to switch a feature on (tests/pro_switch_2040_tests.js fails if anything
// does). rrPlan() exists for ONE job: saying "Pro" on My Subscription.
// Same sources as the feature list: the backend's answer, else this account's
// remembered answer on this device (a backend outage never turns a business
// back into a regular account), else regular. Recording mode = a new regular
// member, so a help video never shows Pro.
// Pro Lite (2026-11-27, PLAN_2026-11-27_PRO_LITE.md): the backend may also
// answer plan 'lite' (multiple collections only). Like 'pro' it only names
// the plan on My Subscription ("Pro Lite"); what shows is still the feature
// list. An unknown plan word is 'regular'.
const RR_PLAN_PRO = 'pro';
const RR_PLAN_LITE = 'lite';
const RR_PLAN_WORDS = { pro: 'Pro', lite: 'Pro Lite' };
function rrPlanKnown(p) { return (p === RR_PLAN_PRO || p === RR_PLAN_LITE) ? p : 'regular'; }
function rrPlan() {
  try {
    if (typeof rrRecordingMode === 'function' && rrRecordingMode()) return 'regular';
    var s = (typeof window !== 'undefined') && window._subState;
    if (s && s.sub) return rrPlanKnown(s.plan);
    var em = String((window.state && window.state.user && window.state.user.email) || '').toLowerCase();
    var c = JSON.parse(localStorage.getItem(RR_FEATURES_CACHE_KEY) || 'null');
    if (c && em && c.email === em) return rrPlanKnown(c.plan);
  } catch (e) {}
  return 'regular';
}
if (typeof window !== 'undefined') {
  window.rrFeatureOn = rrFeatureOn;
  window.rrFeatureList = rrFeatureList;
  window.rrFeaturesRemember = rrFeaturesRemember;
  window.RR_PLAN_PRO = RR_PLAN_PRO;
  window.RR_PLAN_LITE = RR_PLAN_LITE;
  window.RR_PLAN_WORDS = RR_PLAN_WORDS;
  window.rrPlan = rrPlan;
  window.rrPlanKnown = rrPlanKnown;
}

// ── 2026-11-22 (howmany) — "HOW MANY?" WHEN ADDING TRACK AND SWITCHES ──
// Problem report (Rex): "Can I add several 022 switches at once?"
// [stated] Brad 2026-11-22 17:05 CT "one item per line, if a person says they
// have 6 022 switches, there is 6 individual rows that are identical other
// than the inventory id. price is listed as each. how many is just on track
// and switches".
// THE one place that says which kind of item is asked "How many?" (a type
// bucket of type-groups.js), how many one add may make (the spreadsheet
// import's own cap, import-core.js), and the words. The rules themselves live
// in wizard-save.js (rrHowManyOffered / rrHowManyCount / rrHowManyCopies).
const RR_HOW_MANY = {
  bucket: 'Track',
  max: 25,
  label: 'How many?',
  hint: 'Each one is saved as its own entry.',
  each: 'each',
  over: 'One add can make up to {max}. For more, add the rest in a second add.',
  confirm: '{n} × {num} — {n} separate entries',
  confirmNote: 'Each gets its own Inventory ID. The price and worth are for each one. Photos stay with the first.',
  saved: '✓ {n} × {num} added to My Collection!',
  // 2026-11-26 (menardscars, [stated] Brad 2026-11-25 22:01 CT "Menards has the
  // same item number but the number on the car is different" → 2026-11-26 07:39 CT
  // "Go" to PLAN_2026-11-26_MENARDS_CAR_NUMBERS): the second kind of item asked
  // "How many?" — a car or engine (a bucket that runs on the track, not a Set)
  // from a maker on this list. Each one gets its own "Number on the car" line;
  // the number is saved in that row's own Road Number column. Track and switches
  // never get the car lines. Add a maker here and nowhere else.
  carMakers: ['Menards'],
  carLabel: 'Number on the car',
  carLineLabel: 'Car {i}',
  carHint: 'The number painted on each car. Leave a line blank if you don’t know it.',
  carPlaceholder: 'e.g. 6302',
  confirmCars: 'Cars: {list}',
  cardWord: 'car',
};
if (typeof window !== 'undefined') window.RR_HOW_MANY = RR_HOW_MANY;

// ── THE INVITE SCREEN — ONE switch (v0.9.1892, launch build) ─────────────
// true  = new visitors type the beta code before they can sign in (before launch)
// false = no invite screen: a new visitor goes straight to "Continue with
//         Google", and the backend's answer decides the rest (welcome screen
//         → 3-week trial checkout, or the lock screen for a lapsed account).
// LAUNCHED 2026-10-19 (v0.9.1999, Brad): switched to false right after the sales
// page went to the home page (site commit 9f38bb36). Read it through
// rrInviteGateOn(), never directly.
const RR_INVITE_GATE_ON = false;
// ── THE VARIATION-LINK REPAIR — ONE switch (2026-10-31, Lars report #26) ──
// Items saved with a variation but linked to a different variation's catalog
// row (the plain 2613 for a "2613 B") are re-linked to their own row when a
// collection loads — Master Row ID + Master Key only (rrVarLinkRepair,
// app-data.js). false = DRY RUN: nothing is written; the list of what WOULD
// change goes into the sync diary (Report a problem carries it). Brad checks
// his own collection's dry run first, then this becomes true. A `var` on
// purpose: the suite that tests the repair switches it on in its page.
var RR_VARLINK_REPAIR_ON = false;
if (typeof window !== 'undefined') window.RR_VARLINK_REPAIR_ON = RR_VARLINK_REPAIR_ON;
// ── THE COTT RENUMBER CATCH-UP — ONE table (2026-11-07) ─────────────────────
// [stated] Brad 2026-11-07: "we line up with the cott website when it comes to
// variations" → "Yes" to the plan. On Lionel PW - Items the Nabisco promo
// sheet (a paper premium, its own item) held Variation 1 of five engine
// numbers, pushing the real engines to 2, 3 … The master numbers the engines
// 1, 2 … in COTT's order and puts the Nabisco sheet LAST, the way 1615, 2065,
// 2360, 520 and 736 already were. rrVarRenumberCatchUp (app-data.js) brings a
// collection saved under the old numbers along — only rows that say for certain
// which catalog row they are: My Collection copies by Row ID, For Sale / Upgrade
// rows tied to them by Inventory ID, and Postwar copies with no Row ID added
// BEFORE `from` (the day of the master edit). Want / Sold rows are listed, not
// moved. Nothing happens until the loaded catalog shows every new number.
// Row ID: [item number, old variation, new variation]. Master Version 2.87.
// 2026-11-08: the five Nabisco rows below (the old Variation 1s) are no longer
// this pass's to move — RR_NAB_TO_PAPER takes every copy of a Nabisco sheet to
// its Lionel PW - Paper row. The rows stay listed here as the record of 2.87
// and so the link guard (rrLinkForVariation) keeps protecting them.
const RR_VAR_RENUMBER = {
  id: 'cott-2026-11-07',
  from: '2026-11-08',   // the master edit's day: a copy with no Row ID added before it is in the OLD numbering
  era: 'pw',
  tab: 'Lionel PW - Items',
  rows: {
    'YSGYWFPFA4': ['2338', '2', '1'], '7S6DAP48PX': ['2338', '3', '2'], 'U8RXHD39VP': ['2338', '4', '3'],
    'MEHR9X925P': ['2338', '5', '4'], '984VYR3KRQ': ['2338', '1', '5'],
    'JCKYF7Q7HG': ['2331', '2', '1'], '9G9JMW43RG': ['2331', '3', '2'], 'PCYWQ6FMHU': ['2331', '4', '3'],
    'HB2BKKZH7H': ['2331', '1', '4'],
    'UG2Z78UH4M': ['601', '2', '1'], 'BZ8ARY5HF5': ['601', '3', '2'], 'DK4P3M8PXF': ['601', '1', '3'],
    'WJAMFGZ6Y5': ['621', '2', '1'], '2QD6KQHQ4V': ['621', '3', '2'], 'FVCT3MAQM8': ['621', '1', '3'],
    'MRKQQXXRBB': ['627', '2', '1'], '54DG2T2DR5': ['627', '1', '2']
  }
};
if (typeof window !== 'undefined') window.RR_VAR_RENUMBER = RR_VAR_RENUMBER;
// ── THE NABISCO SHEETS GO TO THE PAPER TAB — ONE table (2026-11-08) ─────────
// [stated] Brad 2026-11-08: "yes" to looking into the ten Train-O-Rama rows on
// Lionel PW - Items → "yes" to the plan (PLAN_2026-11-08_NABISCO_PAPER_ONLY.md)
// → "yes" to building it. All 12 Nabisco Shredded Wheat Train-O-Rama sheets
// (1956) are on Lionel PW - Paper under COTT's codes (TO520 … TO2360); ten of
// them were ALSO on Lionel PW - Items as the last "variation" of the engine's
// number (Item Type Promotional) — the copy that made "2338" offer a paper
// sheet among the GP-7s. Those ten Items rows are removed from the master; a
// collection that saved one is brought to its Paper row by
// rrNabPaperCatchUp (app-data.js) — and only once the loaded catalog no longer
// has the Items rows and does have the Paper rows.
// Items Row ID: [item number, its variation, its variation BEFORE the 2.87
// renumber (RR_VAR_RENUMBER.from), the Paper tab's item number, its Row ID].
const RR_NAB_TO_PAPER = {
  id: 'nabpaper-2026-11-08',
  era: 'pw',
  rows: {
    'PZH69CU3WJ': ['520',  '3',  '3',  'TO520',  'PVNX8WEWNZ'],
    'DK4P3M8PXF': ['601',  '3',  '1',  'TO601',  'X98THFFMA9'],
    'FVCT3MAQM8': ['621',  '3',  '1',  'TO621',  'BEM5TFWBSF'],
    '54DG2T2DR5': ['627',  '2',  '1',  'TO627',  '7DHFWP7UNK'],
    'CW5P7K384C': ['736',  '10', '10', 'TO736',  'MU3QRH4RXB'],
    'UCVKF2TGHK': ['1615', '4',  '4',  'TO1615', '9C2B4KBUW2'],
    '5AWU58GGH8': ['2065', '4',  '4',  'TO2065', '6FM7DBCGWV'],
    'HB2BKKZH7H': ['2331', '4',  '1',  'TO2331', 'B8HD8RXQYJ'],
    '984VYR3KRQ': ['2338', '5',  '1',  'TO2338', 'FU5GD3AXK9'],
    'KQ3GZ5ECQM': ['2360', '6',  '6',  'TO2360', 'FMRGGK592A']
  }
};
if (typeof window !== 'undefined') window.RR_NAB_TO_PAPER = RR_NAB_TO_PAPER;
function rrInviteGateOn() {
  try { return typeof RR_INVITE_GATE_ON === 'undefined' ? false : !!RR_INVITE_GATE_ON; } catch (e) { return false; }
}
if (typeof window !== 'undefined') {
  window.RR_INVITE_GATE_ON = RR_INVITE_GATE_ON;
  window.rrInviteGateOn = rrInviteGateOn;
}

// v0.9.1990 — how faint a Preferences row looks while the setting it needs is
// off (Track Storage Location → Location Detail). ONE value, used by the page
// as drawn AND when the switch is thrown. 0.5 made the row's own note too
// faint to read (2.2:1); 0.72 still says "not on yet" and reads.
const RR_PREF_DIM_OPACITY = '0.72';
if (typeof window !== 'undefined') window.RR_PREF_DIM_OPACITY = RR_PREF_DIM_OPACITY;

// 2026-12-10 (worthoptional) — [stated] Brad: "having a preference to turn off
// what do you think it's worth as mandatory for people who don't want to enter
// it" · "I don't want it to be published just have it as a preference." ·
// "The blank items show as … still in the collection, but this doesn't count
// toward the worth … We can't just not count them."
// ONE place for this switch: where it is stored, its default (ON — the app asks,
// exactly as it always has), and every word it puts on screen. It follows the
// account (prefs.js writes it through _prefSet). rrWorthRequired() is the ONE
// question every "please enter a worth" check in the add steps asks; the
// Collection Value card's note counts what was left blank (dashboard.js
// rrNoWorthItems). tests/worth_optional_tests.js fails on a worth check that
// does not ask, and proves it can fail on a planted one.
const RR_WORTH_ASK = {
  pref: 'lv_worth_required',
  def: 'true',
  label: 'Ask what each item is worth',
  help: 'On: you’re asked for an estimated worth as you add each item. Off: the worth box is still there, but you can leave it blank. Items left blank stay in your collection and your counts — they just aren’t added into Collection Value.',
  noteOne: '1 item has no value entered',
  noteMany: '{n} items have no value entered',
  listTitle: 'Items with no value entered',
  listIntro: 'These are in your collection and your counts, but not in the Collection Value total. Tap one to open it and add a worth.',
};
// ══ PREFERENCES → COLLECTION: "What I track" + "Starting values" (2026-12-10 prefstidy) ══
// [stated] Brad 2026-12-10 17:47 CT: "we have way to many options it can be
// overwelming how can we combine some of these like track storage locations.
// track sub types, extra columns" → 17:52 CT "yes" (PLAN_2026-12-10_PREFS_COLLECTION_TIDY.md).
// Twelve rows became three: "What I track about each item" opens ONE screen
// (prefs.js _openUserFieldsModal) holding the storage place / spot / sub type /
// worth switches — the SAME settings and the same switch ids (ptog-location,
// ptog-locdetail, ptog-subtype, ptog-worthask) — then Shipper, Sub-collection
// and his own columns; "Starting values for new items" opens the six default
// boxes (prefs.js _openDefaultsModal). Nothing saved changes. ONE copy of the words.
const RR_PREFS_TRACK = {
  title: 'What I track about each item',
  help: 'Storage place, sub type, what it\u2019s worth, shipper and your own columns \u2014 pick what you want to be asked for as you add items.',
  open: 'Choose',
  where: 'Preferences \u2192 What I track about each item',   // how other screens send him here
  onPrefix: 'On: ',
  none: 'Nothing extra is on yet.',
  sumPlace: 'storage place',
  sumSpot: 'spot',
  sumSubtype: 'sub type',
  sumWorth: 'what it\u2019s worth',
  screenHelp: 'Turn on what you want to be asked for as you add items. It also shows on the item page, in the edit screen and as a column. Turning one off hides it \u2014 nothing you entered is deleted.',
  hKept: 'Where it\u2019s kept',
  hSort: 'Sorting',
  hValue: 'Value',
  hMore: 'More columns',
  moreHelp: 'The master carton, a sub-collection and columns you name yourself. A spreadsheet import can fill these in too.',
  placeLabel: 'Storage place',
  placeHelp: 'Where each item lives \u2014 Storage Unit 1, Tote A, the basement shelf. You\u2019ll be asked for it as you add items.',
  spotLabel: 'The spot inside the place',
  spotHelp: 'Tote 12, Rack 1 Shelf 3 \u2014 asked right after the place. Needs Storage place on.',
  placesBtn: 'Set up places and spots',
  subLabel: 'Sub type',
  subHelp: 'Your own finer sort under the Type \u2014 Operating car, Repaint, Factory error. You\u2019ll be asked for one as you add items.',
  subBtn: 'Set up sub types',
  done: 'Done',
  defTitle: 'Starting values for new items',
  defHelp: 'What each new item starts with \u2014 set these to what you collect most so there\u2019s less to change. You can still change any item as you add it.',
  defOpen: 'Edit',
};
if (typeof window !== 'undefined') window.RR_PREFS_TRACK = RR_PREFS_TRACK;
function rrWorthRequired() {
  try {
    var v = (typeof _prefGet === 'function') ? _prefGet(RR_WORTH_ASK.pref, RR_WORTH_ASK.def) : localStorage.getItem(RR_WORTH_ASK.pref);
    return String(v == null ? RR_WORTH_ASK.def : v) !== 'false';
  } catch (e) { return true; }
}
// A worth counts as ENTERED when it holds a number (0 included — "worth
// nothing" is an answer). Blank, or words that are not a number, is not.
// Read exactly as Collection Value's total reads it (plain parseFloat), so a
// worth the total cannot add (say "$1,200" typed into the sheet by hand) is
// listed as having no value instead of vanishing from both.
function rrWorthEntered(v) {
  var s = String(v == null ? '' : v).trim();
  return s !== '' && isFinite(parseFloat(s));
}
if (typeof window !== 'undefined') {
  window.RR_WORTH_ASK = RR_WORTH_ASK;
  window.rrWorthRequired = rrWorthRequired;
  window.rrWorthEntered = rrWorthEntered;
}

// 2026-12-10 (kwnumbers) — PLAN_2026-12-08_KW_NUMBERS.md Part A. [stated] Brad
// (voice, 2026-12-08): "If someone has that book, they would know what
// variations they have, but if they don't, then those mean nothing to most
// people." · "we need to be able to turn that column on or off for those people
// that have that book." — Part A "Yes"; build "yes" 2026-12-10 17:38 CT.
// The KW numbers are Gerry Worner's variation numbers from the book Everyone
// Loves Box Cars (master column "KW #" on Lionel PW - Items, Master Version 3.47).
// ONE place for the switch (OFF by default — nobody sees a KW number until they
// turn it on) and for every rule about showing one:
//   rrKwShown()          is the switch on?
//   rrKwTag(row)         'KW4' for a catalog row (or a copy's row VIEW), '' when off or none
//   rrKwForCopy(rec)     the same for an owned copy / want / upgrade record ({itemNum, variation, …})
//   rrKwSuffix(tag)      ' · KW4' to put after "Var. 1"; '' for no tag
//   rrKwChipHtml(tag)    the small KW4 chip drawn beside a variation number
//   rrKwSearchWords(row) the words a search may match ('kw4'), '' when off
//   rrKwFromQuery(q)     the KW word typed in a search ('KW4'), '' when none
//   rrVarWithKw(rec)     a record's variation as reports print it ('1 · KW4')
// The Variation # is never changed by any of this: the KW number is a label
// shown beside it. tests/kw_numbers_tests.js fails on any other code that reads
// a row's kwNum, and proves it can fail on a planted one.
const RR_KW_SHOW = {
  pref: 'lv_show_kw',
  def: 'false',
  label: 'Show KW numbers',
  help: 'KW variation numbers from the book Everyone Loves Box Cars, shown beside the variation on the 6464 boxcars (for example “Var. 1 · KW4”). You can also search by them. Turn on if you use the book.',
  chipTitle: 'KW variation number from Everyone Loves Box Cars',
  exportHeader: 'Catalog KW #',
  reportLabel: 'KW #',
  // 2026-12-10 [stated] Brad 19:27 CT "can you make the kw beta only": a beta
  // feature — the Vault `features` row kw_numbers (ring B = every beta tester;
  // the owners always). Read ONLY through rrFeatureOn. Without it the switch row
  // is not drawn and the switch reads OFF, whatever was saved.
  feature: 'kw_numbers',
  // 2026-12-18 (kwbook, PLAN_2026-12-18_KW_APP_BUILD.md Part 2; [stated] Brad
  // 2026-12-18 "Vault", "Yes"): the switch reads ON only for an account that
  // answered the book question. The pass itself lives in the Vault (relay v5.14,
  // kw_status / kw_ask / kw_answer); this device keeps only a note of it, per
  // account (passKey). askNoKey: the member said No to "Do you use the KW
  // numbering system?" — never asked again (follows the account). cardKey: the
  // dashboard card was closed (follows the account).
  passKey: 'lv_kw_pass',
  askNoKey: 'lv_kw_ask_no',
  cardKey: 'lv_kw_card_closed',
  // the Vault said this account is locked out (3 wrong): noted per account on
  // this device so the pop-up and the card stop asking until support unlocks it
  lockKey: 'lv_kw_locked',
};
// THE book: its tab on the master, its link, and every word the KW screens say
// (kw-book.js draws them; tests/kw_book_tests.js reads them from here).
// [stated] Brad 2026-12-18: the book's own words for the cars ("No use the books
// words. We have permission"); Volume Three only (Gerry Worner 2026-12-18);
// the link is the one on the book's copyright page.
const RR_KW_BOOK = {
  tab: 'Lionel PW - KW Book',
  cacheKey: 'lv_kwbook_cache',
  cacheDays: 7,
  bookName: 'Everyone Loves Box Cars, Volume Three',
  bookLink: 'https://www.klaassentrainsandhobbies.com',
  support: 'support@therailroster.com',
  // [stated] Brad 2026-12-18 19:21 CT "Use his" — Gerry Worner's labels for the
  // two 6464-100 lists: the silver cars "-100 Sil KW1", the orange "-100 Ora KW1".
  // Until the tab carries those words, its "KW S1" (silver) and plain "KW1"
  // (orange) on 6464-100 are SHOWN that way (rrKwLabel). A tab that already says
  // "Sil KW1" is shown as it is.
  twoLists: { itemNum: '6464-100', silver: 'Sil', orange: 'Ora' },
  words: {
    offerTitle: 'Do you use the KW numbering system?',
    offerBody: 'KW numbers are the variation numbers in the book Everyone Loves Box Cars.',
    yes: 'Yes', no: 'No', what: 'What is it?',
    whatBody: 'KW numbers come from Everyone Loves Box Cars, Volume Three, by Terral Klaassen and Gerry Worner. The book gives every version of the Lionel 6464 boxcars its own number, from the body and door colors to the lettering. If you own the book, The Rail Roster can show its KW numbers and descriptions on your 6464 boxcars.',
    buy: 'Get the book from Klaassen Trains and Hobbies',
    noNote: 'You can always turn this on in Preferences.',
    qTitle: 'Do you have the book?',
    qBody: 'Open Everyone Loves Box Cars, Volume Three, to page {page}. What is the number of the 6464 boxcar shown there?',
    qPrefix: '6464-',
    qButton: 'Check',
    wrong: 'That isn’t the car on that page. Here is another page to try.',
    triesLeft: '{n} tries left.',
    oneTryLeft: '1 try left.',
    right: 'Thank you — KW numbers are on.',
    locked: 'KW numbers are locked for your account after 3 tries. Please email support@therailroster.com and we will help.',
    notNow: 'The book question can’t be reached right now. Please try again later.',
    cardTitle: 'KW numbers for 6464 boxcars',
    cardBody: 'If you own Everyone Loves Box Cars, you can see its KW numbers and descriptions on your 6464 boxcars.',
    cardButton: 'Turn on in Preferences',
  },
};
function rrKwShown() {
  try {
    if (typeof rrFeatureOn !== 'function' || !rrFeatureOn(RR_KW_SHOW.feature)) return false;
    var v = (typeof _prefGet === 'function') ? _prefGet(RR_KW_SHOW.pref, RR_KW_SHOW.def) : localStorage.getItem(RR_KW_SHOW.pref);
    return String(v == null ? RR_KW_SHOW.def : v) === 'true' && rrKwPassed();
  } catch (e) { return false; }
}
// kwbook: did THIS account answer the book question? The Vault is the truth
// (kw-book.js asks it and writes this note); the note names the account, so
// another person signed in on the same device never borrows it.
function rrKwPassed() {
  try {
    var em = String((window.state && window.state.user && window.state.user.email) || '').trim().toLowerCase();
    if (!em) return false;
    var rec = JSON.parse(localStorage.getItem(RR_KW_SHOW.passKey) || 'null');
    return !!(rec && String(rec.email || '').toLowerCase() === em);
  } catch (e) { return false; }
}
// The row's own KW number, tidied ("kw 4" → "KW4"). Only a KW-shaped value counts.
function _rrKwClean(v) {
  var s = String(v == null ? '' : v).replace(/\s+/g, '').toUpperCase();
  if (/^KW\d+[A-Z]?\*?$/.test(s)) return s.replace(/\*$/, '');
  // kwbook: the two 6464-100 lists — "KW S3" (the book's silver list) and
  // Gerry Worner's "Sil KW3" / "Ora KW3".
  var m = s.match(/^KWS(\d+[A-Z]?)\*?$/);
  if (m) return 'KW S' + m[1];
  m = s.match(/^(SIL|ORA)KW(\d+[A-Z]?)\*?$/);
  if (m) return (m[1] === 'SIL' ? 'Sil' : 'Ora') + ' KW' + m[2];
  return '';
}
// kwbook: the label a KW number is SHOWN with (RR_KW_BOOK.twoLists — [stated]
// Brad "Use his"): on 6464-100 the silver list reads "Sil KW3", the orange "Ora KW3".
function rrKwLabel(itemNum, tag) {
  var t = _rrKwClean(tag);
  if (!t) return '';
  var L = RR_KW_BOOK.twoLists;
  if (String(itemNum || '').trim().toUpperCase() !== L.itemNum.toUpperCase()) return t;
  if (/^KW S/.test(t)) return L.silver + ' KW' + t.slice(4);
  if (/^KW\d/.test(t)) return L.orange + ' ' + t;
  return t;
}
function rrKwTag(row) {
  var t = rrKwOf(row);
  // kwbook: a car that is only in the book is SAVED with its KW number as the
  // variation ([stated] Brad 2026-12-18 16:32 CT) — "Var. KW12" needs no "· KW12".
  if (t && row && String(row.variation || '').replace(/\s+/g, '').toUpperCase() === t.replace(/\s+/g, '').toUpperCase()) return '';
  return t;
}
// The row's KW number as shown, whether or not the variation already says it —
// for searching and for picking a card from a typed KW. For a car the book ties
// to this row, the book's number wins (kw-book.js, rrKwBookKwFor).
function rrKwOf(row) {
  // the row is asked first: only the 6464s can carry a KW, and the searches ask
  // this of every catalog row (140,000+), so the switch is read only for those few
  if (!row) return '';
  var six = /^6464/.test(String(row.itemNum || ''));
  var raw = row.kwNum || '';
  if (!raw && !six) return '';
  if (!rrKwShown()) return '';
  if (six && typeof rrKwBookKwFor === 'function') {
    // the book, once read, decides for every 6464: its line's number, or none —
    // [stated] Brad 2026-12-18: COTT's cars that are not in the book show no KW number
    var b = rrKwBookKwFor(row);
    if (b !== null && b !== undefined) raw = b;
  }
  return raw ? rrKwLabel(row.itemNum, raw) : '';
}
// A record that is not a catalog row (an owned copy, a want, an upgrade): its
// catalog row as the copy shows it (rrCopyRow + rrCopyRowView, app-data.js), so
// a copy saved with no variation, or a different one, never borrows the row's KW.
function rrKwForCopy(rec) {
  if (!rec || !rec.itemNum || !rrKwShown()) return '';
  try {
    var row = (typeof rrCopyRow === 'function') ? rrCopyRow(rec) : null;
    if (row && typeof rrCopyRowView === 'function') row = rrCopyRowView(row, rec);
    return rrKwTag(row);
  } catch (e) { return ''; }
}
function rrKwSuffix(tag) { return tag ? ' · ' + tag : ''; }
function rrKwChipHtml(tag) {
  if (!tag) return '';
  return '<span class="rr-kw-chip" title="' + RR_KW_SHOW.chipTitle + '" style="font-family:var(--font-mono);font-size:0.72rem;font-weight:700;color:var(--accent2);border:1px solid var(--accent2);border-radius:4px;padding:0.05rem 0.35rem;flex-shrink:0;white-space:nowrap">' + tag + '</span>';
}
function rrKwSearchWords(row, addSearch) {
  var t = rrKwOf(row);
  // kwbook: in the ADD search only, a 6464's cars saved WITH their KW number
  // ("6464-425 kw2") are found through the number's rows (kw-book.js keeps those
  // words per number). Browse / My Collection match each row's own KW only.
  var x = (addSearch && typeof rrKwBookSearchExtra === 'function' && /^6464/.test(String((row && row.itemNum) || ''))) ? rrKwBookSearchExtra(row) : '';
  return ((t ? t.toLowerCase() : '') + (x ? ' ' + x : '')).trim();
}
function rrKwFromQuery(q) {
  if (!rrKwShown()) return '';
  var m = String(q == null ? '' : q).match(/(?:^|\s)(kw\s?\d+[a-z]?)(?=\s|$)/i);
  return m ? _rrKwClean(m[1]) : '';
}
// A record's variation as reports print it: "1 · KW4" (switch on), "1", or ''.
function rrVarWithKw(rec) {
  var v = String((rec && rec.variation) == null ? '' : rec.variation).trim();
  return v ? v + rrKwSuffix(rrKwForCopy(rec)) : '';
}
if (typeof window !== 'undefined') {
  window.RR_KW_SHOW = RR_KW_SHOW; window.rrVarWithKw = rrVarWithKw;
  window.rrKwShown = rrKwShown; window.rrKwTag = rrKwTag; window.rrKwForCopy = rrKwForCopy;
  window.RR_KW_BOOK = RR_KW_BOOK; window.rrKwPassed = rrKwPassed; window.rrKwOf = rrKwOf; window.rrKwLabel = rrKwLabel;
  window.rrKwSuffix = rrKwSuffix; window.rrKwChipHtml = rrKwChipHtml;
  window.rrKwSearchWords = rrKwSearchWords; window.rrKwFromQuery = rrKwFromQuery;
}

// v0.9.1992: how a PART sold from the Workbench is told from a train on the
// Sold list — its notes start with these words (maintenance.js writes them).
// The Collector's Market send asks rrIsPartSale; app-pages.js and
// maintenance.js still spell the words themselves (3 places, to fold in here).
const RR_PART_SALE_NOTE = 'Part from Parts Bin';
function rrIsPartSale(sd) { return String((sd && sd.notes) || '').indexOf(RR_PART_SALE_NOTE) === 0; }
if (typeof window !== 'undefined') { window.RR_PART_SALE_NOTE = RR_PART_SALE_NOTE; window.rrIsPartSale = rrIsPartSale; }

// ── PRICE WORDING — ONE place (Brad 2026-10-06: "75 plus tax") ─────────────
// pricewords (2026-12-14, PLAN_2026-11-30_PRICING_40.md; [stated] Brad 14:03 CT
// "yes"): $75 the first year, $40 a year after; a past member coming back pays
// $50 for that year; one who renews within 30 days keeps $40.
// The AMOUNTS are typed here and nowhere else. The app's screens ask
// rrPriceWords() below for their sentence; the website (index.html) reads the
// amounts straight out of this file (each one a plain one-line const, so its
// reader can find it). The checkout links live in the backend's config tab, and
// WHICH renew price a lapsed member gets is the backend's answer (renewKind,
// renewUntil, yearCents — relay v5.11), never worked out here.
const RR_PRICE_FIRST_TEXT  = '$75';        // the first year
const RR_PRICE_MEMBER_TEXT = '$40';        // every year after the first
const RR_PRICE_BACK_TEXT   = '$50';        // a past member coming back, for that one year
const RR_PRICE_TAX_TEXT    = 'plus tax';
const RR_SHOW_PRICE_TEXT   = '$60 first year plus tax';   // a train-show special (show dates only)
// The one-line summary ("$75 your first year, then $40/year plus tax").
const RR_PRICE_TEXT = RR_PRICE_FIRST_TEXT + ' your first year, then ' + RR_PRICE_MEMBER_TEXT + '/year ' + RR_PRICE_TAX_TEXT;

// "$40.00" / 4000 cents → "$40"; 7950 → "$79.50". '' when there is no amount.
function rrPriceFromCents(cents) {
  var c = Number(cents);
  if (!isFinite(c) || c <= 0) return '';
  return '$' + (c % 100 === 0 ? String(c / 100) : (c / 100).toFixed(2));
}
// …and back: "$40" → 4000 (0 when it is not an amount).
function rrPriceCents(text) {
  var n = parseFloat(String(text == null ? '' : text).replace(/[^0-9.]/g, ''));
  return isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
}

// THE sentence for each place the price is said. r = the membership answer
// (window._subState) where the words depend on it.
//   join       welcome screen      "$75 for your first year and $40 a year after that, plus tax"
//   show       train-show summary  "$60 first year plus tax, then $40 a year"
//   after      what follows a first year: "$40 a year"
//   trialbar   last-week trial bar "$75 for your first year, plus tax"
//   trialrow   Preferences, trial  "$75 for your first year, $40 a year after, plus tax"
//   yearly     Preferences, paying "$40/year plus tax" — what Stripe will REALLY charge
//                                   next (r.yearCents); '' when not known (never a guess)
//   lock       lock screen         by r.renewKind: 'member' → keep $40 (renew by r.renewUntil),
//                                   'welcome_back' → $50 this year, then $40; none → $75, then $40
function rrPriceWords(kind, r) {
  var first = RR_PRICE_FIRST_TEXT, member = RR_PRICE_MEMBER_TEXT, back = RR_PRICE_BACK_TEXT, tax = RR_PRICE_TAX_TEXT;
  r = r || {};
  switch (kind) {
    case 'join':     return first + ' for your first year and ' + member + ' a year after that, ' + tax;
    case 'show':     return RR_SHOW_PRICE_TEXT + ', then ' + member + ' a year';
    case 'after':    return member + ' a year';
    case 'trialbar': return first + ' for your first year, ' + tax;
    case 'trialrow': return first + ' for your first year, ' + member + ' a year after, ' + tax;
    case 'yearly': {
      var amt = rrPriceFromCents(r.yearCents);
      return amt ? amt + '/year ' + tax : '';
    }
    case 'lock': {
      if (r.renewKind === 'member') {
        var until = r.renewUntil ? (typeof _formatDateLong === 'function' ? _formatDateLong(r.renewUntil) : r.renewUntil) : '';
        return (until ? 'Renew by ' + until + ' to keep' : 'Renew now to keep') + ' your ' + member + '-a-year member price, ' + tax + '.';
      }
      if (r.renewKind === 'welcome_back') return 'Welcome back: ' + back + ' for this year, then ' + member + ' a year, ' + tax + '.';
      return first + ' for your first year, then ' + member + ' a year, ' + tax + '.';
    }
  }
  return '';
}
if (typeof window !== 'undefined') {
  window.RR_PRICE_TEXT = RR_PRICE_TEXT;
  window.RR_SHOW_PRICE_TEXT = RR_SHOW_PRICE_TEXT;
  window.RR_PRICE_FIRST_TEXT = RR_PRICE_FIRST_TEXT;
  window.RR_PRICE_MEMBER_TEXT = RR_PRICE_MEMBER_TEXT;
  window.RR_PRICE_BACK_TEXT = RR_PRICE_BACK_TEXT;
  window.RR_PRICE_TAX_TEXT = RR_PRICE_TAX_TEXT;
  window.rrPriceFromCents = rrPriceFromCents;
  window.rrPriceCents = rrPriceCents;
  window.rrPriceWords = rrPriceWords;
}
// v0.9.1900: what the app says when someone tries to add or edit while their
// account is read-only (no subscription yet, or it has ended). ONE place —
// sheets.js, the Add buttons, the wizard and the save-error wording all read
// it through rrReadOnlyWords() in vault.js. Brad's phone test, 2026-10-08: a
// brand-new account was told "Your trial has ended" — it had never started one.
const RR_READONLY_TEXT = {
  none:    'Start your free trial to add and edit your collection.',
  expired: 'Your subscription has ended \u2014 renew to keep adding and editing.'
};
if (typeof window !== 'undefined') window.RR_READONLY_TEXT = RR_READONLY_TEXT;
// v0.9.1904 (security review #4, Brad "yes" 2026-10-08): how long the app goes
// by an account's LAST subscription answer when the backend can't be reached.
// Past this, a "couldn't check your subscription" screen covers the app (never
// "ended" — that would be a lie to a paying member). ONE place: vault.js reads it.
const RR_SUB_GRACE_DAYS = 7;
if (typeof window !== 'undefined') window.RR_SUB_GRACE_DAYS = RR_SUB_GRACE_DAYS;

// v0.9.1300 (Brad): "keep collecting the data, just hide the page and the
// collectors market button." The market UI is off until a future release —
// flip this to bring it back. Anonymous contribution keeps running; ONLY the
// page and its nav entries hide (same shape as APPEARANCE_ENABLED).
const MARKET_ENABLED = false;
if (typeof window !== 'undefined') window.MARKET_ENABLED = MARKET_ENABLED;

// v0.9.1248 (audit finding A): Brad's diagnostic tools are shipped but hidden.
// The Reader audit button used to live permanently in the Photo Inbox toolbar
// with no gate, so a beta tester clicking it learned the app has internal
// settings it was not telling them about. (That tool was removed outright in
// v0.9.1352; this gate still gates the one-time master fix-up cards.)
//
// ONE READER for "should diagnostics show": rrDiagnostics(). Never test the
// constant or the localStorage key directly anywhere else — that is how a fact
// ends up with two answers.
//
// Brad keeps his tools: run  localStorage.rr_diag = '1'  once in the browser
// console on his own device and they come back, on that device only.
const DIAGNOSTICS_ENABLED = false;
function rrDiagnostics() {
  if (DIAGNOSTICS_ENABLED) return true;
  try { return localStorage.getItem('rr_diag') === '1'; } catch (e) { return false; }
}
if (typeof window !== 'undefined') {
  window.DIAGNOSTICS_ENABLED = DIAGNOSTICS_ENABLED;
  window.rrDiagnostics = rrDiagnostics;
}

// v0.9.918 (Brad): SINGLE SOURCE OF TRUTH for the personal sheet's collection
// tab name. Every sheet read/write range ("My Collection!D12") builds from
// this constant — never hardcode the tab name in a range string again.
// (sheet-builder.js, which CREATES the tab, intentionally keeps its own
// literal list — renaming the tab would also require migrating user sheets.)
const PERSONAL_TAB = 'My Collection';
if (typeof window !== 'undefined') window.PERSONAL_TAB = PERSONAL_TAB;

// v0.9.699 (Brad's phantom-touch desktop): ONE authoritative "is this actually
// a phone/tablet?" flag. Touch detection LIES on Windows PCs (pen/driver
// phantom touch devices), so phone-ness checks use the user agent instead.
// The Macintosh+touch clause catches modern iPads (they masquerade as Macs).
window.IS_MOBILE_UA = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

// ── v0.9.1847: THE ONE LIST OF HOW EACH PAGE FILLS ITSELF IN ────────────
// [stated] Brad, after pressing Update on the desktop: the menu came back but
// the page area was blank until he clicked a menu item. The update reload
// returns you to the page you were on with a bare showPage(name), and showPage
// only filled in the pages on ITS OWN list. Workbench, Yardmaster's Office and
// the Dispatch Board were filled in by their menu BUTTONS instead, so coming
// back to them any other way showed an empty page. There were three lists of
// "how to fill in page X" — showPage's, the Back button's (_rrGoBackTo) and
// each menu button's — and they disagreed.
// Now there is ONE: a page registers its builder here, and showPage — the one
// door every route goes through (menu, Back, the update resume, dashboard
// cards) — calls it. A menu button just calls showPage(name, this).
window.RR_PAGE_BUILDERS = window.RR_PAGE_BUILDERS || {};
window.rrRegisterPage = function (name, build) { window.RR_PAGE_BUILDERS[name] = build; };
window.rrBuildPage = function (name) {
  var b = window.RR_PAGE_BUILDERS[name];
  if (typeof b !== 'function') return false;
  try { b(); } catch (e) { console.warn('[page builder]', name, e); }
  return true;
};

// ══ v0.9.1871 — TOUR SAMPLES: what a list looks like before you own anything ══
// [stated] Brad, tour item 11 (2026-10-03): "Three well-known items on each list
// page (My Collection, Want/Upgrade, For Sale, Sold, Parts, Photo Inbox) plus three
// sample photos — drawn by each page's own row code so they look exactly like real
// rows, marked as samples, never saved anywhere, gone when the tour ends."
//
// THE RULES — tests/tour_samples_tests.js holds each one, with a planted offender:
//  · ONE definition: the three items and what each page shows for them (below).
//  · ONE switch: rrSamplesOn(). The guide engine throws it — a guide that declares
//    `samples: true` (the tour) turns it on as it starts; _gtEnd, the one way every
//    guide ends, turns it off.
//  · A sample joins a page at its DRAWING step only, and only when that page's own
//    list is empty — after everything the page counts, badges or remembers. Samples
//    never go into state.*Data, so nothing that saves (the sheet, Drive, the copy
//    kept on the phone, share lists, the remembered inbox count) can ever see one.
//  · Each page draws them with its OWN row code. A sample row carries
//    rrSampleAttrs() — `inert` (nothing on it can be pressed or focused) and
//    data-rr-sample — and rrSampleTag(), the SAMPLE pill. Per-row side work (photo
//    thumbnails, Drive folder look-ups) asks rrIsSample() and skips it, so a sample
//    2343 can never pull in a photo of the collector's own 2343.
//  · A sample carries its catalog row (_master) and is never looked up by number:
//    a collector who has not loaded Lionel postwar would otherwise be shown another
//    maker's 2343 — the number-only first-find class.
//  · Off: every [data-rr-sample] node leaves the page, and the page on screen draws
//    itself again from the collector's own lists.
var RR_TOUR_SAMPLES = {
  tag: 'Sample',
  // The catalog facts — every field a row shows — copied cell for cell from the
  // master's "Lionel PW - Items" tab (variation 1 of each), checked against the
  // live sheet on 2026-10-03.
  // The photos are COTT's (standing permission), shrunk and built into the app.
  items: {
    s1: { itemNum: '2343', variation: '1', manufacturer: 'Lionel', era: 'pw', tab: 'Lionel PW - Items',
          itemType: 'Diesel Locomotive', subType: 'EMD F-3', unit: 'A', poweredDummy: 'P',
          control: 'horizontal motor · 3-position E unit · Magnatraction · horn',
          roadName: 'Santa Fe', description: 'F3 Diesel', gauge: 'O Gauge', yearProd: '1950',
          varDesc: "BLACK SHELL PAINTED RED & SILVER WITH RED, YELLOW AND BLACK RUBBER STAMPED STRIPE, WITH BLACK HEAT STAMPED LETTERING, RED AND WHITE GM DECAL IN FRONT OF “BUILT BY / LIONEL” ON DOOR, FRONT SANTA FE DECAL\nWITH BLACKENED REAR STEPS, BLACKENED COUPLER SHIELD, SILVER PAINTED TRUCK SIDE FRAMES\nSEPARATELY ADDED BLACK PLASTIC LADDERS ON SIDE OF CAB AND TWO FRONT GRAB HANDLES\nNOTCH IN BOTTOM OF PILOT, WITH BAR ACROSS TOP OF COUPLER, SEPARATELY ADDED BLACK PLASTIC LADDERS ON SIDE OF CAB AND TWO FRONT GRAB HANDLES, BLACKENED COUPLER SHIELDS\nTHE SCREEN WIRE LOUVERS AND THE ABSENCE OF A DIMPLE BEHIND THEM, ALSO NOTE THE BLACKENED COUPLER SHIELD\nTWO HORIZONTAL MOTORS\n3 POSITION E UNIT\nWITH MAGNETRACTION\nLIGHT, HORN\nOPERATING COUPLER ON FRONT PILOTS AND REAR COUPLERS ON BOTH UNITS ARE NON OPERATING DIECAST COUPLERS\nWITH HEADLIGHT LENS, WINDOW SHELL AND NUMBER BOARDS\nWITH TWO TWO PIECE HORNS",
          refLink: 'https://cornucopiaoftoytrains.com/motive-power-f-3s-a/',
          photo: 'img/sample-2343.jpg', photoAlt: 'Lionel 2343 Santa Fe F3 diesels' },
    s2: { itemNum: '6464-1', variation: '1', manufacturer: 'Lionel', era: 'pw', tab: 'Lionel PW - Items',
          itemType: 'Boxcar', subType: '6464 Series Boxcar', unit: '', poweredDummy: '', control: '',
          roadName: 'Western Pacific', description: 'Western Pacific Boxcar', gauge: 'O Gauge', yearProd: '1953',
          varDesc: "TRANSLUCENT SHELL PAINTED SILVER WITH BLUE HEAT STAMPED LETTERING, WITH RIBS, WITHOUT GUSSET,  WITH SILVER PAINTED SINGLE BLOCK DOORS \n B0244  (No. 6464-1-var. KW1)\n\nTOP VIEW WITHOUT ROOF NICK\n\nINSIDE VIEW\nNOTE THE RIBBED ROOF AND THE ABSENCE OF GUSSETS SHOWN IN NEXT CAR \n\nabove on the left note the hex head rivet holding on the brake wheel and on the right a round head rivet holding the brake wheel both were used by Lionel\n\nmid classic box flap # 6464 – 11    ",
          refLink: 'https://cornucopiaoftoytrains.com/boxcars-6464-page-1-a/#' + '64641',   // the cell exactly; split so the colour ratchet does not read "#64641" as a colour
          photo: 'img/sample-6464-1.jpg', photoAlt: 'Lionel 6464-1 Western Pacific boxcar' },
    s3: { itemNum: '6457', variation: '1', manufacturer: 'Lionel', era: 'pw', tab: 'Lionel PW - Items',
          itemType: 'Caboose', subType: 'SP Type Caboose', unit: '', poweredDummy: '', control: 'lighted',
          roadName: 'Lionel Lines', description: 'Lionel Lines SP Type Caboose', gauge: 'O Gauge', yearProd: '1949',
          varDesc: "molded black plastic, painted brown with white heat stamped lettering\nwith 2 brake wheels facing outward\nlighted\nwith painted plastic smoke stack",
          refLink: 'https://cornucopiaoftoytrains.com/cabooses-sp-type-page-2-a/#SP6457',
          photo: 'img/sample-6457.jpg', photoAlt: 'Lionel 6457 Lionel Lines caboose' }
  },
  // What each page shows for them — only that page's own details. daysAgo keeps
  // the dates recent whenever the tour is taken.
  collection: [
    { item: 's1', condition: '7', worth: '300', daysAgo: 30 },
    { item: 's2', condition: '8', worth: '70', daysAgo: 14 },
    { item: 's3', condition: '6', worth: '25', daysAgo: 3 }
  ],
  want: [
    { item: 's1', listType: 'Want', priority: 'High', price: '275' },
    { item: 's2', listType: 'Want', priority: 'Medium', price: '60' },
    { item: 's3', listType: 'Upgrade', priority: 'Low', target: '8', price: '40' }
  ],
  forsale: [
    { item: 's1', condition: '7', price: '325', worth: '300', daysAgo: 5 },
    { item: 's2', condition: '8', price: '75', worth: '70', daysAgo: 5 },
    { item: 's3', condition: '6', price: '30', worth: '25', daysAgo: 2 }
  ],
  sold: [
    { item: 's1', condition: '7', price: '310', daysAgo: 21 },
    { item: 's2', condition: '8', price: '72', daysAgo: 45 },
    { item: 's3', condition: '6', price: '28', daysAgo: 60 }
  ],
  // Real part numbers from the app's parts catalogs (Train Tender: 2343-55 fits
  // 2343; 2357-7 is the 2357/6457 caboose ladder; 6464-15 the boxcar brake wheel stud).
  parts: [
    { item: 's1', description: 'Operating horn, high bracket (reproduction)', partNum: '2343-55', daysAgo: 3 },
    { item: 's2', description: 'Brake wheel drive stud', partNum: '6464-15', daysAgo: 8 },
    { item: 's3', description: 'Caboose ladder', partNum: '2357-7', daysAgo: 12 }
  ],
  inbox: [
    { item: 's1', daysAgo: 1 },
    { item: 's2', daysAgo: 1 },
    { item: 's3', daysAgo: 2 }
  ],
  // The sentence a tour card adds on a page that is showing samples.
  note: {
    rows: 'The three rows marked <strong>SAMPLE</strong> show what yours will look like — they go away when the tour ends.',
    photos: 'The three photos marked <strong>SAMPLE</strong> (courtesy of Cornucopia of Toy Trains) show what yours will look like — they go away when the tour ends.'
  }
};
// A page that is not on the page-builder list redraws itself here when the samples
// go away (the Photo Inbox: its builder is a Drive listing, not a redraw).
window.RR_SAMPLE_REDRAW = window.RR_SAMPLE_REDRAW || {};
var _rrSamplesFlag = false, _rrSamplesRev = 0;
function rrSamplesShowing() { return _rrSamplesFlag; }
// Changes every time the samples go on or off — a page that keeps its drawing
// when "nothing changed" lists this among the things it is drawn from.
function rrSamplesRev() { return _rrSamplesRev; }
function rrIsSample(x) { return !!(x && x._rrSample); }
function rrSampleAttrs(x) { return rrIsSample(x) ? ' data-rr-sample="1" inert' : ''; }
function rrSampleTag(x, extraClass) {
  return rrIsSample(x) ? '<span class="rr-sample-tag' + (extraClass ? ' ' + extraClass : '') + '">' + RR_TOUR_SAMPLES.tag + '</span>' : '';
}
// Is a help guide's card on screen? (A guide promises that what it shows
// changes nothing — the Parts page draws what is already loaded while one is.)
function rrGuideOnScreen() {
  try { return !!(typeof document !== 'undefined' && document.getElementById && document.getElementById('gt-callout')); } catch (e) { return false; }
}
function _rrSampleDate(daysAgo) {
  return rrToday(new Date(Date.now() - (daysAgo || 0) * 86400000));   // v0.9.2044: the one today
}
// The catalog row a sample stands for, in the shape parseMasterRow gives every row.
function _rrSampleMaster(it) {
  return { itemNum: it.itemNum, itemType: it.itemType, subType: it.subType, unit: it.unit, poweredDummy: it.poweredDummy,
           control: it.control, roadName: it.roadName, description: it.description, gauge: it.gauge, yearProd: it.yearProd,
           variation: it.variation, varDesc: it.varDesc, refLink: it.refLink, notes: '', marketVal: '', source: 'COTT',
           manufacturer: it.manufacturer, _yearRaw: it.yearProd, _tab: it.tab, _era: it.era };
}
// THE source of sample records: fresh objects every call, in the shape the named
// page's row code draws. Empty unless the samples are on AND the page's own list
// is empty (realCount 0) AND the page is not in a share or tag sweep.
function rrSampleRows(page, realCount) {
  if (!_rrSamplesFlag || realCount > 0) return [];
  try {
    if (window._shareMode) return [];
    if (typeof rrTagActive === 'function' && rrTagActive()) return [];
  } catch (e) {}
  var S = RR_TOUR_SAMPLES, list = S[page], out = [];
  if (!Array.isArray(list)) return out;
  list.forEach(function (d, k) {
    var it = S.items[d.item];
    if (!it) return;
    var id = 'rr-sample-' + page + '-' + (k + 1);
    var mk = { item: d.item, page: page, photo: it.photo, alt: it.photoAlt };
    var master = _rrSampleMaster(it);
    var r = null;
    if (page === 'collection') {
      // a catalog row with its owned copy riding along (_copyPd — what My
      // Collection's resolver reads first), exactly as a real owned row is drawn
      var pd = { owned: true, itemNum: it.itemNum, variation: it.variation, manufacturer: it.manufacturer, era: it.era,
                 gauge: it.gauge, itemType: it.itemType, roadName: it.roadName, condition: d.condition,
                 userEstWorth: d.worth, dateAdded: _rrSampleDate(d.daysAgo), inventoryId: id, row: 0, _rrSample: mk };
      r = Object.assign({}, master, { _copyPd: pd, _rrSample: mk });
    } else if (page === 'want') {
      r = { itemNum: it.itemNum, variation: it.variation, manufacturer: it.manufacturer, listType: d.listType,
            priority: d.priority, targetCondition: d.target || '', notes: '', row: 0,
            inventoryId: d.listType === 'Upgrade' ? id : '', _master: master, _rrSample: mk };
      if (d.listType === 'Upgrade') r.maxPrice = d.price; else r.expectedPrice = d.price;
    } else if (page === 'forsale') {
      r = { itemNum: it.itemNum, variation: it.variation, manufacturer: it.manufacturer, condition: d.condition,
            askingPrice: d.price, estWorth: d.worth, dateListed: _rrSampleDate(d.daysAgo), notes: '',
            inventoryId: id, row: 0, _master: master, _rrSample: mk };
    } else if (page === 'sold') {
      r = { key: id, itemNum: it.itemNum, variation: it.variation, manufacturer: it.manufacturer, condition: d.condition,
            salePrice: d.price, dateSold: _rrSampleDate(d.daysAgo), notes: '', roadName: it.roadName,
            _type: it.itemType, _roadName: it.roadName, _mfr: it.manufacturer, _master: master, _rrSample: mk };
    } else if (page === 'parts') {
      r = { id: id, row: 0, description: d.description, partNum: d.partNum, forItem: it.itemNum, forInv: '', photo: '',
            notes: '', dateAdded: _rrSampleDate(d.daysAgo), status: 'wanted', dateBought: '', dateInstalled: '',
            pricePaid: '', taskId: '', _master: master, _rrSample: mk };
    } else if (page === 'inbox') {
      var when = new Date(Date.now() - (d.daysAgo || 0) * 86400000).toISOString();
      r = { key: id, files: [{ id: id, name: it.photo.split('/').pop(), createdTime: when, _meta: {} }], _rrSample: mk };
    }
    if (r) out.push(r);
  });
  return out;
}
// THE switch. On: pages that are empty draw the samples the next time they draw.
// Off: every sample leaves the page, and the page on screen draws itself again.
function rrSamplesOn(on) {
  on = !!on;
  if (on === _rrSamplesFlag) return;
  _rrSamplesFlag = on;
  _rrSamplesRev++;
  if (on) return;
  try {
    var nodes = document.querySelectorAll('[data-rr-sample]');
    for (var i = 0; i < nodes.length; i++) if (nodes[i].parentNode) nodes[i].parentNode.removeChild(nodes[i]);
  } catch (e) {}
  try {
    var act = document.querySelector('.page.active');
    var name = (act && act.id) ? act.id.replace(/^page-/, '') : '';
    if (!name) return;
    if (typeof window.RR_SAMPLE_REDRAW[name] === 'function') window.RR_SAMPLE_REDRAW[name]();
    else rrBuildPage(name);
  } catch (e) { console.warn('[samples] redraw', e); }
}
// On window by name as well, so a test sandbox that lifts this block (photo-inbox-
// tests) gets the REAL functions rather than an imitation of them.
if (typeof window !== 'undefined') {
  window.RR_TOUR_SAMPLES = RR_TOUR_SAMPLES;
  window.rrSamplesShowing = rrSamplesShowing; window.rrSamplesRev = rrSamplesRev; window.rrIsSample = rrIsSample;
  window.rrSampleAttrs = rrSampleAttrs; window.rrSampleTag = rrSampleTag; window.rrGuideOnScreen = rrGuideOnScreen;
  window.rrSampleRows = rrSampleRows; window.rrSamplesOn = rrSamplesOn;
}
// ── end of TOUR SAMPLES ──

// ── v0.9.1851: LETTERS THAT READ ON ANY BADGE ─────────────────────────────
// [stated] Brad: "This yellow is hard to see for older people" → shown three
// options → "lets do a": keep every badge's color, darken the words. White
// letters on the Alaska skin's gold read at 1.9:1 (4.5 is the standard).
// ONE rule instead of color by color: a colored badge asks rrInkOn(fill) and
// gets var(--ink-dark) or var(--ink-light) (app.css), whichever reads better —
// every maker and era badge, every skin, and any badge added later.
// A fill of var(--accent) answers var(--ink-on-accent), which this file keeps
// current whenever the theme or skin changes (the observer below), so a badge
// drawn once at start still reads after the skin is switched.
function rrLuminance(c) {
  var m = String(c || '').trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i), rgb;
  if (m) {
    var h = m[1].length === 3 ? m[1].replace(/(.)/g, '$1$1') : m[1];
    rgb = [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); });
  } else {
    var r = String(c || '').match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (!r) return null;
    rgb = [+r[1], +r[2], +r[3]];
  }
  var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
}
function rrContrast(a, b) {
  var la = rrLuminance(a), lb = rrLuminance(b);
  if (la == null || lb == null) return null;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
// 2026-11-30 (makercolors): an optional element to read the variable AT — the
// content area (.main) gives the cream page its own palette, so a variable can
// mean one color on the page and another at the document's root.
function _rrCssVar(name, el) {
  try { return getComputedStyle(el || document.documentElement).getPropertyValue(name).trim(); } catch (e) { return ''; }
}
// resolve "var(--x)" / "var(--x, fallback)" to the color it currently means
function _rrResolveColor(c, el) {
  var s = String(c || '').trim();
  var m = s.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)$/);
  if (!m) return s;
  return _rrCssVar(m[1], el) || (m[2] || '').trim();
}
// ── 2026-11-30 (makercolors — PLAN_2026-11-30_MAKER_LABEL_COLORS.md; customer
// Paul Harris: "dark blue text on a dark background") ─────────────────────────
// MEASURED (real Chromium, every maker × every theme): on the Dark theme every
// maker with no color of its own drew 2.45:1. Its fill was var(--text-dim),
// which the cream page (.main) paints dark brown, while rrInkOn read the SAME
// variable at the root — light tan — and so picked the dark navy letters.
// Lionel, Atlas, Menards and A.C. Gilbert sat at 4.27–4.4 (4.5 is the standard).
// rrPillColors reads the fill and both inks where the pill is painted (scope)
// and, when neither ink reaches RR_PILL_MIN_CONTRAST, moves the fill's
// lightness — the hue stays — just until the better ink does. → { bg, ink }.
var RR_PILL_MIN_CONTRAST = 4.6;   // a little over 4.5, so rounding never lands under it
function _rrRgbOf(c) {
  var s = String(c || '').trim(), m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) { var h = m[1].length === 3 ? m[1].replace(/(.)/g, '$1$1') : m[1]; return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  m = s.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
  return m ? [+m[1], +m[2], +m[3]] : null;
}
function _rrHex(rgb) { return '#' + rgb.map(function (v) { var h = Math.max(0, Math.min(255, Math.round(v))).toString(16); return h.length < 2 ? '0' + h : h; }).join(''); }
function _rrShade(rgb, t) {   // t > 0 toward white, t < 0 toward black (the hue is kept)
  return rgb.map(function (v) { return t >= 0 ? v + (255 - v) * t : v * (1 + t); });
}
function rrPillColors(fill, scope) {
  var dark = _rrCssVar('--ink-dark', scope), light = _rrCssVar('--ink-light', scope);
  var rgb = _rrRgbOf(_rrResolveColor(fill, scope));
  if (!rgb || !_rrRgbOf(dark) || !_rrRgbOf(light)) return { bg: fill, ink: rrInkOn(fill) };   // nothing to measure: the old rule
  var hex = _rrHex(rgb);
  var cd = rrContrast(dark, hex), cl = rrContrast(light, hex);
  var useDark = cd >= cl;
  // review 2026-11-30: a var(--accent) fill that already reads keeps the skin's own
  // letters, var(--ink-on-accent) — rrSyncInkOnAccent keeps them right when the skin changes.
  if (Math.max(cd, cl) >= RR_PILL_MIN_CONTRAST && /^var\(\s*--accent\s*[,)]/.test(String(fill || '').trim())) return { bg: fill, ink: 'var(--ink-on-accent)' };
  if (Math.max(cd, cl) >= RR_PILL_MIN_CONTRAST) return { bg: fill, ink: useDark ? 'var(--ink-dark)' : 'var(--ink-light)' };
  for (var i = 1; i <= 40; i++) {
    var c = _rrHex(_rrShade(rgb, (useDark ? 1 : -1) * i * 0.02));
    if (rrContrast(useDark ? dark : light, c) >= RR_PILL_MIN_CONTRAST) return { bg: c, ink: useDark ? 'var(--ink-dark)' : 'var(--ink-light)' };
  }
  // 40 steps reach white or black, where one of the two inks always reads
  return { bg: _rrHex(_rrShade(rgb, useDark ? 1 : -1)), ink: useDark ? 'var(--ink-dark)' : 'var(--ink-light)' };
}
if (typeof window !== 'undefined') { window.rrPillColors = rrPillColors; window.RR_PILL_MIN_CONTRAST = RR_PILL_MIN_CONTRAST; }
function rrInkOn(fill) {
  var s = String(fill || '').trim();
  if (/^var\(\s*--accent\s*[,)]/.test(s)) return 'var(--ink-on-accent)';
  var bg = _rrResolveColor(s);
  var cd = rrContrast(_rrCssVar('--ink-dark'), bg), cl = rrContrast(_rrCssVar('--ink-light'), bg);
  if (cd == null || cl == null) return 'var(--ink-light)';
  return cd > cl ? 'var(--ink-dark)' : 'var(--ink-light)';
}
function rrSyncInkOnAccent() {
  try {
    var acc = _rrCssVar('--accent');
    var cd = rrContrast(_rrCssVar('--ink-dark'), acc), cl = rrContrast(_rrCssVar('--ink-light'), acc);
    var want = (cd != null && cl != null && cd > cl) ? 'var(--ink-dark)' : 'var(--ink-light)';
    var root = document.documentElement;
    if (root.style.getPropertyValue('--ink-on-accent').trim() !== want) root.style.setProperty('--ink-on-accent', want);
  } catch (e) {}
}
// ── v0.9.1852: WORDS THAT READ ON THE CREAM ─────────────────────────────
// [stated] Brad: "are there other readability issues in the app?" → measured
// every screen → preview → "yes". The skin's colours (gold, purple, blue,
// green…) are chosen for the NAVY chrome; used as WORDS on the cream content
// area they read at 1.2–4.2. The same rule as the badges, one level up: for
// the content area (or the whole page on the light theme) each skin colour
// that words use is darkened — same hue — until it reads at RR_READABLE_MIN on
// the darkest cream there. Fills keep the skin's own --accent (the badges stay
// gold); words that used var(--accent) use var(--t-accent).
var RR_READABLE_MIN = 5;   // the target score (4.5 is the floor; a margin for small text)
var RR_READABLE_VARS = ['--accent2', '--accent3', '--gold', '--forsale', '--want', '--green'];
function rrDarkenFor(color, bg, target) {
  var c = String(color || '').trim();
  var m = c.match(/^#([0-9a-f]{6})$/i);
  if (!m) { var r = c.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i); if (!r) return c; m = [0, [r[1], r[2], r[3]].map(function (v) { return ('0' + (+v).toString(16)).slice(-2); }).join('')]; }
  var rgb = [0, 2, 4].map(function (i) { return parseInt(m[1].substr(i, 2), 16); });
  var hex = function (k) { return '#' + rgb.map(function (v) { return ('0' + Math.round(v * k).toString(16)).slice(-2); }).join(''); };
  for (var k = 1; k > 0; k -= 0.02) { var x = hex(k); var cr = rrContrast(x, bg); if (cr != null && cr >= target) return x; }
  return hex(0);
}
function rrSyncReadableText() {
  try {
    var light = document.documentElement.getAttribute('data-theme') === 'light';
    var host = light ? document.body : document.querySelector('.main');
    if (!host) return;
    var hcs = getComputedStyle(host);
    // the darkest cream words sit on in that area
    var bgs = [hcs.getPropertyValue('--surface3'), hcs.getPropertyValue('--bg'), hcs.getPropertyValue('--surface2')]
      .map(function (v) { return String(v || '').trim(); }).filter(function (v) { return rrLuminance(v) != null; });
    if (!bgs.length) return;
    var bg = bgs.sort(function (a, b) { return rrLuminance(a) - rrLuminance(b); })[0];
    var css = '';
    if (rrLuminance(bg) > 0.4) {   // a cream area (high contrast's black needs no darkening)
      var root = getComputedStyle(document.documentElement);
      RR_READABLE_VARS.concat(['--accent']).forEach(function (v) {
        var val = String(root.getPropertyValue(v) || '').trim();
        if (rrLuminance(val) == null) return;
        css += (v === '--accent' ? '--t-accent' : v) + ':' + rrDarkenFor(val, bg, RR_READABLE_MIN) + ';';
      });
    }
    var rule = css ? ((light ? 'body' : '.main') + '{' + css + '}') : '';
    var el = document.getElementById('rr-readable-text');
    if (!el) { el = document.createElement('style'); el.id = 'rr-readable-text'; document.head.appendChild(el); }
    if (el.textContent !== rule) el.textContent = rule;
  } catch (e) {}
}
// ── v0.9.1868: THE QUIET VOICE READS ON THE DARK CHROME TOO ─────────────
// [stated] Brad, on the Maintenance card: "the text here and in other places
// that use this style of text is hard to see … how can we make this easier to
// see but still not be overpowering." That text is --text-dim — helper
// sentences, placeholders, small panel headings, ~1,100 places. The cream
// area got its deep brown in v1852; the navy panels were still wearing
// #6a5e48, which read 2.1–2.8:1 there. app.css now ships #a89c80 for the dark
// chrome (4.8–6.2:1 on every official and Alaska panel; under --text-mid and
// --text, so the three voices stay in order). This is the SKIN half, the same
// rule as rrSyncReadableText one level up: a look whose panels are lighter
// (Santa Fe's red), or a saved look carrying a shade from the old recipe, has
// its dim and mid shades moved toward --text until they read on the LIGHTEST
// panel of the dark chrome. ONE recipe (rrDeriveTextShades) serves the
// Appearance editor making a new look and this live correction of a painted
// one. The rule is written with !important because a custom skin paints its
// shades inline on <html>, which a plain rule cannot beat — and only while the
// chrome is dark, so the light theme keeps its own values untouched.
var RR_MID_MARGIN = 1.5;   // --text-mid sits this much above --text-dim's floor, so a lifted dim never catches it
function rrMixToward(color, toward, k) {
  var a = String(color || '').trim().match(/^#([0-9a-f]{6})$/i), b = String(toward || '').trim().match(/^#([0-9a-f]{6})$/i);
  if (!a || !b) return color;
  var ch = function (h, i) { return parseInt(h.substr(i, 2), 16); };
  return '#' + [0, 2, 4].map(function (i) {
    var v = Math.round(ch(a[1], i) + (ch(b[1], i) - ch(a[1], i)) * k);
    return ('0' + Math.max(0, Math.min(255, v)).toString(16)).slice(-2);
  }).join('');
}
// Lift `color` toward `toward` (normally --text) until it reads at `target` on bg.
function rrLiftFor(color, toward, bg, target) {
  for (var k = 0; k <= 1.0001; k += 0.02) { var x = rrMixToward(color, toward, k); var cr = rrContrast(x, bg); if (cr != null && cr >= target) return x; }
  return toward;
}
// The two text shades a look should wear with its text and panels. Dark
// panels: quieter = toward the background, then lifted until it reads on the
// lightest panel. Light panels: the same, darkened instead (rrDarkenFor).
function rrDeriveTextShades(text, bg, panels) {
  var tl = rrLuminance(text), bl = rrLuminance(bg);
  if (tl == null || bl == null) return {};
  var all = [bg].concat(panels || []).filter(function (v) { return rrLuminance(v) != null; })
    .sort(function (a, b) { return rrLuminance(a) - rrLuminance(b); });
  var dark = bl <= 0.4;
  var hardest = dark ? all[all.length - 1] : all[0];
  var mid = rrMixToward(text, bg, 0.35), dim = rrMixToward(text, bg, 0.65);
  if (dark) { mid = rrLiftFor(mid, text, hardest, RR_READABLE_MIN + RR_MID_MARGIN); dim = rrLiftFor(dim, text, hardest, RR_READABLE_MIN); }
  else { mid = rrDarkenFor(mid, hardest, RR_READABLE_MIN + RR_MID_MARGIN); dim = rrDarkenFor(dim, hardest, RR_READABLE_MIN); }
  return { '--text-mid': mid, '--text-dim': dim };
}
function rrSyncDimText() {
  try {
    var el = document.getElementById('rr-dim-text');
    if (!el) { el = document.createElement('style'); el.id = 'rr-dim-text'; document.head.appendChild(el); }
    el.disabled = true;   // read what the skin / stylesheet painted, not this rule's own correction
    var root = getComputedStyle(document.documentElement);
    var get = function (v) { return String(root.getPropertyValue(v) || '').trim(); };
    var bg = get('--bg'), text = get('--text'), rule = '';
    if (rrLuminance(bg) != null && rrLuminance(bg) <= 0.4 && rrLuminance(text) != null) {   // the dark chrome only
      var lightest = ['--surface', '--surface2', '--surface3'].map(get).concat([bg])
        .filter(function (v) { return rrLuminance(v) != null; })
        .sort(function (a, b) { return rrLuminance(b) - rrLuminance(a); })[0];
      var css = '';
      [['--text-dim', RR_READABLE_MIN], ['--text-mid', RR_READABLE_MIN + RR_MID_MARGIN]].forEach(function (p) {
        var cur = get(p[0]), cr = rrContrast(cur, lightest);
        if (cr == null || cr >= p[1]) return;
        css += p[0] + ':' + rrLiftFor(cur, text, lightest, p[1]) + ' !important;';
      });
      if (css) rule = ':root{' + css + '}';
    }
    el.disabled = false;
    if (el.textContent !== rule) el.textContent = rule;
  } catch (e) {}
}
function rrSyncInk() { rrSyncInkOnAccent(); rrSyncReadableText(); rrSyncDimText(); }

if (typeof window !== 'undefined') {
  window.rrLuminance = rrLuminance; window.rrContrast = rrContrast; window.rrInkOn = rrInkOn; window.rrSyncInkOnAccent = rrSyncInkOnAccent;
  window.rrDarkenFor = rrDarkenFor; window.rrSyncReadableText = rrSyncReadableText;
  window.rrMixToward = rrMixToward; window.rrLiftFor = rrLiftFor; window.rrDeriveTextShades = rrDeriveTextShades; window.rrSyncDimText = rrSyncDimText;
  try {
    // the skin is applied by writing --accent on <html> (appearance.js) and the
    // theme by data-theme — watching both is the one door every change passes
    new MutationObserver(rrSyncInk).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme', 'class'] });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', rrSyncInk);
    rrSyncInk();
  } catch (e) {}
}

// ── v0.9.1791: THE BACKDROP DOES NOT CLOSE ANYTHING ──────────────────────
// [stated] Brad: "never close if you pick outside", and then, for the
// read-only overlays too: "yes". This helper is how FOURTEEN overlays still
// closed on a backdrop click after v0.9.1790 said none did — and it is why no
// amount of searching for `e.target === ov` could ever have found them. The
// call sites do not mention the click target at all. They say
// `bindOverlayClose(ov, fn)`, and the checking happened in here.
//
// THE LESSON, and it cost three wrong answers to Brad: look for what a pattern
// MEANS, not for the characters you last saw it written in. A shared helper is
// exactly where a behaviour hides from a text search.
//
// It was "drag-safe backdrop close" (v0.9.702): a text-selection drag ending on
// the backdrop fires a click there, and that was closing edit panels, so it
// only closed when the press STARTED on the backdrop too. That care was real,
// and it is now unnecessary — the backdrop closes nothing at all, dragged or
// tapped, so the mousedown/touchstart tracking goes with it.
//
// The NAME and the signature stay, so fourteen call sites do not churn, and
// closeFn is still used: it is handed to BackStack, so the device Back button
// runs the overlay's own close and any cleanup in it still happens.
window.bindOverlayClose = function (ov, closeFn, opts) {
  if (!ov) return;
  if (window.rrDismissGuard) { window.rrDismissGuard(ov, closeFn, opts); return; }
  // app.js has not loaded yet (pre-auth). Swallow it here rather than leaving
  // the old behaviour in place as a fallback — a fallback to the bug is a bug.
  ov.addEventListener('click', function (e) {
    if (e.target === ov) { e.stopPropagation(); e.preventDefault(); }
  });
};
// v0.9.1054 (Brad: "it says April, it's July"). This is hand-written and had
// drifted three months.
//
// v0.9.1265: the note that used to sit here said it "moves with APP_VERSION now
// — same edit, every deploy", and nothing made that true. It was a description
// of an intention, and it drifted again the moment the month turned. That is
// the same shape as the audit findings this week: a comment asserting a
// property the code does not keep.
//
// So it is enforced now instead of described. §199h fails the gate when this
// month is not the current one, which means a deploy on the first of a month
// cannot go out until this one word is updated. A version stamp nobody trusts
// is worse than none — and the date sitting next to the version number is what
// makes the version number look untrustworthy.
const APP_DATE    = 'December 2026';

// ── varShortLabel — SINGLE SOURCE for short variation labels (v0.9.657) ──
// COTT Variation Details are verbatim multi-line sections that begin with a
// year line and ENGINE/TENDER (or A UNIT/B UNIT/NOTE) header lines; those make
// useless one-word labels. Skip year-only, wheel-arrangement-only, and known
// header-label lines, then use the first real content line. Lines like
// "1959 (closed cowcatcher)" are kept — the parenthetical is the distinguisher.
function varShortLabel(text, max) {
  max = max || 28;
  var t = String(text || '');
  if (!t) return '';
  var HDR = { 'ENGINE':1, 'TENDER':1, 'A UNIT':1, 'B UNIT':1, 'NOTE':1, 'NOTES':1,
    'TOP VIEW':1, 'BOTTOM VIEW':1, 'SIDE VIEW':1, 'INSIDE VIEW':1, 'FRONT VIEW':1,
    'BOXES':1, 'BOX INFORMATION':1, 'INFORMATION':1, 'DESCRIPTION':1, 'TOP & SIDES':1 };
  var lines = t.split('\n');
  var pick = '';
  for (var i = 0; i < lines.length; i++) {
    var ln = lines[i].trim();
    if (!ln) continue;
    var up = ln.toUpperCase().replace(/[.:]+$/, '').trim();
    if (HDR[up]) continue;                                              // header labels
    if (/^\d{4}(\s*[\u2013\u2014-]\s*\d{2,4})?\s*\??$/.test(ln)) continue; // "1948", "1955 – 1958"
    if (/^19\?\?$/.test(ln)) continue;                                // "19??"
    if (/^\d\s*[\u2013\u2014-]\s*\d(\s*[\u2013\u2014-]\s*\d)?$/.test(ln)) continue; // "2-6-4", "4 – 8 – 4"
    pick = ln; break;
  }
  if (!pick) pick = t.replace(/\s+/g, ' ').trim();                     // fallback
  return pick.length > max ? pick.substring(0, max) + '\u2026' : pick;
}


// ═══════════════════════════════════════════════════════════════
// DATA-CACHE STAMPS  (Session: stability pass 2026-06-23)
// These control whether RETURNING users keep their locally-cached
// catalog / personal data or drop it and re-download.
//   ⚠ BUMP the matching one BY HAND whenever the *shape* of that
//     cached data changes (new columns, changed cache structure).
//   ⚠ push.py does NOT auto-bump these. Do NOT bump for ordinary
//     code changes — that would make every user re-fetch the whole
//     catalog on each deploy.
//   • CATALOG_CACHE_VER  -> master / catalog / sets / companions
//   • PERSONAL_CACHE_VER -> personal "My Collection" cache
// (Read in app-data.js by _rrCatalogShapeCheck / _PERSONAL_CACHE_VER.)
// ═══════════════════════════════════════════════════════════════
const CATALOG_CACHE_VER  = '130';   // 2026-12-10 (kwnumbers): rows now carry KW # (Lionel PW - Items). v0.9.1935: rows now carry Also Sold As. v0.9.1873: rows now carry Delivery Status (MTH) — and since v1873 a bump marks every saved catalog stale (_rrCatalogShapeCheck)
const PERSONAL_CACHE_VER = 'pf2';   // v0.9.1843: section Types read through ephCanonType ("Other Lionel" → Memorabilia) — re-parse once

// v0.9.1873: the LAST master column the app reads, in ONE place (app-data.js's
// catalog read and Yardmaster's two whole-tab reads all use it). It was "AD"
// typed three times; Delivery Status landed IN column AD on the MTH G and S
// tabs, so the next column added there would have been silently dropped.
// Sheets returns only the columns that hold something, so reading wider costs
// nothing. Columns are read by their HEADER name, never by position.
const MASTER_READ_LAST_COL = 'AZ';

// ══ v0.9.1880 — A CATALOG ROW'S PERMANENT ID ═══════════════════════════════
// [stated] Brad: "yes" — CATALOG_ROW_ID_PLAN_2026-10-04, Step 2.
// The app used to remember which catalog row an owned item is by era + item
// number + variation (Master Key). On 655 links two or more DIFFERENT products
// share that (1,738 rows across the master — Pre-War No. 800 is both the
// 1904 2-7/8" motor car and the 1915 O-gauge boxcar, same blank variation),
// and the app always opened the first. A Row ID names ONE row, for good:
// the "Row ID" column, last on every item tab (Master Version 2.20); an owned
// item saves it as "Master Row ID" beside its Master Key.
//   • 10 characters from an alphabet with no look-alikes (no 0/O, no 1/I/L)
//   • random — no counter to keep, nothing positional; a row moved to another
//     tab keeps its ID; an ID is never given out twice
//   • unique across the WHOLE master — the master-list check flags a row with
//     none and any two alike (tools/master-audit/audit.js, rule row-id-*)
// Minted here and only here: the Office (yardmaster.js) for a row it files,
// the master edits (which lift this function) for the rows they write.
const RR_ROW_ID_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const RR_ROW_ID_LENGTH = 10;
function rrIsRowId(s) {
  s = String(s == null ? '' : s);
  if (s.length !== RR_ROW_ID_LENGTH) return false;
  for (var i = 0; i < s.length; i++) if (RR_ROW_ID_ALPHABET.indexOf(s.charAt(i)) < 0) return false;
  return true;
}
// `taken` (optional): a Set of IDs already in use — a clash draws again.
function rrNewRowId(taken) {
  var n = RR_ROW_ID_ALPHABET.length;
  for (var tries = 0; tries < 100; tries++) {
    var bytes = null;
    try {
      var c = (typeof crypto !== 'undefined' && crypto && crypto.getRandomValues) ? crypto : null;
      if (c) { bytes = new Uint8Array(RR_ROW_ID_LENGTH * 2); c.getRandomValues(bytes); }
    } catch (e) { bytes = null; }
    var id = '';
    for (var i = 0; i < RR_ROW_ID_LENGTH; i++) {
      var r = bytes ? ((bytes[2 * i] << 8) | bytes[2 * i + 1]) : Math.floor(Math.random() * 65536);
      id += RR_ROW_ID_ALPHABET.charAt(r % n);
    }
    if (!taken || !taken.has(id)) return id;
  }
  throw new Error('rrNewRowId: could not draw a free ID');
}
if (typeof window !== 'undefined') { window.rrIsRowId = rrIsRowId; window.rrNewRowId = rrNewRowId; }

// ═══════════════════════════════════════════════════════════════
// SIGN-OUT — what survives, and nothing else
// (v0.9.1270, audit R11)
//
// Sign-out used to name the things it cleared: nine removeItem calls,
// added one at a time as each leak was noticed. By the time it was
// audited it was missing about thirty-five account-scoped keys —
// including both consent flags, the queue of unsent edits, the counter
// that mints inventory IDs, and a key added the same day by the audit
// that was writing this list. A list of things to remember is a list
// that gets forgotten; the only question is when.
//
// So the rule is inverted. This is the allowlist: everything here
// survives sign-out, EVERYTHING ELSE IS CLEARED. A new feature whose
// storage nobody classifies gets cleared — wrong, but harmlessly wrong,
// and in the one direction that cannot leak one person's data to the
// next person at the same browser.
//
// To be on this list a key must clear BOTH bars:
//   1. it holds no account data and no pointer to account data, and
//   2. losing it on every sign-out would be a real annoyance.
// "It seemed a shame to lose it" is not the second bar. When in doubt,
// leave it off — the cost of a wrong omission is re-typing a setting.
//
// NOT here on purpose:
//   • lv_location_enabled — the toggle survives but lv_saved_locations
//     (the actual locations) is account data and goes, which would ask
//     the next person to pick from an empty list.
//   • the catalog / master / set caches — shared reference data, no
//     leak, but keeping them needs prefix rules and prefix rules are
//     how an allowlist rots. Cost is a re-download on next sign-in.
//   • every "you have already seen this" flag — a new person at this
//     browser should get the tour.
// ═══════════════════════════════════════════════════════════════
// v0.9.2015: how long first-run setup waits for a signed-in account's own
// settings to arrive before deciding it is new (they say whether it already
// finished setup on another device). A failed or offline pull ends the wait.
const RR_SETUP_PREFS_WAIT_MS = 8000;
if (typeof window !== 'undefined') window.RR_SETUP_PREFS_WAIT_MS = RR_SETUP_PREFS_WAIT_MS;

const SIGNOUT_KEEP_KEYS = [
  // Appearance and accessibility — this browser's look, not anyone's data.
  'lv_theme',
  'lv_skin_custom',        // the custom palette lv_theme:'custom' points at
  'lv_font_scale',
  // This browser was let into the beta. Re-typing the code on every
  // sign-out would punish the testers for testing.
  'lv_beta_verified',
  // Preferences that are settings, not content.
  'lv_page_size',
  'lv_default_cond',
  // Dismissed nags. Re-nagging someone who already said "got it" is rude.
  // v0.9.1793: the welcome sequence is one of these, and was not on the list.
  // It is safe to keep ONLY because it now records WHICH account finished it
  // (rrAccountFingerprint) — a different person signing in on this machine
  // still gets the full sequence. [stated] Brad: "it starts me completely
  // over... it should just go straight to the apps dashboard page."
  'lv_onboarded',
  // v0.9.1893: the "Scanning and photo ID" card the first Add an Item shows —
  // same per-account fingerprint scheme as lv_onboarded (app-misc.js).
  'lv_ai_usage_seen',
  'rr_sub_open_v1',     // v0.9.1900: accounts this device last saw OPEN (no 'Opening' cover for them)
  'lv_ios_hint_dismissed',
  'rr_orient_tip_off',
  // 2026-11-24 (referrals): the partner link THIS BROWSER followed ({ src, at,
  // ts }) — a word and a time, nobody's data. A new member who signs in on a
  // browser that held another account must not lose it before the sign-in
  // check carries it (independent review, minor 5). The relay still refuses an
  // existing member, so a kept note can never credit one.
  'rr_from',
  // Brad's diagnostics switch — already documented as per-device (see
  // rrDiagnostics above). Clearing it would silently take his tools away.
  'rr_diag'
];

// Same bars, for families of keys that genuinely share a shape.
// Keep this list near-empty: a prefix is a standing invitation for a
// future account-scoped key to inherit an exemption nobody meant to give it.
const SIGNOUT_KEEP_PREFIXES = [
  'lv_def_'                // lv_def_allOriginal / hasBox / hasIS / isError / masterBox
];

function rrSignOutKeeps(key) {
  if (typeof key !== 'string') return false;
  if (SIGNOUT_KEEP_KEYS.indexOf(key) !== -1) return true;
  for (var i = 0; i < SIGNOUT_KEEP_PREFIXES.length; i++) {
    if (key.indexOf(SIGNOUT_KEEP_PREFIXES[i]) === 0) return true;
  }
  return false;
}

// Clears every stored key except the allowlist. Returns the names it
// removed (the caller logs them; nothing else depends on the value).
//
// Two passes on purpose: removeItem() re-indexes localStorage, so
// removing while walking localStorage.key(i) skips the key that slides
// into the freed slot. That bug leaves a survivor at random and is
// nearly impossible to see by hand — §220 tests for it by name.
function rrClearAccountStorage() {
  var doomed = [];
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k !== null && !rrSignOutKeeps(k)) doomed.push(k);
    }
  } catch (e) { return []; }
  var removed = [];
  doomed.forEach(function (k) {
    try { localStorage.removeItem(k); removed.push(k); } catch (e) {}
  });
  return removed;
}

if (typeof window !== 'undefined') {
  window.SIGNOUT_KEEP_KEYS = SIGNOUT_KEEP_KEYS;
  window.SIGNOUT_KEEP_PREFIXES = SIGNOUT_KEEP_PREFIXES;
  window.rrSignOutKeeps = rrSignOutKeeps;
  window.rrClearAccountStorage = rrClearAccountStorage;
}

// ── SHEET GONE (sheetgone, 2026-11-28) ─────────────────────────────────
// [stated] Brad 2026-11-28 13:21 CT "yes" (plan) → 13:23 CT "yes" (build).
// Customer Cyg Van deleted the Rail Roster folder and sheet from his Drive;
// the app kept using the sheet id this device remembered and said "Nothing is
// lost — it lives safely in your Google Sheet" with a Retry that could never
// work. PLAN_2026-11-28_SHEET_GONE.md. The words live here; the check is
// drive.js rrSheetStatus, the screens app-data.js rrSheetGoneCheck.
const RR_SHEET_GONE = {
  driveTrashUrl: 'https://drive.google.com/drive/trash',
  trashTitle:  'Your collection sheet is in the Google Drive trash',
  trashBody:   'Your Rail Roster collection sheet has been moved to the trash in your Google Drive. Restore it there and your collection comes back just as it was. Google empties the trash on its own after 30 days, so do it soon.',
  trashOpen:   'Open Google Drive trash',
  trashRetry:  'I restored it — try again',
  goneTitle:   'We can’t find your collection sheet',
  goneBody:    'The collection sheet this device remembers is no longer in your Google Drive.<br><br>If you deleted it on purpose, you can start a new, empty collection.<br><br><b>If you didn’t delete it, don’t start over</b> — tap Get help and we’ll find it with you.',
  goneOwnerBody: 'The collection sheet this device remembers is no longer in your Google Drive. On an owner account the app never starts over — tap Get help.',
  goneStart:   'Start a new collection',
  goneHelp:    'Get help',
  notNow:      'Not now',
  confirmTitle: 'Start a new collection?',
  confirmBody: 'This makes a new, empty collection sheet in your Google Drive. Nothing is deleted — if your old sheet turns up, it is untouched.',
  confirmOk:   'Start a new collection',
  confirmNo:   'Go back',
  working:     'Setting up your new collection…',
  changed:     'Your old sheet answered again, so nothing was changed. Try opening the app again.',
  failed:      'The new collection couldn’t be made. Nothing was deleted — open the app again, or tell us with Report a problem.',
  done:        '✓ Your new collection is ready',
  // before starting over, the old sheet's id is kept under this name on the
  // device (and as replacedSheetId in the Drive settings file) — never read by
  // the app; for Get help / support
  keptIdKey:    'lv_personal_id_replaced',
  // trashfolder (2026-11-29, PLAN_2026-11-29_TRASH_NO_SECOND_FOLDER.md): while the
  // home sheet is in the trash or gone, the folder set-up makes nothing — said
  // once per session when something (a photo, a backup) needed the folders.
  heldNoFolders: 'Your Rail Roster folder is in the Google Drive trash (or was deleted). Nothing new was saved to Drive — restore the folder from the trash, open the app again, then try once more.',
};
if (typeof window !== 'undefined') window.RR_SHEET_GONE = RR_SHEET_GONE;

// ═══════════════════════════════════════════════════════════════════
// ROAD_TYPEAHEAD_CONFIG — behavior for the type-to-filter overlay used
// on the wizard step-1 Type/Road dropdowns (and any future <select>).
// Tune behavior in ONE place:
//   minChars     — require N chars before filtering (0 = show on focus)
//   maxResults   — cap rows rendered per query (safety for long lists)
//   matchMode    — 'starts-then-contains' or 'contains'
//   placeholder  — default prompt text in the overlay input
//   anyLabel     — fallback label if the select has no "(any)" option
//   noMatchText  — text shown when no roads match the current filter
// ═══════════════════════════════════════════════════════════════════
window.ROAD_TYPEAHEAD_CONFIG = {
  minChars:    0,
  maxResults:  100,
  matchMode:   'starts-then-contains',
  placeholder: 'Type to filter…',
  anyLabel:    '(any)',
  noMatchText: 'No matches — clear to see all',
};

// ── Master catalog sheet ID (read-only, shared across all users) ──
const MASTER_SHEET_ID = '1Y9-cg8C1CkIqy0RQ66DfP7fmGrE3IGBpyJbtdfYx8q0';
// v0.9.1818 (startup): a cached catalog is re-downloaded from the sheet when the
// Master Version changed (v1801 zeroes its stamp) OR its stamp is older than
// this many days — the safety net for an edit made without a version row.
// Before this, every start re-downloaded all 44 catalogs (28 requests, ~12 s,
// seven reindex+repaint freezes) whether anything had changed or not.
const CATALOG_REFRESH_MAX_AGE_DAYS = 7;
// v0.9.1896: the master tab listing every sheet of Lionel's postwar service
// manual (one row per sheet; Scan link = our scan on the master's Drive).
// Maintenance reads it on demand for Lionel postwar items. The name lives HERE
// only — maintenance.js and the tests read this constant.
// 2026-11-07 (onerow) — THE words that say a catalog row is NOT the thing itself
// (app-data.js rrRowKind reads ONLY this). Measured on the master 2026-11-07:
// item tabs carry Promotional, Paper, Catalog, Sales Material (109), Memorabilia
// (419), Ephemera (89), Manual (87), Magazine, Record, Certificate, Newsletter,
// Packet (109), Separate Sale (35) and Part rows; "Instruction Car" (MPC
// 6-36834) is a real car, so `item` is asked first. Word edges keep "Boxcar",
// "Partial" and friends out.
const RR_ROW_KIND_WORDS = {
  set:   { type: /\bset\b/i, tab: /\bsets?\b/i },
  item:  /\binstruction\s+car\b/i,
  paper: { type: /\b(promo|promotional|paper|catalogs?|display|displays|instruction\s+sheets?|sales\s+material|memorabilia|ephemera|manuals?|magazines?|records?|certificates?|newsletters?|box|boxes)\b/i,
           tab:  /\b(boxes|paper|catalogs|instruction\s+sheets)\b/i },
  part:  { type: /\b(packets?|separate\s+sale|parts?)\b/i, tab: /\bparts\b/i }
};
if (typeof window !== 'undefined') window.RR_ROW_KIND_WORDS = RR_ROW_KIND_WORDS;
// 2026-11-07 ([stated] Brad: "Dim the screen behind the Parts diagrams pop-up
// much more — too cluttered"): how dark the screen behind the Parts diagrams
// pop-up goes (0 = clear, 1 = black). Every other pop-up keeps 0.6. ONE setting.
const RR_DIAGRAMS_DIM = 0.88;
if (typeof window !== 'undefined') window.RR_DIAGRAMS_DIM = RR_DIAGRAMS_DIM;
// 2026-11-07 (onerow): Trainz diagram pages whose title reads like postwar but
// whose PAGE sells modern Lionel products ("Lionel 6-6427 …") — read from all
// 715 pages on 2026-11-07. The weekly crawl now writes these numbers into each
// entry's `m` (Task38_crawl/weekly/trainz_diagrams_live.py); this table answers
// for a list that has no `m` yet (the built-in list, an older weekly list).
// page name → the numbers on it that are MODERN Lionel. Never a store, never a guess.
const RR_TRAINZ_MODERN_PAGES = {
  'lionel-6427-6426-6428-parts-list-and-explode-view-parts-diagram': '6427|6426|6428',
  'lionel-6420-6427-6426-6428-parts-list-and-explode-view-parts-diagram': '6420|6427|6426|6428',   // the page lists 6-6420 too
  'lionel-6700-parts-list-and-explode-view-parts-diagram': '6700',
  'lionel-2323-2129-parts-list-and-explode-view-parts-diagram': '2323|2129',
  'lionel-2324-parts-list-and-explode-view-parts-diagram': '2324',
  'lionel-8355-parts-list-and-explode-view-parts-diagram': '8355',
  'lionel-58-8400-8459-parts-list-and-explode-view-parts-diagram': '8459'
};
if (typeof window !== 'undefined') window.RR_TRAINZ_MODERN_PAGES = RR_TRAINZ_MODERN_PAGES;
const SERVICE_MANUAL_TAB = 'Lionel PW - Service Manual';
if (typeof window !== 'undefined') window.SERVICE_MANUAL_TAB = SERVICE_MANUAL_TAB;

// ── Admin config ──
// The address every "contact us" path hands to a user: Send Feedback in
// Preferences, "Don't have a code?" on the beta gate, "Still stuck?" on the
// sign-in help, the contact button on the info page, and the tutorial.
// It was admin@therailroster.com, which had NO MAILBOX behind it —
// therailroster.com is a secondary domain, so an address only exists once a
// user or alias is created for it, and admin@ never was. All five paths
// bounced with "Address not found". Caught by Brad testing on 26 July 2026.
// support@ is a real user account, so this reaches a person.
const ADMIN_EMAIL  = 'support@therailroster.com';

// ── OWNER EMAILS — SINGLE SOURCE OF TRUTH (v0.9.1697, Session 93) ──────
// The two addresses that see the owner-only suite: the Yardmaster's Office
// (yardmaster.js), and the Maintenance panel / Workbench / Parts Bin /
// My Manuals (maintenance.js), with the stock-photo tools riding on the
// maintenance gate (stock-photos.js).
//
// This list used to be typed out separately in BOTH yardmaster.js and
// maintenance.js. Two copies of one list is exactly the trip hazard the
// stability rules warn about — edit one, forget the other, and the app
// disagrees with itself about who you are. It lives here now. Both files
// keep a hardcoded fallback copy so a late-loading config.js can never lock
// Brad out of his own console; that fallback is a seatbelt, not a second
// source of truth. THIS is the list to edit.
const RR_OWNER_EMAILS = ['bhale@ipd-llc.com', 'support@therailroster.com'];
// v0.9.1952 (Brad: "yes" to an "Allow master edits" button): the accounts that
// may ask Google for the FULL Sheets permission from Preferences → Owner tools,
// so master-catalog fixes can be written. support@ (the demo account) is an
// owner but never edits the master, so it is not on this list.
const RR_MASTER_EDITOR_EMAILS = ['bhale@ipd-llc.com'];

// ── GOOGLE LENS HAND-OFF (v0.9.1911) ─────────────────────────────────────
// Brad, 2026-10-10: Lens took ~35 s on his phone — "sending your photo" for
// ~10 s, the Photo ID screen for ~15 s, a white screen ~10 s. The photo went
// to Drive at full size (up to 2200 px, JPEG 0.9); Lens fetches it back by
// link, so every byte crossed the phone's connection AND Google's. Lens reads
// a box end fine at 1600 px. The "Sending" screen also closed itself after a
// fixed 15 s while the upload was still going.
//   PHOTO_MAX_SIDE / PHOTO_QUALITY  the copy sent to Lens (the photo kept in
//                                    the collection is never touched)
//   SHRINK_OVER_BYTES               a photo already this small goes as is
//   COVER_MAX_MS                    the "Sending" screen's safety limit — it
//                                    normally closes when Google opens
//   CELL_*  v0.9.1913 — on cellular (Brad's phone: 199 KB took 36 s to send;
//           on Wi-Fi 107 KB took 1.3 s) a smaller copy, about a third of the
//           bytes. Wi-Fi keeps the sharper copy.
//   READY_*  v0.9.1942 — Lens fetches Drive's PREVIEW of the copy, and Drive
//           makes that preview a few seconds after the upload: Brad's first
//           Lens search arrived empty ("your message was empty or cut off"),
//           the retry (same copy, seconds later) worked. The app now asks Drive
//           every READY_POLL_MS whether the preview exists and opens Lens when it
//           does — or after READY_MAX_MS regardless (today's behaviour).
const RR_LENS = { PHOTO_MAX_SIDE: 1600, PHOTO_QUALITY: 0.85, SHRINK_OVER_BYTES: 350000, COVER_MAX_MS: 90000,
                  CELL_MAX_SIDE: 1024, CELL_QUALITY: 0.72, CELL_SHRINK_OVER_BYTES: 60000,
                  READY_POLL_MS: 500, READY_MAX_MS: 10000 };

// ── CRAWL RESULTS FILE (v0.9.1917) ───────────────────────────────────────
// The scheduled crawls' one door into the Yardmaster's review queue. A crawl
// writes its new items as ONE JSON file (this format), saves it in the PC's
// Task38_crawl\crawl_inbox folder, and loads it through the Office's
// "Load a crawl results file" box. ONE definition, read by yardmaster.js.
//   FORMAT       the file's "format" value — a file without it is refused
//   BATCH_ID_RE  a batch id: CB- then capitals, digits and dashes
//                (e.g. CB-ATLAS-20261012). A batch id loads ONCE — loading the
//                same file again is refused as "already loaded", nothing written
//   ACTIONS      what a crawl row may propose: 'add' (a new catalog row) or
//                'barcode' (a UPC pairing). Never both in one file — the
//                Office commits them by different paths.
//   MAX_ROWS / MAX_BYTES  a sane ceiling (the Marklin pull was 7,238 rows)
const RR_CRAWL_FILE = { FORMAT: 'rr-crawl-batch-1', BATCH_ID_RE: /^CB-[A-Z0-9][A-Z0-9-]{2,60}$/,
                        ACTIONS: ['add', 'barcode'], MAX_ROWS: 20000, MAX_BYTES: 10 * 1024 * 1024 };

// ── REVIEW-QUEUE FLAGS: NOTES vs CHECKS (v0.9.1712, Session 95) ──────────
// Brad, on the Yardmaster's review queue: "when it says 'maker still lists
// it — may not be retired', why does this matter? … If I google it and it
// shows up as a real item, it should be in the list. If it doesn't show up
// or there are multiple things it could be, then yes I want to flag it."
//
// The retired-maker sweeps were hunting for things a maker STOPPED selling,
// so their researchers wrote "maker still lists it" and "EU market item" as
// warnings about the RETIRED label — never as doubts that the item is real.
// The Kato feed says "Kato still sells it" on 1,592 of 2,640 rows. Every one
// of those is a real product on the maker's own site, and the queue was
// painting them red and keeping them out of "Approve all clean".
//
// So a flag is now one of two kinds:
//   NOTE  — information about a real item (still sold, EU market, no photo,
//           no price, filed to a default tab, type guessed…). Shown in grey,
//           COUNTS AS CLEAN. "Approve all clean" takes it.
//   CHECK — "I could not confirm this exists, or what it is" (inferred, no
//           record, needs a tab / a number, UPC looks wrong, duplicate…).
//           Shown in red, stays in the Flagged tab for Brad's eyes.
//
// The rule, in order: an empty flag is neither. A flag that asks for eyes
// ("check", "verify", "?") is a CHECK whatever else it says. A flag whose
// every ';'-separated part starts with one of the NOTE phrases below (or
// with "note:", the convention crawl briefs should use from now on) is a
// NOTE (the phrase may sit anywhere in the part — "Kato lists it under BOTH
// N and HO", "Greenberg 9th ed. — replaces a retail-listing row"). Anything
// else — including a phrase this list has never seen — is a CHECK, because
// an unknown flag deserves a look, not a free pass.
//
// THIS is the list to edit when a sweep invents a new informational phrase.
const RR_FLAG_NOTES = [
  'note:',
  'maker still lists it',
  'eu market item',
  'still sells it',                 // "Kato still sells it"
  'no photo on site',
  'no price shown',
  'filed to kato n',                // "filed to Kato N" / "… by default"
  'lists it under both n and ho',   // "Kato lists it under BOTH N and HO — works with either"
  'no category on the site',        // "… — filed as a part"
  '009 narrow gauge',
  'type guessed',                   // Marx / AF Greenberg batches
  'replaces a'                      // "…replaces a 2026-07-28 retail-listing row"
];

function rrFlagKind(flag) {
  var f = String(flag == null ? '' : flag).trim();
  if (!f) return '';
  var lower = f.toLowerCase();
  if (/\bcheck\b|\bverify\b|\?/.test(lower)) return 'check';
  var parts = lower.split(';').map(function (x) { return x.trim(); }).filter(Boolean);
  var allNotes = parts.length > 0 && parts.every(function (part) {
    for (var i = 0; i < RR_FLAG_NOTES.length; i++) {
      if (part.indexOf(RR_FLAG_NOTES[i]) >= 0) return true;
    }
    return false;
  });
  return allNotes ? 'note' : 'check';
}

// ── COMMUNITY PRE-SORT (v0.9.1714, Session 96) ───────────────────────────
// Brad: "the Community submissions batch … is the only queue I have to work
// by hand — it mixes real trains we lack with junk (model airplanes, cars).
// Propose a pre-sort so the obvious junk is flagged as a CHECK and the
// obvious trains are clean." Measured on the 2026-09-11 batch (1,559 rows):
// 565 duplicates, 78 from diecast-vehicle makers, ~60 vehicle/aircraft
// descriptions, 37 books/paper, 25 track/scenery, 30 empty box records.
//
// THESE are the lists to edit. Every reason below is a CHECK (rrFlagKind
// treats any phrase not in RR_FLAG_NOTES as one), so a row it catches always
// gets Brad's eyes — nothing here rejects by itself; the per-flag strip
// rejects a whole reason in one tap. A train word in the description
// ("flatcar with tractor", "Boeing airplane parts car") protects a row from
// the vehicle / paper / track rules. Makers compare lowercase, after
// RR_MAKER_ALIASES.
const RR_NOT_TRAIN_MAKERS = [            // diecast vehicles, farm toys, planes — never trains
  'first gear', 'die-cast masters', 'diecast masters', 'ertl', 'norscot', 'spec cast', 'speccast',
  'tonkin', 'trucks n’stuff (tonkin)', 'trucks n\'stuff (tonkin)', 'sword models', 'yat ming',
  'cararama', 'corgi', 'gearbox toys', 'luxury diecast', 'first response replicas',
  'tk collectibils', 'tk collectibles', 'imprint specialty co', 'motor max', 'motormax',
  'american truck series', 'k-line kruisers', 'hyundai', 'greenlight', 'matchbox', 'hot wheels',
  'maisto', 'bburago', 'franklin mint', 'danbury mint', 'johnny lightning', 'auto world',
  'racing champions', 'jada', 'welly', 'solido', 'minichamps', 'autoart', 'kyosho', 'nzg', 'conrad'
];
const RR_OTHER_O_BRANDS = [               // small O-gauge makers and custom-run dealers → ERA 'other_o'
  'rgs', 'trotta’s trains', 'trotta\'s trains', 'trottas trains', 'right-of-way industries',
  'right of way industries', 'big-rugged loco', 'big rugged loco', 'phoenix rail ways',
  'phoenix railways', 'industrial rail', 'frank’s roundhouse', 'frank\'s roundhouse',
  'newbraugh brothers', 'o-line reproductions', 'kmt', 'kusan', 'crown model products',
  'red caboose', 'pecos river brass', 'sunset models', 'lionel by trotta' ];
const RR_MAKER_ALIASES = {                // spelling on the submission → the maker ERAS knows
  'k-line by lionel': 'k-line', 'k line': 'k-line', 'kline': 'k-line',
  'williams by bachmann': 'williams', 'williams electric trains': 'williams',
  'märklín': 'marklin', 'märklin': 'marklin', 'marklín': 'marklin', 'maerklin': 'marklin',
  'mth electric trains': 'mth', 'm.t.h.': 'mth', 'lionel llc': 'lionel', 'lionel corporation': 'lionel',
  'lionel trains': 'lionel', 'american flyer': 'a.c. gilbert', 'a. c. gilbert': 'a.c. gilbert',
  'atlas o': 'atlas', 'atlas model railroad': 'atlas', 'weaver models': 'weaver', 'rmt (ready made toys)': 'rmt',
  'ready made toys': 'rmt', 'menards inc': 'menards', '3rd rail division of sunset models': '3rd rail',
  'usa trains': 'usa trains', 'lgb of america': 'lgb', 'aristocraft': 'aristo-craft', 'aristo craft': 'aristo-craft',
  'ross': 'ross custom switches', 'ross switches': 'ross custom switches',   // rosstab
  'gar graves': 'gargraves', 'gargraves trackage': 'gargraves',                // rosstab: GarGraves
  'bluford': 'bluford shops', 'athearn roundhouse': 'roundhouse',               // sixtabs (2026-11-15)
  'blma models': 'blma', 'a.h.m.': 'ahm', 'associated hobby manufacturers': 'ahm',   // blmaahm (2026-11-25)
  // hotabs (2026-11-29): the ten HO tabs from Trainz (Cyg Van / Tony's makers)
  'inter mountain': 'intermountain', 'intermountain railway': 'intermountain', 'intermountain railway company': 'intermountain',
  'international hobby corp': 'ihc', 'international hobby corp.': 'ihc', 'international hobby corporation': 'ihc',
  'branchline trains': 'branchline', 'stewart hobbies': 'stewart', 'tichy train group': 'tichy',
  'red caboose inc': 'red caboose', 'red caboose inc.': 'red caboose', 'bowser manufacturing': 'bowser',
  // hotabs2 (2026-12-01): the eight HO tabs for the biggest Trainz makers (groups 2 + 3)
  'wm. k. walthers': 'walthers', 'wm k walthers': 'walthers', 'walthers mainline': 'walthers', 'walthers cornerstone': 'walthers',
  'athearn trains': 'athearn', 'athearn genesis': 'athearn', 'athearn rtr': 'athearn',
  'broadway limited imports': 'broadway limited', 'bli': 'broadway limited',
  'rapido trains': 'rapido', 'rapido trains inc': 'rapido', 'rapido trains inc.': 'rapido',
  'mdc': 'roundhouse', 'mdc roundhouse': 'roundhouse', 'model die casting': 'roundhouse',
  'preiser kg': 'preiser', 'faller gmbh': 'faller', 'concor': 'con-cor', 'con cor': 'con-cor', 'con-cor international': 'con-cor'
};
// Words are matched whole (word boundaries), case-insensitive. Keep them lowercase.
const RR_PRESORT_WORDS = {
  train: [ 'boxcar', 'box car', 'flatcar', 'flat car', 'reefer', 'hopper', 'gondola', 'caboose', 'tank car', 'tanker', 'vat car',
           'coach', 'passenger', 'observation', 'dome', 'baggage', 'rpo', 'pullman', 'sleeper', 'diner', 'dining car',
           'locomotive', 'loco', 'engine', 'diesel', 'steam', 'electric', 'switcher', 'f3', 'f7', 'e7', 'e8', 'fa', 'fb',
           'pa', 'pb', 'gp7', 'gp9', 'gp20', 'gp30', 'gp35', 'gp38', 'gp40', 'sd40', 'sd45', 'sd70', 'rs1', 'rs-1', 'rs3',
           'rs-3', 'rs11', 'gg1', 'alco', 'emd', 'mint car', 'crane car', 'stock car', 'auto carrier', 'maxi stack',
           'maxi-stack', 'stack car', 'well car', 'container car', 'searchlight', 'dump car', 'log car', 'ore car',
           'covered hopper', 'vista dome', 'combine', 'a unit', 'b unit', 'a-unit', 'b-unit', 'aa set', 'aba set',
           'dummy', 'powered', 'train', 'freight', 'railway', 'railroad', 'tender', 'trolley', 'handcar', 'hand car',
           'rail car', 'railcar', 'express car', 'mail car', 'cabin car', 'bay window', 'cupola', 'banquet car',
           'convention car', 'parts car', 'display car', 'circus car', 'sound car', 'operating', 'aquarium car',
           'milk car', 'ice car', 'wood side', 'woodside', 'double door', 'single door', 'plug door', 'depressed center',
           'bulkhead', 'centerbeam', 'autorack', 'auto rack', 'piggyback', 'tofc', 'trailer car', 'transfer caboose',
           'work caboose', 'boom car', 'derrick', 'snowplow', 'rotary', 'inspection car', 'speeder', 'motorized' ],
  vehicle: [ 'excavator', 'dozer', 'bulldozer', 'loader', 'backhoe', 'grader', 'skid steer', 'tractor', 'harvester',
             'farm toy', 'truck', 'semi', 'trailer', 'pickup', 'pick up', 'van', 'helicopter', 'airplane', 'aircraft',
             'plane', 'planes', 'jet', 'bomber', 'fighter', 'humvee', 'jeep', 'corvette', 'mustang', 'shelby', 'camaro',
             'ford', 'chevy', 'chevrolet', 'dodge', 'pontiac', 'cadillac', 'porsche', 'mercedes', 'mercedes-benz', 'bmw',
             'audi', 'volkswagen', 'vw', 'hyundai', 'toyota', 'honda', 'harley', 'motorcycle', 'bus', 'fire engine',
             'fire truck', 'ambulance', 'police car', 'taxi', 'limousine', 'convertible', 'coupe', 'sedan', 'roadster',
             'cabrio', 'peterbilt', 'kenworth', 'freightliner', 'mack', 'caterpillar', 'komatsu', 'john deere', 'case ih',
             'crawler', 'dragline', 'forklift', 'day cab', 'wrecker', 'tow truck', 'dump truck', 'cement mixer' ],
  paper: [ 'book', 'books', 'guide', 'vol', 'volume', 'greenberg', 'greenbergs', 'catalog', 'catalogs', 'catalogue',
           'dvd', 'video', 'magazine', 'manual', 'history of', 'atlas of', 'projects for', 'animations for', 'calendar',
           'poster', 'print', 'drawing', 'dwg', 'brochure', 'promo', 'banner', 'shirt', 't-shirt', 'hat', 'mug', 'pin',
           'watch', 'puzzle', 'mockup', 'mock-up', 'page', 'advertising', 'collectors guide', 'price guide', 'abacus',
           'ornament', 'lapel', 'patch', 'decal', 'sticker' ],
  track: [ 'track', 'tracks', 'switch', 'switches', 'curve', 'straight', 'roadbed', 'fastrack', 'fast track',
           'transformer', 'power supply', 'powerhouse', 'controller', 'remote', 'lockon', 'lock-on', 'bumper',
           'figure pack', 'figure', 'figures', 'figurine', 'people', 'greenery', 'tree', 'trees', 'ballast', 'scenery',
           'smoke fluid', 'lubricant', 'grease', 'bulb', 'bulbs', 'screws', 'pkgs', 'turnout', 'crossing', 'uncoupler',
           'wire', 'erect-a-wire', 'billboard', 'neon', 'track cleaner', 'rail cleaner', 'cleaning car' ]
};
function rrMakerNorm(mfr) {
  var m = String(mfr == null ? '' : mfr).trim().toLowerCase().replace(/\s+/g, ' ');
  return (RR_MAKER_ALIASES[m] || m);
}
// ══ v0.9.2053 — THE ONE MAKER-NAME RULE ══════════════════════════════════════
// Mike's MTH audit (2026-10-29): the reader wrote the maker as "M.T.H.", "Mike's
// Train House", "RailKing" or "Premier", the Photo Inbox's own maker check said
// "a different brand", and the add became a hand-made entry announcing that
// 20-20169-3 "isn't in the catalog". The app had THREE maker-name rules — the
// aliases above, the Google Photo ID cleaner (wizard-photos.js) and the inbox's
// first-word check (photo-inbox.js) — and each knew different spellings. This is
// the one list now; all three ask it.
//   [the words that name the maker, its key (what two names compare on), the
//    name shown]. ORDER MATTERS — the first match wins, so "Williams by
//    Bachmann" is Williams and "K-Line by Lionel" is K-Line. The first thirteen
//    are the Photo ID cleaner's list as it was, in its order.
const RR_MAKER_WORDS = [
  [/american\s+flyer|a\.\s?c\.\s?gilbert/i, 'american flyer', 'American Flyer'],
  [/m\.\s?t\.\s?h|\bmth\b|mike'?s\s+train\s+house|tinplate\s+traditions|rail\s?king\b/i, 'mth', 'MTH'],
  [/\batlas\b/i, 'atlas', 'Atlas O'],
  [/k[\s\-]?line\b/i, 'k-line', 'K-Line'],
  [/\blionel\b/i, 'lionel', 'Lionel'],
  [/\bweaver\b|quality\s+craft|bev-?bel/i, 'weaver', 'Weaver'],
  [/\bwilliams\b/i, 'williams', 'Williams'],
  [/\bmarx\b/i, 'marx', 'Marx'],
  [/\brmt\b|ready\s*made\s*toys/i, 'rmt', 'RMT'],
  [/\bmenards\b/i, 'menards', 'Menards'],
  [/\b3rd\s*rail\b|sunset\s+models|golden\s+gate\s+depot/i, '3rd rail', '3rd Rail'],
  [/\busa\s*trains\b|charles\s+ro/i, 'usa trains', 'USA Trains'],
  [/\blgb\b|lehmann/i, 'lgb', 'LGB'],
  // the other makers the catalog has eras for
  [/\bbachmann\b/i, 'bachmann', 'Bachmann'],
  [/m[aä]rkl[ií]n|maerklin/i, 'marklin', 'Marklin'],
  [/\bkato\b/i, 'kato', 'Kato'],
  [/micro[\s\-]?trains/i, 'micro-trains', 'Micro-Trains'],
  [/american\s+models/i, 'american models', 'American Models'],
  [/s[\s\-]?helper/i, 's-helper service', 'S-Helper Service'],
  [/t[\s\-]?reproductions/i, 't-reproductions', 'T-Reproductions'],
  [/aristo[\s\-]?craft/i, 'aristo-craft', 'Aristo-Craft'],
  [/\baccucraft\b/i, 'accucraft', 'Accucraft'],
  // rosstab (2026-11-05): "Ross" alone only when it IS the whole maker field — inside a
  // longer text (a photo read's whole answer) it needs "Ross Custom" or "Ross Switches",
  // so a road or person named Ross never reads as the maker.
  [/^\s*ross\s*$|\bross\s+custom\b|\bross\s+switch(?:es)?\b/i, 'ross custom switches', 'Ross Custom Switches'],
  [/\bgar[\s\-]?graves\b/i, 'gargraves', 'GarGraves'],   // rosstab: GarGraves Trackage
  // sixtabs (2026-11-15): Bluford Shops; Roundhouse only when it IS the whole maker field or
  // reads "Athearn Roundhouse" / "Roundhouse HO" / "RND" — "roundhouse" alone is also a
  // building (Atlas's 3-stall roundhouse kit) and part of "Frank's Roundhouse" (Other O).
  // Review (2026-11-15): "Roundhouse HO" / "Roundhouse RND…" count only at the START of the
  // text (MDC Roundhouse is the same brand) — so "Frank's Roundhouse HO" and "Walthers
  // Cornerstone Roundhouse HO Scale Kit" do not; "RND1166" (no dash) counts too.
  [/\bbluford\b/i, 'bluford shops', 'Bluford Shops'],
  [/^\s*(?:mdc\s+)?roundhouse\s*$|\bathearn[\s\-\/]+roundhouse\b|^\s*(?:mdc\s+)?roundhouse\s+(?:ho\b|rnd)/i, 'roundhouse', 'Roundhouse'],
  // blmaahm (2026-11-25): BLMA (BLMA Models) and AHM (Associated Hobby Manufacturers, written
  // "A.H.M." on its boxes). Whole words only, so a word that merely contains the
  // letters ("ahmed", "blmax") never reads as either maker.
  [/\bblma\b/i, 'blma', 'BLMA'],
  [/\bahm\b|(?:^|[^a-z])a\.\s?h\.\s?m\.|\bassociated\s+hobby\s+manufacturers\b/i, 'ahm', 'AHM'],
  // hotabs (2026-11-29): the ten HO tabs from Trainz (Cyg Van / Tony's makers). Whole
  // words only. Three are also ordinary words, so they count only when they ARE the
  // whole maker field or stand in the maker's own name (the Ross rule): "red caboose"
  // (any red caboose), "stewart" (a person or a road) and "branch line" (a kind of
  // railroad) — "Branchline" as ONE word is the maker, two words never are.
  [/\bbowser\b/i, 'bowser', 'Bowser'],
  [/\baccurail\b/i, 'accurail', 'Accurail'],
  [/\binter[\s\-]?mountain\b/i, 'intermountain', 'InterMountain'],
  [/\bihc\b|\binternational\s+hobby\s+corp/i, 'ihc', 'IHC'],
  [/\bbranchline\b/i, 'branchline', 'Branchline'],
  [/^\s*stewart\s*$|\bstewart\s+hobbies\b|^\s*stewart\s+(?:ho\b|kit)/i, 'stewart', 'Stewart'],
  [/\btichy\b/i, 'tichy', 'Tichy'],
  [/^\s*red\s+caboose\s*$|\bred\s+caboose\s+inc\b|^\s*red\s+caboose\s+(?:ho\b|rc[\s\-]?\d)/i, 'red caboose', 'Red Caboose'],
  [/\btyco\b/i, 'tyco', 'Tyco'],
  // hotabs2 (2026-12-01): the eight HO tabs for the biggest Trainz makers. They come AFTER
  // Roundhouse above, so "Athearn Roundhouse" stays Roundhouse. "Walthers Proto" is the
  // Proto 2000 line (its rows sit on Other HO Brands under "Proto 2000"), so it is not
  // Walthers here. "Broadway Limited" is also a famous Pennsylvania Railroad train, so it
  // counts only as the whole maker field, "Broadway Limited Imports", "BLI", or at the
  // start followed by HO / Paragon / a number (the Ross rule). "Athearn-Roundhouse" and
  // "Athearn/Roundhouse" are Roundhouse too. "Rapido" is also VIA Rail's famous train, so
  // "VIA Rapido" / "CN Rapido" is not the maker ("Rapido Trains" always is).
  [/\bwalthers\b(?!\s+proto)|\bwm\.?\s+k\.?\s+walthers\b/i, 'walthers', 'Walthers'],
  [/\bathearn\b(?![\s\-\/]+roundhouse)/i, 'athearn', 'Athearn'],
  [/^\s*broadway\s+limited\s*$|\bbroadway\s+limited\s+imports\b|\bbli\b|^\s*broadway\s+limited\s+(?:ho\b|paragon|\d)/i, 'broadway limited', 'Broadway Limited'],
  [/\brapido\s+trains\b|^(?![\s\S]*\b(?:via|cn)\s+rapido\b)[\s\S]*\brapido\b/i, 'rapido', 'Rapido'],
  [/\bpreiser\b/i, 'preiser', 'Preiser'],
  [/^(?![\s\S]*\b(?:tree|timber)\s+faller)[\s\S]*\bfaller\b/i, 'faller', 'Faller'],   // a "tree faller" (a logger) is not the maker
  [/\bcon[\s\-]?cor\b/i, 'con-cor', 'Con-Cor']
];
// Words that sit where a maker goes but name a product LINE or nothing at all.
// "Premier" is MTH's top line AND Atlas's — it can never settle a brand, so it
// counts as no maker information rather than as a different maker.
const RR_MAKER_LINE_WORDS = /^(premier( line)?|legacy|vision ?line|trainmaster|tmcc|conventional classics|proto-?sound( \d(\.\d)?)?|master ?line|o scale|o gauge|scale|traditional( line)?|other|unknown|other \/ unknown|n\/a|none)$/i;
function _rrMakerHit(s) {
  var raw = String(s == null ? '' : s).trim();
  if (!raw) return null;
  var tries = [raw, rrMakerNorm(raw)];
  for (var t = 0; t < tries.length; t++) {
    for (var i = 0; i < RR_MAKER_WORDS.length; i++) if (RR_MAKER_WORDS[i][0].test(tries[t])) return RR_MAKER_WORDS[i];
  }
  return null;
}
// The maker's key ('mth', 'lionel', …) — '' when the words name no maker the app knows.
function rrMakerKey(s) { var h = _rrMakerHit(s); return h ? h[1] : ''; }
// The maker's name as the app shows it ('MTH', 'Atlas O', …) — '' when unknown.
function rrMakerName(s) { var h = _rrMakerHit(s); return h ? h[2] : ''; }
// Do these two maker names agree? Nothing to compare = agree (no conflict).
// Two known makers compare on their keys. A product-line word ("Premier") is no
// information. Anything else unknown keeps the old loose rule (one name contains
// the other's first word), so an unlisted maker still disagrees with Lionel.
function rrMakerSame(a, b) {
  var ra = String(a == null ? '' : a).trim(), rb = String(b == null ? '' : b).trim();
  if (!ra || !rb) return true;
  var ka = rrMakerKey(ra), kb = rrMakerKey(rb);
  if (ka && kb) return ka === kb;
  if ((!ka && RR_MAKER_LINE_WORDS.test(ra)) || (!kb && RR_MAKER_LINE_WORDS.test(rb))) return true;
  var la = ra.toLowerCase(), lb = rb.toLowerCase();
  var aw = la.split(/\s+/)[0], bw = lb.split(/\s+/)[0];
  return la.indexOf(bw) >= 0 || lb.indexOf(aw) >= 0;
}
function _rrWordRe(list) {
  var alts = list.map(function (w) { return String(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'); });
  return new RegExp('(?:^|[^a-z0-9])(?:' + alts.join('|') + ')(?=$|[^a-z0-9])', 'i');
}
var _rrPreSortRe = null;
// o = { maker, num, desc, notes } → [] (clean) or the reasons, each a CHECK phrase.
function rrPreSortReasons(o) {
  o = o || {};
  if (!_rrPreSortRe) _rrPreSortRe = { train: _rrWordRe(RR_PRESORT_WORDS.train), vehicle: _rrWordRe(RR_PRESORT_WORDS.vehicle),
                                      paper: _rrWordRe(RR_PRESORT_WORDS.paper), track: _rrWordRe(RR_PRESORT_WORDS.track) };
  var maker = rrMakerNorm(o.maker), makerShown = String(o.maker == null ? '' : o.maker).trim();
  var num = String(o.num == null ? '' : o.num).trim(), desc = String(o.desc == null ? '' : o.desc).trim(), notes = String(o.notes == null ? '' : o.notes);
  var out = [];
  if ((/-(MBOX|IS)$/i.test(num) && !desc) || (/grouped with/i.test(notes) && !desc)) out.push('box record, not an item');
  if (maker && RR_NOT_TRAIN_MAKERS.indexOf(maker) >= 0) out.push('not a train maker \u2014 ' + makerShown);
  if (num && (!/\d/.test(num) || /^[a-z]{10,}/i.test(num))) out.push('no catalog number');
  var hasTrain = !!desc && (_rrPreSortRe.train.test(desc) || /\b\d-\d{1,2}-\d\b/.test(desc));   // 4-6-4, 2-8-8-2
  if (desc && !hasTrain) {
    if (_rrPreSortRe.vehicle.test(desc)) out.push('looks like a vehicle or aircraft, not a train');
    if (_rrPreSortRe.paper.test(desc)) out.push('book, paper or memorabilia, not a product');
    if (_rrPreSortRe.track.test(desc)) out.push('track, power or scenery');
  }
  return out;
}

// ── READING THE TYPE OUT OF A DESCRIPTION (v0.9.1715, Session 96) ────────
// Brad, on the community queue: "many say boxcar in the title and the type is
// blank." They do — every community row arrives with item_type empty, because
// a user's submission never carries one. The app already owns a type engine
// (getTypeBucket, type-groups.js, verified on 32,571 master items), but it
// only runs once a type EXISTS: given a blank one it returns 'Other' for
// every row. What was missing is the step before it — reading the body style
// out of the words — and that is what this is.
//
// Ordered, FIRST MATCH WINS, so a body style beats an incidental word:
// "Boxcar #3345 Light Grey" is a boxcar, not a light; "Historical Art Wood
// Sided Reefer" is a reefer, not paper. Rules marked 'head' read only the
// text BEFORE a "with" / "w/" / "from" clause, because that clause names the
// LOAD or the parent set: "Flatcar with Combine Load" is a flatcar, and
// "6464-125 From #2293 … F3 Freight Set" is not a locomotive.
//
// Every id it can return is one of the 24 TYPE_BUCKETS — that list stays the
// single source of truth for the vocabulary. When nothing matches it returns
// '' and the row keeps its blank type: a wrong type is worse than none.
// THIS is the list to edit when a body style is being read wrong.
const RR_TYPE_WORDS = [
  ['Set', /\b(?:\d+[-\s]?)?(?:car|piece|pc|unit)s?\s+set\b|\b\d+[-\s]?pack\b|\btrain set\b|\b(?:freight|passenger|starter|add[-\s]?on|expansion|diesel|steam)\s+set\b|\bset\s*$/i, 'head'],
  ['Track', /\b(?:straight|curve[d]?|turnout|switches|crossing|rail\s*joiners?|roadbed|re-?railer|bumper|terminal joiner|track screws|accessory rails|unitrack|fastrack|track section)\b|\bO-\d{2}\b.*\b(?:track|switch|curve)\b|\bswitch\b(?!er)/i],
  ['Trolley', /\b(?:trolley|interurban|subway car)\b/i],
  ['LOCO', /\b(?:locomotive|loco\b|engine\b|diesel|steam\b|switcher|gg-?1|f[379][ab]?\b|f-?[23]\b|e[789]\b|fa-?\d|fb-?\d|pa-?\d|pb-?\d|gp-?\d+|sd-?\d+|rs-?\d+|u\d\db|dash\s?[89]|es44|ac4400|trainmaster|geep|docksider|mp-?15|sw-?\d+|alco|emd\b|baldwin|\d-\d-\d(?:-\d)?)\b/i, 'head'],
  ['Passenger Car', /\b(?:coach|observation|vista\s?dome|dome car|baggage|rpo\b|pullman|sleeper|diner\b|dining car|combine\b|passenger car|streamline[d]?|heavyweight|business car|excursion car|parlor|solarium|bi-?level|gallery car|commuter)\b/i, 'head'],
  ['Caboose', /\b(?:caboose|cabin car|bay window|cupola)\b/i],
  ['Tender', /\btender\b/i],
  ['Intermodal', /\b(?:container|well car|maxi-?\s?(?:i|iv|stack)|stack car|auto\s?(?:carrier|rack)|piggy-?back|tofc|cofc|front runner|husky stack|double-?stack)\b/i],
  ['Vat Car', /\bvat car\b/i],   // v0.9.1888: its own bucket (Brad) — before Tank Car, which used to swallow it
  ['Tank Car', /\b(?:tank\s?car|tanker(?!\s+trucks?\b)|(?:single|double|triple|two|three|four)[-\s]?dome|oil car)\b/i],   // 2026-12-05 (vehicletype): a "tanker truck" is a Vehicle
  ['Hopper', /\b(?:hopper|ore car|coal car|ballast car|coalporter)\b/i],
  ['Gondola', /\b(?:gondola|gon car)\b/i],
  ['Stock Car', /\b(?:stock car|cattle car|horse car|elephant car|poultry car)\b/i],
  ['Operating Freight', /\b(?:operating|crane car|searchlight|floodlight|dump car|milk car|giraffe|aquarium|missile|rocket launcher|derrick|snow\s?plow|boom car|cop and hobo|culvert|log dump|mine car|barrel car|tool car|bunk car|work caboose|welding car|fire car)\b/i],
  ['Flatcar', /\b(?:flat\s?car|bulkhead|depressed[-\s]center|log car|pulpwood|coil steel|skeleton car|center\s?beam|ramp car|auto loader|wheel car|flat\b(?![-\s]?bed))\b/i],   // 2026-12-05 (vehicletype): "Flat Bed Truck" is a road vehicle, not a flatcar
  ['Reefer', /\b(?:reefers?|refrigerator(?:\s?car)?|refrigerated|express reefer|meat reefer)\b/i],   // (no "ice car": "Icing Station with Ice Car" is an accessory — review 2026-11-28)   // 2026-11-28 pauldisplay ([stated] Brad 19:49 CT "yes"): its own bucket — before Boxcar, which used to swallow it
  ['Boxcar', /\b(?:box\s?car|mint car|hi-?cube|high-?cube|plug door|double door|single door|express car|merchandise car|automobile car|wood\s?sided|beer car|airslide|center partition)\b/i],
  // 2026-12-05 (vehicletype; [stated] Brad 14:30 CT "Yes and emergency ship it"): a road vehicle is its own type.
  // CLEAR PHRASES ONLY — a kind of truck ("tow truck", "box truck"), a kind of bus, a die-cast car / bus, semi
  // tractor, tractor trailer, police car, ambulance, station wagon, a van body, sedan, coupe, convertible. NEVER the
  // bare word "truck" and never "die-cast trucks" (wheel sets: "Two Truck Pack", "Die-Cast Sprung Trucks"), never a
  // building, scene, garage, junk pile, figure set or mirror, never a load / terminal / body / tires. AFTER every rail
  // body (review 2026-12-05: "Depressed Center Flatcar & Dump Truck", "Piggyback Flatcar & Tractor Trailer", "Gondola &
  // Dump Truck" are cars, and "&" / "and" do not cut the head); the Tank Car rule above steps aside for "tanker truck".
  // [\s\S] so a cell with a line break is read whole. THE ONE vehicle pattern: the Add-from-a-link reader takes its
  // source from here; import-core.js carries a copy that tests/vehicle_type_tests.js holds equal to it.
  ['Vehicle', /^(?![\s\S]*\b(?:mirrors?|building|station(?!\s+wagon)|scene|garage|junk|figures?|passengers?)\b)[\s\S]*?\b(?:(?:tow|box|fire|fuel|panel|pickup|pick-up|stake|stake[- ]bed|flat[- ]?bed|dump|delivery|cement|mixer|garbage|tank|tanker|log|logging|beverage|milk|ice cream|wrecker|moving|grain|utility|bucket|boom|crane|semi)\s+trucks?|(?:school|transit|city|tour)\s+bus(?:es)?|die-?cast\s+(?:car|bus|vehicle)s?(?!\s+trucks?\b)|semi[- ]tractors?|tractor[- ]trailers?|police\s+cars?|ambulances?|station\s+wagons?|step\s+vans?|delivery\s+vans?|panel\s+vans?|sedans?|coupes?|convertibles?)\b(?!\s*(?:load|terminal|stop|depot|dealer\w*|shelter|loading|body|bed\b|tires?|kit\s+for|accessor\w*|drivers?|signs?|billboards?))/i, 'head'],
  ['Transformer/Power', /\b(?:transformer|power\s?supply|powerhouse|controller|power pack|circuit breaker)\b/i, 'head'],
  ['Accessory', /\b(?:figures?|figurine|people pack|building|station\b|billboard|sign\b|water tower|lamp\s?post|gateman|crossing gate|tower\b|bridge|tunnel|platform|tree|trees|greenery|scenery|ballast|bulbs?|shed\b|factory|bakery|supermarket|roundhouse|turntable)\b/i, 'head'],
  ['Paper / Box / Misc', /\b(?:catalog|catalogue|book|books|vol\.?\s?\d|volume|greenbergs?|dvd|video|magazine|service manual|manual\b|brochure|drawing|dwg|poster|blueprint|calendar|print\b|art\b)\b/i, 'head']
];
function rrTypeFromDescription(num, desc) {
  var d = String(desc == null ? '' : desc).trim();
  if (!d) return '';
  var head = d.split(/\s(?:with|w\/|from)\s/i)[0];
  for (var i = 0; i < RR_TYPE_WORDS.length; i++) {
    var hay = RR_TYPE_WORDS[i][2] === 'head' ? head : d;
    if (!RR_TYPE_WORDS[i][1].test(hay)) continue;
    var id = RR_TYPE_WORDS[i][0];
    if (id !== 'LOCO') return id;
    // which kind of locomotive: the app's own engine reads the name
    if (typeof getTypeBucket === 'function') {
      var t = getTypeBucket({ itemNum: num, description: d, itemType: 'Locomotive' });
      if (t && /Locomotive|Motorized/.test(t)) return t;
    }
    return /\b(?:steam|\d-\d-\d|baldwin|docksider|porter)\b/i.test(d) ? 'Steam Locomotive'
         : /\b(?:gg-?1|electric)\b/i.test(d) ? 'Electric Locomotive' : 'Diesel Locomotive';
  }
  return '';
}

// ── SOMEONE'S LIST NUMBER, NOT A CATALOG NUMBER (v0.9.1716, Session 96) ──
// Found by reading the live queue: 132 of the 889 rows still pending carried
// the SUBMITTER'S OWN inventory number. The giveaway is a run of CONSECUTIVE
// numbers whose descriptions run in A-Z order — a spreadsheet of somebody's
// collection, sorted by description, exported with the row number used as the
// item number. 32136-32150 are books in title order; 32243-32250 are M&StL
// boxcars whose real Lionel numbers (6464-525, 6464-515, 6464-350) sit in the
// description text instead. Approving those would file fake numbers like
// 2577, 3043 and 32136 into the master — numbers that belong to other trains.
//
// This is the one rule that cannot be judged from a single row: it needs the
// whole batch. So it runs in the Pre-sort, which has every pending row, and
// never at queue time, which sees only what is arriving.
//
// A genuine consecutive catalog run does NOT trip it, because its
// descriptions are not alphabetical — Atlas track 6051 "4 1/2\" Straight",
// 6052 "1 3/4\" Straight", 6053 "5 1/2\" Straight" is consecutive but out of
// order. Raise MIN_RUN or ALPHA to make the rule stricter.
const RR_INVENTORY_MIN_RUN = 5;     // at least this many consecutive numbers
const RR_INVENTORY_ALPHA   = 0.8;   // at least this share in A-Z order
// rows: [{ id, num, desc }] → an object with true for each id that looks like
// a list number. Ids not returned are untouched.
function rrInventoryRows(rows) {
  var out = {};
  if (!rows || rows.length < RR_INVENTORY_MIN_RUN) return out;
  var byNum = {}, keys = [];
  for (var i = 0; i < rows.length; i++) {
    var n = String(rows[i].num == null ? '' : rows[i].num).trim();
    if (!/^\d{3,7}$/.test(n)) continue;
    var k = parseInt(n, 10);
    if (!byNum[k]) { byNum[k] = []; keys.push(k); }
    byNum[k].push(rows[i]);
  }
  keys.sort(function (a, b) { return a - b; });
  var run = [];
  var close = function () {
    if (run.length >= RR_INVENTORY_MIN_RUN) {
      var d = [], a, b;
      for (a = 0; a < run.length; a++) {
        var rs = byNum[run[a]];
        for (b = 0; b < rs.length; b++) {
          var t = String(rs[b].desc == null ? '' : rs[b].desc).toLowerCase().replace(/^[^a-z0-9]+/, '');
          if (t) { d.push(t); break; }
        }
      }
      if (d.length >= RR_INVENTORY_MIN_RUN) {
        var ord = 0;
        for (var c = 0; c + 1 < d.length; c++) if (d[c] <= d[c + 1]) ord++;
        if (ord / (d.length - 1) >= RR_INVENTORY_ALPHA) {
          for (var e = 0; e < run.length; e++) {
            var grp = byNum[run[e]];
            for (var f = 0; f < grp.length; f++) if (grp[f].id) out[grp[f].id] = true;
          }
        }
      }
    }
    run = [];
  };
  for (var j = 0; j < keys.length; j++) {
    if (run.length && keys[j] !== run[run.length - 1] + 1) close();
    run.push(keys[j]);
  }
  close();
  return out;
}

// ── RECORDING MODE (v0.9.1697, Session 93) ───────────────────────
// Brad records the help-menu screen captures on his OWN account, which is an
// owner account, so the app normally shows him tools no ordinary user has.
// Recording mode makes his copy behave exactly like a stranger's: the
// owner-only suite disappears and everything else is untouched. It moves no data, signs
// nobody out and writes to no sheet — it only answers the question "is this
// person an owner?" with "no" for as long as it is on.
//
// Toggled from Preferences → Owner tools. Remembered per device, per browser.
const RR_RECORDING_MODE_KEY = 'rr_recording_mode';
// v0.9.1920 (Brad: "Yes, add the box"): what the app calls this person — the
// greeting, the top-right account button, the account menu, the reports. Set in
// Preferences → Account; blank = the Google account name. Saved with _prefSet, so
// it follows the account to every device. Read ONLY through rrUserName /
// rrGreetName (app.js).
const RR_DISPLAY_NAME_KEY = 'lv_display_name';
// v0.9.1923: which permissions Google granted for the pass in lv_token, stored
// beside it with a fingerprint of the pass (app-auth.js _rrNoteGrantedScopes /
// _rrPassHasScope). Survives a reload, never read against another pass.
const RR_TOKEN_SCOPES_KEY = 'lv_token_scopes';
// v0.9.1924 — THE QUIET RENEWAL (Brad: "a google screen flashes up and off
// before you can read it … users have complained"). Google's pass lasts an hour
// and a browser-only app can only renew it by opening Google's window — the
// flash. With this on, the relay (v4.6) keeps a renewal key and hands the app a
// fresh pass with no window (app-auth.js _rrWrapTokenClient). ONE switch:
//   'off'    — today's behaviour, the window every hour
//   'owners' — RR_OWNER_EMAILS only (the live check)
//   'all'    — everyone
// Whatever it says, a relay that cannot renew means the window, as today.
// v0.9.1928 (Brad, after the 2-hour live check passed): everyone.
const RR_QUIET_RENEW = 'all';
const RR_RENEW_DEVICE_KEY = 'lv_renew_device';        // { device, email } — this device's key from the relay
const RR_RENEW_NOKEY_KEY  = 'lv_renew_nokey_until';   // Google gave no renewal key: don't try again before this time
// v0.9.1979 — HOW LONG ANYTHING WAITS FOR A RENEWED PASS (Brad, "issue 6": "on my
// phone app i am having to log in alot … when i do sign in, its like i have to do it
// 2 or three times"). A save that found the pass lapsed waited 8 s for the renewal
// (sheets.js), then put up the full sign-in screen — but the quiet renewal goes
// through the relay, which answered its SIMPLEST call in 2–5 s from the cloud
// (measured 2026-10-17, five tries), before it even asks Google. The phone sleeps,
// the pass runs out, the first save after waking lost that race. Every wait for a
// renewed pass (rrWaitForPass, app-auth.js; the quiet renewal's own fallback timer)
// reads THIS one number. Never type a renewal wait anywhere else.
const RR_RENEW_WAIT_MS = 25000;
// v0.9.1982 — HOW LONG GOOGLE'S ONE-TIME SETUP WINDOW MAY STAY OPEN (Brad, 2026-10-18:
// "this popped up on me, i hit continue and then continue again. then it asked me
// again, like 10 seconds later"). A device with no renewal key yet gets Google's
// setup window once ("wants access to your Google Account"). The app gave him 6 s
// to answer it, gave up while he was still clicking Continue, and opened the same
// window a second time on his next click. While that window is open nothing else
// asks Google and nothing times out — the window's own answer (or closing it)
// decides. This is only the outer limit, for a window that never answers at all.
const RR_LINK_WINDOW_MAX_MS = 180000;

// ══ 2026-11-24 — REFERRALS: a partner sends us members (Trainz first) ══════
// PLAN_2026-11-24_TRAINZ_REFERRALS.md ([stated] Brad 17:14 CT "give trains an
// affiliate link so that when some click the rail roster product on the
// trainz.com site, they sign up on our site and we know that they came from
// trainz.com. the deal is that trainz.com get 10% of the purchase price").
// The link is therailroster.com/?from=trainz. /site/from-tag.js (the ONE place
// that reads the link) keeps the word and the day of the click in this browser
// under `key`. The app only READS it (rrFromTag): the sign-in check carries it
// to the relay (vault.js), and the checkout link carries it to Stripe
// (_subCheckoutUrl). WHO counts, for how long, and the percentage are the
// relay's — the Vault's config tab — never typed here.
const RR_REFERRAL = {
  key: 'rr_from',                       // { src, at } — written by /site/from-tag.js
  wordRe: /^[a-z0-9_-]{1,24}$/,         // a partner's word
  dayRe: /^\d{4}-\d{2}-\d{2}$/,
  stripeParam: 'client_reference_id',   // Stripe keeps this on its own record of the checkout
  report: {                             // the Office card (owners only)
    title: 'Partner report',
    lead: 'What a partner is owed for one month: every payment Stripe received from a member they sent, in that member’s first year.',
    month: 'Month',
    run: 'Show the month',
    busy: 'Asking Stripe…',
    none: 'No payments from referred members in {month}.',
    head: ['Paid on', 'Member', 'Partner', 'Clicked', 'Paid', 'Owed'],
    totals: '{n} {payments} — {paid} paid, {owed} owed ({percent}% of what was actually paid).',
    members: '{n} referred {members} so far; {w} {have} not paid yet (a trial, or a trial that was cancelled) — nothing is owed for them.',
    save: 'Save the file',
    fileName: 'rail-roster-partner-report-{month}.csv',
    noInvoices: 'The Stripe key cannot read invoices yet. Add “Invoices: Read” to the restricted key in Stripe, then try again.',
    failed: 'The report could not be read just now. Try again in a minute.',
    badMonth: 'Pick a month first.'
  }
};
// The tag this browser is carrying, or null. Read-only; never trusts what it finds.
function rrFromTag() {
  try {
    var o = JSON.parse(localStorage.getItem(RR_REFERRAL.key) || 'null');
    if (!o || typeof o !== 'object') return null;
    var src = String(o.src || '').toLowerCase(), at = String(o.at || '');
    if (!RR_REFERRAL.wordRe.test(src) || !RR_REFERRAL.dayRe.test(at)) return null;
    var ts = Number(o.ts);                                   // the moment of the click (ms); 0 when the browser did not keep one
    return { src: src, at: at, ts: (isFinite(ts) && ts > 0) ? Math.floor(ts) : 0 };
  } catch (e) { return null; }
}
if (typeof window !== 'undefined') { window.RR_REFERRAL = RR_REFERRAL; window.rrFromTag = rrFromTag; }

function rrRecordingMode() {
  try { return localStorage.getItem(RR_RECORDING_MODE_KEY) === '1'; } catch (e) { return false; }
}

// v0.9.1991 (Brad 2026-10-19: "don't mention the trial date, just when it would
// end for someone that lets say signed up 3 months ago"). While recording mode
// is on, Preferences → My Subscription shows what a PAYING member sees, as if
// they signed up this many months ago — so a help video never shows Brad's own
// Beta tester line. ONE value; the date moves with the calendar on its own.
const RR_RECORDING_MEMBER_MONTHS = 3;
if (typeof window !== 'undefined') window.RR_RECORDING_MEMBER_MONTHS = RR_RECORDING_MEMBER_MONTHS;

// The renewal date that member would see: signed up RR_RECORDING_MEMBER_MONTHS
// ago, renews one year after signing up. Local calendar date, YYYY-MM-DD; a day
// the target month lacks (the 31st) falls back to that month's last day.
function rrRecordingRenewsIso(now) {
  var t = (now instanceof Date) ? now : new Date();
  var y = t.getFullYear(), m = t.getMonth() + 12 - RR_RECORDING_MEMBER_MONTHS, d = t.getDate();
  y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
  var last = new Date(y, m + 1, 0).getDate();
  if (d > last) d = last;
  var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
  return y + '-' + p2(m + 1) + '-' + p2(d);
}
if (typeof window !== 'undefined') window.rrRecordingRenewsIso = rrRecordingRenewsIso;

function rrSetRecordingMode(on) {
  try { localStorage.setItem(RR_RECORDING_MODE_KEY, on ? '1' : '0'); return true; }
  catch (e) { return false; }
}

// ── the BETA badges ────────────────────────────────────────────
// v0.9.1720. Brad, recording the help-menu captures: "i need the record mode
// to remove Beta references so i can do screen shots." So the badges now
// travel with the owner tools — showing while he works, gone while he films.
//
// Every BETA badge in the app renders from HERE, which is the point: one
// switch instead of three copies in three files drifting apart. Callers pass
// their own attributes, so each badge still looks exactly as it did.
//
// v0.9.2024 (Brad: "take the beta tag off"): the three badges were all on
// Import, and Import is open to every user, so all three are gone.
// v0.9.2025 (Brad "yes"): the Collector's Market badge (vault.js) was typed in
// by hand and showed in recordings; it now renders from here too.
//
// The sign-in gate is deliberately NOT included — Brad's call, 2026-09-12.
// There the word is doing a real job rather than decorating: a stranger
// reading "Beta Testing In Progress" is being told something true.
// --on-accent (#ffffff in app.css) rather than a bare #fff: it is the app's own
// token for text sitting on an accent fill, the colour ratchet stays untouched,
// and the badge follows the theme instead of pinning itself white forever.
const RR_BETA_BADGE_STYLE = 'style="font-size:0.6rem;background:var(--accent);color:var(--on-accent);border-radius:4px;padding:0.1rem 0.35rem"';

function rrBetaBadge(attrs) {
  if (typeof rrRecordingMode === 'function' && rrRecordingMode()) return '';
  return '<span ' + (attrs || RR_BETA_BADGE_STYLE) + '>BETA</span>';
}

// rrIsRealOwner() — the email test WITHOUT the recording-mode veto.
//
// Read this before changing anything here. Every owner-only FEATURE asks its
// own _isOwner(), which recording mode turns off. The Preferences switch must
// NOT, because the switch is how recording mode gets turned back OFF. Gate it
// on a recording-mode-aware test and flipping it on hides the off switch along
// with everything else, leaving no way back but clearing site data.
// So: features ask _isOwner(); the switch asks this.
function rrIsRealOwner() {
  try {
    var em = String((window.state && window.state.user && window.state.user.email) || '').toLowerCase();
    return !!em && RR_OWNER_EMAILS.indexOf(em) >= 0;
  } catch (e) { return false; }
}

// ── HOLD STILL WHILE A FULL-SCREEN OVERLAY IS UP (v0.9.1703, Session 93) ──
//
// Brad, Android phone: "when i go to crop any image on my phone it flashes
// constantly … the whole screen flashes … if you wait 30 seconds or so it
// will stop." This is the SECOND report; v0.9.1031 fixed it on a theory and
// it came back. v0.9.1700–1701 put a recorder in the crop screen instead of
// guessing again, and the recorder answered:
//
//   0 viewport events, page height moved 0x   <- the v1031 theory, dead
//   1258 frames in 45.0s (28.0/sec), 26 over 250ms, worst 1141ms
//   busiest behind the overlay: div#hierarchy-chips x53, tr x27,
//     span#result-count x27, div#browse-cards x27, div#pagination-btns x27
//
// The Master Catalog page rebuilt itself 27 TIMES while a solid-black crop
// overlay covered the screen — re-filtering 135,000 rows on a phone for a
// page nobody could see. 26 long frames, 27 rebuilds: the same events. The
// app had cold-booted twice in the previous minute (tapping the camera can
// make Android discard and reload the page), so the boot's data load was
// landing tab by tab, and every batch triggered another full rebuild.
// "Thirty seconds and it stops" is the data load finishing.
//
// So v0.9.1031's RULE was right all along — the page beneath must hold still
// while the crop screen is open — and it was simply aimed at the wrong
// mechanism. It guarded viewport resize listeners, which the recorder proved
// never fire. What does not hold still is data-driven re-rendering.
//
// The heavy page builders ask rrHoldRepaint() before they work. While an
// overlay is up they record their name and return; rrFlushRepaints() runs
// each one ONCE when the overlay closes. Deferred, never dropped — and only
// while a modal is covering the screen, so nothing can be left looking stale.
var _rrHeldRepaints = {};

// ══ v0.9.1706 — A PAGE NOBODY IS LOOKING AT IS NOT REBUILT ═══════════════
// MEASURED 2026-09-09 on Brad's desktop (43 makers on, 147,970 catalog rows,
// the Dashboard on screen, one startup data load): the Master Catalog page
// was rebuilt 41 TIMES in 24 seconds — 36 of them "one redraw per maker as
// it lands" — and it was hidden for every one. 39 were full rebuilds, 300ms
// on average, 473ms at worst: 12.5 SECONDS of frozen main thread for a page
// nobody could see. The filter dropdowns (built from every row) went three
// more times, ~1s. The Dashboard, which IS on screen at boot, cost 77ms for
// its four builds and needs nothing. On a phone every one of those numbers
// is several times bigger — that is the thirty seconds of stutter.
//
// So the hold above gains a SECOND reason to say "stand down": the builder's
// page is not on screen. RR_DEFERRABLE says, per hold name, which pages count
// as on screen and which builder brings the page fully up to date. While a
// page is hidden it is marked STALE; rrPageShown() — called from showPage(),
// the ONE function that reveals a page — rebuilds it exactly once, before
// anyone can see old data. Deferred, never dropped, and the work is only
// ever done for a page someone is looking at.
//
// Order matters: 'filters' is listed first so the dropdowns are refilled
// before the repaint whose chips read them.
var RR_DEFERRABLE = {
  // The filter dropdowns feed the catalog page AND My Collection's chip bar.
  // `warm`: safe to fill quietly during idle time (see rrWarmStale) — it
  // draws nothing on screen. Page draws never carry this flag.
  'filters':        { pages: ['page-browse', 'page-collection'], build: 'populateFilters', warm: true },
  // renderBrowse draws the Items list only; the reveal runs the FULL browse
  // repaint (the active sub-tab, or My Collection) so a stale Sets tab can
  // never be left behind.
  'browse':         { pages: ['page-browse'],                    build: 'rrRepaintBrowse' },
  'browse-repaint': { pages: ['page-browse', 'page-collection'], build: 'rrRepaintBrowse' },
};
var _rrStale = {};
var _rrWarming = '';   // the ONE hold name rrWarmStale is running right now (bypasses its page rule)

function rrOverlayUp() {
  try { return !!window._rrCropOpen; } catch (e) { return false; }
}

// Is one of these pages the active page? With no DOM at all (a test rig, a
// worker) the answer is "yes": never hold work on a guess.
function rrPageOnScreen(pages) {
  try {
    if (typeof document === 'undefined' || !document.querySelector) return true;
    var active = document.querySelector('.page.active');
    if (!active) return true;
    for (var i = 0; i < pages.length; i++) if (active.id === pages[i]) return true;
    return false;
  } catch (e) { return true; }
}

// Returns TRUE if the caller should stand down for now. Two reasons, checked
// in this order: the page is off screen (marked stale, rebuilt on show), or
// a full-screen overlay is up (the function is kept by NAME, so twenty
// deferred rebuilds collapse into one on the way out — which is the point).
function rrHoldRepaint(name, fn) {
  try {
    var d = RR_DEFERRABLE[name];
    if (d && name !== _rrWarming && !rrPageOnScreen(d.pages)) { _rrStale[name] = true; return true; }
    if (!rrOverlayUp()) return false;
    if (typeof fn === 'function') _rrHeldRepaints[name] = fn;
    return true;
  } catch (e) { return false; }
}

// The page with this id has just been made active. Every stale entry that
// counts it as its screen is cleared FIRST (the rrFlushRepaints rule), then
// each distinct builder runs ONCE, isolated. Returns the builders it ran.
function rrPageShown(pageId) {
  // 2026-11-29 (listtop, review M1): every page change comes through here — My Collection's
  // pinned top follows it (leaving the list clears its scroll padding and hides the copy).
  try { if (typeof rrListTop === 'function') rrListTop(); } catch (eLt) {}
  var todo = [];
  try {
    var names = Object.keys(RR_DEFERRABLE);
    for (var i = 0; i < names.length; i++) {
      var d = RR_DEFERRABLE[names[i]];
      if (!_rrStale[names[i]] || d.pages.indexOf(pageId) < 0) continue;
      delete _rrStale[names[i]];
      if (todo.indexOf(d.build) < 0) todo.push(d.build);
    }
  } catch (e) { return todo; }
  for (var j = 0; j < todo.length; j++) {
    try { var f = window[todo[j]]; if (typeof f === 'function') f(); }
    catch (e) { try { console.warn('[hold] ' + todo[j] + ' rebuild on show failed:', e && e.message); } catch (e2) {} }
  }
  return todo;
}

// ── v0.9.1707: THE IDLE WARM-UP ──────────────────────────────────────────
// MEASURED on v1706: with nothing built behind the user's back, the FIRST
// open of the catalog after a startup cost 1.15s on Brad's desktop — 0.65s
// of it filling the filter dropdowns (9,100 road names from 148k rows),
// 0.5s drawing the page. The dropdown fill draws nothing anyone can see, so
// it is safe to do quietly once the startup load has settled and the
// browser is idle; the page draw is NOT — a draw that overruns the idle
// window is a stutter, which is what this file exists to prevent. So only
// entries flagged `warm` qualify, and only on a desktop: a phone opens the
// catalog rarely and must never freeze behind the user's back, so it keeps
// the honest first-open cost instead.
//
// The bypass is one name, one call, under try/finally: _rrWarming lets that
// builder's own hold through its page rule exactly once.
function rrWarmStale() {
  try {
    if (typeof window === 'undefined' || window.IS_MOBILE_UA) return false;
    var run = function () {
      var names = Object.keys(RR_DEFERRABLE);
      for (var i = 0; i < names.length; i++) {
        var d = RR_DEFERRABLE[names[i]];
        if (!d.warm || !_rrStale[names[i]]) continue;
        delete _rrStale[names[i]];
        _rrWarming = names[i];
        try { var f = window[d.build]; if (typeof f === 'function') f(); }
        catch (e) { try { console.warn('[hold] ' + d.build + ' warm-up failed:', e && e.message); } catch (e2) {} }
        finally { _rrWarming = ''; }
      }
    };
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 5000 });
    else setTimeout(run, 1500);
    return true;
  } catch (e) { return false; }
}

function rrFlushRepaints() {
  var held = _rrHeldRepaints;
  _rrHeldRepaints = {};            // cleared FIRST, so a repaint that throws —
                                   // or that somehow defers again — cannot
                                   // re-enter this list and loop.
  var names = Object.keys(held);
  for (var i = 0; i < names.length; i++) {
    // Each one is isolated: a builder that throws must not cost the others
    // their repaint, which is exactly how a page gets left looking stale.
    try { held[names[i]](); } catch (e) { try { console.warn('[hold] ' + names[i] + ' repaint failed:', e && e.message); } catch (e2) {} }
  }
}

try {
  window.rrOverlayUp     = rrOverlayUp;
  window.rrHoldRepaint   = rrHoldRepaint;
  window.rrPageOnScreen  = rrPageOnScreen;
  window.rrPageShown     = rrPageShown;
  window.rrWarmStale     = rrWarmStale;
  window.rrFlushRepaints = rrFlushRepaints;
} catch (e) {}

try {
  window.RR_OWNER_EMAILS = RR_OWNER_EMAILS;
  window.RR_MASTER_EDITOR_EMAILS = RR_MASTER_EDITOR_EMAILS;
  window.RR_LENS = RR_LENS;
  window.RR_FLAG_NOTES  = RR_FLAG_NOTES;
  window.rrFlagKind     = rrFlagKind;
  window.RR_NOT_TRAIN_MAKERS = RR_NOT_TRAIN_MAKERS;   // v0.9.1714
  window.RR_OTHER_O_BRANDS   = RR_OTHER_O_BRANDS;
  window.RR_MAKER_ALIASES    = RR_MAKER_ALIASES;
  window.RR_PRESORT_WORDS    = RR_PRESORT_WORDS;
  window.rrMakerNorm         = rrMakerNorm;
  window.RR_MAKER_WORDS      = RR_MAKER_WORDS;         // v0.9.2053: the one maker-name rule
  window.rrMakerKey          = rrMakerKey;
  window.rrMakerName         = rrMakerName;
  window.rrMakerSame         = rrMakerSame;
  window.rrPreSortReasons    = rrPreSortReasons;
  window.RR_TYPE_WORDS       = RR_TYPE_WORDS;          // v0.9.1715
  window.rrTypeFromDescription = rrTypeFromDescription;
  window.rrInventoryRows     = rrInventoryRows;        // v0.9.1716
  window.rrRecordingMode    = rrRecordingMode;
  window.rrSetRecordingMode = rrSetRecordingMode;
  window.rrIsRealOwner      = rrIsRealOwner;
} catch (e) {}

// ── Brand copy — SINGLE SOURCE OF TRUTH (v0.9.997, Brad) ────────────────
// The tagline used to be typed out separately in the beta gate and TWICE in
// the sign-in screen — which is exactly how it ended up rendering twice on
// the sign-in page. It lives here now: change it once, every screen follows.
// The app covers EVERY era (prewar, postwar, modern) and EVERY maker
// (Lionel, Atlas, MTH, Weaver, Williams...) — keep this copy maker-neutral.
const BRAND_TAGLINE = 'Model Train Collection Tracker';
// v0.9.1327 — THE CATALOGUE SIZE, COUNTED, IN ONE PLACE.
//
// The app was making this claim in two places with two different numbers: the
// sign-in screen said "130,000+ items already catalogued" while the Master
// Catalog page said "search all 60,000+ items". Both were typed by hand, so
// both were guesses, and they could not both be right.
//
// Counted 2026-08-04 against the live master sheet: 135,159 items across the
// 22 item tabs. (Plus ~3,300 rows on the non-item tabs — boxes, sets, catalogs,
// instruction sheets, paper, companions, service tools, science, construction —
// for ~138,500 rows in total.) Biggest tabs: MTH O 31,925 ·
// Lionel MPC-Modern 23,249 · Atlas N 17,554 · Atlas HO 15,972 ·
// Atlas O 12,963 · Weaver O 12,567.
//
// Method matters, because the first pass got it wrong twice: the header is on
// ROW 1 and data starts on ROW 2 (a scan from row 3 loses one row per tab and
// reads the first data row as a header), and columns must be resolved by NAME
// using MASTER_COL_SPEC's aliases — the Atlas tabs head the column 'Item #'
// where the Lionel tabs say 'Item Number', so a name list missing 'item'
// silently reports all four Atlas tabs as empty.
//
// So "130,000+" is true and deliberately conservative on either reading, and
// "60,000+" understated the catalogue by more than half. Stated ONCE here, per
// the single-source-of-truth rule, so the next person to change the master
// cannot leave a stale number behind on a screen they forgot about.
//
// Re-count before changing it: config.js has MASTER_SHEET_ID, and the count is
// column A of every item tab from row 3 down.
//
// siteupdate — RE-COUNTED 2026-12-08 against the live master sheet with the website's
// scale counter (_Claude_Work_Files\scale_counts\count_scales.js — the live app's own
// item tabs and scale rule, header on ROW 1, every non-blank row): 239,009 items across
// the 71 item tabs that have rows (74 listed; parts catalogs left out). Biggest: MTH O
// 32,518 · Other HO Brands 24,055 · Lionel MPC-Modern 22,246 · Atlas N 17,560 · Atlas HO
// 17,155 · Atlas O 14,440 ·
// Weaver O 12,917 · Walthers HO 11,176 · Athearn HO 10,172. Rounded DOWN to the nearest
// 500 — [stated] Brad 2026-11-29 "if we have 1900, we say 1500" — the same rule as the
// /scales/ page, which takes its total from THIS line (tools/site/build-scales-page.js).
//
// (earlier) v0.9.1823 — RE-COUNTED 2026-09-27 against the live master sheet, through the
// app's own full-catalog index (state.masterByItemAll, every era): 160,654 items
// across the 43 item tabs (Pre-War included; the six PARTS catalogs — 104,710
// rows — are parts, not items, and are left out; so are the ~3,300 box / set /
// paper / instruction-sheet rows). 265,364 rows in all. Biggest tabs: MTH O
// 32,080 · Lionel MPC-Modern 22,338 · Atlas N 17,554 · Atlas HO 15,972 ·
// Atlas O 12,959 · Weaver O 12,699 · Micro-Trains N 7,277. So "160,000+" is
// the round-DOWN of the item count and true on either reading. [stated] Brad:
// yes to 160,000+. The preview landing page (/preview-1051ec16/) is static and
// cannot read this file — photo-inbox-tests §284 holds it to THIS value.
const BRAND_CATALOG_COUNT = '239,000+';
const BRAND_BLURB   = 'A web-based inventory tool for model train collectors. '
                    + 'Track every item, variation, and box in your collection '
                    + '— across every era and every maker.';
// Wordmark: cream with the orange accent on "Rail" (matches the rest of the
// app). Callers set their own font-size on the wrapper element.
const BRAND_WORDMARK_HTML =
  'The <span style="color:var(--t-accent)">Rail</span> Roster';
if (typeof window !== 'undefined') {
  window.BRAND_TAGLINE = BRAND_TAGLINE;
  window.BRAND_BLURB = BRAND_BLURB;
  window.BRAND_CATALOG_COUNT = BRAND_CATALOG_COUNT;
  window.BRAND_WORDMARK_HTML = BRAND_WORDMARK_HTML;
}

// ── Era definitions ──
const ERAS = {
  // 'all' is a meta-era that loads & caches data from every real era
  // and presents a unified collection. Used as the default for new
  // users (Session 116). Real eras follow.
  all:    { id: 'all',    label: 'All Collection', years: 'All Eras',   prefix: '',               manufacturer: '', _isAll: true },
  prewar: { id: 'prewar', label: 'Lionel Pre-War',     years: '1901-1942',  prefix: 'Lionel Pre-War', manufacturer: 'Lionel' },
  pw:     { id: 'pw',     label: 'Lionel Postwar',     years: '1945-1969',  prefix: 'Lionel PW',      manufacturer: 'Lionel' },
  mpc:    { id: 'mpc',    label: 'Lionel MPC/Modern',  years: '1970-Today', prefix: 'Lionel',         manufacturer: 'Lionel' },
  // Session 92 (Brad: "build it"): the S156 scaffold RESTORED — tabs now
  // exist in the master. mod_ho = modern Lionel HO (2018+ sets, 2003-05 HO
  // Challengers, current M-USA boxcars); mod_s = Lionel's American Flyer
  // S-gauge line. Badge/color/barcode configs kept these keys all along.
  mod_ho: { id: 'mod_ho', label: 'Lionel HO',   years: '1970-Today', prefix: 'Lionel HO',      manufacturer: 'Lionel' },
  mod_s:  { id: 'mod_s',  label: 'American Flyer S', years: '1970-Today', prefix: 'American Flyer', manufacturer: 'Lionel' },
  // v0.9.1686 (Session 90, Brad's tab plan for the Greenberg AF 2017 guide):
  // three S-gauge makers get their own eras + tabs — A.C. Gilbert's
  // original American Flyer line (1946-66, plus its catalogs and paper),
  // American Models (1981-), and S-Helper Service (1990-2012 — NASG dates S-Helper's first
  // trucks 1990, before its 1994 cars; Brad 2026-11-04 "Widen it").
  af_gilbert: { id: 'af_gilbert', label: 'American Flyer S (Gilbert)', years: '1946-1966', prefix: 'American Flyer', manufacturer: 'A.C. Gilbert' },
  am_s:       { id: 'am_s',       label: 'American Models S',          years: 'All',       prefix: 'American Models', manufacturer: 'American Models' },
  shelper:    { id: 'shelper',    label: 'S-Helper Service S',         years: '1990-2012', prefix: 'S-Helper',        manufacturer: 'S-Helper Service' },
  // v0.9.1690 (Session 90, Brad: "can we get marklin trains?"): Maerklin's
  // own product database (maerklin.de/en/service/product-database) is the
  // source — three gauges, three tabs, the house rule. LGB is Maerklin-owned
  // and already has its own era; these are the Maerklin-branded lines.
  marklin_h0: { id: 'marklin_h0', label: 'Marklin H0',      years: 'All', prefix: 'Marklin H0',      manufacturer: 'Marklin' },
  marklin_z:  { id: 'marklin_z',  label: 'Marklin Z',       years: 'All', prefix: 'Marklin Z',       manufacturer: 'Marklin' },
  marklin_1:  { id: 'marklin_1',  label: 'Marklin Gauge 1', years: 'All', prefix: 'Marklin Gauge 1', manufacturer: 'Marklin' },
  // v0.9.1693 (Session 90, Brad: Kato USA, models AND parts): three tabs —
  // models by scale, spare parts in their own tab so a locomotive search does
  // not return forty couplers. Source: katousa.com (the US store; Kato Japan
  // is a separate job). Kato prices are real USD list prices → msrp.
  kato_n:     { id: 'kato_n',     label: 'Kato N',          years: 'All', prefix: 'Kato N',          manufacturer: 'Kato' },
  kato_ho:    { id: 'kato_ho',    label: 'Kato HO',         years: 'All', prefix: 'Kato HO',         manufacturer: 'Kato' },
  kato_parts: { id: 'kato_parts', label: 'Kato Parts',      years: 'All', prefix: 'Kato Parts',      manufacturer: 'Kato' },
  // v0.9.1719: Micro-Trains Line (Talent, Oregon; owned by Atlas since 2023,
  // which is why half its downloads sit on download.atlasrr.com). N scale.
  // The tab was built from the maker's OWN published databases — ndatabs.xls
  // (7,184 rolling stock), nlocos.xls (93 locomotives) and carstyle.xls, which
  // maps an item number's first three digits to a body style and so gives the
  // item type for 99% of rows. Not a crawl: there was nothing to scrape.
  // NOTE: the N Scale Collector special runs (Lowell Smith commissions, "NSC"
  // numbers) are NOT in the maker's database — they were built by Micro-Trains
  // but never catalogued, and trovestar.com is where those live.
  microtrains_n: { id: 'microtrains_n', label: 'Micro-Trains N', years: 'All', prefix: 'Micro-Trains N', manufacturer: 'Micro-Trains' },
  // v0.9.1747: T-Reproductions, LLC (Norman Thomas, Johnson City TN; defunct).
  // NOT a Lionel reproduction house in the Williams/MTH sense: their line was
  // the Buddy L 3¼-inch-gauge pressed-steel outdoor railroad, made under
  // license, plus accessories and parts. The Lionel-pattern tinplate
  // accessories collectors know them for (129 terrace, 840 power house,
  // 114/115/116 station, 300 Hellgate) appear on their site only as a parts
  // list. 44 rows, built from the maker's own website as captured by the
  // Wayback Machine (see T_REPRODUCTIONS_SOURCE_2026-09-14.md). Item numbers
  // are exactly as the site printed them, collisions included (Variation
  // separates them) — nothing invented.
  trepro: { id: 'trepro', label: 'T-Reproductions', years: 'All', prefix: 'T-Reproductions', manufacturer: 'T-Reproductions' },
  // v0.9.1749: the Lionel PARTS catalog — one row per part number, with the
  // items it fits, from Trainz's 684 exploded parts diagrams (postwar through
  // LTI; six American Flyer sheets ride along, Gauge column says S). It is a
  // LOOKUP-ONLY era (see LOOKUP_ONLY_ERAS): never loaded for browsing, always
  // in the background lookup index, so the drawer's "fits" line and the parts
  // popup can answer from it without 30,000 parts landing in Master Catalog.
  lionel_parts: { id: 'lionel_parts', label: 'Lionel Parts', years: 'All', prefix: 'Lionel Parts', manufacturer: 'Lionel' },
  // v0.9.1750: the MTH parts catalog, from MTH Parts & Sales' exploded-view
  // part lists (the official parts arm): part number, name, price, stock,
  // callout, and the model families / products each list serves. Lookup-only,
  // like lionel_parts.
  // v0.9.1759: partsOfficial = this catalog IS the maker's own parts store, so
  // a part's page may be opened directly — but only when the user picks "The
  // maker's own store" in the Need-a-part dropdown (Brad, Sept 16: no maker's
  // site linked on its own). A dealer catalog (Trainz, Train Tender) never
  // carries this flag: its lines link to a web search of the part instead.
  mth_parts: { id: 'mth_parts', label: 'MTH Parts', years: 'All', prefix: 'MTH Parts', manufacturer: 'MTH', partsOfficial: true },
  // v0.9.1755 (Brad, 2026-09-15: "own tab", "Lionel only", "fits only when the
  // catalog knows it"): The Train Tender's Lionel parts lists (ttender.com) —
  // postwar, prewar, the letter-prefix parts, OO and the LTI modern pages, one
  // row per part number, bulk prices folded into Notes. Lookup-only, like
  // lionel_parts. partsLink = the word the drawer puts on the row's link (the
  // site has no diagrams; the link opens its price list).
  traintender_parts: { id: 'traintender_parts', label: 'Train Tender Parts', years: 'All', prefix: 'Train Tender Parts', manufacturer: 'Lionel', partsLink: 'listing' },
  // nolionelstore (2026-11-16, [stated] Brad "the parts yes"): Lionel's own parts store
  // (lionelsupport.com, 'Lionel Store Parts', v0.9.1756) is OUT until Lionel gives written
  // permission — its terms forbid copying the store into a database. Listed in
  // RETIRED_ERA_IDS below so every device drops the copy it saved. To bring it back:
  // PLAN_2026-11-16_LIONEL_STORE_PARTS_PULLDOWN.md ("To put it back").
  // v0.9.1802 (Brad, 2026-09-26: Atlas parts on the Maintenance page "the same
  // way as MTH"): Atlas's own parts, read off its parts-diagram PDFs (O and HO
  // first, N to follow). Lookup-only. Each part row's "Parts Lists" names the
  // diagram(s) it is printed on; an Atlas item reaches them through the same
  // matcher that picks its "Parts diagram" buttons (atlas-diagrams-config.js).
  // partsOfficial: the row's link IS Atlas's own diagram for the part, labelled
  // partsLink. partsVarIsIndex: Variation only keeps two names Atlas printed
  // with one number apart — it is not a variation to show.
  atlas_parts: { id: 'atlas_parts', label: 'Atlas Parts', years: 'All', prefix: 'Atlas Parts', manufacturer: 'Atlas', partsLink: 'Atlas diagram', partsOfficial: true, partsVarIsIndex: true },
  atlas:  { id: 'atlas',  label: 'Atlas O',     years: 'All',        prefix: 'Atlas O',        manufacturer: 'Atlas' },
  // Session 174 (Brad): Atlas HO/N/Z tabs exist & are populated in the master
  // sheet (added in the 2026-07-21 merge) but were never wired up, so ~33.5k
  // items never loaded. Adding them here loads them like any other era.
  atlas_ho: { id: 'atlas_ho', label: 'Atlas HO',    years: 'All',        prefix: 'Atlas HO',       manufacturer: 'Atlas' },
  atlas_n:  { id: 'atlas_n',  label: 'Atlas N',     years: 'All',        prefix: 'Atlas N',        manufacturer: 'Atlas' },
  atlas_z:  { id: 'atlas_z',  label: 'Atlas Z',     years: 'All',        prefix: 'Atlas Z',        manufacturer: 'Atlas' },
  mth_o:        { id: 'mth_o',        label: 'MTH O',         years: '1995-Today', prefix: 'MTH O',        manufacturer: 'MTH' },   // v0.9.1844: measured on the tab — 1,574 rows 1995–99, 1,934 rows 2025–26 (was 2000-2020)
  mth_ho:       { id: 'mth_ho',       label: 'MTH HO',        years: '2006-2019', prefix: 'MTH HO',       manufacturer: 'MTH' },
  mth_s:        { id: 'mth_s',        label: 'MTH S Gauge',   years: '2013-2019', prefix: 'MTH S Gauge',  manufacturer: 'MTH' },
  mth_tinplate: { id: 'mth_tinplate', label: 'MTH Tinplate',  years: '1993-Today', prefix: 'MTH Tinplate', manufacturer: 'MTH' },   // v0.9.1844: measured — rows from 1993 to 2026 (was 2001-2020)
  mth_g:        { id: 'mth_g',        label: 'MTH G Scale',   years: '2001-Today', prefix: 'MTH G Scale',  manufacturer: 'MTH' },   // v0.9.1844: measured — 99 rows past 2019 (was 2001-2019)
  // Session 128: Lionel HO + S sub-eras. Sheet tabs scaffolded but mostly empty
  // — Brad will populate them with actual HO/S items over time.
  // Session 154: Weaver — O-scale manufacturer. "Ultra Line" / "Gold Line" are
  // model classes captured in the Category column, NOT separate data sources.
  // The user-facing Era filter stays prewar/postwar/modern.
  weaver: { id: 'weaver', label: 'Weaver O', years: 'All',        prefix: 'Weaver O', manufacturer: 'Weaver' },
  // Session 155: RMT (Ready Made Trains) — O-gauge manufacturer.
  rmt:    { id: 'rmt',    label: 'RMT O',    years: 'All',        prefix: 'RMT O',    manufacturer: 'RMT' },
  // 2026-07-02: Menards — O-gauge store brand (Gold Line etc.). Tab starts
  // nearly empty; grows via the catalog-review pipe as boxes get scanned.
  menards: { id: 'menards', label: 'Menards O', years: 'All',     prefix: 'Menards O', manufacturer: 'Menards' },
  // Session 86: Menards split per-scale (the Atlas precedent). Brad:
  // "there is a menards o gauge tab so everything on that tab is o gauge.
  // we do need to add a menards ho tab." 25 HO rows moved + 39 new from
  // the 2026-08-26 menards.com crawl (503 products, 455 new items total).
  menards_ho: { id: 'menards_ho', label: 'Menards HO', years: 'All', prefix: 'Menards HO', manufacturer: 'Menards' },
  // 2026-07-28 (Brad): brands the app could not carry because they had no master
  // tab. K-Line and Williams came from the Trainz catalog crawl (2,658 and 1,201
  // models); Marx is the postwar tinplate maker Brad asked for. "Other O Brands"
  // is ONE tab for the long tail — AMT (14 items), KMT, Industrial Rail, Bowser
  // and friends. Each of those is too small to justify its own era and nav slot,
  // but collectors still own them, so the rows exist and can be uploaded to.
  kline:    { id: 'kline',    label: 'K-Line O',   years: '1975-2021', prefix: 'K-Line O',   manufacturer: 'K-Line' },   // v0.9.1844: K-Line by Lionel rows run to 2021 (was 1975-2006)
  williams: { id: 'williams', label: 'Williams O', years: 'All',       prefix: 'Williams O', manufacturer: 'Williams' },
  marx:     { id: 'marx',     label: 'Marx O',     years: '1927-2004', prefix: 'Marx O',     manufacturer: 'Marx' },   // v0.9.1844: the tab starts in 1927 and carries the 1990s Marx Trains reissues (was 1930-1975)
  other_o:  { id: 'other_o',  label: 'Other O Brands', years: 'All',   prefix: 'Other O',    manufacturer: '' },
  // 2026-07-19: 3rd Rail / Sunset Models (incl. Golden Gate Depot) — brass O.
  // No factory catalog numbers; itemNums are 3R-/GGD- road+model slugs from
  // the Wayback reconstruction (see 3RDRAIL_WAYBACK_PROGRESS.md in project).
  thirdrail: { id: 'thirdrail', label: '3rd Rail O', years: 'All', prefix: '3rd Rail O', manufacturer: '3rd Rail' },
  // 2026-07-20: USA Trains + LGB — G-scale manufacturers (Trainz crawl + official
  // sources; see USATRAINS_LGB_RECON.md in project).
  usatrains: { id: 'usatrains', label: 'USA Trains G', years: 'All', prefix: 'USA Trains G', manufacturer: 'USA Trains' },
  lgb:       { id: 'lgb',       label: 'LGB G',        years: 'All', prefix: 'LGB G',        manufacturer: 'LGB' },
  // Session 85 (Phase C): the nine catalog tabs imported in Session 84 —
  // 4,759 rows, verified row-for-row against their sources. Aristo-Craft
  // wound down ~2013 (closed catalog, gscale.net crawl); Accucraft is live
  // steam / large scale; Bachmann spans five tabs by scale (Brad's S84
  // decisions: HOn30 separate, "All Scales" is a real tab for track/tools/
  // scenery with no scale on the page). Source has no years — 'All', not
  // invented ranges.
  aristocraft:    { id: 'aristocraft',    label: 'Aristo-Craft G',      years: 'All', prefix: 'Aristo-Craft G',      manufacturer: 'Aristo-Craft' },
  accucraft:      { id: 'accucraft',      label: 'Accucraft G',         years: 'All', prefix: 'Accucraft G',         manufacturer: 'Accucraft' },
  bachmann_ho:    { id: 'bachmann_ho',    label: 'Bachmann HO',         years: 'All', prefix: 'Bachmann HO',         manufacturer: 'Bachmann' },
  bachmann_n:     { id: 'bachmann_n',     label: 'Bachmann N',          years: 'All', prefix: 'Bachmann N',          manufacturer: 'Bachmann' },
  bachmann_g:     { id: 'bachmann_g',     label: 'Bachmann Large G',    years: 'All', prefix: 'Bachmann Large G',    manufacturer: 'Bachmann' },
  bachmann_o:     { id: 'bachmann_o',     label: 'Bachmann O',          years: 'All', prefix: 'Bachmann O',          manufacturer: 'Bachmann' },
  bachmann_on30:  { id: 'bachmann_on30',  label: 'Bachmann On30',      years: 'All', prefix: 'Bachmann On30',       manufacturer: 'Bachmann' },
  bachmann_hon30: { id: 'bachmann_hon30', label: 'Bachmann HOn30',     years: 'All', prefix: 'Bachmann HOn30',      manufacturer: 'Bachmann' },
  bachmann_all:   { id: 'bachmann_all',   label: 'Bachmann All Scales', years: 'All', prefix: 'Bachmann All Scales', manufacturer: 'Bachmann' },
  // rosstab (2026-11-05, [stated] Brad "yes" to PLAN_2026-11-05_ROSS_TAB): Ross Custom
  // Switches — O-gauge track, switches and accessories. The master tab "Ross Custom
  // Switches" (215 rows, rossswitches.com) was imported 2026-11-03 but no list named it,
  // so the app never loaded it (Lars's RB2024 track-cleaning car was invisible). Ross
  // gives no years — 'All', not an invented range. label = prefix = the tab's name, so
  // _rrCatalogRowMaker's tab-prefix match finds the maker.
  ross:           { id: 'ross',           label: 'Ross Custom Switches', years: 'All', prefix: 'Ross Custom Switches', manufacturer: 'Ross Custom Switches' },
  // rosstab, part 2 ([stated] Brad "Yes, add GarGraves too"): GarGraves — flexible
  // track, switches and accessories, every product on gargraves.com (521 rows, tab
  // "GarGraves", written 2026-11-05 by the catalog-approval chat). It sells O, S, G,
  // HO, N, OO and Standard on one tab, so ERA_SCALE is blank on purpose (each row's
  // Gauge column says which, the bachmann_all pattern) and ERA_SCALES_MULTI lists the
  // scales its line belongs to in What I Collect. No years from the maker — 'All'.
  gargraves:      { id: 'gargraves',      label: 'GarGraves',            years: 'All', prefix: 'GarGraves',            manufacturer: 'GarGraves' },
  // sixtabs (2026-11-15, [stated] Brad "we need to add these to the master list with their
  // own tabs"; Melissa's makers, PLAN_2026-11-15_SIX_MAKERS.md): Bluford Shops (N freight
  // cars + N and HO cabooses, every item on bluford-shops.com) and Roundhouse (Athearn's
  // current RND line, all HO, every item on athearn.com). No model years from the makers — 'All'.
  // Athearn writes RND-1166 and RND1166 for two DIFFERENT cars; the number is kept as written.
  bluford_n:      { id: 'bluford_n',      label: 'Bluford Shops N',      years: 'All', prefix: 'Bluford Shops N',      manufacturer: 'Bluford Shops' },
  bluford_ho:     { id: 'bluford_ho',     label: 'Bluford Shops HO',     years: 'All', prefix: 'Bluford Shops HO',     manufacturer: 'Bluford Shops' },
  // blmaahm (2026-11-25), [stated] Brad 2026-11-25 "you build it" / "yes and ship it"; Melissa's
  // makers, PLAN_2026-11-15_SIX_MAKERS.md): BLMA (out of business — bought by Atlas in
  // 2016) and AHM (Associated Hobby Manufacturers, an importer, closed in the 1980s). No
  // maker list survives, so every row came from Trainz listings ([stated] Brad 2026-11-16
  // "yes", each row's Notes say "one source: Trainz"). Tabs written 2026-11-16, Master
  // Version 2.99 (MASTER_EDIT_2026-11-16_BLMA_AHM_TABS.md). No model years — 'All'.
  blma_n:         { id: 'blma_n',         label: 'BLMA N',               years: 'All', prefix: 'BLMA N',               manufacturer: 'BLMA' },
  blma_ho:        { id: 'blma_ho',        label: 'BLMA HO',              years: 'All', prefix: 'BLMA HO',              manufacturer: 'BLMA' },
  blma_z:         { id: 'blma_z',         label: 'BLMA Z',               years: 'All', prefix: 'BLMA Z',               manufacturer: 'BLMA' },
  ahm_ho:         { id: 'ahm_ho',         label: 'AHM HO',               years: 'All', prefix: 'AHM HO',               manufacturer: 'AHM' },
  ahm_n:          { id: 'ahm_n',          label: 'AHM N',                years: 'All', prefix: 'AHM N',                manufacturer: 'AHM' },
  // hotabs (2026-11-29, [stated] Brad 2026-11-28 17:39 CT "yes" to the plan, 18:00 CT "include
  // everything we can", 2026-11-29 08:11 CT "yes" to the ten tabs, 08:27 CT "yes" to this
  // build; customer Cyg Van / Tony, PLAN_2026-11-28_CYGVAN_HO_MAKERS.md): ten HO tabs whose
  // rows come from Trainz listings only (each row's Notes say "one source: Trainz"). Tabs
  // made empty 2026-11-29 (MASTER_EDIT_2026-11-29_TEN_HO_TABS.md); their rows wait in the
  // Office until this release lets the Commit write them. No maker years — 'All'.
  // "Other HO Brands" is the Other O Brands pattern: no maker of its own; each row names
  // its maker in its own Manufacturer cell (Central Valley, LaBelle, Varney …).
  bowser_ho:        { id: 'bowser_ho',        label: 'Bowser HO',        years: 'All', prefix: 'Bowser HO',        manufacturer: 'Bowser' },
  accurail_ho:      { id: 'accurail_ho',      label: 'Accurail HO',      years: 'All', prefix: 'Accurail HO',      manufacturer: 'Accurail' },
  intermountain_ho: { id: 'intermountain_ho', label: 'InterMountain HO', years: 'All', prefix: 'InterMountain HO', manufacturer: 'InterMountain' },
  ihc_ho:           { id: 'ihc_ho',           label: 'IHC HO',           years: 'All', prefix: 'IHC HO',           manufacturer: 'IHC' },
  branchline_ho:    { id: 'branchline_ho',    label: 'Branchline HO',    years: 'All', prefix: 'Branchline HO',    manufacturer: 'Branchline' },
  stewart_ho:       { id: 'stewart_ho',       label: 'Stewart HO',       years: 'All', prefix: 'Stewart HO',       manufacturer: 'Stewart' },
  tichy_ho:         { id: 'tichy_ho',         label: 'Tichy HO',         years: 'All', prefix: 'Tichy HO',         manufacturer: 'Tichy' },
  redcaboose_ho:    { id: 'redcaboose_ho',    label: 'Red Caboose HO',   years: 'All', prefix: 'Red Caboose HO',   manufacturer: 'Red Caboose' },
  tyco_ho:          { id: 'tyco_ho',          label: 'Tyco HO',          years: 'All', prefix: 'Tyco HO',          manufacturer: 'Tyco' },
  other_ho:         { id: 'other_ho',         label: 'Other HO Brands',  years: 'All', prefix: 'Other HO Brands',  manufacturer: '' },
  // hotabs2 (2026-12-01, [stated] Brad 2026-11-28 18:00 CT "include everything we can. we
  // can always update the list when we get permission", 18:37 CT "we will include all that
  // trainz has", 2026-11-30 20:45 CT "yes on their own tabs", 20:58 CT "yes" to the empty
  // tabs; PLAN_2026-11-28_CYGVAN_HO_MAKERS.md): the eight biggest Trainz HO makers get tabs
  // of their own instead of Other HO Brands. Rows from Trainz listings only (Notes: "one
  // source: Trainz") — athearn.com and walthers.com are still not used. No maker years — 'All'.
  // Roundhouse comes back under its old era id (roundhouse_ho, on hold since 2026-11-16 while
  // its rows were read from athearn.com): the new tab is read from Trainz. It starts empty and
  // fills when the Office commits its rows; old athearn.com Row IDs are not brought back.
  walthers_ho:      { id: 'walthers_ho',      label: 'Walthers HO',      years: 'All', prefix: 'Walthers HO',      manufacturer: 'Walthers' },
  athearn_ho:       { id: 'athearn_ho',       label: 'Athearn HO',       years: 'All', prefix: 'Athearn HO',       manufacturer: 'Athearn' },
  bli_ho:           { id: 'bli_ho',           label: 'Broadway Limited HO', years: 'All', prefix: 'Broadway Limited HO', manufacturer: 'Broadway Limited' },
  rapido_ho:        { id: 'rapido_ho',        label: 'Rapido HO',        years: 'All', prefix: 'Rapido HO',        manufacturer: 'Rapido' },
  roundhouse_ho:    { id: 'roundhouse_ho',    label: 'Roundhouse HO',    years: 'All', prefix: 'Roundhouse HO',    manufacturer: 'Roundhouse' },
  preiser_ho:       { id: 'preiser_ho',       label: 'Preiser HO',       years: 'All', prefix: 'Preiser HO',       manufacturer: 'Preiser' },
  faller_ho:        { id: 'faller_ho',        label: 'Faller HO',        years: 'All', prefix: 'Faller HO',        manufacturer: 'Faller' },
  concor_ho:        { id: 'concor_ho',        label: 'Con-Cor HO',       years: 'All', prefix: 'Con-Cor HO',       manufacturer: 'Con-Cor' },
  // ntabs (2026-12-04, [stated] Brad 2026-12-03 16:58 CT "thats fine" / "fine" to Athearn N and
  // Broadway Limited N getting their own tabs and every other N maker going on a new Other N
  // Brands tab; 17:04 CT "yes" to the empty tabs; 2026-12-04 10:04 CT "yes" to this build;
  // PLAN_2026-12-02_TRAINZ_REST.md, Chat 4): three N tabs whose rows come from Trainz listings
  // only (each row's Notes say "one source: Trainz"). Tabs made empty 2026-12-04, record
  // bb85d5ce (MASTER_EDIT_2026-12-03_TRAINZ_N_TABS.md); their rows go in through the Office
  // after this is live. No maker years — 'All'. "Other N Brands" is the Other HO Brands
  // pattern: no maker of its own; each row names its maker in its own Manufacturer cell
  // (Fox Valley Models, Con-Cor, Rapido Trains, Trix …).
  athearn_n:        { id: 'athearn_n',        label: 'Athearn N',        years: 'All', prefix: 'Athearn N',        manufacturer: 'Athearn' },
  bli_n:            { id: 'bli_n',            label: 'Broadway Limited N', years: 'All', prefix: 'Broadway Limited N', manufacturer: 'Broadway Limited' },
  other_n:          { id: 'other_n',          label: 'Other N Brands',   years: 'All', prefix: 'Other N Brands',   manufacturer: '' },
};
// Real-era IDs in load priority order (excluding 'all' meta-era).
const REAL_ERA_IDS = ['pw', 'mpc', 'mod_ho', 'mod_s', 'af_gilbert', 'am_s', 'shelper', 'prewar', 'atlas', 'atlas_ho', 'atlas_n', 'atlas_z', 'mth_o', 'mth_ho', 'mth_s', 'mth_tinplate', 'mth_g', 'marklin_h0', 'marklin_z', 'marklin_1', 'kato_n', 'kato_ho', 'kato_parts', 'microtrains_n', 'trepro', 'lionel_parts', 'mth_parts', 'traintender_parts', 'atlas_parts', 'weaver', 'rmt', 'menards', 'menards_ho', 'thirdrail', 'usatrains', 'lgb', 'kline', 'williams', 'marx', 'other_o', 'bowser_ho', 'accurail_ho', 'intermountain_ho', 'ihc_ho', 'branchline_ho', 'stewart_ho', 'tichy_ho', 'redcaboose_ho', 'tyco_ho', 'other_ho', 'walthers_ho', 'athearn_ho', 'bli_ho', 'rapido_ho', 'roundhouse_ho', 'preiser_ho', 'faller_ho', 'concor_ho', 'athearn_n', 'bli_n', 'other_n', 'aristocraft', 'accucraft', 'bachmann_ho', 'bachmann_n', 'bachmann_g', 'bachmann_o', 'bachmann_on30', 'bachmann_hon30', 'bachmann_all', 'ross', 'gargraves', 'bluford_n', 'bluford_ho', 'blma_n', 'blma_ho', 'blma_z', 'ahm_ho', 'ahm_n'];
// v0.9.1749: eras that exist for LOOKUPS ONLY. They are in REAL_ERA_IDS (so
// the background full-catalog index fetches and caches them, and the
// Yardmaster can file rows into their tab) but _isEraEnabled says no for
// them, so they never load at startup and never appear in Master Catalog.
// A parts catalog is the case: findMaster('2343-13') must answer, but nobody
// wants 30,000 screws in browse.
const LOOKUP_ONLY_ERAS = ['lionel_parts', 'mth_parts', 'traintender_parts', 'atlas_parts'];   // v0.9.1750: + MTH; v0.9.1755: + Train Tender; v0.9.1756: + Lionel's store (out again 2026-11-16, see RETIRED_ERA_IDS); v0.9.1802: + Atlas
if (typeof window !== 'undefined') window.LOOKUP_ONLY_ERAS = LOOKUP_ONLY_ERAS;
// nolionelstore (2026-11-16): catalogs the app READ ONCE and no longer does. Their saved
// copy on each device is deleted on start (_rrRetiredCatalogSweep, app-data.js), so data
// we were asked to take down does not linger in a member's browser. An id here must not
// also be in REAL_ERA_IDS (tests/nolionelstore_tests.js).
// noroundhouse (2026-11-16) put roundhouse_ho here (rows read from athearn.com, on hold);
// hotabs2 (2026-12-01) takes it back out — the Roundhouse HO tab is now read from Trainz.
const RETIRED_ERA_IDS = ['lionelstore_parts'];
if (typeof window !== 'undefined') window.RETIRED_ERA_IDS = RETIRED_ERA_IDS;
// v0.9.1934 — DUAL-SCALE ROWS FOLLOW EITHER LINE (Brad: "yes" — keep ONE row,
// show it to both). Kato sells power packs, turnout switches, cords and
// UniJoiners for N and HO track; they live ONCE, on the Kato N tab, Gauge
// "N/HO". Collecting the line on the LEFT also brings in the rows of the tab
// on the RIGHT whose own gauge includes the left line's scale — and only
// those rows (app.js rrDualScaleWanted / rrDualScaleTrim). One entry per pair.
const RR_DUAL_SCALE_SIBLINGS = { kato_ho: ['kato_n'], kato_n: ['kato_ho'] };
if (typeof window !== 'undefined') window.RR_DUAL_SCALE_SIBLINGS = RR_DUAL_SCALE_SIBLINGS;

// ── Master sheet tab names per era ──
// Session 154: scale per era — drives the want-list Scale filter (master
// Gauge column is only ~10% populated, so derive scale from the era).
const ERA_SCALE = {
  prewar: 'Standard', mth_tinplate: 'Standard',
  pw: 'O', mpc: 'O', mod_ho: 'HO', mod_s: 'S', atlas: 'O', mth_o: 'O', weaver: 'O', rmt: 'O', menards: 'O', menards_ho: 'HO', thirdrail: 'O',
  kline: 'O', williams: 'O', marx: 'O', other_o: 'O',
  ross: 'O',   // rosstab — O gauge (one row is O-27; the row's Gauge column says so)
  gargraves: '',   // rosstab — O, S, G, HO, N, OO and Standard on one tab; blank on purpose (the row's Gauge column says which)
  usatrains: 'g', lgb: 'g',
  // Session 85 (Phase C). On30/HOn30 are their own scales (Brad: "a
  // different thing to shop for"); bachmann_all is track/tools/scenery
  // with no scale — blank on purpose, same meaning as a missing key, kept
  // explicit so nobody "fixes" the gap.
  aristocraft: 'g', accucraft: 'g', bachmann_g: 'g',
  bachmann_ho: 'HO', bachmann_n: 'N', bachmann_o: 'O',
  bachmann_on30: 'On30', bachmann_hon30: 'HOn30', bachmann_all: '',
  mth_ho: 'HO',
  mth_s: 'S',
  af_gilbert: 'S', am_s: 'S', shelper: 'S',   // v0.9.1686
  marklin_h0: 'HO', marklin_z: 'Z', marklin_1: 'G',   // v0.9.1690 — Maerklin Gauge 1 is 1:32 on 45mm track, the same track as G
  kato_n: 'N', kato_ho: 'HO', kato_parts: '',   // v0.9.1693 — parts span both scales; blank on purpose (same meaning as bachmann_all)
  microtrains_n: 'N',   // v0.9.1719
  bluford_n: 'N', bluford_ho: 'HO',   // sixtabs (2026-11-15); roundhouse_ho on hold 2026-11-16 (noroundhouse)
  blma_n: 'N', blma_ho: 'HO', blma_z: 'Z', ahm_ho: 'HO', ahm_n: 'N',   // blmaahm (2026-11-25)
  bowser_ho: 'HO', accurail_ho: 'HO', intermountain_ho: 'HO', ihc_ho: 'HO', branchline_ho: 'HO',   // hotabs (2026-11-29)
  stewart_ho: 'HO', tichy_ho: 'HO', redcaboose_ho: 'HO', tyco_ho: 'HO', other_ho: 'HO',
  walthers_ho: 'HO', athearn_ho: 'HO', bli_ho: 'HO', rapido_ho: 'HO', roundhouse_ho: 'HO',   // hotabs2 (2026-12-01)
  preiser_ho: 'HO', faller_ho: 'HO', concor_ho: 'HO',
  athearn_n: 'N', bli_n: 'N', other_n: 'N',   // ntabs (2026-12-04)
  lionel_parts: '',   // v0.9.1749 — parts span O and S; blank on purpose (same meaning as kato_parts)
  mth_parts: '',      // v0.9.1750 — parts span O, HO, S, G and tinplate; blank on purpose
  traintender_parts: '',   // v0.9.1755 — parts span O, OO and G; blank on purpose (the row's Gauge column says which)
  atlas_parts: '',         // v0.9.1802 — O, HO and N parts on one tab (the Gauge column says which); blank on purpose
  trepro: '3¼"',     // v0.9.1747 — Buddy L 3¼-inch gauge; no other era runs on it
  mth_g: 'G',
  atlas_ho: 'HO', atlas_n: 'N', atlas_z: 'Z',
};
if (typeof window !== 'undefined') window.ERA_SCALE = ERA_SCALE;

// v0.9.1503 (Brad's missing Pre-War on the phone): eras that SPAN scales.
// Lionel made O gauge alongside Standard from 1915; MTH Tinplate reproduces
// both. ERA_SCALE above keeps each era's flagship scale for display -- but
// anything that FILTERS by scale must consult this too, or prewar O items
// vanish behind a Scale O pick (measured: the Quick Capture picker hid
// Pre-War entirely, and lookups demoted the prewar No. 25, under Scale O).
// Menards sells O and HO lines (Brad, same session) -- one catalog for now.
// Session 86: menards REMOVED — the tab is pure O now that Menards HO
// exists (25 HO rows moved there 2026-08-26). One catalog, one scale.
const ERA_SCALES_MULTI = { prewar: ['O', 'Standard'], mth_tinplate: ['O', 'Standard'],
  gargraves: ['O', 'S', 'G', 'HO', 'N', 'Standard'] };   // rosstab: the scales GarGraves sells ([stated] Brad 2026-11-05 "Under all six scales"); its OO rows read as Standard (_scalesOfGauge)
if (typeof window !== 'undefined') window.ERA_SCALES_MULTI = ERA_SCALES_MULTI;

// ── 2026-12-13 (dashmakers; customer Jeffrey, [stated] Brad 16:44 CT "Yes" to
// PLAN_2026-12-13_DASHBOARD_MAKERS_ROADS.md) ─────────────────────────────────
// Which Dashboard line a copy with NO era of its own (typed in by hand) is counted
// on. The maker the collector picked is looked up in ERAS' own `manufacturer`
// names (THE list of makers — no second list here); this table only says what
// to do when ONE maker has several catalogs and the copy's own Scale/Gauge does
// not choose between them (today's answers, kept), which catalogs are never a
// copy's line (parts catalogs), the few names collectors type that are not a
// catalog's maker name, and the line for a maker no catalog carries — never
// Lionel Postwar ("no quiet fill-ins", 2026-11-03).
// Keys are maker names squeezed to letters and digits, lower case ("K-Line" → kline).
const RR_DASH_MAKERS = {
  defaults: { lionel: 'pw', mth: 'mth_o', atlas: 'atlas', kato: 'kato_n', marklin: 'marklin_h0',
              bachmann: 'bachmann_all', americanflyer: 'af_gilbert' },
  // a typed name that STARTS with one of these → the catalog maker's own name (squeezed); longest wins
  aliases:  { gilbert: 'acgilbert', sunset: '3rdrail', sunsetmodels: '3rdrail', goldengatedepot: '3rdrail',
              railking: 'mth', mikestrainhouse: 'mth', maerklin: 'marklin', bli: 'broadwaylimited', mtl: 'microtrains',
              lti: 'lionel', af: 'americanflyer', americanflyerbylionel: 'lionel' },
  notALine: ['all', 'lionel_parts', 'mth_parts', 'traintender_parts', 'atlas_parts', 'kato_parts'],
  otherKey: 'other_makers',
  otherLabel: 'Other makers',
};
if (typeof window !== 'undefined') window.RR_DASH_MAKERS = RR_DASH_MAKERS;
// How many road names the Dashboard's "Top Road Names" shows — the app card and
// the sheet's Dashboard tab alike (dashmakers: the sheet used to show six, the card five).
const RR_DASH_TOP_ROADS = 5;
if (typeof window !== 'undefined') window.RR_DASH_TOP_ROADS = RR_DASH_TOP_ROADS;
// The Dashboard photo strip's direction (2026-12-20, tickerdir). Customer Paul Harris:
// with the right-side view as the main picture, an engine "runs backwards" while the
// strip drifts right-to-left. [stated] Brad 2026-12-20 22:07 CT "Direction button".
// Left to right is where a new strip starts (a right-side picture drives forward);
// the ⇄ button beside the speed arrows flips it, and the choice follows the account.
const RR_TICKER_DIR = {
  key: 'lv_dash_ticker_dir',   // an account setting (_prefSet): 'ltr' | 'rtl'
  start: 'ltr',                // never chosen = this
  ltr: { icon: '→', title: 'Photos move left to right — click to reverse', aria: 'Photos move left to right. Reverse the direction' },
  rtl: { icon: '←', title: 'Photos move right to left — click to reverse', aria: 'Photos move right to left. Reverse the direction' },
};
if (typeof window !== 'undefined') window.RR_TICKER_DIR = RR_TICKER_DIR;

// stdmodern (2026-11-08, [stated] Brad: "there are many standard guage lionel
// modern trains, they have mth badge. see whats going on" -> "yes" to
// PLAN_2026-11-08_LIONEL_STANDARD_MODERN, Part C): the OTHER scales a few rows
// of a one-scale line may be. Lionel MPC-Modern is an O gauge catalog, but
// Lionel's own 1988-1992 Standard gauge Classics (13100 390E, 13101 384E, 13103
// Blue Comet ...) sit on the same tab. A row on such a line whose OWN Gauge cell
// names one of these scales reads as that scale only; every other row (a blank
// Gauge included — 20,000+ Lionel modern rows) keeps the line's one scale, as
// before. This does NOT put the line under that scale: What I Collect and the
// Scale pickers still read ERA_SCALE / ERA_SCALES_MULTI only. A line already in
// ERA_SCALES_MULTI (MTH Tinplate: Standard, and O) needs no entry here — its
// other scales count the same way. Read by rrLineRowScales (app.js) only — the
// rule itself is rrRowOwnLineScale beside it.
// [stated] Brad 2026-11-08 17:38 CT: 19 Standard gauge trains stay on the MTH O tab
// with Gauge "Standard" — "If they show up when someone searches standard and not
// show up when someone is searching o. That's fine." "Standard O" is an O spelling
// (_scalesOfGauge) and stays O on every line.
const RR_LINE_ROW_SCALES = { mpc: ['Standard'], mth_o: ['Standard'] };
if (typeof window !== 'undefined') window.RR_LINE_ROW_SCALES = RR_LINE_ROW_SCALES;

// ── THE BOOK COPIES THE MASTER DELETES — ONE table (zerobridge, 2026-11-08) ──
// [stated] Brad 2026-11-08 (PLAN_2026-11-08_LIONEL_STANDARD_MODERN): the master
// deletes 440 reference-book copies (Write 2 of FINAL_RECORD.json: 374 Lionel
// MPC-Modern 11- copies, 11 MTH O doubles, 55 MTH Tinplate "Greenberg Book"
// copies). A collector's saved copy of one of them must land on the row that
// keeps that train. 20:17 CT "yes" (Q7 / Q8): where MTH files the train as a
// -0 / -1 pair (11-1005-0 Traditional, 11-1005-1 Proto-Sound) it is the "-0"
// row — the "-1" when MTH has no "-0"; the collector can switch with Change
// catalog entry. Each keeper is FINAL_RECORD's own re-point for that row, by Row
// ID — no rule guesses it. The 18 copies Brad called "unsure" (Q6: delete,
// nothing copied; the book's words describe a neighbouring train) have no
// re-point in the record. The app saves a copy by its NUMBER — the one on the
// box — so each of them lands on MTH's row of that same number (the -0 of a
// pair), added at the end with that reason; 11-1006 has no MTH row of its
// number and is not here.
// Read by rrBookCopyRedirect / _rrBookCopyPairFits (app-data.js) only.
// Deleted Row ID: [its era, its item number, its variation, the keeper's Row ID, the keeper's item number].
const RR_BOOK_COPY_REDIRECT = {
  id: 'stdmodern-write2-2026-11-08',
  rows: {
    'MRBYH6C8FF': ['mpc', '11-1005', '', 'CU89458CGD', '11-1005-0'],
    'RV2X5W24XT': ['mpc', '11-1008', '', 'AVBWD8H33Y', '11-1008-0'],
    'XZ2SFA87VN': ['mpc', '11-1009', '', 'X38TURUXEV', '11-1009-0'],
    'QQUVRPFFS6': ['mpc', '11-1012', '', 'S96Q6V24MF', '11-1012-0'],
    'NCFTYHVMSP': ['mpc', '11-1013', '', '8YNAKHBE3M', '11-1013-0'],
    'BD7YPBDA8R': ['mpc', '11-1014', '', '7BNHYRW93M', '11-1014-0'],
    'HCZBUJGJPY': ['mpc', '11-1015', '', '3UKFENJPX2', '11-1015-0'],
    'KVMCWMRHTD': ['mpc', '11-1016', '', 'WXGM5P3G62', '11-1016-0'],
    'J657QD2RMY': ['mpc', '11-1020', '', 'SYSBDEGXM7', '11-1020-0'],
    'JACUJWGKJT': ['mpc', '11-1021', '', 'JMDF4RH39S', '11-1021-0'],
    '5R4GUKX2WF': ['mpc', '11-1043', '', 'RWAXPQP8QD', '11-1043-1'],
    'BR36UNDVXE': ['mpc', '11-2009', '', 'WRTKUTWUP5', '11-2009-0'],
    'Z2TVH2U748': ['mpc', '11-2010', '', 'HUEUEVZ8JQ', '11-2010-0'],
    '4KKCDR5MBU': ['mpc', '11-2018', '', 'AV8FZVMQ3T', '11-2018-0'],
    '2CSCFSR9J6': ['mpc', '11-2019', '', 'K97R6F9CRG', '11-2019-0'],
    'J4HVCXT788': ['mpc', '11-2020', '', '2QBXU2JD39', '11-2020-0'],
    'JVK2PAPEMU': ['mpc', '11-2021', '', 'TS782VDDNR', '11-2021-0'],
    'T5F78D9FZ2': ['mpc', '11-2022', '', 'TJHS8XQSTN', '11-2022-0'],
    'M8DUQHKAKP': ['mpc', '11-2023', '', 'FVF3FEFJDB', '11-2023-0'],
    'EUP8FGQFSF': ['mpc', '11-5001', '', 'HDYV82AHQX', '11-5001-1'],
    'K7S2KKXYD4': ['mpc', '11-5004', '', 'TJYUMEEPHQ', '11-5004-1'],
    '4V3M7R76QY': ['mpc', '11-5006', '', 'NNAFN2KJV2', '11-5006-1'],
    'SE6BWQZHD6': ['mpc', '11-5501', '', 'X8DDB4MXVV', '11-5501-1'],
    '7NK4CTYYMD': ['mpc', '11-5502', '', 'CJ98ZXT9ME', '11-5502-1'],
    'BZNW9GWGUS': ['mpc', '11-5509', '', 'G7UF23VHQA', '11-5509-0'],
    'NSWAX7WQFE': ['mpc', '11-6005', '', '9GRUEA3H5E', '11-6005-1'],
    'K2RKES7A7U': ['mpc', '11-6006', '', '8XS3UBBK8A', '11-6006-1'],
    'TXEQHXE359': ['mpc', '11-6007', '', 'GVCU846MB6', '11-6007-1'],
    'DS9PQ7H3NK': ['mpc', '11-6008', '', 'KS8QRXRR3K', '11-6008-1'],
    'JE5YYDBMNR': ['mpc', '11-6009', '', 'QWTQJ7MAC4', '11-6009-1'],
    'XMEBJUQMY5': ['mpc', '11-6010', '', 'E5C4EATEDG', '11-6010-1'],
    'R65GXAGEDH': ['mpc', '11-6012', '', 'HNZBBM7MSB', '11-6012-0'],
    'FJRVKDX32Y': ['mpc', '11-6013', '', 'WUUY86C32J', '11-6013-0'],
    'XJ84C2XRAA': ['mpc', '11-6014', '', 'R82347DYBB', '11-6014-0'],
    'HC5NDTZA55': ['mpc', '11-6017', '', 'PPPNYKY7BK', '11-6017-0'],
    'T3WUNWZEJQ': ['mpc', '11-6018', '', 'ZGZ7FBKHK8', '11-6018-0'],
    'AXH27UP7RA': ['mpc', '11-6019', '', 'Z5C74XJC34', '11-6019-0'],
    'YAQRWW8Y8S': ['mpc', '11-6020', '', '6FQXX3EARA', '11-6020-0'],
    '62UEN6TC55': ['mpc', '11-6021', '', 'Q7HAB7K22K', '11-6021-0'],
    'ZJAU5EPRSM': ['mpc', '11-6023', '', '83YVMVECQQ', '11-6023-0'],
    'HZD8B7APDU': ['mpc', '11-6024', '', 'XXWCXJTAMY', '11-6024-0'],
    '2ZWBDGFST2': ['mpc', '11-6025', '', 'UTUCCGK8RP', '11-6025-0'],
    'E8X6UQ4BW9': ['mpc', '11-6028', '', '7GEPG38B9C', '11-6028-0'],
    'ZNZXC2ZJ3B': ['mpc', '11-6029', '', 'J8QCKDYZE5', '11-6029-0'],
    '699UQVU98Y': ['mpc', '11-6030', '', 'S7EKMVDQVG', '11-6030-1'],
    '63BGD57628': ['mpc', '11-6031', '', 'X9VXZZ5ZG9', '11-6031-0'],
    'Y86QMP9M96': ['mpc', '11-6033', '', '8NX886KCVE', '11-6033-0'],
    '4S9YMA9DSQ': ['mpc', '11-6036', '', 'WY5RTUFEXX', '11-6036-0'],
    '9MSW6JPPAM': ['mpc', '11-6037', '', 'S8B5NZDYRP', '11-6037-0'],
    'FB5FWBXQBW': ['mpc', '11-6038', '', 'PGYJGJJTAG', '11-6038-0'],
    '9YSPCMHEW4': ['mpc', '11-6039', '', 'B5CPK4R433', '11-6039-0'],
    '6P2PEGJYT3': ['mpc', '11-6040', '', 'QRMWWZ5SHE', '11-6040-0'],
    'DBTJ9TX9YX': ['mpc', '11-6041', '', 'TA6HNDHHNZ', '11-6041-0'],
    '368M7V2YGY': ['mpc', '11-6046', '', 'PUNUB2ZNCU', '11-6046-0'],
    '7NUXJW9JEV': ['mpc', '11-6047', '', 'PKXAF7ZMJ7', '11-6047-0'],
    'MM9FJJS99K': ['mpc', '11-6048', '', 'M44ET5ANVB', '11-6048-0'],
    'Z2WFNFMBDX': ['mpc', '11-6050', '', '98VGFA66JV', '11-6050-0'],
    'MEX58FXVXU': ['mpc', '11-6051', '', 'PGV25UNPFA', '11-6051-0'],
    '6FUHXTWV4D': ['mpc', '11-6052', '', '4TTJFZYUEJ', '11-6052-0'],
    '64B3TPYXB4': ['mpc', '11-6053', '', 'NHUFJT37XT', '11-6053-0'],
    'FFQFJG2CPT': ['mpc', '11-6054', '', 'WQC8Y48T6N', '11-6054-0'],
    'QKW3ZCQ7YN': ['mpc', '11-6055', '', '95CX6S8GE5', '11-6055-0'],
    'J65XCVVWQW': ['mpc', '11-6056', '', 'WKGJD2YXCG', '11-6056-1'],
    'MH398W3CVX': ['mpc', '11-6061', '', 'UN2ZZ473PJ', '11-6061-1'],
    'XEPD97GNYM': ['mpc', '11-6062', '', '2SC8NJNMGV', '11-6062-1'],
    'BPNQ24X388': ['mpc', '11-30088', '', 'J7WN4Y6D6Y', '11-30088'],
    'ZTXZ37QKFD': ['mpc', '11-30089', '', '6J9HUCCNGG', '11-30089'],
    'XFX5YGAF8Y': ['mpc', '11-30090', '', '27BA6W52D5', '11-30090'],
    '93TSK2QW5E': ['mpc', '11-30091', '', 'XR4V54EECJ', '11-30091'],
    'JW9MZANY7V': ['mpc', '11-30092', '', 'X9GQQUVKBH', '11-30092'],
    'QWH33YW3A2': ['mpc', '11-30093', '', 'PWTQGGCUMW', '11-30093'],
    'SGME2F7946': ['mpc', '11-30094', '', 'GKFZWVAT59', '11-30094'],
    'DFQ9WADQYQ': ['mpc', '11-30095', '', 'X99UCCKQY9', '11-30095'],
    'MD9VPS5F6F': ['mpc', '11-30096', '', 'V9QCBVRJXX', '11-30096'],
    'FNRZK936TJ': ['mpc', '11-30097', '', 'EGYX7CGNPK', '11-30097'],
    'CFGJBR45H3': ['mpc', '11-30098', '', 'QRA3F84RS8', '11-30098'],
    'NP3W2B7NT4': ['mpc', '11-30099', '', 'UWXV2WNZ56', '11-30099'],
    'KU7WWC9P5G': ['mpc', '11-30100', '', 'JEUFGKJF4H', '11-30100'],
    '8ZQNC8KC3U': ['mpc', '11-30101', '', '3D7P6Q8UKW', '11-30101'],
    '9FA82U8QNU': ['mpc', '11-30102', '', 'KJ4YPHDZSM', '11-30102'],
    '4VZHMFAQQJ': ['mpc', '11-30103', '', '3ZFX2CS393', '11-30103'],
    'X5D7CB2A9J': ['mpc', '11-30149', '', 'DYGY2Q2XH4', '11-30149'],
    'JS7BMZ82Y9': ['mpc', '11-40004', '', 'JA4JR67VBS', '11-40004'],
    '8QNPWVGDVT': ['mpc', '11-40005', '', '2S6WU5HFU5', '11-40005'],
    '5F8BYGUQNH': ['mpc', '11-40024', '', '2XGFTEZJY2', '11-40024'],
    'ST7MKHJHNG': ['mpc', '11-40025', '', 'W7J2A6ZHB3', '11-40025'],
    'WKHBS5ESCS': ['mpc', '11-40026', '', '8EGTBVSK4G', '11-40026'],
    'ZB8QNKU9MK': ['mpc', '11-40043', '', '7MPPC57K2D', '11-40043'],
    'M4CFGFR6PB': ['mpc', '11-40044', '', 'BQTR6NQ5CD', '11-40044'],
    'U9JVHS6W3F': ['mpc', '11-40045', '', '2Z3K48P4M3', '11-40045'],
    'CJE9FREMFH': ['mpc', '11-40046', '', 'VK6PT3RMJM', '11-40046'],
    'KGUMK7V7ZG': ['mpc', '11-40047', '', '43X437TEDX', '11-40047'],
    'NWGM7NZSQM': ['mpc', '11-40048', '', 'NQRPCZYWGH', '11-40048'],
    '47AHP3EJW7': ['mpc', '11-60033', '', 'U6PMK7CCWF', '11-60033'],
    'KHJBNWE4MT': ['mpc', '11-70002', '', 'Q6RBPXCEW7', '11-70002'],
    'X3MEQ9X6PM': ['mpc', '11-70003', '', 'D863A3XCYD', '11-70003'],
    '8UJ3GDF6FS': ['mpc', '11-70004', '', 'QG6AXEFRZG', '11-70004'],
    'SZG3W8CAES': ['mpc', '11-70005', '', 'K9M5UYSU2G', '11-70005'],
    'K2UK2XYVR9': ['mpc', '11-70006', '', 'B7D9TCX49V', '11-70006'],
    'AGFPPW9Z39': ['mpc', '11-70007', '', '8RC99XDVRN', '11-70007'],
    'MF4AXPH7N5': ['mpc', '11-70008', '', 'SC7EFJJKQC', '11-70008'],
    'PTSBUWBAX7': ['mpc', '11-70009', '', '2UXATGCCB6', '11-70009'],
    '6QAXJQ55SH': ['mpc', '11-70010', '', 'N5Z5UQ9E2M', '11-70010'],
    '3VDUHHBQGJ': ['mpc', '11-70011', '', 'RJSA9QFME2', '11-70011'],
    '5YYJZU8WQB': ['mpc', '11-70012', '', 'JBW2ABNUPY', '11-70012'],
    'B3X55TDQ6K': ['mpc', '11-70013', '', '5876CMSG3J', '11-70013'],
    '3KH3XP24RZ': ['mpc', '11-70014', '', 'D6KTWFJZCT', '11-70014'],
    'N64EW852FF': ['mpc', '11-70015', '', '8KKP5VD6ND', '11-70015'],
    '4U8E773XB3': ['mpc', '11-70016', '', 'UACM77G74S', '11-70016'],
    'YKDZAN7MR9': ['mpc', '11-70017', '', '5FR4DDW5FX', '11-70017'],
    '5VZGWFUEHS': ['mpc', '11-70018', '', 'WGB9T4CEDB', '11-70018'],
    'QUXV38Y4SZ': ['mpc', '11-70019', '', '7M4WAYSKJP', '11-70019'],
    '8G5KNKZ9FM': ['mpc', '11-70024', '', 'DVCHRFQNC8', '11-70024'],
    '39JZPEPUJ7': ['mpc', '11-70025', '', 'EQWRT47B3B', '11-70025'],
    'F7F95NJ2FP': ['mpc', '11-70026', '', '7UKVP3DQ5T', '11-70026'],
    'DZMHSCBX77': ['mpc', '11-70027', '', 'MJATW788JP', '11-70027'],
    'VU6X56Y92D': ['mpc', '11-70028', '', '7JU6MJEBFW', '11-70028'],
    'EDKRGGEWRW': ['mpc', '11-70029', '', 'NF2JNVF6GN', '11-70029'],
    'QSR6WWP8KZ': ['mpc', '11-70030', '', 'GWN56ZPUZ9', '11-70030'],
    'H77F7XRYZT': ['mpc', '11-70031', '', 'RHS77QPM34', '11-70031'],
    'QNMSZXET7W': ['mpc', '11-70032', '', '9ZGKYWDCAB', '11-70032'],
    'WDDV6VJ9GJ': ['mpc', '11-70033', '', 'RGEFVA9CGV', '11-70033'],
    'QXRMDYVVFJ': ['mpc', '11-70034', '', 'S79Q3Q3HNM', '11-70034'],
    '38S4XAQRAG': ['mpc', '11-70036', '', 'WBF29UX7DJ', '11-70036'],
    'V4Q96Q2GQC': ['mpc', '11-70037', '', 'TTEQZJ8D9G', '11-70037'],
    'BZAVN5NPFJ': ['mpc', '11-70038', '', 'H4EPYGBXBJ', '11-70038'],
    'X3JN54S3PQ': ['mpc', '11-70039', '', 'DAM26SN2SV', '11-70039'],
    '6PFE5B6QPH': ['mpc', '11-70040', '', 'PJ9DZ87585', '11-70040'],
    'BHJ8Y5M4EF': ['mpc', '11-70041', '', 'UVNJYKP69K', '11-70041'],
    'YNCXW7WWS9': ['mpc', '11-70042', '', 'BG6FQQNATQ', '11-70042'],
    '5VUR5445XB': ['mpc', '11-70043', '', '4P7DBHZWVM', '11-70043'],
    'WT5ATQHQMU': ['mpc', '11-70045', '', 'TE2SUUAWA9', '11-70045'],
    '26XES8222Q': ['mpc', '11-70046', '', '7AU3ZDC2JW', '11-70046'],
    '4F84C5AX3K': ['mpc', '11-70047', '', 'AG7DTUF53M', '11-70047'],
    'W8JQ9YMEX5': ['mpc', '11-70048', '', 'MXNQB7VVCV', '11-70048'],
    '93S4BCYCQY': ['mpc', '11-70049', '', '9ER234BCZA', '11-70049'],
    'ABKHJ9UU28': ['mpc', '11-70050', '', '8WR9CYHGNF', '11-70050'],
    'U5PGR79WKJ': ['mpc', '11-70051', '', '58HSEEHZ82', '11-70051'],
    'TC2JP8QAD8': ['mpc', '11-70052', '', 'V8T377C5UT', '11-70052'],
    'GJWX4AHQNN': ['mpc', '11-70053', '', 'RTRYBR9JEF', '11-70053'],
    '9H3ZU938G7': ['mpc', '11-70054', '', '8TPD4XVZRP', '11-70054'],
    'TAZY388ZXZ': ['mpc', '11-70055', '', 'URZW89CUNQ', '11-70055'],
    'SXXKVS5P46': ['mpc', '11-70056', '', 'E2VUG2HWU3', '11-70056'],
    'NF4MX578FU': ['mpc', '11-70057', '', '7NSWE2672X', '11-70057'],
    'HNGG48HAHQ': ['mpc', '11-70058', '', 'A7T968TTVB', '11-70058'],
    'A3QNHDG3ZA': ['mpc', '11-70059', '', '7GS37FWMWF', '11-70059'],
    'XDEDUPXP5S': ['mpc', '11-70060', '', 'AZHQR86UBV', '11-70060'],
    'G6BT7FZW5R': ['mpc', '11-70061', '', 'KFCKQ6XQ7X', '11-70061'],
    'RBSFMQCSZY': ['mpc', '11-70064', '', 'DPRYHYX64A', '11-70064'],
    'NWPJ2FZMDD': ['mpc', '11-70065', '', 'BHW646G3E7', '11-70065'],
    'J6T34JUM3X': ['mpc', '11-70066', '', '7GB2VAKV65', '11-70066'],
    'YX9ZTRRG8X': ['mpc', '11-70067', '', 'M7CZ4XW6R5', '11-70067'],
    'JVD5R9DQBG': ['mpc', '11-70068', '', '93CH5KNCZG', '11-70068'],
    'S9WC34CXU8': ['mpc', '11-70069', '', 'V4QY5J6Y6D', '11-70069'],
    'TJ5CZSKC39': ['mpc', '11-70070', '', '7QTM6R8PUZ', '11-70070'],
    'EPD5X74DQR': ['mpc', '11-70071', '', 'K3DS88T8WB', '11-70071'],
    'HJQERQ9KGH': ['mpc', '11-70072', '', '2GRHTR2AZ2', '11-70072'],
    '6CW6ZY3Z44': ['mpc', '11-70073', '', '2ESN4J7CZE', '11-70073'],
    'CAYD3ZWCYF': ['mpc', '11-70074', '', 'ZTUFJ83GDK', '11-70074'],
    'U43R2BQ8GC': ['mpc', '11-70076', '', 'PKR6KNR9KD', '11-70076'],
    'X43GYNB38D': ['mpc', '11-70078', '', 'SJ34H55UE8', '11-70078'],
    'D93F2EY5HD': ['mpc', '11-70079', '', 'ZMZR9RQC5G', '11-70079'],
    'PVND62THBY': ['mpc', '11-70080', '', 'DVJBZHP37B', '11-70080'],
    'FJ6UMAZNX8': ['mpc', '11-70081', '', 'UQV7X4ZC8P', '11-70081'],
    'D4AWDUPFC6': ['mpc', '11-70082', '', 'N5KSDRKYCX', '11-70082'],
    '455253MQPV': ['mpc', '11-70083', '', 'TX9NXQ2CQQ', '11-70083'],
    'FKETKNV9PM': ['mpc', '11-70084', '', 'SFMTXQTKU4', '11-70084'],
    'C368JVPCPM': ['mpc', '11-70085', '', 'SXXGW5875H', '11-70085'],
    'FWDPKXFMPY': ['mpc', '11-70089', '', 'VK4TFPJ7ZS', '11-70089'],
    'DM3HK2XUN9': ['mpc', '11-70091', '', '4S8HGXM8J8', '11-70091'],
    '5DYCZA5UMQ': ['mpc', '11-70092', '', '5XC8SY5NJJ', '11-70092'],
    'YKDXBB7AW2': ['mpc', '11-70095', '', 'FGCZPBVFKP', '11-70095'],
    'QGUW3ZBRZW': ['mpc', '11-70096', '', '7QFN9JSKRP', '11-70096'],
    'M2S8VP3GFB': ['mpc', '11-70097', '', 'RQ3NSSK2VH', '11-70097'],
    '9BZT3TPGK6': ['mpc', '11-70098', 'A', 'KETA4PTJJ6', '11-70098'],
    'GQNG3UEK2V': ['mpc', '11-70102', '', 'P5FPHMSW7J', '11-70102'],
    'WCC7K58KC9': ['mpc', '11-70103', '', 'UMKGU2U6C9', '11-70103'],
    'XCH6UYSD8H': ['mpc', '11-70104', '', 'EWS6XVJUPT', '11-70104'],
    'J88P5KT5FD': ['mpc', '11-70105', '', '2DB4VEBXUJ', '11-70105'],
    '47E7TJPKS2': ['mpc', '11-70106', '', '5WDD94PSW6', '11-70106'],
    '2Y2CU75XKN': ['mpc', '11-70107', '', 'MAZPN84WWR', '11-70107'],
    'EZKMNBYS36': ['mpc', '11-70108', '', '8VAJ4V4QSC', '11-70108'],
    '4RSMYX682G': ['mpc', '11-70109', '', '3E2SDNXXWW', '11-70109'],
    'ZFMMH88BRQ': ['mpc', '11-70110', '', 'JYZQTSPT4Q', '11-70110'],
    'AQWRYYDFAV': ['mpc', '11-70113', '', 'GRS262U53N', '11-70113'],
    'UAZZP98JKT': ['mpc', '11-70114', '', 'MF2W9F3S5Q', '11-70114'],
    'HJGERE2SYX': ['mpc', '11-70115', '', 'Z6VSRD3RGF', '11-70115'],
    'HUX6FTA28V': ['mpc', '11-70116', '', '4QCPAQNJ6R', '11-70116'],
    'AS69TH4EYG': ['mpc', '11-70117', '', 'J9SES4M2CH', '11-70117'],
    'NK6UYPSPC3': ['mpc', '11-70118', '', 'FTVGA4KJU6', '11-70118'],
    'NM4EHV5FQF': ['mpc', '11-70119', '', '66YGUZFVQC', '11-70119'],
    'WZZPFQYU9C': ['mpc', '11-70120', '', 'U4QMQ597QV', '11-70120'],
    '82VGMCXC52': ['mpc', '11-70121', '', '4ZHJ8RN7CA', '11-70121'],
    'P8G6B4TYEW': ['mpc', '11-70122', '', 'PSFGSW4WN5', '11-70122'],
    'GRTJ8FNSJZ': ['mpc', '11-70123', '', 'YGVVXU2QYH', '11-70123'],
    'PQJUMEUMNS': ['mpc', '11-70124', '', 'XJW6APDWDY', '11-70124'],
    'K99KAXP9FN': ['mpc', '11-70125', '', 'VY65PWGHB7', '11-70125'],
    '7MTBBQ4XPG': ['mpc', '11-70126', '', '4FKG5B4EJD', '11-70126'],
    'WTJW5WV8VN': ['mpc', '11-70127', '', 'UCX5V4KBS5', '11-70127'],
    'R93GDBPM7D': ['mpc', '11-70128', '', 'QDFZJNXEPY', '11-70128'],
    'ER3MR3Z6SS': ['mpc', '11-70129', '', 'T5W9CXFKVY', '11-70129'],
    '7R9VRCFSGK': ['mpc', '11-70130', '', '3ENVHHM7JD', '11-70130'],
    '2W3NQJ82K8': ['mpc', '11-70131', '', '8VCGAHPRHA', '11-70131'],
    '9FHGRC97WP': ['mpc', '11-70132', '', '6497M2NF8D', '11-70132'],
    '2NGAADDWBS': ['mpc', '11-70133', '', 'TCY2V9GGD6', '11-70133'],
    'PWQXPHA3CA': ['mpc', '11-70144', '', '5GUMVC7F3K', '11-70144'],
    'E95F6DQZKH': ['mpc', '11-70154', '', '4R5V8WMJYQ', '11-70154'],
    'SK8M2EQT8Z': ['mpc', '11-80001', '', 'HXDB663NG3', '11-80001'],
    'X3Z2CJJY98': ['mpc', '11-80002', '', 'UZG6YVP53W', '11-80002'],
    'MVRFPF82HU': ['mpc', '11-80003', '', 'G2ZMSMKAZ9', '11-80003'],
    'S4HQKSCU3K': ['mpc', '11-80004', '', 'E9R7CPTMNW', '11-80004'],
    'G2RG8MWZ7R': ['mpc', '11-80005', '', '54ZN8KN4CM', '11-80005'],
    'FXKW6T3EYU': ['mpc', '11-80006', '', '8CKJW99USJ', '11-80006'],
    'RGTY8MBG6D': ['mpc', '11-80007', '', '82Z8K8AECA', '11-80007'],
    'ACW466T37H': ['mpc', '11-80008', '', 'WPFN47SF98', '11-80008'],
    '2UW7748GX3': ['mpc', '11-80009', '', '7WMWP7UK23', '11-80009'],
    'C4CHBMGT8K': ['mpc', '11-80010', '', 'EK8W7E3RQA', '11-80010'],
    '95CSKYT675': ['mpc', '11-80011', '', 'Y9UP6TQT37', '11-80011'],
    'RVDMZT4XES': ['mpc', '11-80012', '', 'QV97GRQJWF', '11-80012'],
    '8STPFZ6JY4': ['mpc', '11-80013', '', 'CBUM4JJQQ5', '11-80013'],
    'DRY3AZH5UK': ['mpc', '11-80014', '', 'QJZ4U2GCXV', '11-80014'],
    'QYXTKQURTU': ['mpc', '11-80015', '', 'NVH4RRTNWY', '11-80015'],
    'VM3CY7X5YN': ['mpc', '11-80016', '', '5HSE7R9VM2', '11-80016'],
    '5MX526XSXJ': ['mpc', '11-80017', '', '7B7V4BWV25', '11-80017'],
    'Z9986VE7C4': ['mpc', '11-80018', '', 'C67SB9JGQC', '11-80018'],
    'UQ877EZ8AA': ['mpc', '11-80019', '', 'VG562DNSD5', '11-80019'],
    'VDM3E2ZVF2': ['mpc', '11-80020', '', 'AVB9ANYQFR', '11-80020'],
    'QXP9K3EA6T': ['mpc', '11-80021', '', 'GNG5BYWWTS', '11-80021'],
    '9B5CS2FZUX': ['mpc', '11-80022', '', 'RUZX6MPWXN', '11-80022'],
    'MJYCQMGHUX': ['mpc', '11-80023', '', 'E7ZXM53PK3', '11-80023'],
    'ECGJX9HGVQ': ['mpc', '11-80024', '', '2H45DNKCK4', '11-80024'],
    '8EGWWXU659': ['mpc', '11-80025', '', 'EUM2URXPRU', '11-80025'],
    'CJQZW7NCQ5': ['mpc', '11-80026', '', 'KUFSFH6976', '11-80026'],
    'DNWYVKPSJB': ['mpc', '11-80027', '', 'WC8HUC4BYW', '11-80027'],
    'C6P8CVJSET': ['mpc', '11-80029', '', 'BSJKS5DR4D', '11-80029'],
    'MWTQE9PFEN': ['mpc', '11-80030', '', 'KDUPZX33CR', '11-80030'],
    'GN65UJSDFK': ['mpc', '11-80031', '', 'W8NND2UVZ7', '11-80031'],
    'VFPTEEAMPV': ['mpc', '11-80032', '', '4NUBVA6Q4X', '11-80032'],
    'QTVG5RHTKC': ['mpc', '11-80034', '', '6DKMBE5WKV', '11-80034'],
    'JZAJGF2W6J': ['mpc', '11-80036', '', '7SRSHZZH3R', '11-80036'],
    'PV4627E7CH': ['mpc', '11-80039', '', 'WUEXSZC5A3', '11-80039'],
    'S6MBV6KCMQ': ['mpc', '11-80040', '', 'WQZ5D8SMVM', '11-80040'],
    'NXE4BZ8ZJH': ['mpc', '11-80041', '', 'XMF5Z28TYB', '11-80041'],
    '2EQ46HD8EX': ['mpc', '11-80042', '', 'ZHCFEPF92J', '11-80042'],
    '236VYU7BRD': ['mpc', '11-80047', '', 'W8ARPJ73AD', '11-80047'],
    'UYD3DTBAY4': ['mpc', '11-80048', '', 'AGCT6KVTSH', '11-80048'],
    'FC6GX5DU3R': ['mpc', '11-80049', '', 'W2D4D3G4QM', '11-80049'],
    'UD3EV46VQ3': ['mpc', '11-80050', '', 'WWWCNVJHQQ', '11-80050'],
    '6WF2UX564G': ['mpc', '11-80051', '', 'HQMWEH2XYY', '11-80051'],
    'CJNZ5KTEZK': ['mpc', '11-80052', '', 'QH4874PDJB', '11-80052'],
    '77MM2PCSE8': ['mpc', '11-80053', '', 'CJ8TG4VHRT', '11-80053'],
    'EFFCV9SHHV': ['mpc', '11-80054', '', 'C5WRA4SEDQ', '11-80054'],
    'XYMP9DZY9K': ['mpc', '11-80055', '', 'GAK9H6FEWT', '11-80055'],
    '2H3N3FYEVV': ['mpc', '11-80056', '', 'DK66MCRYH5', '11-80056'],
    'TWSVWJ4VQW': ['mpc', '11-80059', '', '7M39WC2GRM', '11-80059'],
    '7S45GMNMQT': ['mpc', '11-80060', '', 'D3YU6P9UAY', '11-80060'],
    '34SWW4PK5S': ['mpc', '11-80061', '', 'TCUX6K4RUU', '11-80061'],
    '7ZEUP766CD': ['mpc', '11-80062', '', 'UUMYP64KAU', '11-80062'],
    'P88TB65J67': ['mpc', '11-80063', '', 'FKMKRSX7EG', '11-80063'],
    'JXE2TWCH5N': ['mpc', '11-80064', '', 'FWYRRR5TWR', '11-80064'],
    '9UP4G86UNH': ['mpc', '11-90001', '', 'Q7EN7H8VKQ', '11-90001'],
    'BDH7B4DHZH': ['mpc', '11-90003', '', 'JYXN2XGTNS', '11-90003'],
    'UB3SA2NCVW': ['mpc', '11-90006', '', 'V2ERAYKH3X', '11-90006'],
    'MB8PFG29UB': ['mpc', '11-90007', '', 'UY4SXF2EHP', '11-90007'],
    'M5JCRMXJ4U': ['mpc', '11-90008', '', '8VK6A6Z4PY', '11-90008'],
    'EPB7JU4YDT': ['mpc', '11-90009', '', 'ZA9C289PJV', '11-90009'],
    'TX3TPCHJZ2': ['mpc', '11-90010', '', 'J9T3B83DZS', '11-90010'],
    '7R7TFEQT7K': ['mpc', '11-90011', '', 'CAD2UQ3YRY', '11-90011'],
    'Q3WDNE49BB': ['mpc', '11-90012', '', 'WJCTS9M2WD', '11-90012'],
    'NYDB2VFZC5': ['mpc', '11-90013', '', 'G63KD8AYQC', '11-90013'],
    'FQNGQT3QQE': ['mpc', '11-90014', '', '6SP3XK6474', '11-90014'],
    'RJQ4RXMCMQ': ['mpc', '11-90015', '', '85MH6UDM3D', '11-90015'],
    'MDWSHP74GX': ['mpc', '11-90016', '', 'X5C9WF5ZVS', '11-90016'],
    'FYKV28ZTNJ': ['mpc', '11-90017', '', '6GDDHBDQ8D', '11-90017'],
    'ARQ3T2FBY5': ['mpc', '11-90018', '', '72JAVVXSGN', '11-90018'],
    'WP2DMRSPEN': ['mpc', '11-90019', '', '7TWUSPA8YE', '11-90019'],
    'CJKGEHYSSQ': ['mpc', '11-90020', '', 'Z27J7PZVBU', '11-90020'],
    'QBB4JVHNKR': ['mpc', '11-90021', '', 'WRSWPDHCUJ', '11-90021'],
    '3F9ZD4SE5M': ['mpc', '11-90026', '', '3KEDYH5QVV', '11-90026'],
    '5B7NRBGHCC': ['mpc', '11-90028', '', '6AVSZM78JG', '11-90028'],
    'DUEGDXR8VK': ['mpc', '11-90030', '', '5QKQRCSBHW', '11-90030'],
    'GX7T6NBBEP': ['mpc', '11-90031', '', '7AV362HWGC', '11-90031'],
    'SG4JZ42XAQ': ['mpc', '11-90032', '', '27WGG7GVJM', '11-90032'],
    '9D7SS8HBPU': ['mpc', '11-90033', '', '62CRD8M63J', '11-90033'],
    '8Z86G5GKKM': ['mpc', '11-90034', '', 'ES222HHYF2', '11-90034'],
    'V6X8FR2UCR': ['mpc', '11-90035', '', 'HFG9XFXXDY', '11-90035'],
    'X3RS8QKH2F': ['mpc', '11-90037', '', '5Y9NE4NKUC', '11-90037'],
    'HSHA32DRAG': ['mpc', '11-90038', '', 'SXBVNWQ56V', '11-90038'],
    'HJ8QBDFJVJ': ['mpc', '11-90039', '', 'FFVMJSDZ8E', '11-90039'],
    '3GTF7CNXYV': ['mpc', '11-90040', '', 'GPDPR4Z4GA', '11-90040'],
    '9HD7JQ6493': ['mpc', '11-90041', '', '38E8D963TV', '11-90041'],
    'FDYDM9BMBH': ['mpc', '11-90042', '', 'UBTSN252X5', '11-90042'],
    'X84ZVT8WQM': ['mpc', '11-90043', '', '9YKZ2XV6FP', '11-90043'],
    'RXWPZMWWB7': ['mpc', '11-90044', '', 'BUXXHNKZC7', '11-90044'],
    'NYGHVUT3BK': ['mpc', '11-90045', '', 'VYN98BJ8BF', '11-90045'],
    '78NBPQH7XP': ['mpc', '11-90046', '', 'MRK73VE4AP', '11-90046'],
    'R5FPUG8QXE': ['mpc', '11-90047', '', '63BVRXBVB8', '11-90047'],
    '3M6JKHKUJT': ['mpc', '11-90048', '', 'KAAYV2YV2F', '11-90048'],
    '28WMGRC4JZ': ['mpc', '11-90049', '', 'EV5PXT6JAH', '11-90049'],
    'KMTDBCQCF2': ['mpc', '11-90052', '', '8JJAYQGKU3', '11-90052'],
    'VDNJNQZSU8': ['mpc', '11-90053', '', '3VMGC6JJ4Z', '11-90053'],
    '22C4GMVAX9': ['mpc', '11-90054', '', 'SVXUQPC2NK', '11-90054'],
    'EBSTE7GRD4': ['mpc', '11-90055', '', 'QGB5N86DAY', '11-90055'],
    '9RQ88JFQK4': ['mpc', '11-90056', '', 'EDF8G3S5RH', '11-90056'],
    '4SYG42GVKB': ['mpc', '11-90057', '', 'EXVM944PRS', '11-90057'],
    'TTDHKB8ZXH': ['mpc', '11-90058', '', 'NEDHTUJ64A', '11-90058'],
    'N48GJYCPF3': ['mpc', '11-90060', '', 'ED3HX97QAG', '11-90060'],
    'NVECMVGE2B': ['mpc', '11-90061', '', 'FHSW3VJPA2', '11-90061'],
    'U68XMXKP86': ['mpc', '11-90062', '', '5XDUB7ZXCC', '11-90062'],
    'RXZUXQ94BK': ['mpc', '11-90063', '', 'J4QN9QABJ5', '11-90063'],
    'Z7VCUTXKMB': ['mpc', '11-90064', '', '2RZ2VV75FA', '11-90064'],
    '7DDVENQV2V': ['mpc', '11-90068', '', 'GMAMF3V246', '11-90068'],
    '23H9Y5QCPM': ['mpc', '11-90069', '', '989CJYAYK4', '11-90069'],
    '9BFMTUQUFA': ['mpc', '11-90070', '', '26GZFXQ8P9', '11-90070'],
    'VN8GGHV324': ['mpc', '11-90071', '', 'QDVYGBA4U5', '11-90071'],
    'VXZSA6EX3P': ['mpc', '11-90072', '', '8CEK27DTW3', '11-90072'],
    '26U9FPWSQF': ['mpc', '11-90073', '', 'DWBUV2ZKCH', '11-90073'],
    'Q4JD8UNT7Z': ['mpc', '11-90074', '', 'M2DJ684X8M', '11-90074'],
    'SG9ZTDKBQM': ['mpc', '11-90075', '', 'RA5DH2UU42', '11-90075'],
    '9CJR9FWTSS': ['mpc', '11-90076', '', '2MEEAQFJWP', '11-90076'],
    'KYJBWHPHZU': ['mpc', '11-90077', '', 'DEPK7HVA76', '11-90077'],
    '4FC4KV78WH': ['mpc', '11-90078', '', 'GDS5AU72CC', '11-90078'],
    'SXKZ3YZ4TZ': ['mpc', '11-90079', '', 'KYQC5PDZXH', '11-90079'],
    'NNZD35SD9D': ['mpc', '11-90084', '', 'AMYC3PQ8CX', '11-90084'],
    'XP5P785UWX': ['mpc', '11-90085', '', 'JB3M257WSA', '11-90085'],
    'HQPRYFQEZN': ['mpc', '11-90086', '', 'MVX4UMY5H3', '11-90086'],
    'BTWVYGHQ4Z': ['mpc', '11-90089', '', 'S46KGY4MVP', '11-90089'],
    'MGYH895VVS': ['mpc', '11-90090', '', 'WAFCRVDPB3', '11-90090'],
    'JBEPD4KT3X': ['mpc', '11-90094', '', 'FZ563U339W', '11-90094'],
    'RDN928QZC7': ['mpc', '11-90095', '', 'AP2E4VTD5Y', '11-90095'],
    'EJ85RXSSJU': ['mpc', '11-90096', '', 'PHHBJYJJ33', '11-90096'],
    'H4DNEHAKAY': ['mpc', '11-90097', '', 'XMWYKXXJ5Q', '11-90097'],
    '4PRTJPVKNR': ['mpc', '11-90100', '', 'NM3TY3ZZYB', '11-90100'],
    'ZZ2DTJAPSY': ['mpc', '11-90101', '', 'SE5UJRYWRV', '11-90101'],
    'J2DY3KF22A': ['mpc', '11-90102', '', 'KRVW7S423C', '11-90102'],
    'X9XT7HQH4W': ['mpc', '11-90103', '', '3RRGHZKCZW', '11-90103'],
    '6T4KQH7FXU': ['mpc', '11-90104', '', 'FZ2UJPRV2X', '11-90104'],
    'XCM3G5KPDU': ['mpc', '11-90105', '', '8XB9QDNBC5', '11-90105'],
    'QUM8YMM7VZ': ['mpc', '11-90106', '', '55BECPEMBG', '11-90106'],
    'EGFE86BWRK': ['mpc', '11-90107', '', 'PJMSQK82G7', '11-90107'],
    'SZAGUUR2PT': ['mpc', '11-90108', '', '9E3QRQQQG4', '11-90108'],
    'FVQZHA5EGY': ['mpc', '11-90109', '', 'HC8YW9SM5X', '11-90109'],
    'ZSXQGP4HKP': ['mpc', '11-90110', '', 'YRZSKGN8VC', '11-90110'],
    'URKQFAJ92W': ['mpc', '11-90111', '', 'UCMSQ8G72G', '11-90111'],
    'DTWK3SCDKE': ['mpc', '11-90112', '', 'XMEQ8HDANM', '11-90112'],
    'WMJR5H5AYB': ['mpc', '11-90113', '', '2F5XPYK6D7', '11-90113'],
    'QSZ9XU6WQV': ['mpc', '11-90114', '', 'Z7YJ3PARKK', '11-90114'],
    'HQJX2YSBSR': ['mpc', '11-90115', '', 'QQUN4G497A', '11-90115'],
    'HGEAFAY2AP': ['mpc', '11-90116', '', '9N5AKSS2U4', '11-90116'],
    'UNHDFENGYD': ['mpc', '11-90117', '', 'J8YVTR5NDQ', '11-90117'],
    'T3PDZEA85K': ['mpc', '11-90118', '', 'F6K59QPTBZ', '11-90118'],
    'GUAX33EK9U': ['mpc', '11-90119', '', 'WQN4PFXSP3', '11-90119'],
    'N3SYN3FRND': ['mpc', '11-90120', '', '52242GQEQ6', '11-90120'],
    'H7Y4GWVNP9': ['mpc', '11-90121', '', 'J9M32EWR74', '11-90121'],
    'YKY5XF9CX3': ['mpc', '11-90122', '', 'YC3AEQN84K', '11-90122'],
    'PFD7KGWYUK': ['mpc', '11-90123', '', 'KE34TV2DS8', '11-90123'],
    'JDSAUGDVA3': ['mth_o', '11-30196', '', 'T8UYH3YEHX', '11-30196'],
    'RZRVVDJME9': ['mth_o', '11-30199', '', 'CDE5S3YBWH', '11-30199'],
    'AYW6W25YWT': ['mth_o', '11-30200', '', '8SGM2EW93J', '11-30200'],
    'PCKDMSM3FR': ['mth_o', '11-30202', '', 'E6H5DQEUNY', '11-30202'],
    'BQ7RQQT2FU': ['mth_o', '11-30207', '', 'M7HTEQ8FFF', '11-30207'],
    'NVX68JT2QD': ['mth_o', '11-30210', '', 'N9WX5BNHH2', '11-30210'],
    'DJUABP7J8G': ['mth_o', '11-30217', '', 'TZSSRAP3E4', '11-30217'],
    'T4NSF8XZCN': ['mth_o', '11-30222', '', 'XG6EY7ENCY', '11-30222'],
    '73M7BQUWM2': ['mth_o', '11-40102', '', '99Z87UKFHD', '11-40102'],
    'U5D7DTV68M': ['mth_o', '11-40110', '', '7QKP73YA7X', '11-40110'],
    '8QFANE2RUG': ['mth_o', '11-40118', '', 'FAQVRCATYY', '11-40118'],
    '7PEHTXKWZ2': ['mth_tinplate', '11-1001', '', '2U6E6UYUUK', '11-1001-0'],
    'ZC786UY3U4': ['mth_tinplate', '11-1002', '', '7T7GDNPAPE', '11-1002-0'],
    'YBQ54A25P2': ['mth_tinplate', '11-1003', '', 'CDWW6DMH6T', '11-1003-0'],
    'J67FM45TQ3': ['mth_tinplate', '11-1010', '', '8PF9BZ3UJK', '11-1010-0'],
    '5F42ZPWK3E': ['mth_tinplate', '11-1017', '', 'XBF5NFCMB7', '11-1017-0'],
    'JCCQUBKASS': ['mth_tinplate', '11-1018', '', '5HDNP9GFJ2', '11-1018-0'],
    'BPEH9CV55U': ['mth_tinplate', '11-1019', '', 'NKUPHZMEUS', '11-1019-0'],
    'CYCUUXNDPK': ['mth_tinplate', '11-1022', '', '6EE8J4NRT4', '11-1022-0'],
    'UF4R6KN7TR': ['mth_tinplate', '11-1023', '', 'ENVK9E3DU9', '11-1023-0'],
    'HMSRQEFRWW': ['mth_tinplate', '11-1024', '', 'AT7QT9558Y', '11-1024-0'],
    'UJDFMPSZGY': ['mth_tinplate', '11-1025', '', '5HPBB77ASW', '11-1025-0'],
    'C3QY36Y5UZ': ['mth_tinplate', '11-1026', '', '86G85CBC5T', '11-1026-0'],
    'UBBW65YY5K': ['mth_tinplate', '11-1027', '', 'U2GWEAE54C', '11-1027-0'],
    '4D6XK3N32K': ['mth_tinplate', '11-1028', '', 'HPPAXFB67G', '11-1028-0'],
    '5RA7FZDHSK': ['mth_tinplate', '11-1029', '', 'PQDDC2W5HK', '11-1029-0'],
    '9DXP7GPFUH': ['mth_tinplate', '11-1030', '', 'B2KBQN5K8M', '11-1030-0'],
    'SZSVVJWVVB': ['mth_tinplate', '11-1031', '', 'RVKWC7CXSQ', '11-1031-0'],
    '75Z5N8MR52': ['mth_tinplate', '11-1038', '', '7CR22SR954', '11-1038-1'],
    '9SZK4QQ745': ['mth_tinplate', '11-1039', '', 'YREZ2N37J4', '11-1039-1'],
    'USGKHQXTBX': ['mth_tinplate', '11-1040', '', 'D37K795J2X', '11-1040-1'],
    'AGU5TZZEGK': ['mth_tinplate', '11-1041', '', 'CUWFQEX9XM', '11-1041-1'],
    '2K8DZSKSTU': ['mth_tinplate', '11-1042', '', 'FEREYH8D8K', '11-1042-1'],
    'SWAGRMXAPE': ['mth_tinplate', '11-1045', '', '9Y6M5ZUV6Q', '11-1045-1'],
    'JAQ3X4KC5J': ['mth_tinplate', '11-2003', '', 'KNBHVWQM2G', '11-2003-0'],
    'EFKNCE99CK': ['mth_tinplate', '11-2004', '', 'UY7EBQRF33', '11-2004-0'],
    'JMYYCDWK4J': ['mth_tinplate', '11-2005', '', 'K292567N4C', '11-2005-0'],
    'D5GWJGQU85': ['mth_tinplate', '11-2006', '', 'RR9YA3RC75', '11-2006-1'],
    'F2G24U58HQ': ['mth_tinplate', '11-2007', '', '4CP3MUW3N6', '11-2007-0'],
    'MC948M7RSY': ['mth_tinplate', '11-2008', '', 'DPGNMWGGJ5', '11-2008-0'],
    'MBBA7GH5AF': ['mth_tinplate', '11-2015', '', 'AQRP5W45HN', '11-2015-0'],
    '47G8KS5SKD': ['mth_tinplate', '11-2016', '', 'WECU4AA773', '11-2016-0'],
    'QNWT8E62PA': ['mth_tinplate', '11-2017', '', 'RA5XF82ES3', '11-2017-0'],
    '8MDCY2TD3C': ['mth_tinplate', '11-2024', '', 'YC5A35UVAM', '11-2024-0'],
    'XJWR9A2BBX': ['mth_tinplate', '11-2025', '', 'ME2MCE8HV5', '11-2025-0'],
    '5Q272BCUQ9': ['mth_tinplate', '11-2026', '', 'GRPG5YJJ9C', '11-2026-1'],
    'BZQWP9FPV2': ['mth_tinplate', '11-2027', '', 'V4N3J6SBX6', '11-2027-0'],
    'XP6MYDR6QG': ['mth_tinplate', '11-2028', '', '3EXDAKY8P9', '11-2028-0'],
    'MD4P86VQGB': ['mth_tinplate', '11-2029', '', '4FMWXD4VS7', '11-2029-0'],
    '4NNUJFHNGJ': ['mth_tinplate', '11-2031', '', 'CKREAVS3PY', '11-2031-0'],
    'W8TWVHQ2MV': ['mth_tinplate', '11-2033', '', '6YVC2JN738', '11-2033-1'],
    '4397Y5JC8Z': ['mth_tinplate', '11-2034', '', '77EEAWQBDF', '11-2034-1'],
    'BVYK97W45R': ['mth_tinplate', '11-2038', '', 'BEVQWZQWZJ', '11-2038-1'],
    'QW8XUE5FVJ': ['mth_tinplate', '11-2039', '', 'JVRUKCJ9QP', '11-2039-1'],
    '7GNCSM35D9': ['mth_tinplate', '11-2040', '', 'MHNYZQJQJ6', '11-2040-1'],
    '43KP98BJQX': ['mth_tinplate', '11-2041', '', 'MCB7KRWJZB', '11-2041-1'],
    'N372VRABM5': ['mth_tinplate', '11-5002', '', 'MZKJB3NWFE', '11-5002-1'],
    'PBP3BU4AFD': ['mth_tinplate', '11-5003', '', 'Q5QMR89CZH', '11-5003-1'],
    'BJXMJUP2M8': ['mth_tinplate', '11-5007', '', '4K5KPAUCZ6', '11-5007-1'],
    '94JJX2A82A': ['mth_tinplate', '11-5008', '', 'HZ78599D36', '11-5008-1'],
    'HWMP37G6G2': ['mth_tinplate', '11-5009', '', 'KF594VTSSP', '11-5009-1'],
    'R4EWYABZ5H': ['mth_tinplate', '11-5010', '', '2BBY6PTBG7', '11-5010-1'],
    'K2NW5B5DUW': ['mth_tinplate', '11-5011', '', 'YXC56PU3ZH', '11-5011-1'],
    'CG3ZWQCX2T': ['mth_tinplate', '11-5012', '', 'VNQ78DC2XZ', '11-5012-1'],
    'ZWG5A8AS9R': ['mth_tinplate', '11-5013', '', 'MU9U2BQX74', '11-5013-1'],
    'RREHSVWCT6': ['mth_tinplate', '11-5014', '', '9M3MY4NREH', '11-5014-1'],
    // ── the Q6 "unsure" rows (no re-point in the record): MTH's row of the SAME number ──
    'TQC27SWKYE': ['mpc', '11-5505', '', '7NWN4WS8BG', '11-5505-0'],   // same number on MTH (box number)
    'PXWRB5QVSX': ['mpc', '11-5506', '', 'BR7BQK4NF2', '11-5506-0'],   // same number on MTH (box number)
    'T7X6KK4TEG': ['mpc', '11-5507', '', 'V5YKVHEDC9', '11-5507-0'],   // same number on MTH (box number)
    'YXXX2NM7M4': ['mpc', '11-5508', '', 'UHBHKDUEZF', '11-5508-0'],   // same number on MTH (box number)
    'JEA4F48AWT': ['mpc', '11-6001', '', 'RWSDTSBNEQ', '11-6001-1'],   // same number on MTH (box number)
    '7EAE5QXJN2': ['mpc', '11-6002', '', 'QWHMR5G8SY', '11-6002-1'],   // same number on MTH (box number)
    'ZBQQ73RQFS': ['mpc', '11-6003', '', 'UTZK93YRDK', '11-6003-1'],   // same number on MTH (box number)
    '96WQJ9677E': ['mpc', '11-6004', '', 'ZXEN32UF5R', '11-6004-1'],   // same number on MTH (box number)
    'ZYYQDZ9SZ7': ['mpc', '11-6015', '', 'RC5E25V6XK', '11-6015-0'],   // same number on MTH (box number)
    'RWHPXPBYDV': ['mpc', '11-6016', '', 'HTP2ETEKMH', '11-6016-0'],   // same number on MTH (box number)
    'Q678EFMA7F': ['mpc', '11-6022', '', 'F2JCSQRH9R', '11-6022-0'],   // same number on MTH (box number)
    'PU6EQKRBJW': ['mpc', '11-6057', '', 'WQHJKBH8TS', '11-6057-1'],   // same number on MTH (box number)
    'PJC9QRKW6W': ['mpc', '11-70086', '', 'MVR5YPRE6B', '11-70086'],   // same number on MTH (box number)
    'KR2WZJ29T7': ['mpc', '11-70087', '', 'RCP55YB4Q9', '11-70087'],   // same number on MTH (box number)
    'C9DGTDJAF4': ['mpc', '11-70098', 'B', 'KETA4PTJJ6', '11-70098'],   // same number on MTH (box number)
    'UPKJVDXQVD': ['mpc', '11-80028', '', 'H4AHF3ZBQ5', '11-80028'],   // same number on MTH (box number)
    'FU5FDMXN4M': ['mpc', '11-90002', '', 'CCXFJ3Q8HG', '11-90002']    // same number on MTH (box number)
  }
};
if (typeof window !== 'undefined') window.RR_BOOK_COPY_REDIRECT = RR_BOOK_COPY_REDIRECT;

// v0.9.1504 (task #29, Brad: "we should be able to pick scale and era by
// themselves without a manufacturer"): a photo tag is normally an ERA KEY.
// A maker-less tag is the synthetic string '?|<scale>|<period>' -- partial
// knowledge, no maker invented. Parse every tag through here; a real era
// key comes back with partial:false and the key untouched.
// v0.9.1505 (task #30, Brad: "marx has postwar and modern"): the synthetic
// grew a 4th field -- '?|<scale>|<period>|<eraKey>' carries a KNOWN era plus
// the period its one catalog cannot say ("Marx O, the postwar one"). When
// the master list one day splits such a catalog into period tabs, these
// tags stay readable (backlog #30).
function rrTagParse(t) {
  t = String(t || '');
  if (t.slice(0, 2) === '?|') {
    var p = t.split('|');
    return { partial: true, era: p[3] || '', scale: p[1] || '', period: p[2] || '' };
  }
  return { partial: false, era: t, scale: '', period: '' };
}
if (typeof window !== 'undefined') window.rrTagParse = rrTagParse;

// v0.9.1505 (task #30): eras whose ONE catalog spans collecting periods.
// The Quick Capture picker offers the period alongside these lines.
const ERA_SPANS_PERIODS = { marx: ['prewar', 'postwar', 'modern'] };
if (typeof window !== 'undefined') window.ERA_SPANS_PERIODS = ERA_SPANS_PERIODS;

const ERA_TABS = {
  prewar: {
    items:    'Lionel Pre-War',
    catalogs: 'Lionel Pre-War - Catalogs',
    // 2026-11-15 (prewarsets, Master Version 2.97; [stated] Brad 09:42 CT "lets
    // get these into the master and get the app where it can read them"): the
    // Pre-War sets with their pieces, in the Postwar Sets tab's own columns.
    sets:     'Lionel Pre-War - Sets',
  },
  pw: {
    items:        'Lionel PW - Items',
    boxes:        'Lionel PW - Boxes',
    science:      'Lionel PW - Science',
    construction: 'Lionel PW - Construction',
    paper:        'Lionel PW - Paper',
    other:        'Lionel PW - Other',
    serviceTools: 'Lionel PW - Service Tools',
    catalogs:     'Lionel PW - Catalogs',
    companions:   'Lionel PW - Companions',
    sets:         'Lionel PW - Sets',
    instrSheets:  'Lionel PW - Instruction Sheets',
  },
  mpc: {
    items:    'Lionel MPC-Modern',
    catalogs: 'Lionel MPC-Modern - Catalogs',
  },
  atlas: {
    items:    'Atlas O',
  },
  atlas_ho: {
    items:    'Atlas HO',
  },
  atlas_n: {
    items:    'Atlas N',
  },
  atlas_z: {
    items:    'Atlas Z',
  },
  mth_o: {
    items:    'MTH O',
  },
  mth_ho: {
    items:    'MTH HO',
  },
  mth_s: {
    items:    'MTH S Gauge',
  },
  mth_tinplate: {
    items:    'MTH Tinplate',
  },
  mth_g: {
    items:    'MTH G Scale',
  },
  // Session 156: pw_ho/mpc_ho/mod_ho/mod_s scaffolded entries were removed
  // (tabs did not exist -> 400 spam). Session 92: mod_ho/mod_s RESTORED —
  // the tabs are real now. pw_ho/mpc_ho stay retired (no such products).
  mod_ho: {
    items:    'Lionel Modern HO - Items',
  },
  mod_s: {
    items:    'Lionel Modern S - Items',
  },
  // v0.9.1686: the three S-gauge maker tabs (created 2026-09-05)
  af_gilbert: { items: 'American Flyer S - Gilbert' },
  // v0.9.1690: the three Maerklin tabs
  marklin_h0: { items: 'Marklin H0' },
  marklin_z:  { items: 'Marklin Z' },
  marklin_1:  { items: 'Marklin Gauge 1' },
  // v0.9.1693: the three Kato tabs
  kato_n:     { items: 'Kato N' },
  kato_ho:    { items: 'Kato HO' },
  kato_parts: { items: 'Kato Parts' },
  microtrains_n: { items: 'Micro-Trains N' },   // v0.9.1719
  trepro:        { items: 'T-Reproductions' },  // v0.9.1747
  lionel_parts:  { items: 'Lionel Parts' },     // v0.9.1749
  mth_parts:     { items: 'MTH Parts' },        // v0.9.1750
  traintender_parts: { items: 'Train Tender Parts' },   // v0.9.1755
  atlas_parts:   { items: 'Atlas Parts' },      // v0.9.1802
  am_s:       { items: 'American Models S' },
  shelper:    { items: 'S-Helper Service S' },
  weaver: {
    items:    'Weaver O',
  },
  kline: {
    items:    'K-Line O',
  },
  williams: {
    items:    'Williams O',
  },
  marx: {
    items:    'Marx O',
  },
  other_o: {
    items:    'Other O Brands',
  },
  rmt: {
    items:    'RMT O',
  },
  menards: {
    items:    'Menards O',
  },
  menards_ho: {
    items:    'Menards HO',
  },
  thirdrail: {
    items:    '3rd Rail O',
  },
  usatrains: {
    items:    'USA Trains G',
  },
  lgb: {
    items:    'LGB G',
  },
  // Session 85 (Phase C): tab names verified against the live master sheet
  // 2026-08-24 — exact strings, counts matched Session 84's import.
  aristocraft:    { items: 'Aristo-Craft G' },
  accucraft:      { items: 'Accucraft G' },
  bachmann_ho:    { items: 'Bachmann HO' },
  bachmann_n:     { items: 'Bachmann N' },
  bachmann_g:     { items: 'Bachmann Large G' },
  bachmann_o:     { items: 'Bachmann O' },
  bachmann_on30:  { items: 'Bachmann On30' },
  bachmann_hon30: { items: 'Bachmann HOn30' },
  bachmann_all:   { items: 'Bachmann All Scales' },
  ross:           { items: 'Ross Custom Switches' },   // rosstab — the tab's exact name
  gargraves:      { items: 'GarGraves' },              // rosstab — the tab's exact name
  bluford_n:      { items: 'Bluford Shops N' },        // sixtabs (2026-11-15) — the tabs' exact names
  bluford_ho:     { items: 'Bluford Shops HO' },
  blma_n:         { items: 'BLMA N' },                 // blmaahm (2026-11-25) — the tabs' exact names
  blma_ho:        { items: 'BLMA HO' },
  blma_z:         { items: 'BLMA Z' },
  ahm_ho:         { items: 'AHM HO' },
  ahm_n:          { items: 'AHM N' },
  bowser_ho:        { items: 'Bowser HO' },          // hotabs (2026-11-29) — the tabs' exact names
  accurail_ho:      { items: 'Accurail HO' },
  intermountain_ho: { items: 'InterMountain HO' },
  ihc_ho:           { items: 'IHC HO' },
  branchline_ho:    { items: 'Branchline HO' },
  stewart_ho:       { items: 'Stewart HO' },
  tichy_ho:         { items: 'Tichy HO' },
  redcaboose_ho:    { items: 'Red Caboose HO' },
  tyco_ho:          { items: 'Tyco HO' },
  other_ho:         { items: 'Other HO Brands' },
  walthers_ho:      { items: 'Walthers HO' },        // hotabs2 (2026-12-01) — the tabs' exact names
  athearn_ho:       { items: 'Athearn HO' },
  bli_ho:           { items: 'Broadway Limited HO' },
  rapido_ho:        { items: 'Rapido HO' },
  roundhouse_ho:    { items: 'Roundhouse HO' },
  preiser_ho:       { items: 'Preiser HO' },
  faller_ho:        { items: 'Faller HO' },
  concor_ho:        { items: 'Con-Cor HO' },
  athearn_n:        { items: 'Athearn N' },          // ntabs (2026-12-04) — the tabs' exact names
  bli_n:            { items: 'Broadway Limited N' },
  other_n:          { items: 'Other N Brands' },
};

// ═══════════════════════════════════════════════════════════════════
// v0.9.1754 (Brad, 2026-09-15 — the Office's Edit dropdown "has no Lionel PW -
// Boxes / Paper / Sets / Other / Catalogs and no MPC-Modern Catalogs", so 1409W
// sat stranded): which ERA_TABS keys the Yardmaster's Office may file a queue
// row into, and how a row's fields land on tabs whose columns are NOT the
// items layout (SCHEMA.md "Reference tabs" / "Catalogs tabs"). ONE place — the
// Edit dropdown, the commit targets, the duplicate check and the row writer
// all read this (yardmaster.js _ymMasterTabs / _ymTabShape / _ymMasterCell).
//   itemShaped — tab keys sharing the items tabs' columns 0-17; the standard
//                header mapping applies unchanged.
//   special    — tabs with their own headers: `map` says which queue field
//                fills which header (a header not listed stays blank);
//                `numberHeaders` is the column the duplicate check reads, the
//                first one present on the tab (PW/Pre-War catalogs carry a
//                Catalog ID, the 3-column MPC-Modern catalogs only a name).
//                'notesWithTrail' = the row's notes + the approval trail,
//                because these tabs have no Source column.
// Keys deliberately NOT here: companions (a generated table — the regen
// rule), instrSheets (keyed by sheet id, not item number).
// ═══════════════════════════════════════════════════════════════════
const MASTER_TAB_SHAPES = {
  itemShaped: ['items', 'boxes', 'paper', 'other', 'science', 'construction', 'serviceTools'],
  special: {
    sets:     { numberHeaders: ['Set Number'],
                map: { 'Set Number': 'num', 'Set Name': 'desc', 'Year': 'years', 'Gauge': 'gauge', 'Notes': 'notesWithTrail' } },
    catalogs: { numberHeaders: ['Catalog ID', 'Catalog Name'],
                map: { 'Catalog ID': 'num', 'Year': 'years', 'Type': 'type', 'Title': 'desc', 'Catalog Name': 'desc', 'Description': 'notesWithTrail', 'Notes': 'notesWithTrail' } }
  }
};

// ═══════════════════════════════════════════════════════════════════
// THE ACTIVE FILTER — one resolver, used by every identify and lookup
// v0.9.1152 (Brad: "when i select lionel o scale modern, the barcode
// scanner, and our ai and google lens come back with atlas, mth, ho
// guage... make sure all only offer what i filter")
//
// Why this exists: the era hint used to be read from a tag stored on the
// individual PHOTO (`_meta.era`), and `_pinPreferOf` returned null when
// that tag was absent — which it is for every photo dropped straight
// into the inbox. So the maker/scale/era constraints were built for
// almost nobody, and the AI and Lens were asked a bare "identify this
// model railroad item" with no idea Brad was filtered to Lionel O.
//
// Anything that identifies, reads, or looks up an item asks HERE what
// the user is currently filtered to.
//
// v0.9.1157 — WHY 'all' DOES NOT MEAN "NO FILTER"
// The version above returned null whenever `_currentEra === 'all'`, reasoning
// that 'all' means no constraint. It does not. When the user picks hierarchy
// chips, _setHierarchyChoice DELIBERATELY sets the era to 'all' ("S151: era is
// always a period... so targetEra is always 'all'") and keeps the real
// selection in _phState(). So the app sat at era 'all' with chips reading
// {manufacturer:'lionel', scale:'o', era:'modern'} — and this function said
// "no constraint" at exactly the moment Brad had visibly filtered. Which is
// the un-fixed half of his original report.
//
// Returns null ONLY when nothing at all is selected.
// ═══════════════════════════════════════════════════════════════════

// Chip vocabulary ('o','ho','standard') → the ERA_SCALE vocabulary
// ('O','HO','Standard'), so the constraint reads identically downstream
// whichever route produced it.
var _RR_CHIP_SCALE_LABEL = { o: 'O', ho: 'HO', s: 'S', g: 'G', standard: 'Standard', n: 'N', z: 'Z', on30: 'On30', hon30: 'HOn30' };
var _RR_PERIOD_LABEL = { prewar: 'Pre-War', postwar: 'Postwar', modern: 'Modern' };
var _RR_PERIOD_YEARS = { prewar: '1901-1944', postwar: '1945-1969', modern: '1970-Today' };

// The plain era route: one era key → the constraint it implies.
function _rrFilterForEra(era, fromChips, period) {
  var d = (typeof ERAS !== 'undefined') ? ERAS[era] : null;
  if (!d) return null;
  return {
    era:          era,
    eras:         [era],
    label:        d.label || '',
    years:        d.years || '',
    manufacturer: d.manufacturer || '',
    scale:        (typeof ERA_SCALE !== 'undefined') ? (ERA_SCALE[era] || '') : '',
    period:       period || '',
    fromChips:    !!fromChips,
  };
}

// Which internal eras does a chip selection describe?
// A chip selection is a maker + a scale + a time PERIOD, and an internal era is
// also a maker + a scale + a period — so a full chip selection usually names
// exactly ONE era (Lionel + O + Modern is 'mpc', and only 'mpc'). When it does,
// every consumer downstream gets the same shape it already handles.
// 'Any Manufacturer' names several, and that is fine: we then constrain by
// whatever IS known instead of pretending there is no filter.
function rrErasMatchingChips(st) {
  var out = [];
  if (!st || typeof ERAS === 'undefined') return out;
  var wantM = (st.manufacturer && st.manufacturer !== 'any') ? String(st.manufacturer).toLowerCase() : '';
  var wantS = (st.scale        && st.scale        !== 'any') ? String(st.scale).toLowerCase()        : '';
  var wantP = (st.era          && st.era          !== 'any') ? String(st.era).toLowerCase()          : '';
  if (!wantM && !wantS && !wantP) return out;
  var ids = (typeof REAL_ERA_IDS !== 'undefined') ? REAL_ERA_IDS : Object.keys(ERAS);
  // 2026-11-24 (dashmaker): a maker named only in rows' own cells (Industrial
  // Rail on Other O Brands) — the catalogs whose rows name it (app.js).
  var rowEras = (arguments.length > 1) ? arguments[1]   // the caller already asked (rrActiveFilter) — one scan, not two
    : ((wantM && typeof rrErasOfRowMaker === 'function') ? rrErasOfRowMaker(wantM) : null);
  for (var i = 0; i < ids.length; i++) {
    var k = ids[i], d = ERAS[k];
    if (!d || k === 'all') continue;
    if (rowEras ? rowEras.indexOf(k) < 0 : (wantM && String(d.manufacturer || '').toLowerCase() !== wantM)) continue;
    if (wantS) {
      // ERA_SCALE, not WHAT_I_COLLECT.ERA_TO_SCALE: ERA_SCALE covers every era
      // in REAL_ERA_IDS, while ERA_TO_SCALE is missing the newer makers
      // (Menards, K-Line, Williams, Marx, Other O) and would silently drop them.
      var sc = (typeof ERA_SCALE !== 'undefined') ? ERA_SCALE[k] : '';
      if (!sc || String(sc).toLowerCase() !== wantS) continue;
    }
    if (wantP) {
      // _itemEraPeriod is the ONE place era→period lives (browse.js). Asked
      // with a bare {_era} it answers from that map, so this stays in step
      // with the row filter rather than growing a second copy of the table.
      var per = (typeof _itemEraPeriod === 'function') ? _itemEraPeriod({ _era: k }) : null;
      if (per !== wantP) continue;
    }
    out.push(k);
  }
  return out;
}
if (typeof window !== 'undefined') window.rrErasMatchingChips = rrErasMatchingChips;

function rrActiveFilter(photoEra) {
  try {
    var era = photoEra || ((typeof _currentEra !== 'undefined') ? _currentEra : '');
    if (era && era !== 'all') {
      var per = (typeof _itemEraPeriod === 'function') ? (_itemEraPeriod({ _era: era }) || '') : '';
      return _rrFilterForEra(era, false, per);
    }
    // 'all' meta-era — the real selection is in the chips.
    var st = (typeof _phState === 'function') ? _phState() : null;
    if (!st) return null;
    var mfrId = (st.manufacturer && st.manufacturer !== 'any') ? String(st.manufacturer).toLowerCase() : '';
    var scId  = (st.scale        && st.scale        !== 'any') ? String(st.scale).toLowerCase()        : '';
    var perId = (st.era          && st.era          !== 'any') ? String(st.era).toLowerCase()          : '';
    if (!mfrId && !scId && !perId) return null;      // genuinely unfiltered
    // dashmaker: a row-cell maker's one catalog (Other O Brands) holds other
    // makers too — the filter stays the maker's, never the whole catalog's.
    var _rowMk = (mfrId && typeof rrErasOfRowMaker === 'function') ? rrErasOfRowMaker(mfrId) : null;
    var hits = rrErasMatchingChips(st, _rowMk);
    // hotabs (2026-11-29): a maker with a tab of its own AND rows elsewhere (Bowser) still
    // gets its one tab as THE era when the chips narrow it to that tab (Bowser + HO).
    var _ownTab = hits.length === 1 && _rowMk && typeof _rrMakerWord === 'function' && ERAS[hits[0]] && ERAS[hits[0]].manufacturer && _rrMakerWord(ERAS[hits[0]].manufacturer) === _rrMakerWord(mfrId);
    if (hits.length === 1 && (!_rowMk || _ownTab)) return _rrFilterForEra(hits[0], true, perId);
    // Several eras (or none) fit. Say what IS known and leave `era` blank —
    // callers that need a single era key check for it; the maker and scale
    // constraints, which is what the readers were getting wrong, still apply.
    var mfrLabel = '';
    if (mfrId) {
      try {
        var MF = (typeof window !== 'undefined' && window.WHAT_I_COLLECT
                  && window.WHAT_I_COLLECT.MANUFACTURERS) || {};
        mfrLabel = (MF[mfrId] && MF[mfrId].label) || '';
      } catch (eM) {}
      if (!mfrLabel && _rowMk && typeof _phLabelFor === 'function') mfrLabel = _phLabelFor('manufacturer', mfrId);
      if (!mfrLabel && hits.length) mfrLabel = ERAS[hits[0]].manufacturer || '';
      if (!mfrLabel) mfrLabel = mfrId.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    }
    var scLabel  = scId  ? (_RR_CHIP_SCALE_LABEL[scId] || scId.toUpperCase()) : '';
    var perLabel = perId ? (_RR_PERIOD_LABEL[perId] || perId) : '';
    return {
      era:          '',
      // v0.9.1165: name the eras the filter DOES cover. `era: ''` says "not one
      // era"; it never meant "no catalog to search". Consumers that needed a
      // single key were returning early on '' and switching themselves off —
      // under "Lionel / O Gauge / Any Era" the photo-read number rescue, quote
      // rescue and word rescue were all inert. This is the list they need.
      eras:         hits,
      label:        [mfrLabel, scLabel, perLabel].filter(Boolean).join(' '),
      years:        perId ? (_RR_PERIOD_YEARS[perId] || '') : '',
      manufacturer: mfrLabel,
      scale:        scLabel,
      period:       perId,
      fromChips:    true,
      rowMaker:     _rowMk ? mfrLabel : '',   // dashmaker: rrRowFitsPrefer asks each row to name this maker
    };
  } catch (e) { return null; }
}
if (typeof window !== 'undefined') window.rrActiveFilter = rrActiveFilter;

// Scale comparison must be case-insensitive: ERA_SCALE ships 'g' for
// usatrains/lgb but 'G' for mth_g. A case-sensitive compare would call
// two G-scale eras different scales.
function rrSameScale(a, b) {
  var n = function (v) { return String(v || '').trim().toLowerCase(); };
  return !!n(a) && n(a) === n(b);
}
if (typeof window !== 'undefined') window.rrSameScale = rrSameScale;

// Which era does a master row belong to? `_era` when the lookup index
// tagged it; otherwise reverse-map its source tab, which survives every
// load path. Rows from the currently-loaded era carry NO `_era` (see
// _buildAllErasLookupIndex, which adds state.masterData with era=null),
// so an untagged row with an unknown tab is treated as in-era rather
// than excluded — never hide a row on a guess.
var _RR_TAB_TO_ERA = null;
function rrEraOfRow(row) {
  if (!row) return '';
  if (row._era) return row._era;
  if (!_RR_TAB_TO_ERA) {
    _RR_TAB_TO_ERA = {};
    try {
      Object.keys(ERA_TABS).forEach(function (e) {
        var t = ERA_TABS[e] && ERA_TABS[e].items;
        if (t) _RR_TAB_TO_ERA[String(t).toLowerCase()] = e;
      });
    } catch (e) {}
  }
  var tab = String(row._tab || '').toLowerCase();
  return (tab && _RR_TAB_TO_ERA[tab]) || '';
}
if (typeof window !== 'undefined') window.rrEraOfRow = rrEraOfRow;

// Split lookup hits against the active filter.
//   → { inEra: [...], offEra: [...] }   (offEra rows tagged _offEra + _offEraLabel)
// Rows in a DIFFERENT SCALE are dropped outright — an HO row is never a
// useful answer to someone filtered to O, not even as an offer.
// In 'all' mode everything is inEra, which is what 'all' means.
function rrSplitByFilter(rows) {
  var out = { inEra: [], offEra: [] };
  if (!Array.isArray(rows) || !rows.length) return out;
  var f = rrActiveFilter();
  if (!f) { out.inEra = rows.slice(); return out; }
  var lc = function (v) { return String(v || '').trim().toLowerCase(); };
  rows.forEach(function (r) {
    var e = rrEraOfRow(r);
    var sc = (e && typeof ERA_SCALE !== 'undefined') ? (ERA_SCALE[e] || '') : '';
    // v0.9.1501 (task #27): wrong scale DEMOTES -- it never hides. Dropping
    // made rows unfindable through every consumer of this split (measured:
    // the prewar No. 25 vanished from lookups under an O filter, because
    // prewar's "O & Standard" fails a strict scale compare).
    // v0.9.1503: a multi-scale era (Pre-War spans O and Standard) is not a
    // mismatch at all when the filter names one of its scales.
    // stdmodern (2026-11-08): a row whose own Gauge names another scale its line
    // carries (rrRowOwnLineScale, app.js — Lionel's modern 13100 is Standard) is
    // judged by that scale alone.
    var _own = (sc && f.scale && typeof rrRowOwnLineScale === 'function') ? rrRowOwnLineScale(r) : '';
    if (_own) { if (!rrSameScale(_own, f.scale)) { out.offEra.push(r); return; } }
    else if (sc && f.scale && !rrSameScale(sc, f.scale)) {
      var _ms = (typeof ERA_SCALES_MULTI !== 'undefined' && e && ERA_SCALES_MULTI[e]) || null;
      if (!(_ms && _ms.some(function (s2) { return rrSameScale(s2, f.scale); }))) { out.offEra.push(r); return; }
    }
    var isIn;
    if (f.era) {
      isIn = (!e || e === f.era);
    } else {
      // v0.9.1157 — a chip filter that spans several eras (e.g. Any
      // Manufacturer + O + Modern). There is no single era key to compare
      // against, so judge the row on the constraints we DO have. An untagged
      // row still counts as in-scope: never hide a row on a guess.
      var mfr = (e && typeof ERAS !== 'undefined' && ERAS[e]) ? lc(ERAS[e].manufacturer) : '';
      var per = (typeof _itemEraPeriod === 'function') ? (_itemEraPeriod(r) || '') : '';
      isIn = true;
      if (f.manufacturer && mfr && mfr !== lc(f.manufacturer)) isIn = false;
      if (f.period && per && per !== f.period) isIn = false;
      // hotabs (2026-11-29, review): a maker named in rows' own cells (rowMaker — Bowser's O
      // rows on Other O Brands, Industrial Rail) — a row on a catalog with no maker of its own
      // must name that maker too, or a KMT row with the same number reads as in-filter.
      if (isIn && f.rowMaker && !mfr && typeof rrRowMakerWord === 'function' && typeof _rrMakerWord === 'function'
          && _rrMakerWord(rrRowMakerWord(r)) !== _rrMakerWord(f.rowMaker)
          && !(typeof rrRowAlsoSoldBy === 'function' && rrRowAlsoSoldBy(r, f.rowMaker))) isIn = false;
    }
    if (isIn) { out.inEra.push(r); return; }
    try {
      r._offEra = e;
      r._offEraLabel = (typeof ERAS !== 'undefined' && ERAS[e]) ? (ERAS[e].label || e) : e;
    } catch (eT) {}
    out.offEra.push(r);
  });
  return out;
}
if (typeof window !== 'undefined') window.rrSplitByFilter = rrSplitByFilter;

// ── Keys that hold browseable master inventory (not catalogs/companions/sets/IS) ──
const MASTER_TAB_KEYS = ['items','boxes','science','construction','paper','other','serviceTools'];



// ── Search aliases: abbreviations & nicknames → canonical road names ──
// Bidirectional: typing the key OR any value will match all entries in the group.
// Each array is a group of terms that should all match each other.
const SEARCH_ALIAS_GROUPS = [
  ['prr', 'pennsylvania', 'pennsy'],
  ['nyc', 'new york central'],
  ['b&o', 'bo', 'b and o', 'baltimore and ohio'],
  ['c&o', 'co', 'c and o', 'chesapeake and ohio'],
  ['at&sf', 'atsf', 'santa fe'],
  ['up', 'union pacific'],
  ['sp', 'southern pacific'],
  ['np', 'northern pacific'],
  ['gn', 'great northern'],
  ['bn', 'burlington northern'],
  ['bnsf', 'burlington northern santa fe'],
  ['fm', 'fairbanks-morse', 'fairbanks morse'],
  ['mkt', 'katy', 'missouri-kansas-texas', 'missouri kansas texas'],
  ['nkp', 'nickel plate', 'nickel plate road'],
  ['drgw', 'd&rgw', 'denver and rio grande western', 'rio grande'],
  ['dlw', 'dl&w', 'lackawanna', 'delaware lackawanna'],
  ['l&n', 'louisville and nashville'],  // 'ln' removed S151 — Atlas uses (LN) for Low Nose
  ['n&w', 'nw', 'norfolk and western'],
  ['ns', 'norfolk southern'],
  ['cn', 'canadian national'],
  ['cp', 'canadian pacific'],
  ['cpr', 'cp rail'],
  ['ic', 'illinois central'],
  ['icg', 'illinois central gulf'],
  ['ri', 'rock island'],
  ['wp', 'western pacific'],
  ['wm', 'western maryland'],
  ['acl', 'atlantic coast line'],
  ['fec', 'florida east coast'],
  ['gm&o', 'gmo', 'gulf mobile and ohio'],
  ['el', 'erie-lackawanna', 'erie lackawanna'],
  ['nh', 'new haven'],
  ['pc', 'penn central'],
  ['cr', 'conrail'],
  ['csx'],
  ['mp', 'missouri pacific', 'mopac'],
  ['tp&w', 'tpw', 'tp and w', 'toledo peoria and western'],
  ['dt&i', 'dti', 'dt and i', 'detroit toledo and ironton'],
  ['dm&ir', 'dmir', 'dm and ir', 'duluth missabe and iron range'],
  ['rea', 'railway express agency'],
  ['pfe', 'pacific fruit express'],
  ['milw', 'milwaukee road'],
  ['soo', 'soo line'],
  ['frisco', 'slsf'],
  ['cnw', 'c&nw', 'chicago and northwestern'],
  ['cb&q', 'cbq', 'burlington'],
  ['l&n', 'louisville and nashville'],  // 'ln' removed S151 — Atlas uses (LN) for Low Nose
  ['gg1', 'gg-1'],
  ['usmc', 'united states marine corps', 'u.s. marines', 'us marines'],
  ['usn', 'u.s. navy', 'us navy'],
  ['usa', 'u.s. army', 'us army'],
];

// Build a fast lookup: lowercase term → set of all terms in its group
var SEARCH_ALIASES = {};
(function() {
  SEARCH_ALIAS_GROUPS.forEach(function(group) {
    var allTerms = group.map(function(t) { return t.toLowerCase(); });
    allTerms.forEach(function(term) {
      SEARCH_ALIASES[term] = allTerms;
    });
  });
})();

// Right-side-view placeholder image (base64 PNG) — used in wizard photo steps, dashboard, reports
// ── Manual-entry pickers ── single source of truth for the manual-add
// Manufacturer + Item Type steps (quick-pick chips + searchable dropdown).
// ═══════════════════════════════════════════════════════════════
// USER FIELDS (Phase 2, Session 81) — the ONE definition of every
// optional and custom column. Brad's parity rule: "any custom column or
// enabled optional column MUST appear in the add-item wizard details step
// AND the detail-page edit flow — one flag wires all three surfaces."
// Add a field HERE and it appears on the detail page, in the wizard's
// details step, in the edit panel, in the import's column dropdown, and in
// the Preferences manager. Nothing else to touch.
//
//   key      — PERSONAL_SCHEMA field name (column already exists at END)
//   label    — default label; CUSTOM fields let the user rename it
//   hint     — placeholder / help text
//   pref     — localStorage flag that turns it on (optional fields only)
//   custom   — true for the user-named columns (RR_CUSTOM_SLOT_COUNT of them)
//   scopedTo — 'location' means its suggestions are filtered by that field
//   prefToggle — its switch is a row of its own in Preferences → Collection
//              (toggle id), written through _prefSet so it follows the
//              account; Extra Columns then does not list it (v1863)
//   requires — another switch that must be on for this field to count at
//              all: { pref, toggle, label }. rrFieldEnabled says no while
//              that one is off; turning this on turns that one on first;
//              turning that one off turns this one off too (v1865)
// ═══════════════════════════════════════════════════════════════
// 2026-11-28 (customcols, [stated] Brad 16:58 CT "yes" to the plan, 17:17 CT
// "lets get the extra columns fixed first" — a customer's sheet carries seven
// facts of his own and the app had five): HOW MANY user-named custom columns
// exist is this ONE number. Every list of slots (the field list below, the
// table columns, the import's labels and its free-slot search, the wizard's
// labels, Fill-a-column, the "all in use" words) is made from it — never a
// hand-typed custom1…custom5 list or a [1-5] pattern (customcols_tests scans
// every app file for one). The SHEET columns are the one exception: they are
// positions, so PERSONAL_SCHEMA (app.js) names each slot's column by hand —
// 1-5 where they always were, 6-10 at the END — and the test checks that it
// names exactly the slots this number makes. Raising it later = append the
// new slots at the END of PERSONAL_SCHEMA, then change this number.
window.RR_CUSTOM_SLOT_COUNT = 10;
// The slot keys, in order: custom1 … customN.
window.rrCustomSlotKeys = function () {
  var out = [];
  for (var i = 1; i <= window.RR_CUSTOM_SLOT_COUNT; i++) out.push('custom' + i);
  return out;
};
// Is this key one of the user-named custom slots? (custom1 … customN, no
// leading zero — "custom01" is not a slot.)
window.rrIsCustomSlot = function (key) {
  var m = /^custom([1-9]\d*)$/.exec(String(key || ''));
  return !!m && +m[1] <= window.RR_CUSTOM_SLOT_COUNT;
};
window.RR_USER_FIELDS = [
  // v0.9.1865 (Brad: "location and location details should be managed
  // together. location details is under extra columns"). Location Detail's
  // switch is now the "Track Location Detail" row directly under "Track
  // Storage Location" in Preferences → Collection, greyed out until that one
  // is on — a tote with no room is not an address. One Storage Locations →
  // Manage serves both levels, as it always did.
  { key: 'locationDetail', label: 'Location Detail', hint: 'e.g. Tote 12, Shelf 3',
    pref: 'lv_locdetail_enabled', scopedTo: 'location', prefToggle: 'locdetail',
    requires: { pref: 'lv_location_enabled', toggle: 'location', get label() { return RR_PREFS_TRACK.placeLabel; } } },   // 2026-12-10 prefstidy: the switch's name in What I track (one copy; read when used — tests run slices of this file)
  // v0.9.2027 ([stated] Brad: "the shipper and master carton should just be
  // the same column"). The old free-text Shipper column IS the master carton
  // column now: its NAME is RR_MASTER_CARTON, its value is read from the
  // item's group (show: rrMasterCartonText — "Yes · 6/10" when the group holds
  // a -MBOX piece, else any text typed here before), and the Add steps ask
  // only the Yes/No master carton question (asked:false). The sheet column is
  // still headed "Shipper" (PERSONAL_SCHEMA) — words, not data, changed.
  { key: 'shipper', get label() { return RR_MASTER_CARTON; }, hint: 'Shows Yes when the item has one in its group',   // read when shown — the name is defined further down
    pref: 'lv_shipper_enabled', show: function (pd) { return rrMasterCartonText(pd); }, asked: false },
  { key: 'subCollection', label: 'Sub-collection', hint: 'e.g. 6464, Disney, Monopoly',
    pref: 'lv_subcoll_enabled' },
  // v0.9.1863 (Brad: "sub type probably need to be set up like location where
  // you can create different types"). Sub Type is a USER FIELD now, so every
  // surface follows this one line — asked when adding (chips from the saved
  // list + free text), on the item page, in the edit panel, a column, the
  // import. Its switch is the "Track Sub Types" row in Preferences →
  // Collection (prefToggle = that row's toggle id), written through _prefSet
  // like Location's, so it follows the ACCOUNT; the saved list is
  // rrSavedSubTypes below. The paper sections keep writing their own
  // built-in sub types untouched.
  // 2026-12-04 (bulkedittypes; customer Tony's "Class" level, [stated] Brad 22:04 CT "yes"): the hint
  // says Sub Type is where a class or model goes (the Type above it is the car's kind).
  { key: 'subType', label: 'Sub Type', hint: 'Class or model — e.g. PFE R-40-23, PS-1, Operating car',
    pref: 'lv_subtype_enabled', choices: 'subtypes', prefToggle: 'subtype' },
].concat(window.rrCustomSlotKeys().map(function (k, i) {
  // the user-named custom columns, made from RR_CUSTOM_SLOT_COUNT (customcols)
  return { key: k, label: 'Custom ' + (i + 1), hint: '', pref: 'lv_' + k + '_enabled', custom: true };
}), [
  // 2026-10-31 — COMMAND IDs ([stated] Brad, PLAN 2026-10-31 "yes"): the
  // number this copy answers to on each command-control system. Defined HERE,
  // once, so My Collection's "+ Add a column", the report builder and the
  // import pick them up with nothing typed twice. ownCard: 'cmdid' = "shown by
  // its own card" — the Command ID card on the item page and the "＋ Add
  // command ID" button on the Add steps are their ONLY way in, so the Add
  // steps' plain boxes, the Details grid, Update Info and Preferences → Extra
  // Columns leave them out (rrFieldEnabled / rrUserFieldsForItem below). No
  // switch (no pref): nothing shows until someone taps the button.
  //   pick   — the system's name in the drop-down (2026-11-02: one drop-down
  //            + one number box, [stated] Brad "yes")
  //   sys    — the system ('tmcc' / 'dcs' / 'dcc' / 'other'): the duplicate warning
  //            compares only within one system, the hint names it
  //   short  — the words over the big number on the card ("LEGACY / TMCC 12")
  //   say    — the system in a sentence ("…is also set to TMCC / Legacy 12")
  //   words  — what a search may start with to mean THIS system ("DCS 12")
  //   digits — whole number, at most this many digits (DCC long addresses
  //            pass 9999); a leading zero is ignored ("07" = "7")
  //   importRe — a spreadsheet heading the import maps here on its own
  // Listed in the order the card shows them; the sheet's own column order is
  // PERSONAL_SCHEMA's (app.js), as for every field.
  { key: 'tmccId', label: 'TMCC / Legacy ID', pick: 'TMCC / Legacy', short: 'LEGACY / TMCC', say: 'TMCC / Legacy', sys: 'tmcc', hint: 'e.g. 12',
    ownCard: 'cmdid', digits: 5, words: ['tmcc', 'legacy'],
    importRe: /^(tmcc|legacy|tmcc\s*\/?\s*legacy|legacy\s*\/?\s*tmcc|tmcc\s*or\s*legacy)(\s*(id|#|no\.?|num(ber)?|address|addr\.?))?$/ },
  { key: 'dcsId', label: 'DCS ID', pick: 'DCS', short: 'DCS', say: 'DCS', sys: 'dcs', hint: 'e.g. 7',
    ownCard: 'cmdid', digits: 5, words: ['dcs'],
    importRe: /^(mth\s*)?dcs(\s*(id|#|no\.?|num(ber)?|address|addr\.?))?$/ },
  { key: 'dccAddress', label: 'DCC Address', pick: 'DCC', short: 'DCC', say: 'DCC', sys: 'dcc', hint: 'e.g. 3 or 1234',
    ownCard: 'cmdid', digits: 5, words: ['dcc'],
    importRe: /^dcc(\s*(id|#|no\.?|num(ber)?|address|addr\.?|loco\s*address))?$/ },
  // 2026-11-02 ([stated] Brad: "a drop down to show the 4 and then a box to
  // enter it" → "yes" to TMCC / Legacy, DCS, DCC and Other): any other
  // command system's number. Its own column at the END, like the other three.
  { key: 'otherCmdId', label: 'Other Command ID', pick: 'Other', short: 'OTHER', say: 'Other', sys: 'other', hint: 'e.g. 5',
    ownCard: 'cmdid', digits: 5, words: ['other'],
    importRe: /^other\s*(command\s*)?(id|#|no\.?|num(ber)?|address|addr\.?)$/ },
]);
// ═══════════════════════════════════════════════════════════════
// 2026-11-07 ([stated] Brad "yes" — PLAN_2026-11-07_SET_WORDS): Add → Set
// finds a set WORD BY WORD (rrSetMatches, wizard-suggestions.js). The words it
// ignores (every set on the Postwar Sets tab is a Lionel Postwar set, and the
// book calls one a set, an outfit or a train), the spellings that mean the same
// gauge, and what the list says. Change a word HERE.
// ═══════════════════════════════════════════════════════════════
window.RR_SET_SEARCH = {
  ignore: ['set', 'sets', 'outfit', 'outfits', 'train', 'trains', 'lionel', 'postwar', 'post-war', 'the', 'with', 'and', '&'],
  same: [['o27', '027']],   // the first spelling is read as the second, in what is typed and in the set's own words
  max: 15,                  // sets shown at once
  more: '{shown} of {total} sets \u2014 add a word to narrow it',
  none: 'No set has all of these words \u2014 try fewer.',
};
// ═══════════════════════════════════════════════════════════════
// 2026-11-07 ([stated] Brad 2026-10-24 "yes on the sale report" → 2026-11-07
// "its own" + "yes"): the ready-made For Sale List report — a report-builder
// report, like the Command ID one (rrForSaleReportDef, reports.js). Every
// word it says is HERE: its row on the Reports page, the builder's "Listed
// for sale" filter and the three For Sale columns any report may use.
// ═══════════════════════════════════════════════════════════════
window.RR_FORSALE_REPORT = {
  reportName: 'For Sale List',
  reportDesc: 'Everything you have listed for sale, with asking prices \u2014 ready to print or send to a buyer or dealer.',
  filterLabel: 'Listed for sale',
  colAsking: 'Asking Price',
  colListed: 'Listed',
  colSaleNotes: 'Sale Notes',
};
// ═══════════════════════════════════════════════════════════════
// COMMAND IDs — 2026-10-31 ([stated] Brad: "a clickable button on the item
// add and item detail page that when you click it you can add the code …
// that way its clean until you click it" → "yes"). Every word the card, the
// Add button, the duplicate warning, the search and the report say is HERE;
// the fields themselves are the three ownCard entries in RR_USER_FIELDS
// above. command-ids.js is the only code that draws or writes them.
// ═══════════════════════════════════════════════════════════════
window.RR_CMDID = {
  title: 'Command ID',
  addBtn: '＋ Add command ID',
  save: 'Save',
  cancel: 'Cancel',
  done: 'Done',
  change: 'Tap to change',
  intro: 'Pick the system, then the number you key into your remote to run this one.',
  // 2026-11-02 ([stated] Brad: "we need to just show what each engine has not a
  // box for all three, lionel and atlas engines will always be tmcc/legacy, mth
  // has dcc [DCS — confirmed], the ho and n and others may be dcc or other. so
  // we just need a drop down to show the 4 and then a box to enter it" → "yes"):
  // ONE drop-down (the four systems, in RR_USER_FIELDS order) and ONE number
  // box. Which system the drop-down starts on: the system the copy already
  // has a number for; else what the catalog says (hintRules below); else the
  // maker's (makerSys — read by rrMakerKey, the one maker rule); else
  // fallbackSys. Switching the drop-down shows that system's own number —
  // an engine on two systems (MTH Proto-Sound 3) keeps both.
  pickLabel: 'System',
  numLabel: 'Number',
  makerSys: { lionel: 'tmcc', atlas: 'tmcc', mth: 'dcs' },
  fallbackSys: 'dcc',
  hint: 'Catalog: {say}',
  bad: '{label} must be a whole number of up to {n} digits.',
  saved: 'Command ID saved',
  cleared: 'Command ID cleared',
  // the duplicate warning — never blocks (some owners keep a spare on purpose)
  clashTitle: 'Same number twice',
  clash: 'Your {item} is also set to {sys} {num}. Both will answer the remote.',
  keepBoth: 'Keep both',
  changeThis: 'Change this one',
  clashNote: 'Also on your {item}',
  // search: "ID 12" means any system; each field's own `words` mean that one
  searchAny: ['id'],
  // the ready-made report (report builder)
  reportName: 'Command ID Report',
  reportDesc: 'Only the items that have a Command ID — the number each one answers to, sorted by system. Print it and keep it by the controller.',
  reportFilter: 'Has a Command ID',
  // WHAT THE CATALOG SAYS IS INSIDE (measured 2026-10-31 on the live master):
  // Lionel Modern's Control column, Atlas O / Weaver's Track Power, and the
  // words of any description. First rule per system wins; the first system
  // found is put first in the boxes. Read from the row's own words — never a
  // list of item numbers. The hint only SUGGESTS: all three boxes are always
  // there, and the button is offered on every Modern item whatever this says.
  hintRules: [
    { from: 'control',    re: /legacy/i,                              sys: 'tmcc', say: 'Legacy' },
    { from: 'control',    re: /tmcc/i,                                sys: 'tmcc', say: 'TMCC' },
    { from: 'control',    re: /command\s*control/i,                   sys: 'tmcc', say: 'Command Control' },
    { from: 'trackPower', re: /tmcc/i,                                sys: 'tmcc', say: 'TMCC' },
    { from: 'trackPower', re: /\bdcs\b/i,                             sys: 'dcs',  say: 'DCS' },
    { from: 'trackPower', re: /\bdcc\b/i,                             sys: 'dcc',  say: 'DCC' },
    { from: 'words',      re: /proto[-\s]?sound/i,                    sys: 'dcs',  say: 'Proto-Sound — DCS' },
    { from: 'words',      re: /\bdcs\b/i,                             sys: 'dcs',  say: 'DCS' },
    { from: 'words',      re: /\blegacy\b/i,                          sys: 'tmcc', say: 'Legacy' },
    { from: 'words',      re: /\btmcc\b|trainmaster\s+command/i,      sys: 'tmcc', say: 'TMCC' },
    { from: 'words',      re: /\bdcc\b|\bdecoder\b|\bmts\b/i,         sys: 'dcc',  say: 'DCC' },
  ],
};
// ── v0.9.1867: EVERY user-field setting follows the ACCOUNT ─────────
// A custom column's name (lv_label_customN) and every field's on/off flag
// (lv_*_enabled) are account settings now: written through _prefSet, read
// through _prefGet (the one reader, v1825 — a value written before its key
// went through _prefSet is stamped and pushed on its first read), carried by
// the account prefs file newest-per-setting. They used to ride look-sync's
// all-or-nothing file, which turned out never to have synced at all (its
// readiness check looked for driveCache on window; it is a const). ONE
// reader for the raw value, so Node tests without app.js still work.
window.rrPrefRead = function (k) {
  try { return (typeof _prefGet === 'function') ? _prefGet(k, null) : localStorage.getItem(k); }
  catch (e) { return null; }
};
// …and ONE guarded door to the ONE write path (_prefSet, app.js). The guard
// is for load order and Node tests only; in the app this IS _prefSet. A
// setting that is "removed" is written as '' — the account merge can add or
// update a key, never forget one, and every reader treats '' as unset.
window.rrPrefWrite = function (k, v) {
  try {
    if (typeof _prefSet === 'function') _prefSet(k, v);
    else localStorage.setItem(k, v);
  } catch (e) {}
};
// Name a spare custom column and switch it on — ONE writer (v0.9.1867). The
// Fill-a-column flow (rrTagClaimCustom), the import's mapping screen (its
// three doors), the import's write step and Preferences → Extra Columns all
// come through here; it used to be written in four places. A blank name
// un-names the slot ('' — see rrPrefWrite) and leaves its switch alone.
// v0.9.2018 ([stated] Brad, 2026-10-23): a name another column already has is
// refused here — one door, so the doubled "Customer Name" heading cannot come
// back by any route — and a newly named column joins the item page's saved
// field list ("if i add a custom column, have it automatically show in the
// item detail page"). opts.auto: the import naming columns from a sheet's
// own headers, unattended — it keeps its old behaviour (no refusal, no toast).
window.rrFieldClaimCustom = function (key, label, opts) {
  opts = opts || {};
  var f = (window.RR_USER_FIELDS || []).filter(function (x) { return x.key === key; })[0];
  if (!f || !f.custom) return '';
  var v = String(label || '').trim();
  if (v && !opts.auto) {
    var taken = rrCustomNameTaken(v, key);
    if (taken) {
      if (!opts.quiet && typeof showToast === 'function') showToast('You already have a column called \u201c' + taken + '\u201d \u2014 pick another name', 4000, true);
      return '';
    }
  }
  var was = '';
  try { was = String(rrPrefRead('lv_label_' + key) || '').trim(); } catch (e) {}
  if (v && !was) _rrFieldUndelete(key, v);   // 2026-12-31 (columndelete): a slot named again is no longer a deleted column
  rrPrefWrite('lv_label_' + key, v);
  if (v) rrPrefWrite(f.pref, 'true');
  if (v && !was && typeof rrDetailFieldsJoin === 'function') { try { rrDetailFieldsJoin('uf_' + key); } catch (e) {} }
  return v;
};
// ══ 2026-12-31 — DELETE A CUSTOM COLUMN (columndelete) ═══════════════════════
// Customer Drew, report #90: "I want to delete custom colum I made cant see how
// to do that". It took three steps on two screens (× on the table, then the
// name and the switch in Preferences). [stated] Brad 2026-12-31 15:50 CT "Yes"
// to one Delete this column button in both places.
//   · rrFieldDeleteCustom(key) is the ONE writer; rrFieldDeleteAsk(key) asks
//     first (how many items have something in it) and is what both buttons call.
//   · Nothing is erased: what was typed stays in the member's Google Sheet. The
//     column's old name is kept (lv_deleted_customN), so a deleted column that
//     still has something in it (rrFieldDeleted) is shown nowhere — the item page,
//     Update Info, reports, + Add — is never handed to a new column, and
//     Preferences offers "Bring it back" (rrFieldBringBack).
//   · A deleted column with nothing in it is simply a spare again.
const RR_COLUMN_DELETE = {
  button: 'Delete this column',
  short: 'Delete',
  title: 'Delete this column?',
  ok: 'Delete column',
  cancel: 'Keep it',
  askEmpty: function (name) { return '“' + name + '” will be gone from My Collection, For Sale and your item pages. None of the items here have anything in it.'; },
  askUsed: function (name, n) {
    return '“' + name + '” has something in it on ' + n.toLocaleString() + (n === 1 ? ' item' : ' items') + '. The column will be gone from My Collection, For Sale, your item pages and reports.\n\nWhat you typed stays in your Google Sheet, and you can bring the column back in ' + RR_PREFS_TRACK.where + '.';
  },
  done: function (name) { return 'Column “' + name + '” deleted'; },
  gone: function (n) { return 'Deleted. ' + n.toLocaleString() + (n === 1 ? ' item still has' : ' items still have') + ' something in it.'; },
  back: 'Bring it back',
  backDone: function (name) { return 'Column “' + name + '” is back'; },
  backTaken: function (name) { return 'You already have a column called “' + name + '”. Type a name for the one you are bringing back.'; },
};
if (typeof window !== 'undefined') window.RR_COLUMN_DELETE = RR_COLUMN_DELETE;
function _rrFieldCustomDef(key) {
  return (window.RR_USER_FIELDS || []).filter(function (x) { return x.key === key && x.custom; })[0] || null;
}
// The name a deleted column had, or '' when this slot is not a deleted column.
window.rrFieldDeleted = function (key) {
  if (!window.rrIsCustomSlot(key)) return '';
  try {
    if (String(rrPrefRead('lv_label_' + key) || '').trim()) return '';
    return String(rrPrefRead('lv_deleted_' + key) || '').trim();
  } catch (e) { return ''; }
};
// How many items of the open collection have something in it.
window.rrFieldUsedCount = function (key) {
  try {
    return Object.values((typeof state !== 'undefined' && state && state.personalData) || {}).filter(function (p) {
      return p && p[key] != null && String(p[key]).trim() !== '';
    }).length;
  } catch (e) { return 0; }
};
window.rrFieldDeleteCustom = function (key) {
  var f = _rrFieldCustomDef(key);
  if (!f) return '';
  var name = window.rrFieldLabel(f);
  rrPrefWrite('lv_deleted_' + key, name);
  rrPrefWrite('lv_label_' + key, '');
  rrPrefWrite(f.pref, 'false');
  // the two settings that point at ONE of his columns stop pointing at this one
  [window.RR_NEXTINV_KEY_PREF, window.RR_DUPCOL_KEY_PREF].forEach(function (k) {
    if (String(rrPrefRead(k) || '').trim() === key) rrPrefWrite(k, '');
  });
  if (typeof rrDetailFieldsLeave === 'function') rrDetailFieldsLeave('uf_' + key);
  if (typeof rrTablesForget === 'function') rrTablesForget(key);
  return name;
};
// A slot named while it is marked deleted. Under ANOTHER name it is a new column:
// the old one's highest inventory number and "These are fine" marks are not its.
function _rrFieldUndelete(key, name) {
  var old = window.rrFieldDeleted(key);
  if (!old) return;
  if (old.toLowerCase() !== String(name).toLowerCase() && !window.rrFieldUsedCount(key)) {
    rrPrefWrite(window.rrNextInvHighPref(key), '');
    var fine = window.rrDupColFineList(), left = fine.filter(function (id) { return id.indexOf(key + '|') !== 0; });
    if (left.length !== fine.length) rrPrefWrite(window.RR_DUPCOL_FINE_PREF, JSON.stringify(left));
  }
  rrPrefWrite('lv_deleted_' + key, '');
}
// What both buttons call. Resolves true when the column was deleted.
window.rrFieldDeleteAsk = function (key) {
  var f = _rrFieldCustomDef(key), W = RR_COLUMN_DELETE;
  if (!f) return Promise.resolve(false);
  var name = window.rrFieldLabel(f), n = window.rrFieldUsedCount(key);
  return appConfirm(rrEsc(n ? W.askUsed(name, n) : W.askEmpty(name)), { title: W.title, ok: W.ok, cancel: W.cancel, danger: true }).then(function (yes) {
    if (!yes) return false;
    window.rrFieldDeleteCustom(key);
    if (typeof rrTablesRepaintOpen === 'function') rrTablesRepaintOpen();
    if (typeof showToast === 'function') showToast(W.done(name), 3000);
    return true;
  });
};
window.rrFieldBringBack = function (key) {
  var name = window.rrFieldDeleted(key), W = RR_COLUMN_DELETE;
  if (!name) return Promise.resolve(false);
  var put = function (v) {
    v = String(v == null ? '' : v).trim();
    if (!v || !window.rrFieldClaimCustom(key, v)) return false;
    if (typeof showToast === 'function') showToast(W.backDone(v), 3000);
    return true;
  };
  if (!window.rrCustomNameTaken(name, key)) return Promise.resolve(put(name));
  return appPrompt(rrEsc(W.backTaken(name)), name + ' 2', { title: W.back, ok: W.back }).then(put);
};
// Is this name already a column? Another custom column's name, a fixed extra
// field's name (Sub-collection, Shipper …), or a built-in My Collection column
// (Item #, Description …). Case and outer spaces do not matter. Returns the
// existing name as written, or ''.
window.rrCustomNameTaken = function (name, exceptKey) {
  var want = String(name || '').trim().toLowerCase();
  if (!want) return '';
  var hit = '';
  try {
    (window.RR_USER_FIELDS || []).forEach(function (f) {
      if (hit || f.key === exceptKey) return;
      var nm = f.custom ? String(rrPrefRead('lv_label_' + f.key) || '').trim() : String(f.label || '').trim();
      if (nm && nm.toLowerCase() === want) hit = nm;
    });
    if (!hit && typeof rrTableCols === 'function') {
      rrTableCols('collection').forEach(function (c) {
        if (hit || c.userField || c.pdKey === exceptKey) return;
        var nm = String(c.label || '').trim();
        if (nm && nm.toLowerCase() === want) hit = nm;
      });
    }
  } catch (e) {}
  return hit;
};
// A user-named custom column's label lives in prefs; optional fields keep
// their fixed label. ONE reader so every surface shows the same words.
window.rrFieldLabel = function (f) {
  try {
    if (f.custom) {
      var v = rrPrefRead('lv_label_' + f.key);
      if (v && v.trim()) return v.trim();
    }
  } catch (e) {}
  return f.label;
};
// Enabled = the user switched it on, OR an import already put data in it.
// v0.9.1865: a field that needs another switch (requires) is OFF while that
// one is off, whatever its own flag says: Location Detail without Location
// is a tote with no room. (v1867: every flag is read through rrPrefRead.)
window.rrFieldEnabled = function (f) {
  // 2026-10-31: a field shown by its own card (the Command IDs) has no switch
  // and is never "on" — so no plain box asks for it anywhere.
  if (f && f.ownCard) return false;
  try {
    var own = rrPrefRead(f.pref);   // read first, so the heal happens even while the gate below says no
    if (f.requires && rrPrefRead(f.requires.pref) !== 'true') return false;
    if (own === 'true') return true;
    if (f.custom && rrPrefRead('lv_label_' + f.key)) return true;
  } catch (e) {}
  return false;
};
// ═══════════════════════════════════════════════════════════════
// WHAT EACH COLUMN IS — v0.9.1862: ONE sentence per column, written once.
// Brad, 2026-10-02, looking at My Collection's "+ Add a column" menu: "what
// is sub collection?" … "what are [Custom 1, 2, 3]?" … "we need a pop up
// when you hover over these with a short description of what they are."
// The import screen has had these words since v0.9.1514 (Brad, testing it
// live: "I had no idea") — as its own private list, so the table, the
// headings and Preferences → Extra Columns had none. Now they live here,
// keyed by the PERSONAL sheet field name (PERSONAL_SCHEMA), and everything
// reads them through rrFieldHelp: the + Add menu and the column headings
// (browse.js), Preferences → Extra Columns (prefs.js), the import's
// "What these mean" panel (import-ui.js, which adds only its own two
// import-only destinations). A table column with no line here fails
// collection_columns_tests. Plain words; no sentence says "AI".
// ═══════════════════════════════════════════════════════════════
window.RR_FIELD_HELP = {
  itemNum:         'The maker’s catalogue number — 6464-25, 30-4021. Not the number painted on the model.',
  manufacturer:    'Who made it: Lionel, MTH, K-Line, Atlas…',
  gauge:           'The size: O, O-27, HO, N, S, Standard.',
  variation:       'Which version of this catalogue number — makers changed colours, lettering and trucks over a run, and each version has its own number.',
  itemType:        'What kind of item it is: Diesel, Boxcar, Caboose, Accessory, Catalog…',
  photoItem:       'The first photo you took of it.',
  description:     'The catalogue’s description of this item.',
  userEstWorth:    'What you think it’s worth now.',
  askingPrice:     'The price you are asking for it.',
  dateListed:      'The day you put it up for sale.',
  dateAdded:       'The day you added it to The Rail Roster.',
  location:        'The big place it lives: Basement, Storage Unit 206, Room 107.',
  locationDetail:  'The spot inside that place: Tote 12, Rack 1 Shelf 3. Splitting them lets you ask “what’s in Tote 12?”',
  condition:       'Your 1–10 condition rating, 10 being mint.',
  yourGrade:       'Your condition/grade written your way (C9/P8, Ex, Mint). Kept as-is; we add our 1–10 beside it.',
  yourDescription: 'Your own words for the item. Kept exactly as you wrote them, and searchable.',
  priceItem:       'What YOU paid for it.',
  roadName:        'The railroad it’s lettered for: Santa Fe, Pennsylvania, Great Northern.',
  roadNumber:      'The number painted on the model — the cab or car number.',
  yearMade:        'The year the item was made. (Not the year of the real thing it models.)',
  hasBox:          'Whether you have its original box (Yes/No).',
  notes:           'Anything else you want to remember about this piece.',
  get subType() { return 'A finer sort under the Type, in your own words — a class or model (PFE R-40-23, PS-1), or Operating car, Repaint, Factory error. Set your list up under ' + RR_PREFS_TRACK.where + ' → ' + RR_PREFS_TRACK.subBtn + '. (Paper items get theirs filled in automatically.)'; },
  shipper:         'The outer carton you’d ship it in — NOT the item’s own box. You can have both.',
  category:        'The family its type belongs to — Engines, Freight, Passenger, Cabooses, Accessories — the same groups the Dashboard counts by. Worked out from the Type; you never type it.',   // 2026-12-04 (bulkedittypes)
  subCollection:   'Your own groups for quick look-ups — “all my Disney cars”, “all my mint cars”, 6464 series. One item, one group.',
  datePurchased:   'When you bought it.',
  purchasedFrom:   'Who you bought it from — a shop, a show, a person.',
  quantity:        'How many copies this row stands for.',
  // 2026-10-31: the Command IDs (RR_USER_FIELDS, ownCard 'cmdid')
  tmccId:          'The number this engine (or car, or accessory) answers to on a Lionel TMCC / Legacy base. Set it on the item page with “＋ Add command ID”.',
  dcsId:           'The number it answers to on MTH DCS. Set it on the item page with “＋ Add command ID”.',
  dccAddress:      'The address it answers to on a DCC system (HO, N, G and most other scales). Set it on the item page with “＋ Add command ID”.',
  otherCmdId:      'The number it answers to on any other command system. Set it on the item page with “＋ Add command ID”.',
};
// The sentence for a field, or '' when there is none. The custom slots
// are the only ones whose words depend on the user: a named slot is "your
// own column, <name>"; an unnamed one is a spare waiting for a name.
window.rrFieldHelp = function (key) {
  var k = String(key || '');
  if (window.rrIsCustomSlot(k)) {
    var nm = '';
    try { nm = (localStorage.getItem('lv_label_' + k) || '').trim(); } catch (e) {}
    return nm
      ? 'Your own column, “' + nm + '” — whatever you want to track.'
      : 'A spare column of your own. Name it and it behaves like every other column: asked when you add an item, shown on the item page, filled by an import.';
  }
  return window.RR_FIELD_HELP[k] || '';
};
// ═══════════════════════════════════════════════════════════════
// THE NON-TRAIN SECTIONS — v0.9.1843 (Brad, roadmap 4.27: "Memorabilia")
// Catalogs, Paper Items, Mock-Ups and Memorabilia: the ONE definition.
// Since v0.9.990 these rows live in My Collection with a Type; the four
// old tabs are never created again (a sheet that has them keeps them).
// Until v0.9.1842 the fourth section was called "Other Lionel" — in the
// add screen, the filter list, the section chip and the Type column of
// every user's sheet — which told an MTH or Atlas collector their dealer
// sign was "Other Lionel". The word was hard-typed in fifteen places
// across eight files; now it is here, once. Nothing else spells these.
//
//   id       — the section key the code uses ('other' stayed: a key,
//              not a word anyone sees)
//   label    — the section name the user sees (chip, filter list, titles)
//   single   — one item of it: the Type-filter value and the row badge
//   type     — the Type written to the sheet for a new row
//   reads    — every spelling accepted from a sheet, lower-case: what this
//              release writes AND what older releases wrote. NEVER drop
//              one — the rows are in people's sheets. A legacy spelling
//              is read as the section and shown as `type` (ephCanonType);
//              the sheet cell keeps its old word until that row is next
//              saved, when it is written the current way.
//   sheetTab — the old tab's name in sheets made before v0.9.990: read
//              for legacy rows, coloured and locked by the sheet
//              formatter when present, never created.
//   emoji    — the chip's mark. (Chip colours stay where the chips are —
//              the colour ratchet, v0.9.1154.)
// ═══════════════════════════════════════════════════════════════
const EPHEMERA_TABS = [
  { id: 'catalogs', label: 'Catalogs',    single: 'Catalog',     type: 'Catalog',     reads: ['catalog'],                     sheetTab: 'Catalogs',     emoji: '📒' },
  { id: 'paper',    label: 'Paper Items', single: 'Paper Item',  type: 'Paper',       reads: ['paper', 'paper item'],         sheetTab: 'Paper Items',  emoji: '📄' },
  { id: 'mockups',  label: 'Mock-Ups',    single: 'Mock-Up',     type: 'Mock-Up',     reads: ['mock-up', 'mockup'],           sheetTab: 'Mock-Ups',     emoji: '🔩' },
  { id: 'other',    label: 'Memorabilia', single: 'Memorabilia', type: 'Memorabilia', reads: ['memorabilia', 'other lionel'], sheetTab: 'Other Lionel', emoji: '📦' },
];
// The section with this id, or null.
function ephTab(id) {
  for (var i = 0; i < EPHEMERA_TABS.length; i++) if (EPHEMERA_TABS[i].id === id) return EPHEMERA_TABS[i];
  return null;
}
// Which section a row's Type names — '' when it is a train (or anything
// else). Every spelling in `reads` counts, so a row typed the old way
// lands in the same section as one typed today.
function ephSectionOfType(itemType) {
  var t = String(itemType || '').trim().toLowerCase();
  if (!t) return '';
  for (var i = 0; i < EPHEMERA_TABS.length; i++) if (EPHEMERA_TABS[i].reads.indexOf(t) >= 0) return EPHEMERA_TABS[i].id;
  return '';
}
// The current spelling of a section Type — a legacy spelling read from a
// sheet becomes the word this release writes; anything else is returned
// as it came. The personal-row parser runs every Type through this, so
// the rest of the app only ever meets one spelling per section.
function ephCanonType(itemType) {
  var id = ephSectionOfType(itemType);
  return id ? ephTab(id).type : itemType;
}
if (typeof window !== 'undefined') { window.EPHEMERA_TABS = EPHEMERA_TABS; window.ephTab = ephTab; window.ephSectionOfType = ephSectionOfType; window.ephCanonType = ephCanonType; }
// ═══════════════════════════════════════════════════════════════
// WHERE AN ITEM'S PHOTO FOLDER LIVES — the ONE definition (v0.9.1995)
// Brad, 2026-10-19, looking at "My Collection Photos" with eighteen drawing
// folders loose beside the era folders: "why does the dwgs all have
// individual folders, those all should be under paper and then a sub folder
// dwgs" → "all items need to be in a main folder" → "yes" to Paper → Drawings
// and Other Items.
//
// Under "My Collection Photos" only MAIN folders sit at the top: the era
// folders (each ERAS label), PAPER, OTHER, and the app's own FEATURE folders.
// Every item folder goes inside one of them. drive.js `_rrPhotoHome` is the
// one decider and it never answers "the top level" — when nothing else
// places an item, the answer is OTHER. Change a name or a mapping HERE only.
const RR_PHOTO_HOME = {
  PAPER: 'Paper',
  OTHER: 'Other Items',
  OTHER_PAPER: 'Other Paper',
  // The app's own folders that sit at the top on purpose (Workbench part
  // photos, My Manuals). The tidy-up leaves them where they are.
  FEATURE: ['Parts', 'Manuals'],
  // A paper row's Sub Type — its paper type, before any " — " — names its
  // Paper folder. The types are the Add wizard's paper types.
  PAPER_TYPE: {
    'Catalog': 'Catalogs', 'Operating Manual': 'Operating Manuals',
    'Dealer Promo Kit': 'Dealer Promo Kits', 'Magazine': 'Magazines',
    'Dealer Paper': 'Dealer Paper', 'Dealer Display Poster': 'Posters',
    'Reference Book': 'Reference Books', 'Promotional Item': 'Promotional Items',
    'Instruction Sheet': 'Instruction Sheets', 'Blueprint / Drawing': 'Drawings',
    'Service Manual': 'Service Manual',   // v0.9.2005 (the Service Manual checklist)
  },
  // The number the app makes for a paper item (generatePaperItemNum in
  // wizard-save.js: DWG-1957-386, CAT-1957-001) starts with its type's code.
  // Used when no owned row says what the item is.
  PAPER_CODE: {
    CAT: 'Catalogs', OPM: 'Operating Manuals', DPK: 'Dealer Promo Kits',
    MAG: 'Magazines', DPP: 'Dealer Paper', POS: 'Posters', REF: 'Reference Books',
    PRO: 'Promotional Items', IS: 'Instruction Sheets', DWG: 'Drawings',
    OTH: 'Other Paper', PAP: 'Other Paper',
    SM: 'Service Manual',                 // v0.9.2005: a service-manual page (SM-0204) — Paper › Service Manual
  },
  // My Collection sections (EPHEMERA_TABS ids, via ephSectionOfType): a word
  // is that Paper folder, '*' = by the row's paper type, null = OTHER.
  SECTION: { catalogs: 'Catalogs', paper: '*', mockups: null, other: null },
  // Older section numbers (generateEphemeraItemNum): 80yy- catalogs,
  // 81yy-PAP paper, 82yy-/83yy- mock-ups and memorabilia.
  SECTION_NUMBER: [
    { re: /^80\d\d-[A-Z]+$/, section: 'catalogs' },
    { re: /^81\d\d-[A-Z]+$/, section: 'paper' },
    { re: /^8[23]\d\d-[A-Z]+$/, section: 'other' },
  ],
  // Endings the app adds to an item's number for its box, master box and
  // sheet folders — 6-36814-BOX files with 6-36814.
  PART_SUFFIX: /-(BOX|MBOX|IS)$/i,
  // A set list is kept per era (ERA_TABS.<era>.sets); a set row says which
  // (rrSetEra, app-data.js). This is the era of a row that does not say.
  SET_ERA: 'pw',
  // The tidy-up that moves loose top-level folders into their main folder.
  // v0.9.1995 shipped it OFF until Brad approved the move list for his own
  // Drive (32 moved 2026-10-20); v0.9.1998 switches it on for everyone
  // (Brad: "yes").
  AUTO_TIDY: true,
  TIDY_FIRST_DELAY_MS: 90000,     // after start-up, so the collection has loaded
  TIDY_EVERY_HOURS: 24,           // at most once a day per collection
  // 2026-12-18 (photohome, PLAN_2026-12-18_PHOTO_FOLDER_FILING.md — [stated] Brad
  // 13:41 CT "Yes"): with the tidy-up, the re-filing pass (drive.js
  // driveRefileFromOther) moves a folder a new add left in "Other Items" to its
  // home — only when the collector owns that number and every copy agrees on one
  // home. Same timing as the tidy-up; a run that could not finish tries again
  // after REFILE_RETRY_HOURS instead of at every start.
  AUTO_REFILE: true,
  REFILE_RETRY_HOURS: 6,
};
if (typeof window !== 'undefined') window.RR_PHOTO_HOME = RR_PHOTO_HOME;
// v0.9.2061 — A NUMBER THE APP MADE ITSELF is not a catalog item. 75 community
// submissions (2026-10-30) were all the app's own numbers: box / sheet /
// carton pieces (6-36814-BOX), paper items (DWG-1957-386, OTH-…) and older
// section numbers (8058-CON). The Collector's Market send asked "is it in the
// catalog?" of every owned row, so each one was filed for catalog review.
// [stated] Brad "ship it". The shapes are EXACTLY the ones the app writes —
// TIGHTER than RR_PHOTO_HOME's photo-folder guesses, because the live catalog
// holds real items of the looser shapes (8150-J, 8054-NB, 8375-X, and
// CAT-ELLIOT-ROWLAND-CATAL-001), and a real item must never be held back:
//   a piece:   anything ending -BOX / -IS / -MBOX     (RR_PHOTO_HOME.PART_SUFFIX)
//   paper:     CODE-NNN or CODE-<year>-NNN            (generatePaperItemNum;
//              CODE from RR_PHOTO_HOME.PAPER_CODE; SM-0204 service pages)
//   a section: 80yy-CON … 83yy-USR                    (generateEphemeraItemNum;
//              only its own endings, below)
// tests/app_made_numbers_2061_tests.js proves both makers' codes are listed
// here, so a new paper type or ending cannot slip past.
const RR_APP_SECTION_ENDINGS = ['CON', 'ADV', 'DLR', 'OTH', 'PAP', 'MU', 'USR'];
function rrIsAppMadeNumber(itemNum) {
  const H = RR_PHOTO_HOME;
  const n = String(itemNum == null ? '' : itemNum).trim().toUpperCase();
  if (!n) return false;
  if (H.PART_SUFFIX.test(n)) return true;
  const p = /^([A-Z]{2,3})-(?:[^-\s]{1,8}-)?(\d{3,4})$/.exec(n);
  if (p && Object.prototype.hasOwnProperty.call(H.PAPER_CODE, p[1])) return true;
  const s = /^8[0-3]\d\d-([A-Z]+)$/.exec(n);
  return !!(s && RR_APP_SECTION_ENDINGS.indexOf(s[1]) >= 0);
}
if (typeof window !== 'undefined') window.rrIsAppMadeNumber = rrIsAppMadeNumber;
// ═══════════════════════════════════════════════════════════════
// FEATURE TABS — the ONE registry (v0.9.1861)
// Brad, 2026-10-02, a "Deleted Rowss" chip in My Collection listing two
// cleared service-history rows as garbled items: "so lets get rid of that.
// it will confuse a user."
//
// A feature that writes its own tab on the user's sheet (Parts Needed,
// Contacts, Barcode Map, the three Workbench tabs, the Deleted Rows safety
// copy) is machine plumbing, never one of the user's collection sections.
// The app tells them apart with TWO hand-kept lists — the canonical set in
// syncUserDefinedTabsFromSheet (app-setup.js, gives a tab its Show chip) and
// _RESERVED_TABS in loadPersonalData (app-data.js, stops its rows loading as
// items) — and FOUR times now a new tab was left off one of them: Parts
// Needed, Contacts (v794, "Contactss"), Barcode Map (v1426), Deleted Rows
// (v1861). Remembering is the part that keeps failing, so there is nothing
// left to remember: a feature registers its tab name where the name is
// born —
//     var LOG_TAB = rrFeatureTab('Maintenance Log');
// — and both guards read this list. tests/barcode-map-tests.js walks every
// addSheet in the app and fails on a tab that is created but not registered.
var RR_FEATURE_TABS = [];
function rrFeatureTab(name) {
  name = String(name || '');
  if (name && RR_FEATURE_TABS.indexOf(name) < 0) RR_FEATURE_TABS.push(name);
  return name;
}
if (typeof window !== 'undefined') { window.RR_FEATURE_TABS = RR_FEATURE_TABS; window.rrFeatureTab = rrFeatureTab; }
// ═══════════════════════════════════════════════════════════════
// THE SERVICE MANUAL CHECKLIST — the ONE definition (v0.9.2005)
// [stated] Brad, 2026-10-20: "i meant making the service manuals collectible"
// → "tick the page checklist" → "yes their own tab" ("they may want to add
// their picture to it") → "leave them off as they will soon be on the cott
// site" (no scans). The master's service-manual tab (SERVICE_MANUAL_TAB —
// one row per page per printing) becomes a checklist under Lionel Postwar in
// the Master Catalog; a ticked page is a row on the collector's OWN tab
// (service-manual.js registers that tab's name where it is born). Words,
// colours and keys live HERE; service-manual.js and browse.js read them.
const RR_SERVICE_MANUAL = {
  SECTION: 'serviceManual',        // the Master Catalog section key (Section ▾)
  BROWSE_TAB: 'sm',                // the browse panel key
  PANEL: 'browse-sm-panel',        // its element in index.html (service_manual_2005_tests holds the two together)
  PERIOD: 'postwar',               // the era period the section belongs to
  LABEL: 'Service Manual',         // the section's name
  TITLE: 'Lionel Postwar Service Manual',
  MY_TITLE: 'My Service Manual Pages',
  CHIP: { label: '📘 Service Manual', color: 'var(--t-sea)' },   // My Collection Show chip (a theme colour, no literal)
  // The collector's tab: row 1 title, row 2 headings, rows from 3. A new
  // column goes at the END (stability rule 7).
  MY_TAB_TITLE: '📘 Service Manual',
  MY_HEADERS: ['Sheet ID', 'Category', 'Section', 'Page', 'Date Printed', 'Condition', 'Notes', 'Photo Link', 'Covers Items', 'Date Added'],
  PHOTO_VIEW: 'PG',                // the photo's view tag (page)
  // Master columns, read BY HEADER NAME (lower-case, letters and digits only).
  MASTER_HDR: { id: 'sheetid', cat: 'category', sec: 'section', pg: 'page', dt: 'dateprinted',
                ty: 'pagetype', fb: 'frontback', rep: 'replaces', cov: 'coversitems', note: 'notes' },
  CACHE_KEY: 'rr_smc_cache_v1',    // this device's copy of the master list (refreshed like the catalogs)
  INTRO: 'Lionel’s postwar service manual, page by page — every printing has its own line. Tick the pages you own.',
};
if (typeof window !== 'undefined') window.RR_SERVICE_MANUAL = RR_SERVICE_MANUAL;
// ── Saved storage locations, two levels (v0.9.1531b) ────────────
// Brad: "manage the totes INSIDE each location, and the wizard should then
// suggest only the details belonging to the location you chose."
//
// The store is still lv_saved_locations, still an array — a location simply
// grew a `details` array. Older entries have no `details` key at all and must
// keep working exactly as they are, so every read defaults it.
// v0.9.1937 (Brad: set up on one device, the other one was empty): the list
// follows the ACCOUNT now — read through _prefGet, written ONLY by
// rrSaveLocations below (through _prefSet), exactly like Sub Types. Two
// devices that each built a list before this are COMBINED the first time they
// meet (RR_PREF_UNION, drive.js rrPrefsMerge) — neither list is lost; after
// that the newest change wins, so a removal sticks.
var RR_LOCATIONS_KEY = 'lv_saved_locations';
// The Storage Locations screen's words (prefs.js), in one place (v0.9.1937).
var RR_LOC_SPOTS = {
  button: 'Spots inside ({n}) \u25be',
  buttonNone: '+ Add spots inside',
  buttonOpen: 'Hide spots \u25b4',
  buttonTitle: 'The spots inside this place \u2014 totes, shelves, closets',
  inside: 'The spots inside this place \u2014 totes, shelves, closets. They are offered as Location Detail on any item stored here.',
  addLabel: 'New spot inside {loc}',
  intro: 'Add the places you keep your trains \u2014 rooms, buildings, storage units. Use \u201cSpots inside\u201d on a place to add the totes, shelves or closets in it. Both are offered when you add an item, so you stop typing them.',
  introSpots: 'The spots inside each place \u2014 Downstairs closet, Tote 2. Type one under its place and press Add. A place that isn\u2019t listed yet: add it at the top first.',
};
if (typeof window !== 'undefined') window.RR_LOC_SPOTS = RR_LOC_SPOTS;
// ── v0.9.2020 — SCAN TO SHELVE ([stated] Brad, 2026-10-23: a customer "has qr
// codes that he has on his shelves … he wants to scan the item and then scan
// the shelve and it updates its location" → phone camera only → "have this
// feature listed in preferences under the location manager" → "lets set this
// up for support@ and also my account bhale@" → "yes"). ONE definition:
// the feature switch (owners only until Brad opens it — rrFeatureOn), where
// shelf stickers are kept (an ACCOUNT setting: {code: {loc, spot}}), and every
// word the screens say. The code is scan-shelve.js.
var RR_SHELVE = {
  feature: 'scan_shelve',
  placesKey: 'lv_sticker_places',
  // v0.9.2058 (TRR Pro release 4 — [stated] Brad "yes" 2026-10-29 20:06 CT,
  // PLAN_2026-10-29_SHELF_IDS.md): every place / spot gets a PERMANENT ID, kept
  // in its OWN account setting — never inside the saved-locations list, so an
  // older app on another device that rewrites that list cannot wipe the IDs.
  // { id: {loc, spot, at, retired?} }. One reader (rrPlaceIds), one writer
  // (_shPlaceIdsSave), scan-shelve.js. A removed place keeps its ID, retired —
  // never reused, like inventory numbers.
  placeIdsKey: 'lv_place_ids',
  // Shelf labels printed from now on: RR2:P:<id>:<place>:<spot> — the ID first,
  // the name too, so a label scanned on a device that has not heard of the ID
  // yet still works by name. RR1 labels keep working exactly as before.
  codePrefix2: 'RR2',
  placeIdLen: 6,
  scanEveryMs: 300,        // how often the camera frame is read
  sameCodeQuietMs: 2500,   // the same sticker held in view is one scan, not ten
  // v0.9.2023 (Release 2 — printed labels): the app's own codes say what they
  // are. Item: RR1:I:<collection tag>:<inventory number> (the tag keeps a label
  // printed for one collection from naming an item in another — inventory
  // numbers repeat across sheets). Place: RR1:P:<place>:<spot>, each part
  // percent-encoded. The QR maker is self-hosted (works offline at a show).
  codePrefix: 'RR1',
  qrLib: './vendor/qrcode-generator-2.0.4.js',
  qrLevel: 'M',
  // Avery 5160 / 8160 address labels — 30 per US Letter sheet, 1" x 2-5/8".
  label: { pageW: 8.5, pageH: 11, cols: 3, rows: 10, w: 2.625, h: 1, left: 0.1875, top: 0.5, gapX: 0.125, gapY: 0, qr: 0.82, pad: 0.09 },
  // v0.9.2041 (TRR Pro release 3 — [stated] Brad 2026-10-28: "be generic and
  // let the user pick their own" printer and labels). The label SIZE is ONE
  // account setting (sizeKey), read only by rrShelveLabelTpl() (scan-shelve.js).
  // A roll / single-label size prints ONE label per page, the page exactly the
  // label's size — what a label printer's driver expects. Custom = W x H typed
  // in inches, kept inside customLimits. The sheet above stays the default.
  sizeKey: 'lv_label_size',
  sizes: [
    { id: 'avery5160', name: 'Sheet of 30 \u2014 1\u2033 \u00d7 2\u215d\u2033 (Avery 5160 / 8160 size)' },
    { id: 'roll2x1',   name: 'Roll \u2014 2\u2033 \u00d7 1\u2033', w: 2, h: 1 },
    { id: 'roll2x125', name: 'Roll \u2014 2\u00bc\u2033 \u00d7 1\u00bc\u2033', w: 2.25, h: 1.25 },
    { id: 'label4x6',  name: 'Shipping label \u2014 4\u2033 \u00d7 6\u2033', w: 4, h: 6 },
    { id: 'custom',    name: 'Custom size' },
  ],
  customLimits: { minW: 1, maxW: 8.5, minH: 0.75, maxH: 11 },
  pdfName: 'Rail Roster labels.pdf',
  words: {
    button: 'Scan to Shelve',
    buttonHelp: 'Stick a QR label on each shelf and each item. Scan an item, then its shelf \u2014 the location updates.',
    title: 'Scan to Shelve',
    aim: 'Point the camera at a sticker.',
    noCamera: 'Open this on your phone to scan with the camera \u2014 or type a sticker code below.',
    typeLabel: 'Sticker code',
    typeGo: 'Use code',
    keepShelf: 'Keep this shelf for the next items',
    itemSlot: 'Item',
    placeSlot: 'Shelf',
    needPlace: 'Now scan its shelf.',
    needItem: 'Now scan an item.',
    saved: '\u2713 {item} \u2192 {place}',
    undo: 'Undo',
    undone: 'Put back where it was',
    newTitle: 'New sticker',
    newAsk: 'What is this sticker on?',
    newItem: 'An item in my collection',
    newPlace: 'A shelf or place',
    newAdd: 'Add a new item',
    pickItem: 'Which item is this sticker on?',
    pickItemSearch: 'Search by number or name',
    pickPlace: 'Which shelf or place is this sticker on?',
    newPlaceLabel: 'Or a new place',
    newPlaceName: 'Place (e.g. Garage)',
    newPlaceSpot: 'Spot inside (optional, e.g. Shelf 4)',
    usePlace: 'Use this place',
    usedOnItem: 'This sticker is already on {item}. Move it to this item?',
    usedOnPlace: 'This sticker is already on {place}. Use it for this instead?',
    usedOnItemToPlace: 'This sticker is already on {item}. Use it for this place instead?',
    moveOk: 'Move it',
    cancel: 'Cancel',
    pairedItem: '\u2713 Sticker paired with {item}',
    pairedPlace: '\u2713 Sticker paired with {place}',
    itemLine: 'Sticker',
    itemPaired: 'Paired',
    itemNone: 'No sticker',
    pair: 'Pair a sticker',
    remove: 'Remove sticker',
    replace: 'Replace',
    pairScan: 'Scan the sticker for {what}.',
    placePaired: 'Sticker paired',
    get needLocation() { return 'Turn on ' + RR_PREFS_TRACK.placeLabel + ' first (' + RR_PREFS_TRACK.where + ') \u2014 Scan to Shelve fills in Location.'; },
    // v0.9.2041: Scan to Shelve switches Track Storage Location on itself
    get locationTurnedOn() { return RR_PREFS_TRACK.placeLabel + ' is now on \u2014 Scan to Shelve fills in Location.'; },
    labelSize: 'Label size',
    labelCustomW: 'Width (inches)',
    labelCustomH: 'Height (inches)',
    printHelpOne: 'One label per page, {w}\u2033 \u00d7 {h}\u2033 \u2014 set your label printer to the same size and print at 100% (not \u201cfit to page\u201d).',
    labelCustomBad: 'Type a width from {minW} to {maxW} inches and a height from {minH} to {maxH}.',
    // v0.9.2041: what is on a shelf, and the shelf check
    whatsHere: 'What\u2019s here ({n})',
    whatsHereTitle: 'On {place}',
    whatsHereNone: 'Nothing in your collection is recorded here yet.',
    check: 'Shelf check',
    checkHelp: 'Scan a shelf, then every item on it. The app shows what is missing and what belongs somewhere else. Nothing changes unless you press Move here.',
    checkScanShelf: 'Scan the shelf you are checking.',
    checkScanItems: 'Now scan every item on {place}. Press Done when you have scanned them all.',
    checkScanned: '\u2713 {item}',
    checkDone: 'Done \u2014 show the result',
    checkFound: 'Here and scanned ({n})',
    checkMissing: 'Recorded here but not scanned ({n})',
    checkElsewhere: 'Scanned here but recorded somewhere else ({n})',
    checkWas: 'recorded at {place}',
    checkNowhere: 'no location recorded',
    checkNoSticker: 'no sticker paired',
    checkMoveHere: 'Move here',
    checkMoved: '\u2713 now recorded here',
    checkAllGood: 'Everything recorded here was scanned.',
    checkPlaceFirst: 'Scan the shelf first.',
    checkAnotherShelf: 'That is another shelf \u2014 press Done first to finish this one.',
    afterAdd: 'Which of the items you just added is the sticker on?',
    printShelves: 'Print shelf labels',
    printItems: 'Print item labels',
    printLabel: 'Print label',
    printTitleShelves: 'Print shelf labels',
    printTitleItems: 'Print item labels',
    printHelp: 'Prints on Avery 5160 address labels (30 per sheet, 1\u2033 \u00d7 2\u215d\u2033). Print at 100% \u2014 not \u201cfit to page\u201d.',
    printSearch: 'Search by number or name',
    printTickAll: 'Tick all shown',
    printClear: 'Clear',
    printCount: '{n} ticked',
    printSkip: 'Labels already used on the sheet',
    printGo: 'Make the label sheet (PDF)',
    printNone: 'Tick at least one first.',
    printMade: '\u2713 {n} labels ready \u2014 print at 100%',
    printFailed: 'Could not make the label sheet \u2014 check your connection and try again.',
    foreign: 'This label belongs to another collection \u2014 nothing changed.',
    missing: 'No item #{inv} in your collection \u2014 nothing changed.',
    printedLabel: 'That is a printed label \u2014 it already says what it is. Use a blank sticker to pair.',
  },
};
if (typeof window !== 'undefined') window.RR_SHELVE = RR_SHELVE;
// ── v0.9.2041 — THE MOVEMENT LOG (TRR Pro release 3, design agreed with Brad
// 2026-10-28: "date/time, item, from, to, who — lines only added, never
// edited or deleted; item page shows history"). A tab of the collection's own
// sheet, made the first time a scan moves something (the sheet is BACKED UP
// first — no backup, no new tab). Its name is registered where it is born
// (scan-shelve.js, rrFeatureTab). A new column goes at the END.
const RR_MOVE_LOG = {
  headers: ['When', 'Inventory ID', 'Item Number', 'Item', 'From', 'To', 'Who', 'How'],
  note: 'Every move of an item, newest at the bottom. Lines are only ever added \u2014 never edit or delete them.',
  backupReason: 'before-movement-log',
  okKey: 'rr_movelog_sheets_v1',      // sheets on this device whose Movement Log is known to exist (so an offline move still queues its line)
  how: { scan: 'Scan to Shelve', undo: 'Scan to Shelve \u2014 undo', check: 'Shelf check', transfer: 'Moved between collections', capture: 'Captured' },   // transfer: v0.9.2077
  words: {
    history: 'Movement history',
    historyTitle: 'Where {item} has been',
    historyNone: 'No moves recorded yet.',
    historyFailed: 'Could not read the Movement Log \u2014 check your connection and try again.',
    nowhere: '(no location)',
  },
};
if (typeof window !== 'undefined') window.RR_MOVE_LOG = RR_MOVE_LOG;
// ── v0.9.2058 — COLLECTIONS, THE FOUNDATION (TRR Pro release 4; design agreed
// with Brad 2026-10-28, "Section 1" + "Section 4 — safety rules"). INVISIBLE:
// a regular customer has only the HOME collection and nothing changes for
// them. What lands now is the plumbing every later collections release stands
// on, owned by ONE file (collections.js):
//   1 one "current collection" — the sheet every screen reads and writes is
//     set ONLY by collections.js (guard test: nothing else assigns it);
//   2 waiting saves carry their sheet (the outbox already did; the offline
//     photo pairing now does too);
//   3 the device's stored copy is kept per collection;
//   4 switching waits for saves (quietMs with nothing being written, no
//     screen open over the app);
//   5 photos go to the collection's own photo folder;
//   + the full ID (7-45; the home collection shows the plain 45) built by ONE
//     function; numbering checked against the SHEET before and after each new
//     row (two phones can no longer hand out the same number).
// Home keeps every key it has always had, so nothing on a device is moved.
var RR_COLLECTIONS = {
  homeKey: 'home',
  currentKey: 'lv_current_collection',   // DEVICE setting: each device remembers its own last collection
  cacheKey: 'lv_personal_cache',         // the stored copy; another collection's is cacheKey + '@' + key
  hwmKey: 'lv_inv_hwm',                  // highest number handed out; another collection's is hwmKey + '@' + key
  keySep: '@',
  fullIdSep: '-',                        // 7-45
  quietMs: 1500,                         // a switch needs this long with nothing being written
  switchWaitMs: 20000,                   // …and gives up (asks to try again) after this
  // Where a NEW inventory number is born, and the column it sits in (0 = A).
  // The number check reads exactly these columns, so a new row can never take
  // a number that is already on one of these tabs.
  birthTabs: [
    { tab: 'My Collection',      field: 'inventoryId' },   // column from PERSONAL_SCHEMA, never typed here
    { tab: 'Instruction Sheets', col: 6 },
    { tab: 'Science Sets',       col: 13 },
    { tab: 'Construction Sets',  col: 13 },
    { tab: 'My Sets',            col: 13 },
  ],
  // Tabs that only REPEAT a number born above (a listing, a sale). Read for
  // the highest number — a sold item's number is never handed out again —
  // never treated as a clash.
  echoTabs: [
    { tab: 'Sold',              col: 8 },
    { tab: 'For Sale',          col: 8 },
    { tab: 'Want-Upgrade List', col: 6 },
    // invreuse (audit finding 20, 2026-11-27): a removed row keeps its number
    // here (sheets.js RR_TRASH_TAB — the name is rrFeatureTab's; column E, filled
    // for the tabs _rrTabIdentity knows: My Collection, For Sale, Sold,
    // Want-Upgrade List). Read with the others, so a removed item's number is
    // never born again on ANY device — the per-device watermark (hwmKey,
    // localStorage) only knew the numbers THIS device had handed out, and
    // Returned trusts Deleted Rows by number.
    { tab: 'Deleted Rows',      col: 4 },
  ],
  maxReadBacks: 3,                       // a clash found after saving is fixed at most this many times
  words: {
    opening: 'Opening {name}…',
    busy: 'Still saving — the switch waits until it is done. Try again in a moment.',
    unknown: 'That collection is not on this device yet.',
    renumbered: 'Item #{old} was also used by another device — this one is now #{now}.',
  },
};
if (typeof window !== 'undefined') window.RR_COLLECTIONS = RR_COLLECTIONS;
// ── PRO LITE — ONE SWITCH PER PRO PIECE (2026-11-27, Pro chat) ─────────────
// [stated] 2026-11-26 07:24 CT: "a lite version of it that just handles the
// multiple collections, same app as the base one, but can handle 10 plus
// collections"; 2026-11-27 09:08 CT "yes" to splitting the switch
// (PLAN_2026-11-27_PRO_LITE.md). Until now ONE name, 'collections', switched
// on every Pro piece but the shelf labels. Now each piece has its own name on
// the Vault `features` tab, so Pro Lite = 'collections' alone and full Pro =
// all of them. THE list: every Pro block below takes its name from here, and
// each screen asks rrFeatureOn(<its block>.feature). Never "is this Pro?".
//   collections  the drop-down, the details card, All Collections + export,
//                archive / restore / Recently deleted, move between
//                collections, the Photo Inbox for another collection
//                (Pro Lite AND Pro)
//   invoices     the Invoices tab and "We do our own invoices" (needs collections)
//   capture      sticker, photos, shelf intake + blank labels (needs collections)
//   staff        staff PINs + the file picker (the Business tools proof row)
//   handover     the hand-over button (one already under way always shows,
//                so it can be finished or cancelled)
//   The shelf labels keep their own name, RR_SHELVE.feature ('scan_shelve').
var RR_PRO_FEATURES = {
  collections: 'collections',
  invoices: 'invoices',
  capture: 'capture',
  staff: 'staff',
  handover: 'handover',
};
if (typeof window !== 'undefined') window.RR_PRO_FEATURES = RR_PRO_FEATURES;
// ── v0.9.2071 — COLLECTIONS YOU CAN SEE (TRR Pro release 5; design agreed with
// Brad 2026-10-28, Step 3 Sections 1–2 + 4; [stated] Brad 2026-10-30 17:42 CT
// "yes" to building it). A Pro feature: rrFeatureOn(RR_COLL_UI.feature) — the
// owners see it first, a business when the Vault says so; a regular customer
// never sees any of it. Every word and setting here; the code is
// collections.js (the list file, making a collection, the list switches) and
// collections-ui.js (the drop-down, the details card, the client header).
var RR_COLL_UI = {
  feature: RR_PRO_FEATURES.collections,
  fileName: 'rail-roster-collections.json',     // beside the settings file, in The Rail Roster folder
  folderName: 'Collections',                    // My Drive › The Rail Roster › Collections › "7 – Hale"
  photosName: 'Photos',
  soldPhotosName: 'Sold Photos',
  sheetTitle: 'The Rail Roster – {n} {name}',
  folderTitle: '{n} – {name}',
  nameMax: 60,
  fieldsKey: 'lv_coll_fields',                  // ACCOUNT setting: the business's own collection fields
  fieldsMax: 12,
  fieldTypes: [ { id: 'text', name: 'Words' }, { id: 'date', name: 'Date' }, { id: 'number', name: 'Number' }, { id: 'percent', name: 'Percent' } ],
  // The lists a collection can switch off (hidden everywhere, never deleted).
  // page = its page in showPage; hide = what else opens it (hidden by CSS).
  lists: [
    { key: 'want',    word: 'Want / Upgrade', page: 'upgrade', hide: ["[onclick*=\"showPage('upgrade'\"]", "[onclick*=\"showPage('want'\"]", "[onclick*=\"_collectionUpgrade(\"]", "[onclick*=\"startWizardFor('want'\"]", "[onclick*=\"pickItemForUpgrade(\"]", "#rs-want", "[data-act=\"want\"]"] },
    { key: 'parts',   word: 'Parts Needed',   page: 'parts',   hide: ["[onclick*=\"showPage('parts'\"]"] },
    { key: 'forSale', word: 'For Sale',       page: 'forsale', hide: ["[onclick*=\"showPage('forsale'\"]", "[onclick*=\"_collectionForSale(\"]", "[onclick*=\"startWizardFor('forsale'\"]"] },
    { key: 'sold',    word: 'Sold',           page: 'sold',    hide: ["[onclick*=\"showPage('sold'\"]", "[onclick*=\"_collectionSold(\"]", "[onclick*=\"startWizardFor('sold'\"]"] },
  ],
  // The three ways to start a collection ([stated] agreed 2026-10-28).
  starts: [
    { id: 'auction',    name: 'Auction / consignment', help: 'For Sale and Sold on; Want and Parts off.', lists: { want: false, parts: false, forSale: true, sold: true } },
    { id: 'client',     name: 'Client collection',     help: 'Only the collection itself — every list off.', lists: { want: false, parts: false, forSale: false, sold: false } },
    { id: 'everything', name: 'Everything on',         help: 'Every list, like your own collection.', lists: { want: true, parts: true, forSale: true, sold: true } },
  ],
  words: {
    home: 'My Collection',
    title: 'Collections',
    search: 'Find a collection',
    all: 'All Collections',
    newBtn: '+ New collection',
    archived: '{heading} ({n})',   // release 7A: the heading is one business setting (RR_COLL_ARCHIVE.headings)
    items: '{n} items',
    item1: '1 item',
    none: 'No collection matches.',
    opening: 'Opening {name}…',
    busy: 'Still saving — try again in a moment.',
    newTitle: 'New collection',
    newName: 'Name (e.g. Hale)',
    newStart: 'Start it as',
    newClient: 'Client (from your Contacts)',
    newNoClient: '— none —',
    newNotes: 'Notes',
    newGo: 'Make the collection',
    newMaking: 'Making the sheet and photo folder…',
    newMade: '✓ {label} is ready',
    newFailed: 'Could not finish making the collection — check your connection. Nothing is lost: open Collections and press Finish setting up.',
    finish: 'Finish setting up',
    nameNeeded: 'Type a name first.',
    details: 'Details',
    detailsTitle: 'Collection {label}',
    number: 'Number',
    status: 'Status',
    active: 'Active',
    started: 'Started',
    lists: 'Lists in this collection',
    listsHelp: 'A list switched off is hidden everywhere in this collection — nothing in it is deleted.',
    fields: 'Your fields',
    fieldsHelp: 'Fields every collection has (Commission %, Auction date, Insurance #…). You name them once; each collection fills them in.',
    fieldAdd: '+ Add a field',
    fieldName: 'Field name',
    fieldRemove: 'Remove this field',
    notes: 'Notes',
    save: 'Save',
    saved: '✓ Saved',
    saveFailed: 'Could not save — check your connection and try again.',
    clientCall: 'Call',
    clientEmail: 'Email',
    clientNone: 'No client picked',
    clientMore: 'More',
    clientLess: 'Less',
    addingTo: 'Adding to {label}',
    listOff: '{list} is switched off in this collection — showing My Collection.',
    addOff: '{list} is switched off in this collection.',
  },
};
if (typeof window !== 'undefined') window.RR_COLL_UI = RR_COLL_UI;

// ── v0.9.2077 — TRR Pro RELEASE 6: MOVING ITEMS, LABELS THAT FOLLOW, THE
// PHOTO INBOX TAG (PLAN_2026-10-30_TRR_PRO_R6.md; [stated] Brad 2026-10-30
// 22:05 CT "yes"). On the same switch as Release 5 (RR_COLL_UI.feature).
// Every word and setting here; the move itself is collections-move.js.
var RR_COLL_MOVE = {
  // the steps of one move, in order — a move remembers the step it does next
  steps: ['start', 'added', 'checked', 'photos', 'marked', 'logged'],
  backupReason: 'before-move',
  markRe: /\[m:([A-Za-z0-9_-]+):([^\]]*)\]/,   // [m:<move>:<old inventory id>] — the move's own tag in the two columns + the log line
  appCodeRe: /^RR1:I:/,                       // an app-printed item code (cleared on a move — the old label forwards)
  words: {
    moveBtn: 'Move to another collection\u2026',
    title: 'Move to another collection',
    pick: 'Move to which collection?',
    one: '1 item',
    pieces: '{n} pieces go together (the whole group)',
    go: 'Move',
    cancel: 'Cancel',
    moving: 'Moving {n} to {label}\u2026',
    done: 'Moved {n} to {label} (now {ids}).',
    doneOne: 'Moved to {label} \u2014 now {ids}.',
    failed: 'The move stopped part way. Nothing was lost \u2014 it is waiting under Unfinished moves in the Collections menu.',
    finished: 'The move is finished.',
    saleOff: '{label} has For Sale switched off. Move it and take it off your For Sale list?',
    saleOffOk: 'Move and take it off For Sale',
    none: 'There is no other collection to move to \u2014 make one first with + New collection.',
    offline: 'Moving needs a connection \u2014 try again when you are back online.',
    busy: 'A move is already running \u2014 wait for it to finish.',
    nothing: 'Tick the items to move first.',
    manyBtn: 'Move items\u2026',
    manyTitle: 'Move items from {label}',
    manySearch: 'Find an item',
    next: 'Next',
    unfinished: 'Unfinished moves ({n})',
    finish: 'Finish',
    unfinishedLine: '{n} from {from} to {to} \u2014 stopped at: {step}',
    itemsN: '{n} items',
    // what the move does NEXT from each remembered step (collections-move.js _STEP)
    step: { start: 'adding to the new collection', added: 'checking what was added', checked: 'moving the photos',
            photos: 'marking the old rows', marked: 'writing the Movement Log', logged: 'finishing' },
    toMark: 'To {label} as {id} on {date} [m:{move}:{inv}]',
    fromMark: 'From {label} as {id} on {date} [m:{move}:{inv}]',
    logHow: 'Moved between collections',
    // labels that follow the item (Scan to Shelve)
    otherColl: 'This is {id} in {label}. Switch to {name}?',
    switchTo: 'Switch to {name}',
    moved: '{old} moved to {label} as {id}.',
    movedGone: '{old} was moved out of this collection.',
    openIt: 'Open it',
    reprint: 'Print a new label',
  },
  inbox: {
    home: 'My Collection',
    none: 'No collection',
    filterGroup: 'Collection',
    retagBtn: 'Collection\u2026',
    retagTitle: 'Which collection are these photos for?',
    retagDone: '{n} photos are now in {label}.',
    askTitle: 'Which collection is this photo for?',
    switchAsk: 'This photo is for {label}. Switch to {name} to add it?',
    switchBtn: 'Switch to {name}',
    cancel: 'Cancel',
  },
};
if (typeof window !== 'undefined') window.RR_COLL_MOVE = RR_COLL_MOVE;

// ── TRR Pro RELEASE 7A: ARCHIVE, UN-ARCHIVE, DELETE, RECENTLY DELETED
// (PLAN_2026-10-31_TRR_PRO_R7.md; [stated] Brad 2026-10-31 07:26 CT "yes").
// On the same switch as Release 5 (RR_COLL_UI.feature). Every word and setting
// here; the actions and screens are collections-archive.js; the read-only door
// is collections.js (rrWriteDoor / rrFolderDoor).
var RR_COLL_ARCHIVE = {
  doorFreshMs: 60 * 1000,         // the door re-reads the collections list when its copy is older than this
  refreshMs: 5 * 60 * 1000,       // …and the screens ask again this often (and on coming back to the app)
  restoreDays: 30,                // Google empties the Drive trash after 30 days
  backupReason: 'before-return',  // the sheet is backed up before items are marked returned
  headingKey: 'lv_coll_archived_name',   // ACCOUNT setting: what the archived heading is called
  headings: ['Archived', 'Past Auctions', 'Past Clients'],
  headingMax: 30,
  // What must be settled before a collection is archived, in order. Each id has
  // its checker in collections-archive.js (_CHECKS). Release 10 adds 'invoices'.
  checks: ['moves', 'handover', 'invoices', 'unsold'],   // 'handover': release 7B · 'invoices': release 10
  // The ways in to add, edit, sell, scan and move — hidden while an archived
  // collection is open (a body class + one stylesheet). Anything not listed is
  // still refused at the door, with the readOnly words.
  readOnlyHide: [
    "[onclick*=\"startWizardFor(\"]", "[onclick*=\"pickItemForUpgrade(\"]", "[onclick*=\"showAddPartModal(\"]",
    "[onclick*=\"rrShelveOpen(\"]", "[onclick*=\"rrShelvePairItem(\"]", "[onclick*=\"rrShelveRemoveItemSticker(\"]",
    "[onclick*=\"collectionActionSold(\"]", "[onclick*=\"collectionActionForSale(\"]",
    "[onclick*=\"_collectionSold(\"]", "[onclick*=\"_collectionForSale(\"]", "[onclick*=\"_collectionUpgrade(\"]",
    "[onclick*=\"showItemDetailPage_edit(\"]", "[onclick*=\"rrMoveOpen(\"]", "[onclick*=\"rrMoveManyOpen(\"]",
    "[onclick*=\"rrAddPieceOpen(\"]", "[onclick*=\"rrAddPieceStart(\"]", "[onclick*=\"openEphemeraEdit(\"]",
    "[onclick*=\"ephemeraDelete(\"]", "[onclick*=\"ephemeraSold(\"]", "[onclick*=\"ephemeraForSale(\"]",
    "[onclick*=\"ephemeraAddPhotos(\"]", "[onclick*=\"rrTableEdit(\"]", "[onclick*=\"rrTableAddMenu(\"]",
    "[onclick*=\"rrSaleReturned(\"]", "[onclick*=\"moveWantToCollection(\"]", "[onclick*=\"removePart(\"]",
  ],
  words: {
    // the door
    readOnly: '{label} is archived — it is read only. Un-archive it from its Details to change anything.',
    banner: '{heading} – {name} is read only',
    unarchive: 'Un-archive',
    // the details card
    statusArchived: 'Archived',
    archivedOn: 'archived {date}',
    archiveBtn: 'Archive this collection…',
    deleteBtn: 'Delete this collection…',
    readOnlyDetails: 'Read only while archived. Un-archive it to change anything.',
    homeNo: 'My Collection cannot be archived or deleted.',
    openFirst: 'Open {label} first, then archive it from its Details.',
    // archiving
    archiveTitle: 'Archive {label}',
    archiveIntro: 'An archived collection is kept, read only. Nothing is deleted and nothing moves in Google Drive. You can un-archive it any time.',
    checking: 'Checking what is still open…',
    checkFailed: 'Could not check — check your connection and try again. Nothing changed.',
    checkMoves: 'Unfinished moves in or out of this collection ({n}) — finish them first.',
    checkUnsold: '{n} still here — not sold and not moved.',
    unsoldMove: 'Move them…',
    unsoldReturn: 'Mark returned to the client',
    unsoldAnyway: 'Archive anyway',
    nothingOpen: 'Nothing is left open.',
    archiveGo: 'Archive',
    archiveDone: '✓ {label} is archived — read only.',
    archiveFailed: 'Could not archive — check your connection and try again. Nothing changed.',
    unarchived: '✓ {label} is active again.',
    unarchiveFailed: 'Could not un-archive — check your connection and try again.',
    item1: '1 item',
    itemsN: '{n} items',
    // marking returned
    returnAsk: 'Mark {n} as returned to the client? Each one is hidden like a moved item — never deleted — and the Movement Log gets a line. The sheet is backed up first.',
    returnOk: 'Mark returned',
    returnMark: 'Returned to client on {date}',
    returnHow: 'Returned to client',
    returnTo: 'Client',
    returnDone: '{n} marked returned to the client.',
    returnFailed: 'Stopped part way ({n} marked). Nothing was lost — press Mark returned again to finish.',
    returnOffline: 'Marking returned needs a connection — try again when you are back online.',
    // the archived heading (one business setting)
    headingBtn: 'Name this list…',
    headingTitle: 'What should the archived list be called?',
    headingOwn: 'Your own name',
    headingSave: 'Save',
    headingSaved: '✓ Saved',
    // deleting
    deleteTitle: 'Delete {label}',
    deleteOnlyArchived: 'Archive it first — only an archived collection can be deleted.',
    deleteWhat: 'This puts the collection’s folder in your Google Drive trash: its sheet ({items}) and all its photos. Google empties the trash after 30 days — until then, Restore brings it back.',
    deleteKeep: 'Kept: its number (never used again), where every item moved out of it went, and any backups.',
    deleteType: 'Type the collection’s name ({name}) to confirm',
    deleteGo: 'Delete',
    deleteWrong: 'That is not the collection’s name — nothing was deleted.',
    deleteDone: '{label} is in the Drive trash. Restore it from Collections → Recently deleted.',
    deleteFailed: 'Could not delete — check your connection and try again. Nothing was deleted.',
    deleteOffline: 'Deleting needs a connection — try again when you are back online.',
    counting: 'counting…',
    // recently deleted
    recentlyDeleted: 'Recently deleted ({n})',
    deletedOn: 'deleted {date}',
    restoreBtn: 'Restore',
    restoreHelp: 'A deleted collection can be restored for 30 days.',
    restored: '✓ {label} is back, under {heading}.',
    restoreGone: 'Google has already emptied it from the Drive trash — {label} cannot be restored.',
    restoreFailed: 'Could not restore — check your connection and try again.',
    // labels and the Photo Inbox
    labelArchived: '{id} is in {label}, which is archived (read only).',
    openReadOnly: 'Open it (read only)',
    labelDeleted: '{id} — {name} was deleted on {date}.',
    labelForward: '{id} was moved to {label} as {to} before {name} was deleted.',
    labelReturned: '{id} was returned to the client on {date}.',
    movedDeleted: '{old} moved to {label} as {id} — that collection was deleted on {date}.',
  },
};
if (typeof window !== 'undefined') window.RR_COLL_ARCHIVE = RR_COLL_ARCHIVE;

// ── TRR Pro RELEASE 7B (part 1): HAND OVER A COLLECTION TO ITS CLIENT
// (PLAN_2026-10-31_TRR_PRO_R7B.md; design agreed 2026-10-28 "Hand over to
// client — good"; [stated] Brad 2026-10-31 08:28 CT "yes" to one Google
// ownership request per file). Google moves ownership ONE FILE AT A TIME — the
// sheet, every folder, every photo — and a personal Gmail account must accept
// (Drive: select all the requests, accept once). Nothing changes until they
// do. Every word and setting here; the engine and screens are
// collections-handover.js.
var RR_COLL_HANDOVER = {
  feature: RR_PRO_FEATURES.handover,   // Pro Lite: its own switch (a hand-over under way always shows)
  batch: 20,                // requests sent between two saves of where it got to (a stop part way carries on)
  emailFirstOnly: true,     // Google's email goes with the FIRST request (the sheet) only — not one per photo
  logHow: 'Handed over to the client',
  words: {
    logItem: 'The whole collection',
    btn: 'Hand over to the client…',
    title: 'Hand over {label}',
    intro: 'The client becomes the owner of this collection’s Google sheet and every photo. Google asks them to accept: they get one email, open Google Drive → Shared with me, select all the requests and accept them at once. Nothing changes until they do, and nothing is deleted.',
    needClient: 'Pick the client in Details first — with an email address in Contacts.',
    needEmail: '{name} has no email address in Contacts — add one first.',
    archivedFirst: 'Un-archive it first — an archived collection is read only.',
    movesFirst: 'Finish the unfinished moves in or out of it first.',
    openFirst: 'Open {label} first, then hand it over from its Details.',
    to: 'To: {name} ({email})',
    step1: '1. The finished report (recommended)',
    reportBtn: 'Make the PDF report…',
    step2: '2. The ownership requests',
    counting: 'Counting the files…',
    count: '{n} files: the sheet, its folders and every photo.',
    after: 'When they have accepted:',
    keep: 'Keep my access — it stays in my list as a linked collection',
    remove: 'Remove it from my list (my access is taken away)',
    send: 'Send the requests',
    sending: 'Sending {n} of {total}…',
    sent: 'Requests sent to {name} for {n} files. They accept them in Google Drive.',
    sentSome: 'Sent {n} of {total}; {bad} were refused by Google. Press Send again to retry.',
    refused: 'Google refused the hand-over ({why}). Nothing was changed.',
    failed: 'Stopped part way — check your connection and press Send again; it carries on.',
    offline: 'Handing over needs a connection — try again when you are back online.',
    waiting: 'Waiting for {name} to accept — {n} of {total} accepted',
    checkBtn: 'Check now',
    checking: 'Checking…',
    cancelBtn: 'Cancel the hand-over',
    cancelAsk: 'Take back the ownership requests? {name} keeps nothing; the collection stays yours as it is.',
    cancelOk: 'Take them back',
    cancelled: 'The hand-over was cancelled.',
    accepted: '{name} accepted everything.',
    keepBtn: 'Keep it as a linked collection',
    removeBtn: 'Remove it from my list',
    removeAsk: 'Remove {label} from your list and take away your access? It belongs to {name} now.',
    removeOk: 'Remove it',
    removing: 'Taking away access — {n} of {total}…',
    linked: 'Linked — owned by {name}',
    linkedDone: '✓ {label} is a linked collection now (owned by {name}).',
    removed: '✓ {label} was handed over and removed from your list.',
    unlinkBtn: 'Unlink…',
    linkedNoDelete: 'A linked collection belongs to the client — Unlink it instead.',
    labelHanded: '{id} — {name} was handed over to the client on {date}.',
    pendingCheck: 'A hand-over is waiting for the client — finish or cancel it first.',
  },
};
if (typeof window !== 'undefined') window.RR_COLL_HANDOVER = RR_COLL_HANDOVER;

// ── TRR Pro RELEASE 8: THE ALL COLLECTIONS VIEW, THE EXPORT SNAPSHOT, THE
// BUSINESS SUMMARY (BUILD_PLAN_2026-10-28_TRR_PRO.md Release 8; [stated] Brad
// 2026-10-28 "yes" to a live combined view + an export snapshot, not a second
// stored sheet; 2026-10-31 09:39 CT "build all the releases"). Every word and
// setting here; the screen is collections-all.js.
var RR_COLL_ALL = {
  pageSize: 200,                 // rows drawn at once (More shows the next lot)
  freshMs: 2 * 60 * 1000,        // a read younger than this is reused; Refresh reads again
  exportTitle: 'The Rail Roster – All Collections {stamp}',
  words: {
    title: 'All Collections',
    tabItems: 'Items',
    tabSummary: 'Summary',
    search: 'Find an item, number, place…',
    allColl: 'Every collection',
    withArchived: 'Include archived collections',
    sortBy: 'Sort by',
    sorts: { coll: 'Collection', num: 'Item number', value: 'Value (high to low)', place: 'Location' },
    reading: 'Reading every collection…',
    readFailed: 'Could not read {label} — check your connection. The others are shown.',
    showing: 'Showing {n} of {total}',
    more: 'Show more',
    none: 'Nothing matches.',
    openHint: 'Tap an item to open it in its own collection.',
    refresh: 'Refresh',
    export: 'Export all collections',
    exporting: 'Making the snapshot sheet…',
    exported: 'The snapshot is in Google Drive, in The Rail Roster › Collections.',
    exportOpen: 'Open the snapshot',
    exportFailed: 'Could not make the snapshot — check your connection and try again.',
    snapNote: 'A snapshot of every collection, taken {when}. Edits made here do NOT go back to the app — change items in the app.',
    snapItems: 'All Items',
    snapSummary: 'Summary',
    // the item columns (screen + snapshot)
    cId: 'ID', cColl: 'Collection', cItem: 'Item', cNum: 'Item number', cMaker: 'Maker', cCond: 'Condition', cValue: 'Value', cPlace: 'Location', cLabel: 'Label',
    // the summary columns
    sColl: 'Collection', sItems: 'Items', sValue: 'Value', sLabelled: 'Labelled', sShelved: 'Shelved', sPhoto: 'With a photo', sLast: 'Last opened', sTodo: 'To do',
    todo: '{label} to label · {shelf} to shelve · {photo} to photograph',
    total: 'All collections',
    archivedTag: 'archived',
    yes: 'Yes',
  },
};
if (typeof window !== 'undefined') window.RR_COLL_ALL = RR_COLL_ALL;

// ── TRR Pro RELEASE 10: INVOICES (BUILD_PLAN_2026-10-28_TRR_PRO.md Release
// 10; [stated] Brad 2026-10-28 "not worried about" auction extras — the
// invoice stays simple; 2026-10-31 09:39 CT "build all the releases").
// From the Sold list; the buyer from Contacts; numbered, never reused; the
// business's own header, tax, shipping and terms; a PDF; an email ready to
// send (the person's own mail program — the app asks Google for no new
// permission); Paid / Unpaid; VOID, never deleted; one live invoice per sold
// item; never the collection's client. The Invoices tab lives in the HOME
// sheet (the sheet is backed up before the tab is added). Every word and
// setting here; the screens are collections-invoice.js.
var RR_COLL_INVOICE = {
  feature: RR_PRO_FEATURES.invoices,   // Pro Lite: its own switch, on top of RR_COLL_UI.feature
  // the tab's name is born where it is registered (collections-invoice.js: rrFeatureTab('Invoices'))
  backupReason: 'before-invoices',
  settingsKey: 'lv_inv_business',   // ACCOUNT setting: the business header, default tax rate, terms
  // ACCOUNT setting: '1' = "We do our own invoices" — every way into the app's
  // invoices is hidden (rrInvOn, collections-invoice.js); nothing is deleted.
  // [stated] Brad 2026-11-11 11:13 CT "we need to make sure that is not something that is a have to".
  ownKey: 'lv_inv_own',
  // the tab's columns, in order — a new one goes at the END
  headers: ['Invoice No', 'Date', 'Status', 'Buyer', 'Items', 'Subtotal', 'Tax rate %', 'Tax', 'Shipping', 'Total', 'Terms', 'Paid on', 'Void reason', 'Created by', 'Collections', 'Invoice ID', 'Lines (app data)'],
  note: 'Made by The Rail Roster. Never delete a row — void an invoice in the app instead; its number is never used again.',
  status: { unpaid: 'Unpaid', paid: 'Paid', void: 'Void' },
  words: {
    btn: 'Invoices',
    title: 'Invoices',
    what: 'invoices',   // "Your invoices changed somewhere else — nothing was written."
    newBtn: '+ New invoice',
    settingsBtn: 'Invoice settings…',
    none: 'No invoices yet.',
    filterAll: 'All',
    showing: '{n} invoices',
    // a new invoice
    newTitle: 'New invoice',
    pickItems: 'Sold items in {label} (not on an invoice yet)',
    noItems: 'Every sold item here is already on an invoice — or nothing is sold yet.',
    onInvoice: 'already on invoice {no}',
    buyer: 'Buyer (from your Contacts)',
    buyerNone: '— pick the buyer —',
    taxRate: 'Tax rate %',
    shipping: 'Shipping',
    terms: 'Terms',
    make: 'Make the invoice',
    needItems: 'Tick at least one sold item.',
    needBuyer: 'Pick the buyer first.',
    made: '✓ Invoice {no} made — the PDF is saved; the email is ready to send.',
    failed: 'Could not make the invoice — check your connection and try again. Nothing was saved.',
    taken: '{items} is already on invoice {no} — void that one first.',
    offline: 'Invoices need a connection — try again when you are back online.',
    // one invoice
    invTitle: 'Invoice {no}',
    pdf: 'Download the PDF',
    email: 'Email it…',
    emailSubject: 'Invoice {no} from {business}',
    emailBody: 'Hello {name},\n\nPlease find invoice {no} for {total} attached.\n\nThank you,\n{business}',
    emailHint: 'Your mail program opens with the message ready — attach the PDF that was just saved.',
    markPaid: 'Mark paid',
    paidOn: 'Paid on {date}',
    voidBtn: 'Void…',
    voidAsk: 'Void invoice {no}? It stays in the list marked Void (never deleted), its number is never used again, and its items can go on a new invoice.',
    voidReason: 'Why? (optional)',
    voidOk: 'Void it',
    voided: 'Invoice {no} is void.',
    saved: '✓ Saved',
    saveFailed: 'Could not save — check your connection and try again.',
    // settings
    setTitle: 'Invoice settings',
    setName: 'Business name',
    setAddress: 'Address',
    setPhone: 'Phone',
    setEmail: 'Email',
    setTax: 'Tax rate % (default)',
    setTerms: 'Terms (default)',
    setTermsDefault: 'Payment due on receipt.',
    setSave: 'Save',
    // the PDF
    pdfInvoice: 'INVOICE',
    pdfNo: 'Invoice No. {no}',
    pdfDate: 'Date: {date}',
    pdfBillTo: 'Bill to',
    pdfItem: 'Item',
    pdfId: 'ID',
    pdfPrice: 'Price',
    pdfSubtotal: 'Subtotal',
    pdfTax: 'Tax ({rate}%)',
    pdfShipping: 'Shipping',
    pdfTotal: 'Total',
    pdfPaid: 'PAID {date}',
    pdfVoid: 'VOID',
    pdfFile: 'Invoice-{no}-{date}.pdf',
    pdfLoading: 'The PDF maker is still loading — try again in a moment.',
    // Preferences → Business tools: invoices are optional (owners)
    ownRow: 'Invoices',
    ownLabel: 'We do our own invoices',
    ownHelpOff: 'The app can make numbered invoices from your Sold list. Tick the box if you already use your own invoice system — the app’s invoice buttons are then hidden.',
    ownHelpOn: 'The app’s invoice buttons are hidden. Untick the box to use them again — any invoices already made are still there.',
    ownOnSaved: '✓ Invoices hidden — you do your own.',
    ownOffSaved: '✓ Invoices are back.',
    // archive's check (RR_COLL_ARCHIVE.checks)
    archiveCheck: '{n} invoice(s) for this collection not marked paid — mark them paid in Invoices, or archive anyway.',
  },
};
if (typeof window !== 'undefined') window.RR_COLL_INVOICE = RR_COLL_INVOICE;

// ── TRR Pro — CAPTURE (PLAN_2026-11-09_PRO_CAPTURE.md; [stated] Brad
// 2026-11-09 12:41 CT the flow — sticker, photos, Next, shelf, Finished —
// 12:46 CT "Show up in the collection", 12:49 CT "Yes" to building it).
// An item captured on the floor is a row of the open collection with an
// inventory number, its sticker, its shelf and NO item number yet — "not
// identified yet". THE rule for that is rrToIdentify (app-data.js); every
// word is here; the screens are capture.js.
var RR_CAPTURE = {
  feature: RR_PRO_FEATURES.capture, // Pro Lite: its own switch, on top of RR_COLL_UI.feature
  queueKey: 'rr_capture_queue_v1', // items finished OFFLINE, waiting on THIS phone (their photos are staged here too)
  photoProp: 'rrCap',              // the Drive appProperty on each Inbox photo: the item's STICKER CODE
  blankPrefix: 'RRB-',             // Print blank labels: RRB-<random> — tied to no item until it is scanned
  blankLen: 10,
  blankAlphabet: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',   // no 0/O or 1/I — a code read aloud or typed is never mistaken
  blankMax: 300,
  words: {
    notIdentified: 'Not identified yet',
    notIdentifiedId: 'Not identified yet · #{id}',
    identifyBtn: 'Identify',
    removeBtn: 'Remove',
    cardTitle: 'Not identified yet — #{id}',
    cardIntro: 'Captured on the floor: it has its number, its sticker and its shelf. Identify it to fill in what it is — the number, sticker, shelf and photos stay.',
    cardSticker: 'Sticker',
    cardShelf: 'Shelf',
    cardAdded: 'Captured',
    cardNone: '—',
    cardClose: 'Close',
    // the Capture screen
    startBtn: 'Capture items',
    startHelp: 'Sticker \u2192 photos \u2192 shelf, one item after another. Each item is added to {label} right away, not identified yet.',
    title: 'Capture items',
    into: 'Adding to {label}',
    stepSticker: 'Scan the item\u2019s sticker.',
    stepPhotos: 'Take the item\u2019s photos, then tap Next.',
    stepShelf: 'Put it on its shelf, then scan the shelf\u2019s sticker.',
    slotSticker: 'Sticker',
    slotPhotos: 'Photos',
    slotShelf: 'Shelf',
    takePhoto: 'Take a photo',
    next: 'Next',
    back: 'Back',
    finished: 'Finished',
    sameShelf: 'Same shelf as last time ({place})',
    stickerUsed: 'This sticker is already on {item}. Use a new sticker.',
    stickerWaiting: 'This sticker was just captured and is waiting to be added. Use a new sticker.',
    stickerIsShelf: 'That is a shelf sticker \u2014 scan the item\u2019s sticker first.',
    stickerPrinted: 'That label already names an item \u2014 use a blank sticker.',
    stickerOther: 'That sticker belongs to another collection \u2014 use a blank sticker.',
    notShelf: 'That is an item sticker \u2014 scan the shelf\u2019s sticker.',
    newShelfAsk: 'This shelf sticker is new. Which place is it on?',
    newShelfUse: 'Use this place',
    noPhotos: 'Take at least one photo first.',
    saving: 'Adding it\u2026',
    saved: '\u2713 {name} \u2192 {place}',
    savedPlain: '\u2713 {name} added',
    failed: 'Could not add it \u2014 it is kept on this phone and goes in when the connection is back.',
    waiting: '{n} waiting to be added \u2014 they go in when you are back online.',
    archived: 'This collection is archived (read only) \u2014 open an active collection to capture items.',
    typeLabel: 'Sticker code',
    typeGo: 'Use code',
    noCamera: 'Open this on your phone to scan with the camera \u2014 or type a sticker code below.',
    uploading: '{n} uploading\u2026',
    // Print blank labels
    blankBtn: 'Print blank labels',
    blankTitle: 'Print blank labels',
    blankHelp: 'Each label has its own code, tied to no item until you scan it in Capture. Stick one on each item first. Bought QR labels work too.',
    blankHow: 'How many labels',
    blankGo: 'Make the label sheet (PDF)',
    blankMade: '\u2713 {n} blank labels ready \u2014 print at 100%',
    blankFailed: 'Could not make the label sheet \u2014 try again.',
    blankBad: 'Type a number from 1 to {max}.',
    // Identify
    idLooking: 'Finding its photos in the Photo Inbox\u2026',
    idNoPhotos: 'Its photos are not in the Photo Inbox yet (still uploading from the phone?) \u2014 identifying it without them.',
    idFilling: 'Identifying #{id} \u2014 the number, sticker and shelf stay.',
    idGone: 'That item is already identified.',
  },
};
if (typeof window !== 'undefined') window.RR_CAPTURE = RR_CAPTURE;

// ── TRR Pro — GOOGLE'S FILE PICKER (PLAN_2026-11-10_TRR_PRO_R9_STAFF.md,
// Step 1; [stated] Brad 2026-11-10 06:09 CT "go ahead and do the google
// thing", 11:25 CT "yes" to building Step 1). The app signs in with Google's
// NARROW permission (drive.file): it sees only files it made, or files the
// person picks in Google's own file picker. CHECK A (2026-11-01) proved that
// sharing alone shows a staff member NOTHING. The picker is how a staff member
// (Release 9) and a linked collection (7B part 2) reach the business's files.
// ONE door opens it: rrPickFromDrive (drive-picker.js). Every setting is here.
//   apiKey — the Cloud key "Rail Roster file picker" (project lionel-vault),
//            restricted to the Google Picker API and to therailroster.com.
//            A public browser key by design, like API_KEY in app.js.
//   appId  — the Cloud project NUMBER; Google ties the picked files to the
//            app with it (it must be the project the sign-in belongs to).
var RR_DRIVE_PICKER = {
  feature: RR_PRO_FEATURES.staff,  // Pro Lite: with staff PINs (staff reach the business's files through it)
  apiKey: 'AIzaSyDvn4VTi7pxeQLatAIhrraZrLeK6iMySKI',
  appId: '161569968813',
  loader: 'https://apis.google.com/js/api.js',   // Google's loader; it brings in the picker
  loadWaitMs: 20000,               // the picker not loaded by then = say so, never hang
  folderType: 'application/vnd.google-apps.folder',
  // the proof (Step 1): what the app can see after a folder is picked
  proofKey: 'rr_picker_proof_v1',  // the last folder picked for the proof ({id, name}) — so "Look again" never picks again
  proofMaxItems: 200,              // walk at most this many things inside the folder
  proofMaxDepth: 3,                // ...and this many folders down
  proofMaxChecks: 8,               // open at most this many sheets, and this many photos
  words: {
    loading: 'Opening Google’s file picker…',
    loadFailed: 'Google’s file picker did not open — check the connection and try again.',
    signIn: 'Sign in again first, then try the picker.',
    busy: 'The file picker is already open.',
    closePicker: 'Close the picker',   // our own way out, below Google's picker (if it shows an error page, it has no Cancel)
    pickFolderTitle: 'Pick a folder',
    myDrive: 'My Drive',
    sharedWithMe: 'Shared with me',
    // Preferences — Business tools (Pro only)
    prefsSection: 'Business tools',
    proofRow: 'Test Google’s file picker',
    proofRowHelp: 'Pick a folder in Google Drive, then see exactly what the app can open inside it. A check before adding staff.',
    proofPick: 'Pick a folder',
    proofAgain: 'Look again at {name}',
    // the report
    title: 'What the app can see',
    folder: 'Folder: {name}',
    lookedAt: 'Looked at {time}',
    looking: 'Looking inside {name}…',
    folderSeen: '✓ The folder itself can be seen.',
    folderNotSeen: '✗ The folder itself cannot be seen ({why}).',
    inside: 'Inside it, the app can see {n} thing(s): {sheets} sheet(s), {photos} photo(s), {folders} folder(s), {other} other.',
    insideNone: 'Inside it, the app can see nothing.',
    listFailed: 'The app could not list what is inside ({why}).',
    truncated: 'Stopped after {n} — there may be more.',
    sheetsHead: 'Sheets — can the rows be read?',
    photosHead: 'Photos — can they be opened?',
    allHead: 'Everything the app can see',
    readOk: '✓ yes',
    readNo: '✗ no ({why})',
    notChecked: 'not checked',
    answerA: 'Answer: picking the folder opened what is inside it.',
    answerB: 'Answer: only the folder itself — nothing inside it can be seen. (If the folder has things in it, picking a folder is not enough.)',
    answerNone: 'Answer: the folder could not be opened at all.',
    answerPart: 'Answer: some things inside can be seen, but not all of them can be opened — see the ✗ lines.',
    lookAgain: 'Look again (no new pick)',
    pickAgain: 'Pick a folder again',
    close: 'Close',
  },
};
if (typeof window !== 'undefined') window.RR_DRIVE_PICKER = RR_DRIVE_PICKER;

// ── TRR Pro — STAFF PINs: one business account, each person a PIN ──────────
// PLAN_2026-11-10_TRR_PRO_R9_STAFF_ROUTE_B.md. [stated] Brad 2026-11-11 06:35 CT
// "i like the employee pin id and just one account. the employee pin should be
// assigned by management and they should have the ability to turn it off or
// on at anytime"; 06:37 "owners and managers"; 06:39 "switching on/off needs a
// connection" (the list lives in the relay, v5.1+); 06:41 "yes". Read ONLY by
// staff.js (the ONE "who is working" door). Nothing changes for a business
// until its first person is made; a regular customer never sees any of it.
//   feature   the Pro switch (the same as the rest of Pro)
//   may       what each role may do. Every gated save asks rrStaffCan(<what>)
//             (the roles door); `gates` lists the functions that must ask,
//             and tests/staff_pins_tests.js fails if one does not.
//             Brad 2026-10-28: Staff = add, edit, photos, scan, sell;
//             Manager = + move, archive, hand over, clients and details;
//             Owner = + delete, billing, business settings. 2026-11-11:
//             owners AND managers manage PINs ('staff'); a manager only for
//             Staff people (the relay enforces that too).
//   pollMs    how often an open device asks for the list (someone turned
//             off is stopped within this time when online)
//   cacheKey  this device's copy of the list, so PINs work with no signal
//   whoKey    who is working on this device, and when they last did something
const RR_STAFF = {
  feature: RR_PRO_FEATURES.staff,
  may: {
    staff:   ['add', 'edit', 'photos', 'scan', 'sell'],
    manager: ['add', 'edit', 'photos', 'scan', 'sell', 'move', 'archive', 'handover', 'clients', 'details', 'staff'],
    owner:   ['add', 'edit', 'photos', 'scan', 'sell', 'move', 'archive', 'handover', 'clients', 'details', 'staff', 'delete', 'billing', 'business'],
  },
  // file → function → what it needs. Each must begin with the roles door.
  gates: {
    'collections-move.js': { rrMoveRun: 'move', rrMoveOpen: 'move', rrMoveManyOpen: 'move' },
    'collections-archive.js': { rrArchiveCollection: 'archive', rrUnarchiveCollection: 'archive', rrArchiveMarkReturned: 'archive',
                                rrArchiveOpen: 'archive', rrDeleteCollection: 'delete', rrRestoreCollection: 'delete', rrDeleteOpen: 'delete',
                                rrArchiveHeadingSave: 'business' },
    'collections-handover.js': { rrHandOverStart: 'handover', rrHandOverCancel: 'handover', rrHandOverKeep: 'handover',
                                 rrHandOverRemove: 'handover', rrHandOverOpen: 'handover' },
    'collections-ui.js': { rrCollNewOpen: 'details', rrCollNewGo: 'details', rrCollDetailsSave: 'details' },
    'collections-invoice.js': { rrInvCreate: 'clients', rrInvMarkPaid: 'clients', rrInvVoid: 'clients', rrInvSettingsSave: 'business' },
    'app-collection.js': { removeCollectionItem: 'delete' },
    'staff.js': { rrStaffAdminOpen: 'staff' },
  },
  pollMs: 150000,
  cacheKey: 'rr_staff_list_v1',
  whoKey: 'rr_staff_who_v1',
  wrongMax: 5,
  wrongWaitMs: 60000,
  pinMin: 4,
  pinMax: 8,
  roleWords: { owner: 'Owner', manager: 'Manager', staff: 'Staff' },
  words: {
    pinTitle: 'Who’s working?',
    pinHelp: 'Enter your PIN.',
    pinWrong: 'That PIN isn’t right.',
    pinWait: 'Too many tries — wait a minute, then try again.',
    pinOff: 'That PIN has been turned off. Ask a manager.',
    pinGone: '{name}’s PIN has been turned off.',
    idleLocked: 'Locked after a quiet spell — enter your PIN to carry on.',
    clear: 'Clear',
    back: 'Back',
    enter: 'Enter',
    chip: '{name}',
    switchPerson: 'Switch person',
    notAllowed: '{name} can’t do that — ask {who}.',
    askManager: 'a manager',
    askOwner: 'the owner',
    // Preferences → Business tools
    prefsRow: 'Staff and PINs',
    prefsHelpOff: 'Give each person who works here their own PIN. Every save then shows who made it, and each role only sees what it may do.',
    prefsHelpOn: 'Add people, give them PINs, turn them on or off.',
    prefsOpen: 'Open',
    // the Staff screen
    adminTitle: 'Staff and PINs',
    firstHelp: 'Start with yourself. The first person is the Owner. Each person types only their PIN to start work.',
    firstGo: 'Make me the Owner',
    confirmTitle: 'Confirm it’s you',
    confirmHelp: 'Enter your PIN to manage staff.',
    name: 'Name',
    role: 'Role',
    pin: 'PIN (4 to 8 numbers)',
    makeOne: 'Make one up',
    add: 'Add person',
    save: 'Save',
    newPin: 'New PIN',
    on: 'On',
    off: 'Off',
    you: 'you',
    idle: 'Ask for a PIN again after this many quiet minutes',
    idleSave: 'Save',
    close: 'Close',
    saved: 'Saved.',
    added: '{name} added. Their PIN: {pin} — give it to them now; it is not shown again.',
    pinChanged: '{name}’s new PIN: {pin} — give it to them now; it is not shown again.',
    turnedOn: '{name} turned on.',
    turnedOff: '{name} turned off.',
    offline: 'Turning PINs on or off needs a connection.',
    failed: 'That didn’t save — try again.',
    working: 'Working…',
    checking: 'Checking…',                                   // 2026-11-13: a button waiting for the backend says so
    // an Owner forgot their PIN (relay v5.5)
    forgot: 'Owner forgot their PIN?',
    forgotTitle: 'Reset an Owner’s PIN',
    forgotHelp: 'We’ll email a one-time code to this business’s Google account — the address it signs in with. Whoever can read that email can set a new Owner PIN.',
    forgotSend: 'Email me a code',
    forgotSent: 'A code is on its way to {to}. It works for 15 minutes.',
    forgotWho: 'Which Owner?',
    forgotFor: 'New PIN for {name}',
    forgotCode: 'The 6-number code from the email',
    forgotNewPin: 'New PIN (4 to 8 numbers)',
    forgotGo: 'Set the new PIN',
    forgotDone: '{name}’s new PIN is {pin} — keep it somewhere safe.',
    forgotOffline: 'Resetting a PIN needs a connection.',
    errors: {
      pin_format: 'A PIN is 4 to 8 numbers.',
      pin_easy: 'That PIN is too easy to guess — pick another.',
      pin_taken: 'Someone here already has that PIN.',
      name: 'Type a name.',
      role: 'Pick a role.',
      not_allowed: 'Only an owner can do that.',
      last_owner: 'There must always be an Owner who is on.',
      wrong_pin: 'That PIN isn’t right.',
      wait: 'Too many tries — wait a minute, then try again.',
      first_is_owner: 'The first person must be the Owner.',
      pro_only: 'Staff PINs are part of Pro.',
      idle_min: 'Pick between 1 and 240 minutes.',
      too_many: 'That’s the most people one business can have.',
      wrong_code: 'That code isn’t right — check the email and try again.',   // relay v5.5
      code_gone: 'That code has run out. Ask for a new one.',
      no_staff_yet: 'This business has no Owner yet — set one up in Preferences.',
      no_such_person: 'That person isn’t on the list any more — close this and try again.',
      too_many_today: 'That’s the most reset emails for one day — try again tomorrow.',   // relay v5.6
      mail_full: 'Reset emails are paused for today — try again tomorrow.',
      mail_failed: 'The email couldn’t be sent just now — try again in a moment.',
      'Unknown action': 'Staff PINs aren’t switched on yet — the backend update comes first.',   // relay older than v5.1
    },
  },
};
if (typeof window !== 'undefined') window.RR_STAFF = RR_STAFF;
window.rrSavedLocations = function () {
  try {
    var raw = (typeof _prefGet === 'function') ? _prefGet(RR_LOCATIONS_KEY, '[]') : localStorage.getItem(RR_LOCATIONS_KEY);
    var a = JSON.parse(raw || '[]');
    if (!Array.isArray(a)) return [];
    return a.map(function (l) {
      if (!l || typeof l !== 'object') return { name: String(l || ''), type: '', details: [] };
      return { name: l.name || '', type: l.type || '', details: Array.isArray(l.details) ? l.details : [] };
    }).filter(function (l) { return l.name; });
  } catch (e) { return []; }
};
// THE writer (v0.9.1937). Takes the list as the screens hold it, keeps
// name / type / details, drops blank names, and stores it through _prefSet so
// the change follows the account.
window.rrSaveLocations = function (arr) {
  var out = (Array.isArray(arr) ? arr : []).map(function (l) {
    if (!l || typeof l !== 'object') l = { name: String(l == null ? '' : l) };
    return { name: String(l.name || '').trim(), type: l.type || '', details: Array.isArray(l.details) ? l.details.slice() : [] };
  }).filter(function (l) { return l.name; });
  var v = JSON.stringify(out);
  if (typeof _prefSet === 'function') _prefSet(RR_LOCATIONS_KEY, v); else localStorage.setItem(RR_LOCATIONS_KEY, v);
  return out;
};
// Two saved lists COMBINED (v0.9.1937) — used once, the first time a device's
// own list meets the account's (rrPrefsMerge). Locations match by name and
// spots inside by name, ignoring case and stray spaces; the account's order
// first, then whatever only this device had. Takes and returns the stored
// JSON text. Anything unreadable on one side: the other side's text.
window.rrLocationsUnion = function (accountText, deviceText) {
  var rd = function (t) { try { var a = JSON.parse(t || '[]'); return Array.isArray(a) ? a : null; } catch (e) { return null; } };
  var A = rd(accountText), D = rd(deviceText);
  if (!A) return D ? String(deviceText) : String(accountText || '[]');
  if (!D) return String(accountText);
  var key = function (x) { return String(x == null ? '' : x).trim().toLowerCase(); };
  var out = [], byName = {};
  A.concat(D).forEach(function (l) {
    if (!l || typeof l !== 'object') l = { name: String(l == null ? '' : l) };
    var n = String(l.name || '').trim(); if (!n) return;
    var dets = Array.isArray(l.details) ? l.details : [];
    var have = byName[key(n)];
    if (!have) {
      have = { name: n, type: l.type || '', details: [] };
      byName[key(n)] = have; out.push(have);
    } else if (!have.type && l.type) have.type = l.type;
    dets.forEach(function (d) {
      if (String(d == null ? '' : d).trim() === '') return;
      if (!have.details.some(function (x) { return key(x) === key(d); })) have.details.push(d);
    });
  });
  return JSON.stringify(out);
};
// The keys whose two device lists are COMBINED on first meeting instead of the
// newer one replacing the other (drive.js rrPrefsMerge / _prefsLocalState).
// ONE list; a key joins by being named here with its combiner.
// v0.9.1985: the saved custom reports (reports.js) — every report either
// device built is kept, matched by its id; where both hold the same report
// the account's copy stands.
window.rrSavedReportsUnion = function (accountText, deviceText) {
  var rd = function (t) { try { var a = JSON.parse(t || '[]'); return Array.isArray(a) ? a : null; } catch (e) { return null; } };
  var A = rd(accountText), D = rd(deviceText);
  if (!A) return D ? String(deviceText) : String(accountText || '[]');
  if (!D) return String(accountText);
  var out = [], seen = {};
  A.concat(D).forEach(function (r) {
    if (!r || typeof r !== 'object' || !r.id || seen[r.id]) return;
    seen[r.id] = 1; out.push(r);
  });
  return JSON.stringify(out);
};
window.RR_PREF_UNION = {
  lv_saved_locations: function (a, d) { return window.rrLocationsUnion(a, d); },
  lv_saved_reports:   function (a, d) { return window.rrSavedReportsUnion(a, d); },
};
// v0.9.2058 — the permanent shelf IDs (RR_SHELVE.placeIdsKey) are COMBINED every
// time two devices meet, not only the first (drive.js rrPrefsMerge `always`):
// an id one phone printed on a label is never dropped by another phone's write.
// Per id: kept if either side has it; retired if either side retired it (an id
// is never reused); the newer name wins (`at`). Canonical (sorted) output.
window.rrPlaceIdsUnion = function (accountText, deviceText) {
  var rd = function (t) { try { var o = JSON.parse(t || '{}'); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : null; } catch (e) { return null; } };
  var A = rd(accountText) || {}, D = rd(deviceText) || {};
  var out = {};
  Object.keys(A).concat(Object.keys(D)).sort().forEach(function (id) {
    if (out[id]) return;
    var a = A[id], d = D[id];
    var ok = function (e) { return e && typeof e === 'object' && e.loc; };
    if (!ok(a) && !ok(d)) return;
    var pick = !ok(a) ? d : !ok(d) ? a : ((Number(d.at) || 0) > (Number(a.at) || 0) ? d : a);
    var e = { loc: String(pick.loc), spot: String(pick.spot || ''), at: Math.max(Number(ok(a) && a.at) || 0, Number(ok(d) && d.at) || 0) };
    if ((ok(a) && a.retired) || (ok(d) && d.retired)) e.retired = true;
    out[id] = e;
  });
  return window.rrPlaceIdsText(out);
};
// ONE canonical text for the map (sorted ids, fixed field order) — the writer
// and the merge both use it, so equal maps are equal text.
window.rrPlaceIdsText = function (o) {
  var out = {};
  Object.keys(o || {}).sort().forEach(function (id) {
    var e = o[id]; if (!e || !e.loc) return;
    var x = { loc: String(e.loc), spot: String(e.spot || ''), at: Number(e.at) || 0 };
    if (e.retired) x.retired = true;
    out[id] = x;
  });
  return JSON.stringify(out);
};
// 2026-11-08 (setfix, review finding 3a): the kept-set groups — {gid: {k, r}}.
// Each side's newest keep (k) and newest retire (r) win; canonical text.
window.rrSetKeptUnion = function (a, d) {
  var rd = function (t) { try { var v = JSON.parse(t || '{}'); return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; } catch (e) { return {}; } };
  var A = rd(a), D = rd(d), out = {};
  Object.keys(A).concat(Object.keys(D)).sort().forEach(function (g) {
    var x = A[g] || {}, y = D[g] || {};
    out[g] = { k: Math.max(Number(x.k) || 0, Number(y.k) || 0), r: Math.max(Number(x.r) || 0, Number(y.r) || 0) };
  });
  return JSON.stringify(out);
};
window.RR_PREF_ALWAYS_UNION = {
  lv_place_ids: function (a, d) { return window.rrPlaceIdsUnion(a, d); },
  rr_set_kept_groups: function (a, d) { return window.rrSetKeptUnion(a, d); },
  // 2026-11-28 (makerlist): the makers a member remembered — a list two devices may each
  // add to at any time (nothing ever removes one), so it is combined on EVERY meeting.
  rr_custom_makers: function (a, d) { return window.rrCustomMakersUnion(a, d); },
};
// The details belonging to ONE location. An unknown or blank location returns
// every detail the user has — a suggestion list that vanishes the moment you
// mistype the location above it would be worse than useless.
window.rrLocationDetails = function (locationName) {
  var locs = window.rrSavedLocations();
  var want = String(locationName || '').trim().toLowerCase();
  if (want) {
    for (var i = 0; i < locs.length; i++) {
      if (String(locs[i].name).trim().toLowerCase() === want) return locs[i].details.slice();
    }
  }
  var all = [], seen = {};
  locs.forEach(function (l) {
    l.details.forEach(function (d) {
      var k = String(d).toLowerCase();
      if (!seen[k]) { seen[k] = 1; all.push(d); }
    });
  });
  return all;
};
// ── Saved sub types — v0.9.1863 ─────────────────────────────────
// Brad: "sub type probably need to be set up like location where you can
// create different types." A flat list of the user's own words (Operating
// car, Repaint, Factory error…), kept in ONE place and read by the wizard's
// chips, the edit panel's suggestions and Preferences → Sub Types. Stored
// through _prefSet so it follows the ACCOUNT (the "what syncs" rule in
// drive.js: exactly the keys written through _prefSet) — and, since
// v0.9.1937, so does lv_saved_locations (rrSaveLocations above).
// Reads go through _prefGet (the one reader) when the app has loaded it.
var RR_SUBTYPES_KEY = 'lv_saved_subtypes';
window.rrSavedSubTypes = function () {
  try {
    var raw = (typeof _prefGet === 'function') ? _prefGet(RR_SUBTYPES_KEY, '[]') : localStorage.getItem(RR_SUBTYPES_KEY);
    var a = JSON.parse(raw || '[]');
    if (!Array.isArray(a)) return [];
    return a.map(function (s) { return String(s == null ? '' : s).trim(); }).filter(Boolean);
  } catch (e) { return []; }
};
// THE writer. Trims, drops blanks and case-insensitive duplicates, keeps the
// order given. Returns the list as stored.
window.rrSaveSubTypes = function (arr) {
  var out = [], seen = {};
  (Array.isArray(arr) ? arr : []).forEach(function (s) {
    var v = String(s == null ? '' : s).trim();
    if (!v || seen[v.toLowerCase()]) return;
    seen[v.toLowerCase()] = 1; out.push(v);
  });
  try {
    if (typeof _prefSet === 'function') _prefSet(RR_SUBTYPES_KEY, JSON.stringify(out));
    else localStorage.setItem(RR_SUBTYPES_KEY, JSON.stringify(out));
  } catch (e) {}
  return out;
};
// Add one if it is new (case-insensitive). Returns true when it was added.
window.rrRememberSubType = function (name) {
  var v = String(name == null ? '' : name).trim();
  if (!v) return false;
  var list = window.rrSavedSubTypes();
  if (list.some(function (s) { return s.toLowerCase() === v.toLowerCase(); })) return false;
  list.push(v);
  window.rrSaveSubTypes(list);
  return true;
};
// ── 2026-12-01 (subtypelist; PLAN_2026-12-01_TONY_IDEAS.md item 1; [stated]
// Brad 2026-12-01 16:28 CT "Yes"). Customer Tony: Sub Type should offer "the
// ones he has already used, as well as typing a new one — it is hard to remember
// the exact spelling he used before". His sub types came in with his import, so
// the saved list (above) never held them. THE list a Sub Type box offers is now
// rrSubTypeChoices: the item's own value, the saved list, then every sub type
// in his OWN collection, spelled as he used it (most used first). The Add steps'
// box and Update Info both ask it; the box stays free text.
// A copy's sub type counts only on an owned TRAIN copy — a paper section's sub
// type is the app's own word ("Consumer Postwar"), and an instruction sheet's
// row (-IS) is not his word either. ONE rule, used by the list, the tidy-up and
// Preferences → Sub Types → "+ Add from items I already entered".
window.rrSubTypeIsOwn = function (pd) {
  if (!pd || !pd.owned) return false;
  if (!String(pd.subType == null ? '' : pd.subType).trim()) return false;
  if (typeof ephSectionOfType === 'function' && ephSectionOfType(pd.itemType)) return false;
  if (/-IS$/i.test(String(pd.itemNum || ''))) return false;
  return true;
};
// Every own sub type in the collection: { spelling: copies }, exact spellings
// (trimmed, inner spaces folded), so two spellings of one word stay apart here —
// the tidy-up below is what puts them together, on the member's say-so.
window.rrSubTypeCounts = function () {
  var out = {};
  var pdAll = (typeof state !== 'undefined' && state && state.personalData) ? state.personalData : {};
  Object.keys(pdAll).forEach(function (k) {
    var pd = pdAll[k];
    if (!window.rrSubTypeIsOwn(pd)) return;
    var s = String(pd.subType).trim().replace(/\s+/g, ' ');
    out[s] = (out[s] || 0) + 1;
  });
  return out;
};
window.rrSubTypeChoices = function (extra) {
  var out = [], seen = {};
  function add(v) { var s = String(v == null ? '' : v).trim().replace(/\s+/g, ' '); if (!s) return; var k = s.toLowerCase(); if (seen[k]) return; seen[k] = 1; out.push(s); }
  (extra || []).forEach(add);
  window.rrSavedSubTypes().forEach(add);
  var c = window.rrSubTypeCounts();
  Object.keys(c).sort(function (a, b) { return (c[b] - c[a]) || a.localeCompare(b); }).forEach(add);
  return out;
};
// Two spellings are "near" when they are the same letters and digits once case,
// spaces and punctuation are set aside: "PFE R-40-23" / "PFE R40-23" / "pfe r40 23".
// Nothing cleverer (no guessing at plurals or typos) — every merge is shown first.
// Letters (any alphabet — Ä, Ö, é stay themselves) and digits only, lower case.
var _RR_ST_NOT_WORD = (function () { try { return new RegExp('[^\\p{L}\\p{N}]', 'gu'); } catch (e) { return null; } })();
window.rrSubTypeTidyKey = function (s) {
  s = String(s == null ? '' : s).toLowerCase();
  if (_RR_ST_NOT_WORD) return s.replace(_RR_ST_NOT_WORD, '');
  var out = '';   // an older browser: a letter is anything with an upper and a lower case
  for (var i = 0; i < s.length; i++) { var c = s.charAt(i); if (/[0-9]/.test(c) || c.toUpperCase() !== c.toLowerCase()) out += c; }
  return out;
};
// The groups to offer: two or more spellings with one tidy key, most copies first.
//   [{ key, spellings: [{ s, n }] }]  (spellings most-used first)
window.rrSubTypeNearGroups = function () {
  var c = window.rrSubTypeCounts(), by = {};
  Object.keys(c).forEach(function (s) {
    var k = window.rrSubTypeTidyKey(s);
    if (!k) return;
    (by[k] = by[k] || []).push({ s: s, n: c[s] });
  });
  return Object.keys(by).filter(function (k) { return by[k].length > 1; }).map(function (k) {
    var sp = by[k].sort(function (a, b) { return (b.n - a.n) || a.s.localeCompare(b.s); });
    return { key: k, spellings: sp, total: sp.reduce(function (t, x) { return t + x.n; }, 0) };
  }).sort(function (a, b) { return (b.total - a.total) || a.key.localeCompare(b.key); });
};
// ── 2026-12-04 (bulkedittypes; PLAN_2026-12-04_TONY_BULK_EDIT_AND_TYPES.md part 2, [stated] Brad
// 22:04 CT "yes" — no built-in Prototype Builder column; "every custom column remembers its own
// values" instead). Customer Tony makes his own "Builder" and "Class" columns; each one offers, as
// he types, the values he has already used in it, spelled as he used them (most used first) — the
// Sub Type rule above, for every one of his own columns. Owned copies only. A column whose values
// are all different (his own inventory number) offers nothing: a list of 300 numbers helps nobody.
window.rrColumnCounts = function (key) {
  var out = {};
  var pdAll = (typeof state !== 'undefined' && state && state.personalData) ? state.personalData : {};
  Object.keys(pdAll).forEach(function (k) {
    var pd = pdAll[k];
    if (!pd || !pd.owned) return;
    var s = String(pd[key] == null ? '' : pd[key]).trim().replace(/\s+/g, ' ');
    if (s) out[s] = (out[s] || 0) + 1;
  });
  return out;
};
window.rrColumnLooksLikeIds = function (counts) {
  var vals = Object.keys(counts || {});
  if (vals.length <= RR_COLUMN_CHOICES.idMin) return false;
  var once = vals.filter(function (v) { return counts[v] === 1; }).length;
  return once / vals.length >= RR_COLUMN_CHOICES.idShare;   // nearly every value used once (set pieces share theirs)
};
window.rrColumnChoices = function (key, extra) {
  var out = [], seen = {};
  function add(v) { var s = String(v == null ? '' : v).trim().replace(/\s+/g, ' '); if (!s) return; var k = s.toLowerCase(); if (seen[k]) return; seen[k] = 1; out.push(s); }
  (extra || []).forEach(add);
  // his "number it for me" column (nextinv) is filled in for him — never a list of numbers
  try { if (window.RR_NEXTINV_KEY_PREF && typeof window.rrPrefRead === 'function' && String(window.rrPrefRead(window.RR_NEXTINV_KEY_PREF) || '') === String(key)) return out; } catch (e) {}
  var c = window.rrColumnCounts(key);
  if (window.rrColumnLooksLikeIds(c)) return out;
  Object.keys(c).sort(function (a, b) { return (c[b] - c[a]) || a.localeCompare(b); }).forEach(add);
  return out;
};
// Near spellings in one of his columns — the Sub Type tidy-up's rule (rrSubTypeTidyKey), same shape.
window.rrColumnNearGroups = function (key) {
  var c = window.rrColumnCounts(key), by = {};
  Object.keys(c).forEach(function (s) {
    var k = window.rrSubTypeTidyKey(s);
    if (!k) return;
    (by[k] = by[k] || []).push({ s: s, n: c[s] });
  });
  return Object.keys(by).filter(function (k) { return by[k].length > 1; }).map(function (k) {
    var sp = by[k].sort(function (a, b) { return (b.n - a.n) || a.s.localeCompare(b.s); });
    return { key: k, spellings: sp, total: sp.reduce(function (t, x) { return t + x.n; }, 0) };
  }).sort(function (a, b) { return (b.total - a.total) || a.key.localeCompare(b.key); });
};
// idMin / idShare: more different values than idMin, and at least idShare of them used only once —
// the column is treated as an ID column (an inventory number, a serial) and offers no list.
var RR_COLUMN_CHOICES = {
  idMin: 20,
  idShare: 0.8,
  tidyIntro: function (name) { return 'These are spelled more than one way in your column “' + name + '”. Pick the spelling to keep — every item using another spelling changes to it.'; },
};
if (typeof window !== 'undefined') window.RR_COLUMN_CHOICES = RR_COLUMN_CHOICES;
// Every word the tidy-up shows, in ONE place.
var RR_SUBTYPE_TIDY = {
  title: 'Tidy up spellings',
  intro: 'These sub types are spelled more than one way in your collection. Pick the spelling to keep — every copy using another spelling changes to it.',
  copies: function (n) { return n + (n === 1 ? ' copy' : ' copies'); },
  use: 'Use this spelling',
  confirmTitle: 'Change the spelling?',
  confirm: function (n, from, to) { return n + (n === 1 ? ' item' : ' items') + ' will change from ' + from + ' to “' + to + '”. Nothing else on them changes.'; },
  ok: 'Change them', cancel: 'Cancel',
  working: function (a, b) { return 'Changing ' + a + ' of ' + b + '…'; },
  done: function (n, to) { return '✓ ' + n + (n === 1 ? ' item now says' : ' items now say') + ' “' + to + '”'; },
  partly: function (m) { return m + (m === 1 ? ' item was' : ' items were') + ' changed somewhere else first and left as it is.'; },
  busy: 'Already changing spellings — one moment.',
  offline: 'Connect to the internet to change spellings.',
};
if (typeof window !== 'undefined') window.RR_SUBTYPE_TIDY = RR_SUBTYPE_TIDY;
// One <datalist> + the attribute that points at it. Suggestions only: the
// input stays free text, which is the rule everywhere else in this app.
window.rrDatalistFor = function (id, values) {
  var vals = (values || []).filter(function (v) { return String(v || '').trim(); });
  if (!vals.length) return { attr: '', html: '' };
  var esc = function (v) { return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  return {
    attr: ' list="' + id + '"',
    html: '<datalist id="' + id + '">' +
      vals.map(function (v) { return '<option value="' + esc(v) + '"></option>'; }).join('') + '</datalist>',
  };
};

window.rrEnabledUserFields = function () {
  return (window.RR_USER_FIELDS || []).filter(window.rrFieldEnabled);
};
// v0.9.1988 (Brad: "i went to delete it, and its not on the detail page"):
// the fields ONE ITEM shows — every switched-on field, PLUS any field that
// holds a value on this item even while its switch is off. A value you
// entered is never hidden and never impossible to change. The detail page
// and the Update Info panel both read this; the Add steps (a new item has no
// values yet) keep rrEnabledUserFields.
window.rrUserFieldsForItem = function (pd) {
  return (window.RR_USER_FIELDS || []).filter(function (f) {
    if (f.ownCard) return false;   // 2026-10-31: drawn by its own card (command-ids.js), never as a plain row
    if (window.rrFieldEnabled(f)) return true;
    if (window.rrFieldDeleted(f.key)) return false;   // 2026-12-31 (columndelete): he deleted this column, having been told what is in it
    return !!(pd && pd[f.key] != null && String(pd[f.key]).trim() !== '');
  });
};

window.MANUAL_MANUFACTURERS = {
  common: ['Lionel', 'MTH', 'Atlas O', 'Williams', 'Weaver', 'K-Line', 'Marx', 'American Flyer', 'Menards', 'RMT', '3rd Rail', 'USA Trains', 'LGB'],  // v0.9.673: Menards chip (Brad) + RMT (has its own era/tab too)
  // 2026-11-28 (makerlist, [stated] Brad 17:20 CT "we need to add all of his
  // manufacters to the manufacter on the manual add so you don't have to type
  // them in" → 18:17 CT "yes, as quickly as possible"): an HO collector found
  // none of his makers here (the list was O gauge + Bachmann). Added: his HO
  // makers, and every maker the catalog itself has that this list lacked —
  // those spelled EXACTLY as the catalog's own maker name (Atlas, Kato,
  // Marklin, Micro-Trains …), so a hand-entered item can later be matched to
  // the catalog by its maker. Kept in A-Z order (case ignored). hotabs2 (2026-12-01): + the
  // eight HO tab makers' own names (Broadway Limited, Con-Cor, Faller, Preiser, Rapido, Roundhouse).
  all: [
    '3rd Rail', 'Accucraft', 'Accurail', 'AHM', 'All-Nation', 'American Flyer',
    'American Models', 'Aristo-Craft', 'Athearn', 'Atlas', 'Atlas O', 'Bachmann',
    'Bev-Bel', 'Binkley', 'BLMA', 'Bluford Shops', 'Bowser', 'Branchline',
    'Broadway Limited', 'Central Valley', 'Con-Cor', 'Display-Craft', 'Dorfan', 'English', 'Faller', 'GarGraves', 'Globe',
    'Gould', 'Hafner', 'IHC', 'Industrial Rail', 'InterMountain', 'Ives', 'K-Line',
    'Kato', 'Kusan', 'LaBelle', 'Lee Town', 'LGB', 'Life-Like', 'Lindberg', 'Lionel',
    'Lionel Corporation Tinplate', 'Main Line Models', 'Mantua', 'Marklin', 'Marx',
    'McCoy', 'MDC Roundhouse', 'Menards', 'Menzies', 'Micro-Trains', 'Model Power',
    'MTH', 'New England Models', 'Northeastern Scale Models', 'Penn Line', 'Preiser',
    'Pride Lines', 'Proto 2000', 'Rapido', 'Red Caboose', 'Right-of-Way Industries', 'RMT',
    'Robins Rails', 'Ross Custom Switches', 'Roundhouse', 'S-Helper Service', 'Silver Streak',
    'Sparrows Point Division', 'Stewart', 'Sunset Models', 'T-Reproductions',
    'Tichy', 'Train Miniature', 'Tyco', 'Ulrich', 'Unique Art', 'USA Trains',
    'Varney', 'Walthers', 'Weaver', 'Williams', 'Williams by Bachmann',
    'Ye Olde Huff N Puff',
  ],
};
// 2026-11-28 (makerlist): the makers a member typed with "Add & remember" are an
// ACCOUNT setting now (rr_custom_makers, through rrPrefRead / rrPrefWrite), so
// they follow him to every device and survive clearing the browser — they used
// to live in one browser only, and a member who cleared his cache lost them all.
// ONE reader and ONE writer; the wizard and rrKnownMakers (app.js) use these.
window.RR_CUSTOM_MAKERS_KEY = 'rr_custom_makers';
window.RR_CUSTOM_MAKERS_MAX = 100;   // was 40 per device; a full list is SAID, never silently cut (rrCustomMakerAdd)
window.rrCustomMakers = function () {
  var t = '';
  try { t = (typeof rrPrefRead === 'function' ? rrPrefRead(RR_CUSTOM_MAKERS_KEY) : localStorage.getItem(RR_CUSTOM_MAKERS_KEY)) || ''; } catch (e) {}
  try {
    var a = JSON.parse(t || '[]');
    return Array.isArray(a) ? a.filter(function (m) { return typeof m === 'string' && m.trim(); }).map(function (m) { return m.trim(); }) : [];
  } catch (e2) { return []; }
};
// Remember one more maker (already known under any capitalization → nothing written).
// Returns the spelling to use: the known one, or the new name as typed.
// A FULL list writes nothing and sets window.rrCustomMakersWasFull = true, so the
// caller can say so (the name is still used for the item) — never a silent cut.
window.rrCustomMakerAdd = function (name, alsoKnown) {
  window.rrCustomMakersWasFull = false;
  var nm = String(name == null ? '' : name).trim().slice(0, 40);
  if (!nm) return '';
  var list = window.rrCustomMakers();
  var lc = nm.toLowerCase(), canon = '';
  (alsoKnown || []).concat(list).some(function (m) {
    if (String(m).toLowerCase() === lc) { canon = String(m); return true; }
    return false;
  });
  if (canon) return canon;
  if (list.length >= RR_CUSTOM_MAKERS_MAX) { window.rrCustomMakersWasFull = true; return nm; }
  list.push(nm);
  var txt = JSON.stringify(list);
  try { if (typeof rrPrefWrite === 'function') rrPrefWrite(RR_CUSTOM_MAKERS_KEY, txt); else localStorage.setItem(RR_CUSTOM_MAKERS_KEY, txt); } catch (e) {}
  return nm;
};
// Two devices' lists COMBINED every time they meet (RR_PREF_ALWAYS_UNION): every
// maker either side holds, once (case ignored), in A-Z order — canonical, so two
// devices that agree write the same text and stop writing. Not capped: a combine
// never drops a maker (the cap only stops NEW ones being added, and says so).
window.rrCustomMakersUnion = function (accountText, deviceText) {
  var rd = function (t) { try { var a = JSON.parse(t || '[]'); return Array.isArray(a) ? a : null; } catch (e) { return null; } };
  var A = rd(accountText), D = rd(deviceText);
  if (!A) return D ? String(deviceText) : String(accountText || '[]');
  if (!D) return String(accountText);
  var out = [], seen = {};
  A.concat(D).forEach(function (m) {
    if (typeof m !== 'string' || !m.trim()) return;
    var k = m.trim().toLowerCase();
    if (seen[k]) return;
    seen[k] = 1; out.push(m.trim());
  });
  out.sort(function (x, y) { var a = x.toLowerCase(), b = y.toLowerCase(); return a < b ? -1 : (a > b ? 1 : (x < y ? -1 : (x > y ? 1 : 0))); });
  return JSON.stringify(out);
};
window.MANUAL_ITEM_TYPES = {
  // 2026-11-15 (unknownnum; [stated] Brad 12:26 CT "yes"): "Set" — a set
  // entered by hand as ONE item. Saved with this type it is listed under My
  // Sets (the onesets rule). A set entered WITH its pieces is the Add list's
  // "My Own Set — not in our catalogs", unchanged.
  // 2026-12-04 (bulkedittypes; PLAN_2026-12-04_TONY_BULK_EDIT_AND_TYPES.md, [stated] Brad 22:09 CT "yes"):
  // the SPECIFIC types, not "Freight Car" / "Rolling Stock". A hand-added reefer or tank car saved as
  // "Freight Car" showed as Boxcar (type-groups.js reads a bare "Freight Car" by its words, and a hand
  // item usually has none) — customer Tony's "freight defaults to boxcar". Every word here files
  // straight into its own type; the Add screen and Update Info show them under the Dashboard's groups
  // (rrTypeChoiceGroups below). A word saved before ("Freight Car") is still read, shown and kept on
  // the items that have it, and anyone can still type a word of their own.
  common: ['Steam Engine', 'Diesel Engine', 'Boxcar', 'Passenger Car', 'Caboose', 'Accessory', 'Set'],
  all: [
    'Steam Engine', 'Diesel Engine', 'Electric Engine', 'Motorized Unit',
    'Boxcar', 'Reefer', 'Tank Car', 'Hopper', 'Gondola', 'Flatcar', 'Stock Car', 'Vat Car', 'Intermodal',
    'Operating Car', 'Maintenance of Way',
    'Passenger Car', 'Trolley', 'Caboose', 'Tender',
    'Accessory', 'Vehicle', 'Track', 'Transformer', 'Set', 'Paper', 'Other',   // 2026-12-05 (vehicletype): Vehicle, shown under Accessories
  ],
};
// The hand-entry types under the Dashboard's groups (RR_COLL_GROUPS — the ONE answer to "which group",
// so the list, the Category line and the Dashboard never disagree): [{ group, types: [...] }] in card
// order, Other last. `extra` (a word saved on the item, or typed) joins its own group if it is not on
// the list. Read at call time — type-groups.js (getTypeBucket) loads after this file.
function rrTypeChoiceGroups(extra) {
  var words = ((window.MANUAL_ITEM_TYPES || {}).all || []).slice();
  var x = String(extra == null ? '' : extra).trim();
  if (x && words.indexOf(x) < 0) words.push(x);
  var names = (typeof rrCollGroupNames === 'function') ? rrCollGroupNames() : ['Other'];
  var by = {};
  words.forEach(function (w) {
    var g = 'Other';
    try { g = rrCollGroupOf((typeof getTypeBucket === 'function') ? getTypeBucket({ itemType: w, _manualRow: true }) : w); } catch (e) {}
    (by[g] = by[g] || []).push(w);
  });
  return names.filter(function (n) { return by[n] && by[n].length; }).map(function (n) { return { group: n, types: by[n] }; });
}
if (typeof window !== 'undefined') window.rrTypeChoiceGroups = rrTypeChoiceGroups;

const _RSV_PLACEHOLDER_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHgAAAApCAIAAABx1HrXAAABCGlDQ1BJQ0MgUHJvZmlsZQAAeJxjYGA8wQAELAYMDLl5JUVB7k4KEZFRCuwPGBiBEAwSk4sLGHADoKpv1yBqL+viUYcLcKakFicD6Q9ArFIEtBxopAiQLZIOYWuA2EkQtg2IXV5SUAJkB4DYRSFBzkB2CpCtkY7ETkJiJxcUgdT3ANk2uTmlyQh3M/Ck5oUGA2kOIJZhKGYIYnBncAL5H6IkfxEDg8VXBgbmCQixpJkMDNtbGRgkbiHEVBYwMPC3MDBsO48QQ4RJQWJRIliIBYiZ0tIYGD4tZ2DgjWRgEL7AwMAVDQsIHG5TALvNnSEfCNMZchhSgSKeDHkMyQx6QJYRgwGDIYMZAKbWPz9HbOBQAAAitklEQVR42u17aZBlR3Vmbne/b99q76rqRVLvi1otNd0tCUFLYBYJZIwReGzAxmZMxMxEDB7HjCewwxEYCMPY2D9mIsxmY3swm5GFhABtVm9qrS11V3VXV1XX0rW8/b737p6ZZ37cqlIL0ALDzJ+ZF/WjIupV3szvnvOdc75zEgMA+v+f//Mf8v/msQHg/7KF4dd+3mv/FWP8Szw6wgghjFDyRPzGIUu2srbINXvb2Pwb32cCP17/dwDAGP9SjvkKoAEQIHj5vG/gCWv7Quv4oHWUAF7/hK8DKbw23ADojQOYLLXxwGp1pd1qb7vu+jeGvkhc/38HcZYsJaWM41jTVLxBJhgBSM/3NlYPfE8IDghhhKUUnU5naGhYN2wAgTH9SUwwRghJKX96c68wNAAeRxgjKRGgNdvEGFNMCKWvcbDE9EDyF889tzA757qulFLTNMM0AUGn2+OCM4VmM5ldO/cNDm8CkBgTAACQlNDHH3v01KlTf/aZz6qqtmFpGONz55579szJbDZHmFqt1TzPe+e73jk2vm3job8w1kxKIARPX5p88PsPFIsFy7IS0BljQRBMTE5QQjAhPI6z2YxlW5xzjLGUMo6ibC6fy+Y554ZpXMN5GAHGGG3fvmPzthtem3BWVpa//Df/fXVlaWhkJJ1KI4SajYbjdI7f9fbb3nxcJgeDDUYBhBBGOCEZgtFTZ0//8KHvY0AUkzXwJSCMASNECCAZBP7U5KVfu++D5fIAABCMEaZR6NWr1TiOpi9P3bB9F8aAEBZCUEobq8vf/qd/3LljVypfPHHypOd5Nx08UC73Syk03VBVTUpBCP4Fwlti0chze+1GDUPcqAJCSILEmCAAQ6EYE0JwDERlRKWEIooQAooVogVud7nX9TwPACT6CaDx/NzsIcfJ5nJSCIQxTggFUBxzhLHgfPPmzTwOL09dnLtymTEClQqldHVpsVateb0OXkd0zVfwyywjhACAOA6mLl7sOM7I0Ei50sd5jBEmGEkJAgGjDCN44dzzc7Ozly5ezGaLlOJut6Nrhu92NI1lM+kg9OM4CsMAIWTbKYRQpa+vXOmr9A8YlpXLpJ1W8/SpE4/8+IcCABP6kY/8Tv/AMELyF0giWMJflGLP66bStq5piGBAEmPK45gLQbAUEmGMV1dWpHyZicMgKJXLqWyGKMyyLACM14EAjBBIz/e+f/+3Uqk0yGv4BCD0fUKo73v5QnF4dEjX1XQ2q6oqQsh1XaYolqovTE89+P1vgVhDG8PLK3CQnuvGnIs4WFleWl5eNg0zDELf9xijgIiQEmMiRGynrJWl5cAPLjz37Nz0Zd02n332ubFNm9Jpu92uEywmX3pxamKiWq05HefYsWMLCwuu0/a8oNVqeb4fRRHn/Nlnnh0fH89kM7Vq7X/+/d9u37G97XR27b7xhu3bfy4mSYBGrh9KhMMg9FwPEIrDWFEVVVU0TUMYAyBCCGFMSpnYFcFYWBZlrNPp6rpeLBQJYQl5AICUwBQyOztDGdV1DSSWUkopky+kUimEUC6XXVhcnL0yXSmXCcGNRmNlZSWKI4WwYi7f7fXOnzsnpQBABGMCCK2HPgGgKkqj2QQAVdMIQghAStlut0zTFBJRxjzPYwqzLIMxZhiG02pNX57KZDNBt+O0ml2nTQgt5Iory0uYENftdbudRx95eGVldXR4U7FYnJmZwYRomnbw4EHLsprNZqPRCMOwVqvGceB0euXy4PU33PBzAY1BCsCk2ajVq6uqqgOA4GJpcXFi8jznoaap8HKIwuu5tyQYJ3GfMGVq6nKr1bRti1IGCBmapqmqYehzc1ca7VahUGBUTaVSpmkxhQEAAUgCoqIoi4sLvu9pugoYxzG3LCuXySiUJbQsAQABIRQB4I1sBgAhDCBd142jWAL4vk8oY4x6nhsLyZjKKCWMCBFRRDRVA4BsNsOY0u06mFKMKMZECO77bq226nS6lp3evGVzrVor5PKMMtdzXd+nlGqqqmpaq9XinDuOY5v6ptHhxaurN9187EO/+Vs/J9Agf2YW5XSa//j1v0NSEoUl6QDFGAAwQhgkxhhAIIQo01566UXf8xEhnMd+4FFKhgaGVEURghuWjTGu1xue52IAyigAABBCCCAgCGsqDaM4ikIhBcZE1zWEiBACY0wwkQghAEwQSkCXa4GUUSqEUBXG4ziOYyGlBNTrdnVNLZTKSbZgmqamKwQTjJCiqRhjwTkl1PcDhLCUoKqKZVl+4FHKLDttGDpIGUVBpdLne361VttIM5KcWtd12zKFFJ1Oj3P5vg/ct2//jYSwNwj1eh4NIF9+P5BwxRc+9+mlxQXLttaIFwNBGAMSEgBjBIIQQgiLwrCvr081DErplSszURxl0rnBgQGCcULOmBCMwO063W4XY4KpkuTokscIAUYkOUvCLZhQwEQKiTECAIQRgEg2qTCVEJqcnHMOUiYZESak2WrFYWgZZrVeGxgcRAitrq729/crqgISYh4hBKqqCiEZVaSUQghVVTVNi2POVKaqarvVKhaKM7OXRzeNGoa14cQYY0JIkmu5rkspXVhYuDw9jSj77Of+vFAov0G7ZhtBhqx/OykELk5N9lyXEup2e0JKQjAgSRDGGBuGqTAmJaiqVq83AWQQhl7kK0wBwEzRuJQr1ZrvuplcVgoBAJRgRrFt2ULKdrdj2zZGmGgGAgDACBAGQQhBCElATqebyWQSO8IEe17PcZx8Pl8p93e73Zhz27IAgFKakBAhhKmKpqi+50U8rvT1UUJ0wzBNkzKGECIYSSE7nU6xUNhI7QFASik4Bylr9VrKTCX5jOf7nIMQnBBCKfV9PwiCfD6PMbZtmzGWy+UUReGAMMIAcoNa3xjQr8xzwzBsNhqGrjvt9q/++n2UMtd1BZKZVBqEePjBB3zPVRQGAEHop1NpRVGYyhRV7fU8QMQwDUZox+moisIxRggRgpEUXEgppeM4lDHTMDhfK38QIAIgQWCEhYR2u22aJiEEAGEMTFEAkON0spl8q9XyPY/29yFA+GUql5QxLkSr3Q6jqNftKopi6AYXkosIAVCCoyiuVWumYUqQBL+cxQRhqBtG4Plup5fP5zgXURQhwEnYZ4x2u51227Ft23GcZrM5PDykKMro6OjzL7703PPP3XHH8Q2EX7uQZa8mYhiqghBQivfs2adqZqNZFQiVCyXO+WOPPuq6LmFKLHixXAz88MLkZLFYFEL4no8Jxg4t5QtDQ/26blBKE+daq2gA5Uslz/c1TVuTI2CtkN/YcbFUSs4JAITSZqvZdjqZdNpxmpahmbra6ziUUpQAjXFimwSTdDqdSqWCIAjCMNErOOcAgAEwxvlc1mm38HrVKgAwxkEQ9Ho9JCEIAikBE0oIpZQmIEgQ6Uw6m81JKXVdX7y6oGoMAel0OgMD/YLH8/NzIoo0Q68MDKKfUR+/HtCJCyOEpERuz4s5eK4HGHzD5HGUWCIAxJwLwcuVciqVEYJrmub7PiBEMKo36ldmZ5mi2LatqRpeq6bWChcuhKIoCUAYYbSupSXsca38ggkJwiCKIs/zmk0MQgghGGUSJBACmOB1KY5gjNbjuhCCMeZ5Xl9fn24YSIjkNeL1eI4wFgCMMcdxoiiK4ziXy2ma7jhONpslmHDOCSEISwAEMgYAQqiqqleuXMllC6srK4PDI1cXF049eVJTlXQu+5Hf/j1V09DPa9FrrgCAsZQQC8kkxAgw5zFIwSjZ4DjGmKZqtpkCBHRdndBMvZAreK7b7Xbb7XbP7XmepygKIYQQAhgJITRNi6IIYwxCJjy7wXRrWCSxGgOhtFAoSC58zxVcIIR0XZdSCETQNRIdAsCwbq1CcM41TWOMISmvVUg2wj1ISQhxXbfb7Waz2Xa73Wq1VldXXddNWfaa4eO1DNM0TdM0GWMY49XVVdfzet3u0sLi/NyMbqhWOwMg8WuKIa9h0YAVpVav/8kf/1cuOFq3NwxYV9VUykZSggTN1BCGWIQABCEcBCEghBARFqeYFHOFcqGkqtr84vzExQmmKEk2DhK4EQshcLIqxjzkGCdA41cqgUgC9HpdBIhSoqpqFEZ+GCGMOJdrFI0ArSVNBF4WFRECtLS0nKhPG4yxIU0KkIZhTE5Orq5WLcsmGAdhwHm8a9euSxcvua5HKU20TMF5uVy+6aabTMsslSrV1aqh667rVWvVrtPFlH7gQ3dqmpboVr+ARSOMsWEaqsJUVUEIoSSIAKhMQQCIECEEUxRCSBzHTrfLFK3reRIgFEIzdCk5AgwSGGMSIQEgwohzjqQMwwgjJAAkIMIowpjHMV4Lm+Snhbp1l8eKqiR+gDE2dB1JKQXHGBijTFGFTNLQtVBGMRZCJln5hq1tWJwAmTBGNptjlCXxQFHo0aNHn3322XbbWWckQgnmnPu+n8/nVVWrVCpciG7PvfOut999z71txxkcHLxW/v65gQYAVdUs20YICS4oxoRShLEEKQEhkGEUx7Ho9jzPcx986IftTtfQVYSwABBxxHlMME0iIMZYVfTrr9927OitLzz/fKPRtG2bC5FYGmCEXqaLl1XWaz1x4xgbUfSmGw+OjAwTjFRGO057aWV1YGDwytysaZlJGtdqtbPZbDqdIpgSQhP0pZTT09PDw8O2bSOEWq0WQsgwDIyxqqrff+jBL37xi4ODgx/64Adz2Vy73V5eXs5kMolCwDlPqN/t9RqNxpGjR1PpTCqdgbVgjn9BoJNGgBQSISQ4x4TgpAbBiBASxXG73eZcUEYpIXt27eo4ncTTk9dQKZcAoNFoEELqjQYAmpy4cHVxob+v/+jRI+lMhkexqrCO2wOE0ql0wiQ/0QrAr+xOtNvtXC6DCQmCIAzDOAoQgC/4/JUrFy9NtZotz3fDKGwVi4wpC4sLCmNj4+Mdp9fr9dLpdDqdjjlvt1rpdIrzmDGl0+kSgjiPEou+evXq1q1br15dWllZJhjHcaiqrFqtSimDILh8+fKmTZuqtdr5Cxf27t1n2+mkyPppL/w5gMZAsEQYUCI8AoBACMOaIowRJgiPDA+XSqUgCJrNpsM7hFCQklEqBNcN67rrblheXswXcoEX5PJZ13Mz2ZRlmpqmKwqlBGGVUkowQRgTRhIVGQECtFEGbFAYTh4KJNE/CVGYwqOg57TCMOr1ekEYjowMr66uFgsFhdKFuXlCacij6atLL5w7Fwax7/uKomSyWU3T9+/dNTs9pWgmY6zeaCApAGQUi7bjeJ53/Pjx+++//8c/fnSgv19hhBBsGKlLU5cMw5iYmBgeHu703OWllf37buRxTAi5tgJ6jcrlZwOdMBxhBGGEMSYEM8aulZYopVevXl1aWrIsi3Ouqmq53Dc0NNjr9YSQmqYRgmu1VZ58BC+VSqZvr66+WK3WbNM0dF3Xdd/3KWOUYcFjlakYYUIIphQTSjABkGvJrJQAEiHAgMIgqFZXIGkJRZGqqpzzIAgsyzIMo16va5qWy+UajYaQslgq79934PHHH69UykePHnvm6Weq9appaoqiXV1cYKqGEGo0Gp2OE8Vxs+VcmZvbsX27YVgE09NnnqpUyulUqt1u7di+AwCSqv3EiVPlvr6Pf/zjH/jgB55/4bl8sahpOoAUQjCmJFrGekh/YwWL5/stxwnDsIvQtelXEhGTlH5oaCghzb6+Pk3TwjCcmZkWQqRSKd/3XddljEVRBACZbLbS179ly7arS0vTly5OTExs3bJFNQzd0EGEUsS6YpqmpSgMMFE1XQjuOI7vB0qSqBBkmTpFhAsReL4EKbhQdU3XdcZYkkQzxtrtdiaTKRQKQRAYphnHwjDMkZFNo6OjAHD9Ddf3d/ooI5zHqqIbpsEUBSFUq9U63V6v54aRAFgzLSFRp+fqup7NZgkhBw8eFEIMDw9runHjwYM333LLX37xrxYXF/7l/u8BENO0hOCVvr6P/e7vZbNZAIkxfUNAEwQEUKvROnPmbCabzmazcRQLCSRxEYwwJbqmJXXByMim2YW5fL4wPz/PFDY4NIAQMrk9bI1KDqqq8DhKp1KBH6lMSVl2q9FEiCqaEQRhEAYYgBISR37L6eq6XioXm60WIYwDCmOeKxQ7jhOGoZVONRrNjuMwRTE0XVUUBKheb6i6xjkHgtO5nGmnmKKEYTg2NqrpOqYKwujAjQeymWwQBKZp9vf3EUpbTWfy4mWoQTaXHRocUjRtenZmabWqKJQR2m61giBAGHq93uaxsVtvPUYxnp2drdXrfX19t952DCH0qT/+I845U1Tf9xuNZr1WMwyr57pHjh49cuSYlPKn+eNVqEPKTDqjqaqu61u3bms0GkKGKTstgEdhQCgNo8gJOhihwcHBycmJbDbLY04pwQjNzMwIIQgmmq6ZZkrXlP5KXxxHhICms0bd+fCHP3L27FlCiB94qZRFCU0inuv2GGOVSmXbdTtuf8vxbq995tSp2267jTHtzNkTZ586k8/kfM+3UjZBmFGqKIrn++VKxbCMlG2fOnV69979SIKuK9dVyoqiYkxdzyWYzMzM+L6/tLQcBIEUcnzz5re85S3vfNe7mo0GAgQEzVyZ+cFDD2ez2YxlE8Z279l97LZjHadj6HqlVPG83tjYWKVSOfPUGc3QNVWNo2jLlq0vnZ+QgEulYq1es1I2ICSvKY5eH2gAkEIoKrv11lv/9mtf0zS92WzWa/Wh4SFEYHh46Lpt2+q1OiEEYeQ4TsZO5dIZTIhtWYSQbq9HCEm0QCFxIZdN27br9rwoaLVbx9963Om41Wp1y5atmUwKkNRUlRISx1zTVJBydnaWKfp7C4V8odCoN/LFEmPa1NT09PTspuFhy7QxIbqqISm9MKSKUqs3GlPNA/sPvO/9920e37y4sLBn34FLky9+/vOfRwiHYaDrehgEuqYNDvT3XE9RtDiOLl6ctB+xHcdxez0JQBk7sH9/yrbiiNfq9f3792ez2W6n0262MIDgfHV1VVPVw4cPY0wUlUVRxGPRaDTDmJuGAVIKLoIgeI3042erd4QyKZFmWKVyBQA45wdvunHz+FjSA3Y7XUPTbNtuNBop08rn8yurq5RSr9fjMQ/DUNd1xmgiVTTrVYKxZadS6UxfZXB5pToxOblz505N1wjBqZRVr9WjmBcLBUxIt9vN5rP1Ru37938LMDl37qUdO3Y9/PD9C/MLu3bsBJCGbmCMG42GQtng0KAf+EJIy7anpqYPHz7yjW98Y9Om0etuCP/iL//6woXJfD5r26nNmwdty1peXslls6Pj2V6vxxhpNOqnTp8+euzYO951d8dxnjzx5PyVuYGBPs65aeqcx41ard5ocM63bbs+luLq8rLTbm8a3XThwoUjR464Pc/3g3w+pxkmQsi0LAAZxVEcx/LavuqrDdAklj87O5vJZJauLp479+KPf/jwxYmJHTu3S+Bur1cul23bDsOQx5wylsmkCabNRiOdyTBGFEUBQJQQQgnGEMcxSHC9UICs15v33H33jTfe+Kd/+qe5fHZlZUVRlP7+/pWVFc9zwzCyLKNSqQCC2ZkrpmmMjIw89NBDhKoDg4Pj42Mdp9Wo10ZHxyzLunp10fP8RPEol8vz8/Mry8u7du+Zmpp65JFH9u7dt2nTaCadVhQWhH6xWPR9f3l5NQwjRpVCIc8UNjV1SdfVweGR7dt3fvijv6NrRq228lf/7Qt9lZKQMUIYJNI0dW5h4Y633vnmO+6amDj3nz75yWajRinrdLq2lZqfW1AU1mq307lsKp1aWVkplYpLS8vf+fZ3b73tzRHnjCSCGP3ZFp1Y/lNPnTp/4cKf/PGf7N6zZ9vWzX/4B3+wurp619vuKlX6z184/9hjj4Vh6Lk9RVVSdipRdpO8N45ix3EwxrquG6aeyaRy+UImnQYJ+/fve9ORI//6xBOc80q5MjExMT09PTY2uri4kM1mBwcHz5w5s3Xr1kaj0W47hw7dnEpltmzZlsvl5uauVErFXqfdbjvnzp2zbfvixYv79+9vNptPP/308PDwxMREf3+f63bGxzeNj/+WrhtSQj6ff/LECd8Lpqdnu92u7/t9fX3Tl2c0TeOCr66ujo9tKpdKJ5584uabb9l/4KZOu2VbhuSRRIAQlgLFMVeYEgZBkssaprk5u9l1veHhTQDIslIp2+p5LmCs61qlXNJUrVIsnTn5pKapN99y5FUtOhGtl5aWur3OyZOPf/rTn/ntj370V3/1/V63+9WvfMVx2p/8g/9o2Zlms/ncM8/MzM7WqtVTp06dfe6F162INI0dueWWw7fcTCm7fPnytm3bXjr/YqlUKpfLL730YiaTGhsb8zyvUCiOjIz86Ec/6usbOHDgxnq9/szTT1cqpUa9vnv37lwh32q1XNd94IEHDh06BADLy8sHDx50XW9p6WqxWEyn081ms91uRxFvt9t33/3u2ZnZSqX/gQceCILgpkMHm81mNpMjBDeazVTKiuMoCLw4ltddvz2dTj/5xOP95VIxn41BIkykAEVhrbazuLT8mc9+bnZ29pvf/CdDUwmBOI5TqQzBicXiWAqKaavZmr0ym0mlBRee59/z3nvTuUwQBrceu9007VcALaUkhHz5S1/6wYP/Ypl6vdVaXVkpF4uFfDGdyRCMHKdtWZaqKqZpZfI5t+cVsrkfPPxwu9uhlAohEMaWleq5PYwIwVQ3tDgOQcB77rlnfHzsK1/+G0JIGIaHDh3653/+XqVSoZSkM+nRseGUbXHOQeJiqfTjRx87sO/A3Nx8HMfDw8NMwVKi6mq10Wj+1od/s9Vqfuc7396zZ0+tVguCYHh4JAyjarU6NDR0+fJlXTcKhbxh6FEUzs3NZ7O5f/eJ//BH//W/uG6vWM4HQVCv1wcGBvr7+x3HOX7n8cmJiYd/8LCmaoyxLVu29JXLQRBgSpL6DgAkkkEYt9ptFdO2046jSKGYYJS0ESmjSZdA1bW243iBPzQ8EnaD5559BjNqplKO0/nmt77d3z+YKDbs2jG4d7/73bfffqumKs1W62+/+pUzp8/s3bs/aepFUZTJpPP5PCFEImi3m77Xu+PNt7lul1Gm63rEORdiXYZPJrmkENzttb78pR8SQiuVSrVaNU3z6NGj9Xr9uuu2LS0vhRHPUMYQCoO413N1Td+xc+fb3v4rp0+fWpifN61Ur+fdsH37gf0HDMt84YXnEQLf94UQ+Xx+dXUFIdJut++7776dO3c++eSTnHOn3V5aurp79+5SqfLd735bUaimKXEcZTIZ27ajKKKUqqp6+tRpx3GGhodtw8IESyGkBF3X5XohjRCWUtbqrYWFxUqxNDg4tHvPHtMykum9lwMeYEpZLOTo+NjOnbu//tUvdxxHMdRYyA996Dey2eyGLnYt0ChfKOQLBYRQ/+DIJ//wP//FF77QqNXSadsyzZRth2HoOI6qKJ7nqYzNXpmdm58TYUwZJYR0u70dO3dGUSi4wATbtskUhqWMhHjTzYcnL16KoijpZZw4eXJwcDCTy4ZxlM/nlxYX/MDLpDNj4+NTl6ceffSRQ7e8qV6vhVEYhWoURa1ma3pm1jCNCxcmMpms13NByFajaaczYRg+++yzU1NTw8PD1Wo1DENT1yzTElwszM93u91iMZfNjlbrjaRGzWQznHPGFF3XV1arnU6PRzyfzzPGstmMrmtirdWDCaFBGEpM3nL8zsGBwc2bxy0787o8SZlCGAOMq7Uq59wwrGSk75VZRyLnrE2XckoVzuML51964vHHri7OY4ziKKrVqp7nDQ30I0K4lOlMVlc0gmkYRleXrpYrpW6322o1bcvq6+szTIMgQIgQzB5//Imdu3ZOT0/v379v8tJUvpB3XZdRsnl8bGZmRte0MPQPHz566vTpnuvWa7VUOpXLZSllQshet1tv1HK5XLlcHhoamp6aLhaLQRBoulapVGZmZ8IwUhQ1k0kriopBCC5b7WYQ+r4fqKo6NDQ4MTE5MrKp0+n29fd3Oo5pmnHMPc/P53K33PKmfD537twLUvAwDJOxLACEMJESDQwMvvd971sf+OPX6vovD6mhhHsFY+rffe1rP/rhDyzb6jjtVsv5s899dufOPQktv5pcLRMfIURpNKuf//PPCREHbhCGQaGYDzwv5uLEydOEUk1XKaJu143i6PidxxuN2sjwUHW1ms/n0+m06/tBGBUKhcGBwdnp6Wpt1TSNwZHRe+55z8zMzKkTTzKCV1ZWNU2llPh+bNumZVuUKUHgcR5RogjBNY0pqhZzXqs1oiDECI+MjAjBFxcXOee6aWiqgjDwWBDCVMYQJrquUoYRkDCOwyiiCPV6Lsa0UCwRij7++59YmJv767/6y4HB4Y989GN9A0MIISnimHOMN2wNY0xUTZVCAoKNGY9XbUhJTgj7h3/4+ve++918Jg0A9XpjeHTk05/5nKJoCCH6qU996tWn+YkQwrZSnEcXJycjP2CMlotFPwh03czl8zfs2NlXGRgZGRnZNFIulXRDi+O4r9IXhxEhRFGUysBApdJv2+l77733+XPPhWGYL+aXFpf6Kn1SyK1bt/T3D7x0/jzGJJcrvOWO451O27T0iYlJTdcOHbzlxXMvDQ4MRlE8PTM7PrqZEmXvvv2EoIWrC91u98YbD+7YsSOMIsPQF+bnbjx4sK/cNz0/v3377vm5eYRQsVguFAp79+y5MjtHCNV1/b777iMUe577/PPnms3W7j17r9++U1VVkEAoY0yhVGEs+WHJXFXS53zduf+kj/XiuRd+8NBDlmFQRQEEE+cvmKa5e89eAHg1oPF6ywBjjBWFPn32bMqyi4VCqVSSEqIouvX223//E//+zrve9tbjdx6/622L81fiOM5kUoNDg2i9pf3bH/vdkU2jmzaNFkuVsbHNh48cGR3b3KjVHn3kEd9173jr8VqtNr558zvf+e7aauOOt77V8zuPPf5IPl/4wH0f3Ll7/7brdxw+cmzT2PjMzOzUpUs33XTorre/Y25u/t57f21gcNg0zKO33n7+/EuXpi7vPXDTe+99/+j45n0HDtx06BZTM86/+GK327v7Pe8plsq+F33gN/6N2+sMj4ykM+m///rXl5aW9u4/cPTW29LpLGPKRuUMPwECxm/wlkcC9OTk5NLSEiHYCwMECGNcrdYOv+lNtm3j170zAwBcRF/6m/9x8ol/dV1XCsko3rx168f+7SeGR8ZAAgBQys6ePvHVr3653W7GcUwQzmaz99xzz/bde5miDgwMbQRfwfn87OWnnjrz1FNnSqUyVZQdO3aMj29+8IEHJcQLizPDQ8Pvec+vjW15xQT7wvyV73zrG9PTlwcHBzGmd73tbaurK08/dVYK3mg0Dh469I53vzcZcN74nHz8sYce/BchRaFcKBTKt9zyppMnnmy1W9VaTVOVI0eO7d67v1zu+3mvzLw2VO12KwxCIUUcxxgjShljLJPN6Zr+hoDGGHU6rW9+4x9OnDjped71113//l+/77obdm70fZM2/r8+8dj37v/nq1cXc9ncO37lV47f9TZAmDH12otQGy54/vy506dOLi0s9HpuHIdWyspkc/v27bv50BErlZFCYkLWxvwBCCGB3zt79szTT59tN5q9bg8TnE5n+gcHbz508649exGmSadjY1wIY7x0deH0yROXL13s9jq+72uankpntl5/w+HDh/v7h5I4tC7S/3KAfo118Bu7Bba2RLvdiHlcLFYwwj8xw5BM7MVR2G63LNs2TRshSG7HEMJ+8g7L+jR/q1nrdjtCSMPQi8USU3SEkBQSE7zxneQGQlKMcRE2ao0gCBBCqXQ6ny+uv0K0fuPhFb6MEPK8bqvZiKJYUVg+XzItO/lrEu82ePKXdKlOrv+2Mcq41tz6X4Ch53xZl5PGAAAAAElFTkSuQmCC';


// ═══════════════════════════════════════════════════════════════
// GLOBAL ERROR SAFETY NET  (Session: stability pass 2026-06-23)
// Logs every uncaught error / promise rejection (so they are no
// longer silent), and — only if several real errors pile up in a
// short window (i.e. the app is genuinely stuck) — shows a single
// dismissible "tap to reload" banner. Cross-origin "Script error."
// noise (e.g. the Google sign-in widget) is ignored for the banner.
// ═══════════════════════════════════════════════════════════════
(function () {
  var hits = [], shown = false;
  function note(kind, detail, sameOrigin) {
    try { console.error('[RailRoster] uncaught ' + kind + ':', detail); } catch (_) {}
    if (!sameOrigin) return;                       // skip cross-origin noise for the banner
    var now = Date.now();
    hits.push(now);
    hits = hits.filter(function (t) { return now - t < 8000; });
    if (hits.length >= 3 && !shown) showBanner();  // 3+ real errors in 8s = stuck
  }
  function showBanner() {
    shown = true;
    try {
      if (!document.body || document.getElementById('rr-err-banner')) return;
      var b = document.createElement('div');
      b.id = 'rr-err-banner';
      b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;background:#7a1f1f;color:#fff;font:14px/1.4 sans-serif;padding:10px 14px;padding-bottom:calc(10px + var(--rr-safe-b, 0px));text-align:center;cursor:pointer';
      b.textContent = 'Something went wrong. Tap to reload.';
      b.addEventListener('click', function () { location.reload(); });
      document.body.appendChild(b);
    } catch (_) {}
  }
  window.addEventListener('error', function (e) {
    var so = !!(e && e.filename && e.filename.indexOf(location.origin) === 0);
    note('error', e && (e.message || e.error), so);
  });
  window.addEventListener('unhandledrejection', function (e) {
    note('promise', e && e.reason, true);          // our own rejected promises
  });
})();

// ── v0.9.918 (Brad): deploy lockstep self-check ────────────────────────────
// The deploy version lives in 3 places that must move together: APP_VERSION
// (version.js since appfiles 2026-12-12 — these checks read that small file,
// not this 580 KB one), CACHE_NAME (sw.js), and the ?v= marks in index.html. Deploys are
// scripted, but if a hand edit ever bumps one without the others, this quietly
// detects it and warns (console + toast) instead of users silently getting
// stale code. Runs once, 8s after load, never blocks anything.
if (typeof window !== 'undefined') setTimeout(function () {
  try {
    // v0.9.1027 (Brad: "I keep getting a deploy mismatch") — ROOT CAUSE.
    // The old check compared the APP_VERSION of the RUNNING page (served
    // from the service-worker cache, so often one deploy behind) against a
    // freshly-fetched sw.js (always current). Right after any deploy those
    // two legitimately disagree, and the check read that as a mistake. It
    // was measuring "is my cached page older than the network?" — which is
    // normal, not a bug.
    //
    // Now it compares LIKE WITH LIKE: both config.js and sw.js are fetched
    // fresh from the network, and the pair is remembered. A real forgotten
    // cache bump = APP_VERSION moved while CACHE_NAME stood still BETWEEN
    // TWO NETWORK READS. A stale local page can no longer trigger it.
    // v0.9.1271 (audit 2026-08-02 round 2, finding R12): the ?rr_selfcheck=1
    // is not decoration and not a cache-buster. sw.js skips any URL carrying
    // it, so these four requests are the only ones in the app that reach the
    // network unconditionally. Without it the worker answered them from Cache
    // Storage — no-store switches off the browser's HTTP cache, not the
    // worker in front of it — and this check read its own copies from the
    // previous load, which made it silent on the first load after a genuine
    // mismatch. The tag has to match the one in sw.js; §221 asserts it does
    // by running these URLs through the real worker code.
    Promise.all([
      fetch('./version.js?rr_selfcheck=1', { cache: 'no-store' }).then(function (r) { return r.text(); }),
      fetch('./sw.js?rr_selfcheck=1', { cache: 'no-store' }).then(function (r) { return r.text(); })
    ]).then(function (res) {
      var am = res[0].match(/APP_VERSION\s*=\s*'([^']+)'/);
      var cm = res[1].match(/CACHE_NAME\s*=\s*'([^']+)'/);
      var netApp = am ? am[1] : '';
      var netCache = cm ? cm[1] : '';
      if (!netApp || !netCache) return;

      var last = {};
      try { last = JSON.parse(localStorage.getItem('rr_ver_check') || '{}'); } catch (e) {}
      try { localStorage.setItem('rr_ver_check', JSON.stringify({ app: netApp, cache: netCache })); } catch (e) {}

      // v0.9.1336 (Brad watching): the update gets a VOICE, not a whisper.
      // The console.info below has been detecting this correctly since the
      // check was written — into a console no user has open. The 08-04
      // View-button chase burned an hour on a stale-code theory precisely
      // because staleness is invisible; a tester stuck on ghost code would
      // have no signal at all. One small bar, shown once per detected
      // version, never over the sign-in screen: tap Refresh to reload.
      if (netApp !== APP_VERSION) {
        console.info('[version check] update available: running ' + APP_VERSION + ', server has ' + netApp);
        try { window._rrShowUpdateBar && window._rrShowUpdateBar(netApp); } catch (eB) {}
      }

      if (!last.app || !last.cache) return;                 // first ever read
      if (last.app === netApp || last.cache !== netCache) return;   // no contradiction

      // APP_VERSION moved while CACHE_NAME stood still, between two NETWORK
      // reads. Confirm with one more fetch a few seconds later: a rollout
      // race resolves in seconds, a real forgotten bump persists forever.
      setTimeout(function () {
        Promise.all([
          fetch('./version.js?rr_selfcheck=1', { cache: 'no-store' }).then(function (r) { return r.text(); }),
          fetch('./sw.js?rr_selfcheck=1', { cache: 'no-store' }).then(function (r) { return r.text(); })
        ]).then(function (r2) {
          var a2 = r2[0].match(/APP_VERSION\s*=\s*'([^']+)'/);
          var c2 = r2[1].match(/CACHE_NAME\s*=\s*'([^']+)'/);
          if (!a2 || !c2) return;
          if (a2[1] !== netApp || c2[1] !== netCache) return;   // it moved — rollout, not a mistake
          var msg = 'APP_VERSION changed (' + last.app + ' -> ' + netApp + ') but CACHE_NAME did not (' + netCache + ')';
          // v0.9.1040: this is a developer signal, not something a user can act
          // on. The detail goes to the console; the person just gets told to
          // refresh, which is the only thing that actually helps them.
          console.warn('[version check] DEPLOY MISMATCH:', msg);
          if (typeof showToast === 'function') showToast('A newer version is available — refresh to update', 6000);
        }).catch(function () {});
      }, 5000);
    }).catch(function () { /* offline — skip */ });
  } catch (e) { /* never break the app over a self-check */ }
}, 8000);

// ── v0.9.1336 → v0.9.1621: the update ASKS FIRST ─────────────────────────
// Brad's white-flash mystery, solved in S88: every deploy silently reloaded
// every open copy at the next "quiet moment", and the busy check's gaps ate
// work in progress (the v1524 complaint, still alive). His design, near
// verbatim: "new version ready hit Okay or cancel and we will reload
// tonight" — so the card now offers Update now / Tonight, and Tonight means
// 3:00 AM device time, still refusing to reload over unfinished work.
// A CLOSED app needs none of this — it gets the new version on next open.
// Lives at BODY level (a fixed element inside .main paints under the header
// — the v1332 lesson). Colours are CSS vars only. Shown once per detected
// server version; Tonight keeps it away until a NEWER version appears.
window._RR_NIGHT_RELOAD_HOUR = 3;   // Brad, S88 — the ONE place this hour lives
window._rrNightReloadTimer = null;
window._rrScheduleNightReload = function () {
  try {
    if (window._rrNightReloadTimer) return;   // already scheduled
    var now = new Date();
    var at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), window._RR_NIGHT_RELOAD_HOUR, 0, 0, 0);
    if (at <= now) at.setDate(at.getDate() + 1);
    var fire = function () {
      // even at 3 AM, never reload out from under unfinished work —
      // check the shared conscience and come back in two minutes if busy.
      var busy = false;
      try { busy = (typeof window._rrBusyNow === 'function') && window._rrBusyNow(); } catch (eB) {}
      if (busy) { window._rrNightReloadTimer = setTimeout(fire, 120000); return; }
      try { if (window._rrLastPage) sessionStorage.setItem('rr_resume_page', window._rrLastPage); } catch (eP) {}
      // v0.9.1758: hand over to the waiting worker first, then reload (index.html).
      if (typeof window._rrActivateUpdate === 'function') { window._rrActivateUpdate(); return; }
      location.reload();
    };
    window._rrNightReloadTimer = setTimeout(fire, at.getTime() - now.getTime());
  } catch (e) {}
};
window._rrUpdateNow = function () {
  try { if (window._rrLastPage) sessionStorage.setItem('rr_resume_page', window._rrLastPage); } catch (e) {}
  // v0.9.1758 (Brad, S99: Update now gave a blank screen, then a second reset
  // worked). A bare reload started the page loading while the OLD worker was
  // still in charge; the new one then took over mid-load and the requests it
  // was holding died with it. _rrActivateUpdate hands over FIRST and reloads
  // once the new worker is in charge — nothing in flight to lose. If no worker
  // is waiting it reloads immediately, so this button always does something.
  if (typeof window._rrActivateUpdate === 'function') { window._rrActivateUpdate(); return; }
  location.reload();
};
window._rrUpdateTonight = function (netApp) {
  try { localStorage.setItem('rr_update_bar_seen', netApp); } catch (e) {}
  var b = document.getElementById('rr-update-bar'); if (b) b.remove();
  window._rrScheduleNightReload();
  try { if (typeof showToast === 'function') showToast('OK \u2014 the update will install itself around 3:00 AM, or next time you open the app', 5200); } catch (e) {}
};
window._rrShowUpdateBar = function (netApp) {
  try {
    if (!netApp || netApp === APP_VERSION) return;
    if (document.getElementById('rr-update-bar')) return;
    if (localStorage.getItem('rr_update_bar_seen') === netApp) return;
    var appEl = document.getElementById('app');
    if (!appEl || !appEl.classList.contains('active')) {
      // v0.9.1787 — SUPERSEDES the bare `return` that stood here (v0.9.1336).
      // Refusing to paint over the sign-in screen is RIGHT and stays. THROWING
      // THE ANSWER AWAY was the bug. The app is often simply not ready yet —
      // still signing in, still loading 165,000 catalog rows — at the moment
      // the 8-second check fires, and the old code then gave up for the whole
      // session. Hold the version and look again. Bounded on purpose: a copy
      // left sitting on the sign-in screen is not polled forever.
      if (window._rrPendingUpdateVer !== netApp) {
        window._rrPendingUpdateVer = netApp;
        window._rrPendingUpdateTries = 0;
      }
      if (window._rrPendingUpdateTries < 60) {          // 60 x 3s = three minutes
        window._rrPendingUpdateTries++;
        setTimeout(function () { window._rrShowUpdateBar(netApp); }, 3000);
      }
      return;
    }
    var bar = document.createElement('div');
    bar.id = 'rr-update-bar';
    // ══ v0.9.1829 (Brad, phone, 2026-09-27: "the there is an update is all out
    // of shape") ══════════════════════════════════════════════════════════════
    // ONE flex row, no wrapping: on a phone the sentence was squeezed into a
    // seven-line column beside the two buttons and "Tonight" ran off the right
    // edge (measured at 360 px: the text 43 px wide, the bar 237). Now the
    // sentence keeps a floor of 12em — it stays a sentence — and when the two
    // buttons do not fit beside it they wrap UNDER it as a sealed pair (the
    // v1778 crop-row rule: a member is never orphaned into the other group's
    // row). On a computer it is still one row. And on a phone the bar sits
    // ABOVE the bottom menu, not on top of it: the menu's height is read off
    // the real element below, never typed here (app.css owns that number).
    // v0.9.1830: `width:max-content`. A fixed element centred with left:50%
    // shrink-fits to the HALF of the screen to its right, so v1829's bar
    // landed at its narrowest (189 px at 360, the sentence on two lines).
    // max-content asks for the one-row width and max-width clamps it to the
    // screen — the sentence gets a whole line, the buttons a whole row.
    bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + var(--rr-safe-b, 0px));z-index:100010;' +
      'display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:0.55rem 0.7rem;padding:0.6rem 0.85rem;border-radius:10px;' +
      'background:var(--surface);border:1px solid var(--accent2);box-sizing:border-box;width:max-content;' +
      'font-family:var(--font-body);font-size:0.83rem;color:var(--text);max-width:calc(100vw - 2rem)';
    var safeVer = String(netApp).replace(/[^0-9A-Za-z.\-]/g, '');
    bar.innerHTML =
      '<span style="flex:1 1 auto;min-width:12em;text-align:center">A new version of The Rail Roster is ready.</span>' +
      '<span style="display:flex;flex-wrap:nowrap;gap:0.6rem;flex:0 0 auto">' +
        '<button type="button" onclick="_rrUpdateNow()" style="border:none;border-radius:7px;padding:0.35rem 0.8rem;' +
          'background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-size:0.8rem;font-weight:700;cursor:pointer;flex-shrink:0">Update now</button>' +
        '<button type="button" onclick="_rrUpdateTonight(\'' + safeVer + '\')" title="Reload around 3:00 AM instead" style="border:1.5px solid var(--border);border-radius:7px;' +
          'padding:0.35rem 0.8rem;background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.8rem;font-weight:600;cursor:pointer;flex-shrink:0">Tonight</button>' +
      '</span>';
    document.body.appendChild(bar);
    try {
      var nav = document.querySelector('.mobile-nav');
      var navH = (nav && getComputedStyle(nav).display !== 'none') ? nav.getBoundingClientRect().height : 0;
      if (navH > 0) bar.style.bottom = Math.round(navH + 10) + 'px';
    } catch (eNav) {}
    window._rrPendingUpdateVer = null;      // shown — stop any retry chain
  } catch (e) { /* a notice must never break the app */ }
};

// ── v0.9.1787: the app ASKS AGAIN ────────────────────────────────────────
// [stated] Brad, on v0.9.1786: "did not get an update box." Twice in a row,
// and the fix he was waiting on was already live on his phone.
//
// The self-check above runs ONCE, eight seconds after load, and never again.
// Two holes, and his phone fell down both:
//
//   1. AN APP LEFT OPEN NEVER ASKS AGAIN. He keeps the Roster open. A release
//      lands and nothing in the running page ever finds out.
//   2. EIGHT SECONDS IS NOT ALWAYS ENOUGH — fixed just above, in the bar.
//
// DELIBERATELY NOT A POLLING TIMER. A hidden tab throttles timers to roughly
// one a minute anyway (measured, S96), so a background poll buys little and is
// machinery to maintain. The natural moment is when the app comes back to the
// FRONT: he picks the phone up, it looks. Throttled, so bringing it forward
// ten times in a row costs one check.
//
// THIS DOES NOT TOUCH THE DEPLOY-MISMATCH SELF-CHECK ABOVE. That is a
// developer signal with its own state (rr_ver_check), its own confirm-fetch
// and its own tests; it stays exactly as it was, once per load. This asks the
// one question a USER cares about: is the server's version different from mine?
window._RR_UPDATE_RECHECK_MS = 15 * 60 * 1000;   // the ONE place this interval lives
window._rrLastUpdateCheck = 0;
window._rrCheckForUpdate = function (force) {
  try {
    var now = Date.now();
    if (!force && (now - window._rrLastUpdateCheck) < window._RR_UPDATE_RECHECK_MS) return;
    window._rrLastUpdateCheck = now;
    // ?rr_selfcheck=1 is NOT decoration and NOT a cache-buster: sw.js skips any
    // URL carrying it, so this is one of the few requests in the app that
    // reaches the network unconditionally. Without it the worker answers from
    // Cache Storage — no-store switches off the browser's HTTP cache, not the
    // worker in front of it — and the app compares its own version against
    // itself and can never detect anything. (The v0.9.1271 lesson, R12.)
    fetch('./version.js?rr_selfcheck=1', { cache: 'no-store' })
      .then(function (r) { return r.text(); })
      .then(function (txt) {
        var m = txt.match(/APP_VERSION\s*=\s*'([^']+)'/);
        if (!m || !m[1] || m[1] === APP_VERSION) return;
        try { window._rrShowUpdateBar && window._rrShowUpdateBar(m[1]); } catch (eB) {}
      })
      .catch(function () { /* offline — ask again next time it comes forward */ });
  } catch (e) { /* a check must never break the app */ }
};
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') window._rrCheckForUpdate();
  });
}

// v0.9.1929 — ADD A PICTURE FIRST (Brad, 2026-10-11): "sometime a person has
// pictures on the pc and they don't know the order … a button that says add a
// picture first … it puts the picture in a view box to the right of the add
// screen. then i can carry on." ONE place for its words and sizes (wizard.js
// _wizPicFirst*). The picture is held in the browser — nothing is uploaded —
// until the Photos step, where it goes in as the first Item photo.
// v0.9.1936 — the Google Photos waiting panel (drive.js rrGPhotosPickFiles).
// [stated] Brad 2026-10-13: "the app should switch to a 'waiting on photo to
// upload' screen". Every word the panel and its error toasts say lives here.
const RR_GPHOTOS_WAIT = {
  title: 'Waiting for your photo from Google Photos',
  titleMany: 'Waiting for your photos from Google Photos',
  how: 'Pick ONE photo in Google Photos and press Done.',
  howMany: 'Pick your photos in Google Photos and press Done.',
  after: 'This screen moves on by itself once it arrives.',
  opening: 'Opening Google Photos\u2026',
  waiting: 'Waiting for you to press Done in Google Photos\u2026',
  blocked: 'Your browser blocked the Google Photos tab \u2014 press Open Google Photos.',
  permitted: 'Google Photos permission is set \u2014 press Open Google Photos.',   // v0.9.2026: the first time, after Google's permission window
  fetching: 'Got it \u2014 bringing it in\u2026',
  reopen: 'Open Google Photos',
  cancel: 'Cancel',
  usingFirst: 'Using the first photo you picked',
  errSetup: 'Google Photos needs its one-time setup \u2014 open Photo Inbox \u2192 From Google Photos for the steps',
  err_scope: 'Google Photos permission was not granted. On Google\u2019s page tap Advanced, then the \u201cGo to \u2026\u201d link that appears, then Allow \u2014 or add photos From this phone instead.',   // v0.9.2032
  // v0.9.2032 (Mike, York: stopped at Google's red page and never got Google
  // Photos). Until Google's review of the app is done, asking for the Photos
  // permission shows "Google hasn't verified this app". Said BEFORE it appears,
  // once per account (lv_gphotos_granted, through _prefSet) — never again once
  // the permission is in. Shown by rrGPhotosUnverifiedNotice (drive.js).
  unverifiedTitle: 'Before Google opens',
  unverified: 'Google will show a page saying it hasn\u2019t verified this app. That is Google\u2019s standard page for a small app while its review is pending \u2014 the app only sees the photos you pick. On that page tap Advanced, then the \u201cGo to \u2026\u201d link that appears, then Allow.',
  unverifiedGo: 'Continue to Google',
  unverifiedNo: 'Not now',
  err_timeout: 'Gave up waiting for Google Photos \u2014 try again',
  err_none: 'No photo was picked',
  err_download: 'Could not fetch that photo from Google Photos \u2014 try again',
  errOther: 'Google Photos picker error{status} \u2014 try again',
  // v0.9.2030 (a York customer, after the permission went through: "Google
  // Photos Picker error (400)"): Google's own reason for refusing a picker
  // session, in words. {email} = the signed-in Google account.
  // FAILED_PRECONDITION is the one Google gives when that account has never
  // set up Google Photos (or holds no photos there yet).
  errNotSetUp: 'The Google account the app is using ({email}) hasn\u2019t been set up for Google Photos yet. Go to photos.google.com with that account and put your photos there, then try again \u2014 or use From This Computer.',
  errRefused: 'Google refused the Google Photos permission for {email} \u2014 sign out, sign back in with that account, and say yes to the permission.',
  errBusy: 'Google Photos is busy \u2014 wait a minute and try again.',
};
// v0.9.2030 — PHOTOS WAITING TO UPLOAD (a York customer: an iPhone photo sat
// at "1 photo waiting to upload" all night with a blank picture). The strip's
// words, by what is actually wrong. The upload used to say "uploading…" and
// nothing else whatever the reason.
const RR_STAGE_WORDS = {
  offline: 'Saved on this device \u2014 they\u2019ll go up on their own when you\u2019re back online.',
  uploading: 'Saved on this device \u2014 uploading\u2026',
  signin: 'Waiting for your Google sign-in \u2014 tap Upload now, and say yes if Google asks.',
  unreadable: 'This photo can\u2019t be read from the phone\u2019s storage any more \u2014 tap it, press Remove, and add the picture again.',
  failed: 'Last try failed: {why} \u2014 tap Upload now to try again.',
  waitingSignin: 'Waiting for your Google sign-in\u2026',
  noSignin: 'Could not get your Google sign-in \u2014 sign out and back in, then press Upload now.',
};
if (typeof window !== 'undefined') window.RR_STAGE_WORDS = RR_STAGE_WORDS;
// v0.9.1944 — RECORDING A SALE, AND TAKING ONE BACK (Brad, 2026-10-14):
// "on record a sale, we track sold price, but we need to be able to track sold
// to: ex Bob, sold at: ex York Trainshow, sold date:, and notes ex combined with
// the 6464-150" — and "we also need a returned button that puts it back into
// the sale list". Every word the sale dialog (app-pages.js rrSaleDetailsDialog),
// the sell wizard's last screen and the Returned button say lives here.
const RR_SALE_TEXT = {
  title: 'Record sale',
  price: 'Sold for',
  priceHint: 'Leave blank to use the asking price.',
  soldTo: 'Sold to',
  soldToNone: '\u2014 Not tracked \u2014',
  soldAt: 'Sold at',
  soldAtPh: 'Tap a place below, or type one',
  // v0.9.1944 (Brad: "the sold at needs to remember these locations cause most
  // will be ebay, York Train show, fleamarket, marketplace etc."). The buttons
  // under Sold At start with these; every place he types becomes a button too,
  // the most-used first (read from the Sold sheet, so every device agrees).
  soldAtStart: ['eBay', 'York Train Show', 'Flea market', 'Marketplace'],
  soldAtButtons: 8,
  date: 'Date sold',
  notes: 'Notes',
  notesPh: 'e.g. sold together with the 6464-150',
  ok: 'Mark sold',
  cancel: 'Cancel',
  contactsLoading: 'Contacts are still loading \u2014 try again in a moment',
  recording: 'Recording the sale\u2026',
  // Returned (the sold item's page)
  returned: '\u21a9 Returned',
  returnedTitle: 'Item returned',
  returnedAsk: 'Put No. {num} back in My Collection and back on your For Sale list? The sale comes off Sold Items. A copy of it is kept in Deleted Rows.',
  returnedOk: 'Put it back',
  askPriceTitle: 'Asking price',
  askPrice: 'This sale was recorded before the app kept a copy of the listing. What asking price should it go back on the For Sale list at?',
  returnedDone: '\u2713 No. {num} is back in your collection and on your For Sale list',
  returnedPartial: 'No. {num} is back, but {what}. Nothing was lost \u2014 the sale is still on Sold Items. Refresh and try Returned again.',
  returnedBusy: 'Putting it back\u2026',
  returnedPart: 'Parts go back through the Parts Bin, not here.',
};
// v0.9.1948 — the Master Catalog details screen (app-collection.js
// rrCatalogDetailsPopup) and the Details button in the catalog's Owned column
// (browse.js _browseOwnedCell). Brad, 2026-10-14: the "—" there "should be the
// details button", and the research links sit beside "View on MTH".
const CATALOG_DETAILS_TEXT = {
  details: 'Details',
  detailsTitle: 'See this item\u2019s details, research links and Add buttons',
  google: 'Google price check',
  ebayNow: 'On eBay now',
  ebaySold: 'eBay sold',
  want: '+ Add to My Want List',
  onWant: '\u2713 On Want List',
  close: 'Close',
};
const RR_PIC_FIRST = {
  button: '\ud83d\udcf7 Add a picture first',
  buttonSet: '\u2713 Picture added',
  panelTitle: 'Your picture',
  panelNote: 'It goes in as the first photo when you reach the Photos step.',
  toast: '\ud83d\udcf7 Your picture was added as the first Item photo',
  // v0.9.1930 (Brad: "it doesn't give me the option for google photos, just my
  // pc harddrive"): the button asks where the picture is first.
  chooserTitle: 'Add a picture',
  fromComputer: '\ud83d\udcbb From this computer',
  // v0.9.1949 (Brad: "you cant take a picture, the button just takes you to
  // the google photo picker"): a phone asked for "a picture" answers with its
  // photo picker only — the camera needs its own button.
  takePhoto: '\ud83d\udcf7 Take a picture',
  fromPhone: '\ud83d\uddbc\ufe0f Pick from this phone',
  fromGPhotos: '\u2601\ufe0f From Google Photos',
  // v0.9.1950 (Brad: "have read picture button under the change/remove
  // buttons"): reads the picture already added \u2014 no second pick.
  readBtn: '\ud83d\udd0d Read picture',
  // v0.9.1955 (Brad: "need the crop option on the your picture box \u2026 lets have
  // a option check box that when you load a picture, it automatically starts
  // to read it in the background and have the results pop up under the
  // picture"). The tick is an ACCOUNT setting (_prefSet / _prefGet).
  cropBtn: '\u2702 Crop',
  cropTitle: 'Crop your picture',
  autoReadLabel: 'Read it automatically',
  autoReadKey: 'rr_picfirst_autoread',
  resReading: 'Reading the picture\u2026',
  resFound: 'Found it \u2014 tap to use it',
  resChoose: 'Which one is yours?',
  // v0.9.1977: every number read is only in catalogs outside the Add screen's filters
  resOutside: 'Nothing in your filter matched \u2014 these are outside it. Is one yours?',
  resNoneOf: 'None of these',
  resNone: 'Couldn\u2019t read a number from this picture. Try \u2702 Crop around the number, or:',
  resPhotoId: '\ud83d\udcf7 Photo ID',
  resLens: '\ud83d\udd0d Google Lens',
  resError: 'That picture could not be opened \u2014 try Change.',
  sideMinWidth: 980,     // the window must be at least this wide for the side view
  sideWidthPx: 300,      // the side view's width
  // 2026-11-29 (phonepicedit): the same box as a card on a phone (wizard.js _wizPicFirstCard)
  // (its Close button stays a literal word in wizard.js: tests/dismiss_guard_tests.js reads it there)
  cardHint: 'Tap ✂ Crop to trim it now, before you save.',
  btnTitleCard: 'Change, crop or remove your picture',
};

// 2026-11-11 (photoidfix — PLAN_2026-11-11_PHOTO_ID_FIX.md). Photo ID's choices,
// in ONE place. [stated] Brad 2026-11-11: "as soon i hit the 666 button then i
// should go straight to the which variation page is it" — a number that fits ONE
// item goes straight to the Add screen's variation step; only a number that
// belongs to genuinely different things (another maker, the box vs the engine)
// asks "Which item is it?" first, with no variations in it. Mike Moore
// (beta A, 11-11): a wrong match needs a way out on the card itself — "Wrong
// item?" keeps the photo and offers a number, a maker, or the collector's own item.
const RR_PHOTO_ID_CHOICE = {
  thingsTitle: 'Which item is it?',
  thingsSub: 'The number {num} belongs to more than one item. Pick yours \u2014 you\u2019ll choose the variation next.',
  wrongBtn: 'Wrong item?',
  wrongTitle: 'Not this one? Type the number, pick the maker, or add it as your own item. Your photo stays with it.',
  numLabel: 'Item number',
  makerLabel: 'Maker',
  anyMaker: 'Any maker',
  find: 'Look it up',
  own: 'It\u2019s not in the catalog \u2014 add it as my own item',
  back: 'Back',
  needNum: 'Type the item number first',
  noneFound: 'No {maker} {num} in the catalog \u2014 adding it as your own item',
  notItHint: '\u26a0 You said the catalog photo doesn\u2019t match \u2014 try {ways}',
  // photoid666 (2026-11-12): the picker's line after "The number N" — one row is
  // never "several" (T-2026-11-11-03 showed mx-25 alone under that heading)
  oneEntry: 'has one catalog entry \u2014 is this yours?',
  manyEntries: 'matches {n} catalog entries.',
};
// v0.9.1950 — Photo ID's closer look. When the quick look at the lettering
// finds no number, the multi-pass reader (photo-inbox.js rrFreeReadBlob) gets
// the same picture. Still free; only a catalog-confirmed number is kept.
const RR_PHOTO_ID_CLOSER = {
  reading: 'Lettering: reading closer…',
  readingPass: 'Lettering: reading closer\u2026 (pass {n} of {of})',   // photoid666: the line moves with each pass
  // v0.9.1951 (Brad's screenshot of the whole screen — the browser's own
  // "2026" outvoted the box's 1927690): when the closer look reads numbers the
  // catalog knows but confirms none, they are offered, longest first.
  maxChoices: 4,
  maxRows: 6,        // v0.9.1955: catalog rows the Your Picture box lists at most
  lettering: 'Lettering: read several numbers — not sure which is yours',
  stage: 'Catalog: which number is YOUR item?',
  choose: 'The closer look read these numbers in the picture, and the catalog knows each one. Which one is YOUR item?',
  // photoid666 (2026-11-12, Brad's Marx 666 read as 1666): a mark beside the
  // number read as a "1" — both numbers are real items, so he picks. {nums} "1666 or 666"
  leadOne: 'The picture reads {nums} \u2014 a mark beside a number can read as a 1. Which one is YOUR item?',
  // 2026-11-03 (Mike Caruso's sideways MTH label — PLAN_2026-11-03_PHOTO_ID_IPHONE):
  // on a miss the quick reader also reads the picture turned these ways
  turns: [90, 270],
  // …only when the upright read is SURE of fewer than this many words (a word
  // of 3+ letters read at sureWordConf or better). Measured 2026-11-03 through
  // the app's own quick read: Mike's label upright 26, the Woodruff screenshot
  // 26, the red Woodruff box end 1 (a hard picture: it gets the turned reads,
  // ~4 s each in the cloud) — every one of them turned sideways 0.
  turnBelowWords: 3,
  sureWordConf: 80,
  turnMaxPx: 2400,   // the turned copy's long side at most (a phone's canvas memory)
  turning: 'Lettering: reading the picture turned sideways…',
  // the barcode named the maker and no number of that maker was read — said
  // plainly, never another maker's numbers offered instead
  noneOfMaker: 'Lettering: couldn\u2019t read a {maker} item number in this picture',
  // the Add screen is filtered to one maker and the barcode names another —
  // [stated] Brad 2026-11-03 11:51 CT: ask "The barcode says MTH but your
  // filter is Lionel — clear the filter?"  {bc} the barcode's maker, {filter} the filter's
  filterAsk: 'The barcode says {bc} but your filter is {filter} \u2014 clear the filter?',
  filterClear: 'Clear the filter',
  filterKeep: 'Keep my filter',
  filterStage: 'Barcode says {bc} \u2014 your filter is {filter}',
  // the read record Report a problem carries (barcode.js _biRecordSave)
  recordKey: 'rr_photoid_reads',
  recordKeep: 5,
  recordTextMax: 160,
};

// v0.9.1937 — WHERE a picture handed over from earlier lands at the Photos step
// (the Photo ID picture, "Add a picture first"). wizard.js _wizHandOffView is
// the one chooser; this is its one setting and its one sentence.
const RR_PHOTO_HANDOFF = {
  firstView: 'RSV',      // Right Side View — what the tip above the slots asks for
  allFull: 'Every photo slot already has a picture, so your earlier picture was not added. Tap a slot to replace one.',
};

// v0.9.1932 — THE ACCOUNT CHECK (app-auth.js _rrAccountGate). Brad: signing in
// to support@ in a browser bhale@ used ran one account's pass under the other's
// name, settings and sheet. Every pass is now checked against the account this
// browser was last used by; a different one stops and asks. Its words, in one place.
const RR_TOKEN_OWNER_KEY = 'lv_token_owner';   // { fp, email } — whose the saved pass is, once checked
const RR_ACCOUNT_CHECK = {
  title: 'Which account?',
  text: 'This browser was last used by {was}, but Google just signed you in as {now}. Nothing has been loaded or saved while you choose.',
  use: 'Use {now}',
  useNote: 'Switches this browser over: that account\u2019s own collection and settings load. {was}\u2019s collection stays safe in its own Google account.',
  back: 'Go back to {was}',
  pending: '{n} change(s) for {was} have not saved to its sheet yet. Switching accounts will discard them.',
  pendingTitle: 'Switch anyway?',
  pendingOk: 'Switch',
  pendingCancel: 'Stay',
};

// v0.9.1974: how many items' photos the share cards fetch from Drive at the
// same time (sell.js shareAsCards). The thumbnail loader uses 6 as well.
const RR_SHARE_PHOTOS_AT_ONCE = 6;

// ── v0.9.2021: INSTALL HELP — the ONE place its words live ─────────────────
// [stated] Brad 2026-10-23: on his computer Install said "Your browser didn't
// offer an install here … Add to Home screen" (phone words, and the app was
// ALREADY installed — Chrome's "Open in app" was showing); and "it also showed
// up on a users phone earlier and it wouldn't install on their iphone, it was
// a new user". An iPhone can never be installed to by a website — the person
// has to use Share → Add to Home Screen, and the steps differ by browser; a
// page opened inside Gmail / Facebook / a text-message preview cannot be
// installed at all until it is opened in Safari.
// rrInstallHelpKind() decides which steps fit THIS browser; the card in
// app-misc.js and the setup screen in onboarding.js both print from here.
const RR_INSTALL_HELP = {
  'ios-safari': {
    title: 'Put The Rail Roster on your home screen',
    lead: 'iPhone and iPad apps from a website are added by hand — three taps in Safari:',
    steps: [
      'Tap the <strong>Share</strong> button (the square with an arrow pointing up) — at the bottom of Safari, or at the top on an iPad. If you don’t see it, tap <strong>⋯</strong> first, then <strong>Share</strong>.',
      'Scroll down the list and tap <strong>Add to Home Screen</strong>.',
      'Tap <strong>Add</strong>. The conductor icon appears with your other apps — open The Rail Roster from there from now on.'
    ],
    note: 'No Add to Home Screen in the list? This page may be open in a preview inside another app — tap the <strong>compass</strong> or <strong>Open in Safari</strong> button first, then try again.'
  },
  'ios-chrome': {
    title: 'Put The Rail Roster on your home screen',
    lead: 'In Chrome on an iPhone or iPad:',
    steps: [
      'Tap the <strong>Share</strong> button (the square with an arrow pointing up) at the right end of the address bar.',
      'Scroll down if needed and tap <strong>Add to Home Screen</strong>.',
      'Tap <strong>Add</strong>. The conductor icon appears with your other apps.'
    ],
    note: 'Don’t see Add to Home Screen? Open this page in Safari and tap Install again.'
  },
  'ios-other': {
    title: 'Put The Rail Roster on your home screen',
    lead: 'On an iPhone or iPad:',
    steps: [
      'Open this browser’s menu (<strong>☰</strong> or <strong>⋯</strong>) and tap <strong>Share</strong>.',
      'Tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.'
    ],
    note: 'Don’t see Add to Home Screen? Open this page in Safari and tap Install again — Safari always has it.'
  },
  'ios-inapp': {
    title: 'Open this page in Safari first',
    lead: 'This page is open inside another app (like Gmail, Facebook, Instagram or a message preview). Those built-in browsers can’t install anything.',
    steps: [
      'Tap <strong>⋯</strong> or the <strong>Safari</strong> / compass button in a corner of this screen and choose <strong>Open in Safari</strong> (it may say <strong>Open in browser</strong>).',
      'In Safari, sign in, then tap <strong>Install</strong> again — or tap Share, then <strong>Add to Home Screen</strong>.'
    ],
    note: 'No Open in Safari button? Open Safari yourself and go to <strong>therailroster.com/app</strong>.'
  },
  'android': {
    title: 'Put The Rail Roster on your home screen',
    lead: 'Your browser didn’t offer a one-tap install just now. Do it from its menu:',
    steps: [
      'Open the browser menu (<strong>⋮</strong>, top right).',
      'Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>, then <strong>Install</strong>.'
    ],
    note: 'If the menu says <strong>Open app</strong> instead, it is already installed — open The Rail Roster from your home screen.'
  },
  'desktop': {
    title: 'The Rail Roster on this computer',
    lead: 'Chrome isn’t offering an install here — usually because The Rail Roster is <strong>already installed</strong> on this computer. Look for <strong>Open in app</strong> at the right end of the address bar, or the conductor icon in your Start menu (Applications on a Mac).',
    steps: [
      'Not installed yet? Open Chrome’s menu (<strong>⋮</strong>, top right).',
      'Choose <strong>Cast, save and share</strong> → <strong>Install page as app</strong> (in Microsoft Edge: <strong>Apps</strong> → <strong>Install this site as an app</strong>).',
      'Click <strong>Install</strong>.'
    ],
    note: 'Safari on a Mac: <strong>File</strong> → <strong>Add to Dock</strong>. Firefox can’t install it — the app works fine in the tab.'
  }
};
// Which steps fit this browser. Pure: give it the user agent, platform and
// touch-point count (navigator's own values by default) so tests can ask it.
function rrInstallHelpKind(ua, platform, touchPoints) {
  ua = String(ua == null ? (typeof navigator !== 'undefined' ? navigator.userAgent : '') : ua);
  platform = String(platform == null ? (typeof navigator !== 'undefined' ? navigator.platform : '') : platform);
  if (touchPoints == null) touchPoints = (typeof navigator !== 'undefined' && navigator.maxTouchPoints) || 0;
  // iPadOS reports itself as a Mac; a "Mac" with a touchscreen is an iPad.
  var apple = /iphone|ipad|ipod/i.test(ua) || (platform === 'MacIntel' && touchPoints > 1);
  if (apple) {
    // The apps whose built-in browser cannot add to the home screen.
    if (/FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Twitter|Snapchat|Pinterest|MicroMessenger|Line\/|GSA\/|; wv\)/i.test(ua)) return 'ios-inapp';
    if (/CriOS/i.test(ua)) return 'ios-chrome';
    if (/FxiOS|EdgiOS|OPiOS|OPT\//i.test(ua)) return 'ios-other';
    // A real Safari always says "Safari/"; an embedded web view (Gmail's
    // preview, a text-message link preview) usually does not.
    if (!/Safari\//.test(ua)) return 'ios-inapp';
    return 'ios-safari';
  }
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}
if (typeof window !== 'undefined') { window.RR_INSTALL_HELP = RR_INSTALL_HELP; window.rrInstallHelpKind = rrInstallHelpKind; }
// v0.9.2025 — ADD A PIECE TO GROUP (Brad, 2026-10-25, after a customer
// deleted his engine's box out of its group and could not find a way to put
// it back: "change name to 'add a piece to group'"). The item page's button
// and the "which piece?" box it opens (app-collection.js rrAddPieceOpen).
// Each piece names the ending its row's item number gets and the Add flow it
// opens; the button only shows when at least one piece is missing.
// v0.9.2026 — the NAME of a master carton, everywhere a person reads it
// ([stated] Brad: "change the name of master carton to 'master carton / outside
// shipper'" — customers asked whether "Master Box" meant the plain brown
// shipping carton; it does). Words only: the type a row STORES stays
// 'Master Carton' (reports, filters and older rows read it); rrTypeWord shows
// a stored type in words.
// v0.9.2048 (known-problems sweep, C17): the words for a photo that did not
// upload while the rest of a save went through. Before, ten save paths caught
// that failure and only wrote it to the console — the item saved, the person
// was told "saved", and the photo was simply not there. One set of words; the
// one helper rrPhotoMissed (write-outbox.js) shows them, once per save.
// They show the moment the miss is known, and again on the end of the save's
// own "saved" message ("✓ 3376 saved! But 1 photo did not upload. …"), which
// would otherwise replace them. They never say "saved" themselves: the rest
// of the save may still fail, and then its own error is what shows.
const RR_PHOTO_MISSED = {
  one:  '1 photo did not upload. Open the item and add that photo again.',
  many: '{n} photos did not upload. Open the item and add those photos again.',
  after: ' But ',
};
if (typeof window !== 'undefined') window.RR_PHOTO_MISSED = RR_PHOTO_MISSED;
// 2026-11-02 (Joseph's report, PLAN_2026-11-02_APOSTROPHE_PHOTO_FOLDER.md): when
// Google Drive itself refuses a photo or its folder (an answer, not a lost
// connection or a sign-in), say so — "Please try again" was advice that could
// never work. {thing} = what was being saved, {why} = one of the reasons below.
// write-outbox.js rrSaveError reads these; rrPhotoFailed puts Drive's own answer
// in the Report a problem diary (rrSyncLog 'photo').
const RR_DRIVE_REFUSED = {
  words:   'Google Drive would not take {thing} ({why}). It was not saved — if it keeps happening, tell us with Report a problem.',
  tooBig:  'the file is too large',
  busy:    'Google Drive had a problem on its side — try again in a few minutes',
  other:   'Google answered {code}',
};
if (typeof window !== 'undefined') window.RR_DRIVE_REFUSED = RR_DRIVE_REFUSED;
// Google documents the one-request ("multipart") upload for files up to 5 MB;
// a bigger photo goes with Google's resumable upload (drive.js driveUploadFile).
const RR_DRIVE_MULTIPART_MAX = 5 * 1024 * 1024;
if (typeof window !== 'undefined') window.RR_DRIVE_MULTIPART_MAX = RR_DRIVE_MULTIPART_MAX;
// v0.9.2072 (PLAN_2026-10-30_INBOX_PAPER_SAVES.md): photos an add brought from the
// Photo Inbox that could not go with the item (offline, or a move that failed)
// stay in the inbox — said on the end of the save's own "saved" message, the
// same way RR_PHOTO_MISSED is. {n} is the count.
const RR_INBOX_PHOTOS_STAYED = {
  offlineOne:  'Its photo from the Photo Inbox stayed in the inbox — you’re offline. Nothing was lost.',
  offlineMany: 'Its {n} photos from the Photo Inbox stayed in the inbox — you’re offline. Nothing was lost.',
  failedOne:   '1 photo from the Photo Inbox could not be moved and stayed in the inbox. Nothing was lost.',
  failedMany:  '{n} photos from the Photo Inbox could not be moved and stayed in the inbox. Nothing was lost.'
};
if (typeof window !== 'undefined') window.RR_INBOX_PHOTOS_STAYED = RR_INBOX_PHOTOS_STAYED;
const RR_MASTER_CARTON = 'Master Carton / Outside Shipper';
function rrTypeWord(t) { return String(t || '') === 'Master Carton' ? RR_MASTER_CARTON : String(t || ''); }
if (typeof window !== 'undefined') { window.RR_MASTER_CARTON = RR_MASTER_CARTON; window.rrTypeWord = rrTypeWord; }
const RR_ADD_PIECE = {
  button: 'Add a Piece to Group',
  tip: 'Add a box, instruction sheet, ' + RR_MASTER_CARTON.toLowerCase() + ' or another item (a B unit, a car for a set) that goes with this item. It joins this item’s group.',
  title: 'Add a piece to No. {num}',
  sub: 'It joins this group and links to this copy.',
  cancel: 'Cancel',
  gone: 'That item is no longer in your collection — refresh and try again.',
  // A piece row's own page gets no button: a box does not get a box.
  pieceRe: /-(BOX|MBOX|IS)$/i,
  pieces: [
    { kind: 'box',  icon: '📦', label: 'Box',               desc: 'The box this item came in',          ending: '-BOX'  },
    { kind: 'is',   icon: '📄', label: 'Instruction Sheet', desc: 'Paperwork that came with it',        ending: '-IS'   },
    { kind: 'mbox', icon: '🗃️', label: RR_MASTER_CARTON, desc: 'The plain carton the boxed item was shipped in', ending: '-MBOX' },
  ],
  // v0.9.2029 ([stated] Brad: 'need to add "add another item" to the box. This
  // is so you can add a b unit or maybe an item to a set or something like
  // that.') — always offered (a group can always take one more item), last in
  // the box. It opens the normal Add steps; the saved item joins THIS copy's
  // group (wizard-save.js rrAddToGroupId). Not in `pieces`, so the list of
  // MISSING pieces (rrAddPieceMissing) is unchanged.
  another: { kind: 'item', icon: '🚂', label: 'Add Another Item', desc: 'A B unit, a car for a set, or anything else that belongs with this item' },
  // 2026-11-03 (Lars Brown: "Is it possible to group items after already
  // entered or do I need to start over?") — a piece ALREADY in the collection
  // joins this copy's group; nothing is re-entered. Opens the owned-item picker
  // (app-collection.js rrOwnedPickerOpen); the stamp is wizard-save.js
  // rrLinkOwnedToGroup. Always offered, after Add Another Item.
  owned: { kind: 'owned', icon: '🔗', label: 'A Piece I Already Own', desc: 'Put an item that is already in your collection into this group' },
  // The line across the top of every Add step while it is aimed at a group.
  // {group} = the group's own heading ("205 AA Set"); {num} = the item's number.
  banner: { group: 'Adding to the {group}', single: 'Joins the group with No. {num}' },
  // Words the Box Only screens use when the piece is a master carton.
  mbox: {
    cond: RR_MASTER_CARTON + ' Condition',
    group: 'Links this ' + RR_MASTER_CARTON.toLowerCase() + ' to your {num} with a shared Group ID.',
    photo: RR_MASTER_CARTON + ' photo (optional)',
    photoBtn: 'Add ' + RR_MASTER_CARTON.toLowerCase() + ' photo',
    confirm: 'Ready to save the ' + RR_MASTER_CARTON.toLowerCase() + '!',
    note: RR_MASTER_CARTON + ' for {num}',
    saved: '✓ ' + RR_MASTER_CARTON + ' for {num} saved!',
  },
  // 2026-11-29 (updateinfofields, Tony: the Update Info box had no Instruction
  // Sheet line). The line in the Update Info box (app-collection.js showItemPanel).
  // Its Yes/No is rrCopyHasIS — the same answer the item page and this box's
  // piece list give. "Add" opens THIS box's sheet step (rrAddPieceStart 'is').
  panel: {
    label: 'Instruction Sheet',
    yes: 'Yes',
    no: 'No',
    add: 'Add instruction sheet',
    help: 'To remove a sheet, open the sheet itself and delete it there.',
    failed: 'Could not open the instruction sheet steps — use Add a Piece to Group on the item’s page.',
    askTitle: 'Save your changes first?',
    ask: 'You changed something in this box that is not saved yet.\nSave it, then add the instruction sheet?',
    askOk: 'Save and continue',
    askCancel: 'Cancel',
  },
};
if (typeof window !== 'undefined') window.RR_ADD_PIECE = RR_ADD_PIECE;

// 2026-11-29 (updateinfofields, Tony: Error Item could be set while adding but
// never changed afterwards). The two words for the copy's own Is Error /
// Error Description columns — the item page and the Update Info box read them.
const RR_ERROR_ITEM = { label: 'Error Item', desc: 'Error Description', yes: 'Yes', no: 'No' };
if (typeof window !== 'undefined') window.RR_ERROR_ITEM = RR_ERROR_ITEM;

// 2026-11-29 (notesondetails, Tony: "the notes field disappeared … not on the
// make active (edit fields) list"). Notes is a line on the item page's "Edit
// fields" list (app-collection.js). Ticked = the Notes box always shows (a dash
// and the "Add a note" link while empty); unticked = hidden (the note is kept).
//   id   — the stable id in the saved Edit fields choice (lv_detail_fields_v1)
//   off  — written in that choice when Notes is UNTICKED, so a choice saved
//          before this line existed (no "notes", no "-notes") keeps the old
//          card: the box shows only when there is a note
const RR_NOTES_FIELD = { id: 'notes', off: '-notes', label: 'Notes', add: 'Add a note' };
if (typeof window !== 'undefined') window.RR_NOTES_FIELD = RR_NOTES_FIELD;

// 2026-11-29 (keepplace, Tony: "when I return from an item, keep my place and
// highlight it"). Back from an item page to My Collection lands on that copy's
// row (app-collection.js rrReturnToRow) and it glows briefly: the colour, how
// long (ms), and how often / how many times it looks for the row while the
// list finishes drawing. The glow itself is .rr-return-flash in app.css.
// The colour is the theme's own gold (--accent2), so it follows light, dark and high-contrast.
const RR_RETURN_ROW = { color: 'color-mix(in srgb, var(--accent2) 35%, transparent)', flashMs: 2500, everyMs: 90, tries: 12 };
if (typeof window !== 'undefined') window.RR_RETURN_ROW = RR_RETURN_ROW;

// 2026-11-29 (listtop, Tony: "page navigation at the top"). The words of the page
// buttons — the bottom pager and My Collection's pinned top pager are one builder
// (browse.js rrPagerHtml); `of` is the phone's short top pager.
const RR_LIST_TOP = { prev: 'Previous page', next: 'Next page', of: 'Page {n} of {total}' };
if (typeof window !== 'undefined') window.RR_LIST_TOP = RR_LIST_TOP;

// 2026-11-29 (menuwidth, a customer: "ability to resize the left navigation panel").
// On a computer the left menu's right edge drags (app-setup.js rrMenuWidthInit).
// key: the ACCOUNT setting (rrPrefWrite / rrPrefRead) — '' = the usual width
// (app.css --sidebar-w, the only place that number lives), 'slim' = icons only,
// else a width in px. slim: the icons-only width. widest / widestShare: never
// wider than 400 px nor a third of the window. step: one arrow key. deadZone: a
// smaller wobble during a click is not a drag. snapUsual: this close to the usual
// width IS the usual width. The narrowest with words is MEASURED (the longest
// label at the text size in use), never typed. value*: what a screen reader says.
const RR_MENU_WIDTH = {
  // WHO has it — the ONE switch (the RR_CATALOG_NOW shape):
  //   'off' — nobody · 'owners' — RR_OWNER_EMAILS only · 'all' — every member
  // [stated] Brad 2026-11-30 05:05 CT "Can we make this an owner only thing for me to test?"
  // → 05:06 CT "Yes". Off, a member's menu is exactly as before: no edge, no icons
  // only, no saved width painted, the usual width at every text size.
  // 2026-12-01 (menuall): OPEN TO EVERY MEMBER — hand-test T-2026-11-30-08 PASSED on
  // Brad's owner account (v0.9.2188), [stated] Brad 06:08 CT "do 1 and 2" (2 = get it to Tony).
  who: 'all',
  key: 'rr_menu_w',
  slim: 60,
  widest: 400,
  widestShare: 1 / 3,
  step: 20,
  deadZone: 3,
  snapUsual: 6,
  edgeWords: 'Menu width: drag, or use the arrow keys. Double-click or press Enter for the usual width.',
  valueSlim: 'Icons only',
  valueUsual: 'Usual width',
  valuePx: '{n} pixels wide'
};
// Is it on for the person signed in? Like every owner-only feature it is hidden
// while recording mode is on. ONE place: the edge and the painter ask this.
// (Worded apart from rrCatalogNowOn on purpose: catalog_now_tests plants on its lines.)
function rrMenuWidthOn() {
  var who = String(RR_MENU_WIDTH.who || 'off');
  if (who === 'all') return true;
  if (who === 'owners') {
    try {
      if (typeof rrRecordingMode === 'function' && rrRecordingMode()) return false;   // recording mode hides the owner tools
      return typeof rrIsRealOwner === 'function' && rrIsRealOwner();
    } catch (e) { return false; }
  }
  return false;
}
if (typeof window !== 'undefined') { window.RR_MENU_WIDTH = RR_MENU_WIDTH; window.rrMenuWidthOn = rrMenuWidthOn; }

// 2026-11-30 (swaponce, PLAN_2026-11-30_TONY_SWAP_ONCE.md; [stated] Brad 12:17 CT "let
// this work for only him one time" → 12:18 CT "yes" → 12:37 CT "yes" build). ONE member
// imported his own inventory number (000123) into Item # and the maker numbers into a
// custom column; swap-once.js swaps them back, ONCE, for him only (Put it back is the
// one way out; after it the offer does not come back). Everything it says and every
// number it uses lives here.
//   who      — fingerprints of the accounts it is for: the SHA-256 of the lower-case
//              sign-in address. Never the address itself (this file is public).
//   doneKey  — the account setting that says it ran (a hint; the log in his sheet decides).
//   hideKey  — "Not now" for this visit only (sessionStorage).
//   match    — the custom column it looks for by NAME — a maker word AND a number word
//              (one such column, or it asks).
//   newName  — what that column is called afterwards (+ " (2)" if that name is taken).
//   undoDays — how long Put it back is offered. batch — cells per write (whole items).
//   staleMin — a claim older than this, with no cell written, may be taken over.
const RR_SWAP_ONCE = {
  who: ['a665719889584adc9dcb3bd8c09864826ea786fdecd89d0043cd6ccf1ef8fdfa'],
  doneKey: 'rr_swap_once_done',
  hideKey: 'rr_swap_once_later',
  match: /^\s*(mfr|mfg|manufacturer|maker|manuf)('?s)?\.?\s*(#|no\.?|num(ber)?|item\s*(#|no\.?|num(ber)?))\s*$/i,
  newName: 'Inv #',
  undoDays: 30,
  batch: 400,
  staleMin: 10,
  logRows: 1000,   // the Swap log tab: at least this many rows …
  logSpare: 50,    // … and this many more than its changes
  logCols: 14,     // A–L the log, M the claim (a write past the tab's columns is refused by Google)
  words: {
    cardTitle: 'Swap your Item # and {col} columns',
    cardBody: 'Your inventory numbers are in Item # and the maker numbers are in {col}. This puts them the right way round, once: the maker number becomes the Item #, and your inventory number moves to a column called Inv #. You see every item first; nothing changes until you say so.',
    colAny: 'maker-number',
    see: 'See what changes',
    later: 'Not now',
    pickTitle: 'Which column holds the maker numbers?',
    pickBody: 'Pick the column that has the maker\u2019s item numbers in it.',
    previewTitle: 'Swap Item # and {col}',
    previewNothing: 'Nothing has changed yet.',
    previewCounts: '{n} items will be swapped.',
    headInv: 'Inv # (now in Item #)',
    headMfr: 'New Item # (from {col})',
    blankRows: '{n} items have nothing in {col} \u2014 they are left exactly as they are:',
    sameRows: '{n} items already have the maker number in Item # \u2014 they are left as they are:',
    naRows: '{n} items say \u201cn/a\u201d or similar in {col} \u2014 they are swapped as they are; you may want to fix their Item # afterwards:',
    linkedRows: '{n} items were matched to a catalog entry by your inventory number \u2014 that match is taken off, along with the variation it filled in (your own words are kept):',
    followRows: '{n} boxes, instruction sheets or list entries are tied to an item\u2019s number \u2014 they follow it.',
    leftRows: '{n} boxes or sheets belong to items that share one number, so it cannot tell whose they are \u2014 they keep their old number:',
    notTouched: 'Your Sold and Want lists are not changed.',
    backupNote: 'A copy of your list is saved first (a tab called \u201c{tab}\u201d in your sheet). You can put everything back for {days} days. This can be done once.',
    go: 'Swap them',
    cancel: 'Cancel',
    stepClaim: 'Getting ready\u2026',
    stepBackup: 'Saving a copy of your list\u2026',
    stepCheck: 'Checking your sheet\u2026',
    stepPhotos: 'Keeping your pictures with their items ({a} of {b})\u2026',
    stepWrite: 'Writing {a} of {b}\u2026',
    done: '\u2713 {n} items swapped. Your inventory numbers are in {name}.',
    doneLook: '{n} to look at: ',
    skipped: '{n} left alone because they changed somewhere else first.',
    nothingLeft: 'Nothing was swapped \u2014 every item had changed somewhere else first. Nothing was written.',
    failed: 'The swap stopped before it finished. Open My Collection to finish it or put it back.',
    retry: 'Could not reach your sheet just now, so nothing was changed. Please try again in a minute.',
    already: 'The swap has already been done for this collection.',
    busyElsewhere: 'The swap is already running on another screen. Nothing was changed here.',
    noBackup: 'Could not save a copy of your list first, so nothing was changed. Please try again.',
    offline: 'Connect to the internet to swap your columns.',
    undoTitle: 'Item # and Inv # were swapped on {date}',
    undoBody: 'If anything looks wrong you can put every item back the way it was.',
    undo: 'Put it back',
    undoAsk: 'Put every swapped item back the way it was before {date}?',
    undoDone: '\u2713 {n} items put back the way they were.',
    undoPartly: '{n} items put back. {m} changes could not be put back because those items were changed or moved since \u2014 nothing of theirs was overwritten. Try again, or fix them by hand.',
    finishDone: '\u2713 The swap is finished: {n} items.',
    finishPartly: '{m} changes could not be finished because those items were changed or moved since \u2014 nothing of theirs was overwritten.',
    undoHide: 'Hide this',
    halfTitle: 'The swap did not finish',
    halfBody: 'It stopped before all {b} changes were written. Finish it, or put back what was written.',
    finish: 'Finish the swap',
  },
};
if (typeof window !== 'undefined') window.RR_SWAP_ONCE = RR_SWAP_ONCE;
// The two tabs the swap makes in his sheet stay the app's OWN tabs for good — also
// after swap-once.js is removed — so they never show as one of his collection sections
// or load as items (the RR_FEATURE_TABS lesson). swap-once.js names them where they
// are born; these two lines keep them registered when that file is gone.
if (typeof rrFeatureTab === 'function') { rrFeatureTab('Before swap'); rrFeatureTab('Swap log'); }   // guarded: a test runs this tail of config.js on its own

// ═══════════════════════════════════════════════════════════════
// 2026-11-03 — PUT ITEMS YOU ALREADY OWN INTO A SET / GROUP
// PLAN_2026-11-03_GROUP_EXISTING.md (Lars Brown's email). Every word of the
// owned-item picker, the set page's Pieces card, and the set flow's "you
// already have one" question lives here. One place.
//   picker   rrOwnedPickerOpen (app-collection.js) — the list of the
//            collector's items to choose from; every copy listed on its own.
//   setPage  the Pieces card on a set's page and its button.
//   setFlow  the question the set walk asks when a piece is already owned.
//   stamp    what rrLinkOwnedToGroup (wizard-save.js) says — done / refused.
// {num} = the item's number; {set} = the set's label; {n} = a count.
const RR_LINK_OWNED = {
  picker: {
    title:    'Which item?',
    sub:      'Pick one of your items. It joins {target} — nothing is re-entered.',
    search:   'Type a number or a word to narrow the list',
    none:     'No items to choose from — everything you own is already in this group, or a piece of one.',
    noMatch:  'Nothing matches that.',
    inSet:    'In {set} — remove it there first',   // another set: not offered
    inGroup:  'Comes with its group ({n} pieces)',   // an engine + its box: all come along
    cond:     'Condition {n}/10',
    cancel:   'Cancel',
    // Which rows are never offered: a piece row (box, carton, sheet) rides with
    // its item and is never picked on its own.
    pieceRe:  /-(BOX|MBOX|IS)$/i,
  },
  setPage: {
    head:     'Pieces',
    empty:    'No pieces are linked to this set yet.',
    button:   'Add a Piece I Already Own',
    tip:      'Put an item that is already in your collection into this set.',
    target:   'this set',
  },
  // The set walk (wizard-save.js launchSetItemWizard): the piece about to be
  // added is already in the collection.
  setFlow: {
    title:    'You already have a {num}',
    sub:      'It is in your collection now. Use that one for this set, or add another copy?',
    use:      'Use the one I have',
    useDesc:  'It joins this set. Nothing is re-entered.',
    add:      'Add another copy',
    addDesc:  'This set gets a second {num}, entered as usual.',
    which:    'Which copy?',
    // 2026-11-08 (setfix — hand-test T-2026-11-04-05): a copy picked with "use
    // the one I have" joins the set only when the set SAVES (saveSet →
    // rrSetLinkUsedOwned, wizard-save.js). Cancelling the walk leaves it as it
    // was. {nums} = the numbers of those copies.
    willJoin:    '\u2713 {num} joins {target} when you finish the set.',
    cancelKeepsOne:  'The {nums} you already had stays in your collection, untouched.',
    cancelKeepsMany: 'The {nums} you already had stay in your collection, untouched.',
    notJoined:   '{nums} did not join the set — open the set and use Add a Piece I Already Own to try again.',
  },
  stamp: {
    done:     '✓ {num} joined {target}.',
    doneMany: '✓ {num} and {n} more joined {target}.',
    already:  '{num} is already in {target}.',
    inSet:    '{num} is in {set} — remove it from that set first.',
    gone:     'That item is no longer in your collection — refresh and try again.',
    noRow:    '{num} was added a moment ago and is still being written — refresh, then try again.',
    refused:  'Nothing was changed.',
    busy:     'Still linking the last one — one moment.',
    target:   'this group',
  },
};
if (typeof window !== 'undefined') window.RR_LINK_OWNED = RR_LINK_OWNED;

// ═══════════════════════════════════════════════════════════════
// 2026-11-08 (setfix — hand-tests T-2026-11-04-05, T-2026-11-05-02): REMOVING
// A SET (browse.js _removeOwnedSet). The question says plainly that the pieces
// stay in the collection, and offers ONE choice about their group link: keep
// them grouped (the default — nothing else changes) or break up the group (the
// app's own Break Up Group, _breakUpGroup). It never offers to remove the
// pieces. After the set goes, its page closes (rrGoToCollectionAfterRemove).
// {set} = the set's name or number; {n} = how many pieces are linked to it.
//   keptKey  the account setting that remembers a catalog set's group the
//            collector chose to keep, so My Collection does not call those
//            pieces an "Unfinished set entry" (_rrAbandonedSetGroups).
const RR_SET_REMOVE = {
  title:      'Remove from collection',
  ask:        'Remove “{set}” from your collection?',
  piecesOne:  'Its 1 piece stays in your collection either way.',
  piecesMany: 'Its {n} pieces stay in your collection either way.',
  noPieces:   'Only the set’s own entry is removed. Nothing else in your collection changes.',
  choose:     'What should happen to the group?',
  keep:       'Keep the pieces grouped',
  keepDesc:   'They stay linked together, as they are now.',
  breakUp:    'Break up the group',
  breakDesc:  'They stay in your collection, no longer linked.',
  ok:         'Remove',
  cancel:     'Cancel',
  removing:   'Removing the set…',
  doneKeep:   '✓ Set removed — its pieces are still in your collection, grouped.',
  doneBreak:  '✓ Set removed — its pieces are still in your collection, no longer grouped.',
  doneAlone:  '✓ Set removed from your collection.',
  breakStuck: '✓ Set removed. {n} of its pieces could not be unlinked — open one and use Break Up Group.',
  // A set made through an item page's "Add Another Item" shares that item's
  // group — said plainly, so "break up" is not a surprise (review finding 4).
  piecesShared: 'This set shares its group with items that were grouped before it — {n} pieces in all. They all stay in your collection either way.',
  breakDescShared: 'Every piece in the group is unlinked — including the items that were grouped before this set.',
  // The account setting (a map {groupId: {k: keptAt, r: retiredAt}}; kept when
  // k > r). Combined on every device meeting (RR_PREF_ALWAYS_UNION), so one
  // device's write never drops another's entry; an entry is retired when its
  // group is broken up or has no pieces left (rrSetKeptPrune, browse.js).
  keptKey:    'rr_set_kept_groups',
};
if (typeof window !== 'undefined') window.RR_SET_REMOVE = RR_SET_REMOVE;
// 2026-11-08 (setfix, review finding 3c): My Collection's "Unfinished set
// entry" notice (browse.js _rrDropAbandonedSet). Its button used to DELETE
// every row carrying the group's ID — which can include a piece you owned
// before the set (an engine joined with "Use the one I have"), and nothing on
// a row says which. It now only unlinks them (the app's Break Up Group); a
// piece you don't want is removed from its own page. {n} = how many.
const RR_SET_LEFTOVER = {
  button:  'Unlink them',
  title:   'Unfinished set entry',
  ask:     'Unlink these {n} items from that unfinished set entry?',
  stays:   'They all stay in your collection. Remove any you don\u2019t want from its own page.',
  ok:      'Unlink them',
  cancel:  'Keep them as they are',
  done:    '\u2713 Unlinked \u2014 {n} items stay in your collection.',
};
if (typeof window !== 'undefined') window.RR_SET_LEFTOVER = RR_SET_LEFTOVER;
// 2026-11-08 (setfix, review 2 finding 1): the set walk's Cancel and a piece
// saved while OFFLINE whose queued add could not be taken back (it may already
// be on its way to the sheet) — it is kept, and said. {nums} = its number(s).
const RR_SET_CANCEL = {
  keptOffline: '{nums} was saved while offline and could not be taken back \u2014 it stays in your collection. Remove it from its own page once it reaches your sheet.',
};
if (typeof window !== 'undefined') window.RR_SET_CANCEL = RR_SET_CANCEL;

// ═══════════════════════════════════════════════════════════════
// v0.9.2031 — A TYPED NUMBER THE CATALOG DOES NOT HOLD (Lars, York, 2026-10-26:
// "I had a RMT 66238 … the list showed 20-"). The Add list matched the typed
// digits ANYWHERE in a number, so the MTH 20-66238 stood in for an RMT 66238
// the catalog lacks — and Next, finding that one "partial", picked it without
// asking. Now: no row IS the typed number → the first row offers the number
// as typed; a row that only CONTAINS it says so, with its maker; and Next
// never picks a contains-match by itself. {num} = the typed number.
const RR_ADD_TYPED = {
  useTyped:    'Use {num} as typed, not in the catalog',
  useTypedSub: 'Saves with the details you enter on the next steps',
  contains:    '{maker} · contains {num}',   // the maker word, then why this row turned up
  zeroTwin:    '{maker} · listed as {num}',  // 2026-11-05: 01511 typed, the catalog's 1511 (PLAN_2026-11-05_LEADING_ZEROS)
};
if (typeof window !== 'undefined') window.RR_ADD_TYPED = RR_ADD_TYPED;

// ═══════════════════════════════════════════════════════════════
// 2026-11-01 — THE ADD SCREEN'S FILTERS REALLY FILTER ([stated] Brad 05:30 CT:
// "i want the filters to actually filter. if there is no 1511 for lionel
// postwar, nothing shows up"; 05:35/05:39/05:41 CT: the maker · era tag on
// every row and the three "nothing found" lines). Every word the collector
// sees for it lives here — never typed in wizard.js / wizard-suggestions.js.
//   {num}     the typed number
//   {filters} the filters that are on, joined with " · " (filterSep)
// "Master Catalog" is the app's own menu name for the catalog.
const RR_ADD_FILTERS = {
  noneFor:     'No {num} found for {filters} in our Master Catalog',
  noneAtAll:   'No item found in our Master Catalog',
  elsewhere:   '{num} is in the Master Catalog under other makers or eras',
  // 2026-11-23 (foundas; customer Bob: picked MTH + Flatcar, typed 30-72264 —
  // it is an MTH Gondola — and got "No item found"; [stated] Brad 16:46 CT "are
  // we going to fix the typ issue", 16:54 CT "yes", 16:55 CT "emergency ship it").
  // When ONE filter is all that hides the number, the box names where it is
  // and offers it in one tap; the button sets that one filter (_wizShowFoundAs).
  //   {where} — "MTH Gondola", "Lionel Prewar Steam Locomotive" (_wizWhereWords)
  foundAs:     '{num} is in the Master Catalog as {where}',
  showItBtn:   'Show it',
  // Next pressed while that line is up: the add stays, and says why.
  foundAsNext: '{num} is in the Master Catalog as {where} — tap “Show it” to pick it, or “Add manually”.',
  whereSep:    ', ',
  // Which filters may be named as "all that hides it". NOT the Maker or the
  // Scale: makers reuse catalog numbers (RMT 66238 vs MTH 20-66238), so a number
  // found only under ANOTHER maker or scale is most likely a different item —
  // it keeps the plain "elsewhere" line (review of 2026-11-23, finding 2).
  foundAsKeys:     ['type', 'road', 'period'],
  // Of those, the ones where Next stays on the step (same maker, scale and
  // era — the same item, filed under another type or road). The era alone
  // only shows the line; Next goes on as before. My Collection only: on the
  // Want list "Add manually" would switch to My Collection (finding 1).
  foundAsStopKeys: ['type', 'road'],
  foundAsStopTabs: ['collection'],
  clearAsk:    'Clear filters?',
  clearBtn:    'Clear filters',
  // 2026-12-19 (addcollect; PLAN_2026-12-19_ADD_FOLLOWS_WHAT_I_COLLECT.md): the
  // Add / Want screen's Manufacturer, Scale and Era lists follow What I Collect
  // (rrAddPrefNarrow, browse.js). When a list was narrowed, its last line brings
  // back every maker / scale — for this add only. showAllValue is the option's
  // value: never a maker or scale name.
  showAllMakers: 'Show all makers…',
  showAllScales: 'Show all scales…',
  showAllValue:  '__rr_show_all__',
  // 2026-12-28 (addcollect2; hand-test T-2026-12-21-02 step 6; [stated] Brad
  // 17:38 AST "item not found in the scales you collect, search the complete
  // master catalog?" → "Yes", plan → 18:22 AST "Yes"): the app loads only the
  // lines What I Collect keeps, so a number from another line was "not found".
  // Now the box offers to look that ONE number up across every other line
  // (rrWholeCatalogLookup, app-data.js) — never loaded at start-up. {num} = the
  // typed number.
  wholeAsk:    'Not in the scales you collect — search the complete Master Catalog?',
  wholeBtn:    'Search the complete catalog',
  wholeBusy:   'Searching…',
  wholeNone:   '{num} is not in the complete Master Catalog either',
  wholeFail:   'Could not search the complete catalog — check your connection and try again',
  wholeMore:   'Not it? Search the complete catalog',
  wholeNoMore: 'Nothing more for {num} in the complete Master Catalog',
  wholeCap:    40,   // the most rows one search brings back
  wholeCapped: 'More than {n} in the complete Master Catalog — pick a Manufacturer to narrow it',
  wholePartial: 'Some catalogs could not be searched just now — try again',
  wholeLoading: 'Loading that catalog…',
  wholeLoadFail: 'Could not load that catalog — check your connection and try again',
  manualAsk:   'Add manually?',
  manualBtn:   'Add manually',
  // 2026-11-15 (unknownnum; problem report #34): a number the catalog does not
  // know is never saved blind (no type, the era of whatever view was open).
  // The add asks who made it and what it is (wizard-steps.js addMaker, addType)
  // and saves it under era "Manual" (wizard-save.js _rrAddNoRowItem).
  unknownLine: 'Not in our Master Catalog — the next steps ask who made it and what it is',
  filterSep:   ' · ',
  // The maker · era tag (rrRowTagWords, wizard-suggestions.js): the maker word,
  // this separator, then the era word — or, for a Modern maker other than
  // Lionel, the scale (and the rail, where the row has one).
  tagSep:      ' · ',
  eraWords:    { prewar: 'Prewar', postwar: 'Postwar', modern: 'Modern' },
  // the Era filter's own names, for the "No 1511 found for Lionel · Postwar" line
  eraFilterWords: { prewar: 'Pre-War', postwar: 'Postwar', modern: 'Modern' },
  // 2026-11-01 (Lars typed the set 1467W in the item box and got nowhere;
  // [stated] Brad 16:11 / 16:12 / 16:25 CT): a Lionel Postwar SET number in
  // the item box. Its row in the list carries this tag beside the maker · era
  // tag, then the set's name · year(s) · piece count. {n} = a count.
  setTag:      'SET',
  setPieces:   '{n} pieces',
  setPieceOne: '1 piece',
  setVersions: '{n} versions',
  // nothing fits the filters, but the typed number IS a Lionel Postwar set
  // 2026-11-15 (prewarsets): {era} = the set's own catalog, from setEraWords —
  // a set list is kept per era, and the line names the one this set is on.
  setEraWords: { pw: 'Lionel Postwar', prewar: 'Lionel Pre-War' },
  setAsk:      '{num} is a {era} set — add it as a set?',
  setBtn:      'Add as a set',
  // at most this many set rows join the list for a short number ("1" → 1000s)
  setRowsMax:  12,
  // 2026-11-11 (WAITING item from hand-test T-2026-11-01-08; [stated] Brad
  // 06:42 CT "yes"): the typed number IS a Lionel Postwar set — the green line
  // under the box names the set, not its box ("Found: Paper") or its old
  // catalog copy. {num} = the set number; the set's own details follow.
  setFound:    '{era} set {num}',
};
// 2026-12-21 (addresume): an unfinished add survives the app starting over.
// Customer Ralph (report #85): his phone closed the app while the camera was
// open and the item he was adding was lost. The Add window keeps its answers on
// the device as it goes (wizard.js rrAddDraftSave) and offers them back after a
// restart. [stated] Brad 2026-12-21 15:04 CT "Yes and then emergency ship it".
const RR_ADD_RESUME = {
  key: 'rr_add_draft',            // localStorage, this device only; carries the account it belongs to
  days: 7,                        // a kept add older than this goes quietly
  maxChars: 400000,               // never keep more than this (pictures are links, not the pictures)
  tabs: ['collection', 'want', 'set'],   // which adds are kept (set: setresume, 2026-12-21)
  title:  'Finish adding?',
  ask:    'You were adding {item} when the app closed. Finish adding it?',
  anItem: 'an item',
  ok:     'Finish it',
  cancel: 'Throw it away',
  lastPic: 'The last picture didn\u2019t come through \u2014 please take it again.',
  // 2026-12-21 (setresume; [stated] Brad 18:30 ET "Yes"): a set part-way through.
  // {set} = "set 2124W" or the collector's own set name; {n} of {total} = the piece.
  setNamed:   'set {num}',
  aSet:       'a set',
  askSet:     'You were adding {set} when the app closed. Finish adding it?',
  askSetPart: 'You were adding {set} when the app closed \u2014 piece {n} of {total}. The pieces you already saved are safe in your collection either way. Finish adding the rest?',
  askSetLast: 'You were finishing {set} when the app closed. Its pieces are saved; only the set\u2019s own last questions are left. Finish it?',
  stop:       'Stop here',
  checking:   'Checking your collection\u2026',
  cantCheck:  'Your set is still kept, but your collection couldn\u2019t be checked just now. You\u2019ll be asked again in a minute.',
  caught:     'Already saved before the app closed: {nums}. Please check its box and details on its own page.',
  setDone:    'Good news \u2014 {set} was already saved before the app closed.',
  itemDone:   'Good news \u2014 {item} was already saved before the app closed.',
};
if (typeof window !== 'undefined') window.RR_ADD_RESUME = RR_ADD_RESUME;
// The words for a set's own catalog ("Lionel Postwar", "Lionel Pre-War") and
// the two lines that name it. ONE reader of setEraWords.
function rrSetEraWords(era) {
  var w = RR_ADD_FILTERS.setEraWords || {};
  return String(w[String(era || 'pw')] || w.pw || '');
}
function rrSetLine(key, num, era) {
  return String(RR_ADD_FILTERS[key] || '{num}').replace('{era}', rrSetEraWords(era)).replace('{num}', String(num == null ? '' : num));
}
if (typeof window !== 'undefined') { window.rrSetEraWords = rrSetEraWords; window.rrSetLine = rrSetLine; }
if (typeof window !== 'undefined') window.RR_ADD_FILTERS = RR_ADD_FILTERS;
// 2026-11-24 (dashmaker; PLAN_2026-11-24_DASH_AND_INDUSTRIAL_RAIL Part A2) — the
// catalogs whose numbers carry a ROAD-NUMBER ending: Atlas writes 6502-1 / 6502-2
// on its boxes for the road numbers of its item 6502, and its archive (and our
// catalog) often lists only 6502. Only rows of these catalogs answer a typed
// 6502-2 with their 6502 (rrNumLooseTwin, app.js). Everywhere else a dash ending
// is a DIFFERENT thing (Lionel 175-50 Extra Rocket, 6456-50; parts 1001-12;
// MTH -2 = 2-rail), so it never reaches the bare number. ONE list, here.
const RR_ROAD_NUMBER_ENDING_ERAS = ['atlas', 'atlas_ho', 'atlas_n', 'atlas_z'];
if (typeof window !== 'undefined') window.RR_ROAD_NUMBER_ENDING_ERAS = RR_ROAD_NUMBER_ENDING_ERAS;
// 2026-11-25 (oldnumbers; [stated] Brad 09:32 CT "yes") — the catalogs that take a
// maker's OTHER way of writing a number (rrNumOldSpellingTwin, app.js), one list
// per rule. A fallback only: asked when nothing answers to the number as written.
//   zeroEnding — MTH ends its numbers in ONE digit (30-1906-1); people write
//                30-1906-01. Measured on the live catalog 2026-11-25: no MTH tab
//                holds a number both ways. NOT K-Line (K2625-01 and K2625-1 are
//                two items) and NOT the parts tabs (Lionel Parts 2367-055 / 2367-55,
//                38 such pairs; Train Tender 9).
//   railKing   — MTH's 1990s RailKing numbers: RK-2005LP is today's 30-2005-1
//                (LP = with Proto-Sound = -1, L = horn / whistle = -0). RailKing is
//                O gauge, so the MTH O catalog only.
// ONE list, here.
const RR_OLD_NUMBER_ERAS = {
  zeroEnding: ['mth_o', 'mth_ho', 'mth_s', 'mth_tinplate', 'mth_g'],
  railKing: ['mth_o'],
};
if (typeof window !== 'undefined') window.RR_OLD_NUMBER_ERAS = RR_OLD_NUMBER_ERAS;
// 2026-12-22 (numforms; [stated] Brad 18:46 ET "Yes", PLAN_2026-12-22_NUMBER_FORMS_IMPORT_COMMUNITY)
// — the catalogs that take a maker's SHORT way of writing a number (rrNumShortFormTwin,
// app.js), one list per rule. A fallback only, and an offer: the collector chooses.
//   kPrefix       — K-Line numbers typed without their K (648202 = K648202). K-Line only:
//                   a "K" in front means nothing on any other catalog.
//   mtSpaced      — Micro-Trains' 5-digit numbers (20350 = 020 00 350; measured 2026-12-22:
//                   8 of 8 community items found that way, descriptions agreeing).
//   versionEnding — MTH's one-digit endings (-0 horn, -1 Proto-Sound, -3 Proto 3) are
//                   versions of ONE item, so 30-20403 is the catalog's 30-20403-1. NOT
//                   Lionel (175-50, 6456-50 are other items) and NOT Atlas (its endings
//                   are road numbers — RR_ROAD_NUMBER_ENDING_ERAS runs the other way).
// ONE list, here.
const RR_NUM_SHORT_FORM_ERAS = {
  kPrefix: ['kline'],
  mtSpaced: ['microtrains_n'],
  versionEnding: ['mth_o', 'mth_ho', 'mth_s', 'mth_tinplate', 'mth_g'],
};
if (typeof window !== 'undefined') window.RR_NUM_SHORT_FORM_ERAS = RR_NUM_SHORT_FORM_ERAS;
// 2026-11-24 (weavercr; PLAN_2026-11-24_WEAVER_CUSTOM_RUN_ROAD_NUMBERS, [stated]
// Brad 19:07 CT "Yes") — THE CAR THAT HAS NO CATALOG NUMBER. Weaver gave its
// custom runs (cars made for a shop or club) no number of its own: the Item
// Number cell says CUSTOM RUN and the number painted on the car — the one the
// collector has in hand (Bob's Norfolk Southern Centerflow 311202) — is the
// row's Variation. 2,524 such rows hold a number (2,311 different ones). The
// rule that reads this is rrNumCarTwin (app.js); ONE list of catalogs and ONE
// spelling of "no number", here.
//   eras      — the catalogs that file a car this way
//   noNumber  — the Item Number cell that means "this car has no number"
//   tag       — the label on the Add list's row, beside its maker tag
//   madeFor   — added after the details when the row names who ordered the run
const RR_CUSTOM_RUN = {
  eras:     ['weaver'],
  noNumber: /^CUSTOM\s*RUN$/i,
  tag:      'Custom run · No. on the car',
  madeFor:  'made for {who}',
};
if (typeof window !== 'undefined') window.RR_CUSTOM_RUN = RR_CUSTOM_RUN;

// ── 2026-11-03 — YOUR OWN SET (PLAN_2026-11-03_OWN_SETS) ──────────────────────
// [stated] Brad 16:46 CT: "the ability for users to add their own unlisted sets
// to My Sets is a real gap" → 17:04 CT "Yes" to the plan; 21:59 CT "yes" to
// finishing it on top of v0.9.2105. The set catalog is Lionel Postwar only, so
// every other set is the collector's own. Words the collector sees, here.
//   mark — the start of the My Sets row's Set ID cell (column H) that says the
//          set is the collector's own (v0.9.2105 writes 'OWN-SET'), so it is
//          never matched to a catalog set by its number.
const RR_OWN_SETS = {
  continueBtn:  'My set isn\u2019t listed \u2014 continue with {n} item{s} \u2192',
  listTag:      'Your set',
  noItems:      'No items saved with this set yet',
  mark:         'OWN',
  // 2026-11-08 (mysets — hand-test T-2026-11-04-03 FAILED: "no screen in the
  // app shows the My Sets list"). My Collection's door to the list of the sets
  // you own, the list's heading, its way back, and the mark on a catalog set
  // you own. {n} = how many sets the list shows.
  // 2026-11-22 (mysetsfilter — [stated] Brad: "why is sets separated like
  // that, that should just be a filter not its own thing" → "what about
  // under collections"): the title-row button is GONE. The door is now a
  // line in the Type list's "My Collection" section (browse.js
  // _openLevelPicker), beside Catalogs (all) and Paper Items. typeLine is
  // its words (the count is added the way every Type line gets one) and the
  // Type pill's words while the list is on screen; typeHead is the
  // section's heading when no paper or catalog line put one there; typeId
  // is the picker's value for it — never a Type a row can carry.
  typeLine:     'Sets',
  typeHead:     'My Collection',
  typeId:       '__rr_my_sets__',
  myTitle:      'My Sets',
  back:         '← Back to My Collection',
  pageBack:     'Back to My Sets',   // a set's page, opened from My Sets (app-collection.js)
  ownedTag:     '✓ Owned',
  empty:        'No sets in your collection yet',
};
if (typeof window !== 'undefined') window.RR_OWN_SETS = RR_OWN_SETS;
// Is this My Sets row the collector's own set? Its Set ID (column H) says so.
function rrMySetIsOwn(ms) {
  return !!(ms && String(ms.setId || '').indexOf(RR_OWN_SETS.mark + '-') === 0);
}
if (typeof window !== 'undefined') window.rrMySetIsOwn = rrMySetIsOwn;

// ═══════════════════════════════════════════════════════════════
// v0.9.2032 — WHAT IS A PHONE (Bob, York, 2026-10-26: "I have to alternate my
// phone from vertical to horizontal … then move to the next screen"). The app
// decided phone-or-computer by WIDTH alone, in 26 places; an iPhone on its
// side is 844 wide, so it got the computer layout squeezed into 330 px of
// height — sidebar, tall header, clipped buttons, content below the fold.
// ONE definition now: narrow, OR short with a touch screen. The stylesheet's
// phone rules carry the same two clauses (app.css: `@media (max-width: 640px),
// (max-height: 500px) and (pointer: coarse)` — the numbers below, and a scan in
// iphone_2032_tests fails on any phone rule written another way). Every JS
// decision asks rrIsPhone(); never `innerWidth <= 640` again.
const RR_PHONE = { maxWidth: 640, shortHeight: 500 };
// v0.9.2043: the word on the photo while a crop is being saved to Drive
// (Brad: "a rotate arrow with the word 'updating' in the top right of the picture").
const RR_PHOTO_UPDATING_LABEL = 'Updating\u2026';
// 2026-11-29 (cropnohang, Bob's Android report "Just said loading picture.
// Never came up."): what the crop screen says when a picture will not open,
// instead of "Loading photo\u2026" forever. photo-crop.js _showCantOpen / _fail.
const RR_CROP_CANT_OPEN = {
  text: 'This photo can\u2019t be opened for cropping on this device.',
  slowText: 'This photo is taking too long to open.',
  sub: 'Your photo has not been changed.',
  close: 'Close',
  fallbackHint: 'Showing the current photo \u2014 the original could not be opened',
};
// \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
// v0.9.2053 \u2014 THE PHOTO INBOX \u2192 ADD SCREEN ROAD (Mike, mkcaruso, 2026-10-29,
// iPhone, MTH 20-20169-3; AUDIT_2026-10-29_MIKE_INBOX_ADD.md). Every word and
// number the eight fixes need, in one place.
//
// (1) The reader only GUESSED the number: the card's box is empty and the guess
//     is a chip. The big Add button used to take the no-number road silently
//     (an empty Add screen talking about paper and mock-ups). It asks now.
//     {num} is filled in with the guess.
const RR_INBOX_GUESS = {
  title: 'Add it as {num}?',
  ask: 'The photo reader thinks this is {num}, but it isn\u2019t sure.\nCheck the number on your item.',
  yes: 'Yes, it\u2019s {num}',
  no: 'It\u2019s something else',
  manyTitle: 'Which number is it?',
  many: 'The photo reader found more than one possible number. Tap the one on your item, or add it with no number.',
  manyYes: 'Add with no number',
  manyNo: 'Go back',
  cardLine: 'The photo reader isn\u2019t sure of the number \u2014 check it against your item, then tap \u201cuse this\u201d or type it below.'
};
// (2) A hold an Add screen puts on its photos says WHICH opening of the app
//     made it and keeps a "still here" mark fresh while the screen is open. A
//     hold from an earlier opening whose mark has gone quiet longer than this
//     is let go at once (the iPhone restarted the app mid-add).
const RR_ADD_HOLD_BEAT_MS = 60 * 1000;          // how often an open Add screen refreshes its mark
const RR_ADD_HOLD_QUIET_MS = 3 * 60 * 1000;     // a mark this quiet, from another opening, is gone
// (5) What an add from the inbox carries, kept through an Item Type change and
//     handed over by the inbox \u2014 ONE list, read by both.
const RR_INBOX_CARRY_KEYS = ['_addPhotoDriveId', '_addPhotoDriveIds', '_addPhotoViews', '_addPhotoRoles', '_addPhotoKind',
  '_fromInbox', '_pinStagedNum', '_pinSetStagedNums', '_pinSetStagedFiles', '_alsoListForSale', '_noNumberEntry',
  // photoidfix 2026-11-11: Photo ID's picture (and "Add a picture first") rides an Item Type switch too
  '_idItemPhotoFile', '_picFirst', '_biBoxPhotoFile'];
// (7) An add from the inbox whose number is not in the catalog YET because the
//     full catalog is still loading waits this long for it, then says so.
const RR_CATALOG_WAIT_MS = 20 * 1000;
const RR_CATALOG_WAIT_TEXT = {
  waiting: 'Looking it up in the catalog\u2026',
  gaveUp: 'The catalog didn\u2019t finish loading \u2014 enter {num} by hand, or close this and try again in a moment.'
};
function rrIsPhone() {
  try {
    if (window.innerWidth <= RR_PHONE.maxWidth) return true;
    return window.innerHeight <= RR_PHONE.shortHeight
      && !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  } catch (e) { return false; }
}
// 2026-11-25 (phonechecks): the same ONE definition, spelled as a media query,
// for the few places that write a <style> from JS (contacts.js's card thumb).
// It is app.css's phone rule, word for word, built from the numbers above — a
// script never types "(max-width:640px)" for a phone again (iphone_2032 D3).
function rrPhoneMedia() {
  return '(max-width: ' + RR_PHONE.maxWidth + 'px), (max-height: ' + RR_PHONE.shortHeight + 'px) and (pointer: coarse)';
}
if (typeof window !== 'undefined') { window.RR_PHONE = RR_PHONE; window.rrIsPhone = rrIsPhone; window.rrPhoneMedia = rrPhoneMedia; }

// ── 2026-11-08 (R7 listlayout, Brad's iPad want list): a TABLET is a touch
// screen wider than a phone — an iPad (upright AND sideways) or an Android
// tablet. Primary pointer coarse, or iPadOS's desktop-looking Safari ("Macintosh"
// + a touch screen). A Windows touch laptop's main pointer is the mouse, so it
// stays a computer. THE one test — the list layout (app-pages.js rrListAsCards)
// and the folding menu (app-setup.js rrMenuFoldSync) both ask it.
function rrIsTablet() {
  try {
    if (rrIsPhone()) return false;
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
    var n = window.navigator || {};
    return (n.maxTouchPoints || 0) > 1 && /Macintosh/.test(n.userAgent || '');
  } catch (e) { return false; }
}
// ── 2026-12-05 (giftbob): IS THIS A PHONE OR TABLET (the DEVICE, not the window)?
// rrIsPhone / rrIsTablet above answer "how should the page be LAID OUT" — a
// narrow laptop window counts as a phone there, and a Windows touchscreen as a
// tablet. Sending a text or opening the mail app needs the DEVICE: a phone or
// tablet has its own Messages and mail app; a computer does not (customer Bob,
// Windows: the share box offered his phone and nothing ever arrived). THE one
// test — the gift list's Text (gift-list.js) and Contact's Send an Email
// (app-pages.js rrContactEmail) both ask it.
function rrIsHandheld() {
  try {
    var n = window.navigator || {};
    if (n.userAgentData && typeof n.userAgentData.mobile === 'boolean' && n.userAgentData.mobile) return true;
    var ua = String(n.userAgent || '');
    if (/iPhone|iPad|iPod|Android/i.test(ua)) return true;
    return (n.maxTouchPoints || 0) > 1 && /Macintosh/.test(ua);   // iPadOS's desktop-looking Safari
  } catch (e) { return false; }
}
if (typeof window !== 'undefined') window.rrIsHandheld = rrIsHandheld;
// The words and sizes of THE list layout (Want/Upgrade, For Sale, Parts Needed —
// app-pages.js "THE LIST LAYOUT"). gotIt is the ONE name for "I bought it" on
// every list (it replaced "+ Collection" and "Bought it"). tapMin is Apple's
// finger size in CSS px — every card button is at least this tall.
const RR_LIST_LAYOUT = {
  gotIt: '✓ Got It',
  more: '⋯',
  moreWords: 'More choices',
  cancel: 'Cancel',
  viewMine: '📷 View Mine',
  ebay: 'eBay',
  search: 'Search',
  remove: 'Remove',
  markSold: 'Mark as Sold',
  share: 'Share',
  unlist: 'Take off the For Sale list',
  removeColl: 'Remove from collection',
  edit: 'Edit',
  menuWords: 'Menu',
  narrowNote: 'This window is too narrow for the full table, so your items show as cards.',
  editCols: '\u270e Edit columns',
  tapMin: 44
};
if (typeof window !== 'undefined') { window.rrIsTablet = rrIsTablet; window.RR_LIST_LAYOUT = RR_LIST_LAYOUT; }

// ── v0.9.2044 (known-problems sweep, B10): ONE "today", in the person's own
// time. Working it out as toISOString's first ten letters gives today in
// LONDON — after
// 7 PM Central (6 PM in winter) it is already tomorrow there, so an item
// added in the evening saved a Date Added of tomorrow, and the same for Date
// Sold, Date Listed, parts, chores and contacts (47 places). Every "today"
// the app writes or shows comes from here; tests/sweep_saves_2044_tests.js
// fails on any other way of working it out. A day key that must follow
// London on purpose carries the marker  rr-utc-day  and says why.
// `d` (optional) — a Date to read instead of now, still in local time.
function rrToday(d) {
  var t = (d && typeof d.getFullYear === 'function' && !isNaN(d.getTime())) ? d : new Date();
  var p = function (n) { return (n < 10 ? '0' : '') + n; };
  return t.getFullYear() + '-' + p(t.getMonth() + 1) + '-' + p(t.getDate());
}
if (typeof window !== 'undefined') window.rrToday = rrToday;

// ── 2026-11-27 (nonumlabel — [stated] Brad 08:51 CT sent Bob's share card
// "No. Amtrak" → 08:52 CT "yes" to planning → 09:19 CT "yes" go): a piece
// entered by hand with NO item number keeps its NAME in the number slot
// (Session 166 — the member's own Custom Name, or maker · road · type · #road
// number). THE one rule for "this number slot holds a name": a space in it
// (the Session 168 rule — a real catalog number never has one), or the
// copy's own Custom Name IS what the slot holds. Given a copy (pd) that
// carries a customName field, that copy decides; given nothing (or a catalog
// row), the member's own copies of that slot decide — a name only when every
// copy holding it says so (a typed real number "6464-100" stays a number).
// rrNumLabel is the ONE way to write "No. 2343" for something a member owns:
// a name is written as itself, never "No. Amtrak". The "NO #" tag (browse.js
// _noNumTag) asks the same rule. tests/no_number_label_tests.js.
function rrNoNumberName(num, pd) {
  var v = String(num == null ? '' : num).trim();
  if (!v) return false;
  // 2026-12-01 (nonumspace, customer Tony): a space alone no longer makes a name. Real maker
  // numbers carry one — "21362 (Ser A1499)", "AC100 (Ser 1441)", "R36 *". A value with a space
  // is a name when it is the app's own made-up name (maker · road · type) or its first word
  // holds no digit ("Amtrak Genesis"); one that STARTS like a number goes on to the copy checks
  // below, so a typed Custom Name such as "4-6-2 Pacific" is still a name.
  // A first word that is a plain ordinal ("3rd Rail", the O-scale maker, saved alone as the
  // made-up name) is a name too. When nothing can be asked — no copy with a Custom Name field
  // and no owned copy holding this slot (a Sold row, a share card, a removed item's service
  // history) — a spaced value keeps the old answer, "name", UNLESS the catalog holds that exact
  // number: the master has ~28,700 spaced ones (Atlas HO/N/Z "10 004 627", Micro-Trains
  // "020 00 000"). That is an existence check on the catalog's own exact index, never a lookup
  // that picks a row.
  var spaced = v.indexOf(' ') !== -1;
  var nothingToAsk = function () {
    if (!spaced) return false;
    try {
      var MB = (typeof state !== 'undefined' && state && state.masterByItem) || null;
      if (MB && typeof MB.has === 'function' && MB.has(v)) return false;
    } catch (eMB) {}
    return true;
  };
  if (spaced) {
    if (v.indexOf('·') !== -1) return true;
    var w0 = v.split(/\s+/)[0];
    if (!/\d/.test(w0)) return true;
    if (/^\d+(st|nd|rd|th)$/i.test(w0)) return true;
  }
  if (pd && typeof pd === 'object' && pd.customName !== undefined && pd.customName !== null) {
    var cn = String(pd.customName).trim();
    return !!cn && cn === v;
  }
  try {
    var P = (typeof state !== 'undefined' && state && state.personalData) || null;
    if (!P) return nothingToAsk();
    var named = false, numbered = false;
    for (var k in P) {
      if (!Object.prototype.hasOwnProperty.call(P, k)) continue;
      var p = P[k];
      if (!p || String(p.itemNum == null ? '' : p.itemNum).trim() !== v) continue;
      var c = String(p.customName == null ? '' : p.customName).trim();
      if (c && c === v) named = true; else numbered = true;
    }
    if (!named && !numbered) return nothingToAsk();
    return named && !numbered;
  } catch (e) { return nothingToAsk(); }
}
function rrNumLabel(num, pd) {
  var v = String(num == null ? '' : num);
  return rrNoNumberName(v, pd) ? v : 'No. ' + v;
}
if (typeof window !== 'undefined') { window.rrNoNumberName = rrNoNumberName; window.rrNumLabel = rrNumLabel; }

// ── v0.9.2073 (known-problems sweep, A8): THE one way a 📅 button opens its
// date box's calendar. input.showPicker() does not exist on iPhones before
// iOS 16.4 (nor in older desktop browsers) — calling it threw, and the 📅
// did nothing. Where it exists it is used; where it is missing or refused,
// the date box is focused and clicked, which is how an older iPhone opens its
// date wheel (still inside the tap, so Safari allows it).
// tests/date_button_2073_tests.js fails on any other call to showPicker.
function rrOpenDatePicker(elOrId) {
  var el = (typeof elOrId === 'string') ? (typeof document !== 'undefined' && document.getElementById(elOrId)) : elOrId;
  if (!el) return false;
  try { if (typeof el.showPicker === 'function') { el.showPicker(); return true; } } catch (e) {}
  try { el.focus(); } catch (e) {}
  try { el.click(); } catch (e) {}
  return false;
}
if (typeof window !== 'undefined') window.rrOpenDatePicker = rrOpenDatePicker;

// ═══════════════════════════════════════════════════════════════
// 2026-11-01 — THE CAMERA, AND WHY IT WON'T START ([stated] Brad 20:29 CT, his
// iPad: "Camera unavailable — use Photo from gallery" — it was Safari's camera
// permission for the site, which the words never said; plan
// PLAN_2026-11-01_APPLE_SCREENS.md).
// ONE starter for every camera in the app (the scanner in barcode.js, Scan to
// Shelve): rrStartCamera(constraints) resolves with the camera, or rejects with
// { reason, words } — the browser's reason turned into plain words with the
// fix, from RR_CAMERA.words — and writes ONE diary line (rrSyncLog 'camera',
// the reason name only) so a Report a problem shows it.
// boxMin: the scanner's camera picture gives up height so its buttons stay on
// the screen (barcode.js _biFitBox MEASURES how far the box runs past the
// window and takes exactly that off the picture) — but never below this many
// pixels. tests/apple_screens_tests.js.
const RR_CAMERA = {
  boxMin: 150,
  words: {
    // permission off — the words follow the device, because the fix is in a different place
    deniedApple:   'The camera is turned off for therailroster.com. On an iPhone or iPad: tap aA at the left of the address bar → Website Settings → Camera → Allow, then try again. (If that is already Allow, check Settings → Safari → Camera.) Or use “Photo from gallery”.',
    deniedAndroid: 'The camera is turned off for therailroster.com. Tap the icon at the left of the address bar → Permissions → Camera → Allow, then try again. Or use “Photo from gallery”.',
    denied:        'The camera is turned off for this site in your browser’s settings. Allow the camera for therailroster.com and try again, or use “Photo from gallery”.',
    busy:          'Another app is using the camera — close it and try again, or use “Photo from gallery”.',
    none:          'No camera was found on this device — use “Photo from gallery”.',
    other:         'Camera unavailable — use “Photo from gallery”.',
  },
  // the browser's error name → the reason
  reasons: {
    NotAllowedError: 'denied', PermissionDeniedError: 'denied', SecurityError: 'denied',
    NotReadableError: 'busy', TrackStartError: 'busy', AbortError: 'busy',
    NotFoundError: 'none', DevicesNotFoundError: 'none', OverconstrainedError: 'none', ConstraintNotSatisfiedError: 'none',
  },
};
function rrCameraWhy(err) {
  var name = String((err && err.name) || '');
  var reason = RR_CAMERA.reasons[name] || (name === 'NoCamera' ? 'none' : 'other');
  var w = RR_CAMERA.words, key = reason;
  if (reason === 'denied') {
    var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    var apple = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1);
    key = apple ? 'deniedApple' : (/Android/i.test(ua) ? 'deniedAndroid' : 'denied');
  }
  return { reason: reason, name: name || 'unknown', words: w[key] || w.other };
}
function rrStartCamera(constraints) {
  var md = (typeof navigator !== 'undefined') && navigator.mediaDevices;
  var fail = function (err) {
    var why = rrCameraWhy(err);
    try { if (typeof window.rrSyncLog === 'function') window.rrSyncLog('camera', why.reason + ' (' + why.name + ')'); } catch (e) {}
    return Promise.reject(why);
  };
  if (!md || typeof md.getUserMedia !== 'function') return fail({ name: 'NoCamera' });
  var p;
  try { p = md.getUserMedia(constraints); } catch (e) { return fail(e); }
  return Promise.resolve(p).then(null, fail);
}
if (typeof window !== 'undefined') { window.RR_CAMERA = RR_CAMERA; window.rrCameraWhy = rrCameraWhy; window.rrStartCamera = rrStartCamera; }

// ═══════════════════════════════════════════════════════════════
// 2026-11-01 — PASTE A COPIED PICTURE ([stated] Brad 20:58 CT: "is there a way
// we can paste directly into a photo slot when adding a picture instead of
// downloading it … i would screen shot a picture, then … hit paste?"; plan
// PLAN_2026-11-01_PASTE_PICTURE.md). Worded for ANY picture ([stated] Brad
// v0.9.1973: never "copy the maker's"). tests/paste_picture_tests.js.
//   rrPastePicture()      the ONE clipboard reader — after a tap; resolves a
//                         File (pasted-<time>.png) or rejects { reason, words }
//                         and writes ONE diary line (rrSyncLog 'paste').
//   rrPicFromEvent(e)     the ONE way a Ctrl+V / ⌘V picture is taken out of a
//                         paste event (every paste listener uses it).
//   rrPasteInto(input)    the 📋 button: the picture goes into that chooser's
//                         own file box, so it takes EXACTLY the road an
//                         uploaded picture takes (its own change handler).
//   rrPasteBtn(id, css)   the button, one look, one set of words.
//   RR_PASTE.inputs       the choosers Ctrl+V reaches when nothing else claims
//                         the paste — first open one wins (pop-ups before the
//                         Photo Inbox page). The Add screen's photo step, the
//                         Inbox review card and the logo editor keep their own.
// ═══════════════════════════════════════════════════════════════
const RR_PASTE = {
  icon: '📋',
  label: 'Paste a copied picture',
  short: 'Paste',
  words: {
    none:        'There’s no picture copied. Take a screenshot or copy a picture, then press Paste.',
    deniedApple: 'The picture wasn’t let in. Press Paste again and tap the small “Paste” bubble that appears.',
    denied:      'Your browser blocked reading the picture you copied. Click the icon at the left of the address bar → Site settings → Clipboard → Allow, then press Paste again — or press Ctrl+V (⌘V on a Mac).',
    unsupported: 'This browser can’t paste a picture with a button — press Ctrl+V (⌘V on a Mac) instead, or choose the picture from your files.',
    other:       'The picture couldn’t be pasted — press Ctrl+V (⌘V on a Mac), or choose the picture from your files.',
  },
  reasons: { NotAllowedError: 'denied', SecurityError: 'denied', NoPicture: 'none', DataError: 'none', NotFoundError: 'none', Unsupported: 'unsupported' },
  // Ctrl+V reaches these file boxes (first one on screen wins) — every picture
  // chooser that has no paste of its own. Each one also has rrPasteBtn.
  inputs: ['id-file-gallery', 'bi-file', 'err-shots', '_part-photo-input', 'binf-photo', 'ct-card-gallery', 'ct-person-file', 'rrlc-file', 'bcd-photo-file', 'pin-file-input'],
  // while one of these is on screen, ITS own picture paste runs instead (the Add
  // screen's photo step → the slots; the Inbox review card → reads the snip; the
  // logo editor → the armed tile)
  ownPaste: '#wizard-modal.open #wizard-body .photo-drop-zone, #pin-review-ov, #rrap',
  // a pop-up of a chooser's own (the Inbox's "Add photos from…") still lets it take the paste
  alsoOver: { 'pin-file-input': '#pin-src-ov' },
};
function _rrPasteApple() {
  var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1) || (/Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua));
}
function rrPasteWhy(err) {
  var name = String((err && err.name) || '');
  var reason = RR_PASTE.reasons[name] || 'other';
  var key = reason === 'denied' ? (_rrPasteApple() ? 'deniedApple' : 'denied') : reason;
  return { reason: reason, name: name || 'unknown', words: RR_PASTE.words[key] || RR_PASTE.words.other };
}
function rrPictureFile(blob, type) {
  type = type || (blob && blob.type) || 'image/png';
  var ext = (String(type).split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/[^a-z0-9]/gi, '') || 'png';
  try { return new File([blob], 'pasted-' + Date.now() + '.' + ext, { type: type }); }
  catch (e) { try { blob.name = 'pasted-' + Date.now() + '.' + ext; } catch (e2) {} return blob; }
}
function rrPicFromEvent(e) {
  var cd = e && e.clipboardData; if (!cd) return null;
  var items = cd.items || [];
  for (var i = 0; i < items.length; i++) {
    if (items[i] && items[i].kind === 'file' && items[i].type && items[i].type.indexOf('image/') === 0) {
      var f = items[i].getAsFile();
      if (f) return (!f.name || /^image\.[a-z]+$/i.test(f.name)) ? rrPictureFile(f, f.type) : f;
    }
  }
  if (cd.files && cd.files.length && /^image\//.test(cd.files[0].type || '')) return cd.files[0];
  return null;
}
function rrPastePicture() {
  var fail = function (err) {
    var why = rrPasteWhy(err);
    try { if (typeof window.rrSyncLog === 'function') window.rrSyncLog('paste', why.reason + ' (' + why.name + ')'); } catch (e) {}
    return Promise.reject(why);
  };
  var cb = (typeof navigator !== 'undefined') && navigator.clipboard;
  if (!cb || typeof cb.read !== 'function') return fail({ name: 'Unsupported' });
  var p;
  try { p = cb.read(); } catch (e) { return fail(e); }
  return Promise.resolve(p).then(function (items) {
    var it = null, type = '';
    for (var i = 0; items && i < items.length && !it; i++) {
      var ts = (items[i] && items[i].types) || [];
      for (var j = 0; j < ts.length; j++) { if (/^image\//.test(ts[j])) { it = items[i]; type = ts[j]; break; } }
    }
    if (!it) return fail({ name: 'NoPicture' });
    return Promise.resolve(it.getType(type)).then(function (b) { return rrPictureFile(b, type); }, fail);
  }, fail);
}
// the picture into a chooser's own file box → its own change handler runs
function rrFeedInput(inp, file) {
  var dt = new DataTransfer();
  if (inp.multiple && inp.files) for (var i = 0; i < inp.files.length; i++) dt.items.add(inp.files[i]);
  dt.items.add(file);
  inp.files = dt.files;
  inp.dispatchEvent(new Event('change', { bubbles: true }));
}
function rrPasteInto(target, onFile) {
  var inp = typeof target === 'string' ? document.getElementById(target) : target;
  return rrPastePicture().then(function (f) {
    if (typeof onFile === 'function') { onFile(f); return f; }
    if (!inp) throw { words: RR_PASTE.words.other };
    try { rrFeedInput(inp, f); } catch (e) { throw rrPasteWhy({ name: 'Unsupported' }); }
    return f;
  }).then(null, function (why) {
    try { if (typeof showToast === 'function') showToast((why && why.words) || RR_PASTE.words.other, 6000, true); } catch (e) {}
    return null;
  });
}
function rrPasteBtn(target, css, short) {
  return '<button type="button" class="rr-paste-btn" data-paste="' + target + '" onclick="rrPasteInto(\'' + target + '\')"'
    + ' style="' + (css || 'padding:0.5rem 0.75rem;border-radius:8px;border:1.5px dashed var(--border);background:none;color:var(--text-mid);font-size:0.82rem;cursor:pointer;font-family:var(--font-body)') + '">'
    + RR_PASTE.icon + ' ' + (short ? RR_PASTE.short : RR_PASTE.label) + '</button>';
}
// Ctrl+V / ⌘V: the first open chooser in RR_PASTE.inputs takes the picture
// A chooser takes the paste only when it is the thing on top: a point in the
// middle of what is visible of its pop-up (the nearest fixed ancestor) or its
// page must land inside it. (A page laid out display:contents has no box of
// its own — the window's middle stands for it.)
function _rrPasteShown(inp) {
  var el = inp && inp.parentElement;
  if (!el) return false;
  var scope = null;
  for (var a = el; a && a !== document.body; a = a.parentElement) {
    if (getComputedStyle(a).position === 'fixed' || /^page-/.test(a.id || '')) { scope = a; break; }
  }
  scope = scope || document.body;
  var W = window.innerWidth || 0, H = window.innerHeight || 0, x = W / 2, y = H / 2;
  if (getComputedStyle(scope).display !== 'contents') {
    var r = scope.getBoundingClientRect();
    var l = Math.max(0, r.left), t = Math.max(0, r.top), rt = Math.min(W, r.right), bt = Math.min(H, r.bottom);
    if (rt - l < 2 || bt - t < 2) return false;   // not on screen
    x = (l + rt) / 2; y = (t + bt) / 2;
  }
  var top = document.elementFromPoint(x, y);
  if (!top) return false;
  if (scope.contains(top)) return true;
  var also = RR_PASTE.alsoOver[inp.id];
  return !!(also && top.closest && top.closest(also));
}
function _rrPasteKeys(e) {
  if (!e || e.defaultPrevented) return;
  var t = e.target;
  if (t && ((t.tagName === 'INPUT' && t.type !== 'file') || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  try { if (document.querySelector(RR_PASTE.ownPaste)) return; } catch (e0) {}
  var inp = null;
  for (var i = 0; i < RR_PASTE.inputs.length && !inp; i++) {
    var x = document.getElementById(RR_PASTE.inputs[i]);
    if (x && _rrPasteShown(x)) inp = x;
  }
  if (!inp) return;
  var f = rrPicFromEvent(e); if (!f) return;
  e.preventDefault();
  try { rrFeedInput(inp, f); } catch (e1) { try { if (typeof showToast === 'function') showToast(RR_PASTE.words.other, 5000, true); } catch (e2) {} }
}
if (typeof window !== 'undefined') {
  window.RR_PASTE = RR_PASTE; window.rrPastePicture = rrPastePicture; window.rrPicFromEvent = rrPicFromEvent;
  window.rrPasteInto = rrPasteInto; window.rrPasteBtn = rrPasteBtn; window.rrFeedInput = rrFeedInput; window.rrPasteWhy = rrPasteWhy;
  if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function' && !window._rrPasteKeysOn) { window._rrPasteKeysOn = true; document.addEventListener('paste', _rrPasteKeys); }
}

// ═══════════════════════════════════════════════════════════════
// v0.9.2034 — THE SCALE / GAUGE LIST (Melissa, 2026-10-27, typing in a Bowser
// hopper: "N scale is not an option to choose"). The manual-entry picker typed
// its own list (O … No. 1) and the photo reader kept a SECOND copy as a chain
// of regexes — N, Z, On30 and HOn30 were in neither, though the catalog tabs
// (ERA_SCALE) and the collection filters (_RR_CHIP_SCALE_LABEL) know them.
// ONE list now: the picker draws it, and rrGaugeFromWords() turns a reader's
// wording ("N scale", "Gauge 1", "Standard Gauge") into one of its entries.
// Add a gauge HERE; the picker and the reader follow. '' = "— not sure —".
const RR_MANUAL_GAUGES = ['O', 'O-27', 'Standard', 'S', 'HO', 'N', 'G', 'No. 1', 'Z', 'On30', 'HOn30'];
// Most specific first, so "HOn30" is not read as "HO", "O-27" not as "O",
// "On30" not as "O" and "No. 1" / "Gauge 1" not as nothing.
const _RR_GAUGE_WORDS = [
  ['HOn30', /\bhon30\b/i], ['On30', /\bon30\b/i], ['O-27', /\bo-?27\b/i],
  ['Standard', /standard/i], ['No. 1', /\b(no\.?\s?1|gauge\s?1|1\s?gauge)\b/i],
  ['HO', /\bho\b/i], ['N', /\bn\b/i], ['Z', /\bz\b/i], ['G', /\bg\b/i], ['S', /\bs\b/i], ['O', /\bo\b/i],
];
function rrGaugeFromWords(text) {
  var t = String(text == null ? '' : text);
  if (!t.trim()) return '';
  for (var i = 0; i < _RR_GAUGE_WORDS.length; i++) {
    if (_RR_GAUGE_WORDS[i][1].test(t) && RR_MANUAL_GAUGES.indexOf(_RR_GAUGE_WORDS[i][0]) >= 0) return _RR_GAUGE_WORDS[i][0];
  }
  return '';
}
if (typeof window !== 'undefined') { window.RR_MANUAL_GAUGES = RR_MANUAL_GAUGES; window.rrGaugeFromWords = rrGaugeFromWords; }

// ═══════════════════════════════════════════════════════════════
// v0.9.2036 — WHICH KINDS OF ITEM ARE AN "ENGINE" IN A GROUP (Lars, 2026-10-28:
// his Blue Comet set, grouped with its box, read "ENGINE — 6-21787"). The
// group strip's role word for the lead piece defaulted to "Engine" for anything
// that was not a tender, unit, box or sheet — a set, a boxcar, a caboose all
// said Engine. The lead piece is now named by what it IS (its type bucket):
// these buckets say "Engine"; every other bucket says its own name ("Set",
// "Boxcar", "Caboose"); no bucket at all says "Item". rrGroupRole, app-collection.js.
const RR_GROUP_ENGINE_BUCKETS = { 'Steam Locomotive': 1, 'Diesel Locomotive': 1, 'Electric Locomotive': 1, 'Motorized Unit': 1 };
if (typeof window !== 'undefined') window.RR_GROUP_ENGINE_BUCKETS = RR_GROUP_ENGINE_BUCKETS;

// ═══════════════════════════════════════════════════════════════
// v0.9.2037 — THE GROUPS THE DASHBOARD COUNTS BY, and My Collection filters by.
// Lars (2026-10-28, Report a problem, on the Total Sets / Cabooses / Engines
// cards): "would be cool if these windows were also a link to view the
// specific items" → [stated] Brad: "both" (the Total cards AND the Collection
// by Type lines) → "go".
//
// ONE list. The Total cards count by it, the Collection by Type lines are drawn
// from it, and a tap on either opens My Collection with the same group as a
// chip (rrCollGroupOpen, browse.js; the row test asks rrCollGroupOf of the
// copy's own bucket, exactly as the card does) — so the number on the card is
// the number of rows in the list. The group lists used to live in dashboard.js
// alone (v0.9.1879); a second home for them in browse.js is how the card and
// the list would have drifted apart. The engine kinds are the ONE engine list
// above (RR_GROUP_ENGINE_BUCKETS). A bucket on no group is "Other" — a line on
// the card, a chip in the list, so every owned item has a group. The order
// here is the order the Collection by Type card draws.
const RR_COLL_GROUPS = [
  ['Engines',     Object.keys(RR_GROUP_ENGINE_BUCKETS)],
  ['Tenders',     ['Tender']],
  ['Freight',     ['Boxcar', 'Reefer', 'Hopper', 'Tank Car', 'Vat Car', 'Flatcar', 'Gondola', 'Stock Car', 'Intermodal', 'Operating Freight', 'Maintenance of Way']],   // 2026-12-04 (bulkedittypes): MOW rolls up with Freight   // v0.9.1888: Vat Car · 2026-11-28 pauldisplay: Reefer
  ['Passenger',   ['Passenger Car', 'Trolley']],   // Session 123: a trolley rides with the passenger cars
  ['Cabooses',    ['Caboose']],
  ['Accessories', ['Accessory', 'Vehicle', 'Track', 'Transformer/Power', 'Service Station Tool', 'Parts']],   // 2026-12-05 (vehicletype): a Vehicle rolls up with Accessories, so the Accessories total does not change   // 2026-10-31: the Parts shelf rolls up with Accessories on the dashboard
  ['Sets',        ['Set']]
];
const RR_COLL_GROUP_OTHER = 'Other';
// The buckets a group holds (a copy — never hand the list itself out).
function rrCollGroupBuckets(name) {
  for (var i = 0; i < RR_COLL_GROUPS.length; i++) if (RR_COLL_GROUPS[i][0] === name) return RR_COLL_GROUPS[i][1].slice();
  return [];
}
// The group a type bucket belongs to; a bucket on no group (and no bucket) is Other.
function rrCollGroupOf(bucket) {
  var b = String(bucket || '');
  for (var i = 0; i < RR_COLL_GROUPS.length; i++) if (RR_COLL_GROUPS[i][1].indexOf(b) !== -1) return RR_COLL_GROUPS[i][0];
  return RR_COLL_GROUP_OTHER;
}
// Every group name, in card order, Other last — the chip and the tap accept only these.
function rrCollGroupNames() {
  return RR_COLL_GROUPS.map(function (g) { return g[0]; }).concat([RR_COLL_GROUP_OTHER]);
}
if (typeof window !== 'undefined') {
  window.RR_COLL_GROUPS = RR_COLL_GROUPS; window.RR_COLL_GROUP_OTHER = RR_COLL_GROUP_OTHER;
  window.rrCollGroupBuckets = rrCollGroupBuckets; window.rrCollGroupOf = rrCollGroupOf; window.rrCollGroupNames = rrCollGroupNames;
}

// ═══════════════════════════════════════════════════════════════
// v0.9.2027 — TERMS AND WHAT THEY MEAN (a York customer: "maybe it would be
// helpful to have a page with Term Definitions?"; [stated] Brad: "mouse over
// it for more than a few seconds ... and it shows the word's definition").
// THE one list — Brad reviewed every line 2026-10-25 and rewrote Master
// Carton, Dummy A Unit, B Unit and the three eras. A defined word on screen
// carries rrTermAttrs(key): a dotted underline, the conductor tip after the
// usual hover wait (tutorial.js), press-and-hold on a phone, and the same
// words on Help → Terms (rrTermsOpen). A line with `field` reads the field
// explanation the column headings already use (RR_FIELD_HELP) — one copy.
// ═══════════════════════════════════════════════════════════════
const RR_TERMS = [
  { key: 'allOriginal',      word: 'All Original',      group: 'Adding an item', def: 'Every part is the one it left the factory with: no replaced parts, no repaint, no new lettering. Not sure? Pick Unk.' },
  { key: 'hasBox',           word: 'Has Box',           group: 'Adding an item', def: 'The maker\u2019s own box the item was packed in, printed with its number. Not the plain shipping carton.' },
  { key: 'instructionSheet', word: 'Instruction Sheet', group: 'Adding an item', def: 'The maker\u2019s paper instructions that came packed with the item.' },
  { key: 'masterCarton',     word: RR_MASTER_CARTON,    group: 'Adding an item', def: 'For postwar, the box that held the grouped item\u2019s own boxes. For modern items, the outer shipping box, usually plain brown cardboard.' },
  { key: 'errorItem',        word: 'Error Item',        group: 'Adding an item', def: 'A mistake made at the factory: wrong color, missing or upside-down lettering, wrong number, mismatched parts. Changes made later by an owner don\u2019t count.' },
  { key: 'condition',        word: 'Condition',         group: 'Adding an item', field: 'condition' },
  { key: 'boxCondition',     word: 'Box Condition',     group: 'Adding an item', def: 'The box graded on its own, on the same 1\u201310 scale.' },
  { key: 'engineTender',     word: 'Engine + Tender',   group: 'Engines and groups', def: 'A steam engine and the tender behind it, kept together as one group.' },
  { key: 'tender',           word: 'Tender',            group: 'Engines and groups', def: 'The car behind a steam engine that carries its coal (or oil) and water.' },
  { key: 'poweredA',         word: 'Powered A Unit',    group: 'Engines and groups', def: 'A diesel with a cab, and with a motor.' },
  { key: 'dummyA',           word: 'Dummy A Unit',      group: 'Engines and groups', def: 'A diesel with a cab but no motor.' },
  { key: 'bUnit',            word: 'B Unit',            group: 'Engines and groups', def: 'A diesel with no cab.' },
  { key: 'dieselSets',       word: 'AA / AB / ABA',     group: 'Engines and groups', def: 'How diesel units run together: two A\u2019s back to back, an A with a B, or a B between two A\u2019s.' },
  { key: 'groupedSet',       word: 'Grouped Set',       group: 'Engines and groups', def: 'Pieces that belong together (engine, tender, box, sheet, carton), linked so they show as one. Boxes, cartons and sheets go with their item and aren\u2019t counted on their own.' },
  { key: 'boxOnly',          word: 'Box Only',          group: 'Engines and groups', def: 'For a box you bought on its own, without the item.' },
  { key: 'variation',        word: 'Variation',         group: 'The item page', field: 'variation' },
  { key: 'inventoryId',      word: 'Inventory ID',      group: 'The item page', def: 'The app\u2019s own number for this one piece, so two copies of the same item are never mixed up.' },
  { key: 'copyOf',           word: 'Copy 1 of 2',       group: 'The item page', def: 'You own more than one of this item; this is the one you\u2019re looking at.' },
  { key: 'estWorth',         word: 'Est. Worth',        group: 'The item page', field: 'userEstWorth' },
  { key: 'itemNum',          word: 'Item Number',       group: 'The item page', field: 'itemNum' },
  { key: 'roadName',         word: 'Road Name',         group: 'The item page', field: 'roadName' },
  { key: 'roadNumber',       word: 'Road Number',       group: 'The item page', field: 'roadNumber' },
  { key: 'prewar',           word: 'Pre-war',           group: 'Eras', def: '1901\u20131942.' },
  { key: 'postwar',          word: 'Postwar',           group: 'Eras', def: '1945\u20131969.' },
  { key: 'modern',           word: 'MPC / Modern',      group: 'Eras', def: '1970 to today.' },
];
// Which term a thing on screen is, by the id the screen already uses.
const RR_TERM_FOR = {
  grouping: { engine_tender: 'engineTender', a_powered: 'poweredA', a_dummy: 'dummyA', aa: 'dieselSets', ab: 'dieselSets', aba: 'dieselSets' },
  detail:   { condition: 'condition', allOriginal: 'allOriginal', hasBox: 'hasBox', estWorth: 'estWorth', inventoryId: 'inventoryId',
              instructionSheet: 'instructionSheet', errorItem: 'errorItem', uf_shipper: 'masterCarton' },
  role:     { 'Tender': 'tender', 'Powered A Unit': 'poweredA', 'Dummy A Unit': 'dummyA', 'B Unit': 'bUnit',
              'Instruction Sheet': 'instructionSheet', 'Box': 'hasBox', 'Master Carton': 'masterCarton' },
  review:   { allOriginal: 'allOriginal', hasBox: 'hasBox', hasIS: 'instructionSheet', hasMasterBox: 'masterCarton', isError: 'errorItem',
              condition: 'condition', boxCond: 'boxCondition', variation: 'variation' },
};
function rrTermOf(key) { for (var i = 0; i < RR_TERMS.length; i++) if (RR_TERMS[i].key === key) return RR_TERMS[i]; return null; }
function rrTermDef(key) {
  var t = rrTermOf(key);
  if (!t) return '';
  if (t.def) return t.def;
  return (t.field && typeof window !== 'undefined' && typeof window.rrFieldHelp === 'function') ? (window.rrFieldHelp(t.field) || '') : '';
}
// The attributes that make a word "defined": the dotted underline (app.css
// [data-term]) and the conductor tip (tutorial.js reads data-ctip). '' for an
// unknown key, so a screen never shows an empty bubble. `lead` is put before
// the definition (an era badge says which catalogue it is first).
function rrTermAttrs(key, lead) {
  var d = rrTermDef(key);
  if (!d) return '';
  var tip = (lead ? lead + ' \u2014 ' : '') + d;
  var esc = String(tip).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return ' data-term="' + key + '" data-ctip="' + esc + '"';
}
function rrTermWrap(key, html) { var a = rrTermAttrs(key); return a ? '<span' + a + '>' + html + '</span>' : html; }
// The era period of a catalogue (an era key), from its own years: Pre-war,
// Postwar or MPC / Modern; '' when the catalogue spans more than one.
function rrEraTermKey(eraKey) {
  if (typeof ERA_SPANS_PERIODS !== 'undefined' && ERA_SPANS_PERIODS[eraKey]) return '';
  var e = (typeof ERAS !== 'undefined') ? ERAS[eraKey] : null;
  var y = e ? parseInt(String(e.years || ''), 10) : NaN;
  if (!isFinite(y)) return '';
  return y <= 1942 ? 'prewar' : (y <= 1969 ? 'postwar' : 'modern');
}
// The ONE value of the Master Carton / Outside Shipper column (both tables,
// the item page, reports): "Yes · 6/10" when the item's group holds a master
// carton piece, else whatever was typed in the old Shipper column.
var _rrMbIdx = { ref: null, n: -1, at: 0, map: null };
function rrMasterCartonText(pd) {
  if (!pd) return '';
  var gid = String(pd.groupId || '').trim();
  if (gid && typeof state !== 'undefined' && state.personalData) {
    var all = state.personalData, n = Object.keys(all).length, now = Date.now();
    if (_rrMbIdx.ref !== all || _rrMbIdx.n !== n || now - _rrMbIdx.at > 1500) {
      var map = {};
      Object.keys(all).forEach(function (k) {
        var p = all[k];
        if (p && p.owned && p.groupId && /-MBOX$/i.test(String(p.itemNum || '').trim())) map[p.groupId] = p;
      });
      _rrMbIdx = { ref: all, n: n, at: now, map: map };
    }
    var mb = _rrMbIdx.map[gid];
    if (mb && mb !== pd) {
      var c = String(mb.condition || mb.boxCond || '').trim();
      return 'Yes' + (c ? ' \u00b7 ' + c + '/10' : '');
    }
  }
  return String(pd.shipper == null ? '' : pd.shipper).trim();
}
if (typeof window !== 'undefined') {
  window.RR_TERMS = RR_TERMS; window.RR_TERM_FOR = RR_TERM_FOR;
  window.rrTermOf = rrTermOf; window.rrTermDef = rrTermDef; window.rrTermAttrs = rrTermAttrs; window.rrTermWrap = rrTermWrap;
  window.rrEraTermKey = rrEraTermKey; window.rrMasterCartonText = rrMasterCartonText;
  // the column heading's explanation is the term's definition — one copy
  if (window.RR_FIELD_HELP) window.RR_FIELD_HELP.shipper = rrTermDef('masterCarton');
}


// ══ v0.9.2039 — STORE CODES (affiliate links) ═══════════════════════════════
// [stated] Brad, 2026-10-27: Trainz gave permission to use their site and
// mentioned an affiliate link; "what i don't want is trainz plastered over
// every button kind of thing". So nothing on screen changes: a link that was
// already going to a store simply carries the store's code on its way out.
//
// THE ONE TABLE. A store's web address → what to add to links going there.
//   host   — the store's domain; www.trainz.com and any other sub-address match,
//            a look-alike (nottrainz.com, trainz.com.example.org) never does.
//   params — the code as name → value pairs added to the address, e.g.
//            { ref: 'ABC123' } turns trainz.com/x into trainz.com/x?ref=ABC123.
//   wrap   — for a program run through a network: its redirect address with
//            {url} where the store link goes. Leave '' for a plain code.
// BLANK params AND blank wrap = the link leaves EXACTLY as it is (today's state:
// Brad has not signed up yet). A second store's program is one more line here.
// Read ONLY by rrAffiliateUrl (store-links.js) — never type a code anywhere else,
// and never write one into the master sheet's links.
const RR_AFFILIATE = [
  { store: 'Trainz', host: 'trainz.com', params: {}, wrap: '' },
];
if (typeof window !== 'undefined') window.RR_AFFILIATE = RR_AFFILIATE;

// ══ A PART'S STATE — the ONE list of states and the words for them ══════════
// [stated] Brad 2026-10-31 (the Workbench Bench list): "Part status should say:
// Part on hand, part ordered, need part based on the status" → "yes" to adding
// ORDERED as a real state. Stored in the Parts Needed tab's Status column (I),
// lower case; a blank cell has always meant 'wanted'. The words every screen
// shows come from here — the Bench, the Maintenance card, the Parts Needed page.
//   order     the states, first to last
//   words     what a collector reads for each state
//   toast     what the "Ordered it" button says when the save lands
// rrPartStatus(p)       the state of a part, always one of `order` (blank or
//                       unknown → 'wanted', as the reader always treated it)
// rrPartWord(p)         the word for it
// rrPartStillNeeded(p)  not in hand yet — 'wanted' or 'ordered'. A job waiting
//                       on such a part is "Waiting on parts"; every list of
//                       parts still to get asks this, never `=== 'wanted'`.
const RR_PART_STATUS = {
  order: ['wanted', 'ordered', 'bought', 'installed'],
  words: { wanted: 'Need part', ordered: 'Part ordered', bought: 'Part on hand', installed: 'Installed' },
  orderedBtn: 'Ordered it',
  toast: '✓ Marked ordered — it stays on your list until it arrives',
};
function rrPartStatus(p) {
  var s = String((p && p.status) || '').trim().toLowerCase();
  return RR_PART_STATUS.order.indexOf(s) >= 0 ? s : 'wanted';
}
function rrPartWord(p) { return RR_PART_STATUS.words[rrPartStatus(p)]; }
function rrPartStillNeeded(p) { var s = rrPartStatus(p); return s === 'wanted' || s === 'ordered'; }
if (typeof window !== 'undefined') { window.RR_PART_STATUS = RR_PART_STATUS; window.rrPartStatus = rrPartStatus; window.rrPartWord = rrPartWord; window.rrPartStillNeeded = rrPartStillNeeded; }


// ══ v0.9.2039 — TWO DEVICES NEVER SAVE OVER EACH OTHER: the words ═══════════
// [stated] Brad 2026-10-28: "if two phones logged into the same account and
// adding or modifing items … they don't overwrite or not save over anything."
// Read ONLY by rrPersonalSafeWrite (app.js). {field} = the column's heading,
// {theirs} / {mine} = the two values, already in quotes ("(blank)" when empty).
const RR_SAFE_SAVE = {
  title: 'Changed on another device',
  ask: '{field} was changed on another device after you opened this item. It now says {theirs}. You changed it to {mine}.',
  keepMine: 'Keep mine ({mine})',
  keepTheirs: 'Keep {theirs}',
  blank: '(blank)',
};
if (typeof window !== 'undefined') window.RR_SAFE_SAVE = RR_SAFE_SAVE;

// ══ 2026-11-12 — "CHANGE ITEM NUMBER" in Update Info: the words ═════════════
// PLAN_2026-11-12_CHANGE_ITEM_NUMBER.md ([stated] Brad 10:52 CT "yes" to the
// plan, 10:56 CT "yes and we need to emergency ship it"). Mike Caruso's
// Burlington SD80MAC was saved as Lionel 38586 (Norfolk Southern 7209); the
// only way out was delete and re-add, losing his pictures and box. Read by the
// Update Info panel (app-collection.js) and its mover (rrApplyNumberMove).
// {from} / {to} = "No. 38586 (…)" phrases, {num} = an item number,
// {n} = a count, {what} = the list of rows a save could not change.
const RR_CHANGE_NUMBER = {
  ask: 'Wrong item number? Type the right one',
  placeholder: 'e.g. 38725',
  find: 'Find',
  none: 'No catalog entry carries {num}.',
  pick: 'Tap the right one:',
  summary: 'Change {from} to {to}',
  already: 'You already have {n} of No. {num} — this becomes another copy.',
  follow: 'Its pictures, box, notes and price stay with it.',
  done: '✓ Updated — now No. {num}',
  partial: 'Saved as No. {num}, but these still show {old}: {what}. Refresh, then open the item and save it again.',
  pieceWord: 'its {kind}',
  saleWord: 'its For Sale listing',
  upgradeWord: 'its Upgrade list entry',
  sheetWord: 'its instruction sheet',
  partWord: 'its parts',
  partnerWord: 'No. {num} in its group',
  sharedGroup: 'Its group holds another No. {num}, so the group\u2019s boxes and sheets stay as they are.',
  offline: 'Connect to the internet to change the item number \u2014 nothing was changed.',
};
if (typeof window !== 'undefined') window.RR_CHANGE_NUMBER = RR_CHANGE_NUMBER;

// ══ 2026-11-27 — SCALE + "KEEP IT AS MY OWN ITEM" (scaleunlink) ════════════
// PLAN_2026-11-27_SCALE_AND_UNLINK.md ([stated] Brad 16:02 CT "Yes" to the plan,
// 16:04 CT "Yes" to building it). Customer Paul Harris: a hand-entered item's
// scale could not be changed after it was saved, and a catalog entry attached
// by mistake could not be taken off. Every word of both is here; app-collection.js
// (the Update Info panel) reads it.
const RR_KEEP_OWN = {
  scaleLabel: 'Scale',            // the Update Info field on an item not tied to the catalog
  notSure: '— not sure —',   // its blank choice (the same words the Add screen uses)
  choice: 'None of these — keep it as my own item',
  choiceHelp: 'Not a catalog item. Its details, price, notes and pictures stay with it, and its box and instruction sheet come along; check the maker, type, description and scale below, then Save.',
  staged: 'Your own item — not tied to the catalog',
  done: '✓ Saved as your own item',
  // [stated] Brad 2026-11-27 18:48 CT "yes": the item's box / instruction sheet / master carton follow it
  partial: 'Saved as your own item, but these are still tied to the catalog: {what}. Open the item and save it again to bring them along.',
  sharedGroup: 'Saved as your own item. Its group holds another No. {num}, so the group’s boxes and sheets stay as they are.',
};
if (typeof window !== 'undefined') window.RR_KEEP_OWN = RR_KEEP_OWN;

// 2026-12-28 (ownwords, customer Jeff Fiarman: "Why can you not always edit the Road
// name?"; [stated] Brad: "we allow them but we put an astrix denoting it's been
// modified"). Every word a collector sees about changing a catalog item's road name or
// description. The rule itself is app-data.js rrOwnMarks / rrOwnWords.
const RR_OWN_WORDS = {
  changed: '* Changed by you.',
  says: 'Catalog says: {was}',
  saysNone: 'The catalog has nothing here.',
  back: 'Put the catalog’s back',
  backDone: '✓ The catalog’s words are back',
  backFail: 'That did not save. Please try again.',
  hint: 'Changes your copy only, and shows with a *. Leave it blank for the catalog’s.',
  printed: '* Changed by the owner.',
  askTitle: 'Did you mean one of these?',
  ask: 'You typed “{road}”. The catalog has that road name under:',
  yours: 'What you have now',
  pick: 'Yes, that’s mine',
  none: 'No, keep my wording',
};
if (typeof window !== 'undefined') window.RR_OWN_WORDS = RR_OWN_WORDS;

// ══ 2026-11-28 — PAUL'S DISPLAY FIXES (pauldisplay) ═════════════════════════
// PLAN_2026-11-28_PAUL_DISPLAY_FIXES.md ([stated] Brad 18:55 CT "write the plan",
// 18:57 CT "yes" to building it). Customer Paul Harris, his three Walthers boxcars.
// The maker pill in My Collection's table wraps between words only (browse.js
// _mfrBadgeWidthGuard). A single long word WIDENS the pill and its column — the
// letters stay normal size ([stated] Brad 19:32 CT "yes widen"). Only a word
// longer than `wholeWordLetters` (a made-up maker; the longest real maker word
// is 13 letters, INTERMOUNTAIN) may break, so no letter is ever cut. `baseRem`
// is every pill's letter size.
const RR_MFR_PILL = { baseRem: 0.62, wholeWordLetters: 14 };
if (typeof window !== 'undefined') window.RR_MFR_PILL = RR_MFR_PILL;

// ══ 2026-11-29 — FULL EXPORT (fullexport) ═══════════════════════════════════
// PLAN_2026-11-29_FULL_EXPORT.md ([stated] Brad 09:07 CT "yes" plan, 09:09 CT
// "yes" build + "emergency ship this if possible"). Customer Cyg Van: Preferences
// → Export Full Collection "appears to be incomplete" — it wrote a hand-kept
// 22-field list. Now prefs.js exportFullCollection takes EVERY column from
// PERSONAL_SCHEMA (app.js); these are only the words it adds: the catalog's own
// facts for a copy tied to a catalog row, in their OWN columns at the end (the
// copy's own columns are never filled from the catalog), and the file name.
const RR_FULL_EXPORT = {
  fileStem: 'my-collection-',
  catalog: [
    { key: 'maker',       header: 'Catalog Maker' },
    { key: 'itemType',    header: 'Catalog Type' },
    { key: 'description', header: 'Catalog Description' },
    { key: 'varDesc',     header: 'Catalog Variation Description' },
    { key: 'roadName',    header: 'Catalog Road Name' },
    { key: 'yearProd',    header: 'Catalog Year' },
    { key: 'gauge',       header: 'Catalog Scale' },
  ],
  done: '✓ Collection exported — every column',
  // review 2026-11-29: the Catalog columns need the full catalog, which loads
  // in the background after the app opens — the export waits for it this long
  waitMs: 60000,
  waiting: 'Getting the catalog ready for your export…',
  doneCatalogShort: '✓ Collection exported — the catalog was still loading, so some Catalog columns may be blank. Export again in a minute for those.',
  failed: 'The export could not be made — please try again',
};
if (typeof window !== 'undefined') window.RR_FULL_EXPORT = RR_FULL_EXPORT;

// ══ 2026-11-29 — DUPLICATE (roadnames) ═══════════════════════════════════════
// PLAN_2026-11-29_ROAD_NAMES_AND_DUPLICATE.md ([stated] Brad 13:13 CT plan, 13:16 CT
// purchase details carry over, 13:20 CT build). Customer Paul Harris: copy a boxcar
// of the same maker and series, then change the Road Number. The words only — the
// behaviour is app-collection.js rrDuplicateStart / rrDuplicateData.
const RR_DUPLICATE = {
  button: 'Duplicate',
  tip: 'Add another one just like this — everything filled in, so you only change what’s different (like the road number). It gets its own inventory number.',
  from: 'Copied from {num} — change what’s different',
  gone: 'That item is no longer in your collection — nothing to duplicate.',
  noRow: 'Its catalog entry isn’t loaded yet — try Duplicate again in a moment.',
  // 2026-11-30 (alreadyown — PLAN_2026-11-30_ALREADY_OWN_CHECK.md; [stated] Brad 20:20 CT
  // "Any time we add something we should check"). The words of the one "already own"
  // rule (wizard-pdlookup.js rrOwnedMatches) wherever it speaks.
  own: {
    othersLead: 'Same number, different item:',
    othersMore: '+{n} more',
    whyNumber: 'same catalog item',
    whyRoad: 'same road name and number',
    importLead: '{n} of these look like items you already have.',
    importNote: 'They will still be added as new copies. If that is not what you want, go back and leave those rows out.',
    importMore: '…and {n} more.',
  },
};
if (typeof window !== 'undefined') window.RR_DUPLICATE = RR_DUPLICATE;
// 2026-12-21 (wanthand, PLAN_2026-12-21_WANT_HAND_ENTRY.md; customer Paul Harris: two
// Want-list adds landed in My Collection; [stated] Brad 18:35 ET "Yes and emergency ship
// it"). The words of a hand-typed Want item (_saveWantOwnItem, wizard-save.js) and of
// "Move to Want List" (rrMoveToWant, app-collection.js).
const RR_WANT_HAND = {
  saved: '\u2713 {name} added to your Want list',
  unnamed: 'Unnamed item',
  moveButton: 'Move to Want List',
  moveTip: 'Take this off My Collection and put it on your Want list.',
  moveAsk: 'Move {item} to your Want list?\n\nIt comes off My Collection \u2014 a copy of the row is kept in your sheet\u2019s "Deleted Rows" tab, and its pictures stay in your Google Drive.',
  moveOk: 'Move it',
  moved: '\u2713 {item} moved to your Want list',
  movedAlready: '\u2713 {item} was already on your Want list \u2014 it is off My Collection now',
  moveKept: '{item} is on your Want list, but it could not be taken off My Collection \u2014 refresh and remove it there.',
  moveFailed: 'Your Want list could not be saved \u2014 nothing was moved. Try again.',
  moveGone: 'That item is no longer in your collection \u2014 nothing to move.',
  moveOtherMaker: 'Your Want list already has {maker}\u2019s No. {num} \u2014 the Want list keeps one entry per number, so nothing was moved.',
  scaleWord: 'Scale',
};
if (typeof window !== 'undefined') window.RR_WANT_HAND = RR_WANT_HAND;

// ══ 2026-12-11 — THE TOOLBOX OPENS TO EVERYONE (toolboxgo) ══════════════════
// PLAN_2026-12-11_TOOLBOX_RELEASE.md. [stated] Brad 2026-12-11 09:11 CT "what do we
// need to do … for the toolbox feature to go live" → 10:24 CT "yes". The Maintenance
// box no longer says it is a preview, and its button's hover note is plain words.
// [stated] Brad 10:22 CT "the stock photos button is its own thing and do not turn it
// on" → 10:23 CT "turn it off for everyone but myself and cooper": Find Stock Photos
// asks its OWN switch (feature), never the Toolbox's. Owners always pass rrFeatureOn;
// anyone else needs a row for it on the Vault's features tab (people column).
const RR_TOOLBOX = {
  maintTip: 'Manuals, parts diagrams, repair videos and parts search for this item.',
  workbenchTip: 'The Workbench — every open job and part, across all your items.',   // was "… Only you see this." (review 2026-12-11)
  stockFeature: 'stockphotos',
};
if (typeof window !== 'undefined') window.RR_TOOLBOX = RR_TOOLBOX;

// ══ 2026-12-08 — THE ITEM PAGE'S MENUS (itempagetidy) ════════════════════════
// PLAN_2026-12-08_ITEM_PAGE_TIDY.md ([stated] Brad 15:39 CT "to many buttons and it
// has become a cluster" → 15:43 CT the layout → 15:47 CT "yes"). THE one list of
// which page button goes in which drop-down, in what order, and the words. The
// item page and the paper / set / catalog page both draw from it (app-collection.js
// rrItemMenuTogglesHtml / rrItemMenuOpen / rrActMenuShow). A line is a button's id; a button the page
// does not offer (no group, not Pro, already for sale …) is simply not there. A
// button the page offers that no list names still shows, at the end of its menu,
// so nothing can ever go missing. danger = red, after a dividing line, last.
const RR_ITEM_MENUS = {
  sell:   { label: 'Sell or Upgrade', glyph: '$',
            lines: ['detail-record-sale', 'detail-list-sale', 'detail-remove-forsale', 'detail-upgrade'] },
  manage: { label: 'Manage Item', glyph: '⚙',
            lines: ['detail-duplicate', 'detail-add-piece', 'detail-breakup', 'detail-move-item', 'detail-move-want', 'detail-remove-item'],   // detail-move-want: 2026-12-21 wanthand
            danger: ['detail-remove-item'] },
  close: 'Close',
  // the page was redrawn (a sync) while a menu was open: its buttons are the old page's
  redrawn: 'The page just updated — please choose again.',
  // the photo card: a small ✂ and ⋯ on the picture's top-right corner
  photo: {
    crop: 'Rotate / crop this photo',
    more: 'More for this photo',
    title: 'This photo',
    inbox: 'Move to Photo Inbox',
    folder: 'Open Drive folder',
    del: 'Delete photo',
  },
};
if (typeof window !== 'undefined') window.RR_ITEM_MENUS = RR_ITEM_MENUS;

// ══ 2026-12-02 — ONE CELL OF A MEMBER'S ROW (dupbycolumn; first used by subtypelist) ══
// The ONE way to change a single field of an owned copy: the row exactly as this
// device holds it (rrRecordRow — no re-link, nothing else touched), with that one
// cell taken from the row builder, handed to the safe save (rrPersonalSafeWrite,
// app.js) together with the record as opened — it re-reads the row and writes only
// the cells that differ, so an edit made on another device is never put back.
// The Sub Type tidy-up (prefs.js) and the Duplicate Checker's "Change the number"
// (tools.js) both come here. Returns what the safe save returns (true = written).
window.rrPersonalWriteOneField = async function (pd, field, value) {
  if (!pd || typeof PERSONAL_FIELD_INDEX === 'undefined') return false;
  var i = PERSONAL_FIELD_INDEX[field];
  if (i == null) return false;
  var upd = {}; upd[field] = value;
  var vals = rrPersonalUpdateRow(pd, upd);
  var was = rrRecordRow(pd);
  for (var c = 0; c < vals.length; c++) { if (c !== i) vals[c] = was[c]; }   // every other cell exactly as he has it
  return await rrPersonalSafeWrite(pd, vals, Object.assign({}, pd), { user: true, quiet: true });
};

// ══ 2026-12-02 — THE DUPLICATE CHECKER BY ONE OF YOUR OWN COLUMNS (dupbycolumn) ══
// PLAN_2026-12-01_TONY_IDEAS.md item 2 ([stated] Brad 2026-12-01 08:19–08:36 CT, the
// brainstorm → "ok"; 2026-12-02 05:11 CT "Can you start those for tony"). Customer
// Tony keeps his own inventory number in one of his own columns; a number used twice
// is right inside a set and a typing mistake anywhere else. The words, the saved
// choice and the one rule live here; the screen is tools.js (rrDupColRun).
//   · Only the member's OWN columns (the custom slots that are switched on or named)
//     are offered. The choice is the column's KEY (custom3), never its name, so a
//     rename does not break it, and it follows the account (rrPrefWrite).
//   · The rule (rrDupColGroups): owned copies only (sold ones are not owned); the
//     same value apart from case, outer spaces and leading zeros (rrNumZeroKey —
//     000123 is 123); copies in the same group or set are ONE entry, so a set
//     sharing its number is never reported; a value marked "These are fine" never
//     comes back.
const RR_DUP_COLUMN = {
  btnItem: 'Scan for Duplicates by Item #',
  btnCol: 'Scan by My Column',
  btnColNamed: function (name) { return 'Scan by ' + name; },
  change: 'change',
  changeTip: 'Pick a different one of your columns to check',
  descExtra: '…or the same value in one of your own columns, such as your own inventory number. Pieces in the same set don’t count.',
  tipItem: 'Finds copies that share the same item number and variation, like two of the same boxcar. Use it to decide which copy to keep, sell or remove.',
  tipCol: 'Finds items that share the same value in a column you made, like your own inventory number. Pieces in the same set are left out, so you only see numbers used twice by mistake or set pieces not yet linked. Each one offers Link as a set, Change the number, or These are fine.',
  info: 'What does this do?',
  pickTitle: 'Which of your columns?',
  pickIntro: 'Pick the column to check for the same value used twice, such as your own inventory number. You can change it later.',
  pickCancel: 'Cancel',
  scanning: 'Scanning…',
  notLoaded: 'Collection data not loaded yet — try again in a moment.',
  noColumn: 'That column is no longer one of yours — pick another.',
  none: function (name) { return '✓ No value in ' + name + ' is used twice — every one is used once (sets count once).'; },
  head: function (n, name) { return n + (n === 1 ? ' value in ' : ' values in ') + name + ' used more than once:'; },
  used: function (n) { return 'used on ' + n + (n === 1 ? ' item' : ' items'); },
  inSet: function (n) { return 'a set of ' + n; },
  hidden: function (n) { return n + (n === 1 ? ' value' : ' values') + ' you marked “These are fine” ' + (n === 1 ? 'is' : 'are') + ' not shown.'; },
  link: 'Link as a set',
  linkTitle: 'Link these as a set?',
  linkAsk: function (n, val) { return 'These ' + n + ' share “' + val + '”. They will be linked as one set, so they stay together and this number no longer shows here.'; },
  linkOk: 'Link them',
  linkTwoSets: 'Two of these are already in different sets — remove one from its set first, then link.',
  linkDone: '✓ Linked as a set',
  linkNone: 'Nothing was linked.',
  linkPart: function (a, b) { return a + ' of ' + b + ' were linked; the rest could not be — refresh and check this number again.'; },
  changeNum: 'Change the number',
  changeTitle: function (name) { return 'Change ' + name; },
  changeAsk: function (num, name) { return 'The new ' + name + ' for ' + num + ':'; },
  changeOk: 'Save',
  changeSame: 'That is the same number — nothing changed.',
  changeTaken: function (val) { return '“' + val + '” is already used on another item — pick another, or link them as a set.'; },
  changeDone: function (val) { return '✓ Changed to “' + val + '”'; },
  changeLeft: 'It was changed somewhere else first — nothing was written. Refresh and try again.',
  changePart: function (a, b, val) { return a + ' of ' + b + ' now say “' + val + '”; the rest were changed somewhere else first and left as they were — refresh and check.'; },
  fine: 'These are fine',
  fineTip: 'This number is shared on purpose (a shelf or lot number) — don’t show it again',
  fineDone: function (val) { return '“' + val + '” won’t be shown again'; },
  fineReset: 'Show them again',
  busy: 'One moment — still saving the last change.',
  offline: 'Connect to the internet to change your collection.',
};
if (typeof window !== 'undefined') window.RR_DUP_COLUMN = RR_DUP_COLUMN;
window.RR_DUPCOL_KEY_PREF = 'lv_dupcol_key';     // the column chosen (its key: custom3)
window.RR_DUPCOL_FINE_PREF = 'lv_dupcol_fine';   // JSON list of "custom3|123" marked These are fine
// The member's own columns, in slot order: [{ key, label }].
window.rrDupColChoices = function () {
  return (window.RR_USER_FIELDS || []).filter(function (f) {
    return f.custom && window.rrFieldEnabled(f);
  }).map(function (f) { return { key: f.key, label: window.rrFieldLabel(f) }; });
};
// The chosen column, only while it is still one of his: { key, label } or null.
window.rrDupColChosen = function () {
  var k = '';
  try { k = String(window.rrPrefRead(window.RR_DUPCOL_KEY_PREF) || '').trim(); } catch (e) {}
  if (!k) return null;
  return window.rrDupColChoices().filter(function (c) { return c.key === k; })[0] || null;
};
window.rrDupColChoose = function (key) {
  if (!window.rrIsCustomSlot(key)) return false;
  window.rrPrefWrite(window.RR_DUPCOL_KEY_PREF, key);
  return true;
};
// The one rule for "the same value": case, outer spaces and leading zeros set aside.
window.rrDupColNorm = function (v) {
  var s = String(v == null ? '' : v).replace(/^'+/, '').trim();
  if (!s) return '';
  return String(window.rrNumZeroKey ? window.rrNumZeroKey(s) : s).toLowerCase();
};
window.rrDupColFineList = function () {
  var t = '';
  try { t = String(window.rrPrefRead(window.RR_DUPCOL_FINE_PREF) || ''); } catch (e) {}
  if (!t) return [];
  try { var a = JSON.parse(t); return Array.isArray(a) ? a.map(String) : []; } catch (e) { return []; }
};
window.rrDupColFineAdd = function (colKey, norm) {
  var id = String(colKey) + '|' + String(norm);
  var list = window.rrDupColFineList();
  if (list.indexOf(id) < 0) { list.push(id); window.rrPrefWrite(window.RR_DUPCOL_FINE_PREF, JSON.stringify(list)); }
};
// ══ 2026-12-02 — THE NEXT INVENTORY NUMBER, FILLED IN FOR YOU (nextinv) ══════════
// PLAN_2026-12-01_TONY_IDEAS.md item 3 ([stated] Brad 2026-12-01 brainstorm "ok";
// 2026-12-02 05:11 CT "Can you start those for tony", 05:54 CT "go"). Customer Tony
// sorted his list to find his last Inv # before every add.
//   · Opt-in: Preferences → Extra Columns → "Number new items for me" picks ONE of
//     the member's own columns (rrDupColChoices — the same choice list as the
//     Duplicate Checker), saved by the column's KEY (rrNextInvChoose).
//   · The Add steps fill that box with the HIGHEST NUMBER EVER USED + 1, keeping
//     its zeros (000355 → 000356). "Ever used" = every row of his collection (sold
//     ones too), the rows in his Deleted Rows tab (rrTrashList), and the highest
//     number this fill-in ever handed out (saved on the account) — so a sold or
//     deleted item's number never comes back. He can change it.
//   · A piece added to an item or set takes that group's number (rrNextInvSuggest).
//   · Only plain digits count: a value like "A12" or "2026-0003" is not a number
//     here, and a column with no plain-digit value at all gets no fill-in.
//   · At save time it is checked again (rrNextInvRecheck): an untouched filled-in
//     number already used by then (another screen, another device) is replaced.
//   · As he types, a number already used outside this group is pointed out
//     (rrNextInvClash — the Duplicate Checker's rule, rrDupColNorm).
const RR_NEXT_INV = {
  prefTitle: 'Number new items for me',
  prefHelp: 'When you add an item, fill in the next number in one of your columns (like your own inventory number): the highest you have ever used, plus one. You can still change it.',
  off: 'Off',
  filled: 'Filled in for you — the next number. Change it if you like.',
  filledGroup: 'The same number as the rest of this set.',
  clash: function (num, what) { return '“' + num + '” is already used on ' + what + '.'; },
  copies: function (label, num) { return 'Each one gets its own ' + label + ', counting on from ' + num + '.'; },
};
if (typeof window !== 'undefined') window.RR_NEXT_INV = RR_NEXT_INV;

// ══ 2026-12-08 — STORAGE LOCATION ON FOR NEW MEMBERS (locationdefault) ═══════
// PLAN_2026-12-08_NEW_USER_SETUP_QUESTIONS.md. Customer Gerry Worner never found the
// switch and typed his box numbers in afterwards. [stated] Brad 2026-12-08 (voice)
// "I think we just turn storage locations on to start off with" → "Let's just have it
// turned on for new users" → "Build it".
//   · A brand-new collection (the sheet is made for the first time) starts with each
//     setting below — ONLY when the member has never chosen it themselves.
//   · Members who already have a collection keep exactly what they have.
//   · The Add screen's Location box carries a "Don't ask me this" link: one tap turns
//     it off (Preferences → Collection → Track Storage Location turns it back on).
const RR_NEW_MEMBER_START = {
  prefs: [
    { key: 'lv_location_enabled', value: 'true', toggle: 'location' },
  ],
  locOff: {
    link:  'Don’t ask me this',
    title: 'Stop asking for a storage location when I add items',
    // read when shown (a getter): config.js's tail is also run on its own by the deploy self-check rig
    get toast() { return RR_PREFS_TRACK.placeLabel + ' turned off. To turn it back on: ' + RR_PREFS_TRACK.where + ' → ' + RR_PREFS_TRACK.placeLabel + '.'; },
  },
};
if (typeof window !== 'undefined') window.RR_NEW_MEMBER_START = RR_NEW_MEMBER_START;
window.RR_NEXTINV_KEY_PREF = 'lv_nextinv_key';
window.rrNextInvHighPref = function (colKey) { return 'lv_nextinv_high_' + colKey; };
window.rrNextInvColumn = function () {
  var k = '';
  try { k = String(window.rrPrefRead(window.RR_NEXTINV_KEY_PREF) || '').trim(); } catch (e) {}
  if (!k) return null;
  return window.rrDupColChoices().filter(function (c) { return c.key === k; })[0] || null;
};
window.rrNextInvChoose = function (key) {
  key = String(key || '');
  if (key && !window.rrIsCustomSlot(key)) return false;
  window.rrPrefWrite(window.RR_NEXTINV_KEY_PREF, key);   // '' = off
  return true;
};
function _rrNiClean(v) { return String(v == null ? '' : v).replace(/^'+/, '').trim(); }
// Compare two plain-digit strings by value (any length): 1 / 0 / -1.
function _rrNiCmp(a, b) {
  var x = a.replace(/^0+(?=\d)/, ''), y = b.replace(/^0+(?=\d)/, '');
  if (x.length !== y.length) return x.length > y.length ? 1 : -1;
  return x === y ? 0 : (x > y ? 1 : -1);
}
// +1 on a plain-digit string, keeping its width (000355 → 000356, 999 → 1000).
function _rrNiPlusOne(s) {
  var d = s.split(''), i = d.length - 1;
  while (i >= 0) { if (d[i] === '9') { d[i] = '0'; i--; } else { d[i] = String(+d[i] + 1); break; } }
  if (i < 0) d.unshift('1');
  return d.join('');
}
window._rrNextInvTrash = {};      // colKey → [values] from the Deleted Rows tab
window._rrNextInvTrashP = {};     // colKey → the read in flight (one read at a time, shared)
// The Deleted Rows tab's values for this column (async). A read that brought rows is
// remembered for the session; an empty answer (no tab yet — or a read that failed,
// which rrTrashList cannot tell apart) is asked again next time, so a failed read
// never stands in for "nothing was ever deleted".
window.rrNextInvLoadTrash = function (colKey) {
  if (window._rrNextInvTrash[colKey] && window._rrNextInvTrash[colKey].length) return Promise.resolve(window._rrNextInvTrash[colKey]);
  if (window._rrNextInvTrashP[colKey]) return window._rrNextInvTrashP[colKey];
  var p = (async function () {
    var out = [];
    try {
      var i = (typeof PERSONAL_FIELD_INDEX !== 'undefined') ? PERSONAL_FIELD_INDEX[colKey] : null;
      if (i != null && typeof rrTrashList === 'function') {
        var rows = await rrTrashList(1000000);
        (rows || []).forEach(function (r) { if (r && r.tab === PERSONAL_TAB && r.cells) out.push(r.cells[i]); });
      }
      window._rrNextInvTrash[colKey] = out;
    } catch (e) { console.warn('[nextinv] the Deleted Rows tab could not be read:', e); }
    window._rrNextInvTrashP[colKey] = null;
    return out;
  })();
  window._rrNextInvTrashP[colKey] = p;
  return p;
};
// The next number for this column: '' when there is no plain-digit value at all.
window.rrNextInvNext = function (colKey) {
  var best = '';
  function see(v) { var s = _rrNiClean(v); if (/^\d+$/.test(s) && (!best || _rrNiCmp(s, best) > 0)) best = s; }
  var pdm = (typeof state !== 'undefined' && state && state.personalData) || {};
  Object.keys(pdm).forEach(function (k) { var p = pdm[k]; if (p) see(p[colKey]); });   // sold copies too
  (window._rrNextInvTrash[colKey] || []).forEach(see);
  try { see(window.rrPrefRead(window.rrNextInvHighPref(colKey))); } catch (e) {}
  return best ? _rrNiPlusOne(best) : '';
};
// The number of the group this piece joins, if it has one.
function _rrNiGroupValue(gid, colKey) {
  gid = String(gid || '');
  if (!gid) return '';
  var pdm = (typeof state !== 'undefined' && state && state.personalData) || {}, v = '';
  Object.keys(pdm).some(function (k) { var p = pdm[k]; if (p && String(p.groupId || '') === gid && _rrNiClean(p[colKey])) { v = _rrNiClean(p[colKey]); return true; } return false; });
  return v;
}
window._rrNextInvWalk = {};   // a NEW set being walked: its number, so every piece gets the same one
// What to fill in for the Add steps' data d: { value, kind: 'next' | 'group' } or null.
window.rrNextInvSuggest = function (d) {
  var col = window.rrNextInvColumn();
  if (!col) return null;
  var pdm = (typeof state !== 'undefined' && state && state.personalData) || {};
  var target = null;
  if (d) {
    if (d._addToGroupKey && pdm[d._addToGroupKey]) target = pdm[d._addToGroupKey];
    if (!target && d._addToGroupInv) {
      Object.keys(pdm).some(function (k) { var p = pdm[k]; if (p && String(p.inventoryId || '') === String(d._addToGroupInv)) { target = p; return true; } return false; });
    }
  }
  if (target) {
    var tv = _rrNiGroupValue(target.groupId, col.key) || _rrNiClean(target[col.key]);
    if (tv) return { value: tv, kind: 'group' };
  }
  var gid = d && d._setGroupId;
  if (gid) {
    var gv = _rrNiGroupValue(gid, col.key) || window._rrNextInvWalk[gid];
    if (gv) return { value: gv, kind: 'group' };
    var nw = window.rrNextInvNext(col.key);
    if (!nw) return null;
    window._rrNextInvWalk[gid] = nw;
    return { value: nw, kind: 'next' };
  }
  var nx = window.rrNextInvNext(col.key);
  return nx ? { value: nx, kind: 'next' } : null;
};
// Fill the Add steps' data once (never over something he typed): returns the suggestion or null.
window.rrNextInvFill = function (d) {
  if (!d || d._nextInvDone) return null;
  var col = window.rrNextInvColumn();
  if (!col) return null;
  d._nextInvDone = true;
  // An add that FINISHES a copy already in his collection (a Quick Entry, a captured
  // row, a photo-only update) keeps that copy's own number — never a new one
  // (review 2026-12-02: the fill-item save would have written over 000123).
  if (d._fillItemMode || d._completingQuickEntry || d._existingInventoryId || d._fillTargetKey || d._updatePdKey || d._photoOnly) return null;
  // A box added on its own for an item he has: which copy it belongs to is decided
  // at save time, so no number is guessed now (a new one would be wrong).
  if (d.boxOnly) return null;
  if (_rrNiClean(d[col.key])) return null;
  var s = window.rrNextInvSuggest(d);
  if (!s) return null;
  d[col.key] = s.value;
  d._nextInvAuto = s.value; d._nextInvKind = s.kind;
  return s;
};
// The copies (outside this group) already holding this number, in words — '' when none.
window.rrNextInvClash = function (val, d) {
  var col = window.rrNextInvColumn();
  var n = window.rrDupColNorm(val);
  if (!col || !n) return '';
  var pdm = (typeof state !== 'undefined' && state && state.personalData) || {};
  var own = '';
  if (d) {
    if (d._setGroupId) own = String(d._setGroupId);
    else if (d._addToGroupKey && pdm[d._addToGroupKey]) own = String(pdm[d._addToGroupKey].groupId || '') || ('inv:' + pdm[d._addToGroupKey].inventoryId);
    else if (d._addToGroupInv) Object.keys(pdm).some(function (k) { var p = pdm[k]; if (p && String(p.inventoryId || '') === String(d._addToGroupInv)) { own = String(p.groupId || '') || ('inv:' + p.inventoryId); return true; } return false; });
  }
  var hits = [];
  Object.keys(pdm).forEach(function (k) {
    var p = pdm[k];
    if (!p || !p.owned || window.rrDupColNorm(p[col.key]) !== n) return;
    if (own && (String(p.groupId || '') === own || ('inv:' + p.inventoryId) === own)) return;
    hits.push(String(p.itemNum || '?'));
  });
  return hits.length ? hits.slice(0, 3).join(', ') + (hits.length > 3 ? ' …' : '') : '';
};
// At save time: an untouched filled-in number already used by now is replaced with
// the next one. Never touches a number he typed himself, or a set's own number.
window.rrNextInvRecheck = async function (d) {
  var col = window.rrNextInvColumn();
  if (!col || !d) return;
  var v = _rrNiClean(d[col.key]);
  if (d._nextInvAuto && d._nextInvKind === 'next' && v === d._nextInvAuto) {
    await window.rrNextInvLoadTrash(col.key);
    var fresh = window.rrNextInvNext(col.key);
    if (fresh && _rrNiCmp(fresh, v) > 0) {
      v = fresh; d[col.key] = fresh; d._nextInvAuto = fresh;
      if (d._setGroupId) window._rrNextInvWalk[d._setGroupId] = fresh;
    }
  }
};
// "How many?" copies each get their OWN number ([stated] Brad 2026-12-02 08:26 CT
// "every piece, every item, gets an individual inventory number"; set pieces still
// share the set's number — 11:00 CT "Set pieces share the set's number, per the plan").
// The first copy keeps the number the save already has; copy 2 onward count on from
// the LARGER of that number and the highest ever used, so no copy repeats a number
// already used (sold and deleted ones too), and each keeps the first one's zeros.
// n = how many copies in all. Returns the numbers for copies 2..n, or [] when there
// is nothing to number (feature off, one copy, or the box does not hold plain digits —
// then every copy keeps what the first has, as before).
function _rrNiPad(s, w) { while (s.length < w) s = '0' + s; return s; }
window.rrNextInvCopyNumbers = async function (d, n) {
  var col = window.rrNextInvColumn();
  n = parseInt(n, 10) || 1;
  if (!col || !d || n <= 1) return [];
  var v = _rrNiClean(d[col.key]);
  if (!/^\d+$/.test(v)) return [];
  await window.rrNextInvLoadTrash(col.key);
  var next = _rrNiPlusOne(v);
  var hi = window.rrNextInvNext(col.key);            // highest ever used + 1
  if (hi && _rrNiCmp(hi, next) > 0) next = _rrNiPad(hi.replace(/^0+(?=\d)/, ''), v.length);
  var out = [];
  for (var i = 1; i < n; i++) { out.push(next); next = _rrNiPlusOne(next); }
  return out;
};
// After a save that really happened (saveWizardItem's finally): the number saved is
// remembered as handed out, so it is never offered again even once deleted.
window.rrNextInvSaved = function (d) {
  var col = window.rrNextInvColumn();
  if (!col || !d) return;
  var v = _rrNiClean(d[col.key]);
  // the last "How many?" copy's number is the highest handed out by this save
  if (/^\d+$/.test(String(d._nextInvCopiesTop || '')) && (!/^\d+$/.test(v) || _rrNiCmp(d._nextInvCopiesTop, v) > 0)) v = d._nextInvCopiesTop;
  if (/^\d+$/.test(v)) {
    var hk = window.rrNextInvHighPref(col.key), hi = '';
    try { hi = _rrNiClean(window.rrPrefRead(hk)); } catch (e) {}
    if (!/^\d+$/.test(hi) || _rrNiCmp(v, hi) > 0) window.rrPrefWrite(hk, v);
  }
};

// "Show them again": forget every "These are fine" for this one column.
window.rrDupColFineClear = function (colKey) {
  var pre = String(colKey) + '|';
  var list = window.rrDupColFineList();
  var keep = list.filter(function (id) { return id.indexOf(pre) !== 0; });
  if (keep.length !== list.length) window.rrPrefWrite(window.RR_DUPCOL_FINE_PREF, keep.length ? JSON.stringify(keep) : '');
};
// The values used more than once:
//   { groups: [{ norm, shown, units: [{ gid, keys: [storeKey…] }] }], fineHidden }
// A unit is one copy, or every copy of one group/set together. Groups are listed in
// value order (numbers by number); units in collection order.
window.rrDupColGroups = function (colKey) {
  var out = { groups: [], fineHidden: 0 };
  var pdm = (typeof state !== 'undefined' && state && state.personalData) || {};
  var fine = {};
  window.rrDupColFineList().forEach(function (id) { fine[id] = true; });
  var byVal = {};
  Object.keys(pdm).forEach(function (k) {
    var p = pdm[k];
    if (!p || !p.owned) return;
    var raw = p[colKey];
    var norm = window.rrDupColNorm(raw);
    if (!norm) return;
    var b = byVal[norm] || (byVal[norm] = { norm: norm, shown: String(raw).replace(/^'+/, '').trim(), units: [], unitOf: {} });
    var gid = String(p.groupId || '').trim();
    if (gid && b.unitOf[gid]) { b.unitOf[gid].keys.push(k); return; }
    var u = { gid: gid, keys: [k] };
    b.units.push(u);
    if (gid) b.unitOf[gid] = u;
  });
  Object.keys(byVal).forEach(function (n) {
    var b = byVal[n];
    if (b.units.length < 2) return;
    if (fine[colKey + '|' + n]) { out.fineHidden++; return; }
    out.groups.push({ norm: n, shown: b.shown, units: b.units });
  });
  out.groups.sort(function (a, b) {
    var na = /^\d+$/.test(a.norm) ? parseInt(a.norm, 10) : NaN, nb = /^\d+$/.test(b.norm) ? parseInt(b.norm, 10) : NaN;
    if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
    if (!isNaN(na) !== !isNaN(nb)) return isNaN(na) ? 1 : -1;
    return a.norm.localeCompare(b.norm);
  });
  return out;
};

// ══ 2026-11-30 — SORT BY MORE THAN ONE COLUMN (multisort) ═════════════════════
// PLAN_2026-11-30_MULTI_SORT.md ([stated] Brad 20:45 CT "yes"). Customer Paul Harris:
// Reporting Mark, then Road Number. The words and the number of levels; the
// behaviour is browse.js _collSortLevels / _collSortLineHtml / _collColumnSort.
const RR_MULTI_SORT = {
  max: 3,
  sortedBy: 'Sorted by',
  sortBy: 'Sort by',
  thenBy: 'then by',
  pick: 'Pick a column',
  clear: 'Clear',
  flipTip: 'Flip this one — A to Z, or Z to A',
  dropTip: 'Stop sorting by this one',
  // 2026-12-03 (cardsort — PLAN_2026-12-03_PAUL_ITEM_PAGE_AND_PHONE_SORT.md; [stated] Brad 11:41 CT
  // "yes" to: add the line only when the sort uses something the card doesn't already show). The
  // columns a phone card already shows (maker badge, item number + variation, road name, type). A
  // sort on these alone adds nothing to the cards; any other sorted column puts ONE line at the top
  // of each card with every sorted column's value, in sort order ("GTW 620549"). browse.js
  // _collSortCardLine is the one reader.
  onCard: ['mfr', 'num', 'var', 'type', 'roadName'],
};
if (typeof window !== 'undefined') window.RR_MULTI_SORT = RR_MULTI_SORT;

// ══ 2026-11-29 — IMPORT ROUND TRIP (importroundtrip) ════════════════════════
// PLAN_2026-11-29_IMPORT_ROUND_TRIP.md ([stated] Brad 15:06 CT "Yes for 1" plan,
// 15:44 CT "Yes" build; drift audit #1 + #2). What Export Full Collection
// writes, Import a Spreadsheet can bring back. The import's destinations are
// EVERY collection column (PERSONAL_SCHEMA, app.js) EXCEPT the ones named here,
// each with its reason — never a hand-kept list of what IS importable
// (import_round_trip_tests fails when a new column is neither). An export file
// still CARRIES the link columns (Inventory ID, Master Key, Master Row ID, Era):
// the import reads them to find the catalog row and to spot a copy already in
// the collection, but never writes them as they are.
const RR_IMPORT_NOT_DESTINATIONS = {
  inventoryId:          'a new number is made for every imported copy (numbers belong to each collection)',
  importBatch:          'set to THIS import, so one tap undoes it',
  masterKey:            'the catalog link is found again through the app’s own resolver, never copied',
  masterRowId:          'the catalog link is found again through the app’s own resolver, never copied',
  era:                  'the catalog the copy belongs to comes with its catalog link (Manual when there is none)',
  masterDescription:    'filled from the catalog when the row is written',
  variationDescription: 'filled from the catalog when the row is written',
  transferredTo:        'written only by a collection move',
  transferredFrom:      'written only by a collection move',
};
if (typeof window !== 'undefined') window.RR_IMPORT_NOT_DESTINATIONS = RR_IMPORT_NOT_DESTINATIONS;
// Columns that come back ONLY from a Rail Roster export — they hold the app's
// own links (a group, a set, a paired engine, a Drive folder, the day the app
// stored the copy). On any other sheet a column of that name means something
// else ("Group" = Disney), so they are never offered there, nor to the
// automatic setup (review 2026-11-29).
const RR_IMPORT_EXPORT_ONLY = {
  groupId: 'groups copies together — a group made in this app',
  setId: 'a set made in this app',
  matchedTo: 'the engine / tender this copy is paired with in this app',
  photoItem: 'a Drive photo folder this app made',
  photoBox: 'a Drive photo folder this app made',
  stockPhotoLink: 'written only by Find stock photos',
  dateAdded: 'the day the app stored the copy',
  quickEntry: 'the app’s "needs details" mark',
  // second review 2026-11-29: an everyday sheet's description and grade go to
  // Your Description / Your Grade (never two description or condition columns
  // fighting over one item); an export carries the app's own two as they are
  description: 'an everyday sheet’s description is Your Description',
  condition: 'an everyday sheet’s grade is Your Grade (the grade step converts it)',
};
if (typeof window !== 'undefined') window.RR_IMPORT_EXPORT_ONLY = RR_IMPORT_EXPORT_ONLY;
// The words the import says about it (one place).
const RR_IMP_ROUND_TRIP = {
  alreadyHere: '{n} already in your collection — not added again',
  alreadyHereOne: '1 already in your collection — not added again',
  catalogCol: '— catalog facts, not imported —',
  linkCol: '— used to find the catalog row —',
  appCol: '— filled in by the app —',
  emptyCol: '— empty in this file —',
  varNote: 'Variation {v} — not in the catalog for this item',
  stickerClash: '{n} sticker code(s) left off — another item in your collection already has that sticker',
  folderClash: '{n} photo folder link(s) left off — another item in your collection already uses that folder',
  looseQuotes: 'A quote mark in this file was never closed — it was read as an ordinary character. Check the columns below.',
  exportSeen: 'This is a Rail Roster export — every column goes back where it came from.',
  nothingNew: 'Everything in this file is already in your collection — nothing to add.',
};
if (typeof window !== 'undefined') window.RR_IMP_ROUND_TRIP = RR_IMP_ROUND_TRIP;

// ══ 2026-11-24 — "NOW IN THE CATALOG" (catalognow) ═════════════════════════
// PLAN_2026-11-24_HAND_TYPED_NOW_IN_CATALOG.md ([stated] Brad 11:30 CT "a
// collection button that checks their list for manual entries, see if its
// cataloged now, show each line item and what would update. then it would
// leave what they input in its notes", 11:31 "once they okay it, it would then
// update their list"; the name: 13:27 CT "yes"). Customer Bob's idea. Every
// word of the tool is here; tools.js (rrCatalogNowList / runCatalogNow /
// rrCatalogNowApply) reads it. {n} = a count, {num} = an item number,
// {date} = a date, {what} = what the member typed, {maker} = a maker.
const RR_CATALOG_NOW = {
  // WHO sees it — the section's ONE switch (the RR_QUIET_RENEW shape):
  //   'off' — nobody · 'owners' — RR_OWNER_EMAILS only · 'all' — every member
  // [stated] Brad 2026-11-24 13:57 CT "owners now, until i can test it".
  // 2026-11-25: hand-test T-2026-11-25-06 PASSED on the live app (his laptop, his
  // owner account); opened to every member on his say-so, for customer Bob's
  // hand-typed entries.
  who: 'all',
  name: 'Now in the catalog',
  note: 'Hand-typed items the catalog has now',
  desc: 'Checks the items you typed in by hand against the catalog. When the catalog has one now, you see what you typed beside the catalog’s entry, and you choose which to update. Nothing changes until you say so.',
  button: 'Check my hand-typed items',
  notLoaded: 'Collection data not loaded yet. Open My Collection first, then come back.',
  none: '✓ Nothing to update — none of your hand-typed items is in the catalog yet.',
  found: '{n} of your hand-typed items {are} in the catalog now. Tick the ones to update.',
  yours: 'What you typed',
  theirs: 'The catalog’s entry',
  keeps: 'Stays exactly as it is: condition, price, worth, photos, box, dates, location and your notes.',
  noteAdds: 'What you typed is added to the item’s notes.',
  pick: 'Which one is yours?',
  choose: 'Choose…',
  notSure: 'Not sure of the variation',
  tick: 'Update this one',
  go: 'Update the ticked items',
  goNone: 'Tick at least one item first.',
  busy: 'Updating…',
  done: '✓ Updated — now a catalog entry',
  failed: 'Not updated — left as it was. {why}',
  gone: 'That item is no longer in your collection — refresh and try again.',
  offline: 'Connect to the internet to update — nothing was changed.',
  undo: 'Put it back',
  undone: '✓ Put back — as you typed it',
  summary: '{n} updated.',
  summaryLeft: '{n} updated, {m} left as they were.',
  noteLine: 'Entered by hand{date} as: {what}',     // ADDED to the notes, never replacing them
  noteDate: ' {date}',
  leftOut: 'Not checked here: sets, pieces saved in a group, and items with no maker.',
  noMaker: '{n} hand-typed {items} no maker, so the catalog cannot be checked for {them}. Set the maker in Check Makers first.',
  nudge: '{n} of your hand-typed items {are} in the catalog now',
  nudgeGo: 'Take a look',
  maxNote: 500,                               // the notes line is cut to this many characters
  // 2026-12-17 (catnowgroup, PLAN_2026-12-08_UNTIED_ITEM_OFFERED_BACK.md + its
  // addendum — [stated] Brad 2026-12-17 20:13 CT "yes"; customer Bob's MTH
  // 30-1906-1): an item grouped ONLY with its own pieces (its -BOX / -IS / -MBOX)
  // and the one tender paired to it is offered too. A tender is told by the
  // catalog's tender list, a Type with "tender" in it, or the words the app
  // itself writes on a tender's notes when it saves an engine + tender (the
  // Add screen: "Set price on item …", Quick Entry: "paired with …").
  tenderNote: /paired with|set price on item/i,
  piecesLeft: 'Its {what} could not be updated this time. Press “Put it back”, then update it again to bring {it} along.',
  piecesNotBack: 'Its {what} could not be put back this time. Press “Put it back” again to bring {it} back too.'
};
// Is the tool on for the person signed in? Like every owner-only feature it is
// hidden while recording mode is on. ONE place: the section, the scan and every
// write ask this.
function rrCatalogNowOn() {
  var w = String(RR_CATALOG_NOW.who || 'off');
  if (w === 'all') return true;
  if (w !== 'owners') return false;
  try {
    if (typeof rrRecordingMode === 'function' && rrRecordingMode()) return false;
    return typeof rrIsRealOwner === 'function' && rrIsRealOwner();
  } catch (e) { return false; }
}
if (typeof window !== 'undefined') { window.RR_CATALOG_NOW = RR_CATALOG_NOW; window.rrCatalogNowOn = rrCatalogNowOn; }

// ══ 2026-11-13 — "BOUGHT FROM": the words, and where the box must be ════════
// (boughtfrom; [stated] Brad 20:12 CT "Yes"). A collector entering N scale cars
// by hand: the Purchase screen of a manual entry had no Bought From, and Update
// Info had none for any item — so it could never be added afterwards. The box
// is ONE piece now (wizard.js rrBoughtFromStepHtml / rrBoughtFromChoices /
// rrBoughtFromWire) drawn in three places: the catalog Purchase & Value step,
// the manual Purchase & Value step, and Update Info.
// `money` = the purchase fields every one of those three must offer; the guard
// test (tests/bought_from_tests.js) fails if one of them is missing one.
const RR_BOUGHT_FROM = {
  ask: 'Bought From (optional)',     // the Add steps
  label: 'Bought From',              // Update Info
  none: '—',                    // Update Info, nobody chosen
  money: ['userEstWorth', 'priceItem', 'purchasedFrom', 'datePurchased'],
};
if (typeof window !== 'undefined') window.RR_BOUGHT_FROM = RR_BOUGHT_FROM;

// ══ FIND BY ID — every save finds the item where it is NOW (sheets.js rrWhereIsRow) ══
// [stated] Brad 2026-11-04 20:55 CT "Yes" to PLAN_2026-11-04_FIND_BY_ID.md. When
// another device removed something higher up, every row below moved; the app
// now finds the item by its Inventory ID and saves where it is, instead of
// refusing. These are the only times it still stops, and the words it uses.
// retryWaitsMs: how long to wait between asks when Google is busy (429 / a
// server hiccup) before giving up WITHOUT writing — never "write anyway".
const RR_FIND_BY_ID = {
  retryWaitsMs: [3000, 8000, 15000],
  gone: 'No. {num} was removed on another device \u2014 nothing was changed.',
  twice: 'No. {num} is in your sheet twice, so nothing was changed (the app will not guess which one). Refresh, then try again.',
  busy: 'Google is busy right now, so nothing was saved. Try again in a minute.',
  saleKept: 'The sale of No. {num} is saved, but it is still in your collection \u2014 open it and remove it, or refresh and try again.',
  saleStopped: 'No. {num} could not be found in your collection right now, so the sale was not recorded. Refresh, then try again.',
  outboxDropped: 'A change to No. {num} was not sent \u2014 that item was removed on another device.',
};
if (typeof window !== 'undefined') window.RR_FIND_BY_ID = RR_FIND_BY_ID;

// ══ THE BUILT-IN STORE — ONE place (2026-11-24, trainzfirst) ═══════════════
// [stated] Brad 2026-11-24 16:53 CT: "we need to have trainz.com listed here at
// the top already for all users without them having to do anything" (the gift
// list's My Stores) and "i want trainz.com already pre selected here first"
// (Need a part's store list) → 16:55 CT "okay". This REVERSES the September
// rule "no store is ever pre-loaded" (v0.9.1760) for this one store, on Brad's
// word. Read by gift-list.js (first under My Stores, the store pick starts on
// it) and maintenance.js (first in Need a part's store list, picked until the
// member picks something else). Name it nowhere else.
//   name  what a member reads      site  its web address, no www.
const RR_BUILTIN_STORE = { name: 'Trainz', site: 'trainz.com' };
if (typeof window !== 'undefined') window.RR_BUILTIN_STORE = RR_BUILTIN_STORE;

// ══ SUGGESTED VIDEO CHANNELS — ONE place (2026-11-28, suggestchan) ═════════
// [stated] Brad 2026-11-27 23:52 CT "we need to add his channel to the
// maintenance videos as a prefilled channel" (Mike Moore, Toy Train Tips And
// Tricks, whose Rail Roster demo video went up 2026-11-22) → 2026-11-28 07:29
// CT "for Mike, no, just leave it as a drop down selection". Listed in the
// Toolbox's Repair Videos channel list for everyone with the Toolbox, marked
// "Suggested", NEVER the starting pick ("All of YouTube" stays first; being
// picked first is for Trainz in the store list only). Drawn beside the
// member's own channels by maintenance.js, never written into them; a member
// can take one off (remembered in maint_yt_channels_hidden). Video channels
// only — the store lists get nothing from here. Name them nowhere else.
//   name    what a member reads     handle  the YouTube @handle
const RR_SUGGESTED_CHANNELS = [
  { name: 'Toy Train Tips And Tricks', handle: '@ToyTrainTipsAndTricks' }
];
if (typeof window !== 'undefined') window.RR_SUGGESTED_CHANNELS = RR_SUGGESTED_CHANNELS;

// ══ THE GIFT WISH LIST — Stage 1, owner-only beta (gift-list.js) ══════════
// [stated] Brad 2026-10-31: turn the Want list into a birthday / Christmas
// wish list the collector gives his wife — the items, about what they cost,
// where to buy them; he checks every link before it goes out; owner-only for
// now. Every setting the gift list uses lives HERE (feedback_centralized_config).
//   feature          the switch name — rrFeatureOn(feature): owners always,
//                    recording mode never, others when the beta list says so
//   headers          the "Gift List" tab's row 1 (the tab name itself is
//                    registered where it is born, in gift-list.js)
//   maxLinks         store links one item can carry
//   disclosure       [stated] Brad 07:03 CT "yes" — shown only when a link
//                    carries a store code (RR_AFFILIATE)
//   suggestedStores  OFFERED as "+ Name" — never added on their own. Empty
//                    since 2026-11-24: Trainz moved up to RR_BUILTIN_STORE
//                    (always listed). Still [stated] Brad 2026-10-27: Trainz
//                    "plastered over every button" is not wanted.
const RR_GIFT = {
  feature: 'giftlist',
  // 2026-11-25 (giftmax): 'Don't Go Over' added at the END (column L) — never in the middle
  headers: ['Item Number', 'Variation', 'On Gift List', 'About Price', 'Store 1', 'Link 1', 'Checked 1',
            'Store 2', 'Link 2', 'Checked 2', 'Notes', 'Don\u2019t Go Over'],
  maxLinks: 2,
  title: 'Gift ideas',
  footer: 'Made with The Rail Roster.',
  disclosure: 'Some links on this list may earn The Rail Roster a small commission, at no extra cost to you.',
  suggestedStores: [],
  // "Find it at …" for a store with its OWN search page: {q} = maker + number
  // ([stated] Brad 2026-11-07, Trainz: their search, not Google's; checked
  // 2026-11-07 — "Lionel 2245P" lists the Texas Special first). Any store not
  // here is searched on Google, limited to its website.
  storeSearch: { 'trainz.com': 'https://www.trainz.com/search?q={q}' },
  mailUrlMax: 7500,
  // ── Stage 2 (2026-11-05, PLAN_2026-11-04_GIFT_LIST_STAGE2_AND_BOUGHT.md) ──
  // What the gift list says about a store link once the store has been read
  // (rrStoreProduct, store-links.js). {price} is the store's price.
  words: {
    checking: 'Checking the store\u2026',
    inStock: 'In stock',
    soldOut: 'Sold out',
    gone: 'This link no longer works',
    goneHelp: 'The store took this page down. Remove it and find the item again, or use your other store.',
    unreadable: 'This store\u2019s page can\u2019t be read \u2014 check it yourself.',
    storePrice: 'Store price {price}',
    useStorePrice: 'Use store price',
    checkAll: 'Check prices and links',
    checkingAll: 'Checking every store link\u2026',
    leftOff: '{n} link(s) no longer work and were left off. Go back to fix them.',
    // 2026-12-05 (giftbob, [stated] Brad 17:03 CT "Make sure every item has a
    // store or a link or it don't go on the list"): HIS words only, never sent
    needStore: 'Needs a store before it goes on the list.',
    needStoreLeftOff: 'Left off — these need a store ({n}):',
    noneReady: 'None of the ticked items has a store yet. Go back and add where to buy each one.',
    // two versions of one item on the list, with no description to tell them apart
    anotherVersion: 'version {n}',
    // 2026-11-25 (giftmax, [stated] Brad 2026-11-07 "max price don't go over
    // this price kind of thing to help the wife not overspend" → 2026-11-25
    // 16:40 CT "Don't go over"): the per-item limit. maxLine is what family
    // reads ({price} = the limit) — the family page (gift/index.html) carries
    // the same words; overLimit is for the collector only, never sent.
    maxLabel: 'Don\u2019t go over',
    maxPlaceholder: 'limit',
    maxLine: 'Please don\u2019t spend more than {price}',
    overLimit: 'Store price is over your limit',
    // 2026-12-06 (giftbought, customer Bob: "select the store", from the places he bought his trains;
    // [stated] Brad 18:53 CT "Yes"): the contacts he has bought from, offered as stores ({n} = items bought there)
    fromButton: '+ {name} · bought {n} here',
    fromNoWeb: 'add their website to use it here',
    fromMore: 'more…',
    needWeb: 'Add their website so your family can click through to it.',
    checkWeb: 'This is their website — check it, then press Save.',
  },
  // 2026-12-06 (giftbought): how many "bought from" places show before "more…"
  fromStoresMax: 6,
  // ── the family gift page (2026-11-05, Release B of the same plan) ──
  // [stated] Brad 2026-10-31 07:02 CT the bought boxes "should be hidden from
  // the main user"; 2026-11-05 05:19 CT "yes" to hiding the marks on the page
  // behind an "I'm shopping for …" tap. The list is kept on The Rail Roster's
  // backend (relay v5.0 gift_publish) under one code per account; the page
  // is gift/index.html on the website. The APP never asks for the marks.
  family: {
    pageUrl: 'https://therailroster.com/gift/?l={code}',
    title: 'Family link',
    explain: 'Your family opens this link, sees the list and marks what they bought \u2014 so nobody buys the same thing twice. You will never see what was marked.',
    turnOn: 'Turn on the family link',
    copy: 'Copy the link',
    copied: 'Link copied.',
    stop: 'Stop sharing',
    keep: 'Keep sharing',
    stopAsk: 'Stop sharing your gift list? The family link stops working, and what was marked as bought is deleted.',
    stopped: 'Sharing stopped \u2014 the family link no longer works.',
    notYet: 'The family link isn\u2019t ready yet \u2014 try again later.',
    // 2026-11-07 (giftfixes): no answer from the server is NOT "not ready"
    noConnect: 'Couldn\u2019t connect \u2014 check your connection and try again.',
    refused: 'The family link couldn\u2019t be turned on \u2014 try again in a minute.',
    textFull: 'Sending the full list instead.',
    turningOn: 'Turning on\u2026',
    // Text = one line + the link ([stated] Brad 2026-11-07 08:12 CT "do 1")
    textShort: '{title} \u2014 see the list and mark what you\u2019ve bought: {link}',
    textAsk: 'A text sends a short link to your list. Turn on the family link?',
    textAskOk: 'Turn on and text',
    textAgain: 'The family link is on \u2014 tap Text again to send it.',
    textLine: 'See the list and mark what you\u2019ve bought: {link}',
    printLine: 'Scan this code to see the list online and mark what you bought.',
    // 2026-12-05 (giftbob): Text on a COMPUTER (customer Bob, Windows: the share box offered his phone and
    // nothing arrived) — the text is copied and shown with a code his phone's camera opens in Messages
    textBoxTitle: 'Text it from your phone',
    textBoxHelp: 'Scan this code with your phone’s camera — your messages open with the text filled in. Pick who it goes to and send. Or paste it into any message.',
    textBoxCopied: 'The text is copied.',
    textBoxCopy: 'Copy the text',
    textBoxClose: 'Done',
    textBoxLong: 'This text is too long for a code — paste it into a message instead.',
    textBoxCopyHint: 'Press \u201cCopy the text\u201d to copy it.',
    // 2026-12-05 (giftbob): nothing ready while the family link is on — the page keeps the last list sent
    staleFamily: 'Your family link still shows the last list you sent. Add a store to an item to update it, or stop sharing.',
  },
};
if (typeof window !== 'undefined') window.RR_GIFT = RR_GIFT;

// ══ CONTACT US (2026-12-05 giftbob) ══════════════════════════════════════════
// The words of the Contact box's email door (app-pages.js rrContactEmail /
// rrContactCopy). On a computer "Send an Email" opens the web email page;
// the address shows with a Copy button so it works on any computer.
const RR_CONTACT = {
  subject: 'The Rail Roster',
  addressLabel: 'Our address:',
  copy: 'Copy',
  copied: 'Address copied.',
  mailApp: 'Or use the mail program on this computer',
};
if (typeof window !== 'undefined') window.RR_CONTACT = RR_CONTACT;

// ══ "ADD FROM A LINK" (2026-12-02 addlink) ═══════════════════════════════════
// PLAN_2026-12-02_ADD_FROM_A_LINK.md — [stated] Brad 11:28 CT "copy the link and
// put it on my wish and want list. if its a catalog number, we should be able to
// add it to both", 11:37 CT "just links from hobby stores", 11:44 CT "yes".
// One button on the Want list and on the gift list: paste a store's product
// page, the store reader (rrStoreProduct, store-links.js) fills in its name,
// price and maker; a catalog item is asked "Is this it?" (found WITH the maker,
// never by a number alone); anything else goes on as the collector's own item.
// The code lives in app-pages.js (rrAddLinkOpen); every word it shows is here.
const RR_ADD_LINK = {
  // An own item's item number: this prefix and a code made when it is added
  // (LINK-MI4K2X7Q) — unique on every device, and NEVER shown on any screen.
  ownCode: 'LINK-',
  // How many catalog items "Which one is it?" offers at most.
  maxChoices: 6,
  // How many numbers from the page's part number and name are tried.
  maxNumbers: 8,
  // 2026-12-03 (linknumtype): an own item's Type. The first rule whose words are
  // in the store page's name gives the starting answer; he can change it, or
  // leave it blank.
  // 2026-12-04 (wanttype, [stated] Brad 10:05 CT "yes" → 10:22 CT "yes, please
  // check the other filters too"): ONE list of types. The Type box, the Want
  // list's Type column and its Type filter all use THE type groups My Collection
  // uses (type-groups.js TYPE_BUCKETS) — the old ten words that sat here ("Steam
  // Engine", "Freight Car" …) never matched the catalog's ("Steam Locomotive",
  // "Boxcar" …), so the filter missed nearly every catalog item. Each rule names
  // a group id (tests/wanttype_tests.js fails on one that is not a group).
  // Brad's 3rd Rail 844 page "… FEF-3 4-8-4 w/Tender #844 …" never says "steam",
  // so the Tender rule used to win: a tender BY ITSELF ("tender only", "tender
  // for …") is a Tender; a steam wheel arrangement (single digits: 4-8-4,
  // 2-8-8-4, 4-6-6-2 — never an MTH number like 20-3301-1) or an engine sold WITH
  // its tender is a steam engine. No look-behind in these patterns: older
  // iPhones cannot read one, and a pattern that fails to read is skipped.
  typeWords: [
    { type: 'Set', re: '\\b(train set|starter set|ready[- ]to[- ]run set|freight set|passenger set)\\b' },
    // (reviews 2026-12-04) "WITH its tender" = an engine: "w/", "with", "&" or "and", then up to two words
    // ("Hudson with 2046W Tender"), then "tender". A tender by itself — the name says tender, says no
    // "with tender", and either names a tender part ("tender only / for / shell / trucks …") or no engine
    // at all ("Pennsylvania K4 4-6-2 Tender", "Tender - For 4-6-4") — is a Tender. Look-AHEADs only
    // (older iPhones read those; never a look-behind).
    { type: 'Tender', re: '^(?!.*(\\bw/\\s*|\\bwith\\s+|&\\s*|\\band\\s+)(\\S+\\s+){0,2}tender\\b)(?=.*\\btender\\b)(.*\\btender\\s+(only|for|shell|trucks?|body|frame|chassis|parts?)\\b|(?!.*\\b(steam|locomotive|loco|engine)\\b).*)' },
    // a wheel arrangement's middle group may be two digits (2-10-4, 4-12-2, 2-10-10-2); it reads steam
    // unless the name says diesel or electric ("Atlas 0-4-0 Diesel Switcher"); "steam crane / era /
    // whistle" is not an engine
    { type: 'Steam Locomotive', re: '\\bsteam\\b(?!\\s+(crane|era|whistle))|(\\bw/\\s*|\\bwith\\s+|&\\s*|\\band\\s+)(\\S+\\s+){0,2}tender\\b|^(?!.*\\b(diesel|electric)\\b).*(^|[^\\d-])\\d(-\\d{1,2}){2,4}($|[^\\d-])' },
    { type: 'Diesel Locomotive', re: '\\b(diesel|gp-?\\d+|sd-?\\d+|f-?3|f-?7|e-?8|rs-?3|fa-?2|switcher)\\b' },
    { type: 'Electric Locomotive', re: '\\b(electric locomotive|gg-?1|ep-?5|e-?33|e-?44)\\b' },
    { type: 'Caboose', re: '\\bcaboose\\b' },
    { type: 'Tender', re: '\\btender\\b' },
    { type: 'Passenger Car', re: '\\b(passenger|coach|pullman|observation|diner|dining|sleeper|baggage|combine|vista ?dome)\\b' },
    { type: 'Vat Car', re: '\\bvat car\\b' },
    { type: 'Reefer', re: '\\b(reefer|refrigerator car)\\b' },
    { type: 'Stock Car', re: '\\bstock car\\b' },
    { type: 'Tank Car', re: '\\btank car\\b' },
    { type: 'Hopper', re: '\\bhopper\\b' },
    { type: 'Gondola', re: '\\bgondola\\b' },
    { type: 'Flatcar', re: '\\bflat ?car\\b' },
    { type: 'Intermodal', re: '\\b(auto carrier|auto rack|well car|intermodal|container car|piggyback)\\b' },
    { type: 'Boxcar', re: '\\bbox ?car\\b' },
    { type: 'Transformer/Power', re: '\\b(transformer|power supply|power pack)\\b' },
    { type: 'Trolley', re: '\\btrolley\\b' },
    { type: 'Motorized Unit', re: '\\b(motorized|handcar|speeder)\\b' },
    // 2026-12-05 (vehicletype): the ONE vehicle pattern (RR_TYPE_WORDS above) — after every rail body ("Flatcar with
    // Tow Truck" is a flatcar), before Accessory
    // (guarded: a missing rule must never stop this whole file loading — review 2026-12-05; '(?!)' matches nothing)
    { type: 'Vehicle', re: (function () { try { var v = RR_TYPE_WORDS.filter(function (r) { return r[0] === 'Vehicle'; })[0]; return v ? v[1].source : '(?!)'; } catch (e) { return '(?!)'; } })() },
    { type: 'Accessory', re: '\\b(accessory|station|signal|crossing|tower|building|bridge|billboard)\\b' }
  ],
  words: {
    button: '＋ Add from a link',
    title: 'Add from a link',
    help: 'Copy the address of the item’s page on a hobby store’s website, then paste it here.',
    placeholder: 'paste the item’s page address',
    reading: 'Reading the store’s page…',
    notLink: 'That is not a web page address. Copy the address from the store’s page and paste it.',
    gone: 'This link no longer works — the store took the page down. Find the item on the store’s website again and copy the new address.',
    unreadable: 'This store’s page can’t be read — type the name and price yourself. The link is kept.',
    isThis: 'Is this it?',
    several: 'Which one is it?',
    none: 'None of these — add it as my own item',
    ownNote: 'Not in the catalog — it goes on your Want list as your own item.',
    nameLabel: 'Name',
    makerLabel: 'Maker',
    // 2026-12-03 (linknumtype): an own item's number and type
    numLabel: 'Item #',
    typeLabel: 'Type',
    typeNone: '— no type —',
    priceLabel: 'What do you expect to pay?',
    storePrice: 'Store price {price}',
    alsoGift: 'Also put it on my gift list',
    add: 'Add to my Want list',
    cancel: 'Cancel',
    needLink: 'Paste the item’s page address first.',
    needName: 'Type a name for it first.',
    needPick: 'Pick the item, or “None of these”.',
    alreadyWant: 'That item is already on your Want list.',
    alreadyLink: 'That link is already on your Want list.',
    ownedNote: 'You already have one in your collection: {label}.',
    // a catalog item that comes as a set (an F3's dummy A, its B unit) — {kind} is AA / AB / ABA
    setAsk: 'What does this page sell?',
    setOne: 'Just {num}',
    setMany: 'The {kind} set — {nums}',
    added: '✓ Added to your Want list',
    addedGift: '✓ Added to your Want list and your gift list',
    giftOnly: '✓ Already on your Want list — now on your gift list too',
    needSignIn: 'Sign in to add to your Want list.',
    // the Want list holds one entry per item number
    alreadyNum: 'Your Want list already has a {maker} {num}. It holds one item per number, so this one can’t be added.',
    // a set whose lead was saved and a later piece was not
    partly: 'Added — but {n} piece(s) of the set could not be saved. Add the missing piece(s) with the Want list’s normal Add.',
    // editing an own item (⋯ on its row)
    edit: '✎ Edit',
    editTitle: 'Edit your item',
    priorityLabel: 'Priority',
    save: 'Save',
    saved: '✓ Saved',
    editNotYet: 'This item is still being saved — try again in a moment.',
    ownTag: 'Your own item',
    storePage: '🔗 Store page',
    gotItOwn: 'Adding {name} — check each step and press Next.'
  }
};
if (typeof window !== 'undefined') window.RR_ADD_LINK = RR_ADD_LINK;

// ══ THE CONTACTS TAB's read range — ONE place (2026-11-07, giftfixes) ═══════
// Both loaders read it: contacts.js _load and the background load in
// app-data.js. The background load read 'A2:P' — one column short — so every
// refresh dropped column Q, "Preferred Vendor": the gift list's stores and the
// photo inbox's store search lost every store until the Contacts page was
// opened again (found in Brad's hand-test 2026-11-07, "No stores yet").
// tests/giftfixes_tests.js holds it equal to contacts.js's HEADERS.
const RR_CONTACTS = {
  readRange: 'A2:Q',
  // 2026-12-04 (contactsort — PLAN_2026-12-04_CONTACTS_SORT_FILTER.md; customer Paul Harris; [stated]
  // Brad 12:45 CT "build it and then ship it"). The built-in chips, ONE list: the edit form's chip
  // rows AND the Contacts page's filter chips read these (contacts.js). American Flyer added
  // ([stated] Brad 11:03 CT "yes").
  eraChips: ['Prewar', 'Postwar', 'Modern', 'All Eras'],
  specialtyChips: ['Lionel', 'American Flyer', 'MTH', 'Atlas', 'Menards', 'Parts', 'Repairs', 'Paper', 'Sets'],
  // The Contacts page's "Sort by" choices ([stated] Brad 11:02 CT "yes" to these five). kind is the
  // shared sort key (browse.js rrSortKey: text / count; 'date' is an ISO day); dir is the first
  // direction. The first one is the page's default (last name, as before). A blank sorts last.
  sorts: [
    { key: 'last',     label: 'Last name',               kind: 'text',  dir: 'asc' },
    { key: 'business', label: 'Business name',           kind: 'text',  dir: 'asc' },
    { key: 'added',    label: 'Newest added',            kind: 'date',  dir: 'desc' },
    { key: 'met',      label: 'Where met',               kind: 'text',  dir: 'asc' },
    { key: 'bought',   label: 'Most items bought from',  kind: 'count', dir: 'desc' },
  ],
  // Several specialty chips show contacts with ANY of them ([stated] Brad 11:34 CT "either").
  words: {
    sortBy: 'Sort by',
    flipTip: 'Flip the order',
    filter: 'Show only',
    preferred: '\u2605 Preferred vendors',
    bought: 'Bought from',
    clear: 'Clear',
    showing: 'Showing {n} of {t} contacts',
    none: 'No contacts match.',
  },
};
if (typeof window !== 'undefined') window.RR_CONTACTS = RR_CONTACTS;

// ══ THE STORE READER's settings (rrStoreProduct, store-links.js) ══════════
// [stated] Brad 2026-11-05 05:22 CT "any reason we can't do both?" → "yes".
//   direct     stores the APP reads itself. Each origin must ALSO be on the
//              page's security list (index.html rr-csp, connect-src) —
//              tests/gift_stage2_tests.js holds the two lists together.
//              Every other store is read through the backend (relay
//              'store_read', v5.0+).
//   timeoutMs  how long one read may take before it counts as "can't read"
const RR_STORE_READ = {
  direct: [
    { site: 'trainz.com',          origin: 'https://www.trainz.com' },
    { site: 'mrmuffinstrains.com', origin: 'https://mrmuffinstrains.com' },
  ],
  timeoutMs: 8000,
};
if (typeof window !== 'undefined') window.RR_STORE_READ = RR_STORE_READ;

// ══ TRACKING CODES taken off a store link (rrStripTrackers, store-links.js) ══
// 2026-11-07 (giftfixes): a Trainz link copied from a Google result carried
// "?srsltid=AYCX9…" into the email and onto the printout. These ad/search
// tracking codes are dropped from a pasted gift-list link and again when a
// message is built; everything else in the address (a variant=…) is kept.
const RR_LINK_TRACKERS = {
  names: ['srsltid', 'gclid', 'gbraid', 'wbraid', 'gclsrc', 'dclid', 'fbclid', 'msclkid', 'yclid', 'igshid', 'mc_cid', 'mc_eid', '_gl', '_ga'],
  prefixes: ['utm_'],
  // 2026-11-10 (testing chat, hand-test T-2026-11-07-02; [stated] Brad 06:01 CT
  // "yes" to fixing it): a store's OWN search tags the links it lists. Cut only
  // on that store's website — another site may use the same word for the item.
  // Trainz: its search results add queryId + objectId; the product page is the
  // same without them.
  hosts: { 'trainz.com': ['queryId', 'objectId'] },
};
if (typeof window !== 'undefined') window.RR_LINK_TRACKERS = RR_LINK_TRACKERS;

// ═══════════════════════════════════════════════════════════════
// PRINTING A REPORT — 2026-11-02 ([stated] Brad "yes" to the plan; hand-test
// T-2026-10-31-02 FAILED: the print preview carried the app's "left menu and
// buttons"). Print no longer sends the APP to the printer and hopes a list of
// "hide this" rules catches everything: it copies the report (the preview's
// report area only) onto its own white page in a new tab and prints THAT —
// the Gift list's way (gift-list.js). report-export.js printReportWithPhotos
// is the one door; these are its words and its paper look.
//   strip  — what never goes on paper even when it sits inside the report
//            area (buttons, boxes, pickers); anything hidden on screen and
//            every on-click are dropped as well
//   css    — the print page's whole look: black on white, no backgrounds, so
//            it reads the same whether or not "Background graphics" is ticked.
//            Named colours only (the paper is its own page: the app's colour
//            tokens do not reach it — as the Gift list's print page)
// ═══════════════════════════════════════════════════════════════
const RR_REPORT_PRINT = {
  making: 'Getting your report ready to print…',
  blocked: 'Your browser blocked the print page — allow pop-ups for this site and press Print again.',
  failed: 'The print page could not be made — try again.',
  printed: 'Printed',
  strip: 'button, input, select, textarea, script, style, link, iframe, .btn-export, .report-controls, #wup-controls',
  css: '*{box-sizing:border-box}'
    + 'body{font-family:Arial,Helvetica,sans-serif;color:black;background:white;margin:0;padding:18px 22px;font-size:11pt}'
    + 'h1.rp-title{font-size:17pt;margin:0 0 2px}.rp-when{font-size:9pt;color:dimgray;margin:0 0 12px}'
    + '.ins-report-header,.ins-report-totals{background:none!important;color:black!important;border-radius:0!important;padding:0!important;margin:0 0 8px!important}'
    + '.ins-report-header{border-bottom:2px solid black!important;padding-bottom:6px!important}'
    + '.ins-report-title{font-size:17pt;font-weight:bold;color:black!important}'
    + '.ins-report-subtitle,.ins-report-meta,.ins-report-meta *,.ins-report-totals *{color:black!important}'
    + '.ins-report-meta{display:flex;flex-wrap:wrap;gap:4px 18px;font-size:10pt;margin-top:4px}'
    + '.ins-report-totals{display:flex;flex-wrap:wrap;gap:4px 18px;font-size:10pt;align-items:baseline}'
    + 'table{width:100%;border-collapse:collapse;font-size:9.5pt;page-break-inside:auto}'
    + 'thead{display:table-header-group}tr{page-break-inside:avoid}'
    + 'th{text-align:left;border-bottom:1.5px solid black;padding:4px 6px;font-size:8.5pt;text-transform:uppercase;letter-spacing:0.03em;color:black;background:none}'
    + 'td{border-bottom:1px solid silver;padding:4px 6px;vertical-align:middle;color:black!important;background:none!important}'
    + 'td *{color:black!important}a{color:black;text-decoration:none}'
    + '.item-num{font-weight:bold}'
    + '.ins-photo{width:60px;height:60px;object-fit:cover;display:block;border:1px solid darkgray}'
    + '.ins-photo-placeholder{width:60px;height:60px;border:1px solid silver;font-size:7pt;color:gray!important;display:flex;align-items:center;justify-content:center;text-align:center}'
    + '.ins-report-footer{margin-top:18px;padding-top:10px;border-top:1px solid black!important;page-break-inside:avoid}'
    + '.ins-report-footer *{color:black!important}.ins-report-footer div[style*="border-bottom"]{border-bottom:1px solid black!important}'
    + '@page{margin:1.5cm 1.6cm}',
};
if (typeof window !== 'undefined') window.RR_REPORT_PRINT = RR_REPORT_PRINT;

// ═══════════════════════════════════════════════════════════════
// THE MAIN PICTURE — 2026-11-02 ([stated] Brad: "i can't do that on the ipad,
// i need a button on the strip at the bottom that says, make this the main
// picture" → "yes"; Mike Caruso's box flap showed as his engine's list photo).
// The main picture = the FIRST photo in the gallery's own order
// (rrMainPhotoOf / _rrSortGalleryPhotos, app-collection.js) — the Collection
// list rows, phone rows, the dashboard reel and the Workbench all show it.
// The button moves the chosen photo to first place through the existing
// reorder writer (_rrGalCommitOrder: a rename on the collector's own Drive,
// never a delete), so every device sees the same order.
//   recheckMs — how long a device trusts the list photo it remembered for an
//               item before looking again (so the collector's OTHER devices
//               follow a change within a day; this device forgets at once)
// ═══════════════════════════════════════════════════════════════
const RR_MAIN_PHOTO = {
  make: 'Make this the main picture',
  is: 'Main picture',
  saved: '\u2713 Main picture saved \u2014 your lists show it now',
  busy: 'Saving\u2026',
  failed: 'The main picture did not change \u2014 try again.',
  recheckMs: 24 * 60 * 60 * 1000,
};
if (typeof window !== 'undefined') window.RR_MAIN_PHOTO = RR_MAIN_PHOTO;

// ═══════════════════════════════════════════════════════════════
// THE PHOTO VIEWER (photoview, 2026-11-11)
// [stated] Brad 2026-11-11 12:37 CT "why not 3 as well?" → 12:38 CT "yes" (the
// plan) → 20:00 CT "yes" (build it). Hand-test T-2026-11-08-04 on his Android
// phone: tapping an item's photo opened "Select an account" with the TEST
// account first. It was never the app's sign-in: every photo was a link to
// drive.google.com, Android hands such a link to the Google Drive APP, and the
// Drive app asks which of the phone's accounts to open it with.
// A photo tap now opens the picture INSIDE the app (rrPhotoView,
// app-collection.js — the ONE way a photo opens). Google Drive is still one
// tap away for anyone who wants it, as a small button that says so.
//   z — with the app's other pop-ups: above every page and the "no internet"
//       banner (9998 — it covered the Close button), below the crop screen and toasts
// ═══════════════════════════════════════════════════════════════
const RR_PHOTO_VIEW = {
  close: 'Close',
  drive: 'Open in Google Drive',
  loading: 'Loading the full picture\u2026',
  alt: 'Photo',
  z: 9999,
};
if (typeof window !== 'undefined') window.RR_PHOTO_VIEW = RR_PHOTO_VIEW;

// ══ BULK EDIT — the fill-in tool (bulk-tag.js) sets facts on many items at once ══
// 2026-12-04 (bulkedittypes, PLAN_2026-12-04_TONY_BULK_EDIT_AND_TYPES.md part 1; customer
// Tony's 2026-11-28 asks). [stated] Brad 21:50 CT Condition and Box Condition allowed in
// bulk; 22:06 CT "if bulk edit is good for everyone, lets go ahead and do it" (everyone).
// The tool's own columns (Sub-collection, Sub Type, Location, custom columns) are unchanged;
// these are the FACTS it may now set too. Each one writes exactly what Update Info writes
// (app-collection.js, the Save All Changes list), so a bulk value and a one-item value are
// the same cell:
//   kind  select — one of `options` (a list, or a NAME the tool reads at open: gauges, types,
//                  sellers); number — a number from min to max; date — the date box's YYYY-MM-DD.
//   own   true — like Update Info, only for items NOT tied to a catalog entry (a catalog item's
//                  scale and type are its entry's); ticked catalog items are left as they are,
//                  and the tool says how many and why.
//   boxOnly true — only for items whose Has Box is Yes (review r1: a box condition on an item with no
//                  box); the others are left alone and counted, the same way.
// NEVER in bulk (not listed, on purpose): Item Number, Variation, Manufacturer, Inventory ID,
// sets / groups, photo links, prices — they decide WHICH item a row is, or they are money.
const RR_BULK_EDIT = {
  facts: [
    { key: 'condition',     label: 'Condition',      kind: 'number', min: 1, max: 10 },
    { key: 'hasBox',        label: 'Has Box',        kind: 'select', options: ['Yes', 'No'] },
    { key: 'boxCond',       label: 'Box Condition',  kind: 'number', min: 1, max: 10, boxOnly: true },
    { key: 'allOriginal',   label: 'All Original',   kind: 'select', options: ['Yes', 'No', 'Unknown'] },
    { key: 'gauge',         label: 'Scale/Gauge',    kind: 'select', options: 'gauges', own: true },
    { key: 'itemType',      label: 'Type',           kind: 'select', options: 'types',  own: true },
    { key: 'yearMade',      label: 'Year Made',      kind: 'number', min: 1900, max: 2100, whole: true },
    { key: 'purchasedFrom', label: 'Bought From',    kind: 'select', options: 'sellers' },
    { key: 'datePurchased', label: 'Date Purchased', kind: 'date' },
  ],
  title: 'Edit many items',   // review r1: the same name as the Collection Tools card that opens it
  intro: 'Pick the column, say what goes in it, then tick the items it applies to.',
  factsHeading: 'Facts about the item',
  columnsHeading: 'Your own words',
  pickOne: 'Choose…',
  needValue: 'Choose what goes in the column first',
  badNumber: 'Type a number from {min} to {max}',
  badWhole: 'Type a whole number from {min} to {max}',
  ownNote: '{n} of the items you ticked are tied to a catalog entry — their {label} comes from the catalog, so they are left as they are.',
  ownBar: '{n} catalog item(s) will be left alone',
  ownOnly: 'Only items you added by hand take a {label} — the catalog decides it for the rest.',
  ownDone: '{n} catalog item(s) left alone',
  boxNote: '{n} of the items you ticked have no box (Has Box is not Yes), so they are left as they are.',
  boxBar: '{n} item(s) with no box will be left alone',
  boxOnlyNote: 'Only items whose Has Box is Yes take a box condition — set Has Box first.',
  boxDone: '{n} with no box left alone',
  // review r1: why an item was left alone at Apply, each said plainly (the sheet is read first)
  leftNoId: '{n} have no inventory number yet and were left alone',
  leftTwice: '{n} are on two rows of your sheet and were left alone',
  leftGone: '{n} are no longer on your sheet',
  leftChanged: '{n} changed somewhere else first and were left alone',
  // Collection Tools: the door that opens the tool
  cardName: 'Edit Many Items',
  sectionNote: 'Set the same thing on many items at once',
  cardDesc: 'Set the same thing on many items at once — their condition, scale, whether they have a box, a type, a year, where you bought them, or one of your own columns. Pick what to fill in, tick the items on My Collection (search and filters work as usual), then Apply. Items that already have a value are only changed if you say so, and every Apply can be undone from Preferences.',
  cardButton: 'Edit many items',
};
if (typeof window !== 'undefined') window.RR_BULK_EDIT = RR_BULK_EDIT;
