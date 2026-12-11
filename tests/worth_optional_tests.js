#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// WORTH OPTIONAL — 2026-12-10 (worthoptional)   (source scan + real Chromium, the REAL app)
//
// [stated] Brad: "having a preference to turn off what do you think it's worth
// as mandatory for people who don't want to enter it" · "I don't want it to be
// published just have it as a preference." · "The blank items show as … still
// in the collection, but this doesn't count toward the worth … We can't just
// not count them."  Plan: PLAN_2026-12-10_WORTH_OPTIONAL.md, points 1–4.
//
//  A  ONE place: RR_WORTH_ASK + rrWorthRequired() live in config.js; the
//     Preferences row reads its words and key from there.
//  B  Every "please enter a worth" check in the add steps asks
//     rrWorthRequired() — a scan that PROVES it can fail on a planted check.
//  C  Real app: the switch is ON by default, sits in Preferences → Collection,
//     follows the account (stamped), and the add steps' Next lets a blank
//     worth through only while it is OFF.
//  D  Real app: the Collection Value card adds only entered worths, and its
//     note counts the blanks — a group with its worth on one piece is NOT
//     blank, a group with none is ONE line, boxes and an item's own sheet are
//     never listed, "0" is an answer. Tapping the note lists them; tapping a
//     row opens that item's page.
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail))); cond ? pass++ : fail++; }
const rd = f => fs.readFileSync(path.join(APP, f), 'utf8');
const code = s => s.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');

// ── A · one place ───────────────────────────────────────────────────────────
console.log('== A · one place for the switch ==');
const CFG = code(rd('config.js'));
T('A1 RR_WORTH_ASK is defined once, in config.js, with its key and an ON default',
  (CFG.match(/const RR_WORTH_ASK = \{/g) || []).length === 1 && /pref: 'lv_worth_required'/.test(CFG) && /def: 'true'/.test(CFG), null);
T('A2 rrWorthRequired() is defined once, in config.js, and nowhere else',
  fs.readdirSync(APP).filter(f => /\.js$/.test(f)).filter(f => /function rrWorthRequired\(/.test(rd(f))).join(',') === 'config.js', null);
const PREFS = code(rd('prefs.js'));
T('A3 the Preferences row takes its words and key from RR_WORTH_ASK (no second copy of the words)',
  /_prefToggleHtml\('worthask', RR_WORTH_ASK\.pref, RR_WORTH_ASK\.def\)/.test(PREFS) /* prefstidy 2026-12-10: the What I track window */ && /RR_WORTH_ASK\.label/.test(PREFS) && /RR_WORTH_ASK\.help/.test(PREFS)
  && PREFS.indexOf('Ask what each item is worth') < 0, null);
T('A4 no other file spells the switch key — every reader goes through rrWorthRequired',
  fs.readdirSync(APP).filter(f => /\.js$/.test(f) && f !== 'config.js').filter(f => code(rd(f)).indexOf('lv_worth_required') >= 0), []);

// ── A5 · the total and the note walk the SAME places ──
// The Collection Value card's compute must read its sources only through
// _rrValueWalk — the walk rrNoWorthItems uses too. A second, private walk of
// a bucket in the card would let the note and the total drift apart.
const DASH = code(rd('dashboard.js'));
function valueCardBody(src) {
  const a = src.indexOf("id: 'value', label: 'Collection Value'");
  const b = src.indexOf("id: 'catalog', label: 'Catalog Coverage'", a);
  return a > 0 && b > a ? src.slice(a, b) : '';
}
const PRIVATE_WALK = /state\.(personalData|ephemeraData|isData|scienceData|constructionData)\b/;
const vb = valueCardBody(DASH);
T('A5 the Collection Value card reads its sources only through _rrValueWalk (no private walk of a bucket)',
  vb.length > 500 && /_rrValueWalk\(state,/.test(vb) && !PRIVATE_WALK.test(vb), (vb.match(PRIVATE_WALK) || [])[0]);
const plantedCard = DASH.replace("id: 'value', label: 'Collection Value'", "id: 'value', label: 'Collection Value', _x: Object.values(state.isData || {})");
T('A6 PLANTED: a private walk added to the card is caught', PRIVATE_WALK.test(valueCardBody(plantedCard)), null);
const nwBody = DASH.slice(DASH.indexOf('function rrNoWorthItems('), DASH.indexOf('function _noWorthNoteHtml('));
T('A7 rrNoWorthItems walks the same _rrValueWalk (twice: valued groups, then blanks)', (nwBody.match(/_rrValueWalk\(state,/g) || []).length === 2, null);

// ── B · every worth check asks ──────────────────────────────────────────────
// A "worth check" is a showToast whose words ask for a worth/value, in the add
// steps. One of the `if (` lines guarding it (within the 6 lines above) must
// ask rrWorthRequired().
console.log('\n== B · every worth check in the add steps asks rrWorthRequired() ==');
const ASK_RE = /showToast\(\s*'Please enter (?:an? )?(?:estimated worth|Est\. Worth|value)/;
function unguarded(src) {
  const lines = src.split('\n'), bad = [];
  lines.forEach((l, i) => {
    if (!ASK_RE.test(l)) return;
    let ok = false;
    for (let k = i; k >= Math.max(0, i - 6); k--) {
      if (/\bif\s*\(/.test(lines[k]) && /rrWorthRequired\(\)/.test(lines[k])) { ok = true; break; }
    }
    if (!ok) bad.push((i + 1) + ': ' + l.trim().slice(0, 90));
  });
  return bad;
}
const WIZ = rd('wizard.js');
const checks = WIZ.split('\n').filter(l => ASK_RE.test(l)).length;
T('B1 the scan finds the add steps\' worth checks (7 today: embedded, Est. Worth step, paper, photos, hand entry, money step, set walk)', checks === 7, checks);
T('B2 every one of them asks rrWorthRequired()', unguarded(WIZ).length === 0, unguarded(WIZ));
// PLANTED OFFENDER — the scan must catch a new worth check that forgets to ask
const planted = WIZ + "\n  if (s.type === 'newWorthStep') {\n    if (!(wizard.data.x || '').trim()) {\n      showToast('Please enter an estimated worth.'); return;\n    }\n  }\n";
T('B3 PLANTED: a new worth check that does not ask is caught', unguarded(planted).length === 1, unguarded(planted));
const STEPS = code(rd('wizard-steps.js'));
T('B4 the paper add\'s required Est. Worth money step is marked worth: true (so Preferences can free it)',
  /id: 'eph_estValue'[^\n]*type: 'money'[^\n]*worth: true/.test(STEPS), null);
T('B5 the money check honours worth: true', /s\.type === 'money' && !s\.optional && !\(s\.worth && !rrWorthRequired\(\)\)/.test(WIZ), null);
T('B6 the set walk\'s Full Entry asks before demanding an Est. Worth', /if \(rrWorthRequired\(\) && \(!worth \|\| parseFloat\(worth\) <= 0\)\)/.test(WIZ), null);

// ── C + D · the real app ────────────────────────────────────────────────────
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  worth_optional_tests needs playwright and it is not installed.'); process.exit(1); }

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const pg = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => r.request().url().startsWith('file://') ? r.continue() : r.abort());
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(800);

  const r = await pg.evaluate(async () => {
    const out = {};
    try { localStorage.removeItem('lv_worth_required'); localStorage.removeItem('lv_worth_required__at'); } catch (e) {}
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    const show = id => { document.querySelectorAll('.page').forEach(p => p.classList.remove('active')); document.getElementById(id).classList.add('active'); };

    // ── C · the switch ──
    out.defaultOn = rrWorthRequired();
    state.masterData = []; _rebuildMasterIndex();
    state.personalData = {}; state.ephemeraData = {}; state.isData = {}; state.scienceData = {}; state.constructionData = {};
    show('page-prefs'); buildPrefsPage();
    const prefsEl = document.getElementById('prefs-content');
    // 2026-12-10 (prefstidy): the switch lives in "What I track about each item" (Preferences → Collection), opened by its real button
    out.trackRowSection = (sec => sec ? sec.querySelector('.pref-section-title').textContent.replace(/[▶\s]+$/, '').trim() : '')((prefsEl.querySelector('#pref-row-track') || { closest: () => null }).closest('.pref-section'));
    const trackBtn = prefsEl.querySelector('#pref-track-open'); if (trackBtn) trackBtn.click();
    const cb = document.getElementById('ptog-worthask');
    out.hasSwitch = !!cb;
    out.checkedByDefault = !!(cb && cb.checked);
    const row = document.getElementById('pref-row-worthask');
    const sec = row ? row.closest('.pref-section') : null;
    out.section = row && row.closest('#uf-modal-overlay') ? out.trackRowSection : '';
    out.rowWords = row ? row.textContent.replace(/\s+/g, ' ').trim() : '';
    if (cb) { cb.checked = false; cb.dispatchEvent(new Event('change', { bubbles: true })); }
    out.offStored = localStorage.getItem('lv_worth_required');
    out.offStamped = Number(localStorage.getItem('lv_worth_required__at')) > 0;
    out.offReads = rrWorthRequired();

    // the add steps' Next, through the real validation (_wizardNextCore)
    const toasts = [];
    const _st = window.showToast;
    window.showToast = function (m) { toasts.push(String(m)); };
    async function tryNext(step, data, extra) {
      toasts.length = 0;
      wizard.steps = [step, { id: 'zz_end', type: 'notes', title: 'x', optional: true }];
      wizard.step = 0; wizard.data = Object.assign({}, data || {}); wizard.tab = 'collection';
      if (extra) extra();
      try { await _wizardNextCore(); } catch (e) { /* what follows validation is not under test */ }
      return toasts.some(t => /worth|value/i.test(t) && /Please enter/i.test(t));
    }
    const STEPS = [
      ['purchaseValue', { id: 'pv', type: 'purchaseValue', title: 'x' }],
      ['manualPurchaseValue', { id: 'mpv', type: 'manualPurchaseValue', title: 'x' }],
      ['paperExtras', { id: 'pe', type: 'paperExtras', title: 'x' }],
      ['money worth:true', { id: 'eph_estValue', type: 'money', title: 'Est. Worth ($)', worth: true }],
      ['drivePhotos moneyField', { id: 'dp', type: 'drivePhotos', title: 'x', label: 'X', moneyField: { key: 'zz_worth', label: 'Est. Worth ($)' } }],
    ];
    out.blocks = {};
    // the catalog / paper / science / construction add, whose worth sits on the condition step
    for (const t of ['Catalog', 'Science Set', 'Construction Set']) {
      _prefSet('lv_worth_required', 'true');
      const on = await tryNext({ id: 'cd', type: 'conditionDetails', title: 'x' }, { condition: 7 }, () => { wizard.matchedItem = { itemNum: 'X1', itemType: t }; });
      _prefSet('lv_worth_required', 'false');
      const off = await tryNext({ id: 'cd', type: 'conditionDetails', title: 'x' }, { condition: 7 }, () => { wizard.matchedItem = { itemNum: 'X1', itemType: t }; });
      out.blocks['condition step, ' + t] = { on, off };
    }
    wizard.matchedItem = null;
    for (const [name, st] of STEPS) {
      _prefSet('lv_worth_required', 'true');
      const on = await tryNext(st, {});
      _prefSet('lv_worth_required', 'false');
      const off = await tryNext(st, {});
      out.blocks[name] = { on, off };
    }
    // the paper add's worth step says "Optional — press Next to skip" only while the switch is OFF
    async function hintShown(flag) {
      _prefSet('lv_worth_required', flag);
      if (!window._wzOpened) { try { openWizard('collection'); } catch (e) {} await new Promise(res => setTimeout(res, 400)); window._wzOpened = true; }
      wizard.steps = [{ id: 'eph_estValue', type: 'money', title: 'Est. Worth ($)', placeholder: '0.00', worth: true }, { id: 'zz', type: 'notes', optional: true }];
      wizard.step = 0; wizard.data = {}; wizard.tab = 'catalogs';
      // renderWizardStep rebuilds the steps from getSteps(tab): hand it the paper add's real worth step
      const realStep = (getSteps('catalogs') || []).find(x => x.id === 'eph_estValue');
      const _gsx = window.getSteps; window.getSteps = () => [realStep || { id: 'missing', type: 'notes' }, { id: 'zz', type: 'notes', optional: true }];
      try { renderWizardStep(); } catch (e) { window.getSteps = _gsx; return 'ERR ' + e.message; }
      window.getSteps = _gsx;
      if (!realStep) return 'NO STEP';
      const b = document.getElementById('wizard-body') || document.body;
      return /Optional — press Next to skip/.test(b.textContent);
    }
    out.hintOff = await hintShown('false');
    out.hintOn = await hintShown('true');
    try { if (typeof closeWizard === 'function') closeWizard(); } catch (e) {}
    // a money step that is NOT a worth (asking price) stays required either way
    _prefSet('lv_worth_required', 'false');
    toasts.length = 0;
    wizard.steps = [{ id: 'askingPrice', type: 'money', title: 'What is your asking price?' }, { id: 'zz', type: 'notes', optional: true }];
    wizard.step = 0; wizard.data = {}; wizard.tab = 'forsale';
    try { await _wizardNextCore(); } catch (e) {}
    out.askingStillRequired = toasts.some(t => /Please enter a value/.test(t));
    window.showToast = _st;
    _prefSet('lv_worth_required', 'true');

    // ── D · the Collection Value card + its note ──
    state.masterData = [
      { itemNum: '2046', variation: '', itemType: 'Steam Locomotive', _era: 'pw', _tab: 'Lionel PW - Items', roadName: 'Lionel Lines', description: '4-6-4 Hudson' },
      { itemNum: '2046W', variation: '', itemType: 'Tender', _era: 'pw', _tab: 'Lionel PW - Items', roadName: '', description: 'Whistle tender' },
      { itemNum: '2343P', variation: '', itemType: 'Diesel', _era: 'pw', _tab: 'Lionel PW - Items', roadName: 'Santa Fe', description: 'F3 A powered' },
      { itemNum: '2343T', variation: '', itemType: 'Diesel', _era: 'pw', _tab: 'Lionel PW - Items', roadName: 'Santa Fe', description: 'F3 A dummy' },
      { itemNum: '6464-1', variation: '', itemType: 'Boxcar', _era: 'pw', _tab: 'Lionel PW - Items', roadName: 'Western Pacific', description: 'Boxcar' },
      { itemNum: '6464-25', variation: '', itemType: 'Boxcar', _era: 'pw', _tab: 'Lionel PW - Items', roadName: 'Great Northern', description: 'Boxcar' },
      { itemNum: '6517', variation: '', itemType: 'Caboose', _era: 'pw', _tab: 'Lionel PW - Items', roadName: 'Lionel Lines', description: 'Bay window caboose' },
    ];
    _rebuildMasterIndex();
    const P = (inv, num, extra) => Object.assign({ owned: true, itemNum: num, variation: '', era: 'pw', manufacturer: 'Lionel', inventoryId: String(inv), row: inv + 1, condition: '7' }, extra || {});
    state.personalData = {
      // engine + tender, worth on the engine only — NOT blank
      a1: P(1, '2046', { groupId: 'GRP-2046-1', userEstWorth: '400' }),
      a2: P(2, '2046W', { groupId: 'GRP-2046-1', userEstWorth: '' }),
      // AA diesel with no worth anywhere — ONE line, shown by the powered unit
      b1: P(3, '2343P', { groupId: 'GRP-2343P-2', userEstWorth: '' }),
      b2: P(4, '2343T', { groupId: 'GRP-2343P-2', userEstWorth: '' }),
      // a standalone car with no worth — listed
      c1: P(5, '6464-1', { userEstWorth: '' }),
      // a car worth "0" — an answer, NOT listed, adds nothing
      c2: P(6, '6464-25', { userEstWorth: '0' }),
      // a car with a worth — adds 75
      c3: P(7, '6517', { userEstWorth: '75' }),
      // a box with no worth — an accessory, NOT listed
      c4: P(8, '6464-1-BOX', { userEstWorth: '', hasBox: 'Yes' }),
      // not owned (sold / wanted) — NOT listed
      c5: P(9, '6517', { owned: false, userEstWorth: '' }),
      // a group whose worth sits on its BOX row — NOT blank
      d1: P(10, '2046', { groupId: 'GRP-2046-3', userEstWorth: '' }),
      d2: P(11, '2046W', { groupId: 'GRP-2046-3', userEstWorth: '' }),
      d3: P(12, '2046-BOX', { groupId: 'GRP-2046-3', userEstWorth: '50', hasBox: 'Yes' }),
      // a group whose worth sits on its grouped instruction sheet — NOT blank
      e1: P(13, '2343P', { groupId: 'GRP-2343P-4', userEstWorth: '' }),
      // a group with only ONE owned piece and no worth — listed (by that piece)
      f1: P(14, '6517', { groupId: 'GRP-6517-5', userEstWorth: '' }),
      // a worth typed by hand as "$1,200" — the total cannot add it, so it is listed rather than lost
      g1: P(15, '6464-25', { userEstWorth: '$1,200' }),
    };
    state.ephemeraData = { catalogs: { 3: { row: 3, itemNum: '1955', title: '1955 Consumer Catalog', estValue: '' }, 4: { row: 4, itemNum: '1956', title: '1956 Catalog', estValue: '25' } } };
    state.isData = {
      i1: { _key: 'i1', sheetNum: '2046-50', linkedItem: '2046', estValue: '' },      // belongs to an owned item — NOT listed
      i2: { _key: 'i2', sheetNum: '1033-1', linkedItem: '1033', estValue: '' },       // stands on its own — listed
      i3: { _key: 'i3', sheetNum: '2343-10', linkedItem: '2343P', groupId: 'GRP-2343P-4', estValue: '15' },   // carries its group's worth
    };
    state.scienceData = { s1: { row: 2, itemNum: 'A-C Gilbert 5', description: 'Chemistry set', estValue: '' } };
    state.constructionData = {};
    const items = rrNoWorthItems(state, true);
    out.countOnlySame = rrNoWorthItems(state).length === items.length;
    out.listed = items.map(i => i.kind + ':' + i.num).sort();
    out.allHaveOpen = items.every(i => typeof i.open === 'function');
    const card = CARD_CATALOG.find(c => c.id === 'value');
    const res = card.compute(state, -1);
    const div = document.createElement('div'); div.innerHTML = res.html || ('<div class="stat-value">' + res.value + '</div>');
    out.total = (div.querySelector('.stat-value') || {}).textContent;
    const note = div.querySelector('#rr-noworth-note');
    out.noteWords = note ? note.textContent : '';
    out.sheet = (typeof _sheetCardModel === 'function') ? _sheetCardModel(card, state) : null;
    // with a breakdown chosen, the note sits right under the total (above the lines)
    const _gs = window._getSlots; window._getSlots = () => [{ id: 'value', breakdown: 'maker' }];
    const resB = card.compute(state, 0); window._getSlots = _gs;
    const hb = resB.html || '';
    out.noteAboveBreakdown = hb.indexOf('rr-noworth-note') > 0 && hb.indexOf('rr-noworth-note') < hb.indexOf('by ') + 400 && /estimated worth · by/.test(hb);
    let walkSum = 0;
    _rrValueWalk(state, (k, rec) => { const v = parseFloat(k === 'item' ? rec.userEstWorth : rec.estValue); if (isFinite(v)) walkSum += v; });
    out.walkSum = walkSum;
    // nothing blank → no note, and the plain card shape comes back
    const saved = { pd: state.personalData, ep: state.ephemeraData, is: state.isData, sc: state.scienceData };
    state.personalData = { a1: P(1, '2046', { userEstWorth: '400' }) }; state.ephemeraData = {}; state.isData = {}; state.scienceData = {};
    const res2 = card.compute(state, -1);
    out.cleanShape = !!res2.value && !res2.html;
    state.personalData = saved.pd; state.ephemeraData = saved.ep; state.isData = saved.is; state.scienceData = saved.sc;
    // the note shows whichever way the switch is set (it is for everyone)
    _prefSet('lv_worth_required', 'false');
    const res3 = card.compute(state, -1);
    out.noteWhenOff = /items have no value entered/.test(res3.html || '');
    _prefSet('lv_worth_required', 'true');

    // tap the note → the list; tap a row → that item's page
    rrNoWorthOpen();
    rrNoWorthOpen();   // opened twice: still ONE box, ONE Back entry
    out.oneBox = document.querySelectorAll('#rr-noworth-pop').length === 1;
    out.oneEntry = (window.BackStack && BackStack.has) ? BackStack.has('rr-noworth') : true;
    {
      const p0 = document.getElementById('rr-noworth-pop');
      out.dialogA11y = !!p0 && p0.getAttribute('role') === 'dialog' && p0.getAttribute('aria-modal') === 'true'
        && Array.from(p0.querySelectorAll('.rr-noworth-row')).every(r => r.getAttribute('tabindex') === '0' && r.getAttribute('role') === 'button')
        && document.activeElement && document.activeElement.id === 'rr-noworth-x';
      // a tap on the backdrop does nothing
      p0.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      out.backdropKeeps = !!document.getElementById('rr-noworth-pop');
      // Escape closes and takes its Back entry with it
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      out.escCloses = !document.getElementById('rr-noworth-pop') && !(window.BackStack && BackStack.has && BackStack.has('rr-noworth'));
    }
    rrNoWorthOpen();
    const pop = document.getElementById('rr-noworth-pop');
    out.popRows = pop ? pop.querySelectorAll('.rr-noworth-row').length : -1;
    out.popTitle = pop ? pop.textContent.slice(0, 60) : '';
    const opened = [];
    const _o = window._openOwnedByInvId;
    window._openOwnedByInvId = function (inv) { opened.push(inv); };
    const rowEls = pop ? Array.from(pop.querySelectorAll('.rr-noworth-row')) : [];
    const carRow = rowEls.find(el => /6464-1/.test(el.textContent) && !/BOX/.test(el.textContent));
    if (carRow) carRow.click();
    window._openOwnedByInvId = _o;
    out.opened = opened;
    out.popGoneAfterTap = !document.getElementById('rr-noworth-pop');
    out.entryDropped = !(window.BackStack && BackStack.has && BackStack.has('rr-noworth'));
    out.returnTo = window._detailReturn;
    // the REAL open: Enter on the catalog row opens its own page
    rrNoWorthOpen();
    const pop2 = document.getElementById('rr-noworth-pop');
    const catRow = pop2 ? Array.from(pop2.querySelectorAll('.rr-noworth-row')).find(el => /1955/.test(el.textContent)) : null;
    if (catRow) catRow.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await new Promise(res => setTimeout(res, 300));
    out.paperPageOpen = !!document.querySelector('#page-itemdetail.active') && /1955/.test((document.getElementById('page-itemdetail') || {}).textContent || '');
    // the REAL open of a collection item (no stand-in)
    show('page-dashboard');
    rrNoWorthOpen();
    const pop3 = document.getElementById('rr-noworth-pop');
    const realCar = pop3 ? Array.from(pop3.querySelectorAll('.rr-noworth-row')).find(el => /6464-1/.test(el.textContent)) : null;
    if (realCar) realCar.click();
    await new Promise(res => setTimeout(res, 300));
    out.itemPageOpen = !!document.querySelector('#page-itemdetail.active') && /6464-1/.test((document.getElementById('page-itemdetail') || {}).textContent || '');
    return out;
  });

  console.log('\n== C · the switch, in the real app ==');
  T('C1 ON by default (nothing stored) — the app asks, as it always has', r.defaultOn === true && r.checkedByDefault === true, r);
  T('C2 it sits in Preferences → Collection → What I track about each item, with the words from config.js', r.hasSwitch && r.section === 'Collection' && /Ask what each item is worth/.test(r.rowWords) && /aren’t added into Collection Value/.test(r.rowWords), [r.section, r.rowWords]);
  T('C3 turning it OFF stores "false" through _prefSet (stamped → follows the account) and rrWorthRequired() reads false',
    r.offStored === 'false' && r.offStamped && r.offReads === false, [r.offStored, r.offStamped, r.offReads]);
  Object.keys(r.blocks).forEach(name =>
    T('C4 ' + name + ': ON → a blank worth is stopped; OFF → Next lets it through', r.blocks[name].on === true && r.blocks[name].off === false, r.blocks[name]));
  T('C4b the paper add\'s worth step says "Optional — press Next to skip" only while the switch is OFF', r.hintOff === true && r.hintOn === false, [r.hintOff, r.hintOn]);
  T('C5 a money step that is NOT a worth (asking price) is still required with the switch OFF', r.askingStillRequired === true, r.askingStillRequired);

  console.log('\n== D · Collection Value and the blank-worth note ==');
  T('D1 the list: the AA diesel ONCE (by its powered unit), the blank car, the "$1,200" car, the one-piece group, the blank catalog, the standalone sheet, the science set — nothing else',
    JSON.stringify(r.listed) === JSON.stringify(['is:1033-1', 'item:2343P', 'item:6464-1', 'item:6464-25', 'item:6517', 'paper:1955', 'science:A-C Gilbert 5']), r.listed);
  T('D1b …and the groups whose worth sits on a box row or on their instruction sheet are NOT listed; a one-piece group with none IS; "$1,200" typed by hand IS (the total cannot add it)',
    r.listed.filter(x => x === 'item:2046').length === 0 && r.listed.filter(x => x === 'item:2343P').length === 1 && r.listed.includes('item:6517') && r.listed.includes('item:6464-25'), r.listed);
  T('D2 every listed item knows how to open itself; the count-only walk (the card note) counts the same', r.allHaveOpen && r.countOnlySame, [r.allHaveOpen, r.countOnlySame]);
  T('D3 the total adds only entered worths (400 + 75 + 25 + box 50 + sheet 15), blanks stay out of it', /\b565\b/.test(r.total || ''), r.total);
  T('D3b the total is exactly what the shared walk adds up (565)', r.walkSum === 565, [r.walkSum, r.total]);
  T('D3c the Google Sheet\'s Dashboard tab still gets the number (not "open the app to view")', !!r.sheet && /565/.test(r.sheet.value) && r.sheet.sub === 'estimated worth', r.sheet);
  T('D3d with a breakdown chosen, the note sits right under the total, above the lines', r.noteAboveBreakdown, r.noteAboveBreakdown);
  T('D4 the note under the total counts them: "7 items have no value entered"', r.noteWords === '7 items have no value entered', r.noteWords);
  T('D5 nothing blank → no note, the card keeps its plain shape', r.cleanShape, r.cleanShape);
  T('D6 the note shows with the switch OFF too (it is for everyone)', r.noteWhenOff, r.noteWhenOff);
  T('D7 tapping the note lists all 7, under the title from config.js', r.popRows === 7 && /Items with no value entered \(7\)/.test(r.popTitle), [r.popRows, r.popTitle]);
  T('D7b opened twice → still one box and one Back entry', r.oneBox && r.oneEntry, [r.oneBox, r.oneEntry]);
  T('D7c it is a dialog (role, aria-modal), its rows take the keyboard, focus starts on ✕', r.dialogA11y, r.dialogA11y);
  T('D7d a stray tap outside does nothing; Escape closes it and takes its Back entry away', r.backdropKeeps && r.escCloses, [r.backdropKeeps, r.escCloses]);
  T('D8 tapping a row opens THAT item (by inventory id), closes the list, and Back returns to the dashboard',
    JSON.stringify(r.opened) === '["5"]' && r.popGoneAfterTap && r.returnTo === 'dashboard', [r.opened, r.popGoneAfterTap, r.returnTo]);
  T('D8b …its Back entry is DROPPED (the item page opens on top of it, no rewind racing it)', r.entryDropped, r.entryDropped);
  T('D8c the REAL opens: Enter on the 1955 catalog opens its page; a tap on 6464-1 opens its item page', r.paperPageOpen && r.itemPageOpen, [r.paperPageOpen, r.itemPageOpen]);
  T('E1 no page errors', errs.length === 0, errs);

  await browser.close();
  console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
