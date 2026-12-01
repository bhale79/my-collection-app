// ═══════════════════════════════════════════════════════════════════
// item-search-filters-config.js — single source of truth for the
// Type + Road filter dropdowns + COTT reference-link that appear on
// the wizard's "item number / search" step.
//
// Change a label, placeholder, or sizing here — it takes effect on
// next reload. No copy lives inline in wizard.js / wizard-suggestions.js.
//
// Fields:
//   ui.anyLabel        — text shown for the "(any)" default option
//   ui.typeLabel       — Type dropdown label
//   ui.roadLabel       — Road dropdown label
//   ui.hint            — small helper text below the dropdowns
//   ui.cottLinkLabel   — short label shown on each suggestion row's
//                        reference link (opens refLink in a new tab)
//   sizing.*           — font size / min tap-target for the dropdowns
//                        (defaults meet older-user a11y rule ≥ 44px)
//   maxOptions         — cap options per dropdown (protects long lists
//                        if an era has many distinct values)
//   showOnlyIfAtLeast  — hide the dropdown entirely if fewer than N
//                        distinct non-blank values are present in data
//                        (prevents useless single-option dropdowns)
// ═══════════════════════════════════════════════════════════════════

window.ITEM_SEARCH_FILTERS = {
  ui: {
    anyLabel:     'All',
    typeLabel:    'Type',
    roadLabel:    'Road name',
    hint:         'Pick a type or road to narrow the list — or just type to search.',
    // Reference-link label WORDING. Which site a link points at is decided
    // in ONE place — _SITE_LABELS / _externalSiteLabel in browse.js, matched
    // on the hostname (the Browse page and item pages use it too).
    // v0.9.1922: this block used to carry its own site regexes, and its COTT
    // one (/cott|collectorsoftinplate/) can never match COTT's real address,
    // cornucopiaoftoytrains.com — so every COTT link on the Add screens read
    // "View ↗" while the Browse page, reading the other table, said COTT.
    // Two lists of the same fact; one was wrong. Now only the wording is here.
    //   {site} is replaced by the site name ('COTT', 'Atlas', 'MTH', …).
    // `short` is used on compact rows (suggestion list, variation picker
    // buttons). `verbose` is used on standalone buttons (single-item
    // refLink button).
    linkLabel: {
      shortFormat:    '{site} \u2197',
      verboseFormat:  'View on {site} \u2197',
      verboseBySite:  { Google: 'Search Google \u2197' },
      defaultShort:   'View \u2197',
      defaultVerbose: 'View reference \u2197',
      // Legacy alias — older callers may still read `default`.
      default:        'View \u2197',
      emptyLink:      '',
    },
    // Kept for backward-compat if any caller still reads cottLinkLabel.
    cottLinkLabel:'COTT \u2197',
  },
  sizing: {
    // v0.9.1140 (Brad): filter text enlarged for readability. He asked for
    // 50% (21px), saw it mocked up, chose 17px as the better balance. This
    // value feeds BOTH filter rows now — the wizard's search filters here and
    // _wpSellFilterRow in wizard-pickers.js, which used to hardcode 0.78rem
    // and render the same four dropdowns visibly smaller than these.
    fontPx:       17,
    oneLineFontPx: 15,  // v0.9.1926: the one-line filter row on a computer (Brad: "fit all the filters onto 1 line")
    minHeightPx:  46,   // grew with the font — still ≥ the 44px tap minimum
    // v0.9.2043 (Brad, the Add screen: "you can't see but one option at the
    // bottom"): the computer's one-line filter row. Pop-ups on a computer are
    // drawn at 1.1–1.5x (--rr-pop-zoom), so 34 is 37–51 px on screen — still a
    // full-size box; at 46 the four boxes took 69 px of a 1920x970 window.
    oneLineMinHeightPx: 34,
    gapPx:        8,
  },
  maxOptions:         100000, // effectively uncapped — the type-to-search box
                             // (RoadTypeahead) makes long lists searchable, so a
                             // low cap just hid late-alphabet roads (Nashville,
                             // Norfolk, Pennsylvania...). Session 154 fix.
  showOnlyIfAtLeast:  2,     // need at least 2 distinct values for a
                             // dropdown to be worth showing
  // Tabs where filter dropdowns apply. Personal-data tabs (sold, forsale)
  // use wizard.data._returnPage personal inventory and the dropdowns are
  // not useful there.
  applyToTabs: ['collection', 'want'],

  // Fields from a master row used to build the line-2 disambiguator on a
  // suggestion row. Joined with ` · ` in order, blanks skipped. Trimmed to
  // rowDetailsMaxLen. Session 115 simplification: show only the
  // parent-level `description` — subType/varDesc cluttered rows with
  // variation-specific details that belong on the next step, not here.
  rowDetailsFields: ['roadName', 'description'],
  rowDetailsSep:    ' \u00B7 ',
  // Char cap is just a safety net — CSS line-clamp in wizard-suggestions.js
  // visually limits line 2 to 2 lines with ellipsis. Bumped from 110 so
  // users see more context when a row wraps (no horizontal scroll because
  // of word-wrap + line-clamp).
  rowDetailsMaxLen: 200,

  // Dedup key for the suggestion list. Session 115 iteration:
  // one row per (itemNum, roadName, itemType). subType and varDesc
  // are deliberately NOT in the key — variation picking happens on
  // a later wizard step, so "55" still collapses its many Motorized
  // Unit variations to a single row.
  //
  // Why itemType is in the key (Brad's 773 report): without it,
  // item 773 collides across an Accessory (Track Fish Plate Set)
  // and a Steam Engine (Hudson Locomotive) because both rows carry
  // blank roadName. Dedup kept only the first row encountered — the
  // Accessory — and silently hid the engine the user was looking
  // for. Keying on itemType keeps each distinct product visible
  // while variations of the same product still collapse cleanly.
  dedupKeyFields:   ['itemNum', 'roadName', 'itemType'],

  // Bug 8 (Session 154): when the same item number has multiple
  // kinds in master (e.g. 773 is BOTH the Hudson engine AND the
  // Model Builder Track Fish Plate Set), the suggestion list used
  // to collapse them to ONE row — hiding the engine behind the
  // alphabetically-first Track row. Now we keep all kinds and
  // sort by this priority so engines float to the top, ephemera
  // sinks to the bottom.
  //
  // First match wins. Lower priority number = higher in the list.
  itemTypePriority: [
    { match: /(locomotive|engine)/i, priority: 10 },
    { match: /tender/i,              priority: 20 },
    { match: /(car|caboose|hopper|gondola|reefer|tank|stock|boxcar|flatcar|passenger|freight)/i, priority: 30 },
    { match: /^set$/i,               priority: 40 },
    { match: /(track|switch|transformer|accessory|signal|crossing|bridge|tower|station|building|operating)/i, priority: 50 },
    { match: /(paper|box|misc|instruction|catalog|companion|service)/i, priority: 90 },
  ],
  itemTypePriorityDefault: 60,

  // Bug 9 (Session 154): when the user types a descriptive query like
  // "MTH Premier 20-93699" or "Lionel 736 berkshire", these words are
  // manufacturer/product-line context that won't appear in a master
  // row's description. They're stripped before the remaining words are
  // used as description filters, so the item-number token still matches.
  // (The item-number token itself is detected separately.)
  searchStopWords: [
    'mth', 'lionel', 'atlas', 'weaver', 'williams', 'rmt', 'k-line', 'kline',
    'menards', 'bachmann', 'premier', 'railking', 'rail-king', 'tinplate',
    '3rd', 'rail', 'sunset', 'lgb',
    'gargraves',   // rosstab (2026-11-05): a maker word — "101 gargraves" means GarGraves's 101. ("ross" is NOT here: Betsy Ross; wizard-suggestions.js decides it)
    'bluford',     // sixtabs (2026-11-15): "60011 bluford" means Bluford's 60011. ("roundhouse" is NOT here — it is also a building.)
    'blma', 'ahm', // blmaahm (2026-11-25): "4000 blma" means BLMA's 4000; "5091 ahm" AHM's.
    'bowser', 'accurail', 'intermountain', 'ihc', 'tichy', 'tyco',   // hotabs (2026-11-29): "1050 accurail" means Accurail's 1050. ("stewart", "red caboose" and "branchline" are NOT here: a person, a road, any red caboose, Lionel's "Branchline Water Tank".)
    'walthers', 'athearn', 'rapido', 'preiser', 'faller', 'con-cor', 'concor',   // hotabs2 (2026-12-01): the eight biggest Trainz HO makers. ("broadway" and "roundhouse" are NOT here: a street, a famous train, a building.)
    'standard', 'o', 'ho', 's', 'g', 'gauge', 'scale', 'the', 'by',
  ],
};

// ─── Shared resolver ──────────────────────────────────────────────
// window.resolveRefLabel(url [, { verbose: true }])
//   → 'Atlas ↗' / 'View on Atlas ↗' / 'COTT ↗' / 'View ↗' etc.
//
// The site name comes from window._externalSiteLabel (browse.js) — the one
// hostname table; the wording comes from ITEM_SEARCH_FILTERS.ui.linkLabel.
// A site the table cannot name falls back to defaultShort / defaultVerbose.
// Returns '' for an empty URL so callers can `if (label) …`.
//
// Used by wizard-suggestions.js (compact suggestion rows), wizard.js
// (single-item button, variation picker) and barcode.js.
window.resolveRefLabel = function(url, opts) {
  if (!url) return '';
  var cfg = (window.ITEM_SEARCH_FILTERS && window.ITEM_SEARCH_FILTERS.ui) || {};
  var ll  = cfg.linkLabel || {};
  var wantVerbose = !!(opts && opts.verbose);
  var site = (typeof window._externalSiteLabel === 'function') ? window._externalSiteLabel(url) : '';
  if (site && site !== 'External') {
    if (wantVerbose) {
      var by = ll.verboseBySite || {};
      if (by[site]) return by[site];
      return String(ll.verboseFormat || 'View on {site} \u2197').replace('{site}', site);
    }
    return String(ll.shortFormat || '{site} \u2197').replace('{site}', site);
  }
  if (wantVerbose) return ll.defaultVerbose || ll.default || '';
  return ll.defaultShort || ll.default || '';
};
