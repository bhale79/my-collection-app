// ============================================================
//  vault.js — Collector's Market Est.
//  My Collection App
//  Version 1.0
//
//  This file handles all Collector's Market functionality:
//    - Anonymous token management
//    - Opt-in / opt-out UI
//    - Background data submission to central sheet
//    - Contributor count + progress bar
//    - Market value + rarity display on item detail pages
//
//  Load order: after app.js, wizard.js, tutorial.js
//  Add to index.html: <script src="vault.js"></script>
// ============================================================


// ============================================================
//  CONFIG — change numbers here, nowhere else
// ============================================================

const VAULT = {

  // The secure Apps Script endpoint (your central sheet)
  // v0.9.639: cut over to the deployment that carries backend v1.2
  // (in_master / catalog "not found" columns). Old URL kept serving v1.1
  // for stale app versions: AKfycbx6gRS2tpwPFaqyT2Zk_uAUTVH-URWMlVg1msTHyeOxDS3HOMytRk9lXeU_AvbwQwIRwA
  ENDPOINT: 'https://script.google.com/macros/s/AKfycbyRVcw19tYbtYIwCfjOPqslSYYBpaq1O8wahOJu131pHd-j_qN4fX1AIVgcttxPKuaqiA/exec',

  // How many contributor collections needed before market data is revealed
  REVEAL_THRESHOLD: 300,

  // Minimum data points required before showing a market value for any item
  MIN_DATAPOINTS: 10,

  // Percentage trimmed from top and bottom to remove outlier prices (0–50)
  TRIM_PERCENT: 10,

  // Rarity band cutoffs — percentage of collections an item appears in
  // Example: if 2.5% of collections have item X → "Rare"
  RARITY_BANDS: [0.5, 3, 10, 30, 60],
  RARITY_LABELS: ['Highly Rare', 'Rare', 'Hard to Find', 'Scarce', 'Plentiful', 'Common'],

  // Rarity label colors (matches app palette)
  RARITY_COLORS: {
    'Highly Rare':  '#f05008',   // accent orange
    'Rare':         '#e67e22',   // warm orange
    'Hard to Find': '#d4a843',   // gold
    'Scarce':       '#8b5cf6',   // purple
    'Plentiful':    '#2ecc71',   // green
    'Common':       '#5a6280',   // dim
  },

  // localStorage keys
  KEY_TOKEN:    'lv_vault_token',
  KEY_OPTIN:    'lv_vault_optin',
  KEY_LAST_SUB: 'lv_vault_last_sub',
  KEY_NF_SIG:   'lv_vault_nf_sig',    // v0.9.639: fingerprint of not-in-master items

  // How often to re-submit data (milliseconds) — default 7 days
  // v0.9.1992: now only the SAFETY NET — a send happens whenever what would
  // be sent has changed (the watcher below); this re-sends an unchanged
  // collection once a week so the Vault never ages out a quiet collector.
  SUBMIT_INTERVAL_MS: 7 * 24 * 60 * 60 * 1000,
  // v0.9.1992 ([stated] Brad: "can you check to see if the community
  // submissions is working … or if they sale an item, its details and its
  // sales price" → the plan → "yes"): SEND ON CHANGE. Every WATCH_MS the
  // watcher compares a fingerprint of exactly what is sent (owned items +
  // the Sold list) with the last one the relay accepted; a difference is a
  // send — whichever screen made the change, including ones added later. At
  // most one send per SEND_MIN_GAP_MS.
  KEY_SENT_SIG: 'lv_vault_sent_sig',
  WATCH_MS: 20 * 1000,
  SEND_MIN_GAP_MS: 60 * 1000,

  // ── v0.9.1894 (security review #2 + #3): WHO-ARE-YOU, ONE LIST ─────────
  // Every relay call is in exactly ONE of these two lists, and vaultPost
  // decides from them alone (tests/relay_proof_tests.js fails on any call
  // that is in neither). IDENTITY calls carry the Google sign-in proof
  // (gtoken) — relay v4.4 asks Google whose it is and uses THAT email, so
  // nobody can ask about, or spend reads as, somebody else. ANONYMOUS calls
  // never carry it: the Privacy page promises the daily ping, Collector's
  // Market contributions and barcode suggestions are not tied to you.
  IDENTITY_ACTIONS: ['sub_check', 'ai_identify', 'ai_identify2', 'ai_verify_photo',
                     'ref_photo', 'ai_card', 'ai_quota', 'import_map',
                     'store_read',    // 2026-11-05 relay v5.0: a store page read for the gift list (signed in, counted per account)
                     'referral_report',   // 2026-11-24 relay v5.7: the Office's partner report (owners only — the relay checks)
                     'gift_publish', 'gift_link', 'gift_stop',   // 2026-11-05 relay v5.0: the family gift page (never gift_marks — the collector does not see what was bought)
                     'staff_list', 'staff_check', 'staff_save', 'staff_switch', 'staff_settings',
                     'staff_who', 'staff_reset_code', 'staff_reset_pin',   // 2026-11-11 relay v5.1: TRR Pro staff PINs (signed in as the business account; staff.js)
                     'kw_status', 'kw_ask', 'kw_answer'],   // 2026-12-18 relay v5.14: the KW book question (kw-book.js)
  ANONYMOUS_ACTIONS: ['heartbeat', 'submit', 'get_market', 'get_counts',
                      'delete_token', 'barcode_pair', 'image_wanted'],
  // v0.9.1924 — the quiet renewal (relay v4.6). These carry their OWN key and
  // never the sign-in proof: auth_link a one-time code from Google's window
  // (the relay asks Google whose it is), auth_renew / auth_unlink this
  // device's key. Usually the pass has run out when they are sent.
  DEVICE_KEY_ACTIONS: ['auth_link', 'auth_renew', 'auth_unlink'],
  // How long to wait for Google to renew the proof when the relay says it
  // has expired, before trying ONCE more.
  PROOF_RENEW_WAIT_MS: 7000,

};


// ============================================================
//  TOKEN MANAGEMENT
//  The token is a random 12-char alphanumeric string.
//  It is never shown to the user and is never linked to their
//  name, email, or Google account.
//
//  ══ v0.9.1836 — ONE TICKET PER ACCOUNT, NOT PER DEVICE ══════
//  [stated] Brad: "the phone says 18 photo ides left today and
//  the pc says 20" → "its one shared count not per device".
//  The relay counts daily photo-ID reads — and Market
//  contributors — by this token, and every device used to make
//  its own. So two devices were two daily allowances and two
//  contributors. The token and the Market opt-in now travel
//  through the account settings file like every other setting
//  (_prefGet / _prefSet, v0.9.1779): the first device to sync
//  seeds the account with its ticket, every other device adopts
//  it (rrVaultTokenChanged, below), and both show one count.
//  A made-up ticket goes through _prefSeed, which the account
//  may overrule; a ROTATION (opt-out) goes through _prefSet,
//  which every device must follow.
// ============================================================

function _vaultNewToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(9)))
    .map(b => b.toString(36).padStart(2,'0'))
    .join('')
    .substring(0, 12);
}

function vaultGetToken() {
  let token = _prefGet(VAULT.KEY_TOKEN, '');
  if (!token) {
    token = _vaultNewToken();
    _prefSeed(VAULT.KEY_TOKEN, token);   // the account's ticket, if it has one, wins on the next sync
  }
  return token;
}

// A NEW ticket that every device must follow (after an opt-out, so deleted
// data can never be re-linked by another device still holding the old one).
function vaultRotateToken() {
  const token = _vaultNewToken();
  _prefSet(VAULT.KEY_TOKEN, token);
  return token;
}

function vaultIsOptedIn() {
  return _prefGet(VAULT.KEY_OPTIN, '') === 'true';
}

function vaultSetOptIn(value) {
  _prefSet(VAULT.KEY_OPTIN, value ? 'true' : 'false');
}

// v0.9.1836: the account's ticket arrived through the sync and differs from
// the one this device was using (drive.js rrPrefsSync calls this). The old
// ticket's Market rows would count this person twice, so they go; the
// collection is submitted again under the shared ticket at the next check
// (if opted in); and the reads label follows the shared ticket at once.
window.rrVaultTokenChanged = async function (oldToken, newToken) {
  try {
    if (!oldToken || !newToken || oldToken === newToken) return;
    try { await vaultPost({ action: 'delete_token', token: oldToken }); } catch (e) {}
    try { localStorage.removeItem(VAULT.KEY_LAST_SUB); localStorage.removeItem(VAULT.KEY_NF_SIG); if (VAULT.KEY_SENT_SIG) localStorage.removeItem(VAULT.KEY_SENT_SIG); } catch (e) {}
    try { if (typeof rrAiQuotaRefresh === 'function') rrAiQuotaRefresh(); } catch (e) {}
  } catch (e) {}
};


// ============================================================
//  API CALLS
// ============================================================

// v0.9.1894: does this call carry the sign-in proof? From the ONE list above.
function _vaultNeedsProof(action) {
  var a = String(action || '');
  if (VAULT.IDENTITY_ACTIONS.indexOf(a) >= 0) return true;
  if (VAULT.ANONYMOUS_ACTIONS.indexOf(a) < 0 && (VAULT.DEVICE_KEY_ACTIONS || []).indexOf(a) < 0) console.warn('[Vault] action in no list:', a);
  return false;
}
// The current Google sign-in (access token) — '' when there is none.
function _vaultProof() {
  try { return (typeof accessToken !== 'undefined' && accessToken) ? String(accessToken) : ''; } catch (e) { return ''; }
}
// The relay said the proof is no good (expired / revoked): ask Google for a
// fresh one through the app's ONE renewal path, wait for it to arrive, and
// hand it back — or '' if none came.
async function _vaultFreshProof(old) {
  try { if (typeof rrEnsureFreshToken === 'function') rrEnsureFreshToken('relay'); } catch (e) {}
  var waited = 0;
  while (waited < VAULT.PROOF_RENEW_WAIT_MS) {
    var now = _vaultProof();
    if (now && now !== old) return now;
    await new Promise(function (r) { setTimeout(r, 300); });
    waited += 300;
  }
  return '';
}

async function vaultPost(payload) {
  try {
    const body = Object.assign({}, payload);
    delete body.gtoken;                                  // anonymous stays anonymous, whatever a caller passed
    const needsProof = _vaultNeedsProof(body.action);
    if (needsProof) body.gtoken = _vaultProof();
    const send = async function () {
      const res = await fetch(VAULT.ENDPOINT, {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'text/plain' },  // text/plain avoids CORS preflight
      });
      return await res.json();
    };
    let out = await send();
    // v0.9.1894: an expired sign-in is renewed once, then the call is retried once.
    if (needsProof && out && out.status === 401 && out.message === 'proof') {
      const fresh = await _vaultFreshProof(body.gtoken);
      if (fresh) { body.gtoken = fresh; out = await send(); }
    }
    return out;
  } catch(err) {
    console.warn('[Vault] API call failed:', err.message);
    return null;
  }
}

// ── v0.9.1580 (Session 86): anonymous daily heartbeat ───────────
// Brad: "how many people actually use the app?" Once per device per
// day, carrying NOTHING but the app version — no email, no token, no
// id. The relay (v3.7) tallies it into the Vault 'usage' tab; the
// Monday digest and the Yardmaster's Office read the tally. The day
// is marked only on a confirmed ok, so a failed ping retries on the
// NEXT app load (never loops within a session).
function _rrHeartbeat() {
  try {
    var today = rrToday();
    if (localStorage.getItem('lv_hb_day') === today) return;
    vaultPost({ action: 'heartbeat', v: (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '') })
      .then(function (r) {
        if (r && r.ok) { try { localStorage.setItem('lv_hb_day', today); } catch (e) {} }
      });
  } catch (e) {}
}
(function _rrHeartbeatBoot() {
  var tries = 0;
  var t = setInterval(function () {
    tries++;
    if (tries > 150) { clearInterval(t); return; }
    var appEl = document.getElementById('app');
    if (appEl && appEl.classList.contains('active')) {
      clearInterval(t);
      _rrHeartbeat();
    }
  }, 2000);
})();

async function vaultGet(params) {
  try {
    const url = VAULT.ENDPOINT + '?' + new URLSearchParams(params);
    const res = await fetch(url);
    return await res.json();
  } catch(err) {
    console.warn('[Vault] API get failed:', err.message);
    return null;
  }
}


// ============================================================
//  CONTRIBUTOR COUNT + PROGRESS BAR
//  Called on dashboard load. Fetches the live count from
//  the central sheet and renders the progress bar.
// ============================================================

async function vaultLoadContributorCount() {
  const el = document.getElementById('vault-progress-wrap');
  if (!el) return;

  const data = await vaultGet({ action: 'get_counts' });
  if (!data || data.status !== 200) return;

  const count     = data.contributor_count || 0;
  const threshold = data.reveal_threshold  || VAULT.REVEAL_THRESHOLD;
  const pct       = Math.min(100, Math.round((count / threshold) * 100));
  const revealed  = data.revealed || false;

  if (revealed) {
    el.innerHTML = `
      <div class="vault-progress-box vault-revealed">
        <div class="vault-progress-title">🏆 Collector's Market Est. is Live!</div>
        <div class="vault-progress-sub">Market values and rarity scores are now available on every item detail page.</div>
      </div>`;
    return;
  }

  el.innerHTML = `
    <div class="vault-progress-box">
      <div class="vault-progress-title">
        🔒 Collector's Market Est.
        <span class="vault-progress-count">${count} / ${threshold} collectors</span>
      </div>
      <div class="vault-progress-bar-wrap">
        <div class="vault-progress-bar" style="width:${pct}%"></div>
      </div>
      <div class="vault-progress-sub">
        Crowd-sourced market values and rarity scores unlock at ${threshold} contributing collectors.
        <strong>Tell a fellow collector to join!</strong>
      </div>
    </div>`;
}


// ============================================================
//  OPT-IN MODAL
//  Shows once after login if user hasn't decided yet.
//  Also accessible from Preferences page.
// ============================================================

// v0.9.1893: the opt-in words have ONE home — COMMUNITY_OPTIN in
// onboarding-config.js — read by the first-run step AND this window and the
// Preferences row. (This window used to carry its own copy, still promising
// market values and rarity scores after the first-run copy dropped them.)
function _vaultOptCopy() { return (typeof window !== 'undefined' && window.COMMUNITY_OPTIN) || {}; }
function _vaultEsc(v) {
  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function vaultShowOptInModal(fromPrefs) {
  const existing = document.getElementById('vault-optin-modal');
  if (existing) existing.remove();

  const isOptedIn = vaultIsOptedIn();

  const modal = document.createElement('div');
  modal.id = 'vault-optin-modal';
  // Bugfix 2026-04-14: modal was taller than phone viewport; "Yes, I'll Contribute"
  // button was off-screen and the outer flex container didn't scroll. Added
  // max-height + scroll on the inner panel, aligned top on mobile, and reduced
  // padding so buttons stay visible.
  modal.style.cssText = `
    position:fixed;inset:0;background:rgba(0,0,0,0.72);
    display:flex;align-items:flex-start;justify-content:center;
    z-index:9999;padding:20px;overflow-y:auto;
  `;

  modal.innerHTML = `
    <div style="
      background:var(--surface);border:1px solid var(--border);
      border-radius:14px;max-width:500px;width:100%;padding:22px 22px 20px;
      font-family:var(--font-body);position:relative;
      max-height:calc(100vh - 40px);max-height:calc(100dvh - 40px);overflow-y:auto;
      -webkit-overflow-scrolling:touch;margin:auto 0;
    ">
      <div style="font-family:var(--font-head);font-size:1.3rem;color:var(--text);margin-bottom:16px;letter-spacing:0.04em">
        ${_vaultEsc(_vaultOptCopy().title || '')}
      </div>
      ${(_vaultOptCopy().paragraphs || []).map(function (t) { return '<p style="color:var(--text-mid);font-size:0.88rem;line-height:1.7;margin-bottom:16px">' + _vaultEsc(t) + '</p>'; }).join('')}

      <div style="background:var(--bg-card);background:color-mix(in srgb, rgb(255,255,255) 5%, var(--bg-card));border-radius:8px;padding:14px 16px;margin-bottom:24px;border:1px solid var(--border)">
        <div style="font-size:0.8rem;color:var(--text-dim);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.1em;font-family:var(--font-head)">${_vaultEsc(_vaultOptCopy().submittedTitle || 'What gets submitted')}</div>
        <div style="font-size:0.84rem;color:var(--text-mid);line-height:1.8">
          ${(_vaultOptCopy().submittedList || []).map(function (it) { return (it.ok ? '✓' : '✗') + ' &nbsp;' + (it.ok ? _vaultEsc(it.text) : '<span style="color:var(--text)">' + _vaultEsc(it.text) + '</span>'); }).join('<br>')}
        </div>
      </div>

      <div style="display:flex;gap:12px;flex-wrap:wrap;position:sticky;bottom:0;background:var(--surface);padding-top:8px">
        ${!isOptedIn ? `
          <button onclick="vaultConfirmOptIn()" style="
            flex:1;padding:11px 20px;border-radius:8px;border:none;
            background:var(--accent);color:var(--on-accent);font-family:var(--font-body);
            font-size:0.9rem;font-weight:600;cursor:pointer;min-width:140px
          ">Yes, I'll Contribute</button>
          <button onclick="vaultDismissOptIn()" style="
            flex:1;padding:11px 20px;border-radius:8px;
            border:1px solid var(--border);background:var(--bg-card);
            color:var(--text-mid);font-family:var(--font-body);
            font-size:0.9rem;cursor:pointer;min-width:140px
          ">Not Right Now</button>
        ` : `
          <button onclick="vaultConfirmOptOut()" style="
            flex:1;padding:11px 20px;border-radius:8px;
            border:1px solid var(--border);background:var(--bg-card);
            color:var(--text-mid);font-family:var(--font-body);
            font-size:0.9rem;cursor:pointer;min-width:140px
          ">Opt Out &amp; Delete My Data</button>
          <button onclick="_vaultCloseOptInModal()" style="
            flex:1;padding:11px 20px;border-radius:8px;border:none;
            background:var(--surface2);color:var(--text);font-family:var(--font-body);
            font-size:0.9rem;cursor:pointer;min-width:140px
          ">Close</button>
        `}
      </div>

      ${!fromPrefs ? `
        <div style="margin-top:16px;text-align:center">
          <button onclick="vaultDismissOptIn()" style="
            background:none;border:none;color:var(--text-dim);
            font-size:0.78rem;cursor:pointer;font-family:var(--font-body)
          ">Ask me later</button>
        </div>
      ` : ''}
    </div>`;

  document.body.appendChild(modal);
}

function vaultConfirmOptIn() {
  vaultSetOptIn(true);
  // v0.9.1236 (button audit): these two functions were written for the pop-up
  // and are ALSO wired to the buttons on the Market page, where there is no
  // pop-up to remove. The unguarded remove() threw on the page, so the opt-in
  // flag was set and then nothing else ran — no submission, no message, no
  // visible error (the global error net waits for three in eight seconds).
  // Pressing it looked like the tap had not registered.
  _vaultCloseOptInModal();
  vaultSubmitData();   // submit right away
  vaultShowToast('You\'re contributing to Collector\'s Market Est. Thank you!');
}

// ONE place that closes it, and it does not mind if there is nothing to close.
function _vaultCloseOptInModal() {
  var m = document.getElementById('vault-optin-modal');
  if (m) m.remove();
}

function vaultDismissOptIn() {
  // Don't set a value — ask again next session
  _vaultCloseOptInModal();
}

async function vaultConfirmOptOut() {
  vaultSetOptIn(false);
  localStorage.removeItem(VAULT.KEY_LAST_SUB);
  localStorage.removeItem(VAULT.KEY_SENT_SIG);   // v0.9.1992: opting back in sends at once

  // Delete data from central sheet
  const token = vaultGetToken();
  await vaultPost({ action: 'delete_token', token });

  // Generate a new token so old data can't be re-linked — on EVERY device:
  // the rotation is stamped now, so the account and the other devices follow.
  vaultRotateToken();

  // Same fault as opt-in, and worse: this one is async, so the throw became an
  // unhandled rejection. The data really WAS deleted and the token really was
  // rotated — but the message never appeared and the "you are contributing"
  // panel stayed on screen, so it read as a failed opt-out.
  _vaultCloseOptInModal();
  vaultShowToast('Your data has been removed. You can opt back in any time from Preferences.');
}


// ============================================================
//  DATA SUBMISSION
//  v0.9.1992: what is sent = every owned item with a condition (as before)
//  PLUS every sale on the Sold list (kind 'sold': item, variation,
//  condition, sale price, date sold, maker — relay v4.7 keeps them). It is
//  sent whenever that has changed (the watcher, vaultWatchStart) and once a
//  week regardless (SUBMIT_INTERVAL_MS). Each send replaces this ticket's
//  rows, so a sale taken back (Returned) leaves with the next send.
// ============================================================

// Is this number in the catalog? v0.9.640/646 rules, ONE copy: MPC items are
// stored without the 6- prefix, a -BOX row is its item's box, and powered /
// dummy / B-unit suffixes go through baseItemNum.
function _vaultInMaster(itemNum, masterSet, canFlag, maker) {
  return _vaultMasterMatch(itemNum, masterSet, canFlag, maker).inMaster;
}
// { inMaster, num } — num is the number to SEND: the number as the collector wrote
// it when the catalog has it that way, else the catalog's own number when exactly
// ONE catalog number answers to another form of it (30-20403 → 30-20403-1), so the
// Market never splits one item across two spellings. Two or more answers
// (30-2229 → 30-2229-0 and 30-2229-1) is a choice only the collector can make,
// so it stays out, as before 2026-12-22.
function _vaultMasterMatch(itemNum, masterSet, canFlag, maker) {
  const typed = String(itemNum || '').trim();
  if (!canFlag) return { inMaster: true, num: typed };
  const nUp = typed.toUpperCase();
  const _forms = [nUp];
  const _noBox = nUp.replace(/-BOX$/, '');
  if (_noBox !== nUp) _forms.push(_noBox);
  try {
    if (typeof baseItemNum === 'function') {
      const _b = String(baseItemNum(_noBox) || '').toUpperCase();
      if (_b && _forms.indexOf(_b) < 0) _forms.push(_b);
    }
  } catch (e) {}
  const _all = [];
  _forms.forEach(function (f) { rrNumSpellings(f).forEach(function (x) { _all.push(x); }); });
  if (_all.some(function (f) { return masterSet.has(f); })) return { inMaster: true, num: typed };
  // 2026-12-22 (numforms, PLAN_2026-12-22_NUMBER_FORMS_IMPORT_COMMUNITY): the number
  // written another way — the Add screen's own rules (rrNumFormRows, app.js): MTH
  // 30-20403 = the catalog's 30-20403-1, Micro-Trains 20350 = 020 00 350, K-Line 648202
  // = K648202, RK-2005LP = 30-2005-1, a leading zero, a letters' dash. Whether the
  // row's maker fits is rrNumFormFits (app.js) — the one maker rule for other forms.
  const no = { inMaster: false, num: typed };
  if (typeof rrNumFormRows !== 'function' || typeof rrNumFormFits !== 'function') return no;
  // a number the app made (a sheet, a paper item, a section) is never a catalog number written another way
  if (typeof rrIsAppMadeNumber === 'function' && rrIsAppMadeNumber(_noBox)) return no;
  const _look = masterSet.rows ? { rows: masterSet.rows, idx: masterSet.formIdx || (masterSet.formIdx = rrNumFormIndex(masterSet.rows)) }
    : (masterSet.src ? _vaultFormLookup(masterSet) : null);
  if (!_look) return no;
  const _nums = [];
  rrNumFormRows(_noBox, function (n) { return _look.rows.get(String(n).trim().toUpperCase()) || []; }, _look.idx)
    .forEach(function (h) {
      if (!rrNumFormFits(maker, h.row, h.rule)) return;
      const cn = String(h.row.itemNum == null ? '' : h.row.itemNum).trim();
      if (cn && _nums.indexOf(cn) < 0) _nums.push(cn);
    });
  // a box keeps its -BOX on the catalog's number (30-20403-BOX → 30-20403-1-BOX), as an exact match keeps it
  return _nums.length === 1 ? { inMaster: true, num: _nums[0] + typed.slice(_noBox.length) } : no;
}

// A sale's date as YYYY-MM-DD. The Sold sheet answers a Sheets serial
// (46309) for a date typed there; rrDateTs (app.js) is the ONE reader that
// knows that. Blank / unreadable → ''.
function _vaultIsoDate(v) {
  const s = String(v == null ? '' : v).trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  const t = (typeof rrDateTs === 'function') ? rrDateTs(v) : Date.parse(s);
  if (!t || !isFinite(t)) return '';
  const d = new Date(t);
  return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

// A part sold from the Workbench is not a catalog item — rrIsPartSale
// (config.js, RR_PART_SALE_NOTE) is the one test.
function _vaultIsPartSale(sd) {
  return rrIsPartSale(sd);
}

// The fingerprint of exactly what would be sent — read from memory only (no
// catalog walk), so the watcher can afford it every WATCH_MS.
function _vaultSig() {
  const parts = [];
  try {
    const pd = (typeof state !== 'undefined' && state.personalData) || {};
    Object.keys(pd).forEach(function (k) {
      const p = pd[k]; if (!p) return;
      parts.push('o|' + [p.itemNum, p.variation, p.condition, p.userEstWorth || p.estWorth || '', p.groupId || '', p.manufacturer || ''].join('|'));
    });
    const sd = (typeof state !== 'undefined' && state.soldData) || {};
    Object.keys(sd).forEach(function (k) {
      const x = sd[k]; if (!x || x._returnBusy) return;
      parts.push('s|' + [x.itemNum, x.variation, x.condition, x.salePrice, x.dateSold, x.manufacturer || '', _vaultIsPartSale(x) ? 'p' : ''].join('|'));
    });
  } catch (e) { return 'x' + Date.now(); }
  parts.sort();
  let h = 2166136261;                                   // FNV-1a, 32-bit
  const str = parts.join('\n');
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return parts.length + ':' + h.toString(36);
}

// Is a send due? Something changed since the relay last said yes, or a week
// passed. Never sooner than SEND_MIN_GAP_MS after the last try.
let _vaultSending = false;      // guard: never two sends at once
let _vaultLastTry = 0;
function _vaultDue(sig) {
  if (Date.now() - _vaultLastTry < VAULT.SEND_MIN_GAP_MS) return false;
  if (sig !== (localStorage.getItem(VAULT.KEY_SENT_SIG) || '')) return true;
  const lastSub = parseInt(localStorage.getItem(VAULT.KEY_LAST_SUB) || '0');
  return Date.now() - lastSub >= VAULT.SUBMIT_INTERVAL_MS;
}

async function vaultSubmitData() {
  if (!vaultIsOptedIn()) return;
  if (_vaultSending) return;
  const sig = _vaultSig();
  if (!_vaultDue(sig)) return;
  _vaultSending = true;
  _vaultLastTry = Date.now();
  try {
    const built = await _vaultItemsToSend();
    if (!built.items.length) return;
    const token = vaultGetToken();
    const result = await vaultPost({ action: 'submit', token, items: built.items });
    if (result && result.status === 200) {
      localStorage.setItem(VAULT.KEY_LAST_SUB, Date.now().toString());
      localStorage.setItem(VAULT.KEY_NF_SIG, built.nfSig);
      localStorage.setItem(VAULT.KEY_SENT_SIG, sig);
      console.log('[Vault] Submitted', result.rows_written, 'rows (' + built.sales + ' sales' + (built.flagged ? ', ' + built.flagged + ' not in master' : '') + ')');
    }
  } finally {
    _vaultSending = false;
  }
}

// THE builder: what one send carries. Owned items exactly as before
// (v0.9.639 in_master flag, v0.9.646 grouped companions), then the sales.
async function _vaultItemsToSend() {
  // v0.9.639: union of every era's master item numbers, so each submitted row
  // can carry an in_master flag (catalog "not found" review — Brad 2026-07-02).
  const masterSet = await _vaultMasterSet();
  // v0.9.1136: was a 500-row threshold. The intent was right — don't flag
  // items as "not in our catalog" when the catalog simply hasn't loaded — but
  // item COUNT is the wrong proxy for "did it load". The newer era tabs are
  // genuinely small (Other O Brands is 158 rows, Marx 224), so a collector
  // working only in one of those sat permanently under the threshold: every
  // item was marked already-in-catalog and nothing was ever submitted. The
  // question is whether the catalog loaded, so that is what is asked now.
  const canFlag = masterSet.loaded === true;

  // v0.9.646: grouped pairs (engine+tender, AA/AB units) share ONE price that
  // lives on the lead row — find each group's lead so companion rows can say so.
  const groupLead = {};
  if (typeof state !== 'undefined' && state.personalData) {
    for (const gpd of Object.values(state.personalData)) {
      if (!gpd || !gpd.groupId) continue;
      const gw = parseFloat(gpd.userEstWorth || gpd.estWorth || 0) || 0;
      const cur = groupLead[gpd.groupId];
      if (!cur || gw > cur.worth) groupLead[gpd.groupId] = { itemNum: String(gpd.itemNum || ''), worth: gw };
    }
  }
  const items = [];
  const flagged = [];
  let sales = 0;
  const makerOf = function (x) {
    // Session 135: maker for brand-segmented market data.
    // 2026-11-03 (PLAN_2026-11-03_NO_QUIET_MAKER): the one maker rule — the
    // copy's own catalog row, else the maker saved on it, else BLANK. A blank
    // maker is sent blank; it never counts as Lionel in the Market numbers.
    return rrMakerOf({ copy: x });
  };
  if (typeof state !== 'undefined' && state.personalData) {
    for (const [key, pd] of Object.entries(state.personalData)) {
      // v0.9.639 fix: keys are inventoryIds now — use the row's own fields.
      const parts = key.split('|');
      const itemNum = String(pd.itemNum || parts[0] || '').trim();
      if (!itemNum) continue;
      const variation = String(pd.variation !== undefined && pd.variation !== null ? pd.variation : (parts[1] || ''));
      const _match = _vaultMasterMatch(itemNum, masterSet, canFlag, makerOf(pd));
      const inMaster = _match.inMaster;
      // Market rows still need a condition; a not-in-master row goes anyway so
      // the catalog review can see it.
      if (!pd.condition && inMaster) continue;
      // v0.9.2061: a number the app made (a box / sheet / carton piece, a
      // paper item, an older section number) is not a catalog item, so it
      // never goes to the catalog review. rrIsAppMadeNumber (config.js).
      if (!inMaster && rrIsAppMadeNumber(itemNum)) continue;
      const item = {
        item_num:     _match.num,
        variation:    variation,
        condition:    pd.condition    || '',
        est_worth:    parseFloat(pd.userEstWorth || pd.estWorth || pd.est_worth || 0),
        sold_price:   0,
        manufacturer: makerOf(pd),
        in_master:    inMaster,
        kind:         'owned',
      };
      if (!inMaster) {
        item.description = String(pd.description || pd.masterDescription || pd.customName || '').substring(0, 140);
        item.road_name   = (String(pd.roadName || '') + (pd.roadNumber ? (' #' + pd.roadNumber) : '')).trim();
        item.source      = 'app';
        flagged.push(itemNum.toUpperCase());
      }
      // v0.9.646: a $0 companion in a group is priced ON the lead row.
      if (pd.groupId && groupLead[pd.groupId] && item.est_worth <= 0
          && groupLead[pd.groupId].itemNum && groupLead[pd.groupId].itemNum !== itemNum) {
        item.source = 'grouped with ' + groupLead[pd.groupId].itemNum;
      }
      items.push(item);
    }
  }
  // v0.9.1992: the SALES. A sale goes when it has a price above 0, a
  // condition and an item in the catalog (the relay drops anything else);
  // a part sold from the Workbench is not an item. Who bought it, where,
  // and the notes never leave the device.
  if (typeof state !== 'undefined' && state.soldData) {
    for (const sd of Object.values(state.soldData)) {
      if (!sd || sd._returnBusy || _vaultIsPartSale(sd)) continue;
      const itemNum = String(sd.itemNum || '').trim();
      const price = parseFloat(String(sd.salePrice == null ? '' : sd.salePrice).replace(/[$,\s]/g, '')) || 0;
      if (!itemNum || !(price > 0) || !sd.condition) continue;
      const _sMatch = _vaultMasterMatch(itemNum, masterSet, canFlag, makerOf(sd));
      if (!_sMatch.inMaster) continue;
      items.push({
        item_num:     _sMatch.num,
        variation:    String(sd.variation == null ? '' : sd.variation),
        condition:    String(sd.condition),
        est_worth:    0,
        sold_price:   price,
        manufacturer: makerOf(sd),
        in_master:    true,
        kind:         'sold',
        date_sold:    _vaultIsoDate(sd.dateSold),
      });
      sales++;
    }
  }
  flagged.sort();
  return { items: items, nfSig: flagged.join(','), flagged: flagged.length, sales: sales };
}

// v0.9.1992: THE WATCHER — one timer, started once at sign-in (vaultInit).
// Every WATCH_MS it asks vaultSubmitData, which sends only when the
// fingerprint changed (or a week passed). This is what makes a sale, an
// edit, a move from the Want list or an import reach the Market without any
// screen having to remember to ask.
let _vaultWatchTimer = null;
function vaultWatchStart() {
  if (_vaultWatchTimer) return;
  _vaultWatchTimer = setInterval(function () {
    try { vaultSubmitData().catch(function (e) { console.warn('[Vault] watch send failed:', e && e.message); }); } catch (e) {}
  }, VAULT.WATCH_MS);
}
if (typeof window !== 'undefined') { window.vaultWatchStart = vaultWatchStart; window._vaultItemsToSend = _vaultItemsToSend; window._vaultSig = _vaultSig; }

// v0.9.639: build the union of all master catalogs (current era in memory +
// every other era's IDB cache) as an UPPERCASED Set of item numbers.
// v0.9.1136: also reports WHETHER the catalog genuinely loaded, via `.loaded`.
// The caller used to infer that from `size >= 500`, which is the wrong proxy —
// see the note at the canFlag line. A catalog is "loaded" here if the era the
// user is actually working in produced rows, which is the only era whose
// absence could cause a false "not in our catalog" flag.
async function _vaultMasterSet() {
  const set = new Set();
  // numforms: the lists each number came from, kept so the rows under a number can
  // be built ONCE, and only when a number is first missed (_vaultFormRows)
  const src = [];
  let loaded = false;
  const add = (arr, era) => {
    let n = 0;
    (arr || []).forEach((m) => { if (m && m.itemNum) { set.add(String(m.itemNum).trim().toUpperCase()); n++; } });
    if (n) src.push({ arr: arr, era: era || ((typeof _currentEra !== 'undefined') ? _currentEra : '') });
    return n;
  };
  if (typeof state !== 'undefined') { if (add(state.masterData) > 0) loaded = true; }
  if (typeof REAL_ERA_IDS !== 'undefined' && Array.isArray(REAL_ERA_IDS) && typeof idbGet === 'function') {
    const curEra = (typeof _currentEra !== 'undefined') ? _currentEra : null;
    for (const era of REAL_ERA_IDS) {
      if (era === curEra) continue;
      try { add(await idbGet('lv_master_cache_' + era), era); } catch (e) {}
    }
  }
  set.loaded = loaded;
  set.src = src;
  return set;
}
// Upper-case number → the catalog rows under it, and rrNumFormIndex over them —
// built on the first number that misses, then KEPT across sends while the catalog
// lists are the same (same catalogs, same lengths, same first and last number): the
// watcher sends as often as once a minute, and building these from 165,000 rows
// takes a few hundred milliseconds. A row already carrying its _era is used as is.
let _vaultFormCache = null;
function _vaultFormLookup(set) {
  const sig = (set.src || []).map(function (s) {
    const a = s.arr || [], f = a[0] || {}, l = a[a.length - 1] || {};
    return s.era + ':' + a.length + ':' + f.itemNum + ':' + l.itemNum;
  }).join('|');
  if (_vaultFormCache && _vaultFormCache.sig === sig) return _vaultFormCache;
  const rows = new Map();
  (set.src || []).forEach(function (s) {
    (s.arr || []).forEach(function (m) {
      if (!(m && m.itemNum)) return;
      const k = String(m.itemNum).trim().toUpperCase();
      let b = rows.get(k); if (!b) { b = []; rows.set(k, b); }
      b.push(m._era ? m : { itemNum: m.itemNum, _era: s.era || '', manufacturer: m.manufacturer || '' });
    });
  });
  _vaultFormCache = { sig: sig, rows: rows, idx: rrNumFormIndex(rows) };
  return _vaultFormCache;
}


// ============================================================
//  RARITY CALCULATOR (client-side, mirrors the sheet formula)
// ============================================================

function vaultGetRarityLabel(itemCount, totalContributors) {
  if (!totalContributors || totalContributors < 1) return null;
  const pct = (itemCount / totalContributors) * 100;
  for (let i = 0; i < VAULT.RARITY_BANDS.length; i++) {
    if (pct < VAULT.RARITY_BANDS[i]) return VAULT.RARITY_LABELS[i];
  }
  return VAULT.RARITY_LABELS[VAULT.RARITY_LABELS.length - 1];
}


// ============================================================
//  ITEM DETAIL PAGE — MARKET CARD
//  Call vaultRenderMarketCard(itemNum, variation, containerEl)
//  from app.js when building the item detail page.
// ============================================================

async function vaultRenderMarketCard(itemNum, variation, containerEl) {
  if (!containerEl) return;

  // Always show the card shell — content fills in based on state
  containerEl.innerHTML = `
    <div class="vault-market-card" id="vault-market-card">
      <div class="vault-market-header">
        <span class="vault-market-title">Collector's Market Est.</span>
        ${typeof rrBetaBadge === 'function' ? rrBetaBadge('class="vault-market-badge"') : ''}
      </div>
      <div id="vault-market-body">
        <div style="color:var(--text-dim);font-size:0.84rem;padding:8px 0">Loading…</div>
      </div>
    </div>`;

  const body = document.getElementById('vault-market-body');

  // Check if feature is revealed yet
  const counts = await vaultGet({ action: 'get_counts' });
  if (!counts) {
    body.innerHTML = _vaultCardOffline();
    return;
  }

  const contributorCount = counts.contributor_count || 0;
  const revealed         = counts.revealed || false;

  // Not enough contributors yet — show progress
  if (!revealed) {
    body.innerHTML = _vaultCardLocked(contributorCount, counts.reveal_threshold || VAULT.REVEAL_THRESHOLD);
    return;
  }

  // Revealed but user hasn't opted in — show teaser
  if (!vaultIsOptedIn()) {
    body.innerHTML = _vaultCardTeaser();
    return;
  }

  // Opted in — fetch the real data
  const data = await vaultPost({ action: 'get_market', item_num: itemNum, variation: variation || '' });

  if (!data || data.status !== 200 || data.message === 'no_data') {
    body.innerHTML = _vaultCardNoData(data);
    return;
  }

  // Render market values by condition (+ v0.9.1992: sale prices, relay v4.7)
  body.innerHTML = _vaultCardData(data.market || {}, contributorCount, data.sold || {});
}


// ── Card state renderers ──

function _vaultCardLocked(count, threshold) {
  const pct = Math.min(100, Math.round((count / threshold) * 100));
  return `
    <div style="font-size:0.84rem;color:var(--text-mid);line-height:1.6;margin-bottom:12px">
      Crowd-sourced market values unlock at <strong style="color:var(--text)">${threshold} contributing collectors</strong>.
      Currently at <strong style="color:var(--t-accent)">${count}</strong>.
    </div>
    <div class="vault-progress-bar-wrap" style="margin-bottom:8px">
      <div class="vault-progress-bar" style="width:${pct}%"></div>
    </div>
    <div style="font-size:0.78rem;color:var(--text-dim)">Tell a fellow collector to help unlock this feature.</div>`;
}

function _vaultCardTeaser() {
  return `
    <div style="font-size:0.84rem;color:var(--text-mid);line-height:1.6;margin-bottom:14px">
      Market values and rarity scores are available — but only to collectors who contribute their data.
    </div>
    <button onclick="vaultShowOptInModal(false)" style="
      padding:9px 18px;border-radius:7px;border:none;
      background:var(--accent);color:var(--on-accent);
      font-family:var(--font-body);font-size:0.85rem;
      font-weight:600;cursor:pointer
    ">Contribute &amp; Unlock</button>`;
}

function _vaultCardNoData(data) {
  const reason = data && data.reason === 'below_threshold'
    ? `Not enough data yet — need at least ${VAULT.MIN_DATAPOINTS} reports on this item.`
    : 'No market data yet for this item.';
  return `<div style="font-size:0.84rem;color:var(--text-dim);padding:4px 0">${reason}</div>`;
}

function _vaultCardOffline() {
  return `<div style="font-size:0.84rem;color:var(--text-dim);padding:4px 0">Market data unavailable — check your connection.</div>`;
}

// v0.9.1408 — the ONE untrusted string on this card. Everything else here is
// a number run through toLocaleString; `cond` is a condition label that comes
// from AGGREGATED CONTRIBUTOR DATA off the relay, so it is the one field a
// stranger can put text in. It was written straight into innerHTML. Harmless
// today because the Market is still gated, but it unlocks by itself at 300
// contributors — so it is escaped now, before anyone but Brad can reach it.
function _vaultEsc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function _vaultCardData(market, totalContributors, sold) {
  sold = sold || {};
  const conditions = Object.keys(market).sort();
  const soldConds = Object.keys(sold).sort();
  if (!conditions.length && !soldConds.length) return _vaultCardNoData(null);

  let rows = '';
  for (const cond of conditions) {
    const d = market[cond];
    rows += `
      <div class="vault-market-row">
        <span class="vault-market-cond">${_vaultEsc(cond)}</span>
        <span class="vault-market-range">$${d.low.toLocaleString()} – $${d.high.toLocaleString()}</span>
        <span class="vault-market-avg">avg $${d.avg.toLocaleString()}</span>
        <span class="vault-market-pts">${d.count} reports</span>
      </div>`;
  }

  // v0.9.1992: what collectors actually SOLD it for, by condition — its own
  // block, never mixed into the estimated-worth rows above.
  let soldRows = '';
  for (const cond of soldConds) {
    const d = sold[cond];
    soldRows += `
      <div class="vault-market-row">
        <span class="vault-market-cond">${_vaultEsc(cond)}</span>
        <span class="vault-market-range">$${Number(d.low).toLocaleString()} – $${Number(d.high).toLocaleString()}</span>
        <span class="vault-market-avg">avg $${Number(d.avg).toLocaleString()}</span>
        <span class="vault-market-pts">${Number(d.count)} ${Number(d.count) === 1 ? 'sale' : 'sales'}</span>
      </div>`;
  }
  const soldHtml = soldRows ? `
    <div style="font-size:0.78rem;font-weight:600;color:var(--text-mid);margin:12px 0 4px">Sold prices</div>
    <div class="vault-market-rows">${soldRows}</div>` : '';

  // Rarity — use total data points across all conditions as proxy
  const totalReports = conditions.reduce((sum, c) => sum + market[c].count, 0);
  const rarityLabel  = totalReports ? vaultGetRarityLabel(totalReports, totalContributors) : null;   // v0.9.1992: sales alone say nothing about rarity
  const rarityColor  = rarityLabel ? (VAULT.RARITY_COLORS[rarityLabel] || 'var(--text-mid)') : null;

  const rarityHtml = rarityLabel ? `
    <div class="vault-market-rarity">
      Rarity: <span style="color:${rarityColor};font-weight:600">${rarityLabel}</span>
      <span style="color:var(--text-dim);font-size:0.76rem;margin-left:6px">
        (found in ${Math.round((totalReports/totalContributors)*100)}% of collections)
      </span>
    </div>` : '';

  return `
    ${rows ? `<div style="font-size:0.78rem;font-weight:600;color:var(--text-mid);margin:0 0 4px">Estimated worth</div>
    <div class="vault-market-rows">${rows}</div>` : ''}
    ${soldHtml}
    ${rarityHtml}
    <div style="font-size:0.74rem;color:var(--text-dim);margin-top:10px">
      Based on ${totalReports} contributor reports${soldConds.length ? ' and ' + soldConds.reduce((n, c) => n + Number(sold[c].count || 0), 0) + ' recorded sales' : ''}. Outliers removed.
    </div>`;
}


// ============================================================
//  PREFERENCES PAGE — OPT-IN TOGGLE ROW
//  Call vaultRenderPrefsRow(containerEl) from buildPrefsPage()
// ============================================================

function vaultRenderPrefsRow(containerEl) {
  if (!containerEl) return;
  const isIn = vaultIsOptedIn();
  containerEl.innerHTML = `
    <div class="vault-prefs-row">
      <div>
        <div style="color:var(--text);font-size:0.9rem;font-weight:600;margin-bottom:3px">
          ${_vaultEsc(_vaultOptCopy().prefsTitle || '')}
        </div>
        <div style="color:var(--text-mid);font-size:0.82rem;line-height:1.5">
          ${_vaultEsc(isIn ? (_vaultOptCopy().prefsBlurbIn || '') : (_vaultOptCopy().prefsBlurbOut || ''))}
        </div>
      </div>
      <button onclick="vaultShowOptInModal(true)" style="
        padding:8px 16px;border-radius:7px;white-space:nowrap;flex-shrink:0;
        border:1px solid var(--border);
        background:${isIn ? 'none' : 'var(--accent)'};
        color:${isIn ? 'var(--text-mid)' : '#fff'};
        font-family:var(--font-body);font-size:0.83rem;cursor:pointer
      ">${isIn ? 'Manage / Opt Out' : 'Learn More &amp; Opt In'}</button>
    </div>`;
}


// ============================================================
//  TOAST NOTIFICATION
// ============================================================

function vaultShowToast(message) {
  const existing = document.getElementById('vault-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'vault-toast';
  toast.style.cssText = `
    position:fixed;bottom:calc(30px + var(--rr-safe-b, 0px));left:50%;transform:translateX(-50%);
    background:var(--surface);border:1px solid var(--border);
    color:var(--text);font-family:var(--font-body);font-size:0.86rem;
    padding:12px 22px;border-radius:10px;z-index:99999;
    box-shadow:0 4px 20px rgba(0,0,0,0.5);
    animation:vaultToastIn 0.2s ease;
  `;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}


// ============================================================
//  COLLECTOR'S MARKET PAGE
//  Renders the full feature page into #page-vault
// ============================================================

function vaultRenderPage() {
  // v0.9.1300 (Brad): the market UI is off until a future release. Data
  // contribution (vaultInit/vaultSubmitData) is deliberately NOT gated —
  // "keep collecting the data, just hide the page and the collectors market
  // button."
  if (!window.MARKET_ENABLED) { if (typeof showPage === 'function') showPage('dashboard'); return; }
  const el = document.getElementById('page-vault');
  if (!el) return;

  const isIn = vaultIsOptedIn();

  el.innerHTML = `
    <div style="max-width:600px;margin:0 auto;padding:24px 16px;font-family:var(--font-body)">

      <div style="font-family:var(--font-head);font-size:0.95rem;font-weight:700;text-transform:uppercase;color:var(--text);letter-spacing:0.04em;margin-bottom:4px">
        Collector's Market
      </div>
      <div style="font-size:0.78rem;color:var(--t-accent);font-family:var(--font-head);letter-spacing:0.12em;text-transform:uppercase;margin-bottom:24px">
        Community Intelligence for Collectors
      </div>

      <p style="color:var(--text-mid);font-size:0.88rem;line-height:1.75;margin-bottom:24px">
        The Collector's Market is built entirely from data contributed by collectors like you.
        The more collectors who participate, the more accurate and valuable it becomes for everyone.
        All data is submitted anonymously — your name, email, and identity are never attached.
      </p>

      <!-- Feature cards -->
      <div style="display:flex;flex-direction:column;gap:14px;margin-bottom:28px">

        <div class="vault-feature-card">
          <div class="vault-feature-icon">💰</div>
          <div>
            <div class="vault-feature-title">User Market Value</div>
            <div class="vault-feature-desc">
              The average estimated worth and actual sale prices submitted by collectors across the community.
              The more contributors, the more accurate the number — real data, not guesswork.
            </div>
          </div>
        </div>

        <div class="vault-feature-card">
          <div class="vault-feature-icon">📈</div>
          <div>
            <div class="vault-feature-title">Buy / Sale Trends</div>
            <div class="vault-feature-desc">
              See what's actively being bought and sold across all user collections.
              Know which items are hot right now and which ones are sitting — useful intel when you're buying or timing a sale.
            </div>
          </div>
        </div>

        <div class="vault-feature-card">
          <div class="vault-feature-icon">🔍</div>
          <div>
            <div class="vault-feature-title">User Rarity</div>
            <div class="vault-feature-desc">
              Rarity is calculated from real collection data — how many of an item appear across all collections
              divided by the number of collectors in the app. As more collectors join, rarity scores become
              more meaningful.
            </div>
          </div>
        </div>

      </div>

      <!-- Progress bar -->
      <div id="vault-progress-wrap" style="margin-bottom:28px"></div>

      <!-- What gets submitted -->
      <div style="background:var(--bg-card);background:color-mix(in srgb, rgb(255,255,255) 5%, var(--bg-card));border-radius:10px;padding:16px 18px;margin-bottom:28px;border:1px solid var(--border)">
        <div style="font-size:0.78rem;color:var(--text-dim);margin-bottom:10px;text-transform:uppercase;letter-spacing:0.1em;font-family:var(--font-head)">What gets submitted</div>
        <div style="font-size:0.84rem;color:var(--text-mid);line-height:2">
          ✓ &nbsp;Item number and variation<br>
          ✓ &nbsp;Condition grade<br>
          ✓ &nbsp;Your estimated worth<br>
          ✓ &nbsp;Sold price (if recorded)<br>
          ✓ &nbsp;Item numbers not in our catalog yet — so the catalog can keep growing for all collectors<br>
          ✗ &nbsp;<span style="color:var(--text)">Your name, email, or any identifying information — never</span>
        </div>
      </div>

      <!-- Opt-in / opt-out -->
      <div style="display:flex;gap:12px;flex-wrap:wrap">
        ${!isIn ? `
          <button onclick="vaultConfirmOptIn();vaultRenderPage();vaultRenderFloatingBadge()" style="
            flex:1;padding:12px 20px;border-radius:8px;border:none;
            background:var(--accent);color:var(--on-accent);font-family:var(--font-body);
            font-size:0.9rem;font-weight:600;cursor:pointer;min-width:160px
          ">Yes, I'll Contribute</button>
        ` : `
          <div style="flex:1;padding:12px 16px;border-radius:8px;background:rgba(46,204,113,0.12);border:1px solid rgba(46,204,113,0.3);color:var(--t-green);font-size:0.88rem;line-height:1.5">
            ✓ You are contributing anonymously. Thank you — your data helps the whole community.
          </div>
          <button onclick="vaultConfirmOptOut()" style="
            padding:12px 18px;border-radius:8px;
            border:1px solid var(--border);background:var(--bg-card);
            color:var(--text-mid);font-family:var(--font-body);
            font-size:0.85rem;cursor:pointer;white-space:nowrap
          ">Opt Out &amp; Delete My Data</button>
        `}
      </div>

    </div>`;

  // Load contributor count into progress bar
  vaultLoadContributorCount();
}


// ============================================================
//  FLOATING BADGE
//  Small bottom-right pill for users not yet opted in.
//  Disappears once opted in.
// ============================================================

function vaultRenderFloatingBadge() {
  const existing = document.getElementById('vault-float-badge');
  if (existing) existing.remove();
  if (!window.MARKET_ENABLED) return;   // v0.9.1300: market UI off

  // Don't show badge if already opted in
  if (vaultIsOptedIn()) return;

  const badge = document.createElement('div');
  badge.id = 'vault-float-badge';
  badge.className = 'vault-float-badge';
  badge.innerHTML = `<span style="opacity:0.7">🏪</span> Collector's Market`;
  badge.onclick = () => {
    // Navigate to the vault page
    const btn = document.querySelector('[data-page="vault"]');
    if (btn) btn.click();
    badge.remove();
  };
  document.body.appendChild(badge);
}


// ============================================================
//  INIT — called after user logs in successfully
//  Add this call to the end of your login success handler
//  in app.js:  vaultInit();
// ============================================================

async function vaultInit() {
  // v0.9.1300: the mobile nav entry ships hidden; the flag is the ONE
  // decider for every market door (sidebar, mobile, badge, page).
  try { if (window.MARKET_ENABLED) { var _mn = document.getElementById('mnav-market'); if (_mn) _mn.style.display = ''; } } catch (e) {}
  // Generate token if not exists (harmless for non-opted-in users)
  vaultGetToken();

  // Load contributor count for progress bar (always — no opt-in needed)
  vaultLoadContributorCount();

  // If opted in, submit data in background
  if (vaultIsOptedIn()) {
    // Small delay so app data is fully loaded first
    setTimeout(() => vaultSubmitData(), 3000);
  }
  // v0.9.1992: the watcher runs whatever the opt-in says now — opting in
  // later (Preferences, the Market page) needs no restart; every tick asks
  // vaultIsOptedIn first.
  vaultWatchStart();
}


// ============================================================
// v0.9.840 — PHASE C: subscription / trial state (Brad's launch build)
// Asks the Vault backend who this signed-in email is: beta (free year),
// active subscriber, in-trial (days left), or expired. FAIL-OPEN: any
// network/backend hiccup = full access; we never lock out a paying user
// because a request dropped. Enforcement is DARK until the config tab's
// sub_enforce flag says 'on' — flip it at launch.
// ============================================================
window._subState = null;

// ── v0.9.1892: back from Stripe (…/app/?checkout=done) ─────────────────────
// Remember it for this tab, then take the word out of the address bar so a
// refresh or a bookmark never replays it. The next check asks the backend to
// skip its cache (fresh:1), and if Stripe has not caught up yet the app waits
// on a "Setting up your subscription…" screen instead of asking them to pay
// a second time.
const SUB_CHECKOUT_KEY = 'rr_checkout_done';
const SUB_RETRY_MAX = 6, SUB_RETRY_MS = 4000;
(function _subCheckoutReturn() {
  try {
    var q = new URLSearchParams(location.search);
    if (q.get('checkout') !== 'done') return;
    sessionStorage.setItem(SUB_CHECKOUT_KEY, String(Date.now()));
    q.delete('checkout');
    var rest = q.toString();
    history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
  } catch (e) {}
})();
function _subCheckoutPending() {
  try { return !!sessionStorage.getItem(SUB_CHECKOUT_KEY); } catch (e) { return false; }
}
var _subRetries = 0;

async function subCheck() {
  try {
    if (window._offlineMode) return;                       // offline = view-only anyway
    if (!state.user || !state.user.email) return;
    // v0.9.1507 (Session 81, beta tracking): the check-in now carries proof
    // the beta gate was passed (the code — only ever sent by gate-passers)
    // and the running APP_VERSION. Relay v3.5 uses these to AUTO-ENROLL the
    // tester into beta_testers on first sign-in and stamp last_seen +
    // app_version on every check-in (6h-throttled server-side). Fail-soft:
    // missing globals just send blanks and the relay behaves exactly as v3.4.
    // v0.9.1713 (Session 96): the check-in also carries the person's name.
    // Relay v4.0 files it — with a running count of opens and a 14-day
    // ledger — on the tester's own row in beta_testers, and ONLY there:
    // Brad, "this is just for Beta people … only for the beta people after
    // launch." Anyone not in that tab is recorded nowhere, as before.
    // v0.9.1892: fresh:1 right after a checkout — relay v4.1 then asks Stripe
    // instead of answering from its 10-minute memory.
    const r = await vaultPost({ action: 'sub_check', email: state.user.email,
      name: String(state.user.name || '').slice(0, 80),
      betaCode: (typeof _isBetaVerified === 'function' && _isBetaVerified()
                 && typeof _BETA_CODE !== 'undefined') ? _BETA_CODE : '',
      appVersion: (typeof APP_VERSION !== 'undefined') ? APP_VERSION : '',
      from: _subFrom().src, fromAt: _subFrom().at, fromTs: _subFrom().ts,   // referrals: a partner's link, if this browser followed one (the relay decides whether it counts)
      fresh: _subCheckoutPending() ? 1 : 0 });
    if (!r || r.status !== 200 || !r.sub) { _subNoAnswer(); return; }   // v0.9.1904: grace, then the no-check screen
    _subRememberAnswer(r);                                 // v0.9.1904: the last answer, per account
    window._subState = r;
    // v0.9.1891: keep this account's feature list for the next load, and tell
    // whoever is listening (Maintenance, Preferences) that the answer is in.
    try { if (typeof rrFeaturesRemember === 'function') rrFeaturesRemember(r); } catch (e) {}
    _subApply(r);
    try { window.dispatchEvent(new CustomEvent('rr:substate', { detail: r })); } catch (e) {}
  } catch (e) { console.warn('[sub] check failed — fail-open', e && e.message); }
  finally { _subOpeningDone(); }   // v0.9.1900: no answer = open (fail-open), never stuck behind the cover
}

// ── v0.9.1900: NO APP BEHIND THE WELCOME SCREEN (Brad's phone test) ──────────
// "the first thing it does after i enter my google account is it flashes the
// dispatch board. then it show the welcome to the rail roster page". The app
// drew itself — and the Dispatch Board popped — in the second or two before
// the subscription answer arrived. Now loadAllData() starts here instead of
// firing subCheck 600 ms in:
//   - the check goes out at once;
//   - an account this device last saw OPEN (beta / trial / active, or
//     enforcement off) gets no cover and no wait — the everyday case;
//   - anyone else (a first sign-in on this device, or an account last seen
//     blocked) gets a plain cover — v0.9.1903: just the logo — until the answer
//     lands. The Dispatch Board, the setup and the tour all hold while any
//     #sub-screen is up, so nothing flashes.
//   - fail-open: no answer → the cover goes when the check gives up, and in
//     any case after SUB_COVER_MAX_MS. It can never strand anyone.
var SUB_OPEN_KEY = 'rr_sub_open_v1';     // JSON list of account fingerprints (kept at sign-out)
var SUB_OPEN_MAX = 20;
var SUB_COVER_MAX_MS = 8000;
function _subFp() {
  try {
    var em = (window.state && state.user && state.user.email) || '';
    return (em && typeof rrAccountFingerprint === 'function') ? rrAccountFingerprint(em) : '';
  } catch (e) { return ''; }
}
function _subOpenList() {
  try { var v = JSON.parse(localStorage.getItem(SUB_OPEN_KEY) || '[]'); return Array.isArray(v) ? v : []; }
  catch (e) { return []; }
}
function _subKnownOpen() {
  var fp = _subFp();
  return !!fp && _subOpenList().indexOf(fp) !== -1;
}
function _subRememberOpen(isOpen) {
  var fp = _subFp();
  if (!fp) return;
  try {
    var list = _subOpenList().filter(function (x) { return x !== fp; });
    if (isOpen) list.unshift(fp);
    localStorage.setItem(SUB_OPEN_KEY, JSON.stringify(list.slice(0, SUB_OPEN_MAX)));
  } catch (e) {}
}
// ── v0.9.1904: THE GRACE PERIOD (security review #4, Brad "yes" 2026-10-08) ──
// Before: no answer from the backend = the app ran free (fail-open), forever —
// blocking one web address was enough. Now each account's LAST answer is kept
// on the device (by fingerprint, never the email itself) with its time:
//   - no answer, last good answer under RR_SUB_GRACE_DAYS old → go by that
//     answer (paying / trial / beta carry on; a blocked account stays blocked);
//   - no answer and nothing newer than RR_SUB_GRACE_DAYS → the 'nocheck' screen:
//     "couldn't check your subscription", Check again, own sheet + photos, sign
//     out. Never "your subscription has ended" — a paying member must not be told that.
//   - never answered on this device → the clock starts at the first miss.
//   - before launch (last answer: enforcement off) → unchanged, fail-open.
// Owners, recording mode and offline mode never reach here (subCheck / the gate
// return first, or rrIsRealOwner in _subApply). A good answer resets everything.
var SUB_LAST_KEY = 'rr_sub_last_v1';     // JSON { fingerprint: { at, miss, r } }
function _subLastMap() {
  try { var v = JSON.parse(localStorage.getItem(SUB_LAST_KEY) || '{}'); return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
  catch (e) { return {}; }
}
function _subLastSave(map) {
  try {
    var keys = Object.keys(map).sort(function (a, b) { return ((map[b] && (map[b].at || map[b].miss)) || 0) - ((map[a] && (map[a].at || map[a].miss)) || 0); });
    var out = {};
    keys.slice(0, SUB_OPEN_MAX).forEach(function (k) { out[k] = map[k]; });
    localStorage.setItem(SUB_LAST_KEY, JSON.stringify(out));
  } catch (e) {}
}
function _subGraceMs() {
  var d = (typeof RR_SUB_GRACE_DAYS !== 'undefined') ? Number(RR_SUB_GRACE_DAYS) : 7;
  return (isFinite(d) && d > 0 ? d : 7) * 864e5;
}
function _subRememberAnswer(r) {
  var fp = _subFp();
  if (!fp || !r) return;
  var keep = {};
  ['sub', 'enforce', 'level', 'features', 'plan', 'payLink',   // v0.9.2040: plan kept, so an outage never drops a business to regular
   'renewLink', 'portalLink', 'showMode', 'trialEnds',
   'daysLeft', 'paidThrough', 'cancelAtPeriodEnd', 'freeUntil', 'betaEnded', 'endedOn',
   'yearCents', 'renewKind', 'renewUntil'].forEach(function (k) {         // pricewords: the price words survive an outage too
    if (r[k] !== undefined) keep[k] = r[k];
  });
  var map = _subLastMap();
  map[fp] = { at: Date.now(), miss: 0, r: keep };
  _subLastSave(map);
}
function _subNoAnswer() {
  var fp = _subFp();
  if (!fp) return;                                         // not signed in: nothing to go by
  try { if (typeof rrIsRealOwner === 'function' && rrIsRealOwner()) return; } catch (e) {}
  try { if (typeof rrRecordingMode === 'function' && rrRecordingMode()) return; } catch (e) {}
  var now = Date.now();
  var map = _subLastMap();
  var rec = map[fp] || { at: 0, miss: 0, r: null };
  // Before launch (the last answer said enforcement is off) nothing changes:
  // fail-open, as always. Everyone using the app then is a beta tester anyway.
  if (rec.r && !rec.r.enforce) return;
  if (!rec.at && !rec.miss) { rec.miss = now; map[fp] = rec; _subLastSave(map); }
  var since = rec.at || rec.miss;
  if (now - since > _subGraceMs()) {
    window._readOnlyMode = true;
    _subScreen('nocheck', null);
    return;
  }
  if (rec.r && rec.r.sub) {                                // inside the grace: the last answer stands
    var last = Object.assign({}, rec.r, { status: 200, stale: true });
    window._subState = last;
    _subApply(last);
  }
}
if (typeof window !== 'undefined') { window._subNoAnswer = _subNoAnswer; window._subRememberAnswer = _subRememberAnswer; }

function _subOpeningDone() {
  var el = document.getElementById('sub-screen');
  if (el && el.getAttribute('data-kind') === 'opening') el.remove();
}
function rrSubGateStart() {
  try {
    var signedIn = !!(window.state && state.user && state.user.email);
    var owner = false;
    try { owner = typeof rrIsRealOwner === 'function' && rrIsRealOwner(); } catch (e) {}
    var recording = false;
    try { recording = typeof rrRecordingMode === 'function' && rrRecordingMode(); } catch (e) {}
    if (signedIn && !window._offlineMode && !window._subState && !owner && !recording && !_subKnownOpen()) {
      _subScreen('opening');
      setTimeout(_subOpeningDone, SUB_COVER_MAX_MS);
    }
  } catch (e) {}
  try { subCheck(); } catch (e) {}
}

// ── v0.9.1900: the read-only words, from ONE place (RR_READONLY_TEXT) ────────
// Never "your trial has ended" to someone who never had one; silent while the
// welcome / lock screen is up — that screen already says it, and anything
// that tries to write behind it is the app, not the person.
function rrReadOnlyWords() {
  var t = (typeof RR_READONLY_TEXT !== 'undefined') ? RR_READONLY_TEXT : {};
  var s = window._subState && window._subState.sub;
  return (s === 'expired' ? t.expired : t.none) || '';
}
function rrReadOnlyToast() {
  if (document.getElementById('sub-screen')) return;
  var w = rrReadOnlyWords();
  if (w && typeof showToast === 'function') showToast(w, 4000, true);
}
if (typeof window !== 'undefined') {
  window.rrSubGateStart = rrSubGateStart;
  window.rrReadOnlyWords = rrReadOnlyWords;
  window.rrReadOnlyToast = rrReadOnlyToast;
}

// ── v0.9.1892: WHAT EACH ANSWER SHOWS (Brad, 2026-10-06 launch plan) ───────
//   enforce off (until launch day)   → nothing, for anyone
//   owner (RR_OWNER_EMAILS)          → nothing, ever — never asked to pay
//   beta / active                    → nothing
//   trial                            → last 7 days: a bar they can close,
//                                      "ends <date> — card charged <price>"
//   none (never subscribed)          → the WELCOME screen: start the trial
//                                      (the York checkout during show dates)
//   expired (lapsed / cancelled and
//            run out / failed card)  → the LOCK screen: Renew, plus links to
//                                      their own sheet and photos
// Both screens cover the app and the app is read-only behind them. Every
// checkout link carries the signed-in Google email, LOCKED, so a payment can
// never land under a different address ("we need to make sure no one can get
// locked out"). Wording reads rrPriceWords / RR_SHOW_PRICE_TEXT (config.js).
// v0.9.1893: ONE answer to "does this answer put a screen over the app?" —
// _subApply below and the first-run setup (app-setup.js, which waits until
// the app is open to them) both ask it, so they can never disagree.
function rrSubBlocks(r) {
  if (!r || !r.enforce) return false;
  try { if (typeof rrIsRealOwner === 'function' && rrIsRealOwner()) return false; } catch (e) {}
  return r.sub === 'none' || r.sub === 'expired';
}
if (typeof window !== 'undefined') window.rrSubBlocks = rrSubBlocks;

function _subApply(r) {
  var old = document.getElementById('sub-banner');
  if (old) old.remove();
  _subScreenClose();
  window._readOnlyMode = false;
  if (r) _subRememberOpen(!rrSubBlocks(r));                // v0.9.1900: next sign-in on this device knows
  if (!r || !r.enforce) return;                            // dark until launch
  try { if (typeof rrIsRealOwner === 'function' && rrIsRealOwner()) return; } catch (e) {}
  var paid = (r.sub === 'active' || r.sub === 'trial');
  if (paid || r.sub === 'beta') {
    if (_subCheckoutPending()) {
      try { sessionStorage.removeItem(SUB_CHECKOUT_KEY); } catch (e) {}
      _subRetries = 0;
      try { showToast('Welcome aboard — your subscription is active.', 4000); } catch (e) {}
    }
  }
  if (r.sub === 'active' || r.sub === 'beta') return;
  if (r.sub === 'trial') {
    if (r.daysLeft <= 7 && !_subTrialBarClosed()) _subTrialBar(r);
    return;
  }
  // none / expired: the app stays behind a screen and does not write.
  if (!rrSubBlocks(r)) return;
  window._readOnlyMode = true;
  if (r.sub === 'none' && _subCheckoutPending()) {
    // Back from Stripe but the backend has not seen it yet — wait, don't re-sell.
    if (_subRetries < SUB_RETRY_MAX) {
      _subRetries++;
      _subScreen('wait', r);
      setTimeout(function () { try { subCheck(); } catch (e) {} }, SUB_RETRY_MS);
      return;
    }
    _subScreen('stuck', r);
    return;
  }
  _subScreen(r.sub === 'expired' ? 'lock' : 'welcome', r);
}

function _subEsc(v) {
  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
// v0.9.1893: money dates in words — "October 29, 2026" (Brad's phone test
// showed 2026-10-29). _formatDateLong lives with the other format helpers.
function _subDate(iso) {
  return iso ? (typeof _formatDateLong === 'function' ? _formatDateLong(iso) : iso) : '';
}
// referrals (2026-11-24): the partner's word this browser is carrying, or blanks.
// ONE reader (rrFromTag, config.js) — the sign-in check and the checkout link both ask here.
function _subFrom() {
  var t = (typeof rrFromTag === 'function') ? rrFromTag() : null;
  return t ? { src: t.src, at: t.at, ts: t.ts || 0 } : { src: '', at: '', ts: 0 };
}
// The checkout link, with the signed-in email filled in AND locked — and, when
// this browser followed a partner's link, the partner's word as Stripe's own
// reference on the checkout (a plain word, never anything personal).
function _subCheckoutUrl(base) {
  if (!base) return '';
  var em = String((state.user && state.user.email) || '');
  var url = base + (base.indexOf('?') < 0 ? '?' : '&') + 'locked_prefilled_email=' + encodeURIComponent(em);
  var src = _subFrom().src;
  if (src && typeof RR_REFERRAL !== 'undefined' && url.indexOf(RR_REFERRAL.stripeParam + '=') < 0) {
    url += '&' + RR_REFERRAL.stripeParam + '=' + encodeURIComponent(src);
  }
  return url;
}

// ── the trial bar (last 7 days; closed = closed for this tab) ─────────────
const SUB_TRIALBAR_KEY = 'rr_trialbar_closed';
function _subTrialBarClosed() { try { return sessionStorage.getItem(SUB_TRIALBAR_KEY) === '1'; } catch (e) { return false; } }
function _subTrialBar(r) {
  var price = (typeof rrPriceWords === 'function') ? rrPriceWords('trialbar', r) : '';   // pricewords: config.js says it
  var when = r.trialEnds ? _subDate(r.trialEnds) : (r.daysLeft + ' day' + (r.daysLeft === 1 ? '' : 's'));
  var msg = r.cancelAtPeriodEnd
    ? 'Your free trial ends ' + when + '. You cancelled, so you will not be charged.'
    : 'Your free trial ends ' + when + ' — then your card is charged ' + price + '.';
  var b = document.createElement('div');
  b.id = 'sub-banner';
  b.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:9997;background:var(--surface);border-top:2px solid var(--accent);padding:0.6rem 1rem;padding-bottom:calc(0.6rem + var(--rr-safe-b, 0px));display:flex;align-items:center;justify-content:center;gap:0.9rem;flex-wrap:wrap;font-family:var(--font-body);font-size:0.9rem;color:var(--text);box-shadow:0 -2px 12px rgba(0,0,0,0.35)';
  var txt = document.createElement('span');
  txt.textContent = msg;
  b.appendChild(txt);
  if (r.portalLink) {
    var a = document.createElement('a');
    var em = String((state.user && state.user.email) || '');
    a.href = r.portalLink + (r.portalLink.indexOf('?') < 0 ? '?' : '&') + 'prefilled_email=' + encodeURIComponent(em);
    a.target = '_blank'; a.rel = 'noopener';
    a.textContent = 'Manage';
    a.style.cssText = 'color:var(--accent2);font-weight:700;text-decoration:none';
    b.appendChild(a);
  }
  var x = document.createElement('button');
  x.textContent = 'Close';
  x.setAttribute('aria-label', 'Close this reminder');
  x.style.cssText = 'background:transparent;border:1px solid var(--border);color:var(--text-mid);border-radius:8px;padding:0.35rem 0.9rem;font-size:0.85rem;cursor:pointer';
  x.onclick = function () { try { sessionStorage.setItem(SUB_TRIALBAR_KEY, '1'); } catch (e) {} b.remove(); };
  b.appendChild(x);
  document.body.appendChild(b);
}

// ── the full screens: welcome / lock / wait / stuck ───────────────────────
// Deliberately NOT dismissible (no backdrop close, no ✕, no Back entry): the
// way out is to subscribe, renew, or sign out. Sized for older eyes from
// ONBOARD_UI (onboarding-config.js), the same numbers the welcome tour uses.
function _subScreenClose() {
  var el = document.getElementById('sub-screen');
  if (el) el.remove();
}
function _subScreen(kind, r) {
  _subScreenClose();
  var u = window.ONBOARD_UI || {};
  var body = (u.bodyFontPx || 18) + 'px', head = (u.headingFontPx || 28) + 'px';
  var btnH = (u.buttonMinHeightPx || 52) + 'px', btnR = (u.buttonRadiusPx || 12) + 'px';
  // pricewords (2026-12-14): every price sentence comes from rrPriceWords (config.js).
  var words = function (k) { return (typeof rrPriceWords === 'function') ? rrPriceWords(k, r) : ''; };
  var showPrice = (typeof RR_SHOW_PRICE_TEXT !== 'undefined') ? RR_SHOW_PRICE_TEXT : '';
  var email = String((state.user && state.user.email) || '');
  var big = 'display:block;width:100%;min-height:' + btnH + ';border-radius:' + btnR + ';border:none;background:var(--accent);color:var(--on-accent);font-size:' + body + ';font-weight:700;text-align:center;text-decoration:none;line-height:' + btnH + ';cursor:pointer;margin:1.1rem 0 0.4rem';
  var quiet = 'display:block;width:100%;min-height:44px;border-radius:' + btnR + ';border:1px solid var(--border);background:transparent;color:var(--text-mid);font-size:' + (u.linkFontPx || 16) + 'px;cursor:pointer;margin-top:0.6rem';
  var p = 'font-size:' + body + ';line-height:1.55;color:var(--text-mid);margin:0.7rem 0 0';
  // "Your collection is still yours" — ONE copy, on the lock screen and the no-check screen.
  var yours = '<div style="margin-top:1.4rem;padding-top:1.1rem;border-top:1px solid var(--border)">' +
          '<div style="font-size:' + body + ';font-weight:700;color:var(--text)">Your collection is still yours</div>' +
          '<p style="' + p + '">Everything you entered is in your own Google Sheet, and your photos are in your own Google Drive.</p>' +
          (state.personalSheetId ? '<a href="https://docs.google.com/spreadsheets/d/' + _subEsc(state.personalSheetId) + '" target="_blank" rel="noopener" style="' + quiet + ';text-align:center;text-decoration:none;line-height:44px">Open my collection sheet ↗</a>' : '') +
          '<button onclick="_prefsOpenPhotosFolder()" style="' + quiet + '">Open my photos folder ↗</button>' +
        '</div>';
  var h = '';
  if (kind === 'welcome') {
    var trialEnd = new Date(Date.now() + 21 * 864e5);
    var trialIso = trialEnd.getFullYear() + '-' + String(trialEnd.getMonth() + 1).padStart(2, '0') + '-' + String(trialEnd.getDate()).padStart(2, '0');
    if (r.showMode) {
      h = '<h1 style="font-size:' + head + ';margin:0;color:var(--text)">Welcome to The Rail Roster</h1>' +
          '<p style="' + p + '">York show special: <strong style="color:var(--text)">' + _subEsc(showPrice) + '</strong>, then ' + _subEsc(words('after')) + '. Show-only price, with 7 days to change your mind.</p>' +
          '<a id="sub-go" href="' + _subEsc(_subCheckoutUrl(r.payLink)) + '" style="' + big + '">Join for the show price</a>';
    } else {
      h = '<h1 style="font-size:' + head + ';margin:0;color:var(--text)">Welcome to The Rail Roster</h1>' +
          '<p style="' + p + '">Try everything free for 3 weeks. Your card is not charged until <strong style="color:var(--text)">' + _subEsc(_subDate(trialIso)) + '</strong>, then ' + _subEsc(words('join')) + '. Cancel any time before then and you pay nothing.</p>' +
          '<a id="sub-go" href="' + _subEsc(_subCheckoutUrl(r.payLink)) + '" style="' + big + '">Start your 3-week free trial</a>';
    }
    h += '<p style="font-size:' + (u.smallFontPx || 15) + 'px;color:var(--text-dim);margin:0.3rem 0 0">Checkout is handled by Stripe. Your Google email (' + _subEsc(email) + ') is filled in for you.</p>';
  } else if (kind === 'lock') {
    h = '<h1 style="font-size:' + head + ';margin:0;color:var(--text)">Your subscription has ended</h1>' +
        '<p style="' + p + '">Renew to keep building your collection.</p>' +
        '<p style="' + p + '"><strong style="color:var(--text)">' + _subEsc(words('lock')) + '</strong></p>' +
        '<a id="sub-go" href="' + _subEsc(_subCheckoutUrl(r.renewLink || r.payLink)) + '" style="' + big + '">Renew</a>' +
        yours;
  } else if (kind === 'nocheck') {
    // v0.9.1904: no answer from our server for RR_SUB_GRACE_DAYS — never the lock screen's words.
    var gd = (typeof RR_SUB_GRACE_DAYS !== 'undefined') ? RR_SUB_GRACE_DAYS : 7;
    h = '<h1 style="font-size:' + head + ';margin:0;color:var(--text)">We couldn\u2019t check your subscription</h1>' +
        '<p style="' + p + '">The app hasn\u2019t been able to reach our server for more than ' + _subEsc(gd) + ' days to check your subscription. Connect to the internet and tap Check again.</p>' +
        '<button id="sub-go" onclick="subCheck()" style="' + big + '">Check again</button>' +
        '<p style="' + p + '">Still stuck? Email <a href="mailto:' + _subEsc(typeof ADMIN_EMAIL !== 'undefined' ? ADMIN_EMAIL : '') + '" style="color:var(--accent2)">' + _subEsc(typeof ADMIN_EMAIL !== 'undefined' ? ADMIN_EMAIL : '') + '</a>.</p>' +
        yours;
  } else if (kind === 'opening') {
    // v0.9.1903 (Brad, after the v1900 phone test): "it should say opening your
    // collection if you have got one loaded yet. we should just show the logo
    // then switch to the welcome page". A new member has no collection yet —
    // so no words at all: the sign-in screen's own conductor and wordmark.
    h = '';
  } else if (kind === 'wait') {
    h = '<h1 style="font-size:' + head + ';margin:0;color:var(--text)">Setting up your subscription…</h1>' +
        '<p style="' + p + '">Thanks! Stripe is letting us know — this usually takes a few seconds.</p>';
  } else {   // stuck
    h = '<h1 style="font-size:' + head + ';margin:0;color:var(--text)">Still waiting to hear from Stripe</h1>' +
        '<p style="' + p + '">If you finished checkout, give it a minute and tap Check again. Nothing will be charged twice.</p>' +
        '<button id="sub-go" onclick="_subRetries=0;subCheck()" style="' + big + '">Check again</button>' +
        '<p style="' + p + '">Still stuck? Email <a href="mailto:' + _subEsc(typeof ADMIN_EMAIL !== 'undefined' ? ADMIN_EMAIL : '') + '" style="color:var(--accent2)">' + _subEsc(typeof ADMIN_EMAIL !== 'undefined' ? ADMIN_EMAIL : '') + '</a>.</p>';
  }
  if (kind !== 'wait' && kind !== 'opening') {
    h += '<button onclick="handleSignOut()" style="' + quiet + '">Sign out — use a different Google account</button>';
  }
  var ov = document.createElement('div');
  ov.id = 'sub-screen';
  ov.setAttribute('data-kind', kind);
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  // v0.9.1893: above everything (was 9980, under the setup screens at 9990).
  ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:var(--bg);display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:2rem 1rem;font-family:var(--font-body)';
  if (kind === 'opening') {
    var mark = (typeof BRAND_WORDMARK_HTML === 'string') ? BRAND_WORDMARK_HTML
             : 'The <span style="color:var(--t-accent)">Rail</span> Roster';
    ov.style.alignItems = 'center';
    ov.setAttribute('aria-label', 'The Rail Roster');
    ov.innerHTML = '<div class="sub-logo" style="text-align:center">' +
      '<img src="conductor.png" alt="" aria-hidden="true" style="height:120px;width:auto;display:block;margin:0 auto 0.7rem">' +
      '<div style="font-family:var(--font-head);font-size:clamp(1.4rem, 8vw, 2rem);font-weight:700;color:var(--cream);letter-spacing:0.05em;text-transform:uppercase;line-height:1.05;white-space:nowrap">' + mark + '</div>' +
      '</div>';
  } else {
    ov.innerHTML = '<div style="max-width:520px;width:100%;background:var(--surface);border:1px solid var(--border);border-radius:' + ((u.cardRadiusPx || 14) + 'px') + ';padding:1.6rem 1.4rem">' + h + '</div>';
  }
  document.body.appendChild(ov);
}
if (typeof window !== 'undefined') {
  window._subScreen = _subScreen;
  window._subCheckoutUrl = _subCheckoutUrl;
}
if (typeof window !== 'undefined') { window.subCheck = subCheck; window._subApply = _subApply; }
