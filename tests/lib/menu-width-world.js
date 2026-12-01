// ══ tests/lib/menu-width-world.js ═════════════════════════════════════════
// The shared world of the menuwidth suites (2026-11-29, PLAN_2026-11-29_MENU_WIDTH.md):
//   menu_width_tests.js        — every claim, measured in the REAL app (real Chromium),
//                                and the first half of the planted offenders
//   menu_width_plants_tests.js — the second half of the planted offenders
// One copy of the walks, the checks and the plants, so both suites test the same
// thing; split so each stays well inside the quick tier's 180 s with 4 suites at once.
// Every number the checks expect comes from the app itself (RR_MENU_WIDTH, the usual
// width in app.css) — never typed here.
'use strict';
const fs = require('fs'), path = require('path');
const L = require('./list-layout-world.js');
const APP = path.join(__dirname, '..', '..', 'app');
const rd = f => fs.readFileSync(path.join(APP, f), 'utf8');
function plant(file, from, to, what) {
  const s = rd(file), out = s.replace(from, to);
  if (out === s) throw new Error('planted ' + what + ': the line moved; update this test');
  return { [file]: out };
}
const PLANTS = {
  P1: ['the drag never saves', () => plant('app-setup.js', 'if (keep && d.v !== d.start) _rrMenuSave(d.v);', 'if (false) _rrMenuSave(d.v);', 'P1')],
  P2: ['no widest limit', () => plant('app-setup.js', 'var w = Math.round(Math.min(raw, lim.widest));', 'var w = Math.round(raw);', 'P2')],
  P3: ['no snap at the words', () => plant('app-setup.js', "  if (raw < lim.words) return raw < (lim.words + RR_MENU_WIDTH.slim) / 2 ? 'slim' : String(lim.words);\n", '', 'P3')],
  P4: ['icons-only words not hidden', () => plant('app.css', '  font-size: 0 !important; gap: 0 !important; flex-direction: column;', '  gap: 0 !important; flex-direction: column;', 'P4')],
  P5: ['the tip does not name the page', () => plant('tutorial.js', "      if (_nm) text = '<b>'", "      if (false) text = '<b>'", 'P5')],
  P6: ['no double-click reset', () => plant('app-setup.js', "  edge.addEventListener('dblclick', function () { _rrMenuSave(''); });\n", '', 'P6')],
  P7: ['the arrow keys save nothing', () => plant('app-setup.js', "    _rrMenuSave(Math.abs(w - _rrMenuUsual()) <= C.snapUsual && w >= lim.words ? '' : String(w));\n", '', 'P7')],
  P8: ['the page is never told', () => plant('app-setup.js', "    try { window.dispatchEvent(new Event('resize')); } catch (e) {}", '', 'P8')],
  P9: ['a tablet not guarded', () => plant('app-setup.js', "return !!nav && !document.documentElement.classList.contains('rr-menu-fold') && ", 'return !!nav && ', 'P9')],
  P10: ['a text size change not heard', () => plant('a11y.js', "      if (typeof window.rrMenuWidthRefit === 'function') window.rrMenuWidthRefit();\n", '', 'P10')],
  P11: ['a synced width not painted', () => plant('app-auth.js', "      try { if (typeof updateUserUI === 'function') updateUserUI(); } catch (e) {}\n      try { if (typeof rrPaintGreeting", "      try { if (typeof rrPaintGreeting", 'P11')],
  P12: ['no Escape', () => plant('app-setup.js', "  function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(false); } }", '  function onKey(e) {}', 'P12')],
  P13: ['no third-of-the-window limit', () => plant('app-setup.js', 'Math.min(C.widest, Math.floor(window.innerWidth * C.widestShare))', 'C.widest', 'P13')],
  P14: ['a phone not guarded', () => { const o = plant('app-setup.js', " && getComputedStyle(nav).display !== 'none';", ';', 'P14'); const s2 = o['app-setup.js'].replace('  if (beside && !_rrMenuShown(nav)) return;\n', ''); if (s2 === o['app-setup.js']) throw new Error('planted P14: the line moved; update this test'); return { 'app-setup.js': s2 }; }],
  P15: ['the words measured short', () => plant('app-setup.js', 'need = Math.max(need, c.getBoundingClientRect().width + pad);', 'need = Math.max(need, c.getBoundingClientRect().width);', 'P15')],
  P16: ['a window resize does not refit', () => plant('app-setup.js', '    try { _rrMenuOnResize(); } catch (e) {}   // menuwidth: the menu fits the new window (a third at most)\n', '', 'P16')],
  P17: ['the edge never built', () => plant('app-setup.js', '  nav.parentNode.insertBefore(edge, nav.nextSibling);\n', '', 'P17')],
  P18: ['the saved width never read', () => plant('app-setup.js', "rrRecordingMode()) ? '' : _rrMenuSaved(); }", "rrRecordingMode()) ? '' : ''; }", 'P18')],
  P19: ['a click with no movement saves', () => plant('app-setup.js', '    if (d.v === null) return;   // no real movement', '    if (false) return;   // no real movement', 'P19')],
  P20: ['the edge does not report its width', () => plant('app-setup.js', "      edge.setAttribute('aria-valuenow', String(now));\n", '', 'P20')],
  P21: ['the menu appearing is not watched', () => plant('app-setup.js', '      if (has && !_rrMenuHadSize) { _rrMenuWords = null; rrMenuWidthApply(); }', '', 'P21')],
  P34: ['the owners switch ignored', () => plant('app-setup.js', "  if (typeof rrMenuWidthOn !== 'function' || !rrMenuWidthOn()) return false;", '', 'P34')],
  P35: ['recording mode ignored', () => plant('config.js', "      if (typeof rrRecordingMode === 'function' && rrRecordingMode()) return false;   // recording mode hides the owner tools\n", '', 'P35')],
  P36: ['no repaint for the person signed in', () => plant('app-setup.js', '  try { rrMenuWidthApply(); } catch (e) {}\n}', '}', 'P36')],
  P37: ['"all" does not open it', () => plant('config.js', "  if (who === 'all') return true;\n", '', 'P37')],
  P38: ['still owners only', () => plant('config.js', "  who: 'all',", "  who: 'owners',", 'P38')],
  P39: ['his own width in a help video', () => plant('app-setup.js', "v = (typeof rrRecordingMode === 'function' && rrRecordingMode()) ? '' : _rrMenuSaved(); }", "v = _rrMenuSaved(); }", 'P39')],
  P33: ['the page not told when the app first shows', () => plant('app-setup.js', '  if (painted !== _rrMenuPainted && !_rrMenuDrag) _rrMenuTellPage();', "  if (_rrMenuPainted !== '' && painted !== _rrMenuPainted && !_rrMenuDrag) _rrMenuTellPage();", 'P33')],
  P22: ['a row added later is not watched', () => plant('app-setup.js', '  try { _rrMenuMO = new MutationObserver(rrMenuWidthRefit); _rrMenuMO.observe(nav, { childList: true, characterData: true, subtree: true }); } catch (e) {}\n', '', 'P22')],
  P23: ['a symbol icon shrinks to nothing', () => plant('app.css', '.sidebar.rr-menu-slim .nav-section > button:not(.rr-menu-measure) > span:not(.nav-badge) { font-size: 0.92rem !important; }', '', 'P23')],
  P24: ['the count sits on the icon', () => plant('app.css', '  font-size: 0 !important; gap: 0 !important; flex-direction: column; align-items: center;', '  font-size: 0 !important; gap: 0 !important;', 'P24')],
  P25: ['the drag takes the keyboard\'s place', () => plant('app-setup.js', "    document.body.classList.add('rr-menu-dragging');\n", "    edge.focus(); document.body.classList.add('rr-menu-dragging');\n", 'P25')],
  P26: ['a lost window leaves the drag running', () => plant('app-setup.js', '    window.addEventListener(\'blur\', onBlur);            // the window lost', '    // the window lost', 'P26')],
  P27: ['a lost button-up leaves the drag running', () => plant('app-setup.js', '    if (!(e.buttons & 1)) { end(true); return; }', '    ', 'P27')],
  P28: ['the tour rings bare icons', () => plant('tutorial.js', "  try { if (typeof rrMenuShowWords === 'function') rrMenuShowWords(!!(el && el.closest && el.closest('.sidebar'))); } catch (e) {}\n", '', 'P28')],
  P29: ['near the usual width is pinned as a number', () => plant('app-setup.js', "  return Math.abs(w - _rrMenuUsual()) <= RR_MENU_WIDTH.snapUsual ? '' : String(w);", '  return String(w);', 'P29')],
  P30: ['a wobble during a click is a drag', () => plant('app-setup.js', '    if (d.v === null && Math.abs(dx) < C.deadZone) return;', '    ', 'P30')],
  P31: ['no Home / End keys', () => plant('app-setup.js', "    if (k === 'Home') { _rrMenuSave('slim'); return; }\n    if (k === 'End') w = lim.widest;\n    else if", '    if', 'P31')],
  P32: ['no words for a screen reader', () => plant('app-setup.js', "      edge.setAttribute('aria-valuetext', ", "      void (", 'P32')],
};
const TYPES = { js: 'application/javascript', css: 'text/css' };

// ── the computer: the real app, a collection of 120 (My Collection pages) ──
async function bootComputer(browser, planted) {
  const pg = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    const clean = u.split('?')[0];
    const name = Object.keys(planted || {}).find(k => clean.endsWith('/' + k));
    if (name) return r.fulfill({ body: planted[name], contentType: TYPES[name.split('.').pop()] });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(800);
  await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await setup(pg);
  return { pg, errs };
}
async function setup(pg, quiet) {
  // quiet: touch nothing inside the menu (T18 — so only the menu APPEARING can make it measure again)
  await pg.evaluate((quiet) => {
    const num = i => 'N' + String(i).padStart(3, '0');
    state.masterData = [];
    for (let i = 1; i <= 120; i++) state.masterData.push({ itemNum: num(i), variation: '', itemType: 'Boxcar', _era: 'atlas', _tab: 'Atlas HO', description: 'Boxcar ' + i, roadName: 'Road ' + i });
    _rebuildMasterIndex();
    state.personalData = {};
    for (let i = 1; i <= 120; i++) {
      const inv = 'INV-' + String(i).padStart(3, '0');
      state.personalData[inv] = { owned: true, itemNum: num(i), variation: '', era: 'atlas', manufacturer: 'Atlas', inventoryId: inv, row: i + 2 };
    }
    state.wantData = {}; state.upgradeData = {}; state.forSaleData = {}; state.soldData = {}; state.isData = {};
    state.personalSheetId = 'SHEET'; state.pageSize = 50; _currentEra = 'all';
    window.buildDashboard = () => {}; window.showToast = function () {};
    // no account push ever fires mid-walk (it is batched 1.5 s later and would run a sync in the middle of another walk)
    window.rrPrefsQueuePush = function () {};
    // signed in as an OWNER (the address is read from the app, never typed here); the switch is 'all' since
    // 2026-12-01 (menuall), so every walk but 'owner' runs as it would for any member
    state.user = { name: 'Tester', email: RR_OWNER_EMAILS[0] };
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    if (!quiet && typeof tutShowHelpBtn === 'function') tutShowHelpBtn();
    var b = document.getElementById('nav-owned'); if (!quiet && b && b.textContent !== '120') b.textContent = '120';
    showPage('browse'); filterOwned();
    window.__nav = () => document.querySelector('.sidebar');
    window.__C = RR_MENU_WIDTH;
    window.__usual = () => Math.round(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w')));
    window.__w = () => Math.round(parseFloat(getComputedStyle(window.__nav()).width));
    window.__slim = () => window.__nav().classList.contains('rr-menu-slim');
    window.__mainW = () => document.getElementById('main-content').clientWidth;
    window.__saved = () => localStorage.getItem('rr_menu_w');
    window.__set = v => { localStorage.setItem('rr_menu_w', v); rrMenuWidthApply(); };
    window.__wait = ms => new Promise(r => setTimeout(r, ms));
    window.__frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30))));
    // every row that shows: inside the menu, nothing cut off or wrapped
    window.__cut = () => {
      const nav = window.__nav(), nr = nav.getBoundingClientRect(), bad = [];
      nav.querySelectorAll('.nav-section > *').forEach(row => {
        if (getComputedStyle(row).display === 'none') return;
        const r = row.getBoundingClientRect(), nm = row.id || row.textContent.trim().slice(0, 18);
        if (row.tagName === 'BUTTON' && row.scrollWidth > row.clientWidth + 1) bad.push('wide:' + nm);
        const tops = new Set();
        row.childNodes.forEach(n => { if (n.nodeType !== 3 || !n.nodeValue.trim()) return; const rg = document.createRange(); rg.selectNodeContents(n); [...rg.getClientRects()].forEach(q => { if (q.width > 1) tops.add(Math.round(q.top)); }); });
        if (tops.size > 1) bad.push('wrapped:' + nm);
        if (r.right > nr.right + 0.5 || r.left < nr.left - 0.5) bad.push('out:' + nm);
      });
      const lab = document.getElementById('tut-help-label');
      if (lab && getComputedStyle(lab).display !== 'none' && lab.getBoundingClientRect().right > nr.right - 1) bad.push('help label');
      return bad;
    };
    // A walk that proves ONE path repaints the menu pauses the menu's other watchers (a row,
    // a count or a font arriving late — slow under load), so they cannot do that path's job
    // and hide a planted offender. The paths themselves are untouched.
    window.__quiet = on => {
      const opts = { childList: true, characterData: true, subtree: true };
      try { if (on) { if (window._rrMenuMO) window._rrMenuMO.disconnect(); document.fonts.removeEventListener('loadingdone', rrMenuWidthRefit); }
            else { if (window._rrMenuMO) window._rrMenuMO.observe(window.__nav(), opts); document.fonts.addEventListener('loadingdone', rrMenuWidthRefit); } } catch (e) {}
    };
    if (quiet) window.__quiet(true);
    window.__resizes = 0;
    if (!window.__resizeHooked) { window.__resizeHooked = 1; window.addEventListener('resize', () => { window.__resizes++; }); }
    if (!quiet) updateUserUI();   // quiet (T18): only the menu APPEARING may paint it
  }, !!quiet);
  await pg.waitForTimeout(150);
}
async function edgeAt(pg) {
  return pg.evaluate(() => { const r = document.getElementById('rr-menu-edge').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 260 }; });
}
async function drag(pg, dx, keepDown) {
  const e = await edgeAt(pg);
  await pg.mouse.move(e.x, e.y);
  await pg.mouse.down();
  await pg.mouse.move(e.x + dx / 2, e.y, { steps: 4 });
  await pg.mouse.move(e.x + dx, e.y, { steps: 4 });
  if (!keepDown) await pg.mouse.up();
  await pg.evaluate(() => window.__frames());
}
const reset = pg => pg.evaluate(async () => { window.__set(''); await window.__frames(); });
const VIS = `(el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4; }`;

// ── the walks (each claim's own, so a planted run walks only what it needs) ──
const WALKS = {
  async drag(pg, r) {
    await reset(pg);
    r.t1 = await pg.evaluate(() => { const ed = document.getElementById('rr-menu-edge'); if (!ed) return { has: false };
      const nr = window.__nav().getBoundingClientRect(), er = ed.getBoundingClientRect();
      return { has: true, hidden: ed.hidden, role: ed.getAttribute('role'), off: Math.abs((er.left + er.width / 2) - nr.right) }; });
    if (!r.t1.has) return;
    const b = await pg.evaluate(() => ({ w: window.__w(), m: window.__mainW() }));
    await drag(pg, 80);
    r.t2 = await pg.evaluate((b) => ({ b, w: window.__w(), m: window.__mainW(), saved: window.__saved(), at: Number(localStorage.getItem('rr_menu_w__at') || 0), now: Date.now() }), b);
    r.t17 = await pg.evaluate(() => { const ed = document.getElementById('rr-menu-edge'); return { now: ed.getAttribute('aria-valuenow'), max: ed.getAttribute('aria-valuemax'), w: window.__w(), widest: Math.min(window.__C.widest, Math.floor(innerWidth * window.__C.widestShare)) }; });
    // T22 the drag does not take the keyboard's place: an arrow key afterwards changes nothing
    r.t22 = await pg.evaluate(() => ({ active: document.activeElement && document.activeElement.id, saved: window.__saved() }));
    await pg.mouse.move(700, 450); await pg.keyboard.press('ArrowLeft'); await pg.keyboard.press('Enter');
    r.t22.after = await pg.evaluate(() => window.__saved());
    await drag(pg, 400);
    r.t3 = await pg.evaluate(() => ({ w: window.__w(), saved: window.__saved(), widest: Math.min(window.__C.widest, Math.floor(innerWidth * window.__C.widestShare)) }));
    // T13 a click, no movement
    const before = await pg.evaluate(() => { window.__resizes = 0; return { saved: window.__saved(), at: localStorage.getItem('rr_menu_w__at') }; });
    const ee = await edgeAt(pg); await pg.mouse.click(ee.x, ee.y); await pg.evaluate(() => window.__frames());
    r.t13 = await pg.evaluate((before) => ({ before, after: window.__saved(), at: localStorage.getItem('rr_menu_w__at'), resizes: window.__resizes }), before);
    // T13b a 2 px wobble during a click (from a chosen width) saves nothing
    await pg.evaluate(async () => { window.__set('320'); await window.__frames(); });
    const e2 = await edgeAt(pg);
    await pg.mouse.move(e2.x, e2.y); await pg.mouse.down(); await pg.mouse.move(e2.x + 2, e2.y, { steps: 2 }); await pg.mouse.up();
    await pg.evaluate(() => window.__frames());
    r.t13b = await pg.evaluate(() => ({ w: window.__w(), saved: window.__saved() }));
    // T27 dragged to within a few px of the usual width: it IS the usual width ('')
    await reset(pg);
    await drag(pg, 4);
    r.t27 = await pg.evaluate(() => ({ w: window.__w(), usual: window.__usual(), saved: window.__saved() }));
  },
  async third(pg, r) {
    // Only the window resize may refit here: the menu's own watcher (a row or count arriving
    // late under load) is paused for this walk, so it cannot do the resize hook's job for it.
    await pg.evaluate(() => { window.__quiet(true); window.__set(String(window.__C.widest)); });
    await pg.setViewportSize({ width: 1050, height: 900 }); await pg.waitForTimeout(250);
    r.t3b = await pg.evaluate(() => ({ w: window.__w(), want: Math.floor(innerWidth * window.__C.widestShare), widest: window.__C.widest }));
    await pg.setViewportSize({ width: 1400, height: 900 }); await pg.waitForTimeout(250);
    await pg.evaluate(() => window.__quiet(false));
    await reset(pg);
  },
  async snap(pg, r) {
    await reset(pg);
    await drag(pg, -60);
    r.t4 = await pg.evaluate(() => ({ w: window.__w(), usual: window.__usual(), slim: window.__slim(), cut: window.__cut(), saved: window.__saved() }));
    await drag(pg, -150);
    r.t5 = await pg.evaluate((VIS) => {
      const vis = eval(VIS);
      const nav = window.__nav(), rows = [...nav.querySelectorAll('.nav-section > *')].filter(x => getComputedStyle(x).display !== 'none');
      const unclick = rows.filter(x => { const q = x.getBoundingClientRect(); const hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !(hit && x.contains(hit)); }).map(x => x.id || x.textContent.trim().slice(0, 14));
      const noIcon = rows.filter(x => !vis(x.querySelector(':scope > svg, :scope > img, :scope > span:not(.nav-badge)'))).map(x => x.id || x.textContent.trim().slice(0, 14));
      return { w: window.__w(), slimW: window.__C.slim, slim: window.__slim(), cut: window.__cut(), unclick, noIcon, saved: window.__saved() };
    }, VIS);
    const dash = await pg.evaluate(() => { const b = [...window.__nav().querySelectorAll('.nav-item')].find(x => /Dashboard/.test(x.textContent)).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
    await pg.mouse.click(dash.x, dash.y); await pg.waitForTimeout(150);
    r.t5.dash = await pg.evaluate(() => { const p = document.getElementById('page-dashboard'); return !!(p && p.classList.contains('active')); });
    await pg.evaluate(() => { showPage('browse'); filterOwned(); });
  },
  // T20 / T21 icons only: an icon drawn as a symbol (Report a problem, Yardmaster) shows;
  // a big count sits below its icon, never on it
  async icons(pg, r) {
    await pg.evaluate(async () => { window.__set('slim'); await window.__frames(); });
    r.t20 = await pg.evaluate(async (VIS) => {
      const vis = eval(VIS);
      const sec = window.__nav().querySelector('#refresh-btn').parentElement;
      const b = document.createElement('button'); b.className = 'nav-item'; b.id = 't-sym';
      b.innerHTML = '<span style="width:17px;display:inline-block;text-align:center;flex-shrink:0">⚠</span>Report a problem';
      sec.appendChild(b); await window.__frames();
      const out = { vis: vis(b.querySelector('span')), h: Math.round(b.getBoundingClientRect().height) };
      b.remove(); await window.__frames();
      return out;
    }, VIS);
    r.t21 = await pg.evaluate(async () => {
      const bd = document.getElementById('nav-owned'); bd.textContent = '12,345'; await window.__frames();
      const row = bd.closest('button'), ic = row.querySelector('svg').getBoundingClientRect(), br = bd.getBoundingClientRect(), rr = row.getBoundingClientRect();
      const out = { overlap: !(br.top >= ic.bottom - 0.5 || br.bottom <= ic.top + 0.5 || br.left >= ic.right - 0.5 || br.right <= ic.left + 0.5),
        inside: br.left >= rr.left - 0.5 && br.right <= rr.right + 0.5 && br.top >= rr.top - 0.5 && br.bottom <= rr.bottom + 0.5, vis: br.width > 0 && br.height > 0 };
      bd.textContent = '120'; await window.__frames();
      return out;
    });
    await reset(pg);
  },
  async tip(pg, r) {
    await pg.evaluate(async () => { window.__set('slim'); await window.__frames(); });
    const at = name => pg.evaluate(name => { const b = [...window.__nav().querySelectorAll('.nav-section > button')].find(x => x.textContent.indexOf(name) >= 0).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, name);
    const tipText = async () => { try { await pg.waitForSelector('#conductor-tip', { timeout: 4000 }); } catch (e) { return null; } return pg.evaluate(() => document.getElementById('conductor-tip').textContent); };
    let p = await at('My Collection'); await pg.mouse.move(p.x, p.y);
    r.t6 = { coll: await tipText() };
    await pg.mouse.move(700, 450); await pg.waitForTimeout(100);
    p = await at('Contact'); await pg.mouse.move(p.x, p.y);
    r.t6.contact = await tipText();
    await pg.mouse.move(700, 450); await pg.waitForTimeout(100);
    await reset(pg);
  },
  async dbl(pg, r) {
    await pg.evaluate(async () => { window.__set('slim'); await window.__frames(); });
    const e = await edgeAt(pg); await pg.mouse.dblclick(e.x, e.y); await pg.evaluate(() => window.__frames());
    r.t7 = await pg.evaluate(() => ({ w: window.__w(), usual: window.__usual(), saved: window.__saved(), slim: window.__slim(), inline: window.__nav().style.getPropertyValue('--sidebar-w') }));
  },
  async keys(pg, r) {
    await reset(pg);
    await pg.evaluate(() => document.getElementById('rr-menu-edge').focus());
    const st = () => pg.evaluate(() => (window.__slim() ? 'slim' : window.__w()) + '|' + window.__saved());
    const seq = [];
    await pg.keyboard.press('ArrowRight'); seq.push(await st());
    await pg.keyboard.press('ArrowLeft'); seq.push(await st());
    for (let i = 0; i < 10; i++) { await pg.keyboard.press('ArrowLeft'); const s = await st(); seq.push(s); if (s.startsWith('slim')) break; }
    await pg.keyboard.press('ArrowRight'); seq.push(await st());
    await pg.keyboard.press('Enter'); seq.push(await st());
    r.t8 = { seq, usual: await pg.evaluate(() => window.__usual()), step: await pg.evaluate(() => window.__C.step) };
    // T26 Home = icons only, End = the widest
    await pg.keyboard.press('Home'); const home = await st();
    await pg.keyboard.press('End'); const end = await st();
    r.t26 = { home, end, widest: await pg.evaluate(() => Math.min(window.__C.widest, Math.floor(innerWidth * window.__C.widestShare))) };
    // T25 what a screen reader is told
    const vt = () => pg.evaluate(() => document.getElementById('rr-menu-edge').getAttribute('aria-valuetext'));
    await pg.keyboard.press('Home'); const vSlim = await vt();
    await pg.keyboard.press('Enter'); const vUsual = await vt();
    r.t25 = { vSlim, vUsual, C: await pg.evaluate(() => ({ s: window.__C.valueSlim, u: window.__C.valueUsual })) };
    await pg.evaluate(() => document.activeElement && document.activeElement.blur());
  },
  async escape(pg, r) {
    await reset(pg);
    await drag(pg, 100, true);
    const mid = await pg.evaluate(() => window.__w());
    await pg.keyboard.press('Escape'); await pg.mouse.up(); await pg.evaluate(() => window.__frames());
    r.t16 = await pg.evaluate((mid) => ({ mid, w: window.__w(), usual: window.__usual(), saved: window.__saved() }), mid);
  },
  // T23 the window lost mid-drag (Alt+Tab) / T23b the button-up lost: the drag ends
  async stuck(pg, r) {
    await reset(pg);
    await drag(pg, 100, true);
    await pg.evaluate(async () => { window.dispatchEvent(new Event('blur')); await window.__frames(); });
    r.t23 = await pg.evaluate(() => ({ dragging: document.body.classList.contains('rr-menu-dragging'), w: window.__w(), usual: window.__usual(), saved: window.__saved() }));
    await pg.mouse.up(); await reset(pg);
    await drag(pg, 100, true);
    r.t23b = await pg.evaluate(async () => {
      const ed = document.getElementById('rr-menu-edge'), q = ed.getBoundingClientRect();
      ed.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, buttons: 0, clientX: q.left + 200, clientY: q.top + 260, pointerId: 1 }));
      await window.__frames();
      return { dragging: document.body.classList.contains('rr-menu-dragging') };
    });
    await pg.mouse.up(); await reset(pg);
  },
  async pin(pg, r) {
    await reset(pg);
    const line = () => pg.evaluate(() => {
      const pin = document.getElementById('rr-pin-titles'), wrap = document.querySelector('#page-browse .browse-table-wrap');
      if (!pin) return { shown: false, off: 99, edge: 99 };
      const real = [...wrap.querySelectorAll('thead th')], copy = [...pin.querySelectorAll('th')];
      return { shown: pin.style.display === 'block', off: Math.max.apply(null, real.map((th, i) => copy[i] ? Math.abs(th.getBoundingClientRect().left - copy[i].getBoundingClientRect().left) : 99)),
        edge: Math.abs(pin.getBoundingClientRect().left - wrap.getBoundingClientRect().left) };
    });
    await pg.evaluate(async () => { const mc = document.getElementById('main-content'); mc.scrollTop = 1500; mc.dispatchEvent(new Event('scroll')); await window.__wait(150); });
    const before = await line();
    await drag(pg, 100); await pg.waitForTimeout(250);
    const wide = await line();
    await pg.evaluate(async () => { window.__set('slim'); await window.__wait(300); });
    const slim = await line();
    r.t11 = { before, wide, slim };
    await pg.evaluate(async () => { const mc = document.getElementById('main-content'); mc.scrollTop = 0; mc.dispatchEvent(new Event('scroll')); await window.__wait(80); });
    await reset(pg);
  },
  async font(pg, r) {
    await reset(pg);
    await drag(pg, -60);   // words-tight
    const tight = await pg.evaluate(() => { window.__quiet(true); return window.__w(); });   // only the text-size path may refit
    await pg.evaluate(async () => { setFontScale('extra-large'); await window.__frames(); await window.__frames(); });
    const big = await pg.evaluate(() => ({ w: window.__w(), cut: window.__cut() }));
    await pg.evaluate(async () => { setFontScale('normal'); await window.__frames(); await window.__frames(); });
    const back = await pg.evaluate(() => window.__w());
    r.t14 = { tight, big, back };
    await pg.evaluate(() => window.__quiet(false));
    await reset(pg);
  },
  // T19 a row added later, and a count that grows, in a words-tight menu
  async later(pg, r) {
    await reset(pg);
    await drag(pg, -60);
    const tight = await pg.evaluate(() => window.__w());
    r.t19 = await pg.evaluate(async (tight) => {
      const sec = window.__nav().querySelector('#refresh-btn').parentElement;
      const b = document.createElement('button'); b.className = 'nav-item'; b.id = 't-long';
      b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24"></svg>A much longer menu row label';
      sec.appendChild(b); await window.__frames(); await window.__frames();
      const row = { tight, w: window.__w(), cut: window.__cut() };
      b.remove(); await window.__frames(); await window.__frames();
      const bd = document.getElementById('nav-owned'); bd.textContent = '1,234,567,890'; await window.__frames(); await window.__frames();
      const count = { w: window.__w(), cut: window.__cut() };
      bd.textContent = '120'; await window.__frames(); await window.__frames();
      return { row, count, after: window.__w() };
    }, tight);
    await reset(pg);
  },
  async tour(pg, r) {
    await pg.evaluate(async () => { window.__set('slim'); await window.__frames(); });
    r.t24 = await pg.evaluate(async () => {
      const item = [...window.__nav().querySelectorAll('.nav-item')].find(x => /My Collection/.test(x.textContent));
      _gtMenuFor(item); await window.__frames();
      const during = { slim: window.__slim(), cut: window.__cut(), saved: window.__saved() };
      _gtMenuFor(null); await window.__frames();
      return { during, after: { slim: window.__slim(), saved: window.__saved() } };
    });
    await reset(pg);
  },
  async sync(pg, r) {
    await reset(pg);
    await pg.evaluate(async () => {
      window.__quiet(true);   // only the settings-arrived path may repaint
      window.__realSync = window.rrPrefsSync;
      window.rrPrefsSync = function () { localStorage.setItem('rr_menu_w', 'slim'); return Promise.resolve(true); };
      _rrPullAccountPrefs(); await window.__wait(250);
    });
    r.t15 = await pg.evaluate(() => ({ slim: window.__slim(), w: window.__w(), slimW: window.__C.slim }));
    await pg.evaluate(() => { window.rrPrefsSync = window.__realSync; window.__quiet(false); });   // the stub never outlives its walk
    await reset(pg);
  },
  // T28 the switch (owners only for now): a member who is not an owner keeps the menu exactly as
  // before — no edge, no icons only, no saved width, the usual width even at Extra Large text ·
  // T28b an owner in recording mode the same · T28c 'all' opens it · T29 an owner signing in
  // after the menu was built gets the edge (the menu repaints for the person signed in)
  async owner(pg, r) {
    const look = () => pg.evaluate(() => { const ed = document.getElementById('rr-menu-edge'), nav = window.__nav();
      return { edge: !!ed && !ed.hidden && getComputedStyle(ed).display !== 'none', slim: nav.classList.contains('rr-menu-slim'), inline: nav.style.getPropertyValue('--sidebar-w'), w: window.__w(), usual: window.__usual() }; });
    // T30 first, with the switch exactly as shipped: a member who is not an owner gets the edge
    await pg.evaluate(async () => { window.__quiet(true); window.__whoShipped = RR_MENU_WIDTH.who; localStorage.setItem('rr_menu_w', '320'); state.user = { name: 'Tester', email: 'tester@example.test' }; updateUserUI(); await window.__frames(); });
    const shipped = await look();
    // T30b as shipped, recording mode (Brad's help videos): the edge, but the USUAL width — never his own saved one
    await pg.evaluate(async () => { rrSetRecordingMode(true); rrMenuWidthApply(); await window.__frames(); });
    const shippedRec = await look();
    // T30c as shipped, signed out behind the sign-in screen: no edge
    await pg.evaluate(async () => { rrSetRecordingMode(false); state.user = null; var au = document.getElementById('auth-screen'); if (au) au.style.display = ''; document.getElementById('app').classList.remove('active'); rrMenuWidthApply(); await window.__frames(); });
    const shippedOut = await pg.evaluate(() => { const ed = document.getElementById('rr-menu-edge'); return { edge: !!ed && !ed.hidden && !!ed.offsetParent && ed.getBoundingClientRect().width > 0 }; });   // what a person could see or grab
    await pg.evaluate(async () => { var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none'; document.getElementById('app').classList.add('active'); await window.__frames(); });
    // the rest of this walk proves the 'owners' setting still works, so it sets it itself
    await pg.evaluate(async () => { RR_MENU_WIDTH.who = 'owners'; localStorage.setItem('rr_menu_w', 'slim'); state.user = { name: 'Tester', email: 'tester@example.test' }; updateUserUI(); await window.__frames(); });
    const member = await look();
    await pg.evaluate(async () => { localStorage.setItem('rr_menu_w', '320'); setFontScale('extra-large'); await window.__frames(); await window.__frames(); });
    const memberBig = await look();
    await pg.evaluate(async () => { setFontScale('normal'); state.user = { name: 'Tester', email: RR_OWNER_EMAILS[0] }; rrSetRecordingMode(true); rrMenuWidthApply(); await window.__frames(); });
    const recording = await look();
    await pg.evaluate(async () => { rrSetRecordingMode(false); state.user = { name: 'Tester', email: 'tester@example.test' }; RR_MENU_WIDTH.who = 'all'; localStorage.setItem('rr_menu_w', '320'); rrMenuWidthApply(); await window.__frames(); });
    const all = await look();
    await pg.evaluate(async () => { RR_MENU_WIDTH.who = 'owners'; state.user = null; rrMenuWidthApply(); await window.__frames(); });
    const nobody = await look();
    await pg.evaluate(async () => { state.user = { name: 'Tester', email: RR_OWNER_EMAILS[0] }; updateUserUI(); await window.__frames(); });
    const signedIn = await look();
    r.t28 = { member, memberBig, recording, all, nobody, signedIn, shipped, shippedRec, shippedOut };
    await pg.evaluate(() => { RR_MENU_WIDTH.who = window.__whoShipped; window.__quiet(false); });
    await reset(pg);
  },
  // T9 a reload paints the saved width · T18 a words-tight width saved at Normal text, then
  // Extra Large and a reload: the menu is built behind the sign-in screen (no size), and
  // still fits its words once the app shows
  async reload(pg, r) {
    await reset(pg);
    await drag(pg, -60);
    const tight = await pg.evaluate(() => window.__w());
    await pg.evaluate(() => localStorage.setItem('lv_font_scale', 'extra-large'));
    await pg.reload({ waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(800);
    await setup(pg, true); await pg.evaluate(async () => { await window.__frames(); await window.__frames(); });
    r.t18 = await pg.evaluate((tight) => ({ tight, w: window.__w(), cut: window.__cut(), saved: window.__saved(), resizes: window.__resizes }), tight);
    await pg.evaluate(async () => { setFontScale('normal'); window.__set('320'); await window.__frames(); });
    await pg.reload({ waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(800);
    await setup(pg);
    r.t9 = await pg.evaluate(() => window.__w());
  },
};
async function computer(browser, planted, walks) {
  const { pg, errs } = await bootComputer(browser, planted);
  const r = {};
  try { for (const w of walks) await WALKS[w](pg, r); }
  catch (e) { r.walkErr = e.message.slice(0, 200); }
  r.errs = errs;
  await pg.close();
  return r;
}
// ── a tablet (folded menu) and a phone ──
async function devices(browser, plants) {
  const out = {};
  for (const size of ['ipadSide', 'phone']) {
    const { ctx, pg, errs } = await L.world(browser, size, plants ? { files: plants } : null);
    out[size] = await pg.evaluate(async () => {
      state.user = { name: 'Tester', email: RR_OWNER_EMAILS[0] };   // an owner: the switch is on, so only the device guards can say no
      const res = {}, nav = document.querySelector('.sidebar');
      for (const v of ['slim', '320']) {
        localStorage.setItem('rr_menu_w', v); rrMenuWidthApply(); window.dispatchEvent(new Event('resize')); await new Promise(r => setTimeout(r, 150));
        const ed = document.getElementById('rr-menu-edge'), html = document.documentElement;
        res[v] = { edge: !!ed && !ed.hidden && getComputedStyle(ed).display !== 'none', slim: nav.classList.contains('rr-menu-slim'), inline: nav.style.getPropertyValue('--sidebar-w'), fold: html.classList.contains('rr-menu-fold') };
      }
      res.usual = Math.round(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w')));
      if (document.documentElement.classList.contains('rr-menu-fold')) { rrMenuOpen(); await new Promise(r => setTimeout(r, 300)); res.openW = Math.round(parseFloat(getComputedStyle(nav).width)); rrMenuClose(); }
      return res;
    });
    out[size].errs = errs;
    await ctx.close();
  }
  return out;
}
// ── a list that fits only as cards, then the menu goes icons only ──
L.SIZES.menuw = { opt: { viewport: { width: 1150, height: 800 } }, cards: true, fold: false };
async function cards(browser, plants) {
  const { ctx, pg, errs } = await L.world(browser, 'menuw', plants ? { files: plants } : null);
  await pg.evaluate(() => { state.user = { name: 'Tester', email: RR_OWNER_EMAILS[0] }; rrMenuWidthApply(); });
  const out = { before: (await L.show(pg, 'upgrade')).table };
  await pg.evaluate(() => document.getElementById('rr-menu-edge').focus());
  await pg.keyboard.press('Home');
  await pg.waitForTimeout(600);
  out.slim = (await pg.evaluate(eval(L.MEASURE), 'upgrade')).table;
  await pg.keyboard.press('Enter'); await pg.waitForTimeout(600);
  out.back = (await pg.evaluate(eval(L.MEASURE), 'upgrade')).table;
  out.errs = errs;
  await ctx.close();
  return out;
}

// ── the checks, as functions of the measurements (a planted run reuses them) ──
const CHECK = {
  t1: r => !!(r.t1 && r.t1.has && !r.t1.hidden && r.t1.role === 'separator' && r.t1.off <= 5),
  t2: r => !!(r.t2 && r.t2.w === r.t2.b.w + 80 && Math.abs((r.t2.b.m - r.t2.m) - 80) <= 1 && r.t2.saved === String(r.t2.w) && r.t2.at > r.t2.now - 60000),
  t3: r => !!(r.t3 && r.t3.w === r.t3.widest && r.t3.saved === String(r.t3.widest)),
  t3b: r => !!(r.t3b && r.t3b.w === r.t3b.want && r.t3b.w < r.t3b.widest),
  t4: r => !!(r.t4 && !r.t4.slim && r.t4.w < r.t4.usual && r.t4.w > 150 && r.t4.cut.length === 0 && r.t4.saved === String(r.t4.w)),
  t5: r => !!(r.t5 && r.t5.slim && r.t5.w === r.t5.slimW && r.t5.cut.length === 0 && r.t5.unclick.length === 0 && r.t5.noIcon.length === 0 && r.t5.saved === 'slim' && r.t5.dash),
  t6: r => !!(r.t6 && /My Collection/.test(r.t6.coll || '') && /inventory list/.test(r.t6.coll || '') && /Contact/.test(r.t6.contact || '')),
  t7: r => !!(r.t7 && r.t7.w === r.t7.usual && r.t7.saved === '' && !r.t7.slim && r.t7.inline === ''),
  t8: (r, words) => {
    if (!r.t8) return false;
    const s = r.t8.seq, U = r.t8.usual, S = r.t8.step;
    if (s.length < 5 || !words) return false;
    const slimAt = s.findIndex(x => x === 'slim|slim');
    return s[0] === (U + S) + '|' + (U + S) && s[1] === U + '|' && slimAt > 2 && s[slimAt - 1] === words + '|' + words
      && s[s.length - 2] === words + '|' + words && s[s.length - 1] === U + '|';
  },
  t9: r => r.t9 === 320,
  t11: r => !!(r.t11 && r.t11.before.shown && r.t11.wide.shown && r.t11.slim.shown && r.t11.wide.off <= 2 && r.t11.slim.off <= 2 && r.t11.wide.edge <= 2 && r.t11.slim.edge <= 2),
  t13: r => !!(r.t13 && r.t13.after === r.t13.before.saved && r.t13.at === r.t13.before.at && r.t13.resizes === 0),
  t13b: r => !!(r.t13b && r.t13b.w === 320 && r.t13b.saved === '320'),
  t14: r => !!(r.t14 && r.t14.big.w > r.t14.tight && r.t14.big.cut.length === 0 && r.t14.back === r.t14.tight),
  t15: r => !!(r.t15 && r.t15.slim && r.t15.w === r.t15.slimW),
  t16: r => !!(r.t16 && r.t16.mid === r.t16.usual + 100 && r.t16.w === r.t16.usual && r.t16.saved === ''),
  t17: r => !!(r.t17 && r.t17.now === String(r.t17.w) && r.t17.max === String(r.t17.widest)),
  t18: r => !!(r.t18 && r.t18.w > r.t18.tight && r.t18.cut.length === 0 && r.t18.saved === String(r.t18.tight) && r.t18.resizes >= 1),
  t19: r => !!(r.t19 && r.t19.row.w > r.t19.row.tight && r.t19.row.cut.length === 0 && r.t19.count.w > r.t19.row.tight && r.t19.count.cut.length === 0 && r.t19.after === r.t19.row.tight),
  t20: r => !!(r.t20 && r.t20.vis && r.t20.h >= 24),
  t21: r => !!(r.t21 && r.t21.vis && !r.t21.overlap && r.t21.inside),
  t22: r => !!(r.t22 && r.t22.active !== 'rr-menu-edge' && r.t22.after === r.t22.saved),
  t23: r => !!(r.t23 && !r.t23.dragging && r.t23.w === r.t23.usual && r.t23.saved === ''),
  t23b: r => !!(r.t23b && !r.t23b.dragging),
  t24: r => !!(r.t24 && !r.t24.during.slim && r.t24.during.cut.length === 0 && r.t24.during.saved === 'slim' && r.t24.after.slim && r.t24.after.saved === 'slim'),
  t25: r => !!(r.t25 && r.t25.vSlim === r.t25.C.s && r.t25.vUsual === r.t25.C.u),
  t26: r => !!(r.t26 && r.t26.home === 'slim|slim' && r.t26.end === r.t26.widest + '|' + r.t26.widest),
  t27: r => !!(r.t27 && r.t27.w === r.t27.usual && r.t27.saved === ''),
  t28: r => !!(r.t28 && [r.t28.member, r.t28.memberBig].every(x => !x.edge && !x.slim && x.inline === '' && x.w === x.usual)),
  t28b: r => !!(r.t28 && !r.t28.recording.edge && !r.t28.recording.slim && r.t28.recording.inline === ''),
  t28c: r => !!(r.t28 && r.t28.all.edge && r.t28.all.w === 320),
  t29: r => !!(r.t28 && !r.t28.nobody.edge && r.t28.signedIn.edge && r.t28.signedIn.w === 320),
  t30: r => !!(r.t28 && r.t28.shipped.edge && r.t28.shipped.w === 320),
  t30b: r => !!(r.t28 && r.t28.shippedRec.edge && !r.t28.shippedRec.slim && Math.abs(r.t28.shippedRec.w - r.t28.shippedRec.usual) <= 1),
  t30c: r => !!(r.t28 && !r.t28.shippedOut.edge),
  t10: d => ['slim', '320'].every(v => d.ipadSide[v].fold && !d.ipadSide[v].edge && !d.ipadSide[v].slim && d.ipadSide[v].inline === '') && d.ipadSide.openW === d.ipadSide.usual,
  t10b: d => ['slim', '320'].every(v => !d.phone[v].edge && !d.phone[v].slim && d.phone[v].inline === ''),
  t12: c => c.before === false && c.slim === true && c.back === false,
};
// each planted offender: the walk it needs and the check it must turn red
const PLANTED = {
  P1: ['T2', b => computer(b, PLANTS.P1[1](), ['drag']), CHECK.t2],
  P2: ['T3', b => computer(b, PLANTS.P2[1](), ['drag']), CHECK.t3],
  P3: ['T4', b => computer(b, PLANTS.P3[1](), ['snap']), CHECK.t4],
  P4: ['T5', b => computer(b, PLANTS.P4[1](), ['snap']), CHECK.t5],
  P5: ['T6', b => computer(b, PLANTS.P5[1](), ['tip']), CHECK.t6],
  P6: ['T7', b => computer(b, PLANTS.P6[1](), ['dbl']), CHECK.t7],
  P7: ['T8', b => computer(b, PLANTS.P7[1](), ['snap', 'keys']), x => CHECK.t8(x, x.t4 && x.t4.w)],
  P8: ['T11', b => computer(b, PLANTS.P8[1](), ['pin']), CHECK.t11],
  P8b: ['T12', b => cards(b, PLANTS.P8[1]()), CHECK.t12],
  P9: ['T10', b => devices(b, PLANTS.P9[1]()), CHECK.t10],
  P10: ['T14', b => computer(b, PLANTS.P10[1](), ['font']), CHECK.t14],
  P11: ['T15', b => computer(b, PLANTS.P11[1](), ['sync']), CHECK.t15],
  P12: ['T16', b => computer(b, PLANTS.P12[1](), ['escape']), CHECK.t16],
  P13: ['T3b', b => computer(b, PLANTS.P13[1](), ['third']), CHECK.t3b],
  P14: ['T10b', b => devices(b, PLANTS.P14[1]()), CHECK.t10b],
  P15: ['T4', b => computer(b, PLANTS.P15[1](), ['snap']), CHECK.t4],
  P16: ['T3b', b => computer(b, PLANTS.P16[1](), ['third']), CHECK.t3b],
  P17: ['T1', b => computer(b, PLANTS.P17[1](), ['drag']), CHECK.t1],
  P18: ['T9', b => computer(b, PLANTS.P18[1](), ['reload']), CHECK.t9],
  P19: ['T13', b => computer(b, PLANTS.P19[1](), ['drag']), CHECK.t13],
  P20: ['T17', b => computer(b, PLANTS.P20[1](), ['drag']), CHECK.t17],
  P21: ['T18', b => computer(b, PLANTS.P21[1](), ['reload']), CHECK.t18],
  P22: ['T19', b => computer(b, PLANTS.P22[1](), ['later']), CHECK.t19],
  P23: ['T20', b => computer(b, PLANTS.P23[1](), ['icons']), CHECK.t20],
  P24: ['T21', b => computer(b, PLANTS.P24[1](), ['icons']), CHECK.t21],
  P25: ['T22', b => computer(b, PLANTS.P25[1](), ['drag']), CHECK.t22],
  P26: ['T23', b => computer(b, PLANTS.P26[1](), ['stuck']), CHECK.t23],
  P27: ['T23b', b => computer(b, PLANTS.P27[1](), ['stuck']), CHECK.t23b],
  P28: ['T24', b => computer(b, PLANTS.P28[1](), ['tour']), CHECK.t24],
  P29: ['T27', b => computer(b, PLANTS.P29[1](), ['drag']), CHECK.t27],
  P30: ['T13b', b => computer(b, PLANTS.P30[1](), ['drag']), CHECK.t13b],
  P31: ['T26', b => computer(b, PLANTS.P31[1](), ['keys']), CHECK.t26],
  P32: ['T25', b => computer(b, PLANTS.P32[1](), ['keys']), CHECK.t25],
  P33: ['T18', b => computer(b, PLANTS.P33[1](), ['reload']), CHECK.t18],
  P34: ['T28', b => computer(b, PLANTS.P34[1](), ['owner']), CHECK.t28],
  P35: ['T28b', b => computer(b, PLANTS.P35[1](), ['owner']), CHECK.t28b],
  P36: ['T29', b => computer(b, PLANTS.P36[1](), ['owner']), CHECK.t29],
  P37: ['T28c', b => computer(b, PLANTS.P37[1](), ['owner']), CHECK.t28c],
  P38: ['T30', b => computer(b, PLANTS.P38[1](), ['owner']), CHECK.t30],
  P39: ['T30b', b => computer(b, PLANTS.P39[1](), ['owner']), CHECK.t30b],
};
async function runPlanted(browser, ids, T) {
  for (let i = 0; i < ids.length; i += 4) {
    const batch = ids.slice(i, i + 4);
    const res = await Promise.all(batch.map(id => PLANTED[id][1](browser).then(x => PLANTED[id][2](x)).catch(e => 'ERR ' + e.message.slice(0, 200))));
    batch.forEach((id, k) => {
      const pid = id.replace(/b$/, '');
      T('PLANTED ' + pid + ' (' + PLANTS[pid][0] + ') → ' + PLANTED[id][0] + ' goes red', res[k] === false, res[k]);
    });
  }
}
function launch() {
  const ex = '/opt/pw-browsers/chromium';
  return L.pw.chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
}
module.exports = { L, WALKS, CHECK, PLANTS, PLANTED, computer, devices, cards, runPlanted, launch };
