#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// KW NUMBERS FROM THE BOOK — 2026-12-18 (kwbook)   (source scan + real Chromium, the REAL app)
//
// PLAN_2026-12-18_KW_APP_BUILD.md Part 2. [stated] Brad 2026-12-18: only people
// with Everyone Loves Box Cars use KW numbers — the book question (the pass and
// the lockout live in the Vault, relay v5.14: "Vault"); a pop-up the first time a
// member meets a 6464 (Yes / No / What is it?); a dashboard card; with KW on, the
// COMBINED LIST — the book's cars in the book's words, COTT's row and picture
// where COTT has the car (saved with COTT's variation, KW shown beside it), a car
// only in the book saved with its KW number, COTT's other cars with no KW number;
// Gerry Worner's labels for the two 6464-100 lists ("Use his": Sil KW1 / Ora KW1).
//
//  A  ONE place: words, keys, tab and link in config.js RR_KW_BOOK / RR_KW_SHOW;
//     the switch reads ON only with the pass; the three Vault requests carry the
//     sign-in; the page answers are nowhere in the app. Scans prove they can fail.
//  B  Real app: the labels; the switch asks the book question; right / wrong /
//     3 wrong / can't reach the Vault; one answer at a time; at start.
//  C  Real app: the combined list (Add screen), KW off = today's list; owned
//     copies shown in the book's words; 6464-100's two lists.
//  D  Real app: the pop-up (Yes / No / What is it?, once, never after No);
//     the dashboard card; the book is read only when KW numbers are on.
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail))); cond ? pass++ : fail++; }
const rd = f => fs.readFileSync(path.join(APP, f), 'utf8');
const code = s => s.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
const JS = fs.readdirSync(APP).filter(f => /\.js$/.test(f));
const ALL = JS.map(f => [f, rd(f)]);

// ── A · one place ───────────────────────────────────────────────────────────
console.log('== A · one place ==');
const CFG = rd('config.js');
T('A1 RR_KW_BOOK is defined once, in config.js, with the tab, the link and the words',
  (CFG.match(/const RR_KW_BOOK = \{/g) || []).length === 1 && /tab: 'Lionel PW - KW Book'/.test(CFG)
  && /bookLink: 'https:\/\/www\.klaassentrainsandhobbies\.com'/.test(CFG) && /words: \{/.test(CFG), null);
const words = (CFG.match(/const RR_KW_BOOK = \{[\s\S]*?\n\};/) || [''])[0];
T('A2 the words carry no "AI"', words && !/\bAI\b/.test(words), null);
// Keys and names spelled ONLY in config.js (every other file asks RR_KW_SHOW / RR_KW_BOOK).
const ONLY_CFG = ['lv_kw_pass', 'lv_kw_ask_no', 'lv_kw_card_closed', 'lv_kw_locked', 'lv_kwbook_cache', 'Lionel PW - KW Book', 'klaassentrainsandhobbies'];
const spelled = files => files.filter(([f]) => f !== 'config.js').filter(([, s]) => ONLY_CFG.some(k => code(s).indexOf(k) >= 0)).map(([f]) => f);
T('A3 no other file spells the KW keys, the tab or the link', spelled(ALL).length === 0, spelled(ALL));
T('A3b PLANTED: a file that spells a key itself is caught',
  spelled(ALL.map(([f, s]) => [f, f === 'kw-book.js' ? s + "\nvar _k = 'lv_kw_pass';\n" : s])).join(',') === 'kw-book.js', null);
// The switch reads ON only with the pass.
const kwShownBody = s => (s.match(/function rrKwShown\(\) \{[\s\S]*?\n\}/) || [''])[0];
const needsPass = s => /=== 'true' && rrKwPassed\(\);/.test(kwShownBody(s));
T('A4 rrKwShown asks for the pass (rrKwPassed) as well as the ring and the switch', needsPass(CFG), null);
T('A4b PLANTED: a reader without the pass is caught', !needsPass(CFG.replace("=== 'true' && rrKwPassed();", "=== 'true';")), null);
const passBody = (CFG.match(/function rrKwPassed\(\) \{[\s\S]*?\n\}/) || [''])[0];
T('A5 the pass note names the account (another person on the device never borrows it)',
  /state\.user\.email/.test(passBody) && /rec\.email/.test(passBody) && /=== em/.test(passBody), null);
// The three Vault requests carry the sign-in proof.
const VA = rd('vault.js');
const ident = s => { const m = s.match(/IDENTITY_ACTIONS: \[([\s\S]*?)\]/); return m ? m[1] : ''; };
const hasKw = s => ['kw_status', 'kw_ask', 'kw_answer'].every(a => ident(s).indexOf("'" + a + "'") >= 0);
T('A6 kw_status / kw_ask / kw_answer are sign-in requests (vault.js IDENTITY_ACTIONS)', hasKw(VA), null);
T('A6b PLANTED: a list without them is caught', !hasKw(VA.replace("'kw_status', ", '')), null);
// The page answers are nowhere in the app (they live only in the relay).
const ANSWERS = /page:\s*'?(6|7|36|37|40|55|57|58|61|63)'?\s*,\s*answer:/;
const leaks = files => files.filter(([, s]) => ANSWERS.test(s)).map(([f]) => f);
T('A7 no app file holds the book question\'s pages and answers', leaks(ALL).length === 0, leaks(ALL));
T('A7b PLANTED: a page/answer table in the app is caught',
  leaks(ALL.map(([f, s]) => [f, f === 'kw-book.js' ? s + "\nvar _p = [{ page: '55', answer: '900' }];\n" : s])).join(',') === 'kw-book.js', null);
// The page loads the new file once, after the Dispatch Board.
const IDX = rd('index.html');
const order = s => { const a = s.indexOf('src="./dispatch-board.js'), b = s.indexOf('src="./kw-book.js'); return a > 0 && b > a && s.split('src="./kw-book.js').length === 2; };
T('A8 index.html loads kw-book.js once, after dispatch-board.js', order(IDX), null);
// The hooks are called where the one owner of each job lives.
T('A9 the Add screen\'s ONE variation list asks for the combined list (both of its answers)',
  (code(rd('wizard.js')).match(/typeof rrKwCombined === 'function'\) \? rrKwCombined\(num, /g) || []).length === 2, null);
T('A10 an owned copy\'s row asks the book (rrCopyRowView, the one place a copy is shown)',
  /if \(typeof rrKwBookView === 'function'\) \{ var kv = rrKwBookView\(out, pd\); if \(kv\) return rrOwnWords\(kv, pd\); \}/.test(rd('app-data.js')), null);
T('A11 the Preferences switch goes through the book question',
  /if \(id === 'kwshow' && typeof rrKwSwitchChanged === 'function'\) rrKwSwitchChanged\(!!val\);/.test(rd('prefs.js')), null);
T('A12c the catalog-entry chooser compares through _kwOver', /_v === r \|\| !!\(_v && _v\._kwOver === r\)/.test(rd('app-collection.js')), null);
T('A12 the pop-up is offered from the item page and the Add screen',
  /rrKwOffer\(item\.itemNum, item\)/.test(rd('app-collection.js')) && /rrKwOffer\(match\.itemNum, match\)/.test(rd('wizard-suggestions.js')), null);
T('A13 "Clear cache" also drops the book\'s saved copy', /RR_KW_BOOK\.cacheKey/.test(rd('prefs.js')), null);
// The hook checks above, each proved able to fail on a copy without its hook.
const hookA9 = src => (code(src).match(/typeof rrKwCombined === 'function'\) \? rrKwCombined\(num, /g) || []).length === 2;
T('A9b PLANTED: the Add list without its combined-list hook is caught', !hookA9(rd('wizard.js').replace("(typeof rrKwCombined === 'function') ? rrKwCombined(num, rows, mi) : rows", 'rows')), null);
const hookA10 = src => /if \(typeof rrKwBookView === 'function'\) \{ var kv = rrKwBookView\(out, pd\); if \(kv\) return rrOwnWords\(kv, pd\); \}/.test(src);
T('A10b PLANTED: an owned copy shown without the book is caught', !hookA10(rd('app-data.js').replace('if (typeof rrKwBookView', 'if (false && typeof rrKwBookView')), null);
const hookA11 = src => /if \(id === 'kwshow' && typeof rrKwSwitchChanged === 'function'\) rrKwSwitchChanged\(!!val\);/.test(src);
T('A11b PLANTED: a switch that skips the book question is caught', !hookA11(rd('prefs.js').replace("rrKwSwitchChanged(!!val);", ';')), null);
T('A8b PLANTED: a page without kw-book.js is caught', !order(IDX.replace(/<script src="\.\/kw-book\.js[^\n]*\n/, '')), null);

// ── B–D · the real app ──────────────────────────────────────────────────────
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  kw_book_tests needs playwright and it is not installed.'); process.exit(1); }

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
    const wait = ms => new Promise(res => setTimeout(res, ms));
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
    ['lv_show_kw', 'lv_show_kw__at', RR_KW_SHOW.passKey, RR_KW_SHOW.askNoKey, RR_KW_SHOW.askNoKey + '__at', RR_KW_SHOW.cardKey, RR_KW_SHOW.cardKey + '__at', RR_KW_BOOK.cacheKey]
      .concat([RR_KW_SHOW.lockKey]).forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
    const EM = 'kwbook.tester@example.org';
    state.user = Object.assign({}, state.user || {}, { email: EM });
    window._subState = { sub: 'beta', features: ['kw_numbers'] };
    state.masterSheetId = 'MASTER';

    // ── a stand-in Vault with relay v5.14's rules (the real one is tested in relay_v514_tests.js)
    const V = { state: 'open', wrong: 0, page: '', calls: [], other: [], down: false, delay: 0 };
    const BOOK = { '7': '300', '55': '900', '61': '175' };
    window.vaultPost = async function (p) {
      // 2027-01-02 (kwflake): only the KW requests are counted. The app's own timers
      // also call the Vault (vault.js sends a 'heartbeat' a moment after start); on a
      // busy machine that landed inside B3 and made its list ["kw_status","kw_ask",
      // "heartbeat"] — red in the full run, green alone. Those are answered, not counted.
      if (!/^kw_/.test(String(p.action || ''))) { V.other.push(p.action); return { status: 200 }; }
      V.calls.push(p.action);
      if (V.delay) await wait(V.delay);
      if (V.down) return null;
      if (p.action === 'kw_status') return { status: 200, state: V.state, triesLeft: 3 - V.wrong };
      if (p.action === 'kw_ask') {
        if (V.state !== 'open') return { status: 200, state: V.state };
        if (!V.page) V.page = '55';
        return { status: 200, state: 'open', page: V.page, triesLeft: 3 - V.wrong };
      }
      if (p.action === 'kw_answer') {
        const got = String(p.answer).replace(/^6464/, '').replace(/[\s-]/g, '');
        if (!/^\d+$/.test(got)) return { status: 400, message: 'answer_needed', page: V.page };
        if (String(parseInt(got, 10)) === BOOK[V.page]) { V.state = 'passed'; return { status: 200, state: 'passed', right: true }; }
        V.wrong++;
        if (V.wrong >= 3) { V.state = 'locked'; return { status: 200, state: 'locked', right: false, triesLeft: 0 }; }
        V.page = V.page === '55' ? '61' : '7';
        return { status: 200, state: 'open', right: false, page: V.page, triesLeft: 3 - V.wrong };
      }
      return { status: 400 };
    };
    const reset = (st) => { V.state = st || 'open'; V.wrong = 0; V.page = ''; V.calls = []; V.other = []; V.down = false; V.delay = 0;
      localStorage.removeItem(RR_KW_SHOW.passKey); localStorage.removeItem(RR_KW_SHOW.lockKey); localStorage.setItem('lv_show_kw', 'false');
      document.querySelectorAll('#rr-kw-ask,#rr-kw-offer').forEach(x => x.remove()); window._kwAsking = false; window._kwAnswering = false; };
    const boxText = id => { const b = document.getElementById(id); return b ? b.textContent.replace(/\s+/g, ' ').trim() : null; };
    const answer = async (v) => { const b = document.getElementById('rr-kw-ask'); const i = b.querySelector('[data-kw="answer"]'); i.value = v; b.querySelector('[data-kw="check"]').click(); await wait(60); };

    // ── the book tab (a stand-in for the master; real header words)
    const H = ['Item Number', 'Item Type', 'Sub-Type', 'Road Name', 'Description', 'Gauge', 'KW #', 'Variation Details', 'Type', 'Body Mold', 'Body Paint',
      'Door', 'Door Mold', 'Door Paint', 'Lettering', 'Other', 'New in Vol 3', 'Book Page', 'COTT Row ID', 'Reference Link', 'Source', 'Row ID'];
    const L = (num, kw, det, cott, id) => [num, 'Boxcar', '6464 Series Boxcar', 'New Haven', 'New Haven Boxcar', 'O Gauge', kw, det, '', '', '', '', '', '', '', '', '', '21', cott || '', '', 'book', id];
    const TAB = [H, L('6464-425', 'KW1', 'BOOK one', 'C1', 'B1'), L('6464-425', 'KW2', 'BOOK two', '', 'B2'), L('6464-425', 'KW3', 'BOOK three', 'C2', 'B3'), L('6464-425', 'KW4', 'BOOK four', 'C1', 'B6'),
      L('6464-100', 'KW S1', 'BOOK silver one', '', 'B4'), L('6464-100', 'KW1', 'BOOK orange one', '', 'B5'), ['', '', '', '', '', '', 'not a kw', 'x']];
    let sheetReads = 0;
    window.sheetsGet = async function (id, range) { sheetReads++; return { values: TAB.map(x => x.slice()) }; };
    const ROW = (num, v, id, extra) => Object.assign({ itemNum: num, variation: v, itemType: 'Box Car', roadName: 'New Haven', description: 'Boxcar',
      varDesc: 'COTT words ' + v, _era: 'pw', _tab: 'Lionel PW - Items', rowId: id, refLink: 'https://cott.example/' + id, kwNum: '' }, extra || {});
    state.masterData = [ROW('6464-425', '1', 'C1', { kwNum: 'KW9' }), ROW('6464-425', '2', 'C2'), ROW('6464-425', '3', 'C3', { kwNum: 'KW7' }),
      ROW('6464-100', '1', 'C9'), ROW('2046', '', 'R2046', { itemType: 'Steam Locomotive' })];
    _rebuildMasterIndex();
    state.personalData = {}; state.wantData = {};

    // ── B · the labels
    out.labels = [rrKwLabel('6464-100', 'KW S3'), rrKwLabel('6464-100', 'KW3'), rrKwLabel('6464-100', 'Sil KW3'), rrKwLabel('6464-425', 'KW4B*'),
      rrKwLabel('6464-425', 'kw 12'), rrKwLabel('6464-425', 'see book'), rrKwLabel('6464-425', 'KW S2')];
    out.parsed = _kwParse(TAB).lines.map(l => l.itemNum + '|' + l.kw + '|' + l.cottRowId);

    // ── B · the switch asks the book question
    reset();
    out.offBefore = rrKwShown();
    showPage('prefs'); buildPrefsPage();
    let cb = document.getElementById('ptog-kwshow');
    cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true }));
    // 2026-12-21 (wanthand gate): a fixed 80 ms lost the race on a loaded machine (red twice in
    // the full run, green alone 5/5) — wait for the book question itself, up to 3 s
    // kwflake: an app request in the middle of the ask (what the heartbeat did by chance) — on purpose
    await vaultPost({ action: 'heartbeat', v: 'test' });
    for (let _w = 0; _w < 60 && !(/page \d+/.test(boxText('rr-kw-ask') || '') && V.calls.length >= 2); _w++) await wait(50);
    out.tickNoPass = { stored: localStorage.getItem('lv_show_kw'), checked: document.getElementById('ptog-kwshow').checked, shown: rrKwShown(),
      box: boxText('rr-kw-ask'), calls: V.calls.slice(), other: V.other.slice() };
    // a wrong answer: counted, another page, tries left
    await answer('300');
    out.wrong1 = { text: boxText('rr-kw-ask'), shown: rrKwShown(), calls: V.calls.slice() };
    // not a number: not counted, same page
    await answer('abc');
    out.notNumber = { wrong: V.wrong, text: boxText('rr-kw-ask') };
    // the right one for page 61
    await answer('6464-175');
    out.right = { text: boxText('rr-kw-ask'), stored: localStorage.getItem('lv_show_kw'), passed: rrKwPassed(), shown: rrKwShown(),
      note: JSON.parse(localStorage.getItem(RR_KW_SHOW.passKey) || 'null'), checked: document.getElementById('ptog-kwshow').checked };
    await wait(50);
    out.bookReadAfterPass = { reads: sheetReads, lines: (_kwBookState.lines || []).length };
    // another person on this device never borrows the pass
    state.user.email = 'someone.else@example.org';
    out.otherPerson = { passed: rrKwPassed(), shown: rrKwShown() };
    state.user.email = EM;

    // three wrong → locked; the switch stays off
    reset();
    rrKwAskBook(); await wait(60);
    await answer('1'); await answer('1'); await answer('1');
    out.locked = { text: boxText('rr-kw-ask'), stored: localStorage.getItem('lv_show_kw'), passed: rrKwPassed(), vault: V.state };
    // already locked: the box says so straight away
    document.querySelectorAll('#rr-kw-ask').forEach(x => x._rrClose ? x._rrClose() : x.remove());
    rrKwAskBook(); await wait(60);
    out.lockedAgain = { text: boxText('rr-kw-ask'), asked: V.calls.indexOf('kw_ask') >= 0 && V.calls.lastIndexOf('kw_ask') > V.calls.lastIndexOf('kw_status') };
    // the Vault can't be reached
    reset(); V.down = true;
    rrKwAskBook(); await wait(60);
    out.down = { text: boxText('rr-kw-ask'), stored: localStorage.getItem('lv_show_kw'), passed: rrKwPassed() };
    // passed on another device: the box only says thank you, and KW numbers come on
    reset('passed');
    rrKwAskBook(); await wait(60);
    out.passedElsewhere = { text: boxText('rr-kw-ask'), passed: rrKwPassed(), stored: localStorage.getItem('lv_show_kw') };
    // one answer at a time
    reset(); rrKwAskBook(); await wait(60);
    V.delay = 150;
    { const b = document.getElementById('rr-kw-ask'); b.querySelector('[data-kw="answer"]').value = '1';
      b.querySelector('[data-kw="check"]').click(); b.querySelector('[data-kw="check"]').click(); b.querySelector('[data-kw="check"]').click(); }
    await wait(300);
    out.oneAtATime = V.calls.filter(c => c === 'kw_answer').length;

    // ── B · at start: the switch follows the account, the pass is asked of the Vault
    reset('passed'); localStorage.setItem('lv_show_kw', 'true');
    window._kwBootTries = 0; await _kwBoot(); await wait(40);
    out.bootPassed = { passed: rrKwPassed(), shown: rrKwShown(), stored: localStorage.getItem('lv_show_kw') };
    reset('open'); localStorage.setItem('lv_show_kw', 'true');
    await _kwBoot(); await wait(40);
    out.bootNotPassed = { passed: rrKwPassed(), stored: localStorage.getItem('lv_show_kw') };

    // ── C · the combined list (the Add screen's one variation list)
    const varsOf = (num) => { wizard.data = { itemNum: num }; wizard.matchedItem = state.masterData.find(m => m.itemNum === num); return _wizVariationRows(num); };
    reset();   // KW off
    _kwUse(TAB);
    const off = varsOf('6464-425');
    out.listOff = off.map(v => v.variation + '|' + v.varDesc + '|' + rrKwTag(v));
    localStorage.setItem(RR_KW_SHOW.passKey, JSON.stringify({ email: EM, at: 1 })); localStorage.setItem('lv_show_kw', 'true');
    const on = varsOf('6464-425');
    out.listOn = on.map(v => v.variation + '|' + v.varDesc + '|' + rrKwTag(v) + '|' + (v.refLink ? 'pic' : 'nopic') + '|' + (v.rowId || '-'));
    out.listOnOf = on.map(v => rrKwOf(v));
    out.cards = await (async () => {
      try { openWizard('collection'); } catch (e) {}
      await wait(250);
      wizard.steps = [{ id: 'variation', title: 'Which variation is it?', type: 'variation', optional: true }, { id: 'zz', type: 'notes', optional: true }];
      wizard.step = 0; wizard.tab = 'collection'; wizard.data = { itemNum: '6464-425' }; wizard.matchedItem = state.masterData[0];
      const _gs = window.getSteps; window.getSteps = () => wizard.steps;
      try { renderWizardStep(); } catch (e) { window.getSteps = _gs; return { err: e.message }; }
      window.getSteps = _gs;
      const b = document.getElementById('var-cards');
      return b ? { n: b.children.length, chips: [...b.querySelectorAll('.rr-kw-chip')].map(x => x.textContent), text: b.textContent.replace(/\s+/g, ' ') } : null;
    })();
    // picking a car only in the book saves its KW number; picking a car COTT has saves COTT's variation
    wizardChooseVariation('KW2');
    out.pickBookOnly = { variation: wizard.data.variation, row: wizard.matchedItem && wizard.matchedItem.rowId };
    wizard.data.variation = ''; wizard.matchedItem = state.masterData[0];
    wizardChooseVariation('2');
    out.pickCott = { variation: wizard.data.variation, row: wizard.matchedItem && wizard.matchedItem.rowId };
    try { if (typeof closeWizard === 'function') closeWizard(); } catch (e) {}
    // the two 6464-100 lists
    out.list100 = varsOf('6464-100').map(v => v.variation + '|' + rrKwTag(v));
    // a number the book does not have is untouched
    out.list2046 = varsOf('2046').length;

    // ── C · owned copies, shown in the book's words
    const copy = (v, id) => ({ itemNum: '6464-425', variation: v, masterRowId: id || 'C1' });
    const view = pd => { const row = rrCopyRow(pd); const v = rrCopyRowView(row, pd); return v ? v.variation + '|' + v.varDesc + '|' + rrKwForCopy(pd) + '|' + rrVarWithKw(pd) : null; };
    out.copies = [view(copy('KW2', 'C1')), view(copy('1', 'C1')), view(copy('3', 'C3')), view(copy('', 'C1'))];
    localStorage.setItem('lv_show_kw', 'false');
    out.copiesOff = [view(copy('KW2', 'C1')), view(copy('1', 'C1'))];

    // ── C · review fixes (2026-12-18): a second book line on the same COTT car; typed KW of a
    // book-only car; another tab's 6464; a saved book-only copy borrows no COTT link; the COTT
    // link keeps COTT's words
    localStorage.setItem(RR_KW_SHOW.passKey, JSON.stringify({ email: EM, at: 1 })); localStorage.setItem('lv_show_kw', 'true');
    _kwUse(TAB);
    out.secondLine = view(copy('KW4', 'C1'));
    out.searchWords = rrKwSearchWords(state.masterData[0], true);
    out.browseWords = rrKwSearchWords(state.masterData[0]);
    { const pd = copy('1', 'C1'); const own = rrCopyRow(pd); const v = rrCopyRowView(own, pd); out.ownRowCurrent = v === own || !!(v && v._kwOver === own); }
    const other = { itemNum: '6464-425', variation: '1', itemType: 'Box Car', roadName: 'New Haven', varDesc: 'MPC words', _era: 'mpc', _tab: 'Lionel MPC-Modern', rowId: 'C1' };
    out.otherTab = { combined: rrKwCombined('6464-425', [other]).length, kw: rrKwOf(other), view: rrKwBookView(other, { itemNum: '6464-425', variation: '1' }) };
    { const pd = copy('KW2', 'C1'); const v = rrCopyRowView(rrCopyRow(pd), pd); out.bookOnlyLink = v ? (v.refLink || '') + '|' + (v.rowId || '') : 'none'; }
    { const tied = varsOf('6464-425')[0]; out.cottWords = String(cottRowWords(tied)); }
    // the switch is drawn as it reads: saved "true" but no pass here → drawn off
    localStorage.removeItem(RR_KW_SHOW.passKey);
    showPage('prefs'); buildPrefsPage();
    out.drawnOff = document.getElementById('ptog-kwshow').checked;
    // a locked account is not asked again on this device
    reset(); window._kwOfferShown = false;
    localStorage.setItem(RR_KW_SHOW.lockKey, JSON.stringify({ email: EM, at: 1 }));
    rrKwOffer('6464-1'); await wait(1700);
    showPage('dashboard'); _kwPaintCard();
    out.lockedQuiet = { offer: !!document.getElementById('rr-kw-offer'), card: !!document.getElementById('rr-kw-card') };
    // another account's answer never clears this account's lock note
    state.user.email = 'b.other@example.org'; V.state = 'open';
    rrKwAskBook(); await wait(80); document.querySelectorAll('#rr-kw-ask').forEach(x => x._rrClose ? x._rrClose() : x.remove());
    state.user.email = EM;
    out.lockKept = !!localStorage.getItem(RR_KW_SHOW.lockKey);
    // another maker's 6464 brings no pop-up
    reset(); window._kwOfferShown = false;
    rrKwOffer('6464-425', other); await wait(1700);
    out.offerOtherTab = !!document.getElementById('rr-kw-offer');
    // the Add box still being typed in ("6464-1" on the way to 6464-100): no pop-up yet
    reset(); window._kwOfferShown = false;
    { const inp = document.createElement('input'); inp.id = 'kw-typing'; document.body.appendChild(inp); inp.value = '6464-10'; inp.focus();
      rrKwOffer('6464-1'); await wait(1700);
      out.whileTyping = { offer: !!document.getElementById('rr-kw-offer'), canAskLater: window._kwOfferShown === false }; inp.remove(); }

    // ── D · the pop-up
    reset();
    window._kwOfferShown = false;
    rrKwOffer('2046'); await wait(1700);
    out.offerNot6464 = boxText('rr-kw-offer');
    rrKwOffer('6464-425'); await wait(1700);
    out.offer = { text: boxText('rr-kw-offer'), buttons: [...(document.querySelectorAll('#rr-kw-offer button[data-kw]') || [])].map(b => b.getAttribute('data-kw')) };
    document.querySelector('#rr-kw-offer [data-kw="what"]').click(); await wait(30);
    const what = document.getElementById('rr-kw-offer');
    out.what = { text: boxText('rr-kw-offer'), link: what && what.querySelector('a') ? what.querySelector('a').getAttribute('href') : '',
      buttons: [...what.querySelectorAll('button[data-kw]')].map(b => b.getAttribute('data-kw')) };
    document.querySelector('#rr-kw-offer [data-kw="yes"]').click(); await wait(80);
    out.yesOpensQuestion = { offer: !!document.getElementById('rr-kw-offer'), ask: boxText('rr-kw-ask') };
    reset();
    window._kwOfferShown = false;
    rrKwOffer('6464-1'); await wait(1700);
    out.offerOnce = !!document.getElementById('rr-kw-offer');
    rrKwOffer('6464-1'); document.getElementById('rr-kw-offer').remove(); await wait(1700);
    out.offerNotTwice = !!document.getElementById('rr-kw-offer');
    window._kwOfferShown = false;
    rrKwOffer('6464-1'); await wait(1700);
    document.querySelector('#rr-kw-offer [data-kw="no"]').click(); await wait(30);
    out.no = { saved: localStorage.getItem(RR_KW_SHOW.askNoKey), stamped: Number(localStorage.getItem(RR_KW_SHOW.askNoKey + '__at')) > 0, box: !!document.getElementById('rr-kw-offer') };
    window._kwOfferShown = false;
    rrKwOffer('6464-1'); await wait(1700);
    out.neverAfterNo = !!document.getElementById('rr-kw-offer');
    localStorage.removeItem(RR_KW_SHOW.askNoKey);
    window._kwOfferShown = false;
    localStorage.setItem(RR_KW_SHOW.passKey, JSON.stringify({ email: EM, at: 1 }));
    rrKwOffer('6464-1'); await wait(1700);
    out.noOfferWhenPassed = !!document.getElementById('rr-kw-offer');
    localStorage.removeItem(RR_KW_SHOW.passKey);
    window._subState = { sub: 'beta', features: [] };
    window._kwOfferShown = false;
    rrKwOffer('6464-1'); await wait(1700);
    out.noOfferWithoutFeature = !!document.getElementById('rr-kw-offer');
    window._subState = { sub: 'beta', features: ['kw_numbers'] };

    // ── D · the dashboard card
    reset();
    showPage('dashboard');
    _kwPaintCard();
    const card = document.getElementById('rr-kw-card');
    out.card = { there: !!card, beforeStats: !!(card && card.nextElementSibling && card.nextElementSibling.id === 'stats-grid'), text: card ? card.textContent.replace(/\s+/g, ' ').trim() : '' };
    card.querySelector('[data-kw="go"]').click(); await wait(80);
    const kwRow = document.getElementById('pref-row-kwshow');
    out.cardGo = { page: !!document.querySelector('#page-prefs.active'), rowOpen: !!(kwRow && kwRow.closest('.pref-section-body') && kwRow.closest('.pref-section-body').style.display !== 'none') };
    showPage('dashboard'); _kwPaintCard();
    document.querySelector('#rr-kw-card [data-kw="close"]').click(); await wait(20);
    out.cardClosed = { saved: localStorage.getItem(RR_KW_SHOW.cardKey), gone: !document.getElementById('rr-kw-card') };
    _kwPaintCard();
    out.cardStaysClosed = !document.getElementById('rr-kw-card');
    localStorage.removeItem(RR_KW_SHOW.cardKey);
    localStorage.setItem(RR_KW_SHOW.passKey, JSON.stringify({ email: EM, at: 1 }));
    _kwPaintCard();
    out.noCardWhenPassed = !document.getElementById('rr-kw-card');

    // ── D · the book is read only when KW numbers are on
    reset(); localStorage.removeItem(RR_KW_BOOK.cacheKey);
    sheetReads = 0;
    await rrKwBookLoad(true);
    out.readsWhenOff = sheetReads;
    localStorage.setItem(RR_KW_SHOW.passKey, JSON.stringify({ email: EM, at: 1 })); localStorage.setItem('lv_show_kw', 'true');
    await rrKwBookLoad(true);
    out.readsWhenOn = sheetReads;
    await rrKwBookLoad();
    out.readsSaved = sheetReads;
    reset();
    return out;
  });

  console.log('== B · labels and the book question ==');
  T('B1 labels: 6464-100 silver "Sil KW3", orange "Ora KW3"; Gerry\'s words kept; "*" dropped; junk refused',
    JSON.stringify(r.labels) === JSON.stringify(['Sil KW3', 'Ora KW3', 'Sil KW3', 'KW4B', 'KW12', '', 'KW S2']), r.labels);
  T('B2 the tab is read by its header words (a line without a KW number is left out)',
    JSON.stringify(r.parsed) === JSON.stringify(['6464-425|KW1|C1', '6464-425|KW2|', '6464-425|KW3|C2', '6464-425|KW4|C1', '6464-100|KW S1|', '6464-100|KW1|']), r.parsed);
  T('B3 ticking the switch without the pass: it flips back off and the book question opens',
    r.offBefore === false && r.tickNoPass.stored === 'false' && r.tickNoPass.checked === false && r.tickNoPass.shown === false
    && /page 55/.test(r.tickNoPass.box || '') && JSON.stringify(r.tickNoPass.calls) === '["kw_status","kw_ask"]', r.tickNoPass);
  T('B3b an app request in the middle (the heartbeat) is answered but not counted as a KW request',
    JSON.stringify(r.tickNoPass.calls) === '["kw_status","kw_ask"]' && (r.tickNoPass.other || []).indexOf('heartbeat') >= 0, r.tickNoPass);
  T('B4 a wrong answer: another page, "2 tries left", KW still off',
    /isn’t the car on that page/.test(r.wrong1.text) && /page 61/.test(r.wrong1.text) && /2 tries left/.test(r.wrong1.text) && r.wrong1.shown === false, r.wrong1);
  T('B5 not a number is not counted (same page)', r.notNumber.wrong === 1 && /page 61/.test(r.notNumber.text), r.notNumber);
  T('B6 the right answer ("6464-175"): thank you, the pass noted for THIS account, the switch on',
    /KW numbers are on/.test(r.right.text) && r.right.stored === 'true' && r.right.passed && r.right.shown && r.right.checked
    && r.right.note && r.right.note.email === 'kwbook.tester@example.org', r.right);
  T('B7 the book is read once the pass is in', r.bookReadAfterPass.reads >= 1 && r.bookReadAfterPass.lines === 6, r.bookReadAfterPass);
  T('B8 another person signed in on the device does not borrow the pass', r.otherPerson.passed === false && r.otherPerson.shown === false, r.otherPerson);
  T('B9 three wrong: locked, "email support@therailroster.com", the switch stays off',
    /locked for your account after 3 tries/.test(r.locked.text) && /support@therailroster\.com/.test(r.locked.text) && r.locked.stored === 'false' && !r.locked.passed && r.locked.vault === 'locked', r.locked);
  T('B10 already locked: the box says so at once (no new page asked)', /locked for your account/.test(r.lockedAgain.text) && !r.lockedAgain.asked, r.lockedAgain);
  T('B11 the Vault can\'t be reached: "try again later", the switch stays off', /try again later/.test(r.down.text) && r.down.stored === 'false' && !r.down.passed, r.down);
  T('B12 passed on another device: thank you, KW numbers on, no question', /KW numbers are on/.test(r.passedElsewhere.text) && r.passedElsewhere.passed && r.passedElsewhere.stored === 'true', r.passedElsewhere);
  T('B13 one answer at a time (three quick clicks = one answer sent)', r.oneAtATime === 1, r.oneAtATime);
  T('B14 at start: switch on + passed in the Vault → on here too', r.bootPassed.passed && r.bootPassed.shown && r.bootPassed.stored === 'true', r.bootPassed);
  T('B15 at start: switch on but not passed → the switch goes off', !r.bootNotPassed.passed && r.bootNotPassed.stored === 'false', r.bootNotPassed);

  console.log('== C · the combined list and owned copies ==');
  T('C1 KW off: today\'s list, COTT\'s words, no KW number', JSON.stringify(r.listOff) === JSON.stringify(['1|COTT words 1|', '2|COTT words 2|', '3|COTT words 3|']), r.listOff);
  T('C2 KW on: the book\'s order and words; COTT\'s row + picture where COTT has the car; the book-only car carries its KW as the variation; COTT\'s other car last, COTT words, no KW',
    JSON.stringify(r.listOn) === JSON.stringify(['1|BOOK one|KW1|pic|C1', 'KW2|BOOK two||nopic|-', '2|BOOK three|KW3|pic|C2', 'KW4|BOOK four||nopic|-', '3|COTT words 3||pic|C3']), r.listOn);
  T('C3 the book\'s number wins over the old column (C1 said KW9; C3\'s KW7 is not in the book → none)',
    JSON.stringify(r.listOnOf) === JSON.stringify(['KW1', 'KW2', 'KW3', 'KW4', '']), r.listOnOf);
  T('C4 the Add screen draws the five cards with the book\'s words and the KW chips',
    r.cards && r.cards.n === 5 && JSON.stringify(r.cards.chips) === '["KW1","KW3"]' && /BOOK two/.test(r.cards.text) && /COTT words 3/.test(r.cards.text), r.cards);
  T('C5 picking a car only in the book saves its KW number', r.pickBookOnly.variation === 'KW2', r.pickBookOnly);
  T('C6 picking a car COTT has saves COTT\'s variation and its own row', r.pickCott.variation === '2' && r.pickCott.row === 'C2', r.pickCott);
  T('C7 6464-100: the silver list reads "Sil KW1", the orange "Ora KW1" (Gerry Worner\'s labels)',
    JSON.stringify(r.list100) === JSON.stringify(['Sil KW1|', 'Ora KW1|', '1|']), r.list100);
  T('C8 a number the book does not have is untouched', r.list2046 === 0, r.list2046);
  T('C9 owned copies: a book-only car in the book\'s words ("KW2"); a COTT car in the book\'s words with its KW beside; COTT\'s other car as before; "not sure" borrows nothing',
    JSON.stringify(r.copies) === JSON.stringify(['KW2|BOOK two||KW2', '1|BOOK one|KW1|1 · KW1', '3|COTT words 3||3', '|||']), r.copies);
  T('C10 KW off: owned copies exactly as before', JSON.stringify(r.copiesOff) === JSON.stringify(['KW2|||KW2', '1|COTT words 1||1']), r.copiesOff);

  T('C11 a second book line on the same COTT car is a card of its own, saved with its KW, shown in its own words',
    r.secondLine === 'KW4|BOOK four||KW4', r.secondLine);
  T('C12 the Add search finds a number by a typed KW of a car only in the book ("kw2", "kw4")',
    /\bkw1\b/.test(r.searchWords) && /\bkw2\b/.test(r.searchWords) && /\bkw4\b/.test(r.searchWords), r.searchWords);
  T('C12b Browse / My Collection: a row matches only its OWN KW (not the number\'s other cars)', r.browseWords === 'kw1', r.browseWords);
  T('C12c the catalog-entry chooser still knows a copy\'s own row with the book\'s words laid over it', r.ownRowCurrent === true, r.ownRowCurrent);
  T('C13 another tab\'s 6464 is left alone (no combined list, no KW, no book words)',
    r.otherTab.combined === 1 && r.otherTab.kw === '' && r.otherTab.view === null, r.otherTab);
  T('C14 a saved book-only car never shows another car\'s COTT link or Row ID', r.bookOnlyLink === '|', r.bookOnlyLink);
  T('C15 the COTT link of a car shown in the book\'s words is still built from COTT\'s words', /COTT words 1/.test(r.cottWords) && !/BOOK/.test(r.cottWords), r.cottWords);
  T('C16 the switch is drawn as it reads: saved on, but no pass on this device → drawn off', r.drawnOff === false, r.drawnOff);
  T('C17 a locked account is not asked again on this device (no pop-up, no card)', !r.lockedQuiet.offer && !r.lockedQuiet.card, r.lockedQuiet);
  T('C17b another account on the device never clears this account\'s lock note', r.lockKept === true, r.lockKept);
  T('C18 another maker\'s 6464 brings no pop-up', r.offerOtherTab === false, r.offerOtherTab);
  T('C19 not while the member is still typing another number — and it can ask later', !r.whileTyping.offer && r.whileTyping.canAskLater, r.whileTyping);

  console.log('== D · the pop-up, the card, reading the book ==');
  T('D1 not a 6464: no pop-up', r.offerNot6464 === null, r.offerNot6464);
  T('D2 the first 6464: "Do you use the KW numbering system?" with No / What is it? / Yes',
    /Do you use the KW numbering system\?/.test(r.offer.text || '') && JSON.stringify(r.offer.buttons) === '["x","no","what","yes"]', r.offer);
  T('D3 "What is it?": the book in our words and the Klaassen link, then Yes / No',
    /by Terral Klaassen and Gerry Worner\./.test(r.what.text)   /* [stated] Brad 2026-12-18 20:49 CT "Say by terral klassen and Gerry worner" */ && r.what.link === 'https://www.klaassentrainsandhobbies.com' && JSON.stringify(r.what.buttons) === '["x","no","yes"]', r.what);
  T('D4 "Yes" opens the book question', !r.yesOpensQuestion.offer && /page \d+/.test(r.yesOpensQuestion.ask || ''), r.yesOpensQuestion);
  T('D5 once per app open', r.offerOnce === true && r.offerNotTwice === false, [r.offerOnce, r.offerNotTwice]);
  T('D6 "No": saved for the account (stamped, so every device follows), never asked again',
    r.no.saved === 'true' && r.no.stamped && !r.no.box && r.neverAfterNo === false, [r.no, r.neverAfterNo]);
  T('D7 no pop-up for an account that already passed, or without the KW feature', r.noOfferWhenPassed === false && r.noOfferWithoutFeature === false, [r.noOfferWhenPassed, r.noOfferWithoutFeature]);
  T('D8 the dashboard card sits above the stats and says what it is', r.card.there && r.card.beforeStats && /KW numbers for 6464 boxcars/.test(r.card.text), r.card);
  T('D9 its button opens Preferences at the switch (its section opened)', r.cardGo.page && r.cardGo.rowOpen, r.cardGo);
  T('D10 closing the card is saved and it stays closed; no card once passed',
    r.cardClosed.saved === 'true' && r.cardClosed.gone && r.cardStaysClosed && r.noCardWhenPassed, [r.cardClosed, r.cardStaysClosed, r.noCardWhenPassed]);
  T('D11 the book is read only when KW numbers are on, then from the saved copy', r.readsWhenOff === 0 && r.readsWhenOn === 1 && r.readsSaved === 1, [r.readsWhenOff, r.readsWhenOn, r.readsSaved]);
  T('D12 no page errors', errs.length === 0, errs.slice(0, 5));

  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
