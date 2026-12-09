// The Rail Roster — app-setup.js
// Extracted from app.js in Session 111 (Round 2 Chunk 12).
// Contents: dynamic UI shell builders, onboarding show/hide helpers,
// user profile UI, Google Sheet creation + header/tab initialization,
// and user-defined tab persistence.
//
// Depends on globals defined in app.js: state, driveCache, gapi, tokenClient,
// PERSONAL_HEADERS, SOLD_HEADERS, FOR_SALE_HEADERS, WANT_HEADERS,
// UPGRADE_HEADERS, EPHEMERA_HEADERS, MY_SETS_HEADERS, (EPHEMERA_TABS: config.js)
// CATALOG_HEADERS, IS_HEADERS, _getPersonalSheetName(), _maybeRenamePersonalSheet(),
// and helpers from sheets.js / drive.js.

// DYNAMIC UI BUILDERS — replaces static HTML in index.html
// ══════════════════════════════════════════════════════════════════

function _buildAuthScreen() {
  var d = document.getElementById('auth-screen');
  if (!d || d.dataset.built) return;
  d.dataset.built = '1';
  // v0.9.997 (Brad): two-column on desktop \u2014 brand + feature blurbs on the
  // left, sign-in card on the right \u2014 so "Continue with Google" is above the
  // fold instead of below it. Stacks back to one column on phones (.auth-wrap
  // media query in app.css). The old duplicate tagline line is gone: it was
  // printed once inside the logo block AND again as .auth-sub. Tagline copy
  // now comes from BRAND_TAGLINE in config.js (single source).
  var _tag = (typeof BRAND_TAGLINE === 'string') ? BRAND_TAGLINE : 'Model Train Collection Tracker';
  // v0.9.1327: counted once in config.js — see BRAND_CATALOG_COUNT. This
  // screen and the Master Catalog page used to disagree (130,000+ vs 60,000+).
  var _cat = (typeof BRAND_CATALOG_COUNT === 'string') ? BRAND_CATALOG_COUNT : '160,000+';
  var _mark = (typeof BRAND_WORDMARK_HTML === 'string') ? BRAND_WORDMARK_HTML
            : 'The <span style="color:var(--t-accent)">Rail</span> Roster';
  d.innerHTML =
    '<div class="auth-wrap">' +
    '<div class="auth-brand">' +
      '<img class="auth-conductor" src="conductor.png" alt="" aria-hidden="true">' +
      '<div class="auth-wordmark">' + _mark + '</div>' +
      '<div class="auth-tagline">' + _tag + '</div>' +
      // v0.9.998 (Brad): blurbs lead with the payoff, not the plumbing.
      '<div class="auth-features">' +
        '<div class="auth-feature">' +
          '<div style="font-size:0.98rem;color:var(--text-mid);line-height:1.55"><strong style="color:#fff">Know exactly what you own</strong><br>Condition, variation, box, price paid \u2014 one record per item.</div>' +
        '</div>' +
        '<div class="auth-feature">' +
          '<div style="font-size:0.98rem;color:var(--text-mid);line-height:1.55"><strong style="color:#fff">Every item, every picture, one list</strong><br>Add photos from your phone or desktop \u2014 they attach to the item automatically.</div>' +
        '</div>' +
        '<div class="auth-feature">' +
          '<div style="font-size:0.98rem;color:var(--text-mid);line-height:1.55"><strong style="color:#fff">' + _cat + ' items already catalogued</strong><br>Lionel, Atlas, MTH, Weaver and more, prewar through modern \u2014 type a number and the details fill in.</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    // v0.9.999 (Brad): the right column is now TWO cards. The top card has ONE
    // job - sign in - so the amber notice has nothing competing with it. The
    // reassurance ("Why Google sign-in?") and the Gmail help moved into a
    // quieter second card below, where secondary material belongs.
    '<div class="auth-col">' +
    '<div class="auth-card">' +
      '<h2>Sign in to get started</h2>' +
      // Google's granular-permissions screen shows the Drive checkbox
      // UNCHECKED by default and an app cannot pre-check it (v0.9.998).
      // Solid amber with dark text: every other element here is light-on-dark,
      // so this is the one block that cannot be skimmed past. Welded to the
      // top of the button (no gap, shared corners) so they read as one unit.
      '<div class="auth-alert">' +
        '<div class="auth-alert-head">One step people miss</div>' +
        '<div class="auth-alert-body">Google\'s next screen has a <strong>checkbox for Google Drive</strong>. <u>Tick it</u> — that\'s what lets us create your collection sheet. It stays unticked unless you tap it.</div>' +
      '</div>' +
      '<button class="btn-google btn-google-welded" onclick="handleSignIn()">' +
        '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">' +
          '<path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>' +
          '<path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>' +
          '<path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>' +
          '<path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>' +
        '</svg>' +
        'Continue with Google' +
      '</button>' +
      // v0.9.1893 (Brad, 2026-10-08): NO Gmail help on the app's sign-in
      // screen. "the users i have now already have their gmail account. New
      // ones will be using the website, so just remove it all together."
      // The help lives on the website (sales page / FAQ) instead. The guide's
      // code and words stay (gmail-help.js, GMAIL_HELP in onboarding-config.js)
      // for the website to reuse; only the two buttons here are gone.
      // v0.9.999: the old 4-line permissions paragraph said the same thing as
      // the amber block three lines above it - two warnings about one
      // permission dilute each other. One line now; the alert carries it.
      '<p class="auth-note">The app can only touch the files it makes for you. We never see your password.</p>' +
      // v0.9.939 (Brad): consent line - agreement belongs at sign-in, BEFORE
      // an account exists. Links also live in Preferences > About.
      '<p style="font-size:0.72rem;color:var(--text-dim);margin-top:0.6rem;line-height:1.5">By continuing, you agree to our ' +
        '<a href="/terms/" target="_blank" rel="noopener" style="color:var(--accent2);text-decoration:none">Terms of Service</a> and ' +
        '<a href="/privacy/" target="_blank" rel="noopener" style="color:var(--accent2);text-decoration:none">Privacy Policy</a>.</p>' +
    '</div>' +
    // ── Secondary card: reassurance + help, deliberately quieter ──────────
    '<div class="auth-help-card">' +
      '<div class="auth-help-title">Questions before you sign in?</div>' +
      '<div class="auth-help-q">Why Google sign-in?</div>' +
      '<p class="auth-help-a">Your collection lives in <strong style="color:var(--text)">your own Google Sheet</strong> and your photos in <strong style="color:var(--text)">your own Google Drive</strong> — nothing is kept on our servers.</p>' +
    '</div>' +
    '</div>';
}

// v0.9.1285: _buildSetupScreen removed — see the note in app-auth.js's
// initGoogle. Its Set Up button was the only path to completeSetup(),
// which was therefore unreachable too (left in place, written up for
// audit round 3 rather than removed the same night it was discovered).
//
// v0.9.1290: completeSetup() removed as well, with Brad's approval. It was not
// merely unreachable, it was SUPERSEDED: it asked a new user to paste a Master
// Sheet ID and a Personal Sheet ID by hand, and the app has not needed either
// for a long time. initGoogle now resolves the master from config and either
// finds the user's collection sheet or calls createPersonalSheet() to make one
// — which runs the same initPersonalSheet() header setup completeSetup() used
// to run, without ever asking. There is no first-run flow to revive here; the
// automatic one IS the first-run flow. See §239, which fails if a manual
// sheet-ID paste ever comes back without a decision to bring it back.

function _buildAppShell() {
  var app = document.getElementById('app');
  if (!app || document.querySelector('.header')) return;
  // Build header
  var header = document.createElement('header');
  header.className = 'header';
  header.innerHTML =
    // 2026-11-08 (R7 listlayout): ☰ — on a tablet the left menu folds away behind it
    // (rrMenuFoldSync below); hidden everywhere else by app.css.
    '<button type="button" id="rr-menu-btn" class="rr-menu-btn" aria-label="Menu" title="Menu" aria-expanded="false" onclick="rrMenuToggle()">\u2630</button>' +
    '<div class="header-logo" style="display:flex;align-items:flex-end;gap:0.6rem;align-self:stretch;height:100%">' +
      /* v0.9.1259 (audit 2026-08-02, finding 5): the "?v=203" that used to be
         here meant this image was never once served from cache. sw.js
         precaches "./img/conductor-header.png" bare, and a cache is keyed by
         the whole URL — so the stamped request and the bare precache entry
         were two different keys and never met. Offline, the mascot at the top
         of every screen was a broken image. The stamp was also about a
         thousand deploys stale, because it lived in a JavaScript string
         rather than in index.html and so was never swept. Bumping CACHE_NAME
         is what busts images; they need no stamp of their own. */
      '<img src="img/conductor-header.png" alt="" aria-hidden="true" style="height:55px;width:auto;flex-shrink:0;display:block;filter:drop-shadow(0 0 5px rgba(190,195,205,0.45)) drop-shadow(0 0 14px rgba(190,195,205,0.25))">' +   /* v0.9.914 (Brad): mascot +15% (48->55px) */
      '<div style="font-family:var(--font-head);font-size:1.8rem;font-weight:700;color:var(--cream);letter-spacing:0.06em;text-transform:uppercase;line-height:1;padding-bottom:6px">The <span style="color:var(--cream)">Rail</span> Roster</div>' +
    '</div>' +
    // v0.9.2071 (TRR Pro release 5): the collections drop-down's place, beside
    // the logo. Empty — and so invisible — unless collections are switched on
    // (collections-ui.js rrCollUiPaint).
    '<div id="rr-coll-slot" class="rr-coll-slot"></div>' +
    '<div class="header-right" style="position:relative">' +
      '<div class="user-chip" id="user-chip" onclick="toggleAccountMenu()" role="button" aria-haspopup="true">' +
        '<div class="user-avatar" id="user-avatar">?</div>' +
        '<span id="user-name">Loading\u2026</span>' +
        '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="margin-left:2px;opacity:0.6"><polyline points="6 9 12 15 18 9"/></svg>' +
      '</div>' +
      '<div class="account-menu" id="account-menu" style="display:none">' +
        '<div class="account-menu-header">' +
          '<div class="account-menu-avatar" id="account-menu-avatar"></div>' +
          '<div>' +
            '<div class="account-menu-name" id="account-menu-name"></div>' +
            '<div class="account-menu-email" id="account-menu-email"></div>' +
          '</div>' +
        '</div>' +
        '<div class="account-menu-divider"></div>' +
        '<button class="account-menu-item" onclick="toggleAccountMenu(); showPage(\'contacts\', null)">' +   // contacts hook (Brad: above Preferences)
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>' +
          'Contacts' +
        '</button>' +
        '<button class="account-menu-item" id="menu-install-app" style="display:none" onclick="_pwaInstall()">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>' +
          'Install on this device' +
        '</button>' +
        '<button class="account-menu-item" onclick="toggleAccountMenu(); showPage(\'prefs\', null); buildPrefsPage()">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>' +
          'Preferences' +
        '</button>' +
        // v0.9.1414 (Brad): Help had NO route on a phone at all — the "Need
        // Help?" conductor lives in the sidebar, and the sidebar is hidden at
        // phone width. This calls the SAME tutToggleMenu() the conductor does,
        // so there is one help system with two doors, not a second list that
        // can drift out of step with the first.
        '<button class="account-menu-item" id="menu-help-btn" onclick="toggleAccountMenu(); if (typeof tutToggleMenu === \'function\') tutToggleMenu();">' +
          // v0.9.1422 (Brad: "the help icon is half of a question mark"): this
          // glyph draws its dot as a 0.01px line and its curve open-ended, so
          // it NEEDS round line caps — without stroke-linecap the dot renders
          // as nothing and the hook looks cut off. The neighbors are closed
          // shapes and survive; this was the only icon in the app drawn that way.
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>' +
          'Help' +
        '</button>' +
        '<button class="account-menu-item account-menu-signout" onclick="handleSignOut()">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>' +
          'Sign Out' +
        '</button>' +
      '</div>' +
    '</div>';
  app.insertBefore(header, app.firstChild);
  // Build app-body wrapper with sidebar + main placeholder
  var appBody = document.createElement('div');
  appBody.className = 'app-body';
  var nav = document.createElement('nav');
  nav.className = 'sidebar';
  nav.innerHTML =
    '<div class="nav-section">' +
      '<button class="nav-item active" onclick="showPage(\'dashboard\', this)" data-ctip="This will take you to the main page so you can navigate to where you want to go!">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>' +
        'Dashboard' +
      '</button>' +
    '</div>' +
    '<div class="nav-section">' +
      '<button class="nav-item" onclick="showPage(\'browse\', this); filterOwned()" data-ctip="This is your inventory list.">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>' +
        'My Collection<span class="nav-badge" id="nav-owned" style="background:#f8e8c0;color:#1a1a1a">\u2014</span>' +
      '</button>' +
      '<button class="nav-item" onclick="showPage(\'upgrade\', this); buildUpgradePage();" data-ctip="Things you\'re looking for \u2014 want list + upgrade targets, combined.">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
        'Want / Upgrade<span class="nav-badge" id="nav-wishlist-count" style="background:#f8e8c0;color:#1a1a1a">\u2014</span>' +
      '</button>' +
      '<button class="nav-item" onclick="showPage(\'forsale\', this); buildForSalePage();" data-ctip="Items you have listed for sale.">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>' +
        'For Sale<span class="nav-badge" id="nav-forsale" style="background:#f8e8c0;color:#1a1a1a">\u2014</span>' +
      '</button>' +
      '<button class="nav-item" onclick="showPage(\'parts\', this); buildPartsPage();" data-ctip="Parts you need to track down \u2014 bring this to a show.">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>' +
        'Parts Needed<span class="nav-badge" id="nav-parts" style="background:#f8e8c0;color:#1a1a1a">\u2014</span>' +
      '</button>' +
      '<button class="nav-item" onclick="showPage(\'browse\', this); resetFilters(); renderBrowse();" data-ctip="Opens the cataloged item master list.">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>' +
        'Master Catalog' +
      '</button>' +
    '</div>' +
    '<div class="nav-section">' +
      (window.MARKET_ENABLED ? '<button class="nav-item" onclick="showPage(\'vault\', this); vaultRenderPage()" data-page="vault" data-ctip="Community market values, buy/sale trends, and rarity scores.">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9,22 9,12 15,12 15,22"/></svg>' +
        'Collector\'s Market' +
      '</button>' : '') +
      '<button class="nav-item" onclick="showPage(\'tools\', this)" data-ctip="Smart tools to group items and build sets from your collection.">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>' +
        'Collection Tools' +
      '</button>' +
      '<button class="nav-item" onclick="showPage(\'reports\', this)" data-ctip="Generate reports for insurance, want lists, and more.">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>' +
        'Reports' +
      '</button>' +
      '<button class="nav-item" onclick="showPage(\'sold\', this)" data-ctip="Items you have sold.">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>' +
        'Sold Items<span class="nav-badge" id="nav-sold" style="background:#f8e8c0;color:#1a1a1a">\u2014</span>' +
      '</button>' +
      '<button class="nav-item" onclick="showPage(\'prefs\', this); buildPrefsPage()" data-ctip="Customize the app to your liking.">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>' +
        'Preferences' +
      '</button>' +
    '</div>' +
    // v0.9.1813 (Brad, release walk-through: Sync / Contact / Need Help? "look
    // switched off"): these three used --text-dim, the palette's dimmest tone,
    // while every .nav-item above them idles at --text-mid. Same tone now.
    '<div class="nav-section" style="padding-top:0.5rem;border-top:1px solid var(--border)">' +
      '<button id="refresh-btn" onclick="forceRefreshData()" data-ctip="Reload your data straight from your sheet."' +
        ' style="display:flex;align-items:center;gap:0.6rem;padding:0.42rem 0.75rem;border-radius:7px;color:var(--text-mid);font-size:0.82rem;background:none;border:none;width:100%;cursor:pointer;text-align:left;font-family:var(--font-body);font-weight:700"' +
        ' onmouseover="this.style.background=\'rgba(255,255,255,0.06)\';this.style.color=\'var(--text)\'"' +
        ' onmouseout="this.style.background=\'none\';this.style.color=\'var(--text-mid)\'">' +
        '<svg id="refresh-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>' +
        'Sync from Sheet' +
      '</button>' +
      '<button onclick="showContactModal()"' +
        ' style="display:flex;align-items:center;gap:0.6rem;padding:0.42rem 0.75rem;border-radius:7px;color:var(--text-mid);font-size:0.82rem;background:none;border:none;width:100%;cursor:pointer;text-align:left;font-family:var(--font-body);font-weight:700"' +
        ' onmouseover="this.style.background=\'rgba(255,255,255,0.06)\';this.style.color=\'var(--text)\'"' +
        ' onmouseout="this.style.background=\'none\';this.style.color=\'var(--text-mid)\'">' +
        '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>' +
        'Contact' +
      '</button>' +
    '</div>';
  // Move existing main content into app-body
  var existingMain = app.querySelector('main, .main, #main-content');
  appBody.appendChild(nav);
  if (existingMain) {
    app.removeChild(existingMain);
    appBody.appendChild(existingMain);
  }
  app.appendChild(appBody);
  // R7: the shade behind the folded-out menu (tablet); a tap on it folds the menu away
  var scrim = document.createElement('div');
  scrim.id = 'rr-menu-scrim';
  scrim.onclick = function () { rrMenuClose(); };
  appBody.appendChild(scrim);
  // R7: picking a page from the folded-out menu folds it away again. The page it
  // opened has pushed its own history step above the menu's, so the menu's entry
  // is DROPPED, never rewound (a rewind would undo the page just picked).
  nav.addEventListener('click', function (e) {
    if (!document.documentElement.classList.contains('rr-menu-open')) return;
    var b = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!b) return;
    _rrMenuShut();
    if (window.BackStack && typeof BackStack.drop === 'function') BackStack.drop('rr-menu-drawer');
  });
  rrMenuFoldSync();
  rrMenuWidthInit(nav);   // menuwidth: the drag edge beside the menu, and the saved width
  // v0.9.1209: the collector's own marks. appearance.js runs before the shell
  // exists, so its boot call can only reach the watermark — the header and
  // sidebar marks need a shell to hang on. This is that one call, made at the
  // moment there is something to hang them on.
  if (typeof window.applyBranding === 'function') window.applyBranding();
  // v0.9.1230: once the app is up and usable, ask Drive one small question —
  // has the look changed since this device last saw it? Never before the
  // shell exists, and never on the critical path.
  if (typeof window.rrOutboxStart === 'function') window.rrOutboxStart();
  if (typeof window.rrLookCheckLater === 'function') window.rrLookCheckLater();
  // v0.9.1416: "Install on this device" lives in the account menu THIS
  // function just built. app-misc.js used to ask a fixed 3 seconds after page
  // load — always before sign-in finished, so it always found nothing and gave
  // up. Asking here means asking at the one moment the menu is guaranteed to
  // exist, on every device, however slow the sign-in was.
  if (typeof window._pwaMenuInit === 'function') window._pwaMenuInit();
}

// ── THE FOLDING MENU (2026-11-08, R7 listlayout; Brad's iPad: the desktop menu
// took a quarter of the screen beside the lists) ─────────────────────────────
// On a TABLET (config.js rrIsTablet — iPad upright and sideways) the left menu
// folds away behind ☰ and the page gets the full width. ONE decider:
// <html class="rr-menu-fold"> (set only here); <html class="rr-menu-open"> while
// it is folded out. A phone keeps its bottom bar; a computer keeps the menu.
// The device Back button folds it away (BackStack), as does a tap on the shade,
// picking a page, or ☰ again.
function rrMenuFoldSync() {
  var html = document.documentElement;
  var fold = (typeof rrIsTablet === 'function') && rrIsTablet();
  html.classList.toggle('rr-menu-fold', !!fold);
  if (!fold && html.classList.contains('rr-menu-open')) rrMenuClose();
}
function rrMenuOpen() {
  var html = document.documentElement;
  if (!html.classList.contains('rr-menu-fold') || html.classList.contains('rr-menu-open')) return;
  html.classList.add('rr-menu-open');
  var b = document.getElementById('rr-menu-btn'); if (b) b.setAttribute('aria-expanded', 'true');
  if (window.BackStack) BackStack.push('rr-menu-drawer', function () { _rrMenuShut(); });
}
function _rrMenuShut() {
  document.documentElement.classList.remove('rr-menu-open');
  var b = document.getElementById('rr-menu-btn'); if (b) b.setAttribute('aria-expanded', 'false');
}
function rrMenuClose() {
  if (!document.documentElement.classList.contains('rr-menu-open')) return;
  _rrMenuShut();
  if (window.BackStack && typeof BackStack.has === 'function' && BackStack.has('rr-menu-drawer')) BackStack.pop('rr-menu-drawer');
}
function rrMenuToggle() {
  if (document.documentElement.classList.contains('rr-menu-open')) rrMenuClose(); else rrMenuOpen();
}
if (typeof window !== 'undefined') {
  window.rrMenuFoldSync = rrMenuFoldSync; window.rrMenuOpen = rrMenuOpen;
  window.rrMenuClose = rrMenuClose; window.rrMenuToggle = rrMenuToggle;
  window.addEventListener('resize', function () {
    try { if (document.getElementById('rr-menu-btn')) rrMenuFoldSync(); } catch (e) {}
    try { _rrMenuOnResize(); } catch (e) {}   // menuwidth: the menu fits the new window (a third at most)
  });
}

// ── THE MENU'S WIDTH (2026-11-29, menuwidth; a customer: "ability to resize the
// left navigation panel ... a bit more screen real estate") ──────────────────
// On a COMPUTER — the menu beside the page: not folded (tablet), not hidden
// (phone) — its right edge (#rr-menu-edge) drags. ONE value, the account setting
// RR_MENU_WIDTH.key (config file): '' = the usual width (app.css --sidebar-w),
// 'slim' = icons only, else a width in px. ONE painter, rrMenuWidthApply — the
// drag, the keys, a reload, a window resize, a change of text size, a font that
// arrives late, a menu row added later and a setting arriving from another
// computer all paint through it. Never narrower than the words: the longest row
// is MEASURED (cached; measured again when a row, the text size or a font
// changes); narrower than that snaps to icons only. When the width really
// changes the page is told the way a window resize tells it (one 'resize'
// event), so everything that fits itself to the room it has — the pinned column
// titles, the sideways scroll bar, list-or-cards, the dashboard, the watermark —
// fits again. Nothing is told page by page.
// Painted on the MENU itself (--sidebar-w and .rr-menu-slim on .sidebar), never
// on <html>: config.js re-checks every text colour whenever <html>'s style or
// class changes (rrSyncInk), and a drag must not do that once a frame.
var _rrMenuDrag = null;        // the drag in progress, else null (nothing repaints from the setting during it)
var _rrMenuPainted = '';       // what was last painted ('', 'slim' or px; '' = the usual width the page starts with) — the page is told only on a change
var _rrMenuTellSoon = 0;
var _rrMenuWords = null;       // the measured width the words need, else null (measure again)
var _rrMenuRefitSoon = 0;
var _rrMenuMO = null;
var _rrMenuShowWords = false;  // the guided tour points into the menu: the words show for now, nothing is saved
var _rrMenuBarW = -1;          // the menu's scroll bar + border when the words were measured
var _rrMenuHadSize = false;    // the menu had a size at the last look (the watcher paints it when it first gets one)
function _rrMenuSaved() {
  try { return String((typeof rrPrefRead === 'function' ? rrPrefRead(RR_MENU_WIDTH.key) : localStorage.getItem(RR_MENU_WIDTH.key)) || ''); }
  catch (e) { return ''; }
}
function _rrMenuUsual() { return Math.round(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w')) || 0); }
function _rrMenuBeside(nav) {
  if (typeof rrMenuWidthOn !== 'function' || !rrMenuWidthOn()) return false;   // the switch (config file): off = the menu exactly as before
  return !!nav && !document.documentElement.classList.contains('rr-menu-fold') && getComputedStyle(nav).display !== 'none';
}
// Laid out at all? Behind the sign-in screen the menu exists but has no size —
// nothing can be measured then; the watcher paints it when it appears.
function _rrMenuShown(nav) { return !!nav && nav.getClientRects().length > 0; }
// The width the words need: every row laid out at its natural width (a copy,
// marked .rr-menu-measure so app.css shows it in full words even in the
// icons-only menu, and keeping its id for this one synchronous moment so an
// id-styled row — Need Help? — measures as it looks), plus the section's side
// padding and any scroll bar.
function _rrMenuWordsNeed(nav) {
  if (_rrMenuWords !== null) return _rrMenuWords;
  var need = 0;
  nav.querySelectorAll('.nav-section').forEach(function (sec) {
    var cs = getComputedStyle(sec), pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    Array.prototype.slice.call(sec.children).forEach(function (row) {
      if (row.classList.contains('rr-menu-measure') || getComputedStyle(row).display === 'none') return;
      var c = row.cloneNode(true);
      c.classList.add('rr-menu-measure');
      c.style.width = 'max-content'; c.style.position = 'absolute'; c.style.visibility = 'hidden'; c.style.left = '0'; c.style.top = '0';
      sec.appendChild(c);
      need = Math.max(need, c.getBoundingClientRect().width + pad);
      c.remove();
    });
  });
  if (_rrMenuMO) _rrMenuMO.takeRecords();   // the copies came and went: not a change to the menu
  _rrMenuBarW = nav.offsetWidth - nav.clientWidth;
  var bar = _rrMenuBarW - (parseFloat(getComputedStyle(nav).borderRightWidth) || 0);
  _rrMenuWords = Math.ceil(need + Math.max(0, bar));
  return _rrMenuWords;
}
function _rrMenuLimits(nav) {
  var C = RR_MENU_WIDTH, words = _rrMenuWordsNeed(nav);
  return { words: words, widest: Math.max(words, Math.min(C.widest, Math.floor(window.innerWidth * C.widestShare))) };
}
// A dragged width → the value to keep: narrower than the words snaps to the
// words, or (past halfway to the icons) to icons only; close to the usual width
// IS the usual width ('' — so a change to the usual width reaches this person too).
function _rrMenuDecide(raw, lim) {
  if (raw < lim.words) return raw < (lim.words + RR_MENU_WIDTH.slim) / 2 ? 'slim' : String(lim.words);
  var w = Math.round(Math.min(raw, lim.widest));
  return Math.abs(w - _rrMenuUsual()) <= RR_MENU_WIDTH.snapUsual ? '' : String(w);
}
function _rrMenuNow(nav) {
  return nav.classList.contains('rr-menu-slim') ? RR_MENU_WIDTH.slim : Math.round(parseFloat(getComputedStyle(nav).width) || 0);
}
function _rrMenuTellPage() {
  if (_rrMenuTellSoon) return;
  _rrMenuTellSoon = requestAnimationFrame(function () {
    _rrMenuTellSoon = 0;
    try { window.dispatchEvent(new Event('resize')); } catch (e) {}
  });
}
// THE painter. v given = paint that (the drag); no v = paint the saved setting
// (not while a drag is in progress). Tells the page when what is painted changed.
function rrMenuWidthApply(v) {
  if (typeof RR_MENU_WIDTH === 'undefined') return;
  var C = RR_MENU_WIDTH;
  var nav = document.querySelector('.sidebar'), edge = document.getElementById('rr-menu-edge');
  if (!nav) return;
  // menuall (2026-12-01): recording mode (Brad's help videos) paints the USUAL width, never his own saved
  // one, so a video shows the menu a new member has. The edge stays: every member has it.
  if (v === undefined) { if (_rrMenuDrag) return; v = (typeof rrRecordingMode === 'function' && rrRecordingMode()) ? '' : _rrMenuSaved(); }
  if (_rrMenuShowWords && v === 'slim') v = '';
  var beside = _rrMenuBeside(nav);
  if (beside && !_rrMenuShown(nav)) return;
  var slim = beside && v === 'slim', px = '', lim = null;
  nav.classList.toggle('rr-menu-slim', slim);
  if (beside) lim = (_rrMenuDrag && _rrMenuDrag.lim) || _rrMenuLimits(nav);
  if (slim) px = C.slim;
  else if (beside) {
    var n = v === '' ? 0 : parseInt(v, 10);
    if (n > 0) px = Math.max(lim.words, Math.min(n, lim.widest));
    else if (lim.words > _rrMenuUsual()) px = lim.words;   // bigger text: the usual width widens to fit its words
  }
  if (px === '') nav.style.removeProperty('--sidebar-w'); else nav.style.setProperty('--sidebar-w', px + 'px');
  if (edge) {
    edge.hidden = !beside;
    if (beside) {
      var now = _rrMenuNow(nav);
      edge.setAttribute('aria-valuemin', String(C.slim));
      edge.setAttribute('aria-valuemax', String(lim.widest));
      edge.setAttribute('aria-valuenow', String(now));
      edge.setAttribute('aria-valuetext', slim ? C.valueSlim : (v === '' ? C.valueUsual : C.valuePx.replace('{n}', now)));
    }
  }
  var painted = slim ? 'slim' : String(px);
  if (painted !== _rrMenuPainted && !_rrMenuDrag) _rrMenuTellPage();
  _rrMenuPainted = painted;
}
// A window resize: the widest allowed may change (a third of the window), and a
// scroll bar may come or go in the menu (then the words are measured again).
function _rrMenuOnResize() {
  var nav = document.querySelector('.sidebar');
  if (nav && _rrMenuWords !== null && nav.offsetWidth - nav.clientWidth !== _rrMenuBarW) _rrMenuWords = null;
  rrMenuWidthApply();
}
// Something in or around the menu changed size or content: measure the words
// again and repaint, once, on the next frame.
function rrMenuWidthRefit() {
  _rrMenuWords = null;
  if (_rrMenuRefitSoon) return;
  _rrMenuRefitSoon = requestAnimationFrame(function () { _rrMenuRefitSoon = 0; rrMenuWidthApply(); });
}
// The guided tour points into the menu → the words show (icons only comes back after).
function rrMenuShowWords(on) {
  on = !!on;
  if (on === _rrMenuShowWords) return;
  _rrMenuShowWords = on;
  rrMenuWidthApply();
}
function _rrMenuSave(v) {
  if (typeof rrPrefWrite === 'function') rrPrefWrite(RR_MENU_WIDTH.key, v); else { try { localStorage.setItem(RR_MENU_WIDTH.key, v); } catch (e) {} }
  rrMenuWidthApply(v);
}
// The drag edge, and the watchers: built once, beside the menu, by the shell builder.
function rrMenuWidthInit(nav) {
  if (!nav || !nav.parentNode || document.getElementById('rr-menu-edge') || typeof RR_MENU_WIDTH === 'undefined') return;
  var C = RR_MENU_WIDTH;
  var edge = document.createElement('div');
  edge.id = 'rr-menu-edge';
  edge.setAttribute('role', 'separator');
  edge.setAttribute('aria-orientation', 'vertical');
  edge.setAttribute('tabindex', '0');
  edge.setAttribute('aria-label', C.edgeWords);
  edge.title = C.edgeWords;
  edge.hidden = true;   // shown by the painter only where it applies (a computer, the switch on, the menu laid out)
  nav.parentNode.insertBefore(edge, nav.nextSibling);
  function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(false); } }
  function onBlur() { end(false); }
  function end(keep) {
    var d = _rrMenuDrag; if (!d) return;
    _rrMenuDrag = null;
    document.body.classList.remove('rr-menu-dragging');
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('blur', onBlur);
    try { edge.releasePointerCapture(d.id); } catch (e) {}
    if (d.v === null) return;   // no real movement (a click, half of a double-click): nothing changed
    if (keep && d.v !== d.start) _rrMenuSave(d.v);
    else rrMenuWidthApply();
    _rrMenuTellPage();
  }
  edge.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 || !_rrMenuBeside(nav) || !_rrMenuShown(nav)) return;
    e.preventDefault();
    _rrMenuDrag = { id: e.pointerId, x: e.clientX, w: _rrMenuNow(nav), start: _rrMenuSaved(), lim: _rrMenuLimits(nav), v: null };
    try { edge.setPointerCapture(e.pointerId); } catch (x) {}
    document.body.classList.add('rr-menu-dragging');
    window.addEventListener('keydown', onKey, true);   // Escape puts it back — without moving the keyboard's place
    window.addEventListener('blur', onBlur);            // the window lost: the button-up may never come
  });
  edge.addEventListener('pointermove', function (e) {
    var d = _rrMenuDrag; if (!d) return;
    if (!(e.buttons & 1)) { end(true); return; }   // the button is up and its pointerup was lost
    var dx = e.clientX - d.x;
    if (d.v === null && Math.abs(dx) < C.deadZone) return;   // a wobble during a click is not a drag
    var v = _rrMenuDecide(d.w + dx, d.lim);
    if (v === d.v) return;
    d.v = v;
    rrMenuWidthApply(v);
    _rrMenuTellPage();   // as a window resize would, at most once a frame
  });
  edge.addEventListener('pointerup', function () { end(true); });
  edge.addEventListener('pointercancel', function () { end(false); });
  edge.addEventListener('lostpointercapture', function () { end(true); });
  edge.addEventListener('dblclick', function () { _rrMenuSave(''); });
  edge.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'Enter') { e.preventDefault(); e.stopPropagation(); _rrMenuSave(''); return; }
    if (k !== 'ArrowLeft' && k !== 'ArrowRight' && k !== 'Home' && k !== 'End') return;
    e.preventDefault();
    if (!_rrMenuBeside(nav) || !_rrMenuShown(nav)) return;
    var lim = _rrMenuLimits(nav), slim = nav.classList.contains('rr-menu-slim'), now = _rrMenuNow(nav), w;
    if (k === 'Home') { _rrMenuSave('slim'); return; }
    if (k === 'End') w = lim.widest;
    else if (k === 'ArrowLeft') { if (slim || now <= lim.words) { _rrMenuSave('slim'); return; } w = Math.max(lim.words, now - C.step); }
    else w = slim ? lim.words : Math.min(now + C.step, lim.widest);
    _rrMenuSave(Math.abs(w - _rrMenuUsual()) <= C.snapUsual && w >= lim.words ? '' : String(w));
  });
  // The watchers. A row added later (Photo Inbox, Report a problem, the owner's
  // pages), a count that grows ("999" → "1,234"), the menu appearing from behind
  // the sign-in screen, a web font arriving late: each can change what the words
  // need, so each measures again.
  try { _rrMenuMO = new MutationObserver(rrMenuWidthRefit); _rrMenuMO.observe(nav, { childList: true, characterData: true, subtree: true }); } catch (e) {}
  try {   // the menu getting a size for the first time (the app showing from behind the sign-in screen)
    if (typeof ResizeObserver === 'function') new ResizeObserver(function () {
      var has = _rrMenuShown(nav) && nav.offsetWidth > 0;
      if (has && !_rrMenuHadSize) { _rrMenuWords = null; rrMenuWidthApply(); }   // at once: the first frame shows the right width
      _rrMenuHadSize = has;
    }).observe(nav);
  } catch (e) {}
  try { if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', rrMenuWidthRefit); } catch (e) {}
  rrMenuWidthApply();
}
// The icons-only menu names its pages: the hover tip (tutorial.js, the one tip
// engine) asks which menu row the mouse is on, and what that row is called.
function rrMenuSlimItem(el) {
  if (!el || !el.closest) return null;
  var nav = el.closest('.sidebar');
  if (!nav || !nav.classList.contains('rr-menu-slim')) return null;
  return el.closest('.sidebar .nav-section > button, .sidebar .nav-section > [role="button"]');
}
function rrMenuItemName(row) {
  if (!row) return '';
  var lab = row.querySelector && row.querySelector('#tut-help-label');
  if (lab) return String(lab.textContent || '').trim();
  var t = '';
  Array.prototype.forEach.call(row.childNodes || [], function (n) { if (n.nodeType === 3) t += n.nodeValue; });
  return t.replace(/\s+/g, ' ').trim();
}
if (typeof window !== 'undefined') {
  window.rrMenuWidthApply = rrMenuWidthApply; window.rrMenuWidthInit = rrMenuWidthInit; window.rrMenuWidthRefit = rrMenuWidthRefit;
  window.rrMenuShowWords = rrMenuShowWords; window.rrMenuSlimItem = rrMenuSlimItem; window.rrMenuItemName = rrMenuItemName;
}

// ── OAuth + sign-in helpers moved to app-auth.js (Session 110, Round 2 Chunk 11) ──
// ══════════════════════════════════════════════════════════════
// Contextual hints (Option D). (The 2026-04-14 welcome card is gone since
// v0.9.1893 — first run is showOnboarding() below, then the guided tour.)
//
// maybeShowContextualHint(spotId, message, anchorEl) — shows a small
//   dismissable hint banner once per spotId. Persists dismissal in
//   localStorage. Used by empty-state list pages.
//
// resetContextualHints() — un-dismisses all hints (Preferences action).
// ══════════════════════════════════════════════════════════════
// ── Misc helpers state moved to app-misc.js (Session 110, Round 2 Chunk 10) ──

// ── Token receipt / lifecycle / sign-out / account menu moved to app-auth.js (Session 110, Round 2 Chunk 11) ──

// Session 112: community opt-in is now Screen 3 of the onboarding flow
// (see onboarding.js). closeOnboarding only handles the legacy fallback
// overlay; the surprise-popup behavior is gone — no more auto-fired modal.
function closeOnboarding() { var o = document.getElementById("onboarding-overlay"); if (o) o.remove(); }

// Runs go() once the subscription answer (vault.js subCheck → rr:substate)
// says the app is open to this account — trial, paid, beta, owner, or
// enforcement still off. While the welcome / lock screen is up it keeps
// waiting (after checkout the answer arrives a second time). If no answer
// ever comes (offline, backend down) it goes ahead after 8 s — fail-open,
// the same rule as the subscription check itself.
function _rrWhenAppIsOpenToThem(go) {
  var done = false, timer = null;
  function finish() {
    if (done) return;
    done = true;
    try { window.removeEventListener('rr:substate', onAnswer); } catch (e) {}
    if (timer) clearTimeout(timer);
    try { go(); } catch (e) { console.warn('[onboarding] start failed', e); }
  }
  function decide(r) {
    if (r && typeof rrSubBlocks === 'function' && rrSubBlocks(r)) return;   // screen is up — keep waiting
    finish();
  }
  function onAnswer(e) { decide((e && e.detail) || window._subState); }
  if (window._subState) { decide(window._subState); if (done) return; }
  try { window.addEventListener('rr:substate', onAnswer); } catch (e) {}
  timer = setTimeout(function () { if (!window._subState) finish(); }, 8000);
}
if (typeof window !== 'undefined') window._rrWhenAppIsOpenToThem = _rrWhenAppIsOpenToThem;

function showOnboarding() {
  // v0.9.1793: "has THIS ACCOUNT seen it", not "has this device seen it".
  // Same person back -> straight to the dashboard. A different account on the
  // same machine -> the full sequence, which is the friend's-house case.
  if (rrOnboardingSeenByCurrentAccount()) return;
  // Session 112: onboarding.js runs the setup. lv_onboarded is set only when
  // the person actually finishes it — a closed tab gets a second chance.
  // v0.9.1893 (Brad's phone test): the setup used to open at once, on top of
  // the "Start your 3-week free trial" screen, so a brand-new person answered
  // every setup question before ever seeing the price. It now waits for the
  // subscription answer and only starts once the app is open to them.
  if (typeof showFeatureMap === 'function') {
    // v0.9.2015 ([stated] Brad: "everytime i sign off and log back on it
    // treats me as i am new"): on a device that has not seen this account
    // finish, its own settings decide — so wait (at most RR_SETUP_PREFS_WAIT_MS,
    // config.js) for them to arrive, alongside the subscription answer.
    var prefsArrived = (typeof rrAfterPrefsSync === 'function')
      ? rrAfterPrefsSync(typeof RR_SETUP_PREFS_WAIT_MS !== 'undefined' ? RR_SETUP_PREFS_WAIT_MS : 8000)
      : Promise.resolve();
    _rrWhenAppIsOpenToThem(function () {
      prefsArrived.then(function () {
        if (!rrOnboardingSeenByCurrentAccount() && !document.getElementById('onboarding-map-overlay')) showFeatureMap();
      });
    });
    return;
  }
  // Fallback (onboarding.js not loaded for any reason): minimal safe welcome.
  rrMarkOnboardingSeen();
  var ov = document.createElement('div');
  ov.id = 'onboarding-overlay';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(10,14,20,0.92);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1.5rem';
  ov.innerHTML = '<div style="background:var(--surface);border-radius:18px;max-width:380px;width:100%;padding:2rem;text-align:center">' +
    '<div style="font-family:var(--font-head);font-size:1.5rem;font-weight:700;margin-bottom:0.75rem">Welcome to The Rail Roster</div>' +
    '<button onclick="closeOnboarding()" style="width:100%;padding:0.9rem;border-radius:12px;border:none;background:var(--accent);color:white;font-size:1rem;font-weight:700;cursor:pointer">Get Started</button>' +
    '</div>';
  document.body.appendChild(ov);
}

function showApp() {
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('setup-screen').classList.remove('active');
  const _appEl = document.getElementById('app');
  _appEl.style.opacity = '0';
  _appEl.classList.add('active');
  requestAnimationFrame(() => { _appEl.style.transition = 'opacity 0.3s ease'; _appEl.style.opacity = '1'; });
  updateUserUI();
  // Bugfix 2026-04-14: dismiss the sign-in loading overlay once the app
  // is rendered so the user doesn't see the auth screen flash back.
  if (typeof _hideSignInOverlayWhenAppReady === 'function') _hideSignInOverlayWhenAppReady();
  if (typeof tutShowHelpBtn === 'function') tutShowHelpBtn();
  rrPaintGreeting();
}

// v0.9.1920: the greeting has ONE painter, so Preferences (and a name arriving
// from another device) can repaint it. The name comes from rrGreetName (app.js):
// the name typed in Preferences → Account, else Google's first name.
function rrPaintGreeting() {
  var el = document.getElementById('dash-greeting');
  if (!el) return;
  const hr = new Date().getHours();
  const _greet = hr < 12 ? 'Good Morning' : hr < 17 ? 'Good Afternoon' : 'Good Evening';
  // TRR Pro staff PINs (2026-11-13): the greeting names the person WORKING. Only here —
  // rrGreetName also names the business's sheet ("<name>'s Collection"), which must
  // stay the account's name whoever is working (the independent review's finding).
  var _who = null; try { _who = (typeof rrStaffNow === 'function') ? rrStaffNow() : null; } catch (eW) {}
  const _name = (_who && _who.name) ? String(_who.name).trim().split(/\s+/)[0]
    : (typeof rrGreetName === 'function') ? rrGreetName() : ((state.user?.name || '').split(' ')[0] || 'Collector');
  el.innerHTML = _greet + ', <span style="color:var(--t-accent);font-size:138%;font-weight:700">' + rrEsc(_name) + '</span>';
}


function updateUserUI() {
  if (!state.user) return;
  var nameEl = document.getElementById('user-name');
  var avatarEl = document.getElementById('user-avatar');
  var _uName = (typeof rrUserName === 'function') ? rrUserName() : (state.user.name || '');   // v0.9.1920: the name from Preferences wins
  if (nameEl) nameEl.textContent = _uName;
  if (avatarEl) {
    if (state.user.picture) {
      avatarEl.innerHTML = '<img src="' + state.user.picture + '" style="width:100%;height:100%;border-radius:50%;object-fit:cover" alt="">';
    } else {
      avatarEl.textContent = (_uName || '?')[0].toUpperCase();
    }
  }
  // menuwidth (2026-11-30): who gets the menu's edge is ONE switch, RR_MENU_WIDTH.who ('all' since 2026-12-01) —
  // the person signed in is known from here, so the menu repaints for them. This is also
  // how a width chosen on another computer arrives: the settings replay calls this
  // (app-auth.js _rrPullAccountPrefs).
  try { rrMenuWidthApply(); } catch (e) {}
}

// v0.9.984: A1 column letter for the Nth column (1→A, 26→Z, 27→AA). Header-write
// ranges are built from PERSONAL_HEADERS.length via this helper so they track the
// schema automatically and never drift from the real column count again — the
// schema grew to 35 cols while the writes stayed hard-coded at A2:AF2 (32), which
// broke new-user setup with a 400 "tried writing to column AG".
function _pdColLetter(n){ var s=''; while(n>0){ n--; s=String.fromCharCode(65+(n%26))+s; n=Math.floor(n/26); } return s; }

// ══ v0.9.1881 — THE COLLECTION SHEET IS AS WIDE AS THE SCHEMA, in ONE place ══
// v0.9.1506 widened the grid before the header write in initPersonalSheet —
// which only a BRAND-NEW sheet ever runs. Every existing sheet goes through
// ensurePersonalHeaders instead, and that one never widened: when v0.9.1880
// appended the 51st column (Master Row ID) to the schema, Brad's 50-column
// sheet refused the header row AND every full-row save ("exceeds grid
// limits", 400) — the saves sat in the write-outbox. Measured on his sheet
// (grid 50, header 50, schema 51) the same night. A value write never expands
// a sheet's columns; only appendDimension does, so the schema's width must be
// made true on the sheet BEFORE anything is written across it.
//   • one metadata read, appendDimension only when short, remembered per
//     sheet for the session (a second call costs nothing)
//   • called by initPersonalSheet (new sheet), ensurePersonalHeaders (every
//     start, before the header row), and the write heal in sheets.js (a
//     write that still hits the wall widens and tries once more)
//   • `force` re-reads the metadata — the heal passes it, because the memo
//     says "checked", not "true right now" (the sheet can be edited by hand)
// ══ v0.9.1889 — ANY tab, on ANY sheet, made at least N columns wide: ONE place ══
// The v1881 helper below knew only My Collection. The Office (yardmaster.js)
// adds "Image URL" / "UPC / Barcode" headers at the END of a master tab with a
// plain value write — and Google refuses a value write past the grid ("exceeds
// grid limits", 400). After Master Version 2.20 put Row ID in the last column,
// 27 master tabs are exactly as wide as their header row again, so the next
// crawl row with a photo link, or the next barcode commit on such a tab, would
// have failed the way Brad's collection sheet did in v1880. One metadata
// read; appendDimension only when short; nothing when wide enough.
// Returns { cols: the width before, widened: columns added } or null when the
// tab is not on the sheet. Throws on an HTTP failure — the caller must not
// write past the edge.
async function rrEnsureGridColumns(spreadsheetId, tabTitle, wantCols) {
  if (!spreadsheetId || !accessToken) return null;
  var _gRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!_gRes.ok) throw new Error('could not read the sheet\'s size (HTTP ' + _gRes.status + ')');
  var _gMeta = await _gRes.json();
  var _tab = (_gMeta.sheets || []).find(s => s.properties.title === tabTitle);
  if (!_tab) return null;
  var _cols = (_tab.properties.gridProperties && _tab.properties.gridProperties.columnCount) || 0;
  var _add = (_cols > 0 && _cols < wantCols) ? wantCols - _cols : 0;
  if (_add > 0) {
    var _wRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests: [{ appendDimension: {
        sheetId: _tab.properties.sheetId, dimension: 'COLUMNS',
        length: _add,
      } }] }),
    });
    if (!_wRes.ok) throw new Error('could not widen ' + tabTitle + ' (HTTP ' + _wRes.status + ')');
    console.log('[Setup] ' + tabTitle + ' widened from ' + _cols + ' to ' + wantCols + ' columns');
  }
  return { cols: _cols, widened: _add };
}
if (typeof window !== 'undefined') window.rrEnsureGridColumns = rrEnsureGridColumns;

var _rrGridChecked = {};
async function rrEnsurePersonalGrid(sheetId, force) {
  var want = PERSONAL_HEADERS.length;
  if (!sheetId || !accessToken) return false;
  if (!force && _rrGridChecked[sheetId] === want) return true;
  // v0.9.1889: the widening itself lives in rrEnsureGridColumns (one place for
  // every tab); this keeps My Collection's schema width and the per-session memo.
  var _g = await rrEnsureGridColumns(sheetId, PERSONAL_TAB, want);
  if (!_g) return false;
  _rrGridChecked[sheetId] = want;
  return true;
}
if (typeof window !== 'undefined') window.rrEnsurePersonalGrid = rrEnsurePersonalGrid;

async function initPersonalSheet(sheetId) {
  // Write My Collection title + headers if empty
  // Read the full header range (schema-length driven) so we can detect drift.
  const _pdEnd = _pdColLetter(PERSONAL_HEADERS.length);
  // v0.9.1506 (Session 81): WIDEN THE GRID BEFORE ANY HEADER WRITE — values.update
  // does NOT expand a sheet's grid. v0.9.1881: through the one helper above.
  // Guarded: a failure here must never block boot — the repair below then
  // behaves exactly as before.
  try { await rrEnsurePersonalGrid(sheetId, true); }
  catch (eGrid) { console.warn('[setup] grid-width check skipped:', eGrid && eGrid.message); }
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/My%20Collection!A1:${_pdEnd}2`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const data = await res.json();
  const rows = data.values || [];
  if (rows.length === 0 || !rows[0] || rows[0].length === 0) {
    // Brand new sheet — write title row 1 and headers row 2
    await sheetsSetupUpdate(sheetId, PERSONAL_TAB + '!A1:A1', [['My Collection']]);
    await sheetsSetupUpdate(sheetId, PERSONAL_TAB + '!A2:' + _pdEnd + '2', [PERSONAL_HEADERS]);
  } else if (rows.length === 1 || !rows[1] || rows[1].length < PERSONAL_HEADERS.length) {
    // Has title but missing/old headers — rewrite the full row 2
    await sheetsSetupUpdate(sheetId, PERSONAL_TAB + '!A2:' + _pdEnd + '2', [PERSONAL_HEADERS]);
  }
  // Get existing sheet tab names
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?fields=sheets.properties.title`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const meta = await metaRes.json();
  const existingTabs = (meta.sheets || []).map(s => s.properties.title);

  // Build list of tabs to create
  const toCreate = [];
  if (!existingTabs.includes('Sold'))      toCreate.push({ addSheet: { properties: { title: 'Sold' } } });
  if (!existingTabs.includes('For Sale'))  toCreate.push({ addSheet: { properties: { title: 'For Sale' } } });
  // Want-Upgrade combined (Session 161+): one tab replaces 'Want List' + 'Upgrade List'.
  if (!existingTabs.includes('Want-Upgrade List')) toCreate.push({ addSheet: { properties: { title: 'Want-Upgrade List' } } });

  if (toCreate.length > 0) {
    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}:batchUpdate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests: toCreate }),
    });
  }

  // Write headers to all tabs
  await sheetsSetupUpdate(sheetId, 'Sold!A1:A1',      [['Sold']]);
  await sheetsSetupUpdate(sheetId, 'Sold!A2:' + soldEndCol() + '2',      [SOLD_HEADERS]);
  await sheetsSetupUpdate(sheetId, 'For Sale!A1:A1',   [['For Sale']]);
  await sheetsSetupUpdate(sheetId, 'For Sale!A2:J2',   [FOR_SALE_HEADERS]);
  // Want-Upgrade combined (Session 161+): 9-col schema with List Type column.
  await sheetsSetupUpdate(sheetId, 'Want-Upgrade List!A1:A1', [['Want-Upgrade List']]);
  await sheetsSetupUpdate(sheetId, rrWuHeaderRange(), [WISHLIST_HEADERS]);

  // Ephemera tabs
  await ensureEphemeraSheets(sheetId);
}

let _ensureEphemDone = false;
async function ensurePersonalHeaders(sheetId) {
  if (!sheetId) return;
  try {
    // Ensure all tabs exist (For Sale, Sold, Want List may not exist for older sheets)
    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?fields=sheets.properties.title`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const meta = await metaRes.json();
    const existingTabs = (meta.sheets || []).map(s => s.properties.title);
    const toCreate = [];
    if (!existingTabs.includes('Sold'))      toCreate.push({ addSheet: { properties: { title: 'Sold' } } });
    if (!existingTabs.includes('For Sale'))  toCreate.push({ addSheet: { properties: { title: 'For Sale' } } });
    // Want-Upgrade combined: single tab replaces the old pair.
    if (!existingTabs.includes('Want-Upgrade List')) toCreate.push({ addSheet: { properties: { title: 'Want-Upgrade List' } } });
    if (toCreate.length > 0) {
      await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}:batchUpdate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests: toCreate }),
      });
      // Write headers for newly created tabs
      if (!existingTabs.includes('Sold')) {
        await sheetsSetupUpdate(sheetId, 'Sold!A1:A1', [['Sold']]);
        await sheetsSetupUpdate(sheetId, 'Sold!A2:' + soldEndCol() + '2', [SOLD_HEADERS]);
      }
      if (!existingTabs.includes('For Sale')) {
        await sheetsSetupUpdate(sheetId, 'For Sale!A1:A1', [['For Sale']]);
        await sheetsSetupUpdate(sheetId, 'For Sale!A2:J2', [FOR_SALE_HEADERS]);
      }
      if (!existingTabs.includes('Want-Upgrade List')) {
        await sheetsSetupUpdate(sheetId, 'Want-Upgrade List!A1:A1', [['Want-Upgrade List']]);
        await sheetsSetupUpdate(sheetId, rrWuHeaderRange(), [WISHLIST_HEADERS]);
      }
      console.log('[Setup] Created missing tabs:', toCreate.map(t => t.addSheet.properties.title).join(', '));
    }

    // v0.9.989 (unified inventory Phase 1): header check is schema-driven.
    // The old hardcoded A2:AF2 (32 cols) meant: read 32 headers, compare all
    // 35 → always "wrong" → try to write 35 into 32 cells → silent 400 error
    // on every login. Header repair had been failing quietly since the schema
    // passed 32 columns.
    const _pdEndHdr = _pdColLetter(PERSONAL_HEADERS.length);

    // v0.9.1326 (MEASURED): these five header reads used to be five serial
    // `await sheetsGet` calls, and this whole function is awaited BEFORE the
    // collection itself is fetched — so a signed-in start spent roughly
    // 2.4-2.8s at a 400ms RTT doing nothing but verifying column captions
    // before the user saw a single item. One batchGet asks for all five ranges
    // in a single request. sheetsBatchGet already exists and is already used
    // this way for master data (7 ranges in one call).
    //
    // The repair logic below is UNCHANGED — same comparisons, same writes, same
    // per-tab try/catch. Only the reads were merged. Deliberately NOT also
    // un-blocking this from the collection load: a header repair racing the
    // data read is a different and riskier change, and this alone removes most
    // of the wait.
    const _R_PD = PERSONAL_TAB + '!A2:' + _pdEndHdr + '2';
    const _R_TITLE = PERSONAL_TAB + '!A1';
    const _R_WU = rrWuHeaderRange();   // addlink: the width from WISHLIST_HEADERS
    const _R_SOLD = 'Sold!A2:' + soldEndCol() + '2';
    const _R_FS = 'For Sale!A2:J2';
    var _hdrVals = {};
    try {
      const _bg = await sheetsBatchGet(sheetId, [_R_PD, _R_TITLE, _R_WU, _R_SOLD, _R_FS]);
      // batchGet answers in the order asked, so index by position rather than
      // by the returned range string (Sheets normalises quoting on tab names
      // with spaces, and matching on that text has bitten this project before).
      [_R_PD, _R_TITLE, _R_WU, _R_SOLD, _R_FS].forEach(function (rg, i) {
        var vr = (_bg && _bg.valueRanges && _bg.valueRanges[i]) || {};
        _hdrVals[rg] = (vr.values && vr.values[0]) || [];
      });
    } catch (eBG) {
      // One failed read used to skip only its own tab's check; keep that shape
      // by leaving every slot empty-but-defined. An empty slot reads as
      // "headers wrong" and triggers a repair write, which is idempotent and
      // is exactly what the old code did with an empty response.
      console.warn('[Headers] batched header read failed:', eBG && eBG.message);
      return;   // nothing read = nothing to compare; next sign-in retries
    }
    const current = _hdrVals[_R_PD];

    // Check each expected header — write the full row if anything is missing or wrong
    const needsUpdate = PERSONAL_HEADERS.some((h, i) => current[i] !== h);
    if (needsUpdate) {
      // v0.9.1881: the grid first — a header row wider than the sheet is the
      // 400 that made this repair fail silently on every start since the
      // schema outgrew the sheet (Brad's 50-column sheet, 51-column schema).
      await rrEnsurePersonalGrid(sheetId);
      await sheetsSetupUpdate(sheetId, PERSONAL_TAB + '!A2:' + _pdEndHdr + '2', [PERSONAL_HEADERS]);
      console.log('[Headers] My Collection headers repaired');
    }
    // v0.9.1881: this device has seen the sheet carry the current schema —
    // the cached start (app-data.js) skips its extra check until the schema
    // changes again. A memo of a check, not a setting; device-local on purpose.
    try { localStorage.setItem('lv_pd_schema_ok', String(PERSONAL_HEADERS.length)); } catch (eM) {}

    // Also ensure row 1 title
    const title = _hdrVals[_R_TITLE][0] || '';
    if (title !== 'My Collection') {
      await sheetsSetupUpdate(sheetId, PERSONAL_TAB + '!A1', [['My Collection']]);
    }

    // Repair Want-Upgrade List headers if missing or wrong (combined tab, Session 161+).
    try {
      const wuCurrent = _hdrVals[_R_WU];
      const wuNeedsUpdate = WISHLIST_HEADERS.some((h, i) => wuCurrent[i] !== h);
      if (wuNeedsUpdate) {
        await sheetsSetupUpdate(sheetId, 'Want-Upgrade List!A1:A1', [['Want-Upgrade List']]);
        await sheetsSetupUpdate(sheetId, rrWuHeaderRange(), [WISHLIST_HEADERS]);
        console.log('[Headers] Want-Upgrade List headers repaired');
      }
    } catch(e) {
      console.warn('[Headers] Want-Upgrade List header check failed:', e.message);
    }

    // Repair Sold / For Sale / Want List headers (Manufacturer column added — new users ok,
    // older users need this to pick up the schema change without data loss).
    var _tabsToCheck = [
      { name: 'Sold',      range: 'Sold!A2:' + soldEndCol() + '2',      headers: SOLD_HEADERS     },
      { name: 'For Sale',  range: 'For Sale!A2:J2',  headers: FOR_SALE_HEADERS },

    ];
    for (var _i = 0; _i < _tabsToCheck.length; _i++) {
      var _t = _tabsToCheck[_i];
      try {
        var _cur = _hdrVals[_t.range] || [];
        var _need = _t.headers.some(function(h, i) { return _cur[i] !== h; });
        if (_need) {
          await sheetsSetupUpdate(sheetId, _t.range, [_t.headers]);
          console.log('[Headers] ' + _t.name + ' headers repaired');
        }
      } catch(e) {
        console.warn('[Headers] ' + _t.name + ' header check failed:', e.message);
      }
    }
  } catch(e) {
    console.warn('[Headers] ensurePersonalHeaders failed:', e.message);
  }
}

async function ensureEphemeraSheets(sheetId) {
  if (_ensureEphemDone) return;  // Only run once per session — tabs and headers don't change
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?fields=sheets.properties.title`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const meta = await metaRes.json();
  const existingTabs = (meta.sheets || []).map(s => s.properties.title);
  // ── v0.9.1843: the four non-train tabs are NOT made any more ──────────
  // Catalogs, Paper Items, Mock-Ups and the fourth section's tab (see
  // EPHEMERA_TABS in config.js) have been read by nothing and written by
  // nothing since v0.9.990 — every such row lives in My Collection with a
  // Type. Until v0.9.1842 this function still created all four in every
  // new sheet and re-stamped their headers on every signed-in start: four
  // empty tabs per user, eight wasted writes per start, and one tab named
  // "Other Lionel" in an MTH collector's spreadsheet. A sheet that already
  // has them keeps them (the route never deletes a tab); the sheet
  // formatter still colours and locks them when they are there.
  //
  // The four tabs below are live: written by their pages, read at start.
  // One batchUpdate creates whichever are missing; then the eight header
  // stamps run together (v0.9.1325: serial stamps cost a round trip each —
  // about 400 ms apiece on a phone in a train room). The stamps still run
  // on EVERY start, on purpose: they double as a stale-header repair, and
  // retiring that is Brad's call, not a perf pass's.
  const LIVE_TABS = [
    { title: 'Instruction Sheets', titleRange: 'Instruction Sheets!A1:A1', headerRange: 'Instruction Sheets!A2:K2', headers: IS_HEADERS },
    { title: 'Science Sets',       titleRange: 'Science Sets!A1:A1',       headerRange: 'Science Sets!A2:O2',       headers: SCIENCE_HEADERS },
    { title: 'Construction Sets',  titleRange: 'Construction Sets!A1:A1',  headerRange: 'Construction Sets!A2:O2',  headers: CONSTRUCTION_HEADERS },
    { title: 'My Sets',            titleRange: 'My Sets!A1:A1',            headerRange: 'My Sets!A2:O2',            headers: MY_SETS_HEADERS },
  ];
  const toCreate = LIVE_TABS.filter(t => !existingTabs.includes(t.title))
    .map(t => ({ addSheet: { properties: { title: t.title } } }));
  if (toCreate.length > 0) {
    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}:batchUpdate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests: toCreate }),
    });
  }
  await Promise.all(LIVE_TABS.flatMap(t => [
    sheetsSetupUpdate(sheetId, t.titleRange,  [[t.title]]),
    sheetsSetupUpdate(sheetId, t.headerRange, [t.headers]),
  ]));
  // v0.9.1325: the run-once flag is the LAST thing here, on purpose.
  //
  // It used to be set with ~30 lines of awaited writes still to come.
  // sheetsUpdate throws on failure (including synchronously when offline or
  // read-only), and the startup caller swallows it — app-data.js:
  // `ensureEphemeraSheets(...).catch(() => {})`. So one transient Sheets
  // hiccup at sign-in left tabs uncreated AND the flag set, so the two
  // callers that await this before appending (wizard-save.js) returned
  // instantly from the guard and their append then failed. Result: "Error
  // saving your item" every time the user added a science set or an
  // instruction sheet, for the whole session — cured by a reload, which made
  // it look random.
  //
  // Set last, so a failure means "not done" and the next caller retries.
  _ensureEphemDone = true;
}


// ── Drive helpers — moved to drive.js (Session 63) ──────────

// ── SHEETS API — moved to sheets.js (Session 63) ───────────────

async function createPersonalSheet(opts) {   // opts.newMember: the sign-in found no collection anywhere (app-auth.js)
  // 0. Wait for user info if not yet loaded (async race on first sign-in)
  if (!state.user || !state.user.name) {
    try {
      const info = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: 'Bearer ' + accessToken }
      }).then(r => r.json());
      state.user = { name: info.given_name || info.name || 'My', email: info.email, picture: info.picture };
      localStorage.setItem('lv_user', JSON.stringify(state.user));
      updateUserUI();
    } catch(e) { console.warn('[Setup] Could not fetch user info:', e); }
  }

  // 1. Set up Drive vault folders first
  await driveSetupVault();

  // 2. Create new spreadsheet
  const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      properties: { title: _getPersonalSheetName() },
      // v0.9.984: give the tab enough columns for the FULL header schema. A
      // fresh sheet otherwise defaults to 26 columns, but the schema is 35 —
      // the header write then overflows the grid and new-user setup fails.
      sheets: [{ properties: { title: 'My Collection', gridProperties: { rowCount: 1000, columnCount: Math.max(40, (typeof PERSONAL_HEADERS !== 'undefined' ? PERSONAL_HEADERS.length : 40) + 3) } } }]
    })
  });
  const data = await res.json().catch(function () { return {}; });
  // v0.9.1151 (pre-beta audit, BLOCKER 2): there was no res.ok check here, so a
  // 403 / 429 / quota hiccup — and this path fires ~30 sequential Sheets writes
  // — stored the STRING "undefined" as the sheet id. The sign-in fallback then
  // treats that as a real sheet forever, so signing out and back in never
  // recreates it: the account is bricked and only clearing site data recovers,
  // which no beta tester will ever find. Fail loudly and store nothing instead.
  if (!res.ok || !data.spreadsheetId) {
    var _why = (data && data.error && data.error.message) ? data.error.message : ('HTTP ' + res.status);
    console.error('[setup] sheet creation failed:', _why);
    throw new Error('Could not create your collection sheet (' + _why + '). Nothing was saved — please try signing in again.');
  }
  rrSetHomeSheet(data.spreadsheetId, 'set-up');   // v0.9.2058: the ONE writer (collections.js)
  localStorage.setItem('lv_personal_id', data.spreadsheetId);
  // 2026-12-08 (locationdefault): a brand-new MEMBER's collection starts with Storage
  // Location on (RR_NEW_MEMBER_START, config.js) — only settings they never chose, and
  // only once their account settings have really arrived (prefs.js). The sheet-gone
  // clean start (app-data.js) is an existing member: it never passes newMember.
  if (opts && opts.newMember) {
    try { if (typeof rrNewMemberStartsOnWhenSure === 'function') rrNewMemberStartsOnWhenSure(); } catch (eNm) {}
  }

  // 3. Write headers and create all tabs
  await sheetsSetupUpdate(state.personalSheetId, PERSONAL_TAB + '!A1:A1', [['My Collection']]);
  await sheetsSetupUpdate(state.personalSheetId, PERSONAL_TAB + '!A2:' + _pdColLetter(PERSONAL_HEADERS.length) + '2', [PERSONAL_HEADERS]);
  await initPersonalSheet(state.personalSheetId);

  // 4. Move the sheet file into the vault folder
  try { await driveMoveSheetToVault(state.personalSheetId); } catch(e) { console.warn('Could not move sheet to vault:', e); }



  // 5. Write config to Drive so other devices can find this sheet
  // v0.9.1266 (R2): driveWriteConfig used to swallow every failure; it now
  // re-throws so callers can react. This one is a bare await in the middle of
  // creating a brand-new collection, and the sheet itself already exists and
  // is populated by this point — aborting here would leave the user with no
  // collection at all over a config file that the next successful load
  // rewrites anyway (app-data.js does it after every load). So: catch, name it
  // in the console, and carry on returning the sheet we just built.
  try {
    await driveWriteConfig({
      personalSheetId: (typeof rrHomeSheet === 'function' ? rrHomeSheet() : state.personalSheetId),   // v0.9.2071: always the HOME sheet
      vaultId: driveCache.vaultId,
      photosId: driveCache.photosId,
      soldPhotosId: driveCache.soldPhotosId,
    });
  } catch (e) {
    console.warn('[Setup] Config write after sheet creation failed (non-fatal):', e);
  }

  return state.personalSheetId;
}

// ── LOAD DATA ───────────────────────────────────────────────────
// Load/save user-defined tab names
function loadUserDefinedTabs() {
  try {
    state.userDefinedTabs = JSON.parse(localStorage.getItem('lv_user_tabs') || '[]');
  } catch(e) { state.userDefinedTabs = []; }
}
// Audit NEW #9: cross-device backfill of userDefinedTabs from the sheet.
// localStorage only persists per-device, so a user signing in on a second
// browser sees no custom tabs until they recreate them. Walk the sheet tabs
// metadata, find any tab whose title doesn't match a known canonical tab,
// and add it as a user-defined tab. Idempotent — adds only new ones.
async function syncUserDefinedTabsFromSheet(sheetId) {
  if (!sheetId || !accessToken) return;
  try {
    const res = await fetch(
      'https://sheets.googleapis.com/v4/spreadsheets/' + sheetId + '?fields=sheets.properties.title',
      { headers: { Authorization: 'Bearer ' + accessToken } }
    );
    if (!res.ok) return;
    const meta = await res.json();
    const titles = ((meta.sheets || []).map(s => s.properties && s.properties.title).filter(Boolean));
    // Canonical (non-user) tabs to filter out
    const canonical = new Set([
      'My Collection', 'Sold', 'For Sale', 'Want-Upgrade List',
      // Legacy names kept so users with un-migrated sheets still treat them as canonical:
      'Want List', 'Upgrade List',
      // The four retired non-train tabs — by their OLD names, from the one
      // definition (config.js): a sheet made before v0.9.1843 still has them.
      ...EPHEMERA_TABS.map(t => t.sheetTab),
      'Instruction Sheets', 'Science Sets', 'Construction Sets', 'My Sets',
      'Dashboard',
      // Standalone feature tabs that are NOT collection/ephemera tabs —
      // Parts Needed, Contacts, Barcode Map, the Workbench's three, the
      // Deleted Rows safety copy. Until v0.9.1861 they were typed here by
      // hand, and FOUR times a new one was forgotten: Parts Needed, Contacts
      // (v794, a "Contactss" chip), Barcode Map (v1426, UPCs parsed as paper
      // items), Deleted Rows (v1861, cleared service-history rows shown as
      // items with every column in the wrong field). Now each feature
      // registers its tab where the name is born — rrFeatureTab() in
      // config.js — and this set reads the registry. Nothing to remember.
      // tests/barcode-map-tests.js walks every addSheet in the app and fails
      // on a tab that is created but never registered.
      ...(typeof RR_FEATURE_TABS !== 'undefined' ? RR_FEATURE_TABS : []),
    ]);
    // Prune any reserved tab that was wrongly captured as user-defined before
    // it was registered (a chip saved on this device by an older release).
    if (state.userDefinedTabs && state.userDefinedTabs.length) {
      const _wrong = state.userDefinedTabs.filter(t => t && canonical.has(t.label));
      if (_wrong.length) {
        state.userDefinedTabs = state.userDefinedTabs.filter(t => !(t && canonical.has(t.label)));
        saveUserDefinedTabs();
        // v0.9.1426: the bucket must go too, or the chip survives the fix —
        // the tab is pruned from userDefinedTabs but its already-loaded
        // ephemeraData entry keeps rendering the section. v0.9.1861: the
        // pruned tab's OWN bucket, whichever tab it is — not a hand list.
        if (state.ephemeraData) _wrong.forEach(t => { try { delete state.ephemeraData[t.id]; } catch (e) {} });
        console.log('[UserTabs] pruned', _wrong.length, 'feature tab(s) wrongly saved as the user\'s own:', _wrong.map(t => t.label).join(', '));
      }
    }
    // v0.9.1204 (structural audit #10): this function ADDED unknown tabs but
    // never removed vanished ones, so a tab renamed or deleted in the sheet
    // was probed forever — Brad's four retired "LEGACY - …" tabs threw
    // "Unable to parse range" on EVERY load, four console warnings a load,
    // for weeks. The title list we just fetched is the authority on what
    // exists; anything user-defined that is not in it is gone. Guarded on a
    // non-empty title list so a partial or failed metadata read can never
    // wipe a legitimate tab, and the tab's bucket goes with it.
    if (titles.length && state.userDefinedTabs && state.userDefinedTabs.length) {
      const _live = new Set(titles);
      const _stale = state.userDefinedTabs.filter(t => t && !_live.has(t.label));
      if (_stale.length) {
        state.userDefinedTabs = state.userDefinedTabs.filter(t => t && _live.has(t.label));
        _stale.forEach(t => { try { if (state.ephemeraData) delete state.ephemeraData[t.id]; } catch (e) {} });
        saveUserDefinedTabs();
        console.log('[UserTabs] pruned', _stale.length, 'tab(s) no longer in the sheet:', _stale.map(t => t.label).join(', '));
      }
    }
    const known = new Set((state.userDefinedTabs || []).map(t => t.label));
    let added = 0;
    titles.forEach(t => {
      if (canonical.has(t) || known.has(t)) return;
      // Treat unknown tabs as user-defined. id is slug-ified label.
      const id = t.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      state.userDefinedTabs = state.userDefinedTabs || [];
      state.userDefinedTabs.push({ id: id, label: t });
      added++;
    });
    if (added > 0) {
      saveUserDefinedTabs();
      console.log('[UserTabs] backfilled', added, 'tabs from sheet metadata');
    }
  } catch(e) {
    console.warn('[UserTabs sync failed]', e && e.message);
  }
}
if (typeof window !== 'undefined') window.syncUserDefinedTabsFromSheet = syncUserDefinedTabsFromSheet;
function saveUserDefinedTabs() {
  localStorage.setItem('lv_user_tabs', JSON.stringify(state.userDefinedTabs));
}

