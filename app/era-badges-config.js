// ═══════════════════════════════════════════════════════════════
// era-badges-config.js — SINGLE SOURCE OF TRUTH for era/manufacturer
// badges shown on browse rows and item detail views.
//
// Colors come from WHAT_I_COLLECT.eraColors already (onboarding-config.js)
// — not re-typed here. This file only holds the short labels and the
// tab → era mapping that can't be derived automatically.
// ═══════════════════════════════════════════════════════════════

const ERA_BADGES = {
  // Whether to render badges at all. Set false to hide app-wide without
  // touching browse.js.
  enabled: true,

  // Where to show badges.
  showInBrowse: true,
  showInDetail: true,

  // Session 117: when true (default), badges are only rendered while the
  // user has the meta-era 'all' selected. In single-era mode, the user
  // already knows the era, so the chip is just visual noise. Flip to
  // false to always show badges.
  showOnlyInAllMode: true,

  // Short labels (2-4 chars) for the badge. Keyed by era id from ERAS.
  shortLabel: {
    prewar:       'PRE',
    pw:           'PW',
    mpc:          'MPC',
    atlas:        'ATL',
    // Session 124: MTH eras
    mth_o:        'MO',
    mth_ho:       'MHO',
    mth_s:        'MS',
    mth_tinplate: 'MTP',
    mth_g:        'MG',
    // Session 128: Lionel HO + S sub-eras
    pw_ho:        'PWHO',
    mpc_ho:       'MPCHO',
    mod_ho:       'MODHO',
    mod_s:        'MODS',
    // Session 154: Weaver
    weaver:       'WVR',
    // v0.9.1686: S-gauge makers
    kato_n:       'KN',    // v0.9.1693
    kato_ho:      'KHO',
    kato_parts:   'KP',
    marklin_h0:   'MHO',   // v0.9.1690
    marklin_z:    'MZ',
    marklin_1:    'M1',
    af_gilbert:   'GILB',
    am_s:         'AM',
    shelper:      'SHS',
    // Session 155: RMT
    rmt:          'RMT',
    // Session 85 (Phase C): the nine S84 catalog tabs. (Eras missing from
    // this list fall back to the era id uppercased, which is why kline &
    // friends never broke — but these ids uppercase into noise like
    // BACHMANN_HON30, so short labels are worth having.)
    aristocraft:    'ARI',
    accucraft:      'ACU',
    bachmann_ho:    'BHO',
    bachmann_n:     'BN',
    bachmann_g:     'BG',
    bachmann_o:     'BO',
    bachmann_on30:  'BO30',
    bachmann_hon30: 'BH30',
    bachmann_all:   'BAS',
    ross:           'ROSS',   // rosstab: Ross Custom Switches
    gargraves:      'GAR',    // rosstab: GarGraves
    bluford_n:      'BLN',    // sixtabs (2026-11-15): Bluford Shops N
    bluford_ho:     'BLHO',   // sixtabs: Bluford Shops HO
    roundhouse_ho:  'RHO',    // sixtabs: Roundhouse HO
    blma_n:         'BLMN',   // blmaahm (2026-11-25): BLMA N
    blma_ho:        'BLMHO',
    blma_z:         'BLMZ',
    ahm_ho:         'AHMHO',  // blmaahm (2026-11-25): AHM HO
    ahm_n:          'AHMN',
    bowser_ho:        'BOWHO',  // hotabs (2026-11-29): the ten HO tabs from Trainz
    accurail_ho:      'ACRHO',
    intermountain_ho: 'IMRHO',
    ihc_ho:           'IHCHO',
    branchline_ho:    'BRLHO',
    stewart_ho:       'STWHO',
    tichy_ho:         'TCHHO',
    redcaboose_ho:    'RCBHO',
    tyco_ho:          'TYCHO',
    other_ho:         'OTHHO',
    walthers_ho:      'WALHO',  // hotabs2 (2026-12-01): the eight biggest Trainz HO makers (roundhouse_ho keeps RHO above)
    athearn_ho:       'ATHHO',
    bli_ho:           'BLIHO',
    rapido_ho:        'RAPHO',
    preiser_ho:       'PREHO',
    faller_ho:        'FALHO',
    concor_ho:        'CCRHO',
    athearn_n:        'ATHN',   // ntabs (2026-12-04): the three Trainz N tabs
    bli_n:            'BLIN',
    other_n:          'OTHN',
    // Session 86: Menards per-scale split ('MENARDS_HO' uppercased is noise).
    menards_ho:     'MNHO',
  },

  // Session 85: product-LINE badges. Keyed by the master row's Category
  // value — the line marker the Williams job wrote ("Williams by
  // Bachmann" on 73 rows). When the K-Line by Lionel crawl stamps its
  // marker, that badge is one entry here, zero code. label = the chip
  // text (2-5 chars); title = the hover text. Style is the outlined
  // themed chip in era-badges.js — no colors live here.
  lineBadges: {
    'Williams by Bachmann': { label: 'WbB', title: 'Williams by Bachmann' },
  },

  // v0.9.1935: the "Also Sold As" chip — a product one maker built and sold
  // under another maker's name (MTH's licensed Lionel Corporation Tinplate).
  // Drawn from the row's own "Also Sold As" cell, beside the line badge.
  // {brand} = the name's first word, {name} = the whole name, {maker} = who
  // built it. Wording only; the rule lives in rrRowAlsoSoldBy (app.js).
  alsoSoldAs: { label: 'as {brand}', title: 'Made by {maker} \u2014 sold as {name}' },

  // Tab-name → era-id mapping. Used when we only have the `_tab` string
  // (e.g. "Lionel PW - Items") and need to resolve back to an era.
  // Primary items tabs are auto-detected from ERA_TABS.*.items, but
  // other per-era tabs (boxes, paper, etc.) need this explicit mapping.
  tabToEra: {
    // Pre-War (Session 128: renamed in Google Sheet to include 'Lionel' prefix)
    'Lionel Pre-War':           'prewar',
    'Lionel Pre-War - Catalogs':'prewar',
    // Postwar — all Lionel PW - * tabs count as PW
    'Lionel PW - Items':        'pw',
    'Lionel PW - Boxes':        'pw',
    'Lionel PW - Science':      'pw',
    'Lionel PW - Construction': 'pw',
    'Lionel PW - Paper':        'pw',
    'Lionel PW - Other':        'pw',
    'Lionel PW - Service Tools':'pw',
    // MPC/Modern (Session 128: renamed to include 'Lionel' prefix)
    'Lionel MPC-Modern':            'mpc',
    'Lionel MPC-Modern - Catalogs': 'mpc',
    // Atlas
    'Atlas O':                  'atlas',
    // Session 128: Lionel HO + S sub-era tabs (auto-resolved via ERA_TABS too)
    'Lionel PW HO - Items':       'pw_ho',
    'Lionel MPC HO - Items':      'mpc_ho',
    'Lionel Modern HO - Items':   'mod_ho',
    'Lionel Modern S - Items':    'mod_s',
    // Session 154: Weaver
    'Weaver O':                   'weaver',
    // v0.9.1686: S-gauge makers
    'Kato N': 'kato_n',                // v0.9.1693
    'Kato HO': 'kato_ho',
    'Kato Parts': 'kato_parts',
    'Marklin H0': 'marklin_h0',        // v0.9.1690
    'Marklin Z': 'marklin_z',
    'Marklin Gauge 1': 'marklin_1',
    'American Flyer S - Gilbert': 'af_gilbert',
    'American Models S':          'am_s',
    'S-Helper Service S':         'shelper',
    // Session 155: RMT
    'RMT O':                      'rmt',
  },
};

window.ERA_BADGES = ERA_BADGES;
