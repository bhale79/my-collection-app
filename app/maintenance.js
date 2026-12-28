// ============================================================
//  maintenance.js — Maintenance panel + Workbench + My Manuals + task cards + Parts Bin (v0.9.1751, Session 97: bench Add task / Add part, filters, History tab)
//  OWNER-ONLY (admin preview): the button renders only when the
//  signed-in email is on MAINT.OWNER_EMAILS. Everyone else's app
//  is untouched — delete this ONE file + its index.html line to
//  remove the feature.
//
//  Phase 1 of MAINTENANCE_SUITE_SPEC_2026-09-01.md:
//    • Docs — parts diagrams / service manuals search links per maker
//    • Videos — YouTube search builder w/ favorite channels
//    • Parts search — dealer-neutral Google query w/ favorite dealers
//  NO sheet writes of any kind. Favorites live in localStorage via
//  _prefGet/_prefSet (per-device — fine for the admin preview; they
//  move to the personal sheet if this ever ships to users).
// ============================================================
(function () {
  'use strict';

  var MAINT = {
    // v0.9.1697: the list moved to config.js (RR_OWNER_EMAILS) so it is not
    // typed out in two files any more. This copy is a FALLBACK ONLY, for the
    // case where config.js has not loaded yet — edit config.js, not this.
    OWNER_EMAILS: (typeof RR_OWNER_EMAILS !== 'undefined' && RR_OWNER_EMAILS)
                  || ['bhale@ipd-llc.com', 'support@therailroster.com'],
    // v0.9.1891: the typed tester list (BETA_EMAILS: browntailflyer) is GONE.
    // Who besides the owners gets the maintenance suite (button, Workbench,
    // parts lifecycle, My Manuals, stock photos) is now the `maintenance` row
    // of the Vault's features tab — Beta A first (Brad, 2026-10-06) — read
    // through rrFeatureOn (config.js). NOT the Yardmaster's Office; that stays
    // owner-only in yardmaster.js.
    PREF_CHANNELS: 'maint_yt_channels',   // JSON array of channel names
    // 2026-11-28 (suggestchan): the suggested channels (RR_SUGGESTED_CHANNELS,
    // the config file) this member took off his list — JSON array of @handles
    PREF_CHANNELS_HIDDEN: 'maint_yt_channels_hidden',
    PREF_DEALERS:  'maint_parts_dealers', // JSON array of dealer names
    // v0.9.1759: the dealer dropdown remembers its pick ('' = Any dealer, a
    // favorite as typed, or MAKER_STORE) so the Workbench drawer's catalog
    // lines search the same store the popup does. MAKER_STORE is a built-in
    // choice — "The maker's own store". 2026-11-24 (trainzfirst, [stated] Brad
    // 16:53 CT "i want trainz.com already pre selected here first" → "okay"):
    // the ONE built-in dealer, RR_BUILTIN_STORE (config.js), is listed first and
    // is the pick until the member picks something else (an unset pref — never
    // a saved '' = Any dealer, which he chose). See _builtInDealer.
    PREF_DEALER_PICK: 'maint_parts_dealer_pick',
    MAKER_STORE: '__maker',
    PREF_SUPPLIERS: 'maint_diagram_suppliers', // JSON array; never seeded (v0.9.1760)
  };

  function _isOwner() {
    try {
      // v0.9.1697 RECORDING MODE: one line, and the whole gated suite goes with it
      // — Maintenance card, Workbench, Parts Bin, My Manuals, and the stock
      // photo tools (stock-photos.js rides on window._maintIsOwner). Beta
      // testers are covered too: recording mode is per device, so a tester who
      // never turns it on is unaffected.
      if (typeof window.rrRecordingMode === 'function' && window.rrRecordingMode()) return false;
      var em = window.state && state.user && String(state.user.email || '').toLowerCase();
      if (!em) return false;
      if (MAINT.OWNER_EMAILS.indexOf(em) >= 0) return true;
      return typeof window.rrFeatureOn === 'function' && window.rrFeatureOn('maintenance');
    } catch (e) { return false; }
  }
  window._maintIsOwner = _isOwner;   // app-collection.js gates the button on this

  function _esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // ── THE SCHEME IS THE WIZARD'S (v0.9.1678, Brad: "we should be matching
  //    this scheme" — the Collection · Step 1 of 6 card) ───────────────────
  // Card: .rr-card (orange top bar, the app's standard pop-up since v1143).
  // Header: .modal-item-num mono context line over a .rr-card-title, with
  // the round .btn-close ✕. Field labels: grey uppercase. Footer buttons:
  // .btn btn-secondary (CANCEL) and ONE .btn btn-primary (NEXT) per screen.
  // In-body buttons: the wizard's quiet control (Clear filters / Box Only) —
  // surface2, border, body font. Text only, no icons. Every helper below
  // returns the class+style ATTRIBUTES, so a button is written as
  //   '<button onclick="…" ' + _btn() + '>Label</button>'
  var _QUIET = 'background:var(--surface2);color:var(--text-mid);border:1px solid var(--border);border-radius:8px;font-family:var(--font-body);font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:0.4rem;line-height:1.2';
  function _btnSize(size) { return size === 'sm' ? 'padding:0.35rem 0.65rem;font-size:0.76rem' : 'padding:0.5rem 0.8rem;font-size:0.82rem'; }
  function _attr(cls, style) { return 'class="' + cls + '"' + (style ? ' style="' + style + '"' : ''); }
  // in-body button; color is only a hint: 'red' = destructive text
  function _btn(color, size, extra) {
    return _attr('maint-btn', _btnSize(size) + ';' + _QUIET + (color === 'red' ? ';color:var(--t-danger)' : '') + (extra ? ';' + extra : ''));
  }
  function _btnQuiet(size, extra) { return _btn('', size, extra); }
  // footer pair — the wizard's CANCEL / NEXT
  function _btnPrimary(extra) { return _attr('btn btn-primary', extra || ''); }
  function _btnSecondary(extra) { return _attr('btn btn-secondary', extra || ''); }
  function _btnSave(extra) { return _btnPrimary(extra); }
  function _btnCancel(extra) { return _btnSecondary(extra); }
  // card chrome: the wizard header (mono context line, big title, round ✕)
  var LB = 'font-size:0.72rem;color:var(--text-dim);display:block;margin-bottom:0.25rem;text-transform:uppercase;letter-spacing:0.06em;font-weight:600';
  var SECT = 'font-size:0.72rem;letter-spacing:0.08em;text-transform:uppercase;color:var(--text-dim);font-weight:600;margin-bottom:0.6rem';
  function _cardOpen(maxW) { return '<div class="rr-card maint-card" style="max-width:' + (maxW || 520) + 'px;margin-bottom:2rem">'; }
  function _cardHead(context, title, closeJs) {
    return '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.75rem;margin-bottom:0.9rem">'
      + '<div style="min-width:0">' + (context ? '<div class="modal-item-num">' + context + '</div>' : '') + '<div class="rr-card-title" style="margin-bottom:0">' + title + '</div></div>'
      + (closeJs ? '<button class="btn-close" onclick="' + closeJs + '" aria-label="Close">&#x2715;</button>' : '')
      + '</div>';
  }
  // v0.9.1679 (Brad: "match all the desktop only screens to the maintenance
  // box size"): the Workbench and Parts Bin pages sit in ONE wrapper that
  // shares the maintenance box's desktop zoom rule (.rr-desk-zoom, app.css).
  function _dz(html) { return '<div class="rr-desk-zoom">' + html + '</div>'; }
  function _cardFoot(inner) { return '<div style="display:flex;gap:0.75rem;justify-content:flex-end;padding-top:1rem;margin-top:0.5rem;border-top:1px solid var(--border)">' + inner + '</div>'; }

  // ── favorites (per-device prefs) ─────────────────────────────
  function _favs(key) {
    try {
      var v = (typeof _prefGet === 'function') ? _prefGet(key, '[]') : '[]';
      var a = JSON.parse(v);
      a = Array.isArray(a) ? a.filter(Boolean) : [];
      // v0.9.1760 (Brad: "you had trainz in here. i, as a user need to add them
      // first"): NO store is ever pre-loaded into one of these lists. v1652 seeded
      // the supplier list with Trainz / The Train Tender / Henning's; the dropdown
      // that read it went away in v1662, so the seed had been dead code since —
      // but dead code comes back. Every one of these lists now starts empty and
      // holds only what the user typed. (2026-11-24: the ONE built-in store,
      // RR_BUILTIN_STORE, is drawn beside these lists by _favPanelHtml — it is
      // never written into them; see _builtInDealer.)
      return a;
    } catch (e) { return []; }
  }
  function _saveFavs(key, arr) {
    try { if (typeof _prefSet === 'function') _prefSet(key, JSON.stringify(arr)); }
    catch (e) { /* prefs unavailable — favorites just don't persist */ }
  }

  // ── v0.9.1638: LCCA Postwar Service Manual — item → PDF map ──
  // Harvested 2026-09-01 from the LCCA members' archive INDEX pages
  // (books 1-4) through Brad's member session: file → the catalog
  // numbers its section covers. We store ONLY links; the PDFs live on
  // lionelcollectors.org behind LCCA's own member login.
  var PWSM_BASE = 'https://www.lionelcollectors.org/docs/default-source/hda/holtmann2/pwsm/';   // v0.9.1639: the pwsm/ folder was missing -> every PDF 404'd
  var PWSM_HOME = 'https://www.lionelcollectors.org/hda/holtmann2/vols/pwsm';
  var PWSM_FILES = {
    'acc_1047': '1047',
    'acc_114': '114',
    'acc_115': '115',
    'acc_118': '118',
    'acc_125': '125',
    'acc_128': '128',
    'acc_132': '132',
    'acc_133': '133',
    'acc_138': '138',
    'acc_140': '140',
    'acc_145': '145',
    'acc_147': '147',
    'acc_151': '151',
    'acc_153': '153',
    'acc_154': '154',
    'acc_155': '155',
    'acc_157': '157',
    'acc_161': '161',
    'acc_163': '163',
    'acc_167': '167C',
    'acc_175': '175',
    'acc_182': '182',
    'acc_192': '192',
    'acc_193': '193',
    'acc_195': '195',
    'acc_197': '197',
    'acc_199': '199',
    'acc_252': '252',
    'acc_253': '253',
    'acc_256': '256',
    'acc_257': '257',
    'acc_262': '262',
    'acc_264': '264',
    'acc_282': '282',
    'acc_299': '299',
    'acc_30': '30',
    'acc_313': '313',
    'acc_334': '334',
    'acc_342': '342',
    'acc_345': '345',
    'acc_346': '346',
    'acc_35': '35',
    'acc_350': '350',
    'acc_352': '352',
    'acc_353': '353',
    'acc_356': '356',
    'acc_362': '362',
    'acc_364': '364',
    'acc_365': '365',
    'acc_375': '375',
    'acc_394': '394',
    'acc_395': '395',
    'acc_397': '397',
    'acc_410': '410',
    'acc_413': '413-1,419',
    'acc_415': '415',
    'acc_445': '445',
    'acc_448': '0480,448',
    'acc_450': '450',
    'acc_452': '452',
    'acc_455': '455',
    'acc_456': '456',
    'acc_460': '460',
    'acc_462': '462',
    'acc_464': '464',
    'acc_465': '465',
    'acc_470': '470',
    'acc_494': '494',
    'acc_497': '497',
    'acc_50': '50',
    'acc_52': '52',
    'acc_60': '60',
    'acc_6827': '6827-100',
    'acc_69': '69',
    'acc_70': '70,71',
    'acc_89': '89',
    'acc_91': '91',
    'acc_943': '943',
    'acc_97': '97',
    'ho_acc_0050': '0050',
    'ho_acc_0114': '0114,0118',
    'ho_acc_0117': '0117',
    'ho_acc_0140': '0140',
    'ho_acc_0145': '0145',
    'ho_acc_0197': '0197',
    'ho_acc_0282': '0282',
    'ho_acc_0300': '0300,0301',
    'ho_acc_0494': '0494',
    'ho_acc_0900': '0900',
    'ho_acc_0922': '0922,0923',
    'ho_loc_0054': '0054,0055,0057,0058,0561',
    'ho_loc_0056': '0056',
    'ho_loc_0059': '0059,0568',
    'ho_loc_0068': '0068,0068-100,0068-50',
    'ho_loc_0500': '0500',
    'ho_loc_0501': '0501,0504',
    'ho_loc_0502': '0502,0505',
    'ho_loc_0503': '0503',
    'ho_loc_0535': '0535W',
    'ho_loc_0536': '0536P,0555P,0569P,0571P',
    'ho_loc_0545': '0545',
    'ho_loc_0561': '0561-1',
    'ho_loc_0564': '0564,0565,0566,0567',
    'ho_loc_0581': '0581,0591,0593,0595,0596,0597,0598',
    'ho_loc_0600': '0600',
    'ho_loc_0602': '0602',
    'ho_loc_0605': '0605',
    'ho_loc_0610': '0610',
    'ho_loc_0625': '0625',
    'ho_loc_0626': '0626',
    'ho_loc_0635': '0635',
    'ho_loc_0642': '0642',
    'ho_noc_0700': '0700',
    'ho_noc_0723': '0723,0725',
    'ho_noc_0800': '0800-200,0801-200,0806-10,0807-1',
    'ho_noc_0805': '0805-1',
    'ho_noc_0808': '0808-1,0875-1',
    'ho_noc_0810': '0810,0815-50,0815-85',
    'ho_noc_0813': '0813',
    'ho_noc_0815': '0815-200,0834-1,0836-1',
    'ho_noc_0816': '0816,0836-110,0837-100,0838-100',
    'ho_noc_0817': '0817',
    'ho_noc_0819': '0819',
    'ho_noc_0821': '0821,0823,0842',
    'ho_noc_0836': '0836-100,0861-100,0865-350,0865-375,0865-400',
    'ho_noc_0841': '0841-150,0845-1,0847-100,0847-110,0850-100',
    'ho_noc_0847': '0847',
    'ho_noc_0850': '0850,0861,0863',
    'ho_noc_0860': '0860-200,0866-200',
    'ho_noc_0862': '0862-200,0865-200,0865-225,0865-250',
    'ho_noc_0864': '0864-300,0864-325,0864-350,0864-400,0864-900',
    'ho_noc_0870': '0870-1',
    'ho_noc_0872': '0872-200',
    'ho_noc_0880': '0880',
    'ho_noc_0889': '0889',
    'ho_oc_0039': '0039',
    'ho_oc_0319': '0319',
    'ho_oc_0333': '0333',
    'ho_oc_0337': '0337',
    'ho_oc_0349': '0349,0370',
    'ho_oc_0357': '0357',
    'ho_oc_0365': '0365',
    'ho_oc_0366': '0366',
    'ho_ps_0100': '0100',
    'ho_ps_0101': '0101,0103,0121',
    'ho_ps_0102': '0102',
    'ho_ps_0104': '0104',
    'ho_ps_0106': '0106',
    'ho_ps_0150': '0150',
    'ho_ps_0181': '0181',
    'loc_1050': '1050',
    'loc_1055': '1055-1',
    'loc_1060': '1060',
    'loc_1061': '1061',
    'loc_1061-50': '1061-50,1062-60',
    'loc_1062': '1062',
    'loc_1066': '1066',
    'loc_1101': '1101',
    'loc_1110': '1110',
    'loc_1120': '1120,6110',
    'loc_1615': '1615,1625',
    'loc_1654': '1654',
    'loc_1655': '1655',
    'loc_1656': '1656',
    'loc_1665': '1665',
    'loc_1666': '1666',
    'loc_1666e': '1666E',
    'loc_1862': '1862,1872,1882',
    'loc_200': '200',
    'loc_200c': '218C,224C,266C',
    'loc_200p': '202A,204A,205A,208A,209A,210A,212A,216A',
    'loc_200t': '204T,205T,208T,209T,210T',
    'loc_2016': '2016,2018',
    'loc_2023': '2023',
    'loc_2023p': '2023A,2031A,2032A,2033A',
    'loc_2023t': '2023T,2031T,2032T,2033T',
    'loc_2026': '2026',
    'loc_2029': '2029',
    'loc_2034': '1130,2034',
    'loc_2035': '2035',
    'loc_2036': '2036,2037',
    'loc_2056': '2056',
    'loc_211': '211',
    'loc_212p': '212P',
    'loc_212t': '212T',
    'loc_213p': '213P,215P',
    'loc_213t': '213T,239,240',
    'loc_217c': '217C,226C',
    'loc_217p': '1055,217P,218P,219P,220P,224P,225P,226P,227P,228P',
    'loc_217t': '218T,219',
    'loc_2200': '2240,2242,2243,2245',
    'loc_2200t': '2240C,2242C,2243C',
    'loc_220t': '220T',
    'loc_221': '221',
    'loc_221p': '221P',
    'loc_222p': '222P',
    'loc_223p': '223P,229C',
    'loc_224': '224',
    'loc_2245': '2245C',
    'loc_224e': '224E',
    'loc_2300': '2363,2368,2373,2378,2379,2383',
    'loc_2321': '2321,2331,2341',
    'loc_2328': '2028,2328,2337,2338,2339,2348',
    'loc_2329': '2329',
    'loc_232p': '232P',
    'loc_233': '233,235,236',
    'loc_2330': '2330,2340,2360',
    'loc_2332': '2332',
    'loc_2333': '2333,2334',
    'loc_2343c': '2343C,2344C',
    'loc_2343p': '2343P,2344P,2345P',
    'loc_2343t': '2343T,2344T,2345T',
    'loc_2350': '2350,2351,2352,2358',
    'loc_2353p': '2353P,2355P,2356P,2454P',
    'loc_2356c': '2356C',
    'loc_2363c': '2363C,2368C,2378C,2379C',
    'loc_2363p': '2363P,2367P,2368P,2373P,2378P,2379P,2383P',
    'loc_2363t': '2373T,2383T',
    'loc_2365': '2365',
    'loc_237': '237,238',
    'loc_242': '242',
    'loc_243': '243,244',
    'loc_245': '245',
    'loc_246': '246',
    'loc_247': '247',
    'loc_249': '249,250',
    'loc_400': '400,404',
    'loc_41': '41,42,51,53,56',
    'loc_44': '44,45',
    'loc_520': '520',
    'loc_54': '54',
    'loc_55': '55',
    'loc_58': '58',
    'loc_59': '59-1',
    'loc_600': '600,601,602,610,611,613,614,616,621',
    'loc_617': '617',
    'loc_622': '622,6220',
    'loc_623': '623,624,6250',
    'loc_625': '625,626,627,629',
    'loc_633': '633',
    'loc_634': '634',
    'loc_646': '2046,646',
    'loc_65': '65',
    'loc_665': '2055,2065,665,685',
    'loc_671': '2020,671,671R,681',
    'loc_675': '2025,675',
    'loc_68': '68',
    'loc_726': '726',
    'loc_736': '736',
    'loc_746': '746',
    'loc_773': '773',
    'noc_1800': '1800',
    'noc_1887': '1887,6219',
    'noc_2400': '2400',
    'noc_2500': '2500',
    'noc_2550': '2550,2559',
    'noc_3460': '3460',
    'noc_6014': '6014,6024,6044',
    'noc_6014-325': '6014-325',
    'noc_6014-335': '6014-335',
    'noc_6015': '6015,6025,6045,6315',
    'noc_6017': '6017,6027,6047,6057,6257',
    'noc_6050': '6050,6058,6059,6067,6130,6343,6404,6405,6406,6416',
    'noc_6111': '6111,6121,6175,6262',
    'noc_6119': '6119',
    'noc_6120': '6119-110,6120',
    'noc_6121': '6121-60',
    'noc_6142-100': '6142,6142-100,6142-125,6142-150,6142-175,6142-75',
    'noc_6162': '6162,6162-100,6167-100,6167-125,6167-150,6176-25',
    'noc_6167': '6167-25,6167-50,6315-60,6407-1',
    'noc_6176': '6176-50,6176-75,6401-1,6401-50,6402-50',
    'noc_6264': '6264,6311,6342',
    'noc_6357': '6357',
    'noc_6361': '6361,6428,6475',
    'noc_6362': '6362,6418',
    'noc_6376': '6376',
    'noc_6408': '6408,6414-150,6436-110',
    'noc_6413': '6413,6437,6463',
    'noc_6414-85': '6414-85,6437-25,6476-125,6476-135,6502-75',
    'noc_6415': '6415,6465,6555',
    'noc_6415a': '6425',
    'noc_6417': '6417,6427',
    'noc_6419': '6419',
    'noc_6424': '6424,6467,6477',
    'noc_6430': '6430',
    'noc_6434': '6434',
    'noc_6440': '6440,6445',
    'noc_6440-50': '6440-50,6465-150,6469-1,6469-50',
    'noc_6446': '6436,6446',
    'noc_6447': '6429,6447',
    'noc_6448': '6448,6480',
    'noc_6456': '6456,6476,6536,6636',
    'noc_6460': '2460,6460,6560',
    'noc_6464': '6464',
    'noc_6468': '6468',
    'noc_6470': '6470',
    'noc_6482': '6352,6482,6572',
    'noc_6500': '6500-1,6501,6502',
    'noc_6502': '6502-50,6536-25',
    'noc_6511': '6511,6518,6519,6561',
    'noc_6517': '6517,6527',
    'noc_6519-1': '6519-1',
    'noc_6530': '6530,6736',
    'noc_6536-1': '6536-1',
    'noc_6556': '6556',
    'noc_6557': '6557,6657',
    'noc_6646': '6646',
    'noc_6650': '6630,6640,6650',
    'noc_6660': '6660',
    'noc_6672': '6672',
    'noc_6800': '6800,6801,6802,6803,6804,6806,6807,6808,6809,6810,6812,6816,6817,6818,6819,6821,6823,6825,6826,6844',
    'noc_6805': '6805',
    'noc_6814': '6814-1',
    'noc_6820': '6820,6824',
    'noc_6822': '6822',
    'noc_6827': '6827,6828',
    'oc_3309': '3309',
    'oc_3330': '3330',
    'oc_3356': '3356',
    'oc_3357': '3357',
    'oc_3359': '3359',
    'oc_3360': '3360',
    'oc_3361': '3361',
    'oc_3362': '3362',
    'oc_3366': '3366',
    'oc_3370': '3370',
    'oc_3376': '3376,3386',
    'oc_3409': '3409,3410,3419,3429',
    'oc_3413': '3413',
    'oc_3424': '3424',
    'oc_3428': '3428',
    'oc_3434': '3434',
    'oc_3435': '3435',
    'oc_3444': '3444',
    'oc_3456': '3456',
    'oc_3461': '3451,3461',
    'oc_3462': '3462',
    'oc_3464': '3464,3474,3484',
    'oc_3469': '3459,3469',
    'oc_3472': '3472',
    'oc_3482': '3482',
    'oc_3496': '3494',
    'oc_3509': '3509,3519',
    'oc_3512': '3512',
    'oc_3520': '3520,3620',
    'oc_3530': '3530',
    'oc_3535': '3535',
    'oc_3540': '3540',
    'oc_3545': '3545',
    'oc_3562': '3562',
    'oc_3619': '3619',
    'oc_3656': '3656',
    'oc_3662': '3662',
    'oc_3665': '3665',
    'oc_3927': '3927',
    'oc_6512': '6512',
    'oc_6544': '6544',
    'phono_12': '12,14',
    'phono_39': '39A,700,710',
    'ps_1010': '1010,1025',
    'ps_1011': '1011,1012,1014',
    'ps_1015': '1015,1016,1026',
    'ps_1032': '1032,1032M,1033,1232',
    'ps_1034': '1034',
    'ps_1041': '1041',
    'ps_1043': '1043,1043M,1073',
    'ps_1044': '1044',
    'ps_1053': '1053,1063',
    'ps_1144': '1144',
    'ps_a': 'A',
    'ps_kw': 'KW',
    'ps_lw': 'LW',
    'ps_r': 'R',
    'ps_rw': 'RW',
    'ps_rx': 'RX',
    'ps_s': 'S',
    'ps_sw': 'SW',
    'ps_tw': 'TW',
    'ps_v': 'V',
    'ps_vw': 'VW',
    'ps_zwr': 'ZW,ZWR',
    'rac_5200': '5200',
    'rac_5201': '5201',
    'rac_5202': '5202',
    'rac_5210': '5210,5211',
    'rac_5501': '5501',
    'rac_5502': '5502',
    'rac_acc_5151': '5151,5155,5450',
    'rac_acc_5425': '5135-25,5425-25',
    'rac_acc_5451': '5451',
    'rac_ps_5300': '5300',
    'rac_ps_5301': '5301,5302',
    'rac_ps_5303': '5303',
    'stc_022': '022',
    'stc_042': '042',
    'stc_1022': '1022',
    'stc_1024': '1024',
    'stc_112': '112',
    'stc_1121': '1121',
    'stc_1122': '1122',
    'stc_1122e': '1122E',
    'stc_112r': '112R',
    'stc_142': '142,142R',
    'te_5c': '5C',
    'te_5d': '5D',
    'te_5f': '5F',
    'ten_1862t': '1862T,1872T',
    'ten_234w': '234W',
    'ten_242t': '1061T-50,1062T-25,242T',
    'ten_243w': '243W,736W',
    'ten_244t': '1060T,1882T,244T',
    'ten_2671w': '2671W',
    'ten_6026': '6026T,6026W',
    'ten_b': '2403B,6403B',
    'ten_t': '1001T,1130T,1615T,247T,250T,6001T,6066T',
    'ten_w': '1654W,2020W,2046W,221W,2426W,2466W,6020W,6466W,6654W,671W,746W',
  };
  // v0.9.1640: per-file sfvrsn version tokens (harvested with the index).
  // Brad's confirmed-working URL form carries the token; token-less
  // navigations from outside the site hit LCCA's login redirect loop.
  var PWSM_TOK = {
    'acc_1047': '4fea6cf0_1',
    'acc_114': '6c61865a_1',
    'acc_115': '8f7419e7_1',
    'acc_118': 'a46441d3_1',
    'acc_125': 'd647fdda_1',
    'acc_128': '827c6ea0_1',
    'acc_132': 'ef30b3b7_1',
    'acc_133': '4d9c2196_1',
    'acc_138': '7a13a019_1',
    'acc_140': 'c302cd36_1',
    'acc_145': 'd4915ce2_1',
    'acc_147': 'f75b4c1_1',
    'acc_151': '6d68c47a_1',
    'acc_153': '1276961b_1',
    'acc_154': 'cb7a9562_1',
    'acc_155': '80f7c7f3_1',
    'acc_157': '114c74fc_1',
    'acc_161': '41a72759_1',
    'acc_163': '7ff8614d_1',
    'acc_167': 'e395031a_1',
    'acc_175': '86322229_1',
    'acc_182': '86f31439_1',
    'acc_192': 'bd953a1_1',
    'acc_193': 'befb417b_1',
    'acc_195': '2b870b8b_1',
    'acc_197': '42024d2d_1',
    'acc_199': 'a8e3552f_1',
    'acc_252': 'ead89feb_1',
    'acc_253': '388e33e4_1',
    'acc_256': '7b021c3a_1',
    'acc_257': 'eba43c31_1',
    'acc_262': '86198816_1',
    'acc_264': '449297e7_1',
    'acc_282': '7c44a1f8_1',
    'acc_299': 'a4c8a51f_1',
    'acc_30': '34e86493_1',
    'acc_313': '32bbc80b_1',
    'acc_334': 'c19c0d92_1',
    'acc_342': '91177955_1',
    'acc_345': 'e5e87091_1',
    'acc_346': '3f9e04d5_1',
    'acc_35': 'd0bed4d0_1',
    'acc_350': 'a4c30b60_1',
    'acc_352': 'aa0cdffd_1',
    'acc_353': '449cfd06_1',
    'acc_356': '4b65fb8a_1',
    'acc_362': '5035a4be_1',
    'acc_364': 'a2c47941_1',
    'acc_365': 'c14f9f4c_1',
    'acc_375': '8c3bdd2d_1',
    'acc_394': '642b744f_1',
    'acc_395': '6c6cc62a_1',
    'acc_397': 'e29cdc08_1',
    'acc_410': '86cecb0d_1',
    'acc_413': 'a297ddfe_1',
    'acc_415': '9343c001_1',
    'acc_445': '2e33034f_1',
    'acc_448': '1a5b240b_1',
    'acc_450': '15246a6a_1',
    'acc_452': '85553863_1',
    'acc_455': '2614e2fb_1',
    'acc_456': '463e566c_1',
    'acc_460': '638321df_1',
    'acc_462': '5d5b7795_1',
    'acc_464': 'e1e419e8_1',
    'acc_465': 'a0133502_1',
    'acc_470': '98aa1071_1',
    'acc_494': '2aa557a4_1',
    'acc_497': '572df134_1',
    'acc_50': '46e5e4d3_1',
    'acc_52': '4f651d26_1',
    'acc_60': 'd68e0490_1',
    'acc_6827': '87c9778f_1',
    'acc_69': '1aa15ba5_1',
    'acc_70': '37fa14f5_1',
    'acc_89': '2c1036db_1',
    'acc_91': '1bb8d8f8_1',
    'acc_943': '87c2f2f5_1',
    'acc_97': 'cbc74cb5_1',
    'ho_acc_0050': '1906b27c_1',
    'ho_acc_0114': '3884ef92_1',
    'ho_acc_0117': 'fd5dcb5f_1',
    'ho_acc_0140': '282d1ce0_1',
    'ho_acc_0145': '15a1acbf_1',
    'ho_acc_0197': '2e916621_1',
    'ho_acc_0282': '30cfe5f4_1',
    'ho_acc_0300': 'e103214a_1',
    'ho_acc_0494': 'fdac52d8_1',
    'ho_acc_0900': '61aeb9b7_1',
    'ho_acc_0922': '176fcb4e_1',
    'ho_loc_0054': 'dce55d73_1',
    'ho_loc_0056': 'e56c0c5_1',
    'ho_loc_0059': '124f8ee6_1',
    'ho_loc_0068': '7d422cd7_1',
    'ho_loc_0500': '677732db_1',
    'ho_loc_0501': '1499d569_1',
    'ho_loc_0502': 'd1b188ea_1',
    'ho_loc_0503': '3e4a9d4e_1',
    'ho_loc_0535': 'f01ba468_1',
    'ho_loc_0536': 'b02fad3e_1',
    'ho_loc_0545': '3af24271_1',
    'ho_loc_0561': '4d461651_1',
    'ho_loc_0564': '21399565_1',
    'ho_loc_0581': '6b4d5174_1',
    'ho_loc_0600': 'c3f5d217_1',
    'ho_loc_0602': 'f9334f77_1',
    'ho_loc_0605': '6f43193d_1',
    'ho_loc_0610': '54d8c118_1',
    'ho_loc_0625': '994470a8_1',
    'ho_loc_0626': 'c787c4e8_1',
    'ho_loc_0635': 'd75940_1',
    'ho_loc_0642': '8bd96294_1',
    'ho_noc_0700': '69078dce_1',
    'ho_noc_0723': '1d7de4d_1',
    'ho_noc_0800': 'f37a15be_1',
    'ho_noc_0805': '1836a221_1',
    'ho_noc_0808': 'b6a7e67c_1',
    'ho_noc_0810': 'f453d4db_1',
    'ho_noc_0813': '87e78086_1',
    'ho_noc_0815': 'bdc25c5f_1',
    'ho_noc_0816': '6dcb1f71_1',
    'ho_noc_0817': '9db78d2c_1',
    'ho_noc_0819': 'd10efc39_1',
    'ho_noc_0821': 'd2aca137_1',
    'ho_noc_0836': '51bd052a_1',
    'ho_noc_0841': '178201d3_1',
    'ho_noc_0847': 'efcf1be6_1',
    'ho_noc_0850': '36770e77_1',
    'ho_noc_0860': '2724020f_1',
    'ho_noc_0862': '33a4da37_1',
    'ho_noc_0864': 'a769b9ac_1',
    'ho_noc_0870': '86177595_1',
    'ho_noc_0872': '186005f5_1',
    'ho_noc_0880': '238eeae2_1',
    'ho_noc_0889': '9f3667c8_1',
    'ho_oc_0039': 'ebf87d50_1',
    'ho_oc_0319': '16155c7f_1',
    'ho_oc_0333': 'b453861c_1',
    'ho_oc_0337': '74d34613_1',
    'ho_oc_0349': 'f316f42f_1',
    'ho_oc_0357': '860a503_1',
    'ho_oc_0365': '57745460_1',
    'ho_oc_0366': '45e4f4a7_1',
    'ho_ps_0100': 'b2f3cb12_1',
    'ho_ps_0101': '7a9572fb_1',
    'ho_ps_0102': '64f6fb0d_1',
    'ho_ps_0104': '20078921_1',
    'ho_ps_0106': '60f8aa54_1',
    'ho_ps_0150': 'd307a8f7_1',
    'ho_ps_0181': 'd29527cf_1',
    'loc_1050': '673aa0ab_1',
    'loc_1055': '38835ff8_1',
    'loc_1060': '1c7eecc7_1',
    'loc_1061': 'dcb1c119_1',
    'loc_1061-50': '94cf378b_1',
    'loc_1062': '68fd4b2b_1',
    'loc_1066': 'f3a2f47a_1',
    'loc_1101': '3ceb786e_1',
    'loc_1110': '1465a192_1',
    'loc_1120': 'b6934d81_1',
    'loc_1615': '5cc00593_1',
    'loc_1654': '957a5825_1',
    'loc_1655': '8ff97a53_1',
    'loc_1656': '4dec0cbb_1',
    'loc_1665': '87f2b87a_1',
    'loc_1666': '188f1068_1',
    'loc_1666e': '1b971bf5_1',
    'loc_1862': 'f6d7fa6c_1',
    'loc_200': 'e8243c2_1',
    'loc_200c': 'afc30125_1',
    'loc_200p': '6439cf41_1',
    'loc_200t': 'a808a57e_1',
    'loc_2016': '859a6696_1',
    'loc_2023': '5f4607f9_1',
    'loc_2023p': '422af51_1',
    'loc_2023t': '27d7e66b_1',
    'loc_2026': 'c703cda4_1',
    'loc_2029': '62012d4f_1',
    'loc_2034': 'f4497c94_1',
    'loc_2035': '9785d0bc_1',
    'loc_2036': 'd0215cbd_1',
    'loc_2056': '610e8af3_1',
    'loc_211': '3c1a0fd7_1',
    'loc_212p': '75177feb_1',
    'loc_212t': '288d9901_1',
    'loc_213p': '7bb2abb2_1',
    'loc_213t': 'e05e63be_1',
    'loc_217c': 'ef2a8d06_1',
    'loc_217p': '239fafb8_1',
    'loc_217t': '6b5bc5b9_1',
    'loc_2200': 'eee94525_1',
    'loc_2200t': '7a8b9eea_1',
    'loc_220t': '94694bd1_1',
    'loc_221': '5a664a55_1',
    'loc_221p': '9b31e597_1',
    'loc_222p': '795001ee_1',
    'loc_223p': '794d427e_1',
    'loc_224': 'a1bf9bfb_1',
    'loc_2245': '7c1be416_1',
    'loc_224e': 'e7e5dc20_1',
    'loc_2300': 'e47a8c38_1',
    'loc_2321': 'e1d73785_1',
    'loc_2328': '70c30b07_1',
    'loc_2329': 'bc9a3ce1_1',
    'loc_232p': 'e296bdc6_1',
    'loc_233': '9d279492_1',
    'loc_2330': 'fd7ae2cd_1',
    'loc_2332': 'fbc63950_1',
    'loc_2333': '72c78760_1',
    'loc_2343c': '4c92ad23_1',
    'loc_2343p': 'a19b4057_1',
    'loc_2343t': '6c06f3a1_1',
    'loc_2350': '8ca8d2ef_1',
    'loc_2353p': '75d58d97_1',
    'loc_2356c': 'a3a01f0e_1',
    'loc_2363c': '2a630d6f_1',
    'loc_2363p': '8270c027_1',
    'loc_2363t': 'b7e61833_1',
    'loc_2365': '519c31d2_1',
    'loc_237': 'b12a38ef_1',
    'loc_242': '1da700a1_1',
    'loc_243': '1653acf0_1',
    'loc_245': '17785292_1',
    'loc_246': 'dceb695a_1',
    'loc_247': '765b24c1_1',
    'loc_249': 'b5fdedea_1',
    'loc_400': 'e4f38ae5_1',
    'loc_41': '7af5e8a4_1',
    'loc_44': '6c6436c8_1',
    'loc_520': 'd7ffe422_1',
    'loc_54': '34031f1e_1',
    'loc_55': 'a9bcb0d4_1',
    'loc_58': '3bf621c0_1',
    'loc_59': '8cf2042d_1',
    'loc_600': '7657022_1',
    'loc_617': '3f9455ec_1',
    'loc_622': '84c1358b_1',
    'loc_623': 'db7af1f9_1',
    'loc_625': 'ee99f730_1',
    'loc_633': '2dc9cdd3_1',
    'loc_634': '55c6e19f_1',
    'loc_646': '9715b111_1',
    'loc_65': 'bb9a5edc_1',
    'loc_665': 'c089241c_1',
    'loc_671': '360a3d5_1',
    'loc_675': '318447cd_1',
    'loc_68': '5a1b4765_1',
    'loc_726': '5e89b38a_1',
    'loc_736': '24e7777c_1',
    'loc_746': '16489541_1',
    'loc_773': '34d560f4_1',
    'noc_1800': '61e88fcb_1',
    'noc_1887': 'e6c8fda3_1',
    'noc_2400': 'c969562f_1',
    'noc_2500': 'bf5fbefc_1',
    'noc_2550': 'e93954a8_1',
    'noc_3460': 'ee776402_1',
    'noc_6014': 'c085a4d2_1',
    'noc_6014-325': '8570c22d_1',
    'noc_6014-335': 'b2656ba9_1',
    'noc_6015': '61de5d5e_1',
    'noc_6017': 'ffc1d8d1_1',
    'noc_6050': '71060c35_1',
    'noc_6111': '525aee41_1',
    'noc_6119': '49b12b5b_1',
    'noc_6120': '2cfdd9d3_1',
    'noc_6121': 'cf9846f8_1',
    'noc_6142-100': 'fded1dc2_1',
    'noc_6162': 'cea3c76b_1',
    'noc_6167': '56a24d1_1',
    'noc_6176': 'e02f88d4_1',
    'noc_6264': 'f595e324_1',
    'noc_6357': '20dfe388_1',
    'noc_6361': '3007dfd4_1',
    'noc_6362': 'd3234e3f_1',
    'noc_6376': 'b3c93e09_1',
    'noc_6408': '9fa26965_1',
    'noc_6413': 'ec26adaa_1',
    'noc_6414-85': 'c43a86a3_1',
    'noc_6415': 'f9496a8a_1',
    'noc_6415a': '8c62ff5c_1',
    'noc_6417': '524470b0_1',
    'noc_6419': 'fbcb1010_1',
    'noc_6424': '274dc091_1',
    'noc_6430': '65c6f689_1',
    'noc_6434': '23035b26_1',
    'noc_6440': '53076f8b_1',
    'noc_6440-50': '59b5747d_1',
    'noc_6446': 'ad933c5a_1',
    'noc_6447': '5845e0af_1',
    'noc_6448': '6c8d4808_1',
    'noc_6456': 'a26960fd_1',
    'noc_6460': '689fb417_1',
    'noc_6464': 'eb65b612_1',
    'noc_6468': '57b38e69_1',
    'noc_6470': 'a3172bcc_1',
    'noc_6482': '54070e5e_1',
    'noc_6500': 'd15dd165_1',
    'noc_6502': '33daa6fe_1',
    'noc_6511': 'b3bbc806_1',
    'noc_6517': '6dc53740_1',
    'noc_6519-1': '5efa00d2_1',
    'noc_6530': 'f4c54d2c_1',
    'noc_6536-1': '789b7fd2_1',
    'noc_6556': '6c70b2bc_1',
    'noc_6557': 'df07be03_1',
    'noc_6646': '54cc4a7e_1',
    'noc_6650': '224f448_1',
    'noc_6660': '7e6146ee_1',
    'noc_6672': '3e43f265_1',
    'noc_6800': 'a5345389_1',
    'noc_6805': '3c010605_1',
    'noc_6814': '3f9fdfdd_1',
    'noc_6820': '12033f1c_1',
    'noc_6822': 'bd65dd20_1',
    'noc_6827': '5e200011_1',
    'oc_3309': '14aef413_1',
    'oc_3330': '8efd89d3_1',
    'oc_3356': 'c54bf93c_1',
    'oc_3357': '93d35731_1',
    'oc_3359': '755bc092_1',
    'oc_3360': '78510881_1',
    'oc_3361': '8ff0ebe9_1',
    'oc_3362': 'cd3fd27_1',
    'oc_3366': '64db7f5d_1',
    'oc_3370': '7fbd4d3c_1',
    'oc_3376': 'e09ef38f_1',
    'oc_3409': '97398688_1',
    'oc_3413': 'b9c7a0bd_1',
    'oc_3424': 'ac8b3504_1',
    'oc_3428': '6860f545_1',
    'oc_3434': '88c66316_1',
    'oc_3435': 'c241f10d_1',
    'oc_3444': '6b20fd63_1',
    'oc_3456': '9b90a26f_1',
    'oc_3461': 'c7a0077d_1',
    'oc_3462': '8c8715dd_1',
    'oc_3464': 'd99f926b_1',
    'oc_3469': '7381194c_1',
    'oc_3472': '3dce6386_1',
    'oc_3482': 'f1240c5c_1',
    'oc_3496': 'd9e5d08f_1',
    'oc_3509': 'e46c1364_1',
    'oc_3512': '793137b5_1',
    'oc_3520': '59052924_1',
    'oc_3530': '95a02b8e_1',
    'oc_3535': '77dd0929_1',
    'oc_3540': '14d46579_1',
    'oc_3545': '8fad5987_1',
    'oc_3562': '1e69e5f9_1',
    'oc_3619': '1a21d669_1',
    'oc_3656': 'a7c02644_1',
    'oc_3662': '1332d912_1',
    'oc_3665': 'a572c085_1',
    'oc_3927': 'ae61f92b_1',
    'oc_6512': 'c3bb2295_1',
    'oc_6544': '8f0a92cb_1',
    'phono_12': '19f821c1_1',
    'phono_39': '409d598f_1',
    'ps_1010': 'f980dd2e_1',
    'ps_1011': 'e1c56b38_1',
    'ps_1015': 'd43cd3c_1',
    'ps_1032': 'b6d031a7_1',
    'ps_1034': '71a659dc_1',
    'ps_1041': 'f87d500d_1',
    'ps_1043': 'be6a9cb8_1',
    'ps_1044': '238c29f3_1',
    'ps_1053': '554f9312_1',
    'ps_1144': '65c82b45_1',
    'ps_a': '53c575c7_1',
    'ps_kw': '6b861eec_1',
    'ps_lw': 'b935003e_1',
    'ps_r': '2834525a_1',
    'ps_rw': '110440f5_1',
    'ps_rx': '3dd518d8_1',
    'ps_s': '47bfadc_1',
    'ps_sw': 'da5d4c4_1',
    'ps_tw': 'e61ecdc5_1',
    'ps_v': '9179b6f5_1',
    'ps_vw': '1cbd8b8c_1',
    'ps_zwr': '40cf2bb7_1',
    'rac_5200': 'a018f8b1_1',
    'rac_5201': '83482061_1',
    'rac_5202': '4d96e348_1',
    'rac_5210': 'bfbdf650_1',
    'rac_5501': 'eee3d8c_1',
    'rac_5502': '93b96f13_1',
    'rac_acc_5151': 'a8e9dd82_1',
    'rac_acc_5425': 'df208a72_1',
    'rac_acc_5451': '63f530b6_1',
    'rac_ps_5300': '267e534a_1',
    'rac_ps_5301': 'd4e50ed1_1',
    'rac_ps_5303': '35f14b26_1',
    'stc_022': '2f13a5af_1',
    'stc_042': '5eaaf5ab_1',
    'stc_1022': 'dbbc9e33_1',
    'stc_1024': '6166f545_1',
    'stc_112': '79222181_1',
    'stc_1121': 'f6a48125_1',
    'stc_1122': '63b4a93b_1',
    'stc_1122e': '5e011dbe_1',
    'stc_112r': '22c123d9_1',
    'stc_142': '4744cd48_1',
    'te_5c': '31c99c55_1',
    'te_5d': '756fb3c3_1',
    'te_5f': 'a48e6f96_1',
    'ten_1862t': '9c3df8c3_1',
    'ten_242t': '3fe6ef22_1',
    'ten_243w': '1b1ebc6a_1',
    'ten_244t': '5575d37e_1',
    'ten_2671w': 'a3540615_1',
    'ten_6026': '2a2f05eb_1',
    'ten_b': 'fe4f6a6a_1',
    'ten_t': '248017d3_1',
    'ten_w': '947d2ac8_1',
  };
  // ── Atlas parts diagrams — v0.9.1802: the list and the matcher moved to
  // atlas-diagrams-config.js, which the parts lookup (app-data.js) reads too,
  // so the "Parts diagram" buttons and the parts listed under them come from
  // ONE list and ONE matcher. These names stay so the panel code reads as
  // before. (v0.9.1643 list, v0.9.1744 Sub Type matching, v0.9.1802 matcher.)
  var ATLAS_DL = window.ATLAS_DL || 'https://download.atlasrr.com';
  var ATLAS_PAGE = window.ATLAS_PAGE || 'https://shop.atlasrr.com/t-partsdiagrams.aspx';
  function _atlasScale(eraKey) { return (typeof window.atlasScale === 'function') ? window.atlasScale(eraKey) : null; }
  function _atlasMatchAll(item, eraKey) { return (typeof window.atlasDiagramsFor === 'function') ? window.atlasDiagramsFor(item, eraKey) : null; }
  function _atlasMatch(item, eraKey) {
    var all = _atlasMatchAll(item, eraKey);
    return all ? all[0] : null;
  }
  function _atlasFamilies(sc) { return (typeof window.atlasFamilies === 'function') ? window.atlasFamilies(sc) : []; }

  // ── v0.9.1646: Trainz exploded diagrams (see trainz-diagrams-config.js) ──
  // v0.9.2038 (Workbench check 2026-10-28, B14/B15): matched by MAKER + ERA +
  // number, never by number alone. Catalog numbers repeat across makers and
  // eras, and the number-only match sent American Flyer 350/356/342, Marx
  // 1666/400, prewar 617/211 and postwar 6822 to Lionel diagrams of other
  // trains. Trainz's library is Lionel's (plus six of Lionel's own American
  // Flyer models); each diagram's family is read off its title:
  //   'af'      — "American Flyer …" (Lionel-made AF, item tab mod_s)
  //   'prewar'  — "Prewar …"                         (item tab prewar)
  //   'modern'  — "MPC …" / "LTI …" (6-xxxxx numbers) (item tabs mpc / mod)
  //   'postwar' — everything else                     (item tab pw)
  // Any other tab (Marx, Gilbert American Flyer, MTH, Atlas, …) gets none —
  // the Google button below still searches for it. The 6-prefix juggling
  // (18860 ↔ 618860) is a MODERN rule only: postwar 6822 is not MPC 6-6822.
  // A postwar sub-number (3562-25, 6436-110) also tries its base (3562).
  // A number the title spells as "44 Ton" is a size, not an item: postwar 44
  // is the Missile Launcher, not the 44 Ton Switcher.
  var _tzLookup = null;
  function _tzFamily(e) {
    var t = (String(e.t || '') + ' ' + String(e.h || '')).toLowerCase();
    if (/american flyer/.test(t)) return 'af';
    if (/\bpre-?war\b/.test(t)) return 'prewar';
    if (/\bmpc\b|\blti\b/.test(t)) return 'modern';
    return 'postwar';
  }
  // 2026-11-07 (onerow; [stated] Brad: "fix the family rule … in the weekly
  // crawl and _tzLiveCheck alike"). A title's words are not enough: Trainz
  // calls the modern 6-6426 / 6-6427 / 6-6428 work cabooses "Lionel 6427 6426
  // 6428 Transfer Caboose" — no MPC, no LTI — so it was filed postwar and
  // Brad's postwar 6427 Porthole Caboose got a second, wrong button (and the
  // postwar 6426 flatcar and 6428 mail car would too). The PAGE lists its
  // products as "Lionel 6-6427 …"; the weekly crawl reads that and writes the
  // numbers in `m`. Read on 2026-11-07 from all 715 pages: 6 diagrams carry
  // modern numbers under a plain title. A list without `m` (the built-in list,
  // an older weekly file) asks RR_TRAINZ_MODERN_PAGES (config.js) by page name.
  function _tzModernNums(e) {
    var m = (typeof e.m === 'string') ? e.m
      : ((typeof RR_TRAINZ_MODERN_PAGES !== 'undefined' && RR_TRAINZ_MODERN_PAGES[e.h]) || '');
    var out = {};
    m.split('|').forEach(function (k) { if (k) out[k] = 1; });
    return out;
  }
  // 2026-11-07 ([stated] Brad: "the Trainz button label is cut off at 60
  // characters ("…2329 Re") — show a clean short label"). The crawl keeps 60
  // characters of Trainz's title (135 of 715 are cut). The button says what
  // the drawing IS — the title less "Lionel", less the item numbers it lists
  // (they are in `n`), less a word cut in half at the 60th character; the full
  // title stays as the button's hover words.
  function _tzLabel(e, itemNum) {
    var t = String(e.t || '');
    var cut = t.length >= 60;
    var nums = {};
    String(e.n || '').split('|').forEach(function (k) { if (k) nums[k] = 1; });
    var words = t.replace(/^\s*lionel\s+/i, '').split(/\s+/);
    if (cut && words.length > 1) words.pop();
    // only a catalog NUMBER goes (it starts with a digit); a model name the
    // number rule also keeps (SD18, GP20, Dash-8-40B) stays, and so does a
    // number the title shows as a size or a gauge ("44 Ton", "O27") — _tzJunkKey.
    // "2530,2531,2541" (numbers run together with commas) goes as a whole.
    var _numTok = function (p) { var k = p.replace(/[^A-Za-z0-9]/g, '').toUpperCase(); return !!(k && nums[k] && /^\d/.test(k) && !_tzJunkKey(k, t)); };
    var keep = words.filter(function (w) {
      var parts = w.split(',').filter(function (p) { return p.replace(/[^A-Za-z0-9]/g, ''); });
      return !(parts.length && parts.every(_numTok));
    });
    var s = keep.join(' ').replace(/(^|\s)[&\/,]+(?=\s|$)/g, ' ').replace(/\s*,\s*(,\s*)+/g, ', ')
      .replace(/^[\s,&\/-]+|[\s,&\/-]+$/g, '').replace(/\s{2,}/g, ' ');
    // nothing left but the line's name (a title that is all numbers, cut at 60):
    // name the drawing by THIS item's number instead
    if (!s.replace(/\b(mpc|lti|postwar|prewar|pre-war|american\s+flyer)\b/ig, '').replace(/[\s,&\/-]/g, '')) {
      var own = String(itemNum || '').trim() || String(e.n || '').split('|')[0];
      s = (s ? s + ' ' : '') + 'No. ' + own;
    }
    return s;
  }
  function _tzItemFamily(eraKey) {
    var e = String(eraKey || '').toLowerCase();
    if (e === 'pw') return 'postwar';
    if (e === 'prewar') return 'prewar';
    if (e === 'mpc' || e === 'mod') return 'modern';
    if (e === 'mod_s') return 'af';
    return null;
  }
  // v0.9.2042 ([stated] Brad, 2026-10-29, on No. 224 — a 2-6-2 steam engine
  // whose Trainz button opened the 200-series Alco diesel: "we need to work on
  // items that have the same item number"). Maker + era is not enough inside one
  // era: postwar 224 is both a 1945 Prairie and a 1960 Alco, and 66 numbers in
  // Trainz's list point at more than one diagram. So the KIND has to agree too:
  // the item's kind is its type bucket (getTypeBucket, type-groups.js — the ONE
  // classifier), the diagram's kinds are read off its title (_tzTitleKinds). A
  // title whose kind can't be told (a "Launcher", an "Excavator") is never
  // ruled out. EVERY diagram of the right kind is offered, not only the first:
  // 221 has a 1946 and a 1947 version, 726 an Early and a Late.
  var _TZ_BUCKET_KIND = {
    'Steam Locomotive': 'steam', 'Diesel Locomotive': 'diesel', 'Electric Locomotive': 'electric',
    'Motorized Unit': 'motorized', 'Trolley': 'motorized', 'Tender': 'tender',
    'Boxcar': 'car', 'Caboose': 'car', 'Flatcar': 'car', 'Gondola': 'car', 'Hopper': 'car', 'Intermodal': 'car',
    'Operating Freight': 'car', 'Passenger Car': 'car', 'Stock Car': 'car', 'Tank Car': 'car', 'Vat Car': 'car', 'Reefer': 'car', 'Maintenance of Way': 'car',
    'Transformer/Power': 'transformer', 'Track': 'track', 'Accessory': 'accessory', 'Vehicle': 'accessory'   // 2026-12-05 (vehicletype): a vehicle's diagram is an accessory's (as it was before the type)
  };
  function _tzItemKind(item) {
    var b = '';
    try { b = (typeof getTypeBucket === 'function') ? String(getTypeBucket(item) || '') : ''; } catch (eB) { b = ''; }
    return _TZ_BUCKET_KIND[b] || null;     // a set, paper, a tool — no kind to hold the diagram to
  }
  // every kind a title names — "264 Lumber Platform & 6264 Lumber Car" is both
  // an accessory and a car. An empty list = can't tell → never ruled out.
  function _tzTitleKinds(e) {
    var t = (String(e.t || '') + ' ' + String(e.h || '').replace(/-/g, ' ')).toLowerCase();
    var k = [];
    if (/transformer/.test(t)) k.push('transformer');
    if (/\btender\b/.test(t) && !/\blocomotive|\bloco\b/.test(t)) k.push('tender');
    if (/turnout|remote control track|track set|super o component/.test(t)) k.push('track');
    if (/section gang|inspection car|ballast tamper|tie jector|snowplow|maintenance car|motorized|trolley|handcar|\brdc\b|budd|fire fighting car|burro crane|track cleaning car/.test(t)) k.push('motorized');
    if (/\bsteam\b|\b\d \d \d\b|\d-\d-\d|turbine|hudson|berkshire|prairie|scout locomotive/.test(t)) k.push('steam');
    if (/\belectric\b|gg[ -]?1|ep[ -]?5|boxcab|little joe|rectifier/.test(t)) k.push('electric');
    if (/diesel|\balco\b|\bf[ -]?3|\bgp[ -]?\d|\bnw[ -]?2\b|switcher|trainmaster|\bsd[ -]?\d|\bsw[ -]?\d|\bu\d\d[bc]?\b|\brs[ -]?\d\b|\bes44|\bac\d{4}/.test(t)) k.push('diesel');
    if (/\bcars?\b|caboose|boxcar|hopper|gondola|flatcar|passenger|coach|observation/.test(t)) k.push('car');
    if (/signal|station|tower|gate|beacon|loader|unloader|bridge|derrick|ramp|sawmill|flasher|culvert|icing|dispatch|transfer table|news stand|gate man|circuit breaker|block control|code transmitter|controller|air whistle|platform|mail bag|shed|shop|house|stand|diner|loading dock|windmill|lamp|mill|crane|flagman|elevator/.test(t)) k.push('accessory');
    return k;
  }
  // kinds that share a diagram: a tender's parts are on its engine's sheet; the
  // powered units (diesel, electric — Trainz files the 2329 Rectifier on the
  // GP-7 sheet — and motorized units) overlap; a motorized unit is often a
  // "car" in a title (Track Cleaning Car); a circuit breaker or controller is
  // filed under power and accessories both; an operating car and its platform
  // share a sheet (3656 Stock Car & Corral, 264, the 2306 Icing Station + car).
  var _TZ_KIN = { 'steam|tender': 1, 'diesel|electric': 1, 'diesel|motorized': 1, 'electric|motorized': 1, 'car|motorized': 1, 'accessory|transformer': 1, 'accessory|car': 1 };
  function _tzKindsAgree(a, b) {
    if (!a || !b || a === b) return true;
    return !!_TZ_KIN[[a, b].sort().join('|')];
  }
  function _tzFits(itemKind, e) {
    var ks = _tzTitleKinds(e);
    if (!itemKind || !ks.length) return true;
    return ks.some(function (k) { return _tzKindsAgree(itemKind, k); });
  }
  // a number that a title shows as something else: a size ("44 Ton", "175
  // Watt"), a year ("1950 Model", "- 1946 Version", "(1947-1949)"), a gauge (O27)
  function _tzJunkKey(k, title) {
    var t = String(title || '');
    if (/^O27$/i.test(k)) return true;
    if (new RegExp('\\b' + k + '[ -]?(ton|watt)\\b', 'i').test(t)) return true;
    if (/^(19\d\d){2}$/.test(k)) return true;
    if (/^19\d\d$/.test(k) && new RegExp(k + '\\s*(model|version|\\((early|late)\\))|\\(' + k + '|' + k + '\\s*-\\s*\\d{4}|\\d{4}\\s*-\\s*' + k, 'i').test(t)) return true;
    return false;
  }
  function _tzDiagrams(item, eraKey) {
    var list = window.TRAINZ_DIAGRAMS;
    if (!list || !list.length || !item) return [];
    if (eraKey === undefined) {
      try { eraKey = (typeof _itemEraKey === 'function') ? _itemEraKey(item) : (item._era || item.era || null); } catch (eE) { eraKey = null; }
    }
    var fam = _tzItemFamily(eraKey);
    if (!fam) return [];
    if (!_tzLookup) {
      _tzLookup = { af: {}, prewar: {}, modern: {}, postwar: {} };
      list.forEach(function (e) {
        var f = _tzFamily(e), mod = _tzModernNums(e);
        e.n.split('|').forEach(function (k) {
          if (!k || _tzJunkKey(k, e.t)) return;
          var fk = mod[k] ? 'modern' : f;           // 2026-11-07: the PAGE says 6-6427 → modern, whatever the title says
          var b = _tzLookup[fk][k] || (_tzLookup[fk][k] = []);
          if (b.indexOf(e) < 0) b.push(e);
        });
      });
    }
    var map = _tzLookup[fam];
    var raw = String(item.itemNum || '').trim().toUpperCase().replace(/^X/, '');
    var n = raw.replace(/[^A-Z0-9]/g, '');
    if (!n) return [];
    var tries = [n], dashedJoin = false;
    if (fam === 'modern' || fam === 'af') {
      if (/^6\d{4,}$/.test(n)) tries.push(n.slice(1));          // 618860 -> 18860
      else if (/^\d{4,}$/.test(n)) tries.push('6' + n);         // 18860 -> 618860
    } else if (/^[0-9A-Z]+-\d+$/.test(raw)) {
      tries.push(raw.replace(/-\d+$/, '').replace(/[^A-Z0-9]/g, ''));   // 3562-25 -> 3562
      // v0.9.2042: the dash run together ("64-15" → 6415, "6827-100" →
      // 6827100) is tried first, but must be the SAME kind exactly — Trainz
      // spells 6827-100 that way, while 64-15 (a lamp) is not the 6415 tank car.
      dashedJoin = true;
    }
    var base = n.replace(/[A-Z]+$/, '');
    if (base && base !== n) tries.push(base);                 // 2343C -> 2343 (after exact)
    var kind = _tzItemKind(item);
    // a part of another item — a lamp, a parts packet, a contactor (2026-58,
    // 3424-94, 145C) — matched through its BASE number gets the base item's
    // sheet whatever it is: that sheet is where its parts are. Its OWN number
    // (an exact match) must still be the same kind: 64-15, a lamp, is not the
    // 6415 tank car.
    var partOf = (kind === 'accessory' || kind === 'track' || kind === 'transformer' || !kind);
    for (var i = 0; i < tries.length; i++) {
      var viaBase = (tries[i] !== n) && !((fam === 'modern' || fam === 'af') && i === 1);
      var strict = (i === 0 && dashedJoin);
      var hits = (map[tries[i]] || []).filter(function (e) {
        if (strict) { var ks = _tzTitleKinds(e); return !kind || !ks.length || ks.indexOf(kind) >= 0; }
        return (viaBase && partOf) || _tzFits(kind, e);
      });
      if (hits.length) return hits;
    }
    return [];
  }
  // the first of them — for the "Covers" suggestion, which wants one family
  function _tzDiagram(item, eraKey) { return _tzDiagrams(item, eraKey)[0] || null; }

  // ── 2026-11-03: the Trainz list stays current without an app release ──
  // PLAN_2026-11-02_TRAINZ_DIAGRAMS_LIVE, Part 1 ([stated] Brad 2026-11-03
  // "Yes" to building it). Trainz renames and adds diagram pages all the time;
  // a list built into a release goes stale between releases (76 of 648 links
  // moved in one month). Every Monday the crawl on Brad's PC opens every Trainz
  // diagram page and publishes harvests/trainz-diagrams-live.json. The app
  // reads it HERE, in the background, the first time the diagram links are
  // built (_maintDiagramLinksHtml), and uses it only when:
  //   • it passes every check in _tzLiveCheck, and
  //   • it is at least as new as the list built into this release.
  // The last good copy is kept on this device for offline use. The built-in
  // list (trainz-diagrams-config.js) is the safety net: a missing, broken,
  // short or old file changes nothing.
  // The MATCHER IS UNTOUCHED. _tzUse is the ONE place a list is swapped: it
  // replaces the list _tzDiagrams already reads (window.TRAINZ_DIAGRAMS) and
  // drops the lookup built from the old one. The service worker never caches
  // this file (sw.js), so a new week's list, or an undo, arrives on the next
  // open. The site copy always wins over this device's copy, so putting back
  // last week's file on the site is a working undo.
  // The crawl's publisher (Task38_crawl/weekly/publish_trainz_live.py,
  // check_file) makes these SAME checks before it publishes, so a file this
  // reader would refuse is never put on the site. Change one, change both.
  var _TZ_LIVE = {
    url: '../harvests/trainz-diagrams-live.json',   // the app is at /app/, the file at /harvests/ — same site
    format: 'rr-trainz-diagrams-1',
    min: 600,          // fewer = something went wrong at Trainz or in the crawl
    max: 5000,         // a runaway file is refused, never kept
    key: 'rr_tz_live_v1'
  };
  var _TZ_BUILT_IN = { diagrams: window.TRAINZ_DIAGRAMS || [], pulled: String(window.TRAINZ_DIAGRAMS_PULLED || '') };
  var _tzLiveAsked = false;
  // '' = good; anything else is the reason the list is refused
  function _tzLiveCheck(doc) {
    if (!doc || typeof doc !== 'object') return 'not a list';
    if (doc.format !== _TZ_LIVE.format) return 'not format ' + _TZ_LIVE.format;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(doc.pulled || ''))) return 'no pulled date';
    var d = doc.diagrams;
    if (!Array.isArray(d)) return 'no diagrams';
    if (d.length < _TZ_LIVE.min) return 'only ' + d.length + ' diagrams';
    if (d.length > _TZ_LIVE.max) return d.length + ' diagrams is too many';
    if (doc.count !== d.length) return 'says ' + doc.count + ' diagrams, holds ' + d.length;
    var seen = {};
    for (var i = 0; i < d.length; i++) {
      var e = d[i];
      var _ks = (e && typeof e === 'object') ? Object.keys(e).sort().join(',') : '';
      if (_ks !== 'h,n,t' && _ks !== 'h,m,n,t') return 'entry ' + i + ' is malformed';
      if (typeof e.n !== 'string' || !/^[A-Z0-9|]*$/.test(e.n)) return 'entry ' + i + ': item numbers';
      // 2026-11-07: `m` = the numbers the page sells as modern Lionel (6-NNNN) —
      // each one of the entry's own numbers, nothing else
      if (_ks === 'h,m,n,t') {
        if (typeof e.m !== 'string' || !/^[A-Z0-9|]*$/.test(e.m)) return 'entry ' + i + ': modern numbers';
        var _nn = '|' + e.n + '|';
        if (e.m.split('|').some(function (k) { return k && _nn.indexOf('|' + k + '|') < 0; })) return 'entry ' + i + ': a modern number it does not list';
      }
      if (typeof e.t !== 'string' || !e.t || e.t.length > 60) return 'entry ' + i + ': title';
      // the page name goes inside the link the button opens: lower-case
      // letters, digits and dashes ONLY — never a quote, a slash or a space
      if (typeof e.h !== 'string' || !/^[a-z0-9][a-z0-9-]{0,199}$/.test(e.h)) return 'entry ' + i + ': page name';
      if (seen[e.h]) return 'two diagrams share one page';
      seen[e.h] = 1;
    }
    return '';
  }
  function _tzUse(doc, source) {
    window.TRAINZ_DIAGRAMS = doc.diagrams;
    window.TRAINZ_DIAGRAMS_PULLED = doc.pulled;
    window.TRAINZ_DIAGRAMS_SOURCE = source;   // 'device' or 'site' (never shown; for checks)
    _tzLookup = null;                          // the matcher rebuilds from the list now in use
  }
  // this device's last good copy — used at start-up when it is good and not
  // older than the built-in list (an app release with a newer list wins)
  function _tzLiveFromDevice() {
    try {
      var doc = JSON.parse(localStorage.getItem(_TZ_LIVE.key) || 'null');
      if (doc && !_tzLiveCheck(doc) && String(doc.pulled) >= _TZ_BUILT_IN.pulled) _tzUse(doc, 'device');
    } catch (e) {}
  }
  _tzLiveFromDevice();
  // the site's list — asked for ONCE per open of the app, never blocking a screen
  function _tzLiveRefresh() {
    if (_tzLiveAsked || typeof fetch !== 'function') return null;
    _tzLiveAsked = true;
    return fetch(_TZ_LIVE.url, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (doc) {
        var bad = _tzLiveCheck(doc);
        if (bad) { console.warn('[trainz] the site list was refused: ' + bad); return false; }
        if (String(doc.pulled) < _TZ_BUILT_IN.pulled) return false;   // older than this release's own list
        _tzUse(doc, 'site');
        try { localStorage.setItem(_TZ_LIVE.key, JSON.stringify(doc)); } catch (eS) {}
        return true;
      })
      .catch(function (e) { console.warn('[trainz] the site list could not be read: ' + (e && e.message)); return false; });
  }

  // ── v0.9.1690: Maerklin's own spare-parts index (marklin-parts-config.js).
  // Maerklin keys everything by article number and never re-uses one, so this
  // is an exact-number lookup — no prefix juggling, unlike Lionel. Only
  // Maerklin-tab items ask, so an Atlas 37087 cannot borrow a Maerklin sheet.
  function _marklinParts(item) {
    var P = window.MARKLIN_PARTS;
    if (!P || !item) return null;
    var era = String(item._era || item.era || '').toLowerCase();
    var mfr = String(item.manufacturer || '').toLowerCase();
    if (era.indexOf('marklin') !== 0
        && mfr.indexOf('marklin') < 0 && mfr.indexOf('m\u00e4rklin') < 0) return null;
    var n = String(item.itemNum || '').trim().replace(/[^0-9]/g, '');
    if (!n) return null;
    var e = P[n] || P[n.replace(/^0+/, '')] || P['0' + n];
    if (!e) return null;
    var out = { t: e.t || '', d: e.d || '', s: e.s ? 1 : 0, num: n };
    return (out.d || out.s) ? out : null;
  }

  var _pwsmLookup = null;
  function _pwsmFile(num) {
    if (!_pwsmLookup) {
      _pwsmLookup = {};
      Object.keys(PWSM_FILES).forEach(function (f) {
        PWSM_FILES[f].split(',').forEach(function (n) {
          if (n && _pwsmLookup[n] == null) _pwsmLookup[n] = f;
        });
      });
    }
    // v0.9.2038 (B17): the app spells a powered unit "2343-P" — the dash goes
    // before the letter is read (it used to leave "2343-" and find nothing).
    var n = String(num == null ? '' : num).trim().toUpperCase().replace(/^X/, '').replace(/-([A-Z]+)$/, '$1');
    if (!n) return null;
    if (_pwsmLookup[n]) return _pwsmLookup[n];                      // exact (protects 2343C etc.)
    var noSub = n.replace(/-\d+$/, '');                             // 6142-75 → 6142
    if (noSub !== n && _pwsmLookup[noSub]) return _pwsmLookup[noSub];
    // v0.9.2038 (B17): the powered unit, however it is spelled. The catalog
    // writes P (2343P, 204P, 2031P); LCCA's index writes P for the F-3s and A
    // for the Alcos (204A, 2031A). A bare number with no letter (the 2343 /
    // 2353 / 2356 rows) is the engine — its powered unit's section.
    var pa = /P$/.test(noSub) ? noSub.replace(/P$/, 'A') : /A$/.test(noSub) ? noSub.replace(/A$/, 'P') : '';
    if (pa && _pwsmLookup[pa]) return _pwsmLookup[pa];
    if (/^\d+$/.test(noSub)) {
      if (_pwsmLookup[noSub + 'P']) return _pwsmLookup[noSub + 'P'];
      if (_pwsmLookup[noSub + 'A']) return _pwsmLookup[noSub + 'A'];
    }
    var noSuf = noSub.replace(/[A-Z]+$/, '');                       // 2046W → 2046 (only after exact miss)
    if (noSuf && noSuf !== noSub && _pwsmLookup[noSuf]) return _pwsmLookup[noSuf];
    return null;
  }

  // ══ v0.9.1896: Lionel's postwar service manual — OUR scans ═════════════
  // [stated] Brad, 2026-10-08: "our new lionel maintenance sheets should show
  // up under the manuals and parts diagrams section. it should auto show the
  // sheet from our list. this should be above the lcca members button" and
  // "if our item is lionel postwar, it should already know its diagram."
  // The list is the master's service-manual tab (SERVICE_MANUAL_TAB, config.js
  // — the ONE place the name lives): one row per sheet, "Covers items" = the
  // catalog numbers the sheet serves (from the page itself, Lionel's 1961
  // cross-index and the LCCA index), "Covers (closest similar)" = Lionel's own
  // "closest similar item" pointers, "Scan link" / "Back scan link" = our scan
  // on the master's Drive. Read ONLY when a Lionel postwar item's Maintenance
  // opens; kept for the session, and on this device until the Master Version
  // changes or CATALOG_REFRESH_MAX_AGE_DAYS pass. Columns are read BY HEADER
  // NAME. Only sheets we have a scan of are kept — nothing to show otherwise.
  var _SM_CACHE_KEY = 'rr_sm_cache_v1';
  var _smRows = null, _smLoading = null;
  var _SM_HDR = { id: 'sheetid', sec: 'section', pg: 'page', dt: 'dateprinted', ty: 'pagetype',
                  cov: 'coversitems', sim: 'coversclosestsimilar', u: 'scanlink', b: 'backscanlink' };
  // a scan link is only ever our Drive — anything else on the sheet is ignored
  function _smSafeUrl(u) {
    u = String(u == null ? '' : u).trim();
    return /^https:\/\/drive\.google\.com\/[A-Za-z0-9_\-\/?=&.]+$/.test(u) ? u : '';
  }
  // the sheet's values (header row first) → the scanned sheets, compact
  function _smParse(values) {
    if (!values || !values.length) return [];
    var hdr = values[0].map(function (h) { return String(h == null ? '' : h).toLowerCase().replace(/[^a-z0-9]/g, ''); });
    var col = {};
    Object.keys(_SM_HDR).forEach(function (k) { col[k] = hdr.indexOf(_SM_HDR[k]); });
    if (col.sec < 0 || col.cov < 0 || col.u < 0) {
      console.warn('[service-manual] tab header missing Section / Covers items / Scan link — nothing shown');
      return [];
    }
    var out = [];
    for (var i = 1; i < values.length; i++) {
      var r = values[i] || [];
      var cell = function (k) { return col[k] < 0 ? '' : String(r[col[k]] == null ? '' : r[col[k]]).trim(); };
      var u = _smSafeUrl(cell('u'));
      if (!u) continue;
      out.push({ id: cell('id'), sec: cell('sec'), pg: cell('pg'), dt: cell('dt'), ty: cell('ty'),
                 cov: cell('cov'), sim: cell('sim'), u: u, b: _smSafeUrl(cell('b')), o: i });
    }
    return out;
  }
  // one catalog number, the way both sides are compared: capitals, no spaces,
  // the Lionel unit letter joined (2343-P → 2343P; 6464-100 keeps its dash),
  // and a year in brackets set aside — 2245C(54) → { k: '2245C', y: '54' }
  function _smTok(s) {
    s = String(s == null ? '' : s).toUpperCase().replace(/\s+/g, '');
    var y = '';
    var m = s.match(/\((\d{2,4})\)$/);
    if (m) { y = m[1].slice(-2); s = s.slice(0, m.index); }
    return { k: s.replace(/-(?=[PTCD]$)/, ''), y: y };
  }
  // which sheets serve this number? Same ladder as _pwsmFile (the LCCA index):
  // exact first; a plain number also asks for its P (the catalog writes the
  // powered A-unit 2343, Lionel's index 2343P); then the -NN variation
  // dropped (2026-58 → 2026); then trailing letters dropped (2046W → 2046) —
  // each step ONLY when the one before found nothing. "Closest similar" rows
  // are Lionel's own pointer and are kept apart, never mixed in.
  function _smMatch(rows, itemNum) {
    var res = { direct: [], similar: [] };
    var n = _smTok(String(itemNum == null ? '' : itemNum).replace(/^X(?=\d)/, '')).k;
    if (!n || !rows || !rows.length) return res;
    var noSub = n.replace(/-\d+$/, '');
    var noSuf = noSub.replace(/[A-Z]+$/, '');
    var steps = [[n]];
    if (/^\d+$/.test(n)) steps[0].push(n + 'P');
    if (noSub !== n) steps.push(/^\d+$/.test(noSub) ? [noSub, noSub + 'P'] : [noSub]);
    if (noSuf && noSuf !== noSub) steps.push([noSuf, noSuf + 'P']);
    function find(field) {
      for (var s = 0; s < steps.length; s++) {
        var hits = [];
        rows.forEach(function (r) {
          // a year tag only when every matching entry on the sheet names the
          // SAME year — "2245C(54), 2245C(55)" is both versions, no tag
          var toks = String(r[field] || '').split(/[,;]/), ys = [], any = false, plain = false;
          for (var t = 0; t < toks.length; t++) {
            var tk = _smTok(toks[t]);
            if (!tk.k || steps[s].indexOf(tk.k) < 0) continue;
            any = true;
            if (!tk.y) plain = true; else if (ys.indexOf(tk.y) < 0) ys.push(tk.y);
          }
          if (any) hits.push({ r: r, y: (!plain && ys.length === 1) ? ys[0] : '' });
        });
        if (hits.length) return hits;
      }
      return [];
    }
    res.direct = find('cov');
    var seen = {};
    res.direct.forEach(function (h) { seen[h.r.o] = 1; });
    res.similar = find('sim').filter(function (h) { return !seen[h.r.o]; });
    return res;
  }
  // printing date → a number to sort by (10-59 → 5910; "no date" → -1)
  function _smDateNum(d) {
    d = String(d || '');
    var m = d.match(/(\d{1,2})-(\d{2})\s*$/);
    if (m) return +m[2] * 100 + +m[1];
    m = d.match(/19(\d{2})/);
    return m ? +m[1] * 100 : -1;
  }
  function _smPageNum(p) {
    p = String(p || '').toLowerCase();
    var m = p.match(/(\d+)/);
    var pl = /\bpl\b|parts list|prelim/.test(p);   // parts lists after the numbered pages
    if (!p || p === 'no number') return 0;
    return (pl ? 1000 : 0) + (m ? +m[1] : (pl ? 0 : 999));
  }
  // newest printing of each section + page first (in manual order), the
  // older printings of the same page after, quieter
  function _smOrder(hits) {
    var secOrder = {};
    hits.forEach(function (h) { var s = h.r.sec; if (secOrder[s] == null || h.r.o < secOrder[s]) secOrder[s] = h.r.o; });
    var sorted = hits.slice().sort(function (a, b) {
      return (secOrder[a.r.sec] - secOrder[b.r.sec])
          || (_smPageNum(a.r.pg) - _smPageNum(b.r.pg))
          || String(a.r.pg).localeCompare(String(b.r.pg))
          || (_smDateNum(b.r.dt) - _smDateNum(a.r.dt))
          || (a.r.o - b.r.o);
    });
    var newest = [], older = [], had = {};
    sorted.forEach(function (h) {
      var k = h.r.sec + '|' + String(h.r.pg).toLowerCase();
      if (had[k]) older.push(h); else { had[k] = 1; newest.push(h); }
    });
    return { newest: newest, older: older };
  }
  function _smLabel(h) {
    var r = h.r, parts = [r.sec, r.ty || 'Sheet'];
    var pg = String(r.pg || '').trim();
    if (pg && !/^(pl|no number)$/i.test(pg)) parts.push(pg);
    if (r.dt && !/^no date$/i.test(r.dt)) parts.push(r.dt);
    if (h.y) parts.push('’' + h.y + ' version');
    return parts.join(' · ');
  }
  // v0.9.1897 ([stated] Brad: "pages 1-4 should be together as one link with
  // the parts so a user can scroll up and down. also include the older
  // printings"): ONE button per manual section. It opens the viewer below —
  // every sheet of that section on one scrolling page: the newest printing
  // of each page in page order (parts lists last), a sheet's back right
  // after its front, then the older printings under their own label.
  // Sections keep the manual's order (the tab's row order).
  function _smSections(hits) {
    var by = {}, order = [];
    hits.forEach(function (h) {
      if (!by[h.r.sec]) { by[h.r.sec] = []; order.push(h.r.sec); }
      by[h.r.sec].push(h);
    });
    order.sort(function (a, b) {
      return Math.min.apply(null, by[a].map(function (h) { return h.r.o; }))
           - Math.min.apply(null, by[b].map(function (h) { return h.r.o; }));
    });
    return order.map(function (s) { return { sec: s, hits: by[s] }; });
  }
  // our scan's Drive file → the picture Drive serves of it (works signed-out)
  function _smThumb(u) {
    var m = String(u || '').match(/\/file\/d\/([A-Za-z0-9_-]+)/) || String(u || '').match(/[?&]id=([A-Za-z0-9_-]+)/);
    return m ? 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w2000' : '';
  }
  function _smSheetCount(hits) { return hits.length + ' sheet' + (hits.length === 1 ? '' : 's'); }
  function _smSectionBtn(num, sec, kind, attr, where) {
    return '<button onclick="_smOpenViewer(\'' + rrJsArg(num) + '\',\'' + rrJsArg(sec.sec) + '\',\'' + rrJsArg(kind) + '\',\'' + rrJsArg(where || '') + '\')" ' + attr + '>'
      + _esc(sec.sec) + ' — ' + _smSheetCount(sec.hits) + ' →</button>';
  }
  function _smSectionNote(sec) {
    var o = _smOrder(sec.hits), types = [];
    o.newest.forEach(function (h) { var t = String(h.r.ty || 'Sheet').toLowerCase(); if (types.indexOf(t) < 0) types.push(t); });
    var s = types.join(', ');
    if (o.older.length) s += ' · ' + o.older.length + ' older printing' + (o.older.length === 1 ? '' : 's');
    return '<div style="font-size:0.72rem;color:var(--text-dim);margin:0.2rem 0 0 0.2rem">' + _esc(s.charAt(0).toUpperCase() + s.slice(1)) + '</div>';
  }
  // the block that sits above the LCCA button — '' when we have no scan
  function _smBlockHtml(match, num, where) {
    if (!match || (!match.direct.length && !match.similar.length)) return '';
    num = String(num == null ? '' : num);
    // v0.9.1898 ([stated] Brad: "get rid of the '-our scans' and Lionel's own
    // service-manual sheets for this item…"): the heading is the manual's
    // name only, and the explaining line under the buttons is gone.
    var h = '<div style="font-size:0.78rem;font-weight:700;color:var(--text);margin-bottom:0.4rem">Lionel Service Manual</div>'
      + '<div style="display:flex;flex-direction:column;gap:0.55rem">';
    _smSections(match.direct).forEach(function (sec) { h += '<div>' + _smSectionBtn(num, sec, 'd', _btn('blue'), where) + _smSectionNote(sec) + '</div>'; });
    h += '</div>';
    if (match.similar.length) {
      h += '<div style="font-size:0.72rem;color:var(--text-dim);margin:0.6rem 0 0.3rem">Lionel\'s closest similar item</div>'
        + '<div style="display:flex;flex-direction:column;gap:0.45rem">';
      _smSections(match.similar).forEach(function (sec) { h += '<div>' + _smSectionBtn(num, sec, 's', _btnQuiet('sm'), where) + _smSectionNote(sec) + '</div>'; });
      h += '</div>';
    }
    return h + '<div style="height:0.8rem"></div>';
  }
  // one sheet in the viewer: its caption, the picture, a tap opens the full
  // scan in Google Drive (zoom there). A picture that will not load says so
  // and keeps the Drive link — never a blank gap.
  // v0.9.2042 ([stated] Brad, the LOC 2328 viewer: "can we keep the top header
  // … from scrolling so you always see the top?" → "yes"): in the full-screen
  // viewer (pinned = true) a sheet's own line — its name and "Open full scan"
  // — stays under the header while that sheet is on screen, and the next
  // sheet's line takes its place. The Parts diagrams pop-up is unchanged.
  var _SM_PIN_CAP = 'position:sticky;top:0;z-index:1;background:var(--bg);padding:0.3rem 0;';
  function _smPageHtml(u, caption, pinned) {
    var t = _smThumb(u);
    var open = 'window.open(\'' + rrJsArg(u) + '\',\'_blank\')';
    return '<div style="margin:0 0 1.1rem">'
      + '<div class="sm-page-cap" style="' + (pinned ? _SM_PIN_CAP : '') + 'display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.35rem">'
      +   '<div style="font-size:0.85rem;font-weight:700;color:var(--text)">' + _esc(caption) + '</div>'
      +   '<button onclick="' + open + '" ' + _btnQuiet('sm') + '>Open full scan →</button>'
      + '</div>'
      + (t ? '<img src="' + _esc(t) + '" alt="' + _esc(caption) + '" loading="lazy" onclick="' + open + '" '
           + 'onerror="this.outerHTML=\'<div style=&quot;font-size:0.8rem;color:var(--text-dim);padding:1rem;border:1px dashed var(--border);border-radius:8px&quot;>This page did not load here — use Open full scan.</div>\'" '
           + 'style="display:block;width:100%;height:auto;border-radius:6px;background:#fff;cursor:zoom-in;border:1px solid var(--border)">'
         : '')
      + '</div>';
  }
  function _smViewerBody(sec, pinned) {
    var o = _smOrder(sec.hits), h = '';
    function one(x) {
      h += _smPageHtml(x.r.u, _smLabel(x).replace(sec.sec + ' · ', ''), pinned);
      if (x.r.b) h += _smPageHtml(x.r.b, _smLabel(x).replace(sec.sec + ' · ', '') + ' · back of sheet', pinned);
    }
    o.newest.forEach(one);
    if (o.older.length) {
      h += '<div style="' + SECT + ';margin-top:0.6rem;padding-top:0.8rem;border-top:1px solid var(--border)">Older printings</div>';
      o.older.forEach(one);
    }
    return h;
  }
  // num + section + kind ('d' direct / 's' closest similar) → the viewer.
  // Worked out again from the loaded list, not from anything remembered
  // about the button, so it can never show another item's sheets.
  window._smOpenViewer = function (num, secName, kind, where) {
    if (!_smRows) return;
    var m = _smMatch(_smRows, num);
    var hits = (kind === 's' ? m.similar : m.direct).filter(function (h) { return h.r.sec === secName; });
    if (!hits.length) return;
    // v0.9.1898: asked from the Parts diagrams pop-up → the sheets scroll
    // INSIDE it, so the Find your part screen beside it stays in view
    if (where === 'pop' && _dgShowSection(num, secName, kind, hits)) return;
    var old = document.getElementById('maint-sm-viewer'); if (old) old.remove();
    var close = "document.getElementById('maint-sm-viewer').remove()";
    // v0.9.2042 ([stated] Brad: "keep the top header … from scrolling so you
    // always see the top" → "yes"): the card no longer scrolls as one piece.
    // The header (number, section, help line, ✕) is pinned at the top and only
    // #maint-sm-body scrolls under it — the Parts diagrams pop-up's layout.
    // On a phone the card's height leaves room for the backdrop's 2rem above
    // and below and its own padding (a plain .rr-card's 92dvh ran 17px past
    // an 800-tall phone); a computer's size comes from app.css's one table.
    var html = '<div id="maint-sm-viewer" style="position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:100040;display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:2rem 1rem">'
      + _cardOpen(900).replace('class="rr-card maint-card"', 'class="rr-card rr-card-flex maint-card" id="maint-sm-card"').replace('margin-bottom:2rem', 'margin-bottom:0;max-height:calc(100dvh - 7.5rem)')
      + '<div id="maint-sm-head" style="flex:none">'
      +   _cardHead('No. ' + _esc(num) + ' · Lionel Service Manual' + (kind === 's' ? ' · closest similar item' : ''), _esc(secName) + ' — ' + _smSheetCount(hits), close)
      +   '<div style="font-size:0.75rem;color:var(--text-dim);margin:-0.4rem 0 0.9rem">Scroll for every sheet. Tap a page to open the full scan in Google Drive and zoom in.</div>'
      + '</div>'
      + '<div id="maint-sm-body" style="flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-right:0.25rem">'
      +   _smViewerBody({ sec: secName, hits: hits }, true)
      +   _cardFoot('<button onclick="' + close + '" ' + _btnSecondary() + '>Close</button>')
      + '</div>'
      + '</div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
    try { if (window.rrDismissGuard) window.rrDismissGuard(document.getElementById('maint-sm-viewer')); } catch (eG) {}
    _smOutsideCloses(document.getElementById('maint-sm-viewer'));
  };
  // v0.9.2042 — THE ONE EXCEPTION to "never close if you pick outside"
  // (v0.9.1790). [stated] Brad, on this viewer: "be able to click outside of
  // the box to close. sometimes its long and you have to go all the way down
  // to close it" → "yes", agreed for read-only viewers only. This one has
  // nothing to type and nothing to lose. The click must START on the dark
  // backdrop as well as end there: a press inside the sheets that is dragged
  // out (selecting, scrolling with a mouse) leaves it open. The Parts diagrams
  // pop-up beside Need-a-part does NOT get this. dismiss_guard_tests.js pins
  // this as the only caller.
  function _smOutsideCloses(ov) {
    if (!ov || ov._rrOutsideCloses) return;
    ov._rrOutsideCloses = true;
    var downOnBackdrop = false;
    ov.addEventListener('pointerdown', function (e) { downOnBackdrop = (e.target === ov); });
    ov.addEventListener('click', function (e) {
      var both = downOnBackdrop && e.target === ov;
      downOnBackdrop = false;
      if (both) ov.remove();
    });
  }
  // the scanned sheets: memory → this device's copy → the master tab
  function _smCacheGet() {
    try {
      var c = JSON.parse(localStorage.getItem(_SM_CACHE_KEY) || 'null');
      if (!c || !Array.isArray(c.rows)) return null;
      var mv = (typeof state !== 'undefined' && state.masterVersion && state.masterVersion.v) || '';
      if (mv && c.mv !== mv) return null;
      var days = (typeof CATALOG_REFRESH_MAX_AGE_DAYS === 'number') ? CATALOG_REFRESH_MAX_AGE_DAYS : 7;
      if (!(Date.now() - (c.at || 0) < days * 86400000)) return null;
      return c.rows;
    } catch (e) { return null; }
  }
  function _smLoad() {
    if (_smRows) return Promise.resolve(_smRows);
    var cached = _smCacheGet();
    if (cached) { _smRows = cached; return Promise.resolve(_smRows); }
    if (_smLoading) return _smLoading;
    var sid = (typeof state !== 'undefined' && state.masterSheetId) || (typeof MASTER_SHEET_ID !== 'undefined' ? MASTER_SHEET_ID : '');
    if (!sid || typeof sheetsGet !== 'function' || typeof SERVICE_MANUAL_TAB === 'undefined') return Promise.resolve([]);
    _smLoading = sheetsGet(sid, "'" + SERVICE_MANUAL_TAB + "'!A1:Z").then(function (resp) {
      _smRows = _smParse(resp && resp.values);
      if (_smRows.length) try {
        var mv = (typeof state !== 'undefined' && state.masterVersion && state.masterVersion.v) || '';
        localStorage.setItem(_SM_CACHE_KEY, JSON.stringify({ mv: mv, at: Date.now(), rows: _smRows }));
      } catch (e) {}
      return _smRows;
    }).catch(function (e) {
      console.warn('[service-manual] could not read the tab:', e && e.message);
      return [];   // not remembered — the next open tries again
    }).then(function (rows) { _smLoading = null; return rows; });
    return _smLoading;
  }
  // called by _maintDiagramLinksHtml for Lionel POSTWAR items only. Loaded
  // already → the buttons now; not yet → an empty slot filled when the list
  // arrives (only if the slot still belongs to the same item — the user may
  // have moved on).
  function _smSlotHtml(item, where) {
    var num = String(item && item.itemNum || '').trim();
    if (!num) return '';
    if (_smRows) return _smBlockHtml(_smMatch(_smRows, num), num, where);
    var id = 'maint-sm' + (where ? '-' + where : '');
    setTimeout(function () {
      _smLoad().then(function (rows) {
        var el = document.getElementById(id);
        if (!el || el.getAttribute('data-sm-num') !== num) return;
        el.innerHTML = _smBlockHtml(_smMatch(rows, num), num, where);
      });
    }, 0);
    return '<div id="' + id + '" data-sm-num="' + _esc(num) + '"></div>';
  }

  // ── which maker's docs? (era key → docs route) ───────────────
  // Era stamps are facts (see _itemEraKey); numbers are not identities.
  function _docsRoute(eraKey) {
    var e = String(eraKey || '').toLowerCase();
    // v0.9.1636 (Brad): postwar/prewar docs are NOT on lionelsupport (it
    // skews modern) — they live in the LCCA members' digital archive
    // (Postwar Service Manual 1945-69). LCCA handles its own login; the
    // browser's cookie keeps members signed in. We never store credentials.
    if (e === 'pw' || e === 'prewar') return 'lcca';
    if (e === 'mpc' || e === 'mod' || e === 'mod_ho' || e === 'mod_s' || e === 'kline') return 'lionel';   // modern AF + HO are Lionel-made, serviced on lionelsupport
    if (e.indexOf('mth') === 0) return 'mth';
    if (e.indexOf('atlas') === 0) return 'atlas';
    // v0.9.1652 — the parts-suppliers scan (PARTS_SUPPLIERS_SCAN_2026-09-03.md)
    if (e === 'lgb') return 'lgb';
    if (e === 'usatrains') return 'usatrains';
    if (e.indexOf('bachmann') === 0 || e === 'williams') return 'bachmann';
    if (e === 'thirdrail') return 'thirdrail';
    if (e === 'weaver') return 'weaver';
    if (e === 'aristocraft') return 'aristocraft';
    return 'generic';
  }
  function _makerName(item, eraKey) {
    // v0.9.1838 (N5): the shared brand rule first — rrSearchBrand (app.js)
    // follows the GAUGE, so an American Flyer engine's how-to videos, parts
    // searches and diagram searches say American Flyer, not the Lionel its
    // tab is named for. Everything below is the pre-1838 fallback.
    try {
      if (item && typeof rrSearchBrand === 'function') {
        var b = rrSearchBrand(item);
        if (b) return String(b);
      }
    } catch (e0) { /* fall through */ }
    try {
      if (typeof _manufacturerOfItem === 'function') {
        var m = _manufacturerOfItem(item);
        if (m) return String(m);
      }
    } catch (e) { /* fall through */ }
    var r = _docsRoute(eraKey);
    if (r === 'lionel') return 'Lionel';
    if (r === 'mth') return 'MTH';
    if (r === 'atlas') return 'Atlas';
    return '';
  }

  // ── the item's search-friendly name ──────────────────────────
  // Video titles say "lionel 665 steam engine", never "6-XXXXX" —
  // so use baseItemNum + the first clause of the description.
  function _shortName(item) {
    var d = String(item && (item.description || item.itemName || item.name) || '')
      .replace(/\([^)]*\)/g, '').split(/[—|,.;]/)[0].trim()
      .split(/\s+/).slice(0, 5).join(' ');
    return d;
  }
  // v0.9.1645 (Brad's ET44): the item number alone finds nothing — the
  // query needs the MODEL words. Description first (may carry "GP15T"),
  // then the item type ("Diesel Locomotive"); road name skipped when the
  // description already is the road name (the ET44's was).
  function _modelWords(item) {
    var d = _shortName(item);
    var t = String(item && (item.itemType || item.type) || '').trim();
    var road = String(item && item.roadName || '').trim().toLowerCase();
    if (d && road && d.toLowerCase() === road) d = '';
    return [d, t].filter(Boolean).join(' ').trim();
  }
  function _baseNum(item) {
    var n = String(item && item.itemNum || '').trim();
    try { if (typeof baseItemNum === 'function') return baseItemNum(n) || n; } catch (e) {}
    return n;
  }

  // v0.9.1760: the number as Lionel's box prints it — 8359 → 6-8359, 17294 →
  // 6-17294, 2032010 → 2032010 (already long), 6-8359 → unchanged.
  function _lionelBoxNum(num) {
    var n = String(num == null ? '' : num).trim();
    return /^\d{3,5}$/.test(rrNumBare(n)) ? rrNumFull(n) : n;   // numspell: the ONE prefix rule
  }

  // ── URL builders (all open in a new tab; no API keys anywhere) ─
  function _docsUrl(route, item) {
    var num = String(item && item.itemNum || '').trim();
    if (route === 'lionel')
      // v0.9.1649 (Brad supplied the working URL): lionelsupport's real
      // search param is ?keywords= (the ?q= guess rendered empty).
      // v0.9.1760 (Brad, on 8359: "the model number is Model Number: 6-8359,
      // so the 8359 item number should not be used, but use the 6- in front"):
      // search the number the way the BOX prints it. Lionel's short catalog
      // numbers (three to five digits — 8359, 17294, 83503) are printed and
      // catalogued as 6-xxxxx, so the 6- goes back on; the long modern numbers
      // (2032010) are printed bare and are left alone. A number that already
      // carries the prefix keeps it — it is no longer stripped.
      return 'https://www.lionelsupport.com/search?keywords=' + encodeURIComponent(_lionelBoxNum(num));
    if (route === 'mth')
      return 'https://mthpartsandsales.com/shop/search/results?type=lists&searchContext=' + encodeURIComponent(num);   // v0.9.1651 (Brad): type=lists lands on the PART LISTS view — Mechanical / Electronics side by side, user picks
    if (route === 'atlas')
      return ATLAS_PAGE;   // family match handled in the panel (needs the era)
    if (route === 'lgb')
      return 'https://www.lgb.com/service/manuals-spare-parts/spare-parts-search';   // official; accepts OLD LGB numbers
    if (route === 'usatrains')
      return 'http://usatdb.largescaletrains.com';   // community diagram archive (USA Trains publishes none)
    if (route === 'bachmann')
      return 'https://estore.bachmanntrains.com/index.php?main_page=advanced_search_result&keyword=' + encodeURIComponent(num);
    if (route === 'thirdrail')
      return 'https://www.get3rparts.com';   // official OEM parts home for 3rd Rail/Sunset/GGD
    // generic: a plain web search for this maker's docs
    var maker = _makerName(item, null);
    return 'https://www.google.com/search?q=' + encodeURIComponent(
      [maker, num, 'parts diagram OR service manual'].filter(Boolean).join(' '));
  }
  function _ytUrl(channel, item, part, action) {
    var q = ['"' + (_makerName(item, item && item._era) + ' ' + _baseNum(item)).trim() + '"',
             _shortName(item), part, action].filter(Boolean).join(' ').trim();
    if (channel) {
      // channel-scoped search: youtube.com/@Channel/search — real filtering,
      // no API. Channel handles have no spaces; strip them.
      var h = String(channel).replace(/^@/, '').replace(/\s+/g, '');
      return 'https://www.youtube.com/@' + encodeURIComponent(h) + '/search?query=' + encodeURIComponent(q);
    }
    return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
  }
  // ── v0.9.1759: ONE web-search builder for the typed box (Search →) AND every
  //    catalog part line (the popup's lane, the Workbench drawer). Brad, Sept 16:
  //    no direct dealer links, no price, no stock — "the store link should google
  //    the part number", with his own favorite store added to the search.
  //    dealer   '' = Any dealer; a favorite as the user typed it. A plain name
  //             ("trainz") is one more word; a site ("trainz.com", "www.trainz.com",
  //             a pasted address) becomes site:trainz.com so the search stays on
  //             that store. MAKER_STORE with nothing to open → the plain search.
  //    item     the item on the card — its maker and item number ride along as
  //             plain words; null for a loose part (the drawer), when makerWord
  //             (the catalog's own maker) stands in.
  //    quoted   the ONE specific thing, in quotes: the typed text or a part number.
  //    plain    extra plain words — a catalog part's description.
  //    Only the specific thing is quoted: Google's quotes demand the exact phrase
  //    on the page, and four quoted phrases usually finds nothing at all.
  //    Brad 2026-09-01 still holds: NO dealer hardcoded — the user names them.
  function _partsUrl(dealer, item, quoted, plain, makerWord) {
    var d = String(dealer || '').trim();
    if (d === MAINT.MAKER_STORE) d = '';
    var bits = [];
    // v0.9.1770 (Brad's own wording for the search: `trainz.com lionel
    // "6101155203" eye dropper / smoke fill`). The store is a WORD now, not
    // site:. site: is a hard filter — it returns a blank page whenever that
    // store does not carry the part, which is the usual case: of 55,955 Lionel
    // store parts only 896 exist at Trainz. As a word the store still steers the
    // results and a near miss still comes back with something to click.
    if (d) bits.push(_dealerSite(d) || _plainWords(d));
    var maker = item ? _makerName(item, item && item._era) : String(makerWord || '');
    if (maker) bits.push(_plainWords(maker));
    // v0.9.1770 (Brad: "also add the item number too so this should be
    // trainz.com lionel 6-84631 "6101155203" eye dropper / smoke fill"). The
    // item number is spelled the way the catalogs spell it — rrSearchNumber is
    // the one place that knows a modern Lionel 84631 is sold as 6-84631, and it
    // is already what every other link in the app searches with (v0.9.1768).
    var num = '';
    if (item) {
      num = (typeof rrSearchNumber === 'function') ? String(rrSearchNumber(item) || '') : '';
      if (!num) num = String(item.itemNum || '');
    }
    num = num.trim();
    if (num) bits.push(num);
    // quoted before plain, so anything quoted leads. The catalog part line quotes
    // nothing at all (Brad, 2026-09-19); the typed Search box still does, because
    // there the user typed one exact thing and meant it.
    [].concat(quoted || []).forEach(function (q) { q = String(q || '').replace(/"/g, '').trim(); if (q) bits.push('"' + q + '"'); });
    [].concat(plain || []).forEach(function (p) { p = _plainWords(p); if (p) bits.push(p); });
    return 'https://www.google.com/search?q=' + encodeURIComponent(bits.join(' ').replace(/\s+/g, ' ').trim());
  }
  // v0.9.1770: what the part is CALLED, out of a catalog description that is
  // mostly measurements. "TRACTION TIRE .625 ID x .058 TH x .148 WD" → "TRACTION
  // TIRE"; "GEAR / WORM SHAFT W/ BEARINGS W/ COUPLING" → "GEAR WORM SHAFT".
  // Everything from the first measurement on is dropped, then the first four
  // words are kept: a quoted phrase must appear on the page word for word, and
  // the longer it runs the more certainly it appears nowhere.
  function _partPhrase(desc) {
    var w = _plainWords(desc).replace(/[,;()]+/g, ' ').split(/\s+/);
    var out = [];
    for (var i = 0; i < w.length && out.length < 4; i++) {
      var t = w[i];
      if (!t) continue;
      if (/[\d.]/.test(t.charAt(0))) break;            // a measurement — and everything after it
      // "W/ BEARINGS" arrives as "W BEARINGS" (_plainWords turns / into a space),
      // so a lone W ends the name just as "w/" would.
      if (/^(w|w\/|with|and|&|for|the|no|x)$/i.test(t)) { if (!out.length) continue; else break; }
      out.push(t);
    }
    return out.join(' ').trim();
  }
  // "trainz.com" / "www.trainz.com" / "https://www.trainz.com/parts" → trainz.com; "Joe's Train Shop" → ''
  // v0.9.1770: ONE place decides what counts as a web address — _linkHost in
  // app-data.js, which the part-link lookups use on the catalog's own addresses.
  // Two spellings of that rule would drift and a store would quietly stop matching.
  function _dealerSite(d) {
    if (typeof _linkHost === 'function') return _linkHost(d);
    var s = String(d || '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '').replace(/^www\./i, '');
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(s) ? s.toLowerCase() : '';
  }
  // plain search words: no quote marks (a store name says .625" — Google would read
  // that as a quote), slashes and pipes become spaces
  function _plainWords(s) {
    return String(s == null ? '' : s).replace(/"/g, '').replace(/[\/|]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  // the store the user picked: the popup's dropdown when it is on screen, else
  // what it last remembered — so the drawer's lines search the same place. A
  // favorite that has since been removed counts as Any dealer.
  // 2026-11-24 (trainzfirst): the built-in store's web address (RR_BUILTIN_STORE,
  // config.js — the ONE place it is named), '' when there is none. Its value in
  // the list is the address, so _partsUrl and _partLinkOn treat it exactly as a
  // member's own "trainz.com" favourite: a direct page when we hold one, else a
  // search naming the store.
  function _builtInDealer() {
    var b = null;
    try { b = (typeof RR_BUILTIN_STORE !== 'undefined' && RR_BUILTIN_STORE) || window.RR_BUILTIN_STORE || null; } catch (e) { b = (typeof window !== 'undefined' && window.RR_BUILTIN_STORE) || null; }
    return b ? String(b.site || '').trim().toLowerCase().replace(/^www\./, '') : '';
  }
  // 2026-11-28 (suggestchan, [stated] Brad 2026-11-27 23:52 CT + 2026-11-28 07:29
  // CT "just leave it as a drop down selection"): the suggested video channels
  // (RR_SUGGESTED_CHANNELS, the config file) are LISTED in the Repair Videos channel
  // list beside the member's own — never written into his list, never the
  // starting pick. One a member took off (✕) stays off; one he typed in himself
  // is shown once, as his own. A channel is matched by its handle without the
  // @, spaces or capitals — the same way _ytUrl builds the channel's address.
  function _chanKey(v) { return String(v == null ? '' : v).trim().replace(/^@/, '').replace(/\s+/g, '').toLowerCase(); }
  function _suggestedChannelList() {
    var list = null;
    try { list = (typeof RR_SUGGESTED_CHANNELS !== 'undefined' && RR_SUGGESTED_CHANNELS) || window.RR_SUGGESTED_CHANNELS || null; } catch (e) { list = (typeof window !== 'undefined' && window.RR_SUGGESTED_CHANNELS) || null; }
    return Array.isArray(list) ? list.filter(function (c) { return c && _chanKey(c.handle); }) : [];
  }
  function _suggestedChannels() {
    var hidden = _favs(MAINT.PREF_CHANNELS_HIDDEN).map(_chanKey);
    var mine = _favs(MAINT.PREF_CHANNELS).map(_chanKey);
    return _suggestedChannelList().filter(function (c) { var k = _chanKey(c.handle); return hidden.indexOf(k) < 0 && mine.indexOf(k) < 0; });
  }
  function _suggestedChannelName(v) {
    var k = _chanKey(v), hit = k ? _suggestedChannelList().filter(function (c) { return _chanKey(c.handle) === k; })[0] : null;
    return hit ? String(hit.name || hit.handle) : '';
  }
  function _dealerPick() {
    var sel = (typeof document !== 'undefined') ? document.getElementById('maint-pop-dealer') : null;
    var v;
    if (sel) v = String(sel.value || '');
    else {
      // never picked on this account → the built-in store; a saved '' is his
      // own "Any dealer" and is kept (_prefGet answers the default only when unset)
      var saved = (typeof _prefGet === 'function') ? _prefGet(MAINT.PREF_DEALER_PICK, null) : null;
      v = (saved === null || saved === undefined) ? _builtInDealer() : String(saved);
    }
    if (!v || v === MAINT.MAKER_STORE || v === _builtInDealer() || _favs(MAINT.PREF_DEALERS).indexOf(v) >= 0) return v;
    return '';
  }
  window._maintDealerPicked = function (sel) {
    try { if (typeof _prefSet === 'function') _prefSet(MAINT.PREF_DEALER_PICK, String(sel && sel.value || '')); } catch (e) {}
    var el = document.getElementById('maint-pop-catalog');
    if (el) _maintCatalogLaneRender(el.getAttribute('data-task') || '');   // the lane's links follow the pick
  };
  // ── v0.9.1770: TWO links on a catalog part line, wherever it is drawn (the
  //    popup's lane, the drawer's "Catalog (…)" line). Brad, 2026-09-19:
  //    "we should always show the link for the mfr part link. if they select
  //    trainz, then we should show the trainz parts lists, if another, the
  //    search that with google", then "a part should have 2 links always, in
  //    this case, lionel link, no trainz direct link, but a google search to
  //    search trainz for the part".
  //
  //      1 · THE MAKER'S OWN PAGE — always, whatever store is picked. This is
  //          the deliberate reversal of the v0.9.1759 rule ("we dont need to
  //          automatically show lionel, atlas, or whoevers parts directly unless
  //          the user select them"). Do not put that gate back; Brad replaced it.
  //      2 · THE PICKED STORE'S — its own page when we already hold this exact
  //          part number on that store's site, a site:-scoped search of that
  //          store when we do not. Nothing else is auto-linked, which keeps the
  //          Sept 16 rule intact: a dealer's own page opens only for a dealer
  //          the user picked for themselves.
  //
  //    No store is named here. See _partLinkOn / _partOfficialLink in app-data.js
  //    for how a store is matched, and for the measured 1.6% overlap that makes
  //    the search the normal outcome and the direct link the rare one.
  function _catalogPartLinkHtml(r, item) {
    var era = (typeof ERAS !== 'undefined' && ERAS[r._era]) || {};
    var maker = era.manufacturer || '';
    var out = [];
    // 1 · the maker's own page for this part.
    var off = (typeof _partOfficialLink === 'function') ? _partOfficialLink(r, maker) : null;
    if (off && off.href) {
      var oe = (typeof ERAS !== 'undefined' && ERAS[off.era]) || era;
      out.push(_partLinkA(off.href, oe.partsLink || 'store'));
    }
    // 2 · the store the user picked.
    var pick = _dealerPick(), d = (pick === MAINT.MAKER_STORE) ? '' : pick;
    var site = d ? _dealerSite(d) : '';
    var direct = (site && typeof _partLinkOn === 'function') ? _partLinkOn(r, site, maker) : '';
    // …unless that IS the page link 1 already opened (the user's favorite store
    // is the maker's own store). One link twice is not two links; search instead.
    if (direct && off && direct === off.href) direct = '';
    if (direct) {
      out.push(_partLinkA(direct, site));
    } else {
      // ── v0.9.1760 (Brad, with the screenshot: "did not match any documents") ──
      // v1759 sent the ENGINE's number and the part's whole description:
      //   lionel 84631 TRACTION TIRE .625 ID x .058 TH x .148 WD "6304678206"
      // Google requires every word. 84631 is the engine — it appears NOWHERE on a
      // page selling part 6304678206 — so that search could never match anything,
      // and the dimensions piled on eight more required words. A part is found by
      // its OWN number: maker + the part number, nothing else. (A catalog row with
      // no number at all falls back to the item + what the part is called.)
      // Brad, 2026-09-19, spelling the search out himself over three messages:
      //   "we have to search the part number and the description"
      //   "also add the item number too"
      //   "forgot, we have to get rid of teh " ". so trainz.com lionel 6-84631
      //    6101155203 eye dropper / smoke fill"
      // So: NOTHING is quoted. A quoted term is a term Google must find word for
      // word, and the store that files this part as 001E-144 has no page saying
      // 6101155203 — the quotes were guaranteeing the empty result. As plain
      // words Google can weigh them and still come back with the right part.
      // v1760's lesson survives inside _partPhrase: the measurements stay out.
      var pn = String(r.itemNum || '').trim(), ph = _partPhrase(r.description);
      out.push(_partLinkA(_partsUrl(d, item, '', pn ? [pn, ph] : [ph || r.description], maker),
                          d ? 'search ' + (site || d) : 'search'));
    }
    return out.join(' <span style="color:var(--text-dim)">·</span> ');
  }
  // v0.9.1802: a catalog part row may carry a "Check Note" — the catalog's own
  // warning that the source is in doubt (Atlas printed one number for two
  // different parts, a digit was hand-corrected…). Shown as written, small,
  // under the part; nothing is hidden or guessed.
  function _checkNoteHtml(note) {
    note = String(note == null ? '' : note).trim();
    return note ? '<div class="rr-check-note" style="font-size:0.72rem;color:var(--text-dim);font-style:italic;margin-top:0.1rem">' + _esc(note) + '</div>' : '';
  }
  window._checkNoteHtml = _checkNoteHtml;
  function _partLinkA(href, word) {
    return '<a href="' + _esc(href) + '" target="_blank" rel="noopener" style="color:var(--accent2)">' + _esc(word) + '</a>';
  }
  window._catalogPartLinkHtml = _catalogPartLinkHtml;

  // ── favorites row (shared by Videos + Parts sections) ────────
  // v0.9.1860 ([stated] Brad, 2026-10-02, brainstorm → "lets do that. go"):
  // "brainstorm how to add the add and subtract buttons to the dropdown menu
  // so that you get a list of youtubers and can add and subtract there. they
  // don't need to be on this page at all." A plain <select> can hold words
  // only, so the box is a BUTTON that opens a list panel in the flow beneath
  // it: the built-in choice(s) first, then each favourite with a × to take
  // it off, then "+ Add a channel… / + Add a store…" which reveals a name box
  // right there. The pick rides in a hidden input with the row's ORIGINAL id
  // and value, so every reader (_maintSearchYt, _maintPopSearch, _dealerPick)
  // is unchanged. ONE builder for the YouTube channels and the parts dealers.
  function _favKind(prefKey) {
    var isDealer = prefKey === MAINT.PREF_DEALERS, isChannel = prefKey === MAINT.PREF_CHANNELS;
    return { isDealer: isDealer,
             addLine: isChannel ? '+ Add a channel…' : isDealer ? '+ Add a store…' : '+ Add a favorite…',
             ph: isChannel ? '@handle or channel name (e.g. @TrainRepairGuy)' : isDealer ? "Store name (e.g. Joe's Train Shop)" : 'Name' };
  }
  function _favPanelHtml(prefKey, selectId, label, pick) {
    var k = _favKind(prefKey), favs = _favs(prefKey);
    // 2026-11-24 (trainzfirst): the built-in store FIRST in the dealer list, no ✕;
    // a favourite typed as the same address is not listed twice
    var bi = k.isDealer ? _builtInDealer() : '';
    if (bi) favs = favs.filter(function (f) { return String(f).trim().toLowerCase() !== bi; });
    var LINE = 'display:flex;align-items:center;justify-content:space-between;gap:0.5rem;width:100%;box-sizing:border-box;text-align:left;padding:0.45rem 0.7rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.82rem;font-weight:500;cursor:pointer';
    var line = function (v, t, removable, tag) {
      var on = String(v) === String(pick || '');
      return '<button type="button" data-fav="' + _esc(v) + '" onclick="_favPick(\'' + rrJsArg(prefKey) + '\',\'' + rrJsArg(selectId) + '\',\'' + rrJsArg(v) + '\')" style="' + LINE + (on ? ';border-color:var(--accent);font-weight:700' : '') + '">'
        + '<span>' + (on ? '✓ ' : '') + _esc(t) + (tag ? ' <span style="font-size:0.7rem;font-weight:500;color:var(--text-dim)">' + _esc(tag) + '</span>' : '') + '</span>'
        + (removable ? '<span role="button" onclick="event.stopPropagation();_maintDelFav(\'' + rrJsArg(prefKey) + '\',\'' + rrJsArg(selectId) + '\',\'' + rrJsArg(v) + '\')" title="Take this one off the list" style="color:var(--text-dim);font-size:0.8rem;padding:0 0.2rem">&#x2715;</span>' : '')
        + '</button>';
    };
    return '<div style="display:flex;flex-direction:column;gap:0.35rem">'
      + (bi ? line(bi, bi, false) : '')
      + line('', label, false)
      + (k.isDealer ? line(MAINT.MAKER_STORE, "The maker's own store", false) : '')
      // 2026-11-28 (suggestchan): the suggested channels, under "All of YouTube", each with a ✕
      + (prefKey === MAINT.PREF_CHANNELS ? _suggestedChannels().map(function (c) { return line(c.handle, c.name || c.handle, true, 'Suggested'); }).join('') : '')
      + favs.map(function (f) { return line(f, f, true); }).join('')
      + '<button type="button" onclick="_favAddShow(\'' + rrJsArg(selectId) + '\')" style="' + LINE + ';color:var(--t-link)">' + _esc(k.addLine) + '</button>'
      + '<div id="' + selectId + '-addrow" style="display:none;gap:0.4rem;margin-top:0.2rem">'
      +   '<input id="' + selectId + '-new" placeholder="' + _esc(k.ph) + '" onkeydown="if(event.key===\'Enter\')_maintAddFav(\'' + rrJsArg(prefKey) + '\',\'' + rrJsArg(selectId) + '\')" style="flex:1;min-width:120px;padding:0.45rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.82rem">'
      +   '<button onclick="_maintAddFav(\'' + rrJsArg(prefKey) + '\',\'' + rrJsArg(selectId) + '\')" ' + _btnPrimary('padding:0.45rem 0.8rem;font-size:0.78rem') + '>Add</button>'
      + '</div>'
      + '</div>';
  }
  function _favRow(prefKey, selectId, label) {
    // v0.9.1759: the dealer row remembers its pick and carries ONE built-in
    // choice, "The maker's own store" (MAINT.MAKER_STORE); the other rows are as before
    var isDealer = prefKey === MAINT.PREF_DEALERS, pick = isDealer ? _dealerPick() : '';
    var shown = pick === MAINT.MAKER_STORE ? "The maker's own store" : (pick || label);
    return '<div id="' + selectId + '-wrap" data-pref="' + _esc(prefKey) + '" data-label="' + _esc(label) + '">'
      + '<input type="hidden" id="' + selectId + '" value="' + _esc(pick) + '">'
      + '<button type="button" id="' + selectId + '-btn" onclick="_favPanelToggle(\'' + rrJsArg(prefKey) + '\',\'' + rrJsArg(selectId) + '\')" aria-haspopup="listbox" style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;width:100%;box-sizing:border-box;text-align:left;padding:0.5rem 0.7rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.85rem;cursor:pointer">'
      +   '<span id="' + selectId + '-txt">' + _esc(shown) + '</span><span aria-hidden="true" style="color:var(--text-dim)">▾</span>'
      + '</button>'
      + '<div id="' + selectId + '-panel" style="display:none;margin-top:0.4rem;padding:0.5rem;border-radius:10px;border:1px solid var(--border);background:var(--surface)"></div>'
      + '</div>';
  }
  function _favPanelRedraw(prefKey, selectId) {
    var panel = document.getElementById(selectId + '-panel'), wrap = document.getElementById(selectId + '-wrap'), hid = document.getElementById(selectId);
    if (!panel || !hid) return;
    panel.innerHTML = _favPanelHtml(prefKey, selectId, wrap ? wrap.getAttribute('data-label') || '' : '', hid.value);
  }
  window._favPanelToggle = function (prefKey, selectId) {
    var panel = document.getElementById(selectId + '-panel');
    if (!panel) return;
    var open = panel.style.display !== 'none';
    if (open) { panel.style.display = 'none'; return; }
    _favPanelRedraw(prefKey, selectId);
    panel.style.display = '';
  };
  window._favPick = function (prefKey, selectId, value) {
    var hid = document.getElementById(selectId), txt = document.getElementById(selectId + '-txt'), wrap = document.getElementById(selectId + '-wrap'), panel = document.getElementById(selectId + '-panel');
    if (!hid) return;
    hid.value = String(value || '');
    if (txt) txt.textContent = hid.value === MAINT.MAKER_STORE ? "The maker's own store"
      : (prefKey === MAINT.PREF_CHANNELS && _suggestedChannelName(hid.value) && _favs(prefKey).indexOf(hid.value) < 0) ? _suggestedChannelName(hid.value)   // 2026-11-28: a suggested channel reads by its name
      : (hid.value || (wrap ? wrap.getAttribute('data-label') : '') || '');
    if (panel) panel.style.display = 'none';
    if (prefKey === MAINT.PREF_DEALERS) window._maintDealerPicked(hid);   // v0.9.1759: the pick is remembered, the lane follows it
  };
  window._favAddShow = function (selectId) {
    var row = document.getElementById(selectId + '-addrow');
    if (!row) return;
    row.style.display = 'flex';
    var inp = document.getElementById(selectId + '-new'); if (inp) inp.focus();
  };
  window._maintAddFav = async function (prefKey, selectId) {
    var inp = document.getElementById(selectId + '-new');
    var name = inp ? String(inp.value || '').trim() : '';
    if (!name) {
      // no name box on screen (an old caller) → ask in the app's own box
      if (inp) { window._favAddShow(selectId); return; }
      name = await appPrompt(prefKey === MAINT.PREF_CHANNELS
        ? 'YouTube channel name or @handle (e.g. @TrainRepairGuy).'
        : 'Parts dealer name (e.g. Joe\'s Train Shop).', '', { title: 'Add a favorite', ok: 'Add' });
      if (!name || !String(name).trim()) return;
      name = String(name).trim();
    }
    var favs = _favs(prefKey);
    if (favs.indexOf(name) < 0) { favs.push(name); _saveFavs(prefKey, favs); }
    try { if (typeof _prefSet === 'function') _prefSet(prefKey + '_touched', '1'); } catch (e2) {}
    window._favPick(prefKey, selectId, name);   // v0.9.1759: a new store is the pick (and the panel closes)
  };
  // v0.9.1647 (phase 2): create a Parts Needed entry pre-linked to THIS
  // owned copy (the _maintPanelInvId hook from v1637, cashed in).
  // window._maintAddPartWanted removed in v0.9.1670 (its section went away).
  // v0.9.1662: _maintSupplierGo removed with the docs suppliers dropdown (check 273 flagged it unreachable).

  // v0.9.1860: called with the NAME, from the × on a favourite's line
  window._maintDelFav = function (prefKey, selectId, name) {
    var gone = String(name || '').trim();
    if (!gone) return;
    if (gone === MAINT.MAKER_STORE) return;   // v0.9.1759: the built-in choice is not a favorite
    if (prefKey === MAINT.PREF_DEALERS && gone === _builtInDealer()) return;   // 2026-11-24: nor is the built-in store
    var had = _favs(prefKey), favs = had.filter(function (f) { return f !== gone; });
    // 2026-11-28 (suggestchan, the fresh review): the member's own list is saved
    // only when the ✕ took something out of it — a ✕ on a suggested channel must
    // not re-stamp this device's (maybe older) copy of his list as the newest
    if (favs.length !== had.length) _saveFavs(prefKey, favs);
    // 2026-11-28 (suggestchan): taking off a suggested channel (or his own copy of
    // one) keeps it off — remembered by its handle, so it does not come back
    if (prefKey === MAINT.PREF_CHANNELS && _suggestedChannelName(gone)) {
      var hidden = _favs(MAINT.PREF_CHANNELS_HIDDEN), gk = _chanKey(gone);
      if (hidden.map(_chanKey).indexOf(gk) < 0) { hidden.push(gone.charAt(0) === '@' ? gone : '@' + gone); _saveFavs(MAINT.PREF_CHANNELS_HIDDEN, hidden); }
    }
    try { if (typeof _prefSet === 'function') _prefSet(prefKey + '_touched', '1'); } catch (e2) {}
    var hid = document.getElementById(selectId);
    if (hid && hid.value === gone) {
      hid.value = '';
      var txt = document.getElementById(selectId + '-txt'), wrap = document.getElementById(selectId + '-wrap');
      if (txt) txt.textContent = (wrap ? wrap.getAttribute('data-label') : '') || '';
      if (prefKey === MAINT.PREF_DEALERS) window._maintDealerPicked(hid);   // v0.9.1759: back to Any dealer
    }
    _favPanelRedraw(prefKey, selectId);   // the list stays open, one line shorter
  };

  // (v0.9.1641's LCCA two-step, _maintLccaGo, removed 2026-11-07 with the LCCA button — [stated] Brad)

  // ── the panel ────────────────────────────────────────────────
  var _panelItem = null;

  // ── which CATALOG row a Maintenance card is about — v0.9.1849 ──────────
  // [stated] Brad, clicking the 2356 Southern on the Workbench: "Could not find
  // this item." → "so i am betting again we are not using inventory id again".
  // The Workbench row found his copy by its inventoryId (278) — and then this
  // card threw the copy away and matched the catalog by the NUMBER spelled
  // exactly as the copy stores it, "2356-P". The catalog spells it 2356, so
  // nothing matched; 25 of his items carry a -P / -D. Now the owned copy, found
  // by its inventoryId, leads: findMaster — the ONE catalog resolver, which
  // knows 2356-P is the 2356 — is asked with the copy itself as the hint.
  // The number-and-variation search below stays only for a card opened
  // without an owned copy (the catalog item page passes its own row).
  function _maintResolveItem(idx, itemNum, variation, invId) {
    var want = String(itemNum == null ? '' : itemNum).trim();
    var wantVar = String(variation == null ? '' : variation).trim();
    var owned = null;
    try {
      if (invId && window.state && state.personalData) {
        var ok = Object.keys(state.personalData).find(function (k) {
          var p = state.personalData[k];
          return p && String(p.inventoryId || '') === String(invId);
        });
        owned = ok ? state.personalData[ok] : null;
      }
    } catch (eO) {}
    if (owned && typeof findMaster === 'function') {
      try {
        var hit = findMaster(String(owned.itemNum || want), String(owned.variation || wantVar), owned);
        if (hit) return hit;
      } catch (eF) {}
    }
    // v0.9.1637 (Brad's No. 53 opening as an MTH 30-1469-1): the panel was
    // trusting the POSITIONAL idx — stability rule #4 says identity, never
    // position. The number+variation is the identity; idx is only a hint
    // that must AGREE with it, or it is ignored.
    // v0.9.1648 (Brad's Lionel 54 Ballast Tamper opening as the MARX 54
    // KCS): number+variation is STILL not an identity — catalog numbers
    // repeat ACROSS MAKERS (the v1157 lesson). The owned copy knows its
    // era, so the inventoryId anchors it.
    var wantEra = null;
    try {
      if (invId && window.state && state.personalData) {
        var pdk = Object.keys(state.personalData).find(function (k) {
          var p = state.personalData[k];
          return p && String(p.inventoryId || '') === String(invId) && String(p.itemNum || '').trim() === want;
        });
        if (pdk && typeof _itemEraKey === 'function') wantEra = _itemEraKey(state.personalData[pdk]);
      }
    } catch (e0) {}
    var eraOf = function (m) { try { return (typeof _itemEraKey === 'function') ? _itemEraKey(m) : (m._era || null); } catch (e1) { return null; } };
    var fits = function (m, needVar, needEra) {
      if (!m || String(m.itemNum || '').trim() !== want) return false;
      if (needVar && wantVar && String(m.variation || '').trim() !== wantVar) return false;
      if (needEra && wantEra && eraOf(m) !== wantEra) return false;
      return true;
    };
    var item = null;
    var cand = (window.state && state.masterData && idx >= 0) ? state.masterData[idx] : null;
    if (cand && (!want || fits(cand, false, true))) item = cand;
    if (!item && want && window.state && state.masterData) {
      var md = state.masterData;
      item = md.find(function (m) { return fits(m, true, true); })
          || md.find(function (m) { return fits(m, false, true); })
          || md.find(function (m) { return fits(m, true, false); })
          || md.find(function (m) { return fits(m, false, false); })
          || null;
    }
    // v0.9.2038 (B18): nothing in the catalog (still loading, or a number it
    // does not have) → the OWNED copy this card was opened for, found above by
    // its inventoryId. It used to fall back to whatever item was last opened on
    // the detail page — a different train's card, with this one's tasks saved
    // onto it. That last-opened copy is used only when it IS this item.
    if (!item && owned) item = owned;
    if (!item && window._lastDetailPdKey && window.state && state.personalData) {
      var _last = state.personalData[window._lastDetailPdKey];
      if (_last && String(_last.itemNum || '').trim() === want && (!invId || String(_last.inventoryId || '') === String(invId))) item = _last;
    }
    return item || null;
  }

  // ── v0.9.1857: THE ONE builder of the "Manuals & Parts Diagrams" links ──
  // [stated] Brad, 2026-10-01 (item 5): "when i have the need a part page up,
  // i should also be able to click on the parts diagram if i have it saved or
  // be able to click the google link or the trainz link." Until now this block
  // lived inside the Maintenance panel only. It is a function now, and the
  // panel's docs section AND the Need-a-part popup both call it — so the two
  // can never disagree (one more site would be a third copy; don't).
  // `where` suffixes the LCCA note's id so a popup over the panel keeps its
  // own note ('' = the panel, 'pop' = the Need-a-part popup).
  function _maintDiagramLinksHtml(item, where) {
    _tzLiveRefresh();   // 2026-11-03: the site's current Trainz list, once per open (see _TZ_LIVE)
    var eraKey = null;
    try { eraKey = (typeof _itemEraKey === 'function') ? _itemEraKey(item) : (item._era || item.era || null); } catch (e) {}
    var route = _docsRoute(eraKey);
    // v0.9.2038 (B16): the LCCA map is the POSTWAR Service Manual — a prewar
    // 211 / 617 / 45 / 68 / 60 is another train with the same number. Prewar
    // keeps the archive button, without a section that is not its own.
    var _atlasHit = (route === 'atlas') ? _atlasMatch(item, eraKey) : null;
    var linkBtn = _btn('blue');
    // v0.9.1644 (Brad's spec): MANUFACTURER source first — direct
    // PDF when we have it, honest "there isn't one" when we don't —
    // then always: Google the parts diagram + Trainz parts diagrams.
    // Postwar order once Brad's originals are uploaded: his Lionel
    // parts diagrams FIRST, then LCCA. (Slot reserved below.)
    var mk = _makerName(item, eraKey) || 'this maker';
    var num = String(item.itemNum || '').trim();
    var h = '';
    // ── Trainz exploded diagram, when their library has this item ──
    // v0.9.2042: every diagram of the right kind, one button each (221: 1946 + 1947)
    // 2026-11-01 ([stated] Brad: "add trainz parts diagrams above lionel parts
    // diagram if the item has a trainz parts diagram" → "yes"): Trainz comes
    // FIRST, above the maker's own row. 2026-11-24 (trainzfirst, [stated] Brad
    // 16:57 CT "part diagrams shows trainz first on the list then ours that are
    // the lionel postwar" → asked → "Yes, Trainz first"): on a Lionel POSTWAR
    // item too — Trainz first, then our service manual sheets. (Until then the
    // postwar sheets came first, Brad's 2026-10-08 standard.)
    var tzHtml = '';
    _tzDiagrams(item, eraKey).forEach(function (tzd) {
      tzHtml += '<div class="maint-tz-row" style="margin-bottom:0.5rem"><button title="' + _esc(tzd.t) + '" onclick="window.open(\'https://www.trainz.com/pages/parts-diagram/' + _esc(tzd.h) + '\',\'_blank\')" ' + linkBtn + '>Trainz diagram: ' + _esc(_tzLabel(tzd, item.itemNum)) + ' →</button></div>';
    });
    h += tzHtml;
    // ── the manufacturer row ──
    if (route === 'lcca') {
      // v0.9.1896: Brad's scans of Lionel's own service manual FIRST, above
      // LCCA, on every device (Drive opens anywhere) — Lionel POSTWAR only;
      // the sheets are postwar, a prewar item never borrows one. The LCCA
      // button below goes when the set is complete ([stated] Brad).
      if (String(eraKey || '').toLowerCase() === 'pw') h += _smSlotHtml(item, where);   // 2026-11-24: right after the Trainz buttons
      // 2026-11-07 ([stated] Brad: "Remove the LCCA 'Service Manual pages'
      // button completely (my decision 2026-11-07)"). It was a copy-the-link-
      // and-paste route into LCCA's members' archive (desktop only since
      // v0.9.1846). Measured before removing it (PLAN_2026-11-07_ONE_CATALOG_ROW):
      // of 1,396 real postwar item numbers 428 have a scanned sheet of ours and
      // 13 a closest-similar sheet; 461 more are on the Service Manual tab with
      // their scans still to upload. The Trainz and Google rows below stay.
    } else if (route === 'atlas' && _atlasHit) {
      // v0.9.1744: the whole family — body, chassis, trucks — not just the first sheet
      var _atlasAll = _atlasMatchAll(item, eraKey) || [_atlasHit];
      h += '<button onclick="window.open(\'' + rrJsArg(ATLAS_DL + _atlasHit.u) + '\',\'_blank\')" ' + linkBtn + '>Parts diagram: ' + _esc(_atlasHit.t) + ' →</button>';
      if (_atlasAll.length > 1) {
        h += '<div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-top:0.45rem">';
        _atlasAll.slice(1).forEach(function (e) {
          h += '<button onclick="window.open(\'' + rrJsArg(ATLAS_DL + e.u) + '\',\'_blank\')" ' + _btnQuiet() + '>' + _esc(e.t.replace(/^(HO|N|O|Z) /, '')) + ' →</button>';
        });
        h += '</div>';
      }
      h += '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.45rem">Atlas\'s own PDF for this family. <a href="' + ATLAS_PAGE + '" target="_blank" rel="noopener" style="color:var(--text-dim)">Their full list →</a></div>';
    } else if (route === 'atlas') {
      var _atlasFam = _atlasFamilies(_atlasScale(eraKey));
      h += '<button onclick="window.open(\'' + ATLAS_PAGE + '\',\'_blank\')" ' + linkBtn + '>Atlas parts diagrams (browse) →</button>'
        + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.45rem">Atlas hasn\'t published a parts diagram for this model'
        + (_atlasFam.length ? ' — their ' + _esc(_atlasScale(eraKey) || '') + ' list covers: ' + _esc(_atlasFam.join(', ')) + '.' : '.')
        + ' The Google search below is the next best bet.</div>';
    } else if (route === 'lionel') {
      h += '<button onclick="window.open(\'' + rrJsArg(_docsUrl(route, item)) + '\',\'_blank\')" ' + linkBtn + '>Lionel Support: search ' + _esc(_lionelBoxNum(num)) + ' →</button>'
        + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.45rem">Owner\'s manuals and parts on lionelsupport.com.</div>';
    } else if (route === 'mth') {
      h += '<button onclick="window.open(\'' + rrJsArg(_docsUrl(route, item)) + '\',\'_blank\')" ' + linkBtn + '>MTH Parts &amp; Sales: search ' + _esc(num) + ' →</button>'
        + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.45rem">Lands on MTH\'s part lists for this item — pick Mechanical or Electronics. They add new lists monthly.</div>';
    } else if (route === 'lgb') {
      h += '<button onclick="window.open(\'' + rrJsArg(_docsUrl(route, item)) + '\',\'_blank\')" ' + linkBtn + '>LGB spare-parts search (official) →</button>'
        + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.45rem">Marklin\'s official LGB spare-parts search — it accepts old LGB article numbers like ' + _esc(num) + '.</div>';
    } else if (route === 'usatrains') {
      h += '<button onclick="window.open(\'' + rrJsArg(_docsUrl(route, item)) + '\',\'_blank\')" ' + linkBtn + '>USA Trains diagram archive (community) →</button>'
        + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.45rem">USA Trains publishes no diagrams — this is the community-run archive. Their own site sells ~30 per-model service parts.</div>';
    } else if (route === 'bachmann') {
      h += '<button onclick="window.open(\'' + rrJsArg(_docsUrl(route, item)) + '\',\'_blank\')" ' + linkBtn + '>Bachmann parts eStore: search ' + _esc(num) + ' →</button>'
        + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.45rem">Official Bachmann/Williams parts. Unlisted parts: parts@bachmanntrains.com.</div>';
    } else if (route === 'thirdrail') {
      h += '<button onclick="window.open(\'' + rrJsArg(_docsUrl(route, item)) + '\',\'_blank\')" ' + linkBtn + '>Get 3R Parts (official 3rd Rail/Sunset) →</button>'
        + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.45rem">50 years of Sunset/3rd Rail OEM parts, browse by project number. No diagrams exist.</div>';
    } else if (route === 'weaver') {
      h += '<div style="font-size:0.8rem;color:var(--text-dim);padding:0.4rem 0;border-bottom:1px dashed var(--border);margin-bottom:0.5rem">Weaver closed in 2015 — no official parts source. Try P&amp;D Hobby, eBay, or the searches below; some tooling went to Atlas O and Lionel.</div>';
    } else if (route === 'aristocraft') {
      h += '<button onclick="window.open(\'https://reindeerpass.com\',\'_blank\')" ' + linkBtn + '>Reindeer Pass (compatible motor blocks) →</button>'
        + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.45rem">Aristo-Craft closed in 2013 — no OEM parts. Reindeer Pass sells compatible motor blocks and trucks.</div>';
    } else {
      h += '<div style="font-size:0.8rem;color:var(--text-dim);padding:0.4rem 0;border-bottom:1px dashed var(--border);margin-bottom:0.5rem">' + _esc(mk) + ' does not publish a parts list for this one — use the searches below.</div>';
    }
    // ── v0.9.1690: Maerklin publishes BOTH for about half its
    // catalogue — the exploded-diagram/manual sheet as a PDF on its
    // own server, and a live parts list in its shop, both keyed by
    // the same article number the catalog row already carries.
    // Links only; the sheet and the parts stay on Maerklin's side.
    var mkp = _marklinParts(item);
    if (mkp) {
      if (mkp.d) {
        h += '<div style="margin-top:0.5rem"><button onclick="window.open(\'' + rrJsArg((window.MARKLIN_PARTS_PDF_BASE || '') + mkp.d) + '\',\'_blank\')" ' + linkBtn + '>Marklin exploded diagram (PDF)' + (mkp.t ? ': ' + _esc(mkp.t) : '') + ' \u2192</button></div>';
      }
      if (mkp.s) {
        h += '<div style="margin-top:0.5rem"><button onclick="window.open(\'' + rrJsArg((window.MARKLIN_PARTS_SHOP || '') + encodeURIComponent(mkp.num)) + '\',\'_blank\')" ' + linkBtn + '>Marklin parts list for ' + _esc(mkp.num) + ' \u2192</button>'
          + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.45rem">Maerklin\'s own shop \u2014 every part they still stock for this model.</div></div>';
      }
    }
    // (the Trainz buttons moved to the top of this list — see tzHtml above)
    // ── always: Google (with MODEL words) + supplier dropdown ──
    var mw = _modelWords(item);
    // v0.9.1838 (N5): the number the way the catalogs spell it (rrSearchNumber:
    // 6-84631, not 84631) — the same word _partsUrl already searches with.
    var _gqNum = num;
    try { if (typeof rrSearchNumber === 'function') _gqNum = rrSearchNumber(item) || num; } catch (eGN) {}
    var gq = 'https://www.google.com/search?q=' + encodeURIComponent(('"' + mk + '" "' + _gqNum + '" ' + mw + ' parts diagram').replace(/\s+/g, ' '));
    // v0.9.1662 (Brad): Parts Suppliers dropdown CUT from the docs
    // section — the Google button covers it. (The dealer dropdown in
    // Find-a-Part stays; _maintSupplierGo survives unused-by-docs.)
    h += '<div style="display:flex;gap:0.4rem;margin-top:0.55rem;flex-wrap:wrap;align-items:center">'
      +   '<button onclick="window.open(\'' + rrJsArg(gq) + '\',\'_blank\')" ' + _btnQuiet() + '>Google the parts diagram →</button>'
      + '</div>';
    return h;
  }

  window._maintOpenPanel = function (idx, itemNum, variation, invId) {
    // invId = Brad's OWNED copy (inventoryId — the per-unit identity that
    // phase 2's parts/history will key on). itemNum+variation = the CATALOG
    // identity (catalog rows have no inventoryId; docs/videos live there).
    if (!_isOwner()) return;
    var item = _maintResolveItem(idx, itemNum, variation, invId);
    if (!item) { if (typeof showToast === 'function') showToast('Could not find this item.', 3000, true); return; }
    _panelItem = item;
    window._maintPanelInvId = String(invId == null ? '' : invId);   // phase 2 hook

    // (the route, the LCCA / Atlas hits and the label are worked out inside
    // _maintDiagramLinksHtml since v0.9.1857 — the panel has no copy of them)
    var old = document.getElementById('maint-overlay');
    if (old) old.remove();

    // v0.9.1655 (Brad's v2 flow): the panel is a LAUNCHER; each section
    // belongs to a group (docs / work) shown one at a time.
    var sec = function (title, inner, grp) {
      return '<div class="maint-sec" data-grp="' + (grp || 'docs') + '" style="display:none;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:0.9rem 1rem;margin-bottom:0.8rem">'
        + '<div style="' + SECT + '">' + title + '</div>'
        + inner + '</div>';
    };
    var linkBtn = _btn('blue');
    // the launcher's three choices: the same scheme, the header blue, a
    // size up, with a one-line description under the label
    // v0.9.1678 (Brad): the label is the page's text colour (cream on the
    // dark theme) — only the outline is blue
    // the launcher's three choices: the wizard's CANCEL-style block, full
    // width, with a one-line plain-case description under the label
    var bigBtn = _btnSecondary('display:flex;flex-direction:column;align-items:flex-start;gap:0.2rem;width:100%;text-align:left;padding:0.8rem 1rem;font-size:0.9rem');

    // v0.9.1665 (Brad): a stray click outside the card used to close the
    // whole panel and lose everything typed. Close is the × (or Back) only.
    var html = '<div id="maint-overlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9500;display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:2rem 1rem">'
      + _cardOpen(560)
      + _cardHead(_esc((typeof rrNumLabel === 'function' ? rrNumLabel(item.itemNum || '', item) : 'No. ' + (item.itemNum || ''))) + (item.roadName ? ' · ' + _esc(rrOwnShown(item, (state.personalData || {})[String(window._maintPanelInvId || '')]).roadName) : ''), 'Maintenance', '_maintClosePanel()')
      + '<div id="maint-launcher" style="display:flex;flex-direction:column;gap:0.55rem;margin-bottom:0.8rem">'
      +   '<button onclick="_maintShowGrp(\'docs\')" ' + bigBtn + '>Find manuals &amp; diagrams<span style="display:block;font-weight:400;font-size:0.76rem;color:var(--text-dim);font-family:var(--font-body);text-transform:none;letter-spacing:0">Your saved docs, factory sources, searches</span></button>'
      +   '<button onclick="_maintShowGrp(\'work\')" ' + bigBtn + '>Work on it<span style="display:block;font-weight:400;font-size:0.76rem;color:var(--text-dim);font-family:var(--font-body);text-transform:none;letter-spacing:0">Chores, parts and repair videos for this item</span></button>'
      +   '<button onclick="_maintShowHistory(\'' + rrJsArg(String(window._maintPanelInvId || '')) + '\',\'' + rrJsArg(String(item.itemNum || '')) + '\')" ' + bigBtn + '>Service history<span style="display:block;font-weight:400;font-size:0.76rem;color:var(--text-dim);font-family:var(--font-body);text-transform:none;letter-spacing:0">Everything ever done to this one</span></button>'
      + '</div>'
      + '<button id="maint-back" onclick="_maintShowGrp(\'\')" ' + _btnSecondary('display:none;margin-bottom:0.6rem;padding:0.45rem 0.8rem;font-size:0.78rem') + '>← Back</button>'
      + '<div class="maint-sec" data-grp="docs" style="display:none;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:0.9rem 1rem;margin-bottom:0.8rem">'
      +   '<div style="' + SECT + '">My saved docs for this item</div>'
      +   '<div id="maint-mydocs" style="font-size:0.82rem;color:var(--text-dim)">Loading…</div>'
      +   '<div style="display:flex;gap:0.4rem;margin-top:0.6rem;flex-wrap:wrap">'
      +     '<button onclick="_maintSavePicture()" ' + linkBtn + '>Save a picture</button>'
      +     '<button onclick="_maintSaveDocument()" ' + linkBtn + '>Save a document</button>'
      +     '<button onclick="_maintSaveLink()" ' + linkBtn + '>Save a link</button>'
      +   '</div>'
      +   '<div style="font-size:0.7rem;color:var(--text-dim);margin-top:0.45rem">Save a screenshot, a PDF/document, or a manual link — it shows here for every item it covers, and in your Toolbox.</div>'
      + '</div>'

      // Docs — v0.9.1857: built by _maintDiagramLinksHtml, shared with the Need-a-part popup
      + sec('Manuals &amp; Parts Diagrams', _maintDiagramLinksHtml(item, ''), 'docs')

      // ── Workbench (phase 3): chores + service history ──
      + sec('Tasks for this item',
          // v0.9.1858 ([stated] Brad): just the tasks, and the button — the picker is a pop-up now
          '<button id="maint-task-add" onclick="_maintAddTaskPopup()" ' + _btnPrimary('padding:0.5rem 0.9rem;font-size:0.78rem') + '>+ Add task</button>'
          + '<div id="maint-tasks" style="margin-top:0.6rem"></div>'
          + '<div id="maint-tasks-hint" style="font-size:0.72rem;color:var(--text-dim);margin-top:0.45rem">Each task opens here: notes, a part if it needs one, Done when it\'s done.</div>', 'work')

      // ── v0.9.1766 (Brad): "we need a parts box like the tasks for this item.
      // In this box, we need to show the parts available the user has on hand
      // for this particular item only. also need the parts add feature here."
      // Before this, the screen said NOTHING about parts unless a task was open
      // — _maintRenderTasks returned early — and with no task there was no way
      // to add one either. + Add a part opens the SAME picker the task card's
      // "Need a part" opens, with no job attached (the Workbench already opens
      // it that way). Filled by _maintRenderTasks, so one renderer draws the
      // part lines here and under the tasks, and neither can drift.
      + sec('Parts for this item',
          '<button onclick="_maintPartsPopup(\'\',\'' + rrJsArg((typeof rrNumLabel === 'function' ? rrNumLabel(String(item.itemNum || ''), item) : 'No. ' + (String(item.itemNum || '')))) + '\')" ' + _btnPrimary('padding:0.5rem 0.9rem;font-size:0.78rem') + '>+ Add a part</button>'
          + '<div id="maint-parts" style="margin-top:0.6rem"></div>'
          + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.45rem">What you have on hand for this one, and anything you\'re still waiting on. A part that belongs to an open job shows under that job instead, so nothing is listed twice.</div>', 'work')

      // Videos
      + sec('Repair Videos (YouTube)',
          _favRow(MAINT.PREF_CHANNELS, 'maint-yt-channel', 'All of YouTube')
          + '<div style="display:flex;gap:0.4rem;margin-top:0.5rem;flex-wrap:wrap">'
          +   '<input id="maint-yt-part" placeholder="part (e.g. e-unit)" style="flex:1;min-width:120px;padding:0.45rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.82rem">'
          +   '<select id="maint-yt-action" style="padding:0.45rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.82rem">'
          +     ['repair','replacement','clean','lubricate','troubleshoot','disassemble',''].map(function (a) {
                  return '<option value="' + a + '"' + (a === 'repair' ? ' selected' : '') + '>' + (a || '(no action word)') + '</option>';
                }).join('')
          +   '</select>'
          +   '<button onclick="_maintSearchYt()" ' + linkBtn + '>Search →</button>'
          +   '<button onclick="_maintSaveVideo()" ' + linkBtn + '>Save a video</button>'
          + '</div>'
          + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.45rem">Found a good one? Paste its link with Save a video — it joins My Manuals and your Toolbox, tagged with the part you typed.</div>'
          // v0.9.1859 ([stated] Brad: "when we save a youtube video, we should show the
          // list of videos here as well. it should be underneath the part/repair/search
          // buttons"): this item's saved videos, drawn by _maintRenderMyDocs (the one
          // reader of My Manuals), so a video saved above appears here at once.
          + '<div style="' + SECT + ';margin-top:0.8rem">Saved videos for this item</div>'
          + '<div id="maint-videos" style="font-size:0.82rem;color:var(--text-dim)">Loading…</div>', 'work')

      // v0.9.1670 (Brad): standalone Find-a-Part section REMOVED — Need a part on the task card covers it.


      + '</div></div>';

    document.body.insertAdjacentHTML('beforeend', html);
    // v0.9.2038 (C21): the device Back button closes the panel (through the
    // same close as its ✕, which also redraws the preview) instead of moving
    // the page underneath; a stray tap outside still does nothing.
    try { if (window.rrDismissGuard) window.rrDismissGuard(document.getElementById('maint-overlay'), window._maintClosePanel); } catch (eG) {}
    window._maintShowGrp = function (g) {
      var ov = document.getElementById('maint-overlay'); if (!ov) return;
      // 2026-11-25 (taskinbox, review 1): leaving the Work group with a task
      // open closes the task too — its history step goes back with it, or the
      // next device Back would close an invisible task and change nothing.
      if (g !== 'work' && _maintOpenTaskId && typeof window._maintCloseTask === 'function') window._maintCloseTask();
      ov.querySelectorAll('.maint-sec').forEach(function (el) { el.style.display = (g && el.getAttribute('data-grp') === g) ? '' : 'none'; });
      var l = document.getElementById('maint-launcher'); if (l) l.style.display = g ? 'none' : 'flex';
      var b = document.getElementById('maint-back'); if (b) b.style.display = g ? '' : 'none';
      if (g === 'docs') _maintRenderMyDocs();
      if (g === 'work') { _maintRenderTasks(); _maintRenderMyDocs(); }   // v0.9.1859: the saved videos list lives in 'work'
    };
  };

  window._maintSearchYt = function () {
    if (!_panelItem) return;
    var ch = (document.getElementById('maint-yt-channel') || {}).value || '';
    var part = (document.getElementById('maint-yt-part') || {}).value || '';
    var act = (document.getElementById('maint-yt-action') || {}).value || '';
    window.open(_ytUrl(ch, _panelItem, part.trim(), act), '_blank');
  };
  // window._maintSearchParts removed in v0.9.1670 (its section went away).

  // ════════════════════════════════════════════════════════════════
  //  v0.9.1655: MY MANUALS — the personal doc library (v2 flow bite 1)
  //  Personal tab "My Manuals": Doc ID, Title, Type, URL, Covers,
  //  Topics, Notes, Date Added. covers = item numbers (fitment for
  //  documents); topics feed the future Toolbox filter.
  // ════════════════════════════════════════════════════════════════
  var DOCS_TAB = (typeof rrFeatureTab === 'function' ? rrFeatureTab : String)('My Manuals');   // v0.9.1861: registered where it is born (config.js RR_FEATURE_TABS); String when config.js is not loaded (a test sandbox)
  async function _ensureDocsTab() {
    try {
      // v0.9.2038 (A10): through _withTokenRetry — a lapsed sign-in is renewed
      // and tried again, instead of reading as "could not reach your sheet".
      var meta = await (await _withTokenRetry(function () { return fetch('https://sheets.googleapis.com/v4/spreadsheets/' + state.personalSheetId + '?fields=sheets.properties',
        { headers: { Authorization: 'Bearer ' + accessToken } }); })).json();
      // v0.9.1675: a FAILED read (expired token → {error}, no sheets) is
      // not "the tab is missing". Bail; never try to create on a guess —
      // the header write that followed used to land in the offline outbox
      // as a phantom "1 change has not saved".
      if (!meta || !Array.isArray(meta.sheets)) return false;
      if (meta.sheets.some(function (sh) { return sh.properties && sh.properties.title === DOCS_TAB; })) return true;
      await _withTokenRetry(function () { return fetch('https://sheets.googleapis.com/v4/spreadsheets/' + state.personalSheetId + ':batchUpdate', {
        method: 'POST', headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests: [{ addSheet: { properties: { title: DOCS_TAB, tabColor: { red: 0.16, green: 0.5, blue: 0.72 } } } }] })
      }); });
      await sheetsUpdate(state.personalSheetId, DOCS_TAB + '!A1:H1',
        [['Doc ID', 'Title', 'Type', 'URL', 'Covers', 'Topics', 'Notes', 'Date Added']]);
      return true;
    } catch (e) { console.warn('[MyManuals] ensure failed', e && e.message); return false; }
  }
  // v0.9.2038 (Workbench check 2026-10-28, A10): a read that FAILED is not an
  // empty library. It used to leave state.myManuals null (the Toolbox spun on
  // "Loading your Toolbox…" for good) or set it to [] (an item's card said
  // "Nothing saved for this item yet" while ten manuals sat in the sheet). Now
  // the three loaders below answer true / false, keep whatever was already
  // loaded on a failure, and note it in _readFailed so each screen can say
  // "could not read" with a Try again — never a confident "nothing".
  var _readFailed = { docs: false, log: false, bin: false };
  function _readFailHtml(what, retryJs) {
    return '<div class="maint-readfail" style="font-size:0.82rem;color:var(--t-danger);padding:0.4rem 0">Could not read your ' + what + ' from your Google sheet \u2014 check the connection.'
      + (retryJs ? ' <button onclick="' + retryJs + '" ' + _btnQuiet('sm') + '>Try again</button>' : '') + '</div>';
  }
  async function _loadMyDocs() {
    try {
      if (!(await _ensureDocsTab())) { _readFailed.docs = true; return false; }
      var res = await sheetsGet(state.personalSheetId, DOCS_TAB + '!A2:H');
      // v0.9.1674: map THEN filter — the row number is the sheet position,
      // so a blanked (removed) row in the middle must still count. Filter-
      // then-map numbered every doc below a blank one row too high, and the
      // guarded writer would then refuse every edit ("changed somewhere else").
      state.myManuals = (res.values || []).map(function (r, i) {
        var g = function (j) { return (r[j] != null) ? String(r[j]) : ''; };
        return { row: i + 2, id: g(0), title: g(1), type: g(2), url: g(3), covers: g(4), topics: g(5), notes: g(6), date: _isoDate(g(7)) };
      }).filter(function (d) { return d.id; });
      _readFailed.docs = false;
      return true;
    } catch (e) { console.warn('[MyManuals] read failed', e && e.message); _readFailed.docs = true; return false; }
  }
  window._maintDocsRetry = function () {
    _readFailed.docs = false;
    _loadMyDocs().then(function () { _maintRenderMyDocs(); if (typeof _wbBuild === 'function') _wbBuild(); });
    _maintRenderMyDocs(); if (typeof _wbBuild === 'function') _wbBuild();
  };
  function _docCovers(item) {
    var n = String(item && item.itemNum || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    return (state.myManuals || []).filter(function (d) {
      return d.covers.split(',').some(function (c) {
        var cc = c.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        return cc && cc === n;
      });
    });
  }
  function _maintRenderMyDocs() {
    var el = document.getElementById('maint-mydocs');
    var vel = document.getElementById('maint-videos');   // v0.9.1859: the videos list under the YouTube row
    if ((!el && !vel) || !_panelItem) return;
    var render = function () {
      if (!state.myManuals && _readFailed.docs) {
        if (vel) vel.innerHTML = _readFailHtml('saved videos', '_maintDocsRetry()');
        if (el) el.innerHTML = _readFailHtml('saved manuals', '_maintDocsRetry()');
        return;
      }
      var docs = _docCovers(_panelItem);
      if (vel) {
        var vids = docs.filter(function (d) { return String(d.type || '') === 'video'; });
        vel.innerHTML = vids.length
          ? vids.map(function (d) {
              return '<div style="padding:0.35rem 0;border-bottom:1px solid var(--border)">'
                + '<a href="' + _esc(d.url) + '" target="_blank" rel="noopener" style="color:var(--t-link);font-weight:600;text-decoration:none">\u25b6 ' + _esc(d.title || 'untitled') + '</a>'
                + (d.topics ? ' <span style="color:var(--text-dim);font-size:0.72rem">[' + _esc(d.topics) + ']</span>' : '')
                + '</div>';
            }).join('')
          : 'No videos saved for this one yet.';
      }
      if (!el) return;
      if (!docs.length) { el.innerHTML = 'Nothing saved for this item yet.'; return; }
      el.innerHTML = docs.map(function (d) {
        return '<div style="padding:0.35rem 0;border-bottom:1px solid var(--border)">'
          + '<a href="' + _esc(d.url) + '" target="_blank" rel="noopener" style="color:var(--accent2);font-weight:600;text-decoration:none">' + _esc(d.title || 'untitled') + '</a>'
          + ' <span style="color:var(--text-dim);font-size:0.72rem">' + _esc(d.type || 'link') + '</span>'
          + (d.topics ? ' <span style="color:var(--text-dim);font-size:0.72rem">[' + _esc(d.topics) + ']</span>' : '')
          + '</div>';
      }).join('');
    };
    if (state.myManuals) render(); else _loadMyDocs().then(render);
  }
  window._maintRenderMyDocs = _maintRenderMyDocs;

  function _suggestCovers(item) {
    // prefill from what we already KNOW: the item + LCCA/Trainz families
    var out = [String(item.itemNum || '').trim()];
    try {
      var _sEra = null;
      try { _sEra = (typeof _itemEraKey === 'function') ? _itemEraKey(item) : (item._era || null); } catch (eS) {}
      var pf = (String(_sEra || '').toLowerCase() === 'pw') ? _pwsmFile(String(item.itemNum || '')) : null;   // v0.9.2038 (B16): postwar only
      if (pf && PWSM_FILES[pf]) PWSM_FILES[pf].split(',').forEach(function (n) { if (n && out.indexOf(n) < 0) out.push(n); });
      var tz = _tzDiagram(item);
      if (tz) tz.n.split('|').forEach(function (n) { if (n && out.indexOf(n) < 0) out.push(n); });
    } catch (e) {}
    return out.slice(0, 20).join(', ');
  }
  // v0.9.1656 (Brad: the prompt boxes VANISH when you switch windows to
  // copy something): one persistent FORM instead of a prompt chain. It
  // stays open across window switches; nothing saves until Save.
  // v0.9.1819: the form's X asks in the app's own box (the browser's confirm() is gone).
  window._maintDocformClose = function () {
    appConfirm('Close without saving?', { title: 'Close this form', ok: 'Close', cancel: 'Keep editing' })
      .then(function (yes) { if (yes) { var f = document.getElementById('maint-docform'); if (f) f.remove(); } });
  };
  function _docForm(type, fixedUrl, pendingFile, presetTopic, opts) {
    // v0.9.1674 (bite 3): opts.general = saving from the Toolbox with no
    // item in hand — Covers is optional there (a lube guide fits everything),
    // so a topic OR an item number is required instead, else it could never
    // be found again.
    var general = !!(opts && opts.general);
    var old = document.getElementById('maint-docform'); if (old) old.remove();
    var IN = 'width:100%;box-sizing:border-box;padding:0.5rem 0.65rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.88rem;margin-bottom:0.7rem';
    // v0.9.1789: the backdrop used to close this form (after a native confirm).
    // It holds three typed fields; rrDismissGuard means a stray tap does
    // nothing at all, and the confirm goes with it — see the note by _wbOverlay.
    var html = '<div id="maint-docform" style="position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9700;display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:2rem 1rem">'
      + _cardOpen(480)
      + _cardHead('My Manuals' + (general ? '' : ' · ' + _esc((typeof rrNumLabel === 'function' ? rrNumLabel(String(_panelItem && _panelItem.itemNum || ''), _panelItem) : 'No. ' + (String(_panelItem && _panelItem.itemNum || ''))))), (type === 'picture' ? 'Save a picture' : type === 'document' ? 'Save a document' : type === 'video' ? 'Save a video' : 'Save a link'), "_maintDocformClose()")
      + ((type === 'link' || type === 'video')
          ? '<label style="' + LB + '">' + (type === 'video' ? 'YouTube link (paste it)' : 'Link (paste it — switch windows all you like, this form waits)') + '</label><input id="docf-url" type="text" placeholder="https://…" style="' + IN + '">'
          : '<div style="font-size:0.82rem;color:var(--text);margin-bottom:0.7rem">' + _esc(pendingFile && pendingFile.name || 'File') + ' chosen ✓ — it uploads when you hit Save.</div>')
      + '<label style="' + LB + '">Name</label><input id="docf-title" type="text" placeholder="e.g. Vulcan switcher service pages" style="' + IN + '">'
      + '<label style="' + LB + '">Covers (item numbers, comma-separated' + (general ? ' — optional' : '') + ')</label><input id="docf-covers" type="text" value="' + _esc(general ? '' : _suggestCovers(_panelItem)) + '" placeholder="' + (general ? 'leave blank if it applies to everything' : '') + '" style="' + IN + '">'
      + '<label style="' + LB + '">Topics (e.g. traction tire, e-unit' + (general ? '' : ' — optional') + ')</label><input id="docf-topics" type="text" value="' + _esc(presetTopic || '') + '" placeholder="' + (general ? 'what is it about? — this is how the Toolbox finds it' : '') + '" style="' + IN + '">'
      + _cardFoot('<button onclick="document.getElementById(\'maint-docform\').remove()" ' + _btnCancel() + '>Cancel</button>'
      + '<button id="docf-save" ' + _btnSave() + '>Save</button>')
      + '</div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
    rrDismissGuard(document.getElementById('maint-docform'));   // v0.9.1789 (wires BackStack too)
    // v0.9.2038 (A13): the file goes to Drive ONCE. A save that failed after the
    // upload (the sheet write) used to upload it again on the retry, leaving an
    // orphan copy in Drive each time. The first upload's link is kept here.
    var _uploadedUrl = '';
    document.getElementById('docf-save').onclick = async function () {
      var g = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
      var url = fixedUrl || g('docf-url');
      if (type === 'link' || type === 'video') {
        if (!url) { if (typeof showToast === 'function') showToast('Paste the link first.', 2500, true); return; }
        if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      }
      var covers = g('docf-covers');
      var topics = g('docf-topics');
      if (!covers && !general) { if (typeof showToast === 'function') showToast('Covers is empty — at least this item\u2019s number.', 3000, true); return; }
      if (!covers && !topics) { if (typeof showToast === 'function') showToast('Give it a topic or an item number so the Toolbox can find it again.', 3500, true); return; }
      // v0.9.2038 (C28): a document saved with no name is named after its file
      // (the link is not made until the upload, so the old fallback was empty)
      var _fileName = (pendingFile && pendingFile.name) ? String(pendingFile.name).replace(/\.[A-Za-z0-9]{1,5}$/, '').trim() : '';
      var title = g('docf-title') || (type === 'picture' ? 'Saved diagram' : type === 'document' ? (_fileName || 'Saved document') : url.replace(/^https?:\/\//, '').slice(0, 60));
      var btn = this; btn.disabled = true; btn.textContent = 'Saving…';
      try {
        if (pendingFile && _uploadedUrl) url = _uploadedUrl;
        else if (pendingFile) {
          await driveEnsureSetup();
          var folder = await driveFindOrCreateFolder('Manuals', driveCache.photosId);
          var ext = (pendingFile.name && pendingFile.name.indexOf('.') >= 0) ? pendingFile.name.slice(pendingFile.name.lastIndexOf('.')) : '';
          var up = await driveUploadPhoto(pendingFile, 'manual-' + Date.now() + ext, folder);
          if (!up || !up.id) throw new Error('upload failed');
          url = 'https://drive.google.com/file/d/' + up.id + '/view';
          _uploadedUrl = url;
        }
        if (!(await _ensureDocsTab())) throw new Error('My Manuals tab unavailable');
        var _t = function (v) { v = String(v || ''); return v && v.charAt(0) !== "'" ? "'" + v : v; };
        await sheetsAppend(state.personalSheetId, DOCS_TAB + '!A:H',
          [[_t('doc-' + Date.now()), rrSheetText(title), type, url, rrSheetText(covers), rrSheetText(topics), '', _t(rrToday())]]);   // v0.9.2038 (A5): typed words as text
        state.myManuals = null;
        var f = document.getElementById('maint-docform'); if (f) f.remove();
        _maintRenderMyDocs();
        _tbRefresh();   // v0.9.1674: the Toolbox, if it is on screen, shows the new one
        if (typeof showToast === 'function') showToast('✓ Saved to My Manuals');
      } catch (e) {
        btn.disabled = false; btn.textContent = 'Save';
        if (typeof showToast === 'function') showToast(rrSaveError(e, 'your change'), 4000, true);
      }
    };
    var first = document.getElementById(type === 'link' ? 'docf-url' : 'docf-title'); if (first) first.focus();
  }
  window._maintSaveLink = function () { if (_panelItem) _docForm('link', null, null); };
  window._maintSaveVideo = function () {
    if (!_panelItem) return;
    var part = document.getElementById('maint-yt-part');
    _docForm('video', null, null, part ? String(part.value || '').trim() : '');
  };
  function _pickFile(accept, type, opts) {
    if (!_panelItem && !(opts && opts.general)) return;
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = accept;
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (f) _docForm(type, null, f, '', opts);
    };
    inp.click();
  }
  window._maintSavePicture = function () { _pickFile('image/*', 'picture'); };
  window._maintSaveDocument = function () { _pickFile('.pdf,.doc,.docx,.txt,.rtf,.xls,.xlsx', 'document'); };

  // ════════════════════════════════════════════════════════════════
  //  PHASE 3 (v0.9.1654, Session 92): THE WORKBENCH
  //  Brad's design calls: page name "Workbench"; badge counts ITEMS
  //  needing attention (an engine with 3 open needs counts once).
  //  Self-injecting owner-only nav + page (the yardmaster.js pattern).
  //  Data: 'Maintenance Log' personal-sheet tab (append-mostly) +
  //  the phase-2 parts lifecycle already in state.partsData.
  // ════════════════════════════════════════════════════════════════
  var LOG_TAB = (typeof rrFeatureTab === 'function' ? rrFeatureTab : String)('Maintenance Log');   // v0.9.1861: registered where it is born (config.js RR_FEATURE_TABS); String when config.js is not loaded (a test sandbox)
  // v0.9.1661 (Brad): Find-a-part and Test-run cut (didn't make sense as
  // chores), Change battery added, and CUSTOM chores are REMEMBERED —
  // type one once via "Something else…" and it joins the dropdown.
  var CHORES = ['Oil / lubricate', 'Replace traction tire', 'Clean rollers & wheels', 'E-unit service', 'Change battery'];
  MAINT.PREF_CHORES = 'maint_custom_chores';
  function _allChores() {
    var custom = _favs(MAINT.PREF_CHORES);
    return CHORES.concat(custom.filter(function (c) { return CHORES.indexOf(c) < 0; }));
  }

  async function _ensureLogTab() {
    try {
      // v0.9.2038 (A10): through _withTokenRetry — a lapsed sign-in is renewed
      // and tried again, instead of reading as "could not reach your sheet".
      var meta = await (await _withTokenRetry(function () { return fetch('https://sheets.googleapis.com/v4/spreadsheets/' + state.personalSheetId + '?fields=sheets.properties',
        { headers: { Authorization: 'Bearer ' + accessToken } }); })).json();
      // v0.9.1675: a FAILED read (expired token → {error}, no sheets) is
      // not "the tab is missing". Bail; never try to create on a guess —
      // the header write that followed used to land in the offline outbox
      // as a phantom "1 change has not saved".
      if (!meta || !Array.isArray(meta.sheets)) return false;
      if (meta.sheets.some(function (sh) { return sh.properties && sh.properties.title === LOG_TAB; })) return true;
      await _withTokenRetry(function () { return fetch('https://sheets.googleapis.com/v4/spreadsheets/' + state.personalSheetId + ':batchUpdate', {
        method: 'POST', headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests: [{ addSheet: { properties: { title: LOG_TAB, tabColor: { red: 0.09, green: 0.63, blue: 0.52 } } } }] })
      }); });
      await sheetsUpdate(state.personalSheetId, LOG_TAB + '!A1:K1',
        [['Log ID', 'Inventory ID', 'Item Number', 'Type', 'Text', 'Part Number', 'Serviced By', 'Date Added', 'Date Done', 'Status', 'Notes']]);
      return true;
    } catch (e) { console.warn('[Workbench] ensure log tab failed', e && e.message); return false; }
  }
  // v0.9.1666: task NOTES live on the task row (column K, appended at the end)
  async function _ensureLogNotesCol() {
    try {
      var r = await sheetsGet(state.personalSheetId, LOG_TAB + '!K1').catch(function () { return { values: [] }; });
      if (String(((r.values || [])[0] || [])[0] || '') === 'Notes') return true;
      await sheetsUpdate(state.personalSheetId, LOG_TAB + '!K1', [['Notes']]);
      return true;
    } catch (e) { return false; }
  }

  // v0.9.1669: Sheets turned our ISO dates into serial numbers (46270)
  // on USER_ENTERED writes and handed digits back. Translate on read;
  // write dates as text (leading apostrophe) from now on.
  function _isoDate(v) {
    var t = String(v == null ? '' : v).trim();
    if (/^\d{5}$/.test(t)) {
      var d = new Date(Date.UTC(1899, 11, 30) + parseInt(t, 10) * 86400000);
      return d.toISOString().slice(0, 10);
    }
    return t;
  }
  window._maintIsoDate = _isoDate;
  function _parseLog(values) {
    var out = [];
    (values || []).forEach(function (r, i) {
      if (!r[0] || r[0] === 'Log ID') return;
      var g = function (j) { return (r[j] !== null && r[j] !== undefined) ? String(r[j]) : ''; };
      out.push({ row: i + 2, id: g(0), invId: g(1), itemNum: g(2), type: g(3), text: g(4),
                 partNum: g(5), by: g(6), dateAdded: _isoDate(g(7)), dateDone: _isoDate(g(8)), status: g(9) || 'done', notes: g(10) });
    });
    return out;
  }

  async function _loadLog() {
    try {
      if (!(await _ensureLogTab())) { _readFailed.log = true; return false; }
      var res = await sheetsGet(state.personalSheetId, LOG_TAB + '!A2:K');
      state.maintLog = _parseLog(res.values);
      _readFailed.log = false;
      return true;
    } catch (e) { console.warn('[Workbench] log read failed', e && e.message); _readFailed.log = true; return false; }   // v0.9.2038 (A10): keep what was loaded
  }

  function _openNeeds() {
    // item-keyed open needs: open chores (log) + open linked parts (partsData)
    var by = {};
    var add = function (invId, itemNum, need) {
      var k = invId || ('num:' + itemNum);
      if (!by[k]) by[k] = { invId: invId, itemNum: itemNum, needs: [] };
      by[k].needs.push(need);
    };
    (state.maintLog || []).forEach(function (l) {
      if (l.type === 'chore' && l.status === 'open') add(l.invId, l.itemNum, { kind: 'chore', label: l.text, since: l.dateAdded, row: l.row, id: l.id });
    });
    Object.values(state.partsData || {}).forEach(function (p) {
      var st = rrPartStatus(p);   // 2026-10-31: + 'ordered' (still to come, so still listed)
      if ((rrPartStillNeeded(p) || st === 'bought') && (p.forInv || p.forItem))
        add(p.forInv, p.forItem, { kind: 'part', label: (st === 'bought' ? 'in the drawer: ' : st === 'ordered' ? 'on order: ' : 'part wanted: ') + (p.description || p.partNum || 'part'), since: p.dateAdded });
    });
    return Object.values(by);
  }

  function _wbBadge() {
    var b = document.getElementById('nav-workbench-count');
    if (b) { var n = _openNeeds().length; b.textContent = n ? n : ''; b.style.display = n ? '' : 'none'; }
  }

  // v0.9.1858 ([stated] Brad, item 2 of his Workbench list): "the tasks for
  // this item box should just show the tasks to do, keep the add task button.
  // when i hit add task, that should bring up a pop that shows the services i
  // can do line with the custom add. also the add a part button should show
  // up here as well. also, i should see the parts for this item i have again
  // so that i can click on that part if its part of the service i want to do."
  //
  // So the dropdown + its − button are gone. _choreFormHtml is now the BODY of
  // the Add-task pop-up (the Maintenance card's and the Workbench's step 2 —
  // the same body, one builder): the services as tappable lines (the custom
  // ones with a × to take them off the list — the v1766 rule), "Something
  // else…" with its name box and the keep-it checkbox (v1766), the parts this
  // item already has — tick one to put it on the new task — and two buttons:
  // "+ Add task", and "+ Add a part for it" (saves the task, then opens Need
  // a part FOR that task, so the part is tied to a job that exists).
  // The chosen service rides in the hidden #maint-chore-pick ('__custom' for
  // a typed one) — the same contract _maintAddChore always read.
  window._maintChoreChoose = function (el) {
    var pick = document.getElementById('maint-chore-pick');
    var v = el && el.getAttribute ? String(el.getAttribute('data-chore') || '') : '';
    if (pick) pick.value = v;
    var list = document.getElementById('maint-chore-list');
    if (list) {
      Array.prototype.forEach.call(list.querySelectorAll('[data-chore]'), function (b) {
        var on = b.getAttribute('data-chore') === v;
        b.setAttribute('data-on', on ? '1' : '0');
        b.style.borderColor = on ? 'var(--accent)' : 'var(--border)';
        b.style.background = on ? 'color-mix(in srgb, var(--accent) 14%, var(--surface2))' : 'var(--surface2)';
        b.style.fontWeight = on ? '700' : '500';
      });
    }
    var box = document.getElementById('maint-chore-custom');
    if (box) box.style.display = (v === '__custom') ? '' : 'none';
    if (box && v === '__custom') { var i = box.querySelector('input'); if (i) i.focus(); }
  };
  // v0.9.1751: WHO the task/part is for — every writer below asks _target().
  // v0.9.2042 ([stated] Brad: "the work bench add a task and add a part should
  // look just like the maintenance buttons versions … ask that first then
  // switch to the item page maintenance deal" → "yes"): there is ONE target
  // now, the Maintenance card's item. The Workbench's + Add task / + Add part
  // ask "which item?", open THAT item's Maintenance card and press the card's
  // own button (_wbPicked) — the Workbench's private second door (_wbTarget,
  // its own step-2 card and "for which job?") is gone.
  // v0.9.2038 (Workbench check 2026-10-28, A1): ONE guard against a double tap.
  // "+ Add task", "+ Add to Parts Wanted" / "+ Want it", the bin's "Use one" /
  // "Use it for…" and − / + had none: two quick taps wrote two task rows, two
  // wanted rows, or took two parts out of the bin. A key is held for as long
  // as its save runs; a second tap on the same key meanwhile does nothing.
  // Every change to one bin part shares one key ('bin:' + its id), so − and
  // "Use one" can never both count from the same number.
  var _busy = {};
  async function _once(key, fn) {
    if (_busy[key]) return false;
    _busy[key] = true;
    try { return await fn(); } finally { delete _busy[key]; }
  }
  function _target() {
    return { item: _panelItem, invId: String(window._maintPanelInvId || '') };
  }
  // the service lines — the built-ins, then the custom ones (each with a ×),
  // then "Something else…". Rebuilt in place after a × (_maintChoreListRefresh).
  function _choreLinesHtml() {
    var LINE = 'display:flex;align-items:center;justify-content:space-between;gap:0.5rem;width:100%;box-sizing:border-box;text-align:left;padding:0.5rem 0.7rem;border-radius:8px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.85rem;font-weight:500;cursor:pointer';
    var h = '';
    _allChores().forEach(function (ch) {
      var custom = CHORES.indexOf(ch) < 0;
      h += '<button type="button" data-chore="' + _esc(ch) + '" data-on="0" onclick="_maintChoreChoose(this)" style="' + LINE + '">'
        +   '<span>' + _esc(ch) + '</span>'
        +   (custom ? '<span role="button" onclick="event.stopPropagation();_maintDelChore(\'' + rrJsArg(ch) + '\')" title="Take this one off the list" style="color:var(--text-dim);font-size:0.8rem;padding:0 0.2rem">&#x2715;</span>' : '')
        + '</button>';
    });
    h += '<button type="button" data-chore="__custom" data-on="0" onclick="_maintChoreChoose(this)" style="' + LINE + '"><span>Something else…</span></button>';
    return h;
  }
  window._maintChoreListRefresh = function () {
    var list = document.getElementById('maint-chore-list');
    if (list) list.innerHTML = _choreLinesHtml();
    var pick = document.getElementById('maint-chore-pick'); if (pick) pick.value = '';
    var box = document.getElementById('maint-chore-custom'); if (box) box.style.display = 'none';
  };
  function _choreFormHtml(addJs) {
    var tg = (typeof _target === 'function') ? _target() : { item: null, invId: '' };
    // the parts this item already has (in the drawer, or on the Parts Needed
    // list) — tick one and it goes on the new task when it is saved. A part
    // already on another open job is offered too, and says which job it is on.
    var pk = (tg.item && typeof _maintPickerParts === 'function') ? _maintPickerParts(tg, '') : { onHand: [], wanted: [] };
    // v0.9.1859 ([stated] Brad: "if a part is on another task already, don't
    // let it be available to be checked"): a part on another open job is shown
    // greyed with no tick box and which job it is on — it can be moved from
    // that job's card (the Move… select), never claimed from here.
    var partLine = function (e, where) {
      var p = e.part;
      var taken = !!e.onTask;
      return '<label style="display:flex;align-items:center;gap:0.5rem;padding:0.35rem 0;border-bottom:1px solid var(--border);font-size:0.82rem;color:' + (taken ? 'var(--text-dim)' : 'var(--text)') + ';cursor:' + (taken ? 'default' : 'pointer') + '">'
        + (taken
            ? '<span aria-hidden="true" style="display:inline-block;width:1.05rem;height:1.05rem;flex-shrink:0;border:1.5px dashed var(--border);border-radius:3px;box-sizing:border-box"></span>'
            : '<input type="checkbox" name="maint-chore-part" value="' + _esc(String(p.id)) + '" style="width:1.05rem;height:1.05rem;flex-shrink:0">')
        + '<span><b>' + _esc(p.description || p.partNum || 'part') + '</b>'
        + (p.partNum && p.description ? ' <span style="font-family:var(--font-mono);color:' + (taken ? 'var(--text-dim)' : 'var(--t-accent)') + '">#' + _esc(p.partNum) + '</span>' : '')
        + ' <span style="color:var(--text-dim);font-size:0.72rem">(' + (taken ? 'already on: ' + _esc(e.onTask) : where) + ')</span></span>'
        + '</label>';
    };
    var parts = pk.onHand.map(function (e) { return partLine(e, 'in your drawer'); }).join('')
      + pk.wanted.map(function (e) { return partLine(e, 'on your Parts Needed list'); }).join('');
    return '<div style="' + SECT + '">What needs doing?</div>'
      + '<input type="hidden" id="maint-chore-pick" value="">'
      + '<div id="maint-chore-list" style="display:flex;flex-direction:column;gap:0.4rem">' + _choreLinesHtml() + '</div>'
      + '<div id="maint-chore-custom" style="display:none;margin-top:0.5rem">'
      +   '<input id="maint-chore-custom-in" placeholder="Name the new task" onkeydown="if(event.key===\'Enter\')' + addJs + '" style="width:100%;box-sizing:border-box;padding:0.45rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.82rem">'
      +   '<label style="display:flex;align-items:center;gap:0.4rem;margin-top:0.4rem;font-size:0.76rem;color:var(--text-dim);cursor:pointer"><input type="checkbox" id="maint-chore-custom-keep" style="cursor:pointer">Add it to my list for next time</label>'
      + '</div>'
      + (parts
          ? '<div style="' + SECT + ';margin-top:0.9rem">Parts you have for this item</div>'
            + '<div style="font-size:0.72rem;color:var(--text-dim);margin-bottom:0.3rem">Tick a part to put it on this task. A part already on another job stays there.</div>'
            + '<div id="maint-chore-parts">' + parts + '</div>'
          : '')
      + '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.9rem">'
      +   '<button onclick="' + addJs + '" ' + _btnPrimary('padding:0.55rem 1rem;font-size:0.82rem') + '>+ Add task</button>'
      +   '<button onclick="' + addJs.replace(/\(\)$/, '(true)') + '" ' + _btn('blue') + '>+ Add a part for it</button>'
      + '</div>'
      + '<div style="font-size:0.7rem;color:var(--text-dim);margin-top:0.45rem">“+ Add a part for it” saves the task, then opens Need a part for that job.</div>';
  }
  // v0.9.1858: the Maintenance card's "+ Add task" opens this pop-up — and
  // since v0.9.2042 the Workbench's + Add task opens the SAME one (_wbPicked).
  window._maintAddTaskPopup = function () {
    var tg = _target();
    if (!tg.item) return;
    var old = document.getElementById('maint-addtask-pop'); if (old) old.remove();
    var html = '<div id="maint-addtask-pop" style="position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:100025;display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:2rem 1rem">'
      + _cardOpen(520)
      + _cardHead(_esc((typeof rrNumLabel === 'function' ? rrNumLabel(String(tg.item.itemNum || ''), tg.item) : 'No. ' + (String(tg.item.itemNum || '')))) + (tg.item.roadName ? ' · ' + _esc(rrOwnShown(tg.item, (state.personalData || {})[tg.invId]).roadName) : ''), 'Add a task', "document.getElementById('maint-addtask-pop').remove()")
      + _choreFormHtml('_maintAddChore()')
      + '</div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
    try { if (window.rrDismissGuard) window.rrDismissGuard(document.getElementById('maint-addtask-pop')); } catch (eG) {}
  };
  // v0.9.1766: take a custom task back off the list. The five built-ins stay.
  // v0.9.1858: called with the NAME, from the × on a custom line.
  window._maintDelChore = function (name) {
    var gone = String(name || '').trim();
    if (!gone || gone === '__custom') return;
    if (CHORES.indexOf(gone) >= 0) {
      if (typeof showToast === 'function') showToast('That one is built in — it stays on the list.', 2500);
      return;
    }
    _saveFavs(MAINT.PREF_CHORES, _favs(MAINT.PREF_CHORES).filter(function (c) { return c !== gone; }));
    if (typeof window._maintChoreListRefresh === 'function') window._maintChoreListRefresh();
    // Tasks already created with this name are untouched — this is the list of
    // suggestions, not the tasks themselves.
    if (typeof showToast === 'function') showToast('Took \u201c' + gone + '\u201d off the list');
  };
  window._maintAddChore = async function (andPart) {
    if (_busy.addChore) return false;   // v0.9.2038 (A1): a second tap while the first saves does nothing
    _busy.addChore = true;
    try { return await _maintAddChoreRun(andPart); }
    finally { delete _busy.addChore; }
  };
  async function _maintAddChoreRun(andPart) {
    var tg = _target();
    if (!_isOwner() || !tg.item) return;
    var sel = document.getElementById('maint-chore-pick');
    var customIn = document.getElementById('maint-chore-custom-in');
    var chore = sel && sel.value === '__custom' ? (customIn ? String(customIn.value || '').trim() : '') : (sel ? sel.value : '');
    if (!chore) { if (typeof showToast === 'function') showToast(sel && sel.value === '__custom' ? 'Type the new task first.' : 'Pick what needs doing first.', 2500, true); return; }
    // v0.9.1858: the parts ticked in the pop-up go on the new task once it exists.
    // v0.9.2038 (A4): a tick box carries the part's ID, never its row.
    var picked = [];
    try { picked = Array.prototype.map.call(document.querySelectorAll ? document.querySelectorAll('input[name="maint-chore-part"]:checked') : [], function (c) { return String(c.value || ''); }).filter(Boolean); } catch (eP) { picked = []; }
    // v0.9.1766 (Brad): only joins the dropdown if he ticked the box.
    if (sel && sel.value === '__custom') {
      var keep = document.getElementById('maint-chore-custom-keep');
      if (keep && keep.checked) {
        var customs = _favs(MAINT.PREF_CHORES);
        if (customs.indexOf(chore) < 0 && CHORES.indexOf(chore) < 0) { customs.push(chore); _saveFavs(MAINT.PREF_CHORES, customs); }
      }
    }
    try {
      if (!(await _ensureLogTab())) throw new Error('log tab unavailable');
      var _t = function (v) { v = String(v || ''); return v && v.charAt(0) !== "'" ? "'" + v : v; };
      var logId = 'log-' + Date.now();
      var row = [_t(logId), _t(tg.invId || ''), _t(String(tg.item.itemNum || '')),
                 'chore', rrSheetText(chore), '', '', _t(rrToday()), '', 'open'];   // v0.9.2038 (A5): a typed task name stays words
      await sheetsAppend(state.personalSheetId, LOG_TAB + '!A:J', [row]);
      await _loadLog(); _wbBadge(); _maintRenderTasks();
      if (customIn) customIn.value = '';
      var pop = (document.getElementById ? document.getElementById('maint-addtask-pop') : null); if (pop) pop.remove();
      // v0.9.1858: the ticked parts, one column-M write each (the ONE writer).
      // v0.9.2038 (A11): each one is counted — a part that did not go on the
      // task is SAID, not folded into "(2 parts on it)".
      var onIt = 0;
      for (var pi = 0; pi < picked.length; pi++) {
        try { if (typeof _maintPartSetTask === 'function' && (await _maintPartSetTask(picked[pi], logId))) onIt++; } catch (ePS) { console.warn('[Workbench] part not attached', ePS && ePS.message); }
      }
      var missed = picked.length - onIt;
      if (typeof showToast === 'function') {
        if (missed) showToast('✓ On the Workbench: ' + chore + ' \u2014 but ' + missed + ' of the ' + picked.length + ' ticked part' + (picked.length === 1 ? '' : 's') + ' did not go on it. Open the task and attach ' + (missed === 1 ? 'it' : 'them') + ' with Need a part.', 6500, true);
        else showToast('✓ On the Workbench: ' + chore + (onIt ? ' (' + onIt + ' part' + (onIt === 1 ? '' : 's') + ' on it)' : ''));
      }
      // v0.9.1858: "+ Add a part for it" — the task exists now, so Need a part opens FOR it
      if (andPart && typeof window._maintPartsPopup === 'function') window._maintPartsPopup(logId, (typeof rrNumLabel === 'function' ? rrNumLabel(String(tg.item.itemNum || ''), tg.item) : 'No. ' + (String(tg.item.itemNum || ''))) + ' \u00b7 ' + chore);
    } catch (e) { if (typeof showToast === 'function') showToast(rrSaveError(e, 'the chore'), 4000, true); }
  }

  // v0.9.1819: the task card's "Mark complete" asks in the app's own box, then
  // hands off to _maintChoreDone — the ONE way into the service history.
  window._maintChoreDoneAsk = function (rowNum, logId) {
    var t = (state.maintLog || []).find(function (x) { return x.id === logId; });
    appConfirm('Mark \u201c' + rrEsc((t && t.text) || 'this task') + '\u201d complete? It moves to the service history.', { title: 'Mark complete', ok: 'Mark complete' })
      .then(function (yes) { if (yes) window._maintChoreDone(rowNum, logId); });
  };
  window._maintChoreDone = async function (rowNum, logId) {
    var today = rrToday();
    // v0.9.2038: the task is the one with this id; its row is read off it as it is NOW
    var _lt = (state.maintLog || []).find(function (x) { return x.id === logId; });
    if (_lt) rowNum = _lt.row;
    try {
      var ok = (typeof rrVerifiedRowUpdate === 'function')
        ? await rrVerifiedRowUpdate(state.personalSheetId, LOG_TAB, rowNum, LOG_TAB + '!I' + rowNum + ':J' + rowNum, [["'" + today, 'done']], { num: logId }, 'Workbench')
        : false;
      if (!ok) return;
      var l = _lt || (state.maintLog || []).find(function (x) { return x.row === rowNum; });
      if (l) { l.status = 'done'; l.dateDone = today; }
      _wbBuild(); _wbBadge(); _maintRenderTasks();
      if (typeof showToast === 'function') showToast('✓ Done — written to the service history');
    } catch (e) { if (typeof showToast === 'function') showToast(rrSaveError ? rrSaveError(e, 'the chore') : 'Save failed', 4000, true); }
  };

  // _maintAddNote removed in v0.9.1672 (Brad: notes live on tasks; history entries edit in place).

  // v0.9.2038 (A11): answers true when the history line was written, false when
  // it was not — the caller tells the user (it used to go to the console only).
  window._maintLogPartInstalled = async function (invId, itemNum, desc, partNum, by) {
    // called by app-pages._savePartInstalled (owner path) — the auto trail
    try {
      if (!(await _ensureLogTab())) return false;
      var _t = function (v) { v = String(v || ''); return v && v.charAt(0) !== "'" ? "'" + v : v; };
      var today = rrToday();
      await sheetsAppend(state.personalSheetId, LOG_TAB + '!A:J',
        [[_t('log-' + Date.now()), _t(invId || ''), _t(String(itemNum || '')), 'part-installed', rrSheetText(desc || 'part installed'), _t(partNum || ''), rrSheetText(by || 'self'), _t(today), _t(today), 'done']]);
    } catch (e) { console.warn('[Workbench] log part-installed failed', e && e.message); return false; }
    try {
      await _loadLog(); _wbBadge();
      _maintRenderTasks();   // v0.9.1676: the task card's "Parts on hand" line becomes "Installed"
      if (_previewArgs && document.getElementById('maint-preview')) window._maintRenderPreview(_previewArgs.idx, _previewArgs.it, _previewArgs.pd);
    } catch (e2) { console.warn('[Workbench] redraw after part-installed', e2 && e2.message); }
    return true;
  };

  window._maintShowHistory = function (invId, itemNum) {
    var old = document.getElementById('wb-history'); if (old) old.remove();
    var entries = (state.maintLog || []).filter(function (l) {
      return (invId && l.invId === String(invId)) || (!invId && l.itemNum === String(itemNum));
    }).slice().sort(function (a, b) { return (b.dateDone || b.dateAdded || '').localeCompare(a.dateDone || a.dateAdded || ''); });
    // v0.9.1672 (Brad): entries are CLICKABLE (open to view/edit) and carry Remove.
    var lines = entries.map(function (l) {
      var icon = l.type === 'part-installed' ? 'Installed' : l.type === 'chore' ? (l.status === 'open' ? '' : '✓') : 'Note';
      return '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;padding:0.45rem 0;border-bottom:1px solid var(--border)">'
        + '<div onclick="_maintEditEntry(\'' + rrJsArg(l.id) + '\')" title="Open to view or edit" style="flex:1;cursor:pointer;font-size:0.85rem;color:var(--text)">'
        + (icon ? icon + ' ' : '') + '<b>' + _esc(l.dateDone || l.dateAdded) + '</b> — ' + _esc(l.text)
        + (l.partNum ? ' <span style="font-family:var(--font-mono);color:var(--accent2)">#' + _esc(l.partNum) + '</span>' : '')
        + (l.by && l.by !== 'self' ? ' <span style="color:var(--text-dim)">(' + _esc(l.by) + ')</span>' : '')
        + (l.type === 'chore' && l.status === 'open' ? ' <span style="color:var(--t-orange)">open</span>' : '')
        + (l.notes ? '<div style="font-size:0.76rem;color:var(--text-dim);margin-top:0.15rem">' + _esc(l.notes).slice(0, 140) + (l.notes.length > 140 ? '…' : '') + '</div>' : '')
        + '</div>'
        + '<button onclick="_maintRemoveEntry(\'' + rrJsArg(l.id) + '\')" ' + _btn('red', 'sm', 'flex-shrink:0') + '>Remove</button>'
        + '</div>';
    }).join('') || '<div style="color:var(--text-dim);font-size:0.85rem;padding:0.6rem 0">No service history yet.</div>';
    var html = '<div id="wb-history" style="position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9600;display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:2rem 1rem">'   // v0.9.1789: guarded below, not dismissed by the backdrop
      + _cardOpen(520)
      + _cardHead(_esc((typeof rrNumLabel === 'function' ? rrNumLabel(itemNum) : 'No. ' + (itemNum))), 'Service history', "document.getElementById('wb-history').remove();window._wbHistoryCtx=null")
      + lines
      + '<div style="font-size:0.72rem;color:var(--text-dim);margin-top:0.6rem">Tap an entry to view or edit it.</div>'
      + '</div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
    rrDismissGuard(document.getElementById('wb-history'));   // v0.9.1789 (wires BackStack too — it had none)
    window._wbHistoryCtx = { invId: invId, itemNum: itemNum };
  };

  // v0.9.1672: view/edit one history entry (text, serviced by, date, notes)
  window._maintEditEntry = function (logId) {
    var l = (state.maintLog || []).find(function (x) { return x.id === logId; });
    if (!l) return;
    var old = document.getElementById('wb-entry'); if (old) old.remove();
    var IN = 'width:100%;box-sizing:border-box;padding:0.5rem 0.65rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.88rem;margin-bottom:0.6rem';
    var kind = l.type === 'part-installed' ? 'Part installed' : l.type === 'chore' ? (l.status === 'open' ? 'Open task' : 'Completed task') : 'Service note';
    var html = '<div id="wb-entry" style="position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9700;display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:2rem 1rem">'
      + _cardOpen(480)
      + _cardHead(_esc((typeof rrNumLabel === 'function' ? rrNumLabel(l.itemNum) : 'No. ' + (l.itemNum))) + ' · Service history', kind, "document.getElementById('wb-entry').remove()")
      + '<label style="' + LB + '">What was done</label><input id="ent-text" type="text" value="' + _esc(l.text) + '" style="' + IN + '">'
      + '<div style="display:flex;gap:0.6rem"><div style="flex:1"><label style="' + LB + '">Date</label><input id="ent-date" type="date" value="' + _esc(l.dateDone || l.dateAdded) + '" style="' + IN + '"></div>'
      + '<div style="flex:1"><label style="' + LB + '">Serviced by</label><input id="ent-by" type="text" value="' + _esc(l.by) + '" placeholder="self / service station" style="' + IN + '"></div></div>'
      + (l.partNum ? '<label style="' + LB + '">Part number</label><input id="ent-part" type="text" value="' + _esc(l.partNum) + '" style="' + IN + ';font-family:var(--font-mono)">' : '')
      + '<label style="' + LB + '">Notes</label><textarea id="ent-notes" rows="4" style="' + IN + ';resize:vertical">' + _esc(l.notes || '') + '</textarea>'
      + _cardFoot('<button onclick="_maintRemoveEntry(\'' + rrJsArg(l.id) + '\')" ' + _btnSecondary('margin-right:auto;color:var(--t-danger)') + '>Remove</button>'
      + '<button onclick="document.getElementById(\'wb-entry\').remove()" ' + _btnCancel() + '>Cancel</button>'
      + '<button id="ent-save" ' + _btnSave() + '>Save</button>')
      + '</div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
    if (window.BackStack && BackStack.wire) BackStack.wire(document.getElementById('wb-entry'));
    document.getElementById('ent-save').onclick = async function () {
      var g = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
      var text = g('ent-text'); if (!text) { if (typeof showToast === 'function') showToast('Say what was done.', 2500, true); return; }
      var date = g('ent-date'), by = g('ent-by'), part = l.partNum ? g('ent-part') : l.partNum, notes = g('ent-notes');
      var btn = this; btn.disabled = true; btn.textContent = 'Saving…';
      try {
        await _ensureLogNotesCol();
        var _t = function (v) { v = String(v || ''); return v && v.charAt(0) !== "'" ? "'" + v : v; };
        // E..K: Text, Part Number, Serviced By, Date Added, Date Done, Status, Notes
        // v0.9.2038 (A6): an OPEN task's date IS its Date Added — the date box
        // shows it, so a change there is written there. (It used to write the old
        // Date Added back, say "✓ Entry updated", and show the new date until the
        // next reload brought the old one back.) A finished entry's date is Date Done.
        var isOpen = (l.type === 'chore' && l.status === 'open');
        var dateDone = isOpen ? '' : date;
        var dateAdded = isOpen ? (date || l.dateAdded) : (l.dateAdded || date);
        // v0.9.2038 (A5): what was typed goes up as text
        var vals = [[rrSheetText(text), _t(part), rrSheetText(by), _t(dateAdded), _t(dateDone), l.status, rrSheetText(notes)]];
        var ok = await rrVerifiedRowUpdate(state.personalSheetId, LOG_TAB, l.row, LOG_TAB + '!E' + l.row + ':K' + l.row, vals, { num: l.id }, 'service history');
        if (!ok) { btn.disabled = false; btn.textContent = 'Save'; return; }
        l.text = text; l.partNum = part; l.by = by; l.notes = notes; l.dateAdded = dateAdded; if (dateDone) l.dateDone = dateDone;
        var f = document.getElementById('wb-entry'); if (f) f.remove();
        var ctx = window._wbHistoryCtx;
        // v0.9.1789: ask the SCREEN whether the history is open, not a stale
        // note about it. The device Back button closes that overlay by removing
        // the element and never touches _wbHistoryCtx, so the old line could pop
        // the history back open after the user had already left it.
        if (ctx && document.getElementById('wb-history')) window._maintShowHistory(ctx.invId, ctx.itemNum);   // v0.9.1751: from the History tab there is no per-item card to reopen
        _maintRenderTasks(); _wbBuild();
        if (typeof showToast === 'function') showToast('✓ Entry updated');
      } catch (e) { btn.disabled = false; btn.textContent = 'Save'; if (typeof showToast === 'function') showToast(rrSaveError(e, 'your change'), 4000, true); }
    };
  };
  // v0.9.1752: ONE remover for a log row — the history's Remove and the task
  // card's Remove both come through here (no second copy of the sheet call).
  async function _removeLogRow(l) {
    var blank = [['', '', '', '', '', '', '', '', '', '', '']];
    if (!(await rrRemoveRowConfirmed(state.personalSheetId, LOG_TAB, l.row, LOG_TAB + '!A' + l.row + ':K' + l.row, blank, { num: l.id }, 'service history'))) return false;
    await _loadLog();
    var f = document.getElementById('wb-entry'); if (f) f.remove();
    var ctx = window._wbHistoryCtx;
        // v0.9.1789: ask the SCREEN whether the history is open, not a stale
        // note about it. The device Back button closes that overlay by removing
        // the element and never touches _wbHistoryCtx, so the old line could pop
        // the history back open after the user had already left it.
        if (ctx && document.getElementById('wb-history')) window._maintShowHistory(ctx.invId, ctx.itemNum);
    _maintRenderTasks(); _wbBuild(); _wbBadge();
    return true;
  }
  // v0.9.2038 (A8): the history's Remove unlinks the entry's parts first, the
  // way Remove task always has — an open task removed from the History tab used
  // to leave its parts pointing at a task that no longer exists. ONE unlinker
  // for both doors; one that fails stops the removal.
  async function _unlinkTaskParts(logId) {
    var parts = _taskParts(logId);
    for (var i = 0; i < parts.length; i++) { if (!(await _maintPartSetTask(parts[i].id, ''))) return false; }
    return true;
  }
  window._maintRemoveEntry = async function (logId) {
    var l = (state.maintLog || []).find(function (x) { return x.id === logId; });
    if (!l) return;
    var parts = _taskParts(logId).filter(function (p) { return (p.status || 'wanted') !== 'installed'; });
    if (!(await appConfirm('Remove \u201c' + rrEsc(l.text) + '\u201d (' + rrEsc(l.dateDone || l.dateAdded) + ') from the service history?'
        + (parts.length ? ' The ' + parts.length + ' part' + (parts.length > 1 ? 's' : '') + ' on it stay' + (parts.length > 1 ? '' : 's') + ' on your Parts Needed list for this item.' : ''), { title: 'Remove from history', ok: 'Remove', danger: true }))) return;
    try {
      if (!(await _unlinkTaskParts(logId))) return;
      await _removeLogRow(l);
    }
    catch (e) { if (typeof showToast === 'function') showToast('Could not remove it', 3500, true); }
  };
  // v0.9.1752 (Brad: "i don't have a way to delete a task i did in error or
  // added twice by accident"). An OPEN task can be removed from its card. Any
  // part linked to it is NOT thrown away: it is unlinked first (column M
  // blanked) and stays on the Parts Needed list for this item, so a wanted
  // or bought part never disappears with a mis-added task.
  window._maintRemoveTask = async function (logId) {
    var l = (state.maintLog || []).find(function (x) { return x.id === logId; });
    if (!l) return;
    var parts = _taskParts(logId);
    var msg = 'Remove the task “' + rrEsc(l.text) + '”? It was never done, so nothing goes into the history.'
      + (parts.length ? ' The ' + parts.length + ' part' + (parts.length > 1 ? 's' : '') + ' linked to it stay' + (parts.length > 1 ? '' : 's') + ' on your Parts Needed list for this item.' : '');
    if (!(await appConfirm(msg, { title: 'Remove this task', ok: 'Remove', danger: true }))) return;
    try {
      if (!(await _unlinkTaskParts(logId))) return;
      if (await _removeLogRow(l) && typeof showToast === 'function') showToast('✓ Task removed');
    } catch (e) { if (typeof showToast === 'function') showToast('Could not remove the task', 3500, true); }
  };
  // v0.9.1752: the ONE writer that ties a Parts Needed row to a task (or to
  // none): column M, verified, then the card, the bench and the Parts page
  // redraw. Used by Remove task, by Move on a part line, and by the picker's
  // "Attach to this job" / "Use it for this job".
  // v0.9.2038 (A4): _maintPartSetTask(partId, taskId) — the part by its id; the
  // row is read off the part at the moment of the write.
  async function _maintPartSetTask(partId, taskId) {
    var p = (typeof _partsFind === 'function') ? _partsFind(partId) : null;
    if (!p) { if (typeof showToast === 'function') showToast('That part is no longer on your list \u2014 refresh and try again.', 4000, true); return false; }
    var partRow = p.row;
    var _t = function (v) { v = String(v || ''); return v && v.charAt(0) !== "'" ? "'" + v : v; };
    if (typeof _ensurePartsLifecycleCols === 'function') await _ensurePartsLifecycleCols();
    // 2026-11-02: through THE part row writer — the device copy is saved, and a refusal re-reads the list
    var ok = (typeof rrPartsRowWrite === 'function')
      ? await rrPartsRowWrite(p, 'Parts Needed!M' + partRow, [[_t(taskId || '')]], function () { p.taskId = String(taskId || ''); })
      : false;
    if (!ok) return false;
    _maintPartsRedraw();
    return true;
  }
  window._maintPartSetTask = _maintPartSetTask;
  // Move a part line to another open task on this unit, or off every task
  window._maintPartMove = async function (partId, taskId, sel) {
    if (sel && sel.value === '') return;
    var ok = await _maintPartSetTask(partId, taskId);
    if (ok && typeof showToast === 'function') showToast(taskId ? '✓ Part moved to that task' : '✓ Part kept for this item — not tied to a task');
    if (!ok && sel) sel.value = '';
  };

  // ── v0.9.1666: TASK CARDS (bite 2) — the task is the unit of work ──
  function _itemTasks() {
    var inv = String(window._maintPanelInvId || '');
    var num = String(_panelItem && _panelItem.itemNum || '').trim();
    return (state.maintLog || []).filter(function (l) {
      if (l.type !== 'chore' || l.status !== 'open') return false;
      return inv ? l.invId === inv : l.itemNum === num;
    });
  }
  function _taskParts(taskId) {
    return Object.values(state.partsData || {}).filter(function (p) { return p.taskId && p.taskId === taskId; });
  }
  // v0.9.1753: "is that task still open?" — the one question the loose rule asks
  function _taskOpen(taskId) {
    return (state.maintLog || []).some(function (l) { return l.id === taskId && l.type === 'chore' && l.status === 'open'; });
  }
  // ── v0.9.1788: the tasks are a LIST; the work happens on a CARD ─────────
  // [stated] Brad: "these task need to look like a list. so lets add a number
  // to the left of the service title. also, lets collapse the card to title,
  // part needed (y/n), and notes. when you click on it, it opens up a
  // maintenance card." Asked whether the row should grow in place or open its
  // own card: "open up a card."
  //
  // Seven full-height task cards stacked in a panel is a wall, not a list.
  //
  // THE NUMBER IS PAINT AND NOTHING ELSE. It renumbers the moment a task is
  // finished or removed, so nothing saves it, keys on it, or refers to it —
  // the task's own id still does all of that. (The standing rule: a position
  // is never an identity. Stated once here so the next person reaching for
  // "task 3" sees why they cannot have it.)
  //
  // NOT Y/N — THREE STATES. Brad asked for "part needed (y/n)", and a yes/no
  // would file "ordered, I cannot start" and "it is in my hand" under the same
  // letter. That is the difference between a job he can do tonight and one he
  // cannot — and his own Workbench chips already say exactly that ("Waiting on
  // parts", "Ready to work"). So the column is blank / Waiting / On hand, in
  // the same words the chips use. He was told before this was built.
  var _maintOpenTaskId = null;
  // (2026-11-25 taskinbox: the task view is drawn by the renderer below, from
  // the SAME closure and the same partRow as the list — one renderer, never
  // two. v0.9.1788's separate painter is gone with its pop-up.)
  function _maintRenderTasks() {
    var el = document.getElementById('maint-tasks');
    if (!el || !_panelItem) return;
    var render = function () {
      var tasks = _itemTasks();
      var IN = 'width:100%;box-sizing:border-box;padding:0.4rem 0.55rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.8rem';
      var small = _btnQuiet('sm');
      // v0.9.1676 (Brad: "if we have a part on the want list for you to buy,
      // it needs to show under the task — 'Waiting on xxx'; when you buy it
      // and mark it bought it should change to 'Parts on hand'"). Parts tied
      // to the task show under it with a Bought-it / Installed-it button
      // right there; parts wanted for this UNIT that were never tied to a
      // task (added from the Parts Needed page, or before Task IDs existed)
      // fold into the card when there is exactly one open task, else they
      // get their own block below the tasks.
      var inv = String(window._maintPanelInvId || '');
      var num = String(_panelItem.itemNum || '').trim();
      var loose = Object.values(state.partsData || {}).filter(function (p) {
        if (p.taskId && _taskOpen(p.taskId)) return false;   // v0.9.1753: a part whose task is gone (or done) is loose again — the preview's rule, now the card's too
        if ((p.status || 'wanted') === 'installed') return false;
        return inv ? p.forInv === inv : (p.forItem === num && !p.forInv);
      });
      // v0.9.1752 (Brad): a part on the wrong task can be MOVED — to another
      // open task on this unit, or off every task (kept for the item). The
      // select lists only the other destinations; picking one writes column M.
      var moveSel = function (p, onTask) {
        var others = tasks.filter(function (t) { return t.id !== (p.taskId || ''); });
        if (!others.length && !p.taskId) return '';
        var opts = '<option value="">Move…</option>'
          + others.map(function (t) { return '<option value="' + _esc(t.id) + '">to: ' + _esc(t.text) + '</option>'; }).join('')
          + (p.taskId ? '<option value="__none">off this task (keep for the item)</option>' : '');
        return '<select onchange="_maintPartMove(\'' + rrJsArg(p.id) + '\',this.value===\'__none\'?\'\':this.value,this)" title="Move this part to another task" style="' + _QUIET + ';padding:0.2rem 0.3rem;border-radius:7px;border:1px solid var(--border);background:var(--surface2);color:var(--text-dim);font-family:var(--font-body);font-size:0.7rem;flex-shrink:0">' + opts + '</select>';
      };
      var partRow = function (p, fromList) {
        // 2026-10-31: the words are the ONE list (RR_PART_STATUS, config.js) — Need part /
        // Part ordered / Part on hand / Installed; "Ordered it" beside "✓ Got It" (RR_LIST_LAYOUT.gotIt) while it is needed
        var st = rrPartStatus(p);
        var name = _esc(p.description || p.partNum || 'part');
        var word = _esc(rrPartWord(p));
        var txt = st === 'installed' ? '<b>' + word + '</b> — ' + name
                : st === 'bought' ? '<span style="color:var(--green)">✓ <b>' + word + '</b></span> — ' + name
                : '<span style="color:var(--warn)"><b>' + word + '</b></span> — ' + name;
        var act = st === 'bought' ? '<button onclick="_maintPartInstalled(\'' + rrJsArg(p.id) + '\')" ' + _btn('green', 'sm', 'flex-shrink:0') + '>Installed it</button>'
                : rrPartStillNeeded(p) ? ((st === 'wanted' ? '<button onclick="_maintPartOrdered(\'' + rrJsArg(p.id) + '\', this)" ' + _btn('blue', 'sm', 'flex-shrink:0') + '>' + _esc(RR_PART_STATUS.orderedBtn) + '</button>' : '')
                    + '<button onclick="_maintPartBought(\'' + rrJsArg(p.id) + '\')" ' + _btn('green', 'sm', 'flex-shrink:0') + '>' + _esc(RR_LIST_LAYOUT.gotIt) + '</button>') : '';   // R7: "✓ Got It" — the one name for "I bought it"
        // v0.9.1753 (Brad: "says waiting on the part, i can't get rid of it"): Remove right here, through the one remover
        var rm = st === 'installed' ? '' : '<button onclick="_maintPartRemove(\'' + rrJsArg(p.id) + '\')" title="Take this part off your Parts Needed list" ' + _btn('red', 'sm', 'flex-shrink:0') + '>Remove</button>';
        return '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;font-size:0.8rem;color:var(--text);margin-top:0.35rem;flex-wrap:wrap">'
          + '<div style="flex:1;min-width:10rem">' + txt
          + (p.partNum && p.description ? ' <span style="font-family:var(--font-mono);color:var(--text-dim);font-size:0.72rem">#' + _esc(p.partNum) + '</span>' : '')
          + (fromList ? ' <span style="color:var(--text-dim);font-size:0.7rem">(from your Parts Needed list)</span>' : '')
          + '</div><div style="display:flex;gap:0.3rem;align-items:center;flex-shrink:0">' + (st === 'installed' ? '' : moveSel(p)) + act + rm + '</div></div>';
      };
      // v0.9.1766: the loose parts now live in their own box, which is drawn
      // whether or not there are tasks — the same partRow, so the two can
      // never disagree. (They used to fold into the single open task, or get a
      // dashed block under the list, and vanish entirely with no tasks at all.)
      var pel = document.getElementById('maint-parts');
      if (pel) {
        pel.innerHTML = loose.length
          ? loose.map(function (p) { return partRow(p, false); }).join('')
          : '<div style="font-size:0.8rem;color:var(--text-dim);padding:0.3rem 0">Nothing on hand for this one yet — use <b>+ Add a part</b> above.</div>';
      }
      // Blank / Waiting / On hand — see the note above this function for why
      // this is not the yes/no that was asked for. An INSTALLED part is not
      // outstanding, so it says nothing: the job is not waiting on it.
      var partsStatus = function (parts) {
        var open = parts.filter(function (p) { return (p.status || 'wanted') !== 'installed'; });
        if (!open.length) return { word: '', chip: '' };
        var onHand = open.every(function (p) { return p.status === 'bought'; });
        var word = onHand ? 'On hand' : 'Waiting';
        var col = onHand ? 'var(--green)' : 'var(--warn)';
        return { word: word, chip: '<span class="maint-task-parts" style="flex-shrink:0;font-size:0.7rem;font-weight:700;color:' + col
          + ';border:1px solid ' + col + ';border-radius:999px;padding:0.1rem 0.45rem">' + word + '</span>' };
      };
      // THE GUTS OF A TASK, IN ONE PLACE. The card draws this; the row above
      // only summarises it. A second copy of the part lifecycle (wanted →
      // bought → installed, moved between jobs) would drift within a month —
      // partRow is the same function the Parts box uses, for the same reason.
      var taskBodyHtml = function (t) {
        var partLine = _taskParts(t.id).map(function (p) { return partRow(p, false); }).join('');   // v0.9.1766: loose parts live in the Parts box now
        // 2026-11-25 (taskinbox): room to write — six lines to start, and the
        // box grows with the note (never shrinks under the cursor).
        return '<textarea id="task-notes-' + _esc(t.id) + '" placeholder="Notes for this repair… (saves by itself)" rows="6" oninput="_maintNotesGrow(this);_maintNotesTyped(' + t.row + ',\'' + rrJsArg(t.id) + '\')" onblur="_maintSaveTaskNotes(' + t.row + ',\'' + rrJsArg(t.id) + '\',true)" style="' + IN + ';resize:vertical;line-height:1.4">' + _esc(t.notes || '') + '</textarea>'
          + '<div id="task-notes-hint-' + _esc(t.id) + '" style="font-size:0.7rem;color:var(--text-dim);min-height:0.9rem"></div>'
          + '<div style="display:flex;gap:0.4rem;flex-wrap:wrap;align-items:center;margin-top:0.3rem">'
          +   '<button onclick="_maintPartsPopup(\'' + rrJsArg(t.id) + '\',\'' + rrJsArg(t.text) + '\')" ' + _btn('orange') + '>Need a part</button>'
          + '</div>'
          + partLine
          + '<div style="display:flex;justify-content:flex-end;margin-top:0.55rem;padding-top:0.45rem;border-top:1px dashed var(--border)">'
          +   '<button onclick="_maintChoreDoneAsk(' + t.row + ',\'' + rrJsArg(t.id) + '\')" ' + _btnPrimary('padding:0.45rem 0.8rem;font-size:0.74rem') + '>Mark complete — job finished</button>'
          + '</div>';
      };
      // ── 2026-11-25 (taskinbox — [stated] Brad: "why is the task card so
      // small?" → "yes" → "go"): THE TASK IS DRAWN HERE, IN THE TASKS SECTION,
      // IN PLACE OF THE LIST — no second pop-up. v0.9.1788's card was a
      // separate overlay on body (680px, zoom 1) in front of the Maintenance
      // box, which is a .maint-card and so is drawn at the desk zoom
      // (app.css --rr-pop-zoom, 1.25–1.5x on a computer): small text in a
      // small box in front of a big one. Inside the box it is the box's own
      // size, as v0.9.1671's rule always wanted ("EVERY maintenance screen
      // shares .maint-card and the same scale"). The + Add task button and
      // the hint step aside, the Parts box and the videos below stay in view
      // (Need a part puts a part in that Parts box). ← Back, the box's ✕ and
      // the device Back all land on the list (BackStack.push/pop, the same
      // helper every overlay uses). Same writers, same ids, same words.
      var taskViewHtml = function (t, idx, n) {
        return '<div class="maint-task-card" data-id="' + _esc(t.id) + '" style="border:1px solid var(--accent2);border-radius:12px;padding:0.9rem 1rem;background:var(--bg-card)">'
          + '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.6rem;margin-bottom:0.7rem">'
          +   '<div style="min-width:0">'
          +     '<div style="font-family:var(--font-mono);font-size:0.72rem;color:var(--text-dim)">Task ' + (idx + 1) + ' of ' + n + '</div>'
          +     '<div style="font-weight:700;font-size:1.05rem;color:var(--text)">' + _esc(t.text) + '</div>'
          +     '<div style="font-size:0.72rem;color:var(--text-dim)">since ' + _esc(t.dateAdded) + '</div>'
          +   '</div>'
          +   '<button onclick="_maintCloseTask()" title="Back to the task list" ' + _btnQuiet('sm', 'flex-shrink:0') + '>← Back to the list</button>'
          + '</div>'
          + taskBodyHtml(t)
          // v0.9.1752's Remove lives HERE, not on the row. In a list you
          // scan and tap, a destructive button is one stray thumb from gone.
          + '<div style="display:flex;justify-content:flex-start;margin-top:0.6rem;padding-top:0.5rem;border-top:1px dashed var(--border)">'
          +   '<button onclick="_maintRemoveTask(\'' + rrJsArg(t.id) + '\')" title="Added by mistake? Remove this task (its parts stay on the list)" ' + _btn('red', 'sm') + '>Remove task</button>'
          + '</div>'
          + '</div>';
      };
      // The Tasks section's own furniture — + Add task and the hint — steps
      // aside while a task is open and comes back with the list. Found by id,
      // never by position (the section can grow another child any day). The
      // section's title stays: the view's own "Task 1 of 2" line says the rest.
      var sectionMode = function (openTask) {
        var add = document.getElementById('maint-task-add');
        var hint = document.getElementById('maint-tasks-hint');
        if (add) add.style.display = openTask ? 'none' : '';
        if (hint) hint.style.display = openTask ? 'none' : '';
      };
      // Keep what he is typing across a redraw: buying a part redraws this
      // view, and losing a half-written note to that would be the v1786 bug
      // wearing different clothes. (_maintPartsRedraw also waits while a box
      // in here has focus — this is the belt to its braces.)
      var keepTyping = function (t) {
        var ta = document.getElementById('task-notes-' + t.id);
        return (ta && document.activeElement === ta) ? { v: ta.value, s: ta.selectionStart, e: ta.selectionEnd } : null;
      };
      var restoreTyping = function (t, keep) {
        if (!keep) return;
        var t2 = document.getElementById('task-notes-' + t.id);
        if (t2) { t2.value = keep.v; try { t2.focus(); t2.setSelectionRange(keep.s, keep.e); } catch (e3) {} }
      };
      // An open task? Draw IT, in place of the list.
      var openIdx = -1;
      if (_maintOpenTaskId) {
        for (var i0 = 0; i0 < tasks.length; i0++) { if (tasks[i0].id === _maintOpenTaskId) { openIdx = i0; break; } }
        // Marked complete, or removed, or the panel moved to another item —
        // the job is gone, so the view goes with it and we land on the list.
        if (openIdx < 0) { _maintOpenTaskId = null; try { if (window.BackStack && window.BackStack.pop) window.BackStack.pop('maint-task'); } catch (eP) {} }
      }
      if (openIdx >= 0) {
        var ot = tasks[openIdx];
        var keep = keepTyping(ot);
        el.innerHTML = taskViewHtml(ot, openIdx, tasks.length);
        sectionMode(true);
        restoreTyping(ot, keep);
        try { _maintNotesGrow(document.getElementById('task-notes-' + ot.id)); } catch (eGr) {}
        try { el.scrollIntoView({ block: 'nearest' }); } catch (eS) {}
        return;
      }
      sectionMode(false);
      if (!tasks.length) {
        el.innerHTML = '<div style="font-size:0.8rem;color:var(--text-dim);padding:0.3rem 0">No open tasks on this one.</div>';
        return;
      }
      // THE LIST. `.maint-task[data-id]` is kept exactly as it was: the Parts
      // Needed page's "take me to the task" link finds the row by it, and the
      // suites pin it.
      el.innerHTML = tasks.map(function (t, i) {
        var st = partsStatus(_taskParts(t.id));
        var note = String(t.notes || '').replace(/\s+/g, ' ').trim();
        var openJs = '_maintOpenTask(\'' + rrJsArg(t.id) + '\')';
        return '<div class="maint-task" data-id="' + _esc(t.id) + '" role="button" tabindex="0"'
          + ' title="Open this job" onclick="' + openJs + '"'
          + ' onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();' + openJs + '}"'
          + ' style="display:flex;align-items:center;gap:0.55rem;cursor:pointer;border:1px solid var(--border);border-radius:10px;padding:0.55rem 0.7rem;margin-bottom:0.4rem;background:var(--bg-card)"'
          + ' onmouseover="this.style.background=\'var(--surface2)\'" onmouseout="this.style.background=\'var(--bg-card)\'">'
          + '<span style="font-family:var(--font-mono);font-size:0.8rem;color:var(--text-dim);min-width:1.4rem;text-align:right;flex-shrink:0">' + (i + 1) + '.</span>'
          + '<span style="font-weight:700;color:var(--text);flex-shrink:0">' + _esc(t.text) + '</span>'
          + st.chip
          // The note is a PREVIEW, not the box. An editable field inside a
          // tappable row fights itself — tapping to type would also open the card.
          + '<span class="maint-task-note" style="flex:1;min-width:3rem;font-size:0.78rem;color:var(--text-dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + _esc(note) + '</span>'
          + '<span style="color:var(--text-dim);flex-shrink:0">›</span>'
          + '</div>';
      }).join('');
    };
    if (state.maintLog) render();
    else _loadLog().then(function () {
      if (state.maintLog) { render(); return; }
      var el2 = document.getElementById('maint-tasks');   // v0.9.2038 (A10): could not read ≠ "No open tasks"
      if (el2) el2.innerHTML = _readFailHtml('tasks', '_maintRenderTasks()');
    });
  }
  window._maintRenderTasks = _maintRenderTasks;
  // v0.9.1788: open one job. Keyed by the task's OWN id, never the row number
  // beside it — that number is paint and renumbers as jobs are finished.
  // 2026-11-25 (taskinbox): the notes box grows to fit what is in it — up only,
  // so a line deleted never pulls the box out from under the cursor.
  window._maintNotesGrow = function (ta) {
    if (!ta || !ta.style || !ta.clientHeight) return;   // hidden (the section is away): nothing to measure
    var want = ta.scrollHeight + 2;
    if (want > (ta.clientHeight || 0)) ta.style.height = want + 'px';
  };
  window._maintOpenTask = function (taskId) {
    if (!document.getElementById('maint-tasks')) return;   // no panel on screen: nothing to open, no step to take
    _maintOpenTaskId = String(taskId || '');
    // 2026-11-25 (taskinbox): the task is a VIEW inside the Maintenance box,
    // not an element of its own, so it tells BackStack itself: one step, and
    // the device Back lands on the list (closeFn), never on the page under
    // the box. push de-dupes, so opening another task re-uses the step.
    try { if (window.BackStack && window.BackStack.push) window.BackStack.push('maint-task', function () { window._maintCloseTask(true); }); } catch (eB) {}
    _maintRenderTasks();
  };
  // fromBack = BackStack is closing it (its entry is already off the stack):
  // nothing to pop. Any other way out (← Back, the box's ✕, the panel moving
  // to another item) pops the step it took.
  window._maintCloseTask = function (fromBack) {
    var was = _maintOpenTaskId;
    _maintOpenTaskId = null;
    if (!fromBack && was) { try { if (window.BackStack && window.BackStack.pop) window.BackStack.pop('maint-task'); } catch (eP) {} }
    if (document.getElementById('maint-tasks')) _maintRenderTasks();
  };
  // v0.9.1676: the part's lifecycle from the task card — same writers the
  // Parts Needed page uses (markPartBought / markPartInstalled in
  // app-pages.js), then the card and the detail-page preview redraw.
  // 2026-11-02 ([stated] Brad's 84631 smoke funnels): THE redraw of every
  // Maintenance surface that shows parts — the card's tasks, the Workbench and
  // its badge, the bin when it is open, the card preview. Called after a part
  // changes here AND when a fresh read of the list lands (rrPartsTake,
  // app-pages.js), so a card drawn from an old copy corrects itself. If the
  // person is typing in the card (a task's notes), the card waits until they
  // leave the box — its notes save on leaving — so the redraw never eats typing.
  function _maintPartsRedraw() {
    var tasksEl = document.getElementById('maint-tasks');
    var ae = document.activeElement;
    var typing = !!ae && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && /^(text|search|number|tel|email|url|)$/i.test(ae.getAttribute('type') || '')));
    if (tasksEl && typing && tasksEl.contains(ae)) {
      if (!tasksEl._rrPartsRedrawWaiting) {
        tasksEl._rrPartsRedrawWaiting = true;
        tasksEl.addEventListener('focusout', function _later() {
          tasksEl.removeEventListener('focusout', _later);
          setTimeout(function () { tasksEl._rrPartsRedrawWaiting = false; _maintPartsRedraw(); }, 0);
        });
      }
    } else {
      try { _maintRenderTasks(); } catch (e) { console.warn('[Maint] card redraw', e && e.message); }
    }
    try { _wbBuild(); _wbBadge(); } catch (e) { console.warn('[Maint] bench redraw', e && e.message); }
    try { if (window._binVisible && window._binVisible()) _binBuild(); } catch (e) {}
    try { if (_previewArgs && document.getElementById('maint-preview')) window._maintRenderPreview(_previewArgs.idx, _previewArgs.it, _previewArgs.pd); } catch (e) {}
  }
  window._maintPartsRedraw = _maintPartsRedraw;
  // v0.9.2038 (A4): all three by the part's id
  window._maintPartBought = async function (partId) {
    if (typeof markPartBought !== 'function') return;
    await markPartBought(partId);
    _maintPartsRedraw();
  };
  // 2026-10-31: "Ordered it" on a part line — the Parts Needed page's ONE writer (markPartOrdered), then the card, bench and preview redraw
  window._maintPartOrdered = async function (partId, btn) {
    if (typeof markPartOrdered !== 'function') return;
    await markPartOrdered(partId, btn);
    _maintPartsRedraw();
  };
  window._maintPartInstalled = function (partId) {
    if (typeof markPartInstalled === 'function') markPartInstalled(partId, { onCard: true });   // its Save calls _maintLogPartInstalled → card redraws; v0.9.1753: the card is already open, don't reopen it
  };
  // v0.9.1753: Remove on a part line — the Parts Needed page's ONE remover, then the card, bench, badge and preview redraw
  window._maintPartRemove = async function (partId) {
    var p = (typeof _partsFind === 'function') ? _partsFind(partId) : null;
    if (!p || typeof removePartAsk !== 'function') return;
    // Audit finding 15 (2026-11-04): the question now lives in ONE place, removePartAsk (app-pages.js)
    if (!(await removePartAsk(p.id))) return;   // said No, or refused → removePart has re-read the list and redrawn this card
    _maintPartsRedraw();
  };

  // v0.9.1670 (Brad): notes save BY THEMSELVES — a pause in typing or
  // leaving the box writes the row; no Save button.
  var _notesTimers = {};
  window._maintNotesTyped = function (rowNum, logId) {
    var h = document.getElementById('task-notes-hint-' + logId); if (h) h.textContent = 'typing…';
    clearTimeout(_notesTimers[logId]);
    _notesTimers[logId] = setTimeout(function () { window._maintSaveTaskNotes(rowNum, logId, true); }, 1200);
  };
  window._maintSaveTaskNotes = async function (rowNum, logId, quiet) {
    clearTimeout(_notesTimers[logId]);
    var ta = document.getElementById('task-notes-' + logId);
    var txt = ta ? String(ta.value || '').trim() : '';
    var l = (state.maintLog || []).find(function (x) { return x.id === logId; });
    if (l) rowNum = l.row;   // v0.9.2038: the task's row as it is NOW, not as it was drawn
    if (l && (l.notes || '') === txt) { var h0 = document.getElementById('task-notes-hint-' + logId); if (h0) h0.textContent = txt ? 'saved' : ''; return; }
    var h = document.getElementById('task-notes-hint-' + logId); if (h) h.textContent = 'saving…';
    try {
      await _ensureLogNotesCol();
      var ok = await rrVerifiedRowUpdate(state.personalSheetId, LOG_TAB, rowNum, LOG_TAB + '!K' + rowNum, [[rrSheetText(txt)]], { num: logId }, 'Workbench');   // v0.9.2038 (A5)
      if (!ok) { if (h) h.textContent = 'not saved — refresh'; return; }
      if (l) l.notes = txt;
      if (h) h.textContent = 'saved';
      // 2026-11-25 (taskinbox, review 3): the save lands after ← Back has
      // redrawn the list — the row's note preview catches up here.
      if (!_maintOpenTaskId && document.getElementById('maint-tasks')) { try { _maintRenderTasks(); } catch (eR) {} }
      if (!quiet && typeof showToast === 'function') showToast('✓ Notes saved');
    } catch (e) { if (h) h.textContent = 'not saved'; if (typeof showToast === 'function') showToast('Could not save the notes', 3500, true); }
  };

  // _maintTaskVideos removed in v0.9.1671 (Brad: the video finder sits right below the card).

  // v0.9.1752 (Brad: "when i go to add the task, it should take me to a page
  // that says need part, where i can look at the parts i have or add a part
  // to my part want list... right now i can't select the part i need").
  // The pop-up is a PICKER before it is a typing box. Pure: (target, taskId,
  // state) → what can be picked for this job, in order of how much it saves:
  //   onHand  — Parts Needed rows already BOUGHT for this unit (in the
  //             drawer, spoken for) that are not yet on this job;
  //   wanted  — Parts Needed rows still WANTED for this unit, loose or on
  //             another task (moving one is a column-M write, nothing new);
  //   bin     — the loose spares in the Parts Bin (the search box narrows).
  // A Parts Needed row is "for this unit" by inventoryId when the card has
  // one, else by item number with no inventoryId (the same rule the task
  // card's loose block uses).
  function _maintPickerParts(tg, taskId) {
    var inv = String(tg.invId || ''), num = String(tg.item && tg.item.itemNum || '').trim();
    var forUnit = function (p) { return inv ? p.forInv === inv : (p.forItem === num && !p.forInv); };
    var taskName = function (id) { var t = (state.maintLog || []).find(function (l) { return l.id === id; }); return t ? t.text : ''; };
    var onHand = [], wanted = [];
    // v0.9.2038 (Workbench check 2026-10-28, C20): taskId '' means "a task not
    // made yet" (the Add-task pop-up), not "skip the parts on no task" — that
    // skipped every LOOSE part, so the v1858 "tick a part for this task" box
    // never offered one. A part is left out only when it is already on THIS
    // task. And "already on" means an OPEN task: a part whose task is finished
    // or removed is loose again (the card's own rule, _taskOpen).
    Object.values(state.partsData || {}).forEach(function (p) {
      if (!forUnit(p) || (taskId && (p.taskId || '') === String(taskId))) return;
      var st = rrPartStatus(p);
      var e = { part: p, onTask: (p.taskId && _taskOpen(p.taskId)) ? taskName(p.taskId) : '' };
      if (st === 'bought') onHand.push(e); else if (rrPartStillNeeded(p)) wanted.push(e);   // 2026-10-31: an ordered part is still to come
    });
    var bin = (state.partsBin || []).filter(function (b) { return b.qty > 0; });
    //   catalog — v0.9.1756: the parts every parts catalog says fit this item
    //             (the Fits column, read backwards through _partsForItem —
    //             the ONE shared lookup in app-data.js).
    //   v0.9.1757: the card knows which item it is on, so the lookup is told its era
    //   and only that maker's parts catalogs answer (see _partsForItem, app-data.js).
    // v0.9.1802: and the item itself, so a maker whose items name no parts list
    //   (Atlas: the diagram is worked out from the model) can still answer.
    var catalog = (typeof _partsForItem === 'function') ? _partsForItem(num, tg.item && tg.item._era, tg.item) : [];
    return { onHand: onHand, wanted: wanted, bin: bin, catalog: catalog };
  }
  window._maintPickerParts = _maintPickerParts;
  // v0.9.1756: the fourth lane's lines. Pure: (rows, typed text, taskId, item) → html.
  // With nothing typed the first 8 show; typing narrows by part number or any
  // word of the description. Each line: what it is, its number, which catalog
  // says so, ONE link (_catalogPartLinkHtml — a web search of the part with the
  // user's picked store, or the maker's own page when that is the pick), and
  // "+ Want it" — the same Parts Wanted path as the typed box (one duplicate
  // check, one appender). v0.9.1759 (Brad): the price, the stock and the
  // catalog's own link are gone from the line — a sweep-day snapshot goes stale,
  // and a dealer's site is never linked unless the user picked it.
  function _maintCatalogLaneHtml(rows, q, taskId, item) {
    rows = rows || [];
    if (!rows.length) return '';
    var words = String(q || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 2; });
    // v0.9.1770 (Brad: "you can't scroll down the parts"). It was never a scroll
    // bug \u2014 the lane drew the first 8 of 60 and there was nothing below to reach.
    // Every part is drawn now, in a box with its own scrollbar so the popup keeps
    // its height.
    var hits = words.length
      ? rows.filter(function (r) { var hay = (String(r.itemNum || '') + ' ' + String(r.description || '')).toLowerCase().replace(/[^a-z0-9 ]/g, ' '); return words.every(function (w) { return hay.indexOf(w) >= 0; }); })
      : rows;
    var head = '<div style="font-size:0.7rem;letter-spacing:0.08em;text-transform:uppercase;color:var(--text-dim);margin:0.6rem 0 0.25rem">Catalog parts for this item'
      + (words.length ? ' (' + hits.length + ' of ' + rows.length + ')' : ' (' + rows.length + (rows.length > 8 ? ' \u2014 scroll, or type to narrow' : '') + ')') + '</div>';
    if (!hits.length) return head + '<div style="font-size:0.8rem;color:var(--text-dim)">None of the ' + rows.length + ' catalog parts match what you typed.</div>';
    return head + '<div style="max-height:44vh;max-height:44dvh;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-right:0.25rem">' + hits.map(function (r) {
      var era = (typeof ERAS !== 'undefined' && ERAS[r._era]) || {};
      var src = era.label || r._tab || '';
      return '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;padding:0.3rem 0;border-bottom:1px solid var(--border)">'
        + '<div><b>' + _esc(String(r.description || r.itemNum || 'part').slice(0, 90)) + '</b>'
        + ' <span style="font-family:var(--font-mono);color:var(--accent2)">#' + _esc(r.itemNum) + '</span>'
        + (r.variation && !era.partsVarIsIndex ? ' <span style="color:var(--text-dim)">(' + _esc(r.variation) + ')</span>' : '')
        + '<div style="font-size:0.72rem;color:var(--text-dim)">' + _esc(src) + (src ? ' \u00b7 ' : '') + _catalogPartLinkHtml(r, item) + '</div>'
        + (typeof _checkNoteHtml === 'function' ? _checkNoteHtml(r.checkNote) : '') + '</div>'
        + '<button onclick="_maintPopWantCatalog(\'' + rrJsArg(r._era || '') + '\',\'' + rrJsArg(r.itemNum) + '\',\'' + rrJsArg(r.variation || '') + '\',\'' + rrJsArg(taskId || '') + '\')" ' + _btn('green', 'sm', 'flex-shrink:0') + '>+ Want it</button>'
        + '</div>';
    }).join('') + '</div>';
  }
  window._maintCatalogLaneHtml = _maintCatalogLaneHtml;
  // (re)draw the lane under the popup's typing box — called by _maintBinCheck on every keystroke
  function _maintCatalogLaneRender(taskId) {
    var el = document.getElementById('maint-pop-catalog'); if (!el) return;
    var tg = _target(); if (!tg.item) { el.innerHTML = ''; return; }
    var q = (document.getElementById('maint-pop-part') || {}).value || '';
    el.innerHTML = _maintCatalogLaneHtml(_maintPickerParts(tg, taskId).catalog, q, taskId, tg.item);
  }
  // v0.9.1899 (found in the v1898 live check; Brad "yes" to fixing it): a
  // Need-a-part opened before the parts catalogs finished loading drew an
  // empty lane and stayed empty until the user typed. The lookup index calls
  // this when the full catalog is ready (_buildAllErasLookupIndex, app-data.js)
  // — the lane redraws itself, keeping whatever is typed in the box.
  window._maintCatalogLaneRefresh = function () {
    var el = document.getElementById('maint-pop-catalog');
    if (el) _maintCatalogLaneRender(el.getAttribute('data-task') || '');
  };
  // "Attach to this job" / "Use it for this job": the SAME column-M writer
  window._maintPopAttach = async function (partId, taskId) {
    var ok = await _maintPartSetTask(partId, taskId);
    if (!ok) return;
    var pop = document.getElementById('maint-parts-pop'); if (pop) pop.remove();
    if (typeof showToast === 'function') showToast('✓ On the task — the card shows it');
  };
  function _maintPickerHtml(tg, taskId) {
    if (!taskId) return '';   // + Add a part (no job): nothing to attach to
    var pk = _maintPickerParts(tg, taskId);
    if (!pk.onHand.length && !pk.wanted.length) return '';
    var line = function (e, verb) {
      var p = e.part;
      return '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;padding:0.3rem 0;border-bottom:1px solid var(--border);font-size:0.8rem;color:var(--text)">'
        + '<div><b>' + _esc(p.description || p.partNum || 'part') + '</b>'
        + (p.partNum && p.description ? ' <span style="font-family:var(--font-mono);color:var(--accent2)">#' + _esc(p.partNum) + '</span>' : '')
        + (e.onTask ? ' <span style="color:var(--text-dim);font-size:0.72rem">(now on: ' + _esc(e.onTask) + ')</span>' : ' <span style="color:var(--text-dim);font-size:0.72rem">(not tied to a task)</span>')
        + '</div>'
        + '<button onclick="_maintPopAttach(\'' + rrJsArg(p.id) + '\',\'' + rrJsArg(taskId) + '\')" ' + _btn('green', 'sm', 'flex-shrink:0') + '>' + verb + '</button>'
        + '</div>';
    };
    return '<div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:0.9rem 1rem;margin-bottom:0.8rem">'
      + (pk.onHand.length ? '<div style="' + SECT + '">Already in your drawer for this item</div>' + pk.onHand.map(function (e) { return line(e, 'Use it for this job'); }).join('') : '')
      + (pk.wanted.length ? '<div style="' + SECT + (pk.onHand.length ? ';margin-top:0.6rem' : '') + '">Already on your Parts Needed list for this item</div>' + pk.wanted.map(function (e) { return line(e, 'Attach to this job'); }).join('') : '')
      + '</div>';
  }

  // ── the Need-a-part popup: pick a part you have or want, find a new one, your parts diagrams ──
  window._maintPartsPopup = function (taskId, taskName) {
    var tg = _target();
    if (!tg.item) return;
    var old = document.getElementById('maint-parts-pop'); if (old) old.remove();
    var IN = 'flex:1;min-width:150px;padding:0.45rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.82rem';
    var linkBtn = _btn('blue');
    // v0.9.1751: with no task the part is wanted for the UNIT (the bench folds
    // it onto the unit's one open task, or shows it as its own row).
    var closeJs = "document.getElementById('maint-parts-pop').remove()";
    // v0.9.1855 (Brad: "it brought up the need a part page but it was behind
    // the service page"): the task card sits at 100020; this popup sat at 9650,
    // UNDER it. One layer above the card, and the chooser it can open sits
    // above this (app-pages.js). tests/maint_layers_tests.js holds the order.
    var html = '<div id="maint-parts-pop" style="position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:100030;display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:2rem 1rem">'
      + _cardOpen(520)
      + _cardHead(_esc(taskName), 'Need a part', closeJs)
      // v0.9.1859 ([stated] Brad: "on this page, would like to be able to click
      // the parts diagram for it so we need that button here as well"): the
      // diagrams sit FIRST — under a 214-line catalog they were never seen.
      // v0.9.1898 ([stated] Brad: "the service manuals and parts diagrams need
      // to be a button that says parts diagrams, that pops up the service
      // manuals, the trainz diagram, and google search on a movable pop up"):
      // the box is ONE button now; the pop-up (_maintDiagramsOpen, below)
      // holds what the box held, beside this screen rather than inside it.
      + '<div style="margin-bottom:0.8rem"><button id="maint-dg-btn" onclick="_maintDiagramsOpen()" ' + _btn('blue', '', 'width:100%;font-weight:700') + '>Parts diagrams \u2192</button></div>'
      + _maintPickerHtml(tg, taskId)   // v0.9.1752: pick before you type
      + '<div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:0.9rem 1rem;margin-bottom:0.8rem">'
      +   '<div style="' + SECT + '">' + (taskId ? 'Something else? Find the part' : 'Find your part') + '</div>'
      // v0.9.1898 ([stated] Brad: "the bar with trainz and other hobby stores,
      // the search and +add button should be at the top of the screen above
      // the seach function"): the order row comes FIRST, above the typing box.
      +   '<div style="font-size:0.72rem;letter-spacing:0.08em;text-transform:uppercase;color:var(--text-dim);margin-bottom:0.35rem">Not in the bin? Order one</div>'
      +   _favRow(MAINT.PREF_DEALERS, 'maint-pop-dealer', 'Any dealer')
      +   '<div style="display:flex;gap:0.4rem;margin-top:0.5rem;flex-wrap:wrap">'
      +     '<button onclick="_maintPopSearch()" ' + linkBtn + '>Search →</button>'
      +     '<button onclick="_maintPopAddWanted(\'' + rrJsArg(taskId) + '\')" ' + _btnPrimary('padding:0.5rem 0.9rem;font-size:0.78rem') + '>+ Add to Parts Wanted</button>'
      +   '</div>'
      +   '<div style="font-size:0.7rem;color:var(--text-dim);margin:0.4rem 0 0.8rem">' + (taskId ? 'Added parts link to THIS task — the card shows when it\'s in the drawer.' : 'The part is wanted for this item — it shows on the bench, and on the item\'s card.') + '</div>'
      +   '<div style="display:flex;gap:0.4rem;flex-wrap:wrap">'
      +     '<input id="maint-pop-part" placeholder="part number / description" oninput="_maintBinCheck(\'' + rrJsArg(taskId) + '\')" style="' + IN + '">'
      +   '</div>'
      +   '<div id="maint-pop-bin" style="font-size:0.8rem;color:var(--text);margin:0.5rem 0 0.6rem;padding:0.45rem 0.6rem;background:var(--bg-card);border:1px dashed var(--border);border-radius:8px"><span style="color:var(--text-dim)">Checking your bin…</span></div>'
      +   '<div id="maint-pop-catalog" data-task="' + _esc(taskId || '') + '" style="font-size:0.8rem;color:var(--text);margin:0 0 0.6rem"></div>'   // v0.9.1756: the fourth lane — what the parts catalogs say fits this item (v0.9.1759: data-task lets the dealer pick redraw it)
      + '</div>'
      + '</div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
    // v0.9.2038 (C21): Back closes Need a part — the same as its ✕.
    try { if (window.rrDismissGuard) window.rrDismissGuard(document.getElementById('maint-parts-pop')); } catch (eG2) {}
    window._maintBinCheck(taskId);   // v0.9.1752: the bin's loose spares show at once; typing narrows them
    var pi = document.getElementById('maint-pop-part'); if (pi) pi.focus();
  };
  // ══ v0.9.1898: the Parts diagrams pop-up ══════════════════════════════════
  // [stated] Brad, 2026-10-08: "the service manuals and parts diagrams need to
  // be a button that says parts diagrams, that pops up the service manuals,
  // the trainz diagram, and google search on a movable pop up so you can
  // scroll up and down while still looking at the find your part screen. if
  // you hit the button, the manual pop up should go to the right screen side
  // and the find your part screen should move to the left side." Saved videos
  // stay out ("that stays only on the repair video section"). Approved with
  // it: a manual section's sheets scroll INSIDE this pop-up ("← All
  // diagrams" goes back), and a phone — too narrow for two side by side —
  // gets it full screen with "← Back to Find your part".
  // What it lists is _maintDiagramLinksHtml (the ONE builder the Maintenance
  // panel uses too), plus the saved diagrams that are not videos.
  var DG_ID = 'maint-diagrams-pop';
  var DG_SIDE_MIN_W = 900;   // narrower than this: full screen, not side by side
  var _dgObs = null;
  function _dgSideBySide() { return !window.IS_MOBILE_UA && (window.innerWidth || 0) >= DG_SIDE_MIN_W; }
  // the Need-a-part card back in the middle (side = false) or on the left half
  function _dgShiftPop(side) {
    var pop = document.getElementById('maint-parts-pop');
    if (pop) pop.style.right = side ? '50vw' : '0';
  }
  // 2026-11-07: the backdrop colour while the Parts diagrams pop-up is open —
  // ONE setting, RR_DIAGRAMS_DIM (config.js). The Need-a-part card's own
  // backdrop goes just as dark while the pop-up sits beside it, and back to its
  // usual 0.6 when the pop-up closes.
  var _DG_POP_DIM_USUAL = 'rgba(0,0,0,0.6)';
  var DG_DIM_ID = 'maint-dg-dim';
  function _dgDim() {
    var d = (typeof RR_DIAGRAMS_DIM === 'number' && RR_DIAGRAMS_DIM >= 0 && RR_DIAGRAMS_DIM <= 1) ? RR_DIAGRAMS_DIM : 0.6;
    return 'rgba(0,0,0,' + d + ')';
  }
  // on: Need-a-part's backdrop goes dark and, side by side, a FIXED dark layer
  // covers the right half under the pop-up (it never moves with a drag, and a
  // tap on it lands on it — never on the app's buttons underneath). off: both back.
  function _dgDimPop(on, side) {
    var pop = document.getElementById('maint-parts-pop');
    if (pop) pop.style.background = on ? _dgDim() : _DG_POP_DIM_USUAL;
    var old = document.getElementById(DG_DIM_ID);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    if (on && side) {
      var dim = document.createElement('div');
      dim.id = DG_DIM_ID;
      // just under the pop-up (100032), above Need-a-part (100030) — tests/maint_layers_tests.js holds the order
      dim.style.cssText = 'position:fixed;top:0;bottom:0;right:0;width:50vw;z-index:100031;background:' + _dgDim();
      document.body.appendChild(dim);
    }
  }
  function _dgSavedHtml(item) {
    var docs = _docCovers(item).filter(function (d) { return String(d.type || '') !== 'video'; });
    if (!docs.length) return '';
    return '<div style="' + SECT + '">My saved diagrams</div>'
      + docs.map(function (d) {
          return '<div style="padding:0.3rem 0;border-bottom:1px solid var(--border)"><a href="' + _esc(d.url) + '" target="_blank" rel="noopener" style="color:var(--accent2);font-weight:600;text-decoration:none">' + _esc(d.title || 'untitled') + '</a></div>';
        }).join('')
      + '<div style="height:0.9rem"></div>';
  }
  function _dgListHtml(item) {
    return (_dgSideBySide() ? '' : '<div style="margin-bottom:0.8rem"><button onclick="_maintDiagramsClose()" ' + _btnSecondary() + '>← Back to Find your part</button></div>')
      + _dgSavedHtml(item) + _maintDiagramLinksHtml(item, 'pop');
  }
  window._maintDiagramsClose = function () {
    var el = document.getElementById(DG_ID);
    if (el && el.parentNode) el.parentNode.removeChild(el);
    _dgShiftPop(false);
    _dgDimPop(false);
    if (_dgObs) { try { _dgObs.disconnect(); } catch (e) {} _dgObs = null; }
  };
  // back to the list from a section's sheets
  window._maintDiagramsList = function () {
    var body = document.getElementById('maint-dg-body'); var tg = _target();
    if (!body || !tg.item) return;
    body.innerHTML = _dgListHtml(tg.item);
    body.scrollTop = 0;
  };
  // a manual section's sheets, inside the pop-up (called by _smOpenViewer)
  function _dgShowSection(num, secName, kind, hits) {
    var body = document.getElementById('maint-dg-body');
    if (!body) return false;
    body.innerHTML = '<div style="margin-bottom:0.7rem"><button onclick="_maintDiagramsList()" ' + _btnSecondary() + '>← All diagrams</button></div>'
      + '<div class="rr-card-title" style="margin-bottom:0.2rem">' + _esc(secName) + ' — ' + _smSheetCount(hits) + '</div>'
      + (kind === 's' ? '<div style="font-size:0.75rem;color:var(--text-dim)">Lionel\'s closest similar item</div>' : '')
      + '<div style="font-size:0.75rem;color:var(--text-dim);margin:0.2rem 0 0.9rem">Scroll for every sheet. Tap a page to open the full scan in Google Drive and zoom in.</div>'
      + _smViewerBody({ sec: secName, hits: hits });
    body.scrollTop = 0;
    return true;
  }
  // drag the pop-up by its title bar (computer only; a phone's is full screen)
  function _dgDraggable(el, handle) {
    var sx = 0, sy = 0, ox = 0, oy = 0, on = false;
    handle.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || (e.target.closest && e.target.closest('button'))) return;
      on = true; sx = e.clientX; sy = e.clientY;
      var m = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(el.style.transform || '');
      ox = m ? +m[1] : 0; oy = m ? +m[2] : 0;
      try { handle.setPointerCapture(e.pointerId); } catch (eC) {}
      e.preventDefault();
    });
    // the wrapper is the right half of the window: it may go as far as the
    // left edge, and never so far that its title bar leaves the screen.
    // v0.9.2038 (C23): ONE clamp, used while dragging AND when the window
    // changes size (a resized browser, a rotated iPad) — the old position used
    // to stay where it was and could leave the pop-up off the screen.
    var place = function (dx, dy) {
      var w = window.innerWidth || 0, h = window.innerHeight || 0;
      dx = Math.max(-w * 0.5, Math.min(w * 0.4, dx));
      dy = Math.max(-h * 0.05, Math.min(h * 0.8, dy));
      el.style.transform = 'translate(' + Math.round(dx) + 'px,' + Math.round(dy) + 'px)';
    };
    handle.addEventListener('pointermove', function (e) {
      if (!on) return;
      place(ox + e.clientX - sx, oy + e.clientY - sy);
    });
    var onResize = function () {
      if (!document.body.contains(el)) { window.removeEventListener('resize', onResize); return; }
      if (!_dgSideBySide()) { el.style.transform = ''; return; }   // too narrow to sit beside — back in place
      var m2 = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(el.style.transform || '');
      if (m2) place(+m2[1], +m2[2]);
    };
    window.addEventListener('resize', onResize);
    var stop = function () { on = false; };
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
  }
  window._maintDiagramsOpen = function () {
    var tg = _target();
    if (!tg.item || !document.getElementById('maint-parts-pop')) return;
    // v0.9.2038 (C22): pressed again while it is open → back to its list, not
    // closed-and-rebuilt (the rebuild took the pop-up off the Back list).
    if (document.getElementById(DG_ID)) { window._maintDiagramsList(); return; }
    window._maintDiagramsClose();
    var side = _dgSideBySide();
    var el = document.createElement('div');
    el.id = DG_ID;
    // above the Need-a-part card (100030), under the parts chooser (100035)
    // and the app's confirm boxes — tests/maint_layers_tests.js holds the order
    el.style.cssText = 'position:fixed;top:0;bottom:0;right:0;z-index:100032;display:flex;align-items:flex-start;justify-content:center;padding:2rem 1rem;'
      // 2026-11-07: the screen behind goes much darker (RR_DIAGRAMS_DIM). Side by
      // side, this wrapper MOVES when the card is dragged, so the right half's
      // dark layer is a separate, fixed one (_dgDimPop) — never on the wrapper.
      + (side ? 'width:50vw;box-sizing:border-box;pointer-events:none' : 'left:0;background:' + _dgDim());
    // 2026-10-30 ([stated] Brad "yes"): padding sat OUTSIDE the widths (the
    // app's global border-box reset has never applied — app.css note): the
    // right-half wrapper (50vw + its 2 x 1rem) reached 32 px past the middle,
    // so the card crossed into Need-a-part's half. border-box on the wrapper
    // (and on the card, for its own padding) keeps it inside its half.
    el.innerHTML = _cardOpen(600).replace('class="rr-card maint-card"', 'class="rr-card rr-card-flex maint-card" id="maint-dg-card"').replace('margin-bottom:2rem', 'margin-bottom:0;pointer-events:auto;box-sizing:border-box')
      + '<div id="maint-dg-head" style="' + (side ? 'cursor:move;touch-action:none;' : '') + '">'
      +   _cardHead(_esc((typeof rrNumLabel === 'function' ? rrNumLabel(String(tg.item.itemNum || ''), tg.item) : 'No. ' + (String(tg.item.itemNum || '')))), 'Parts diagrams', '_maintDiagramsClose()')
      + '</div>'
      + '<div id="maint-dg-body" style="flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-right:0.25rem">' + _dgListHtml(tg.item) + '</div>'
      + '</div>';
    document.body.appendChild(el);
    // the WRAPPER moves (it carries no zoom), so the card follows the pointer 1:1
    if (side) _dgDraggable(el, document.getElementById('maint-dg-head'));
    _dgShiftPop(side);
    _dgDimPop(true, side);
    // a stray tap never closes it; device Back does, through the SAME close as the ✕
    try { if (window.rrDismissGuard) window.rrDismissGuard(el, window._maintDiagramsClose); } catch (eG) {}
    // the two leave together: Need-a-part gone (✕, a part added…) → this goes;
    // this gone by any route → Need-a-part comes back to the middle
    try {
      _dgObs = new MutationObserver(function () {
        var mine = document.getElementById(DG_ID), pop = document.getElementById('maint-parts-pop');
        if (!pop && mine) { window._maintDiagramsClose(); return; }
        if (!mine) { _dgShiftPop(false); _dgDimPop(false); if (_dgObs) { try { _dgObs.disconnect(); } catch (e) {} _dgObs = null; } }
      });
      _dgObs.observe(document.body, { childList: true });
    } catch (eO) {}
  };
  window._maintPopSearch = function () {
    var tg = _target();
    if (!tg.item) return;
    var dealer = (document.getElementById('maint-pop-dealer') || {}).value || '';
    var part = (document.getElementById('maint-pop-part') || {}).value || '';
    window.open(_partsUrl(dealer, tg.item, part.trim()), '_blank');
  };
  window._maintPopAddWanted = async function (taskId) {
    var tg = _target();
    if (!tg.item) return;
    var box = document.getElementById('maint-pop-part');
    var txt = box ? String(box.value || '').trim() : '';
    if (!txt) { if (typeof showToast === 'function') showToast('Type the part (number or description) first.', 3000, true); return; }
    try {
      if (typeof _ensurePartsTab === 'function') await _ensurePartsTab();
      if (typeof _ensurePartsLifecycleCols === 'function') await _ensurePartsLifecycleCols();
      var _t = function (v) { v = String(v || ''); return v && v.charAt(0) !== "'" ? "'" + v : v; };
      var split = _partsSplitTyped(txt);   // v0.9.1856: the number comes out of the typed line (one rule, app-pages.js)
      var fields = { description: split.description, partNum: split.partNum, forItem: String(tg.item.itemNum || ''), forInv: tg.invId || '',
                     notes: taskId ? 'for Workbench task' : 'from the Workbench', status: 'wanted', taskId: taskId || '' };
      await _maintPopSaveWanted(fields, taskId, function () { window._maintPopAddWanted(taskId); });
    } catch (e) { if (typeof showToast === 'function') showToast(rrSaveError(e, 'the part'), 4000, true); }
  };
  // v0.9.1756: the ONE save path behind the popup's typed box AND the catalog
  // lane's "+ Want it" — the duplicate check, the one appender, the refresh.
  // `retry` re-runs the caller after "Add it anyway".
  // v0.9.2038 (A1): one save at a time — a double tap on "+ Add to Parts Wanted"
  // or "+ Want it" wrote the part twice (the duplicate check reads the list the
  // first write had not reached yet).
  async function _maintPopSaveWanted(fields, taskId, retry) {
    if (_busy.saveWanted) return false;
    _busy.saveWanted = true;
    try {
      var tg = _target();
      // v0.9.1753 (Brad: no duplicates): already on the list for this unit → offer it, don't add it twice
      var dup = (typeof _partsFindDup === 'function') ? _partsFindDup(fields) : null;
      if (dup && !window._partsAddAnyway) {
        var pc = window.PARTS_COPY || {};
        if (taskId && (dup.taskId || '') === taskId) { if (typeof showToast === 'function') showToast(pc.dupOnJob || 'That part is already on this job.', 3500); return false; }
        var opts = [];
        if (taskId) opts.push({ label: pc.dupAttach || 'Attach it to this job', primary: true, run: function () { window._maintPopAttach(dup.id, taskId); } });
        else opts.push({ label: pc.dupOpen || 'Open that one', primary: true, run: function () { var pop0 = document.getElementById('maint-parts-pop'); if (pop0) pop0.remove(); if (typeof showAddPartModal === 'function') showAddPartModal(dup.id); } });
        opts.push({ label: pc.dupAddAnyway || 'Add it anyway', run: function () { window._partsAddAnyway = true; if (typeof retry === 'function') retry(); } });
        _partsChooser(pc.dupTitle || 'Already on your list', _esc(dup.description || dup.partNum) + ' \u2014 ' + _esc(rrPartWord(dup)) + ((typeof _partsTaskLabel === 'function' && _partsTaskLabel(dup)) ? ', ' + _esc(_partsTaskLabel(dup)) : ''), opts);
        return false;
      }
      window._partsAddAnyway = false;
      await _partsAppendRow(fields);   // v0.9.1753: the one appender (app-pages.js)
      if (typeof buildPartsPage === 'function') await buildPartsPage();
      var pop = document.getElementById('maint-parts-pop'); if (pop) pop.remove();
      _maintRenderTasks(); _wbBadge();
      if (typeof showToast === 'function') showToast(taskId ? '✓ Added to Parts Wanted — linked to this task' : '✓ Added to Parts Wanted for ' + (typeof rrNumLabel === 'function' ? rrNumLabel(String(tg.item && tg.item.itemNum || ''), tg.item) : 'No. ' + (String(tg.item && tg.item.itemNum || ''))));
      return true;
    } finally { delete _busy.saveWanted; }
  }
  // v0.9.1756: "+ Want it" on a catalog line — the catalog's own number and
  // description go on the list (nothing re-typed), the note says which
  // catalog. v0.9.1759 (Brad): the sweep-day price and the catalog's own link
  // are no longer written into the note either.
  window._maintPopWantCatalog = async function (era, partNum, variation, taskId) {
    var tg = _target();
    if (!tg.item) return;
    var row = _maintPickerParts(tg, taskId).catalog.find(function (r) { return String(r._era || '') === String(era || '') && String(r.itemNum) === String(partNum) && String(r.variation || '') === String(variation || ''); });
    if (!row) { if (typeof showToast === 'function') showToast('That catalog line is gone — reopen the popup.', 3000, true); return; }
    try {
      if (typeof _ensurePartsTab === 'function') await _ensurePartsTab();
      if (typeof _ensurePartsLifecycleCols === 'function') await _ensurePartsLifecycleCols();
      var src = (typeof ERAS !== 'undefined' && ERAS[row._era] && ERAS[row._era].label) || row._tab || 'catalog';
      var note = 'from the ' + src + ' catalog';
      var fields = { description: String(row.description || ''), partNum: String(row.itemNum || ''), forItem: String(tg.item.itemNum || ''), forInv: tg.invId || '',
                     notes: note, status: 'wanted', taskId: taskId || '' };
      await _maintPopSaveWanted(fields, taskId, function () { window._maintPopWantCatalog(era, partNum, variation, taskId); });
    } catch (e) { if (typeof showToast === 'function') showToast(rrSaveError(e, 'the part'), 4000, true); }
  };

  // ════════════════════════════════════════════════════════════════
  //  PHASE 4 (v0.9.1667): THE PARTS BIN — parts you own that belong to
  //  no item yet (the ten e-units from the show table). Personal tab
  //  "Parts Bin" (reserved in app-data.js the same commit). Using one
  //  on a task decrements the bin and writes a Parts Needed row in the
  //  BOUGHT state linked to the task — the phase-2 lifecycle takes it
  //  from there.
  // ════════════════════════════════════════════════════════════════
  var BIN_TAB = (typeof rrFeatureTab === 'function' ? rrFeatureTab : String)('Parts Bin');   // v0.9.1861: registered where it is born (config.js RR_FEATURE_TABS); String when config.js is not loaded (a test sandbox)
  async function _ensureBinTab() {
    try {
      // v0.9.2038 (A10): through _withTokenRetry — a lapsed sign-in is renewed
      // and tried again, instead of reading as "could not reach your sheet".
      var meta = await (await _withTokenRetry(function () { return fetch('https://sheets.googleapis.com/v4/spreadsheets/' + state.personalSheetId + '?fields=sheets.properties',
        { headers: { Authorization: 'Bearer ' + accessToken } }); })).json();
      // v0.9.1675: a FAILED read (expired token → {error}, no sheets) is
      // not "the tab is missing". Bail; never try to create on a guess —
      // the header write that followed used to land in the offline outbox
      // as a phantom "1 change has not saved".
      if (!meta || !Array.isArray(meta.sheets)) return false;
      if (meta.sheets.some(function (sh) { return sh.properties && sh.properties.title === BIN_TAB; })) return true;
      await _withTokenRetry(function () { return fetch('https://sheets.googleapis.com/v4/spreadsheets/' + state.personalSheetId + ':batchUpdate', {
        method: 'POST', headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests: [{ addSheet: { properties: { title: BIN_TAB, tabColor: { red: 0.55, green: 0.35, blue: 0.15 } } } }] })
      }); });
      await sheetsUpdate(state.personalSheetId, BIN_TAB + '!A1:M1',
        [['Bin ID', 'Part Number', 'Description', 'Quantity', 'Where Acquired', 'Date Acquired', 'Price Paid', 'Photo Link', 'Topics', 'For Sale', 'Asking Price', 'Notes', 'Date Added']]);
      return true;
    } catch (e) { console.warn('[Bin] ensure failed', e && e.message); return false; }
  }
  async function _loadBin() {
    try {
      if (!(await _ensureBinTab())) { _readFailed.bin = true; return false; }
      var res = await sheetsGet(state.personalSheetId, BIN_TAB + '!A2:M');
      state.partsBin = (res.values || []).map(function (r, i) {
        var g = function (j) { return (r[j] != null) ? String(r[j]) : ''; };
        return { row: i + 2, id: g(0), partNum: g(1), desc: g(2), qty: parseInt(g(3), 10) || 0, where: g(4), dateAcq: _isoDate(g(5)),
                 price: g(6), photo: g(7), topics: g(8), forSale: /^(yes|true|1)$/i.test(g(9)), asking: g(10), notes: g(11), date: _isoDate(g(12)) };
      }).filter(function (b) { return b.id; });
      _readFailed.bin = false;
      return true;
    } catch (e) { console.warn('[Bin] read failed', e && e.message); _readFailed.bin = true; return false; }   // v0.9.2038 (A10): keep what was loaded
  }
  function _binSearch(text) {
    var q = String(text || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 2; });
    return (state.partsBin || []).filter(function (b) {
      if (b.qty <= 0) return false;
      var hay = (b.partNum + ' ' + b.desc + ' ' + b.topics).toLowerCase();
      return q.length && q.some(function (w) { return hay.indexOf(w) >= 0; });
    });
  }

  window._maintBinForm = function (existing) {
    var old = document.getElementById('bin-form'); if (old) old.remove();
    existing = existing || {};
    var IN = 'width:100%;box-sizing:border-box;padding:0.5rem 0.65rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.88rem;margin-bottom:0.6rem';
    var html = '<div id="bin-form" style="position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9700;display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:2rem 1rem">'
      + _cardOpen(480)
      + _cardHead('Parts Bin', (existing.id ? 'Edit bin part' : 'Add to the Parts Bin'), "document.getElementById('bin-form').remove()")
      + '<label style="' + LB + '">Description *</label><input id="binf-desc" type="text" value="' + _esc(existing.desc || '') + '" placeholder="e.g. postwar 3-position e-unit" style="' + IN + '">'
      + '<label style="' + LB + '">Part number (if known)</label><input id="binf-num" type="text" value="' + _esc(existing.partNum || '') + '" style="' + IN + ';font-family:var(--font-mono)">'
      + '<div style="display:flex;gap:0.6rem"><div style="flex:1"><label style="' + LB + '">Quantity *</label><input id="binf-qty" type="number" min="0" value="' + _esc(String(existing.qty != null ? existing.qty : 1)) + '" style="' + IN + '"></div>'
      + '<div style="flex:1"><label style="' + LB + '">Price paid (total)</label><input id="binf-price" type="text" value="' + _esc(existing.price || '') + '" placeholder="e.g. 40" style="' + IN + '"></div></div>'
      + '<div style="display:flex;gap:0.6rem"><div style="flex:2"><label style="' + LB + '">Where acquired</label><input id="binf-where" type="text" value="' + _esc(existing.where || '') + '" placeholder="e.g. York show, table 41" style="' + IN + '"></div>'
      + '<div style="flex:1"><label style="' + LB + '">Date</label><input id="binf-date" type="date" value="' + _esc(existing.dateAcq || '') + '" style="' + IN + '"></div></div>'
      + '<label style="' + LB + '">Topics (e.g. e-unit, traction tire)</label><input id="binf-topics" type="text" value="' + _esc(existing.topics || '') + '" style="' + IN + '">'
      + '<label style="' + LB + '">Notes</label><input id="binf-notes" type="text" value="' + _esc(existing.notes || '') + '" style="' + IN + '">'
      + '<div style="display:flex;gap:0.6rem;align-items:center;margin-bottom:0.6rem"><label style="display:flex;align-items:center;gap:0.35rem;font-size:0.85rem;color:var(--text)"><input id="binf-sale" type="checkbox" ' + (existing.forSale ? 'checked' : '') + '> For sale</label>'
      + '<input id="binf-asking" type="text" value="' + _esc(existing.asking || '') + '" placeholder="asking price" style="' + IN + ';margin:0;flex:1"></div>'
      + (existing.id ? '' : '<label style="' + LB + '">Photo (optional — the baggie IS the record)</label><input id="binf-photo" type="file" accept="image/*" style="margin-bottom:0.35rem;font-size:0.8rem;color:var(--text)"><div style="margin-bottom:0.7rem">' + rrPasteBtn('binf-photo') + '</div>')   // 2026-11-01: + Paste
      + _cardFoot('<button onclick="document.getElementById(\'bin-form\').remove()" ' + _btnCancel() + '>Cancel</button>'
      + '<button id="binf-save" ' + _btnSave() + '>' + (existing.id ? 'Save' : 'Add to bin') + '</button>')
      + '</div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
    if (window.BackStack && BackStack.wire) BackStack.wire(document.getElementById('bin-form'));
    document.getElementById('binf-save').onclick = async function () {
      var g = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
      var desc = g('binf-desc'), num = g('binf-num'), qty = parseInt(g('binf-qty'), 10);
      if (!desc && !num) { if (typeof showToast === 'function') showToast('Describe the part (or give its number).', 3000, true); return; }
      if (isNaN(qty) || qty < 0) { if (typeof showToast === 'function') showToast('Quantity needs a number.', 3000, true); return; }
      var btn = this; btn.disabled = true; btn.textContent = 'Saving…';
      try {
        if (!(await _ensureBinTab())) throw new Error('bin tab unavailable');
        var _t = function (v) { v = String(v || ''); return v && v.charAt(0) !== "'" ? "'" + v : v; };
        var photo = existing.photo || '';
        var pf = document.getElementById('binf-photo');
        if (pf && pf.files && pf.files[0]) {
          await driveEnsureSetup();
          var folder = await driveFindOrCreateFolder('Parts', driveCache.photosId);
          var up = await driveUploadPhoto(pf.files[0], 'bin-' + Date.now() + '.jpg', folder);
          if (up && up.id) photo = 'https://drive.google.com/file/d/' + up.id + '/view';
          else rrPhotoMissed(new Error('no file id came back'), 'parts bin photo');   // v0.9.2048 (C17)
        }
        var sale = document.getElementById('binf-sale'); var forSale = sale && sale.checked ? 'Yes' : '';
        // v0.9.2038 (A5): the typed words (description, where, topics, notes) go up as text; prices stay numbers
        var row = [_t(existing.id || ('bin-' + Date.now())), _t(num), rrSheetText(desc), String(qty), rrSheetText(g('binf-where')), _t(g('binf-date')), g('binf-price'), photo, rrSheetText(g('binf-topics')), forSale, g('binf-asking'), rrSheetText(g('binf-notes')), _t(existing.date || rrToday())];
        if (existing.id) {
          if (!(await rrVerifiedRowUpdate(state.personalSheetId, BIN_TAB, existing.row, BIN_TAB + '!A' + existing.row + ':M' + existing.row, [row], { num: existing.id }, 'Parts Bin'))) { btn.disabled = false; btn.textContent = 'Save changes'; return; }
        } else {
          await sheetsAppend(state.personalSheetId, BIN_TAB + '!A:M', [row]);
        }
        await _loadBin();
        var f = document.getElementById('bin-form'); if (f) f.remove();
        _binBuild();
        if (typeof showToast === 'function') showToast('✓ Parts Bin updated');
      } catch (e) {
        btn.disabled = false; btn.textContent = existing.id ? 'Save changes' : 'Add to bin';
        if (typeof showToast === 'function') showToast(rrSaveError(e, 'your change'), 4000, true);
      }
    };
    var first = document.getElementById('binf-desc'); if (first) first.focus();
  };
  window._maintBinEdit = function (id) {
    var b = (state.partsBin || []).find(function (x) { return x.id === id; });
    if (b) window._maintBinForm(b);
  };
  window._maintBinQty = function (id, delta) {
    return _once('bin:' + id, async function () {   // v0.9.2038 (A1): one change to this bin part at a time
      var b = (state.partsBin || []).find(function (x) { return x.id === id; });
      if (!b) return;
      var q = Math.max(0, (b.qty || 0) + delta);
      try {
        if (!(await rrVerifiedRowUpdate(state.personalSheetId, BIN_TAB, b.row, BIN_TAB + '!D' + b.row, [[String(q)]], { num: b.id }, 'Parts Bin'))) return;
        b.qty = q; _binBuild();
      } catch (e) { if (typeof showToast === 'function') showToast('Could not update the quantity', 3500, true); }
    });
  };
  window._maintBinRemove = async function (id) {
    var b = (state.partsBin || []).find(function (x) { return x.id === id; });
    if (!b) return;
    if (!(await appConfirm('Remove \u201c' + rrEsc(b.desc || b.partNum) + '\u201d from your Parts Bin?', { title: 'Remove from Parts Bin', ok: 'Remove', danger: true }))) return;
    try {
      if (typeof rrRemoveRowConfirmed === 'function') {
        if (!(await rrRemoveRowConfirmed(state.personalSheetId, BIN_TAB, b.row, BIN_TAB + '!A' + b.row + ':M' + b.row, [['', '', '', '', '', '', '', '', '', '', '', '', '']], { num: b.id }, 'Parts Bin'))) return;
      } else {
        if (!(await rrVerifiedRowUpdate(state.personalSheetId, BIN_TAB, b.row, BIN_TAB + '!A' + b.row + ':M' + b.row, [['', '', '', '', '', '', '', '', '', '', '', '', '']], { num: b.id }, 'Parts Bin'))) return;
      }
      await _loadBin(); _binBuild();
    } catch (e) { if (typeof showToast === 'function') showToast('Could not remove it', 3500, true); }
  };

  // ── v0.9.1691: PARTS FOR SALE on the For Sale page (Piece 5 / Piece 6) ──
  // Brad, 2026-09-06: a separate section under the item list (items keep
  // their share cards and sale sheets untouched), only when the bin has a
  // part flagged for sale, owner+beta gate like the rest of the suite.
  // Mark sold writes ONE Sold row (the same _buildSoldRow every sale path
  // uses, "Part from Parts Bin" in the notes so Sold Items can tell it from
  // a train), then takes one off the bin — the sale is recorded FIRST, so a
  // bin write that fails can never lose the sale (the v1289 rule).
  var FS_PART_NOTE = 'Part from Parts Bin';
  function _fsPartsHost() {
    var page = document.getElementById('page-forsale');
    if (!page) return null;
    var host = document.getElementById('forsale-parts');
    if (!host) {
      host = document.createElement('div');
      host.id = 'forsale-parts';
      host.style.marginTop = '1rem';
      var after = document.getElementById('forsale-table-wrap');
      if (after && after.parentNode === page) page.insertBefore(host, after.nextSibling);
      else page.appendChild(host);
    }
    return host;
  }
  function _fsPartsList() {
    return (state.partsBin || []).filter(function (b) { return b.forSale && b.qty > 0; });
  }
  window._maintRenderFsParts = function () {
    var host = _fsPartsHost();
    if (!host) return;
    if (!_isOwner()) { host.innerHTML = ''; return; }
    if (!state.partsBin) { _loadBin().then(function (ok) { if (ok) window._maintRenderFsParts(); }); return; }   // v0.9.2038: a failed read stops here (it used to ask again forever)
    var list = _fsPartsList();
    if (!list.length) { host.innerHTML = ''; return; }
    var cur = (typeof _currencySymbol === 'function') ? _currencySymbol() : '$';
    var total = list.reduce(function (s, b) { return s + (parseFloat(b.asking) || 0) * (b.qty || 1); }, 0);
    var money = function (v) { var n = parseFloat(v); return isFinite(n) && n > 0 ? cur + n.toLocaleString() : '\u2014'; };
    var btn = function (fn, id, label, tone) {
      var t = tone === 'green' ? 'var(--green)' : 'var(--border)';
      var c = tone === 'green' ? 'var(--green)' : 'var(--text-dim)';
      return '<button onclick="event.stopPropagation();' + fn + '(\'' + rrJsArg(id) + '\')" style="padding:0.2rem 0.45rem;border-radius:5px;font-size:0.7rem;cursor:pointer;border:1px solid ' + t + ';background:var(--surface2);color:' + c + ';font-family:var(--font-body);margin-right:0.3rem">' + label + '</button>';
    };
    var rows = list.map(function (b) {
      var photo = b.photo ? ' <a href="' + _esc(b.photo) + '" target="_blank" rel="noopener" style="font-size:0.72rem;color:var(--accent2);text-decoration:none">Photo</a>' : '';
      return '<tr>'
        + '<td><span style="font-family:var(--font-head);color:var(--t-accent)">' + _esc(b.partNum || '\u2014') + '</span>' + photo + '</td>'
        + '<td style="white-space:normal">' + _esc(b.desc || '') + (b.where ? '<div style="font-size:0.72rem;color:var(--text-dim)">from ' + _esc(b.where) + '</div>' : '') + '</td>'
        + '<td>' + b.qty + '</td>'
        + '<td class="market-val" style="color:var(--forsale)">' + money(b.asking) + '</td>'
        + '<td class="text-dim">' + money(b.price) + '</td>'
        + '<td style="white-space:nowrap">' + btn('_maintFsPartSold', b.id, 'Sold', 'green') + btn('_maintFsPartUnlist', b.id, 'Not for sale') + btn('_maintFsPartEdit', b.id, 'Edit') + '</td>'
        + '</tr>';
    }).join('');
    host.innerHTML =
      '<div class="page-title" style="display:flex;align-items:baseline;gap:0.6rem;margin:0.4rem 0 0.5rem;font-size:1.05rem">Parts for sale'
      + '<span style="font-size:0.85rem;color:var(--text-dim);font-weight:400">' + list.length + (list.length === 1 ? ' part' : ' parts') + (total > 0 ? ' \u00b7 ' + cur + Math.round(total).toLocaleString() + ' asking' : '') + '</span></div>'
      + '<div class="table-wrap" style="max-height:40vh;max-height:40dvh;overflow-y:auto"><table class="item-table"><thead><tr>'
      + '<th style="width:12%">Part #</th><th style="width:48%">Description</th><th>Qty</th><th>Asking</th><th>Paid</th><th style="white-space:nowrap">Actions</th></tr></thead>'
      + '<tbody>' + rows + '</tbody></table></div>';
  };
  window._maintFsPartEdit = function (id) {
    var b = (state.partsBin || []).find(function (x) { return x.id === id; });
    if (b) window._maintBinForm(b);
  };
  window._maintFsPartUnlist = async function (id) {
    var b = (state.partsBin || []).find(function (x) { return x.id === id; });
    if (!b) return;
    try {
      if (!(await rrVerifiedRowUpdate(state.personalSheetId, BIN_TAB, b.row, BIN_TAB + '!J' + b.row, [['']], { num: b.id }, 'Parts Bin'))) return;
      b.forSale = false;
      window._maintRenderFsParts();
      if (typeof showToast === 'function') showToast('Taken off the For Sale list \u2014 it is still in your bin.', 2500);
    } catch (e) { if (typeof showToast === 'function') showToast('Could not update the part', 3500, true); }
  };
  var _fsPartBusy = false;   // rule #5: one sale at a time
  window._maintFsPartSold = async function (id) {
    var b = (state.partsBin || []).find(function (x) { return x.id === id; });
    if (!b || _fsPartBusy) return;
    var cur = (typeof _currencySymbol === 'function') ? _currencySymbol() : '$';
    // v0.9.1944: the same Record sale box as every other sale — price, who,
    // where, when, notes (app-pages.js rrSaleDetailsDialog). The Sold row's
    // notes still START with FS_PART_NOTE: that is how a part sale is known.
    var _det = (typeof rrSaleDetailsDialog === 'function')
      ? await rrSaleDetailsDialog({ subtitle: (b.partNum ? b.partNum + ' \u2014 ' : '') + (b.desc || ''), price: b.asking || '', priceHint: true, notes: b.notes || '' })
      : null;
    if (!_det) return;
    var price = String(_det.price || '').trim() || String(b.asking || '').trim();
    _fsPartBusy = true;
    try {
      var today = _det.dateSold || rrToday();
      var note = FS_PART_NOTE + (b.desc ? ' \u2014 ' + b.desc : '') + (_det.notes ? '; ' + _det.notes : '') + (b.photo ? '; photo ' + b.photo : '');
      // 1 — the sale, first and unconditionally
      var soldRow = _buildSoldRow({ itemNum: b.partNum || 'PART', variation: '', copy: '1', pricePaid: b.price || '', salePrice: price, dateSold: today,
                                    notes: note, inventoryId: '', manufacturer: '', soldTo: _det.soldTo, soldAt: _det.soldAt,
                                    src: { description: b.desc || '', datePurchased: b.dateAcq || '' } });
      var apRow = (await sheetsAppend(state.personalSheetId, 'Sold!A:' + soldEndCol(), [soldRow])) || 0;
      var k = (typeof _newSoldKey === 'function') ? _newSoldKey() : ('sold-opt-' + Date.now());
      state.soldData = state.soldData || {};
      state.soldData[k] = { row: apRow, key: k, itemNum: b.partNum || 'PART', variation: '', priceItem: b.price || '', salePrice: price, dateSold: today,
                            notes: note, photoItem: '', description: b.desc || '', datePurchased: b.dateAcq || '', inventoryId: '', manufacturer: '',
                            soldTo: _det.soldTo || '', soldAt: _det.soldAt || '' };
      // 2 — then the bin: one fewer, gone at zero
      var q = Math.max(0, (b.qty || 0) - 1);
      var ok;
      if (q === 0 && typeof rrRemoveRowConfirmed === 'function') {
        ok = await rrRemoveRowConfirmed(state.personalSheetId, BIN_TAB, b.row, BIN_TAB + '!A' + b.row + ':M' + b.row, [['', '', '', '', '', '', '', '', '', '', '', '', '']], { num: b.id }, 'Parts Bin');
      } else {
        ok = await rrVerifiedRowUpdate(state.personalSheetId, BIN_TAB, b.row, BIN_TAB + '!D' + b.row, [[String(q)]], { num: b.id }, 'Parts Bin');
      }
      if (ok) { b.qty = q; await _loadBin(); }
      if (typeof showToast === 'function') showToast(ok ? 'Sold \u2014 recorded in Sold Items' + (q === 0 ? ' and cleared from the bin.' : '; ' + q + ' left in the bin.') : 'The sale is recorded, but the bin count did not update \u2014 check the Parts Bin.', 3500, !ok);
      window._maintRenderFsParts();
      if (_binVisible()) _binBuild();
      if (typeof updateNavBadges === 'function') updateNavBadges();
    } catch (e) {
      if (typeof showToast === 'function') showToast('The sale did not reach the sheet \u2014 check the connection and try again.', 4000, true);
    } finally { _fsPartBusy = false; }
  };

  // use one from the bin on a task: a BOUGHT Parts Needed row linked to the task, then one fewer in the bin.
  // v0.9.2038 (Workbench check 2026-10-28, A3): the part is RECORDED FIRST and
  // the bin counts down only after that landed — the For Sale "Sold" way round.
  // It used to take one out of the bin first: a failed record then left the bin
  // one short with the part on no list at all. If the count-down is the step
  // that fails, the part is still recorded and the toast says to check the bin.
  // (A1: one change per bin part at a time — key 'bin:' + its id.)
  window._maintBinUse = function (binId, taskId) {
    return _once('bin:' + binId, function () { return _maintBinUseRun(binId, taskId); });
  };
  async function _binCountDown(b) {
    var q = Math.max(0, b.qty - 1);
    try {
      if (!(await rrVerifiedRowUpdate(state.personalSheetId, BIN_TAB, b.row, BIN_TAB + '!D' + b.row, [[String(q)]], { num: b.id }, 'Parts Bin'))) return false;
      b.qty = q;
      return true;
    } catch (e) { console.warn('[Bin] count-down failed', e && e.message); return false; }
  }
  var BIN_COUNT_MISSED = 'The part is recorded, but your Parts Bin still counts it \u2014 take one off there with \u2212.';
  async function _maintBinUseRun(binId, taskId) {
    var b = (state.partsBin || []).find(function (x) { return x.id === binId; });
    var tg = _target();
    if (!b || !tg.item) return;
    if (!(b.qty > 0)) { if (typeof showToast === 'function') showToast('None of those left in your bin.', 3000, true); return; }
    try {
      var today = rrToday();
      var fields = { description: b.desc, partNum: b.partNum, forItem: String(tg.item.itemNum || ''), forInv: tg.invId || '', photo: b.photo || '',
                     notes: 'from Parts Bin' + (b.where ? ' (' + b.where + ')' : ''), dateAdded: today, status: 'bought', dateBought: b.dateAcq || today, price: b.price || '', taskId: taskId || '' };
      // v0.9.1753 (Brad: no duplicates): a WANTED row for this same part and unit is fulfilled from the bin — it turns bought, no second row
      var dup = (typeof _partsFindDup === 'function') ? _partsFindDup(fields) : null;
      if (dup && rrPartStillNeeded(dup) && typeof markPartBought === 'function') {   // 2026-10-31: wanted or ordered
        if (!(await markPartBought(dup.id))) return;   // not recorded → the bin is not touched (the user has been told)
        if (taskId && (dup.taskId || '') !== taskId) await _maintPartSetTask(dup.id, taskId);
      } else {
        await _partsAppendRow(fields);   // the one appender (app-pages.js); a throw lands in the catch — the bin is not touched
      }
      var counted = await _binCountDown(b);
      if (typeof buildPartsPage === 'function') await buildPartsPage();
      var pop = document.getElementById('maint-parts-pop'); if (pop) pop.remove();
      _maintRenderTasks(); _wbBadge();
      if (typeof showToast === 'function') {
        if (!counted) showToast(BIN_COUNT_MISSED, 6000, true);
        else showToast(taskId ? '✓ Pulled one from the bin — it’s on the task, ready to install' : '✓ Pulled one from the bin — it’s spoken for this item, ready to install');
      }
    } catch (e) { if (typeof showToast === 'function') showToast(rrSaveError(e, 'the bin part'), 4000, true); }
  }
  window._maintBinCheck = function (taskId) {
    var el = document.getElementById('maint-pop-bin'); if (!el) return;
    var q = (document.getElementById('maint-pop-part') || {}).value || '';
    var render = function () {
      // v0.9.1752: with nothing typed the whole bin shows (loose spares you
      // could use right now, up to 8); typing narrows it as before.
      var all = (state.partsBin || []).filter(function (b) { return b.qty > 0; });
      var hits = q.trim() ? _binSearch(q) : all.slice(0, 8);
      if (!q.trim() && !all.length) { el.innerHTML = '<span style="color:var(--text-dim)">Your Parts Bin is empty — type a part number or description to add one to the wanted list, or order one above.</span>'; return; }
      if (!hits.length) { el.innerHTML = '<span style="color:var(--text-dim)">Nothing matching in your bin — order one above.</span>'; return; }
      el.innerHTML = (q.trim() ? '' : '<div style="font-size:0.7rem;letter-spacing:0.08em;text-transform:uppercase;color:var(--text-dim);margin-bottom:0.25rem">Loose spares in your bin' + (all.length > 8 ? ' (first 8 — type to narrow)' : '') + '</div>')
        + hits.map(function (b) {
        return '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;padding:0.3rem 0;border-bottom:1px solid var(--border)">'
          + '<div><b>' + _esc(b.desc || b.partNum) + '</b>' + (b.partNum && b.desc ? ' <span style="font-family:var(--font-mono);color:var(--accent2)">#' + _esc(b.partNum) + '</span>' : '') + ' <span style="color:var(--text-dim)">×' + b.qty + (b.where ? ' · ' + _esc(b.where) : '') + '</span></div>'
          + '<button onclick="_maintBinUse(\'' + rrJsArg(b.id) + '\',\'' + rrJsArg(taskId) + '\')" ' + _btn('green', 'sm') + '>Use one</button>'
          + '</div>';
      }).join('');
    };
    if (state.partsBin) render();
    else _loadBin().then(function () {
      if (state.partsBin) { render(); return; }
      var el3 = document.getElementById('maint-pop-bin');   // v0.9.2038 (A10): could not read ≠ "Your Parts Bin is empty"
      if (el3) el3.innerHTML = _readFailHtml('Parts Bin', '_maintBinCheck(\'' + rrJsArg(taskId || '') + '\')');
    });
    _maintCatalogLaneRender(taskId);   // v0.9.1756: the catalog lane narrows with the same typing
  };

  // ════════════════════════════════════════════════════════════════
  //  v0.9.1748 — THE DRAWER. Brad (2026-09-14), with a traction tire showing
  //  "bought — in the drawer" on Parts Needed and the Parts Bin reading "The
  //  bin is empty": "all parts are in the drawer, some are spoken for. if not
  //  spoken for, it should show what they fit if possible."
  //  So this page shows EVERYTHING physically in the drawer, in two groups:
  //   1. spoken for — Parts Needed rows bought for a train, waiting to be
  //      installed (the same Installed button as the Parts page);
  //   2. loose spares — the bin, each with a "fits" line worked out from the
  //      part number (Lionel numbers carry the item), from your own open
  //      wants (the answer that matters: "you need one for 84631"), and
  //      from the catalog's own parts rows. Nothing is guessed: when none of
  //      those apply the card says so.
  //  Nothing moves in the sheet — Parts Needed and Parts Bin stay as they are.
  // ════════════════════════════════════════════════════════════════
  // A Lionel part number names the item it belongs to:
  //   postwar   2343-13 / 671-104 / 2343-013     → 2343 / 671
  //   modern    8632-050 / 18010-020             → 8632 / 18010
  //   modern    600-8632-050 (three-part)        → 8632
  //   6-prefix  6-8632-050                       → 8632
  // Anything else (a bare number, "E-unit", a spec like ".625 ID") → nothing.
  function _binItemFromPartNum(partNum) {
    var n = String(partNum || '').trim().toUpperCase().replace(/\s+/g, '');
    var m = n.match(/^(?:6-|600-|610-|620-|630-)?(\d{3,5})-(\d{1,3})[A-Z]?$/);
    if (m) return m[1];
    m = n.match(/^\d{3}-(\d{4,5})-\d{1,3}[A-Z]?$/);
    if (m) return m[1];
    return '';
  }
  function _binOwnedCopies(itemNum) {
    var base = (typeof baseItemNum === 'function') ? baseItemNum(itemNum) : String(itemNum || '');
    return Object.values(state.personalData || {}).filter(function (pd) {
      return pd && pd.owned && (typeof baseItemNum === 'function' ? baseItemNum(pd.itemNum) : String(pd.itemNum || '')) === base;
    });
  }
  function _binTopicWords(b) {
    return String((b.topics || '') + ',' + (b.desc || '')).toLowerCase().split(/[,;\/]+/)
      .map(function (t) { return t.trim().replace(/s$/, ''); })   // "traction tires" asks the same question as "traction tire"
      .filter(function (t) { return t.length >= 4 && !/^\d/.test(t); });
  }
  // every reason to believe this loose part fits something — in order of how
  // sure each one is. Pure: (bin row, parts-needed rows, master lookup) → list.
  function _binFits(b) {
    var out = [];
    var pn = String(b.partNum || '').trim();
    var pnNorm = pn.toUpperCase().replace(/[^A-Z0-9]/g, '');
    var words = _binTopicWords(b);
    // 1. your own open wants — the part number, or a topic word in the want
    Object.values(state.partsData || {}).forEach(function (p) {
      if (!rrPartStillNeeded(p)) return;   // 2026-10-31: wanted or ordered — a part in the drawer could stand in for one on order
      var byNum = pnNorm && String(p.partNum || '').toUpperCase().replace(/[^A-Z0-9]/g, '') === pnNorm;
      var hay = String((p.description || '') + ' ' + (p.notes || '')).toLowerCase();
      var byWord = !byNum && words.some(function (w) { return hay.indexOf(w) >= 0; });
      if (byNum || byWord) out.push({ kind: 'want', how: byNum ? 'same part number' : 'same topic', part: p, item: p.forItem, inv: p.forInv });
    });
    // 2. the part number names its item
    var item = _binItemFromPartNum(pn);
    if (item) {
      var owned = _binOwnedCopies(item);
      var m = (typeof findMaster === 'function') ? findMaster(item, (owned[0] && owned[0].variation) || '', owned[0] || null) : null;   // v0.9.1821: the owned copy first
      if (owned[0]) m = rrOwnShown(m, owned[0]);   // ownwords
      out.push({ kind: 'number', item: item, label: item + (m && m.roadName ? ' — ' + m.roadName : '') + (m && m.description ? ' ' + String(m.description).slice(0, 60) : ''), owned: owned.length, inv: owned.length ? owned[0].inventoryId : '' });
    }
    // 3. the catalog's own parts rows (Lionel Parts, Train Tender Parts, MTH Parts,
    //    Kato Parts, T-Reproductions parts…)
    //    v0.9.1749: the Lionel Parts tab carries a Fits column ("2343; 2344; 2353")
    //    — each item there is looked up and checked against the collection.
    //    v0.9.1755 (Brad: the Train Tender parts get their OWN tab, and the drawer
    //    shows both sources): EVERY catalog row for this part number answers, one
    //    line per source, through _mbAllGet — the ONE shared bucket lookup (loaded
    //    eras + the full-catalog index, app-data.js). findMaster stays the fallback
    //    where that lookup is not present (the tests lift this function bare).
    if (pn && typeof findMaster === 'function') {
      var _prs = (typeof _mbAllGet === 'function') ? (_mbAllGet(pn) || []) : [];
      if (!_prs.length) { var _pr1 = findMaster(pn); if (_pr1) _prs = [_pr1]; }
      _prs.forEach(function (pr) {
        if (!(pr && /^part$/i.test(String(pr.itemType || '')) && pr.description)) return;
        var fitsList = String(pr.fits || '').split(/\s*;\s*/).filter(Boolean).slice(0, 12).map(function (it) {
          // v0.9.1821: a part's Fits list names the MAKER's items — the owned copy first, else the part catalog's maker.
          var own = _binOwnedCopies(it);
          var mm = findMaster(it, (own[0] && own[0].variation) || '', own[0] || { manufacturer: (typeof _partsMakerOf === 'function' ? _partsMakerOf(pr._era) : '') });
          if (own[0]) mm = rrOwnShown(mm, own[0]);   // ownwords
          return { item: it, label: it + (mm && mm.roadName ? ' ' + mm.roadName : ''), owned: own.length, inv: own.length ? own[0].inventoryId : '' };
        });
        var _src = (typeof ERAS !== 'undefined' && ERAS[pr._era] && ERAS[pr._era].label) || '';
        out.push({ kind: 'catalog', label: String(pr.description).slice(0, 120), era: pr._era || '', source: _src, fits: fitsList, link: pr.refLink || '', variation: (typeof ERAS !== 'undefined' && ERAS[pr._era] && ERAS[pr._era].partsVarIsIndex) ? '' : (pr.variation || ''), partNum: String(pr.itemNum || pn), checkNote: pr.checkNote || '' });
      });
    }
    return out;
  }
  window._binFits = _binFits;
  window._binItemFromPartNum = _binItemFromPartNum;

  // "Use it for 84631": the want becomes bought (the same I:J stamp the Parts
  // page writes), then one comes out of the bin, so it shows up under "spoken
  // for" on this very page. v0.9.2038: the want is named by its id (A4), it is
  // recorded BEFORE the bin counts down (A3), one at a time per bin part (A1).
  window._maintBinUseFor = function (binId, partId) {
    return _once('bin:' + binId, function () { return _maintBinUseForRun(binId, partId); });
  };
  async function _maintBinUseForRun(binId, partId) {
    var b = (state.partsBin || []).find(function (x) { return x.id === binId; });
    var p = (typeof _partsFind === 'function') ? _partsFind(partId) : null;
    if (!b || !p || b.qty <= 0) return;
    try {
      if (typeof markPartBought !== 'function' || !(await markPartBought(p.id))) return;   // not recorded → the bin is not touched
      var counted = await _binCountDown(b);
      if (counted && b.qty === 0 && typeof rrRemoveRowConfirmed === 'function') {
        var gone = await rrRemoveRowConfirmed(state.personalSheetId, BIN_TAB, b.row, BIN_TAB + '!A' + b.row + ':M' + b.row, [['', '', '', '', '', '', '', '', '', '', '', '', '']], { num: b.id }, 'Parts Bin');
        if (gone) await _loadBin();
      }
      _binBuild();
      if (typeof showToast === 'function') {
        if (!counted) showToast(BIN_COUNT_MISSED, 6000, true);
        else showToast('✓ Spoken for — it’s on ' + (p.forItem || 'the item') + ' now, ready to install');
      }
    } catch (e) { if (typeof showToast === 'function') showToast(rrSaveError(e, 'the bin part'), 4000, true); }
  }

  function _binFitsHtml(b) {
    var fits = _binFits(b);
    if (!fits.length) return '<div style="font-size:0.78rem;color:var(--text-dim);margin-top:0.3rem">Fits: not known — add a part number or a topic and the drawer works it out.</div>';
    return '<div style="font-size:0.78rem;margin-top:0.3rem;display:flex;flex-direction:column;gap:0.2rem">' + fits.map(function (f) {
      if (f.kind === 'want') {
        var lab = 'You need one for <b>' + _esc(f.item || '?') + '</b>' + (f.part.description ? ' (' + _esc(f.part.description) + ')' : '') + ' <span style="color:var(--text-dim)">— ' + f.how + '</span>';
        return '<div style="color:var(--text)">✓ ' + lab + (b.qty > 0 ? ' <button onclick="_maintBinUseFor(\'' + rrJsArg(b.id) + '\',\'' + rrJsArg(f.part.id) + '\')" ' + _btn('green', 'sm') + '>Use it for ' + _esc(f.item || 'this') + '</button>' : '') + '</div>';
      }
      if (f.kind === 'number') {
        var open = f.inv ? '<a href="#" onclick="event.preventDefault();_openOwnedByInvId(\'' + rrJsArg(f.inv) + '\')" style="color:var(--accent3);text-decoration:none">' + _esc(f.label) + '</a>' : '<span style="color:var(--text)">' + _esc(f.label) + '</span>';
        return '<div style="color:var(--text-mid)">Fits ' + open + (f.owned ? ' <span style="color:var(--green)">— in your collection</span>' : ' <span style="color:var(--text-dim)">— not in your collection</span>') + ' <span style="color:var(--text-dim)">(from the part number)</span></div>';
      }
      var fl = (f.fits || []).map(function (x) {
        var t = _esc(x.label) + (x.owned ? ' <span style="color:var(--green)">(in your collection)</span>' : '');
        return x.inv ? '<a href="#" onclick="event.preventDefault();_openOwnedByInvId(\'' + rrJsArg(x.inv) + '\')" style="color:var(--accent3);text-decoration:none">' + t + '</a>' : t;
      });
      // v0.9.1755: name the source when there is more than one parts catalog.
      // v0.9.1759: the line's link is the SAME rule as the popup's lane
      // (_catalogPartLinkHtml): a web search of the part with the picked store,
      // or the maker's own page when "The maker's own store" is the pick.
      return '<div style="color:var(--text-mid)">Catalog' + (f.source ? ' (' + _esc(f.source) + ')' : '') + ': ' + _esc(f.label) + (f.variation ? ' <span style="color:var(--text-dim)">(' + _esc(f.variation) + ')</span>' : '')
        + (fl.length ? ' \u2014 fits ' + fl.join(', ') : '') + ' ' + _catalogPartLinkHtml({ _era: f.era, refLink: f.link, itemNum: f.partNum, description: f.label }, null) + (typeof _checkNoteHtml === 'function' ? _checkNoteHtml(f.checkNote) : '') + '</div>';
    }).join('') + '</div>';
  }

  function _binSpokenFor() {
    return Object.values(state.partsData || {}).filter(function (p) { return p.status === 'bought'; })
      .sort(function (a, b) { return String(b.dateBought || '').localeCompare(String(a.dateBought || '')); });
  }
  function _binSpokenHtml(p) {
    var pd = p.forInv ? (state.personalData || {})[p.forInv] : null;
    var m = (p.forItem && typeof findMaster === 'function') ? (pd ? findMaster(pd.itemNum, pd.variation, pd) : findMaster(p.forItem)) : null;   // v0.9.1821: the owned copy when there is one
    if (pd) m = rrOwnShown(m, pd);   // ownwords
    var forLabel = p.forItem ? 'For ' + p.forItem + (m && m.roadName ? ' (' + m.roadName + ')' : '') : '';
    var forHtml = !forLabel ? '' : (pd ? '<a href="#" onclick="event.preventDefault();_openOwnedByInvId(\'' + rrJsArg(p.forInv) + '\')" style="color:var(--accent3);text-decoration:none">🔗 ' + _esc(forLabel) + '</a>' : '<span style="color:var(--accent3)">🔗 ' + _esc(forLabel) + '</span>');
    return '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:0.8rem 1rem;margin-bottom:0.6rem;display:flex;gap:0.7rem;align-items:flex-start;flex-wrap:wrap">'
      + '<div style="flex:1;min-width:200px">'
      +   '<div style="font-weight:700;color:var(--text)">' + _esc(p.description || p.partNum || '—') + (p.partNum && p.description ? ' <span style="font-family:var(--font-mono);color:var(--accent2);font-weight:400">#' + _esc(p.partNum) + '</span>' : '') + '</div>'
      +   '<div style="font-size:0.78rem;color:var(--text-dim);margin-top:0.15rem">' + forHtml + (p.dateBought ? ' · bought ' + _esc(p.dateBought) : '') + (p.notes ? ' · ' + _esc(p.notes) : '') + '</div>'
      + '</div>'
      + '<div style="display:flex;gap:0.35rem;align-items:center;flex-wrap:wrap">'
      +   '<span style="padding:0.2rem 0.55rem;border-radius:99px;font-size:0.68rem;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;background:var(--bg-card);background:color-mix(in srgb, var(--forsale) 18%, var(--bg-card));color:var(--forsale)">spoken for</span>'
      +   (pd ? '<button onclick="markPartInstalled(\'' + rrJsArg(p.id) + '\')" ' + _btn('green', 'sm') + '>✓ Installed</button>' : '')
      +   '<button onclick="showPage(\'parts\',document.querySelector(\'.nav-item[onclick*=buildPartsPage]\'));if(typeof buildPartsPage===\'function\')buildPartsPage()" ' + _btnQuiet('sm') + '>Open in Parts Needed</button>'
      + '</div></div>';
  }

  function _binBuild() {
    var pg = document.getElementById('wb-bin');   // v0.9.1753 (Brad): the bin lives on the Workbench, fourth tab
    if (!pg) return;
    if (!state.partsBin && _readFailed.bin) { pg.innerHTML = _readFailHtml('Parts Bin', '_wbTab(\'bin\')'); return; }   // v0.9.2038 (A10)
    var bin = (state.partsBin || []).slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    var spoken = _binSpokenFor();
    var head = '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.3rem"><span style="font-family:var(--font-head);font-size:1rem;font-weight:700;color:var(--text)">Parts Bin</span>'
      + '<button onclick="_maintBinForm()" class="btn" style="border:1.5px solid var(--accent);color:var(--t-accent);background:var(--bg-card);background:color-mix(in srgb, var(--accent) 10%, var(--bg-card));font-weight:600;padding:0.45rem 0.9rem;border-radius:8px;font-size:0.85rem">+ Add a loose part</button></div>'
      + '<div style="font-size:0.82rem;color:var(--text-dim);margin-bottom:0.85rem">Everything in the drawer — parts spoken for by a train, and loose spares with what they fit. Need-a-part checks here first.</div>';
    var H = function (t, n) { return '<div style="font-size:0.72rem;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--text-dim);margin:1rem 0 0.5rem">' + t + (n ? ' (' + n + ')' : '') + '</div>'; };
    if (!bin.length && !spoken.length) {
      pg.innerHTML = (head + '<div style="text-align:center;padding:3rem 1rem;color:var(--text-dim)"><p>The drawer is empty.</p><p style="font-size:0.8rem;margin-top:0.4rem">A part marked bought on Parts Needed shows here as spoken for; a show-table assortment goes in as loose spares with a quantity.</p></div>');
      return;
    }
    var small = _btnQuiet('sm');
    var loose = bin.map(function (b) {
      return '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:0.8rem 1rem;margin-bottom:0.6rem;display:flex;gap:0.7rem;align-items:flex-start;flex-wrap:wrap">'
        + (b.photo ? '<a href="' + _esc(b.photo) + '" target="_blank" rel="noopener" style="flex-shrink:0;font-size:0.76rem;color:var(--accent2);text-decoration:none;border:1px solid var(--border);border-radius:6px;padding:0.2rem 0.45rem">photo</a>' : '')
        + '<div style="flex:1;min-width:200px">'
        +   '<div style="font-weight:700;color:var(--text)">' + _esc(b.desc || b.partNum) + (b.partNum && b.desc ? ' <span style="font-family:var(--font-mono);color:var(--accent2);font-weight:400">#' + _esc(b.partNum) + '</span>' : '') + '</div>'
        +   '<div style="font-size:0.78rem;color:var(--text-dim);margin-top:0.15rem">' + [b.where, b.dateAcq, b.price ? 'paid ' + b.price : '', b.topics ? '[' + b.topics + ']' : ''].filter(Boolean).map(_esc).join(' · ') + '</div>'
        +   (b.notes ? '<div style="font-size:0.76rem;color:var(--text-dim)">' + _esc(b.notes) + '</div>' : '')
        +   (b.forSale ? '<div style="font-size:0.74rem;color:var(--forsale);margin-top:0.15rem">For sale' + (b.asking ? ' — asking ' + _esc(b.asking) : '') + '</div>' : '')
        +   _binFitsHtml(b)
        + '</div>'
        + '<div style="display:flex;gap:0.35rem;align-items:center;flex-wrap:wrap">'
        +   '<button aria-label="One fewer in this bin" onclick="_maintBinQty(\'' + rrJsArg(b.id) + '\',-1)" ' + small + '>−</button>'
        +   '<span style="min-width:2.2rem;text-align:center;font-weight:700;color:var(--text)">×' + b.qty + '</span>'
        +   '<button aria-label="One more in this bin" onclick="_maintBinQty(\'' + rrJsArg(b.id) + '\',1)" ' + small + '>+</button>'
        +   '<button onclick="_maintBinEdit(\'' + rrJsArg(b.id) + '\')" ' + _btn('blue', 'sm') + '>Edit</button>'
        +   '<button onclick="_maintBinRemove(\'' + rrJsArg(b.id) + '\')" ' + _btn('red', 'sm') + '>Remove</button>'
        + '</div></div>';
    }).join('');
    pg.innerHTML = (head
      + H('Spoken for — bought for a train, waiting to be installed', spoken.length)
      + (spoken.length ? spoken.map(_binSpokenHtml).join('') : '<div style="font-size:0.8rem;color:var(--text-dim)">Nothing waiting to be installed.</div>')
      + H('Loose spares', bin.length)
      + (bin.length ? loose : '<div style="font-size:0.8rem;color:var(--text-dim)">Nothing loose in the bin. Bought an assortment at a show? Add it with a quantity.</div>'));
  }
  window._binBuild = _binBuild;
  window._binVisible = function () { return !!document.getElementById('wb-bin'); };   // v0.9.1753: is the bin tab on screen?

  // ════════════════════════════════════════════════════════════════
  //  BITE 3 (v0.9.1674): THE TOOLBOX — the Workbench's second tab.
  //  Brad: "even if we are not on a specific item, i can look in my
  //  toolbox, and filter traction tire replacement and i can see all the
  //  links and videos that were about traction tires." The whole My
  //  Manuals library (pictures, links, documents, videos), filterable by
  //  topic / type / item number plus a search box; click a doc to retag
  //  it (title, type, link, covers, topics, notes) or remove it; and
  //  general docs — a lube guide that fits everything — can be saved
  //  right here with no item in hand. Identity is the Doc ID in column
  //  A; the row number is looked up at write time and verified by the
  //  guarded writer.
  // ════════════════════════════════════════════════════════════════
  var _wbTabName = 'bench';
  var _tbState = { q: '', topic: '', type: '', item: '' };
  window._wbTab = function (name) {
    _wbTabName = (name === 'toolbox') ? 'toolbox' : (name === 'history') ? 'history' : (name === 'bin') ? 'bin' : 'bench';   // v0.9.1751: History is the third tab; v0.9.1753: Parts Bin is the fourth
    _wbBuild();
    if (_wbTabName === 'toolbox' && !state.myManuals) _loadMyDocs().then(_wbBuild);
    if (_wbTabName === 'bin') _loadBin().then(_binBuild);
  };
  function _tbRefresh() {
    // the Toolbox is on screen → reload the library and redraw it
    if (!document.getElementById('wb-toolbox')) return;
    _loadMyDocs().then(_wbBuild);
  }
  function _tbNorm(v) { return String(v == null ? '' : v).trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function _tbSplit(v) {
    return String(v == null ? '' : v).split(',').map(function (t) { return t.trim(); }).filter(Boolean);
  }
  function _tbIcon(type) { return ''; }   // v0.9.1676: no icons — the type chip says it
  function _tbTopics() {
    // every topic anyone typed, once, in a stable order
    var seen = {}, out = [];
    (state.myManuals || []).forEach(function (d) {
      _tbSplit(d.topics).forEach(function (t) { var k = t.toLowerCase(); if (!seen[k]) { seen[k] = true; out.push(t); } });
    });
    return out.sort(function (a, b) { return a.toLowerCase().localeCompare(b.toLowerCase()); });
  }
  function _tbMatches(d) {
    var st = _tbState;
    if (st.type && d.type !== st.type) return false;
    if (st.topic && !_tbSplit(d.topics).some(function (t) { return t.toLowerCase() === st.topic.toLowerCase(); })) return false;
    if (st.item) {
      var want = _tbNorm(st.item);
      var hit = _tbSplit(d.covers).some(function (c) { var cc = _tbNorm(c); return cc === want || (want.length >= 3 && cc.indexOf(want) >= 0); });
      if (!hit) return false;
    }
    if (st.q) {
      var q = st.q.toLowerCase();
      var hay = [d.title, d.topics, d.covers, d.notes, d.url, d.type].join(' ').toLowerCase();
      if (hay.indexOf(q) < 0) return false;
    }
    return true;
  }
  window._tbFilter = function () {
    var g = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
    _tbState = { q: g('tb-q'), topic: g('tb-topic'), type: g('tb-type'), item: g('tb-item') };
    _tbList();
  };
  window._tbTopic = function (topic) {
    _tbState.topic = topic || '';
    _tbRender();
  };
  window._tbClear = function () { _tbState = { q: '', topic: '', type: '', item: '' }; _tbRender(); };
  // general saves — no item in hand, Covers optional, topic required instead
  window._tbSaveLink = function () { _docForm('link', null, null, '', { general: true }); };
  window._tbSaveVideo = function () { _docForm('video', null, null, '', { general: true }); };
  window._tbSavePicture = function () { _pickFile('image/*', 'picture', { general: true }); };
  window._tbSaveDocument = function () { _pickFile('.pdf,.doc,.docx,.txt,.rtf,.xls,.xlsx', 'document', { general: true }); };

  function _tbRender() {
    var box = document.getElementById('wb-toolbox');
    if (!box) return;
    if (!state.myManuals) {
      box.innerHTML = _readFailed.docs
        ? '<div style="text-align:center;padding:2rem 1rem">' + _readFailHtml('Toolbox', '_maintDocsRetry()') + '</div>'
        : '<div style="text-align:center;padding:2rem 1rem;color:var(--text-dim)"><div class="spinner" style="margin:0 auto 0.5rem;width:20px;height:20px;border-width:2px"></div>Loading your Toolbox…</div>';
      return;
    }
    var st = _tbState;
    var SEL = 'padding:0.45rem 0.6rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.84rem';
    var linkBtn = _btn('blue');
    var topics = _tbTopics();
    box.innerHTML = '<div style="font-size:0.82rem;color:var(--text-dim);margin-bottom:0.85rem">Your personalized maintenance manual — everything you saved from any item, in one place. Click a title to open it, Edit to retag it.</div>'
      + '<div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.9rem">'
      +   '<button onclick="_tbSaveLink()" ' + linkBtn + '>Save a link</button>'
      +   '<button onclick="_tbSavePicture()" ' + linkBtn + '>Save a picture</button>'
      +   '<button onclick="_tbSaveDocument()" ' + linkBtn + '>Save a document</button>'
      +   '<button onclick="_tbSaveVideo()" ' + linkBtn + '>Save a video</button>'
      +   '<span style="font-size:0.72rem;color:var(--text-dim);align-self:center">General docs go here — ones for a specific item are saved from its Maintenance card.</span>'
      + '</div>'
      + '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:0.8rem 1rem;margin-bottom:0.9rem;display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center">'
      +   '<input id="tb-q" type="search" placeholder="Search titles, topics, notes…" value="' + _esc(st.q) + '" oninput="_tbFilter()" style="' + SEL + ';flex:1 1 14rem;min-width:160px">'
      +   '<select id="tb-topic" onchange="_tbFilter()" style="' + SEL + '"><option value="">All topics</option>'
      +     topics.map(function (t) { return '<option value="' + _esc(t) + '"' + (t.toLowerCase() === st.topic.toLowerCase() ? ' selected' : '') + '>' + _esc(t) + '</option>'; }).join('')
      +   '</select>'
      +   '<select id="tb-type" onchange="_tbFilter()" style="' + SEL + '">'
      +     [['', 'All types'], ['picture', 'Pictures'], ['link', 'Links'], ['document', 'Documents'], ['video', 'Videos']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === st.type ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('')
      +   '</select>'
      +   '<input id="tb-item" type="text" placeholder="Item #" value="' + _esc(st.item) + '" oninput="_tbFilter()" style="' + SEL + ';width:7rem">'
      +   '<button onclick="_tbClear()" ' + _btnQuiet() + '>Clear</button>'
      + '</div>'
      + '<div id="tb-list"></div>';
    _tbList();
  }

  function _tbList() {
    var el = document.getElementById('tb-list');
    if (!el) return;
    var all = state.myManuals || [];
    var st = _tbState;
    var filtered = all.filter(_tbMatches).slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || (b.row - a.row); });
    var active = !!(st.q || st.topic || st.type || st.item);
    if (!all.length) {
      el.innerHTML = '<div style="text-align:center;padding:3rem 1rem;color:var(--text-dim)"><p>Your Toolbox is empty.</p><p style="font-size:0.8rem;margin-top:0.4rem">Save a manual, diagram, picture or video from any item’s Maintenance card — or a general one with the buttons above.</p></div>';
      return;
    }
    var count = '<div style="font-size:0.76rem;color:var(--text-dim);margin-bottom:0.5rem">' + filtered.length + ' of ' + all.length
      + (active ? ' — filtered' + (st.topic ? ' by <b>' + _esc(st.topic) + '</b>' : '') : '') + '</div>';
    if (!filtered.length) {
      el.innerHTML = count + '<div style="text-align:center;padding:2rem 1rem;color:var(--text-dim)">Nothing matches — <a href="#" onclick="_tbClear();return false" style="color:var(--accent2)">clear the filters</a>.</div>';
      return;
    }
    var chip = 'display:inline-block;padding:0.1rem 0.5rem;border-radius:10px;background:var(--surface2);border:1px solid var(--border);color:var(--text-dim);font-size:0.72rem;margin:0.15rem 0.25rem 0 0';
    var topicChip = chip + ';cursor:pointer;color:var(--accent2);border-color:var(--accent2)';
    el.innerHTML = count + '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;overflow:hidden">'
      + filtered.map(function (d) {
          var covers = _tbSplit(d.covers), tps = _tbSplit(d.topics);
          return '<div style="display:flex;gap:0.75rem;align-items:flex-start;padding:0.7rem 0.9rem;border-bottom:1px solid var(--border)">'
            + '<div style="flex:1;min-width:0">'
            +   '<a href="' + _esc(d.url) + '" target="_blank" rel="noopener" style="color:var(--accent2);font-weight:600;text-decoration:none;font-size:0.92rem;word-break:break-word">' + _esc(d.title || 'untitled') + '</a>'
            +   ' <span style="' + chip + '">' + _esc(d.type || 'link') + '</span>'
            +   (d.date ? ' <span style="font-size:0.72rem;color:var(--text-dim)">' + _esc(d.date) + '</span>' : '')
            +   '<div>'
            +     (covers.length ? '<span style="font-size:0.72rem;color:var(--text-dim)">covers</span> ' + covers.slice(0, 12).map(function (c) { return '<span style="' + chip + '">' + _esc(c) + '</span>'; }).join('') + (covers.length > 12 ? '<span style="' + chip + '">+' + (covers.length - 12) + '</span>' : '') : '<span style="font-size:0.72rem;color:var(--text-dim)">general — fits everything</span>')
            +     (tps.length ? ' ' + tps.map(function (t) { return '<span onclick="_tbTopic(\'' + rrJsArg(t) + '\')" title="Show everything about ' + _esc(t) + '" style="' + topicChip + '">' + _esc(t) + '</span>'; }).join('') : '')
            +   '</div>'
            +   (d.notes ? '<div style="font-size:0.78rem;color:var(--text-mid);margin-top:0.2rem">' + _esc(d.notes).slice(0, 160) + (d.notes.length > 160 ? '…' : '') + '</div>' : '')
            + '</div>'
            + '<button onclick="_tbEdit(\'' + rrJsArg(d.id) + '\')" ' + _btn('blue', 'sm', 'flex-shrink:0') + '>Edit</button>'
            + '</div>';
        }).join('')
      + '</div>';
  }

  // click Edit → retag it (title, type, link, covers, topics, notes) or remove it
  window._tbEdit = function (docId) {
    var d = (state.myManuals || []).find(function (x) { return x.id === docId; });
    if (!d) return;
    var old = document.getElementById('tb-edit'); if (old) old.remove();
    var IN = 'width:100%;box-sizing:border-box;padding:0.5rem 0.65rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.88rem;margin-bottom:0.6rem';
    var html = '<div id="tb-edit" style="position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9700;display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:2rem 1rem">'
      + _cardOpen(480)
      + _cardHead('My Manuals', 'Edit', "document.getElementById('tb-edit').remove()")
      + '<label style="' + LB + '">Name</label><input id="tbe-title" type="text" value="' + _esc(d.title) + '" style="' + IN + '">'
      + '<div style="display:flex;gap:0.6rem"><div style="flex:1"><label style="' + LB + '">Type</label><select id="tbe-type" style="' + IN + '">'
      +   ['picture', 'link', 'document', 'video'].map(function (t) { return '<option value="' + t + '"' + (t === d.type ? ' selected' : '') + '>' + t + '</option>'; }).join('')
      + '</select></div></div>'
      + '<label style="' + LB + '">Link</label><input id="tbe-url" type="text" value="' + _esc(d.url) + '" style="' + IN + '">'
      + '<label style="' + LB + '">Covers (item numbers, comma-separated — blank = general)</label><input id="tbe-covers" type="text" value="' + _esc(d.covers) + '" style="' + IN + '">'
      + '<label style="' + LB + '">Topics (comma-separated)</label><input id="tbe-topics" type="text" value="' + _esc(d.topics) + '" style="' + IN + '">'
      + '<label style="' + LB + '">Notes</label><textarea id="tbe-notes" rows="3" style="' + IN + ';resize:vertical">' + _esc(d.notes || '') + '</textarea>'
      + _cardFoot('<button onclick="_tbRemove(\'' + rrJsArg(d.id) + '\')" ' + _btnSecondary('margin-right:auto;color:var(--t-danger)') + '>Remove</button>'
      + '<button onclick="document.getElementById(\'tb-edit\').remove()" ' + _btnCancel() + '>Cancel</button>'
      + '<button id="tbe-save" ' + _btnSave() + '>Save</button>')
      + '</div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
    if (window.BackStack && BackStack.wire) BackStack.wire(document.getElementById('tb-edit'));
    document.getElementById('tbe-save').onclick = async function () {
      var g = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
      var title = g('tbe-title'), type = g('tbe-type') || d.type, url = g('tbe-url'), covers = g('tbe-covers'), topics = g('tbe-topics'), notes = g('tbe-notes');
      if (!url) { if (typeof showToast === 'function') showToast('The link can\u2019t be empty.', 2500, true); return; }
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      if (!covers && !topics) { if (typeof showToast === 'function') showToast('Give it a topic or an item number so the Toolbox can find it again.', 3500, true); return; }
      var btn = this; btn.disabled = true; btn.textContent = 'Saving…';
      try {
        // B..G: Title, Type, URL, Covers, Topics, Notes — column A (Doc ID) is the identity the writer verifies
        var ok = await rrVerifiedRowUpdate(state.personalSheetId, DOCS_TAB, d.row, DOCS_TAB + '!B' + d.row + ':G' + d.row, [[rrSheetText(title), type, url, rrSheetText(covers), rrSheetText(topics), rrSheetText(notes)]], { num: d.id }, 'My Manuals');   // v0.9.2038 (A5)
        if (!ok) { btn.disabled = false; btn.textContent = 'Save'; return; }
        var f = document.getElementById('tb-edit'); if (f) f.remove();
        await _loadMyDocs();
        _wbBuild(); _maintRenderMyDocs();
        if (typeof showToast === 'function') showToast('✓ Updated');
      } catch (e) { btn.disabled = false; btn.textContent = 'Save'; if (typeof showToast === 'function') showToast(rrSaveError(e, 'your change'), 4000, true); }
    };
    var first = document.getElementById('tbe-title'); if (first) first.focus();
  };
  window._tbRemove = async function (docId) {
    var d = (state.myManuals || []).find(function (x) { return x.id === docId; });
    if (!d) return;
    if (!(await appConfirm('Remove \u201c' + rrEsc(d.title || 'this') + '\u201d from My Manuals? The link or file itself is not deleted.', { title: 'Remove from My Manuals', ok: 'Remove', danger: true }))) return;
    var blank = [['', '', '', '', '', '', '', '']];
    if (!(await rrRemoveRowConfirmed(state.personalSheetId, DOCS_TAB, d.row, DOCS_TAB + '!A' + d.row + ':H' + d.row, blank, { num: d.id }, 'My Manuals'))) return;
    var f = document.getElementById('tb-edit'); if (f) f.remove();
    await _loadMyDocs();
    _wbBuild(); _maintRenderMyDocs();
    if (typeof showToast === 'function') showToast('✓ Removed from My Manuals');
  };

  // v0.9.1751 (Brad, on the Workbench screenshot): "need a add task button,
  // and add parts button. need filters for waiting on parts, ready to
  // perform, then probably would be good to have history of maintenance
  // button that show things we have done in the past."
  MAINT.PREF_WB_FILTER = 'maint_wb_filter';   // all | waiting | ready — remembered per device
  var WB_FILTERS = [['all', 'All'], ['waiting', 'Waiting on parts'], ['ready', 'Ready to work']];
  function _wbFilterName() {
    var f = (typeof _prefGet === 'function') ? _prefGet(MAINT.PREF_WB_FILTER, 'all') : 'all';
    return WB_FILTERS.some(function (x) { return x[0] === f; }) ? f : 'all';
  }
  window._wbFilter = function (f) { if (typeof _prefSet === 'function') _prefSet(MAINT.PREF_WB_FILTER, f); _wbBuild(); };
  var _wbHistQ = ''; var _wbHistTyping = false;
  // the bench rows — one per open task (its parts folded in), plus one per
  // part wanted for a unit with no task to ride on. waiting = a linked part
  // is still on order; everything else is ready to work.
  function _wbRows() {
    var rows = [];
    var linkedTaskIds = {};
    // 2026-10-31 ([stated] Brad: Part #, Part Status, Part Description columns): each row
    // carries its parts as a list (one line each on the Bench), worded by the ONE list
    // (RR_PART_STATUS, config.js); `part` stays the one-line summary.
    var partWords = function (p) { return rrPartWord(p) + ' — ' + (p.description || p.partNum || 'part'); };
    var partLine = function (p) { return { id: p.id, num: String(p.partNum || ''), desc: String(p.description || ''), status: rrPartStatus(p), word: rrPartWord(p) }; };
    var openTasks = (state.maintLog || []).filter(function (l) { return l.type === 'chore' && l.status === 'open'; });
    // v0.9.1680: the SAME fold rule as the task card — a part wanted for a
    // unit that was never tied to a task rides on that unit's row when it
    // has exactly one open task, instead of a second "Part wanted" row.
    var unitKey = function (invId, itemNum) { return invId ? 'inv:' + invId : 'num:' + String(itemNum || ''); };
    var openPerUnit = {};
    openTasks.forEach(function (l) { var k = unitKey(l.invId, l.itemNum); openPerUnit[k] = (openPerUnit[k] || 0) + 1; });
    var loosePerUnit = {};
    Object.values(state.partsData || {}).forEach(function (p) {
      var st = rrPartStatus(p);
      if (p.taskId || st === 'installed' || !(p.forInv || p.forItem)) return;
      var k = unitKey(p.forInv, p.forItem);
      if (openPerUnit[k] === 1) { (loosePerUnit[k] = loosePerUnit[k] || []).push(p); linkedTaskIds[p.id] = true; }
    });
    var waiting = function (parts) { return parts.some(rrPartStillNeeded); };   // 2026-10-31: an ORDERED part still keeps the job waiting
    openTasks.forEach(function (l) {
      var parts = Object.values(state.partsData || {}).filter(function (p) { return p.taskId && p.taskId === l.id; });
      parts.forEach(function (p) { linkedTaskIds[p.id] = true; });
      parts = parts.concat(loosePerUnit[unitKey(l.invId, l.itemNum)] || []);
      rows.push({ invId: l.invId, itemNum: l.itemNum, need: l.text, part: parts.map(partWords).join('; '), parts: parts.map(partLine), since: l.dateAdded, waiting: waiting(parts) });
    });
    Object.values(state.partsData || {}).forEach(function (p) {
      var st = rrPartStatus(p);
      if (linkedTaskIds[p.id] || st === 'installed' || !(p.forInv || p.forItem)) return;
      rows.push({ invId: p.forInv, itemNum: p.forItem, need: 'Part wanted', part: partWords(p), parts: [partLine(p)], since: p.dateAdded, waiting: rrPartStillNeeded(p) });
    });
    rows.sort(function (a, b) { return String(a.itemNum).localeCompare(String(b.itemNum), undefined, { numeric: true }) || (a.since || '').localeCompare(b.since || ''); });
    return rows;
  }
  // everything already done: finished tasks, installed parts, notes — newest first
  function _wbHistory() {
    return (state.maintLog || []).filter(function (l) { return !(l.type === 'chore' && l.status === 'open'); })
      .slice().sort(function (a, b) { return (b.dateDone || b.dateAdded || '').localeCompare(a.dateDone || a.dateAdded || ''); });
  }
  function _wbItemLabel(itemNum, invId) {
    // v0.9.1821: the row names its owned copy — resolve through it.
    var pd = invId ? ((state.personalData || {})[invId] || Object.values(state.personalData || {}).find(function (x) { return x && String(x.inventoryId || '') === String(invId); }) || null) : null;
    var m = (typeof findMaster === 'function' && itemNum) ? (pd ? findMaster(pd.itemNum, pd.variation, pd) : findMaster(itemNum)) : null;
    if (pd) m = rrOwnShown(m, pd);   // ownwords
    return _esc(itemNum) + (m && m.roadName ? ' <span style="color:var(--text-dim);font-weight:400">' + _esc(m.roadName) + '</span>' : '');
  }
  function _wbBuild() {
    var pg = document.getElementById('page-workbench');
    if (!pg) return;
    if (!_isOwner()) {   // v0.9.2038 (C27): never draw the bench past the gate
      pg.innerHTML = '<div class="page-title">The Workbench</div><div style="color:var(--text-dim);padding:1rem 0">The Workbench is switched off on this device.</div>';
      return;
    }
    // v0.9.1672 (Brad): "just a row for the item, what the maintenance is,
    // and if a part is needed — no buttons; those live on the card you get
    // when you click the row."
    var rows = _wbRows();
    var hist = _wbHistory();
    // v0.9.1674 (bite 3): two tabs — Bench (this table) and Toolbox (the
    // saved library). Same page, one nav entry, Brad's call. v0.9.1751: History.
    var docsN = state.myManuals ? state.myManuals.length : 0;
    var binN = (state.partsBin || []).filter(function (b) { return b.qty > 0; }).length;   // v0.9.1753
    var tabs = '<div style="display:flex;gap:0.5rem;margin-bottom:0.9rem;flex-wrap:wrap">'
      + '<button class="eph-tab' + (_wbTabName === 'bench' ? ' active' : '') + '" onclick="_wbTab(\'bench\')">Bench' + (rows.length ? ' · ' + rows.length : '') + '</button>'
      + '<button class="eph-tab' + (_wbTabName === 'toolbox' ? ' active' : '') + '" onclick="_wbTab(\'toolbox\')" data-ctip="Your personalized maintenance manual — every manual, diagram, picture and video you saved, filterable by topic, type or item.">Toolbox' + (docsN ? ' · ' + docsN : '') + '</button>'
      + '<button class="eph-tab' + (_wbTabName === 'history' ? ' active' : '') + '" onclick="_wbTab(\'history\')" data-ctip="Everything you have done — finished tasks and installed parts, newest first.">History' + (hist.length ? ' · ' + hist.length : '') + '</button>'
      + '<button class="eph-tab' + (_wbTabName === 'bin' ? ' active' : '') + '" onclick="_wbTab(\'bin\')" data-ctip="Parts you own that aren’t on a train yet. Need-a-part checks here first.">Parts Bin' + (binN ? ' · ' + binN : '') + '</button>'   // v0.9.1753
      + '</div>';
    if (_wbTabName === 'bin') {   // v0.9.1753 (Brad): "the parts bin should be inside of the work bench screen"
      pg.innerHTML = _dz('<div class="page-title">The Workbench</div>' + tabs + '<div id="wb-bin"></div>');
      _binBuild();
      return;
    }
    if (_wbTabName === 'toolbox') {
      pg.innerHTML = _dz('<div class="page-title">The Workbench</div>' + tabs + '<div id="wb-toolbox"></div>');
      _tbRender();
      return;
    }
    var th = 'text-align:left;font-family:var(--font-head);font-size:0.7rem;letter-spacing:0.1em;text-transform:uppercase;color:var(--text-dim);padding:0.5rem 0.75rem;border-bottom:1px solid var(--border)';
    var td = 'padding:0.6rem 0.75rem;border-bottom:1px solid var(--border);font-size:0.9rem;color:var(--text);vertical-align:top';
    var table = function (cols, body) {
      return '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;overflow:hidden">'
        + '<table style="width:100%;border-collapse:collapse"><thead><tr>' + cols.map(function (c) { return '<th style="' + th + '">' + c + '</th>'; }).join('') + '</tr></thead><tbody>' + body + '</tbody></table></div>';
    };
    if (_wbTabName === 'history') {
      window._wbHistoryCtx = null;   // entries opened from here edit in place; no per-item card to reopen
      var q = _wbHistQ.trim().toLowerCase();
      var shown = q ? hist.filter(function (l) {
        var _lpd = l.invId ? ((state.personalData || {})[l.invId] || null) : null;   // v0.9.1821
        var m = (typeof findMaster === 'function' && l.itemNum) ? (_lpd ? findMaster(_lpd.itemNum, _lpd.variation, _lpd) : findMaster(l.itemNum)) : null;
        if (_lpd) m = rrOwnWords(m, _lpd);   // ownwords
        return (String(l.itemNum) + ' ' + (m && m.roadName || '') + ' ' + l.text + ' ' + (l.partNum || '') + ' ' + (l.by || '') + ' ' + (l.notes || '')).toLowerCase().indexOf(q) >= 0;
      }) : hist;
      var IN = 'width:100%;max-width:360px;box-sizing:border-box;padding:0.5rem 0.65rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.85rem';
      var head2 = '<div class="page-title">The Workbench</div>' + tabs
        + '<div style="font-size:0.82rem;color:var(--text-dim);margin-bottom:0.6rem">Everything you have done, newest first. Click an entry to view or edit it.</div>'
        + '<input id="wb-hist-q" type="search" value="' + _esc(_wbHistQ) + '" placeholder="Narrow it down — item number, road name, task, part…" oninput="_wbHistSearch(this.value)" style="' + IN + ';margin-bottom:0.85rem">';
      if (!shown.length) {
        pg.innerHTML = _dz(head2 + '<div style="text-align:center;padding:3rem 1rem;color:var(--text-dim)"><p>' + (q ? 'Nothing in the history matches that.' : 'No service history yet.') + '</p><p style="font-size:0.8rem;margin-top:0.4rem">' + (q ? '' : 'Finished tasks and installed parts land here.') + '</p></div>');
        return;
      }
      pg.innerHTML = _dz(head2 + table(['Date', 'Item', 'Done', 'By'], shown.map(function (l) {
        var what = (l.type === 'part-installed' ? 'Installed — ' : '') + l.text + (l.partNum ? ' #' + l.partNum : '');
        return '<tr onclick="_wbHistOpen(\'' + rrJsArg(l.id) + '\')" style="cursor:pointer" onmouseover="this.style.background=\'var(--surface2)\'" onmouseout="this.style.background=\'\'">'
          + '<td style="' + td + ';color:var(--text-dim);white-space:nowrap">' + _esc(l.dateDone || l.dateAdded || '') + '</td>'
          + '<td style="' + td + ';font-weight:700;white-space:nowrap">' + _wbItemLabel(l.itemNum, l.invId) + '</td>'
          + '<td style="' + td + '">' + _esc(what) + (l.notes ? '<div style="font-size:0.76rem;color:var(--text-dim);margin-top:0.15rem">' + _esc(l.notes).slice(0, 140) + (l.notes.length > 140 ? '…' : '') + '</div>' : '') + '</td>'
          + '<td style="' + td + ';color:var(--text-dim);white-space:nowrap">' + _esc(l.by || '') + '</td>'
          + '</tr>';
      }).join('')));
      var qi = document.getElementById('wb-hist-q'); if (qi && _wbHistTyping) { qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); }
      _wbHistTyping = false;
      return;
    }
    var f = _wbFilterName();
    var shownRows = f === 'waiting' ? rows.filter(function (r) { return r.waiting; }) : f === 'ready' ? rows.filter(function (r) { return !r.waiting; }) : rows;
    var count = function (k) { return k === 'all' ? rows.length : k === 'waiting' ? rows.filter(function (r) { return r.waiting; }).length : rows.filter(function (r) { return !r.waiting; }).length; };
    var head = '<div class="page-title">The Workbench</div>' + tabs
      + '<div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;margin-bottom:0.85rem">'
      +   '<button onclick="_wbAddTask()" ' + _btnPrimary('padding:0.5rem 0.9rem;font-size:0.78rem') + '>+ Add task</button>'
      +   '<button onclick="_wbAddPart()" ' + _btn('orange') + '>+ Add part</button>'
      +   '<span style="flex:1"></span>'
      +   WB_FILTERS.map(function (x) { return '<button class="eph-tab' + (f === x[0] ? ' active' : '') + '" onclick="_wbFilter(\'' + x[0] + '\')" style="font-size:0.76rem;padding:0.3rem 0.65rem">' + x[1] + (count(x[0]) ? ' · ' + count(x[0]) : '') + '</button>'; }).join('')
      + '</div>'
      + '<div style="font-size:0.82rem;color:var(--text-dim);margin-bottom:0.85rem">Everything that needs a wrench. Click a row to open its card.</div>';
    if (!shownRows.length) {
      pg.innerHTML = _dz(head + '<div style="text-align:center;padding:3rem 1rem;color:var(--text-dim)"><p>' + (rows.length ? (f === 'waiting' ? 'Nothing is waiting on a part.' : 'Nothing is ready to work on — every open job is waiting on a part.') : 'Nothing on the bench.') + '</p><p style="font-size:0.8rem;margin-top:0.4rem">' + (rows.length ? '' : 'Add a task above, or from any item’s Maintenance card.') + '</p></div>');
      return;
    }
    // ── 2026-10-31: THE BENCH COLUMNS ([stated] Brad, on his screenshot: "need to add the
    // thumbnail picture to the right of the item #, item description needs a header, Needs is
    // fine, Part #, Part status, Part Description, Date entered" → "yes"). One line per PART
    // (a job with three parts takes three lines; the item, description, job and date are
    // drawn once beside them). The description and the photo come from the code My
    // Collection uses (rrCollDescText, rrFillRowThumbs — browse.js) for the row My
    // Collection files the copy under (_wbRowOf); the status words from RR_PART_STATUS
    // (config.js). On a phone (rrIsPhone) each job is a card instead — seven columns do
    // not fit. A click anywhere on a job opens its Maintenance card, as before.
    var WB_COLS = ['Item #', 'Item Description', 'Needs', 'Part #', 'Part Status', 'Part Description', 'Date Entered'];
    var thumbJobs = [];
    var jobView = function (r, ri) {
      // the owned copy: by its inventory number; an old job saved with only an item number
      // finds its copy only when exactly ONE owned copy has that number (never a
      // number-only catalog lookup — lookup_hint_tests)
      var owned = Object.values(state.personalData || {}).filter(function (x) { return x && x.owned; });
      var pd = r.invId ? (owned.find(function (x) { return String(x.inventoryId || '') === String(r.invId); }) || (state.personalData || {})[r.invId] || null) : null;
      if (!pd && !r.invId && r.itemNum) { var same = owned.filter(function (x) { return String(x.itemNum || '') === String(r.itemNum); }); if (same.length === 1) pd = same[0]; }
      var row = pd ? _wbRowOf(pd) : null;
      var thumbId = '';
      if (pd) { thumbId = 'wb-thumb-' + ri + '-' + String(pd.inventoryId || '').replace(/[^A-Za-z0-9_-]/g, ''); thumbJobs.push({ id: thumbId, pd: pd }); }
      return {
        open: '_wbOpen(\'' + rrJsArg(String(r.invId || '')) + '\',\'' + rrJsArg(String(r.itemNum || '')) + '\')',
        num: _esc(r.itemNum || ''),
        thumb: thumbId ? '<div id="' + thumbId + '" class="rr-row-thumb"></div>' : '',
        desc: (row && typeof rrCollDescText === 'function') ? rrCollDescText(rrOwnShown(row, pd)) : '',
        need: _esc(r.need),
        date: _esc((typeof _formatDate === 'function' ? _formatDate(r.since) : r.since) || ''),
      };
    };
    var statusHtml = function (pp) {
      var col = pp.status === 'bought' ? 'var(--green)' : pp.status === 'ordered' ? 'var(--t-link)' : pp.status === 'installed' ? 'var(--text-dim)' : 'var(--warn)';
      return '<span class="wb-part-status" data-status="' + _esc(pp.status) + '" style="font-weight:700;color:' + col + ';white-space:nowrap">' + (pp.status === 'bought' ? '✓ ' : '') + _esc(pp.word) + '</span>';
    };
    var dash = '<span style="color:var(--text-dim)">—</span>';
    var html;
    if (typeof rrIsPhone === 'function' && rrIsPhone()) {
      html = shownRows.map(function (r, ri) {
        var v = jobView(r, ri);
        return '<div class="wb-job" onclick="' + v.open + '" style="cursor:pointer;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:0.7rem 0.8rem;margin-bottom:0.6rem">'
          + '<div style="display:flex;gap:0.6rem;align-items:center">' + v.thumb
          +   '<div style="min-width:0;flex:1"><div style="font-weight:700;overflow-wrap:anywhere">' + v.num + '</div>'
          +   '<div style="font-size:0.8rem;color:var(--text-dim);overflow-wrap:anywhere">' + _esc(v.desc) + '</div></div></div>'
          + '<div style="display:flex;justify-content:space-between;gap:0.5rem;margin-top:0.5rem"><b style="font-size:0.88rem">' + v.need + '</b><span style="font-size:0.75rem;color:var(--text-dim);white-space:nowrap">' + v.date + '</span></div>'
          + (r.parts || []).map(function (pp) {
              return '<div class="wb-part" style="font-size:0.8rem;margin-top:0.3rem;overflow-wrap:anywhere">' + statusHtml(pp)
                + (pp.num ? ' <span style="font-family:var(--font-mono);color:var(--text-dim)">#' + _esc(pp.num) + '</span>' : '')
                + (pp.desc ? ' — ' + _esc(pp.desc) : '') + '</div>';
            }).join('')
          + '</div>';
      }).join('');
    } else {
      var th = 'text-align:left;font-family:var(--font-head);font-size:0.7rem;letter-spacing:0.1em;text-transform:uppercase;color:var(--text-dim);padding:0.5rem 0.75rem;border-bottom:1px solid var(--border)';
      html = '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;overflow-x:auto">'
        + '<table id="wb-bench" style="width:100%;border-collapse:collapse"><thead><tr>' + WB_COLS.map(function (c) { return '<th style="' + th + '">' + c + '</th>'; }).join('') + '</tr></thead>'
        + shownRows.map(function (r, ri) {
            var v = jobView(r, ri);
            var parts = (r.parts && r.parts.length) ? r.parts : [null];
            var n = parts.length;
            var span = n > 1 ? ' rowspan="' + n + '"' : '';
            return '<tbody class="wb-job" onclick="' + v.open + '" style="cursor:pointer" onmouseover="this.style.background=\'var(--surface2)\'" onmouseout="this.style.background=\'\'">'
              + parts.map(function (pp, i) {
                  var pb = i < n - 1 ? ';border-bottom:1px dashed var(--border)' : '';
                  return '<tr>'
                    + (i === 0 ? '<td' + span + ' style="' + td + '"><div style="display:flex;align-items:center;gap:0.6rem"><b class="wb-item-num" style="max-width:11rem;overflow-wrap:break-word">' + v.num + '</b>' + v.thumb + '</div></td>'
                      + '<td' + span + ' style="' + td + ';color:var(--text-mid);min-width:9rem">' + (v.desc && v.desc !== '—' ? _esc(v.desc) : dash) + '</td>'
                      + '<td' + span + ' style="' + td + '">' + v.need + '</td>' : '')
                    + '<td class="wb-part-num" style="' + td + pb + ';font-family:var(--font-mono);font-size:0.82rem;white-space:nowrap">' + (pp && pp.num ? _esc(pp.num) : dash) + '</td>'
                    + '<td style="' + td + pb + '">' + (pp ? statusHtml(pp) : dash) + '</td>'
                    + '<td class="wb-part-desc" style="' + td + pb + '">' + (pp && pp.desc ? _esc(pp.desc) : dash) + '</td>'
                    + (i === 0 ? '<td' + span + ' style="' + td + ';color:var(--text-dim);white-space:nowrap">' + v.date + '</td>' : '')
                    + '</tr>';
                }).join('')
              + '</tbody>';
          }).join('')
        + '</table></div>';
    }
    pg.innerHTML = _dz(head + html);
    if (typeof rrFillRowThumbs === 'function') rrFillRowThumbs(thumbJobs);
  }
  window._wbHistSearch = function (v) { _wbHistQ = String(v || ''); _wbHistTyping = true; _wbBuild(); };
  window._wbHistOpen = function (logId) { window._wbHistoryCtx = null; window._maintEditEntry(logId); };

  // ── v0.9.1751: + Add task / + Add part from the bench itself ──
  // Step 1 is always "which item?" — your owned copies, keyed by inventoryId
  // (the unit), never a row or index.
  // v0.9.2042 ([stated] Brad: "should look just like the maintenance buttons
  // versions … ask that first then switch to the item page maintenance deal"
  // → "yes"): step 2 opens THAT copy's Maintenance card on "Work on it" (as a
  // bench row does) and presses the card's OWN + Add task / + Add a part —
  // the same pop-ups, not look-alikes. Closing them leaves you on the card.
  var _wbPurpose = 'task';
  var _wbPickQ = '';
  var _wbPickAll = null;   // the owned list, built ONCE each time the picker opens (not on every keystroke)
  // ── 2026-10-31: Manufacturer / Scale / Era / Type on the "which item?" step ──
  // [stated] Brad: "need filters here for manufacter, scale, era, type" → "yes".
  // NO second copy of the rules: each copy is asked the SAME question My
  // Collection's list asks (rrChipRowPasses, and rrCopyMakerIs for the makers
  // the catalog does not know — browse.js), of the SAME row the list files it
  // under (_wbRowOf). An option is offered only when picking it shows at least
  // one item, and its number is what picking it shows (the v0.9.1798 / v1878
  // rule of My Collection's pickers). The last choices are kept on this device.
  var _WB_F_KEY = 'lv_wb_pick_filters';
  var _WB_F_LEVELS = ['manufacturer', 'scale', 'era', 'type'];
  function _wbFiltersNone() { return { manufacturer: 'any', scale: 'any', era: 'any', type: '' }; }
  var _wbF = (function () {
    var f = _wbFiltersNone();
    try { var s = JSON.parse(localStorage.getItem(_WB_F_KEY) || 'null'); if (s && typeof s === 'object') _WB_F_LEVELS.forEach(function (l) { if (typeof s[l] === 'string') f[l] = s[l]; }); } catch (e) {}
    return f;
  })();
  function _wbFSave() { try { localStorage.setItem(_WB_F_KEY, JSON.stringify(_wbF)); } catch (e) {} }
  function _wbFOn(l) { return l === 'type' ? !!_wbF.type : (_wbF[l] && _wbF[l] !== 'any'); }
  // The row My Collection files a copy under: its catalog row when the copy sits
  // on one (findMaster — the one resolver; a Row ID answers first), else the
  // typed-in copy's own row, built by the SAME builder the list uses
  // (rrPersonalOnlyRow, browse.js). A catalog row whose shown number is not the
  // copy's (a 2343-P against the 2343 row) is not its row: My Collection draws
  // that copy on its own row too.
  function _wbRowOf(pd) {
    var m = null;
    if (String(pd.era || '') !== 'Manual' && typeof findMaster === 'function') { try { m = findMaster(pd.itemNum, pd.variation, pd); } catch (e) { m = null; } }
    if (m && typeof _displayItemNum === 'function' && _displayItemNum(m) !== String(pd.itemNum)) m = null;
    if (m) return m;
    try { if (typeof rrPersonalOnlyRow === 'function') return rrPersonalOnlyRow(pd); } catch (e2) {}
    return pd;
  }
  function _wbOwned() {
    var out = [];
    Object.keys(state.personalData || {}).forEach(function (k) {
      var pd = state.personalData[k];
      if (!pd || !pd.owned || !pd.itemNum || !pd.inventoryId) return;
      if (typeof _isBoxItemNum === 'function' && _isBoxItemNum(pd.itemNum)) return;
      var m = (typeof findMaster === 'function') ? rrOwnShown(findMaster(pd.itemNum, pd.variation, pd), pd) : null;   // v0.9.1821; ownwords
      out.push({ invId: String(pd.inventoryId), itemNum: String(pd.itemNum), variation: String(pd.variation || ''),
                 road: String((m && m.roadName) || pd.roadName || ''), desc: String((m && m.description) || pd.description || ''),
                 pd: pd, row: _wbRowOf(pd) });
    });
    out.sort(function (a, b) { return a.itemNum.localeCompare(b.itemNum, undefined, { numeric: true }) || a.variation.localeCompare(b.variation); });
    return out;
  }
  // Does copy o pass the filters f? `skip` leaves one level out (to count its
  // options). The question is rrChipRowPasses's, asked as My Collection asks it.
  function _wbPasses(o, f, skip) {
    var mf = skip === 'manufacturer' ? 'any' : (f.manufacturer || 'any');
    var own = mf.indexOf('own:') === 0;
    if (own && !(typeof rrCopyMakerIs === 'function' && rrCopyMakerIs(o.pd, mf.slice(4)))) return false;
    var ch = { manufacturer: own ? 'any' : mf, scale: skip === 'scale' ? 'any' : (f.scale || 'any'), era: skip === 'era' ? 'any' : (f.era || 'any') };
    var ty = skip === 'type' ? '' : (f.type || '');
    if (ch.manufacturer === 'any' && ch.scale === 'any' && ch.era === 'any' && !ty) return true;
    return (typeof rrChipRowPasses === 'function') ? rrChipRowPasses(o.row, o.pd, ch, ty, { owned: true, allEra: true }) : true;
  }
  function _wbSearchHit(o, q) { return !q || (o.itemNum + ' ' + o.road + ' ' + o.desc + ' ' + o.variation).split('*').join('').toLowerCase().indexOf(q) >= 0; }
  // The choices for one level: only what picking would show (with the other
  // three filters and the search kept), each with its number; "Any …" first
  // with the number the level shows when left open; a choice already picked
  // stays on the list even at 0, so the way back is always there.
  function _wbOptions(level, all, q) {
    var base = all.filter(function (o) { return _wbSearchHit(o, q) && _wbPasses(o, _wbF, level); });
    var cand = [];
    var WIC = (typeof window !== 'undefined' && window.WHAT_I_COLLECT) || {};
    if (level === 'manufacturer') {
      var MFs = WIC.MANUFACTURERS || {}, known = {};
      Object.keys(MFs).forEach(function (k) { known[String(MFs[k].label || k).toLowerCase()] = 1; known[k] = 1; cand.push({ id: k, label: (typeof _phLabelFor === 'function') ? _phLabelFor('manufacturer', k) : k }); });
      var ownSeen = {};
      all.forEach(function (o) {   // the makers on your copies the catalog does not know (Ertl, Pittman…)
        var m = o.pd && o.pd.manufacturer ? String(o.pd.manufacturer).trim() : '';
        if (m && !known[m.toLowerCase()] && !ownSeen[m.toLowerCase()]) { ownSeen[m.toLowerCase()] = 1; cand.push({ id: 'own:' + m, label: m }); }
      });
    } else if (level === 'scale') {
      Object.keys(WIC.SCALES || {}).forEach(function (k) { cand.push({ id: k, label: (typeof _phLabelFor === 'function') ? _phLabelFor('scale', k) : k }); });
    } else if (level === 'era') {
      ((typeof _ERA_PERIODS !== 'undefined' && _ERA_PERIODS) || ['prewar', 'postwar', 'modern']).forEach(function (k) { cand.push({ id: k, label: (typeof _phLabelFor === 'function') ? _phLabelFor('era', k) : k }); });
    } else {
      var seenT = {};
      all.forEach(function (o) {
        var t = ''; try { t = (typeof getTypeBucketLabel === 'function') ? getTypeBucketLabel(o.row) : (o.row && o.row.itemType) || ''; } catch (e) {}
        if (t && !seenT[t]) { seenT[t] = 1; cand.push({ id: t, label: t }); }
      });
      cand.sort(function (a, b) { return a.label.localeCompare(b.label); });
    }
    var cur = _wbF[level] || (level === 'type' ? '' : 'any');
    var out = [{ id: level === 'type' ? '' : 'any', label: { manufacturer: 'Any manufacturer', scale: 'Any scale', era: 'Any era', type: 'Any type' }[level], n: base.length }];
    cand.forEach(function (c) {
      var f = {}; f[level] = c.id;
      var n = base.filter(function (o) { return _wbPasses(o, Object.assign({}, _wbFiltersNone(), f)); }).length;
      if (n > 0 || c.id === cur) out.push({ id: c.id, label: c.label, n: n });
    });
    if (_wbFOn(level) && !out.some(function (o) { return o.id === cur; })) out.push({ id: cur, label: cur.replace(/^own:/, ''), n: 0 });
    return out;
  }
  window._wbCloseCard = function () {
    var c = document.getElementById('wb-card'); if (c) c.remove();
    var p = document.getElementById('maint-parts-pop'); if (p) p.remove();
    _wbPickQ = '';
    _wbPickAll = null;
    _wbBuild();
  };
  function _wbOverlay(inner, maxW) {
    var old = document.getElementById('wb-card'); if (old) old.remove();
    document.body.insertAdjacentHTML('beforeend',
      // ── v0.9.1789: the backdrop no longer closes this ────────────────────
      // [stated] Brad's rule from v0.9.1786: "never close if you pick outside."
      // v1786 applied it to fifteen overlays and MISSED these, because the
      // scan that found them looked for one spelling — `e.target === x` on the
      // same line as a `.remove()`. Four overlays wrote it the other way, as an
      // inline `onclick="if(event.target===this)..."` calling a named function,
      // and were never seen. This card is the worst of them: it carries the
      // Add-task form, so a stray tap took a half-typed job name.
      //
      // The scan reads BOTH spellings now, and index.html as well as the .js
      // files, and the rule it enforces is no longer "no overlay WITH TYPED
      // FIELDS hand-rolls a dismissal" but simply "no overlay does" — a rule
      // that needs no judgement about which fields count.
      '<div id="wb-card" style="position:fixed;inset:0;background:var(--scrim);z-index:9600;display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:2rem 1rem">'
      + _cardOpen(maxW || 520) + inner + '</div></div>');
    rrDismissGuard(document.getElementById('wb-card'));   // v0.9.1789 (wires BackStack too)
  }
  window._wbAddTask = function () { _wbPurpose = 'task'; _wbPickAll = null; _wbPick(); };
  window._wbAddPart = function () { _wbPurpose = 'part'; _wbPickAll = null; _wbPick(); };
  window._wbPickSearch = function (v) { _wbPickQ = String(v || ''); _wbPick('caret'); };
  window._wbPickFilter = function (level, v) {
    if (_WB_F_LEVELS.indexOf(level) < 0) return;
    _wbF[level] = String(v == null ? '' : v) || (level === 'type' ? '' : 'any');
    _wbFSave();
    _wbPick('none');
  };
  window._wbPickClear = function () { _wbF = _wbFiltersNone(); _wbFSave(); _wbPick('none'); };
  // focus: undefined = first open (cursor in the search box), 'caret' = typing
  // (cursor stays at the end), 'none' = a filter was changed (no keyboard pop-up)
  function _wbPick(focus) {
    if (!_wbPickAll) _wbPickAll = _wbOwned();
    var all = _wbPickAll;
    var q = _wbPickQ.trim().toLowerCase();
    var list = all.filter(function (o) { return _wbSearchHit(o, q) && _wbPasses(o, _wbF); });
    var anyF = _WB_F_LEVELS.some(_wbFOn);
    var IN = 'width:100%;box-sizing:border-box;padding:0.5rem 0.65rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.88rem;margin-bottom:0.6rem';
    var SEL = 'width:100%;min-width:0;box-sizing:border-box;padding:0.42rem 0.5rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font-body);font-size:0.82rem';
    var selects = _WB_F_LEVELS.map(function (l) {
      var cur = _wbF[l] || (l === 'type' ? '' : 'any');
      var opts = _wbOptions(l, all, q).map(function (o) {
        return '<option value="' + _esc(o.id) + '"' + (o.id === cur ? ' selected' : '') + '>' + _esc(o.label) + ' (' + o.n + ')</option>';
      }).join('');
      var name = { manufacturer: 'Manufacturer', scale: 'Scale', era: 'Era', type: 'Type' }[l];
      return '<select id="wb-f-' + l + '" aria-label="' + name + '" title="' + name + '" onchange="_wbPickFilter(\'' + rrJsArg(l) + '\', this.value)" style="' + SEL + (_wbFOn(l) ? ';border-color:var(--accent);font-weight:600' : '') + '">' + opts + '</select>';
    }).join('');
    // Long numbers (a dealer promo filed under its whole title) wrap inside
    // their own column instead of pushing the list sideways and squeezing the
    // description into a sliver (Brad's screenshot, 2026-10-31).
    var lines = list.slice(0, 60).map(function (o) {
      return '<div onclick="_wbPicked(\'' + rrJsArg(o.invId) + '\')" style="display:flex;gap:0.6rem;align-items:baseline;padding:0.45rem 0.3rem;border-bottom:1px solid var(--border);cursor:pointer" onmouseover="this.style.background=\'var(--surface2)\'" onmouseout="this.style.background=\'\'">'
        + '<b class="wb-pick-num" style="flex:0 0 auto;max-width:42%;overflow-wrap:anywhere">' + _esc(o.itemNum) + '</b>'
        + '<span style="flex:1 1 0;color:var(--text);font-size:0.85rem;min-width:0;overflow-wrap:anywhere">' + _esc(o.road) + (o.desc ? ' <span style="color:var(--text-dim)">' + _esc(o.desc.slice(0, 60)) + '</span>' : '') + (o.variation ? ' <span style="color:var(--text-dim);font-size:0.72rem">var. ' + _esc(o.variation) + '</span>' : '') + '</span>'
        + '</div>';
    }).join('') || '<div style="color:var(--text-dim);font-size:0.85rem;padding:0.6rem 0">' + (all.length ? ('Nothing in your collection matches ' + (anyF && q ? 'those filters and that search.' : anyF ? 'those filters.' : 'that.')) : 'Your collection is empty — add an item first.') + '</div>';
    _wbOverlay(_cardHead('The Workbench · Step 1 of 2', _wbPurpose === 'part' ? 'Add a part — for which item?' : 'Add a task — for which item?', '_wbCloseCard()')
      + '<div id="wb-pick-filters" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0.4rem;margin-bottom:0.45rem">' + selects + '</div>'
      + '<div id="wb-pick-showing" style="display:flex;justify-content:space-between;gap:0.5rem;font-size:0.76rem;color:var(--text-dim);margin-bottom:0.45rem">'
      +   '<span>Showing ' + list.length + ' of ' + all.length + '</span>'
      +   (anyF ? '<a href="#" onclick="event.preventDefault();_wbPickClear()" style="color:var(--t-accent)">Clear filters</a>' : '')
      + '</div>'
      + '<input id="wb-pick-q" type="search" value="' + _esc(_wbPickQ) + '" placeholder="Item number or road name…" oninput="_wbPickSearch(this.value)" style="' + IN + '">'
      + '<div id="wb-pick-list" style="max-height:50vh;max-height:50dvh;overflow-y:auto;overflow-x:hidden">' + lines + (list.length > 60 ? '<div style="color:var(--text-dim);font-size:0.76rem;padding:0.5rem 0.3rem">' + (list.length - 60) + ' more — keep typing, or pick a filter, to narrow it down.</div>' : '') + '</div>');
    var qi = document.getElementById('wb-pick-q');
    if (qi && focus !== 'none') { qi.focus(); if (focus === 'caret') qi.setSelectionRange(qi.value.length, qi.value.length); }
  }
  window._wbPicked = function (invId) {
    var o = _wbOwned().find(function (x) { return x.invId === String(invId); });
    if (!o) return;
    var purpose = _wbPurpose;
    var c = document.getElementById('wb-card'); if (c) c.remove();
    _wbPickQ = '';
    _wbPickAll = null;
    window._wbOpen(o.invId, o.itemNum, '', purpose);
  };
  // the card's OWN buttons, pressed for you once the card is the picked copy's
  // (never another item's — the card is checked by inventoryId first)
  function _wbThenAdd(purpose, invId) {
    if (!document.getElementById('maint-overlay') || !_panelItem) return;
    if (String(window._maintPanelInvId || '') !== String(invId || '')) return;
    if (purpose === 'task') window._maintAddTaskPopup();
    else if (purpose === 'part') window._maintPartsPopup('', (typeof rrNumLabel === 'function' ? rrNumLabel(String(_panelItem.itemNum || ''), _panelItem) : 'No. ' + (String(_panelItem.itemNum || ''))));
  }
  // click a Workbench row -> that item's Maintenance card, straight to Work on it
  window._wbOpen = function (invId, itemNum, focusTaskId, thenAdd) {
    var pd = null;
    if (invId && state.personalData) {
      var k = Object.keys(state.personalData).find(function (kk) { var p = state.personalData[kk]; return p && String(p.inventoryId || '') === String(invId); });
      pd = k ? state.personalData[k] : null;
    }
    // v0.9.2038 (Workbench check 2026-10-28, B19): a row written before
    // inventory IDs (a task or a part with only an item number) used to open
    // the card by NUMBER alone — and numbers repeat across makers, so a Lionel
    // 54's task could open on the Marx 54. The owned copies with that number
    // decide: one → that copy; several → ask which one; none → the number.
    if (!invId && !pd && itemNum && state.personalData) {
      var _n = String(itemNum).trim();
      var _cands = Object.values(state.personalData).filter(function (p) { return p && p.owned !== false && String(p.itemNum || '').trim() === _n && p.inventoryId; });
      if (_cands.length === 1) pd = _cands[0];
      else if (_cands.length > 1 && typeof _partsChooser === 'function') {
        _partsChooser('Which ' + _esc(_n) + ' is this for?', 'This entry was saved before each copy had its own ID.',
          _cands.map(function (c) {
            var _m = (typeof findMaster === 'function') ? rrOwnShown(findMaster(c.itemNum, c.variation, c), c) : null;
            var _e = null; try { _e = (typeof _itemEraKey === 'function') ? _itemEraKey(c) : null; } catch (eK) {}
            var _lbl = (typeof ERAS !== 'undefined' && _e && ERAS[_e]) ? ERAS[_e].label : '';
            return { label: _esc((typeof rrNumLabel === 'function' ? rrNumLabel(c.itemNum, c) : 'No. ' + (c.itemNum)) + (_m && _m.roadName ? ' — ' + _m.roadName : '') + (c.variation ? ' (var. ' + c.variation + ')' : '') + (_lbl ? ' · ' + _lbl : '')),
                     run: function () { window._wbOpen(String(c.inventoryId), c.itemNum, focusTaskId); } };
          }));
        return;
      }
    }
    var num = String((pd && pd.itemNum) || itemNum || '');
    var variation = pd ? String(pd.variation || '') : '';
    var _openInv = invId || (pd && pd.inventoryId) || '';
    window._maintOpenPanel(-1, num, variation, _openInv);
    setTimeout(function () {
      if (typeof window._maintShowGrp === 'function') window._maintShowGrp('work');
      if (thenAdd) _wbThenAdd(thenAdd, _openInv);   // v0.9.2042: + Add task / + Add part from the bench
    }, 30);
    if (focusTaskId) _wbFocusTask(focusTaskId);   // v0.9.1753 (Brad: "take me to the task")
  };
  // v0.9.1753: take the user to one task — used by the Parts Needed page's
  // "For …" link and by Installed when the part sits on a task.
  //
  // v0.9.1788: it used to SCROLL the open panel to the fat task card and flash
  // it. The tasks are a list now and the work happens on a card, so "take me to
  // the task" means OPEN that task's card. Same promise, one step shorter. The
  // wait loop stays: the panel is built asynchronously and the row it is
  // waiting for may not exist for a few hundred milliseconds yet.
  function _wbFocusTask(taskId, tries) {
    tries = tries || 0;
    var el = document.querySelector('.maint-task[data-id="' + String(taskId).replace(/"/g, '') + '"]');
    if (!el) { if (tries < 20) setTimeout(function () { _wbFocusTask(taskId, tries + 1); }, 150); return; }
    if (typeof window._maintOpenTask === 'function') { window._maintOpenTask(taskId); return; }
    try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { el.scrollIntoView(); }
  }
  window._wbBuild = _wbBuild;

  // ════════════════════════════════════════════════════════════════
  //  v0.9.1673 (Brad: "on the item detail page, we need to add the
  //  maintenance card preview here, be able to click on it to view it")
  //  A compact, read-only summary of THIS copy's Maintenance card, sitting
  //  under the description on the detail page: open tasks (with the state
  //  of any part tied to them), loose parts wanted for this unit, the last
  //  service entry, and how many manuals are saved for this number. The
  //  whole card is one click → the real card. app-collection.js owns the
  //  empty placeholder and calls this only for owners/testers with an
  //  owned copy, so nobody else ever sees a thing. Identity is the
  //  inventoryId (the unit), never the row or the index.
  // ════════════════════════════════════════════════════════════════
  var _previewArgs = null;
  window._maintRenderPreview = function (idx, it, pd) {
    var el = document.getElementById('maint-preview');
    if (!el) return;
    if (!_isOwner() || !pd || !pd.owned) { el.innerHTML = ''; return; }
    _previewArgs = { idx: idx, it: it, pd: pd };
    var invId = String(pd.inventoryId || '');
    var num = String((it && it.itemNum) || pd.itemNum || '').trim();
    var variation = String((it && it.variation != null ? it.variation : pd.variation) || '');
    // a quote inside a variation must survive BOTH the attribute decode and
    // the JS string: backslash it for JS first, then HTML-escape the lot
    var openArgs = (typeof idx === 'number' ? idx : -1) + ",'" + _esc(num) + "','" + _esc(variation.replace(/\\/g, '\\\\').replace(/'/g, "\\'")) + "','" + _esc(invId) + "'";
    var line = function (txt) { return '<div style="font-size:0.85rem;color:var(--text);line-height:1.5;padding:0.15rem 0">' + txt + '</div>'; };
    var dim = function (txt) { return '<span style="color:var(--text-dim);font-size:0.76rem">' + txt + '</span>'; };
    var render = function () {
      var box = document.getElementById('maint-preview');
      if (!box) return;   // the detail page moved on while a load was in flight
      var mine = function (l) { return invId ? l.invId === invId : l.itemNum === num; };
      var log = (state.maintLog || []).filter(mine);
      var tasks = log.filter(function (l) { return l.type === 'chore' && l.status === 'open'; })
        .sort(function (a, b) { return (a.dateAdded || '').localeCompare(b.dateAdded || ''); });
      var history = log.filter(function (l) { return !(l.type === 'chore' && l.status === 'open'); })
        .sort(function (a, b) { return (b.dateDone || b.dateAdded || '').localeCompare(a.dateDone || a.dateAdded || ''); });
      var linked = {};
      var body = '';
      var anyPart = false;   // 2026-10-31: was found by searching the drawn text for the old words
      tasks.forEach(function (t) {
        var parts = _taskParts(t.id);
        parts.forEach(function (p) { linked[p.id] = true; });
        var partTxt = parts.map(function (p) {
          var nm = _esc(p.description || p.partNum || 'part');
          return (rrPartStatus(p) === 'bought' ? '✓ ' : '') + _esc(rrPartWord(p)) + ' — ' + nm;   // 2026-10-31: the ONE word list
        }).join(' · ');
        body += line('<b>' + _esc(t.text) + '</b> ' + dim('since ' + _esc(t.dateAdded || '?'))
          + (partTxt ? '<div style="font-size:0.78rem;color:var(--text-mid);margin-left:1.3rem">' + partTxt + '</div>' : ''));
      });
      Object.values(state.partsData || {}).forEach(function (p) {
        var st = rrPartStatus(p);
        if (linked[p.id] || st === 'installed') return;
        if (!(invId ? p.forInv === invId : (p.forItem === num && !p.forInv))) return;
        anyPart = true;
        body += line((st === 'bought' ? '✓ ' : '') + '<b>' + _esc(rrPartWord(p)) + '</b> — ' + _esc(p.description || p.partNum || 'part') + ' ' + dim('Parts Needed list'));
      });
      if (history.length) {
        var h = history[0];
        body += line('<b>Last service:</b> ' + _esc(h.dateDone || h.dateAdded || '') + ' — ' + (h.type === 'part-installed' ? 'installed ' : '') + _esc(h.text)
          + (history.length > 1 ? ' ' + dim('+' + (history.length - 1) + ' more') : ''));
      }
      var docs = state.myManuals ? _docCovers({ itemNum: num }) : null;
      body += line((docs === null ? (_readFailed.docs ? dim('saved manuals could not be read \u2014 check the connection') : dim('loading manuals…'))
        : docs.length ? '<b>' + docs.length + '</b> saved ' + (docs.length === 1 ? 'manual / doc' : 'manuals / docs') + ' for ' + _esc(num)
        : dim('No manuals saved for ' + _esc(num) + ' yet')));
      if (!tasks.length && !history.length && docs !== null && !docs.length && !anyPart) {
        body = line(dim('Nothing on the bench — open the card to add a task, find manuals, or log service.'));
      }
      box.innerHTML = '<div onclick="_maintOpenPanel(' + openArgs + ')" title="Open the Maintenance card" '
        + 'onmouseover="this.style.background=\'var(--surface2)\'" onmouseout="this.style.background=\'var(--surface)\'" '
        + 'style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:0.75rem 0.9rem;margin-top:0.5rem;cursor:pointer">'
        + '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.35rem">'
        +   '<div style="font-family:var(--font-head);font-size:0.7rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--accent2)">Maintenance</div>'
        +   '<div style="font-size:0.72rem;color:var(--text-dim);white-space:nowrap">Open card →</div>'
        + '</div>'
        + body
        + '</div>';
    };
    render();
    // what the card needs but the page may not have loaded yet
    var waits = [];
    if (!state.maintLog) waits.push(_loadLog());
    if (!state.myManuals) waits.push(_loadMyDocs());
    if (waits.length) Promise.all(waits).then(render, render);
  };
  // the panel's × — closes it and brings the preview underneath up to date
  window._maintClosePanel = function () {
    // 2026-11-25 (taskinbox): an open task holds a BackStack step above the
    // panel's own — give it back first, or the next device Back would eat it.
    if (_maintOpenTaskId) { _maintOpenTaskId = null; try { if (window.BackStack && window.BackStack.pop) window.BackStack.pop('maint-task'); } catch (eP) {} }
    var ov = document.getElementById('maint-overlay');
    if (ov) ov.remove();
    if (_previewArgs && document.getElementById('maint-preview')) {
      window._maintRenderPreview(_previewArgs.idx, _previewArgs.it, _previewArgs.pd);
    }
  };

  // v0.9.1847: the Workbench's builder on THE ONE LIST (config.js) — so the
  // menu, Back and the after-update return all fill it in, not just the button.
  window.rrRegisterPage('workbench', function () {
    // v0.9.2038 (Workbench check 2026-10-28, C27): the page asks the gate
    // every time it is shown. Switched off (Vault features tab) or recording
    // mode on, the menu button goes — but Back and the page trail still led
    // here and drew the whole bench. Now it says so and goes to the Dashboard.
    if (!_isOwner()) { _wbBuild(); setTimeout(function () { if (typeof showPage === 'function') showPage('dashboard', null); }, 0); return; }
    _loadLog().then(function(){ _wbBuild(); _wbBadge(); });
    if (!state.myManuals) _loadMyDocs().then(_wbBuild);
    _wbBuild();
  });
  function _wbInjectUI() {
    var main = document.getElementById('main-content');   // v0.9.1657: was querySelector('.main-content') — the element's CLASS is 'main'; null fell back to #app and the page rendered BELOW the billboard (Brad's screenshot)
    if (!main) return false;
    if (!document.getElementById('page-workbench')) {
      var pg = document.createElement('div');
      pg.className = 'page'; pg.id = 'page-workbench';
      main.appendChild(pg);
    }
    var sidebar = document.querySelector('.sidebar');
    if (!sidebar) return false;
    if (!document.getElementById('nav-workbench-btn')) {
      var ymBtn = document.getElementById('nav-yardmaster-btn');
      var refreshBtn = sidebar.querySelector('#refresh-btn');
      var homeSection = (ymBtn && ymBtn.parentElement) || (refreshBtn && refreshBtn.parentElement) || sidebar.querySelector('.nav-section');
      if (!homeSection) return false;
      var btn = document.createElement('button');
      btn.className = 'nav-item'; btn.id = 'nav-workbench-btn';
      btn.setAttribute('data-ctip', (typeof RR_TOOLBOX !== 'undefined' && RR_TOOLBOX.workbenchTip) || 'The Workbench');   // 2026-12-11 toolboxgo: no "Only you see this" — it is everyone's
      btn.onclick = function () { showPage('workbench', this); };   // v0.9.1847: showPage fills it in (THE ONE LIST)
      btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>Workbench<span id="nav-workbench-count" class="nav-badge" style="display:none"></span>';
      if (ymBtn) homeSection.insertBefore(btn, ymBtn);
      else if (refreshBtn) homeSection.insertBefore(btn, refreshBtn);
      else homeSection.appendChild(btn);
    }
    // v0.9.1753: the Parts Bin is the Workbench's fourth tab — no separate page or menu entry.
    // v0.9.2038: the badge's read WAITS for a good pass instead of asking for
    // one. _ensureLogTab now goes through _withTokenRetry, which renews a lapsed
    // pass — and at start-up, with yesterday's pass still saved, that opened a
    // SECOND Google window over the app's own renewal (quiet_renewal_boot_tests
    // B1/B4). A badge count is not worth a sign-in window; it fills in once the
    // app has its pass, the way every other start-up read does.
    (function _wbBadgeWhenSignedIn(n) {
      if (typeof rrPassLapsed === 'function' && rrPassLapsed()) { if (n < 240) setTimeout(function () { _wbBadgeWhenSignedIn(n + 1); }, 1000); return; }
      _loadLog().then(_wbBadge);
    })(0);
    return true;
  }

  (function _wbBoot() {
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      if (tries > 240) { clearInterval(t); return; }
      var appEl = document.getElementById('app');
      if (!appEl || !appEl.classList.contains('active') || !window.state || !state.user || !state.user.email) return;
      // v0.9.1891: a tester's feature list arrives with the backend's answer a
      // few seconds after load — keep waiting for it rather than giving up on
      // the first look. Stand down only once the answer is in and says no.
      if (!_isOwner()) { if (window._subState) clearInterval(t); return; }
      if (_wbInjectUI()) clearInterval(t);
    }, 500);
  })();
  // v0.9.1891: the backend's answer can switch the suite on (a tester moved
  // into the ring) or off (moved out) while the app is open.
  try {
    window.addEventListener('rr:substate', function () {
      if (_isOwner()) { _wbInjectUI(); return; }
      var b = document.getElementById('nav-workbench-btn');
      if (b) b.remove();
    });
  } catch (e) {}

})();
