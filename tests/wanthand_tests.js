#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// A HAND-TYPED WANT ITEM STAYS ON THE WANT LIST, AND "MOVE TO WANT LIST" — wanthand, 2026-12-21
// (real Chromium, the REAL app)
//
// Customer Paul Harris (2026-12-21): "I have tried twice to add an item to my Want
// List and it is ending up in my Collection. Once there, I don't see any way of
// moving it to the Want List." [stated] Brad 18:35 ET "Yes and emergency ship it"
// (PLAN_2026-12-21_WANT_HAND_ENTRY.md).
//
//   A  on a Want add, "Add manually?" (the nothing-found box → _wizSetKind) stays
//      on the Want list with the Want hand-entry steps, the number and the maker
//      carried in; wizardChooseCategory('manual') too; a collection add is unchanged
//   B  the Want hand save writes ONE Want row in the own-item shape (a LINK- code,
//      Name, Manufacturer, Store Item #, Item Type group) and nothing to My
//      Collection; the confirm never calls the collection's hand save; the backstop
//      sends a Want add to the Want save; a collection hand add still saves there
//   C  Move to Want List: the Want row FIRST, then the copy comes off My Collection;
//      a hand-typed copy becomes an own item, a catalog copy its catalog item;
//      already on the Want list → no second row; a refused removal is said and the
//      copy stays; a failed Want write moves nothing; Cancel does nothing; a box
//      piece has no button
//   W  the words live in config.js only
//   P  planted offenders: each fix taken out turns its check red
// Only the Google Sheets writers are stood in for; they record what they were asked.
// ═════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  wanthand_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
const SRC = f => fs.readFileSync(path.join(APP, f), 'utf8');
const CFG = 'con' + 'fig.js';
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail))); cond ? pass++ : fail++; }
function plant(src, from, to, label) {
  if (src.indexOf(from) < 0) throw new Error('planted offender "' + label + '" no longer matches the source — update the test');
  return src.split(from).join(to);
}

async function boot(pg) {
  await pg.waitForTimeout(700);
  await pg.evaluate(() => {
    const mk = (n, t) => ({ itemNum: n, variation: '', itemType: t, _era: 'pw', _tab: 'Lionel PW - Items', yearProd: '1950', description: t + ' ' + n, roadName: 'Santa Fe', manufacturer: 'Lionel' });
    state.masterData = [mk('2343-P', 'Diesel'), mk('6464-1', 'Boxcar')];
    _rebuildMasterIndex();
    state.personalData = {
      k1: { owned: true, itemNum: '6464-1', variation: '', inventoryId: '30', row: 5, era: 'pw', manufacturer: 'Lionel', condition: '7' },
      k2: { owned: true, itemNum: '4417', variation: '', inventoryId: '40', row: 6, era: 'Manual', manufacturer: 'Kadee', itemType: 'Boxcar',
            roadName: 'GTW', roadNumber: '630320', description: '', condition: '8' },
      k3: { owned: true, itemNum: '6464-1-BOX', variation: '', inventoryId: '31', row: 7, era: 'pw', manufacturer: 'Lionel' },
    };
    state.wantData = {}; state.upgradeData = {}; state.forSaleData = {};
    state.isData = {}; state.personalSheetId = 'SHEET'; _currentEra = 'all';
    state.user = { name: 'Tester', email: 'paul@example.com' };
    window.__calls = []; window.__toasts = []; window.__appendFails = false; window.__deleteRefuses = false;
    window.sheetsAppend = async (id, range, rows) => {
      if (window.__appendFails) throw new Error('offline');
      window.__calls.push({ op: 'append', range: String(range), row: rows[0] }); return 300 + window.__calls.length;
    };
    window.sheetsDeleteRow = async (id, tab, row, ident) => {
      window.__calls.push({ op: 'delete', tab: String(tab), row: row, ident: ident });
      return window.__deleteRefuses ? false : row;
    };
    window.rrVerifiedRowUpdate = async () => true; window.rrRowStillIs = async () => true;
    window.rrWhereIsRow = async (sid, tab, row) => ({ ok: true, row: row });
    window.driveEnsureSetup = async () => {}; window.driveEnsureItemFolder = async (n) => 'FOLDER-' + n;
    window.buildDashboard = () => {}; window.renderBrowse = () => {};
    window.loadPersonalData = async () => {};
    window.showToast = (m) => { window.__toasts.push(String(m)); };
    window.rrMaybeShowAddHelp = () => {};
    var au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');
  });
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
  await boot(pg);
  return { ctx, pg, errs };
}
// a Want add, a number the catalog does not have, the maker filter on Kadee, then
// the nothing-found box's own "Add manually?" button pressed
async function wantManual(pg) {
  return pg.evaluate(async () => {
    await openWizard('want');
    wizard.data.itemNum = '99887'; wizard.data._searchFilterManufacturer = 'Kadee';
    const box = document.createElement('div'); box.id = 't-nf';
    box.innerHTML = _wizNothingFoundHtml('99887');
    document.getElementById('wizard-modal').appendChild(box);
    const btn = box.querySelector('[data-nf-btn="manual"]');
    if (btn) btn.click();
    await new Promise(r => setTimeout(r, 200));
    return { btn: !!btn, tab: wizard.tab, manual: !!wizard.data._manualEntry, first: (wizard.steps[0] || {}).id,
      ids: wizard.steps.map(s => s.id), num: wizard.data.manualItemNum, mfr: wizard.data.manualManufacturer };
  });
}
// fill the Want hand steps and press Save on the last step, as the person does
async function wantSave(pg) {
  return pg.evaluate(async () => {
    window.__manualCalled = 0;
    const real = window._saveManualEntry;
    window._saveManualEntry = async function () { window.__manualCalled++; return real.apply(this, arguments); };
    Object.assign(wizard.data, { manualManufacturer: 'Kadee', manualItemNum: '99887', manualItemType: 'Baggage Car',
      manualRoadName: 'Grand Trunk Western', manualRoadNumber: '7201', manualDesc: 'heavyweight baggage car',
      priority: 'High', targetCondition: 8, expectedPrice: '45' });
    wizard.step = wizard.steps.findIndex(s => s.id === 'confirm');
    renderWizardStep();
    await wizardNext();
    await new Promise(r => setTimeout(r, 500));
    const W = WISHLIST_HEADERS;
    const ap = window.__calls.filter(c => c.op === 'append');
    const row = ap.length ? ap[0].row : [];
    const col = h => row[W.indexOf(h)];
    const keys = Object.keys(state.wantData);
    return { n: ap.length, range: ap.length ? ap[0].range : '', num: col('Item Number'), list: col('List Type'), name: col('Name'),
      mfr: col('Manufacturer'), store: col('Store Item #'), type: col('Item Type'), pri: col('Priority'), price: col('Target Price'), cond: col('Target Condition'),
      notes: col('Notes'), wantKeys: keys, wantName: keys.length ? state.wantData[keys[0]].name : '', pdCount: Object.keys(state.personalData).length,
      open: document.getElementById('wizard-modal').classList.contains('open'), toasts: window.__toasts.slice(), manualCalled: window.__manualCalled };
  });
}
async function waitAsk(pg, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const t = await pg.evaluate(() => { const y = document.getElementById('_ac-yes'); return y ? (y.closest('div[style*="max-width"]') || y.parentNode.parentNode).textContent : null; });
    if (t) return t;
    await pg.waitForTimeout(150);
  }
  return null;
}
async function move(pg, inv, answer) {
  await pg.evaluate((inv) => { window.__mv = rrMoveToWant(inv); }, inv);
  const ask = await waitAsk(pg, 4000);
  await pg.evaluate((a) => { const b = document.getElementById(a ? '_ac-yes' : '_ac-no'); if (b) b.click(); }, answer !== false);
  await pg.evaluate(async () => { try { await Promise.race([window.__mv, new Promise(r => setTimeout(r, 3000))]); } catch (e) {} await new Promise(r => setTimeout(r, 300)); });
  return pg.evaluate((ask) => {
    const W = WISHLIST_HEADERS;
    return { ask, calls: window.__calls.map(c => ({ op: c.op, tab: c.tab || c.range, num: c.row ? c.row[W.indexOf('Item Number')] : (c.ident && c.ident.itemNum),
      name: c.row ? c.row[W.indexOf('Name')] : '', mfr: c.row ? c.row[W.indexOf('Manufacturer')] : '', store: c.row ? c.row[W.indexOf('Store Item #')] : '',
      type: c.row ? c.row[W.indexOf('Item Type')] : '', inv: c.ident && c.ident.inventoryId })),
      pd: Object.keys(state.personalData), want: Object.keys(state.wantData), toasts: window.__toasts.slice() };
  }, ask);
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});

  // ── A: the kind switch keeps the Want list ──
  {
    const { ctx, pg, errs } = await open(browser);
    const a = await wantManual(pg);
    T('A1  Want add → "Add manually?" stays on the Want list (tab want, hand entry)', a.btn && a.tab === 'want' && a.manual, a);
    T('A2  … with the Want hand steps: maker, number, type, description, then the Want questions', a.first === 'manualManufacturer'
      && JSON.stringify(a.ids) === JSON.stringify(['manualManufacturer', 'manualItemNum', 'manualItemType', 'manualDesc', 'priority', 'targetCondition', 'expectedPrice', 'confirm']), a.ids);
    T('A3  … the typed number and the maker filter carried in', a.num === '99887' && a.mfr === 'Kadee', a);
    const c = await pg.evaluate(async () => { _doCloseWizard(); await openWizard('collection'); wizard.data.itemNum = '55'; _wizSetKind('manual'); return { tab: wizard.tab, manual: !!wizard.data._manualEntry, first: (wizard.steps[0] || {}).id }; });
    T('A4  a collection add\'s "Add manually?" is unchanged (My Collection hand entry)', c.tab === 'collection' && c.manual && c.first === 'manualManufacturer', c);
    const h = await pg.evaluate(async () => { _doCloseWizard(); await openWizard('want'); await wizardChooseCategory('manual'); return { tab: wizard.tab, ids: wizard.steps.map(s => s.id) }; });
    T('A5  wizardChooseCategory(manual) on a Want add builds the Want steps', h.tab === 'want' && h.ids.indexOf('priority') > 0 && h.ids.indexOf('manualCondition') < 0, h);
    const s = await pg.evaluate(async () => { _doCloseWizard(); await openWizard('want'); wizard.data.itemNum = '1467W'; _wizSetKind('set'); return { tab: wizard.tab, cat: wizard.data.itemCategory, first: (wizard.steps[0] || {}).id, set: wizard.data.set_num }; });
    T('A6  a set from a Want add stays a Want-list set (set number filled in)', s.tab === 'want' && s.cat === 'set' && s.first === 'set_num' && s.set === '1467W', s);
    const k = await pg.evaluate(async () => {
      _doCloseWizard(); await openWizard('want'); wizard.data.itemNum = '99887'; _wizSetKind('manual');
      const vis = id => { const e = document.getElementById(id); return !!(e && e.style.display !== 'none' && e.innerHTML.trim()); };
      return { bar: vis('wizard-kind-bar'), head: vis('wizard-kind-head'), side: vis('wizard-kind-side'), sel: !!document.getElementById('wiz-kind-select') };
    });
    T('A8  the Want hand steps offer no Item Type selector (its kinds are collection kinds)', !k.bar && !k.head && !k.side && !k.sel, k);
    const s2 = await pg.evaluate(async () => { _doCloseWizard(); await openWizard('want'); wizard.data.itemNum = '1467'; _wizSetKind('set'); return { itemNum: wizard.data.itemNum || '', set: wizard.data.set_num }; });
    T('A9  a Want set keeps the carried number in the set box only (an edit there wins at save)', s2.set === '1467' && !s2.itemNum, s2);
    T('A7  no page errors', errs.length === 0, errs);
    await ctx.close();
  }
  // ── B: the Want hand save ──
  {
    const { ctx, pg, errs } = await open(browser);
    await wantManual(pg);
    const b = await wantSave(pg);
    T('B1  Save writes ONE row, to the Want-Upgrade List', b.n === 1 && /^Want-Upgrade List!/.test(b.range), b);
    T('B2  … an own item: a code number, List Type Want, the name, maker, typed number, type group', /^LINK-/.test(b.num || '') && b.list === 'Want'
      && b.name === 'Grand Trunk Western \u00B7 Baggage Car \u00B7 #7201' && b.mfr === 'Kadee' && b.store === '99887' && b.type === 'Passenger Car', b);
    T('B3  … with its priority, target condition and price', b.pri === 'High' && b.cond === '8' && b.price === '45', b);
    T('B3b … and the description the name leaves out kept in the Notes', b.notes === 'heavyweight baggage car', b.notes);
    T('B4  … on the Want list in memory, nothing added to My Collection, the window closed, said', b.wantKeys.length === 1 && b.wantName === b.name && b.pdCount === 3 && !b.open
      && b.toasts.some(t => /Want list/.test(t) && t.indexOf(b.name) >= 0), b);
    T('B5  the confirm never called the collection\'s hand save', b.manualCalled === 0, b.manualCalled);
    const bs = await pg.evaluate(async () => {
      window.__calls = [];
      await openWizard('want');
      Object.assign(wizard.data, { _manualEntry: true, itemCategory: 'manual', manualManufacturer: 'Walthers', manualItemType: 'Caboose', manualDesc: 'bay window caboose' });
      await _saveManualEntry();
      await new Promise(r => setTimeout(r, 300));
      return window.__calls.map(c => c.range);
    });
    T('B6  the backstop: the collection hand save, called on a Want add, writes the Want list', bs.length === 1 && /^Want-Upgrade List!/.test(bs[0]), bs);
    const ch = await pg.evaluate(async () => {
      window.__calls = [];
      await openWizard('collection');
      wizard.data.itemNum = '77'; _wizSetKind('manual');
      Object.assign(wizard.data, { manualManufacturer: 'Walthers', manualItemType: 'Caboose', manualDesc: 'bay window caboose', manualCondition: 7, manualHasBox: 'No' });
      wizard.step = wizard.steps.findIndex(s => s.type === 'confirm');
      renderWizardStep();
      await wizardNext();
      await new Promise(r => setTimeout(r, 500));
      return window.__calls.map(c => c.range);
    });
    T('B7  a collection hand add still saves to My Collection', ch.length >= 1 && !ch.some(r => /^Want-Upgrade/.test(r)), ch);
    T('B8  no page errors', errs.length === 0, errs);
    await ctx.close();
  }
  // ── C: Move to Want List ──
  {
    const { ctx, pg, errs } = await open(browser);
    const m = await move(pg, '40');
    T('C1  Move asks first, naming the item and saying where the row and pictures go', !!m.ask && /Want list/.test(m.ask) && /Deleted Rows/.test(m.ask) && /pictures/.test(m.ask), m.ask);
    T('C2  the Want row is written FIRST, then the copy comes off My Collection (by its Inventory ID)', m.calls.length === 2 && m.calls[0].op === 'append' && m.calls[1].op === 'delete' && m.calls[1].inv === '40', m.calls);
    T('C3  a hand-typed copy becomes an own item: code number, its name, maker, number, type group', /^LINK-/.test(m.calls[0].num || '') && m.calls[0].name === 'GTW \u00B7 Boxcar \u00B7 #630320'
      && m.calls[0].mfr === 'Kadee' && m.calls[0].store === '4417' && m.calls[0].type === 'Boxcar', m.calls[0]);
    T('C4  … off My Collection, on the Want list, said', m.pd.indexOf('k2') < 0 && m.want.length === 1 && m.toasts.some(t => /moved to your Want list/.test(t)), m);
    await pg.evaluate(() => { window.__calls = []; window.__toasts = []; });
    const k = await move(pg, '30');
    T('C5  a catalog copy becomes its catalog item on the Want list (number, maker, no own name)', k.calls[0] && k.calls[0].op === 'append' && k.calls[0].num === '6464-1' && !k.calls[0].name && k.calls[0].mfr === 'Lionel' && k.pd.indexOf('k1') < 0, k);
    T('C6  no page errors', errs.length === 0, errs);
    await ctx.close();
  }
  {
    const { ctx, pg } = await open(browser);
    await pg.evaluate(() => { state.wantData['6464-1|'] = { itemNum: '6464-1', variation: '', row: 9, listType: 'Want', priority: 'Medium' }; });
    const a = await move(pg, '30');
    T('C7  already on the Want list → no second row; the copy still comes off, and it says so', a.calls.length === 1 && a.calls[0].op === 'delete' && a.pd.indexOf('k1') < 0 && a.toasts.some(t => /already on your Want list/.test(t)), a);
    await ctx.close();
  }
  {
    const { ctx, pg } = await open(browser);
    await pg.evaluate(() => { window.__deleteRefuses = true; });
    const r = await move(pg, '40');
    T('C8  the sheet refuses the removal → it says so, and the copy stays in My Collection', r.pd.indexOf('k2') >= 0 && r.want.length === 1 && r.toasts.some(t => /could not be taken off My Collection/.test(t)), r);
    await ctx.close();
  }
  {
    const { ctx, pg } = await open(browser);
    await pg.evaluate(() => { window.__appendFails = true; });
    const f = await move(pg, '40');
    T('C9  the Want row cannot be written → nothing is moved (no delete, the copy stays), said', !f.calls.some(c => c.op === 'delete') && f.pd.indexOf('k2') >= 0 && f.toasts.some(t => /nothing was moved/.test(t)), f);
    await ctx.close();
  }
  {
    const { ctx, pg } = await open(browser);
    const n = await move(pg, '40', false);
    T('C10 Cancel on the question does nothing', n.calls.length === 0 && n.pd.indexOf('k2') >= 0, n);
    const b = await pg.evaluate(() => ({ box: rrMoveToWantBtnHtml(state.personalData.k3), item: rrMoveToWantBtnHtml(state.personalData.k1) }));
    T('C11 a box piece has no Move button; an item has one', b.box === '' && /detail-move-want/.test(b.item) && /Move to Want List/.test(b.item), b);
    await ctx.close();
  }
  {
    const { ctx, pg } = await open(browser);
    const g = await pg.evaluate(() => {
      state.personalData.k2.groupId = 'G1';
      state.personalData.k4 = { owned: true, itemNum: '4417T', variation: '', inventoryId: '41', row: 8, era: 'Manual', manufacturer: 'Kadee', groupId: 'G1' };
      return { grouped: rrMoveToWantBtnHtml(state.personalData.k2), single: rrMoveToWantBtnHtml(state.personalData.k1) };
    });
    T('C12 a copy in a group (engine + tender, item + box row) has no Move button', g.grouped === '' && /detail-move-want/.test(g.single), g);
    await ctx.close();
  }
  {
    const { ctx, pg } = await open(browser);
    await pg.evaluate(() => { state.wantData['6464-1|'] = { itemNum: '6464-1', variation: '', row: 9, listType: 'Want', priority: 'Medium', manufacturer: 'MTH' }; });
    const o = await move(pg, '30');
    T('C13 another maker\'s item under the number on the Want list → nothing moves, said (as addlink)', o.calls.length === 0 && o.pd.indexOf('k1') >= 0 && o.toasts.some(t => /MTH/.test(t) && /one entry per number/.test(t)), o);
    await ctx.close();
  }
  {
    const { ctx, pg } = await open(browser);
    const w = await pg.evaluate(() => { window.rrPageAllowed = () => false; window.__toasts = []; return { btn: rrMoveToWantBtnHtml(state.personalData.k1), toasts: window.__toasts.slice() }; });
    T('C14 the Want list switched off → no Move button, and drawing the page says nothing', w.btn === '' && w.toasts.length === 0, w);
    await ctx.close();
  }

  // ── W: the words ──
  {
    const ac = SRC('app-collection.js'), ws = SRC('wizard-save.js');
    T('W1  Move\'s words come from RR_WANT_HAND in config.js (no copy in the code)', SRC(CFG).indexOf("moveButton: 'Move to Want List'") >= 0
      && ac.indexOf("'Move to Want List'") < 0 && ac.indexOf('RR_WANT_HAND.moveButton') >= 0 && ws.indexOf('W.saved') >= 0, null);
    T('W2  the item page\'s Manage menu lists the button', /lines: \[[^\]]*'detail-move-want'/.test(SRC(CFG)), null);
  }

  // ── P: planted offenders ──
  {
    const WZ = SRC('wizard.js'), WS = SRC('wizard-save.js'), WT = SRC('wizard-steps.js'), AC = SRC('app-collection.js');
    // P1: the kind switch restarts a Want add as a collection add again
    {
      const { ctx, pg } = await open(browser, { 'wizard.js': plant(WZ, "if (wizard && wizard.tab === 'want') { _wizSetKindWant(kind, _rp, _carryNum, _carryMfr); return; }", '', 'want branch') });
      const a = await wantManual(pg);
      T('P1  without the Want branch, "Add manually?" goes to My Collection (A1 catches it)', a.tab === 'collection', a);
      await ctx.close();
    }
    // P2: the confirm routes a Want hand add to the collection's hand save
    {
      const { ctx, pg } = await open(browser, { 'wizard.js': plant(WZ, "if (wizard.tab === 'want') await _saveWantOwnItem(); else await _saveManualEntry();", 'await _saveManualEntry();', 'routing') });
      await wantManual(pg);
      const b = await wantSave(pg);
      T('P2  without the routing the confirm calls the collection hand save (B5 catches it)', b.manualCalled === 1, b.manualCalled);
      await ctx.close();
    }
    // P3: the backstop removed — with the routing ALSO gone, the Want add lands in My Collection
    {
      const WS3 = plant(WS, "  if (wizard.tab === 'want') { await _saveWantOwnItem(); return; }\n", '', 'backstop');
      const { ctx, pg } = await open(browser, { 'wizard-save.js': WS3 });
      const bs = await pg.evaluate(async () => {
        await openWizard('want');
        Object.assign(wizard.data, { _manualEntry: true, itemCategory: 'manual', manualManufacturer: 'Walthers', manualItemType: 'Caboose', manualDesc: 'bay window caboose', manualCondition: 7 });
        await _saveManualEntry();
        await new Promise(r => setTimeout(r, 300));
        return window.__calls.map(c => c.range);
      });
      T('P3  without the backstop the collection hand save writes My Collection on a Want add (B6 catches it)', bs.length >= 1 && !bs.some(r => /^Want-Upgrade/.test(r)), bs);
      await ctx.close();
    }
    // P4: the Want hand steps removed from getSteps('want')
    {
      const { ctx, pg } = await open(browser, { 'wizard-steps.js': plant(WT, "if (wizard.data._manualEntry || wizard.data.itemCategory === 'manual') {", 'if (false) {', 'want steps') });
      const a = await wantManual(pg);
      T('P4  without the Want hand steps the steps are not the hand-entry ones (A2 catches it)', a.first !== 'manualManufacturer', a.ids);
      await ctx.close();
    }
    // P5: a failed Want write no longer stops the move
    {
      const { ctx, pg } = await open(browser, { 'app-collection.js': plant(AC, "        return;   // nothing moved: the Want row is not there, so the copy stays\n", '', 'stop on fail') });
      await pg.evaluate(() => { window.__appendFails = true; });
      const f = await move(pg, '40');
      T('P5  without the stop, a failed Want write still takes the copy off (C9 catches it)', f.calls.some(c => c.op === 'delete'), f.calls);
      await ctx.close();
    }
  }

  // P6–P9
  {
    const AC = SRC('app-collection.js');
    // (no P6: the step drawer rebuilds a Want add's steps from its tab, so the
    // wizard-handlers.js line is a second lock — A5 proves the behaviour itself)
    {
      const { ctx, pg } = await open(browser, { 'app-collection.js': plant(AC, 'if (!_rmHooks.preConfirmed && !(await appConfirm(', 'if (!(await appConfirm(', 'preConfirmed') });
      const m = await move(pg, '40');
      T('P7  without preConfirmed, Move asks a SECOND question and nothing comes off yet (C2 catches it)', !m.calls.some(c => c.op === 'delete'), m.calls);
      await ctx.close();
    }
    {
      const { ctx, pg } = await open(browser, { 'app-collection.js': plant(AC, "if (gid && Object.keys(state.personalData || {}).some(", "if (false && Object.keys(state.personalData || {}).some(", 'group') });
      const g = await pg.evaluate(() => { state.personalData.k2.groupId = 'G1'; state.personalData.k4 = { owned: true, itemNum: '4417T', inventoryId: '41', row: 8, manufacturer: 'Kadee', groupId: 'G1' }; return rrMoveToWantBtnHtml(state.personalData.k2); });
      T('P8  without the group check a grouped copy gets the button (C12 catches it)', /detail-move-want/.test(g), g);
      await ctx.close();
    }
    {
      const { ctx, pg } = await open(browser, { 'app-collection.js': plant(AC, "!rrMakerSame(have.manufacturer, ent.manufacturer)) {", "false) {", 'maker') });
      await pg.evaluate(() => { state.wantData['6464-1|'] = { itemNum: '6464-1', variation: '', row: 9, listType: 'Want', manufacturer: 'MTH' }; });
      const o = await move(pg, '30');
      T('P9  without the maker check the Lionel copy is deleted as "already on the Want list" (C13 catches it)', o.calls.some(c => c.op === 'delete'), o.calls);
      await ctx.close();
    }
  }

  await browser.close();
  console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed  (wanthand_tests)');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
