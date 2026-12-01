#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// SWAP ITEM # AND MFR # — ONCE, FOR ONE MEMBER — 2026-11-30 (swaponce)
// (real Chromium, the REAL app, a stand-in Google sheet)   PLAN_2026-11-30_TONY_SWAP_ONCE.md
//
// One member imported his six-digit inventory number (000123) into Item # and the
// maker numbers into a custom column named MFR #. swap-once.js puts them the right
// way round, once, for him only. The checks read the STAND-IN SHEET (the truth); the
// stand-in stores values the way Google does (USER_ENTERED turns 1,234 into 1234 and
// 37-1 into a date; RAW keeps them).
//   S1  an account whose fingerprint is not on the list: no card, no swap
//   S2  his account: the card on My Collection names the column
//   S3  the preview lists every item to swap (24) and writes NOTHING
//   S4  the swap: a copy of My Collection first (identical to before); every item
//       swapped by inventory ID — the maker number in Item #, his number in the
//       column WITH its zeros (000101, text); 1,234 and 37-1 stay exactly that; a
//       catalog match made by his number taken off with the variation IT filled in
//       (one he typed himself kept; a box carrying it loses it too; era Manual, his
//       words and road name kept), a
//       match to the maker number kept; already-right and blank items left exactly
//       as they are; "n/a" swapped as it is; a box named after the number follows it
//       (000130-BOX → WK37-BOX), and so do its For Sale listing and its instruction
//       sheet; a set whose pieces SHARE one number keeps its box (listed); the column
//       is renamed Inv #; the log says done; the card offers Put it back
//   S5  two presses of Swap: one swap (the claim is read back three times — made, before the copy, before the log — never six)
//   S6  an item changed somewhere else after the preview is left alone (the others
//       are swapped)
//   S7  a swap that stops part-way (some items written): the card says so; Finish
//       completes it exactly — 1,234 still exactly that (the log kept it as written)
//   S7b …or Put it back undoes exactly what was written
//   S8  Put it back after a finished swap: every tab cell-for-cell as before; the
//       column is MFR # again; ONCE — no offer again, and a second swap is refused
//   S8b Put it back never overwrites a cell changed after the swap, leaves that item
//       WHOLE (never half back), says so, and keeps the log (so it can be tried again)
//   S9  two columns whose names say maker number: it asks which (never guesses)
//   S10 a row put in above them in the sheet after the preview: every item is still
//       found by its inventory ID and swapped; that row gone again before Put it back:
//       found again and put back
//   S11 another screen claims the swap at the same moment: this one stops — no head
//       written over that screen's, no copy made, nothing written
//   S12 an item with no picture link keeps its pictures: its photo cell is pinned to
//       the folder they are in now; Put it back empties it again
//   S13 a claim left by a screen that closed before writing: a fresh one is respected
//       (no card, Swap stops); one older than 10 minutes is taken over
//   S14 the log write itself fails: no cell written; the claim ages out and the swap
//       can be done after all (with a fresh copy)
//   S15 the claim lost after the copy is made: stops before the log, nothing written
//   S16 every item changed elsewhere: nothing written and its own claim given up; a
//       claim another screen holds by then is never cleared
//   S17 his account says done and the log was deleted by hand: no card, no second swap
//   S18 a photo added on his phone after the preview is never overwritten by a pin
//   S19 the log tab is made wide enough for the claim's column M, and an older,
//       narrower log tab is widened (Google refuses a write past a tab's edge); its
//       rows are sized for the picture pins too (S4, S12, S13 with P20–P22)
//   S20 another screen FINISHES the swap while this one looks up pictures: this one
//       stops ("already done"); that swap's log and copy are left exactly as they are
//   S21 …or just before this one makes its copy: the same
//   S22 a catalog match by Row ID whose row is not loaded is never judged: it stays
//   PLANTED  P1–P36, one per claim — each must turn a check red.
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs');
const W = require('./lib/swap-once-world.js');
const { plantsOn, plantsSkipped } = require('./lib/plants.js');
if (!W.pw) { console.log('FAILED  —  swap_once_tests needs playwright and it is not installed.'); process.exit(1); }
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail))); cond ? pass++ : fail++; }

const READ = () => {
  const c = (inv, f) => __cell(PERSONAL_TAB, __rowOf(inv), f);
  const S = window.__sheet;
  return {
    tabs: Object.keys(S.tabs),
    i1: [c('INV-1', 'itemNum'), c('INV-1', 'custom3')],
    linked: { mk: c('INV-15', 'masterKey'), era: c('INV-15', 'era'), desc: c('INV-15', 'description'), num: c('INV-15', 'itemNum'), v: c('INV-15', 'variation'), road: c('INV-15', 'roadName') },
    right: { mk: c('INV-18', 'masterKey'), era: c('INV-18', 'era'), num: c('INV-18', 'itemNum'), v: c('INV-18', 'variation') },
    same: [c('INV-19', 'itemNum'), c('INV-19', 'custom3')],
    dash: { num: c('INV-23', 'itemNum'), mk: c('INV-23', 'masterKey'), era: c('INV-23', 'era') },
    rid: { num: c('INV-24', 'itemNum'), rid: c('INV-24', 'masterRowId'), era: c('INV-24', 'era') },
    own: { num: c('INV-26', 'itemNum'), v: c('INV-26', 'variation'), mk: c('INV-26', 'masterKey'), era: c('INV-26', 'era') },
    box15: { num: c('INV-33', 'itemNum'), v: c('INV-33', 'variation') },
    ridGone: { num: c('INV-25', 'itemNum'), rid: c('INV-25', 'masterRowId'), era: c('INV-25', 'era') },
    blank: [c('INV-13', 'itemNum'), c('INV-13', 'custom3')],
    na: [c('INV-14', 'itemNum'), c('INV-14', 'custom3')],
    odd: [c('INV-16', 'itemNum'), c('INV-17', 'itemNum'), c('INV-16', 'custom3')],
    box: c('INV-31', 'itemNum'), setbox: c('INV-22', 'itemNum'), set: [c('INV-20', 'itemNum'), c('INV-21', 'itemNum')],
    fs: (S.tabs['For Sale'].rows[1] || [])[0],
    is: (S.tabs['Instruction Sheets'].rows[1] || []).slice(0, 2),
    label: rrPrefRead('lv_label_custom3'),
    done: rrPrefRead('rr_swap_once_done') || '',
    status: S.tabs['Swap log'] ? (S.tabs['Swap log'].rows[0] || [])[1] : null,
    backupSame: S.tabs['Before swap'] ? JSON.stringify(S.tabs['Before swap'].rows) === JSON.stringify(window.__orig[PERSONAL_TAB].rows) : false,
    asBefore: ['My Collection', 'For Sale', 'Instruction Sheets'].every(k => JSON.stringify(S.tabs[k].rows) === JSON.stringify(window.__orig[k].rows)),
    card: window.__card(),
    m1Reads: S.calls.filter(x => /^GET \/values\/Swap log!M1/.test(x)).length,
    begun: window.__begun,
    toasts: window.__toasts || [],
  };
};

// Another screen FINISHES the swap while this one is still on its way ('photo':
// during the picture look-ups; 'backup': just before the copy is made). This one must
// never touch that finished swap: its log and its copy of the list stay as they are.
const RACE = async (when) => {
    const S = window.__sheet, iso = new Date().toISOString();
    const finishA = () => {   // screen A's finished swap, as it lands in the sheet (M1 keeps whatever is there)
      const L = S.tabs['Swap log'] || (S.tabs['Swap log'] = { id: 900, grid: { rows: 1000, cols: 14 }, rows: [] });
      const m1 = ((L.rows[0] || [])[12]) || '';
      L.rows = [['Status', 'done', 'Started', iso, 'Column', 'custom3', 'Old name', 'MFR #', 'Changes', 2, 'New name', 'Inv #', m1],
                ['Tab', 'Row', 'Owner column', 'Owner', 'Cell column', 'Before', 'After', 'Item'],
                ['My Collection', '2', 'X', 'INV-1', 'Y', '000101', 'ATH1001', 'INV-1']];
      if (S.tabs['Before swap']) delete S.tabs['Before swap'];
      S.tabs['Before swap'] = { id: 901, grid: { rows: 1000, cols: 60 }, rows: JSON.parse(JSON.stringify(window.__orig[PERSONAL_TAB].rows)) };
    };
    let fired = false;
    if (when === 'photo') window.rrCopyFolderLink = async function () { if (!fired) { fired = true; finishA(); } return ''; };
    await rrSwapOnceOpen();
    if (when === 'backup') window.__onM1 = { at: (S.m1 || 0) + 2, fn: finishA };
    await rrSwapOnceGo();
    window.__onM1 = null;
    const L = S.tabs['Swap log'];
    return { status: (L.rows[0] || [])[1], logRows: L.rows.length, head: (L.rows[0] || []).slice(0, 12).join('|'),
             copySame: JSON.stringify(S.tabs['Before swap'].rows) === JSON.stringify(window.__orig[PERSONAL_TAB].rows),
             listSame: JSON.stringify(S.tabs[PERSONAL_TAB].rows) === JSON.stringify(window.__orig[PERSONAL_TAB].rows),
             copyId: S.tabs['Before swap'].id,   // 901 = screen A's copy, never replaced
             msg: (document.getElementById('rr-swap-once-msg') || {}).textContent || '' };
  };
const WALKS = {
  async other(pg, r) {
    r.s1 = await pg.evaluate(async () => {
      window.__signIn('someone.else@example.test');
      await rrSwapOnceOffer(); await rrSwapOnceOpen();
      return { card: window.__card(), fits: await rrSwapOnceFits(), preview: !!document.getElementById('rr-swap-once-preview'), writes: window.__sheet.writes };
    });
    await pg.evaluate(() => window.__signIn('tester@example.test'));
  },
  async offer(pg, r) {
    r.s2 = await pg.evaluate(async () => { await rrSwapOnceOffer(); const c = document.getElementById('rr-swap-once-card'); return { mode: window.__card(), text: c ? c.textContent : '' }; });
    r.s3 = await pg.evaluate(async () => {
      await rrSwapOnceOpen();
      const ov = document.getElementById('rr-swap-once-preview');
      return { rows: ov ? ov.querySelectorAll('tbody tr').length : 0, text: ov ? ov.textContent : '', writes: window.__sheet.writes,
        posts: window.__sheet.calls.filter(c => /^POST/.test(c)).length, same: JSON.stringify(window.__sheet.tabs) === JSON.stringify(window.__orig) };
    });
  },
  async swap(pg, r) {
    await pg.evaluate(async () => { if (!document.getElementById('rr-swap-once-preview')) await rrSwapOnceOpen(); });
    // two presses: count how many times a swap BEGINS (its first look at the log)
    await pg.evaluate(async () => {
      const real = window._swPhotoPins; window.__begun = 0;   // once per swap that gets past its first look
      window._swPhotoPins = function () { window.__begun++; return real.apply(this, arguments); };
      await Promise.all([rrSwapOnceGo(), rrSwapOnceGo()]);
      window._swPhotoPins = real;
    });
    r.s4 = await pg.evaluate(READ);
  },
  async elsewhere(pg, r) {
    r.s6 = await pg.evaluate(async () => {
      await rrSwapOnceOpen();
      const t = window.__sheet.tabs[PERSONAL_TAB]; t.rows[__rowOf('INV-2') - 1][PERSONAL_FIELD_INDEX.itemNum] = '000999';
      await rrSwapOnceGo();
      return { i2: [__cell(PERSONAL_TAB, __rowOf('INV-2'), 'itemNum'), __cell(PERSONAL_TAB, __rowOf('INV-2'), 'custom3')],
               i3: __cell(PERSONAL_TAB, __rowOf('INV-3'), 'itemNum'), toasts: window.__toasts || [] };
    });
  },
  // part-way: whole items, at most 3 cells per request (one item each); writes in a
  // swap are 1 the token, 2 the 'starting' head, 3 the log, 4+ the cells — so +5 fails the 2nd cell request
  async half(pg, r) {
    r.s7 = await pg.evaluate(async () => {
      RR_SWAP_ONCE.batch = 3; window.__failOnWrite = window.__sheet.writes + 5;
      await rrSwapOnceOpen(); await rrSwapOnceGo();
      window.__failOnWrite = 0;
      await rrSwapOnceReadLog(true); await rrSwapOnceOffer();
      const c = (inv, f) => __cell(PERSONAL_TAB, __rowOf(inv), f);
      const mid = { card: window.__card(), status: (window.__sheet.tabs['Swap log'].rows[0] || [])[1], first: c('INV-1', 'itemNum'), last: c('INV-12', 'itemNum') };
      await rrSwapOnceFinish();
      return { mid };
    });
    Object.assign(r.s7, await pg.evaluate(READ));
  },
  async halfBack(pg, r) {
    r.s7b = await pg.evaluate(async () => {
      RR_SWAP_ONCE.batch = 3; window.__failOnWrite = window.__sheet.writes + 5;
      await rrSwapOnceOpen(); await rrSwapOnceGo();
      window.__failOnWrite = 0;
      const mid = { first: __cell(PERSONAL_TAB, __rowOf('INV-1'), 'itemNum'), last: __cell(PERSONAL_TAB, __rowOf('INV-12'), 'itemNum') };
      await rrSwapOnceUndo();
      return { mid };
    });
    Object.assign(r.s7b, await pg.evaluate(READ));
  },
  async back(pg, r) {
    await pg.evaluate(async () => { await rrSwapOnceOpen(); await rrSwapOnceGo(); });
    await pg.evaluate(async () => { await rrSwapOnceUndo(); sessionStorage.clear(); await rrSwapOnceReadLog(true); await rrSwapOnceOffer(); });
    r.s8 = await pg.evaluate(READ);
    r.s8.again = await pg.evaluate(async () => {
      const w = window.__sheet.writes, p = window.__sheet.calls.filter(c => /^POST/.test(c)).length;
      rrSwapOncePreview('custom3'); await rrSwapOnceGo();
      return { writes: window.__sheet.writes - w, posts: window.__sheet.calls.filter(c => /^POST/.test(c)).length - p, msg: (document.getElementById('rr-swap-once-msg') || {}).textContent || '' };
    });
  },
  async backKeeps(pg, r) {
    await pg.evaluate(async () => { await rrSwapOnceOpen(); await rrSwapOnceGo(); });
    r.s8b = await pg.evaluate(async () => {
      const t = window.__sheet.tabs[PERSONAL_TAB]; t.rows[__rowOf('INV-4') - 1][PERSONAL_FIELD_INDEX.itemNum] = 'ATH9999';   // he fixed one by hand
      window.__toasts = [];
      await rrSwapOnceUndo();
      return { i4: __cell(PERSONAL_TAB, __rowOf('INV-4'), 'itemNum'), i4c: __cell(PERSONAL_TAB, __rowOf('INV-4'), 'custom3'), i5: __cell(PERSONAL_TAB, __rowOf('INV-5'), 'itemNum'),
               status: (window.__sheet.tabs['Swap log'].rows[0] || [])[1], toasts: window.__toasts || [] };
    });
  },
  async two(pg, r) {
    r.s9 = await pg.evaluate(async () => {
      const w0 = window.__sheet.writes;
      rrPrefWrite('lv_label_custom4', 'Mfg No'); rrPrefWrite('lv_custom4_enabled', 'true');
      document.querySelectorAll('#rr-swap-once-preview, #rr-swap-once-pick').forEach(e => e.remove());
      await rrSwapOnceOpen();
      const pick = document.getElementById('rr-swap-once-pick');
      return { pick: !!pick, names: pick ? Array.from(pick.querySelectorAll('button')).map(b => b.textContent) : [], preview: !!document.getElementById('rr-swap-once-preview'), writes: window.__sheet.writes - w0 };
    });
  },
  async moved(pg, r) {
    r.s10 = await pg.evaluate(async () => {
      await rrSwapOnceOpen();
      const t = window.__sheet.tabs[PERSONAL_TAB];
      const blankRow = t.rows[1].map(() => '');
      blankRow[PERSONAL_FIELD_INDEX.inventoryId] = 'INV-OTHER'; blankRow[PERSONAL_FIELD_INDEX.itemNum] = 'X1';
      t.rows.splice(1, 0, blankRow);                   // a row put in near the top: every row below moves down one
      await rrSwapOnceGo();
      const c = (inv, f) => __cell(PERSONAL_TAB, __rowOf(inv), f);
      const after = { i1: c('INV-1', 'itemNum'), i12: c('INV-12', 'itemNum'), box: c('INV-31', 'itemNum'), other: c('INV-OTHER', 'itemNum'), status: (window.__sheet.tabs['Swap log'].rows[0] || [])[1] };
      t.rows.splice(1, 1);                             // and it goes again: every row moves back up
      await rrSwapOnceUndo();
      return { after, back: { i1: c('INV-1', 'itemNum'), i1c: c('INV-1', 'custom3'), i12: c('INV-12', 'itemNum'), box: c('INV-31', 'itemNum'), status: (window.__sheet.tabs['Swap log'].rows[0] || [])[1] } };
    });
  },
  async race(pg, r) {
    r.s11 = await pg.evaluate(async () => {
      await rrSwapOnceOpen();
      window.__stealToken = true;
      await rrSwapOnceGo();
      window.__stealToken = false;
      return { i1: __cell(PERSONAL_TAB, __rowOf('INV-1'), 'itemNum'), msg: (document.getElementById('rr-swap-once-msg') || {}).textContent || '',
               backup: !!window.__sheet.tabs['Before swap'], head: ((window.__sheet.tabs['Swap log'] || { rows: [] }).rows[0] || [])[1] || '', same: JSON.stringify(window.__sheet.tabs[PERSONAL_TAB].rows) === JSON.stringify(window.__orig[PERSONAL_TAB].rows) };
    });
  },
  // a claim left by a screen that closed before writing anything: a fresh one is
  // respected (no card, Swap stops); one older than staleMin is taken over
  async stale(pg, r) {
    r.s13 = await pg.evaluate(async () => {
      const S = window.__sheet;
      const put = (iso) => { S.tabs['Swap log'] = { id: 777, grid: { rows: 1000, cols: 12 }, rows: [['Status', 'starting', 'Started', iso]] }; };   // an older, narrower log tab
      put(new Date().toISOString());
      await rrSwapOnceReadLog(true); await rrSwapOnceOffer();
      const freshCard = window.__card();
      await rrSwapOnceOpen(); await rrSwapOnceGo();
      const fresh = { card: freshCard, i1: __cell(PERSONAL_TAB, __rowOf('INV-1'), 'itemNum'), msg: (document.getElementById('rr-swap-once-msg') || {}).textContent || '' };
      put(new Date(Date.now() - 60 * 60000).toISOString());
      S.tabs['Before swap'] = { id: 778, grid: { rows: 1000, cols: 60 }, rows: [['an old copy']] };   // left by that try
      document.querySelectorAll('#rr-swap-once-preview').forEach(e => e.remove());
      await rrSwapOnceReadLog(true); await rrSwapOnceOffer();
      const oldCard = window.__card();
      await rrSwapOnceOpen(); await rrSwapOnceGo();
      return { fresh, old: { card: oldCard, i1: __cell(PERSONAL_TAB, __rowOf('INV-1'), 'itemNum'), status: (S.tabs['Swap log'].rows[0] || [])[1],
        backupSame: JSON.stringify(S.tabs['Before swap'].rows) === JSON.stringify(window.__orig[PERSONAL_TAB].rows) } };
    });
  },
  async logFail(pg, r) {
    r.s14 = await pg.evaluate(async () => {
      const S = window.__sheet;
      await rrSwapOnceOpen();
      window.__failOnWrite = S.writes + 3;          // 1 the token, 2 the 'starting' head, 3 the log
      await rrSwapOnceGo();
      window.__failOnWrite = 0;
      const mid = { same: JSON.stringify(S.tabs[PERSONAL_TAB].rows) === JSON.stringify(window.__orig[PERSONAL_TAB].rows), status: (S.tabs['Swap log'].rows[0] || [])[1] };
      S.tabs['Swap log'].rows[0][3] = new Date(Date.now() - 60 * 60000).toISOString();   // an hour later
      await rrSwapOnceReadLog(true); await rrSwapOnceOffer();
      mid.card = window.__card();
      await rrSwapOnceOpen(); await rrSwapOnceGo();
      return { mid, i1: __cell(PERSONAL_TAB, __rowOf('INV-1'), 'itemNum'), status: (S.tabs['Swap log'].rows[0] || [])[1],
               backupSame: JSON.stringify(S.tabs['Before swap'].rows) === JSON.stringify(window.__orig[PERSONAL_TAB].rows) };
    });
  },
  async claimLost(pg, r) {
    r.s15 = await pg.evaluate(async () => {
      const S = window.__sheet;
      await rrSwapOnceOpen();
      window.__stealFrom = (S.m1 || 0) + 3;          // made and before the copy: fine; the look before the log: lost
      await rrSwapOnceGo();
      window.__stealFrom = 0;
      return { same: JSON.stringify(S.tabs[PERSONAL_TAB].rows) === JSON.stringify(window.__orig[PERSONAL_TAB].rows),
               status: (S.tabs['Swap log'].rows[0] || [])[1], logRows: S.tabs['Swap log'].rows.length, msg: (document.getElementById('rr-swap-once-msg') || {}).textContent || '' };
    });
  },
  async nothingClear(pg, r) {
    r.s16 = await pg.evaluate(async () => {
      const S = window.__sheet, t = S.tabs[PERSONAL_TAB];
      await rrSwapOnceOpen();
      t.rows.slice(1).forEach(row => { row[PERSONAL_FIELD_INDEX.itemNum] = 'CHANGED'; });   // every item changed elsewhere
      const c0 = S.calls.filter(c => /:clear/.test(c)).length;
      await rrSwapOnceGo();
      return { clears: S.calls.filter(c => /:clear/.test(c)).length - c0, logRows: S.tabs['Swap log'].rows.length, num: __cell(PERSONAL_TAB, 2, 'itemNum'),
               msg: (document.getElementById('rr-swap-once-msg') || {}).textContent || '' };
    });
  },
  async nothingKeep(pg, r) {
    r.s16b = await pg.evaluate(async () => {
      const S = window.__sheet, t = S.tabs[PERSONAL_TAB];
      await rrSwapOnceOpen();
      t.rows.slice(1).forEach(row => { row[PERSONAL_FIELD_INDEX.itemNum] = 'CHANGED'; });
      window.__stealFrom = (S.m1 || 0) + 2;          // by the time it gives up, another screen holds the claim
      const c0 = S.calls.filter(c => /:clear/.test(c)).length;
      await rrSwapOnceGo();
      window.__stealFrom = 0;
      return { clears: S.calls.filter(c => /:clear/.test(c)).length - c0, logRows: S.tabs['Swap log'].rows.length };
    });
  },
  async doneNoLog(pg, r) {
    r.s17 = await pg.evaluate(async () => {
      const S = window.__sheet;
      rrPrefWrite('rr_swap_once_done', new Date().toISOString());
      await rrSwapOnceReadLog(true); await rrSwapOnceOffer();
      const card = window.__card(), w = S.writes, p = S.calls.filter(c => /^POST/.test(c)).length;
      rrSwapOncePreview('custom3'); await rrSwapOnceGo();
      return { card, writes: S.writes - w, posts: S.calls.filter(c => /^POST/.test(c)).length - p, msg: (document.getElementById('rr-swap-once-msg') || {}).textContent || '' };
    });
  },
  async photoKept(pg, r) {
    r.s18 = await pg.evaluate(async () => {
      window.rrCopyFolderLink = async function (num, inv) { return (num === '000101' && inv === 'INV-1') ? 'https://drive.google.com/drive/folders/F000101' : ''; };
      await rrSwapOnceOpen();
      window.__sheet.tabs[PERSONAL_TAB].rows[__rowOf('INV-1') - 1][PERSONAL_FIELD_INDEX.photoItem] = 'https://drive.google.com/drive/folders/FROM-HIS-PHONE';
      await rrSwapOnceGo();
      return { photo: __cell(PERSONAL_TAB, __rowOf('INV-1'), 'photoItem'), num: __cell(PERSONAL_TAB, __rowOf('INV-1'), 'itemNum') };
    });
  },
  async raceDone(pg, r) { r.s20 = await pg.evaluate(RACE, 'photo'); },
  async raceBackup(pg, r) { r.s21 = await pg.evaluate(RACE, 'backup'); },
  async photo(pg, r) {
    r.s12 = await pg.evaluate(async () => {
      window.rrCopyFolderLink = async function (num, inv) { return (num === '000101' && inv === 'INV-1') ? 'https://drive.google.com/drive/folders/F000101' : ''; };
      RR_SWAP_ONCE.logRows = 1; RR_SWAP_ONCE.logSpare = 0;   // the log tab exactly as big as its rows
      await rrSwapOnceOpen(); await rrSwapOnceGo();
      const swapped = __cell(PERSONAL_TAB, __rowOf('INV-1'), 'photoItem');
      await rrSwapOnceUndo();
      return { swapped, back: __cell(PERSONAL_TAB, __rowOf('INV-1'), 'photoItem') || '', num: __cell(PERSONAL_TAB, __rowOf('INV-1'), 'itemNum') };
    });
  },
};
async function run(browser, planted, walks) {
  const { pg, errs } = await W.boot(browser, planted);
  const r = {};
  try { for (const w of walks) await WALKS[w](pg, r); } catch (e) { r.walkErr = e.message.slice(0, 200); }
  r.errs = errs; await pg.close();
  return r;
}
const CHECK = {
  s1: r => !!(r.s1 && r.s1.card === null && !r.s1.fits && !r.s1.preview && r.s1.writes === 0),
  s2: r => !!(r.s2 && r.s2.mode === 'offer' && /MFR #/.test(r.s2.text)),
  s3: r => !!(r.s3 && r.s3.rows === 24 && r.s3.writes === 0 && r.s3.posts === 0 && r.s3.same && /Nothing has changed yet/.test(r.s3.text)),
  s4: r => { const x = r.s4; return !!(x && x.backupSame && x.i1[0] === 'ATH1001' && x.i1[1] === '000101'
    && x.linked.mk === '' && x.linked.era === 'Manual' && x.linked.desc === 'Linked by mistake' && x.linked.num === '2300' && x.linked.v === '' && x.linked.road === 'Kept Road'
    && x.right.mk === 'athearn|ATH2000|' && x.right.era === 'athearn' && x.right.num === 'ATH2000' && x.right.v === 'V-RIGHT'
    && x.same[0] === 'ATH3000' && x.same[1] === 'ath3000'
    && x.blank[0] === '000113' && x.blank[1] === '' && x.na[0] === 'n/a' && x.na[1] === '000114'
    && x.odd[0] === '1,234' && x.odd[1] === '37-1' && x.odd[2] === '000116'
    && x.box === 'WK37-BOX' && x.fs === 'WK37' && x.is[0] === 'WK37-IS' && x.is[1] === 'WK37'
    && x.setbox === '000120-BOX' && x.set[0] === 'BB-1' && x.set[1] === 'BB-2'
    && x.dash.num === '2343-P' && x.dash.mk === 'pw|2343P|1' && x.dash.era === 'pw'
    && x.rid.num === 'ATH2400' && x.rid.rid === 'R-2400' && x.rid.era === 'athearn'
    && x.own.num === 'AT126' && x.own.v === 'MY-OWN' && x.own.mk === '' && x.own.era === 'Manual'
    && x.box15.num === '2300-BOX' && x.box15.v === ''
    && x.ridGone.num === 'ATH2500' && x.ridGone.rid === 'R-NOT-LOADED' && x.ridGone.era === 'athearn'
    && x.label === 'Inv #' && x.status === 'done' && !!x.done && x.card === 'undo'); },
  s5: r => !!(r.s4 && r.s4.status === 'done' && r.s4.m1Reads === 3 && r.s4.begun === 1),   // one swap reads its claim back three times: made, before the copy, before the log
  s6: r => !!(r.s6 && r.s6.i2[0] === '000999' && r.s6.i2[1] === 'ATH1002' && r.s6.i3 === 'ATH1003' && r.s6.toasts.some(t => /left alone/.test(t))),
  s7: r => !!(r.s7 && r.s7.mid && r.s7.mid.card === 'half' && r.s7.mid.status === 'writing' && r.s7.mid.first === 'ATH1001' && r.s7.mid.last === '000112'
    && r.s7.i1[0] === 'ATH1001' && r.s7.i1[1] === '000101' && r.s7.box === 'WK37-BOX' && r.s7.odd[0] === '1,234' && r.s7.odd[1] === '37-1'
    && r.s7.status === 'done' && r.s7.label === 'Inv #'),
  s7b: r => !!(r.s7b && r.s7b.mid && r.s7b.mid.first === 'ATH1001' && r.s7b.mid.last === '000112' && r.s7b.asBefore && r.s7b.status === 'put back' && r.s7b.label === 'MFR #'),
  s8: r => !!(r.s8 && r.s8.asBefore && r.s8.label === 'MFR #' && r.s8.status === 'put back' && r.s8.done === '' && r.s8.card === null
    && r.s8.again && r.s8.again.writes === 0 && r.s8.again.posts === 0 && /already been done/.test(r.s8.again.msg)),
  s8b: r => !!(r.s8b && r.s8b.i4 === 'ATH9999' && r.s8b.i4c === '000104' && r.s8b.i5 === '000105' && r.s8b.status === 'done' && r.s8b.toasts.some(t => /could not be put back/.test(t))),
  s9: r => !!(r.s9 && r.s9.pick && r.s9.names.some(n => n === 'MFR #') && r.s9.names.some(n => n === 'Mfg No') && !r.s9.preview && r.s9.writes === 0),
  s10: r => !!(r.s10 && r.s10.after.i1 === 'ATH1001' && r.s10.after.i12 === 'ATH1012' && r.s10.after.box === 'WK37-BOX' && r.s10.after.other === 'X1' && r.s10.after.status === 'done'
    && r.s10.back.i1 === '000101' && r.s10.back.i1c === 'ATH1001' && r.s10.back.i12 === '000112' && r.s10.back.box === '000130-BOX' && r.s10.back.status === 'put back'),
  s11: r => !!(r.s11 && r.s11.i1 === '000101' && r.s11.same && r.s11.head === '' && /another screen/.test(r.s11.msg) && !r.s11.backup),
  s13: r => !!(r.s13 && r.s13.fresh.card === null && r.s13.fresh.i1 === '000101' && /another screen/.test(r.s13.fresh.msg)
    && r.s13.old.card === 'offer' && r.s13.old.i1 === 'ATH1001' && r.s13.old.status === 'done' && r.s13.old.backupSame),
  s14: r => !!(r.s14 && r.s14.mid.same && r.s14.mid.status === 'starting' && r.s14.mid.card === 'offer' && r.s14.i1 === 'ATH1001' && r.s14.status === 'done' && r.s14.backupSame),
  s15: r => !!(r.s15 && r.s15.same && r.s15.status === 'starting' && r.s15.logRows === 1 && /another screen/.test(r.s15.msg)),
  s16: r => !!(r.s16 && r.s16b && r.s16.clears === 1 && r.s16.logRows === 0 && r.s16.num === 'CHANGED' && /Nothing was swapped/.test(r.s16.msg) && r.s16b.clears === 0 && r.s16b.logRows > 0),
  s17: r => !!(r.s17 && r.s17.card === null && r.s17.writes === 0 && r.s17.posts === 0 && /already been done/.test(r.s17.msg)),
  s18: r => !!(r.s18 && r.s18.photo === 'https://drive.google.com/drive/folders/FROM-HIS-PHONE' && r.s18.num === 'ATH1001'),
  s20: r => !!(r.s20 && r.s20.status === 'done' && r.s20.logRows === 3 && r.s20.copyId === 901 && r.s20.listSame && /already been done/.test(r.s20.msg)),
  s21: r => !!(r.s21 && r.s21.status === 'done' && r.s21.logRows === 3 && r.s21.copyId === 901 && r.s21.listSame && /another screen/.test(r.s21.msg)),
  s12: r => !!(r.s12 && r.s12.swapped === 'https://drive.google.com/drive/folders/F000101' && r.s12.back === '' && r.s12.num === '000101'),
};
const P = {
  P1: ['the fingerprint not checked', () => W.plant('swap-once.js', "_swState.fit = (C.who || []).indexOf(await _swFingerprint(email)) >= 0;", '_swState.fit = true;', 'P1'), ['other'], 's1'],
  P2: ['no copy first', () => W.plant('swap-once.js', "      ops.push({ duplicateSheet: { sourceSheetId: src.id, newSheetName: _SW_BACKUP_TAB, insertSheetIndex: Object.keys(tabs).length } });\n", '', 'P2'), ['swap'], 's4'],
  P3: ['the preview writes', () => W.plant('swap-once.js', "  _swState.plan = plan; _swState.colKey = colKey; _swState.colName = name;\n", "  _swState.plan = plan; _swState.colKey = colKey; _swState.colName = name;\n  _swPut([{ range: _swTab() + '!A2', values: [['x']] }], false);\n", 'P3'), ['offer'], 's3'],
  P4: ['values not kept as text', () => W.plant('swap-once.js', "  return (v && v.charAt(0) !== \"'\") ? \"'\" + v : v;", '  return v;', 'P4'), ['swap'], 's4'],
  P5: ['a second press runs too', () => W.plant('swap-once.js', "  if (_swState.busy) return;                                       // a second press does nothing", '', 'P5'), ['swap'], 's5'],
  P6: ['nothing follows the number', () => W.plant('swap-once.js', "    var plan = (typeof rrNumberMovePlan === 'function') ? rrNumberMovePlan(p, { itemNum: mfr }, st) : null;", '    var plan = null;', 'P6'), ['swap'], 's4'],
  P7: ['every catalog match taken off', () => W.plant('swap-once.js', "    var linkedWrong = (mk || _swBare(p.masterRowId)) && !unknownRow && !_swSameNum(mkNum, mfr);", '    var linkedWrong = !!(mk || _swBare(p.masterRowId));', 'P7'), ['swap'], 's4'],
  P18: ['2343P and 2343-P not the same number', () => W.plant('swap-once.js', "    var linkedWrong = (mk || _swBare(p.masterRowId)) && !unknownRow && !_swSameNum(mkNum, mfr);", '    var linkedWrong = (mk || _swBare(p.masterRowId)) && !unknownRow && !(mkNum && _swZero(mkNum) === _swZero(mfr));', 'P18'), ['swap'], 's4'],
  P19: ['a Row-ID-only match never looked up', () => W.plant('swap-once.js', "    if (!mk && _swBare(p.masterRowId) && typeof rrMasterByRowId === 'function') {", "    if (false) {", 'P19'), ['swap'], 's4'],
  P20: ['the log tab twelve columns wide', () => W.plant('config.js', "  logCols: 14,", "  logCols: 12,", 'P20'), ['swap'], 's4'],
  P21: ['an older narrow log tab never widened', () => W.plant('swap-once.js', "  if (t.cols < cols) ops.push(", "  if (false) ops.push(", 'P21'), ['stale'], 's13'],
  P22: ['log rows sized without the picture pins', () => W.plant('swap-once.js', "plan.changes.length + pins.length + 2 +", "plan.changes.length + 2 +", 'P22'), ['photo'], 's12'],
  P23: ['a failed log write never ages out', () => W.plant('swap-once.js', "  return log.status === 'starting' && (Date.now()", "  return false && (Date.now()", 'P23'), ['logFail'], 's14'],
  P24: ['the claim not checked before the log', () => W.plant('swap-once.js', "    if (!(await _swHolds(token))) { _swSay(_swWord('busyElsewhere'), true); return; }\n    var head", "    var head", 'P24'), ['claimLost'], 's15'],
  P25: ['another screen\'s claim cleared', () => W.plant('swap-once.js', "    if (String(h[12] || '') === token && _swBare(h[1]) === 'starting') await", "    if (true) await", 'P25'), ['nothingKeep'], 's16'],
  P26: ['done, log deleted: swapped again', () => W.plant('swap-once.js', "    if (!prior && String((typeof rrPrefRead === 'function' ? rrPrefRead(C.doneKey) : '') || '')) { _swSay(_swWord('already'), true); return; }", '', 'P26'), ['doneNoLog'], 's17'],
  P27: ['a phone photo overwritten', () => W.plant('swap-once.js', "    if (pinsNow.length) changes = changes.concat((await _swCheck(pinsNow, 'before')).ok);", "    if (pinsNow.length) changes = changes.concat(pinsNow);", 'P27'), ['photoKept'], 's18'],
  P28: ['put back half an item', () => W.plant('swap-once.js', "  var ok = chk.ok.filter(function (c) { return !stuck[c.item || c.id]; });", "  var ok = chk.ok;", 'P28'), ['backKeeps'], 's8b'],
  P30: ['the log not looked at again after the pictures', () => W.plant('swap-once.js', "      if (r1.log && !(r1.log.status === 'starting' && _swStale(r1.log) && !r1.log.changes.length)) {", "      if (false) {", 'P30'), ['raceDone'], 's20'],
  P31: ['the copy replaced without a last look', () => W.plant('swap-once.js', "      if (!(await _swStillMine(token))) { await _swRelease(token); _swSay(_swWord('busyElsewhere'), true); return; }", '', 'P31'), ['raceBackup'], 's21'],
  P32: ['a finished log\'s head cleared', () => W.plant('swap-once.js', "    if (String(h[12] || '') === token && _swBare(h[1]) === 'starting') await", "    if (String(h[12] || '') === token) await", 'P32'), ['raceBackup'], 's21'],
  P33: ['a Row ID not loaded judged wrong', () => W.plant('swap-once.js', "unknownRow = !mr; }", "unknownRow = false; }", 'P33'), ['swap'], 's4'],
  P34: ['the wrong match\'s variation left behind', () => W.plant('swap-once.js', "if (cv && myVar && rowVar && myVar === rowVar) add(", "if (false) add(", 'P34'), ['swap'], 's4'],
  P35: ['his own variation cleared too', () => W.plant('swap-once.js', "if (cv && myVar && rowVar && myVar === rowVar) add(", "if (cv && myVar) add(", 'P35'), ['swap'], 's4'],
  P36: ['a box keeps the wrong row\'s variation', () => W.plant('swap-once.js', "if (linkedWrong && cvq && qv && rowVar && qv === rowVar) add(", "if (false) add(", 'P36'), ['swap'], 's4'],
  P29: ['done, log deleted: offered again', () => W.plant('swap-once.js', "    if (hint && !log) mode = '';", "    if (false) mode = '';", 'P29'), ['doneNoLog'], 's17'],
  P8: ['not checked against the sheet', () => W.plant('swap-once.js', "      if (cur === _swBare(c[want])) ok.push(cc);", '      if (true) ok.push(cc);', 'P8'), ['elsewhere'], 's6'],
  P9: ['the log stored as Google reads it', () => W.plant('swap-once.js', "    await _swPut([{ range: _SW_LOG_TAB + '!A2', values: [_SW_HEAD].concat(body) }, { range: _SW_LOG_TAB + '!A1', values: [head] }], true);", "    await _swPut([{ range: _SW_LOG_TAB + '!A2', values: [_SW_HEAD].concat(body) }, { range: _SW_LOG_TAB + '!A1', values: [head] }], false);", 'P9'), ['half'], 's7'],
  P10: ['a half swap not noticed', () => W.plant('swap-once.js', "return log.status === 'writing' ? 'half' : (_swStale(log) ? 'offer' : '');", "return log.status === 'writing' ? '' : (_swStale(log) ? 'offer' : '');", 'P10'), ['half'], 's7'],
  P11: ['put back overwrites later changes', () => W.plant('swap-once.js', "    var chk = _swWhole(await _swCheck(log.changes, 'after'));      // only cells that still say what the swap wrote, whole items", "    var chk = { ok: log.changes, left: 0 };", 'P11'), ['backKeeps'], 's8b'],
  P12: ['it guesses the column', () => W.plant('swap-once.js', '  return { pick: hits.length === 1 ? hits[0] : null, named: named };', '  return { pick: hits[0] || null, named: named };', 'P12'), ['two'], 's9'],
  P13: ['rows found by position only', () => W.plant('swap-once.js', "      if (!row) {   // moved: find it again by its owner", "      if (false) {   // moved: find it again by its owner", 'P13'), ['moved'], 's10'],
  P14: ['the claim never read back', () => W.plant('swap-once.js', "      if (!(await _swHolds(token))) { _swSay(_swWord('busyElsewhere'), true); return; }\n      var r1", "      var r1", 'P14'), ['race'], 's11'],
  P15: ['pictures left behind', () => W.plant('swap-once.js', "    if (link) pins.push(", "    if (false) pins.push(", 'P15'), ['photo'], 's12'],
  P17: ['a fresh claim taken over', () => W.plant('swap-once.js', "  return log.status === 'starting' && (Date.now() - Date.parse(log.started || 0)) > (C.staleMin || 10) * 60000;", "  return log.status === 'starting';", 'P17'), ['stale'], 's13'],
  P16: ['offered again after a put back', () => W.plant('swap-once.js', "  if (log) return '';                                              // 'put back': it was done once", '', 'P16'), ['back'], 's8'],
};

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await W.pw.chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  try {
    const all = (await Promise.all([
      run(browser, null, ['other', 'offer', 'swap']),
      run(browser, null, ['elsewhere']),
      run(browser, null, ['half']),
      run(browser, null, ['halfBack']),
      run(browser, null, ['back']),
      run(browser, null, ['backKeeps']),
    ])).concat(await Promise.all([
      run(browser, null, ['two']),          // a fresh list: after backKeeps the column is already Inv #
      run(browser, null, ['moved']),
      run(browser, null, ['race']),
      run(browser, null, ['photo']),
      run(browser, null, ['stale']),
    ])).concat(await Promise.all([
      run(browser, null, ['logFail']),
      run(browser, null, ['claimLost']),
      run(browser, null, ['nothingClear']),
      run(browser, null, ['nothingKeep']),
      run(browser, null, ['doneNoLog']),
      run(browser, null, ['photoKept']),
    ])).concat(await Promise.all([
      run(browser, null, ['raceDone']),
      run(browser, null, ['raceBackup']),
    ]));
    const r = Object.assign.apply(null, [{}].concat(all));
    T('S1  an account not on the list: no card, no preview, nothing written', CHECK.s1(r), r.s1);
    T('S2  his account: the card on My Collection names the column', CHECK.s2(r), r.s2);
    T('S3  the preview lists every item to swap (24) and writes nothing', CHECK.s3(r), r.s3);
    T('S4  the swap: copy first; zeros and odd numbers kept exactly; wrong catalog match off, right one kept; already-right / blank left; n/a as is; box, For Sale, sheet follow; shared set box stays; Inv #; done', CHECK.s4(r), r.s4);
    T('S5  two presses: one swap (the claim read back three times, not six)', CHECK.s5(r), r.s4 && [r.s4.status, r.s4.m1Reads, r.s4.begun]);
    T('S6  an item changed elsewhere after the preview is left alone; the rest are swapped', CHECK.s6(r), r.s6);
    T('S7  stopped part-way: the card says so; Finish completes it exactly', CHECK.s7(r), r.s7);
    T('S7b stopped part-way: Put it back undoes exactly what was written', CHECK.s7b(r), r.s7b);
    T('S8  Put it back: every tab as before; MFR # again; once — no offer, a second swap refused', CHECK.s8(r), r.s8);
    T('S8b Put it back never overwrites a later change, says so, and keeps the log', CHECK.s8b(r), r.s8b);
    T('S9  two columns that could hold maker numbers: it asks which, never guesses', CHECK.s9(r), r.s9);
    T('S10 rows moved in the sheet: found again by inventory ID — swapped, and put back', CHECK.s10(r), r.s10);
    T('S11 another screen claims it at the same moment: this one stops, nothing written', CHECK.s11(r), r.s11);
    T('S12 an item with no picture link keeps its pictures (pinned); Put it back empties it', CHECK.s12(r), r.s12);
    T('S14 the log write fails: no cell written; the claim ages out and the swap can be done (fresh copy)', CHECK.s14(r), r.s14);
    T('S15 the claim lost before the log: stops, nothing written', CHECK.s15(r), r.s15);
    T('S16 nothing left to swap: its own claim given up; another screen\'s never cleared', CHECK.s16(r), [r.s16, r.s16b]);
    T('S17 done on his account, log deleted by hand: no card, no second swap', CHECK.s17(r), r.s17);
    T('S18 a photo added on his phone after the preview is never overwritten', CHECK.s18(r), r.s18);
    T('S20 another screen finishes while this one looks up pictures: stops; that log and copy untouched', CHECK.s20(r), r.s20);
    T('S21 …or just before this one makes its copy: the same', CHECK.s21(r), r.s21);
    T('S13 a claim left by a closed screen: a fresh one is respected, an old one is taken over', CHECK.s13(r), r.s13);
    const errs = [].concat.apply([], all.map(x => x.errs.concat(x.walkErr ? [x.walkErr] : [])));
    T('S0  no page errors', errs.length === 0, errs.slice(0, 3));
    const ids = Object.keys(P);
    if (plantsOn()) {
      for (let i = 0; i < ids.length; i += 4) {
        const batch = ids.slice(i, i + 4);
        const res = await Promise.all(batch.map(id => run(browser, P[id][1](), P[id][2]).then(x => CHECK[P[id][3]](x)).catch(err => 'ERR ' + err.message.slice(0, 160))));
        batch.forEach((id, k) => T('PLANTED ' + id + ' (' + P[id][0] + ') → ' + P[id][3].toUpperCase() + ' goes red', res[k] === false, res[k]));
      }
    } else plantsSkipped(ids.length);
  } finally { await browser.close(); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILED'); process.exit(1); }
})().catch(e => { console.log('FAILED  —  ' + e.message); process.exit(1); });
