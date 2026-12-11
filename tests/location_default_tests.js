#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// STORAGE LOCATION ON FOR NEW MEMBERS — 2026-12-08 locationdefault
// (real Chromium, the real app: prefs.js rrNewMemberStartsOn / rrLocationStopAsking,
//  wizard-suggestions.js rrLocOffLinkHtml, app-setup.js's new-collection call)
//
// [stated] Brad 2026-12-08 (voice, after customer Gerry Worner never found the
// switch): "Let's just have it turned on for new users" → "Build it".
// PLAN_2026-12-08_NEW_USER_SETUP_QUESTIONS.md.
//
//   L1  a brand-new collection: Track Storage Location turns ON (saved, stamped so
//       it follows the account, and the Add screen's live flag is on)
//   L2  a member who already chose — off OR on — keeps their own choice
//   L3  only the sign-in's "no collection anywhere" path (a brand-new member)
//       reaches it — the sheet-gone clean start (an existing member) never does
//   L4  every Storage Location box on the Add screen carries "Don't ask me this"
//       (the shared box, and the hand-entry step's own box)
//   L5  one tap: the setting goes off, Location Detail goes off with it, a message
//       says how to turn it back on, and the step is redrawn without the box
//   L6  the link is a real button at least 36 px tall (phone width)
//   L7  no page errors
//   L8  nothing is turned on until the account's own settings have really
//       arrived (a new device's empty copy never counts as "never chosen")
//   X1  PLANTED: a start that overrides the member's own choice → L2 fails
//   X2  PLANTED: the set-up never calls it → L3 fails
//   X3  PLANTED: the shared box without the link → L4 fails
//   X4  PLANTED: the sheet-gone clean start (an existing member) switches it on → L3 fails
//   X5  PLANTED: no wait for the account's settings → L8 fails
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  location_default_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
const read = f => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + String(JSON.stringify(detail)).slice(0, 700))); cond ? pass++ : fail++; }

const PREFS = read('prefs.js'), SUG = read('wizard-suggestions.js'), SETUP = read('app-setup.js'), WIZ = read('wizard.js');

// L3 — the wiring, read from the source (review 2026-12-08): ONLY the sign-in's
// "no collection anywhere" path is a new member; the sheet-gone clean start
// (app-data.js) is an existing member and must never pass newMember.
function wiring(srcs) {
  const calls = {};
  for (const [name, src] of Object.entries(srcs)) {
    const code = src.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');   // calls, not comments
    const m = code.match(/createPersonalSheet\(([^)]*)\)/g) || [];
    m.filter(c => !/^createPersonalSheet\(opts\)$/.test(c)).forEach(c => { (calls[name] = calls[name] || []).push(c); });
  }
  const setup = srcs['app-setup.js'];
  const gated = /if \(opts && opts\.newMember\) \{\s*try \{ if \(typeof rrNewMemberStartsOnWhenSure === 'function'\) rrNewMemberStartsOnWhenSure\(\);/.test(setup)
             && setup.indexOf("rrSetHomeSheet(data.spreadsheetId, 'set-up')") < setup.indexOf('if (opts && opts.newMember)');
  // nobody else switches it on
  const others = [];
  for (const [name, src] of Object.entries(srcs)) {
    const re = /rrNewMemberStartsOn(WhenSure)?\(/g; let x;
    while ((x = re.exec(src))) {
      if (/function\s+$/.test(src.slice(Math.max(0, x.index - 30), x.index))) continue;     // a definition
      if (name === 'prefs.js' && /return rrNewMemberStartsOn\($/.test(src.slice(x.index - 7, x.index + 20))) continue;   // WhenSure -> the start itself
      others.push(name);
    }
  }
  return { calls, gated, others };
}
function allSources() {
  const o = {};
  fs.readdirSync(APP).filter(f => f.endsWith('.js')).forEach(f => { o[f] = read(f); });
  return o;
}

async function run(browser, opts) {
  opts = opts || {};
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url(), base = u.split('?')[0];
    if (!u.startsWith('file://')) return r.abort();
    for (const f of Object.keys(opts.swap || {})) if (base.endsWith('/app/' + f)) return r.fulfill({ body: opts.swap[f], contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(700);
  const R = await pg.evaluate(async () => {
    const out = {};
    window.__toasts = []; window.showToast = function (m) { window.__toasts.push(String(m)); };
    window.__redraws = 0; window.renderWizardStep = function () { window.__redraws++; };
    const clear = () => ['lv_location_enabled', 'lv_location_enabled__at', 'lv_locdetail_enabled', 'lv_locdetail_enabled__at'].forEach(k => localStorage.removeItem(k));
    // L1 — nothing chosen yet
    clear(); _prefLocEnabled = false;
    out.l1Ret = rrNewMemberStartsOn();
    out.l1 = { v: localStorage.getItem('lv_location_enabled'), at: Number(localStorage.getItem('lv_location_enabled__at') || 0), live: _prefLocEnabled };
    // L2 — they chose off; they chose on
    clear(); localStorage.setItem('lv_location_enabled', 'false'); _prefLocEnabled = false;
    rrNewMemberStartsOn();
    out.l2off = { v: localStorage.getItem('lv_location_enabled'), live: _prefLocEnabled };
    clear(); localStorage.setItem('lv_location_enabled', 'true'); localStorage.setItem('lv_location_enabled__at', '123');
    rrNewMemberStartsOn();
    out.l2on = { v: localStorage.getItem('lv_location_enabled'), at: localStorage.getItem('lv_location_enabled__at') };
    // L4 — the shared box
    const box = _wizLocationFieldHtml('');
    out.l4boxHas = /class="rr-loc-off"/.test(box) && /rrLocationStopAsking\(\)/.test(box);
    // L8 — only once the account's own settings have really arrived
    clear(); _prefLocEnabled = false; window._rrPrefsSyncDone = true;
    window._rrPrefsSyncOk = false;
    out.l8notYet = { ret: await rrNewMemberStartsOnWhenSure(300), v: localStorage.getItem('lv_location_enabled') };
    window._rrPrefsSyncOk = true;
    out.l8arrived = { ret: await rrNewMemberStartsOnWhenSure(300), v: localStorage.getItem('lv_location_enabled') };
    // L5 + L6 — on screen, at phone width
    clear(); localStorage.setItem('lv_location_enabled', 'true'); localStorage.setItem('lv_locdetail_enabled', 'true'); _prefLocEnabled = true;
    try { wizard.data.location = 'Train Room'; wizard.data.locationDetail = 'Box 12'; } catch (e) {}
    const st = document.createElement('div'); st.id = 'locstage'; st.style.cssText = 'position:fixed;top:0;left:0;right:0;padding:12px;background:#fff;z-index:9999';
    st.innerHTML = box; document.body.appendChild(st);
    const btn = st.querySelector('.rr-loc-off');
    if (btn) {
      const r = btn.getBoundingClientRect();
      out.l6 = { tag: btn.tagName, h: r.height, w: r.width, text: btn.textContent.trim() };
      btn.click();
    }
    out.l5 = { v: localStorage.getItem('lv_location_enabled'), detail: localStorage.getItem('lv_locdetail_enabled'),
               live: _prefLocEnabled, at: Number(localStorage.getItem('lv_location_enabled__at') || 0),
               toast: window.__toasts.join(' | '), redraws: window.__redraws,
               cleared: (typeof wizard !== 'undefined' && wizard.data) ? (wizard.data.location === '' && wizard.data.locationDetail === '') : 'no wizard' };
    return out;
  });
  R.errs = errs;
  await ctx.close();
  return R;
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const R = await run(browser);
  T('L1 a brand-new collection: Track Storage Location turns ON, saved and stamped to follow the account, live on the Add screen',
    R.l1.v === 'true' && R.l1.at > 1e12 && R.l1.live === true && JSON.stringify(R.l1Ret) === JSON.stringify(['lv_location_enabled']), R.l1);
  T('L2 a member who chose OFF keeps off; one who chose ON keeps their own stamp',
    R.l2off.v === 'false' && R.l2off.live === false && R.l2on.v === 'true' && R.l2on.at === '123', [R.l2off, R.l2on]);
  const okWiring = w => !!w.calls['app-auth.js'] && w.calls['app-auth.js'].length === 2 && w.calls['app-auth.js'].every(c => /newMember: true/.test(c))
    && !!w.calls['app-data.js'] && w.calls['app-data.js'].every(c => !/newMember/.test(c))
    && Object.keys(w.calls).every(f => f === 'app-auth.js' || f === 'app-data.js')
    && w.gated && w.others.length === 1 && w.others[0] === 'app-setup.js';
  const W = wiring(allSources());
  T('L3 only a brand-new member (sign-in found no collection anywhere) is switched on; the sheet-gone clean start never is; nothing else switches it on',
    okWiring(W), W);
  T('L8 nothing is turned on until the account\'s own settings have really arrived; then it is',
    R.l8notYet.v === null && R.l8notYet.ret.length === 0 && R.l8arrived.v === 'true', [R.l8notYet, R.l8arrived]);
  T('L4 every Storage Location box on the Add screen has "Don\'t ask me this" (the shared box + the hand-entry step)',
    R.l4boxHas && /rrLocOffLinkHtml\(\)/.test(WIZ.slice(WIZ.indexOf("'<label style=\"font-size:0.82rem;color:var(--text-mid);display:block;margin-bottom:0.25rem\">Storage Location</label>'"), WIZ.indexOf("'<label style=\"font-size:0.82rem;color:var(--text-mid);display:block;margin-bottom:0.25rem\">Storage Location</label>'") + 2600)),
    { box: R.l4boxHas });
  T('L5 one tap: off, Location Detail off with it, says how to turn it back on, the step redrawn',
    R.l5.v === 'false' && R.l5.detail === 'false' && R.l5.live === false && R.l5.at > 1e12
    && /Preferences → What I track about each item → Storage place/.test(R.l5.toast) && R.l5.redraws === 1 && R.l5.cleared === true, R.l5);
  T('L6 the link is a real button, at least 36 px tall at phone width', !!R.l6 && R.l6.tag === 'BUTTON' && R.l6.h >= 35.5 && /ask me this/.test(R.l6.text), R.l6);
  T('L7 no page errors', R.errs.length === 0, R.errs);

  if (plantsOn()) {
    // X1 — the guard that keeps a member's own choice, removed
    const g = "      if (_prefGet(p.key, '') !== '') return;          // their own choice stands\n";
    if (PREFS.indexOf(g) < 0) throw new Error('planted X1: the guard line moved; update this test');
    const X1 = await run(browser, { swap: { 'prefs.js': PREFS.replace(g, '') } });
    T('X1 PLANTED a start that overrides the member\'s choice: L2 fails', !(X1.l2off.v === 'false'), X1.l2off);
    // X2 — the set-up never calls it
    const srcs = allSources();
    srcs['app-setup.js'] = SETUP.replace("    try { if (typeof rrNewMemberStartsOnWhenSure === 'function') rrNewMemberStartsOnWhenSure(); } catch (eNm) {}\n", '');
    if (srcs['app-setup.js'] === SETUP) throw new Error('planted X2: the call moved; update this test');
    T('X2 PLANTED the set-up never calls it: L3 fails', !okWiring(wiring(srcs)), wiring(srcs));
    // X4 — the sheet-gone clean start treated as a new member
    const srcs4 = allSources();
    srcs4['app-data.js'] = srcs4['app-data.js'].replace('await createPersonalSheet();', 'await createPersonalSheet({ newMember: true });');
    if (srcs4['app-data.js'] === allSources()['app-data.js']) throw new Error('planted X4: the call moved; update this test');
    T('X4 PLANTED the sheet-gone clean start switches it on: L3 fails', !okWiring(wiring(srcs4)), wiring(srcs4).calls);
    // X5 — no wait for the account's settings
    const sg = "  if (window._rrPrefsSyncOk !== true) return [];\n";
    if (PREFS.indexOf(sg) < 0) throw new Error('planted X5: the line moved; update this test');
    const X5 = await run(browser, { swap: { 'prefs.js': PREFS.replace(sg, '') } });
    T('X5 PLANTED no wait for the account\'s settings: L8 fails', X5.l8notYet.v === 'true', X5.l8notYet);
    // X3 — the shared box without the link
    const l = "    + '</div>'\n    + rrLocOffLinkHtml();\n}\n";
    if (SUG.indexOf(l) < 0) throw new Error('planted X3: the line moved; update this test');
    const X3 = await run(browser, { swap: { 'wizard-suggestions.js': SUG.replace(l, "    + '</div>';\n}\n") } });
    T('X3 PLANTED the shared box without the link: L4 fails', X3.l4boxHas === false, X3.l4boxHas);
  } else plantsSkipped(5);

  await browser.close();
  console.log('\nlocation_default_tests: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL  crashed: ' + (e && e.stack || e)); process.exit(1); });
