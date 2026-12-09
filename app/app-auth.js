// ═══════════════════════════════════════════════════════════════
// app-auth.js — Authentication: beta gate, OAuth, sign-in/out, tokens
//
// Extracted from app.js in Session 110 (App Split Round 2, Chunk 11).
//
// Exposes globals: tokenClient, accessToken, _BETA_CODE, _tokenIsInitial
//
// Sections:
//   1. Beta gate
//   2. OAuth + Google Identity (initGoogle, overlay helpers)
//   3. Token receipt + lifecycle (onTokenReceived, etc.)
//   4. Sign-out + account menu
//   5. JWT util (parseJwt)
// ═══════════════════════════════════════════════════════════════

// ── 1. Beta gate ──
// ── GOOGLE IDENTITY / AUTH ──────────────────────────────────────
var tokenClient;

// ── BETA GATE ──────────────────────────────────────────────────
const _BETA_CODE = 'BETA2026';

// ── v0.9.998 (Brad): granted-scope check ────────────────────────────────
// Google's granular-permissions consent screen shows the Drive checkbox
// UNCHECKED by default, and an app cannot pre-check it. Someone who clicks
// Continue without ticking it gets a token that can't create their
// collection sheet — previously that failed later, silently and confusingly.
//
// Google tells us which scopes were actually granted (the `scope` field on
// the token response / redirect hash). We record it and check it.
//
// FAILS OPEN BY DESIGN: we only block when Google explicitly tells us Drive
// was NOT granted. If the scope string is missing or unreadable for any
// reason, the user proceeds exactly as before. A permissions checker that
// locked out working users would be worse than the problem it solves.
function _rrNoteGrantedScopes(s, tok) {
  if (typeof s === 'string' && s.trim()) {
    window._rrGrantedScopes = s;
    // v0.9.1923: remembered WITH the pass it belongs to, so it survives a
    // reload (the pass itself is restored from lv_token) and can never be
    // read against a different pass. See _rrPassHasScope.
    if (tok) { try { localStorage.setItem(RR_TOKEN_SCOPES_KEY, JSON.stringify({ fp: _rrPassPrint(tok), scope: s })); } catch (e) {} }
  }
}
// ── v0.9.1923: WHAT DOES THE PASS IN HAND CARRY? ─────────────────────────
// Brad, 2026-10-11: "why does it keep asking me this" — Google's "wants
// additional access … Google Photos" screen, every time he used Google
// Photos, though he had clicked Continue. The app remembered a yes in a
// variable (window._rrPhotosScoped) that every reload wiped, so after any
// reload it asked Google again — and it never wrote down what Google's answer
// actually granted. Now the answer is what Google said for THIS pass: the
// `scope` string on every token response, stored beside the pass and checked
// against a fingerprint of it. Asked synchronously on purpose: the Photos
// button has already spent the click opening its tab, and an await before
// Google's popup would let the browser block it.
function _rrPassPrint(tok) { return String(tok || '').slice(-16); }
function _rrPassScopes() {
  var tok = (typeof accessToken !== 'undefined' && accessToken) || window.accessToken || '';
  if (!tok) return '';
  try {
    var j = JSON.parse(localStorage.getItem(RR_TOKEN_SCOPES_KEY) || 'null');
    if (j && j.fp === _rrPassPrint(tok) && typeof j.scope === 'string') return j.scope;
  } catch (e) {}
  return '';
}
function _rrPassHasScope(scope) {
  return (' ' + _rrPassScopes() + ' ').indexOf(' ' + scope + ' ') >= 0;
}
function _rrScopeNames(s) {
  return String(s || '').split(' ').filter(Boolean).map(function (x) { return x.split('/').pop(); }).join(', ') || 'unknown';
}
if (typeof window !== 'undefined') { window._rrPassHasScope = _rrPassHasScope; window._rrPassScopes = _rrPassScopes; }
function _rrDriveScopeDenied() {
  var g = window._rrGrantedScopes;
  if (typeof g !== 'string' || !g.trim()) return false;  // unknown -> allow
  return g.indexOf('drive.file') === -1 && g.indexOf('auth/drive') === -1;
}

// Full-screen "one more step" panel, shown instead of dropping the user into
// an app that cannot save. Offers one button: run sign-in again, this time
// forcing Google to re-show the consent screen (prompt:'consent').
function _rrShowScopeNeededScreen() {
  console.warn('[Auth] Drive permission not granted. Granted scopes:', window._rrGrantedScopes);
  try { if (typeof hideLoading === 'function') hideLoading(); } catch (e) {}
  try { var _ov = document.getElementById('signin-loading-overlay'); if (_ov) _ov.remove(); } catch (e) {}
  try { var _app = document.getElementById('app'); if (_app) _app.classList.remove('active'); } catch (e) {}
  try { var _bg = document.getElementById('beta-gate'); if (_bg) _bg.style.display = 'none'; } catch (e) {}
  try { var _as = document.getElementById('auth-screen'); if (_as) _as.style.display = 'none'; } catch (e) {}

  var d = document.getElementById('rr-scope-needed');
  if (!d) {
    d = document.createElement('div');
    d.id = 'rr-scope-needed';
    document.body.appendChild(d);
  }
  d.style.cssText = 'position:fixed;inset:0;z-index:99998;display:flex;align-items:center;'
    + 'justify-content:center;padding:1.5rem;background:var(--bg,#0d0d1a);'
    + 'color:var(--text,#eee);font-family:var(--font-body,sans-serif);overflow:auto';
  d.innerHTML =
    '<div style="max-width:420px;width:100%;text-align:center">' +
      '<img src="conductor.png" alt="" aria-hidden="true" style="height:110px;width:auto;display:block;margin:0 auto 0.75rem">' +
      '<div style="font-family:var(--font-head);font-size:1.6rem;font-weight:700;color:var(--cream,#f8e8c0);letter-spacing:0.05em;text-transform:uppercase;margin-bottom:0.4rem">One more step</div>' +
      '<p style="font-size:0.92rem;color:var(--text-mid,#bbb);line-height:1.6;margin-bottom:1.25rem">' +
        'Almost there — but the <strong style="color:var(--text,#eee)">Google Drive</strong> box on the permission screen wasn\'t ticked, ' +
        'so we can\'t create your collection sheet yet.' +
      '</p>' +
      '<div style="background:var(--surface,#161c34);border:1px solid var(--border,#2a3355);border-radius:12px;padding:1rem 1.1rem;text-align:left;margin-bottom:1.25rem">' +
        '<div style="font-size:0.85rem;font-weight:600;color:var(--cream,#f8e8c0);margin-bottom:0.4rem">Why we need it</div>' +
        '<p style="font-size:0.82rem;color:var(--text-mid,#bbb);line-height:1.6;margin:0">' +
          'Your collection lives in a Google Sheet in <strong style="color:var(--text,#eee)">your own Drive</strong> — we have to create that file for you. ' +
          'This permission only covers files this app makes. It can never see the rest of your Drive.' +
        '</p>' +
      '</div>' +
      '<button onclick="_rrRetryScopeConsent()" style="width:100%;padding:0.85rem;border:none;border-radius:8px;background:var(--accent,#f05008);color:#fff;font-family:var(--font-body,sans-serif);font-size:0.95rem;font-weight:600;cursor:pointer">' +
        'Try again — tick the Drive box' +
      '</button>' +
      '<p style="font-size:0.75rem;color:var(--text-dim,#8d7f5e);margin-top:1rem;line-height:1.5">' +
        'Still stuck? Email <a href="mailto:' + (typeof ADMIN_EMAIL !== 'undefined' ? ADMIN_EMAIL : 'support@therailroster.com') + '" style="color:var(--accent2,#d4a843);text-decoration:none">' + (typeof ADMIN_EMAIL !== 'undefined' ? ADMIN_EMAIL : 'support@therailroster.com') + '</a>.' +
      '</p>' +
    '</div>';
}

// Retry: drop the half-granted token and force Google to show consent again.
function _rrRetryScopeConsent() {
  try {
    accessToken = null;
    window._rrGrantedScopes = null;
    localStorage.removeItem(RR_TOKEN_SCOPES_KEY);
    localStorage.removeItem('lv_token');
    localStorage.removeItem('lv_token_expiry');
    sessionStorage.removeItem('lv_signing_in');
  } catch (e) {}
  window._signInInFlight = false;
  var d = document.getElementById('rr-scope-needed');
  if (d) d.remove();
  _tokenIsInitial = true;
  try {
    if (tokenClient) {
      tokenClient.requestAccessToken({ prompt: 'consent' });
    } else {
      window.location.href = _oauthRedirectUrl('consent');
    }
  } catch (e) {
    console.error('[Auth] retry consent failed:', e);
    if (typeof showToast === 'function') showToast('Could not reopen the Google window. Please reload and try again.', 4000, true);
  }
}
if (typeof window !== 'undefined') { window._rrRetryScopeConsent = _rrRetryScopeConsent; }

function _buildBetaGate() {
  var d = document.getElementById('beta-gate');
  if (!d || d.dataset.built) return;
  d.dataset.built = '1';
  d.style.cssText = 'display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;padding:2rem;background:var(--bg);text-align:center';
  // v0.9.997 (Brad): conductor artwork above the wordmark; tagline + blurb
  // come from config.js (BRAND_TAGLINE / BRAND_BLURB) so this screen and the
  // sign-in screen can never drift apart again. Copy is maker-neutral — the
  // app covers every era and every manufacturer, not just postwar Lionel.
  var _tag  = (typeof BRAND_TAGLINE === 'string') ? BRAND_TAGLINE : 'Model Train Collection Tracker';
  var _blb  = (typeof BRAND_BLURB === 'string') ? BRAND_BLURB
            : 'A web-based inventory tool for model train collectors.';
  var _mark = (typeof BRAND_WORDMARK_HTML === 'string') ? BRAND_WORDMARK_HTML
            : 'The <span style="color:var(--t-accent)">Rail</span> Roster';
  d.innerHTML =
    '<div style="max-width:420px;width:100%">' +
      '<img src="conductor.png" alt="" aria-hidden="true" style="height:clamp(96px,13vh,140px);width:auto;display:block;margin:0 auto 0.6rem">' +
      '<div style="font-family:var(--font-head);font-size:2.4rem;font-weight:700;color:var(--cream);letter-spacing:0.07em;text-transform:uppercase;margin-bottom:0.5rem">' + _mark + '</div>' +
      '<div style="font-size:0.75rem;letter-spacing:0.22em;color:var(--text-dim);text-transform:uppercase;font-family:var(--font-head);font-weight:400;margin-bottom:1.5rem">' + _tag + '</div>' +
      '<div style="background:var(--accent);color:var(--on-accent);font-family:var(--font-head);font-size:0.85rem;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;padding:0.5rem 1.25rem;border-radius:6px;display:inline-block;margin-bottom:1.5rem">Beta Testing In Progress</div>' +
      '<p style="font-size:0.9rem;color:var(--text-mid);line-height:1.6;margin-bottom:1.5rem">' + _blb + '</p>' +
      // v0.9.997: box-sizing set explicitly on the card/input/button. The
      // global reset in app.css never reaches the page (stray <style> on its
      // line 1), so width:100% + padding was pushing the invite-code input
      // and the Enter Beta button past the right edge of their own card.
      '<div style="box-sizing:border-box;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:1.5rem;text-align:left">' +
        '<label style="font-size:0.8rem;color:var(--text-mid);display:block;margin-bottom:0.5rem;font-weight:600;text-transform:uppercase;letter-spacing:0.05em">Enter Invite Code</label>' +
        '<input type="text" id="beta-code-input" placeholder="Enter your beta access code" autocomplete="off" spellcheck="false" style="box-sizing:border-box;width:100%;padding:0.75rem 1rem;border:1px solid var(--border);border-radius:8px;background:var(--surface2);color:var(--text);font-family:var(--font-mono);font-size:1rem;letter-spacing:0.1em;text-transform:uppercase;margin-bottom:0.75rem" onkeydown="if(event.key===\'Enter\')_checkBetaCode()">' +
        '<div id="beta-error" style="display:none;font-size:0.8rem;color:var(--t-accent);margin-bottom:0.75rem">Invalid code. Please check with your invite contact.</div>' +
        '<button onclick="_checkBetaCode()" style="box-sizing:border-box;width:100%;padding:0.75rem;border:none;border-radius:8px;background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-size:0.95rem;font-weight:600;cursor:pointer;transition:background 0.15s" onmouseenter="this.style.background=\'#d84800\'" onmouseleave="this.style.background=\'var(--accent)\'">Enter Beta</button>' +
      '</div>' +
      '<p style="font-size:0.75rem;color:var(--text-dim);margin-top:1.25rem">Don\'t have a code? Contact <a href="mailto:' + ADMIN_EMAIL + '" style="color:var(--accent2);text-decoration:none">' + ADMIN_EMAIL + '</a> to request access.</p>' +
    '</div>';
}

function _checkBetaCode() {
  var input = document.getElementById('beta-code-input');
  var code = (input.value || '').trim().toUpperCase();
  if (code === _BETA_CODE) {
    localStorage.setItem('lv_beta_verified', '1');
    _showAppAfterBeta();
  } else {
    document.getElementById('beta-error').style.display = 'block';
    input.style.borderColor = 'var(--accent)';
    input.focus();
  }
}

function _showAppAfterBeta() {
  document.getElementById('beta-gate').style.display = 'none';
  document.getElementById('auth-screen').style.display = 'flex';
}

function _isBetaVerified() {
  return localStorage.getItem('lv_beta_verified') === '1';
}


// ── 2. OAuth + Google Identity ──

// ── OAuth Redirect Flow (no popups) ────────────────────────────
function _oauthRedirectUrl(prompt) {
  var redir = window.location.origin + window.location.pathname;
  // Strip trailing slash to match Google OAuth config exactly
  redir = redir.replace(/\/+$/, '');
  // T-2026-11-05-03: the same hint as every request through the token door
  // (_rrWithHint) — the signed-in account, never on the account chooser.
  var _hint = (_rrWithHint({ prompt: prompt || 'select_account' }).login_hint) || '';
  return 'https://accounts.google.com/o/oauth2/v2/auth' +
    '?client_id=' + encodeURIComponent(CLIENT_ID) +
    '&redirect_uri=' + encodeURIComponent(redir) +
    '&response_type=token' +
    '&scope=' + encodeURIComponent(SCOPES) +
    '&prompt=' + (prompt || 'select_account') +
    (_hint ? '&login_hint=' + encodeURIComponent(_hint) : '') +
    '&include_granted_scopes=true';
}

function _checkOAuthRedirect() {
  // Check if we're returning from a Google OAuth redirect
  var hash = window.location.hash;
  if (!hash || !hash.includes('access_token')) return false;

  // Parse the token from the URL hash
  var params = {};
  hash.substring(1).split('&').forEach(function(pair) {
    var kv = pair.split('=');
    params[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
  });

  if (params.access_token) {
    // Clean the hash from the URL so it doesn't linger
    history.replaceState(null, '', window.location.pathname + window.location.search);

    // Store the token
    accessToken = params.access_token;
    _rrNoteGrantedScopes(params.scope, params.access_token);   // v0.9.998: what Google actually granted
    var expiresIn = parseInt(params.expires_in || '3600');
    localStorage.setItem('lv_token', accessToken);
    localStorage.setItem('lv_token_expiry', String(Date.now() + (expiresIn - 300) * 1000));
    return true;
  }
  return false;
}

// ── v0.9.995: incremental OAuth scopes ──────────────────────────────────
// The default sign-in is minimal (no red "unverified app" wall). Features
// that need more permission ask HERE at the moment of use. Google shows a
// small consent popup once; the returned token covers old + new scopes.
function _rrRequestExtraScope(extraScope, onDone) {
  try {
    var tc = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPES + ' ' + extraScope,
      include_granted_scopes: true,
      callback: function (resp) {
        if (resp && resp.access_token) {
          accessToken = resp.access_token;
          window.accessToken = accessToken;
          // v0.9.1923: write down what Google granted for this pass, and do not
          // call it a yes unless the permission asked for is actually in it.
          _rrNoteGrantedScopes(resp.scope, resp.access_token);
          var _gotIt = (typeof resp.scope !== 'string') || (' ' + resp.scope + ' ').indexOf(' ' + extraScope + ' ') >= 0;
          _rrAuthLog('extra permission answer: ' + (_gotIt ? 'granted' : 'NOT granted') + ' (pass carries: ' + _rrScopeNames(resp.scope) + ')');
          try {
            var _ei = parseInt(resp.expires_in || '3600');
            localStorage.setItem('lv_token', accessToken);
            localStorage.setItem('lv_token_expiry', String(Date.now() + (_ei - 300) * 1000));
          } catch (eP) {}
          if (onDone) onDone(_gotIt);
        } else if (onDone) onDone(false);
      },
      // v0.9.1792: the same blind spot as the main client — a blocked or
      // dismissed popup here reported nothing at all and left onDone hanging.
      error_callback: function (err) {
        var type = (err && (err.type || err.message)) || 'unknown';
        _rrAuthLog('extra-scope popup FAILED: ' + type);
        if (onDone) onDone(false);
      },
    });
    tc.requestAccessToken({ prompt: '', login_hint: (state.user && state.user.email) || undefined });
  } catch (e) {
    console.warn('[Auth] extra-scope request failed:', e);
    if (onDone) onDone(false);
  }
}
// One way to make sure the pass carries a permission, for every feature that
// needs more than sign-in. v0.9.1923: asks GOOGLE'S ANSWER for the pass in
// hand (_rrPassHasScope), never a remembered flag — the flags these replaced
// (window._rrPhotosScoped / _rrSheetsScoped) were wiped by every reload.
function _rrEnsureScope(scope, label) {
  return new Promise(function (resolve) {
    if (_rrPassHasScope(scope)) {
      _rrAuthLog(label + ': this pass already carries it \u2014 not asking Google');
      return resolve(true);
    }
    _rrAuthLog(label + ': asking Google (this pass carries: ' + _rrScopeNames(_rrPassScopes()) + ')');
    _rrRequestExtraScope(scope, function (ok) { resolve(!!ok); });
  });
}
// Google Photos picker (photo inbox + wizard slots)
function _ensurePhotosScope() { return _rrEnsureScope(SCOPE_PHOTOS, 'Google Photos permission'); }
// Full Sheets access — admin-only master-sheet tools (and maintenance work)
function _ensureFullSheetsScope() { return _rrEnsureScope(SCOPE_SHEETS_FULL, 'full sheet permission'); }
if (typeof window !== 'undefined') {
  window._rrRequestExtraScope = _rrRequestExtraScope;
  window._ensurePhotosScope = _ensurePhotosScope;
  window._ensureFullSheetsScope = _ensureFullSheetsScope;
  window._rrElevate = _ensureFullSheetsScope;   // maintenance-session helper
}

function _finishRedirectSignIn() {
  // Fetch user info since we don't have it from a popup callback
  fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: 'Bearer ' + accessToken }
  })
  .then(function(r) { return r.json(); })
  .then(function(info) {
    state.user = { name: info.given_name || info.name || 'User', email: info.email };
    localStorage.setItem('lv_user', JSON.stringify(state.user));
    // Now run the normal post-token flow
    _tokenIsInitial = true;
    onTokenReceived({ access_token: accessToken });
  })
  .catch(function(e) {
    console.error('[Auth] Failed to fetch user info after redirect:', e);
    showToast('Sign-in failed. Please try again.', 3000, true);
  });
}


// v0.9.1287 — THE FIRST SCREEN, decided and painted from local evidence only.
//
// Why this exists: the app used to build its whole first screen inside
// window.onload, and window.onload waits for EVERY subresource on the page —
// including Google's font stylesheet and Google's sign-in script. Measured
// 2026-08-03 with the font server stalled 3s (a train-show connection): the
// first screen appeared at 3.2s. Nothing was on screen the whole time.
//
// This function is the part of start-up that needs NO network, NO Google
// script and NO token — only localStorage, sessionStorage and the URL. So it
// can run the moment the HTML is parsed. It is called TWICE: once early
// (_rrEarlyFirstScreen in app.js) and once from initGoogle() below. Every
// thing it does is idempotent — the three builders guard on their own
// dataset.built / .header checks, and setting the same display twice is free.
//
// It is deliberately the ONLY place the "which of the three screens" question
// is answered. Do not re-write this decision anywhere else: an early paint
// that disagreed with initGoogle() would flash the wrong screen at the user.
// Returns 'app' | 'auth' | 'signing-in' | 'gate' so initGoogle() can follow
// the same branch for the token work, which is the half that DOES need Google.
function _rrShowFirstScreen() {
  _buildBetaGate();
  _buildAuthScreen();
  // v0.9.1285: _buildSetupScreen() was built into the DOM on every load,
  // yet showSetup() — the only thing that would reveal it — had no caller.
  // A whole form built for nobody, every page load. Both removed.
  _buildAppShell();

  var gate = document.getElementById('beta-gate');
  var auth = document.getElementById('auth-screen');

  // Master ID is a build-time constant, so this needs nothing external.
  state.masterSheetId = MASTER_SHEET_ID;
  try { localStorage.setItem('lv_master_id', state.masterSheetId); } catch (e) {}

  var savedUser = null, savedPersonalId = null;
  try {
    savedUser = localStorage.getItem('lv_user');
    savedPersonalId = localStorage.getItem('lv_personal_id');
  } catch (e) {}

  if (savedUser) {
    // Returning user — skip beta gate, they already have access
    if (gate) gate.style.display = 'none';
    try { state.user = JSON.parse(savedUser); } catch (e) {}
    rrSetHomeSheet(savedPersonalId, 'sign-in');   // v0.9.2058: the ONE writer (collections.js)
    showApp();
    showLoading();
    return 'app';
  }
  // v0.9.1892: with the invite screen switched off (config.js, launch day)
  // every new visitor goes straight to sign-in — exactly the branch below.
  if (_isBetaVerified() || (typeof rrInviteGateOn === 'function' && !rrInviteGateOn())) {
    // Beta code already entered (or no invite screen any more) — show auth screen
    if (gate) gate.style.display = 'none';
    // Bugfix 2026-04-14: if we're in the middle of an OAuth sign-in flow,
    // don't flash the auth screen behind the overlay. The overlay is already
    // shown by the window.onload handler that checks sessionStorage.
    var _midSignIn = false;
    try { _midSignIn = sessionStorage.getItem('lv_signing_in') === '1'; } catch (e) {}
    if (auth) auth.style.display = _midSignIn ? 'none' : 'flex';
    return _midSignIn ? 'signing-in' : 'auth';
  }
  // New user, no beta code — show the gate, hide auth
  if (auth) auth.style.display = 'none';
  if (gate) gate.style.display = 'flex';
  return 'gate';
}

// Is this page load a return trip from Google's OAuth redirect?
//
// This is the side-effect-free HALF of _checkOAuthRedirect()'s condition, and
// it exists so the early paint can ASK the question without ANSWERING it.
// _checkOAuthRedirect() rewrites the URL with history.replaceState and writes
// lv_token / lv_token_expiry — running that early would consume the token
// before initGoogle() ever sees it. So the early paint checks this instead,
// and when it is true it paints nothing at all and leaves the whole OAuth
// path to initGoogle(), exactly as today.
function _rrOAuthReturnPending() {
  try {
    var hash = window.location.hash;
    return !!hash && hash.indexOf('access_token') !== -1;
  } catch (e) { return false; }
}

function initGoogle() {
  _buildBetaGate();
  _buildAuthScreen();
  _buildAppShell();

  // Check if returning from OAuth redirect (GIS redirect mode)
  if (_checkOAuthRedirect()) {
    document.getElementById('beta-gate').style.display = 'none';
    document.getElementById('auth-screen').style.display = 'none';
    showApp();
    showLoading();
    _finishRedirectSignIn();
    return;
  }

  // v0.9.1924: wrapped — every quiet renewal goes through _rrWrapTokenClient
  // (the relay, no window) before Google's window. Its closing `);` is below.
  tokenClient = _rrWrapTokenClient(google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: SCOPES,
    callback: onTokenReceived,
    // ── v0.9.1792: THE SIX-MINUTE SILENCE HAD A CAUSE, AND THIS IS IT ────
    //
    // Brad's diary, 2026-09-20, 20:55 to 20:57: he tapped Reconnect FOUR
    // times, completed Google's two consent screens every time, and the log
    // shows four "6s CONSENT FALLBACK" lines and then NOTHING. No "token ok".
    // No "token error". Six minutes of silence, and he gave up and restarted.
    //
    // `callback` only ever fires for a token RESPONSE. Google Identity
    // Services reports a popup that was blocked, dismissed, or could not open
    // through a SEPARATE `error_callback` — and this client never had one. So
    // every one of those failures was dropped on the floor, which is exactly
    // why the log could say the request went out and never say what came back.
    //
    // An error we cannot see is an error we will be asked about again.
    error_callback: function (err) {
      var type = (err && (err.type || err.message)) || 'unknown';
      _rrTokenRenewing = false;
      _rrAuthLog('token popup FAILED: ' + type);
      try { console.warn('[Auth] token popup failed:', err); } catch (e) {}
      // popup_failed_to_open — the browser blocked it, and no amount of
      // tapping the same button will change that. Say so, once, in words that
      // tell him what to do instead of leaving him tapping.
      var bar = document.getElementById('rr-reconnect-bar');
      var b = bar && bar.querySelector('button');
      if (b) { b.disabled = false; b.textContent = 'Reconnect'; }
      if (type === 'popup_failed_to_open' && typeof showToast === 'function') {
        showToast('Google\u2019s sign-in window was blocked by the browser. Allow pop-ups for therailroster.com, or close and reopen the app.', 7000, true);
      }
    },
  }));

  // Paint (or re-affirm) the first screen. On a normal load this already ran
  // at DOMContentLoaded and every line of it is a no-op the second time.
  var _firstScreen = _rrShowFirstScreen();

  if (_firstScreen === 'app') {
    // If we already have a valid token (restored from localStorage), use it directly
    var _restoredExpiry = parseInt(localStorage.getItem('lv_token_expiry') || '0');
    if (accessToken && _restoredExpiry > Date.now() + 60 * 1000) {
      // Token is good for at least 1 more minute — load data now
      console.log('[Auth] Using restored token, skipping GIS popup');
      _tokenIsInitial = true;
      onTokenReceived({ access_token: accessToken });
      // Schedule a silent refresh for later
      if (window._tokenRefreshTimer) clearTimeout(window._tokenRefreshTimer);
      var _msLeft = _restoredExpiry - Date.now() - 5 * 60 * 1000;
      if (_msLeft < 60000) _msLeft = 60000;
      window._tokenRefreshTimer = setTimeout(function() {
        rrEnsureFreshToken('scheduled');       // v0.9.1540
      }, _msLeft);
    } else {
      // Token expired or missing — must request a new one via GIS
      const savedEmail = state.user?.email || '';
      tokenClient.requestAccessToken({ prompt: '', login_hint: savedEmail });
    }
  }
  // The 'auth', 'signing-in' and 'gate' cases need nothing further here —
  // _rrShowFirstScreen() already put the right screen on the display.
}

// v0.9.826 (TODO-003): view-only OFFLINE start. Returning user + saved
// snapshot → open the app on cached data with a banner; every write path is
// guarded elsewhere. When the connection returns, app-misc reloads the page
// into the normal signed-in flow. Uses the SAME loadAllData() pipeline as an
// online boot — the cache layers below it know to accept any-age caches.
function _enterOfflineMode() {
  var savedUser = null;
  try { savedUser = localStorage.getItem('lv_user'); } catch (e) {}
  var snap = null;
  try { snap = localStorage.getItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('') : 'lv_personal_cache')); } catch (e) {}
  if (!savedUser || !snap) {
    // First-time user or no snapshot — nothing useful to show offline.
    if (typeof _showOfflineBanner === 'function') _showOfflineBanner();
    return;
  }
  window._offlineMode = true;
  try { state.user = JSON.parse(savedUser); } catch (e) {}
  rrSetHomeSheet(localStorage.getItem('lv_personal_id'), 'sign-in');   // v0.9.2058: the ONE writer (collections.js)
  state.masterSheetId = MASTER_SHEET_ID;
  var _bg = document.getElementById('beta-gate');   if (_bg) _bg.style.display = 'none';
  var _as = document.getElementById('auth-screen'); if (_as) _as.style.display = 'none';
  showApp();
  showLoading();
  try { updateUserUI(); } catch (e) {}
  if (typeof _showOfflineBanner === 'function') _showOfflineBanner();
  console.warn('[Auth] OFFLINE MODE — booting from saved snapshot');
  loadAllData();
}
if (typeof window !== 'undefined') window._enterOfflineMode = _enterOfflineMode;

function handleSignIn() {
  // Use GIS popup flow — it caches consent so users only approve once
  // Popups work after user click (not blocked when triggered by button)
  // Bugfix 2026-04-14: cover the sign-in screen with a full overlay during
  // the OAuth round-trip so users don't see "Sign in to get started" again
  // after they pick their account. Persist the flag in sessionStorage too
  // so that if mobile Chrome reloads the page on OAuth return, we still
  // show the overlay during boot.
  if (window._signInInFlight) return; // ignore re-taps
  window._signInInFlight = true;
  try { sessionStorage.setItem('lv_signing_in', '1'); } catch(e) {}
  _showSignInLoadingOverlay();
  // Safety: if Google popup is cancelled/closed silently, restore screen after 45s
  if (window._signInSafetyTimer) clearTimeout(window._signInSafetyTimer);
  window._signInSafetyTimer = setTimeout(function() { _resetSignInButton(); }, 45000);
  try {
    // ── v0.9.1793: SHOW THE ACCOUNT CHOOSER ──────────────────────────────
    // [stated] Brad, after signing out: "i hit continue with google. nothing
    // happens." And: "i also don't get to choose if i have multiple
    // accounts... a user may be at a friends house and needs to use his
    // account and there is no way to select a different google account."
    //
    // BOTH of those were this one argument. `prompt: ''` means "use whatever
    // Google session is already there, and show NOTHING." Straight after a
    // sign-out there is nothing to resolve silently, so Google returned
    // nothing and displayed nothing: no window, no error, no toast. And
    // because it never shows a chooser, a second account was unreachable.
    //
    // Silent is the RIGHT behaviour for the background renewals that run
    // every 45 minutes — nobody wants a popup then, and those still use
    // prompt:''. It is the WRONG behaviour for a button a person has
    // deliberately pressed, where showing something is the entire point.
    _rrAuthLog('sign-in tapped: asking Google for the account chooser');
    tokenClient.requestAccessToken({ prompt: 'select_account' });
  } catch (e) {
    _rrAuthLog('sign-in THREW: ' + (e && e.message));
    _resetSignInButton();
    if (typeof showToast === 'function') showToast(rrSaveError(e, 'sign-in'), 4000, true);
  }
}

function _showSignInLoadingOverlay() {
  var existing = document.getElementById('signin-loading-overlay');
  if (existing) return;
  var ov = document.createElement('div');
  ov.id = 'signin-loading-overlay';
  ov.style.cssText = 'position:fixed;inset:0;background:var(--bg,#0d0d1a);z-index:99997;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--text,#eee);font-family:var(--font-body,sans-serif);padding:1rem';
  ov.innerHTML =
    '<div style="text-align:center;max-width:340px">'
    +   '<div style="font-family:var(--font-head,sans-serif);font-size:1.6rem;font-weight:700;margin-bottom:1.5rem">'
    +     'THE <span style="color:var(--t-accent)">RAIL</span> ROSTER'
    +   '</div>'
    +   '<div style="display:inline-block;width:44px;height:44px;border:3px solid rgba(255,255,255,0.15);border-top-color:var(--accent,#e04028);border-radius:50%;animation:spin 0.8s linear infinite;margin-bottom:1.2rem"></div>'
    +   '<div style="font-size:1rem;color:var(--text,#eee);margin-bottom:0.4rem">Signing you in…</div>'
    +   '<div style="font-size:0.8rem;color:var(--text-dim,#888);line-height:1.5">If a Google popup appeared, finish picking your account.<br>This usually takes a few seconds.</div>'
    + '</div>';
  document.body.appendChild(ov);
}

function _resetSignInButton() {
  // Hide the loading overlay (sign-in failed or was cancelled)
  var ov = document.getElementById('signin-loading-overlay');
  if (ov) ov.remove();
  window._signInInFlight = false;
  try { sessionStorage.removeItem('lv_signing_in'); } catch(e) {}
  if (window._signInSafetyTimer) { clearTimeout(window._signInSafetyTimer); window._signInSafetyTimer = null; }
  // Re-enable the .btn-google button (legacy state from earlier inline-spinner version)
  var _btn = document.querySelector('.btn-google');
  if (_btn && _btn.dataset.signing === '1') {
    _btn.dataset.signing = '';
    _btn.disabled = false;
    _btn.style.opacity = '';
    _btn.style.cursor = '';
    if (_btn.dataset.origHtml) _btn.innerHTML = _btn.dataset.origHtml;
  }
}

// Hide the loading overlay once the app actually shows (token success path).
// Hooked separately because onTokenReceived already calls _resetSignInButton
// on the error branch; on success we want the overlay to persist visually
// through showApp() until the dashboard renders, then disappear.
function _hideSignInOverlayWhenAppReady() {
  var ov = document.getElementById('signin-loading-overlay');
  if (!ov) return;
  // Fade out so the transition feels smoother than a hard cut
  ov.style.transition = 'opacity 0.25s';
  ov.style.opacity = '0';
  setTimeout(function() { if (ov && ov.parentNode) ov.remove(); }, 280);
  window._signInInFlight = false;
  try { sessionStorage.removeItem('lv_signing_in'); } catch(e) {}
  if (window._signInSafetyTimer) { clearTimeout(window._signInSafetyTimer); window._signInSafetyTimer = null; }
}
window._hideSignInOverlayWhenAppReady = _hideSignInOverlayWhenAppReady;


// ── 3. Token receipt + lifecycle ──
// ── Welcome card / contextual hints (moved to app-misc.js — Session 110, Round 2 Chunk 10) ──
function onGoogleSignIn(response) {
  const payload = parseJwt(response.credential);
  state.user = { name: payload.given_name, email: payload.email, picture: payload.picture };
  localStorage.setItem('lv_user', JSON.stringify(state.user));
}

// ── v0.9.1620: the token keeper writes the FLIGHT RECORDER ──────────────
// Brad's reconnect/account-picker loop survived the phone-Chrome sign-in
// fix (S87 open item 2), so per that plan the keeper now writes its diary
// into rr_sync_log ('auth' lines): every renewal attempt with its reason,
// every Google answer with its error code, the gesture layer, the card,
// and the 6-second consent fallback. Instrumentation ONLY — behavior is
// byte-for-byte v1619 (§324 pins the requestAccessToken count to prove it).
// Guarded: write-outbox.js loads first, but odd worlds get a silent no-op.
function _rrAuthLog(m) { try { if (window.rrSyncLog) window.rrSyncLog('auth', m); } catch (e) {} }

var accessToken = null;

// Restore token from localStorage (survives mobile page suspension)
(function _restoreToken() {
  var saved = localStorage.getItem('lv_token');
  var expiry = parseInt(localStorage.getItem('lv_token_expiry') || '0');
  if (saved && expiry > Date.now()) {
    accessToken = saved;
    console.log('[Auth] Restored token from localStorage, expires in', Math.round((expiry - Date.now())/60000), 'min');
    _rrAuthLog('boot: token restored, ' + Math.round((expiry - Date.now())/60000) + ' min left');
  } else if (saved) {
    _rrAuthLog('boot: stored token expired');
  }
})();

// Track whether this is the first token receipt (triggers full load) or a background refresh (just updates token)
var _tokenIsInitial = true;

// v0.9.1816: ONE copy of "pull the account's settings" (v1779), called from
// onTokenReceived on every initial token. Deliberately NOT awaited — a
// settings sync must never delay the collection loading. When something
// arrived from another device, only the settings that PAINT are replayed;
// every other one is read through _prefGet the next time it is used. Both
// replay functions are real — app.js:applyTheme, app.js:_applyCompactMode
// (a first draft called one that did not exist; the typeof guard hid it).
function _rrPullAccountPrefs() {
  try {
    if (typeof window.rrPrefsSync !== 'function') return;
    var nameBefore = '';
    try { nameBefore = (typeof rrGreetName === 'function') ? rrGreetName() : ''; } catch (e) {}
    window.rrPrefsSync().then(function (touched) {
      if (!touched) return;
      // v0.9.1994: a name typed on another device also renames the user's sheet.
      try { if (typeof rrGreetName === 'function' && rrGreetName() !== nameBefore && typeof rrSheetNameRefresh === 'function') rrSheetNameRefresh(); } catch (e) {}
      try { if (typeof applyTheme === 'function') applyTheme(); } catch (e) {}
      try { if (typeof _applyCompactMode === 'function') _applyCompactMode(); } catch (e) {}
      // v0.9.1920: a name typed on another device arrives here — repaint it.
      try { if (typeof updateUserUI === 'function') updateUserUI(); } catch (e) {}
      try { if (typeof rrPaintGreeting === 'function') rrPaintGreeting(); } catch (e) {}
      // v0.9.1985: a report saved on another device arrives here — redraw the list.
      try { if (typeof renderReportLibrary === 'function') renderReportLibrary(); } catch (e) {}
    });
  } catch (e) { console.warn('prefs sync:', e); }
}

// ── v0.9.1932 — THE ACCOUNT CHECK ────────────────────────────────────────
// Brad (2026-10-11): "i signed in using support@ on both my chrome users pages
// … both dashboards say collector, but the first one uses my bhale collection,
// the second one uses the support collection". The app remembered WHO used
// this browser (lv_user) but never asked whose pass Google had just handed
// back — renewals carry only a login_hint, and Google answers with whichever
// account that browser is signed into. So one account's pass ran under the
// other account's name, settings and saved sheet.
// Now every pass is checked against lv_user BEFORE it is used. A match (or no
// way to tell — offline) carries on as before. A different account stops
// everything — nothing loads, nothing saves, no renewal windows — and asks one
// question: "Use <new>" or "Go back to <old>".
var _rrPassOwners = {};        // pass fingerprint -> { email, name } ('' = could not tell)
var _rrAccountHold = null;     // { was, now, nowName, resp } while the question is up
function _rrPassFp(tok) { return String(tok || '').slice(-32); }
function _rrAccountWas() {
  try { return String((state && state.user && state.user.email) || '').trim().toLowerCase(); } catch (e) { return ''; }
}
// true = use this pass now; false = it will come back here (lookup) or is held
function _rrAccountGate(resp) {
  var was = _rrAccountWas();
  if (!was || !resp || !resp.access_token) return true;     // first sign-in: whoever it is, is the account
  var fp = _rrPassFp(resp.access_token);
  if (resp.email && !_rrPassOwners[fp]) _rrPassOwners[fp] = { email: String(resp.email).trim().toLowerCase(), name: '' };
  var hit = _rrPassOwners[fp];
  // a pass already checked on an earlier start needs no second lookup (a
  // returning start restores its saved pass — no wait, works offline)
  if (!hit) { try { var sv = JSON.parse(localStorage.getItem(RR_TOKEN_OWNER_KEY) || 'null'); if (sv && sv.fp === fp && sv.email) hit = _rrPassOwners[fp] = { email: sv.email, name: '' }; } catch (e) {} }
  if (!hit) {
    if (typeof fetch !== 'function') return true;
    fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + resp.access_token } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (info) { _rrPassOwners[fp] = { email: String((info && info.email) || '').trim().toLowerCase(), name: (info && (info.given_name || info.name)) || '' }; })
      .catch(function () { _rrPassOwners[fp] = { email: '', name: '' }; })
      .then(function () { onTokenReceived(resp); });
    return false;
  }
  if (!hit.email) return true;                               // no way to tell (offline): as before
  if (hit.email === was) {
    try { localStorage.setItem(RR_TOKEN_OWNER_KEY, JSON.stringify({ fp: fp, email: hit.email })); } catch (e) {}
    return true;
  }
  _rrAccountMismatch(was, hit, resp);
  return false;
}
function _rrAccountMismatch(was, hit, resp) {
  _rrAccountHold = { was: was, now: hit.email, nowName: hit.name || '', resp: resp };
  _rrTokenRenewing = false;
  if (window._tokenRefreshTimer) { clearTimeout(window._tokenRefreshTimer); window._tokenRefreshTimer = null; }
  _rrAuthLog('ACCOUNT CHECK: the pass is ' + hit.email + ', this browser was used by ' + was + ' — held, asking');
  try { if (typeof _hideSignInOverlayWhenAppReady === 'function') _hideSignInOverlayWhenAppReady(); } catch (e) {}
  _rrAccountHoldShow();
}
function _rrAccountHoldShow() {
  var h = _rrAccountHold;
  if (!h) return;
  var old = document.getElementById('rr-account-hold');
  if (old) old.remove();
  var esc = function (s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ov = document.createElement('div');
  ov.id = 'rr-account-hold';
  ov.className = 'rr-account-hold';
  ov.innerHTML =
    '<div class="rr-account-card" role="dialog" aria-labelledby="rr-account-title">' +
      '<div class="rr-account-title" id="rr-account-title">' + RR_ACCOUNT_CHECK.title + '</div>' +
      '<div class="rr-account-text">' + RR_ACCOUNT_CHECK.text.replace('{was}', '<b>' + esc(h.was) + '</b>').replace('{now}', '<b>' + esc(h.now) + '</b>') + '</div>' +
      '<button type="button" class="rr-account-use" data-acct="use">' + RR_ACCOUNT_CHECK.use.replace('{now}', esc(h.now)) + '</button>' +
      '<div class="rr-account-note">' + RR_ACCOUNT_CHECK.useNote.replace('{was}', esc(h.was)) + '</div>' +
      '<button type="button" class="rr-account-back" data-acct="back">' + RR_ACCOUNT_CHECK.back.replace('{was}', esc(h.was)) + '</button>' +
    '</div>';
  // Back must not close it: there is no third answer.
  if (typeof window.rrDismissGuard === 'function') window.rrDismissGuard(ov, function () {});
  document.body.appendChild(ov);
  ov.querySelector('[data-acct="use"]').onclick = function () { _rrAccountUseNew(); };
  ov.querySelector('[data-acct="back"]').onclick = function () { _rrAccountGoBack(); };
}
// "Use <new>": this browser changes hands, exactly as signing out and in would
// — the old account's local copies are cleared (its data is safe in its own
// Google account), the new pass is kept, and the app starts again as <new>.
async function _rrAccountUseNew() {
  var h = _rrAccountHold;
  if (!h) return;
  try {
    var pending = (typeof rrOutboxCount === 'function') ? rrOutboxCount() : 0;
    if (pending > 0) {
      var go = await appConfirm(RR_ACCOUNT_CHECK.pending.replace('{n}', String(pending)).replace('{was}', h.was),
        { title: RR_ACCOUNT_CHECK.pendingTitle, ok: RR_ACCOUNT_CHECK.pendingOk, cancel: RR_ACCOUNT_CHECK.pendingCancel, danger: true });
      if (!go) return;
    }
    if (typeof rrClearAccountStorage === 'function') rrClearAccountStorage();
    localStorage.setItem('lv_user', JSON.stringify({ name: h.nowName || '', email: h.now }));
    localStorage.setItem('lv_token', h.resp.access_token);
    localStorage.setItem('lv_token_expiry', String(Date.now() + 55 * 60 * 1000));
    localStorage.setItem(RR_TOKEN_OWNER_KEY, JSON.stringify({ fp: _rrPassFp(h.resp.access_token), email: h.now }));
    _rrAuthLog('ACCOUNT CHECK: switched this browser to ' + h.now);
  } catch (e) { console.warn('[Auth] account switch:', e); }
  location.reload();
}
// "Go back to <old>": drop the other account's pass and ask for <old>'s —
// through the same door as every renewal, so a linked device gets it from the
// relay with no window; otherwise Google's account chooser opens on <old>.
function _rrAccountGoBack() {
  var h = _rrAccountHold;
  if (!h) return;
  _rrAccountHold = null;
  try { delete _rrPassOwners[_rrPassFp(h.resp.access_token)]; } catch (e) {}
  try { var ov = document.getElementById('rr-account-hold'); if (ov) ov.remove(); } catch (e) {}
  _rrAuthLog('ACCOUNT CHECK: going back to ' + h.was);
  try { tokenClient.requestAccessToken({ prompt: 'select_account', login_hint: h.was }); }
  catch (e) { _rrAuthLog('account check: request threw ' + (e && e.message)); }
}
if (typeof window !== 'undefined') {
  window._rrAccountGate = _rrAccountGate;
  window._rrAccountUseNew = _rrAccountUseNew;
  window._rrAccountGoBack = _rrAccountGoBack;
  window._rrAccountHoldNow = function () { return _rrAccountHold; };
  window._rrPassOwnersReset = function () { _rrPassOwners = {}; };   // tests: a fresh start's empty memory
}

function onTokenReceived(resp) {
  // Bugfix 2026-04-14: only clear the sign-in overlay on ERROR path.
  // On SUCCESS path, leave the overlay up until showApp() runs — otherwise
  // the auth screen flashes for 2-3 seconds between token arrival and
  // dashboard render. showApp() calls _hideSignInOverlayWhenAppReady().
  if (resp.error) {
    try { _resetSignInButton(); } catch(e) {}
    console.error('Token error:', resp);
    _rrAuthLog('token error: ' + (resp.error || '?') + (resp.error_subtype ? '/' + resp.error_subtype : ''));
    // If silent token refresh failed, prompt user to sign in again
    if (resp.error === 'interaction_required' || resp.error === 'login_required') {
      // v0.9.1540 (Brad: "i don't want the user to have to sign out and sign
      // back in for a stupid token — they won't understand that"). This used
      // to throw the whole app back to the sign-in screen, which reads as
      // "you have been logged out" for what is really a one-hour token doing
      // exactly what Google designed it to do. If the app is already open and
      // showing data, keep it open: retry on their next click, and only ask
      // if that fails too.
      var _appOpen = document.getElementById('app');
      _rrTokenRenewing = false;
      if (_appOpen && _appOpen.classList.contains('active')) {
        _rrArmGestureRenew();
        return;
      }
      _tokenIsInitial = true;
      // Nothing on screen yet — the sign-in screen IS the right answer here.
      document.getElementById('auth-screen').style.display = 'flex';
      document.getElementById('app').classList.remove('active');
    }
    return;
  }

  // v0.9.1932 — THE ACCOUNT CHECK. A pass is only taken if it belongs to the
  // account this browser was last used by (see _rrAccountGate below).
  if (!_rrAccountGate(resp)) return;

  const isInitial = _tokenIsInitial;
  _tokenIsInitial = false; // all subsequent tokens are background refreshes
  _rrAuthLog('token ok (' + (isInitial ? 'initial' : 'refresh') + ')');

  _rrNoteGrantedScopes(resp && resp.scope, resp && resp.access_token);   // v0.9.998: what Google actually granted
  accessToken = resp.access_token;
  // Persist token + expiry so it survives mobile page suspension
  localStorage.setItem('lv_token', accessToken);
  localStorage.setItem('lv_token_expiry', String(Date.now() + 55 * 60 * 1000));

  // v0.9.1540: a live token means every fallback stands down.
  _rrTokenRenewing = false;
  _rrTokenGestureArmed = false;
  try {
    var _rb = document.getElementById('rr-reconnect-bar');
    if (_rb) _rb.remove();
  } catch (eRB) {}

  // Renew well before the hour is up, not at the last minute — the old timer
  // fired at 55 minutes, leaving five minutes to get it right if the quiet
  // path was blocked. 45 gives the click-retry room to work unnoticed.
  if (window._tokenRefreshTimer) clearTimeout(window._tokenRefreshTimer);
  window._tokenRefreshTimer = setTimeout(() => {
    rrEnsureFreshToken('scheduled');
  }, 45 * 60 * 1000);

  // Background refresh — just update the token, don't reload data
  if (!isInitial) {
    // v0.9.1540: unless the app has been sitting there with NOTHING, which is
    // what a dead token looks like on screen — Brad's empty Master Catalog.
    // Getting the token back has to bring the trains back with it, or he is
    // still looking at "No items match your filters" and none the wiser.
    try {
      var _empty = !state.masterData || !state.masterData.length;
      if (_empty && typeof loadAllData === 'function') {
        console.log('[Auth] token restored while the app had no data — reloading');
        loadAllData();
      }
    } catch (eRL) {}
    // v0.9.1979 ("when i do sign in, its like i have to do it 2 or three
    // times"): a pass that arrives while the sign-in screen is up — Brad
    // tapped "Sign in with Google" over an app that had already loaded — is
    // the sign-in finishing. It used to be taken as a quiet renewal and
    // nothing else, so the sign-in screen stayed and the tap looked dead.
    // Bring the app back (showApp hides the sign-in screen and its overlay).
    try {
      var _appEl = document.getElementById('app');
      var _authEl = document.getElementById('auth-screen');
      var _authUp = !!(_authEl && _authEl.style.display && _authEl.style.display !== 'none');
      if (_authUp && _appEl && !_appEl.classList.contains('active') && typeof showApp === 'function') {
        _rrAuthLog('pass arrived over the sign-in screen — showing the app');
        showApp();
      }
    } catch (eSA) {}
    // v0.9.1979: saves kept on this device while the pass was out go up now,
    // not at the next minute's retry (the same retry the outbox runs on its own).
    try {
      if (typeof rrOutboxCount === 'function' && rrOutboxCount() > 0 && typeof rrOutboxRetry === 'function') rrOutboxRetry();
    } catch (eOB) {}
    return;
  }

  // ── Initial sign-in / app startup path ──

  // v0.9.998: stop here if Google told us Drive access was NOT granted —
  // the user unticked (or never ticked) the granular-permissions checkbox.
  // Going further would create a session that silently cannot save.
  if (_rrDriveScopeDenied()) {
    _rrShowScopeNeededScreen();
    return;
  }

  // Fetch user info from Google if we don't have it yet
  if (!state.user) {
    fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: 'Bearer ' + accessToken }
    })
    .then(r => r.json())
    .then(info => {
      state.user = { name: info.given_name || info.name || 'User', email: info.email };
      localStorage.setItem('lv_user', JSON.stringify(state.user));
      updateUserUI();
    }).catch(e => { console.warn('[Auth] User info fetch failed (non-fatal):', e); });
  } else {
    updateUserUI();
  }

  // Master sheet is hardcoded
  state.masterSheetId = MASTER_SHEET_ID;
  localStorage.setItem('lv_master_id', state.masterSheetId);

  // v0.9.1816 — THE ACCOUNT'S SETTINGS ARE PULLED ON EVERY START.
  // v1779 wrote this pull into the branch below that runs only when the Drive
  // config file is MISSING and the sheet has to be found by name. On a normal
  // start that branch is skipped, so for five weeks a device only ever SENT
  // settings (when it changed one) and never RECEIVED the other device's —
  // Brad's "my phone and desktop disagree", still, after "all eighteen
  // preferences follow the account". Proven live 2026-09-27: 12 s after a
  // normal start, rrPrefsSync had not run. Once per start, on the path every
  // start takes, before the config read.
  if (isInitial) _rrPullAccountPrefs();

  // Always sync from Drive config to ensure correct sheet ID across devices
  driveReadConfig().then(async config => {
    if (config && config.personalSheetId) {
      // Always use Drive config as source of truth
      rrSetHomeSheet(config.personalSheetId, 'sign-in');   // v0.9.2058: the ONE writer (collections.js)
      localStorage.setItem('lv_personal_id', config.personalSheetId);
      if (config.vaultId)      { driveCache.vaultId = config.vaultId;           localStorage.setItem('lv_vault_id', config.vaultId); }
      if (config.photosId)     { driveCache.photosId = config.photosId;         localStorage.setItem('lv_photos_id', config.photosId); }
      if (config.soldPhotosId) { driveCache.soldPhotosId = config.soldPhotosId; localStorage.setItem('lv_sold_photos_id', config.soldPhotosId); }
      loadAllData();
    } else {
      // Config file not found — try searching Drive by sheet name
      const foundId = await driveFindPersonalSheet();
      if (foundId) {
        rrSetHomeSheet(foundId, 'sign-in');   // v0.9.2058: the ONE writer (collections.js)
        localStorage.setItem('lv_personal_id', foundId);
        // Write config so future loads are faster
        // v0.9.1266 (R2): this used to write {personalSheetId} on its own, and
        // driveWriteConfig replaced the whole file — so arriving here (which
        // happens whenever the config read fails, including a transient 403)
        // wiped the three photo-folder ids for every other device. Send what
        // we know, and let the merge keep the rest.
        driveWriteConfig(Object.assign({ personalSheetId: foundId }, driveKnownFolderIds()))
          .catch(e => console.warn('Config write after sheet search:', e));
        loadAllData();
        return;
      }
      // No config and no sheet found — check localStorage before creating anything new
      rrSetHomeSheet(localStorage.getItem('lv_personal_id'), 'sign-in');   // v0.9.2058: the ONE writer (collections.js)
      if (!state.personalSheetId) {
        // No sheet found anywhere — create one for this new user
        createPersonalSheet({ newMember: true }).then(loadAllData).catch(e => {
          console.error('[Setup] createPersonalSheet failed:', e);
          showToast('Could not create your collection sheet. Please sign out and try again.', 4000, true);
          hideLoading();
        });
      } else {
        // trashfolder (2026-11-29, PLAN_2026-11-29_TRASH_NO_SECOND_FOLDER.md): the
        // settings file AND the name search found nothing, so this id is only the
        // device's memory — the folder may be in the trash. Ask Drive first; a
        // definite 'trashed' / 'gone' (rrSheetStatus notes it) skips the folder
        // set-up, which would otherwise make a second "The Rail Roster" folder.
        // Any other answer: the set-up runs exactly as before.
        var _sgSt = '';
        try { if (typeof rrSheetStatus === 'function') _sgSt = await rrSheetStatus(state.personalSheetId); } catch (eSt) {}
        if (_sgSt !== 'trashed' && _sgSt !== 'gone') driveEnsureSetup().catch(e => console.warn('Drive setup:', e));
        // (v0.9.1816: the account-settings pull that used to sit HERE — and
        // therefore ran only on this fallback path — now runs on every start
        // from _rrPullAccountPrefs, above the config read.)
        loadAllData();
      }
    }
  }).catch(async () => {
    // Drive read failed — try searching by sheet name
    const foundId = await driveFindPersonalSheet();
    if (foundId) {
      rrSetHomeSheet(foundId, 'sign-in');   // v0.9.2058: the ONE writer (collections.js)
      localStorage.setItem('lv_personal_id', foundId);
      // v0.9.1266 (R2) — same as the branch above. This one is reached after
      // driveReadConfig has already thrown, which is exactly when we know the
      // least and so exactly when a whole-file replace did the most damage.
      driveWriteConfig(Object.assign({ personalSheetId: foundId }, driveKnownFolderIds()))
        .catch(e => console.warn('Config write after sheet search:', e));
      loadAllData();
      return;
    }
    // Fall back to localStorage
    rrSetHomeSheet(localStorage.getItem('lv_personal_id'), 'sign-in');   // v0.9.2058: the ONE writer (collections.js)
    if (!state.personalSheetId) {
      // No sheet found anywhere — create one for this new user
      createPersonalSheet({ newMember: true }).then(loadAllData).catch(e => {
        console.error('[Setup] createPersonalSheet failed:', e);
        showToast('Could not create your collection sheet. Please sign out and try again.', 4000, true);
        hideLoading();
      });
    } else {
      loadAllData();
    }
  });
}

// Refresh token when page resumes from background (e.g. returning from camera on mobile)
// (Session 155: removed auto-lock on visibilitychange/beforeunload.
//  Structural protection is applied once per session by ensureSheetProtection,
//  scheduled from loadAllData, and can be re-applied from the "Protect key
//  columns" button in Preferences — no per-pause API noise.
//
//  v0.9.1269 (R10): this note used to say the same thing in the present tense
//  while neither the sign-in call nor the button existed. It was written in
//  Session 155 describing an intention, and read for twelve sessions as a
//  description of the code. Both now exist; that is the only reason this
//  sentence is allowed to stand.)

// ── v0.9.1540: the token keeper ─────────────────────────────────────────
// Brad, when his second account showed an empty Master Catalog: "we don't
// ever need a token to fail... i don't want the user to have to sign out and
// sign back in for a stupid token. they won't understand that."
//
// He is right, and the failure was ugly: Google access tokens last an hour,
// the quiet renewal needs an active Google session for THAT account in the
// browser, and when it cannot get one it falls back to a popup — which Chrome
// blocks, because no one clicked anything. Result: no token, every fetch
// returns nothing, and the app cheerfully renders "No items match your
// filters" over a collection of 3,370 items. A tester reads that as: the app
// lost my trains.
//
// Three layers, in order of how invisible they are:
//   1. RENEW EARLY — top up while the app is in use, long before expiry, and
//      whenever the tab is brought back to the front.
//   2. RENEW ON THE NEXT CLICK — if the quiet renewal is blocked, wait for the
//      user's next click or keypress and retry then. A click is exactly the
//      gesture the browser wanted, so the popup is allowed and usually never
//      appears at all. The user does nothing and notices nothing.
//   3. ONLY THEN, ASK — a small banner with one Reconnect button. Never a
//      sign-out, never an empty collection pretending to be an empty
//      collection.
var _rrTokenRenewing = false;      // a request is in flight
var _rrTokenGestureArmed = false;  // waiting for the user's next click
var _RR_TOKEN_MARGIN_MS = 15 * 60 * 1000;   // renew when under 15 minutes left
var _RR_TOKEN_USABLE_MS = 60 * 1000;        // v0.9.1792: but he is only STUCK when it is all but gone

function _rrTokenExpiry() {
  try { return parseInt(localStorage.getItem('lv_token_expiry') || '0'); } catch (e) { return 0; }
}
// ── v0.9.1792: ONE FUNCTION WAS ANSWERING TWO DIFFERENT QUESTIONS ───────
//
// From Brad's own sign-in diary, 2026-09-20. At 20:12 he got a token good
// until 21:07. At 20:53 the heartbeat looked at it, saw 14m36s left, called
// that "not healthy", and by 20:54:53 had shown him
// "Google needs you to reconnect" — WHILE THE TOKEN STILL HAD THIRTEEN
// MINUTES OF LIFE IN IT. Nothing was wrong. He could still work.
//
// And the app knew it: at 20:59:02, after he restarted in desperation, the
// boot path picked up THE SAME TOKEN and logged "token restored, 9 min left /
// token ok". Boot said nine minutes was fine; the heartbeat said fourteen
// meant logged out. Same token, two verdicts, because both were asking
// _rrTokenHealthy() and it only ever knew how to answer one question.
//
// "Should I renew soon?" and "Can this person work?" are not the same
// question, and the 15-minute margin belongs ONLY to the first. Renewing
// early is right and stays; telling him he is logged out because a renewal
// is DUE is the bug.
function _rrTokenFresh() {          // should we renew? (early, on purpose)
  return !!accessToken && _rrTokenExpiry() > Date.now() + _RR_TOKEN_MARGIN_MS;
}
function _rrTokenUsable() {         // can he work RIGHT NOW? the only thing a user cares about
  return !!accessToken && _rrTokenExpiry() > Date.now() + _RR_TOKEN_USABLE_MS;
}
// Kept as the old name so nothing silently changes meaning under a caller
// that has not been looked at. Every call site below was.
function _rrTokenHealthy() { return _rrTokenFresh(); }
// ═══ v0.9.1924 — THE QUIET RENEWAL ════════════════════════════════════════
// Brad, 2026-10-11: "when working in the app a google screen flashes up and off
// before you can read it. its super annoying and users have complained."
// Google's pass lasts one hour, and a browser-only app can only renew it by
// opening Google's window (tokenClient.requestAccessToken, prompt '') — which
// approves instantly and closes itself. That is the flash. Google's own answer
// (its "code model") is a server that keeps a long-lasting renewal key; relay
// v4.6 is that server. So EVERY quiet renewal in the app goes through ONE door,
// the wrapped tokenClient below (all ten call sites already call it):
//   • this device has a key from the relay → ask the relay for a fresh pass
//     (auth_renew). No window.
//   • no key yet → open Google's CODE window instead of the token window (the
//     same one window, inside the same click if there was one), hand the code
//     to the relay (auth_link): the pass comes back AND the device is linked.
//   • anything else, or the relay cannot help → exactly what the app did
//     before: Google's token window. It can never be worse than today.
// Only quiet renewals (prompt '' / none) take this door; sign-in, account
// choice and consent screens go straight to Google as before. ONE switch,
// RR_QUIET_RENEW in config.js.
var _rrQuietDownUntil = 0;          // the relay could not help recently → use the window until then
var _rrCodeClient = null, _rrCodeFor = '';
// v0.9.1982 (Brad, 2026-10-18: "i hit continue and then continue again. then it
// asked me again, like 10 seconds later"): when Google's one-time setup window is
// open, this is when it opened. While it is open, the app waits for ITS answer —
// no second window, no 6-second "silent" timer, no click-retry, no consent window
// on top. Its answer or its closing clears it; RR_LINK_WINDOW_MAX_MS (config.js) is
// only the outer limit for a window that never answers.
var _rrLinkOpenAt = 0;
function _rrLinkWaiting() {
  return _rrLinkOpenAt > 0 && (Date.now() - _rrLinkOpenAt) < RR_LINK_WINDOW_MAX_MS;
}
var _RR_QUIET_DOWN_MS = 10 * 60 * 1000;
var _RR_QUIET_UNSET_MS = 6 * 60 * 60 * 1000;     // relay has no secret yet — look again in 6 hours
var _RR_QUIET_NOKEY_MS = 7 * 24 * 60 * 60 * 1000;

function _rrQuietUser() {
  try { return String((state && state.user && state.user.email) || '').trim().toLowerCase(); } catch (e) { return ''; }
}
function _rrQuietOn() {
  var mode = (typeof RR_QUIET_RENEW !== 'undefined') ? RR_QUIET_RENEW : 'off';
  if (mode === 'all') return !!_rrQuietUser();
  if (mode === 'owners') {
    var em = _rrQuietUser();
    return !!em && (typeof RR_OWNER_EMAILS !== 'undefined') && RR_OWNER_EMAILS.indexOf(em) >= 0;
  }
  return false;
}
// This device's key — only if it belongs to the account signed in now.
function _rrQuietDevice() {
  try {
    var j = JSON.parse(localStorage.getItem(RR_RENEW_DEVICE_KEY) || 'null');
    if (j && j.device && j.email && String(j.email).toLowerCase() === _rrQuietUser()) return j;
  } catch (e) {}
  return null;
}
function _rrQuietStoredDevice() {
  try { var j = JSON.parse(localStorage.getItem(RR_RENEW_DEVICE_KEY) || 'null'); return (j && j.device) ? j : null; } catch (e) { return null; }
}
function _rrQuietSave(device, email) {
  try { localStorage.setItem(RR_RENEW_DEVICE_KEY, JSON.stringify({ device: String(device), email: String(email).toLowerCase() })); } catch (e) {}
}
function _rrQuietForget() { try { localStorage.removeItem(RR_RENEW_DEVICE_KEY); } catch (e) {} }
function _rrQuietNoKeyUntil() {
  try { return parseInt(localStorage.getItem(RR_RENEW_NOKEY_KEY) || '0', 10) || 0; } catch (e) { return 0; }
}
// The relay could not help: remember for how long, by what it said.
function _rrQuietBackOff(out) {
  var msg = out && out.message;
  _rrQuietDownUntil = Date.now() + (msg === 'not_set_up' ? _RR_QUIET_UNSET_MS : _RR_QUIET_DOWN_MS);
}
// A pass from the relay goes down the SAME road as one from Google's window:
// to whatever callback the token client holds RIGHT NOW. sheets.js, drive.js
// and write-outbox.js swap tokenClient.callback for one request and restore
// it in their own callback — a hard-coded onTokenReceived here would strand
// them until their timeouts said "session expired".
function _rrQuietPass(out, real) {
  // v0.9.1932: the relay says whose pass it is — the account check needs no lookup
  var resp = { access_token: out.access_token, expires_in: out.expires_in, scope: out.scope || '', email: out.email || '' };
  var cb = (real && typeof real.callback === 'function') ? real.callback
         : (typeof onTokenReceived === 'function' ? onTokenReceived : null);
  if (cb) cb(resp);
}
function _rrQuietRenew(dev, real, opts) {
  _rrAuthLog('quiet renewal: asking the relay');
  var fallback = function (why) {
    _rrAuthLog('quiet renewal failed (' + why + ') — using Google’s window');
    _rrAuthWindowNote(opts, 'a quiet renewal that could not finish (the window is its fallback)');
    try { real.requestAccessToken(opts); } catch (e) { _rrAuthLog('window request threw: ' + (e && e.message)); }
  };
  Promise.resolve(typeof vaultPost === 'function' ? vaultPost({ action: 'auth_renew', device: dev.device, email: dev.email }) : null)
    .then(function (out) {
      if (out && out.status === 200 && out.access_token) {
        _rrAuthLog('quiet renewal ok — no window');
        _rrQuietPass(out, real);
        return;
      }
      var st = out ? out.status : 'no answer';
      // The relay no longer knows this device (signed out elsewhere, or the
      // person removed the app's access): forget the key; the next renewal
      // links again.
      if (out && (out.status === 404 || out.status === 409 || out.status === 410)) _rrQuietForget();
      else _rrQuietBackOff(out);
      fallback(st + (out && out.message ? ' ' + out.message : ''));
    })
    .catch(function (e) { _rrQuietBackOff(null); fallback('error ' + (e && e.message)); });
}
function _rrQuietLink(real, opts) {
  var em = _rrQuietUser();
  if (_rrLinkWaiting()) {
    _rrAuthLog('quiet renewal: Google’s setup window is already open — waiting for its answer, not opening another');
    return;
  }
  if (!_rrCodeClient || _rrCodeFor !== em) {
    _rrCodeFor = em;
    _rrCodeClient = google.accounts.oauth2.initCodeClient({
      client_id: CLIENT_ID,
      scope: SCOPES,
      ux_mode: 'popup',
      login_hint: em || undefined,
      callback: function (resp) { _rrQuietOnCode(resp, real, opts); },
      error_callback: function (err) {
        var type = (err && (err.type || err.message)) || 'unknown';
        _rrLinkOpenAt = 0;
        _rrAuthLog('quiet link window FAILED: ' + type);
        _rrQuietDownUntil = Date.now() + _RR_QUIET_DOWN_MS;
        // The same as the token window failing: wait for a click.
        _rrTokenRenewing = false;
        try { _rrArmGestureRenew(); } catch (e) {}
      },
    });
  }
  _rrAuthLog('quiet renewal: linking this device (Google’s window, once)');
  _rrLinkOpenAt = Date.now();
  try { _rrCodeClient.requestCode(); }
  catch (e) { _rrLinkOpenAt = 0; throw e; }   // it never opened: nothing to wait for
}
function _rrQuietOnCode(resp, real, opts) {
  _rrLinkOpenAt = 0;   // the window answered: it is closed
  if (!resp || resp.error || !resp.code) {
    _rrAuthLog('quiet link answer: ' + ((resp && resp.error) || 'no code'));
    _rrQuietDownUntil = Date.now() + _RR_QUIET_DOWN_MS;
    _rrTokenRenewing = false;
    try { _rrArmGestureRenew(); } catch (e) {}
    return;
  }
  var em = _rrQuietUser();
  var old = _rrQuietStoredDevice();
  // old_device: a key this device holds for ANOTHER account — the relay forgets it.
  Promise.resolve(typeof vaultPost === 'function'
      ? vaultPost({ action: 'auth_link', code: resp.code, email: em, old_device: (old && old.device) || undefined })
      : null)
    .then(function (out) {
      if (out && out.status === 200 && out.device && out.access_token) {
        _rrQuietSave(out.device, out.email || em);
        _rrAuthLog('quiet renewal: this device is linked — no more windows');
        _rrQuietPass(out, real);
        return;
      }
      if (out && out.status === 409 && out.message === 'no_key' && out.access_token) {
        try { localStorage.setItem(RR_RENEW_NOKEY_KEY, String(Date.now() + _RR_QUIET_NOKEY_MS)); } catch (e) {}
        _rrAuthLog('quiet link: Google gave no renewal key — keeping the window for now');
        _rrQuietPass(out, real);
        return;
      }
      _rrQuietBackOff(out);
      _rrAuthLog('quiet link failed (' + (out ? out.status + ' ' + (out.message || '') : 'no answer') + ') — waiting for a click');
      _rrTokenRenewing = false;
      try { _rrArmGestureRenew(); } catch (e) {}
    })
    .catch(function (e) {
      _rrQuietBackOff(null);
      _rrAuthLog('quiet link error: ' + (e && e.message));
      _rrTokenRenewing = false;
      try { _rrArmGestureRenew(); } catch (e2) {}
    });
}
// ══ v0.9.1953 — AN EXTRA PERMISSION THAT LASTS (Brad: "yes") ═══════════════
// The extra-permission window (_rrRequestExtraScope) gives a pass for ONE hour:
// the next quiet renewal comes from the relay's renewal key, which was made for
// the app's normal permissions only, so the extra one drops. This asks Google's
// CODE window instead — normal permissions + the extra one, prompt 'consent' so
// Google hands a NEW renewal key — and auth_link swaps it in for this account
// (the relay keeps one key per account). Then ONE renewal is asked for at once:
// the pass it brings is the proof — if it carries the extra permission, every
// renewal after it will. Returns false at once (nothing opened) when this road
// is not available, so the caller can open the one-hour window inside the same
// click. onDone(granted, lasting).
function _rrLinkLastingScope(extraScope, onDone) {
  var done = function (g, l) { try { if (onDone) onDone(!!g, !!l); } catch (e) {} };
  var em = _rrQuietUser();
  if (!_rrQuietOn() || !em || typeof vaultPost !== 'function' || typeof google === 'undefined'
      || !google.accounts || !google.accounts.oauth2 || !google.accounts.oauth2.initCodeClient) return false;
  var has = function (sc) { return (' ' + (sc || '') + ' ').indexOf(' ' + extraScope + ' ') >= 0; };
  var usePass = function (pass) {
    accessToken = pass.access_token;
    window.accessToken = accessToken;
    _rrNoteGrantedScopes(pass.scope, pass.access_token);
    try {
      localStorage.setItem('lv_token', accessToken);
      localStorage.setItem('lv_token_expiry', String(Date.now() + ((parseInt(pass.expires_in || '3600', 10) || 3600) - 300) * 1000));
    } catch (e) {}
  };
  try {
    var cc = google.accounts.oauth2.initCodeClient({
      client_id: CLIENT_ID,
      scope: SCOPES + ' ' + extraScope,
      include_granted_scopes: true,
      prompt: 'consent',
      ux_mode: 'popup',
      login_hint: em,
      callback: function (resp) {
        if (!resp || resp.error || !resp.code) { _rrAuthLog('lasting permission: ' + ((resp && resp.error) || 'no code')); return done(false, false); }
        var old = _rrQuietStoredDevice();
        Promise.resolve(vaultPost({ action: 'auth_link', code: resp.code, email: em, old_device: (old && old.device) || undefined }))
          .then(function (out) {
            if (!out || !out.access_token) {
              _rrAuthLog('lasting permission: the relay said ' + (out ? out.status + ' ' + (out.message || '') : 'nothing'));
              return done(false, false);
            }
            usePass(out);
            if (!(out.status === 200 && out.device)) {          // a pass, but no renewal key stored for it
              _rrAuthLog('lasting permission: ' + (has(out.scope) ? 'granted for this hour only (no renewal key)' : 'NOT granted'));
              return done(has(out.scope), false);
            }
            _rrQuietSave(out.device, out.email || em);
            // the proof: one renewal through the new key
            return Promise.resolve(vaultPost({ action: 'auth_renew', device: out.device, email: out.email || em }))
              .then(function (r) {
                if (r && r.status === 200 && r.access_token && has(r.scope)) {
                  usePass(r);
                  _rrAuthLog('lasting permission: granted and kept through renewals');
                  return done(true, true);
                }
                // the renewal came back without it (or not at all): keep the pass the
                // window gave — it carries the permission for this hour — and say so
                if (r && r.status === 200 && r.access_token) _rrAuthLog('lasting permission: granted, but the renewal dropped it — this hour only');
                else _rrAuthLog('lasting permission: renewal check failed (' + (r ? r.status : 'no answer') + ')');
                done(has(out.scope), false);
              });
          })
          .catch(function (e) { _rrAuthLog('lasting permission error: ' + (e && e.message)); done(false, false); });
      },
      error_callback: function (err) {
        _rrAuthLog('lasting permission window FAILED: ' + ((err && (err.type || err.message)) || 'unknown'));
        done(false, false);
      },
    });
    cc.requestCode();
    return true;
  } catch (e) {
    _rrAuthLog('lasting permission could not start: ' + (e && e.message));
    return false;
  }
}
if (typeof window !== 'undefined') window._rrLinkLastingScope = _rrLinkLastingScope;

// ── THE HINT (T-2026-11-05-03) ───────────────────────────────────────────
// The testing chat, 2026-11-07, on Brad's Android phone: while he scrolled an
// item page, Google's "Select an account" box came up with the TEST account
// pre-picked — while the app was signed in as bhale@. Google offers first
// whichever account the request names in login_hint, and with no name it
// offers the browser's own first account. So every request that goes through
// this door names the account signed in to the app — unless the caller already
// named one, or asked for Google's account chooser on purpose (the
// "Continue with Google" button: a person choosing, maybe at a friend's house).
// Only the hint is added: the scopes and the account are never changed.
function _rrWithHint(opts) {
  var o = {};
  for (var k in (opts || {})) if (Object.prototype.hasOwnProperty.call(opts, k)) o[k] = opts[k];
  // the chooser is asked for whenever the prompt list holds select_account
  // (Google's prompt is space-separated: 'consent select_account' is a chooser too)
  var chooser = String(o.prompt || '').split(/\s+/).indexOf('select_account') >= 0;
  if (!o.login_hint && !chooser) {
    var h = _rrQuietUser();
    if (h) o.login_hint = h;
  }
  return o;
}
// ── WHO ASKED (photoview, 2026-11-11) ────────────────────────────────────
// Hand-test T-2026-11-08-04: a "Select an account" box came up and Report a
// problem's steps could not say what opened it (that one was the Google Drive
// app, not the app). Whenever the APP is about to open Google's window, the
// diary now says so and names the code that asked — so the next report
// answers "what opened that box" either way: a line here, or no line (= not
// the app).
function _rrAuthWho() {
  try {
    var lines = String(new Error().stack || '').split('\n');
    for (var i = 1; i < lines.length; i++) {
      var ln = lines[i];
      if (!ln || /_rrAuthWho|_rrAuthWindowNote|_rrWrapTokenClient|requestAccess|_rrQuiet/.test(ln)) continue;
      var fn = (ln.match(/at\s+(?:async\s+)?([^\s(]+)\s*\(/) || ln.match(/^([^@\s]+)@/) || [])[1] || '';
      var at = (ln.match(/([\w.-]+\.js)(?:\?[^:)]*)?:(\d+)/) || []);
      if (!at[1]) { if (fn && !/^(eval|Object\.<anonymous>|<anonymous>|anonymous)$/.test(fn)) return fn + ' (no file named)'; continue; }
      return (fn ? fn + ' ' : '') + '(' + at[1] + ':' + at[2] + ')';
    }
  } catch (e) {}
  return '(unknown)';
}
function _rrAuthWindowNote(opts, who) {
  try {
    var p = (opts && opts.prompt !== undefined) ? String(opts.prompt) : '';
    _rrAuthLog('the app is opening Google\'s window — asked by ' + (who || _rrAuthWho())
      + ' · ' + (p === '' ? 'no prompt asked for (a renewal)' : 'prompt "' + p + '"')
      + ' · account named: ' + ((opts && opts.login_hint) ? 'yes' : 'no'));
  } catch (e) {}
}
// THE door. Every requestAccessToken in the app reaches Google through this.
function _rrWrapTokenClient(real) {
  return {
    requestAccessToken: function (opts) {
      opts = _rrWithHint(opts);   // T-2026-11-05-03: always name the signed-in account
      var _who = _rrAuthWho();    // photoview: read NOW — a quiet renewal that falls back to the window does so later, from a timer
      var quiet = (opts.prompt === '' || opts.prompt === undefined) && _rrQuietOn() && Date.now() >= _rrQuietDownUntil;
      if (quiet) {
        var dev = _rrQuietDevice();
        if (dev) { _rrQuietRenew(dev, real, opts); return; }
        if (Date.now() >= _rrQuietNoKeyUntil() && typeof google !== 'undefined' && google.accounts && google.accounts.oauth2 && google.accounts.oauth2.initCodeClient) {
          _rrQuietLink(real, opts);
          return;
        }
      }
      _rrAuthWindowNote(opts, _who);
      real.requestAccessToken(opts);
    },
    // sheets.js / drive.js / write-outbox.js read and swap tokenClient.callback:
    // it must stay the REAL client's callback, which Google's window answers.
    get callback() { return real.callback; },
    set callback(fn) { real.callback = fn; },
    _real: real,
  };
}
// Sign-out: the relay forgets THIS device. Never Google's revoke — that cancels
// the app's whole permission for the account (it signed Brad out, 2026-10-10).
function _rrQuietUnlink() {
  var dev = _rrQuietStoredDevice();
  if (!dev || typeof vaultPost !== 'function') return Promise.resolve();
  var done = vaultPost({ action: 'auth_unlink', device: dev.device }).catch(function () {});
  var cap = new Promise(function (r) { setTimeout(r, 3000); });
  return Promise.race([done, cap]).then(function () { _rrQuietForget(); });
}
if (typeof window !== 'undefined') {
  window._rrWrapTokenClient = _rrWrapTokenClient;
  window._rrQuietOn = _rrQuietOn;
  window._rrQuietDevice = _rrQuietDevice;
  window._rrLinkWaiting = _rrLinkWaiting;
}

// The only place that asks Google for a token outside of first sign-in.
function rrEnsureFreshToken(reason) {
  try {
    if (!state || !state.user) return;
    if (_rrAccountHold) return;   // v0.9.1932: waiting on "which account?" — no renewal windows meanwhile
    if (_rrTokenHealthy() || _rrTokenRenewing) return;
    _rrTokenRenewing = true;
    var hint = (state.user && state.user.email) || '';
    console.log('[Auth] renewing token (' + (reason || 'check') + ')');
    _rrAuthLog('renewing (' + (reason || 'check') + ')');
    tokenClient.requestAccessToken({ prompt: '', login_hint: hint });
    // If nothing comes back, the quiet path was blocked. Do not nag — wait
    // for a click and try again then, when the browser will allow it.
    // v0.9.1924: the relay can take longer than Google's window to answer (a
    // cold start), so its renewal gets longer before a click is waited for.
    // v0.9.1979: that wait is RR_RENEW_WAIT_MS (config.js) — the same number
    // every waiter in rrWaitForPass uses, so neither gives up before the other.
    // v0.9.1982: when that request opened Google's one-time setup window, the
    // person is reading it and clicking Continue — 6 s cut him off and the
    // click-retry opened it again (Brad, 2026-10-18). The window's own answer
    // decides; this timer is only the outer limit.
    var _waitMs = _rrLinkWaiting() ? RR_LINK_WINDOW_MAX_MS
                : (_rrQuietOn() && _rrQuietDevice()) ? _rrRenewWaitMs() : 6000;
    if (_rrLinkWaiting()) _rrAuthLog('waiting for Google’s setup window — no timer cuts it short');
    setTimeout(function () {
      if (_rrTokenRenewing && !_rrTokenHealthy()) {
        _rrTokenRenewing = false;
        _rrAuthLog('quiet renew silent after ' + (_waitMs / 1000) + 's');
        _rrArmGestureRenew();
      }
    }, _waitMs);
  } catch (e) {
    _rrTokenRenewing = false;
    console.warn('[Auth] renew failed:', e && e.message);
    _rrArmGestureRenew();
  }
}
// ═══ v0.9.1979 — WAITING FOR A PASS (Brad, "issue 6") ═════════════════════
// "on my phone app i am having to log in alot … i dont see it on the desktop
// app" and "when i do sign in, its like i have to do it 2 or three times".
// The phone sleeps the app, the one-hour pass runs out while it sleeps, and the
// first save after waking found it dead. sheets.js then asked Google for a new
// one through its OWN side door and gave it 8 seconds — the quiet renewal goes
// through the relay, which takes longer than that (2–5 s for its simplest call,
// measured 2026-10-17) — so the save gave up and put the full sign-in screen up
// over an app that was never signed out.
//
// Now every request that needs a pass and finds it lapsed waits HERE: the one
// renewal door (rrEnsureFreshToken → the relay, no window), for as long as
// RR_RENEW_WAIT_MS (config.js). Resolves true the moment a usable pass is
// held, false if none came — never throws, never shows a screen. A pass with
// an unknown expiry (nothing stored) counts as held, exactly as before.
// config.js loads before this file (index.html), so the number is always there.
function _rrRenewWaitMs() { return RR_RENEW_WAIT_MS; }
function rrPassLapsed() {
  if (!accessToken) return true;
  var ex = _rrTokenExpiry();
  return ex > 0 && ex <= Date.now() + _RR_TOKEN_USABLE_MS;
}
// Google refused the pass we hold (401/403): it is dead whatever its clock says.
function rrPassRefused() {
  try { localStorage.setItem('lv_token_expiry', '1'); } catch (e) {}
}
function rrWaitForPass(why) {
  return new Promise(function (resolve) {
    if (!rrPassLapsed()) return resolve(true);
    if (!state || !state.user) return resolve(false);          // nobody signed in: nothing to renew
    // Nothing CAN renew it — Google's sign-in never loaded, or the device is
    // offline (show mode): answer at once, exactly as before, never a long hang.
    if (typeof tokenClient === 'undefined' || !tokenClient) return resolve(false);
    try { if (window._offlineMode || (typeof navigator !== 'undefined' && navigator.onLine === false)) return resolve(false); } catch (e) {}
    try { rrEnsureFreshToken(why || 'wait'); } catch (e) {}
    var limit = _rrRenewWaitMs(), t0 = Date.now();
    (function poll() {
      if (!rrPassLapsed()) return resolve(true);
      // v0.9.1982: while Google's setup window is open the person is answering
      // it — keep waiting for that answer (it has its own outer limit).
      if (Date.now() - t0 >= limit && !_rrLinkWaiting()) {
        _rrAuthLog('no pass after ' + Math.round(limit / 1000) + 's (' + (why || 'wait') + ')');
        return resolve(false);
      }
      setTimeout(poll, 250);
    })();
  });
}
if (typeof window !== 'undefined') {
  window.rrWaitForPass = rrWaitForPass;
  window.rrPassLapsed = rrPassLapsed;
  window.rrPassRefused = rrPassRefused;
}
// Layer 2. One-shot listeners; they remove themselves the moment they fire.
//
// v0.9.1696 — TWO LESSONS FROM THE MAC TESTERS (Brian + browntailflyer,
// 2026-09-07: "the app has to sync to Google all the time"):
//   (a) The gesture was `pointerdown`. Chrome counts that as a real click
//       for popup purposes; Safari does not reliably, and on a touch screen
//       it never counts (the spec grants activation on pointerup/click
//       there). So on Safari the invisible retry could not open Google's
//       popup, went silent, and EVERY renewal escalated to the Reconnect
//       bar. `click` is the one event every browser accepts — it is what
//       Google's own samples use — so that is the trigger now. keydown
//       stays (it always counted). A click on the Reconnect bar itself is
//       left to rrReconnectNow, so one click never fires two requests.
//   (b) The 90-second "no tap → card" timer nagged people who were simply
//       reading an item page. A reader needs no token. The listener now
//       stays armed for as long as it takes and the first real click
//       renews; the card is shown only when a click-retry actually failed.
function _rrArmGestureRenew() {
  if (_rrTokenGestureArmed || _rrTokenHealthy()) return;
  _rrTokenGestureArmed = true;
  console.log('[Auth] quiet renewal blocked — will retry on your next click');
  _rrAuthLog('armed: retry on next tap');
  var go = function (ev) {
    try {
      if (ev && ev.target && ev.target.closest && ev.target.closest('#rr-reconnect-bar')) return;
    } catch (e0) {}
    document.removeEventListener('click', go, true);
    document.removeEventListener('keydown', go, true);
    _rrTokenGestureArmed = false;
    // v0.9.1924: a slow quiet renewal may have landed after this was armed.
    if (_rrTokenFresh()) { _rrAuthLog('tap retry skipped: the pass already arrived'); return; }
    // v0.9.1982: this click is probably the person answering Google's setup
    // window — that window's answer is on its way; never open another.
    if (_rrLinkWaiting()) { _rrAuthLog('tap retry skipped: Google’s setup window is open'); return; }
    _rrAuthLog('tap retry: requesting token');
    try {
      _rrTokenRenewing = true;
      tokenClient.requestAccessToken({ prompt: '', login_hint: (state.user && state.user.email) || '' });
      setTimeout(function () {
        if (_rrTokenFresh()) return;
        if (_rrLinkWaiting()) return;   // v0.9.1982: the setup window it opened decides
        _rrTokenRenewing = false;
        // v0.9.1792: a failed renewal is only worth telling him about if the
        // token it failed to replace has actually run out. Otherwise keep quiet
        // and let the heartbeat try again — he is still working.
        _rrAuthLog('tap retry silent after 6s' + (_rrTokenUsable() ? ' (token still usable \u2014 staying quiet)' : ' \u2192 card'));
        if (!_rrTokenUsable()) _rrShowReconnect();
      }, 6000);
    } catch (e) { _rrTokenRenewing = false; _rrAuthLog('tap retry threw: ' + (e && e.message)); _rrShowReconnect(); }
  };
  document.addEventListener('click', go, true);
  document.addEventListener('keydown', go, true);
}
// Layer 3. Plain words, one button, and the app stays where it is.
function _rrShowReconnect() {
  try {
    // v0.9.1792: only when he genuinely cannot work. A renewal being DUE is
    // not a reason to tell him Google has logged him out.
    if (_rrTokenUsable()) return;
    if (document.getElementById('rr-reconnect-bar')) return;
    var appEl = document.getElementById('app');
    if (!appEl || !appEl.classList.contains('active')) return;   // never over sign-in
    var bar = document.createElement('div');
    bar.id = 'rr-reconnect-bar';
    bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + var(--rr-safe-b, 0px));z-index:100011;' +
      'display:flex;align-items:center;gap:0.7rem;padding:0.55rem 0.85rem;border-radius:10px;' +
      'background:var(--surface);border:1px solid var(--accent);font-family:var(--font-body);' +
      'font-size:0.83rem;color:var(--text);max-width:calc(100vw - 2rem)';
    bar.innerHTML =
      '<span>Google needs you to reconnect. <span style="color:var(--text-dim)">Nothing is lost \u2014 ' +
      'your collection is safe in your Google Sheet.</span></span>' +
      '<button type="button" onclick="rrReconnectNow()" style="border:none;border-radius:7px;padding:0.35rem 0.8rem;' +
        'background:var(--accent);color:var(--on-accent);font-family:var(--font-body);font-size:0.8rem;' +
        'font-weight:700;cursor:pointer;flex-shrink:0">Reconnect</button>';
    document.body.appendChild(bar);
    _rrAuthLog('reconnect card SHOWN');
  } catch (e) {}
}
// The button. A click IS the gesture, so this is the request that works.
function rrReconnectNow() {
  _rrAuthLog('Reconnect tapped: quiet request');
  var bar = document.getElementById('rr-reconnect-bar');
  if (bar) {
    var b = bar.querySelector('button');
    if (b) { b.disabled = true; b.textContent = 'Reconnecting\u2026'; }
  }
  try {
    _rrTokenRenewing = true;
    tokenClient.requestAccessToken({ prompt: '', login_hint: (state.user && state.user.email) || '' });
    setTimeout(function () {
      if (_rrTokenHealthy()) return;
      // v0.9.1982: Google's setup window is open and being answered — never a
      // consent window on top of it; its own answer decides.
      if (_rrLinkWaiting()) {
        _rrAuthLog('Reconnect: Google’s setup window is open — no consent window on top');
        var bw = bar && bar.querySelector('button');
        if (bw) { bw.disabled = false; bw.textContent = 'Reconnect'; }
        return;
      }
      // Still nothing: ask Google to show the account chooser. Still not a
      // sign-out — the app and its data stay exactly where they are.
      _rrTokenRenewing = false;
      _rrAuthLog('6s CONSENT FALLBACK: forcing account chooser');
      try { tokenClient.requestAccessToken({ prompt: 'consent', login_hint: (state.user && state.user.email) || '' }); }
      catch (e2) { _rrAuthLog('consent request THREW: ' + (e2 && e2.message)); }
      // v0.9.1792: AN ABSENT ANSWER IS STILL AN ANSWER, and the diary has to
      // carry it. Brad's log showed four consent requests and no result of any
      // kind, so the six-minute gap read as "nothing happened" when in fact
      // four things happened and all four were dropped. 90 seconds is long
      // enough for two Google screens and a considered click.
      setTimeout(function () {
        if (_rrTokenUsable()) return;
        _rrAuthLog('consent returned NOTHING after 90s (no token, no error)');
      }, 90000);
      var b2 = bar && bar.querySelector('button');
      if (b2) { b2.disabled = false; b2.textContent = 'Reconnect'; }
    }, 6000);
  } catch (e) {
    _rrTokenRenewing = false;
    _rrAuthLog('Reconnect threw: ' + (e && e.message));
    var b3 = bar && bar.querySelector('button');
    if (b3) { b3.disabled = false; b3.textContent = 'Reconnect'; }
  }
}
// Layer 1. A heartbeat while the app is open, cheap because it does nothing
// at all until the token is actually near its end.
if (typeof window !== 'undefined') {
  window.rrEnsureFreshToken = rrEnsureFreshToken;
  window.rrReconnectNow = rrReconnectNow;
  setInterval(function () { rrEnsureFreshToken('heartbeat'); }, 5 * 60 * 1000);
}

document.addEventListener('visibilitychange', function() {
  if (document.visibilityState === 'visible' && state.user) {
    var expiry = parseInt(localStorage.getItem('lv_token_expiry') || '0');
    var savedToken = localStorage.getItem('lv_token');
    // Restore from localStorage if JS variable was lost (page suspension)
    if (!accessToken && savedToken && expiry > Date.now()) {
      accessToken = savedToken;
      console.log('[Auth] Restored token on resume');
    }
    // v0.9.1540: one owner for renewals — see the token keeper above. The old
    // code here fired a bare request and assumed it worked; when the browser
    // blocked it, nothing noticed and the app ran on with no token.
    rrEnsureFreshToken('resume');
  }
});

// v0.9.1270 (audit R11). This function used to name the things it cleared —
// nine keys — and then swap the auth screen back over the app. Both halves
// were wrong in the same way: they were lists of things to remember.
//
//   • The storage half missed ~35 account-scoped keys, because every new
//     feature had to remember to add itself here and thirty-five of them
//     did not. Among the survivors: both consent flags, the queue of unsent
//     edits (still aimed at the PREVIOUS account's sheet), lv_inv_hwm (so
//     the next account minted colliding inventory IDs), and rr_mk_header_v1
//     (a "this sheet is already migrated" flag, so the next account's sheet
//     never got its header). Now inverted: config.js names the handful that
//     SURVIVE and rrClearAccountStorage() removes everything else, so an
//     unclassified new key fails safe.
//
//   • The screen half was a DOM swap, not a reload, so every module-level
//     cache in the app stayed alive and signed-in. driveCache (drive.js:91)
//     kept the previous account's Drive folder ids and its _validated flag,
//     and driveEnsureSetup() short-circuits on that flag — so the next
//     account never re-discovered its folders and filed its photos into the
//     first account's. A reload cannot forget a cache; it does not have to
//     know they exist. That is why the twenty lines of state.* nulling that
//     used to live here are gone rather than kept "to be safe" — they
//     duplicated a guarantee the reload already makes, and a duplicated
//     guarantee is the one that drifts.
//
// Still deliberate: do NOT revoke the Google grant. Revoking forces the full
// consent screen on every single sign-in.
var _signOutRunning = false;

async function handleSignOut() {
  if (_signOutRunning) return;          // double-tap on the menu item
  _signOutRunning = true;
  try {
    // Unsent edits are about to be discarded — they belong to this account
    // and cannot be replayed against the next one. Ask before losing them.
    var pending = 0;
    try { pending = (typeof rrOutboxCount === 'function') ? rrOutboxCount() : 0; } catch (e) {}
    if (pending > 0) {
      var go = await appConfirm(
        'You have ' + pending + ' change' + (pending === 1 ? '' : 's') +
        " that hasn't saved to your sheet yet. Signing out will discard " +
        (pending === 1 ? 'it' : 'them') + '.',
        { title: 'Sign out anyway?', ok: 'Sign out', cancel: 'Stay signed in', danger: true }
      );
      if (!go) { _signOutRunning = false; return; }
    }
    // v0.9.1924: the relay forgets this device first (at most 3 s; never revoke).
    try { await _rrQuietUnlink(); } catch (eU) {}
    var removed = rrClearAccountStorage();
    console.log('[Auth] Sign-out cleared ' + removed.length + ' stored key(s)');
  } catch (e) {
    // Never trap someone in a signed-in app because cleanup failed — but a
    // reload only signs out if the credentials actually went. Take those
    // three by name as a last resort, then reload regardless.
    console.warn('[Auth] Sign-out cleanup failed:', e);
    ['lv_token', 'lv_token_expiry', 'lv_user'].forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e2) {}
    });
  }
  location.reload();
}

function toggleAccountMenu() {
  var menu = document.getElementById('account-menu');
  if (!menu) return;
  var isOpen = menu.style.display !== 'none';
  if (isOpen) {
    menu.style.display = 'none';
    document.removeEventListener('click', _accountMenuOutsideClick);
    return;
  }
  // Populate name/email/avatar each time it opens so it's always fresh
  var u = state.user || {};
  var nameEl = document.getElementById('account-menu-name');
  var emailEl = document.getElementById('account-menu-email');
  var avatarEl = document.getElementById('account-menu-avatar');
  if (nameEl) nameEl.textContent = (typeof rrUserName === 'function') ? rrUserName() : (u.name || '');   // v0.9.1920
  if (emailEl) emailEl.textContent = u.email || '';
  if (avatarEl) {
    if (u.picture) {
      avatarEl.innerHTML = '<img src="' + u.picture + '" style="width:100%;height:100%;border-radius:50%;object-fit:cover" alt="">';
    } else {
      avatarEl.textContent = (u.name || '?')[0].toUpperCase();
    }
  }
  menu.style.display = 'block';
  // Close when clicking outside — defer so this click doesn't immediately close it
  setTimeout(function() {
    document.addEventListener('click', _accountMenuOutsideClick);
  }, 0);
}

function _accountMenuOutsideClick(e) {
  var chip = document.getElementById('user-chip');
  var menu = document.getElementById('account-menu');
  if (menu && chip && !chip.contains(e.target)) {
    menu.style.display = 'none';
    document.removeEventListener('click', _accountMenuOutsideClick);
  }
}

// ── Sign-in / sign-out in ANOTHER window (v0.9.2022) ──
//
// [stated] Brad 2026-10-24: "now this screen is stuck here" — the installed
// app window sat on the sign-in screen after he had signed in through a
// Chrome tab. Every Rail Roster window on a computer shares one saved
// sign-in (lv_user / lv_token / lv_token_expiry), but a window only read it
// once, when it opened, so a window that was already open never noticed.
//
// THE RULE: when the saved sign-in changes in another window, every open
// window comes into line with it by RELOADING — the same start-up path a
// freshly opened window takes, so there is no second copy of "how to show
// the app" to drift. Three cases reload, nothing else does:
//   1. this window shows the sign-in screen and another window signed in
//      (a saved account AND a live pass);
//   2. this window shows the app and another window signed OUT (no saved
//      account — sign-out clears it and reloads that window the same way);
//   3. this window shows the app and another window switched ACCOUNT (the
//      saved email is not this window's).
// A pass renewal for the same account changes nothing here. A window in the
// middle of its OWN sign-in (sessionStorage lv_signing_in) is left alone —
// its own sign-in finishes it. At most one reload per page, and never two
// within 30 s in a tab (a change inside the 30 s is checked when they end).
//
// The browser's `storage` event fires only in the OTHER windows, never in
// the one that wrote. A window that was asleep re-checks when it is shown
// or focused, in case the event was missed.
var RR_XWIN_KEYS = ['lv_user', 'lv_token', 'lv_token_expiry'];
var _rrXWinReloading = false;
var RR_XWIN_RELOAD_KEY = 'rr_xwin_reload_at';   // sessionStorage: last such reload in this tab
var _rrXWinTimer = null;

// What this window is showing and what the saved sign-in now says.
function _rrXWinView() {
  var v = { authUp: false, appUp: false, myEmail: '', storedEmail: '', passLive: false, ownSignIn: false };
  try {
    var appEl = document.getElementById('app');
    var authEl = document.getElementById('auth-screen');
    v.appUp = !!(appEl && appEl.classList && appEl.classList.contains('active'));
    v.authUp = !!(authEl && authEl.style && authEl.style.display && authEl.style.display !== 'none');
  } catch (e) {}
  try { v.myEmail = String((state.user && state.user.email) || '').trim().toLowerCase(); } catch (e) {}
  try {
    var u = JSON.parse(localStorage.getItem('lv_user') || 'null');
    v.storedEmail = String((u && u.email) || '').trim().toLowerCase();
    var tok = localStorage.getItem('lv_token');
    var exp = parseInt(localStorage.getItem('lv_token_expiry') || '0', 10);
    v.passLive = !!tok && exp > Date.now();
  } catch (e) {}
  try { v.ownSignIn = sessionStorage.getItem('lv_signing_in') === '1'; } catch (e) {}
  return v;
}

// The decision, kept apart from the page so the tests can drive it.
// Returns '' (leave it) or the reason for a reload.
function _rrXWinDecide(v) {
  if (!v) return '';
  if (v.authUp && !v.appUp) {
    if (v.ownSignIn) return '';
    return (v.storedEmail && v.passLive) ? 'signed in in another window' : '';
  }
  if (v.appUp && v.myEmail) {
    if (!v.storedEmail) return 'signed out in another window';
    if (v.storedEmail !== v.myEmail) return 'another account in another window';
  }
  return '';
}

function _rrXWinCheck() {
  _rrXWinTimer = null;
  if (_rrXWinReloading) return;
  var why = _rrXWinDecide(_rrXWinView());
  if (!why) return;
  // Belt and braces: never more than one such reload per 30 s in a tab, so
  // no combination of windows can bounce each other into a reload loop.
  var now = Date.now(), last = 0;
  try { last = parseInt(sessionStorage.getItem(RR_XWIN_RELOAD_KEY) || '0', 10) || 0; } catch (e) {}
  if (now - last < 30000) {
    // Not dropped — looked at again once the 30 s are up.
    _rrAuthLog(why + ' — reloaded under 30 s ago, checking again shortly');
    _rrXWinTimer = setTimeout(_rrXWinCheck, 30000 - (now - last) + 50);
    return;
  }
  try { sessionStorage.setItem(RR_XWIN_RELOAD_KEY, String(now)); } catch (e) {}
  _rrXWinReloading = true;
  _rrAuthLog(why + ' — reloading to match');
  try { location.reload(); } catch (e) {}
}

// Several keys change together on a sign-in; wait for the last one.
function _rrXWinSoon() {
  if (_rrXWinReloading || _rrXWinTimer) return;
  _rrXWinTimer = setTimeout(_rrXWinCheck, 400);
}

(function _rrXWinListen() {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  window.addEventListener('storage', function (e) {
    // key === null: another window cleared the whole store.
    if (!e || e.key === null || RR_XWIN_KEYS.indexOf(e.key) !== -1) _rrXWinSoon();
  });
  window.addEventListener('focus', _rrXWinSoon);
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') _rrXWinSoon();
    });
  }
})();

// ── 5. JWT util ──

// ── UTILITIES ───────────────────────────────────────────────────
function parseJwt(token) {
  const base64 = token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
  return JSON.parse(atob(base64));
}
