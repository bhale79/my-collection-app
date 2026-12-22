#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// AN UNFINISHED ADD SURVIVES THE APP STARTING OVER — addresume, 2026-12-21   (real Chromium, the REAL app)
//
// Customer Ralph (report #85, Android 10): "Item did not save to collection. App
// rebooted and went to collection page." His phone closed the page while the
// camera was open. [stated] Brad 2026-12-21 15:04 CT "Yes and then emergency
// ship it" (PLAN_2026-12-21_ADD_RESUME.md).
//
// The page is RELOADED in the middle of an add — what the phone does — and:
//   A  the add is kept on the device as it goes (answers, picture link, the
//      reserved inventory number); an empty add is not kept
//   B  after the restart the app asks "Finish adding 2343C?"; Finish it opens
//      the Add window on the SAME step with every answer, the picture link,
//      the same inventory number; the last-picture note shows when a chooser
//      was open; Save writes the row and the kept add is gone
//   C  Throw it away: gone, nothing opens, no question next start
//   D  another account on the same device is never asked
//   E  Cancel / Discard lets it go
//   F  a new add begun before the question shows never costs the kept one
//   W  the words live in config.js only
//   P  planted offenders: the keep removed, the clear-on-close removed, the
//      account check removed, the held check removed — each turns its check red
// Only the Google Sheets / Drive writers are stood in for; they record what
// they were asked to write.
// ═════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  add_resume_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
const SRC = f => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail))); cond ? pass++ : fail++; }
function plant(src, from, to, label) {
  if (src.indexOf(from) < 0) throw new Error('planted offender "' + label + '" no longer matches the source — update the test');
  return src.split(from).join(to);
}
const KEY = 'rr_add_draft';

// the app, started (again) for an account — what a phone does after the camera
async function boot(pg, email) {
  await pg.waitForTimeout(700);
  await pg.evaluate((email) => {
    const mk = (n, t) => ({ itemNum: n, variation: '', itemType: t, _era: 'pw', _tab: 'Lionel PW - Items', yearProd: '1950', description: t + ' ' + n, roadName: 'Santa Fe', manufacturer: 'Lionel' });
    state.masterData = [mk('2343-P', 'Diesel'), mk('2343C', 'Diesel'), mk('6464-1', 'Boxcar')];
    _rebuildMasterIndex();
    state.personalData = { k1: { owned: true, itemNum: '6464-1', variation: '', inventoryId: '30', row: 5, era: 'pw', manufacturer: 'Lionel', condition: '7' } };
    state.isData = {}; state.personalSheetId = 'SHEET'; _currentEra = 'all';
    state.user = { name: 'Tester', email: email };
    window.__appended = []; window.__toasts = [];
    window.sheetsAppend = async (id, range, rows) => { window.__appended.push(rows[0]); return 200 + window.__appended.length; };
    window.rrVerifiedRowUpdate = async () => true; window.rrRowStillIs = async () => true;
    window.rrWhereIsRow = async (sid, tab, row) => ({ ok: true, row: row });
    window.driveEnsureSetup = async () => {}; window.driveEnsureItemFolder = async (n) => 'FOLDER-' + n;
    window.driveUploadPhoto = async () => ({});
    window.buildDashboard = () => {}; window.renderBrowse = () => {};
    window.loadPersonalData = async () => {};
    window.showToast = (m) => { window.__toasts.push(String(m)); };
    window.rrMaybeShowAddHelp = () => {};
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
  }, email);
}
async function open(browser, planted) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 900 }, hasTouch: true });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await ctx.route('**', r => {
    const u = r.request().url();
    if (!u.startsWith('file://')) return r.abort();
    const name = Object.keys(planted || {}).find(k => u.split('?')[0].endsWith('/' + k));
    if (name) return r.fulfill({ body: planted[name], contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  return { ctx, pg, errs };
}
// an add part-way through: the number picked, two steps on, one picture uploaded,
// and the camera just opened
async function startAdd(pg) {
  return pg.evaluate(async () => {
    await openWizard('collection');
    Object.assign(wizard.data, { itemNum: '2343C', variation: '', condition: 8, pricePaid: '125', notes: 'from the York show',
      _photoInventoryId: '31', photosItem: { RSV: 'https://drive.google.com/drive/folders/FOLDER-31' },
      _rrAddUploads: [{ id: 'PIC1', folderId: 'FOLDER-31', itemNum: '2343C', invId: '31', existing: false }] });
    wizard.matchedItem = findMaster('2343C', '', { era: 'pw' }) || null;
    const want = wizard.steps.findIndex(s => s && /photo/i.test(s.id || '')) ;
    wizard.step = want > 0 ? want : Math.min(2, wizard.steps.length - 1);
    renderWizardStep();
    const stepId = (wizard.steps[wizard.step] || {}).id;
    // the camera opens (a chooser inside the Add window)
    const inp = document.createElement('input'); inp.type = 'file'; inp.id = 't-cam';
    inp.addEventListener('click', ev => ev.preventDefault());
    document.getElementById('wizard-modal').appendChild(inp); inp.click();
    const raw = localStorage.getItem('rr_add_draft');
    return { stepId, step: wizard.step, raw: raw ? JSON.parse(raw) : null };
  });
}
async function waitAsk(pg, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const t = await pg.evaluate(() => { const y = document.getElementById('_ac-yes'); return y ? (y.closest('div[style*="max-width"]') || y.parentNode.parentNode).textContent : null; });
    if (t) return t;
    await pg.waitForTimeout(250);
  }
  return null;
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});

  // ── A + B: keep, restart, finish, save ──
  {
    const { ctx, pg, errs } = await open(browser);
    await boot(pg, 'ralph@example.com');
    const empty = await pg.evaluate(async () => { await openWizard('collection'); renderWizardStep(); const r = localStorage.getItem('rr_add_draft'); _doCloseWizard(); return r; });
    T('A0  an add with nothing in it is not kept', empty === null, empty);
    const S = await startAdd(pg);
    const k = S.raw || {};
    T('A1  the add is kept on the device: the account, the step, the number', k.acct === 'ralph@example.com' && k.tab === 'collection' && k.stepId === S.stepId && k.data && k.data.itemNum === '2343C', k);
    T('A2  … with every answer, the picture link and the reserved inventory number', k.data && k.data.condition === 8 && k.data.pricePaid === '125' && k.data.notes === 'from the York show' && k.data._photoInventoryId === '31' && k.data.photosItem && /FOLDER-31/.test(k.data.photosItem.RSV), k.data);
    T('A3  … and the camera being open is noted', !!(k.data && k.data._rrPickerOpenAt), k.data && k.data._rrPickerOpenAt);
    // the phone closes the page; the app starts over
    await pg.reload({ waitUntil: 'domcontentloaded' });
    await boot(pg, 'ralph@example.com');
    const ask = await waitAsk(pg, 9000);
    T('B1  after the restart the app asks to finish adding 2343C', !!ask && /2343C/.test(ask) && /Finish adding/.test(ask), ask);
    await pg.evaluate(() => document.getElementById('_ac-yes').click());
    await pg.waitForTimeout(900);
    const R = await pg.evaluate(() => ({
      open: document.getElementById('wizard-modal').classList.contains('open'),
      stepId: (wizard.steps[wizard.step] || {}).id, num: wizard.data.itemNum, cond: wizard.data.condition,
      notes: wizard.data.notes, inv: wizard.data._photoInventoryId, pic: (wizard.data.photosItem || {}).RSV,
      matched: wizard.matchedItem && wizard.matchedItem.itemNum, toasts: window.__toasts.slice(), picker: wizard.data._rrPickerOpenAt || null,
    }));
    T('B2  Finish it opens the Add window on the SAME step', R.open && R.stepId === S.stepId, R);
    T('B3  … every answer, the catalog item, the picture link and inventory number 31 are back', R.num === '2343C' && R.cond === 8 && R.notes === 'from the York show' && R.inv === '31' && /FOLDER-31/.test(R.pic || '') && R.matched === '2343C', R);
    T('B4  … and it says the last picture did not come through', R.toasts.some(t => /last picture/i.test(t)) && !R.picker, R.toasts);
    const sv = await pg.evaluate(async () => {
      Object.assign(wizard.data, { allOriginal: 'Yes', hasBox: 'No', _itemGrouping: 'single', tenderMatch: 'none', setMatch: '', priceItem: '', userEstWorth: '' });
      await saveWizardItem();
      await new Promise(r => setTimeout(r, 400));
      const F = PERSONAL_FIELD_INDEX;
      const row = window.__appended.find(r => /2343-?C/i.test(String(r[F.itemNum]))) || null;
      return { row: !!row, inv: row ? String(row[F.inventoryId]).replace(/^'/, '') : '', kept: localStorage.getItem('rr_add_draft') };
    });
    T('B5  Save writes the row with inventory number 31, and the kept add is gone', sv.row && sv.inv === '31' && sv.kept === null, sv);
    T('B6  no page errors', errs.length === 0, errs);
    await ctx.close();
  }
  // ── C: throw it away ──
  {
    const { ctx, pg } = await open(browser);
    await boot(pg, 'ralph@example.com');
    await startAdd(pg);
    await pg.reload({ waitUntil: 'domcontentloaded' });
    await boot(pg, 'ralph@example.com');
    const ask = await waitAsk(pg, 9000);
    await pg.evaluate(() => { const n = document.getElementById('_ac-no'); if (n) n.click(); });
    await pg.waitForTimeout(600);
    const c = await pg.evaluate(() => ({ kept: localStorage.getItem('rr_add_draft'), open: document.getElementById('wizard-modal') ? document.getElementById('wizard-modal').classList.contains('open') : false }));
    T('C1  Throw it away: the kept add is gone and nothing opens', !!ask && c.kept === null && !c.open, { ask, c });
    await pg.reload({ waitUntil: 'domcontentloaded' });
    await boot(pg, 'ralph@example.com');
    const again = await waitAsk(pg, 5500);
    T('C2  … and the next start asks nothing', again === null, again);
    await ctx.close();
  }
  // ── D: another account ──
  {
    const { ctx, pg } = await open(browser);
    await boot(pg, 'ralph@example.com');
    await startAdd(pg);
    await pg.reload({ waitUntil: 'domcontentloaded' });
    await boot(pg, 'someone.else@example.com');
    const ask = await waitAsk(pg, 6000);
    T('D1  another account on the same device is never asked', ask === null, ask);
    await ctx.close();
  }
  // ── E: Cancel lets it go ──
  {
    const { ctx, pg } = await open(browser);
    await boot(pg, 'ralph@example.com');
    await startAdd(pg);
    const e = await pg.evaluate(async () => {
      const before = !!localStorage.getItem('rr_add_draft');
      closeWizard();
      await new Promise(r => setTimeout(r, 200));
      const y = document.getElementById('_ac-yes'); if (y) y.click();   // "Discard"
      await new Promise(r => setTimeout(r, 300));
      return { before, after: localStorage.getItem('rr_add_draft') };
    });
    T('E1  Cancel → Discard lets the kept add go', e.before && e.after === null, e);
    await ctx.close();
  }

  // ── F: a new add begun BEFORE the question shows (a slow phone still loading) ──
  // must not replace or clear the kept one; the question comes once it is closed.
  async function newAddFirst(planted) {
    const { ctx, pg } = await open(browser, planted);
    await boot(pg, 'ralph@example.com');
    await startAdd(pg);
    await pg.reload({ waitUntil: 'domcontentloaded' });
    await boot(pg, 'ralph@example.com');
    const f = await pg.evaluate(async () => {
      const num = () => { const r = localStorage.getItem('rr_add_draft'); return r ? JSON.parse(r).data.itemNum : null; };
      await openWizard('collection'); renderWizardStep();
      const opened = num();
      Object.assign(wizard.data, { itemNum: '6464-1' }); renderWizardStep();
      const typed = num();
      _doCloseWizard();
      return { opened, typed, closed: num() };
    });
    const ask = await waitAsk(pg, 6000);
    await ctx.close();
    return { f, ask };
  }
  {
    const r = await newAddFirst();
    T('F1  a new add begun before the question neither replaces nor clears the kept one', r.f.opened === '2343C' && r.f.typed === '2343C' && r.f.closed === '2343C', r.f);
    T('F2  … and the question comes once that add is closed', !!r.ask && /2343C/.test(r.ask), r.ask);
  }

  console.log('== W · the words live in config.js only ==');
  const quoted = /['"`](Finish adding\?|Throw it away|You were adding \{item\})/;
  const codeOnly = (src) => src.split('\n').map(l => l.replace(/^\s*\/\/.*$/, '')).join('\n');
  const stray = fs.readdirSync(APP).filter(f => f.endsWith('.js') && f !== 'config.js').filter(f => {
    // the fallbacks inside the one owner are allowed only beside the config read
    const s = codeOnly(SRC(f)).replace(/W\.(title|cancel|ask) \|\| '[^']*'/g, '');
    return quoted.test(s);
  });
  T('W1  no other app file types the question\'s words', stray.length === 0, stray);

  console.log('== P · planted offenders ==');
  {
    const w = plant(SRC('wizard.js'), "try { rrAddDraftSave(); } catch (eAD) {}   // 2026-12-21 (addresume): every step drawn", "try { } catch (eAD) {}   // 2026-12-21 (addresume): every step drawn", 'the keep');
    const { ctx, pg } = await open(browser, { 'wizard.js': w });
    await boot(pg, 'ralph@example.com');
    const S = await pg.evaluate(async () => {
      await openWizard('collection');
      Object.assign(wizard.data, { itemNum: '2343C', condition: 8 });
      renderWizardStep();
      return localStorage.getItem('rr_add_draft');
    });
    T('P1  without the keep in the step drawing, nothing is kept (A1 turns red)', S === null, S);
    await ctx.close();
  }
  {
    const w = plant(SRC('wizard.js'), "try { if (typeof rrAddDraftClear === 'function') rrAddDraftClear(); } catch (eAD) {}", '', 'the clear on close');
    const { ctx, pg } = await open(browser, { 'wizard.js': w });
    await boot(pg, 'ralph@example.com');
    await startAdd(pg);
    const k = await pg.evaluate(async () => { _doCloseWizard(); return localStorage.getItem('rr_add_draft'); });
    T('P2  without the clear on close, the add is still kept after the window closed (B5/E1 turn red)', k !== null, k);
    await ctx.close();
  }
  {
    const w = plant(SRC('wizard.js'), "if (!anyAcct && rec.acct !== _rrAddDraftAcct()) return null;", '', 'the account check');
    const { ctx, pg } = await open(browser, { 'wizard.js': w });
    await boot(pg, 'ralph@example.com');
    await startAdd(pg);
    await pg.reload({ waitUntil: 'domcontentloaded' });
    await boot(pg, 'someone.else@example.com');
    const ask = await waitAsk(pg, 7000);
    T('P3  without the account check another account is asked (D1 turns red)', ask !== null, ask);
    await ctx.close();
  }
  {
    const w = plant(SRC('wizard.js'), "return !_rrAddDraftMine && (_rrAddDraftBusy || !_rrAddDraftAsked) && !!rrAddDraftLoad();", 'return false;', 'the held add');
    const r = await newAddFirst({ 'wizard.js': w });
    T('P4  without the held check the new add wipes the kept one (F1 turns red)', r.f.closed === null, r.f);
  }
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILED'); process.exit(1); }
  console.log('ALL PASS');
})().catch(e => { console.log('FAILED  —  ' + e.message); process.exit(1); });
