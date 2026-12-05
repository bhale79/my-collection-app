// ═══════════════════════════════════════════════════════════════
// onboarding-config.js — SINGLE SOURCE OF TRUTH for all onboarding copy,
// feature list, and Gmail-help content.
//
// If you want to change any text, icon, page target, or add a feature,
// do it HERE. Never hardcode these values anywhere else.
// ═══════════════════════════════════════════════════════════════

// ──────────────────────────────────────────────────────────────
// ONBOARD_UI — general copy, sizes, and colors. Edit to retune tone.
// ──────────────────────────────────────────────────────────────
const ONBOARD_UI = {
  // Minimum font size (px) for all onboarding text. Older users need larger.
  bodyFontPx:        18,
  headingFontPx:     28,
  smallFontPx:       15,      // used only for footnotes
  linkFontPx:        16,      // text-link buttons (Select all / Clear all)
  buttonMinHeightPx: 52,      // tap-target; 48 is minimum, 52 gives some margin
  buttonRadiusPx:    12,
  cardRadiusPx:      14,
  overlayZIndex:     9990,

  // v0.9.1893 (Brad, 2026-10-08): the welcome card-list screen, "See it in
  // the app" and "Skip tour" are GONE — "this seems more clutter than help…
  // if we do this, we don't need the skip tour option at the top either."
  // Setup is now two short questions, then the real guided tour starts.
  nextLabel:         'Next \u2192',
  backLabel:         '\u2190 Back',

  // Progress indicator (1 of 3 etc.)
  progressTemplate:  'Step {n} of {total}',
};

// ──────────────────────────────────────────────────────────────
// WHAT_I_COLLECT — Screen 2 of onboarding.
// Era rows are generated from ERAS (config.js) — do NOT hardcode era
// names here. To change which eras appear or their labels, edit ERAS.
// ──────────────────────────────────────────────────────────────
const WHAT_I_COLLECT = {
  title:       'What do you collect?',
  subtitle:    'Pick the eras you\'re interested in. You can change this anytime in Preferences.',
  // v0.9.1893 (Brad, 2026-10-08): "on the collect page, we should have scale
  // at the top, so a user can click all o scale or what ever scale it is it
  // selects all the manufactures that have o scale." One tap per scale ticks
  // every maker's line in it; tap again to untick them. Which era is which
  // scale comes from ERA_SCALE / ERA_SCALES_MULTI (config.js) — never typed
  // here. A scale with no era on the list never shows a button.
  scaleChipsTitle: 'Quick pick by scale \u2014 one tap selects every maker\'s line in it:',
  scaleChips:  [
    { id: 'O',        label: 'O' },
    { id: 'S',        label: 'S' },
    { id: 'Standard', label: 'Standard' },
    { id: 'HO',       label: 'HO' },
    { id: 'N',        label: 'N' },
    { id: 'Z',        label: 'Z' },
    { id: 'G',        label: 'G' },
    { id: 'On30',     label: 'On30' },
    { id: 'HOn30',    label: 'HOn30' },
  ],
  makersTitle: 'Or pick maker by maker:',
  helperNote:  'Pick just what you collect and the app stays uncluttered \u2014 you can change it anytime in Preferences. Collect nearly everything? Use Select all, then untick the few you don\'t.',
  saveLabel:   'Save and continue \u2192',
  skipLabel:   'Skip (keep all eras)',
  // v0.9.1909: the same screen opened from Preferences (Change what I collect)
  editTitle:     'What I collect',
  editSubtitle:  'Tick the lines you collect. The catalog shows only these \u2014 anything you already own always shows.',
  editSaveLabel: 'Save',
  cancelLabel:   'Cancel',

  // Preferred DISPLAY ORDER only — no longer the gate on what appears.
  // v0.9.1000: the picker renders every era in REAL_ERA_IDS and uses this
  // list purely for sorting; anything not named here still shows, at the
  // end. Add new eras here to place them, not to make them visible.
  eraOrder:    ['prewar', 'pw', 'mpc', 'mod_ho', 'mod_s',
                'atlas', 'atlas_ho', 'atlas_n', 'atlas_z',
                'mth_o', 'mth_ho', 'mth_s', 'mth_tinplate', 'mth_g',
                'af_gilbert', 'am_s', 'shelper',   // v0.9.1686: the S-gauge makers, after Lionel's AF
                'marklin_h0', 'marklin_z', 'marklin_1',   // v0.9.1690: Maerklin's three gauges
                'kato_n', 'kato_ho', 'kato_parts',         // v0.9.1693: Kato USA
                'microtrains_n',                           // v0.9.1719: Micro-Trains Line
                'trepro',                                  // v0.9.1747: T-Reproductions
                'weaver', 'rmt', 'menards', 'menards_ho', 'thirdrail', 'usatrains', 'lgb',
                // v0.9.1159: placed rather than left to fall to the end.
                'kline', 'williams', 'marx', 'other_o',
                // Session 85 (Phase C): the nine S84 catalog tabs, grouped
                // with the other G makers in spirit — placed after the
                // existing long tail so nobody's saved mental map shifts.
                'aristocraft', 'accucraft',
                'bachmann_ho', 'bachmann_n', 'bachmann_g', 'bachmann_o',
                'bachmann_on30', 'bachmann_hon30', 'bachmann_all',
                'ross', 'gargraves',                       // rosstab (2026-11-05): Ross Custom Switches, GarGraves — after the long tail
                'bluford_n', 'bluford_ho',    // sixtabs (2026-11-15): Bluford Shops — after the long tail (Roundhouse back 2026-12-01 with the hotabs2 tabs below)
                'bowser_ho', 'accurail_ho', 'intermountain_ho', 'ihc_ho', 'branchline_ho',   // hotabs (2026-11-29): the ten HO tabs from Trainz (Tony's makers)
                'stewart_ho', 'tichy_ho', 'redcaboose_ho', 'tyco_ho', 'other_ho',
                'walthers_ho', 'athearn_ho', 'bli_ho', 'rapido_ho', 'roundhouse_ho',   // hotabs2 (2026-12-01): the eight biggest Trainz HO makers
                'preiser_ho', 'faller_ho', 'concor_ho',
                'athearn_n', 'bli_n', 'other_n',   // ntabs (2026-12-04): the three Trainz N tabs
                'blma_n', 'blma_ho', 'blma_z', 'ahm_ho', 'ahm_n'],   // blmaahm (2026-11-25): BLMA, AHM — after the long tail

  // Accent color per era — pulled into card styling.
  eraColors: {
    prewar:       '#8e7cc3',   // purple
    pw:           'var(--accent)',
    mpc:          '#2ecc71',   // green
    atlas:        '#2980b9',   // blue
    // Session 124: MTH era colors
    mth_o:        '#c0392b',   // deep red — flagship MTH O (v1852: white letters read 5.4)
    mth_ho:       '#ec407a',   // pink — HO smaller scale
    mth_s:        '#d4ac0d',   // mustard — S Gauge
    mth_tinplate: '#607d8b',   // slate gray — metallic tinplate feel
    mth_g:        '#00897b',   // teal — outdoor G scale
    // Session 128: Lionel HO + S sub-era colors
    pw_ho:        '#8e44ad',   // deep purple
    mpc_ho:       '#00b894',   // mint
    mod_ho:       '#fdcb6e',   // gold
    mod_s:        '#95a5a6',   // silver — S Gauge metallic vibe
    // Session 154: Weaver
    weaver:       '#16a085',   // teal — Weaver
    // v0.9.1686: S-gauge makers — silver family like mod_s
    // v0.9.1690: Maerklin's three gauges share the brand red already in the
    // palette (usa trains uses the same literal) rather than adding three new
    // hex values the colour ratchet would have to carry forever.
    marklin_h0:   '#c0392b',
    marklin_z:    '#c0392b',
    marklin_1:    '#c0392b',
    // v0.9.1693: Kato — the blue already used for Atlas, no new literal
    kato_n:       '#2980b9',
    kato_ho:      '#2980b9',
    kato_parts:   '#2980b9',
    af_gilbert:   '#7f8c8d',   // slate — Gilbert American Flyer
    am_s:         '#b2bec3',   // light steel — American Models
    shelper:      '#636e72',   // dark steel — S-Helper Service
    // Session 155: RMT
    rmt:          '#e67e22',   // orange — RMT
    // v0.9.1000: colors for the eras that were missing from this screen
    // entirely. Atlas sub-scales stay in the Atlas blue family.
    atlas_ho:     '#3498db',   // lighter blue — Atlas HO
    atlas_n:      '#5dade2',   // lighter still — Atlas N
    atlas_z:      '#85c1e9',   // lightest — Atlas Z
    menards:      '#c0392b',   // deep red
    menards_ho:   '#a93226',   // Session 86: darker Menards red for the HO tab
    thirdrail:    '#7f8c8d',   // steel grey
    usatrains:    '#f39c12',   // amber
    lgb:          '#27ae60',   // garden green — G scale, outdoors
    // Session 85 (Phase C): nine new eras. Bachmann family shares a brown/
    // copper ramp (distinct from every existing hue family); Aristo-Craft
    // amber-gold, Accucraft deep teal. Budget rebaselined with Brad's OK.
    aristocraft:    '#d68910',   // amber-gold — large scale, outdoors
    accucraft:      '#117a65',   // deep teal — live steam
    bachmann_ho:    '#795548',   // brown — Bachmann family base
    bachmann_n:     '#a1887f',   // lighter brown
    bachmann_g:     '#6d4c41',   // darker brown
    bachmann_o:     '#8d6e63',   // mid brown
    bachmann_on30:  '#5d4037',   // deep brown — narrow gauge
    bachmann_hon30: '#bcaaa4',   // pale brown — narrow gauge, small
    bachmann_all:   '#4e342e',   // darkest — the catch-all
  },

  // ── Session 136: Scale preference (Tier 3.14) ──
  // Five canonical scales. Disabling a scale hides every era of every
  // manufacturer in that scale, plus per-item filtering for mixed-scale
  // eras (Pre-War) via the gauge field.
  SCALES: {
    o:        { id: 'o',        label: 'O Gauge',                  default: true  },
    ho:       { id: 'ho',       label: 'HO Scale',                 default: false },
    s:        { id: 's',        label: 'S Gauge',                  default: false },
    g:        { id: 'g',        label: 'G / One Gauge',            default: false },
    standard: { id: 'standard', label: 'Standard / OO / Tinplate', default: false },
    // v0.9.1160 (Brad approved) — N and Z. The Atlas N and Z tabs have been
    // loading 17,554 and 42 rows, but with no option here their scale resolved to
    // null, and the browse filter excludes an unknown scale from every scale chip:
    // those rows could only ever be found under "Any Scale". Safe to add now that
    // a new option defaults to ON (v0.9.1159) — before that, adding these would
    // have HIDDEN all 17,596 from anyone with a saved scale list.
    n:        { id: 'n',        label: 'N Scale',                  default: false },
    z:        { id: 'z',        label: 'Z Scale',                  default: false },
    // Session 85 (Phase C, Brad): On30/HOn30 are their OWN scales — "a
    // different thing to shop for" — not folded under O/HO. Safe to add:
    // the PREF_BASELINE mechanism turns new options ON for existing saves.
    on30:     { id: 'on30',     label: 'On30 Narrow Gauge',        default: false },
    hon30:    { id: 'hon30',    label: 'HOn30 Narrow Gauge',       default: false },
  },

  // Era key -> scale id. null = mixed scale (Pre-War) -> falls back to
  // per-item gauge field inspection in _scaleOfItem().
  //
  // v0.9.1159 — an era MISSING from this table (as opposed to explicitly null)
  // gets scale null, and the browse scale filter excludes an unknown scale from
  // every scale chip. Six eras had never been added, so their rows could only be
  // found under "Any Scale". Every value here must also be a key in SCALES above,
  // or the scale preference will hide the era outright — there is a test for that.
  ERA_TO_SCALE: {
    prewar:       null,
    pw:           'o',
    mpc:          'o',
    atlas:        'o',
    atlas_ho:     'ho',
    // v0.9.1160: N and Z now exist as SCALES options, so these can finally be
    // named. Order matters — a value here MUST have a matching SCALES key or the
    // scale preference hides the era outright. Section 131 asserts exactly that.
    atlas_n:      'n',
    atlas_z:      'z',
    pw_ho:        'ho',
    mpc_ho:       'ho',
    mod_ho:       'ho',
    mod_s:        's',
    mth_o:        'o',
    mth_ho:       'ho',
    mth_s:        's',
    mth_tinplate: 'standard',
    mth_g:        'g',
    weaver:       'o',
    af_gilbert:   's',   // v0.9.1686
    marklin_h0:   'ho',  // v0.9.1690
    marklin_z:    'z',
    marklin_1:    'g',   // Gauge 1 runs on 45mm track, same as G
    kato_n:       'n',   // v0.9.1693
    kato_ho:      'ho',
    kato_parts:   'n',   // parts span N and HO; filed under N so the era is pickable (the row's Gauge column says which)
    microtrains_n: 'n',  // v0.9.1719
    lionel_parts: 'o',   // v0.9.1749
    mth_parts:    'o',   // v0.9.1750: lookup-only era; listed so the maps stay complete, never shown in the picker
    traintender_parts: 'o',   // v0.9.1755: same
    atlas_parts:  'o',   // v0.9.1802: same
    trepro:       'g',   // v0.9.1747: 3¼" gauge has no chip of its own; filed under G (large scale, outdoors) so the era is pickable — ERA_SCALE and the row's Gauge column say the truth
    am_s:         's',
    shelper:      's',
    rmt:          'o',
    menards:      'o',
    menards_ho:   'ho',
    kline:        'o',
    williams:     'o',
    marx:         'o',
    other_o:      'o',
    thirdrail:    'o',
    usatrains:    'g',
    lgb:          'g',
    // Session 85 (Phase C). bachmann_all is explicitly null (mixed —
    // track/tools/scenery with no scale on the page), the Pre-War pattern.
    aristocraft:    'g',
    accucraft:      'g',
    bachmann_ho:    'ho',
    bachmann_n:     'n',
    bachmann_g:     'g',
    bachmann_o:     'o',
    bachmann_on30:  'on30',
    bachmann_hon30: 'hon30',
    bachmann_all:   null,
    ross:           'o',   // rosstab: O gauge track and accessories
    gargraves:      null,  // rosstab: mixed — the row's gauge decides; its What I Collect line sits under all six scales it sells (ERA_SCALES_MULTI.gargraves, [stated] Brad "Under all six scales")
    bluford_n:      'n',   // sixtabs (2026-11-15)
    bluford_ho:     'ho',
    blma_n:         'n',   // blmaahm (2026-11-25)
    blma_ho:        'ho',
    blma_z:         'z',
    ahm_ho:         'ho',
    ahm_n:          'n',
    bowser_ho:        'ho',   // hotabs (2026-11-29)
    accurail_ho:      'ho',
    intermountain_ho: 'ho',
    ihc_ho:           'ho',
    branchline_ho:    'ho',
    stewart_ho:       'ho',
    tichy_ho:         'ho',
    redcaboose_ho:    'ho',
    tyco_ho:          'ho',
    other_ho:         'ho',
    walthers_ho:      'ho',   // hotabs2 (2026-12-01)
    athearn_ho:       'ho',
    bli_ho:           'ho',
    rapido_ho:        'ho',
    roundhouse_ho:    'ho',
    preiser_ho:       'ho',
    faller_ho:        'ho',
    concor_ho:        'ho',
    athearn_n:        'n',    // ntabs (2026-12-04)
    bli_n:            'n',
    other_n:          'n',
  },

  // ── Session 137: Manufacturer preference (Tier 3.15) ──
  // Each ERAS entry already has `.manufacturer` ('Lionel'/'Atlas'/'MTH').
  // This config just lists the user-selectable manufacturer IDs (lowercase
  // for localStorage stability) and their human labels.
  MANUFACTURERS: {
    // Order matters: Lionel -> MTH -> Atlas (Brad's preferred order, S148).
    // This is the order shown in chip pickers AND the sort order when
    // Mfr=Any (Phase 5 Step 3b cross-manufacturer view).
    lionel: { id: 'lionel', label: 'Lionel', color: 'var(--accent)', default: true  },
    mth:    { id: 'mth',    label: 'MTH',    color: '#c0392b',       default: false },
    atlas:  { id: 'atlas',  label: 'Atlas',  color: '#2980b9',       default: false },
    weaver: { id: 'weaver', label: 'Weaver', color: '#16a085',       default: false },
    // v0.9.1686: keys equal ERAS[era].manufacturer.toLowerCase()
    'a.c. gilbert':     { id: 'a.c. gilbert',     label: 'A.C. Gilbert (American Flyer)', color: '#7f8c8d', default: false },
    'american models':  { id: 'american models',  label: 'American Models',               color: '#b2bec3', default: false },
    's-helper service': { id: 's-helper service', label: 'S-Helper Service',              color: '#636e72', default: false },
    rmt:    { id: 'rmt',    label: 'RMT',    color: '#e67e22',       default: false },
    menards:{ id: 'menards',label: 'Menards',color: '#2c8a4b',       default: false },
    '3rd rail':{ id: '3rd rail', label: '3rd Rail', color: '#8e44ad', default: false },
    'usa trains':{ id: 'usa trains', label: 'USA Trains', color: '#c0392b', default: false },
    lgb:    { id: 'lgb',    label: 'LGB',    color: '#f39c12',       default: false },
    // v0.9.1690: Maerklin (H0 / Z / Gauge 1). Key equals ERAS.marklin_*.manufacturer
    // lowercased. No color — 2026-11-30 (makercolors): a maker with none gets the
    // readable outlined label (rrMakerPill below); MANUFACTURERS[].color IS read,
    // by the maker label on every list (browse.js _mfrBadge).
    marklin: { id: 'marklin', label: 'Marklin', default: false },
    kato:    { id: 'kato',    label: 'Kato',    default: false },   // v0.9.1693
    // v0.9.1719: the key MUST stay 'micro-trains' — it is matched against the
    // lowercased manufacturer string in ERAS, and the preference reads as an
    // allow-list, so a mismatch here HIDES every row on the tab.
    'micro-trains': { id: 'micro-trains', label: 'Micro-Trains', default: false },
    't-reproductions': { id: 't-reproductions', label: 'T-Reproductions', default: false },   // v0.9.1747: key = ERAS.trepro.manufacturer lowercased
    'ross custom switches': { id: 'ross custom switches', label: 'Ross Custom Switches', default: false },   // rosstab: key = ERAS.ross.manufacturer lowercased (an allow-list — a mismatch HIDES the tab)
    gargraves: { id: 'gargraves', label: 'GarGraves', default: false },   // rosstab: key = ERAS.gargraves.manufacturer lowercased
    blma: { id: 'blma', label: 'BLMA', default: false },   // blmaahm (2026-11-25): key = ERAS.blma_*.manufacturer lowercased (an allow-list — a mismatch HIDES the tabs)
    ahm: { id: 'ahm', label: 'AHM', default: false },      // blmaahm (2026-11-25): key = ERAS.ahm_*.manufacturer lowercased
    'bluford shops': { id: 'bluford shops', label: 'Bluford Shops', default: false },   // sixtabs (2026-11-15): key = ERAS.bluford_*.manufacturer lowercased (an allow-list — a mismatch HIDES the tabs)
    // hotabs (2026-11-29): keys = ERAS.<tab>.manufacturer lowercased (an allow-list — a mismatch HIDES the tab).
    // Other HO Brands names no maker of its own (the Other O Brands pattern), so it has no key here.
    // ntabs (2026-12-04): nor does Other N Brands; Athearn N and Broadway Limited N use the
    // 'athearn' and 'broadway limited' keys below (one key per maker, every scale).
    bowser:          { id: 'bowser',        label: 'Bowser',        default: false },
    accurail:        { id: 'accurail',      label: 'Accurail',      default: false },
    intermountain:   { id: 'intermountain', label: 'InterMountain', default: false },
    ihc:             { id: 'ihc',           label: 'IHC',           default: false },
    branchline:      { id: 'branchline',    label: 'Branchline',    default: false },
    stewart:         { id: 'stewart',       label: 'Stewart',       default: false },
    tichy:           { id: 'tichy',         label: 'Tichy',         default: false },
    'red caboose':   { id: 'red caboose',   label: 'Red Caboose',   default: false },
    tyco:            { id: 'tyco',          label: 'Tyco',          default: false },
    // hotabs2 (2026-12-01): the eight biggest Trainz HO makers — same rule (key = ERAS.<tab>.manufacturer lowercased)
    walthers:           { id: 'walthers',         label: 'Walthers',         default: false },
    athearn:            { id: 'athearn',          label: 'Athearn',          default: false },
    'broadway limited': { id: 'broadway limited', label: 'Broadway Limited', default: false },
    rapido:             { id: 'rapido',           label: 'Rapido',           default: false },
    roundhouse:         { id: 'roundhouse',       label: 'Roundhouse',       default: false },
    preiser:            { id: 'preiser',          label: 'Preiser',          default: false },
    faller:             { id: 'faller',           label: 'Faller',           default: false },
    'con-cor':          { id: 'con-cor',          label: 'Con-Cor',          default: false },
    // v0.9.1159 — these three makers have had ERAS entries, master tabs and
    // catalog rows since 2026-07-28, but were never added here, so they could not
    // be picked in the manufacturer chip OR in "What I Collect" — and because the
    // preference reads as an allow-list, their items were being HIDDEN.
    //
    // THE KEY MUST EQUAL ERAS[era].manufacturer.toLowerCase() — that is what
    // _manufacturerOfEra() returns and what the chip filter compares against.
    // Hence 'k-line' with the hyphen, matching ERAS.kline.manufacturer 'K-Line'.
    //
    // No `color:` — 2026-11-30 (makercolors): MANUFACTURERS[].color is read by
    // the maker label (browse.js _mfrBadge → rrMakerPill); a maker with none gets
    // the readable outlined label, so no color is needed here.
    'k-line':  { id: 'k-line',   label: 'K-Line',   default: false },
    williams:  { id: 'williams', label: 'Williams', default: false },
    marx:      { id: 'marx',     label: 'Marx',     default: false },
    // Session 85 (Phase C). THE KEY MUST EQUAL ERAS[era].manufacturer
    // .toLowerCase() — hence 'aristo-craft' with the hyphen. No color: on
    // purpose, same reasoning as the three above. Baseline mechanism turns
    // these ON for existing saves — Brad approved (S85).
    'aristo-craft': { id: 'aristo-craft', label: 'Aristo-Craft', default: false },
    accucraft:      { id: 'accucraft',    label: 'Accucraft',    default: false },
    bachmann:       { id: 'bachmann',     label: 'Bachmann',     default: false },
  },

  // ── 2026-11-30 (makercolors — PLAN_2026-11-30_MAKER_LABEL_COLORS.md) ──
  // Label colors for makers that are NOT catalog lines. They cannot go in
  // MANUFACTURERS: that list is the What-I-Collect allow-list, and a key there
  // with no catalog tab would offer a maker with nothing behind it.
  // family: true — the color covers every name that starts with the key
  // ("Walthers Mainline", "Walthers Proto", "WalthersProto").
  // [stated] Brad 2026-11-30: Walthers gets a color of its own (customer Paul Harris).
  PILL_COLORS: {
    walthers: { color: '#1f4e79', family: true },
  },

  // ── v0.9.1159: what the option sets looked like BEFORE this version ──
  // The three "what I collect" preferences store the ENABLED ids, which is fine
  // until the app gains a new option: it is absent from every saved list, so
  // _isManufacturerEnabled() answers false and the new maker is hidden from
  // everyone who has ever opened that screen — indistinguishable from a user who
  // deliberately switched it off.
  //
  // Brad's own saved list was exactly the nine manufacturers above K-Line, so
  // adding the three would have shown him nothing at all. _prefEnabled() (app.js)
  // therefore records which options EXISTED at save time; this baseline stands in
  // for saves made before that record existed. It is a historical snapshot —
  // never "update" it. Adding a new option is enough; it is new precisely because
  // it is not named here.
  PREF_BASELINE: {
    manufacturers: ['lionel', 'mth', 'atlas', 'weaver', 'rmt', 'menards',
                    '3rd rail', 'usa trains', 'lgb'],
    scales:        ['o', 'ho', 's', 'g', 'standard'],
    // eras: omitted on purpose — no era options are added in this version, so
    // era saves keep their existing meaning. _prefEnabled falls back to "nothing
    // is new" when a baseline is absent, which is the safe direction.
  },
};

// ──────────────────────────────────────────────────────────────
// COMMUNITY_OPTIN — Screen 3 of onboarding.
// The localStorage flag (lv_vault_optin) is written by vaultSetOptIn()
// from vault.js. We just render a friendlier first-run UI for the same
// decision. The existing Preferences-screen modal stays reachable later.
// ──────────────────────────────────────────────────────────────
// v0.9.1893 (Brad, 2026-10-08): "make sure we don't claim something we don't
// want to yet. we may want to remove the values and rarity mentions as this
// may not happen and don't want people waiting on it to happen when it may
// not." Every promise of market values / rarity scores is gone. This is the
// ONE copy of the opt-in words: the first-run step AND the Preferences row and
// its "Learn more" window (vault.js) all read it.
const COMMUNITY_OPTIN = {
  title:       'Help the catalog grow',
  subtitle:    '',

  paragraphs: [
    'Share your item details anonymously and help us make the catalog better for every collector \u2014 fill gaps, catch missing items, and improve the app over time.',
    'If you contribute, your item numbers, variation, condition, your estimated worth, sold prices, and the catalog details that go with them (maker, description, road name and number, and any barcode you have paired) are submitted anonymously. A random code ties your submissions together — your name, email, and identity are never attached. You can opt out and have your data deleted any time.',
    'One more privacy note, separate from the above: when the app reads a photo for you — a box label, a tough-to-identify item, or a business card — that single photo is sent through The Rail Roster to a secure automated photo-reading service (Google\'s), read, and that\'s the end of it. Nothing about you or your collection travels with it, and there\'s a sensible daily limit.',
  ],

  submittedTitle: 'What gets submitted',
  submittedList: [
    { ok: true,  text: 'Item number and variation' },
    { ok: true,  text: 'Condition grade' },
    { ok: true,  text: 'Your estimated worth' },
    { ok: true,  text: 'Sold price (if recorded)' },
    { ok: true,  text: 'Item numbers not in our catalog yet — so the catalog can keep growing' },
    { ok: false, text: 'Your name, email, or any identifying information — never' },
  ],

  yesLabel:     'Yes, I\'ll contribute',
  noLabel:      'Not right now',

  // Preferences → the opt-in row (vault.js vaultRenderPrefsRow).
  prefsTitle:      'Share anonymously',
  prefsBlurbIn:    'You are contributing anonymously. Thank you \u2014 it helps the catalog grow for every collector.',
  prefsBlurbOut:   'Share your item details anonymously to help the catalog grow.',
};

// ──────────────────────────────────────────────────────────────
// GMAIL_HELP — content for the 4 Gmail-help paths.
//
// Each path is a self-contained set of numbered steps. Add or edit a
// step by changing ONE line. Each step optionally has a `link` (external
// URL) and a future `screenshot` slot (empty today; drop an image path
// in later to enrich the step visually).
// ──────────────────────────────────────────────────────────────
const GMAIL_HELP = {
  chooserTitle:    'Need help with Gmail?',
  chooserSubtitle: 'Pick the one that sounds like you. Large print, plain language.',
  closeLabel:      'Close',
  backLabel:       '\u2190 Back',
  printLabel:      '\uD83D\uDDA8  Print these steps',
  reassurance: 'Your password is never seen by this app. Google handles sign-in. Your collection data stays in your own Google Drive.',

  paths: [
    {
      id:    'ready',
      label: 'I have Gmail and I\'m ready',
      blurb: 'Great — close this and tap Continue with Google.',
      steps: [],
      cta:   'Sign in now',
    },
    {
      id:    'forgot',
      label: 'I have Gmail but forgot my password',
      blurb: 'Google can help you get back in. It usually takes a couple of minutes.',
      steps: [
        { text: 'Go to Google\'s password-recovery page.',
          link: 'https://accounts.google.com/signin/recovery', screenshot: '' },
        { text: 'Enter your Gmail address (the one ending in @gmail.com).', screenshot: '' },
        { text: 'Pick how you\'d like to verify — usually a text message to your phone or an email to a backup address.', screenshot: '' },
        { text: 'Enter the code Google sends you.', screenshot: '' },
        { text: 'Set a new password. Write it down somewhere safe.', screenshot: '' },
        { text: 'Come back to The Rail Roster and tap Continue with Google.', screenshot: '' },
      ],
    },
    {
      id:    'unsure',
      label: 'I\'m not sure if I have Gmail',
      blurb: 'Here\'s how to tell.',
      steps: [
        { text: 'If your email address ends in @gmail.com — yes, you have Gmail. Use that address to sign in.', screenshot: '' },
        { text: 'If your email ends in something else (like @yahoo.com, @hotmail.com, @aol.com) — you don\'t have Gmail yet, but you can create one for free. Pick the "I need to create a Gmail account" option.', screenshot: '' },
        { text: 'Not sure? Go to gmail.com and try to sign in. If it lets you in, you have Gmail.',
          link: 'https://gmail.com', screenshot: '' },
      ],
    },
    {
      id:    'create',
      label: 'I need to create a Gmail account',
      blurb: 'Takes about 5 minutes. Completely free.',
      reassurance: 'Google may ask for your phone number for account recovery. It\'s used to help you get back in if you forget your password. You\'re not signing up for text messages from anyone.',
      steps: [
        { text: 'Go to Google\'s sign-up page.',
          link: 'https://accounts.google.com/signup', screenshot: '' },
        { text: 'Enter your first and last name.', screenshot: '' },
        { text: 'Enter your date of birth and gender (Google asks for this).', screenshot: '' },
        { text: 'Choose a Gmail address — this is the part before @gmail.com. If your first choice is taken, try adding numbers or your middle initial.', screenshot: '' },
        { text: 'Create a password. Use something you\'ll remember, and write it down somewhere safe.', screenshot: '' },
        { text: 'Google may ask for a phone number — this is for account recovery in case you forget your password. You are not signing up for text messages from anyone.', screenshot: '' },
        { text: 'Review and agree to Google\'s terms. You\'re done!', screenshot: '' },
        { text: 'Come back to The Rail Roster and tap Continue with Google.', screenshot: '' },
      ],
    },
  ],
};

// Expose globals for use in gmail-help.js + onboarding.js
window.ONBOARD_UI      = ONBOARD_UI;
// v0.9.1719: Micro-Trains takes the Atlas blue BY REFERENCE. Atlas has owned
// the brand since 2023, so it belongs to that colour family — and pointing at
// the existing value keeps the colour ratchet honest instead of writing a
// fifth copy of the same literal for it to carry forever. (v0.9.1690 solved
// the same problem for Maerklin by reusing a literal; this is the tidier
// version of that idea, and it costs the budget nothing.)
WHAT_I_COLLECT.eraColors.microtrains_n = WHAT_I_COLLECT.eraColors.atlas;
// v0.9.1747: T-Reproductions takes the LGB garden green by reference — an
// outdoor railroad, and no new literal for the colour ratchet to carry.
WHAT_I_COLLECT.eraColors.trepro = WHAT_I_COLLECT.eraColors.lgb;
WHAT_I_COLLECT.eraColors.ross = WHAT_I_COLLECT.eraColors.weaver;   // rosstab: by reference — no new literal for the colour ratchet
WHAT_I_COLLECT.eraColors.gargraves = WHAT_I_COLLECT.eraColors.menards;   // rosstab: same
WHAT_I_COLLECT.eraColors.bluford_n = WHAT_I_COLLECT.eraColors.kato_n;     // sixtabs (2026-11-15): by reference — no new literal for the colour ratchet
WHAT_I_COLLECT.eraColors.bluford_ho = WHAT_I_COLLECT.eraColors.kato_ho;
WHAT_I_COLLECT.eraColors.blma_n = WHAT_I_COLLECT.eraColors.atlas_n;       // blmaahm (2026-11-25): by reference — no new literal for the colour ratchet (BLMA's line is Atlas's now)
WHAT_I_COLLECT.eraColors.blma_ho = WHAT_I_COLLECT.eraColors.atlas_ho;
WHAT_I_COLLECT.eraColors.blma_z = WHAT_I_COLLECT.eraColors.atlas_z;
WHAT_I_COLLECT.eraColors.ahm_ho = WHAT_I_COLLECT.eraColors.bachmann_ho;
WHAT_I_COLLECT.eraColors.ahm_n = WHAT_I_COLLECT.eraColors.bachmann_n;
// hotabs (2026-11-29): the ten HO tabs take existing HO colours by reference — no new literal for the colour ratchet
WHAT_I_COLLECT.eraColors.bowser_ho = WHAT_I_COLLECT.eraColors.bachmann_ho;
WHAT_I_COLLECT.eraColors.accurail_ho = WHAT_I_COLLECT.eraColors.atlas_ho;
WHAT_I_COLLECT.eraColors.intermountain_ho = WHAT_I_COLLECT.eraColors.kato_ho;
WHAT_I_COLLECT.eraColors.ihc_ho = WHAT_I_COLLECT.eraColors.mth_ho;
WHAT_I_COLLECT.eraColors.branchline_ho = WHAT_I_COLLECT.eraColors.mod_ho;
WHAT_I_COLLECT.eraColors.stewart_ho = WHAT_I_COLLECT.eraColors.menards_ho;
WHAT_I_COLLECT.eraColors.tichy_ho = WHAT_I_COLLECT.eraColors.mpc_ho;
WHAT_I_COLLECT.eraColors.redcaboose_ho = WHAT_I_COLLECT.eraColors.pw_ho;
WHAT_I_COLLECT.eraColors.tyco_ho = WHAT_I_COLLECT.eraColors.bachmann_ho;
WHAT_I_COLLECT.eraColors.other_ho = WHAT_I_COLLECT.eraColors.mod_ho;
// hotabs2 (2026-12-01): the eight HO tabs take existing HO colours by reference (no new literal)
WHAT_I_COLLECT.eraColors.walthers_ho = WHAT_I_COLLECT.eraColors.atlas_ho;
WHAT_I_COLLECT.eraColors.athearn_ho = WHAT_I_COLLECT.eraColors.bachmann_ho;
WHAT_I_COLLECT.eraColors.bli_ho = WHAT_I_COLLECT.eraColors.mth_ho;
WHAT_I_COLLECT.eraColors.rapido_ho = WHAT_I_COLLECT.eraColors.kato_ho;
WHAT_I_COLLECT.eraColors.roundhouse_ho = WHAT_I_COLLECT.eraColors.bachmann_ho;
WHAT_I_COLLECT.eraColors.preiser_ho = WHAT_I_COLLECT.eraColors.mod_ho;
WHAT_I_COLLECT.eraColors.faller_ho = WHAT_I_COLLECT.eraColors.menards_ho;
WHAT_I_COLLECT.eraColors.concor_ho = WHAT_I_COLLECT.eraColors.mpc_ho;
// ntabs (2026-12-04): the three N tabs take existing N colours by reference (no new literal)
WHAT_I_COLLECT.eraColors.athearn_n = WHAT_I_COLLECT.eraColors.bachmann_n;
WHAT_I_COLLECT.eraColors.bli_n = WHAT_I_COLLECT.eraColors.kato_n;
WHAT_I_COLLECT.eraColors.other_n = WHAT_I_COLLECT.eraColors.atlas_n;
WHAT_I_COLLECT.eraColors.lionel_parts = WHAT_I_COLLECT.eraColors.pw;   // v0.9.1749: by reference; the picker never shows it
WHAT_I_COLLECT.eraColors.mth_parts = WHAT_I_COLLECT.eraColors.mth_o;   // v0.9.1750: same
WHAT_I_COLLECT.eraColors.traintender_parts = WHAT_I_COLLECT.eraColors.pw;   // v0.9.1755: same
WHAT_I_COLLECT.eraColors.atlas_parts = WHAT_I_COLLECT.eraColors.atlas;   // v0.9.1802: same

// ── 2026-11-30 (makercolors): THE maker label's colors — every list's maker
// pill asks here (browse.js _mfrBadge). A maker with a color (MANUFACTURERS, or
// PILL_COLORS by family) keeps its hue, made readable on the theme in use by
// rrPillColors (config.js) — read where the pill is painted, the cream page
// (.main). A maker with no color gets the OUTLINED label: the page's own text
// color on no fill, with a thin border — the same pair every sentence on the
// page is written in, so it reads on every theme by construction. (Before: a
// var(--text-dim) fill with letters chosen against the root's value of that
// variable — 2.45:1 on the Dark theme.) → { bg, ink, border }.
function rrMakerColorOf(maker) {
  var k = String(maker || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!k) return '';
  var M = WHAT_I_COLLECT.MANUFACTURERS || {}, P = WHAT_I_COLLECT.PILL_COLORS || {};
  if (M[k] && M[k].color) return M[k].color;
  if (P[k] && P[k].color) return P[k].color;
  var fam = Object.keys(P).filter(function (f) { return P[f].family && k.replace(/[^a-z0-9]/g, '').indexOf(f.replace(/[^a-z0-9]/g, '')) === 0; })[0];
  return fam ? P[fam].color : '';
}
function rrMakerPill(maker, scope) {
  var col = rrMakerColorOf(maker);
  if (!col || typeof rrPillColors !== 'function') {
    return { bg: 'transparent', ink: 'var(--text)', border: '1px solid var(--text-dim)', outlined: true };
  }
  var sc = scope || (typeof document !== 'undefined' && document.querySelector && document.querySelector('.main')) || null;
  var pc = rrPillColors(col, sc);
  return { bg: pc.bg, ink: pc.ink, border: '1px solid transparent', outlined: false };
}
window.rrMakerColorOf = rrMakerColorOf;
window.rrMakerPill = rrMakerPill;

window.GMAIL_HELP      = GMAIL_HELP;
window.WHAT_I_COLLECT  = WHAT_I_COLLECT;
window.COMMUNITY_OPTIN = COMMUNITY_OPTIN;
